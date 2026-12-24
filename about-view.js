// "About": what the module is, how it works and what is still only calculated.
import * as THREE from 'three';
import { h } from './stage.js';

export function aboutView({ stage, table, panel, tools, say }) {
  let t = 0; const p = s => h('p', {}, s), row = (a, b) => [h('dt', {}, a), h('dd', {}, b)];
  function open() {
    stage.setLook('dark'); table.outlines().visible = false; table.setTop(.16); Object.assign(table.pose, { gy: -20, cx: 0, crank: 0 }); table.update(); t = 0;
    tools.replaceChildren(); panel.replaceChildren(
      h('section', {}, h('h2', {}, 'We do not make tables. We make the module that goes inside them.'), p('A magnet on a moving carriage is hidden under the tabletop. Every object stands on a coaster with a magnet inside. Ask for water, and the glass is meant to glide to you.')),
      h('section', {}, h('h3', {}, 'How it works'), h('ol', {}, ['14 moving Hall sensors find each coaster. Two small magnets in the coaster give its name.', 'Two fixed motors and belts move the carriage below the object.', 'A servo lifts two stacked magnets 41 mm. They grip the coaster through the top.', 'The path avoids other objects. Smooth starts and stops are meant to keep a full glass from spilling.', 'The magnets drop. The sensors confirm that the object has arrived.'].map(s => h('li', {}, s)))),
      h('section', {}, h('h3', {}, 'Our prototype'), h('dl', {}, ...row('Table', '889 × 635 × 550 mm'), ...row('Frame', 'Teak, 300 mm high'), ...row('Top', 'ACP, 6 mm'), ...row('Heaviest object', 'about 2.1 kg'), ...row('Glide speed', '80 to 300 mm/s'), ...row('Controller', 'one ESP32'), ...row('Parts cost', 'about ₹11,000')), h('p', { className: 'soft small' }, 'The cost is an estimate for the module, without the table and the voice speaker.')),
      h('section', {}, h('h3', {}, 'It also fits'), h('dl', {}, ...row('Dining table', 'water, food, spectacles'), ...row('Work desk', 'tools and coffee'), ...row('Hotel table', 'dishes to each guest')), h('p', { className: 'soft small' }, 'A thicker top carries less. The calculation gives about 0.6 kg through 18 mm.')),
      h('section', {}, h('h3', {}, 'What is not proven yet'), h('ul', {}, ['The magnet pull, the loads and the water movement are calculated, not measured.', 'The coaster search is simulated. It has not run on real sensors.', 'No table has been built yet. We test the magnets on a bench first.'].map(s => h('li', {}, s)))),
      h('p', { className: 'soft' }, 'Team Underhood, Parul University Tech Expo 2027'));
    say(''); stage.fit(new THREE.Box3(new THREE.Vector3(-445, -318, 150), new THREE.Vector3(445, 318, 640)), -28, 34, 1.2);
  }
  // the carriage walks a slow figure under the glass-like top
  function tick(dt) { t += dt; table.pose.cx = 250 * Math.sin(t * .5); table.pose.gy = 140 * Math.sin(t) - 5; table.update(); return true; }
  function close() { table.setTop(1); Object.assign(table.pose, { gy: -20, cx: 0, crank: 140 }); table.update(); }
  return { id: 'about', name: 'About', open, close, tick };
}
