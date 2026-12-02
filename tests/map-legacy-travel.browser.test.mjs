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
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg':'image/svg+xml' })[extname(file)] || 'application/octet-stream');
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
  const cdp = (method, params = {}) => new Promise((resolve, reject) => { const id = ++serial; const timer = setTimeout(() => reject(Error(`Debugger timeout: ${method}`)), 45000); pending.set(id, { resolve: value => { clearTimeout(timer); resolve(value); }, reject: error => { clearTimeout(timer); reject(error); } }); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async expression => {
    const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const waitFor = async expression => {
    for (let i = 0; i < 100; i++) { if (await evaluate(expression)) return; await sleep(100); }
    throw Error(`Timed out: ${expression}\n${errors.join('\n')}`);
  };
  await cdp('Runtime.enable');await cdp('Page.enable');
  await cdp('Page.navigate',{url:`http://127.0.0.1:${port}/index.html#map`});
  await waitFor(`document.body?.classList.contains('mode-map')&&document.querySelectorAll('#mDlCountry option').length>100`);
  const stored=()=>evaluate(`JSON.parse(localStorage.getItem('frameflow-map-v1'))`);
  const oldProject=await evaluate(`(async()=>{
    const E=await import('./map-engine.mjs'),p=E.newMapProject();p.frames=300;p.camera.init={lon:8,lat:48,zoom:4,bearing:0,pitch:0};
    const from={kind:'point',name:'Paris',lon:2.35,lat:48.85},to={kind:'point',name:'Berlin',lon:13.4,lat:52.5};
    p.actions=[{id:'legacy-airlift',type:'plane',name:'Airlift to Colombo',start:0,dur:240,animDur:120,easing:'easeInOut',from,to,mode:'direct',icon:'plane',size:26,color:'#dd7722',planeColor:'#ffffff',lift:50,width:3,showLabels:true}];
    p.shots=[E.makeShot('followPlane',0,{planeId:'legacy-airlift',dur:240,zoom:5})];
    localStorage.setItem('frameflow-map-v1',JSON.stringify(p));return p;
  })()`);
  await cdp('Page.reload');
  await waitFor(`document.querySelector('[data-mid="legacy-airlift"]')&&document.querySelectorAll('#mDlCountry option').length>100`);
  let p=await stored();assert.equal(p.actions.length,1);assert.equal(p.actions[0].type,'object');assert.equal(p.actions[0].glyph,'airliner');
  assert.equal(p.actions[0].id,'legacy-airlift');assert.equal(p.actions[0].name,'Airlift to Colombo');
  assert.ok(p.shots.some(s=>s.planeId==='legacy-airlift'||s.cameraKeys?.some(k=>k.follow?.planeId==='legacy-airlift')),'camera links survive migration');
  await evaluate(`document.querySelector('[data-mid="legacy-airlift"]').click()`);
  assert.equal(await evaluate(`document.querySelector('#mInspTitle').textContent`),'Object');
  assert.ok(await evaluate(`!!document.querySelector('#mInspector [data-mf="glyph"]')&&!!document.querySelector('#mInspector [data-mf="__pinMove"]')`),'converted layer uses the object picker and movement controls');
  assert.equal(await evaluate(`document.querySelectorAll('#mInspector [data-mf="icon"],#mInspector [data-mf="planeColor"],#mInspector [data-mf="lift"],[data-madd="plane"]').length`),0,'old tool controls and Add option are absent');
  assert.ok(await evaluate(`!document.querySelector('#mInspector').textContent.includes('Travel along')&&!document.querySelector('#mInspTitle').textContent.includes('travel')`));
  await evaluate(`(()=>{const el=document.querySelector('#mInspector [data-mf="__pinMove"]');el.value='path';el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  assert.equal((await stored()).actions[0].mode,'path','existing object movement remains editable');
  await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));document.querySelector('#mUndo').click()`);
  assert.equal((await stored()).actions[0].mode,'move','object movement edits support undo');
  const fullPath=join(profile,'legacy-route.framemap.json');await writeFile(fullPath,JSON.stringify(oldProject));
  const doc=await cdp('DOM.getDocument');const {nodeId}=await cdp('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#mProjectFile'});
  await cdp('DOM.setFileInputFiles',{nodeId,files:[fullPath]});
  await waitFor(`JSON.parse(localStorage.getItem('frameflow-map-v1')).actions[0].type==='object'&&!document.querySelector('#mProjectFile').value`);
  p=await stored();assert.equal(p.actions.length,1);assert.equal(p.actions[0].type,'object');assert.equal(p.actions[0].glyph,'airliner');
  const exported=await evaluate(`(async()=>{const S=await import('./map-storyboard-editor.mjs');return S.storyboardFromProject(JSON.parse(localStorage.getItem('frameflow-map-v1')));})()`);
  assert.ok(exported.layers.every(layer=>layer.type!=='plane'),'exports contain only current object layers');
  await cdp('Page.reload');await waitFor(`document.querySelector('[data-mid="legacy-airlift"]')&&document.querySelectorAll('#mDlCountry option').length>100`);
  assert.equal((await stored()).actions[0].type,'object','conversion persists after reopening');
  await evaluate(`document.querySelector('[data-mid="legacy-airlift"]').click()`);
  const shot=await cdp('Page.captureScreenshot',{format:'png'});await writeFile(join(tmpdir(),'frameflow-object-travel-removed.png'),Buffer.from(shot.data,'base64'));
  assert.deepEqual(errors,[]);
  console.log('Removed travel tool: saved projects and files migrate to editable objects, old controls disappear, camera links, undo, reload and exports pass. Screenshot: '+join(tmpdir(),'frameflow-object-travel-removed.png'));
} finally {
  ws?.close(); chrome.kill(); server.closeAllConnections(); server.close();
  await new Promise(r => chrome.exitCode !== null ? r() : chrome.once('exit', r));
  assert.ok(resolve(profile).startsWith(resolve(tmpdir()) + sep));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
