// 보리가 들려주는 지네 이야기: 다음에 나타날 때, 오늘 남은 상, 공격과 피하는 법
import { JINE, JMOVES, MOVE_IDS, JINE_NAME, jineTime, jineLoot } from '@shared/jine.js';
import { dayKey } from '@shared/daily.js';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { h, itemTile } from './dom.js';

const PIC = {      // 공격마다 위에서 내려다본 그림
  bite: '<path class="w" d="M20 13h24v14H20z"/><path class="b" d="M3 20h13"/><circle class="h" cx="17" cy="20" r="4.5"/>',
  spit: '<circle class="w" cx="26" cy="11" r="6"/><circle class="w" cx="38" cy="22" r="6"/><circle class="w" cx="25" cy="31" r="6"/><path class="b" d="M2 20h8"/><circle class="h" cx="12" cy="20" r="4.500"/>',
  stamp: '<circle class="w" cx="15" cy="20" r="9"/><circle class="w" cx="27" cy="20" r="9"/><circle class="w" cx="39" cy="20" r="9"/><path class="b" d="M10 20h36"/><circle class="h" cx="6" cy="20" r="4.500"/>',
  coil: '<circle class="w" cx="24" cy="20" r="9"/><path class="b" d="M36 28A15 15 0 1 1 38.500 16"/><circle class="h" cx="38.500" cy="17" r="4.500"/><circle class="m" cx="24" cy="20" r="2.500"/>',
  dig: '<circle class="w" cx="33" cy="20" r="11"/><path class="b" stroke-dasharray="3 4" d="M2 20h20"/><circle class="h" cx="33" cy="20" r="5"/>',
  mist: '<path class="w" d="M0 0h48v40H0z"/><circle class="s" cx="30" cy="22" r="12"/><circle class="m" cx="30" cy="22" r="2.500"/>',
};
const clock = (ms) => new Date(ms).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
export function jineView(ctx) {
  const now = serverNow(), T = jineTime(now), me = state.me, low = me.lv < JINE.lv, day = state.jn?.day === dayKey(now) ? state.jn.n : 0, L = jineLoot(me.lv, true, true), over = T.open && state.jineOver === T.no;
  const live = T.open && !over, at = over ? T.at + JINE.every * 1000 : T.at, mins = Math.max(1, Math.ceil((at - now) / 60000));
  return h('div', { class: 'jp' },
    h('div', { class: 'jp-top' + (live ? ' live' : '') },
      h('div', { class: 'jp-time' }, h('small', null, live ? '지금' : '다음에 나타날 때'), h('b', null, live ? '지네골에 나타났습니다' : clock(at)), h('span', null, live ? '들어서면 싸움이 시작됩니다' : `${mins >= 60 ? `${Math.floor(mins / 60)}시간 ` : ''}${mins % 60}분 뒤 · 다음은 ${clock(at + JINE.every * 1000)}`)),
      h('div', { class: 'jp-day' }, h('small', null, '오늘 넉넉한 상'), h('div', null, Array.from({ length: JINE.day }, (_, i) => h('i', { class: i < day ? 'on' : '', html: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l3.4 3.4L13 4.800"/></svg>' }))), h('span', null, low ? `레벨 ${JINE.lv}부터 받습니다` : day >= JINE.day ? '다 받았습니다' : `${JINE.day - day}번 남았습니다`)),
      h('ul', { class: 'jp-got' }, [['jine_shell', L.shell], ['essence', L.essence], ...(L.star ? [['star_iron', L.star]] : [])].map(([id, n]) => h('li', null, itemTile({ id, n }))))),
    h('p', { class: 'jp-how' }, `${JINE_NAME}는 머리가 단단해서 그냥은 다치지 않습니다. 몸 마디 넷을 끊으면 두꺼비가 혀로 머리를 붙들고, 그때만 머리를 칠 수 있습니다. 끊긴 마디는 잠시 뒤 다시 붙으니, 흩어져서 함께 끊는 편이 빠릅니다. 사람이 적으면 동료들이 자리를 채웁니다.`),
    h('div', { class: 'jp-moves' }, MOVE_IDS.map((k) => h('div', { class: 'jp-mv' }, h('i', { html: `<svg viewBox="0 0 48 40" class="k-${k}">${PIC[k]}</svg>` }), h('div', null, h('b', null, JMOVES[k].name, JMOVES[k].ph ? h('em', null, JMOVES[k].ph === 1 ? '둘째 마당부터' : '마지막 마당') : null), h('span', null, JMOVES[k].line))))),
    live && !low ? h('div', { class: 'jp-foot' }, h('button', { class: 'btn primary', onclick: () => { ctx.close(); net.send({ t: 'jine', a: 'go' }); } }, '싸움터로 가기')) : null);
}
