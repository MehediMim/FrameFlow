// Map Studio controls, dialogs, and preview layout.
import { interfaceIcon, setIconButton } from './interface-icons.mjs';
import { THEMES } from './map-engine.mjs?v=shape-sizing-1';
export const CANVAS_SIZES = [['1280,720','Landscape · 1280 × 720'],['1920,1080','Full HD · 1920 × 1080'],['1080,1920','Portrait · 1080 × 1920'],['1080,1080','Square · 1080 × 1080']];
const esc = v => String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Keep the native controls as the source of truth for loading, undo and saving.
function installSettingPreviews(panel) {
  const add = (id, preview) => {
    const select = document.getElementById(id);
    if (!select) return;
    const label = select.closest('label');
    const group = document.createElement('div');
    group.className = 'ff-setting-choices';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label.firstChild.textContent.trim());
    const update = () => {
      const options = [...select.options];
      if (group.children.length !== options.length) {
        group.replaceChildren(...options.map(option => {
          const button = document.createElement('button');
          button.type = 'button';button.dataset.value = option.value;
          button.innerHTML = preview(option) + `<span>${esc(option.textContent)}</span>`;
          button.onclick = () => { select.value = option.value;select.dispatchEvent(new Event('change', { bubbles: true }));update(); };
          return button;
        }));
      }
      for (const button of group.children) button.setAttribute('aria-pressed', String(button.dataset.value === select.value));
    };
    label.after(group);select.classList.add('ff-preview-select');select.tabIndex = -1;
    // Programmatic value updates do not emit change events. Refresh on open,
    // undo and other edits, including options populated after initial setup.
    select.addEventListener('change', update);
    new MutationObserver(update).observe(select, { childList: true });
    panel.addEventListener('click', update);
    panel.addEventListener('toggle', update);
    panel.addEventListener('focusin', update);
    update();
  };
  add('mSize', option => {
    const [w,h] = option.value.split(',').map(Number), scale = 58 / Math.max(w,h);
    return `<div class="ff-format-demo" aria-hidden="true"><i style="width:${w*scale}px;height:${h*scale}px"><span>MAP</span></i></div>`;
  });
  const mapDemo = (theme, mode = 'modern') => {
    const land = theme.land || ['#9db68c'];
    return `<svg class="ff-map-demo" viewBox="0 0 180 90" aria-hidden="true"><rect width="180" height="90" fill="${esc(mode === 'blank' ? '#eef1ec' : theme.ocean)}"/>${mode === 'blank' ? '' : `<g stroke="${esc(theme.border)}" stroke-width="1"><path fill="${esc(land[0])}" d="M0 12L39 7 62 24 53 45 28 51 0 38Z"/><path fill="${esc(land[1] || land[0])}" d="M62 24L97 12 113 33 95 58 53 45Z"/><path fill="${esc(land[2] || land[0])}" d="M28 51L53 45 75 67 64 90H43Z"/><path fill="${esc(land[3] || land[0])}" d="M113 33L153 20 180 34V75L143 69 95 58Z"/></g><path d="M30 31Q83 12 142 50" fill="none" stroke="${esc(theme.pillText || '#fff')}" stroke-width="2" stroke-dasharray="4 4"/><circle cx="142" cy="50" r="4" fill="${esc(theme.pillText || '#fff')}"/>`}</svg>`;
  };
  add('mTheme', option => mapDemo(THEMES[option.value] || THEMES.earth));
}
export function settingsSection(title, content, { collapsible = false, open = true } = {}) {
  return collapsible
    ? `<details class="ff-settings-section"${open ? ' open' : ''}><summary>${esc(title)}</summary><div class="ff-settings-fields">${content}</div></details>`
    : `<section class="ff-settings-section"><h3>${esc(title)}</h3><div class="ff-settings-fields">${content}</div></section>`;
}
function arrangeSettings(panel, prefix) {
  const heading = panel.querySelector(':scope > .section-title');
  const close = heading?.querySelector('button');
  if (!heading) return;
  const title = document.createElement('h2');
  title.id = `${prefix}SettingsTitle`;title.textContent = 'Canvas settings';
  heading.replaceChildren(title);if(close){close.setAttribute('aria-label','Close canvas settings');heading.append(close);}
  panel.setAttribute('aria-labelledby', title.id);
  const body = document.createElement('div');body.className = 'ff-settings-body';
  if (prefix === 'sc') body.append(document.getElementById('scSettings'));
  else {
    const section = (name, nodes) => {
      const holder = document.createElement('div');holder.innerHTML = settingsSection(name, '');
      const group = holder.firstElementChild;
      for (const node of nodes) if(node) group.querySelector('.ff-settings-fields').append(node);
      body.append(group);
      return group;
    };
    const control = id => document.getElementById(id)?.closest('label');
    const size = control(`${prefix}Size`);
    const timing = document.getElementById(`${prefix}Fps`)?.closest('.two');
    const pages=[section('Canvas & playback', [size, timing])];
    if(prefix === 'm') {
      pages.push(section('Base map',[document.getElementById('mBaseMapSettings')]));
      pages.push(section('Map appearance', [control('mTheme'), control('mImagery'), document.getElementById('mMapDetailsBox'), control('mGrat'), document.getElementById('mTextureSlot'), document.getElementById('mTerrainBox')]));
      pages.push(section('Labels', [document.getElementById('mAtlasLabels'), document.getElementById('mLabelStyle')]));
      pages.push(section('Country details', [document.getElementById('mAreaBox')]));
      pages.push(section('Sunlight', [document.getElementById('mLightingBox')]));
      panel.classList.add('ff-organized');
      const nav=document.createElement('div');nav.className='ff-settings-nav';nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Settings categories');nav.setAttribute('aria-orientation','vertical');
      const activate=index=>pages.forEach((page,i)=>{
        const tab=nav.children[i];page.hidden=i!==index;tab.setAttribute('aria-selected',String(i===index));tab.tabIndex=i===index?0:-1;
      });
      pages.forEach((page,i)=>{
        const tab=document.createElement('button');tab.type='button';tab.textContent=page.querySelector('h3').textContent;
        tab.id=`${prefix}SettingsTab${i}`;tab.setAttribute('role','tab');tab.setAttribute('aria-controls',`${prefix}SettingsPage${i}`);
        page.id=`${prefix}SettingsPage${i}`;page.setAttribute('role','tabpanel');page.setAttribute('aria-labelledby',tab.id);page.tabIndex=0;
        tab.onclick=()=>activate(i);
        tab.onkeydown=e=>{if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?pages.length-1:(i+(['ArrowDown','ArrowRight'].includes(e.key)?1:-1)+pages.length)%pages.length;activate(next);nav.children[next].focus();};
        nav.append(tab);
      });
      const content=document.createElement('div');content.className='ff-settings-pages';content.append(...pages);body.append(nav,content);activate(0);
    }
  }
  heading.after(body);
  if(prefix === 'm') installSettingPreviews(panel);
  const footer = document.createElement('div');footer.className = 'ff-settings-footer';
  const note = document.createElement('span');note.textContent = 'Changes apply immediately';
  const done = document.createElement('button');done.type = 'button';done.className = 'primary';done.textContent = 'Done';done.addEventListener('click',()=>panel.close());
  footer.append(note,done);panel.append(footer);
}
export function confirmStudio(message, title = 'Create new project', accept = 'Create project') {
  return new Promise(resolve => {
    const d = document.createElement('dialog'); d.className='ff-dialog ff-confirm';
    d.innerHTML=`<h2>${esc(title)}</h2><p>${esc(message)}</p><div class="ff-dialog-actions"><button data-no autofocus>Cancel</button><button data-yes class="primary">${esc(accept)}</button></div>`;
    d.setAttribute('aria-label',title); document.body.append(d); let accepted=false;
    d.querySelector('[data-no]').onclick=()=>d.close();
    d.querySelector('[data-yes]').onclick=()=>{accepted=true;d.close()};
    d.addEventListener('close',()=>{d.remove();resolve(accepted)},{once:true}); d.showModal();
  });
}
export function alertStudio(message) {
  const d=document.createElement('dialog');d.className='ff-dialog';d.setAttribute('aria-label','Project message');
  d.innerHTML=`<h2>Project message</h2><p>${esc(message)}</p><button autofocus>Close</button>`;
  document.body.append(d);d.querySelector('button').onclick=()=>d.close();d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();
}
export function exportMarkup({width,height,fps,frames,progressId,statusId,audio=true}) {
  return `<h2>Export video</h2><p class="ff-export-meta">${width} × ${height} · ${fps} FPS · ${(frames/fps).toFixed(2)} seconds · WebM</p><p>Every frame is encoded in order. Keep this window open until the download starts.</p>${audio?'<p class="ff-export-note">Retained audio parts are included with your volume and mute settings.</p>':''}<progress aria-label="Export progress" id="${progressId}" max="${frames}" value="0"></progress><p role="status" aria-live="polite" id="${statusId}">Preparing…</p>`;
}
// Preview zoom only: never change the canvas resolution, camera or exported pixels.
export function installCanvasZoom(canvas,root) {
  if(!canvas||!root||root.querySelector('[data-preview-zoom]'))return;
  const area=canvas.closest('.stage-area,.sc-stage'),bar=root.querySelector('.stagebar');
  if(!area||!bar)return;
  let wrap=canvas.parentElement;
  if(wrap===area){wrap=document.createElement('div');canvas.before(wrap);wrap.append(canvas);}
  wrap.classList.add('ff-zoom-wrap');area.classList.add('ff-zoom-area');canvas.classList.add('ff-zoom-canvas');
  const controls=document.createElement('div');controls.className='canvas-zoom';controls.dataset.previewZoom='';controls.setAttribute('role','group');controls.setAttribute('aria-label','Preview zoom');
  controls.innerHTML='<button type="button" data-zoom="out" title="Zoom out" aria-label="Zoom out">−</button><span data-zoom-label>Fit</span><button type="button" data-zoom="in" title="Zoom in" aria-label="Zoom in">+</button><button type="button" data-zoom="actual">100%</button><button type="button" data-zoom="fit">Fit all</button>';
  for (const [key,icon,label] of [['out','pullBack','Zoom out'],['in','pushIn','Zoom in'],['actual','actualSize','Actual size (100%)'],['fit','fitCanvas','Fit canvas in preview']]) setIconButton(controls.querySelector(`[data-zoom="${key}"]`),icon,label);
  const actions=bar.querySelector(':scope > div:last-of-type');
  (actions||bar).append(controls);
  const fullscreen=bar.querySelector('#mapFullscreen,#pFullscreen,[data-action="fullscreen"]');
  if(fullscreen)controls.append(fullscreen);
  let scale=1,mode='fit';
  function update(){
    const aw=area.clientWidth,ah=area.clientHeight;if(!aw||!ah)return;
    if(mode==='fit')scale=Math.max(.05,Math.min((aw-48)/canvas.width,(ah-48)/canvas.height));
    const w=canvas.width*scale,h=canvas.height*scale;
    canvas.style.setProperty('width',w+'px','important');canvas.style.setProperty('height',h+'px','important');
    wrap.style.width=Math.max(aw,w+48)+'px';wrap.style.height=Math.max(ah,h+48)+'px';
    controls.querySelector('[data-zoom-label]').textContent=Math.round(scale*100)+'%';
  }
  function set(value){
    const x=(area.scrollLeft+area.clientWidth/2)/Math.max(1,area.scrollWidth),y=(area.scrollTop+area.clientHeight/2)/Math.max(1,area.scrollHeight);
    mode='manual';scale=Math.max(.05,Math.min(4,value));update();
    area.scrollLeft=Math.max(0,x*area.scrollWidth-area.clientWidth/2);area.scrollTop=Math.max(0,y*area.scrollHeight-area.clientHeight/2);
  }
  controls.addEventListener('click',e=>{const action=e.target.closest('[data-zoom]')?.dataset.zoom;
    if(action==='fit'){mode='fit';update();area.scrollLeft=area.scrollTop=0;}
    else if(action)set(action==='actual'?1:scale*(action==='in'?1.1:1/1.1));
  });
  area.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();e.stopImmediatePropagation();set(scale*(e.deltaY<0?1.1:1/1.1))}},{passive:false,capture:true});
  // Middle-button drag pans the preview without editing scene content.
  let pan=null;window.addEventListener('blur',()=>{pan=null});
  area.addEventListener('pointerdown',e=>{if(e.button!==1)return;e.preventDefault();e.stopImmediatePropagation();pan={x:e.clientX,y:e.clientY,l:area.scrollLeft,t:area.scrollTop};area.setPointerCapture(e.pointerId)},{capture:true});
  area.addEventListener('pointermove',e=>{if(!pan)return;e.preventDefault();e.stopImmediatePropagation();area.scrollLeft=pan.l-(e.clientX-pan.x);area.scrollTop=pan.t-(e.clientY-pan.y)},{capture:true});
  const end=e=>{if(!pan)return;pan=null;e.stopImmediatePropagation();if(area.hasPointerCapture(e.pointerId))area.releasePointerCapture(e.pointerId)};
  area.addEventListener('pointerup',end,true);area.addEventListener('pointercancel',end,true);
  new ResizeObserver(update).observe(area);
  let dimensions=canvas.width+','+canvas.height;
  new MutationObserver(()=>{const next=canvas.width+','+canvas.height;if(next!==dimensions){dimensions=next;update()}}).observe(canvas,{attributes:true,attributeFilter:['width','height']});
  window.addEventListener('resize',update);document.addEventListener('fullscreenchange',()=>requestAnimationFrame(update));update();
  return {update,set,get scale(){return scale},get mode(){return mode}};
}
function installPortraitPreview(canvas) {
  const area=canvas.closest('.stage-area,.sc-stage');
  const workspace=canvas.closest('.workspace,.sc-workspace');
  const timeline=workspace?.nextElementSibling;
  if(!area||!workspace||!timeline?.matches('.timeline,.sc-timeline'))return;
  // Keep the existing workspace ancestry and event listeners in both layouts.
  const layout=document.createElement('div');layout.className='ff-editor-layout';
  workspace.before(layout);layout.append(workspace,timeline);

  const update=()=>layout.classList.toggle('ff-portrait-layout',canvas.height>canvas.width);
  new MutationObserver(update).observe(canvas,{attributes:true,attributeFilter:['width','height']});
  update();
}
function mergePreviewToolbar(root) {
  const bar=root?.querySelector('.stagebar'),transport=root?.querySelector('.transport');
  if(!bar||!transport)return;
  const actions=bar.querySelector(':scope > div'),metadata=bar.querySelector(':scope > span'),time=transport.querySelector('.time');
  if(!actions)return;
  const status=document.createElement('div');status.className='ff-playback-status';
  if(time){time.before(status);status.append(time);}
  else transport.prepend(status);
  if(metadata)status.append(metadata);
  actions.classList.add('ff-preview-actions');actions.setAttribute('role','group');actions.setAttribute('aria-label','Preview controls');
  transport.append(actions);transport.classList.add('ff-preview-toolbar');
  bar.remove();
}
function install() {
  if(!document.getElementById('ffStudioStyles')){const css=document.createElement('link');css.id='ffStudioStyles';css.rel='stylesheet';css.href=new URL('./studio-ui.css',import.meta.url).href;document.head.append(css);}
  document.body.classList.add('ff-unified');
  const header=document.querySelector('body > header');
  for(const [id,anchor,mode] of [['mNew','mOpen','map']]){
    const b=document.getElementById(id),a=document.getElementById(anchor);
    if(b&&a){b.textContent='＋ New project';b.classList.add(`${mode}-only`);header.insertBefore(b,a)}
  }
  for(const [settings,newId,mode] of [['mSettingsButton','mNew','map']]){
    const b=document.getElementById(settings),n=document.getElementById(newId);
    if(b&&n){b.classList.add(mode+'-only');n.after(b);}
  }
  for(const [canvasId,rootId] of [['mCanvas','mapStudio']]){
    installCanvasZoom(document.getElementById(canvasId),document.getElementById(rootId));
    mergePreviewToolbar(document.getElementById(rootId));
  }
  for(const canvasId of ['mCanvas']){
    const canvas=document.getElementById(canvasId);
    const preview=canvas?.closest('main');
    if(!preview)continue;
    installPortraitPreview(canvas);
    preview.classList.add('ff-preview');
    const png=preview.querySelector('#snapshot,#mSnapshot,#pSnapshot,[data-action="png"]');
    if(png){png.textContent='PNG ↓';png.title='Download current frame as PNG';png.setAttribute('aria-label','Download current frame as PNG');}
    const button=preview.querySelector('#motionFullscreen,#mapFullscreen,#pFullscreen,[data-action="fullscreen"]');
    if(button){
      const update=()=>{const active=document.fullscreenElement===preview;setIconButton(button,active?'exitFullscreen':'fullscreen',active?'Exit fullscreen':'Show preview fullscreen',active?'Exit fullscreen (Esc or F)':'Show preview fullscreen (F)');button.setAttribute('aria-pressed',String(active));};
      document.addEventListener('fullscreenchange',update);update();
    }
  }
  for(const prefix of ['m']){
    const panel=document.getElementById(prefix+'SettingsPanel'),button=document.getElementById(prefix+'SettingsButton');
    if(!panel)continue;panel.classList.add('ff-dialog','ff-settings');panel.setAttribute('aria-label','Canvas settings');
    arrangeSettings(panel,prefix);
    if(button){button.textContent='⚙ Canvas settings';button.setAttribute('aria-controls',panel.id);button.setAttribute('aria-haspopup','dialog');}
  }
  for(const id of ['mModal'])document.getElementById(id)?.classList.add('ff-dialog');
  for(const [id,icon,label] of [['mUndo','undo','Undo (Ctrl/Cmd+Z)'],['mRedo','redo','Redo (Ctrl/Cmd+Shift+Z)'],['mNew','newProject','New project'],['mSettingsButton','settings','Canvas settings'],['mOpen','open','Open project'],['mSave','save','Save project'],['mExport','export','Export video'],['mGraticule','grid','Toggle grid lines'],['mSnapshot','snapshot','Download current frame as PNG'],['mSplit','split','Split selected item at playhead (S)'],['mFitTimeline','fitTimeline','Fit layers and camera keys in the timeline view']]) setIconButton(document.getElementById(id),icon,label);
  for(const el of document.querySelectorAll('.starter > .eyebrow,.starter > h3,.starter > p'))el.hidden=true;
  for(const el of document.querySelectorAll('.timeline-head > div > b'))el.textContent='Timeline';
  for(const label of document.querySelectorAll('.timeline-tools label')){
    const input=label.querySelector('input[type=range]');if(!input)continue;
    for(const node of [...label.childNodes])if(node.nodeType===3)node.remove();
    label.insertAdjacentHTML('afterbegin',interfaceIcon('pushIn'));label.title='Timeline zoom';input.setAttribute('aria-label','Timeline zoom');
  }
  for(const el of document.querySelectorAll('.transport > label')){const t=[...el.childNodes].find(n=>n.nodeType===3);if(t)t.textContent='TIME (s) ';}
  for(const el of document.querySelectorAll('.ruler-label > span'))el.textContent='SECONDS →';
  // Do not let editor shortcuts modify a project while any shared dialog is open.
  window.addEventListener('keydown',e=>{
    if(e.target.closest?.('.ff-settings-nav [role=tab]')&&['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    if(document.querySelector('dialog[open]'))e.stopImmediatePropagation();
  },true);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else queueMicrotask(install);
