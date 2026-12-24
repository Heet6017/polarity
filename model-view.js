// "Model": look inside, take apart, cut, measure, open, and read about every part.
import * as THREE from 'three';
import { h, slider, toggle } from './stage.js';

const SECTIONS = [['Frame, legs and fixed parts', /^frame$/], ['Beam that moves front to back', /^gantry$/], ['Carriage that moves left to right', /^(carriage|lift|link|crank)$/], ['Top, hinges and stays', /^(top|stay)/], ['Bottom cover and turn buttons', /^(cover|button)/], ['Seven coasters', /^(water|tea|medicine|spectacles|bowl|book|spare)$/]];
const VIEWS = { '3D': [-35, 24], Front: [0, 0], Back: [180, 0], Left: [-90, 0], Right: [90, 0], Top: [0, 89.9], Below: [0, -89.9] };
const LIFT = { top: 620, cover: -190, coaster: 780, gantry: 330, carriage: 330 }, SPREAD = { frame: .5, gantry: .3, carriage: .3, cover: .3, top: .1, coaster: .1 };

export function modelView({ stage, table, panel, tools, say }) {
  let room = false, explode = 0, cut = null, chosen = null, only = null, sizes = false, measure = false, picks = [], down = null, card, list, state = {}; const hidden = new Set(), plane = new THREE.Plane();
  const extra = new THREE.Group(); stage.scene.add(extra);
  const lineMat = new THREE.LineBasicMaterial({ color: '#ffd400', depthTest: false }), stroke = pts => { const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(...p))), lineMat); l.renderOrder = 9; extra.add(l); return l; };
  const wipe = () => { extra.children.slice().forEach(o => { extra.remove(o); o.geometry.dispose(); }); };
  const kind = b => b.group.startsWith('stay') || b.group === 'top' ? 'top' : /^(cover|button)/.test(b.group) ? 'cover' : SECTIONS[5][1].test(b.group) ? 'coaster' : b.group === 'gantry' ? 'gantry' : /^(carriage|lift|link|crank)$/.test(b.group) ? 'carriage' : 'frame';

  function apply() {
    for (const b of table.bodies) { b.off.set(0, 0, 0); b.shown = !hidden.has(b.i) && (!only || only.has(b.i)); }
    table.update();
    if (explode) { const c = new THREE.Vector3(), o = new THREE.Vector3(0, 0, 400); for (const b of table.bodies) { c.copy(table.shapes[b.shape].boundingSphere.center).applyMatrix4(b.now).sub(o); const k = kind(b), s = SPREAD[k]; b.off.set(c.x * s, c.y * s * 1.15, c.z * (k === 'top' ? .25 : s) + (LIFT[k] || 0)).multiplyScalar(explode); } table.update(); }
    stage.draw();
  }
  const same = b => table.bodies.filter(q => q.name === b.name && kind(q) === kind(b));
  function choose(b) {
    if (chosen) chosen.all.forEach(q => table.tint(q, null)); chosen = b ? { b, all: same(b) } : null; if (b) chosen.all.forEach(q => table.tint(q, '#ffd400')); stage.draw(); if (!card) return; if (!b) { card.replaceChildren(h('p', { className: 'soft small' }, 'Click any part in the picture or in the list to read about it.')); return; }
    const n = chosen.all.length, s = table.shapes[b.shape].boundingBox.getSize(new THREE.Vector3()), made = b.file.made === 'bought' ? 'Bought ready-made' : b.file.made ? b.file.made.split(' then ').join(', ').replace(/^./, c => c.toUpperCase()) : '';
    const isOnly = only && only.has(b.i), off = hidden.has(b.i);
    card.replaceChildren(h('h3', {}, b.name), h('dl', {}, ...[['How many', n], ['Material', b.material], ['Weight, each', b.grams >= 1000 ? (b.grams / 1000).toFixed(2) + ' kg' : b.grams >= 10 ? b.grams.toFixed(0) + ' g' : b.grams.toFixed(1) + ' g'], ['Size', [s.x, s.y, s.z].map(v => v >= 10 ? v.toFixed(0) : v.toFixed(1)).join(' × ') + ' mm'], ['Made by', made]].filter(r => r[1]).flatMap(([a, c]) => [h('dt', {}, a), h('dd', {}, String(c))])),
      h('div', { className: 'row' }, h('button', { type: 'button', onclick: () => { only = isOnly ? null : new Set(chosen.all.map(q => q.i)); apply(); paint(); choose(b); if (!isOnly) stage.fit(table.bounds(chosen.all), -35, 24, 1.7); else view('3D'); } }, isOnly ? 'Show everything' : 'Show only this'), h('button', { type: 'button', onclick: () => { hide(chosen.all, !off); choose(b); } }, off ? 'Show' : 'Hide'), h('button', { type: 'button', onclick: () => stage.fit(table.bounds(chosen.all), -35, 24, 1.9) }, 'Zoom in')));
  }
  function hide(bs, yes) { bs.forEach(b => yes ? hidden.add(b.i) : hidden.delete(b.i)); apply(); paint(); }
  function paint() {
    if (!list) return; const rows = [];
    for (const [title, test] of SECTIONS) {
      const all = table.bodies.filter(b => test.test(b.group)), names = [...new Set(all.map(b => b.name))].sort((a, b) => a.localeCompare(b)), eye = (bs, n) => { const off = bs.every(b => hidden.has(b.i)); return h('button', { type: 'button', className: 'eye', 'aria-label': (off ? 'Show ' : 'Hide ') + n, onclick: () => hide(bs, !off) }, off ? 'Show' : 'Hide'); };
      rows.push(h('li', { className: 'group' }, h('span', {}, title), eye(all, title)));
      for (const n of names) { const bs = all.filter(b => b.name === n), off = bs.every(b => hidden.has(b.i)); rows.push(h('li', { className: off ? 'off' : '' }, h('button', { type: 'button', onclick: () => choose(bs[0]) }, n), h('span', { className: 'soft small' }, bs.length > 1 ? '× ' + bs.length : ''), eye(bs, n))); }
    }
    const top = panel.scrollTop; list.replaceChildren(...rows); panel.scrollTop = top;
  }
  function view(n) { stage.fit(only && chosen ? table.bounds(chosen.all) : new THREE.Box3(new THREE.Vector3(-445, -318, -330 * explode), new THREE.Vector3(445, 318, 640 + table.pose.top * 6 + explode * 900)), ...VIEWS[n], 1.25 + explode * .12); }

  function drawSizes() {
    wipe(); stage.clearTags(); if (picks.length) drawMeasure(); if (!sizes) return; const x = 444.5, y = 317.5, e = 60, p = [];
    const dim = (a, b, off, t, k) => { const A = a.map((v, i) => v + off[i]), B = b.map((v, i) => v + off[i]); p.push(a, A.map((v, i) => v + off[i] * .15), b, B.map((v, i) => v + off[i] * .15), A, B); stage.tag(k, t, ...A.map((v, i) => (v + B[i]) / 2)); };
    dim([-x, -y, 0], [x, -y, 0], [0, -e * 1.6, 0], '889 mm', 'w'); dim([x, -y, 0], [x, y, 0], [e * 1.6, 0, 0], '635 mm', 'd'); dim([-x, -y, 0], [-x, -y, 550], [-e * 2.4, 0, 0], '550 mm', 'h'); dim([-x, -y, 250], [-x, -y, 550], [-e, 0, 0], 'Frame 300 mm', 'f');
    dim([-434.5, y, 550], [434.5, y, 550], [0, 0, 120], 'Top panel 869 mm', 'tw'); dim([x, -307.5, 550], [x, 307.5, 550], [0, 0, 120], 'Top panel 615 mm', 'td'); stroke(p);
  }
  function drawMeasure() { for (const q of picks) { const s = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffd400', depthTest: false })); s.renderOrder = 10; s.position.copy(q); extra.add(s); } if (picks.length === 2) { const [a, b] = picks, d = b.clone().sub(a); stroke([a.toArray(), b.toArray()]); const m = a.clone().add(b).multiplyScalar(.5); stage.tag('m', `${d.length().toFixed(1)} mm`, m.x, m.y, m.z); say(`Left to right ${Math.abs(d.x).toFixed(1)}, front to back ${Math.abs(d.y).toFixed(1)}, height ${Math.abs(d.z).toFixed(1)} mm`); } else say(measure ? 'Click the second point' : ''); }
  // snap to the nearest corner of the triangle under the pointer
  function snap(hit, e) { const m = hit.body.mesh; if (!m || !hit.face) return hit.point.clone(); const p = m.geometry.attributes.position, r = stage.renderer.domElement.getBoundingClientRect(), v = new THREE.Vector3(), s = new THREE.Vector3(); let best = 14, q = hit.point.clone(); for (const i of [hit.face.a, hit.face.b, hit.face.c]) { v.fromBufferAttribute(p, i).applyMatrix4(hit.body.now); s.copy(v).project(stage.camera); const d = Math.hypot((s.x + 1) / 2 * r.width + r.left - e.clientX, (1 - s.y) / 2 * r.height + r.top - e.clientY); if (d < best) { best = d; q = v.clone(); } } return q; }

  function setCut(axis, at) { cut = axis ? { axis, at } : null; if (!cut) { table.setCut(null); stage.draw(); return; } const n = { x: [-1, 0, 0], y: [0, 1, 0], z: [0, 0, -1] }[axis]; plane.normal.set(...n); plane.constant = axis === 'y' ? -at : at; table.setCut(plane); stage.draw(); }
  const RANGE = { x: [-450, 450, 100, 'Cut from the right'], y: [-325, 325, -60, 'Cut from the front'], z: [0, 580, 470, 'Cut from above'] };
  function look() { stage.setLook(room ? 'room' : 'dark'); const l = table.outlines(); l.visible = !room; for (const m of Object.values(table.mats)) { m.polygonOffset = !room; m.polygonOffsetFactor = m.polygonOffsetUnits = 1; } }

  function open() {
    only = null; explode = 0; picks = []; measure = sizes = false; hidden.clear(); Object.assign(table.pose, { gy: -20, cx: 0, crank: 140, top: 0, cover: 0, buttons: 0, onLid: true }); look();
    const cutBox = h('div', { className: 'stack' }), cutters = ['x', 'y', 'z'].map(a => { const b = toggle({ x: 'Side', y: 'Front', z: 'Top' }[a], false, on => { cutters.forEach(c => c !== b && c.put(false)); if (!on) { cutBox.replaceChildren(); setCut(null); return; } const [lo, hi, v, name] = RANGE[a]; cutBox.replaceChildren(slider(name, lo, hi, 1, v, q => q + ' mm', q => setCut(a, q))); setCut(a, v); }); return b; });
    const P = table.pose, move = (k, v) => { P[k] = v; apply(); };
    card = h('div', { className: 'stack' }); list = h('ul', { id: 'parts' });
    const see = toggle('See-through top', false, on => { table.setTop(on ? .18 : 1); stage.draw(); });
    tools.replaceChildren(...Object.keys(VIEWS).map(n => h('button', { type: 'button', onclick: () => view(n) }, n)), see, toggle('Sizes', false, on => { sizes = on; drawSizes(); }), toggle('Measure', false, on => { measure = on; picks = []; drawSizes(); say(on ? 'Click two points' : ''); choose(null); }), toggle('In the room', room, on => { room = on; look(); view('3D'); }));
    panel.replaceChildren(h('section', {}, h('h2', {}, 'Tea table, 889 × 635 × 550 mm'), h('p', { className: 'soft' }, `The exact 3D design: ${table.bodies.length} parts, ${(table.bodies.reduce((s, b) => s + b.grams, 0) / 1000).toFixed(1)} kg.`)), h('section', {}, card),
      h('section', {}, h('h3', {}, 'Open and move'), slider('Open the top', 0, 75, 1, 0, v => v + '°', v => move('top', v)), slider('Open the bottom', 0, 20, 1, 0, v => v + '°', v => { P.buttons = Math.min(90, v * 60); move('cover', v); }), slider('Carriage, left to right', -340, 340, 1, 0, v => v + ' mm', v => move('cx', v)), slider('Beam, front to back', -230, 218, 1, -20, v => v + ' mm', v => move('gy', v)), slider('Lifting magnets', 0, 41, 1, 0, v => v + ' mm up', v => { let lo = 0, hi = 140; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; table.drop(m).d > 41 - v ? hi = m : lo = m; } move('crank', lo); })),
      h('section', {}, h('h3', {}, 'Take apart'), slider('Pull the parts apart', 0, 100, 1, 0, v => v + ' %', v => { explode = v / 100; apply(); view('3D'); })),
      h('section', {}, h('h3', {}, 'Cut open'), h('div', { className: 'row' }, cutters), cutBox),
      h('section', {}, h('div', { className: 'row', style: 'justify-content:space-between;align-items:center' }, h('h3', {}, 'Parts'), h('button', { type: 'button', onclick: () => { hidden.clear(); only = null; choose(null); apply(); paint(); } }, 'Show all')), list));
    apply(); paint(); choose(null); stage.fit(new THREE.Box3(new THREE.Vector3(-445, -318, 0), new THREE.Vector3(445, 318, 600)), ...VIEWS['3D'], 1.25);
  }
  function close() { choose(null); card = list = null; wipe(); setCut(null); hidden.clear(); only = null; explode = 0; Object.assign(table.pose, { gy: -20, cx: 0, crank: 140, top: 0, cover: 0, buttons: 0 }); apply(); table.setTop(1); table.outlines().visible = false; for (const m of Object.values(table.mats)) m.polygonOffset = false; }
  return { id: 'model', name: 'Model', open, close, down: e => { down = e.button > 0 ? null : [e.clientX, e.clientY]; }, up: e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || e.type === 'pointercancel') { down = null; return; } down = null; const hit = table.pick(stage.rayAt(e)); if (measure) { if (!hit) return; if (picks.length > 1) picks = []; picks.push(snap(hit, e)); drawSizes(); return; } choose(hit && hit.body); } };
}
