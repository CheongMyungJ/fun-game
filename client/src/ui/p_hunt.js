// 꿈사냥의 창들: 쇠동이 앞의 세 갈래(꿈사냥·꿈쇠 장비·순위), 깨울지 묻는 창, 끝난 뒤의 결과. 그리고 무공 창의 깨달음 탭
import { swapRow } from '../power.js';
import './hunt.css';
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import {
  HUNT, IRON, RULES, DREAMS, RULE_AT, DREAM_COST, DREAM_GOLD, WAKE, DREAM_SET, GROW, weekDream, rulesAt, depthName, huntReward, firstLeft, dayIronLeft, canDepth, msToNextWeek, weekKey, growOf, dreamItem, isDream, dreamWorn,
} from '@shared/dreamhunt.js';
import { INSIGHT, ROADS, ROAD_IDS, insightCost, insightSpent, insightLeft, roadMods } from '@shared/insight.js';
import { ITEMS } from '@shared/items.js';
import { CLASSES } from '@shared/classes.js';
import { MONSTERS } from '@shared/monsters.js';
import { EQUIP_SLOTS, EQUIP_SLOT_NAMES } from '@shared/constants.js';
import { UNIQUES, uniquesFor } from '@shared/gear.js';
import { h, fmt, coin, itemTile, itemColor, itemLabel, itemDetail, bar, confirmDialog } from './dom.js';
import { itemIcon } from './icons.js';
import { mark } from './marks.js';
import { calfPic, monPic } from './portrait.js';
import { modText } from './p_growth.js';

const have = (id) => (state.inv || []).reduce((n, it) => n + (it?.id === id ? it.n : 0), 0);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const things = (list) => list.map(([id, n]) => h('span', { class: 'dl-it' }, h('i', { html: itemIcon(id) }), `${ITEMS[id].name} ×${n}`));
const ruleChip = (k, off) => h('div', { class: 'dq-rule' + (off ? ' off' : ''), style: { '--c': RULES[k].c } }, h('i', { html: mark('r_' + k) }), h('span', null, h('b', null, RULES[k].name), off ? `${depthName(off)} 깊이부터` : RULES[k].line));

let depth = 0;      // 고른 깊이
let board = null;   // { rank, list }
const doneWeek = (d) => !firstLeft(state.hunt, d, serverNow());

// ---------------------------------------------------------------- 꿈사냥
export function huntView(ctx) {
  const H = state.hunt, now = serverNow(), D = weekDream(now), me = state.me, max = Math.min(HUNT.max, H.best + 1); if (!canDepth(H, depth)) depth = max;
  const low = me.lv < HUNT.lv, party = state.party, lead = !party || party.m.find((x) => x.id === me.id)?.cid === party.lead, first = firstLeft(H, depth, now), r = huntReward(depth, first), extra = !first && dayIronLeft(H, now) > 0, left = Math.ceil(msToNextWeek(now) / 3600000), on = rulesAt(D, depth);
  const go = (solo) => { net.send({ t: 'hunt', a: 'go', d: depth, solo }); if (solo || !party) ctx.close(); };
  const iron = r.iron + (extra ? 1 : 0);
  return h('div', { class: 'dq' },
    h('div', { class: 'dq-post', style: { '--s0': D.sky[0], '--s1': D.sky[1] } },
      h('div', { class: 'dq-mon' }, monPic(D.m)), h('div', { class: 'dq-hem' }, D.cloth.concat(D.cloth).map((c) => h('i', { style: { background: c } }))),
      h('small', { class: 'dq-left' }, `이번 주의 꿈 · ${left > 24 ? `${Math.floor(left / 24)}일` : `${left}시간`} 남음`),
      h('div', { class: 'dq-name' }, h('small', null, MONSTERS[D.m].name), h('b', null, D.name), h('p', null, D.line))),
    h('div', { class: 'dq-main scroll', 'data-scroll': 'dq' },
      h('div', { class: 'dq-path' }, Array.from({ length: HUNT.max }, (_, i) => i + 1).map((d) => {
        const can = canDepth(H, d), at = RULE_AT.indexOf(d);
        return h('button', { class: (d === depth ? 'on ' : '') + (can ? '' : 'shut ') + (doneWeek(d) ? 'done' : ''), style: { '--c': D.cloth[(d - 1) % 5] }, disabled: !can, 'aria-label': `${depthName(d)} 깊이`, onclick: () => { depth = d; ctx.refresh(); } },
          at >= 0 ? h('em', { style: { '--c': RULES[D.rules[at]].c }, html: mark('r_' + D.rules[at]) }) : null, h('b', null, can ? d : h('i', { html: mark('lock') })));
      })),
      h('div', { class: 'dq-rules' }, D.rules.map((k, i) => ruleChip(k, on.includes(k) ? 0 : RULE_AT[i]))),
      h('div', { class: 'dq-foot' },
        h('div', { class: 'dq-rw' }, h('b', null, `${depthName(depth)} 깊이`, first ? h('em', null, '이번 주 첫 보상') : extra ? h('em', { class: 'dim' }, `오늘 꿈쇠 ${dayIronLeft(H, now)}번 남음`) : h('em', { class: 'dim' }, '이번 주 보상 받음')),
          h('div', { class: 'dl-rw' }, things([...(iron ? [[IRON, iron]] : []), ['essence', r.essence]]), coin(r.gold), h('span', { class: 'chip xp' }, `경험치 ${fmt(r.xp)}`))),
        h('div', { class: 'dq-go' }, party ? h('button', { class: 'btn', disabled: low, onclick: () => go(true) }, '혼자') : null, h('button', { class: 'btn primary', disabled: low || !lead, onclick: () => go(false) }, party ? '파티와 꿈속으로' : '꿈속으로'))),
      low ? h('p', { class: 'id-warn' }, `레벨 ${HUNT.lv}부터 들어갈 수 있습니다.`) : !lead ? h('p', { class: 'muted small' }, '파티와 함께 들어가려면 파티장이 시작해야 합니다.') : null));
}

// ---------------------------------------------------------------- 꿈쇠 장비
let sel = null, power = null;     // sel: 부위 | 'e:부위'(찬 것) | 'i:칸'(가방)
const wakeable = () => [...EQUIP_SLOTS.filter((s) => state.eq?.[s] && isDream(state.eq[s].id) && state.eq[s].r === 3).map((s) => ['e:' + s, state.eq[s]]), ...(state.inv || []).map((it, i) => ['i:' + i, it]).filter(([, it]) => it && isDream(it.id) && it.r === 3)];
export function forgeView(ctx) {
  const me = state.me, H = state.hunt, iron = have(IRON), stage = growOf(H.fed), next = GROW[stage + 1], worn = dreamWorn(state.eq), old = wakeable(), pickIt = old.find(([k]) => k === sel)?.[1];
  if (!pickIt && !EQUIP_SLOTS.includes(sel)) sel = EQUIP_SLOTS.find((s) => !(state.eq?.[s] && isDream(state.eq[s].id))) || 'weapon';
  const row = (key, it, name, cost) => h('button', { class: 'dg-row' + (sel === key ? ' on' : ''), onclick: () => { sel = key; power = null; ctx.refresh(); } }, itemTile(it, { cls: 'mini' }), h('span', null, h('b', null, name), cost));
  const need = (n, of) => h('em', { class: n >= of ? 'ok' : 'no' }, h('i', { html: itemIcon(IRON) }), of);
  const detail = () => {
    if (pickIt) {
      const list = uniquesFor(ITEMS[pickIt.id].slot), ess = have('essence'); if (!list.includes(power)) power = null;
      return h('div', { class: 'dg-one' }, h('div', { class: 'dg-head' }, itemTile(pickIt), h('div', null, h('b', { style: { color: itemColor(pickIt) } }, itemLabel(pickIt)), h('small', null, '전설로 깨우면 옵션이 한 줄 늘고, 고른 고유 능력이 깃듭니다.'))),
        h('div', { class: 'dg-pows' }, list.map((u) => h('button', { class: power === u ? 'on' : '', onclick: () => { power = u; ctx.refresh(); } }, h('b', null, UNIQUES[u].pre), h('span', null, UNIQUES[u].desc)))),
        h('div', { class: 'dg-pay' }, h('div', { class: 'dl-rw' }, h('span', { class: 'dl-it' + (iron >= WAKE.iron ? '' : ' no') }, h('i', { html: itemIcon(IRON) }), `${iron}/${WAKE.iron}`), h('span', { class: 'dl-it' + (ess >= WAKE.essence ? '' : ' no') }, h('i', { html: itemIcon('essence') }), `${ess}/${WAKE.essence}`)),
          h('button', { class: 'btn gold', disabled: !power || iron < WAKE.iron || ess < WAKE.essence, onclick: () => net.send({ t: 'hunt', a: 'wake', ...(sel[0] === 'e' ? { k: sel.slice(2) } : { i: +sel.slice(2) }), u: power }) }, power ? '전설로 깨우기' : '능력을 고르세요')));
    }
    const id = dreamItem(sel, me.classId), inst = { id, n: 1, r: 3, e: 0 }, cost = DREAM_COST[sel];
    return h('div', { class: 'dg-one' }, itemDetail(inst, { swap: swapRow(inst), compare: state.eq?.[sel], fresh: '영웅 등급으로 빚으며, 옵션 세 줄이 붙습니다.' }),
      h('div', { class: 'dg-pay' }, h('div', { class: 'dl-rw' }, h('span', { class: 'dl-it' + (iron >= cost ? '' : ' no') }, h('i', { html: itemIcon(IRON) }), `${iron}/${cost}`), h('span', { class: me.gold >= DREAM_GOLD ? '' : 'dl-it no' }, coin(DREAM_GOLD))),
        h('button', { class: 'btn gold', disabled: iron < cost || me.gold < DREAM_GOLD, onclick: () => net.send({ t: 'hunt', a: 'forge', k: sel }) }, iron < cost ? `꿈쇠 ${cost - iron}개 모자람` : '빚어 달라고 하기')));
  };
  return h('div', { class: 'dg' },
    h('div', { class: 'dg-calf' }, h('div', { class: 'dg-pic' }, calfPic(stage)), h('b', null, `${GROW[stage].name} 쇠동이`), next ? bar((H.fed - GROW[stage].at) / (next.at - GROW[stage].at), 'obj', `꿈쇠 ${H.fed} / ${next.at}`) : h('small', { class: 'muted' }, `꿈쇠 ${H.fed}개를 먹었습니다`),
      h('div', { class: 'dg-set' }, h('b', null, `꿈쇠 장비 ${worn}벌`), DREAM_SET.map((s) => h('p', { class: worn >= s.n ? 'on' : '' }, h('i', null, s.n), s.line)))),
    h('div', { class: 'dg-list scroll', 'data-scroll': 'dg' }, h('h4', null, '새로 빚기'), EQUIP_SLOTS.map((s) => row(s, { id: dreamItem(s, me.classId), n: 1, r: 3, e: 0 }, ITEMS[dreamItem(s, me.classId)].name, need(iron, DREAM_COST[s]))),
      old.length ? h('h4', null, '전설로 깨우기') : null, old.map(([k, it]) => row(k, it, itemLabel(it), h('small', null, k[0] === 'e' ? '차고 있음' : EQUIP_SLOT_NAMES[ITEMS[it.id].slot])))),
    h('div', { class: 'dg-right scroll', 'data-scroll': 'dgr' + sel }, detail()));
}

// ---------------------------------------------------------------- 순위
export function askBoard() { net.send({ t: 'hunt', a: 'board' }); }
export function huntMsg(m) { if (m.s === 'board') board = m; else if (m.s === 'won') board = null; }
export function boardView() {
  const H = state.hunt, wk = H.wk === weekKey(serverNow()); if (!board) return h('p', { class: 'pn-empty' }, '순위를 불러오는 중…');
  return h('div', { class: 'dq-board' }, h('div', { class: 'tr-rec' }, h('div', null, h('small', null, '가장 깊은 꿈'), h('b', null, H.best ? depthName(H.best) : '—')), h('div', null, h('small', null, '이번 주'), h('b', null, wk && H.d ? `${depthName(H.d)} · ${mmss(H.t)}` : '—')), h('div', null, h('small', null, '내 순위'), h('b', null, board.rank ? `${board.rank}위` : '—'))),
    board.list.length ? h('div', { class: 'rk scroll', 'data-scroll': 'dqb' }, board.list.map((r, i) => h('div', { class: 'rk-row' + (r.me ? ' me' : '') + (i < 3 ? ' top' + (i + 1) : '') }, h('b', { class: 'rk-n' }, i + 1), h('div', { class: 'ch-badge sm', style: { '--cc': CLASSES[r.c]?.color || '#666' }, html: mark(CLASSES[r.c] ? 'c_' + r.c : 'person') }), h('span', null, r.n), h('small', null, mmss(r.s)), h('em', null, depthName(r.d)))))
      : h('p', { class: 'pn-empty' }, '이번 주에는 아직 아무도 꿈을 깨우지 못했습니다.'));
}

// ---------------------------------------------------------------- 도중에 / 끝난 뒤
export function huntQuitPanel(ctx) {
  const r = state.run; if (!r?.hunt) return null;
  return {
    title: `${DREAMS[r.n].name}`, small: true,
    render: () => h('div', { class: 'ply dq-quit' }, r.rules.map((k) => h('div', { class: 'dq-rule', style: { '--c': RULES[k].c } }, h('i', { html: mark('r_' + k) }), h('span', null, h('b', null, RULES[k].name), RULES[k].tip))),
      h('div', { class: 'ply-grid' }, h('button', { class: 'btn', onclick: () => { net.send({ t: 'hunt', a: 'out' }); ctx.close(); } }, '꿈에서 깨기'), h('button', { class: 'btn primary', onclick: ctx.close }, '계속 싸우기'))),
  };
}

const WHY = { dead: '모두 쓰러졌습니다', time: '꿈이 저절로 깨었습니다' };
export function huntEndPanel(ctx, m) {
  const r = state.run; if (!m || !r?.hunt) return null; const won = m.s === 'won', D = DREAMS[r.n], until = serverNow() + (won ? 37000 : 28000), clock = h('small', { class: 'dq-clock' });
  const send = (a) => { net.send({ t: 'hunt', a }); ctx.close(); }, deeper = won && m.d < HUNT.max;
  const tags = won ? [m.deep && '가장 깊은 꿈', m.first && '이번 주 처음', m.fast && '더 빨라짐'].filter(Boolean) : [];
  const tick = () => { clock.textContent = `${Math.max(0, Math.ceil((until - serverNow()) / 1000))}초 뒤 저절로 깹니다`; };
  tick();
  return {
    title: won ? '꿈이 맑아졌습니다' : '꿈이 엉켰습니다', small: true, tick,
    render: () => h('div', { class: 'dq-end', style: { '--s0': D.sky[0], '--s1': D.sky[1] } },
      h('div', { class: 'dq-res' + (won ? '' : ' lost') }, h('small', null, D.name), h('b', null, `${depthName(m.d)} 깊이`), h('span', null, won ? mmss(m.sec) : WHY[m.why] || ''), tags.length ? h('div', { class: 'dq-tags' }, tags.map((t) => h('em', null, t))) : null),
      won ? h('div', { class: 'te-got' }, h('div', { class: 'dl-rw' }, things(m.items.map((it) => [it.id, it.n])), coin(m.gold), h('span', { class: 'chip xp' }, `경험치 ${fmt(m.xp)}`)), m.rank ? h('p', { class: 'muted small' }, `이번 주 순위 ${m.rank}위`) : null)
        : h('div', { class: 'dq-tips' }, r.rules.map((k) => h('p', null, h('i', { style: { color: RULES[k].c }, html: mark('r_' + k) }), RULES[k].tip))),
      m.lead || r.lead ? h('div', { class: 'dq-btns' }, h('button', { class: 'btn', onclick: () => send('out') }, '깨기'), h('button', { class: 'btn' + (deeper ? '' : ' primary'), onclick: () => send('again') }, '다시'), deeper ? h('button', { class: 'btn primary', onclick: () => send('next') }, '한 길 더 깊이') : null)
        : h('div', { class: 'dq-btns' }, h('button', { class: 'btn', onclick: () => send('out') }, '깨기'), h('p', { class: 'muted small' }, '더 내려갈지는 이끄는 사람이 고릅니다')),
      clock),
  };
}

// ---------------------------------------------------------------- 깨달음: 가운데에서 뻗는 여섯 갈래 길
let way = null;
const SPOKE = ROAD_IDS.map((k, i) => { const a = -Math.PI / 2 + (i / 6) * Math.PI * 2, pts = []; for (let n = 1; n <= INSIGHT.road; n++) { const t = n / INSIGHT.road, r = 26 + t * 88, w = a + Math.sin(t * Math.PI) * 0.26 * (i % 2 ? -1 : 1); pts.push([Math.round((150 + Math.cos(w) * r * 1.16) * 10) / 10, Math.round((128 + Math.sin(w) * r) * 10) / 10]); } return { k, pts, end: [150 + Math.cos(a) * 128 * 1.12, 128 + Math.sin(a) * 114] }; });
export function insightView(ctx) {
  const I = state.ins, left = insightLeft(I), full = I.n >= INSIGHT.max; way ||= ROAD_IDS.find((k) => I.s[k]) || ROAD_IDS[0]; const v = I.s[way] || 0, R = ROADS[way], add = (n) => net.send({ t: 'hunt', a: 'road', k: way, n });
  const tree = SPOKE.map(({ k, pts, end }) => { const n = I.s[k] || 0, c = ROADS[k].c; return `<g class="in-way${k === way ? ' on' : ''}" data-k="${k}" style="color:${c}"><path d="M${pts.map((p) => p.join(' ')).join('L')}" />${pts.map(([x, y], i) => { const big = INSIGHT.steps.includes(i + 1); return `<circle cx="${x}" cy="${y}" r="${big ? 5.2 : 2.1}" class="${i < n ? 'lit' : ''}${big ? ' big' : ''}"/>`; }).join('')}<circle class="hit" cx="${end[0]}" cy="${end[1]}" r="20"/><circle class="seat" cx="${end[0]}" cy="${end[1]}" r="12.500"/><g class="ic" transform="translate(${end[0] - 8} ${end[1] - 8}) scale(.667)">${mark(ROADS[k].ic).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g></g>`; }).join('');
  const map = h('div', { class: 'in-map', html: `<svg viewBox="0 -6 300 268">${tree}<circle class="core" cx="150" cy="128" r="20"/><text x="150" y="134.500">${left || I.n}</text></svg>` });
  map.onclick = (e) => { const g = e.target.closest?.('.in-way'); if (g) { way = g.dataset.k; ctx.refresh(); } };
  const steps = h('div', { class: 'in-steps' }, INSIGHT.steps.map((n, i) => h('p', { class: v >= n ? 'on' : '' }, h('i', null, n), modText(R.at[i]))));
  const nowT = modText(roadMods(way, v)), nxt = v < INSIGHT.road ? modText(R.per) : '';
  return h('div', { class: 'insg' },
    h('div', { class: 'in-left' }, map, h('div', { class: 'in-bar' }, bar(full ? 1 : I.x / insightCost(I.n), 'xp', full ? '깨달음이 가득 찼습니다' : `${I.n + 1}점째 깨달음까지 ${fmt(insightCost(I.n) - I.x)}`))),
    h('div', { class: 'in-right scroll', 'data-scroll': 'ins', style: { '--c': R.c } },
      h('div', { class: 'in-top' }, h('i', { html: mark(R.ic) }), h('div', null, h('h3', null, R.name), h('p', null, R.line)), h('b', null, v, h('small', null, ` / ${INSIGHT.road}`))),
      h('p', { class: 'in-now' }, nowT || '아직 걷지 않은 길입니다.'), nxt ? h('p', { class: 'in-per' }, `한 점마다 ${nxt}`) : null, steps,
      h('div', { class: 'in-go' }, h('button', { class: 'btn primary', disabled: !left || v >= INSIGHT.road, onclick: () => add(1) }, v >= INSIGHT.road ? '길 끝에 닿음' : left ? '한 점 놓기' : '놓을 점이 없음'), h('button', { class: 'btn', disabled: left < 2 || v >= INSIGHT.road, onclick: () => add(Math.min(10, left, INSIGHT.road - v)) }, `${Math.min(10, Math.max(2, Math.min(left, INSIGHT.road - v)))}점`))));
}
export const insightHead = () => { const left = insightLeft(state.ins), spent = insightSpent(state.ins); return [h('span', { class: 'pn-count' }, '남은 깨달음 ', h('b', { class: left ? 'pt on' : 'pt' }, left)), h('button', { class: 'btn small', disabled: !spent, onclick: async () => { if (await confirmDialog({ title: '길을 되돌아가기', text: `놓은 깨달음 ${spent}점을 모두 되돌립니다. 돈은 들지 않습니다.`, ok: '되돌리기' })) net.send({ t: 'hunt', a: 'unroad' }); } }, '되돌리기')]; };
