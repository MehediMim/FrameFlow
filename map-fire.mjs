// Deterministic screen-space fire: scrubbing and export share the same video clock.
const TAU=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x)),fract=x=>x-Math.floor(x);
const random=(seed,i)=>fract(Math.sin(seed*.017+i*127.13+31.7)*43758.5453);
function seedOf(value){let seed=2166136261;for(const c of String(value))seed=Math.imul(seed^c.charCodeAt(0),16777619);return seed>>>0;}

export function fireEnvelope(action,frame,fps=30){
  if(frame<action.start||frame>=action.start+action.dur)return 0;
  if(action.dur<3)return 1;
  const fade=Math.min(fps*.65,action.dur*.22);
  const t=clamp(Math.min((frame-action.start)/Math.max(1,fade),(action.start+action.dur-frame)/Math.max(1,fade)));
  return t*t*(3-2*t);
}

function haze(c,x,y,r,color,opacity){
  if(r<=0||opacity<=0)return;
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(.25,color+'b0');g.addColorStop(.6,color+'35');g.addColorStop(1,color+'00');
  c.globalAlpha=opacity;c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
}

/** Upright, turbulent flames with soft smoke; size is a screen-space pixel scale. */
export function drawFireEffect(c,{x=0,y=0,size=40,seconds=0,seed='fire',opacity=1,color='#ff5a1f',intensity=1,width=1}={}){
  if(!(size>0)||!(opacity>0)||!Number.isFinite(seconds))return;
  const hash=seedOf(seed),s=size,density=clamp(intensity),span=s*width;
  const heat=/^#[0-9a-f]{6}$/i.test(color)?color:'#ff5a1f';
  c.save();c.translate(x,y);
  // Subtle soot at the source ties the fire to the ground instead of a floating glow.
  c.save();c.scale(1,.24);haze(c,0,0,span*.7,'#241b17',opacity*.3);c.restore();
  // Independent convection cells: dense bases become softer and drift as they rise.
  for(let i=0;i<44;i++){
    const q=fract(seconds*(.18+random(hash,i)*.07)+random(hash,i+71));
    const drift=span*(q*q*.42+Math.sin(q*5+random(hash,i+5)*TAU)*q*.13);
    const px=(random(hash,i+30)-.5)*span*.85+drift,py=-s*(.25+q*2.7);
    const radius=s*(.22+q*.54)*( .8+random(hash,i+90)*.4);
    haze(c,px,py,radius,q<.35?'#36312d':'#66625a',opacity*Math.sin(Math.PI*q)*(.08+.06*density));
  }
  haze(c,0,-s*.22,s*.8,heat,opacity*.12);
  haze(c,0,-s*.32,s*.62,'#ff9b25',opacity*.28);
  // Offset ribbons form an irregular plume. Their flow travels upward rather
  // than making the entire flame stretch and shrink as one synchronized shape.
  for(let i=0;i<20;i++){
    const offset=(random(hash,i+140)-.5)*span*1.08;
    const pulse=.86+.1*Math.sin(seconds*7.3+i*2.1)+.07*Math.sin(seconds*13.7+i*.9);
    const height=s*(.65+random(hash,i+160)*.9)*pulse;
    const half=s*(.065+random(hash,i+180)*.07),baseY=(random(hash,i+190)-.5)*s*.075,left=[],right=[],steps=15;
    for(let j=0;j<=steps;j++){
      const u=j/steps,flow=seconds*(3.7+random(hash,i+200)*2.8)-u*7.5;
      const bend=s*u*(.1*Math.sin(flow+i*1.9)+.035*Math.sin(flow*2.3+i)+.09*u);
      const taper=Math.pow(1-u,.8)*(1+.24*Math.sin(flow*1.6+i));
      left.push([offset+bend-half*taper,baseY-height*u]);right.push([offset+bend+half*taper,baseY-height*u]);
    }
    const g=c.createLinearGradient(offset,0,offset,-height);
    g.addColorStop(0,'#ffe17400');g.addColorStop(.08,'#fff0ad');g.addColorStop(.24,'#ffd15b');g.addColorStop(.48,'#ff981c');
    g.addColorStop(.68,heat);g.addColorStop(.9,heat+'48');g.addColorStop(1,heat+'00');
    c.shadowBlur=Math.min(6,s*.045);c.shadowColor=heat+'60';
    c.globalAlpha=opacity*(.28+random(hash,i+220)*.22);c.fillStyle=g;c.beginPath();
    [...left,...right.reverse()].forEach(([px,py],j)=>j?c.lineTo(px,py):c.moveTo(px,py));c.closePath();c.fill();
  }
  c.shadowBlur=0;
  // Soft heat pockets connect the base without a hard, rectangular lower edge.
  for(let i=0;i<12;i++){
    const q=fract(seconds*(.5+random(hash,i+240)*.35)+random(hash,i+260));
    const px=(random(hash,i+280)-.5)*span*.9+s*q*(.15+Math.sin(q*6+i)*.12);
    const py=-s*(.05+q*.8),r=s*(.12+random(hash,i+300)*.1)*(1-q*.5);
    haze(c,px,py,r,q<.45?'#ffdc84':heat,opacity*Math.sin(Math.PI*q)*.4);
  }
  // Small embers follow their own trajectories and fade before recycling.
  for(let i=0;i<12;i++){
    const q=fract(seconds*(.25+random(hash,i+320)*.2)+random(hash,i+340));
    const px=(random(hash,i+360)-.5)*span+s*(q*q*.65+Math.sin(q*7+i)*q*.1),py=-s*(.2+q*2.5);
    c.globalAlpha=opacity*Math.sin(Math.PI*q)*.72;c.fillStyle=i%3?'#ffb958':'#ffe3a0';
    c.beginPath();c.ellipse(px,py,Math.max(.25,s*.009),Math.max(.6,s*.024),.2,0,TAU);c.fill();
  }
  c.restore();
}
