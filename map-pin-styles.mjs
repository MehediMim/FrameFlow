export const PIN_STYLES = {
  classic: 'Classic pin', dot: 'Dot', ring: 'Ring', diamond: 'Diamond', star: 'Star', flag: 'Flag',
};

export const pinScaleAt = (a, zoom) => a.sizeMode === 'map' ? 2 ** (zoom - (a.sizeZoom ?? 3)) : 1;
export const pinSizeAt = (a, zoom) => (a.size ?? 1) * pinScaleAt(a, zoom);

function polygon(ctx, points) {
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
}

const flagTextures=new WeakMap();
function flagTexture(image){
  if(!image)return null;
  let texture=flagTextures.get(image);
  if(!texture){
    texture=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(640,480):document.createElement('canvas');
    texture.width=640;texture.height=480;texture.getContext('2d').drawImage(image,0,0,640,480);
    flagTextures.set(image,texture);
  }
  return texture;
}

/** Enamel markers with metal rims, directional light and recessed details. */
export function drawPinSymbol(ctx, style, x, y, s, color, unit, {image=null,seconds=0,wave=true}={}) {
  ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
  if(style==='flag'){drawFlagPin(ctx,x,y,s,color,image,seconds,wave);ctx.restore();return;}
  const classic=!style||style==='classic',centerY=classic?y-s*1.5:y;
  const points=[];
  if(style==='diamond'||style==='star'){
    const count=style==='star'?10:4;
    for(let i=0;i<count;i++){
      const angle=-Math.PI/2+i*Math.PI*2/count,r=s*(style==='star'&&i%2?.36:.8);
      points.push([x+Math.cos(angle)*r,centerY+Math.sin(angle)*r]);
    }
  }
  const outline=()=>{
    ctx.beginPath();
    if(classic){
      ctx.moveTo(x,y);
      ctx.bezierCurveTo(x-s*.16,y-s*.55,x-s*.65,y-s*.96,x-s*.65,centerY);
      ctx.arc(x,centerY,s*.65,Math.PI,0);
      ctx.bezierCurveTo(x+s*.65,y-s*.96,x+s*.16,y-s*.55,x,y);ctx.closePath();
    }else if(points.length)polygon(ctx,points);
    else{
      ctx.arc(x,centerY,s*.62,0,Math.PI*2);
      if(style==='ring'){ctx.moveTo(x+s*.33,centerY);ctx.arc(x,centerY,s*.33,0,Math.PI*2,true);}
      ctx.closePath();
    }
  };
  outline();ctx.fillStyle=color;ctx.fill();
  const light=ctx.createLinearGradient(x-s*.7,centerY-s*.8,x+s*.5,y+s*.75);
  light.addColorStop(0,'rgba(255,255,255,.65)');light.addColorStop(.27,'rgba(255,255,255,.06)');
  light.addColorStop(.53,'rgba(0,0,0,.08)');light.addColorStop(1,'rgba(5,15,24,.68)');
  ctx.fillStyle=light;ctx.fill();
  ctx.strokeStyle='rgba(13,23,31,.7)';ctx.lineWidth=Math.max(.7*unit,s*.065);ctx.stroke();
  const rim=ctx.createLinearGradient(x-s,y-s*2.2,x+s,y+s);
  rim.addColorStop(0,'#f4f1de');rim.addColorStop(.35,'#b9c8ca');rim.addColorStop(.6,'#52636b');rim.addColorStop(1,'#d9e0dc');
  ctx.strokeStyle=rim;ctx.lineWidth=Math.max(.45*unit,s*.032);ctx.stroke();
  if(points.length){
    for(let i=0;i<points.length;i++){
      polygon(ctx,[[x,centerY],points[i],points[(i+1)%points.length]]);
      ctx.fillStyle=i<points.length/2?'rgba(255,247,216,.20)':'rgba(9,24,35,.20)';ctx.fill();
    }
    ctx.beginPath();ctx.moveTo(points.at(-1)[0],points.at(-1)[1]);
    for(let i=0;i<=Math.floor(points.length/2);i++)ctx.lineTo(...points[i]);
    ctx.strokeStyle='rgba(255,255,240,.6)';ctx.lineWidth=s*.035;ctx.stroke();
  }else if(classic){
    const inset=ctx.createRadialGradient(x-s*.06,centerY-s*.08,0,x,centerY,s*.27);
    inset.addColorStop(0,'#f5f2e8');inset.addColorStop(.72,'#d9e1df');inset.addColorStop(1,'#45535b');
    ctx.beginPath();ctx.arc(x,centerY,s*.265,0,Math.PI*2);ctx.fillStyle=inset;ctx.fill();
    ctx.beginPath();ctx.arc(x-s*.01,centerY,s*.5,Math.PI*1.05,Math.PI*1.78);
    ctx.strokeStyle='rgba(255,255,255,.65)';ctx.lineWidth=s*.055;ctx.stroke();
  }else if(style==='ring'){
    ctx.beginPath();ctx.arc(x,centerY,s*.49,Math.PI*1.05,Math.PI*1.8);
    ctx.strokeStyle='rgba(255,255,255,.6)';ctx.lineWidth=s*.05;ctx.stroke();
  }else{
    const shine=ctx.createRadialGradient(x-s*.2,centerY-s*.23,0,x-s*.1,centerY-s*.12,s*.5);
    shine.addColorStop(0,'rgba(255,255,255,.8)');shine.addColorStop(.45,'rgba(255,255,255,.12)');shine.addColorStop(1,'rgba(255,255,255,0)');
    outline();ctx.fillStyle=shine;ctx.fill();
  }
  ctx.restore();
}

/** The pole stays at the map anchor; cloth ripples follow the video clock. */
function drawFlagPin(ctx,x,y,s,color,image,seconds,wave){
  const poleTop=y-s*2.65,left=x+s*.065,top=y-s*2.48,w=s*2,h=s*1.5;
  // A fixed SVG viewport keeps strip crops accurate and avoids rendering the SVG
  // again for every strip in every video frame.
  const texture=flagTexture(image);
  const metal=ctx.createLinearGradient(x-s*.05,0,x+s*.06,0);
  metal.addColorStop(0,'#47565d');metal.addColorStop(.35,'#edf0e8');metal.addColorStop(.62,'#abb8ba');metal.addColorStop(1,'#4b5b63');
  ctx.fillStyle=metal;ctx.beginPath();ctx.roundRect(x-s*.047,poleTop,s*.094,s*2.68,s*.035);ctx.fill();
  ctx.beginPath();ctx.arc(x,poleTop,s*.075,0,Math.PI*2);ctx.fill();
  const phase=wave?seconds*2.6:0,amplitude=wave?s*.085:s*.025;
  const edge=u=>amplitude*u*(Math.sin(u*8-phase)+.35*Math.sin(u*15-phase*.8)),cols=28;
  const outline=()=>{
    ctx.beginPath();ctx.moveTo(left,top);
    for(let i=1;i<=cols;i++)ctx.lineTo(left+w*i/cols,top+edge(i/cols));
    for(let i=cols;i>=0;i--)ctx.lineTo(left+w*i/cols,top+h+edge(i/cols));
    ctx.closePath();
  };
  outline();ctx.fillStyle=color;ctx.fill();
  ctx.save();outline();ctx.clip();
  for(let i=0;i<cols;i++){
    const u=i/cols,next=(i+1)/cols,dy=edge(u),slope=(edge(next)-dy)/(w/cols),strip=w/cols;
    ctx.save();ctx.transform(1,slope,0,1,left+w*u,top+dy);
    if(texture){
      const end=Math.min(1,next+.003);
      ctx.drawImage(texture,u*640,0,(end-u)*640,480,0,0,(end-u)*w,h);
    }
    const shade=Math.cos(u*8-phase)*.15*u;
    ctx.fillStyle=shade>0?`rgba(255,255,240,${shade})`:`rgba(5,15,25,${-shade})`;
    ctx.fillRect(0,0,strip+.7,h);ctx.restore();
  }
  const fold=ctx.createLinearGradient(left,top,left+w,top+h*.2);
  fold.addColorStop(0,'rgba(0,0,0,.28)');fold.addColorStop(.08,'rgba(255,255,245,.15)');
  fold.addColorStop(.24,'rgba(0,0,0,.06)');fold.addColorStop(.55,'rgba(255,255,245,.12)');fold.addColorStop(1,'rgba(0,0,0,.18)');
  ctx.fillStyle=fold;ctx.fillRect(left,top-s*.3,w,h+s*.6);
  ctx.strokeStyle='rgba(255,255,240,.09)';ctx.lineWidth=s*.012;
  for(let j=1;j<14;j++){
    ctx.beginPath();for(let i=0;i<=cols;i++){
      const px=left+w*i/cols,py=top+h*j/14+edge(i/cols);i?ctx.lineTo(px,py):ctx.moveTo(px,py);
    }ctx.stroke();
  }
  ctx.restore();outline();ctx.strokeStyle='rgba(20,28,33,.45)';ctx.lineWidth=s*.022;ctx.stroke();
  ctx.beginPath();ctx.moveTo(left+s*.035,top);ctx.lineTo(left+s*.035,top+h);
  ctx.strokeStyle='rgba(255,255,240,.48)';ctx.lineWidth=s*.026;ctx.stroke();
}
