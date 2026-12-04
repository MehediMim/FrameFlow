import { fontStack } from './fonts.mjs';
import { hasThumbnailTextEffects,drawThumbnailTextEffects,thumbnailTextFill } from './thumbnail-text-effects.mjs';

export const THUMBNAIL_TEXT_PRESETS={
  headline:{name:'Headline',sample:'Your headline',style:{font:'Arial',fontSize:86,weight:800,italic:false,align:'left',color:'#ffffff',lineHeight:1.05,letterSpacing:0,strokeWidth:0,shadow:true,box:false,textCase:'none',underline:false}},
  editorial:{name:'Editorial',sample:'A different perspective',style:{font:'Georgia',fontSize:72,weight:400,italic:false,align:'left',color:'#ffffff',lineHeight:1.12,letterSpacing:0,strokeWidth:0,shadow:true,box:false,textCase:'none',underline:false}},
  subtitle:{name:'Subtitle',sample:'The detail behind the story',style:{font:'Arial',fontSize:40,weight:600,italic:false,align:'left',color:'#f2f2ed',lineHeight:1.2,letterSpacing:0,strokeWidth:0,shadow:true,box:false,textCase:'none',underline:false}},
  caption:{name:'Caption',sample:'Add a short caption',style:{font:'Arial',fontSize:28,weight:400,italic:false,align:'left',color:'#ffffff',lineHeight:1.3,letterSpacing:0,strokeWidth:0,shadow:false,box:true,boxColor:'#101416',boxOpacity:.75,boxPadding:12,textCase:'none',underline:false}},
  kicker:{name:'Small label',sample:'A closer look',style:{font:'Arial',fontSize:24,weight:700,italic:false,align:'left',color:'#ffffff',lineHeight:1.2,letterSpacing:3,strokeWidth:0,shadow:true,box:false,textCase:'upper',underline:false}},
};
const segmenter=new Intl.Segmenter('en',{granularity:'grapheme'});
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
