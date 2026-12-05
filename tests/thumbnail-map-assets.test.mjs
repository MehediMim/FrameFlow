import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { thumbnailMapObject,thumbnailMapPath,thumbnailMapRegion,thumbnailMapRoute,THUMBNAIL_MAP_PATHS } from '../thumbnail-map-assets.mjs';
import { OBJECT_ICONS } from '../map-objects.mjs';
import { OBJECT_VIEWS } from '../map-object-view.mjs';
import { buildGeo } from '../map-engine.mjs';
import { newThumbnailProject,thumbnailLayer,validateThumbnailProject,copyThumbnailLayer,copyThumbnailProject } from '../thumbnail-project.mjs';
import { isThumbnailArrow } from '../thumbnail-arrows.mjs';

const project=newThumbnailProject('blank');
for(const glyph of Object.keys(OBJECT_ICONS).filter(key=>!['image','artwork','banner'].includes(key)))for(const view of Object.keys(OBJECT_VIEWS)){
  const layer=thumbnailLayer('mapObject',thumbnailMapObject(glyph,view));project.layers=[layer];assert.deepEqual(validateThumbnailProject(JSON.parse(JSON.stringify(project))),project);
}
for(const shape of Object.keys(THUMBNAIL_MAP_PATHS)){
  const layer=thumbnailLayer('mapPath',thumbnailMapPath(shape));project.layers=[layer];validateThumbnailProject(project);assert.equal(isThumbnailArrow(layer),true,'map paths share on-canvas point editing');
  const duplicate=copyThumbnailLayer(layer);duplicate.arrowPoints[0].x=77;assert.notEqual(layer.arrowPoints[0].x,77);
}
const topology=JSON.parse(await readFile(new URL('../map-data/countries-110m.json',import.meta.url),'utf8')),geo=buildGeo(topology);
for(const name of ['Bangladesh','Canada','South Africa','Fiji']){
  const feature=geo.byName.get(name),extra=thumbnailMapRegion(feature);assert.equal(extra.regionRings.length,feature.rings.length,'all islands and interior rings are preserved');
  project.layers=[thumbnailLayer('mapRegion',extra)];validateThumbnailProject(project);assert.deepEqual(JSON.parse(JSON.stringify(project)),project);
  const copy=copyThumbnailProject(project);copy.layers[0].regionRings[0][0].x=77;assert.notEqual(project.layers[0].regionRings[0][0].x,77,'region geometry is independent across undo and duplicate');
}
const route=thumbnailMapRoute(Array.from({length:300},(_,i)=>({x:i,y:Math.sin(i/20)*50})),'road');assert.ok(route.arrowPoints.length>=3&&route.arrowPoints.length<=32);project.layers=[thumbnailLayer('mapPath',route)];validateThumbnailProject(project);
for(const [type,extra] of [
  ['mapObject',{...thumbnailMapObject('tank'),glyph:'toString'}],['mapObject',{...thumbnailMapObject('tank'),objectView:'unknown'}],
  ['mapPath',{...thumbnailMapPath(),mapShape:'toString'}],['mapPath',{...thumbnailMapPath(),arrowPoints:[]}],['mapPath',{...thumbnailMapPath('road'),roadStyle:'unknown'}],
  ['mapRegion',{name:'Invalid',fill:'#ffffff',regionRings:[[{x:NaN,y:0},{x:1,y:0},{x:1,y:1}]]}],
]){project.layers=[thumbnailLayer(type,extra)];assert.throws(()=>validateThumbnailProject(project));}
console.log('Thumbnail map assets: shared object catalog and views, path styles, complete country geometry, independent copies, project roundtrips and validation passed');
