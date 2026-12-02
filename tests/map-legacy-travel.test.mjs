import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as E from '../map-engine.mjs';
import {migrateLegacyTravelAction,LEGACY_TRAVEL_FIELDS} from '../map-legacy-travel.mjs';
import {compileStoryboard} from '../map-storyboard.mjs';
import {storyboardFromProject} from '../map-storyboard-editor.mjs';

const at=(name,lon,lat)=>({kind:'point',name,lon,lat});
const from=at('Paris',2.35,48.85),to=at('Berlin',13.4,52.5);
const legacy=extra=>({id:'airlift',type:'plane',name:'Airlift to Colombo',start:0,dur:240,animDur:120,easing:'easeInOut',from,to,mode:'direct',icon:'plane',size:26,color:'#dd7722',planeColor:'#eeeeee',lift:50,width:3,showLabels:true,...extra});
const geo=E.buildGeo(JSON.parse(readFileSync(new URL('../map-data/countries-50m.json',import.meta.url),'utf8')));
assert.equal(E.ACTION_TYPES.plane,undefined,'removed tool has no action catalogue entry');
assert.equal(E.TRAVEL_ICONS,undefined,'separate icon catalogue is removed');
for(const [icon,glyph] of Object.entries({plane:'airliner',helicopter:'helicopter',rocket:'missile',car:'car',bus:'bus',train:'train',ship:'cargoShip',person:'traveler',bicycle:'bicycle',money:'tradeCoins'})){
  const original=legacy({icon}),snapshot=structuredClone(original),p=E.newMapProject();
  p.actions=[original];p.shots=[E.makeShot('followPlane',0,{planeId:'airlift',dur:240,zoom:5})];
  E.validateMapProject(p);const a=p.actions[0];
  assert.equal(p.actions.length,1,'conversion keeps one layer');
  assert.equal(a.id,'airlift');assert.equal(a.name,original.name);assert.equal(a.type,'object');assert.equal(a.glyph,glyph);
  assert.equal(a.size,1);assert.equal(a.color,'#eeeeee');assert.equal(a.mode,'move');
  assert.equal(a.start,0);assert.equal(a.dur,240);assert.equal(a.animDur,120);assert.deepEqual(a.place,from);assert.deepEqual(a.to,to);
  for(const field of LEGACY_TRAVEL_FIELDS)assert.equal(a[field],undefined,field+' is retired');
  assert.deepEqual(original,snapshot,'migration does not mutate the supplied old layer');
  const view={cx:E.lonToX(0)},begin=E.objectLocationAt(view,geo,a,0),end=E.objectLocationAt(view,geo,a,120);
  assert.ok(Math.abs(E.xToLon(begin.X)-from.lon)<1e-6);assert.ok(Math.abs(E.xToLon(end.X)-to.lon)<1e-6);
  const camera=E.cameraAt(p,geo,1280,720,180);
  assert.ok(Math.abs(E.xToLon(camera.cx)-to.lon)<1e-6,'linked follow camera still follows the converted layer');
  const again=E.validateMapProject(JSON.parse(JSON.stringify(p)));assert.deepEqual(again,p,'conversion is idempotent');
}
const path=[{lon:1,lat:40},{lon:3,lat:42},{lon:5,lat:43}];
const p=E.newMapProject();p.actions=[legacy({mode:'path',path,sourceStart:0,sourceDur:300,start:60,dur:90,animDur:180})];
E.validateMapProject(p);assert.deepEqual(p.actions[0].path,path);assert.equal(p.actions[0].sourceStart,0);assert.equal(p.actions[0].sourceDur,300);
const saved=storyboardFromProject(p),restored=compileStoryboard(saved,E.newMapProject(),geo).project;
assert.deepEqual(restored.actions,p.actions,'native exports retain migrated objects and split timing');
for(const raw of [
  {duration:10,layers:[legacy()]},
  {duration:10,scenes:[{start:0,end:10,panel:false,actions:[{type:'plane',from:'Paris',to:'Berlin',options:{icon:'money',size:26,planeColor:'#ffd166'}}]}]},
]){
  const built=compileStoryboard(raw,E.newMapProject(),geo).project;
  assert.equal(built.actions[0].type,'object');assert.equal(built.actions.length,1);assert.equal(built.actions[0].icon,undefined);
}
assert.equal(E.makeAction('plane',0,{icon:'ship'}).type,'object','legacy factory input creates an object');
assert.ok(E.demoMapProject().actions.every(a=>a.type!=='plane'),'demo uses regular objects');
for(const extra of [{icon:'invalid'},{mode:'stay'},{size:NaN},{from:null},{to:null}]){
  const p=E.newMapProject();p.actions=[legacy(extra)];assert.throws(()=>E.validateMapProject(p));
}
assert.equal(migrateLegacyTravelAction({type:'object'}).type,'object');
console.log('Legacy travel removal: icon mapping, one-layer conversion, routes, camera links, split clocks, native imports, exports, validation and idempotence passed');
