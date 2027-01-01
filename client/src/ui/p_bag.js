// 가방(인벤토리)·캐릭터(장비/능력치) 패널
import { myPower, swapPower, swapRow } from '../power.js';
import { josa } from '@shared/josa.js';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { ITEMS } from '@shared/items.js';
import { CLASSES } from '@shared/classes.js';
import { BAG, bagSize, EQUIP_SLOTS, EQUIP_SLOT_NAMES, MAX_LEVEL } from '@shared/constants.js';
import { xpToNext, equipStats } from '@shared/formulas.js';
import { vigorLine } from './vigor.js';
import { OPTIONS } from '@shared/gear.js';
import { titleOf } from '@shared/deeds.js';
import { INSIGHT, insightCost } from '@shared/insight.js';
import { dressable, lookString } from '@shared/looks.js';
import { h, fmt, pct, fmtTime, itemTile, itemDetail, itemColor, itemLabel, coin, bar, confirmDialog, equipBlock, detailBox, tabs, fmtBig } from './dom.js';
import { dressTab, newDressView } from './p_dress.js';
import { openPanel } from './panels.js';
import { PICKS } from '../pick.js';

const bagUps = () => Math.round((state.inv.length - bagSize(0)) / BAG.step);      // 지금까지 늘린 횟수

export function inventoryPanel(ctx) {
  let sel = -1;
  const grow = async () => {
    const up = bagUps(), cost = BAG.costs[up];
    if (state.me.gold < cost) return ctx.notice(`${BAG.step}칸을 늘리는 데 ${fmt(cost)}냥이 듭니다. ${fmt(cost - state.me.gold)}냥 모자랍니다.`, 'warn');
    const ok = await confirmDialog({ title: '가방 늘리기', text: `${fmt(cost)}냥을 내고 가방을 ${state.inv.length}칸에서 ${bagSize(up + 1)}칸으로 늘립니다. 한 번 늘린 칸은 계속 남습니다.`, ok: '늘리기' });
    if (ok) net.send({ t: 'bagUp', n: up });
  };
  return {
    title: '가방', tickMs: 500,
    tick() { if ((state.cds?.potion || 0) > serverNow() - 600) ctx.refresh(); },
    head() {
      const used = state.inv.filter(Boolean).length, left = state.inv.length - used;
      return [h('span', { class: 'pn-count' + (left <= BAG.low ? ' bad' : '') }, `${used} / ${state.inv.length}칸`),
        h('button', { class: 'btn small', onclick: () => { sel = -1; net.send({ t: 'bagSort' }); } }, '정리'),
        h('button', { class: 'btn small' + (state.tidy?.r >= 0 ? ' on' : ''), onclick: () => ctx.open('tidy') }, state.tidy?.r >= 0 ? '자동 정리 켬' : '자동 정리'),
        ...(BAG.costs[bagUps()] === undefined ? [] : [h('button', { class: 'btn small', onclick: grow }, '늘리기')]), coin(state.me?.gold || 0, 'big')];
    },
    render() {
      const inv = state.inv || [];
      const me = state.me;
      if (sel >= 0 && !inv[sel]) sel = -1;
      const grid = h('div', { class: 'bag-grid' });
      for (let i = 0; i < inv.length; i++) {
        const it = inv[i];
        grid.appendChild(itemTile(it, { selected: i === sel, up: it && !equipBlock(it, me) && swapPower(it)?.d > 0, onClick: it ? () => { sel = i; ctx.refresh(); } : null }));
      }
      const cost = BAG.costs[bagUps()];
      if (cost !== undefined) grid.appendChild(h('button', { class: 'bag-more', onclick: grow }, h('b', null, `가방 ${BAG.step}칸 늘리기`), coin(cost, me.gold < cost ? 'bad' : '')));

      const it = sel >= 0 ? inv[sel] : null;
      const acts = [];
      let extra = null;
      if (it) {
        const def = ITEMS[it.id];
        const slot = sel;
        if (def.type === 'equip' || def.type === 'costume') {
          const why = equipBlock(it, me);
          if (why) extra = h('p', { class: 'id-warn' }, why);
          acts.push(h('button', { class: 'btn gold', disabled: !!why, onclick: () => net.send({ t: 'equip', slot }) }, def.type === 'costume' ? '입기' : '착용'));
          if (def.type === 'costume' && dressable(it.id, me.classId)) acts.push(h('button', { class: 'btn', onclick: () => ctx.open('character', { tab: 'dress', slot: def.slot, id: it.id }) }, '입어 보기'));
        } else if (def.type === 'consum' && def.use && !def.noUse) {
          const low = (def.lv || 1) > me.lv;
          if (low) extra = h('p', { class: 'id-warn' }, `레벨 ${def.lv}부터 쓸 수 있습니다.`);
          const wait = it.id.startsWith('pot_') ? Math.ceil(((state.cds?.potion || 0) - serverNow()) / 1000) : 0;
          acts.push(h('button', { class: 'btn gold', disabled: low || wait > 0, onclick: () => net.send({ t: 'use', slot }) }, wait > 0 ? `사용 (${wait}초)` : '사용'));
        }
        if (PICKS[it.id]) acts.push(h('button', { class: 'btn', onclick: () => openPanel('life', 'pick:' + it.id) }, '캐러 가기'));
        acts.push(h('button', {
          class: 'btn', onclick: async () => {
            const n = await confirmDialog({
              title: '버리기', text: `${josa(itemLabel(it), '을')} 버리면 되찾을 수 없습니다.`, ok: '버리기', danger: true,
              qty: { max: it.n || 1, value: it.n || 1, label: '버릴 수량' },
            });
            if (n) net.send({ t: 'drop', slot, n: n === true ? 1 : n });
          },
        }, '버리기'));
      }
      const compare = it && ITEMS[it.id].type === 'equip' ? state.eq[ITEMS[it.id].slot] : null;
      return h('div', { class: 'bag' },
        h('div', { class: 'bag-left scroll', 'data-scroll': 'bag' }, grid),
        h('div', { class: 'bag-right' },
          detailBox('bagd', itemDetail(it, { compare, swap: swapRow(it), me, extra, emptyText: '물건을 누르면 자세한 내용이 나오고, 쓰거나 입거나 버릴 수 있습니다.' }), acts)));
    },
  };
}

const BUFF_FX = [['atk', '공격력'], ['def', '방어력'], ['mhp', '최대 체력'], ['crit', '치명타']];
export function buffText(b) {
  const out = [];
  for (const [k, label] of BUFF_FX) if (b[k]) out.push(`${label} +${pct(b[k])}`);
  if (b.regen) out.push(`초당 체력 +${b.regen}`);
  return out.join(' · ');
}

// arg: { tab: 'dress', slot, id } 옷장을 바로 열어 그 옷을 입어 본다
export function characterPanel(ctx, arg) {
  let sel = null;   // 선택한 장비 슬롯
  let tab = arg?.tab || 'stat', dress = null, view = null;
  const leave = () => { dress?.destroy(); view?.destroy(); dress = view = null; };
  return {
    title: '캐릭터', tickMs: 1000,
    tick() { if (tab === 'stat' && (state.buffs || []).length) ctx.refresh(); },
    head() { return tabs([['stat', '장비·능력치'], ['dress', '옷장']], tab, (k) => { if (k !== tab) { tab = k; leave(); ctx.refresh(); } }); },
    destroy: leave,
    render() {
      if (tab === 'dress') { dress ||= dressTab(ctx, arg); return dress.render(); }
      const me = state.me;
      const cls = CLASSES[me.classId];
      const eq = state.eq || {};
      if (sel && !eq[sel]) sel = null;

      const need = xpToNext(me.lv);
      const maxed = me.lv >= MAX_LEVEL;
      const idCard = h('div', { class: 'ch-id' },
        h('div', { class: 'ch-idtext' },
          h('b', null, titleOf(state.deeds.title) ? h('small', { class: 'ttl' }, `「${titleOf(state.deeds.title).name}」 `) : null, me.name),
          h('small', null, `${cls.name} · ${cls.role}`),
          h('div', { class: 'ch-lv' }, h('em', null, 'Lv.' + me.lv),
            bar(maxed ? (state.ins.n >= INSIGHT.max ? 1 : state.ins.x / insightCost(state.ins.n)) : me.xp / need, 'xp', maxed ? `깨달음 ${state.ins.n}점` : `${fmtBig(me.xp)} / ${fmtBig(need)}`)),
          vigorLine(), h('div', { class: 'pow-card' }, h('span', null, '전투력'), h('b', null, fmt(myPower())))));

      const slots = h('div', { class: 'ch-slots' }, EQUIP_SLOTS.map((s) => {
        const it = eq[s];
        const st = it ? equipStats(it) : null;
        const sum = st ? [st.atk && `공 +${st.atk}`, st.def && `방 +${st.def}`, st.hp && `체 +${st.hp}`, st.crit && `치 +${pct(st.crit)}`].filter(Boolean).join(' ') : '';
        return h('button', { class: 'ch-slot' + (sel === s ? ' sel' : '') + (it ? '' : ' none'), onclick: () => { sel = sel === s ? null : s; ctx.refresh(); } },
          itemTile(it, { mark: 's_' + s }),
          h('span', { class: 'ch-slot-txt' },
            h('small', null, EQUIP_SLOT_NAMES[s], sum ? h('i', null, sum) : null),
            it ? h('b', { style: { color: itemColor(it) } }, itemLabel(it)) : h('b', { class: 'muted' }, '비어 있음')));
      }));

      const stat = (label, value, cls2) => h('div', { class: 'ch-stat ' + (cls2 || '') }, h('span', null, label), h('b', null, value));
      const stats = h('div', { class: 'ch-stats' },
        stat('체력', `${fmt(me.hp)} / ${fmt(me.mhp)}`, 'hp'),
        stat('내공', `${fmt(me.mp)} / ${fmt(me.mmp)}`, 'mp'),
        stat('공격력', fmt(me.atk)),
        stat('방어력', fmt(me.def)),
        stat('치명타', pct(me.crit || 0)),
        stat('엽전', fmt(me.gold || 0)));
      // 옵션·수련·칭호·가호가 더해 준 것(공격력처럼 위에 이미 셈에 든 것은 뺀다)
      const more = Object.entries(me.mods || {}).filter(([k, v]) => v > 0.0005 && !['atk', 'def', 'mhp', 'crit'].includes(k));
      const extras = more.length ? h('div', { class: 'ch-more' }, h('h4', null, '더해진 힘'), more.map(([k, v]) => h('div', null, h('span', null, k === 'regen' ? '초당 체력' : k === 'xp' ? '경험치 획득' : OPTIONS[k]?.name || k), h('b', null, k === 'regen' ? `+${v}` : '+' + pct(v))))) : null;

      const now = serverNow();
      const buffs = (state.buffs || []).filter((b) => b.until > now);
      const buffBox = h('div', { class: 'ch-buffs' },
        h('h4', null, '걸려 있는 효과'),
        buffs.length ? buffs.map((b) => h('div', { class: 'ch-buff' },
          h('b', null, b.name), h('span', null, buffText(b)), h('em', null, fmtTime((b.until - now) / 1000))))
          : h('p', { class: 'muted' }, '음식을 먹거나 무공을 쓰면 효과가 여기에 표시됩니다.'));

      const it = sel ? eq[sel] : null;
      const eslot = sel;
      // 빈 칸을 누르면 가방에서 그 칸에 찰 수 있는 것을 보여 준다
      const fits = () => (state.inv || []).map((x, i) => [x, i]).filter(([x]) => x && ITEMS[x.id].type === 'equip' && ITEMS[x.id].slot === sel && !equipBlock(x, me));
      const empty = () => { const list = fits(); return h('div', { class: 'scroll', 'data-scroll': 'che' }, h('h4', null, `${EQUIP_SLOT_NAMES[sel]} 칸이 비어 있습니다`),
        list.length ? h('div', { class: 'ch-fits' }, list.map(([x, i]) => h('button', { class: 'row', onclick: () => net.send({ t: 'equip', slot: i }) }, itemTile(x, { cls: 'mini' }), h('b', { style: { color: itemColor(x) } }, itemLabel(x)), h('i', { class: 'muted small' }, `전투력 ▲${fmt(Math.max(0, swapPower(x)?.d || 0))}`), h('em', null, '착용'))))
          : h('p', { class: 'muted' }, '가방에 이 칸에 찰 물건이 없습니다. 몬스터를 잡거나 대장간에서 만들 수 있습니다.')); };
      const right = sel && !it ? empty() : it
        ? detailBox('chd', itemDetail(it, { me }), [h('button', { class: 'btn', onclick: () => net.send({ t: 'unequip', eslot }) }, '해제')])
        : h('div', { class: 'scroll', 'data-scroll': 'chb' }, h('h4', null, '능력치'), stats, extras, buffBox);
      view ||= newDressView();
      view.show(lookString(eq, state.dress, state.face));

      return h('div', { class: 'chr' },
        h('div', { class: 'chr-left scroll', 'data-scroll': 'chl' }, idCard, slots),
        h('div', { class: 'chr-mid' }, view.el),
        h('div', { class: 'chr-right' }, right));
    },
  };
}

