export const THUMBNAIL_ELEMENT_GROUPS={brush:'Brush & paint',arrows:'Arrows',highlights:'Highlights',symbols:'Symbols',textures:'Textures'};
export const THUMBNAIL_ELEMENTS={
  'dry-brush':{name:'Dry brush',group:'brush',w:48,h:17,color:'#ede4cc'},
  'paint-swipe':{name:'Paint swipe',group:'brush',w:42,h:20,color:'#efe4cd'},
  'marker-swash':{name:'Marker swash',group:'brush',w:46,h:13,color:'#f3d268',opacity:.7},
  'chalk-stroke':{name:'Chalk stroke',group:'brush',w:44,h:14,color:'#efeee6'},
  'hand-arrow':{name:'Freehand arrow',group:'arrows',w:30,h:23,color:'#f7e3ab'},
  'curved-arrow':{name:'Curved arrow',group:'arrows',w:32,h:28,color:'#f7e3ab'},
  'loop-arrow':{name:'Loop arrow',group:'arrows',w:32,h:30,color:'#f7e3ab'},
  'zigzag-arrow':{name:'Zigzag arrow',group:'arrows',w:30,h:26,color:'#f7e3ab'},
  'swoosh-arrow':{name:'Swoosh arrow',group:'arrows',w:32,h:24,color:'#f7e3ab'},
  'double-arrow':{name:'Double-ended arrow',group:'arrows',w:34,h:21,color:'#f7e3ab'},
  'rough-circle':{name:'Hand-drawn circle',group:'highlights',w:25,h:42,color:'#f4d26c'},
  'underline-stroke':{name:'Scribble underline',group:'highlights',w:40,h:10,color:'#f4d26c'},
  'double-underline':{name:'Double underline',group:'highlights',w:40,h:12,color:'#f4d26c'},
  'highlight-band':{name:'Brush highlight',group:'highlights',w:43,h:11,color:'#f6da6a',opacity:.45},
  'focus-brackets':{name:'Focus brackets',group:'highlights',w:30,h:40,color:'#efeee6'},
  'burst':{name:'Attention rays',group:'highlights',w:30,h:44,color:'#f3d273'},
  'question':{name:'Question mark',group:'symbols',w:14,h:30,color:'#f5e6c2'},
  'exclamation':{name:'Exclamation mark',group:'symbols',w:12,h:28,color:'#f5e6c2'},
  'asterisk':{name:'Asterisk',group:'symbols',w:17,h:28,color:'#efe6ce'},
  'sparkle':{name:'Sparkle',group:'symbols',w:16,h:28,color:'#efe6ce'},
  'check':{name:'Check mark',group:'symbols',w:20,h:24,color:'#d2e8c6'},
  'cross':{name:'Cross mark',group:'symbols',w:18,h:28,color:'#edbcad'},
  'grain':{name:'Film grain',group:'textures',w:100,h:100,color:'#e0dcd3',opacity:.22,blend:'soft-light'},
  'paper':{name:'Paper fibers',group:'textures',w:100,h:100,color:'#e8ddc6',opacity:.18,blend:'multiply'},
  'dust':{name:'Dust specks',group:'textures',w:100,h:100,color:'#f4ede3',opacity:.35,blend:'screen'},
  'scratches':{name:'Film scratches',group:'textures',w:100,h:100,color:'#eee8dc',opacity:.22,blend:'screen'},
  'halftone':{name:'Halftone dots',group:'textures',w:100,h:100,color:'#161b1c',opacity:.18,blend:'multiply'},
  'linen':{name:'Linen weave',group:'textures',w:100,h:100,color:'#ddd7ca',opacity:.2,blend:'soft-light'},
};
export const THUMBNAIL_BLEND_MODES={'source-over':'Normal',multiply:'Multiply',screen:'Screen',overlay:'Overlay','soft-light':'Soft light'};
export function thumbnailRandom(seed){let value=seed>>>0;return()=>{value=(Math.imul(1664525,value)+1013904223)>>>0;return value/4294967296;};}
export function thumbnailElementDefaults(key){
  const spec=Object.hasOwn(THUMBNAIL_ELEMENTS,key)&&THUMBNAIL_ELEMENTS[key];if(!spec)throw Error('Choose an element from the library.');
  const texture=spec.group==='textures';
  return{element:key,name:spec.name,w:spec.w,h:spec.h,fill:spec.color,opacity:spec.opacity??1,seed:217,elementWeight:1,roughness:.6,flipX:false,flipY:false,locked:texture,...(texture?{blendMode:spec.blend,textureScale:1,textureDensity:.45}:{})};
}
export function validateThumbnailElement(l){
  const spec=Object.hasOwn(THUMBNAIL_ELEMENTS,l.element)&&THUMBNAIL_ELEMENTS[l.element],number=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
  if(!spec||(spec.group==='textures')!==(l.type==='texture')||!/^#[a-f\d]{6}$/i.test(l.fill))throw Error('Invalid thumbnail element.');
  if(!Number.isInteger(l.seed)||!number(l.seed,0,999999999))throw Error('Invalid element variation.');
  if(!number(l.elementWeight,.4,3)||!number(l.roughness,0,1)||typeof l.flipX!=='boolean'||typeof l.flipY!=='boolean')throw Error('Invalid element style.');
  if(l.type==='texture'&&(!Object.hasOwn(THUMBNAIL_BLEND_MODES,l.blendMode)||!number(l.textureScale,.25,4)||!number(l.textureDensity,.05,1)))throw Error('Invalid texture settings.');
}
function arrowHead(ctx,x,y,angle,length){ctx.moveTo(x-Math.cos(angle-.55)*length,y-Math.sin(angle-.55)*length);ctx.lineTo(x,y);ctx.lineTo(x-Math.cos(angle+.55)*length,y-Math.sin(angle+.55)*length);}
/** Composite ink once so overlapping bristles respect the layer's opacity. */
const marks=new Map();let markPixels=0;
export function drawThumbnailElement(ctx,l,b){
  const scale=Math.min(1,4096/Math.max(b.w,b.h),Math.sqrt(2e6/(b.w*b.h))),w=Math.max(1,Math.ceil(b.w*scale)),h=Math.max(1,Math.ceil(b.h*scale));
  const key=[l.element,l.seed,l.fill,l.elementWeight,l.roughness,l.flipX,l.flipY,w,h].join(':');
  let mark=marks.get(key);
  if(!mark){
    mark=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):Object.assign(document.createElement('canvas'),{width:w,height:h});
    const ink=mark.getContext('2d');ink.translate(w/2,h/2);drawInk(ink,l,{w,h});marks.set(key,mark);markPixels+=w*h;
    while((markPixels>8e6||marks.size>32)&&marks.size>1){const oldest=marks.keys().next().value,tile=marks.get(oldest);markPixels-=tile.width*tile.height;marks.delete(oldest);}
  }
  ctx.drawImage(mark,-b.w/2,-b.h/2,b.w,b.h);
}
/** Authored canvas marks; the stored seed keeps their ink details stable. */
function drawInk(ctx,l,b){
  const w=b.w,h=b.h,key=l.element,random=thumbnailRandom(l.seed),weight=l.elementWeight??1,rough=l.roughness??.6;
  const p=(x,y)=>[x*w,y*h],ink=l.fill,baseAlpha=ctx.globalAlpha;
  ctx.save();ctx.translate(-w/2,-h/2);ctx.scale(l.flipX?-1:1,l.flipY?-1:1);if(l.flipX)ctx.translate(-w,0);if(l.flipY)ctx.translate(0,-h);
  ctx.fillStyle=ink;ctx.strokeStyle=ink;ctx.lineCap='round';ctx.lineJoin='round';
  if(['dry-brush','paint-swipe','marker-swash','chalk-stroke','highlight-band'].includes(key)){
    const dry=key==='dry-brush',chalk=key==='chalk-stroke',paint=key==='paint-swipe',thickness=Math.min(.43,.31*weight),top=.5-thickness,bottom=.5+thickness;
    // One continuous swipe with uneven bristle tips and a gently swept edge.
    ctx.beginPath();
    for(let i=0;i<=60;i++){const x=.035+i/60*.93,y=top-Math.sin(x*Math.PI)*.055+(random()-.5)*.045*rough;i?ctx.lineTo(...p(x,y)):ctx.moveTo(...p(x,y));}
    for(let i=0;i<=24;i++)ctx.lineTo(...p(.965-random()*.055*rough,top+i/24*thickness*2));
    for(let i=60;i>=0;i--){const x=.035+i/60*.93;ctx.lineTo(...p(x,bottom-Math.sin(x*Math.PI)*.04+(random()-.5)*.045*rough));}
    for(let i=24;i>=0;i--)ctx.lineTo(...p(.035+random()*.075*rough,top+i/24*thickness*2));
    ctx.closePath();ctx.fill();
    // These erasures happen inside the isolated ink canvas, leaving the photo intact.
    ctx.globalCompositeOperation='destination-out';
    const fibers=dry?90:chalk?22:paint?30:16;
    for(let i=0;i<fibers;i++){
      const y=top+random()*thickness*2,start=random()*.32,end=.72+random()*.28;
      ctx.globalAlpha=baseAlpha*(dry?.2+random()*.7:paint?.04+random()*.12:.08+random()*.2)*(.2+rough*.8);ctx.lineWidth=Math.max(.2,h*(dry?.001+random()*.004:.001+random()*.003));
      ctx.beginPath();ctx.moveTo(...p(start,y));ctx.bezierCurveTo(...p(.3,y-.07),...p(.65,y-.045),...p(end,y));ctx.stroke();
    }
    if(dry||chalk){
      const flecks=chalk?Math.min(8000,Math.max(800,w*h/20)):110;
      for(let i=0;i<flecks;i++){
        const x=random()*w,y=random()*h;ctx.globalAlpha=baseAlpha*(.2+random()*.75)*(.3+rough*.7);ctx.beginPath();
        ctx.ellipse(x,y,Math.max(.3,w*(chalk?.0005+random()*.0018:.003+random()*.018)),Math.max(.25,h*(chalk?.001+random()*.005:.001+random()*.008)),0,0,Math.PI*2);ctx.fill();
      }
    }
  }else if(key.endsWith('arrow')){
    const width=Math.max(1,Math.min(w,h)*.045*weight);ctx.lineWidth=width;
    ctx.beginPath();let end=p(.92,.25),tangent=p(.56,.35);
    if(key==='hand-arrow'){ctx.moveTo(...p(.05,.8));ctx.bezierCurveTo(...p(.35,.72),...p(.56,.35),...end);}
    else if(key==='curved-arrow'){ctx.moveTo(...p(.06,.86));tangent=p(.64,.05);end=p(.93,.3);ctx.bezierCurveTo(...p(.24,.02),...tangent,...end);}
    else if(key==='loop-arrow'){ctx.moveTo(...p(.04,.86));ctx.bezierCurveTo(...p(.86,.96),...p(.85,.03),...p(.44,.16));tangent=p(.58,.69);end=p(.94,.22);ctx.bezierCurveTo(...p(.08,.28),...tangent,...end);}
    else if(key==='zigzag-arrow'){ctx.moveTo(...p(.04,.72));for(const point of [[.3,.82],[.4,.26],[.61,.56],[.93,.15]])ctx.lineTo(...p(...point));tangent=p(.61,.56);end=p(.93,.15);}
    else if(key==='double-arrow'){const start=p(.06,.72);end=p(.94,.72);tangent=p(.78,.25);ctx.moveTo(...start);ctx.bezierCurveTo(...p(.22,.25),...tangent,...end);arrowHead(ctx,...start,Math.atan2(start[1]-.25*h,start[0]-.22*w),Math.min(w,h)*.23);}
    else if(key==='swoosh-arrow'){
      ctx.moveTo(...p(.03,.85));ctx.bezierCurveTo(...p(.42,.83),...p(.48,.28),...p(.8,.23));ctx.lineTo(...p(.74,.06));ctx.lineTo(...p(.98,.18));ctx.lineTo(...p(.82,.5));ctx.lineTo(...p(.83,.34));ctx.bezierCurveTo(...p(.52,.4),...p(.48,.98),...p(.03,.85));ctx.closePath();ctx.fill();ctx.restore();return;
    }
    arrowHead(ctx,...end,Math.atan2(end[1]-tangent[1],end[0]-tangent[0]),Math.min(w,h)*.24);ctx.stroke();
    ctx.globalAlpha*=.35;ctx.lineWidth=width*.3;ctx.translate((random()-.5)*width*rough,(random()-.5)*width*rough);ctx.stroke();
  }else if(key==='rough-circle'){
    ctx.lineWidth=Math.max(1,Math.min(w,h)*.022*weight);
    for(let ring=0;ring<2;ring++){ctx.beginPath();for(let i=0;i<=120;i++){const a=i/120*Math.PI*2,r=1+(random()-.5)*rough*.06;const point=p(.5+Math.cos(a)*.44*r,.5+Math.sin(a)*.43*r);i?ctx.lineTo(...point):ctx.moveTo(...point);}ctx.stroke();ctx.globalAlpha*=.45;}
  }else if(key==='underline-stroke'||key==='double-underline'){
    ctx.lineWidth=Math.max(1,h*.11*weight);const count=key==='double-underline'?2:1;
    for(let i=0;i<count;i++){const y=.3+i*.4;ctx.beginPath();ctx.moveTo(...p(.03,y+.12));ctx.bezierCurveTo(...p(.3,y-.1*rough),...p(.65,y+.1*rough),...p(.97,y));ctx.stroke();}
  }else if(key==='focus-brackets'){
    ctx.lineWidth=Math.max(1,Math.min(w,h)*.025*weight);ctx.beginPath();
    for(const points of [[[.2,.06],[.05,.06],[.05,.94],[.2,.94]],[[.8,.06],[.95,.06],[.95,.94],[.8,.94]]])points.forEach((point,i)=>i?ctx.lineTo(...p(...point)):ctx.moveTo(...p(...point)));ctx.stroke();
  }else if(key==='burst'){
    ctx.lineWidth=Math.max(1,Math.min(w,h)*.025*weight);for(let i=0;i<14;i++){const a=i/14*Math.PI*2,r=.34+random()*.03*rough;ctx.beginPath();ctx.moveTo(...p(.5+Math.cos(a)*r,.5+Math.sin(a)*r));ctx.lineTo(...p(.5+Math.cos(a)*.48,.5+Math.sin(a)*.48));ctx.stroke();}
  }else if(key==='question'||key==='exclamation'){
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`800 ${h*.92}px Arial`;ctx.fillText(key==='question'?'?':'!',w/2,h*.52,w*.94);
  }else if(key==='sparkle'){
    ctx.beginPath();for(const [i,point] of [[.5,.02],[.61,.37],[.98,.5],[.61,.62],[.5,.98],[.38,.62],[.02,.5],[.38,.37]].entries())i?ctx.lineTo(...p(...point)):ctx.moveTo(...p(...point));ctx.closePath();ctx.fill();
  }else{
    ctx.lineWidth=Math.max(1,Math.min(w,h)*.075*weight);ctx.beginPath();
    if(key==='check'){ctx.moveTo(...p(.08,.52));ctx.lineTo(...p(.38,.84));ctx.lineTo(...p(.94,.12));}
    else if(key==='cross'){ctx.moveTo(...p(.12,.1));ctx.lineTo(...p(.9,.9));ctx.moveTo(...p(.9,.1));ctx.lineTo(...p(.1,.9));}
    else for(let i=0;i<3;i++){const a=i*Math.PI/3;ctx.moveTo(...p(.5-Math.cos(a)*.43,.5-Math.sin(a)*.43));ctx.lineTo(...p(.5+Math.cos(a)*.43,.5+Math.sin(a)*.43));}
    ctx.stroke();
  }
  ctx.restore();
}
const tiles=new Map();
function textureTile(l){
  const key=[l.element,l.seed,l.fill,l.textureDensity].join(':');if(tiles.has(key))return tiles.get(key);
  const tile=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(256,256):Object.assign(document.createElement('canvas'),{width:256,height:256}),ctx=tile.getContext('2d'),r=thumbnailRandom(l.seed),density=l.textureDensity??.45;
  const rgb=l.fill.match(/[a-f\d]{2}/gi).map(v=>parseInt(v,16));ctx.fillStyle=l.fill;ctx.strokeStyle=l.fill;
  if(l.element==='grain'||l.element==='paper'){
    const image=ctx.createImageData(256,256),d=image.data;
    for(let i=0;i<d.length;i+=4){const amount=r(),alpha=l.element==='paper'?.5+amount*.4:amount<density?r()*.9:0,light=l.element==='paper'?.85+r()*.15:r()>.5?1:0;for(let c=0;c<3;c++)d[i+c]=rgb[c]*light;d[i+3]=alpha*255;}
    ctx.putImageData(image,0,0);
    if(l.element==='paper'){ctx.lineWidth=.35;ctx.globalAlpha=.3;for(let i=0;i<density*600;i++){const x=r()*256,y=r()*256;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+3+r()*9,y+(r()-.5)*4);ctx.stroke();}}
  }else if(l.element==='dust'){
    for(let i=0;i<density*450;i++){ctx.globalAlpha=.2+r()*.8;ctx.beginPath();ctx.arc(r()*256,r()*256,.3+r()*1.6,0,Math.PI*2);ctx.fill();}
  }else if(l.element==='scratches'){
    for(let i=0;i<density*55;i++){const x=r()*256,y=r()*256;ctx.globalAlpha=.15+r()*.6;ctx.lineWidth=.3+r()*.7;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(r()-.5)*5,y+4+r()*100);ctx.stroke();}
  }else if(l.element==='halftone'){
    const step=16;for(let x=8;x<256;x+=step)for(let y=8;y<256;y+=step){ctx.beginPath();ctx.arc(x,y,1+density*3,0,Math.PI*2);ctx.fill();}
  }else{
    ctx.lineWidth=.5;for(let i=0;i<256;i+=4){ctx.globalAlpha=.15+density*r();ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,256);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(256,i);ctx.stroke();}
  }
  tiles.set(key,tile);if(tiles.size>24)tiles.delete(tiles.keys().next().value);return tile;
}
export function drawThumbnailTexture(ctx,l,b,unit=1){
  const pattern=ctx.createPattern(textureTile(l),'repeat');if(!pattern)return;
  ctx.save();ctx.globalCompositeOperation=l.blendMode||'soft-light';ctx.translate(-b.w/2,-b.h/2);const scale=(l.textureScale??1)*unit;ctx.scale(scale,scale);ctx.fillStyle=pattern;ctx.fillRect(0,0,b.w/scale,b.h/scale);ctx.restore();
}
