import { THUMBNAIL_FORMATS,THUMBNAIL_TEMPLATES,THUMBNAIL_PHOTOS,newThumbnailProject,thumbnailLayer,copyThumbnailLayer,copyThumbnailProject,validateThumbnailProject,thumbnailLayerBox,hitThumbnailLayer } from './thumbnail-project.mjs';
import { drawThumbnail,prepareThumbnailImages,thumbnailImage } from './thumbnail-renderer.mjs';
import { importObjectImage } from './map-object-images.mjs?v=adaptive-upload-1';
import { loadFont,loadFonts,fontStack,fontPickerHtml,bindFontPicker } from './fonts.mjs';
import { BUNDLED_BANGLA_FONTS } from './assets/fonts/bangla/catalog.mjs';
import { THUMBNAIL_TEXT_PRESETS,layoutThumbnailText,drawThumbnailText } from './thumbnail-text.mjs';
import { THUMBNAIL_TEXT_WARPS,THUMBNAIL_TEXT_EFFECT_PRESETS,THUMBNAIL_TEXT_SHEAR_PRESETS,hasThumbnailTextEffects } from './thumbnail-text-effects.mjs';
import { THUMBNAIL_ELEMENTS,THUMBNAIL_ELEMENT_GROUPS,THUMBNAIL_BLEND_MODES,thumbnailElementDefaults,drawThumbnailElement,drawThumbnailTexture } from './thumbnail-elements.mjs';
import { installThumbnailViewport } from './thumbnail-viewport.mjs';
import { interfaceIcon } from './interface-icons.mjs';
import { THUMBNAIL_PHOTO_LOOKS,THUMBNAIL_SHADES } from './thumbnail-photo-effects.mjs';
import { THUMBNAIL_IMAGE_MASKS,THUMBNAIL_PHOTO_FRAMES } from './thumbnail-image-effects.mjs';
import { prepareThumbnailFonts,importThumbnailFont } from './thumbnail-fonts.mjs';
import { THUMBNAIL_ARROW_STYLES,THUMBNAIL_ARROW_CURVES,THUMBNAIL_ARROW_HEADS,thumbnailArrowDefaults,isThumbnailArrow,thumbnailArrowLocalPoints,fitThumbnailArrow,simplifyThumbnailArrow,drawThumbnailArrow } from './thumbnail-arrows.mjs';
import { installThumbnailMapLibrary } from './thumbnail-map-library.mjs';
import { isThumbnailMapLayer,THUMBNAIL_MAP_PATHS } from './thumbnail-map-assets.mjs';
import { OBJECT_VIEWS } from './map-object-view.mjs';
import { ROAD_STYLES,RAIL_STYLES,ROAD_MARKINGS } from './map-network-style.mjs';

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const canvas=$('#tCanvas'),ctx=canvas.getContext('2d'),overlay=$('#tOverlay'),oc=overlay.getContext('2d');
let project=newThumbnailProject(),selected=null,history=[],future=[],drag=null,editing=null,saveTimer,toastTimer,store,revision=0,imageTarget='layer',generation=0,viewport;
const inspectorSections=new Map(),libraryScroll=new Map();let libraryTab='design';
let arrowDrawing=false,arrowPointIndex=null,arrowPath=null;
const iconPaths={
  layers:'<path d="m12 3 9 5-9 5-9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  texture:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m5 3-2 2m7-2-7 7m12-7L3 15M20 3 3 20m18-13L7 21M21 12l-9 9m9-4-4 4"/>',
  select:'<path d="m5 3 14 10-7 1-3 7Z"/>',
  hand:'<path d="M8 13V6a2 2 0 0 1 4 0v6-8a2 2 0 0 1 4 0v8-6a2 2 0 0 1 4 0v10c0 4-3 6-7 6-3 0-4-1-6-4l-4-6a2 2 0 0 1 3-2l2 3"/>',
  leftPanel:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M6 7v10"/>',
  rightPanel:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M15 3v18m3-14v10"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  unlock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7-3m-3 10v3"/>',
  eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff:'<path d="m3 3 18 18M10 5c6-1 10 5 12 7a20 20 0 0 1-4 5M6 6a24 24 0 0 0-4 6s4 7 10 7a12 12 0 0 0 4-1M10 10a3 3 0 0 0 4 4"/>',
};
const icon=name=>iconPaths[name]?`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name]}</svg>`:interfaceIcon(name);
const textMeasure=document.createElement('canvas').getContext('2d');
const editBar=document.createElement('div');editBar.id='tTextEditBar';editBar.className='t-text-edit-bar';editBar.hidden=true;
editBar.innerHTML='<span id="tTextEditHint">Editing text · Ctrl/⌘ + Enter to finish</span><button type="button" id="tTextHighlight">Emphasize selection</button><button type="button" id="tTextDone">Done</button><button type="button" id="tTextCancel">Cancel</button>';
$('#tStage').before(editBar);
let mapFrame='';try{mapFrame=sessionStorage.getItem('frameflow-thumbnail-map-frame')||'';}catch{}
if(!/^data:image\/(png|jpeg|webp);base64,/i.test(mapFrame)||mapFrame.length>3e6)mapFrame='';
const current=()=>project.layers.find(l=>l.id===selected);
function toast(message){$('#tToast').textContent=message;$('#tToast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#tToast').hidden=true,3500);}
function checkpoint(keepEditor=false){if(editing&&!keepEditor)finishTextEditing(true);history.push(copyThumbnailProject(project));if(history.length>40)history.shift();future=[];}
function updateHistory(){$('#tUndo').disabled=arrowDrawing?!(arrowPath?.points.length):!history.length;$('#tRedo').disabled=arrowDrawing?!(arrowPath?.undone.length):!future.length;}
function openStore(){return new Promise((resolve,reject)=>{const request=indexedDB.open('frameflow-thumbnail-v1',1);request.onupgradeneeded=()=>request.result.createObjectStore('projects');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
function readProject(){return new Promise((resolve,reject)=>{const request=store.transaction('projects').objectStore('projects').get('latest');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
async function persist(){
  const version=revision,snapshot=copyThumbnailProject(project);
  try{
    if(!store)throw Error('Browser storage is unavailable.');
    await new Promise((resolve,reject)=>{const tx=store.transaction('projects','readwrite');tx.objectStore('projects').put(snapshot,'latest');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});
    if(version===revision)$('#tSaveState').textContent='Saved on this device';
  }catch{if(version===revision)$('#tSaveState').textContent='Use Save project to keep a backup';}
}
function changed({inspector=true}={}){
  revision++;$('#tSaveState').textContent='Saving…';clearTimeout(saveTimer);saveTimer=setTimeout(persist,300);
  draw();renderLayers();updateHistory();if(inspector)renderInspector();
}
function select(id){if(editing)finishTextEditing(true);if(id&&arrowDrawing)stopArrowTool();if(selected!==id)arrowPointIndex=null;selected=id;if(id)setPanelVisibility('properties',true);renderLayers();renderInspector();drawOverlay();}
function fitPreview(){
  viewport?.update();
}
function draw(){
  for(const c of [canvas,overlay]){if(c.width!==project.width)c.width=project.width;if(c.height!==project.height)c.height=project.height;}
  drawThumbnail(ctx,editing?{...project,layers:project.layers.map(l=>l.id===editing.id?{...l,visible:false}:l)}:project);fitPreview();drawOverlay();
  const small=$('#tSmallPreview');small.height=Math.round(small.width*project.height/project.width);const sc=small.getContext('2d');
  if(editing){sc.save();sc.scale(small.width/project.width,small.height/project.height);drawThumbnail(sc,project);sc.restore();}else sc.drawImage(canvas,0,0,small.width,small.height);
}
function drawOverlay(){
  oc.clearRect(0,0,overlay.width,overlay.height);drawArrowPathOverlay();const l=current();if(!l||!l.visible||l.locked)return;
  const b=thumbnailLayerBox(project,l),u=project.width/Math.max(1,overlay.getBoundingClientRect().width);
  oc.save();oc.translate(b.x,b.y);oc.rotate(l.rotation*Math.PI/180);oc.strokeStyle='#b6f36e';oc.fillStyle='#19251b';oc.lineWidth=1.5*u;oc.setLineDash([5*u,4*u]);oc.strokeRect(-b.w/2,-b.h/2,b.w,b.h);oc.setLineDash([]);
  for(const x of [-b.w/2,b.w/2])for(const y of [-b.h/2,b.h/2]){oc.fillRect(x-4*u,y-4*u,8*u,8*u);oc.strokeRect(x-4*u,y-4*u,8*u,8*u);}
  {
    oc.beginPath();oc.moveTo(0,-b.h/2);oc.lineTo(0,-b.h/2-24*u);oc.stroke();oc.beginPath();oc.arc(0,-b.h/2-24*u,5*u,0,Math.PI*2);oc.fill();oc.stroke();
    oc.font=`${10*u}px sans-serif`;oc.textAlign='left';oc.fillStyle='#c9f5b1';oc.fillText(`${Math.round(l.rotation)}°`,10*u,-b.h/2-21*u);oc.fillStyle='#19251b';
  }
  if(l.arrowPoints){
    oc.strokeStyle='#75d5f0';oc.setLineDash([3*u,3*u]);const points=thumbnailArrowLocalPoints(l,b);oc.beginPath();points.forEach((p,i)=>i?oc.lineTo(p.x,p.y):oc.moveTo(p.x,p.y));oc.stroke();oc.setLineDash([]);
    points.forEach((p,i)=>{oc.beginPath();oc.arc(p.x,p.y,6*u,0,Math.PI*2);oc.fillStyle=i===arrowPointIndex?'#ffe28a':i===points.length-1?'#ffb467':'#19251b';oc.fill();oc.stroke();});
  }
  oc.restore();
  if(drag?.guideX||drag?.guideY){oc.save();oc.strokeStyle='#b6f36e99';oc.lineWidth=u;oc.beginPath();if(drag.guideX){oc.moveTo(project.width/2,0);oc.lineTo(project.width/2,project.height);}if(drag.guideY){oc.moveTo(0,project.height/2);oc.lineTo(project.width,project.height/2);}oc.stroke();oc.restore();}
}
function updateTextEditor(){
  if(!editing)return;const l=project.layers.find(l=>l.id===editing.id);if(!l)return;
  const b=thumbnailLayerBox(project,l),unit=project.width/1280,k=canvas.getBoundingClientRect().width/project.width,layout=layoutThumbnailText(textMeasure,l,b.w,b.h,unit),s=editing.input.style;
  Object.assign(editing.element.style,{left:l.x+'%',top:l.y+'%',width:l.w+'%',height:l.h+'%',transform:`translate(-50%,-50%) rotate(${l.rotation}deg)`});
  Object.assign(s,{fontFamily:fontStack(l.font),fontWeight:String(l.weight),fontStyle:l.italic?'italic':'normal',fontSize:layout.fontSize*k+'px',lineHeight:layout.lineHeight*k+'px',letterSpacing:(l.letterSpacing??0)*unit*k+'px',textAlign:l.align,color:l.color,textTransform:l.textCase==='upper'?'uppercase':l.textCase==='lower'?'lowercase':'none',paddingLeft:layout.padding*k+'px',paddingRight:layout.padding*k+'px',paddingTop:Math.max(0,(layout.firstY+b.h/2-layout.lineHeight/2)*k)+'px',opacity:String(l.opacity)});
}
function startTextEditing(l){
  if(!l||l.type!=='text')return;if(editing)finishTextEditing(true);select(l.id);
  const element=document.createElement('div');element.className='t-inline-text';
  const input=document.createElement('textarea');input.id='tInlineText';input.maxLength=500;input.spellcheck=false;input.setAttribute('aria-label','Edit text on canvas');input.value=l.text;element.append(input);canvas.parentElement.append(element);
  const session={id:l.id,element,input,snapshot:copyThumbnailProject(project),history:[...history],future:[...future],changed:false};editing=session;editBar.hidden=false;
  $('#tTextEditHint').textContent=hasThumbnailTextEffects(l)?'Edit text · Click Done to preview your effects':'Editing text · Ctrl/⌘ + Enter to finish';
  input.oninput=()=>{
    if(editing!==session)return;
    if(!session.changed){checkpoint(true);session.changed=true;}
    l.text=input.value;const field=$('#tInspector [data-field="text"]');if(field)field.value=l.text;changed({inspector:false});
  };
  input.onkeydown=e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finishTextEditing(false);overlay.focus();}
    else if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();e.stopPropagation();finishTextEditing(true);overlay.focus();}
    else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();e.stopPropagation();finishTextEditing(true);saveProject();}
  };
  draw();input.focus({preventScroll:true});input.select();
}
function finishTextEditing(save=true){
  const session=editing;if(!session)return;editing=null;session.element.remove();editBar.hidden=true;
  if(!save){project=session.snapshot;history=session.history;future=session.future;selected=session.id;}
  if(session.changed||!save)changed();else{draw();renderInspector();}
}
$('#tTextDone').onclick=()=>{finishTextEditing(true);overlay.focus();};$('#tTextCancel').onclick=()=>{finishTextEditing(false);overlay.focus();};
$('#tTextHighlight').onmousedown=e=>e.preventDefault();
$('#tTextHighlight').onclick=()=>{
  if(!editing)return;const session=editing,l=current(),selection=session.input.value.slice(session.input.selectionStart,session.input.selectionEnd).trim();
  if(!selection){toast('Select the words you want to emphasize first.');return;}
  const phrases=[...new Set([...(l.highlightText||'').split('|'),...selection.split(/\r?\n/)].map(s=>s.trim()).filter(Boolean))].join(' | ');
  if(phrases.length>150){toast('Use shorter emphasis phrases, or clear the existing phrases first.');return;}
  if(!session.changed){checkpoint(true);session.changed=true;}l.highlightText=phrases;changed({inspector:false});renderInspector();toast('Selected words emphasized. Click Done to preview.');session.input.focus({preventScroll:true});
};
overlay.ondblclick=e=>{if(arrowDrawing){e.preventDefault();finishArrowPath();return;}const p=point(e),l=hitThumbnailLayer(project,p.x,p.y);if(l?.type==='text'){e.preventDefault();startTextEditing(l);}else if(isThumbnailArrow(l)&&l.arrowPoints){e.preventDefault();select(l.id);if(l.arrowPoints.length>=32){toast('An arrow supports up to 32 points.');return;}const node=arrowPointAt(l,p);let index=0,best=Infinity;for(let i=0;i<l.arrowPoints.length-1;i++){const a=l.arrowPoints[i],b=l.arrowPoints[i+1],dx=b.x-a.x,dy=b.y-a.y,t=clamp(((node.x-a.x)*dx+(node.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1),distance=Math.hypot(node.x-a.x-t*dx,node.y-a.y-t*dy);if(distance<best){best=distance;index=i;}}checkpoint();const points=l.arrowPoints.map(q=>({...q}));points.splice(index+1,0,node);Object.assign(l,fitThumbnailArrow(project,l,points));arrowPointIndex=index+1;changed();}};
function renderLayers(){
  $('#tLayerCount').textContent=project.layers.length;
  $('#tLayers').innerHTML=project.layers.length?[...project.layers].reverse().map(l=>`<div class="t-layer ${l.id===selected?'selected':''} ${l.visible?'':'is-hidden'}"><button type="button" data-select="${esc(l.id)}" title="${esc(l.name)}" aria-pressed="${l.id===selected}"><span class="t-layer-icon">${icon({text:'text',image:'snapshot',texture:'texture'}[l.type]||'shape')}</span><span class="t-layer-name">${esc(l.name)}</span></button><button type="button" data-lock="${esc(l.id)}" aria-label="${l.locked?'Unlock':'Lock'} ${esc(l.name)}" aria-pressed="${!!l.locked}" title="${l.locked?'Unlock':'Lock'} layer">${icon(l.locked?'lock':'unlock')}</button><button type="button" data-visible="${esc(l.id)}" aria-label="${l.visible?'Hide':'Show'} ${esc(l.name)}" aria-pressed="${l.visible}" title="${l.visible?'Hide':'Show'} layer">${icon(l.visible?'eye':'eyeOff')}</button></div>`).join(''):'<p class="t-help">Your layers will appear here. Add text, a photo, or an element to begin.</p>';
  $$('#tLayers [data-select]').forEach(button=>button.onclick=()=>select(button.dataset.select));
  $$('#tLayers [data-lock]').forEach(button=>button.onclick=()=>{checkpoint();const l=project.layers.find(l=>l.id===button.dataset.lock);l.locked=!l.locked;changed();});
  $$('[data-visible]').forEach(button=>button.onclick=()=>{checkpoint();const l=project.layers.find(l=>l.id===button.dataset.visible);l.visible=!l.visible;changed();});
}
const number=(field,title,value,min,max,step=1)=>`<label>${title}<input data-field="${field}" type="number" value="${Number(value.toFixed(2))}" min="${min}" max="${max}" step="${step}"></label>`;
const color=(field,title,value)=>`<label>${title}<input data-field="${field}" type="color" value="${value}"></label>`;
const check=(field,title,value)=>`<label class="t-chk"><input data-field="${field}" type="checkbox" ${value?'checked':''}>${title}</label>`;
const slider=(field,title,value,min,max,unit='')=>`<label class="t-slider-label">${title}<output>${value}${unit}</output><input data-field="${field}" type="range" value="${value}" min="${min}" max="${max}" step="1" data-unit="${unit}"></label>`;
const transformSlider=(field,title,value,min,max,step,scale=1)=>`<div class="t-transform-label">${title}<div class="t-transform-control"><input data-field="${field}" data-value-scale="${scale}" aria-label="${title}" type="range" value="${value}" min="${min}" max="${max}" step="${step}"><input data-proxy-field="${field}" aria-label="${title} precise value" type="number" value="${value}" min="${min}" max="${max}" step="${step}"></div></div>`;
const options=(key,title,value,choices)=>`<label>${title}<select data-field="${key}">${choices.map(([v,n])=>`<option value="${v}" ${v===value?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`;
function textColorFields(l){
  const fill=l.textFill||'solid';
  return '<h2>Text fill</h2>'+color('color','Text color',l.color)
    +'<p class="t-help">Choose Text color for a solid fill. For multicolor lettering, choose a gradient and edit its colors below.</p>'
    +options('textFill','Fill style',fill,[['solid','Solid color'],['linear','Linear gradient'],['radial','Radial gradient']])
    +(fill!=='solid'?'<div class="t-two">'+color('gradientStart','Start color',l.gradientStart||l.color)+color('gradientEnd','End color',l.gradientEnd||'#ff8c69')+'</div>'+check('gradientMiddle','Add a middle color',!!l.gradientMiddle)+(l.gradientMiddle?color('gradientMid','Middle color',l.gradientMid||'#ffffff'):'')+(fill==='linear'?slider('gradientAngle','Gradient angle',l.gradientAngle??90,-180,180,'°'):''):'');
}
function paintTextPreset(button,key){
  const preset=THUMBNAIL_TEXT_PRESETS[key],c=button.querySelector('canvas');if(!c)return;
  const preview=()=>{if(!c.isConnected)return;const context=c.getContext('2d'),unit=c.width/914,l=thumbnailLayer('text',{...preset.style,text:preset.sample,align:'center'});context.clearRect(0,0,c.width,c.height);context.save();context.translate(c.width/2,c.height/2);context.lineWidth=l.strokeWidth*unit;context.strokeStyle=l.stroke;drawThumbnailText(context,l,{w:c.width-16,h:c.height-12},unit);context.restore();};
  preview();loadFont(preset.style.font).then(preview);
}
function textEffectFields(l){
  const warp=l.warp||'none';
  return '<div class="t-effect-links" role="group" aria-label="Text effect controls">'+[['Warp & rotation','Warp'],['Skew, shear & stretch','Skew / shear'],['Text fill','Gradient'],['3D depth','3D']].map(([section,name])=>`<button type="button" data-open-text-section="${section}">${name}</button>`).join('')+'</div>'
    +'<h2>Text effects</h2><div class="t-effect-presets">'+Object.entries(THUMBNAIL_TEXT_EFFECT_PRESETS).map(([key,p])=>`<button type="button" data-text-effect="${key}"><span class="t-effect-sample t-effect-sample-${key}" aria-hidden="true">Aa</span>${p.name}</button>`).join('')+'</div>'
    +'<h2>Warp & rotation</h2>'+options('warp','Warp shape',warp,Object.entries(THUMBNAIL_TEXT_WARPS))
    +(warp!=='none'?slider('warpAmount','Bend',l.warpAmount??35,-100,100,'%'):'')
    +number('rotation','Rotation (degrees)',l.rotation,-180,180)
    +'<div class="t-rotation-buttons" role="group" aria-label="Rotate text"><button type="button" data-text-rotate="-15">−15°</button><button type="button" data-text-rotate="0">Straighten</button><button type="button" data-text-rotate="15">+15°</button></div>'
    +'<p class="t-help">Drag the round handle above the text to rotate. Hold Shift to snap to 15°.</p>'
    +'<h2>Skew, shear & stretch</h2><div class="t-shear-presets">'+Object.entries(THUMBNAIL_TEXT_SHEAR_PRESETS).map(([key,p])=>`<button type="button" data-text-shear="${key}">${p.name}</button>`).join('')+'</div>'
    +transformSlider('skewX','Horizontal skew / shear (°)',l.skewX??0,-45,45,.1)+transformSlider('skewY','Vertical skew / shear (°)',l.skewY??0,-30,30,.1)
    +transformSlider('textScaleX','Width stretch (%)',Math.round((l.textScaleX??1)*100),50,200,1,.01)+transformSlider('textScaleY','Height stretch (%)',Math.round((l.textScaleY??1)*100),50,200,1,.01)
    +'<div class="t-two">'+check('flipX','Flip horizontally',!!l.flipX)+check('flipY','Flip vertically',!!l.flipY)+'</div><p class="t-help">Slant or stretch the whole word while keeping Bangla lettering connected. These controls combine with rotation, warp, gradients and 3D.</p>'
    +'<h2>3D depth</h2>'+check('depth3d','Extruded 3D text',!!l.depth3d)
    +(l.depth3d?slider('depth','Depth',l.depth??18,0,80)+'<div class="t-two">'+number('depthAngle','Depth direction',l.depthAngle??45,-180,180)+color('depthColor','Side color',l.depthColor||'#253047')+'</div>'+check('depthShade','Shade the sides',l.depthShade!==false):'')
    +'<h2>Distressed print</h2>'+number('textWear','Print wear',l.textWear??0,0,1,.05)+color('textWearColor','Wear ink color',l.textWearColor||'#681916')+number('textWearSeed','Print variation',l.textWearSeed??217,0,999999999)
    +'<p class="t-help">Effects stay editable. Bangla glyphs are shaped together before warping or adding print wear.</p>';
}
function elementFields(l){
  const spec=THUMBNAIL_ELEMENTS[l.element],texture=l.type==='texture',shade=spec.group==='shades',organic=spec.group==='brush'||['evidence-tape','torn-paper','ticket'].includes(l.element)||texture&&!['halftone','scanlines','crosshatch'].includes(l.element)||['rough-circle','burst'].includes(l.element);
  let html=options('element',texture?'Texture style':'Element style',l.element,Object.entries(THUMBNAIL_ELEMENTS).filter(([,s])=>s.group===spec.group).map(([key,s])=>[key,s.name]))+color('fill',texture?'Texture color':'Ink color',l.fill);
  if(texture)html+=number('opacity','Intensity',l.opacity,0,1,.05)+options('blendMode','Blend with photograph',l.blendMode,Object.entries(THUMBNAIL_BLEND_MODES))+'<div class="t-two">'+number('textureScale','Texture scale',l.textureScale,.25,4,.1)+number('textureDensity','Density',l.textureDensity,.05,1,.05)+'</div><p class="t-help">Textures start locked. Select them in Layers to edit; unlock to move or resize.</p>';
  else if(shade){
    html+=number('roughness','Shade softness',l.roughness,0,1,.05)+'<p class="t-help">Shades start locked so you can edit the composition beneath them. Unlock to move, resize or rotate the shade.</p>';
  }else{
    if(spec.group!=='arrows'&&(spec.group!=='objects'||['target','magnifier'].includes(l.element))&&!['question','exclamation','sparkle','swoosh-arrow','evidence-tape','torn-paper','ticket','ruled-note'].includes(l.element))html+=number('elementWeight','Stroke weight',l.elementWeight,.4,3,.1);
    if(organic||l.element.includes('underline'))html+=number('roughness','Hand-drawn character',l.roughness,0,1,.05);
    html+='<div class="t-two">'+check('flipX','Flip horizontally',l.flipX)+check('flipY','Flip vertically',l.flipY)+'</div>';
  }
  if(organic)html+='<button type="button" data-element-variation class="t-full">Try another variation</button>';
  return html;
}
function arrowFields(l){
  if(l.type==='mapPath')return '<h2>Map path</h2>'+options('mapShape','Path style',l.mapShape,Object.entries(THUMBNAIL_MAP_PATHS).map(([key,s])=>[key,s.label]))
    +number('arrowWidth','Path width',l.arrowWidth,2,80)+options('arrowCurve','Path shape',l.arrowCurve,Object.entries(THUMBNAIL_ARROW_CURVES))
    +(['zone','noFly'].includes(l.mapShape)?number('fillAlpha','Fill opacity',l.fillAlpha??.4,0,1,.05):'')
    +(l.mapShape==='road'?options('roadStyle','Road surface',l.roadStyle||'asphalt',Object.entries(ROAD_STYLES).map(([key,s])=>[key,s.label]))+options('roadMarkings','Road markings',l.roadMarkings||'auto',Object.entries(ROAD_MARKINGS)):l.mapShape==='railway'?options('railStyle','Railway design',l.railStyle||'wood',Object.entries(RAIL_STYLES).map(([key,s])=>[key,s.label])):'')
    +'<div class="t-add"><button type="button" data-arrow-add-point'+(l.arrowPoints.length>=32?' disabled':'')+'>Add bend</button><button type="button" data-arrow-remove-point'+(l.arrowPoints.length<=(['zone','noFly'].includes(l.mapShape)?3:2)?' disabled':'')+'>Remove point</button></div><p class="t-help">Drag the blue points to reshape the path. Double-click the path to add a point.</p>';
  if(!l.arrowPoints)return '<h2>Arrow path</h2><button type="button" data-arrow-enable class="t-full">Make arrow editable</button>';
  return '<h2>Arrow path</h2><div class="t-arrow-styles">'+Object.entries(THUMBNAIL_ARROW_STYLES).map(([key,name])=>`<button type="button" data-arrow-look="${key}" aria-pressed="${(l.arrowStyle||'solid')===key}">${name}</button>`).join('')+'</div>'
    +options('arrowCurve','Path shape',l.arrowCurve||'smooth',Object.entries(THUMBNAIL_ARROW_CURVES))+number('arrowWidth','Line thickness',l.arrowWidth??12,2,80)
    +options('arrowHead','Arrowhead style',l.arrowHead||'triangle',Object.entries(THUMBNAIL_ARROW_HEADS))+options('arrowEnds','Arrowheads',l.arrowEnds||'end',[['end','At the tip'],['both','Both ends'],['none','No arrowheads']])+number('arrowHeadSize','Arrowhead size',l.arrowHeadSize??34,8,120)
    +'<div class="t-add"><button type="button" data-arrow-add-point'+(l.arrowPoints.length>=32?' disabled':'')+'>Add bend</button><button type="button" data-arrow-remove-point'+(l.arrowPoints.length<=2?' disabled':'')+'>Remove point</button></div><button type="button" data-arrow-round class="t-full">Make circular / rounded</button><button type="button" data-arrow-straight class="t-full">Reset to straight arrow</button>'
    +'<p class="t-help">Drag the blue points to reshape the arrow. Double-click its path to add a point. Select a point before Remove point; keep at least two points. Use Draw arrow in Elements to sketch any path.</p>';
}
function objectEffectFields(l){
  return '<h2>Glow & shadow</h2><div class="t-effect-links"><button type="button" data-object-look="glow">Glow</button><button type="button" data-object-look="shadow">Soft shadow</button><button type="button" data-object-look="clear">Clear effects</button></div>'
    +number('objectGlow','Glow strength',l.objectGlow??0,0,60)+color('objectGlowColor','Glow color',l.objectGlowColor||(l.fill&&l.fill!=='transparent'?l.fill:'#ffd166'))
    +check('objectShadow','Drop shadow',!!l.objectShadow)+(l.objectShadow?color('objectShadowColor','Shadow color',l.objectShadowColor||'#000000')+number('objectShadowOpacity','Shadow opacity',l.objectShadowOpacity??.75,0,1,.05)+number('objectShadowBlur','Shadow softness',l.objectShadowBlur??16,0,80)+'<div class="t-two">'+number('objectShadowX','Shadow horizontal',l.objectShadowX??6,-80,80)+number('objectShadowY','Shadow vertical',l.objectShadowY??8,-80,80)+'</div>':'')
    +number('objectBlur','Object blur',l.objectBlur??0,0,30);
}
function photoFields(photo,prefix=''){
  return '<h2>Photo looks</h2><div class="t-photo-looks">'+Object.entries(THUMBNAIL_PHOTO_LOOKS).map(([key,p])=>`<button type="button" data-photo-look="${key}" data-photo-target="${prefix?'background':'layer'}">${p.name}</button>`).join('')+'</div><p class="t-help">Apply a look, then fine-tune the effects below. Your crop and text stay in place.</p>'
    +'<h2>Photo crop</h2><div class="t-two">'+number(prefix+'focusX','Horizontal crop',photo.focusX??50,0,100)+number(prefix+'focusY','Vertical crop',photo.focusY??50,0,100)+'</div>'
    +number(prefix+'zoom','Photo zoom',photo.zoom??1,1,4,.05)
    +'<h2>Image adjustments</h2>'+number(prefix+'brightness','Brightness',photo.brightness??1,.25,2,.05)+number(prefix+'contrast','Contrast',photo.contrast??1,.25,2,.05)+number(prefix+'saturation','Saturation (0 = B&W)',photo.saturation??1,0,2,.05)
    +'<h2>Blur & color atmosphere</h2>'+number(prefix+'blur','Background blur (px at 1280)',photo.blur??0,0,40,1)+number(prefix+'sepia','Sepia warmth',photo.sepia??0,0,1,.05)+color(prefix+'tintColor','Color wash',photo.tintColor||'#d99954')+number(prefix+'tintOpacity','Color wash strength',photo.tintOpacity??0,0,1,.05)
    +shadeFields(photo,prefix);
}
function shadeFields(photo,prefix=''){
  return '<h2>Headline readability</h2>'+options(prefix+'scrim','Soft shading',photo.scrim||'none',Object.entries(THUMBNAIL_SHADES))
    +color(prefix+'shadeColor','Shade color',photo.shadeColor||'#000000')+number(prefix+'scrimOpacity','Shading strength',photo.scrimOpacity??.65,0,1,.05)+number(prefix+'shadeSoftness','Shading softness',photo.shadeSoftness??.7,0,1,.05)
    +number(prefix+'dim','Overall darkness',photo.dim??0,0,.9,.05)+number(prefix+'vignette','Dark edge vignette',photo.vignette??0,0,1,.05)+number(prefix+'letterbox','Cinematic bars',photo.letterbox??0,0,.2,.01);
}
function portraitFields(l){
  return '<h2>PNG outline</h2><div class="t-effect-links" role="group" aria-label="PNG outline styles">'+[['white','White'],['dark','Dark'],['gold','Gold'],['none','None']].map(([key,name])=>`<button type="button" data-image-outline="${key}">${name}</button>`).join('')+'</div>'
    +'<div class="t-two">'+number('cutoutOutline','Outline width',l.cutoutOutline??0,0,24)+color('cutoutColor','Outline color',l.cutoutColor||'#ffffff')+'</div>'
    +'<p class="t-help">Follows the visible edges of a transparent PNG. Set the width to 0 to remove the outline.</p>'
    +'<h2>Portrait & cutout</h2>'+options('imageMask','Photo mask',l.imageMask||'none',Object.entries(THUMBNAIL_IMAGE_MASKS))
    +number('imageGlow','Outer glow',l.imageGlow??0,0,60)+color('glowColor','Glow color',l.glowColor||'#ffc23b')+number('fadeBottom','Fade bottom edge',l.fadeBottom??0,0,1,.05)
    +check('imageShadow','Photo shadow',!!l.imageShadow)+(l.imageShadow?color('imageShadowColor','Shadow color',l.imageShadowColor||'#000000')+number('imageShadowBlur','Shadow softness',l.imageShadowBlur??22,0,80)+'<div class="t-two">'+number('imageShadowX','Horizontal offset',l.imageShadowX??0,-60,60)+number('imageShadowY','Vertical offset',l.imageShadowY??10,-60,60)+'</div>':'')
    +'<p class="t-help">Outlines and glows follow transparent PNG edges. A photo mask crops the image; it does not remove its background.</p>'
    +'<h2>Collage photo frame</h2>'+options('photoFrame','Frame style',l.photoFrame||'none',Object.entries(THUMBNAIL_PHOTO_FRAMES))
    +(l.photoFrame&&l.photoFrame!=='none'?color('frameColor','Paper color',l.frameColor||'#e9dfc6')+number('frameWidth','Paper border width',l.frameWidth??14,2,40):'');
}
function textFields(l){
  const options=(key,title,value,choices)=>`<label>${title}<select data-field="${key}">${choices.map(([v,n])=>`<option value="${v}" ${v===value?'selected':''}>${n}</option>`).join('')}</select></label>`;
  return '<button type="button" data-edit-canvas class="t-full">Edit text on canvas</button><p class="t-help">Double-click the text in your design to type directly.</p>'
    +'<div class="t-text-presets" role="group" aria-label="Text styles">'+Object.entries(THUMBNAIL_TEXT_PRESETS).map(([key,p])=>`<button type="button" data-text-preset="${key}"><canvas width="240" height="76" aria-hidden="true"></canvas><span>${esc(p.name)}</span></button>`).join('')+'</div>'
    +`<label>Text<textarea data-field="text" maxlength="500">${esc(l.text)}</textarea></label>`+textColorFields(l)+textEffectFields(l)+'<h2>Typography</h2><label>Find a font / ফন্ট খুঁজুন<input id="tFontSearch" type="search" placeholder="বাংলা, Anek, Atma…"></label>'+fontPickerHtml('tFont','Font / ফন্ট',l.font,{preferredGroup:5,extraFonts:(project.fonts||[]).map(f=>f.name)})
    +number('fontSize','Text size',l.fontSize,8,400)
    +'<div class="t-two">'+options('weight','Weight',String(l.weight),[[400,'Regular'],[600,'Semibold'],[700,'Bold'],[800,'Extra bold']].map(([v,n])=>[String(v),n]))+options('align','Alignment',l.align,[['left','Left'],['center','Center'],['right','Right']])+'</div>'
    +'<div class="t-two">'+options('verticalAlign','Vertical alignment',l.verticalAlign||'middle',[['top','Top'],['middle','Middle'],['bottom','Bottom']])+options('textCase','Letter case',l.textCase||'none',[['none','As typed'],['upper','UPPERCASE'],['lower','lowercase']])+'</div>'
    +'<div class="t-two">'+number('lineHeight','Line spacing',l.lineHeight??1.1,.7,2.5,.05)+number('letterSpacing','Letter spacing',l.letterSpacing??0,-5,30,.25)+'</div>'
    +check('autoFit','Fit text to its frame',l.autoFit!==false)+check('italic','Italic',l.italic)+check('underline','Underline',!!l.underline)
    +'<h2>Emphasize words</h2>'+`<label>Words or phrases<input data-field="highlightText" value="${esc(l.highlightText||'')}" maxlength="150" placeholder="e.g. important | new discovery"></label>`
    +'<div class="t-two">'+options('highlightMode','Emphasis',l.highlightMode||'color',[['color','Text color'],['marker','Background marker']])+color('highlightColor','Accent color',l.highlightColor||'#ffd166')+'</div>'
    +'<p class="t-help">Emphasizes every matching phrase. Separate phrases with |.</p>'
    +'<h2>Text background</h2>'+check('box','Background behind the text',!!l.box)
    +(l.box?color('boxColor','Background color',l.boxColor||'#111111')+'<div class="t-two">'+number('boxOpacity','Opacity',l.boxOpacity??.7,0,1,.05)+number('boxPadding','Padding',l.boxPadding??12,0,60)+'</div>':'')
    +'<h2>Text shadow</h2>'+check('shadow','Text shadow',l.shadow)
    +(l.shadow?color('shadowColor','Shadow color',l.shadowColor||'#000000')+'<div class="t-two">'+number('shadowOpacity','Opacity',l.shadowOpacity??.6,0,1,.05)+number('shadowBlur','Softness',l.shadowBlur??8,0,80)+'</div><div class="t-two">'+number('shadowX','Horizontal offset',l.shadowX??0,-80,80)+number('shadowY','Vertical offset',l.shadowY??2,-80,80)+'</div>':'')
    +'<h2>Place on canvas</h2><div class="t-text-placement" role="group" aria-label="Place text on canvas">'+[['top-left','Top left'],['top-center','Top center'],['top-right','Top right'],['middle-left','Middle left'],['middle-center','Center'],['middle-right','Middle right'],['bottom-left','Bottom left'],['bottom-center','Bottom center'],['bottom-right','Bottom right']].map(([value,title])=>`<button type="button" data-text-place="${value}">${title}</button>`).join('')+'</div>';
}
function renderInspector(){
  const l=current(),box=$('#tInspector'),scroll=box.dataset.layer===(l?.id||'canvas')?box.scrollTop:0;box.dataset.layer=l?.id||'canvas';$('#tInspectorTitle').textContent=l?({text:'Text',image:'Image',element:'Element',texture:'Texture',mapObject:'Map object',mapPath:'Map path',mapRegion:'Map region'}[l.type]||'Shape'):'Design settings';$('#tDeselect').hidden=!l;
  if(!l){
    box.innerHTML='<p class="t-help">Use a real photo or screenshot as the background. Keep the headline short and let the image tell the story.</p>'
      +'<button type="button" data-background-image class="t-full">Choose your photograph</button>'
      +(project.background.source?photoFields(project.background,'background.')
        +'<button type="button" data-remove-background class="t-full">Remove background image</button>'
        :color('background.color','Canvas color',project.background.color)+check('background.gradient','Gradient',project.background.gradient)+(project.background.gradient?color('background.endColor','Second color',project.background.endColor):'')+shadeFields(project.background,'background.'))
      +'<p class="t-help">Projects save automatically on this device. Save project downloads a backup with your uploaded images embedded.</p>';
    box.querySelector('[data-background-image]').onclick=()=>{imageTarget='background';$('#tImageFile').click();};
    const remove=box.querySelector('[data-remove-background]');if(remove)remove.onclick=()=>{checkpoint();project.background.source='';changed();};
  }else{
    let html=`<label>Layer name<input data-field="name" value="${esc(l.name)}" maxlength="100"></label>`;
    if(l.type==='text')html+=textFields(l);
    else if(l.type==='image')html+=`<button type="button" data-replace-image class="t-full">Replace photograph</button><label>Image fit<select data-field="fit"><option value="cover" ${l.fit==='cover'?'selected':''}>Fill frame (crop)</option><option value="contain" ${l.fit==='contain'?'selected':''}>Show whole image</option></select></label>`+portraitFields(l)+photoFields(l);
    else if(l.type==='element'||l.type==='texture')html+=elementFields(l);
    else if(isThumbnailMapLayer(l))html+=color('fill','Map asset color',l.fill==='transparent'?'#e9b44c':l.fill)
      +(l.type==='mapObject'?options('objectView','Object view',l.objectView,Object.entries(OBJECT_VIEWS)):l.type==='mapRegion'?number('fillAlpha','Fill opacity',l.fillAlpha??.8,0,1,.05):'');
    else html+=color('fill','Shape color',l.fill==='transparent'?'#b6f36e':l.fill)+`<label class="t-chk"><input data-no-fill type="checkbox" ${l.fill==='transparent'?'checked':''}>Outline only</label>`;
    if(isThumbnailArrow(l)||l.type==='element'&&THUMBNAIL_ELEMENTS[l.element].group==='arrows')html+=arrowFields(l);
    if(['element','arrow','rect','circle'].includes(l.type)||isThumbnailMapLayer(l))html+=objectEffectFields(l);
    if(!['element','texture','mapObject','mapPath'].includes(l.type))html+='<h2>'+(l.type==='image'?'Frame border':'Outline')+'</h2><div class="t-two">'+color('stroke',l.type==='image'?'Border color':'Outline color',l.stroke)+number('strokeWidth','Width',l.strokeWidth,0,30)+'</div>';
    html+='<h2>Position & size</h2><div class="t-two">'+number('x','Horizontal (%)',l.x,-100,200,.1)+number('y','Vertical (%)',l.y,-100,200,.1)+number('w','Width (%)',l.w,1,300,.1)+number('h','Height (%)',l.h,1,300,.1)+'</div>'
      +(l.type==='text'?'':number('rotation','Rotation',l.rotation,-180,180))+(l.type==='texture'?'':number('opacity','Opacity',l.opacity,0,1,.05))+check('locked','Lock layer on canvas',!!l.locked)
      +'<div class="t-actions"><button type="button" data-layer-action="front">To front</button><button type="button" data-layer-action="back">To back</button><button type="button" data-layer-action="duplicate">Duplicate</button><button type="button" data-layer-action="delete" class="t-danger">Delete</button></div>'
      +'<p class="t-help">Hold Shift while resizing to keep proportions. Use To back to put a brush mark behind your text.</p>';
    box.innerHTML=html;
    const variation=box.querySelector('[data-element-variation]');if(variation)variation.onclick=()=>{checkpoint();l.seed=(l.seed+7919)%1000000000;changed();};
    box.querySelector('[data-arrow-enable]')?.addEventListener('click',()=>{checkpoint();Object.assign(l,thumbnailArrowDefaults(l.element||'straight'));changed();});
    box.querySelectorAll('[data-arrow-look]').forEach(button=>button.onclick=()=>{checkpoint();l.arrowStyle=button.dataset.arrowLook;changed();});
    box.querySelector('[data-arrow-add-point]')?.addEventListener('click',()=>{
      if(l.arrowPoints.length>=32)return;checkpoint();const points=l.arrowPoints.map(p=>({...p}));let index=0,best=-1;for(let i=0;i<points.length-1;i++){const d=Math.hypot((points[i+1].x-points[i].x)*l.w,(points[i+1].y-points[i].y)*l.h);if(d>best){best=d;index=i;}}points.splice(index+1,0,{x:(points[index].x+points[index+1].x)/2,y:(points[index].y+points[index+1].y)/2-(points.length===2?18:0)});Object.assign(l,fitThumbnailArrow(project,l,points));l.arrowCurve='smooth';arrowPointIndex=index+1;changed();
    });
    box.querySelector('[data-arrow-remove-point]')?.addEventListener('click',()=>{if(l.arrowPoints.length<=(l.type==='mapPath'&&['zone','noFly'].includes(l.mapShape)?3:2))return;checkpoint();const points=l.arrowPoints.map(p=>({...p})),index=arrowPointIndex!==null&&arrowPointIndex<points.length?arrowPointIndex:Math.floor(points.length/2);points.splice(index,1);Object.assign(l,fitThumbnailArrow(project,l,points));arrowPointIndex=null;changed();});
    box.querySelector('[data-arrow-straight]')?.addEventListener('click',()=>{checkpoint();l.arrowPoints=thumbnailArrowDefaults('straight').arrowPoints;l.arrowCurve='straight';arrowPointIndex=null;changed();});
    box.querySelector('[data-arrow-round]')?.addEventListener('click',()=>{
      checkpoint();l.arrowCurve='circular';const points=l.arrowPoints.map(p=>({...p}));
      if(points.length===2){const b=thumbnailLayerBox(project,l),a=points[0],z=points[1],dx=(z.x-a.x)/100*b.w,dy=(z.y-a.y)/100*b.h;points.splice(1,0,{x:(a.x+z.x)/2+dy/b.w*50,y:(a.y+z.y)/2-dx/b.h*50});arrowPointIndex=1;}
      Object.assign(l,fitThumbnailArrow(project,l,points));changed();
    });
    box.querySelectorAll('[data-object-look]').forEach(button=>button.onclick=()=>{checkpoint();if(button.dataset.objectLook==='glow'){l.objectGlow=24;l.objectGlowColor=l.fill&&l.fill!=='transparent'?l.fill:'#ffd166';}else if(button.dataset.objectLook==='shadow'){Object.assign(l,{objectShadow:true,objectShadowBlur:18,objectShadowX:6,objectShadowY:8});}else Object.assign(l,{objectGlow:0,objectShadow:false,objectBlur:0});changed();});
    if(l.type==='text'){
      bindFontPicker('tFont',font=>{checkpoint();l.font=font;loadFont(font).then(draw);changed();});
      box.querySelector('#tFontSearch').oninput=e=>{const term=e.target.value.trim().toLowerCase();box.querySelectorAll('#tFont optgroup').forEach(group=>{for(const option of group.children)option.hidden=term&&!`${group.label} ${option.textContent}`.toLowerCase().includes(term);group.hidden=[...group.children].every(option=>option.hidden);});};
      box.querySelector('[data-edit-canvas]').onclick=()=>startTextEditing(l);
      box.querySelectorAll('[data-text-effect]').forEach(button=>button.onclick=()=>{checkpoint();Object.assign(l,THUMBNAIL_TEXT_EFFECT_PRESETS[button.dataset.textEffect].style);changed();});
      box.querySelectorAll('[data-open-text-section]').forEach(button=>button.onclick=()=>{
        const section=[...box.querySelectorAll('.t-inspector-section')].find(section=>section.querySelector('summary')?.textContent===button.dataset.openTextSection);if(section){section.open=true;section.scrollIntoView({block:'nearest',behavior:'instant'});section.querySelector('input,select')?.focus({preventScroll:true});}
      });
      box.querySelectorAll('[data-text-rotate]').forEach(button=>button.onclick=()=>{checkpoint();const angle=Number(button.dataset.textRotate);l.rotation=angle?clamp(l.rotation+angle,-180,180):0;changed();});
      box.querySelectorAll('[data-text-shear]').forEach(button=>button.onclick=()=>{checkpoint();Object.assign(l,THUMBNAIL_TEXT_SHEAR_PRESETS[button.dataset.textShear].style);changed();});
      box.querySelectorAll('[data-text-preset]').forEach(button=>{paintTextPreset(button,button.dataset.textPreset);button.onclick=()=>{checkpoint();const {rotation,...effects}=THUMBNAIL_TEXT_EFFECT_PRESETS.reset.style;Object.assign(l,effects,THUMBNAIL_TEXT_PRESETS[button.dataset.textPreset].style);loadFont(l.font).then(draw);changed();};});
      box.querySelectorAll('[data-text-place]').forEach(button=>button.onclick=()=>{
        checkpoint();const [vertical,horizontal]=button.dataset.textPlace.split('-'),angle=l.rotation*Math.PI/180,b=thumbnailLayerBox(project,l);
        const width=(Math.abs(Math.cos(angle))*b.w+Math.abs(Math.sin(angle))*b.h)/project.width*100,height=(Math.abs(Math.sin(angle))*b.w+Math.abs(Math.cos(angle))*b.h)/project.height*100;
        l.x=width>92?50:horizontal==='left'?4+width/2:horizontal==='right'?96-width/2:50;
        l.y=height>92?50:vertical==='top'?4+height/2:vertical==='bottom'?96-height/2:50;changed();
      });
    }
    const replace=box.querySelector('[data-replace-image]');if(replace)replace.onclick=()=>{imageTarget=l.id;$('#tImageFile').click();};
    box.querySelectorAll('[data-image-outline]').forEach(button=>button.onclick=()=>{checkpoint();const style=button.dataset.imageOutline;if(style==='none')l.cutoutOutline=0;else{l.cutoutOutline=l.cutoutOutline||6;l.cutoutColor={white:'#ffffff',dark:'#15151e',gold:'#ffd166'}[style];}changed();});
    const noFill=box.querySelector('[data-no-fill]');if(noFill)noFill.onchange=()=>{checkpoint();l.fill=noFill.checked?'transparent':'#b6f36e';changed();};
    box.querySelectorAll('[data-layer-action]').forEach(button=>button.onclick=()=>layerAction(button.dataset.layerAction));
  }
  box.querySelectorAll('[data-photo-look]').forEach(button=>button.onclick=()=>{const photo=button.dataset.photoTarget==='background'?project.background:l;if(!photo)return;checkpoint();Object.assign(photo,THUMBNAIL_PHOTO_LOOKS[button.dataset.photoLook].style);changed();});
  box.querySelectorAll('[data-field]').forEach(input=>{
    let editing=false;
    const update=commit=>{
      const key=input.dataset.field,background=key.startsWith('background.'),object=background?project.background:l,field=background?key.split('.')[1]:key;
      if(!object)return;
      if(!editing){checkpoint();editing=true;}
      let value=input.type==='checkbox'?input.checked:['number','range'].includes(input.type)?clamp(Number(input.value)||0,Number(input.min),Number(input.max)):input.value;
      const displayValue=value;if(input.dataset.valueScale)value*=Number(input.dataset.valueScale);
      if(field==='weight')value=Number(value);
      if(field==='textWearSeed')value=Math.round(value);
      if(field==='element'){
        if(object.name===THUMBNAIL_ELEMENTS[object.element]?.name)object.name=THUMBNAIL_ELEMENTS[value].name;
        if(THUMBNAIL_ELEMENTS[value]?.group==='arrows')Object.assign(object,thumbnailArrowDefaults(value));
      }
      object[field]=value;
      if(field==='mapShape'&&['zone','noFly'].includes(value)&&object.arrowPoints.length<3)object.arrowPoints.splice(1,0,{x:50,y:15});
      if(object.type==='text'&&field==='color'){object.textFill='solid';const fill=box.querySelector('[data-field="textFill"]');if(fill)fill.value='solid';}
      if(field==='arrowCurve'&&object.arrowPoints)Object.assign(object,fitThumbnailArrow(project,object,object.arrowPoints));
      if(input.type==='range'){const output=input.closest('label')?.querySelector('output');if(output)output.value=displayValue+(input.dataset.unit||'');const proxy=box.querySelector(`[data-proxy-field="${key}"]`);if(proxy)proxy.value=displayValue;}
      if(commit){editing=false;changed();}else{draw();renderLayers();updateHistory();revision++;$('#tSaveState').textContent='Saving…';clearTimeout(saveTimer);saveTimer=setTimeout(persist,300);}
    };
    if(['text','color','range','textarea'].includes(input.type)||input.tagName==='TEXTAREA')input.oninput=()=>update(false);
    input.onchange=()=>update(true);
  });
  box.querySelectorAll('[data-proxy-field]').forEach(input=>{const send=type=>{if(!input.value||!input.checkValidity())return;const range=box.querySelector(`[data-field="${input.dataset.proxyField}"]`);range.value=input.value;range.dispatchEvent(new Event(type,{bubbles:true}));};input.oninput=()=>send('input');input.onchange=()=>send('change');});
  groupInspectorSections(box);box.scrollTop=scroll;
}
function groupInspectorSections(box){
  let body=null;
  for(const child of [...box.children]){
    if(child.tagName==='H2'){
      const title=child.textContent,key=(current()?.type||'canvas')+':'+title,section=document.createElement('details'),summary=document.createElement('summary');
      section.className='t-inspector-section';section.open=inspectorSections.get(key)??['Text fill','PNG outline','Text effects','Typography','Arrow path','Map path','Portrait & cutout','Photo looks','Photo crop','Headline readability'].includes(title);summary.textContent=title;
      body=document.createElement('div');body.className='t-inspector-section-body';section.append(summary,body);child.replaceWith(section);
      section.ontoggle=()=>{if(section.isConnected)inspectorSections.set(key,section.open);};
    }else if(child.classList.contains('t-actions'))body=null;
    else if(body)body.append(child);
  }
}
function layerAction(action){
  const l=current();if(!l)return;
  if(action==='duplicate'&&project.layers.length>=60){toast('A thumbnail supports up to 60 layers.');return;}
  checkpoint();const index=project.layers.indexOf(l);
  if(action==='delete'){project.layers.splice(index,1);selected=null;}
  else if(action==='duplicate'){const copy={...copyThumbnailLayer(l),id:crypto.randomUUID(),name:(l.name+' copy').slice(0,100),x:l.type==='texture'?l.x:clamp(l.x+3,-100,200),y:l.type==='texture'?l.y:clamp(l.y+3,-100,200)};project.layers.splice(index+1,0,copy);selected=copy.id;}
  else{project.layers.splice(index,1);action==='front'?project.layers.push(l):project.layers.unshift(l);}
  changed();
}
function addLayer(type,extra={}){if(project.layers.length>=60){toast('A thumbnail supports up to 60 layers.');return;}if(arrowDrawing)stopArrowTool();checkpoint();const l=thumbnailLayer(type,extra);project.layers.push(l);selected=l.id;setPanelVisibility('properties',true);changed();}
function addMapLayers(entries){if(!entries.length)return;if(project.layers.length+entries.length>60){toast('There is room for '+(60-project.layers.length)+' more layers. Add map assets individually.');return;}stopArrowTool();checkpoint();const layers=entries.map(({type,extra})=>thumbnailLayer(type,extra));project.layers.push(...layers);selected=layers.at(-1).id;setPanelVisibility('properties',true);changed();prepareThumbnailImages(project).then(draw).catch(()=>toast('An imported map image could not load.'));toast('Added '+layers.length+' map assets.');}
function applyTemplate(id){
  stopArrowTool();checkpoint();const next=newThumbnailProject(id,project.language||'en');next.width=project.width;next.height=project.height;next.name=project.name;next.fonts=(project.fonts||[]).map(f=>({...f}));
  if(project.background.source.startsWith('data:')){
    next.background={...next.background,source:project.background.source,dim:project.background.dim};
    const photo=next.layers.find(l=>l.type==='image');if(photo)photo.source=project.background.source;
  }
  project=next;generation++;selected=null;changed();prepareThumbnailImages(project).then(draw).catch(()=>toast('A sample photo could not load. Choose your own photograph.'));loadFonts(project.layers.filter(l=>l.type==='text').map(l=>l.font)).then(draw);toast('Photo layout applied. Replace the sample with your own photograph.');
}
function undo(redo=false){if(editing)finishTextEditing(true);stopArrowTool();const from=redo?future:history,to=redo?history:future;if(!from.length)return;to.push(copyThumbnailProject(project));project=from.pop();generation++;selected=null;syncProject();changed();prepareThumbnailImages(project).then(draw).catch(()=>toast('An image could not be restored.'));}
function syncProject(){
  $('#tName').value=project.name;$('#tTextLanguage').value=project.language||'en';renderFontLibrary();const format=`${project.width},${project.height}`;
  if(![...$('#tFormat').options].some(o=>o.value===format))$('#tFormat').add(new Option(`Custom · ${project.width} × ${project.height}`,format));
  $('#tFormat').value=format;document.title=project.name+' — Thumbnail Studio';
}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
const filename=()=>project.name.replace(/[^a-z\d _-]/gi,'').trim()||'thumbnail';
function saveProject(){if(editing)finishTextEditing(true);if(arrowPath?.points.length>=2)finishArrowPath();validateThumbnailProject(project);download(new Blob([JSON.stringify(project,null,2)],{type:'application/json'}),filename()+'.framethumb.json');toast('Project backup downloaded.');}
async function exportImage(){
  if(editing)finishTextEditing(true);
  if(arrowPath?.points.length>=2)finishArrowPath();
  const button=$('#tExport');button.disabled=true;button.textContent='Exporting…';
  try{
    const snapshot=copyThumbnailProject(project);validateThumbnailProject(snapshot);
    await prepareThumbnailImages(snapshot);await prepareThumbnailFonts(snapshot);await loadFonts(snapshot.layers.filter(l=>l.type==='text').map(l=>l.font));
    const output=document.createElement('canvas');output.width=snapshot.width;output.height=snapshot.height;drawThumbnail(output.getContext('2d'),snapshot);
    const type=$('#tExportType').value,blob=await new Promise(resolve=>output.toBlob(resolve,type,.94));if(!blob)throw Error('Image export failed.');
    download(blob,(snapshot.name.replace(/[^a-z\d _-]/gi,'').trim()||'thumbnail')+(type==='image/jpeg'?'.jpg':'.png'));toast(`Exported ${snapshot.width} × ${snapshot.height} ${type==='image/jpeg'?'JPEG':'PNG'}.`);
  }catch(error){toast(error.message);}finally{button.disabled=false;button.textContent='Export image';}
}
const point=e=>{const r=overlay.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*project.width,y:(e.clientY-r.top)/r.height*project.height};};
function resizeCorner(l,p){
  if(!l?.visible||l.locked)return null;
  const b=thumbnailLayerBox(project,l),a=l.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a),tolerance=10*project.width/Math.max(1,overlay.clientWidth);
  for(const sx of [-1,1])for(const sy of [-1,1]){
    const x=sx*b.w/2,y=sy*b.h/2,q={x:b.x+x*c-y*s,y:b.y+x*s+y*c};
    if(Math.hypot(p.x-q.x,p.y-q.y)<tolerance)return{sx,sy,anchor:{x:b.x-x*c+y*s,y:b.y-x*s-y*c}};
  }
  return null;
}
function rotationHandle(l,p){
  if(!l||!l.visible||l.locked)return false;
  const b=thumbnailLayerBox(project,l),u=project.width/Math.max(1,overlay.clientWidth),angle=l.rotation*Math.PI/180,y=-b.h/2-24*u;
  return Math.hypot(p.x-b.x+y*Math.sin(angle),p.y-b.y-y*Math.cos(angle))<=10*u;
}
function arrowPointHit(l,p){
  if(!l?.visible||l.locked||!l.arrowPoints)return null;
  const b=thumbnailLayerBox(project,l),a=l.rotation*Math.PI/180,u=project.width/Math.max(1,overlay.clientWidth),points=thumbnailArrowLocalPoints(l,b);
  const index=points.findIndex(q=>Math.hypot(p.x-b.x-q.x*Math.cos(a)+q.y*Math.sin(a),p.y-b.y-q.x*Math.sin(a)-q.y*Math.cos(a))<10*u);return index<0?null:index;
}
function arrowPointAt(l,p){const b=thumbnailLayerBox(project,l),a=-l.rotation*Math.PI/180,dx=clamp(p.x,-project.width,project.width*2)-b.x,dy=clamp(p.y,-project.height,project.height*2)-b.y;return{x:50+(dx*Math.cos(a)-dy*Math.sin(a))/b.w*100*(l.flipX?-1:1),y:50+(dx*Math.sin(a)+dy*Math.cos(a))/b.h*100*(l.flipY?-1:1)};}
function updateArrowPathBar(){
  $('#tArrowPathBar').hidden=!arrowDrawing;const count=arrowPath?.points.length||0;$('#tArrowPathCount').textContent=count?`${count} points · Click the next point`:'Click to draw a path · or drag freehand';$('#tFinishArrowPath').disabled=count<2;$('#tUndoArrowPath').disabled=!count;updateHistory();
}
function stopArrowTool(){arrowDrawing=false;arrowPath=null;$('#tDrawArrow').setAttribute('aria-pressed','false');overlay.style.cursor='';updateArrowPathBar();}
function drawArrowPathOverlay(){
  if(!arrowDrawing||!arrowPath?.points.length)return;
  const u=project.width/Math.max(1,overlay.clientWidth),points=arrowPath.points.map(p=>({...p})),hover=arrowPath.hover;
  if(hover&&points.length<32&&Math.hypot(hover.x-points.at(-1).x,hover.y-points.at(-1).y)>3*u)points.push(hover);
  oc.save();if(points.length>=2){oc.save();oc.translate(project.width/2,project.height/2);oc.globalAlpha=.85;drawThumbnailArrow(oc,{...thumbnailArrowDefaults('straight'),fill:'#ffd166',arrowCurve:arrowPath.curve,arrowPoints:points.map(p=>({x:p.x/project.width*100,y:p.y/project.height*100}))},{w:project.width,h:project.height},project.width/1280);oc.restore();}
  oc.lineWidth=1.5*u;oc.strokeStyle='#75d5f0';arrowPath.points.forEach((p,i)=>{oc.beginPath();oc.arc(p.x,p.y,5*u,0,Math.PI*2);oc.fillStyle=i===0?'#ffe28a':'#19251b';oc.fill();oc.stroke();});oc.restore();
}
function addArrowPathPoint(p,shift=false){
  if(!arrowPath)arrowPath={points:[],undone:[],hover:null,curve:$('#tArrowPathCurve').value};
  const node={x:clamp(p.x,0,project.width),y:clamp(p.y,0,project.height)},previous=arrowPath.points.at(-1),u=project.width/Math.max(1,overlay.clientWidth);
  if(shift&&previous){if(Math.abs(node.x-previous.x)>Math.abs(node.y-previous.y))node.y=previous.y;else node.x=previous.x;}
  if(previous&&Math.hypot(node.x-previous.x,node.y-previous.y)<3*u)return;
  if(arrowPath.points.length>=32){toast('Finish this arrow, or undo a point before adding another.');return;}
  arrowPath.points.push(node);arrowPath.undone=[];arrowPath.hover=null;updateArrowPathBar();drawOverlay();
}
function undoArrowPathPoint(redo=false){
  if(!arrowPath)return;
  const from=redo?arrowPath.undone:arrowPath.points,to=redo?arrowPath.points:arrowPath.undone;if(from.length)to.push(from.pop());arrowPath.hover=null;updateArrowPathBar();drawOverlay();
}
function finishArrowPath(){
  if(!arrowPath||arrowPath.points.length<2){toast('Place at least two points to finish the arrow.');return;}
  if(project.layers.length>=60){toast('A thumbnail supports up to 60 layers.');return;}
  const reference={...thumbnailArrowDefaults('straight'),x:50,y:50,w:100,h:100,rotation:0},extra={...reference,...fitThumbnailArrow(project,reference,arrowPath.points.map(p=>({x:p.x/project.width*100,y:p.y/project.height*100}))),name:'Path arrow',fill:'#ffd166',arrowCurve:arrowPath.curve};
  stopArrowTool();addLayer('arrow',extra);
}
overlay.onpointerdown=e=>{
  if(e.button!==0)return;
  const p=point(e);
  if(arrowDrawing){if(project.layers.length>=60){toast('A thumbnail supports up to 60 layers.');return;}e.preventDefault();overlay.focus({preventScroll:true});if(arrowPath?.points.length){addArrowPathPoint(p,e.shiftKey);return;}drag={kind:'draw-arrow',pointer:e.pointerId,start:p,samples:[p],changed:false,before:copyThumbnailProject(project),history:[...history],future:[...future]};overlay.setPointerCapture(e.pointerId);return;}
  const node=arrowPointHit(current(),p),rotate=node===null&&rotationHandle(current(),p),corner=node!==null||rotate?null:resizeCorner(current(),p),l=node!==null||rotate||corner?current():hitThumbnailLayer(project,p.x,p.y);
  select(l?.id||null);if(!l)return;
  if(node!==null){arrowPointIndex=node;renderInspector();drawOverlay();}
  e.preventDefault();overlay.focus({preventScroll:true});drag={id:l.id,pointer:e.pointerId,start:p,original:copyThumbnailLayer(l),arrowPoint:node,corner,rotate,changed:false};overlay.setPointerCapture(e.pointerId);
};
overlay.onpointermove=e=>{
  const p=point(e);
  if(!drag){if(arrowDrawing&&arrowPath){arrowPath.hover={x:clamp(p.x,0,project.width),y:clamp(p.y,0,project.height)};drawOverlay();}overlay.style.cursor=arrowDrawing||arrowPointHit(current(),p)!==null?'crosshair':rotationHandle(current(),p)?'grab':resizeCorner(current(),p)?'nwse-resize':hitThumbnailLayer(project,p.x,p.y)?'grab':'default';return;}
  if(e.pointerId!==drag.pointer)return;
  const dx=p.x-drag.start.x,dy=p.y-drag.start.y;if(!drag.changed&&Math.hypot(dx,dy)<3*project.width/Math.max(1,overlay.clientWidth))return;
  if(!drag.changed){checkpoint();drag.changed=true;if(drag.kind==='draw-arrow'){const l=thumbnailLayer('arrow',{name:'Drawn arrow',x:50,y:50,w:100,h:100,fill:'#ffd166'});project.layers.push(l);selected=l.id;drag.id=l.id;}}
  const l=current(),o=drag.original;if(!l)return;
  if(drag.kind==='draw-arrow'){
    if(drag.samples.length===1||Math.hypot(p.x-drag.samples.at(-1).x,p.y-drag.samples.at(-1).y)>3*project.width/Math.max(1,overlay.clientWidth))drag.samples.push({x:clamp(p.x,0,project.width),y:clamp(p.y,0,project.height)});
    if(drag.samples.length>256)drag.samples=drag.samples.filter((_,i)=>i%2===0||i===drag.samples.length-1);
    const samples=e.shiftKey?[drag.samples[0],p]:simplifyThumbnailArrow(drag.samples,3*project.width/Math.max(1,overlay.clientWidth));
    Object.assign(l,fitThumbnailArrow(project,{...l,x:50,y:50,w:100,h:100,rotation:0},samples.map(q=>({x:q.x/project.width*100,y:q.y/project.height*100}))));
  }else if(drag.arrowPoint!==null){
    const points=o.arrowPoints.map(q=>({...q})),node=arrowPointAt(o,p);if(e.shiftKey){const previous=points[drag.arrowPoint];if(Math.abs(node.x-previous.x)>Math.abs(node.y-previous.y))node.y=previous.y;else node.x=previous.x;}points[drag.arrowPoint]=node;Object.assign(l,fitThumbnailArrow(project,o,points));
  }else if(drag.rotate){
    const b=thumbnailLayerBox(project,o),start=Math.atan2(drag.start.y-b.y,drag.start.x-b.x),end=Math.atan2(p.y-b.y,p.x-b.x),angle=o.rotation+(end-start)*180/Math.PI;
    l.rotation=((angle+540)%360)-180;if(e.shiftKey)l.rotation=Math.round(l.rotation/15)*15;
  }else if(drag.corner){
    const {sx,sy,anchor}=drag.corner,a=o.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a),X=p.x-anchor.x,Y=p.y-anchor.y;
    let w=clamp(sx*(X*c+Y*s),project.width*.01,project.width*3),h=clamp(sy*(-X*s+Y*c),project.height*.01,project.height*3);
    if(e.shiftKey){const ratio=o.w*project.width/(o.h*project.height);h=w/ratio;h=clamp(h,project.height*.01,project.height*3);w=h*ratio;}
    l.w=clamp(w/project.width*100,1,300);l.h=clamp(h/project.height*100,1,300);l.x=clamp((anchor.x+sx*w/2*c-sy*h/2*s)/project.width*100,-100,200);l.y=clamp((anchor.y+sx*w/2*s+sy*h/2*c)/project.height*100,-100,200);
    if(l.type==='text')l.fontSize=clamp(o.fontSize*Math.min(l.w/o.w,l.h/o.h),8,400);
  }else{
    l.x=clamp(o.x+dx/project.width*100,-100,200);l.y=clamp(o.y+dy/project.height*100,-100,200);
    const tolerance=8*project.width/Math.max(1,overlay.clientWidth);drag.guideX=Math.abs(l.x-50)*project.width/100<tolerance;drag.guideY=Math.abs(l.y-50)*project.height/100<tolerance;
    if(drag.guideX)l.x=50;if(drag.guideY)l.y=50;
  }
  draw();
};
const finishDrag=e=>{if(!drag||e.pointerId!==drag.pointer)return;const draft=drag,moved=drag.changed,drawing=drag.kind==='draw-arrow';drag=null;if(overlay.hasPointerCapture(e.pointerId))overlay.releasePointerCapture(e.pointerId);if(drawing&&!moved&&e.type!=='pointercancel'){addArrowPathPoint(draft.start,e.shiftKey);return;}if(drawing)stopArrowTool();if(moved)changed();else drawOverlay();};
overlay.onpointerup=finishDrag;overlay.onpointercancel=finishDrag;

$('#tUndo').onclick=()=>arrowDrawing?undoArrowPathPoint():undo();$('#tRedo').onclick=()=>arrowDrawing?undoArrowPathPoint(true):undo(true);$('#tDeselect').onclick=()=>select(null);
$('#tName').onchange=e=>{checkpoint();project.name=e.target.value.trim().slice(0,100)||'Untitled thumbnail';syncProject();changed({inspector:false});};
$('#tFormat').innerHTML=THUMBNAIL_FORMATS.map(([value,title])=>`<option value="${value}">${title}</option>`).join('');
$('#tFormat').onchange=e=>{stopArrowTool();checkpoint();[project.width,project.height]=e.target.value.split(',').map(Number);changed();};
const addText=preset=>{if(project.language==='bn')preset={headline:'bnGold',subtitle:'bnSubtitle',caption:'bnCaption'}[preset]||preset;const p=THUMBNAIL_TEXT_PRESETS[preset];addLayer('text',{...p.style,text:p.sample,name:p.name,w:76,h:preset==='caption'||preset==='bnCaption'?16:preset==='subtitle'||preset==='bnSubtitle'?20:34});loadFont(p.style.font).then(draw);};
$('#tAddText').textContent='Headline';$('#tAddText').onclick=()=>addText('headline');
$('#tAddSubtitle').onclick=()=>addText('subtitle');$('#tAddCaption').onclick=()=>addText('caption');
$('#tTextLanguage').onchange=e=>{checkpoint();project.language=e.target.value;changed();toast(project.language==='bn'?'নতুন লেখা ও লেআউটে বাংলা ব্যবহার হবে।':'New text and layouts will use English.');};
$('#tBanglaStyles').innerHTML=Object.entries(THUMBNAIL_TEXT_PRESETS).filter(([,p])=>p.lang==='bn').map(([key,p])=>`<button type="button" data-add-bangla-style="${key}"><canvas width="320" height="100" aria-hidden="true"></canvas><span>${esc(p.name)}</span></button>`).join('');
$$('[data-add-bangla-style]').forEach(button=>{
  paintTextPreset(button,button.dataset.addBanglaStyle);button.onclick=()=>{addText(button.dataset.addBanglaStyle);};
});
function renderFontLibrary(){
  const fill=(selector,fonts)=>{$(selector).innerHTML=fonts.map(name=>`<button type="button" data-use-font="${esc(name)}"><strong style="font-family:${esc(fontStack(name))}" lang="bn">বাংলার গল্প</strong><span>${esc(name)}</span></button>`).join('');};
  fill('#tBanglaFonts',Object.keys(BUNDLED_BANGLA_FONTS));fill('#tUploadedFonts',(project.fonts||[]).map(f=>f.name));
  $$('[data-use-font]').forEach(button=>button.onclick=()=>{const l=current(),font=button.dataset.useFont;if(l?.type==='text'){checkpoint();l.font=font;changed();}else addLayer('text',{...THUMBNAIL_TEXT_PRESETS.bnGold.style,font,text:'আপনার শিরোনাম',name:font,w:80,h:34});loadFont(font).then(draw);});
}
$('.t-font-library').ontoggle=e=>{if(e.target.open)loadFonts(Object.keys(BUNDLED_BANGLA_FONTS)).then(draw);};
$('#tUploadFont').onclick=()=>$('#tFontFile').click();
$('#tFontFile').onchange=async e=>{const file=e.target.files?.[0],version=generation;e.target.value='';if(!file)return;try{const {font,fonts}=await importThumbnailFont(file,project);if(version!==generation)return;checkpoint();project.fonts=fonts;if(current()?.type==='text')current().font=font.name;renderFontLibrary();changed();toast('Font added and saved in this project.');}catch(error){toast(error.message);}};
$('#tTextStyles').innerHTML=Object.entries(THUMBNAIL_TEXT_PRESETS).filter(([key,p])=>!p.lang&&!['headline','subtitle','caption'].includes(key)).map(([key,p])=>`<button type="button" data-add-text-style="${key}"><canvas width="320" height="100" aria-hidden="true"></canvas><span>${esc(p.name)}</span></button>`).join('');
$$('[data-add-text-style]').forEach(button=>{paintTextPreset(button,button.dataset.addTextStyle);button.onclick=()=>addText(button.dataset.addTextStyle);});
$('#tTextStyles').insertAdjacentHTML('afterend','<h2>Creative text</h2><div class="t-effect-presets">'+['arc','wave','sunset','depth','chrome'].map(key=>`<button type="button" data-add-text-effect="${key}"><span class="t-effect-sample t-effect-sample-${key}" aria-hidden="true">Aa</span>${THUMBNAIL_TEXT_EFFECT_PRESETS[key].name}</button>`).join('')+'</div>');
$$('[data-add-text-effect]').forEach(button=>button.onclick=()=>{
  const preset=THUMBNAIL_TEXT_EFFECT_PRESETS[button.dataset.addTextEffect];addLayer('text',{...THUMBNAIL_TEXT_PRESETS.headline.style,...preset.style,text:'Your headline',name:preset.name,w:68,h:32,align:'center'});
});
$('#tAddRect').onclick=()=>addLayer('rect',{w:48,h:30});$('#tAddCircle').onclick=()=>addLayer('circle',{w:30,h:53.33,fill:'transparent',stroke:'#ffd166',strokeWidth:10});$('#tAddArrow').onclick=()=>addLayer('arrow',{w:32,h:14,fill:'#ffd166'});
$('#tDrawArrow').onclick=()=>{if(editing)finishTextEditing(true);if(arrowDrawing){stopArrowTool();drawOverlay();return;}arrowDrawing=true;arrowPath=null;viewport?.setTool('select');$('#tDrawArrow').setAttribute('aria-pressed','true');overlay.style.cursor='crosshair';select(null);updateArrowPathBar();toast('Click points along your path. Enter or double-click finishes. You can also drag freehand.');};
$('#tArrowPathCurve').innerHTML=Object.entries(THUMBNAIL_ARROW_CURVES).map(([key,name])=>`<option value="${key}" ${key==='circular'?'selected':''}>${name}</option>`).join('');
$('#tArrowPathCurve').onchange=e=>{if(arrowPath)arrowPath.curve=e.target.value;drawOverlay();};
$('#tFinishArrowPath').onclick=()=>finishArrowPath();$('#tUndoArrowPath').onclick=()=>undoArrowPathPoint();$('#tCancelArrowPath').onclick=()=>{stopArrowTool();drawOverlay();};
$('#tAddImage').onclick=()=>{imageTarget='layer';$('#tImageFile').click();};
$('#tAddPortrait').onclick=()=>{imageTarget='portrait';$('#tImageFile').click();};
$('#tPhotoStart').onclick=()=>{imageTarget='background';$('#tImageFile').click();};
$('#tElementCategory').innerHTML='<option value="">All elements</option>'+Object.entries(THUMBNAIL_ELEMENT_GROUPS).filter(([key])=>!['textures','objects'].includes(key)).map(([key,name])=>`<option value="${key}">${name}</option>`).join('');
function renderElementLibrary(texture=false){
  const search=$(texture?'#tTextureSearch':'#tElementSearch').value.trim().toLowerCase(),category=texture?'textures':$('#tElementCategory').value,grid=$(texture?'#tTextures':'#tElements');
  const entries=Object.entries(THUMBNAIL_ELEMENTS).filter(([key,s])=>s.group!=='objects'&&(s.group==='textures')===texture&&(!category||category===s.group)&&(!search||`${key} ${s.name} ${THUMBNAIL_ELEMENT_GROUPS[s.group]}`.toLowerCase().includes(search)));
  grid.innerHTML=entries.length?entries.map(([key,s])=>`<button type="button" data-add-element="${key}" title="Add ${s.name}"><canvas width="160" height="${texture?120:90}" aria-hidden="true"></canvas><span>${s.name}</span></button>`).join(''):`<p class="t-help">No matching ${texture?'textures':'elements'}. Try another search.</p>`;
  grid.querySelectorAll('[data-add-element]').forEach(button=>{
    const key=button.dataset.addElement,spec=THUMBNAIL_ELEMENTS[key],c=button.querySelector('canvas'),context=c.getContext('2d'),l=thumbnailLayer(spec.group==='textures'?'texture':'element',thumbnailElementDefaults(key));
    const gradient=context.createLinearGradient(0,0,160,c.height);gradient.addColorStop(0,spec.group==='shades'?'#d5bd99':texture?'#686b69':'#30343a');gradient.addColorStop(1,spec.group==='shades'?'#8a9ca4':texture?'#303435':'#25282d');context.fillStyle=gradient;context.fillRect(0,0,160,c.height);context.translate(80,c.height/2);
    if(l.type==='texture'){context.globalAlpha=.65;drawThumbnailTexture(context,{...l,blendMode:'overlay'}, {w:160,h:c.height},1);}
    else{
      const k=Math.min(138/(spec.w*1.6),68/(spec.h*.9));context.globalAlpha=l.opacity;drawThumbnailElement(context,l,{w:spec.w*1.6*k,h:spec.h*.9*k},spec.w*1.6*k/(spec.w/100*1280));
    }
    button.onclick=()=>addLayer(l.type,thumbnailElementDefaults(key));
  });
}
$('#tElementSearch').oninput=()=>renderElementLibrary();$('#tElementCategory').onchange=()=>renderElementLibrary();$('#tTextureSearch').oninput=()=>renderElementLibrary(true);
const mapLibrary=installThumbnailMapLibrary({getProject:()=>project,addLayer:(type,extra)=>{addLayer(type,extra);if(type==='image')prepareThumbnailImages(project).then(draw).catch(()=>toast('The map image could not load.'));},addLayers:addMapLayers,toast});
function setPanelVisibility(name,visible){
  $('.t-workspace').classList.toggle(name+'-collapsed',!visible);
  const button=$(name==='library'?'#tToggleLibrary':'#tToggleProperties'),label=(visible?(name==='library'?'Collapse':'Hide'):(name==='library'?'Expand':'Show'))+' '+(name==='library'?'library':'properties');
  button.setAttribute('aria-expanded',String(visible));button.setAttribute('aria-label',label);button.title=label;
}
function openLibrary(tab,focus=false){
  libraryScroll.set(libraryTab,$('.t-library-body').scrollTop);libraryTab=tab;setPanelVisibility('library',true);
  $$('[data-library-tab]').forEach(button=>{const active=button.dataset.libraryTab===tab;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;if(active&&focus)button.focus({preventScroll:true});});
  $$('[data-library-panel]').forEach(panel=>panel.hidden=panel.dataset.libraryPanel!==tab);
  $('.t-library-body').scrollTop=libraryScroll.get(tab)||0;
  if(tab==='elements'||tab==='textures')renderElementLibrary(tab==='textures');
  if(tab==='maps')mapLibrary.open();
}
const tabIcons={design:'scene',text:'text',photos:'snapshot',maps:'map',elements:'shape',textures:'texture',layers:'layers'};
$$('[data-library-tab]').forEach(button=>{
  button.insertAdjacentHTML('afterbegin',icon(tabIcons[button.dataset.libraryTab]));button.onclick=()=>openLibrary(button.dataset.libraryTab);
  button.onkeydown=e=>{
    const tabs=$$('[data-library-tab]'),index=tabs.indexOf(button),move=['ArrowDown','ArrowRight'].includes(e.key)?1:['ArrowUp','ArrowLeft'].includes(e.key)?-1:0;
    if(move||['Home','End'].includes(e.key)){e.preventDefault();e.stopPropagation();openLibrary(tabs[e.key==='Home'?0:e.key==='End'?tabs.length-1:(index+move+tabs.length)%tabs.length].dataset.libraryTab,true);}
  };
});
for(const [id,name] of [['tUndo','undo'],['tRedo','redo'],['tSelectTool','select'],['tHandTool','hand'],['tToggleLibrary','leftPanel'],['tToggleProperties','rightPanel']])$('#'+id).innerHTML=icon(name);
$('#tToggleLibrary').onclick=()=>setPanelVisibility('library',$('.t-workspace').classList.contains('library-collapsed'));
$('#tToggleProperties').onclick=()=>setPanelVisibility('properties',$('.t-workspace').classList.contains('properties-collapsed'));
$('#tSamplePhotos').innerHTML=Object.entries(THUMBNAIL_PHOTOS).map(([key,source])=>`<button type="button" data-sample-photo="${key}"><img src="${source}" alt="" loading="lazy"><span>${{city:'San Francisco',archive:'From the archive',earthrise:'Earthrise'}[key]}</span></button>`).join('');
$$('[data-sample-photo]').forEach(button=>button.onclick=async()=>{
  const source=THUMBNAIL_PHOTOS[button.dataset.samplePhoto],version=generation;
  try{await thumbnailImage(source).decode();if(version!==generation)return;checkpoint();project.background={...newThumbnailProject().background,source};selected=null;setPanelVisibility('properties',true);changed();}catch{toast('That photograph could not load. Choose your own image.');}
});
$('#tImageFile').onchange=async e=>{
  const file=e.target.files?.[0],target=imageTarget,version=generation;e.target.value='';if(!file)return;
  try{
    toast('Preparing image…');
    const source=await importObjectImage(file,Math.max(1920,project.width,project.height),{maxFileBytes:50e6,maxDataURLLength:2.8e6});await thumbnailImage(source).decode();if(version!==generation)return;
    if(target==='background'){checkpoint();project.background.source=source;selected=null;changed();}
    else if(target==='layer'||target==='portrait'){
      const image=thumbnailImage(source),scale=Math.min(project.width*.55/image.naturalWidth,project.height*.65/image.naturalHeight);
      addLayer('image',{source,name:file.name.slice(0,100),fit:'contain',w:Math.max(1,image.naturalWidth*scale/project.width*100),h:Math.max(1,image.naturalHeight*scale/project.height*100),...(target==='portrait'?{cutoutOutline:5,cutoutColor:'#ffffff',imageGlow:22,glowColor:'#ffc23b',imageShadow:true,fadeBottom:.1}:{})});
    }
    else{const l=project.layers.find(l=>l.id===target);if(l){checkpoint();l.source=source;changed();}}
    toast('Image added.');
  }catch(error){toast(error.message);}
};
$('#tUseMap').disabled=!mapFrame;
$('#tUseMap').onclick=async()=>{try{await thumbnailImage(mapFrame).decode();checkpoint();project.background.source=mapFrame;project.background.dim=0;selected=null;changed();toast('Map frame added as the background.');}catch{toast('The map frame could not be read. Open this studio from Map Studio again.');}};
$('#tNew').onclick=()=>{stopArrowTool();checkpoint();const previous=project;project=newThumbnailProject('blank',previous.language||'en');project.fonts=(previous.fonts||[]).map(f=>({...f}));generation++;selected=null;syncProject();changed();};
$('#tSave').onclick=saveProject;$('#tExport').onclick=exportImage;$('#tOpen').onclick=()=>$('#tProjectFile').click();
$('#tProjectFile').onchange=async e=>{
  const file=e.target.files?.[0];e.target.value='';if(!file)return;
  try{if(file.size>50e6)throw Error('That project is larger than 50 MB.');const next=validateThumbnailProject(JSON.parse(await file.text()));await prepareThumbnailFonts(next);await prepareThumbnailImages(next);stopArrowTool();checkpoint();project=next;generation++;selected=null;syncProject();loadFonts(project.layers.filter(l=>l.type==='text').map(l=>l.font)).then(draw);changed();toast('Thumbnail project opened.');}catch(error){toast(error.message);}
};
$('#tTemplates').innerHTML=THUMBNAIL_TEMPLATES.map(t=>`<button type="button" data-template="${t.id}" title="${esc(t.hint)}"><canvas width="240" height="135" aria-hidden="true"></canvas><span>${esc(t.name)}</span></button>`).join('');
$('#tDesignSearch').oninput=e=>{const search=e.target.value.trim().toLowerCase();$$('[data-template]').forEach(button=>{const t=THUMBNAIL_TEMPLATES.find(t=>t.id===button.dataset.template);button.hidden=!`${t.name} ${t.hint}`.toLowerCase().includes(search);});};
$$('[data-template]').forEach(button=>{
  const p=newThumbnailProject(button.dataset.template),c=button.querySelector('canvas'),cctx=c.getContext('2d');cctx.scale(c.width/p.width,c.height/p.height);drawThumbnail(cctx,p);Promise.all([prepareThumbnailImages(p),loadFonts(p.layers.filter(l=>l.type==='text').map(l=>l.font))]).then(()=>{drawThumbnail(cctx,p);button.dataset.previewReady='true';}).catch(()=>{button.dataset.previewReady='error';});button.onclick=()=>applyTemplate(button.dataset.template);
});
document.addEventListener('keydown',e=>{
  if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;
  const control=e.ctrlKey||e.metaKey,key=e.key.toLowerCase();
  if(arrowDrawing){
    if(e.key==='Enter'){e.preventDefault();finishArrowPath();return;}
    if(e.key==='Backspace'||e.key==='Delete'||control&&['z','y'].includes(key)){e.preventDefault();undoArrowPathPoint(control&&(key==='y'||e.shiftKey));return;}
  }
  if(control&&key==='z'){e.preventDefault();undo(e.shiftKey);return;}
  if(control&&key==='y'){e.preventDefault();undo(true);return;}
  if(control&&key==='s'){e.preventDefault();saveProject();return;}
  if(control&&key==='d'){e.preventDefault();layerAction('duplicate');return;}
  if(e.key==='Escape'){
    if(arrowDrawing||drag?.kind==='draw-arrow'){if(drag?.kind==='draw-arrow'){const draft=drag;if(overlay.hasPointerCapture(draft.pointer))overlay.releasePointerCapture(draft.pointer);drag=null;if(draft.changed){project=draft.before;history=draft.history;future=draft.future;selected=null;changed();}}stopArrowTool();drawOverlay();return;}
    select(null);return;
  }
  const l=current();if(!l)return;
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();layerAction('delete');return;}
  if(e.key.startsWith('Arrow')&&!l.locked){
    e.preventDefault();checkpoint();const amount=e.shiftKey?10:1;
    if(e.key==='ArrowLeft')l.x=clamp(l.x-amount/project.width*100,-100,200);if(e.key==='ArrowRight')l.x=clamp(l.x+amount/project.width*100,-100,200);if(e.key==='ArrowUp')l.y=clamp(l.y-amount/project.height*100,-100,200);if(e.key==='ArrowDown')l.y=clamp(l.y+amount/project.height*100,-100,200);changed();
  }
});
viewport=installThumbnailViewport({stage:$('#tStage'),canvas,overlay,onChange:()=>{updateTextEditor();drawOverlay();}});
try{store=await openStore();const saved=await readProject();if(saved)project=validateThumbnailProject(saved);await prepareThumbnailFonts(project);await prepareThumbnailImages(project);}catch{toast('Start a new design, or open a saved project backup.');}
syncProject();renderLayers();renderInspector();updateHistory();draw();loadFonts(project.layers.filter(l=>l.type==='text').map(l=>l.font)).then(draw);$('#tSaveState').textContent=store?'Saved on this device':'Use Save project to keep a backup';document.body.dataset.thumbnailReady='true';
