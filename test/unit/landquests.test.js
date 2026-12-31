// 새로 드러난 땅의 임무 서른여섯: 맡기부터 마치기까지 차례대로 모두 해 본다
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../sim.js';
import { QUESTS, QUEST_BY_ID, currentObj, ALSO } from '../../shared/quests.js';
import { NPC_BY_ID, SPAWNS, NODE_TYPES, npcHere } from '../../shared/world.js';
import { SIGHT_BY_ID } from '../../shared/sights.js';
import { MONSTERS } from '../../shared/monsters.js';
import { killMonster } from '../../server/game/monsters.js';
import { actMin, actEnd } from '../../shared/acts.js';
import { questCredit } from '../../server/game/quests.js';

const IDS = QUESTS.filter((q) => /^(p[1-7]|i[1-6]|e[1-7]|c[1-9]|r2[2-8])$/.test(q.id)).map((q) => q.id);
const NODE_ITEMS = Object.values(NODE_TYPES).flatMap((n) => JSON.stringify(n).match(/[a-z_0-9]+/g));
const chain = (id) => { const out = []; for (const k of [QUEST_BY_ID[id].prereq, ALSO[id]]) if (k) out.push(...chain(k), k); return out; };
const things = (s) => [...s.w.pawns.values()].filter((e) => e.kind === 'o' && e.usable !== false && !e.gone && [...s.w.scenes.values()].some((c) => c.props.has(e)));
const touch = (s, p, e, sec = 5) => { s.put(p, e.x + 1.2, e.z + 0.2); p.mv = 0; s.send(p, { t: 'touch', id: e.id }); s.run(sec, () => !p.gather); };
const slay = (s, p, c) => { for (const m of [...c.mons]) if (!m.dead) killMonster(s.w, m, p); };

// 놀이: 말을 걸어 열고, 제 시간이 지난 뒤 끝나는 자리에서 마쳤다고 알린다
function doAct(s, p, id, o, done) {
  if (o.k === 'photo') { s.put(p, ...o.at); s.run(1.5); s.send(p, { t: 'act', a: 'photo', id }); s.run(0.3); return; }
  for (let k = 0; k < 4 && !p.act && !done(); k++) { const e = things(s).find((x) => x.act); assert.ok(e, id + ' 놀이 자리'); touch(s, p, e, 1); }
  assert.ok(p.act, id + ' 놀이 시작'); s.run(actMin(o) + 0.5); s.put(p, ...(actEnd(o) || (o.k === 'listen' && o.pts.at(-1)) || o.at)); s.send(p, { t: 'act', a: 'end', v: o.k === 'fork' ? 0 : undefined }); s.run(0.3);
}
function play(s, p, id, o, i) {
  const have = () => p.q.active[id][i], done = () => have() >= o.n, scene = () => s.w.scenes.get(p.id + ':' + id), near = (x, z) => s.put(p, x + 1.5, z + 1);
  if (o.type === 'look') { const g = SIGHT_BY_ID[o.id]; s.put(p, g.x, g.z); s.run(1.5); return; }
  if (o.type === 'play') { while (!done()) questCredit(s.w, p, 'play', o.k || 'kite'); return; }       // 놀이마다의 셈은 sights.test.js 에서
  if (o.type === 'kill') { const sp = SPAWNS.find((a) => a.m === o.target); assert.ok(sp, `${id} ${o.target} 사는 곳`); while (!done()) { const m = s.mob(o.target, sp.x, sp.z); s.put(p, sp.x + 2, sp.z); killMonster(s.w, m, p); } return; }
  if (o.type === 'collect') { assert.ok(SPAWNS.some((a) => MONSTERS[a.m].drops.some((d) => d.id === o.item)) || NODE_ITEMS.includes(o.item), `${id} ${o.item} 나오는 곳`); p.inv[20 + i] = { id: o.item, n: o.n }; s.send(p, { t: 'none' }); s.run(0.3); return; }
  if (o.type === 'act' && o.k === 'photo') return doAct(s, p, id, o, done);
  const at = o.at || o.pts?.[0] || o.path?.[0]; if (o.type === 'tail') s.put(p, ...at); else near(...at);      // 뒤밟기는 너무 다가서면 들킨다
  s.run(8, () => !!scene()); assert.ok(scene(), `${id} ${o.type} 현장`);
  if (o.type === 'track' || o.type === 'steal') for (let k = 0; k < o.n * 3 && !done(); k++) { near(...(o.type === 'track' ? o.pts[Math.min(have(), o.n - 1)] : o.pts[k % o.n])); s.run(1.2); const c = scene(); if (c) slay(s, p, c); const [e] = things(s); if (e) touch(s, p, e); for (const m of [...s.w.monsters.values()]) if (!m.dead && !m.sc) killMonster(s.w, m, p); }
  if (o.type === 'slay') { s.run(6, () => scene()?.foe || scene()?.mons.size); const c = scene(), m = c.foe || [...c.mons][0]; assert.ok(m, id + ' 이름난 놈'); if (o.name) assert.ok(m.def.name.includes(o.name) || s.w.entityMsg(m).nm, id); killMonster(s.w, m, p); s.run(1); }
  if (o.type === 'escort') { s.run(260, () => { if (done()) return true; const c = scene(); if (c?.e) { s.put(p, c.e.x + 1.5, c.e.z); slay(s, p, c); } return false; }); }
  if (o.type === 'tail') { s.run(160, () => { const c = scene(); if (done() || !c?.e) return done(); const a = Math.atan2(p.x - c.e.x, p.z - c.e.z), d = Math.hypot(p.x - c.e.x, p.z - c.e.z); if (c.eye === 0) { if (d > 13) s.put(p, c.e.x + Math.sin(a) * 12, c.e.z + Math.cos(a) * 12); p.mv = 1; } else p.mv = 0; return false; }); }
  if (o.type === 'defend') { const g = things(s).find((e) => e.type === 'gong'); assert.ok(g, id + ' 징'); touch(s, p, g, 1.5); s.run(o.sec + 12, () => { const c = scene(); if (c) slay(s, p, c); return done(); }); }
  if (o.type === 'act') doAct(s, p, id, o, done);
  if (o.type === 'courier') { touch(s, p, things(s)[0], 2); assert.ok(p.carry, id + ' 짐'); const n = NPC_BY_ID[o.to]; s.put(p, n.x + 2, n.z + 1.5); s.run(0.6); }
}

test('서른여섯이 모두 있고, 땅마다 이어진다', () => {
  assert.equal(IDS.length, 36); for (const id of IDS) for (const k of chain(id)) assert.ok(QUEST_BY_ID[k], `${id} 앞 임무 ${k}`);
});
// 이 땅들 밖의 놀이 임무도 하나하나 끝까지 해 본다
const PLAYS = QUESTS.filter((q) => !IDS.includes(q.id) && q.obj.some((o) => o.type === 'act')).map((q) => q.id), HERE = new Set(['look', 'play', 'kill', 'collect', 'act', 'track', 'steal', 'slay', 'escort', 'tail', 'defend', 'courier']);
const SETS = { ...Object.fromEntries(['p', 'i', 'e', 'c', 'r'].map((k) => [k, IDS.filter((x) => x[0] === k)])), '놀이 1': PLAYS.filter((_, i) => i % 2), '놀이 2': PLAYS.filter((_, i) => i % 2 === 0) };
for (const part of Object.keys(SETS)) test('처음부터 끝까지: ' + part, () => {
  for (const id of SETS[part]) {
    const q = QUEST_BY_ID[id], n = NPC_BY_ID[q.giver], s = new Sim(), p = s.join('swordsman', Math.min(Math.max(q.lv, 1) + 1, 49), [n.x + 1.5, n.z + 1]); p.stats.mhp = p.hp = 1e7;
    p.q.done.push(...chain(id)); assert.ok(npcHere(n, p.q.done), `${id} 맡기는 이가 자리에 있다`); s.run(0.3);
    s.send(p, { t: 'qAccept', id }); assert.ok(p.q.active[id], id + ' 맡기: ' + JSON.stringify(s.got(p, 'sys').at(-1) || s.got(p, 'err').at(-1) || ''));
    q.obj.forEach((o, i) => { if (HERE.has(o.type)) play(s, p, id, o, i); else p.q.active[id][i] = o.n; if (o.type !== 'collect') assert.ok(p.q.active[id][i] >= o.n, `${id} ${i}번째 ${o.type} ${p.q.active[id][i]}/${o.n}`); });
    const e = NPC_BY_ID[q.turnIn]; assert.ok(npcHere(e, [...p.q.done]), id + ' 받는 이가 자리에 있다'); s.put(p, e.x + 1.5, e.z + 1); p.mv = 0; s.run(0.4); const xp = p.xp, gold = p.gold;
    s.send(p, { t: 'qTurnIn', id }); assert.ok(!p.q.active[id], `${id} 마치기: ` + JSON.stringify([currentObj(q, p.q.active[id] || []), s.got(p, 'sys').at(-1)])); assert.ok(p.gold > gold && (p.xp !== xp || q.rep), id + ' 상'); assert.deepEqual(s.errors, [], id);
    s.run(0.6); assert.deepEqual(s.staleScenes(p), [], id + ' 마친 뒤에도 남은 현장 표시');
  }
});
