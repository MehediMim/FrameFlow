import { OBJECT_ICONS,SHAPES,drawShape } from './map-objects.mjs';
import { drawSideObject,drawIsometricObject,objectRenderBounds } from './map-isometric-objects.mjs';
import { OBJECT_VIEWS,isIsometricView } from './map-object-view.mjs';
import { thumbnailArrowDefaults,thumbnailArrowGeometry,simplifyThumbnailArrow } from './thumbnail-arrows.mjs';
import { validateNetworkStyle } from './map-network-style.mjs';

export const THUMBNAIL_MAP_PATHS=Object.fromEntries(Object.entries(SHAPES).filter(([key])=>!['distance','area'].includes(key)));
export const isThumbnailMapLayer=l=>['mapObject','mapPath','mapRegion'].includes(l?.type);
export function thumbnailMapObject(glyph,objectView='side'){
  if(!Object.hasOwn(OBJECT_ICONS,glyph)||['image','artwork','banner'].includes(glyph))throw Error('Choose a map object. Use Photos for uploaded artwork.');
  return {glyph,objectView,fill:OBJECT_ICONS[glyph].color,name:OBJECT_ICONS[glyph].label,w:26,h:38};
}
export function thumbnailMapPath(shape='arrow'){
  if(!Object.hasOwn(THUMBNAIL_MAP_PATHS,shape))throw Error('Choose a map path style.');
  const zone=['zone','noFly'].includes(shape);
  return {...thumbnailArrowDefaults('curved-arrow'),mapShape:shape,fill:SHAPES[shape].color,name:SHAPES[shape].label,w:48,h:36,arrowWidth:shape==='road'?18:shape==='railway'?16:8,arrowCurve:'smooth',fillAlpha:.4,
    ...(zone?{arrowCurve:'straight',arrowPoints:[{x:12,y:80},{x:25,y:16},{x:78,y:12},{x:90,y:76}]}:{})};
}
/** Normalize complete geometry, including island rings and holes, into a movable layer. */
export function thumbnailMapRegion(feature,{width=1280,height=720,color='#e9b44c',border='#ffffff',fillAlpha=.8}={}){
  const rings=feature.rings.map(r=>Array.from({length:r.n},(_,i)=>({x:r.xy[i*2],y:r.xy[i*2+1]}))).filter(r=>r.length>=3);
  const fit=normalizeMapGeometry(rings.flat()),ratio=width/height*fit.aspect,w=Math.max(1,Math.min(38,90/ratio)),h=Math.max(1,Math.min(90,w*ratio));let cursor=0;
  return {name:String(feature.name||'Map region').slice(0,100),fill:color,stroke:border,strokeWidth:2,fillAlpha,w,h,regionRings:rings.map(r=>fit.points.slice(cursor,cursor+=r.length))};
}
export function normalizeMapGeometry(points){
  if(!points.length||points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))throw Error('This map geometry is unavailable.');
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const p of points){x0=Math.min(x0,p.x);y0=Math.min(y0,p.y);x1=Math.max(x1,p.x);y1=Math.max(y1,p.y);}
  const w=Math.max(1e-7,x1-x0),h=Math.max(1e-7,y1-y0);
  return {points:points.map(p=>({x:8+(p.x-x0)/w*84,y:8+(p.y-y0)/h*84})),aspect:h/w,bounds:{x:x0,y:y0,w,h}};
}
/** Convert a sampled map route without binding the thumbnail to map coordinates. */
export function thumbnailMapRoute(points,shape='arrow',dimensions={width:1280,height:720}){
  const fit=normalizeMapGeometry(points),preset=thumbnailMapPath(shape);
  return {...preset,h:Math.max(8,Math.min(90,preset.w*dimensions.width/dimensions.height*fit.aspect)),arrowCurve:'straight',arrowPoints:simplifyThumbnailArrow(fit.points,.1)};
}
export function drawThumbnailMapAsset(ctx,l,b,unit){
  if(l.type==='mapObject'){
    const bounds=objectRenderBounds(l.glyph,l.fill,0,l),w=bounds.right-bounds.left,h=bounds.bottom-bounds.top;
    if(!(w>0&&h>0))return;
    const size=Math.min((b.w-8*unit)/w,(b.h-8*unit)/h);if(size<=0)return;
    ctx.save();ctx.translate(-(bounds.left+bounds.right)*size/2,-(bounds.top+bounds.bottom)*size/2);
    const paint=isIsometricView(l)?drawIsometricObject:drawSideObject;paint(ctx,l.glyph,size,l.fill,0,l,undefined,{shadows:false});ctx.restore();
  }else if(l.type==='mapRegion'){
    ctx.beginPath();for(const ring of l.regionRings){ring.forEach((p,i)=>{const x=(p.x/100-.5)*b.w,y=(p.y/100-.5)*b.h;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();}
    if(l.fill!=='transparent'){ctx.save();ctx.globalAlpha*=l.fillAlpha??.8;ctx.fillStyle=l.fill;ctx.fill('evenodd');ctx.restore();}
    if(l.strokeWidth){ctx.lineWidth=l.strokeWidth*unit;ctx.strokeStyle=l.stroke;ctx.stroke();}
  }else{
    // Use Map Studio's actual arrow, front, road, railway, river and zone renderer.
    // Render into positive local coordinates for the shared network clipping code.
    const points=thumbnailArrowGeometry(l,b).map(p=>({x:p.x+b.w/2,y:p.y+b.h/2})),route={X:points.map(p=>p.x),Y:points.map(p=>p.y),n:points.length,mid:0};
    const helpers={actAlpha:()=>1,planeRoute:()=>route,project:(v,x,y)=>({x,y,z:1}),ease:()=>1,actionProgress:()=>1};
    const view={W:b.w,H:b.h,unit,cx:0,near:0,cam:{zoom:3},fps:30};
    ctx.save();ctx.translate(-b.w/2,-b.h/2);drawShape(helpers,ctx,view,null,{...l,shape:l.mapShape,color:l.fill,width:l.arrowWidth,mode:'path',path:points,start:0,dur:120,pathAnimation:'static',networkAnimation:'static',revealPath:false,showLabel:false,showMeasurement:false},60,[]);ctx.restore();
  }
}
export function validateThumbnailMapAsset(l){
  const number=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
  const point=p=>p&&number(p.x,-200,300)&&number(p.y,-200,300);
  if(l.type==='mapObject'){
    if(!Object.hasOwn(OBJECT_ICONS,l.glyph)||['image','artwork','banner'].includes(l.glyph)||!Object.hasOwn(OBJECT_VIEWS,l.objectView))throw Error('Invalid thumbnail map object.');
  }else if(l.type==='mapPath'){
    if(!Object.hasOwn(THUMBNAIL_MAP_PATHS,l.mapShape)||!Array.isArray(l.arrowPoints)||l.arrowPoints.length<(['zone','noFly'].includes(l.mapShape)?3:2))throw Error('Invalid thumbnail map path.');
    validateNetworkStyle({...l,shape:l.mapShape});
  }else if(!Array.isArray(l.regionRings)||!l.regionRings.length||l.regionRings.length>2000||l.regionRings.some(r=>!Array.isArray(r)||r.length<3||!r.every(point))||l.regionRings.reduce((n,r)=>n+r.length,0)>120000)throw Error('Invalid thumbnail region geometry.');
  if(l.fillAlpha!==undefined&&!number(l.fillAlpha,0,1))throw Error('Invalid map fill opacity.');
}
