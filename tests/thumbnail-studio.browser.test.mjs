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
  await cdp('Page.navigate',{url:`http://127.0.0.1:${port}/index.html#map`});
  await waitFor(`document.body.classList.contains('mode-map')&&document.querySelectorAll('#mDlCountry option').length>100`);
  assert.equal(await evaluate(`document.querySelector('#landing a[href="thumbnail.html"]').textContent`),'Thumbnail Studio');
  await evaluate(`document.querySelector('#mThumbnailLink').click()`);
  await waitFor(`document.body.dataset.thumbnailReady==='true'`);
  await waitFor(`document.querySelectorAll('[data-template][data-preview-ready="true"]').length===24`);
  assert.ok(await evaluate(`document.querySelector('#tCanvas').getContext('2d').getImageData(200,100,1,1).data[2]>0`),'photo-led default preview renders');
  await writeFile(join(tmpdir(),'frameflow-thumbnail-default.png'),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
  const styleSheet=await evaluate(`(async()=>{
    const M=await import('./thumbnail-project.mjs'),R=await import('./thumbnail-renderer.mjs'),keys=['retro','retroPrint','noir','investigation','cinematic','travel','darkDocumentary','archive','documentary'];
    const sheet=document.createElement('canvas');sheet.width=1440;sheet.height=918;const context=sheet.getContext('2d');context.fillStyle='#1c1e21';context.fillRect(0,0,sheet.width,sheet.height);
    for(const [i,key] of keys.entries()){const p=M.newThumbnailProject(key);await R.prepareThumbnailImages(p);const c=document.createElement('canvas');c.width=1280;c.height=720;R.drawThumbnail(c.getContext('2d'),p);const x=i%3*480,y=Math.floor(i/3)*306;context.drawImage(c,x,y,480,270);context.font='16px Arial';context.fillStyle='#eee5d6';context.fillText(M.THUMBNAIL_TEMPLATES.find(t=>t.id===key).name,x+12,y+293);}
    return sheet.toDataURL();
  })()`);
  await writeFile(join(tmpdir(),'frameflow-thumbnail-style-library.png'),Buffer.from(styleSheet.split(',')[1],'base64'));
  const banglaSheet=await evaluate(`(async()=>{
    const M=await import('./thumbnail-project.mjs'),R=await import('./thumbnail-renderer.mjs'),F=await import('./fonts.mjs'),keys=['banglaHistory','banglaGeopolitics','banglaCrisis','banglaEvidence','banglaDocumentary','banglaPoster'];
    const sheet=document.createElement('canvas');sheet.width=1440;sheet.height=612;const context=sheet.getContext('2d');context.fillStyle='#1c1e21';context.fillRect(0,0,sheet.width,sheet.height);
    for(const [i,key]of keys.entries()){const p=M.newThumbnailProject(key);await Promise.all([R.prepareThumbnailImages(p),F.loadFonts(p.layers.filter(l=>l.type==='text').map(l=>l.font))]);const c=document.createElement('canvas');c.width=1280;c.height=720;R.drawThumbnail(c.getContext('2d'),p);const x=i%3*480,y=Math.floor(i/3)*306;context.drawImage(c,x,y,480,270);context.font='600 15px "Hind Siliguri"';context.fillStyle='#eee5d6';context.fillText(M.THUMBNAIL_TEMPLATES.find(t=>t.id===key).name,x+12,y+294);}return sheet.toDataURL();
  })()`);
  await writeFile(join(tmpdir(),'frameflow-thumbnail-bangla-designs.png'),Buffer.from(banglaSheet.split(',')[1],'base64'));
  await evaluate(`document.querySelector('#tDesignSearch').value='retro';document.querySelector('#tDesignSearch').dispatchEvent(new Event('input'))`);
  assert.equal(await evaluate(`document.querySelectorAll('[data-template]:not([hidden])').length`),2,'design styles are searchable');
  await evaluate(`document.querySelector('#tDesignSearch').value='';document.querySelector('#tDesignSearch').dispatchEvent(new Event('input'))`);
  assert.equal(await evaluate(`document.querySelector('#tUseMap').disabled`),false,'Map Studio supplies a clean map frame');
  const stored=()=>evaluate(`new Promise((resolve,reject)=>{const r=indexedDB.open('frameflow-thumbnail-v1',1);r.onsuccess=()=>{const db=r.result,q=db.transaction('projects').objectStore('projects').get('latest');q.onsuccess=()=>{resolve(q.result);db.close();};q.onerror=()=>reject(q.error);};r.onerror=()=>reject(r.error);})`);
  const settle=()=>waitFor(`document.querySelector('#tSaveState').textContent==='Saved on this device'`);
  const click=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const change=(selector,value)=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(el.type==='checkbox')el.checked=${JSON.stringify(value)};else el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  const mouse=(type,p)=>cdp('Input.dispatchMouseEvent',{type,...p,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1});
  const drag=async(a,b)=>{await mouse('mousePressed',a);await mouse('mouseMoved',b);await mouse('mouseReleased',b);await settle();};
  const beforeNavigation=await evaluate(`document.querySelector('#tCanvas').toDataURL()`);
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('.t-library')).backgroundColor`),'rgb(28, 30, 33)','sidebars use the neutral studio palette');
  await click('#tElementsButton');assert.equal(await evaluate(`document.querySelectorAll('#tElements [data-add-element]').length`),52);assert.equal(await evaluate(`document.querySelector('#tTextureLibrary').hidden`),true);
  assert.equal(await evaluate(`document.querySelector('#tElementCategory option[value="textures"]')===null`),true,'textures are not mixed into element categories');
  await click('#tTexturesButton');assert.equal(await evaluate(`document.querySelectorAll('#tTextures [data-add-element]').length`),14);assert.equal(await evaluate(`document.querySelector('#tElementLibrary').hidden`),true);
  await writeFile(join(tmpdir(),'frameflow-thumbnail-textures-ui.png'),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
  await click('#tElementsButton');await evaluate(`document.querySelector('#tElementsButton').focus()`);await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});assert.equal(await evaluate(`document.querySelector('#tTexturesButton').getAttribute('aria-selected')`),'true','library tabs support keyboard navigation');
  for(const tab of ['text','photos','layers','design']){await click(`[data-library-tab="${tab}"]`);assert.equal(await evaluate(`document.querySelectorAll('[data-library-panel]:not([hidden])').length`),1);}
  const fitWidth=await evaluate(`document.querySelector('#tCanvas').getBoundingClientRect().width`);
  await click('#tZoomIn');assert.ok(await evaluate(`document.querySelector('#tCanvas').getBoundingClientRect().width`)>fitWidth);
  await click('#tZoomActual');assert.equal(await evaluate(`Math.round(document.querySelector('#tCanvas').getBoundingClientRect().width)`),1280,'actual size uses one CSS pixel per canvas pixel');
  const panPoint=await evaluate(`(()=>{const r=document.querySelector('#tStage').getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2};})()`),panBefore=await evaluate(`document.querySelector('#tStage').scrollLeft`);
  await click('#tHandTool');await drag(panPoint,{x:panPoint.x-30,y:panPoint.y-20});assert.ok(await evaluate(`document.querySelector('#tStage').scrollLeft`)>panBefore,'hand tool pans the canvas');
  await click('#tSelectTool');await evaluate(`document.querySelector('#tOverlay').focus()`);await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});
  const spacePan=await evaluate(`document.querySelector('#tStage').scrollLeft`);await drag(panPoint,{x:panPoint.x-20,y:panPoint.y});await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});assert.ok(await evaluate(`document.querySelector('#tStage').scrollLeft`)>spacePan,'Space temporarily pans while Select is active');
  const anchor=()=>evaluate(`(()=>{const r=document.querySelector('#tCanvas').getBoundingClientRect();return{x:(${panPoint.x}-r.left)/r.width,y:(${panPoint.y}-r.top)/r.height};})()`),beforeWheel=await anchor();
  await cdp('Input.dispatchMouseEvent',{type:'mouseWheel',...panPoint,deltaY:-100,deltaX:0,modifiers:2});await sleep(100);const afterWheel=await anchor();assert.ok(Math.abs(beforeWheel.x-afterWheel.x)<.003&&Math.abs(beforeWheel.y-afterWheel.y)<.003,'Ctrl-scroll zoom stays anchored under the pointer');
  await change('#tZoomValue',200);assert.equal(await evaluate(`Math.round(document.querySelector('#tCanvas').getBoundingClientRect().width)`),2560);
  await change('#tZoomValue',900);assert.equal(await evaluate(`document.querySelector('#tZoomValue').value`),'400','zoom clamps to 400%');
  await click('#tZoomFit');await waitFor(`document.querySelector('#tStage').dataset.zoomMode==='fit'`);assert.equal(await evaluate(`Math.round(document.querySelector('#tCanvas').getBoundingClientRect().width)`),Math.round(fitWidth));
  assert.equal(await evaluate(`document.querySelector('#tCanvas').toDataURL()`),beforeNavigation,'zoom and pan never change project pixels');
  const workspaceWidth=await evaluate(`document.querySelector('#tStage').clientWidth`);await click('#tToggleProperties');await click('#tToggleLibrary');await waitFor(`document.querySelector('#tStage').clientWidth>${workspaceWidth}+300`);
  assert.equal(await evaluate(`document.querySelector('#tToggleProperties').getAttribute('aria-expanded')`),'false');await click('#tElementsButton');assert.equal(await evaluate(`document.querySelector('#tToggleLibrary').getAttribute('aria-expanded')`),'true','tool tabs reopen the collapsed library');
  await click('#tToggleProperties');await click('#tDesignButton');await click('#tZoomFit');
  await writeFile(join(tmpdir(),'frameflow-thumbnail-ui.png'),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
  await click('#tPhotosButton');
  await click('#tUseMap');
  for(let i=0;i<100;i++){const p=await stored();if(p?.background.source.startsWith('data:image/jpeg'))break;await sleep(50);}await settle();
  assert.ok((await stored()).background.source.startsWith('data:image/jpeg'),'map frame is embedded in the thumbnail');
  for(const template of ['bold','split','documentary','breaking','minimal','beforeAfter','number','journal','focus','retro','retroPrint','noir','investigation','cinematic','travel','darkDocumentary','archive','blank']){
    await click(`[data-template="${template}"]`);await settle();
    const p=await stored();assert.equal(p.kind,'frameflow-thumbnail');assert.ok(p.background.source,'layout selection preserves the map background');
  }
  await click('#tDesignButton');await click('#tNew');await settle();assert.equal((await stored()).layers.length,0);
  await change('#tTextLanguage','en');await settle();
  await change('#tName','Thumbnail test');await settle();
  await click('#tTextButton');await click('#tAddText');await settle();
  await change('[data-field="text"]','A BETTER\nTHUMBNAIL');await change('#tFont','Arial');await change('[data-field="color"]','#ffd166');await settle();
  let p=await stored();const textId=p.layers[0].id;assert.equal(p.layers[0].text,'A BETTER\nTHUMBNAIL');assert.equal(p.layers[0].font,'Arial');assert.equal(p.layers[0].color,'#ffd166');
  await click('[data-text-preset="editorial"]');await settle();assert.equal((await stored()).layers[0].font,'Georgia');assert.equal((await stored()).layers[0].text,'A BETTER\nTHUMBNAIL','text styles preserve the wording');
  await click('[data-text-preset="headline"]');
  await change('[data-field="lineHeight"]',1.25);await change('[data-field="letterSpacing"]',1.5);await change('[data-field="verticalAlign"]','top');await change('[data-field="textCase"]','upper');await change('[data-field="underline"]',true);
  await change('[data-field="highlightText"]','BETTER | THUMBNAIL');await change('[data-field="highlightColor"]','#ef476f');await settle();
  const accentPixels=await evaluate(`(()=>{const d=document.querySelector('#tCanvas').getContext('2d').getImageData(0,0,1280,720).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>180&&d[i+1]<120&&d[i+2]<170)n++;return n;})()`);
  assert.ok(accentPixels>100,'word emphasis changes the rendered text pixels');
  await change('[data-field="highlightMode"]','marker');await change('[data-field="highlightColor"]','#ffd166');
  await change('[data-field="box"]',true);await change('[data-field="boxColor"]','#13212b');await change('[data-field="boxOpacity"]',.65);await change('[data-field="boxPadding"]',16);
  await change('[data-field="shadowBlur"]',12);await change('[data-field="shadowX"]',2);await change('[data-field="shadowY"]',5);await change('[data-field="shadowOpacity"]',.65);await settle();
  assert.equal((await stored()).layers[0].lineHeight,1.25);assert.equal((await stored()).layers[0].highlightMode,'marker');
  await click('[data-text-place="top-left"]');await settle();p=await stored();assert.ok(p.layers[0].x<50&&p.layers[0].y<50,'quick placement moves the text frame');
  await click('[data-text-place="middle-center"]');await settle();assert.equal((await stored()).layers[0].x,50);assert.equal((await stored()).layers[0].y,50);
  await click('#tZoomActual');
  const beforeInline=await stored(),editPoint=await evaluate(`(()=>{const r=document.querySelector('#tOverlay').getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2};})()`);
  for(const count of [1,2]){await cdp('Input.dispatchMouseEvent',{type:'mousePressed',...editPoint,button:'left',buttons:1,clickCount:count});await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',...editPoint,button:'left',buttons:0,clickCount:count});}
  await waitFor(`document.activeElement?.id==='tInlineText'`);
  assert.ok(Math.abs(await evaluate(`document.querySelector('#tInlineText').parentElement.getBoundingClientRect().width`)-beforeInline.layers[0].w/100*1280)<1,'direct text editor follows the actual zoom scale');
  await evaluate(`(()=>{const el=document.querySelector('#tInlineText');el.value=${JSON.stringify('Typed on canvas\nA second line')};el.dispatchEvent(new Event('input',{bubbles:true}));el.setSelectionRange(0,5);})()`);
  await click('#tTextHighlight');
  await click('#tTextDone');await settle();const inlineProject=await stored();assert.equal(inlineProject.layers[0].text,'Typed on canvas\nA second line');assert.ok(inlineProject.layers[0].highlightText.includes('Typed'),'selected words can be emphasized directly');assert.equal(await evaluate(`document.querySelector('#tInlineText')`),null);
  await click('#tZoomFit');
  await click('#tUndo');await settle();assert.deepEqual(await stored(),beforeInline,'an inline edit is one undo action');
  await click('#tRedo');await settle();assert.deepEqual(await stored(),inlineProject);
  await click(`[data-select="${textId}"]`);await click('[data-edit-canvas]');await waitFor(`document.querySelector('#tInlineText')`);
  await evaluate(`(()=>{const el=document.querySelector('#tInlineText');el.value='Discard this edit';el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await click('#tTextCancel');await settle();assert.deepEqual(await stored(),inlineProject,'cancel restores the text and its styling');
  await click('#tAddSubtitle');await settle();assert.equal((await stored()).layers.at(-1).fontSize,40);await click('#tUndo');await settle();
  await click('#tAddCaption');await settle();assert.equal((await stored()).layers.at(-1).box,true);await click('#tUndo');await settle();await click(`[data-select="${textId}"]`);
  await click('#tElementsButton');await click('.t-annotations summary');await click('#tAddRect');await settle();await click('[data-layer-action="back"]');await settle();
  p=await stored();assert.equal(p.layers[0].type,'rect');assert.equal(p.layers[1].id,textId,'arranging places the panel under the headline');
  await click(`[data-select="${textId}"]`);
  const layerPoint=corner=>evaluate(`(async()=>{const M=await import('./thumbnail-project.mjs'),r=await new Promise(resolve=>{const q=indexedDB.open('frameflow-thumbnail-v1',1);q.onsuccess=()=>{const db=q.result,s=db.transaction('projects').objectStore('projects').get('latest');s.onsuccess=()=>{resolve(s.result);db.close();};};}),l=r.layers.find(l=>l.id==='${textId}'),b=M.thumbnailLayerBox(r,l),c=document.querySelector('#tOverlay').getBoundingClientRect();return{x:c.left+(b.x+${corner?'b.w/2':'0'})/r.width*c.width,y:c.top+(b.y+${corner?'b.h/2':'0'})/r.height*c.height};})()`);
  const old=(await stored()).layers.find(l=>l.id===textId),point=await layerPoint(false);
  await drag(point,{x:point.x+45,y:point.y-20});
  let moved=(await stored()).layers.find(l=>l.id===textId);assert.notEqual(moved.x,old.x);assert.notEqual(moved.y,old.y,'drag edits the headline position');
  const corner=await layerPoint(true);await drag(corner,{x:corner.x+25,y:corner.y+15});
  const resized=(await stored()).layers.find(l=>l.id===textId);assert.ok(resized.w>moved.w&&resized.h>moved.h,'corner drag resizes a text frame');
  await change('[data-field="rotation"]',12);await settle();assert.equal((await stored()).layers.find(l=>l.id===textId).rotation,12);
  const rotationProject=await stored();
  const rotatePoints=delta=>evaluate(`(async()=>{const M=await import('./thumbnail-project.mjs'),p=${JSON.stringify(rotationProject)},l=p.layers.find(l=>l.id==='${textId}'),b=M.thumbnailLayerBox(p,l),r=document.querySelector('#tOverlay').getBoundingClientRect(),u=p.width/r.width,d=b.h/2+24*u,at=angle=>({x:r.left+(b.x+d*Math.sin(angle*Math.PI/180))/p.width*r.width,y:r.top+(b.y-d*Math.cos(angle*Math.PI/180))/p.height*r.height});return{start:at(l.rotation),end:at(l.rotation+${delta})};})()`);
  const rotationPoints=await rotatePoints(52);await drag(rotationPoints.start,rotationPoints.end);let rotated=(await stored()).layers.find(l=>l.id===textId);assert.ok(Math.abs(rotated.rotation-64)<1,'round handle rotates text directly');assert.equal(rotated.x,resized.x);assert.equal(rotated.y,resized.y);
  await click('#tUndo');await settle();assert.deepEqual(await stored(),rotationProject,'rotation handle is one undo action');await click(`[data-select="${textId}"]`);
  const snapPoints=await rotatePoints(20);await mouse('mousePressed',snapPoints.start);await mouse('mouseMoved',{...snapPoints.end,modifiers:8});await mouse('mouseReleased',{...snapPoints.end,modifiers:8});await settle();assert.equal((await stored()).layers.find(l=>l.id===textId).rotation%15,0,'Shift snaps rotation to 15 degrees');
  await click('#tUndo');await settle();await click(`[data-select="${textId}"]`);
  await click('[data-text-effect="sunset"]');await settle();assert.equal((await stored()).layers.find(l=>l.id===textId).textFill,'linear');assert.equal((await stored()).layers.find(l=>l.id===textId).text,rotationProject.layers.find(l=>l.id===textId).text,'effect presets preserve editable wording');
  await click('[data-open-text-section="Text fill"]');await change('[data-field="textFill"]','radial');await change('[data-field="gradientStart"]','#fff3a2');await change('[data-field="gradientEnd"]','#e63883');await change('[data-field="gradientMiddle"]',true);await change('[data-field="gradientMid"]','#ff9f43');
  await click('[data-open-text-section="Warp & rotation"]');await change('[data-field="warp"]','flag');await change('[data-field="warpAmount"]',55);
  await click('[data-open-text-section="3D depth"]');await change('[data-field="depth3d"]',true);await change('[data-field="depth"]',28);await change('[data-field="depthAngle"]',35);await change('[data-field="depthColor"]','#283950');await settle();
  await click('[data-open-text-section="Skew, shear & stretch"]');
  assert.equal(await evaluate(`document.querySelector('[data-field="skewX"]').closest('details').open`),true,'Skew / shear opens the dedicated transform controls');
  const beforeShear=await stored();await click('[data-text-shear="poster"]');await settle();
  const posterShear=await stored(),expectedShear=structuredClone(beforeShear);Object.assign(expectedShear.layers.find(l=>l.id===textId),{skewX:-14,skewY:-6,textScaleX:1.12,textScaleY:1.1});assert.deepEqual(posterShear,expectedShear,'shear preset preserves wording, typography, rotation, warp, gradient and 3D');
  await click('#tUndo');await settle();assert.deepEqual(await stored(),beforeShear,'a shear preset is one undo step');await click('#tRedo');await settle();assert.deepEqual(await stored(),posterShear);await click(`[data-select="${textId}"]`);
  await click('[data-text-shear="reset"]');await settle();const upright=structuredClone(posterShear);Object.assign(upright.layers.find(l=>l.id===textId),{skewX:0,skewY:0,textScaleX:1,textScaleY:1});assert.deepEqual(await stored(),upright,'upright reset preserves the other effects');
  await evaluate(`(()=>{const r=document.querySelector('[data-field="textScaleX"]');for(const value of [110,120,135]){r.value=value;r.dispatchEvent(new Event('input',{bubbles:true}));}r.dispatchEvent(new Event('change',{bubbles:true}));})()`);await settle();
  const stretched=await stored();assert.equal(stretched.layers.find(l=>l.id===textId).textScaleX,1.35);assert.equal(await evaluate(`Number(document.querySelector('[data-proxy-field="textScaleX"]').value)`),135,'live slider synchronizes its precise percent value');
  await click('#tUndo');await settle();assert.deepEqual(await stored(),upright,'a live stretch gesture is one undo step');await click('#tRedo');await settle();assert.deepEqual(await stored(),stretched);await click(`[data-select="${textId}"]`);
  await change('[data-proxy-field="textScaleY"]',125);await change('[data-proxy-field="skewX"]',12);await change('[data-field="skewY"]',-6);await change('[data-field="flipX"]',true);await settle();
  const effectsProject=await stored(),effectText=effectsProject.layers.find(l=>l.id===textId);assert.equal(effectText.warp,'flag');assert.equal(effectText.depth,28);assert.equal(effectText.skewX,12);assert.equal(effectText.gradientMiddle,true);assert.equal(effectText.textScaleX,1.35);assert.equal(effectText.textScaleY,1.25);assert.equal(await evaluate(`Number(document.querySelector('[data-field="textScaleY"]').value)`),125,'precise value updates the slider');
  await click('[data-edit-canvas]');assert.ok(await evaluate(`document.querySelector('#tTextEditHint').textContent.includes('effects')`),'source text remains directly editable while effects are active');await click('#tTextCancel');await settle();assert.deepEqual(await stored(),effectsProject);
  await writeFile(join(tmpdir(),'frameflow-thumbnail-text-effects-ui.png'),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
  const effectRendering=await evaluate(`(async()=>{
    const M=await import('./thumbnail-project.mjs'),T=await import('./thumbnail-text.mjs');
    const render=extra=>{const c=document.createElement('canvas');c.width=640;c.height=300;const ctx=c.getContext('2d');ctx.translate(320,150);ctx.globalAlpha=extra.opacity??1;const l=M.thumbnailLayer('text',{text:'বাংলা TYPE',font:'Arial',fontSize:76,align:'center',shadow:false,...extra});ctx.strokeStyle=l.stroke;ctx.lineWidth=l.strokeWidth;T.drawThumbnailText(ctx,l,{w:580,h:230},1);return c;};
    const pixels=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    const flat=render({}).toDataURL(),keys=['arc','wave','flag','bulge','pinch'],warps=keys.map(warp=>{const c=render({warp,warpAmount:85,strokeWidth:2});let outside=0,ink=0;const d=pixels(c);for(let y=0;y<300;y++)for(let x=0;x<640;x++)if(d[(y*640+x)*4+3]){ink++;if(x<28||x>612||y<33||y>267)outside++;}return{warp,changed:c.toDataURL()!==flat,stable:c.toDataURL()===render({warp,warpAmount:85,strokeWidth:2}).toDataURL(),ink,outside};});
    const transforms=[{skewX:45,skewY:30},{skewX:-45,skewY:-30},{textScaleX:.5,textScaleY:2},{textScaleX:2,textScaleY:.5},{skewX:18,skewY:-10,textScaleX:1.35,textScaleY:1.25,warp:'flag',depth3d:true,depth:24}],shears=transforms.map(style=>{const c=render(style),d=pixels(c);let ink=0,outside=0;for(let y=0;y<300;y++)for(let x=0;x<640;x++)if(d[(y*640+x)*4+3]){ink++;if(x<28||x>612||y<33||y>267)outside++;}return{changed:c.toDataURL()!==flat,stable:c.toDataURL()===render(style).toDataURL(),ink,outside};});
    const gradient=pixels(render({text:'GRADIENT',textFill:'linear',gradientStart:'#ff0000',gradientEnd:'#0000ff',gradientAngle:0}));let red=0,blue=0;for(let i=0;i<gradient.length;i+=4)if(gradient[i+3]>100){if(gradient[i]>gradient[i+2]*1.5)red++;if(gradient[i+2]>gradient[i]*1.5)blue++;}
    const depth=pixels(render({text:'DEPTH',depth3d:true,depth:30,depthColor:'#ff0000',depthShade:false}));let sides=0;for(let i=0;i<depth.length;i+=4)if(depth[i]>150&&depth[i+1]<50&&depth[i+2]<50&&depth[i+3]>100)sides++;
    const opacity=pixels(render({warp:'arc',depth3d:true,depth:24,opacity:.25})).every((n,i)=>i%4!==3||n<=64);
    const variants=[['Arc',{warp:'arc',warpAmount:80}],['Wave',{warp:'wave',warpAmount:65}],['Flag',{warp:'flag',warpAmount:65}],['Bulge',{warp:'bulge',warpAmount:90}],['Pinch',{warp:'pinch',warpAmount:90}],['Gradient',{textFill:'linear',gradientStart:'#ffe699',gradientEnd:'#ff527e',gradientAngle:90}],['3D depth',{depth3d:true,depth:30,depthColor:'#364d74'}],['Warp + gradient + 3D',{warp:'arc',warpAmount:60,textFill:'linear',gradientStart:'#bcecff',gradientEnd:'#4c8fff',depth3d:true,depth:20,depthColor:'#20365a',skewX:12}]],sheet=document.createElement('canvas');sheet.width=960;sheet.height=800;const sc=sheet.getContext('2d');sc.fillStyle='#1c1e21';sc.fillRect(0,0,960,800);variants.forEach(([name,style],i)=>{const x=i%2*480,y=Math.floor(i/2)*200;sc.drawImage(render({text:'WARP & TYPE',...style}),x,y,480,175);sc.fillStyle='#a7adb7';sc.font='13px Arial';sc.fillText(name,x+22,y+190);});
    return{warps,shears,red,blue,sides,opacity,sheet:sheet.toDataURL()};
  })()`);
  assert.ok(effectRendering.warps.every(w=>w.changed&&w.stable&&w.ink>300&&w.outside===0),JSON.stringify(effectRendering.warps));assert.ok(effectRendering.red>300&&effectRendering.blue>300,'gradient paints both colors into the actual glyphs');assert.ok(effectRendering.sides>100,'3D depth creates visible colored sides');assert.ok(effectRendering.opacity,'combined effects composite once at the layer opacity');
  assert.ok(effectRendering.shears.every(s=>s.changed&&s.stable&&s.ink>300&&s.outside===0),'shear and independent stretch render visibly, deterministically and within the frame: '+JSON.stringify(effectRendering.shears));
  await writeFile(join(tmpdir(),'frameflow-thumbnail-text-effects.png'),Buffer.from(effectRendering.sheet.split(',')[1],'base64'));
  await click('[data-layer-action="duplicate"]');await settle();const duplicated=await stored();assert.equal(duplicated.layers.length,3);
  await click('#tUndo');await settle();assert.equal((await stored()).layers.length,2);await click('#tRedo');await settle();assert.deepEqual(await stored(),duplicated,'duplicate supports undo and redo');
  const fixture=join(profile,'subject.svg');await writeFile(fixture,'<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#25634b"/><circle cx="300" cy="200" r="140" fill="#ffd166"/></svg>');
  const upload=async(selector,file)=>{const root=await cdp('DOM.getDocument'),node=await cdp('DOM.querySelector',{nodeId:root.root.nodeId,selector});await cdp('DOM.setFileInputFiles',{nodeId:node.nodeId,files:[file]});};
  await click('#tPhotosButton');await click('#tAddImage');await upload('#tImageFile',fixture);
  await waitFor(`document.querySelector('#tInspectorTitle').textContent==='Image'`);await settle();
  p=await stored();assert.equal(p.layers.at(-1).type,'image');assert.equal(p.layers.at(-1).fit,'contain');assert.ok(p.layers.at(-1).source.startsWith('data:image/png'),'uploaded SVG artwork is safely embedded as raster image');
  const beforePhotoLook=await stored();await click('[data-photo-look="soft"]');await settle();
  assert.equal((await stored()).layers.at(-1).blur,12,'photo looks apply to the selected image');
  assert.deepEqual((await stored()).background,beforePhotoLook.background,'photo-layer looks keep the background independent');
  await click('#tUndo');await settle();assert.deepEqual(await stored(),beforePhotoLook,'a photo look is one undo step');
  await click('#tDeselect');await click('[data-background-image]');await upload('#tImageFile',fixture);await settle();
  await waitFor(`document.querySelector('[data-remove-background]')!==null`);await settle();assert.ok((await stored()).background.source);
  for(const key of ['retro','documentary','noir','faded','cinematic','dusk','soft']){
    const before=await stored();await click(`[data-photo-look="${key}"]`);await settle();
    const style=await evaluate(`(async()=>{const E=await import('./thumbnail-photo-effects.mjs');return E.THUMBNAIL_PHOTO_LOOKS['${key}'].style;})()`),after=await stored();
    for(const [field,value] of Object.entries(style))assert.equal(after.background[field],value,key+': '+field);
    assert.deepEqual(after.layers,before.layers,'background looks preserve editable layers');
    await click('#tUndo');await settle();assert.deepEqual(await stored(),before,key+' undoes in one step');
  }
  await change('[data-field="background.dim"]',.4);await settle();assert.equal((await stored()).background.dim,.4);
  await change('[data-field="background.zoom"]',1.4);await change('[data-field="background.focusX"]',65);await change('[data-field="background.focusY"]',40);await change('[data-field="background.contrast"]',1.1);await change('[data-field="background.brightness"]',1.05);await change('[data-field="background.saturation"]',0);await settle();
  const gray=await evaluate(`[...document.querySelector('#tCanvas').getContext('2d').getImageData(4,4,1,1).data]`);assert.ok(Math.abs(gray[0]-gray[1])<=1&&Math.abs(gray[1]-gray[2])<=1,'photo saturation controls the actual pixels');
  await change('[data-field="background.saturation"]',1);await change('[data-field="background.scrim"]','bottom');await change('[data-field="background.scrimOpacity"]',.55);await settle();
  const adjusted=(await stored()).background;assert.equal(adjusted.zoom,1.4);assert.equal(adjusted.focusX,65);assert.equal(adjusted.focusY,40);assert.equal(adjusted.scrim,'bottom');assert.equal(adjusted.scrimOpacity,.55);
  const beforeBlur=await evaluate(`document.querySelector('#tCanvas').toDataURL()`);
  await change('[data-field="background.blur"]',8);await settle();
  assert.notEqual(await evaluate(`document.querySelector('#tCanvas').toDataURL()`),beforeBlur,'blur changes the actual photo pixels');
  for(const [field,value] of [['sepia',.3],['tintColor','#457084'],['tintOpacity',.15],['vignette',.45],['scrim','top'],['shadeColor','#101b2b'],['shadeSoftness',.8],['letterbox',.06]])await change(`[data-field="background.${field}"]`,value);
  await settle();assert.equal((await stored()).background.letterbox,.06);assert.equal((await stored()).background.sepia,.3);
  const shadePixels=await evaluate(`(async()=>{
    const M=await import('./thumbnail-project.mjs'),R=await import('./thumbnail-renderer.mjs');
    const sample=kind=>{const p=M.newThumbnailProject('blank');p.width=320;p.height=180;p.background.color='#ffffff';p.background.scrim=kind;p.background.scrimOpacity=.8;const c=document.createElement('canvas');c.width=p.width;c.height=p.height;R.drawThumbnail(c.getContext('2d'),p);const at=(x,y)=>c.getContext('2d').getImageData(x,y,1,1).data[0];return{top:at(160,2),bottom:at(160,177),left:at(2,90),right:at(317,90),center:at(160,90)};};
    return Object.fromEntries(['top','bottom','left','right','spotlight','center'].map(key=>[key,sample(key)]));
  })()`);
  assert.ok(shadePixels.top.top<shadePixels.top.bottom&&shadePixels.bottom.bottom<shadePixels.bottom.top);
  assert.ok(shadePixels.left.left<shadePixels.left.right&&shadePixels.right.right<shadePixels.right.left);
  assert.ok(shadePixels.spotlight.left<shadePixels.spotlight.center&&shadePixels.center.center<shadePixels.center.left,'radial shades darken the intended region');
  const renderedElements=await evaluate(`(async()=>{
    const E=await import('./thumbnail-elements.mjs'),M=await import('./thumbnail-project.mjs');
    const render=(key,seed=217,extra={})=>{const c=document.createElement('canvas');c.width=320;c.height=180;const ctx=c.getContext('2d'),s=E.THUMBNAIL_ELEMENTS[key],l=M.thumbnailLayer(s.group==='textures'?'texture':'element',{...E.thumbnailElementDefaults(key),seed,blendMode:'source-over',...extra});ctx.translate(160,90);ctx.globalAlpha=l.opacity;(s.group==='textures'?E.drawThumbnailTexture:E.drawThumbnailElement)(ctx,l,{w:300,h:160});return c;};
    const results=Object.keys(E.THUMBNAIL_ELEMENTS).map(key=>({key,visible:render(key).getContext('2d').getImageData(0,0,320,180).data.some((n,i)=>i%4===3&&n>0),stable:render(key).toDataURL()===render(key).toDataURL()}));
    const sheet=document.createElement('canvas');sheet.width=800;sheet.height=Math.ceil(results.length/4)*126;const context=sheet.getContext('2d');context.fillStyle='#293038';context.fillRect(0,0,sheet.width,sheet.height);
    results.forEach(({key},i)=>{const x=i%4*200,y=Math.floor(i/4)*126;context.drawImage(render(key),x+10,y+3,180,100);context.fillStyle='#eee6d9';context.font='12px Arial';context.fillText(E.THUMBNAIL_ELEMENTS[key].name,x+12,y+119);});
    const translucent=render('dry-brush',217,{opacity:.25}).getContext('2d').getImageData(0,0,320,180).data;
    return{results,sheet:sheet.toDataURL(),opacityCorrect:translucent.every((n,i)=>i%4!==3||n<=64),brushVariation:render('dry-brush').toDataURL()!==render('dry-brush',218).toDataURL(),grainVariation:render('grain').toDataURL()!==render('grain',218).toDataURL()};
  })()`);
  assert.ok(renderedElements.results.every(r=>r.visible&&r.stable),JSON.stringify(renderedElements.results));assert.ok(renderedElements.brushVariation&&renderedElements.grainVariation,'stored variations change the actual ink and texture pixels');assert.ok(renderedElements.opacityCorrect,'overlapping brush fibers respect the opacity of the whole layer');
  await writeFile(join(tmpdir(),'frameflow-thumbnail-elements.png'),Buffer.from(renderedElements.sheet.split(',')[1],'base64'));
  await click('#tElementsButton');assert.equal(await evaluate(`document.querySelectorAll('#tElements [data-add-element]').length`),52);
  await change('#tElementCategory','arrows');assert.equal(await evaluate(`document.querySelectorAll('#tElements [data-add-element]').length`),6);
  await change('#tElementCategory','');await evaluate(`document.querySelector('#tElementSearch').value='question';document.querySelector('#tElementSearch').dispatchEvent(new Event('input'))`);
  assert.equal(await evaluate(`document.querySelectorAll('#tElements [data-add-element]').length`),1);
  await evaluate(`document.querySelector('#tElementSearch').value='';document.querySelector('#tElementSearch').dispatchEvent(new Event('input'))`);
  for(const [index,key] of ['dry-brush','loop-arrow','rough-circle','question'].entries()){
    await click(`[data-add-element="${key}"]`);await change('[data-field="x"]',15+index*22);await change('[data-field="y"]',12);await change('[data-field="w"]',18);await change('[data-field="h"]',18);await settle();assert.equal((await stored()).layers.at(-1).element,key);
  }
  await change('[data-field="fill"]','#ef476f');await change('[data-field="flipX"]',true);await change('[data-field="rotation"]',-15);await settle();
  assert.equal((await stored()).layers.at(-1).flipX,true);assert.equal((await stored()).layers.at(-1).fill,'#ef476f');
  await click('#tElementsButton');await change('#tElementCategory','shades');
  assert.equal(await evaluate(`document.querySelectorAll('#tElements [data-add-element]').length`),6);
  await click('[data-add-element="shade-bottom"]');await settle();assert.equal((await stored()).layers.at(-1).locked,true,'full-canvas shades do not intercept canvas editing');
  await change('[data-field="roughness"]',.35);await change('[data-field="opacity"]',.5);await settle();
  await click('#tTexturesButton');await click('[data-add-element="grain"]');await settle();const textureId=(await stored()).layers.at(-1).id;
  assert.equal((await stored()).layers.at(-1).locked,true);assert.equal(await evaluate(`document.querySelector('#tInspectorTitle').textContent`),'Texture');
  await change('[data-field="opacity"]',.4);await change('[data-field="blendMode"]','overlay');await change('[data-field="textureScale"]',1.5);await change('[data-field="textureDensity"]',.65);
  await click('[data-element-variation]');await settle();let texture=(await stored()).layers.at(-1);assert.notEqual(texture.seed,217);assert.equal(texture.textureScale,1.5);assert.equal(texture.textureDensity,.65);
  const centerPoint=await evaluate(`(()=>{const r=document.querySelector('#tOverlay').getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2};})()`);
  await mouse('mousePressed',centerPoint);await mouse('mouseReleased',centerPoint);assert.equal(await evaluate(`document.querySelector('#tInspectorTitle').textContent`),'Image','locked texture does not intercept editing beneath');
  await click(`[data-select="${textureId}"]`);await evaluate(`document.querySelector('#tOverlay').focus()`);
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
  await settle();assert.equal((await stored()).layers.at(-1).x,50,'locked textures cannot be nudged accidentally');
  await click(`[data-lock="${textureId}"]`);await settle();assert.equal((await stored()).layers.at(-1).locked,false);
  const textureCorner=await evaluate(`(()=>{const r=document.querySelector('#tOverlay').getBoundingClientRect();return{x:r.left+r.width-2,y:r.top+r.height-2};})()`);
  await drag(textureCorner,{x:textureCorner.x-20,y:textureCorner.y-10});assert.ok((await stored()).layers.at(-1).w<100,'unlocked texture corners resize directly');
  await change('[data-field="x"]',50);await change('[data-field="y"]',50);await change('[data-field="w"]',100);await change('[data-field="h"]',100);await change('[data-field="locked"]',true);await settle();
  const texturedPixels=await evaluate(`document.querySelector('#tCanvas').toDataURL()`);await click(`[data-visible="${textureId}"]`);await settle();assert.notEqual(await evaluate(`document.querySelector('#tCanvas').toDataURL()`),texturedPixels,'texture blend and intensity affect the composition');
  await click('#tUndo');await settle();assert.equal(await evaluate(`document.querySelector('#tCanvas').toDataURL()`),texturedPixels,'undo restores the exact texture pattern');
  await click('#tSave');
  const backup=join(profile,'Thumbnail test.framethumb.json');
  for(let i=0;i<100&&!existsSync(backup);i++)await sleep(100);
  assert.ok(existsSync(backup),'project backup downloads');const saved=JSON.parse(await readFile(backup,'utf8'));assert.deepEqual(saved,await stored());
  await change('#tZoomValue',200);await click('#tExport');await waitFor(`!document.querySelector('#tExport').disabled&&document.querySelector('#tToast').textContent.includes('Exported')`);
  const png=join(profile,'Thumbnail test.png');for(let i=0;i<100&&!existsSync(png);i++)await sleep(100);
  const bytes=await readFile(png);assert.equal(bytes.readUInt32BE(16),1280);assert.equal(bytes.readUInt32BE(20),720);assert.ok(bytes.length>1000,'PNG contains the complete composition');
  assert.equal(await evaluate(`(async()=>{const image=new Image();image.src=${JSON.stringify('data:image/png;base64,'+bytes.toString('base64'))};await image.decode();const c=document.createElement('canvas');c.width=1280;c.height=720;c.getContext('2d').drawImage(image,0,0);return c.toDataURL()===document.querySelector('#tCanvas').toDataURL();})()`),true,'PNG export includes every brush, symbol and texture exactly as previewed');
  await change('#tExportType','image/jpeg');await click('#tExport');await waitFor(`!document.querySelector('#tExport').disabled&&document.querySelector('#tToast').textContent.includes('JPEG')`);
  const jpg=join(profile,'Thumbnail test.jpg');for(let i=0;i<100&&!existsSync(jpg);i++)await sleep(100);
  const jpeg=await readFile(jpg);assert.equal(jpeg[0],255);assert.equal(jpeg[1],216,'JPEG export is available');
  await change('#tFormat','1080,1920');await settle();
  assert.deepEqual(await evaluate(`[document.querySelector('#tCanvas').width,document.querySelector('#tCanvas').height]`),[1080,1920]);
  assert.equal(await evaluate(`(()=>{const a=document.querySelector('#tStage').getBoundingClientRect(),b=document.querySelector('#tCanvas').getBoundingClientRect();return b.width<=a.width&&b.height<=a.height;})()`),true,'portrait design fits the workspace');
  await click('#tOpen');await upload('#tProjectFile',backup);await waitFor(`document.querySelector('#tCanvas').width===1280`);await settle();assert.deepEqual(await stored(),saved,'opening a backup restores its editable layers and images');
  await evaluate('location.reload()');await waitFor(`document.body.dataset.thumbnailReady==='true'`);assert.deepEqual(await stored(),saved,'autosaved projects restore after reload');
  await writeFile(join(tmpdir(),'frameflow-thumbnail-studio.png'),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
  await cdp('Network.enable');await cdp('Network.setBlockedURLs',{urls:['https://fonts.googleapis.com/*','https://fonts.gstatic.com/*','https://db.onlinewebfonts.com/*']});
  const localFonts=await evaluate(`(async()=>{const F=await import('./fonts.mjs'),B=await import('./assets/fonts/bangla/catalog.mjs');const result=await F.loadFonts(Object.keys(B.BUNDLED_BANGLA_FONTS));return{loaded:result.every(Boolean),families:Object.keys(B.BUNDLED_BANGLA_FONTS).filter(name=>[...document.fonts].some(face=>face.family.replace(/^['"]|['"]$/g,'')===name&&face.status==='loaded'))};})()`);
  assert.equal(localFonts.loaded,true);assert.equal(localFonts.families.length,11,'all bundled Bangla families load without Google Fonts');
  await click('#tTextButton');await change('#tTextLanguage','bn');await settle();
  const presetKeys=await evaluate(`(async()=>{const {THUMBNAIL_TEXT_PRESETS:P}=await import('./thumbnail-text.mjs');return Object.keys(P);})()`);
  assert.equal(await evaluate(`document.querySelectorAll('[data-add-bangla-style]').length`),16);
  assert.equal(await evaluate(`document.querySelectorAll('[data-add-text-style] canvas').length`),8,'English styles have rendered previews');
  for(const key of ['bnGold','bnWhite','bnCrisis','bnRed','bnDocumentary','bnPoster','bnRounded','bnHand','bnSubtitle','bnCaption']){
    await click(`[data-add-bangla-style="${key}"]`);await settle();const text=(await stored()).layers.at(-1);assert.match(text.text,/[\u0980-\u09ff]/);assert.equal(text.letterSpacing,0,'Bangla presets preserve connected glyphs');
  }
  await click('[data-add-bangla-style="bnGold"]');await change('[data-field="text"]','রাষ্ট্রশক্তির দ্বন্দ্ব ও স্বাধীনতা');await settle();
  for(const key of presetKeys){
    await click(`[data-text-preset="${key}"]`);await settle();const before=await stored(),layer=before.layers.at(-1);
    assert.equal(layer.text,'রাষ্ট্রশক্তির দ্বন্দ্ব ও স্বাধীনতা','style changes preserve the wording');
    const beforePixels=await evaluate(`document.querySelector('#tCanvas').toDataURL()`);
    await change('[data-field="color"]','#00e5a0');await settle();const after=await stored(),colored=after.layers.at(-1);
    assert.equal(colored.color,'#00e5a0');assert.equal(colored.textFill,'solid',key+' main color overrides gradient fill');
    assert.equal(colored.depth3d,layer.depth3d,'recoloring preserves 3D');
    assert.notEqual(await evaluate(`document.querySelector('#tCanvas').toDataURL()`),beforePixels,key+' recolors visible text pixels');
    const ink=await evaluate(`(async()=>{const {drawThumbnailText}=await import('./thumbnail-text.mjs'),l=${JSON.stringify(colored)},c=document.createElement('canvas');c.width=640;c.height=240;const ctx=c.getContext('2d');ctx.translate(320,120);ctx.lineWidth=l.strokeWidth*.5;ctx.strokeStyle=l.stroke;drawThumbnailText(ctx,l,{w:600,h:200},.5);const d=ctx.getImageData(0,0,640,240).data;let count=0;for(let i=0;i<d.length;i+=4)if(d[i]<30&&d[i+1]>190&&d[i+2]>120&&d[i+3]>200)count++;return count;})()`);
    assert.ok(ink>100,key+' draws the chosen color inside the glyphs');
    if(key==='bnGold'){await click('#tUndo');await settle();assert.deepEqual(await stored(),before,'recolor is one undo step');await click('#tRedo');await settle();assert.deepEqual(await stored(),after);await click(`[data-select="${colored.id}"]`);}
  }
  await click('[data-text-preset="bnIce"]');await change('[data-field="gradientStart"]','#ff00cc');await change('[data-field="gradientEnd"]','#3300aa');await settle();assert.equal((await stored()).layers.at(-1).textFill,'linear','gradient colors stay independently editable');
  await writeFile(join(tmpdir(),'frameflow-thumbnail-stylish-text.png'),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
  await click('[data-text-preset="bnGold"]');
  await click('[data-open-text-section="Skew, shear & stretch"]');await click('[data-text-shear="poster"]');await change('[data-proxy-field="textScaleX"]',135);await change('[data-proxy-field="textScaleY"]',125);await settle();
  const banglaBeforeUpload=await stored();await click('#tUploadFont');await upload('#tFontFile',resolve(workspace,'assets/fonts/bangla/Alkatra[wght].ttf'));await settle();
  await waitFor(`document.querySelector('#tUploadedFonts [data-use-font]')!==null`);await settle();
  assert.equal((await stored()).fonts.length,1);assert.ok((await stored()).fonts[0].source.startsWith('data:font/ttf;base64,'),'custom font bytes are embedded in the project');
  assert.equal((await stored()).layers.at(-1).font,(await stored()).fonts[0].name);
  await click('#tUndo');await settle();assert.deepEqual(await stored(),banglaBeforeUpload,'font import is one undo step');await click('#tRedo');await settle();
  const transparentPNG=await evaluate(`(()=>{const c=document.createElement('canvas');c.width=c.height=100;const ctx=c.getContext('2d');ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(50,50,30,0,Math.PI*2);ctx.fill();return c.toDataURL();})()`),pngFixture=join(profile,'transparent.png');await writeFile(pngFixture,Buffer.from(transparentPNG.split(',')[1],'base64'));
  await click('#tPhotosButton');await click('#tAddImage');await upload('#tImageFile',pngFixture);await waitFor(`document.querySelector('[data-image-outline="white"]')!==null`);await settle();
  assert.equal(await evaluate(`document.querySelector('[data-field="cutoutOutline"]').closest('details').open`),true,'PNG outline controls are visible for regular image uploads');
  for(const [look,color]of [['white','#ffffff'],['dark','#15151e'],['gold','#ffd166']]){await click(`[data-image-outline="${look}"]`);await settle();const l=(await stored()).layers.at(-1);assert.equal(l.cutoutOutline,6);assert.equal(l.cutoutColor,color);}
  await change('[data-field="cutoutOutline"]',12);await change('[data-field="cutoutColor"]','#00ff00');await settle();const outlined=await stored();
  await click('[data-image-outline="none"]');await settle();assert.equal((await stored()).layers.at(-1).cutoutOutline,0);await click('#tUndo');await settle();assert.deepEqual(await stored(),outlined,'outline removal can be undone');
  const silhouettePixels=await evaluate(`(async()=>{const M=await import('./thumbnail-project.mjs'),R=await import('./thumbnail-renderer.mjs'),p=M.newThumbnailProject('blank');p.width=p.height=1280;p.background.color='#000000';p.layers=[M.thumbnailLayer('image',{source:${JSON.stringify(transparentPNG)},x:50,y:50,w:7.8125,h:7.8125,cutoutOutline:10,cutoutColor:'#00ff00'})];await R.prepareThumbnailImages(p);const c=document.createElement('canvas');c.width=c.height=1280;const ctx=c.getContext('2d'),pixel=(x,y)=>[...ctx.getImageData(x,y,1,1).data];R.drawThumbnail(ctx,p);const outlined=pixel(678,640),corner=pixel(672,672);p.layers[0].cutoutColor='#ff0000';R.drawThumbnail(ctx,p);const recolored=pixel(678,640);p.layers[0].cutoutOutline=0;R.drawThumbnail(ctx,p);return{outlined,corner,recolored,removed:pixel(678,640)};})()`);
  assert.ok(silhouettePixels.outlined[1]>100&&silhouettePixels.outlined[0]<20,'outline paints along PNG alpha edges');assert.deepEqual(silhouettePixels.corner,[0,0,0,255],'outline does not draw a rectangular border');assert.ok(silhouettePixels.recolored[0]>100&&silhouettePixels.recolored[1]<20,'outline color updates cached pixels');assert.deepEqual(silhouettePixels.removed,[0,0,0,255]);
  await writeFile(join(tmpdir(),'frameflow-thumbnail-png-outline.png'),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
  const cutoutFixture=join(profile,'portrait.svg');await writeFile(cutoutFixture,'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"><ellipse cx="200" cy="130" rx="90" ry="110" fill="#efbd83"/><path d="M65 600V350Q65 240 200 240T335 350V600Z" fill="#1c5267"/></svg>');
  await click('#tPhotosButton');await click('#tAddPortrait');await upload('#tImageFile',cutoutFixture);await waitFor(`document.querySelector('[data-field="cutoutOutline"]')!==null`);await settle();
  assert.equal((await stored()).layers.at(-1).cutoutOutline,5);assert.equal((await stored()).layers.at(-1).imageShadow,true);
  await change('[data-field="imageGlow"]',30);await change('[data-field="cutoutColor"]','#ffd166');await change('[data-field="photoFrame"]','torn');await change('[data-field="frameWidth"]',16);await settle();
  const photoOpacity=await evaluate(`(async()=>{const E=await import('./thumbnail-image-effects.mjs'),c=document.createElement('canvas');c.width=500;c.height=500;const context=c.getContext('2d');context.translate(250,250);context.globalAlpha=.25;E.drawThumbnailImageEffects(context,{source:'opacity-test',cutoutOutline:10,imageGlow:20,imageShadow:true},{w:180,h:220},1,ink=>{ink.fillStyle='#fff';ink.beginPath();ink.ellipse(0,0,70,90,0,0,Math.PI*2);ink.fill();});return context.getImageData(0,0,500,500).data.every((n,i)=>i%4!==3||n<=64);})()`);
  assert.equal(photoOpacity,true,'portrait glow, outline and shadow composite once at the layer opacity');
  await change('#tName','Bangla collage test');await settle();await click('#tSave');
  const banglaBackup=join(profile,'Bangla collage test.framethumb.json');for(let i=0;i<100&&!existsSync(banglaBackup);i++)await sleep(100);
  const banglaSaved=JSON.parse(await readFile(banglaBackup,'utf8'));assert.deepEqual(banglaSaved,await stored());
  await change('#tExportType','image/png');await click('#tExport');await waitFor(`!document.querySelector('#tExport').disabled&&document.querySelector('#tToast').textContent.includes('Exported')`);
  const banglaPNG=join(profile,'Bangla collage test.png');for(let i=0;i<100&&!existsSync(banglaPNG);i++)await sleep(100);
  const banglaBytes=await readFile(banglaPNG);assert.ok(banglaBytes.length>1000);
  assert.equal(await evaluate(`(async()=>{const image=new Image();image.src=${JSON.stringify('data:image/png;base64,'+banglaBytes.toString('base64'))};await image.decode();const c=document.createElement('canvas');c.width=1280;c.height=720;c.getContext('2d').drawImage(image,0,0);return c.toDataURL()===document.querySelector('#tCanvas').toDataURL();})()`),true,'Bangla fonts, print texture and portrait effects export exactly as previewed');
  await evaluate('location.reload()');await waitFor(`document.body.dataset.thumbnailReady==='true'`);assert.deepEqual(await stored(),banglaSaved,'embedded fonts and Bangla styles restore offline after reload');
  await click('#tOpen');await upload('#tProjectFile',banglaBackup);await settle();assert.deepEqual(await stored(),banglaSaved,'Bangla font and portrait backups reopen');
  for(const width of [820,390,360]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});await sleep(150);
    const layout=await evaluate(`(()=>{const s=document.querySelector('#tStage').getBoundingClientRect(),c=document.querySelector('#tCanvas').getBoundingClientRect();return{page:document.documentElement.scrollWidth,viewport:innerWidth,canvas:c.width,stage:s.width,height:c.height,stageHeight:s.height};})()`);
    assert.ok(layout.page<=layout.viewport,'thumbnail editor fits '+width+'px: '+JSON.stringify(layout));
    assert.ok(layout.canvas<=layout.stage&&layout.height<=layout.stageHeight,'preview fits its workspace at '+width+'px');
    await click('#tTexturesButton');assert.equal(await evaluate(`document.querySelector('#tTextureLibrary').getBoundingClientRect().width>0`),true,'texture tab remains usable at '+width+'px');
    await writeFile(join(tmpdir(),`frameflow-thumbnail-${width}.png`),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
  }
  assert.deepEqual(errors,[],'thumbnail editing has no runtime errors');
  console.log('Thumbnail Studio: skew, shear, stretch, Bangla text, warps, gradients, 3D depth, rotation, undo, persistence and exact PNG/JPEG exports passed');
} finally {
  ws?.close(); chrome.kill(); server.closeAllConnections(); server.close();
  await new Promise(r => chrome.exitCode !== null ? r() : chrome.once('exit', r));
  assert.ok(resolve(profile).startsWith(resolve(tmpdir()) + sep));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
