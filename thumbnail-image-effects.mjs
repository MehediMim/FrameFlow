export const THUMBNAIL_IMAGE_MASKS={none:'Original image',ellipse:'Oval portrait',rounded:'Rounded photo'};
export const THUMBNAIL_PHOTO_FRAMES={none:'None',paper:'Paper border',torn:'Torn paper',polaroid:'Instant photo'};
export const hasThumbnailImageEffects=l=>!!(l.imageMask&&l.imageMask!=='none'||l.photoFrame&&l.photoFrame!=='none'||l.cutoutOutline||l.imageGlow||l.imageShadow||l.fadeBottom);
export function validateThumbnailImageEffects(l){
  const number=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
  for(const [key,min,max]of [['cutoutOutline',0,24],['imageGlow',0,60],['imageShadowBlur',0,80],['imageShadowX',-60,60],['imageShadowY',-60,60],['fadeBottom',0,1],['frameWidth',2,40]])if(l[key]!==undefined&&!number(l[key],min,max))throw Error('Invalid portrait or photo-frame effect.');
  for(const key of ['cutoutColor','glowColor','imageShadowColor','frameColor'])if(l[key]!==undefined&&(typeof l[key]!=='string'||!/^#[\da-f]{6}$/i.test(l[key])))throw Error('Invalid portrait effect color.');
  if(l.imageMask!==undefined&&!Object.hasOwn(THUMBNAIL_IMAGE_MASKS,l.imageMask)||l.photoFrame!==undefined&&!Object.hasOwn(THUMBNAIL_PHOTO_FRAMES,l.photoFrame)||l.imageShadow!==undefined&&typeof l.imageShadow!=='boolean')throw Error('Invalid portrait or frame setting.');
}
const cache=new Map();let pixels=0;
const surface=(w,h)=>typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):Object.assign(document.createElement('canvas'),{width:w,height:h});
/** Rasterize each photo's alpha mask once; outlines follow transparent PNG silhouettes. */
export function drawThumbnailImageEffects(ctx,l,b,unit,paint){
  const settings=Object.fromEntries(Object.entries(l).filter(([key])=>!['id','name','x','y','rotation','opacity','visible','locked'].includes(key))),key=JSON.stringify([settings,b.w,b.h,unit]);let raster=cache.get(key);
  if(!raster){
    const scale=Math.min(1,4096/Math.max(b.w,b.h),Math.sqrt(3e6/(b.w*b.h))),w=Math.max(1,Math.ceil(b.w*scale)),h=Math.max(1,Math.ceil(b.h*scale)),image=surface(w,h),ink=image.getContext('2d');
    ink.scale(scale,scale);ink.translate(b.w/2,b.h/2);ink.save();
    if(l.imageMask&&l.imageMask!=='none'){ink.beginPath();if(l.imageMask==='ellipse')ink.ellipse(0,0,b.w/2,b.h/2,0,0,Math.PI*2);else ink.roundRect(-b.w/2,-b.h/2,b.w,b.h,Math.min(b.w,b.h)*.08);ink.clip();}
    paint(ink);ink.restore();
    if(l.fadeBottom){const g=ink.createLinearGradient(0,b.h*(.5-l.fadeBottom),0,b.h/2);g.addColorStop(0,'#ffffff');g.addColorStop(1,'#ffffff00');ink.globalCompositeOperation='destination-in';ink.fillStyle=g;ink.fillRect(-b.w/2,-b.h/2,b.w,b.h);ink.globalCompositeOperation='source-over';}
    const mask=surface(w,h),maskCtx=mask.getContext('2d');maskCtx.fillStyle=l.cutoutColor||'#ffffff';maskCtx.fillRect(0,0,w,h);maskCtx.globalCompositeOperation='destination-in';maskCtx.drawImage(image,0,0);
    raster={image,mask};cache.set(key,raster);pixels+=w*h*2;
    while((pixels>16e6||cache.size>20)&&cache.size>1){const oldest=cache.keys().next().value,entry=cache.get(oldest);pixels-=entry.image.width*entry.image.height*2+(entry.output?entry.output.width*entry.output.height:0);cache.delete(oldest);}
  }
  if(raster.output){ctx.drawImage(raster.output,-raster.w/2,-raster.h/2,raster.w,raster.h);return;}
  const margin=Math.max((l.cutoutOutline??0)*unit,(l.imageGlow??0)*unit*3,l.imageShadow?((l.imageShadowBlur??22)*3+Math.max(Math.abs(l.imageShadowX??0),Math.abs(l.imageShadowY??10)))*unit:0,l.photoFrame&&l.photoFrame!=='none'?(l.frameWidth??14)*unit+(l.photoFrame==='polaroid'?b.h*.12:0)+40*unit:0)+2;
  const w=b.w+margin*2,h=b.h+margin*2,scale=Math.min(1,4096/Math.max(w,h),Math.sqrt(4e6/(w*h))),output=surface(Math.max(1,Math.ceil(w*scale)),Math.max(1,Math.ceil(h*scale))),target=ctx;
  ctx=output.getContext('2d');ctx.scale(scale,scale);ctx.translate(w/2,h/2);
  const x=-b.w/2,y=-b.h/2;
  if(l.photoFrame&&l.photoFrame!=='none'){
    const margin=(l.frameWidth??14)*unit,bottom=l.photoFrame==='polaroid'?margin+b.h*.12:margin;ctx.save();ctx.fillStyle=l.frameColor||'#e9dfc6';ctx.shadowColor='#000000bb';ctx.shadowBlur=12*unit;ctx.shadowOffsetY=6*unit;
    ctx.beginPath();
    if(l.photoFrame==='torn'){for(let i=0;i<=40;i++){const px=x-margin+(b.w+margin*2)*i/40,py=y-margin+(i%3-1)*margin*.2;i?ctx.lineTo(px,py):ctx.moveTo(px,py);}for(let i=40;i>=0;i--)ctx.lineTo(x-margin+(b.w+margin*2)*i/40,y+b.h+bottom+(i%3-1)*margin*.2);ctx.closePath();}
    else ctx.rect(x-margin,y-margin,b.w+margin*2,b.h+margin+bottom);ctx.fill();ctx.restore();
  }
  if(l.imageShadow){ctx.save();ctx.shadowColor=l.imageShadowColor||'#000000';ctx.shadowBlur=(l.imageShadowBlur??22)*unit;ctx.shadowOffsetX=(l.imageShadowX??0)*unit;ctx.shadowOffsetY=(l.imageShadowY??10)*unit;ctx.drawImage(raster.image,x,y,b.w,b.h);ctx.restore();}
  if(l.imageGlow){ctx.save();ctx.shadowColor=l.glowColor||'#ffc23b';ctx.shadowBlur=l.imageGlow*unit;ctx.drawImage(raster.image,x,y,b.w,b.h);ctx.restore();}
  if(l.cutoutOutline){const radius=l.cutoutOutline*unit;for(let i=0;i<20;i++){const a=i/20*Math.PI*2;ctx.drawImage(raster.mask,x+Math.cos(a)*radius,y+Math.sin(a)*radius,b.w,b.h);}}
  ctx.drawImage(raster.image,x,y,b.w,b.h);
  raster.output=output;raster.w=w;raster.h=h;pixels+=output.width*output.height;
  while((pixels>16e6||cache.size>20)&&cache.size>1){const oldest=cache.keys().next().value,entry=cache.get(oldest);pixels-=entry.image.width*entry.image.height*2+(entry.output?entry.output.width*entry.output.height:0);cache.delete(oldest);}
  target.drawImage(output,-w/2,-h/2,w,h);
}
