// 말 창: 내 말 돌보기, 들말이 사는 곳, 새로 얻은 말에게 이름 지어 주기
import { josa } from '@shared/josa.js';
import { COATS, COAT_IDS, HORSE_GRADES, HORSE, HERDS, horseSpeed, horseXpNeed, dashSec, tackOf } from '@shared/horses.js';
import { ITEMS } from '@shared/items.js';
import { RUN_SPEED } from '@shared/constants.js';
import { state, countItem } from '../state.js';
import { net } from '../net.js';
import { h, bar, tabs, fmt, confirmDialog } from './dom.js';
import { itemIcon } from './icons.js';
import { textInput } from './p_friends.js';
import { HorseView } from './horseview.js';

const TOP = 13;       // 빠르기 막대의 끝(m/s)
const times = (h) => (horseSpeed(h) / RUN_SPEED).toFixed(2).replace(/0$/, '');
const TACKS = ['', '무명 안장', '비단 안장', '술 달린 꽃안장'];
const nextTack = (lv) => (lv < 7 ? 7 : lv < 15 ? 15 : 0);

export function horsePanel(ctx) {
  let sel = state.horses.on, tab = state.horses.list.length ? 'mine' : 'wild', view = null, naming = false;
  const input = textInput({ maxlength: HORSE.nameMax, placeholder: '새 이름', enterkeyhint: 'done' }, () => rename());
  const rename = () => { const n = input.value.trim(); naming = false; if (n) net.send({ t: 'horseName', id: sel, n }); ctx.refresh(); };

  function mine() {
    const { list, on } = state.horses;
    if (!list.length) return h('div', { class: 'pn-empty' }, h('p', null, '아직 말이 없습니다.', h('br'), '들판에서 들말을 길들여 보세요.'), h('button', { class: 'btn primary', onclick: () => { tab = 'wild'; ctx.refresh(); } }, '들말이 사는 곳'));
    const cur = list.find((x) => x.id === sel) || list[0], c = COATS[cur.c], n = countItem(HORSE.feed), riding = ctx.game?.riding?.on;
    sel = cur.id;
    view ||= new HorseView();
    view.show(cur.c, tackOf(cur.lv));
    const max = cur.lv >= HORSE.maxLv, need = horseXpNeed(cur.lv), nt = nextTack(cur.lv);
    const feed = () => { net.send({ t: 'horseFeed', id: cur.id }); if (cur.full < 97) view.act('graze', 1.6); };
    return h('div', { class: 'hz' },
      h('div', { class: 'hz-list scroll', 'data-scroll': 'hz' }, list.map((x) =>
        h('button', { class: 'row' + (x.id === cur.id ? ' sel' : ''), onclick: () => { sel = x.id; naming = false; ctx.refresh(); } },
          h('i', { class: 'hz-coat c-' + x.c }), h('span', { class: 'row-txt' }, h('b', null, x.n), h('small', null, `Lv.${x.lv}`, x.full <= 0 ? h('em', { class: 'bad' }, '배고픔') : x.id === on ? h('em', { class: 'good' }, '부를 말') : ` · ${COATS[x.c].name}`)))),
      h('p', { class: 'muted small' }, `${list.length} / ${HORSE.max}마리`)),
      h('div', { class: 'hz-view' }, view.el, h('p', { class: 'dv-hint' }, '옆으로 밀면 돌려 볼 수 있습니다')),
      h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'hzd' },
        naming
          ? h('div', { class: 'hz-name' }, input, h('button', { class: 'btn small primary', onclick: rename }, '정하기'))
          : h('div', { class: 'hz-name' }, h('h3', null, cur.n), h('button', { class: 'btn small', onclick: () => { naming = true; input.value = cur.n; ctx.refresh(); setTimeout(() => input.focus(), 60); } }, '이름 바꾸기')),
        h('p', { class: 'hz-kind' }, h('b', { class: 'g' + c.g }, HORSE_GRADES[c.g]), ` ${c.name} · ${c.desc}`),
        h('dl', { class: 'hz-stat' },
          h('dt', null, `Lv.${cur.lv}`), h('dd', null, bar(max ? 1 : cur.xp / need, 'xp', max ? '다 자랐습니다' : `${fmt(cur.xp)} / ${fmt(need)}`)),
          h('dt', null, '배부름'), h('dd', null, bar(cur.full / 100, cur.full < 20 ? 'hungry' : 'full', `${Math.ceil(cur.full)} / 100`)),
          h('dt', null, '빠르기'), h('dd', null, bar(horseSpeed(cur) / TOP, 'speed', `뛰는 것의 ${times(cur)}배`)),
          h('dt', null, '질주'), h('dd', null, `${dashSec(cur).toFixed(1)}초 동안 더 빨리`),
          h('dt', null, '마구'), h('dd', null, TACKS[tackOf(cur.lv)], nt ? h('small', null, ` (Lv.${nt}에 좋아짐)`) : null)),
        h('p', { class: 'muted small' }, `달리면 자라고 배가 고파집니다. 배부름이 ${HORSE.good}을 넘으면 두 배로 빨리 자랍니다.`)),
      h('div', { class: 'hz-acts' },
        n ? h('button', { class: 'btn primary hz-feed', disabled: cur.full >= 97, onclick: feed }, h('i', { html: itemIcon(HORSE.feed) }), `${ITEMS[HORSE.feed].name} 먹이기`, h('em', null, n))
          : h('button', { class: 'btn hz-feed', onclick: () => ctx.game?.nav?.toNpc('groom_beomgol') }, `${ITEMS[HORSE.feed].name} 사러 가기`),
        cur.id !== on ? h('button', { class: 'btn gold', onclick: () => net.send({ t: 'horsePick', id: cur.id }) }, '이 말 부르기')
          : h('button', { class: 'btn gold', onclick: () => { ctx.close(); ctx.game?.riding?.toggle(); } }, riding ? '내리기' : '타기'),
        h('button', { class: 'btn small ghost', onclick: async () => { if (await confirmDialog({ title: `${josa(cur.n, '을')} 돌려보낼까요?`, text: '들판으로 돌아간 말은 다시 부를 수 없습니다.', ok: '돌려보내기', danger: true })) net.send({ t: 'horseFree', id: cur.id }); } }, '돌려보내기'))));
  }

  function wild() {
    const have = new Set(state.horses.list.map((x) => x.c)), low = state.me.lv < HORSE.need, luck = (v) => (v >= 3 ? '귀한 말이 자주 나옴' : v >= 1.5 ? '귀한 말이 이따금 나옴' : '들말이 많이 나옴');
    return h('div', { class: 'hz-wild' },
      h('div', { class: 'scroll', 'data-scroll': 'hw' },
        h('h4', null, '길들이는 법', low ? h('span', { class: 'chip' }, `Lv.${HORSE.need}부터`) : null),
        h('ol', { class: 'hz-how' },
          h('li', null, '들말은 뛰어오는 사람을 보면 달아납니다. 막대를 살짝만 밀어 ', h('b', null, '살금살금'), ' 다가가거나, 말의 이름표를 누르세요.'),
          h('li', null, '가까이서 ‘길들이기’를 누르고, 오가는 표시가 ', h('b', null, '풀빛 칸'), '에 들 때 고삐를 당깁니다. 세 번 맞히면 길듭니다.'),
          h('li', null, `${josa(ITEMS[HORSE.feed].name, '이')} 있으면 풀빛 칸이 넓어집니다.`)),
        h('h4', null, '들말이 사는 곳'),
        HERDS.map((o) => h('div', { class: 'map-row' }, h('b', null, o.area), h('span', { class: 'chip' }, luck(o.luck)),
          h('button', { class: 'btn small gold map-go', onclick: () => ctx.game?.nav?.toHerd(o) }, '이동')))),
      h('div', { class: 'scroll', 'data-scroll': 'hc' },
        h('h4', null, '말의 털빛'),
        COAT_IDS.map((id) => { const c = COATS[id]; return h('div', { class: 'hz-kindrow' }, h('i', { class: 'hz-coat c-' + id }), h('span', { class: 'row-txt' }, h('b', null, c.name, h('small', { class: 'g' + c.g }, HORSE_GRADES[c.g])), h('small', null, c.desc)), have.has(id) ? h('span', { class: 'chip ok' }, '있음') : null); })));
  }

  return {
    title: '말',
    head: () => tabs([['mine', '내 말', state.horses.list.length || null], ['wild', '들말']], tab, (k) => { tab = k; ctx.refresh(); }),
    render: () => (tab === 'mine' ? mine() : wild()),
    destroy() { view?.destroy(); },
  };
}

// 막 길들인 말: 모습을 보여 주고 이름을 지어 준다
export function horseNewPanel(ctx, nh) {
  if (!nh) return null;
  const c = COATS[nh.c], view = new HorseView();
  view.show(nh.c, 1);
  setTimeout(() => view.act('hop', 0.9), 500);
  const done = () => { const n = input.value.trim(); if (n && n !== nh.n) net.send({ t: 'horseName', id: nh.id, n }); ctx.close(); };
  const input = textInput({ maxlength: HORSE.nameMax, value: nh.n, enterkeyhint: 'done' }, done);
  return {
    title: '새 식구가 생겼습니다', small: true,
    render: () => h('div', { class: 'hz-new' },
      h('div', { class: 'hz-view' }, view.el),
      h('p', { class: 'hz-kind' }, h('b', { class: 'g' + c.g }, HORSE_GRADES[c.g]), ` ${c.name} · ${c.desc}`),
      h('div', { class: 'hz-name' }, input, h('button', { class: 'btn primary', onclick: done }, '이 이름으로'))),
    destroy() { view.destroy(); },
  };
}
