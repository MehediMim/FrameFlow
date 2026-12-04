import assert from 'node:assert/strict';
import { textAnimationAt,validateTextAnimation,TEXT_ANIMATIONS } from '../map-text-animation.mjs';
import { splitMapItem,retimeMapItem } from '../map-timing.mjs';

const action={start:10,dur:150,animDur:60,easing:'linear',textAnimation:'counter',counterFrom:0,counterTo:10000,counterDecimals:1,counterPrefix:'$',counterSuffix:' km'};
assert.equal(textAnimationAt(action,10,'').text,'$0.0 km');
assert.equal(textAnimationAt(action,40,'').text,'$5,000.0 km');
assert.equal(textAnimationAt(action,70,'').text,'$10,000.0 km');
assert.equal(textAnimationAt(action,120,'').text,'$10,000.0 km','the final value holds after counting');
assert.equal(textAnimationAt({...action,counterGrouping:false},40,'').text,'$5000.0 km');
assert.equal(textAnimationAt({...action,counterFrom:100,counterTo:0,counterPrefix:'',counterSuffix:'%',counterDecimals:0},40,'').text,'50%','supports counting down');
assert.equal(textAnimationAt({...action,counterFrom:-.001,counterTo:.001,counterDecimals:2,counterPrefix:'',counterSuffix:''},10,'').text,'0.00','negative zero is not displayed');
const timed={...action,animStart:30,animEnd:90};
assert.equal(textAnimationAt(timed,60,'').text,'$5,000.0 km','timeline diamonds control the count');
const source=structuredClone(action),right=splitMapItem(source,40,'right');
assert.deepEqual(textAnimationAt(right,55,''),textAnimationAt(action,55,''),'splitting does not restart the counter');
const moved=structuredClone(action);retimeMapItem(moved,40,moved.dur);
assert.deepEqual(textAnimationAt(moved,70,''),textAnimationAt(action,40,''),'moving a clip preserves its relative timing');
assert.deepEqual(textAnimationAt(action,40,''),textAnimationAt(action,40,''),'sampling is deterministic');
assert.deepEqual(JSON.parse(JSON.stringify(action)),action,'sampling does not modify the action');
for(const mode of Object.keys(TEXT_ANIMATIONS)){
  const a={...action,textAnimation:mode};validateTextAnimation(a);
  const end=textAnimationAt(a,70,'Hello');assert.equal(end.alpha,1);assert.equal(end.scale,1);assert.equal(end.offsetY,0);
}
assert.equal(textAnimationAt({...action,textAnimation:'fade'},10,'Hello').alpha,0);
assert.equal(textAnimationAt({...action,textAnimation:'slide'},40,'Hello').offsetY,14);
assert.ok(textAnimationAt({...action,textAnimation:'pop'},10,'Hello').scale<1);
assert.equal(textAnimationAt({...action,textAnimation:'none'},10,'Hello').alpha,1);
const typed={...action,textAnimation:'typewriter'},unicode='A👨‍👩‍👧‍👦বাংলা';
const graphemes=[...new Intl.Segmenter('en',{granularity:'grapheme'}).segment(unicode)].map(s=>s.segment);
for(let frame=10;frame<=70;frame++){
  const state=textAnimationAt(typed,frame,unicode),expected=graphemes.slice(0,Math.floor(graphemes.length*(frame-10)/60)).join('');
  assert.equal(unicode.slice(0,state.revealCount),expected,'typing keeps emoji and Bangla characters intact');
}
for(const invalid of [{textAnimation:'unknown'},{counterFrom:Infinity},{counterTo:1e13},{counterDecimals:1.5},{counterDecimals:7},{counterPrefix:'x'.repeat(41)},{counterGrouping:'yes'}])assert.throws(()=>validateTextAnimation({...action,...invalid}));
assert.equal(textAnimationAt({start:0,dur:30},0,'Legacy'),null,'existing text retains its original animation');
console.log('Text animations: timing, counters, formatting, typewriter Unicode, splitting, deterministic sampling and validation passed');
