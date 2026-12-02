// Optional geographic detail layers are independent of the map's color style.
export const MAP_DETAIL_DEFAULTS = Object.freeze({enabled:false,names:false,terrain:false,opacity:1,terrainOpacity:.6});
export const mapDetailsOf = project => ({...MAP_DETAIL_DEFAULTS,enabled:project.theme==='topographic',...project.mapDetails});
export function validateMapDetails(value) {
  if(value===undefined)return;
  const bad=()=>{throw Error('Invalid map detail settings.');};
  if(!value||typeof value!=='object'||Array.isArray(value))bad();
  for(const key of ['enabled','names','terrain'])if(value[key]!==undefined&&typeof value[key]!=='boolean')bad();
  for(const key of ['opacity','terrainOpacity'])if(value[key]!==undefined&&(!Number.isFinite(value[key])||value[key]<0||value[key]>1))bad();
}
