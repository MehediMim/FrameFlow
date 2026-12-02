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

  await cdp('Page.navigate', { url: `http://127.0.0.1:${port}/index.html#map` });
  await waitFor(`document.querySelectorAll('#mDlCountry option').length>100`);
  const change=(selector,value)=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await change('#mTheme','topographic');
  assert.equal(await evaluate(`document.querySelector('#mTerrainContours').checked`),true);
  await evaluate(`document.querySelector('#mShowAllLabels').click()`);
  await evaluate(`(()=>{const el=document.querySelector('#mBaseLabelOpacity');el.value='.35';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  let p=await evaluate(`JSON.parse(localStorage.getItem('frameflow-map-v1'))`);
  assert.equal(p.theme,'topographic');assert.equal(p.atlasLabels.baseOpacity,.35);assert.equal(p.atlasLabels.countries,true);assert.equal(p.atlasLabels.oceans,true);assert.equal(p.atlasLabels.declutter,false);
  await evaluate(`document.querySelector('#mUndo').click()`);
  assert.equal(await evaluate(`document.querySelector('#mBaseLabelOpacity').value`),'1','one undo reverts a whole slider gesture');
  await evaluate(`document.querySelector('#mRedo').click()`);
  assert.equal(await evaluate(`document.querySelector('#mBaseLabelOpacity').value`),'0.35');
  await evaluate(`document.querySelector('[data-atlas="visible"]').click()`);
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('frameflow-map-v1')).atlasLabels.visible`),false);
  await evaluate(`document.querySelector('[data-atlas="topographicCities"]').click()`);
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('frameflow-map-v1')).area.cities`),false,'one city switch also controls country-detail cities');
  await evaluate(`document.querySelector('[data-atlas="regions"]').click()`);
  await evaluate(`document.querySelector('[data-atlas="countries"]').click()`);
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('frameflow-map-v1')).area.name`),false,'one country switch also controls country-detail names');
  await evaluate(`document.querySelector('[data-atlas="visible"]').click();location.reload()`);
  await waitFor(`document.querySelectorAll('#mDlCountry option').length>100`);
  assert.equal(await evaluate(`document.querySelector('#mTheme').value`),'topographic');
  assert.equal(await evaluate(`document.querySelector('#mBaseLabelOpacity').value`),'0.35');
  assert.equal(await evaluate(`document.querySelector('[data-atlas="visible"]').checked`),true);
  assert.equal(await evaluate(`document.querySelector('[data-atlas="topographicCities"]').checked`),false,'city visibility survives reload');
  assert.equal(await evaluate(`document.querySelector('[data-atlas="regions"]').checked`),false,'state and province visibility survives reload');
  assert.equal(await evaluate(`document.querySelector('[data-atlas="countries"]').checked`),false,'country visibility survives reload');
  assert.equal(await evaluate(`document.querySelector('#mTopographicCities,#mAreaName,#mAreaCities')===null`),true,'duplicate switches are removed from Map appearance and Country details');
  await evaluate(`document.querySelector('[data-atlas="topographicCities"]').click()`);
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('frameflow-map-v1')).area.cities`),true,'city switch restores country-detail names');
  await evaluate(`document.querySelector('[data-atlas="topographicCities"]').click()`);
  await change('#mBaseLabelOpacity','0');
  await evaluate(`document.querySelector('#mShowAllLabels').click()`);
  assert.equal(await evaluate(`document.querySelector('#mBaseLabelOpacity').value`),'1','Show all restores base labels from zero opacity');
  assert.equal(await evaluate(`document.querySelector('[data-atlas="topographicCities"]').checked`),true,'Show all enables city and town names');
  assert.equal(await evaluate(`document.querySelector('[data-atlas="regions"]').checked`),true,'Show all enables state and province names');
  await change('#mTheme','earth');
  assert.equal(await evaluate(`document.querySelector('[data-atlas="topographicCities"]').checked`),true,'city switch is available on vector maps too');
  await change('#mTheme','topographic');
  await change('#mBaseLabelOpacity','.35');
  await change('#mTerrainContourInterval','0');
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('frameflow-map-v1')).terrain.contourInterval`),10,'contour interval is clamped');
  await change('#mTerrainContourInterval','50');
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('frameflow-map-v1')).terrain.contourInterval`),50);
  await evaluate(`document.querySelector('#mSettingsButton').click();[...document.querySelectorAll('#mSettingsPanel [role=tab]')].find(el=>el.textContent==='Labels').click()`);
  assert.equal(await evaluate(`(()=>{const page=document.querySelector('#mAtlasLabels').closest('[role=tabpanel]');return ['countries','topographicCities','regions','oceans','baseOpacity'].every(key=>document.querySelectorAll('[data-atlas="'+key+'"]').length===1&&page.contains(document.querySelector('[data-atlas="'+key+'"]')));})()`),true,'all base label controls share the Labels menu');
  await evaluate(`document.querySelector('[data-base-label-appearance]').open=true`);
  await change('[data-atlas="size"]','32');
  assert.equal(await evaluate(`document.querySelector('[data-base-label-appearance]').open`),true,'appearance section stays open while editing');
  await evaluate(`document.querySelector('[data-base-label-appearance]').open=false`);
  for(const [width,height] of [[1600,1000],[1024,768],[720,900]]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    assert.equal(await evaluate(`(()=>{const body=document.querySelector('#mSettingsPanel .ff-settings-body');return body.scrollWidth<=body.clientWidth+1&&document.querySelector('#mBaseLabelOpacity').getBoundingClientRect().width>0;})()`),true,'label controls fit the settings panel');
  }
  await cdp('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
  const settings=await cdp('Page.captureScreenshot',{format:'png'});
  await writeFile(join(tmpdir(),'frameflow-base-label-settings.png'),Buffer.from(settings.data,'base64'));
  const result=await evaluate(`(async()=>{
    const E=await import('./map-engine.mjs'),R=await import('./map-relief.mjs'),T=await import('./map-topographic.mjs'),V=await import('./map-video-export.mjs');
    const topo=await fetch('map-data/countries-50m.json').then(r=>r.json()),geo=E.buildGeo(topo);geo.relief=R.createRelief();
    let vectorRequests=0;geo.topographic=T.createTopographic({relief:geo.relief,fetcher:(...args)=>{vectorRequests++;return fetch(...args);}});
    const p=E.newMapProject();p.theme='topographic';p.mapDetails={names:true};p.graticule=false;p.camera.init={lon:6.87,lat:45.92,zoom:11.8,bearing:0,pitch:0};p.atlasLabels={baseOpacity:1,roadNames:true,naturalNames:true};
    p.actions=[E.makeAction('label',0,{text:'Alpine route',place:{kind:'point',lon:6.87,lat:45.92},dur:240})];
    const c=document.createElement('canvas');c.width=1280;c.height=720;const ctx=c.getContext('2d'),tiles=E.imageryNeeds(p,geo,c.width,c.height,0);
    await geo.topographic.ready(tiles);
    const view=E.drawMap(ctx,c.width,c.height,p,100,geo),withLabels=ctx.getImageData(0,0,c.width,c.height).data;
    const requests=vectorRequests,custom=view.labels.find(l=>l.text==='Alpine route');
    p.atlasLabels.topographicCities=false;
    const withoutCities=E.drawMap(ctx,c.width,c.height,p,100,geo);
    const citiesToggle=view.labels.some(l=>l.text==='Chamonix-Mont-Blanc')&&!withoutCities.labels.some(l=>l.text==='Chamonix-Mont-Blanc')&&withoutCities.labels.some(l=>l.text==='Aiguille du Midi')&&withoutCities.labels.some(l=>l.text==='Alpine route');
    p.atlasLabels.topographicCities=true;
    p.atlasLabels.baseOpacity=.2;const faded=E.drawMap(ctx,c.width,c.height,p,100,geo);
    const base=view.labels.find(l=>!l.item),dim=faded.labels.find(l=>l.text===base?.text&&!l.item);
    const opacity=!!base&&dim?.alpha===base.alpha*.2;
    const unchanged=faded.labels.find(l=>l.text==='Alpine route').alpha===custom.alpha;
    p.atlasLabels.baseOpacity=0;const hidden=E.drawMap(ctx,c.width,c.height,p,100,geo),without=ctx.getImageData(0,0,c.width,c.height).data;
    let changed=0,colors=new Set();for(let i=0;i<without.length;i+=4){if(withLabels[i]!==without[i]||withLabels[i+1]!==without[i+1])changed++;colors.add(without[i]+','+without[i+1]+','+without[i+2]);}
    p.atlasLabels.baseOpacity=1;E.drawMap(ctx,c.width,c.height,p,100,geo);
    const png=c.toDataURL('image/png').split(',')[1];
    const video=await V.exportMapVideo({canvas:c,fps:30,frames:2,draw:async f=>{await geo.topographic.ready(E.imageryNeeds(p,geo,c.width,c.height,f));E.drawMap(ctx,c.width,c.height,p,f,geo);}});
    const noRefetch=requests===vectorRequests;
    p.camera.init.pitch=40;p.camera.init.bearing=25;
    await geo.topographic.ready(E.imageryNeeds(p,geo,c.width,c.height,0));
    const tilted=E.drawMap(ctx,c.width,c.height,p,100,geo),isometric=tilted.labels.some(l=>!l.item)&&tilted.labels.every(l=>Number.isFinite(l.x)&&Number.isFinite(l.y));
    const tiltedPng=c.toDataURL('image/png').split(',')[1];
    // Reproduce the reported India/Himalayas view with cities off and provinces on.
    p.camera.init={lon:83,lat:27,zoom:5.8,pitch:0,bearing:0};p.atlasLabels={countries:true,topographicCities:false,regions:true};
    await geo.topographic.ready(E.imageryNeeds(p,geo,c.width,c.height,0));
    const provinces=E.drawMap(ctx,c.width,c.height,p,100,geo);
    const provincePattern=/Uttar Pradesh|Madhya Pradesh|Uttarakhand|Rajasthan|Bihar/i;
    const hadProvinces=provinces.labels.some(l=>provincePattern.test(l.text));
    p.atlasLabels.regions=false;const noProvinces=E.drawMap(ctx,c.width,c.height,p,100,geo);
    const regionsToggle=hadProvinces&&!noProvinces.labels.some(l=>provincePattern.test(l.text))&&noProvinces.labels.some(l=>l.text==='India');
    delete p.atlasLabels.regions;const legacy=E.drawMap(ctx,c.width,c.height,p,100,geo);
    const legacyRegionsHidden=!legacy.labels.some(l=>provincePattern.test(l.text));
    const regionsPng=c.toDataURL('image/png').split(',')[1];
    document.body.append(c);c.style.cssText='position:fixed;inset:0;width:100vw;height:auto;z-index:10000;pointer-events:none';
    return {failed:geo.topographic.failedCount(),tiles:tiles.length,names:view.labels.filter(l=>!l.item).map(l=>l.text),hidden:hidden.labels.filter(l=>!l.item).length,opacity,unchanged,changed,colors:colors.size,noRefetch,videoSize:video.size,png,isometric,tiltedPng,citiesToggle,regionsToggle,legacyRegionsHidden,regionsPng};
  })()`);
  const {png,tiltedPng,regionsPng,...info}=result;console.log('Live topographic map:',JSON.stringify({...info,names:info.names.length}));
  assert.equal(result.failed,0,'elevation and vector data load with CORS');assert.ok(result.names.length>5,'real town and geographic names render');
  assert.ok(result.opacity&&result.unchanged&&result.hidden===0,'base opacity preserves custom labels');assert.ok(result.changed>500&&result.colors>3000,'labels fade over detailed terrain');
  assert.ok(result.noRefetch,'changing opacity reuses all loaded tiles');assert.ok(result.videoSize>1000,'topographic map exports to video');
  assert.ok(result.isometric,'topographic names render with finite coordinates in isometric view');
  assert.ok(result.citiesToggle,'city toggle hides real town names while preserving mountain names and custom captions');
  assert.ok(result.regionsToggle&&result.legacyRegionsHidden,'India/Himalayas province names obey the new control and saved city-off maps');
  await writeFile(join(tmpdir(),'frameflow-topographic-review.png'),Buffer.from(png,'base64'));
  await writeFile(join(tmpdir(),'frameflow-topographic-isometric.png'),Buffer.from(tiltedPng,'base64'));
  await writeFile(join(tmpdir(),'frameflow-topographic-hidden-regions.png'),Buffer.from(regionsPng,'base64'));
  assert.deepEqual(errors,[],'no runtime errors');
  console.log('Topographic map: real elevation, contours, roads, town names, independent label opacity, persistence, undo/redo, responsive settings, PNG and WebM passed');
} finally {
  ws?.close(); chrome.kill(); server.closeAllConnections(); server.close();
  await new Promise(r => chrome.exitCode !== null ? r() : chrome.once('exit', r));
  assert.ok(resolve(profile).startsWith(resolve(tmpdir()) + sep));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
