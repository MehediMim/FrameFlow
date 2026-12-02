import { clipRanges, durationOf } from './video-project.mjs';
import { templateById } from './video-templates.mjs';

export async function audioItems(project, media) {
  const items = [...clipRanges(project), ...project.layers.filter(l => l.templateId === 'audio')];
  // Layout videos are muted by design; their source audio can be added as an audio track.
  const result = [];
  for (const item of items) {
    if (!item.volume || !item.mediaId) continue;
    const buffer = await media.audio(item.mediaId);
    if (buffer) result.push({ ...item, buffer });
  }
  return result;
}
function levelAt(item, localTime, narration) {
  const fadeIn = Math.min(item.duration / 2, item.fadeIn || .015), fadeOut = Math.min(item.duration / 2, item.fadeOut || .015);
  let gain = item.volume * Math.min(1, Math.max(0, localTime) / fadeIn, Math.max(0, item.duration - localTime) / fadeOut);
  const time = item.start + localTime;
  if (item.role === 'music' && item.duck && narration.some(voice => time >= voice.start - .1 && time <= voice.start + voice.duration + .1)) gain *= .25;
  return gain;
}
export function scheduleAudio(context, items, seek = 0, origin = 0) {
  const sources = [], narration = items.filter(item => item.role === 'narration');
  for (const item of items) {
    const skip = Math.max(0, seek - item.start), speed = item.speed || 1, offset = (item.sourceIn || 0) + skip * speed;
    const length = Math.min(item.duration - skip, (item.buffer.duration - offset) / speed);
    if (length <= 0) continue;
    const source = context.createBufferSource(), gain = context.createGain(), start = origin + Math.max(0, item.start - seek);
    source.buffer = item.buffer; source.playbackRate.value = speed; source.connect(gain); gain.connect(context.destination);
    gain.gain.setValueAtTime(levelAt(item, skip, narration), start);
    // Sample the envelope, including narration ducking, for identical preview/export mixing.
    for (let local = .05; local < length; local += .05) gain.gain.linearRampToValueAtTime(levelAt(item, skip + local, narration), start + local);
    gain.gain.linearRampToValueAtTime(0, start + length);
    source.start(start, offset); source.stop(start + length);
    sources.push(source);
  }
  return sources;
}
export async function mixVideoAudio(project, media, items) {
  items ||= await audioItems(project, media);
  if (!items.length) return null;
  const duration = durationOf(project), context = new OfflineAudioContext(2, Math.ceil(duration * 48000), 48000);
  scheduleAudio(context, items);
  return context.startRendering();
}
export function applyAudioTemplate(item, templateId) {
  if (templateById(templateId)?.kind !== 'audio') throw Error('Choose an audio treatment.');
  if (templateId === 'audio-soft') Object.assign(item, { fadeIn: 1, fadeOut: 1 });
  if (templateId === 'audio-voice') Object.assign(item, { role: 'narration', volume: 1, fadeIn: .08, fadeOut: .12 });
  if (templateId === 'audio-music') Object.assign(item, { role: 'music', volume: .25, fadeIn: 1, fadeOut: 1.5, duck: true });
  if (templateId === 'audio-sting') Object.assign(item, { role: 'effect', volume: .7, fadeIn: .03, fadeOut: .2 });
}
