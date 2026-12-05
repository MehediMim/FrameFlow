import { cleanFont,FONTS } from './fonts.mjs';
export function validateThumbnailFonts(fonts){
  if(fonts===undefined)return;
  if(!Array.isArray(fonts)||fonts.length>8)throw Error('A thumbnail supports up to 8 uploaded fonts.');
  const names=new Set();let size=0;
  for(const font of fonts){
    if(!font||typeof font.name!=='string'||!font.name||font.name.length>60||cleanFont(font.name)!==font.name||names.has(font.name.toLowerCase())||typeof font.source!=='string'||font.source.length>4.1e6||!/^data:font\/(ttf|otf|woff|woff2);base64,[a-z\d+/=]+$/i.test(font.source))throw Error('Invalid uploaded font.');
    names.add(font.name.toLowerCase());size+=font.source.length;
  }
  if(size>16e6)throw Error('Uploaded fonts exceed the 16 MB project limit.');
}
const loaded=new Map();
export async function prepareThumbnailFonts(project){
  validateThumbnailFonts(project.fonts);
  await Promise.all((project.fonts||[]).map(async font=>{
    const key=font.name+':'+font.source;let job=loaded.get(key);
    if(!job){job=new FontFace(font.name,`url("${font.source}")`,{weight:'100 900'}).load();loaded.set(key,job);job.catch(()=>loaded.delete(key));}
    const face=await job;document.fonts.add(face);
  }));
}
export async function importThumbnailFont(file,project){
  const extension=file.name.split('.').at(-1).toLowerCase();
  if(!['ttf','otf','woff','woff2'].includes(extension))throw Error('Choose a TTF, OTF, WOFF or WOFF2 font.');
  if(file.size>3e6)throw Error('Choose a font smaller than 3 MB.');
  let name=cleanFont(file.name.replace(/\.(ttf|otf|woff2?)$/i,'').replace(/[_-]+/g,' '));if(FONTS.some(font=>font.n.toLowerCase()===name.toLowerCase()))name=cleanFont('Local '+name);
  const base=name;let suffix=1;while((project.fonts||[]).some(font=>font.name.toLowerCase()===name.toLowerCase()))name=cleanFont(base.slice(0,52)+' '+(++suffix));
  const bytes=await file.arrayBuffer(),source=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(`data:font/${extension};base64,`+reader.result.split(',')[1]);reader.onerror=()=>reject(Error('The font file could not be read.'));reader.readAsDataURL(new Blob([bytes]));});
  const font={name,source},fonts=[...(project.fonts||[]),font];validateThumbnailFonts(fonts);
  try{await prepareThumbnailFonts({fonts:[font]});}catch{throw Error('The font could not load. Choose a Unicode font in a supported format.');}
  return {font,fonts};
}
