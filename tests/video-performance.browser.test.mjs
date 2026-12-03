import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { resolve, join, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const browser = process.env.CHROME_PATH || ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
assert.ok(browser, 'Set CHROME_PATH to Chrome or Edge');
const profile = await mkdtemp(join(tmpdir(), 'frameflow-video-performance-'));
const server = createServer(async (req, res) => {
  try {
    const file = resolve(workspace, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (!file.startsWith(resolve(workspace) + sep)) throw Error('Invalid path');
    const body = await readFile(file);
    res.setHeader('Content-Type', ({ '.html':'text/html', '.mjs':'text/javascript', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.svg':'image/svg+xml' })[extname(file)] || 'application/octet-stream'); res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const child = spawn(browser, ['--headless=new','--remote-debugging-port=0',`--user-data-dir=${profile}`,'--no-first-run','--disable-background-networking','--autoplay-policy=no-user-gesture-required','--window-size=1600,1000','about:blank'], { windowsHide:true, stdio:'ignore' });
let ws; const pending = new Map(), errors = [], failed = []; let serial = 0;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
try {
  let port;
  for (let i=0;i<100;i++) { try { port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]; break; } catch { await sleep(100); } }
  assert.ok(port, 'Browser starts');
  const pages = await fetch(`http://127.0.0.1:${port}/json/list`).then(r=>r.json());
  ws = new WebSocket(pages.find(page=>page.type==='page').webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve);ws.addEventListener('error',reject);});
  ws.addEventListener('message',event=>{
    const message=JSON.parse(event.data);
    if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);
    if(message.method==='Network.responseReceived'&&message.params.response.url.startsWith(base)&&message.params.response.status>=400)failed.push(message.params.response.url);
    if(message.id){const item=pending.get(message.id);pending.delete(message.id);if(item){clearTimeout(item.timer);message.error?item.reject(Error(message.error.message)):item.resolve(message.result);}}
  });
  const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++serial;const timer=setTimeout(()=>{pending.delete(id);reject(Error('Debugger timeout: '+method));},45000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));});
  const evaluate=async expression=>{const result=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);return result.result.value;};
  const waitFor=async expression=>{for(let i=0;i<250;i++){if(await evaluate(expression))return;await sleep(100);}throw Error(`Timed out: ${expression}\n${await evaluate(`document.querySelector('#vStatus')?.textContent`)}\n${errors.join('\n')}`);};
  const click=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  await cdp('Runtime.enable');await cdp('Page.enable');await cdp('Network.enable');
  await cdp('Network.setBlockedURLs',{urls:['https://*']});
  await cdp('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
  await cdp('Page.navigate',{url:base+'/video.html'});
  await waitFor(`document.body?.dataset.videoReady==='true'`);
  await waitFor(`[...document.querySelectorAll('#vTemplateGrid canvas')].some(canvas=>canvas.getContext('2d').getImageData(0,0,1,1).data[3]>0)`);
  const thumbnails=await evaluate(`(async()=>{
    const painted=new Set(),original=CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect=function(...args){if(this.canvas.closest('#vTemplateGrid'))painted.add(this.canvas);return original.apply(this,args);};
    try{
      const category=document.querySelector('#vCategory');category.value='all';category.dispatchEvent(new Event('change'));
      const deadline=performance.now()+5000;
      while(!painted.size&&performance.now()<deadline)await new Promise(resolve=>setTimeout(resolve,50));
      const total=document.querySelectorAll('[data-template]').length,initial=painted.size;
      const last=document.querySelector('[data-template]:last-child canvas');last.scrollIntoView();
      while(!painted.has(last)&&performance.now()<deadline)await new Promise(resolve=>setTimeout(resolve,50));
      return{total,initial,lastPainted:painted.has(last)};
    }finally{CanvasRenderingContext2D.prototype.clearRect=original;}
  })()`);
  console.log('Lazy template previews:',thumbnails);
  assert.ok(thumbnails.initial>0&&thumbnails.initial<thumbnails.total/2,'only visible and nearby template thumbnails render initially');
  assert.equal(thumbnails.lastPainted,true,'scrolling to a deferred thumbnail renders it');
  await click('#vDemo');
  await waitFor(`document.querySelectorAll('.v-clip').length>=3&&document.querySelector('.v-canvas-outline')`);
  await waitFor(`document.querySelector('#vSaveState').textContent==='Saved in this browser'`);
  const scrub=await evaluate(`(async()=>{
    const outline=document.querySelector('.v-canvas-selection'),seek=document.querySelector('#vSeek');
    let changes=0;
    const observer=new MutationObserver(records=>{changes+=records.filter(record=>record.type==='childList').length;});
    observer.observe(outline,{childList:true});
    const start=performance.now();
    for(let i=0;i<80;i++){seek.value=1+i/100;seek.dispatchEvent(new Event('input',{bubbles:true}));}
    await new Promise(resolve=>setTimeout(resolve,150));
    observer.disconnect();return{changes,elapsed:Math.round(performance.now()-start)};
  })()`);
  console.log('Scrub burst:',scrub);
  assert.ok(scrub.changes<=16,'rapid scrubbing coalesces selection geometry updates instead of rebuilding handles per event');
  await click('#vPlay');
  await waitFor(`document.querySelector('#vPlay').getAttribute('aria-label')==='Pause'`);
  const playback=await evaluate(`(async()=>{
    const outline=document.querySelector('.v-canvas-selection');let changes=0;
    const observer=new MutationObserver(records=>{changes+=records.length;});observer.observe(outline,{childList:true});
    await new Promise(resolve=>setTimeout(resolve,600));observer.disconnect();return{changes,time:+document.querySelector('#vSeek').value};
  })()`);
  await click('#vPlay');console.log('Playback handles:',playback);
  assert.ok(playback.changes<=1,'playback does not rebuild hidden selection handles');
  assert.ok(playback.time>2,'playback advances the film clock');
  const decoder=await evaluate(`(async()=>{
    const {VideoMedia}=await import('./video-media.mjs'),{newVideoProject,makeClip}=await import('./video-project.mjs');
    const {renderVideoFrame}=await import('./video-renderer.mjs'),{makeTemplateLayer}=await import('./video-templates.mjs');
    const source=document.createElement('canvas');source.width=160;source.height=90;
    const ctx=source.getContext('2d'),{exportMapVideo}=await import('./map-video-export.mjs');
    const movie=await exportMapVideo({canvas:source,fps:30,frames:36,draw:index=>{ctx.fillStyle=index%2?'#c05030':'#3070b0';ctx.fillRect(0,0,160,90);}});
    const registry=new VideoMedia();
    try{
      const asset=await registry.import(new File([movie],'decoder.webm',{type:'video/webm'})),video=registry.get(asset.id).element;
      const project=newVideoProject();project.media=[asset];project.clips=[makeClip(asset)];
      const output=document.createElement('canvas');output.width=320;output.height=180;
      const context=output.getContext('2d'),filters=[],draw=context.drawImage;
      context.drawImage=function(...args){filters.push(this.filter);return draw.apply(this,args);};
      let seeks=0;video.addEventListener('seeking',()=>seeks++);
      const start=performance.now();
      for(let i=0;i<8;i++){
        await renderVideoFrame(context,320,180,project,(performance.now()-start)/1000,registry,{previewPlayback:true});
        await new Promise(resolve=>setTimeout(resolve,35));
      }
      const previewSeeks=seeks,advanced=video.currentTime,playing=!video.paused;
      registry.pauseVisuals();const paused=video.paused;
      await registry.visual(asset.id,.55);const exact=Math.abs(video.currentTime-.55)<.04;
      const layer=makeTemplateLayer('picture-in-picture',0,project,{mediaId:asset.id});layer.sourceIn=.15;project.layers=[layer];
      const requested=[],visual=registry.visual.bind(registry);
      registry.visual=async(id,time,options)=>{requested.push({time,playback:options?.playback});return visual(id,time,options);};
      await renderVideoFrame(context,320,180,project,.2,registry,{previewPlayback:true});
      return{previewSeeks,advanced,playing,paused,exact,neutralFilters:filters.every(filter=>filter==='none'),shared:requested,sharedPaused:video.paused};
    }finally{registry.dispose();}
  })()`);
  assert.ok(decoder.previewSeeks<=2,'continuous preview uses native video playback rather than seeking every frame');
  assert.ok(decoder.advanced>.1&&decoder.playing,'the native decoder advances');
  assert.equal(decoder.paused,true,'pausing the editor stops source video playback');
  assert.equal(decoder.exact,true,'scrubbing and exports retain exact seeking');
  assert.equal(decoder.neutralFilters,true,'uncorrected footage avoids canvas filter processing');
  assert.equal(decoder.shared.length,2);assert.ok(decoder.shared.every(source=>!source.playback),'shared video sources use exact independent frames');
  assert.ok(Math.abs(decoder.shared[0].time-.2)<.001&&Math.abs(decoder.shared[1].time-.35)<.001);
  assert.equal(decoder.sharedPaused,true);
  console.log('Native decoding and exact-frame fallback:',decoder);
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
} finally {
  for(const item of pending.values())clearTimeout(item.timer);
  ws?.close();child.kill();server.close();await sleep(500);await rm(profile,{recursive:true,force:true,maxRetries:10,retryDelay:200}).catch(()=>{});
}
