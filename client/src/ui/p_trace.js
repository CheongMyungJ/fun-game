// 사연 책: 넋을 달래며 들은 나그네들의 이야기를 다시 읽는다. 아직 못 만난 이는 어디쯤 머무는지만 알려 준다
import './trace.css';
import { WANDERERS } from '@shared/trace.js';
import { areaAt } from '@shared/world.js';
import { state } from '../state.js';
import { h } from './dom.js';

export function tracePanel(ctx) {
  const got = () => state.tr.w; let sel = got().at(-1) || WANDERERS[0].id;
  return {
    title: '사연 책', head: () => h('span', { class: 'pn-count' }, `${got().length} / ${WANDERERS.length}`),
    render() {
      const w = WANDERERS.find((x) => x.id === sel), has = got().includes(sel), place = (x) => areaAt(x.x, x.z).name || '들판';
      return h('div', { class: 'tb' },
        h('div', { class: 'tb-list scroll', 'data-scroll': 'tb' }, WANDERERS.map((x) => { const on = got().includes(x.id); return h('button', { class: 'tb-it' + (on ? '' : ' no') + (x.id === sel ? ' sel' : ''), onclick: () => { sel = x.id; ctx.refresh(); } }, h('b', null, on ? x.who : '아직 못 들은 사연'), h('small', null, `${place(x)} · 레벨 ${x.lv}`)); })),
        h('div', { class: 'tb-page scroll', 'data-scroll': 'tp' }, h('h3', null, has ? w.who : '아직 못 들은 사연'), h('small', null, place(w)),
          has ? [...w.story.map((s) => h('p', null, s)), h('p', { class: 'bye' }, w.bye)] : [h('p', null, `${place(w)} 어딘가에 흐릿한 불빛이 머뭅니다. 곁에 앉아 달래 주면 사연을 들려줍니다.`), h('div', { class: 'grow' }), state.me.lv + 1 >= w.lv ? h('button', { class: 'btn primary', onclick: () => { ctx.close(); ctx.game.app.nav.go({ type: 'point', x: w.x, z: w.z, r: 1.7, label: '나그네의 넋', area: '' }); } }, '찾아가기') : h('p', { class: 'bye' }, `레벨 ${w.lv - 1}부터 만날 수 있습니다.`)]));
    },
  };
}
