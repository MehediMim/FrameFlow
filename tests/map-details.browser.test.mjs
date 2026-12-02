import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { resolve, join, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const browser = process.env.CHROME_PATH || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
assert.ok(browser, 'Set CHROME_PATH to a Chrome or Edge executable');
const profile = await mkdtemp(join(tmpdir(), 'frameflow-rename-'));
const requests=[];
const server = createServer(async (req, res) => {
  try {
    requests.push(req.url);
    const path = resolve(workspace, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    assert.ok(path.startsWith(resolve(workspace) + sep));
    const file = path.endsWith(sep) ? join(path, 'index.html') : path;
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const chrome = spawn(browser, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--disable-background-networking', '--disable-gpu', '--window-size=1600,1000', 'about:blank'], { windowsHide: true, stdio: 'ignore' });
chrome.on('error', e => console.error(e.message));
let ws;
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  let debugPort;
  for (let i = 0; i < 100; i++) {
    try { debugPort = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break; } catch { await sleep(100); }
  }
  assert.ok(debugPort, 'Browser debugging did not start');
  console.log('Browser started; connecting debugger');
  const pages = await fetch(`http://127.0.0.1:${debugPort}/json/list`, { signal: AbortSignal.timeout(10000) }).then(r => r.json());
  ws = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
  await new Promise((r, reject) => { ws.addEventListener('open', r); ws.addEventListener('error', reject); });
  let serial = 0; const pending = new Map(), errors = [];
  ws.addEventListener('message', e => {
    const msg = JSON.parse(e.data);
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
    if (msg.id) { const p = pending.get(msg.id); pending.delete(msg.id); msg.error ? p.reject(Error(msg.error.message)) : p.resolve(msg.result); }
  });
  const cdp = (method, params = {}) => new Promise((resolve, reject) => { const id = ++serial; const timer = setTimeout(() => reject(Error(`Debugger timeout: ${method}`)), 180000); pending.set(id, { resolve: value => { clearTimeout(timer); resolve(value); }, reject: error => { clearTimeout(timer); reject(error); } }); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async expression => {
    const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const waitFor = async expression => {
    for (let i = 0; i < 100; i++) { if (await evaluate(expression)) return; await sleep(100); }
    throw Error(`Timed out: ${expression}\n${errors.join('\n')}`);
  };
  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });

  await cdp('Page.navigate',{url:`http://127.0.0.1:${port}/index.html#map`});
  await waitFor(`document.querySelectorAll('#mDlCountry option').length>100`);
  const change=(selector,value)=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await change('#mTheme','earth');
  assert.equal(await evaluate(`document.querySelector('#mMapDetailsEnabled').checked`),false);
  await evaluate(`document.querySelector('#mMapDetailsEnabled').click();document.querySelector('#mMapDetailsTerrain').click()`);
  await change('#mMapDetailsOpacity','.45');await change('#mTerrainTextureOpacity','.65');
  let p=await evaluate(`JSON.parse(localStorage.getItem('frameflow-map-v1'))`);
  assert.equal(p.theme,'earth');assert.equal(p.mapDetails.enabled,true);assert.equal(p.mapDetails.terrain,true);assert.equal(p.mapDetails.opacity,.45);assert.equal(p.mapDetails.terrainOpacity,.65);
  assert.equal(p.mapDetails.names,false,'loading geometry and texture leaves detailed names off');
  assert.equal(await evaluate(`document.querySelector('#mLoadPlaceNames').checked`),false);
  await evaluate(`document.querySelector('#mUndo').click()`);
  assert.equal(await evaluate(`document.querySelector('#mTerrainTextureOpacity').value`),'0.6');
  await evaluate(`document.querySelector('#mRedo').click()`);
  await change('#mTheme','paper');
  assert.equal(await evaluate(`document.querySelector('#mMapDetailsEnabled').checked`),true,'loaded map data stays on after changing appearance');
  await evaluate(`location.reload()`);await waitFor(`document.querySelectorAll('#mDlCountry option').length>100`);
  assert.equal(await evaluate(`document.querySelector('#mMapDetailsEnabled').checked`),true);
  assert.equal(await evaluate(`document.querySelector('#mMapDetailsTerrain').checked`),true);
  assert.equal(await evaluate(`document.querySelector('#mTerrainTextureOpacity').value`),'0.65');
  await evaluate(`document.querySelector('#mLoadPlaceNames').click()`);
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('frameflow-map-v1')).mapDetails.names`),true,'names require an explicit choice in Labels');
  await evaluate(`document.querySelector('#mLoadPlaceNames').click()`);
  assert.equal(await evaluate(`document.querySelector('#mTerrainLow').closest('label').hidden`),true,'texture-only shading keeps palette controls with the selected style');
  await evaluate(`for(const key of ['topographicCities','regions']){const el=document.querySelector('[data-atlas="'+key+'"]');el.checked=false;el.dispatchEvent(new Event('change',{bubbles:true}));}`);
  for(const theme of ['antique','documentary','paper']){
    await change('#mTheme',theme);
    assert.equal(await evaluate(`document.querySelector('#mMapDetailsEnabled').checked`),true,'detail loading survives style presets');
    assert.equal(await evaluate(`document.querySelector('[data-atlas="topographicCities"]').checked`),false,'city visibility survives style presets');
    assert.equal(await evaluate(`document.querySelector('[data-atlas="regions"]').checked`),false,'region visibility survives style presets');
  }
  await evaluate(`document.querySelector('#mSettingsButton').click();[...document.querySelectorAll('#mSettingsPanel [role=tab]')].find(el=>el.textContent==='Map appearance').click()`);
  for(const [width,height] of [[1600,1000],[1024,768],[720,900]]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    assert.equal(await evaluate(`(()=>{const p=document.querySelector('#mMapDetailsBox').closest('[role=tabpanel]'),body=document.querySelector('#mSettingsPanel .ff-settings-body');return !p.hidden&&document.querySelector('#mMapDetailsEnabled').getBoundingClientRect().width>0&&body.scrollWidth<=body.clientWidth+1;})()`),true,'map detail controls fit Map appearance');
  }
  await cdp('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
  const settings=await cdp('Page.captureScreenshot',{format:'png'});await writeFile(join(tmpdir(),'frameflow-shared-map-details-settings.png'),Buffer.from(settings.data,'base64'));
  const result=await evaluate(`(async()=>{
    const E=await import('./map-engine.mjs'),R=await import('./map-relief.mjs'),T=await import('./map-topographic.mjs'),V=await import('./map-video-export.mjs');
    const topology=await fetch('map-data/countries-50m.json').then(r=>r.json()),geo=E.buildGeo(topology);geo.relief=R.createRelief();let requests=0;
    geo.topographic=T.createTopographic({relief:geo.relief,fetcher:(...args)=>{requests++;return fetch(...args);}});
    const c=document.createElement('canvas');c.width=640;c.height=360;const ctx=c.getContext('2d'),sheet=document.createElement('canvas');sheet.width=1280;sheet.height=800;const sc=sheet.getContext('2d');
    const p=E.newMapProject();p.graticule=false;p.atlasLabels={visible:false};p.camera.init={lon:6.87,lat:45.92,zoom:11,bearing:0,pitch:0};
    const changed=[],signatures=[];let firstRequests;
    for(const [i,theme]of ['earth','paper','dark','blueprint'].entries()){
      p.theme=theme;p.mapDetails={enabled:false,terrain:false};E.drawMap(ctx,640,360,p,0,geo);const base=ctx.getImageData(0,0,640,360).data;
      p.mapDetails={enabled:true,terrain:true,opacity:.85,terrainOpacity:.65};await E.mapTileProvider(p,geo).ready(E.imageryNeeds(p,geo,640,360,0));E.drawMap(ctx,640,360,p,0,geo);
      const after=ctx.getImageData(0,0,640,360).data;let delta=0,signature=0;for(let j=0;j<after.length;j+=4){if(base[j]!==after[j]||base[j+1]!==after[j+1])delta++;signature+=after[j]+after[j+1]+after[j+2];}changed.push(delta);signatures.push(signature);
      sc.drawImage(c,i%2*640,Math.floor(i/2)*400+40);sc.fillStyle='#d8e7ca';sc.font='600 18px Arial';sc.fillText(E.THEMES[theme].label+' + map details',i%2*640+20,Math.floor(i/2)*400+28);
      if(i===0)firstRequests=requests;
    }
    const reused=firstRequests===requests;
    p.atlasLabels={visible:true,topographicCities:true,regions:true,countries:false,oceans:false};
    const defaultNamesHidden=E.drawMap(ctx,640,360,p,0,geo).labels.length===0;
    p.mapDetails.names=true;
    p.atlasLabels={visible:true,topographicCities:true,regions:false,countries:false,oceans:false};const named=E.drawMap(ctx,640,360,p,0,geo);
    p.atlasLabels.topographicCities=false;const hidden=E.drawMap(ctx,640,360,p,0,geo);
    const labels=named.labels.some(l=>l.text==='Chamonix-Mont-Blanc')&&!hidden.labels.some(l=>l.text==='Chamonix-Mont-Blanc');
    p.mapDetails.enabled=false;E.drawMap(ctx,640,360,p,0,geo);const texture=ctx.getImageData(0,0,640,360).data;p.mapDetails.terrain=false;E.drawMap(ctx,640,360,p,0,geo);const flat=ctx.getImageData(0,0,640,360).data;let texturePixels=0;for(let j=0;j<flat.length;j+=4)if(flat[j]!==texture[j]||flat[j+1]!==texture[j+1])texturePixels++;
    p.mapDetails={enabled:true,names:false,terrain:false,opacity:.85,terrainOpacity:.65};
    p.camera.init={lon:2.335,lat:48.862,zoom:13.4,bearing:0,pitch:0};
    await E.mapTileProvider(p,geo).ready(E.imageryNeeds(p,geo,640,360,0));
    p.actions=[E.makeAction('label',0,{text:'My caption',labelPlacement:'screen',x:50,y:10,dur:120})];
    p.atlasLabels={visible:true,topographicCities:true,regions:true,roadNames:true,naturalNames:true};
    const paris=E.drawMap(ctx,640,360,p,0,geo),parisNamesHidden=paris.labels.every(l=>!!l.item)&&paris.labels.some(l=>l.text==='My caption');
    const parisPng=c.toDataURL('image/png').split(',')[1];
    const video=await V.exportMapVideo({canvas:c,fps:30,frames:2,draw:async f=>{await E.mapTileProvider(p,geo).ready(E.imageryNeeds(p,geo,640,360,f));E.drawMap(ctx,640,360,p,f,geo);}});
    document.body.append(sheet);sheet.style.cssText='position:fixed;inset:0;width:100vw;height:auto;z-index:10000;pointer-events:none';return {failed:geo.topographic.failedCount(),changed,styles:new Set(signatures).size,reused,labels,texturePixels,defaultNamesHidden,parisNamesHidden,parisPng,videoSize:video.size,png:sheet.toDataURL('image/png').split(',')[1]};
  })()`);
  const {png,parisPng,...info}=result;console.log('Shared map details:',JSON.stringify(info));
  assert.ok(result.defaultNamesHidden&&result.parisNamesHidden,'loading roads never paints names, including in dense Paris streets; custom captions remain');
  await writeFile(join(tmpdir(),'frameflow-paris-roads-without-names.png'),Buffer.from(parisPng,'base64'));
  assert.equal(result.failed,0);assert.ok(result.changed.every(n=>n>1000),'roads and terrain appear over every style');assert.equal(result.styles,4,'each appearance keeps distinct colors');assert.ok(result.reused,'changing appearance reuses loaded vector data');assert.ok(result.labels,'shared details use the Labels menu');assert.ok(result.texturePixels>1000,'terrain texture can be used without road data');assert.ok(result.videoSize>1000,'shared details export to video');
  await writeFile(join(tmpdir(),'frameflow-shared-map-details.png'),Buffer.from(png,'base64'));assert.deepEqual(errors,[],'no runtime errors');
  console.log('Shared map details: Earth, Paper, Night, Blueprint, independent terrain, labels, opacity, persistence, undo/redo, responsive settings and PNG/WebM passed');
} finally {
  ws?.close(); chrome.kill(); server.closeAllConnections(); server.close();
  await new Promise(r => chrome.exitCode !== null ? r() : chrome.once('exit', r));
  assert.ok(resolve(profile).startsWith(resolve(tmpdir()) + sep));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
