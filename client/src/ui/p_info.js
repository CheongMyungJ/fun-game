// 무공(스킬)·임무(퀘스트)·생활 패널
import { josa } from '@shared/josa.js';
import { state, countItem } from '../state.js';
import { net } from '../net.js';
import { CLASSES, SKILLS } from '@shared/classes.js';
import { QUESTS, QUEST_BY_ID, objectiveLabel } from '@shared/quests.js';
import { ITEMS, RECIPES } from '@shared/items.js';
import { NPC_BY_ID, TOWN_BY_ID, NODE_TYPES, LAKE } from '@shared/world.js';
import { LIFE_SKILLS, LIFE_NAMES, LIFE_MAX_LEVEL, DODGE } from '@shared/constants.js';
import { lifeXpToNext } from '@shared/formulas.js';
import { h, fmt, itemTile, coin, bar, tabs, confirmDialog } from './dom.js';
import { CLASS_GLYPH } from './p_bag.js';
import { renderDaily, dailyReady } from './p_people.js';

// ------------------------------------------------------------ 무공
export function skillsPanel() {
  return {
    title: '무공', seal: '武',
    render() {
      const me = state.me;
      const cls = CLASSES[me.classId];
      const row = (glyph, name, chips, desc, locked, color) => h('div', { class: 'sk-row' + (locked ? ' locked' : '') },
        h('div', { class: 'glyph', style: color ? { '--gc': color } : null }, glyph),
        h('div', { class: 'sk-txt' },
          h('div', { class: 'sk-name' }, h('b', null, name), chips.map(([t, c]) => h('span', { class: 'chip ' + (c || '') }, t))),
          h('p', null, desc)));
      const list = h('div', { class: 'sk-list' });
      list.appendChild(row(CLASS_GLYPH[me.classId], '기본 공격', [[`${cls.basic.length}연타`], ['내공 0']],
        '공격 버튼을 이어서 누르면 연속 공격이 나갑니다. 마지막 타격이 가장 강합니다.', false, cls.color));
      list.appendChild(row('避', '회피', [[`기력 ${DODGE.cost}`]],
        '누른 방향으로 빠르게 몸을 날립니다. 움직이는 동안에는 공격을 맞지 않습니다. 붉은 예고 표시가 보이면 피하세요.', false, '#8a8a8a'));
      for (const id of cls.skills) {
        const s = SKILLS[id];
        const locked = me.lv < s.lv;
        list.appendChild(row(s.glyph, s.name,
          [[locked ? `Lv.${s.lv}에 습득` : `Lv.${s.lv}`, locked ? 'bad' : 'ok'], [`내공 ${s.mp}`, 'mp'], [`재사용 ${s.cd}초`]],
          s.desc, locked, s.fx?.color));
      }
      return h('div', { class: 'sk scroll', 'data-scroll': 'sk' },
        h('div', { class: 'sk-class' },
          h('div', { class: 'ch-badge', style: { '--cc': cls.color } }, CLASS_GLYPH[me.classId]),
          h('div', null, h('b', null, cls.name), h('small', null, cls.role), h('p', null, cls.desc))),
        list);
    },
  };
}

// ------------------------------------------------------------ 임무 공용 함수
export function npcWhere(npcId) {
  const n = NPC_BY_ID[npcId];
  if (!n) return '';
  const town = n.town ? TOWN_BY_ID[n.town].name : `${LAKE.name} 물가`;
  return `${n.title} ${n.name} · ${town}`;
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
  if (q.prereq && !(qs.done || []).includes(q.prereq)) return false;
  return ignoreLevel || state.me.lv >= q.lv;
}
export function rewardRow(q) {
  const r = q.reward || {};
  return h('div', { class: 'q-rewards' },
    h('span', { class: 'q-rlabel' }, '보상'),
    r.xp ? h('span', { class: 'chip xp' }, `경험치 ${fmt(r.xp)}`) : null,
    r.gold ? coin(r.gold) : null,
    (r.items || []).map(([id, n]) => h('span', { class: 'q-ritem' },
      itemTile(ITEMS[id].type === 'equip' ? { id, r: 1 } : { id, n }, { cls: 'mini' }), `${ITEMS[id].name}${n > 1 ? ' ×' + n : ''}`)));
}
export function objectiveRows(q) {
  if (!q.obj.length) return h('div', { class: 'q-objs' }, h('div', { class: 'q-obj' }, h('span', null, `${NPC_BY_ID[q.turnIn].name}에게 찾아가기`)));
  const prog = questProgress(q);
  return h('div', { class: 'q-objs' }, q.obj.map((o, i) => {
    const [a, b] = prog[i];
    return h('div', { class: 'q-obj' + (a >= b ? ' done' : '') },
      h('span', null, objectiveLabel(o)), bar(a / b, 'obj', `${a} / ${b}`));
  }));
}

// ------------------------------------------------------------ 임무
export function questsPanel(ctx) {
  let tab = dailyReady() && !Object.keys(state.quests.active || {}).some((id) => questComplete(QUEST_BY_ID[id])) ? 'daily' : 'active';
  let sel = null;
  return {
    title: '임무', seal: '任',
    head() {
      const qs = state.quests;
      const nAct = Object.keys(qs.active || {}).length;
      const nAvail = QUESTS.filter((q) => questAvailable(q)).length;
      return [
        tabs([['active', '진행 중', nAct || null], ['avail', '받을 수 있는 임무', nAvail || null], ['daily', '오늘의 일', dailyReady() || null]], tab, (k) => { tab = k; sel = null; ctx.refresh(); }),
        h('span', { class: 'pn-count' }, `완료 ${(qs.done || []).length} / ${QUESTS.length}`),
      ];
    },
    render() {
      if (tab === 'daily') return renderDaily(ctx);
      const me = state.me;
      const list = tab === 'active'
        ? QUESTS.filter((q) => q.id in (state.quests.active || {}))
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
          h('span', { class: 'q-mark ' + (tab === 'avail' ? (low ? 'lock' : 'new') : done ? 'done' : 'prog') }, tab === 'avail' ? (low ? '封' : '!') : done ? '?' : '…'),
          h('span', { class: 'q-item-txt' }, h('b', null, it.name), h('small', null, `${it.id[0] === 'l' ? '생활' : '이야기'} · Lv.${it.lv}`)));
      }));

      let detail;
      if (tab === 'active') {
        const complete = questComplete(q);
        detail = h('div', { class: 'q-detail scroll', 'data-scroll': 'qd' },
          h('h3', null, q.name),
          h('p', { class: 'q-text' }, complete ? `목표를 모두 이뤘습니다. ${NPC_BY_ID[q.turnIn].name}에게 돌아가 완료하세요.` : q.progress),
          objectiveRows(q),
          rewardRow(q),
          h('div', { class: 'q-where' }, h('span', null, '완료할 곳'), h('b', null, npcWhere(q.turnIn))),
          h('div', { class: 'q-acts' }, h('button', {
            class: 'btn small', onclick: async () => {
              if (await confirmDialog({ title: '임무 포기', text: `「${josa(q.name + '」', '을')} 포기합니다. 진행한 내용은 사라집니다.`, ok: '포기', danger: true })) {
                net.send({ t: 'qAbandon', id: q.id });
              }
            },
          }, '임무 포기'), h('button', { class: 'btn small gold', onclick: () => ctx.game?.nav?.toQuest(q.id) }, complete ? '완료하러 가기' : '하러 가기')));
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
  gather: ['採', '들판의 약초, 광맥, 나무에서 재료를 얻습니다. 레벨이 오르면 귀한 채집지를 캘 수 있고 덤을 얻을 확률이 오릅니다.'],
  fish: ['漁', '물가에서 낚싯대를 드리웁니다. 찌가 흔들릴 때 당기세요. 레벨이 오르면 귀한 물고기가 더 잘 낚입니다.'],
  cook: ['食', '주모에게 재료를 가져가 음식과 약을 만듭니다. 음식은 한동안 능력치를 올려 줍니다.'],
  craft: ['匠', '대장장이에게서 쇳덩이와 장비, 영석을 만듭니다. 레벨이 오르면 더 좋은 장비 제작법이 열립니다.'],
  trade: ['商', '객주에게서 특산품을 사서 다른 마을에 팝니다. 멀리 갈수록 비싸게 팔리고, 레벨마다 파는 값이 1% 오릅니다.'],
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
  if (key === 'fish') return `귀한 물고기 확률 +${Math.round((lv - 1) * 15)}%`;
  return '';
}

export function lifePanel() {
  return {
    title: '생활', seal: '生',
    render() {
      return h('div', { class: 'life scroll', 'data-scroll': 'life' }, LIFE_SKILLS.map((key) => {
        const st = state.life?.[key] || { lv: 1, xp: 0 };
        const maxed = st.lv >= LIFE_MAX_LEVEL;
        const need = lifeXpToNext(st.lv);
        return h('div', { class: 'life-card' },
          h('div', { class: 'glyph teal' }, LIFE_INFO[key][0]),
          h('div', { class: 'life-txt' },
            h('div', { class: 'life-top' }, h('b', null, LIFE_NAMES[key]), h('em', null, 'Lv.' + st.lv),
              bar(maxed ? 1 : st.xp / need, 'life', maxed ? '최고 레벨' : `${fmt(st.xp)} / ${fmt(need)}`)),
            h('p', null, LIFE_INFO[key][1]),
            h('small', null, lifeHint(key, st.lv))));
      }));
    },
  };
}
