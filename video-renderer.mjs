import { clipRanges, LOOKS, clamp } from './video-project.mjs';
import { templateById } from './video-templates.mjs';
import { drawAdvancedGraphic } from './video-graphics.mjs';
import { applyVisualTransform, clipAppearanceOf, legacyTextStyle } from './video-appearance.mjs';

const ease = value => 1 - (1 - clamp(value, 0, 1)) ** 3;
function panel(ctx, x, y, width, height, color, radius = 12) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, width, height, radius); ctx.fill();
}
function wrappedText(ctx, value, x, y, width, size, color, { align = 'left', weight = 600, serif = false, family, lineHeight=1.28, maxLines = 5 } = {}) {
  ctx.font = `${weight} ${size}px "${family||(serif ? 'Georgia' : 'Arial')}", sans-serif`; ctx.fillStyle = color; ctx.textBaseline = 'top'; ctx.textAlign = align;
  let line = '', lines = [];
  for (const paragraph of String(value || '').split('\n')) {
    for (const word of paragraph.split(/\s+/)) {
      if (line && ctx.measureText(line + ' ' + word).width > width) { lines.push(line); line = word; }
      else line += (line ? ' ' : '') + word;
    }
    lines.push(line); line = '';
  }
  lines = lines.slice(0, maxLines);
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * size * lineHeight, width));
  return lines.length * size * lineHeight;
}
export function drawFitted(ctx, source, x, y, width, height, fit = 'cover') {
  const sw = source.videoWidth || source.naturalWidth || source.width, sh = source.videoHeight || source.naturalHeight || source.height;
  if (!sw || !sh) return;
  const scale = (fit === 'contain' ? Math.min : Math.max)(width / sw, height / sh), dw = sw * scale, dh = sh * scale;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, width, height); ctx.clip(); ctx.drawImage(source, x + (width - dw) / 2, y + (height - dh) / 2, dw, dh); ctx.restore();
}
function missing(ctx, W, H, label) {
  panel(ctx, 0, 0, W, H, '#19251f', 0);
  wrappedText(ctx, label, W / 2, H * .46, W * .8, W * .028, '#a8b7ab', { align: 'center' });
}
function drawBackground(ctx, project, clip, source, W, H) {
  ctx.fillStyle = project.background; ctx.fillRect(0, 0, W, H);
  ctx.save();
  const appearance=clipAppearanceOf(clip);ctx.globalAlpha*=appearance.opacity;applyVisualTransform(ctx,W,H,appearance);
  if (!source) { missing(ctx, W, H, 'Reconnect source media');ctx.restore();return; }
  const treatment = (LOOKS[clip.look || project.look] || LOOKS.original).filter;
  const correction = [appearance.brightness !== 1 && `brightness(${appearance.brightness})`, appearance.contrast !== 1 && `contrast(${appearance.contrast})`, appearance.saturation !== 1 && `saturate(${appearance.saturation})`];
  ctx.filter = [ctx.filter, treatment, ...correction].filter(value => value && value !== 'none').join(' ') || 'none';
  drawFitted(ctx, source, 0, 0, W, H, clip.fit);
  if(appearance.tintOpacity){ctx.filter='none';ctx.globalAlpha*=appearance.tintOpacity;ctx.fillStyle=appearance.tintColor;ctx.fillRect(0,0,W,H);}
  ctx.restore();
}
export function drawTemplate(ctx, W, H, layer, time, image = null) {
  const preset = templateById(layer.templateId);
  if (!preset || preset.kind !== 'overlay') return;
  const local = time - layer.start;
  if (local < 0 || local >= layer.duration) return;
  const animation=layer.animation||preset.animation;
  const enter = animation==='none'?1:ease(local / Math.min(.65, layer.duration / 3)), exit = animation==='none'?1:ease((layer.duration - local) / Math.min(.45, layer.duration / 3));
  const alpha = Math.min(enter, exit) * (layer.opacity ?? 1), x = layer.x * W, y = layer.y * H, w = layer.width * W, h = layer.height * H;
  const unit = W / 1280, pad = 22 * unit, accent = layer.accent || '#b6f36e';
  const style=legacyTextStyle(preset,layer),baseStyle=legacyTextStyle(preset,{accent:layer.accent}),background=style.backgroundColor+Math.round(style.backgroundOpacity*255).toString(16).padStart(2,'0');
  const wrapped=(ctx,value,tx,ty,width,size,color,options={})=>{
    if(!preset.graphicType&&layer.typography){
      const old=options.align||'left',align=style.align===baseStyle.align?old:style.align;
      tx+=old==='center'?-width/2:old==='right'?-width:0;
      tx+=align==='center'?width/2:align==='right'?width:0;
      options={...options,align,lineHeight:style.lineHeight,...(style.fontFamily!==baseStyle.fontFamily?{family:style.fontFamily}:{}),...(style.fontWeight!==baseStyle.fontWeight?{weight:style.fontWeight}:{})};size*=style.fontSize/54;
    }
    return wrappedText(ctx,value,tx,ty,width,size,color,options);
  };
  ctx.save(); ctx.globalAlpha *= alpha;
  if(layer.rotation){ctx.translate(x+w/2,y+h/2);ctx.rotate(layer.rotation*Math.PI/180);ctx.translate(-x-w/2,-y-h/2);}
  if (animation === 'slide') ctx.translate((1 - enter) * -W * .05, 0);
  if (animation === 'zoom' || animation === 'bounce') {
    const bounce = animation === 'bounce' ? Math.sin(enter * Math.PI) * .06 : 0, scale = .87 + enter * .13 + bounce;
    ctx.translate(x + w / 2, y + h / 2); ctx.scale(scale, scale); ctx.translate(-x - w / 2, -y - h / 2);
  }
  if (animation === 'wipe') { ctx.beginPath(); ctx.rect(x - pad, y - pad, (w + pad * 2) * enter, h + pad * 2); ctx.clip(); }
  if (preset.graphicType) {
    try { drawAdvancedGraphic(ctx, W, H, layer, preset, time); } finally { ctx.restore(); }
    return;
  }
  const shadow = () => { ctx.shadowColor = '#0007'; ctx.shadowBlur = 22 * unit; ctx.shadowOffsetY = 8 * unit; };
  const titleSize = Math.min(68 * unit, w * .11), bodySize = 21 * unit;
  switch (preset.design) {
    case 'title': {
      ctx.fillStyle = background; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = accent; ctx.fillRect(x + w / 2 - 30 * unit, y, 60 * unit, 3 * unit);
      const height = wrapped(ctx, layer.text, x + w / 2, y + 26 * unit, w, titleSize, style.textColor, { align: 'center', weight: 700, serif: true, maxLines: 2 });
      wrapped(ctx, layer.subtitle, x + w / 2, y + height + 45 * unit, w, 17 * unit, style.subtitleColor, { align: 'center', weight: 500, maxLines: 2 });
      break;
    }
    case 'headline':
      panel(ctx, x, y, w, h, background, 3 * unit); panel(ctx, x, y, Math.min(w * .4, 260 * unit), 32 * unit, accent, 0);
      wrapped(ctx, layer.subtitle, x + pad, y + 7 * unit, w * .75, 16 * unit, style.subtitleColor, { maxLines: 1 });
      wrapped(ctx, layer.text, x + pad, y + 47 * unit, w - pad * 2, Math.min(38 * unit, h * .3), style.textColor, { maxLines: 2 }); break;
    case 'lower':
      shadow(); panel(ctx, x, y, w, h, background, 6 * unit); ctx.shadowColor = 'transparent';
      ctx.fillStyle = accent; ctx.fillRect(x, y, 5 * unit, h);
      wrapped(ctx, layer.text, x + pad, y + h * .16, w - pad * 2, Math.min(31 * unit, h * .29), style.textColor, { maxLines: 1 });
      wrapped(ctx, layer.subtitle, x + pad, y + h * .62, w - pad * 2, 15 * unit, style.subtitleColor, { maxLines: 1 }); break;
    case 'photo': case 'portrait': case 'newspaper': case 'pip': case 'panel': case 'logo': {
      const paper = preset.design === 'portrait' || preset.design === 'newspaper', logo = preset.design === 'logo', simple = ['pip', 'panel'].includes(preset.design);
      if (preset.design === 'newspaper') { ctx.translate(x + w / 2, y + h / 2); ctx.rotate(-.035); ctx.translate(-x - w / 2, -y - h / 2); }
      shadow(); panel(ctx, x, y, w, h, background, 8 * unit); ctx.shadowColor = 'transparent';
      const margin = simple ? 5 * unit : pad * .6, imageHeight = simple ? h - margin * 2 : h * .65;
      if (image) {
        ctx.save(); if (paper) ctx.filter = 'sepia(.5)';
        drawFitted(ctx, image, x + margin, y + margin, w - margin * 2, imageHeight - margin, layer.mediaFit||(logo ? 'contain' : 'cover')); ctx.restore();
      } else {
        panel(ctx, x + margin, y + margin, w - margin * 2, imageHeight - margin, paper ? '#c5b895' : '#34473a', 4 * unit);
        wrapped(ctx, 'YOUR IMAGE', x + w / 2, y + imageHeight * .45, w * .8, 18 * unit, paper ? '#61563e' : '#b6cfbd', { align: 'center' });
      }
      if (!simple) {
        const used = wrapped(ctx, layer.text, x + pad, y + h * .69, w - pad * 2, Math.min(27 * unit, w * .08), style.textColor, { serif: paper, maxLines: 2 });
        wrapped(ctx, layer.subtitle, x + pad, y + h * .71 + used, w - pad * 2, 16 * unit, style.subtitleColor, { maxLines: 2 });
      }
      break;
    }
    case 'fact':
      shadow(); panel(ctx, x, y, w, h, background); ctx.shadowColor = 'transparent'; ctx.fillStyle = accent; ctx.fillRect(x, y, 5 * unit, h);
      wrapped(ctx, layer.text, x + pad, y + pad, w - pad * 2, 32 * unit, style.textColor, { maxLines: 2 });
      wrapped(ctx, layer.subtitle, x + pad, y + h * .48, w - pad * 2, bodySize, style.subtitleColor, { weight: 400, maxLines: 3 }); break;
    case 'stat':
      panel(ctx, x, y, w, h, background); wrapped(ctx, layer.text, x + w / 2, y + h * .12, w * .9, 85 * unit, layer.typography?style.textColor:accent, { align: 'center', maxLines: 1 });
      wrapped(ctx, layer.subtitle, x + w / 2, y + h * .7, w * .9, 19 * unit, style.subtitleColor, { align: 'center', maxLines: 2 }); break;
    case 'quote':
      panel(ctx, x, y, w, h, background); wrapped(ctx, '“', x + pad, y, w, 90 * unit, accent, { serif: true, maxLines: 1 });
      wrapped(ctx, layer.text, x + pad * 2, y + h * .2, w - pad * 4, 36 * unit, style.textColor, { serif: true, maxLines: 3 });
      wrapped(ctx, layer.subtitle, x + w / 2, y + h * .78, w * .8, 17 * unit, style.subtitleColor, { align: 'center', maxLines: 1 }); break;
    case 'subtitle': case 'caption':
      panel(ctx, x, y, w, h, background, 8 * unit);
      wrapped(ctx, layer.text, x + w / 2, y + h * .23, w * .93, Math.min(34 * unit, h * .38), style.textColor, { align: 'center', maxLines: 2 }); break;
    case 'credits': {
      ctx.fillStyle = background; ctx.fillRect(0, 0, W, H); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      const top = y + h - (local / layer.duration) * (h + 280 * unit);
      const used = wrapped(ctx, layer.text, x + w / 2, top, w, 36 * unit, layer.typography?style.textColor:accent, { align: 'center', maxLines: 2 });
      wrapped(ctx, layer.subtitle, x + w / 2, top + used + pad * 2, w, 25 * unit, style.subtitleColor, { align: 'center', weight: 400, maxLines: 16 }); break;
    }
  }
  ctx.restore();
}
function drawEffect(ctx, W, H, layer, time) {
  const preset = templateById(layer.templateId), local = time - layer.start;
  if (preset?.kind !== 'effect' || local < 0 || local >= layer.duration) return;
  const intensity = Math.min(1, local * 4, (layer.duration - local) * 4) * (layer.opacity??1);
  if(intensity<=0)return;
  ctx.save(); ctx.globalAlpha = intensity;
  applyVisualTransform(ctx,W,H,layer,true);
  const color=layer.effectColor;
  if (preset.design === 'grain') {
    let seed = Math.floor(time * 24) + 42;
    for (let i = 0; i < 1600; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; const x = seed % W; seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; ctx.fillStyle = color?color+(i%2?'22':'33'):i % 2 ? '#fff2' : '#0003'; ctx.fillRect(x, seed % H, 2, 2); }
  }
  if (preset.design === 'vignette' || preset.design === 'spotlight') {
    const gradient = ctx.createRadialGradient(W * .5, H * .45, W * .13, W * .5, H * .45, W * .63);
    gradient.addColorStop(0, 'transparent'); gradient.addColorStop(1, (color||'#000000')+(preset.design === 'spotlight' ? 'ee' : 'bb')); ctx.fillStyle = gradient; ctx.fillRect(0, 0, W, H);
  }
  if (preset.design === 'leak') {
    const gradient = ctx.createLinearGradient(0, 0, W * .6, H); gradient.addColorStop(0, (color||'#f79656')+'66'); gradient.addColorStop(.6, (color||'#c55226')+'22'); gradient.addColorStop(1, 'transparent'); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = gradient; ctx.fillRect(0, 0, W, H);
  }
  if (preset.design === 'bars') { ctx.fillStyle = color||'#000'; ctx.fillRect(0, 0, W, H * .09); ctx.fillRect(0, H * .91, W, H * .09); }
  if (preset.design === 'flash') { ctx.globalAlpha *= Math.max(0, 1 - local * 2); ctx.fillStyle = color||'#fff'; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}
export async function renderVideoFrame(ctx, W, H, project, time, media, { allowMissing = false, previewPlayback = false } = {}) {
  const ranges = clipRanges(project), index = ranges.findIndex(c => time >= c.start && time < c.end), clip = ranges[index];
  const active = project.layers.filter(layer => time >= layer.start && time < layer.start + layer.duration);
  const usages = new Map();
  for (const id of [clip?.mediaId, ...(index > 0 && time - clip.start < clip.transitionDuration && clip.transition !== 'cut' ? [ranges[index - 1].mediaId] : []), ...active.filter(layer => templateById(layer.templateId)?.media).map(layer => layer.mediaId)].filter(Boolean)) usages.set(id, (usages.get(id) || 0) + 1);
  const playbackIds = new Set();
  if (previewPlayback) for (const [id, count] of usages) if (count === 1) playbackIds.add(id);
  media.retainVisualPlayback?.(playbackIds);
  const visual = async (id, seconds, speed = 1, moving = true) => {
    const entry = media.get(id);
    if (!entry) { if (allowMissing) return null; throw Error('A source file is missing. Upload the original files to reconnect them before exporting.'); }
    const source = await media.visual(id, seconds, { playback: moving && playbackIds.has(id), speed });
    // The same video can be a background, transition source and overlay at different times.
    if (usages.get(id) > 1 && entry.meta?.type !== 'image' && source) {
      const copy = document.createElement('canvas'); copy.width = source.videoWidth || source.width; copy.height = source.videoHeight || source.height;
      copy.getContext('2d').drawImage(source, 0, 0); return copy;
    }
    return source;
  };
  const source = clip ? await visual(clip.mediaId, clip.sourceIn + (time - clip.start) * clip.speed, clip.speed) : null;
  const overlaySources = new Map();
  for (const layer of active) if (layer.mediaId && templateById(layer.templateId)?.media) overlaySources.set(layer.id, await visual(layer.mediaId, layer.sourceIn + time - layer.start));
  ctx.save(); ctx.clearRect(0, 0, W, H); ctx.fillStyle = project.background; ctx.fillRect(0, 0, W, H);
  const shake = active.find(layer => templateById(layer.templateId)?.design === 'shake');
  const blur = active.find(layer => templateById(layer.templateId)?.design === 'blur');
  if (shake) { const strength=shake.opacity??1;ctx.translate(Math.sin(time * 47) * W * .004*strength, Math.sin(time * 61) * H * .006*strength); ctx.translate(W / 2, H / 2); ctx.scale(1+.025*strength, 1+.025*strength); ctx.translate(-W / 2, -H / 2); }
  if (blur) ctx.filter = `blur(${5 * W / 1280*(blur.opacity??1)}px)`;
  if (clip) {
    const local = time - clip.start, transitionDuration = Math.min(clip.transitionDuration, clip.duration / 2), transition = index > 0 && local < transitionDuration ? clip.transition : 'cut', progress = clamp(local / transitionDuration, 0, 1);
    if (transition !== 'cut') {
      const previous = ranges[index - 1];
      const previousSource = await visual(previous.mediaId, previous.sourceIn + Math.max(0, previous.duration - .04) * previous.speed, previous.speed, false);
      drawBackground(ctx, project, previous, previousSource, W, H);
      ctx.save();
      if (transition === 'dissolve' || transition === 'zoom') ctx.globalAlpha = ease(progress);
      if (transition === 'wipe') { ctx.beginPath(); ctx.rect(0, 0, W * ease(progress), H); ctx.clip(); }
      if (transition === 'slide') ctx.translate(W * (1 - ease(progress)), 0);
      if (transition === 'zoom') { const scale = 1.15 - .15 * ease(progress); ctx.translate(W / 2, H / 2); ctx.scale(scale, scale); ctx.translate(-W / 2, -H / 2); }
      if (transition === 'fade') { ctx.globalAlpha = progress < .5 ? 0 : (progress - .5) * 2; }
      drawBackground(ctx, project, clip, source, W, H); ctx.restore();
      if (transition === 'fade') { ctx.fillStyle = `rgba(0,0,0,${1 - Math.abs(progress * 2 - 1)})`; ctx.fillRect(0, 0, W, H); }
      if (transition === 'flash') { ctx.fillStyle = `rgba(255,255,255,${1 - progress})`; ctx.fillRect(0, 0, W, H); }
    } else drawBackground(ctx, project, clip, source, W, H);
  }
  ctx.restore();
  for (const layer of active) { drawEffect(ctx, W, H, layer, time); drawTemplate(ctx, W, H, layer, time, overlaySources.get(layer.id)); }
}
