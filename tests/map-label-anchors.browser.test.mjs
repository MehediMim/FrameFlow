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
const profile = await mkdtemp(join(tmpdir(), 'frameflow-label-anchors-'));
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






  await cdp('Page.navigate',{url:`http://127.0.0.1:${port}/index.html#map`});
  await waitFor(`document.body?.classList.contains('mode-map')&&document.querySelectorAll('#mDlCountry option').length>100`);
  const change=(selector,value)=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(el.type==='checkbox')el.checked=${JSON.stringify(value)};else el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  const stored=()=>evaluate(`JSON.parse(localStorage.getItem('frameflow-map-v1'))`);
  await evaluate(`(async()=>{const E=await import('./map-engine.mjs'),p=E.newMapProject();p.frames=300;p.camera.init={lon:-10,lat:44,zoom:4,bearing:0,pitch:0};p.actions=[E.makeAction('pin',0,{id:'pin',dur:240,place:{kind:'point',name:'Pin',lon:-10,lat:44}})];localStorage.setItem('frameflow-map-v1',JSON.stringify(p));location.reload();})()`);
  await waitFor(`document.querySelector('[data-mid="pin"]')&&document.querySelectorAll('#mDlCountry option').length>100`);
  await evaluate(`document.querySelector('[data-mid="pin"]').click()`);
  const point=(lon,lat,dx=0,dy=0)=>evaluate(`(async()=>{const E=await import('./map-engine.mjs'),p=JSON.parse(localStorage.getItem('frameflow-map-v1')),i=p.camera.init,v=E.makeView({cx:E.lonToX(i.lon),cy:E.latToY(i.lat),...i},p.width,p.height),q=E.project(v,E.lonToX(${lon}),E.latToY(${lat})),b=document.querySelector('#mCanvas').getBoundingClientRect();return{x:b.left+(q.x+${dx}*v.unit)/p.width*b.width,y:b.top+(q.y+${dy}*v.unit)/p.height*b.height};})()`);
  const mouse=(type,p,shift=false)=>cdp('Input.dispatchMouseEvent',{type,...p,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1,modifiers:shift?8:0});
  const click=async(lon,lat,shift=false)=>{const p=await point(lon,lat);await mouse('mousePressed',p,shift);await mouse('mouseReleased',p,shift);};
  const drag=async(from,to)=>{await mouse('mousePressed',from);await mouse('mouseMoved',to);await mouse('mouseReleased',to);};
  const rightClick=async p=>{await cdp('Input.dispatchMouseEvent',{type:'mousePressed',...p,button:'right',buttons:2,clickCount:1});await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',...p,button:'right',buttons:0,clickCount:1});};
  // Text has its own main-menu entry and choosing a style creates editable text.
  assert.equal(await evaluate(`document.querySelector('#mAddGrid [data-madd="text"]').textContent.trim()`),'Text');
  const textStyles=await evaluate(`[...document.querySelectorAll('[data-mtext-style]')].map(el=>({style:el.dataset.mtextStyle,category:el.dataset.textCategory}))`);
  assert.equal(textStyles.length,25,'text includes the animated counter preset');
  for(const [width,height] of [[1600,1000],[1100,760],[980,600]]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    await evaluate(`document.querySelector('#mAddGrid [data-madd="text"]').click();document.querySelector('[data-mtext-category="highlight"]').click()`);
    const pickerLayout=await evaluate(`(()=>{
      const picker=document.querySelector('#mTextPicker'),grid=document.querySelector('#mTextStyles'),aside=picker.closest('aside'),header=aside.querySelector('.ff-sidebar-header'),buttons=[...document.querySelectorAll('#mAddGrid>button')],r=picker.getBoundingClientRect(),last=buttons.at(-1).getBoundingClientRect(),g=grid.getBoundingClientRect(),top=header.getBoundingClientRect().bottom,bottom=aside.getBoundingClientRect().bottom,close=picker.querySelector('#mTextPickerClose'),c=close.getBoundingClientRect();
      return{gap:r.top-last.bottom,width:r.width,scrollWidth:picker.scrollWidth,clientWidth:picker.clientWidth,top:r.top,bottom:r.bottom,viewportTop:top,viewportBottom:bottom,grid:g.height,scrollable:grid.scrollHeight>grid.clientHeight,close:document.elementFromPoint(c.left+c.width/2,c.top+c.height/2)?.closest('button')===close};
    })()`);
    assert.ok(pickerLayout.gap>=10,'text picker has a clear gap after the tool buttons: '+JSON.stringify(pickerLayout));
    assert.ok(pickerLayout.scrollWidth<=pickerLayout.clientWidth+1&&pickerLayout.grid>=76,'text styles fit without horizontal clipping');
    assert.ok(pickerLayout.top>=pickerLayout.viewportTop&&pickerLayout.bottom<=pickerLayout.viewportBottom+1&&pickerLayout.close,'picker heading, close button and grid stay inside the sidebar: '+JSON.stringify(pickerLayout));
    assert.equal(pickerLayout.scrollable,true,'long style lists scroll inside their own grid');
    const gridPoint=await evaluate(`(()=>{const grid=document.querySelector('#mTextStyles'),r=grid.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2,top:document.querySelector('.m-text-picker-head').getBoundingClientRect().top,scroll:grid.closest('aside').scrollTop};})()`);
    await cdp('Input.dispatchMouseEvent',{type:'mouseWheel',x:gridPoint.x,y:gridPoint.y,deltaY:1200,deltaX:0});await sleep(100);
    assert.ok(await evaluate(`document.querySelector('#mTextStyles').scrollTop>0`),'style grid scrolls with the pointer');
    assert.ok(await evaluate(`Math.abs(document.querySelector('.m-text-picker-head').getBoundingClientRect().top-${gridPoint.top})<1&&Math.abs(document.querySelector('#mTextPicker').closest('aside').scrollTop-${gridPoint.scroll})<1`),'scrolling styles keeps the picker header and categories in place');
    await evaluate(`document.querySelector('[data-mtext-category="labels"]').click()`);assert.equal(await evaluate(`document.querySelector('#mTextStyles').scrollTop`),0,'switching category starts at the first style');
    await writeFile(join(tmpdir(),`frameflow-text-picker-${width}.png`),Buffer.from((await cdp('Page.captureScreenshot',{format:'png'})).data,'base64'));
    await evaluate(`document.querySelector('#mTextPickerClose').click()`);
    assert.equal(await evaluate(`document.activeElement===document.querySelector('#mAddGrid [data-madd="text"]')`),true,'closing returns focus to the Text tool');
  }
  await cdp('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
  for(const {style,category} of textStyles){
    const count=(await stored()).actions.length;
    await evaluate(`document.querySelector('#mAddGrid [data-madd="text"]').click()`);
    assert.equal(await evaluate(`document.querySelector('#mTextPicker').hidden`),false);
    assert.equal(await evaluate(`document.querySelector('#mAddGrid [data-madd="text"]').getAttribute('aria-expanded')`),'true');
    assert.equal((await stored()).actions.length,count,'opening styles does not create a layer');
    await evaluate(`document.querySelector('[data-mtext-category="${category}"]').click()`);
    assert.equal(await evaluate(`document.querySelectorAll('[data-mtext-style]:not([hidden])').length`),category==='highlight'?9:8,'purpose filters the styles');
    const card=await evaluate(`(()=>{const el=document.querySelector('[data-mtext-style="${style}"]');el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2};})()`);
    assert.ok(await evaluate(`(()=>{const sample=document.querySelector('[data-mtext-style="${style}"] .m-text-sample');if(sample.querySelector('svg'))return true;const range=document.createRange();range.selectNodeContents(sample);return range.getBoundingClientRect().width<=sample.clientWidth-4;})()`),style+': preview text fits its card');
    assert.equal(await evaluate(`document.elementFromPoint(${card.x},${card.y}).closest('[data-mtext-style]')?.dataset.mtextStyle`),style,'style choice is visible and clickable');
    await mouse('mousePressed',card);await mouse('mouseReleased',card);
    let text=(await stored()).actions.at(-1);
    assert.equal((await stored()).actions.length,count+1);assert.equal(text.type,'pin');assert.equal(text.showIcon,false);assert.equal(text.showLabel,true);
    assert.equal(await evaluate(`document.querySelector('#mTextPicker').hidden`),true);
    const expected=await evaluate(`(async()=>{const E=await import('./map-engine.mjs');return {...E.DEFAULT_LABEL_STYLE,...E.LABEL_PRESETS['${style}'].style};})()`);
    assert.deepEqual(text.labelStyle,expected,style+': chosen appearance is applied');
    await click(-9,43);
    text=(await stored()).actions.at(-1);
    assert.ok(Math.abs(text.place.lon+9)<.01&&Math.abs(text.place.lat-43)<.01,style+': text uses the picked map location');
    const content=expected.wrapWidth?'My '+style+' text\nThis explanation adds useful context about the marked location and tells the viewer why this detail matters.':'My '+style+' text';
    await change('#mInspector [data-mf="label"]',content);
    assert.equal((await stored()).actions.at(-1).label,content);
    assert.deepEqual((await stored()).actions.at(-1).labelStyle,expected,style+': editing keeps its style');
  }
  await evaluate(`document.querySelector('#mAddGrid [data-madd="text"]').click()`);
  const palette=await cdp('Page.captureScreenshot',{format:'png'});
  await writeFile(join(tmpdir(),'frameflow-text-styles.png'),Buffer.from(palette.data,'base64'));
  await evaluate(`document.querySelector('#mTextPickerClose').click()`);
  const textProject=await stored();await evaluate('location.reload()');
  await waitFor(`document.querySelectorAll('#mItems [data-mid]').length>=25&&document.querySelectorAll('#mDlCountry option').length>100`);
  assert.deepEqual(await stored(),textProject,'text content and all styles survive reloading');
  const counterId=textProject.actions.at(-1).id;
  await evaluate(`document.querySelector('[data-mid="${counterId}"]').click()`);
  assert.equal(await evaluate(`document.querySelector('[data-mf="textAnimation"]').value`),'counter','counter preset enables number animation');
  await change('[data-mf="counterFrom"]',0);await change('[data-mf="counterTo"]',12500.5);
  await change('[data-mf="counterDecimals"]',1);await change('[data-mf="counterPrefix"]','$');await change('[data-mf="counterSuffix"]',' km');
  await change('[data-mf="__textAnimSeconds"]',2);
  const sampleText=frame=>evaluate(`(async()=>{
    const E=await import('./map-engine.mjs'),p=JSON.parse(localStorage.getItem('frameflow-map-v1')),geo=E.buildGeo(await (await fetch('./map-data/countries-110m.json')).json());
    const c=document.createElement('canvas');c.width=p.width;c.height=p.height;const ctx=c.getContext('2d'),painted=[],fill=ctx.fillText.bind(ctx);ctx.fillText=(text,...args)=>{painted.push(text);fill(text,...args);};
    const v=E.drawMap(ctx,p.width,p.height,p,${frame},geo),l=v.labels.find(l=>l.item?.id==='${counterId}');return {text:l?.text,alpha:l?.alpha,scale:l?.scale,layout:l?.layout,painted};
  })()`);
  assert.equal((await sampleText(0)).text,'$0.0 km');assert.equal((await sampleText(30)).text,'$6,250.3 km');assert.equal((await sampleText(90)).text,'$12,500.5 km');
  await change('[data-mf="counterGrouping"]',false);
  assert.equal((await sampleText(90)).text,'$12500.5 km','grouping can be disabled');
  await change('[data-mf="label"]','Hello world');await change('[data-mf="textAnimation"]','typewriter');
  assert.ok((await sampleText(30)).painted.includes('Hello'),'typewriter draws a partial string');
  assert.ok((await sampleText(60)).painted.includes('Hello world'),'typewriter completes its text');
  for(const mode of ['fade','slide','pop','none']){
    await change('[data-mf="textAnimation"]',mode);
    assert.equal((await stored()).actions.at(-1).textAnimation,mode);
    const start=await sampleText(0),end=await sampleText(60);
    assert.equal(end.alpha,1);assert.equal(end.scale,1);
    if(mode==='fade')assert.equal(start.alpha,0);
    if(mode==='slide')assert.ok(start.layout.y>end.layout.y);
    if(mode==='pop')assert.ok(start.scale<1);
    if(mode==='none')assert.equal(start.alpha,1);
  }
  await evaluate(`document.querySelector('#mUndo').click()`);assert.equal((await stored()).actions.at(-1).textAnimation,'pop');
  await evaluate(`document.querySelector('#mRedo').click()`);assert.equal((await stored()).actions.at(-1).textAnimation,'none');
  await change('[data-mf="textAnimation"]','counter');
  const animatedProject=await stored();await evaluate('location.reload()');
  await waitFor(`document.querySelector('[data-mid="${counterId}"]')&&document.querySelectorAll('#mDlCountry option').length>100`);
  assert.deepEqual(await stored(),animatedProject,'counter settings and animation timing persist');
  await evaluate(`(async()=>{const E=await import('./map-engine.mjs');E.validateMapProject(JSON.parse(localStorage.getItem('frameflow-map-v1')));})()`);
  // Use the renderer's geometry so the same gesture exercises screen and map text.
  const geometry=()=>evaluate(`(async()=>{
    const E=await import('./map-engine.mjs'),p=JSON.parse(localStorage.getItem('frameflow-map-v1'));
    const geo=E.buildGeo(await (await fetch('./map-data/countries-110m.json')).json());
    const c=document.createElement('canvas');c.width=p.width;c.height=p.height;
    const v=E.drawMap(c.getContext('2d'),p.width,p.height,p,120,geo),l=v.labels.find(l=>l.item?.id==='pin'),b=document.querySelector('#mCanvas').getBoundingClientRect();
    const client=(x,y)=>({x:b.left+x/p.width*b.width,y:b.top+y/p.height*b.height});
    const m=l.layout.matrix,{x,y}=l.layout,a=p.actions[0],r=E.resolveLoc(geo,a.place,v.cx),q=E.project(v,r.X,r.Y);
    const tx=m[0]*x+m[2]*y+m[4],ty=m[1]*x+m[3]*y+m[5],offset=Math.max(48,52*(a.labelStyle?.size||p.labelStyle.size||16)/24)*v.unit/Math.SQRT2;
    return {text:client(tx,ty),anchor:client(q.x,q.y),connector:!!l.connector,textSize:client(tx+(a.showIcon!==false&&a.type==='pin'?offset:-offset),ty+offset),width:l.layout.width};
  })()`);
  for(const [type,display,tilt] of [['pin','both',false],['pin','text',false],['pin','both',true],['pin','text',true],['label','text',true],['pin','screen',false],['pin','tag',false],['pin','tag',true]]){
    const scenario=`${type}/${display}/${tilt?'tilted':'flat'}`;
    await evaluate(`(async()=>{
      const E=await import('./map-engine.mjs'),p=E.newMapProject();p.frames=300;
      p.camera.init={lon:-10,lat:44,zoom:4,bearing:${tilt?32:0},pitch:${tilt?48:0}};
      p.actions=[E.makeAction('${type}',0,{id:'pin',dur:240,label:'Connected text',text:'Connected text',showIcon:${display==='both'},showLabel:true,labelPlacement:'${display==='screen'?'screen':'map'}',x:50,y:35,offsetX:${display==='both'?0:160},offsetY:0,labelStyle:{...E.DEFAULT_LABEL_STYLE,...${display==='tag'?'E.LABEL_PRESETS.tag.style':'{}'},placement:'${tilt?'map':'screen'}',size:26},place:{kind:'point',name:'Pin',lon:-10,lat:44}})];
      localStorage.setItem('frameflow-map-v1',JSON.stringify(p));location.reload();
    })()`);
    await waitFor(`document.querySelector('[data-mid="pin"]')&&document.querySelectorAll('#mDlCountry option').length>100`);
    await evaluate(`document.querySelector('[data-mid="pin"]').click()`);
    await change('#mFrame',4);
    const before=(await stored()).actions[0],g=await geometry();
    await drag(g.text,{x:g.text.x+60,y:g.text.y+30});
    const moved=(await stored()).actions[0],after=await geometry();
    assert.deepEqual(moved.place,before.place,scenario+': text drag fixes the anchor');
    assert.ok(Math.abs(after.text.x-g.text.x-60)<2&&Math.abs(after.text.y-g.text.y-30)<2,scenario+': text follows the pointer '+JSON.stringify({g,after,before,moved}));
    await evaluate(`document.querySelector('#mUndo').click()`);
    assert.deepEqual((await stored()).actions[0],before,scenario+': text drag undoes independently');
    await evaluate(`document.querySelector('#mRedo').click()`);
    assert.deepEqual((await stored()).actions[0],moved,scenario+': text drag can be redone');
    if(display==='screen'){
      assert.notEqual(moved.x,before.x);assert.notEqual(moved.y,before.y);
    }else{
      assert.notEqual(moved.offsetX,before.offsetX);assert.ok(after.connector,scenario+': text remains connected');
      await drag(after.anchor,{x:after.anchor.x+25,y:after.anchor.y+15});
      const anchored=(await stored()).actions[0];
      assert.notDeepEqual(anchored.place,moved.place,scenario+': anchor can be dragged');
      assert.equal(anchored.offsetX,moved.offsetX);assert.equal(anchored.offsetY,moved.offsetY);
      await evaluate(`document.querySelector('#mUndo').click()`);
      assert.deepEqual((await stored()).actions[0],moved,scenario+': anchor drag undoes independently');
      await evaluate(`document.querySelector('#mInspector [data-mpick="place"]').click()`);
      await mouse('mousePressed',{x:after.anchor.x+45,y:after.anchor.y+25});
      await mouse('mouseReleased',{x:after.anchor.x+45,y:after.anchor.y+25});
      const picked=(await stored()).actions[0];
      assert.notDeepEqual(picked.place,moved.place,scenario+': picking moves the anchor');
      assert.equal(picked.offsetX,moved.offsetX);assert.equal(picked.offsetY,moved.offsetY);
      await evaluate(`(async()=>{const E=await import('./map-engine.mjs');E.validateMapProject(JSON.parse(localStorage.getItem('frameflow-map-v1')));})()`);
    }
    const beforeSize=(await stored()).actions[0],sizeGeometry=await geometry();
    await drag(sizeGeometry.textSize,{x:sizeGeometry.text.x+(sizeGeometry.textSize.x-sizeGeometry.text.x)*1.4,y:sizeGeometry.text.y+(sizeGeometry.textSize.y-sizeGeometry.text.y)*1.4});
    const resized=(await stored()).actions[0],resizedGeometry=await geometry();
    assert.ok(Math.abs(resized.labelStyle.size-beforeSize.labelStyle.size*1.4)<.05,scenario+': canvas handle resizes label text');
    assert.ok(resizedGeometry.width>sizeGeometry.width,scenario+': rendered text grows');
    assert.deepEqual({...resized,labelStyle:beforeSize.labelStyle},beforeSize,scenario+': resizing keeps marker size, anchor, offsets and animation settings');
    await evaluate(`document.querySelector('#mUndo').click()`);
    assert.deepEqual((await stored()).actions[0],beforeSize,scenario+': text resizing undoes independently');
    await evaluate(`document.querySelector('#mRedo').click()`);
    assert.deepEqual((await stored()).actions[0],resized,scenario+': text resizing can be redone');
    if(display==='both'){
      const center=(await geometry()).text;
      await cdp('Input.dispatchMouseEvent',{type:'mousePressed',...center,button:'right',buttons:2,clickCount:1});
      await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',...center,button:'right',buttons:0,clickCount:1});
      await evaluate(`document.querySelector('[data-direct-edit]').click()`);
      assert.equal(await evaluate(`Number(document.querySelector('[data-direct-field="__textSize"]').value)`),resized.labelStyle.size,'pin context menu exposes label text size');
      await change('[data-direct-field="__textSize"]',42);
      assert.equal((await stored()).actions[0].labelStyle.size,42);
      assert.equal((await stored()).actions[0].size,beforeSize.size,'numeric text size keeps marker size');
      await evaluate(`document.querySelector('#mUndo').click()`);
      assert.deepEqual((await stored()).actions[0],resized,'numeric text sizing undoes independently');
    }
    const saved=await stored();await evaluate('location.reload()');
    await waitFor(`document.querySelector('[data-mid="pin"]')&&document.querySelectorAll('#mDlCountry option').length>100`);
    assert.deepEqual(await stored(),saved,scenario+': anchor, text position and text size persist');
  }
  assert.deepEqual(errors,[]);
  console.log('Text styles, counters, animation controls and rendering, multiline editing, independent anchors, undo and persistence passed');
} finally {
  ws?.close(); chrome.kill(); server.closeAllConnections(); server.close();
  await new Promise(r => chrome.exitCode !== null ? r() : chrome.once('exit', r));
  assert.ok(resolve(profile).startsWith(resolve(tmpdir()) + sep));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
