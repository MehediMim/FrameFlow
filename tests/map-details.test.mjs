import assert from 'node:assert/strict';
import {mapDetailsOf,validateMapDetails} from '../map-details.mjs';
import {createRelief,shadeRelief} from '../map-relief.mjs';
import {createTopographic} from '../map-topographic.mjs';
import {compileStoryboard} from '../map-storyboard.mjs';
import {storyboardFromProject} from '../map-storyboard-editor.mjs';
import * as E from '../map-engine.mjs';

assert.equal(mapDetailsOf({theme:'paper'}).enabled,false);
assert.equal(mapDetailsOf({theme:'topographic'}).enabled,true,'topographic maps retain their existing detail');
assert.equal(mapDetailsOf({theme:'topographic'}).names,false,'even topographic maps require an explicit choice to load detailed names');
assert.equal(mapDetailsOf({theme:'paper',mapDetails:{enabled:true}}).names,false,'loading geometry never loads names');
assert.equal(mapDetailsOf({theme:'topographic',mapDetails:{enabled:false}}).enabled,false,'explicit preferences override the preset');
for(const value of [null,[],{enabled:1},{names:'yes'},{terrain:'yes'},{opacity:2},{terrainOpacity:NaN}])assert.throws(()=>validateMapDetails(value));
const geo={byName:new Map(),names:[],pick:()=>({features:[]}),hi:{features:[]},cities:[],
  relief:{configure(){},maxZoom:()=>14},imagery:{maxZoom:()=>8},topographic:{maxZoom:()=>14,labels:()=>[]}};
for(const theme of Object.keys(E.THEMES)){
  const p=E.newMapProject();p.theme=theme;p.mapDetails={enabled:true,terrain:true,opacity:.7,terrainOpacity:.6};p.camera.init={lon:179,lat:28,zoom:5,pitch:35,bearing:20};
  E.validateMapProject(JSON.parse(JSON.stringify(p)));
  const requests=E.imageryNeeds(p,geo,1280,720,0),sources=new Set(requests.map(t=>t.src));
  assert.ok(sources.has('topographic'),theme+' can load geographic details');
  assert.ok(sources.has(E.THEMES[theme].relief?'relief':'terrainTexture'),theme+' can show terrain');
  if(E.THEMES[theme].imagery)assert.ok(sources.has('gibs'),'satellite and vector details load together');
  assert.equal(E.mapTileProvider(p,geo),geo.topographic);
  assert.ok(requests.length<=420&&requests.every(t=>t.x>=0&&t.x<2**t.z&&t.y>=0&&t.y<2**t.z),'bounded, wrapped tile plans');
}
const p=E.newMapProject();p.theme='paper';assert.deepEqual(E.imageryNeeds(p,geo,1280,720,0),[],'existing vector maps load no new data');
p.mapDetails={enabled:true,terrain:true,opacity:.75,terrainOpacity:.4};
for(const mode of ['blank','image','coastline','historical1300']){p.mapBackground={mode};assert.deepEqual(E.imageryNeeds(p,geo,1280,720,0),[],'modern data is not loaded into '+mode);}
delete p.mapBackground;
p.mapDetails={enabled:false,names:true};
assert.ok(E.imageryNeeds(p,geo,1280,720,0).some(t=>t.src==='topographic'),'detailed names can load with road geometry off');
p.mapDetails={enabled:true,names:false,terrain:true,opacity:.75,terrainOpacity:.4};
const script=storyboardFromProject(p),restored=compileStoryboard(script,E.newMapProject(),geo).project;
assert.deepEqual(restored.mapDetails,p.mapDetails,'detail settings survive the JSON storyboard roundtrip');
const heights=Float32Array.from({length:64},(_,i)=>500+i%8*200);
const shading=shadeRelief(heights,8,10,400,{textureOnly:true});
assert.ok(shading.every((v,i)=>i%4===3?v===255:v===shading[i-i%4]),'terrain texture is grayscale');
const ocean=shadeRelief(new Float32Array(64).fill(-500),8,10,400,{textureOnly:true});assert.ok(ocean.every((v,i)=>i%4!==3||v===0),'texture leaves ocean colors intact');
let loads=0,renders=0;
const relief=createRelief({load:async()=>{loads++;return {heights,size:8};},render:async(_data,_z,_y,settings)=>({width:8,height:8,revision:++renders,texture:!!settings.textureOnly})});
const elevationTiles=[{src:'relief',z:3,x:1,y:1},{src:'terrainTexture',z:3,x:1,y:1}];
await relief.ready(elevationTiles);assert.equal(loads,1,'base relief and texture share one elevation download');assert.equal(renders,2);
assert.equal(relief.peek('relief',3,1,1).texture,false);assert.equal(relief.peek('terrainTexture',3,1,1).texture,true);
await relief.ready(elevationTiles);assert.equal(renders,2,'styled variants are cached independently');
let imageryReady=false,vectorLoads=0;
const imagery={ready:async tiles=>{assert.equal(tiles[0].src,'gibs');await new Promise(r=>setTimeout(r,5));imageryReady=true;},get:()=>({width:8,height:8}),maxZoom:()=>8};
const combined=createTopographic({relief,imagery,fetcher:async url=>url.endsWith('/planet')?{ok:true,json:async()=>({tiles:['https://tiles.openfreemap.org/test/{z}/{x}/{y}']})}:{ok:true,arrayBuffer:async()=>{vectorLoads++;return new ArrayBuffer(0);}},render:async()=>({image:{width:8,height:8},labels:[]})});
await combined.ready([...elevationTiles,{src:'gibs',z:3,x:1,y:1},{src:'topographic',z:3,x:1,y:1}]);
assert.ok(imageryReady&&vectorLoads===1,'export readiness includes imagery, elevation, texture, and vectors');
assert.equal(combined.get('terrainTexture',3,1,1).texture,true);
console.log('Map details: independent styles, bounded tile plans, terrain texture, shared elevation cache, imagery readiness and JSON roundtrips passed');
