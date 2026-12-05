import { drawThumbnailText } from './thumbnail-text.mjs';
import { thumbnailLayerBox } from './thumbnail-project.mjs';
import { drawThumbnailElement,drawThumbnailTexture } from './thumbnail-elements.mjs';
import { drawThumbnailPhotoOverlays } from './thumbnail-photo-effects.mjs';
import { hasThumbnailImageEffects,drawThumbnailImageEffects } from './thumbnail-image-effects.mjs';
import { drawThumbnailArrow } from './thumbnail-arrows.mjs';
import { hasThumbnailObjectEffects,drawThumbnailObjectEffects } from './thumbnail-object-effects.mjs';
import { isThumbnailMapLayer,drawThumbnailMapAsset } from './thumbnail-map-assets.mjs';
const images=new Map();
export function thumbnailImage(source){
  if(!source)return null;
  if(!images.has(source)){
    const img=new Image();img.src=source;images.set(source,img);
    if(images.size>64)images.delete(images.keys().next().value);
  }
  return images.get(source);
}
export async function prepareThumbnailImages(p){
  const sources=[p.background.source,...p.layers.filter(l=>l.type==='image').map(l=>l.source)].filter(Boolean);
  await Promise.all(sources.map(source=>{const image=thumbnailImage(source);return image.decode();}));
}
function fitImage(ctx,image,x,y,w,h,fit='cover',options={},unit=1){
  if(!image?.complete||!image.naturalWidth)return;
  const blur=(options.blur??0)*unit,pad=fit==='cover'?blur*3:0,k=(fit==='contain'?Math.min:Math.max)((w+pad*2)/image.naturalWidth,(h+pad*2)/image.naturalHeight)*(options.zoom??1),iw=image.naturalWidth*k,ih=image.naturalHeight*k;
  const matrix=ctx.getTransform(),scale=Math.hypot(matrix.a,matrix.b);
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.filter=`brightness(${options.brightness??1}) contrast(${options.contrast??1}) saturate(${options.saturation??1}) sepia(${options.sepia??0}) blur(${blur*scale}px)`;ctx.drawImage(image,x-pad+(w+pad*2-iw)*(options.focusX??50)/100,y-pad+(h+pad*2-ih)*(options.focusY??50)/100,iw,ih);ctx.restore();
  drawThumbnailPhotoOverlays(ctx,options,x,y,w,h);
}
export function drawThumbnail(ctx,p){
  const W=p.width,H=p.height,u=W/1280;
  ctx.save();ctx.clearRect(0,0,W,H);
  const bg=p.background;
  if(bg.gradient){const g=ctx.createLinearGradient(0,0,W,H);g.addColorStop(0,bg.color);g.addColorStop(1,bg.endColor);ctx.fillStyle=g;}else ctx.fillStyle=bg.color;
  ctx.fillRect(0,0,W,H);
  if(bg.source){
    fitImage(ctx,thumbnailImage(bg.source),0,0,W,H,'cover',bg,u);
  }else drawThumbnailPhotoOverlays(ctx,bg,0,0,W,H);
  for(const l of p.layers){
    if(!l.visible||l.opacity<=0)continue;
    const b=thumbnailLayerBox(p,l),x=-b.w/2,y=-b.h/2;
    ctx.save();ctx.globalAlpha=l.opacity;ctx.translate(b.x,b.y);ctx.rotate(l.rotation*Math.PI/180);ctx.lineJoin='round';ctx.lineWidth=l.strokeWidth*u;ctx.strokeStyle=l.stroke;
    if(l.type==='text'){
      if(l.autoFit===false){ctx.beginPath();ctx.rect(x,y,b.w,b.h);ctx.clip();}
      drawThumbnailText(ctx,l,b,u);
    }else if(l.type==='image'){
      const image=thumbnailImage(l.source),paint=context=>fitImage(context,image,x,y,b.w,b.h,l.fit,l,u);
      if(image?.complete&&image.naturalWidth){if(hasThumbnailImageEffects(l))drawThumbnailImageEffects(ctx,l,b,u,paint);else paint(ctx);}
      if(l.strokeWidth)ctx.strokeRect(x,y,b.w,b.h);
    }else if(l.type==='texture')drawThumbnailTexture(ctx,l,b,u);
    else{
      const paint=ctx=>{
      if(isThumbnailMapLayer(l)){drawThumbnailMapAsset(ctx,l,b,u);return;}
      if(l.type==='element'){drawThumbnailElement(ctx,l,b,u);return;}
      if(l.type==='arrow'&&l.arrowPoints){drawThumbnailArrow(ctx,l,b,u);return;}
      ctx.beginPath();
      if(l.type==='circle')ctx.ellipse(0,0,b.w/2,b.h/2,0,0,Math.PI*2);
      else if(l.type==='arrow'){
        for(const [i,point] of [[x,-b.h*.2],[b.w*.12,-b.h*.2],[b.w*.12,y],[b.w/2,0],[b.w*.12,b.h/2],[b.w*.12,b.h*.2],[x,b.h*.2]].entries())i?ctx.lineTo(...point):ctx.moveTo(...point);ctx.closePath();
      }else ctx.rect(x,y,b.w,b.h);
      if(l.fill!=='transparent'){ctx.fillStyle=l.fill;ctx.fill();}if(l.strokeWidth)ctx.stroke();
      };
      if(hasThumbnailObjectEffects(l)||l.arrowPoints||isThumbnailMapLayer(l))drawThumbnailObjectEffects(ctx,l,b,u,paint);else paint(ctx);
    }
    ctx.restore();
  }
  ctx.restore();
}
