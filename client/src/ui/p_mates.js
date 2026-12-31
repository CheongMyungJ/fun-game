// 동료 창: 함께 다닐 사람 고르기, 정과 그에 따라 열리는 것, 음식 나누기, 이야기. 새 동료를 맞는 창
import { MATES, MATE_IDS, ARTS, BOND_NAMES, BOND_GIVES, GIFT, GIFT_ITEMS, bondRank, bondNext, giftValue, mateLook } from '@shared/mates.js';
import { TALES, taleAt, taleDone, wornLook, lookHas, looksOf } from '@shared/matestory.js';
import { SKILLS, CLASSES } from '@shared/classes.js';
import { QUEST_BY_ID } from '@shared/quests.js';
import { NPC_BY_ID } from '@shared/world.js';
import { ITEMS } from '@shared/items.js';
import { dayKey } from '@shared/daily.js';
import { state, serverNow, countItem } from '../state.js';
import { josa } from '@shared/josa.js';
import { net } from '../net.js';
import { strHash } from '../models/util.js';
import { h, bar, tabs, fmt } from './dom.js';
import { itemIcon, uiIcon } from './icons.js';
import { DressView } from './dressview.js';
import { DUOS, DUO_IDS, DUO_FX, DUO } from '@shared/duo.js';
import { skillArt } from './skillart.js';
import { playerPic } from './portrait.js';
import { objectiveRows } from './p_info.js';

export const mateRank = (id) => bondRank(state.mates.own[id]?.xp || 0);
export const matePic = (id) => playerPic(MATES[id].cls, state.mates.own[id] ? wornLook(id, state.mates.own[id]) : mateLook(id, 1), MATES[id].name);
const LOOKS = ['첫 옷', '정든 옷', '이야기 옷'];
const giftsLeft = (id) => { const m = state.mates.own[id]; return GIFT.perDay - (m?.day === dayKey(serverNow()) ? m.n : 0); };
const skillName = (k) => (ARTS[k] || SKILLS[k]).name;
const DOES = { ar_rapid: '화살 다섯 대를 잇달아 쏩니다', ar_rain: '몰려 있는 적에게 화살비를 내립니다', sw_roar: '둘레의 적이 잠시 바우만 보게 합니다', sw_spin: '빙글 돌며 둘레를 벱니다', sw_tiger: '뛰어들어 크게 내리칩니다',
  heal: '많이 다친 사람의 체력을 되찾아 줍니다', mg_fire: '불부적을 던집니다', mg_thunder: '몰려 있는 적에게 벼락을 내립니다', as_stab: '파고들어 찌르고, 큰 기술을 모으는 적을 끊습니다', as_flurry: '눈 깜짝할 새 몰아 벱니다', as_storm: '칼바람으로 둘레를 휩씁니다',
  gut: '내 둘레에 굿판을 펴서, 안에 있는 우리 편의 공격력을 높입니다', mu_dong: '몰려 있는 적의 발을 물로 붙잡습니다', mu_jang: '부채꼴로 불길을 내뿜습니다', sal: '맞은 적은 한동안 누구에게나 더 큰 피해를 입습니다' };

export function matesPanel(ctx, arg) {
  const first = () => state.mates.on[0] || MATE_IDS.find((id) => state.mates.own[id]) || MATE_IDS[0];
  let sel = MATES[arg] ? arg : first(), tab = 'mate', view = null, shown = '', saidT = 0;
  const bubble = h('div', { class: 'mt-say hidden' });
  const hear = (m) => { if (m.m !== sel || !m.txt) return; bubble.textContent = m.txt; bubble.classList.remove('hidden'); clearTimeout(saidT); saidT = setTimeout(() => bubble.classList.add('hidden'), 3600); };

  function pic(id, met) { const el = h('i', { class: 'mt-pic' + (met ? '' : ' dim') }, matePic(id)); return el; }
  function list() {
    const { own, on } = state.mates;
    return h('div', { class: 'hz-list scroll', 'data-scroll': 'mt' }, MATE_IDS.map((id) => {
      const met = !!own[id], i = on.indexOf(id);
      return h('button', { class: 'row' + (id === sel ? ' sel' : ''), onclick: () => { sel = id; bubble.classList.add('hidden'); ctx.refresh(); } },
        pic(id, met), h('span', { class: 'row-txt' }, h('b', null, MATES[id].name),
          h('small', null, !met ? '아직 만나지 못함' : i === 0 ? h('em', { class: 'good' }, '함께 다님') : i === 1 ? h('em', { class: 'mt-dun' }, '던전에서 함께') : BOND_NAMES[mateRank(id) - 1])));
    }));
  }
  function stage(id) {
    const m = state.mates.own[id], lk = m ? wornLook(id, m) : mateLook(id, 1), key = id + lk;
    if (!view || view.id !== id) { view?.destroy(); view = new DressView(MATES[id].cls, strHash(MATES[id].name)); view.id = id; shown = ''; }
    if (shown !== key) { shown = key; view.show(lk, 'all'); }
    const now = m && ([3, 2, 1].find((w) => lookHas(id, m, w) && wornLook(id, { ...m, w }) === lk) || 1);
    return h('div', { class: 'hz-view' }, view.el, bubble, m && looksOf(id, m) > 1
      ? h('div', { class: 'mt-looks', role: 'group', 'aria-label': '입힐 옷' }, [1, 2, 3].filter((w) => lookHas(id, m, w)).map((w) => h('button', { class: w === now ? 'on' : '', 'aria-pressed': String(w === now), onclick: () => net.send({ t: 'mateWear', id, w }) }, LOOKS[w - 1])))
      : h('p', { class: 'dv-hint' }, '옆으로 밀면 돌려 볼 수 있습니다'));
  }

  // 아직 만나지 못한 사람: 어디로 가면 만나는지
  function stranger(id) {
    const d = MATES[id], q = QUEST_BY_ID[d.quest], n = NPC_BY_ID[q.giver], active = q.id in (state.quests.active || {});
    return h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'mtd' },
      h('h3', { class: 'mt-name' }, d.name, h('small', null, CLASSES[d.cls].name)),
      h('p', { class: 'mt-role' }, d.role), h('p', { class: 'mt-desc' }, d.desc),
      h('p', { class: 'mt-meet' }, h('b', null, '만나려면'), active ? `‘${q.name}’ 임무를 끝내세요.` : `${n.title} ${n.name}에게서 ‘${q.name}’ 임무를 받으세요. Lv.${q.lv}부터 받을 수 있습니다.`)),
    h('div', { class: 'hz-acts' }, h('button', { class: 'btn primary', onclick: () => { ctx.close(); if (active) ctx.game?.nav?.toQuest(q.id); else ctx.game?.nav?.toNpc(q.giver); } }, active ? '임무 하러 가기' : `${n.name}에게 가기`)));
  }

  // 이야기 세 마당: 들은 것은 다시 볼 수 있고, 다음 마당은 지금 할 일이나 아직 들을 수 없는 까닭을 알려 준다
  function chapters(id) {
    const m = state.mates.own[id], T = ctx.game?.tale, s = T?.status(id) || {}, at = taleAt(m);
    const go = (fn) => () => { ctx.close(); fn(); };
    return h('ol', { class: 'mt-tale' }, TALES[id].ch.map((c, i) => {
      if (i < at) return h('li', { class: 'done' }, h('b', null, c.name), h('p', null, c.sum[m.tale[i * 2 + (c.end ? 1 : 0)]]), h('button', { class: 'btn small', onclick: go(() => T.replay(id, i)) }, '다시 보기'));
      if (i > at) return h('li', { class: 'lock' }, h('b', null, c.name), h('p', null, '앞 마당을 마치면 이어집니다.'));
      const q = s.q && QUEST_BY_ID[s.q];
      return h('li', { class: s.mode === 'lock' ? 'lock' : 'now' }, h('b', null, c.name),
        h('p', null, s.mode === 'lock' ? (s.why === 'rank' ? `정이 ‘${BOND_NAMES[c.rank - 1]}’만큼 깊어지면 들려줍니다.` : `Lv.${c.lv}이 되면 들려줍니다.`) : s.mode === 'go' ? q.progress : s.mode === 'end' ? '할 일을 마쳤습니다. 이야기를 마무리하세요.' : `${josa(MATES[id].name, '이')} 할 이야기가 있습니다.`),
        s.mode === 'go' ? objectiveRows(q) : null,
        s.mode === 'lock' ? null : h('button', { class: 'btn small primary', onclick: go(() => (s.mode === 'go' ? ctx.game.nav.toQuest(s.q) : T.talk(id))) }, { start: '이야기 듣기', go: '길 안내', end: '마무리하기' }[s.mode]));
    }));
  }
  // 이 동료와 쓸 수 있는 합동기. 다른 직업의 것도 이름은 보인다
  function duos(id) {
    const all = DUO_IDS.map((k) => DUOS[k]).filter((d) => d.mate === id).sort((a, b) => (b.cls === state.me.classId) - (a.cls === state.me.classId));
    return h('div', { class: 'du-list' }, h('p', { class: 'muted small' }, `${josa(MATES[id].name, '이')} 재주를 부리면 기술 단추에 고리가 조여 옵니다. ${DUO.sec}초 안에 아무 기술이나 이으면 합동기가 터지고, 고리가 꼭 맞는 순간이면 ‘한마음’이 되어 더 셉니다.`),
      all.map((d) => { const my = d.cls === state.me.classId, n = state.duo[d.id] || 0; return h('div', { class: 'du' + (my ? '' : ' dim'), style: { '--c': d.c } }, h('i', { html: skillArt('c_' + d.cls) }), h('div', null, h('b', null, d.name, h('small', null, `${CLASSES[d.cls].name} · ${DUO_FX[d.fx].name}`)), my ? h('p', null, d.line) : null), my ? h('em', null, n ? `${fmt(n)}번` : '아직') : null); }));
  }
  function detail(id) {
    const d = MATES[id], m = state.mates.own[id], rank = bondRank(m.xp), next = bondNext(m.xp), i = state.mates.on.indexOf(id), left = giftsLeft(id);
    const go = (slot) => net.send({ t: 'mateGo', id, slot });
    const foods = GIFT_ITEMS.filter((f) => countItem(f) > 0).sort((a, b) => giftValue(id, b) - giftValue(id, a));
    return h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'mtd' },
      h('h3', { class: 'mt-name' }, d.name, h('small', null, d.role)),
      h('div', { class: 'mt-bond' }, h('b', null, h('i', { html: uiIcon('heart') }), BOND_NAMES[rank - 1]), bar(next ? next[0] / next[1] : 1, 'bond', next ? `${fmt(Math.floor(next[0]))} / ${fmt(next[1])}` : '더 깊을 수 없습니다')),
      tabs([['mate', '정'], ['story', '이야기', ctx.game?.tale?.ready(id) ? '!' : null], ['duo', '합동기']], tab, (k) => { tab = k; ctx.refresh(); }),
      tab === 'duo' ? duos(id) : tab === 'story'
        ? h('div', { class: 'mt-story' }, h('h4', null, `「${TALES[id].name}」`, h('small', null, taleDone(m) ? '모두 들었습니다' : `${taleAt(m)} / 3`)), chapters(id), h('h4', null, '정이 들며 들은 말'), d.story.map((t, k) => (k < rank ? h('p', null, h('b', null, BOND_NAMES[k]), t) : h('p', { class: 'lock' }, h('b', null, BOND_NAMES[k]), '정이 더 들면 들려줍니다.'))))
        : [h('ul', { class: 'mt-steps' }, BOND_GIVES.map((t, k) => h('li', { class: k < rank ? 'on' : '' }, h('i', null, k + 1), h('span', null, t, k === 1 ? h('small', null, d.auraText) : k === 2 ? h('small', null, skillName(d.kit.at(-1).k)) : k === 4 ? h('small', null, SKILLS[CLASSES[d.cls].ult].name) : null)))),
          h('dl', { class: 'mt-kit' }, d.kit.map((s) => [h('dt', { class: rank >= s.need ? '' : 'lock' }, skillName(s.k)), h('dd', { class: rank >= s.need ? '' : 'lock' }, DOES[s.k])])),
          h('p', { class: 'muted small' }, `좋아하는 음식은 ${ITEMS[d.like].name}. 함께 싸우고, 하루 ${GIFT.perDay}번까지 음식을 나누면 정이 듭니다. 산군의 시련은 순위를 겨루는 곳이라 함께 들어가지 못합니다.`)]),
    tab !== 'mate' ? null : h('div', { class: 'mt-foods' }, h('span', null, left > 0 ? `나눠 먹기 ${left}번 남음` : '오늘은 배가 부릅니다'),
      foods.length ? foods.map((f) => h('button', { class: 'mt-food' + (giftValue(id, f) === GIFT.like ? ' like' : ''), disabled: left <= 0, 'aria-label': ITEMS[f].name, title: ITEMS[f].name, onclick: () => net.send({ t: 'mateGift', id, item: f }) }, h('i', { html: itemIcon(f) }), h('em', null, countItem(f))))
        : h('small', null, '가진 음식이 없습니다. 주모에게서 만들어 보세요.')),
    h('div', { class: 'hz-acts' },
      i === 0 ? h('button', { class: 'btn', onclick: () => go(-1) }, '쉬게 하기') : h('button', { class: 'btn primary', onclick: () => go(0) }, '함께 다니기'),
      i === 1 ? h('button', { class: 'btn', onclick: () => go(-1) }, '던전에서 빼기') : i === 0 ? null : h('button', { class: 'btn', disabled: !state.mates.on.length, onclick: () => go(1) }, '던전에 부르기')));
  }

  return {
    title: '동료',
    render() {
      const met = !!state.mates.own[sel];
      return h('div', { class: 'hz mt' }, list(), stage(sel), met ? detail(sel) : stranger(sel));
    },
    onEvent(ev, m) { if (ev === 'mateGift') { hear(m); view?.model?.gesture?.(1.6); } },
    destroy() { view?.destroy(); clearTimeout(saidT); },
  };
}

// 새 동료를 맞는 창
export function mateNewPanel(ctx, id) {
  const d = MATES[id];
  if (!d) return null;
  const view = new DressView(d.cls, strHash(d.name));
  view.show(mateLook(id, 1), 'all');
  return {
    title: '새 동료를 만났습니다', small: true,
    render: () => h('div', { class: 'hz-new' }, h('div', { class: 'hz-view' }, view.el),
      h('h3', { class: 'mt-name' }, d.name, h('small', null, d.role)), h('p', { class: 'mt-desc' }, d.desc),
      h('p', { class: 'muted small' }, '들판에서는 한 사람이 따라다니고, 던전에서는 빈자리를 둘까지 채웁니다. 함께 싸우고 음식을 나누면 정이 듭니다.'),
      h('div', { class: 'hz-acts' }, h('button', { class: 'btn primary', onclick: () => ctx.close() }, '함께 가기'))),
    destroy() { view.destroy(); },
  };
}
