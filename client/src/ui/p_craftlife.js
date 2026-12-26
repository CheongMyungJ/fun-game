// 생활의 창들: 담그기(주모의 뒤뜰·우리 집 장독대), 마을 납품과 단골, 진상 궤, 흥정, 가마터 앞
import './life.css';
import { BREWS, BREW_IDS, BREW_Q, JARS, ripe, ripeIn, stirNow, nextStir, stirCount } from '@shared/brew.js';
import { ORDER, FRIEND, TRIBUTE, TRIBUTE_IDS, friendRank, orderPay, skillOf, tributeOf, tributeSum, tributeOk } from '@shared/orders.js';
import { RAISE, HAGGLE, MOOD_SAY } from '@shared/haggle.js';
import { POTS, POT_IDS, POT_Q, potItem } from '@shared/clay.js';
import { hasPerk, rankName } from '@shared/lifeskill.js';
import { ITEMS } from '@shared/items.js';
import { TOWN_BY_ID, NPC_BY_ID } from '@shared/world.js';
import { LIFE_NAMES } from '@shared/constants.js';
import { josa } from '@shared/josa.js';
import { state, events, countItem, serverNow } from '../state.js';
import { net } from '../net.js';
import { h, fmt, coin, itemTile, askBox } from './dom.js';
import { itemIcon } from './icons.js';
import { mark } from './marks.js';
import { moodPic } from './portrait.js';
import { openClay } from './clay.js';

const lvOf = (k) => state.life?.[k]?.lv || 1;
export const span = (ms) => { const m = Math.ceil(ms / 60e3); return m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}` : `${Math.max(1, m)}분`; };
const need = (id, n) => { const x = countItem(id); return h('div', { class: 'ing' + (x >= n ? '' : ' lack') }, h('span', { class: 'ing-ico', html: itemIcon(id) }), h('span', null, ITEMS[id].name), h('b', null, `${fmt(x)}/${n}`)); };

// ---------------------------------------------------------------- 담그기
const jarCount = () => Math.min(JARS.max, JARS.base + (state.life?.own || 0) + (hasPerk(state.life, 'brew', 0) ? 1 : 0));
// 배를 가른 독: 속이 비치고, 익을수록 차오르는 빛깔과 방울
function jarSvg(j, u) {
  const c = j ? BREWS[j.k].c : '#3a2c2a', y = j ? 74 - 6 * u : 88, bub = j ? [[34, 0], [48, 0.7], [61, 1.3], [41, 1.9]].map(([x, d]) => `<circle cx="${x}" cy="${y + 22}" r="${2 + (x % 3)}" fill="#fff" opacity="0.55"><animate attributeName="cy" values="92;${y + 3}" dur="${u >= 1 ? 5 : 2.6}s" begin="${d}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;0.6;0" dur="${u >= 1 ? 5 : 2.6}s" begin="${d}s" repeatCount="indefinite"/></circle>`).join('') : '';
  return `<svg viewBox="0 0 96 112"><path d="M31 24h34c2 5 0 8 3 12 12 6 17 18 16 32-1 17-9 29-16 36H28C21 97 13 85 12 68c-1-14 4-26 16-32 3-4 1-7 3-12z" fill="#7d4632" stroke="#2a1714" stroke-width="3"/><path d="M26 42c-8 8-10 18-8 30 1 8 4 16 8 22" fill="none" stroke="#b8795a" stroke-width="4" stroke-linecap="round"/><path d="M16 60h64M18 66h60" stroke="#5a2f24" stroke-width="2" opacity="0.6"/>
    <clipPath id="jc"><path d="M28 60c0-9 8-14 20-14s20 5 20 14v18c0 12-8 18-20 18s-20-6-20-18z"/></clipPath><g clip-path="url(#jc)"><rect x="20" y="40" width="60" height="62" fill="#2a1a1a"/><rect x="20" y="${y - 14}" width="60" height="70" fill="${c}"/><ellipse cx="48" cy="${y - 14}" rx="24" ry="4" fill="#fff" opacity="${j ? 0.45 : 0}"/>${bub}</g><path d="M28 60c0-9 8-14 20-14s20 5 20 14v18c0 12-8 18-20 18s-20-6-20-18z" fill="none" stroke="#2a1714" stroke-width="2.500"/><path d="M34 60c1-5 4-8 9-9" stroke="#fff" stroke-width="2.500" opacity="0.5" fill="none" stroke-linecap="round"/>
    <ellipse cx="48" cy="22" rx="24" ry="6" fill="#8f5640" stroke="#2a1714" stroke-width="3"/><path d="M40 18c0-6 16-6 16 0" fill="#8f5640" stroke="#2a1714" stroke-width="3"/>${j ? '<path d="M27 31c10 4 32 4 42 0" stroke="#e8d3a0" stroke-width="4" fill="none"/><path d="M36 33l-2 8M48 34v8M60 33l2 8" stroke="#e2432e" stroke-width="3" stroke-linecap="round"/>' : ''}</svg>`;
}
export function brewView(ctx, npc) {
  let at = 0, pick = null, tick = 0;
  const send = (a, o = {}) => net.send({ t: 'brew', a, npc, ...o });
  return {
    destroy() { clearInterval(tick); },
    render() {
      clearInterval(tick); tick = setInterval(() => ctx.refresh(), 20000);
      const now = serverNow(), lv = lvOf('brew'), n = jarCount(), jars = state.life?.jars || []; at = Math.min(at, JARS.max - 1);
      const left = h('div', { class: 'bw-left scroll', 'data-scroll': 'bw' }, h('div', { class: 'bw-grid' }, Array.from({ length: JARS.max }, (_, i) => {
        const j = jars[i], open = i < n, u = j ? ripe(j, now) : 0, s = j ? stirNow(j, now) : -1;
        return h('button', { class: 'bw-jar' + (i === at ? ' on' : '') + (open ? '' : ' lock') + (u >= 1 ? ' done' : s >= 0 ? ' stir' : ''), onclick: () => { at = i; ctx.refresh(); } }, h('i', { html: jarSvg(j, u) }), j ? h('b', null, BREWS[j.k].name) : h('b', { class: 'muted' }, open ? '빈 독' : '자리 없음'),
          j ? (u >= 1 ? h('small', { class: 'good' }, '다 익었습니다') : s >= 0 ? h('small', { class: 'gold' }, '저을 때입니다') : h('small', null, span(ripeIn(j, now)))) : null, j && u < 1 ? h('u', null, h('i', { style: { width: u * 100 + '%' } })) : null);
      })));
      const j = jars[at], open = at < n; let body, foot;
      if (j) {
        const B = BREWS[j.k], u = ripe(j, now), s = stirNow(j, now), nx = nextStir(j, now), c = stirCount(j);
        body = [h('div', { class: 'bw-top' }, h('i', { html: itemIcon(B.out) }), h('div', null, h('b', null, B.name), h('small', null, B.say))), h('div', { class: 'bw-stirs' }, JARS.stirs.map((x, i) => h('span', { class: j.s & (1 << i) ? 'on' : u >= (JARS.stirs[i + 1] ?? 1) ? 'miss' : i === s ? 'now' : '' }, h('i'), ['첫 번째', '두 번째', '세 번째'][i]))),
          h('p', { class: 'muted small' }, u >= 1 ? `${BREW_Q[c]}. ${c === 3 ? '세 번 다 저어 하나가 더 나옵니다.' : '세 번 다 저어 주면 하나가 더 나옵니다.'}` : s >= 0 ? '지금 저어 주면 맛이 깊어집니다.' : nx ? `${span(nx)} 뒤에 저어 줄 수 있습니다. 게임을 꺼 두어도 익습니다.` : `${span(ripeIn(j, now))} 뒤에 다 익습니다.`)];
        foot = u >= 1 ? h('button', { class: 'btn gold', onclick: () => send('take', { i: at }) }, '뜨기') : [h('button', { class: 'btn ghost small', onclick: async () => { if (await askBox(`${josa(B.name, '을')} 버리고 독을 비울까요? 재료는 돌아오지 않습니다.`, { ok: '비우기', danger: true })) send('dump', { i: at }); } }, '비우기'), h('button', { class: 'btn primary', disabled: s < 0, onclick: () => send('stir', { i: at }) }, s >= 0 ? '저어 주기' : '익는 중')];
      } else if (open) {
        const list = BREW_IDS; if (!pick || !BREWS[pick]) pick = [...list].reverse().find((k) => BREWS[k].lv <= lv) || list[0]; const B = BREWS[pick], lack = Object.entries(B.in).find(([id, q]) => countItem(id) < q);
        body = [h('div', { class: 'bw-list' }, list.map((k) => h('button', { class: (k === pick ? 'on' : '') + (BREWS[k].lv > lv ? ' low' : ''), onclick: () => { pick = k; ctx.refresh(); } }, h('i', { html: itemIcon(BREWS[k].out) }), h('span', null, BREWS[k].name, BREWS[k].lv > lv ? h('small', null, `Lv.${BREWS[k].lv}`) : null)))),
          h('p', { class: 'bw-say' }, `${B.say}. `, h('b', null, `${span(B.h * (hasPerk(state.life, 'brew', 1) ? JARS.fast : 1) * 3600e3)} · ${B.n}개`)), h('p', { class: 'muted small' }, ITEMS[B.out].desc), h('div', { class: 'ings' }, Object.entries(B.in).map(([id, q]) => need(id, q)))];
        foot = h('button', { class: 'btn primary', disabled: B.lv > lv || !!lack, onclick: () => send('set', { i: at, k: pick }) }, B.lv > lv ? `담그기 Lv.${B.lv} 필요` : lack ? `${josa(ITEMS[lack[0]].name, '이')} 모자랍니다` : '담그기');
      } else {
        const have = countItem('pot_c_onggi') + countItem('pot_c_onggi_x'), full = JARS.base + (state.life?.own || 0) + 1 >= JARS.max; body = [h('div', { class: 'bw-top' }, h('i', { html: itemIcon('pot_c_onggi') }), h('div', null, h('b', null, '독 하나 더 놓기'), h('small', null, `지금 ${n}개`))), h('p', { class: 'muted small' }, full ? '마지막 자리는 담그기 10레벨의 특기로 열립니다.' : '가마터에서 옹기 독을 구워 오면 담글 수 있는 독이 하나 늘어납니다. 담그기 10레벨에도 하나가 늘어납니다.')];
        foot = h('button', { class: 'btn primary', disabled: !have || full, onclick: () => send('jar') }, have ? '옹기 독 놓기' : '옹기 독이 없습니다');
      }
      return h('div', { class: 'two bw' }, left, h('div', { class: 'side' }, h('div', { class: 'scroll bw-body', 'data-scroll': 'bwb' + at }, body), h('div', { class: 'buybar' }, h('div', { class: 'buybar-row' }, foot))));
    },
  };
}

// ---------------------------------------------------------------- 마을 납품과 단골
export function orderView(ctx, npc) {
  const send = (a, o = {}) => net.send({ t: 'order', a, npc: npc.id, ...o }); send('see');
  return () => {
    const O = state.life?.ord || { o: {}, pt: {}, g: {} }, L = O.o?.[npc.town] || [], pt = O.pt?.[npc.town] || 0, r = friendRank(pt), F = FRIEND[r], N = FRIEND[r + 1], got = O.g?.[npc.town] || 0, left = L.filter((x) => !x[2]).length, T = TOWN_BY_ID[npc.town].name;
    return h('div', { class: 'od scroll', 'data-scroll': 'od' },
      h('div', { class: 'od-fr' }, h('i', { html: mark('g_order') }), h('div', null, h('b', null, `${T}의 `, h('em', null, `「${F.name}」`)), h('small', null, F.off ? `이 마을 가게의 물건값이 ${Math.round(F.off * 100)}% 쌉니다.` : '부탁을 들어줄수록 마을 사람들과 가까워지고 물건값이 싸집니다.'), h('div', { class: 'od-bar' }, h('u', null, h('i', { style: { width: (N ? Math.min(1, (pt - F.at) / (N.at - F.at)) : 1) * 100 + '%' } })), h('small', null, N ? `${fmt(pt)} / ${fmt(N.at)} · 다음 「${N.name}」` : `${fmt(pt)} · 더 가까울 수 없습니다`))),
        got < r ? h('button', { class: 'btn gold', onclick: () => send('gift') }, `「${FRIEND[got + 1].name}」 선물 받기`) : null),
      !L.length ? h('p', { class: 'pn-empty' }, `레벨 ${ORDER.lv}부터 마을 부탁을 받을 수 있습니다.`) : h('div', { class: 'od-list' }, L.map(([id, n, done], i) => {
        const p = orderPay(id, n), have = countItem(id), k = skillOf(id), last = !done && left === 1;
        return h('div', { class: 'od-card' + (done ? ' done' : '') }, h('small', { class: 'od-k' }, LIFE_NAMES[k]), itemTile({ id, n: 1 }, { cls: 'mid' }), h('b', null, ITEMS[id].name), h('span', { class: have >= n ? 'good' : '' }, done ? '건네주었습니다' : `${Math.min(have, n)} / ${n}`), done ? h('i', { class: 'od-ok', html: mark('check') || '' }) : h('div', { class: 'od-pay' }, coin(Math.round(p.gold * (last ? ORDER.all : 1))), h('small', null, `단골 +${p.pt + (last ? 8 : 0)}`)), done ? null : h('button', { class: 'btn small ' + (have >= n ? 'primary' : ''), disabled: have < n, onclick: () => send('give', { i, id }) }, '건네기'));
      })),
      L.length ? h('p', { class: 'muted small od-foot' }, left ? '부탁은 날마다 새로 붙습니다. 셋을 다 들어주면 마지막 값이 4분의 1만큼 더해집니다.' : '오늘 부탁을 모두 들어주었습니다. 내일 새 부탁이 붙습니다.') : null);
  };
}
// 진상 궤: 가장 잘된 물건만 골라 담는다
export function tributeView(ctx, npc) {
  const put = {}; let sure = false;
  return () => {
    const O = state.life?.ord || {}, left = TRIBUTE.day - (O.tr || 0), mine = TRIBUTE_IDS.filter((id) => countItem(id)); for (const k of Object.keys(put)) { put[k] = Math.min(put[k], countItem(k)); if (!put[k]) delete put[k]; }
    if (state.me.lv < TRIBUTE.lv) return h('p', { class: 'pn-empty' }, `레벨 ${TRIBUTE.lv}부터 진상 궤를 꾸릴 수 있습니다.`);
    const l = Object.entries(put), sum = tributeSum(l), ok = tributeOk(l), kinds = l.length, over = sum > TRIBUTE.full + 30;
    const add = (id, d) => { const v = Math.max(0, Math.min(countItem(id), (put[id] || 0) + d)); if (v) put[id] = v; else delete put[id]; ctx.refresh(); };
    return h('div', { class: 'two tb' }, h('div', { class: 'scroll', 'data-scroll': 'tb' }, mine.length ? h('div', { class: 'tb-grid' }, mine.sort((a, b) => tributeOf(b) - tributeOf(a)).map((id) => h('div', { class: 'tb-i' + (put[id] ? ' on' : '') }, h('button', { class: 'tb-add', onclick: () => add(id, 1) }, h('i', { html: itemIcon(id) }), h('b', null, ITEMS[id].name), h('small', null, `${tributeOf(id)}점 · 가진 수 ${countItem(id)}`)), put[id] ? h('button', { class: 'tb-sub', 'aria-label': '빼기', onclick: () => add(id, -1) }, `×${put[id]}`, h('i', null, '−')) : null)))
      : h('p', { class: 'pn-empty' }, '담을 만한 물건이 없습니다. 명품 도자기, 귀한 풀벌레와 물고기, 잘 익은 술, 산삼 같은 것을 받습니다.')),
    h('div', { class: 'side' }, h('div', { class: 'scroll bw-body' }, h('div', { class: 'tb-box', html: `<svg viewBox="0 0 200 110"><path d="M20 42h160l-10 58H30z" fill="#a8432e" stroke="#2a1714" stroke-width="3"/><path d="M12 30h176v16H12z" fill="#c8553a" stroke="#2a1714" stroke-width="3"/><path d="M34 46l6 52M166 46l-6 52M100 46v54" stroke="#ffd45c" stroke-width="5"/><circle cx="100" cy="62" r="11" fill="#ffd45c" stroke="#2a1714" stroke-width="3"/><path d="M96 60h8M100 60v7" stroke="#2a1714" stroke-width="2.500"/>${l.slice(0, 5).map((_, i) => `<circle cx="${44 + i * 28}" cy="24" r="12" fill="${['#ffd9a0', '#bfe6d0', '#f4c0d0', '#cdd6ff', '#f8efb0'][i]}" stroke="#2a1714" stroke-width="2.500"/>`).join('')}</svg>` }),
      h('div', { class: 'tb-sum' }, h('b', { class: sum >= TRIBUTE.full ? 'good' : '' }, sum), ` / ${TRIBUTE.full}점`, h('small', { class: kinds >= TRIBUTE.kinds ? 'good' : '' }, `서로 다른 물건 ${kinds} / ${TRIBUTE.kinds}`)), h('u', { class: 'tb-bar' }, h('i', { style: { width: Math.min(1, sum / TRIBUTE.full) * 100 + '%' } })),
      h('p', { class: 'muted small' }, over ? '넘치게 담은 점수는 버려집니다. 하나 덜어 내도 됩니다.' : '빛나는 물건 셋 넘게 담아 100점을 채우면 나라에서 엽전과 기운 조각, 영석을 내립니다.'), h('p', { class: 'muted small' }, left > 0 ? `오늘 ${left}번 더 올릴 수 있습니다.` : '오늘은 다 올렸습니다.')),
    h('div', { class: 'buybar' }, h('div', { class: 'buybar-row' }, h('button', { class: 'btn gold', disabled: !ok || left <= 0 || sure, onclick: async () => { sure = true; const y = await askBox(`물건 ${l.reduce((a, x) => a + x[1], 0)}개를 궤에 담아 올릴까요? 올린 물건은 돌아오지 않습니다.`, { ok: '올리기' }); sure = false; if (y) { net.send({ t: 'order', a: 'tribute', npc: npc.id, l }); for (const k of Object.keys(put)) delete put[k]; } ctx.refresh(); } }, '진상 올리기')))));
  };
}

// ---------------------------------------------------------------- 흥정: 무역 창 위에 뜨는 장사꾼의 얼굴
export class HaggleBox {
  // o: { npc, slot, n, total(더한 몫 → 값), onEnd }
  constructor(o) { this.o = o; this.g = null; this.said = null; this.el = h('div', { class: 'hag' }); this.off = events.on('hag', (m) => this.on(m)); this.send('on'); for (let m = 0; m < 5; m++) this.pic(m); }
  send(a, e = {}) { net.send({ t: 'hag', npc: this.o.npc, slot: this.o.slot, n: this.o.n, a, ...e }); }
  on(m) { if (this.dead) return; const was = this.g?.mood; this.g = m; if (m.done) return this.close(m); if (m.mood !== was || m.i !== undefined || !this.said) { const L = MOOD_SAY[m.mood]; this.said = L[Math.floor(Math.random() * L.length)]; } this.draw(m.i !== undefined); if (m.bust) this.t = setTimeout(() => this.close(m), 2600); }
  pic(m) { const n = NPC_BY_ID[this.o.npc]; return (this.pics ||= {})[m] ||= moodPic(n.id, n.look, m); }
  draw(shake) {
    const g = this.g, base = this.o.total(0), now = this.o.total(g.bust ? HAGGLE.bust : g.up), edge = !g.bust && g.end > g.up + 1e-6, tea = countItem('dr_makgeolli');
    this.el.replaceChildren(h('div', { class: 'hag-in m' + g.mood }, h('div', { class: 'hag-face' + (shake ? ' go' : '') }, this.pic(g.mood)), h('div', { class: 'hag-r' }, h('p', { class: 'hag-say' }, this.said), h('div', { class: 'hag-val' }, h('small', null, `제값 ${fmt(base)}`), coin(now), h('em', { class: g.bust ? 'bad' : g.up ? 'good' : '' }, g.up || g.bust ? `${g.up < 0 ? '−' : '+'}${Math.abs(Math.round((g.bust ? HAGGLE.bust : g.up) * 100))}%` : '')),
      edge ? h('small', { class: 'hag-edge' }, `아슬아슬합니다! 여기서 악수하면 ${Math.round(HAGGLE.knack * 100)}%를 더 얹습니다.`) : h('small', null, g.bust ? '장사꾼이 토라져 깎인 값에 가져갔습니다.' : '낯빛을 살피며 값을 올리세요. 넘치면 오히려 깎입니다.'),
      g.bust ? null : h('div', { class: 'hag-btns' }, RAISE.map((R, i) => h('button', { class: 'btn small', disabled: !!R.need && (!!g.tea || !tea), onclick: () => this.send('up', { i }) }, R.name, h('small', null, R.need ? (g.tea ? '이미 권했습니다' : `가진 술 ${tea}`) : `+${Math.round(R.up * 1000 * (hasPerk(state.life, 'trade', 2) ? 1.33 : 1)) / 10}%`)))),
      g.bust ? null : h('div', { class: 'hag-end' }, h('button', { class: 'btn ghost', onclick: () => this.close() }, '그만두기'), h('button', { class: 'btn gold', onclick: () => this.send('deal') }, '악수하고 팔기')))));
  }
  close(m) { if (this.dead) return; this.dead = true; clearTimeout(this.t); this.off?.(); this.el.remove(); this.o.onEnd?.(m); }
}

// ---------------------------------------------------------------- 가마터 앞: 무엇을 구웠나 보고 물레에 앉는다
export function clayView(ctx, npcId) {
  return () => {
    const lv = lvOf('clay'), next = POT_IDS.find((k) => POTS[k].lv > lv);
    return h('div', { class: 'cy scroll', 'data-scroll': 'cy' }, h('div', { class: 'cy-top' }, h('i', { html: mark('g_clay') }), h('div', null, h('b', null, `도자기 Lv.${lv} `, h('em', null, rankName(lv))), h('small', null, next ? `다음에 배울 그릇: ${POTS[next].name} (Lv.${POTS[next].lv})` : '모든 그릇을 빚을 수 있습니다.')), h('button', { class: 'btn gold', onclick: () => { const app = ctx.game.app; ctx.close(); openClay(app, { npc: npcId }); } }, '물레 앞에 앉기')),
      h('ol', { class: 'cy-how' }, h('li', null, h('b', null, '물레'), '흙을 손가락으로 밀고 당겨 점선에 맞춥니다.'), h('li', null, h('b', null, '빛깔'), '유약과 무늬를 고릅니다. 레벨이 오르면 늘어납니다.'), h('li', null, h('b', null, '가마'), '풀무를 밟아 불을 알맞은 띠 안에 붙들어 둡니다.')),
      h('div', { class: 'cy-list' }, POT_IDS.map((k) => { const P = POTS[k], no = P.lv > lv; return h('div', { class: no ? 'low' : '' }, h('i', { html: itemIcon(potItem(k)) }), h('b', null, P.name), h('small', null, no ? `Lv.${P.lv}부터` : `찰흙 ${P.clay}`)); })), h('p', { class: 'muted small' }, `됨됨이는 셋입니다: ${POT_Q.slice(1).join(', ')}. 명품은 진상 궤에 올리거나 우리 집에 작품으로 놓을 수 있습니다. 찰흙은 옹기장이에게 사거나 광맥을 캐다 얻습니다.`));
  };
}
