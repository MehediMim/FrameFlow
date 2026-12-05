import assert from 'node:assert/strict';
import { THUMBNAIL_ELEMENTS,thumbnailElementDefaults,thumbnailRandom } from '../thumbnail-elements.mjs';
import { newThumbnailProject,thumbnailLayer,validateThumbnailProject,hitThumbnailLayer } from '../thumbnail-project.mjs';

for(const [key,spec] of Object.entries(THUMBNAIL_ELEMENTS)){
  const project=newThumbnailProject('blank'),layer=thumbnailLayer(spec.group==='textures'?'texture':'element',thumbnailElementDefaults(key));
  project.layers.push(layer);
  assert.deepEqual(validateThumbnailProject(JSON.parse(JSON.stringify(project))),project,`${key} remains editable after saving`);
  assert.equal(layer.locked,['textures','shades'].includes(spec.group),'full-canvas textures and shades start locked');
}
const sequence=seed=>{const random=thumbnailRandom(seed);return Array.from({length:20},()=>random());};
assert.deepEqual(sequence(217),sequence(217),'variation is repeatable');
assert.notDeepEqual(sequence(217),sequence(218),'changing variation produces different ink');
assert.ok(sequence(0).every(n=>n>=0&&n<1));
assert.throws(()=>thumbnailElementDefaults('unknown'));
assert.throws(()=>thumbnailElementDefaults('toString'));
for(const extra of [{element:'unknown'},{element:'toString'},{element:'dry-brush'},{seed:NaN},{seed:-1},{seed:1.5},{seed:1e9},{textureDensity:0},{textureScale:5},{blendMode:'destination-out'},{flipX:1},{roughness:2},{elementWeight:0},{fill:'red'},{locked:'yes'}]){
  const project=newThumbnailProject('blank');project.layers=[{...thumbnailLayer('texture'),...extra}];
  assert.throws(()=>validateThumbnailProject(project),JSON.stringify(extra));
}
const project=newThumbnailProject('blank'),text=thumbnailLayer('text'),texture=thumbnailLayer('texture');
project.layers=[text,texture];
assert.equal(hitThumbnailLayer(project,640,360),text,'locked full-canvas textures do not intercept text selection');
texture.locked=false;assert.equal(hitThumbnailLayer(project,640,360),texture,'unlocked textures can be moved directly');
texture.visible=false;assert.equal(hitThumbnailLayer(project,640,360),text,'hiding textures restores selection');
text.locked=true;assert.equal(hitThumbnailLayer(project,640,360),null,'locked text cannot move accidentally');
console.log('Thumbnail elements: library roundtrips, deterministic variations, validation and locked-layer selection passed');
const {thumbnailArrowDefaults,thumbnailArrowLocalPoints,fitThumbnailArrow,simplifyThumbnailArrow}=await import('../thumbnail-arrows.mjs');
const {copyThumbnailProject,copyThumbnailLayer}=await import('../thumbnail-project.mjs');
const arrow=thumbnailLayer('arrow',{...thumbnailArrowDefaults('curved-arrow'),rotation:37,flipX:true,x:47,y:62,w:34,h:28});
const arrowProject=newThumbnailProject('blank');arrowProject.layers=[arrow];
const history=copyThumbnailProject(arrowProject),duplicate=copyThumbnailLayer(arrow);duplicate.arrowPoints[0].x=90;assert.notEqual(arrow.arrowPoints[0].x,90);arrow.arrowPoints[1].y=25;assert.notEqual(history.layers[0].arrowPoints[1].y,25,'arrow control points have independent history snapshots');
const world=(l,points)=>{const a=l.rotation*Math.PI/180,b={w:l.w/100*1280,h:l.h/100*720};return thumbnailArrowLocalPoints({...l,arrowPoints:points},b).map(p=>({x:l.x/100*1280+p.x*Math.cos(a)-p.y*Math.sin(a),y:l.y/100*720+p.x*Math.sin(a)+p.y*Math.cos(a)}));};
const freePoints=[{x:-25,y:80},{x:35,y:-30},{x:140,y:55}],beforePoints=world(arrow,freePoints),fitted={...arrow,...fitThumbnailArrow(arrowProject,arrow,freePoints)},afterPoints=world(fitted,fitted.arrowPoints);
assert.ok(beforePoints.every((p,i)=>Math.hypot(p.x-afterPoints[i].x,p.y-afterPoints[i].y)<1e-7),'editing beyond the old frame preserves rotated and flipped world positions');
assert.ok(fitted.arrowPoints.every(p=>p.x>=0&&p.x<=100&&p.y>=0&&p.y<=100));
const sketch=Array.from({length:256},(_,i)=>({x:i*5,y:80+Math.sin(i*.13)*60})),simplified=simplifyThumbnailArrow(sketch,2);assert.ok(simplified.length>=2&&simplified.length<=32);assert.deepEqual(simplified[0],sketch[0]);assert.deepEqual(simplified.at(-1),sketch.at(-1));
for(const extra of [{arrowPoints:[]},{arrowPoints:[{x:0,y:0}]},{arrowPoints:[{x:0,y:NaN},{x:100,y:50}]},{arrowPoints:Array.from({length:33},()=>({x:50,y:50}))},{arrowStyle:'toString'},{arrowCurve:'unknown'},{arrowHead:'unknown'},{arrowEnds:'middle'},{arrowWidth:0},{arrowHeadSize:121},{objectGlow:61},{objectBlur:-1},{objectShadow:'yes'},{objectShadowOpacity:2},{objectGlowColor:'red'}]){
  const project=newThumbnailProject('blank');project.layers=[thumbnailLayer('arrow',extra)];assert.throws(()=>validateThumbnailProject(project),JSON.stringify(extra));
}
console.log('Editable arrows: cloned points, rotated/flipped geometry, sketch simplification, persistence and effect validation passed');
const {drawThumbnailArrow}=await import('../thumbnail-arrows.mjs');
const paths=[],drawing={save(){},restore(){},setLineDash(){},beginPath(){paths.push([]);},moveTo(x,y){paths.at(-1).push([x,y]);},lineTo(x,y){paths.at(-1).push([x,y]);},stroke(){},fill(){},closePath(){}};
drawThumbnailArrow(drawing,{arrowPoints:[{x:90,y:50},{x:10,y:50}],arrowCurve:'step',arrowWidth:10,arrowHeadSize:25,fill:'#ffffff'},{w:100,h:100});
assert.ok(paths.at(-1)[0][0]>paths.at(-1)[1][0],'horizontal right-angle paths point the arrowhead in the travel direction');
const {thumbnailArrowGeometry}=await import('../thumbnail-arrows.mjs');
for(const points of [[{x:25,y:50},{x:50,y:10},{x:75,y:50}],[{x:75,y:50},{x:50,y:90},{x:25,y:50},{x:50,y:10},{x:75,y:50}]]){
  const geometry=thumbnailArrowGeometry({arrowCurve:'circular',arrowPoints:points},{w:800,h:500});
  assert.ok(geometry.length>100);assert.ok(geometry.every(p=>Math.abs(Math.hypot(p.x,p.y)-200)<1e-7),'round paths follow a true circle');
  assert.ok(geometry.slice(1).every((p,i)=>Math.hypot(p.x-geometry[i].x,p.y-geometry[i].y)<=2.01),'circular sampling stays continuous');
}
const uneven=[{x:5,y:80},{x:5.01,y:80},{x:30,y:10},{x:45,y:90},{x:45,y:90},{x:85,y:15}];
const smooth=thumbnailArrowGeometry({arrowCurve:'smooth',arrowPoints:uneven},{w:800,h:500});assert.ok(smooth.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));assert.ok(smooth.slice(1).every((p,i)=>Math.hypot(p.x-smooth[i].x,p.y-smooth[i].y)<7),'uneven hand-drawn points do not split the stroke');
assert.deepEqual(smooth,thumbnailArrowGeometry({arrowCurve:'smooth',arrowPoints:[uneven[0],uneven[2],uneven[3],uneven[5]]},{w:800,h:500}),'tiny duplicate hand movements do not create sharp kinks');
const nearLine=thumbnailArrowGeometry({arrowCurve:'circular',arrowPoints:[{x:10,y:50},{x:50,y:50.00001},{x:90,y:50}]},{w:800,h:500});assert.ok(nearLine.every(p=>Math.abs(p.x)<400&&Math.abs(p.y)<1),'almost-straight paths do not become enormous circular loops');
assert.deepEqual(thumbnailArrowGeometry({arrowCurve:'step',arrowPoints:[{x:0,y:0},{x:100,y:100}]},{w:100,h:100}),[{x:-50,y:-50},{x:50,y:-50},{x:50,y:50}]);
console.log('Circular arcs, complete loops, stable smoothing, connected samples and curve bounds passed');
