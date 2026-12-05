export const THUMBNAIL_TEXT_WARPS={none:'None',arc:'Arc',wave:'Wave',flag:'Flag',bulge:'Bulge',pinch:'Pinch'};
const reset={warp:'none',textFill:'solid',depth3d:false,skewX:0,skewY:0,textScaleX:1,textScaleY:1,flipX:false,flipY:false,textWear:0};
export const THUMBNAIL_TEXT_SHEAR_PRESETS={
  reset:{name:'Upright / reset',style:{skewX:0,skewY:0,textScaleX:1,textScaleY:1}},
  left:{name:'Lean left',style:{skewX:18,skewY:0}},right:{name:'Lean right',style:{skewX:-18,skewY:0}},
  rise:{name:'Rise',style:{skewX:0,skewY:-10}},fall:{name:'Fall',style:{skewX:0,skewY:10}},
  narrow:{name:'Condensed',style:{textScaleX:.75,textScaleY:1}},wide:{name:'Wide',style:{textScaleX:1.35,textScaleY:1}},
  tall:{name:'Tall',style:{textScaleX:1,textScaleY:1.35}},poster:{name:'Poster slant',style:{skewX:-14,skewY:-6,textScaleX:1.12,textScaleY:1.1}},
};
export const THUMBNAIL_TEXT_EFFECT_PRESETS={
  reset:{name:'Flat text',style:{...reset,rotation:0}},
  arc:{name:'Curved',style:{...reset,warp:'arc',warpAmount:55}},
  wave:{name:'Wave',style:{...reset,warp:'wave',warpAmount:40}},
  sunset:{name:'Sunset gradient',style:{...reset,textFill:'linear',gradientStart:'#ffe699',gradientEnd:'#ff527e',gradientMiddle:false,gradientAngle:90}},
  depth:{name:'Bold 3D',style:{...reset,color:'#ffffff',depth3d:true,depth:24,depthAngle:45,depthColor:'#243047',depthShade:true}},
  chrome:{name:'Silver 3D',style:{...reset,textFill:'linear',gradientStart:'#e3f3ff',gradientMid:'#ffffff',gradientEnd:'#5d718a',gradientMiddle:true,gradientAngle:90,depth3d:true,depth:14,depthAngle:60,depthColor:'#28394d',depthShade:true}},
  gold:{name:'Gold poster',style:{...reset,color:'#ffdf28',textFill:'linear',gradientStart:'#fff27d',gradientEnd:'#ffad00',gradientMiddle:false,gradientAngle:90,depth3d:true,depth:8,depthAngle:90,depthColor:'#a94205',stroke:'#151414',strokeWidth:7}},
  distressed:{name:'Distressed print',style:{...reset,color:'#ffffff',stroke:'#121212',strokeWidth:5,textWear:.3,textWearColor:'#7b1714',textWearSeed:217}},
};
export function validateThumbnailTextEffects(l){
  const number=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
  if(l.warp!==undefined&&!Object.hasOwn(THUMBNAIL_TEXT_WARPS,l.warp)||l.textFill!==undefined&&!['solid','linear','radial'].includes(l.textFill))throw Error('Invalid text warp or fill.');
  for(const [key,min,max] of [['warpAmount',-100,100],['skewX',-45,45],['skewY',-30,30],['textScaleX',.5,2],['textScaleY',.5,2],['gradientAngle',-180,180],['depth',0,80],['depthAngle',-180,180],['textWear',0,1],['textWearSeed',0,999999999]])if(l[key]!==undefined&&!number(l[key],min,max))throw Error('Invalid text transform or depth.');
  if(l.textWearSeed!==undefined&&!Number.isInteger(l.textWearSeed))throw Error('Invalid print variation.');
  for(const key of ['gradientStart','gradientMid','gradientEnd','depthColor','textWearColor'])if(l[key]!==undefined&&(typeof l[key]!=='string'||!/^#[a-f\d]{6}$/i.test(l[key])))throw Error('Invalid text effect color.');
  for(const key of ['gradientMiddle','depth3d','depthShade','flipX','flipY'])if(l[key]!==undefined&&typeof l[key]!=='boolean')throw Error('Invalid text effect setting.');
}
export function thumbnailWarpProfile(type,amount,t){
  const a=amount/100,q=2*t-1,center=1-q*q,sine=Math.sin(t*Math.PI*2);
  if(type==='arc')return{offset:-a*center,scale:1};
  if(type==='wave')return{offset:a*sine,scale:1};
  if(type==='flag')return{offset:a*sine,scale:1+a*.22*sine};
  if(type==='bulge'||type==='pinch')return{offset:0,scale:1+a*.65*center*(type==='pinch'?-1:1)};
  return{offset:0,scale:1};
}
export const hasThumbnailTextEffects=l=>!!(l.warp&&l.warp!=='none'||l.skewX||l.skewY||(l.textScaleX??1)!==1||(l.textScaleY??1)!==1||l.flipX||l.flipY||l.depth3d&&(l.depth??18)>0||l.textWear>0);
export function thumbnailTextTransform(l,w,h,frame){
  const sx=l.textScaleX??1,sy=l.textScaleY??1,kx=Math.tan((l.skewX??0)*Math.PI/180),ky=Math.tan((l.skewY??0)*Math.PI/180),width=sx*w+Math.abs(kx)*sy*h,height=sy*h+Math.abs(ky)*sx*w;
  return{a:sx,b:ky*sx,c:kx*sy,d:sy,width,height,fit:Math.min(1,frame.w/width,frame.h/height)};
}
export function thumbnailTextFill(ctx,l,bounds){
  if(!l.textFill||l.textFill==='solid')return l.color;
  const {x,y,w,h}=bounds,cx=x+w/2,cy=y+h/2,angle=(l.gradientAngle??90)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),extent=Math.max(1,(Math.abs(c)*w+Math.abs(s)*h)/2);
  const g=l.textFill==='radial'?ctx.createRadialGradient(cx,cy,0,cx,cy,Math.max(1,Math.hypot(w,h)/2)):ctx.createLinearGradient(cx-c*extent,cy-s*extent,cx+c*extent,cy+s*extent);
  g.addColorStop(0,l.gradientStart||l.color);if(l.gradientMiddle)g.addColorStop(.5,l.gradientMid||'#ffffff');g.addColorStop(1,l.gradientEnd||'#ff8c69');return g;
}
const rasters=new Map();let rasterPixels=0;
function canvas(w,h){return typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):Object.assign(document.createElement('canvas'),{width:w,height:h});}
function inkBounds(ctx,w,h){
  const pixels=ctx.getImageData(0,0,w,h).data;let left=w,top=h,right=-1,bottom=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]){if(x<left)left=x;if(x>right)right=x;if(y<top)top=y;if(y>bottom)bottom=y;}
  return right<0?null:{x:left,y:top,w:right-left+1,h:bottom-top+1};
}
function fontVersion(l){return typeof document==='undefined'?'':document.fonts.size+':'+document.fonts.check(`${l.weight} 20px "${l.font.replace(/["\\]/g,'')}"`);}
/** Warp a complete raster, preserving native shaping of Bangla, Arabic and ligatures. */
export function drawThumbnailTextEffects(ctx,l,b,unit,drawFlat){
  const renderFields=Object.fromEntries(Object.entries(l).filter(([key])=>!['id','name','x','y','rotation','opacity','visible','locked','skewX','skewY','textScaleX','textScaleY','flipX','flipY'].includes(key)));
  const key=JSON.stringify([renderFields,b.w,b.h,unit,fontVersion(l)]);let cached=rasters.get(key);
  if(!cached){
    const margin=(l.depth3d?(l.depth??18)*unit:0)+(l.shadow?(l.shadowBlur??8)*3*unit+Math.max(Math.abs(l.shadowX??0),Math.abs(l.shadowY??2))*unit:0)+l.strokeWidth*unit+l.fontSize*unit*.35+4;
    const sw=b.w+margin*2,sh=b.h+margin*2,r=Math.min(1,4096/Math.max(sw,sh),Math.sqrt(3e6/(sw*sh))),source=canvas(Math.max(1,Math.ceil(sw*r)),Math.max(1,Math.ceil(sh*r))),ink=source.getContext('2d');
    ink.translate(source.width/2,source.height/2);ink.scale(r,r);ink.lineJoin='round';ink.lineWidth=l.strokeWidth*unit;ink.strokeStyle=l.stroke;drawFlat(ink,l,b,unit);
    const bounds=inkBounds(ink,source.width,source.height);
    if(!bounds)return;
    if(l.textWear>0){
      let state=(l.textWearSeed??217)>>>0;const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
      ink.save();ink.setTransform(1,0,0,1,0,0);ink.globalCompositeOperation='source-atop';ink.fillStyle=l.textWearColor||'#49251d';
      const count=Math.min(12000,Math.ceil(bounds.w*bounds.h*.012*l.textWear));
      for(let i=0;i<count;i++){const x=bounds.x+random()*bounds.w,y=bounds.y+random()*bounds.h;ink.globalAlpha=.3+random()*.65;ink.fillRect(x,y,(.5+random()*2.4)*unit*r,(1+random()*(i%8?3:16))*unit*r);}
      ink.restore();
    }
    const width=bounds.w,height=bounds.h,warped=l.warp&&l.warp!=='none',amount=l.warpAmount??35,amplitude=Math.min(width*.25,height*.9),strips=[];
    let minY=0,maxY=height;
    if(warped){
      minY=Infinity;maxY=-Infinity;
      for(let x=0;x<width;x+=2){const slice=Math.min(2,width-x),p=thumbnailWarpProfile(l.warp,amount,(x+slice/2)/width),y=amplitude*p.offset+(height-height*p.scale)/2;
        strips.push({x,w:slice,y,h:height*p.scale});minY=Math.min(minY,y);maxY=Math.max(maxY,y+height*p.scale);}
    }
    const output=canvas(width,Math.max(1,Math.ceil(maxY-minY))),paint=output.getContext('2d');paint.imageSmoothingQuality='high';
    if(warped)for(const strip of strips)paint.drawImage(source,bounds.x+strip.x,bounds.y,strip.w,height,strip.x,strip.y-minY,strip.w+.4,strip.h);
    else paint.drawImage(source,bounds.x,bounds.y,width,height,0,0,width,height);
    cached={image:output,scale:r};rasters.set(key,cached);rasterPixels+=output.width*output.height;
    while((rasters.size>16||rasterPixels>8e6)&&rasters.size>1){const oldest=rasters.keys().next().value,old=rasters.get(oldest);rasterPixels-=old.image.width*old.image.height;rasters.delete(oldest);}
  }
  const w=cached.image.width/cached.scale,h=cached.image.height/cached.scale,transform=thumbnailTextTransform(l,w,h,b),{width,height,fit}=transform,vertical=l.verticalAlign||'middle';
  const cx=l.align==='left'?-b.w/2+width*fit/2:l.align==='right'?b.w/2-width*fit/2:0,cy=vertical==='top'?-b.h/2+height*fit/2:vertical==='bottom'?b.h/2-height*fit/2:0;
  ctx.save();ctx.translate(cx,cy);ctx.transform(transform.a,transform.b,transform.c,transform.d,0,0);ctx.scale((l.flipX?-1:1)*fit/cached.scale,(l.flipY?-1:1)*fit/cached.scale);ctx.drawImage(cached.image,-cached.image.width/2,-cached.image.height/2);ctx.restore();
}
