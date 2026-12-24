// The three calculated load tests: colours show the stress, the slider exaggerates the bending.
import * as THREE from 'three';
import { unpack, readMesh, toGeometry } from './table.js';
import { h, slider, toggle, calm } from './stage.js';

const TESTS = [
  { id: 'belt', name: 'Belt pull, months', file: './data/test_idler.js', what: 'Front belt idler', text: 'The belt pulls on this printed bracket all the time. The test adds up about six weeks of steady pull, because plastic slowly gives way.', view: [215, 30], at: [0, 0, 5] },
  { id: 'leg', name: 'Test leg', file: './data/test_leg.js', what: 'Teak leg', text: 'Someone kicks the foot of a leg or drags the loaded table over a rug. The wood is taken as teak with small knots.', view: [-35, 14], at: [16, 16, -245] },
  { id: 'top', name: 'Test panel', file: './data/test_panel.js', what: '6 mm ACP top', text: 'A person leans an arm on the front edge, beside the finger notch, where the top is weakest.', view: [-24, 34], at: null }
];
export function testView({ stage, table, panel, tools, say }) {
  return TESTS.map(T => {
    let mesh = null, arrow = null, head = null, bend = 0, swing = !calm, clock = 0, slide = null, alive = false; const group = new THREE.Group(); group.visible = false; stage.scene.add(group);
    const uni = { bend: { value: 0 }, on: { value: 1 } };
    async function load() {
      const data = await import(T.file); head = data.head; const buf = await unpack(data.blob), m = head.mesh, g = readMesh(buf, m), n = m.v, geo = toGeometry(g), s = new Uint16Array(buf, m.s, n), d = new Int16Array(buf, m.d, n * 3), S = new Float32Array(n), D = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { S[i] = s[i] / 65535; for (let a = 0; a < 3; a++) D[i * 3 + a] = d[a * n + i] / 32767 * head.moveMax; }
      geo.setAttribute('stress', new THREE.BufferAttribute(S, 1)); geo.setAttribute('move', new THREE.BufferAttribute(D, 3));
      const mat = new THREE.MeshStandardMaterial({ roughness: .62, side: THREE.DoubleSide }); mat.onBeforeCompile = q => {
        q.uniforms.bend = uni.bend; q.uniforms.on = uni.on; q.vertexShader = 'attribute float stress; attribute vec3 move; uniform float bend; varying float vS;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=stress; transformed+=move*bend;');
        q.fragmentShader = 'varying float vS; uniform float on;\nvec3 heat(float s){ vec3 a=vec3(.056,.083,.114),b=vec3(.266,.254,.125),c=vec3(.888,.539,.032),d=vec3(.855,.205,.024),e=vec3(.723,.033,.016); s=clamp(s,0.,1.)*4.; return s<1.?mix(a,b,s):s<2.?mix(b,c,s-1.):s<3.?mix(c,d,s-2.):mix(d,e,s-3.); }\n' + q.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(vec3(.45),heat(vS),on);');
      };
      mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.frustumCulled = false; geo.computeBoundingBox(); group.add(mesh); group.position.z = 20 + most() * head.moveMax - geo.boundingBox.min.z;   // stays above the floor at the largest bending
      const f = head.force[0], size = geo.boundingBox.getSize(new THREE.Vector3()).length(), at = new THREE.Vector3(...(f.at || T.at)), dir = new THREE.Vector3(...f.n).normalize(), len = size * .24; arrow = new THREE.ArrowHelper(dir, at.clone().addScaledVector(dir, -len * 1.04), len, '#ffffff', len * .24, len * .12); arrow.line.material.linewidth = 2; group.add(arrow); arrow.tail = at.clone().addScaledVector(dir, -len * 1.12);
    }
    const most = () => Math.min(4000, .09 * mesh.geometry.boundingBox.getSize(new THREE.Vector3()).length() / head.moveMax), mm = v => v < .1 ? v.toFixed(3) : v.toFixed(2);
    function put(v) { bend = v; uni.bend.value = v; stage.draw(); }
    async function open() {
      alive = true; stage.setLook('dark'); table.root.visible = false; if (!mesh) { panel.replaceChildren(h('p', {}, 'Loading the test')); await load(); if (!alive) return; } group.visible = true; clock = 0; const box = mesh.geometry.boundingBox.clone().translate(group.position), f = head.force[0], N = Math.hypot(...f.n), top = Math.round(most());
      const p = arrow.tail.clone().add(group.position); stage.tag('f', `${f.name || 'Leaning arm'} ${N < 20 ? N.toFixed(1) : N.toFixed(0)} N`, p.x, p.y, p.z + box.getSize(new THREE.Vector3()).length() * .16); const q = new THREE.Vector3(...head.peakAt).add(group.position); stage.tag('p', 'Highest stress', q.x, q.y, q.z + box.getSize(new THREE.Vector3()).length() * .045);
      slide = slider('Show the bending larger', 0, top, 1, 0, v => v ? '× ' + v : 'off', v => { swing = false; mv.put(false); put(v); }); const mv = toggle('Bend up and down', swing, on => { swing = on; if (!on) { put(0); slide.put(0); } });
      tools.replaceChildren(h('button', { type: 'button', onclick: () => stage.fit(box, ...T.view, 1.5) }, 'Whole part'), h('button', { type: 'button', onclick: () => stage.go({ at: q.toArray(), from: T.view, span: box.getSize(new THREE.Vector3()).length() * .32 }) }, 'Highest stress'), toggle('Colours', true, on => { uni.on.value = +on; stage.draw(); })); uni.on.value = 1;
      const row = (a, b) => [h('dt', {}, a), h('dd', {}, b)];
      panel.replaceChildren(h('section', {}, h('h2', {}, T.what), h('p', {}, T.text)), h('p', { className: 'verdict' }, `Estimated pass: it should carry about ${head.safety.toFixed(1)} times this load before it fails. The target is ${head.target}.`),
        h('section', {}, h('div', { className: 'scale', role: 'img', 'aria-label': 'Colour scale from low to high stress' }), h('div', { className: 'ends' }, h('span', {}, '0'), h('span', {}, (head.peak / 2).toFixed(1)), h('span', {}, head.peak.toFixed(1) + ' MPa stress'))),
        h('dl', {}, ...row('Load', `${N < 20 ? N.toFixed(1) : N.toFixed(0)} N (about ${(N / 9.81).toFixed(N < 20 ? 1 : 0)} kg)`), ...row('Material', head.material), ...row('Highest stress', head.peak.toFixed(1) + ' MPa'), ...row('Bends by', mm(head.bend) + ' mm'), ...row('May bend by', head.limit + ' mm'), ...(head.seconds ? row('Time under load', Math.round(head.seconds / 86400) + ' days') : [])),
        h('section', {}, h('h3', {}, 'Bending'), h('div', { className: 'row' }, mv), slide), h('section', {}, h('h3', {}, 'Held at'), h('ul', {}, head.clamps.filter(Boolean).map(c => h('li', {}, c)))), h('p', { className: 'soft small' }, 'This is a calculation on the 3D design, not a test of a real part. Have someone qualified check it before the table is used.'));
      stage.fit(box, ...T.view, 1.5); stage.draw(3);
    }
    function close() { alive = false; group.visible = false; table.root.visible = true; }
    return { id: T.id, name: T.name, open, close, tick: dt => { if (!swing || !mesh || !group.visible) return false; clock += dt; const v = most() * (.5 - .5 * Math.cos(clock * 1.6)); put(v); slide?.put(Math.round(v)); return true; } };
  });
}
