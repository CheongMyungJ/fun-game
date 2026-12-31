// 문파 마을의 창들: 짓기와 재료 보태기, 오늘의 몫과 공로, 야습, 문장, 마을 이야기 · 대장간에서 만들기(vilWork) · 야습이 끝난 뒤(vilEnd)
import '../gv/gv.css';
import {
  BLD, BLD_IDS, BLD_MAX, RANKS_V, KINDS, NEED_KEYS, planWhy, costOf, doneOf, levelOf, rankOfVil, worthOf, shareOf, MERIT, GOODS_V, BEATS, shareOfDay, hasShare, RAID, LANES, nightOf, isBossNight, raidPlan, isHot, HOT, isYagan,
  MARKS_V, CLOTHS, INKS, okMark, beanStart, heartMax, gateMax, wakeSec, roars, VIL,
} from '@shared/gvil.js';
import { ITEMS } from '@shared/items.js';
import { FURN } from '@shared/home.js';
import { MONSTERS } from '@shared/monsters.js';
import { CLASSES } from '@shared/classes.js';
import { dayKey } from '@shared/daily.js';
import { josa } from '@shared/josa.js';
import { state, serverNow, countItem } from '../state.js';
import { net } from '../net.js';
import { h, fmt, bar, coin, tabs, confirmDialog, itemTile } from './dom.js';
import { itemIcon, uiIcon } from './icons.js';
import { mark } from './marks.js';
import { monPic, furnPic } from './portrait.js';
import { ago } from './p_friends.js';
import { craftView, costumeMirror } from './craft.js';
import { buildingPic } from '../gv/thumb.js';
import { markSvg, flagTexture } from '../gv/emblem.js';
import { GV_PIC } from '../gv/hud.js';
import { TUG, ROPE, villageOf, tugPrize, msToNextWeek } from '@shared/tug.js';
import { ropeBar, ropeNow, foeForce, foeName } from '../gv/tug.js';

const send = (a, o) => net.send({ t: 'gv', a, ...o }), LV = ['', '첫째 급', '둘째 급', '셋째 급'];
const today = () => { const g = state.gv; return g.day === dayKey(serverNow()) ? g : { ...g, k: 0, s: 0, r: 0, t: 0, b: {} }; };
const things = (l) => l.map((q) => h('span', { class: 'dl-it' }, h('i', { html: itemIcon(q.id) }), `${ITEMS[q.id].name}${q.n > 1 ? ` ×${q.n}` : ''}`));
const KIND_IC = { w: 'pine_log', s: 'iron_ore', f: 'ssuk' };
const kindIcon = (k) => (k === 'm' ? uiIcon('coin') : k === 'k' ? mark('fist') : itemIcon(KIND_IC[k]));
// 지금 볼 마을: 들어와 있으면 그 마을, 아니면 우리 문파의 마을
const vilNow = () => (state.run?.gv ? state.run.v : state.guild?.vil || null);
// 몫이 남았는가(길잡이와 단추의 점)
export const vilShareReady = () => !!state.guild?.vil && (hasShare(state.guild.vil) && !today().s || !!state.tug?.owe);
export const vilLeft = () => ({ share: vilShareReady() ? 1 : 0, beat: state.guild?.vil?.on && state.guild.vil.on.got.k < state.guild.vil.on.need.k ? Math.max(0, BEATS.day - today().k) : 0, raid: levelOf(state.guild?.vil, 'hall') ? Math.max(0, MERIT.day - today().r) : 0 });
export const goVil = (id) => send('go', id === undefined ? null : { id });

export function vilPanel(ctx, arg) {
  const app = ctx.game?.app; let tab = arg === 'raid' ? 'raid' : arg === 'daily' ? 'daily' : arg === 'tug' ? 'tug' : 'build', sel = null, giving = false, pick = {}, gold = 0, em = null, st = 0;
  const inside = () => !!state.run?.gv, mine = () => !!state.guild && vilNow()?.id === state.guild.id, officer = () => mine() && state.guild.me >= 1, calm = () => !state.run?.raid;
  const need = () => { const v = vilNow(); return v?.on; };

  // ---------------------------------------------------------- 짓기
  function build() {
    const V = vilNow(), on = V.on, id = sel && BLD[sel] ? sel : (sel = on?.id || BLD_IDS.find((k) => !planWhy(V, k)) || 'hall'), B = BLD[id], lv = levelOf(V, id), here = on?.id === id;
    if (giving && here && mine()) return give();
    giving = false; const next = Math.min(BLD_MAX, lv + 1), c = lv < BLD_MAX ? (here ? on.need : costOf(id, next, V.sz)) : null, why = here ? '' : planWhy(V, id);
    const cards = h('div', { class: 'gw-grid scroll', 'data-scroll': 'gwb' }, BLD_IDS.map((k) => { const l = levelOf(V, k), w = V.on?.id === k; return h('button', { class: 'gw-b' + (k === id ? ' on' : '') + (l ? '' : ' no') + (w ? ' work' : ''), onclick: () => { sel = k; giving = false; app?.sfx.play('ui'); ctx.refresh(); } }, buildingPic(k, l || 1), h('b', null, BLD[k].name), w ? h('u', null, h('i', { style: { width: doneOf(V.on) * 100 + '%' } })) : h('span', { class: 'gw-lv' }, [1, 2, 3].map((i) => h('i', { class: i <= l ? 'on' : '' })))); }));
    const effect = (i, cls) => h('div', { class: 'gw-ef ' + cls }, h('small', null, LV[i]), h('p', null, B.does[i - 1]), h('p', { class: 'war' }, h('i', { html: mark('swords') }), B.war[i - 1]));
    return h('div', { class: 'two gw' }, cards, h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'gwd' },
      h('div', { class: 'gw-top' }, buildingPic(id, here || !lv ? next : lv, 'big'), h('div', null, h('h3', null, B.name), h('small', null, here ? `${LV[next]}${lv ? '으로 올리는 중' : ' 짓는 중'}` : lv ? LV[lv] : '아직 없습니다'), V.by[id]?.filter(Boolean).length ? h('p', { class: 'gw-by' }, `들보에 적힌 이름: ${V.by[id].filter(Boolean).join(', ')}`) : null)),
      here ? h('div', { class: 'gw-need' }, NEED_KEYS.map((k) => { const g = on.got[k], n = on.need[k], full = g >= n; return h('div', { class: full ? 'ok' : '' }, h('i', { html: kindIcon(k) }), h('span', null, KINDS[k]), bar(g / n, 'obj', full ? '다 모음' : `${fmt(g)} / ${fmt(n)}`)); }), h('p', { class: 'muted small' }, on.got.k < on.need.k ? '일손은 짓는 터 앞에서 ‘터 다지기’로 모읍니다.' : '터는 단단히 다졌습니다.')) : [lv ? effect(lv, 'now') : null, lv < BLD_MAX ? effect(next, 'next') : null, c ? h('div', { class: 'gw-cost' }, NEED_KEYS.map((k) => h('span', null, h('i', { html: kindIcon(k) }), `${KINDS[k]} ${fmt(c[k])}`))) : null]),
    h('div', { class: 'gw-foot' }, !mine() ? h('p', { class: 'muted small' }, '놀러 온 마을입니다. 터다지기와 야습을 함께할 수 있습니다.') : here ? [h('button', { class: 'btn gold', disabled: !inside() || !calm(), onclick: () => { giving = true; pick = {}; gold = 0; ctx.refresh(); } }, '재료 보태기'), inside() ? null : goBtn()] : why ? h('p', { class: 'muted small' }, lv >= BLD_MAX ? '가장 좋은 급입니다.' : why) : officer() ? [h('button', { class: 'btn gold', disabled: !inside() || !calm(), onclick: async () => { if (await confirmDialog({ title: `${B.name} ${lv ? '올리기' : '짓기'}`, text: `${josa(B.name, '을')} ${lv ? `${LV[next]}으로 고쳐 짓습니다` : '짓기로 합니다'}. 다 지을 때까지 다른 것은 지을 수 없습니다.`, ok: '정하기' })) send('plan', { id }); } }, lv ? '올리기로 정하기' : '짓기로 정하기'), inside() ? null : goBtn()] : h('p', { class: 'muted small' }, '무엇을 지을지는 장로와 문주가 정합니다.'))));
  }
  const goBtn = (cls = '') => h('button', { class: 'btn ' + cls, onclick: () => { ctx.close(); goVil(); } }, '마을로 가기');
  // 가방에서 보탤 수 있는 것. 값싼 것부터
  const mats = () => { const on = need(), seen = new Set(), l = []; for (const it of state.inv) { if (!it || seen.has(it.id)) continue; seen.add(it.id); const w = worthOf(it.id); if (w && on.need[w.k] > on.got[w.k]) l.push({ id: it.id, k: w.k, v: w.v, n: countItem(it.id) }); } return l.sort((a, b) => 'wsf'.indexOf(a.k) - 'wsf'.indexOf(b.k) || a.v - b.v || ITEMS[a.id].value - ITEMS[b.id].value); };
  function auto() { const on = need(); pick = {}; for (const k of ['w', 's', 'f']) { let left = on.need[k] - on.got[k]; for (const q of mats()) if (q.k === k && left > 0) { const n = Math.min(q.n, Math.ceil(left / q.v)); pick[q.id] = n; left -= n * q.v; } } }
  function give() {
    const on = need(), L = mats(), sum = { w: 0, s: 0, f: 0 }; for (const q of L) if (pick[q.id]) sum[q.k] += Math.min(q.n, pick[q.id]) * q.v; const leftM = on.need.m - on.got.m, maxG = Math.min(state.me.gold, leftM); gold = Math.min(gold, maxG);
    let share = 0; for (const k of ['w', 's', 'f']) share += Math.min(sum[k], on.need[k] - on.got[k]); share += shareOf('m', gold); const merit = Math.floor((state.gv.w + share) / MERIT.per) - Math.floor(state.gv.w / MERIT.per);
    const goldTxt = h('b', null, `${fmt(gold)}냥`), sumEl = h('p', { class: 'gw-sum' }, share ? `보태는 몫 ${fmt(share)} · 공로 +${merit}` : '보탤 것을 고르세요');
    return h('div', { class: 'two gw giv' }, h('div', { class: 'side' }, h('div', { class: 'side-main' }, h('h3', null, `${BLD[on.id].name}에 보태기`), h('div', { class: 'gw-need' }, ['w', 's', 'f', 'm'].map((k) => { const g = on.got[k], n = on.need[k], add = k === 'm' ? gold : sum[k]; return h('div', { class: g >= n ? 'ok' : '' }, h('i', { html: kindIcon(k) }), h('span', null, KINDS[k]), h('div', { class: 'gw-two' }, h('u', { style: { width: Math.min(1, (g + add) / n) * 100 + '%' } }), h('i', { style: { width: Math.min(1, g / n) * 100 + '%' } }), h('em', null, `${fmt(Math.min(n, g + add))} / ${fmt(n)}`))); })),
      maxG > 0 ? h('label', { class: 'gw-gold' }, h('span', null, '엽전 ', goldTxt), h('input', { type: 'range', min: 0, max: 100, value: Math.round((gold / maxG) * 100), oninput: (e) => { gold = Math.round((maxG * e.target.value) / 100 / 10) * 10; if (e.target.value >= 100) gold = maxG; goldTxt.textContent = `${fmt(gold)}냥`; }, onchange: () => ctx.refresh() })) : null, sumEl),
    h('div', { class: 'gw-foot' }, h('button', { class: 'btn', onclick: () => { giving = false; ctx.refresh(); } }, '뒤로'), h('button', { class: 'btn', onclick: () => { auto(); app?.sfx.play('ui'); ctx.refresh(); } }, '골라 담기'), h('button', { class: 'btn gold', disabled: !share, onclick: () => { const list = Object.entries(pick).filter(([, n]) => n > 0); send('give', { list, gold: gold || undefined }); pick = {}; gold = 0; } }, '보태기'))),
    h('div', { class: 'gw-mats scroll', 'data-scroll': 'gwm' }, L.length ? L.map((q) => { const n = Math.min(q.n, pick[q.id] || 0), set = (v) => { pick[q.id] = Math.max(0, Math.min(q.n, v)); ctx.refresh(); }, cap = Math.min(q.n, Math.ceil((on.need[q.k] - on.got[q.k]) / q.v)); return h('div', { class: 'gw-m' + (n ? ' on' : '') }, h('button', { class: 'gw-mt', onclick: () => { set(n ? 0 : cap); app?.sfx.play('ui'); } }, itemTile({ id: q.id, n: q.n }, { cls: 'mini' }), h('span', null, h('b', null, ITEMS[q.id].name), h('small', null, `${KINDS[q.k]} · 하나에 ${q.v}몫`))), h('div', { class: 'gw-n' }, h('button', { 'aria-label': '덜기', disabled: !n, onclick: () => set(n - Math.max(1, Math.round(cap / 10))) }, '−'), h('b', null, n), h('button', { 'aria-label': '더하기', disabled: n >= q.n, onclick: () => set(n + Math.max(1, Math.round(cap / 10))) }, '+'))); }) : h('p', { class: 'pn-empty' }, '가방에 보탤 만한 재료가 없습니다.', h('br'), '나무와 돌을 캐거나, 약초·곡식·가죽·물고기를 모아 오세요.')));
  }

  // ---------------------------------------------------------- 오늘의 몫과 공로
  function daily() {
    const V = vilNow(), T = today(), S = mine() ? shareOfDay(V, state.me.lv) : null, some = mine() && hasShare(V), goods = h('div', { class: 'gw-goods' }, GOODS_V.map((o, i) => { const name = o.furn ? FURN[o.furn].name : ITEMS[o.id].name, own = o.once && state.dress.own.includes(o.id), out = o.day && (T.b[i] || 0) >= o.day, poor = state.gv.m < o.m; return h('button', { class: 'gw-g' + (own || out ? ' off' : poor ? ' poor' : ''), disabled: own || out || !state.guild, onclick: async () => { if (await confirmDialog({ title: name, text: `공로 ${o.m}${josa(String(o.m), '으로').replace(/^\d+/, '')} ${josa(name, '을')} 바꿀까요?`, ok: '바꾸기' })) send('buy', { i }); } }, o.furn ? h('i', null, furnPic(o.furn)) : h('i', { html: itemIcon(o.id) }), h('b', null, name + (o.n > 1 ? ` ×${o.n}` : '')), h('small', null, own ? '옷장에 있음' : out ? '오늘은 다 바꿈' : o.day ? `오늘 ${o.day - (T.b[i] || 0)}번` : o.furn ? '우리 집 가구' : '꾸미개'), h('em', null, h('i', { html: mark('medal') }), o.m)); }));
    return h('div', { class: 'two gw day' }, h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'gwy' }, h('h3', null, '오늘의 몫'), some ? [h('div', { class: 'dl-rw' }, things(S.items)), S.rice ? h('p', { class: 'gw-buff' }, h('b', null, '한솥밥'), ` 한 시간 동안 공격력·방어력 +${+(S.rice * 100).toFixed(1)}%`) : null, S.luck ? h('p', { class: 'gw-buff' }, h('b', null, '서낭의 복'), ` 한 시간 동안 경험치 +${S.luck * 100}%`) : null] : h('p', { class: 'muted' }, '곳간·약방·밥집·서낭당을 지으면 날마다 마을에서 몫을 받습니다.'),
      h('h4', null, '오늘 한 일'), h('ul', { class: 'gw-did' }, [['공로가 쌓이는 터다지기', T.k, BEATS.day], ['온 상을 받는 야습', T.r, MERIT.day]].map(([n, v, m]) => h('li', null, h('span', null, n), h('b', { class: v >= m ? 'good' : '' }, `${Math.min(v, m)} / ${m}`))))),
    h('div', { class: 'gw-foot' }, some ? inside() ? h('button', { class: 'btn gold', disabled: !!T.s, onclick: () => send('share') }, T.s ? '오늘은 받았습니다' : '몫 받기') : goBtn('gold') : inside() ? null : goBtn())),
    h('div', { class: 'gw-mer' }, h('div', { class: 'gw-mh' }, h('span', null, '내 공로'), h('b', null, h('i', { html: mark('medal') }), fmt(state.gv.m)), h('small', null, `재료 ${MERIT.per}몫에 1, 터다지기 ${MERIT.beat}, 야습을 막으면 더 많이`)), h('div', { class: 'scroll', 'data-scroll': 'gwg' }, goods)));
  }

  // ---------------------------------------------------------- 야습
  function raid() {
    const V = vilNow(), top = Math.min(RAID.max, V.best + 1); if (!st || st > top) st = top; const N = nightOf(st), P = raidPlan(st, 1), lanes = [...new Set(P.flatMap((w) => w.lanes))], boss = isBossNight(st), now = serverNow(), hot = isHot(now), T = today(), hall = levelOf(V, 'hall'), step = (d) => { st = Math.max(1, Math.min(top, st + d)); app?.sfx.play('ui'); ctx.refresh(); };
    const line = (n, v) => h('li', null, h('span', null, n), h('b', null, v));
    return h('div', { class: 'two gw raid' }, h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'gwr' }, h('div', { class: 'gw-st' }, h('button', { class: 'btn', disabled: st <= 1, 'aria-label': '앞 밤', onclick: () => step(-1) }, '‹'), h('div', null, h('b', null, `${st}째 밤`), h('small', null, st <= V.best ? '막아 낸 밤' : '아직 막지 못한 밤')), h('button', { class: 'btn', disabled: st >= top, 'aria-label': '다음 밤', onclick: () => step(1) }, '›')),
      h('h3', { class: 'gw-nn' }, N.name, isYagan(st) ? h('i', { class: 'chip' }, '거센 밤') : null), h('p', { class: 'muted' }, N.say), h('div', { class: 'gw-mons' }, [['run', '지나쳐 달린다'], ['mob', '사람에게 덤빈다'], ['far', '멀리서 던진다'], ['brk', '문부터 부순다'], ...(boss ? [['boss', '정문으로 온다']] : [])].map(([k, t]) => h('div', { class: k }, monPic(N[k]), h('b', null, MONSTERS[N[k]].name), h('small', null, t)))),
      h('p', { class: 'gw-way' }, `물결 ${P.length}번 · ${lanes.map((l) => LANES[l].name).join(', ')}`)),
    h('div', { class: 'gw-foot' }, !hall ? h('p', { class: 'muted small' }, '대청을 세우면 야습을 막을 수 있습니다.') : !inside() ? goBtn('gold') : !mine() ? h('p', { class: 'muted small' }, '북은 이 문파 사람이 칩니다. 울리면 함께 막습니다.') : calm() ? h('button', { class: 'btn gold', onclick: () => { send('drum', { st }); ctx.close(); } }, h('i', { html: mark('janggu') }), '북 울리기') : state.run.raid.ask ? h('button', { class: 'btn gold', onclick: () => { send('drum', { now: 1 }); ctx.close(); } }, '기다리지 않고 시작') : null)),
    h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'gwr2' }, h('div', { class: 'gw-hot' + (hot ? ' on' : '') }, h('b', null, hot ? '지금 요기가 짙습니다. 공로 두 배!' : '요기가 짙은 때에는 공로가 두 배'), h('small', null, HOT.map(([a, b]) => `${a}시~${b}시`).join(', '))),
      h('h4', null, '우리 마을의 채비'), h('ul', { class: 'gw-did' }, line('당산나무', heartMax(V)), line('길목의 문', gateMax(V) ? `${gateMax(V)}` : '없음'), line('가지고 시작하는 팥', beanStart(V)), line('쇠뇌와 화톳불의 힘', levelOf(V, 'forge') ? `+${levelOf(V, 'forge') * 20}%` : '그대로'), line('망루의 활잡이', `${levelOf(V, 'tower')}명`), line('함께 싸우는 수련생', `${levelOf(V, 'yard')}명`), line('범 부르기', `${roars(V)}번`), line('쓰러지면', `${wakeSec(V)}초 뒤 일어남`)),
      h('h4', null, '막는 법'), h('p', { class: 'gw-how' }, '빛나는 자리에 팥으로 금줄·화톳불·허수아비·쇠뇌를 놓고, 문이 상하면 팥을 써서 고치세요. 요괴를 쓰러뜨리면 팥이 모입니다. 당산나무가 버티면 이깁니다. 혼자여도 동료 둘이 함께 섭니다.'), h('p', { class: 'muted small' }, `온 상은 하루 ${MERIT.day}번까지입니다. 오늘 ${Math.max(0, MERIT.day - T.r)}번 남았습니다.`))));
  }

  // ---------------------------------------------------------- 큰줄다리기
  function tug() {
    const i = state.tug, T = today(), left = Math.max(0, TUG.day - (T.t || 0)), ms = msToNextWeek(serverNow()), dl = Math.floor(ms / 86400e3), hr = Math.floor(ms / 3600e3) % 24, P = tugPrize(1, TUG.full), Q = tugPrize(0, TUG.full), v = i?.foe?.v ? villageOf(i.foe.v) : null, k = ropeNow(i), rec = i?.me?.men || [];
    if (!mine()) return h('div', { class: 'pn-empty' }, h('p', null, '줄다리기는 우리 문파 마을에서 봅니다.'));
    const line = (n, x) => h('li', null, h('span', null, n), h('b', null, x));
    return h('div', { class: 'two gw tgp' }, h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'gwu' },
      i?.owe ? h('div', { class: 'tgp-owe' }, h('b', null, i.owe.won ? `지난주에 「${i.owe.foe}」 상대로 이겼습니다!` : `지난주에는 「${i.owe.foe}」에 졌습니다`), h('p', null, i.owe.won ? '이긴 몫을 받으세요.' : '애쓴 몫을 받으세요.')) : null,
      i?.foe ? [h('div', { class: 'tgp-foe' }, h('div', { class: 'tgp-pic' }, v ? monPic(v.mon) : h('i', { html: markSvg(i.foe.em, { rx: 4 }) })), h('div', null, h('h3', null, foeName(i)), h('p', { class: 'muted' }, v ? v.say : `문파원 ${i.foe.sz}명. 이번 주 줄을 마주 잡은 문파입니다.`))), ropeBar(k, `${Math.round(i.me.f)}`, `${Math.round(foeForce(i))}`), h('p', null, h('b', null, k > 0.03 ? '우리 쪽으로 끌려오고 있습니다.' : k < -0.03 ? '상대 쪽으로 끌려가고 있습니다.' : '줄이 팽팽합니다.'), v ? ' 이웃 마을은 쉬지 않고 조금씩 당깁니다. 다른 문파가 줄을 잡으면 상대가 바뀝니다.' : '')]
        : [h('h3', null, '이번 주 줄은 아직 비어 있습니다'), h('p', { class: 'muted' }, '누군가 처음 줄을 잡으면 상대가 정해집니다. 줄을 기다리는 문파가 있으면 그 문파와, 없으면 이웃 마을과 당깁니다.')],
      h('ul', { class: 'gw-did' }, line('이번 주 줄다리기가 끝나기까지', dl ? `${dl}일 ${hr}시간` : `${hr}시간`), line('오늘 힘을 실을 수 있는 판', `${left} / ${TUG.day}`), line('우리 문파의 전적', `${i?.w || 0}승 ${i?.l || 0}패${i?.st > 1 ? ` · ${i.st}주 내리 이김` : ''}`))),
    h('div', { class: 'gw-foot' }, i?.owe ? h('button', { class: 'btn gold', onclick: () => send('tugClaim') }, '상 받기') : null, !inside() ? goBtn(i?.owe ? '' : 'gold') : calm() ? h('button', { class: 'btn' + (i?.owe ? '' : ' gold'), onclick: () => { ctx.close(); app?.nav.toPoint(VIL.x + ROPE.x - 3, VIL.z + ROPE.z + 0.6, '줄다리기 줄'); } }, '줄 있는 데로 가기') : null)),
    h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'gwu2' }, rec.length ? [h('h4', { style: { marginTop: 0 } }, '이번 주에 당긴 사람'), h('ol', { class: 'gw-rank' }, rec.map(([n, s, c, cl], x) => h('li', { class: n === state.me.name ? 'me' : '' }, h('em', null, x + 1), h('div', { class: 'ch-badge sm', style: { '--cc': CLASSES[cl]?.color || '#666' }, html: mark(CLASSES[cl] ? 'c_' + cl : 'person') }), h('b', null, n), h('span', null, `${fmt(s)} · ${c}판`))))] : null,
      h('h4', null, '한 주가 끝나면'), h('ul', { class: 'gw-did' }, h('li', null, h('span', null, '이기면'), h('div', { class: 'dl-rw' }, h('span', { class: 'chip' }, `공로 +${P.m}`), things(P.items))), h('li', null, h('span', null, '지면'), h('div', { class: 'dl-rw' }, h('span', { class: 'chip' }, `공로 +${Q.m}`), things(Q.items)))), h('p', { class: 'muted small' }, `한 주에 ${TUG.full}판 넘게 당긴 사람이 온 몫을 받고, 이긴 문파는 문파 경험치도 얻습니다.`),
      h('h4', null, '당기는 법'), h('p', { class: 'gw-how' }, '다가오는 구령이 고리에 겹칠 때 ‘당겨’와 ‘버텨’ 가운데 맞는 단추를 누르세요. 문파 사람이 함께 잡으면 한 사람마다 힘이 15%씩 더 실립니다. 사람이 많은 문파일수록 한 사람의 힘은 조금씩 덜 실립니다.'))));
  }

  // ---------------------------------------------------------- 문장
  function emblem() {
    const V = vilNow(), can = officer(), e = (em ||= [...V.em]), cv = flagTexture(e).image, same = e.join() === V.em.join(); cv.classList.add('gw-flag');
    const row = (n, list, i, draw) => [h('h4', null, n), h('div', { class: 'gw-pk k' + i }, list.map((q, k) => { const t = [...e]; t[i] = k; const ok = okMark(t); return h('button', { class: (e[i] === k ? 'on' : '') + (ok ? '' : ' off'), disabled: !can || !ok, 'aria-label': i ? q[1] : q, onclick: () => { em = t; app?.sfx.play('ui'); ctx.refresh(); } }, draw(q, k)); }))];
    return h('div', { class: 'two gw mark' }, h('div', { class: 'gw-fl' }, cv), h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'gwe' }, row('무늬', MARKS_V, 0, (q, k) => h('i', { html: markSvg([k, e[1], e[2]], { rx: 9 }) })), row('바탕빛', CLOTHS, 1, (q) => h('i', { class: 'sw', style: { background: q[0] } })), row('무늬빛', INKS, 2, (q) => h('i', { class: 'sw', style: { background: q[0] } }))), h('div', { class: 'gw-foot' }, can ? h('button', { class: 'btn gold', disabled: same, onclick: () => send('mark', { e }) }, same ? '지금 쓰는 문장' : '이 문장으로 바꾸기') : h('p', { class: 'muted small' }, '문장은 장로와 문주가 정합니다.'))));
  }

  // ---------------------------------------------------------- 마을 이야기
  const DID = { plan: (w) => `${josa(BLD[w.slice(0, -1)]?.name || '건물', '을')} ${+w.slice(-1) > 1 ? '고쳐 짓기로' : '짓기로'} 정했다`, give: (w) => `재료 ${w}몫을 보탰다`, beat: (w) => (+w > 1 ? `${w}명과 함께 터를 다졌다` : '터를 다졌다'), done: (w) => `${josa(BLD[w.slice(0, -1)]?.name || '건물', '이')} ${+w.slice(-1) > 1 ? LV[+w.slice(-1)] + '이 되었다' : '섰다'}`, win: (w) => `${w}째 밤을 막아 냈다`, tug: (w) => `줄다리기에 힘 ${w}을 실었다` };
  function story() {
    const V = vilNow(); return h('div', { class: 'two gw' }, h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'gws' }, h('h3', null, `「${V.n}」 마을`), h('p', { class: 'muted' }, `${RANKS_V[rankOfVil(V)]} · 문파원 ${V.sz}명 · ${V.best ? `막아 낸 밤 ${V.best}` : '아직 막아 낸 밤이 없음'}`), h('h4', null, '마을 이야기'), V.log.length ? h('ul', { class: 'gw-log' }, [...V.log].reverse().map(([at, n, k, w]) => h('li', null, h('span', null, n ? h('b', null, n) : null, n ? ' · ' : '', DID[k]?.(w) || ''), h('small', null, ago(at))))) : h('p', { class: 'muted small' }, '아직 적을 이야기가 없습니다.'))),
      h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'gwt' }, h('h3', null, '이번 주 허수아비 솜씨'), h('p', { class: 'muted small' }, levelOf(V, 'yard') ? '연무장의 허수아비를 열다섯 초 동안 친 피해를 1초로 나눈 값입니다.' : '연무장을 지으면 허수아비를 치며 솜씨를 잴 수 있습니다.'), V.spar.length ? h('ol', { class: 'gw-rank' }, V.spar.map(([n, c, d], i) => h('li', { class: n === state.me.name ? 'me' : '' }, h('em', null, i + 1), h('div', { class: 'ch-badge sm', style: { '--cc': CLASSES[c]?.color || '#666' }, html: mark(CLASSES[c] ? 'c_' + c : 'person') }), h('b', null, n), h('span', null, fmt(d))))) : null)));
  }

  return {
    title: '문파 마을', tickMs: 15000,
    head() { return vilNow() ? [tabs([['build', '짓기'], ['daily', '몫과 공로', hasShare(vilNow()) && !today().s && mine() ? '●' : ''], ['raid', '야습'], ['tug', '줄다리기', state.tug?.owe ? '●' : ''], ['mark', '문장'], ['story', '이야기']], tab, (k) => { tab = k; giving = false; ctx.refresh(); })] : []; },
    onEvent(ev, m) { if (ev !== 'gv') return; if (m.s === 'gave') { ctx.notice(`재료를 보탰습니다.${m.m ? ` 공로 +${m.m}` : ''}`, 'good'); app?.sfx.play('thok'); giving = !!need() && giving; } else if (m.s === 'tugGot') { app?.sfx.play('chest'); ctx.notice(`줄다리기 상을 받았습니다. 공로 +${m.m}`, 'good'); } else if (m.s === 'share') { app?.sfx.play('chest'); ctx.notice('오늘의 몫을 받았습니다.', 'good'); } else if (m.s === 'set' && m.ev?.k === 'mark') { em = null; ctx.notice('문장을 바꾸었습니다. 마을의 깃발이 모두 바뀝니다.', 'good'); } else if (m.s === 'set' && m.ev?.k === 'done') { giving = false; ctx.close(); } },
    render() { const V = vilNow(); if (!V) return h('div', { class: 'pn-empty' }, h('p', null, '문파가 있어야 마을을 세울 수 있습니다.', h('br'), '문파를 세우거나 들어가면 범골 북쪽 못가의 빈터가 우리 마을이 됩니다.'), h('button', { class: 'btn primary', onclick: () => ctx.open('people', 'guild') }, '문파 보기')); return { build, daily, raid, tug, mark: emblem, story }[tab](); },
  };
}

// 마을 대장간
export function vilWorkPanel(ctx) {
  const { mirror, dropMirror } = costumeMirror(), craft = craftView(ctx, 'vil', mirror);
  return { title: '마을 대장간', render: () => craft('forge'), onEvent(ev, m) { if (ev === 'craftOk') ctx.notice(`${ITEMS[m.item]?.name || '물건'} ${m.n > 1 ? '×' + m.n + ' ' : ''}완성!`, 'good'); }, destroy: dropMirror };
}

// 야습이 끝난 뒤
export function vilEndPanel(ctx, m) {
  if (!m) return null; const k = Math.max(0, m.hp / m.max);
  return { title: m.won ? '마을을 지켰습니다' : '당산나무가 시들었습니다', small: true, render: () => h('div', { class: 'tr-end scroll', 'data-scroll': 'gve' },
    h('div', { class: 'te-top' }, h('small', null, nightOf(m.st).name), h('b', null, `${m.st}째 밤`), m.first ? h('em', null, '처음 막음') : null),
    m.won ? h('div', { class: 'gw-left' }, h('i', { html: GV_PIC.tree }), bar(k, 'obj', `당산나무 ${m.hp} / ${m.max}`)) : h('p', { class: 'muted small' }, '건물을 더 올리거나, 물결이 오기 전에 길목마다 막을 것을 놓아 보세요. 진 밤은 몇 번이고 다시 할 수 있습니다.'),
    h('div', { class: 'te-got' }, h('div', { class: 'dl-rw' }, m.xp ? h('span', { class: 'chip xp' }, `경험치 ${fmt(m.xp)}`) : null, m.gold ? coin(m.gold) : null, h('span', { class: 'chip' }, `공로 +${m.m}${m.hot ? ' (두 배)' : ''}`), things(m.items || [])), m.won && !m.paid ? h('small', { class: 'muted' }, '오늘 받을 온 상은 다 받아서 조금만 받았습니다.') : null),
    m.board.length ? h('div', { class: 'gw-board' }, m.board.slice(0, 8).map(([n, a, b, c]) => h('div', { class: n === state.me.name ? 'me' : '' }, h('b', null, n), h('span', null, `물리침 ${a}`), h('span', null, `고침 ${b}`), h('span', null, `놓음 ${c}`)))) : null,
    h('div', { class: 'dq-btns' }, h('button', { class: 'btn', onclick: () => ctx.open('vil', 'raid') }, m.won ? '다음 밤 보기' : '다시 준비하기'), h('button', { class: 'btn primary', onclick: ctx.close }, '확인'))) };
}
void VIL;
