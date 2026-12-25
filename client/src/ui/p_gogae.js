// 끝없는 고개의 창들: 떡장수 앞(이번 주의 고갯길, 떠나기, 지난주의 상), 순위, 도중에 그만두기, 끝난 뒤의 결과
import { GOGAE, passName, GOGAE_FIRST, LAND_NAMES, TIGER, passOf, isBossPass, isTiger, gogaeWeek } from '@shared/gogae.js';
import { weekKey, msToNextWeek } from '@shared/trial.js';
import { MONSTERS } from '@shared/monsters.js';
import { ITEMS } from '@shared/items.js';
import { CLASSES } from '@shared/classes.js';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { h, fmt, coin, itemTile, itemColor, itemLabel, tabs } from './dom.js';
import { itemIcon } from './icons.js';
import { mark } from './marks.js';
import { monPic } from './portrait.js';
import { CAKE } from './gogaehud.js';

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const things = (list) => list.map(([id, n]) => h('span', { class: 'dl-it' }, h('i', { html: itemIcon(id) }), `${ITEMS[id].name}${n > 1 ? ` ×${n}` : ''}`));
const badge = (c) => h('div', { class: 'ch-badge sm', style: { '--cc': CLASSES[c]?.color || '#666' }, html: mark(CLASSES[c] ? 'c_' + c : 'person') });
let board = null, see = 0;
export const askGogae = () => net.send({ t: 'gg', a: 'board' });
export function gogaeMsg(m) { if (m.s === 'board') board = m; else if (m.s === 'end') board = null; }
const thisWeek = () => (state.gg.wk === weekKey(serverNow()) ? state.gg.wf : 0), lastWeek = () => (state.gg.wk && state.gg.wk !== weekKey(serverNow()) ? Math.max(state.gg.last, state.gg.wf) : state.gg.last);
export const gogaeReady = () => !!gogaeWeek(lastWeek());

// 이번 주의 고갯길: 산허리를 구불구불 올라가는 스무 고개
const W = 300, H = 230, at = (i) => { const row = Math.floor(i / 5), c = i % 5, x = row % 2 ? 4 - c : c; return [36 + x * 55 + (row % 2 ? 5 : -4), H - 28 - row * 50 - c * 5.500 - Math.sin(x * 1.7 + row) * 4]; };
function road(from, best) {
  const P = Array.from({ length: 20 }, (_, i) => at(i)); let d = `M${P[0]}`; for (let i = 1; i < 20; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], turn = i % 5 === 0, o = (Math.floor((i - 1) / 5) % 2 ? -1 : 1) * 30; d += turn ? `C${ax + o} ${ay - 6} ${bx + o} ${by + 12} ${bx} ${by}` : `Q${(ax + bx) / 2} ${(ay + by) / 2 - 7} ${bx} ${by}`; }
  const hill = (y, a, c, s) => `<path d="M-120 ${y}${Array.from({ length: 23 }, (_, i) => `L${i * 25 - 125} ${(y - a * (0.5 + 0.5 * Math.sin(i * s + y))).toFixed(1)}`).join('')}L430 ${H + 90}L-120 ${H + 90}z" fill="${c}"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"><circle cx="150" cy="22" r="12" fill="#fff2c8"/><circle cx="150" cy="22" r="20" fill="#fff2c8" opacity=".14"/>${hill(82, 30, '#2c2f68', 0.9)}${hill(136, 30, '#252a5c', 1.3)}${hill(194, 28, '#1d2350', 1.1)}<path d="${d}" fill="none" stroke="#0e1230" stroke-width="11" stroke-linecap="round" opacity=".5"/><path d="${d}" fill="none" stroke="#c8a878" stroke-width="5.500" stroke-linecap="round" stroke-dasharray="1 9"/>${P.map(([x, y], i) => { const k = from + i, b = isBossPass(k), t = isTiger(k); return `<g class="stop${b ? ' boss' : ''}${t ? ' tiger' : ''}${k <= best ? ' did' : ''}${k === see ? ' on' : ''}" data-k="${k}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${b ? 12 : 9.5}"/><text x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}">${k}</text></g>`; }).join('')}</svg>`;
}
export function gogaeView(ctx) {
  const me = state.me, g = state.gg, now = serverNow(), wk = weekKey(now), wf = thisWeek(), low = me.lv < GOGAE.lv, party = state.party, lead = !party || party.m.find((x) => x.id === me.id)?.cid === party.lead, left = Math.ceil(msToNextWeek(now) / 3600000), from = Math.floor(wf / 20) * 20 + 1;
  if (!see || see < from || see > from + 19) see = Math.min(from + 19, wf + 1);
  const Q = passOf(wk, see), last = gogaeWeek(lastWeek()), next = gogaeWeek(wf), go = (solo) => { net.send({ t: 'gg', a: 'go', solo }); if (solo || !party) ctx.close(); };
  const map = h('div', { class: 'gp-road', html: road(from, wf) }, h('small', null, `이번 주의 고갯길 · ${left > 24 ? `${Math.floor(left / 24)}일` : `${left}시간`} 남음`)); map.onclick = (e) => { const s = e.target.closest?.('.stop'); if (s) { see = +s.dataset.k; ctx.refresh(); } };
  return h('div', { class: 'gp' }, map,
    h('div', { class: 'gp-main' }, h('div', { class: 'gp-list scroll', 'data-scroll': 'gp' },
      last ? h('div', { class: 'tr-week ready' }, h('div', null, h('b', null, `지난주 ${lastWeek()}고개의 상`), h('div', { class: 'dl-rw' }, coin(last.gold), things(last.items))), h('button', { class: 'btn small gold', onclick: () => net.send({ t: 'gg', a: 'claim' }) }, '받기')) : null,
      h('div', { class: 'tr-rec' }, h('div', null, h('small', null, '가장 멀리'), h('b', null, g.best ? `${g.best}고개` : '—')), h('div', null, h('small', null, '이번 주'), h('b', null, wf ? `${wf}고개` : '—'))),
      h('div', { class: 'gp-see' }, monPic(Q.boss || Q.kinds[0]), h('div', null, h('b', null, `${passName(see)} · ${Q.v.name}`), h('span', null, Q.boss ? `${MONSTERS[Q.boss].name}${Q.boss === TIGER ? '이 몸소 일어섭니다' : ''}` : `${LAND_NAMES[Q.v.land]} · ${Q.kinds.map((m) => MONSTERS[m].name).join(', ')}`))),
      g.best < 5 ? h('div', { class: 'gp-how' }, [[CAKE, '떡 셋', '저주 대신 하나씩 내고 지나갑니다'], [mark('cu_grudge'), '저주 하나', '떡을 아끼면 싸움이 까다로워집니다'], [mark('b_shell'), '맞지 않으면', '떡이 하나 늘어납니다']].map(([ic, a, c]) => h('div', null, h('i', { html: ic }), h('span', null, h('b', null, a), c)))) : null,
      h('div', { class: 'gp-first' }, GOGAE_FIRST.map((F, i) => { const got = g.ms >> i & 1, [id, n] = F.items[0]; return h('div', { class: got ? 'did' : '', title: F.items.map(([k, c]) => `${ITEMS[k].name} ×${c}`).join(', ') }, h('i', { html: itemIcon(id) }), `${F.k}고개${n > 1 ? ` ×${n}` : ''}`); })),
      h('div', { class: 'tr-week' }, h('div', null, h('b', null, '이번 주의 상'), next ? h('div', { class: 'dl-rw' }, coin(next.gold), things(next.items)) : h('small', null, '세 고개를 넘으면 다음 주에 상을 받습니다.')), h('small', null, '멀리 갈수록 큽니다'))),
      low ? h('p', { class: 'id-warn' }, `레벨 ${GOGAE.lv}부터 떠날 수 있습니다.`) : !lead ? h('p', { class: 'muted small' }, '파티와 함께 가려면 파티장이 시작해야 합니다.') : null,
      h('div', { class: 'tr-go' }, party ? h('button', { class: 'btn', disabled: low || !!state.run, onclick: () => go(true) }, '혼자 떠나기') : null, h('button', { class: 'btn primary', disabled: low || !lead || !!state.run, onclick: () => go(false) }, party ? '파티와 떠나기' : '떡 셋을 들고 떠나기'))));
}
export function gogaeBoard() {
  if (!board) return h('p', { class: 'pn-empty' }, '순위를 불러오는 중…');
  const one = (t, b, sub) => h('div', null, h('h4', null, t, h('small', null, b.rank ? `나는 ${b.rank}위` : sub)), b.list.length ? h('div', { class: 'rk scroll', 'data-scroll': 'gb' + t }, b.list.map((r, i) => h('div', { class: 'rk-row' + (r.me ? ' me' : '') + (i < 3 ? ' top' + (i + 1) : '') }, h('b', { class: 'rk-n' }, i + 1), badge(r.c), h('span', null, r.n), h('small', null, mmss(r.s)), h('em', null, `${r.k}고개`)))) : h('p', { class: 'pn-empty' }, '이번 주에는 아직 아무도 없습니다.'));
  return h('div', { class: 'gp-boards' }, one('혼자', board.solo, '이번 주'), one('함께', board.party, '이번 주'));
}
export function gogaePanel(ctx, arg) {
  let tab = arg || 'go'; askGogae();
  return { title: '끝없는 고개', head: () => tabs([['go', '고갯길', gogaeReady() ? '!' : null], ['rank', '순위']], tab, (k) => { tab = k; if (k === 'rank') askGogae(); ctx.refresh(); }), render: () => (tab === 'rank' ? gogaeBoard() : gogaeView(ctx)) };
}
export function gogaeQuitPanel(ctx) {
  if (!state.run?.gg) return null;
  return { title: '여기서 돌아갈까요?', small: true, render: () => h('div', { class: 'ply' }, h('p', null, '지금까지 넘은 고개의 기록과 얻은 물건은 그대로 남습니다. 떡과 가호, 저주는 사라집니다.'), h('div', { class: 'ply-grid' }, h('button', { class: 'btn', onclick: ctx.close }, '계속 넘기'), h('button', { class: 'btn primary', onclick: () => { net.send({ t: 'trialLeave' }); ctx.close(); } }, '돌아가기'))) };
}
const WHY = { dead: '고개를 넘다 쓰러졌습니다', time: '밤이 새도록 넘지 못했습니다', quit: '돌아왔습니다' };
export function gogaeEndPanel(ctx, m) {
  if (!m) return null; const s = m.sum || {}, items = Object.entries(s.items || {});
  return { title: '밤이 끝났습니다', small: true, render: () => h('div', { class: 'tr-end scroll', 'data-scroll': 'ge' },
    h('div', { class: 'te-top' }, h('small', null, WHY[m.why] || ''), h('b', null, m.k ? `${m.k}고개` : '첫 고개에서 멈춤'), m.rec ? h('em', null, '새 기록') : null),
    m.k ? h('p', { class: 'muted small' }, `싸운 시간 ${mmss(m.sec)} · 준 떡 ${m.ate}개 · 받은 저주 ${m.cu}겹${m.rank ? ` · 이번 주 ${m.party ? '함께' : '혼자'} ${m.rank}위` : ''}`) : null,
    s.xp ? h('div', { class: 'te-got' }, h('div', { class: 'dl-rw' }, h('span', { class: 'chip xp' }, `경험치 ${fmt(s.xp)}`), coin(s.gold || 0), items.map(([id, n]) => h('span', { class: 'dl-it' }, h('i', { html: itemIcon(id) }), `${ITEMS[id]?.name || ''} ×${n}`))), (s.gear || []).map((it) => h('div', { class: 'te-gear' }, itemTile(it, { cls: 'mini' }), h('b', { style: { color: itemColor(it) } }, itemLabel(it))))) : h('p', { class: 'muted small' }, '강화한 장비와 약을 챙겨 다시 떠나 보세요.'),
    h('div', { class: 'dq-btns' }, h('button', { class: 'btn', onclick: () => ctx.open('gogae', 'rank') }, '순위 보기'), h('button', { class: 'btn primary', onclick: ctx.close }, '확인'))) };
}
