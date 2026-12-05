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
