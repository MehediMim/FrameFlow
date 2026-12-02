import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileStoryboard,parseStoryboard,storyboardSeconds,storyboardLocation} from '../map-storyboard.mjs';
import {buildGeo,newMapProject,validateMapProject,objectLocationAt,cameraAt} from '../map-engine.mjs';
import {objectPoseAt} from '../map-object-keys.mjs';
import {sceneYearAt} from '../map-scene-panel.mjs';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const geo=buildGeo(JSON.parse(read('map-data/countries-50m.json')));
const base=newMapProject(),snapshot=JSON.stringify(base);
const input=parseStoryboard(read('examples/storyboard-4-minutes.json'));
const {project:p,warnings,scenes}=compileStoryboard(input,base,geo);
assert.equal(JSON.stringify(base),snapshot,'compilation cannot mutate the current edit');
assert.equal(p.frames,7200);assert.equal(p.fps,30);assert.equal(p.shots.length,1);assert.equal(p.shots[0].dur,7200);
assert.deepEqual(warnings,[]);assert.equal(scenes.length,5);
assert.ok(p.actions.every(a=>a.start>=0&&a.start+a.dur<=p.frames));
assert.equal(p.storyboard.scenes[0].narration,input.scenes[0].narration);
assert.deepEqual(p.storyboard.source,input);validateMapProject(JSON.parse(JSON.stringify(p)));
const advancing=p.actions.find(a=>a.name==='The advance · units');
assert.equal(advancing.start,900);assert.equal(advancing.dur,1800);assert.equal(advancing.mode,'path');assert.equal(advancing.path.length,3);
assert.equal(advancing.count,8);assert.equal(advancing.label,'12,000 troops');assert.equal(advancing.color,'#c75c4b');
const from=objectLocationAt({cx:.5},geo,advancing,900),to=objectLocationAt({cx:.5},geo,advancing,2700);
assert.ok(from.X<to.X,'the imported force moves east along the route');
const defending=p.actions.find(a=>a.name==='Defending force');
assert.equal(objectPoseAt(defending,4000).damageState,'intact');assert.equal(objectPoseAt(defending,4100).damageState,'damaged');assert.equal(objectPoseAt(defending,4360).damageState,'destroyed');
const cannon=p.actions.find(a=>a.name==='Cannon exchange');assert.equal(cannon.start,3300);assert.equal(cannon.dur,750);assert.equal(cannon.attackTargeted,true);
const territory=p.actions.find(a=>a.name==='New control');assert.equal(territory.start,4500);assert.equal(territory.animDur,360);assert.equal(territory.highlightAnimation,'left');
const close=cameraAt(p,geo,p.width,p.height,4499);assert.ok(close.zoom>6.3,'camera zooms throughout the battle view');
assert.ok(close.bearing>39,'battle camera orbits instead of holding');
assert.equal(objectPoseAt(advancing,900).size,.75);assert.equal(objectPoseAt(advancing,2699).size,1.25);
assert.ok(objectPoseAt(advancing,1800).size>.75&&objectPoseAt(advancing,1800).size<1.25,'object resizing interpolates');
const follow=cameraAt(p,geo,p.width,p.height,1800),position=objectLocationAt({cx:follow.cx},geo,advancing,1800);
assert.ok(Math.abs(follow.cx-position.X)<1e-5&&Math.abs(follow.cy-position.Y)<1e-5,'follow camera centers the traveling force');
const edited=structuredClone(p),editedForce=edited.actions.find(a=>a.id===advancing.id);editedForce.path[1].lat+=5;
const editedCamera=cameraAt(edited,geo,p.width,p.height,1800),editedPosition=objectLocationAt({cx:editedCamera.cx},geo,editedForce,1800);
assert.ok(Math.abs(editedCamera.cy-editedPosition.Y)<1e-5,'follow stays linked when an imported route is edited');
assert.ok(p.actions.filter(a=>a.type==='scene').every(a=>a.showYear===false),'years are never invented for undated scenes');
const text=compileStoryboard(read('examples/storyboard-4-minutes.txt'),base,geo);assert.equal(text.project.frames,7200);assert.equal(text.scenes.length,5);assert.deepEqual(text.warnings,[]);validateMapProject(text.project);

assert.equal(storyboardSeconds('04:00'),240);assert.equal(storyboardSeconds('1:02:03.5'),3723.5);assert.equal(storyboardSeconds(2.25),2.25);
assert.throws(()=>storyboardSeconds('00:99'),/valid video timestamp/);assert.throws(()=>storyboardSeconds(-1));
assert.equal(storyboardLocation('paris',geo).kind,'city');assert.equal(storyboardLocation('france',geo).name,'France');assert.equal(storyboardLocation('23.8, 90.4',geo).lon,90.4);
assert.throws(()=>storyboardLocation('Atlantis',geo),/unknown or ambiguous/);assert.throws(()=>storyboardLocation({lat:91,lon:0},geo),/latitude/);
assert.throws(()=>parseStoryboard('{bad json}'),/Invalid JSON/);assert.throws(()=>parseStoryboard('duration: 04:00\nduration: 05:00'),/duplicate/);assert.throws(()=>parseStoryboard('Then attack Berlin'),/Line 1/);
const minimal={duration:240,scenes:[{start:0,end:240,title:'Example',panel:false,actions:[{type:'object',unit:'soldier',place:'Paris'}]}]};
const invalid=(change,pattern)=>{const raw=structuredClone(minimal);change(raw);assert.throws(()=>compileStoryboard(raw,base,geo),pattern);assert.equal(JSON.stringify(base),snapshot);};
invalid(r=>r.scenes[0].end=241,/Scene 1.*timing/);
invalid(r=>r.scenes[0].actions[0].end=300,/Scene 1 action 1.*timing/);
invalid(r=>r.scenes[0].actions[0].animateFor=241,/animateFor/);
invalid(r=>r.scenes[0].actions[0].count=1000,/count must be between/i);
invalid(r=>r.scenes[0].actions[0].unit='imaginaryTank',/unknown unit/);
invalid(r=>r.scenes[0].actions[0].place='Atlantis',/Scene 1 action 1 place/);
invalid(r=>r.scenes[0].actions[0].options={start:500},/unknown field/);
invalid(r=>r.scenes[0].actions[0].options={size:-2},/Invalid size/);
invalid(r=>r.scenes[0].actions[0].keys=[{at:241,values:{damageState:'destroyed'}}],/key must be inside/);
invalid(r=>r.scenes[0].typo='ignored?',/unknown field/);
invalid(r=>r.fps=25,/fps must be/);
invalid(r=>r.scenes[0].actions=Array.from({length:201},()=>({type:'pin',place:'Paris'})),/up to 200/);
invalid(r=>{r.scenes=[{start:0,end:120,camera:{target:'Paris',duration:100}},{start:30,end:90,camera:{target:'Berlin'}}];},/camera motion overlaps/);
const gaps=compileStoryboard({duration:'4:00',scenes:[{start:20,end:40,title:'Short scene'}]},base,geo);assert.equal(gaps.warnings.length,2);
for(const fps of [24,60]){const q=compileStoryboard({...minimal,fps},base,geo).project;assert.equal(q.frames,240*fps);assert.equal(q.actions[0].dur,240*fps);validateMapProject(q);}
const history=compileStoryboard({duration:10,scenes:[{start:0,end:10,year:1500,endYear:1550,title:'Changing years'}]},base,geo).project.actions[0];assert.equal(history.showYear,true);assert.equal(sceneYearAt(history,299),1550);
const mixed=compileStoryboard({duration:10,scenes:[{start:0,end:10,panel:false,actions:[{type:'army',place:'Paris',units:[{glyph:'cavalry',count:3,color:'#c75c4b'},{glyph:'cannon',count:2,color:'#507cb6'}]}]}]},base,geo).project;
assert.equal(mixed.actions[0].glyph,'army');assert.equal(mixed.actions[0].armyUnits.length,2);validateMapProject(mixed);
const animated=compileStoryboard(minimal,base,geo).project;
assert.equal(animated.actions[0].autoObjectKey,true);
assert.notEqual(objectPoseAt(animated.actions[0],0).size,objectPoseAt(animated.actions[0],7199).size,'objects resize by default');
assert.notEqual(cameraAt(animated,geo,1280,720,900).zoom,cameraAt(animated,geo,1280,720,1800).zoom,'camera keeps moving after establishing the scene');
const scripted=compileStoryboard({...minimal,motion:'none'},base,geo).project;
assert.equal(scripted.actions[0].objectKeys,undefined);assert.deepEqual(cameraAt(scripted,geo,1280,720,900),cameraAt(scripted,geo,1280,720,1800));
const subtle=compileStoryboard({...minimal,motion:'subtle'},base,geo).project;
assert.ok(objectPoseAt(subtle.actions[0],7199).size-objectPoseAt(subtle.actions[0],0).size<objectPoseAt(animated.actions[0],7199).size-objectPoseAt(animated.actions[0],0).size);
const continuing=compileStoryboard({duration:30,scenes:[{start:0,end:30,camera:{target:'Paris',zoom:5,duration:5}}]},base,geo).project;
assert.notEqual(cameraAt(continuing,geo,1280,720,300).zoom,cameraAt(continuing,geo,1280,720,600).zoom,'a short scripted zoom continues drifting');
const precise=compileStoryboard({duration:20,motion:'none',scenes:[{start:0,end:20,panel:false,camera:{keys:[{at:0,target:'Paris',zoom:3},{at:10,target:'Berlin',zoom:6},{at:19,zoom:4,easing:'linear'}]},actions:[{type:'object',place:'Paris',sizeFrom:.5,sizeTo:2}]}]},base,geo).project;
assert.equal(cameraAt(precise,geo,1280,720,300).zoom,6);assert.equal(objectPoseAt(precise.actions[0],599).size,2);
for(const size of [.2,8,20]){const raw=structuredClone(minimal);raw.scenes[0].actions[0].size=size;validateMapProject(compileStoryboard(raw,base,geo).project);}
invalid(r=>r.motion='chaos',/cinematic, subtle or none/);
invalid(r=>r.scenes[0].actions[0].sizeTo=9,/animated size/);
invalid(r=>r.scenes[0].camera={mode:'shake'},/unknown camera mode/);
invalid(r=>r.scenes[0].camera={mode:'follow'},/follow camera needs/);
invalid(r=>r.scenes[0].camera={keys:[{at:10,zoom:3},{at:5,zoom:4}]},/ordered/);
invalid(r=>r.scenes[0].camera={keys:[{at:241,zoom:3}]},/inside the scene/);
invalid(r=>r.scenes[0].camera={zoom:20},/invalid camera zoom/);
// World-state layers outlive individual camera shots without duplicated units.
const continuity=compileStoryboard({duration:24,fps:30,motion:'none',scenes:[
  {start:0,end:24,type:'custom',motion:'none',panel:false,actions:[
    {id:'lasting-force',type:'object',unit:'cavalry',from:'Paris',to:'Brussels',movement:{start:0,end:4},options:{size:.5,sizeMode:'map',sizeZoom:5,exit:'fade'}},
    {id:'old-owner',type:'highlight',target:'Belgium',start:0,end:8,animateFor:1,color:'#4477aa'},
    {id:'new-owner',type:'highlight',target:'Belgium',start:6,end:24,animateFor:2,color:'#b64c42',options:{highlightAnimation:'left'}}
  ]},
  {start:0,end:12,type:'custom',panel:false,camera:{target:'Brussels',zoom:6,duration:4}},
  {start:12,end:24,type:'custom',panel:false,camera:{target:'Berlin',zoom:5,duration:4}}
]},base,geo).project;
const lasting=continuity.actions.find(a=>a.id==='lasting-force'),newOwner=continuity.actions.find(a=>a.id==='new-owner');
assert.equal(continuity.actions.filter(a=>a.id==='lasting-force').length,1);
assert.equal(lasting.start+lasting.dur,720);assert.equal(newOwner.start+newOwner.dur,720);
assert.deepEqual(objectLocationAt({cx:.5},geo,lasting,180),objectLocationAt({cx:.5},geo,lasting,540),'earlier units hold position after the camera leaves');
assert.notEqual(cameraAt(continuity,geo,1280,720,300).cx,cameraAt(continuity,geo,1280,720,540).cx,'the next shot moves independently of retained world state');
assert.equal(newOwner.animDur,60,'the territory reveal completes before its visibility ends');
console.log('Storyboard compilation: JSON/text scripts, cross-shot world state, overlapping territory transfers, timing, routes, effects, damage, camera and validation passed');
