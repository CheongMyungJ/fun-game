// 짐터 창: 어디로 무엇을 싣고 어느 길로 갈지 고르고, 소와 수레를 돌보고, 상단의 등급을 본다. 다 왔을 때의 정산(vanEnd)도 여기 있다
import './talk.css';
import './night.css';
import '../van/van.css';
import { VAN, RANKS, OXEN, OX_IDS, BOND, TRAITS, STOPS, ROUTE, LANDS, DEPOTS, rankOf, bondOf, outOf, wayOf, dealOf, goodOf, condWord, vanCode, trotSec } from '@shared/caravan.js';
import { LANDS as MAPS } from '@shared/world.js';
import { dayKey } from '@shared/day.js';
import { josa } from '@shared/josa.js';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { createVan } from '../models/ox.js';
import { h, fmt } from './dom.js';
import { uiIcon } from './icons.js';
import { goodIcon, traitIcon } from './goodsicons.js';
import { getMapCanvas, worldToMap } from './mapimage.js';
import { textInput } from './p_friends.js';
import { Studio, makeRenderer } from './studio.js';
import { typing } from './typing.js';
import { condColor } from '../van/hud.js';

const one = (a) => a[Math.floor(Math.random() * a.length)];
const TALK = ['어디로 갈 참이오? 큰길은 순하고, 샛길은 산적이 있는 대신 웃돈이 붙지.', '짐은 성하게 닿아야 제값이오. 급하다고 몰아치면 다 깨져요.', '깨지는 짐은 돌을 피하고, 젖는 짐은 거적을 덮으시오.', '소한테 맡기면 느려도 짐은 성하오. 제때 닿으면 웃돈을 얹어 드리지.', '귀한 짐은 소문이 먼저 갑디다. 산적이 냄새를 맡아요.'];
const tag = (k) => h('span', { class: 'tr ' + k }, h('i', { html: traitIcon(k) }), TRAITS[k].short);
const left = () => { const v = state.van; return Math.max(0, VAN.paid - (v.day === dayKey(serverNow()) ? v.d : 0)); };
const creditBar = (c, note) => { const r = rankOf(c), a = RANKS[r].need, b = RANKS[r + 1]?.need; return h('div', { class: 'vk-cr' }, h('p', null, h('b', null, RANKS[r].name), h('span', null, b ? `신용 ${fmt(c)} / ${fmt(b)}` : `신용 ${fmt(c)}`)), h('u', null, h('i', { style: { width: (b ? (c - a) / (b - a) : 1) * 100 + '%' } })), note || null); };

// 땅 지도에 길 둘을 그린다. 고른 길은 굵게
function routeMap(id, from, wild) {
  const L = MAPS[STOPS[from].land], base = getMapCanvas(L), W = 420, H = 300, cv = h('canvas', { width: W, height: H }), g = cv.getContext('2d'), ways = [0, 1].map((k) => wayOf(id, from, k).p.map(([x, z]) => worldToMap(x, z, 1, L)));
  const X = ways.flat().map((p) => p[0]), Y = ways.flat().map((p) => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), k = Math.min((W - 84) / (x1 - x0 + 1e-4), (H - 96) / (y1 - y0 + 1e-4), W / 0.3), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, P = ([x, y]) => [W / 2 + (x - cx) * k, H / 2 + 6 + (y - cy) * k];
  g.imageSmoothingQuality = 'high'; const [ox, oy] = P([0, 0]); g.drawImage(base, ox, oy, k, k); g.fillStyle = 'rgba(10, 16, 30, 0.2)'; g.fillRect(0, 0, W, H); g.lineJoin = g.lineCap = 'round';
  const line = (p, c, w, dash) => { g.setLineDash(dash || []); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach((q, i) => { const [x, y] = P(q); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.setLineDash([]); };
  for (const q of wild ? [0, 1] : [1, 0]) { const on = q === (wild ? 1 : 0); line(ways[q], 'rgba(12, 18, 32, 0.8)', on ? 11 : 7); line(ways[q], q ? (on ? '#ff8a4a' : 'rgba(255, 150, 100, 0.55)') : on ? '#ffd66e' : 'rgba(255, 226, 150, 0.6)', on ? 6 : 3, on ? null : [9, 9]); }
  const R = ROUTE[id], to = R.a === from ? R.b : R.a; g.font = '700 23px "Tiger Hill Sans", sans-serif'; g.textAlign = 'center';
  for (const [q, s, c] of [[ways[0][0], from, '#fff'], [ways[0].at(-1), to, '#ffd66e']]) { const [x, y] = P(q); g.fillStyle = c; g.strokeStyle = '#121a2c'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 9, 0, 7); g.stroke(); g.fill(); const n = STOPS[s].name, w = g.measureText(n).width / 2 + 8, tx = Math.min(W - w, Math.max(w, x)), ty = y > H / 2 ? Math.min(H - 10, y + 34) : Math.max(24, y - 19); g.lineWidth = 6; g.strokeText(n, tx, ty); g.fillText(n, tx, ty); }
  return cv;
}

// 내 소와 수레. 옆으로 밀면 돌려 볼 수 있다
class CartView {
  constructor() {
    this.el = h('div', { class: 'dv' }); this.spin = 0; this.key = ''; try { this.r = makeRenderer(); } catch { this.r = null; return; } this.el.appendChild(this.r.domElement); this.studio = new Studio(24); let id = null, x = 0; const el = this.el, up = (e) => { if (e.pointerId === id) id = null; };
    el.addEventListener('pointerdown', (e) => { id = e.pointerId; x = e.clientX; el.setPointerCapture?.(id); }); el.addEventListener('pointermove', (e) => { if (e.pointerId === id) { this.spin += (e.clientX - x) * 0.012; x = e.clientX; } }); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); this.last = performance.now(); this.idle = 1.5; this.frame = this.frame.bind(this); this.raf = requestAnimationFrame(this.frame);
  }
  show(look) { if (!this.r || look === this.key) return; this.key = look; if (this.m) this.m.restyle(look); else { this.m = createVan(look); this.studio.scene.add(this.m.group); } }
  frame(now) {
    if (this.dead) return; this.raf = requestAnimationFrame(this.frame); if (now - this.last < 28 || !this.m || !this.el.isConnected) return; const dt = Math.min(0.06, (now - this.last) / 1000), w = this.el.clientWidth, y = this.el.clientHeight; this.last = now; if (w < 8 || y < 8) return;
    if (this.w !== w || this.hh !== y) { this.w = w; this.hh = y; this.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); this.r.setSize(w, y, false); } if ((this.idle -= dt) <= 0) { this.idle = 6 + Math.random() * 5; this.m.play(Math.random() < 0.5 ? 'shake' : 'moo', 1.1); }
    const a = 0.95 + this.spin; this.m.update(dt, null); this.m.group.rotation.y = a; this.m.group.position.set(-Math.sin(a) * 1.05, 0, -Math.cos(a) * 1.05); this.studio.aim(1.05, Math.max(3.4, 5.4 / (w / y)), w / y, 0.8); this.studio.render(this.r);
  }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.m?.dispose(); if (this.r) { this.r.dispose(); this.r.forceContextLoss?.(); this.r = null; } this.el.remove(); }
}

export function vanPanel(ctx, arg) {
  const D = DEPOTS[arg | 0], g = ctx.game.app, T = typing(); if (!D) return null; const s = D.s, S = STOPS[s], outs = outOf(s); let tab = 'go', to = outs[0], wild = 0, view = null, naming = false, fresh = true; let load = [], line = one(TALK);
  // 이 짐터에서 떠나는 길이 여럿이면 가까운 쪽부터 고른다
  { const near = outs.find((o) => { const p = wayOf(o.id, s, 0).p[0]; return Math.hypot(p[0] - D.x, p[1] - D.z) < 14; }); if (near) to = near; } g.caravan.tip();
  const slots = () => RANKS[rankOf(state.van.c)].slots, deal = (id) => dealOf(id, to.id, s, wild), put = (id) => { if (load.length < slots()) { load.push(id); g.sfx.play('nmPop'); } else ctx.notice('짐칸이 다 찼습니다. 아래 짐을 누르면 내립니다.', 'info'); ctx.refresh(); };
  const say = (t) => { line = t; ctx.refresh(); };
  function goView() {
    const n = slots(), sum = load.reduce((a, id) => { const q = deal(id); a.cost += q.cost; a.gain += q.gain; return a; }, { cost: 0, gain: 0 }), L = LANDS[S.land], len = [0, 1].map((k) => Math.round(wayOf(to.id, s, k).len)), poor = state.me.gold < sum.cost, low = state.me.lv < L.foe[0] - 2;
    return [h('div', { class: 'vk-go' },
      h('div', { class: 'vk-l' }, outs.length > 1 ? h('div', { class: 'vk-to' }, outs.map((o) => h('button', { class: o === to ? 'on' : '', onclick: () => { to = o; g.sfx.play('ui'); ctx.refresh(); } }, STOPS[o.to].name, h('small', null, `${Math.round(wayOf(o.id, s, 0).len)}m`)))) : null,
        h('div', { class: 'vk-map' }, routeMap(to.id, s, wild)),
        h('div', { class: 'vk-way' }, h('button', { class: wild ? '' : 'on', onclick: () => { wild = 0; g.sfx.play('ui'); ctx.refresh(); } }, `큰길 ${len[0]}m`, h('small', null, '산적이 드물다')), h('button', { class: 'wild' + (wild ? ' on' : ''), onclick: () => { wild = 1; g.sfx.play('ui'); say('샛길이라… 좋소. 값은 넉넉히 치르리다. 칼은 꼭 챙기시오.'); } }, `샛길 ${len[1]}m`, h('small', null, `${L.who} · 웃돈 ${Math.round((VAN.wild - 1) * 100)}%`)))),
      h('div', { class: 'vk-r' }, S.goods.map((q) => { const d = deal(q.id), c = load.filter((x) => x === q.id).length; return h('button', { class: 'vk-g', onclick: () => put(q.id) }, h('i', { html: goodIcon(q.id) }), h('span', null, h('b', null, q.name), tag(q.k), h('small', null, TRAITS[q.k].tip)), h('span', { class: 'pr' }, h('b', null, `+${fmt(d.gain)}`), `짐값 ${fmt(d.cost)}`), h('u', null, c ? c : '+')); }),
        h('div', { class: 'vk-slots' }, Array.from({ length: n }, (_, i) => { const id = load[i]; return id ? h('button', { class: 'full', 'aria-label': goodOf(id).name + ' 내리기', html: goodIcon(id), onclick: () => { load.splice(i, 1); g.sfx.play('ui'); ctx.refresh(); } }) : h('button', { disabled: true }); })),
        h('div', { class: 'vk-foot' }, h('p', null, load.length ? [`짐값 `, h('b', null, `${fmt(sum.cost)}냥`), ` · 성하게 닿으면 `, h('b', { class: 'good' }, `+${fmt(sum.gain)}냥`)] : `짐칸 ${n}개를 채우세요`, h('br'), low ? h('b', { style: { color: '#ff9d8a' } }, `이 땅의 ${josa(L.who, '은')} Lv.${L.foe[0]}부터입니다`) : left() ? `오늘 신용이 쌓이는 길 ${left()}번 남음` : '오늘 신용은 다 쌓았습니다. 삯만 받습니다'), h('button', { class: 'btn gold', disabled: !load.length || poor, onclick: () => { g.sfx.play('ui'); net.send({ t: 'van', a: 'go', s, id: to.id, wild, load }); } }, poor ? '돈 모자람' : '떠나기'))))];
  }
  function oxView() {
    const v = state.van, r = rankOf(v.c), b = bondOf(v.b); if (!view) view = new CartView(); view.show(vanCode(v, v.trip?.load || [{ id: S.goods[0].id }, { id: S.goods[1].id }]));
    const input = naming && textInput({ maxlength: VAN.nameMax, value: v.name, placeholder: '소 이름', enterkeyhint: 'done' }, () => save()), save = () => { const n = input.value.trim(); naming = false; if (n && n !== v.name) net.send({ t: 'van', a: 'name', n }); ctx.refresh(); };
    return h('div', { class: 'vk-ox' }, h('div', { class: 'vk-view' }, view.el), h('div', { class: 'vk-r' }, h('div', { class: 'hz-name' }, naming ? [input, h('button', { class: 'btn small gold', onclick: save }, '정하기')] : [h('h3', null, v.name), h('button', { class: 'btn small', onclick: () => { naming = true; ctx.refresh(); } }, '이름 바꾸기')]),
      h('div', { class: 'vk-bond' }, BOND.slice(1).map((_, i) => h('i', { class: i < b ? 'on' : '', html: uiIcon('heart') }))), h('p', null, `${josa(v.name, '이')} 기운을 내어 달리는 시간 ${trotSec(v.b).toFixed(1)}초.`, h('br'), b < BOND.length - 1 ? `길을 ${BOND[b + 1] - v.b}번 더 함께하면 더 오래 달립니다.` : '눈빛만 보아도 통하는 사이입니다.'),
      h('div', { class: 'vk-oxs' }, OX_IDS.map((k) => h('button', { class: k === v.ox ? 'on' : '', disabled: OXEN[k].rank > r, onclick: () => { g.sfx.play('moo'); net.send({ t: 'van', a: 'ox', k }); } }, OXEN[k].name, h('small', null, OXEN[k].rank > r ? `${RANKS[OXEN[k].rank].name}부터` : { nureong: '순하고 힘세다', geomjeong: '밤길도 겁내지 않는다', huin: '눈처럼 희다', chik: '산적이 움찔한다' }[k])))), h('p', null, RANKS[r].up + '.')));
  }
  function rankView() { const v = state.van, r = rankOf(v.c); requestAnimationFrame(() => document.querySelector('.vk-rank.now')?.scrollIntoView({ block: 'nearest' })); return [creditBar(v.c), h('div', { class: 'nk-list scroll', 'data-scroll': 'vr' }, RANKS.map((q, i) => h('div', { class: 'vk-rank' + (i < r ? ' done' : i === r ? ' done now' : ' lock') }, h('i', null, i + 1), h('span', null, h('b', null, q.name), h('small', null, q.up)), h('em', null, i > r ? `신용 ${fmt(q.need)}` : `짐칸 ${q.slots}`)))), h('div', { class: 'nk-foot' }, h('span', null, `다녀온 길 ${fmt(v.n)}번`), h('em', null, v.far ? `가장 많이 번 길 ${fmt(v.far)}냥` : '아직 다녀온 길이 없습니다'))]; }
  function tripView() { const t = state.van.trip, R = ROUTE[t.id], end = R.a === t.from ? R.b : R.a; return h('div', { class: 'vk-trip' }, h('h3', null, `${STOPS[t.from].name}에서 ${STOPS[end].name}까지`), h('p', null, '길에 세워 둔 수레가 기다리고 있습니다. 짐은 그대로 있습니다.'), h('div', { class: 'vn-load' }, t.load.map((q) => h('div', { class: 'vl', style: { '--c': condColor(q.c), '--p': q.c / 100 } }, h('i', { html: goodIcon(q.id) }), q.c < 100 ? h('b', null, Math.round(q.c)) : null))), h('div', { class: 'row2' }, h('button', { class: 'btn', onclick: () => { g.sfx.play('ui'); net.send({ t: 'van', a: 'quit' }); } }, `그만두기 (짐값 ${Math.round(VAN.quit * 100)}% 받기)`), h('button', { class: 'btn gold', onclick: () => { ctx.close(); g.caravan.back(); } }, '수레로 가기'))); }
  return {
    bare: true, title: '짐터',
    render() {
      load = load.slice(0, slots()); T.say(line); const f = fresh; fresh = false; const trip = !!state.van.trip, tabs = [['go', trip ? '가던 길' : '길 떠나기'], ['ox', '소와 수레'], ['rank', '상단']];
      return h('div', { class: 'tk nk vk' + (f ? ' fresh' : '') }, h('div', { class: 'tk-tap', onclick: T.finish }), h('button', { class: 'nk-x', 'aria-label': '닫기', html: uiIcon('close'), onclick: ctx.close }), h('div', { class: 'nk-side' }, h('div', { class: 'nk-head' }, h('div', { class: 'vk-tabs' }, tabs.map(([id, n]) => h('button', { class: id === tab ? 'on' : '', onclick: () => { tab = id; naming = false; g.sfx.play('ui'); ctx.refresh(); } }, n))), h('small', null, `${fmt(state.me.gold)}냥`)), tab === 'go' ? (trip ? tripView() : goView()) : tab === 'ox' ? oxView() : rankView()),
        h('div', { class: 'tk-box nk-box', onclick: T.finish }, h('div', { class: 'tk-name' }, h('b', null, S.who), h('small', null, S.name + ' 짐터지기')), T.el, T.more));
    },
    onEvent(ev, m) { if (ev === 'van' && ['set', 'quit', 'end', 'fail'].includes(m.s)) ctx.refresh(); },
    destroy() { T.stop(); view?.destroy(); view = null; },
  };
}

// 다 왔을 때의 정산
export function vanEndPanel(ctx, m) {
  if (!m?.rows) return null; const up = m.now > m.was ? RANKS[m.now] : null, whole = m.rows.length && m.rows.every((r) => r.c >= 95), net_ = m.gold - m.cost, c = state.van.c; let bar = null;
  const again = DEPOTS.findIndex((d) => d.s === m.to && Math.hypot(d.x - state.me.x, d.z - state.me.z) < 40);
  return {
    bare: true, title: '정산',
    render() {
      bar = creditBar(up ? c : Math.max(RANKS[m.now].need, c - (m.c || 0))); if (!up) setTimeout(() => { const i = bar?.querySelector('u i'), a = RANKS[m.now].need, b = RANKS[m.now + 1]?.need; if (i) { i.style.width = (b ? (c - a) / (b - a) : 1) * 100 + '%'; bar.querySelector('span').textContent = b ? `신용 ${fmt(c)} / ${fmt(b)}` : `신용 ${fmt(c)}`; } }, 700);
      return h('div', { class: 've' }, h('div', { class: 've-in' }, h('div', { class: 've-h' }, h('b', null, STOPS[m.to].name), h('small', null, `${m.from ? STOPS[m.from].name + '에서 ' : ''}${m.wild ? '샛길로 ' : ''}실어 온 짐`), h('div', { class: 've-tags' }, m.wild ? h('i', { class: 'w' }, '샛길') : null, m.soon ? h('i', { class: 't' }, '제때') : null, whole ? h('i', null, '온전') : null)),
        h('div', { class: 've-rows' }, m.rows.map((r, i) => h('div', { class: 've-row', style: { animationDelay: 0.08 * i + 's' } }, h('i', { html: goodIcon(r.id) }), h('span', null, goodOf(r.id).name, h('small', { style: { color: condColor(r.c) } }, `${condWord(r.c)} ${Math.round(r.c)}`)), h('b', null, fmt(r.g))))),
        h('div', { class: 've-sum' }, h('span', null, '받은 값', h('b', null, fmt(m.gold))), h('span', null, '남은 돈', h('b', { class: net_ >= 0 ? 'g' : '' }, (net_ >= 0 ? '+' : '') + fmt(net_))), m.xp ? h('span', null, '경험치', h('b', null, '+' + fmt(m.xp))) : null, m.c ? h('span', null, '신용', h('b', null, '+' + m.c)) : null, bar),
        up ? h('p', { class: 've-up' }, h('b', null, `${up.name}${josa(up.name, '이').slice(up.name.length)} 되었습니다!`), ` ${up.up}.`) : null,
        h('p', { class: 've-note' }, [m.best ? '지금까지 가장 많이 번 길입니다.' : '', m.mates?.length ? `${m.mates.join(', ')}에게도 호위 삯이 돌아갔습니다.` : '', m.paid ? (m.left ? `오늘 신용이 쌓이는 길이 ${m.left}번 남았습니다.` : '오늘 신용은 다 쌓았습니다.') : '오늘 몫을 넘긴 길이라 신용과 경험치는 없습니다.'].filter(Boolean).join(' ')),
        h('div', { class: 've-bs' }, h('button', { class: 'btn', onclick: ctx.close }, '닫기'), again >= 0 ? h('button', { class: 'btn gold', onclick: () => ctx.open('van', again) }, '여기서 또 떠나기') : null)));
    },
  };
}
