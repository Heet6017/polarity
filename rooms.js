// Polarity: rooms, furniture, the three tables and the objects on them. Needs KIT. Millimetres.
const PLACE = (() => {
  const { T, M, V, rng, noise, clamp, paint, pixels, std, woodMat, fabric, box, round, cyl, lathe, tube, plate, batch, group, mesh, label } = KIT;
  const RX = Math.PI / 2, memo = new Map(), once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
  const font = (c, size, weight = 600, align = 'left') => { c.font = `${weight} ${size}px "Hanken Grotesk",Arial,sans-serif`; c.textAlign = align; c.textBaseline = 'middle'; };
  const WOOD = {
    oak: () => once('oak', () => woodMat({ w: 1024, h: 512, long: 1100, wide: 740, light: 0xc79a68, dark: 0x8d5f38, boards: 6, seed: 3 })),
    beech: () => once('beech', () => woodMat({ w: 1024, h: 512, long: 1250, wide: 640, light: 0xe0c49b, dark: 0xb98f5f, boards: 12, seed: 8 })),
    walnut: () => once('walnut', () => woodMat({ w: 1024, h: 512, long: 1000, wide: 580, light: 0x745340, dark: 0x422d20, boards: 5, seed: 5 }))
  };
  const cloth = (k, c, mm) => once('cloth' + k, () => fabric(c, mm));

  // ---------- room: origin on the floor below the centre of the table ----------
  const BACK = -1450, LEFT = -2300;
  function shell(g, wallColour) {
    // The floor is plain on purpose, so the mechanism stays easy to see
    const floor = once('floor', () => { const t = pixels(256, 256, (x, y) => { const n = noise(x / 40, y / 40) * 0.6 + noise(x / 9, y / 9) * 0.25 + noise(x / 2, y / 2) * 0.15, s = 184 + n * 13; return [s, s * 0.975, s * 0.935, 120 + n * 30]; }); t.map.repeat.set(5, 5); return std(0xffffff, { map: t.map, roughness: 0.62 }); });
    const f = mesh(g, new T.PlaneGeometry(9000, 9000), floor, 0, 0, 0); f.rotation.x = -RX; f.castShadow = false;
    const plaster = once('plaster', () => { const t = pixels(256, 256, (x, y) => { const n = noise(x / 3, y / 3) * 0.6 + noise(x / 14, y / 14) * 0.4; return [255, 255, 255, 90 + n * 120]; }); t.bumpMap.repeat.set(9, 4); return t.bumpMap; });
    const paintwork = std(wallColour, { roughness: 0.94, bumpMap: plaster, bumpScale: 0.01 });
    const back = mesh(g, new T.PlaneGeometry(9000, 2800), paintwork, 0, 1400, BACK), side = mesh(g, new T.PlaneGeometry(6000, 2800), paintwork, LEFT, 1400, BACK + 3000); side.rotation.y = RX; back.castShadow = side.castShadow = false;
    const b = batch(g); b.add(round(9000, 90, 16, 4), M.white, 0, 45, BACK + 8); b.add(round(16, 90, 6000, 4), M.white, LEFT + 8, 45, BACK + 3000);
    // window in the left wall
    const wz = -250, wy = 1500, ww = 1500, wh = 1300;
    const view = once('view', () => paint(512, 448, (c, w, h) => {
      const s = c.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#cfe3f3'); s.addColorStop(0.62, '#f3f4ee'); s.addColorStop(1, '#dfe6d6'); c.fillStyle = s; c.fillRect(0, 0, w, h); const r = rng(9);
      for (let i = 0; i < 170; i++) { const x = r() * w, y = h * (0.66 + r() * 0.36), q = 22 + r() * 40, k = c.createRadialGradient(x, y, 0, x, y, q), t = r(); k.addColorStop(0, `rgba(${90 + t * 60},${125 + t * 50},${80 + t * 40},.5)`); k.addColorStop(1, 'rgba(120,150,100,0)'); c.fillStyle = k; c.fillRect(x - q, y - q, 2 * q, 2 * q); }
    }));
    const glass = mesh(g, new T.PlaneGeometry(ww, wh), new T.MeshBasicMaterial({ map: view }), LEFT + 4, wy, wz, false); glass.rotation.y = RX;
    for (const z of [-ww / 2, 0, ww / 2]) b.add(round(50, wh + 60, 46, 5), M.white, LEFT + 22, wy, wz + z); for (const y of [-wh / 2, wh / 2]) b.add(round(50, 50, ww + 60, 5), M.white, LEFT + 22, wy + y, wz); b.add(round(150, 26, ww + 160, 6), M.white, LEFT + 72, wy - wh / 2 - 34, wz);
    b.add(cyl(11, ww + 900, 16), M.steel, LEFT + 110, wy + wh / 2 + 160, wz, RX);
    b.end();
    for (const s of [-1, 1]) {
      const c = new T.PlaneGeometry(430, 2270, 56, 1), P = c.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, 24 * Math.sin(P.getX(i) / 430 * 50) + 8 * Math.sin(P.getX(i) / 31)); c.computeVertexNormals();
      const m = mesh(g, c, once('curtain', () => std(0xe9e3d6, { roughness: 1, side: T.DoubleSide })), LEFT + 110, 1160, wz + s * 930); m.rotation.y = RX;
    }
  }
  function shade(g, x, z, w, d, a = 0.5) {               // soft contact shadow on the floor
    const m = once('shade' + a, () => new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: a, map: paint(128, 128, c => { const k = c.createRadialGradient(64, 64, 6, 64, 64, 64); k.addColorStop(0, 'rgba(30,24,18,1)'); k.addColorStop(0.5, 'rgba(30,24,18,.5)'); k.addColorStop(1, 'rgba(30,24,18,0)'); c.fillStyle = k; c.fillRect(0, 0, 128, 128); }) }));
    const p = mesh(g, new T.PlaneGeometry(w, d), m, x, 1.5, z, false); p.rotation.x = -RX; p.renderOrder = -3;
  }
  function plant(g, x, y, z, k = 1) {
    const p = group(g, x, y, z), b = batch(p), r = rng(21), leaf = once('leaf', () => std(0x3c6b3d, { roughness: 0.55, side: T.DoubleSide }));
    b.add(lathe([[0, 0], [70, 0], [95, 170], [100, 176], [92, 176], [86, 160], [0, 156]]), M.ceramic); b.add(cyl(86, 4, 32), std(0x3a2b20, { roughness: 1 }), 0, 158, 0);
    for (let i = 0; i < 24; i++) {
      const s = new T.PlaneGeometry(56 + r() * 26, 300 + r() * 190, 2, 7), P = s.attributes.position, L = s.parameters.height; for (let j = 0; j < P.count; j++) { const t = P.getY(j) / L + 0.5; P.setX(j, P.getX(j) * Math.sin(Math.PI * Math.min(0.98, t * 0.92 + 0.06)) ** 0.8); P.setZ(j, 190 * t * t + Math.abs(P.getX(j)) * 0.3); P.setY(j, (t - 0.12 * t * t) * L); } s.computeVertexNormals();
      b.add(s, leaf, 0, 156, 0, 0.1 + r() * 0.35, i * 2.4, 0);
    }
    b.end(); p.scale.setScalar(k); return p;
  }
  function chair(g, x, z, a) {
    const p = group(g, x, 0, z), b = batch(p), w = WOOD.oak(); p.rotation.y = a;                // its front looks to -z
    for (const s of [-1, 1]) { b.add(cyl(13, 435, 20, 19), w, s * 185, 217, -180, -0.04, 0, s * 0.04); b.add(cyl(13, 440, 20, 19), w, s * 180, 218, 185, 0.08, 0, s * 0.04); b.add(cyl(15, 430, 20, 12), w, s * 186, 640, 208, 0.13); b.add(round(20, 36, 340, 8), w, s * 182, 405, 0); }
    for (const c of [-182, 184]) b.add(round(350, 36, 20, 8), w, 0, 405, c); b.add(round(430, 48, 420, 22, 4), cloth('seat', 0x9c978c), 0, 444, 0);
    const back = new T.BoxGeometry(400, 130, 16, 16, 1, 1), P = back.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) - 34 * (P.getX(i) / 200) ** 2 + 26); back.computeVertexNormals(); b.add(back, w, 0, 790, 214, 0.13); b.end(); shade(p, 0, 0, 620, 620, 0.28); return { g: p, x, z };
  }
  function armchair(g, x, z, a) {
    const p = group(g, x, 0, z), b = batch(p), c = cloth('arm', 0x6f7f82, 110), w = WOOD.walnut(); p.rotation.y = a;
    b.add(round(720, 150, 700, 40, 4), c, 0, 235, 0); b.add(round(540, 140, 580, 50, 5), c, 0, 365, -50); b.add(round(560, 480, 160, 60, 5), c, 0, 580, 275, 0.16); for (const s of [-1, 1]) { b.add(round(110, 330, 720, 46, 5), c, s * 325, 390, 0); for (const q of [-1, 1]) b.add(cyl(12, 165, 20, 20), w, s * 290, 82, q * 280, q * -0.1, 0, s * 0.1); }
    b.end(); shade(p, 0, 0, 1100, 1100, 0.45); return { g: p, x, z };
  }

  const ROOM = {
    dining(g, c) {
      shell(g, 0xd8d2c5); const b = batch(g), w = WOOD.walnut(), sx = -200, sz = BACK + 220;
      b.add(round(1700, 26, 420, 4), w, sx, 747, sz); b.add(round(1660, 560, 400, 4), w, sx, 454, sz); for (let i = 0; i < 4; i++) { b.add(round(400, 520, 18, 3), w, sx - 621 + i * 414, 454, sz + 204); b.add(cyl(9, 22, 20), M.brass, sx - 621 + i * 414 + (i % 2 ? -170 : 170), 500, sz + 222, RX); } for (const s of [-1, 1]) for (const q of [-1, 1]) b.add(cyl(14, 176, 20, 22), w, sx + s * 760, 88, sz + q * 150);
      for (let i = 0; i < 5; i++) b.add(lathe([[0, 0], [60, 0], [118, 13], [120, 16], [116, 16], [58, 4], [0, 4]]), M.ceramic, sx + 560, 760 + i * 7, sz); b.add(lathe([[0, 0], [44, 0], [70, 60], [62, 130], [34, 176], [38, 206], [32, 206], [28, 176], [0, 170]]), std(0x4d5f63, { roughness: 0.3 }), sx + 300, 760, sz - 20);
      // standing clock, used by the medication reminder
      const kx = sx - 130, ky = 905; b.add(cyl(135, 46, 56), w, kx, ky, sz, RX); b.add(round(170, 22, 80, 6), w, kx, 771, sz); b.end(); shade(g, sx, sz, 2100, 760, 0.45);
      mesh(g, new T.CircleGeometry(122, 56), std(0xffffff, { roughness: 0.5, map: paint(512, 512, k => { k.fillStyle = '#f8f6f0'; k.fillRect(0, 0, 512, 512); k.fillStyle = '#1c1f21'; font(k, 50, 600, 'center'); for (let n = 1; n < 13; n++) k.fillText(n, 256 + 186 * Math.sin(n * Math.PI / 6), 260 - 186 * Math.cos(n * Math.PI / 6)); for (let n = 0; n < 60; n++) { k.save(); k.translate(256, 256); k.rotate(n * Math.PI / 30); k.fillRect(-2, -240, n % 5 ? 3 : 6, n % 5 ? 10 : 18); k.restore(); } }) }), kx, ky, sz + 24, false);
      const hand = (len, wd, z) => { const h = group(g, kx, ky, sz + z); mesh(h, box(wd, len, 1.5), M.black, 0, len / 2 - 12, 0, false); return h; }, hh = hand(74, 8, 27), mm = hand(106, 5, 29);
      plant(g, 1250, 0, BACK + 330, 1.7); shade(g, 1250, BACK + 330, 520, 520, 0.4);
      const X = c.W / 2 + 300, Z = c.D / 2 + 290;
      return { seats: [chair(g, 0, -Z, Math.PI), chair(g, -X, 0, -RX), chair(g, X, 0, RX)], clock(h, m) { hh.rotation.z = -(h % 12 + m / 60) * Math.PI / 6; mm.rotation.z = -m * Math.PI / 30; } };
    },
    bench(g, c) {
      shell(g, 0xcdd1d0); const b = batch(g), peg = paint(512, 256, (k, w, h) => { k.fillStyle = '#e4e2dc'; k.fillRect(0, 0, w, h); k.fillStyle = '#6f6c66'; for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 16) { k.beginPath(); k.arc(x, y, 2, 0, 7); k.fill(); } }), z = BACK + 34;
      b.add(round(1700, 860, 14, 4), M.white, 0, 1390, BACK + 20); label(g, peg, 1690, 850, 0, 1390, BACK + 28);
      const drv = (x, y, m, n) => { b.add(lathe([[0, 0], [11, 0], [14, 10], [14, 70], [9, 86], [9, 96], [0, 96]], 20), m, x, y, z + 12); b.add(cyl(3.4, n, 12), M.steel, x, y - n / 2, z + 12); };
      [M.red, M.yellow, M.blue, M.black, M.green].forEach((m, i) => drv(-700 + i * 62, 1160, m, 90 + i * 14));
      for (let i = 0; i < 4; i++) { const L = 150 + i * 28, x = -330 + i * 66; b.add(round(18, L, 7, 3), M.steel, x, 1130, z); b.add(new T.TorusGeometry(17, 6, 10, 28), M.steel, x, 1130 + L / 2 + 12, z); b.add(new T.TorusGeometry(15, 6, 10, 28, 4.6), M.steel, x, 1130 - L / 2 - 12, z, 0, 0, 2.4); }
      b.add(round(32, 290, 24, 11), WOOD.beech(), 80, 1130, z); b.add(round(120, 36, 34, 6), M.steel, 80, 1290, z); for (const s of [-1, 1]) { b.add(round(16, 150, 12, 6), M.red, 210 + s * 22, 1080, z, 0, 0, s * 0.18); b.add(round(15, 70, 10, 4), M.steel, 210 + s * 5, 1186, z, 0, 0, s * -0.12); }
      [M.red, M.black, M.blue, M.yellow].forEach((m, i) => { b.add(cyl(34, 44, 32), m, 340 + i * 92, 1130, z + 26, RX); for (const s of [-1, 1]) b.add(cyl(42, 3, 32), M.nylon, 340 + i * 92, 1130, z + 26 + s * 23, RX); });
      b.add(round(1700, 24, 260, 4), WOOD.beech(), 0, 920, BACK + 140); for (let i = 0; i < 9; i++) { const m = i % 3 ? M.printed : M.blue; b.add(round(150, 90, 180, 8), m, -720 + i * 178, 978, BACK + 140); b.add(round(80, 24, 3, 2), M.white, -720 + i * 178, 976, BACK + 231); }
      const s = group(g, -c.W / 2 - 340, 0, 60), q = batch(s); q.add(round(340, 50, 340, 25, 5), cloth('stool', 0x3a3d40), 0, 620, 0); q.add(cyl(24, 470, 24), M.steel, 0, 365, 0); q.add(cyl(38, 120, 24), M.black, 0, 170, 0); q.add(new T.TorusGeometry(170, 9, 12, 48), M.steel, 0, 300, 0, RX);
      for (let i = 0; i < 5; i++) { const a = i * 1.2566; q.add(round(250, 26, 40, 10), M.black, 130 * Math.cos(a), 92, -130 * Math.sin(a), 0, a, 0); q.add(cyl(27, 24, 20), M.rubber, 245 * Math.cos(a), 28, -245 * Math.sin(a), RX, 0, a); q.add(box(18, 8, 18), M.steel, 170 * Math.cos(a), 300, -170 * Math.sin(a), 0, a, 0); } q.end(); shade(s, 0, 0, 760, 760, 0.45); b.end();
      return { seats: [{ g: s, x: -c.W / 2 - 340, z: 60 }] };
    },
    tea(g, c) {
      shell(g, 0xd3cec3); const b = batch(g), w = WOOD.oak(), z = BACK + 220;
      b.add(round(2000, 300, 420, 6), w, 0, 270, z); for (const s of [-1, 0, 1]) { b.add(round(640, 250, 14, 3), M.white, s * 660, 270, z + 208); b.add(round(120, 8, 10, 3), M.brass, s * 660, 360, z + 220); } for (const s of [-1, 1]) for (const q of [-1, 1]) b.add(cyl(13, 122, 20, 20), M.black, s * 900, 60, z + q * 160);
      b.add(round(1240, 712, 30, 8), M.black, 0, 900, z - 60); b.add(round(300, 12, 200, 5), M.black, 0, 427, z - 40); b.add(round(90, 130, 26, 5), M.black, 0, 490, z - 70); label(g, null, 1214, 686, 0, 902, z - 44, 0, 0, 0, { color: 0x0c0e10, roughness: 0.08 });
      for (const [i, m] of [[0, M.red], [1, M.white], [2, M.blue], [3, M.printed]]) b.add(round(30, 200 - i * 14, 150, 3), m, 800 + i * 33, 520 - i * 7, z);
      b.add(lathe([[0, 0], [150, 0], [154, 10], [20, 26], [0, 26]]), M.powder, -1330, 0, z + 60); b.add(cyl(10, 1300, 16), M.brass, -1330, 660, z + 60); b.add(lathe([[150, 0], [110, 240]], 48), once('lampshade', () => std(0xf3ead6, { side: T.DoubleSide, roughness: 0.9, emissive: 0xffe2b0, emissiveIntensity: 0.35 })), -1330, 1250, z + 60);
      b.add(round(2100, 14, 1500, 7), cloth('rug', 0xbdb5a6, 60), 0, 7, 40); b.end(); shade(g, 0, z, 2500, 800, 0.45); plant(g, 1360, 0, BACK + 330, 1.6); shade(g, 1360, BACK + 330, 520, 520, 0.4);
      const X = c.W / 2 + 560; return { seats: [armchair(g, -X, 20, -RX - 0.12), armchair(g, X, -60, RX + 0.12)] };
    }
  };
  function room(id, c) { const g = new T.Group(); g.position.set(c.W / 2, -c.H, c.D / 2); const r = ROOM[id](g, c); shade(g, 0, 0, c.W * 1.7, c.D * 1.9, 0.34); return { group: g, ...r }; }

  // ---------- table: top, closed casing and legs ----------
  const steelwork = () => once('steelwork', () => std(0x596067, { roughness: 0.55, metalness: 0.25 }));
  const DEEP = 176, FACE = { dining: 'oak', bench: 'beech', tea: 'walnut' };
  function table(id, c) {
    const { W, D, H } = c, topMat = WOOD[FACE[id]]().clone(), sideMat = id === 'bench' ? steelwork().clone() : topMat.clone(); for (const m of [topMat, sideMat]) m.transparent = true;
    const body = new T.Group(), b = batch(body), legs = batch(body), L = H - DEEP, steel = id === 'bench', legMat = steel ? steelwork() : WOOD[FACE[id]]();
    for (const z of [3, D - 3]) b.add(box(W, DEEP - 6, 6), sideMat, W / 2, -(DEEP + 6) / 2, z); for (const x of [3, W - 3]) b.add(box(6, DEEP - 6, D - 12), sideMat, x, -(DEEP + 6) / 2, D / 2);
    const sides = b.end();
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const px = W / 2 + x * (W / 2 - 42), pz = D / 2 + z * (D / 2 - 42);
      if (steel) { legs.add(round(44, L - 14, 44, 3), legMat, px, -DEEP - (L - 14) / 2, pz); legs.add(cyl(20, 10, 24), M.rubber, px, -H + 5, pz); legs.add(cyl(7, 12, 16), M.steel, px, -H + 13, pz); }
      else { legs.add(cyl(15, L, 32, 26), legMat, px + x * L * 0.03, -DEEP - L / 2, pz + z * L * 0.03, z * -0.06, 0, x * 0.06); legs.add(cyl(30, 6, 32), M.brass, px, -DEEP - 3, pz); }
    }
    if (steel) { for (const x of [42, W - 42]) legs.add(round(30, 30, D - 128, 3), legMat, x, -H + 120, D / 2); legs.add(round(W - 128, 30, 30, 3), legMat, W / 2, -H + 120, 42); }
    legs.end();
    const base = mesh(body, round(W - 14, 4, D - 14, 1.5), once('base', () => std(0x8b9092, { roughness: 0.9 })), W / 2, -DEEP + 2, D / 2);
    const top = new T.Group(), mark = mesh(top, new T.PlaneGeometry(190, 190), new T.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false, map: once('mark' + id, () => paint(256, 256, k => { k.strokeStyle = k.fillStyle = id === 'tea' ? '#f6ead8' : '#3a2616'; k.lineWidth = 3; k.beginPath(); k.arc(128, 104, 70, 0, 7); k.stroke(); font(k, 24, 600, 'center'); k.fillText('Delivery point', 128, 212); })) }), c.hand.x, 0.25, c.hand.z + 18, false); mark.rotation.x = -RX;
    let slab = null, thick = 0;
    return {
      body, top, topMat, sideMat, base, sides,
      thickness(t) { if (t === thick) return; thick = t; if (slab) { top.remove(slab); slab.geometry.dispose(); } const q = batch(top); q.add(round(W + 24, t, D + 24, Math.min(3, t / 2)), topMat, W / 2, -t / 2, D / 2); slab = q.end()[0]; slab.renderOrder = -1; top.userData.slab = slab; }
    };
  }

  // ---------- equipment that stays in place on the workbench ----------
  function code(w, h, lines, size) { return paint(w, h, c => { c.fillStyle = '#161a1e'; c.fillRect(0, 0, w, h); c.fillStyle = '#20262b'; c.fillRect(0, 0, w, size * 2); font(c, size * 0.9, 600); c.fillStyle = '#c9d1d6'; c.fillText('motion.cpp', size, size); lines.forEach(([t, k], i) => { c.font = `500 ${size}px Consolas,monospace`; c.fillStyle = '#5c676f'; c.fillText(i + 1, size, size * 3.4 + i * size * 1.6); c.fillStyle = ['#d5dde2', '#7fb4e6', '#8fc08a'][k]; c.fillText(t, size * 3, size * 3.4 + i * size * 1.6); }); }); }
  function equipment(g) {
    const b = batch(g), x = 600;                         // monitor
    b.add(round(220, 8, 130, 4), M.black, x, 4, 85); b.add(round(52, 240, 14, 6), M.black, x, 125, 42, -0.03); b.add(round(120, 120, 24, 8), M.black, x, 262, 52); b.add(round(546, 322, 16, 5), M.black, x, 272, 70);
    label(g, paint(1024, 588, (c, w, h) => {
      c.fillStyle = '#f4f5f5'; c.fillRect(0, 0, w, h); c.fillStyle = '#23292d'; c.fillRect(0, 0, w, 54); font(c, 26, 600); c.fillStyle = '#fff'; c.fillText('Motion planner', 24, 28); c.fillStyle = '#fff'; c.fillRect(24, 78, 560, 486); c.strokeStyle = '#e2e5e6'; c.lineWidth = 1; for (let i = 0; i <= 14; i++) { c.beginPath(); c.moveTo(24 + i * 40, 78); c.lineTo(24 + i * 40, 564); c.stroke(); } for (let i = 0; i <= 12; i++) { c.beginPath(); c.moveTo(24, 78 + i * 40); c.lineTo(584, 78 + i * 40); c.stroke(); }
      for (const [a, d] of [[150, 190], [250, 380], [450, 200]]) { c.fillStyle = '#d4d8da'; c.beginPath(); c.arc(a, d, 42, 0, 7); c.fill(); } c.strokeStyle = '#257de0'; c.lineWidth = 6; c.beginPath(); c.moveTo(70, 300); c.bezierCurveTo(200, 300, 260, 250, 340, 290); c.bezierCurveTo(420, 330, 470, 420, 530, 500); c.stroke(); c.fillStyle = '#257de0'; c.beginPath(); c.arc(70, 300, 14, 0, 7); c.fill(); c.beginPath(); c.arc(530, 500, 14, 0, 7); c.fill();
      ['Speed', 'Magnetic pull', 'Liquid rise'].forEach((t, i) => { const y = 78 + i * 166; c.fillStyle = '#fff'; c.fillRect(608, y, 392, 152); c.fillStyle = '#3b4348'; font(c, 21, 600); c.fillText(t, 624, y + 24); c.strokeStyle = '#257de0'; c.lineWidth = 3; c.beginPath(); for (let k = 0; k <= 60; k++) { const u = k / 60, v = i === 0 ? Math.min(1, 5 * u, 5 * (1 - u)) : i === 1 ? 0.35 + 0.5 * Math.exp(-(((u - 0.12) / 0.07) ** 2)) - 0.25 * Math.exp(-(((u - 0.88) / 0.07) ** 2)) : 0.1 + 0.6 * Math.abs(Math.sin(u * 9)) * (u < 0.25 || u > 0.75 ? 1 : 0.15); c.lineTo(624 + u * 360, y + 138 - v * 90); } c.stroke(); });
    }), 530, 304, x, 274, 78.6, 0, 0, 0, { emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.25 });
    const screen = g.children[g.children.length - 1]; screen.material.emissiveMap = screen.material.map;
    b.add(round(308, 13, 214, 6), M.alu, 200, 9, 382); for (const p of [-1, 1]) b.add(cyl(7, 30, 16), M.black, 200 + p * 90, 16, 277, 0, 0, RX); b.add(round(92, 0.8, 58, 0.4), M.steel, 200, 15.8, 446);       // laptop
    for (let r = 0; r < 5; r++) for (let i = 0; i < 14; i++) b.add(round(15.6, 1.6, 13, 0.6, 1), M.black, 200 - 122 + i * 18.8, 16.2, 310 + r * 17);
    const lid = group(g, 200, 15, 276), q = batch(lid); lid.rotation.x = -0.3; q.add(round(308, 206, 7, 3), M.alu, 0, 104, -3); q.add(round(302, 200, 1, 0.5), M.black, 0, 104, 0.9); q.end();
    label(lid, code(800, 510, [['// Anti-slosh move: two pulses, half a period apart', 2], ['float w = sqrtf(1.841f * G / R * tanhf(1.841f * h / R));', 0], ['float half = PI / w;', 0], ['for (float t = 0; t < T + half; t += DT) {', 1], ['  float s = 0.5f * (path(t) + path(t - half));', 0], ['  float d = lead(gap, mass, speed(t), accel(t));', 0], ['  moveTo(route(s) + heading(s) * d);', 0], ['}', 1]], 23), 286, 182, 0, 106, 1.6, 0, 0, 0, { emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.25 }); const l2 = lid.children[lid.children.length - 1]; l2.material.emissiveMap = l2.material.map;
    b.add(round(360, 14, 128, 6), M.printed, 610, 9, 490, 0.03); const cap = std(0x2b2f33, { roughness: 0.6 }); for (let r = 0; r < 5; r++) for (let i = 0; i < 17; i++) { if (r === 4 && i > 3 && i < 11) { if (i === 4) b.add(round(136, 6, 17, 2, 1), cap, 610 - 162 + 7 * 20.3, 18.5 - r, 446 + r * 21.5); continue; } b.add(round(17.6, 6, 17.6, 2, 1), cap, 610 - 162 + i * 20.3, 19.5 - r * 0.6, 446 + r * 21.5); }
    { const m = new T.SphereGeometry(1, 32, 20, 0, Math.PI * 2, 0, RX); m.scale(31, 34, 53); b.add(m, M.printed, 862, 1, 490); b.add(cyl(5, 8, 20), M.rubber, 862, 31, 463, 0, 0, RX); }
    b.end();
  }

  // ---------- objects on coasters. g is the top face of the coaster ----------
  const TEA = std(0xb06c35, { roughness: 0.12 }), COFFEE = std(0x35200f, { roughness: 0.1 }), WATER = new T.MeshPhysicalMaterial({ color: 0x8fc4d8, roughness: 0.03, transparent: true, opacity: 0.42 });
  function liquid(g, o, y, m, low = o.fluid.R) {
    const { R, h } = o.fluid, q = mesh(g, new T.CylinderGeometry(R - 0.5, low - 0.5, h, 44, 1), m, 0, y + h / 2, 0, false), A = q.geometry.attributes; q.renderOrder = 1; o.rim = y + h + o.fluid.free;
    o.surface = { q, y: Float32Array.from(A.position.array), cap: [...Array(A.position.count).keys()].filter(i => A.position.array[3 * i + 1] > 0), n: Float32Array.from(A.normal.array) };
  }
  const glassware = (g, pts) => { const m = mesh(g, lathe(pts, 56), M.glass); m.castShadow = false; m.renderOrder = 2; };
  function spectacles(g, y) {
    const p = group(g, 0, y, 0), b = batch(p), f = M.black;
    for (const s of [-1, 1]) { const r = new T.TorusGeometry(22, 1.9, 10, 40); r.scale(1.12, 0.86, 1); b.add(r, f, s * 34, 0, 0); b.add(tube([[s * 58, 5, 0], [s * 63, 5, -4], [s * 64, 5, -60], [s * 62, 2, -100], [s * 60, -14, -122]], 1.8, 24, 8), f); const l = mesh(p, new T.CircleGeometry(21.5, 36), M.glass, s * 34, 0, 0, false); l.scale.set(1.12, 0.86, 1); l.renderOrder = 2; }
    b.add(tube([[-11, 3, 0], [0, 8, 1], [11, 3, 0]], 1.9, 12, 8), f); b.end(); return p;
  }
  const MAKE = {
    water(g, o) { glassware(g, [[0, 0], [33.5, 0], [34.4, 1.2], [36, 84], [35.3, 84.6], [34.4, 84], [32.2, 7], [30, 6], [0, 6]]); liquid(g, o, 6.4, WATER); },
    tea(g, o) { glassware(g, [[0, 0], [24, 0], [25, 1.4], [25.4, 12], [27.6, 68], [27, 68.6], [26.3, 68], [24.2, 9], [22, 8], [0, 8]]); liquid(g, o, 8.2, TEA); },
    mug(g, o) { const m = std(0x2f4a5c, { roughness: 0.22 }), b = batch(g); b.add(lathe([[0, 0], [37, 0], [40.6, 3], [41.6, 92], [40.4, 94], [38.4, 94], [37.4, 92], [37.2, 8], [34, 6], [0, 6]], 56), m); b.add(tube([[39, 78, 0], [58, 80, 0], [68, 64, 0], [66, 38, 0], [54, 24, 0], [39, 22, 0]], 5.4, 32, 12), m); b.end(); liquid(g, o, 6.2, COFFEE); },
    cup(g, o) { const b = batch(g); b.add(lathe([[0, 0], [19, 0], [21, 3], [22, 5], [31, 14], [37, 28], [39.6, 54], [39, 55.4], [38, 55], [36.4, 30], [30, 16], [20, 5.4], [0, 5]], 56), M.ceramic); b.add(tube([[37, 44, 0], [52, 46, 0], [58, 36, 0], [51, 23, 0], [35, 20, 0]], 3.4, 28, 10), M.ceramic); b.add(new T.TorusGeometry(38.9, 0.7, 8, 56), M.gold, 0, 50, 0, RX); b.end(); liquid(g, o, 5.4, TEA, 21); },
    pills(g, o) {
      const b = batch(g), hue = [0xb5532f, 0xc58a2a, 0x8a9a3a, 0x3f8f6a, 0x3a86a0, 0x4b62a8, 0x7d5aa0]; b.add(round(92, 19, 40, 3), once('organiser', () => std(0xeef1f2, { roughness: 0.3 })), 0, 9.6, 0);
      hue.forEach((h, i) => { b.add(round(12, 3.4, 33, 1.2), std(h, { roughness: 0.35 }), -38.4 + i * 12.8, 20.2, -1); b.add(box(5, 1.4, 3), M.white, -38.4 + i * 12.8, 20.6, 16.4); });
      label(g, paint(512, 64, c => { font(c, 42, 700, 'center'); c.fillStyle = '#fff'; [...'SMTWTFS'].forEach((t, i) => c.fillText(t, 512 * (i + 0.5) / 7, 34)); }), 89.6, 11, 0, 22.1, -2, -RX, 0, 0, { transparent: true }); b.end();
      o.light = std(0x5a4a10, { emissive: 0xffc400, emissiveIntensity: 0 }); mesh(g, round(70, 4, 1.4, 0.6), o.light, 0, 9, 20.3, false);
    },
    specs(g) { const b = batch(g), w = WOOD.walnut(); b.add(round(58, 9, 44, 4), w, 0, 4.6, -6); b.add(round(20, 62, 17, 8, 4), w, 0, 38, -8, 0.05); b.add(round(15, 26, 26, 7, 4), w, 0, 58, 1); b.end(); spectacles(g, 62).position.z = 12; },
    bowl(g) {
      const b = batch(g); b.add(lathe([[0, 0], [27, 0], [28, 2], [44, 18], [50, 42], [52, 44], [50, 45], [47.6, 42], [42, 19], [26, 4], [0, 4]], 56), M.steel); const r = rng(12), s = std(0xd99a26, { roughness: 0.28 }); b.add(cyl(45.4, 3, 48, 46.4), s, 0, 32, 0); for (let i = 0; i < 16; i++) { const a = r() * 6.3, d = r() * 36; b.add(round(4 + r() * 3, 1, 3, 0.4, 1), i % 4 ? M.green : M.red, d * Math.cos(a), 34, d * Math.sin(a), 0, a, 0.2); }
      b.add(tube([[4, 34, 2], [30, 45, -12], [58, 66, -28], [76, 72, -37]], 2.4, 20, 8), M.steel); b.end();
    },
    book(g) {
      const b = batch(g), c = std(0x27455c, { roughness: 0.55 }), p = std(0xf1ecdf, { roughness: 0.9 }); b.add(round(92, 2.4, 128, 0.8), c, 0, 1.4, 0); b.add(box(86, 19, 122), p, 1.4, 12, 0); b.add(round(92, 2.4, 128, 0.8), c, 0, 22.6, 0); b.add(round(4, 23, 128, 1.8), c, -44.4, 12, 0); b.end();
      label(g, paint(352, 496, (k, w, h) => { k.fillStyle = '#27455c'; k.fillRect(0, 0, w, h); k.strokeStyle = '#d9c48c'; k.lineWidth = 3; k.strokeRect(24, 24, w - 48, h - 48); k.fillStyle = '#f2ead2'; font(k, 44, 700, 'center'); k.fillText('Engineering', w / 2, 150); k.fillText('Mechanics', w / 2, 204); k.beginPath(); k.arc(w / 2, 340, 56, 0, 7); k.moveTo(w / 2 - 56, 340); k.lineTo(w / 2 + 56, 340); k.moveTo(w / 2, 284); k.lineTo(w / 2, 396); k.stroke(); }), 89, 125, 0.5, 23.9, 0, -RX);
    },
    meter(g) {
      const b = batch(g); b.add(round(76, 30, 128, 9, 4), M.yellow, 0, 15.2, 0); b.add(round(66, 31.4, 118, 7, 4), M.printed, 0, 15.6, 0); b.add(cyl(19, 5, 40, 17), M.black, 0, 33.4, 12); b.add(round(5, 4, 32, 1.6), M.white, 0, 36.6, 12); for (const [x, m] of [[-20, M.black], [0, M.red], [20, M.red]]) { b.add(cyl(6, 1.6, 24), m, x, 31.6, 46); b.add(cyl(3, 0.5, 20), M.rubber, x, 32.6, 46); } b.end();
      label(g, paint(256, 128, (c, w, h) => { c.fillStyle = '#b9c4ab'; c.fillRect(0, 0, w, h); c.fillStyle = '#1c231b'; c.font = '700 78px Consolas,monospace'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText('12.04', 212, 68); c.font = '700 30px Consolas,monospace'; c.fillText('V', 240, 88); }), 54, 27, 0, 31.6, -37, -RX, 0, 0, { roughness: 0.2 });
    },
    tools(g) {
      const b = batch(g); b.add(round(84, 34, 46, 5), WOOD.beech(), 0, 17, 0); [[-29, M.red, 62], [-10, M.yellow, 74], [10, M.blue, 58], [29, M.green, 68]].forEach(([x, m, n]) => { b.add(cyl(2.6, 40, 14), M.steel, x, 34 + 12, 0); b.add(lathe([[0, 0], [6, 0], [7, 6], [10.5, 14], [10.5, n - 10], [7.5, n], [0, n + 1]], 18), m, x, 58, 0); b.add(cyl(10.8, 7, 6), M.black, x, 58 + n * 0.55, 0); }); b.end();
    },
    phone(g) {
      const b = batch(g); b.add(round(72, 7, 66, 3), M.alu, 0, 3.6, 0); b.add(round(48, 70, 5, 2.4), M.alu, 0, 38, -14, -0.3); b.add(round(48, 5, 16, 2), M.alu, 0, 10, 10); b.end(); const p = group(g, 0, 13, 7), q = batch(p); p.rotation.x = -0.3; q.add(round(71, 146, 8, 3.8, 4), M.black, 0, 73, 0); q.end();
      label(p, paint(256, 540, (c, w, h) => { c.fillStyle = '#1d3340'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; font(c, 66, 600, 'center'); c.fillText('10:24', w / 2, 130); font(c, 22, 500, 'center'); c.fillText('Wednesday 23 December', w / 2, 184); c.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 12; i++) { const x = 28 + (i % 4) * 54, y = 300 + Math.floor(i / 4) * 66; c.fillRect(x, y, 38, 38); } }), 66, 140, 0, 73, 4.2, 0, 0, 0, { roughness: 0.15, emissive: 0x31424c, emissiveIntensity: 0.6 });
    },
    plate(g) {
      const b = batch(g), k = std(0xc98f4e, { roughness: 0.85 }), d = std(0x8c5a2a, { roughness: 0.9 }); b.add(lathe([[0, 0], [30, 0], [32, 2], [56, 8], [60, 11], [58, 12], [32, 5], [0, 5]], 64), M.ceramic); const r = rng(4);
      [[-22, 6, -10], [22, 6, -8], [0, 6, 22], [-8, 14, -2], [16, 14, 10], [2, 22, 4]].forEach(([x, y, z]) => { b.add(round(38, 8, 38, 4, 3), k, x, y + 4, z, 0.04 * r(), r() * 2, 0.05 * r()); for (let i = 0; i < 9; i++) b.add(cyl(1.2, 0.4, 8), d, x - 10 + (i % 3) * 10, y + 8.2, z - 10 + Math.floor(i / 3) * 10); }); b.end();
    },
    remote(g) {
      const b = batch(g); b.add(round(44, 17, 156, 7, 4), M.black, 0, 8.7, 0); b.add(cyl(5.4, 1.6, 24), M.red, -11, 17.4, -64); b.add(cyl(13, 1.8, 36), M.printed, 0, 17.4, -34); b.add(cyl(5.2, 2.6, 24), M.nylon, 0, 17.6, -34); for (let r = 0; r < 5; r++) for (let i = 0; i < 3; i++) b.add(round(8.4, 2, 6, 0.9, 1), r > 3 ? [M.red, M.green, M.blue][i] : M.nylon, -12 + i * 12, 17.4, -8 + r * 14); b.end();
    },
    test(g, o) { const c = group(g), b = batch(c), m = once('testcup', () => std(0x3d5a6c, { roughness: 0.35, side: T.DoubleSide })); b.add(lathe([[36, 0], [37, 1], [37, 4], [35.4, 5], [27, 80], [25, 82], [0, 82], [0, 79.6], [24, 79.6], [33.6, 4], [34, 0]], 56), m); b.add(lathe([[34.9, 14], [33.3, 28]], 56), M.white, 0, 0, 0); b.end(); c.children[1].scale.set(1.012, 1, 1.012); o.shell = c; }
  };
  function thing(parent, o) {
    const g = o.view = group(parent, o.x, 0, o.z), b = batch(g), e = o.pair ? 9 : 0;      // e: extra height of the coaster with two magnets g.userData.o = o;
    const cork = once('cork', () => { const t = pixels(128, 128, (x, y) => { const n = noise(x / 3, y / 3), d = noise(x / 7 + 40, y / 7) > 0.72 ? 0.72 : 1, s = (0.82 + 0.24 * n) * d; return [196 * s, 152 * s, 104 * s, 120 + n * 90]; }); const m = std(0xffffff, { ...t, bumpScale: 0.01, roughness: 0.95 }); m.userData.mm = [70, 70]; return m; });
    b.add(lathe([[0, 0.2], [43.4, 0.2], [45, 1.6], [45, 5.8 + e], [43.8, 7.4 + e], [41.4, 7.4 + e], [41, 6.4 + e]], 64), M.printed); b.add(cyl(41.2, 1, 56), cork, 0, 6.3 + e, 0); b.end();
    o.ring = mesh(g, new T.TorusGeometry(47.5, 1.7, 10, 64).rotateX(RX), new T.MeshBasicMaterial({ color: 0xffd400, transparent: true, opacity: 0, toneMapped: false }), 0, 2.4, 0, false); o.ring.renderOrder = 3;
    o.top = group(g, 0, 6.9 + e, 0); (MAKE[o.kind || o.id])(o.top, o); return g;
  }
  return { room, table, equipment, thing, DEEP };
})();
