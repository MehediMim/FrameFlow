import assert from 'node:assert/strict';
import { THUMBNAIL_TEMPLATES,THUMBNAIL_PHOTOS,newThumbnailProject,thumbnailLayer,validateThumbnailProject,copyThumbnailProject,hitThumbnailLayer,thumbnailLayerBox } from '../thumbnail-project.mjs';
assert.equal(THUMBNAIL_TEMPLATES.length,10);
for(const template of THUMBNAIL_TEMPLATES){
  const p=newThumbnailProject(template.id);validateThumbnailProject(p);assert.deepEqual(validateThumbnailProject(JSON.parse(JSON.stringify(p))),p);
  assert.equal(new Set(p.layers.map(l=>l.id)).size,p.layers.length,'template layers have unique IDs');
  if(template.id!=='blank')assert.ok(Object.values(THUMBNAIL_PHOTOS).includes(p.background.source)||p.layers.some(l=>l.type==='image'&&Object.values(THUMBNAIL_PHOTOS).includes(l.source)),'each photo layout includes real photographic material');
  assert.equal(p.layers.some(l=>['arrow','circle'].includes(l.type)),false,'templates avoid vector decorations');
  assert.ok(p.layers.filter(l=>l.type==='text').every(l=>l.strokeWidth===0),'headlines use clean typography');
}
const p=newThumbnailProject('blank'),a=thumbnailLayer('text',{text:'My story',rotation:35,x:60,y:45,w:40,h:30}),b=thumbnailLayer('rect',{x:60,y:45,w:30,h:20});p.layers=[a,b];
const center=thumbnailLayerBox(p,a);assert.equal(hitThumbnailLayer(p,center.x,center.y),b,'top layer wins an overlap');
b.visible=false;assert.equal(hitThumbnailLayer(p,center.x,center.y),a,'hidden layers cannot intercept selection');
b.visible=true;b.opacity=0;assert.equal(hitThumbnailLayer(p,center.x,center.y),a,'transparent layers cannot intercept selection');
assert.equal(hitThumbnailLayer(p,0,0),null);
const clone=copyThumbnailProject(p);clone.layers[0].text='Changed';clone.background.color='#000000';assert.equal(p.layers[0].text,'My story');assert.notEqual(clone.background.color,p.background.color,'history snapshots preserve independent properties');
for(const mutate of [p=>p.kind='map',p=>p.width=10000,p=>p.layers[0].fontSize=Infinity,p=>p.layers[0].color='red',p=>p.layers[0].rotation=181,p=>p.layers.push({...p.layers[0]}),p=>p.background.source='https://example.com/image.png',p=>p.background.source='assets/other.jpg',p=>p.background.zoom=0,p=>p.background.focusX=101,p=>p.background.brightness=5,p=>p.background.scrim='unknown']){
  const invalid=copyThumbnailProject(p);mutate(invalid);assert.throws(()=>validateThumbnailProject(invalid));
}
console.log('Thumbnail templates, project validation, layer ordering, rotated picking, history and project roundtrips passed');
