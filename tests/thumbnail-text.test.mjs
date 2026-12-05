import assert from 'node:assert/strict';
import { wrapThumbnailText,thumbnailHighlights,thumbnailDisplayText,thumbnailContrastColor,layoutThumbnailText,THUMBNAIL_TEXT_PRESETS } from '../thumbnail-text.mjs';
import { newThumbnailProject,thumbnailLayer,validateThumbnailProject } from '../thumbnail-project.mjs';
import { THUMBNAIL_TEXT_EFFECT_PRESETS,THUMBNAIL_TEXT_SHEAR_PRESETS,thumbnailTextTransform,thumbnailWarpProfile } from '../thumbnail-text-effects.mjs';

const wrapped=wrapThumbnailText(s=>s.length,'A red fox jumps',6);
assert.deepEqual(wrapped,[{text:'A red',start:0},{text:'fox',start:6},{text:'jumps',start:10}],'wrapping retains source offsets for word styling');
assert.deepEqual(wrapThumbnailText(s=>s.length,'First\n\nLast',20).map(l=>[l.text,l.start]),[['First',0],['',6],['Last',7]]);
const unicode='A👨‍👩‍👧‍👦বাংলা',segmenter=new Intl.Segmenter('en',{granularity:'grapheme'});
const unicodeLines=wrapThumbnailText(s=>[...segmenter.segment(s)].length,unicode,2);
assert.equal(unicodeLines.map(l=>l.text).join(''),unicode,'wrapping preserves Bangla and emoji graphemes');
assert.ok(unicodeLines.every(l=>[...segmenter.segment(l.text)].length<=2));
assert.deepEqual(thumbnailHighlights('THE STORY story','story'),[{start:4,end:9},{start:10,end:15}]);
assert.deepEqual(thumbnailHighlights('New York is new','new | new york'),[{start:0,end:8},{start:12,end:15}],'overlapping phrase highlights merge');
assert.equal(thumbnailDisplayText({text:'Mixed Case',textCase:'upper'}),'MIXED CASE');
assert.equal(thumbnailDisplayText({text:'Mixed Case',textCase:'lower'}),'mixed case');
assert.equal(thumbnailContrastColor('#ffd166'),'#15191b');assert.equal(thumbnailContrastColor('#102030'),'#ffffff');
const ctx={font:'',letterSpacing:'0px',measureText(text){const fs=Number(this.font.match(/ ([\d.]+)px /)?.[1]||12);return{width:[...text].length*fs*.5+Math.max(0,text.length-1)*parseFloat(this.letterSpacing)};}};
const l=thumbnailLayer('text',{text:'First line\nSecond line',fontSize:80,lineHeight:1.2});
const middle=layoutThumbnailText(ctx,l,1000,300),top=layoutThumbnailText(ctx,{...l,verticalAlign:'top'},1000,300),bottom=layoutThumbnailText(ctx,{...l,verticalAlign:'bottom'},1000,300);
assert.equal(middle.fontSize,80);assert.equal(middle.lines.length,2);assert.ok(top.firstY<middle.firstY&&middle.firstY<bottom.firstY,'vertical alignment changes placement');
const fitted=layoutThumbnailText(ctx,l,220,80);assert.ok(fitted.fontSize<80&&fitted.contentHeight<=80+.1,'auto-fit respects the text frame');
const manual=layoutThumbnailText(ctx,{...l,autoFit:false},220,80);assert.equal(manual.fontSize,80);assert.equal(manual.overflow,true,'fixed font sizes remain fixed');
layoutThumbnailText(ctx,{...l,letterSpacing:3},1000,300);assert.equal(ctx.letterSpacing,'3px');
for(const preset of Object.values(THUMBNAIL_TEXT_PRESETS)){const p=newThumbnailProject('blank');p.layers=[thumbnailLayer('text',{...preset.style,text:preset.sample})];validateThumbnailProject(p);}
for(const invalid of [{lineHeight:0},{letterSpacing:31},{verticalAlign:'side'},{shadowBlur:-1},{shadowOpacity:2},{highlightMode:'glow'},{highlightText:'x'.repeat(151)},{boxColor:'red'},{autoFit:'yes'},{warp:'unknown'},{warp:'toString'},{warpAmount:101},{skewX:46},{skewY:-31},{textFill:'url'},{gradientStart:'red'},{gradientMiddle:'yes'},{depth:81},{depthAngle:Infinity},{depthColor:'transparent'},{depth3d:1},{flipX:'yes'},{textWear:1.1},{textWearSeed:1.5},{textWearColor:'red'}]){
  const p=newThumbnailProject('blank');p.layers=[thumbnailLayer('text',invalid)];assert.throws(()=>validateThumbnailProject(p));
}
for(const preset of Object.values(THUMBNAIL_TEXT_EFFECT_PRESETS)){
  const p=newThumbnailProject('blank');p.layers=[thumbnailLayer('text',{...preset.style,text:'Editable বাংলা text'})];assert.deepEqual(validateThumbnailProject(JSON.parse(JSON.stringify(p))),p);
}
assert.deepEqual(thumbnailWarpProfile('none',100,.5),{offset:0,scale:1});
assert.ok(thumbnailWarpProfile('arc',100,.5).offset<thumbnailWarpProfile('arc',100,0).offset,'positive arc raises the middle');
assert.ok(thumbnailWarpProfile('arc',-100,.5).offset>0,'negative bend reverses an arc');
assert.ok(thumbnailWarpProfile('wave',100,.25).offset>0&&thumbnailWarpProfile('wave',100,.75).offset<0,'wave bends both ways');
for(const type of ['arc','wave','flag','bulge','pinch'])for(const amount of [-100,0,100])for(let i=0;i<=100;i++){
  const profile=thumbnailWarpProfile(type,amount,i/100);assert.ok(Number.isFinite(profile.offset)&&profile.scale>=.34&&profile.scale<=1.66,'warp remains bounded and never folds the text');
}
console.log('Thumbnail typography: Unicode wrapping, phrase highlights, auto-fit, effect presets, warp bounds and validation passed');
for(const preset of Object.values(THUMBNAIL_TEXT_SHEAR_PRESETS)){
  const project=newThumbnailProject('blank');project.layers=[thumbnailLayer('text',{text:'রাষ্ট্রশক্তির গল্প',...preset.style})];assert.deepEqual(validateThumbnailProject(JSON.parse(JSON.stringify(project))),project);
}
for(const scale of [0,NaN,Infinity,.49,2.01])for(const key of ['textScaleX','textScaleY']){const project=newThumbnailProject('blank');project.layers=[thumbnailLayer('text',{[key]:scale})];assert.throws(()=>validateThumbnailProject(project));}
for(const skewX of [-45,0,45])for(const skewY of [-30,0,30])for(const textScaleX of [.5,1,2])for(const textScaleY of [.5,1,2]){
  const m=thumbnailTextTransform({skewX,skewY,textScaleX,textScaleY},600,150,{w:640,h:260});
  assert.ok(m.a*m.d-m.b*m.c>0,'combined shear and stretch do not fold or collapse text');
  for(const x of [-300,300])for(const y of [-75,75])assert.ok(Math.abs((m.a*x+m.c*y)*m.fit)<=320+1e-7&&Math.abs((m.b*x+m.d*y)*m.fit)<=130+1e-7,'transformed text stays within its frame');
}
console.log('Text shear presets, Bangla roundtrips, independent stretch, valid bounds and non-collapsing transforms passed');
