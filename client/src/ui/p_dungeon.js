// 던전: 고르는 창(메뉴), 나가기 확인, 끝난 뒤의 결과 창
import { fitOf, myPower } from '../power.js';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { DUNGEON, DUNGEONS, DUNGEON_IDS, MODES, dungeonChest, lvAt, minAt, modeOpen, recKey } from '@shared/dungeons.js';
import { MARE, MOVES, MOVES_OF } from '@shared/mare.js';
import { CURSES, weekCurse } from '@shared/curses.js';
import { weekKey } from '@shared/trial.js';
import { MONSTERS } from '@shared/monsters.js';
import { ITEMS } from '@shared/items.js';
import { josa } from '@shared/josa.js';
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
let pick = null, hard = 0;
export function dungeonPanel(ctx, arg) {
  const me = state.me;
  if (typeof arg === 'string' && DUNGEONS[arg]) pick = arg;
  if (!pick) pick = [...DUNGEON_IDS].reverse().find((id) => me.lv >= DUNGEONS[id].minLv) || DUNGEON_IDS[0];
  return {
    title: '던전',
    render: () => {
      const d = DUNGEONS[pick], can = (h) => me.lv >= minAt(d, h) && modeOpen(state.dun.n, pick, h); let H = hard; while (H && !can(H)) H--; const key = recKey(pick, H), next = H < 2 && !can(H + 1) ? H + 1 : 0;
      const party = state.party, lead = !party || party.m.find((x) => x.id === me.id)?.cid === party.lead;
      const low = me.lv < minAt(d, H), lv = lvAt(d, H), c = dungeonChest(lv, H, !doneToday(pick));
      const go = (solo) => { net.send({ t: 'dunGo', d: pick, hard: H, solo }); if (solo || !party) ctx.close(); };
      const boss = MONSTERS[d.boss.m], R = fitOf(lv, H === 2), best = state.dun.best[key], n = state.dun.n[key] || 0;
      return h('div', { class: 'two dunp' },
        h('div', { class: 'dn-list scroll', 'data-scroll': 'dn' }, DUNGEON_IDS.map((id) => {
          const x = DUNGEONS[id], shut = me.lv < x.minLv;
          return h('button', { class: 'dn-item' + (id === pick ? ' on' : '') + (shut ? ' shut' : ''), style: { '--dc': x.color }, onclick: () => { pick = id; ctx.refresh(); } },
            h('i', { html: mark('d_' + id) }), h('div', null, h('b', null, x.name), h('small', null, shut ? `레벨 ${x.minLv}부터` : `권장 레벨 ${x.lv}`)), doneToday(id) ? h('em', null, '오늘 완료') : null);
        }), h('p', { class: 'muted small' }, '어디에서든 바로 들어가고, 끝나면 있던 자리로 돌아옵니다.')),
        h('div', { class: 'dn-main', style: { '--dc': d.color } }, h('div', { class: 'dn-body scroll', 'data-scroll': 'dm' },
          h('div', { class: 'dn-head' }, h('i', { html: mark('d_' + pick) }), h('div', null, h('b', null, d.name), h('small', null, `${d.shape} · 요괴 레벨 ${lv} · 1~${DUNGEON.max}명`)),
            h('div', { class: 'seg dn-seg' }, MODES.map((n, i) => h('button', { class: (H === i ? 'on' : '') + (i === 2 ? ' mare' : ''), disabled: i > 0 && !can(i), onclick: () => { hard = i; ctx.refresh(); } }, n)))),
          h('p', { class: 'id-desc' }, d.desc),
          H === 2 ? mareBox(d, boss) : h('p', { class: 'dn-tip' }, h('b', null, '이곳의 고비'), d.tip),
          h('div', { class: 'dn-facts' },
            h('div', null, h('small', null, '권장 전투력'), h('b', { class: 'pow-' + R.fit }, fmt(R.rec))), h('div', null, h('small', null, '내 전투력'), h('b', null, fmt(myPower()))), h('div', null, h('small', null, '우두머리'), h('b', null, boss.name)), h('div', null, h('small', null, '깬 횟수'), h('b', null, n ? `${n}번` : '—')), h('div', null, h('small', null, '빠른 기록'), h('b', null, best ? mmss(best) : '—'))),
          h('div', { class: 'dn-rw' }, h('small', null, doneToday(pick) ? '보물 궤 (오늘의 첫 보상은 받았습니다)' : '보물 궤 · 오늘 처음 깨면 경험치가 많고 장비가 한 등급 좋습니다'),
            h('div', { class: 'dl-rw' }, coin(c.gold), h('span', { class: 'dl-it' }, h('i', { html: itemIcon('essence') }), `${ITEMS.essence.name} ×${c.essence}`), h('span', { class: 'dl-it' }, h('i', { html: itemIcon('stone_w') }), `강화석 ×${c.stones}`), c.iron ? h('span', { class: 'dl-it' }, h('i', { html: itemIcon('star_iron') }), `${ITEMS.star_iron.name} ×${c.iron}`) : null, h('span', { class: 'chip' }, `장비 ${c.gear}개`))),
          low ? h('p', { class: 'id-warn' }, `레벨 ${minAt(d, H)}부터 들어갈 수 있습니다.`)
            : party && !lead ? h('p', { class: 'muted small' }, '파티와 함께 가려면 파티장이 시작해야 합니다.')
              : next ? h('p', { class: 'muted small' }, modeOpen(state.dun.n, pick, next) ? `${josa(MODES[next], '은')} 레벨 ${minAt(d, next)}부터 들어갈 수 있습니다.` : `${josa(MODES[next - 1], '을')} 한 번 깨면 ${josa(MODES[next], '이')} 열립니다.`) : null),
          h('div', { class: 'tr-go' }, crew(ctx, party ? party.m.length : 1),
            party ? h('button', { class: 'btn', disabled: low, onclick: () => go(true) }, '혼자 들어가기') : null,
            h('button', { class: 'btn primary', disabled: low || (party && !lead), onclick: () => go(false) }, party ? '파티와 들어가기' : '들어가기'))));
    },
  };
}

// 악몽: 이번 주의 저주와 우두머리의 새 공격
function mareBox(d, boss) {
  const cu = CURSES[weekCurse(weekKey(serverNow()), DUNGEON_IDS.indexOf(d.id))];
  return h('div', { class: 'dn-mare' },
    h('p', null, h('b', null, '이번 주의 저주'), h('span', null, h('em', null, cu.name), ` ${cu.desc(1)}`)),
    h('p', null, h('b', null, '새로 쓰는 공격'), h('span', null, MOVES_OF[boss.id].map((k, i) => [i ? ', ' : '', h('em', null, MOVES[k].name)]))),
    h('p', { class: 'muted small' }, `함께 쓰는 넋이 ${MARE.lives}개뿐입니다. 요괴도 우두머리도 훨씬 단단하고 아픕니다.`));
}

export function dungeonEndPanel(ctx, m) {
  if (!m) return null;
  const s = m.sum || {}, items = Object.entries(s.items || {}), d = DUNGEONS[m.d];
  return {
    title: m.ok ? '던전을 깼습니다' : '던전에서 나왔습니다', small: true,
    render: () => h('div', { class: 'tr-end scroll', 'data-scroll': 'de' },
      h('div', { class: 'te-top' }, h('small', null, d.name + (m.hard ? ` · ${MODES[m.hard]}` : '')), h('b', null, m.ok ? mmss(m.sec) : `${m.room}번째 방`), m.rec ? h('em', null, '새 기록') : m.first ? h('em', null, '오늘 첫 완료') : null),
      s.xp || s.gold ? h('div', { class: 'te-got' },
        h('div', { class: 'dl-rw' }, h('span', { class: 'chip xp' }, `경험치 ${fmt(s.xp)}`), coin(s.gold || 0), items.map(([id, n]) => h('span', { class: 'dl-it' }, h('i', { html: itemIcon(id) }), `${ITEMS[id]?.name || ''} ×${n}`))),
        (s.gear || []).map((it) => h('div', { class: 'te-gear' }, itemTile(it, { cls: 'mini' }), h('b', { style: { color: itemColor(it) } }, itemLabel(it)))))
        : null,
      m.ok ? null : h('p', { class: 'muted small' }, d.tip + '. 다시 도전해 보세요.'),
      h('button', { class: 'btn gold', onclick: ctx.close }, '확인')),
  };
}
