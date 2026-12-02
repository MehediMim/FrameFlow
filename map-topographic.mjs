// OpenMapTiles geometry over FrameFlow's elevation relief. Labels stay separate.
// Tile format: https://github.com/mapbox/vector-tile-spec/tree/master/2.1
export const TOPOGRAPHIC_ATTRIBUTION = '© OpenStreetMap contributors · OpenMapTiles · OpenFreeMap · Terrain: Mapzen / USGS / NOAA';
const LAYERS = new Set(['landcover','landuse','park','water','waterway','transportation','building','place','water_name','mountain_peak','transportation_name']);
const decoder = new TextDecoder();
class Reader {
  constructor(data) { this.data = data; this.pos = 0; this.view = new DataView(data.buffer, data.byteOffset, data.byteLength); }
  uint() {
    let value = 0, scale = 1;
    for (let i = 0; i < 10; i++) { if (this.pos >= this.data.length) throw Error('Truncated vector tile'); const b = this.data[this.pos++]; value += (b & 127) * scale; if (b < 128) return value; scale *= 128; }
    throw Error('Invalid vector tile integer');
  }
  bytes() { const size = this.uint(), end = this.pos + size; if (end > this.data.length) throw Error('Truncated vector tile field'); const b = this.data.subarray(this.pos, end); this.pos = end; return b; }
  text() { return decoder.decode(this.bytes()); }
  skip(wire) {
    if (wire === 0) this.uint();
    else if (wire === 1) this.pos += 8;
    else if (wire === 2) this.bytes();
    else if (wire === 5) this.pos += 4;
    else throw Error('Invalid vector tile wire type');
    if (this.pos > this.data.length) throw Error('Truncated vector tile');
  }
}
function valueOf(bytes) {
  const r = new Reader(bytes);
  while (r.pos < bytes.length) {
    const tag = r.uint(), field = tag >> 3, wire = tag & 7;
    if (field === 1 && wire === 2) return r.text();
    if ((field === 2 && wire === 5) || (field === 3 && wire === 1)) { const size = field === 2 ? 4 : 8; if (r.pos + size > bytes.length) throw Error('Truncated vector value'); return size === 4 ? r.view.getFloat32(r.pos, true) : r.view.getFloat64(r.pos, true); }
    if (field >= 4 && field <= 7 && wire === 0) { const n = r.uint(); return field === 6 ? (n % 2 ? -(n + 1) / 2 : n / 2) : field === 7 ? !!n : n; }
    r.skip(wire);
  }
  return null;
}
function packed(bytes) { const r = new Reader(bytes), out = []; while (r.pos < bytes.length) out.push(r.uint()); return out; }
function geometry(commands, type) {
  const paths = []; let x = 0, y = 0, path;
  for (let i = 0; i < commands.length;) {
    const command = commands[i++], op = command & 7, count = Math.floor(command / 8);
    if (!count || ![1,2,7].includes(op)) throw Error('Invalid vector geometry command');
    if (op === 7) { if (path?.length && type === 3) path.push([...path[0]]); continue; }
    if (i + count * 2 > commands.length) throw Error('Truncated vector geometry');
    for (let j = 0; j < count; j++) {
      const dx = commands[i++], dy = commands[i++]; x += dx % 2 ? -(dx + 1) / 2 : dx / 2; y += dy % 2 ? -(dy + 1) / 2 : dy / 2;
      if (op === 1 || !path) { path = []; paths.push(path); }
      path.push([x,y]);
    }
  }
  return paths;
}
function featureOf(bytes, keys, values) {
  const r = new Reader(bytes); let tags = [], commands = [], type = 0;
  while (r.pos < bytes.length) {
    const tag = r.uint(), field = tag >> 3, wire = tag & 7;
    if (field === 2 && wire === 2) tags = packed(r.bytes());
    else if (field === 3 && wire === 0) type = r.uint();
    else if (field === 4 && wire === 2) commands = packed(r.bytes());
    else r.skip(wire);
  }
  const properties = Object.create(null);
  for (let i = 0; i + 1 < tags.length; i += 2) if (keys[tags[i]] !== undefined) properties[keys[tags[i]]] = values[tags[i+1]];
  return {type, properties, paths: geometry(commands, type)};
}
export function decodeVectorTile(data) {
  const r = new Reader(data instanceof Uint8Array ? data : new Uint8Array(data)), layers = new Map();
  while (r.pos < r.data.length) {
    const tag = r.uint();
    if (tag !== 26) { r.skip(tag & 7); continue; }
    const bytes = r.bytes(), layer = new Reader(bytes), features = [], keys = [], values = [];
    let name = '', extent = 4096;
    while (layer.pos < bytes.length) {
      const t = layer.uint(), field = t >> 3, wire = t & 7;
      if (field === 1 && wire === 2) name = layer.text();
      else if (field === 2 && wire === 2) features.push(layer.bytes());
      else if (field === 3 && wire === 2) keys.push(layer.text());
      else if (field === 4 && wire === 2) values.push(valueOf(layer.bytes()));
      else if (field === 5 && wire === 0) extent = layer.uint();
      else layer.skip(wire);
    }
    if (LAYERS.has(name) && extent > 0) layers.set(name, {extent, features: features.map(f => featureOf(f, keys, values))});
  }
  return layers;
}
function surface(size) { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(size,size); const c = document.createElement('canvas'); c.width = c.height = size; return c; }
const path = (ctx, f, scale) => { ctx.beginPath(); for (const ring of f.paths) { if (!ring.length) continue; ctx.moveTo(ring[0][0]*scale, ring[0][1]*scale); for (let i=1;i<ring.length;i++) ctx.lineTo(ring[i][0]*scale,ring[i][1]*scale); if (f.type === 3) ctx.closePath(); } };
export function renderTopographicTile(layers, z, makeSurface = surface) {
  const image = makeSurface(512), c = image.getContext('2d'); c.scale(2,2); c.lineCap = 'round'; c.lineJoin = 'round';
  const each = (name, draw) => { const l = layers.get(name); if (l) for (const f of l.features) draw(f,256/l.extent); };
  for (const name of ['landcover','landuse','park']) each(name,(f,s) => {
    const kind = f.properties.class || name;
    const color = {wood:'#7eaa6b44',grass:'#a7bb7444',farmland:'#d5cc8740',residential:'#d2c9b555',industrial:'#c9c2bd66',park:'#91b76c44',glacier:'#e9f3f3cc',ice:'#e9f3f3cc',sand:'#e6d8a655'}[kind];
    if (color && f.type === 3) { path(c,f,s); c.fillStyle = color; c.fill('evenodd'); }
  });
  each('water',(f,s) => { if (f.type !== 3) return; path(c,f,s); c.fillStyle = '#acd4df'; c.fill('evenodd'); c.strokeStyle = '#6fa6bc'; c.lineWidth = .35; c.stroke(); });
  each('waterway',(f,s) => { path(c,f,s); c.strokeStyle = '#6ca9c6'; c.lineWidth = f.properties.class === 'river' ? (z >= 10 ? 1.3 : .7) : .55; c.stroke(); });
  each('building',(f,s) => { if (z < 13 || f.type !== 3) return; path(c,f,s); c.fillStyle = '#bcb4a9'; c.fill('evenodd'); c.strokeStyle = '#9f978e'; c.lineWidth = .3; c.stroke(); });
  const roadStyle = f => {
    const k = f.properties.class;
    if (k === 'rail') return z >= 8 ? ['#f6f1df','#6e6e66',1] : null;
    if (k === 'motorway') return ['#bb7952','#f0bc86',z >= 12 ? 3.4 : z >= 8 ? 2.2 : 1];
    if (k === 'trunk' || k === 'primary') return ['#bc9b68','#f7dba2',z >= 12 ? 2.6 : 1.4];
    if (['secondary','tertiary'].includes(k)) return z >= 8 ? ['#c6bdaa','#fff6d7',z >= 12 ? 2 : .9] : null;
    if (['minor','service'].includes(k)) return z >= 11 ? ['#c4beae','#fffdf0',z >= 13 ? 1.6 : .75] : null;
    if (['path','track'].includes(k)) return z >= 12 ? ['#a28d71','#b3a184',.6] : null;
    return null;
  };
  // Casing before all road centers preserves intersections.
  for (const center of [false,true]) each('transportation',(f,s) => {
    const st = roadStyle(f); if (!st || f.type !== 2) return;
    path(c,f,s); c.strokeStyle = st[center ? 1 : 0]; c.lineWidth = st[2] + (center ? 0 : .9);
    c.setLineDash(f.properties.class === 'rail' ? (center ? [3,3] : []) : ['path','track'].includes(f.properties.class) ? [2,2] : []); c.stroke();
  }); c.setLineDash([]);
  const labels = [];
  for (const name of ['place','water_name','mountain_peak','transportation_name']) each(name,(f,s) => {
    const p = f.properties, text = p['name:en'] || p.name || (name === 'mountain_peak' && p.ele ? `${p.ele} m` : '');
    if (!text || (name === 'transportation_name' && z < 12)) return;
    const longest = [...f.paths].sort((a,b)=>b.length-a.length)[0], point = longest?.[Math.floor(longest.length/2)]; if (!point) return;
    const x = point[0]*s/256, y = point[1]*s/256;
    if (x < 0 || y < 0 || x >= 1 || y >= 1) return;
    const kind = p.class || name;
    const settlement=name==='place'&&['city','town','village','hamlet','suburb','quarter','neighbourhood','neighborhood','isolated_dwelling','locality'].includes(kind);
    const administrative=name==='place'&&['state','province','region','county','district','prefecture','department','division','municipality','city_district','state_district','borough','subdivision'].includes(kind);
    labels.push({x,y,text:String(text).slice(0,160),kind,category:name,settlement,administrative,rank:Number(p.rank)||10,water:name==='water_name',size:kind==='country'?16:kind==='city'?13:kind==='town'?11:9});
  });
  labels.sort((left,right)=>left.rank-right.rank || left.text.localeCompare(right.text));
  return {image, labels:labels.slice(0,400)};
}
export function createTopographic({ relief, imagery, fetcher = (...args) => fetch(...args), render = renderTopographicTile, limit = 180, concurrency = 4 } = {}) {
  const cache = new Map(), queue = []; let active = 0, failed = 0, metadata;
  const api = {onTile:null};
  const tileURL = async () => {
    if (!metadata) metadata = fetcher('https://tiles.openfreemap.org/planet',{mode:'cors',signal:AbortSignal.timeout(20000)}).then(async r => {
      if (!r.ok) throw Error('Topographic source unavailable'); const data = await r.json();
      if (!data.tiles?.[0]?.startsWith('https://tiles.openfreemap.org/')) throw Error('Invalid topographic tile source');
      return data.tiles[0];
    }).catch(error => { metadata = null; throw error; });
    return metadata;
  };
  const evict = () => { for (const [k,e] of cache) { if (cache.size <= limit) break; if (e.state !== 'loading') { e.image?.close?.(); cache.delete(k); } } };
  const pump = () => {
    while (active < concurrency && queue.length) {
      const {entry,z,x,y} = queue.shift(); active++;
      (async () => {
        try {
          const template = await tileURL(), url = template.replace('{z}',z).replace('{x}',x).replace('{y}',y);
          const response = await fetcher(url,{mode:'cors',signal:AbortSignal.timeout(20000)}); if (!response.ok) throw Error('Topographic tile unavailable');
          const rendered = await render(decodeVectorTile(await response.arrayBuffer()),z); entry.image = rendered.image; entry.labels = rendered.labels; entry.state = 'ok';
        } catch { entry.state = 'error'; failed++; }
        finally { active--; entry.resolve(); evict(); api.onTile?.(); pump(); }
      })();
    }
  };
  const keyOf = (z,x,y) => `${z}/${x}/${y}`;
  api.get = (id,z,x,y) => {
    if (id === 'relief'||id==='terrainTexture') return relief?.get(id,z,x,y);
    if (id!=='topographic') return imagery?.get(id,z,x,y);
    const key = keyOf(z,x,y); let e = cache.get(key);
    if (!e) { e = {state:'loading',image:null,labels:[]}; e.promise = new Promise(resolve=>{e.resolve=resolve;}); cache.set(key,e); queue.push({entry:e,z,x,y}); pump(); }
    else { cache.delete(key); cache.set(key,e); }
    return e.image;
  };
  api.peek = (id,z,x,y) => id === 'relief'||id==='terrainTexture' ? relief?.peek(id,z,x,y) : id!=='topographic' ? imagery?.peek(id,z,x,y) : cache.get(keyOf(z,x,y))?.image || null;
  api.labels = (z,x,y) => cache.get(keyOf(z,x,y))?.labels || [];
  api.maxZoom = id => id==='relief'||id==='terrainTexture' ? relief?.maxZoom(id) : id&&id!=='topographic' ? imagery?.maxZoom(id) : 14;
  api.configure = settings => relief?.configure(settings);
  api.attribution = () => TOPOGRAPHIC_ATTRIBUTION;
  api.failedCount = () => failed + (relief?.failedCount() || 0);
  api.ready = async (tiles,cancelled = ()=>false) => {
    await Promise.all([relief?.ready(tiles.filter(t=>t.src==='relief'||t.src==='terrainTexture'),cancelled),imagery?.ready(tiles.filter(t=>!['relief','terrainTexture','topographic'].includes(t.src)),cancelled), ...tiles.filter(t=>t.src==='topographic').map(t=>{api.get(t.src,t.z,t.x,t.y);return cache.get(keyOf(t.z,t.x,t.y))?.promise;})]);
    if (cancelled()) throw new DOMException('Export cancelled.','AbortError');
  };
  api.prefetch = tiles => { for (const t of tiles) api.get(t.src,t.z,t.x,t.y); };
  // Drop queued tiles that the camera has left, while keeping visible parents.
  api.retain = tiles => {
    const wanted = new Set(tiles.map(t=>keyOf(t.z,t.x,t.y)));
    for (let i=queue.length-1;i>=0;i--) { const job=queue[i],key=keyOf(job.z,job.x,job.y); if (!wanted.has(key)) { queue.splice(i,1); cache.delete(key); job.entry.resolve(); } }
  };
  return api;
}
