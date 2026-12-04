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
  await waitFor(`document.querySelectorAll('[data-template][data-preview-ready="true"]').length===10`);
  assert.ok(await evaluate(`document.querySelector('#tCanvas').getContext('2d').getImageData(200,100,1,1).data[2]>0`),'photo-led default preview renders');
  await writeFile(join(tmpdir(),'frameflow-thumbnail-default.png'),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
  assert.equal(await evaluate(`document.querySelector('#tUseMap').disabled`),false,'Map Studio supplies a clean map frame');
  const stored=()=>evaluate(`new Promise((resolve,reject)=>{const r=indexedDB.open('frameflow-thumbnail-v1',1);r.onsuccess=()=>{const db=r.result,q=db.transaction('projects').objectStore('projects').get('latest');q.onsuccess=()=>{resolve(q.result);db.close();};q.onerror=()=>reject(q.error);};r.onerror=()=>reject(r.error);})`);
  const settle=()=>waitFor(`document.querySelector('#tSaveState').textContent==='Saved on this device'`);
  const click=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const change=(selector,value)=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(el.type==='checkbox')el.checked=${JSON.stringify(value)};else el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  const mouse=(type,p)=>cdp('Input.dispatchMouseEvent',{type,...p,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1});
  const drag=async(a,b)=>{await mouse('mousePressed',a);await mouse('mouseMoved',b);await mouse('mouseReleased',b);await settle();};
  const beforeNavigation=await evaluate(`document.querySelector('#tCanvas').toDataURL()`);
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('.t-library')).backgroundColor`),'rgb(28, 30, 33)','sidebars use the neutral studio palette');
  await click('#tElementsButton');assert.equal(await evaluate(`document.querySelectorAll('#tElements [data-add-element]').length`),22);assert.equal(await evaluate(`document.querySelector('#tTextureLibrary').hidden`),true);
  assert.equal(await evaluate(`document.querySelector('#tElementCategory option[value="textures"]')===null`),true,'textures are not mixed into element categories');
  await click('#tTexturesButton');assert.equal(await evaluate(`document.querySelectorAll('#tTextures [data-add-element]').length`),6);assert.equal(await evaluate(`document.querySelector('#tElementLibrary').hidden`),true);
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
  for(const template of ['bold','split','documentary','breaking','minimal','beforeAfter','number','journal','focus','blank']){
    await click(`[data-template="${template}"]`);await settle();
    const p=await stored();assert.equal(p.kind,'frameflow-thumbnail');assert.ok(p.background.source,'layout selection preserves the map background');
  }
  await click('#tDesignButton');await click('#tNew');await settle();assert.equal((await stored()).layers.length,0);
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
  await click('[data-layer-action="duplicate"]');await settle();const duplicated=await stored();assert.equal(duplicated.layers.length,3);
  await click('#tUndo');await settle();assert.equal((await stored()).layers.length,2);await click('#tRedo');await settle();assert.deepEqual(await stored(),duplicated,'duplicate supports undo and redo');
  const fixture=join(profile,'subject.svg');await writeFile(fixture,'<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#25634b"/><circle cx="300" cy="200" r="140" fill="#ffd166"/></svg>');
  const upload=async(selector,file)=>{const root=await cdp('DOM.getDocument'),node=await cdp('DOM.querySelector',{nodeId:root.root.nodeId,selector});await cdp('DOM.setFileInputFiles',{nodeId:node.nodeId,files:[file]});};
  await click('#tPhotosButton');await click('#tAddImage');await upload('#tImageFile',fixture);
  await waitFor(`document.querySelector('#tInspectorTitle').textContent==='Image'`);await settle();
  p=await stored();assert.equal(p.layers.at(-1).type,'image');assert.equal(p.layers.at(-1).fit,'contain');assert.ok(p.layers.at(-1).source.startsWith('data:image/png'),'uploaded SVG artwork is safely embedded as raster image');
  await click('#tDeselect');await click('[data-background-image]');await upload('#tImageFile',fixture);await settle();
  await waitFor(`document.querySelector('[data-remove-background]')!==null`);await settle();assert.ok((await stored()).background.source);
  await change('[data-field="background.dim"]',.4);await settle();assert.equal((await stored()).background.dim,.4);
  await change('[data-field="background.zoom"]',1.4);await change('[data-field="background.focusX"]',65);await change('[data-field="background.focusY"]',40);await change('[data-field="background.contrast"]',1.1);await change('[data-field="background.brightness"]',1.05);await change('[data-field="background.saturation"]',0);await settle();
  const gray=await evaluate(`[...document.querySelector('#tCanvas').getContext('2d').getImageData(4,4,1,1).data]`);assert.ok(Math.abs(gray[0]-gray[1])<=1&&Math.abs(gray[1]-gray[2])<=1,'photo saturation controls the actual pixels');
  await change('[data-field="background.saturation"]',1);await change('[data-field="background.scrim"]','bottom');await change('[data-field="background.scrimOpacity"]',.55);await settle();
  const adjusted=(await stored()).background;assert.equal(adjusted.zoom,1.4);assert.equal(adjusted.focusX,65);assert.equal(adjusted.focusY,40);assert.equal(adjusted.scrim,'bottom');assert.equal(adjusted.scrimOpacity,.55);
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
  await click('#tElementsButton');assert.equal(await evaluate(`document.querySelectorAll('#tElements [data-add-element]').length`),22);
  await change('#tElementCategory','arrows');assert.equal(await evaluate(`document.querySelectorAll('#tElements [data-add-element]').length`),6);
  await change('#tElementCategory','');await evaluate(`document.querySelector('#tElementSearch').value='question';document.querySelector('#tElementSearch').dispatchEvent(new Event('input'))`);
  assert.equal(await evaluate(`document.querySelectorAll('#tElements [data-add-element]').length`),1);
  await evaluate(`document.querySelector('#tElementSearch').value='';document.querySelector('#tElementSearch').dispatchEvent(new Event('input'))`);
  for(const [index,key] of ['dry-brush','loop-arrow','rough-circle','question'].entries()){
    await click(`[data-add-element="${key}"]`);await change('[data-field="x"]',15+index*22);await change('[data-field="y"]',12);await change('[data-field="w"]',18);await change('[data-field="h"]',18);await settle();assert.equal((await stored()).layers.at(-1).element,key);
  }
  await change('[data-field="fill"]','#ef476f');await change('[data-field="flipX"]',true);await change('[data-field="rotation"]',-15);await settle();
  assert.equal((await stored()).layers.at(-1).flipX,true);assert.equal((await stored()).layers.at(-1).fill,'#ef476f');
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
  for(const width of [820,390,360]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});await sleep(150);
    const layout=await evaluate(`(()=>{const s=document.querySelector('#tStage').getBoundingClientRect(),c=document.querySelector('#tCanvas').getBoundingClientRect();return{page:document.documentElement.scrollWidth,viewport:innerWidth,canvas:c.width,stage:s.width,height:c.height,stageHeight:s.height};})()`);
    assert.ok(layout.page<=layout.viewport,'thumbnail editor fits '+width+'px: '+JSON.stringify(layout));
    assert.ok(layout.canvas<=layout.stage&&layout.height<=layout.stageHeight,'preview fits its workspace at '+width+'px');
    await click('#tTexturesButton');assert.equal(await evaluate(`document.querySelector('#tTextureLibrary').getBoundingClientRect().width>0`),true,'texture tab remains usable at '+width+'px');
    await writeFile(join(tmpdir(),`frameflow-thumbnail-${width}.png`),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
  }
  assert.deepEqual(errors,[],'thumbnail editing has no runtime errors');
  console.log('Thumbnail Studio: separate library tabs, neutral panels, zoom/pan, zoomed text editing, responsive layout, layer locks, undo, persistence and exact PNG/JPEG exports passed');
} finally {
  ws?.close(); chrome.kill(); server.closeAllConnections(); server.close();
  await new Promise(r => chrome.exitCode !== null ? r() : chrome.once('exit', r));
  assert.ok(resolve(profile).startsWith(resolve(tmpdir()) + sep));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
