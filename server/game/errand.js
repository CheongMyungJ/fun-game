// 임무 현장: 들판에 차려지는 목표(자취 쫓기, 이름난 놈, 길동무, 뒤밟기, 수수께끼, 되찾기, 나르기, 지키기)
// 현장은 임무를 맡은 사람이 가까이 오면 차려지고 멀어지면 걷힌다. 같은 임무를 하는 파티원은 한 현장을 함께 쓴다.
import { QUEST_BY_ID, SCENE_TYPES, RIDDLES, sceneLevel, currentObj, slayName } from '../../shared/quests.js';
import { MONSTERS, eliteDef, scaleDef } from '../../shared/monsters.js';
import { NPC_BY_ID } from '../../shared/world.js';
import { ST_STEALTH } from '../../shared/protocol.js';
import { ACTS, FORKS, actMin, actEnd } from '../../shared/acts.js';
import { josa } from '../../shared/josa.js';
import { MATES, mateLook } from '../../shared/mates.js';
import { createMonster, removeMonster, engage, spotNear } from './monsters.js';
import { createPawn, removePawn, setProp } from './pawns.js';
import { partyOf, partyPlayers } from './party.js';
import { take, carryEnd } from './dungeon.js';
import { gridOf } from './aoi.js';
import { stopLife } from './life.js';
import { dismount } from './horse.js';
import { standUp } from './inn.js';
import { countDeed } from './deeds.js';
import { isInt } from './util.js';

const NEAR = 62, FAR = 100, REACH = 85;
const RETRY = 5;                        // 실패한 뒤 다시 차려지는 데 걸리는 초
const dist = (a, x, z) => Math.hypot(a.x - x, a.z - z);

// ---------------------------------------------------------------- 함께하는 사람
function shares(world, sc, q) {
  if (q === sc.p) return true;
  if (sc.o.type === 'courier' || sc.o.type === 'act' || q.grid) return false;
  const party = partyOf(world, sc.p);
  if (!party || partyOf(world, q) !== party) return false;
  const prog = q.q.active[sc.q.id];
  return !!prog && currentObj(sc.q, prog) === sc.i;
}
function members(world, sc) {
  const party = partyOf(world, sc.p);
  return party ? partyPlayers(party).filter((q) => !q.gone && shares(world, sc, q) && (q === sc.p || dist(q, sc.x, sc.z) < REACH)) : [sc.p];
}
const able = (world, sc) => members(world, sc).filter((p) => !p.dead && !p.gone && !p.grid);
function closest(world, sc, x, z) {
  let best = null, bd = Infinity;
  for (const p of able(world, sc)) { const d = dist(p, x, z); if (d < bd) { bd = d; best = p; } }
  return [best, bd];
}
const tell = (world, sc, obj) => { for (const p of members(world, sc)) world.send(p, { t: 'sc', id: sc.q.id, ...obj }); };
const line = (world, sc, txt, bad = 0) => { if (txt) tell(world, sc, { s: 'line', txt, bad: bad || undefined }); };

// 진척. 목표를 마쳤으면 현장을 걷는다
function credit(world, sc, n = 1) {
  for (const p of members(world, sc)) {
    const prog = p.q.active[sc.q.id];
    if (!prog) continue;
    prog[sc.i] = Math.min(sc.o.n, (prog[sc.i] || 0) + n);
    world.sendQuests(p);
  }
  const done = (sc.p.q.active[sc.q.id]?.[sc.i] || 0) >= sc.o.n;
  if (done) { stop(world, sc, true); scanPlayer(world, sc.p); }
  return done;
}
const progress = (sc) => sc.p.q.active[sc.q.id]?.[sc.i] || 0;

// ---------------------------------------------------------------- 차리고 걷기
function prop(world, sc, type, x, z, o = {}) {
  const e = createPawn(world, { kind: 'o', type, x, z, only: (p) => shares(world, sc, p), ...o });
  sc.props.add(e);
  return e;
}
function drop(world, sc, e) { if (e) { sc.props.delete(e); removePawn(world, e); } }
function friend(world, sc, who, x, z, o = {}) {
  const foe = scaleDef(MONSTERS[sc.o.foes?.[0]?.find?.((v) => typeof v === 'string') || 'imp'], sc.lv);
  const e = createPawn(world, {
    kind: 'e', type: who.prop || (who.mon ? 'm:' + who.mon + (who.sc ? '*' + who.sc : '') : 'mate'), name: who.name, npcLook: who.look, ...(who.mate ? { classId: MATES[who.mate].cls, look: mateLook(who.mate, 1) } : who.lk ? { classId: who.cls, look: who.lk } : null), x, z, lv: sc.lv, guard: 0, ghost: who.ghost ? 1 : 0,
    hp: Math.round(foe.atk * (who.hp || 13)), ...o,
  });
  sc.props.add(e);
  return e;
}
// 현장의 몬스터를 부른다. 가까운 사람이나 지킬 것에게 바로 덤빈다
function call(world, sc, id, n, x, z, far = 14, aim = null) {
  const extra = Math.max(0, able(world, sc).length - 1), out = [], a0 = Math.random() * Math.PI * 2;
  const def = { ...scaleDef(MONSTERS[id], sc.lv, { hp: 0.6, atk: 0.8 }), aggro: 26, leash: 70 };
  for (let i = 0; i < n + extra; i++) {
    const a = a0 + (i / (n + extra)) * 2.2 + Math.random() * 0.4;
    const [sx, sz] = spotNear(def, x + Math.sin(a) * far, z + Math.cos(a) * far, 3);
    const m = createMonster(world, def, sx, sz);
    m.sc = sc; m.awake = true; sc.mons.add(m); out.push(m);
    const t = aim && i % 2 === 0 ? aim : closest(world, sc, sx, sz)[0] || aim;
    if (t) engage(world, m, t, true);
  }
  return out;
}
const scatter = (world, sc) => { for (const m of [...sc.mons]) removeMonster(world, m); sc.mons.clear(); };

const keyOf = (p, id) => p.id + ':' + id;
function open(world, p, q, i) {
  const o = q.obj[i], k = KIND[o.type];
  const sc = { key: keyOf(p, q.id), p, q, i, o, k, lv: sceneLevel(q, p.lv), x: 0, z: 0, props: new Set(), mons: new Set(), hud: null, sent: '', sentAt: 0, wait: 0, seen: new Set() };
  [sc.x, sc.z] = k.spot(o, progress(sc), sc);
  world.scenes.set(sc.key, sc);
  k.start(world, sc);
  return sc;
}
// 이 사람의 화면에서 현장 표시를 걷는다. 그새 같은 임무의 자기 현장을 차렸으면 그대로 둔다
function over(world, sc, q, ok = false) { if (!q.gone && !world.scenes.has(keyOf(q, sc.q.id))) world.send(q, { t: 'sc', id: sc.q.id, s: 'end', ok: ok ? 1 : 0 }); }
export function stop(world, sc, ok = false) {
  if (world.scenes.get(sc.key) !== sc) return;
  world.scenes.delete(sc.key);
  scatter(world, sc);
  const c = sc.p.carry;
  if (c?.sc === sc) { c.lost = null; carryEnd(world, sc.p); }
  if (sc.p.riddle?.sc === sc) sc.p.riddle = null;
  if (sc.p.act?.sc === sc) actOver(world, sc.p);
  // 표시를 본 사람 모두에게 끝을 알린다. 파티원은 목표를 마친 순간 이 현장의 사람이 아니게 되므로 본 사람으로 센다
  for (const q of new Set([sc.p, ...sc.seen])) over(world, sc, q, ok);
  sc.seen.clear();
  // 마친 자리는 잠깐 두었다가 치운다
  const left = [...sc.props];
  if (!ok) for (const e of left) removePawn(world, e);
  else { for (const e of left) if (e.kind === 'o') setProp(world, e, e.s, false); else e.bait = false; world.schedule(world.now + 2600, () => { for (const e of left) removePawn(world, e); }); }
}
// 실패: 잠시 뒤 다시 차린다
function fail(world, sc, why) {
  line(world, sc, why, 1);
  scatter(world, sc);
  for (const e of [...sc.props]) { if (!e.dead) { drop(world, sc, e); continue; } sc.props.delete(e); world.schedule(world.now + 1500, () => removePawn(world, e)); }
  sc.wait = world.now + RETRY * 1000; sc.hud = { txt: '잠시 뒤 다시 시작합니다', until: sc.wait };
}

// 한 사람의 임무를 훑어 차릴 현장을 찾는다
export function scanPlayer(world, p) {
  if (p.grid || p.gone) return;
  for (const [id, prog] of Object.entries(p.q.active)) {
    const q = QUEST_BY_ID[id], i = q ? currentObj(q, prog) : -1;
    if (i < 0 || !SCENE_TYPES.has(q.obj[i].type) || world.scenes.has(keyOf(p, id))) continue;
    const o = q.obj[i], K = KIND[o.type], [x, z] = K.near?.(o, p) || K.spot(o, prog[i] || 0, null);
    if (dist(p, x, z) > NEAR) continue;
    if ([...world.scenes.values()].some((s) => s.q === q && shares(world, s, p) && dist(p, s.x, s.z) < REACH)) continue;    // 파티원의 현장에 끼어 있다
    open(world, p, q, i);
  }
}

export function updateScenes(world, now, dt) {
  for (const sc of [...world.scenes.values()]) {
    const p = sc.p, prog = p.q.active[sc.q.id];
    if (p.gone || p.grid || !prog || currentObj(sc.q, prog) !== sc.i) { stop(world, sc); continue; }
    if (!sc.k.roam?.(sc) && dist(p, sc.x, sc.z) > FAR) { stop(world, sc); continue; }
    for (const m of sc.mons) if (m.dead) sc.mons.delete(m);
    if (sc.wait) { if (now >= sc.wait) { sc.wait = 0; sc.k.start(world, sc); } }
    else sc.k.tick?.(world, sc, now, dt);
    if (world.scenes.get(sc.key) !== sc) continue;      // 이번 틱에 끝났다. 끝난 뒤에 모습을 또 보내면 화면에 남는다
    if (sc.hud && now >= sc.sentAt) {
      sc.sentAt = now + 250;
      const s = JSON.stringify({ t: 'sc', s: 'on', id: sc.q.id, k: sc.o.type, x: Math.round(sc.x), z: Math.round(sc.z), ...sc.hud });
      const here = new Set(members(world, sc)), fresh = s !== sc.sent; sc.sent = s;
      for (const q of sc.seen) if (!here.has(q)) { sc.seen.delete(q); over(world, sc, q); }        // 멀어졌거나 파티를 떠난 사람
      for (const q of here) if (fresh || !sc.seen.has(q)) { sc.seen.add(q); world.send(q, s); }
    }
  }
}
export function scanScenes(world) { for (const p of world.players.values()) scanPlayer(world, p); }

// 현장의 몬스터가 쓰러졌을 때
export function sceneKill(world, m) {
  const sc = m.sc;
  sc.mons.delete(m);
  if (world.scenes.get(sc.key) === sc && !sc.wait) sc.k.kill?.(world, sc, m);
}
// 짐을 든 채 맞았을 때
export function carryHurt(world, p) {
  const c = p.carry;
  if (!c?.sc || c.frail === undefined) return;
  if (--c.frail <= 0) carryEnd(world, p, '짐이 부서졌습니다. 처음 자리에서 다시 받으세요.');
  else line(world, c.sc, `짐에 금이 갔습니다. ${c.frail}번 더 맞으면 부서집니다.`, 1);
}

// ---------------------------------------------------------------- 길
function measure(path) {
  const seg = [0];
  for (let i = 1; i < path.length; i++) seg.push(seg[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  return seg;
}
function along(path, seg, d) {
  let i = 1;
  while (i < path.length - 1 && seg[i] < d) i++;
  const k = Math.max(0, Math.min(1, (d - seg[i - 1]) / (seg[i] - seg[i - 1]))), a = path[i - 1], b = path[i];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[0] - a[0], b[1] - a[1])];
}
function walk(world, sc, e, speed, dt) {
  sc.d = Math.min(sc.len, sc.d + speed * dt);
  const [x, z, r] = along(sc.o.path, sc.seg, sc.d);
  e.r = r; e.mv = 1;
  world.moveEnt(e, x, z);
  sc.x = x; sc.z = z;
}
function halt(world, e, r = e.r) { if (e.mv || e.r !== r) { e.mv = 0; e.r = r; world.markMoved(e); } }

// ---------------------------------------------------------------- 종류마다의 일
// spot(목표, 진행) 현장의 자리, start 차리기, tick 매 틱, kill 몬스터가 쓰러졌을 때, roam 자리를 벗어나도 걷지 않는가
const KIND = {
  track: {
    spot: (o, n) => o.pts[Math.min(n, o.pts.length - 1)],
    start(world, sc) {
      const j = progress(sc), o = sc.o, [x, z] = o.pts[j], [nx, nz] = o.pts[Math.min(j + 1, o.pts.length - 1)];
      sc.x = x; sc.z = z;
      const r = j + 1 < o.pts.length ? Math.atan2(nx - x, nz - z) : 0;
      const e = prop(world, sc, o.prop, x, z, { r, hold: o.sec ? 0.5 : 1.3, use: () => {
        line(world, sc, o.say?.[j]);
        setProp(world, e, 1, false);
        if (o.prop === 'sprout') world.schedule(world.now + 500, () => drop(world, sc, e));
        if (credit(world, sc)) return;
        sc.until = o.sec ? world.now + o.sec * 1000 : 0;
        this.start(world, sc);
      } });
      sc.hud = { txt: o.label, sub: `${j}/${o.n}`, until: sc.until || undefined };
    },
    tick(world, sc, now) {
      if (!sc.until || now < sc.until) return;
      sc.until = 0;
      for (const p of members(world, sc)) { const prog = p.q.active[sc.q.id]; if (prog) { prog[sc.i] = 0; world.sendQuests(p); } }
      fail(world, sc, sc.o.prop === 'sprout' ? '놓쳤습니다. 처음 자리로 돌아가 버렸습니다.' : '불이 꺼졌습니다. 첫 등대부터 다시 이어야 합니다.');
      [sc.x, sc.z] = sc.o.pts[0];
    },
    roam: (sc) => !!sc.until,
  },

  slay: {
    spot: (o) => o.at,
    start(world, sc) { sc.foe = null; sc.again = MONSTERS[sc.o.m].boss ? world.now + 1600 : 0; sc.hud = { txt: '이 근처에 있습니다', sub: slayName(sc.o) }; },
    tick(world, sc, now) {
      const o = sc.o;
      if (sc.foe && !sc.foe.dead) { sc.hud = { txt: `${sc.foe.def.name}`, v: Math.round((sc.foe.hp / sc.foe.mhp) * 100), foe: 1 }; return; }
      if (now < (sc.again || 0) || closest(world, sc, o.at[0], o.at[1])[1] > 24) return;
      const boss = !!MONSTERS[o.m].boss, base = scaleDef(MONSTERS[o.m], boss ? Math.max(MONSTERS[o.m].lv, sc.lv) : sc.lv, { hp: (boss ? 1 : 0.9) + 0.5 * (able(world, sc).length - 1) });
      const def = boss ? base : { ...eliteDef(base, o.elite), name: `${o.name} ${MONSTERS[o.m].name}`, tag: o.name, aggro: 20, leash: 60 };
      const [x, z] = spotNear(def, o.at[0], o.at[1], 3);
      const m = createMonster(world, def, x, z);
      m.sc = sc; m.awake = true; sc.mons.add(m); sc.foe = m; sc.again = now + 8000;
      if (boss) { m.gcd = now + 3600; tell(world, sc, { s: 'boss', m: m.id }); } else line(world, sc, `${def.name}!`);
    },
    kill(world, sc, m) { if (m === sc.foe) credit(world, sc); },
  },

  escort: {
    spot: (o, n, sc) => (sc?.at ? along(o.path, sc.seg, sc.at) : o.path[0]),
    start(world, sc) {
      const o = sc.o;
      sc.seg ||= measure(o.path); sc.len = sc.seg.at(-1); sc.at ||= 0; sc.d = sc.at; sc.go = false; sc.lone = 0;
      sc.wave = o.foes.findIndex((f) => f[0] * sc.len >= sc.at - 0.5); if (sc.wave < 0) sc.wave = o.foes.length;
      const [x, z, r] = along(o.path, sc.seg, sc.at);
      sc.x = x; sc.z = z;
      sc.e = friend(world, sc, o.who, x, z, { r: r + Math.PI, onDeath: () => {
        sc.at = Math.max(0, (sc.wave > 0 ? o.foes[sc.wave - 1][0] * sc.len : 0) - 8);
        fail(world, sc, o.who.mon ? o.who.say?.stay || `${josa(o.who.name, '이')} 지쳐 주저앉았습니다. 잠시 뒤 다시 걷습니다.` : `${o.who.name}: ${o.who.say?.stay || '으악! …조금만 쉬었다 가요.'}`);
      } });
      sc.hud = { txt: `${o.who.name}에게 다가가세요`, v: Math.round((sc.d / sc.len) * 100) };
    },
    tick(world, sc, now, dt) {
      const e = sc.e, o = sc.o, [p, d] = closest(world, sc, e.x, e.z);
      if (!sc.go) {
        if (d < 7.5) { sc.go = true; line(world, sc, o.who.mon ? o.who.say?.go || `${josa(o.who.name, '이')} 꼬리를 흔들며 앞장섭니다.` : `${o.who.name}: ${o.who.say?.go || '이제 살았다! 같이 갑시다.'}`); }
        else if (p && d < 20) halt(world, e, Math.atan2(p.x - e.x, p.z - e.z));
        return;
      }
      const v = Math.round((sc.d / sc.len) * 100), hp = Math.round((e.hp / e.mhp) * 100);
      if (sc.mons.size) {
        halt(world, e);
        sc.hud = { txt: `${josa(o.who.name, '을')} 지키세요`, v, hp, foe: 1 };
        for (const m of sc.mons) if (m.state === 'idle') engage(world, m, e, true); else if (m.state === 'return' || dist(m, e.x, e.z) > 60) removeMonster(world, m);
        return;
      }
      if (d > 17) { halt(world, e, p ? Math.atan2(p.x - e.x, p.z - e.z) : e.r); sc.hud = { txt: `${josa(o.who.name, '이')} 기다립니다`, v, hp }; return; }
      if (e.hp < e.mhp) e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.02 * dt);
      walk(world, sc, e, 3.6, dt);
      sc.hud = { txt: o.label, v, hp };
      const w = o.foes[sc.wave];
      if (w && sc.d >= w[0] * sc.len) {
        sc.wave++;
        const [ax, az] = along(o.path, sc.seg, Math.min(sc.len, sc.d + 6));
        call(world, sc, w[1], w[2], ax, az, 11, e);
        line(world, sc, o.who.mon ? (o.who.say?.foe || `${josa(o.who.name, '이')} 으르렁거립니다. {}!`).replace('{}', MONSTERS[w[1]].name) : `${o.who.name}: ${(o.who.say?.foe || '저, 저기! {}!').replace('{}', MONSTERS[w[1]].name)}`);
      }
      if (sc.d >= sc.len) { halt(world, e); line(world, sc, o.who.mon ? o.who.say?.end || `${josa(o.who.name, '이')} 새 굴에 닿았습니다.` : `${o.who.name}: ${o.who.say?.end || '여기까지면 됐소. 고맙소!'}`); credit(world, sc); }
    },
  },

  tail: {
    spot: (o) => o.path[0],
    start(world, sc) {
      const o = sc.o, [x, z] = o.path[0];
      sc.seg ||= measure(o.path); sc.len = sc.seg.at(-1); sc.d = 0; sc.v = 0; sc.eye = 0; sc.go = false; sc.lost = 0; sc.next = 0;
      sc.x = x; sc.z = z;
      sc.e = friend(world, sc, o.who, x, z, { bait: false, safe: true, hp: 0, r: along(o.path, sc.seg, 0)[2] });
      sc.hud = { txt: `${josa(o.who.name, '이')} 보입니다`, eye: 0, v: 0 };
    },
    tick(world, sc, now, dt) {
      const e = sc.e, o = sc.o, list = able(world, sc), [, d] = closest(world, sc, e.x, e.z);
      if (!sc.go) { if (d < 24) { sc.go = true; sc.next = now + 4000; line(world, sc, '들키지 않게 따라가세요. 돌아볼 때는 꼼짝도 하지 마세요.'); } return; }
      if (sc.eye === 0 && now >= sc.next) { sc.eye = 1; sc.next = now + 950; halt(world, e); }
      else if (sc.eye === 1 && now >= sc.next) { sc.eye = 2; sc.next = now + 1700; sc.grace = now + 380; halt(world, e, along(o.path, sc.seg, sc.d)[2] + Math.PI); }
      else if (sc.eye === 2 && now >= sc.next) { sc.eye = 0; sc.next = now + 4200 + Math.random() * 3600; }
      if (sc.eye === 0) walk(world, sc, e, 3.1, dt);
      let up = 0;
      for (const p of list) {
        if (p.st & ST_STEALTH) continue;
        const pd = dist(p, e.x, e.z);
        if (pd < 5.5) up = Math.max(up, 45);
        if (sc.eye === 2 && now > sc.grace && pd < 34 && (p.mv || now < p.actReadyAt)) up = Math.max(up, 80);
      }
      sc.v = up ? sc.v + up * dt : Math.max(0, sc.v - 5 * dt);
      sc.lost = d > 34 ? sc.lost + dt : 0;
      sc.hud = { txt: sc.eye === 2 ? '꼼짝 마세요!' : sc.eye === 1 ? '멈추세요…' : d < 5.5 ? '너무 가깝습니다' : d > 26 ? '놓치겠습니다' : o.label, v: Math.min(100, Math.round(sc.v / 4) * 4), eye: sc.eye, go: Math.round((sc.d / sc.len) * 20) * 5 };
      if (sc.v >= 100) return fail(world, sc, `${o.who.name}: 누구냐! …들켰습니다.`);
      if (sc.lost > 5) return fail(world, sc, '놓쳤습니다. 처음 자리로 돌아가 다시 기다려 보세요.');
      if (sc.d >= sc.len) { line(world, sc, o.who.say?.end || `${o.who.name}의 모습이 연기처럼 흔들립니다…!`); drop(world, sc, e); credit(world, sc); }
    },
    roam: (sc) => sc.go && !sc.wait,
  },

  riddle: {
    spot: (o, n) => o.pts[Math.min(n, o.pts.length - 1)],
    start(world, sc) {
      const j = progress(sc), [x, z] = sc.o.pts[j];
      sc.x = x; sc.z = z; sc.used ||= new Set();
      const e = prop(world, sc, sc.o.prop || 'totem', x, z, { r: Math.atan2(sc.p.x - x, sc.p.z - z), use: (p) => {
        let k; do k = Math.floor(Math.random() * RIDDLES.length); while (sc.used.has(k) && sc.used.size < RIDDLES.length);
        sc.used.add(k);
        const a = RIDDLES[k].slice(1).map((t, i) => [Math.random(), t, i === 0]).sort((u, v) => u[0] - v[0]);
        p.riddle = { sc, e, ok: a.findIndex((v) => v[2]) };
        world.send(p, { t: 'sc', s: 'ask', id: sc.q.id, w: sc.o.who, q: RIDDLES[k][0], a: a.map((v) => v[1]) });
      } });
      sc.e = e; sc.hud = { txt: sc.o.label, sub: `${j}/${sc.o.n}` };
    },
    tick(world, sc, now) { if (sc.calm && now >= sc.calm) { sc.calm = 0; setProp(world, sc.e, 0, true); } },
  },

  steal: {
    near: (o, p) => o.pts.reduce((a, b) => (dist(p, b[0], b[1]) < dist(p, a[0], a[1]) ? b : a)),      // 여러 자리에 흩어져 있어 가장 가까운 자리까지의 거리로 차린다
    spot: (o) => o.pts.reduce((a, b) => [a[0] + b[0] / o.pts.length, a[1] + b[1] / o.pts.length], [0, 0]),
    start(world, sc) {
      const o = sc.o, left = new Set(o.pts.slice(progress(sc))), show = () => { sc.hud = { txt: o.label, sub: `${progress(sc)}/${o.n}`, pts: [...left].map(([x, z]) => [Math.round(x), Math.round(z)]) }; };      // pts: 아직 남은 자리(길 안내가 쓴다)
      for (const at of left) {
        const [x, z] = at, e = prop(world, sc, o.prop, x, z, { r: x * 1.7, hold: 2.2, use: () => {
          drop(world, sc, e); left.delete(at);
          // 둘레의 놈들이 알아챈다. 아무도 없으면 하나가 뛰어든다
          let n = 0;
          const t = closest(world, sc, x, z)[0];
          gridOf(world, sc.p).forNear(sc.p.cell, (c) => { for (const m of c.others) if (m.kind === 'm' && !m.dead && m.state === 'idle' && dist(m, x, z) < 14 && t) { engage(world, m, t, true); n++; } });
          if (!n) call(world, sc, o.foe, 1, x, z, 9);
          if (!credit(world, sc)) { line(world, sc, '놈들이 알아챘습니다!', 1); show(); }
        } });
      }
      show();
    },
  },

  courier: {
    spot: (o) => o.at,
    start(world, sc) { [sc.x, sc.z] = sc.o.at; sc.amb = 0; this.lay(world, sc, sc.x, sc.z, null); sc.hud = { txt: '짐을 드세요', sub: NPC_BY_ID[sc.o.to].name + '에게' }; },
    // 짐을 땅에 둔다. left 가 있으면 나르다 떨어뜨린 것
    lay(world, sc, x, z, left) {
      const o = sc.o;
      const e = prop(world, sc, 'parcel', x, z, { hold: left ? 0.3 : 0.7, use: (p) => {
        drop(world, sc, e); sc.down = null;
        const until = left ? left.until : world.now + o.sec * 1000;
        take(world, p, 'pack', (until - world.now) / 1000, {
          sc, frail: left ? left.frail : o.frail,
          lost: () => { fail(world, sc, ''); [sc.x, sc.z] = o.at; },
          drop: () => { const c = p.carry; c.lost = null; carryEnd(world, p); this.lay(world, sc, p.x, p.z, { until: c.until, frail: c.frail }); line(world, sc, '짐을 내려놓았습니다. 다시 들면 이어서 갈 수 있습니다.'); },
        });
        if (!left) sc.full = dist(p, NPC_BY_ID[o.to].x, NPC_BY_ID[o.to].z);
      } });
      if (left) sc.down = { e, until: left.until };
    },
    tick(world, sc, now) {
      const p = sc.p, o = sc.o, c = p.carry?.sc === sc ? p.carry : null, to = NPC_BY_ID[o.to];
      for (const m of sc.mons) if (dist(m, p.x, p.z) > 45) removeMonster(world, m);
      if (!c) {
        if (sc.down && now >= sc.down.until) { fail(world, sc, '늦었습니다. 처음 자리에서 다시 받으세요.'); sc.down = null; [sc.x, sc.z] = o.at; }
        return;
      }
      sc.x = p.x; sc.z = p.z;
      if (p.dead) return carryEnd(world, p, '짐을 놓쳤습니다.');
      if (now >= c.until) return carryEnd(world, p, '늦었습니다. 처음 자리에서 다시 받으세요.');
      const d = dist(p, to.x, to.z);
      sc.hud = { txt: `${to.name}에게`, v: Math.max(0, Math.round((1 - d / sc.full) * 50) * 2), sub: `튼튼함 ${'●'.repeat(c.frail)}${'○'.repeat(o.frail - c.frail)}`, carry: 1 };
      if (d < 6) { c.lost = null; carryEnd(world, p); line(world, sc, '무사히 전했습니다!'); credit(world, sc); return; }
      const next = [0.74, 0.44][sc.amb];
      if (next && d < sc.full * next) {
        sc.amb++;
        const a = p.mv ? p.r : Math.atan2(to.x - p.x, to.z - p.z);
        call(world, sc, o.foe[0], o.foe[1], p.x + Math.sin(a) * 15, p.z + Math.cos(a) * 15, 3);
        line(world, sc, `${josa(MONSTERS[o.foe[0]].name, '이')} 길을 막습니다. 피해서 달리세요!`, 1);
      }
    },
    roam: (sc) => sc.p.carry?.sc === sc || !!sc.down,
  },

  // 놀이로 푸는 일(shared/acts.js). 자리에 선 이에게 말을 걸면 그 사람의 화면에서 놀이가 벌어진다
  act: {
    spot: (o) => o.at,
    start(world, sc) {
      const o = sc.o, [x, z] = o.at, use = (p) => actGo(world, sc, p), can = (p) => (p.act ? '하던 놀이를 마친 뒤에 할 수 있습니다.' : '');
      if (o.k === 'photo') { sc.hud = { txt: o.label }; return; }
      const cast = o.cast || (o.who ? [[o.who, 0, 0]] : null), base = o.r ?? 0;
      if (!cast) sc.e = prop(world, sc, o.prop || 'scroll', x, z, { r: base, act: o.k, use, can });
      else for (const [w, dx, dz, r] of cast) { const e = prop(world, sc, w.prop || (w.mon ? `m:${w.mon}*${w.sc || 1}` : 'n:' + w.look), x + dx, z + dz, { r: r ?? base, name: w.name, act: o.k, use, can }); sc.e ||= e; }
      sc.hud = { txt: o.label };
    },
    // 놀이하는 동안에는 다치지 않는다. 너무 오래 끌면 거둔다
    tick(world, sc, now) { const a = sc.p.act; if (a?.sc !== sc) return; if (now - a.at > ACT_LONG || sc.p.dead) actOver(world, sc.p, 1); else sc.p.graceUntil = Math.max(sc.p.graceUntil, now + 900); },
    roam: (sc) => sc.p.act?.sc === sc,
  },

  defend: {
    spot: (o) => o.at,
    start(world, sc) {
      const o = sc.o, [x, z] = o.at;
      sc.until = 0; sc.wave = 0; sc.lone = 0;
      sc.e = friend(world, sc, { hp: 15, ...o.who }, x, z, { bait: false, onDeath: () => fail(world, sc, `${josa(o.who.name, '을')} 지키지 못했습니다. 잠시 뒤 다시 해 보세요.`) });
      sc.gong = prop(world, sc, 'gong', x + 2.6, z + 1.2, { hold: 0.7, use: () => {
        setProp(world, sc.gong, 1, false);
        sc.until = world.now + o.sec * 1000; sc.next = world.now + 1500; sc.e.bait = true;
        if (o.who.prop) setProp(world, sc.e, 1);
        line(world, sc, '몰려옵니다! 지켜 내세요.');
      } });
      sc.hud = { txt: '준비가 되면 징을 치세요', hp: 100 };
    },
    tick(world, sc, now, dt) {
      if (!sc.until) return;
      const o = sc.o, e = sc.e, [x, z] = o.at;
      sc.hud = { txt: o.label, hp: Math.round((e.hp / e.mhp) * 100), until: sc.until };
      if (now >= sc.until) { credit(world, sc); return; }
      sc.lone = closest(world, sc, x, z)[1] > 45 ? sc.lone + dt : 0;
      if (sc.lone > 6) return fail(world, sc, '자리를 비운 사이에 빼앗겼습니다.');
      for (const m of sc.mons) if (m.state === 'idle') engage(world, m, e, true); else if (m.state === 'return') removeMonster(world, m);
      if (now >= sc.next && sc.until - now > 9000 && sc.mons.size < 6 + 2 * able(world, sc).length) {
        const [id, n] = o.foes[sc.wave++ % o.foes.length];
        sc.next = now + Math.max(8500, (o.sec * 1000) / 6);
        call(world, sc, id, n, x, z, 15, e);
      }
    },
    roam: () => false,
  },
};

// ---------------------------------------------------------------- 놀이로 푸는 일
const ACT_LONG = 300000;
function actGo(world, sc, p) {
  if (p.act || p.grid) return;
  stopLife(world, p, ''); standUp(world, p); dismount(world, p, 'act');
  p.act = { sc, at: world.now };
  world.send(p, { t: 'act', s: 'go', id: sc.q.id, i: sc.i });
}
function actOver(world, p, tell) { p.act = null; if (tell) world.send(p, { t: 'act', s: 'off' }); }
// ← { t:'act', a:'end', v? } 마쳤다(v 갈림길에서 고른 것) | 'quit' 그만두었다 | 'photo' { id } 사진을 찍었다
export function handleAct(world, p, msg) {
  if (msg.a === 'photo') {
    const sc = typeof msg.id === 'string' ? world.scenes.get(keyOf(p, msg.id)) : null;
    if (sc?.o.k !== 'photo' || sc.wait || p.dead || dist(p, sc.x, sc.z) > (sc.o.r || 30) + 4) return;
    line(world, sc, sc.o.say); countDeed(world, p, 'act', 1); credit(world, sc); return;
  }
  const a = p.act; if (!a) return; const { sc } = a, o = sc.o;
  if (msg.a === 'again') { a.at = world.now; return; }
  if (msg.a !== 'end') return actOver(world, p);
  if (world.scenes.get(sc.key) !== sc || p.dead) return actOver(world, p, 1);
  // 걸린 시간과 서 있는 자리가 맞아야 한다
  const at = actEnd(o) || o.at, far = actEnd(o) ? 9 : ACTS[o.k].field ? 60 : 14;
  if (world.now - a.at < actMin(o) * 900 || dist(p, at[0], at[1]) > far) return actOver(world, p, 1);
  if (o.k === 'fork') { if (!isInt(msg.v, 0, FORKS[o.id].opts.length - 1)) return; p.q.way[sc.q.id] = msg.v; }
  actOver(world, p);
  line(world, sc, o.say);
  countDeed(world, p, 'act', 1);
  credit(world, sc);
}

// 수수께끼의 답을 들었을 때 하는 말(장승 말고 다른 이)
const WISE = {
  '꺼벙이 도깨비': ['꺼벙이: 어라? 맞았네! 너 책 읽었지!', '꺼벙이: 땡! 얘들아, 틀렸다! 놀아 줘라!'],
  누리: ['누리: 맞았다! 또 하자, 또!', '누리: 틀렸어… 물이 흔들려. 뭐가 와!'],
};
// 수수께끼의 답
export function handleRiddle(world, p, msg) {
  const r = p.riddle;
  if (!r || !isInt(msg.i, 0, 2)) return;
  p.riddle = null;
  const { sc, e } = r;
  if (world.scenes.get(sc.key) !== sc || e.gone || sc.e !== e || e.usable === false || p.dead || dist(p, e.x, e.z) > 9) return;
  if (msg.i === r.ok) {
    setProp(world, e, 1, false);
    line(world, sc, WISE[sc.o.who]?.[0] || '장승: 옳거니! 이제야 정신이 드는구나.');
    if (!credit(world, sc)) sc.k.start(world, sc);
    return;
  }
  setProp(world, e, 2, false);
  line(world, sc, WISE[sc.o.who]?.[1] || '장승: 틀렸다! 고얀 놈!', 1);
  sc.calm = world.now + 6000;
  call(world, sc, sc.o.foe[0], sc.o.foe[1], e.x, e.z, 7);
}
