export const THUMBNAIL_ARROW_STYLES={solid:'Solid',dashed:'Dashed',dotted:'Dotted',double:'Double line',ribbon:'Ribbon',neon:'Neon'};
export const THUMBNAIL_ARROW_CURVES={circular:'Circular / rounded',smooth:'Smooth curve',straight:'Straight segments',step:'Right-angle steps'};
export const THUMBNAIL_ARROW_HEADS={triangle:'Filled triangle',open:'Open head',chevron:'Chevron',none:'No head'};
export const isThumbnailArrow=l=>l?.type==='arrow'||l?.type==='mapPath'||l?.type==='element'&&l.arrowPoints!==undefined;
export function thumbnailArrowDefaults(key='curved-arrow'){
  const paths={
    'hand-arrow':[{x:6,y:80},{x:42,y:65},{x:93,y:20}],
    'curved-arrow':[{x:6,y:86},{x:35,y:15},{x:92,y:30}],
    'loop-arrow':[{x:5,y:85},{x:58,y:75},{x:72,y:18},{x:30,y:20},{x:42,y:61},{x:94,y:27}],
    'zigzag-arrow':[{x:5,y:72},{x:30,y:82},{x:40,y:25},{x:61,y:56},{x:93,y:15}],
    'swoosh-arrow':[{x:5,y:85},{x:43,y:72},{x:65,y:30},{x:93,y:20}],
    'double-arrow':[{x:6,y:75},{x:50,y:25},{x:94,y:75}],
    straight:[{x:7,y:50},{x:93,y:50}],
  };
  return{arrowPoints:(paths[key]||paths['curved-arrow']).map(p=>({...p})),arrowStyle:key==='swoosh-arrow'?'ribbon':'solid',arrowCurve:key==='zigzag-arrow'?'straight':'circular',arrowWidth:12,arrowHead:'triangle',arrowHeadSize:34,arrowEnds:key==='double-arrow'?'both':'end'};
}
export function validateThumbnailArrow(l){
  const number=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
  if(l.arrowPoints!==undefined&&(!Array.isArray(l.arrowPoints)||l.arrowPoints.length<2||l.arrowPoints.length>32||l.arrowPoints.some(p=>!p||!number(p.x,-200,300)||!number(p.y,-200,300))))throw Error('An arrow needs 2–32 valid points.');
  for(const [key,choices]of [['arrowStyle',THUMBNAIL_ARROW_STYLES],['arrowCurve',THUMBNAIL_ARROW_CURVES],['arrowHead',THUMBNAIL_ARROW_HEADS]])if(l[key]!==undefined&&!Object.hasOwn(choices,l[key]))throw Error('Invalid arrow style.');
  if(l.arrowEnds!==undefined&&!['end','both','none'].includes(l.arrowEnds))throw Error('Invalid arrow ends.');
  for(const [key,min,max]of [['arrowWidth',2,80],['arrowHeadSize',8,120]])if(l[key]!==undefined&&!number(l[key],min,max))throw Error('Invalid arrow thickness or head size.');
}
export function thumbnailArrowLocalPoints(l,b){return(l.arrowPoints||[]).map(p=>({x:(p.x/100-.5)*b.w*(l.flipX?-1:1),y:(p.y/100-.5)*b.h*(l.flipY?-1:1)}));}
/** Refit the frame while keeping every control point in the same world position. */
export function fitThumbnailArrow(project,original,points){
  const w=original.w/100*project.width,h=original.h/100*project.height,pixels=points.map(p=>({x:(p.x/100-.5)*w,y:(p.y/100-.5)*h})),pad=Math.max(original.arrowHeadSize??34,original.arrowWidth??12)*project.width/1280+4;
  const geometry=thumbnailArrowGeometry({...original,arrowPoints:points,flipX:false,flipY:false},{w,h}),extent=[...pixels,...geometry];
  const minX=Math.min(...extent.map(p=>p.x))-pad,maxX=Math.max(...extent.map(p=>p.x))+pad,minY=Math.min(...extent.map(p=>p.y))-pad,maxY=Math.max(...extent.map(p=>p.y))+pad;
  const width=Math.max(project.width*.01,Math.min(project.width*3,maxX-minX)),height=Math.max(project.height*.01,Math.min(project.height*3,maxY-minY)),cx=(minX+maxX)/2,cy=(minY+maxY)/2,a=(original.rotation||0)*Math.PI/180,dx=cx*(original.flipX?-1:1),dy=cy*(original.flipY?-1:1);
  return{x:Math.max(-100,Math.min(200,original.x+(dx*Math.cos(a)-dy*Math.sin(a))/project.width*100)),y:Math.max(-100,Math.min(200,original.y+(dx*Math.sin(a)+dy*Math.cos(a))/project.height*100)),w:width/project.width*100,h:height/project.height*100,arrowPoints:pixels.map(p=>({x:(p.x-cx)/width*100+50,y:(p.y-cy)/height*100+50}))};
}
export function simplifyThumbnailArrow(points,tolerance=2){
  if(points.length<2)return points.map(p=>({...p}));
  const distance=(p,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);};
  const reduce=(list,epsilon)=>{let best=epsilon,index=-1;for(let i=1;i<list.length-1;i++){const d=distance(list[i],list[0],list.at(-1));if(d>best){best=d;index=i;}}return index<0?[list[0],list.at(-1)]:[...reduce(list.slice(0,index+1),epsilon).slice(0,-1),...reduce(list.slice(index),epsilon)];};
  let result=points;for(let i=0;i<20;i++){result=reduce(points,tolerance);if(result.length<=32)return result;tolerance*=1.5;}return result.filter((_,i)=>i===0||i===result.length-1||i%Math.ceil(result.length/30)===0);
}
function circleGeometry(points){
  const a=points[0],b=points.reduce((best,p)=>Math.hypot(p.x-a.x,p.y-a.y)>Math.hypot(best.x-a.x,best.y-a.y)?p:best,a),c=points.reduce((best,p)=>Math.abs((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x))>Math.abs((b.x-a.x)*(best.y-a.y)-(b.y-a.y)*(best.x-a.x))?p:best,a);
  const bx=b.x-a.x,by=b.y-a.y,cx=c.x-a.x,cy=c.y-a.y,det=2*(bx*cy-by*cx);if(Math.abs(det)<1e-7*(bx*bx+by*by+cx*cx+cy*cy))return null;
  const x=a.x+(cy*(bx*bx+by*by)-by*(cx*cx+cy*cy))/det,y=a.y+(bx*(cx*cx+cy*cy)-cx*(bx*bx+by*by))/det,radius=Math.hypot(a.x-x,a.y-y);
  const span=Math.max(Math.max(...points.map(p=>p.x))-Math.min(...points.map(p=>p.x)),Math.max(...points.map(p=>p.y))-Math.min(...points.map(p=>p.y)));
  if(!Number.isFinite(radius)||radius<.01||radius>span*12||points.some(p=>Math.abs(Math.hypot(p.x-x,p.y-y)-radius)>Math.max(.75,radius*.035)))return null;
  const area=points.reduce((sum,p,i)=>{const next=points[(i+1)%points.length];return sum+(p.x-x)*(next.y-y)-(p.y-y)*(next.x-x);},0),direction=area>=0?1:-1,angles=[Math.atan2(a.y-y,a.x-x)];
  for(let i=1;i<points.length;i++){let angle=Math.atan2(points[i].y-y,points[i].x-x);while((angle-angles.at(-1))*direction< -1e-8)angle+=direction*Math.PI*2;const change=Math.abs(angle-angles.at(-1));if(points.length>3&&change>Math.PI+.05)return null;angles.push(angle);}
  const sweep=angles.at(-1)-angles[0];if(Math.abs(sweep)>Math.PI*4+.01||Math.abs(sweep)<1e-8)return null;
  const count=Math.min(4096,Math.max(12,Math.ceil(Math.abs(sweep)*radius/2))),result=Array.from({length:count+1},(_,i)=>{const angle=angles[0]+sweep*i/count;return{x:x+Math.cos(angle)*radius,y:y+Math.sin(angle)*radius};});
  result[0]={...points[0]};result[result.length-1]={...points.at(-1)};return result;
}
/** Use one continuous sampled curve for paint, bounds, trimming and tangents. */
export function thumbnailArrowGeometry(l,b){
  const raw=thumbnailArrowLocalPoints(l,b),curve=l.arrowCurve||'circular',spacing=curve==='straight'||curve==='step'?1e-5:Math.max(.5,Math.min(b.w,b.h)*.003),points=[];
  for(let i=0;i<raw.length;i++){
    const p=raw[i],previous=points.at(-1);if(!previous||Math.hypot(p.x-previous.x,p.y-previous.y)>spacing)points.push(p);
    else if(i===raw.length-1&&points.length>1){points.pop();points.push(p);}
  }
  if(points.length===1&&raw.length>1&&Math.hypot(raw.at(-1).x-points[0].x,raw.at(-1).y-points[0].y)>1e-8)points.push(raw.at(-1));
  if(points.length<2)return points;
  if(curve==='straight')return points;
  if(curve==='step'){const result=[points[0]];for(let i=1;i<points.length;i++){const a=points[i-1],p=points[i];if(Math.abs(p.x-a.x)>1e-8)result.push({x:p.x,y:a.y});if(Math.abs(p.y-a.y)>1e-8)result.push(p);}return result;}
  if(points.length===2)return points;
  if(curve==='circular'){const circle=circleGeometry(points);if(circle)return circle;}
  // Centripetal Catmull–Rom avoids cusps when hand-drawn points are unevenly spaced.
  const result=[points[0]];
  for(let i=0;i<points.length-1;i++){
    const p1=points[i],p2=points[i+1],p0=points[i-1]||{x:2*p1.x-p2.x,y:2*p1.y-p2.y},p3=points[i+2]||{x:2*p2.x-p1.x,y:2*p2.y-p1.y},d01=Math.max(1e-5,Math.sqrt(Math.hypot(p1.x-p0.x,p1.y-p0.y))),d12=Math.max(1e-5,Math.sqrt(Math.hypot(p2.x-p1.x,p2.y-p1.y))),d23=Math.max(1e-5,Math.sqrt(Math.hypot(p3.x-p2.x,p3.y-p2.y)));
    const tangent=(a,b,c,first,second)=>({x:((b.x-a.x)/first-(c.x-a.x)/(first+second)+(c.x-b.x)/second)*d12,y:((b.y-a.y)/first-(c.y-a.y)/(first+second)+(c.y-b.y)/second)*d12});
    const m1=tangent(p0,p1,p2,d01,d12),m2=tangent(p1,p2,p3,d12,d23),c1={x:p1.x+m1.x/3,y:p1.y+m1.y/3},c2={x:p2.x-m2.x/3,y:p2.y-m2.y/3},length=Math.hypot(c1.x-p1.x,c1.y-p1.y)+Math.hypot(c2.x-c1.x,c2.y-c1.y)+Math.hypot(p2.x-c2.x,p2.y-c2.y),count=Math.min(512,Math.max(8,Math.ceil(length/2)));
    for(let step=1;step<=count;step++){const t=step/count,s=1-t;result.push({x:s*s*s*p1.x+3*s*s*t*c1.x+3*s*t*t*c2.x+t*t*t*p2.x,y:s*s*s*p1.y+3*s*s*t*c1.y+3*s*t*t*c2.y+t*t*t*p2.y});}
  }
  return result;
}
function trace(ctx,points){ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(const point of points.slice(1))ctx.lineTo(point.x,point.y);}
function head(ctx,p,previous,size,style){
  if(style==='none')return;
  const angle=Math.atan2(p.y-previous.y,p.x-previous.x),c=Math.cos(angle),s=Math.sin(angle),point=(back,side)=>[p.x-c*back-s*side,p.y-s*back+c*side];
  ctx.beginPath();ctx.moveTo(...point(size,size*.52));ctx.lineTo(p.x,p.y);ctx.lineTo(...point(size,-size*.52));
  if(style==='open')ctx.stroke();else{if(style==='chevron')ctx.lineTo(...point(size*.65,0));ctx.closePath();ctx.fill();}
}
export function drawThumbnailArrow(ctx,l,b,unit=1){
  const points=thumbnailArrowGeometry(l,b);if(points.length<2)return;
  const width=(l.arrowWidth??12)*unit,size=(l.arrowHeadSize??34)*unit,color=l.fill==='transparent'?l.stroke:l.fill||'#ffd166',style=l.arrowStyle||'solid';
  const shaft=points.map(p=>({...p})),headStyle=l.arrowHead||'triangle',hasHead=l.arrowEnds!=='none'&&headStyle!=='none',length=points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-points[i].x,p.y-points[i].y),0);
  const trim=(path,amount)=>{while(path.length>1&&amount>0){const end=path.at(-1),previous=path.at(-2),distance=Math.hypot(end.x-previous.x,end.y-previous.y);if(distance<=amount&&path.length>2){path.pop();amount-=distance;}else{const t=Math.min(.95,amount/(distance||1));end.x+=(previous.x-end.x)*t;end.y+=(previous.y-end.y)*t;break;}}};
  if(hasHead){const inset=Math.min(length*(l.arrowEnds==='both'?.35:.7),headStyle==='open'?width*.4:headStyle==='chevron'?size*.6:size*.8);trim(shaft,inset);if(l.arrowEnds==='both'){shaft.reverse();trim(shaft,inset);shaft.reverse();}}
  ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';
  if(style==='dashed')ctx.setLineDash([width*2.5,width*1.6]);else if(style==='dotted')ctx.setLineDash([.1,width*1.8]);
  if(style==='neon'){ctx.shadowColor=color;ctx.shadowBlur=width*1.6;}
  if(style==='ribbon'){ctx.lineWidth=width*1.8;trace(ctx,shaft);ctx.stroke();ctx.strokeStyle='#ffffff66';ctx.lineWidth=width*.22;trace(ctx,shaft);ctx.stroke();ctx.strokeStyle=color;}
  else if(style==='double'){
    const shifted=offset=>shaft.map((p,i)=>{const a=shaft[Math.max(0,i-1)],z=shaft[Math.min(shaft.length-1,i+1)],angle=Math.atan2(z.y-a.y,z.x-a.x);return{x:p.x-Math.sin(angle)*offset,y:p.y+Math.cos(angle)*offset};});
    ctx.lineWidth=Math.max(1,width*.3);for(const offset of [-width*.38,width*.38]){trace(ctx,shifted(offset));ctx.stroke();}
  }else{trace(ctx,shaft);ctx.stroke();}
  ctx.setLineDash([]);ctx.lineWidth=Math.max(2*unit,width*.7);
  const endPrevious=points.at(-2),startPrevious=points[1];
  if(l.arrowEnds!=='none')head(ctx,points.at(-1),endPrevious,size,l.arrowHead||'triangle');
  if(l.arrowEnds==='both')head(ctx,points[0],startPrevious,size,l.arrowHead||'triangle');
  ctx.restore();
}
