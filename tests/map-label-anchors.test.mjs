// Run with: node tests/map-label-anchors.test.mjs
import assert from 'node:assert/strict';
import * as E from '../map-engine.mjs';

// Adjacent countries let the route cross a known boundary without external data.
const topo = {
  transform: { scale: [1, 1], translate: [0, 0] },
  arcs: [
    [[-20, -15], [20, 0], [0, 30], [-20, 0], [0, -30]],
    [[0, -15], [20, 0], [0, 30], [-20, 0], [0, -30]],
  ],
  objects: { countries: { geometries: [
    { type: 'Polygon', properties: { name: 'Westland' }, arcs: [[0]] },
    { type: 'Polygon', properties: { name: 'Eastland' }, arcs: [[1]] },
  ] } },
};
const geo = E.buildGeo(topo), W = 640, H = 360;
const place = (name, lon, lat = 0) => ({ kind: 'city', name, lon, lat });
const project = () => {
  const p = E.newMapProject();
  Object.assign(p.camera.init, { lon: 0, lat: 0, zoom: 2 });
  p.graticule = false;
  return p;
};
const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-8, `${why}: ${a} ≈ ${b}`);

function recordingCanvas() {
  const commands = [], texts = [], stack = [];
  let state = { globalAlpha: 1, letterSpacing: '0px', matrix: [1, 0, 0, 1, 0, 0] }, gradientId = 0;
  const methods = {};
  for (const name of ['beginPath', 'moveTo', 'lineTo', 'closePath', 'fill', 'stroke', 'fillRect', 'clip', 'arc', 'arcTo', 'ellipse', 'bezierCurveTo', 'quadraticCurveTo', 'roundRect', 'setLineDash', 'strokeText']) {
    methods[name] = (...args) => commands.push([name, ...args]);
  }
  methods.save = () => { stack.push({ ...state, matrix: [...state.matrix] }); commands.push(['save']); };
  methods.restore = () => { assert.ok(stack.length, 'canvas restore has a matching save'); state = stack.pop(); commands.push(['restore']); };
  const transform = (a, b, c, d, e, f) => {
    const [A, B, C, D, X, Y] = state.matrix;
    state.matrix = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + X, B * e + D * f + Y];
  };
  methods.translate = (x, y) => { transform(1, 0, 0, 1, x, y); commands.push(['translate', x, y]); };
  methods.scale = (x, y) => { transform(x, 0, 0, y, 0, 0); commands.push(['scale', x, y]); };
  methods.rotate = a => { transform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0); commands.push(['rotate', a]); };
  methods.transform = (...args) => { transform(...args); commands.push(['transform', ...args]); };
  methods.fillText = (text, x, y) => {
    texts.push({ text: String(text), x, y, alpha: state.globalAlpha, font: state.font, matrix: [...state.matrix] });
    commands.push(['fillText', text, x, y]);
  };
  methods.measureText = text => ({ width: String(text).length * 8 });
  for (const name of ['createRadialGradient', 'createLinearGradient']) {
    methods[name] = (...args) => {
      const id = gradientId++;
      commands.push([name, id, ...args]);
      return { gradientId: id, addColorStop: (...stop) => commands.push(['addColorStop', id, ...stop]) };
    };
  }
  const ctx = new Proxy({}, {
    has: (_, key) => key in state || key in methods,
    get: (_, key) => {
      if (key in methods) return methods[key];
      if (key in state) return state[key];
      throw Error(`Canvas method or property is not implemented: ${String(key)}`);
    },
    set: (_, key, value) => {
      state[key] = value;
      commands.push(['set', key, value && typeof value === 'object' ? { gradientId: value.gradientId } : value]);
      return true;
    },
  });
  return { ctx, commands, texts, stack };
}

function render(p, frame, width = W, height = H) {
  const recording = recordingCanvas();
  const view = E.drawMap(recording.ctx, width, height, p, frame, geo);
  assert.equal(recording.stack.length, 0, 'frame rendering balances canvas state');
  return { ...recording, view };
}
const names = result => result.texts.map(t => t.text).sort();
const text = (result, value) => {
  const found = result.texts.filter(t => t.text === value);
  assert.equal(found.length, 1, `renders one ${value} label`);
  return found[0];
};
const upright = label => assert.deepEqual(label.matrix.slice(0, 4), [1, 0, 0, 1], 'text remains upright in screen space');

const canvasPoint = label => {
  const [a, b, c, d, e, f] = label.matrix;
  return { x: a * label.x + c * label.y + e, y: b * label.x + d * label.y + f };
};
const attached = label => {
  assert.notDeepEqual(label.matrix.slice(0, 4), [1, 0, 0, 1], 'attached text rotates and tilts with the map plane');
  assert.ok(label.matrix.every(Number.isFinite), 'map label transform stays finite');
};

for(const type of ['pin','label'])for(const placement of ['screen','map'])for(const icon of type==='pin'?[true,false]:[false]){
  const p=project(),a=E.makeAction(type,0,{dur:180,animDur:60,place:place('Anchor',-8,2),label:'Connected',text:'Connected',showIcon:icon,showLabel:true,labelPlacement:'map',offsetX:0,offsetY:0,labelStyle:{...E.DEFAULT_LABEL_STYLE,placement}});
  Object.assign(p.camera.init,{bearing:32,pitch:48});p.actions=[a];
  const before=render(p,80),labelBefore=text(before,'Connected'),baseCommands=before.commands.length;
  const fixed=structuredClone(a.place);
  a.offsetX=160;a.offsetY=75;
  const after=render(p,80),labelAfter=text(after,'Connected'),l=after.view.labels.find(l=>l.item?.id===a.id);
  assert.deepEqual(a.place,fixed,'text offsets keep the geographic anchor fixed');
  assert.ok(l.connector,'displaced geographic text requests its connector');
  assert.ok(after.commands.length>baseCommands,'connector adds drawing commands');
  assert.ok(after.commands.some(([op,...args])=>op==='arc'&&args[2]===3*after.view.unit),'connector marks its fixed anchor');
  if(placement==='screen'){
    near(labelAfter.x-labelBefore.x,160*after.view.unit,'screen text follows the horizontal offset');
    near(labelAfter.y-labelBefore.y,75*after.view.unit,'screen text follows the vertical offset');
  }else{
    near(labelAfter.x-labelBefore.x,160*after.view.unit,'map text follows the local horizontal offset');
    near(labelAfter.y-labelBefore.y,75*after.view.unit,'map text follows the local vertical offset');
  }
  const {matrix:m,x,y}=l.layout,q=canvasPoint(labelAfter);
  near(q.x,m[0]*x+m[2]*(y+Number(labelAfter.font.match(/ (\d+)px /)[1])*.05)+m[4],'hit geometry matches rendered text X');
  near(q.y,m[1]*x+m[3]*(y+Number(labelAfter.font.match(/ (\d+)px /)[1])*.05)+m[5],'hit geometry matches rendered text Y');
  const restored=JSON.parse(JSON.stringify(p));E.validateMapProject(restored);
  assert.deepEqual(render(restored,80).texts,after.texts,'offsets survive saving and loading');
  a.place=place('Moved anchor',-3,5);
  const moved=render(p,80).view.labels.find(l=>l.item?.id===a.id);
  assert.notDeepEqual(moved.ground,l.ground,'changing the anchor moves the connected label');
  assert.equal(a.offsetX,160);assert.equal(a.offsetY,75);
}
// The yellow tag's actual triangle must end at the map point in every direction.
for(const placement of ['screen','map'])for(const [offsetX,offsetY] of [[0,-140],[180,-100],[-180,-100],[180,100],[-180,100],[250,0],[-250,0],[0,140]]){
  const p=project(),a=E.makeAction('pin',0,{dur:180,animDur:60,place:place('Anchor',-8,2),label:'Map position',showIcon:false,showLabel:true,labelPlacement:'map',offsetX,offsetY,labelStyle:{...E.DEFAULT_LABEL_STYLE,...E.LABEL_PRESETS.tag.style,placement}});
  Object.assign(p.camera.init,{bearing:32,pitch:48});p.actions=[a];
  for(const location of [a.place,place('Moved point',-3,5)]){
    a.place=location;
    const result=render(p,80),l=result.view.labels.find(l=>l.item?.id===a.id),m=l.layout.matrix;
    const q=E.project(result.view,l.ground.X,l.ground.Y);
    const triangles=result.commands.filter((c,i,all)=>c[0]==='moveTo'&&all[i+1]?.[0]==='lineTo'&&all[i+2]?.[0]==='lineTo'&&all[i+3]?.[0]==='closePath');
    assert.ok(triangles.length,'tag draws a pointed tail');
    const index=result.commands.indexOf(triangles.at(-1)),[,tx,ty]=result.commands[index+1];
    near(m[0]*tx+m[2]*ty+m[4],q.x,'yellow pointer tip matches the map point X');
    near(m[1]*tx+m[3]*ty+m[5],q.y,'yellow pointer tip matches the map point Y');
    assert.equal(a.offsetX,offsetX);assert.equal(a.offsetY,offsetY);
  }
}
for(const preset of ['note','infoCard','darkCard','caption','quote','callout','stat']){
  const p=project(),style={...E.DEFAULT_LABEL_STYLE,...E.LABEL_PRESETS[preset].style};
  p.actions=[E.makeAction('pin',0,{dur:180,animDur:18,place:place('Context',0),showIcon:false,showLabel:true,labelPlacement:'map',label:'A detail about this place\nThis longer explanation gives the viewer enough context to understand why the location matters.',offsetX:0,offsetY:0,labelStyle:style})];
  const result=render(p,80),l=result.view.labels.find(l=>l.item?.id===p.actions[0].id);
  assert.ok(result.texts.length>2,preset+': explanations wrap across several lines');
  assert.ok(result.texts.every(t=>!t.text.includes('\n')),preset+': line breaks render as separate lines');
  assert.ok(l.layout.height>style.size*result.view.unit*1.9,preset+': the card grows to fit the explanation');
  const restored=JSON.parse(JSON.stringify(p));E.validateMapProject(restored);assert.deepEqual(render(restored,80).texts,result.texts,preset+': multiline content persists');
}
for(const preset of ['highlightMarker','underline','bracket','warning','alert','chapter','placard','outlined']){
  const p=project(),style={...E.DEFAULT_LABEL_STYLE,...E.LABEL_PRESETS[preset].style};
  p.actions=[E.makeAction('pin',0,{dur:180,animDur:18,place:place('Focus',0),showIcon:false,showLabel:true,labelPlacement:'map',label:'Key detail',offsetY:-80,labelStyle:style})];
  E.validateMapProject(p);const result=render(p,80);assert.ok(result.texts.length,'renders '+preset);
  if(['highlightMarker','underline','bracket'].includes(preset))assert.ok(result.commands.some(([op,key,value])=>op==='set'&&(key==='fillStyle'||key==='strokeStyle')&&value===style.bg),preset+': its accent is drawn');
}
{
  const p=project(),a=E.makeAction('pin',10,{dur:150,animDur:60,place:place('Counter',0),showIcon:false,showLabel:true,labelPlacement:'map',label:'',textAnimation:'counter',counterFrom:0,counterTo:10000,counterDecimals:1,counterPrefix:'$',counterSuffix:' km',easing:'linear',labelStyle:{...E.DEFAULT_LABEL_STYLE,...E.LABEL_PRESETS.counter.style}});
  p.actions=[a];
  const start=render(p,10),middle=render(p,40),end=render(p,70);
  text(start,'$0.0 km');text(middle,'$5,000.0 km');text(end,'$10,000.0 km');
  near(start.view.labels[0].layout.width,end.view.labels[0].layout.width,'counter cards reserve enough width for their final value');
  assert.deepEqual(render(p,40).commands,middle.commands,'export and scrubbing render the same counter frame');
  assert.deepEqual(render(p,9).texts,[]);assert.deepEqual(render(p,160).texts,[]);
  a.textAnimation='typewriter';a.label='Hello world';
  const typed=render(p,40),finished=render(p,70);
  text(typed,'Hello');text(finished,'Hello world');
  near(text(typed,'Hello').x,text(finished,'Hello world').x,'typewriter text keeps its left edge fixed');
  near(typed.view.labels[0].layout.width,finished.view.labels[0].layout.width,'typewriter card stays the same size');
  a.textAnimation='slide';const sliding=render(p,40),held=render(p,70);
  near(sliding.view.labels[0].ground.X,held.view.labels[0].ground.X,'slide animation keeps its map anchor fixed');
  assert.ok(sliding.view.labels[0].y>held.view.labels[0].y,'text slides toward its resting position');
  const saved=JSON.parse(JSON.stringify(p));E.validateMapProject(saved);assert.deepEqual(render(saved,40).commands,sliding.commands,'text animation survives saving and loading');
}
console.log('Text offsets, anchors, multiline styles, counter rendering, typewriter layout, animation determinism and persistence passed');
