import { animationKeysOf } from './map-timing.mjs';
import { easings } from './easings.mjs';

export const TEXT_ANIMATIONS = { none:'No animation', fade:'Fade in', slide:'Slide up', pop:'Pop in', typewriter:'Typewriter', counter:'Number counter' };
const clamp=t=>Math.max(0,Math.min(1,t));
const segmenter=new Intl.Segmenter('en',{granularity:'grapheme'});
const segments=text=>[...segmenter.segment(text)].map(part=>part.segment);
const formats=new Map();
function formatCounter(a,value){
  const decimals=a.counterDecimals??0,grouped=a.counterGrouping!==false,key=`${decimals}:${grouped}`;
  if(!formats.has(key))formats.set(key,new Intl.NumberFormat('en-US',{minimumFractionDigits:decimals,maximumFractionDigits:decimals,useGrouping:grouped}));
  // Avoid displaying a negative zero while a countdown crosses zero.
  const rounded=Number(value.toFixed(decimals));
  return (a.counterPrefix||'')+formats.get(key).format(Object.is(rounded,-0)?0:rounded)+(a.counterSuffix||'');
}
/** Pure frame sampling keeps scrubbing, splitting and video export deterministic. */
export function textAnimationAt(a,frame,text){
  if(!a.textAnimation)return null;
  const keys=animationKeysOf(a),raw=clamp((frame-keys.start)/Math.max(1,keys.end-keys.start));
  const p=clamp((easings[a.easing]||easings.easeInOut)(raw));
  const state={text,alpha:1,scale:1,offsetY:0};
  if(a.textAnimation==='fade')state.alpha=p;
  else if(a.textAnimation==='slide'){state.alpha=p;state.offsetY=(1-p)*28;}
  else if(a.textAnimation==='pop'){state.alpha=clamp(p*2);state.scale=.65+.35*easings.backOut(raw);}
  else if(a.textAnimation==='typewriter'){
    const chars=segments(text);state.revealCount=chars.slice(0,Math.floor(chars.length*raw)).join('').length;
  }else if(a.textAnimation==='counter'){
    const from=a.counterFrom??0,to=a.counterTo??100;
    state.text=formatCounter(a,raw===1?to:raw===0?from:from+(to-from)*p);
    const start=formatCounter(a,from),end=formatCounter(a,to);
    state.reserveText=(start.length>end.length?start:end).replace(/\d/g,'8');
  }
  return state;
}
export function validateTextAnimation(a){
  if(a.textAnimation!==undefined&&!Object.hasOwn(TEXT_ANIMATIONS,a.textAnimation))throw Error('Invalid text animation.');
  for(const key of ['counterFrom','counterTo'])if(a[key]!==undefined&&(typeof a[key]!=='number'||!Number.isFinite(a[key])||Math.abs(a[key])>1e12))throw Error('Invalid counter value.');
  if(a.counterDecimals!==undefined&&(!Number.isInteger(a.counterDecimals)||a.counterDecimals<0||a.counterDecimals>6))throw Error('Invalid counter decimal places.');
  for(const key of ['counterPrefix','counterSuffix'])if(a[key]!==undefined&&(typeof a[key]!=='string'||a[key].length>40))throw Error('Invalid counter prefix or suffix.');
  if(a.counterGrouping!==undefined&&typeof a.counterGrouping!=='boolean')throw Error('Invalid counter grouping.');
}
