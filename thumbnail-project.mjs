export const THUMBNAIL_FORMATS=[['1280,720','Thumbnail · 1280 × 720'],['1920,1080','Full HD · 1920 × 1080'],['1080,1080','Square · 1080 × 1080'],['1080,1920','Portrait · 1080 × 1920']];
export const THUMBNAIL_PHOTOS={city:'assets/thumbnail-photos/city.jpg',archive:'assets/thumbnail-photos/archive.jpg',earthrise:'assets/thumbnail-photos/earthrise.jpg'};
export const THUMBNAIL_ARTWORK={map:'assets/thumbnail-photos/map-world.svg'};
export const THUMBNAIL_TEMPLATES=[
  {id:'banglaHistory',name:'বাংলা · ইতিহাস',hint:'Bangla history: gold 3D lettering, a map and an editable portrait'},
  {id:'banglaGeopolitics',name:'বাংলা · ভূরাজনীতি',hint:'Bangla geopolitics: opposing portraits, a map and a bold yellow title'},
  {id:'banglaCrisis',name:'বাংলা · সংকট',hint:'Bangla crisis headline: large distressed white type and dark photography'},
  {id:'banglaEvidence',name:'বাংলা · অনুসন্ধান',hint:'Bangla evidence board: torn photographs, red strings and pushpins'},
  {id:'banglaDocumentary',name:'বাংলা · তথ্যচিত্র',hint:'Bangla documentary: a dramatic portrait with white and gold headlines'},
  {id:'banglaPoster',name:'বাংলা · পোস্টার',hint:'Bangla poster: expressive display lettering and red accents'},
  {id:'bold',name:'Photo headline',hint:'A real photograph with a restrained lower headline'},
  {id:'split',name:'Two photographs',hint:'Two editable photo frames with small captions'},
  {id:'documentary',name:'Documentary',hint:'An archival photograph and a clear editorial title'},
  {id:'breaking',name:'News report',hint:'A photograph, a small report label and a headline'},
  {id:'minimal',name:'Quiet title',hint:'Let the photograph carry the story'},
  {id:'beforeAfter',name:'Photo comparison',hint:'Replace the two photographs to make a comparison'},
  {id:'number',name:'List cover',hint:'A short photographic story with a numbered headline'},
  {id:'journal',name:'Field notes',hint:'A real location, simple type and a small caption'},
  {id:'focus',name:'Closer look',hint:'Crop into the photograph to show the important detail'},
  {id:'retro',name:'Retro film',hint:'Warm film, faded ink and an oversized serif headline'},
  {id:'retroPrint',name:'Retro print',hint:'A warm halftone print with a bold cover title'},
  {id:'noir',name:'Film noir',hint:'Deep black and white with dramatic side shading'},
  {id:'investigation',name:'Investigation',hint:'An archival report with evidence tape and a paper finish'},
  {id:'cinematic',name:'Cinematic documentary',hint:'Cool color grading, widescreen bars and a clear title'},
  {id:'travel',name:'Vintage travel',hint:'Warm travel photography with a postcard frame'},
  {id:'darkDocumentary',name:'Dark documentary',hint:'A low-key photograph, subtle grain and a strong headline'},
  {id:'archive',name:'Archive dossier',hint:'Faded paper, typewriter captions and documentary details'},
  {id:'blank',name:'Blank canvas',hint:'Start with your own layout'},
];
import { thumbnailElementDefaults,validateThumbnailElement } from './thumbnail-elements.mjs';
import { validateThumbnailTextEffects } from './thumbnail-text-effects.mjs';
import { THUMBNAIL_PHOTO_LOOKS,validateThumbnailPhotoEffects } from './thumbnail-photo-effects.mjs';
import { THUMBNAIL_TEXT_PRESETS } from './thumbnail-text.mjs';
import { THUMBNAIL_BANGLA_COPY } from './thumbnail-localization.mjs';
import { validateThumbnailImageEffects } from './thumbnail-image-effects.mjs';
import { validateThumbnailFonts } from './thumbnail-fonts.mjs';
import { thumbnailArrowDefaults,validateThumbnailArrow } from './thumbnail-arrows.mjs';
import { validateThumbnailObjectEffects } from './thumbnail-object-effects.mjs';
import { isThumbnailMapLayer,validateThumbnailMapAsset } from './thumbnail-map-assets.mjs';
const uid=()=>globalThis.crypto.randomUUID();
export function thumbnailLayer(type,extra={}){
  const base={id:uid(),type,name:{text:'Text',image:'Image',rect:'Panel',circle:'Circle',arrow:'Arrow',element:'Element',texture:'Texture'}[type],x:50,y:50,w:60,h:24,rotation:0,opacity:1,visible:true};
  const defaults=type==='text'?{text:'Your headline',font:'Arial',fontSize:80,weight:800,color:'#ffffff',stroke:'#111b19',strokeWidth:0,shadow:true,align:'left',italic:false}:type==='image'?{source:'',fit:'cover',stroke:'#ffffff',strokeWidth:0,focusX:50,focusY:50,zoom:1,brightness:1,contrast:1,saturation:1}:{fill:'#24282b',stroke:'#ffffff',strokeWidth:0};
  return {...base,...defaults,...(type==='arrow'?thumbnailArrowDefaults('straight'):{}),...(['element','texture'].includes(type)?thumbnailElementDefaults(extra.element??(type==='texture'?'grain':'dry-brush')):{}),...extra,...(Array.isArray(extra.arrowPoints)?{arrowPoints:extra.arrowPoints.map(p=>({...p}))}:{})};
}
export function newThumbnailProject(template='banglaHistory',language){
  const p={kind:'frameflow-thumbnail',version:1,name:'Untitled thumbnail',width:1280,height:720,background:{color:'#181b1d',endColor:'#181b1d',gradient:false,source:template==='blank'?'':THUMBNAIL_PHOTOS.city,dim:0,focusX:50,focusY:50,zoom:1,brightness:1,contrast:1,saturation:1,scrim:template==='blank'?'none':'bottom',scrimOpacity:.7},layers:[]};
  const add=(type,extra)=>p.layers.push(thumbnailLayer(type,extra));
  p.language=language||(template.startsWith('bangla')?'bn':'en');p.fonts=[];
  const text=(value,extra={})=>add('text',{text:value,...extra});
  const panel=(extra={})=>add('rect',extra);
  const look=key=>Object.assign(p.background,THUMBNAIL_PHOTO_LOOKS[key].style);
  const texture=(key,opacity)=>add('texture',{...thumbnailElementDefaults(key),opacity});
  const title=(bn,en,preset,extra={})=>text(p.language==='bn'?bn:en,{...THUMBNAIL_TEXT_PRESETS[preset].style,...(p.language==='en'?{font:'Impact',lineHeight:1.08}:{}),...extra});
  const portrait=extra=>add('image',{source:THUMBNAIL_PHOTOS.archive,name:'Portrait · replace with your photo',fit:'cover',imageMask:'ellipse',cutoutOutline:5,cutoutColor:'#14181c',imageGlow:20,glowColor:'#ffc64f',fadeBottom:.2,focusY:25,contrast:1.15,saturation:.65,...extra});
  if(template==='banglaHistory'){
    p.background.source=THUMBNAIL_ARTWORK.map;p.background.scrimOpacity=.9;
    texture('grain',.18);portrait({x:53,y:42,w:40,h:78});
    title('উত্থান ও পতন','RISE & FALL','bnWhite',{x:47,y:68,w:84,h:13,fontSize:60});
    title('ইতিহাসের অজানা গল্প','THE UNTOLD HISTORY','bnGold',{x:50,y:85,w:94,h:26,fontSize:116});
  }else if(template==='banglaGeopolitics'){
    p.background.source=THUMBNAIL_ARTWORK.map;p.background.scrimOpacity=.9;
    portrait({name:'Left portrait · replace image',x:18,y:40,w:30,h:67,focusX:65,glowColor:'#4cb8db'});
    portrait({name:'Right portrait · replace image',x:82,y:40,w:30,h:67,focusX:35,glowColor:'#ff673d',saturation:.2});
    add('element',{...thumbnailElementDefaults('lightning'),x:50,y:41,w:8,h:24});
    title('ক্ষমতার লড়াই','THE POWER STRUGGLE','bnGold',{x:50,y:84,w:94,h:29,fontSize:120});
    title('কার হাতে বদলাবে মানচিত্র?','WHO WILL CHANGE THE MAP?','bnSubtitle',{x:50,y:12,w:84,h:10,align:'center',fontSize:32});
  }else if(template==='banglaCrisis'){
    p.background.source=THUMBNAIL_PHOTOS.archive;look('noir');p.background.scrim='top';p.background.scrimOpacity=.85;
    texture('grunge',.25);texture('dust',.15);
    title('সংকটের নেপথ্যে','BEHIND THE CRISIS','bnCrisis',{x:50,y:24,w:94,h:36,fontSize:132});
    title('কেন এই সংঘাত?','WHY THIS CONFLICT?','bnGold',{x:50,y:85,w:90,h:25,fontSize:92});
  }else if(template==='banglaEvidence'){
    p.background.source=THUMBNAIL_ARTWORK.map;look('documentary');p.background.dim=.25;p.background.scrim='top';p.background.scrimOpacity=.75;
    add('image',{source:THUMBNAIL_PHOTOS.archive,name:'Main evidence photograph',x:49,y:49,w:27,h:55,rotation:6,fit:'cover',focusY:20,saturation:.15,sepia:.3,photoFrame:'torn',frameWidth:14});
    add('image',{source:THUMBNAIL_PHOTOS.city,name:'Left evidence photograph',x:18,y:64,w:29,h:38,rotation:-7,fit:'cover',saturation:.15,sepia:.35,photoFrame:'polaroid',frameWidth:12});
    add('image',{source:THUMBNAIL_PHOTOS.archive,name:'Right evidence photograph',x:81,y:65,w:29,h:38,rotation:5,fit:'cover',focusX:100,zoom:1.3,saturation:0,photoFrame:'torn',frameWidth:12});
    for(const extra of [{x:29,y:47,w:35,h:9,rotation:-27},{x:67,y:49,w:33,h:9,rotation:25}])add('element',{...thumbnailElementDefaults('red-string'),...extra});
    title('ইতিহাসের আড়ালে','BEHIND THE HISTORY','bnWhite',{x:50,y:13,w:92,h:21,fontSize:90});
    title('লুকানো সত্যের খোঁজে','UNCOVERING THE STORY','bnCaption',{x:50,y:92,w:65,h:10,align:'center',fontSize:27});
    texture('paper',.14);
  }else if(template==='banglaDocumentary'){
    p.background.source=THUMBNAIL_ARTWORK.map;p.background.scrim='left';p.background.scrimOpacity=.9;
    portrait({x:77,y:50,w:43,h:94,imageMask:'rounded',cutoutOutline:0,glowColor:'#617786',saturation:0,fadeBottom:.25});
    title('যে গল্প','THE STORY','bnWhite',{x:32,y:50,w:56,h:25,fontSize:112});
    title('বলা হয়নি','LEFT UNTOLD','bnGold',{x:33,y:75,w:58,h:29,fontSize:112});
    title('একটি বাংলা তথ্যচিত্র','A DOCUMENTARY','bnSubtitle',{x:31,y:18,w:52,h:12,fontSize:34});
  }else if(template==='banglaPoster'){
    p.background.source=THUMBNAIL_ARTWORK.map;look('dusk');p.background.scrimOpacity=.8;
    portrait({x:54,y:42,w:42,h:72,glowColor:'#ff3a22',imageGlow:28});
    title('ক্ষমতার','THE FIGHT','bnPoster',{x:48,y:68,w:85,h:24,fontSize:118,rotation:-3});
    title('অন্য মুখ','FOR POWER','bnRed',{x:50,y:86,w:90,h:24,fontSize:110,rotation:-3});
  }else if(template==='bold'){
    text('The city behind\nthe skyline',{x:47,y:76,w:82,h:34,fontSize:86});
    text('A CLOSER LOOK',{x:35,y:51,w:58,h:7,fontSize:22,weight:600});
  }else if(template==='split'){
    p.background.source='';p.background.scrim='none';
    add('image',{name:'Left photograph',source:THUMBNAIL_PHOTOS.city,x:25,y:50,w:50,h:100,focusX:20});
    add('image',{name:'Right photograph',source:THUMBNAIL_PHOTOS.archive,x:75,y:50,w:50,h:100,focusY:30});
    panel({x:50,y:89,w:100,h:22,fill:'#000000',opacity:.6});
    text('Two perspectives',{x:49,y:88,w:86,h:13,fontSize:56});
  }else if(template==='documentary'){
    p.background.source=THUMBNAIL_PHOTOS.archive;p.background.focusY=30;p.background.scrim='left';p.background.scrimOpacity=.8;
    text('The story\nbehind the\nphotograph',{x:28,y:63,w:44,h:56,fontSize:74});
    text('FROM THE ARCHIVE',{x:27,y:20,w:42,h:7,fontSize:22,weight:600});
  }else if(template==='breaking'){
    panel({x:14,y:12,w:16,h:7,fill:'#a72228'});text('REPORT',{x:14,y:12,w:14,h:6,fontSize:22,align:'center'});
    text('What is changing\nin our cities?',{x:48,y:77,w:84,h:32,fontSize:80});
  }else if(template==='minimal'){
    p.background.source=THUMBNAIL_PHOTOS.earthrise;p.background.focusY=65;p.background.scrim='none';
    text('A different\nperspective',{x:29,y:26,w:46,h:30,font:'Georgia',weight:400,fontSize:68,shadow:false});
  }else if(template==='beforeAfter'){
    p.background.source='';p.background.scrim='none';
    add('image',{name:'First photograph',source:THUMBNAIL_PHOTOS.city,x:25,y:50,w:49.8,h:100,focusX:0});
    add('image',{name:'Second photograph',source:THUMBNAIL_PHOTOS.city,x:75,y:50,w:49.8,h:100,focusX:100});
    panel({x:50,y:91,w:100,h:18,fill:'#000000',opacity:.65});
    text('First photo',{x:25,y:91,w:43,h:9,fontSize:34,align:'center'});text('Second photo',{x:75,y:91,w:43,h:9,fontSize:34,align:'center'});
  }else if(template==='number'){
    p.background.scrim='left';p.background.scrimOpacity=.8;
    text('5 places\nworth a closer look',{x:32,y:67,w:52,h:46,fontSize:76});
    text('YOUR NEXT STORY',{x:31,y:34,w:50,h:7,fontSize:22,weight:600});
  }else if(template==='journal'){
    text('Notes from\nthe road',{x:45,y:73,w:78,h:35,font:'Georgia',weight:400,fontSize:82});
    text('A PLACE • A MOMENT • A STORY',{x:43,y:47,w:74,h:7,fontSize:20,weight:600});
  }else if(template==='focus'){
    p.background.zoom=1.7;p.background.focusX=80;
    text('Look a little closer',{x:47,y:85,w:82,h:17,fontSize:68});
  }else if(template==='retro'){
    look('retro');p.background.scrimOpacity=.8;
    texture('grain',.2);texture('film-burn',.3);
    text('STORIES FROM ANOTHER TIME',{x:45,y:17,w:78,h:7,fontSize:21,color:'#f6dfae'});
    text('Remember\nthis feeling',{x:46,y:73,w:80,h:39,font:'Georgia',fontSize:90,color:'#fff0c9'});
  }else if(template==='retroPrint'){
    look('faded');p.background.scrim='left';p.background.scrimOpacity=.85;
    texture('halftone',.22);texture('worn-print',.25);
    text('THE WAY\nWE LIVED',{x:34,y:53,w:57,h:49,fontSize:100,color:'#f7dfad'});
    text('A RETROSPECTIVE',{x:33,y:85,w:54,h:8,fontSize:24,color:'#f7dfad'});
  }else if(template==='noir'){
    look('noir');p.background.scrim='right';p.background.scrimOpacity=.9;
    texture('scratches',.15);
    text('AFTER\nDARK',{x:72,y:56,w:45,h:53,fontSize:108});
    text('A CITY. A SECRET. A STORY.',{x:68,y:87,w:54,h:6,fontSize:20});
  }else if(template==='investigation'){
    p.background.source=THUMBNAIL_PHOTOS.archive;look('documentary');p.background.scrimOpacity=.85;
    texture('paper',.2);add('element',{...thumbnailElementDefaults('evidence-tape'),x:24,y:18,w:32,h:10,rotation:-4});
    text('THE UNTOLD STORY',{x:24,y:18,w:29,h:7,fontSize:20,color:'#25221b',rotation:-4,shadow:false});
    text('What the\nrecords reveal',{x:47,y:76,w:82,h:36,fontSize:84});
  }else if(template==='cinematic'){
    look('cinematic');p.background.letterbox=.09;p.background.scrimOpacity=.85;
    texture('grain',.15);
    text('BEYOND THE FRAME',{x:50,y:63,w:88,h:20,fontSize:78,align:'center'});
    text('A DOCUMENTARY',{x:50,y:78,w:72,h:7,fontSize:22,align:'center'});
  }else if(template==='travel'){
    look('retro');p.background.scrimOpacity=.8;
    texture('paper',.15);add('element',{...thumbnailElementDefaults('postcard-frame'),w:96,h:94});
    text('Wish you\nwere here',{x:48,y:71,w:77,h:38,font:'Georgia',fontSize:84,color:'#fff0d0'});
    text('NOTES FROM THE ROAD',{x:43,y:16,w:68,h:7,fontSize:22,color:'#fff0d0'});
  }else if(template==='darkDocumentary'){
    look('dusk');p.background.scrim='left';p.background.scrimOpacity=.75;
    texture('grain',.18);texture('dust',.1);
    text('THE HIDDEN\nSIDE',{x:35,y:57,w:58,h:45,fontSize:98});
    text('DOCUMENTARY / FIELD REPORT',{x:35,y:87,w:58,h:7,fontSize:20,color:'#d0d8dc'});
  }else if(template==='archive'){
    p.background.source=THUMBNAIL_PHOTOS.archive;look('faded');p.background.scrim='left';p.background.scrimOpacity=.85;
    texture('aged-paper',.3);texture('scratches',.12);
    text('FROM THE\nARCHIVES',{x:33,y:54,w:55,h:42,font:'Georgia',fontSize:88,color:'#fff0d0'});
    text('FILE 001 / A STORY REDISCOVERED',{x:35,y:83,w:59,h:8,font:'Courier New',fontSize:20,color:'#fff0d0'});
  }
  if(p.language==='bn'&&!template.startsWith('bangla'))for(const layer of p.layers.filter(l=>l.type==='text')){
    layer.text=THUMBNAIL_BANGLA_COPY[layer.text]||layer.text;layer.font=layer.font==='Georgia'?'Noto Serif Bengali':'Hind Siliguri';layer.lineHeight=Math.max(1.25,layer.lineHeight||1.1);layer.letterSpacing=0;layer.textCase='none';
  }
  return p;
}
export const copyThumbnailLayer=l=>({...l,...(Array.isArray(l.arrowPoints)?{arrowPoints:l.arrowPoints.map(p=>({...p}))}:{}),...(Array.isArray(l.regionRings)?{regionRings:l.regionRings.map(r=>r.map(p=>({...p})))}:{})});
export function copyThumbnailProject(p){return {...p,...(p.fonts?{fonts:p.fonts.map(font=>({...font}))}:{}),background:{...p.background},layers:p.layers.map(copyThumbnailLayer)};}
export function thumbnailLayerBox(p,l){return{x:l.x/100*p.width,y:l.y/100*p.height,w:l.w/100*p.width,h:l.h/100*p.height};}
export function hitThumbnailLayer(p,x,y){
  for(const l of [...p.layers].reverse()){
    if(l.visible===false||l.opacity===0||l.locked===true)continue;
    const b=thumbnailLayerBox(p,l),angle=-l.rotation*Math.PI/180,dx=x-b.x,dy=y-b.y;
    if(Math.abs(dx*Math.cos(angle)-dy*Math.sin(angle))<=b.w/2&&Math.abs(dx*Math.sin(angle)+dy*Math.cos(angle))<=b.h/2)return l;
  }
  return null;
}
export function validateThumbnailProject(p){
  const number=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
  const color=c=>typeof c==='string'&&/^#[\da-f]{6}$/i.test(c);
  const source=s=>typeof s==='string'&&(s===''||[...Object.values(THUMBNAIL_PHOTOS),...Object.values(THUMBNAIL_ARTWORK)].includes(s)||s.length<=3e6&&/^data:image\/(png|jpeg|webp);base64,[a-z\d+/=]+$/i.test(s));
  const photo=o=>{for(const [key,min,max] of [['focusX',0,100],['focusY',0,100],['zoom',1,4],['brightness',.25,2],['contrast',.25,2],['saturation',0,2]])if(o[key]!==undefined&&!number(o[key],min,max))throw Error('Invalid photo adjustment.');validateThumbnailPhotoEffects(o);};
  if(!p||p.kind!=='frameflow-thumbnail'||p.version!==1||typeof p.name!=='string'||p.name.length>100)throw Error('Choose a Thumbnail Studio project.');
  if(p.language!==undefined&&!['bn','en'].includes(p.language))throw Error('Invalid thumbnail language.');validateThumbnailFonts(p.fonts);
  if(!Number.isInteger(p.width)||!Number.isInteger(p.height)||!number(p.width,320,4096)||!number(p.height,180,4096))throw Error('Invalid thumbnail dimensions.');
  if(!p.background||!color(p.background.color)||!color(p.background.endColor)||typeof p.background.gradient!=='boolean'||!source(p.background.source)||!number(p.background.dim,0,.9))throw Error('Invalid thumbnail background.');
  photo(p.background);
  if(!Array.isArray(p.layers)||p.layers.length>60)throw Error('A thumbnail supports up to 60 layers.');
  const ids=new Set();
  for(const l of p.layers){
    if(!l||typeof l.id!=='string'||ids.has(l.id)||!['text','image','rect','circle','arrow','element','texture','mapObject','mapPath','mapRegion'].includes(l.type)||typeof l.name!=='string'||l.name.length>100)throw Error('Invalid thumbnail layer.');ids.add(l.id);
    if(l.locked!==undefined&&typeof l.locked!=='boolean')throw Error('Invalid layer lock.');
    if(!number(l.x,-100,200)||!number(l.y,-100,200)||!number(l.w,1,300)||!number(l.h,1,300)||!number(l.rotation,-180,180)||!number(l.opacity,0,1)||typeof l.visible!=='boolean')throw Error('Invalid layer position or size.');
    if(!color(l.stroke)||!number(l.strokeWidth,0,30))throw Error('Invalid layer outline.');
    validateThumbnailObjectEffects(l);if(l.type==='arrow'||l.arrowPoints!==undefined)validateThumbnailArrow(l);
    if(isThumbnailMapLayer(l)){
      validateThumbnailMapAsset(l);if(l.fill!=='transparent'&&!color(l.fill)||l.type==='mapObject'&&l.fill==='transparent')throw Error('Invalid map asset color.');
    }else if(l.type==='text'){
      validateThumbnailTextEffects(l);
      if(typeof l.text!=='string'||l.text.length>500||typeof l.font!=='string'||l.font.length>60||!number(l.fontSize,8,400)||![400,600,700,800].includes(l.weight)||!color(l.color)||!['left','center','right'].includes(l.align)||typeof l.shadow!=='boolean'||typeof l.italic!=='boolean')throw Error('Invalid thumbnail text.');
      for(const [key,min,max] of [['lineHeight',.7,2.5],['letterSpacing',-5,30],['shadowOpacity',0,1],['shadowBlur',0,80],['shadowX',-80,80],['shadowY',-80,80],['boxOpacity',0,1],['boxPadding',0,60]])if(l[key]!==undefined&&!number(l[key],min,max))throw Error('Invalid text spacing or effect.');
      for(const key of ['highlightColor','shadowColor','boxColor'])if(l[key]!==undefined&&!color(l[key]))throw Error('Invalid text effect color.');
      for(const key of ['underline','box','autoFit'])if(l[key]!==undefined&&typeof l[key]!=='boolean')throw Error('Invalid text setting.');
      if(l.textCase!==undefined&&!['none','upper','lower'].includes(l.textCase)||l.verticalAlign!==undefined&&!['top','middle','bottom'].includes(l.verticalAlign)||l.highlightMode!==undefined&&!['color','marker'].includes(l.highlightMode)||l.highlightText!==undefined&&(typeof l.highlightText!=='string'||l.highlightText.length>150))throw Error('Invalid text layout or emphasis.');
    }else if(l.type==='image'){
      if(!source(l.source)||!['cover','contain'].includes(l.fit))throw Error('Invalid thumbnail image.');
      photo(l);
      validateThumbnailImageEffects(l);
    }else if(l.type==='element'||l.type==='texture')validateThumbnailElement(l);
    else if(l.fill!=='transparent'&&!color(l.fill))throw Error('Invalid shape color.');
  }
  return p;
}
