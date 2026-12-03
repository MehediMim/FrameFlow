import { normalizeGraphic, normalizeTypography } from './video-graphics-data.mjs';
import { clipAppearanceOf, visualTransformOf, validColor } from './video-appearance.mjs';
export const VIDEO_PROJECT_VERSION = 1;
export const clamp = (n, a, b) => Math.max(a, Math.min(b, Number(n) || 0));
const number = (value, fallback, min = 0, max = 1e7) => Number.isFinite(Number(value)) ? Math.max(min, Math.min(max, Number(value))) : fallback;
const text = (value, fallback = '', max = 2000) => typeof value === 'string' ? value.slice(0, max) : fallback;
export const uid = () => globalThis.crypto.randomUUID();
export const LOOKS = {
  original: { name: 'Original', filter: 'none' },
  documentary: { name: 'Warm documentary', filter: 'sepia(.18) saturate(.85) contrast(1.08)' },
  historical: { name: 'Historical film', filter: 'sepia(.75) saturate(.55) contrast(1.12)' },
  dramatic: { name: 'Dramatic contrast', filter: 'saturate(.72) contrast(1.28) brightness(.9)' },
  monochrome: { name: 'Black & white', filter: 'grayscale(1) contrast(1.15)' },
  vivid: { name: 'Vivid travel', filter: 'saturate(1.45) contrast(1.06)' },
  cool: { name: 'Cool evening', filter: 'saturate(.7) hue-rotate(12deg) brightness(.92)' },
};
export const TRANSITIONS = ['cut', 'dissolve', 'fade', 'slide', 'wipe', 'zoom', 'flash'];
export function newVideoProject() {
  return { kind: 'frameflow-video', version: VIDEO_PROJECT_VERSION, name: 'Untitled film', width: 1280, height: 720, fps: 30,
    background: '#101816', look: 'original', accent: '#b6f36e', theme: 'documentary', clips: [], layers: [], media: [] };
}
export function clipRanges(project) {
  let start = 0;
  return project.clips.map(clip => { const range = { ...clip, start, end: start + clip.duration }; start = range.end; return range; });
}
export function durationOf(project) {
  return Math.max(project.clips.length || project.layers.length ? .04 : 1, ...clipRanges(project).map(c => c.end), ...project.layers.map(l => l.start + l.duration));
}
export function clipAt(project, time) {
  const ranges = clipRanges(project);
  return ranges.find(c => time >= c.start && time < c.end) || (time === ranges.at(-1)?.end ? ranges.at(-1) : null);
}
export function makeClip(media) {
  return { id: uid(), mediaId: media.id, name: media.name, sourceIn: 0, duration: media.type === 'image' ? 8 : media.duration,
    speed: 1, volume: 1, fadeIn: 0, fadeOut: 0, transition: 'dissolve', transitionDuration: .65, fit: 'contain', look: null, ...clipAppearanceOf() };
}
export function validateVideoProject(raw) {
  if (!raw || raw.kind !== 'frameflow-video' || raw.version !== VIDEO_PROJECT_VERSION) throw Error('Choose a FrameFlow Video Studio project (.framevideo.json).');
  if (!Array.isArray(raw.media) || !Array.isArray(raw.clips) || !Array.isArray(raw.layers)) throw Error('This video project is missing its media or timeline.');
  if (raw.media.length > 2000 || raw.clips.length + raw.layers.length > 5000) throw Error('This project contains too many items.');
  const project = newVideoProject(), mediaIds = new Set(), itemIds = new Set();
  Object.assign(project, { name: text(raw.name, 'Untitled film', 100), width: Math.round(number(raw.width, 1280, 160, 4096)), height: Math.round(number(raw.height, 720, 90, 4096)), fps: Math.round(number(raw.fps, 30, 1, 60)),
    background: /^#[0-9a-f]{6}$/i.test(raw.background) ? raw.background : project.background,
    accent: /^#[0-9a-f]{6}$/i.test(raw.accent) ? raw.accent : project.accent,
    look: LOOKS[raw.look] ? raw.look : 'original', theme: ['documentary', 'travel', 'news'].includes(raw.theme) ? raw.theme : 'documentary' });
  project.media = raw.media.map(m => {
    if (!m || typeof m.id !== 'string' || mediaIds.has(m.id) || !['video', 'image', 'audio', 'map'].includes(m.type)) throw Error('Invalid or duplicate source media.');
    mediaIds.add(m.id);
    return { id: m.id, name: text(m.name, 'Untitled media', 200), type: m.type, duration: number(m.duration, 8, .04), width: number(m.width, 0), height: number(m.height, 0), size: number(m.size, 0, 0, 1e13), lastModified: number(m.lastModified, 0, 0, 1e15) };
  });
  const item = value => {
    if (!value || typeof value.id !== 'string' || itemIds.has(value.id)) throw Error('Invalid or duplicate timeline item.');
    itemIds.add(value.id);
    if (value.mediaId && !mediaIds.has(value.mediaId)) throw Error('A timeline item refers to unknown media.');
    return { id: value.id, mediaId: value.mediaId || null, name: text(value.name, 'Untitled', 200), duration: number(value.duration, 4, .04), volume: number(value.volume, 1, 0, 2), fadeIn: number(value.fadeIn, 0), fadeOut: number(value.fadeOut, 0) };
  };
  project.clips = raw.clips.map(c => {
    const base = item(c), media = project.media.find(m => m.id === base.mediaId);
    if (!media || media.type === 'audio') throw Error('The background track needs an image, video, or map project.');
    const speed = number(c.speed, 1, .25, 4), sourceIn = number(c.sourceIn, 0, 0, Math.max(0, media.duration - .04));
    return { ...base, ...clipAppearanceOf(c), sourceIn, speed, duration: media.type === 'image' ? base.duration : Math.min(base.duration, Math.max(.04, (media.duration - sourceIn) / speed)),
      fit: c.fit === 'cover' ? 'cover' : 'contain', look: LOOKS[c.look] ? c.look : null,
      transition: TRANSITIONS.includes(c.transition) ? c.transition : 'cut', transitionDuration: number(c.transitionDuration, .65, .05, 3) };
  });
  project.layers = raw.layers.map(l => ({ ...item(l), templateId: text(l.templateId, '', 100), start: number(l.start, 0), text: text(l.text, 'Your title', 500), subtitle: text(l.subtitle),
    ...visualTransformOf({...l,x:l.x??.06,y:l.y??.72,width:l.width??.55,height:l.height??.2},l.templateId?.startsWith('effect-')),transformVersion:1,
    opacity: number(l.opacity, 1, 0, 1), accent: /^#[0-9a-f]{6}$/i.test(l.accent) ? l.accent : project.accent,
    role: ['music', 'narration', 'effect'].includes(l.role) ? l.role : 'music', sourceIn: number(l.sourceIn, 0), duck: !!l.duck,
    ...(validColor(l.effectColor)?{effectColor:l.effectColor}:{}),
    ...(['none','fade','slide','zoom','bounce','wipe','credits'].includes(l.animation)?{animation:l.animation}:{}),
    ...(['contain','cover'].includes(l.mediaFit)?{mediaFit:l.mediaFit}:{}),
    ...(l.graphic!==undefined?{graphic:normalizeGraphic(l.graphic)}:{}),...(l.typography!==undefined?{typography:normalizeTypography(l.typography)}:{}),
  }));
  return project;
}
export function splitClip(project, id, time) {
  const range = clipRanges(project).find(c => c.id === id);
  if (!range || time <= range.start + .04 || time >= range.end - .04) throw Error('Move the playhead inside the selected clip to split it.');
  const index = project.clips.findIndex(c => c.id === id), original = project.clips[index], leftDuration = time - range.start;
  const right = { ...original, id: uid(), sourceIn: original.sourceIn + leftDuration * original.speed, duration: original.duration - leftDuration, transition: 'cut' };
  original.duration = leftDuration;
  project.clips.splice(index + 1, 0, right);
  // Layers stay at their existing film times when a source clip is split.
  return right;
}
export function formatTime(seconds) {
  const value = Math.max(0, seconds);
  return `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}.${String(Math.floor((value % 1) * 10))}`;
}
