import { clipAt } from './video-project.mjs';
import { templateById } from './video-templates.mjs';
import { visualTransformOf } from './video-appearance.mjs';

const limit=(value,min,max)=>Math.max(min,Math.min(max,value));
const turn=(x,y,angle)=>({x:x*Math.cos(angle)-y*Math.sin(angle),y:x*Math.sin(angle)+y*Math.cos(angle)});
export function videoCanvasBox(item,preset,W,H,time){
  const pose=visualTransformOf(item,preset?.kind==='effect'),angle=pose.rotation*Math.PI/180;
  let scale=1,slide=0,alpha=pose.opacity;
  if(preset?.kind==='overlay'){
    const animation=item.animation||preset.animation,local=time-item.start;
    const ease=t=>1-(1-limit(t,0,1))**3;
    const enter=animation==='none'?1:ease(local/Math.min(.65,item.duration/3));
    const exit=animation==='none'?1:ease((item.duration-local)/Math.min(.45,item.duration/3));
    alpha*=Math.min(enter,exit);
    if(animation==='slide')slide=(1-enter)*-W*.05;
    if(['zoom','bounce'].includes(animation))scale=.87+enter*.13+(animation==='bounce'?Math.sin(enter*Math.PI)*.06:0);
  }
  const offset=turn(slide,0,angle);
  return {cx:(pose.x+pose.width/2)*W+offset.x,cy:(pose.y+pose.height/2)*H+offset.y,width:pose.width*W*scale,height:pose.height*H*scale,
    angle:angle+(preset?.design==='newspaper'?-.035:0),scale,offset,alpha,pose};
}
export function pointInVideoBox(box,point){
  const p=turn(point.x-box.cx,point.y-box.cy,-box.angle);
  return Math.abs(p.x)<=box.width/2&&Math.abs(p.y)<=box.height/2;
}
export function resizeVideoBox(box,point,sx,sy,W,H,keepAspect=false){
  const opposite=turn(-sx*box.width/2,-sy*box.height/2,box.angle),fixed={x:box.cx+opposite.x,y:box.cy+opposite.y};
  const local=turn(point.x-fixed.x,point.y-fixed.y,-box.angle);
  let width=sx*local.x,height=sy*local.y;
  if(keepAspect){const ratio=(width*box.width+height*box.height)/(box.width**2+box.height**2);width=box.width*ratio;height=box.height*ratio;}
  width=limit(width,.01*W*box.scale,4*W*box.scale);height=limit(height,.01*H*box.scale,4*H*box.scale);
  const half=turn(sx*width/2,sy*height/2,box.angle),cx=fixed.x+half.x,cy=fixed.y+half.y;
  return {x:limit((cx-box.offset.x-width/box.scale/2)/W,-2,2),y:limit((cy-box.offset.y-height/box.scale/2)/H,-2,2),width:width/box.scale/W,height:height/box.scale/H};
}

export function installVideoCanvasEditing(api){
  const {canvas}=api,stage=canvas.closest('.v-stage'),wrap=canvas.parentElement;
  wrap.style.position='relative';canvas.tabIndex=0;canvas.style.touchAction='none';
  canvas.setAttribute('aria-label','Video preview. Click to select, drag to move, use corner handles to resize and the round handle to rotate.');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('v-canvas-selection');svg.setAttribute('aria-label','Selected layer handles');wrap.append(svg);
  const tools=document.createElement('div');tools.className='v-canvas-tools';tools.hidden=true;tools.setAttribute('role','group');tools.setAttribute('aria-label','Edit selected layer on canvas');wrap.append(tools);
  const panel=document.createElement('div');panel.className='v-canvas-properties';panel.hidden=true;panel.setAttribute('aria-label','Canvas properties');wrap.append(panel);
  let gesture=null,toolsKey='',panelOpen=false,refreshFrame=0,layoutKey='';
  const bindings=new Map();
  const editable=()=>api.canEdit()&&!document.querySelector('dialog[open]');
  const wholeFrame=item=>['blur','shake'].includes(templateById(item?.templateId)?.design);
  const active=item=>{
    if(!item||item.templateId==='audio')return false;
    if(api.project().clips.some(clip=>clip.id===item.id))return clipAt(api.project(),api.time())?.id===item.id;
    return api.time()>=item.start&&api.time()<item.start+item.duration;
  };
  const boxOf=item=>videoCanvasBox(item,templateById(item.templateId),canvas.width,canvas.height,api.time());
  const point=event=>{const rect=canvas.getBoundingClientRect();return {x:(event.clientX-rect.left)*canvas.width/rect.width,y:(event.clientY-rect.top)*canvas.height/rect.height};};
  const candidates=()=>{
    const layers=api.project().layers.filter(active).reverse(),clip=clipAt(api.project(),api.time());
    return [...layers.filter(item=>templateById(item.templateId)?.kind==='overlay'),...layers.filter(item=>templateById(item.templateId)?.kind==='effect'&&!wholeFrame(item)),...(clip?[api.project().clips.find(item=>item.id===clip.id)]:[])];
  };
  const hits=(p,includeEffects=false)=>candidates().filter(item=>!wholeFrame(item)&&(includeEffects||templateById(item.templateId)?.kind!=='effect'||item.id===api.selected()?.id)&&(boxOf(item).alpha>.005||item.id===api.selected()?.id)&&pointInVideoBox(boxOf(item),p));
  function layout(){
    const item=api.selected();
    if(!active(item)||wholeFrame(item)||!editable()||api.playing()){
      if(svg.childElementCount)svg.replaceChildren();layoutKey='';return;
    }
    tools.style.top=(stage.scrollTop+8)+'px';tools.style.maxWidth=Math.max(0,stage.clientWidth-16)+'px';
    const toolLeft=stage.scrollLeft+Math.max(8,(stage.clientWidth-tools.offsetWidth)/2);tools.style.left=toolLeft+'px';
    panel.style.left=toolLeft+'px';panel.style.top=(stage.scrollTop+tools.offsetHeight+16)+'px';panel.style.maxHeight=Math.max(60,stage.clientHeight-tools.offsetHeight-24)+'px';panel.style.maxWidth=Math.max(0,stage.clientWidth-16)+'px';
    const box=boxOf(item),rect=canvas.getBoundingClientRect(),base=wrap.getBoundingClientRect(),scale=rect.width/canvas.width;
    const origin={x:rect.left-base.left,y:rect.top-base.top};
    const nextKey=[item.id,box.cx,box.cy,box.width,box.height,box.angle,scale,origin.x,origin.y].join(',');
    if(nextKey===layoutKey)return;
    layoutKey=nextKey;svg.replaceChildren();
    const display=(x,y)=>{const p=turn(x,y,box.angle);return {x:origin.x+(box.cx+p.x)*scale,y:origin.y+(box.cy+p.y)*scale};};
    const shape=(name,attrs)=>{const node=document.createElementNS(svg.namespaceURI,name);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);svg.append(node);return node;};
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sy])=>({...display(sx*box.width/2,sy*box.height/2),sx,sy}));
    shape('polygon',{points:corners.map(p=>`${p.x},${p.y}`).join(' '),class:'v-canvas-outline'});
    for(const p of corners){
      const handle=shape('rect',{x:p.x-5,y:p.y-5,width:10,height:10,rx:1,'data-vcanvas-handle':`${p.sx},${p.sy}`,class:'v-canvas-handle',tabindex:0,role:'button','aria-label':`Resize ${p.sy<0?'top':'bottom'} ${p.sx<0?'left':'right'} corner`});
      handle.style.cursor=p.sx===p.sy?'nwse-resize':'nesw-resize';
    }
    const top=display(0,-box.height/2),rotate=display(0,-box.height/2-20/scale);
    shape('line',{x1:top.x,y1:top.y,x2:rotate.x,y2:rotate.y,class:'v-canvas-outline'});
    shape('circle',{cx:rotate.x,cy:rotate.y,r:6,'data-vcanvas-handle':'rotate',class:'v-canvas-handle',tabindex:0,role:'button','aria-label':'Rotate layer'});
  }
  function proxy(source,container){
    const label=document.createElement('label'),caption=source.closest('label')?.cloneNode(true);
    caption?.querySelectorAll('input,select,textarea,button').forEach(node=>node.remove());
    label.textContent=caption?.textContent.trim()||source.getAttribute('aria-label')||'Value';
    const input=source.cloneNode(true);
    for(const attr of [...input.attributes])if(attr.name==='id'||attr.name.startsWith('data-')||attr.name.startsWith('on'))input.removeAttribute(attr.name);
    input.dataset.canvasField=source.dataset.field||source.dataset.type||source.dataset.graphic||'value';input.value=source.value;input.checked=source.checked;
    const selectedId=api.selected()?.id,attribute=source.hasAttribute('data-field')?'data-field':source.hasAttribute('data-type')?'data-type':'data-graphic';
    const resolve=()=>api.selected()?.id===selectedId?(source.isConnected?source:document.querySelector(`#vInspector [${attribute}="${input.dataset.canvasField}"]`)):null;
    bindings.set(input,resolve);
    const send=commit=>{
      const current=resolve();if(!editable()||!current)return;
      current.value=input.value;current.checked=input.checked;
      current.dispatchEvent(new Event(commit?'change':'input',{bubbles:true}));
    };
    if(source.oninput)input.oninput=()=>send(false);
    input.onchange=()=>send(true);label.append(input);container.append(label);
    return input;
  }
  function buildTools(){
    bindings.clear();tools.replaceChildren();panel.replaceChildren();
    const item=api.selected(),inspector=document.querySelector('#vInspector');if(!item||!inspector)return;
    const name=document.createElement('span');name.className='v-canvas-tool-name';name.textContent=item.name;tools.append(name);
    for(const selector of ['[data-field="opacity"]',...(api.project().clips.some(clip=>clip.id===item.id)?['[data-field="tintColor"]','[data-field="tintOpacity"]']:['[data-type="textColor"]','[data-type="backgroundColor"]','[data-field="effectColor"]','[data-field="accent"]'])]){
      const source=inspector.querySelector(selector);if(source)proxy(source,tools);
    }
    const more=document.createElement('button');more.type='button';more.dataset.canvasMore='';more.textContent='Edit';more.setAttribute('aria-expanded',String(panelOpen));more.onclick=()=>{panelOpen=!panelOpen;panel.hidden=!panelOpen;more.setAttribute('aria-expanded',String(panelOpen));layout();};tools.append(more);
    const hint=document.createElement('p');hint.textContent='Drag to move · Corners to resize · Round handle to rotate · Shift keeps proportions · Alt-click selects underneath';panel.append(hint);
    for(const source of inspector.querySelectorAll('input,select,textarea,button')){
      if(source.type==='hidden'||source.type==='file')continue;
      if(source.tagName==='BUTTON'){
        const button=document.createElement('button');button.type='button';button.textContent=source.textContent;button.disabled=source.disabled;button.onclick=()=>{if(editable()&&source.isConnected)source.click();};panel.append(button);
      }else proxy(source,panel);
    }
  }
  function refreshNow(force=false){
    const item=api.selected(),visible=active(item)&&editable()&&!api.playing();
    tools.hidden=!visible;panel.hidden=!visible||!panelOpen;
    if(!visible){layout();return;}
    const key=visible?item.id:'';
    const focused=document.activeElement,colorPicking=focused?.type==='color'&&(tools.contains(focused)||panel.contains(focused));
    if(key!==toolsKey||force&&!colorPicking){toolsKey=key;buildTools();}
    for(const [input,resolve] of bindings){
      const source=resolve();if(!source||input===document.activeElement)continue;
      if(input.value!==source.value)input.value=source.value;
      if(input.checked!==source.checked)input.checked=source.checked;
    }
    layout();
  }
  function refresh(force=false){
    if(force){cancelAnimationFrame(refreshFrame);refreshFrame=0;refreshNow(true);return;}
    if(!refreshFrame)refreshFrame=requestAnimationFrame(()=>{refreshFrame=0;refreshNow();});
  }
  function start(event){
    if(event.button!==0||!editable())return;
    const handle=event.target.closest?.('[data-vcanvas-handle]');
    if(!handle&&event.target!==canvas)return;
    const p=point(event);let item=api.selected();
    if(!handle){
      const found=hits(p,event.altKey),index=found.findIndex(candidate=>candidate.id===item?.id);
      item=event.altKey?found[(index+1)%found.length]:found[0];
      api.pause();api.select(item?.id||null);refresh();
      if(!item)return;
    }
    if(!active(item)||wholeFrame(item))return;
    api.pause();event.preventDefault();event.stopPropagation();canvas.focus({preventScroll:true});
    gesture={id:item.id,pointer:event.pointerId,original:structuredClone(item),box:boxOf(item),start:p,handle:handle?.dataset.vcanvasHandle||'move',changed:false,history:null};
    canvas.setPointerCapture(event.pointerId);canvas.style.cursor='grabbing';
  }
  function move(event){
    if(!gesture){if(event.target===canvas)canvas.style.cursor=editable()&&hits(point(event)).length?'grab':'';return;}
    if(event.pointerId!==gesture.pointer)return;
    event.preventDefault();const item=api.selected();if(item?.id!==gesture.id)return;
    const p=point(event),dx=p.x-gesture.start.x,dy=p.y-gesture.start.y,scale=canvas.getBoundingClientRect().width/canvas.width;
    if(!gesture.changed&&Math.hypot(dx,dy)*scale<3)return;
    if(!gesture.changed){gesture.history=api.beginHistory();gesture.changed=true;}
    const {original,box,handle}=gesture;
    if(handle==='move')Object.assign(item,{x:limit(box.pose.x+dx/canvas.width,-2,2),y:limit(box.pose.y+dy/canvas.height,-2,2)});
    else if(handle==='rotate'){
      const before=Math.atan2(gesture.start.y-box.cy,gesture.start.x-box.cx),after=Math.atan2(p.y-box.cy,p.x-box.cx);
      let delta=after-before;delta=Math.atan2(Math.sin(delta),Math.cos(delta));
      let rotation=(original.rotation||0)+delta*180/Math.PI;if(event.shiftKey)rotation=Math.round(rotation/15)*15;item.rotation=limit(rotation,-3600,3600);
    }else{const [sx,sy]=handle.split(',').map(Number);Object.assign(item,resizeVideoBox(box,p,sx,sy,canvas.width,canvas.height,event.shiftKey));}
    item.transformVersion=1;api.draw();refresh();
  }
  function finish(cancel=false){
    if(!gesture)return;
    const drag=gesture;gesture=null;canvas.style.cursor='';
    if(canvas.hasPointerCapture(drag.pointer))canvas.releasePointerCapture(drag.pointer);
    if(drag.changed){
      if(cancel){const item=api.selected();if(item?.id===drag.id){for(const key of Object.keys(item))delete item[key];Object.assign(item,drag.original);}api.cancelHistory(drag.history);api.redrawInspector();api.draw();}
      else api.commit();
    }
    refresh(true);
  }
  wrap.addEventListener('pointerdown',start);window.addEventListener('pointermove',move);
  window.addEventListener('pointerup',event=>{if(event.pointerId===gesture?.pointer)finish();});
  canvas.addEventListener('pointercancel',()=>finish(true));canvas.addEventListener('lostpointercapture',()=>finish());window.addEventListener('blur',()=>finish());
  canvas.addEventListener('dblclick',event=>{
    const item=hits(point(event))[0];if(!item||!editable())return;api.select(item.id);refresh(true);panelOpen=true;panel.hidden=false;layout();
    const text=panel.querySelector('[data-canvas-field="text"]');text?.focus();text?.select();
  });
  document.addEventListener('keydown',event=>{
    if(document.querySelector('dialog[open]')&&!gesture)return;
    if(event.key==='Escape'){
      if(gesture){event.preventDefault();event.stopImmediatePropagation();finish(true);}
      else if(panelOpen){panelOpen=false;panel.hidden=true;tools.querySelector('[data-canvas-more]')?.setAttribute('aria-expanded','false');canvas.focus();event.preventDefault();}
      else if(event.target===canvas||svg.contains(event.target)){api.select(null);refresh();event.preventDefault();}
      return;
    }
    if(gesture&&(event.ctrlKey||event.metaKey))finish();
    if(event.target!==canvas&&!svg.contains(event.target)||!active(api.selected())||wholeFrame(api.selected())||!editable())return;
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)||event.ctrlKey||event.metaKey)return;
    event.preventDefault();event.stopImmediatePropagation();
    const item=api.selected(),pose=boxOf(item).pose,step=event.shiftKey?10:1;api.beginHistory();
    item.x=limit(pose.x+(event.key==='ArrowRight'?step:event.key==='ArrowLeft'?-step:0)/canvas.width,-2,2);
    item.y=limit(pose.y+(event.key==='ArrowDown'?step:event.key==='ArrowUp'?-step:0)/canvas.height,-2,2);item.transformVersion=1;api.commit();
  },true);
  stage.addEventListener('scroll',()=>refresh());new ResizeObserver(()=>refresh()).observe(canvas);window.addEventListener('resize',()=>refresh());
  stage.addEventListener('pointerdown',event=>{if(event.button===0&&editable()&&(event.target===stage||event.target===wrap)){api.pause();api.select(null);refresh();}});
  return {refresh};
}
