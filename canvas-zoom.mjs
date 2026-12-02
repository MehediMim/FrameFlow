import { setIconButton } from './interface-icons.mjs';

// Preview zoom only: never change the canvas resolution, camera or exported pixels.
export function installCanvasZoom(canvas,root) {
  if(!canvas||!root||root.querySelector('[data-preview-zoom]'))return;
  const area=canvas.closest('.stage-area,.sc-stage,.v-stage'),bar=root.querySelector('.stagebar,.v-preview-bar');
  if(!area||!bar)return;
  let wrap=canvas.parentElement;
  if(wrap===area){wrap=document.createElement('div');canvas.before(wrap);wrap.append(canvas);}
  wrap.classList.add('ff-zoom-wrap');area.classList.add('ff-zoom-area');canvas.classList.add('ff-zoom-canvas');
  const controls=document.createElement('div');controls.className='canvas-zoom';controls.dataset.previewZoom='';controls.setAttribute('role','group');controls.setAttribute('aria-label','Preview zoom');
  controls.innerHTML='<button type="button" data-zoom="out" title="Zoom out" aria-label="Zoom out">−</button><span data-zoom-label>Fit</span><button type="button" data-zoom="in" title="Zoom in" aria-label="Zoom in">+</button><button type="button" data-zoom="actual">100%</button><button type="button" data-zoom="fit">Fit all</button>';
  for (const [key,icon,label] of [['out','pullBack','Zoom out'],['in','pushIn','Zoom in'],['actual','actualSize','Actual size (100%)'],['fit','fitCanvas','Fit canvas in preview']]) setIconButton(controls.querySelector(`[data-zoom="${key}"]`),icon,label);
  const actions=bar.querySelector(':scope > div:last-of-type');
  (actions||bar).append(controls);
  const fullscreen=bar.querySelector('#mapFullscreen,#pFullscreen,#vFullscreen,[data-action="fullscreen"]');
  if(fullscreen)controls.append(fullscreen);
  let scale=1,mode='fit';
  function update(){
    const aw=area.clientWidth,ah=area.clientHeight;if(!aw||!ah)return;
    if(mode==='fit')scale=Math.max(.05,Math.min((aw-48)/canvas.width,(ah-48)/canvas.height));
    const w=canvas.width*scale,h=canvas.height*scale;
    canvas.style.setProperty('width',w+'px','important');canvas.style.setProperty('height',h+'px','important');
    wrap.style.width=Math.max(aw,w+48)+'px';wrap.style.height=Math.max(ah,h+48)+'px';
    controls.querySelector('[data-zoom-label]').textContent=Math.round(scale*100)+'%';
  }
  function set(value){
    const x=(area.scrollLeft+area.clientWidth/2)/Math.max(1,area.scrollWidth),y=(area.scrollTop+area.clientHeight/2)/Math.max(1,area.scrollHeight);
    mode='manual';scale=Math.max(.05,Math.min(4,value));update();
    area.scrollLeft=Math.max(0,x*area.scrollWidth-area.clientWidth/2);area.scrollTop=Math.max(0,y*area.scrollHeight-area.clientHeight/2);
  }
  controls.addEventListener('click',e=>{const action=e.target.closest('[data-zoom]')?.dataset.zoom;
    if(action==='fit'){mode='fit';update();area.scrollLeft=area.scrollTop=0;}
    else if(action)set(action==='actual'?1:scale*(action==='in'?1.1:1/1.1));
  });
  area.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();e.stopImmediatePropagation();set(scale*(e.deltaY<0?1.1:1/1.1))}},{passive:false,capture:true});
  // Middle-button drag pans the preview without editing scene content.
  let pan=null;window.addEventListener('blur',()=>{pan=null});
  area.addEventListener('pointerdown',e=>{if(e.button!==1)return;e.preventDefault();e.stopImmediatePropagation();pan={x:e.clientX,y:e.clientY,l:area.scrollLeft,t:area.scrollTop};area.setPointerCapture(e.pointerId)},{capture:true});
  area.addEventListener('pointermove',e=>{if(!pan)return;e.preventDefault();e.stopImmediatePropagation();area.scrollLeft=pan.l-(e.clientX-pan.x);area.scrollTop=pan.t-(e.clientY-pan.y)},{capture:true});
  const end=e=>{if(!pan)return;pan=null;e.stopImmediatePropagation();if(area.hasPointerCapture(e.pointerId))area.releasePointerCapture(e.pointerId)};
  area.addEventListener('pointerup',end,true);area.addEventListener('pointercancel',end,true);
  new ResizeObserver(update).observe(area);
  let dimensions=canvas.width+','+canvas.height;
  new MutationObserver(()=>{const next=canvas.width+','+canvas.height;if(next!==dimensions){dimensions=next;update()}}).observe(canvas,{attributes:true,attributeFilter:['width','height']});
  window.addEventListener('resize',update);document.addEventListener('fullscreenchange',()=>requestAnimationFrame(update));update();
  return {update,set,get scale(){return scale},get mode(){return mode}};
}
