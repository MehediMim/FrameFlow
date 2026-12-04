export const THUMBNAIL_FORMATS=[['1280,720','Thumbnail · 1280 × 720'],['1920,1080','Full HD · 1920 × 1080'],['1080,1080','Square · 1080 × 1080'],['1080,1920','Portrait · 1080 × 1920']];
export const THUMBNAIL_PHOTOS={city:'assets/thumbnail-photos/city.jpg',archive:'assets/thumbnail-photos/archive.jpg',earthrise:'assets/thumbnail-photos/earthrise.jpg'};
export const THUMBNAIL_TEMPLATES=[
  {id:'bold',name:'Photo headline',hint:'A real photograph with a restrained lower headline'},
  {id:'split',name:'Two photographs',hint:'Two editable photo frames with small captions'},
  {id:'documentary',name:'Documentary',hint:'An archival photograph and a clear editorial title'},
  {id:'breaking',name:'News report',hint:'A photograph, a small report label and a headline'},
  {id:'minimal',name:'Quiet title',hint:'Let the photograph carry the story'},
  {id:'beforeAfter',name:'Photo comparison',hint:'Replace the two photographs to make a comparison'},
  {id:'number',name:'List cover',hint:'A short photographic story with a numbered headline'},
  {id:'journal',name:'Field notes',hint:'A real location, simple type and a small caption'},
  {id:'focus',name:'Closer look',hint:'Crop into the photograph to show the important detail'},
  {id:'blank',name:'Blank canvas',hint:'Start with your own layout'},
];
import { thumbnailElementDefaults,validateThumbnailElement } from './thumbnail-elements.mjs';
import { validateThumbnailTextEffects } from './thumbnail-text-effects.mjs';
const uid=()=>globalThis.crypto.randomUUID();
export function thumbnailLayer(type,extra={}){
  const base={id:uid(),type,name:{text:'Text',image:'Image',rect:'Panel',circle:'Circle',arrow:'Arrow',element:'Element',texture:'Texture'}[type],x:50,y:50,w:60,h:24,rotation:0,opacity:1,visible:true};
  const defaults=type==='text'?{text:'Your headline',font:'Arial',fontSize:80,weight:800,color:'#ffffff',stroke:'#111b19',strokeWidth:0,shadow:true,align:'left',italic:false}:type==='image'?{source:'',fit:'cover',stroke:'#ffffff',strokeWidth:0,focusX:50,focusY:50,zoom:1,brightness:1,contrast:1,saturation:1}:{fill:'#24282b',stroke:'#ffffff',strokeWidth:0};
  return {...base,...defaults,...(['element','texture'].includes(type)?thumbnailElementDefaults(extra.element??(type==='texture'?'grain':'dry-brush')):{}),...extra};
}
export function newThumbnailProject(template='bold'){
  const p={kind:'frameflow-thumbnail',version:1,name:'Untitled thumbnail',width:1280,height:720,background:{color:'#181b1d',endColor:'#181b1d',gradient:false,source:template==='blank'?'':THUMBNAIL_PHOTOS.city,dim:0,focusX:50,focusY:50,zoom:1,brightness:1,contrast:1,saturation:1,scrim:template==='blank'?'none':'bottom',scrimOpacity:.7},layers:[]};
  const add=(type,extra)=>p.layers.push(thumbnailLayer(type,extra));
  const text=(value,extra={})=>add('text',{text:value,...extra});
  const panel=(extra={})=>add('rect',extra);
  if(template==='bold'){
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
  }
  return p;
}
export function copyThumbnailProject(p){return {...p,background:{...p.background},layers:p.layers.map(layer=>({...layer}))};}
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
  const source=s=>typeof s==='string'&&(s===''||Object.values(THUMBNAIL_PHOTOS).includes(s)||s.length<=3e6&&/^data:image\/(png|jpeg|webp);base64,[a-z\d+/=]+$/i.test(s));
  const photo=o=>{for(const [key,min,max] of [['focusX',0,100],['focusY',0,100],['zoom',1,4],['brightness',.25,2],['contrast',.25,2],['saturation',0,2]])if(o[key]!==undefined&&!number(o[key],min,max))throw Error('Invalid photo adjustment.');};
  if(!p||p.kind!=='frameflow-thumbnail'||p.version!==1||typeof p.name!=='string'||p.name.length>100)throw Error('Choose a Thumbnail Studio project.');
  if(!Number.isInteger(p.width)||!Number.isInteger(p.height)||!number(p.width,320,4096)||!number(p.height,180,4096))throw Error('Invalid thumbnail dimensions.');
  if(!p.background||!color(p.background.color)||!color(p.background.endColor)||typeof p.background.gradient!=='boolean'||!source(p.background.source)||!number(p.background.dim,0,.9))throw Error('Invalid thumbnail background.');
  photo(p.background);
  if(p.background.scrim!==undefined&&!['none','bottom','left'].includes(p.background.scrim)||p.background.scrimOpacity!==undefined&&!number(p.background.scrimOpacity,0,1))throw Error('Invalid photograph shading.');
  if(!Array.isArray(p.layers)||p.layers.length>60)throw Error('A thumbnail supports up to 60 layers.');
  const ids=new Set();
  for(const l of p.layers){
    if(!l||typeof l.id!=='string'||ids.has(l.id)||!['text','image','rect','circle','arrow','element','texture'].includes(l.type)||typeof l.name!=='string'||l.name.length>100)throw Error('Invalid thumbnail layer.');ids.add(l.id);
    if(l.locked!==undefined&&typeof l.locked!=='boolean')throw Error('Invalid layer lock.');
    if(!number(l.x,-100,200)||!number(l.y,-100,200)||!number(l.w,1,300)||!number(l.h,1,300)||!number(l.rotation,-180,180)||!number(l.opacity,0,1)||typeof l.visible!=='boolean')throw Error('Invalid layer position or size.');
    if(!color(l.stroke)||!number(l.strokeWidth,0,30))throw Error('Invalid layer outline.');
    if(l.type==='text'){
      validateThumbnailTextEffects(l);
      if(typeof l.text!=='string'||l.text.length>500||typeof l.font!=='string'||l.font.length>60||!number(l.fontSize,8,400)||![400,600,700,800].includes(l.weight)||!color(l.color)||!['left','center','right'].includes(l.align)||typeof l.shadow!=='boolean'||typeof l.italic!=='boolean')throw Error('Invalid thumbnail text.');
      for(const [key,min,max] of [['lineHeight',.7,2.5],['letterSpacing',-5,30],['shadowOpacity',0,1],['shadowBlur',0,80],['shadowX',-80,80],['shadowY',-80,80],['boxOpacity',0,1],['boxPadding',0,60]])if(l[key]!==undefined&&!number(l[key],min,max))throw Error('Invalid text spacing or effect.');
      for(const key of ['highlightColor','shadowColor','boxColor'])if(l[key]!==undefined&&!color(l[key]))throw Error('Invalid text effect color.');
      for(const key of ['underline','box','autoFit'])if(l[key]!==undefined&&typeof l[key]!=='boolean')throw Error('Invalid text setting.');
      if(l.textCase!==undefined&&!['none','upper','lower'].includes(l.textCase)||l.verticalAlign!==undefined&&!['top','middle','bottom'].includes(l.verticalAlign)||l.highlightMode!==undefined&&!['color','marker'].includes(l.highlightMode)||l.highlightText!==undefined&&(typeof l.highlightText!=='string'||l.highlightText.length>150))throw Error('Invalid text layout or emphasis.');
    }else if(l.type==='image'){
      if(!source(l.source)||!['cover','contain'].includes(l.fit))throw Error('Invalid thumbnail image.');
      photo(l);
    }else if(l.type==='element'||l.type==='texture')validateThumbnailElement(l);
    else if(l.fill!=='transparent'&&!color(l.fill))throw Error('Invalid shape color.');
  }
  return p;
}
