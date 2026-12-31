// 생활 창: 여덟 가지 기술과 등급·특기·연장, 물고기 도감, 풀벌레 도감
import './life.css';
import { ITEMS, RECIPES } from '@shared/items.js';
import { NODE_TYPES, FISH_SPOT_NAMES } from '@shared/world.js';
import { LIFE_SKILLS, LIFE_NAMES, LIFE_MAX_LEVEL } from '@shared/constants.js';
import { lifeXpToNext } from '@shared/formulas.js';
import { FISH, FISH_AT, FISH_IDS, FISH_RANK, RODS, rodOf } from '@shared/fishing.js';
import { LIFE_RANK_C, PERKS, hasPerk, rankName, rankNo, TOOL_KINDS, TOOL_TIERS, toolId, toolOf } from '@shared/lifeskill.js';
import { BUGS, BUG_IDS, BUG_LANDS, BUG_AT, bugItem } from '@shared/bugs.js';
import { POTS, POT_IDS } from '@shared/clay.js';
import { BREWS, BREW_IDS } from '@shared/brew.js';
import { state } from '../state.js';
import { h, fmt, bar, tabs } from './dom.js';
import { mark } from './marks.js';
import { itemIcon } from './icons.js';
import { pickOnly, pickTab } from './p_pick.js';

const LIFE_INFO = {
  bug: ['g_bug', '들판을 다니면 풀숲에 풀벌레가 나타납니다. 뛰면 달아나니 살금살금 다가가, 날개를 접는 순간 채를 휘두르세요. 해가 진 뒤에만 나오는 것도 있습니다.'],
  clay: ['g_clay', '가마터에서 흙을 빚어 굽습니다. 물레로 본에 맞추고 풀무로 불을 맞춥니다. 명품은 우리 집에 작품으로 놓을 수 있습니다.'],
  brew: ['g_brew', '주모의 뒤뜰이나 우리 집 장독대에서 술과 장을 담급니다. 게임을 꺼 두어도 익고, 세 번 저어 주면 하나가 더 나옵니다.'],
  gather: ['herb', '들판의 약초, 광맥, 나무에서 재료를 얻습니다. 박자를 모두 맞추면 덤이 나옵니다. 레벨이 오르면 귀한 채집지를 캘 수 있고 덤을 얻을 확률이 오릅니다.'],
  fish: ['hook', '찌가 잠기면 채고, 줄이 끊어지지 않게 당겼다 늦췄다 하며 끌어옵니다. 레벨이 오르면 줄이 빨리 감기고 귀한 물고기가 더 잘 뭅니다.'],
  cook: ['cook', '주모에게 재료를 가져가 음식과 약을 만듭니다. 음식은 한동안 능력치를 올려 줍니다.'],
  craft: ['forge', '대장장이에게서 쇳덩이와 장비, 영석을 만듭니다. 레벨이 오르면 더 좋은 장비 제작법이 열립니다.'],
  trade: ['scales', '객주에게서 특산품을 사서 다른 마을에 팝니다. 멀리 갈수록 비싸게 팔리고, 레벨마다 파는 값이 1% 오릅니다.'],
};
function lifeHint(key, lv) {
  if (key === 'gather') {
    const next = Object.values(NODE_TYPES).filter((n) => n.lv > lv).sort((a, b) => a.lv - b.lv);
    if (!next.length) return '모든 채집지를 캘 수 있습니다.';
    const at = next[0].lv;
    return `다음: Lv.${at} ${next.filter((n) => n.lv === at).map((n) => n.name).join(', ')}`;
  }
  if (key === 'cook' || key === 'craft') {
    const all = RECIPES.filter((r) => r.life === key && !(ITEMS[r.out.id].cls && ITEMS[r.out.id].cls !== state.me.classId));
    const open = all.filter((r) => r.lv <= lv).length;
    const next = all.filter((r) => r.lv > lv).sort((a, b) => a.lv - b.lv)[0];
    return `${key === 'cook' ? '요리법' : '제작법'} ${open} / ${all.length}` + (next ? ` · 다음: Lv.${next.lv} ${ITEMS[next.out.id].name}` : '');
  }
  if (key === 'clay' || key === 'brew') { const [D, ids, w] = key === 'clay' ? [POTS, POT_IDS, '빚을 수 있는 그릇'] : [BREWS, BREW_IDS, '담글 줄 아는 것'], n = ids.find((k) => D[k].lv > lv); return `${w} ${ids.filter((k) => D[k].lv <= lv).length} / ${ids.length}` + (n ? ` · 다음: Lv.${D[n].lv} ${D[n].name}` : ''); }
  if (key === 'bug') return `도감 ${BUG_IDS.filter((k) => state.life?.bugs?.[k]).length} / ${BUG_IDS.length} · 레벨이 오를수록 귀한 풀벌레가 잘 나옵니다`;
  if (key === 'trade') return `지금 파는 값 +${lv}%`;
  if (key === 'fish') { const r = RODS[rodOf(state.inv)]; return `귀한 물고기 확률 +${Math.round((lv - 1) * 15)}% · ${r ? ITEMS[r].name + ' 사용 중' : '낚싯대: 기본'}`; }
  return '';
}

// 물고기 도감: 사는 물마다 모아 보여 준다. 못 낚은 물고기는 그림자만 보인다
const BOOK_ORDER = ['lake', 'river', 'marsh', 'sea', 'ice', 'cold'];
export function fishBook() {
  const book = state.life?.book || {}, seen = new Set(), kinds = FISH_IDS.filter((id) => book[id]).length;
  return h('div', { class: 'fbook scroll', 'data-scroll': 'fbook' },
    h('p', { class: 'fb-sum' }, h('b', null, `${kinds} / ${FISH_IDS.length}종`), ' 잡은 물고기의 가장 큰 크기가 남습니다. 밤이나 비 오는 날에만 나오는 물고기도 있습니다.'),
    BOOK_ORDER.map((spot) => {
      const ids = FISH_IDS.filter((id) => FISH_AT[id].includes(spot) && !seen.has(id));
      ids.forEach((id) => seen.add(id));
      return [h('h4', null, FISH_SPOT_NAMES[spot]), h('div', { class: 'fb-grid' }, ids.sort((a, b) => FISH_RANK[a] - FISH_RANK[b]).map((id) => {
        const e = book[id], also = FISH_AT[id].filter((s) => s !== spot).map((s) => FISH_SPOT_NAMES[s]);
        return h('div', { class: `fb r${FISH_RANK[id]}${e ? '' : ' no'}` },
          h('i', { html: itemIcon(id) }),
          h('b', null, e || FISH_RANK[id] < 2 ? ITEMS[id].name : '???'),
          e ? h('em', null, `${e[1].toFixed(1)}cm`, h('small', null, ` · ${fmt(e[0])}마리`)) : h('em', { class: 'none' }, '아직 못 낚음'),
          h('small', null, [FISH[id].at || '언제나', ...also].join(' · ')));
      }))];
    }));
}
// 풀벌레 도감: 땅마다 모아 보여 준다
function bugBook() {
  const B = state.life?.bugs || {}, n = BUG_IDS.filter((k) => B[k]).length;
  return h('div', { class: 'fbook scroll', 'data-scroll': 'bbook' }, h('p', { class: 'fb-sum' }, h('b', null, `${n} / ${BUG_IDS.length}종`), ' 잡은 풀벌레의 가장 큰 크기가 남습니다. 그 땅의 들판을 천천히 거닐면 나타납니다.'),
    BUG_LANDS.map((name, land) => [h('h4', null, name), h('div', { class: 'fb-grid' }, BUG_IDS.filter((k) => BUGS[k].land === land).sort((a, b) => BUGS[a].rank - BUGS[b].rank).map((k) => { const e = B[k], D = BUGS[k]; return h('div', { class: `fb bug r${D.rank}${e ? '' : ' no'}` }, h('i', { html: itemIcon(bugItem(k)) }), h('b', null, e || D.rank < 2 ? D.name : '???'), e ? h('em', null, `${e[1].toFixed(1)}cm`, h('small', null, ` · ${fmt(e[0])}마리`)) : h('em', { class: 'none' }, '아직 못 잡음'), h('small', null, [BUG_AT[D.at] || '언제나', D.w === 'snow' ? '눈 오는 날' : D.w === 'rain' ? '비 오는 날' : ''].filter(Boolean).join(' · ')), e ? h('p', null, D.tip) : null); }))]));
}
// 연장: 가방에 넣어 두면 가장 좋은 것이 저절로 쓰인다
const TOOL_OF = { gather: ['herb', 'ore', 'wood'], bug: ['bug'] };
const toolRow = (key) => TOOL_OF[key] && h('div', { class: 'lf-tools' }, TOOL_OF[key].map((k) => { const t = toolOf(state.inv || [], k); return h('span', { class: t ? 'on' : '' }, h('i', { html: itemIcon(toolId(k, t || 1)) }), t ? ITEMS[toolId(k, t)].name : `${TOOL_KINDS[k]} 없음`, t ? h('small', null, `−${Math.round(TOOL_TIERS[t].cut * 100)}%`) : null); }));
let tab = 'skills', cur = 'gather';
export function lifePanel(ctx, arg) {
  if (typeof arg === 'string' && arg.startsWith('pick:')) { pickOnly(arg.slice(5)); arg = 'pick'; }
  if (arg === 'pick' || arg === 'fish' || arg === 'bugs' || arg === 'skills') tab = arg; else if (LIFE_SKILLS.includes(arg)) { tab = 'skills'; cur = arg; }
  return {
    title: '생활',
    head: () => tabs([['skills', '생활 기술'], ['pick', '골라 캐기'], ['fish', '물고기 도감'], ['bugs', '풀벌레 도감']], tab, (k) => { tab = k; ctx.refresh(); }),
    render() {
      if (tab === 'pick') return pickTab(ctx, ctx.game); if (tab === 'fish') return fishBook(); if (tab === 'bugs') return bugBook();
      const st = state.life?.[cur] || { lv: 1, xp: 0 }, maxed = st.lv >= LIFE_MAX_LEVEL, need = lifeXpToNext(st.lv), r = rankNo(st.lv), sum = LIFE_SKILLS.reduce((a, k) => a + (state.life?.[k]?.lv || 1), 0);
      return h('div', { class: 'two lf' }, h('div', { class: 'lf-l' }, h('div', { class: 'lf-grid' }, LIFE_SKILLS.map((k) => { const s = state.life?.[k] || { lv: 1, xp: 0 }, c = LIFE_RANK_C[rankNo(s.lv)], u = s.lv >= LIFE_MAX_LEVEL ? 1 : s.xp / lifeXpToNext(s.lv); return h('button', { class: k === cur ? 'on' : '', style: { '--c': c, '--u': `${Math.round(u * 360)}deg` }, onclick: () => { cur = k; ctx.refresh(); } }, h('i', { html: mark(LIFE_INFO[k][0]) }), h('span', null, h('b', null, LIFE_NAMES[k]), h('small', null, rankName(s.lv))), h('em', null, s.lv)); })), h('p', { class: 'muted small' }, `생활 레벨 모두 더해 ${sum}`)),
        h('div', { class: 'side' }, h('div', { class: 'scroll lf-body', 'data-scroll': 'lf' + cur }, h('div', { class: 'lf-top', style: { '--c': LIFE_RANK_C[r] } }, h('i', { html: mark(LIFE_INFO[cur][0]) }), h('div', null, h('b', null, LIFE_NAMES[cur], h('em', null, `Lv.${st.lv} ${rankName(st.lv)}`)), bar(maxed ? 1 : st.xp / need, 'life', maxed ? '최고 레벨' : `${fmt(st.xp)} / ${fmt(need)}`))),
          h('p', { class: 'lf-say' }, LIFE_INFO[cur][1]), h('small', { class: 'lf-hint' }, lifeHint(cur, st.lv)), toolRow(cur), cur === 'gather' ? h('button', { class: 'btn small', onclick: () => { tab = 'pick'; ctx.refresh(); } }, '골라 캐러 가기') : null,
          h('div', { class: 'lf-perks' }, PERKS[cur].map(([lv, n, s], i) => h('div', { class: hasPerk(state.life, cur, i) ? 'on' : '' }, h('em', null, lv), h('span', null, h('b', null, n), h('small', null, s))))))));
    },
  };
}
