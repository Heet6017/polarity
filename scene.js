// Polarity: scene, demonstrations and controls. Needs THREE, OrbitControls, JT, TABLES, KIT, MACHINE and PLACE.
// Everything inside a table group is in millimetres; the group is scaled so that 100 mm is one 3D unit. y = 0 is the table surface.
{
const { T, M, V, clamp, group, mesh } = KIT, U = 0.01, $ = id => document.getElementById(id);
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cap = s => s[0].toUpperCase() + s.slice(1), pressed = (el, on) => el.setAttribute('aria-pressed', !!on);

const PARTS = [
  ['2 NEMA 17 stepper motors, brackets', 'Drive the two belts', 1266], ['2020 aluminium rails, V-wheels, T-nuts', 'Carry the gantry and the carriage', 2807],
  ['GT2 belts, pulleys, idlers', 'CoreXY transmission', 1343], ['ESP32, motor drivers, converters, wiring, limit switches', 'Motion control', 1236],
  ['MG996R servo, 180° type, metal arm', 'Raises and lowers the magnet', 294], ['Magnets: two 30 × 5 mm, eight 25 × 5 mm', 'Carriage and coasters', 1768],
  ['54 Hall sensors and 6 spares, 4 multiplexers', 'Locate every coaster', 1440], ['RFID reader and tags', 'Identify every coaster', 254],
  ['12 V supply', 'Power', 430], ['Alexa, or a microphone and speaker (already owned)', 'Voice commands', 0], ['6 mm plywood, laminate on both sides, felt, frame, legs, coaster stones', 'Table structure', 1750],
  ['Screws, plates, 3D printed parts', 'Hold everything together', 500]];
$('parts').innerHTML = PARTS.map(p => `<tr><td>${p[0]}</td><td>${p[1]}</td><td>₹${p[2].toLocaleString('en-IN')}</td></tr>`).join('');
$('sum').textContent = '₹' + PARTS.reduce((a, p) => a + p[2], 0).toLocaleString('en-IN');

// ---------- renderer, camera, light ----------
const stage = $('stage'), scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, 0.1, 140);
let gl;
try { gl = new T.WebGLRenderer({ antialias: true }); } catch (e) { $('wait').textContent = 'This browser cannot show 3D. Turn on hardware acceleration or try another browser.'; throw e; }
gl.outputEncoding = T.sRGBEncoding; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 0.74;
gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
stage.prepend(gl.domElement);
scene.background = new T.Color(0xc4c0b7); scene.environment = KIT.environment(gl);
const orbit = new T.OrbitControls(cam, gl.domElement);
orbit.enableDamping = true; orbit.minDistance = 2.2; orbit.maxDistance = 26; orbit.enablePan = false;
scene.add(new T.HemisphereLight(0xffffff, 0x9a9184, 0.2));
const sun = new T.DirectionalLight(0xfff1dc, 1.55); sun.position.set(-11, 13, 6); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 2, far: 40 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
scene.add(sun);
const under = new T.PointLight(0xffffff, 0, 30, 1); scene.add(under);

// ---------- state ----------
let S = null, tb = null, table = 'dining', set = 'home';                   // S: the simulation, tb: the drawn table
let active = null, game = null, waiting = false, taken = false, picked = null, sound = false;
let view = 'room', tween = null, inside = 0, wantInside = 0, lidUp = 0, wantLid = 0, names = innerWidth > 700, pathSeen = null;
const built = {}, drops = [], ui = { calm: true, guard: true };

// ---------- building a table, once each ----------
function construct(id) {
  const c = TABLES[id], root = new T.Group(); root.scale.setScalar(U); root.position.set(-c.W / 2 * U, 0, -c.D / 2 * U); scene.add(root);
  const desk = PLACE.table(id, c), rig = MACHINE.build(c.W, c.D), sense = MACHINE.sensors(c.W, c.D), room = PLACE.room(id, c), lid = group(root);
  root.add(room.group, desk.body, rig.mech); lid.add(desk.top, sense.group);
  const item = o => ({ ...o, home: { x: o.x, z: o.z }, hop: 0, lift: 0, raise: 0, shown: 0 }), home = c.objects.map(item);
  const test = id === 'dining' ? [320, 500, 680].map((x, i) => item({ id: 'test' + i, kind: 'test', name: 'test cup', g: 110, x, z: 350 })) : [];
  for (const o of [...home, ...test]) PLACE.thing(lid, o);
  const ball = test.length ? mesh(test[1].top, new T.SphereGeometry(14, 32, 24), M.accent, 0, 14, 0) : null;
  const gear = group(lid); if (c.fixed.length) PLACE.equipment(gear);
  const path = mesh(lid, new T.BufferGeometry(), new T.MeshBasicMaterial({ color: 0xffd400, transparent: true, opacity: 0.9, toneMapped: false }), 0, 0, 0, false); path.frustumCulled = false; path.scale.y = 0.4;
  return { id, c, root, desk, rig, sense, room, lid, gear, sets: { home, test }, ball, path, labels: MACHINE.labels(c.W, c.D, sense.list.length) };
}
function useSet(name) {
  set = name; for (const k in tb.sets) for (const o of tb.sets[k]) { o.view.visible = k === name; Object.assign(o, { held: false, stuck: false, raise: 0, vx: 0, vz: 0 }); }
  S.objs = tb.sets[name];
}
function openTable(id) {
  wipe(); if (tb) tb.root.visible = false;
  table = id; tb = built[id] || (built[id] = construct(id)); tb.root.visible = true;
  // A new simulation: whatever the last table was doing is dropped with the old one
  S = JT.create({ step: showStep, note: say, spill(o) { splash(o); splash(o); } }, { W: tb.c.W, D: tb.c.D, fixed: tb.c.fixed });
  for (const k in tb.sets) for (const o of tb.sets[k]) { Object.assign(o, o.home, { hop: 0, lift: 0, shown: 0 }); delete o.wave; }
  useSet('home'); Object.assign(S, ui); KNOB.forEach(([k]) => { S[k] = +$(k).value; });
  active = game = null; waiting = false; pick(null); pathSeen = null; tb.path.visible = false; log.length = 0; say('');
  if (tb.room.clock) tb.room.clock(6, 40);
  for (const k in TABLES) pressed($('table-' + k), k === id);
  $('cmd').placeholder = `Example: bring ${S.objs[0].name.split(' ').pop()}`;
  $('cases').innerHTML = CASES[id].map(c => `<button type="button" id="case-${c.id}" aria-pressed="false"><b>${c.name}</b><span>${c.who}</span></button>`).join('');
  CASES[id].forEach(c => { $('case-' + c.id).onclick = () => start(c.id); });
  shownTags = ''; $('tags').innerHTML = '<svg aria-hidden="true"><path/><path/></svg>'; tb.tags = tb.labels.map(([name, text, at]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = name; pressed(b, false); $('tags').append(b);
    b.onclick = () => { const on = b.getAttribute('aria-pressed') === 'true'; tb.tags.forEach(t => pressed(t.b, false)); pressed(b, !on); say(on ? '' : text); };
    return { b, at, y: null, free: name === 'Neodymium magnet', onTop: name === 'Hall sensor array' };
  });
  showStep('', 'Ready'); under.position.set(0, -tb.c.H * U * 0.9, tb.c.D * U * 0.7); demo.tb = tb; demo.S = S;
}

// ---------- messages, voice, process steps ----------
function say(text) {
  $('say').textContent = text;
  if (sound && text && 'speechSynthesis' in window) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-IN'; speechSynthesis.speak(u); } catch (e) { sound = false; } }
}
const STEP = { sense: 0, home: 1, travel: 1, grab: 2, glide: 3, release: 4, check: 4 };
function showStep(step, text) { $('now').textContent = text; [...$('steps').children].forEach((li, i) => li.classList.toggle('on', STEP[step] === i)); }

// ---------- demonstrations ----------
const hand = () => tb.c.hand, near = (o, p) => JT.dist(o, p) < 60;
function place(id, x, z) {                               // a person puts an object here
  const o = S.get(id), old = S.objs.filter(p => p !== o && JT.dist(p, { x, z }) < JT.SPACE);
  Object.assign(o, { x, z, vx: 0, vz: 0, hop: 1 });
  for (const p of old) Object.assign(p, S.freeSpot(p, p.home), { vx: 0, vz: 0, hop: 1 });
}
const putBack = id => { const o = S.get(id); if (near(o, hand())) place(id, o.home.x, o.home.z); };      // so a demonstration can be repeated
const deliver = (id, who) => ({ id: 'deliver', name: 'Assisted delivery', who, *run(m) {
  putBack(id); const o = S.get(id); say(`Request received: ${o.name}.`); yield* m.wait(1.1);
  if (yield* m.bring(id, hand())) say(S.spilled > 0 ? `${cap(o.name)} delivered, but some liquid spilled.` : `${cap(o.name)} delivered.${o.fluid ? ' No liquid spilled.' : ''}`);
} });
const obstacle = (id, block) => ({ id: 'obstacle', name: 'Obstacle clearing', who: 'The delivery point is occupied', *run(m) {
  putBack(id); place(block, hand().x, hand().z); const a = S.get(id).name, b = S.get(block).name; say(`Request received: ${a}. The ${b} occupies the delivery point.`); yield* m.wait(1.6);
  if (yield* m.bring(id, hand())) say(`Relocated the ${b}, then delivered the ${a}.`);
} });
const locate = (id, who, x, z) => ({ id: 'locate', name: 'Locate item', who, *run(m) {
  place(id, x, z); const o = S.get(id); say(`Request received: locate the ${o.name}.`); yield* m.wait(1.1);
  if (yield* m.bring(id, hand())) say(`${cap(o.name)} located by the Hall sensors and delivered.`);
} });
const edge = (id, x, z) => ({ id: 'edge', name: 'Edge protection', who: 'A hot drink left at the edge', *run(m) {
  place(id, x, z); const o = S.get(id); say(`The ${o.name} is too close to the edge.`); yield* m.wait(1.4);
  if (yield* m.bring(id, S.freeSpot(o, { x: x + 40, z: tb.c.D / 2 + 20 }, 125))) say(`The ${o.name} was moved to a safe position.`);
} });
const serve = (id, stops) => ({ id: 'serve', name: 'Shared serving', who: 'One item, three seats', *run(m) {
  for (const [x, z, seat] of stops) { say(`Moving the ${S.get(id).name} to the ${seat}.`); if (!(yield* m.bring(id, { x, z }))) return; yield* m.wait(1); }
  say(`The ${S.get(id).name} reached every seat.`);
} });
const reset = moves => ({ id: 'reset', name: 'Table reset', who: 'Items return to their places', *run(m) {
  if (S.objs.every(o => near(o, o.home))) { moves.forEach(k => place(...k)); yield* m.wait(0.8); }
  say('Returning every item to its assigned position.');
  for (const o of S.objs) if (JT.dist(o, o.home) > 8 && !(yield* m.bring(o.id, o.home))) return;
  say('All items are in their assigned positions.');
} });
const medication = { id: 'medication', name: 'Scheduled medication', who: 'Reminder with confirmation', *run(m) {
  putBack('pills'); taken = false; const clock = tb.room.clock; clock(7, 59); say('7:59 pm'); yield* m.wait(1.2); clock(8, 0); say('8:00 pm. Medication is due.');
  if (!(yield* m.bring('pills', hand()))) return;
  waiting = true; say('Lift the medicine organiser to confirm the dose: click it or drag it.'); m.say('check', 'Waiting for confirmation');
  let t = 0; while (!taken && t < 14) t += yield; waiting = false;
  if (!taken) { clock(8, 15); say('No confirmation received. The system would now alert a caregiver.'); return; }
  say('Dose confirmed and logged.'); clock(8, 1); while (S.get('pills').held) yield; yield* m.wait(1); yield* m.bring('pills', S.get('pills').home);
} };
const precision = { id: 'precision', name: 'Precision test', who: 'Track the marked cup', set: 'test', *run(m) {
  const cups = tb.sets.test; cups.forEach((o, i) => Object.assign(o, { x: [320, 500, 680][i], z: 350, vx: 0, vz: 0 }));
  const win = cups[Math.floor(Math.random() * 3)]; win.top.add(tb.ball); game = { win, open: false };
  win.raise = 1; say('Track the cup that covers the yellow ball.'); yield* m.wait(1.8); win.raise = 0; yield* m.wait(0.7);
  const f = { fast: true };
  for (let k = 0; k < 3; k++) {
    const order = [...cups].sort((a, b) => a.x - b.x), i = k % 2, j = i + 1 + (Math.random() < 0.3 && i === 0 ? 1 : 0), a = order[i], b = order[j], pa = { x: a.x, z: 350 }, pb = { x: b.x, z: 350 };
    if (!(yield* m.bring(a.id, { x: a.x, z: 220 }, f)) || !(yield* m.bring(b.id, pa, f)) || !(yield* m.bring(a.id, pb, f))) return;
  }
  game.open = true; say('Three exchanges complete. Click the cup that covers the ball.');
} };
const CASES = {
  dining: [deliver('water', 'For limited arm movement'), obstacle('tea', 'book'), medication, locate('specs', 'Misplaced spectacles', 640, 400), edge('tea', 330, 636),
    serve('bowl', [[150, 400, 'left seat'], [500, 560, 'front seat'], [850, 350, 'right seat']]), precision, reset([['tea', 330, 420], ['specs', 620, 460], ['water', 480, 350]])],
  bench: [deliver('mug', 'Routed around the equipment'), { ...deliver('meter', 'Instrument to the work area'), id: 'tool', name: 'Tool handover' }, obstacle('tools', 'phone'), locate('phone', 'Misplaced phone', 430, 340), edge('mug', 1000, 536),
    reset([['phone', 960, 330], ['meter', 840, 330], ['mug', 1080, 420]])],
  tea: [deliver('cup', 'Served to a seated guest'), serve('plate', [[150, 330, 'left seat'], [450, 430, 'front seat'], [750, 330, 'right seat']]), locate('remote', 'Misplaced TV remote', 600, 330), obstacle('cup', 'specs'), edge('cup', 300, 486),
    reset([['cup', 300, 330], ['remote', 640, 330], ['specs', 480, 400]])]
};
const mark = id => CASES[table].forEach(k => pressed($('case-' + k.id), k.id === id));
function start(id) {
  const c = CASES[table].find(k => k.id === id); active = id; game = null; waiting = false; pick(null);
  if (set !== (c.set || 'home')) useSet(c.set || 'home');
  wipe(); S.spilled = 0; S.objs.forEach(o => { o.held = o.stuck = false; }); mark(id); showStep('', c.name); S.run(c.run);
}
function send(o, p) {
  active = null; mark(null); S.spilled = 0;
  S.run(function* (m) { if (yield* m.bring(o.id, p)) say(`${cap(o.name)} delivered.`); });
}
// Typed commands: a pattern, a demonstration to start, and the objects it can mean
const WORDS = [[/reset|tidy|clean|samet|saaf/, 'reset'], [/edge|fall/, 'edge'], [/precision|shuffle|cups\b/, 'precision'], [/medic|dawa|dava|goli|pill|tablet/, 'medication', 'pills'], [/water|pani|jal\b/, '', 'water'], [/coffee|mug/, '', 'mug'],
  [/tea\b|chai|cha\b|cup/, '', 'tea', 'cup'], [/spect|glasses|chash|chasm/, '', 'specs'], [/bowl|dal\b|daal|food/, '', 'bowl'], [/book|kitab|chop/, '', 'book'], [/meter/, '', 'meter'], [/screw|driver|tool/, '', 'tools'], [/phone|mobile/, '', 'phone'],
  [/biscuit|plate|snack/, '', 'plate'], [/remote|tv\b/, '', 'remote']];
$('ask').onsubmit = e => {
  e.preventDefault(); const t = $('cmd').value.toLowerCase(), w = WORDS.find(([r]) => r.test(t)), list = tb.sets.home.map(o => o.name).join(', ');
  if (!w) return say(`Command not recognised. Items on this table: ${list}.`);
  const o = tb.sets.home.find(k => w.slice(2).includes(k.id));
  if (w[1] && CASES[table].some(k => k.id === w[1])) start(w[1]);
  else if (o) { if (set !== 'home') useSet('home'); say(`Request received: ${o.name}.`); send(o, hand()); }
  else return say(`That is not available on the ${tb.c.name.toLowerCase()}. Items on this table: ${list}.`);
  $('cmd').value = '';
};

// ---------- spilled liquid ----------
function wipe() { drops.forEach(d => d.m.parent.remove(d.m)); drops.length = 0; }
const dropGeo = new T.SphereGeometry(3, 10, 8), dropMat = {};
function splash(o) {
  if (drops.length > 90) return;
  const c = o.surface.q.material.color.getHex(), a = Math.atan2(o.wave.z, o.wave.x) + Math.random() - 0.5, R = o.fluid.R + 5, v = 140 + Math.random() * 120;
  const m = new T.Mesh(dropGeo, dropMat[c] || (dropMat[c] = new T.MeshPhysicalMaterial({ color: o.surface.q.material.color, roughness: 0.05, transparent: true, opacity: 0.85 })));
  m.position.set(o.x + R * Math.cos(a), o.rim + 9, o.z + R * Math.sin(a)); tb.lid.add(m);
  drops.push({ m, v: [Math.cos(a) * v, 250 + Math.random() * 200, Math.sin(a) * v], t: 0 });
}

// ---------- views ----------
const ease = t => t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2, VIEWS = { room: 'Room', seat: 'Seated', top: 'Plan', under: 'Underside', head: 'Carriage' };
const headAt = () => V((S.mag.x - tb.c.W / 2) * U, -0.78, (S.mag.z - tb.c.D / 2) * U);
function goView(id) {
  view = id; const far = Math.max(tb.c.W / 1000, tb.c.D / 700) * Math.max(1, 1.42 / cam.aspect), at = (p, q) => [V(...p).multiplyScalar(far).add(V(...q)), V(...q)];
  const to = id === 'head' ? [headAt().add(V(2.1, 1.5, 3.5)), headAt()] : { room: at([5.8, 6.1, 12.6], [0, -1.0, 0]), seat: at([0, 5.4, 8.8], [0, -0.1, 0.2]), top: at([0, 14.2, 0.5], [0, 0, 0]), under: at([2.7, -8.6, 8.4], [0, -0.9, 0]) }[id];
  if (id === 'head') setInside(1);
  tween = { t: calmMotion ? 1 : 0, p: cam.position.clone(), q: orbit.target.clone(), to }; paintViews();
}
$('views').insertAdjacentHTML('afterbegin', Object.entries(VIEWS).map(([k, v]) => `<button type="button" id="view-${k}">${v}</button>`).join(''));
function paintViews() { for (const k in VIEWS) pressed($('view-' + k), k === view); }
for (const k in VIEWS) $('view-' + k).onclick = () => goView(k);
function setInside(v) { wantInside = v; $('see').textContent = v ? 'Restore solid top' : 'Make top transparent'; }
$('see').onclick = () => { setInside(wantInside ? 0 : 1); if (view === 'head' && !wantInside) goView('room'); };
orbit.addEventListener('start', () => { tween = null; if (view !== 'head') { view = ''; paintViews(); } });

// ---------- settings ----------
const TOGGLES = [['calm', 'Anti-slosh motion', () => ui.calm, v => { ui.calm = S.calm = v; }], ['guard', 'Edge protection', () => ui.guard, v => { ui.guard = S.guard = v; }], ['names', 'Component labels', () => names, v => { names = v; }],
  ['lid', 'Raise tabletop', () => wantLid, v => { wantLid = v ? 1 : 0; }], ['sound', 'Voice output', () => sound, v => { sound = v; if (v) say('Voice output is on.'); }]];
$('toggles').innerHTML = TOGGLES.map(t => `<button type="button" id="t-${t[0]}" aria-pressed="${!!t[2]()}">${t[1]}</button>`).join('') + '<button type="button" id="reset">Reset simulation</button>';
TOGGLES.forEach(([id, , get, put]) => { $('t-' + id).onclick = e => { put(!get()); pressed(e.currentTarget, get()); }; });
const KNOB = [['extra', v => `${(+v).toLocaleString('en-IN')} g`, 0], ['top', v => v + ' mm', 6], ['speed', v => v + ' mm/s', 220]];
KNOB.forEach(([id, f]) => { const el = $(id), put = () => { if (S) S[id] = +el.value; $(id + 'Out').textContent = f(el.value); }; el.oninput = put; put(); });
$('reset').onclick = () => { KNOB.forEach(([k, , v]) => { $(k).value = v; $(k).oninput(); }); ui.calm = ui.guard = true; pressed($('t-calm'), true); pressed($('t-guard'), true); openTable(table); };
$('tables').innerHTML = Object.entries(TABLES).map(([k, c]) => `<button type="button" id="table-${k}" aria-pressed="false"><b>${c.name}</b><span>${c.W / 10} × ${c.D / 10} cm</span></button>`).join('');
for (const k in TABLES) $('table-' + k).onclick = () => { if (k !== table) { openTable(k); goView(view && view !== 'head' ? view : 'room'); introduce(); } };

// ---------- live graphs: the last 10 seconds ----------
const log = [], SPAN = 10;
const vessel = () => S.objs.find(o => o.fluid && o === S.carrying) || S.objs.find(o => o.fluid);
const GRAPHS = [
  { id: 'gSpeed', unit: 'mm/s', max: 500, lines: [['carriage', '--s1'], ['coaster', '--s2']], digits: 0 },
  { id: 'gForce', unit: 'N', max: 8, lines: [['force', '--s1']], digits: 1 },
  { id: 'gRise', unit: 'mm', max: 12, lines: [['rise', '--s1']], digits: 1, limit: () => vessel() && vessel().fluid.free }];
function record() {
  const c = S.carrying; log.push({ t: S.t, carriage: Math.hypot(S.mag.vx, S.mag.vz), coaster: c ? Math.hypot(c.vx || 0, c.vz || 0) : 0, force: S.force, rise: S.rise });
  while (log[0].t < S.t - SPAN) log.shift();
}
for (const g of GRAPHS) {
  g.el = $(g.id); g.at = null; g.el.addEventListener('pointerleave', () => { g.at = null; });
  g.el.addEventListener('pointermove', e => { const r = g.el.getBoundingClientRect(); g.at = clamp((e.clientX - r.left - 30) / (r.width - 30), 0, 1); });
}
function plot(g) {
  const w = g.el.clientWidth, h = g.el.clientHeight, k = Math.min(2, devicePixelRatio || 1), c = g.el.getContext('2d'); if (!w) return;
  if (g.el.width !== Math.round(w * k) || g.el.height !== Math.round(h * k)) { g.el.width = Math.round(w * k); g.el.height = Math.round(h * k); }
  const style = getComputedStyle(g.el), css = n => style.getPropertyValue(n).trim(), L = 30, B = h - 5, H = h - 16, X = t => L + (w - L) * (t - S.t + SPAN) / SPAN, Y = v => B - H * Math.min(1.05, v / g.max);
  const rule = (x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
  c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h); c.font = '13px "Hanken Grotesk",system-ui,sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'right'; c.lineWidth = 1;
  c.strokeStyle = css('--line'); c.fillStyle = css('--soft'); for (const v of [0, g.max / 2, g.max]) { const y = Math.round(Y(v)) + 0.5; rule(L, y, w, y); if (v) c.fillText(v, L - 5, y); }
  const lim = g.limit && g.limit(); if (lim) { c.strokeStyle = c.fillStyle = css('--ink'); c.setLineDash([5, 4]); rule(L, Y(lim), w, Y(lim)); c.setLineDash([]); c.fillText('Rim of the vessel', w, Y(lim) + 10); }
  c.lineWidth = 2; c.lineJoin = 'round'; for (const [key, colour] of g.lines) { c.strokeStyle = css(colour); c.beginPath(); for (const p of log) c.lineTo(X(p.t), Y(p[key])); c.stroke(); }
  let p = log[log.length - 1], ago = '';
  if (g.at !== null && p) {
    const t = S.t - SPAN + g.at * SPAN; p = log.reduce((a, b) => Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a); ago = `${(S.t - p.t).toFixed(1)} s ago: `;
    c.lineWidth = 1; c.strokeStyle = css('--ink'); rule(X(p.t), 6, X(p.t), B); for (const [key, colour] of g.lines) { c.fillStyle = css(colour); c.beginPath(); c.arc(X(p.t), Y(p[key]), 4, 0, 7); c.fill(); }
  }
  $(g.id + 'Now').textContent = p ? ago + g.lines.map(([key]) => p[key].toFixed(g.digits)).join(' / ') + ' ' + g.unit : '';
}
function figures() {
  const n = (v, d = 0) => v.toFixed(d).replace(/^-(0(\.0+)?)$/, '$1'), o = S.carrying || picked || S.objs[0], load = o.g + JT.coaster(o) + S.extra, lim = S.limit(o) * 1000;
  $('rpm').textContent = `${n(S.rpm.a)} / ${n(S.rpm.b)} rpm`; $('torque').textContent = `${n(S.torque.a * 100, 1)} / ${n(S.torque.b * 100, 1)} N·cm`;
  $('gap').textContent = `${n(S.gap(), 1)} mm`; $('sag').textContent = `${n(S.sag, 2)} mm`; $('lag').textContent = `${n(S.lag, 1)} mm`;
  $('loadName').textContent = `Payload, ${o.name}`; $('load').textContent = `${load.toLocaleString('en-IN')} of ${(Math.round(lim / 10) * 10).toLocaleString('en-IN')} g`;
  $('loadbar').firstElementChild.style.width = Math.min(100, load / Math.max(1, lim) * 100) + '%'; $('loadbar').classList.toggle('bad', load > lim);
  GRAPHS.forEach(plot);
}

// ---------- pointer: drag an object, or click an object and then the table ----------
const ray = new T.Raycaster(), plane = new T.Plane(V(0, 1, 0), 0); let press = null;
function aim(e) { const r = gl.domElement.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam); }
function onTable() { const y = tb.lid.position.y * U; plane.constant = -y; const p = ray.ray.origin.y > y && ray.ray.intersectPlane(plane, V()); return p ? { x: p.x / U + tb.c.W / 2, z: p.z / U + tb.c.D / 2 } : null; }
function hit() { if (cam.position.y < 0) return null; const h = ray.intersectObjects(S.objs.map(o => o.view), true)[0]; let g = h && h.object; while (g && !g.userData.o) g = g.parent; return g ? g.userData.o : null; }
function pick(o) { picked = o; }
gl.domElement.addEventListener('pointerdown', e => { if (e.button) return; aim(e); const o = hit(); press = { o, x: e.clientX, y: e.clientY, drag: false, id: e.pointerId }; if (o) orbit.enabled = false; }, true);
addEventListener('pointermove', e => {
  if (!press || e.pointerId !== press.id) { if (e.target === gl.domElement && e.pointerType === 'mouse') { aim(e); gl.domElement.style.cursor = hit() ? 'grab' : ''; } return; }
  const { o } = press; if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) press.drag = true;
  if (!o || !press.drag || set !== 'home' || !S.objs.includes(o)) return;
  aim(e); const p = onTable(); if (!p) return;
  if (!o.held) { o.held = true; o.stuck = false; pick(null); if (o.id === 'pills' && waiting) taken = true; }
  o.x = clamp(p.x, 20, tb.c.W - 20); o.z = clamp(p.z, 20, tb.c.D - 20); gl.domElement.style.cursor = 'grabbing';
});
function letGo(e) {
  if (!press || e.pointerId !== press.id) return; const { o, drag } = press; press = null; orbit.enabled = true; gl.domElement.style.cursor = '';
  if (o && !S.objs.includes(o)) return;
  if (o && o.held) {
    Object.assign(o, S.freeSpot(o, o), { held: false, vx: 0, vz: 0 });
    if (!S.busy && !(S.guard && S.risky(o)) && o.x > 125) S.run(function* (m) { m.say('travel', 'Carriage moving to read the RFID tag'); yield* m.travel({ x: o.x - 46, z: o.z }); m.say('sense', `RFID tag read: ${o.name}`); yield* m.wait(0.7); });
    return;
  }
  if (drag) return;
  if (set === 'test') { if (o && game && game.open) { game.open = false; o.raise = game.win.raise = 1; say(o === game.win ? 'Correct. This is the marked cup.' : 'Incorrect. The ball is under the other raised cup.'); } return; }
  if (o) { if (o.id === 'pills' && waiting) { taken = true; o.hop = 1; return; } pick(picked === o ? null : o); say(picked ? `Selected: ${o.name}. Click its destination on the table.` : ''); return; }
  if (!picked) return;
  aim(e); const p = onTable(), { W, D } = tb.c;
  if (p && p.x > 0 && p.x < W && p.z > 0 && p.z < D) { const t = picked; pick(null); say(''); send(t, { x: clamp(p.x, 115, W - 115), z: clamp(p.z, 115, D - 115) }); }
}
addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo);

// ---------- frame ----------
const v3 = V(); let clock = performance.now(), hud = 0, acc = 0, ticks = 0, headroom = 56;
function simulate(dt) { acc += dt; while (acc >= 1 / 240) { S.tick(1 / 240); acc -= 1 / 240; if (++ticks % 8 === 0) record(); } }
function draw(dt) {
  const { c, desk, rig, sense, room, lid } = tb, k = 1 - Math.exp(-dt * 7);
  inside += (wantInside - inside) * k; if (Math.abs(wantInside - inside) < 0.004) inside = wantInside; lidUp += (wantLid - lidUp) * k * 0.7;
  // camera first, because it decides what has to be drawn
  if (tween) { tween.t = Math.min(1, tween.t + dt / 1.1); const e = ease(tween.t); cam.position.lerpVectors(tween.p, tween.to[0], e); orbit.target.lerpVectors(tween.q, tween.to[1], e); if (tween.t === 1) tween = null; }
  else if (view === 'head') { const d = headAt().sub(orbit.target).multiplyScalar(k); orbit.target.add(d); cam.position.add(d); }
  orbit.update();
  const eye = cam.position, below = eye.y < -1.2, slab = S.top + 2, shift = 6 - slab, open = inside > 0 || below || lidUp > 0.02;
  desk.thickness(slab); desk.body.position.y = rig.mech.position.y = shift; lid.position.y = lidUp * 340; sense.group.position.y = shift - (below ? 2.4 : 0);
  desk.topMat.opacity = 1 - 0.86 * inside; desk.sideMat.opacity = 1 - 0.9 * inside; desk.topMat.depthWrite = desk.sideMat.depthWrite = inside === 0;
  desk.top.userData.slab.castShadow = inside < 0.5; desk.sides.forEach(s => { s.castShadow = inside < 0.5; });
  desk.base.visible = !below; rig.mech.visible = sense.group.visible = open; room.group.visible = eye.y > -c.H * U; under.intensity = below ? 1.1 : 0.25 * inside;
  tb.gear.visible = view !== 'head';                      // the close-up looks through the place of the keyboard
  const q = Math.hypot(eye.x, eye.z) || 1;                // furniture never blocks the view
  for (const s of room.seats) { const r = Math.hypot(s.x, s.z); s.g.visible = eye.y > 0.8 && !(q > r * U * 0.6 && (eye.x * s.x + eye.z * s.z) / q / r > 0.72); }
  if (open) { rig.update(S); sense.update(S.objs); }
  // objects on the table
  for (const o of S.objs) {
    o.hop = Math.max(0, o.hop - dt * 1.6); o.lift += ((o.held ? 1 : 0) - o.lift) * Math.min(1, k * 1.6); o.view.position.set(o.x, o.lift * 55 + Math.sin(o.hop * Math.PI) * 90, o.z);
    if (o.shell) { o.shown += (o.raise - o.shown) * k; o.shell.position.y = o.shown * 115; o.shell.rotation.z = o.shown * 0.35; }
    o.ring.material.opacity = S.carrying === o ? 1 : picked === o ? 0.85 : 0;
    if (o.light) o.light.emissiveIntensity = waiting ? 1.2 + Math.sin(performance.now() / 160) : 0;
    if (!o.surface || !o.wave) continue;
    const { q: m, y, cap: list, n } = o.surface, P = m.geometry.attributes.position, N = m.geometry.attributes.normal, tx = Math.tan(clamp(o.wave.x, -0.6, 0.6)), tz = Math.tan(clamp(o.wave.z, -0.6, 0.6));
    for (const i of list) { P.array[3 * i + 1] = y[3 * i + 1] + y[3 * i] * tx + y[3 * i + 2] * tz; if (n[3 * i + 1] > 0.5) { v3.set(-tx, 1, -tz).normalize(); N.setXYZ(i, v3.x, v3.y, v3.z); } }
    P.needsUpdate = N.needsUpdate = true;
  }
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i], p = d.m.position; d.t += dt;
    if (p.y > 1.5) { d.v[1] -= 9810 * dt; p.set(p.x + d.v[0] * dt, Math.max(1, p.y + d.v[1] * dt), p.z + d.v[2] * dt); } else d.m.scale.set(1.9, 0.25, 1.9);
    if (d.t > 7) { lid.remove(d.m); drops.splice(i, 1); }
  }
  if (S.path !== pathSeen) {
    pathSeen = S.path; tb.path.visible = !!pathSeen;
    if (pathSeen) { const pts = pathSeen.map(p => V(p.x, 0.8, p.z)), l = new T.CurvePath(); for (let i = 1; i < pts.length; i++) if (pts[i].distanceTo(pts[i - 1]) > 0.1) l.add(new T.LineCurve3(pts[i - 1], pts[i])); tb.path.geometry.dispose(); tb.path.geometry = new T.TubeGeometry(l, Math.min(200, pts.length * 6 + 8), 1.5, 5); }
  }
  gl.render(scene, cam);
  callouts(k, names && set !== 'test' && (inside > 0.4 || below || lidUp > 0.6), shift);
  if ((hud += dt) > 0.1) { hud = 0; figures(); }
}
// Component labels stand in two columns at the sides, each joined to its part by a line, so they do not cover the parts.
// They are placed again only when the camera or the set of visible labels changes; while a part moves, only its line follows.
const seenFrom = V(); let shownTags = '';
function callouts(k, show, shift) {
  const { c, lid, tags } = tb, w = stage.clientWidth, h = stage.clientHeight, [lines, dots] = $('tags').firstChild.children, sides = [[], []];
  for (const t of tags) {
    const [x, y, z] = t.at(S); v3.set((x - c.W / 2) * U, (y + (t.free ? 0 : shift) + (t.onTop ? lid.position.y : 0)) * U, (z - c.D / 2) * U).project(cam);
    const ok = show && v3.z < 1 && Math.abs(v3.x) < 1 && Math.abs(v3.y) < 1; t.b.style.visibility = ok ? 'visible' : 'hidden'; if (!ok) { t.y = null; continue; }
    t.x = (v3.x + 1) / 2 * w; t.to = (1 - v3.y) / 2 * h;
  }
  const seen = `${table} ${w} ${h} ${tags.map(t => +(t.b.style.visibility === 'visible')).join('')}`, place = seen !== shownTags || (view === 'head' ? !!tween : seenFrom.distanceTo(cam.position) > 0.3);
  if (place) { shownTags = seen; seenFrom.copy(cam.position); }
  for (const t of tags) if (t.b.style.visibility === 'visible') { if (place) t.right = t.x > w / 2; sides[+t.right].push(t); }
  let d = '', p = '';
  for (const list of sides) {
    if (place) {
      list.sort((a, b) => a.to - b.to); let y = headroom + 4; for (const t of list) { t.want = Math.max(y, t.to - 60); y = t.want + 36; }
      y = h - 96; for (const t of [...list].reverse()) { t.want = Math.min(y, t.want); y = t.want - 36; }
    }
    for (const t of list) {
      t.w = t.w || t.b.offsetWidth; t.y = t.y === null || view === 'head' ? t.want : t.y + (t.want - t.y) * k; const px = t.right ? w - t.w - 12 : 12, ex = t.right ? px : px + t.w;
      t.b.style.transform = `translate(${px}px,${t.y.toFixed(1)}px)`; d += `M${ex} ${(t.y + 14).toFixed(1)}L${t.x.toFixed(1)} ${t.to.toFixed(1)}`; p += `M${(t.x - 4).toFixed(1)} ${t.to.toFixed(1)}a4 4 0 1 0 8 0a4 4 0 1 0-8 0`;
    }
  }
  lines.setAttribute('d', d); dots.setAttribute('d', p);
}
function size() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); headroom = $('views').offsetTop + $('views').offsetHeight + 6; tb.tags.forEach(t => { t.w = 0; }); }
function introduce() { if (calmMotion) say('Select a demonstration.'); else setTimeout(() => { if (!S.busy && !active) start('deliver'); }, 1300); }
const demo = window.demo = { start, send, draw, simulate, goView, openTable, useSet, setInside, cam, orbit, built, drops, CASES, info: () => gl.info.render };
openTable('dining'); setInside(0); size(); cam.position.set(9, 9, 17); goView('room'); if (document.fonts) document.fonts.ready.then(size);
new ResizeObserver(() => { size(); if (view && view !== 'head' && !tween) goView(view); }).observe(stage);
$('wait').remove();
let slow = 0;
(function loop(now) {
  requestAnimationFrame(loop); const dt = clamp(((now || clock) - clock) / 1000, 0, 0.05); clock = now || clock;
  slow = dt > 0.024 ? slow + 1 : Math.max(0, slow - 1);
  if (slow > 45 && gl.getPixelRatio() > 1) { slow = 0; gl.setPixelRatio(Math.max(1, gl.getPixelRatio() * 0.8)); size(); }      // weak graphics: draw fewer pixels
  simulate(dt); draw(dt);
})();
introduce();
}
