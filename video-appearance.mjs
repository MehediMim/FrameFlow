const finite=(value,fallback,min,max)=>Number.isFinite(Number(value))?Math.max(min,Math.min(max,Number(value))):fallback;
export const validColor=value=>/^#[0-9a-f]{6}$/i.test(value);
export function decorationColorLabel(preset){
  if(preset?.graphicType==='typography')return ['boxed','karaoke'].includes(preset.graphicDesign)?'Highlight color':null;
  if(['chart','counter'].includes(preset?.graphicType))return 'Chart color';
  if(preset?.graphicType==='diagram')return 'Diagram color';
  if(preset?.graphicType==='table')return 'Table header color';
  return ['title','headline','lower','fact','quote'].includes(preset?.design)?'Decoration color':null;
}
export function visualTransformOf(item={},legacyEffect=false){
  const source=legacyEffect&&item.transformVersion!==1?{}:item;
  return {x:finite(source.x,0,-2,2),y:finite(source.y,0,-2,2),width:finite(source.width,1,.01,4),height:finite(source.height,1,.01,4),rotation:finite(source.rotation,0,-3600,3600),opacity:finite(item.opacity,1,0,1)};
}
export function clipAppearanceOf(item={}){
  return {...visualTransformOf(item),brightness:finite(item.brightness,1,0,2),contrast:finite(item.contrast,1,0,3),saturation:finite(item.saturation,1,0,3),tintColor:validColor(item.tintColor)?item.tintColor:'#ffffff',tintOpacity:finite(item.tintOpacity,0,0,1)};
}
export function legacyTextStyle(preset,item={}){
  const design=preset?.design,paper=['portrait','newspaper'].includes(design);
  const backgrounds={title:'#07100c',headline:'#101816',lower:'#101816',fact:'#14221c',stat:'#102017',quote:'#102017',subtitle:'#07100d',credits:'#07100c',caption:item.accent||'#b6f36e'};
  const alphas={title:.4,headline:239/255,lower:238/255,fact:242/255,stat:220/255,quote:232/255,subtitle:232/255,credits:217/255,caption:1};
  return {fontFamily:['title','quote'].includes(design)||paper?'Georgia':'Arial',fontSize:54,fontWeight:design==='title'?700:600,align:['title','stat','subtitle','caption','credits'].includes(design)?'center':'left',lineHeight:1.28,
    textColor:paper?'#2e3026':design==='caption'?'#142016':['stat','credits'].includes(design)?item.accent||'#b6f36e':'#ffffff',subtitleColor:paper?'#625e4b':['title','lower','quote'].includes(design)?item.accent||'#b6f36e':design==='headline'?'#16201a':design==='fact'?'#c6d0c8':design==='stat'||design==='credits'?'#ffffff':'#a5b8a9',
    backgroundColor:backgrounds[design]||(paper?'#f0e5cd':'#19241f'),backgroundOpacity:alphas[design]??(paper?1:245/255),...item.typography};
}
export function applyVisualTransform(ctx,W,H,item,legacyEffect=false){
  const pose=visualTransformOf(item,legacyEffect),x=pose.x*W,y=pose.y*H,w=pose.width*W,h=pose.height*H;
  ctx.translate(x+w/2,y+h/2);ctx.rotate(pose.rotation*Math.PI/180);ctx.scale(pose.width,pose.height);ctx.translate(-W/2,-H/2);
  return pose;
}
