// NPC 대화 패널: 임무, 상점(구매/판매), 요리·제작, 강화, 무역
import { josa } from '@shared/josa.js';
import { state, countItem } from '../state.js';
import { net } from '../net.js';
import { ITEMS, SHOPS, RECIPES, RECIPE_BY_ID, hasTag, RARITY } from '@shared/items.js';
import { QUESTS } from '@shared/quests.js';
import { NPC_BY_ID, TOWN_BY_ID } from '@shared/world.js';
import { LIFE_NAMES } from '@shared/constants.js';
import { equipStats, enhanceInfo, sellValue, tradeSellPrice, demandFactor, MAX_ENHANCE } from '@shared/formulas.js';
import { EQUIP_SLOTS, EQUIP_SLOT_NAMES } from '@shared/constants.js';
import { h, fmt, pct, itemTile, itemDetail, itemColor, itemLabel, coin, tabs, qtyStepper } from './dom.js';
import { itemIcon } from './icons.js';
import { mark } from './marks.js';
import { npcPic } from './portrait.js';
import { questAvailable, questComplete, rewardRow, objectiveRows } from './p_info.js';
import { rerollTab, salvageTab } from './p_forge.js';
import { newDressView, tryLook } from './p_dress.js';
import { LOOK_SLOT_NAMES, BARE, dressable, lookString } from '@shared/looks.js';
import { faceEditor, startCode } from './facedit.js';
import { strHash } from '../models/util.js';
import { CLASSES } from '@shared/classes.js';
import { renderTrial, trialReady } from './p_trial.js';

const GREET = {
  elder: '어서 오게. 무슨 일로 왔는가?',
  tavern: '어서 와요! 뭘 좀 드릴까요?',
  smith: '쇠는 달궈 놨네. 뭘 해 줄까?',
  merchant: '좋은 물건 많습니다. 구경하고 가세요!',
  trader: '이문이 남는 장사, 같이 해 봅시다.',
  villager_f: '안녕하세요! 오늘은 볕이 좋네요.',
  fisher: '허허, 오늘은 물때가 좋구먼.',
  warrior: '용건만 말해라.',
  shaman: '산군께서 그대를 지켜보고 계십니다.',
  tailor: '옷이 날개라지요. 마음껏 걸쳐 보셔요.',
  groom: '쉬잇, 말들이 놀라요. 살살 들어오세요!',
};
const TAG_NAMES = { fish: '아무 물고기', seafish: '아무 바닷물고기' };
const MAX_ACTIVE = 8;

// 옷장이나 가방에 이미 있는 꾸미기 장비인가
const hasCostume = (id) => state.dress.own.includes(id) || countItem(id) > 0;

function haveOf(ing) {
  if (ing.id) return countItem(ing.id);
  let n = 0;
  for (const s of state.inv) if (s && hasTag(s.id, ing.tag)) n += s.n || 1;
  return n;
}
// 오른쪽 상세 칸: 위쪽은 스크롤, 아래 버튼 줄은 항상 보이게
function sideBox(key, content, footer, extra) {
  return h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': key }, content), footer || null, extra || null);
}
function maxCraft(r) {
  let m = 20;
  for (const ing of r.in) m = Math.min(m, Math.floor(haveOf(ing) / ing.n));
  return Math.max(0, m);
}

export function npcPanel(ctx, npcId) {
  const npc = NPC_BY_ID[npcId];
  if (!npc) return null;
  const has = (r) => npc.roles.includes(r);
  const shopList = npc.shop && SHOPS[npc.shop] ? SHOPS[npc.shop] : null;
  const hasQuest = QUESTS.some((q) => q.giver === npc.id || q.turnIn === npc.id);
  const canSell = ['shop', 'forge', 'cook', 'fish', 'trade'].some(has);
  const fishBonus = has('fish');

  // 이 NPC 와 관련된 임무들
  function questRows() {
    const rows = [];
    for (const q of QUESTS) {
      const active = q.id in (state.quests.active || {});
      if (active && q.turnIn === npc.id && questComplete(q)) rows.push({ q, kind: 'done' });
      else if (active && (q.giver === npc.id || q.turnIn === npc.id)) rows.push({ q, kind: 'prog' });
      else if (q.giver === npc.id && questAvailable(q)) rows.push({ q, kind: 'new' });
      else if (q.giver === npc.id && questAvailable(q, true)) rows.push({ q, kind: 'lock' });
    }
    const order = { done: 0, new: 1, prog: 2, lock: 3 };
    return rows.sort((a, b) => order[a.kind] - order[b.kind]);
  }

  const tabList = () => {
    const t = [];
    if (hasQuest && (has('quest') || questRows().length)) { const n = questRows().filter((r) => r.kind === 'done' || r.kind === 'new').length; t.push(['quest', '임무', n || null]); }
    if (has('stable')) t.push(['stable', '말 돌보기']);
    if (has('trial')) t.push(['trial', '시련', trialReady() ? '!' : null]);
    if (shopList) t.push(['buy', has('sew') ? '옷감·옷' : '구매']);
    if (has('sew')) { t.push(['sew', '옷 짓기']); t.push(['face', '얼굴·몸']); }
    if (has('cook')) t.push(['cook', '요리']);
    if (has('forge')) { t.push(['forge', '제작']); t.push(['enh', '강화']); t.push(['reroll', '재련']); t.push(['salvage', '분해']); }
    if (has('trade')) t.push(['trade', '무역']);
    if (canSell) t.push(['sell', fishBonus ? '물고기 매입' : '판매']);
    if (npc.shop === 'general') t.push(['bazaar', '장터', state.mail.list.length || null]);   // 보부상들은 장터도 연다
    return t;
  };

  let tab = (() => {
    const t = tabList().map((x) => x[0]);
    if (t.includes('quest') && questRows().some((r) => r.kind !== 'lock')) return 'quest';
    return t.find((x) => x !== 'quest' && x !== 'stable') || t[0] || 'quest';
  })();
  const sel = { quest: null, buy: null, sell: -1, recipe: null, enh: null, trade: null };
  let qty = 1;
  let enhFlash = null, enhBusy = false, flashTimer = null;
  // 침선장: 고른 옷을 내 몸에 걸쳐 보여 준다
  let view = null;
  const mirror = (def, detail) => {
    if (def.type !== 'costume' || !dressable(def.id, state.me.classId)) return detail;
    view ||= newDressView();
    view.show(tryLook(def.slot, def.id), def.slot);
    return h('div', { class: 'cos-row' }, h('div', { class: 'mirror' }, view.el), detail);
  };
  // 침선장: 생김새 바꾸기
  let ed = null;
  const seedOf = () => strHash(state.me.name), myFace = () => startCode(state.me.classId, seedOf(), state.face);
  const dropEd = () => { ed?.destroy(); ed = null; };
  const faceBtn = h('button', { class: 'btn gold', onclick: () => net.send({ t: 'face', npc: npc.id, face: ed.code() }) }, '이 모습으로');
  const renderFace = () => {
    ed ||= faceEditor({
      classId: state.me.classId, seed: seedOf(), code: myFace(),
      look: (code, bare) => lookString(state.eq, bare ? { sel: { ...state.dress.sel, head: BARE, face: BARE } } : state.dress, code),
      onChange: (c) => { faceBtn.disabled = c === state.face; },
    });
    faceBtn.disabled = ed.code() === state.face;
    return h('div', { class: 'npc-face' }, ed.el, h('div', { class: 'npc-face-foot' }, h('small', { class: 'muted' }, '돈은 받지 않습니다. 몇 번이든 바꿀 수 있습니다.'), faceBtn));
  };
  const reroll = has('forge') ? rerollTab(ctx, npc) : null, salvage = has('forge') ? salvageTab(ctx, npc) : null;
  const setTab = (k) => { if (k === 'bazaar') return ctx.open('bazaar'); if (k === 'stable') return ctx.open('horse'); tab = k; qty = 1; if (k !== 'face') dropEd(); if (k === 'trade') net.send({ t: 'tradeInfo', npc: npc.id }); ctx.refresh(); };
  if (tab === 'trade') net.send({ t: 'tradeInfo', npc: npc.id });

  // ---------------------------------------------------------- 임무
  function renderQuest() {
    const rows = questRows();
    if (!rows.length) return h('p', { class: 'pn-empty' }, '지금은 맡길 일이 없습니다.');
    if (!sel.quest || !rows.some((r) => r.q.id === sel.quest)) sel.quest = rows[0].q.id;
    const cur = rows.find((r) => r.q.id === sel.quest);
    const sign = { done: '?', new: '!', prog: '…' };
    const left = h('div', { class: 'q-list scroll', 'data-scroll': 'nq' }, rows.map(({ q, kind }) =>
      h('button', { class: 'q-item' + (q.id === sel.quest ? ' sel' : '') + (kind === 'lock' ? ' low' : ''), onclick: () => { sel.quest = q.id; ctx.refresh(); } },
        h('span', { class: 'q-mark ' + kind }, sign[kind] || h('i', { html: mark('lock') })),
        h('span', { class: 'q-item-txt' }, h('b', null, q.name),
          h('small', null, kind === 'done' ? '완료할 수 있음' : kind === 'new' ? `${q.rep ? '날마다 부탁' : '새 임무'} · Lv.${q.lv}` : kind === 'prog' ? '진행 중' : `Lv.${q.lv}부터`)))));

    const { q, kind } = cur;
    const nActive = Object.keys(state.quests.active || {}).length;
    let text, action = null;
    if (kind === 'done') {
      text = q.done;
      action = h('button', { class: 'btn gold', onclick: () => net.send({ t: 'qTurnIn', id: q.id }) }, '임무 완료');
    } else if (kind === 'new') {
      text = q.offer;
      const full = nActive >= MAX_ACTIVE;
      action = [full ? h('small', { class: 'id-warn' }, `임무는 한 번에 ${MAX_ACTIVE}개까지 맡을 수 있습니다.`) : null,
        h('button', { class: 'btn primary', disabled: full, onclick: () => net.send({ t: 'qAccept', id: q.id }) }, '수락')];
    } else if (kind === 'prog') {
      text = q.turnIn === npc.id || q.giver === npc.id ? q.progress : q.offer;
      if (q.turnIn !== npc.id) action = h('small', { class: 'muted' }, `${NPC_BY_ID[q.turnIn].title} ${NPC_BY_ID[q.turnIn].name}에게 가서 완료하세요.`);
    } else {
      text = `아직 이르네. 레벨 ${q.lv}이 되면 다시 오게.`;
    }
    const detail = h('div', { class: 'q-detail scroll', 'data-scroll': 'nqd' },
      h('h3', null, q.name),
      h('p', { class: 'q-text quote' }, text),
      kind !== 'lock' ? objectiveRows(q) : null,
      rewardRow(q),
      action ? h('div', { class: 'q-acts' }, action) : null);
    return h('div', { class: 'two' }, left, detail);
  }

  // ---------------------------------------------------------- 구매
  function renderBuy() {
    const me = state.me;
    if (!sel.buy || !shopList.includes(sel.buy)) sel.buy = shopList[0];
    const left = h('div', { class: 'row-list scroll', 'data-scroll': 'nb' }, shopList.map((id) => {
      const def = ITEMS[id];
      const blocked = def.cls && def.cls !== me.classId, have = def.type === 'costume' && hasCostume(id);
      return h('button', { class: 'row' + (id === sel.buy ? ' sel' : '') + (blocked ? ' low' : ''), onclick: () => { sel.buy = id; qty = 1; ctx.refresh(); } },
        itemTile({ id, r: 0 }, { cls: 'mini' }),
        h('span', { class: 'row-txt' }, h('b', null, def.name),
          h('small', null, def.type === 'equip' ? `${EQUIP_SLOT_NAMES[def.slot]} · Lv.${def.lv}` : def.type === 'costume' ? `${LOOK_SLOT_NAMES[def.slot]}${def.cls ? ' · ' + CLASSES[def.cls].name : ''}` : `가진 수 ${countItem(id)}`)),
        have ? h('span', { class: 'chip ok' }, '있음') : coin(def.buy, me.gold < def.buy ? 'bad' : ''));
    }));
    const def = ITEMS[sel.buy];
    const stackable = def.stack > 1;
    const afford = Math.floor(me.gold / def.buy);
    const max = stackable ? Math.max(1, Math.min(99, afford)) : 1;
    qty = Math.min(qty, max);
    const total = h('b', null);
    const btn = h('button', { class: 'btn gold', onclick: () => net.send({ t: 'buy', npc: npc.id, item: def.id, n: qty }) }, '구매');
    const sync = () => { total.replaceChildren(coin(def.buy * qty, me.gold < def.buy * qty ? 'bad' : '')); btn.disabled = me.gold < def.buy * qty || !!why; };
    const why = def.type !== 'costume' ? null : def.cls && def.cls !== me.classId ? `${CLASSES[def.cls].name}만 입을 수 있습니다.` : hasCostume(def.id) ? '이미 가지고 있는 옷입니다.' : null;
    sync();
    const inst = def.type === 'equip' ? { id: def.id, r: 0, e: 0 } : { id: def.id };
    const detail = sideBox('nbd',
      mirror(def, itemDetail(inst, { compare: def.type === 'equip' ? state.eq[def.slot] : null, me, noValue: true })),
      h('div', { class: 'buybar' },
        why ? h('p', { class: 'muted small' }, why) : null,
        stackable ? qtyStepper(qty, 1, max, (v) => { qty = v; sync(); }) : null,
        h('div', { class: 'buybar-row' }, h('span', { class: 'muted' }, '값'), total, btn)));
    return h('div', { class: 'two' }, left, detail);
  }

  // ---------------------------------------------------------- 판매
  const unitSell = (it) => Math.round(sellValue(it) * (fishBonus && ITEMS[it.id].type === 'fish' ? 1.2 : 1));
  function renderSell() {
    const inv = state.inv || [];
    const slots = [];
    for (let i = 0; i < inv.length; i++) if (inv[i] && ITEMS[inv[i].id] && ITEMS[inv[i].id].type !== 'trade') slots.push(i);
    if (!slots.length) return h('p', { class: 'pn-empty' }, '팔 물건이 없습니다.');
    if (!slots.includes(sel.sell)) { sel.sell = fishBonus ? (slots.find((i) => ITEMS[inv[i].id].type === 'fish') ?? slots[0]) : slots[0]; qty = inv[sel.sell].n || 1; }
    const grid = h('div', { class: 'bag-grid sellgrid' }, slots.map((i) =>
      itemTile(inv[i], { selected: i === sel.sell, onClick: () => { sel.sell = i; qty = inv[i].n || 1; ctx.refresh(); } })));
    const it = inv[sel.sell];
    const max = it.n || 1;
    qty = Math.max(1, Math.min(qty, max));
    const unit = unitSell(it);
    const total = h('b', null);
    const sync = () => total.replaceChildren(coin(unit * qty));
    sync();
    const slot = sel.sell;
    const bonus = fishBonus && ITEMS[it.id].type === 'fish';
    const detail = sideBox('nsd',
      itemDetail(it, { me: state.me, noValue: true, extra: bonus ? h('p', { class: 'id-good' }, '물고기는 값을 2할 더 쳐 줍니다.') : null }),
      h('div', { class: 'buybar' },
        max > 1 ? qtyStepper(qty, 1, max, (v) => { qty = v; sync(); }) : null,
        h('div', { class: 'buybar-row' }, h('span', { class: 'muted' }, `개당 ${fmt(unit)}`), total,
          h('button', { class: 'btn gold', onclick: () => net.send({ t: 'sell', npc: npc.id, slot, n: qty }) }, '판매'))));
    return h('div', { class: 'two' },
      h('div', { class: 'scroll sell-left', 'data-scroll': 'ns' }, grid,
        h('p', { class: 'muted small' }, fishBonus ? '낚은 물고기는 여기서 2할 더 비싸게 팔 수 있습니다.' : '무역품은 다른 마을 객주에게 "무역"으로 파세요.')),
      detail);
  }

  // ---------------------------------------------------------- 요리·제작
  function renderCraft(station) {
    const me = state.me;
    const list = RECIPES.filter((r) => r.station === station && !(ITEMS[r.out.id].cls && ITEMS[r.out.id].cls !== me.classId))
      .sort((a, b) => a.lv - b.lv);
    if (!sel.recipe || !list.some((r) => r.id === sel.recipe)) sel.recipe = (list.find((r) => maxCraft(r) > 0) || list[0]).id;
    const lifeLv = (r) => state.life?.[r.life]?.lv || 1;
    const left = h('div', { class: 'row-list scroll', 'data-scroll': 'nc' + station }, list.map((r) => {
      const def = ITEMS[r.out.id];
      const can = maxCraft(r);
      const low = lifeLv(r) < r.lv;
      return h('button', { class: 'row' + (r.id === sel.recipe ? ' sel' : '') + (low ? ' low' : ''), onclick: () => { sel.recipe = r.id; ctx.refresh(); } },
        itemTile({ id: r.out.id, r: r.out.r || 0, n: r.out.n }, { cls: 'mini' }),
        h('span', { class: 'row-txt' }, h('b', { style: def.type === 'equip' ? { color: RARITY[r.out.r || 0].color } : def.type === 'costume' ? { color: RARITY[def.r].color } : null }, def.name + (r.out.n > 1 ? ` ×${r.out.n}` : '')),
          h('small', { class: low ? 'bad' : '' }, `${LIFE_NAMES[r.life]} Lv.${r.lv}`)),
        !low && can > 0 ? h('span', { class: 'chip ok' }, def.type === 'costume' ? (hasCostume(def.id) ? '있음' : '가능') : `${can}회`) : null);
    }));

    const r = RECIPE_BY_ID[sel.recipe];
    const def = ITEMS[r.out.id];
    const cos = def.type === 'costume', have = cos && hasCostume(def.id);
    const can = have ? 0 : maxCraft(r);
    const low = lifeLv(r) < r.lv;
    const inst = def.type === 'equip' ? { id: def.id, r: r.out.r || 0, e: 0 } : { id: def.id, n: r.out.n };
    const make = (n) => net.send({ t: 'craft', npc: npc.id, recipe: r.id, n });
    const ings = h('div', { class: 'ings' }, h('h4', null, '재료'), r.in.map((ing) => {
      const have = haveOf(ing);
      const name = ing.id ? ITEMS[ing.id].name : TAG_NAMES[ing.tag] || ing.tag;
      const icon = itemIcon(ing.id || 'crucian');
      return h('div', { class: 'ing' + (have >= ing.n ? '' : ' lack') },
        h('span', { class: 'ing-ico', html: icon }), h('span', null, name), h('b', null, `${have} / ${ing.n}`));
    }));
    const detail = sideBox('ncd',
      mirror(def, itemDetail(inst, { compare: def.type === 'equip' ? state.eq[def.slot] : null, me, noValue: true, extra: ings, fresh: def.type === 'equip' && inst.r ? `만들면 무작위 옵션이 ${inst.r}개 붙습니다.` : null })),
      h('div', { class: 'buybar' },
        low ? h('p', { class: 'id-warn' }, `${LIFE_NAMES[r.life]} 레벨 ${r.lv}이 필요합니다. (지금 Lv.${lifeLv(r)})`) : have ? h('p', { class: 'muted small' }, '이미 가지고 있는 옷입니다.') : null,
        h('div', { class: 'buybar-row craft' },
          h('button', { class: 'btn gold', disabled: low || can < 1, onclick: () => make(1) }, cos ? '옷 짓기' : '만들기'),
          cos ? null : h('button', { class: 'btn', disabled: low || can < 5, onclick: () => make(5) }, '×5'),
          cos ? null : h('button', { class: 'btn', disabled: low || can < 2, onclick: () => make(can) }, `최대 ${can > 1 ? can : ''}`))));
    return h('div', { class: 'two' }, left, detail);
  }

  // ---------------------------------------------------------- 강화
  function renderEnh() {
    const me = state.me;
    const cands = [];
    for (const s of EQUIP_SLOTS) if (state.eq?.[s]) cands.push({ where: 'eq', slot: s, it: state.eq[s] });
    (state.inv || []).forEach((it, i) => { if (it && ITEMS[it.id]?.type === 'equip') cands.push({ where: 'inv', slot: i, it }); });
    if (!cands.length) return h('p', { class: 'pn-empty' }, '강화할 장비가 없습니다.');
    const key = (c) => c.where + ':' + c.slot;
    if (!sel.enh || !cands.some((c) => key(c) === sel.enh)) sel.enh = key(cands[0]);
    const left = h('div', { class: 'row-list scroll', 'data-scroll': 'ne' }, cands.map((c) =>
      h('button', { class: 'row' + (key(c) === sel.enh ? ' sel' : ''), onclick: () => { sel.enh = key(c); ctx.refresh(); } },
        itemTile(c.it, { cls: 'mini' }),
        h('span', { class: 'row-txt' }, h('b', { style: { color: itemColor(c.it) } }, itemLabel(c.it)),
          h('small', null, c.where === 'eq' ? `착용 중 · ${EQUIP_SLOT_NAMES[c.slot]}` : '가방')),
        (c.it.e || 0) >= MAX_ENHANCE ? h('span', { class: 'chip' }, '최고') : null)));

    const c = cands.find((x) => key(x) === sel.enh);
    const info = enhanceInfo(c.it);
    const e = c.it.e || 0;
    let body, footer = null;
    if (!info) {
      body = [h('p', { class: 'id-good' }, '더는 강화할 수 없을 만큼 단련된 장비입니다.')];
    } else {
      const now = equipStats(c.it), next = equipStats({ ...c.it, e: e + 1 });
      const haveStone = countItem(info.stone);
      const okStone = haveStone >= 1, okGold = me.gold >= info.gold;
      const diff = [['공격력', now.atk, next.atk], ['방어력', now.def, next.def], ['체력', now.hp, next.hp]].filter((x) => x[1] || x[2]);
      body = [
        h('div', { class: 'id-stats' }, diff.map(([label, a, b]) => h('div', null, h('span', null, label), h('b', null, `${a} → ${b}`), h('i', { class: 'up' }, '▲' + (b - a))))),
        h('div', { class: 'ings' },
          h('div', { class: 'ing' + (okStone ? '' : ' lack') }, h('span', { class: 'ing-ico', html: itemIcon(info.stone) }), h('span', null, ITEMS[info.stone].name), h('b', null, `${haveStone} / 1`)),
          h('div', { class: 'ing' + (okGold ? '' : ' lack') }, h('span', { class: 'ing-ico' }, coin('')), h('span', null, '엽전'), h('b', null, `${fmt(me.gold)} / ${fmt(info.gold)}`))),
        h('p', { class: 'muted small' }, c.it.f ? `실패 ${c.it.f}번의 기운이 쌓여 확률이 올랐습니다. 실패해도 장비는 상하지 않습니다.` : '실패해도 장비는 상하지 않고, 다음 확률이 조금 오릅니다.'),
      ];
      footer = h('div', { class: 'buybar' }, h('div', { class: 'buybar-row' },
        h('div', { class: 'enh-chance' }, h('span', null, '성공 확률'), h('b', null, pct(info.chance))),
        h('button', {
          class: 'btn primary', disabled: !okStone || !okGold || enhBusy,
          onclick: () => { enhBusy = true; net.send({ t: 'enhance', npc: npc.id, where: c.where, slot: c.slot }); ctx.refresh(); setTimeout(() => { if (enhBusy) { enhBusy = false; ctx.refresh(); } }, 2000); },
        }, enhBusy ? '두드리는 중…' : '강화')));
    }
    const detail = sideBox('ned', [
      h('div', { class: 'id-top' }, itemTile(c.it, { cls: 'big' }),
        h('div', { class: 'id-name' }, h('b', { style: { color: itemColor(c.it) } }, itemLabel(c.it)),
          h('small', null, `${RARITY[c.it.r || 0].name} · ${EQUIP_SLOT_NAMES[ITEMS[c.it.id].slot]}`)),
        info ? h('div', { class: 'enh-steps' }, h('em', null, '+' + e), h('i', null, '➜'), h('em', { class: 'next' }, '+' + (e + 1))) : null),
      body], footer,
      enhFlash ? h('div', { class: 'enh-flash ' + (enhFlash.ok ? 'ok' : 'fail') }, h('b', null, enhFlash.ok ? '성공!' : '실패…'),
        h('span', null, enhFlash.ok ? `+${josa(enhFlash.e, '이')} 되었습니다` : '다음에는 확률이 조금 오릅니다')) : null);
    return h('div', { class: 'two' }, left, detail);
  }

  // ---------------------------------------------------------- 무역
  function renderTrade() {
    const me = state.me;
    const mk = state.market && state.market.town === npc.town ? state.market : null;
    if (!mk) return h('p', { class: 'pn-empty' }, '시세를 알아보는 중…');
    const goods = mk.goods || [];
    const priceOf = (id) => goods.find((g) => g.id === id);
    const local = goods.filter((g) => g.buy != null);
    const mine = [];
    (state.inv || []).forEach((it, i) => { if (it && ITEMS[it.id]?.type === 'trade') mine.push({ slot: i, it }); });
    const keyB = (g) => 'b:' + g.id, keyS = (m) => 's:' + m.slot;
    const valid = (k) => local.some((g) => keyB(g) === k) || mine.some((m) => keyS(m) === k);
    if (!sel.trade || !valid(sel.trade)) { sel.trade = mine.length ? keyS(mine[0]) : local.length ? keyB(local[0]) : null; qty = mine.length ? mine[0].it.n || 1 : 1; }

    const left = h('div', { class: 'row-list scroll', 'data-scroll': 'nt' },
      h('h4', null, `내 무역품 팔기`),
      mine.length ? mine.map((m) => {
        const g = priceOf(m.it.id);
        const def = ITEMS[m.it.id];
        const profit = g ? g.sell - def.base : 0;
        return h('button', { class: 'row' + (keyS(m) === sel.trade ? ' sel' : ''), onclick: () => { sel.trade = keyS(m); qty = m.it.n || 1; ctx.refresh(); } },
          itemTile(m.it, { cls: 'mini' }),
          h('span', { class: 'row-txt' }, h('b', null, def.name),
            h('small', { class: profit > 0 ? 'good' : 'bad' }, def.origin === npc.town ? '원산지 (손해)' : `개당 이문 ${profit >= 0 ? '+' : ''}${fmt(profit)}`)),
          g ? coin(g.sell) : null);
      }) : h('p', { class: 'muted small' }, '가진 무역품이 없습니다.'),
      h('h4', null, `${TOWN_BY_ID[npc.town].name} 특산품 사기`),
      local.map((g) => {
        const def = ITEMS[g.id];
        return h('button', { class: 'row' + (keyB(g) === sel.trade ? ' sel' : '') + (g.stock < 1 ? ' low' : ''), onclick: () => { sel.trade = keyB(g); qty = 1; ctx.refresh(); } },
          itemTile({ id: g.id }, { cls: 'mini' }),
          h('span', { class: 'row-txt' }, h('b', null, def.name), h('small', null, `재고 ${g.stock}`)),
          coin(g.buy, me.gold < g.buy ? 'bad' : ''));
      }));

    let detail;
    if (!sel.trade) detail = h('div', { class: 'side' }, h('p', { class: 'muted' }, '거래할 물건을 고르세요.'));
    else if (sel.trade[0] === 's') {
      const m = mine.find((x) => keyS(x) === sel.trade);
      const g = priceOf(m.it.id);
      const def = ITEMS[m.it.id];
      const max = m.it.n || 1;
      qty = Math.max(1, Math.min(qty, max));
      const total = h('b', null), gain = h('small', null);
      const sync = () => {
        // 서버와 같은 셈: 하나 팔 때마다 값이 내려간다
        let sum = 0;
        if (g) for (let i = 0; i < qty; i++) sum += tradeSellPrice(g.id, npc.town, demandFactor((g.sold || 0) + (def.origin === npc.town ? 0 : i)), state.life?.trade?.lv || 1);
        total.replaceChildren(coin(sum));
        const p = sum - def.base * qty;
        gain.textContent = `산 값 대비 ${p >= 0 ? '+' : ''}${fmt(p)}`; gain.className = p >= 0 ? 'good' : 'bad';
      };
      sync();
      detail = sideBox('ntd', [
        itemDetail(m.it, { noValue: true, me }),
        h('div', { class: 'id-stats' },
          h('div', null, h('span', null, '원산지 값'), h('b', null, fmt(def.base))),
          h('div', null, h('span', null, '이곳 시세'), h('b', null, fmt(g?.sell || 0))))],
        h('div', { class: 'buybar' },
          max > 1 ? qtyStepper(qty, 1, max, (v) => { qty = v; sync(); }) : null,
          h('div', { class: 'buybar-row' }, gain, total,
            h('button', { class: 'btn gold', onclick: () => net.send({ t: 'tradeSell', npc: npc.id, slot: m.slot, n: qty }) }, '팔기'))));
    } else {
      const g = local.find((x) => keyB(x) === sel.trade);
      const def = ITEMS[g.id];
      const max = Math.max(1, Math.min(g.stock, Math.floor(me.gold / g.buy), def.stack || 20));
      qty = Math.max(1, Math.min(qty, max));
      const total = h('b', null);
      const btn = h('button', { class: 'btn gold', onclick: () => net.send({ t: 'tradeBuy', npc: npc.id, item: g.id, n: qty }) }, '사기');
      const sync = () => { total.replaceChildren(coin(g.buy * qty, me.gold < g.buy * qty ? 'bad' : '')); btn.disabled = g.stock < 1 || me.gold < g.buy * qty; };
      sync();
      detail = sideBox('ntd',
        itemDetail({ id: g.id }, { noValue: true, me }),
        h('div', { class: 'buybar' },
          qtyStepper(qty, 1, max, (v) => { qty = v; sync(); }),
          h('div', { class: 'buybar-row' }, h('span', { class: 'muted' }, `재고 ${g.stock}`), total, btn)));
    }
    left.appendChild(h('p', { class: 'trade-hint' }, '먼 마을일수록 비싸게 팔립니다. 한곳에 많이 팔면 시세가 내려갔다가 시간이 지나면 회복됩니다.'));
    return h('div', { class: 'two trade' }, left, detail);
  }

  return {
    title: npc.name, face: npcPic(npc.id, npc.look),
    head() { return [h('small', { class: 'npc-title' }, npc.title), tabs(tabList(), tab, setTab)]; },
    onEvent(name, msg) {
      if (name === 'craftOk') {
        const def = ITEMS[msg.item] || ITEMS[RECIPE_BY_ID[msg.recipe]?.out.id];
        ctx.notice(`${def ? def.name : '물건'} ${msg.n > 1 ? '×' + msg.n + ' ' : ''}완성!`, 'good');
      } else if (name === 'enh') {
        enhBusy = false;
        enhFlash = { ok: !!msg.ok, e: msg.e };
        clearTimeout(flashTimer);
        flashTimer = setTimeout(() => { enhFlash = null; ctx.refresh(); }, 1500);
      } else if (name === 'reroll') reroll?.onEvent(msg);
    },
    destroy() { clearTimeout(flashTimer); reroll?.destroy(); view?.destroy(); view = null; dropEd(); },
    render() {
      let content;
      if (tab === 'quest') content = renderQuest();
      else if (tab === 'buy') content = renderBuy();
      else if (tab === 'sell') content = renderSell();
      else if (tab === 'cook' || tab === 'forge' || tab === 'sew') content = renderCraft(tab);
      else if (tab === 'face') content = renderFace();
      else if (tab === 'enh') content = renderEnh();
      else if (tab === 'trade') content = renderTrade();
      else if (tab === 'reroll') content = reroll.render();
      else if (tab === 'salvage') content = salvage.render();
      else if (tab === 'trial') content = renderTrial(ctx);
      else content = h('p', { class: 'pn-empty' }, GREET[npc.look] || '…');
      return h('div', { class: 'npc' },
        h('div', { class: 'npc-say' }, GREET[npc.look] || '무슨 일인가?', h('span', { class: 'npc-gold' }, coin(state.me?.gold || 0))),
        content);
    },
  };
}
