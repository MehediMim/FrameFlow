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






  const click=s=>evaluate(`document.querySelector(${JSON.stringify(s)}).click()`),change=(s,value)=>evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(s)});if(e.type==='checkbox')e.checked=${JSON.stringify(value)};else e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('change',{bubbles:true}));})()`),search=value=>evaluate(`(()=>{const e=document.querySelector('#tMapAssetSearch');e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  const stored=()=>evaluate(`new Promise(resolve=>{const q=indexedDB.open('frameflow-thumbnail-v1',1);q.onsuccess=()=>{const db=q.result,r=db.transaction('projects').objectStore('projects').get('latest');r.onsuccess=()=>{resolve(r.result);db.close();};};})`),settle=()=>waitFor(`document.querySelector('#tSaveState').textContent==='Saved on this device'`);
  const upload=async(selector,path)=>{const {root}=await cdp('DOM.getDocument'),{nodeId}=await cdp('DOM.querySelector',{nodeId:root.nodeId,selector});await cdp('DOM.setFileInputFiles',{nodeId,files:[path]});};
  await cdp('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:profile});
  await cdp('Page.navigate',{url:`http://127.0.0.1:${port}/thumbnail.html`});await waitFor(`document.body.dataset.thumbnailReady==='true'`);await click('#tNew');await settle();
  await click('#tElementsButton');assert.equal(await evaluate(`document.querySelector('#tElementCategory option[value="objects"]')`),null);assert.equal(await evaluate(`document.querySelectorAll('[data-add-element="camera"],[data-add-element="star-badge"]').length`),0,'old thumbnail objects are removed from the picker');
  await click('#tMapsButton');assert.ok(await evaluate(`document.querySelectorAll('#tMapAssets [data-map-asset]').length`)>20);
  await search('tank');await click('[data-map-asset="tank"]');await settle();let object=(await stored()).layers.at(-1);assert.equal(object.type,'mapObject');assert.equal(object.glyph,'tank');
  const objectPixels=await evaluate(`document.querySelector('#tCanvas').toDataURL()`);await change('[data-field="fill"]','#ff7733');await change('[data-field="objectView"]','isometric');await settle();assert.notEqual(await evaluate(`document.querySelector('#tCanvas').toDataURL()`),objectPixels,'map object color and view change visible pixels');
  await click('[data-object-look="shadow"]');await settle();await click('[data-layer-action="duplicate"]');await settle();assert.equal((await stored()).layers.length,2);await click('#tUndo');await settle();assert.equal((await stored()).layers.length,1);
  await change('#tMapAssetKind','paths');await click('[data-map-asset="road"]');await settle();let path=(await stored()).layers.at(-1);assert.equal(path.type,'mapPath');assert.equal(path.mapShape,'road');
  const roadPixels=await evaluate(`document.querySelector('#tCanvas').toDataURL()`);await change('[data-field="roadStyle"]','highway');await change('[data-field="arrowWidth"]',28);await settle();assert.notEqual(await evaluate(`document.querySelector('#tCanvas').toDataURL()`),roadPixels,'shared road renderer responds to style and width');
  await click('[data-arrow-add-point]');await settle();path=(await stored()).layers.at(-1);assert.equal(path.arrowPoints.length,4);
  const tip=await evaluate(`(async()=>{const M=await import('./thumbnail-project.mjs'),A=await import('./thumbnail-arrows.mjs'),p=${JSON.stringify(await stored())},l=p.layers.at(-1),b=M.thumbnailLayerBox(p,l),q=A.thumbnailArrowLocalPoints(l,b).at(-1),r=document.querySelector('#tOverlay').getBoundingClientRect();return{x:r.left+(b.x+q.x)/p.width*r.width,y:r.top+(b.y+q.y)/p.height*r.height};})()`);
  for(const [type,x,y]of [['mousePressed',tip.x,tip.y],['mouseMoved',tip.x+40,tip.y-25],['mouseReleased',tip.x+40,tip.y-25]])await cdp('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1});await settle();assert.notDeepEqual((await stored()).layers.at(-1).arrowPoints,path.arrowPoints,'map path control points are editable on canvas');
  const variants=await evaluate(`(async()=>{const M=await import('./thumbnail-project.mjs'),A=await import('./thumbnail-map-assets.mjs'),R=await import('./thumbnail-renderer.mjs'),result=[];for(const shape of Object.keys(A.THUMBNAIL_MAP_PATHS)){const p=M.newThumbnailProject('blank');p.layers=[M.thumbnailLayer('mapPath',A.thumbnailMapPath(shape))];const c=document.createElement('canvas');c.width=1280;c.height=720;R.drawThumbnail(c.getContext('2d'),p);result.push(c.toDataURL());}return result;})()`);assert.equal(new Set(variants).size,8,'all Map Studio path styles paint distinct geometry');
  await change('#tMapAssetKind','regions');await waitFor(`document.querySelector('#tMapRegionCountry').options.length>100`);await search('Bangladesh');await click('#tMapAssets [data-map-asset]');await settle();const country=(await stored()).layers.at(-1);assert.equal(country.type,'mapRegion');assert.ok(country.regionRings[0].length>10,'country boundaries stay editable vectors');
  await change('[data-field="fill"]','#00aaee');await change('[data-field="fillAlpha"]',.6);await change('[data-field="strokeWidth"]',6);await settle();const beforeDuplicate=await stored();await click('[data-layer-action="duplicate"]');await settle();const copy=(await stored()).layers.at(-1);assert.notEqual(copy.id,country.id);await click('#tUndo');await settle();assert.deepEqual(await stored(),beforeDuplicate);
  await search('');await change('#tMapRegionCountry','Bangladesh');await waitFor(`document.querySelector('#tMapAssetCount').textContent.includes('regions')&&!document.querySelector('#tMapAssetCount').textContent.includes('Loading')`);assert.ok(await evaluate(`document.querySelectorAll('#tMapAssets [data-map-asset]').length`)>5,'administrative region packs are shared with Map Studio');
  await search('Dhaka');await click('#tMapAssets [data-map-asset]');await settle();assert.match((await stored()).layers.at(-1).name,/Dhaka/);
  console.log('Shared map catalog, views, editable path styles, country shapes and administrative regions passed');
  const source=await evaluate(`(async()=>{const E=await import('./map-engine.mjs'),p=E.newMapProject();p.name='Thumbnail map source';p.actions=[E.makeAction('object',0,{id:'source-tank',name:'Source tank',glyph:'tank',objectView:'isometric',color:'#44aa88',enter:'none',place:{kind:'point',name:'Center',lon:0,lat:0}}),E.makeAction('shape',0,{id:'source-road',name:'Source road',shape:'road',width:18,roadStyle:'highway',path:[{lon:-10,lat:0},{lon:0,lat:8},{lon:12,lat:1}]}),E.makeAction('highlight',0,{id:'source-region',name:'Source Bangladesh',target:{kind:'country',name:'Bangladesh'},color:'#ff5522'})];localStorage.setItem('frameflow-map-v1',JSON.stringify(p));sessionStorage.setItem('frameflow-thumbnail-map-context',JSON.stringify({frame:30,selectedIds:['source-road','source-region']}));return p;})()`);
  await change('#tMapAssetKind','project');await click('#tMapLoadSaved');await waitFor(`document.querySelector('#tMapImportStatus').textContent.includes('3 usable layers')`);assert.equal(await evaluate(`document.querySelectorAll('#tMapAssets [data-map-asset]').length`),3);
  const beforeImport=await stored();await click('#tMapImportSelection');await settle();let afterImport=await stored();assert.equal(afterImport.layers.length,beforeImport.layers.length+2);assert.equal(afterImport.layers.at(-2).mapShape,'road');assert.equal(afterImport.layers.at(-2).roadStyle,'highway');assert.equal(afterImport.layers.at(-1).type,'mapRegion');
  await click('#tUndo');await settle();assert.deepEqual(await stored(),beforeImport,'batch map import is one undo step');await click('#tRedo');await settle();assert.deepEqual(await stored(),afterImport);assert.deepEqual(await evaluate(`JSON.parse(localStorage.getItem('frameflow-map-v1'))`),source,'thumbnail edits do not modify the map project');
  const mapFile=join(profile,'map.json');await writeFile(mapFile,JSON.stringify(source));await upload('#tMapProjectFile',mapFile);await waitFor(`document.querySelector('#tMapImportStatus').textContent.includes('3 usable layers')`);await click('#tMapImportAll');await settle();assert.equal((await stored()).layers.length,afterImport.layers.length+3);
  await writeFile(join(tmpdir(),'frameflow-thumbnail-map-assets.png'),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
  await change('#tName','Map assets thumbnail');await settle();const saved=await stored();await click('#tSave');const backup=join(profile,'Map assets thumbnail.framethumb.json');for(let i=0;i<100&&!existsSync(backup);i++)await sleep(100);assert.deepEqual(JSON.parse(await readFile(backup,'utf8')),saved);
  await click('#tExport');await waitFor(`!document.querySelector('#tExport').disabled&&document.querySelector('#tToast').textContent.includes('Exported')`);const png=join(profile,'Map assets thumbnail.png');for(let i=0;i<100&&!existsSync(png);i++)await sleep(100);const bytes=await readFile(png);
  assert.equal(await evaluate(`(async()=>{const image=new Image();image.src=${JSON.stringify('data:image/png;base64,'+bytes.toString('base64'))};await image.decode();const c=document.createElement('canvas');c.width=1280;c.height=720;c.getContext('2d').drawImage(image,0,0);return c.toDataURL()===document.querySelector('#tCanvas').toDataURL();})()`),true,'map object, path and region exports exactly match the thumbnail preview');
  await cdp('Network.enable');await cdp('Network.setBlockedURLs',{urls:['*/map-data/*']});await evaluate('location.reload()');await waitFor(`document.body.dataset.thumbnailReady==='true'`);assert.deepEqual(await stored(),saved,'map asset geometry restores without map data requests');
  await upload('#tProjectFile',backup);await settle();assert.deepEqual(await stored(),saved,'map assets reopen from a thumbnail backup');
  await cdp('Emulation.setDeviceMetricsOverride',{width:360,height:900,deviceScaleFactor:1,mobile:false});await sleep(150);await click('#tMapsButton');assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),true,'Maps tab fits mobile layouts');
  assert.deepEqual(errors,[]);console.log('Thumbnail map assets: saved/file import, map selection, batch undo/redo, independent edits, offline restoration, exact PNG export and mobile layout passed');
}finally{ws?.close();chrome.kill();server.closeAllConnections();server.close();await new Promise(r=>chrome.exitCode!==null?r():chrome.once('exit',r));assert.ok(resolve(profile).startsWith(resolve(tmpdir())+sep));await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});}
