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
  await cdp('Page.navigate',{url:`http://127.0.0.1:${port}/thumbnail.html`});await waitFor(`document.body.dataset.thumbnailReady==='true'`);
  await evaluate(`(async()=>{const M=await import('./thumbnail-project.mjs'),E=await import('./thumbnail-elements.mjs'),p=M.newThumbnailProject('blank');p.name='Object controls';p.layers=[M.thumbnailLayer('rect',{id:'rect',x:20,y:28,w:20,h:20,fill:'#468b9b'}),M.thumbnailLayer('circle',{id:'circle',x:45,y:28,w:16,h:26,fill:'#edbd60'}),M.thumbnailLayer('image',{id:'photo',x:76,y:28,w:18,h:30,source:M.THUMBNAIL_PHOTOS.archive}),M.thumbnailLayer('element',{...E.thumbnailElementDefaults('star-badge'),id:'star',x:24,y:62,w:17,h:28}),M.thumbnailLayer('texture',{id:'texture',x:74,y:62,w:18,h:26,locked:false}),M.thumbnailLayer('arrow',{id:'arrow',x:48,y:65,w:26,h:16,fill:'#f3c66b'})];const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('frameflow-thumbnail-v1',1);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});await new Promise((resolve,reject)=>{const tx=db.transaction('projects','readwrite');tx.objectStore('projects').put(p,'latest');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();location.reload();})()`);
  await waitFor(`document.body.dataset.thumbnailReady==='true'&&document.querySelector('[data-select="arrow"]')`);
  const stored=()=>evaluate(`new Promise((resolve,reject)=>{const q=indexedDB.open('frameflow-thumbnail-v1',1);q.onsuccess=()=>{const db=q.result,r=db.transaction('projects').objectStore('projects').get('latest');r.onsuccess=()=>{resolve(r.result);db.close();};r.onerror=()=>reject(r.error);};q.onerror=()=>reject(q.error);})`);
  const settle=()=>waitFor(`document.querySelector('#tSaveState').textContent==='Saved on this device'`),click=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const change=(selector,value)=>evaluate(`(()=>{const input=document.querySelector(${JSON.stringify(selector)});if(input.type==='checkbox')input.checked=${JSON.stringify(value)};else input.value=${JSON.stringify(value)};input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  const mouse=(type,p,modifiers=0,count=1)=>cdp('Input.dispatchMouseEvent',{type,...p,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:count,modifiers});
  const drag=async(a,b,modifiers=0)=>{await mouse('mousePressed',a);await mouse('mouseMoved',b,modifiers);await mouse('mouseReleased',b,modifiers);await settle();};
  const rotationPoints=(layer,delta)=>evaluate(`(()=>{const p=${JSON.stringify(layer)},r=document.querySelector('#tOverlay').getBoundingClientRect(),u=1280/r.width,d=p.h/100*720/2+24*u,at=degrees=>({x:r.left+(p.x/100*1280+d*Math.sin(degrees*Math.PI/180))/1280*r.width,y:r.top+(p.y/100*720-d*Math.cos(degrees*Math.PI/180))/720*r.height});return{start:at(p.rotation),end:at(p.rotation+${delta})};})()`);
  for(const id of ['rect','circle','photo','star','texture','arrow']){
    await click(`[data-select="${id}"]`);const before=(await stored()).layers.find(l=>l.id===id),points=await rotationPoints(before,43);await drag(points.start,points.end);
    const after=(await stored()).layers.find(l=>l.id===id);assert.ok(Math.abs(after.rotation-43)<1,id+' rotates from its on-canvas handle');assert.deepEqual({...after,rotation:before.rotation},before,id+' rotation keeps geometry and content');
    await click('#tUndo');await settle();assert.deepEqual((await stored()).layers.find(l=>l.id===id),before);await click('#tRedo');await settle();assert.deepEqual((await stored()).layers.find(l=>l.id===id),after);
  }
  await click('[data-select="star"]');let star=(await stored()).layers.find(l=>l.id==='star'),points=await rotationPoints(star,20);await drag(points.start,points.end,8);assert.equal((await stored()).layers.find(l=>l.id==='star').rotation%15,0,'Shift snaps object rotation');
  star=(await stored()).layers.find(l=>l.id==='star');await click('[data-lock="star"]');await settle();points=await rotationPoints(star,30);await drag(points.start,points.end);assert.equal((await stored()).layers.find(l=>l.id==='star').rotation,star.rotation,'locked objects cannot rotate');await click('[data-lock="star"]');await settle();
  const nodes=()=>evaluate(`(async()=>{const M=await import('./thumbnail-project.mjs'),A=await import('./thumbnail-arrows.mjs'),p=await new Promise(resolve=>{const q=indexedDB.open('frameflow-thumbnail-v1',1);q.onsuccess=()=>{const db=q.result,r=db.transaction('projects').objectStore('projects').get('latest');r.onsuccess=()=>{resolve(r.result);db.close();};};}),l=p.layers.find(l=>l.id===document.querySelector('#tLayers .selected [data-select]').dataset.select),b=M.thumbnailLayerBox(p,l),r=document.querySelector('#tOverlay').getBoundingClientRect(),a=l.rotation*Math.PI/180;return A.thumbnailArrowLocalPoints(l,b).map(q=>({x:r.left+(b.x+q.x*Math.cos(a)-q.y*Math.sin(a))/p.width*r.width,y:r.top+(b.y+q.x*Math.sin(a)+q.y*Math.cos(a))/p.height*r.height}));})()`);
  await click('[data-select="arrow"]');const beforeTip=(await stored()).layers.find(l=>l.id==='arrow'),beforeNodes=await nodes(),tip=beforeNodes.at(-1);await drag(tip,{x:tip.x+90,y:tip.y-45});let afterNodes=await nodes();assert.ok(Math.hypot(afterNodes[0].x-beforeNodes[0].x,afterNodes[0].y-beforeNodes[0].y)<2,'tail stays fixed while editing the tip');assert.ok(Math.hypot(afterNodes.at(-1).x-tip.x-90,afterNodes.at(-1).y-tip.y+45)<2,'tip follows the pointer beyond its former frame');
  await click('#tUndo');await settle();assert.deepEqual((await stored()).layers.find(l=>l.id==='arrow'),beforeTip);await click('#tRedo');await settle();await click('[data-select="arrow"]');
  await click('[data-arrow-add-point]');await settle();assert.equal((await stored()).layers.find(l=>l.id==='arrow').arrowPoints.length,3);const bend=(await nodes())[1];await drag(bend,{x:bend.x-35,y:bend.y+55});afterNodes=await nodes();assert.ok(Math.hypot(afterNodes[1].x-bend.x+35,afterNodes[1].y-bend.y-55)<2,'bend follows the pointer');
  const middle={x:(afterNodes[0].x+afterNodes[1].x)/2,y:(afterNodes[0].y+afterNodes[1].y)/2};for(const count of [1,2]){await mouse('mousePressed',middle,0,count);await mouse('mouseReleased',middle,0,count);}await settle();assert.equal((await stored()).layers.find(l=>l.id==='arrow').arrowPoints.length,4,'double-click inserts a path point');await click('[data-arrow-remove-point]');await settle();assert.equal((await stored()).layers.find(l=>l.id==='arrow').arrowPoints.length,3);
  const variants=[];for(const style of ['solid','dashed','dotted','double','ribbon','neon']){await click(`[data-arrow-look="${style}"]`);await settle();assert.equal((await stored()).layers.find(l=>l.id==='arrow').arrowStyle,style);variants.push(await evaluate(`document.querySelector('#tCanvas').toDataURL()`));}assert.equal(new Set(variants).size,6,'all six arrow styles paint distinct pixels');
  await change('[data-field="arrowHead"]','open');await change('[data-field="arrowEnds"]','both');await change('[data-field="arrowWidth"]',20);await change('[data-field="arrowHeadSize"]',46);await change('[data-field="arrowCurve"]','step');await settle();
  await click('[data-object-look="glow"]');await change('[data-field="objectGlowColor"]','#ff5142');await click('[data-object-look="shadow"]');await change('[data-field="objectShadowOpacity"]',.6);await change('[data-field="objectShadowX"]',-8);await change('[data-field="objectShadowY"]',12);await change('[data-field="objectBlur"]',2);await settle();assert.equal((await stored()).layers.find(l=>l.id==='arrow').objectGlow,24);
  const effectCheck=await evaluate(`(async()=>{const F=await import('./thumbnail-object-effects.mjs'),render=blur=>{const c=document.createElement('canvas');c.width=400;c.height=300;const context=c.getContext('2d');context.translate(200,150);context.globalAlpha=.25;F.drawThumbnailObjectEffects(context,{id:'test',fill:'#ffd166',stroke:'#fff',strokeWidth:0,objectGlow:20,objectGlowColor:'#ff0000',objectShadow:true,objectBlur:blur},{w:140,h:80},1,ink=>{ink.fillStyle='#ffd166';ink.fillRect(-70,-40,140,80);});return c;};const sharp=render(0),soft=render(8);return{opacity:soft.getContext('2d').getImageData(0,0,400,300).data.every((n,i)=>i%4!==3||n<=64),blur:sharp.toDataURL()!==soft.toDataURL()};})()`);assert.equal(effectCheck.opacity,true,'object effects respect layer opacity');assert.equal(effectCheck.blur,true,'object blur changes pixels');
  await click('#tElementsButton');assert.equal(await evaluate(`document.querySelector('#tElementCategory option[value="objects"]')===null`),true);await click('#tMapsButton');await change('#tMapAssetSearch','tank');await click('[data-map-asset="tank"]');await settle();assert.equal((await stored()).layers.at(-1).glyph,'tank');await click('[data-object-look="shadow"]');await settle();
  const client=(x,y)=>evaluate(`(()=>{const r=document.querySelector('#tOverlay').getBoundingClientRect();return{x:r.left+${x}*r.width,y:r.top+${y}*r.height};})()`);
  await click('#tDrawArrow');const sketch=[await client(.12,.78),await client(.2,.7),await client(.28,.82),await client(.38,.7),await client(.5,.8)];await mouse('mousePressed',sketch[0]);for(const p of sketch.slice(1))await mouse('mouseMoved',p);await mouse('mouseReleased',sketch.at(-1));await settle();
  let drawn=(await stored()).layers.at(-1);assert.equal(drawn.type,'arrow');assert.ok(drawn.arrowPoints.length>=3&&drawn.arrowPoints.length<=32);const drawnNodes=await nodes();assert.ok(Math.hypot(drawnNodes[0].x-sketch[0].x,drawnNodes[0].y-sketch[0].y)<2);assert.ok(Math.hypot(drawnNodes.at(-1).x-sketch.at(-1).x,drawnNodes.at(-1).y-sketch.at(-1).y)<2);
  await click('#tDrawArrow');const a=await client(.6,.75),b=await client(.88,.87);await drag(a,b,8);assert.equal((await stored()).layers.at(-1).arrowPoints.length,2,'Shift sketches a straight arrow');
  const beforeCancel=await stored();await click('#tDrawArrow');await mouse('mousePressed',a);await mouse('mouseMoved',{x:a.x-80,y:a.y-35});await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await mouse('mouseReleased',a);await settle();assert.deepEqual(await stored(),beforeCancel,'Escape cancels a sketch without leaving a layer');
  await click(`[data-select="${drawn.id}"]`);const originalPoints=(await stored()).layers.find(l=>l.id===drawn.id).arrowPoints;await click('[data-layer-action="duplicate"]');await settle();const duplicate=(await stored()).layers.at(-1);const duplicateNodes=await nodes();await drag(duplicateNodes.at(-1),{x:duplicateNodes.at(-1).x+25,y:duplicateNodes.at(-1).y+20});assert.deepEqual((await stored()).layers.find(l=>l.id===drawn.id).arrowPoints,originalPoints,'duplicated arrows keep independent control points');
  const beforePath=await stored(),placed=[await client(.14,.55),await client(.3,.4),await client(.46,.58)];
  const place=async p=>{await mouse('mouseMoved',p);await mouse('mousePressed',p);await mouse('mouseReleased',p);};
  await click('#tDrawArrow');for(const p of placed)await place(p);
  assert.deepEqual(await stored(),beforePath,'clicked path points stay a draft until finished');assert.equal(await evaluate(`document.querySelector('#tFinishArrowPath').disabled`),false);
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await settle();
  const completed=await stored();assert.equal(completed.layers.length,beforePath.layers.length+1);assert.equal(completed.layers.at(-1).arrowPoints.length,3);assert.equal(completed.layers.at(-1).arrowCurve,'circular');
  const placedNodes=await nodes();assert.ok(placedNodes.every((p,i)=>Math.hypot(p.x-placed[i].x,p.y-placed[i].y)<2),'finished arrow follows the exact clicked path');
  await click('#tUndo');await settle();assert.deepEqual(await stored(),beforePath,'a multi-click path is one project undo step');await click('#tRedo');await settle();assert.deepEqual(await stored(),completed);
  await click('#tDrawArrow');for(const p of placed)await place(p);
  await click('#tUndo');assert.ok((await evaluate(`document.querySelector('#tArrowPathCount').textContent`)).startsWith('2 points'));await click('#tRedo');assert.ok((await evaluate(`document.querySelector('#tArrowPathCount').textContent`)).startsWith('3 points'));
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});await click('#tUndoArrowPath');assert.equal(await evaluate(`document.querySelector('#tFinishArrowPath').disabled`),true,'one point cannot become an arrow');await click('#tCancelArrowPath');assert.deepEqual(await stored(),completed,'cancel removes the draft without changing the project');
  await click('#tDrawArrow');await place(placed[0]);await place(placed[1]);await change('#tArrowPathCurve','smooth');
  for(const count of [1,2]){await mouse('mousePressed',placed[2],0,count);await mouse('mouseReleased',placed[2],0,count);}await settle();
  assert.equal((await stored()).layers.at(-1).arrowPoints.length,3,'double-click finishes without a duplicate or extra edit point');assert.equal((await stored()).layers.at(-1).arrowCurve,'smooth');assert.equal(await evaluate(`document.querySelector('#tArrowPathBar').hidden`),true);
  await click('#tDrawArrow');await place(placed[0]);await place(placed[1]);await click('#tFinishArrowPath');await settle();assert.equal((await stored()).layers.at(-1).arrowPoints.length,2,'Finish button commits the chosen path');
  const twoPointNodes=await nodes();await click('[data-arrow-round]');await settle();const roundedNodes=await nodes();assert.equal(roundedNodes.length,3,'rounding a straight arrow adds a circular bend');assert.ok(Math.hypot(roundedNodes[0].x-twoPointNodes[0].x,roundedNodes[0].y-twoPointNodes[0].y)<2&&Math.hypot(roundedNodes.at(-1).x-twoPointNodes.at(-1).x,roundedNodes.at(-1).y-twoPointNodes.at(-1).y)<2,'converting a straight arrow keeps its endpoints fixed');
  await click('[data-select="arrow"]');const beforeRoundNodes=await nodes();await click('[data-arrow-round]');await settle();assert.equal((await stored()).layers.find(l=>l.id==='arrow').arrowCurve,'circular');const afterRoundNodes=await nodes();assert.ok(afterRoundNodes.every((p,i)=>Math.hypot(p.x-beforeRoundNodes[i].x,p.y-beforeRoundNodes[i].y)<2),'rounding preserves the placed path anchors');
  const roundQuality=await evaluate(`(async()=>{
    const A=await import('./thumbnail-arrows.mjs'),F=await import('./thumbnail-object-effects.mjs');
    const cases=[['Semicircle',[{x:25,y:50},{x:50,y:10},{x:75,y:50}],'circular'],['Full circle',[{x:75,y:50},{x:50,y:90},{x:25,y:50},{x:50,y:10},{x:75,y:50}],'circular'],['Uneven S curve',[{x:8,y:80},{x:8.05,y:79.9},{x:30,y:10},{x:53,y:85},{x:53.01,y:84.9},{x:90,y:30}],'smooth'],['Tight round bend',[{x:44,y:50},{x:50,y:40.4},{x:56,y:50}],'circular']];
    const sheet=document.createElement('canvas');sheet.width=1200;sheet.height=840;const context=sheet.getContext('2d');context.fillStyle='#181b1d';context.fillRect(0,0,1200,840);const results=[];
    for(const [i,[name,points,curve]]of cases.entries()){
      const c=document.createElement('canvas');c.width=900;c.height=600;const ink=c.getContext('2d');ink.translate(450,300);const l={type:'arrow',fill:'#ffd166',stroke:'#fff',strokeWidth:0,arrowPoints:points,arrowCurve:curve,arrowWidth:16,arrowHeadSize:44};F.drawThumbnailObjectEffects(ink,l,{w:800,h:500},1,target=>A.drawThumbnailArrow(target,l,{w:800,h:500},1));
      const pixels=ink.getImageData(0,0,900,600).data,seen=new Uint8Array(900*600),queue=new Int32Array(900*600),sizes=[];
      for(let p=0;p<seen.length;p++)if(!seen[p]&&pixels[p*4+3]>32){let first=0,last=1;queue[0]=p;seen[p]=1;while(first<last){const at=queue[first++],x=at%900,y=Math.floor(at/900);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const X=x+dx,Y=y+dy;if(X<0||X>=900||Y<0||Y>=600)continue;const q=Y*900+X;if(!seen[q]&&pixels[q*4+3]>32){seen[q]=1;queue[last++]=q;}}}if(last>4)sizes.push(last);}
      results.push({name,components:sizes.length,ink:sizes.reduce((a,b)=>a+b,0)});const x=i%2*600,y=Math.floor(i/2)*420;context.drawImage(c,x,y,600,400);context.fillStyle='#e8deca';context.font='15px Arial';context.fillText(name,x+18,y+414);
    }
    return{results,sheet:sheet.toDataURL()};
  })()`);
  assert.ok(roundQuality.results.every(r=>r.components===1&&r.ink>1000),'rounded shafts and arrowheads form one unbroken shape: '+JSON.stringify(roundQuality.results));
  await writeFile(join(tmpdir(),'frameflow-thumbnail-rounded-arrows.png'),Buffer.from(roundQuality.sheet.split(',')[1],'base64'));
  const saved=await stored();await evaluate(`(async()=>{const M=await import('./thumbnail-project.mjs');M.validateThumbnailProject(${JSON.stringify(saved)});})()`);await click('#tSave');const backup=join(profile,'Object controls.framethumb.json');for(let i=0;i<100&&!existsSync(backup);i++)await sleep(100);assert.deepEqual(JSON.parse(await readFile(backup,'utf8')),saved);
  await click('#tExport');await waitFor(`!document.querySelector('#tExport').disabled&&document.querySelector('#tToast').textContent.includes('Exported')`);const png=join(profile,'Object controls.png');for(let i=0;i<100&&!existsSync(png);i++)await sleep(100);const bytes=await readFile(png);assert.equal(bytes.readUInt32BE(16),1280);assert.equal(bytes.readUInt32BE(20),720);
  assert.equal(await evaluate(`(async()=>{const image=new Image();image.src=${JSON.stringify('data:image/png;base64,'+bytes.toString('base64'))};await image.decode();const c=document.createElement('canvas');c.width=1280;c.height=720;c.getContext('2d').drawImage(image,0,0);return c.toDataURL()===document.querySelector('#tCanvas').toDataURL();})()`),true,'arrows, object effects and rotations export exactly as previewed');
  await writeFile(join(tmpdir(),'frameflow-thumbnail-object-controls.png'),bytes);await evaluate('location.reload()');await waitFor(`document.body.dataset.thumbnailReady==='true'`);assert.deepEqual(await stored(),saved,'free paths, rotation, glow and shadow survive reload');
  assert.deepEqual(errors,[]);console.log('Thumbnail objects passed: rotation, editable arrows and effects, freehand and clicked paths, live drafts, point undo/redo, Enter/double-click/Finish, cancellation, backup, exact PNG and reload.');
} finally {
  ws?.close(); chrome.kill(); server.closeAllConnections(); server.close();
  await new Promise(r => chrome.exitCode !== null ? r() : chrome.once('exit', r));
  assert.ok(resolve(profile).startsWith(resolve(tmpdir()) + sep));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
