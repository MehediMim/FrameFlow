import { OBJECT_ICONS } from './map-objects.mjs';
import { OBJECT_CATEGORIES,objectCategory } from './map-object-catalog.mjs';
import { OBJECT_VIEWS } from './map-object-view.mjs';
import { objectPreview } from './map-object-preview.mjs';
import { thumbnailMapObject,thumbnailMapPath,thumbnailMapRegion,drawThumbnailMapAsset,THUMBNAIL_MAP_PATHS } from './thumbnail-map-assets.mjs';

export function installThumbnailMapLibrary({getProject,addLayer,addLayers,toast}){
  const $=s=>document.querySelector(s),esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let kind='objects',limit=36,geo=null,regions=[],imported=[],loading=0;
  const helpers=()=>import('./thumbnail-map-import.mjs');
  $('#tMapObjectCategory').innerHTML='<option value="">All map objects</option>'+OBJECT_CATEGORIES.filter(([key])=>key!=='images').map(([key,name])=>`<option value="${key}">${esc(name)}</option>`).join('');
  $('#tMapObjectView').innerHTML=Object.entries(OBJECT_VIEWS).map(([key,name])=>`<option value="${key}">${esc(name)}</option>`).join('');
  function paint(button,type,extra){
    const c=button.querySelector('canvas');if(!c)return;const ctx=c.getContext('2d');ctx.translate(c.width/2,c.height/2);ctx.lineJoin='round';
    const p=getProject(),w=extra.w*p.width/100,h=extra.h*p.height/100,scale=Math.min((c.width-12)/w,(c.height-12)/h);
    drawThumbnailMapAsset(ctx,{type,...extra},{w:w*scale,h:h*scale},.3);
  }
  function render(){
    const search=$('#tMapAssetSearch').value.trim().toLowerCase(),category=$('#tMapObjectCategory').value,view=$('#tMapObjectView').value;
    let entries=kind==='objects'?Object.entries(OBJECT_ICONS).filter(([key])=>!['image','artwork','banner'].includes(key)&&(!category||objectCategory(key)===category)).map(([id,spec])=>({id,type:'mapObject',name:spec.label,extra:null}))
      :kind==='paths'?Object.entries(THUMBNAIL_MAP_PATHS).map(([id,spec])=>({id,type:'mapPath',name:spec.label,extra:thumbnailMapPath(id)}))
      :kind==='regions'?regions.map((feature,index)=>({id:String(index),type:'mapRegion',name:feature.name,feature}))
      :imported.map(entry=>({...entry,name:entry.extra.name}));
    entries=entries.filter(entry=>!search||(entry.name+' '+entry.id).toLowerCase().includes(search));
    const shown=entries.slice(0,limit),grid=$('#tMapAssets');
    $('#tMapAssetCount').textContent=entries.length?`${shown.length} of ${entries.length} ${kind==='project'?'map layers':kind}`:kind==='project'?'Load your saved map or choose a map project file.':kind==='regions'&&!geo?'Load countries to browse map regions.':'No matching assets. Try another search.';
    $('#tMapAssetMore').hidden=shown.length>=entries.length;
    grid.innerHTML=shown.map((entry,index)=>`<button type="button" data-map-asset="${esc(entry.id)}" data-map-index="${index}" title="Add ${esc(entry.name)}">${entry.type==='mapObject'?'<img width="112" height="112" alt="" loading="lazy">':entry.type==='image'?'<img width="112" height="112" alt="">':'<canvas width="160" height="110" aria-hidden="true"></canvas>'}<span>${esc(entry.name)}</span></button>`).join('');
    grid.querySelectorAll('[data-map-asset]').forEach(button=>{
      const entry=shown[Number(button.dataset.mapIndex)];
      let extra=entry.extra;
      if(entry.type==='mapObject')extra=extra||thumbnailMapObject(entry.id,view);
      else if(entry.feature)extra=thumbnailMapRegion(entry.feature,getProject());
      if(entry.type==='mapObject')button.querySelector('img').src=objectPreview(extra.glyph,extra.objectView);
      else if(entry.type==='image')button.querySelector('img').src=extra.source;
      else paint(button,entry.type,extra);
      button.onclick=()=>addLayer(entry.type,structuredClone(extra));
    });
  }
  async function countries(){
    const token=++loading;$('#tMapAssetCount').textContent='Loading map boundaries…';
    try{const H=await helpers(),next=await H.thumbnailRegionGeo();if(token!==loading)return;geo=next;regions=[...geo.hi.features].sort((a,b)=>a.name.localeCompare(b.name));
      $('#tMapRegionCountry').innerHTML='<option value="">Country outlines</option>'+regions.map(f=>`<option value="${esc(f.name)}">${esc(f.name)} · regions</option>`).join('');render();
    }catch(error){if(token===loading){$('#tMapAssetCount').textContent=error.message;toast(error.message);}}
  }
  async function loadProject(input){
    const token=++loading;imported=[];$('#tMapImportAll').disabled=true;$('#tMapImportSelection').disabled=true;render();$('#tMapImportStatus').textContent='Loading your map assets…';
    try{const H=await helpers(),p=getProject();let frame=0,selected=[];try{const context=JSON.parse(sessionStorage.getItem('frameflow-thumbnail-map-context')||'{}');frame=Number(context.frame)||0;selected=context.selectedIds||[];}catch{}
      const result=await H.thumbnailAssetsFromMap(input,{frame,width:p.width,height:p.height});if(token!==loading)return;
      imported=result.entries;$('#tMapImportStatus').textContent=`${result.name}: ${imported.length} usable layers`+(result.warnings.length?`. ${result.warnings.length} items could not load.`:'.');
      $('#tMapImportSelection').disabled=!imported.some(e=>selected.includes(e.id));$('#tMapImportSelection').onclick=()=>addLayers(imported.filter(e=>selected.includes(e.id)).map(e=>({type:e.type,extra:structuredClone(e.extra)})));
      $('#tMapImportAll').disabled=!imported.length;render();
      if(result.warnings.length){const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Import details';details.append(summary);const p=document.createElement('p');p.textContent=result.warnings.join(' ');details.append(p);$('#tMapImportStatus').append(details);}
    }catch(error){if(token===loading){$('#tMapImportStatus').textContent=error.message;toast(error.message);}}
  }
  $('#tMapAssetKind').onchange=()=>{kind=$('#tMapAssetKind').value;limit=36;$('#tMapObjectFilters').hidden=kind!=='objects';$('#tMapRegionFilters').hidden=kind!=='regions';$('#tMapProjectControls').hidden=kind!=='project';$('#tMapAssetSearch').value='';render();if(kind==='regions'&&!geo)countries();};
  $('#tMapAssetSearch').oninput=$('#tMapAssetSearch').onchange=()=>{limit=36;render();};$('#tMapObjectCategory').onchange=()=>{limit=36;render();};$('#tMapObjectView').onchange=render;
  $('#tMapAssetMore').onclick=()=>{limit+=36;render();};$('#tMapLoadCountries').onclick=countries;
  $('#tMapRegionCountry').onchange=async()=>{
    const country=$('#tMapRegionCountry').value,token=++loading;
    if(!country){regions=[...geo.hi.features].sort((a,b)=>a.name.localeCompare(b.name));limit=36;render();return;}
    $('#tMapAssetCount').textContent='Loading administrative regions…';
    try{const H=await helpers(),pack=await H.thumbnailCountryRegions(geo,country);if(token!==loading)return;regions=Object.values(pack.levels).flat();limit=36;render();}
    catch(error){if(token===loading){regions=geo.hi.features.filter(f=>f.name===country);render();toast(error.message);}}
  };
  $('#tMapLoadSaved').onclick=()=>{try{const saved=localStorage.getItem('frameflow-map-v1');if(!saved)throw Error('No map is saved on this device. Create one in Map Studio or open a map project file.');loadProject(JSON.parse(saved));}catch(error){$('#tMapImportStatus').textContent=error.message;toast(error.message);}};
  $('#tMapOpenFile').onclick=()=>$('#tMapProjectFile').click();$('#tMapProjectFile').onchange=async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;try{if(file.size>50e6)throw Error('Choose a map project smaller than 50 MB.');await loadProject(JSON.parse(await file.text()));}catch(error){toast(error.message);}};
  $('#tMapImportAll').onclick=()=>addLayers(imported.map(e=>({type:e.type,extra:structuredClone(e.extra)})));
  return {open:()=>{if(!$('#tMapAssets').children.length)render();}};
}
