// 산신당 창: 산군의 이레 가운데 살아 볼 날을 고르고, 본 끝과 털빛을 간직한다
import { DAYS, NTH, MARKS, ENDS, SKINS, dayDone, dayOpen, daysDone, countMarks, endOf, nextDay, paidToday, dayPay } from '@shared/sangun.js';
import { ITEMS } from '@shared/items.js';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { h, coin, tabs } from './dom.js';
import { uiIcon, itemIcon } from './icons.js';
import { dayArt, tigerArt } from '../sangun/art.js';
import '../sangun/tg.css';

const copy = (c) => { const o = document.createElement('canvas'); o.width = c.width / 2; o.height = c.height / 2; o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); return o; };
export function sangunPanel(ctx, arg) {
  const first = () => { const n = nextDay(state.tg, state.me.lv); return n >= 0 ? n : Math.min(6, daysDone(state.tg)); };
  let sel = typeof arg === 'number' && arg >= 0 ? arg : first(), view = 'days';
  const chips = (r) => h('div', { class: 'dl-rw' }, r.gold ? coin(r.gold) : null, (r.items || []).map(([id, n]) => h('span', { class: 'dl-it' }, h('i', { html: itemIcon(id) }), `${ITEMS[id].name} ×${n}`)));
  const tally = (T) => { const k = countMarks(T.c); return h('div', { class: 'tg-tally' }, MARKS.map((q, i) => h('span', { style: { '--c': q.color } }, h('i'), `${q.name} ${k[i]}`))); };
  return {
    title: '산신당',
    head: () => tabs([['days', '산군의 이레'], ['ends', '남은 옛이야기']], view, (k) => { view = k; ctx.refresh(); }),
    render() { return view === 'ends' ? this._ends() : this._days(); },
    _days() {
      const T = state.tg, lv = state.me.lv, D = DAYS[sel], on = dayOpen(T, sel, lv), done = dayDone(T, sel), m = T.c[sel];
      return h('div', { class: 'ts' },
        h('div', { class: 'ts-days' }, DAYS.map((d) => { const ok = dayOpen(T, d.n, lv), c = T.c[d.n], mk = dayDone(T, d.n) && c >= 0 ? MARKS[c] : null; return h('button', { class: 'ts-day' + (ok ? '' : ' low') + (d.n === sel ? ' sel' : ''), onclick: () => { sel = d.n; ctx.refresh(); } }, h('i', { style: { 'background-image': `url(${dayArt(d.n)})` } }), mk ? h('span', { class: 'ts-mk', style: { '--c': mk.color } }, mk.name) : d.n === 6 && T.e ? h('span', { class: 'ts-mk', style: { '--c': '#d8c8f0' } }, '살아 봄') : null, ok ? null : h('span', { class: 'ts-lk', html: uiIcon('lock') }), h('div', null, h('small', null, NTH[d.n]), h('b', null, d.name))); })),
        h('div', { class: 'ts-info' },
          h('div', null, h('h3', null, D.name, h('small', null, NTH[sel])), h('p', null, done && m >= 0 ? `${D.line}. 지난번에는 ${D.did[m]}.` : `${D.line}.`),
            sel === 6 ? tally(T) : null,
            on && !done ? chips(D.first) : on && !paidToday(T, serverNow()) ? h('div', { class: 'dl-rw' }, h('small', { class: 'dim' }, '오늘 첫 하루의 상'), ...chips(dayPay(lv)).childNodes) : on ? h('small', { class: 'dim' }, '오늘의 상은 받았습니다. 다른 길을 골라 다시 살아 볼 수 있습니다.') : null),
          h('div', { class: 'fp-side' }, on ? h('button', { class: 'btn primary', onclick: () => { ctx.close(); ctx.game.app.tg.enter(sel); } }, done ? '다시 살아 보기' : '눈을 맞춘다') : [h('button', { class: 'btn', disabled: true }, '아직 닫힌 날'), h('small', null, lv < D.lv ? `레벨 ${D.lv}부터` : `${NTH[sel - 1]}을 먼저 살아야 합니다`)])));
    },
    _ends() {
      const T = state.tg, seen = (i) => !!(T.e >> i & 1);
      return h('div', { class: 'ts' },
        h('p', { class: 'ts-lead' }, daysDone(T) >= 6 ? ['엿새 동안 남긴 흔적이 이레째 밤을 정합니다. 지금 이대로라면 ', h('b', { style: { color: ENDS[endOf(T.c)].color } }, ENDS[endOf(T.c)].name), '입니다.'] : '엿새 동안 남긴 흔적이 이레째 밤의 끝을 정합니다. 끝은 세 갈래입니다.'), tally(T),
        h('div', { class: 'ts-ends' }, ENDS.map((e, i) => { const c = copy(tigerArt(e.id, 1)); return h('div', { class: 'ts-end' + (seen(i) ? '' : ' no') + (T.n === i ? ' on' : ''), style: { '--c': e.color } }, c, h('div', null, h('b', null, seen(i) ? e.name : '아직 보지 못한 끝'), h('small', null, seen(i) ? e.now : ['고마움이 넷 이상일 때', '흔적이 어느 쪽으로도 기울지 않았을 때', '두려움이 셋 이상일 때'][i]), seen(i) ? T.n === i ? h('em', null, '범골에 전해지는 이야기') : h('button', { class: 'btn small', onclick: () => net.send({ t: 'tg', a: 'keep', n: i }) }, '이 이야기를 남기기') : null)); })),
        h('div', { class: 'ts-skins' }, h('span', null, '범으로 둔갑할 때의 털빛'), [['', { name: '본디 털빛', color: '#f08a3a' }], ...Object.entries(SKINS)].map(([id, s]) => { const has = !id || seen(s.end); return h('button', { class: 'ts-skin' + (T.sk === id ? ' on' : '') + (has ? '' : ' no'), style: { '--c': s.color }, disabled: !has, onclick: () => net.send({ t: 'tg', a: 'skin', k: id }) }, h('i'), has ? s.name : '아직 모르는 털빛'); })));
    },
  };
}
