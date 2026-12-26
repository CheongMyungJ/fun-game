// 활력(shared/pace.js)과 경험치를 적는 조각들
import './vigor.css';
import { VIGOR, VIGOR_SAY, vigorState, vigorText } from '@shared/pace.js';
import { xpToNext } from '@shared/formulas.js';
import { MAX_LEVEL } from '@shared/constants.js';
import { state } from '../state.js';
import { h, fmtBig } from './dom.js';

// 경험치 보상: 값과, 지금 레벨에서 몇 할인지
export function xpText(xp) {
  const me = state.me, k = me && me.lv < MAX_LEVEL ? (xp / xpToNext(me.lv)) * 100 : 0;
  return `경험치 ${fmtBig(xp)}${k >= 0.1 && k < 100 ? ` (${k >= 10 ? Math.round(k) : k.toFixed(1)}%)` : ''}`;
}
// 남은 활력 한 줄. say 가 있으면 무슨 뜻인지도 적는다
export function vigorLine(say = false) {
  const g = state.vig || { v: 0, u: 0 }, st = vigorState(g, state.me.lv); if (st === 'none') return null;
  return h('div', { class: 'vigor ' + st }, h('div', { class: 'vg-bar' }, h('i', { style: { width: `${(g.v / VIGOR.max) * 100}%` } }), [1, 2].map((i) => h('u', { style: { left: `${(i / 3) * 100}%` } }))),
    h('b', null, vigorText(g, state.me.lv)), h('em', null, st === 'full' ? '사냥 경험치 2배' : st === 'calm' ? '사냥 경험치 제값' : '사냥 경험치 줄어듦'), say ? h('small', null, VIGOR_SAY[st]) : null);
}
