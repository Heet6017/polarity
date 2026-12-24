// "Try it": the five scenes of the design, run by its own control rules. Click an object to ask for it, or drag it.
import * as THREE from 'three';
import { play } from './data/play.js';
import { makeSim, NAMES } from './sim.js';
import { makeProp, makeLiquid, makeScreen } from './props.js';
import { h, slider, toggle } from './stage.js';

const ASK = { water: 1, tea: 2, medicine: 3, spectacles: 4, bowl: 5, book: 6 }, TOP = 558;
function blur(w, d, spread, dark) {
  const c = document.createElement('canvas'), k = 256 / Math.max(w + 2 * spread, d + 2 * spread); c.width = (w + 2 * spread) * k; c.height = (d + 2 * spread) * k; const g = c.getContext('2d'); g.shadowColor = `rgba(30,18,8,${dark})`; g.shadowBlur = spread * k * .9; g.shadowOffsetX = 2000; g.fillRect(spread * k - 2000, spread * k, w * k, d * k);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w + 2 * spread, d + 2 * spread), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.renderOrder = 1; return m;
}

export function playView({ stage, table, panel, tools, say, teak }) {
  const grams = Object.fromEntries(NAMES.map(n => [n, table.bodies.filter(b => b.group === n).reduce((s, b) => s + b.grams, 0)])), S = makeSim(play, { speed: parseFloat(play.sliders[0].value), grams });
  const root = new THREE.Group(), puddle = new THREE.Group(); root.visible = false; stage.scene.add(root); root.add(puddle);
  let objs = [], fluids = {}, screen = null, running = false, scene = 0, inside, out = {}, sceneButtons = [], playButton, puddleAt = null, wet = 0, sound = null, hum = null, muted = false;

  // ---- sound ----
  function audio() { if (sound || muted) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return; sound = new A(); const o = sound.createOscillator(), f = sound.createBiquadFilter(), g = sound.createGain(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0; o.connect(f).connect(g).connect(sound.destination); o.start(); hum = { o, g }; }
  function chime(name) { if (!sound || muted) return; for (const n of play.sounds[name] || []) { const o = sound.createOscillator(), g = sound.createGain(), t = sound.currentTime + n.t[0]; o.type = n.wave; o.frequency.value = n.hz; g.gain.setValueAtTime(n.level[0], t); g.gain.linearRampToValueAtTime(n.level[1], t + n.for); o.connect(g).connect(sound.destination); o.start(t); o.stop(t + n.for + .02); } }

  // ---- things in the scene ----
  function clear() { for (const o of objs) { root.remove(o.obj); o.obj.traverse(q => { if (q.isMesh) { q.geometry.dispose(); q.material.map && q.material.map !== teak && q.material.map.dispose(); q.material.dispose(); } }); } objs = []; fluids = {}; screen = null; dry(); }
  function dry() { puddle.children.slice().forEach(m => { puddle.remove(m); m.geometry.dispose(); }); puddleAt = null; wet = 0; }
  function build() {
    clear();
    for (const [k, p] of Object.entries(S.props)) {
      if (k === 'side_table' && stage.look === 'room') continue;                 // the room already has it, with its real shadow
      const obj = makeProp(p, teak), o = { k, p, obj }; if (p.on) o.on = p.on.split('.')[0]; else if (S.free[k]) o.free = S.free[k]; else obj.position.set(...p.at);
      if (S.vessels[k]) { const w = S.vessels[k], tea = !!w.milky, look = tea ? new THREE.MeshPhysicalMaterial({ color: w.color, roughness: .18, clearcoat: .6 }) : new THREE.MeshPhysicalMaterial({ color: '#6fbfdb', roughness: .02, transparent: true, opacity: .6, depthWrite: false, side: THREE.DoubleSide, clearcoat: 1 }); look.side = THREE.DoubleSide; const f = makeLiquid(p.shapes[0], parseFloat(w.volume), look); obj.add(f.mesh); fluids[k] = f; }
      if (k === 'display') { screen = makeScreen(); obj.inner.add(screen.mesh); }
      if (k === 'seat') { const b = blur(380, 340, 110, .75); b.position.set(0, 0, 15); obj.add(b); }
      obj.traverse(q => { q.userData.k = k; }); root.add(obj); objs.push(o);
    }
  }
  const smooth = new THREE.MeshPhysicalMaterial({ color: '#cfe6ee', roughness: .03, transparent: true, opacity: .32, clearcoat: 1, depthWrite: false });
  function show() {
    const P = table.pose; P.gy = S.gy; P.cx = S.cx; P.crank = S.crank; P.top = S.top; P.cover = S.cover; P.buttons = S.buttons; P.onLid = false; for (const c of S.coasters) Object.assign(P.coasters[c.name], { x: c.x, y: c.y, z: Math.max(0, c.z) });
    if (Math.abs(table.ghost - S.seen) > .001) { table.setTop(S.seen); inside?.put(S.seen < .9); } table.update();
    for (const o of objs) { if (o.on) { const c = S.by[o.on]; o.obj.position.set(c.x + o.p.at[0], c.y + o.p.at[1], TOP + c.z + o.p.at[2]); } else if (o.free) o.obj.position.set(o.free.x, o.free.y, 550 + o.free.z); }
    const w = fluids.glass_of_water; if (w) { const gone = w.ml - S.ml; if (gone > .01) w.spill(gone); w.draw(S.wave, S.waveDir); }
    if (S.spilled - wet > 1.2) { const c = S.by.water, r = 9 + Math.sqrt(S.spilled - wet) * 6, a = S.waveDir, m = new THREE.Mesh(new THREE.CircleGeometry(r, 28), smooth); wet = S.spilled; if (puddle.children.length < 70) { m.position.set(c.x + Math.cos(a) * 56, c.y + Math.sin(a) * 56, 550.3 + puddle.children.length * .004); m.scale.y = .8; m.rotation.z = a; m.renderOrder = 5; puddle.add(m); } }
    screen?.say(S.message);
    const said = S.saying && S.time < S.saying.until ? `“${S.saying.text}”` : S.scene.loop ? S.message : ''; say(said);
    const put = (k, t) => { if (out[k] && out[k].textContent !== t) out[k].textContent = t; };
    put('Magnet pull', S.pull.toFixed(1) + ' N'); put('Magnet gap', S.gap().toFixed(0) + ' mm'); put('Water wave', Math.abs(S.wave).toFixed(1) + ' mm'); put('Water left', S.ml.toFixed(0) + ' ml'); put('Top', S.top.toFixed(0) + '°'); put('Bottom cover', S.cover.toFixed(0) + '°');
  }
  function tick(dt) {
    S.step(dt); for (const s of S.sounds.splice(0)) chime(s); if (hum) { const v = S.speedNow ? Math.hypot(S.speedNow.x, S.speedNow.y) : 0, on = !muted && v > 4; hum.g.gain.setTargetAtTime(on ? .012 : 0, sound.currentTime, .04); if (on) hum.o.frequency.setTargetAtTime(40 + v * .55, sound.currentTime, .05); }
    show(); if (playButton) playButton.put(!!S.tour); return true;
  }

  // ---- panel ----
  function cup(side) { const v = new THREE.Vector3(), list = [1, 2, 3].map(k => { const f = S.free['cup_' + k]; return { k, x: v.set(f.x, f.y, 600).project(stage.camera).x }; }).sort((a, b) => a.x - b.x); lift(list[side].k); }
  const lift = k => { audio(); const g = S.groups.findIndex(g => g.steps.some(s => s.carry === 'cup_' + k && s.hold) && g.name.startsWith('Lift')); if (g >= 0) S.press(g); };
  function openScene(i) {
    S.stop();
    scene = i; S.open(i); table.setTop(1); build(); sceneButtons.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); const cam = S.scene.camera || play.camera; stage.go({ at: cam.at, from: cam.from, span: cam.span }, !running); actions(); running = true; tick(0);
  }
  const box = h('div', { className: 'stack' }), read = h('dl');
  function actions() {
    const names = S.groups.map(g => g.name); inside = names.includes('See inside') ? toggle('See inside', false, on => { S.press(names.indexOf(on ? 'See inside' : 'Solid top')); }) : null; const calmWater = names.includes('Anti-spill off') ? toggle('Anti-spill', true, on => S.press(names.indexOf(on ? 'Anti-spill on' : 'Anti-spill off'))) : null;
    const list = names.map((n, k) => ['See inside', 'Solid top', 'Anti-spill off', 'Anti-spill on', 'Lift this cup'].includes(n) ? null : h('button', { type: 'button', onclick: () => { audio(); S.stop(); S.press(k); } }, n));
    if (names.includes('Lift this cup')) ['Lift the left cup', 'Lift the middle cup', 'Lift the right cup'].forEach((n, k) => list.push(h('button', { type: 'button', onclick: () => cup(k) }, n)));
    box.replaceChildren(...list.filter(Boolean)); tools.replaceChildren(...[inside, calmWater, playButton = toggle('Play all', false, on => { audio(); on ? S.play() : S.stop(); }), h('button', { type: 'button', onclick: () => openScene(scene) }, 'Start again'), toggle('Sound', !muted, on => { muted = !on; if (on) audio(); })].filter(Boolean));
    if (calmWater) S.antiSpill = calmWater;
    const rows = (S.scene.readouts || play.readouts).map(r => r.name); if (S.vessels.glass_of_water && S.scene.loop) rows.push('Water left'); out = {}; read.replaceChildren(...rows.flatMap(n => [h('dt', {}, n), out[n] = h('dd', {}, '')]));
    glide.hidden = !S.scene.loop; hint.textContent = S.scene.loop === 'loop0' ? 'You can also click an object to ask for it, or drag it with your finger or mouse. The table finds it again.' : S.scene.loop ? 'Follow the ball, then click a cup to lift it.' : 'The top and the bottom open so that every part can be repaired.';
  }
  const hint = h('p', { className: 'soft small' });
  function open() {
    stage.setLook('room'); root.visible = true; running = false;
    sceneButtons = play.scenes.map((s, i) => h('button', { type: 'button', onclick: () => { audio(); openScene(i); } }, s.title));
    panel.replaceChildren(h('section', {}, h('h2', {}, 'Try it'), h('div', { className: 'row' }, sceneButtons)), h('section', {}, box, hint), h('section', {}, h('h3', {}, 'Live values'), read, glide = slider('Glide speed', 80, 300, 10, S.V?.speed ?? 220, v => v + ' mm/s', v => S.setSpeed(v))), h('p', { className: 'soft small' }, 'The motion uses the control rules of the design, with calculated magnet pull, friction and water movement. Nothing is measured on a real table yet.'));
    openScene(scene);
  }
  function close() { S.stop(); root.visible = false; say(''); if (hum) hum.g.gain.setTargetAtTime(0, sound.currentTime, .03); table.setTop(1); for (const n of NAMES) Object.assign(table.pose.coasters[n], { ...table.home[n], z: 0 }); }

  // ---- click to ask, drag to push ----
  let grab = null, glide = null; const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -TOP), hit = new THREE.Vector3();
  function what(e) { const ray = stage.rayAt(e), a = ray.intersectObjects(objs.map(o => o.obj), true).find(q => q.object.userData.k), b = table.pick(ray), k = a && (!b || a.distance < ray.ray.origin.distanceTo(b.point) + 1) ? a.object.userData.k : null; if (k) { const o = objs.find(o => o.k === k); return { k, name: o.on || null }; } return b && NAMES.includes(b.body.group) ? { name: b.body.group } : null; }
  function down(e) {
    if (e.button > 0 || !S.scene.loop) return; const w = what(e); if (!w) return; if (w.k?.startsWith('cup_')) { grab = { cup: +w.k.at(-1), x: e.clientX, y: e.clientY }; return; } if (!w.name) return; const c = S.by[w.name], ray = stage.rayAt(e); if (!ray.ray.intersectPlane(plane, hit)) return;
    grab = { c, x: e.clientX, y: e.clientY, dx: c.x - hit.x, dy: c.y - hit.y, id: e.pointerId }; stage.controls.enabled = false;
  }
  function move(e) {
    if (!grab?.c) return; if (!grab.on && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 6) return; if (!grab.on) { grab.on = true; grab.c.hand = 'you'; S.stop(); }
    const ray = stage.rayAt(e); if (ray.ray.intersectPlane(plane, hit)) { grab.c.x = THREE.MathUtils.clamp(hit.x + grab.dx, -388, 388); grab.c.y = THREE.MathUtils.clamp(hit.y + grab.dy, -262, 262); grab.c.vx = grab.c.vy = 0; }
  }
  function up(e) {
    if (!grab) return; stage.controls.enabled = true; const g = grab, still = Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6; grab = null; if (g.cup) { if (still) lift(g.cup); return; }
    if (g.on) { g.c.hand = null; return; } if (S.scene.loop === 'loop0' && ASK[g.c.name] && e.type !== 'pointercancel') { audio(); S.stop(); S.ask(ASK[g.c.name]); }
  }
  return { id: 'play', name: 'Try it', open, close, tick, down, move, up, sim: S };
}
