// 직업 각성: 무당 연화의 '각성' 탭. 둘째 무기를 든 내 모습, 익히는 기술, 그림자 겨루기
import { state } from '../state.js';
import { net } from '../net.js';
import { SKILLS } from '@shared/classes.js';
import { AWAKEN, AWAKEN_LV, SWAP } from '@shared/awaken.js';
import { QUESTS } from '@shared/quests.js';
import { lookString } from '@shared/looks.js';
import { josa } from '@shared/josa.js';
import { newDressView } from './p_dress.js';
import { h } from './dom.js';
import { mark } from './marks.js';

const PATH = QUESTS.filter((q) => q.id[0] === 'k');
// 지금 그림자와 겨룰 수 있나(각성 임무가 거기까지 왔거나, 이미 각성했거나)
export const canDuelShade = () => !!state.me.awk?.on || PATH.some((q) => { const p = state.quests.active?.[q.id]; return p && q.obj.some((o, i) => o.type === 'shadow' && (p[i] || 0) < o.n); });
export const awakenOpen = () => state.me.lv >= AWAKEN_LV;

export function awakenTab(ctx) {
  let view = null;
  function render() {
    const me = state.me, w = AWAKEN[me.classId], on = !!me.awk?.on, can = canDuelShade();
    if (!view) { view = newDressView(); view.two = 1; }
    view.show(lookString(state.eq, state.dress, state.face), w.weapon === 'glaive' || w.weapon === 'spear' ? 'twoLong' : 'two');
    const next = PATH.find((q) => !(state.quests.done || []).includes(q.id));
    const skill = (k) => h('div', { class: 'ak-sk' }, h('span', { class: 'glyph mini', style: { '--gc': SKILLS[k].fx?.color || '#8a8a8a' }, html: mark(k) }), h('div', null, h('b', null, SKILLS[k].name, SKILLS[k].lv > AWAKEN_LV ? h('small', null, `Lv.${SKILLS[k].lv}`) : SKILLS[k].ult ? h('small', null, '필살기') : null), h('p', null, SKILLS[k].desc)));
    return h('div', { class: 'two ak' },
      h('div', { class: 'ak-view' }, view.el, h('div', { class: 'ak-name' }, h('b', null, w.wname), h('small', null, w.say))),
      h('div', { class: 'side' },
        h('div', { class: 'side-main scroll', 'data-scroll': 'ak' },
          h('p', { class: 'id-desc' }, on ? `싸우다가 바꾸기 단추를 누르면 ${josa(w.first, '과')} ${josa(w.wname, '을')} 바꿔 쥡니다. 바꾼 뒤 ${SWAP.flow}초 동안 기술 피해가 ${SWAP.bonus * 100}% 오릅니다.`
            : `그림자를 넘어서면 ${josa(w.wname, '을')} 얻습니다. 지금 든 무기의 힘을 그대로 쓰므로 따로 구할 필요가 없습니다.`),
          h('h4', null, '익히는 기술'), [...w.skills, w.ult].map(skill)),
        h('div', { class: 'buybar-row' },
          h('span', { class: 'muted small' }, on ? (me.awk.best ? `가장 빠른 기록 ${me.awk.best}초` : '') : can ? '그림자는 나와 똑같이 강합니다' : next ? `임무 ‘${next.name}’ 차례입니다` : ''),
          can ? h('button', { class: 'btn ' + (on ? 'primary' : 'gold'), onclick: () => { net.send({ t: 'awkGo' }); ctx.close(); } }, on ? '다시 겨루기' : '그림자와 겨루기') : null)));
  }
  return { render, drop() { view?.destroy(); view = null; } };
}
