// Things that stand on the coasters and beside the table, drawn from the sizes in the design's own scene list.
import * as THREE from 'three';

const std = o => new THREE.MeshStandardMaterial(o), phy = o => new THREE.MeshPhysicalMaterial(o);
export const glass = () => phy({ color: '#f4fbfb', roughness: .04, transparent: true, opacity: .34, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1, clearcoatRoughness: .03 });
export function rounded(w, d, h, r = 2, seg = 5) {
  const b = Math.min(r, h / 2 - .01, w / 2 - .01, d / 2 - .01), s = new THREE.Shape(), x = w / 2 - b, y = d / 2 - b, k = Math.max(.01, r - b + .01);
  s.moveTo(-x + k, -y); s.lineTo(x - k, -y); s.quadraticCurveTo(x, -y, x, -y + k); s.lineTo(x, y - k); s.quadraticCurveTo(x, y, x - k, y); s.lineTo(-x + k, y); s.quadraticCurveTo(-x, y, -x, y - k); s.lineTo(-x, -y + k); s.quadraticCurveTo(-x, -y, -x + k, -y);
  const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: seg, curveSegments: seg }); g.translate(0, 0, -h / 2 + b); return g;
}
const lathe = (pts, seg = 72) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(p[0], .001), p[1])), seg); g.rotateX(Math.PI / 2); return g; };
const tube = (pts, d, closed = false, n = 64) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'centripetal'), n, d / 2, 12, closed);
function words(text, ink, bg, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = ink; g.font = `700 ${h * .5}px "Hanken Grotesk", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function skin(s, p, teak) {
  const f = s.finish, color = s.color || p.color || '#8b8f94';
  if (f === 'wood') return phy({ color, roughness: .5, map: teak || null, clearcoat: .2, clearcoatRoughness: .4 });
  if (p.material === 'Cast iron') return std({ color: '#33363a', roughness: .5, metalness: .55 });
  return f === 'gloss' ? phy({ color, roughness: .3, clearcoat: .7, clearcoatRoughness: .1 }) : std({ color, roughness: f === 'fabric' ? .95 : f === 'matte' ? .75 : .5 });
}

const MODELS = {
  eyeglasses([w, d, h]) {
    const g = new THREE.Group(), frame = phy({ color: '#2a1a12', roughness: .3, clearcoat: .6, clearcoatRoughness: .15 }), lens = phy({ color: '#dfeef2', roughness: .03, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false }), y = -d / 2 + 6, cz = h * .56;
    for (const s of [-1, 1]) {
      const cx = s * w * .27, ring = Array.from({ length: 28 }, (_, i) => { const a = i / 28 * 2 * Math.PI, c = Math.cos(a), q = Math.sin(a); return [cx + Math.sign(c) * Math.abs(c) ** .8 * w * .205, y, cz + Math.sign(q) * Math.abs(q) ** .85 * h * .42]; });
      g.add(new THREE.Mesh(tube(ring, 3.6, true, 90), frame)); const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40), lens); m.rotation.x = Math.PI / 2; m.scale.set(w * .2, h * .41, 1); m.position.set(cx, y, cz); g.add(m);
      g.add(new THREE.Mesh(tube([[s * (w / 2 - 3), y, cz + 7], [s * (w / 2 + .5), y + 5, cz + 6], [s * (w / 2 + .5), y + d * .45, cz + 1], [s * (w / 2 - 1), y + d * .78, cz - 5], [s * (w / 2 - 3), y + d - 8, 2.5]], 3.4), frame));
    }
    g.add(new THREE.Mesh(tube([[-w * .075, y, cz + 4], [0, y - 2.5, cz + 8.5], [w * .075, y, cz + 4]], 3.8, false, 20), frame)); return g;
  },
  bowl([w, , h], p) {
    const R = w / 2, g = new THREE.Group(); g.add(new THREE.Mesh(lathe([[0, 0], [R * .42, 0], [R * .44, 1.5], [R * .43, 6], [R * .7, h * .34], [R * .92, h * .72], [R, h - 1], [R - .8, h], [R - 2.6, h - .8], [R * .87, h * .7], [R * .66, h * .38], [R * .4, 10], [0, 9]]), phy({ color: p.color, roughness: .28, clearcoat: .8, clearcoatRoughness: .08, side: THREE.DoubleSide }))); return g;
  },
  book([w, d, h], p) {
    const g = new THREE.Group(), cover = std({ color: p.color, roughness: .55 }), paper = std({ color: '#ece5d3', roughness: .9 }), put = (a, m, x, y, z) => { const q = new THREE.Mesh(a, m); q.position.set(x, y, z); g.add(q); return q; };
    put(rounded(w - 6, d - 8, h - 5, .6, 1), paper, 1.5, 0, h / 2); put(rounded(w, d, 2.4, 1, 2), cover, 0, 0, 1.2); put(rounded(w, d, 2.4, 1, 2), cover, 0, 0, h - 1.2); put(rounded(3, d, h - .6, 1.2, 3), cover, -w / 2 + 1.4, 0, h / 2);
    const gold = std({ color: '#d9b25a', roughness: .35, metalness: .7 }); put(rounded(w * .6, 1.6, .3, .1, 1), gold, 2, d * .3, h + .1); put(rounded(w * .6, 1.6, .3, .1, 1), gold, 2, d * .12, h + .1); put(rounded(w * .42, 7, .3, .1, 1), gold, 2, d * .21, h + .1); return g;
  }
};

export function makeProp(p, teak) {
  const g = new THREE.Group();
  if (p.model) { const m = MODELS[p.model](p.size, p); g.add(m); }
  for (const s of p.shapes || []) {
    let geo, mat = p.material === 'Glass' ? glass() : skin(s, p, teak);
    if (s.box) {
      geo = rounded(...s.box, s.round || .5); const m = new THREE.Mesh(geo, mat);
      if (s.text) { const [w, d, h] = s.box, q = new THREE.Mesh(new THREE.PlaneGeometry(w - 1.5, w - 1.5), std({ map: words(s.text, s.ink, s.color, 128, 128), roughness: .5 })); q.position.z = h / 2 + .05; m.add(q); }
      if (s.at) m.position.set(...s.at); if (s.turn) m.rotation.set(...s.turn.map(a => a * Math.PI / 180), 'ZYX'); g.add(m); continue;
    }
    if (s.lathe) { const w = s.wall || 2, o = s.lathe, inn = o.slice(1).reverse().map(([r, z], i) => [r - w, i === o.length - 2 ? w : z]); geo = lathe([...o, [o.at(-1)[0] - w / 2, o.at(-1)[1] + w * .3], ...inn, [0, w]], 96); if (p.material !== 'Glass') mat.side = THREE.DoubleSide; }
    else if (s.cylinder) { const [d, h] = s.cylinder, b = Math.min(2.5, h / 4); geo = lathe([[0, -h / 2], [d / 2 - b, -h / 2], [d / 2 - b * .3, -h / 2 + b * .3], [d / 2, -h / 2 + b], [d / 2, h / 2 - b], [d / 2 - b * .3, h / 2 - b * .3], [d / 2 - b, h / 2], [0, h / 2]]); }
    else if (s.ball) { const q = Array.isArray(s.ball) ? s.ball : [s.ball, s.ball, s.ball]; geo = new THREE.SphereGeometry(.5, 48, 32); geo.scale(...q); }
    else if (s.tube) geo = tube(s.tube, s.d);
    const m = new THREE.Mesh(geo, mat); if (s.at) m.position.set(...s.at); g.add(m);
  }
  if (p.turn) g.rotation.set(...p.turn.map(a => a * Math.PI / 180), 'ZYX');
  g.traverse(o => { if (o.isMesh) { const clear = o.material.transparent; o.castShadow = !clear; o.receiveShadow = !clear; if (clear) o.renderOrder = 6; } });
  const outer = new THREE.Group(); outer.add(g); outer.inner = g; return outer;
}

// A liquid whose surface can lean. `wall` is the glass outline, `ml` the volume.
export function makeLiquid(shape, ml, look) {
  const w = shape.wall, [, a] = shape.lathe, b = shape.lathe.at(-1), r0 = a[0] - w, r1 = b[0] - w, H = b[1], radius = z => r0 + (r1 - r0) * z / H, seg = 64, g = new THREE.BufferGeometry(), n = seg + 1;
  const pos = new Float32Array((n * 3 + 1) * 3), idx = []; for (let i = 0; i < seg; i++) { idx.push(i, i + 1, n + i + 1, i, n + i + 1, n + i, 2 * n + i, 2 * n + i + 1, 3 * n); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, look); m.renderOrder = 5; m.frustumCulled = false;
  const full = ml * 1000; let V = full; const level = v => { let lo = w, hi = H; for (let k = 0; k < 30; k++) { const z = (lo + hi) / 2, r = (radius(w) + radius(z)) / 2; (Math.PI * r * r * (z - w) < v) ? lo = z : hi = z; } return lo; };
  function draw(lean, dir) { const z = level(V), r = radius(z) - .15; for (let i = 0; i < n; i++) { const t = i / seg * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), y = Math.min(H + 1, z + lean * Math.cos(t - dir)); pos.set([(r0 - .15) * c, (r0 - .15) * s, w + .1], i * 3); pos.set([r * c, r * s, y], (n + i) * 3); pos.set([r * c, r * s, y], (2 * n + i) * 3); } pos.set([0, 0, z], 3 * n * 3); g.attributes.position.needsUpdate = true; g.computeVertexNormals(); }
  draw(0, 0); return { mesh: m, draw, rim: () => H - level(V), get ml() { return V / 1000; }, spill(v) { V = Math.max(0, V - v * 1000); }, refill() { V = full; } };
}

export function makeScreen() {
  const c = document.createElement('canvas'); c.width = 1120; c.height = 600; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(268, 143.6), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); mesh.position.z = 4.7; let last = null;
  return { mesh, say(text) { if (text === last) return; last = text; g.fillStyle = '#0c131b'; g.fillRect(0, 0, 1120, 600); g.fillStyle = '#7fb6d6'; g.font = '500 44px "Hanken Grotesk", sans-serif'; g.textAlign = 'left'; g.fillText('Polarity', 70, 100); g.fillStyle = '#dff3ff'; g.font = '600 104px "Hanken Grotesk", sans-serif'; const lines = []; let l = ''; for (const q of text.split(' ')) { if (g.measureText(l + q).width > 960) { lines.push(l.trim()); l = ''; } l += q + ' '; } lines.push(l.trim()); lines.forEach((s, i) => g.fillText(s, 70, 330 + i * 116)); t.needsUpdate = true; } };
}
