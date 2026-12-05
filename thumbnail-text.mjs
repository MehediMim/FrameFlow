import { fontStack } from './fonts.mjs';
import { hasThumbnailTextEffects,drawThumbnailTextEffects,thumbnailTextFill } from './thumbnail-text-effects.mjs';

export const THUMBNAIL_TEXT_PRESETS={
  headline:{name:'Headline',sample:'Your headline',style:{font:'Arial',fontSize:86,weight:800,italic:false,align:'left',color:'#ffffff',lineHeight:1.05,letterSpacing:0,strokeWidth:0,shadow:true,box:false,textCase:'none',underline:false}},
  editorial:{name:'Editorial',sample:'A different perspective',style:{font:'Georgia',fontSize:72,weight:400,italic:false,align:'left',color:'#ffffff',lineHeight:1.12,letterSpacing:0,strokeWidth:0,shadow:true,box:false,textCase:'none',underline:false}},
  subtitle:{name:'Subtitle',sample:'The detail behind the story',style:{font:'Arial',fontSize:40,weight:600,italic:false,align:'left',color:'#f2f2ed',lineHeight:1.2,letterSpacing:0,strokeWidth:0,shadow:true,box:false,textCase:'none',underline:false}},
  caption:{name:'Caption',sample:'Add a short caption',style:{font:'Arial',fontSize:28,weight:400,italic:false,align:'left',color:'#ffffff',lineHeight:1.3,letterSpacing:0,strokeWidth:0,shadow:false,box:true,boxColor:'#101416',boxOpacity:.75,boxPadding:12,textCase:'none',underline:false}},
  kicker:{name:'Small label',sample:'A closer look',style:{font:'Arial',fontSize:24,weight:700,italic:false,align:'left',color:'#ffffff',lineHeight:1.2,letterSpacing:3,strokeWidth:0,shadow:true,box:false,textCase:'upper',underline:false}},
  bnGold:{name:'বাংলা · সোনালি 3D',sample:'ইতিহাসের অজানা গল্প',lang:'bn',style:{font:'Anek Bangla',fontSize:112,weight:800,italic:false,align:'center',color:'#ffda28',lineHeight:1.25,letterSpacing:0,stroke:'#17120c',strokeWidth:8,shadow:true,shadowOpacity:.9,shadowBlur:10,shadowY:5,box:false,textCase:'none',underline:false,warp:'none',textFill:'linear',gradientStart:'#fff28a',gradientEnd:'#ffad00',gradientAngle:90,gradientMiddle:false,depth3d:true,depth:8,depthAngle:90,depthColor:'#a94205',skewX:-5}},
  bnWhite:{name:'বাংলা · সাদা বোল্ড',sample:'আসল ঘটনা কী?',lang:'bn',style:{font:'Hind Siliguri',fontSize:108,weight:700,italic:false,align:'center',color:'#ffffff',lineHeight:1.25,letterSpacing:0,stroke:'#101114',strokeWidth:8,shadow:true,shadowBlur:12,shadowOpacity:.9,shadowY:5,box:false,textCase:'none',underline:false,warp:'none',textFill:'solid',depth3d:false,skewX:0}},
  bnCrisis:{name:'বাংলা · সংকট',sample:'সংকটের নেপথ্যে',lang:'bn',style:{font:'Noto Sans Bengali',fontSize:104,weight:800,italic:false,align:'center',color:'#ffffff',lineHeight:1.25,letterSpacing:0,stroke:'#151517',strokeWidth:6,shadow:true,shadowBlur:12,shadowOpacity:.9,shadowY:5,box:false,textCase:'none',underline:false,warp:'none',textFill:'solid',depth3d:false,skewX:0,textWear:.24,textWearColor:'#681916',textWearSeed:217}},
  bnRed:{name:'বাংলা · লাল সতর্কতা',sample:'কেন এই সংঘাত?',lang:'bn',style:{font:'Anek Bangla',fontSize:106,weight:800,italic:false,align:'center',color:'#ff3429',lineHeight:1.25,letterSpacing:0,stroke:'#161312',strokeWidth:7,shadow:true,shadowOpacity:.9,box:false,textCase:'none',underline:false,warp:'none',textFill:'linear',gradientStart:'#ff6252',gradientEnd:'#cc0e08',gradientMiddle:false,gradientAngle:90,depth3d:true,depth:5,depthAngle:90,depthColor:'#560c08',skewX:0}},
  bnDocumentary:{name:'বাংলা · তথ্যচিত্র',sample:'ইতিহাসের অন্য পাতা',lang:'bn',style:{font:'Noto Serif Bengali',fontSize:82,weight:800,italic:false,align:'left',color:'#f9e8bc',lineHeight:1.3,letterSpacing:0,stroke:'#171715',strokeWidth:2,shadow:true,box:false,textCase:'none',underline:false,warp:'none',textFill:'solid',depth3d:false,skewX:0}},
  bnPoster:{name:'বাংলা · পোস্টার',sample:'ক্ষমতার লড়াই',lang:'bn',style:{font:'Alkatra',fontSize:100,weight:700,italic:false,align:'center',color:'#ffdf38',lineHeight:1.3,letterSpacing:0,stroke:'#20150a',strokeWidth:5,shadow:true,box:false,textCase:'none',underline:false,warp:'none',textFill:'solid',depth3d:false,skewX:0}},
  bnRounded:{name:'বাংলা · প্রাণবন্ত',sample:'গল্পটা অন্যরকম',lang:'bn',style:{font:'Baloo Da 2',fontSize:100,weight:800,italic:false,align:'center',color:'#ffe4ad',lineHeight:1.25,letterSpacing:0,stroke:'#392746',strokeWidth:5,shadow:true,box:false,textCase:'none',underline:false,warp:'none',textFill:'solid',depth3d:false,skewX:0}},
  bnHand:{name:'বাংলা · হাতে লেখা',sample:'একটি অজানা গল্প',lang:'bn',style:{font:'Atma',fontSize:84,weight:700,italic:false,align:'center',color:'#fff0c9',lineHeight:1.3,letterSpacing:0,stroke:'#201c19',strokeWidth:3,shadow:true,box:false,textCase:'none',underline:false,warp:'none',textFill:'solid',depth3d:false,skewX:0}},
  bnSubtitle:{name:'বাংলা · উপশিরোনাম',sample:'যে গল্প আগে শোনেননি',lang:'bn',style:{font:'Hind Siliguri',fontSize:42,weight:600,italic:false,align:'left',color:'#ffffff',lineHeight:1.3,letterSpacing:0,strokeWidth:0,shadow:true,box:false,textCase:'none',underline:false}},
  bnCaption:{name:'বাংলা · ছোট লেখা',sample:'একটি বিশেষ প্রতিবেদন',lang:'bn',style:{font:'Kalpurush',fontSize:32,weight:400,italic:false,align:'left',color:'#ffffff',lineHeight:1.35,letterSpacing:0,strokeWidth:0,shadow:false,box:true,boxColor:'#141519',boxOpacity:.8,boxPadding:12,textCase:'none',underline:false}},
};
const displayStyle={...THUMBNAIL_TEXT_PRESETS.headline.style,font:'Impact',fontSize:108,align:'center',stroke:'#15151e',strokeWidth:6,shadowColor:'#000000',shadowOpacity:.85,shadowBlur:10,shadowX:0,shadowY:5};
const creativeStyles={
  electric:{name:'Electric neon',sample:'AFTER DARK',style:{color:'#c8ffff',stroke:'#097d93',strokeWidth:3,shadowColor:'#00eaff',shadowBlur:28,shadowY:0}},
  comic:{name:'Comic pop',sample:'WHAT JUST HAPPENED?',style:{color:'#ffed38',strokeWidth:10,skewX:-10,depth3d:true,depth:9,depthAngle:45,depthColor:'#f1426b',shadowBlur:0}},
  ice:{name:'Ice chrome',sample:'FROZEN SECRETS',style:{textFill:'linear',color:'#83d7ff',gradientStart:'#ffffff',gradientMid:'#b6eeff',gradientEnd:'#2582bc',gradientMiddle:true,gradientAngle:90,depth3d:true,depth:10,depthAngle:90,depthColor:'#183d72',stroke:'#163452',strokeWidth:4}},
  candy:{name:'Candy 3D',sample:'SWEET SURPRISE',style:{textFill:'linear',color:'#ff85d3',gradientStart:'#ffe9fa',gradientEnd:'#ed36a9',gradientAngle:90,stroke:'#70166a',strokeWidth:5,depth3d:true,depth:12,depthAngle:60,depthColor:'#8e246e',skewX:-6}},
  fire:{name:'Fire headline',sample:'THE HEAT IS ON',style:{textFill:'linear',color:'#ff9535',gradientStart:'#fff7ab',gradientEnd:'#ff3d16',gradientAngle:90,stroke:'#46140a',strokeWidth:7,depth3d:true,depth:7,depthAngle:90,depthColor:'#8c210d'}},
  cinematicTitle:{name:'Cinema title',sample:'THE UNTOLD STORY',style:{font:'Georgia',fontSize:88,weight:700,color:'#f4e0b1',letterSpacing:2,strokeWidth:1,stroke:'#5d4829',shadowBlur:18,shadowY:8}},
};
Object.assign(THUMBNAIL_TEXT_PRESETS,Object.fromEntries(Object.entries(creativeStyles).map(([key,p])=>[key,{...p,style:{...displayStyle,...p.style}}])));
for(const [key,name,sample,font] of [
  ['electric','বাংলা · নিয়ন','রহস্যের রাত','Anek Bangla'],
  ['comic','বাংলা · কমিক','এ কী কাণ্ড!','Baloo Da 2'],
  ['ice','বাংলা · আইস ক্রোম','অজানা রহস্য','Hind Siliguri'],
  ['candy','বাংলা · ক্যান্ডি 3D','রঙিন স্বপ্ন','Baloo Da 2'],
  ['fire','বাংলা · আগুন','আগুনের খেলা','Anek Bangla'],
  ['cinematicTitle','বাংলা · সিনেমা','অজানা অধ্যায়','Noto Serif Bengali'],
])THUMBNAIL_TEXT_PRESETS['bn'+key[0].toUpperCase()+key.slice(1)]={name,sample,lang:'bn',style:{...displayStyle,...creativeStyles[key].style,font,letterSpacing:0,lineHeight:1.3}};
for(const preset of Object.values(THUMBNAIL_TEXT_PRESETS))preset.style={warp:'none',textFill:'solid',gradientMiddle:false,depth3d:false,textWear:0,skewX:0,skewY:0,textScaleX:1,textScaleY:1,flipX:false,flipY:false,stroke:'#111b19',shadowColor:'#000000',shadowOpacity:.6,shadowBlur:8,shadowX:0,shadowY:2,...preset.style};
const segmenter=new Intl.Segmenter('bn',{granularity:'grapheme'});
export const thumbnailDisplayText=l=>l.textCase==='upper'?l.text.toUpperCase():l.textCase==='lower'?l.text.toLowerCase():l.text;
/** Offsets refer to the original displayed string, including wrapped spaces. */
export function wrapThumbnailText(measure,text,width){
  const lines=[];let offset=0;
  for(const paragraph of text.split('\n')){
    if(!paragraph){lines.push({text:'',start:offset});offset++;continue;}
    const pieces=[...segmenter.segment(paragraph)];let first=0;
    while(first<pieces.length){
      let last=first,space=-1;
      while(last<pieces.length){
        const end=pieces[last].index+pieces[last].segment.length;
        if(last>first&&measure(paragraph.slice(pieces[first].index,end))>width)break;
        if(/\s/u.test(pieces[last].segment))space=last;
        last++;
      }
      let next=last;
      if(last<pieces.length&&space>first)next=space;
      if(next<=first)next=first+1;
      const start=pieces[first].index,end=next<pieces.length?pieces[next].index:paragraph.length;
      lines.push({text:paragraph.slice(start,end).trimEnd(),start:offset+start});
      first=next;while(first<pieces.length&&/^\s+$/u.test(pieces[first].segment))first++;
    }
    offset+=paragraph.length+1;
  }
  return lines;
}
export function thumbnailHighlights(text,phrases){
  const haystack=text.toLowerCase(),ranges=[];
  for(const phrase of String(phrases||'').split('|').map(s=>s.trim()).filter(Boolean)){
    const needle=phrase.toLowerCase();let from=0,index;
    while((index=haystack.indexOf(needle,from))!==-1){ranges.push({start:index,end:index+needle.length});from=index+needle.length;}
  }
  ranges.sort((a,b)=>a.start-b.start||a.end-b.end);
  const merged=[];for(const range of ranges){const last=merged.at(-1);if(last&&range.start<=last.end)last.end=Math.max(last.end,range.end);else merged.push({...range});}
  return merged;
}
export function thumbnailContrastColor(hex){const rgb=hex.match(/[a-f\d]{2}/gi).map(n=>parseInt(n,16));return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>145?'#15191b':'#ffffff';}
export function layoutThumbnailText(ctx,l,width,height,unit=1){
  const text=thumbnailDisplayText(l).replace(/\r\n/g,'\n'),padding=l.box?(l.boxPadding??12)*unit:0,available=Math.max(1,width-padding*2);
  const setFont=size=>{ctx.font=`${l.italic?'italic ':''}${l.weight} ${size}px ${fontStack(l.font)}`;if('letterSpacing' in ctx)ctx.letterSpacing=((l.letterSpacing??0)*unit)+'px';};
  const sample=size=>{setFont(size);const lines=wrapThumbnailText(t=>ctx.measureText(t).width,text,available);return{size,lines,height:lines.length*size*(l.lineHeight??1.1)};};
  let result=sample(l.fontSize*unit);
  if(l.autoFit!==false&&result.height>height-padding*2){
    let low=8*unit,high=l.fontSize*unit;result=sample(low);
    for(let i=0;i<8;i++){const mid=(low+high)/2,candidate=sample(mid);if(candidate.height<=height-padding*2){low=mid;result=candidate;}else high=mid;}
  }
  setFont(result.size);
  const lineHeight=result.size*(l.lineHeight??1.1),vertical=l.verticalAlign||'middle';
  const firstY=vertical==='top'?-height/2+padding+lineHeight/2:vertical==='bottom'?height/2-padding-result.height+lineHeight/2:-(result.lines.length-1)*lineHeight/2;
  return {text,lines:result.lines,font:ctx.font,fontSize:result.size,lineHeight,firstY,padding,contentHeight:result.height,overflow:result.height>height-padding*2+.1};
}
export function drawThumbnailText(ctx,l,b,unit){
  if(hasThumbnailTextEffects(l)){drawThumbnailTextEffects(ctx,l,b,unit,drawFlatThumbnailText);return;}
  return drawFlatThumbnailText(ctx,l,b,unit);
}
function drawFlatThumbnailText(ctx,l,b,unit){
  const layout=layoutThumbnailText(ctx,l,b.w,b.h,unit),{lines,fontSize:fs,lineHeight,firstY,padding}=layout;
  const tx=l.align==='left'?-b.w/2+padding:l.align==='right'?b.w/2-padding:0;
  const widths=lines.map(line=>ctx.measureText(line.text).width);
  if(l.box){
    const width=Math.max(0,...widths)+padding*2,left=l.align==='left'?-b.w/2:l.align==='right'?b.w/2-width:-width/2;
    ctx.save();ctx.globalAlpha*=l.boxOpacity??.7;ctx.fillStyle=l.boxColor||'#111111';ctx.fillRect(left,firstY-lineHeight/2-padding,width,layout.contentHeight+padding*2);ctx.restore();
  }
  const highlights=thumbnailHighlights(layout.text,l.highlightText),marker=l.highlightMode==='marker',accent=l.highlightColor||'#ffd166';
  const fragments=lines.map((line,i)=>{
    const left=l.align==='left'?tx:l.align==='right'?tx-widths[i]:tx-widths[i]/2;
    return highlights.filter(r=>r.start<line.start+line.text.length&&r.end>line.start).map(r=>{
      const start=Math.max(0,r.start-line.start),end=Math.min(line.text.length,r.end-line.start),before=ctx.measureText(line.text.slice(0,start)).width;
      return {x:left+before,width:ctx.measureText(line.text.slice(0,end)).width-before};
    });
  });
  ctx.textAlign=l.align;ctx.textBaseline='middle';
  const maxWidth=Math.max(1,...widths),left=l.align==='left'?tx:l.align==='right'?tx-maxWidth:-maxWidth/2;
  const fill=thumbnailTextFill(ctx,l,{x:left,y:firstY-fs*.5,w:maxWidth,h:(lines.length-1)*lineHeight+fs}),depth=l.depth3d?(l.depth??18)*unit:0,angle=(l.depthAngle??45)*Math.PI/180;
  const shadow=()=>{
    if(!l.shadow)return;
    const hex=l.shadowColor||'#000000',opacity=l.shadowOpacity??.6,alpha=Math.round(opacity*255).toString(16).padStart(2,'0');
    ctx.shadowColor=hex+alpha;ctx.shadowBlur=(l.shadowBlur??8)*unit;ctx.shadowOffsetX=(l.shadowX??0)*unit;ctx.shadowOffsetY=(l.shadowY??2)*unit;
  };
  if(depth>0){
    const base=l.depthColor||'#253047',rgb=base.match(/[a-f\d]{2}/gi).map(n=>parseInt(n,16)),steps=Math.min(80,Math.ceil(depth));
    ctx.save();
    for(let step=steps;step>=1;step--){
      const fraction=step/steps,shade=l.depthShade===false?1:1-fraction*.42,ink='#'+rgb.map(n=>Math.round(n*shade).toString(16).padStart(2,'0')).join(''),dx=Math.cos(angle)*depth*fraction,dy=Math.sin(angle)*depth*fraction;
      if(step===steps)shadow();else ctx.shadowColor='transparent';
      ctx.fillStyle=ink;ctx.strokeStyle=ink;
      lines.forEach((line,i)=>{const y=firstY+i*lineHeight+dy;if(l.strokeWidth)ctx.strokeText(line.text,tx+dx,y);ctx.fillText(line.text,tx+dx,y);if(l.underline){const x=l.align==='left'?tx:l.align==='right'?tx-widths[i]:tx-widths[i]/2;ctx.fillRect(x+dx,y+fs*.43,widths[i],Math.max(1.5*unit,fs*.035));}});
    }
    ctx.restore();
  }
  if(marker){ctx.save();ctx.fillStyle=accent;fragments.forEach((parts,i)=>parts.forEach(part=>ctx.fillRect(part.x-2*unit,firstY+i*lineHeight-fs*.49,part.width+4*unit,fs*1.02)));ctx.restore();}
  ctx.fillStyle=fill;if(depth<=0)shadow();
  lines.forEach((line,i)=>{
    const y=firstY+i*lineHeight;
    if(l.strokeWidth)ctx.strokeText(line.text,tx,y);ctx.fillText(line.text,tx,y);
    if(l.underline){ctx.save();ctx.shadowColor='transparent';ctx.fillStyle=fill;const left=l.align==='left'?tx:l.align==='right'?tx-widths[i]:tx-widths[i]/2;ctx.fillRect(left,y+fs*.43,widths[i],Math.max(1.5*unit,fs*.035));ctx.restore();}
    for(const part of fragments[i]){
      ctx.save();ctx.beginPath();ctx.rect(part.x,y-lineHeight/2,part.width,lineHeight);ctx.clip();ctx.shadowColor='transparent';ctx.fillStyle=marker?thumbnailContrastColor(accent):accent;ctx.fillText(line.text,tx,y);ctx.restore();
    }
  });
  return layout;
}
