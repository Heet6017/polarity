// "Build it": what to buy, cut and make, then every assembly step as a moving picture.
import * as THREE from 'three';
import { build } from './data/build.js';
import { h, toggle, calm } from './stage.js';

const std = (c, m = 0, r = .5) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r }), RED = '#c23b30', STEEL = '#b9bec4', GRIP = '#22262a';
// Simple tools. The tip is at the origin and the tool points along +z, away from the work.
function tool(kind) {
  const g = new THREE.Group(), cyl = (d, l, z, c, x = 0, d2 = d) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(d2 / 2, d / 2, l, 24), std(c, c === STEEL ? .9 : 0)); m.rotation.x = Math.PI / 2; m.position.set(x, 0, z + l / 2); g.add(m); }, box = (x, y, z, w, d, l, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, d, l), std(c, c === STEEL ? .9 : 0)); m.position.set(x, y, z); g.add(m); };
  if (kind === 'screwdriver') { cyl(5, 75, 0, STEEL); cyl(20, 70, 75, RED, 0, 24); } else if (kind === 'cordless') { cyl(6, 34, 0, STEEL); cyl(26, 24, 34, GRIP); box(0, 0, 105, 46, 44, 96, RED); box(48, 0, 122, 74, 30, 32, GRIP); box(92, 0, 118, 30, 46, 66, GRIP); }
  else if (kind === 'hex_key') { cyl(3, 55, 0, STEEL); box(14, 0, 55, 31, 3, 3, STEEL); } else if (kind === 'wrench') { cyl(18, 4, 3, STEEL); box(48, 0, 5, 80, 9, 4, STEEL); cyl(20, 4, 3, STEEL, 92); }
  else if (kind === 'hammer' || kind === 'mallet') { const c = kind === 'hammer' ? STEEL : '#8a5a32', d = kind === 'hammer' ? 24 : 52; cyl(d, kind === 'hammer' ? 80 : 100, 0, c); box(110, 0, 45, 190, 22, 16, '#a8743f'); }
  else if (kind === 'solder') { cyl(1.5, 26, 0, STEEL, 0, 5); cyl(10, 20, 26, STEEL); cyl(18, 95, 46, '#2566a8'); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}

export function buildView({ stage, table, panel, tools, say }) {
  const S = build.steps, group = new THREE.Group(); stage.scene.add(group); group.visible = false; const kit = {}; let k = 0, t = 0, playing = false, chain = false, line = [], wires = [], tag = null, ui = {}, zoom = true, spots = null, place = 0;
  // the model stays turned over until a step turns it back
  const over = S.reduce((l, s, i) => { l.push(s.up ? s.up === '-z' : i ? l[i - 1] : false); return l; }, []); const wired = S.map((s, i) => S.slice(0, i + 1).flatMap(q => q.wires || []));
  function drop(o) { group.remove(o); o.traverse(q => { if (q.isMesh) { q.geometry.dispose(); q.material.dispose(); } }); }
  function spot(b, x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(table.bodies[b].rest0); }

  function load(i, still) {
    k = i; const s = S[i]; t = 0; line = []; Object.assign(table.pose, { gy: -20, cx: 0, crank: 140, top: 0, cover: 0, buttons: 0, onLid: true }); wires.forEach(w => drop(w.mesh)); wires = [];
    const see = new Set(s.see); for (const b of table.bodies) { b.off.set(0, 0, 0); b.spin = 0; b.shown = see.has(b.i); if (b.tint) table.tint(b, null); } table.update(); for (const b of table.bodies) b.rest0 = b.now.clone();
    const one = s.moves.length > 14 ? .55 : s.moves.length > 6 ? .8 : 1.15; let at = .35;
    for (const m of s.moves) { const bs = m.add.map(q => table.bodies[q]), box = table.bounds(bs), size = box.getSize(new THREE.Vector3()).length(), n = new THREE.Vector3(...m.from).normalize(); line.push({ m, bs, at, for: m.by ? one * 1.25 : one * 1.1, n, far: Math.min(420, 70 + size * .55), tip: box.getCenter(new THREE.Vector3()), size: box.getSize(new THREE.Vector3()) }); at += m.by ? one * 1.3 : one * 1.15; }
    const list = i < 43 ? [] : wired[i], fresh = (s.wires || []).length; list.forEach((w, j) => { const now = j >= list.length - fresh, start = now ? at + (j - list.length + fresh) * .45 : -9; if (!w.from.concat(w.to).every(q => see.has(q[0]))) return; run(w).forEach(([curve, c]) => { const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 110, w.d / 2 + .25, 7), std({ red: '#d43a30', black: '#26292c', blue: '#2f6fd0', green: '#3a9a56', yellow: '#e4bd2b', white: '#e9ebec', orange: '#e58a3c' }[c] || c, 0, .55)); group.add(mesh); wires.push({ mesh, at: start, n: mesh.geometry.index.count }); }); }); if (fresh) at += fresh * .45 + .8;
    line.end = at + (['Learn to open and shut it', 'Test the machine slowly'].includes(s.title) ? 6 : .4); const focus = [...(s.show || []), ...(s.mark || []), ...(s.solder || [])]; focus.forEach(q => table.tint(table.bodies[q], '#ffd400', true));
    // a group that is put together in this step waits beside its place, then moves in as one piece
    line.forEach((p, i) => { const before = new Set(line.slice(0, i).flatMap(q => q.bs)); p.late = p.bs.some(b => before.has(b)); });
    group.rotation.x = table.root.rotation.x = over[i] ? Math.PI : 0; group.position.z = table.root.position.z = over[i] ? 700 : 0; group.updateMatrixWorld(); table.root.updateMatrixWorld();
    groups(s); if (zoom) spots ? go(0) : aim(s, focus); paint(); if (still) { t = line.end; playing = false; } else playing = true; tick(0);
  }
  // cables lie in the corner between the boards and the bottom cover, not across the machine
  const EDGE = [[-412, -288], [412, -288], [412, 288], [-412, 288]], LEN = [824, 576, 824, 576];
  function around(a, b, o) {
    const inside = p => Math.abs(p.x) < 385 && Math.abs(p.y) < 235, near = a.distanceTo(b); if (inside(a) || inside(b) || near < 130) return [a.clone().lerp(b, .5).add(new THREE.Vector3(o, 0, -Math.min(60, near * .14)))];
    const along = p => { const d = [Math.abs(p.y + 288), Math.abs(p.x - 412), Math.abs(p.y - 288), Math.abs(p.x + 412)], i = d.indexOf(Math.min(...d)), q = [p.x + 412, p.y + 288, 412 - p.x, 288 - p.y][i]; return LEN.slice(0, i).reduce((s, l) => s + l, 0) + THREE.MathUtils.clamp(q, 0, LEN[i]); };
    const T = 2800, z = 256 + Math.abs(o), at = s => { s = (s + T) % T; let i = 0; while (s > LEN[i]) s -= LEN[i++]; const [x, y] = EDGE[i], u = s; return new THREE.Vector3(...[[x + u, y], [x, y + u], [x - u, y], [x, y - u]][i], z); };
    const s0 = along(a), s1 = along(b); let d = (s1 - s0 + T) % T; if (d > T / 2) d -= T; const n = Math.max(2, Math.round(Math.abs(d) / 60)); return Array.from({ length: n + 1 }, (_, i) => at(s0 + d * i / n));
  }
  function run(w) {       // a wire bundle: one soft curve per colour
    const out = [], A = w.from.map(q => spot(...q)), B = w.to.map(q => spot(...q));
    w.color.forEach((c, j) => { const a = A[Math.min(j, A.length - 1)], b = B[Math.min(Math.floor(j * B.length / w.color.length), B.length - 1)], o = (j - (w.color.length - 1) / 2) * (w.d + .5), v = w.via.map(p => new THREE.Vector3(p[0] + o, p[1], p[2] + o * .3)), p = [a.clone().add(new THREE.Vector3(o * .6, 0, 0)), ...v, b.clone().add(new THREE.Vector3(o * .3, 0, 0))]; if (!v.length) p.splice(1, 0, ...around(a, b, o)); out.push([new THREE.CatmullRomCurve3(p, false, 'centripetal'), c]); }); return out;
  }
  // the side from which most of the work can be seen: rays from each place of work towards the camera
  const caster = new THREE.Raycaster();
  function sight(ps, az, el) {
    const own = new Set(line.flatMap(p => p.bs)), at = ps.map(p => p.tip.clone().addScaledVector(p.n, Math.abs(p.size.x * p.n.x) / 2 + Math.abs(p.size.y * p.n.y) / 2 + Math.abs(p.size.z * p.n.z) / 2 + 6).applyMatrix4(table.root.matrixWorld)).slice(0, 8), n = new THREE.Vector3(); let best = [az, el], top = -9;
    for (const e of [el, 50, 66]) for (const a of [az, -az, 0, 145, -145]) { if (e < el) continue; const A = a * Math.PI / 180, E = e * Math.PI / 180; n.set(Math.sin(A) * Math.cos(E), -Math.cos(A) * Math.cos(E), Math.sin(E)); let seen = 0; for (const p of at) { caster.set(p, n); if (!table.pick(caster, own)) seen++; } const score = seen / at.length - Math.abs(a - az) / 2000 - (e - el) / 900; if (score > top + 1e-6) { top = score; best = [a, e]; } if (top === 1) return best; }
    return best;
  }
  function aim(s, focus) {
    const ids = s.moves.length ? s.moves.flatMap(m => m.add) : focus.length ? focus : (s.wires || []).flatMap(w => [...w.from, ...w.to].map(q => q[0])), list = (ids.length ? ids : s.see).map(q => table.bodies[q]), box = table.bounds(list), all = table.bounds(s.see.map(q => table.bodies[q])), A = all.getSize(new THREE.Vector3()).length(), B = box.getSize(new THREE.Vector3()).length();
    if (B < A * .28) box.expandByScalar((A * .28 - B) / 3.4); if (over[k]) box.applyMatrix4(table.root.matrixWorld); let az = -35, el = 28; const inside = box.getCenter(new THREE.Vector3()); if (!over[k] && s.see.length > 300) { el = 48; az = inside.y > 60 ? -14 : -30; } if (over[k]) el = 34; if (line.length) [az, el] = sight(line, az, el); stage.fit(box, az, el, B > A * .6 ? 1.85 : 1.55);
  }
  // work at places far apart: the camera visits one place after the other
  function groups(s) {
    spots = null; if (over[k] || line.length < 2) return; const all = table.bounds(s.see.map(q => table.bodies[q])).getSize(new THREE.Vector3()).length(), list = []; let change = 0, was = -1;
    for (const p of line) { let g = list.findIndex(c => c.distanceTo(p.tip) < 190); if (g < 0) { g = list.length; list.push(p.tip.clone()); } p.place = g; if (g !== was) change++; was = g; }
    if (list.length < 2 || change > 7) return; spots = list.map((c, g) => { const b = table.bounds(line.filter(p => p.place === g).flatMap(p => p.bs)), l = b.getSize(new THREE.Vector3()).length(); return b.expandByScalar(Math.max(0, (all * .3 - l) / 3.4)); }); if (spots.some(b => b.getSize(new THREE.Vector3()).length() > all * .6)) spots = null; else spots.forEach((b, g) => { const c = b.getCenter(new THREE.Vector3()), deep = s.see.length > 200; b.from = sight(line.filter(p => p.place === g), c.x > 150 && !deep ? 35 : -35, deep ? 50 : 30); });
  }
  function go(g) { place = g; stage.fit(spots[g], ...spots[g].from, 1.5); }
  const show = kind => { for (const [n, g] of Object.entries(kit)) if (n !== kind) g.visible = false; if (!kind) return null; const g = kit[kind] ||= tool(kind); if (!g.parent) group.add(g); g.visible = true; return g; }, up = new THREE.Vector3(0, 0, 1);
  function tick(dt) {
    if (!line.length && !wires.length && !playing) return false; const s = S[k]; if (playing) t = Math.min(line.end, t + dt * (calm ? 3 : 1)); let hand = null;
    if (spots && zoom && playing) { const p = line.findLast(p => t >= p.at - .25); if (p && p.place !== place) go(p.place); }
    for (const p of line) for (const b of p.bs) { b.off.set(0, 0, 0); b.spin = 0; b.shown = false; } const first = new Set();
    for (const p of line) {
      const u = THREE.MathUtils.clamp((t - p.at) / p.for, 0, 1), fly = p.m.by ? Math.min(1, u / .5) : u, e = 1 - (1 - fly) ** 3, work = p.m.by ? THREE.MathUtils.clamp((u - .5) / .5, 0, 1) : 1, gap = p.m.by === 'screw' ? 14 : p.m.by === 'press' ? 9 : 0, d = (1 - e) * p.far + (1 - work) * gap, turn = p.m.by === 'screw' ? -(1 - work) * 9 : 0;
      for (const b of p.bs) { if (!first.has(b)) { first.add(b); b.shown = t >= p.at || p.late; } b.off.addScaledVector(p.n, d); if (p.m.slide) b.off.addScaledVector(new THREE.Vector3(...p.m.slide), 1 - work); if (turn && u > 0) { b.spin = turn; b.spinAxis = p.n; } }
      if (u > .42 && u < 1 && p.m.with && p.m.with !== 'hand') hand = { p, work };
    }
    const g = show(hand ? hand.p.m.with : s.solder && playing ? 'solder' : null);
    if (hand) { const { p, work } = hand, reach = Math.abs(p.size.dot(p.n.clone().set(Math.abs(p.n.x), Math.abs(p.n.y), Math.abs(p.n.z)))) / 2, tap = /hammer|mallet/.test(p.m.with) ? Math.abs(Math.sin(work * 9)) * 40 * (1 - work) : 0, i = Math.min(p.bs.length - 1, Math.floor(work * p.bs.length)), c = table.bounds(p.m.by ? [p.bs[i]] : p.bs).getCenter(new THREE.Vector3()); g.position.copy(c).addScaledVector(p.n, reach + tap); g.quaternion.setFromUnitVectors(up, p.n); if (/screwdriver|hex_key|wrench|cordless/.test(p.m.with) && p.m.with !== 'cordless') g.rotateZ(-work * 9); }
    else if (g) { const list = s.solder, i = Math.floor(t * 1.6) % list.length; g.position.copy(table.bounds([table.bodies[list[i]]]).getCenter(new THREE.Vector3())); g.position.z += 4 + Math.abs(Math.sin(t * 5)) * 5; g.rotation.set(-.6, .3, 0); if (t >= line.end) g.visible = false; }
    if (s.title === 'Learn to open and shut it') table.pose.top = 75 * Math.sin(Math.PI * THREE.MathUtils.clamp((t - .4) / 6, 0, 1)); if (s.title === 'Test the machine slowly') { const q = THREE.MathUtils.clamp((t - .4) / 6, 0, 1) * 2 * Math.PI; table.pose.cx = 260 * Math.sin(q); table.pose.gy = -20 + 170 * Math.sin(2 * q); }
    table.update(); for (const w of wires) { const u = THREE.MathUtils.clamp((t - w.at) / .8, 0, 1); w.mesh.geometry.setDrawRange(0, Math.floor(w.n / 6 * u) * 6); }
    if (t >= line.end && playing) { playing = false; paint(); if (spots && zoom && !chain) aim(s, []); if (chain && k < S.length - 1) { load(k + 1); return true; } chain = chain && k < S.length - 1; ui.all?.put(chain); } return playing;
  }
  function paint() { const s = S[k]; if (!ui.title) return; ui.title.textContent = s.title; ui.count.textContent = `Step ${k + 1} of ${S.length}`; ui.note.textContent = s.note; ui.bar.value = k; ui.prev.disabled = !k; ui.next.disabled = k === S.length - 1; if (tag !== k) { tag = k; } }
  const jump = i => { chain = false; ui.all.put(false); load(THREE.MathUtils.clamp(i, 0, S.length - 1)); };

  const lines = t => h('p', { className: 'note' }, t), cards = l => l.map(s => h('details', {}, h('summary', {}, s.title), lines(s.note)));
  function open() {
    stage.setLook('dark'); group.visible = true; const l = table.outlines(); l.visible = true; for (const m of Object.values(table.mats)) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = 1; }
    ui = { count: h('p', { className: 'soft' }), title: h('h2'), note: h('p', { className: 'note' }), bar: h('input', { type: 'range', id: 'step', min: 0, max: S.length - 1, step: 1, 'aria-label': 'Assembly step', oninput: e => jump(+e.target.value) }), prev: h('button', { type: 'button', onclick: () => jump(k - 1) }, 'Back'), next: h('button', { type: 'button', className: 'main', onclick: () => jump(k + 1) }, 'Next step') };
    ui.all = toggle('Play all steps', chain, on => { chain = on; if (on) load(playing || t < line.end ? k : Math.min(k + 1, S.length - 1)); });
    tools.replaceChildren(h('button', { type: 'button', onclick: () => { chain = false; ui.all.put(false); load(k); } }, 'Repeat this step'), ui.all, toggle('Follow with the camera', zoom, on => { zoom = on; if (on) load(k); }));
    panel.replaceChildren(h('section', {}, ui.count, ui.title, ui.note, h('div', { className: 'row' }, ui.prev, ui.next), ui.bar),
      h('section', {}, h('h3', {}, 'Before you start'), ...cards(build.before)),
      h('section', {}, h('h3', {}, 'Buy, cut and make'),
        h('details', {}, h('summary', {}, `Material to buy (${build.buy.length})`), h('table', {}, h('tbody', {}, build.buy.map(b => h('tr', {}, h('td', {}, b.name, b.cut?.length ? h('div', { className: 'soft' }, 'Gives: ' + b.cut.map(([n, c]) => c > 1 ? `${n} × ${c}` : n).join(', ')) : null, b.note ? h('div', { className: 'soft' }, b.note) : null), h('td', {}, String(b.count))))))),
        h('details', {}, h('summary', {}, `Ready-made parts (${build.bought.length})`), h('table', {}, h('tbody', {}, build.bought.map(b => h('tr', {}, h('td', {}, b.name, h('div', { className: 'soft' }, b.size)), h('td', {}, '× ' + b.count)))))),
        h('details', {}, h('summary', {}, `Tools (${build.tools.length})`), h('ul', {}, build.tools.map(q => h('li', {}, q)))),
        h('details', {}, h('summary', {}, 'Mark and cut'), ...build.buy.flatMap(b => [b.mark, b.step]).filter(Boolean).map(s => h('div', { style: 'margin-bottom:12px' }, h('h3', {}, s.title), lines(s.note)))),
        h('details', {}, h('summary', {}, 'Make the parts'), ...build.making.flatMap(m => m.steps).map(s => h('div', { style: 'margin-bottom:12px' }, h('h3', {}, s.title), lines(s.note))))),
      h('section', {}, h('h3', {}, 'All assembly steps'), h('ol', {}, S.map((s, i) => h('li', {}, h('button', { type: 'button', style: 'width:100%;text-align:left', onclick: () => { jump(i); panel.scrollTop = 0; } }, s.title))))), h('p', { className: 'soft small' }, 'Nobody has built this table yet. Have someone qualified check the design before you use it.'));
    say(''); load(k);
  }
  function close() { chain = playing = false; show(null); wires.forEach(w => drop(w.mesh)); wires = []; line = []; group.visible = false; table.root.rotation.x = 0; table.root.position.z = 0; table.root.updateMatrixWorld(); Object.assign(table.pose, { gy: -20, cx: 0, top: 0 }); for (const b of table.bodies) { b.off.set(0, 0, 0); b.spin = 0; b.shown = true; if (b.tint) table.tint(b, null); } table.update(); table.outlines().visible = false; for (const m of Object.values(table.mats)) m.polygonOffset = false; ui = {}; }
  return { id: 'build', name: 'Build it', open, close, tick, load, get step() { return k; } };
}
