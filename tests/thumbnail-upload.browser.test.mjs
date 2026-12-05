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
const profile = await mkdtemp(join(tmpdir(), 'frameflow-thumbnail-'));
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
  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });






  await cdp('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:profile});
  await cdp('Page.navigate',{url:`http://127.0.0.1:${port}/thumbnail.html`});
  await waitFor(`document.body.dataset.thumbnailReady==='true'`);
  const stored=()=>evaluate(`new Promise((resolve,reject)=>{const r=indexedDB.open('frameflow-thumbnail-v1',1);r.onsuccess=()=>{const db=r.result,q=db.transaction('projects').objectStore('projects').get('latest');q.onsuccess=()=>{resolve(q.result);db.close();};q.onerror=()=>reject(q.error);};r.onerror=()=>reject(r.error);})`);
  const settle=()=>waitFor(`document.querySelector('#tSaveState').textContent==='Saved on this device'`);
  const click=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const upload=async path=>{
    await evaluate(`document.querySelector('#tToast').textContent=''`);
    const root=await cdp('DOM.getDocument'),node=await cdp('DOM.querySelector',{nodeId:root.root.nodeId,selector:'#tImageFile'});
    await cdp('DOM.setFileInputFiles',{nodeId:node.nodeId,files:[path]});
    await waitFor(`document.querySelector('#tToast').textContent==='Image added.'`);await settle();
  };
  const fixtures=await evaluate(`(async()=>{
    const c=document.createElement('canvas');c.width=1800;c.height=1200;const context=c.getContext('2d'),image=context.createImageData(c.width,c.height);let state=217;
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const i=(y*c.width+x)*4;state=(Math.imul(state,1664525)+1013904223)>>>0;image.data[i]=state>>>24;image.data[i+1]=state>>>16&255;image.data[i+2]=state>>>8&255;image.data[i+3]=255;}
    context.putImageData(image,0,0);window.uploadPhotoBlob=await new Promise(r=>c.toBlob(r,'image/png'));const opaque=c.toDataURL();
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)image.data[(y*c.width+x)*4+3]=x<80||y<80||x>1719||y>1119?0:x>800&&x<1000?160:255;
    context.putImageData(image,0,0);window.uploadCutoutBlob=await new Promise(r=>c.toBlob(r,'image/png'));
    return{opaque,transparent:c.toDataURL(),opaqueBytes:window.uploadPhotoBlob.size};
  })()`);
  assert.ok(fixtures.opaqueBytes>1.9e6,'fixture exceeds the old detailed-image limit');
  const photoPath=join(profile,'detailed-photo.png'),largePath=join(profile,'large-photo.png'),cutoutPath=join(profile,'detailed-cutout.png');
  const photoBytes=Buffer.from(fixtures.opaque.split(',')[1],'base64');
  await writeFile(photoPath,photoBytes);await writeFile(largePath,Buffer.concat([photoBytes,Buffer.alloc(Math.max(0,16e6-photoBytes.length))]));
  await writeFile(cutoutPath,Buffer.from(fixtures.transparent.split(',')[1],'base64'));
  const info=source=>evaluate(`(async()=>{const image=new Image();image.src=${JSON.stringify(source)};await image.decode();const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const context=c.getContext('2d');context.drawImage(image,0,0);return{width:image.width,height:image.height,corner:context.getImageData(0,0,1,1).data[3],center:context.getImageData(Math.floor(image.width/2),Math.floor(image.height/2),1,1).data[3]};})()`);
  await click('#tPhotosButton');await click('#tPhotoStart');await upload(largePath);
  let project=await stored();assert.ok(project.background.source.length<=2.8e6);assert.match(project.background.source,/^data:image\/jpeg/);
  assert.deepEqual(await info(project.background.source),{width:1800,height:1200,corner:255,center:255},'large opaque photos are compressed without losing resolution');
  await click('#tAddImage');await upload(photoPath);project=await stored();assert.equal(project.layers.at(-1).type,'image');assert.ok(project.layers.at(-1).source.length<=2.8e6);
  await click('#tAddPortrait');await upload(cutoutPath);project=await stored();
  const portrait=project.layers.at(-1),count=project.layers.length;assert.match(portrait.source,/^data:image\/(png|webp)/);assert.ok(portrait.source.length<=2.8e6);assert.equal(portrait.cutoutOutline,5);
  const alpha=await info(portrait.source);assert.equal(alpha.corner,0);assert.equal(alpha.center,160,'compression preserves partially transparent cutout pixels');
  await click('[data-replace-image]');await upload(largePath);project=await stored();assert.equal(project.layers.length,count);assert.equal(project.layers.at(-1).id,portrait.id);assert.equal(project.layers.at(-1).cutoutOutline,5);assert.notEqual(project.layers.at(-1).source,portrait.source,'replacement uses the same adaptive upload path');
  await click('#tUndo');await settle();assert.equal((await stored()).layers.at(-1).source,portrait.source,'replacement can be undone to the exact transparent image');
  const fallback=await evaluate(`(async()=>{
    const I=await import('./map-object-images.mjs'),file=new File([window.uploadPhotoBlob],'noise.png',{type:'image/png'}),cutout=new File([window.uploadCutoutBlob],'cutout.png',{type:'image/png'});
    const standard=await I.importObjectImage(file,1536),tiny=await I.importObjectImage(file,1800,{maxDataURLLength:60000});
    const original=HTMLCanvasElement.prototype.toDataURL;let png;
    try{HTMLCanvasElement.prototype.toDataURL=function(type,quality){return original.call(this,type==='image/webp'?'image/png':type,quality);};png=await I.importObjectImage(cutout,1800);}finally{HTMLCanvasElement.prototype.toDataURL=original;}
    const dimensions=async source=>{const image=new Image();image.src=source;await image.decode();return{width:image.width,height:image.height};};
    let unsafeRejected=false;try{await I.importObjectImage(new File(['<svg xmlns="http://www.w3.org/2000/svg"><image href="https://example.com/a.png"/></svg>'],'unsafe.svg',{type:'image/svg+xml'}));}catch{unsafeRejected=true;}
    return{standardLength:standard.length,tinyLength:tiny.length,tiny:await dimensions(tiny),pngLength:png.length,pngType:png.slice(0,22),png:await dimensions(png),unsafeRejected};
  })()`);
  assert.ok(fallback.standardLength<=1.9e6,'Map Studio keeps its existing embedded-image size limit');assert.ok(fallback.tinyLength<=60000&&fallback.tiny.width<1800,'dimensions are reduced automatically when compression alone is insufficient');
  assert.ok(fallback.pngLength<=1.9e6&&fallback.pngType.startsWith('data:image/png')&&fallback.png.width<1800,'PNG resizing also works when WebP encoding is unavailable');assert.equal(fallback.unsafeRejected,true);
  await evaluate(`document.querySelector('#tName').value='Upload regression';document.querySelector('#tName').dispatchEvent(new Event('change',{bubbles:true}))`);await settle();
  const saved=await stored();await evaluate(`(async()=>{const M=await import('./thumbnail-project.mjs');M.validateThumbnailProject(${JSON.stringify(saved)});})()`);
  await click('#tSave');const backupPath=join(profile,'Upload regression.framethumb.json');for(let i=0;i<100&&!existsSync(backupPath);i++)await sleep(100);assert.deepEqual(JSON.parse(await readFile(backupPath,'utf8')),saved);
  await click('#tExport');await waitFor(`!document.querySelector('#tExport').disabled&&document.querySelector('#tToast').textContent.includes('Exported')`);
  const exportPath=join(profile,'Upload regression.png');for(let i=0;i<100&&!existsSync(exportPath);i++)await sleep(100);const exported=await readFile(exportPath);assert.equal(exported.readUInt32BE(16),1280);assert.equal(exported.readUInt32BE(20),720);
  await evaluate('location.reload()');await waitFor(`document.body.dataset.thumbnailReady==='true'`);assert.deepEqual(await stored(),saved,'optimized photos and transparent portraits survive autosave and reload');
  assert.deepEqual(errors,[]);console.log('Adaptive uploads passed: detailed PNG, 16 MB photo, alpha-preserving cutout, replacement, resize fallback, SVG protection, backup, PNG export and reload.');
} finally {
  ws?.close(); chrome.kill(); server.closeAllConnections(); server.close();
  await new Promise(r => chrome.exitCode !== null ? r() : chrome.once('exit', r));
  assert.ok(resolve(profile).startsWith(resolve(tmpdir()) + sep));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
