import { clipRanges, LOOKS, clamp } from './video-project.mjs';
import { templateById } from './video-templates.mjs';
import { drawAdvancedGraphic } from './video-graphics.mjs';

const ease = value => 1 - (1 - clamp(value, 0, 1)) ** 3;
function panel(ctx, x, y, width, height, color, radius = 12) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, width, height, radius); ctx.fill();
}
function wrapped(ctx, value, x, y, width, size, color, { align = 'left', weight = 600, serif = false, maxLines = 5 } = {}) {
  ctx.font = `${weight} ${size}px ${serif ? 'Georgia' : 'Arial'}, sans-serif`; ctx.fillStyle = color; ctx.textBaseline = 'top'; ctx.textAlign = align;
  let line = '', lines = [];
  for (const paragraph of String(value || '').split('\n')) {
    for (const word of paragraph.split(/\s+/)) {
      if (line && ctx.measureText(line + ' ' + word).width > width) { lines.push(line); line = word; }
      else line += (line ? ' ' : '') + word;
    }
    lines.push(line); line = '';
  }
  lines = lines.slice(0, maxLines);
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * size * 1.28, width));
  return lines.length * size * 1.28;
}
export function drawFitted(ctx, source, x, y, width, height, fit = 'cover') {
  const sw = source.videoWidth || source.naturalWidth || source.width, sh = source.videoHeight || source.naturalHeight || source.height;
  if (!sw || !sh) return;
  const scale = (fit === 'contain' ? Math.min : Math.max)(width / sw, height / sh), dw = sw * scale, dh = sh * scale;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, width, height); ctx.clip(); ctx.drawImage(source, x + (width - dw) / 2, y + (height - dh) / 2, dw, dh); ctx.restore();
}
function missing(ctx, W, H, label) {
  panel(ctx, 0, 0, W, H, '#19251f', 0);
  wrapped(ctx, label, W / 2, H * .46, W * .8, W * .028, '#a8b7ab', { align: 'center' });
}
function drawBackground(ctx, project, clip, source, W, H) {
  ctx.fillStyle = project.background; ctx.fillRect(0, 0, W, H);
  if (!source) { missing(ctx, W, H, 'Reconnect source media'); return; }
  ctx.save();
  const treatment = (LOOKS[clip.look || project.look] || LOOKS.original).filter;
  ctx.filter = [ctx.filter, treatment].filter(value => value && value !== 'none').join(' ') || 'none';
  drawFitted(ctx, source, 0, 0, W, H, clip.fit); ctx.restore();
}
export function drawTemplate(ctx, W, H, layer, time, image = null) {
  const preset = templateById(layer.templateId);
  if (!preset || preset.kind !== 'overlay') return;
  const local = time - layer.start;
  if (local < 0 || local >= layer.duration) return;
  const enter = ease(local / Math.min(.65, layer.duration / 3)), exit = ease((layer.duration - local) / Math.min(.45, layer.duration / 3));
  const alpha = Math.min(enter, exit) * (layer.opacity ?? 1), x = layer.x * W, y = layer.y * H, w = layer.width * W, h = layer.height * H;
  const unit = W / 1280, pad = 22 * unit, accent = layer.accent || '#b6f36e';
  ctx.save(); ctx.globalAlpha *= alpha;
  if (preset.animation === 'slide') ctx.translate((1 - enter) * -W * .05, 0);
  if (preset.animation === 'zoom' || preset.animation === 'bounce') {
    const bounce = preset.animation === 'bounce' ? Math.sin(enter * Math.PI) * .06 : 0, scale = .87 + enter * .13 + bounce;
    ctx.translate(x + w / 2, y + h / 2); ctx.scale(scale, scale); ctx.translate(-x - w / 2, -y - h / 2);
  }
  if (preset.animation === 'wipe') { ctx.beginPath(); ctx.rect(x - pad, y - pad, (w + pad * 2) * enter, h + pad * 2); ctx.clip(); }
  if (preset.graphicType) {
    try { drawAdvancedGraphic(ctx, W, H, layer, preset, time); } finally { ctx.restore(); }
    return;
  }
  const shadow = () => { ctx.shadowColor = '#0007'; ctx.shadowBlur = 22 * unit; ctx.shadowOffsetY = 8 * unit; };
  const titleSize = Math.min(68 * unit, w * .11), bodySize = 21 * unit;
  switch (preset.design) {
    case 'title': {
      ctx.fillStyle = '#07100c66'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = accent; ctx.fillRect(x + w / 2 - 30 * unit, y, 60 * unit, 3 * unit);
      const height = wrapped(ctx, layer.text, x + w / 2, y + 26 * unit, w, titleSize, '#fff', { align: 'center', weight: 700, serif: true, maxLines: 2 });
      wrapped(ctx, layer.subtitle, x + w / 2, y + height + 45 * unit, w, 17 * unit, accent, { align: 'center', weight: 500, maxLines: 2 });
      break;
    }
    case 'headline':
      panel(ctx, x, y, w, h, '#101816ef', 3 * unit); panel(ctx, x, y, Math.min(w * .4, 260 * unit), 32 * unit, accent, 0);
      wrapped(ctx, layer.subtitle, x + pad, y + 7 * unit, w * .75, 16 * unit, '#16201a', { maxLines: 1 });
      wrapped(ctx, layer.text, x + pad, y + 47 * unit, w - pad * 2, Math.min(38 * unit, h * .3), '#fff', { maxLines: 2 }); break;
    case 'lower':
      shadow(); panel(ctx, x, y, w, h, '#101816ee', 6 * unit); ctx.shadowColor = 'transparent';
      ctx.fillStyle = accent; ctx.fillRect(x, y, 5 * unit, h);
      wrapped(ctx, layer.text, x + pad, y + h * .16, w - pad * 2, Math.min(31 * unit, h * .29), '#fff', { maxLines: 1 });
      wrapped(ctx, layer.subtitle, x + pad, y + h * .62, w - pad * 2, 15 * unit, accent, { maxLines: 1 }); break;
    case 'photo': case 'portrait': case 'newspaper': case 'pip': case 'panel': case 'logo': {
      const paper = preset.design === 'portrait' || preset.design === 'newspaper', logo = preset.design === 'logo', simple = ['pip', 'panel'].includes(preset.design);
      if (preset.design === 'newspaper') { ctx.translate(x + w / 2, y + h / 2); ctx.rotate(-.035); ctx.translate(-x - w / 2, -y - h / 2); }
      shadow(); panel(ctx, x, y, w, h, paper ? '#f0e5cd' : '#19241ff5', 8 * unit); ctx.shadowColor = 'transparent';
      const margin = simple ? 5 * unit : pad * .6, imageHeight = simple ? h - margin * 2 : h * .65;
      if (image) {
        ctx.save(); if (paper) ctx.filter = 'sepia(.5)';
        drawFitted(ctx, image, x + margin, y + margin, w - margin * 2, imageHeight - margin, logo ? 'contain' : 'cover'); ctx.restore();
      } else {
        panel(ctx, x + margin, y + margin, w - margin * 2, imageHeight - margin, paper ? '#c5b895' : '#34473a', 4 * unit);
        wrapped(ctx, 'YOUR IMAGE', x + w / 2, y + imageHeight * .45, w * .8, 18 * unit, paper ? '#61563e' : '#b6cfbd', { align: 'center' });
      }
      if (!simple) {
        const used = wrapped(ctx, layer.text, x + pad, y + h * .69, w - pad * 2, Math.min(27 * unit, w * .08), paper ? '#2e3026' : '#fff', { serif: paper, maxLines: 2 });
        wrapped(ctx, layer.subtitle, x + pad, y + h * .71 + used, w - pad * 2, 16 * unit, paper ? '#625e4b' : '#a5b8a9', { maxLines: 2 });
      }
      break;
    }
    case 'fact':
      shadow(); panel(ctx, x, y, w, h, '#14221cf2'); ctx.shadowColor = 'transparent'; ctx.fillStyle = accent; ctx.fillRect(x, y, 5 * unit, h);
      wrapped(ctx, layer.text, x + pad, y + pad, w - pad * 2, 32 * unit, '#fff', { maxLines: 2 });
      wrapped(ctx, layer.subtitle, x + pad, y + h * .48, w - pad * 2, bodySize, '#c6d0c8', { weight: 400, maxLines: 3 }); break;
    case 'stat':
      panel(ctx, x, y, w, h, '#102017dc'); wrapped(ctx, layer.text, x + w / 2, y + h * .12, w * .9, 85 * unit, accent, { align: 'center', maxLines: 1 });
      wrapped(ctx, layer.subtitle, x + w / 2, y + h * .7, w * .9, 19 * unit, '#fff', { align: 'center', maxLines: 2 }); break;
    case 'quote':
      panel(ctx, x, y, w, h, '#102017e8'); wrapped(ctx, '“', x + pad, y, w, 90 * unit, accent, { serif: true, maxLines: 1 });
      wrapped(ctx, layer.text, x + pad * 2, y + h * .2, w - pad * 4, 36 * unit, '#fff', { serif: true, maxLines: 3 });
      wrapped(ctx, layer.subtitle, x + w / 2, y + h * .78, w * .8, 17 * unit, accent, { align: 'center', maxLines: 1 }); break;
    case 'subtitle': case 'caption':
      panel(ctx, x, y, w, h, preset.design === 'caption' ? accent : '#07100de8', 8 * unit);
      wrapped(ctx, layer.text, x + w / 2, y + h * .23, w * .93, Math.min(34 * unit, h * .38), preset.design === 'caption' ? '#142016' : '#fff', { align: 'center', maxLines: 2 }); break;
    case 'credits': {
      ctx.fillStyle = '#07100cd9'; ctx.fillRect(0, 0, W, H); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      const top = y + h - (local / layer.duration) * (h + 280 * unit);
      const used = wrapped(ctx, layer.text, x + w / 2, top, w, 36 * unit, accent, { align: 'center', maxLines: 2 });
      wrapped(ctx, layer.subtitle, x + w / 2, top + used + pad * 2, w, 25 * unit, '#fff', { align: 'center', weight: 400, maxLines: 16 }); break;
    }
  }
  ctx.restore();
}
function drawEffect(ctx, W, H, layer, time) {
  const preset = templateById(layer.templateId), local = time - layer.start;
  if (preset?.kind !== 'effect' || local < 0 || local >= layer.duration) return;
  const intensity = Math.min(1, local * 4, (layer.duration - local) * 4) * layer.opacity;
  ctx.save(); ctx.globalAlpha = intensity;
  if (preset.design === 'grain') {
    let seed = Math.floor(time * 24) + 42;
    for (let i = 0; i < 1600; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; const x = seed % W; seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; ctx.fillStyle = i % 2 ? '#fff2' : '#0003'; ctx.fillRect(x, seed % H, 2, 2); }
  }
  if (preset.design === 'vignette' || preset.design === 'spotlight') {
    const gradient = ctx.createRadialGradient(W * .5, H * .45, W * .13, W * .5, H * .45, W * .63);
    gradient.addColorStop(0, 'transparent'); gradient.addColorStop(1, preset.design === 'spotlight' ? '#000e' : '#000b'); ctx.fillStyle = gradient; ctx.fillRect(0, 0, W, H);
  }
  if (preset.design === 'leak') {
    const gradient = ctx.createLinearGradient(0, 0, W * .6, H); gradient.addColorStop(0, '#f7965666'); gradient.addColorStop(.6, '#c5522622'); gradient.addColorStop(1, 'transparent'); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = gradient; ctx.fillRect(0, 0, W, H);
  }
  if (preset.design === 'bars') { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H * .09); ctx.fillRect(0, H * .91, W, H * .09); }
  if (preset.design === 'flash') { ctx.globalAlpha *= Math.max(0, 1 - local * 2); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}
export async function renderVideoFrame(ctx, W, H, project, time, media, { allowMissing = false } = {}) {
  const ranges = clipRanges(project), index = ranges.findIndex(c => time >= c.start && time < c.end), clip = ranges[index];
  const active = project.layers.filter(layer => time >= layer.start && time < layer.start + layer.duration);
  const usages = new Map();
  for (const id of [clip?.mediaId, ...(index > 0 && time - clip.start < clip.transitionDuration && clip.transition !== 'cut' ? [ranges[index - 1].mediaId] : []), ...active.filter(layer => templateById(layer.templateId)?.media).map(layer => layer.mediaId)].filter(Boolean)) usages.set(id, (usages.get(id) || 0) + 1);
  const visual = async (id, seconds) => {
    const entry = media.get(id);
    if (!entry) { if (allowMissing) return null; throw Error('A source file is missing. Upload the original files to reconnect them before exporting.'); }
    const source = await media.visual(id, seconds);
    // The same video can be a background, transition source and overlay at different times.
    if (usages.get(id) > 1 && entry.meta?.type !== 'image' && source) {
      const copy = document.createElement('canvas'); copy.width = source.videoWidth || source.width; copy.height = source.videoHeight || source.height;
      copy.getContext('2d').drawImage(source, 0, 0); return copy;
    }
    return source;
  };
  const source = clip ? await visual(clip.mediaId, clip.sourceIn + (time - clip.start) * clip.speed) : null;
  const overlaySources = new Map();
  for (const layer of active) if (layer.mediaId && templateById(layer.templateId)?.media) overlaySources.set(layer.id, await visual(layer.mediaId, layer.sourceIn + time - layer.start));
  ctx.save(); ctx.clearRect(0, 0, W, H); ctx.fillStyle = project.background; ctx.fillRect(0, 0, W, H);
  const shake = active.find(layer => templateById(layer.templateId)?.design === 'shake');
  const blur = active.find(layer => templateById(layer.templateId)?.design === 'blur');
  if (shake) { ctx.translate(Math.sin(time * 47) * W * .004, Math.sin(time * 61) * H * .006); ctx.translate(W / 2, H / 2); ctx.scale(1.025, 1.025); ctx.translate(-W / 2, -H / 2); }
  if (blur) ctx.filter = `blur(${5 * W / 1280}px)`;
  if (clip) {
    const local = time - clip.start, transitionDuration = Math.min(clip.transitionDuration, clip.duration / 2), transition = index > 0 && local < transitionDuration ? clip.transition : 'cut', progress = clamp(local / transitionDuration, 0, 1);
    if (transition !== 'cut') {
      const previous = ranges[index - 1];
      const previousSource = await visual(previous.mediaId, previous.sourceIn + Math.max(0, previous.duration - .04) * previous.speed);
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
