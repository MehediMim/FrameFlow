import { curvedGlyphs, flagImageCrop, flagFeatureParts } from './map-label-curve.mjs';
import { PIN_STYLES, pinScaleAt, pinSizeAt, drawPinSymbol } from './map-pin-styles.mjs';
import { COUNTRY_FLAGS, pinFlagSource } from './map-country-flags.mjs';
import { mapStackOrder } from './map-layer-actions.mjs?v=map-order-1';
import { mapBackgroundOf, validateMapBackground } from './map-background.mjs';
import { SCENE_PANEL_DEFAULTS, drawScenePanel, validateScenePanel } from './map-scene-panel.mjs';
// FrameFlow Map Studio engine: vector world map, camera presets and map animations.
// Pure JavaScript with no DOM access, so it can be unit tested and rendered headlessly.
import { easings } from './easings.mjs';
import { fontStack, cleanFont } from './fonts.mjs';
import { routePlaceLabels } from './map-route-labels.mjs';
import { animationKeysOf, mapSourceItem } from './map-timing.mjs?v=paired-camera-1';
import { objectOffsets, FORMATIONS } from './map-formations.mjs';
import { objectPoseAt, objectSizeAt, validateObjectKeys } from './map-object-keys.mjs';
import { armyCopies, validateArmyUnits } from './map-armies.mjs';
import { wallPlacements } from './map-wall-path.mjs';
import { reliefSettings, validateRelief } from './map-relief.mjs';
import { DOCUMENTARY_TERRAIN, DOCUMENTARY_LABEL } from './map-documentary.mjs';
import { ANTIQUE_LABEL } from './map-antique.mjs';
import { validatePlaqueStyle } from './map-plaque-text.mjs';
import { validatePathAnimation } from './map-path-animation.mjs?v=shape-sizing-1';
import { validPolygon } from './map-area-selection.mjs';
import { transformGroupObject, validateObjectGroups } from './map-object-groups.mjs';
import { OCEAN_LABELS, atlasLabelSettings, validateAtlasLabels, countryLabelLayout } from './map-atlas-labels.mjs';
import { cameraPoseAt, cameraPairsOf, cameraPairOwnsField, cameraSampleAt, putCameraKey, CAMERA_FIELDS } from './map-camera.mjs?v=composed-follow-4';
import { detailLevelOf, isLevelId } from './map-country-details.mjs';
import { detailCountriesOf, targetFeatures, featureForTarget, borderSection, borderRingOf } from './map-regions.mjs';
import { OBJECT_ICONS, EFFECTS, SHAPES, OBJECT_ENTER, OBJECT_IDLE, OBJECT_EXIT, drawObject, drawEffect, drawShape } from './map-objects.mjs?v=shape-sizing-1';
import { validateShapeMeasurement } from './map-shape-measurements.mjs';
import { strategyGroundPattern, validateZoneTerrain } from './map-strategy-terrain.mjs';
import { drawIsometricObject, drawIsometricShadow, withObjectPreview } from './map-isometric-objects.mjs';
import { isIsometricView, isFrontArtwork } from './map-object-view.mjs';
import { movementTrailKind } from './map-object-trails.mjs';
import { sceneLightingAt, validateLightingEffect } from './map-lighting-keys.mjs';
import { lightingPreset } from './map-lighting.mjs';
import { lightingOf, validateLighting, withSceneLighting, applySceneLighting } from './map-lighting.mjs';
export { detailLevelOf } from './map-country-details.mjs';
export { OBJECT_ICONS, EFFECTS, SHAPES, OBJECT_ENTER, OBJECT_IDLE, OBJECT_EXIT } from './map-objects.mjs?v=shape-sizing-1';

const RAD = Math.PI / 180, MAX_LAT = 85.0511287798, BASE_PX = 512, FOV = 45 * RAD;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clamp01 = v => clamp(v, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (name, t) => (easings[name] || easings.easeInOut)(clamp01(t));

// ---------------------------------------------------------------- Web-Mercator helpers
// "World units" run 0..1 across the whole world; the map repeats every 1.0 horizontally.
export const lonToX = lon => (lon + 180) / 360;
export const latToY = lat => {
  const l = clamp(lat, -MAX_LAT, MAX_LAT) * RAD;
  return (1 - Math.log(Math.tan(Math.PI / 4 + l / 2)) / Math.PI) / 2;
};
export const xToLon = x => x * 360 - 180;
export const yToLat = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / RAD;

// ---------------------------------------------------------------- Themes
export const THEMES = {
  antique: { label: 'Antique parchment', void: '#b6ad88', ocean: '#929c88', land: ['#e2cfa0', '#d2b49a', '#dcc597', '#c6a08c', '#e8d8ad'], border: '#665840', borderA: .8, bw: .8, grat: '#766d50', gratA: .14, dim: '#493823', vignette: .2, pill: 'rgba(224,205,162,.94)', pillText: '#30291e' },
  kingdom: { label:'Kingdom strategy · illustrated', strategy:true, void:'#293d35', ocean:'#4a8f9f', land:['#85a350','#8baa56','#97a75b','#7f9b4b','#a0ad60'], border:'#4c663d', borderA:.4, bw:.7, grat:'#e1e4af', gratA:.12, dim:'#182c24', vignette:.14, pill:'rgba(47,49,32,.94)', pillText:'#f6ecd1' },
  documentary: { label: 'War documentary · colored terrain', relief: true, terrain: DOCUMENTARY_TERRAIN, territoryTint: .72, void: '#263d4a', ocean: '#345772', land: ['#4a9c91', '#866083', '#bf643c', '#b39a4d', '#537d94'], border: '#303d36', borderA: .42, bw: .75, grat: '#c8d4ca', gratA: .12, dim: '#192c30', vignette: .24, pill: 'rgba(38,49,43,.94)', pillText: '#eee6cf' },
  relief: { label: 'Cartographic Relief', relief: true, void: '#263f4b', ocean: '#246c93', land: ['#596653', '#596653', '#596653', '#596653', '#596653'], border: '#45534a', borderA: .42, bw: .65, grat: '#dce5da', gratA: .12, dim: '#14242a', vignette: .12, pill: 'rgba(31,43,42,.9)', pillText: '#f5f0dc' },
  earth: { label: 'Earth vector', void: '#0b1620', ocean: '#a8d5ee', land: ['#e3ebc6', '#dbe7bc', '#e8e8c8', '#d8e5c3', '#e5e1c1'], border: '#ffffff', borderA: .9, bw: 1.1, grat: '#ffffff', gratA: .28, dim: '#06121c', vignette: .16, pill: 'rgba(12,28,40,.9)', pillText: '#ffffff' },
  dark: { label: 'Night', void: '#03060a', ocean: '#0c1a28', land: ['#1a2a3a', '#1d2e3f', '#182736', '#1b2c3b', '#203243'], border: '#3d5b75', borderA: .95, bw: 1, grat: '#6f9bbd', gratA: .12, dim: '#000000', vignette: .35, pill: 'rgba(235,242,248,.92)', pillText: '#0b1620' },
  paper: { label: 'Paper atlas', void: '#d9cfb8', ocean: '#f3eddf', land: ['#e2d6bb', '#dccfb1', '#e5dac1', '#d9ccae', '#e0d3b8'], border: '#faf5e8', borderA: .95, bw: 1.2, grat: '#b9a98a', gratA: .35, dim: '#2a2113', vignette: .1, pill: 'rgba(52,40,22,.9)', pillText: '#fbf4e2' },
  realistic: { label: 'Natural terrain · realistic', void: '#071b27', ocean: '#246b87', land: ['#6c8c58', '#7f8e63', '#9a9577', '#7a9167', '#ad9f7e'], border: '#385d51', borderA: .35, bw: .65, grat: '#c8e5de', gratA: .10, dim: '#0a1d26', vignette: .18, pill: 'rgba(9,32,30,.9)', pillText: '#f4f5e8' },
  satellite: { label: 'Satellite · photo-realistic', imagery: true, void: '#02070b', ocean: '#0b2a3d', land: ['#4f6b45', '#5d6e49', '#7c7a5c', '#5a7050', '#8a7d5e'], border: '#ffffff', borderA: .55, bw: .8, grat: '#ffffff', gratA: .16, dim: '#000000', vignette: .24, pill: 'rgba(8,16,22,.9)', pillText: '#ffffff' },
  blueprint: { label: 'Blueprint', void: '#071a3d', ocean: '#0f2f66', land: ['#1b4b9b', '#1d4fa3', '#1a4794', '#1e53aa', '#1c4d9e'], border: '#8fb8ff', borderA: .85, bw: 1, grat: '#8fb8ff', gratA: .2, dim: '#020b1d', vignette: .25, pill: 'rgba(255,255,255,.92)', pillText: '#0a2250' },
};

export const terrainSettingsOf = proj => {const light=lightingOf(proj);return reliefSettings({ ...THEMES[proj.theme]?.terrain, ...proj.terrain,...(light.enabled?{azimuth:light.azimuth,altitude:Math.max(5,light.altitude)}:{}) });};

// Texture tiles are seeded and cached: no per-frame noise or flickering in exports.
export const TEXTURES = { none: 'None', paper: 'Paper grain', grain: 'Film grain', linen: 'Linen', dots: 'Halftone dots', abstract: 'Abstract blotches', brush: 'Brush strokes' };
export const DEFAULT_TEXTURE = { type: 'none', strength: .3, scale: 1 };
const textureTiles = new Map();
function textureTile(type) {
  if (textureTiles.has(type)) return textureTiles.get(type);
  const tile = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(256, 256) : document.createElement('canvas');
  tile.width = tile.height = 256;
  const c = tile.getContext('2d');
  let seed = 72139;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  if (type === 'paper' || type === 'grain') {
    const image = c.createImageData(256, 256);
    for (let i = 0; i < image.data.length; i += 4) {
      const light = random() > .5;
      const rgb = type === 'paper' ? (light ? [255, 244, 214] : [65, 44, 20]) : (light ? [255, 255, 255] : [0, 0, 0]);
      image.data.set([...rgb, Math.round(random() * (type === 'paper' ? 100 : 150))], i);
    }
    c.putImageData(image, 0, 0);
    if (type === 'paper') {
      c.strokeStyle = 'rgba(77,53,24,.13)'; c.lineWidth = .7;
      for (let i = 0; i < 450; i++) {
        const x = random() * 256, y = random() * 256;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + random() * 6 - 3, y + random() * 2); c.stroke();
      }
    }
  } else if (type === 'linen') {
    for (let i = 0; i < 256; i += 4) {
      c.fillStyle = 'rgba(35,25,15,.3)'; c.fillRect(i, 0, 1, 256); c.fillRect(0, i, 256, 1);
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(i + 1, 0, 1, 256); c.fillRect(0, i + 1, 256, 1);
    }
  } else if (type === 'dots') {
    c.fillStyle = 'rgba(0,0,0,.5)';
    for (let y = 4; y < 256; y += 8) for (let x = 4; x < 256; x += 8) {
      c.beginPath(); c.arc(x, y, 1.2, 0, Math.PI * 2); c.fill();
    }
  }
  else if (type === 'abstract' || type === 'brush') {
    // Seamless: every shape is drawn at 9 wrapped offsets so the 256px tile repeats without seams.
    const wrap = draw => { for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) draw(ox, oy); };
    if (type === 'abstract') {
      for (let i = 0; i < 70; i++) {
        const x = random() * 256, y = random() * 256, r = 7 + random() * 34, rgb = random() > .5 ? '40,28,16' : '255,246,226', a = .08 + random() * .18;
        wrap((ox, oy) => {
          const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
          g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
          c.fillStyle = g; c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
        });
      }
      c.lineWidth = 1.1;
      for (let i = 0; i < 12; i++) {
        const x = random() * 256, y = random() * 256, r = 10 + random() * 40, a0 = random() * 6.28, a1 = a0 + 1 + random() * 3.2, rgb = random() > .5 ? '40,28,16' : '255,246,226', al = .18 + random() * .2;
        wrap((ox, oy) => { c.strokeStyle = `rgba(${rgb},${al})`; c.beginPath(); c.arc(x + ox, y + oy, r, a0, a1); c.stroke(); });
      }
    } else {
      c.lineCap = 'round';
      for (let i = 0; i < 36; i++) {
        const x = random() * 256, y = random() * 256, len = 70 + random() * 120, ang = (random() - .5) * .5 - .3, rgb = random() > .45 ? '40,28,16' : '255,248,232';
        const nb = 5 + Math.floor(random() * 9), bristles = Array.from({ length: nb }, (_, b) => ({ off: (b - nb / 2) * 1.5, start: random() * len * .15, l: len * (.55 + random() * .45), drift: (random() - .5) * 1.4, a: .06 + random() * .22, w: .8 + random() * .9 }));
        wrap((ox, oy) => {
          c.save(); c.translate(x + ox, y + oy); c.rotate(ang);
          for (const b of bristles) { c.strokeStyle = `rgba(${rgb},${b.a})`; c.lineWidth = b.w; c.beginPath(); c.moveTo(b.start, b.off); c.lineTo(b.start + b.l, b.off + b.drift); c.stroke(); }
          c.restore();
        });
      }
    }
  }
  textureTiles.set(type, tile); return tile;
}
export function drawTexture(ctx, W, H, texture) {
  const t = { ...DEFAULT_TEXTURE, ...texture };
  if (t.type === 'none' || !Object.hasOwn(TEXTURES, t.type) || t.strength <= 0) return;
  const pattern = ctx.createPattern(textureTile(t.type), 'repeat');
  if (!pattern) return;
  // Scale with output size so preview, PNG and video share the same appearance.
  const scale = Math.max(.1, Math.min(W, H) / 720 * t.scale);
  ctx.save(); ctx.globalAlpha = t.strength; ctx.scale(scale, scale);
  ctx.fillStyle = pattern; ctx.fillRect(0, 0, W / scale, H / scale); ctx.restore();
}

// ---------------------------------------------------------------- Geometry data
function buildSet(topo) {
  const [sx, sy] = topo.transform.scale, [tx, ty] = topo.transform.translate;
  const arcs = topo.arcs.map(a => {
    let x = 0, y = 0;
    return a.map(p => { x += p[0]; y += p[1]; return [x * sx + tx, y * sy + ty]; });
  });
  const ringPts = idxs => {
    const pts = [];
    idxs.forEach((ai, k) => {
      const a = ai >= 0 ? arcs[ai] : [...arcs[~ai]].reverse();
      for (let j = k ? 1 : 0; j < a.length; j++) pts.push(a[j]);
    });
    return pts;
  };
  const features = [], byName = new Map();
  let idx = 0;
  for (const g of topo.objects.countries.geometries) {
    const polys = g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : [];
    const rings = [];
    for (const poly of polys) poly.forEach((r, ri) => {
      const pts = ringPts(r);
      if (pts.length < 4) return;
      // Unwrap longitudes so rings crossing the antimeridian stay continuous (copies of the world cover the overflow).
      const raw = new Float64Array(pts.length * 2);
      let shift = 0, prevX = lonToX(pts[0][0]), yMean = 0;
      for (let i = 0; i < pts.length; i++) {
        const x0 = lonToX(pts[i][0]);
        if (x0 - prevX > .5) shift -= 1; else if (x0 - prevX < -.5) shift += 1;
        prevX = x0; raw[2 * i] = x0 + shift; raw[2 * i + 1] = latToY(pts[i][1]); yMean += raw[2 * i + 1];
      }
      yMean /= pts.length;
      let xy = raw;
      if (Math.abs(raw[2 * pts.length - 2] - raw[0]) > .5) { // ring that encircles a pole (Antarctica): close it below/above the map
        const yEdge = yMean > .5 ? 1.6 : -.6, last = raw[2 * pts.length - 2];
        xy = new Float64Array((pts.length + 3) * 2); xy.set(raw);
        xy.set([last, yEdge, raw[0], yEdge, raw[0], raw[1]], pts.length * 2);
        pts.push(null, null, null);
      }
      const n = pts.length;
      // signed area + centroid (shoelace)
      let a2 = 0, cx = 0, cy = 0;
      for (let i = 0; i < n - 1; i++) {
        const x0 = xy[2 * i], y0 = xy[2 * i + 1], x1 = xy[2 * i + 2], y1 = xy[2 * i + 3], cr = x0 * y1 - x1 * y0;
        a2 += cr; cx += (x0 + x1) * cr; cy += (y0 + y1) * cr;
      }
      const area = Math.abs(a2) / 2, rcy = a2 ? cy / (3 * a2) : xy[1];
      // `real` undoes Mercator's growth towards the poles, so Alaska or Svalbard do not look as big as they are drawn.
      rings.push({ xy, n, hole: ri > 0, area, real: area * Math.cos(yToLat(rcy) * RAD) ** 2, cx: a2 ? cx / (3 * a2) : xy[0], cy: rcy });
    });
    if (!rings.length) continue;
    const outer = rings.filter(r => !r.hole), biggest = outer.reduce((m, r) => (r.area > m.area ? r : m), outer[0] || rings[0]);
    const bigReal = outer.reduce((m, r) => Math.max(m, r.real), 0), mainRings = outer.filter(r => r.real >= bigReal * .3);
    const box = list => {
      const b = [Infinity, Infinity, -Infinity, -Infinity];
      for (const r of list) for (let i = 0; i < r.n; i++) {
        const x = r.xy[2 * i], y = r.xy[2 * i + 1];
        if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y;
      }
      return b;
    };
    const f = {
      name: g.properties?.name || String(g.id), tint: idx++ % 5, rings,
      bbox: box(rings),
      mainBox: box(mainRings.length ? mainRings : rings),
      cx: biggest.cx, cy: biggest.cy,
    };
    f.center = { lon: xToLon(f.cx), lat: yToLat(f.cy) };
    features.push(f); byName.set(f.name, f);
  }
  return { features, byName };
}

export function buildGeo(hiTopo, loTopo) {
  const hi = buildSet(hiTopo), lo = loTopo ? buildSet(loTopo) : hi;
  return {
    hi, lo, byName: hi.byName, names: hi.features.map(f => f.name).sort((a, b) => a.localeCompare(b)),
    pick: zoom => (zoom < 3.2 ? lo : hi),
  };
}

// Country packs are registered once, without adding regions to the world layer.
// Hand-made packs are checked here so a mistake fails with a readable message.
//   feature.properties: key (unique, what projects store), name (shown), level (any id; "country" = outline)
export function installCountryDetail(geo, pack) {
  if (!pack || typeof pack.country !== 'string' || !Array.isArray(pack.features) || !pack.features.length) throw Error('A country pack needs "country" and a non-empty "features" list.');
  const arcs = [], geometries = [], meta = [];
  pack.features.forEach((f, i) => {
    const p = f?.properties, g = f?.geometry;
    if (!p || !(p.key || p.name) || !isLevelId(p.level) || !g || !['Polygon', 'MultiPolygon'].includes(g.type)) throw Error(`Feature ${i} of the ${pack.country} pack needs properties.key (or name), properties.level and a Polygon or MultiPolygon geometry.`);
    const key = String(p.key ?? p.name);
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    const polyArcs = polys.map(poly => poly.map(ring => {
      let x = 0, y = 0;
      const arc = ring.map(q => { const d = [q[0] - x, q[1] - y]; x = q[0]; y = q[1]; return d; });
      arcs.push(arc); return [arcs.length - 1];
    }));
    geometries.push({type:'MultiPolygon', properties:{name:key}, arcs:polyArcs});
    meta.push({ key, name: String(p.name ?? p.key), level: p.level });
  });
  const set = buildSet({transform:{scale:[1,1],translate:[0,0]}, arcs, objects:{countries:{geometries}}});
  const levels = {division:[],district:[],local:[]};
  // buildSet drops a feature that has no drawable ring, so pair results with the input by key, in order.
  let j = 0;
  for (const f of set.features) {
    while (j < meta.length && meta[j].key !== f.name) j++;
    const m = meta[j++]; if (!m) break;
    f.key = m.key; f.name = m.name; f.level = m.level; f.country = pack.country;
    if (f.level === 'country') set.country = f;
    else { (levels[f.level] ||= []).push(f); if (geo.byName.has(f.key)) console.warn(`${pack.country} pack: key "${f.key}" is already used by a country or another region, so name targets may resolve to the wrong one. Keep keys unique, e.g. "${f.key} Region".`); geo.byName.set(f.key, f); }
  }
  const cities = Array.isArray(pack.cities) ? pack.cities.filter(c => Array.isArray(c) && typeof c[0] === 'string' && Number.isFinite(c[1]) && Number.isFinite(c[2])).map(c => [c[0], c[1], c[2], c[3] || pack.country]) : undefined;
  geo.details ||= new Map();
  geo.details.set(pack.country, {...set, levels, cities, defaultLevel:pack.defaultLevel, sources:pack.sources, defaultRegion:pack.defaultRegion, levelLabels:pack.levelLabels, ready:pack.ready, attribution:pack.attribution});
  geo.detailRevision = (geo.detailRevision || 0) + 1;
  return geo.details.get(pack.country);
}
export function detailRegions(proj, geo) {
  if(geo.historical)return mapBackgroundOf(proj).additionalRegions===false?[]:geo.additionalRegions||[];
  const a = areaOf(proj);
  const countries=detailCountriesOf(a),regions=country=>geo.details?.get(country)?.levels[detailLevelOf(geo, country, a.detailLevels?.[country] || a.detailLevel)] || [];
  return countries.length===1?regions(countries[0]):countries.flatMap(regions);
}
export function regionAt(proj, geo, lon, lat) {
  if(geo.historical)return mapBackgroundOf(proj).additionalRegions===false?null:countryAt({hi:{features:geo.additionalHitFeatures||[]}},lon,lat);
  return countryAt({hi:{features:detailRegions(proj,geo).map(f => ({...f,name:f.key}))}},lon,lat);
}

function ensureCum(r) {
  if (r.cum) return r;
  const cum = new Float64Array(r.n);
  for (let i = 1; i < r.n; i++) cum[i] = cum[i - 1] + Math.hypot(r.xy[2 * i] - r.xy[2 * i - 2], r.xy[2 * i + 1] - r.xy[2 * i - 1]);
  r.cum = cum; r.total = cum[r.n - 1];
  return r;
}

function inRing(r, x, y) {
  let inside = false;
  for (let i = 0, j = r.n - 1; i < r.n; j = i++) {
    const xi = r.xy[2 * i], yi = r.xy[2 * i + 1], xj = r.xy[2 * j], yj = r.xy[2 * j + 1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Name of the country under a longitude/latitude, or null for open water. */
export function countryAt(geo, lon, lat) {
  const x0 = ((lonToX(lon) % 1) + 1) % 1, y = latToY(lat);
  for (const f of geo.hitFeatures || geo.hi.features) {
    const b = f.bbox;
    if (y < b[1] || y > b[3]) continue;
    for (const x of [x0, x0 + 1, x0 - 1]) { // rings may be unwrapped past the date line
      if (x < b[0] || x > b[2]) continue;
      let inside = false;
      for (const r of f.rings) if (inRing(r, x, y)) inside = !inside;
      if (inside) return f.name;
    }
  }
  return null;
}

// ---------------------------------------------------------------- Map area: whole world or one country in detail
export const AREA_MODES = { world: 'World map', country: 'One country (detailed)' };
export const NEIGHBOR_MODES = { dim: 'Dimmed', show: 'Shown normally', hide: 'Hidden' };
export const DEFAULT_AREA = { mode: 'world', country: 'Bangladesh', neighbors: 'dim', fit: true, pad: .12, name: true, cities: true };
export const areaOf = proj => ({ ...DEFAULT_AREA, ...(proj.area || {}) });
// Names used by the built-in city list that differ from the map data.
const CITY_COUNTRY = { UAE: 'United Arab Emirates', 'Türkiye': 'Turkey', 'DR Congo': 'Dem. Rep. Congo', 'Côte d’Ivoire': "Côte d'Ivoire", USA: 'United States of America' };
/** Built-in cities ([name, lat, lon, country], set as geo.cities by the app) that belong to a country. */
export function citiesOf(geo, country) {
  return (geo.details?.get(country)?.cities || geo.cities || []).filter(c => (CITY_COUNTRY[c[3]] || c[3]) === country);
}
function focusFeature(proj, geo) {
  const a = areaOf(proj);
  return a.mode === 'country' ? geo.details?.get(a.country)?.country || geo.byName.get(a.country) || null : null;
}

// ---------------------------------------------------------------- Camera + projection
export const DEFAULT_CAM = { lon: 12, lat: 26, zoom: 1.3, bearing: 0, pitch: 0 };
const camFrom = i => ({ cx: lonToX(i.lon), cy: latToY(i.lat), zoom: i.zoom, bearing: i.bearing || 0, pitch: i.pitch || 0 });

/** Pre-computes everything needed to project world units to the screen. */
export function makeView(cam, W, H) {
  const unit = Math.min(W, H) / 720, b = cam.bearing * RAD, p = clamp(cam.pitch, 0, 75) * RAD, d = (H / 2) / Math.tan(FOV / 2);
  return { cam, W, H, unit, S: BASE_PX * unit * 2 ** cam.zoom, cx: cam.cx, cy: cam.cy, cb: Math.cos(b), sb: Math.sin(b), cp: Math.cos(p), sp: Math.sin(p), d, near: d * .06 };
}

/** Project one world point (with optional elevation in px) to the screen. */
export function project(v, X, Y, e = 0) {
  const u = (X - v.cx) * v.S, w = (Y - v.cy) * v.S, x1 = u * v.cb + w * v.sb, y1 = -u * v.sb + w * v.cb;
  const z = v.d - y1 * v.sp - e * v.cp, k = v.d / Math.max(z, v.near);
  return { x: v.W / 2 + x1 * k, y: v.H / 2 + (y1 * v.cp - e * v.sp) * k, k, z };
}

/** Inverse of project() for the ground plane: screen pixel -> {lon, lat}, or null above the horizon. */
export function screenToLonLat(v, sx, sy) {
  const px = sx - v.W / 2, py = sy - v.H / 2, den = v.cp + py * v.sp / v.d;
  if (den <= 1e-4) return null;
  const y1 = py / den, x1 = px * (v.d - y1 * v.sp) / v.d;
  const u = x1 * v.cb - y1 * v.sb, w = x1 * v.sb + y1 * v.cb;
  const X = v.cx + u / v.S, Y = v.cy + w / v.S;
  if (Y < 0 || Y > 1) return null;
  return { lon: ((xToLon(X) + 180) % 360 + 360) % 360 - 180, lat: yToLat(Y) };
}

// Scratch buffers holding view-space coordinates of the polyline being drawn.
let SX = new Float64Array(8192), SY = new Float64Array(8192), SZ = new Float64Array(8192);
function ensure(n) {
  if (SX.length >= n) return;
  const m = Math.max(n, SX.length * 2);
  SX = new Float64Array(m); SY = new Float64Array(m); SZ = new Float64Array(m);
}
function loadXY(v, xy, n, off) {
  ensure(n);
  const { S, cx, cy, cb, sb, cp, sp, d } = v;
  for (let i = 0; i < n; i++) {
    const u = (xy[2 * i] + off - cx) * S, w = (xy[2 * i + 1] - cy) * S, x1 = u * cb + w * sb, y1 = -u * sb + w * cb;
    SX[i] = x1; SY[i] = y1 * cp; SZ[i] = d - y1 * sp;
  }
}
function loadPt(v, i, X, Y, e) {
  const u = (X - v.cx) * v.S, w = (Y - v.cy) * v.S, x1 = u * v.cb + w * v.sb, y1 = -u * v.sb + w * v.cb;
  SX[i] = x1; SY[i] = y1 * v.cp - e * v.sp; SZ[i] = v.d - y1 * v.sp - e * v.cp;
}

/** Adds the loaded view-space polyline to the current canvas path, clipping against the camera near plane. */
function emit(ctx, v, n, closed) {
  const { W, H, d, near } = v, hw = W / 2, hh = H / 2;
  let all = true;
  for (let i = 0; i < n; i++) if (SZ[i] < near) { all = false; break; }
  if (all) {
    let k = d / SZ[0];
    ctx.moveTo(hw + SX[0] * k, hh + SY[0] * k);
    for (let i = 1; i < n; i++) { k = d / SZ[i]; ctx.lineTo(hw + SX[i] * k, hh + SY[i] * k); }
    if (closed) ctx.closePath();
    return;
  }
  if (closed) { // Sutherland-Hodgman against z = near
    const px = [], py = [];
    let pr = n - 1;
    for (let i = 0; i < n; i++) {
      const inC = SZ[i] >= near, inP = SZ[pr] >= near;
      if (inC !== inP) {
        const t = (near - SZ[pr]) / (SZ[i] - SZ[pr]);
        px.push(hw + (SX[pr] + (SX[i] - SX[pr]) * t) * d / near); py.push(hh + (SY[pr] + (SY[i] - SY[pr]) * t) * d / near);
      }
      if (inC) { const k = d / SZ[i]; px.push(hw + SX[i] * k); py.push(hh + SY[i] * k); }
      pr = i;
    }
    if (px.length >= 3) { ctx.moveTo(px[0], py[0]); for (let i = 1; i < px.length; i++) ctx.lineTo(px[i], py[i]); ctx.closePath(); }
    return;
  }
  let pen = false;
  for (let i = 0; i < n - 1; i++) {
    const a = i, b = i + 1, ia = SZ[a] >= near, ib = SZ[b] >= near;
    if (!ia && !ib) { pen = false; continue; }
    let ax = SX[a], ay = SY[a], az = SZ[a], bx = SX[b], by = SY[b], bz = SZ[b];
    const t = (near - SZ[a]) / (SZ[b] - SZ[a]);
    if (!ia) { ax = SX[a] + (SX[b] - SX[a]) * t; ay = SY[a] + (SY[b] - SY[a]) * t; az = near; }
    if (!ib) { bx = SX[a] + (SX[b] - SX[a]) * t; by = SY[a] + (SY[b] - SY[a]) * t; bz = near; }
    if (!pen || !ia) ctx.moveTo(hw + ax * d / az, hh + ay * d / az);
    ctx.lineTo(hw + bx * d / bz, hh + by * d / bz);
    pen = ib;
  }
}

function bboxVisible(v, b, off, margin = 40) {
  let minx = 1e12, miny = 1e12, maxx = -1e12, maxy = -1e12;
  for (let i = 0; i < 4; i++) {
    const p = project(v, (i & 1 ? b[2] : b[0]) + off, i & 2 ? b[3] : b[1], 0);
    if (p.z < v.near) return true;
    if (p.x < minx) minx = p.x; if (p.x > maxx) maxx = p.x; if (p.y < miny) miny = p.y; if (p.y > maxy) maxy = p.y;
  }
  return !(maxx < -margin || minx > v.W + margin || maxy < -margin || miny > v.H + margin);
}

// Resolution-independent detail thresholds: preview and export reveal the same geography.
export function detailVisibility(v, f, off = 0, start = 120, end = 200) {
  const b = f.mainBox || f.bbox;
  if (!bboxVisible(v, f.bbox, off)) return 0;
  const size = Math.max(b[2] - b[0], b[3] - b[1]) * v.S / v.unit;
  const t = clamp((size - start) / (end - start), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Background detail only. Explicit highlights, borders and picking retain full geometry. */
export function visibleDetailRegions(proj, geo, v) {
  const a = areaOf(proj), out = [], k0 = Math.round(v.cx);
  for (const country of detailCountriesOf(a)) {
    const pack = geo.details?.get(country), f = pack?.country || geo.byName.get(country);
    if (!f) continue;
    const copies = [];
    for (let off = k0 - 1; off <= k0 + 1; off++) {
      const alpha = detailVisibility(v, f, off);
      if (alpha) copies.push({ off, alpha });
    }
    if (!copies.length) continue;
    const level = detailLevelOf(geo, country, a.detailLevels?.[country] || a.detailLevel);
    for (const region of pack?.levels[level] || []) for (const copy of copies) {
      const alpha = copy.alpha * detailVisibility(v, region, copy.off, 6, 18);
      if (alpha) out.push({ region, off: copy.off, alpha });
    }
  }
  return out;
}

// ---------------------------------------------------------------- Locations
/** {kind:'city'|'point'|'country', name, lat, lon}. Countries resolve through the map data. */
export function lonLatOf(geo, loc) {
  if (!loc) return null;
  if (loc.kind === 'regions') { const f=featureForTarget(geo,loc); return f ? {lon:xToLon(f.cx),lat:yToLat(f.cy)} : null; }
  if (['country', 'region'].includes(loc.kind)) { const f = geo.byName.get(loc.name); return f ? { lon: f.center.lon, lat: f.center.lat } : null; }
  return Number.isFinite(loc.lat) && Number.isFinite(loc.lon) ? { lon: loc.lon, lat: loc.lat } : null;
}
export function resolveLoc(geo, loc, nearX) {
  let X, Y, bbox = null;
  if (['country', 'region', 'regions', 'polygon'].includes(loc?.kind)) {
    const f = ['regions','polygon'].includes(loc.kind) ? featureForTarget(geo,loc) : geo.byName.get(loc.name); if (!f) return null;
    X = f.cx; Y = f.cy; bbox = f.mainBox.slice();
  } else if (loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lon)) { X = lonToX(loc.lon); Y = latToY(loc.lat); } else return null;
  if (nearX != null) { const k = Math.round(nearX - X); X += k; if (bbox) { bbox[0] += k; bbox[2] += k; } }
  return { X, Y, bbox };
}

// ---------------------------------------------------------------- Plane routes (great circles)
const routeCache = new Map();

// ---- Drawn paths: the traveler follows waypoints the user clicked, in order.
export const PATH_CURVES = { smooth: 'Smooth curve', straight: 'Straight lines' };
const PATH_STEPS = 28;
/** Waypoints as world units, unwrapped so a path may cross the date line. */
function pathWorld(a) {
  const W = []; let prev = null;
  for (const p of Array.isArray(a.path) ? a.path : []) {
    if (!p || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) continue;
    let X = lonToX(p.lon); if (prev !== null) X += Math.round(prev - X);
    prev = X; W.push([X, latToY(p.lat)]);
  }
  return W;
}
function densifyPath(W, curve, closed = false) {
  const corners = W.length;
  if (closed) W = [...W, W[0]];
  const pts = [], idx = [], n = W.length;
  if (curve === 'straight' || n < 3) {
    for (let i = 0; i < n - 1; i++) {
      idx.push(pts.length);
      for (let k = 0; k < PATH_STEPS; k++) { const f = k / PATH_STEPS; pts.push([lerp(W[i][0], W[i + 1][0], f), lerp(W[i][1], W[i + 1][1], f)]); }
    }
    idx.push(pts.length); pts.push(W[n - 1].slice());
    return { pts, idx };
  }
  // Centripetal Catmull-Rom through every waypoint: smooth, never overshoots or loops.
  const ext = [closed ? W[corners - 1] : [2 * W[0][0] - W[1][0], 2 * W[0][1] - W[1][1]], ...W, closed ? W[1] : [2 * W[n - 1][0] - W[n - 2][0], 2 * W[n - 1][1] - W[n - 2][1]]];
  const dist = (p, q) => Math.max(1e-6, Math.hypot(q[0] - p[0], q[1] - p[1])) ** .5;
  for (let i = 0; i < n - 1; i++) {
    const P0 = ext[i], P1 = ext[i + 1], P2 = ext[i + 2], P3 = ext[i + 3];
    const t0 = 0, t1 = t0 + dist(P0, P1), t2 = t1 + dist(P1, P2), t3 = t2 + dist(P2, P3);
    idx.push(pts.length);
    for (let k = 0; k < PATH_STEPS; k++) {
      const t = t1 + (t2 - t1) * k / PATH_STEPS;
      const mix = (A, B, ta, tb) => [((tb - t) * A[0] + (t - ta) * B[0]) / (tb - ta), ((tb - t) * A[1] + (t - ta) * B[1]) / (tb - ta)];
      const A1 = mix(P0, P1, t0, t1), A2 = mix(P1, P2, t1, t2), A3 = mix(P2, P3, t2, t3);
      pts.push(mix(mix(A1, A2, t0, t2), mix(A2, A3, t1, t3), t1, t2));
    }
  }
  idx.push(pts.length); pts.push(W[n - 1].slice());
  return { pts, idx };
}
function pathRoute(a) {
  const W = [];
  for (const p of pathWorld(a)) if (!W.length || Math.hypot(p[0] - W[W.length - 1][0], p[1] - W[W.length - 1][1]) > 1e-7) W.push(p);
  if (W.length < 2) return null;
  let closed = a.type === 'shape' && ['zone','noFly','area'].includes(a.shape) && W.length >= 3;
  if (closed && Math.hypot(W[0][0] - W.at(-1)[0], W[0][1] - W.at(-1)[1]) < 1e-7) W.pop();
  closed &&= W.length >= 3;
  const curve = a.curve === 'straight' ? 'straight' : 'smooth', key = `path|${closed}|${curve}|${W.map(p => p[0].toFixed(12) + ',' + p[1].toFixed(12)).join(';')}`, hit = routeCache.get(a.id);
  if (hit && hit.key === key) return hit;
  const { pts, idx } = densifyPath(W, curve, closed), N = pts.length, X = new Float64Array(N), Y = new Float64Array(N), cum = new Float64Array(N);
  let minX = Infinity, maxX = -Infinity;
  for (let i = 0; i < N; i++) {
    X[i] = pts[i][0]; Y[i] = pts[i][1]; minX = Math.min(minX, X[i]); maxX = Math.max(maxX, X[i]);
    if (i) cum[i] = cum[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]);
  }
  const route = { key, n: N, X, Y, cum, total: cum[N - 1], mid: (minX + maxX) / 2, wpIdx: idx, A: { lon: xToLon(X[0]), lat: yToLat(Y[0]) }, B: { lon: xToLon(X[N - 1]), lat: yToLat(Y[N - 1]) } };
  routeCache.set(a.id, route);
  return route;
}

export function planeRoute(geo, a) {
  if (a.mode === 'path') return pathRoute(a);
  const A = lonLatOf(geo, a.type === 'object' ? a.place : a.from), B = lonLatOf(geo, a.to);
  if (!A || !B) return null;
  const key = `${A.lat},${A.lon},${B.lat},${B.lon}`, hit = routeCache.get(a.id);
  if (hit && hit.key === key) return hit;
  const N = 160, X = new Float64Array(N + 1), Y = new Float64Array(N + 1);
  const p1 = A.lat * RAD, l1 = A.lon * RAD, p2 = B.lat * RAD, l2 = B.lon * RAD;
  const dl = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2, delta = 2 * Math.asin(Math.min(1, Math.sqrt(dl)));
  let prevLon = A.lon;
  for (let i = 0; i <= N; i++) {
    const f = i / N;
    let lat, lon;
    if (delta < 1e-6) { lat = lerp(A.lat, B.lat, f); lon = lerp(A.lon, B.lon, f); } else {
      const s = Math.sin(delta), a1 = Math.sin((1 - f) * delta) / s, b1 = Math.sin(f * delta) / s;
      const x = a1 * Math.cos(p1) * Math.cos(l1) + b1 * Math.cos(p2) * Math.cos(l2), y = a1 * Math.cos(p1) * Math.sin(l1) + b1 * Math.cos(p2) * Math.sin(l2), z = a1 * Math.sin(p1) + b1 * Math.sin(p2);
      lat = Math.atan2(z, Math.hypot(x, y)) / RAD; lon = Math.atan2(y, x) / RAD;
    }
    while (lon - prevLon > 180) lon -= 360;
    while (lon - prevLon < -180) lon += 360;
    prevLon = lon;
    X[i] = lonToX(lon); Y[i] = latToY(lat);
  }
  const cum = new Float64Array(N + 1);
  for (let i = 1; i <= N; i++) cum[i] = cum[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]);
  const route = { key, n: N + 1, X, Y, cum, total: cum[N], mid: (X[0] + X[N]) / 2, A, B };
  routeCache.set(a.id, route);
  return route;
}
function routeAt(r, s) { // s in 0..1 of the arc length
  const target = clamp01(s) * r.total;
  let lo = 0, hi = r.n - 1;
  while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (r.cum[mid] <= target) lo = mid; else hi = mid; }
  const seg = r.cum[hi] - r.cum[lo], f = seg > 0 ? (target - r.cum[lo]) / seg : 0;
  return { X: lerp(r.X[lo], r.X[hi], f), Y: lerp(r.Y[lo], r.Y[hi], f), i: lo, f };
}
function routeBox(r) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < r.n; i++) { b[0] = Math.min(b[0], r.X[i]); b[1] = Math.min(b[1], r.Y[i]); b[2] = Math.max(b[2], r.X[i]); b[3] = Math.max(b[3], r.Y[i]); }
  return b;
}
function routeHeading(r, s) { // compass heading (0 = north, clockwise) of the route at arc position s
  const a = routeAt(r, Math.max(0, s - .02)), b = routeAt(r, Math.min(1, s + .02));
  return Math.atan2(b.X - a.X, -(b.Y - a.Y)) / RAD;
}

// ---------------------------------------------------------------- Camera presets
function fitZoom(b, W, H, pad, min = .6, max = 10) {
  const unit = Math.min(W, H) / 720, bw = Math.max(1e-6, b[2] - b[0]), bh = Math.max(1e-6, b[3] - b[1]);
  return clamp(Math.log2(Math.min(W * (1 - pad) / bw, H * (1 - pad) / bh) / (BASE_PX * unit)), min, max);
}
const turn = (a, b) => ((b - a + 540) % 360) - 180; // shortest signed angle

/** The start view: the saved start camera, or (country map with "fit") the view that frames the chosen country. */
export function startCam(proj, geo, W, H) {
  const i = proj.camera.init, ar = areaOf(proj), f = ar.mode === 'country' && ar.fit ? focusFeature(proj, geo) : null;
  if (!f) return camFrom(i);
  const b = f.mainBox, bw = b[2] - b[0], bh = b[3] - b[1], rot = (i.bearing || 0) * RAD, ac = Math.abs(Math.cos(rot)), as = Math.abs(Math.sin(rot));
  const turned = [0, 0, bw * ac + bh * as, bw * as + bh * ac]; // box of the country once the map is rotated
  const zoom = fitZoom(turned, W, H, ar.pad * 2, .5, 12) - (clamp(i.pitch || 0, 0, 75) / 75) * .45;
  return { cx: (b[0] + b[2]) / 2, cy: (b[1] + b[3]) / 2, zoom, bearing: i.bearing || 0, pitch: i.pitch || 0 };
}

// "Fly-to" path with smooth zoom-out-and-in (van Wijk & Nuij), progress k in 0..1.
function fly(from, to, k, W, H) {
  const unit = Math.min(W, H) / 720, rho = 1.42, rho2 = rho * rho;
  const dx = to.cx - from.cx, dy = to.cy - from.cy, u1 = Math.hypot(dx, dy) * BASE_PX * unit * 2 ** from.zoom;
  const out = { bearing: from.bearing + turn(from.bearing, to.bearing) * k, pitch: lerp(from.pitch, to.pitch, k) };
  if (u1 < 1e-3) return { ...out, cx: from.cx, cy: from.cy, zoom: lerp(from.zoom, to.zoom, k) };
  const w0 = Math.max(W, H), w1 = w0 / 2 ** (to.zoom - from.zoom);
  const r = i => { const b = (w1 * w1 - w0 * w0 + (i ? -1 : 1) * rho2 * rho2 * u1 * u1) / (2 * (i ? w1 : w0) * rho2 * u1); return Math.log(Math.sqrt(b * b + 1) - b); };
  const r0 = r(0), S = (r(1) - r0) / rho, s = k * S;
  const w = Math.cosh(r0) / Math.cosh(r0 + rho * s), u = (w0 / rho2) * (Math.cosh(r0) * Math.tanh(r0 + rho * s) - Math.sinh(r0)) / u1;
  return { ...out, cx: lerp(from.cx, to.cx, k >= 1 ? 1 : u), cy: lerp(from.cy, to.cy, k >= 1 ? 1 : u), zoom: k >= 1 ? to.zoom : from.zoom - Math.log2(w) };
}

function shotState(s, from, tr, frame, c) {
  const t = ease(s.easing, tr), { geo, W, H, project: pr } = c;
  switch (s.preset) {
    case 'keyframed': {
      return camFrom(cameraTrackPoseAt(pr, geo, W, H, s, frame));
    }
    case 'flyTo': case 'swoop': {
      const r = resolveLoc(geo, s.target, from.cx); if (!r) return from;
      const fit = s.autoFit && ['country', 'region', 'regions', 'polygon'].includes(s.target.kind) && r.bbox;
      return fly(from, {
        cx: fit ? (r.bbox[0] + r.bbox[2]) / 2 : r.X, cy: fit ? (r.bbox[1] + r.bbox[3]) / 2 : r.Y,
        zoom: fit ? fitZoom(r.bbox, W, H, .24) : s.zoom, pitch: s.pitch, bearing: s.bearing,
      }, t, W, H);
    }
    case 'worldView': {
      const w = startCam(pr, geo, W, H); w.cx += Math.round(from.cx - w.cx);
      return fly(from, { ...w, pitch: 0, bearing: 0 }, t, W, H);
    }
    case 'pushIn': return { ...from, zoom: lerp(from.zoom, from.zoom + s.amount, t) };
    case 'pullBack': return { ...from, zoom: lerp(from.zoom, Math.max(.4, from.zoom - s.amount), t) };
    case 'orbit': return { ...from, bearing: from.bearing + s.degrees * t, pitch: lerp(from.pitch, s.pitch, t), zoom: lerp(from.zoom, from.zoom + s.amount, t) };
    case 'tilt': return { ...from, pitch: lerp(from.pitch, s.pitch, t), zoom: lerp(from.zoom, from.zoom + s.amount, t) };
    case 'panTo': {
      const r = resolveLoc(geo, s.target, from.cx); if (!r) return from;
      return { ...from, cx: lerp(from.cx, r.X, t), cy: lerp(from.cy, r.Y, t) };
    }
    case 'framePlane': {
      const a = pr.actions.find(x => x.id === s.planeId && (x.type === 'plane' || x.type === 'object')), r = a && planeRoute(geo, a); if (!r) return from;
      const b = routeBox(r), off = Math.round(from.cx - (b[0] + b[2]) / 2); b[0] += off; b[2] += off;
      return fly(from, { cx: (b[0] + b[2]) / 2, cy: (b[1] + b[3]) / 2, zoom: fitZoom(b, W, H, .38), pitch: s.pitch, bearing: s.bearing }, t, W, H);
    }
    case 'followPlane': {
      let a = pr.actions.find(x => x.id === s.planeId && ['plane','object','pin'].includes(x.type)); if (!a) return from;
      const group = pr.actions.find(g => g.type === 'group' && g.memberIds.includes(a.id));
      if (group) {
        a={...a};
        for(const key of ['place','from','to'])if(a[key]&&!Number.isFinite(a[key].lon)){
          const p=resolveLoc(geo,a[key]);if(p)a[key]={...a[key],kind:'point',lon:xToLon(p.X),lat:yToLat(p.Y)};
        }
        a = transformGroupObject(a, group, frame);
      }
      const r = a.type === 'plane' ? planeRoute(geo, a) : pinRoute(geo, a);
      const q = ease(a.easing, a.type === 'object' ? objectMoveProgress(a, frame) : actionProgress(a, frame));
      const p = r ? routeAt(r, q) : objectLocationAt({cx:from.cx},geo,a,frame); if (!p) return from;
      const X = p.X + Math.round(from.cx - p.X), blend = ease('easeOut', tr * 3.2), settle = ease('easeInOut', tr * 2);
      return {
        cx: lerp(from.cx, X, blend), cy: lerp(from.cy, p.Y, blend), zoom: lerp(from.zoom, s.zoom, settle), pitch: lerp(from.pitch, s.pitch, settle),
        bearing: s.lockHeading && r ? from.bearing + turn(from.bearing, routeHeading(r, q)) * settle : from.bearing,
      };
    }
    default: return from;
  }
}

function evalShot(s, from, frame, c) {
  const end = s.start + s.dur;
  frame = Math.min(frame, end);
  from = s.sourceFrom || from;
  s = mapSourceItem(s);
  const keys = animationKeysOf(s);
  return shotState(s, from, clamp01((frame - keys.start) / Math.max(1, keys.end - keys.start)), Math.min(frame, end), c);
}

/** Sample a preset into two visible endpoint keys, retaining its motion curve inside the pair. */
export function sampleCameraPreset(proj,geo,W,H,shot,fromPose) {
  const from=camFrom(fromPose),c={geo,W,H,project:{...proj,actions:proj.actions.map(mapSourceItem)}},samples=[];
  const count=Math.min(180,Math.max(1,shot.dur));
  for(let i=0;i<=count;i++){
    const t=i/count,pose=evalShot({...shot,sourceFrom:shot.sourceFrom||from},from,shot.start+t*shot.dur,c);
    samples.push({t,values:{lon:clamp(xToLon(pose.cx),-540,540),lat:clamp(yToLat(pose.cy),-85,85),zoom:clamp(pose.zoom,0,14),pitch:clamp(pose.pitch,0,75),bearing:clamp(pose.bearing,-3600,3600)}});
  }
  return samples;
}

/** Follow pairs keep their object link; samples remain a fallback for deleted targets. */
function liveCameraKeys(proj, geo, W, H, track) {
  let keys = track.cameraKeys;
  const pairs = cameraPairsOf(track);
  for (const start of track.cameraKeys || []) {
    if (!start.follow || !start.samples?.length || !proj.actions.some(a => a.id === start.follow.planeId)) continue;
    const end = track.cameraKeys.find(k => k.pairId === start.pairId && k.pairRole === 'end'); if (!end) continue;
    const shot = makeShot('followPlane', start.frame, {...start.follow, dur:end.frame-start.frame});
    const samples = sampleCameraPreset(proj,geo,W,H,shot,start.follow.from);
    const adjust = (key, old, next) => ({...key,values:Object.fromEntries(Object.entries(key.values).map(([field,value]) => [field,clamp(next[field]+value-old[field],...CAMERA_FIELDS[field])]))});
    const first = {...adjust(start,start.samples[0].values,samples[0].values),samples};
    const last = adjust(end,start.samples.at(-1).values,samples.at(-1).values);
    keys = keys.map(k => k.id === start.id ? first : k.id === end.id ? last : k);
  }
  // Manual framing keys are offsets from the saved follow curve. Rebase them
  // onto the live route, just as we do for the follow pair's own endpoints.
  keys = keys?.map(key => {
    if (key.pairId) return key;
    const values = {...key.values};
    for (const field of ['lon', 'lat']) {
      if (values[field] === undefined) continue;
      const pair = pairs.find(p => p.start.follow && p.start.frame <= key.frame && cameraPairOwnsField(pairs, p, field, key.frame));
      if (!pair) continue;
      const live = keys.find(k => k.id === pair.start.id);
      values[field] = clamp(values[field] + cameraSampleAt(live, pair.end, key.frame, field) - cameraSampleAt(pair.start, pair.end, key.frame, field), ...CAMERA_FIELDS[field]);
    }
    return {...key, values};
  });
  return keys;
}
export function cameraTrackPoseAt(proj, geo, W, H, track, frame) {
  const keys = liveCameraKeys(proj, geo, W, H, track);
  return cameraPoseAt(keys === track.cameraKeys ? track : {...track,cameraKeys:keys},frame);
}

/** Store an edited live pose in the saved curve's reference coordinates. */
export function putCameraTrackKey(proj, geo, W, H, track, frame, values, id) {
  const keys = liveCameraKeys(proj, geo, W, H, track);
  const stored = id ? track.cameraKeys?.find(k => k.id === id) : track.cameraKeys?.find(k => !k.pairId && k.frame === frame);
  const live = stored && keys?.find(k => k.id === stored.id);
  const pairs = cameraPairsOf(track);
  values = Object.fromEntries(Object.entries(values).map(([field, value]) => {
    let shift = live?.values[field] !== undefined ? live.values[field] - stored.values[field] : 0;
    if (!stored?.pairId && ['lon', 'lat'].includes(field)) {
      const pair = pairs.find(p => p.start.follow && p.start.frame <= frame && cameraPairOwnsField(pairs, p, field, frame));
      if (pair) shift = cameraSampleAt(keys.find(k => k.id === pair.start.id), pair.end, frame, field) - cameraSampleAt(pair.start, pair.end, frame, field);
    }
    return [field, clamp(value - shift, ...CAMERA_FIELDS[field])];
  }));
  return putCameraKey(track, frame, values, id);
}

/** Camera state at a frame: start view followed by each preset shot in order. */
export function cameraAt(proj, geo, W, H, frame) {
  const init = startCam(proj, geo, W, H), shots = proj.shots.filter(s => s.visible !== false && (!proj.camera.activeTrack || !proj.shots.some(a=>a.id===proj.camera.activeTrack) || s.id===proj.camera.activeTrack)).sort((a, b) => a.start - b.start), c = { geo, W, H, project: { ...proj, actions: proj.actions.map(mapSourceItem) } };
  let prev = null;
  for (const s of shots) {
    if (frame < s.start) break;
    prev = { s, from: prev ? evalShot(prev.s, prev.from, s.start, c) : init };
  }
  return prev ? evalShot(prev.s, prev.from, frame, c) : init;
}

// ---------------------------------------------------------------- Drawing helpers
function rrect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
// ---------------------------------------------------------------- Label style (project-wide, with optional per-item override)
export const LABEL_SHAPES = { pill: 'Pill', rounded: 'Rounded box', square: 'Square box', tag: 'Tag with pointer', none: 'Text only' };
export const LABEL_WEIGHTS = [[400, 'Regular'], [600, 'Semibold'], [700, 'Bold'], [800, 'Extra bold']];
export const DEFAULT_LABEL_STYLE = { font: 'Arial', weight: 600, italic: false, size: 14, caps: false, spacing: 0, textPath: 'straight', curveAngle: 90, shape: 'pill', placement: 'screen', useTheme: true, text: '#ffffff', bg: '#0c1c28', bgAlpha: .9, border: '#ffffff', borderW: 0, halo: false, shadow: false };
export const LABEL_PRESETS = {
  antique: { label: 'Antique serif capitals', style: { ...ANTIQUE_LABEL } },
  documentary: { label: 'War documentary · military lettering', style: { ...DOCUMENTARY_LABEL } },
  atlasGround: { label: 'Atlas serif · fixed to map', style: { placement: 'map', scaleMode: 'fixed', font: 'Libre Baskerville', weight: 700, size: 48, shape: 'none', halo: true, haloWidth: .08, useTheme: false, text: '#d5e3df', bg: '#172c30', spacing: 8 } },
  curved: { label: 'Curved atlas text', style: { placement:'map', shape:'none', font:'Libre Baskerville', size:36, halo:true, textPath:'arc', curveAngle:90 } },
  default: { label: 'Default pill', style: { placement: 'screen' } },
  clean: { label: 'Clean text', style: { placement: 'screen', shape: 'none', halo: true, weight: 700, size: 17 } },
  map2d: { label: '2D · Attached to map', style: { placement: 'map', shape: 'none', halo: true, weight: 700, size: 17 } },
  atlas: { label: 'Atlas capitals', style: { placement: 'screen', font: 'Cinzel', weight: 700, caps: true, spacing: 14, size: 15, shape: 'none', halo: true } },
  news: { label: 'News banner', style: { placement: 'screen', font: 'Oswald', weight: 700, caps: true, spacing: 6, size: 16, shape: 'square', useTheme: false, bg: '#e63946', text: '#ffffff', bgAlpha: 1, shadow: true } },
  tag: { label: 'Yellow tag', style: { placement: 'screen', font: 'Poppins', weight: 700, size: 15, shape: 'tag', useTheme: false, bg: '#ffd166', text: '#1b1b1b', bgAlpha: 1, shadow: true } },
  ribbon: { label: 'Black ribbon (for image badges)', style: { placement: 'screen', font: 'Cinzel', weight: 700, size: 16, spacing: 4, shape: 'rounded', useTheme: false, bg: '#111111', text: '#ffffff', bgAlpha: 1, border: '#ffffff', borderW: 1.5, shadow: true } },
  hand: { label: 'Handwritten', style: { placement: 'screen', font: 'Caveat', weight: 700, size: 24, shape: 'none', halo: true } },
  bangla: { label: 'Bangla (বাংলা)', style: { placement: 'screen', font: 'Hind Siliguri', weight: 600, size: 17 } },
};
/** Project style, then the item's own override (if any), on top of the defaults. */
export function labelStyleOf(proj, item) { return { ...DEFAULT_LABEL_STYLE, ...(proj.labelStyle || {}), ...(item?.labelStyle || {}) }; }
// Local-area labels omit their parent suffix on the basemap.
const routeLabelKey = text => String(text).split(' · ')[0].trim().toLowerCase();
// Polygon intersections and eased progress can differ by rounding at a border.
const passedRouteEntry = (progress, entry) => progress + 1e-10 >= entry;
/** Every font family the project needs, so the editor and exporter can load them first. */
export function mapFontsUsed(proj) {
  const out = new Set([cleanFont(labelStyleOf(proj).font)]);
  const atlas = atlasLabelSettings(proj.atlasLabels);
  if (atlas.countries || atlas.oceans) out.add(cleanFont(atlas.font));
  for (const a of proj.actions) {
    if (a.labelStyle?.font) out.add(cleanFont(a.labelStyle.font));
    if(a.type==='object'&&['banner','portrait'].includes(a.glyph))out.add(cleanFont(a.plaqueFont||'Georgia'));
  }
  return [...out];
}
function drawLabel(ctx, v, th, l, st) {
  const zoomScale = st.scaleMode === 'world' ? 2 ** (v.cam.zoom - (st.referenceZoom ?? 3)) : 1;
  const fs = Math.max(4, Math.round(st.size * v.unit * (l.scale || 1) * zoomScale)), text = st.caps ? String(l.text).toUpperCase() : String(l.text);
  ctx.save();
  ctx.font = `${st.italic ? 'italic ' : ''}${st.weight} ${fs}px ${fontStack(st.font)}`;
  const ls = fs * st.spacing / 100; if ('letterSpacing' in ctx) ctx.letterSpacing = ls.toFixed(2) + 'px';
  const curved=st.textPath==='arc';
  let glyphs=null,bounds=null;
  if(curved){
    if('letterSpacing' in ctx)ctx.letterSpacing='0px';
    glyphs=curvedGlyphs(text,t=>ctx.measureText(t).width,ls,st.curveAngle??90);
    const xs=[],ys=[];
    for(const g of glyphs)for(const dx of [-g.width/2-fs*.35,g.width/2+fs*.35])for(const dy of [-fs,fs]){xs.push(g.x+dx*Math.cos(g.angle)-dy*Math.sin(g.angle));ys.push(g.y+dx*Math.sin(g.angle)+dy*Math.cos(g.angle));}
    bounds={x0:Math.min(0,...xs),x1:Math.max(0,...xs),y0:Math.min(0,...ys),y1:Math.max(0,...ys)};
  }
  const boxed = !curved && st.shape !== 'none', w = ctx.measureText(text).width + (boxed ? fs * 1.5 : 0), h = fs * 1.9;
  const bg = st.useTheme ? th.pill : st.bg, fg = st.useTheme ? th.pillText : st.text, bgA = st.useTheme ? 1 : st.bgAlpha, a0 = clamp01(l.alpha);
  let x = l.x, y = l.y;
  if (st.placement === 'map' && l.ground) {
    const q = project(v, l.ground.X, l.ground.Y);
    if (q.z <= v.near) { ctx.restore(); return; }
    x = l.groundOffset?.x ?? 0; y = l.groundOffset?.y ?? 0;
    // Keep the entire label in front of the near plane, including its tag/halo.
    const pad = fs * .35, bottom = h / 2 + (st.shape === 'tag' ? fs * .55 : 0) + pad;
    const angle = (l.angle || 0) * RAD, ac = Math.cos(angle), as = Math.sin(angle);
    for (const dx of bounds?[bounds.x0,bounds.x1]:[-w / 2 - pad, w / 2 + pad]) for (const dy of bounds?[bounds.y0,bounds.y1]:[-h / 2 - pad, bottom]) {
      const rx = x + dx * ac - dy * as, ry = y + dx * as + dy * ac;
      if (q.z - (-v.sb * rx + v.cb * ry) * v.sp <= v.near) { ctx.restore(); return; }
    }
    const u = (l.ground.X - v.cx) * v.S, z = (l.ground.Y - v.cy) * v.S;
    const x1 = u * v.cb + z * v.sb, t = x1 * q.k * v.sp / q.z;
    // Local map axes projected at the anchor: text rotates and foreshortens
    // with the ground, including its local perspective scale.
    ctx.transform(q.k * v.cb - t * v.sb, -v.cp * q.k * q.k * v.sb,
      q.k * v.sb + t * v.cb, v.cp * q.k * q.k * v.cb, q.x, q.y);
  }
  if (l.angle) { ctx.translate(x, y); ctx.rotate(l.angle * RAD); x = y = 0; }
  const x0 = x - w / 2, y0 = y - h / 2;
  if (boxed) {
    const path = () => {
      rrect(ctx, x0, y0, w, h, st.shape === 'pill' ? h / 2 : st.shape === 'rounded' ? h * .28 : fs * .08);
      if (st.shape === 'tag') { ctx.moveTo(x - fs * .45, y0 + h - .5); ctx.lineTo(x, y0 + h + fs * .55); ctx.lineTo(x + fs * .45, y0 + h - .5); ctx.closePath(); }
    };
    if (bgA > 0) {
      ctx.globalAlpha = a0 * bgA; ctx.fillStyle = bg;
      if (st.shadow) { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = fs * .5; ctx.shadowOffsetY = fs * .15; }
      path(); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    }
    if (st.borderW > 0) { ctx.globalAlpha = a0; ctx.strokeStyle = st.border; ctx.lineWidth = st.borderW * v.unit; ctx.lineJoin = 'round'; path(); ctx.stroke(); }
  }
  ctx.globalAlpha = a0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if(curved){
    ctx.fillStyle=fg;ctx.strokeStyle=bg;ctx.lineJoin='round';ctx.lineWidth=fs*(st.haloWidth??.26);
    if(st.shadow){ctx.shadowColor='rgba(0,0,0,.6)';ctx.shadowBlur=fs*.35;ctx.shadowOffsetY=fs*.08;}
    for(const g of glyphs){ctx.save();ctx.translate(x+g.x,y+g.y);ctx.rotate(g.angle);if(st.halo)ctx.strokeText(g.char,0,fs*.05);ctx.fillText(g.char,0,fs*.05);ctx.restore();}
    ctx.restore();return;
  }
  const tx = x + ls / 2, ty = y + fs * .05;
  if (st.halo) { ctx.lineJoin = 'round'; ctx.lineWidth = fs * (st.haloWidth ?? .26); ctx.strokeStyle = bg; ctx.strokeText(text, tx, ty); }
  if (!boxed && st.shadow) { ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = fs * .35; ctx.shadowOffsetY = fs * .08; }
  ctx.fillStyle = fg; ctx.fillText(text, tx, ty);
  ctx.restore();
}
const bounce = t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; };
// Timeline length controls visibility; animation duration controls the reveal/movement.
const animationDuration = a => a.animDur ?? a.dur;
export const actionProgress = (a, frame) => { const keys = animationKeysOf(a); return clamp01((frame - keys.start) / Math.max(1, keys.end - keys.start)); };
export const objectMoveProgress = (a, frame) => a.moveStart === undefined ? actionProgress(a, frame) : clamp01((frame - a.moveStart) / Math.max(1, a.moveEnd - a.moveStart));
const actAlpha = (a, frame) => frame >= (a.clipStart ?? a.start) && frame < (a.clipEnd ?? a.start + a.dur) ? (a.groupOpacity??1)*(a.opacity??1) : 0;

function groundCircle(ctx, v, X, Y, rPx, off = 0) { // circle of radius rPx screen-pixels (at the map's scale) lying on the map
  const r = rPx / v.S, xy = new Float64Array(2 * 49);
  for (let i = 0; i < 49; i++) { xy[2 * i] = X + off + Math.cos(i / 48 * Math.PI * 2) * r; xy[2 * i + 1] = Y + Math.sin(i / 48 * Math.PI * 2) * r; }
  loadXY(v, xy, 49, 0); emit(ctx, v, 49, true);
}
function glowStroke(ctx, color, w, alpha, glow = true) {
  ctx.strokeStyle = color;
  if (glow) { ctx.globalAlpha = alpha * .14; ctx.lineWidth = w * 4.2; ctx.stroke(); ctx.globalAlpha = alpha * .3; ctx.lineWidth = w * 2; ctx.stroke(); }
  ctx.globalAlpha = alpha; ctx.lineWidth = w; ctx.stroke();
}
function headDot(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
  g.addColorStop(0, color); g.addColorStop(.35, color); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save(); ctx.globalAlpha = alpha * .55; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = alpha; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r * .8, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}

// Realistic terrain without animated/noisy texture.
// Instead of overlaying grain, we create terrain-like variation from per-country
// gradients and deterministic color shifts. This keeps the map clean while still
// looking more physical and topographic.
const rgbHex = hex => ({ r: parseInt(hex.slice(1, 3), 16), g: parseInt(hex.slice(3, 5), 16), b: parseInt(hex.slice(5, 7), 16) });
const mixColor = (a, b, t) => {
  const A = rgbHex(a), B = rgbHex(b), m = (x, y) => Math.round(x + (y - x) * clamp(t, 0, 1));
  return `rgb(${m(A.r, B.r)}, ${m(A.g, B.g)}, ${m(A.b, B.b)})`;
};
const hash01 = (x, y, z = 0) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return s - Math.floor(s);
};
function terrainLandStyle(ctx, v, f, k, th) {
  const base = th.land[f.tint] || th.land[0] || '#7b8f66';
  const lat = Math.abs(f.center?.lat || 0) / 90;
  const seed = hash01(f.cx || 0, f.cy || 0, f.tint || 0);
  const verdant = mixColor(base, '#6f9457', .16 * (1 - lat) + .08 * seed);
  const dry = mixColor(base, '#aa9b72', .14 * lat + .08 * (1 - seed));
  const peak = mixColor(base, '#d1c4a1', .22 + .08 * seed);
  const shade = mixColor(base, '#4d6841', .26 + .10 * (1 - seed));
  const b = f.mainBox || f.bbox;
  const p0 = project(v, b[0] + k, b[1]);
  const p1 = project(v, b[2] + k, b[3]);
  if (![p0.x, p0.y, p1.x, p1.y].every(Number.isFinite)) return base;
  const g = ctx.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
  g.addColorStop(0, peak);
  g.addColorStop(.28, verdant);
  g.addColorStop(.62, dry);
  g.addColorStop(1, shade);
  return g;
}
function naturalWater(ctx,v) {
  const g=ctx.createLinearGradient(0,0,0,v.H);
  g.addColorStop(0,'#174b68');g.addColorStop(.5,'#2b7991');g.addColorStop(1,'#0a354b');
  ctx.save(); ctx.globalAlpha=.52; ctx.fillStyle=g; ctx.fillRect(0,0,v.W,v.H);ctx.restore();
}
// ---------------------------------------------------------------- Satellite imagery (raster XYZ tiles, same Web-Mercator space)
// The provider (map-imagery.mjs) is passed in as geo.imagery, so this file stays DOM-free.
function groundWorld(v, sx, sy) { // like screenToLonLat, but unwrapped world units and with a safety margin below the horizon
  const px = sx - v.W / 2, py = sy - v.H / 2, den = v.cp + py * v.sp / v.d;
  if (den <= .12) return null;
  const y1 = py / den, x1 = px * (v.d - y1 * v.sp) / v.d;
  return { X: v.cx + (x1 * v.cb - y1 * v.sb) / v.S, Y: v.cy + (x1 * v.sb + y1 * v.cb) / v.S };
}
/** Which tiles cover the screen: one zoom level (chosen from the on-screen size) and a rectangle of x/y indices. */
function planTiles(v, maxZoom, detail = 0) {
  let z = Math.ceil(Math.log2(v.S / 256) - .3) + detail; if (v.cam.pitch >= 45) z -= 1;
  z = clamp(z, 0, maxZoom);
  const syMin = v.sp > 1e-6 ? clamp(v.H / 2 + (.13 - v.cp) * v.d / v.sp, 0, v.H) : 0;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) {
    const g = groundWorld(v, v.W * i / 6, syMin + (v.H - syMin) * j / 6); if (!g) continue;
    x0 = Math.min(x0, g.X); x1 = Math.max(x1, g.X); y0 = Math.min(y0, g.Y); y1 = Math.max(y1, g.Y);
  }
  if (!Number.isFinite(x0) || y1 < 0 || y0 > 1) return null;
  for (;;) { // never plan an enormous grid (steep tilt): drop a zoom level instead
    const n = 2 ** z, tx0 = Math.floor(x0 * n), tx1 = Math.floor(x1 * n), ty0 = Math.floor(clamp(y0, 0, .999999) * n), ty1 = Math.floor(clamp(y1, 0, .999999) * n);
    if ((tx1 - tx0 + 1) * (ty1 - ty0 + 1) <= 140 || z === 0) {
      const list = []; for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) list.push({ tx, ty });
      return { z, n, list };
    }
    z--;
  }
}
/** Tiles a frame needs, so an export can wait for them (and prefetch the next frames) before drawing. */
export function imageryNeeds(proj, geo, W, H, frame) {
  if(mapBackgroundOf(proj).mode!=='modern')return [];
  const th = THEMES[proj.theme], provider = th?.relief ? geo.relief : geo.imagery;
  if (!(th?.imagery || th?.relief) || !provider) return [];
  if (th.relief) provider.configure(terrainSettingsOf(proj));
  const id = th.relief ? 'relief' : proj.imagery || 'gibs', v = makeView(cameraAt(proj, geo, W, H, frame), W, H), plan = planTiles(v, provider.maxZoom(id), th.relief ? 1 : 0);
  if (!plan) return [];
  const seen = new Set(), out = [];
  for (const t of plan.list) { const x = ((t.tx % plan.n) + plan.n) % plan.n, k = x + ',' + t.ty; if (!seen.has(k)) { seen.add(k); out.push({ src: id, z: plan.z, x, y: t.ty }); } }
  return out;
}
function tileMesh(ctx, v, img, X0, Y0, w, sx, sy, ss, n, height = w, sourceHeight = ss, partial = false) { // draw one tile as an n x n mesh of affine-mapped cells (n = 1 when the map is not tilted)
  const iw = img.width, ih = img.height, P = [], e = .9;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) P.push(project(v, X0 + w * i / n, Y0 + height * j / n, 0));
  if (!partial && P.some(q => !Number.isFinite(q.x) || !Number.isFinite(q.y) || q.z < v.near * 2)) return;
  if (P.every(q => q.x < -40) || P.every(q => q.x > v.W + 40) || P.every(q => q.y < -40) || P.every(q => q.y > v.H + 40)) return;
  const U = i => (sx + ss * i / n) * iw, V = j => (sy + sourceHeight * j / n) * ih;
  const put = (a, b, c, ua, va, ub, vb, uc, vc, clip) => { // affine map: image pixels (u,v) -> screen, from three vertex pairs
    const det = (ub - ua) * (vc - va) - (uc - ua) * (vb - va); if (Math.abs(det) < 1e-9) return;
    const A = ((b.x - a.x) * (vc - va) - (c.x - a.x) * (vb - va)) / det, C = ((c.x - a.x) * (ub - ua) - (b.x - a.x) * (uc - ua)) / det;
    const B = ((b.y - a.y) * (vc - va) - (c.y - a.y) * (vb - va)) / det, D = ((c.y - a.y) * (ub - ua) - (b.y - a.y) * (uc - ua)) / det;
    ctx.save(); ctx.transform(A, B, C, D, a.x - A * ua - C * va, a.y - B * ua - D * va);
    if (clip) { // triangle pushed outwards by e image pixels, so neighbouring triangles overlap instead of leaving hairlines
      const cu = (ua + ub + uc) / 3, cv = (va + vb + vc) / 3, o = (u, vv) => { const dx = u - cu, dy = vv - cv, l = Math.hypot(dx, dy) || 1; return [u + dx / l * e, vv + dy / l * e]; };
      const q0 = o(ua, va), q1 = o(ub, vb), q2 = o(uc, vc); ctx.beginPath(); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); ctx.lineTo(q2[0], q2[1]); ctx.closePath(); ctx.clip();
    }
    return true;
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u0 = U(i), u1 = U(i + 1), v0 = V(j), v1 = V(j + 1), p00 = P[j * (n + 1) + i], p10 = P[j * (n + 1) + i + 1], p01 = P[(j + 1) * (n + 1) + i], p11 = P[(j + 1) * (n + 1) + i + 1];
    if(partial && [p00,p10,p01,p11].some(q=>!Number.isFinite(q.x)||!Number.isFinite(q.y)||q.z<v.near*2))continue;
    const cell = () => ctx.drawImage(img, u0, v0, u1 - u0, v1 - v0, u0 - e, v0 - e, u1 - u0 + 2 * e, v1 - v0 + 2 * e);
    if (n === 1) { if (put(p00, p10, p01, u0, v0, u1, v0, u0, v1, false)) { cell(); ctx.restore(); } continue; }
    if (put(p00, p10, p01, u0, v0, u1, v0, u0, v1, true)) { cell(); ctx.restore(); }
    if (put(p10, p11, p01, u1, v0, u1, v1, u0, v1, true)) { cell(); ctx.restore(); }
  }
}
function drawImagery(ctx, v, im, id) {
  const plan = planTiles(v, im.maxZoom(id), id === 'relief' ? 1 : 0); if (!plan) return;
  if (im.retain) im.retain(plan.list.flatMap(t => {
    const x = ((t.tx % plan.n) + plan.n) % plan.n;
    return [{ z: plan.z, x, y: t.ty }, ...(plan.z ? [{ z: plan.z - 1, x: Math.floor(x / 2), y: Math.floor(t.ty / 2) }] : [])];
  }));
  const n = v.sp < 1e-4 ? 1 : (v.cam.pitch < 35 ? 4 : 8);
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  for (const t of plan.list) {
    const x = ((t.tx % plan.n) + plan.n) % plan.n; let img = im.get(id, plan.z, x, t.ty), sx = 0, sy = 0, ss = 1;
    // Relief requests a visible parent too, for progressive loading and crossfades.
    if (id === 'relief' && plan.z > 0) im.get(id, plan.z - 1, Math.floor(x / 2), Math.floor(t.ty / 2));
    const opacity = img && v.tileFade && im.opacity ? im.opacity(id, plan.z, x, t.ty) : 1;
    if (!img || opacity < 1) for (let dz = 1; dz <= (id === 'relief' ? 14 : 4) && plan.z - dz >= 0; dz++) { // still loading: stretch a coarser tile that is already in memory
      const m = 2 ** dz, a = im.peek(id, plan.z - dz, Math.floor(x / m), Math.floor(t.ty / m));
      if (a) {
        if (img) tileMesh(ctx, v, a, t.tx / plan.n, t.ty / plan.n, 1 / plan.n, (x % m) / m, (t.ty % m) / m, 1 / m, n);
        else { img = a; ss = 1 / m; sx = (x % m) / m; sy = (t.ty % m) / m; }
        break;
      }
    }
    ctx.globalAlpha = opacity;
    if (img) tileMesh(ctx, v, img, t.tx / plan.n, t.ty / plan.n, 1 / plan.n, sx, sy, ss, n);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
function drawAttribution(ctx, v, text) {
  const fs = 10 * v.unit; ctx.save(); ctx.font = `500 ${fs}px Arial, sans-serif`; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
  ctx.lineJoin = 'round'; ctx.lineWidth = fs * .35; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.strokeText(text, v.W - 8 * v.unit, v.H - 6 * v.unit); ctx.fillText(text, v.W - 8 * v.unit, v.H - 6 * v.unit); ctx.restore();
}
// ---------------------------------------------------------------- Base map
const baseMapCache = new WeakMap();
const mapForegroundCache = new WeakMap();
const highlightBaseCache = new WeakMap();
function highlightBaseSurface(ctx,W,H){
  if(typeof OffscreenCanvas==='undefined'&&typeof document==='undefined')return null;
  let surface=highlightBaseCache.get(ctx);
  if(!surface){surface=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(W,H):document.createElement('canvas');highlightBaseCache.set(ctx,surface);}
  if(surface.width!==W)surface.width=W;if(surface.height!==H)surface.height=H;
  return {surface,context:surface.getContext('2d')};
}
function mapForeground(ctx,W,H){
  if(typeof OffscreenCanvas==='undefined'&&typeof document==='undefined')return null;
  let surface=mapForegroundCache.get(ctx);
  if(!surface){surface=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(W,H):document.createElement('canvas');mapForegroundCache.set(ctx,surface);}
  if(surface.width!==W)surface.width=W;if(surface.height!==H)surface.height=H;
  const foreground=surface.getContext('2d');foreground.clearRect(0,0,W,H);
  return{surface,context:foreground};
}
function drawPreviewBase(ctx, v, geo, th, proj) {
  // One bounded raster per preview context. Animated overlays and exports keep
  // their normal rendering path; satellite tiles must refresh as they arrive.
  if (v.img || proj.mapBackground?.mode==='image' || v.W * v.H > 4_000_000 || (typeof OffscreenCanvas === 'undefined' && typeof document === 'undefined')) { drawBase(ctx, v, geo, th, proj); return; }
  const b=mapBackgroundOf(proj);
  const key = JSON.stringify([v.W, v.H, v.cx, v.cy, v.cam.zoom, v.cam.pitch, v.cam.bearing, proj.theme, b.mode, b.color, b.west, b.east, b.north, b.south, proj.graticule, proj.area, geo.detailRevision || 0]);
  let cached = baseMapCache.get(ctx);
  if (!cached || cached.geo !== geo || cached.key !== key) {
    baseMapCache.set(ctx, { geo, key, surface: cached?.surface, ready: false });
    drawBase(ctx, v, geo, th, proj); return;
  }
  if (!cached.ready) {
    const surface = cached?.surface || (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(v.W, v.H) : document.createElement('canvas'));
    if (surface.width !== v.W) surface.width = v.W;
    if (surface.height !== v.H) surface.height = v.H;
    const base = surface.getContext('2d'); base.lineJoin = 'round'; base.lineCap = 'round';
    drawBase(base, v, geo, th, proj);
    cached = { geo, key, surface, ready: true, fillStyle: base.fillStyle, strokeStyle: base.strokeStyle, lineWidth: base.lineWidth };
    baseMapCache.set(ctx, cached);
  }
  ctx.drawImage(cached.surface, 0, 0);
  ctx.fillStyle = cached.fillStyle; ctx.strokeStyle = cached.strokeStyle; ctx.lineWidth = cached.lineWidth;
}
function drawBase(ctx, v, geo, th, proj) {
  const background=mapBackgroundOf(proj);
  if (background.mode === 'historical1300') {
    // The land under unrecorded territories has no modern borders or names.
    drawBase(ctx, v, geo.land || geo, th, {...proj, mapBackground:{...background, mode:'coastline'}});
    if (!geo.historical) return;
    const k0 = Math.round(v.cx);
    for (let off = k0 - 1; off <= k0 + 1; off++) for (const f of geo.pick(v.cam.zoom).features) {
      if (!bboxVisible(v, f.bbox, off)) continue;
      ctx.beginPath();
      for (const r of f.rings) { loadXY(v, r.xy, r.n, off); emit(ctx, v, r.n, true); }
      ctx.fillStyle = th.strategy ? strategyGroundPattern(ctx, th.land[f.tint]) : th.land[f.tint];
      ctx.fill('evenodd'); ctx.strokeStyle = th.border; ctx.lineWidth = th.bw * v.unit;
      ctx.globalAlpha = th.borderA; ctx.stroke(); ctx.globalAlpha = 1;
    }
    return;
  }
  if(['blank','image'].includes(background.mode)){
    ctx.fillStyle=background.color;ctx.fillRect(0,0,v.W,v.H);
    const entry=background.mode==='image'?badgeEntry(background.image):null;
    if(entry?.ok){
      const x=lonToX(background.west),y=latToY(background.north),w=lonToX(background.east)-x,h=latToY(background.south)-y,k=Math.round(v.cx-(x+w/2));
      for(let offset=k-1;offset<=k+1;offset++)tileMesh(ctx,v,entry.img,x+offset,y,w,0,0,1,v.sp<1e-4?1:8,h,1,true);
    }
    return;
  }
  const coastline=background.mode==='coastline';
  ctx.fillStyle = th.void; ctx.fillRect(0, 0, v.W, v.H);
  const k0 = Math.round(v.cx);
  ctx.beginPath(); loadXY(v, new Float64Array([k0 - 4, 0, k0 + 5, 0, k0 + 5, 1, k0 - 4, 1]), 4, 0); emit(ctx, v, 4, true);
  ctx.fillStyle = th.ocean; ctx.fill();
  if(th.strategy){ctx.fillStyle=strategyGroundPattern(ctx,th.ocean,true);ctx.fill();}
  if (v.img) drawImagery(ctx, v, v.img.im, v.img.id);
  else if (proj.theme === 'realistic') naturalWater(ctx, v);
  if (proj.graticule) {
    ctx.beginPath();
    for (let i = -48; i <= 60; i++) { const X = k0 + i / 12; if (Math.abs(X - v.cx) > 3) continue; loadXY(v, new Float64Array([X, 0, X, 1]), 2, 0); emit(ctx, v, 2, false); }
    for (const lat of [-60, -30, 0, 30, 60]) { const Y = latToY(lat); loadXY(v, new Float64Array([k0 - 4, Y, k0 + 5, Y]), 2, 0); emit(ctx, v, 2, false); }
    ctx.strokeStyle = th.grat; ctx.globalAlpha = th.gratA; ctx.lineWidth = Math.max(.6, v.unit * .8); ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (coastline) {
    // Fill the shared land path once, so antialiasing between modern country
    // polygons cannot leave faint contemporary borders on a historical map.
    ctx.beginPath();
    for (let off = k0 - 1; off <= k0 + 1; off++) for (const f of geo.pick(v.cam.zoom).features) {
      if (!bboxVisible(v, f.bbox, off)) continue;
      for (const r of f.rings) { loadXY(v, r.xy, r.n, off); emit(ctx, v, r.n, true); }
    }
    ctx.fillStyle = th.land[0]; ctx.fill('evenodd');
    return;
  }
  const focus = focusFeature(proj, geo), neighbors = focus ? areaOf(proj).neighbors : 'show';
  const set = focus ? geo.hi : geo.pick(v.cam.zoom); // a country map always uses the detailed outlines
  ctx.strokeStyle = th.border; ctx.lineWidth = th.bw * v.unit;
  const paint = (f, k, fill, borderA, lw, raised, opacity = 1) => {
    ctx.globalAlpha = opacity;
    ctx.beginPath();
    for (const r of f.rings) { loadXY(v, r.xy, r.n, k); emit(ctx, v, r.n, true); }
    ctx.fillStyle = fill || '#000';
    if (!fill) {
      // Color territories over the DEM while preserving its ridges and valleys.
      if (v.img && th.territoryTint) {
        ctx.save(); ctx.globalCompositeOperation = 'hard-light';
        ctx.globalAlpha = th.territoryTint * opacity; ctx.fillStyle = th.land[f.tint];
        ctx.fill('evenodd'); ctx.restore();
      }
    } else if (raised) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.42)'; ctx.shadowBlur = 18 * v.unit; ctx.shadowOffsetY = 4 * v.unit; ctx.fill('evenodd'); ctx.restore(); } else ctx.fill('evenodd');
    if(!coastline){ctx.lineWidth = lw; ctx.globalAlpha = borderA * opacity; ctx.stroke();}
    ctx.globalAlpha = 1;
  };
  const fillOf = (f, k) => (coastline?th.land[0]:v.img ? null : th.strategy ? strategyGroundPattern(ctx,th.land[f.tint]||th.land[0]) : proj.theme === 'realistic' ? terrainLandStyle(ctx, v, f, k, th) : th.land[f.tint]);
  for (let k = k0 - 1; k <= k0 + 1; k++) for (const f of set.features) {
    if (focus && (f.name === focus.name || (neighbors === 'hide' && !v.img))) continue; // the chosen country is drawn last, on top
    if (!bboxVisible(v, f.bbox, k)) continue;
    if (focus && neighbors === 'dim') paint(f, k, v.img ? 'rgba(2,8,12,.6)' : mixColor(th.land[f.tint], th.ocean, .58), th.borderA * .45, th.bw * v.unit, false);
    else if (focus && neighbors === 'hide') paint(f, k, th.void, 0, th.bw * v.unit, false); // imagery: cover the neighbours
    else paint(f, k, fillOf(f, k), th.borderA, th.bw * v.unit, false);
  }
  if (focus) {
    const f = focus;
    if (f) for (let k = k0 - 1; k <= k0 + 1; k++) if (bboxVisible(v, f.bbox, k)) paint(f, k, fillOf(f, k), 1, th.bw * v.unit * 1.7, true);
  }
  if(!coastline)for (const {region, off, alpha} of visibleDetailRegions(proj, geo, v)) paint(region, off, fillOf(region, off), th.borderA, th.bw * v.unit, false, alpha);
}
/** A spot inside the country, as far from its cities as possible, where the country name can sit without covering a city. */
function nameAnchor(f, cities, midX) {
  const key = cities.map(c => c[0]).join('|');
  if (f._anchor && f._anchor.key === key) return f._anchor;
  const b = f.mainBox, cs = cities.map(c => { const X0 = lonToX(c[2]); return [X0 + Math.round(midX - X0), latToY(c[1])]; });
  const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, N = 17;
  let best = null;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = b[0] + (b[2] - b[0]) * (i + .5) / N, y = b[1] + (b[3] - b[1]) * (j + .5) / N;
    let inside = false; for (const r of f.rings) if (inRing(r, x, y)) inside = !inside;
    if (!inside) continue;
    let far = cs.length ? Infinity : 0; for (const c of cs) far = Math.min(far, Math.hypot(x - c[0], y - c[1]));
    const size = Math.max(b[2] - b[0], b[3] - b[1]), score = far / size - .6 * Math.hypot(x - cx, y - cy) / size;
    if (!best || score > best.score) best = { x, y, score };
  }
  f._anchor = { key, x: best ? best.x : cx, y: best ? best.y : cy };
  return f._anchor;
}
/** Country and ocean names share geographic anchors across preview and export. */
export function atlasMapLabels(proj, geo, v) {
  if(!['modern','historical1300'].includes(mapBackgroundOf(proj).mode))return [];
  if(mapBackgroundOf(proj).mode==='historical1300'&&!geo.historical)return [];
  const s = atlasLabelSettings(proj.atlasLabels), out = [], occupied = [];
  if (!s.countries && !s.oceans) return out;
  const style = { font: s.font, weight: 700, shape: 'none', halo: true, haloWidth: s.haloWidth, useTheme: false, text: s.text, bg: s.outline, spacing: s.spacing, placement: s.placement, scaleMode: s.scaleMode, referenceZoom: s.referenceZoom, textPath:s.textPath, curveAngle:s.curveAngle, caps: s.caps, italic: false };
  const add = (text, X, Y, size, ocean = false, angle = 0) => {
    if(s.caps)text=text.toUpperCase();
    const ground = { X, Y }, q = project(v, X, Y);
    if (q.z <= v.near) return;
    const scale = s.scaleMode === 'world' ? 2 ** (v.cam.zoom - s.referenceZoom) : 1;
    const fs = size * v.unit * scale, w = text.length * fs * .67 * (1 + s.spacing / 100), sweep=Math.abs(s.curveAngle)*RAD, h = fs * 1.4+(s.textPath==='arc'&&sweep>1e-6?2*w/sweep*(1-Math.cos(sweep/2)):0);
    if (s.declutter && fs < 6) return;
    const a = angle * RAD, c = Math.cos(a), sn = Math.sin(a), corners = [];
    for (const x of [-w / 2, w / 2]) for (const y of [-h / 2, h / 2]) {
      const dx = x * c - y * sn, dy = x * sn + y * c;
      const p = s.placement === 'map' ? project(v, X + dx / v.S, Y + dy / v.S) : { x: q.x + dx, y: q.y + dy, z: q.z };
      if (p.z <= v.near) return;
      corners.push(p);
    }
    const b = { x0: Math.min(...corners.map(p => p.x)), x1: Math.max(...corners.map(p => p.x)), y0: Math.min(...corners.map(p => p.y)), y1: Math.max(...corners.map(p => p.y)) };
    if (b.x1 < 0 || b.x0 > v.W || b.y1 < 0 || b.y0 > v.H) return;
    if (s.declutter && occupied.some(a => b.x0 < a.x1 && b.x1 > a.x0 && b.y0 < a.y1 && b.y1 > a.y0)) return;
    occupied.push(b);
    out.push({ x: q.x, y: q.y, ground, text, angle, alpha: s.opacity, scale: 1, over: { ...style, size, italic: ocean } });
  };
  const k0 = Math.round(v.cx);
  if (s.countries) {
    // Larger countries get first choice when overlap reduction is enabled.
    if (!geo._atlasCountries) {
      const area = f => f.rings.reduce((sum, r) => sum + (r.hole ? 0 : r.real || 0), 0);
      geo._atlasCountries = [...geo.hi.features].sort((a, b) => area(b) - area(a));
    }
    for (const f of geo._atlasCountries) for (let k = k0 - 1; k <= k0 + 1; k++) {
      if (!bboxVisible(v, f.bbox, k)) continue;
      const mid = (f.mainBox[0] + f.mainBox[2]) / 2, a = nameAnchor(f, [], mid);
      const advance = f.name.length * .67 * (1 + s.spacing / 100);
      const layout = s.fitCountries || s.countryAngles ? countryLabelLayout(f, a, advance / 1.4, s.countryAngles) : { width: 0, angle: 0 };
      const size = s.fitCountries ? clamp(layout.width * BASE_PX * 2 ** s.referenceZoom / advance * s.size / 30, 2, 240) : s.size;
      add(f.name, a.x + k, a.y, size, false, layout.angle);
    }
  }
  if (s.oceans) for (const ocean of OCEAN_LABELS) for (let k = k0 - 1; k <= k0 + 1; k++) add(ocean.name, lonToX(ocean.lon) + k, latToY(ocean.lat), s.oceanSize, true, s.countryAngles ? (ocean.angle || 0) : 0);
  return out;
}
/** Country map extras: the country's name and its main cities (labels are nudged apart so they stay readable). */
function drawAreaDetail(ctx, v, geo, th, proj, labels, routeNames, worldOverlay=false) {
  if(areaOf(proj).mode!=='country'){
    for(const country of detailCountriesOf(areaOf(proj)))drawAreaDetail(ctx,v,geo,th,{...proj,area:{...areaOf(proj),mode:'country',country,fit:false,detailCountries:[]}},labels,routeNames,true);
    return;
  }
  const f = focusFeature(proj, geo); if (!f) return;
  const ar = areaOf(proj), b = f.mainBox, mid = (b[0] + b[2]) / 2, off = Math.round(v.cx - mid), st = labelStyleOf(proj);
  // Keep town and administrative labels readable when detailed countries share a world view.
  const detailAlpha = worldOverlay ? detailVisibility(v, f, off, 160, 240) : 1;
  if (!detailAlpha) return;
  const cities = ar.cities ? citiesOf(geo, f.name) : [];
  const NAME_STYLE = { shape: 'none', halo: true, weight: 800, caps: true, spacing: 14 };
  const box = (x, y, text, scale, over) => { // approximate label rectangle on screen
    const o = { ...st, ...over }, fs = Math.max(4, o.size * v.unit * scale), w = text.length * fs * (o.caps ? .8 : .6) * (1 + o.spacing / 100) + (o.shape === 'none' ? fs * .6 : fs * 1.5);
    return { x0: x - w / 2, x1: x + w / 2, y0: y - fs, y1: y + fs, w };
  };
  const placed = [], hits = r => placed.some(p => r.x0 < p.x1 && r.x1 > p.x0 && r.y0 < p.y1 && r.y1 > p.y0);
  const dots = cities.map(c => { const X0 = lonToX(c[2]), ground = { X: X0 + Math.round(mid - X0) + off, Y: latToY(c[1]) }, q = project(v, ground.X, ground.Y); return { c, q, ground }; }).filter(({q}) => q.z > v.near && q.x >= 0 && q.x <= v.W && q.y >= 0 && q.y <= v.H);
  for (const { q } of dots) placed.push({ x0: q.x - 8 * v.unit, x1: q.x + 8 * v.unit, y0: q.y - 8 * v.unit, y1: q.y + 8 * v.unit });
  if (ar.name && !proj.atlasLabels?.countries && !routeNames.has(routeLabelKey(f.name))) {
    const a = nameAnchor(f, cities, mid), q = !worldOverlay && geo.details?.has(f.name) ? {x:v.W / 2,y:28 * v.unit} : project(v, a.x + off, a.y), r = box(q.x, q.y, f.name, 1.6, NAME_STYLE);
    placed.push(r);
    if (q.z > v.near && q.x >= 0 && q.x <= v.W && q.y >= 0 && q.y <= v.H) labels.push({ x: q.x, y: q.y, ground: { X: a.x + off, Y: a.y }, text: f.name, alpha: .96 * detailAlpha, scale: 1.6, over: NAME_STYLE });
  }
  ctx.save();
  for (const { c, q, ground } of dots) {
    ctx.globalAlpha = detailAlpha; ctx.fillStyle = th.pillText; ctx.strokeStyle = th.pill; ctx.lineWidth = 2.4 * v.unit;
    ctx.beginPath(); ctx.arc(q.x, q.y, 4.2 * v.unit, 0, Math.PI * 2); ctx.stroke(); ctx.fill();
    if (routeNames.has(routeLabelKey(c[0]))) continue;
    const w = box(0, 0, c[0], .82).w, u = v.unit;
    const spots = [[0, -17 * u], [0, 17 * u], [w / 2 + 9 * u, 0], [-w / 2 - 9 * u, 0], [0, -34 * u], [0, 34 * u]];
    let pick = null;
    for (const sp of spots) { if (!hits(box(q.x + sp[0], q.y + sp[1], c[0], .82))) { pick = sp; break; } }
    if (!pick || q.x < 0 || q.x > v.W || q.y < 0 || q.y > v.H) continue;
    placed.push(box(q.x + pick[0], q.y + pick[1], c[0], .82));
    labels.push({ x: q.x + pick[0], y: q.y + pick[1], ground, groundOffset: { x: pick[0], y: pick[1] }, text: c[0], alpha: detailAlpha, scale: .82 });
  }
  if (ar.cities) for (const region of detailRegions(proj,geo)) {
    const alpha = detailAlpha * detailVisibility(v, region, off, 18, 40);
    if (!alpha) continue;
    const q = project(v,region.cx + off,region.cy), text = region.name.split(' · ')[0];
    if (q.z <= v.near) continue;
    if (routeNames.has(routeLabelKey(text))) continue;
    if (labels.some(l => l.text === text)) continue;
    const r = box(q.x,q.y,text,.65,{shape:'none'});
    if (q.x < 0 || q.x > v.W || q.y < 0 || q.y > v.H || hits(r)) continue;
    placed.push(r); labels.push({x:q.x,y:q.y,ground:{X:region.cx + off,Y:region.cy},text,alpha:.9 * alpha,scale:.65,over:{shape:'none',halo:true}});
  }
  ctx.restore();
}
function vignette(ctx, v, th) {
  if (!th.vignette) return;
  const g = ctx.createRadialGradient(v.W / 2, v.H / 2, Math.min(v.W, v.H) * .35, v.W / 2, v.H / 2, Math.hypot(v.W, v.H) * .62);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${th.vignette})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, v.W, v.H);
}

// ---------------------------------------------------------------- Animation: borders
let tmp = new Float64Array(4096);
function partialRing(r, p) {
  ensureCum(r);
  if (p >= 1) return { xy: r.xy, n: r.n, closed: true };
  const target = p * r.total;
  let lo = 0, hi = r.n - 1;
  while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (r.cum[mid] <= target) lo = mid; else hi = mid; }
  const seg = r.cum[hi] - r.cum[lo], f = seg > 0 ? (target - r.cum[lo]) / seg : 0, n = lo + 2;
  if (tmp.length < n * 2) tmp = new Float64Array(n * 2 * 2);
  for (let i = 0; i <= lo; i++) { tmp[2 * i] = r.xy[2 * i]; tmp[2 * i + 1] = r.xy[2 * i + 1]; }
  tmp[2 * lo + 2] = lerp(r.xy[2 * lo], r.xy[2 * hi], f); tmp[2 * lo + 3] = lerp(r.xy[2 * lo + 1], r.xy[2 * hi + 1], f);
  return { xy: tmp, n, closed: false };
}

export const HIGHLIGHT_ANIMATIONS = [['radial', 'Circular spread'], ['fade', 'Fade in'], ['left', 'Wipe left to right'], ['right', 'Wipe right to left'], ['down', 'Wipe top to bottom'], ['up', 'Wipe bottom to top'], ['none', 'Instant']];
export const BORDER_ANIMATIONS = [['draw', 'Trace outline'], ['fade', 'Fade in'], ['pulse', 'Pulsing outline'], ['flow', 'Flowing dashes'], ['none', 'Instant']];
export const BORDER_STYLES = [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']];

// Ground-space wipes follow the map through rotation, pitch and video export.
function clipHighlightReveal(ctx, v, box, off, mode, p) {
  if (!['left','right','down','up'].includes(mode)) return;
  let [x0,y0,x1,y1] = box;
  if(mode==='left') x1=lerp(x0,x1,p);
  if(mode==='right') x0=lerp(x1,x0,p);
  if(mode==='down') y1=lerp(y0,y1,p);
  if(mode==='up') y0=lerp(y1,y0,p);
  ctx.beginPath();
  for(const [i,point] of [[x0,y0],[x1,y0],[x1,y1],[x0,y1]].entries()){
    const q=project(v,point[0]+off,point[1]);
    if(i===0)ctx.moveTo(q.x,q.y);else ctx.lineTo(q.x,q.y);
  }
  ctx.closePath();ctx.clip();
}
const highlightPatternCache = new WeakMap();
function highlightPaint(ctx, v, a, color) {
  if(a.highlightFill==='gradient'){
    const g=ctx.createLinearGradient(0,0,v.W,v.H);g.addColorStop(0,color);g.addColorStop(1,a.highlightColor2||'#ffffff');return g;
  }
  if(!['stripes','dots'].includes(a.highlightFill))return color;
  const size=Math.max(6,Math.round(16*v.unit)),key=[a.highlightFill,color,size].join(':');
  const cached=highlightPatternCache.get(ctx);if(cached?.key===key)return cached.paint;
  const tile=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(size,size):document.createElement('canvas');tile.width=tile.height=size;
  const c=tile.getContext('2d');c.fillStyle=color;c.globalAlpha=.22;c.fillRect(0,0,size,size);c.globalAlpha=1;
  if(a.highlightFill==='dots'){c.beginPath();c.arc(size/2,size/2,size*.16,0,Math.PI*2);c.fill();}
  else {c.strokeStyle=color;c.lineWidth=size*.25;c.beginPath();for(const x of [-size,0,size]){c.moveTo(x,0);c.lineTo(x+size,size);}c.stroke();}
  const paint=ctx.createPattern(tile,'repeat');highlightPatternCache.set(ctx,{key,paint});return paint;
}

function drawBorder(ctx, v, geo, th, a, frame) {
  let alpha = actAlpha(a, frame); if (alpha <= 0) return;
  const mode=a.borderAnimation||'draw';
  const t0 = actionProgress(a, frame), reveal = a.invert ? Math.max(0, 1 - ease(a.easing, t0)) : ease(a.easing, t0), w = a.width * v.unit; // invert: the same grow played backwards
  const p=mode==='draw'?reveal:(reveal>0?1:0);
  if(mode!=='draw'&&mode!=='none')alpha*=reveal;
  if(mode==='pulse')alpha*=.65+.35*Math.cos((frame-a.start)*Math.PI/30);
  const all = a.target?.kind === 'all', features = all ? (a.target.country ? geo.details?.get(a.target.country)?.levels[detailLevelOf(geo, a.target.country, a.target.level)] || [] : geo.pick(v.cam.zoom).features) : targetFeatures(geo,a.target);
  const list = a.target?.kind === 'regions' ? [featureForTarget(geo,a.target)].filter(Boolean) : features;
  if (!list.length) return;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const style=a.borderStyle||'solid';
  if(style==='dotted')ctx.setLineDash([.01,Math.max(w*2.5,5*v.unit)]);
  else if(style==='dashed'||mode==='flow')ctx.setLineDash([10*v.unit,7*v.unit]);
  if(mode==='flow')ctx.lineDashOffset=-(frame-a.start)*.8*v.unit;
  ctx.beginPath();
  let head = null;
  for (const f of list) {
    const off = Math.round(v.cx - f.cx), local = all ? clamp01((p * 1.7 - (a.target.country ? 0 : f.cx * .7)) ) : p;
    if (local <= 0 || !bboxVisible(v, f.bbox, off, 80)) continue;
    let main = null;
    for (const [index,r] of f.rings.entries()) {
      if(a.borderPartial && index !== borderRingOf(f,a.borderRing))continue;
      const from = (a.borderFrom ?? 0) / 100;
      const pr = a.borderPartial ? borderSection(r,from,(a.borderTo ?? 100)/100,local,!!a.borderReverse) : (from || a.borderReverse) ? borderSection(r,from,from + (a.borderReverse ? -1 : 1),Math.min(1,local),!!a.borderReverse) : partialRing(r, local);
      loadXY(v, pr.xy, pr.n, off); emit(ctx, v, pr.n, pr.closed);
      if (!all && !r.hole && (!main || r.area > main.r.area)) main = { r, pr: { xy: pr.xy.slice(0, pr.n * 2), n: pr.n, closed: pr.closed } };
    }
    if (main && !main.pr.closed) head = { xy: main.pr.xy, n: main.pr.n, off };
  }
  glowStroke(ctx, a.color, w, alpha, a.glow);
  if (!all && !a.borderPartial && a.fillAlpha > 0 && p > .55) {
    const f = list[0], off = Math.round(v.cx - f.cx);
    ctx.beginPath(); for (const r of f.rings) { loadXY(v, r.xy, r.n, off); emit(ctx, v, r.n, true); }
    ctx.globalAlpha = alpha * a.fillAlpha * clamp01((p - .55) / .45); ctx.fillStyle = a.color; ctx.fill('evenodd');
  }
  if (head && mode==='draw') {
    const i = head.n - 1, q = project(v, head.xy[2 * i] + head.off, head.xy[2 * i + 1]);
    headDot(ctx, q.x, q.y, 4 * v.unit + w * .5, a.color, alpha);
  }
  ctx.restore();
}

export function drawRegionSelection(ctx,v,geo,selection){
  for(const target of selection)drawBorder(ctx,v,geo,THEMES.earth,{target,start:0,dur:10,animDur:1,easing:'linear',width:3,color:'#00e5ff',glow:true,fillAlpha:.12},1);
}

export function drawBorderEndpoints(ctx,v,geo,action){
  if(action?.type!=='border'||action.target?.kind==='all')return;
  const f=featureForTarget(geo,action.target);if(!f)return;
  const r=f.rings[borderRingOf(f,action.borderRing)];if(!r)return;
  const off=Math.round(v.cx-f.cx);
  for(const [t,label,color]of [[(action.borderFrom??0)/100,'Start','#00e5ff'],[(action.borderTo??100)/100,'End','#ffb703']]){
    if(label==='End'&&!action.borderPartial)continue;
    const point=borderSection(r,t,t),q=project(v,point.xy[0]+off,point.xy[1]);
    ctx.save();headDot(ctx,q.x,q.y,5*v.unit,color,1);ctx.font=`600 ${12*v.unit}px Arial`;ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(label,q.x,q.y-12*v.unit);ctx.restore();
  }
}

// ---------------------------------------------------------------- Animation: highlight
function featureRadius(f, x = f.cx, y = f.cy) { // cache the radius for the current reveal origin
  if (f._revealRadius?.x === x && f._revealRadius.y === y) return f._revealRadius.radius;
  let m = 0; for (const r of f.rings) for (let i = 0; i < r.n; i++) m = Math.max(m, Math.hypot(r.xy[2 * i] - x, r.xy[2 * i + 1] - y));
  f._revealRadius = { x, y, radius: m || .01 };
  return f._revealRadius.radius;
}
// Distances use the same Mercator ground scale as place-radius highlights.
export function highlightExtent(a, f) {
  const originX = a.highlightOrigin ? lonToX(a.highlightOrigin.lon) : f.cx;
  const x = originX + Math.round(f.cx - originX), y = a.highlightOrigin ? latToY(a.highlightOrigin.lat) : f.cy;
  const full = featureRadius(f, x, y) * 1.05;
  const radius = a.highlightExtent === 'radius'
    ? (a.radius ?? 400) / (40075 * Math.cos(yToLat(y) * RAD))
    : full * (a.highlightExtent === 'percentage' ? (a.highlightPercent ?? 100) / 100 : 1);
  return { x, y, radius };
}
export function drawHighlightExtentHandles(ctx, v, geo, a) {
  if (a?.type !== 'highlight' || a.showFill === false || !['country', 'region', 'regions', 'polygon'].includes(a.target?.kind)) return;
  const f = featureForTarget(geo, a.target); if (!f) return;
  const { x, y, radius } = highlightExtent(a, f), off = Math.round(v.cx - f.cx);
  const center = project(v, x + off, y), end = project(v, x + off + radius, y);
  ctx.save(); ctx.strokeStyle = '#ffcf59'; ctx.fillStyle = '#ffcf59'; ctx.lineWidth = 1.5;
  if (a.highlightExtent === 'radius' || a.highlightExtent === 'percentage') {
    ctx.setLineDash([5, 4]); ctx.beginPath(); groundCircle(ctx, v, x, y, radius * v.S, off); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(center.x, center.y); ctx.lineTo(end.x, end.y); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(end.x, end.y, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(center.x, center.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function drawHighlight(ctx, v, geo, th, a, frame, labels) {
  const alpha = actAlpha(a, frame); if (alpha <= 0) return;
  const t0 = actionProgress(a, frame), t = a.invert ? 1 - t0 : t0, p = a.invert ? Math.max(0, 1 - ease(a.easing, t0)) : ease(a.easing, t0), age = Math.max(0, frame - a.start), pop = ease('backOut', clamp01((t - .45) / .3)); // invert: the same grow played backwards
  if (['country', 'region', 'regions', 'polygon'].includes(a.target?.kind)) {
    const f = featureForTarget(geo,a.target); if (!f) return;
    const off = Math.round(v.cx - f.cx), path = () => { ctx.beginPath(); for (const r of f.rings) { loadXY(v, r.xy, r.n, off); emit(ctx, v, r.n, true); } };
    const { x, y, radius } = highlightExtent(a, f);
    const mode=a.highlightAnimation||'radial', reveal=mode==='none'?(p>0?1:0):p;
    const fillAlpha=alpha*(mode==='fade'?reveal:1);
    const rad = radius * v.S * (mode==='radial'?reveal:1);
    ctx.save();
    // Intersect separate exclusion clips so overlapping excluded areas stay empty.
    for(const excluded of a.highlightExclude||[]){
      const cut=featureForTarget(geo,excluded);if(!cut)continue;
      ctx.beginPath();ctx.rect(0,0,v.W,v.H);
      const cutOff=Math.round(v.cx-cut.cx);
      for(const ring of cut.rings){loadXY(v,ring.xy,ring.n,cutOff);emit(ctx,v,ring.n,true);}
      ctx.clip('evenodd');
    }
    if (a.showFill !== false && a.dim > 0) {
      // Dim around the region without clearing earlier paint inside it.
      ctx.save();path();ctx.rect(0,0,v.W,v.H);ctx.clip('evenodd');
      ctx.globalAlpha=a.dim*reveal*alpha;ctx.fillStyle=th.dim;ctx.fillRect(0,0,v.W,v.H);ctx.restore();
    }
    if (a.showFill !== false && rad > 0 && reveal > 0) { // Reveal the fill and outline inside the selected extent.
      ctx.save(); ctx.beginPath(); groundCircle(ctx, v, x, y, rad, off); ctx.clip();
      clipHighlightReveal(ctx,v,f.bbox,off,mode,reveal);
      if(v.highlightBase){ctx.save();path();ctx.clip('evenodd');ctx.globalAlpha=1;ctx.drawImage(v.highlightBase,0,0);ctx.restore();}
      path(); ctx.globalAlpha = fillAlpha * (th.relief ? (a.reliefOpacity ?? v.terrain.highlightOpacity) : (a.reliefOpacity ?? .78));
      ctx.fillStyle = highlightPaint(ctx,v,a,th.relief ? (a.reliefColor || v.terrain.highlightColor) : a.color);
      // Hard-light can lift dark green terrain into warm gold while retaining
      // the elevation image's local contrast beneath the highlight.
      const flag=a.highlightFill==='flag'?badgeEntry(a.image):null;
      if(a.highlightFill==='flag' && flag?.ok){
        ctx.save();ctx.clip('evenodd');
        ctx.globalAlpha=fillAlpha*(a.flagOpacity??.9);
        if(th.relief && a.flagRelief!==false)ctx.globalCompositeOperation='hard-light';
        for(const part of flagFeatureParts(f)){
          const b=part.box,bw=b[2]-b[0],bh=b[3]-b[1];
          if(bw<=0||bh<=0||!bboxVisible(v,b,off))continue;
          ctx.save();ctx.beginPath();
          for(const r of part.rings){loadXY(v,r.xy,r.n,off);emit(ctx,v,r.n,true);}ctx.clip('evenodd');
          const crop=flagImageCrop(flag.img.width/flag.img.height,bw/bh,a.flagFit||'cover',a.flagZoom??1,a.flagX??0,a.flagY??0);
          tileMesh(ctx,v,flag.img,b[0]+off,b[1],bw,crop.x,crop.y,crop.w,v.sp<1e-4?1:8,bh,crop.h,true);
          ctx.restore();
        }
        ctx.restore();path();
      }else{
        if (th.relief) ctx.globalCompositeOperation = 'hard-light';
        ctx.fill('evenodd');
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineJoin = 'round';
      if (th.relief) glowStroke(ctx, a.reliefColor || v.terrain.highlightColor, .8 * v.unit, fillAlpha * .45, false);
      else glowStroke(ctx, a.color, 2.6 * v.unit, fillAlpha, true);
      if (a.pulse) { const q = (age % 54) / 54; ctx.globalAlpha = fillAlpha * (1 - q) * .35; ctx.fillStyle = '#fff'; path(); ctx.fill('evenodd'); }
      ctx.restore();
    }
    ctx.restore();
    if (a.showLabel && pop > 0) {
      const features=a.regionLabels&&a.target.kind==='regions'?a.target.members.map(target=>featureForTarget(geo,target)).filter(Boolean):[f];
      for(const feature of features){const shift=Math.round(v.cx-feature.cx),point=project(v,feature.cx+shift,feature.cy);labels.push({x:point.x,y:point.y,ground:{X:feature.cx+shift,Y:feature.cy},text:a.label||feature.name,alpha:alpha*clamp01(pop*1.5),scale:1.1*(.9+.2*pop)});}
    }
    return;
  }
  const r = resolveLoc(geo, a.target, v.cx); if (!r) return;
  const lat = yToLat(r.Y), rad = (a.radius / (40075 * Math.cos(lat * RAD))) * v.S; // km -> screen px
  const c = project(v, r.X, r.Y, 0);
  ctx.save();
  if (a.dim > 0) { ctx.globalAlpha = a.dim * p * alpha * .8; ctx.fillStyle = th.dim; ctx.fillRect(0, 0, v.W, v.H); }
  ctx.globalAlpha = 1;
  ctx.beginPath(); groundCircle(ctx, v, r.X, r.Y, rad * p);
  if(v.highlightBase){ctx.save();ctx.clip();ctx.globalAlpha=1;ctx.drawImage(v.highlightBase,0,0);ctx.restore();}
  ctx.globalAlpha = alpha * .28; ctx.fillStyle = a.color; ctx.fill();
  glowStroke(ctx, a.color, 2.4 * v.unit, alpha, true);
  if (a.pulse) for (let i = 0; i < 3; i++) {
    const q = ((age / 60 + i / 3) % 1);
    ctx.beginPath(); groundCircle(ctx, v, r.X, r.Y, rad * (.15 + q * 1.1) * p);
    ctx.globalAlpha = alpha * (1 - q) * .7; ctx.strokeStyle = a.color; ctx.lineWidth = 2 * v.unit; ctx.stroke();
  }
  ctx.restore();
  const dot = ease('backOut', clamp01(t / .35)); // centre dot grows into place instead of fading
  if (dot > 0) { ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = '#fff'; ctx.strokeStyle = a.color; ctx.lineWidth = 3 * v.unit; ctx.beginPath(); ctx.arc(c.x, c.y, 5 * v.unit * dot, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore(); }
  if (a.showLabel && pop > 0) labels.push({ x: c.x, y: c.y - 24 * v.unit, ground: { X: r.X, Y: r.Y }, groundOffset: { y: -24 * v.unit }, text: a.label || a.target.name, alpha: alpha * clamp01(pop * 1.5), scale: 1.1 * (.9 + .2 * pop) });
}

// ---------------------------------------------------------------- Animation: plane
const PLANE_HALF = [[1, 0], [.86, -.07], [.4, -.1], [.3, -.12], [-.05, -.85], [-.28, -.85], [-.18, -.14], [-.7, -.1], [-.88, -.36], [-1, -.36], [-.98, -.05], [-1, 0]];
function drawPlaneGlyph(ctx, x, y, ang, size, fill, stroke, alpha) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(size, size); ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.moveTo(1, 0);
  for (let i = 1; i < PLANE_HALF.length; i++) ctx.lineTo(PLANE_HALF[i][0], PLANE_HALF[i][1]);
  for (let i = PLANE_HALF.length - 2; i >= 0; i--) ctx.lineTo(PLANE_HALF[i][0], -PLANE_HALF[i][1]);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.lineJoin = 'round'; ctx.strokeStyle = stroke; ctx.lineWidth = .09; ctx.stroke(); }
  ctx.restore();
}
// ---------------------------------------------------------------- Travel icons (all vector, drawn in a -1..1 box and scaled by the icon size)
export const TRAVEL_ICONS = {
  plane: { label: 'Plane', color: '#ffffff', lift: 50 },
  helicopter: { label: 'Helicopter', color: '#ffffff', lift: 40 },
  rocket: { label: 'Rocket', color: '#ffffff', lift: 80 },
  car: { label: 'Car', color: '#ff4d4d', lift: 0 },
  bus: { label: 'Bus', color: '#ffc300', lift: 0 },
  train: { label: 'Train', color: '#3a86ff', lift: 0 },
  ship: { label: 'Ship', color: '#ffffff', lift: 0 },
  person: { label: 'Person walking', color: '#ffffff', lift: 0 },
  bicycle: { label: 'Bicycle', color: '#ffffff', lift: 0 },
  money: { label: 'Money (coin)', color: '#ffc300', lift: 30 },
};
// how each icon behaves: rot = turns fully to the heading, flip = mirrors when heading west, tilt = max lean (radians), k = size factor
const ICON_RULES = { rocket: { rot: 1, k: 1 }, car: { flip: 1, tilt: .3, k: 1 }, bus: { flip: 1, tilt: .3, k: 1.05 }, train: { flip: 1, tilt: .3, k: 1.1 }, ship: { flip: 1, tilt: .12, k: 1.05 }, helicopter: { flip: 1, tilt: 0, k: 1 }, person: { flip: 1, tilt: 0, k: 1.15 }, bicycle: { flip: 1, tilt: .3, k: 1 }, money: { flip: 0, tilt: 0, k: .8 } };
const rrectP = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
function outline(c, P, col) { c.fillStyle = col; c.fill(); if (!P.shadow) { c.lineJoin = 'round'; c.strokeStyle = P.dark; c.lineWidth = .06; c.stroke(); } }
const box = (c, P, x, y, w, h, r, col) => { rrectP(c, x, y, w, h, r); outline(c, P, col); };
const disc = (c, P, x, y, r, col) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); outline(c, P, col); };
const patch = (c, P, x, y, w, h, r, col) => { rrectP(c, x, y, w, h, r); c.fillStyle = col; c.fill(); };
function wheel(c, P, x, y, r, t) {
  disc(c, P, x, y, r, P.dark); if (P.shadow) return;
  c.beginPath(); c.arc(x, y, r * .5, 0, Math.PI * 2); c.fillStyle = P.light; c.fill();
  c.save(); c.translate(x, y); c.rotate(t); c.strokeStyle = P.dark; c.lineWidth = r * .16; c.lineCap = 'round';
  for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-r * .46, 0); c.lineTo(r * .46, 0); c.stroke(); }
  c.restore();
}
function limbs(c, P, list) { // thick round-capped strokes with a dark outline underneath
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const pass of [1, 0]) for (const [x1, y1, x2, y2, w, col] of list) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = w + (pass && !P.shadow ? .1 : 0); c.strokeStyle = pass ? P.dark : (col || P.fill); c.stroke(); }
}
const ICON_DRAW = {
  car(c, P, t) {
    box(c, P, -1, -.02, 2, .46, .12, P.fill);
    c.beginPath(); c.moveTo(-.58, -.02); c.lineTo(-.42, -.4); c.quadraticCurveTo(-.38, -.48, -.28, -.48); c.lineTo(.3, -.48); c.quadraticCurveTo(.4, -.48, .47, -.38); c.lineTo(.66, -.02); c.closePath(); outline(c, P, P.fill);
    c.fillStyle = P.glass; c.beginPath(); c.moveTo(-.4, -.08); c.lineTo(-.3, -.36); c.lineTo(.02, -.36); c.lineTo(.02, -.08); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(.1, -.08); c.lineTo(.1, -.36); c.lineTo(.3, -.36); c.lineTo(.5, -.08); c.closePath(); c.fill();
    patch(c, P, .9, .04, .1, .13, .03, P.lamp);
    wheel(c, P, -.55, .44, .25, t); wheel(c, P, .55, .44, .25, t);
  },
  bus(c, P, t) {
    box(c, P, -1, -.52, 2, .92, .14, P.fill);
    for (let i = 0; i < 5; i++) patch(c, P, -.88 + i * .33, -.4, .27, .3, .05, P.glass);
    patch(c, P, .77, -.4, .17, .55, .05, P.glass);
    c.save(); c.globalAlpha *= .35; c.fillStyle = P.dark; c.fillRect(-1, .17, 2, .09); c.restore();
    patch(c, P, .93, .24, .07, .1, .02, P.lamp);
    wheel(c, P, -.6, .4, .22, t); wheel(c, P, .55, .4, .22, t);
  },
  train(c, P, t) {
    box(c, P, -1, -.4, 2, .86, .16, P.fill);
    box(c, P, -.1, -.54, .34, .14, .04, P.dark);
    patch(c, P, -.78, -.26, .28, .34, .05, P.glass); patch(c, P, -.4, -.26, .28, .34, .05, P.glass); patch(c, P, .3, -.26, .5, .34, .05, P.glass);
    c.save(); c.globalAlpha *= .35; c.fillStyle = P.dark; c.fillRect(-1, .22, 2, .09); c.restore();
    c.beginPath(); c.arc(.93, .12, .06, 0, Math.PI * 2); c.fillStyle = P.lamp; c.fill();
    for (const x of [-.7, -.3, .3, .7]) wheel(c, P, x, .48, .17, t);
  },
  ship(c, P, t) {
    c.translate(0, Math.sin(t) * .04); c.rotate(Math.sin(t * .7) * .05);
    c.beginPath(); c.moveTo(-.96, .05); c.lineTo(1, .05); c.quadraticCurveTo(.92, .38, .62, .5); c.lineTo(-.72, .5); c.closePath(); outline(c, P, P.fill);
    c.save(); c.globalAlpha *= .35; c.fillStyle = P.dark; c.fillRect(-.9, .22, 1.8, .08); c.restore();
    box(c, P, -.5, -.3, .8, .36, .06, P.fill); box(c, P, -.15, -.62, .26, .34, .04, P.dark);
    for (const x of [-.36, -.16, .04, .24]) { c.beginPath(); c.arc(x, -.1, .07, 0, Math.PI * 2); c.fillStyle = P.glass; c.fill(); }
  },
  helicopter(c, P, t) {
    c.translate(0, Math.sin(t * .8) * .03);
    c.beginPath(); c.moveTo(-.35, -.1); c.lineTo(-1, -.2); c.lineTo(-1, -.06); c.lineTo(-.35, .14); c.closePath(); outline(c, P, P.fill);
    c.beginPath(); c.ellipse(.05, 0, .55, .34, 0, 0, Math.PI * 2); outline(c, P, P.fill);
    c.beginPath(); c.ellipse(.28, -.05, .24, .17, 0, 0, Math.PI * 2); c.fillStyle = P.glass; c.fill();
    c.strokeStyle = P.dark; c.lineWidth = .07; c.lineCap = 'round';
    c.beginPath(); c.moveTo(.05, -.34); c.lineTo(.05, -.52); c.moveTo(-.45, .55); c.lineTo(.55, .55); c.moveTo(-.2, .3); c.lineTo(-.25, .55); c.moveTo(.3, .3); c.lineTo(.35, .55); c.stroke();
    const L = .95 * (.25 + .75 * Math.abs(Math.cos(t * 3))); c.lineWidth = .09; c.beginPath(); c.moveTo(.05 - L, -.54); c.lineTo(.05 + L, -.54); c.stroke();
    const R = .22 * Math.abs(Math.cos(t * 4)) + .04; c.lineWidth = .06; c.beginPath(); c.moveTo(-1, -.13 - R); c.lineTo(-1, -.13 + R); c.stroke();
  },
  rocket(c, P, t) {
    const f = .5 + .5 * Math.sin(t * 9);
    if (!P.shadow) { c.beginPath(); c.moveTo(-.7, -.17); c.lineTo(-1.05 - .25 * f, 0); c.lineTo(-.7, .17); c.closePath(); c.fillStyle = '#ffb703'; c.fill(); c.beginPath(); c.moveTo(-.7, -.09); c.lineTo(-.9 - .12 * f, 0); c.lineTo(-.7, .09); c.closePath(); c.fillStyle = '#fff3b0'; c.fill(); }
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-.35, s * .27); c.lineTo(-.85, s * .66); c.lineTo(-.72, s * .27); c.closePath(); outline(c, P, P.dark); }
    c.beginPath(); c.moveTo(1, 0); c.quadraticCurveTo(.55, -.3, -.5, -.28); c.lineTo(-.72, -.28); c.lineTo(-.72, .28); c.lineTo(-.5, .28); c.quadraticCurveTo(.55, .3, 1, 0); c.closePath(); outline(c, P, P.fill);
    c.beginPath(); c.arc(.2, 0, .13, 0, Math.PI * 2); c.fillStyle = P.glass; c.fill(); if (!P.shadow) { c.strokeStyle = P.dark; c.lineWidth = .05; c.stroke(); }
  },
  person(c, P, t) {
    c.translate(0, -Math.abs(Math.sin(t)) * .05);
    const a = Math.sin(t) * .7, leg = (k) => [0, .04, Math.sin(k) * .52, .04 + Math.cos(k) * .52, .17], arm = (k) => [0, -.4, -Math.sin(k) * .4, -.4 + Math.cos(k) * .38, .12];
    limbs(c, P, [leg(-a), arm(a), [0, -.5, 0, .04, .3], leg(a), arm(-a)]);
    disc(c, P, 0, -.74, .19, P.fill);
  },
  bicycle(c, P, t) {
    const ring = (x) => { c.lineWidth = .12; if (!P.shadow) { c.strokeStyle = P.dark; c.beginPath(); c.arc(x, .3, .36, 0, Math.PI * 2); c.stroke(); } c.lineWidth = .05; c.strokeStyle = P.fill; c.beginPath(); c.arc(x, .3, .36, 0, Math.PI * 2); c.stroke();
      if (!P.shadow) { c.save(); c.translate(x, .3); c.rotate(t); c.strokeStyle = P.dark; c.lineWidth = .025; for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-.34, 0); c.lineTo(.34, 0); c.stroke(); } c.restore(); } };
    ring(-.62); ring(.62);
    const px = -.05 + Math.cos(t) * .14, py = .3 + Math.sin(t) * .14, hip = [-.28, -.24], knee = [(hip[0] + px) / 2 + .12, (hip[1] + py) / 2];
    limbs(c, P, [[-.62, .3, -.05, .3, .07], [-.62, .3, -.28, -.2, .07], [-.05, .3, -.28, -.2, .07], [-.28, -.2, .3, -.2, .07], [-.05, .3, .3, -.2, .07], [.3, -.2, .62, .3, .07], [.3, -.2, .26, -.38, .07], [.26, -.38, .46, -.38, .07],
      [hip[0], hip[1], knee[0], knee[1], .11], [knee[0], knee[1], px, py, .11], [-.28, -.26, -.05, -.66, .2], [-.05, -.66, .3, -.4, .09]]);
    disc(c, P, .02, -.86, .15, P.fill);
  },
  money(c, P, t, sym) {
    c.translate(0, -Math.abs(Math.sin(t * .8)) * .3); c.scale(Math.max(.14, Math.abs(Math.cos(t * .6))), 1);
    disc(c, P, 0, 0, .78, P.fill);
    if (P.shadow) return;
    c.beginPath(); c.arc(0, 0, .58, 0, Math.PI * 2); c.save(); c.globalAlpha *= .45; c.strokeStyle = P.dark; c.lineWidth = .06; c.stroke(); c.restore();
    const s = String(sym || '$').slice(0, 4); c.fillStyle = P.dark; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 ${s.length > 2 ? .42 : s.length > 1 ? .6 : .95}px "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif`; c.fillText(s, 0, .05);
  },
};
/** Draws one travel icon centred on (x, y) heading `ang` (screen radians). `t` is an animation phase; shadow = flat black silhouette. */
function drawTravelIcon(ctx, kind, x, y, ang, size, color, alpha, t, symbol, shadow) {
  if (kind === 'plane') return drawPlaneGlyph(ctx, x, y, ang, size, shadow ? '#000' : color, shadow ? null : '#0b1620', alpha);
  const R = ICON_RULES[kind], dx = Math.cos(ang), dy = Math.sin(ang);
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha = alpha;
  if (R.rot) ctx.rotate(ang);
  else {
    const left = R.flip && dx < 0;
    if (R.tilt) ctx.rotate(Math.max(-R.tilt, Math.min(R.tilt, Math.atan2(left ? -dy : dy, Math.abs(dx)))));
    if (left) ctx.scale(-1, 1);
  }
  ctx.scale(size * R.k, size * R.k);
  const P = shadow ? { shadow: true, fill: '#000', dark: '#000', light: '#000', glass: '#000', lamp: '#000' } : { fill: color, dark: '#0b1620', light: '#f4f8ff', glass: '#9fd3ee', lamp: '#ffe27a' };
  ICON_DRAW[kind](ctx, P, t, symbol);
  ctx.restore();
}
function loadRoute(v, r, s, off, lift) { // view-space points from the start of the route up to arc position s
  const p = routeAt(r, s), n = p.i + 2;
  ensure(n + 1);
  for (let i = 0; i <= p.i; i++) loadPt(v, i, r.X[i] + off, r.Y[i], lift * Math.sin(Math.PI * (r.cum[i] / (r.total || 1))));
  loadPt(v, p.i + 1, p.X + off, p.Y, lift * Math.sin(Math.PI * s));
  return n;
}
function drawPlane(ctx, v, geo, th, a, frame, labels, routeNames) {
  const r = planeRoute(geo, a), alpha = actAlpha(a, frame); if (!r || alpha <= 0) return;
  const t = actionProgress(a, frame), s = ease(a.easing, t), lift = a.lift * v.unit, off = Math.round(v.cx - r.mid);
  const E = u => lift * Math.sin(Math.PI * u), w = a.width * v.unit;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (a.showPath) { // faint full route
    ctx.beginPath(); const n = loadRoute(v, r, 1, off, lift); emit(ctx, v, n, false);
    ctx.setLineDash([4 * v.unit, 7 * v.unit]); ctx.strokeStyle = a.color; ctx.globalAlpha = alpha * .35; ctx.lineWidth = Math.max(1, w * .6); ctx.stroke(); ctx.setLineDash([]);
  }
  // trail
  if (s > 0) {
    ctx.beginPath(); const n = loadRoute(v, r, s, off, lift); emit(ctx, v, n, false);
    if (a.dashed) ctx.setLineDash([10 * v.unit, 8 * v.unit]);
    glowStroke(ctx, a.color, w, alpha, a.glow); ctx.setLineDash([]);
  }
  // points of a drawn path: hollow until the traveler has passed them
  if (r.wpIdx && a.showWaypoints !== false) {
    for (let w = 1; w < r.wpIdx.length - 1; w++) {
      const i = r.wpIdx[w], u = r.cum[i] / (r.total || 1), q = project(v, r.X[i] + off, r.Y[i], lift * Math.sin(Math.PI * u)), passed = s >= u - 1e-6;
      ctx.globalAlpha = alpha; ctx.lineWidth = 2.2 * v.unit; ctx.strokeStyle = a.color; ctx.fillStyle = passed ? a.color : '#fff';
      ctx.beginPath(); ctx.arc(q.x, q.y, 3.8 * v.unit, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }
  // ends
  const A = project(v, r.X[0] + off, r.Y[0]), B = project(v, r.X[r.n - 1] + off, r.Y[r.n - 1]);
  for (const [pt, hit] of [[A, true], [B, s >= 1]]) {
    ctx.globalAlpha = alpha; ctx.fillStyle = '#fff'; ctx.strokeStyle = a.color; ctx.lineWidth = 3 * v.unit;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, 5 * v.unit, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (hit && pt === B) { const q = ((frame - a.start - animationDuration(a)) / 40) % 1; if (frame >= a.start + animationDuration(a)) { ctx.globalAlpha = alpha * (1 - q) * .7; ctx.beginPath(); ctx.arc(pt.x, pt.y, (6 + q * 22) * v.unit, 0, Math.PI * 2); ctx.stroke(); } }
  }
  if (a.showLabels) {
    // A drawn path only names its ends when they sit on a known city or the user typed a label (never raw coordinates).
    const nameOf = (custom, loc) => custom || (a.mode === 'path' && (!loc || loc.kind === 'point') ? '' : loc?.name || '');
    const t1 = nameOf(a.fromLabel, a.from), t2 = nameOf(a.toLabel, a.to);
    const entered = text => {
      const key = routeLabelKey(text);
      const first = routeNames.reduce((entry, name) => routeLabelKey(name.text) === key ? Math.min(entry, name.enterS) : entry, Infinity);
      return first === Infinity || passedRouteEntry(s, first);
    };
    if (t1 && entered(t1)) labels.push({ x: A.x, y: A.y - 24 * v.unit, ground: { X: r.X[0] + off, Y: r.Y[0] }, groundOffset: { y: -24 * v.unit }, text: t1, alpha, scale: 1 });
    if (t2 && entered(t2)) labels.push({ x: B.x, y: B.y - 24 * v.unit, ground: { X: r.X[r.n - 1] + off, Y: r.Y[r.n - 1] }, groundOffset: { y: -24 * v.unit }, text: t2, alpha: alpha * clamp01(s * 4), scale: 1 });
  }
  if (a.showRouteLabels) {
    for (const name of routeNames) {
      if (!passedRouteEntry(s, name.enterS)) continue;
      const q = project(v, name.X + off, name.Y);
      if (q.z < v.near || q.x < -160 * v.unit || q.x > v.W + 160 * v.unit || q.y < -40 * v.unit || q.y > v.H + 40 * v.unit) continue;
      labels.push({ x: q.x, y: q.y + 22 * v.unit, ground: { X: name.X + off, Y: name.Y }, groundOffset: { y: 22 * v.unit }, text: name.text, alpha, scale: .82 });
    }
  }
  // aircraft + ground shadow
  if (t > 0 || frame >= a.start) {
    const pos = routeAt(r, s), e = E(s), g = project(v, pos.X + off, pos.Y, 0), body = project(v, pos.X + off, pos.Y, e);
    const p0 = routeAt(r, Math.max(0, s - .012)), p1 = routeAt(r, Math.min(1, s + .012));
    const q0 = project(v, p0.X + off, p0.Y, E(Math.max(0, s - .012))), q1 = project(v, p1.X + off, p1.Y, E(Math.min(1, s + .012)));
    const ang = r.total > 0 ? Math.atan2(q1.y - q0.y, q1.x - q0.x) : 0, size = a.size * v.unit * body.k;
    const sh = 1 + e / Math.max(1, 90 * v.unit);
    const kind = Object.hasOwn(TRAVEL_ICONS, a.icon) ? a.icon : 'plane', phase = t * animationDuration(a) * .35;
    drawTravelIcon(ctx, kind, g.x + e * .22, g.y + e * .34, ang, size * .86, '#000', alpha * .18 / sh, phase, a.symbol, true);
    drawTravelIcon(ctx, kind, body.x, body.y, ang, size, a.planeColor, alpha, phase, a.symbol, false);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- Path editor (preview overlay only)
/** Screen positions of a drawn path's points, for the overlay and for picking them with the mouse. */
export function pathHandles(v, a) {
  const W = pathWorld(a); if (!W.length) return [];
  const r = pathRoute(a), xs = W.map(q => q[0]), mid = r ? r.mid : (Math.min(...xs) + Math.max(...xs)) / 2, off = Math.round(v.cx - mid);
  return W.map(q => { const s = project(v, q[0] + off, q[1]); return { x: s.x, y: s.y }; });
}
export function drawPathEditor(ctx, v, a) {
  const hs = pathHandles(v, a); if (!hs.length) return;
  const r = pathRoute(a);
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (r) {
    const xy = new Float64Array(r.n * 2), off = Math.round(v.cx - r.mid);
    for (let i = 0; i < r.n; i++) { xy[2 * i] = r.X[i]; xy[2 * i + 1] = r.Y[i]; }
    ctx.beginPath(); loadXY(v, xy, r.n, off); emit(ctx, v, r.n, false);
    ctx.globalAlpha = .4; ctx.strokeStyle = '#000'; ctx.lineWidth = 6 * v.unit; ctx.stroke();
    ctx.globalAlpha = 1; ctx.strokeStyle = a.color; ctx.lineWidth = 3 * v.unit; ctx.setLineDash([8 * v.unit, 6 * v.unit]); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.font = `700 ${Math.max(8, Math.round(10 * v.unit))}px Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  hs.forEach((h, i) => {
    ctx.beginPath(); ctx.arc(h.x, h.y, 9 * v.unit, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? '#7cf08f' : i === hs.length - 1 && hs.length > 1 ? '#ffd166' : '#ffffff'; ctx.fill();
    ctx.lineWidth = 2.4 * v.unit; ctx.strokeStyle = '#10161b'; ctx.stroke();
    ctx.fillStyle = '#10161b'; ctx.fillText(String(i + 1), h.x, h.y + .5 * v.unit);
  });
  ctx.restore();
}

// ---------------------------------------------------------------- Image badge (a pin shown as a shaped picture)
export const BADGE_SHAPES = { polygon: 'Polygon', circle: 'Circle', rounded: 'Rounded square', star: 'Star' };
export const BADGE_STEMS = { none: 'No pointer', line: 'Line', pointer: 'Pointer (tapered)' };
export const BADGE_EXITS = { none: 'Stay until the bar ends', fade: 'Fade out', shrink: 'Shrink away', pop: 'Pop and vanish' };
export const BADGE_DEFAULTS = { badgeStem: 'none', badgeStemLen: 40, badgeExit: 'fade', badgeShape: 'polygon', badgeSides: 7, badgeBg: '#1b1b1b', badgeBorder: '#111111', badgeBorderW: 3, badgeShadow: true, badgeZoom: 1, badgeX: 0, badgeY: 0, badgeLabelY: 0 };
export const badgeOf = a => ({ ...BADGE_DEFAULTS, ...Object.fromEntries(Object.keys(BADGE_DEFAULTS).filter(k => a[k] !== undefined).map(k => [k, a[k]])) });
const badgeCache = new Map(); let badgeListener = null;
export const onBadgeImage = fn => { badgeListener = fn; };
function badgeEntry(src) {
  if (typeof Image === 'undefined' || !src) return null;
  let e = badgeCache.get(src);
  if (!e) { e = { img: new Image(), ok: false, failed: false }; e.img.onerror = () => { e.failed = true; badgeListener?.(); }; e.img.onload = () => { e.ok = true; badgeListener?.(); }; e.img.src = src; badgeCache.set(src, e); }
  return e;
}
/** Resolves once every badge picture in the project has loaded, so exports never miss one. */
export function preloadBadges(proj) {
  const srcs = [...new Set(proj.actions.filter(a => ((a.type === 'highlight' && a.highlightFill === 'flag') || (a.type === 'pin' && a.badge) || (a.type === 'object' && ['image', 'banner', 'artwork', 'portrait', 'flag'].includes(a.glyph))) && a.image).map(a => a.image))];
  for(const a of proj.actions)if(a.type==='pin'){const src=pinFlagSource(a);if(src&&!srcs.includes(src))srcs.push(src);}
  if(proj.mapBackground?.mode==='image'&&proj.mapBackground.image)srcs.push(proj.mapBackground.image);
  return Promise.all(srcs.map(src => new Promise(done => {
    const e = badgeEntry(src); if (!e || e.ok || e.failed) { done(); return; }
    e.img.addEventListener('load', () => done()); e.img.addEventListener('error', () => done());
    if (e.img.complete && e.img.naturalWidth) { e.ok = true; done(); }
  })));
}
function badgePath(ctx, x, y, r, st) {
  ctx.beginPath();
  if (st.badgeShape === 'circle') ctx.arc(x, y, r, 0, Math.PI * 2);
  else if (st.badgeShape === 'rounded') rrect(ctx, x - r, y - r, r * 2, r * 2, r * .3);
  else {
    const n = clamp(Math.round(st.badgeSides), 3, 12), star = st.badgeShape === 'star', count = star ? n * 2 : n;
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI / 2 + i * Math.PI * 2 / count, rad = star && i % 2 ? r * .52 : r;
      ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(ang) * rad, y + Math.sin(ang) * rad);
    }
    ctx.closePath();
  }
}
// ---------------------------------------------------------------- Pin travel (a pin that moves from one place to another)
export const PIN_MODES = { stay: 'Stay in one place', move: 'Move to another place', path: 'Move along my path' };
/** The route a moving pin follows: a flight-style arc from its place to `to`, or the points the user drew. */
function pinRoute(geo, a) {
  if (a.mode === 'path') return planeRoute(geo, a);
  if (a.mode === 'move' && a.to) return planeRoute(geo, { id: a.id, mode: 'direct', from: a.place, to: a.to });
  return null;
}
/** Where a pin is at `frame`: its fixed place, or a point along its route (it moves for the animation duration, then stays at the end). */
function pinSpot(v, geo, a, frame) {
  const r = pinRoute(geo, a);
  if (!r) { const loc = resolveLoc(geo, a.place, v.cx); return loc && { X: loc.X, Y: loc.Y, route: null, p: 0 }; }
  const p = ease(a.easing, a.type === 'object' ? objectMoveProgress(a, frame) : actionProgress(a, frame)), pt = routeAt(r, p), off = Math.round(v.cx - r.mid);
  return { X: pt.X + off, Y: pt.Y, route: r, off, pt, p };
}
/** Progress of the pin's own appearance (drop / pop). A moving pin keeps the normal speed instead of stretching it over the whole journey. */
const pinAppear = (a, spot, frame) => (spot.route ? clamp01((frame - a.start) / Math.max(1, Math.min(animationDuration(a), 45))) : actionProgress(a, frame));
/** Without a custom label, a moving pin is named after the place it is leaving, then the one it is heading to. */
const pinName = (a, spot) => a.label || (spot.route && spot.p >= .5 && a.to?.name) || a.place.name;
function drawPinTrail(ctx, v, spot, a, alpha) {
  const r = spot.route; if (!r || a.trail === false || spot.p <= 0) return;
  ctx.save(); ctx.beginPath(); let on = false;
  for (let i = 0; i <= spot.pt.i; i++) { const q = project(v, r.X[i] + spot.off, r.Y[i]); if (q.z < v.near) { on = false; continue; } if (on) ctx.lineTo(q.x, q.y); else { ctx.moveTo(q.x, q.y); on = true; } }
  const e = project(v, spot.X, spot.Y); if (on && e.z >= v.near) ctx.lineTo(e.x, e.y);
  ctx.globalAlpha = alpha * .75; ctx.strokeStyle = a.color; ctx.lineWidth = 3 * v.unit; ctx.setLineDash([8 * v.unit, 6 * v.unit]); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
}
function drawBadge(ctx, v, geo, a, frame, labels) {
  if (a.type === 'pin') v = {...v, unit: v.unit * pinScaleAt(a, v.cam.zoom)};
  const alpha = actAlpha(a, frame), loc = pinSpot(v, geo, a, frame); if (!loc || alpha <= 0) return;
  const st = badgeOf(a), t = pinAppear(a, loc, frame), pop = ease('backOut', clamp01(t / .4));
  // exit: plays over the last frames of the item's bar (fewer when the bar is short)
  const span = Math.max(1, Math.min(18, Math.round(a.dur * .4))), q = clamp01((frame - (a.start + a.dur - span)) / span);
  let fade = 1, grow = 1;
  if (st.badgeExit === 'fade') fade = 1 - q;
  else if (st.badgeExit === 'shrink') grow = 1 - q * q;
  else if (st.badgeExit === 'pop') grow = q < .25 ? 1 + .18 * (q / .25) : 1.18 * (1 - (q - .25) / .75) ** 2;
  const k = pop * grow; if (k <= .001 || fade <= 0) return;
  const g = project(v, loc.X, loc.Y, 0), R = a.size * v.unit * 46, r = R * k, stem = st.badgeStem !== 'none';
  const reach = stem ? st.badgeStemLen * v.unit * a.size * k : 0, cx = g.x, cy = g.y - (stem ? r + reach : 0);
  const baseAlpha = alpha * clamp01(pop * 1.5) * fade;
  drawPinTrail(ctx, v, loc, a, baseAlpha);
  const paintBadge = (ctx) => {
  ctx.save(); ctx.globalAlpha = baseAlpha; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if(a.type==='object'&&a.objectAngle){ctx.translate(g.x,g.y);ctx.rotate(a.objectAngle*RAD);ctx.translate(-g.x,-g.y);}
  if (stem) { // pointer from the badge down to the exact location
    const col = st.badgeBorderW > 0 ? st.badgeBorder : st.badgeBg, lw = Math.max(2, st.badgeBorderW) * v.unit;
    ctx.save(); ctx.globalAlpha = baseAlpha * .3; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(g.x, g.y, Math.max(4 * v.unit, r * .24), Math.max(1.5 * v.unit, r * .08), 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.fillStyle = col; ctx.strokeStyle = col;
    const n = clamp(Math.round(st.badgeSides), 3, 12), low = cy + r * .9 * (st.badgeShape === 'star' ? .45 : st.badgeShape === 'polygon' && n % 2 ? Math.cos(Math.PI / n) : 1); // start at the badge's lower edge so a fade shows no overlap
    if (st.badgeStem === 'line') { ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(cx, low); ctx.lineTo(g.x, g.y); ctx.stroke(); ctx.beginPath(); ctx.arc(g.x, g.y, lw * 1.5, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(cx - r * .3, low); ctx.lineTo(cx + r * .3, low); ctx.lineTo(g.x, g.y); ctx.closePath(); ctx.fill(); }
  }
  if (st.badgeShadow) { ctx.shadowColor = '#000a'; ctx.shadowBlur = 14 * v.unit; ctx.shadowOffsetY = 4 * v.unit; }
  badgePath(ctx, cx, cy, r, st); ctx.fillStyle = st.badgeBg; ctx.fill();
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  const entry = a.image ? badgeEntry(a.image) : null;
  if (entry?.ok) { // fill the shape, cropping the picture; zoom and focus move the crop
    const img = entry.img, s = Math.max(2 * r / img.naturalWidth, 2 * r / img.naturalHeight) * st.badgeZoom, w = img.naturalWidth * s, h = img.naturalHeight * s;
    ctx.save(); badgePath(ctx, cx, cy, r, st); ctx.clip();
    ctx.drawImage(img, cx - w / 2 - st.badgeX / 100 * (w - 2 * r) / 2, cy - h / 2 - st.badgeY / 100 * (h - 2 * r) / 2, w, h);
    ctx.restore();
  }
  if (st.badgeBorderW > 0) { badgePath(ctx, cx, cy, r, st); ctx.lineWidth = st.badgeBorderW * v.unit; ctx.strokeStyle = st.badgeBorder; ctx.stroke(); }
  ctx.restore();
  };
  if(a.type==='object'&&isIsometricView(a)){
    const entry=a.image?badgeEntry(a.image):null;
    ctx.save();ctx.globalAlpha=baseAlpha;ctx.translate(g.x,g.y);
    if(st.badgeShadow)drawIsometricShadow(ctx,'image',r,a.color,(frame-a.start)/(v.fps||30),a,entry?.ok?entry.img:null,{angle:(a.objectAngle||0)*RAD,mirror:a.objectDirection==='left'});
    if(a.objectDirection==='left')ctx.scale(-1,1);
    ctx.rotate((a.objectAngle||0)*RAD);drawIsometricObject(ctx,'image',r,a.color,(frame-a.start)/(v.fps||30),a,entry?.ok?entry.img:null,{shadows:false});ctx.restore();
  }else if(a.type==='object'&&!isFrontArtwork(a.glyph)&&a.objectDirection==='left'){ctx.save();ctx.translate(g.x*2,0);ctx.scale(-1,1);paintBadge(ctx);ctx.restore();}
  else paintBadge(ctx);
  if (a.showLabel) {
    const lp = ease('backOut', (t - .3) / .3);
    if (lp > 0) { const y = cy + R * (.9 + st.badgeLabelY / 100) * grow; labels.push({ x: cx, y, ground: { X: loc.X, Y: loc.Y }, groundOffset: { y: y - g.y }, text: pinName(a, loc), alpha: alpha * clamp01(lp * 1.5) * fade, scale: (.9 + .2 * lp) * Math.max(.05, grow) }); }
  }
}

// ---------------------------------------------------------------- Animation: pin
function drawPin(ctx, v, geo, th, a, frame, labels) {
  if (a.badge) { drawBadge(ctx, v, geo, a, frame, labels); return; }
  if (a.showIcon === false && a.labelPlacement && (!a.mode || a.mode === 'stay')) {
    if (a.showLabel !== false) queueTextLabel(v, geo, {...a, text:a.label || a.place.name}, frame, labels);
    return;
  }
  const alpha = actAlpha(a, frame), r = pinSpot(v, geo, a, frame); if (!r || alpha <= 0) return;
  const t = pinAppear(a, r, frame), showIcon = a.showIcon !== false;
  const pinUnit = v.unit * pinScaleAt(a, v.cam.zoom);
  const g = project(v, r.X, r.Y, 0), s = pinSizeAt(a, v.cam.zoom) * v.unit * 24;
  drawPinTrail(ctx, v, r, a, alpha);
  if (showIcon) {
    const drop = clamp01(t / .45), fall = (1 - bounce(drop)) * 240 * v.unit, top = project(v, r.X, r.Y, fall);
    ctx.save(); ctx.lineJoin = 'round';
    // ground shadow + ripples
    const shadow=ctx.createRadialGradient(g.x,g.y,0,g.x,g.y,s*.65);
    shadow.addColorStop(0,'rgba(4,12,19,.6)');shadow.addColorStop(.5,'rgba(4,12,19,.25)');shadow.addColorStop(1,'rgba(4,12,19,0)');
    ctx.globalAlpha = alpha * .7 * drop; ctx.fillStyle = shadow;
    ctx.beginPath(); ctx.ellipse(g.x, g.y, s * .65 * (1 - fall / (700 * v.unit)), s * .23 * (1 - fall / (700 * v.unit)), 0, 0, Math.PI * 2); ctx.fill();
    if (t > .4) for (let i = 0; i < 2; i++) {
      const q = (((frame - a.start) / 50) + i / 2) % 1;
      ctx.beginPath(); groundCircle(ctx, v, r.X, r.Y, (10 + q * 54) * pinUnit * a.size);
      ctx.globalAlpha = alpha * (1 - q) * .75; ctx.strokeStyle = a.color; ctx.lineWidth = 2.4 * v.unit; ctx.stroke();
    }
    // pin body (tip at the location)
    const x = top.x, y = top.y;
    ctx.globalAlpha = alpha;
    const flag=badgeEntry(pinFlagSource(a));
    drawPinSymbol(ctx, a.pinStyle, x, y, s, a.color, pinUnit, {
      image:flag?.ok?flag.img:null,seconds:(frame-a.start)/v.fps,wave:a.pinFlagWave!==false,
    });
    ctx.restore();
  }
  if (a.showLabel) {
    const tall = !a.pinStyle || ['classic','flag'].includes(a.pinStyle);
    const pop = ease('backOut', (t - .45) / .3), offset = showIcon ? -s * (a.pinStyle==='flag'?2.85:tall?2.5:1.1) - 14 * v.unit : 0;
    if (pop > 0) labels.push({ x: g.x, y: g.y + offset, ground: { X: r.X, Y: r.Y }, groundOffset: { y: offset }, text: pinName(a, r), alpha: alpha * clamp01(pop * 1.5), scale: .9 + .2 * pop });
  }
}

// Retain labels from projects saved while the standalone label tool was available.
function queueTextLabel(v, geo, a, frame, labels) {
  if (!actAlpha(a, frame) || !a.text.trim()) return;
  const p = clamp01(ease(a.easing, actionProgress(a, frame)));
  let x = v.W * (a.x ?? 50) / 100, y = v.H * (a.y ?? 15) / 100;
  if (a.labelPlacement === 'map') {
    const r = resolveLoc(geo, a.place, v.cx); if (!r) return;
    const q = project(v, r.X, r.Y); if (q.z < v.near) return;
    x = q.x + (a.offsetX ?? 0) * v.unit; y = q.y + (a.offsetY ?? -24) * v.unit;
  }
  const r = a.labelPlacement === 'map' ? resolveLoc(geo, a.place, v.cx) : null;
  labels.push({ x, y: y + (1 - p) * 12 * v.unit, ...(r ? { ground: { X: r.X, Y: r.Y }, groundOffset: { x: (a.offsetX ?? 0) * v.unit, y: ((a.offsetY ?? -24) + (1 - p) * 12) * v.unit } } : {}), text: a.text, alpha: p, scale: .94 + .06 * p });
}

// Shared anchors let attacks follow moving objects without changing stored locations.
export function objectLocationAt(v,geo,a,frame) {
  if(a.mode==='wallPath'){const r=pathRoute(a);if(r){const p=routeAt(r,.5);return{X:p.X+Math.round(v.cx-r.mid),Y:p.Y};}}
  return pinSpot(v,geo,a,frame);
}
function drawWallPath(ctx,v,geo,a,frame,labels){
  const route=pathRoute(a);if(!route)return;
  const off=Math.round(v.cx-route.mid),points=[];
  for(let i=0;i<route.n;i++){const X=route.X[i]+off,Y=route.Y[i],p=project(v,X,Y);points.push(p.z<v.near*2?null:{...p,X,Y});}
  const placements=wallPlacements(points,(a.wallSpacing??52)*a.size*v.unit),margin=26*a.size*v.unit*4;
  for(const placement of placements){
    if(placement.x < -margin || placement.x>v.W+margin || placement.y < -margin || placement.y>v.H+margin)continue;
    const gate=a.wallGate&&placement.index===Math.floor(placements.length/2),tower=!gate&&(a.wallTowerEvery??8)>0&&placement.index%(a.wallTowerEvery??8)===0;
    const place={kind:'point',name:'Wall segment',lon:xToLon(placement.X),lat:yToLat(placement.Y)};
    const part={...a,place,mode:'stay',formation:'row',count:1,trail:false,_wallSegment:true,showLabel:false,objectAngle:placement.angle+a.objectAngle};
    drawObject(OBJ_H,ctx,v,geo,part,frame,labels);
    if(gate||tower)drawObject(OBJ_H,ctx,v,geo,{...part,glyph:gate?'gatehouse':'watchtower',objectAngle:0,color:gate?a.color:'#927449'},frame,labels);
  }
}

// Helpers handed to map-objects.mjs (objects, effects, arrows and zones).
const OBJ_H = { drawBadge, objectLocationAt, objectImage: src => { const e = badgeEntry(src); return e?.ok ? e.img : null; }, resolveLoc, project, groundCircle, actionProgress: objectMoveProgress, actAlpha, planeRoute, routeAt, ease, clamp01, bounce };

// ---------------------------------------------------------------- Whole frame
/** Draws the project at `frame` onto a canvas context of size W x H. Returns the view used. */
export function drawMap(ctx, W, H, proj, frame, geo, previewCamera = null, { cacheBase = false } = {}) {
  proj={...proj,lighting:sceneLightingAt(proj,frame)};
  return withObjectPreview(cacheBase,()=>withSceneLighting(proj.lighting,()=>drawMapScene(ctx,W,H,proj,frame,geo,previewCamera,{cacheBase})));
}
function drawMapScene(ctx, W, H, proj, frame, geo, previewCamera = null, { cacheBase = false } = {}) {
  proj={...proj,actions:mapStackOrder(proj.actions)};
  const camera = previewCamera || cameraAt(proj, geo, W, H, frame);
  const groups=proj.actions.filter(a=>a.type==='group');
  if(groups.length)proj={...proj,actions:proj.actions.flatMap(a=>{
    if(a.type!=='object')return[a];const group=groups.find(g=>g.memberIds.includes(a.id));
    if(!group)return[a];if(group.visible===false||!actAlpha(group,frame))return[];
    const child={...a};for(const key of ['place','from','to'])if(child[key]&&!Number.isFinite(child[key].lon)){const p=resolveLoc(geo,child[key]);if(p)child[key]={kind:'point',name:child[key].name,lon:xToLon(p.X),lat:yToLat(p.Y)};}
    return[transformGroupObject(child,mapSourceItem(group),frame)];
  })};
  proj = { ...proj, actions: proj.actions.filter(a => a.visible !== false && (a.sourceStart === undefined || (frame >= a.start && frame < a.start + a.dur))).map(mapSourceItem) };
  const th = THEMES[proj.theme] || THEMES.earth, v = makeView(camera, W, H), labels = [];
  const baseMap=mapBackgroundOf(proj);v.mapBackground=baseMap.mode;
  v.fps = proj.fps; v.objects = new Map(proj.actions.filter(a=>a.type==='object').map(a=>[a.id,a]));
  const area = areaOf(proj), routeNames = new Map(), controlledNames = new Set();
  for (const a of proj.actions) if (a.type === 'plane' && a.showRouteLabels) {
    const r = planeRoute(geo, a);
    const names = r ? routePlaceLabels(geo, r, { mode: a.routeLabelMode || 'auto', country: area.mode === 'country' ? area.country : undefined, detailLevel: area.detailLevel }) : [];
    routeNames.set(a, names);
    for (const name of names) controlledNames.add(routeLabelKey(name.text));
  }
  if (baseMap.mode==='modern'&&th.imagery && geo.imagery) v.img = { im: geo.imagery, id: proj.imagery || 'gibs' };
  if (baseMap.mode==='modern'&&th.relief) {
    v.terrain = terrainSettingsOf(proj);
    if (geo.relief) { geo.relief.configure(v.terrain); v.img = { im: geo.relief, id: 'relief' }; }
    v.tileFade = cacheBase;
  }
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (cacheBase) drawPreviewBase(ctx, v, geo, th, proj); else drawBase(ctx, v, geo, th, proj);
  // Route names belong to their travel clip, including before and after it.
  if(baseMap.mode==='modern'||baseMap.mode==='historical1300'){
    labels.push(...atlasMapLabels(proj, geo, v));
    if(baseMap.mode==='modern')drawAreaDetail(ctx, v, geo, th, proj, labels, controlledNames);
  }
  const tag = (a, fn) => { const n = labels.length; fn(); for (let i = n; i < labels.length; i++) labels[i].item = a; }; // remember which item each label belongs to (for its style)
  // Reveal new fills over existing paint. Restore the base only within the
  // currently revealed area so completed fills retain their original opacity.
  const highlights = proj.actions.filter(a => a.type === 'highlight' && actAlpha(a,frame)>0)
    .map((a,index)=>({a,index})).sort((x,y)=>x.a.start-y.a.start||x.index-y.index).map(x=>x.a);
  if(highlights.length>1){const base=highlightBaseSurface(ctx,W,H);if(base){base.context.clearRect(0,0,W,H);base.context.drawImage(ctx.canvas,0,0);v.highlightBase=base.surface;}}
  for (let i=0;i<highlights.length;i++) {
    const a=highlights[i];
    const covered=highlights.slice(i+1).some(b=>b.showFill!==false&&['country','region','regions','polygon'].includes(b.target?.kind)&&!b.highlightExclude?.length&&(!b.highlightExtent||b.highlightExtent==='full'||b.highlightExtent==='percentage'&&(b.highlightPercent??100)>=100)&&JSON.stringify(b.target)===JSON.stringify(a.target)&&(b.invert?1-ease(b.easing,actionProgress(b,frame)):ease(b.easing,actionProgress(b,frame)))>=1);
    if(covered)continue;
    ctx.save();tag(a,()=>drawHighlight(ctx,v,geo,th,a,frame,labels));ctx.restore();
  }
  // Composite texture over country highlights, underneath borders and labels.
  drawTexture(ctx, W, H, proj.texture);
  // Collect labels while painting foreground geometry onto one reusable surface.
  // Composite that geometry after text so labels never cover objects or paths.
  const hasForeground=proj.actions.some(a=>['shape','plane','pin','object','effect'].includes(a.type)&&!(a.type==='effect'&&a.fx==='sunlight')&&actAlpha(a,frame));
  const background=ctx,foreground=hasForeground?mapForeground(ctx,W,H):null;
  if(foreground){ctx=foreground.context;ctx.save();ctx.lineJoin='round';ctx.lineCap='round';}
  for (const a of proj.actions) if (a.type === 'border') drawBorder(ctx, v, geo, th, a, frame);
  v.objectFacings=new Map();
  // Foreground elements follow their map stacking order, independently of timeline rows.
  for (const a of proj.actions) {
    if(a.type==='shape')tag(a,()=>drawShape(OBJ_H,ctx,v,geo,a,frame,labels));
    else if (a.type === 'plane') tag(a, () => drawPlane(ctx, v, geo, th, a, frame, labels, routeNames.get(a) || []));
    else if (a.type === 'pin') tag(a, () => drawPin(ctx, v, geo, th, a, frame, labels));
    else if (a.type === 'object') tag(a, () => {
      if (!actAlpha(a, frame)) return;
      const pose=objectPoseAt(a,frame);
      const followsHeading=a.mode==='wallPath'||(!isIsometricView(pose)&&['path','move'].includes(a.mode)&&OBJECT_ICONS[a.glyph]?.rot);
      const item = {...a,...pose,size:objectSizeAt(a,frame,v.cam.zoom)*(a._groupScale??1),objectAngle:pose.objectAngle+(followsHeading?0:(a._groupRotation??0)),formationAngle:(a.formationAngle||0)+(a._groupRotation||0)};
      if(item.mode==='wallPath'){drawWallPath(ctx,v,geo,item,frame,labels);return;}
      const troops = item.glyph==='army' ? armyCopies(item) : null;
      const offsets = objectOffsets(troops?{...item,count:troops.length}:item), scale = (item.size || 1) * v.unit;
      for (let i = 0; i < offsets.length; i++) {
        const dx = offsets[i].x * scale, dy = offsets[i].y * scale;
        ctx.save(); ctx.translate(dx, dy);
        const copy={...item,...(troops?.[i]||{})};
        const itemLabels = []; drawObject(OBJ_H, ctx, v, geo, { ...copy, trail:item.trail!==false&&(i===0||movementTrailKind(copy)!=='route'), showLabel: item.showLabel && i === 0 }, frame, itemLabels);
        ctx.restore(); labels.push(...itemLabels.map(l => ({ ...l, x: l.x + dx, y: l.y + dy, groundOffset: { x: (l.groundOffset?.x || 0) + dx, y: (l.groundOffset?.y || 0) + dy } })));
      }
    });
    else if (a.type === 'effect') tag(a, () => drawEffect(OBJ_H, ctx, v, geo, a, frame, labels));
  }
  for (const a of proj.actions) if (a.type === 'label') tag(a, () => queueTextLabel(v, geo, a, frame, labels));
  v.labels = labels;
  if(foreground){ctx.restore();ctx=background;}
  for (const l of labels) drawLabel(ctx, v, th, l, { ...labelStyleOf(proj, l.item), ...(l.over || {}) });
  if(foreground)ctx.drawImage(foreground.surface,0,0);
  if(!['blank','image'].includes(baseMap.mode))vignette(ctx, v, th);
  for (const a of proj.actions) if (a.type === 'scene') drawScenePanel(ctx,W,H,a,frame,proj.fps);
  if (v.img) drawAttribution(ctx, v, v.img.im.attribution(v.img.id));
  applySceneLighting(ctx,W,H,proj.lighting);
  ctx.restore();
  return v;
}

// ---------------------------------------------------------------- Project model
export const ACTION_TYPES = {
  group: { label: 'Object group', icon: '▣', dur: 90, hidden: true, hint: 'Animate multiple objects as one layer' },
  scene: { label: 'Scene panel', icon: 'T', dur: 240, hint: 'Side gradient with an automatic year, event title and description' },
  border: { label: 'Border', icon: '▱', dur: 60, hint: 'Draw a country outline, or sweep every border' },
  plane: { hidden: true, label: 'Object travel', icon: '✈', dur: 90, hint: 'Move a plane, bus, person, coin… from one place to another' },
  highlight: { label: 'Highlight', icon: '◎', dur: 45, hint: 'Light up a country or a place' },
  pin: { label: 'Pin / label', icon: '⌖', dur: 45, hint: 'Mark a location with a pin, text or picture, and move it from place to place' },
  object: { label: 'Object', icon: '◆', dur: 90, hint: 'Place a tank, ship, jet, soldier, base, city… and move or animate it' },
  effect: { label: 'Effect', icon: '✹', dur: 60, hint: 'Sunlight / day & night, explosion, fire, smoke, shockwave, earthquake, missile strike' },
  shape: { label: 'Arrow / zone', icon: '➜', dur: 90, hint: 'Arrows, roads, zones, distance and area measurements' },
  label: { hidden: true, label: 'Pin / label', icon: 'Aa', dur: 90, hint: 'Place outlined atlas text on the map' },
};
const city = (name, lat, lon) => ({ kind: 'city', name, lat, lon });
export const PRESETS = {
  keyframed: { label: 'Keyframed camera', icon: '◇', hint: 'Key position, zoom, tilt and rotation anywhere on the timeline', def: { dur: 60 }, fields: [] },
  flyTo: { label: 'Fly to', icon: '↘', hint: 'Smooth zoom-and-glide to a place', def: { dur: 60, zoom: 5, pitch: 0, bearing: 0, autoFit: false }, fields: ['target', 'zoom', 'pitch', 'bearing', 'autoFit'] },
  swoop: { label: 'Cinematic swoop', icon: '↺', hint: 'Fly in while tilting and turning', def: { dur: 80, zoom: 5.5, pitch: 58, bearing: 35, autoFit: false }, fields: ['target', 'zoom', 'pitch', 'bearing', 'autoFit'] },
  worldView: { label: 'Back to start view', icon: '◍', hint: 'Pull out to the start view', def: { dur: 60 }, fields: [] },
  pushIn: { label: 'Push in', icon: '⊕', hint: 'Slow zoom in', def: { dur: 60, amount: .9 }, fields: ['amount'] },
  pullBack: { label: 'Pull back', icon: '⊖', hint: 'Slow zoom out', def: { dur: 60, amount: 1.2 }, fields: ['amount'] },
  orbit: { label: 'Orbit', icon: '⟳', hint: 'Rotate around the view', def: { dur: 90, degrees: 90, pitch: 55, amount: .3 }, fields: ['degrees', 'pitch', 'amount'] },
  tilt: { label: 'Tilt', icon: '◢', hint: 'Change the viewing angle', def: { dur: 45, pitch: 55, amount: .2 }, fields: ['pitch', 'amount'] },
  panTo: { label: 'Pan to', icon: '⇢', hint: 'Slide across without zooming', def: { dur: 60 }, fields: ['target'] },
  framePlane: { label: 'Frame route', icon: '▭', hint: 'Fit a travel route in view', def: { dur: 45, pitch: 0, bearing: 0 }, fields: ['planeId', 'pitch', 'bearing'] },
  followPlane: { label: 'Follow object / traveler', icon: '➤', hint: 'Follow an object or traveler as it moves', def: { dur: 90, zoom: 4, pitch: 45, lockHeading: false }, fields: ['planeId', 'zoom', 'pitch', 'lockHeading'] },
};
const uid = () => crypto.randomUUID();

export function makeAction(type, start, extra = {}) {
  const base = { id: uid(), type, name: ACTION_TYPES[type].label, start, dur: ACTION_TYPES[type].dur, easing: 'easeInOut' };
  const own = {
    group: { color:'#a7b887', origin:{lon:0,lat:0}, transform:{lon:0,lat:0,scale:1,rotation:0,opacity:1}, memberIds:[], groupKeys:[] },
    scene: { ...SCENE_PANEL_DEFAULTS, color: '#d9b767' },
    border: { target: { kind: 'country', name: 'Brazil' }, color: '#e4572e', width: 3.5, glow: true, fillAlpha: .18, invert: false },
    plane: { from: city('London', 51.5072, -0.1276), to: city('New York', 40.7128, -74.006), color: '#ff6b35', planeColor: '#ffffff', icon: 'plane', symbol: '$', fromLabel: '', toLabel: '', width: 3, size: 20, lift: 50, glow: true, dashed: false, showPath: true, showLabels: true, showRouteLabels: false, routeLabelMode: 'auto', routeLabelTiming: 'visited', mode: 'direct', path: [], curve: 'smooth', showWaypoints: true },
    highlight: { target: { kind: 'country', name: 'Australia' }, color: '#ffb703', dim: 0, showLabel: true, label: '', pulse: false, radius: 400, invert: false },
    pin: { place: city('Paris', 48.8566, 2.3522), label: '', showIcon: true, showLabel: true, color: '#e63946', size: 1, mode: 'stay' },
    object: { place: city('Paris', 48.8566, 2.3522), glyph: 'tank', objectView: 'side', count: 1, color: OBJECT_ICONS.tank.color, size: 1.2, enter: 'none', idle: 'none', exit: 'none', mode: 'stay', path: [], curve: 'smooth', trail: true, showLabel: false, label: '' },
    effect: { place: city('Paris', 48.8566, 2.3522), fx: 'explosion', color: EFFECTS.explosion.color, size: 1.5, repeat: 1, from: { kind: 'point', name: 'Launch site', lat: 45.5, lon: -1.5 }, showLabel: false, label: '' },
    shape: { shape: 'arrow', mode: 'path', path: [], curve: 'smooth', color: SHAPES.arrow.color, width: 6, sizeMode:'screen', fillAlpha: .28, showLabel: false, label: '' },
    label: { text: 'Your label', labelPlacement: 'screen', x: 50, y: 15, place: city('Paris', 48.8566, 2.3522), offsetX: 0, offsetY: -24, labelStyle: { shape: 'none', halo: true, size: 24 } },
  }[type];
  const a = { ...base, ...own, ...(type==='shape'&&['distance','area'].includes(extra.shape)?{curve:'straight'}:{}),...(type==='shape'&&['road','railway'].includes(extra.shape)?{color:SHAPES[extra.shape].color,name:SHAPES[extra.shape].label}:{}), ...extra };
  // Leave a short hold after the animation so its final diamond clears the trim edge.
  a.animDur ??= Math.max(1,a.dur-Math.max(1,Math.ceil(a.dur*.15)));
  if(type==='effect'&&a.fx==='sunlight'){a.lighting??=lightingPreset('day');a.name=extra.name||EFFECTS.sunlight.label;a.color=extra.color||EFFECTS.sunlight.color;}
  return a;
}
export function makeShot(preset, start, extra = {}) {
  const P = PRESETS[preset];
  return { id: uid(), kind: 'shot', preset, name: P.label, start, dur: 60, easing: 'easeInOut', target: city('Paris', 48.8566, 2.3522), zoom: 5, pitch: 0, bearing: 0, amount: .9, degrees: 90, planeId: '', autoFit: false, lockHeading: false, ...P.def, ...(preset === 'keyframed' ? { cameraKeys: [], cameraFrom: { ...DEFAULT_CAM }, cameraTo: { ...DEFAULT_CAM, zoom: 5 } } : {}), ...extra };
}

export function newMapProject() {
  return { version: 1, kind: 'map', name: 'Untitled map', width: 1280, height: 720, fps: 30, frames: 1800, theme: 'earth', texture: { ...DEFAULT_TEXTURE }, labelStyle: { ...DEFAULT_LABEL_STYLE }, area: { ...DEFAULT_AREA }, graticule: true, camera: { init: { ...DEFAULT_CAM } }, shots: [], actions: [] };
}
export function demoMapProject() {
  const p = newMapProject(); p.name = 'Across the Atlantic'; p.frames = 330;
  const plane = makeAction('plane', 130, { name: 'Flight to New York', dur: 100, from: city('Paris', 48.8566, 2.3522), to: city('New York', 40.7128, -74.006), color: '#ff6b35', lift: 70, showLabels: false });
  p.actions = [
    makeAction('border', 0, { name: 'All borders', dur: 70, target: { kind: 'all', name: 'All countries' }, color: '#2a9d8f', width: 1.6, glow: false, fillAlpha: 0 }),
    makeAction('pin', 60, { name: 'Pin Paris', dur: 50 }),
    plane,
    makeAction('pin', 235, { name: 'Pin New York', dur: 45, place: city('New York', 40.7128, -74.006), color: '#3a86ff', label: '' }),
    makeAction('highlight', 255, { name: 'Spotlight USA', dur: 60, target: { kind: 'country', name: 'United States of America' }, label: 'United States', color: '#3a86ff', dim: .5, pulse: false }),
  ];
  p.shots = [
    makeShot('swoop', 45, { name: 'Swoop to Paris', dur: 70, target: city('Paris', 48.8566, 2.3522), zoom: 5, pitch: 50, bearing: 20 }),
    makeShot('framePlane', 120, { dur: 40, planeId: plane.id, pitch: 40, bearing: 0 }),
    makeShot('followPlane', 165, { dur: 80, planeId: plane.id, zoom: 3.6, pitch: 50 }),
    makeShot('flyTo', 245, { name: 'Fly to New York', dur: 70, target: city('New York', 40.7128, -74.006), zoom: 5.5, pitch: 30, bearing: 0 }),
  ];
  return p;
}

const ENUMS = { theme: Object.keys(THEMES), preset: Object.keys(PRESETS), easing: ['linear', 'easeIn', 'easeOut', 'easeInOut', 'backOut', 'hold'] };
const isLoc = l => l && typeof l.name === 'string' && l.name.length < 200 && (l.kind==='polygon'?validPolygon(l.path):l.kind === 'regions' ? Array.isArray(l.members) && l.members.length > 0 && l.members.length <= 200 && l.members.every(m => ['country','region'].includes(m?.kind) && isLoc(m)) : ['city', 'point', 'country', 'region'].includes(l.kind) && (['country', 'region'].includes(l.kind) || (Number.isFinite(l.lat) && Number.isFinite(l.lon) && Math.abs(l.lat) <= 90 && Math.abs(l.lon) <= 360)));
const num = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
const col = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
function checkArea(s) {
  const bad = () => { throw Error('Invalid map area.'); };
  if (!s || typeof s !== 'object' || Array.isArray(s)) bad();
  if (s.mode !== undefined && !Object.hasOwn(AREA_MODES, s.mode)) bad();
  if (s.country !== undefined && (typeof s.country !== 'string' || !s.country || s.country.length > 100)) bad();
  if (s.neighbors !== undefined && !Object.hasOwn(NEIGHBOR_MODES, s.neighbors)) bad();
  if (s.detailLevel !== undefined && !isLevelId(s.detailLevel)) bad();
  if (s.detailCountries !== undefined && (!Array.isArray(s.detailCountries) || s.detailCountries.length > 200 || s.detailCountries.some(c=>typeof c!=='string'||!c||c.length>100))) bad();
  if (s.detailLevels !== undefined && (!s.detailLevels || typeof s.detailLevels!=='object' || Array.isArray(s.detailLevels) || Object.values(s.detailLevels).some(l=>!isLevelId(l)))) bad();
  if (s.pad !== undefined && !num(s.pad, .02, .45)) bad();
  for (const k of ['fit', 'name', 'cities']) if (s[k] !== undefined && typeof s[k] !== 'boolean') bad();
}
function checkPath(a) {
  const bad = () => { throw Error('Invalid travel path.'); };
  if (!Array.isArray(a.path) || a.path.length > 120) bad();
  for (const p of a.path) if (!p || !num(p.lat, -90, 90) || !num(p.lon, -540, 540)) bad();
  if (a.curve !== undefined && !Object.hasOwn(PATH_CURVES, a.curve)) bad();
}
function checkLabelStyle(s) {
  if (s === undefined) return;
  const bad = () => { throw Error('Invalid label style.'); };
  if (!s || typeof s !== 'object' || Array.isArray(s)) bad();
  if (s.font !== undefined && (typeof s.font !== 'string' || s.font.length > 60)) bad();
  if (s.weight !== undefined && !LABEL_WEIGHTS.some(w => w[0] === s.weight)) bad();
  if (s.shape !== undefined && !Object.hasOwn(LABEL_SHAPES, s.shape)) bad();
  if (s.textPath !== undefined && !['straight','arc'].includes(s.textPath)) bad();
  if (s.placement !== undefined && !['screen', 'map'].includes(s.placement)) bad();
  for (const [k, lo, hi] of [['size', 6, 240], ['spacing', 0, 40], ['bgAlpha', 0, 1], ['borderW', 0, 8], ['referenceZoom', 0, 14], ['haloWidth', 0, 1], ['curveAngle', -360, 360]]) if (s[k] !== undefined && !num(s[k], lo, hi)) bad();
  if (s.scaleMode !== undefined && !['fixed', 'world'].includes(s.scaleMode)) bad();
  for (const k of ['text', 'bg', 'border']) if (s[k] !== undefined && !col(s[k])) bad();
  for (const k of ['italic', 'caps', 'useTheme', 'halo', 'shadow']) if (s[k] !== undefined && typeof s[k] !== 'boolean') bad();
}

/** Throws a readable Error when a file is not a usable map project. */
export function validateMapProject(p) {
  if (!p || p.version !== 1 || p.kind !== 'map' || !Array.isArray(p.actions) || !Array.isArray(p.shots)) throw Error('This is not a FrameFlow map project.');
  validateMapBackground(p);
  if (p.actions.length > 200 || p.shots.length > 200) throw Error('Too many items in this map project.');
  if (![24, 30, 60].includes(p.fps) || !Number.isSafeInteger(p.frames) || p.frames < 2) throw Error('Invalid frame settings.');
  if (!Number.isInteger(p.width) || !Number.isInteger(p.height) || p.width < 100 || p.height < 100 || p.width > 3840 || p.height > 3840) throw Error('Invalid canvas size.');
  if (!ENUMS.theme.includes(p.theme)) throw Error('Unknown map theme.');
  if (p.imagery !== undefined && !/^[a-z0-9_-]{1,20}$/i.test(p.imagery)) throw Error('Invalid imagery source.');
  validateRelief(p.terrain);
  validateLighting(p.lighting);
  validateAtlasLabels(p.atlasLabels);
  if (p.texture !== undefined && (!p.texture || !Object.hasOwn(TEXTURES, p.texture.type) || !num(p.texture.strength, 0, 1) || !num(p.texture.scale, .5, 3))) throw Error('Invalid map texture.');
  const i = p.camera?.init;
  if (!i || !num(i.lon, -540, 540) || !num(i.lat, -90, 90) || !num(i.zoom, 0, 14) || !num(i.bearing ?? 0, -3600, 3600) || !num(i.pitch ?? 0, 0, 75)) throw Error('Invalid start view.');
  checkLabelStyle(p.labelStyle);
  if (p.area !== undefined) checkArea(p.area);
  if(p.armyPresets!==undefined){
    if(!Array.isArray(p.armyPresets)||p.armyPresets.length>30)throw Error('Too many saved armies.');
    const ids=new Set();for(const preset of p.armyPresets){if(!preset||typeof preset.id!=='string'||preset.id.length>100||ids.has(preset.id)||typeof preset.name!=='string'||!preset.name||preset.name.length>60)throw Error('Invalid saved army.');ids.add(preset.id);validateArmyUnits(preset.units,OBJECT_ICONS);}
  }
  const ids = new Set();
  for (const raw of [...p.actions, ...p.shots]) {
    if ((raw.sourceStart !== undefined || raw.sourceDur !== undefined) && (!Number.isSafeInteger(raw.sourceStart) || !Number.isSafeInteger(raw.sourceDur) || raw.sourceDur < 1 || !Number.isSafeInteger(raw.sourceStart + raw.sourceDur))) throw Error('Invalid split source timing.');
    if (raw.sourceFrom !== undefined && (!raw.preset || !raw.sourceFrom || ['cx','cy','zoom','pitch','bearing'].some(k => !Number.isFinite(raw.sourceFrom[k])))) throw Error('Invalid split camera origin.');
    if (!Number.isSafeInteger(raw.start) || raw.start < 0 || !Number.isSafeInteger(raw.dur) || raw.dur < 1 || !Number.isSafeInteger(raw.start + raw.dur)) throw Error('Invalid item timing.');
    const it = mapSourceItem(raw);
    if (it.visible !== undefined && typeof it.visible !== 'boolean') throw Error('Invalid layer visibility.');
    if(it.mapOrder!==undefined&&(!Number.isSafeInteger(it.mapOrder)||it.mapOrder<0))throw Error('Invalid map stacking order.');
    if ((it.animStart !== undefined || it.animEnd !== undefined) && (!Number.isSafeInteger(it.animStart) || !Number.isSafeInteger(it.animEnd) || it.animStart < it.start || it.animEnd <= it.animStart || it.animEnd > it.start + it.dur)) throw Error('Animation keyframes must be inside the timeline bar.');
    if (it.timingKeys !== undefined && (!Array.isArray(it.timingKeys) || it.timingKeys.length > 2 || new Set(it.timingKeys).size !== it.timingKeys.length || it.timingKeys.some(k => !['start', 'dur'].includes(k)))) throw Error('Invalid timing keyframes.');
    if (typeof it.id !== 'string' || ids.has(it.id) || typeof it.name !== 'string') throw Error('Invalid item.');
    ids.add(it.id);
    if (!Number.isSafeInteger(it.start) || !Number.isSafeInteger(it.dur) || it.dur < 1 || !Number.isSafeInteger(it.start + it.dur) || !ENUMS.easing.includes(it.easing)) throw Error('Invalid item timing.');
  }
  for (const a of p.actions.map(mapSourceItem)) {
    if (!ACTION_TYPES[a.type]) throw Error('Unknown animation type.');
    if(a.type === 'scene')validateScenePanel(a);
    if (a.animDur !== undefined && (!Number.isSafeInteger(a.animDur) || a.animDur < 1)) throw Error('Invalid animation duration.');
    if (a.type === 'border' && !(a.target?.kind === 'all' || (['country','region','regions','polygon'].includes(a.target?.kind) && isLoc(a.target)))) throw Error('Invalid border target.');
    if (a.type === 'border') {
      if(a.borderAnimation!==undefined&&!BORDER_ANIMATIONS.some(([key])=>key===a.borderAnimation))throw Error('Invalid border animation.');
      if(a.borderStyle!==undefined&&!BORDER_STYLES.some(([key])=>key===a.borderStyle))throw Error('Invalid border style.');
      for(const k of ['borderFrom','borderTo'])if(a[k]!==undefined&&!num(a[k],0,100))throw Error('Invalid border endpoint.');
      if(a.borderRing!==undefined&&(!Number.isSafeInteger(a.borderRing)||a.borderRing<0))throw Error('Invalid border ring.');
      for(const k of ['borderPartial','borderReverse'])if(a[k]!==undefined&&typeof a[k]!=='boolean')throw Error('Invalid border option.');
    }
    if (a.type === 'plane' && a.mode !== undefined && !['direct', 'path'].includes(a.mode)) throw Error('Invalid travel mode.');
    if (a.type === 'plane' && a.mode === 'path') checkPath(a);
    else if (a.type === 'plane' && !(isLoc(a.from) && isLoc(a.to))) throw Error('Invalid plane route.');
    checkLabelStyle(a.labelStyle);
    if (a.type === 'plane' && ((a.icon !== undefined && !Object.hasOwn(TRAVEL_ICONS, a.icon)) || (a.symbol !== undefined && (typeof a.symbol !== 'string' || a.symbol.length > 4)) || [a.fromLabel, a.toLabel].some(x => x !== undefined && (typeof x !== 'string' || x.length > 80)))) throw Error('Invalid travel icon settings.');
    if(a.type==='highlight'){
      if(a.highlightExclude!==undefined&&(!Array.isArray(a.highlightExclude)||a.highlightExclude.length>100||a.highlightExclude.some(part=>!['country','region','polygon'].includes(part?.kind)||!isLoc(part))))throw Error('Invalid highlight exclusions.');
      if(a.highlightExtent!==undefined&&!['full','percentage','radius'].includes(a.highlightExtent))throw Error('Invalid highlight extent.');
      if(a.highlightPercent!==undefined&&!num(a.highlightPercent,0,100))throw Error('Invalid highlight percentage.');
      if(a.highlightFill!==undefined&&!['color','flag','gradient','stripes','dots'].includes(a.highlightFill))throw Error('Invalid highlight fill.');
      if(a.highlightAnimation!==undefined&&!HIGHLIGHT_ANIMATIONS.some(([key])=>key===a.highlightAnimation))throw Error('Invalid highlight animation.');
      if(a.highlightColor2!==undefined&&!col(a.highlightColor2))throw Error('Invalid highlight secondary color.');
      if(a.flagFit!==undefined&&!['cover','stretch'].includes(a.flagFit))throw Error('Invalid flag fit.');
      if(a.flagRelief!==undefined&&typeof a.flagRelief!=='boolean')throw Error('Invalid flag relief setting.');
      for(const [k,lo,hi] of [['flagOpacity',0,1],['flagZoom',1,4],['flagX',-100,100],['flagY',-100,100]])if(a[k]!==undefined&&!num(a[k],lo,hi))throw Error('Invalid flag image setting.');
      if(a.image!==undefined&&(typeof a.image!=='string'||a.image.length>2e6||!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(a.image)))throw Error('Invalid highlight image.');
    }
    if (a.type === 'highlight' && ['showFill','regionLabels'].some(k=>a[k]!==undefined&&typeof a[k]!=='boolean')) throw Error('Invalid region display setting.');
    if (a.type === 'highlight' && !isLoc(a.target)) throw Error('Invalid highlight target.');
    if (a.type === 'highlight' && a.highlightOrigin !== undefined && !(a.highlightOrigin?.kind === 'point' && isLoc(a.highlightOrigin))) throw Error('Invalid highlight fill start.');
    if (['border', 'highlight'].includes(a.type) && a.invert !== undefined && typeof a.invert !== 'boolean') throw Error('Invalid invert option.');
    if (a.type === 'pin' && !isLoc(a.place)) throw Error('Invalid pin location.');
    if (a.type === 'pin') {
      if (a.pinStyle !== undefined && !Object.hasOwn(PIN_STYLES, a.pinStyle)) throw Error('Invalid pin style.');
      if (a.pinFlag !== undefined && a.pinFlag !== 'none' && !Object.hasOwn(COUNTRY_FLAGS,a.pinFlag)) throw Error('Invalid pin country flag.');
      if (a.pinFlagWave !== undefined && typeof a.pinFlagWave !== 'boolean') throw Error('Invalid pin flag wave setting.');
      if (a.sizeMode !== undefined && !['screen','map'].includes(a.sizeMode)) throw Error('Invalid pin sizing mode.');
      if (a.sizeZoom !== undefined && !num(a.sizeZoom,0,14)) throw Error('Invalid pin reference zoom.');
    }
    if (a.type === 'pin' && a.showIcon !== undefined && typeof a.showIcon !== 'boolean') throw Error('Invalid pin icon setting.');
    if (a.type === 'pin' || (a.type === 'object' && ['image', 'banner', 'artwork', 'portrait', 'flag'].includes(a.glyph))) {
      if (a.badge !== undefined && typeof a.badge !== 'boolean') throw Error('Invalid pin badge setting.');
      if (a.mode !== undefined && !Object.hasOwn(PIN_MODES, a.mode)) throw Error('Invalid pin movement.');
      if (a.mode === 'move' && !isLoc(a.to)) throw Error('Invalid pin destination.');
      if (a.mode === 'path') checkPath(a);
      if (a.trail !== undefined && typeof a.trail !== 'boolean') throw Error('Invalid pin trail setting.');
      if (a.image !== undefined && (typeof a.image !== 'string' || a.image.length > 2e6 || !/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(a.image))) throw Error('Invalid pin image.');
      if (a.badgeShape !== undefined && !Object.hasOwn(BADGE_SHAPES, a.badgeShape)) throw Error('Invalid badge shape.');
      if (a.badgeStem !== undefined && !Object.hasOwn(BADGE_STEMS, a.badgeStem)) throw Error('Invalid badge pointer.');
      if (a.badgeExit !== undefined && !Object.hasOwn(BADGE_EXITS, a.badgeExit)) throw Error('Invalid badge exit.');
      if (a.badgeShadow !== undefined && typeof a.badgeShadow !== 'boolean') throw Error('Invalid badge shadow.');
      for (const k of ['badgeBg', 'badgeBorder']) if (a[k] !== undefined && !/^#[0-9a-f]{6}$/i.test(a[k])) throw Error('Invalid badge color.');
      for (const [k, lo, hi] of [['badgeSides', 3, 12], ['badgeStemLen', 0, 300], ['badgeBorderW', 0, 20], ['badgeZoom', 1, 4], ['badgeX', -100, 100], ['badgeY', -100, 100], ['badgeLabelY', -100, 300]]) if (a[k] !== undefined && !num(a[k], lo, hi)) throw Error('Invalid badge ' + k + '.');
    }
    if (a.type === 'label') {
      if (typeof a.text !== 'string' || a.text.length > 160) throw Error('Invalid label text.');
      if (a.labelPlacement !== undefined && !['screen', 'map'].includes(a.labelPlacement)) throw Error('Invalid label placement.');
      if (a.labelPlacement === 'map' && !isLoc(a.place)) throw Error('Invalid label location.');
      for (const [k, lo, hi] of [['x', 0, 100], ['y', 0, 100], ['offsetX', -1000, 1000], ['offsetY', -1000, 1000]]) if (a[k] !== undefined && !num(a[k], lo, hi)) throw Error('Invalid label ' + k + '.');
    }
    if (a.type === 'plane' && ((a.showRouteLabels !== undefined && typeof a.showRouteLabels !== 'boolean') || (a.routeLabelMode !== undefined && !['auto', 'country', 'region'].includes(a.routeLabelMode)) || (a.routeLabelTiming !== undefined && !['all', 'visited'].includes(a.routeLabelTiming)))) throw Error('Invalid route label settings.');
    const inList = (list, x) => list.some(([k]) => k === x);
    if (a.type === 'object') {
      validatePlaqueStyle(a);
      validateObjectKeys(a);
      if(a.sizeMode!==undefined&&!['screen','map'].includes(a.sizeMode))throw Error('Invalid object sizing mode.');
      if(a.sizeZoom!==undefined&&!num(a.sizeZoom,0,14))throw Error('Invalid object reference zoom.');
      if(a.armyUnits!==undefined){validateArmyUnits(a.armyUnits,OBJECT_ICONS);if(a.glyph==='army'&&a.armyUnits.reduce((n,u)=>n+u.count,0)*(a.count||1)>100)throw Error('An army object can contain at most 100 units.');}
      if(a.armyName!==undefined&&(typeof a.armyName!=='string'||a.armyName.length>60))throw Error('Invalid army name.');
      if(a.wallSpacing!==undefined&&!num(a.wallSpacing,12,120))throw Error('Invalid wall spacing.');
      if(a.wallTowerEvery!==undefined&&(!Number.isInteger(a.wallTowerEvery)||!num(a.wallTowerEvery,0,50)))throw Error('Invalid tower spacing.');
      if(a.wallGate!==undefined&&typeof a.wallGate!=='boolean')throw Error('Invalid wall gate setting.');
      if (a.bannerTitle !== undefined && (typeof a.bannerTitle !== 'string' || a.bannerTitle.length > 100)) throw Error('Invalid banner title.');
      for (const k of ['bannerWind', 'bannerPole', 'bannerPlaque']) if (a[k] !== undefined && typeof a[k] !== 'boolean') throw Error('Invalid banner setting.');
      for (const [k,lo,hi] of [['bannerWindStrength',0,1],['bannerWindSpeed',.1,3],['bannerAspect',.35,2.5]]) if (a[k] !== undefined && !num(a[k],lo,hi)) throw Error('Invalid banner setting.');
      if (a.bannerPoleColor !== undefined && !col(a.bannerPoleColor)) throw Error('Invalid pole color.');
      if (a.formation !== undefined && !Object.hasOwn(FORMATIONS,a.formation)) throw Error('Invalid object formation.');
      if (a.formationAlign !== undefined && !['left','center','right'].includes(a.formationAlign)) throw Error('Invalid formation alignment.');
      if (a.formationCols !== undefined && (!Number.isInteger(a.formationCols) || !num(a.formationCols,1,100))) throw Error('Invalid formation columns.');
      for (const key of ['formationAngle','objectAngle']) if (a[key] !== undefined && !num(a[key],key==='objectAngle'?-3600:-360,key==='objectAngle'?3600:360)) throw Error('Invalid object angle.');
      for (const key of ['gapX', 'gapY']) if (a[key] !== undefined && !num(a[key], 0, 1000)) throw Error('Invalid object spacing.');
      if (a.count !== undefined && (!Number.isInteger(a.count) || a.count < 1 || a.count > 100)) throw Error('Object count must be between 1 and 100.');
      if ((a.moveStart !== undefined || a.moveEnd !== undefined) && (!Number.isSafeInteger(a.moveStart) || !Number.isSafeInteger(a.moveEnd) || a.moveStart < a.start || a.moveEnd <= a.moveStart || a.moveEnd > a.start + a.dur)) throw Error('Movement keyframes must be inside the object timeline bar, with the end after the start.');
      if (a.mode === 'move' && !isLoc(a.to)) throw Error('Invalid object destination.');
      if (!Object.hasOwn(OBJECT_ICONS, a.glyph) || (a.enter !== undefined && !inList(OBJECT_ENTER, a.enter)) || (a.idle !== undefined && !inList(OBJECT_IDLE, a.idle)) || (a.exit !== undefined && !inList(OBJECT_EXIT, a.exit)) || (a.mode !== undefined && !['stay', 'move', 'path', 'wallPath'].includes(a.mode))) throw Error('Invalid object.');
      if (['path','wallPath'].includes(a.mode)) checkPath(a); else if (!isLoc(a.place)) throw Error('Invalid object location.');
    }
    if (a.type === 'effect') {
      if(a.attackTargeted!==undefined&&typeof a.attackTargeted!=='boolean')throw Error('Invalid attack setting.');
      if(a.attackTargeted&&!isLoc(a.from))throw Error('Choose an attack source.');
      for(const key of ['attackSourceId','attackTargetId'])if(a[key]!==undefined&&(typeof a[key]!=='string'||a[key].length>100))throw Error('Invalid linked attack object.');
      for (const [key,lo,hi] of [['battleAngle',-360,360],['battleRange',40,800],['battleSpread',0,120]]) if (a[key] !== undefined && !num(a[key],lo,hi)) throw Error('Invalid battle effect setting.');
      if (a.battleIntensity !== undefined && (!Number.isInteger(a.battleIntensity) || !num(a.battleIntensity,1,12))) throw Error('Invalid battle intensity.');
    }
    if(a.type==='effect'&&a.fx==='sunlight')validateLightingEffect(a);
    if (a.type === 'effect' && (!Object.hasOwn(EFFECTS, a.fx) || (a.fx!=='sunlight'&&!isLoc(a.place)) || (a.fx === 'strike' && !isLoc(a.from)) || (a.repeat !== undefined && !(Number.isInteger(a.repeat) && a.repeat >= 1 && a.repeat <= 10)))) throw Error('Invalid effect.');
    if (a.type === 'shape') { if (!Object.hasOwn(SHAPES, a.shape)) throw Error('Invalid shape.'); checkPath(a); validatePathAnimation(a); validateShapeMeasurement(a); validateZoneTerrain(a); }
    if (['object', 'effect', 'shape'].includes(a.type) && a.label !== undefined && (typeof a.label !== 'string' || a.label.length > 100)) throw Error('Invalid label.');
    if (((a.type !== 'label' || a.color !== undefined) && !col(a.color)) || (a.type === 'plane' && !col(a.planeColor))) throw Error('Invalid color.');
    if (a.opacity !== undefined && !num(a.opacity,0,1)) throw Error('Invalid opacity.');
    if (a.reliefOpacity !== undefined && !num(a.reliefOpacity, 0, 1)) throw Error('Invalid highlight opacity.');
    if (a.reliefColor !== undefined && !col(a.reliefColor)) throw Error('Invalid highlight color.');
    for (const [k, lo, hi] of [['width', .5, a.type==='shape'&&['road','railway'].includes(a.shape)?120:20], ['fillAlpha', 0, 1], ['size', .2, 80], ['lift', 0, 400], ['dim', 0, 1], ['radius', 1, 20000]]) if (a[k] !== undefined && !num(a[k], lo, hi)) throw Error('Invalid ' + k + '.');
  }
  for (const s of p.shots.map(mapSourceItem)) {
    if (s.cameraKeys !== undefined) {
      if (!Array.isArray(s.cameraKeys) || s.cameraKeys.length > 1000) throw Error('Invalid camera keyframes.');
      const frames = new Set(), ids=new Set(), pairs=new Map();
      for (const key of s.cameraKeys) {
        if (!Number.isSafeInteger(key.frame) || key.frame < s.start || key.frame > s.start + s.dur || (!key.pairId&&frames.has(key.frame)) || !key.values || Array.isArray(key.values) || !Object.keys(key.values).length) throw Error('Invalid camera keyframe.');
        if(!key.pairId)frames.add(key.frame);
        if(key.id!==undefined){if(typeof key.id!=='string'||!key.id||key.id.length>100||ids.has(key.id))throw Error('Invalid camera keyframe id.');ids.add(key.id);}
        if(key.pairId!==undefined){
          if(typeof key.pairId!=='string'||!key.pairId||key.pairId.length>100||!key.id||!['start','end'].includes(key.pairRole)||!ENUMS.preset.includes(key.preset)||key.preset==='keyframed')throw Error('Invalid paired camera keyframe.');
          if(!pairs.has(key.pairId))pairs.set(key.pairId,[]);pairs.get(key.pairId).push(key);
        }
        if(key.follow!==undefined){
          const f=key.follow;
          if(key.preset!=='followPlane'||key.pairRole!=='start'||!f||typeof f.planeId!=='string'||f.planeId.length>100||!num(f.zoom,0,14)||!num(f.pitch,0,75)||typeof f.lockHeading!=='boolean'||!easings[f.easing]||!f.from||Object.keys(CAMERA_FIELDS).some(field=>!num(f.from[field],...CAMERA_FIELDS[field])))throw Error('Invalid camera follow object.');
        }
        if(key.samples!==undefined){
          if(!key.pairId||key.pairRole!=='start'||!Array.isArray(key.samples)||key.samples.length<2||key.samples.length>181)throw Error('Invalid camera movement samples.');
          let previous=-1;for(const sample of key.samples){if(!num(sample.t,0,1)||sample.t<=previous||!sample.values||Object.keys(CAMERA_FIELDS).some(field=>!num(sample.values[field],...CAMERA_FIELDS[field])))throw Error('Invalid camera movement sample.');previous=sample.t;}
          if(key.samples[0].t!==0||key.samples.at(-1).t!==1)throw Error('Invalid camera movement sample endpoints.');
        }
        for (const [field, value] of Object.entries(key.values)) if (!CAMERA_FIELDS[field] || !num(value, ...CAMERA_FIELDS[field])) throw Error('Invalid camera keyframe property.');
      }
      for(const pair of pairs.values()){
        const a=pair.find(k=>k.pairRole==='start'),b=pair.find(k=>k.pairRole==='end');
        if(pair.length!==2||!a||!b||a.frame>=b.frame||a.preset!==b.preset)throw Error('Invalid camera movement pair.');
      }
    }
    if (s.animDur !== undefined && (!Number.isSafeInteger(s.animDur) || s.animDur < 1)) throw Error('Invalid camera animation duration.');
    if (!ENUMS.preset.includes(s.preset)) throw Error('Unknown camera preset.');
    if (s.preset === 'keyframed') for (const cam of [s.cameraFrom, s.cameraTo]) {
      if (!cam || !num(cam.lon, -540, 540) || !num(cam.lat, -85, 85) || !num(cam.zoom, 0, 14) || !num(cam.pitch, 0, 75) || !num(cam.bearing, -3600, 3600)) throw Error('Invalid camera keyframe.');
    }
    if (!isLoc(s.target)) throw Error('Invalid camera target.');
    for (const [k, lo, hi] of [['zoom', 0, 14], ['pitch', 0, 75], ['bearing', -3600, 3600], ['amount', -10, 10], ['degrees', -3600, 3600]]) if (!num(s[k], lo, hi)) throw Error('Invalid camera ' + k + '.');
  }
  validateObjectGroups(p);
  // Freeze the original animation speed when opening projects saved before animDur.
  for (const a of p.actions) {
    a.animDur ??= a.sourceDur ?? a.dur;
    // Older route-name settings must also reveal names on entry.
    if (a.type === 'plane') a.routeLabelTiming = 'visited';
  }
  return p;
}
