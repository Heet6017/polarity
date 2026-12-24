// The working table without any drawing: control rules 100 times a second, magnet pull and friction 2000 times a second.
// Millimetres, seconds, newtons, grams. x left to right, y front (-) to back (+), z up from the table top.
import * as loops from './data/logic.js';
import { side, down } from './magnet.js';

export const NAMES = ['water', 'tea', 'medicine', 'spectacles', 'bowl', 'book', 'spare'];
const HOME = { water: [-302.5, 175.5], tea: [-167.5, 185.5], medicine: [-32.5, 175.5], spectacles: [97.5, 185.5], bowl: [287.5, 165.5], book: [287.5, -114.5], spare: [-302.5, -100] };
const EMPTY = { water: 178, tea: 178, medicine: 178, spectacles: 178, bowl: 290, book: 178, spare: 178 };      // g, replaced by the design's own weights
const MU = .24, G = 9.81, R = 45, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t), RAD = Math.PI / 180;
const grams = t => { const [v, u] = String(t || '0 g').split(' '); return v * (u === 'kg' ? 1000 : 1); }, mm = t => parseFloat(t);

// Functions of the rule language that remember their past
function memory() {
  const m = {};
  return { mod: (a, b) => a - b * Math.floor(a / b), rate: (k, v) => { const p = m[k] ?? v; m[k] = v; return (v - p) * 100; }, held: (k, v) => m[k] = v > 0 ? (m[k] || 0) + .01 : 0,
    smooth: (k, v, s) => m[k] = k in m ? m[k] + (v - m[k]) * (1 - Math.exp(-.01 / s)) : v, rose: (k, v) => { const p = m[k] || 0; m[k] = v; return v > 0 && !(p > 0) ? 1 : 0; }, since: (k, v) => m[k] = v > 0 ? 0 : (m[k] ?? 1e9) + .01 };
}

export function makeSim(play, info = {}) {
  const empty = { ...EMPTY, ...info.grams }, magZ = info.magZ ?? { bowl: 6.1 }, S = { time: 0, index: -1 }; let mem, acc = 0, last;
  const drop = c => { const a = c * RAD, x = 22 * Math.sin(a); return 492 - (425 + 22 * Math.cos(a)) - Math.sqrt(2025 - x * x); };

  function open(i) {
    const scene = play.scenes[i], props = { ...play.props }; for (const [k, v] of Object.entries(scene.props || {})) v ? props[k] = v : delete props[k];
    const vessels = { ...play.vessels }; for (const [k, v] of Object.entries(scene.vessels || {})) v ? vessels[k] = v : delete vessels[k];
    Object.assign(S, { index: i, scene, props, vessels, time: 0, runs: [], V: {}, I: {}, gy: -20, cx: 0, crank: 140, top: 0, cover: 0, buttons: 0, seen: 1, cut: null, message: 'Ask for anything', saying: null, sounds: [], pull: 0, spilled: 0, wave: 0, waveDir: 0, ml: vessels.glass_of_water ? 234 : 0 });
    for (const v of scene.vars || []) S.V[v] = 0; S.V.speed = info.speed ?? 220; mem = memory(); acc = 0; last = [];
    S.coasters = NAMES.map(n => ({ name: n, x: HOME[n][0], y: HOME[n][1], z: 0, vx: 0, vy: 0, two: n === 'bowl', hand: null, load: 0 })); S.by = Object.fromEntries(S.coasters.map(c => [c.name, c]));
    // free things: the weight and the cups. A cup rests on a coaster, the weight on the side table or on the book.
    S.free = {}; for (const [k, p] of Object.entries(props)) if (!p.on && !p.fixed) S.free[k] = { x: p.at[0], y: p.at[1], z: p.at[2] - 550, on: k.startsWith('cup_') ? ['tea', 'medicine', 'spectacles'][k.at(-1) - 1] : null, g: grams(p.grams), hand: null };
    for (const f of Object.values(S.free)) if (f.on) { const c = S.by[f.on]; f.dx = f.x - c.x; f.dy = f.y - c.y; f.dz = f.z; }
    for (const [k, p] of Object.entries(props)) if (p.on) { const c = S.by[p.on.split('.')[0]]; if (c) c.load += grams(p.grams); }
    if (vessels.glass_of_water) S.by.water.load += 234; if (vessels.glass_of_tea) S.by.tea.load += 96;
    // steps with a button start a group; the ones before the first button belong to the scene itself
    S.groups = []; let g = null; const first = []; for (const s of scene.steps) { if (s.button) S.groups.push(g = { name: s.button, t: s.t, steps: [] }); (g ? g.steps : first).push(s); }
    start({ name: '', t: 0, steps: first }); S.busy = Math.max(.1, ...first.map(s => s.t + s.for)); if (!scene.loop) S.crank = 0; read(); return S;
  }
  function start(g) {
    const left = g.steps.map(s => ({ s, at: s.t - g.t })), ask = left.find(a => a.s.set === 'ask' && a.s.to > 0);
    // a request is a short signal: clear it if the group itself does not
    if (ask && !left.some(a => a.s.set === 'ask' && a.s.to === 0)) left.push({ s: { set: 'ask', to: 0, for: .1 }, at: ask.at + .4 });
    S.runs.push({ g, t0: S.time, left });
  }
  // one press of a button. In the "Open it up" scene each move waits for the one before.
  S.press = k => { const g = S.groups[k]; if (!S.scene.loop && S.runs.length) { S.queue = k; return; } start(g); };
  S.play = () => { S.tour = { t0: S.time - Math.min(S.time, S.groups[0].t), k: 0 }; };
  S.stop = () => { S.tour = null; };
  S.ask = n => start({ name: '', t: 0, steps: [{ t: 0, for: .1, set: 'ask', to: n }] });

  const weightOn = k => Object.values(S.free).reduce((s, f) => s + (f.on === k && !f.hand ? f.g : 0), 0);
  function read() {
    const I = S.I; NAMES.forEach((n, k) => { const c = S.by[n]; I['s' + (k + 1)] = { x: c.x, y: c.y, z: c.z + (magZ[n] ?? magZ.water ?? 3.5) }; });
    I.mag = { x: S.cx, y: S.gy, z: -12.5 - drop(S.crank) }; I.w3 = I.w5 = 0; I.w6 = weightOn('book');
    for (const k of [1, 2, 3]) { const f = S.free['cup_' + k]; if (f) I['c' + (k + 1)] = { x: f.x, y: f.y, z: f.z - 36 }; }
  }
  function goal(s) {      // where a "carry" step ends: fixed, or measured from another thing
    if (typeof s.to[0] === 'string') { const n = s.to[0]; if (n === 'story_book') return { on: 'book', dx: s.to[1], dy: s.to[2], dz: 17 + s.to[3] }; return { on: n.split('.')[0], dx: s.to[1], dy: s.to[2], dz: 8.4 + s.to[3] }; }
    return { x: s.to[0], y: s.to[1], z: s.to[2] - (s.carry.endsWith('.stone') ? 558.4 : 550) };
  }
  function begin(r, a) {
    const { s } = a; a.on = true;
    if (s.push && !s.hand && s.push[0] !== 'cover' && r.g.name.startsWith('Bring')) S.saying = { text: r.g.name, until: S.time + 2.2 };
    if (s.set === 'shuf' && s.to) S.saying = { text: 'Mix the cups', until: S.time + 2 };
    if (s.change === 'top') a.from = S.seen;
    if (s.drive) { a.key = { 'gantry.carriage.crank_turn': 'crank', top_hinge: 'top', cover_hinge: 'cover', buttons: 'buttons' }[s.drive]; a.from = S[a.key]; }
    if (s.carry) { a.body = s.carry.endsWith('.stone') ? S.by[s.carry.split('.')[0]] : S.free[s.carry]; if (!a.body) { a.on = false; return; } a.from = { x: a.body.x, y: a.body.y, z: a.body.z }; a.body.hand = a; a.shown = s.hand !== false; }
  }
  function during(a, t) {
    const { s } = a, u = clamp(t / s.for, 0, 1);
    if (s.set) S.V[s.set] = s.to; if (s.change === 'top') S.seen = a.from + (s.opacity - a.from) * u; if (a.key) S[a.key] = a.from + (s.to - a.from) * ease(u);
    if (s.carry && a.body && a.body.hand === a) { const g = goal(s), c = g.on ? S.by[g.on] : null, q = c ? { x: c.x + g.dx, y: c.y + g.dy, z: c.z + g.dz } : g, e = ease(u), lift = (s.lift ?? 130) * Math.sin(Math.PI * u); a.body.x = a.from.x + (q.x - a.from.x) * e; a.body.y = a.from.y + (q.y - a.from.y) * e; a.body.z = a.from.z + (q.z - a.from.z) * e + lift; a.body.vx = a.body.vy = 0; if (u >= 1) a.end = g; }
  }
  function finish(a) {
    if (!a.body || a.body.hand !== a) return; const b = a.body, g = goal(a.s); b.hand = null;
    if (!b.name) { b.on = g.on || null; if (g.on) { b.dx = g.dx; b.dy = g.dy; b.dz = g.dz; } }
  }
  function tick() {
    const V = S.V, dt = .01;
    if (S.tour) { while (S.tour.k < S.groups.length && S.time - S.tour.t0 >= S.groups[S.tour.k].t) { if (!S.scene.loop && S.runs.length) break; start(S.groups[S.tour.k++]); } if (S.tour.k >= S.groups.length && !S.runs.length) S.tour = null; }
    for (const r of S.runs) { const t = S.time - r.t0; for (const a of r.left) { if (t < a.at - 1e-6) continue; if (!a.on && !a.done) { begin(r, a); if (!a.on) { a.done = true; continue; } } if (a.on) { during(a, t - a.at); if (t >= a.at + a.s.for + (a.s.carry ? a.s.hold || 0 : 0)) { finish(a); a.on = false; a.done = true; } } } r.left = r.left.filter(a => !a.done); }
    S.runs = S.runs.filter(r => r.left.length); if (S.queue !== undefined && !S.runs.length) { const k = S.queue; S.queue = undefined; S.press(k); }
    read(); let want = null;
    if (S.scene.loop) {
      const out = loops[S.scene.loop](V, S.I, mem, S.time, dt); want = { gy: out[0], cx: out[1], crank: out[2] }; let msg = S.message;
      S.scene.outputs.forEach((o, k) => { if (o.screen && out[k] > 0) msg = o.text; if (o.sound && out[k] > 0 && !(last[k] > 0)) S.sounds.push(o.sound); last[k] = out[k]; }); S.message = msg;
    }
    const n = 20, h = dt / n, bx = S.gy, ax = S.cx; let wvx = S.by.water.vx, wvy = S.by.water.vy;
    for (let k = 0; k < n; k++) {
      if (want) { const go = (key, v) => { S[key] += clamp(want[key] - S[key], -v * h, v * h); }; go('gy', 900); go('cx', 900); go('crank', 240); }
      const gap = 11 + drop(S.crank); let near = 0;
      for (const c of S.coasters) {
        if (c.hand || c.z > 1 || c.z < -1 || Math.abs(c.x) > 440 || Math.abs(c.y) > 315) continue;
        const dx = S.cx - c.x, dy = S.gy - c.y, d = Math.hypot(dx, dy), L = d < 90 ? side(gap, d, c.two) : 0, P = d < 90 ? down(gap, d, c.two) : 0, kg = (empty[c.name] + c.load + (c.name === 'book' ? weightOn('book') : 0)) / 1000; near = Math.max(near, Math.hypot(L, P));
        if (d > .001) { c.vx += L * dx / d / kg * 1000 * h; c.vy += L * dy / d / kg * 1000 * h; }
        const v = Math.hypot(c.vx, c.vy), f = MU * Math.max(0, kg * G + P) / kg * 1000 * h, q = v > f ? (v - f) / v * (1 - .8 * h) : 0; c.vx *= q; c.vy *= q; c.x += c.vx * h; c.y += c.vy * h;
      }
      S.pull = near;
      for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) {       // discs that touch push each other
        const a = S.coasters[i], b = S.coasters[j]; if (Math.abs(a.z - b.z) > 8) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= 2 * R || d < .01) continue;
        const nx = dx / d, ny = dy / d, wa = a.hand ? 0 : 1, wb = b.hand ? 0 : 1; if (!(wa + wb)) continue; const o = (2 * R - d) / (wa + wb); a.x -= nx * o * wa; a.y -= ny * o * wa; b.x += nx * o * wb; b.y += ny * o * wb;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rel < 0) { const p = -rel / (wa + wb); a.vx -= p * nx * wa; a.vy -= p * ny * wa; b.vx += p * nx * wb; b.vy += p * ny * wb; }
      }
    }
    for (const f of Object.values(S.free)) if (f.on && !f.hand) { const c = S.by[f.on]; f.x = c.x + f.dx; f.y = c.y + f.dy; f.z = c.z + f.dz; }
    S.speedNow = { y: (S.gy - bx) / dt, x: (S.cx - ax) / dt, crank: want ? Math.abs(want.crank - S.crank) : 0 };
    // the wave in the glass: height from the control rules, direction from the glass itself; what passes the rim is spilled
    const w = S.by.water; if (S.vessels.glass_of_water) { const v = Math.hypot(w.vx, w.vy); if (v > 15) S.waveDir = Math.atan2(w.vy, w.vx); const lean = V.dp ?? 0; S.wave = lean; const over = Math.abs(lean) - S.rim(); if (over > 0) { const out = Math.min(S.ml, over * 32 * 32 * .9 * dt * 9 / 1000); S.ml -= out; S.spilled += out; w.load -= out; } }
    S.time += dt;
  }
  S.rim = () => 80.2 - 2.2 - S.ml * 1000 / (Math.PI * 31.8 ** 2);
  S.step = dt => { acc = Math.min(acc + dt, .12); while (acc >= .01) { acc -= .01; tick(); } };
  S.open = open; S.tick = tick; S.setSpeed = v => { info.speed = v; S.V.speed = v; }; S.gap = () => 11 + drop(S.crank); return S;
}
