import assert from 'node:assert/strict';
import { newVideoProject, validateVideoProject, makeClip, clipRanges, clipAt, durationOf, splitClip } from '../video-project.mjs';
import { VIDEO_TEMPLATES, CATEGORIES, makeTemplateLayer, applyFilmTheme } from '../video-templates.mjs';
import { applyAudioTemplate } from '../video-audio.mjs';
import { isProjectJSON, parseStudioProjectJSON, readStudioProjectFile } from '../video-project-files.mjs';

const project = newVideoProject();
const video = { id: 'video', type: 'video', name: 'map.webm', duration: 12, width: 1280, height: 720, size: 20000 };
const image = { id: 'image', type: 'image', name: 'portrait.png', duration: 8, width: 300, height: 400, size: 1000 };
project.media.push(video, image); project.clips.push(makeClip(video), makeClip(image));
assert.deepEqual(clipRanges(project).map(c => [c.start,c.end]), [[0,12],[12,20]]);
assert.equal(clipAt(project, 12).mediaId, 'image');
const original = structuredClone(project.clips[0]);
const appearanceProject=structuredClone(project);
Object.assign(appearanceProject.clips[0],{x:-.2,y:.15,width:1.5,height:.7,rotation:35,opacity:.4,brightness:1.2,contrast:1.4,saturation:.6,tintColor:'#224466',tintOpacity:.25});
const appearanceRoundTrip=validateVideoProject(JSON.parse(JSON.stringify(appearanceProject))).clips[0];
for(const key of ['x','y','width','height','rotation','opacity','brightness','contrast','saturation','tintColor','tintOpacity'])assert.equal(appearanceRoundTrip[key],appearanceProject.clips[0][key],key+' survives saving and reopening');
const oldEffect=makeTemplateLayer('effect-bars',0,project);delete oldEffect.transformVersion;Object.assign(oldEffect,{x:.06,y:.65,width:.55,height:.24});
const migratedEffect=validateVideoProject({...project,layers:[oldEffect]}).layers[0];
assert.deepEqual([migratedEffect.x,migratedEffect.y,migratedEffect.width,migratedEffect.height],[0,0,1,1],'old effects retain full-frame coverage');
const editableEffect=makeTemplateLayer('effect-bars',0,project,{x:.2,y:.1,width:.5,height:.7,rotation:45,effectColor:'#112233'});
const reopenedEffect=validateVideoProject({...project,layers:[editableEffect]}).layers[0];
for(const key of ['x','y','width','height','rotation','effectColor'])assert.equal(reopenedEffect[key],editableEffect[key]);
const appearanceLayer=makeTemplateLayer('location-date',0,project,{x:-.1,width:1.3,rotation:-25,animation:'none',mediaFit:'contain',typography:{fontFamily:'Verdana',fontSize:72,textColor:'#aa2255',subtitleColor:'#bb9944',backgroundColor:'#112233',backgroundOpacity:.3}});
const reopenedLayer=validateVideoProject({...project,layers:[appearanceLayer]}).layers[0];
for(const key of ['x','width','rotation','animation','mediaFit'])assert.equal(reopenedLayer[key],appearanceLayer[key]);
for(const key of Object.keys(appearanceLayer.typography))assert.equal(reopenedLayer.typography[key],appearanceLayer.typography[key]);
const right = splitClip(project, original.id, 5);
assert.equal(project.clips[0].duration, 5); assert.equal(right.sourceIn, 5); assert.equal(right.duration, 7);
assert.equal(right.transition, 'cut'); assert.equal(durationOf(project), 20);
assert.throws(() => splitClip(project, right.id, 5), /inside/);
project.clips[1].speed = 2; project.clips[1].duration = 3.5;
const splitAgain = splitClip(project, right.id, 6);
assert.equal(splitAgain.sourceIn, 7, 'Splitting a sped-up clip uses source time');
assert.equal(durationOf(project), 16.5);

assert.equal(new Set(VIDEO_TEMPLATES.map(t => t.id)).size, VIDEO_TEMPLATES.length);
for (const [category] of CATEGORIES.filter(([category]) => category !== 'featured')) assert.ok(VIDEO_TEMPLATES.some(t => t.category === category), category);
for (const preset of VIDEO_TEMPLATES.filter(t => ['overlay','effect'].includes(t.kind))) {
  const layer = makeTemplateLayer(preset.id, 1, project, { mediaId: preset.media ? 'image' : null });
  const candidate = structuredClone(project); candidate.layers.push(layer);
  assert.deepEqual(validateVideoProject(JSON.parse(JSON.stringify(candidate))), validateVideoProject(candidate));
  assert.equal(layer.start, 1); assert.ok(layer.duration > 0);
}
const originalMedia = JSON.stringify(project.media), originalClips = project.clips.map(c => [c.mediaId,c.sourceIn,c.duration,c.speed]);
for (const theme of ['documentary','travel','news']) {
  const themed = structuredClone(project); applyFilmTheme(themed, theme);
  assert.equal(themed.layers.length, 3); assert.equal(durationOf(themed), durationOf(project));
  assert.deepEqual(themed.clips.map(c => [c.mediaId,c.sourceIn,c.duration,c.speed]), originalClips, 'Whole-film styles preserve source edits');
  assert.deepEqual(validateVideoProject(themed).media, validateVideoProject(project).media);
}
assert.equal(JSON.stringify(project.media), originalMedia);
const shortMap=newVideoProject();shortMap.clips.push(makeClip({id:'map',type:'map',name:'map.json',duration:.6}));
assert.equal(durationOf(shortMap),.6,'Short imported maps retain their full duration without a black tail');

const music = { role: 'effect', volume: 1 };
applyAudioTemplate(music, 'audio-music'); assert.equal(music.duck, true); assert.equal(music.role, 'music'); assert.equal(music.volume, .25);
applyAudioTemplate(music, 'audio-voice'); assert.equal(music.role, 'narration'); assert.equal(music.volume, 1);
assert.throws(() => applyAudioTemplate(music, 'photo-card'), /audio treatment/);

const malformed = structuredClone(project); malformed.media.push({ ...video }); assert.throws(() => validateVideoProject(malformed), /duplicate/);
const missing = structuredClone(project); missing.clips[0].mediaId = 'missing'; assert.throws(() => validateVideoProject(missing), /unknown media/);
const overflow = structuredClone(project); overflow.clips[0].duration = 100000; overflow.clips[0].sourceIn = 10;
assert.equal(validateVideoProject(overflow).clips[0].duration, 2, 'Source clips cannot read past the source');
assert.throws(() => validateVideoProject({kind:'map'}), /Video Studio/);
for (const file of [{name:'map.framemap.json',type:'application/json'},{name:'renamed-map.json',type:''},{name:'PROJECT.JSON',type:'text/plain'},{name:'backup',type:'application/json'}]) assert.equal(isProjectJSON(file),true);
assert.equal(isProjectJSON({name:'map.mp4',type:'video/mp4'}),false);
assert.equal(parseStudioProjectJSON('\uFEFF{"kind":"map","version":1}').kind,'map');
assert.equal(parseStudioProjectJSON('{"kind":"frameflow-video"}').kind,'frameflow-video');
assert.throws(()=>parseStudioProjectJSON('{broken'),/could not be read/);
assert.throws(()=>parseStudioProjectJSON('{"kind":"map-storyboard"}'),/not a Map Studio or Video Studio project/);
assert.throws(()=>parseStudioProjectJSON('null'),/not a Map Studio/);
assert.equal((await readStudioProjectFile({name:'map.json',type:'',size:20,text:async()=>'{"kind":"map"}'})).kind,'map');
await assert.rejects(readStudioProjectFile({name:'map.json',type:'application/json',size:21e6}),/larger than 20 MB/);
console.log(`Video Studio: ${VIDEO_TEMPLATES.length} unique templates, all categories, source-safe edits, splits/rates, whole-film styles, audio treatments, validation and project roundtrips passed.`);
