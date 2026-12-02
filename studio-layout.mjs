export function installPortraitPreview(canvas) {
  const area=canvas.closest('.stage-area,.sc-stage,.v-stage');
  const workspace=canvas.closest('.workspace,.sc-workspace,.v-workspace');
  const timeline=workspace?.nextElementSibling;
  if(!area||!workspace||!timeline?.matches('.timeline,.sc-timeline,.v-timeline'))return;
  // Keep the existing workspace ancestry and event listeners in both layouts.
  const layout=document.createElement('div');layout.className='ff-editor-layout';
  workspace.before(layout);layout.append(workspace,timeline);

  const update=()=>layout.classList.toggle('ff-portrait-layout',canvas.height>canvas.width);
  new MutationObserver(update).observe(canvas,{attributes:true,attributeFilter:['width','height']});
  update();
}
export function mergePreviewToolbar(root) {
  const bar=root?.querySelector('.stagebar,.v-preview-bar'),transport=root?.querySelector('.transport,.v-transport');
  if(!bar||!transport)return;
  const actions=bar.querySelector('.v-preview-actions')||bar.querySelector(':scope > div'),metadata=bar.querySelector(':scope > span,#vCanvasInfo'),time=transport.querySelector('.time,#vTime');
  if(!actions)return;
  const status=document.createElement('div');status.className='ff-playback-status';
  if(time){time.before(status);status.append(time);}
  else transport.prepend(status);
  if(metadata)status.append(metadata);
  actions.classList.add('ff-preview-actions');actions.setAttribute('role','group');actions.setAttribute('aria-label','Preview controls');
  transport.append(actions);transport.classList.add('ff-preview-toolbar');
  bar.remove();
}
