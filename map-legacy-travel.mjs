// Import compatibility only. The former travel tool is now a regular object.
const GLYPHS={plane:'airliner',helicopter:'helicopter',rocket:'missile',car:'car',bus:'bus',train:'train',ship:'cargoShip',person:'traveler',bicycle:'bicycle',money:'tradeCoins'};
export const LEGACY_TRAVEL_FIELDS=['icon','planeColor','symbol','lift','fromLabel','toLabel','showLabels','showRouteLabels','routeLabelMode','routeLabelTiming','showWaypoints','showPath','dashed','glow','width'];

export function migrateLegacyTravelAction(a){
  if(a?.type!=='plane')return a;
  if(a.icon!==undefined&&!Object.hasOwn(GLYPHS,a.icon))throw Error('Invalid legacy travel icon.');
  if(a.mode!==undefined&&!['direct','path'].includes(a.mode))throw Error('Invalid legacy travel mode.');
  if(a.size!==undefined&&(!Number.isFinite(a.size)||a.size<.2||a.size>80))throw Error('Invalid legacy travel size.');
  if(a.symbol!==undefined&&(typeof a.symbol!=='string'||a.symbol.length>4))throw Error('Invalid legacy travel symbol.');
  for(const key of ['showLabels','showRouteLabels','showWaypoints','showPath','dashed','glow'])if(a[key]!==undefined&&typeof a[key]!=='boolean')throw Error('Invalid legacy travel setting.');
  if(a.routeLabelMode!==undefined&&!['auto','country','region'].includes(a.routeLabelMode)||a.routeLabelTiming!==undefined&&!['all','visited'].includes(a.routeLabelTiming))throw Error('Invalid legacy route labels.');
  for(const key of ['fromLabel','toLabel'])if(a[key]!==undefined&&(typeof a[key]!=='string'||a[key].length>80))throw Error('Invalid legacy travel label.');
  const first=a.mode==='path'&&a.path?.length?a.path[0]:null;
  const place=first?{kind:'point',name:'Route start',...first}:a.from;
  const out={objectView:'side',count:1,enter:'none',idle:'none',exit:'none',path:[],curve:'smooth',trail:true,showLabel:false,label:'',...a,
    type:'object',glyph:GLYPHS[a.icon||'plane'],place,mode:a.mode==='path'?'path':'move',
    size:Math.max(.2,(a.size??20)/26),color:a.planeColor??a.color??'#ffffff',trailStyle:'route',
    name:!a.name||['Object travel','Travel','Plane'].includes(a.name)?'Object':a.name,
  };
  for(const key of [...LEGACY_TRAVEL_FIELDS,'from'])delete out[key];
  return out;
}
