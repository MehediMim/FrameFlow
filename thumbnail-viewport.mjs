/** Preview navigation only. Canvas pixels and project geometry stay unchanged. */
export function installThumbnailViewport({stage,canvas,overlay,onChange=()=>{}}){
  const surface=stage.querySelector('.t-stage-surface'),wrap=canvas.parentElement,$=id=>document.getElementById(id);
  let mode='fit',scale=1,tool='select',space=false,pan=null,dimensions='';
  const inputTarget=e=>e.target.closest?.('input,textarea,select,[contenteditable="true"]');
  function update(){
    const next=canvas.width+','+canvas.height;
    if(dimensions&&dimensions!==next)mode='fit';dimensions=next;
    if(mode==='fit'){
      // Remove manual-zoom overflow before measuring the available viewport.
      if(stage.scrollWidth>stage.clientWidth||stage.scrollHeight>stage.clientHeight){surface.style.width='100%';surface.style.height='100%';wrap.style.width='1px';wrap.style.height='1px';}
      scale=Math.max(.01,Math.min((stage.clientWidth-64)/canvas.width,(stage.clientHeight-64)/canvas.height));
    }
    const w=canvas.width*scale,h=canvas.height*scale;
    surface.style.width=Math.max(stage.clientWidth,w+64)+'px';surface.style.height=Math.max(stage.clientHeight,h+64)+'px';
    wrap.style.width=w+'px';wrap.style.height=h+'px';
    $('tZoomValue').value=Math.round(scale*100);$('tZoomFit').setAttribute('aria-pressed',String(mode==='fit'));
    $('tZoomOut').disabled=mode!=='fit'&&scale<=.1;$('tZoomIn').disabled=scale>=4;
    $('tCanvasDimensions').textContent=`${canvas.width} × ${canvas.height} px`;
    stage.dataset.zoomMode=mode;onChange();
  }
  function set(value,anchor){
    if(!Number.isFinite(value))return;
    const r=wrap.getBoundingClientRect(),s=stage.getBoundingClientRect(),point=anchor||{x:s.left+stage.clientWidth/2,y:s.top+stage.clientHeight/2};
    const x=(point.x-r.left)/Math.max(1,r.width),y=(point.y-r.top)/Math.max(1,r.height);
    mode='manual';scale=Math.max(.1,Math.min(4,value));update();
    const after=wrap.getBoundingClientRect();stage.scrollLeft+=after.left+x*after.width-point.x;stage.scrollTop+=after.top+y*after.height-point.y;
  }
  function fit(){mode='fit';update();stage.scrollLeft=0;stage.scrollTop=0;}
  function setTool(next){
    tool=next;stage.dataset.tool=tool;
    document.querySelectorAll('[data-viewport-tool]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.viewportTool===tool)));
  }
  $('tZoomIn').onclick=()=>set(scale*1.25);$('tZoomOut').onclick=()=>set(scale/1.25);
  $('tZoomFit').onclick=fit;$('tZoomActual').onclick=()=>set(1);
  $('tZoomValue').onchange=e=>{const number=Number(e.target.value);if(number>0)set(number/100);else update();};
  $('tZoomValue').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.target.blur();}if(e.key==='Escape'){update();e.target.blur();}};
  document.querySelectorAll('[data-viewport-tool]').forEach(button=>button.onclick=()=>setTool(button.dataset.viewportTool));
  stage.addEventListener('wheel',e=>{
    if(!(e.ctrlKey||e.metaKey))return;e.preventDefault();set(scale*Math.exp(-Math.max(-150,Math.min(150,e.deltaY))*.002),{x:e.clientX,y:e.clientY});
  },{passive:false});
  stage.addEventListener('pointerdown',e=>{
    if(e.button!==1&&!(e.button===0&&(tool==='hand'||space)))return;
    e.preventDefault();e.stopImmediatePropagation();pan={id:e.pointerId,x:e.clientX,y:e.clientY,left:stage.scrollLeft,top:stage.scrollTop};
    stage.dataset.panning='true';stage.setPointerCapture(e.pointerId);overlay.focus({preventScroll:true});
  },true);
  stage.addEventListener('pointermove',e=>{
    if(!pan||pan.id!==e.pointerId)return;e.preventDefault();e.stopImmediatePropagation();stage.scrollLeft=pan.left-e.clientX+pan.x;stage.scrollTop=pan.top-e.clientY+pan.y;
  },true);
  function end(e){
    if(!pan||pan.id!==e.pointerId)return;e.stopImmediatePropagation();pan=null;delete stage.dataset.panning;
    if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId);
  }
  stage.addEventListener('pointerup',end,true);stage.addEventListener('pointercancel',end,true);
  stage.addEventListener('lostpointercapture',()=>{pan=null;delete stage.dataset.panning;});
  document.addEventListener('keydown',e=>{
    if(inputTarget(e)||e.altKey)return;
    const key=e.key.toLowerCase(),control=e.ctrlKey||e.metaKey;
    if(control&&['0','1','+','=','-'].includes(key)){e.preventDefault();if(key==='0')fit();else set(key==='1'?1:scale*(key==='-'?1/1.25:1.25));return;}
    if(control)return;
    if(key==='h')setTool('hand');else if(key==='v')setTool('select');
    else if(e.code==='Space'&&!e.target.closest?.('button,a,summary')){e.preventDefault();space=true;stage.dataset.space='true';}
  });
  document.addEventListener('keyup',e=>{if(e.code==='Space'){space=false;delete stage.dataset.space;}});
  window.addEventListener('blur',()=>{space=false;pan=null;delete stage.dataset.space;delete stage.dataset.panning;});
  new ResizeObserver(update).observe(stage);update();
  return{update,fit,set,setTool,get scale(){return scale},get mode(){return mode}};
}
