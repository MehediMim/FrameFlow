import { durationOf, uid } from './video-project.mjs';
import { GRAPHIC_TEMPLATES } from './video-graphic-templates.mjs';
import { normalizeGraphic, normalizeTypography } from './video-graphics-data.mjs';

export const CATEGORIES = [
  ['featured', 'Featured'], ['titles', 'Titles'], ['images', 'Image pop-ups'], ['cards', 'Information cards'], ['layouts', 'Video layouts'],
  ['typography','Typography'],['counters','Counters'],['documents','Paper & documents'],['tables','Tables'],['diagrams','Diagrams'],['charts','Charts & data'],
  ['transitions', 'Transitions'], ['filters', 'Filters'], ['effects', 'Effects'], ['captions', 'Captions'], ['audio', 'Audio treatments'], ['endings', 'End screens'], ['themes', 'Whole-film styles'],
];
const template = (id, name, category, description, extra = {}) => ({ id, name, category, description, kind: 'overlay', animation: 'slide', duration: 4, ...extra });
export const VIDEO_TEMPLATES = [
  ...GRAPHIC_TEMPLATES,
  template('cinema-title', 'Cinematic opening', 'titles', 'A spacious title that slowly rises into view.', { featured: true, design: 'title', animation: 'zoom', text: 'A story worth telling', subtitle: 'A FRAMEFLOW FILM', x: .1, y: .32, width: .8, height: .34 }),
  template('documentary-title', 'Documentary title', 'titles', 'Editorial type, an accent line, and a quiet reveal.', { design: 'title', text: 'The story behind the map', subtitle: 'PLACES · PEOPLE · HISTORY', x: .08, y: .34, width: .84, height: .3 }),
  template('news-headline', 'News headline', 'titles', 'A bold headline with a live-report style label.', { design: 'headline', text: 'The story as it unfolds', subtitle: 'SPECIAL REPORT', x: .05, y: .68, width: .9, height: .23 }),
  template('location-date', 'Location & date', 'titles', 'A compact location tag with a smooth entrance.', { design: 'lower', text: 'Dhaka, Bangladesh', subtitle: 'DECEMBER 2026', x: .06, y: .77, width: .52, height: .16 }),
  template('photo-card', 'Floating photo', 'images', 'Your photograph arrives in a clean, framed card.', { featured: true, design: 'photo', media: 'image', animation: 'bounce', x: .62, y: .13, width: .32, height: .62, text: 'A closer look', subtitle: 'Add a short caption' }),
  template('historical-portrait', 'Historical portrait', 'images', 'A portrait, name, and description on a parchment card.', { featured: true, design: 'portrait', media: 'image', x: .06, y: .13, width: .31, height: .69, text: 'A name in history', subtitle: 'The person behind the story' }),
  template('newspaper', 'Newspaper clipping', 'images', 'A slightly tilted clipping with an editorial caption.', { design: 'newspaper', media: 'image', animation: 'zoom', x: .55, y: .15, width: .38, height: .67, text: 'FROM THE ARCHIVE', subtitle: 'A moment that changed the story' }),
  template('flag-reveal', 'Flag reveal', 'images', 'A floating flag or logo with a caption.', { design: 'photo', media: 'image', animation: 'wipe', x: .68, y: .09, width: .25, height: .37, text: 'On the map', subtitle: '' }),
  template('fact-box', 'Documentary fact box', 'cards', 'One fact, beautifully framed beside your footage.', { featured: true, design: 'fact', text: 'A turning point', subtitle: 'Add the detail that gives this moment its meaning.', x: .06, y: .57, width: .52, height: .3 }),
  template('statistic', 'Big statistic', 'cards', 'A large number with a clear supporting label.', { design: 'stat', animation: 'zoom', text: '1,200 km', subtitle: 'ONE REMARKABLE JOURNEY', x: .1, y: .3, width: .8, height: .35 }),
  template('quotation', 'Quotation', 'cards', 'An elegant quotation with an attribution.', { design: 'quote', animation: 'fade', text: 'Every map tells a story.', subtitle: 'Add an attribution', x: .12, y: .33, width: .76, height: .34 }),
  template('picture-in-picture', 'Picture in picture', 'layouts', 'Place a second video or image over your main footage.', { featured: true, design: 'pip', media: 'visual', x: .64, y: .58, width: .31, height: .32, text: '', subtitle: '' }),
  template('side-panel', 'Side-by-side panel', 'layouts', 'A large media panel alongside the background footage.', { design: 'panel', media: 'visual', x: .51, y: .05, width: .45, height: .9, text: 'Another perspective', subtitle: '' }),
  ...[['dissolve','Soft dissolve'], ['fade','Fade through black'], ['wipe','Editorial wipe'], ['slide','Smooth slide'], ['zoom','Cinematic zoom'], ['flash','Camera flash']].map(([value, name]) => template('transition-' + value, name, 'transitions', 'Apply automatically at the start of the selected background clip.', { kind: 'transition', value, animation: value, featured: value === 'dissolve' })),
  ...[['documentary','Warm documentary'], ['historical','Historical film'], ['dramatic','Dramatic contrast'], ['monochrome','Black & white'], ['vivid','Vivid travel'], ['cool','Cool evening'], ['original','Original colors']].map(([value, name]) => template('filter-' + value, name, 'filters', 'One-click color treatment for the selected background clip, or the whole film.', { kind: 'filter', value, featured: value === 'historical' })),
  ...[['grain','Film grain'], ['vignette','Soft vignette'], ['shake','Camera shake'], ['leak','Warm light leak'], ['spotlight','Spotlight'], ['bars','Cinematic bars'], ['flash','Light flash'], ['blur','Dreamy blur']].map(([design, name]) => template('effect-' + design, name, 'effects', 'A timed effect over your footage, with its own ready-made animation.', { kind: 'effect', design, animation: 'fade', featured: design === 'bars' })),
  template('subtitle', 'Clean subtitle', 'captions', 'A readable subtitle bar with a gentle fade.', { design: 'subtitle', animation: 'fade', text: 'Your words belong here.', subtitle: '', x: .12, y: .82, width: .76, height: .12 }),
  template('highlight-caption', 'Highlighted caption', 'captions', 'A bold caption on an accent-colored block.', { design: 'caption', animation: 'bounce', text: 'Look a little closer.', subtitle: '', x: .17, y: .76, width: .66, height: .16 }),
  template('audio-soft', 'Gentle music fades', 'audio', 'Fade the selected audio gently in and out.', { kind: 'audio', value: 'soft' }),
  template('audio-voice', 'Narration over music', 'audio', 'Mark selected audio as narration; music automatically becomes quieter beneath it.', { kind: 'audio', value: 'voice' }),
  template('audio-music', 'Background music', 'audio', 'Set selected audio to a supporting level with fades and narration ducking.', { kind: 'audio', value: 'music' }),
  template('audio-sting', 'Transition sound', 'audio', 'A short fade treatment for an uploaded sound effect.', { kind: 'audio', value: 'sting' }),
  template('closing-title', 'Closing title', 'endings', 'A final thought with a slow cinematic fade.', { design: 'title', animation: 'fade', text: 'The story continues.', subtitle: 'THANK YOU FOR WATCHING', x: .1, y: .34, width: .8, height: .3 }),
  template('credits', 'Rolling credits', 'endings', 'Your names and acknowledgements scroll into view.', { design: 'credits', animation: 'credits', duration: 8, text: 'A FRAMEFLOW FILM', subtitle: 'Created by you\nResearch & narration\nImages & music\nThank you for watching', x: .16, y: .18, width: .68, height: .66 }),
  template('logo-outro', 'Logo reveal', 'endings', 'Your logo and a closing message, already animated.', { design: 'logo', media: 'image', animation: 'zoom', text: 'Made by you', subtitle: 'See you in the next story', x: .28, y: .2, width: .44, height: .6 }),
  ...[['documentary','Historical documentary'], ['travel','Travel story'], ['news','News report']].map(([value, name]) => template('theme-' + value, name, 'themes', 'Add a matching opening, location card, closing, color treatment, and clip transitions in one step.', { kind: 'theme', value, featured: value === 'documentary' })),
];
export const templateById = id => VIDEO_TEMPLATES.find(t => t.id === id);
export function makeTemplateLayer(id, time, project, content = {}) {
  const preset = templateById(id);
  if (!preset || !['overlay', 'effect'].includes(preset.kind)) throw Error('Choose an overlay or effect template.');
  return { id: uid(), templateId: id, name: preset.name, start: Math.max(0, time), duration: preset.duration, text: preset.text || '', subtitle: preset.subtitle || '',
    mediaId: null, x: preset.x ?? (preset.kind==='effect'?0:.06), y: preset.y ?? (preset.kind==='effect'?0:.65), width: preset.width ?? (preset.kind==='effect'?1:.55), height: preset.height ?? (preset.kind==='effect'?1:.24),rotation:0,transformVersion:1,
    opacity: 1, accent: project.accent, volume: 0, fadeIn: .15, fadeOut: .2, sourceIn: 0, role: 'effect',
    ...(preset.graphicType?{graphic:normalizeGraphic(preset.graphic),typography:normalizeTypography(preset.typography)}:{}),...content };
}
export function applyFilmTheme(project, name) {
  const theme = { documentary: { look: 'documentary', accent: '#e7c286', opening: 'documentary-title', text: 'The story behind the map' }, travel: { look: 'vivid', accent: '#b6f36e', opening: 'cinema-title', text: 'A journey to remember' }, news: { look: 'original', accent: '#f28b73', opening: 'news-headline', text: 'The story as it unfolds' } }[name];
  if (!theme) throw Error('Unknown film style.');
  project.theme = name; project.look = theme.look; project.accent = theme.accent;
  for (const clip of project.clips) { clip.look = null; clip.transition = name === 'news' ? 'wipe' : 'dissolve'; }
  const duration = durationOf(project);
  const opening = makeTemplateLayer(theme.opening, 0, project, { text: theme.text, duration: Math.min(4, duration * .3) });
  const location = makeTemplateLayer('location-date', Math.min(4, duration * .3), project, { duration: Math.min(4, duration * .3) });
  const closing = makeTemplateLayer('closing-title', Math.max(0, duration - Math.min(4, duration * .3)), project, { duration: Math.min(4, duration * .3) });
  project.layers.push(opening, location, closing);
  return opening;
}
