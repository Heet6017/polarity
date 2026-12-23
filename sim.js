// Polarity: machine physics. Millimetres, seconds, newtons, kilograms. No drawing in here.
// x runs left to right 0..W, z runs back to front 0..D (the user sits at the front).
const JT = (() => {
  const EDGE = 75, SAFE = 115, R = 45, SPACE = 100, CLEAR = R + 8, DROP = 34, G = 9.81;
  const SKIN = 5;                  // mm added to the ply: 1 laminate on each side, 1 felt, 2 air under the top
  const CRANK = 17, ROD = 45;      // slider-crank that lifts the magnet, mm
  // Assumed values: measure these on the real table
  const MU0 = 0.24, MUV = 5e-5;    // felt on laminate: friction at rest, and its rise per mm/s
  const PLY_E = 6e9;               // Pa, bending stiffness of plywood averaged over both directions
  const LAM_E = 9e9;               // Pa, bending stiffness of 1 mm laminate, glued to both sides
  const HEAD_KG = 0.45, GANTRY_KG = 1.2, PLATE_KG = 0.12, ROLL = 1, ROTOR = 5.4e-6;      // moving masses, rolling drag (N), motor rotor inertia (kg m2)
  // Force between the carriage magnet (30x5 mm) and a coaster magnet (25x5 mm), N42.
  // Calculated with the magnetic charge model. L = sideways pull, P = downward pull.
  const MAG = {
    G: [4, 6, 8, 10, 12, 14, 17, 20, 25, 30, 35, 40],           // gap in mm; columns are 0, 2 .. 32 mm sideways
    L: [
      [0, 5.34, 10.14, 13.68, 15.8, 16.77, 16.91, 16.45, 15.53, 14.19, 12.45, 10.29, 7.71, 4.92, 2.4, 0.64, -0.32],
      [0, 3.77, 7.16, 9.84, 11.67, 12.7, 13.07, 12.9, 12.28, 11.28, 9.94, 8.28, 6.41, 4.47, 2.71, 1.36, 0.46],
      [0, 2.72, 5.2, 7.24, 8.74, 9.68, 10.12, 10.11, 9.71, 8.99, 7.98, 6.76, 5.39, 4, 2.72, 1.67, 0.9],
      [0, 2, 3.85, 5.42, 6.62, 7.43, 7.86, 7.93, 7.69, 7.19, 6.45, 5.55, 4.55, 3.53, 2.58, 1.77, 1.13],
      [0, 1.5, 2.9, 4.11, 5.07, 5.74, 6.13, 6.25, 6.12, 5.77, 5.24, 4.59, 3.85, 3.1, 2.38, 1.75, 1.22],
      [0, 1.14, 2.21, 3.15, 3.91, 4.47, 4.81, 4.94, 4.88, 4.65, 4.28, 3.8, 3.26, 2.7, 2.16, 1.66, 1.23],
      [0, 0.77, 1.5, 2.15, 2.69, 3.11, 3.38, 3.51, 3.51, 3.4, 3.18, 2.89, 2.55, 2.18, 1.82, 1.47, 1.16],
      [0, 0.53, 1.04, 1.5, 1.89, 2.19, 2.41, 2.53, 2.56, 2.51, 2.38, 2.21, 1.99, 1.75, 1.51, 1.27, 1.04],
      [0, 0.3, 0.59, 0.85, 1.08, 1.27, 1.41, 1.5, 1.54, 1.54, 1.5, 1.43, 1.33, 1.21, 1.09, 0.95, 0.83],
      [0, 0.18, 0.35, 0.5, 0.64, 0.76, 0.85, 0.92, 0.96, 0.98, 0.97, 0.94, 0.9, 0.84, 0.78, 0.7, 0.63],
      [0, 0.11, 0.21, 0.31, 0.4, 0.47, 0.53, 0.58, 0.62, 0.64, 0.64, 0.63, 0.62, 0.59, 0.56, 0.52, 0.47],
      [0, 0.07, 0.13, 0.2, 0.25, 0.3, 0.35, 0.38, 0.41, 0.42, 0.43, 0.43, 0.43, 0.42, 0.4, 0.38, 0.36]],
    P: [
      [36.65, 35.72, 32.91, 28.63, 23.77, 18.95, 14.43, 10.26, 6.46, 3.02, -0.05, -2.65, -4.59, -5.59, -5.5, -4.66, -3.64],
      [27.5, 26.86, 25.01, 22.22, 18.91, 15.42, 11.98, 8.72, 5.7, 2.96, 0.56, -1.42, -2.86, -3.67, -3.83, -3.51, -2.96],
      [20.97, 20.54, 19.29, 17.39, 15.06, 12.51, 9.91, 7.39, 5.01, 2.86, 0.98, -0.56, -1.7, -2.39, -2.66, -2.59, -2.33],
      [16.22, 15.92, 15.06, 13.72, 12.04, 10.16, 8.19, 6.25, 4.4, 2.71, 1.23, 0.01, -0.91, -1.51, -1.82, -1.89, -1.8],
      [12.7, 12.49, 11.87, 10.91, 9.68, 8.27, 6.79, 5.29, 3.85, 2.52, 1.35, 0.38, -0.37, -0.9, -1.22, -1.36, -1.36],
      [10.05, 9.9, 9.45, 8.74, 7.83, 6.77, 5.64, 4.48, 3.36, 2.32, 1.39, 0.6, -0.02, -0.48, -0.78, -0.95, -1.01],
      [7.19, 7.1, 6.81, 6.35, 5.75, 5.06, 4.29, 3.51, 2.73, 2, 1.34, 0.77, 0.29, -0.07, -0.34, -0.51, -0.61],
      [5.24, 5.18, 4.99, 4.69, 4.29, 3.82, 3.3, 2.76, 2.22, 1.7, 1.23, 0.81, 0.45, 0.16, -0.07, -0.23, -0.34],
      [3.21, 3.18, 3.08, 2.92, 2.71, 2.46, 2.18, 1.88, 1.57, 1.28, 1, 0.74, 0.51, 0.32, 0.15, 0.03, -0.07],
      [2.04, 2.03, 1.97, 1.89, 1.77, 1.63, 1.47, 1.3, 1.13, 0.95, 0.78, 0.62, 0.48, 0.35, 0.23, 0.14, 0.06],
      [1.35, 1.34, 1.31, 1.26, 1.19, 1.11, 1.02, 0.92, 0.82, 0.71, 0.6, 0.5, 0.41, 0.32, 0.24, 0.17, 0.11],
      [0.92, 0.91, 0.9, 0.87, 0.83, 0.78, 0.72, 0.66, 0.6, 0.53, 0.47, 0.4, 0.34, 0.28, 0.22, 0.18, 0.13]]
  };

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  // Bilinear lookup. Past the table the force fades: with the fourth power of the gap, and quickly to the side.
  function look(T, gap, d) {
    const far = (gap > 40 ? (40 / gap) ** 4 : 1) * (d > 32 ? Math.exp((32 - d) / 9) : 1);
    gap = clamp(gap, 4, 40); d = clamp(d, 0, 32);
    let i = 0; while (i < MAG.G.length - 2 && MAG.G[i + 1] < gap) i++;
    const u = (gap - MAG.G[i]) / (MAG.G[i + 1] - MAG.G[i]);
    const j = Math.min(15, Math.floor(d / 2)), v = d / 2 - j;
    const row = r => r[j] * (1 - v) + r[j + 1] * v;
    return far * (row(T[i]) * (1 - u) + row(T[i + 1]) * u);
  }
  const side = (gap, d) => look(MAG.L, gap, d), down = (gap, d) => look(MAG.P, gap, d);
  const mu = v => MU0 + MUV * v;
  // Largest payload (kg) the magnet can move at acceleration a (mm/s^2) and speed v (mm/s)
  function maxLoad(gap, a, v = 220) {
    let m = 0;
    for (let d = 2; d <= 18; d += 0.25) m = Math.max(m, (side(gap, d) - mu(v) * down(gap, d)) / (mu(v) * G + a / 1000));
    return m;
  }
  // How far the magnet must lead the coaster to give it speed v and acceleration a; null when no lead is enough
  function lead(gap, kg, v, a) {
    let last = -1e9;
    for (let d = 0; d <= 18; d += 0.5) {
      const spare = side(gap, d) - mu(v) * (kg * G + down(gap, d)) - kg * a / 1000;
      if (spare >= 0) return d ? d - 0.5 * spare / (spare - last) : 0;
      last = spare;
    }
    return null;
  }
  // First sideways mode of a liquid in an upright cylinder (linear theory), with laminar wall damping
  function slosh({ R, h }) {
    const r = R / 1000, k = 1.841;
    return { w: Math.sqrt(k * G / r * Math.tanh(k * h / R)), zeta: 0.79 * Math.sqrt(1e-6 / (r ** 1.5 * Math.sqrt(G))) };
  }
  // Thickness of bare ply (mm) that bends as little as ply of thickness t with 1 mm laminate on both sides
  const stiff = t => Math.cbrt(t ** 3 + LAM_E / PLY_E * ((t + 2) ** 3 - t ** 3));
  // Bending of a simply supported rectangular plate under point loads (Navier series). Returns mm at p.
  function sag(p, loads, W, D, thick) {
    const a = W / 1000, b = D / 1000, B = PLY_E * (thick / 1000) ** 3 / (12 * (1 - 0.3 ** 2));
    let w = 0;
    for (let m = 1; m <= 7; m++) for (let n = 1; n <= 7; n++) {
      let q = 0; for (const l of loads) q += l.N * Math.sin(m * Math.PI * l.x / W) * Math.sin(n * Math.PI * l.z / D);
      w += q * Math.sin(m * Math.PI * p.x / W) * Math.sin(n * Math.PI * p.z / D) / (m * m / (a * a) + n * n / (b * b)) ** 2;
    }
    return w * 4 / (Math.PI ** 4 * a * b * B) * 1000;
  }

  function ruler(pts) {
    const s = [0];
    for (let k = 1; k < pts.length; k++) s.push(s[k - 1] + dist(pts[k - 1], pts[k]));
    const len = s[s.length - 1];
    const at = d => {
      d = clamp(d, 0, len);
      let k = 1; while (k < pts.length - 1 && s[k] < d) k++;
      const u = (d - s[k - 1]) / ((s[k] - s[k - 1]) || 1), a = pts[k - 1], b = pts[k] || a;
      return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u };
    };
    // the same path with its corners rounded: the average over up to 24 mm on both sides
    const soft = d => {
      d = clamp(d, 0, len);
      const w = Math.min(24, d, len - d) / 3, c = { x: 0, z: 0 };
      for (let k = -3; k <= 3; k++) { const p = at(d + k * w); c.x += p.x / 7; c.z += p.z / 7; }
      return c;
    };
    const dir = d => { d = clamp(d, 6, len - 6); const a = soft(d - 6), b = soft(d + 6), l = dist(a, b) || 1; return { x: (b.x - a.x) / l, z: (b.z - a.z) / l }; };
    const bend = () => {                                 // smallest radius of the rounded path, from circles through three points
      let r = 1e9;
      for (let d = 14; d < len - 14; d += 7) {
        const a = soft(d - 14), b = soft(d), c = soft(d + 14), area = Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) / 2;
        if (area > 0.01) r = Math.min(r, dist(a, b) * dist(b, c) * dist(a, c) / 4 / area);
      }
      return r;
    };
    return { len, at, soft, dir, bend };
  }
  // Jerk-limited motion: a trapezoid speed profile averaged over tj seconds. at(t) gives distance, speed, acceleration.
  function profile(len, v, a, tj) {
    const vm = Math.min(v, Math.sqrt(len * a)) || 1, ta = vm / a, tc = Math.max(0, len / vm - ta), T = 2 * ta + tc;
    const s = t => t <= 0 ? 0 : t < ta ? a * t * t / 2 : t < ta + tc ? vm * (t - ta / 2) : t < T ? len - a * (T - t) ** 2 / 2 : len;
    const sp = t => t <= 0 || t >= T ? 0 : t < ta ? a * t : t < ta + tc ? vm : a * (T - t);
    const I = t => {                                   // running integral of s
      if (t <= 0) return 0;
      const q = Math.min(t, ta); let w = a * q ** 3 / 6;
      if (t > ta) { const u = Math.min(t, ta + tc); w += vm * ((u * u - ta * ta) / 2 - ta / 2 * (u - ta)); }
      if (t > ta + tc) { const u = Math.min(t, T); w += len * (u - ta - tc) - a / 6 * ((T - ta - tc) ** 3 - (T - u) ** 3); }
      return t > T ? w + len * (t - T) : w;
    };
    return { T: T + tj, up: ta + tj, at: t => ({ s: (I(t) - I(t - tj)) / tj, v: (s(t) - s(t - tj)) / tj, a: (sp(t) - sp(t - tj)) / tj }) };
  }

  function create(on = {}, cfg = {}) {
    const W = cfg.W || 1000, D = cfg.D || 700, fixed = cfg.fixed || [];
    const S = {
      W, D, fixed, objs: [], mag: { x: EDGE, z: EDGE, lift: 0, vx: 0, vz: 0 }, crank: Math.PI, carrying: null, track: null, step: 'idle', path: null, busy: false,
      top: 6, extra: 0, speed: 220, accel: 1200, calm: true, guard: true,
      rise: 0, peak: 0, spilled: 0, belt: { a: 0, b: 0 }, rpm: { a: 0, b: 0 }, torque: { a: 0, b: 0 }, servo: 0, sag: 0, force: 0, lag: 0, t: 0
    };
    let gen = null, sagAt = 0;
    const acc = { x: 0, z: 0 };
    const say = (step, text) => { S.step = step; if (on.step) on.step(step, text); };
    const note = text => { if (on.note) on.note(text); };
    const get = id => S.objs.find(o => o.id === id);
    const others = o => S.objs.filter(p => p !== o && !p.held);
    const off = (p, f) => Math.hypot(Math.max(f.x0 - p.x, 0, p.x - f.x1), Math.max(f.z0 - p.z, 0, p.z - f.z1));     // distance to a fixed rectangle
    const open = p => fixed.every(f => off(p, f) >= CLEAR);
    const gap = () => S.top + SKIN - Math.min(S.sag, 1.9) + (1 - S.mag.lift) * DROP;
    const kg = o => (o.g + S.extra) / 1000;
    S.limit = (a = S.accel) => maxLoad(S.top + SKIN, a, S.speed);
    S.get = get; S.gap = gap; S.open = open;

    // Path planning: A* on a 20 mm grid, then straightened and rounded
    const C = 20, NX = Math.floor((W - 2 * EDGE) / C) + 1, NZ = Math.floor((D - 2 * EDGE) / C) + 1;
    const cell = p => [clamp(Math.round((p.x - EDGE) / C), 0, NX - 1), clamp(Math.round((p.z - EDGE) / C), 0, NZ - 1)];
    const node = (i, j) => ({ x: EDGE + i * C, z: EDGE + j * C });
    function plan(from, to, rest) {
      const obs = rest.map(o => ({ x: o.x, z: o.z, r: Math.min(SPACE, dist(from, o) - 1, dist(to, o) - 1) }));
      const walls = fixed.map(f => ({ f, r: Math.min(CLEAR, off(from, f) - 1, off(to, f) - 1) }));
      const free = p => obs.every(o => dist(p, o) >= o.r) && walls.every(w => off(p, w.f) >= w.r);
      const clear = (a, b) => {
        const n = Math.max(1, Math.ceil(dist(a, b) / 6));
        for (let k = 0; k <= n; k++) if (!free({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n })) return false;
        return true;
      };
      if (clear(from, to)) return [from, to];
      const [si, sj] = cell(from), [gi, gj] = cell(to), id = (i, j) => j * NX + i;
      const cost = new Float64Array(NX * NZ).fill(Infinity), prev = new Int32Array(NX * NZ).fill(-1), done = new Uint8Array(NX * NZ);
      const f = n => cost[n] + Math.hypot(n % NX - gi, Math.floor(n / NX) - gj);
      cost[id(si, sj)] = 0;
      const list = [id(si, sj)];
      while (list.length) {
        let b = 0;
        for (let k = 1; k < list.length; k++) if (f(list[k]) < f(list[b])) b = k;
        const n = list.splice(b, 1)[0];
        if (done[n]) continue;
        done[n] = 1;
        const i = n % NX, j = Math.floor(n / NX);
        if (i === gi && j === gj) break;
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
          const a = i + di, c = j + dj;
          if ((!di && !dj) || a < 0 || c < 0 || a >= NX || c >= NZ) continue;
          const m = id(a, c);
          if (done[m] || (!free(node(a, c)) && m !== id(gi, gj))) continue;
          const w = cost[n] + Math.hypot(di, dj);
          if (w < cost[m]) { cost[m] = w; prev[m] = n; list.push(m); }
        }
      }
      if (cost[id(gi, gj)] === Infinity) return null;
      const raw = [to];
      for (let n = prev[id(gi, gj)]; n >= 0 && n !== id(si, sj); n = prev[n]) raw.unshift(node(n % NX, Math.floor(n / NX)));
      raw.unshift(from);
      let pts = [from];
      for (let k = 0; k < raw.length - 1;) {
        let m = raw.length - 1;
        while (m > k + 1 && !clear(raw[k], raw[m])) m--;
        if (m === k + 1 && !clear(raw[k], raw[m])) return null;
        pts.push(raw[m]); k = m;
      }
      for (let pass = 0; pass < 4; pass++) {             // Chaikin corner rounding
        const q = [pts[0]];
        for (let k = 0; k < pts.length - 1; k++) {
          const a = pts[k], b = pts[k + 1], mix = t => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
          if (k > 0) q.push(mix(0.25));
          if (k < pts.length - 2) q.push(mix(0.75));
        }
        q.push(pts[pts.length - 1]);
        if (q.every((p, k) => !k || clear(q[k - 1], p))) pts = q; else break;
      }
      return pts;
    }

    function* wait(t) { while ((t -= yield) > 0); }
    // Slider-crank: the servo turns half a turn, the magnet plate rises 30 mm
    const fall = q => CRANK + ROD - CRANK * Math.cos(q) - Math.sqrt(ROD ** 2 - (CRANK * Math.sin(q)) ** 2);      // mm below the top position
    function* servo(up, full = 0.6) {      // up: 0 to 1 of the half turn, full: seconds for a whole half turn
      const goal = (1 - up) * Math.PI, from = S.crank, T = full * Math.abs(goal - from) / Math.PI;      // MG996R at 4.8 V: 0.17 to 0.19 s per 60 degrees
      let t = 0;
      while (t < T) {
        t += yield;
        S.crank = from + (goal - from) * (1 - Math.cos(Math.PI * Math.min(1, t / T))) / 2; S.mag.lift = 1 - fall(S.crank) / DROP;
        const near = S.objs.filter(p => !p.held).sort((a, b) => dist(a, S.mag) - dist(b, S.mag))[0];
        const pull = near ? down(gap(), dist(near, S.mag)) : 0;                        // the coaster pulls the plate up, its own weight pulls it down
        S.servo = Math.abs(pull - PLATE_KG * G) * Math.abs(fall(S.crank + 0.001) - fall(S.crank)) / 0.001 / 1000;
      }
      S.crank = goal; S.mag.lift = 1 - fall(goal) / DROP; S.servo = 0;
    }
    function* travel(p, v = 420) {
      const r = ruler([{ x: S.mag.x, z: S.mag.z }, p]);
      if (r.len < 0.5) return;
      const f = profile(r.len, v, 2500, 0.06);
      let t = 0;
      while (t < f.T) { t += yield; Object.assign(S.mag, r.at(f.at(t).s)); }
    }
    // Drag a coaster along a path. The magnet leads by the distance that gives the force needed at each instant;
    // the coaster itself is moved only by the forces in tick(). Returns true when it really arrived.
    function* glide(o, pts, fast, a = S.accel) {
      const m = kg(o), end = pts[pts.length - 1], r = ruler(pts);
      const corner = Math.sqrt((S.calm && o.fluid ? 200 : 2500) * r.bend());           // cornering limit: v^2 = a r
      const f = profile(r.len, Math.min(corner, fast ? 480 : S.speed), fast ? 2600 : a, fast ? 0.06 : 0.1);
      const half = S.calm && o.fluid ? Math.PI / slosh(o.fluid).w : 0;                 // two equal pushes half a wave apart cancel out
      const ahead = (v, a) => { const d = lead(gap(), m, v, a); return d === null ? 15 : d; };
      let e = r.dir(0), slack = true;
      while (slack) {                                    // take up the slack slowly so the glass does not jerk
        const step = 45 * (yield), d = ahead(0, 0), p = { x: o.x + e.x * d, z: o.z + e.z * d }, l = dist(p, S.mag), u = l <= step ? 1 : step / l;
        S.mag.x += (p.x - S.mag.x) * u; S.mag.z += (p.z - S.mag.z) * u;
        slack = u < 1 && !o.held;
      }
      S.path = pts;
      for (let t = 0; t < f.T + half + 0.12;) {
        t += yield;
        if (o.held) { S.path = S.track = null; return false; }
        const p = f.at(t), q = half ? f.at(t - half) : p, s = (p.s + q.s) / 2, d = ahead((p.v + q.v) / 2, (p.a + q.a) / 2), c = r.soft(s);
        S.track = { o, r, s, v: (p.v + q.v) / 2, steady: t > f.up + half }; e = r.dir(s); S.mag.x = c.x + e.x * d; S.mag.z = c.z + e.z * d;
        if (dist(S.mag, o) > 26) break;                  // the coaster fell behind: the grip is lost
      }
      S.path = S.track = null;
      return dist(o, end) < 6;
    }
    function* carry(o, to, opt = {}) {
      if (!plan({ x: o.x, z: o.z }, to, others(o))) return false;
      say('travel', `Carriage moving below the ${o.name}`);
      yield* servo(0);
      yield* travel({ x: clamp(o.x, EDGE, W - EDGE), z: clamp(o.z, EDGE, D - EDGE) });
      if (o.held) return false;
      say('grab', 'Servo raising the magnet to engage the coaster');
      S.carrying = o; S.peak = 0;
      const off = dist(S.mag, o) > 3;                    // a coaster past the rails is drawn in slowly, so nothing spills
      if (off) yield* servo(0.5);
      yield* servo(1, off ? 6 : 0.6);
      if (dist(S.mag, o) > 1) yield* wait(0.25);
      const pts = !o.held && dist(S.mag, o) < 26 && plan({ x: o.x, z: o.z }, to, others(o));
      let ok = false;
      if (pts) { say('glide', `Transporting the ${o.name}`); ok = yield* glide(o, pts, opt.fast, S.accel * (off ? 0.4 : 1)); }      // gentler while the liquid still rocks
      say('release', ok ? `Magnet retracted, ${o.name} released` : 'Magnet retracted');
      yield* servo(0);
      S.carrying = null;
      if (!opt.fast) { say('check', ok ? 'Position confirmed by the Hall sensors' : 'Position check failed'); yield* wait(0.25); }
      return ok;
    }
    // Nearest clear place for something that is in the way
    function parking(o, keep) {
      const list = [];
      for (let x = SAFE + 5; x <= W - SAFE - 5; x += 25) for (let z = SAFE + 5; z <= D - SAFE - 5; z += 25) {
        const p = { x, z };
        if (open(p) && others(o).every(q => dist(p, q) >= SPACE + 6) && keep.every(q => dist(p, q) >= SPACE + 8)) list.push(p);
      }
      return list.sort((a, b) => dist(a, o) - dist(b, o)).slice(0, 40).find(p => plan({ x: o.x, z: o.z }, p, others(o)));
    }
    function lost(o) {                                   // the magnet could not hold on: say why
      if (o.held) return false;
      say('fail', `Magnetic grip lost. The limit through this top is ${Math.round(S.limit() * 1000)} g and the ${o.name} weighs ${Math.round(kg(o) * 1000)} g.`);
      note('Payload released safely. Reduce the weight or select a thinner top.');
      return false;
    }
    function* bring(id, to, opt = {}) {
      const o = get(id);
      if (!o || o.held) return false;
      if (!opt.fast) { say('sense', `Hall sensors locating the ${o.name}`); yield* wait(0.35); }
      if (dist(o, to) < 6) return true;
      if (!open(to) || !plan({ x: o.x, z: o.z }, to, [])) { say('fail', 'No clear route past the fixed equipment.'); note('That position is blocked by fixed equipment.'); return false; }
      const here = { x: o.x, z: o.z }, direct = plan(here, to, []);
      for (let n = 0; ; n++) {
        const rest = others(o), on = rest.filter(p => dist(p, to) < SPACE);
        let block = on, route = null;
        if (!on.length) {
          if (plan(here, to, rest)) break;
          const one = rest.find(p => route = plan(here, to, rest.filter(q => q !== p)));      // moving one coaster is enough
          if (one) block = [one];
          else {                                         // otherwise clear the direct route, one coaster at a time
            route = direct; const r = ruler(route);
            block = rest.filter(p => { const near = Math.min(SPACE, dist(here, p) - 1, dist(to, p) - 1); for (let s = 0; s < r.len; s += 6) if (dist(r.at(s), p) < near) return true; return false; });
          }
        }
        const keep = [to, here];
        if (route) { const r = ruler(route); for (let s = 0; s < r.len; s += 30) keep.push(r.at(s)); }
        let spot = null; block = n < 8 && block.find(p => spot = parking(p, keep) || (on.length && parking(p, [to])));
        if (!block) { say('fail', `The path of the ${o.name} is blocked and cannot be cleared.`); note('No free position is left. Remove an item from the table.'); return false; }
        say('sense', `Relocating the ${block.name} to clear the path`);
        note(`Path blocked. Relocating the ${block.name} first.`);
        yield* wait(0.5);
        if (!(yield* carry(block, spot, opt))) return lost(block);
      }
      return (yield* carry(o, to, opt)) || lost(o);
    }
    function* home() {
      say('home', 'Homing: finding zero with two limit switches');
      yield* servo(0);
      yield* travel({ x: EDGE, z: S.mag.z }, 260);
      yield* travel({ x: EDGE, z: EDGE }, 260);
    }
    // Stop a moving coaster along its path. Two slosh periods of even braking leave the liquid nearly still.
    const stopTime = o => o.fluid ? 4 * Math.PI / slosh(o.fluid).w : 0.3;
    function* brake({ o, r, s, v }) {
      const T = stopTime(o);
      for (let t = 0; t < T && !o.held;) {
        const dt = yield; t += dt;
        const u = v * Math.max(0, 1 - t / T); s += u * dt;
        const c = r.soft(s), e = r.dir(s), d = lead(gap(), kg(o), u, -v / T) || 0;
        S.mag.x = c.x + e.x * d; S.mag.z = c.z + e.z * d;
      }
    }

    S.run = f => {
      const last = gen;
      S.path = null; S.busy = true;
      gen = (function* () {
        // brake only from steady speed, when the start-up wave has cancelled; if the target is that near, let the move finish
        while (S.track && !(S.track.steady && S.track.s + S.track.v * stopTime(S.track.o) / 2 < S.track.r.len)) last.next(yield);
        if (S.track) yield* brake(S.track);
        S.track = null; yield* servo(0); S.carrying = null;
        yield* f({ bring, carry, wait, servo, travel, home, say });
        if (S.step !== 'fail') say('idle', 'Ready');
      })();
      gen.next();
    };
    // Nearest spot where a hand can put something down
    S.freeSpot = (o, p, e = 62) => {
      const lim = q => ({ x: clamp(q.x, e, W - e), z: clamp(q.z, e, D - e) }), q = lim(p);
      for (let r = 0; r < 1300; r += 8) for (let a = 0; a < 6.28; a += 0.3) {
        const c = lim({ x: q.x + r * Math.cos(a), z: q.z + r * Math.sin(a) });
        if (open(c) && others(o).every(k => dist(c, k) >= SPACE)) return c;
      }
      return q;
    };
    S.risky = o => o.x < SAFE - 1 || o.z < SAFE - 1 || o.x > W - SAFE + 1 || o.z > D - SAFE + 1;

    S.tick = dt => {
      S.t += dt;
      const m = S.mag, px = m.x, pz = m.z;
      if (gen) { if (gen.next(dt).done) { gen = null; S.busy = false; } }
      else if (S.guard && !S.objs.some(o => o.held)) {
        const o = S.objs.find(q => S.risky(q) && !q.stuck);
        if (o) {
          note(`Edge protection: moving the ${o.name} to a safe position.`);
          S.run(function* (k) {
            const p = S.freeSpot(o, { x: clamp(o.x, 190, W - 190), z: clamp(o.z, 170, D - 170) }, SAFE + 10);
            if (yield* k.bring(o.id, p)) note('Edge protection complete: ' + o.name + ' at a safe position.'); else if (!o.held) o.stuck = true;
          });
        }
      }
      if (S.t > sagAt) {                                 // bending of the top changes slowly, so 20 times a second is enough
        sagAt = S.t + 0.05;
        const loads = S.objs.filter(o => !o.held).map(o => ({ x: o.x, z: o.z, N: kg(o) * G })).concat(fixed.map(f => ({ x: (f.x0 + f.x1) / 2, z: (f.z0 + f.z1) / 2, N: f.kg * G })));
        S.sag = sag(m, loads, W, D, stiff(S.top));
      }
      // Every coaster: magnet force, weight and friction, integrated in small steps (semi-implicit Euler)
      const n = 4, h = dt / n, g = gap(), react = { x: 0, z: 0 };
      S.rise = 0; S.force = 0; S.lag = 0;
      for (const o of S.objs) {
        const kgo = kg(o), vx0 = o.vx || 0, vz0 = o.vz || 0;
        o.vx = o.held ? 0 : vx0; o.vz = o.held ? 0 : vz0;
        if (!o.held && (vx0 || vz0 || dist(o, m) < 90)) {
          for (let i = 1; i <= n; i++) {
            const dx = px + (m.x - px) * i / n - o.x, dz = pz + (m.z - pz) * i / n - o.z, r = Math.hypot(dx, dz) || 1e-9;
            const F = side(g, r), N = Math.max(0, kgo * G + down(g, r));
            o.vx += F * dx / r / kgo * 1000 * h; o.vz += F * dz / r / kgo * 1000 * h;
            const v = Math.hypot(o.vx, o.vz), stop = mu(v) * N / kgo * 1000 * h;       // friction can stop the coaster but never push it backwards
            if (v <= stop) o.vx = o.vz = 0; else { o.vx *= 1 - stop / v; o.vz *= 1 - stop / v; }
            o.x += o.vx * h; o.z += o.vz * h;
            if (i === n) { react.x -= F * dx / r; react.z -= F * dz / r; if (o === S.carrying) { S.force = F; S.lag = r; } }
          }
        }
        if (!o.fluid) continue;
        // Liquid: first slosh mode as a lightly damped pendulum driven by the coaster's real acceleration
        const q = o.wave || (o.wave = { x: 0, z: 0, vx: 0, vz: 0, ...slosh(o.fluid) });
        for (const [k, vk, dv] of [['x', 'vx', o.vx - vx0], ['z', 'vz', o.vz - vz0]]) {
          q[vk] += (-(q.w ** 2) * (q[k] + (o.held ? 0 : dv / dt) / 1000 / G) - 2 * q.zeta * q.w * q[vk]) * dt;
          q[k] += q[vk] * dt;
        }
        const rise = o.fluid.R * Math.tan(clamp(Math.hypot(q.x, q.z), 0, 1));
        if (rise > S.rise) S.rise = rise;
        if (rise > o.fluid.free) { S.spilled += dt; if (on.spill) on.spill(o); }
      }
      S.peak = Math.max(S.peak, S.rise);
      // CoreXY: motor A moves its belt by x + z, motor B by z - x. 20 teeth x 2 mm = 40 mm a turn.
      const vx = (m.x - px) / dt, vz = (m.z - pz) / dt, k = 1 - Math.exp(-dt * 40);
      acc.x += ((vx - m.vx) / dt - acc.x) * k; acc.z += ((vz - m.vz) / dt - acc.z) * k; m.vx = vx; m.vz = vz;
      S.belt.a = m.x + m.z; S.belt.b = m.z - m.x;
      S.rpm.a = (vx + vz) / 40 * 60; S.rpm.b = (vz - vx) / 40 * 60;
      // Motor torque: carriage inertia, rolling drag, the pull of the coaster and the rotor's own inertia
      const roll = v => ROLL * clamp(v / 5, -1, 1), Fx = HEAD_KG * acc.x / 1000 - react.x + roll(vx), Fz = GANTRY_KG * acc.z / 1000 - react.z + roll(vz);
      const rp = 0.04 / (2 * Math.PI);                   // pulley radius, m
      S.torque.a = rp * (Fx + Fz) / 2 + ROTOR * (acc.x + acc.z) / 1000 / rp; S.torque.b = rp * (Fz - Fx) / 2 + ROTOR * (acc.z - acc.x) / 1000 / rp;
    };
    return S;
  }
  return { create, maxLoad, lead, side, down, slosh, sag, stiff, profile, dist, EDGE, SAFE, R, SPACE, CLEAR, DROP, SKIN, CRANK, ROD };
})();
if (typeof module !== 'undefined') module.exports = JT;
