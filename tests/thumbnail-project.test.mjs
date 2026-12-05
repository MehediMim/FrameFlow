import assert from 'node:assert/strict';
import { THUMBNAIL_TEMPLATES,THUMBNAIL_PHOTOS,newThumbnailProject,thumbnailLayer,validateThumbnailProject,copyThumbnailProject,hitThumbnailLayer,thumbnailLayerBox } from '../thumbnail-project.mjs';
assert.equal(THUMBNAIL_TEMPLATES.length,24);
for(const template of THUMBNAIL_TEMPLATES){
  const p=newThumbnailProject(template.id);validateThumbnailProject(p);assert.deepEqual(validateThumbnailProject(JSON.parse(JSON.stringify(p))),p);
  assert.equal(new Set(p.layers.map(l=>l.id)).size,p.layers.length,'template layers have unique IDs');
  if(template.id!=='blank')assert.ok(Object.values(THUMBNAIL_PHOTOS).includes(p.background.source)||p.layers.some(l=>l.type==='image'&&Object.values(THUMBNAIL_PHOTOS).includes(l.source)),'each photo layout includes real photographic material');
  assert.equal(p.layers.some(l=>['arrow','circle'].includes(l.type)),false,'templates avoid vector decorations');
  if(!template.id.startsWith('bangla'))assert.ok(p.layers.filter(l=>l.type==='text').every(l=>l.strokeWidth===0),'existing photo layouts keep their clean typography');
  if(template.id.startsWith('bangla'))assert.ok(p.layers.filter(l=>l.type==='text').every(l=>/[\u0980-\u09ff]/.test(l.text)),'Bangla designs contain native Bangla sample text');
  validateThumbnailProject(newThumbnailProject(template.id,'bn'));validateThumbnailProject(newThumbnailProject(template.id,'en'));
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

const {THUMBNAIL_PHOTO_LOOKS,THUMBNAIL_SHADES}=await import('../thumbnail-photo-effects.mjs');
for(const preset of Object.values(THUMBNAIL_PHOTO_LOOKS)){
  const project=newThumbnailProject();Object.assign(project.background,preset.style);
  project.layers.push(thumbnailLayer('image',{source:THUMBNAIL_PHOTOS.archive,...preset.style}));
  assert.deepEqual(validateThumbnailProject(JSON.parse(JSON.stringify(project))),project,preset.name+' survives backup and reload on both photo targets');
}
for(const scrim of Object.keys(THUMBNAIL_SHADES)){
  const project=newThumbnailProject('blank');Object.assign(project.background,{scrim,shadeColor:'#152536',shadeSoftness:.4,letterbox:.12,vignette:.5});validateThumbnailProject(project);
}
for(const field of ['blur','sepia','tintOpacity','vignette','dim','scrimOpacity','shadeSoftness','letterbox'])for(const value of [-1,NaN,Infinity,100]){
  for(const target of ['background','image']){
    const project=newThumbnailProject(),image=thumbnailLayer('image');project.layers.push(image);(target==='background'?project.background:image)[field]=value;
    assert.throws(()=>validateThumbnailProject(project),field+' rejects invalid values on '+target);
  }
}
for(const [field,value] of [['tintColor','red'],['shadeColor','#abcd'],['scrim','toString']]){
  const project=newThumbnailProject();project.background[field]=value;assert.throws(()=>validateThumbnailProject(project));
}
console.log('Photo looks, colored shading, blur, vignette and cinematic effects validate on backgrounds and image layers; legacy projects remain supported');
for(const extra of [{imageMask:'toString'},{photoFrame:'url'},{imageShadow:1},{cutoutOutline:25},{imageGlow:61},{fadeBottom:-1},{frameWidth:0},{glowColor:'red'},{imageShadowBlur:Infinity}]){
  const project=newThumbnailProject();project.layers.push(thumbnailLayer('image',extra));assert.throws(()=>validateThumbnailProject(project));
}
const embedded=newThumbnailProject('blank');embedded.fonts=[{name:'My Bangla Font',source:'data:font/ttf;base64,AAEAAA=='}];validateThumbnailProject(embedded);
const fontSnapshot=copyThumbnailProject(embedded);fontSnapshot.fonts[0].name='Changed';assert.equal(embedded.fonts[0].name,'My Bangla Font','undo font records are independent');
for(const fonts of [[{name:'Bad"font',source:'data:font/ttf;base64,AAEAAA=='}],[{name:'URL font',source:'https://example.com/font.ttf'}],[...embedded.fonts,...embedded.fonts],Array.from({length:9},(_,i)=>({name:'Font '+i,source:'data:font/ttf;base64,AAEAAA=='}))]){
  const project=newThumbnailProject();project.fonts=fonts;assert.throws(()=>validateThumbnailProject(project));
}
console.log('Bangla and English designs, portrait effects, embedded font validation and independent history records passed');
