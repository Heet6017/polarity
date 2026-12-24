// The living room. Its light was calculated beforehand and stored as a picture, so it costs almost nothing to draw.
import * as THREE from 'three';
import { unpack, readMesh, toGeometry, picture } from './table.js';

const FLAT = { floor: ['floor', 2400, 1200], rug: ['rug', 2700, 2000, 1350, 1150] }, BOXED = { wood: ['oak', 1000, 250], table: ['teak', 1000, 250], frame: ['teak', 1000, 250], sofa: ['sofa', 260, 260], curtain: ['linen', 90, 90, 0, 0, 1], cushion: ['linen', 120, 120, 0, 0, 1], pillow: ['linen', 120, 120, 0, 0, 1], pouf: ['linen', 110, 110, 0, 0, 1] };

export async function makeRoom(data, looks) {
  const { head } = data, buf = await unpack(data.blob), root = new THREE.Group(), tex = {};
  const light = new THREE.TextureLoader().load(data.light, () => dispatchEvent(new Event('polarity-draw'))); light.colorSpace = THREE.SRGBColorSpace; light.flipY = false; light.channel = 1; light.anisotropy = 4;
  const get = n => tex[n] ||= picture(looks[n]);
  for (const p of head.parts) {
    const m = p.mesh, n = m.v, g = readMesh(buf, m), geo = toGeometry({ pos: g.pos, idx: g.idx }), q = new Uint16Array(buf, m.u, n * 2), uv1 = new Float32Array(n * 2), ax = new Uint8Array(buf, m.a, n), uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { uv1[i * 2] = q[i] / 65535; uv1[i * 2 + 1] = 1 - q[n + i] / 65535; }
    const spec = FLAT[p.name] || BOXED[p.name], mat = new THREE.MeshBasicMaterial({ color: p.color, lightMap: light, lightMapIntensity: Math.PI * head.lightScale, side: p.name === 'curtain' || p.name === 'paper' ? THREE.DoubleSide : THREE.FrontSide });
    if (spec) {
      const [name, w, h, ox = 0, oy = 0, keep] = spec, flat = FLAT[p.name];
      for (let i = 0; i < n; i++) { const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2], [a, b] = flat ? [x, y] : ax[i] === 2 ? [x, y] : ax[i] === 1 ? [x, z] : [y, z]; uv[i * 2] = (a + ox) / w; uv[i * 2 + 1] = (b + oy) / h; }
      mat.map = get(name); if (!keep) mat.color.set('#ffffff');
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2)); const mesh = new THREE.Mesh(geo, mat); mesh.name = p.name; root.add(mesh);
  }
  // leaves carry their own light, stored per corner
  { const m = head.leaves, g = readMesh(buf, m), geo = toGeometry({ pos: g.pos, idx: g.idx }), c = new Uint8Array(buf, m.rgb, m.v * 3), col = new Float32Array(m.v * 3), k = new THREE.Color();
    for (let i = 0; i < m.v; i++) k.setRGB(c[i * 3] / 255, c[i * 3 + 1] / 255, c[i * 3 + 2] / 255, THREE.SRGBColorSpace).multiplyScalar(head.leafScale).toArray(col, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); root.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))); }
  const put = (geo, mat, x, y, z, f) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); f && f(m); root.add(m); return m; };
  put(new THREE.PlaneGeometry(3000, 2000), new THREE.MeshBasicMaterial({ map: picture(looks.outside, false), color: new THREE.Color(1.5, 1.5, 1.5) }), 2880, -600, 1350, m => { m.up.set(0, 0, 1); m.lookAt(-1000, -600, 1350); });
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 2.1) }); put(new THREE.SphereGeometry(34, 20, 14), glow, 1960, -2690, 1145); put(new THREE.SphereGeometry(34, 20, 14), glow, 1430, 1880, 962); put(new THREE.SphereGeometry(50, 20, 14), glow, 0, -300, 2190);
  for (const [name, x, w, h] of [['art1', -620, 400, 600], ['art2', 120, 400, 600]]) put(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: picture(looks[name], false), color: new THREE.Color(.72, .7, .66) }), x, 2250 - 16 - 21.5, 1650, m => { m.up.set(0, 0, 1); m.lookAt(x, -1000, 1650); });
  // surroundings for reflections and soft light on the table
  const e = head.env, src = new Uint8Array(buf, e.at, e.w * e.h * 4), n = e.w * e.h, half = new Uint16Array(n * 4), H = THREE.DataUtils.toHalfFloat, one = H(1);
  for (let i = 0; i < n; i++) { const s = 2 ** (src[3 * n + i] - 128) / 255; half[i * 4] = H(src[i] * s); half[i * 4 + 1] = H(src[n + i] * s); half[i * 4 + 2] = H(src[2 * n + i] * s); half[i * 4 + 3] = one; }
  const env = new THREE.DataTexture(half, e.w, e.h, THREE.RGBAFormat, THREE.HalfFloatType); env.mapping = THREE.EquirectangularReflectionMapping; env.colorSpace = THREE.LinearSRGBColorSpace; env.minFilter = env.magFilter = THREE.LinearFilter; env.needsUpdate = true;
  return { root, env };
}
