import { drawThumbnailShade } from './thumbnail-photo-effects.mjs';
import { thumbnailArrowDefaults,drawThumbnailArrow } from './thumbnail-arrows.mjs';
export const THUMBNAIL_ELEMENT_GROUPS={brush:'Brush & paint',arrows:'Arrows',objects:'Objects & badges',highlights:'Highlights',symbols:'Symbols',editorial:'Retro & documentary',collage:'Evidence & collage',shades:'Dark shades',textures:'Textures'};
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
  'star-badge':{name:'Five-point star',group:'objects',w:22,h:37,color:'#ffd34e'},
  'seal-badge':{name:'Seal badge',group:'objects',w:24,h:40,color:'#e8bc62'},
  'heart':{name:'Heart',group:'objects',w:22,h:34,color:'#ec5365'},
  'speech-bubble':{name:'Speech bubble',group:'objects',w:33,h:35,color:'#f4e6c7'},
  'thought-bubble':{name:'Thought bubble',group:'objects',w:30,h:38,color:'#f4e6c7'},
  'location-marker':{name:'Location marker',group:'objects',w:15,h:36,color:'#e65142'},
  'target':{name:'Target crosshair',group:'objects',w:23,h:40,color:'#f3d167'},
  'camera':{name:'Camera',group:'objects',w:29,h:34,color:'#cbd8df'},
  'magnifier':{name:'Magnifying glass',group:'objects',w:23,h:41,color:'#f1d796'},
  'compass':{name:'Compass rose',group:'objects',w:24,h:42,color:'#e7cd91'},
  'crown':{name:'Crown',group:'objects',w:29,h:30,color:'#ffd45d'},
  'shield':{name:'Shield',group:'objects',w:23,h:42,color:'#a6c9cd'},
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
  'evidence-tape':{name:'Evidence tape',group:'editorial',w:40,h:12,color:'#e4c579'},
  'torn-paper':{name:'Torn paper strip',group:'editorial',w:52,h:22,color:'#efe3c8'},
  'postcard-frame':{name:'Postcard frame',group:'editorial',w:90,h:88,color:'#f3dfb8'},
  'film-frame':{name:'Film strip frame',group:'editorial',w:88,h:90,color:'#171819'},
  'archive-stamp':{name:'Archive stamp',group:'editorial',w:30,h:17,color:'#bd5541'},
  'redaction':{name:'Redacted lines',group:'editorial',w:40,h:18,color:'#161719'},
  'ruled-note':{name:'Ruled note paper',group:'editorial',w:38,h:40,color:'#ede3cb'},
  'ticket':{name:'Vintage ticket',group:'editorial',w:38,h:22,color:'#eacb91'},
  'red-string':{name:'Evidence string',group:'collage',w:44,h:16,color:'#b72d23'},
  'pushpin':{name:'Red pushpin',group:'collage',w:5,h:9,color:'#b72d23'},
  'photo-corners':{name:'Photo corner mounts',group:'collage',w:38,h:45,color:'#d8c6a0'},
  'lightning':{name:'Versus lightning',group:'collage',w:10,h:25,color:'#ffd42d'},
  'shade-bottom':{name:'Bottom shade',group:'shades',w:100,h:100,color:'#000000',opacity:.8},
  'shade-top':{name:'Top shade',group:'shades',w:100,h:100,color:'#000000',opacity:.8},
  'shade-left':{name:'Left shade',group:'shades',w:100,h:100,color:'#000000',opacity:.8},
  'shade-right':{name:'Right shade',group:'shades',w:100,h:100,color:'#000000',opacity:.8},
  'shade-center':{name:'Center shade',group:'shades',w:100,h:100,color:'#000000',opacity:.8},
  'shade-spotlight':{name:'Spotlight shade',group:'shades',w:100,h:100,color:'#000000',opacity:.85},
  'grain':{name:'Film grain',group:'textures',w:100,h:100,color:'#e0dcd3',opacity:.22,blend:'soft-light'},
  'paper':{name:'Paper fibers',group:'textures',w:100,h:100,color:'#e8ddc6',opacity:.18,blend:'multiply'},
  'dust':{name:'Dust specks',group:'textures',w:100,h:100,color:'#f4ede3',opacity:.35,blend:'screen'},
  'scratches':{name:'Film scratches',group:'textures',w:100,h:100,color:'#eee8dc',opacity:.22,blend:'screen'},
  'halftone':{name:'Halftone dots',group:'textures',w:100,h:100,color:'#161b1c',opacity:.18,blend:'multiply'},
  'linen':{name:'Linen weave',group:'textures',w:100,h:100,color:'#ddd7ca',opacity:.2,blend:'soft-light'},
  'newsprint':{name:'Newsprint',group:'textures',w:100,h:100,color:'#2c271f',opacity:.2,blend:'multiply'},
  'aged-paper':{name:'Aged paper',group:'textures',w:100,h:100,color:'#bb8e53',opacity:.3,blend:'multiply'},
  'grunge':{name:'Grunge speckles',group:'textures',w:100,h:100,color:'#29241f',opacity:.25,blend:'multiply'},
  'scanlines':{name:'Retro scanlines',group:'textures',w:100,h:100,color:'#151a1d',opacity:.25,blend:'multiply'},
  'crosshatch':{name:'Crosshatch',group:'textures',w:100,h:100,color:'#332f2a',opacity:.2,blend:'multiply'},
  'film-burn':{name:'Film light leaks',group:'textures',w:100,h:100,color:'#f09b48',opacity:.3,blend:'screen'},
  'photocopy':{name:'Photocopy noise',group:'textures',w:100,h:100,color:'#1d2022',opacity:.25,blend:'multiply'},
  'worn-print':{name:'Worn print',group:'textures',w:100,h:100,color:'#e9d7b6',opacity:.3,blend:'screen'},
};
export const THUMBNAIL_BLEND_MODES={'source-over':'Normal',multiply:'Multiply',screen:'Screen',overlay:'Overlay','soft-light':'Soft light'};
export function thumbnailRandom(seed){let value=seed>>>0;return()=>{value=(Math.imul(1664525,value)+1013904223)>>>0;return value/4294967296;};}
export function thumbnailElementDefaults(key){
  const spec=Object.hasOwn(THUMBNAIL_ELEMENTS,key)&&THUMBNAIL_ELEMENTS[key];if(!spec)throw Error('Choose an element from the library.');
  const texture=spec.group==='textures';
  return{element:key,name:spec.name,w:spec.w,h:spec.h,fill:spec.color,opacity:spec.opacity??1,seed:217,elementWeight:1,roughness:.6,flipX:false,flipY:false,locked:texture||spec.group==='shades',...(texture?{blendMode:spec.blend,textureScale:1,textureDensity:.45}:{}),...(spec.group==='arrows'?thumbnailArrowDefaults(key):{})};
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
export function drawThumbnailElement(ctx,l,b,unit=1){
  if(l.arrowPoints){drawThumbnailArrow(ctx,l,b,unit);return;}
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
  if(key==='star-badge'||key==='seal-badge'||key==='compass'){
    const count=key==='seal-badge'?24:key==='compass'?8:10;ctx.beginPath();
    for(let i=0;i<count;i++){const a=i/count*Math.PI*2-Math.PI/2,r=i%2?(key==='seal-badge'?.39:key==='compass'?.13:.2):.46;i?ctx.lineTo(...p(.5+Math.cos(a)*r,.5+Math.sin(a)*r)):ctx.moveTo(...p(.5+Math.cos(a)*r,.5+Math.sin(a)*r));}ctx.closePath();ctx.fill();
    if(key==='seal-badge'){ctx.lineWidth=Math.min(w,h)*.025;ctx.beginPath();ctx.ellipse(w*.5,h*.5,w*.32,h*.32,0,0,Math.PI*2);ctx.stroke();}
  }else if(key==='heart'){
    ctx.beginPath();ctx.moveTo(...p(.5,.94));ctx.bezierCurveTo(...p(-.25,.45),...p(.14,-.18),...p(.5,.22));ctx.bezierCurveTo(...p(.86,-.18),...p(1.25,.45),...p(.5,.94));ctx.closePath();ctx.fill();
  }else if(key==='speech-bubble'||key==='thought-bubble'){
    ctx.beginPath();ctx.ellipse(w*.5,h*.39,w*.46,h*.34,0,0,Math.PI*2);ctx.fill();
    if(key==='speech-bubble'){ctx.beginPath();ctx.moveTo(...p(.2,.55));ctx.lineTo(...p(.14,.94));ctx.lineTo(...p(.46,.65));ctx.closePath();ctx.fill();}
    else for(const [x,y,r]of [[.25,.77,.09],[.12,.94,.045]]){ctx.beginPath();ctx.ellipse(x*w,y*h,r*w,r*h,0,0,Math.PI*2);ctx.fill();}
  }else if(key==='location-marker'){
    ctx.beginPath();ctx.moveTo(...p(.5,.97));ctx.bezierCurveTo(...p(.4,.7),...p(.04,.5),...p(.04,.3));ctx.bezierCurveTo(...p(.04,-.05),...p(.96,-.05),...p(.96,.3));ctx.bezierCurveTo(...p(.96,.5),...p(.6,.7),...p(.5,.97));ctx.closePath();ctx.fill();ctx.globalCompositeOperation='destination-out';ctx.beginPath();ctx.ellipse(w*.5,h*.29,w*.18,h*.14,0,0,Math.PI*2);ctx.fill();
  }else if(key==='target'){
    ctx.lineWidth=Math.max(1,Math.min(w,h)*.035*weight);for(const r of [.2,.38]){ctx.beginPath();ctx.ellipse(w*.5,h*.5,w*r,h*r,0,0,Math.PI*2);ctx.stroke();}ctx.beginPath();for(const [a,b]of [[[.5,.02],[.5,.3]],[[.5,.7],[.5,.98]],[[.02,.5],[.3,.5]],[[.7,.5],[.98,.5]]]){ctx.moveTo(...p(...a));ctx.lineTo(...p(...b));}ctx.stroke();
  }else if(key==='camera'){
    ctx.beginPath();ctx.roundRect(w*.05,h*.22,w*.9,h*.66,Math.min(w,h)*.08);ctx.fill();ctx.fillRect(w*.18,h*.08,w*.3,h*.25);ctx.globalCompositeOperation='destination-out';ctx.beginPath();ctx.ellipse(w*.55,h*.54,w*.22,h*.25,0,0,Math.PI*2);ctx.fill();
  }else if(key==='magnifier'){
    ctx.lineWidth=Math.max(1,Math.min(w,h)*.09*weight);ctx.beginPath();ctx.ellipse(w*.4,h*.36,w*.3,h*.29,0,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(...p(.63,.61));ctx.lineTo(...p(.93,.94));ctx.stroke();
  }else if(key==='crown'){
    ctx.beginPath();for(const [i,point]of [[.08,.2],[.32,.48],[.5,.03],[.68,.48],[.92,.2],[.83,.85],[.17,.85]].entries())i?ctx.lineTo(...p(...point)):ctx.moveTo(...p(...point));ctx.closePath();ctx.fill();ctx.fillRect(w*.18,h*.91,w*.64,h*.06);
  }else if(key==='shield'){
    ctx.beginPath();ctx.moveTo(...p(.5,.03));ctx.lineTo(...p(.94,.2));ctx.bezierCurveTo(...p(.94,.65),...p(.75,.84),...p(.5,.97));ctx.bezierCurveTo(...p(.25,.84),...p(.06,.65),...p(.06,.2));ctx.closePath();ctx.fill();
  }else if(key==='red-string'){
    ctx.save();ctx.shadowColor='#000000aa';ctx.shadowBlur=3;ctx.shadowOffsetY=3;ctx.lineWidth=Math.max(1,Math.min(w,h)*.035*weight);ctx.beginPath();ctx.moveTo(...p(.04,.3));ctx.quadraticCurveTo(...p(.5,.75),...p(.96,.3));ctx.stroke();
    for(const x of [.04,.96]){ctx.beginPath();ctx.arc(x*w,h*.3,Math.max(3,Math.min(w,h)*.1),0,Math.PI*2);ctx.fill();}ctx.restore();
  }else if(key==='pushpin'){
    ctx.save();ctx.shadowColor='#000000aa';ctx.shadowBlur=4;ctx.shadowOffsetY=h*.08;ctx.lineWidth=w*.08;ctx.strokeStyle='#d2c2b0';ctx.beginPath();ctx.moveTo(...p(.5,.45));ctx.lineTo(...p(.5,.94));ctx.stroke();const g=ctx.createRadialGradient(w*.38,h*.24,0,w*.5,h*.3,w*.4);g.addColorStop(0,'#fff1c9');g.addColorStop(.25,ink);g.addColorStop(1,'#3c0b0b');ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(w*.5,h*.32,w*.39,h*.24,0,0,Math.PI*2);ctx.fill();ctx.restore();
  }else if(key==='photo-corners'){
    for(const [x,y,sx,sy]of [[.02,.02,1,1],[.98,.02,-1,1],[.02,.98,1,-1],[.98,.98,-1,-1]]){ctx.beginPath();ctx.moveTo(...p(x,y));ctx.lineTo(...p(x+sx*.17,y));ctx.lineTo(...p(x,y+sy*.17));ctx.closePath();ctx.fill();}
  }else if(key==='lightning'){
    ctx.beginPath();for(const [i,point]of [[.57,.02],[.1,.57],[.44,.54],[.28,.98],[.94,.35],[.59,.4]].entries())i?ctx.lineTo(...p(...point)):ctx.moveTo(...p(...point));ctx.closePath();ctx.fill();
  }else if(key.startsWith('shade-')){
    drawThumbnailShade(ctx,0,0,w,h,key.slice(6),ink,1,rough);
  }else if(key==='evidence-tape'||key==='torn-paper'||key==='ticket'){
    ctx.beginPath();
    for(let i=0;i<=36;i++){const x=.02+i/36*.96,y=.08+(random()-.5)*(key==='torn-paper'?.13:.04)*rough;i?ctx.lineTo(...p(x,y)):ctx.moveTo(...p(x,y));}
    for(let i=36;i>=0;i--)ctx.lineTo(...p(.02+i/36*.96,.92+(random()-.5)*(key==='torn-paper'?.13:.04)*rough));
    ctx.closePath();ctx.fill();
    if(key==='ticket'){ctx.globalCompositeOperation='destination-out';for(const x of [.02,.98]){ctx.beginPath();ctx.ellipse(x*w,h/2,w*.045,h*.16,0,0,Math.PI*2);ctx.fill();}ctx.globalCompositeOperation='source-over';ctx.globalAlpha*=.5;ctx.lineWidth=Math.max(1,h*.012);ctx.setLineDash([h*.04,h*.04]);ctx.strokeRect(w*.13,h*.19,w*.74,h*.62);}
    if(key==='evidence-tape'){ctx.globalAlpha*=.2;ctx.lineWidth=h*.025;for(let i=0;i<14;i++){ctx.beginPath();ctx.moveTo(w*(i/14),h*.1);ctx.lineTo(w*(i/14+.07),h*.9);ctx.stroke();}}
  }else if(key==='postcard-frame'||key==='film-frame'){
    const film=key==='film-frame';ctx.lineWidth=Math.max(1,Math.min(w,h)*(film?.12:.022)*weight);ctx.strokeRect(w*.07,h*.07,w*.86,h*.86);
    if(film){ctx.globalCompositeOperation='destination-out';for(let i=0;i<10;i++)for(const x of [.035,.93])ctx.fillRect(w*x,h*(.06+i*.09),w*.035,h*.045);}
    else{ctx.lineWidth=Math.max(1,Math.min(w,h)*.004);ctx.strokeRect(w*.1,h*.1,w*.8,h*.8);}
  }else if(key==='archive-stamp'){
    ctx.save();ctx.translate(w*.5,h*.5);ctx.rotate(-.045);ctx.lineWidth=Math.max(1,h*.045*weight);ctx.strokeRect(-w*.46,-h*.38,w*.92,h*.76);ctx.lineWidth*=.35;ctx.strokeRect(-w*.43,-h*.29,w*.86,h*.58);ctx.font=`700 ${Math.min(h*.35,w*.12)}px Courier New`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('ARCHIVE',0,0,w*.78);ctx.restore();
  }else if(key==='redaction'){
    for(let i=0;i<3;i++)ctx.fillRect(w*.03,h*(.08+i*.31),w*(.94-i*.13),h*.18*weight);
  }else if(key==='ruled-note'){
    ctx.fillRect(w*.02,h*.02,w*.96,h*.96);ctx.globalAlpha*=.25;ctx.strokeStyle='#3f596a';ctx.lineWidth=Math.max(1,h*.006);for(let i=1;i<9;i++){ctx.beginPath();ctx.moveTo(w*.07,h*(.08+i*.09));ctx.lineTo(w*.93,h*(.08+i*.09));ctx.stroke();}ctx.strokeStyle='#994b45';ctx.beginPath();ctx.moveTo(w*.16,h*.03);ctx.lineTo(w*.16,h*.97);ctx.stroke();
  }else if(['dry-brush','paint-swipe','marker-swash','chalk-stroke','highlight-band'].includes(key)){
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
  }else if(l.element==='newsprint'){
    for(let column=0;column<4;column++)for(let row=0;row<40;row++){ctx.globalAlpha=.15+r()*density;ctx.fillRect(column*64+3,row*6+2,32+r()*25,.5+r());}
  }else if(l.element==='aged-paper'){
    ctx.globalAlpha=.1+density*.2;ctx.fillRect(0,0,256,256);
    for(let i=0;i<density*45;i++){const x=r()*256,y=r()*256,radius=8+r()*60,g=ctx.createRadialGradient(x,y,0,x,y,radius);g.addColorStop(0,l.fill);g.addColorStop(1,l.fill+'00');ctx.globalAlpha=.1+r()*.25;ctx.fillStyle=g;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);}
  }else if(l.element==='grunge'||l.element==='photocopy'||l.element==='worn-print'){
    const count=density*(l.element==='photocopy'?6500:1800);
    for(let i=0;i<count;i++){ctx.globalAlpha=.1+r()*.8;const x=r()*256,y=r()*256,size=l.element==='photocopy'?.4+r()*1.5:.5+r()*4;ctx.fillRect(x,y,size,size*(.3+r()));}
    if(l.element==='worn-print'){ctx.globalAlpha=.2;ctx.lineWidth=.8;for(let i=0;i<density*100;i++){const x=r()*256,y=r()*256;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+6+r()*35,y+(r()-.5)*8);ctx.stroke();}}
  }else if(l.element==='scanlines'){
    ctx.globalAlpha=.25+density*.6;for(let y=0;y<256;y+=5)ctx.fillRect(0,y,256,.5+density*1.5);
  }else if(l.element==='crosshatch'){
    ctx.lineWidth=.4+density;ctx.globalAlpha=.2+density*.5;for(let x=-256;x<512;x+=12){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+256,256);ctx.moveTo(x,0);ctx.lineTo(x-256,256);ctx.stroke();}
  }else if(l.element==='film-burn'){
    for(let i=0;i<3;i++){const x=r()*256,y=r()*256,radius=60+r()*120,g=ctx.createRadialGradient(x,y,0,x,y,radius);g.addColorStop(0,l.fill);g.addColorStop(.3,l.fill+'aa');g.addColorStop(1,l.fill+'00');ctx.globalAlpha=.25+density*.65;ctx.fillStyle=g;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);}
  }else{
    ctx.lineWidth=.5;for(let i=0;i<256;i+=4){ctx.globalAlpha=.15+density*r();ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,256);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(256,i);ctx.stroke();}
  }
  tiles.set(key,tile);if(tiles.size>24)tiles.delete(tiles.keys().next().value);return tile;
}
export function drawThumbnailTexture(ctx,l,b,unit=1){
  if(l.element==='film-burn'){
    const random=thumbnailRandom(l.seed);ctx.save();ctx.globalCompositeOperation=l.blendMode||'screen';ctx.translate(-b.w/2,-b.h/2);ctx.globalAlpha*=.25+(l.textureDensity??.45)*.65;
    for(let i=0;i<3;i++){
      const x=(i%2?1.05:-.05)*b.w,y=random()*b.h,radius=Math.min(b.w,b.h)*(.4+random()*.45)*(l.textureScale??1),g=ctx.createRadialGradient(x,y,0,x,y,radius);
      g.addColorStop(0,l.fill);g.addColorStop(.3,l.fill+'aa');g.addColorStop(1,l.fill+'00');ctx.fillStyle=g;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
    }
    ctx.restore();return;
  }
  const pattern=ctx.createPattern(textureTile(l),'repeat');if(!pattern)return;
  ctx.save();ctx.globalCompositeOperation=l.blendMode||'soft-light';ctx.translate(-b.w/2,-b.h/2);const scale=(l.textureScale??1)*unit;ctx.scale(scale,scale);ctx.fillStyle=pattern;ctx.fillRect(0,0,b.w/scale,b.h/scale);ctx.restore();
}
