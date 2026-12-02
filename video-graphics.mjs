import { normalizeGraphic, normalizeTypography, chartData, diagramData, tableData } from './video-graphics-data.mjs';
import { PALETTE, clamp01, mix, round, line, label, graphicBoard } from './video-graphics-drawing.mjs';
import { drawGraphicChart } from './video-graphics-charts.mjs';
import { drawGraphicDiagram } from './video-graphics-diagrams.mjs';

const cache=new WeakMap();
export function graphicDataFor(preset,source){
  if(!source)return null;
  const previous=cache.get(source);if(previous?.id===preset.id)return previous.value;
  let value=null;
  if(preset.graphicType==='chart')value=chartData(source.rows,preset.graphicDesign);
  if(preset.graphicType==='table'){value=tableData(source.rows);if(preset.graphicDesign==='leaderboard'&&value.slice(1).some(row=>!row.at(-1).trim()||!Number.isFinite(Number(row.at(-1).replace(/,/g,'')))))throw Error('Leaderboard scores must be numeric.');}
  if(preset.graphicType==='diagram')value=diagramData(source.rows,source.links,preset.graphicDesign);
  cache.set(source,{id:preset.id,value});return value;
}
const graphemes = value => typeof Intl.Segmenter==='function'?[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(value)].map(item=>item.segment):Array.from(value);
function drawTypography(ctx,b,layer,design){
  const value=b.type.uppercase?layer.text.toLocaleUpperCase():layer.text,words=value.split(/\s+/).filter(Boolean),p=b.progress;
  let size=b.type.fontSize*1000/(1280*layer.width),text=value;
  if(design==='typewriter'){const letters=graphemes(value);text=letters.slice(0,Math.floor(letters.length*p)).join('')+(p<1?'▏':'');}
  if(design==='one-word'){
    const index=Math.min(words.length-1,Math.floor(p*words.length)),word=words[Math.max(0,index)]||'',phase=p===1?1:(p*words.length)%1;
    const scale=1+Math.sin(Math.min(1,phase*2)*Math.PI)*.14;
    ctx.save();ctx.translate(b.w/2,b.h/2);ctx.scale(scale,scale);
    label(ctx,word,0,-size*.7,b.w*.88,size*1.5,b.type.textColor,{align:'center',weight:b.type.fontWeight,family:b.type.fontFamily,maxLines:1});ctx.restore();return;
  }
  if(['editorial','typewriter','outlined'].includes(design)){
    const align=b.type.align,x=align==='center'?b.w/2:align==='right'?b.w-20:20;
    label(ctx,text,x,b.h*.18,b.w-40,size,b.type.textColor,{align,weight:b.type.fontWeight,family:b.type.fontFamily,lineHeight:b.type.lineHeight,maxLines:8,outline:design==='outlined'?b.type.outlineWidth:0});return;
  }
  const layout=()=>{ctx.font=`${b.type.fontWeight} ${size}px "${b.type.fontFamily}"`;const rows=[[]];let width=0;
    for(let index=0;index<words.length;index++){const w=Math.min(b.w-50,ctx.measureText(words[index]).width),gap=size*.32;if(width+w+gap>b.w-40&&rows.at(-1).length){rows.push([]);width=0;}rows.at(-1).push({word:words[index],width:w,index});width+=w+gap;}return rows;};
  let rows=layout();while(rows.length*size*b.type.lineHeight>b.h-20&&size>16){size*=.88;rows=layout();}
  const startY=Math.max(10,(b.h-rows.length*size*b.type.lineHeight)/2),active=Math.min(words.length-1,Math.floor(p*words.length));
  rows.forEach((row,rowIndex)=>{const fullWidth=row.reduce((sum,word)=>sum+word.width+size*.32,0)-size*.32;let x=b.type.align==='left'?20:b.type.align==='right'?b.w-20-fullWidth:(b.w-fullWidth)/2;
    for(const word of row){const phase=clamp01(p*words.length-word.index),y=startY+rowIndex*size*b.type.lineHeight;
      ctx.save();
      if(design==='word-pop'||design==='boxed'){ctx.globalAlpha*=clamp01(phase*4);ctx.translate(x+word.width/2,y+size/2);const scale=.65+.35*clamp01(phase*3)+Math.sin(clamp01(phase*2)*Math.PI)*.12;ctx.scale(scale,scale);ctx.translate(-x-word.width/2,-y-size/2);}
      if(design==='kinetic'){const settle=clamp01(phase*2);ctx.globalAlpha*=settle;ctx.translate(x+word.width/2,y+size/2+(1-settle)*size);ctx.rotate((1-settle)*(word.index%2?-.15:.15));ctx.translate(-x-word.width/2,-y-size/2);}
      if(design==='boxed')round(ctx,x-7,y-5,word.width+14,size*1.15,b.accent,5);
      label(ctx,word.word,x,y,word.width+1,size,design==='boxed'?'#142016':design==='karaoke'&&word.index<active?b.accent:b.type.textColor,{family:b.type.fontFamily,weight:b.type.fontWeight,maxLines:1});
      if(design==='karaoke'&&word.index===active){ctx.save();ctx.beginPath();ctx.rect(x-2,y-5,(word.width+4)*(p===1?1:phase),size*1.25);ctx.clip();round(ctx,x-5,y-5,word.width+10,size*1.2,b.accent,4);label(ctx,word.word,x,y,word.width+1,size,'#142016',{family:b.type.fontFamily,weight:b.type.fontWeight,maxLines:1});ctx.restore();}
      ctx.restore();x+=word.width+size*.32;
    }
  });
}
function formatted(value,g){return g.prefix+new Intl.NumberFormat('en-US',{minimumFractionDigits:g.decimals,maximumFractionDigits:g.decimals}).format(value)+g.suffix;}
function drawCounter(ctx,b,layer,design){
  const plot=graphicBoard(ctx,b,layer),value=mix(b.graphic.from,b.graphic.to,b.progress),ratio=clamp01(value/b.graphic.maximum),text=formatted(value,b.graphic),cx=b.w/2,cy=plot.y+plot.h*.45;
  if(design==='ring'){
    const radius=Math.max(20,Math.min(plot.w*.24,plot.h*.38));ctx.lineWidth=Math.max(8,radius*.12);ctx.strokeStyle=b.type.textColor+'22';ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.stroke();ctx.strokeStyle=b.accent;ctx.lineCap='round';ctx.beginPath();ctx.arc(cx,cy,radius,-Math.PI/2,-Math.PI/2+Math.PI*2*ratio);ctx.stroke();
    label(ctx,text,cx,cy-28,radius*1.65,Math.min(60,radius*.5),b.type.textColor,{align:'center',family:b.type.fontFamily,weight:700,maxLines:1});
  }else if(design==='progress'){
    label(ctx,text,cx,plot.y+plot.h*.04,plot.w,Math.min(95,plot.h*.38),b.type.textColor,{align:'center',family:b.type.fontFamily,weight:b.type.fontWeight,maxLines:1});
    round(ctx,plot.x,plot.y+plot.h*.65,plot.w,Math.max(10,plot.h*.13),b.type.textColor+'22',10);round(ctx,plot.x,plot.y+plot.h*.65,plot.w*ratio,Math.max(10,plot.h*.13),b.accent,10);
    label(ctx,`${Math.round(ratio*100)}%`,plot.x+plot.w,plot.y+plot.h*.84,plot.w,20,b.type.textColor,{align:'right',maxLines:1});
  }else label(ctx,formatted(design==='countdown'&&b.graphic.decimals===0?Math.ceil(value):value,b.graphic),cx,plot.y+plot.h*.17,plot.w,Math.min(190,plot.h*.57)*b.type.fontSize/54,b.accent,{align:'center',family:b.type.fontFamily,weight:b.type.fontWeight,maxLines:1});
}
function drawDocument(ctx,b,layer,design){
  const paper=b.type.backgroundColor;
  if(design==='stack')for(let index=3;index>0;index--){ctx.save();ctx.translate(b.w/2,b.h/2);ctx.rotate(index%2?.025:-.02);ctx.translate(-b.w/2,-b.h/2);round(ctx,index*9,index*7,b.w-index*18,b.h-index*14,'#c3bdad',4);ctx.restore();}
  ctx.save();ctx.globalAlpha*=b.type.backgroundOpacity;round(ctx,design==='stack'?25:0,0,b.w-(design==='stack'?50:0),b.h,paper,6);ctx.restore();
  if(design==='sticky'){ctx.fillStyle='#0001';ctx.beginPath();ctx.moveTo(b.w-75,b.h);ctx.lineTo(b.w,b.h-75);ctx.lineTo(b.w,b.h);ctx.fill();}
  const ink=b.type.textColor,pad=65,titleSize=Math.min(56,b.type.fontSize*1.25);
  if(design==='dossier'){round(ctx,b.w-225,35,170,40,'#923b3022',3);label(ctx,'ARCHIVE',b.w-140,44,150,22,'#923b30',{align:'center',maxLines:1});}
  label(ctx,layer.text,pad,65,b.w-pad*2,titleSize,ink,{family:b.type.fontFamily,weight:700,maxLines:2});line(ctx,pad,155,b.w-pad,155,ink+'55',2);
  let body=layer.subtitle;if(design==='typewritten')body=graphemes(body).slice(0,Math.floor(graphemes(body).length*b.progress)).join('');
  if(design==='newspaper'){
    const words=body.split(/\s+/),middle=Math.ceil(words.length/2),width=(b.w-pad*2-35)/2;
    label(ctx,words.slice(0,middle).join(' '),pad,185,width,Math.max(21,b.type.fontSize*.68),ink,{family:b.type.fontFamily,weight:400,lineHeight:1.5,maxLines:30});
    label(ctx,words.slice(middle).join(' '),pad+width+35,185,width,Math.max(21,b.type.fontSize*.68),ink,{family:b.type.fontFamily,weight:400,lineHeight:1.5,maxLines:30});line(ctx,b.w/2,180,b.w/2,b.h-65,ink+'33',1);
  }else{
    const lines=body.split('\n'),lineHeight=Math.max(32,b.type.fontSize*1.4);let y=190;
    for(const [index,text] of lines.entries()){if(y>b.h-50)break;ctx.save();if(design!=='typewritten')ctx.globalAlpha*=clamp01(b.progress*lines.length-index+1);
      if(design==='dossier'&&/\[redacted\]/i.test(text)){round(ctx,pad,y,b.w*.64,24,ink,1);y+=lineHeight;}
      else y+=label(ctx,text,pad,y,b.w-pad*2,Math.max(22,b.type.fontSize*.75),ink,{family:b.type.fontFamily,weight:400,lineHeight:1.6,maxLines:20})+12;ctx.restore();}
  }
  label(ctx,design==='dossier'?'FIELD ARCHIVE / CONFIDENTIAL':'FRAMEFLOW / FIELD NOTES',pad,b.h-40,b.w-pad*2,14,ink+'99',{family:'Courier New',maxLines:1});
}
function drawTable(ctx,b,layer,design,data){
  const plot=graphicBoard(ctx,b,layer);let rows=data;
  if(design==='leaderboard')rows=[['Rank',...data[0]],...data.slice(1).sort((a,c)=>Number(c.at(-1).replace(/,/g,''))-Number(a.at(-1).replace(/,/g,''))).map((row,i)=>[String(i+1),...row])];
  const cellW=plot.w/rows[0].length,rowH=plot.h/rows.length,font=Math.min(24,rowH*.42);
  rows.forEach((row,index)=>{if(index>0&&b.progress*(rows.length-1)<index-1)return;ctx.save();if(index>0)ctx.globalAlpha*=clamp01(b.progress*(rows.length-1)-index+1);
    const y=plot.y+index*rowH;round(ctx,plot.x,y,plot.w,rowH,index===0?b.accent:index%2?'#ffffff0c':'#ffffff03',index===0?5:0);
    row.forEach((cell,col)=>{if(design==='comparison'&&col===row.length-1&&index>0)round(ctx,plot.x+col*cellW,y,cellW,rowH,b.accent+'24',0);
      label(ctx,cell,plot.x+col*cellW+12,y+rowH*.24,cellW-24,font,index===0?'#172217':b.type.textColor,{family:b.type.fontFamily,weight:index===0?700:400,maxLines:2});});
    line(ctx,plot.x,y+rowH,plot.x+plot.w,y+rowH,b.type.textColor+'22',1);ctx.restore();
  });
}
export function drawAdvancedGraphic(ctx,W,H,layer,preset,time){
  const g=normalizeGraphic(layer.graphic||preset.graphic),type=normalizeTypography(layer.typography||preset.typography),unit=layer.width*W/1000;
  const b={w:1000,h:Math.max(180,layer.height*H/unit),graphic:g,type,accent:layer.accent||'#b6f36e',colors:[layer.accent||'#b6f36e',...PALETTE.slice(1)],progress:clamp01((time-layer.start)/Math.min(g.revealSeconds,layer.duration*.8))};
  const data=graphicDataFor(preset,layer.graphic||preset.graphic);
  ctx.save();ctx.translate(layer.x*W,layer.y*H);ctx.scale(unit,unit);ctx.beginPath();ctx.rect(0,0,b.w,b.h);ctx.clip();
  if(preset.graphicType==='typography')drawTypography(ctx,b,layer,preset.graphicDesign);
  if(preset.graphicType==='counter')drawCounter(ctx,b,layer,preset.graphicDesign);
  if(preset.graphicType==='document')drawDocument(ctx,b,layer,preset.graphicDesign);
  if(preset.graphicType==='table')drawTable(ctx,b,layer,preset.graphicDesign,data);
  if(preset.graphicType==='chart')drawGraphicChart(ctx,b,layer,preset.graphicDesign,data);
  if(preset.graphicType==='diagram')drawGraphicDiagram(ctx,b,layer,preset.graphicDesign,data);
  ctx.restore();
}
