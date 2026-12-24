// The exact tipoi design: 548 parts, their joints, belts and outlines. Millimetres, z up.
import * as THREE from 'three';

export async function unpack(blob) {
  const raw = Uint8Array.from(atob(blob), c => c.charCodeAt(0));
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
// Stored as whole numbers, one run per axis. Returns ordinary float arrays.
export function readMesh(buf, m) {
  const n = m.v, p = new Int16Array(buf, m.p, n * 3), q = new Int8Array(buf, m.n, n * 3), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  for (let a = 0; a < 3; a++) for (let i = 0; i < n; i++) { pos[i * 3 + a] = (p[a * n + i] + 32767) * m.k[a] + m.lo[a]; nor[i * 3 + a] = q[a * n + i] / 127; }
  return { pos, nor, idx: m.w ? new Uint32Array(buf, m.i, m.t * 3) : new Uint16Array(buf, m.i, m.t * 3) };
}
export function toGeometry({ pos, nor, idx }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); if (nor) g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
export function picture(uri, repeat = true) {
  const t = new THREE.TextureLoader().load(uri, () => { dispatchEvent(new Event('polarity-draw')); });
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

const GRAIN = { front_board: 0, back_board: 0, side_board: 1, leg: 2, corner_block: 0, coaster_wood: 0 };
function look(file, material) {
  if (file === 'coaster_wood') return 'disc';
  if (file in GRAIN) return 'teak';
  if (file === 'top_panel') return 'top';
  if (file === 'cover') return 'clear';
  if (file === 'stone') return 'stone';
  if (file === 'magnet') return 'magnet';
  if (file === 'extrusion' || file === 'beam') return 'rail';
  if (material === 'FR4') return 'board';
  if (/steel|6061|brass|nickel/i.test(material) && !['motor_bracket', 'set_screw', 'motor', 'servo'].includes(file)) return 'metal';
  if (material === 'Felt' || material === 'Neoprene with glass cord') return 'cloth';
  return 'plastic';
}
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Zax = new THREE.Vector3(0, 0, 1);
const about = (axis, angle, x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationAxis(axis, angle)).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z));
const shift = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const RAD = Math.PI / 180, ROD = 45, BUTTONS = [[-300, -311], [0, -311], [300, -311], [-438, -150], [-438, 150], [438, 150], [438, -150]];
export const COASTERS = ['water', 'tea', 'medicine', 'spectacles', 'bowl', 'book', 'spare'];
export const HOME = { water: [-302.5, 175.5], tea: [-167.5, 185.5], medicine: [-32.5, 175.5], spectacles: [97.5, 185.5], bowl: [287.5, 165.5], book: [287.5, -114.5], spare: [-302.5, -100] };

export async function makeTable(data, looks) {
  const { head } = data, buf = await unpack(data.blob), N = head.bodies.length, root = new THREE.Group();
  const bodies = head.bodies.map(([id, name, shape, file, group, color, material, grams, m], i) => ({
    i, id, name, shape, file: head.files[file], group, color, material, grams, look: look(head.files[file].f, material),
    rest: new THREE.Matrix4().set(m[0], m[3], m[6], m[9], m[1], m[4], m[7], m[10], m[2], m[5], m[8], m[11], 0, 0, 0, 1),
    now: new THREE.Matrix4(), off: new THREE.Vector3(), spin: 0, spinAxis: Zax, shown: true, tint: null
  }));
  const at = Object.fromEntries(bodies.map(b => [b.id, b]));

  // ---- materials ----
  const teak = picture(looks.teak), disc = picture(looks.disc);
  const std = o => new THREE.MeshStandardMaterial(o), phy = o => new THREE.MeshPhysicalMaterial(o);
  const mats = {
    teak: phy({ map: teak, roughness: .5, clearcoat: .22, clearcoatRoughness: .4 }), disc: phy({ map: disc, roughness: .5, clearcoat: .2, clearcoatRoughness: .4 }),
    top: phy({ roughness: .42, clearcoat: .35, clearcoatRoughness: .16 }), clear: phy({ roughness: .08, transparent: true, opacity: .26, depthWrite: false, side: THREE.DoubleSide }),
    stone: std({ roughness: .5 }), magnet: std({ roughness: .2, metalness: 1 }), rail: std({ roughness: .42, metalness: .55 }), board: phy({ roughness: .5, clearcoat: .4, clearcoatRoughness: .25 }),
    metal: std({ roughness: .4, metalness: .82 }), cloth: std({ roughness: .95 }), plastic: std({ roughness: .5 })
  };

  for (const m of Object.values(mats)) m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n#ifdef CUT\nif(!gl_FrontFacing) gl_FragColor=vec4(diffuseColor.rgb*.8,1.);\n#endif'); };
  // ---- shapes: grain direction gives the wood its picture coordinates ----
  const paint = head.palette.map(c => c && new THREE.Color(c)), shapes = head.shapes.map((m, k) => {
    const g = readMesh(buf, m), user = bodies.find(b => b.shape === k), own = new THREE.Color(user.color), col = new Float32Array(m.v * 3).fill(1);
    if (m.c !== undefined) { const c = new Uint8Array(buf, m.c, m.v); for (let i = 0; i < m.v; i++) (c[i] ? paint[c[i]] : own).toArray(col, i * 3); }
    const geo = toGeometry({ pos: g.pos, nor: g.nor, idx: new Uint32Array(g.idx) }); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const uv = new Float32Array(m.v * 2);
    if (user.look === 'teak' || user.look === 'disc') {
      const u = GRAIN[user.file.f] ?? 0, [p, q] = [0, 1, 2].filter(a => a !== u), jx = (k * .377) % 1, jy = (k * .619) % 1;
      for (let i = 0; i < m.v; i++) { const n = [0, 1, 2].map(a => Math.abs(g.nor[i * 3 + a])), end = n[u] > n[p] && n[u] > n[q], c = end ? p : u, d = end ? q : n[p] > n[q] ? q : p; uv[i * 2] = g.pos[i * 3 + c] / (end ? 9000 : 1000) + jx; uv[i * 2 + 1] = g.pos[i * 3 + d] / 250 + jy; }
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.computeBoundingBox(); geo.computeBoundingSphere(); geo.painted = m.c !== undefined; return geo;
  });

  // ---- one batch per material: a few draw calls for the whole machine ----
  const batches = {}, white = new THREE.Color(1, 1, 1), WOOD = new Set(['teak', 'disc']);
  for (const [name, material] of Object.entries(mats)) {
    const mine = bodies.filter(b => b.look === name && b.file.f !== 'belt'); if (!mine.length) continue;
    const used = [...new Set(mine.map(b => b.shape))], mesh = new THREE.BatchedMesh(mine.length, used.reduce((s, k) => s + shapes[k].attributes.position.count, 0), used.reduce((s, k) => s + shapes[k].index.count, 0), material);
    material.vertexColors = true; mesh.sortObjects = false; mesh.castShadow = name !== 'clear'; mesh.receiveShadow = name !== 'clear'; mesh.frustumCulled = false;
    const ids = Object.fromEntries(used.map(k => [k, mesh.addGeometry(shapes[k])])); mesh.owner = [];
    for (const b of mine) { b.slot = mesh.addInstance(ids[b.shape]); b.mesh = mesh; mesh.owner[b.slot] = b; b.base = shapes[b.shape].painted || WOOD.has(name) ? white : new THREE.Color(b.color); mesh.setColorAt(b.slot, b.base); }
    if (name === 'clear') mesh.renderOrder = 3; batches[name] = mesh; root.add(mesh);
  }

  // ---- outlines: every sharp edge of every part in one draw call. The part's position comes from a small data picture ----
  const place = new Float32Array(N * 16), placeTex = new THREE.DataTexture(place, 4, N, THREE.RGBAFormat, THREE.FloatType);
  let lines = null;
  function outlines() {
    if (lines) return lines;
    const per = shapes.map(g => new THREE.EdgesGeometry(g, 28).attributes.position.array), list = bodies.filter(b => b.mesh); let n = 0; for (const b of list) n += per[b.shape].length / 3;
    const pos = new Float32Array(n * 3), who = new Float32Array(n), lite = new Float32Array(n), c = new THREE.Color(); let o = 0;
    // very dark parts get light outlines, so that they stay visible on the dark background
    for (const b of list) { const e = per[b.shape], k = o + e.length / 3; pos.set(e, o * 3); who.fill(b.i, o, k); c.set(b.color); lite.fill(c.r + c.g + c.b < .12 ? 1 : 0, o, k); o = k; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('who', new THREE.BufferAttribute(who, 1)); g.setAttribute('lite', new THREE.BufferAttribute(lite, 1));
    // the last number of each matrix says: 0 hidden, 1 shown, 2 chosen
    const m = new THREE.ShaderMaterial({ uniforms: { place: { value: placeTex }, ink: { value: new THREE.Color('#141210') }, alpha: { value: .72 } }, transparent: true, clipping: true,
      vertexShader: `attribute float who; attribute float lite; uniform sampler2D place; uniform vec3 ink; varying vec3 vInk;
#include <clipping_planes_pars_vertex>
void main(){ int r=int(who+.5); mat4 M=mat4(texelFetch(place,ivec2(0,r),0),texelFetch(place,ivec2(1,r),0),texelFetch(place,ivec2(2,r),0),texelFetch(place,ivec2(3,r),0)); float f=M[3][3]; M[3][3]=1.; vInk=f>1.5?vec3(1.,.66,0.):mix(ink,vec3(.13,.14,.15),lite); vec4 mvPosition=modelViewMatrix*M*vec4(position,1.); gl_Position=f>.5?projectionMatrix*mvPosition:vec4(2.,2.,2.,1.);
#include <clipping_planes_vertex>
}`, fragmentShader: `varying vec3 vInk; uniform float alpha;
#include <clipping_planes_pars_fragment>
void main(){
#include <clipping_planes_fragment>
gl_FragColor=vec4(vInk,alpha);
#include <colorspace_fragment>
}` });
    lines = new THREE.LineSegments(g, m); lines.frustumCulled = false; lines.renderOrder = 2; root.add(lines); return lines;
  }

  // ---- belts: a flat ribbon along the design's own belt path, redrawn when the machine moves ----
  const beltBody = [at.upper_belt, at.lower_belt], HZ = [466.75, 447.75], belts = head.ropes.map((path, k) => {
    const n = path.length, g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 12), 3));
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + (j + 1) % 4; idx.push(a, b, b + 4, a, b + 4, a + 4); }
    g.setIndex(idx); const m = new THREE.Mesh(g, std({ color: '#1b1c1e', roughness: .85, side: THREE.DoubleSide })); m.castShadow = true; m.frustumCulled = false; m.body = beltBody[k]; root.add(m); return { m, path, z: HZ[k] };
  });
  function drawBelts(cx, gy) {
    for (const { m, path, z } of belts) {
      const p = path.map(q => typeof q[0] === 'string' ? (q[0] === 'gantry.bar' ? [q[1], q[2] + gy + 50] : [q[1] + cx, q[2] + gy]) : [q[0], q[1]]), a = m.geometry.attributes.position, n = p.length;
      for (let i = 0; i < n; i++) {
        const u = p[Math.max(0, i - 1)], v = p[Math.min(n - 1, i + 1)], l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, nx = -(v[1] - u[1]) / l * .75, ny = (v[0] - u[0]) / l * .75;
        a.setXYZ(i * 4, p[i][0] + nx, p[i][1] + ny, z - 3); a.setXYZ(i * 4 + 1, p[i][0] + nx, p[i][1] + ny, z + 3); a.setXYZ(i * 4 + 2, p[i][0] - nx, p[i][1] - ny, z + 3); a.setXYZ(i * 4 + 3, p[i][0] - nx, p[i][1] - ny, z - 3);
      }
      a.needsUpdate = true; m.geometry.computeVertexNormals();
    }
  }

  // ---- joints ----
  const W = head.rig.stayWall, E0 = head.rig.stayElbow, T0 = head.rig.stayTop, La = Math.hypot(E0[0] - W[0], E0[1] - W[1]), Lb = Math.hypot(T0[0] - E0[0], T0[1] - E0[1]);
  const pose = { gy: -20, cx: 0, crank: 140, top: 0, buttons: 0, cover: 0, coasters: Object.fromEntries(COASTERS.map(c => [c, { x: HOME[c][0], y: HOME[c][1], z: 0 }])), onLid: true }, G = {};
  function drop(crank) { const a = crank * RAD, x = -22 * Math.sin(a), z = 425 + 22 * Math.cos(a), up = Math.sqrt(ROD * ROD - x * x); return { x, z, up, d: 492 - z - up }; }
  function solve() {
    const dy = pose.gy + 20, C = shift(pose.cx, dy, 0), s = drop(pose.crank);
    G.frame = new THREE.Matrix4(); G.gantry = shift(0, dy, 0); G.carriage = C;
    G.crank = C.clone().multiply(about(Y, -pose.crank * RAD, 0, -55.5, 425)); G.link = C.clone().multiply(shift(s.x, 0, s.z - 447)).multiply(about(Y, Math.atan2(-s.x, s.up), 0, -60, 447)); G.lift = C.clone().multiply(shift(0, 0, -s.d));
    G.top = about(X, -pose.top * RAD, 0, 322.5, 555); G.cover = about(X, pose.cover * RAD, 0, 322.5, 242); BUTTONS.forEach(([x, y], k) => { G['button' + k] = about(Zax, -pose.buttons * RAD, x, y, 247); });
    // folding stays: two arms between a fixed pin on the board and a pin on the top
    const t = new THREE.Vector3(0, T0[0], T0[1]).applyMatrix4(G.top), dx = t.y - W[0], dz = t.z - W[1], L = Math.min(Math.hypot(dx, dz), La + Lb - 1e-6), a = (La * La - Lb * Lb + L * L) / 2 / L, h = Math.sqrt(Math.max(0, La * La - a * a)), ux = dx / L, uz = dz / L, side = Math.sign((E0[0] - W[0]) * (T0[1] - W[1]) - (E0[1] - W[1]) * (T0[0] - W[0])) || 1;
    const e = [W[0] + ux * a + uz * h * side, W[1] + uz * a - ux * h * side], turnOf = (p0, q0, p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]) - Math.atan2(q0[1] - p0[1], q0[0] - p0[0]);
    const low = about(X, turnOf(W, E0, W, e), 0, W[0], W[1]), high = shift(0, e[0] - E0[0], e[1] - E0[1]).multiply(about(X, turnOf(E0, T0, e, [t.y, t.z]), 0, E0[0], E0[1])); G.staylow0 = G.staylow1 = low; G.stayhigh0 = G.stayhigh1 = high;
    for (const c of COASTERS) { const p = pose.coasters[c], m = shift(p.x - HOME[c][0], p.y - HOME[c][1], p.z); G[c] = pose.onLid && pose.top ? G.top.clone().multiply(m) : m; }
  }
  const T = new THREE.Matrix4(), R = new THREE.Matrix4(), c3 = new THREE.Vector3(); let ghost = 1;
  function update() {
    solve();
    for (const b of bodies) {
      T.multiplyMatrices(G[b.group], b.rest); b.now.copy(T); if (b.spin) { R.makeRotationAxis(b.spinAxis, b.spin); c3.setFromMatrixPosition(b.now); b.now.setPosition(0, 0, 0).premultiply(R).setPosition(c3); }
      b.now.elements[12] += b.off.x; b.now.elements[13] += b.off.y; b.now.elements[14] += b.off.z;
      if (b.mesh) { b.mesh.setMatrixAt(b.slot, b.now); b.mesh.setVisibleAt(b.slot, b.shown); }
      place.set(b.now.elements, b.i * 16); place[b.i * 16 + 15] = b.shown ? b.tint ? 2 : 1 : 0;
    }
    placeTex.needsUpdate = true; drawBelts(pose.cx, pose.gy); belts.forEach(({ m }) => { m.visible = m.body.shown; m.position.copy(m.body.off); });
    for (const m of Object.values(batches)) { m.boundingSphere = null; m.boundingBox = null; }
  }
  function tint(b, color, soft) {
    b.tint = color; place[b.i * 16 + 15] = b.shown ? color ? 2 : 1 : 0; placeTex.needsUpdate = true; const c = color ? new THREE.Color(color) : b.base; if (soft) b.base === white ? c.setRGB(1.3, 1.18, .72) : c.lerp(b.base || c, .6); else if (color && b.base === white) shapes[b.shape].painted ? c.setRGB(1.7, 1.4, .7) : c.multiplyScalar(2.6); if (b.mesh) b.mesh.setColorAt(b.slot, c); else belts.forEach(({ m }) => { if (m.body === b) m.material.color.set(color || '#1b1c1e'); }); }
  function setTop(o) { ghost = o; const m = mats.top; m.transparent = o < 1; m.opacity = o; m.depthWrite = o >= 1; m.clearcoat = .35 * o; batches.top.castShadow = o > .6; batches.top.renderOrder = o < 1 ? 4 : 0; m.needsUpdate = true; }
  function setCut(plane) { pick.cut = plane; const planes = plane ? [plane] : null; for (const [n, m] of Object.entries(mats)) { m.clippingPlanes = planes; if (n !== 'clear') m.side = plane ? THREE.DoubleSide : THREE.FrontSide; m.defines ||= {}; plane && n !== 'clear' ? m.defines.CUT = '' : delete m.defines.CUT; m.needsUpdate = true; } belts.forEach(({ m }) => { m.material.clippingPlanes = planes; m.material.needsUpdate = true; }); if (lines) { lines.material.clippingPlanes = planes; lines.material.needsUpdate = true; } }
  const box = new THREE.Box3(), tmp = new THREE.Box3();
  function bounds(list) { box.makeEmpty(); for (const b of list) box.union(tmp.copy(shapes[b.shape].boundingBox).applyMatrix4(b.now)); return box.clone(); }
  function pick(ray, skip) {
    const hits = []; for (const m of Object.values(batches)) m.raycast(ray, hits); belts.forEach(({ m }) => { if (m.visible) m.raycast(ray, hits); });
    hits.sort((a, b) => a.distance - b.distance); for (const h of hits) { const b = h.object.owner ? h.object.owner[h.batchId] : h.object.body; if (b && b.shown && !skip?.has(b) && !(b.look === 'top' && ghost < .5) && !(b.look === 'clear' && ghost < .5) && (!pick.cut || pick.cut.distanceToPoint(h.point) >= 0)) return { body: b, point: h.point, face: h.face }; } return null;
  }
  update();
  return { root, bodies, at, mats, batches, shapes, belts, pose, update, tint, setTop, bounds, pick, outlines, drop, setCut, head, home: Object.fromEntries(COASTERS.map(c => [c, { x: HOME[c][0], y: HOME[c][1] }])), get ghost() { return ghost; } };
}
