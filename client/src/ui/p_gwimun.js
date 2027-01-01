// 귀문의 창들: 단 고르기(이번 주의 요괴와 저주, 상), 순위, 귀문패(바꾸기와 고유 능력 새기기), 도중에 나가기, 끝난 뒤의 결과
import {
  GWI, CARVE, GWI_FIRST, GWI_SHOP, TOKEN, WOE_AT, gwiName, gwiPower, gwiStage, gwiOpen, gwiWeek, lordOf, gwiPay, gwiLegend, gwiNewTok, gwiWeekPay, gwiLeft, canCarve, carveList,
} from '@shared/gwimun.js';
import { weekKey, msToNextWeek } from '@shared/trial.js';
import { dayKey } from '@shared/daily.js';
import { CURSES } from '@shared/curses.js';
import { MONSTERS } from '@shared/monsters.js';
import { ITEMS } from '@shared/items.js';
import { CLASSES } from '@shared/classes.js';
import { UNIQUES } from '@shared/gear.js';
import { EQUIP_SLOTS, EQUIP_SLOT_NAMES } from '@shared/constants.js';
import { bodyPower } from '../power.js';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { h, fmt, coin, itemTile, itemColor, itemLabel, tabs, confirmDialog } from './dom.js';
import { itemIcon } from './icons.js';
import { mark } from './marks.js';
import { monPic } from './portrait.js';

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const things = (list) => list.map(([id, n]) => h('span', { class: 'dl-it' }, h('i', { html: itemIcon(id) }), `${ITEMS[id].name}${n > 1 ? ` ×${n}` : ''}`));
const tok = (n) => h('span', { class: 'gwm-tok', html: mark('g_gwimun') + `<span>${fmt(n)}</span>`, title: TOKEN });
let board = null, pick = 0, slot = null, power = null;
const ask = () => net.send({ t: 'gwi', a: 'board' });
export function gwiMsg(m) { if (m.s === 'board') board = m; else if (m.s === 'won') { board = null; pick = 0; } }
const lastWeek = () => { const g = state.gwi; return g.wk && g.wk !== weekKey(serverNow()) ? Math.max(g.last, g.wn) : g.last; };
export const gwiReady = () => lastWeek() > 0;

// ---------------------------------------------------------------- 단 고르기
function doorView(ctx) {
  const me = state.me, g = state.gwi, now = serverNow(), wk = weekKey(now), W = gwiWeek(wk), pow = bodyPower(), open = gwiOpen(g, pow), mine = gwiStage(pow), low = me.lv < GWI.lv, party = state.party, lead = !party || party.m.find((x) => x.id === me.id)?.cid === party.lead;
  if (!pick || pick > open) pick = Math.min(open, Math.max(mine, g.best ? g.open : 1));
  const lord = lordOf(W, pick), rest = gwiLeft(g, dayKey(now)), pay = gwiPay(pick, me.lv, rest > 0), fresh = gwiNewTok(pick, g.best), left = Math.ceil(msToNextWeek(now) / 3600000), last = lastWeek(), wp = gwiWeekPay(last), wn = g.wk === wk ? g.wn : 0, need = gwiPower(pick), k = pow / need;
  const set = (n) => { pick = Math.max(1, Math.min(open, n)); ctx.refresh(); }, step = (d, t) => h('button', { disabled: d < 0 ? pick <= 1 : pick >= open, 'aria-label': `${Math.abs(d)}단 ${d < 0 ? '아래' : '위'}로`, onclick: () => set(pick + d) }, t);
  const go = (solo) => { net.send({ t: 'gwi', a: 'go', n: pick, solo }); if (solo || !party) ctx.close(); };
  return h('div', { class: 'gwm' },
    h('div', { class: 'gwm-door' }, monPic(lord), h('small', { class: 'gwm-left' }, `이번 주 · ${left > 24 ? `${Math.floor(left / 24)}일` : `${left}시간`} 남음`),
      h('h3', null, `문지기 ${MONSTERS[lord].name}`), h('div', { class: 'gwm-step' }, step(-5, '−5'), step(-1, '−'), h('b', null, gwiName(pick)), step(1, '+'), step(5, '+5')),
      h('div', { class: 'gwm-fit' }, h('div', null, h('small', null, '알맞은 전투력'), h('b', { class: k >= 1.17 ? 'easy' : k >= 0.92 ? 'fit' : 'hard' }, fmt(need))), h('div', null, h('small', null, '내 전투력'), h('b', null, fmt(pow)))),
      h('p', null, pick < open || open >= GWI.max ? `${gwiName(open)}까지 열려 있습니다` : `${gwiName(pick)}을 닫으면 더 높은 단이 열립니다`)),
    h('div', { class: 'gwm-main' }, h('div', { class: 'gwm-list scroll', 'data-scroll': 'gwm' },
      wp ? h('div', { class: 'tr-week ready' }, h('div', null, h('b', null, `지난주 ${gwiName(last)}의 상`), h('div', { class: 'dl-rw' }, tok(wp.tok), coin(wp.gold), things(wp.items))), h('button', { class: 'btn small gold', onclick: () => net.send({ t: 'gwi', a: 'claim' }) }, '받기')) : null,
      h('div', { class: 'tr-rec' }, h('div', null, h('small', null, '가장 높이'), h('b', null, g.best ? gwiName(g.best) : '—')), h('div', null, h('small', null, '이번 주'), h('b', null, wn ? `${gwiName(wn)} · ${mmss(g.ws)}` : '—'))),
      g.best ? null : h('div', { class: 'gwm-card' }, h('b', null, '어떻게 하나요'), h('p', null, `요괴를 쓰러뜨려 넋을 가득 모으면 문지기가 나옵니다. ${GWI.sec / 60}분 안에 문지기까지 쓰러뜨리면 문이 닫힙니다. 빨리 닫을수록 한꺼번에 세 단까지 열립니다.`), h('p', null, `쓰러져도 ${GWI.riseSec}초 뒤 일어나지만 남은 시간이 ${GWI.fallCut}초씩 줄어듭니다.`)),
      h('div', { class: 'gwm-card' }, h('b', null, `${gwiName(pick)}을 닫으면`, h('small', null, rest ? `오늘 온전한 상 ${rest}번 남음` : '오늘의 온전한 상은 다 받았습니다')),
        h('div', { class: 'dl-rw' }, tok(pay.tok + fresh), coin(pay.gold), h('span', { class: 'chip xp' }, `경험치 ${fmt(pay.xp)}`), things(pay.items)),
        pay.gear ? h('p', null, `영웅 장비 한 점, ${Math.round(gwiLegend(pick) * 100)}%로 전설`) : null, fresh ? h('p', null, `새 기록이면 ${TOKEN} ${fresh}개가 더해진 값입니다`) : null),
      h('div', { class: 'gwm-woes' }, W.woes.map((id, i) => h('div', { class: pick >= WOE_AT[i] ? '' : 'off' }, h('i', { html: mark('cu_' + id) }), h('span', null, h('b', null, CURSES[id].name), pick >= WOE_AT[i] ? CURSES[id].desc(1) : `${gwiName(WOE_AT[i])}부터 걸립니다`)))),
      h('div', { class: 'gwm-card' }, h('b', null, W.v.name, h('small', null, '이번 주에 나오는 요괴')), h('p', null, W.kinds.map((m) => MONSTERS[m].name).join(', '))),
      h('div', { class: 'gwm-first' }, GWI_FIRST.map((f, i) => h('div', { class: g.ms >> i & 1 ? 'did' : '', title: f.items.map(([id, n]) => `${ITEMS[id].name} ×${n}`).join(', ') }, h('i', { html: itemIcon(f.items[0][0]) }), gwiName(f.n)))),
      h('div', { class: 'tr-week' }, h('div', null, h('b', null, '이번 주의 상'), wn ? h('div', { class: 'dl-rw' }, tok(gwiWeekPay(wn).tok), coin(gwiWeekPay(wn).gold), things(gwiWeekPay(wn).items)) : h('small', null, '한 단이라도 닫으면 다음 주에 상을 받습니다.')), h('small', null, '높이 닫을수록 큽니다'))),
      low ? h('p', { class: 'id-warn' }, `레벨 ${GWI.lv}부터 열 수 있습니다.`) : !lead ? h('p', { class: 'muted small' }, '파티와 함께 가려면 파티장이 시작해야 합니다.') : null,
      h('div', { class: 'tr-go' }, party ? h('button', { class: 'btn', disabled: low || !!state.run, onclick: () => go(true) }, '혼자 열기') : null, h('button', { class: 'btn primary', disabled: low || !lead || !!state.run, onclick: () => go(false) }, `${party ? '파티와 ' : ''}${gwiName(pick)} 열기`))));
}

// ---------------------------------------------------------------- 순위
function rankView() {
  if (!board) return h('p', { class: 'pn-empty' }, '순위를 불러오는 중…');
  const one = (t, b) => h('div', null, h('h4', null, t, h('small', { class: 'muted' }, b.rank ? `나는 ${b.rank}위` : '이번 주')), b.list.length ? h('div', { class: 'rk scroll', 'data-scroll': 'gwr' + t }, b.list.map((r, i) => h('div', { class: 'rk-row' + (r.me ? ' me' : '') + (i < 3 ? ' top' + (i + 1) : '') }, h('b', { class: 'rk-n' }, i + 1), h('div', { class: 'ch-badge sm', style: { '--cc': CLASSES[r.c]?.color || '#666' }, html: mark(CLASSES[r.c] ? 'c_' + r.c : 'person') }), h('span', null, r.n), h('small', null, mmss(r.s)), h('em', null, gwiName(r.k))))) : h('p', { class: 'pn-empty' }, '이번 주에는 아직 아무도 없습니다.'));
  return h('div', { class: 'gwm-boards' }, one('혼자', board.solo), one('함께', board.party));
}

// ---------------------------------------------------------------- 귀문패
function shopView(ctx) {
  const g = state.gwi, gold = state.me.gold, can = EQUIP_SLOTS.filter((s) => state.eq?.[s] && canCarve(state.eq[s])); if (!can.includes(slot)) { slot = can[0] || null; power = null; } const it = slot && state.eq[slot], list = it ? carveList(it) : []; if (!list.includes(power)) power = null;
  const carve = async () => { const u = power, k = slot; if (await confirmDialog({ title: '고유 능력 새기기', text: `${itemLabel(it)}의 ‘${UNIQUES[it.u].pre}’ 능력이 사라지고 ‘${UNIQUES[u].pre}’ 능력이 깃듭니다.`, ok: '새기기' })) net.send({ t: 'gwi', a: 'carve', k, u }); };
  return h('div', { class: 'gwm-shop' },
    h('div', null, h('h4', null, '바꾸기', tok(g.tok)), h('div', { class: 'gwm-goods scroll', 'data-scroll': 'gws' }, GWI_SHOP.map((o, i) => h('div', null, itemTile({ id: o.id, n: o.n }, { cls: 'mini' }), h('span', null, `${ITEMS[o.id].name}${o.n > 1 ? ` ×${o.n}` : ''}`), h('button', { class: 'btn small' + (g.tok >= o.tok ? ' gold' : ''), disabled: g.tok < o.tok, onclick: () => net.send({ t: 'gwi', a: 'buy', i }) }, tok(o.tok)))))),
    h('div', null, h('h4', null, '고유 능력 새기기'), can.length ? [
      h('p', { class: 'gwm-now' }, '차고 있는 전설 장비의 고유 능력을 고른 것으로 바꿉니다. 등급과 강화, 옵션은 그대로입니다.'),
      h('div', { class: 'gwm-worn' }, can.map((s) => h('button', { class: s === slot ? 'on' : '', 'aria-label': EQUIP_SLOT_NAMES[s], onclick: () => { slot = s; power = null; ctx.refresh(); } }, itemTile(state.eq[s], { cls: 'mini' })))),
      h('p', { class: 'gwm-now' }, h('b', { style: { color: itemColor(it) } }, itemLabel(it)), ` · 지금은 ${UNIQUES[it.u].pre}: ${UNIQUES[it.u].desc}`),
      h('div', { class: 'dg-pows scroll', 'data-scroll': 'gwp' + slot }, list.map((u) => h('button', { class: power === u ? 'on' : '', onclick: () => { power = u; ctx.refresh(); } }, h('b', null, UNIQUES[u].pre), h('span', null, UNIQUES[u].desc)))),
      h('div', { class: 'dg-pay' }, h('div', { class: 'dl-rw' }, tok(CARVE.tok), coin(CARVE.gold)), h('button', { class: 'btn gold', disabled: !power || g.tok < CARVE.tok || gold < CARVE.gold || !!state.run, onclick: carve }, g.tok < CARVE.tok ? '귀문패 모자람' : gold < CARVE.gold ? '엽전 모자람' : power ? '새기기' : '능력을 고르세요')),
    ] : h('p', { class: 'pn-empty' }, '고유 능력이 깃든 전설 장비를 차고 있으면 여기서 다른 능력으로 바꿀 수 있습니다.')));
}

export function gwiPanel(ctx, arg) {
  let tab = ['go', 'rank', 'shop'].includes(arg) ? arg : 'go'; ask();
  return { title: '귀문', head: () => tabs([['go', '문 열기', gwiReady() ? '!' : null], ['rank', '순위'], ['shop', TOKEN]], tab, (k) => { tab = k; if (k === 'rank') ask(); ctx.refresh(); }), render: () => (tab === 'rank' ? rankView() : tab === 'shop' ? shopView(ctx) : doorView(ctx)) };
}
export function gwiQuitPanel(ctx) {
  if (!state.run?.gwi) return null;
  return { title: '귀문에서 나갈까요?', small: true, render: () => h('div', { class: 'ply' }, h('p', null, '이번 단은 닫지 못한 것이 됩니다. 잃는 것은 없고, 언제든 다시 열 수 있습니다.'), h('div', { class: 'ply-grid' }, h('button', { class: 'btn', onclick: () => { net.send({ t: 'trialLeave' }); ctx.close(); } }, '나가기'), h('button', { class: 'btn primary', onclick: ctx.close }, '계속 싸우기'))) };
}

// ---------------------------------------------------------------- 끝난 뒤
export function gwiEndPanel(ctx, m) {
  const r = state.run; if (!m || !r?.gwi || r.phase !== 'over') return null; const won = m.s === 'won', until = serverNow() + (GWI.overSec - 4) * 1000, clock = h('small', { class: 'dq-clock' }), next = (n) => { net.send({ t: 'gwi', a: 'next', n }); ctx.close(); }, out = () => { net.send({ t: 'trialLeave' }); ctx.close(); };
  const tick = () => { clock.textContent = `${Math.max(0, Math.ceil((until - serverNow()) / 1000))}초 뒤 저절로 나갑니다`; }; tick();
  const gear = won ? m.items.filter((it) => it.r !== undefined) : [], rest = {}, up = Math.min(m.open, m.k + (won ? m.jump : 0));
  if (won) for (const it of m.items) if (it.r === undefined) rest[it.id] = (rest[it.id] || 0) + (it.n || 1);
  return {
    title: won ? '문이 닫혔습니다' : '문을 닫지 못했습니다', small: true, tick,
    render: () => h('div', { class: 'gwm-end scroll', 'data-scroll': 'gwe' },
      h('div', { class: 'gwm-res' + (won ? '' : ' lost') }, h('small', null, `알맞은 전투력 ${fmt(gwiPower(m.k))}`), h('b', null, gwiName(m.k)), h('p', null, won ? `${mmss(m.sec)} 만에 닫음` : m.hp ? `문지기의 체력이 ${m.hp}% 남았습니다` : `넋을 ${m.soul}% 모았습니다`, m.falls ? ` · 쓰러짐 ${m.falls}번` : ''),
        won ? [m.fresh ? h('em', null, '새 기록') : null, h('em', null, `${gwiName(m.open)}까지 열림`), m.rank ? h('em', null, `이번 주 ${m.party ? '함께' : '혼자'} ${m.rank}위`) : null] : null),
      won ? h('div', { class: 'te-got' }, h('div', { class: 'dl-rw' }, tok(m.tok), coin(m.gold), h('span', { class: 'chip xp' }, `경험치 ${fmt(m.xp)}`), things(Object.entries(rest))), gear.map((it) => h('div', { class: 'te-gear' }, itemTile(it, { cls: 'mini' }), h('b', { style: { color: itemColor(it) } }, itemLabel(it)))), h('p', { class: 'muted small' }, m.full ? `오늘 온전한 상 ${m.rest}번 남음` : '오늘의 온전한 상은 다 받아 조금만 받았습니다')) : h('p', { class: 'muted small' }, '한두 단 낮춰 다시 해 보거나, 정예가 남기는 넋불을 문지기 앞까지 아껴 보세요.'),
      h('div', { class: 'gwm-foot' }, r.lead ? h('div', { class: 'dq-btns' }, h('button', { class: 'btn', onclick: out }, '나가기'), h('button', { class: 'btn' + (won ? '' : ' primary'), onclick: () => next(m.k) }, '다시'), won && up > m.k ? h('button', { class: 'btn primary', onclick: () => next(up) }, `${gwiName(up)} 열기`) : !won && m.k > 1 ? h('button', { class: 'btn', onclick: () => next(m.k - 1) }, `${gwiName(m.k - 1)}으로`) : null)
        : h('div', { class: 'dq-btns' }, h('button', { class: 'btn', onclick: out }, '나가기'), h('p', { class: 'muted small' }, '다음 단은 이끄는 사람이 고릅니다')), clock)),
  };
}
