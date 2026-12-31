// 전체 점검에서 찾아 고친 것들. 다시 어긋나지 않게 끝에서 끝까지 확인한다
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { Sim as Base } from '../sim.js';
import { QUESTS, QUEST_BY_ID, ALSO, questOpen } from '../../shared/quests.js';
import { NPCS, NPC_BY_ID, landNo, landOpen, openLand, npcHere, walkable } from '../../shared/world.js';
import { DUNGEONS, DUNGEON_IDS, minAt, roomPos } from '../../shared/dungeons.js';
import { dailyQuests } from '../../shared/daily.js';
import { SPAWNS } from '../../shared/world.js';
import { makeOrders, orderTowns, canGet } from '../../shared/orders.js';
import { SHELLS, standable } from '../../shared/forms.js';
import { HUNT } from '../../shared/dreamhunt.js';
import { MAX_LEVEL } from '../../shared/constants.js';
import { giveItems } from '../../server/game/rewards.js';
import { begin, skipTo } from '../../server/game/dungeon.js';
import { killMonster } from '../../server/game/monsters.js';
import { killPlayer } from '../../server/game/combat.js';
import { saveData } from '../../server/game/player.js';
import { backPoint } from '../../server/game/form.js';

// 화면 쪽 길 안내를 서버 없이 그대로 불러온다(그림·소리는 빈 껍데기)
const root = new URL('../../', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`
const root = ${JSON.stringify(root)}, keep = new Set(['state.js', 'pathfind.js', 'nav.js', 'pick.js']);
export const resolve = (s, c, n) => { if (s.startsWith('@shared/')) return n(root + 'shared/' + s.slice(8), c);
  if (c.parentURL?.endsWith('/client/src/nav.js') && s.startsWith('.') && !keep.has(s.split('/').pop())) return { url: 'data:text/javascript,' + encodeURIComponent('export const openPanel=()=>{},closePanels=()=>{},myHorse=()=>null,net={send(){}};'), shortCircuit: true };
  return n(s, c); };
export const load = async (u, c, n) => { const r = await n(u, c); return u.endsWith('/engine/scatter.js') ? { ...r, source: String(r.source) + '\\nexport const __put = addCollider;' } : r; };`));
globalThis.window ??= {}; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document ??= { addEventListener() {}, documentElement: { style: {} }, createElement: () => ({ style: {}, getContext: () => null }) };
const nav = await import('../../client/src/nav.js'), { state, events } = await import('../../client/src/state.js');

class Sim extends Base {
  drop(p) { this.w.removePlayer(p); }
  back(p) {
    const sv = this.saved.get(p.charId), out = [], ws = { readyState: 1, bufferedAmount: 0, send: (m) => out.push(JSON.parse(m)), close() {}, terminate() {} };
    const q = this.w.addPlayer(ws, { id: p.charId, account_id: p.accountId, name: p.name, class_id: p.classId, level: sv.lv, xp: sv.xp, rev: 1, data: sv.data }, { id: p.accountId, role: 'user', muted_until: 0 });
    q.out = out; return q;
  }
}
const before = (id, out = new Set()) => { for (const k of [QUEST_BY_ID[id].prereq, ALSO[id]]) if (k && !out.has(k)) { before(k, out); out.add(k); } return out; };
const count = (p, id) => p.inv.reduce((n, i) => n + (i?.id === id ? i.n : 0), 0);

const guide = () => new nav.Navigator({ fold: { front: () => ({ x: -31, z: 240 }) }, tg: { front: () => ({ x: -12.9, z: 159.3 }) }, nm: { goal: () => null, tip: () => '밤장' }, trace: { goal: () => null }, ents: { map: new Map(), props: [], get() {}, greet() {} }, player: { ent: null, setAuto() {}, cancelChannel() {}, dodgeDanger: () => false, updateInteract() {}, interact() {} }, tale: { talk() {} }, home: {}, riding: { call: () => false, off() {} }, input: { reset() {} } });

test('길찾기: 비스듬한 얇은 담을 뚫거나 그 앞에서 맴돌지 않고 돌아간다', async () => {
  const pf = await import('../../client/src/pathfind.js'), sc = await import('../../client/src/engine/scatter.js'), out = [0, 0], X = 60, Z = 20, N = guide(), dt = 1 / 30;
  const rot = 0.38, len = 22; sc.__put({ x: X, z: Z, hw: len / 2, hd: 0.15, cos: Math.cos(rot), sin: Math.sin(rot), camH: 0 }, len / 2 + 1.5);
  for (let dx = -4; dx <= 4; dx += 0.7) for (const s of [1, -1]) for (const D of [5, 7.5, 9]) {
    const me = { x: X + dx, z: Z + D * s, horse: 0 }, from = [me.x, me.z]; Object.assign(state, { me: { ...me, lv: 50, dead: false }, horses: { ...state.horses, on: 0 }, quests: { active: {}, done: [], rep: {} } }); N.game.player.ent = me; let t = 0;
    N.go({ type: 'point', x: X + dx * 0.5, z: Z - D * s, r: 1.9 });
    const tr = []; for (; N.goal && t < 30; t += dt) { if (Math.round(t / dt) % 15 === 0) tr.push(me.x.toFixed(1) + ',' + me.z.toFixed(1)); N.update(dt); const mv = N.goal && N.think(dt).move; if (!mv) continue; const l = Math.hypot(...mv) || 1; sc.resolveCollision(me.x + (mv[0] / l) * 6 * dt, me.z + (mv[1] / l) * 6 * dt, 0.42, out); if (pf.passableStep(me.x, me.z, ...out)) [me.x, me.z] = out; state.me.x = me.x; state.me.z = me.z; }
    assert.ok(t < 12 && Math.hypot(X + dx * 0.5 - me.x, Z - D * s - me.z) < 4.2, `${from.map((v) => v.toFixed(1))} 에서 ${me.x.toFixed(1)}, ${me.z.toFixed(1)} 에 걸렸다(${t.toFixed(0)}초) ${tr.slice(0, 30).join(' ')} P${JSON.stringify(N.path)} ${N.i}`);
  }
});

test('길 안내: 모든 임무의 모든 목표가 갈 곳을 알거나 무엇을 할지 말해 준다', () => {
  const N = guide();
  let said = []; events.on('sys', (m) => said.push(m.text)); const dead = [];
  for (const q of QUESTS) {
    const g0 = NPC_BY_ID[q.giver] || { x: 0, z: 230 };
    for (let i = 0; i <= q.obj.length; i++) {
      Object.assign(state, { me: { x: g0.x, z: g0.z, lv: q.lv, dead: false }, inv: [], life: { gather: { lv: 1 } }, quests: { active: { [q.id]: q.obj.map((o, k) => (k < i ? o.n : 0)) }, done: [...before(q.id)], rep: {} } });
      state.inv = q.obj.slice(0, i).filter((o) => o.type === 'collect').map((o) => ({ id: o.item, n: o.n }));
      said = []; let g; try { g = nav.questGoal(q.id); } catch (e) { dead.push(`${q.id} ${i} ${e.message}`); continue; }
      if (g || (q.bird && i === q.obj.length)) continue;
      N.toQuest(q.id); if (!said.length) dead.push(`${q.id} ${q.name} ${i} ${q.obj[i]?.type || '보고'}`);
    }
  }
  assert.deepEqual(dead, []);
  // 아직 못 가는 땅을 누르면 언제 어떻게 가는지 말해 준다
  for (const [lv, z, re] of [[10, -600, /레벨/], [30, -1500, /레벨/], [50, -1500, /다리/], [30, -2100, /레벨/], [50, -2100, /달배/]]) { Object.assign(state, { me: { x: 0, z: 230, lv, dead: false }, quests: { active: {}, done: [], rep: {} } }); said = []; assert.equal(N.go({ type: 'point', x: 0, z, r: 2 }), false, `${lv} ${z}`); assert.match(said[0] || '', re); }
});

test('훔치기: 어느 자리로 먼저 가도 물건이 놓여 있다', () => {
  let n = 0;
  for (const q of QUESTS) for (const [i, o] of q.obj.entries()) if (o.type === 'steal') for (const [x, z] of o.pts) {
    const s = new Sim(), p = s.join('archer', q.lv, [x + 2, z + 2]); p.q.active[q.id] = q.obj.map((v, j) => (j < i ? v.n : 0)); s.run(1.6); n++;
    assert.ok([...s.w.pawns.values()].some((e) => e.kind === 'o' && e.type === o.prop && Math.hypot(e.x - x, e.z - z) < 4), `${q.id} ${x},${z}`);
  }
  assert.ok(n >= 6);
});

test('오늘의 일: 아직 못 가는 땅의 사냥감은 나오지 않는다', () => {
  assert.equal(openLand(10, []), 0); assert.equal(openLand(MAX_LEVEL, QUESTS.map((q) => q.id)), 3); assert.ok(landOpen(1, 50, []) && !landOpen(2, 50, []));
  const land = {}; for (const s of SPAWNS) land[s.m] = Math.min(land[s.m] ?? 9, landNo(s.z));
  for (let L = 0; L < 4; L++) for (const lv of [1, 12, 24, 31, 38, 50]) for (let d = 1; d < 29; d++) {
    const l = dailyQuests(`2027-02-${String(d).padStart(2, '0')}`, lv, '', L); assert.equal(l.length, 3); assert.equal(l[0].obj.type, 'kill'); assert.ok(land[l[0].obj.target] <= L, `Lv${lv} 땅${L} ${l[0].obj.target}`);
  }
});

test('마을 부탁: 그 레벨과 솜씨로 구할 수 있는 것만 부탁한다', () => {
  const kinds = ['gather', 'fish', 'cook', 'smith', 'trade', 'brew', 'clay', 'alch'];
  for (const [lv, k] of [[8, 1], [15, 4], [22, 8], [30, 12], [38, 18], [50, 30]]) for (const home of [false, true]) for (const T of orderTowns(lv)) for (let d = 1; d < 15; d++) {
    const life = Object.fromEntries(kinds.map((x) => [x, { lv: k, xp: 0 }])), l = makeOrders(`2027-03-${String(d).padStart(2, '0')}`, T.id, life, d, { lv, home });
    assert.ok(l.length >= 1, `${T.id} Lv${lv}`); for (const [id] of l) assert.ok(canGet(id, { lv, home, life, land: landNo(T.z) }), `${T.id} Lv${lv} ${id}`);
  }
});

test('맡을 때 주는 재료: 자리가 있으면 받고, 없으면 까닭을 듣고 다음에 맡는다', () => {
  for (const id of ['l14', 'n2']) {
    const q = QUEST_BY_ID[id], n = NPC_BY_ID[q.giver], s = new Sim(), p = s.join('mage', 45, [n.x + 1.5, n.z + 1]); p.q.done.push(...before(id)); s.run(0.3);
    p.inv = p.inv.map(() => ({ id: 'w_sword_1', n: 1, r: 0 })); s.send(p, { t: 'qAccept', id }); assert.ok(!p.q.active[id], id); assert.match(s.got(p, 'sys').at(-1).text, /자리가 없습니다/);
    p.inv[0] = p.inv[1] = null; s.send(p, { t: 'qAccept', id }); assert.ok(p.q.active[id], id); for (const [it, k] of q.give) assert.equal(count(p, it), k, it);
  }
  assert.ok(!questOpen(QUEST_BY_ID.p7, [QUEST_BY_ID.p7.prereq].filter((x) => x !== 'p3'))); assert.ok(questOpen(QUEST_BY_ID.p7, [...before('p7')]));
  const kim = NPCS.find((n) => n.id === 'salt_kim'); assert.ok(npcHere(kim, ['p7'])); assert.ok(!npcHere(kim, ['p3', 'p7']));
});

test('가방이 가득 차도 애써 얻은 보상은 우편으로 간다', async () => {
  const sent = [], db = new Proxy({}, { get: (_, k) => (k === 'sendMail' || k === 'addMail' ? async (...a) => { sent.push(a); return { id: 1, items: [], at: 0, ...a[1] }; } : k === 'then' ? undefined : async () => (k === 'countMails' ? 0 : [])) });
  const s = new Sim({ db }), p = s.join('swordsman', 20); p.inv = p.inv.map(() => ({ id: 'w_sword_1', n: 1, r: 0 }));
  assert.equal(giveItems(s.w, p, [{ id: 'essence', n: 5 }]).length, 0); assert.match(s.got(p, 'sys').at(-1).text, /가방/);
  s.clear(p); giveItems(s.w, p, [{ id: 'essence', n: 5 }], '시험 상'); await new Promise(setImmediate); assert.equal(sent.length, 1); assert.deepEqual(sent[0][1].items, [{ id: 'essence', n: 5 }]); assert.match(s.got(p, 'sys').at(-1).text, /우편함/);
  p.inv[0] = null; s.clear(p); assert.equal(giveItems(s.w, p, [{ id: 'essence', n: 5 }], '시험 상').length, 1); assert.equal(s.got(p, 'sys').length, 0);
});

test('던전: 만렙이면 모든 던전의 모든 난이도에 들어갈 레벨이 된다', () => {
  for (const id of DUNGEON_IDS) for (const h of [0, 1, 2]) assert.ok(minAt(DUNGEONS[id], h) <= MAX_LEVEL, `${id} ${h}`);
  const s = new Sim(), p = s.join('mage', MAX_LEVEL); s.run(5); s.send(p, { t: 'dunGo', d: 'night', hard: 1, solo: true }); s.run(0.3); assert.equal(p.run?.hard, 1);
});

test('던전: 이긴 뒤 끊겨도 보물이 저장되고, 이기는 순간 끊겨 있던 사람도 제 몫을 받는다', () => {
  const s = new Sim(), a = s.join('swordsman', 14), b = s.join('mage', 14); s.run(5); begin(s.w, [a, b], DUNGEONS.temple, 0); s.run(0.2); a.graceUntil = b.graceUntil = s.t + 1e9;
  skipTo(s.w, a, 5, true); s.run(2); const run = a.run, [x, z] = roomPos(run.dun, run.dun.boss.room); s.put(b, x, z); s.run(1); const ess = count(b, 'essence');
  s.drop(a); s.run(3); killMonster(s.w, run.boss, b); s.run(3); assert.equal(run.state, 'won'); assert.equal(b.dun.n.temple, 1);
  const a2 = s.back(a); s.run(1); assert.equal(a2.run, run); assert.equal(a2.dun.n.temple, 1); assert.equal(a2.dun.got.temple, 1);
  s.drop(a2); s.run(0.5); const a3 = s.back(a); s.run(0.3); assert.equal(a3.dun.n.temple, 1); assert.ok(count(a3, 'essence') > 0); assert.ok(!a3.run);
  s.drop(b); s.run(0.5); assert.ok(count(s.back(b), 'essence') > ess, '열지 못한 보물도 남는다'); assert.deepEqual(s.errors.filter((e) => !/읽기 오류|정리 오류/.test(e)), []);
});

test('던전에서 쓰러진 채 끊기면 넋을 하나 쓰고 반쯤 회복해 돌아온다', () => {
  const s = new Sim(), p = s.join('swordsman', 14); s.run(5); begin(s.w, [p], DUNGEONS.temple, 0); s.run(1); const lives = p.run.lives;
  killPlayer(s.w, p, 0); s.run(0.5); s.drop(p); s.run(2); const q = s.back(p); s.run(0.2); assert.ok(q.run); assert.equal(q.run.lives, lives - 1); assert.ok(!q.dead); assert.ok(q.hp > q.stats.mhp * 0.4, `${q.hp}`);
});

test('밤의 뱃속: 다시 들어오면 떠도는 별빛과 별돌의 차례를 다시 알려 준다', () => {
  for (const [kind, k] of [['dipper', 'show'], ['drift', 'drift']]) {
    const s = new Sim(), p = s.join('swordsman', 50), m = s.join('mage', 50); s.run(5); begin(s.w, [p, m], DUNGEONS.night, 0); s.run(0.2); p.graceUntil = m.graceUntil = s.t + 1e9;
    const run = p.run, at = run.defs.findIndex((o) => o?.lamp && o.kind === kind); { const [x, z] = roomPos(run.dun, at); s.put(p, x, z); } s.run(2); { const [x, z] = roomPos(run.dun, run.room); s.put(m, x + 1, z); } s.run(0.3); if (kind === 'dipper') { for (const e of [...run.mons]) killMonster(s.w, e, m); s.run(12); assert.equal(run.st.phase, 'walk'); }
    s.drop(p); s.run(1); const q = s.back(p); q.graceUntil = s.t + 1e9; s.run(4); assert.ok(s.got(q, 'dun', (x) => x.s === 'nt' && x.k === k).length >= 1, k);
  }
});

test('꿈사냥: 이끌던 사람이 떠나면 남은 사람이 다음을 고른다', () => {
  const n = NPC_BY_ID[HUNT.npc], s = new Sim(), a = s.join('swordsman', 50, [n.x + 1, n.z + 1]), b = s.join('mage', 50, [n.x + 1, n.z + 2]); s.run(3);
  s.send(a, { t: 'partyReq', id: b.id }); s.send(b, { t: 'partyAns', id: a.id, ok: true }); s.run(0.2); s.send(a, { t: 'hunt', a: 'go', d: 1 }); s.run(0.3); s.send(b, { t: 'trialAns', ok: true }); s.run(8); const run = a.run; assert.ok(run?.hunt && b.run === run);
  s.run(60, () => { for (const p of [a, b]) if (p.run && !p.dead) killPlayer(s.w, p, null); return run.state === 'over'; }); assert.equal(run.state, 'over'); assert.equal(s.got(b, 'hunt', (m) => m.s === 'lost')[0].lead, 0);
  s.clear(b); s.send(a, { t: 'trialLeave' }); s.run(0.5); assert.equal(s.got(b, 'hunt', (m) => m.s === 'lead').length, 1); s.send(b, { t: 'hunt', a: 'again' }); s.run(0.3); assert.notEqual(b.run?.state, 'over');
});

test('둔갑: 물속에서 다른 곳으로 들어가면 마지막으로 밟은 땅으로 돌아온다', () => {
  const [wx, wz] = [SHELLS[1].x, SHELLS[1].z]; let x = wx; while (!standable(x, wz) && x < wx + 90) x += 0.5;
  const s = new Sim(), p = s.join('swordsman', 40, [x, wz], { dos: { f: ['su'], s: [], tal: 0, day: '', dig: 0 } }); s.run(5); s.send(p, { t: 'form', f: 'su' }); assert.equal(p.form, 'su');
  for (let i = 0; i < 300 && Math.hypot(p.x - wx, p.z - wz) > 0.6; i++) { const d = Math.hypot(wx - p.x, wz - p.z), k = Math.min(d, 0.5) / d; s.send(p, { t: 'mv', x: p.x + (wx - p.x) * k, z: p.z + (wz - p.z) * k, r: 0, m: 1, y: -0.8 }); s.run(0.1); }
  assert.ok(!standable(p.x, p.z)); s.send(p, { t: 'trialGo', solo: true }); s.run(1); assert.ok(p.run); assert.ok(standable(p.ret.x, p.ret.z)); s.send(p, { t: 'trialLeave' }); s.run(1); assert.ok(!p.run && walkable(p.x, p.z), `${p.x} ${p.z}`);
  const q = s.join('mage', 10, [3, 230]); assert.deepEqual(backPoint(q), { x: q.x, z: q.z, r: q.r });
});

test('밤장: 접속할 때 지난날의 기록이 지워진다', () => {
  const s = new Sim(), a = s.join('swordsman', 20); a.nm.t = 31; a.nm.day = '2020-01-01'; const b = s.join('swordsman', 20, null, JSON.parse(JSON.stringify(saveData(a, s.t)))); assert.equal(b.nm.t, 0);
});

test('자취 찾기: 처음에는 근처까지, 거기서 또 누르면 바로 앞까지 데려간다', () => {
  Object.assign(state, { me: { x: 2, z: 231, lv: 2, dead: false }, quests: { active: { f1: [0, 0] }, done: ['m1'], rep: {} } }); const far = nav.questGoal('f1');
  Object.assign(state.me, { x: far.x + 5, z: far.z + 5 }); const near = nav.questGoal('f1'); assert.equal(far.r, 8); assert.ok(near.r <= 2 && near.x === far.x);
});
