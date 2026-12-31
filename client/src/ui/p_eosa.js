// 암행어사 창: 이번 주의 세 사건 → 수첩(사람 다섯과 결 다섯을 견주는 표, 들은 말, 흔적) → 지목 → 출두·판결 안내
//   규칙은 shared/eosa.js, 들판과 장면은 ../eosa.js, 말은 ../eosatext.js(처음 볼 때 불러온다)
import { EO, TALE8, TALES8, ATTRS, ATTR_IDS, attrName, RANKS, rankOf, PRIZES, eosaPay, weekCases, eosaLeft, msToNextWeek } from '@shared/eosa.js';
import { josa } from '@shared/josa.js';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { eosaGoal } from '../nav.js';
import { folkLook, folkOf, dots } from '../eosa.js';
import { strHash } from '../models/util.js';
import { h, itemTile, confirmDialog } from './dom.js';
import { mark } from './marks.js';
import { facePic } from './portrait.js';
import { attrArt, eyeArt, starArt } from './eosaart.js';
import { rewardChips } from './eosabits.js';
import './eosa.css';

let X = null, view = '', name = null;      // view: '' 표 | 'p번호' 그 사람 | 't' 흔적, name: 지목하는 중 { i, key }
const words = (ctx) => { if (!X) import('../eosatext.js').then((t) => { X = t; ctx.refresh(); }); return X; };
const stars = (n, cls = '') => h('span', { class: 'eo-st ' + cls }, [1, 2, 3].map((i) => h('i', { class: i <= n ? 'on' : '', html: starArt })));
const face = (w, on) => h('i', { class: 'eo-face' + (on ? ' on' : '') }, facePic(folkOf(w.id).cls, folkLook(w), strHash(folkOf(w.id).name)));

export function eosaPanel(ctx, arg) {
  if (typeof arg === 'string' && arg) view = arg; name = null;
  return { title: '암행어사', wide: true, seal: 'g_eosa', render: () => { const e = state.eosa, c = e.cur; words(ctx); if (!X) return h('div', { class: 'empty' }, '수첩을 펼치는 중…'); if (!c) return weekTab(ctx, e); const C = { ...c, T: TALE8[c.t] }; return c.st === 'look' ? (name ? nameTab(ctx, C) : noteTab(ctx, C)) : readyTab(ctx, C); } };
}
const near = (T) => { const p = state.me; return Math.hypot(p.x - T.at[0], p.z - T.at[1]) < EO.near - 1; };
const guideBtn = (ctx, cls = '') => h('button', { class: 'btn ' + cls, onclick: () => { ctx.close(); ctx.game.nav.go(eosaGoal()); } }, '길 안내');

// ---------------------------------------------------------------- 이번 주
function weekTab(ctx, e) {
  const now = serverNow(), ids = weekCases(now), left = eosaLeft(e, now), fresh = eosaLeft(e, now) === EO.per && e.w && !e.d.some(Boolean), days = Math.ceil(msToNextWeek(now) / 3600000), r = rankOf(e.pt), next = PRIZES[e.pz], up = RANKS[r + 1];
  const low = state.me.lv < EO.lv, no = low || !(EO.quest in state.quests.active || state.quests.done.includes(EO.quest)), nth = e.d.filter(Boolean).length;
  return h('div', { class: 'two eo-week' },
    h('div', { class: 'eo-cases' }, ids.map((id, k) => { const T = TALE8[id], g = (fresh ? 0 : e.d[k]) || 0, K = X.CASES[id]; return h('article', { class: 'eo-case' + (g ? ' did' : '') }, h('header', null, h('small', null, T.town), g ? stars(g) : e.best[id] ? h('small', { class: 'eo-old' }, '지난 솜씨', stars(e.best[id])) : null), h('h3', null, T.name), h('p', null, g ? X.fill(K[e.way[id] || 'a'], '범인').split('. ')[0].replace(/\.?$/, '.') : K.open),
      g ? h('em', null, '이번 주에 풀었습니다') : h('button', { class: 'btn primary', disabled: no, onclick: () => { view = ''; net.send({ t: 'eosa', a: 'start', k }); } }, '사건 맡기')); })),
    h('div', { class: 'side eo-me' }, h('div', { class: 'eo-rank' }, h('i', { html: mark('g_eosa') }), h('div', null, h('b', null, RANKS[r][1]), h('small', null, up ? `공적 ${e.pt} · ${up[1]}까지 ${up[0] - e.pt}` : `공적 ${e.pt}`))),
      no ? h('p', { class: 'eo-lock' }, low ? `레벨 ${EO.lv}부터 할 수 있습니다.` : '범골 비무장의 우렁 별감에게서 ‘해진 도포 한 벌’ 임무를 받으면 시작할 수 있습니다.') : h('p', null, left ? '정체를 숨기고 다섯 사람에게 묻고 흔적을 살펴 범인을 가려내세요. 범인은 사람마다 다릅니다.' : '이번 주의 사건을 모두 풀었습니다.'),
      left ? h('div', { class: 'eo-pay' }, h('small', null, nth ? '다음 사건의 상(별 셋)' : '이번 주 첫 사건의 상(별 셋)'), rewardChips(eosaPay(state.me.lv, 3, nth, 'a'), true)) : null,
      next ? h('div', { class: 'eo-next' }, itemTile({ id: next[1], n: 1 }, { cls: 'mini' }), h('span', null, h('b', null, next[2]), h('small', null, `공적 ${next[0]}에 받습니다`))) : h('div', { class: 'eo-next' }, h('span', null, h('b', null, '어사의 옷을 모두 받았습니다'))),
      h('small', { class: 'eo-when' }, `새 사건까지 ${days > 48 ? `${Math.floor(days / 24)}일` : `${days}시간`} · 여태 푼 사건 ${e.n} · 여덟 이야기 가운데 ${TALES8.filter((t) => e.best[t.id]).length}`)));
}

// ---------------------------------------------------------------- 수첩
// 사람 i 의 결 a. 신·옷·키는 보면 알고, 손과 냄새는 붓을 건네야 안다
const valOf = (C, i, a) => (ATTRS[a].see ? C.who[i].a[a] : C.got.find((r) => r.key === 'h' + i)?.[a]);
const traceOf = (C, a) => C.got.find((r) => r.k === 'trace' && r.a === a);
function noteTab(ctx, C) {
  const T = C.T, clues = C.got.filter((r) => r.k === 'trace').length, pick = (v) => { view = v; ctx.refresh(); }, i = view[0] === 'p' ? +view[1] : -1;
  const head = h('header', { class: 'eo-head' }, h('div', null, h('b', null, T.name), h('small', null, `${X.CASES[T.id].task}을 찾습니다`)), h('span', null, h('small', null, C.left ? `남은 때 ${C.left}` : '날이 저물었습니다'), dots(C.left, EO.steps, 'sun')), h('span', { class: C.wary >= EO.wary ? 'hot' : '' }, h('small', null, '눈치'), dots(C.wary, EO.bolt, 'eye' + (C.wary >= EO.wary ? ' hot' : ''), eyeArt)));
  const cell = (n, a) => { const v = valOf(C, n, a), t = traceOf(C, a); return h('td', { class: v === undefined ? 'q' : t ? (t.v === v ? 'ok' : 'no') : '', html: attrArt(a, v ?? -1), title: v === undefined ? '아직 모릅니다' : attrName(a, v) }); };
  const table = h('table', { class: 'eo-grid' }, h('thead', null, h('tr', null, h('th', null), ATTR_IDS.map((a) => h('th', null, ATTRS[a].name)))),
    h('tbody', null, h('tr', { class: 'eo-tr' + (view === 't' ? ' on' : ''), onclick: () => pick('t') }, h('th', null, h('i', { class: 'eo-lamp-ic', html: mark('g_eosa') }), h('span', null, '흔적', h('small', null, `${clues}/4`))), ATTR_IDS.map((a) => { const t = traceOf(C, a), has = T.tr.some((x) => x.a === a); return h('td', { class: t ? 'have' : has ? 'q' : 'none', html: t ? attrArt(a, t.v) : has ? attrArt(a, -1) : '' }); })),
      C.who.map((w, n) => h('tr', { class: view === 'p' + n ? 'on' : '', onclick: () => pick('p' + n) }, h('th', null, face(w), h('span', null, folkOf(w.id).name)), ATTR_IDS.map((a) => cell(n, a))))));
  return h('div', { class: 'two eo-note' }, h('div', { class: 'eo-tab' }, table), h('div', { class: 'eo-right' }, head, h('div', { class: 'side scroll', 'data-scroll': 'eo' }, i >= 0 ? person(ctx, C, i) : view === 't' ? clue(ctx, C) : heard(C)),
    h('footer', { class: 'eo-foot' }, h('button', { class: 'btn small ghost', onclick: async () => { if (await confirmDialog({ title: '사건에서 손을 뗄까요?', text: '모은 말과 흔적이 사라집니다. 이번 주 안에 다시 맡을 수 있지만 범인은 그대로입니다.', ok: '손을 뗀다', danger: true })) net.send({ t: 'eosa', a: 'drop' }); } }, '손 떼기'), h('span', { class: 'grow' }), near(T) ? null : guideBtn(ctx), h('button', { class: 'btn primary', disabled: !C.got.length, onclick: () => { name = { i: i >= 0 ? i : -1, key: '' }; ctx.refresh(); } }, '범인 지목'))));
}
const saying = (C, r, who) => h('li', { class: r.nerv === 1 ? 'hot' : '' }, who ? h('b', null, folkOf(C.who[+r.key[1]].id).name) : null, h('span', null, X.memoOf(C, r)), r.nerv === 1 ? h('em', null, r.own ? '털어놓음' : '눈을 피함') : r.nerv === 0 ? h('em', { class: 'calm' }, '떳떳함') : null);
const TALK = { a: '그날 밤', s: '본 것', h: '손과 냄새' };
function heard(C) {
  const list = C.got.filter((r) => r.k !== 'trace' && !(r.key[0] === r.key[0].toLowerCase() && C.got.some((o) => o.key === r.key[0].toUpperCase() + r.key[1])));
  if (!C.got.length) return [h('h4', null, '사건'), h('p', null, X.CASES[C.T.id].open), h('h4', null, '이렇게 풀어 갑니다'), h('ul', { class: 'eo-how' }, h('li', null, '흔적은 거짓말을 하지 않습니다. 흔적의 결을 모두 지닌 사람은 한 사람뿐입니다.'), h('li', null, '손과 냄새는 붓을 건네 보아야 압니다.'), h('li', null, '범인은 거짓말을 합니다. 거짓말을 깨는 증거를 내밀면 별 셋입니다.'), h('li', null, '자꾸 캐물으면 눈치를 채고 산적이 더 모입니다.'))];
  return [h('h4', null, '들은 말'), list.length ? h('ul', { class: 'eo-heard' }, list.map((r) => saying(C, r, true))) : h('p', { class: 'eo-none' }, '아직 아무에게도 묻지 않았습니다.')];
}
function person(ctx, C, i) {
  const w = C.who[i], f = folkOf(w.id), got = (q) => C.got.find((r) => r.key === q.toUpperCase() + i) || C.got.find((r) => r.key === q + i), fit = ATTR_IDS.filter((a) => traceOf(C, a) && valOf(C, i, a) === traceOf(C, a).v).length, bad = ATTR_IDS.filter((a) => traceOf(C, a) && valOf(C, i, a) !== undefined && valOf(C, i, a) !== traceOf(C, a).v).length;
  return [h('div', { class: 'eo-who' }, face(w, true), h('div', null, h('b', null, f.name), h('small', null, f.job), fit + bad ? h('small', { class: bad ? 'no' : 'ok' }, bad ? `흔적과 어긋나는 데가 ${bad}곳` : `흔적과 맞는 데가 ${fit}곳`) : null)),
    h('ul', { class: 'eo-qa' }, ['a', 's', 'h'].map((q) => { const r = got(q); return h('li', { class: r ? (r.nerv === 1 ? 'hot' : '') : 'none' }, h('small', null, TALK[q]), h('span', null, r ? X.memoOf(C, r) : '아직 묻지 않았다'), r?.nerv === 1 ? h('em', null, r.own ? '털어놓음' : '눈을 피함') : r?.nerv === 0 ? h('em', { class: 'calm' }, '떳떳함') : null); })),
    h('button', { class: 'btn small', onclick: () => { ctx.close(); ctx.game.nav.go(ctx.game.app.eosa.spot('p', i)); } }, `${josa(f.name, '을')} 찾아가기`)];
}
function clue(ctx, C) {
  return [h('h4', null, '네 가지 흔적'), h('ul', { class: 'eo-clues' }, C.T.tr.map((t, n) => { const r = C.got.find((x) => x.key === 't' + n); return h('li', { class: r ? '' : 'none' }, h('i', { html: attrArt(t.a, r ? r.v : -1) }), h('span', null, h('b', null, t.name), h('small', null, r ? attrName(r.a, r.v) : '아직 비춰 보지 않았다')), r ? null : h('button', { class: 'btn small', onclick: () => { ctx.close(); ctx.game.nav.go(ctx.game.app.eosa.spot('t', n)); } }, '가기')); }))];
}

// ---------------------------------------------------------------- 지목: 사람과 증거
function nameTab(ctx, C) {
  const here = near(C.T), N = name, ev = C.got.filter((r) => !(r.key[0] === r.key[0].toLowerCase() && 'as'.includes(r.key[0]) && C.got.some((o) => o.key === r.key[0].toUpperCase() + r.key[1])));
  const label = (r) => (r.k === 'trace' ? [h('i', { html: attrArt(r.a, r.v) }), h('span', null, h('b', null, C.T.tr[+r.key[1]].name), h('small', null, attrName(r.a, r.v)))] : [face(C.who[+r.key[1]]), h('span', null, h('b', null, `${folkOf(C.who[+r.key[1]].id).name}의 말`), h('small', null, X.memoOf(C, r)))]);
  return h('div', { class: 'eo-name' }, h('h4', null, '누가 범인입니까?'), h('div', { class: 'eo-five' }, C.who.map((w, i) => h('button', { class: N.i === i ? 'on' : '', onclick: () => { N.i = i; ctx.refresh(); } }, face(w, N.i === i), h('span', null, folkOf(w.id).name)))),
    h('h4', null, '무엇을 내밀겠습니까?', h('small', null, '범인의 거짓말을 깨는 증거라면 발뺌하지 못합니다')), h('div', { class: 'eo-evs scroll', 'data-scroll': 'ev' }, ev.map((r) => h('button', { class: N.key === r.key ? 'on' : '', onclick: () => { N.key = r.key; ctx.refresh(); } }, label(r)))),
    h('footer', { class: 'eo-foot' }, h('button', { class: 'btn', onclick: () => { name = null; ctx.refresh(); } }, '더 살핀다'), h('span', { class: 'grow' }, here ? '' : h('small', null, '사건이 벌어진 자리에서 지목할 수 있습니다')), here ? null : guideBtn(ctx),
      h('button', { class: 'btn primary', disabled: !here || N.i < 0 || !N.key, onclick: () => { net.send({ t: 'eosa', a: 'name', i: N.i, key: N.key }); } }, N.i >= 0 ? `${josa(folkOf(C.who[N.i].id).name, '을')} 지목한다` : '지목한다')));
}

// ---------------------------------------------------------------- 출두할 때, 판결할 때
function readyTab(ctx, C) {
  const raid = C.st === 'raid', here = near(C.T), w = C.who[C.i];
  return h('div', { class: 'eo-ready' }, h('div', { class: 'eo-big' }, face(w, true)), h('div', null, h('small', null, C.T.name), h('h3', null, raid ? '출두할 때입니다' : '판결할 때입니다'), h('p', null, raid ? `${josa(folkOf(w.id).name, '을')} 지목했습니다. 산적들이 몰려오기 전에 그 자리에서 마패를 들고 출두하세요. 쓰러져도 다시 출두할 수 있습니다.` : '산적은 모두 잡혔습니다. 그 자리로 가서 범인의 벌을 정하세요.'),
    h('div', { class: 'eo-go' }, here ? h('button', { class: 'btn primary', onclick: () => { ctx.close(); ctx.game.app.eosa[raid ? 'confront' : 'sentence'](); } }, raid ? '출두한다' : '판결한다') : guideBtn(ctx, 'primary'))));
}
