import { createMapSources,mapSourceOf } from './map-sources.mjs';
import { validateMapProject,installCountryDetail,cameraAt,makeView,project as projectPoint,planeRoute,objectLocationAt } from './map-engine.mjs';
import { featureForTarget,targetMembers } from './map-regions.mjs';
import { detailFileOf } from './map-country-details.mjs';
import { objectPoseAt } from './map-object-keys.mjs';
import { pathAt } from './map-path-animation.mjs';
import { thumbnailMapObject,thumbnailMapRegion,thumbnailMapRoute,THUMBNAIL_MAP_PATHS } from './thumbnail-map-assets.mjs';

const sources=createMapSources();
export async function thumbnailRegionGeo(source='modern'){return sources.load(source);}
export async function thumbnailCountryRegions(geo,country){
  const response=await fetch(detailFileOf(country));if(!response.ok)throw Error('No administrative region pack is available for this country. You can use its country outline.');
  const pack=await response.json();if(pack.country!==country)throw Error('The region pack does not match this country.');
  installCountryDetail(geo,pack);return geo.details.get(country);
}
/** Resolve source geometry once. Thumbnail layers then save without a map dependency. */
export async function thumbnailAssetsFromMap(input,{frame=0,width=1280,height=720}={}){
  const p=validateMapProject(input),geo=await sources.load(mapSourceOf(p)),warnings=[];
  const countries=new Set(p.actions.flatMap(a=>targetMembers(a.target).filter(t=>t.kind==='region').map(t=>t.country||'Bangladesh')));
  await Promise.all([...countries].map(async country=>{try{await thumbnailCountryRegions(geo,country);}catch(error){warnings.push(error.message);}}));
  const view=makeView(cameraAt(p,geo,p.width,p.height,frame),p.width,p.height),entries=[];
  view.fps=p.fps;
  const project=(X,Y,offset=Math.round(view.cx-X))=>{const q=projectPoint(view,X+offset,Y);if(q.z<view.near)throw Error('This item is behind the map camera.');return {x:q.x,y:q.y};};
  for(const a of p.actions){
    try{
      let type,extra;
      if(a.type==='object'){
        if(['image','artwork','banner'].includes(a.glyph)&&a.image){type='image';extra={source:a.image,fit:'contain',name:a.name,w:30,h:40};}
        else{const pose=objectPoseAt(a,frame);type='mapObject';extra={...thumbnailMapObject(a.glyph,pose.objectView),fill:a.color,rotation:((pose.objectAngle+180)%360+360)%360-180};}
        const spot=objectLocationAt(view,geo,a,frame);if(spot){const q=project(spot.X,spot.Y);extra.x=Math.max(-100,Math.min(200,q.x/p.width*100));extra.y=Math.max(-100,Math.min(200,q.y/p.height*100));}
      }else if(a.type==='shape'&&Object.hasOwn(THUMBNAIL_MAP_PATHS,a.shape)){
        const route=planeRoute(geo,{...a,path:pathAt(a,frame)});if(!route)continue;
        const offset=Math.round(view.cx-route.mid),points=Array.from({length:route.n},(_,i)=>project(route.X[i],route.Y[i],offset));
        type='mapPath';extra={...thumbnailMapRoute(points,a.shape,{width,height}),fill:a.color,arrowWidth:Math.max(2,Math.min(80,a.width||6)),fillAlpha:a.fillAlpha??.4};
        for(const field of ['roadStyle','roadMarkings','roadLanes','roadShoulder','roadEdgeLines','railStyle','railBallast','railElectrified','sleeperSpacing','frontSide'])if(a[field]!==undefined)extra[field]=a[field];
      }else if(['highlight','border'].includes(a.type)){
        const feature=featureForTarget(geo,a.target);if(!feature)throw Error('The boundary for '+(a.target?.name||a.name)+' could not be found.');
        type='mapRegion';extra=thumbnailMapRegion(feature,{width,height,color:a.type==='highlight'?a.color:'#e9b44c',border:a.type==='border'?a.color:'#ffffff',fillAlpha:a.type==='border'?0:(a.fillAlpha??.8)});
        if(a.type==='border')extra.strokeWidth=Math.max(0,Math.min(30,a.width||3));
      }else continue;
      entries.push({id:a.id,type,extra:{...extra,name:String(a.name||extra.name).slice(0,100)}});
    }catch(error){warnings.push(String(a.name||'Map item')+': '+error.message);}
  }
  return {name:p.name,entries,warnings};
}
