import { animationKeysOf } from './map-timing.mjs';
export const SCENE_PANEL_DEFAULTS = {
  panelSide: 'left', panelWidth: 46, panelAlign: 'top', panelOpacity: 0,
  panelColor: '#111a20', textColor: '#f1ede2', accentColor: '#d9b767',
  eventTitle: '', description: '',
  startYear: 1500, endYear: 1600, autoYear: true, showYear: true, yearEra: '', textScale: 1, fadeSeconds: .25,
};
export function sceneYearAt(a, frame) {
  const start = a.startYear ?? SCENE_PANEL_DEFAULTS.startYear;
  const keys=animationKeysOf(a),end=Math.min(a.start+a.dur,keys.end);
  const t = Math.max(0, Math.min(1, (frame - keys.start) / Math.max(1, end - keys.start - 1)));
  return Math.round(start + (a.autoYear === false ? 0 : ((a.endYear ?? start) - start) * t));
}
export function validateScenePanel(a) {
  const d = { ...SCENE_PANEL_DEFAULTS, ...a };
  if(typeof d.showYear!=='boolean')throw Error('Invalid scene year visibility.');
  if (!['left','right'].includes(d.panelSide) || !['top','center','bottom'].includes(d.panelAlign) || !['','CE','BCE'].includes(d.yearEra) || typeof d.autoYear !== 'boolean') throw Error('Invalid scene panel setting.');
  for (const [key,lo,hi] of [['panelWidth',25,70],['panelOpacity',0,1],['textScale',.6,2],['fadeSeconds',0,2],['startYear',1,9999],['endYear',1,9999]]) {
    if (!Number.isFinite(d[key]) || d[key]<lo || d[key]>hi || (key.endsWith('Year') && !Number.isInteger(d[key]))) throw Error('Invalid scene panel '+key+'.');
  }
  for(const key of ['panelColor','textColor','accentColor'])if(!/^#[a-f0-9]{6}$/i.test(d[key]))throw Error('Invalid scene panel color.');
  for(const [key,max] of [['eventTitle',160],['description',2000]])if(typeof d[key]!=='string'||d[key].length>max)throw Error('Invalid scene panel text.');
}
/** Top-mounted date typography, shared by preview and export; no background. */
export function drawScenePanel(ctx, W, H, a, frame, fps = 30) {
  if(a.visible===false || a.showYear===false || frame<a.start || frame>=a.start+a.dur)return;
  const d={...SCENE_PANEL_DEFAULTS,...a},u=Math.min(W,H)/720;
  const fade=a.dur<3?0:Math.min(d.fadeSeconds*fps,a.dur/4);
  const alpha=fade?Math.min(1,(frame-a.start)/fade,(a.start+a.dur-frame)/fade):1;
  if(alpha<=0)return;
  const year=String(sceneYearAt(d,frame)),era=d.yearEra,pad=32*u;
  let size=52*d.textScale*u;
  ctx.save();ctx.globalAlpha=alpha;ctx.textAlign='left';ctx.textBaseline='top';
  const measure=()=>{
    ctx.font='600 '+size+'px Georgia, serif';const yearWidth=ctx.measureText(year).width;
    ctx.font='700 '+size*.23+'px Arial, sans-serif';const eraWidth=era?ctx.measureText(era).width:0;
    return {yearWidth,width:yearWidth+(era?size*.19+eraWidth:0)};
  };
  let layout=measure();size*=Math.min(1,(W-pad*2)/Math.max(1,layout.width));layout=measure();
  // Saved center/bottom panel positions also become a date at the top.
  const x=d.panelSide==='right'?W-pad-layout.width:pad,y=pad+7*u;
  ctx.lineJoin='round';ctx.lineWidth=1.4*u;ctx.strokeStyle='rgba(12,20,26,.65)';
  ctx.shadowColor='rgba(10,17,22,.3)';ctx.shadowBlur=3*u;ctx.shadowOffsetY=1*u;
  ctx.font='600 '+size+'px Georgia, serif';ctx.strokeText(year,x,y);ctx.fillStyle=d.textColor;ctx.fillText(year,x,y);
  if(era){
    ctx.font='700 '+size*.23+'px Arial, sans-serif';const ex=x+layout.yearWidth+size*.19,ey=y+size*.46;
    ctx.strokeText(era,ex,ey);ctx.fillText(era,ex,ey);
  }
  ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  // Fine atlas-style rules frame the date without adding a card or more text.
  const lineY=y+size*1.12+8*u,lineW=Math.max(layout.width,88*u),ruleX=d.panelSide==='right'?x+layout.width-lineW:x;
  ctx.strokeStyle=d.accentColor;ctx.lineWidth=1*u;ctx.beginPath();
  ctx.moveTo(ruleX,lineY);ctx.lineTo(ruleX+lineW,lineY);ctx.stroke();
  ctx.globalAlpha=alpha*.55;ctx.lineWidth=.8*u;ctx.beginPath();
  const shortX=d.panelSide==='right'?ruleX+lineW-Math.min(lineW,28*u):ruleX;
  ctx.moveTo(shortX,y-7*u);ctx.lineTo(shortX+Math.min(lineW,28*u),y-7*u);ctx.stroke();
  ctx.restore();
}
