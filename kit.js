// Jaadui Table: drawing kit. Procedural textures, materials and shapes. Needs THREE. Sizes in millimetres.
const KIT = (() => {
  const T = THREE;
  T.ColorManagement.legacyMode = false;                  // treat hex colours as sRGB
  const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const rgb = c => [c >> 16, c >> 8 & 255, c & 255];

  // ---------- textures ----------
  const roll = rng(4711), lattice = new Float32Array(65536).map(() => roll());
  const at = (i, j) => lattice[(j & 255) << 8 | (i & 255)];
  function noise(x, y) {                                 // smooth value noise, 0..1
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return mix(mix(at(i, j), at(i + 1, j), a), mix(at(i, j + 1), at(i + 1, j + 1), a), b);
  }
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function texture(canvas, data, wrap = T.MirroredRepeatWrapping) {      // data: heights and roughness are not colours
    const t = new T.CanvasTexture(canvas); t.encoding = data ? T.LinearEncoding : T.sRGBEncoding; t.wrapS = t.wrapT = wrap; t.anisotropy = 8; return t;
  }
  function paint(w, h, draw, wrap) { const c = sheet(w, h); draw(c.getContext('2d'), w, h); return texture(c, false, wrap); }
  function pixels(w, h, f, wrap) {                       // f(x, y) gives red, green, blue and height, 0..255
    const a = sheet(w, h), b = sheet(w, h), p = a.getContext('2d'), q = b.getContext('2d'), A = p.createImageData(w, h), B = q.createImageData(w, h);
    for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
      const c = f(x, y); A.data[k] = c[0]; A.data[k + 1] = c[1]; A.data[k + 2] = c[2]; B.data[k] = B.data[k + 1] = B.data[k + 2] = c[3]; A.data[k + 3] = B.data[k + 3] = 255;
    }
    p.putImageData(A, 0, 0); q.putImageData(B, 0, 0);
    return { map: texture(a, false, wrap), bumpMap: texture(b, true, wrap) };
  }
  // Wood: growth rings cut lengthwise, fine fibres and open pores, glued up from boards. long and wide are the size in mm.
  function wood({ w = 512, h = 384, long = 600, wide = 300, light, dark, boards = 2, seed = 1 }) {
    const L = rgb(light), K = rgb(dark), r = rng(seed * 7919), B = Array.from({ length: boards }, () => ({ tone: 0.9 + r() * 0.18, c: r() * 1.5 - 0.25, off: r() * 90, rings: 5 + r() * 4 })), across = wide / boards;
    return pixels(w, h, (px, py) => {
      const q = (py + 0.5) / h * boards, i = Math.min(boards - 1, Math.floor(q)), b = B[i], v = q - i, x = px / w * long / 1000 + b.off, mm = v * across;
      const warp = noise(x * 2.4, v * 3 + b.off), ring = Math.hypot((v - b.c) * across / 130, 0.4 + 0.3 * (x - b.off) + warp * 0.3) * b.rings;
      const late = (0.5 + 0.5 * Math.sin(ring * 6.283)) ** 2.4, fibre = noise(x * 11, mm * 0.9 + b.off * 7), pore = noise(x * 34, mm * 1.3 + b.off * 3) > 0.8 ? 1 : 0;
      const seam = boards > 1 && Math.min(v, 1 - v) * across < 0.5 ? 1 : 0, t = clamp(0.1 + 0.34 * late + 0.38 * fibre + 0.14 * pore, 0, 1), s = b.tone * (1 - 0.35 * seam);
      return [mix(L[0], K[0], t) * s, mix(L[1], K[1], t) * s, mix(L[2], K[2], t) * s, 215 - pore * 90 - late * 20 - seam * 120];
    });
  }
  const weave = (c, n = 64) => { const C = rgb(c); return pixels(256, 256, (x, y) => { const a = Math.sin(x / 256 * n * Math.PI) ** 2, b = Math.sin(y / 256 * n * Math.PI) ** 2, k = (Math.floor(x * n / 256) + Math.floor(y * n / 256)) & 1 ? a : b, s = 0.72 + 0.26 * k + 0.1 * noise(x / 5, y / 5); return [C[0] * s, C[1] * s, C[2] * s, 90 + 150 * k]; }); };

  // ---------- materials ----------
  const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
  const M = {
    alu: std(0xd3d6d8, { metalness: 0.55, roughness: 0.4 }), steel: std(0xd9dbdd, { metalness: 0.85, roughness: 0.24 }), bolt: std(0x26282b, { metalness: 0.8, roughness: 0.42 }),
    nickel: std(0xe9e8e4, { metalness: 1, roughness: 0.1 }), brass: std(0xc9a14e, { metalness: 1, roughness: 0.3 }), gold: std(0xd8a94a, { metalness: 1, roughness: 0.35 }),
    black: std(0x17191b, { roughness: 0.48 }), pom: std(0x222426, { roughness: 0.32 }), printed: std(0x444a50, { roughness: 0.72 }), rubber: std(0x1c1d1f, { roughness: 0.9 }),
    white: std(0xf2f0ea, { roughness: 0.4 }), nylon: std(0xe9e7df, { roughness: 0.5 }), pcb: std(0x14573a, { roughness: 0.42 }), blue: std(0x1f55a5, { roughness: 0.45 }),
    red: std(0xb5202a, { roughness: 0.45 }), green: std(0x2f8a4a, { roughness: 0.5 }), yellow: std(0xe9b824, { roughness: 0.5 }), orange: std(0xd9731f, { roughness: 0.5 }),
    ceramic: std(0xf3efe7, { roughness: 0.18 }), powder: std(0x2a2d30, { roughness: 0.62, metalness: 0.35 }), accent: std(0xffd400, { roughness: 0.45, emissive: 0xffd400, emissiveIntensity: 0.25 }),
    glass: new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, transparent: true, opacity: 0.13, side: T.DoubleSide, depthWrite: false })
  };
  // mm: how many millimetres one repeat of the texture covers, along the grain and across it
  function woodMat(o, more = {}) { const m = std(0xffffff, { ...wood(o), bumpScale: 0.006, roughness: 0.46, ...more }); m.userData.mm = [o.long || 600, o.wide || 300]; return m; }
  function fabric(c, mm = 90, n) { const m = std(0xffffff, { ...weave(c, n), bumpScale: 0.012, roughness: 0.95 }); m.userData.mm = [mm, mm]; return m; }

  // ---------- shapes, all centred on the origin ----------
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  function round(w, h, d, r, s = 2) {                    // box with rounded edges
    const n = 2 * s + 1, g = new T.BoxGeometry(2, 2, 2, n, n, n), P = g.attributes.position, N = g.attributes.normal, half = [w / 2, h / 2, d / 2], v = V();
    r = Math.min(r, ...half);
    for (let i = 0; i < P.count; i++) {
      const k = [P.getX(i), P.getY(i), P.getZ(i)].map(c => Math.round((c + 1) / 2 * n)), side = k.map(q => q <= s ? -1 : 1);
      v.set(...k.map(q => q <= s ? q / s - 1 : (q - s - 1) / s)).normalize();
      N.setXYZ(i, v.x, v.y, v.z); P.setXYZ(i, side[0] * (half[0] - r) + v.x * r, side[1] * (half[1] - r) + v.y * r, side[2] * (half[2] - r) + v.z * r);
    }
    return g;
  }
  const cyl = (r, h, n = 32, top = r, open = false) => new T.CylinderGeometry(top, r, h, n, 1, open);
  const lathe = (pts, n = 48) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), n);
  const tube = (pts, r, seg = 24, n = 8) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V(...p))), seg, r, n);
  function outline(w, d, r, cut) {                       // rectangle with round or (cut) chamfered corners
    const s = new T.Shape(), a = w / 2, b = d / 2;
    s.moveTo(-a + r, -b); s.lineTo(a - r, -b); cut ? s.lineTo(a, -b + r) : s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); cut ? s.lineTo(a - r, b) : s.absarc(a - r, b - r, r, 0, Math.PI / 2);
    s.lineTo(-a + r, b); cut ? s.lineTo(-a, b - r) : s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); cut ? s.lineTo(-a + r, -b) : s.absarc(-a + r, -b + r, r, Math.PI, 1.5 * Math.PI);
    return s;
  }
  const hole = (x, y, r) => { const p = new T.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; };
  function prism(shape, len, seg = 8) { const g = new T.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, curveSegments: seg }); g.translate(0, 0, -len / 2); return g; }      // extruded along z
  function plate(w, d, t, { r = 4, cut, holes = [], seg } = {}) { const s = outline(w, d, r, cut); holes.forEach(h => s.holes.push(hole(h[0], -h[1], h[2]))); return prism(s, t, seg).rotateX(-Math.PI / 2); }      // lies flat, t is its height
  function bar(len, r, t, pin = 0) {                     // flat link with round ends, from (0,0) to (0,len), thickness along z
    const s = new T.Shape(); s.absarc(0, len, r, 0, Math.PI); s.absarc(0, 0, r, Math.PI, 2 * Math.PI); if (pin) s.holes.push(hole(0, 0, pin), hole(0, len, pin)); return prism(s, t, 12);
  }
  function rail(len) {                                   // 20 x 20 mm T-slot aluminium profile along z
    const q = [[-10, 10], [-3, 10], [-3, 8.2], [-5.6, 8.2], [-5.6, 6.6], [-2.9, 3.9], [2.9, 3.9], [5.6, 6.6], [5.6, 8.2], [3, 8.2], [3, 10]], s = new T.Shape();
    for (let k = 0; k < 4; k++) q.forEach(([x, y], i) => { const p = [[x, y], [y, -x], [-x, -y], [-y, x]][k]; k || i ? s.lineTo(...p) : s.moveTo(...p); });
    s.holes.push(hole(0, 0, 2.1)); return prism(s, len);
  }
  function gear(n, tip, root, h) {                       // toothed pulley, axis along y
    const s = new T.Shape(), p = 2 * Math.PI / n;
    for (let k = 0; k < n; k++) [[0.12, root], [0.3, tip], [0.7, tip], [0.88, root]].forEach(([f, r], i) => { const a = (k + f) * p; k || i ? s.lineTo(r * Math.cos(a), r * Math.sin(a)) : s.moveTo(r * Math.cos(a), r * Math.sin(a)); });
    return prism(s, h).rotateX(-Math.PI / 2);
  }

  // ---------- many parts, few draw calls: a batch joins all parts of one material into one mesh ----------
  function join(list) {
    const n = list.reduce((a, g) => a + g.attributes.position.count, 0), out = new T.BufferGeometry(), idx = []; let k = 0;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 2);
    for (const g of list) {
      const c = g.attributes.position.count; P.set(g.attributes.position.array, k * 3); N.set(g.attributes.normal.array, k * 3); C.set(g.attributes.uv.array, k * 2);
      if (g.index) for (const i of g.index.array) idx.push(i + k); else for (let i = 0; i < c; i++) idx.push(i + k);
      k += c; g.dispose();
    }
    out.setAttribute('position', new T.BufferAttribute(P, 3)); out.setAttribute('normal', new T.BufferAttribute(N, 3)); out.setAttribute('uv', new T.BufferAttribute(C, 2)); out.setIndex(idx); return out;
  }
  function fitUV(g, [su, sv], shift) {                   // the texture runs along the longest side of the part
    g.computeBoundingBox(); const s = g.boundingBox.getSize(V()).toArray(), a = s.indexOf(Math.max(...s)), [b, c] = [0, 1, 2].filter(i => i !== a), P = g.attributes.position.array, C = g.attributes.uv.array;
    for (let i = 0; i < P.length / 3; i++) { C[2 * i] = P[3 * i + a] / su + shift; C[2 * i + 1] = (P[3 * i + b] + P[3 * i + c]) / sv + shift * 3; }
  }
  const euler = new T.Euler(), turn = new T.Quaternion(), one = V(1, 1, 1);
  function batch(parent, shadow = true) {
    const sets = new Map(), b = {
      boxes: [], frame: null,                            // outer box of every part, for the clearance check; frame: extra transform for a sub-assembly
      add(g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
        if (m.userData.mm) fitUV(g, m.userData.mm, b.boxes.length * 0.137);
        g.applyMatrix4(new T.Matrix4().compose(V(x, y, z), turn.setFromEuler(euler.set(rx, ry, rz)), one)); if (b.frame) g.applyMatrix4(b.frame); g.computeBoundingBox(); b.boxes.push(g.boundingBox.clone());
        if (!sets.has(m)) sets.set(m, []); sets.get(m).push(g); return b;
      },
      bolt(r, x, y, z, rx = 0, rz = 0) {                 // socket head screw, its head points up before turning
        const d = V(0, 1, 0).applyEuler(new T.Euler(rx, 0, rz)), h = r * 1.05;
        b.add(cyl(r, h, 18), M.bolt, x + d.x * h / 2, y + d.y * h / 2, z + d.z * h / 2, rx, 0, rz); return b.add(cyl(r * 0.5, 0.2, 6), M.black, x + d.x * h, y + d.y * h, z + d.z * h, rx, 0, rz);
      },
      end() { const out = []; for (const [m, list] of sets) { const o = new T.Mesh(join(list), m); o.castShadow = shadow && !m.transparent; o.receiveShadow = shadow; parent.add(o); out.push(o); } sets.clear(); return out; }
    };
    return b;
  }
  const group = (p, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; };
  function mesh(p, g, m, x = 0, y = 0, z = 0, shadow = true) { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = shadow; p.add(o); return o; }
  // A flat printed label. dir: which way its face looks
  function label(p, map, w, h, x, y, z, rx = 0, ry = 0, rz = 0, o = {}) { const m = mesh(p, new T.PlaneGeometry(w, h), std(0xffffff, { map, roughness: 0.5, ...o }), x, y, z, false); m.rotation.set(rx, ry, rz); return m; }

  // ---------- light: a small bright room around the scene gives metal and glass something to reflect ----------
  function environment(gl) {
    const s = new T.Scene(), side = c => new T.MeshBasicMaterial({ color: c, side: T.BackSide });
    s.add(new T.Mesh(new T.BoxGeometry(20, 10, 20), [0x6e6a64, 0x8a867f, 0xb9b5ad, 0x5b554d, 0x5f5b56, 0x86817a].map(side)));
    for (const [w, h, x, y, z, ry, rx, c] of [[5, 5, -9.9, 1, 2, Math.PI / 2, 0, [9, 9.6, 10.4]], [3, 9, -3, 4.95, 0, 0, Math.PI / 2, [7, 6.7, 6.2]], [3, 9, 4, 4.95, 0, 0, Math.PI / 2, [7, 6.7, 6.2]], [6, 3, 2, 1.5, 9.9, Math.PI, 0, [2.4, 2.4, 2.4]]]) {
      const m = new T.MeshBasicMaterial({ side: T.DoubleSide }); m.color.setRGB(...c); const p = new T.Mesh(new T.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); s.add(p);
    }
    const pm = new T.PMREMGenerator(gl), t = pm.fromScene(s, 0.03).texture; pm.dispose(); return t;
  }
  return { T, M, V, rng, noise, clamp, mix, sheet, texture, paint, pixels, wood, std, woodMat, fabric, box, round, cyl, lathe, tube, outline, prism, plate, bar, rail, gear, join, batch, group, mesh, label, environment };
})();
