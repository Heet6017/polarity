// Drawing, light, camera and labels. Millimetres, z up.
import * as THREE from 'three';
import { OrbitControls } from 'orbit';

const RAD = Math.PI / 180, ROOM = [[-2600, 2600], [-2800, 2130], [90, 2560]];
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k in e && k !== 'role' && k !== 'list' ? e[k] = v : e.setAttribute(k, v);
  e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false)); return e;
}
export function slider(name, min, max, step, value, show, set) {
  const out = h('output', {}, show(value)), input = h('input', { type: 'range', min, max, step, oninput: () => { out.textContent = show(+input.value); set(+input.value); } }); input.value = value;
  const l = h('label', { className: 'slide' }, h('span', {}, name), out, input); l.put = v => { input.value = v; out.textContent = show(v); }; return l;
}
export const toggle = (name, on, set) => { const b = h('button', { type: 'button', onclick: () => { b.put(b.getAttribute('aria-pressed') !== 'true'); set(b.getAttribute('aria-pressed') === 'true'); } }, name); b.put = v => b.setAttribute('aria-pressed', v); b.put(on); return b; };

function studio() {       // plain light for the drawing look: bright above, darker below, soft lamps
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 24), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i) / 10, v = .5 + .75 * Math.max(0, z) + .18 * Math.min(0, z); c.set([v, v, v * 1.02], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  for (const [x, y, z, w, l] of [[6, -5, 6, 5, 7], [-7, -2, 4, 3, 1.6], [0, 7, 5, 5, 1.8]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshBasicMaterial({ color: new THREE.Color(l, l, l), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
  return s;
}

export function makeStage(canvas, holder, tagBox) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 15, 16000); camera.up.set(0, 0, 1); camera.position.set(1200, -2400, 1500);
  const controls = new OrbitControls(camera, canvas); controls.enableDamping = !calm; controls.dampingFactor = .09; controls.minDistance = 160; controls.maxDistance = 9000; scene.background = new THREE.Color('#0b0d0f');
  const sun = new THREE.DirectionalLight('#fff6e8', 1.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -1050, right: 1050, top: 1050, bottom: -1050, near: 200, far: 5200 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = 1.2; sun.shadow.radius = 5; scene.add(sun, sun.target); sun.target.position.set(60, -60, 350);

  // floor grid for the drawing look
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 p; float net(float s){ vec2 q=p/s, w=fwidth(q)*1.1, d=abs(fract(q-.5)-.5)/w; return 1.-min(min(d.x,d.y),1.); }
void main(){ float f=1.-smoothstep(900.,3600.,length(p)); vec2 a=abs(p)/fwidth(p); float axis=1.-min(min(a.x,a.y)/1.3,1.); vec3 c=mix(vec3(.42,.46,.5),vec3(1.,.83,0.),axis); float k=max(max(net(100.)*.16,net(500.)*.34),axis*.6); gl_FragColor=vec4(c,k*f); }` }));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.ShadowMaterial({ opacity: .42 })); floor.receiveShadow = true; grid.position.z = -.6; floor.position.z = -.3; scene.add(grid, floor);

  const pm = new THREE.PMREMGenerator(renderer), plain = pm.fromScene(studio(), .02, .1, 100).texture; let roomEnv = null, room = null, look = '';
  function setRoom(r) { room = r; roomEnv = pm.fromEquirectangular(r.env).texture; r.env.dispose(); scene.add(r.root); setLook(look || 'room'); }
  function setLook(name) {
    look = name; const inRoom = name === 'room' && room; if (room) room.root.visible = !!inRoom; grid.visible = floor.visible = !inRoom;
    scene.environment = inRoom ? roomEnv : plain; scene.environmentRotation.set(inRoom ? Math.PI / 2 : 0, 0, 0); scene.environmentIntensity = inRoom ? .8 : .85;
    if (inRoom) { sun.position.set(2700, -700, 2050); sun.intensity = 2.6; sun.color.set('#fffaf2'); } else { sun.position.set(-1500, -2300, 3000); sun.intensity = 1.7; sun.color.set('#ffffff'); }
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = inRoom ? .9 : 1; draw();
  }

  // ---- labels that follow a point ----
  const tags = new Map(), v = new THREE.Vector3();
  function tag(key, text, x, y, z) { let t = tags.get(key); if (text === null) { if (t) { t.el.remove(); tags.delete(key); } return; } if (!t) { t = { el: h('span'), at: new THREE.Vector3() }; tags.set(key, t); tagBox.append(t.el); } if (t.el.textContent !== text) t.el.textContent = text; t.at.set(x, y, z); draw(); }
  function clearTags() { for (const t of tags.values()) t.el.remove(); tags.clear(); draw(); }

  // ---- camera ----
  let fly = null; const far = s => s / 2 / Math.tan(camera.fov * RAD / 2) / Math.min(1, camera.aspect * .98);
  const from = (az, el, d) => new THREE.Vector3(Math.sin(az) * Math.cos(el), -Math.cos(az) * Math.cos(el), Math.sin(el)).multiplyScalar(d);
  function go({ at, from: [az, el], span }, instant) {
    const d = far(span), t = new THREE.Vector3(...at); az *= RAD; el *= RAD;
    if (instant || calm) { controls.target.copy(t); camera.position.copy(t).add(from(az, el, d)); fly = null; keepIn(); controls.update(); draw(); return; }
    const a = camera.position.clone().sub(controls.target), s0 = [a.length(), Math.atan2(a.x, -a.y), Math.asin(THREE.MathUtils.clamp(a.z / a.length(), -1, 1))], turn = 2 * Math.PI;
    fly = { t: 0, from: controls.target.clone(), to: t, s0, s1: [d, az + Math.round((s0[1] - az) / turn) * turn, el] };
  }
  function fit(box, az, el, room = 1.25, instant) { const s = box.getSize(new THREE.Vector3()).length(); go({ at: box.getCenter(new THREE.Vector3()).toArray(), from: [az, el], span: Math.max(60, s * room * .8) }, instant); }
  function moveCamera(dt) {
    if (!fly) return false; fly.t = Math.min(1, fly.t + dt / .7); const e = fly.t * fly.t * (3 - 2 * fly.t), [d, az, el] = fly.s0.map((q, i) => q + (fly.s1[i] - q) * e);
    controls.target.lerpVectors(fly.from, fly.to, e); camera.position.copy(controls.target).add(from(az, el, d)); if (fly.t >= 1) fly = null; return true;
  }
  function keepIn() {       // stay inside the living room
    if (look !== 'room' || !room) return; const p = camera.position, t = controls.target; let k = 1;
    ['x', 'y', 'z'].forEach((a, i) => { const [lo, hi] = ROOM[i], d = p[a] - t[a]; if (p[a] > hi) k = Math.min(k, (hi - t[a]) / d); if (p[a] < lo) k = Math.min(k, (lo - t[a]) / d); }); if (k < 1) p.lerpVectors(t, p.clone(), Math.max(.02, k));
  }
  controls.addEventListener('start', () => { fly = null; }); controls.addEventListener('change', () => draw());

  // ---- drawing only when something changed ----
  let left = 3, last = 0, tick = null; const draw = (n = 2) => { left = Math.max(left, n); };
  function size() { const w = holder.clientWidth, hh = holder.clientHeight; if (!w || !hh) return; renderer.setPixelRatio(Math.min(devicePixelRatio, w < 700 ? 1.75 : 2)); renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); draw(); }
  function render() {
    renderer.render(scene, camera); const w = holder.clientWidth, hh = holder.clientHeight;
    for (const t of tags.values()) { v.copy(t.at).project(camera); const off = v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1; t.el.style.visibility = off ? 'hidden' : 'visible'; if (!off) t.el.style.transform = `translate(${((v.x + 1) / 2 * w).toFixed(1)}px,${((1 - v.y) / 2 * hh).toFixed(1)}px) translate(-50%,-50%)`; }
  }
  function step(dt) { const live = tick ? tick(dt) : false, moved = moveCamera(dt); if (!moved) controls.update(); keepIn(); if (moved) camera.lookAt(controls.target); if (live || moved || left > 0) { left--; render(); } }
  function loop(now) { requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); last = now; step(dt); }
  new ResizeObserver(size).observe(holder); size(); addEventListener('polarity-draw', () => draw(3)); requestAnimationFrame(loop);
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); function rayAt(e) { const r = canvas.getBoundingClientRect(); m2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(m2, camera); return ray; }
  return { renderer, scene, camera, controls, sun, setRoom, setLook, go, fit, tag, clearTags, draw, rayAt, step, set tick(f) { tick = f; }, get look() { return look; } };
}
