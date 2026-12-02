export const clamp01 = value => Math.max(0,Math.min(1,value));
export const mix = (a,b,t) => a+(b-a)*t;
export const easeGraphic = value => 1-(1-clamp01(value))**3;
export const PALETTE = ['#b6f36e','#80cde8','#f3ba83','#c3a2ee','#f18fa4','#e6d46f','#86d8ba','#a9b8ed'];
export function round(ctx,x,y,w,h,color,r=10){if(w<=0||h<=0)return;ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
export function line(ctx,x1,y1,x2,y2,color,width=2){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
export function arrow(ctx,x1,y1,x2,y2,color,width=3,size=10){line(ctx,x1,y1,x2,y2,color,width);const a=Math.atan2(y2-y1,x2-x1);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(x2,y2);ctx.lineTo(x2-size*Math.cos(a-.5),y2-size*Math.sin(a-.5));ctx.lineTo(x2-size*Math.cos(a+.5),y2-size*Math.sin(a+.5));ctx.closePath();ctx.fill();}
export function label(ctx,value,x,y,width,size,color,{align='left',weight=500,family='Arial',maxLines=3,lineHeight=1.25,outline=0}={}){
  ctx.font=`${weight} ${size}px "${family}"`;ctx.textAlign=align;ctx.textBaseline='top';ctx.fillStyle=color;ctx.strokeStyle=color;ctx.lineWidth=outline;
  const lines=[];let current='';
  for(const paragraph of String(value??'').split('\n')){for(const word of paragraph.split(/\s+/)){if(current&&ctx.measureText(current+' '+word).width>width){lines.push(current);current=word;}else current+=(current?' ':'')+word;}lines.push(current);current='';}
  lines.slice(0,maxLines).forEach((text,i)=>{if(outline)ctx.strokeText(text,x,y+i*size*lineHeight,width);else ctx.fillText(text,x,y+i*size*lineHeight,width);});
  return Math.min(lines.length,maxLines)*size*lineHeight;
}
export function graphicBoard(ctx,b,layer){const old=ctx.globalAlpha;ctx.globalAlpha*=b.type.backgroundOpacity;round(ctx,0,0,b.w,b.h,b.type.backgroundColor,18);ctx.globalAlpha=old;
  label(ctx,layer.text,b.w/2,24,b.w-80,Math.min(36,b.type.fontSize*.7),b.type.textColor,{align:'center',family:b.type.fontFamily,weight:b.type.fontWeight,maxLines:1});
  if(layer.subtitle)label(ctx,layer.subtitle,b.w/2,68,b.w-90,17,b.type.textColor+'bb',{align:'center',maxLines:1});
  const top=layer.subtitle?108:90;return{x:55,y:top,w:b.w-110,h:Math.max(80,b.h-top-35)};
}
export function nodeBox(ctx,node,box,b,{shape='process',index=0}={}){
  const color=b.colors[index%b.colors.length],{x,y,w,h}=box;
  ctx.fillStyle=b.type.backgroundColor;ctx.strokeStyle=color;ctx.lineWidth=2;
  ctx.beginPath();
  if(shape==='decision'){ctx.moveTo(x+w/2,y);ctx.lineTo(x+w,y+h/2);ctx.lineTo(x+w/2,y+h);ctx.lineTo(x,y+h/2);ctx.closePath();}
  else ctx.roundRect(x,y,w,h,shape==='terminal'?h/2:8);
  ctx.fill();ctx.stroke();
  label(ctx,node.label??node,x+w/2,y+h*.22,w*.88,Math.min(23,h*.26,w*.13),b.type.textColor,{align:'center',family:b.type.fontFamily,weight:600,maxLines:2});
}
export function nodeEdge(ctx,from,to,b,caption=''){
  const a={x:from.x+from.w/2,y:from.y+from.h},c={x:to.x+to.w/2,y:to.y};
  if(Math.abs(a.y-c.y)<20||c.y<a.y){a.x=from.x+from.w;a.y=from.y+from.h/2;c.x=to.x;c.y=to.y+to.h/2;}
  arrow(ctx,a.x,a.y,c.x,c.y,b.accent,2,8);
  if(caption)label(ctx,caption,(a.x+c.x)/2+5,(a.y+c.y)/2-17,150,14,b.type.textColor,{maxLines:1});
}
