import { clamp01, mix, round, line, arrow, label, graphicBoard, nodeBox } from './video-graphics-drawing.mjs';
const center=box=>({x:box.x+box.w/2,y:box.y+box.h/2});
function connect(ctx,from,to,b,caption='',returning=false){
  const a=center(from),c=center(to),dx=c.x-a.x,dy=c.y-a.y,fromScale=Math.min(from.w/2/Math.max(.001,Math.abs(dx)),from.h/2/Math.max(.001,Math.abs(dy))),toScale=Math.min(to.w/2/Math.max(.001,Math.abs(dx)),to.h/2/Math.max(.001,Math.abs(dy)));
  const x1=a.x+dx*fromScale,y1=a.y+dy*fromScale,x2=c.x-dx*toScale,y2=c.y-dy*toScale;
  if(returning){const base=Math.max(from.y+from.h,to.y+to.h)+28;ctx.strokeStyle=b.accent;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(a.x,from.y+from.h);ctx.bezierCurveTo(a.x,base,c.x,base,c.x,to.y+to.h+4);ctx.stroke();arrow(ctx,c.x,to.y+to.h+12,c.x,to.y+to.h,b.accent,2,8);if(caption)label(ctx,caption,(a.x+c.x)/2,base-5,180,14,b.type.textColor,{align:'center',maxLines:1});}
  else{arrow(ctx,x1,y1,x2,y2,b.accent,2,8);if(caption)label(ctx,caption,(x1+x2)/2+6,(y1+y2)/2-18,150,14,b.type.textColor,{maxLines:1});}
}
function drawNodes(ctx,b,plot,design,data){
  const {nodes,edges,levels}=data,positions=new Map(),maxLevel=Math.max(...levels.values()),groups=Array.from({length:maxLevel+1},(_,level)=>nodes.filter(node=>levels.get(node.id)===level));
  if(design==='network'||design==='mind-map'){
    const hub=nodes.find(node=>!edges.some(edge=>edge.to===node.id))||nodes[0],orbit=nodes.filter(node=>node!==hub);
    positions.set(hub.id,{x:plot.x+plot.w/2-90,y:plot.y+plot.h/2-30,w:180,h:60});
    orbit.forEach((node,index)=>{const angle=-Math.PI/2+index*Math.PI*2/Math.max(1,orbit.length),depth=design==='mind-map'?Math.min(2,levels.get(node.id)||1):1;
      const rx=plot.w*(depth>1?.38:.32),ry=plot.h*(depth>1?.4:.32);positions.set(node.id,{x:plot.x+plot.w/2+Math.cos(angle)*rx-70,y:plot.y+plot.h/2+Math.sin(angle)*ry-27,w:140,h:54});});
  }else if(design==='flowchart'){
    groups.forEach((group,level)=>group.forEach((node,index)=>{const w=Math.min(180,plot.w/(maxLevel+1)*.76),h=node.shape==='decision'?86:60;positions.set(node.id,{x:plot.x+(level+.5)*plot.w/(maxLevel+1)-w/2,y:plot.y+(index+1)*plot.h/(group.length+1)-h/2,w,h});}));
  }else{
    groups.forEach((group,level)=>group.forEach((node,index)=>{const w=Math.min(190,plot.w/group.length*.86),h=Math.min(70,plot.h/(maxLevel+1)*.7);positions.set(node.id,{x:plot.x+(index+.5)*plot.w/group.length-w/2,y:plot.y+level*plot.h/(maxLevel+1),w,h});}));
  }
  ctx.save();ctx.globalAlpha*=clamp01(b.progress*2);edges.forEach(edge=>connect(ctx,positions.get(edge.from),positions.get(edge.to),b,edge.label||'',design==='flowchart'&&levels.get(edge.to)<levels.get(edge.from)));ctx.restore();
  nodes.forEach((node,index)=>{const box=positions.get(node.id);ctx.save();ctx.globalAlpha*=clamp01(b.progress*nodes.length-index+1);nodeBox(ctx,node,box,b,{shape:design==='flowchart'?node.shape:design==='family-tree'?'terminal':'process',index:levels.get(node.id)||index});
    if(design==='org-chart')round(ctx,box.x+2,box.y+2,box.w-4,6,b.colors[(levels.get(node.id)||0)%b.colors.length],2);ctx.restore();});
}
function drawProcess(ctx,b,plot,rows,cycle){
  if(cycle){
    const cx=plot.x+plot.w/2,cy=plot.y+plot.h/2,rx=plot.w*.34,ry=plot.h*.32;
    rows.forEach((row,index)=>{const start=-Math.PI/2+index*Math.PI*2/rows.length+.24,end=-Math.PI/2+(index+1)*Math.PI*2/rows.length-.24;
      ctx.strokeStyle=b.accent;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,start,end);ctx.stroke();arrow(ctx,cx+Math.cos(end-.05)*rx,cy+Math.sin(end-.05)*ry,cx+Math.cos(end)*rx,cy+Math.sin(end)*ry,b.accent,3,9);
    });
    rows.forEach((row,index)=>{const angle=-Math.PI/2+index*Math.PI*2/rows.length,x=cx+Math.cos(angle)*rx-90,y=cy+Math.sin(angle)*ry-30;ctx.save();ctx.globalAlpha*=clamp01(b.progress*rows.length-index+1);nodeBox(ctx,{label:row[0]},{x,y,w:180,h:60},b,{index});ctx.restore();});return;
  }
  const columns=Math.min(4,rows.length),rowCount=Math.ceil(rows.length/columns),w=plot.w/columns*.82,h=plot.h/rowCount*.8,boxes=rows.map((row,index)=>{const r=Math.floor(index/columns),c=r%2?columns-1-index%columns:index%columns;return{x:plot.x+(c+.09)*plot.w/columns,y:plot.y+r*plot.h/rowCount,w,h};});
  boxes.slice(1).forEach((box,index)=>connect(ctx,boxes[index],box,b));
  rows.forEach((row,index)=>{const box=boxes[index];ctx.save();ctx.globalAlpha*=clamp01(b.progress*rows.length-index+1);round(ctx,box.x,box.y,box.w,box.h,b.colors[index%b.colors.length]+'25',9);round(ctx,box.x+14,box.y+14,30,30,b.colors[index%b.colors.length],15);label(ctx,index+1,box.x+29,box.y+19,30,17,'#152017',{align:'center',weight:700,maxLines:1});label(ctx,row[0],box.x+14,box.y+58,box.w-28,24,b.type.textColor,{weight:700,maxLines:2});label(ctx,row[1]||'',box.x+14,box.y+124,box.w-28,18,b.type.textColor+'bb',{weight:400,maxLines:5});ctx.restore();});
}
function drawSankey(ctx,b,plot,data){
  const {nodes,edges,levels}=data,maxLevel=Math.max(...levels.values()),groups=Array.from({length:maxLevel+1},(_,level)=>nodes.filter(node=>levels.get(node.id)===level));
  const weights=new Map(nodes.map(node=>[node.id,Math.max(edges.filter(edge=>edge.from===node.id).reduce((sum,edge)=>sum+edge.value,0),edges.filter(edge=>edge.to===node.id).reduce((sum,edge)=>sum+edge.value,0))]));
  const maxWeight=Math.max(...groups.map(group=>group.reduce((sum,node)=>sum+weights.get(node.id),0))),gap=Math.min(16,plot.h/(Math.max(...groups.map(group=>group.length))*3)),scale=(plot.h-Math.max(...groups.map(group=>group.length))*gap)/maxWeight,boxes=new Map();
  groups.forEach((group,column)=>{let y=plot.y;group.forEach(node=>{const height=Math.max(8,weights.get(node.id)*scale);boxes.set(node.id,{x:plot.x+column*(plot.w-28)/Math.max(1,maxLevel),y,w:24,h:height});y+=height+gap;});});
  const outgoing=new Map(),incoming=new Map();ctx.save();ctx.beginPath();ctx.rect(plot.x-1,plot.y,plot.w*b.progress+30,plot.h+20);ctx.clip();
  edges.forEach(edge=>{const a=boxes.get(edge.from),c=boxes.get(edge.to),height=edge.value*scale,sy=a.y+(outgoing.get(edge.from)||0),ty=c.y+(incoming.get(edge.to)||0);outgoing.set(edge.from,(outgoing.get(edge.from)||0)+height);incoming.set(edge.to,(incoming.get(edge.to)||0)+height);
    const color=b.colors[nodes.findIndex(node=>node.id===edge.from)%b.colors.length],middle=(a.x+a.w+c.x)/2;
    ctx.fillStyle=color+'77';ctx.beginPath();ctx.moveTo(a.x+a.w,sy);ctx.bezierCurveTo(middle,sy,middle,ty,c.x,ty);ctx.lineTo(c.x,ty+height);ctx.bezierCurveTo(middle,ty+height,middle,sy+height,a.x+a.w,sy+height);ctx.closePath();ctx.fill();
    if(b.graphic.showValues&&height>22)label(ctx,edge.value,middle,(sy+ty)/2+height/2-9,90,16,b.type.textColor,{align:'center',maxLines:1});
  });ctx.restore();
  nodes.forEach((node,index)=>{const box=boxes.get(node.id),last=levels.get(node.id)===maxLevel;round(ctx,box.x,box.y,box.w,box.h,b.colors[index%b.colors.length],3);label(ctx,node.label,last?box.x-8:box.x+box.w+8,box.y+Math.max(0,box.h/2-10),Math.max(45,plot.w/(maxLevel+1)-35),17,b.type.textColor,{align:last?'right':'left',maxLines:2});});
}
export function drawGraphicDiagram(ctx,b,layer,design,data){
  const plot=graphicBoard(ctx,b,layer),rows=data.rows;
  if(['flowchart','mind-map','hierarchy','org-chart','family-tree','network'].includes(design)){drawNodes(ctx,b,plot,design,data);return;}
  if(design==='process'||design==='cycle'){drawProcess(ctx,b,plot,rows,design==='cycle');return;}
  if(design==='sankey'){drawSankey(ctx,b,plot,data);return;}
  if(design==='venn'){
    const groups=rows.filter(row=>!/^overlap$/i.test(row[0])),overlap=rows.find(row=>/^overlap$/i.test(row[0])),radius=Math.min(plot.h*.36,plot.w*.22),cx=plot.x+plot.w/2,cy=plot.y+plot.h/2;
    groups.forEach((row,index)=>{const a=-Math.PI/2+index*Math.PI*2/groups.length,x=groups.length===2?cx+(index?1:-1)*radius*.55:cx+Math.cos(a)*radius*.5,y=groups.length===2?cy:cy+Math.sin(a)*radius*.45;ctx.fillStyle=b.colors[index%b.colors.length]+'66';ctx.strokeStyle=b.colors[index%b.colors.length];ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,radius*b.progress,0,Math.PI*2);ctx.fill();ctx.stroke();
      label(ctx,row[0],x+(x-cx)*.8,y+(y-cy)*.8-20,radius*1.2,23,b.type.textColor,{align:'center',weight:700,maxLines:2});label(ctx,row[1]||'',x+(x-cx)*.8,y+(y-cy)*.8+32,radius*1.1,16,b.type.textColor+'bb',{align:'center',maxLines:2});});
    if(overlap)label(ctx,overlap[1]||overlap[0],cx,cy-8,radius*.85,18,b.type.textColor,{align:'center',weight:700,maxLines:3});return;
  }
  if(design==='matrix'){
    const w=(plot.w-14)/2,h=(plot.h-14)/2;
    rows.forEach((row,index)=>{const x=plot.x+(index%2)*(w+14),y=plot.y+Math.floor(index/2)*(h+14);ctx.save();ctx.globalAlpha*=clamp01(b.progress*4-index+1);round(ctx,x,y,w,h,b.colors[index]+'25',8);label(ctx,row[0],x+20,y+18,w-40,25,b.colors[index],{weight:700,maxLines:2});label(ctx,row[1],x+20,y+h*.46,w-40,19,b.type.textColor,{weight:400,maxLines:3});ctx.restore();});return;
  }
  if(design==='pyramid'||design==='funnel'){
    const height=plot.h/rows.length,values=rows.map(row=>Number(row[1])||0),max=Math.max(1,...values);
    rows.forEach((row,index)=>{const t=index/rows.length,upper=design==='pyramid'?plot.w*(.12+t*.88):plot.w*(.2+.8*(values[index]/max)),lower=design==='pyramid'?plot.w*(.12+(index+1)/rows.length*.88):(index+1<rows.length?plot.w*(.2+.8*values[index+1]/max):upper*.7),y=plot.y+index*height,alpha=clamp01(b.progress*rows.length-index+1);ctx.save();ctx.globalAlpha*=alpha;ctx.fillStyle=b.colors[index%b.colors.length];ctx.beginPath();ctx.moveTo(plot.x+plot.w/2-upper/2,y);ctx.lineTo(plot.x+plot.w/2+upper/2,y);ctx.lineTo(plot.x+plot.w/2+lower/2,y+height-5);ctx.lineTo(plot.x+plot.w/2-lower/2,y+height-5);ctx.closePath();ctx.fill();label(ctx,row[0]+(b.graphic.showValues&&row[1]?' · '+row[1]:''),plot.x+plot.w/2,y+height*.29,Math.max(60,Math.min(upper,lower)*.9),Math.min(24,height*.34),'#132019',{align:'center',weight:700,maxLines:2});ctx.restore();});return;
  }
  if(design==='cause'||design==='before-after'){
    const width=plot.w*.43,height=plot.h*.72,y=plot.y+plot.h*.12;
    rows.forEach((row,index)=>{const x=plot.x+(index?plot.w-width:0);ctx.save();if(index&&design==='before-after'){ctx.beginPath();ctx.rect(plot.x+plot.w/2,plot.y,plot.w/2*b.progress,plot.h);ctx.clip();}round(ctx,x,y,width,height,b.colors[index]+'25',10);label(ctx,row[0],x+width/2,y+26,width-35,35,b.colors[index],{align:'center',weight:700,maxLines:2});label(ctx,row[1],x+25,y+height*.44,width-50,24,b.type.textColor,{weight:400,maxLines:5});ctx.restore();});
    if(design==='cause')arrow(ctx,plot.x+width+12,y+height/2,plot.x+plot.w-width-12,y+height/2,b.accent,5,14);else line(ctx,plot.x+plot.w/2,plot.y,plot.x+plot.w/2,plot.y+plot.h,b.accent,2);return;
  }
  if(design==='stack'){
    const height=plot.h/rows.length;
    rows.forEach((row,index)=>{ctx.save();ctx.globalAlpha*=clamp01(b.progress*rows.length-index+1);const x=plot.x+index*12,w=plot.w-index*24,y=plot.y+index*height;round(ctx,x,y,w,height-8,b.colors[index%b.colors.length]+'30',7);line(ctx,x+3,y+2,x+3,y+height-11,b.colors[index%b.colors.length],5);label(ctx,row[0],x+20,y+height*.17,w*.4,Math.min(25,height*.33),b.type.textColor,{weight:700,maxLines:1});label(ctx,row[1]||'',x+w*.45,y+height*.2,w*.5,Math.min(20,height*.29),b.type.textColor+'bb',{maxLines:2});ctx.restore();});return;
  }
  if(design.startsWith('timeline-')){
    const vertical=design.endsWith('vertical'),cx=vertical?plot.x+90:plot.x,cy=vertical?plot.y:plot.y+plot.h*.45;
    line(ctx,cx,cy,vertical?cx:plot.x+plot.w,vertical?plot.y+plot.h:cy,b.accent,3);
    rows.forEach((row,index)=>{const x=vertical?cx:plot.x+(index+.5)*plot.w/rows.length,y=vertical?plot.y+(index+.45)*plot.h/rows.length:cy;ctx.save();ctx.globalAlpha*=clamp01(b.progress*rows.length-index+1);ctx.fillStyle=b.colors[index%b.colors.length];ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.fill();
      label(ctx,row[0],vertical?x+24:x,vertical?y-20:y-48,vertical?160:plot.w/rows.length*.9,25,b.colors[index%b.colors.length],{align:vertical?'left':'center',weight:700,maxLines:1});
      label(ctx,row[1]||'',vertical?x+210:x,vertical?y-16:y+28,vertical?plot.w-320:plot.w/rows.length*.9,19,b.type.textColor,{align:vertical?'left':'center',weight:400,maxLines:4});ctx.restore();});return;
  }
  if(design==='gantt'){
    const start=Math.min(0,...rows.map(row=>Number(row[1]))),end=Math.max(...rows.map(row=>Number(row[2]))),left=plot.x+170,width=plot.w-185,rowH=plot.h/(rows.length+1);
    for(let i=0;i<=5;i++){const x=left+width*i/5;line(ctx,x,plot.y,x,plot.y+plot.h,b.type.textColor+'22',1);label(ctx,Number((start+(end-start)*i/5).toFixed(1)),x,plot.y-5,70,16,b.type.textColor+'bb',{align:'center',maxLines:1});}
    rows.forEach((row,index)=>{const y=plot.y+(index+1)*rowH;label(ctx,row[0],left-12,y+7,155,19,b.type.textColor,{align:'right',maxLines:2});const x=left+(Number(row[1])-start)/(end-start)*width,w=(Number(row[2])-Number(row[1]))/(end-start)*width;round(ctx,x,y,w*b.progress,Math.max(10,rowH*.6),b.colors[index%b.colors.length],4);});return;
  }
  if(design==='fishbone'){
    const cy=plot.y+plot.h/2,right=plot.x+plot.w-150,groups=[...new Set(rows.map(row=>row[0]))];arrow(ctx,plot.x,cy,right,cy,b.accent,4,12);nodeBox(ctx,{label:layer.subtitle||'Outcome'},{x:right+8,y:cy-35,w:140,h:70},b,{shape:'terminal'});
    groups.forEach((group,index)=>{const above=index%2===0,anchor=plot.x+90+(index+.5)*(plot.w-250)/groups.length,tipX=anchor-65,tipY=above?plot.y+35:plot.y+plot.h-35;line(ctx,tipX,tipY,anchor,cy,b.colors[index%b.colors.length],2);label(ctx,group,tipX-25,above?tipY-29:tipY+8,185,22,b.colors[index%b.colors.length],{weight:700,maxLines:1});const causes=rows.filter(row=>row[0]===group);causes.forEach((row,i)=>{const t=(i+1)/(causes.length+1),x=mix(tipX,anchor,t),y=mix(tipY,cy,t);line(ctx,x-42,y,x,y,b.type.textColor+'88',1);label(ctx,row[1]||'',x-110,y+(above?-35:8),150,15,b.type.textColor,{maxLines:3});});});
  }
}
