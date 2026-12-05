const externalUrls = value => [...value.matchAll(/url\(([^)]*)\)/gi)].some(m => !m[1].trim().replace(/^['"]|['"]$/g, '').startsWith('#'));
/** Rasterize uploaded artwork once; saved projects and exports need no external files. */
export async function importObjectImage(file, max = 1024, {maxFileBytes=15e6,maxDataURLLength=1.9e6} = {}) {
  const svg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);
  if (!svg && !/^image\//.test(file.type)) throw Error('Choose an SVG, PNG or other image file.');
  if (file.size > maxFileBytes) throw Error(`Choose an image smaller than ${Math.round(maxFileBytes/1e6)} MB.`);
  let source = file;
  if (svg) {
    const doc = new DOMParser().parseFromString(await file.text(), 'image/svg+xml');
    const root = doc.documentElement;
    if (root.localName !== 'svg' || doc.querySelector('parsererror')) throw Error('That SVG could not be read.');
    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (['script', 'foreignObject', 'iframe', 'animate', 'animateTransform', 'set'].includes(el.localName)) { el.remove(); continue; }
      for (const attr of [...el.attributes]) {
        if (/^on/i.test(attr.name)) el.removeAttributeNode(attr);
        else if ((/href$/i.test(attr.name) && !attr.value.startsWith('#')) || externalUrls(attr.value)) throw Error('Embed SVG artwork without linked images or external resources.');
      }
    }
    for (const style of root.querySelectorAll('style')) if (/@import/i.test(style.textContent) || externalUrls(style.textContent)) throw Error('Embed SVG artwork without external styles or fonts.');
    const box = root.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
    const width = parseFloat(root.getAttribute('width')), height = parseFloat(root.getAttribute('height'));
    const intrinsic = width > 0 && height > 0 && !/%/.test((root.getAttribute('width') || '') + (root.getAttribute('height') || ''));
    const ratio = intrinsic ? width / height : box?.length === 4 && box[2] > 0 && box[3] > 0 ? box[2] / box[3] : 1;
    // Give dimensionless SVGs a viewport and retain detail from small vector files.
    if (!root.hasAttribute('viewBox') && intrinsic) root.setAttribute('viewBox', `0 0 ${width} ${height}`);
    root.setAttribute('width', String(max * Math.min(1, ratio)));
    root.setAttribute('height', String(max / Math.max(1, ratio)));
    source = new Blob([new XMLSerializer().serializeToString(root)], { type: 'image/svg+xml' });
  }
  const url = URL.createObjectURL(source);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('That image could not be read.')); i.src = url; });
    if (!img.naturalWidth || !img.naturalHeight) throw Error('That image has no visible dimensions.');
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), canvas = document.createElement('canvas'),context=canvas.getContext('2d');
    let width=Math.max(1,Math.round(img.naturalWidth*k)),height=Math.max(1,Math.round(img.naturalHeight*k));
    const draw=()=>{canvas.width=width;canvas.height=height;context.drawImage(img,0,0,width,height);};
    draw();
    const jpeg=/^image\/jpe?g$/i.test(file.type)||!file.type&&/\.jpe?g$/i.test(file.name);
    let out=canvas.toDataURL(jpeg?'image/jpeg':'image/png',.9);
    if(out.length<=maxDataURLLength)return out;
    // Keep compact artwork lossless. For detailed photos, trade encoding size
    // before resolution; transparent cutouts must never be flattened to JPEG.
    let transparent=false;
    if(!jpeg){const pixels=context.getImageData(0,0,width,height).data;for(let i=3;i<pixels.length;i+=4)if(pixels[i]!==255){transparent=true;break;}}
    const format=transparent?'image/webp':'image/jpeg';
    for(let attempt=0;attempt<12;attempt++){
      await new Promise(resolve=>setTimeout(resolve,0));
      for(const quality of [.92,.84,.76]){
        out=canvas.toDataURL(format,quality);
        if(out.length<=maxDataURLLength)return out;
      }
      const scale=Math.max(.5,Math.min(.85,Math.sqrt(maxDataURLLength/out.length)*.92));
      width=Math.max(1,Math.floor(width*scale));height=Math.max(1,Math.floor(height*scale));draw();
    }
    throw Error('That image could not be prepared. Try saving it as PNG or JPEG and upload it again.');
  } finally { URL.revokeObjectURL(url); }
}
