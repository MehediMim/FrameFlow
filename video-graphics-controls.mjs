import { normalizeGraphic, normalizeTypography, TYPE_FONTS } from './video-graphics-data.mjs';
import { graphicDataFor } from './video-graphics.mjs';
import { legacyTextStyle } from './video-appearance.mjs';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function graphicControls(preset, item = preset) {
  if (!preset?.graphicType) {
    if(preset?.kind!=='overlay')return '';
    const style=legacyTextStyle(preset,item),input=(key,label,type='number',extra='')=>`<label>${label}<input data-type="${key}" type="${type}" value="${esc(style[key])}" ${extra}></label>`;
    return '<details data-graphic-style><summary>Text & colors</summary><div class="v-graphic-style">'
      +`<label>Font<select data-type="fontFamily">${TYPE_FONTS.map(font=>`<option ${font===style.fontFamily?'selected':''}>${font}</option>`).join('')}</select></label>`
      +input('fontSize','Text size','number','min="14" max="160" step="1"')
      +`<label>Weight<select data-type="fontWeight">${[400,600,700,900].map(weight=>`<option ${weight===style.fontWeight?'selected':''}>${weight}</option>`).join('')}</select></label>`
      +`<label>Alignment<select data-type="align">${['left','center','right'].map(align=>`<option ${align===style.align?'selected':''}>${align}</option>`).join('')}</select></label>`
      +input('textColor','Text color','color')+input('subtitleColor','Description color','color')+input('backgroundColor','Background color','color')
      +input('backgroundOpacity','Background opacity','range','min="0" max="1" step="0.01"')
      +input('lineHeight','Line spacing','number','min="1" max="2" step="0.01"')
      +'</div></details><p data-graphic-error class="v-danger" role="alert" hidden></p>';
  }
  const g = normalizeGraphic(item.graphic || preset.graphic), t = normalizeTypography(item.typography || preset.typography);
  const input = (group,key,label,type='number',extra='') => `<label>${label}<input data-${group}="${key}" type="${type}" value="${esc((group==='graphic'?g:t)[key])}" ${type==='number'&&!extra.includes('step=')?'step="any"':''} ${extra}></label>`;
  const check = (group,key,label) => `<label class="v-graphic-check"><input data-${group}="${key}" type="checkbox" ${(group==='graphic'?g:t)[key]?'checked':''}> ${label}</label>`;
  const select = (key,label,values) => `<label>${label}<select data-type="${key}">${values.map(value=>`<option value="${value}" ${String(t[key])===String(value)?'selected':''}>${value}</option>`).join('')}</select></label>`;
  let content = '<div class="v-graphic-controls">';
  if (preset.dataHint) content += `<label>Template data<textarea data-graphic="rows" class="v-data-input" rows="7" maxlength="24000" spellcheck="false">${esc(g.rows)}</textarea><small>${esc(preset.dataHint)}</small></label><label class="v-csv-picker">Import CSV / TSV<input data-csv type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values"></label>`;
  if (preset.linkHint) content += `<label>Connections<textarea data-graphic="links" class="v-data-input" rows="5" maxlength="12000" spellcheck="false">${esc(g.links)}</textarea><small>${esc(preset.linkHint)}</small></label>`;
  if (preset.graphicType==='counter') content += `<div class="v-two">${input('graphic','from','Start value')}${input('graphic','to','End value')}</div>${['ring','progress'].includes(preset.graphicDesign)?input('graphic','maximum','Ring / bar maximum','number','min="0.0001" step="any"'):''}<div class="v-two">${input('graphic','prefix','Prefix','text','maxlength="20"')}${input('graphic','suffix','Suffix','text','maxlength="20"')}</div>${input('graphic','decimals','Decimal places','number','min="0" max="4" step="1"')}`;
  content += input('graphic','revealSeconds','Animation duration · seconds','number','min="0.2" max="60" step="0.1"');
  if (preset.graphicDesign==='karaoke') content += '<p>Words highlight evenly across this duration. Match it to your narration using the timeline.</p>';
  if (preset.graphicType==='chart') content += check('graphic','showValues','Show values')+check('graphic','showLegend','Show legend');
  if (preset.graphicType==='diagram'&&['sankey','pyramid','funnel'].includes(preset.graphicDesign)) content += check('graphic','showValues','Show values');
  content += '<details data-graphic-style><summary>Text & colors</summary><div class="v-graphic-style">'+select('fontFamily','Font',TYPE_FONTS);
  if (['typography','document'].includes(preset.graphicType)) content += input('type','fontSize','Font size','number','min="14" max="160"');
  if (preset.graphicType==='typography') content += select('fontWeight','Weight',[400,600,700,900])+select('align','Alignment',['left','center','right'])+input('type','lineHeight','Line spacing','number','min="1" max="2" step="0.05"')+check('type','uppercase','Uppercase');
  content += input('type','textColor','Text color','color');
  if (preset.graphicType!=='typography') content += input('type','backgroundColor',preset.graphicType==='document'?'Paper color':'Panel color','color');
  if (preset.graphicType!=='typography') content += input('type','backgroundOpacity','Panel opacity','range','min="0" max="1" step="0.01"');
  if (preset.graphicDesign==='outlined') content += input('type','outlineWidth','Outline width','number','min="0" max="8" step="0.5"');
  return content+'</div></details><p data-graphic-error class="v-danger" role="alert" hidden></p></div>';
}
export function readGraphicControls(root,preset,base=preset) {
  if (!preset?.graphicType) {
    if(preset?.kind!=='overlay')return {};
    const typography=legacyTextStyle(preset,base);
    root.querySelectorAll('[data-type]').forEach(input=>{typography[input.dataset.type]=['number','range'].includes(input.type)?Number(input.value):input.value;});
    return {typography:normalizeTypography(typography)};
  }
  const graphic={...(base.graphic||preset.graphic)},typography={...(base.typography||preset.typography)};
  root.querySelectorAll('[data-graphic],[data-type]').forEach(input=>{
    const target=input.hasAttribute('data-graphic')?graphic:typography,key=input.dataset.graphic||input.dataset.type;
    target[key]=input.type==='checkbox'?input.checked:['number','range'].includes(input.type)?Number(input.value):input.value;
  });
  const result={graphic:normalizeGraphic(graphic),typography:normalizeTypography(typography)};
  if(graphic.rows?.length>24000||graphic.links?.length>12000)throw Error('Use up to 24,000 data characters and 12,000 connection characters per template. Split larger datasets across templates.');
  graphicDataFor(preset,result.graphic);return result;
}
export function graphicError(root,error) {
  const target=root.querySelector('[data-graphic-error]');if(target){target.textContent=error?.message||'';target.hidden=!error;}
}
export function bindGraphicFiles(root) {
  root.querySelectorAll('[data-csv]').forEach(input=>input.onchange=async()=>{
    const file=input.files[0];if(!file)return;
    try {
      if(file.size>1000000)throw Error('Use a CSV or TSV file smaller than 1 MB.');
      const value=(await file.text()).replace(/^\uFEFF/,'');if(value.length>24000)throw Error('Use up to 24,000 data characters per template. Split this dataset across templates.');
      const target=root.querySelector('[data-graphic="rows"]');target.value=value;target.dispatchEvent(new Event('change',{bubbles:true}));
    } catch(error){graphicError(root,error);}finally{input.value='';}
  });
}
