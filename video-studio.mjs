import { newVideoProject, validateVideoProject, makeClip, clipRanges, clipAt, durationOf, splitClip, formatTime, uid, clamp, LOOKS, TRANSITIONS } from './video-project.mjs';
import { CATEGORIES, VIDEO_TEMPLATES, templateById, makeTemplateLayer, applyFilmTheme } from './video-templates.mjs';
import { VideoMedia, VideoStore } from './video-media.mjs';
import { renderVideoFrame, drawTemplate, drawFitted } from './video-renderer.mjs';
import { audioItems, scheduleAudio, mixVideoAudio, applyAudioTemplate } from './video-audio.mjs';
import { exportMapVideo } from './map-video-export.mjs';
import { interfaceIcon, setIconButton } from './interface-icons.mjs';
import { isProjectJSON, readStudioProjectFile } from './video-project-files.mjs';
import { installCanvasZoom } from './canvas-zoom.mjs';
import { installPortraitPreview, mergePreviewToolbar } from './studio-layout.mjs';
import { graphicControls, readGraphicControls, graphicError, bindGraphicFiles } from './video-graphics-controls.mjs';
import { graphicDataFor } from './video-graphics.mjs';
import { visualTransformOf, clipAppearanceOf, decorationColorLabel } from './video-appearance.mjs';
import { installVideoCanvasEditing } from './video-canvas-edit.mjs';

const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const clone = value => structuredClone(value);
const media = new VideoMedia(), store = new VideoStore(), canvas = $('#vCanvas'), context = canvas.getContext('2d');
const unsavedMedia = new Set();
let project = newVideoProject(), selection = null, time = 0, undo = [], redo = [], storageReady = false, storageMessage = '';
let playing = false, startingPlayback = false, playbackToken = 0, audioSources = [], playOrigin = 0, playTime = 0, frameRequest = 0, loopPlayback = false;
let busy = false, exporting = false, saveRevision = 0, saveQueue = Promise.resolve(), drawing = null, drawAgain = false;
let importIntent = 'film', reconnectId = null, currentTemplate = null, previewFrame = 0, hoverFrame = 0;
let timelineAutoFit = true, renderedTimelineScale = 65;
let canvasEditing=null;
const sample = new Image(), samplePhoto = new Image(); sample.src = 'assets/map-documentary-preview.png'; samplePhoto.src = 'assets/map-field-troops.png';
const missingSources = (requiredOnly = false) => {
  const used = new Set([...project.clips, ...project.layers].map(item => item.mediaId));
  return project.media.filter(asset => !media.get(asset.id) && (!requiredOnly || used.has(asset.id)));
};
const selected = () => project.clips.find(item => item.id === selection) || project.layers.find(item => item.id === selection);
function validateGraphics(candidate) {
  for (const layer of candidate.layers) {
    const preset = templateById(layer.templateId);
    if (preset?.graphicType) graphicDataFor(preset, layer.graphic || preset.graphic);
  }
  return candidate;
}
const isClip = item => !!item && project.clips.some(clip => clip.id === item.id);
const notify = message => { $('#vStatus').textContent = message; };
const canEdit = () => !busy && !exporting;
function download(blob, name) {
  const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 30000);
}
const fileName = () => (project.name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').trim() || 'FrameFlow film');
const trackLabelWidth = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ff-left')) || 260;
function pause() {
  const wasPlaying = playing || startingPlayback;
  playing = false; startingPlayback = false; playbackToken++; cancelAnimationFrame(frameRequest);
  media.pauseVisuals();
  for (const source of audioSources) try { source.stop(); } catch { /* Already stopped. */ }
  audioSources = [];
  if (wasPlaying) {
    $('#vPlay').innerHTML = interfaceIcon('play'); $('#vPlay').setAttribute('aria-label', 'Play');
    canvasEditing?.refresh();
  }
}
function checkpoint() { pause(); undo.push(clone(project)); if (undo.length > 40) undo.shift(); redo = []; }
function commit(message) { save(); render(); if (message) notify(message); }
function save() {
  const revision = ++saveRevision, snapshot = clone(project);
  if (!storageReady) { $('#vSaveState').textContent = storageMessage || 'Save a project backup'; return; }
  $('#vSaveState').textContent = 'Saving…';
  saveQueue = saveQueue.catch(() => {}).then(() => store.write('projects', snapshot, 'active')).then(() => {
    if (revision === saveRevision) $('#vSaveState').textContent = unsavedMedia.size ? 'Edits saved · keep source files' : 'Saved in this browser';
  }).catch(error => { $('#vSaveState').textContent = 'Backup needed'; notify('Browser storage is full or unavailable. Save a project backup and keep your source files.'); console.warn(error.message); });
}
function updateControls() {
  $('#vUndo').disabled = !undo.length || !canEdit(); $('#vRedo').disabled = !redo.length || !canEdit();
  $('#vSplit').disabled = !isClip(selected()) || !canEdit();
  $('#vDuplicate').disabled = !selected() || !canEdit(); $('#vDelete').disabled = !selected() || !canEdit();
  $('#vExport').disabled = !project.clips.length || !canEdit(); $('#vSnapshot').disabled = !project.clips.length || !canEdit();
  $('#vPlay').disabled = !project.clips.length || !canEdit();
  document.body.setAttribute('aria-busy', String(busy || exporting));
  canvasEditing?.refresh();
}
function setTime(value) {
  time = clamp(value, 0, Math.max(0, durationOf(project) - 1 / project.fps));
  $('#vSeek').max = durationOf(project); $('#vSeek').value = time;
  $('#vTime').value = `${formatTime(time)} / ${formatTime(durationOf(project))}`;
  if (document.activeElement !== $('#vCurrentTime')) $('#vCurrentTime').value = time.toFixed(2);
  $('#vCurrentTime').max = Math.max(0, durationOf(project) - 1 / project.fps);
  $('#vCurrentTime').step = 1 / project.fps;
  $('#vPlayhead').style.left = `${time * +$('#vTimelineZoom').value}px`;
  $('#vPlayhead').setAttribute('aria-valuemax', String(Math.max(0, durationOf(project) - 1 / project.fps)));
  $('#vPlayhead').setAttribute('aria-valuenow', String(time));
  $('#vPlayhead').setAttribute('aria-valuetext', formatTime(time));
  void requestDraw();
}
async function requestDraw() {
  if (exporting) return drawing || Promise.resolve();
  drawAgain = true;
  if (drawing) return drawing;
  drawing = (async () => {
    try {
      // Pointer and input events can arrive faster than the display can paint.
      // Render the latest edit once, then schedule another frame only if needed.
      await new Promise(requestAnimationFrame);
      drawAgain = false;
      if (!exporting) {
        const viewTime = time;
        await renderVideoFrame(context, canvas.width, canvas.height, project, viewTime, media, { allowMissing: true, previewPlayback: playing });
        canvasEditing?.refresh();
      }
    } catch (error) { pause(); notify(error.message); }
    finally { drawing = null; if (drawAgain && !exporting) void requestDraw(); }
  })();
  return drawing;
}
function render() {
  $('#vName').value = project.name;
  if (canvas.width !== project.width || canvas.height !== project.height) { canvas.width = project.width; canvas.height = project.height; }
  $('#vEmpty').hidden = project.clips.length > 0;
  $('#vCanvasInfo').textContent = `${project.width} × ${project.height} · ${project.fps} FPS`;
  $('#vSize').value = `${project.width},${project.height}`; $('#vFps').value = project.fps;
  $('#vFilmLook').value = project.look; $('#vAccent').value = project.accent;
  $('#vBackground').value=project.background;
  updateFormatChoices();
  renderMedia(); renderInspector(); renderTimeline(); updateControls(); setTime(time);
}
function libraryTab(name) {
  const templates = name === 'templates';
  for (const [id, active] of [['vTemplatesTab', templates], ['vMediaTab', !templates]]) { const tab = $('#' + id); tab.setAttribute('aria-selected', String(active)); tab.tabIndex = active ? 0 : -1; }
  $('#vTemplatePanel').hidden = !templates; $('#vMediaPanel').hidden = templates;
  if (!templates) cancelAnimationFrame(hoverFrame);
}
function chooseFiles(intent = 'film') { if (!canEdit()) return; if (intent !== 'relink') reconnectId = null; importIntent = intent; $('#vFiles').click(); }
async function importFiles(files, intent = 'film') {
  if (!canEdit() || !files.length) return;
  // All file entry points recognize studio projects by their contents.
  if (files.length === 1 && isProjectJSON(files[0])) {
    try {
      const saved = await readStudioProjectFile(files[0]);
      if (saved.kind === 'frameflow-video') { await openProject(files[0], saved); return; }
    } catch (error) { notify(error.message); return; }
  }
  if (!canEdit()) return;
  pause(); busy = true; updateControls(); const before = clone(project); let count = 0, errors = [];
  try {
    for (const file of reconnectId ? files.slice(0,1) : files) {
      notify(`Opening ${file.name}…`);
      try {
        const missing = reconnectId ? project.media.find(asset => asset.id === reconnectId) : project.media.find(asset => !media.get(asset.id) && asset.name === file.name && asset.size === file.size);
        const asset = await media.import(file, missing?.id);
        const discard = () => { media.get(asset.id).element?.removeAttribute('src'); URL.revokeObjectURL(media.get(asset.id).url); media.entries.delete(asset.id); };
        if (missing && missing.type !== asset.type) { discard(); throw Error('Choose the same media type as the missing source.'); }
        if (missing && asset.type !== 'image') {
          const requiredEnd = Math.max(0, ...[...project.clips,...project.layers].filter(item => item.mediaId === asset.id).map(item => (item.sourceIn || 0) + item.duration * (item.speed || 1)));
          if (requiredEnd > asset.duration + .05) { discard(); throw Error('This source is shorter than the existing edit. Choose the original source file.'); }
        }
        const index = project.media.findIndex(item => item.id === asset.id);
        if (index < 0) project.media.push(asset); else project.media[index] = asset;
        const entry = media.get(asset.id);
        if (storageReady) try { await store.write('media', { id: asset.id, meta: asset, blob: entry.blob }); unsavedMedia.delete(asset.id); }
        catch { unsavedMedia.add(asset.id); storageMessage = 'Keep your source files'; notify('This media could not be saved in browser storage. Keep the original file.'); }
        if (!missing && intent === 'film') addMedia(asset.id, false);
        if (intent === 'template') {
          updateTemplateMedia(asset.id);
        }
        count++; reconnectId = null;
      } catch (error) { errors.push(`${file.name}: ${error.message}`); }
    }
    if (count) { undo.push(before); redo = []; save(); }
  } finally { reconnectId = null; busy = false; render(); }
  notify(errors.length ? errors.join(' · ') : `${count} file${count === 1 ? '' : 's'} ${intent === 'template' ? 'ready for your template' : 'added or reconnected'}.`);
}
function addMedia(id, record = true) {
  const asset = project.media.find(item => item.id === id); if (!asset || (!canEdit() && record)) return;
  if (!media.get(id)) { reconnectId = id; chooseFiles('relink'); return; }
  if (record) checkpoint();
  if (asset.type === 'audio') {
    const layer = { id: uid(), templateId: 'audio', mediaId: id, name: asset.name, start: time, duration: asset.duration, sourceIn: 0, volume: .6, fadeIn: .2, fadeOut: .4, role: 'music', duck: true, opacity: 1 };
    project.layers.push(layer); selection = layer.id;
  } else { const clip = makeClip(asset); project.clips.push(clip); selection = clip.id; }
  if (record) commit('Media added to your film.');
}
function renderMedia() {
  $('#vMediaCount').textContent = project.media.length;
  $('#vMediaList').innerHTML = project.media.length ? project.media.map(asset => {
    const entry = media.get(asset.id), image = entry && asset.type === 'image';
    return `<article class="v-media-item">${image ? `<img src="${esc(entry.url)}" alt="">` : `<div class="v-media-placeholder">${interfaceIcon(asset.type === 'audio' ? 'audio' : 'export')}</div>`}<div><b title="${esc(asset.name)}">${esc(asset.name)}</b><small class="${entry ? '' : 'v-missing'}">${entry ? `${asset.type.toUpperCase()} · ${formatTime(asset.duration)}` : 'Source file missing'}</small><button data-add-media="${esc(asset.id)}">${entry ? asset.type === 'audio' ? 'Add audio track' : 'Add background clip' : 'Reconnect file'}</button></div></article>`;
  }).join('') : '<p class="v-small">Your files will appear here. Videos and images become background clips; audio gets its own track.</p>';
  $('#vMediaList').querySelectorAll('[data-add-media]').forEach(button => button.onclick = () => addMedia(button.dataset.addMedia));
}
function selectItem(id, seek = false) {
  pause(); selection = id;
  const item = selected();
  if (seek && item) {
    const start = isClip(item) ? clipRanges(project).find(c => c.id === id).start : item.start;
    setTime(start + Math.min(item.duration * .35, 1));
  }
  renderInspector(); renderTimeline(); updateControls();
}
function renderTimeline() {
  if (timelineAutoFit) $('#vTimelineZoom').value = clamp(($('#vTimelineScroll').clientWidth - trackLabelWidth() - 80) / durationOf(project), +$('#vTimelineZoom').min, +$('#vTimelineZoom').max);
  const scale = +$('#vTimelineZoom').value, duration = durationOf(project), labelWidth = trackLabelWidth(), width = Math.max(duration * scale + 80, $('#vTimelineScroll').clientWidth - labelWidth);
  renderedTimelineScale = scale;
  $('#vTimelineContent').style.width = `${width}px`;
  const step = Math.max(1, Math.ceil(65 / scale)), ticks = [];
  for (let second = 0; second <= duration; second += step) ticks.push(`<span class="v-tick" style="left:${second * scale}px">${formatTime(second).split('.')[0]}</span>`);
  $('#vRuler').innerHTML = ticks.join('');
  const bar = (item, start, type = '') => `<button class="v-clip ${type}" data-item="${esc(item.id)}" aria-pressed="${item.id === selection}" title="${esc(item.name)} · ${formatTime(start)} · ${formatTime(item.duration)}" style="left:${start * scale}px;width:${Math.max(12, item.duration * scale - 2)}px"><small>${type === '' ? '▣' : type === 'v-audio' ? '♫' : '◇'}</small>${esc(item.name)}</button>`;
  const clips = clipRanges(project);
  const labels = ['Background <small>source</small>'];
  let rows = `<div class="v-track">${clips.length ? clips.map(c => bar(c, c.start)).join('') : '<p class="v-timeline-empty">Upload footage or try the example to begin.</p>'}</div>`;
  for (const layer of project.layers) {
    const type = layer.templateId === 'audio' ? 'v-audio' : templateById(layer.templateId)?.kind === 'effect' ? 'v-effect' : 'v-overlay';
    labels.push(type === 'v-audio' ? 'Audio' : type === 'v-effect' ? 'Effect' : 'Template');
    rows += `<div class="v-track">${bar(layer, layer.start, type)}</div>`;
  }
  if (!project.layers.length) {
    labels.push('Templates');
    rows += '<div class="v-track"><p class="v-timeline-empty">Pick a title, pop-up, transition, or effect from the library.</p></div>';
  }
  $('#vTimelineLabels').innerHTML = '<div class="v-track-label-spacer" aria-hidden="true"></div>' + labels.map(label => `<div class="v-track-label">${label}</div>`).join('');
  $('#vTracks').innerHTML = rows;
  $('#vTimelineCount').textContent = `${project.clips.length} clip${project.clips.length === 1 ? '' : 's'} · ${project.layers.length} layers`;
  $('#vTracks').querySelectorAll('[data-item]').forEach(button => button.onclick = () => selectItem(button.dataset.item, true));
  $('#vPlayhead').style.left = `${time * scale}px`;
}
const field = (label, key, value, type = 'text', extra = '') => `<label>${label}<input data-field="${key}" type="${type}" value="${esc(value)}" ${extra}></label>`;
const mediaOptions = (kind, chosen) => project.media.filter(asset => kind === 'image' ? asset.type === 'image' : asset.type !== 'audio').map(asset => `<option value="${esc(asset.id)}" ${chosen === asset.id ? 'selected' : ''}>${esc(asset.name)}${media.get(asset.id) ? '' : ' · missing'}</option>`).join('');
function renderInspector() {
  const item = selected(), root = $('#vInspector'); $('#vDeselect').hidden = !item;
  const advancedOpen = root.querySelector('[data-timing]')?.open || false;
  const textStyleOpen = root.querySelector('[data-graphic-style]')?.open || false;
  const transformOpen=root.querySelector('[data-transform]')?.open??true;
  const colorOpen=root.querySelector('[data-color-controls]')?.open??false;
  $('#vInspectorTitle').textContent = 'Properties';
  if (!item) {
    root.innerHTML = '<p class="v-ready-note">Select a clip, template, effect, or audio track to edit its properties.</p>';
    canvasEditing?.refresh(true);
    return;
  }
  const clip = isClip(item), audio = item.templateId === 'audio', preset = templateById(item.templateId), asset = project.media.find(asset => asset.id === item.mediaId);
  const wholeFrame=preset?.kind==='effect'&&['shake','blur'].includes(preset.design),pose=visualTransformOf(item,preset?.kind==='effect');
  let content = `<details class="v-content-section" open><summary>${clip ? 'Source clip' : audio ? 'Audio' : 'Content'}</summary><div class="v-fields"><p class="v-item-type">${clip ? 'Background source' : audio ? 'Audio track' : esc(preset?.name || 'Template')}</p>`;
  content+=field('Layer name','name',item.name,'text','maxlength="200"');
  if (clip || audio) content += `<p>${esc(asset?.name || item.name)}${asset && !media.get(asset.id) ? '<br><span class="v-danger">Reconnect this file in Your media.</span>' : ''}</p>`;
  if (!clip && !audio && preset?.kind === 'overlay') {
    if (preset.media) content += `<label>${preset.media === 'image' ? 'Image' : 'Video or image'}<select data-field="mediaId">${mediaOptions(preset.media, item.mediaId)}</select></label><label>Image fit<select data-field="mediaFit"><option value="cover" ${(item.mediaFit||(preset.design==='logo'?'contain':'cover'))==='cover'?'selected':''}>Fill frame</option><option value="contain" ${(item.mediaFit||(preset.design==='logo'?'contain':'cover'))==='contain'?'selected':''}>Fit entire source</option></select></label>`;
    content += preset.graphicType === 'typography' ? `<label>Text<textarea data-field="text" maxlength="500">${esc(item.text)}</textarea></label>` : field('Title or caption', 'text', item.text, 'text', 'maxlength="500"');
    if (!['subtitle', 'caption', 'pip'].includes(preset.design)) content += `<label>Description<textarea data-field="subtitle" maxlength="2000">${esc(item.subtitle)}</textarea></label>`;
    const decorationLabel=decorationColorLabel(preset);
    if(decorationLabel)content+=field(decorationLabel,'accent',item.accent,'color','title="Changes template highlights and decorative details. Text and background have their own color controls."');
    content += graphicControls(preset, item);
  }
  if (clip) {
    const appearance=clipAppearanceOf(item);
    content += `<label>Color treatment<select data-field="look"><option value="">Use film treatment</option>${Object.entries(LOOKS).map(([key, look]) => `<option value="${key}" ${item.look === key ? 'selected' : ''}>${look.name}</option>`).join('')}</select></label>`;
    content += `<label>Transition into this clip<select data-field="transition">${TRANSITIONS.map(value => `<option ${item.transition === value ? 'selected' : ''}>${value}</option>`).join('')}</select></label><div class="v-clip-order"><button id="vEarlier">Move earlier</button><button id="vLater">Move later</button></div>`;
    content+='<details data-color-controls><summary>Color & tint</summary><div class="v-graphic-style">'+field('Brightness','brightness',appearance.brightness,'range','min="0" max="2" step="0.01"')+field('Contrast','contrast',appearance.contrast,'range','min="0" max="3" step="0.01"')+field('Saturation','saturation',appearance.saturation,'range','min="0" max="3" step="0.01"')+field('Tint color','tintColor',appearance.tintColor,'color')+field('Tint amount','tintOpacity',appearance.tintOpacity,'range','min="0" max="1" step="0.01"')+'</div></details>';
  }
  if(preset?.kind==='effect'&&!wholeFrame)content+=field('Effect color','effectColor',item.effectColor||(preset.design==='leak'?'#f79656':preset.design==='flash'||preset.design==='grain'?'#ffffff':'#000000'),'color');
  if (audio || (clip && asset?.type === 'video')) {
    content += field('Volume', 'volume', item.volume, 'range', 'min="0" max="2" step="0.05"');
    if (audio) content += `<label>Audio role<select data-field="role">${['music', 'narration', 'effect'].map(role => `<option ${item.role === role ? 'selected' : ''}>${role}</option>`).join('')}</select></label><label><span><input data-field="duck" type="checkbox" ${item.duck ? 'checked' : ''}> Lower music beneath narration</span></label>`;
  }
  content+='</div></details>';
  if(!audio){
    content+='<details data-transform open><summary>Position & appearance</summary><div class="v-fields">'+field(wholeFrame?'Effect strength':'Opacity','opacity',pose.opacity,'range','min="0" max="1" step="0.01"');
    if(!wholeFrame)content+=`<div class="v-two">${field('Horizontal · canvas fraction','x',pose.x,'number','min="-2" max="2" step="0.01"')}${field('Vertical · canvas fraction','y',pose.y,'number','min="-2" max="2" step="0.01"')}</div><div class="v-two">${field('Width · canvas fraction','width',pose.width,'number','min="0.01" max="4" step="0.01"')}${field('Height · canvas fraction','height',pose.height,'number','min="0.01" max="4" step="0.01"')}</div>`+field('Rotation · degrees','rotation',pose.rotation,'number','min="-3600" max="3600" step="1"')+'<p>1 equals the full canvas width or height. Negative positions move the layer beyond the canvas edge.</p><button type="button" data-reset-transform>Reset position & appearance</button>';
    else content+='<p>This effect covers the whole frame. Set its strength to zero to turn it off.</p>';
    content+='</div></details>';
  }
  content += '<details data-timing><summary>Timing</summary><div class="v-fields">';
  if (!clip) content += field('Start · seconds', 'start', item.start, 'number', 'min="0" step="0.1"');
  if(preset?.kind==='overlay')content+=`<label>Entrance animation<select data-field="animation"><option value="">Template default</option>${['none','fade','slide','zoom','bounce','wipe'].map(animation=>`<option value="${animation}" ${item.animation===animation?'selected':''}>${animation[0].toUpperCase()+animation.slice(1)}</option>`).join('')}</select></label>`;
  content += field('Duration · seconds', 'duration', item.duration, 'number', 'min="0.04" step="0.1"');
  if (audio || (clip && asset?.type !== 'image')) {
    content += field('Source start · seconds', 'sourceIn', item.sourceIn, 'number', 'min="0" step="0.1"');
    if (clip) content += `<label>Playback speed<select data-field="speed">${[.25,.5,.75,1,1.25,1.5,2,3,4].map(speed => `<option value="${speed}" ${item.speed === speed ? 'selected' : ''}>${speed}×</option>`).join('')}</select></label>`;
  }
  if (clip) content += `<label>Frame fit<select data-field="fit"><option value="contain" ${item.fit === 'contain' ? 'selected' : ''}>Fit entire source</option><option value="cover" ${item.fit === 'cover' ? 'selected' : ''}>Fill frame</option></select></label>${field('Transition · seconds', 'transitionDuration', item.transitionDuration, 'number', 'min="0.05" max="3" step="0.05"')}`;
  if (audio || (clip && asset?.type === 'video')) content += `<div class="v-two">${field('Fade in · sec', 'fadeIn', item.fadeIn, 'number', 'min="0" step="0.1"')}${field('Fade out · sec', 'fadeOut', item.fadeOut, 'number', 'min="0" step="0.1"')}</div>`;
  content += '</div></details>'; root.innerHTML = content;
  root.querySelector('[data-timing]').open = advancedOpen;
  if(root.querySelector('[data-transform]'))root.querySelector('[data-transform]').open=transformOpen;
  if(root.querySelector('[data-color-controls]'))root.querySelector('[data-color-controls]').open=colorOpen;
  if (root.querySelector('[data-graphic-style]')) root.querySelector('[data-graphic-style]').open = textStyleOpen;
  bindGraphicFiles(root);
  let styling=false;
  root.querySelectorAll('[data-graphic],[data-type]').forEach(input => {
    const apply=finished=>{
    if (!canEdit()) return;
    try {
      const changes = readGraphicControls(root, preset, item);
      if(!styling)checkpoint();styling=!finished;
      Object.assign(item,changes);
      if(finished)commit();else{void requestDraw();updateControls();}
    } catch (error) { graphicError(root, error); }
    };
    if(['color','range'].includes(input.type))input.oninput=()=>apply(false);
    input.onchange=()=>apply(true);
  });
  root.querySelectorAll('[data-field]').forEach(input => {
    let editing=false;
    const apply=finished=>{
    if (!canEdit()) { renderInspector(); return; }
    const key = input.dataset.field; let value = input.type === 'checkbox' ? input.checked : ['number','range'].includes(input.type) || key === 'speed' ? +input.value : input.value;
    if (typeof value === 'number' && !Number.isFinite(value)) return;
    if(!editing)checkpoint();editing=!finished;
    if (key === 'speed') { item.duration *= item.speed / value; }
    item[key] = key === 'look' && !value ? null : value;
    if(key==='tintColor'&&clip&&!(item.tintOpacity>0)){
      item.tintOpacity=.35;
      const amount=root.querySelector('[data-field="tintOpacity"]');if(amount)amount.value=item.tintOpacity;
    }
    if (['x','y'].includes(key)) item[key] = clamp(value, -2, 2);
    if (['opacity','tintOpacity'].includes(key)) item[key] = clamp(value, 0, 1);
    if (['width','height'].includes(key)) item[key] = clamp(value, .01, 4);
    if(key==='rotation')item[key]=clamp(value,-3600,3600);
    if(['x','y','width','height','rotation'].includes(key))item.transformVersion=1;
    if(key==='brightness')item[key]=clamp(value,0,2);
    if(['contrast','saturation'].includes(key))item[key]=clamp(value,0,3);
    if (['duration','start','sourceIn','fadeIn','fadeOut','transitionDuration'].includes(key)) item[key] = Math.max(key === 'duration' ? .04 : 0, value);
    if (asset && asset.type !== 'image' && (clip || audio)) { item.sourceIn = Math.min(item.sourceIn || 0, asset.duration - .04); item.duration = Math.min(item.duration, (asset.duration - item.sourceIn) / (item.speed || 1)); }
    if(finished)commit();else{void requestDraw();updateControls();}
    };
    if(['range','color'].includes(input.type))input.oninput=()=>apply(false);
    input.onchange=()=>apply(true);
  });
  const reset=root.querySelector('[data-reset-transform]');
  if(reset)reset.onclick=()=>{if(!canEdit())return;checkpoint();Object.assign(item,clip||preset?.kind==='effect'?visualTransformOf():{x:preset.x??.06,y:preset.y??.65,width:preset.width??.55,height:preset.height??.24,rotation:0,opacity:1});item.transformVersion=1;commit();};
  if (clip) for (const [selector, delta] of [['#vEarlier', -1], ['#vLater', 1]]) {
    const index = project.clips.indexOf(item), target = index + delta, button = $(selector); button.disabled = target < 0 || target >= project.clips.length;
    button.onclick = () => { if (!canEdit()) return; checkpoint(); [project.clips[index], project.clips[target]] = [project.clips[target], project.clips[index]]; commit('Clip order updated.'); };
  }
  canvasEditing?.refresh(true);
}
async function paintPreset(target, preset, seconds, content = {}) {
  if (!sample.complete || !sample.naturalWidth) return;
  const previewProject = newVideoProject(), duration = Math.max(preset.duration, 5), source = { id: 'preview', name: 'Preview', type: 'image', duration, width: 1280, height: 720 };
  previewProject.media = [source]; previewProject.clips = [{ ...makeClip(source), duration, transition: 'cut' }];
  let previewTime = seconds % duration;
  if (preset.kind === 'overlay' || preset.kind === 'effect') previewProject.layers.push(makeTemplateLayer(preset.id, 0, previewProject, { ...content, duration }));
  if (preset.kind === 'filter') previewProject.look = preset.value;
  if (preset.kind === 'theme') applyFilmTheme(previewProject, preset.value);
  if (preset.kind === 'transition') {
    previewProject.clips[0].duration = 1;
    previewProject.clips.push({ ...makeClip({ ...source, id: 'alternate' }), duration: 3, transition: preset.value, transitionDuration: 1.2 });
    previewTime = 1 + (seconds % 2);
  }
  const registry = { get: () => true, visual: async id => id === 'alternate' && samplePhoto.naturalWidth ? samplePhoto : sample };
  const ctx = target.getContext('2d');
  // The library uses the same renderer as the film, with local sample imagery.
  if (preset.media) {
    const layer = previewProject.layers[0];
    layer.mediaId = content.mediaId || 'sample-photo';
    registry.visual = async id => id === 'preview' ? sample : (media.get(id)?.element || (samplePhoto.naturalWidth ? samplePhoto : sample));
  }
  await renderVideoFrame(ctx, target.width, target.height, previewProject, previewTime, registry);
  if (preset.kind === 'audio') {
    ctx.fillStyle = '#0c1715d9'; ctx.fillRect(0, 0, target.width, target.height);
    ctx.strokeStyle = '#c5a4eb'; ctx.lineWidth = target.width / 160; ctx.beginPath();
    for (let x = 0; x < target.width; x += 3) { const y = target.height / 2 + Math.sin(x * .14 + seconds * 3) * Math.sin(x * .025) * target.height * .24; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
  }
}
let templateObserver;
function renderTemplates() {
  cancelAnimationFrame(hoverFrame);
  templateObserver?.disconnect();
  const category = $('#vCategory').value, query = $('#vSearch').value.toLowerCase().trim();
  const templates = VIDEO_TEMPLATES.filter(preset => (category === 'all' || category === 'featured' && preset.featured || preset.category === category) && `${preset.name} ${preset.description} ${preset.category}`.toLowerCase().includes(query));
  $('#vCategoryTitle').textContent = category === 'featured' ? 'Handpicked for your story' : category === 'all' ? 'Every ready-made moment' : CATEGORIES.find(([id]) => id === category)?.[1];
  $('#vTemplateCount').textContent = templates.length; $('#vNoTemplates').hidden = templates.length > 0;
  $('#vTemplateGrid').innerHTML = templates.map(preset => `<button class="v-template-card" data-template="${preset.id}" title="${esc(preset.description)}"><div class="v-template-thumb"><canvas width="320" height="200" aria-hidden="true"></canvas><span>${preset.kind === 'theme' ? 'FILM STYLE' : preset.kind === 'filter' ? 'LOOK' : 'PREVIEW'}</span></div><b>${esc(preset.name)}</b><small>${esc(CATEGORIES.find(([key]) => key === preset.category)?.[1])}</small></button>`).join('');
  templateObserver = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      entry.target.paintPreview(); templateObserver.unobserve(entry.target);
    }
  }, { root: $('.v-library'), rootMargin: '100px' });
  $('#vTemplateGrid').querySelectorAll('[data-template]').forEach(button => {
    const preset = templateById(button.dataset.template), target = button.querySelector('canvas');
    const paint = seconds => paintPreset(target, preset, seconds).catch(() => {});
    button.paintPreview = () => void paint(1.3);
    templateObserver.observe(button);
    const animate = () => {
      cancelAnimationFrame(hoverFrame); if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
      const start = performance.now(); let last = 0;
      const tick = now => {
        if (playing || exporting || document.hidden || $('#vTemplateDialog').open || $('#vTemplatePanel').hidden || !button.isConnected) return;
        if (now - last > 75) { void paint((now - start) / 1000); last = now; }
        hoverFrame = requestAnimationFrame(tick);
      }; hoverFrame = requestAnimationFrame(tick);
    };
    button.onpointerenter = animate; button.onfocus = animate;
    button.onpointerleave = button.onblur = () => { cancelAnimationFrame(hoverFrame); void paint(1.3); };
    button.onclick = () => openTemplate(preset);
  });
}
function updateTemplateMedia(chosen) {
  const select = $('#vTemplateMedia'); if (!select || !currentTemplate) return;
  select.innerHTML = '<option value="">Choose your media</option>' + mediaOptions(currentTemplate.media, chosen || select.value);
  if (chosen && [...select.options].some(option => option.value === chosen)) select.value = chosen;
}
function templateContent() {
  return { text: $('#vTemplateText')?.value ?? currentTemplate?.text ?? '', subtitle: $('#vTemplateSubtitle')?.value ?? currentTemplate?.subtitle ?? '', mediaId: $('#vTemplateMedia')?.value || null, ...readGraphicControls($('#vTemplateFields'), currentTemplate,{...currentTemplate,accent:project.accent}) };
}
function openTemplate(preset) {
  cancelAnimationFrame(hoverFrame);
  if (!canEdit()) return;
  pause(); currentTemplate = preset;
  $('#vDialogTitle').textContent = preset.name; $('#vDialogCategory').textContent = CATEGORIES.find(([id]) => id === preset.category)?.[1];
  $('#vDialogDescription').textContent = preset.description;
  let fields = '';
  if (preset.kind === 'overlay') {
    if (preset.media) fields += `<label>${preset.media === 'image' ? 'Your image' : 'Your video or image'}<select id="vTemplateMedia" required><option value="">Choose your media</option>${mediaOptions(preset.media)}</select></label><button id="vTemplateUpload" type="button">Upload a file for this template</button>`;
    if (!['pip', 'panel'].includes(preset.design)) fields += preset.graphicType === 'typography' ? `<label>Text<textarea id="vTemplateText" maxlength="500">${esc(preset.text)}</textarea></label>` : `<label>Title or caption<input id="vTemplateText" value="${esc(preset.text)}" maxlength="500"></label>`;
    if (!['subtitle', 'caption', 'pip', 'panel'].includes(preset.design)) fields += `<label>Description<textarea id="vTemplateSubtitle" maxlength="2000">${esc(preset.subtitle)}</textarea></label>`;
  }
  if (preset.kind === 'theme') fields += '<p>This adds matching title, location, and closing templates, and applies the style to your clips. Everything stays editable. Undo restores your previous film.</p>';
  if (preset.kind === 'audio') fields += '<p>Select an audio layer in the timeline before applying this treatment. Upload your own music, narration, or sound effect in Your media.</p>';
  fields += graphicControls(preset,{...preset,accent:project.accent});
  $('#vTemplateFields').innerHTML = fields;
  bindGraphicFiles($('#vTemplateFields'));
  $('#vTemplateUpload')?.addEventListener('click', () => chooseFiles('template'));
  $('#vInsertTime').textContent = preset.kind === 'theme' ? 'Applies to your whole film' : preset.kind === 'transition' || preset.kind === 'filter' || preset.kind === 'audio' ? 'Applies to your selection' : `Added at ${formatTime(time)} · ${Math.min(preset.duration, Math.max(.04,durationOf(project)-time)).toFixed(1)} sec`;
  $('#vAddTemplate').textContent = preset.kind === 'theme' ? 'Apply film style' : ['transition','filter','audio'].includes(preset.kind) ? 'Apply preset' : 'Add template';
  $('#vTemplateDialog').showModal(); cancelAnimationFrame(previewFrame);
  const start = performance.now(); let last = 0;
  const tick = now => {
    if (!$('#vTemplateDialog').open) return;
    if (now - last > 80) {
      try {
        const content = templateContent(); graphicError($('#vTemplateFields'), null);
        void paintPreset($('#vTemplatePreview'), preset, matchMedia('(prefers-reduced-motion:reduce)').matches ? 1.3 : (now - start) / 1000, content).catch(error => graphicError($('#vTemplateFields'), error));
      } catch (error) { graphicError($('#vTemplateFields'), error); }
      last = now;
    }
    previewFrame = requestAnimationFrame(tick);
  }; previewFrame = requestAnimationFrame(tick);
}
function addTemplate(event) {
  event.preventDefault(); if (!canEdit() || !currentTemplate) return;
  const preset = currentTemplate, item = selected(); let content;
  try { content = templateContent(); } catch (error) { graphicError($('#vTemplateFields'), error); return; }
  if (!project.clips.length) { notify('Upload a background video or image first.'); $('#vTemplateDialog').close(); chooseFiles(); return; }
  if (preset.media && (!content.mediaId || !media.get(content.mediaId))) { notify('Choose an available source file for this template.'); return; }
  if (preset.kind === 'audio' && item?.templateId !== 'audio') { notify('Select an audio track, then choose the audio treatment.'); $('#vTemplateDialog').close(); return; }
  const targetClip = isClip(item) ? item : project.clips.find(clip => clip.id === clipAt(project, time)?.id);
  if (preset.kind === 'transition' && (!targetClip || project.clips[0].id === targetClip.id)) { notify('Select a background clip after the first one to add a transition into it.'); $('#vTemplateDialog').close(); return; }
  checkpoint();
  if (preset.kind === 'filter') { if (targetClip) targetClip.look = preset.value; else project.look = preset.value; }
  else if (preset.kind === 'transition') { targetClip.transition = preset.value; selection = targetClip.id; }
  else if (preset.kind === 'audio') applyAudioTemplate(item, preset.id);
  else if (preset.kind === 'theme') selection = applyFilmTheme(project, preset.value).id;
  else {
    const layer = makeTemplateLayer(preset.id, time, project, content), asset = project.media.find(asset => asset.id === layer.mediaId);
    layer.duration = Math.min(layer.duration, Math.max(.04, durationOf(project) - time));
    if (asset?.type === 'video' || asset?.type === 'map') layer.duration = Math.min(layer.duration, asset.duration);
    project.layers.push(layer); selection = layer.id;
  }
  $('#vTemplateDialog').close();
  if (['overlay','effect','theme'].includes(preset.kind)) time += Math.min(.85, selected()?.duration / 3 || .85);
  commit(`${preset.name} ${preset.kind === 'overlay' || preset.kind === 'effect' ? 'added with its animation ready' : 'applied'}.`);
}
async function play() {
  if (playing || startingPlayback) { pause(); return; }
  if (!canEdit() || !project.clips.length) return;
  if (missingSources(true).length) { notify('Reconnect missing files in Your media before playing.'); return; }
  if (time >= durationOf(project) - 1 / project.fps) setTime(0);
  const token = ++playbackToken; startingPlayback = true;
  try {
    const audioContext = media.audioContext(); await audioContext.resume();
    const items = await audioItems(project, media);
    if (token !== playbackToken || !startingPlayback) return;
    audioSources = scheduleAudio(audioContext, items, time, audioContext.currentTime + .04);
    playTime = time; playOrigin = performance.now() + 40; playing = true; startingPlayback = false;
    $('#vPlay').innerHTML = interfaceIcon('pause'); $('#vPlay').setAttribute('aria-label', 'Pause');
    cancelAnimationFrame(hoverFrame); canvasEditing?.refresh();
    let lastFrame = -1;
    const tick = now => {
      if (!playing) return;
      const next = playTime + Math.max(0, now - playOrigin) / 1000;
      if (next >= durationOf(project)) { const repeat = loopPlayback; pause(); setTime(repeat ? 0 : durationOf(project) - 1 / project.fps); if (repeat) void play(); return; }
      const frame = Math.floor(next * project.fps);
      if (frame !== lastFrame) { lastFrame = frame; setTime(next); }
      frameRequest = requestAnimationFrame(tick);
    };
    frameRequest = requestAnimationFrame(tick);
  } catch (error) { pause(); notify(error.message); }
}
async function openProject(file, document = null) {
  if (!file || !canEdit()) return;
  let saved;
  try { saved = document || await readStudioProjectFile(file); }
  catch (error) { notify(error.message); return; }
  if (!canEdit()) return;
  if (saved.kind === 'map') { await importFiles([file], 'film'); return; }
  pause(); busy = true; updateControls();
  try {
    const loaded = validateGraphics(validateVideoProject(saved));
    if (loaded.layers.some(layer => layer.templateId !== 'audio' && !templateById(layer.templateId))) throw Error('This project uses an unknown template.');
    for (const asset of loaded.media) {
      if (media.get(asset.id) || !storageReady) continue;
      const record = await store.read('media', asset.id);
      if (record) try { await media.load(record); } catch { /* Offer original-file reconnection in the media library. */ }
    }
    checkpoint(); project = loaded; selection = null; time = 0; timelineAutoFit = true;
    save(); render();
    const count = missingSources().length;
    if (count) libraryTab('media');
    notify(count ? `Project opened. Upload ${count} original source file${count === 1 ? '' : 's'} to reconnect your media.` : 'Video project opened.');
  } catch (error) { notify(error.message); }
  finally { busy = false; updateControls(); }
}
async function exportFilm() {
  if (!canEdit() || !project.clips.length) return;
  pause(); busy = true; exporting = true; updateControls();
  $('#vExportStart').disabled = true; $('#vExportClose').textContent = 'Cancel export';
  let snapshot;
  try {
    if (missingSources(true).length) throw Error('Some source files are missing. Reconnect them in Your media before exporting.');
    await drawing;
    if (!exporting) throw new DOMException('Export cancelled.', 'AbortError');
    snapshot = validateVideoProject(clone(project));
    const duration = durationOf(snapshot), fps = snapshot.fps, frames = Math.ceil(duration * fps), factor = +$('#vExportSize').value;
    const output = document.createElement('canvas'); output.width = Math.max(2, Math.round(snapshot.width * factor / 2) * 2); output.height = Math.max(2, Math.round(snapshot.height * factor / 2) * 2);
    $('#vExportStatus').textContent = 'Preparing source audio…'; $('#vExportProgress').max = frames; $('#vExportProgress').value = 0;
    const mixed = await mixVideoAudio(snapshot, media);
    if (!exporting) throw new DOMException('Export cancelled.', 'AbortError');
    const blob = await exportMapVideo({ canvas: output, fps, frames,
      draw: frame => renderVideoFrame(output.getContext('2d'), output.width, output.height, snapshot, frame / fps, media),
      audio: mixed ? { layers: [{ buffer: mixed, start: 0, source: 0, duration, volume: 1 }] } : null,
      cancelled: () => !exporting,
      progress: frame => { $('#vExportProgress').value = frame; $('#vExportStatus').textContent = `Rendering frame ${frame} of ${frames}…`; },
    });
    if (!exporting) throw new DOMException('Export cancelled.', 'AbortError');
    download(blob, fileName() + '.webm'); $('#vExportStatus').textContent = 'Your complete film has been exported.'; notify('Video exported with its templates, effects, and audio.');
  } catch (error) { $('#vExportStatus').textContent = error.name === 'AbortError' ? 'Export cancelled. Your project is unchanged.' : 'Export failed: ' + error.message; }
  finally { exporting = false; busy = false; $('#vExportStart').disabled = false; $('#vExportClose').textContent = 'Close'; updateControls(); await requestDraw(); }
}
async function snapshot() {
  if (!canEdit() || !project.clips.length) return;
  pause(); busy = true; updateControls();
  try {
    await drawing;
    const output = document.createElement('canvas'); output.width = project.width; output.height = project.height;
    await renderVideoFrame(output.getContext('2d'), output.width, output.height, project, time, media);
    const blob = await new Promise(resolve => output.toBlob(resolve, 'image/png'));
    if (!blob) throw Error('This frame could not be saved.');
    download(blob, `${fileName()}-${Math.round(time * project.fps)}.png`); notify('Film frame saved as PNG.');
  } catch (error) { notify(error.message); }
  finally { busy = false; updateControls(); }
}
async function demo() {
  if (!canEdit()) return;
  const files = await Promise.all(['map-documentary-preview.png','map-field-troops.png'].map(async name => {
    const response = await fetch('assets/' + name); if (!response.ok) throw Error('The example image could not load.');
    return new File([await response.blob()], name, { type: 'image/png' });
  }));
  await importFiles(files);
  if (!project.clips.length) return;
  checkpoint(); selection = applyFilmTheme(project, 'documentary').id;
  const photo = project.media.find(asset => asset.name === 'map-field-troops.png');
  project.layers.push(makeTemplateLayer('historical-portrait', 4.2, project, { mediaId: photo.id, text: 'Behind the front line', subtitle: 'A closer look at the people in the story' }));
  time = 1.5; commit('Example ready. Play the film or choose a template to make it your own.');
}
$('#vCategory').innerHTML = CATEGORIES.map(([id, name]) => `<option value="${id}">${name}</option>`).join('') + '<option value="all">All templates</option>';
$('#vFilmLook').innerHTML = Object.entries(LOOKS).map(([id, look]) => `<option value="${id}">${look.name}</option>`).join('');
for (const [id, icon, label] of [['vUndo','undo','Undo (Ctrl/Cmd+Z)'],['vRedo','redo','Redo (Ctrl/Cmd+Shift+Z)'],['vNew','newProject','New project'],['vSettingsButton','settings','Canvas settings'],['vOpen','open','Open project'],['vSave','save','Save project'],['vExport','export','Export video'],['vStart','firstFrame','First frame'],['vPrev','previousFrame','Previous frame'],['vPlay','play','Play'],['vNext','nextFrame','Next frame'],['vEnd','lastFrame','Last frame'],['vLoop','loop','Loop playback'],['vFullscreen','fullscreen','Show preview fullscreen'],['vSnapshot','snapshot','Save current frame as PNG'],['vSplit','split','Split selected clip'],['vFitTimeline','fitTimeline','Fit timeline']]) setIconButton($('#' + id), icon, label);
const settingsPanel = $('#vSettingsPanel');
const settingsTabs = [...settingsPanel.querySelectorAll('[role=tab]')], settingsPages = [...settingsPanel.querySelectorAll('[role=tabpanel]')];
function activateSettings(index) {
  settingsTabs.forEach((tab, i) => { tab.setAttribute('aria-selected',String(i===index)); tab.tabIndex = i === index ? 0 : -1; settingsPages[i].hidden = i !== index; });
}
settingsTabs.forEach((tab, index) => {
  tab.onclick = () => activateSettings(index);
  tab.onkeydown = event => {
    if (!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? settingsTabs.length - 1 : (index + (['ArrowDown','ArrowRight'].includes(event.key) ? 1 : -1) + settingsTabs.length) % settingsTabs.length;
    activateSettings(next); settingsTabs[next].focus();
  };
});
$('#vSettingsButton').onclick = () => { if (!canEdit()) return; pause(); settingsPanel.showModal(); $('#vSettingsButton').setAttribute('aria-expanded','true'); };
$('#vSettingsClose').onclick = $('#vSettingsDone').onclick = () => settingsPanel.close();
settingsPanel.addEventListener('close', () => $('#vSettingsButton').setAttribute('aria-expanded','false'));
settingsPanel.addEventListener('click', event => { if (event.target === settingsPanel) { const box = settingsPanel.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) settingsPanel.close(); } });
const formatChoices = document.createElement('div'); formatChoices.className = 'ff-setting-choices'; formatChoices.setAttribute('role','group'); formatChoices.setAttribute('aria-label','Canvas size');
for (const option of $('#vSize').options) {
  const [width,height] = option.value.split(',').map(Number), scale = 58 / Math.max(width,height), button = document.createElement('button');
  button.type = 'button'; button.dataset.value = option.value;
  button.innerHTML = `<div class="ff-format-demo" aria-hidden="true"><i style="width:${width*scale}px;height:${height*scale}px"><span>VIDEO</span></i></div><span>${esc(option.textContent)}</span>`;
  button.onclick = () => { $('#vSize').value = option.value; $('#vSize').dispatchEvent(new Event('change',{bubbles:true})); };
  formatChoices.append(button);
}
$('#vSize').closest('label').after(formatChoices); $('#vSize').classList.add('ff-preview-select'); $('#vSize').tabIndex = -1;
function updateFormatChoices() { for (const button of document.querySelectorAll('#vSettingsPanel .ff-setting-choices button')) button.setAttribute('aria-pressed',String(button.dataset.value === `${project.width},${project.height}`)); }
settingsPanel.addEventListener('toggle', updateFormatChoices);
$('#vTemplatesTab').onclick = () => libraryTab('templates'); $('#vMediaTab').onclick = () => libraryTab('media');
$('.v-library-tabs').onkeydown = event => {
  if (['ArrowRight','ArrowLeft','Home','End'].includes(event.key)) { event.preventDefault(); const templates = event.key === 'Home' || event.key !== 'End' && $('#vMediaTab').getAttribute('aria-selected') === 'true'; libraryTab(templates ? 'templates' : 'media'); $(templates ? '#vTemplatesTab' : '#vMediaTab').focus(); }
};
$('#vCategory').onchange = $('#vSearch').oninput = renderTemplates;
$('#vDialogClose').onclick = () => $('#vTemplateDialog').close();
$('#vTemplateDialog').addEventListener('close', () => cancelAnimationFrame(previewFrame));
$('#vTemplateForm').onsubmit = addTemplate;
for (const selector of ['#vImport','#vEmptyImport','#vAddFiles']) $(selector).onclick = () => chooseFiles();
$('#vFiles').onchange = async event => { const files = [...event.target.files]; event.target.value = ''; await importFiles(files, importIntent); };
$('#vFiles').addEventListener('cancel', () => { reconnectId = null; importIntent = 'film'; });
$('#vDemo').onclick = () => demo().catch(error => notify(error.message));
$('#vDeselect').onclick = () => selectItem(null);
$('#vName').onchange = event => { if (!canEdit()) return; checkpoint(); project.name = event.target.value.trim().slice(0,100) || 'Untitled film'; commit(); };
$('#vSize').onchange = event => { if (!canEdit()) return; checkpoint(); [project.width, project.height] = event.target.value.split(',').map(Number); commit(); };
$('#vFps').onchange = event => { if (!canEdit()) return; checkpoint(); project.fps = +event.target.value; commit(); };
$('#vFilmLook').onchange = event => { if (!canEdit()) return; checkpoint(); project.look = event.target.value; commit(); };
$('#vAccent').onchange = event => { if (!canEdit()) return; checkpoint(); project.accent = event.target.value; commit(); };
$('#vBackground').onchange=event=>{if(!canEdit())return;checkpoint();project.background=event.target.value;commit();};
$('#vNew').onclick = () => { if (!canEdit()) return; checkpoint(); project = newVideoProject(); selection = null; time = 0; timelineAutoFit = true; commit('New film created. Undo can restore the previous film.'); };
for (const [selector, direction] of [['#vUndo','undo'],['#vRedo','redo']]) $(selector).onclick = () => {
  if (!canEdit()) return;
  const from = direction === 'undo' ? undo : redo, to = direction === 'undo' ? redo : undo;
  if (!from.length) return; pause(); to.push(clone(project)); project = from.pop(); if(!selected())selection=null; commit();
};
$('#vDelete').onclick = () => { if (!selected() || !canEdit()) return; checkpoint(); project.clips = project.clips.filter(item => item.id !== selection); project.layers = project.layers.filter(item => item.id !== selection); selection = null; commit('Item removed. Your source file is unchanged.'); };
$('#vDuplicate').onclick = () => {
  const item = selected(); if (!item || !canEdit()) return;
  checkpoint(); const copy = { ...item, id: uid() };
  if (isClip(item)) project.clips.splice(project.clips.indexOf(item) + 1, 0, copy);
  else { copy.start += copy.duration; project.layers.push(copy); }
  selection = copy.id; commit('Item duplicated.');
};
$('#vSplit').onclick = () => { if (!canEdit()) return; try { const snapshot = clone(project), right = splitClip(project, selection, time); pause(); undo.push(snapshot); redo = []; selection = right.id; commit('Clip split. Source file unchanged.'); } catch (error) { notify(error.message); } };
$('#vPlay').onclick = play; $('#vStart').onclick = () => { if (!canEdit()) return; pause(); setTime(0); }; $('#vEnd').onclick = () => { if (!canEdit()) return; pause(); setTime(durationOf(project)); };
$('#vPrev').onclick = () => { if (canEdit()) { pause(); setTime(time - 1 / project.fps); } };
$('#vNext').onclick = () => { if (canEdit()) { pause(); setTime(time + 1 / project.fps); } };
$('#vLoop').onclick = () => { loopPlayback = !loopPlayback; $('#vLoop').setAttribute('aria-pressed',String(loopPlayback)); $('#vLoop').title = `Loop playback: ${loopPlayback ? 'On' : 'Off'}`; };
$('#vCurrentTime').onchange = event => { if (canEdit()) { pause(); setTime(+event.target.value); } };
$('#vSeek').oninput = event => { if (!canEdit()) return; pause(); setTime(+event.target.value); };
const timelineScroll = $('#vTimelineScroll');
let scrub = null;
function seekFromPointer(event) {
  const bounds = $('#vRuler').getBoundingClientRect();
  setTime((event.clientX - (scrub?.offset || 0) - bounds.left) / +$('#vTimelineZoom').value);
}
function finishScrub(event) {
  if (!scrub || event.pointerId !== scrub.pointerId) return;
  const pointerId = scrub.pointerId; scrub = null;
  timelineScroll.classList.remove('v-scrubbing');
  if (timelineScroll.hasPointerCapture(pointerId)) timelineScroll.releasePointerCapture(pointerId);
}
timelineScroll.addEventListener('pointerdown', event => {
  if (!canEdit() || event.button !== 0 || !event.isPrimary || event.target.closest('.v-clip,.v-timeline-labels')) return;
  const handle = event.target.closest('#vPlayhead'), bounds = $('#vRuler').getBoundingClientRect();
  if (!handle && event.clientX < bounds.left) return;
  event.preventDefault(); pause();
  scrub = { pointerId: event.pointerId, offset: handle ? event.clientX - bounds.left - time * +$('#vTimelineZoom').value : 0 };
  timelineScroll.setPointerCapture(event.pointerId);
  timelineScroll.classList.add('v-scrubbing');
  $('#vPlayhead').focus({ preventScroll: true });
  seekFromPointer(event);
});
timelineScroll.addEventListener('pointermove', event => {
  if (scrub && event.pointerId === scrub.pointerId) {
    if (!canEdit()) { finishScrub(event); return; }
    event.preventDefault(); seekFromPointer(event);
  }
});
timelineScroll.addEventListener('pointerup', event => {
  if (scrub && event.pointerId === scrub.pointerId) { if (canEdit()) seekFromPointer(event); finishScrub(event); }
});
timelineScroll.addEventListener('pointercancel', finishScrub);
timelineScroll.addEventListener('lostpointercapture', finishScrub);
$('#vPlayhead').addEventListener('keydown', event => {
  if (!canEdit() || !['Home','End'].includes(event.key)) return;
  event.preventDefault(); pause(); setTime(event.key === 'Home' ? 0 : durationOf(project));
});
function zoomTimeline(value, pointerX = null) {
  const viewport = timelineScroll.getBoundingClientRect(), ruler = $('#vRuler').getBoundingClientRect();
  const contentLeft = viewport.left + trackLabelWidth();
  const playheadX = ruler.left + time * renderedTimelineScale;
  const anchorX = pointerX === null ? (playheadX >= contentLeft && playheadX <= viewport.right ? playheadX : (contentLeft + viewport.right) / 2) : clamp(pointerX, contentLeft, viewport.right);
  const anchorTime = Math.max(0, (anchorX - ruler.left) / renderedTimelineScale);
  timelineAutoFit = false;
  $('#vTimelineZoom').value = clamp(value, +$('#vTimelineZoom').min, +$('#vTimelineZoom').max);
  renderTimeline();
  timelineScroll.scrollLeft += $('#vRuler').getBoundingClientRect().left + anchorTime * renderedTimelineScale - anchorX;
  setTime(time);
}
$('#vTimelineZoom').oninput = () => zoomTimeline(+$('#vTimelineZoom').value);
$('#vFitTimeline').onclick = () => { timelineAutoFit = true; renderTimeline(); timelineScroll.scrollLeft = 0; setTime(time); };
timelineScroll.addEventListener('wheel', event => {
  if (!(event.ctrlKey || event.metaKey) || !event.deltaY || event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
  event.preventDefault(); event.stopPropagation();
  const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? timelineScroll.clientHeight : 1);
  zoomTimeline(renderedTimelineScale * Math.exp(-delta * .002), event.clientX);
}, { passive: false });
$('#vFullscreen').onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await $('.v-editor').requestFullscreen(); } catch { notify('Fullscreen is unavailable in this browser.'); } };
document.addEventListener('fullscreenchange', () => { const active = document.fullscreenElement === $('.v-editor'); setIconButton($('#vFullscreen'), active ? 'exitFullscreen' : 'fullscreen', active ? 'Exit fullscreen' : 'Show preview fullscreen'); $('#vFullscreen').setAttribute('aria-pressed',String(active)); });
$('#vSave').onclick = () => { if (!canEdit()) return; download(new Blob([JSON.stringify(project,null,2)], { type: 'application/json' }), fileName() + '.framevideo.json'); notify('Project backup saved. Keep your original media files for reconnecting on another device.'); };
$('#vOpen').onclick = () => { if (canEdit()) $('#vProjectFile').click(); };
$('#vProjectFile').onchange = async event => { const file = event.target.files[0]; event.target.value = ''; await openProject(file); };
$('#vSnapshot').onclick = snapshot;
$('#vExport').onclick = () => { if (!canEdit()) return; pause(); $('#vExportStatus').textContent = `${formatTime(durationOf(project))} · ${project.fps} FPS · WebM with audio when present`; $('#vExportProgress').value = 0; $('#vExportDialog').showModal(); };
$('#vExportStart').onclick = exportFilm;
$('#vExportClose').onclick = () => { if (exporting) { exporting = false; $('#vExportStatus').textContent = 'Cancelling export…'; } else if (!busy) $('#vExportDialog').close(); };
$('#vExportDialog').addEventListener('cancel', event => { if (busy) { event.preventDefault(); exporting = false; } });
window.addEventListener('keydown', event => {
  if (!canEdit() || document.querySelector('dialog[open]') || ['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); $(event.shiftKey ? '#vRedo' : '#vUndo').click(); }
  else if (event.code === 'Space') { event.preventDefault(); void play(); }
  else if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); $('#vDelete').click(); }
  else if (['ArrowLeft','ArrowRight'].includes(event.key)) { event.preventDefault(); pause(); setTime(time + (event.key === 'ArrowRight' ? 1 : -1) / project.fps); }
});
for (const name of ['dragenter','dragover']) document.body.addEventListener(name, event => {
  if ([...event.dataTransfer.types].includes('Files')) { event.preventDefault(); $('#vDropZone').classList.add('v-dragging'); }
});
document.body.addEventListener('dragleave', event => { if (!event.relatedTarget) $('#vDropZone').classList.remove('v-dragging'); });
document.body.addEventListener('drop', event => {
  event.preventDefault(); $('#vDropZone').classList.remove('v-dragging'); const files = [...event.dataTransfer.files];
  void importFiles(files, $('#vTemplateDialog').open ? 'template' : 'film');
});
window.addEventListener('resize', () => renderTimeline());
window.addEventListener('pagehide', event => { pause(); cancelAnimationFrame(hoverFrame); cancelAnimationFrame(previewFrame); if (!event.persisted) media.dispose(); });
window.addEventListener('pageshow', event => { if (event.persisted) { render(); renderTemplates(); } });
Promise.all([sample.decode(), samplePhoto.decode()]).then(renderTemplates).catch(() => {});
installCanvasZoom(canvas, $('.v-editor'));
canvasEditing=installVideoCanvasEditing({canvas,project:()=>project,selected,time:()=>time,playing:()=>playing||startingPlayback,canEdit,pause,select:selectItem,
  draw:()=>void requestDraw(),redrawInspector:renderInspector,commit,
  beginHistory:()=>{const token={undo:[...undo],redo:[...redo]};checkpoint();return token;},
  cancelHistory:token=>{undo=token.undo;redo=token.redo;updateControls();},
});
mergePreviewToolbar($('.v-editor'));
installPortraitPreview(canvas);
async function boot() {
  busy = true; updateControls();
  try {
    await store.open(); storageReady = true;
    const saved = await store.read('projects', 'active');
    if (saved) {
      project = validateGraphics(validateVideoProject(saved));
      for (const asset of project.media) {
        const record = await store.read('media', asset.id);
        if (record) try { await media.load(record); } catch { /* Missing sources remain reconnectable. */ }
      }
    }
    $('#vSaveState').textContent = 'Saved in this browser';
  } catch (error) { storageMessage = 'Save a project backup'; $('#vSaveState').textContent = storageMessage; notify('Browser restore unavailable. Keep project backups and original files.'); }
  finally { busy = false; render(); renderTemplates(); document.body.dataset.videoReady = 'true'; }
  if (missingSources().length) { libraryTab('media'); notify('Upload your original files to reconnect missing media.'); }
}
void boot();
