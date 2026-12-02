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
  await waitFor(`document.readyState==='complete'`);
  const result=await evaluate(`(async()=>{
    const F=await import('./map-fire.mjs'),E=await import('./map-engine.mjs');
    const c=document.createElement('canvas');c.width=360;c.height=440;const ctx=c.getContext('2d');
    const render=(seconds,seed='burning-city',opacity=1)=>{ctx.clearRect(0,0,c.width,c.height);F.drawFireEffect(ctx,{x:160,y:360,size:90,seconds,seed,opacity});return c.toDataURL();};
    const first=render(3),again=render(3),later=render(3.25),other=render(3,'different-city');
    const pixels=ctx.getImageData(0,0,c.width,c.height).data;let hot=0,smoke=0;
    for(let i=0;i<pixels.length;i+=4){if(pixels[i+3]>25&&pixels[i]>160&&pixels[i]>pixels[i+2]*1.5)hot++;if(i/4/c.width<220&&pixels[i+3]>8&&Math.abs(pixels[i]-pixels[i+1])<30)smoke++;}
    const sheet=document.createElement('canvas');sheet.width=1200;sheet.height=800;const out=sheet.getContext('2d');
    for(let row=0;row<2;row++){
      out.fillStyle=row?'#eee7d8':'#202b31';out.fillRect(0,row*400,1200,400);
      out.fillStyle=row?'#28342f':'#e6e5da';out.font='18px system-ui';out.fillText(row?'Fire over a light map':'Fire over a dark map',28,30+row*400);
      for(let col=0;col<3;col++){
        F.drawFireEffect(out,{x:180+col*390,y:355+row*400,size:85,seconds:1.5+col,seed:'review-fire'});
        out.fillStyle=row?'#28342f':'#e6e5da';out.font='14px system-ui';out.fillText((1.5+col)+' seconds',140+col*390,385+row*400);
      }
    }
    const geo=E.buildGeo(await fetch('map-data/countries-50m.json').then(r=>r.json())),p=E.newMapProject();p.mapBackground={mode:'blank',color:'#202b31'};p.graticule=false;p.camera.init={lon:2.35,lat:48.85,zoom:5,bearing:0,pitch:0};
    p.actions=[E.makeAction('effect',0,{fx:'fire',id:'hold-fire',place:{kind:'point',name:'Paris',lon:2.35,lat:48.85},dur:600,animDur:30,size:1.4})];E.validateMapProject(p);
    c.width=640;c.height=360;E.drawMap(ctx,640,360,p,300,geo);const afterReveal=ctx.getImageData(0,0,640,360).data;let lateHot=0;
    for(let i=0;i<afterReveal.length;i+=4)if(afterReveal[i]>160&&afterReveal[i]>afterReveal[i+2]*1.8)lateHot++;
    const V=await import('./map-video-export.mjs');const video=await V.exportMapVideo({canvas:c,fps:30,frames:6,draw:f=>E.drawMap(ctx,640,360,p,300+f,geo)});
    return {repeatable:first===again,moving:first!==later,independent:first!==other,hot,smoke,lateHot,png:sheet.toDataURL().split(',')[1],videoSize:video.size,videoType:video.type};
  })()`);
  assert.ok(result.repeatable&&result.moving&&result.independent,'fire varies over time, repeats exactly on seek and has independent sources');
  assert.ok(result.hot>300&&result.smoke>100,'fire contains hot flames and translucent rising smoke');
  assert.ok(result.lateHot>100,'fire remains visibly burning after its animation diamonds end');
  assert.ok(result.videoSize>1000&&result.videoType==='video/webm','fire exports to video');
  await writeFile(join(tmpdir(),'frameflow-fire-review.png'),Buffer.from(result.png,'base64'));
  assert.deepEqual(errors,[]);
  console.log('Fire browser: turbulent flames, rising smoke, independent seeds, stable scrubbing, long holds, PNG and WebM export passed. Review: '+join(tmpdir(),'frameflow-fire-review.png'));
} finally {
  ws?.close(); chrome.kill(); server.closeAllConnections(); server.close();
  await new Promise(r => chrome.exitCode !== null ? r() : chrome.once('exit', r));
  assert.ok(resolve(profile).startsWith(resolve(tmpdir()) + sep));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
