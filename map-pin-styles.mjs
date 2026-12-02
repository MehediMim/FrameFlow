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

/** Crisp map symbols with a quiet outline; the map anchor stays fixed. */
export function drawPinSymbol(ctx, style, x, y, s, color, unit, {image=null,seconds=0,wave=true}={}) {
  ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
  if(style==='flag'){drawFlagPin(ctx,x,y,s,color,image,seconds,wave);ctx.restore();return;}
  const classic=!style||style==='classic',centerY=classic?y-s*1.15:y;
  ctx.beginPath();
  if(classic){
    ctx.moveTo(x,y);
    ctx.bezierCurveTo(x-s*.12,y-s*.36,x-s*.5,y-s*.78,x-s*.5,centerY);
    ctx.arc(x,centerY,s*.5,Math.PI,0);
    ctx.bezierCurveTo(x+s*.5,y-s*.78,x+s*.12,y-s*.36,x,y);ctx.closePath();
    // The center is a real aperture, not a shaded ball inset.
    ctx.moveTo(x+s*.17,centerY);ctx.arc(x,centerY,s*.17,0,Math.PI*2,true);
  }else if(style==='diamond'||style==='star'){
    const count=style==='star'?10:4,points=[];
    for(let i=0;i<count;i++){
      const angle=-Math.PI/2+i*Math.PI*2/count,r=s*(style==='star'&&i%2 ? .28 : .64);
      points.push([x+Math.cos(angle)*r,centerY+Math.sin(angle)*r]);
    }
    polygon(ctx,points);
  }else{
    ctx.arc(x,centerY,s*(style==='ring'?.54:.36),0,Math.PI*2);
    if(style==='ring'){ctx.moveTo(x+s*.36,centerY);ctx.arc(x,centerY,s*.36,0,Math.PI*2,true);}
  }
  ctx.closePath();ctx.fillStyle=color;ctx.fill();
  ctx.strokeStyle='rgba(248,250,246,.85)';ctx.lineWidth=Math.max(.65*unit,s*.035);ctx.stroke();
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
