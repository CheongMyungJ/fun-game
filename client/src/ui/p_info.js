// 임무(퀘스트)·생활 패널
import { josa } from '@shared/josa.js';
import { state, countItem, serverNow } from '../state.js';
import { net } from '../net.js';
import { xpText } from './vigor.js';
import { QUESTS, QUEST_BY_ID, objectiveLabel, questReward } from '@shared/quests.js';
import { dayKey } from '@shared/daily.js';
import { ITEMS, RECIPES } from '@shared/items.js';
import { NPC_BY_ID, npcPlace, NODE_TYPES } from '@shared/world.js';
import { LIFE_SKILLS, LIFE_NAMES, LIFE_MAX_LEVEL } from '@shared/constants.js';
import { lifeXpToNext } from '@shared/formulas.js';
import { h, fmt, itemTile, coin, bar, tabs, confirmDialog } from './dom.js';
import { mark } from './marks.js';
import { uiIcon, itemIcon } from './icons.js';
import { FORMS } from '@shared/forms.js';
import { MATES } from '@shared/mates.js';
import { FISH, FISH_AT, FISH_IDS, FISH_RANK, RODS, rodOf } from '@shared/fishing.js';
import { FISH_SPOT_NAMES } from '@shared/world.js';
import { renderDaily, dailyReady } from './p_people.js';

// ------------------------------------------------------------ 임무 공용 함수
export function npcWhere(npcId) {
  const n = NPC_BY_ID[npcId];
  if (!n) return '';
  return `${n.title} ${n.name} · ${npcPlace(n)}`;
}
// 목표별 [현재, 필요]
export function questProgress(q) {
  const p = state.quests.active?.[q.id] || [];
  return q.obj.map((o, i) => [Math.min(o.n, o.type === 'collect' ? countItem(o.item) : p[i] || 0), o.n]);
}
export function questComplete(q) {
  if (!state.quests.active || !(q.id in state.quests.active)) return false;
  return questProgress(q).every(([a, b]) => a >= b);
}
export function questAvailable(q, ignoreLevel) {
  const qs = state.quests;
  if ((q.id in (qs.active || {})) || (qs.done || []).includes(q.id)) return false;
  if (q.rep && qs.rep?.[q.id] === dayKey(serverNow())) return false;
  if (q.prereq && !(qs.done || []).includes(q.prereq)) return false;
  return ignoreLevel || state.me.lv >= q.lv;
}
export function rewardRow(q) {
  const r = questReward(q, state.me.lv) || {};
  return h('div', { class: 'q-rewards' },
    h('span', { class: 'q-rlabel' }, '보상'),
    r.xp ? h('span', { class: 'chip xp' }, xpText(r.xp)) : null,
    r.gold ? coin(r.gold) : null,
    r.pick ? h('span', { class: 'chip mate' }, h('i', { html: uiIcon('hanger') }), '새 옷 한 벌(고르기)') : null,
    r.form ? h('span', { class: 'chip mate' }, h('i', { html: uiIcon('paw') }), `${FORMS[r.form].name} 둔갑`) : null,
    r.tal ? h('span', { class: 'chip mate' }, h('i', { html: uiIcon('brush') }), '부적 그리기') : null,
    r.mate ? h('span', { class: 'chip mate' }, h('i', { html: uiIcon('mate') }), `새 동료 ${MATES[r.mate].name}`) : null,
    (r.items || []).map(([id, n]) => h('span', { class: 'q-ritem' },
      itemTile(ITEMS[id].type === 'equip' ? { id, r: 1 } : { id, n }, { cls: 'mini' }), `${ITEMS[id].name}${n > 1 ? ' ×' + n : ''}`)));
}
export const questKind = (q) => (q.tale ? `${MATES[q.mate].name}의 이야기` : q.rep ? '날마다 부탁' : { l: '생활', d: '던전', t: '시련', f: '동료', k: '각성' }[q.id[0]] || '이야기');
export function objectiveRows(q) {
  if (!q.obj.length) return h('div', { class: 'q-objs' }, h('div', { class: 'q-obj' }, h('span', null, `${NPC_BY_ID[q.turnIn].name}에게 찾아가기`)));
  const prog = questProgress(q);
  return h('div', { class: 'q-objs' }, q.obj.map((o, i) => {
    const [a, b] = prog[i];
    return h('div', { class: 'q-obj' + (a >= b ? ' done' : '') },
      h('span', null, objectiveLabel(o)), bar(a / b, 'obj', `${a} / ${b}`));
  }));
}

// 끝말. 갈림길이 있던 임무는 고른 것에 따라 다르다
export const doneText = (q) => q.alt?.[state.quests.way?.[q.id]] || q.done;
// ------------------------------------------------------------ 비둘기가 물고 온 편지(bird 임무의 마무리)
export function letterPanel(ctx, id) {
  const q = QUEST_BY_ID[id]; if (!q || !questProgress(q)) return null;
  let sent = false; ctx.on?.('q', () => { if (sent && !state.quests.active?.[id]) ctx.close(); });
  return {
    title: `${NPC_BY_ID[q.turnIn].name}의 편지`, small: true, cls: 'pn-letter',
    render: () => h('div', { class: 'lt' }, h('div', { class: 'lt-paper scroll', 'data-scroll': 'lt' }, h('i', { class: 'lt-bird', html: mark('pigeon') }), h('p', null, doneText(q).replace(/^「|」$/g, ''))),
      h('div', { class: 'lt-foot' }, rewardRow(q), h('button', { class: 'btn gold', disabled: sent, onclick: () => { sent = true; net.send({ t: 'qTurnIn', id }); ctx.refresh(); setTimeout(() => { if (state.quests.active?.[id]) { sent = false; ctx.refresh(); } else ctx.close(); }, 700); } }, '받고 답장 보내기'))),
  };
}

// ------------------------------------------------------------ 장승의 수수께끼
export function riddlePanel(ctx, m) {
  if (!m?.q) return null;
  let sent = false;
  const pick = (i) => { if (sent) return; sent = true; net.send({ t: 'riddle', i }); ctx.close(); };
  return {
    title: `${m.w || '장승'}의 수수께끼`, small: true, cls: 'pn-riddle',
    render: () => h('div', { class: 'rd' }, h('p', { class: 'rd-q' }, m.q), h('div', { class: 'rd-a' }, m.a.map((t, i) => h('button', { class: 'btn', onclick: () => pick(i) }, t))),
      h('p', { class: 'muted small' }, `틀리면 ${josa(m.w || '장승', '이')} 성을 냅니다.`)),
  };
}

// ------------------------------------------------------------ 임무
export function questsPanel(ctx, arg) {
  let tab = arg ? arg : dailyReady() && !Object.keys(state.quests.active || {}).some((id) => questComplete(QUEST_BY_ID[id])) ? 'daily' : 'active';
  let sel = null;
  return {
    title: '임무',
    head() {
      const qs = state.quests;
      const nAct = Object.keys(qs.active || {}).length;
      const nAvail = QUESTS.filter((q) => questAvailable(q)).length;
      return [
        tabs([['active', '진행 중', nAct || null], ['avail', '받을 수 있는 임무', nAvail || null], ['daily', '오늘의 일', dailyReady() || null]], tab, (k) => { tab = k; sel = null; ctx.refresh(); }),
        h('span', { class: 'pn-count' }, `완료 ${(qs.done || []).length} / ${QUESTS.filter((q) => !q.rep).length}`),
      ];
    },
    render() {
      if (tab === 'daily') return renderDaily(ctx);
      const me = state.me;
      const list = tab === 'active'
        ? Object.keys(state.quests.active || {}).map((id) => QUEST_BY_ID[id]).filter(Boolean)
        : QUESTS.filter((q) => questAvailable(q, true)).sort((a, b) => a.lv - b.lv);
      if (!list.length) {
        return h('p', { class: 'pn-empty' }, tab === 'active'
          ? '진행 중인 임무가 없습니다. 마을 사람들의 머리 위 표시를 보고 말을 걸어 보세요.'
          : '지금 받을 수 있는 임무가 없습니다.');
      }
      if (!sel || !list.some((q) => q.id === sel)) sel = list[0].id;
      const q = QUEST_BY_ID[sel];

      const left = h('div', { class: 'q-list scroll', 'data-scroll': 'ql' }, list.map((it) => {
        const done = tab === 'active' && questComplete(it);
        const low = tab === 'avail' && me.lv < it.lv;
        return h('button', { class: 'q-item' + (it.id === sel ? ' sel' : '') + (low ? ' low' : ''), onclick: () => { sel = it.id; ctx.refresh(); } },
          h('span', { class: 'q-mark ' + (tab === 'avail' ? (low ? 'lock' : 'new') : done ? 'done' : 'prog') }, tab === 'avail' ? (low ? h('i', { html: mark('lock') }) : '!') : done ? '?' : '…'),
          h('span', { class: 'q-item-txt' }, h('b', null, it.name), h('small', null, `${questKind(it)} · Lv.${it.lv}`)));
      }));

      let detail;
      if (tab === 'active') {
        const complete = questComplete(q);
        detail = h('div', { class: 'q-detail scroll', 'data-scroll': 'qd' },
          h('h3', null, q.name),
          h('p', { class: 'q-text' }, complete ? (q.tale ? `할 일을 모두 마쳤습니다. ${josa(MATES[q.mate].name, '과')} 이야기를 마무리하세요.` : q.bird ? `비둘기가 ${NPC_BY_ID[q.turnIn].name}의 편지를 물고 왔습니다.` : `목표를 모두 이뤘습니다. ${NPC_BY_ID[q.turnIn].name}에게 돌아가 완료하세요.`) : q.progress),
          objectiveRows(q),
          rewardRow(q),
          h('div', { class: 'q-where' }, h('span', null, '완료할 곳'), h('b', null, q.tale ? `곁의 동료 ${MATES[q.mate].name}` : q.bird ? '어디서나 비둘기 편지로' : npcWhere(q.turnIn))),
          h('div', { class: 'q-acts' }, h('button', {
            class: 'btn small', onclick: async () => {
              if (await confirmDialog({ title: '임무 포기', text: `「${josa(q.name + '」', '을')} 포기합니다. 진행한 내용은 사라집니다.`, ok: '포기', danger: true })) {
                net.send({ t: 'qAbandon', id: q.id });
              }
            },
          }, '임무 포기'), h('button', { class: 'btn small gold', onclick: () => ctx.game?.nav?.toQuest(q.id) }, complete ? (q.tale ? '이야기하기' : q.bird ? '편지 읽기' : '완료하러 가기') : '하러 가기')));
      } else {
        const low = me.lv < q.lv;
        detail = h('div', { class: 'q-detail scroll', 'data-scroll': 'qd' },
          h('h3', null, q.name),
          low ? h('p', { class: 'id-warn' }, `레벨 ${q.lv}부터 받을 수 있습니다.`) : null,
          h('p', { class: 'q-text quote' }, q.offer),
          objectiveRows(q),
          rewardRow(q),
          h('div', { class: 'q-where' }, h('span', null, '받을 곳'), h('b', null, npcWhere(q.giver))),
          low ? null : h('div', { class: 'q-acts' }, h('button', { class: 'btn small gold', onclick: () => ctx.game?.nav?.toQuest(q.id) }, '받으러 가기')));
      }
      return h('div', { class: 'two' }, left, detail);
    },
  };
}

// ------------------------------------------------------------ 생활
const LIFE_INFO = {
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
  if (key === 'trade') return `지금 파는 값 +${lv}%`;
  if (key === 'fish') { const r = RODS[rodOf(state.inv)]; return `귀한 물고기 확률 +${Math.round((lv - 1) * 15)}% · ${r ? ITEMS[r].name + ' 사용 중' : '낚싯대: 기본'}`; }
  return '';
}

// 물고기 도감: 사는 물마다 모아 보여 준다. 못 낚은 물고기는 그림자만 보인다
const BOOK_ORDER = ['lake', 'river', 'marsh', 'sea', 'ice', 'cold'];
function fishBook() {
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
let lifeTab = 'skills';
export function lifePanel(ctx) {
  return {
    title: '생활',
    head: () => tabs([['skills', '생활 기술'], ['fish', '물고기 도감']], lifeTab, (k) => { lifeTab = k; ctx.refresh(); }),
    render() {
      if (lifeTab === 'fish') return fishBook();
      return h('div', { class: 'life scroll', 'data-scroll': 'life' }, LIFE_SKILLS.map((key) => {
        const st = state.life?.[key] || { lv: 1, xp: 0 };
        const maxed = st.lv >= LIFE_MAX_LEVEL;
        const need = lifeXpToNext(st.lv);
        return h('div', { class: 'life-card' },
          h('div', { class: 'glyph teal', html: mark(LIFE_INFO[key][0]) }),
          h('div', { class: 'life-txt' },
            h('div', { class: 'life-top' }, h('b', null, LIFE_NAMES[key]), h('em', null, 'Lv.' + st.lv),
              bar(maxed ? 1 : st.xp / need, 'life', maxed ? '최고 레벨' : `${fmt(st.xp)} / ${fmt(need)}`)),
            h('p', null, LIFE_INFO[key][1]),
            h('small', null, lifeHint(key, st.lv))));
      }));
    },
  };
}
