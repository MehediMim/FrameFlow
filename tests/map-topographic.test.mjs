import assert from 'node:assert/strict';
import {decodeVectorTile,renderTopographicTile,createTopographic} from '../map-topographic.mjs';
import {elevationContours,validateRelief} from '../map-relief.mjs';
import {atlasLabelSettings,validateAtlasLabels,regionLabelsEnabled} from '../map-atlas-labels.mjs';
import * as E from '../map-engine.mjs';

const uint=n=>{const out=[];do{const b=n%128;n=Math.floor(n/128);out.push(b+(n?128:0));}while(n);return out;};
const bytes=(field,b)=>[...uint(field*8+2),...uint(b.length),...b];
const string=(field,s)=>bytes(field,[...new TextEncoder().encode(s)]);
const number=(field,n)=>[...uint(field*8),...uint(n)];
const fixtureLayer=(name,type,commands,properties)=>{
  const keys=Object.keys(properties),values=Object.values(properties);
  const tags=keys.flatMap((_,i)=>[i,i]);
  const feature=[...bytes(2,tags.flatMap(uint)),...number(3,type),...bytes(4,commands.flatMap(uint))];
  return bytes(3,[...string(1,name),...bytes(2,feature),...keys.flatMap(k=>string(3,k)),...values.flatMap(v=>bytes(4,typeof v==='number'?number(5,v):string(1,v))),...number(5,4096),...number(15,2)]);
};
const fixture=new Uint8Array([
  ...fixtureLayer('transportation',2,[9,100,100,18,2000,0,0,2000],{class:'primary'}),
  ...fixtureLayer('place',1,[9,4096,4096],{name:'Chamonix · シャモニー',class:'town',rank:2}),
  ...fixtureLayer('water',3,[9,100,100,26,1000,0,0,1000,999,0,15],{class:'lake'}),
]);
const layers=decodeVectorTile(fixture);
assert.deepEqual([...layers.keys()],['transportation','place','water']);
assert.equal(layers.get('place').features[0].properties.name,'Chamonix · シャモニー');
assert.equal(layers.get('place').features[0].properties.rank,2);
assert.deepEqual(layers.get('transportation').features[0].paths,[[[50,50],[1050,50],[1050,1050]]]);
const ring=layers.get('water').features[0].paths[0];assert.deepEqual(ring.at(-1),ring[0],'polygon closes');
assert.throws(()=>decodeVectorTile(fixture.subarray(0,fixture.length-1)),/Truncated/);
assert.throws(()=>decodeVectorTile(new Uint8Array([26,255])),/Truncated/);
const paints=[];
const context=new Proxy({scale(){},setLineDash(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){paints.push('fill');},stroke(){paints.push('stroke');}},{set:(o,k,v)=>{o[k]=v;return true;}});
const tile=renderTopographicTile(layers,12,()=>({getContext:()=>context}));
assert.equal(tile.labels[0].text,'Chamonix · シャモニー');assert.equal(tile.labels[0].x,.5);assert.equal(tile.labels[0].y,.5);
assert.equal(tile.labels[0].settlement,true,'town names are identified separately from geographic names');
for(const kind of ['state','province','region','district','municipality']){
  const admin=renderTopographicTile(decodeVectorTile(new Uint8Array(fixtureLayer('place',1,[9,4096,4096],{name:'Uttar Pradesh',class:kind}))),6,()=>({getContext:()=>context}));
  assert.equal(admin.labels[0].administrative,true,kind+' is an administrative name');assert.equal(admin.labels[0].settlement,false);
}
assert.ok(paints.includes('stroke')&&paints.includes('fill'),'water and roads are rendered');
assert.ok(!paints.includes('text'),'no text is baked into the terrain tile');

const slope=new Float32Array([0,100,200,0,100,200,0,100,200]);
const contours=elevationContours(slope,3,50);
assert.ok(contours.length>0);assert.ok(contours.every(s=>s.level>0&&s.level%50===0));
assert.ok(contours.filter(s=>s.level===50).every(s=>s.a[0]===1&&s.b[0]===1),'contours interpolate measured heights');
assert.deepEqual(elevationContours(new Float32Array(9).fill(-10),3,50),[],'no land contours in oceans');
assert.deepEqual(elevationContours(new Float32Array(9).fill(100),3,50),[],'flat land has no fabricated lines');
assert.throws(()=>elevationContours(slope,3,0));
for(const settings of [{contours:1},{contourInterval:0},{contourOpacity:2},{contourColor:'bad'}])assert.throws(()=>validateRelief(settings));
for(const settings of [{visible:1},{roadNames:1},{naturalNames:'yes'},{regions:'false'},{topographicCities:'false'},{baseOpacity:NaN},{baseOpacity:2},{baseOpacity:-1}])assert.throws(()=>validateAtlasLabels(settings));
assert.equal(atlasLabelSettings().baseOpacity,1,'existing projects retain original label opacity');
assert.equal(atlasLabelSettings().topographicCities,true,'existing topographic projects retain city names');
assert.equal(regionLabelsEnabled({theme:'topographic',atlasLabels:{topographicCities:false}}),false,'saved city-off maps also hide administrative names unless overridden');
assert.equal(regionLabelsEnabled({theme:'topographic',atlasLabels:{topographicCities:false,regions:true}}),true,'region names have an independent override');
assert.equal(regionLabelsEnabled({theme:'earth',area:{cities:false}}),false,'legacy detailed-country region visibility is preserved');
let requests=0,metadata=0,running=0,peak=0,rendered=0;
const relief={ready:async tiles=>{assert.ok(tiles.every(t=>t.src==='relief'));},configure(){},maxZoom:()=>14,failedCount:()=>0};
const provider=createTopographic({relief,limit:10,concurrency:2,fetcher:async url=>{
  if(url.endsWith('/planet')){metadata++;return {ok:true,json:async()=>({tiles:['https://tiles.openfreemap.org/fixture/{z}/{x}/{y}.pbf']})};}
  requests++;peak=Math.max(peak,++running);await new Promise(r=>setTimeout(r,2));running--;return {ok:true,arrayBuffer:async()=>fixture.buffer};
},render:async data=>{rendered++;return {image:{width:512,height:512},labels:renderTopographicTile(data,12,()=>({getContext:()=>context})).labels};}});
const tiles=[0,1,2,3].map(x=>({src:'topographic',z:3,x,y:2}));
await provider.ready([...tiles,{src:'relief',z:3,x:1,y:1}]);
assert.equal(requests,4);assert.equal(metadata,1);assert.ok(peak<=2);assert.equal(provider.failedCount(),0);
assert.equal(provider.labels(3,0,2)[0].text,'Chamonix · シャモニー');
await provider.ready(tiles);assert.equal(requests,4);assert.equal(rendered,4,'cached geometry survives opacity changes');
await assert.rejects(provider.ready(tiles,()=>true),{name:'AbortError'});
const offline=createTopographic({fetcher:async()=>{throw Error('offline');}});await offline.ready(tiles);assert.equal(offline.failedCount(),4);assert.equal(offline.get('topographic',3,0,2),null);

const geo=E.buildGeo({transform:{scale:[1,1],translate:[0,0]},arcs:[[[-20,-15],[40,0],[0,30],[-40,0],[0,-30]]],objects:{countries:{geometries:[{type:'Polygon',properties:{name:'Testland'},arcs:[[0]]}]}}});
geo.relief=relief;geo.topographic=provider;
const p=E.newMapProject();p.theme='topographic';p.graticule=false;p.camera.init={lon:0,lat:0,zoom:3,pitch:0,bearing:0};
E.validateMapProject(JSON.parse(JSON.stringify(p)));
const needed=E.imageryNeeds(p,geo,640,360,0);
assert.ok(needed.some(t=>t.src==='relief')&&needed.some(t=>t.src==='topographic'),'exports wait for both elevation and roads');
for(const cam of [{lon:179,zoom:2,pitch:0,bearing:0},{lon:-179,zoom:9,pitch:60,bearing:40},{lon:0,zoom:14,pitch:35,bearing:70}]){
  p.camera.init={lat:30,...cam};const requests=E.imageryNeeds(p,geo,1280,720,0);
  assert.ok(requests.length>0&&requests.length<=280,'both tile grids are bounded');
  assert.ok(requests.every(t=>t.z<=14&&t.x>=0&&t.x<2**t.z&&t.y>=0&&t.y<2**t.z),'indices wrap at the dateline and respect source limits');
}
p.camera.init={lon:0,lat:0,zoom:3,pitch:0,bearing:0};
assert.equal(E.mapTileProvider(p,geo),provider);
assert.ok(E.terrainSettingsOf(p).contours,'topographic theme enables contours by default');
const namesGeo={...geo,topographic:{maxZoom:()=>0,labels:()=>[
  {x:.5,y:.5,text:'Town',kind:'town',settlement:true,rank:1,size:11},
  {x:.51,y:.5,text:'Village',kind:'village',settlement:true,rank:2,size:9},
  {x:.52,y:.5,text:'Mountain',kind:'mountain_peak',settlement:false,rank:3,size:9},
  {x:.53,y:.5,text:'River',kind:'water_name',settlement:false,rank:4,size:9},
  {x:.54,y:.5,text:'Road',kind:'transportation_name',settlement:false,rank:5,size:9},
  {x:.55,y:.5,text:'Native country',kind:'country',settlement:false,rank:1,size:16},
  {x:.56,y:.5,text:'Native ocean',kind:'ocean',water:true,settlement:false,rank:1,size:13},
  {x:.57,y:.5,text:'Uttar Pradesh',kind:'state',administrative:true,settlement:false,rank:6,size:9},
]}};
p.atlasLabels={declutter:false,topographicCities:true,roadNames:true,naturalNames:true};
const view=E.makeView({cx:.5,cy:.5,zoom:3,pitch:0,bearing:0},640,360);
assert.deepEqual(E.topographicMapLabels(p,namesGeo,view),[],'road detail never enables map names implicitly');
p.mapDetails={names:true};
assert.deepEqual(E.topographicMapLabels(p,namesGeo,view).map(l=>l.text),['Town','Village','Mountain','River','Road','Uttar Pradesh']);
p.atlasLabels.topographicCities=false;
assert.deepEqual(E.topographicMapLabels(p,namesGeo,view).map(l=>l.text),['Mountain','River','Road'],'hide settlements independently of other topographic names');
p.atlasLabels.regions=true;
assert.ok(E.topographicMapLabels(p,namesGeo,view).some(l=>l.text==='Uttar Pradesh'),'explicitly show provinces while cities stay hidden');
p.atlasLabels.regions=false;p.atlasLabels.topographicCities=true;
assert.deepEqual(E.topographicMapLabels(p,namesGeo,view).map(l=>l.text),['Town','Village','Mountain','River','Road'],'hide administrative names independently of cities');
p.atlasLabels.topographicCities=false;
p.atlasLabels.roadNames=false;p.atlasLabels.naturalNames=false;
assert.deepEqual(E.topographicMapLabels(p,namesGeo,view),[],'all disabled categories leave no stray names');
p.atlasLabels.roadNames=true;
assert.deepEqual(E.topographicMapLabels(p,namesGeo,view).map(l=>l.text),['Road'],'road names have their own switch');
p.atlasLabels.roadNames=false;p.atlasLabels.naturalNames=true;
assert.deepEqual(E.topographicMapLabels(p,namesGeo,view).map(l=>l.text),['Mountain','River'],'natural names have their own switch');
const saved=JSON.parse(JSON.stringify(p));E.validateMapProject(saved);assert.equal(saved.atlasLabels.topographicCities,false);
// Render the base-label controls against actual map geometry without a DOM.
delete geo.relief;delete geo.topographic;p.theme='earth';p.atlasLabels={countries:true,declutter:false,scaleMode:'fixed',baseOpacity:1};
p.actions=[E.makeAction('label',0,{text:'Custom caption',place:{kind:'point',lon:0,lat:0},dur:120,labelPlacement:'map'})];
const state={globalAlpha:1,letterSpacing:'0px'},stack=[];
const mock=new Proxy(state,{get(o,k){if(k in o)return o[k];if(k==='canvas')return undefined;if(k==='save')return ()=>stack.push({...o});if(k==='restore')return ()=>Object.assign(o,stack.pop());if(k==='measureText')return text=>({width:text.length*8});if(k.startsWith('create'))return ()=>({addColorStop(){}});return ()=>{};},set(o,k,v){o[k]=v;return true;}});
const labels=()=>E.drawMap(mock,640,360,p,100,geo).labels;
const before=labels(),country=before.find(l=>l.text==='Testland'),custom=before.find(l=>l.text==='Custom caption');assert.ok(country&&custom);
p.atlasLabels.baseOpacity=.25;const faded=labels();assert.equal(faded.find(l=>l.text==='Testland').alpha,country.alpha*.25);assert.equal(faded.find(l=>l.text==='Custom caption').alpha,custom.alpha);
p.atlasLabels.visible=false;assert.deepEqual(labels().map(l=>l.text),['Custom caption'],'master switch preserves added labels');
p.atlasLabels.visible=true;p.atlasLabels.baseOpacity=0;assert.deepEqual(labels().map(l=>l.text),['Custom caption'],'zero opacity omits base names');
console.log('Topographic vectors, measured contours, tile caching/concurrency, export planning, label visibility and independent opacity passed');
