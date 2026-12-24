// Loads the design, then connects the tabs. Each tab is one view with open(), close() and an optional tick().
import { makeStage, h } from './stage.js';
import { makeTable, picture } from './table.js';
import { makeRoom } from './room.js';

const $ = id => document.getElementById(id);
export async function start() {
  const wait = t => { $('waittext').textContent = t; return new Promise(r => setTimeout(r, 30)); };
  const [data, room, { looks }, { playView }, { modelView }, { buildView }, { testView }, { aboutView }] = await Promise.all(['./data/table.js', './data/room.js', './data/looks.js', './play-view.js', './model-view.js', './build-view.js', './test-view.js', './about-view.js'].map(f => import(f)));
  await wait('Building the table');
  const stage = makeStage($('view'), $('stage'), $('tags')), table = await makeTable(data, looks); stage.scene.add(table.root);
  await wait('Building the room'); stage.setRoom(await makeRoom(room, looks));
  const say = t => { if ($('say').textContent !== t) $('say').textContent = t; }, ctx = { stage, table, panel: $('panel'), tools: $('tools'), say, teak: picture(looks.oak) };
  const views = [modelView(ctx), playView(ctx), buildView(ctx), ...testView(ctx), aboutView(ctx)]; let now = null;
  const tabs = views.map(v => h('button', { type: 'button', role: 'tab', id: 'tab-' + v.id, onclick: () => show(v), onkeydown: e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = (views.indexOf(v) + d + views.length) % views.length; tabs[n].focus(); show(views[n]); } } }, v.name));
  $('tabs').append(...tabs);
  function show(v) {
    if (now === v) return; now?.close(); stage.clearTags(); $('tools').replaceChildren(); $('panel').replaceChildren(); $('panel').scrollTop = 0; say(''); now = v;
    tabs.forEach((b, i) => { const on = views[i] === v; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }); }); $('panel').setAttribute('aria-labelledby', 'tab-' + v.id);
    stage.tick = v.tick || null; v.open(); if (location.hash.slice(1) !== v.id) history.replaceState(null, '', '#' + v.id); stage.draw(4);
  }
  const canvas = $('view'); canvas.addEventListener('pointerdown', e => now.down?.(e), true); addEventListener('pointermove', e => now.move?.(e)); addEventListener('pointerup', e => now.up?.(e)); addEventListener('pointercancel', e => now.up?.(e));
  const linked = () => views.find(v => v.id === location.hash.slice(1)); addEventListener('hashchange', () => linked() && show(linked()));
  show(linked() || views[1]);$('wait').style.display = 'none'; globalThis.polarity = { stage, table, views, show };
}
