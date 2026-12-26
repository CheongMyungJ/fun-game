// 던전: 방마다 할 일이 다르고, 마치면 다음 길이 열린다. 도전마다 격자를 따로 가진다(시련과 같다).
//   run.dun 던전 정의, run.open 열린 길의 수(0 이면 들머리만), run.room 지금 할 일이 있는 방, run.st 그 방의 진행
//   쓰러지면 함께 쓰는 넋(run.lives)을 하나 써서 방 어귀에서 다시 일어난다
import { backPoint } from './form.js';
import { dayMul, DUNGEON, DUNGEONS, DUNGEON_IDS, RIDDLES, MODES, lvAt, minAt, modeMul, modeOpen, recKey, roomPos, gatePos, inDir, outDir, dungeonChest } from '../../shared/dungeons.js';
import { MARE, bossMul } from '../../shared/mare.js';
import { weekCurse } from '../../shared/curses.js';
import { weekKey } from '../../shared/trial.js';
import { tierAt } from '../../shared/constants.js';
import { MONSTERS, ELITE_IDS, eliteDef, scaleDef } from '../../shared/monsters.js';
import { ITEMS } from '../../shared/items.js';
import { xpShare, xpScale } from '../../shared/formulas.js';
import { dayKey } from '../../shared/daily.js';
import { recalc, isInvulnerable } from './player.js';
import { createMonster, removeMonster, spotNear, startAttack, stepToward, setMv, killMonster, stunMonster } from './monsters.js';
import { giveItems, addXp, rollDrop, rewardKill } from './rewards.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { damagePlayer, chill } from './combat.js';
import { breakPose, onEvade } from './effects.js';
import { createPawn, removePawn, setProp } from './pawns.js';
import { gather } from './invite.js';
import { dismount } from './horse.js';
import { bondAll, mateCall } from './mates.js';
import { nextRunId, openGrid, closeRun, revive, backHome } from './trial.js';
import { startMare } from './mare.js';
import { setCurse, curseMul, curseTick, curseTime } from './curse.js';
import * as titan from './titan.js';
import * as sky from './skyfight.js';
import * as night from './nightfight.js';
import { r2, normAngle } from './util.js';

const PI2 = Math.PI * 2;
export const say = (world, run, obj) => { const s = JSON.stringify({ t: 'dun', ...obj }); for (const x of run.mem) if (x.p) world.send(x.p, s); };
export const line = (world, run, txt) => say(world, run, { s: 'line', txt });
export const alive = (run) => run.mem.filter((x) => x.p && !x.down);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mates = (run) => run.mem.reduce((n, x) => n + (x.p?.band.length || 0), 0);
export const heads = (run) => Math.max(1, run.mem.filter((x) => x.p).length);

// ---------------------------------------------------------------- 들어가기
export function handleDunGo(world, p, msg) {
  const d = typeof msg.d === 'string' && Object.hasOwn(DUNGEONS, msg.d) ? DUNGEONS[msg.d] : null;
  if (!d) return;
  const hard = msg.hard === 2 ? 2 : msg.hard ? 1 : 0;      // 0 보통, 1 어려움, 2 악몽
  if (hard === 2 && !modeOpen(p.dun.n, d.id, 2)) return world.sys(p, `${MODES[1]}을 한 번 깨야 ${MODES[2]}이 열립니다.`, 'warn');
  gather(world, p, {
    what: '던전에 들어가는 일이', solo: !!msg.solo, minLv: minAt(d, hard), sec: DUNGEON.joinSec, begin: (list) => begin(world, list, d, hard),
    ask: { t: 'dun', s: 'req', n: p.name, d: d.id, hard, sec: DUNGEON.joinSec }, wait: (n) => ({ t: 'dun', s: 'wait', sec: DUNGEON.joinSec, n }),
  });
}

export function begin(world, list, d, hard) {
  hard = +hard || 0;
  const run = {
    id: nextRunId(), grid: openGrid(), dun: d, hard, lv: lvAt(d, hard), open: 1, room: 1, st: null, goal: null, state: 'play', until: 0, pausedAt: 0,
    startAt: world.now, endAt: world.now + DUNGEON.limitSec * 1000, lives: (hard === 2 ? MARE.lives : DUNGEON.lives) + list.length - 1, mons: new Set(), props: new Set(), gates: [], boss: null,
    mem: list.map((p) => ({ cid: p.charId, name: p.name, p: null, boons: {}, sum: { xp: 0, gold: 0, items: {} }, down: false, left: 0, chest: false })),
  };
  if (hard === 2) { setCurse(run, { [weekCurse(weekKey(world.clock()), DUNGEON_IDS.indexOf(d.id))]: 1 }); run.endAt = run.startAt + DUNGEON.limitSec * 1000 * curseTime(run); }
  world.runs.set(run.id, run);
  for (let i = 1; i < d.rooms.length - 1; i++) { const g = gatePos(d, i); run.gates[i] = prop(world, run, 'gate', g.x, g.z, { r: g.r }); }
  for (const s of d.stages) if (s) STAGE[s.kind].setup?.(world, run);
  list.forEach((p, i) => { world.runByChar.set(p.charId, run); enter(world, run, run.mem[i], p); });
  goal(world, run, { txt: '안쪽으로 나아가세요' });
}

function enter(world, run, mem, p) {
  mem.p = p; mem.left = 0;
  p.run = run; p.mem = mem; p.phoenixUsed = false;
  p.ret = backPoint(p);
  const [x, z] = roomPos(run.dun, 0), a = (run.mem.indexOf(mem) / run.mem.length) * PI2, r = Math.atan2(run.dun.rooms[1][0] - run.dun.rooms[0][0], run.dun.rooms[1][1] - run.dun.rooms[0][1]);
  world.teleport(p, x + Math.sin(a) * 1.6, z + Math.cos(a) * 1.6, r, run.grid);
  recalc(p);
  world.sendStats(p);
  world.send(p, { t: 'dun', s: 'in', d: run.dun.id, hard: run.hard, cu: run.curse || undefined, lv: run.lv, open: run.open, room: run.room, lives: run.lives, at: run.startAt, end: run.endAt, m: run.mem.map((x) => x.name) });
  if (run.goal) world.send(p, { t: 'dun', s: 'goal', ...run.goal });
  if (run.tt) titan.sync(world, run, p);
  if (run.sky) sky.sync(world, run, p);
  if (run.st && !run.st.done) STAGE[run.st.def.kind].sync?.(world, run, run.st, p);
  world.schedule(world.now + 2600, () => { if (p.run === run) mateCall(world, p, 'dungeon', true); });
  world.savePlayer(p);
}

// ---------------------------------------------------------------- 도우미
export function prop(world, run, type, x, z, o = {}) {
  const e = createPawn(world, { kind: 'o', type, x, z, grid: run.grid, run, ...o });
  run.props.add(e);
  return e;
}
export function drop(world, run, e) { if (!e) return; run.props.delete(e); world.sendNear(e, { t: 'leave', ids: [e.id] }); removePawn(world, e); }
// 할 일을 알린다: { txt, n, of, until, sub }
export function goal(world, run, g) { run.goal = g; say(world, run, { s: 'goal', ...g }); }
const at = (run, i, a, d) => { const [x, z] = roomPos(run.dun, i); return [x + Math.sin(a) * d, z + Math.cos(a) * d]; };

// 도전하는 이들의 수와 어려움에 맞춘 몬스터 정의. mul: 체력에 더 곱할 것
export function tuned(world, run, id, mul = 1) {
  const k = heads(run), cu = curseMul(run), boss = MONSTERS[id].boss || MONSTERS[id].still, hard = run.hard === 2 && MONSTERS[id].boss ? bossMul(id, run.lv) : modeMul(run.hard);
  const hp = Math.round((boss ? 1 : 0.8) * mul * hard.hp * cu.hp * (1 + DUNGEON.hpPerPlayer * (k - 1) + DUNGEON.hpPerMate * mates(run)) * 1000) / 1000, atk = Math.round((boss ? 1 : 0.9) * hard.atk * cu.atk * 1000) / 1000;
  return scaleDef(MONSTERS[id], run.lv, { hp, atk });
}
// 방 i 의 가장자리에서 몬스터를 부른다. 사람이 선 쪽은 피한다
export function call(world, run, i, id, n, elites = 0, o = {}) {
  const k = heads(run), boss = MONSTERS[id].boss, base = tuned(world, run, id);
  const [cx, cz] = roomPos(run.dun, i), R = run.dun.rooms[i][2], out = [];
  let px = 0, pz = 0; const list = alive(run);
  for (const m of list) { px += (m.p.x - cx) / list.length; pz += (m.p.z - cz) / list.length; }
  const away = Math.hypot(px, pz) > 2 ? Math.atan2(-px, -pz) : Math.random() * PI2;
  for (let j = 0; j < n; j++) {
    let def = base;
    if (j < elites) { def = eliteDef(def, ELITE_IDS[Math.floor(Math.random() * ELITE_IDS.length)]); if (k === 1) def = { ...def, hp: Math.round(def.hp * 0.7) }; }
    def = { ...def, aggro: 99, leash: 999 };
    const a = boss ? away : away + (Math.random() - 0.5) * (o.all ? PI2 : 3), dist = boss ? R * 0.45 : R * (0.62 + Math.random() * 0.2);
    const [x, z] = spotNear(def, cx + Math.sin(a) * dist, cz + Math.cos(a) * dist, 1.5, run);
    const m = createMonster(world, def, x, z, { run });
    m.r = Math.atan2(cx + px - x, cz + pz - z);
    m.awake = true; m.nextScan = world.now + (boss ? 1800 : 700) + Math.random() * 300;
    run.mons.add(m); out.push(m);
  }
  return out;
}
const scatter = (world, run) => { for (const m of [...run.mons]) removeMonster(world, m); run.mons.clear(); };

// 장치가 주는 피해: 최대 체력의 pct. 구르면 피한다
export function trap(world, p, pct) {
  if (p.dead) return;
  if (isInvulnerable(p, world.now)) { world.sendNear(p, { t: 'miss', s: 0, g: p.id }); onEvade(world, p); return; }
  damagePlayer(world, 0, p, Math.max(1, Math.round(p.stats.mhp * pct)));
}

// 악몽 단계면 우두머리에게 새 공격을 쥐여 준다. busy: 저만의 짓을 하는 동안에는 시작하지 않는다
function mare(world, run, m, busy, first) { if (run.hard !== 2) return; if (m.def.look?.arch !== 'part') m.def.tag = '악몽의'; startMare(world, m, { first: first || undefined }); if (m.mare) m.mare.busy = busy; }

// ---------------------------------------------------------------- 방마다의 일
// start 시작, kill(남은 몬스터가 줄었을 때), tick 매 틱, end 끝날 때 치우기
const STAGE = {
  dipper: { start: (...a) => night.dipper.start(...a), tick: (...a) => night.dipper.tick(...a), kill: (...a) => night.dipper.kill(...a), sync: (...a) => night.dipper.sync(...a) },
  drift: { start: (...a) => night.drift.start(...a), tick: (...a) => night.drift.tick(...a), sync: (...a) => night.drift.sync(...a) },
  titan: { setup: (...a) => titan.setup(...a), start: (world, run) => { titan.start(world, run); mare(world, run, run.tt.m, () => run.tt.st !== 'ground', 14); }, tick: (...a) => titan.tick(...a), kill: (...a) => titan.kill(...a), sync: (...a) => titan.sync(...a) },
  sky: { setup: (...a) => sky.setup(...a), start: (world, run) => { sky.start(world, run); mare(world, run, run.sky.m, () => run.sky.st !== 'fight' || world.now < run.sky.hold || run.sky.waves.length || run.sky.burst || run.sky.ecl, 16); }, tick: (...a) => sky.tick(...a), kill: (...a) => sky.kill(...a) },

  fight: {
    start(world, run, st) { st.wave = 0; this.next(world, run, st); },
    next(world, run, st) {
      const [id, n, el] = st.def.waves[st.wave++], k = heads(run);
      call(world, run, run.room, id, Math.min(9, Math.round(n * (1 + 0.35 * (k - 1)))), el || 0);
      this.show(world, run, st);
    },
    show(world, run, st) { goal(world, run, { txt: '길을 막는 요괴를 물리치세요', sub: `${st.wave}/${st.def.waves.length}물결 · 남은 요괴 ${run.mons.size}` }); },
    kill(world, run, st) {
      if (run.mons.size) this.show(world, run, st);
      else if (st.wave < st.def.waves.length) world.schedule(world.now + 900, () => { if (run.st === st) this.next(world, run, st); });
      else clear(world, run);
    },
  },

  // 석등: 비석의 글대로 차례를 맞춘다
  lamps: {
    start(world, run, st) {
      const rd = RIDDLES[Math.floor(Math.random() * RIDDLES.length)];
      st.order = rd.names; st.lit = 0; st.text = rd.text;
      const [x, z] = roomPos(run.dun, run.room);
      st.stele = prop(world, run, 'stele', x, z, { r: inDir(run.dun, run.room), hold: 0, use: (p) => { world.send(p, { t: 'dun', s: 'read', txt: rd.text }); if (!st.read) { st.read = true; this.show(world, run, st); } } });
      shuffle([0, 1, 2, 3]).forEach((k, i) => {
        const [lx, lz] = at(run, run.room, inDir(run.dun, run.room) + (i + 0.5) * (PI2 / 4), 8.6);
        prop(world, run, 'lamp', lx, lz, { name: rd.names[k], hold: 0.7, use: () => this.light(world, run, st, k) });
      });
      const [id, n] = st.def.guard; call(world, run, run.room, id, n + heads(run) - 1);
      this.show(world, run, st);
    },
    show(world, run, st) { goal(world, run, { txt: st.read ? `“${st.text}”` : '한가운데 비석을 읽고 석등을 차례로 켜세요', n: st.lit, of: 4 }); },
    lamps: (run) => [...run.props].filter((e) => e.type === 'lamp'),
    light(world, run, st, k) {
      const e = this.lamps(run).find((x) => x.name === st.order[k]);
      if (e.s) return;
      if (k === st.lit) {
        setProp(world, e, 1, false);
        st.lit++; this.show(world, run, st);
        if (st.lit === 4) clear(world, run, '석등이 모두 밝혀졌습니다');
      } else {
        st.lit = 0;
        for (const x of this.lamps(run)) setProp(world, x, 0, true);
        line(world, run, '차례가 틀렸습니다! 불이 모두 꺼지고 그림자가 기어 나옵니다.');
        const [id, n] = st.def.foe;
        if (run.mons.size < 7) call(world, run, run.room, id, n, 0, { all: 1 });
        this.show(world, run, st);
      }
    },
  },

  // 종 지키기
  bell: {
    start(world, run, st) { this.hang(world, run, st, '종을 울려 절을 깨끗이 하세요'); },
    hang(world, run, st, txt) {
      const [x, z] = roomPos(run.dun, run.room);
      st.on = false;
      st.bell = prop(world, run, 'bell', x, z, { hold: 1.2, use: () => this.ring(world, run, st) });
      goal(world, run, { txt, sub: '울리면 요괴가 몰려옵니다' });
    },
    ring(world, run, st) {
      const x = st.bell.x, z = st.bell.z;
      drop(world, run, st.bell);
      const foe = scaleDef(MONSTERS.jangseung, run.lv);
      st.guard = createPawn(world, {
        kind: 'e', type: 'bell', name: '범종', x, z, grid: run.grid, run, lv: run.lv, guard: 0, hp: Math.round(foe.atk * 0.9 * (run.hard ? 38 : 28) * (1 + 0.25 * (heads(run) - 1)) * (1 + 0.35 * (st.fail || 0))),
        onDeath: () => { st.guard = null; st.fail = (st.fail || 0) + 1; const g = [...run.props].find((e) => e.kind === 'e'); if (g) world.schedule(world.now + 1200, () => drop(world, run, g)); scatter(world, run); st.on = false; line(world, run, '종소리가 끊겼습니다! 종을 다시 걸고 한 번 더 울려야 합니다.'); world.schedule(world.now + 3500, () => { if (run.st === st) this.hang(world, run, st, '종을 다시 울리세요'); }); },
      });
      run.props.add(st.guard);
      st.on = true; st.until = world.now + st.def.sec * 1000; st.next = world.now + 800; st.i = 0;
      say(world, run, { s: 'bell', x: r2(x), z: r2(z) });
      goal(world, run, { txt: '종소리가 다 퍼질 때까지 범종을 지키세요', until: st.until });
    },
    tick(world, run, st, now) {
      if (!st.on) return;
      if (now >= st.until) { say(world, run, { s: 'bell', x: r2(st.guard.x), z: r2(st.guard.z), big: 1 }); return clear(world, run, '종소리가 절을 깨끗이 했습니다'); }
      if (now < st.next || now > st.until - 5000) return;
      st.next = now + st.def.every * (heads(run) > 1 ? 1000 : 1200);
      const [id, n] = st.def.foes[st.i++ % st.def.foes.length];
      if (run.mons.size < 8) call(world, run, run.room, id, n + (heads(run) > 2 ? 1 : 0), 0, { all: 1 });
    },
  },

  // 밀물: 때때로 방이 잠긴다. 빛나는 물방울 안은 안전하다
  tide: {
    start(world, run, st) {
      const base = inDir(run.dun, run.room);
      st.bells = [0, 1, 2].map((i) => {
        const [x, z] = at(run, run.room, base + Math.PI / 3 + i * (PI2 / 3), 11.6);
        return prop(world, run, 'wbell', x, z, { hold: 1.0, use: () => this.ring(world, run, st, i) });
      });
      st.lit = [0, 0, 0];
      st.pads = [0, 1, 2, 3].map((i) => { const [x, z] = at(run, run.room, base + (i + 0.5) * (PI2 / 4), 6.4); return prop(world, run, 'bubble', x, z); });
      st.next = world.now + 7000; st.foeAt = world.now + 500; st.i = 0;
      this.show(world, run, st);
    },
    show(world, run, st) { goal(world, run, { txt: '물종 셋이 함께 울리게 하세요', n: st.lit.filter(Boolean).length, of: 3, sub: '물이 차오르면 물방울 안으로!' }); },
    ring(world, run, st, i) {
      st.lit[i] = world.now + (heads(run) > 1 ? 26000 : 55000);
      setProp(world, st.bells[i], 1, false);
      this.show(world, run, st);
      if (st.lit.every(Boolean)) clear(world, run, '물길이 열리며 바닷물이 빠집니다');
    },
    tick(world, run, st, now) {
      st.lit.forEach((u, i) => { if (u && now >= u) { st.lit[i] = 0; setProp(world, st.bells[i], 0, true); this.show(world, run, st); } });
      if (now >= st.foeAt) {
        st.foeAt = now + (heads(run) > 1 ? 9000 : 12000);
        const [id, n] = st.def.foe[st.i++ % st.def.foe.length];
        if (run.mons.size < st.def.most + (heads(run) - 1) * 2) call(world, run, run.room, id, n, 0, { all: 1 });
      }
      if (now >= st.next) {
        st.next = now + st.def.every * 1000;
        const dur = 3.8, on = shuffle([0, 1, 2, 3]).slice(0, 2);
        for (const i of on) setProp(world, st.pads[i], 1);
        const [x, z] = roomPos(run.dun, run.room);
        say(world, run, { s: 'tide', x: r2(x), z: r2(z), rad: run.dun.rooms[run.room][2], dur });
        world.schedule(now + dur * 1000, () => {
          if (run.st !== st) return;
          for (const { p } of alive(run)) {
            if (Math.hypot(p.x - x, p.z - z) > run.dun.rooms[run.room][2] + 1 || on.some((i) => Math.hypot(p.x - st.pads[i].x, p.z - st.pads[i].z) < 2.7)) continue;
            trap(world, p, 0.3);
          }
          world.schedule(world.now + 900, () => { if (run.st === st) for (const i of on) setProp(world, st.pads[i], 0); });
        });
      }
    },
  },

  // 조개: 거품을 뿜는 것에 진주가 있다
  clams: {
    start(world, run, st) {
      st.n = 0;
      const base = Math.random() * PI2;
      shuffle([1, 1, 1, 0, 0, 0, 0]).forEach((pearl, i) => {
        const [x, z] = at(run, run.room, base + i * (PI2 / 7), i % 2 ? 10.4 : 7);
        const e = prop(world, run, 'clam', x, z, { r: Math.random() * PI2, s: pearl, hold: 1.0, use: () => this.open(world, run, st, e, pearl) });
      });
      const [id, n] = st.def.guard; call(world, run, run.room, id, n + heads(run) - 1);
      this.show(world, run, st);
    },
    show(world, run, st) { goal(world, run, { txt: '조개를 열어 용왕의 진주를 찾으세요', n: st.n, of: 3, sub: '숨 쉬는 조개를 잘 살펴보세요' }); },
    open(world, run, st, e, pearl) {
      setProp(world, e, pearl ? 2 : 3, false);
      if (pearl) { st.n++; this.show(world, run, st); if (st.n === 3) clear(world, run, '진주 셋이 문을 밝힙니다'); return; }
      line(world, run, '빈 조개입니다! 숨어 있던 병졸이 튀어나옵니다.');
      const [id, n] = st.def.foe; if (run.mons.size < 8) call(world, run, run.room, id, n, 0, { all: 1 });
    },
  },

  // 불씨 나르기
  carry: {
    start(world, run, st) {
      const o = inDir(run.dun, run.room), [bx, bz] = at(run, run.room, o + 0.5, 10.5), [fx, fz] = at(run, run.room, o + Math.PI, 9);
      st.n = 0; st.i = 0; st.foeAt = world.now + 400;
      prop(world, run, 'brazier', bx, bz, { hold: 0.8, can: (p) => (p.carry ? '이미 불씨를 들고 있습니다.' : ''), use: (p) => take(world, p, 'ember', 24) });
      st.furnace = prop(world, run, 'furnace', fx, fz, { rad: 1.6, r: o, can: (p) => (p.carry ? '' : '화로에서 불씨를 가져와야 합니다.'), use: (p) => {
        carryEnd(world, p);
        st.n++; setProp(world, st.furnace, st.n);
        this.show(world, run, st);
        if (st.n >= st.def.n) clear(world, run, '용광로가 다시 타오릅니다');
      } });
      this.show(world, run, st);
    },
    show(world, run, st) { goal(world, run, { txt: '화로의 불씨를 용광로로 나르세요', n: st.n, of: st.def.n, sub: '기술을 쓰면 불씨가 꺼집니다. 구르기는 괜찮습니다' }); },
    tick(world, run, st, now) {
      if (now < st.foeAt) return;
      st.foeAt = now + st.def.every * 1000;
      const [id, n] = st.def.foe[st.i++ % st.def.foe.length];
      if (run.mons.size < st.def.most + (heads(run) - 1) * 2) call(world, run, run.room, id, n, 0, { all: 1 });
    },
  },

  // 쇳물: 바둑판처럼 번갈아 솟는다
  lava: {
    start(world, run, st) {
      const o = inDir(run.dun, run.room);
      st.n = 0; st.v = 0; st.next = world.now + 2500;
      for (const a of [2.0, -2.0]) { const [x, z] = at(run, run.room, o + a, 11.5); const e = prop(world, run, 'lever', x, z, { r: o + a + Math.PI, hold: 1.6, use: () => { setProp(world, e, 1, false); st.n++; this.show(world, run, st); if (st.n === 1) { const [id, n] = st.def.foe; call(world, run, run.room, id, n, 0, { all: 1 }); line(world, run, '지렛대 소리에 불개들이 달려옵니다!'); } if (st.n === 2) clear(world, run, '쇳물이 멎고 쇠문이 올라갑니다'); } }); }
      const [x0, z0] = roomPos(run.dun, run.room), R = run.dun.rooms[run.room][2], W = 5;
      st.cells = [[], []];
      for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (Math.hypot(i * W, j * W) < R - 0.5) st.cells[(i + j + 8) % 2].push([r2(x0 + i * W), r2(z0 + j * W)]);
      const [id, n] = st.def.guard; call(world, run, run.room, id, n + heads(run) - 1);
      this.show(world, run, st);
    },
    show(world, run, st) { goal(world, run, { txt: '쇳물을 피해 지렛대 둘을 당기세요', n: st.n, of: 2 }); },
    tick(world, run, st, now) {
      if (now < st.next) return;
      st.next = now + st.def.every * 1000;
      const ps = st.cells[st.v ^= 1], rad = 2.5, dur = 1.6;
      say(world, run, { s: 'haz', ps, rad, dur, k: 'lava' });
      world.schedule(now + dur * 1000, () => { if (run.st === st) for (const { p } of alive(run)) if (ps.some((c) => Math.hypot(p.x - c[0], p.z - c[1]) < rad)) trap(world, p, 0.2); });
    },
  },

  // 돌풍: 한쪽에서 몰아친다. 바위 뒤(바람을 등진 쪽)에 숨어야 한다
  gust: {
    start(world, run, st) {
      const o = inDir(run.dun, run.room), R = run.dun.rooms[run.room][2];
      st.n = 0; st.i = 0; st.next = world.now + 6000; st.foeAt = world.now + 600;
      st.posts = run.dun.posts.map((q) => prop(world, run, 'boulder', run.dun.x + q[0], run.dun.z + q[1], { rad: q[2] }));
      for (let i = 0; i < 4; i++) {
        const [x, z] = at(run, run.room, o + (i + 0.5) * (PI2 / 4), R - 3.4);
        const e = prop(world, run, 'beacon', x, z, { hold: 1.5, use: () => { setProp(world, e, 1, false); st.n++; this.show(world, run, st); if (st.n === 4) clear(world, run, '봉화 넷이 타오르자 눈보라가 잦아듭니다'); } });
      }
      this.show(world, run, st);
    },
    show(world, run, st) { goal(world, run, { txt: '봉화 넷에 불을 붙이세요', n: st.n, of: 4, sub: '돌풍이 불면 바위 뒤로 숨으세요' }); },
    tick(world, run, st, now) {
      if (now >= st.foeAt) {
        st.foeAt = now + (heads(run) > 1 ? 9000 : 13000);
        const [id, n] = st.def.foe[st.i++ % st.def.foe.length];
        if (run.mons.size < st.def.most + (heads(run) - 1) * 2) call(world, run, run.room, id, n, 0, { all: 1 });
      }
      if (now < st.next) return;
      st.next = now + st.def.every * 1000;
      const a = Math.random() * PI2, dx = Math.sin(a), dz = Math.cos(a), dur = 2.6, [cx, cz] = roomPos(run.dun, run.room), R = run.dun.rooms[run.room][2];
      say(world, run, { s: 'gust', x: r2(cx), z: r2(cz), rad: R, a: r2(a), dur, ps: st.posts.map((e) => [r2(e.x), r2(e.z), e.rad]) });
      world.schedule(now + dur * 1000, () => {
        if (run.st !== st) return;
        for (const { p } of alive(run)) {
          if (Math.hypot(p.x - cx, p.z - cz) > R + 1 || st.posts.some((e) => sheltered(e, dx, dz, p.x, p.z))) continue;
          const hp = p.hp; trap(world, p, 0.24);
          if (p.hp < hp) chill(world, p, 3);
        }
      });
    },
  },

  // 신기전 화차: 겨눈 쪽(다음 방으로 난 얼음벽)을 부채꼴로 쓸어 버린다. 쏠 때마다 얼음벽에 금이 간다
  hwacha: {
    start(world, run, st) {
      const o = outDir(run.dun, run.room), [x, z] = at(run, run.room, o + Math.PI, 7), g = gatePos(run.dun, run.room);
      st.n = 0; st.i = 0; st.foeAt = world.now + 500; st.dir = o;
      st.wall = prop(world, run, 'icewall', g.x - Math.sin(o) * 1.6, g.z - Math.cos(o) * 1.6, { r: o });
      st.car = prop(world, run, 'hwacha', x, z, { r: o, rad: 1.5, hold: 0.9, use: (p) => this.fire(world, run, st, p) });
      this.show(world, run, st);
    },
    show(world, run, st) { goal(world, run, { txt: '신기전 화차로 얼음벽을 무너뜨리세요', n: st.n, of: st.def.n, sub: '요괴를 화차 앞으로 꾀어 함께 쓸어 버리세요' }); },
    fire(world, run, st, p) {
      volley(world, run, st.car, st.dir, 26, p, 0.55);
      setProp(world, st.car, 1, false);
      st.n++; setProp(world, st.wall, st.n);
      this.show(world, run, st);
      if (st.n >= st.def.n) return world.schedule(world.now + 900, () => { if (run.st === st) clear(world, run, '얼음벽이 와르르 무너졌습니다'); });
      world.schedule(world.now + st.def.reload * 1000, () => { if (run.st === st && !st.car.gone) setProp(world, st.car, 0, true); });
    },
    tick(world, run, st, now) {
      if (now < st.foeAt || st.n >= st.def.n) return;
      st.foeAt = now + (heads(run) > 1 ? 7000 : 10500);
      const [id, n] = st.def.foe[st.i++ % st.def.foe.length];
      if (run.mons.size < st.def.most) call(world, run, run.room, id, n + heads(run) - 1);
    },
  },

  boss: {
    start(world, run, st) {
      const [m] = call(world, run, run.room, st.def.m, 1);
      run.boss = m;
      BOSS[st.def.m].start(world, run, m, st);
      mare(world, run, m, () => m.shut?.() || (run.night && (run.night.st !== 'fight' || run.night.gaze || run.night.black || world.now < run.night.hold)), run.night ? 12 : 0);
      say(world, run, { s: 'boss', id: m.id, m: st.def.m });
      for (const x of run.mem) if (x.p) mateCall(world, x.p, 'boss', true);
    },
    tick(world, run, st, now) { if (run.night) night.tick(world, run, now); },
    kill(world, run) { if (run.boss?.dead) { scatter(world, run); if (run.night) night.kill(world, run); else win(world, run); } },
  },
};

// 바위 e 가 (dx,dz) 로 부는 바람을 막아 주는 자리인가
export function sheltered(e, dx, dz, x, z) {
  const px = x - e.x, pz = z - e.z, along = px * dx + pz * dz;
  return along > 0 && along < 8.5 && Math.abs(px * dz - pz * dx) < e.rad + 0.7;
}
// 화차 일제 사격: e 앞쪽 부채꼴(좌우 32도) 안의 요괴가 최대 체력의 pct 만큼 다친다. 맞은 우두머리들을 돌려준다
function volley(world, run, e, dir, range, p, pct) {
  say(world, run, { s: 'volley', x: r2(e.x), z: r2(e.z), a: r2(dir), range });
  const hits = [];
  world.schedule(world.now + 550, () => {
    for (const m of [...run.mons]) {
      const d = Math.hypot(m.x - e.x, m.z - e.z);
      if (m.dead || d > range || Math.abs(normAngle(Math.atan2(m.x - e.x, m.z - e.z) - dir)) > 0.56) continue;
      hits.push(m);
      const dmg = Math.round(m.mhp * (m.def.boss ? 0.02 : pct));
      m.hp -= dmg;
      if (p && !p.gone) m.dmgBy.set(p.id, (m.dmgBy.get(p.id) || 0) + dmg);
      world.sendNear(m, { t: 'hit', s: p?.id || 0, g: m.id, d: dmg, c: 1, hp: Math.max(0, Math.ceil(m.hp)) });
      if (m.hp <= 0) killMonster(world, m, p && !p.gone ? p : null); else if (!m.def.boss) stunMonster(world, m, 1.4);
    }
    run.onVolley?.(hits);
  });
}

// ---------------------------------------------------------------- 우두머리의 별난 규칙
const form = (world, m, f) => { m.form = f; world.sendNear(m, { t: 'form', id: m.id, f }); };
const BOSS = {
  eoduksini: { start: (...a) => night.start(...a) },
  // 돌갑옷을 둘렀다. 돌진을 돌기둥으로 꾀어 들이받게 해야 벗겨진다
  mireuk: {
    start(world, run, m) {
      const d = run.dun;
      m.armor = 0.72; m.form = 1;
      m.atkReady[1] = world.now + 6000;
      const posts = d.posts.map((q) => prop(world, run, 'post', d.x + q[0], d.z + q[1], { rad: q[2] }));
      goal(world, run, { txt: '돌미륵을 쓰러뜨리세요', sub: '돌진을 돌기둥으로 꾀면 돌갑옷이 깨집니다' });
      m.onCharge = () => {
        const e = posts.find((q) => !q.s && Math.hypot(q.x - m.x, q.z - m.z) < q.rad + m.def.radius + 1.1);
        if (!e || !m.armor) return;
        setProp(world, e, 1);
        world.schedule(world.now + 40000, () => { if (!e.gone) setProp(world, e, 0); });
        m.armor = 0; form(world, m, 0);
        world.schedule(world.now + 16000, () => { if (m.dead) return; m.armor = 0.72; form(world, m, 1); line(world, run, '돌조각이 다시 달라붙어 돌갑옷이 됩니다.'); });
        line(world, run, '돌갑옷이 부서졌습니다! 지금입니다!');
        breakPose(world, m, 4.5);
      };
    },
  },

  // 체력이 줄면 껍데기에 숨어 빙글빙글 들이받는다. 종 둘을 울리면 뒤집힌다
  jara: {
    start(world, run, m) {
      const [cx, cz] = roomPos(run.dun, run.room);
      goal(world, run, { txt: '자라 장군을 쓰러뜨리세요', sub: '껍데기에 숨으면 종 둘을 울려 뒤집으세요' });
      const bells = [0, 1].map((i) => { const a = inDir(run.dun, run.room) + Math.PI / 2 + i * Math.PI; const e = prop(world, run, 'wbell', cx + Math.sin(a) * 15, cz + Math.cos(a) * 15, { hold: 0.9, usable: false, use: () => ring(e) }); return e; });
      let seen = 0, until = 0, at2 = 0; m.shut = () => until > 0;
      const out = (flip) => {
        until = 0; m.armor = 0;
        for (const e of bells) setProp(world, e, 0, false);
        m.cur = null; m.state = 'chase';
        if (!flip) { form(world, m, 0); line(world, run, '자라 장군이 기운을 차리고 껍데기에서 나옵니다.'); m.hp = Math.min(m.mhp, m.hp + m.mhp * 0.04); world.sendHp(m); return; }
        form(world, m, 2); m.frail = 0.35;
        line(world, run, '자라 장군이 뒤집혔습니다! 배를 노리세요!');
        breakPose(world, m, 7);
        world.schedule(world.now + 7000, () => { m.frail = 0; if (!m.dead) form(world, m, 0); });
      };
      const ring = (e) => { setProp(world, e, 1, false); if (until && bells.every((b) => b.s)) out(true); };
      m.brain = (_, now) => {
        if (m.phase > seen) {
          seen = m.phase; until = now + 30000; at2 = now + 1500;
          m.armor = 0.93; m.cur = null; m.forced = -1; m.state = 'chase';
          form(world, m, 1);
          for (const e of bells) setProp(world, e, 0, true);
          return true;
        }
        if (!until) return false;
        if (now >= until) { out(false); return true; }
        if (m.state === 'windup' || m.state === 'recover') return false;      // 들이받기는 보통 공격처럼 진행한다
        const list = alive(run).map((x) => x.p).filter((p) => !p.dead);
        if (now >= at2 && list.length) { at2 = now + 2300; startAttack(world, m, list[Math.floor(Math.random() * list.length)], 6, now); } else setMv(world, m, 0);
        return true;
      };
    },
  },

  // 얼음 갑옷을 둘렀다. 양옆의 화차로 쏘아 맞혀야 깨진다. 화차는 거인이 선 쪽을 겨누고, 쏘기까지 잠깐 걸린다
  frostgiant: {
    start(world, run, m) {
      const [cx, cz] = roomPos(run.dun, run.room), base = inDir(run.dun, run.room);
      m.armor = 0.72; m.form = 1;
      goal(world, run, { txt: '서리 거인을 쓰러뜨리세요', sub: '화차를 쏘아 맞히면 얼음 갑옷이 깨집니다' });
      const cars = [1, -1].map((s) => {
        const a = base + s * Math.PI / 2, x = cx + Math.sin(a) * 15.5, z = cz + Math.cos(a) * 15.5;
        const e = prop(world, run, 'hwacha', x, z, { r: a + Math.PI, rad: 1.5, hold: 0.8, use: (p) => {
          if (m.dead) return;
          volley(world, run, e, e.r, 30, p, 0.5);
          setProp(world, e, 1, false);
          world.schedule(world.now + 20000, () => { if (!e.gone && !m.dead) setProp(world, e, 0, true); });
        } });
        return e;
      });
      run.onVolley = (hits) => {
        if (m.dead || !hits.includes(m) || !m.armor) return;
        m.armor = 0; form(world, m, 0);
        line(world, run, '얼음 갑옷이 산산조각 났습니다! 지금입니다!');
        breakPose(world, m, 5);
        world.schedule(world.now + 18000, () => { if (m.dead) return; m.armor = 0.72; form(world, m, 1); line(world, run, '서리 거인의 몸에 다시 얼음이 덮입니다.'); });
      };
      let at2 = 0;
      m.brain = (_, now) => {
        // 화차가 천천히 거인을 따라 돈다
        if (now > at2) {
          at2 = now + 700;
          for (const e of cars) {
            const want = Math.atan2(m.x - e.x, m.z - e.z), d = normAngle(want - e.r);
            if (Math.abs(d) > 0.06) { e.r = normAngle(e.r + Math.max(-0.5, Math.min(0.5, d))); world.sendNear(e, { t: 'turn', id: e.id, r: r2(e.r) }); }
          }
        }
        return false;
      };
    },
  },

  // 쇠말뚝을 먹으면 세지고 낫는다. 말뚝을 미리 달궈 두면 먹다가 속을 덴다
  bulgasari: {
    start(world, run, m) {
      const [cx, cz] = roomPos(run.dun, run.room);
      goal(world, run, { txt: '불가사리를 쓰러뜨리세요', sub: '쇠말뚝을 달궈 두면 먹다가 속을 뎁니다' });
      const stakes = [0, 1, 2, 3].map((i) => {
        const a = (i + 0.5) * (PI2 / 4);
        const e = prop(world, run, 'stake', cx + Math.sin(a) * 12.5, cz + Math.cos(a) * 12.5, { hold: 1.1, use: () => { setProp(world, e, 1, false); e.hot = world.now + 24000; } });
        return e;
      });
      let next = world.now + 14000, to = null, eat = 0, ate = 0; m.shut = () => !!(to || eat);
      m.brain = (_, now, dt) => {
        for (const e of stakes) {
          if (e.s === 1 && now >= e.hot && e !== to) setProp(world, e, 0, true);
          if (e.s === 2 && now >= e.back) setProp(world, e, 0, true);
        }
        if (eat) {
          setMv(world, m, 0);
          if (now < eat) return true;
          eat = 0;
          const e = to; to = null; next = now + 17000;
          if (e.s === 1) {
            const dmg = Math.round(m.mhp * 0.07);
            m.hp = Math.max(1, m.hp - dmg); world.sendHp(m);
            line(world, run, '달군 쇠를 삼킨 불가사리가 속을 데어 나뒹굽니다!');
            breakPose(world, m, 6);
          } else {
            ate++; m.atkMul += 0.06; m.hp = Math.min(m.mhp, m.hp + m.mhp * 0.04); world.sendHp(m);
            form(world, m, Math.min(4, ate));
            line(world, run, '불가사리가 쇠말뚝을 삼키고 더 커졌습니다!');
          }
          setProp(world, e, 2, false); e.back = now + 45000;
          return true;
        }
        if (to) {
          if (m.state === 'windup') return false;
          if (to.s === 2) { to = null; return false; }
          if (stepToward(world, m, to.x, to.z, m.def.speed * 1.25, dt) || Math.hypot(m.x - to.x, m.z - to.z) < m.def.radius + 0.9) { eat = now + 2400; m.r = Math.atan2(to.x - m.x, to.z - m.z); world.markMoved(m); world.sendNear(m, { t: 'eat', id: m.id, dur: 2.4 }); }
          return true;
        }
        if (now >= next && m.state === 'chase') {
          const list = stakes.filter((e) => e.s !== 2).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z));
          if (!list.length) { next = now + 8000; return false; }
          to = list[0];
          line(world, run, '불가사리가 쇠 냄새를 맡고 말뚝으로 향합니다!');
          say(world, run, { s: 'mark', x: r2(to.x), z: r2(to.z), dur: 6 });
        }
        return false;
      };
    },
  },
};

// ---------------------------------------------------------------- 들고 나르기(던전의 불씨, 임무의 짐)
// p.carry = { k 종류, until, lost(p) 놓쳤을 때 }
export function take(world, p, k, sec, o = {}) {
  dismount(world, p, 'act');
  p.carry = { k, until: world.now + sec * 1000, ...o };
  world.sendNear(p, { t: 'carry', id: p.id, k, dur: sec });
}
export function carryEnd(world, p, why = '') {
  const c = p.carry;
  if (!c) return;
  p.carry = null;
  world.sendNear(p, { t: 'carry', id: p.id, k: '' });
  if (why) { world.sys(p, why, 'warn'); c.lost?.(p); }
}

// ---------------------------------------------------------------- 진행
export function clear(world, run, txt) {
  const st = run.st, i = run.room, now = world.now;
  if (!st || st.done) return;
  st.done = true; run.st = null;
  for (const x of run.mem) if (x.p?.carry) carryEnd(world, x.p);
  scatter(world, run);
  run.open = i + 1; run.room = i + 1;
  const xp = (p) => Math.round(xpShare(run.lv) * DUNGEON.roomXp * xpScale(p.lv, run.lv));
  for (const x of run.mem) {
    if (!x.p) continue;
    if (x.down) rise(world, run, x, false);
    const p = x.p, v = xp(p), g = Math.round(20 + run.lv * 9);
    p.hp = Math.min(p.stats.mhp, p.hp + p.stats.mhp * 0.35); p.mp = Math.min(p.stats.mmp, p.mp + p.stats.mmp * 0.4);
    world.sendVitals(p); world.sendHp(p);
    pay(world, x, { xp: v, gold: g, items: [] });
  }
  world.schedule(now + 700, () => { if (world.runs.has(run.id)) { if (run.gates[i]) setProp(world, run.gates[i], 1); say(world, run, { s: 'open', open: run.open, room: run.room, txt: txt || '길이 열렸습니다' }); goal(world, run, { txt: '다음 방으로 나아가세요' }); } });
  // 다 쓴 기물은 조금 뒤에 치운다
  const old = [...run.props].filter((e) => e.type !== 'gate');
  for (const e of old) e.usable = false;
  world.schedule(now + 9000, () => { for (const e of old) if (!e.gone) drop(world, run, e); });
}

function pay(world, mem, { xp, gold, items }) {
  const p = mem.p, got = giveItems(world, p, items, '던전에서 얻은 것');
  p.gold += gold;
  mem.sum.xp += xp; mem.sum.gold += gold;
  for (const it of got) if (ITEMS[it.id].type !== 'equip') mem.sum.items[it.id] = (mem.sum.items[it.id] || 0) + it.n; else (mem.sum.gear ||= []).push(it);
  world.send(p, { t: 'loot', items: got, gold, xp });
  world.sendGold(p);
  if (got.length) world.sendInv(p);
  addXp(world, p, xp);
}

export function rollDunDay(p, now) {
  const day = dayKey(now);
  if (p.dun.day === day) return false;
  p.dun.day = day; p.dun.got = {};
  return true;
}
const sendRecord = (world, p) => world.send(p, { t: 'dun', s: 'rec', dun: p.dun });

export function win(world, run) {
  const now = world.now, sec = Math.round((now - run.startAt) / 1000);
  run.state = 'won'; run.st = null; run.sec = sec; run.until = now + 90000;
  for (const x of run.mem) if (x.p) { if (x.down) rise(world, run, x, false); credit(world, run, x); }
  wonProps(world, run);
}
// 한 사람 몫의 기록과 보상. 이기는 순간 잠깐 끊겨 있던 사람은 돌아왔을 때 받는다
function credit(world, run, x) {
  if (x.paid) return; x.paid = true;
  const p = x.p, now = world.now, d = run.dun, sec = run.sec, key = recKey(d.id, run.hard);
  rollDunDay(p, now);
  x.first = !p.dun.got[d.id]; const nth = Object.keys(p.dun.got).length;
  p.dun.got[d.id] = 1;
  p.dun.n[key] = (p.dun.n[key] || 0) + 1;
  if (!p.dun.best[key] || sec < p.dun.best[key]) { p.dun.best[key] = sec; x.record = true; }
  sendRecord(world, p);
  pay(world, x, { xp: Math.round(xpShare(run.lv) * (DUNGEON.clearXp + (x.first ? DUNGEON.dayXp * dayMul(nth) : 0)) * xpScale(p.lv, run.lv)), gold: 0, items: [] });
  questCredit(world, p, 'dungeon', d.id, 1);
  if (run.hard) questCredit(world, p, 'dungeon', 'hard', 1);
  countDeed(world, p, 'dungeon', 1);
  bondAll(world, p, 'dungeon', run.lv);
  if (run.hard) countDeed(world, p, 'dunHard', 1);
  if (run.hard === 2) countDeed(world, p, 'mare', 1);
  world.savePlayer(p);
}
function wonProps(world, run) {
  const now = world.now, d = run.dun, sec = run.sec, [cx, cz] = run.prize?.[0] || roomPos(d, run.room), r = run.prize ? run.tt.r : inDir(d, run.room), [ox, oz] = run.prize?.[1] || [cx + Math.sin(r + Math.PI) * 7, cz + Math.cos(r + Math.PI) * 7];
  world.schedule(now + 1600, () => {
    if (!world.runs.has(run.id)) return;
    for (const e of [...run.props]) if (e.type !== 'gate' && e.type !== 'post') drop(world, run, e);
    const box = prop(world, run, 'treasure', cx, cz, { r, hold: 0.9, rad: 1, can: (p) => (p.mem?.chest ? '이미 보물을 챙겼습니다.' : ''), use: (p) => { chest(world, run, p.mem); setProp(world, box, 1, run.mem.some((x) => x.p && !x.chest)); } });
    prop(world, run, 'portal', ox, oz, { r, rad: 1, use: (p) => leaveDungeon(world, p) });
    say(world, run, { s: 'won', sec });
    goal(world, run, { txt: '보물을 챙기고 돌아가세요', until: run.until });
  });
}
function chest(world, run, mem) {
  if (mem.chest || !mem.p) return;
  mem.chest = true;
  const p = mem.p, c = dungeonChest(run.lv, run.hard, mem.first), tier = tierAt(run.lv);
  const items = [{ id: 'essence', n: c.essence }, { id: Math.random() < 0.5 ? 'stone_w' : 'stone_a', n: c.stones }];
  if (c.iron) items.push({ id: 'star_iron', n: c.iron });
  for (let i = 0; i < c.gear; i++) items.push(rollDrop(p, tier, i ? 1 : Math.min(3, c.minRarity)));
  pay(world, mem, { xp: 0, gold: Math.round(c.gold * (1 + p.stats.mods.gold)), items });
}

// ---------------------------------------------------------------- 시련과 같은 자리에서 불리는 것
export function dunKill(world, m, killer) {
  const run = m.run;
  if (m.fake) return night.fakeDown(world, run, m);
  rewardKill(world, m, killer);
  if (run.st && !run.st.done) STAGE[run.st.def.kind].kill?.(world, run, run.st, m);
}

export function dunDeath(world, p) {
  const run = p.run;
  if (p.carry) carryEnd(world, p);
  p.mem.down = true; p.mem.up = null;
  world.send(p, { t: 'dun', s: 'down', lives: run.lives });
  if (run.lives <= 0 && !alive(run).length && run.state === 'play') { run.state = 'over'; run.until = world.now + 3000; }
}
// 다시 일어서기(부활 단추). 넋이 없으면 나간다
export function dunRise(world, p) {
  const run = p.run;
  if (run.state === 'over' || (run.lives <= 0 && run.state === 'play')) return leaveDungeon(world, p);
  if (run.state === 'play') run.lives--;
  rise(world, run, p.mem, true);
  say(world, run, { s: 'lives', lives: run.lives });
}
function rise(world, run, mem, back) {
  const p = mem.p;
  if (back) { const g = gatePos(run.dun, Math.max(0, run.room - 1)); world.teleport(p, g.x, g.z, g.r, run.grid); }      // 방 어귀에서
  revive(world, p, mem, back ? 0.8 : 0.5);
  p.graceUntil = world.now + 2500;
}

// 확인용(/room n): 방 n 의 어귀로 건너뛴다
export function skipTo(world, p, n, deep) {
  const run = p.run;
  if (run.tt) return titan.skip(world, run, p);
  if (run.sky && run.st) return sky.skip(world, run, p);
  n = Math.max(1, Math.min(run.dun.rooms.length - 1, n));
  for (let i = 0; run.room < n && i < 9; i++) {
    if (!run.st) { scatter(world, run); run.gates[run.room] && setProp(world, run.gates[run.room], 1); run.room++; run.open = run.room; }
    else { run.st.wave = 99; const st = run.st; clear(world, run); void st; }
  }
  say(world, run, { s: 'open', open: run.open, room: run.room, txt: '건너뜀' });
  const g = gatePos(run.dun, run.room - 1), in_ = run.sky ? 12 : 0; world.teleport(p, g.x + Math.sin(g.r) * in_, g.z + Math.cos(g.r) * in_, g.r);
  if (deep) { const [x, z] = roomPos(run.dun, run.room); world.teleport(p, x - Math.sin(g.r) * 7, z - Math.cos(g.r) * 7, g.r); }
}

export function leaveDungeon(world, p) {
  const run = p.run, mem = p.mem, ok = run.state === 'won' ? 1 : 0;
  if (p.carry) carryEnd(world, p);
  if (ok) chest(world, run, mem);
  detach(world, run, mem);
  backHome(world, p);
  world.send(p, { t: 'dun', s: 'end', ok, d: run.dun.id, hard: run.hard, sec: run.sec || 0, rec: mem.record ? 1 : 0, first: mem.first ? 1 : 0, room: run.room, sum: mem.sum });
  world.savePlayer(p);
}
function detach(world, run, mem) {
  if (run.sky) sky.leave(world, run, mem);
  run.mem = run.mem.filter((x) => x !== mem);
  if (world.runByChar.get(mem.cid) === run) world.runByChar.delete(mem.cid);      // 그사이 다른 도전을 시작했으면 그것은 둔다
  mem.p = null;
  if (!run.mem.length) { for (const e of run.props) removePawn(world, e); run.props.clear(); run.st = null; closeRun(world, run); }
}
export function dunLeaveWorld(world, p) {
  const run = p.run, mem = p.mem;
  p.carry = null;
  if (run.state === 'won') { chest(world, run, mem); world.savePlayer(p); return detach(world, run, mem); }      // 못 연 보물도 챙겨서 저장한다
  if (mem.down && run.lives > 0) run.lives--;      // 쓰러진 채 끊겼으면 넋 하나로 일어난 셈
  mem.p = null; mem.left = world.now;
  if (!run.mem.some((x) => x.p)) run.pausedAt = world.now;
}
export function dunJoinWorld(world, p, run) {
  const mem = run.mem.find((x) => x.cid === p.charId);
  if (run.pausedAt) { const d = world.now - run.pausedAt; run.endAt += d; run.pausedAt = 0; }
  mem.down = false;
  enter(world, run, mem, p);
  if (run.state === 'won') credit(world, run, mem);
}

export function updateDungeons(world, now) {
  for (const run of [...world.runs.values()]) {
    if (!run.dun) continue;
    for (const mem of [...run.mem]) if (!mem.p && now - mem.left > DUNGEON.keepSec * 1000) detach(world, run, mem);
    if (run.pausedAt || run.state === 'closed') continue;
    if (run.state === 'play') {
      if (now >= run.endAt && !run.boss?.dead && run.sky?.st !== 'end' && run.night?.st !== 'end' && run.tt?.st !== 'won') { run.state = 'over'; run.until = now + 2500; line(world, run, '너무 오래 머물렀습니다. 던전이 닫힙니다.'); continue; }
      const def = run.dun.stages[run.room];
      if (!run.st && run.open === run.room) {
        // 누군가 방 안으로 들어서면 시작한다
        const [x, z] = roomPos(run.dun, run.room), R = run.dun.rooms[run.room][2] - 3;
        if (alive(run).some(({ p }) => Math.hypot(p.x - x, p.z - z) < R)) { run.st = { def }; STAGE[def.kind].start(world, run, run.st); }
      } else if (run.st) STAGE[run.st.def.kind].tick?.(world, run, run.st, now);
      if (run.curse) curseTick(world, run, now, run.mem.filter((x) => x.p).map((x) => x.p));
      for (const { p } of alive(run)) if (p.carry && now >= p.carry.until) carryEnd(world, p, '불씨가 꺼졌습니다. 다시 가져오세요.');
    } else if (now >= run.until) for (const mem of [...run.mem]) { if (mem.p) leaveDungeon(world, mem.p); else detach(world, run, mem); }
  }
}
