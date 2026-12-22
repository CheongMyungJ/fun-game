// 던전: 고르는 창(메뉴), 나가기 확인, 끝난 뒤의 결과 창
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { DUNGEON, DUNGEONS, DUNGEON_IDS, dungeonChest } from '@shared/dungeons.js';
import { MONSTERS } from '@shared/monsters.js';
import { ITEMS } from '@shared/items.js';
import { dayKey } from '@shared/daily.js';
import { h, fmt, coin, itemTile, itemColor, itemLabel } from './dom.js';
import { itemIcon } from './icons.js';
import { mark } from './marks.js';
import { MATES, mateSeats } from '@shared/mates.js';
import { matePic } from './p_mates.js';

const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const doneToday = (id) => state.dun.day === dayKey(serverNow()) && !!state.dun.got[id];
export const dungeonReady = () => DUNGEON_IDS.some((id) => state.me && state.me.lv >= DUNGEONS[id].minLv && !doneToday(id) && !state.dun.n[id]);

// 나를 따라 들어올 동료들(빈자리를 채운다). 누르면 동료 창
const crew = (ctx, n) => {
  const { own, on } = state.mates, ids = on.slice(0, mateSeats(n)[0] || 0);
  if (!Object.keys(own).length) return null;
  return h('button', { class: 'dn-crew', onclick: () => ctx.open('mates', ids[0]) }, ids.map((id) => h('i', { class: 'mt-pic' }, matePic(id))), h('span', null, ids.length ? `${ids.map((id) => MATES[id].name).join(', ')} 함께 감` : '함께 갈 동료 없음'));
};
let pick = null, hard = false;
export function dungeonPanel(ctx, arg) {
  const me = state.me;
  if (typeof arg === 'string' && DUNGEONS[arg]) pick = arg;
  if (!pick) pick = [...DUNGEON_IDS].reverse().find((id) => me.lv >= DUNGEONS[id].minLv) || DUNGEON_IDS[0];
  return {
    title: '던전',
    render: () => {
      const d = DUNGEONS[pick], canHard = me.lv >= DUNGEON.hard.minLv && !!state.dun.n[pick], H = hard && canHard, key = pick + (H ? '+' : '');
      const party = state.party, lead = !party || party.m.find((x) => x.id === me.id)?.cid === party.lead;
      const low = me.lv < (H ? DUNGEON.hard.minLv : d.minLv), lv = H ? DUNGEON.hard.lv : d.lv, c = dungeonChest(lv, H, !doneToday(pick));
      const go = (solo) => { net.send({ t: 'dunGo', d: pick, hard: H, solo }); if (solo || !party) ctx.close(); };
      const boss = MONSTERS[d.stages.at(-1).m], best = state.dun.best[key], n = state.dun.n[key] || 0;
      return h('div', { class: 'two dunp' },
        h('div', { class: 'dn-list scroll', 'data-scroll': 'dn' }, DUNGEON_IDS.map((id) => {
          const x = DUNGEONS[id], shut = me.lv < x.minLv;
          return h('button', { class: 'dn-item' + (id === pick ? ' on' : '') + (shut ? ' shut' : ''), style: { '--dc': x.color }, onclick: () => { pick = id; ctx.refresh(); } },
            h('i', { html: mark('d_' + id) }), h('div', null, h('b', null, x.name), h('small', null, shut ? `레벨 ${x.minLv}부터` : `권장 레벨 ${x.lv}`)), doneToday(id) ? h('em', null, '오늘 완료') : null);
        }), h('p', { class: 'muted small' }, '어디에서든 바로 들어가고, 끝나면 있던 자리로 돌아옵니다.')),
        h('div', { class: 'dn-main', style: { '--dc': d.color } }, h('div', { class: 'dn-body scroll', 'data-scroll': 'dm' },
          h('div', { class: 'dn-head' }, h('i', { html: mark('d_' + pick) }), h('div', null, h('b', null, d.name), h('small', null, `요괴 레벨 ${lv} · 1~${DUNGEON.max}명 · 10분 안팎`)),
            h('div', { class: 'seg' }, h('button', { class: H ? '' : 'on', onclick: () => { hard = false; ctx.refresh(); } }, '보통'), h('button', { class: H ? 'on' : '', disabled: !canHard, onclick: () => { hard = true; ctx.refresh(); } }, '어려움'))),
          h('p', { class: 'id-desc' }, d.desc),
          h('p', { class: 'dn-tip' }, h('b', null, '이곳의 고비'), d.tip),
          h('div', { class: 'dn-facts' },
            h('div', null, h('small', null, '우두머리'), h('b', null, boss.name)), h('div', null, h('small', null, '깬 횟수'), h('b', null, n ? `${n}번` : '—')), h('div', null, h('small', null, '가장 빠른 기록'), h('b', null, best ? mmss(best) : '—'))),
          h('div', { class: 'dn-rw' }, h('small', null, doneToday(pick) ? '보물 궤 (오늘의 첫 보상은 받았습니다)' : '보물 궤 · 오늘 처음 깨면 경험치가 많고 장비가 한 등급 좋습니다'),
            h('div', { class: 'dl-rw' }, coin(c.gold), h('span', { class: 'dl-it' }, h('i', { html: itemIcon('essence') }), `${ITEMS.essence.name} ×${c.essence}`), h('span', { class: 'dl-it' }, h('i', { html: itemIcon('stone_w') }), `강화석 ×${c.stones}`), h('span', { class: 'chip' }, `장비 ${c.gear}개`))),
          low ? h('p', { class: 'id-warn' }, `레벨 ${H ? DUNGEON.hard.minLv : d.minLv}부터 들어갈 수 있습니다.`)
            : !canHard && me.lv >= DUNGEON.hard.minLv ? h('p', { class: 'muted small' }, '보통을 한 번 깨면 어려움이 열립니다.')
              : me.lv < DUNGEON.hard.minLv && state.dun.n[pick] ? h('p', { class: 'muted small' }, `어려움은 레벨 ${DUNGEON.hard.minLv}부터 들어갈 수 있습니다.`)
                : party && !lead ? h('p', { class: 'muted small' }, '파티와 함께 가려면 파티장이 시작해야 합니다.') : null),
          h('div', { class: 'tr-go' }, crew(ctx, party ? party.m.length : 1),
            party ? h('button', { class: 'btn', disabled: low, onclick: () => go(true) }, '혼자 들어가기') : null,
            h('button', { class: 'btn primary', disabled: low || (party && !lead), onclick: () => go(false) }, party ? '파티와 들어가기' : '들어가기'))));
    },
  };
}

export function dungeonEndPanel(ctx, m) {
  if (!m) return null;
  const s = m.sum || {}, items = Object.entries(s.items || {}), d = DUNGEONS[m.d];
  return {
    title: m.ok ? '던전을 깼습니다' : '던전에서 나왔습니다', small: true,
    render: () => h('div', { class: 'tr-end scroll', 'data-scroll': 'de' },
      h('div', { class: 'te-top' }, h('small', null, d.name + (m.hard ? ' · 어려움' : '')), h('b', null, m.ok ? mmss(m.sec) : `${m.room}번째 방`), m.rec ? h('em', null, '새 기록') : m.first ? h('em', null, '오늘 첫 완료') : null),
      s.xp || s.gold ? h('div', { class: 'te-got' },
        h('div', { class: 'dl-rw' }, h('span', { class: 'chip xp' }, `경험치 ${fmt(s.xp)}`), coin(s.gold || 0), items.map(([id, n]) => h('span', { class: 'dl-it' }, h('i', { html: itemIcon(id) }), `${ITEMS[id]?.name || ''} ×${n}`))),
        (s.gear || []).map((it) => h('div', { class: 'te-gear' }, itemTile(it, { cls: 'mini' }), h('b', { style: { color: itemColor(it) } }, itemLabel(it)))))
        : null,
      m.ok ? null : h('p', { class: 'muted small' }, d.tip + '. 다시 도전해 보세요.'),
      h('button', { class: 'btn gold', onclick: ctx.close }, '확인')),
  };
}
