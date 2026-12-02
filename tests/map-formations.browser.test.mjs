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
  await evaluate(`document.querySelector('[data-madd="object"]').click()`);
  await change('[data-mf="objectView"]','isometric');
  await change('[data-mf="count"]','6');
  for(const formation of ['diagonalDown','diagonalUp','isometricGrid','isometricStaggered']){
    await change('[data-mf="formation"]',formation);
    const p=await evaluate(`JSON.parse(localStorage.getItem('frameflow-map-v1'))`),item=p.actions.at(-1);
    assert.equal(item.formation,formation);assert.equal(item.objectView,'isometric');
    assert.equal(await evaluate(`!!document.querySelector('[data-mf="formationCols"]')`),formation.startsWith('isometric'));
  }
  await change('[data-mf="formationCols"]','3');await change('[data-mf="formationAngle"]','17');
  assert.equal(await evaluate(`document.querySelector('[data-mf="formationAngle"]').step`),'1');
  let p=await evaluate(`JSON.parse(localStorage.getItem('frameflow-map-v1'))`);assert.equal(p.actions.at(-1).formationAngle,17);
  const id=p.actions.at(-1).id;
  await evaluate(`location.reload()`);await waitFor(`document.querySelectorAll('#mDlCountry option').length>100`);
  await evaluate(`document.querySelector('[data-mid="${id}"]').click()`);
  assert.equal(await evaluate(`document.querySelector('[data-mf="formation"]').value`),'isometricStaggered');
  assert.equal(await evaluate(`document.querySelector('[data-mf="formationAngle"]').value`),'17');
  const result=await evaluate(`(async()=>{
    const E=await import('./map-engine.mjs'),F=await import('./map-formations.mjs'),V=await import('./map-video-export.mjs');
    const geo={byName:new Map(),names:[],pick:()=>({features:[]}),hi:{features:[]},cities:[]};
    const sheet=document.createElement('canvas');sheet.width=1280;sheet.height=800;const sc=sheet.getContext('2d');
    const formations=['diagonalDown','diagonalUp','isometricGrid','isometricStaggered'];
    const c=document.createElement('canvas');c.width=640;c.height=360;const ctx=c.getContext('2d');
    const p=E.newMapProject();p.mapBackground={mode:'blank',color:'#23332b'};p.graticule=false;p.camera.init={lon:0,lat:0,zoom:3,pitch:0,bearing:0};
    const a=E.makeAction('object',0,{glyph:'tank',objectView:'isometric',place:{kind:'point',name:'Layout center',lon:0,lat:0},size:2,count:9,gapX:80,gapY:80,formationCols:3,enter:'none',idle:'none',exit:'none',showLabel:false,dur:120});p.actions=[a];
    for(let i=0;i<formations.length;i++){
      a.formation=formations[i];E.validateMapProject(p);E.drawMap(ctx,640,360,p,60,geo);
      sc.drawImage(c,(i%2)*640,Math.floor(i/2)*400+40);sc.fillStyle='#d8e7ca';sc.font='600 18px Arial';sc.fillText(F.FORMATIONS[a.formation],(i%2)*640+25,Math.floor(i/2)*400+30);
    }
    const first=c.toDataURL();E.drawMap(ctx,640,360,p,100,geo);E.drawMap(ctx,640,360,p,60,geo);const stable=first===c.toDataURL();
    const video=await V.exportMapVideo({canvas:c,fps:30,frames:2,draw:f=>E.drawMap(ctx,640,360,p,f,geo)});
    document.body.replaceChildren(sheet);sheet.style.cssText='width:100vw;height:auto';
    return {png:sheet.toDataURL('image/png').split(',')[1],stable,videoSize:video.size};
  })()`);
  assert.ok(result.stable,'scrubbing preserves isometric layouts');assert.ok(result.videoSize>1000,'new layouts export to WebM');
  await writeFile(join(tmpdir(),'frameflow-isometric-formations.png'),Buffer.from(result.png,'base64'));
  assert.deepEqual(errors,[],'no runtime errors');console.log('Isometric formations: diagonal rows, diamond grid, staggered ranks, custom angle, save/reload, stable rendering and PNG/WebM passed');
} finally {
  ws?.close(); chrome.kill(); server.closeAllConnections(); server.close();
  await new Promise(r => chrome.exitCode !== null ? r() : chrome.once('exit', r));
  assert.ok(resolve(profile).startsWith(resolve(tmpdir()) + sep));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
