import { thumbnailArrowGeometry } from './thumbnail-arrows.mjs';
export const hasThumbnailObjectEffects=l=>!!(l.objectGlow||l.objectShadow||l.objectBlur);
export function validateThumbnailObjectEffects(l){
  const number=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
  for(const [key,min,max]of [['objectGlow',0,60],['objectBlur',0,30],['objectShadowBlur',0,80],['objectShadowX',-80,80],['objectShadowY',-80,80],['objectShadowOpacity',0,1]])if(l[key]!==undefined&&!number(l[key],min,max))throw Error('Invalid object glow, blur or shadow.');
  for(const key of ['objectGlowColor','objectShadowColor'])if(l[key]!==undefined&&(typeof l[key]!=='string'||!/^#[\da-f]{6}$/i.test(l[key])))throw Error('Invalid object effect color.');
  if(l.objectShadow!==undefined&&typeof l.objectShadow!=='boolean')throw Error('Invalid object shadow setting.');
}
const surfaces=new Map();let pixels=0;
const canvas=(w,h)=>typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):Object.assign(document.createElement('canvas'),{width:w,height:h});
/** Isolate all passes so opacity applies to the finished object exactly once. */
export function drawThumbnailObjectEffects(ctx,l,b,unit,paint){
  const fields=Object.fromEntries(Object.entries(l).filter(([key])=>!['id','name','x','y','rotation','opacity','visible','locked'].includes(key))),key=JSON.stringify([fields,b.w,b.h,unit]);let result=surfaces.get(key);
  if(!result){
    const curve=l.arrowPoints?thumbnailArrowGeometry(l,b):[],overflow=curve.reduce((amount,p)=>Math.max(amount,Math.abs(p.x)-b.w/2,Math.abs(p.y)-b.h/2),0),arrowMargin=l.arrowPoints?Math.max(l.arrowHeadSize??34,l.arrowWidth??12)*unit:0;
    const margin=overflow+arrowMargin+Math.max((l.strokeWidth??0)/2,(l.objectGlow??0)*3,l.objectShadow?(l.objectShadowBlur??16)*3+Math.max(Math.abs(l.objectShadowX??6),Math.abs(l.objectShadowY??8)):0,(l.objectBlur??0)*3,l.arrowStyle==='neon'?(l.arrowWidth??12)*5:0)*unit+4,w=b.w+margin*2,h=b.h+margin*2,scale=Math.min(1,4096/Math.max(w,h),Math.sqrt(3e6/(w*h))),width=Math.max(1,Math.ceil(w*scale)),height=Math.max(1,Math.ceil(h*scale));
    const source=canvas(width,height),ink=source.getContext('2d');ink.scale(scale,scale);ink.translate(w/2,h/2);ink.lineJoin='round';ink.lineWidth=l.strokeWidth*unit;ink.strokeStyle=l.stroke;paint(ink);
    let appearance=source;if(l.objectBlur){appearance=canvas(width,height);const blur=appearance.getContext('2d');blur.filter=`blur(${l.objectBlur*unit*scale}px)`;blur.drawImage(source,0,0);}
    const output=canvas(width,height),fx=output.getContext('2d');
    const image=()=>fx.drawImage(appearance,0,0);
    if(l.objectShadow){fx.save();fx.shadowColor=(l.objectShadowColor||'#000000')+Math.round((l.objectShadowOpacity??.75)*255).toString(16).padStart(2,'0');fx.shadowBlur=(l.objectShadowBlur??16)*unit*scale;fx.shadowOffsetX=(l.objectShadowX??6)*unit*scale;fx.shadowOffsetY=(l.objectShadowY??8)*unit*scale;image();fx.restore();}
    if(l.objectGlow){fx.save();fx.shadowColor=l.objectGlowColor||l.fill||'#ffd166';fx.shadowBlur=l.objectGlow*unit*scale;image();fx.restore();}
    image();
    result={output,w,h};surfaces.set(key,result);pixels+=width*height;
    while((surfaces.size>24||pixels>10e6)&&surfaces.size>1){const oldest=surfaces.keys().next().value,entry=surfaces.get(oldest);pixels-=entry.output.width*entry.output.height;surfaces.delete(oldest);}
  }
  ctx.drawImage(result.output,-result.w/2,-result.h/2,result.w,result.h);
}
