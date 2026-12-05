export const THUMBNAIL_PHOTO_LOOKS={
  original:{name:'Original',style:{brightness:1,contrast:1,saturation:1,sepia:0,blur:0,tintOpacity:0,vignette:0}},
  retro:{name:'Retro warmth',style:{brightness:1.05,contrast:.9,saturation:.7,sepia:.45,blur:0,tintColor:'#d99954',tintOpacity:.1,vignette:.25}},
  documentary:{name:'Documentary',style:{brightness:.95,contrast:1.25,saturation:.45,sepia:.08,blur:0,tintColor:'#536b7b',tintOpacity:.08,vignette:.35}},
  noir:{name:'Film noir',style:{brightness:.85,contrast:1.5,saturation:0,sepia:0,blur:0,tintOpacity:0,vignette:.65}},
  faded:{name:'Faded print',style:{brightness:1.12,contrast:.75,saturation:.6,sepia:.3,blur:0,tintColor:'#e3c6a0',tintOpacity:.15,vignette:.15}},
  cinematic:{name:'Cinematic teal',style:{brightness:.9,contrast:1.2,saturation:.8,sepia:0,blur:0,tintColor:'#195565',tintOpacity:.16,vignette:.4}},
  dusk:{name:'Dark atmosphere',style:{brightness:.65,contrast:1.15,saturation:.65,sepia:0,blur:0,tintColor:'#172238',tintOpacity:.2,vignette:.55}},
  soft:{name:'Soft backdrop',style:{brightness:.9,contrast:.95,saturation:.75,sepia:0,blur:12,tintOpacity:0,vignette:.2}},
};
export const THUMBNAIL_SHADES={none:'None',bottom:'Along the bottom',top:'Along the top',left:'Along the left',right:'Along the right',center:'Dark center',spotlight:'Spotlight edges'};
const alpha=(color,opacity)=>color+Math.round(Math.max(0,Math.min(1,opacity))*255).toString(16).padStart(2,'0');
export function drawThumbnailShade(ctx,x,y,w,h,kind,color='#000000',opacity=.7,softness=.6){
  if(kind==='none'||!opacity)return;
  let gradient;
  if(kind==='center'||kind==='spotlight'){
    ctx.save();ctx.translate(x+w/2,y+h/2);ctx.scale(w/2,h/2);
    gradient=ctx.createRadialGradient(0,0,kind==='spotlight'?(1-softness)*.8:0,0,0,1.42);
    gradient.addColorStop(0,alpha(color,kind==='center'?opacity:0));gradient.addColorStop(1,alpha(color,kind==='center'?0:opacity));ctx.fillStyle=gradient;ctx.fillRect(-1,-1,2,2);ctx.restore();return;
  }
  const horizontal=kind==='left'||kind==='right',reverse=kind==='left'||kind==='top';
  gradient=ctx.createLinearGradient(x,y,horizontal?x+w:x,horizontal?y:y+h);
  gradient.addColorStop(0,alpha(color,reverse?opacity:0));gradient.addColorStop(reverse?Math.max(.05,softness):Math.min(.95,1-softness),alpha(color,reverse?opacity*.5:0));gradient.addColorStop(1,alpha(color,reverse?0:opacity));
  ctx.fillStyle=gradient;ctx.fillRect(x,y,w,h);
}
export function drawThumbnailPhotoOverlays(ctx,o,x,y,w,h){
  if(o.tintOpacity){ctx.fillStyle=alpha(o.tintColor||'#d99954',o.tintOpacity);ctx.fillRect(x,y,w,h);}
  if(o.dim){ctx.fillStyle=alpha(o.shadeColor||'#000000',o.dim);ctx.fillRect(x,y,w,h);}
  if(o.vignette)drawThumbnailShade(ctx,x,y,w,h,'spotlight',o.shadeColor||'#000000',o.vignette,.6);
  if(o.scrim&&o.scrim!=='none')drawThumbnailShade(ctx,x,y,w,h,o.scrim,o.shadeColor||'#000000',o.scrimOpacity??.65,o.shadeSoftness??.7);
  if(o.letterbox){ctx.fillStyle=o.shadeColor||'#000000';ctx.fillRect(x,y,w,h*o.letterbox);ctx.fillRect(x,y+h*(1-o.letterbox),w,h*o.letterbox);}
}
export function validateThumbnailPhotoEffects(o){
  const number=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
  for(const [key,min,max] of [['blur',0,40],['sepia',0,1],['tintOpacity',0,1],['vignette',0,1],['dim',0,.9],['scrimOpacity',0,1],['shadeSoftness',0,1],['letterbox',0,.2]])if(o[key]!==undefined&&!number(o[key],min,max))throw Error('Invalid photo effect.');
  for(const key of ['tintColor','shadeColor'])if(o[key]!==undefined&&(typeof o[key]!=='string'||!/^#[\da-f]{6}$/i.test(o[key])))throw Error('Invalid photo effect color.');
  if(o.scrim!==undefined&&!Object.hasOwn(THUMBNAIL_SHADES,o.scrim))throw Error('Invalid photograph shading.');
}
