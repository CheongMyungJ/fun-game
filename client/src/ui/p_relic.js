// 전설 보물 창: 여덟 보물의 조각이 얼마나 모였는지, 어디서 얻는지, 입은 모습, 만들기와 키우기. 그리고 처음 얻었을 때의 장면
import './relic.css';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { RELICS, RELIC, RELIC_IDS, LV_OF, relicId, relicName, makeCost, growCost, feedPick } from '@shared/relics.js';
import { ITEMS } from '@shared/items.js';
import { MONSTERS } from '@shared/monsters.js';
import { DUNGEONS } from '@shared/dungeons.js';
import { SPAWNS } from '@shared/world.js';
import { CLASSES } from '@shared/classes.js';
import { EQUIP_SLOTS } from '@shared/constants.js';
import { equipStats } from '@shared/formulas.js';
import { lookString, LOOK_SLOTS } from '@shared/looks.js';
import { strHash } from '../models/util.js';
import { dayKey } from '@shared/day.js';
import { josa } from '@shared/josa.js';
import { h, fmt } from './dom.js';
import { itemIcon, uiIcon } from './icons.js';
import { DressView } from './dressview.js';
import { monPic } from './portrait.js';

const kind = () => CLASSES[state.me.classId].weapon;
const SLOT_NAME = { weapon: '무기', head: '머리', body: '갑옷', feet: '신', acc: '노리개' };
// 내가 가진 그 보물(찬 것 먼저)
export function myRelic(k) {
  for (const s of EQUIP_SLOTS) if (state.eq[s] && ITEMS[state.eq[s].id]?.relic === k) return { it: state.eq[s], on: s };
  const i = state.inv.findIndex((it) => it && ITEMS[it.id]?.relic === k); return i < 0 ? null : { it: state.inv[i], i };
}
const count = (id) => state.inv.reduce((n, it) => n + (it?.id === id ? it.n : 0), 0);
// 지금 바로 만들 수 있는 보물이 있는가(메뉴의 점)
export const relicReady = () => !!state.rel && !!state.me && RELIC_IDS.some((k) => !state.rel.m[k] && state.me.lv >= LV_OF[RELICS[k].tier] && (state.rel.f[k] || 0) >= RELICS[k].need && !myRelic(k));
const lookWith = (k) => { const L = lookString(state.eq, state.dress, state.face).split('.'); while (L.length < LOOK_SLOTS.length) L.push(''); L[LOOK_SLOTS.indexOf(RELICS[k].slot)] = k; return L.join('.'); };
const dungeonOf = (m) => Object.values(DUNGEONS).find((d) => JSON.stringify([d.stages, d.tasks, d.ambush, d.boss]).includes(`"${m}"`)), inField = (m) => SPAWNS.some((s) => s.m === m);
let picked = null;

const need = (icon, name, have, want, ok = have >= want) => h('div', { class: 'rl-need' + (ok ? ' ok' : '') }, h('i', { html: icon }), h('span', null, name), h('b', null, have === null ? fmt(want) : [fmt(Math.min(have, 9999)), h('small', null, ` / ${fmt(want)}`)]));

export function relicPanel(ctx, arg) {
  if (RELICS[arg]) picked = arg;
  picked ||= RELIC_IDS.find((k) => !state.rel.m[k] && state.me.lv >= LV_OF[RELICS[k].tier] - 3) || RELIC_IDS[0];
  const view = new DressView(state.me.classId, strHash(state.me.name));
  let last = '', wait = 0;
  const show = () => { const s = lookWith(picked); if (s !== last) { last = s; view.show(s, RELICS[picked].slot === 'acc' ? 'body' : RELICS[picked].slot === 'feet' ? 'all' : RELICS[picked].slot); } };
  const ask = (a) => { if (wait > performance.now()) return; wait = performance.now() + 700; net.send({ t: 'rel', a, k: picked }); };
  const tile = (k) => {
    const R = RELICS[k], own = myRelic(k), f = state.rel.f[k] || 0, full = !own && f >= R.need, id = own ? own.it.id : relicId(k, kind());
    return h('button', { class: 'rl-tile' + (k === picked ? ' on' : '') + (own ? ' own' : '') + (full ? ' full' : ''), style: { '--c0': R.col[0], '--c1': R.col[1] }, onclick: () => { picked = k; ctx.refresh(); } },
      h('i', { class: 'rl-ico', html: itemIcon(id) }), h('div', null, h('b', null, relicName(k, kind())),
        own ? h('small', null, own.on ? '차고 있음' : '가방에 있음', ` · ${ITEMS[own.it.id].tier}단계`) : h('span', { class: 'rl-bar' }, h('u', { style: { width: Math.min(100, (f / R.need) * 100) + '%' } }), h('em', null, full ? '만들 수 있음' : `${f} / ${R.need}`))));
  };
  const cost = (c, bit) => h('div', { class: 'rl-cost' }, bit ? need(itemIcon('bit_' + bit), RELICS[bit].bit, state.rel.f[bit] || 0, c.bits) : null, c.iron ? need(itemIcon('dream_iron'), ITEMS.dream_iron.name, count('dream_iron'), c.iron) : null, c.star ? need(itemIcon('star_iron'), ITEMS.star_iron.name, count('star_iron'), c.star) : null, need(itemIcon('essence'), ITEMS.essence.name, count('essence'), c.essence), need(uiIcon('coin'), '엽전', null, c.gold, state.me.gold >= c.gold));
  const make = (k) => {
    const c = makeCost(k), R = RELICS[k], lv = LV_OF[R.tier], low = state.me.lv < lv, ok = !low && (state.rel.f[k] || 0) >= c.bits && count('essence') >= c.essence && state.me.gold >= c.gold;
    return h('div', { class: 'rl-do' }, cost(c, k), h('button', { class: 'btn primary', disabled: !ok, onclick: () => ask('make') }, low ? `레벨 ${lv}부터` : '보물 만들기'));
  };
  const grow = (k, own) => {
    const def = ITEMS[own.it.id], c = growCost(def.tier); if (!c) return h('p', { class: 'rl-top' }, '끝까지 자란 보물입니다.');
    const low = state.me.lv < c.lv, f = c.bits ? feedPick(state.rel, c) : null, a = equipStats(own.it), b = equipStats({ ...own.it, id: relicId(k, def.kind, c.t) });
    const ok = !low && (!f || (state.rel.f[f] || 0) >= c.bits) && (!c.iron || count('dream_iron') >= c.iron) && (!c.star || count('star_iron') >= c.star) && count('essence') >= c.essence && state.me.gold >= c.gold;
    const ups = [['공격력', 'atk'], ['방어력', 'def'], ['체력', 'hp']].filter(([, q]) => b[q] > 0).map(([n, q]) => h('span', null, n, ' ', fmt(a[q]), ' ', h('b', null, '→ ' + fmt(b[q]))));
    return h('div', { class: 'rl-do' }, h('p', { class: 'rl-up' }, h('b', null, `${c.t}단계로 키우기`), ups), cost(c, f),
      c.feed.length > 1 ? h('p', { class: 'muted small' }, `${c.feed.map((q) => RELICS[q].bit).join(', ')} 가운데 아무것이나 ${c.bits}개면 됩니다.`) : null,
      h('button', { class: 'btn primary', disabled: !ok, onclick: () => ask('grow') }, low ? `레벨 ${c.lv}부터` : '키우기'));
  };
  return {
    title: '전설 보물',
    head: () => h('span', { class: 'rl-count' }, `${RELIC_IDS.filter((k) => state.rel.m[k]).length} / ${RELIC_IDS.length}`),
    render() {
      const k = picked, R = RELICS[k], own = myRelic(k), boss = MONSTERS[R.m], day = state.rel.d[k] !== dayKey(serverNow()), field = inField(R.m), D = field ? R.also && dungeonOf(R.also) : dungeonOf(R.m), f = state.rel.f[k] || 0;
      show();
      return h('div', { class: 'rl', style: { '--c0': R.col[0], '--c1': R.col[1] } },
        h('div', { class: 'rl-list scroll', 'data-scroll': 'rl' }, RELIC_IDS.map(tile)),
        h('div', { class: 'rl-view' }, view.el, h('span', { class: 'rl-slot' }, SLOT_NAME[R.slot]),
          h('button', { class: 'rl-boss', onclick: () => { if (field) { ctx.close(); ctx.game.nav.toGuide({ obj: { type: 'kill', target: R.m } }); } else ctx.open('dungeon', D.id); } }, monPic(R.m), h('div', null, h('small', null, field ? `레벨 ${boss.lv}` : D.name), h('b', null, boss.name)), h('em', null, field ? '길 안내' : '던전'))),
        h('div', { class: 'rl-info' },
          h('div', { class: 'rl-main scroll', 'data-scroll': 'ri' },
            h('h3', null, relicName(k, kind())), h('div', { class: 'rl-pow' }, h('b', null, R.pow), h('p', null, R.desc)), h('p', { class: 'rl-tale' }, R.tale),
            h('p', { class: 'rl-how' }, own ? `조각 ${fmt(f)}개. 다른 보물을 만들고 키우는 데도 조각이 듭니다.` : h('span', null, `${josa(boss.name, '을')} 쓰러뜨릴 때마다 ${R.bit} ${R.n}개`, day ? h('b', null, ` 오늘 첫 번은 ${RELIC.day}개 더`) : null, D && field ? `. 던전 ‘${D.name}’에서도 얻습니다` : '', '. 드물게 보물이 통째로 떨어집니다.'))),
          own ? grow(k, own) : make(k)));
    },
    destroy() { view.destroy(); },
  };
}

// ---------------------------------------------------------------- 처음 얻었을 때: 어둠 속에서 보물이 떠오른다
export function relicNewPanel(ctx, arg) {
  const { k, it, grew } = arg || {}, R = RELICS[k]; if (!R || !it) return null;
  const own = () => myRelic(k), def = ITEMS[it.id];
  return {
    title: '', bare: true,
    render: () => h('div', { class: 'rn' + (grew ? ' grew' : ''), style: { '--c0': R.col[0], '--c1': R.col[1] }, onclick: (e) => { if (e.target.classList.contains('rn')) ctx.close(); } },
      h('div', { class: 'rn-ray' }), h('div', { class: 'rn-ray b' }),
      h('div', { class: 'rn-ico', html: itemIcon(it.id) }),
      h('div', { class: 'rn-txt' }, h('small', null, grew ? `${def.tier}단계로 자랐습니다` : '전설 보물을 얻었습니다'), h('h2', null, relicName(k, kind())),
        grew ? h('div', { class: 'rn-st' }, [['공격력', 'atk'], ['방어력', 'def'], ['체력', 'hp']].filter(([, q]) => equipStats(it)[q] > 0).map(([n, q]) => h('span', null, n, h('b', null, ' ' + fmt(equipStats(it)[q]))))) : [h('p', { class: 'rn-pow' }, h('b', null, R.pow), R.desc), h('p', { class: 'rn-tale' }, R.tale)],
        h('div', { class: 'rn-acts' }, !grew && own()?.i !== undefined && state.me.lv >= def.lv ? h('button', { class: 'btn primary', onclick: () => { const o = own(); if (o?.i !== undefined) net.send({ t: 'equip', slot: o.i }); ctx.close(); } }, '바로 차기') : null, h('button', { class: 'btn', onclick: () => ctx.close() }, '닫기')))),
  };
}
