import { clamp01, mix, round, line, label, graphicBoard } from './video-graphics-drawing.mjs';
const compact=value=>new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(value);
function domain(values){let min=Math.min(0,...values),max=Math.max(0,...values);if(max===min)max=min+1;return {min,max};}
function axes(ctx,b,plot,min,max){
  const y=value=>plot.y+plot.h-(value-min)/(max-min)*plot.h;
  for(let i=0;i<=4;i++){const value=min+(max-min)*i/4,py=y(value);line(ctx,plot.x,py,plot.x+plot.w,py,b.type.textColor+'20',1);label(ctx,compact(value),plot.x-12,py-9,75,16,b.type.textColor+'aa',{align:'right',maxLines:1});}
  line(ctx,plot.x,plot.y,plot.x,plot.y+plot.h,b.type.textColor+'66',1);line(ctx,plot.x,y(0),plot.x+plot.w,y(0),b.type.textColor+'66',1);return y;
}
export function drawGraphicChart(ctx,b,layer,design,data){
  const area=graphicBoard(ctx,b,layer),plot={x:area.x+55,y:area.y+14,w:area.w-75,h:Math.max(65,area.h-62)},points=data.points;
  if(design==='pie'||design==='donut'){
    const total=points.reduce((sum,point)=>sum+point.values[0],0),radius=Math.min(area.h*.43,area.w*(b.graphic.showLegend?.29:.4)),cx=area.x+area.w*(b.graphic.showLegend?.33:.5),cy=area.y+area.h/2;
    let start=-Math.PI/2;const revealed=-Math.PI/2+Math.PI*2*b.progress;
    points.forEach((point,index)=>{const angle=point.values[0]/total*Math.PI*2,end=start+angle;
      if(revealed>start){ctx.fillStyle=b.colors[index%b.colors.length];ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,radius,start,Math.min(end,revealed));ctx.closePath();ctx.fill();}
      if(b.graphic.showValues&&angle>.45&&revealed>=end){const mid=(start+end)/2;label(ctx,`${Math.round(point.values[0]/total*100)}%`,cx+Math.cos(mid)*radius*.73,cy+Math.sin(mid)*radius*.73-9,radius*.65,18,'#122016',{align:'center',weight:700,maxLines:1});}
      if(b.graphic.showLegend){const x=cx+radius+38,y=area.y+index*Math.min(34,area.h/points.length);round(ctx,x,y+4,12,12,b.colors[index%b.colors.length],3);label(ctx,point.label,x+23,y,Math.max(80,b.w-x-40),18,b.type.textColor,{maxLines:1});}
      start=end;
    });
    if(design==='donut'){ctx.fillStyle=b.type.backgroundColor;ctx.beginPath();ctx.arc(cx,cy,radius*.55,0,Math.PI*2);ctx.fill();if(b.graphic.showValues){label(ctx,compact(total*b.progress),cx,cy-23,radius,42,b.type.textColor,{align:'center',weight:700,maxLines:1});label(ctx,'TOTAL',cx,cy+28,radius,14,b.type.textColor+'aa',{align:'center',maxLines:1});}}
    return;
  }
  if(design==='race'){
    const columns=points[0].values.length,phase=b.progress*(columns-1),index=Math.min(columns-2,Math.floor(phase)),fraction=phase-index;
    const previous=[...points].sort((a,c)=>c.values[index]-a.values[index]),next=[...points].sort((a,c)=>c.values[index+1]-a.values[index+1]);
    const entries=points.map(point=>({point,value:mix(point.values[index],point.values[index+1],fraction),rank:mix(previous.indexOf(point),next.indexOf(point),fraction)}));
    const maximum=Math.max(1,...entries.map(entry=>entry.value)),top=Math.min(8,points.length),rowH=area.h/top;
    const from=data.headings[index+1],to=data.headings[index+2],period=Number.isFinite(+from)&&Number.isFinite(+to)?String(Math.round(mix(+from,+to,fraction))):(fraction>.5?to:from);
    label(ctx,period,area.x+area.w,area.y-6,200,35,b.type.textColor+'77',{align:'right',weight:700,maxLines:1});
    ctx.save();ctx.beginPath();ctx.rect(area.x,area.y+32,area.w,area.h);ctx.clip();
    entries.sort((a,c)=>a.rank-c.rank).forEach(entry=>{const py=area.y+34+entry.rank*Math.max(22,(area.h-34)/top),height=Math.min(42,rowH*.65),color=b.colors[points.indexOf(entry.point)%b.colors.length];
      label(ctx,entry.point.label,area.x+135,py+height*.16,132,19,b.type.textColor,{align:'right',maxLines:1});
      const width=(area.w-225)*entry.value/maximum;round(ctx,area.x+150,py,width,height,color,4);if(b.graphic.showValues)label(ctx,compact(entry.value),area.x+160+width,py+height*.17,75,18,b.type.textColor,{maxLines:1});});ctx.restore();return;
  }
  if(design==='scatter'){
    const dx=domain(points.map(point=>point.values[0])),dy=domain(points.map(point=>point.values[1])),y=axes(ctx,b,plot,dy.min,dy.max),x=value=>plot.x+(value-dx.min)/(dx.max-dx.min)*plot.w;
    for(let i=0;i<=4;i++)label(ctx,compact(dx.min+(dx.max-dx.min)*i/4),plot.x+plot.w*i/4,plot.y+plot.h+12,100,16,b.type.textColor+'aa',{align:'center',maxLines:1});
    points.forEach((point,index)=>{const px=x(point.values[0]),py=y(point.values[1]),reveal=clamp01(b.progress*points.length-index+1);ctx.fillStyle=b.colors[index%b.colors.length];ctx.beginPath();ctx.arc(px,py,9*reveal,0,Math.PI*2);ctx.fill();if(b.graphic.showValues&&reveal)label(ctx,point.label,px+12,py-9,100,16,b.type.textColor,{maxLines:1});});return;
  }
  const range=domain(points.flatMap(point=>point.values)),y=axes(ctx,b,plot,range.min,range.max);
  if(design==='bar'){
    const step=plot.w/points.length,width=step*.68;
    points.forEach((point,index)=>{const value=point.values[0]*b.progress,py=y(value),zero=y(0),color=b.colors[index%b.colors.length];
      round(ctx,plot.x+index*step+(step-width)/2,Math.min(py,zero),width,Math.max(0,Math.abs(zero-py)),color,4);
      label(ctx,point.label,plot.x+step*(index+.5),plot.y+plot.h+12,step*.94,Math.min(18,step*.25),b.type.textColor,{align:'center',maxLines:2});
      if(b.graphic.showValues)label(ctx,compact(value),plot.x+step*(index+.5),value>=0?py-24:py+5,step,Math.min(18,step*.28),b.type.textColor,{align:'center',maxLines:1});});
  }else{
    const x=index=>plot.x+(points.length===1?.5:index/(points.length-1))*plot.w;
    for(let series=0;series<points[0].values.length;series++){
      const color=b.colors[series%b.colors.length];ctx.save();ctx.beginPath();ctx.rect(plot.x-10,plot.y-10,plot.w*b.progress+10,plot.h+20);ctx.clip();ctx.strokeStyle=color;ctx.lineWidth=4;ctx.beginPath();points.forEach((point,index)=>{index?ctx.lineTo(x(index),y(point.values[series])):ctx.moveTo(x(index),y(point.values[series]));});ctx.stroke();
      points.forEach((point,index)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(x(index),y(point.values[series]),5,0,Math.PI*2);ctx.fill();if(b.graphic.showValues&&points.length<=12)label(ctx,compact(point.values[series]),x(index),y(point.values[series])-23-series*12,65,13,color,{align:'center',maxLines:1});});ctx.restore();
      if(b.graphic.showLegend){const left=plot.x+series*155;round(ctx,left,plot.y+plot.h+42,12,12,color,2);label(ctx,data.headings[series+1]||`Series ${series+1}`,left+20,plot.y+plot.h+38,130,16,b.type.textColor,{maxLines:1});}
    }
    points.forEach((point,index)=>{if(index%Math.max(1,Math.ceil(points.length/9))===0)label(ctx,point.label,x(index),plot.y+plot.h+12,Math.max(50,plot.w/Math.min(points.length,9)),16,b.type.textColor+'bb',{align:'center',maxLines:1});});
  }
}
