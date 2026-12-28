// 던전마다 다른 짜임(shared/dungeons.js). ROOMS 는 여러 방에 걸친 새 일들, FLOW 는 방을 마친 뒤 무엇이 열리는가
//   temple 마당에서 세 법당을 고르는 차례로 | palace 쫓아오는 물, 갈림길 | forge 섬 셋과 용광로 | fortress 화차 밀기 | night 바뀌는 미로와 쫓아오는 그림자
import { DUNGEON, roomPos, roomAt, inRoom, gatePos, doorPos, enterPos, inDir, isOpen, pathOf, pathPos, pathAt } from '../../shared/dungeons.js';
import { MONSTERS, ELITE_IDS, eliteDef } from '../../shared/monsters.js';
import { createMonster, removeMonster, spotNear, stepToward, setMv } from './monsters.js';
import { damagePlayer, chill } from './combat.js';
import { setProp } from './pawns.js';
import { darken } from './miri.js';
import { dunSteer, whereIn } from './dunpath.js';
import { say, line, goal, prop, drop, at, call, tuned, heads, alive, shuffle, scatter, trap, take, carryEnd, clear, route, gate, openLink, shutLink, volley, sheltered, startRoom, pay } from './dungeon.js';
import { r2 } from './util.js';

const PI2 = Math.PI * 2, sec = (s) => s * 1000, rnd = (a, b) => a + Math.random() * (b - a);
const hurt = (world, p, pct, soft) => damagePlayer(world, 0, p, Math.max(1, Math.round(p.stats.mhp * pct)), soft);
const toRoom = (world, run, i, who = () => true) => { const g = enterPos(run.dun, i); for (const { p } of alive(run)) if (who(p)) world.teleport(p, g.x + Math.sin(g.r) * 7, g.z + Math.cos(g.r) * 7, g.r); };
// 자리 (x,z) 둘레에서 몬스터를 부른다
function callAt(world, run, x, z, id, n, elites = 0) {
  const base = tuned(world, run, id), out = [];
  for (let j = 0; j < n; j++) {
    let def = base; if (j < elites) { def = eliteDef(def, ELITE_IDS[Math.floor(Math.random() * ELITE_IDS.length)]); if (heads(run) === 1) def = { ...def, hp: Math.round(def.hp * 0.7) }; }
    def = { ...def, aggro: 99, leash: 999 };
    const [mx, mz] = spotNear(def, x + rnd(-3, 3), z + rnd(-3, 3), 2, run), m = createMonster(world, def, mx, mz, { run }); m.awake = true; m.nextScan = world.now + 700 + Math.random() * 300; run.mons.add(m); out.push(m);
  }
  return out;
}

// ---------------------------------------------------------------- 돌부처의 눈: 노래하는 동안만 움직인다
// s: { i 방, b 돌부처(없어도 된다), phase: rest|sing|open, at }. pace: [노래 짧게, 길게, 눈 뜬 시간]
export function eyeTick(world, run, s, now, pace, where, caught) {
  if (now >= s.at) {
    if (s.phase === 'rest') { const d = rnd(pace[0], pace[1]); s.phase = 'sing'; s.at = now + sec(d); say(world, run, { s: 'gaze', k: 'sing', dur: r2(d) }); }
    else if (s.phase === 'sing') {
      s.phase = 'open'; s.at = now + sec(pace[2]); s.look = now + 450; s.pos = new Map(); s.out = new Set();
      if (s.b) setProp(world, s.b, 1); say(world, run, { s: 'gaze', k: 'open', dur: pace[2] });
      for (const m of run.mons) if (!m.def.boss) m.stunUntil = Math.max(m.stunUntil, s.at);      // 요괴들도 숨을 죽인다
    } else { s.phase = 'rest'; s.at = now + 900; if (s.b) setProp(world, s.b, 0); say(world, run, { s: 'gaze', k: 'shut' }); }
  }
  if (s.phase !== 'open' || now < s.look) return;
  for (const { p } of alive(run)) {
    if (!where(p) || s.out.has(p)) continue;
    const q = s.pos.get(p); if (!q) { s.pos.set(p, [p.x, p.z]); continue; }
    if (Math.hypot(p.x - q[0], p.z - q[1]) > 0.4) { s.out.add(p); say(world, run, { s: 'gaze', k: 'hit', id: p.id }); caught(p); }
  }
}
export const EYE = [[2.6, 4.8, 1.7], [1.8, 4.0, 2.1], [1.5, 3.6, 2.3]];

// ---------------------------------------------------------------- 돌풍: 기물 뒤(바람을 등진 쪽)가 아니면 날아간다
export function blow(world, run, cx, cz, R, rocks, dur, pct, still) {
  const a = Math.random() * PI2, dx = Math.sin(a), dz = Math.cos(a);
  say(world, run, { s: 'gust', x: r2(cx), z: r2(cz), rad: R, a: r2(a), dur, ps: rocks.map((e) => [r2(e.x), r2(e.z), e.rad]) });
  world.schedule(world.now + sec(dur), () => {
    if (!still()) return;
    for (const { p } of alive(run)) {
      if (Math.hypot(p.x - cx, p.z - cz) > R + 1 || rocks.some((e) => sheltered(e, dx, dz, p.x, p.z))) continue;
      const hp = p.hp; trap(world, p, pct); if (p.hp < hp) chill(world, p, 3);
    }
  });
}
// 쇳물이 솟을 자리를 알리고 때가 되면 덮친다
function erupt(world, run, ps, dur, still) {
  const rad = 2.5; say(world, run, { s: 'haz', ps: ps.map(([x, z]) => [r2(x), r2(z)]), rad, dur, k: 'lava' });
  world.schedule(world.now + sec(dur), () => { if (still()) for (const { p } of alive(run)) if (ps.some((c) => Math.hypot(p.x - c[0], p.z - c[1]) < rad)) trap(world, p, 0.2); });
}
function checker(d, i, W = 5) { const [x0, z0] = roomPos(d, i), R = d.rooms[i][2], out = [[], []]; for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) if (Math.hypot(a * W, b * W) < R - 0.5) out[(a + b + 10) % 2].push([x0 + a * W, z0 + b * W]); return out; }

export const ROOMS = {
  gaze: {
    start(world, run, st) {
      const d = run.dun, i = run.room, f = inDir(d, i) + Math.PI, R = d.rooms[i][2], [cx, cz] = roomPos(d, i), F = [Math.sin(f), Math.cos(f)], L = [Math.cos(f), -Math.sin(f)], q = (l, z) => [cx + L[0] * l + F[0] * z, cz + L[1] * l + F[1] * z];
      st.n = 0; const [bx, bz] = q(0, R - 3.4);
      st.eye = { b: prop(world, run, 'buddha', bx, bz, { r: f + Math.PI, rad: 2.2 }), phase: 'rest', at: world.now + 2500 };
      for (const [l, z] of [[-9, -1], [9, 3.5], [0, R - 9]]) { const [x, y] = q(l, z), e = prop(world, run, 'incense', x, y, { r: f + Math.PI, hold: 1.5, use: () => { setProp(world, e, 1, false); st.n++; this.show(world, run, st); if (st.n >= st.def.n) return clear(world, run, '향내에 돌부처가 다시 눈을 감았습니다'); const [id, n] = st.def.foe; call(world, run, i, id, n - (run.hard ? 0 : 1), 0, { all: 1 }); } }); }
      line(world, run, '“무궁화 꽃이 피었습니다……”'); this.show(world, run, st);
    },
    show(world, run, st) { goal(world, run, { txt: '돌부처가 눈을 감은 동안 향을 피우세요', n: st.n, of: st.def.n, sub: '노래가 끝나고 눈을 뜨면 꼼짝하지 마세요' }); },
    tick(world, run, st, now) {
      const i = run.room; eyeTick(world, run, st.eye, now, EYE[run.hard], (p) => inRoom(run.dun, i, p.x, p.z, 0.4), (p) => { hurt(world, p, 0.26); if (p.dead) return; const g = enterPos(run.dun, i); world.teleport(p, g.x, g.z, g.r); });
    },
  },

  // 쫓아오는 물. st.f 물이 차오른 데까지의 길이(shared pathOf), st.leg 지금 뚫어야 하는 길목
  chase: {
    start(world, run, st) {
      const h = run.hard; st.v = st.def.v[h]; st.burn = st.def.burn[h]; st.f = -4; st.hold = world.now + sec(st.def.wait); st.last = world.now; st.bite = world.now; st.sent = 0; run.keepBack = true;
      line(world, run, '등 뒤에서 물소리가 납니다. 바다가 궁궐로 밀려듭니다! 달아나세요!');
      this.leg(world, run, st, 1);
    },
    leg(world, run, st, i) {
      const d = run.dun, L = st.def.legs[i], R = d.rooms[i][2], o = inDir(d, i) + Math.PI;
      st.leg = i; run.room = i; run.back = enterPos(d, i); st.need = new Set(); st.wheels = 0; st.shut = true;
      for (const [id, n, el] of L.foe || []) for (const m of call(world, run, i, id, n + (heads(run) > 2 ? 1 : 0), el || 0, { all: 1 })) st.need.add(m);
      for (let k = 0; k < (L.wheels || 0); k++) { const [x, z] = at(run, i, o + (k ? -1.25 : 1.25), R - 1.6), e = prop(world, run, 'wheel', x, z, { r: o + (k ? -1.25 : 1.25) + Math.PI, hold: 1.9, use: () => { setProp(world, e, 1, false); st.wheels--; this.check(world, run, st); } }); st.wheels++; }
      if (L.dam) { const [x, z] = at(run, i, o + 2.3, R - 1.6), e = prop(world, run, 'dam', x, z, { r: o + 2.3 + Math.PI, hold: 1.1, use: () => { setProp(world, e, 1, false); st.hold = Math.max(st.hold, world.now) + 9000; st.sent = 0; line(world, run, '물막이가 내려와 잠시 물을 붙잡습니다!'); } }); }
      this.show(world, run, st);
    },
    show(world, run, st) {
      const L = st.def.legs[st.leg]; if (!st.shut) return goal(world, run, { txt: '차오르는 물을 피해 달아나세요', sub: '다음 길목이 열렸습니다', bar: st.leg / 6 });
      goal(world, run, { txt: st.wheels ? '수문 바퀴를 돌려 길을 여세요' : '길을 막는 병졸들을 치우세요', sub: L.dam ? '물막이를 내리면 물이 잠시 멈춥니다' : '물에 잠기면 숨이 막힙니다', bar: st.leg / 6 });
    },
    kill(world, run, st, m) { st.need.delete(m); this.check(world, run, st); },
    check(world, run, st) {
      if (!st.shut) return; if (st.wheels || st.need.size) return this.show(world, run, st);
      st.shut = false; const i = st.leg; openLink(world, run, i); run.to = [i + 1]; route(world, run); this.show(world, run, st);
    },
    sync(world, run, st, p) { world.send(p, { t: 'dun', s: 'flood', f: r2(st.f), v: world.now < st.hold ? 0 : st.v }); },
    tick(world, run, st, now) {
      const d = run.dun, dt = (now - st.last) / 1000, end = pathOf(d).len; st.last = now;
      // 맨 뒤에 있는 사람과의 사이에 맞춰 빨라지고 느려진다. 잠긴 사람을 두고 멀리 앞서가지는 않는다
      const lead = Math.min(...alive(run).map(({ p }) => pathAt(d, p.x, p.z))), gap = lead - st.f, v = now < st.hold || gap === Infinity || gap < -7 ? 0 : st.v * (gap > 32 ? 1.6 : gap < 7 ? 0.75 : 1);
      st.f = Math.min(end - 14, st.f + v * dt);
      if (now >= st.sent) { st.sent = now + 1200; say(world, run, { s: 'flood', f: r2(st.f), v: r2(v) }); }
      if (!st.shut && alive(run).some(({ p }) => inRoom(d, st.leg + 1, p.x, p.z, 1))) { if (st.leg + 1 >= 6) return this.out(world, run, st); this.leg(world, run, st, st.leg + 1); }
      if (now >= st.bite) { st.bite = now + 1000; for (const { p } of alive(run)) if (pathAt(d, p.x, p.z) < st.f - 1.5 && now >= p.graceUntil) hurt(world, p, st.burn, true); }
    },
    out(world, run) { run.room = 1; clear(world, run); },
    skip(world, run) { run.room = 1; clear(world, run, '건너뜀'); },
  },

  // 용광로 달구기. st.heat 0~100. marks 를 넘기면 그 아래로는 거의 식지 않는다
  works: {
    MARKS: [35, 70, 100],
    start(world, run, st) {
      const d = run.dun, D = st.def, still = () => run.st === st; st.heat = D.heat; st.floor = 0; st.mark = 0; st.boost = 0; st.i = 0; st.foeAt = world.now + 4000; st.coldAt = world.now + 16000; st.last = world.now; st.v = 0; st.lavaAt = world.now + 3000; st.bridgeAt = world.now + 9000; st.shown = -1; run.keepBack = true;
      run.back = enterPos(d, 1);
      for (const k of [1, 2, 3, 4, 5]) openLink(world, run, k);
      run.to = []; route(world, run, '섬으로 가는 다리가 모두 내려왔습니다');
      const [cx, cz] = roomPos(d, 1);
      st.furnace = prop(world, run, 'furnace', cx, cz, { rad: 2, r: inDir(d, 1), can: (p) => (p.carry ? '' : '화로 섬에서 불씨를 가져와야 합니다.'), use: (p) => { carryEnd(world, p); this.add(world, run, st, D.ember * (world.now < st.boost ? 1.5 : 1), '불씨'); } });
      for (const s of [-1, 1]) { const [x, z] = at(run, 2, inDir(d, 2) + s * 1.35, 5.5); prop(world, run, 'brazier', x, z, { hold: 0.8, can: (p) => (p.carry ? '이미 불씨를 들고 있습니다.' : ''), use: (p) => take(world, p, 'ember', 24) }); }
      { const [x, z] = roomPos(d, 3), e = prop(world, run, 'bellows', x, z, { r: inDir(d, 3), rad: 1.6, hold: 2.4, use: () => { setProp(world, e, 1, false); st.boost = world.now + 25000; this.add(world, run, st, D.puff, '풀무'); world.schedule(world.now + 12000, () => { if (still()) setProp(world, e, 0, true); }); } }); }
      { const [x, z] = at(run, 4, inDir(d, 4) + Math.PI, 7), e = prop(world, run, 'lever', x, z, { r: inDir(d, 4), hold: 1.7, use: () => { setProp(world, e, 1, false); this.add(world, run, st, D.pour, '쇳물'); say(world, run, { s: 'pour', x: r2(cx), z: r2(cz) }); world.schedule(world.now + 36000, () => { if (still()) { setProp(world, e, 0, true); line(world, run, '쇳물 못이 다시 찼습니다. 수문을 열 수 있습니다.'); } }); } }); }
      st.cells = checker(d, 4); st.bridge = 0;
      this.show(world, run, st, true);
    },
    show(world, run, st, force) {
      const n = Math.floor(st.heat); if (!force && n === st.shown) return; st.shown = n;
      goal(world, run, { txt: '용광로를 달구세요', n, of: 100, sub: st.sub && world.now < st.subAt ? st.sub : '불씨 나르기 · 풀무 밟기 · 쇳물 수문 열기', bar: st.heat / 100, marks: [0.35, 0.7] });
    },
    add(world, run, st, v, why) {
      st.heat = Math.max(st.floor, Math.min(100, st.heat + v)); if (why) { st.sub = `${why} ${v > 0 ? '+' : ''}${Math.round(v)}`; st.subAt = world.now + 2500; }
      if (st.furnace) setProp(world, st.furnace, Math.min(4, Math.floor(st.heat / 22)));
      while (st.mark < 3 && st.heat >= this.MARKS[st.mark]) {
        const M = this.MARKS[st.mark++]; if (M === 100) { this.show(world, run, st, true); return clear(world, run, '용광로가 하얗게 달아올랐습니다'); }
        st.floor = M - 5; run.step++; route(world, run);
        line(world, run, M === 35 ? '쇳물이 끓기 시작하자 대장간의 주인들이 달려옵니다!' : '대장간이 통째로 울립니다! 조금만 더 달구세요!');
        call(world, run, 1, 'yacha', 2 + heads(run) - 1, 1, { all: 1 }); if (M === 70) call(world, run, 1, 'bulgae', 3, 1, { all: 1 });
      }
      this.show(world, run, st, true);
    },
    skip(world, run, st) { this.add(world, run, st, this.MARKS[st.mark] - st.heat); scatter(world, run); },
    tick(world, run, st, now) {
      const D = st.def, d = run.dun, dt = (now - st.last) / 1000, still = () => run.st === st; st.last = now;
      st.heat = Math.max(st.floor, st.heat - D.cool[run.hard] * dt); this.show(world, run, st);
      if (run.mons.size > heads(run)) st.foeAt = Math.max(st.foeAt, now + (run.hard ? 2500 : 4500));      // 앞선 무리를 치워야 다음 무리가 온다
      if (now >= st.foeAt) {
        st.foeAt = now + sec(D.every) * (heads(run) > 1 ? 0.8 : 1);
        const [id, n] = D.foe[st.i++ % D.foe.length], who = alive(run); if (who.length && run.mons.size < D.most + (heads(run) - 1) * 2) { const w = whereIn(run, who[st.i % who.length].p.x, who[st.i % who.length].p.z); call(world, run, Math.max(1, w.r ?? w.b), id, n, 0, { all: 1 }); }
      }
      if (now >= st.coldAt) { st.coldAt = now + sec(D.coldEvery[run.hard]); this.cold(world, run, st); }
      // 쇳물 못이 있는 섬은 늘 끓고, 다리들은 차례로 솟는다
      if (now >= st.lavaAt) { st.lavaAt = now + 3100; if (alive(run).some(({ p }) => inRoom(d, 4, p.x, p.z, -3))) erupt(world, run, st.cells[st.v ^= 1], 1.6, still); }
      if (now >= st.bridgeAt) {
        st.bridgeAt = now + (run.hard ? 5200 : 7000); const ps = [], ks = run.hard ? [st.bridge++ % 5, st.bridge % 5] : [st.bridge++ % 5];
        for (const k of ks) { const l = d.links[1 + k], a = d.rooms[l[0]], b = d.rooms[l[1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = a[2] + 1.5 + Math.random() * 3; s < L - b[2]; s += 6.4) ps.push([d.x + a[0] + ((b[0] - a[0]) * s) / L, d.z + a[1] + ((b[1] - a[1]) * s) / L]); }
        erupt(world, run, ps, 1.6, still);
      }
    },
    // 찬물을 진 야차: 싸우지 않고 용광로로 걸어가 물을 끼얹는다
    cold(world, run, st) {
      const i = 2 + Math.floor(Math.random() * 3), [x, z] = at(run, i, inDir(run.dun, i) + Math.PI + rnd(-1, 1), run.dun.rooms[i][2] - 3), base = tuned(world, run, 'yacha', run.hard ? 0.38 : 0.6), [cx, cz] = roomPos(run.dun, 1);
      const m = createMonster(world, { ...base, tag: '찬물을 진', aggro: 0, leash: 999 }, x, z, { run }); m.awake = true; m.state = 'chase'; m.cold = 1; run.mons.add(m);
      m.brain = (_, now, dt) => {
        if (Math.hypot(m.x - cx, m.z - cz) < 3.4) { m.dead = true; say(world, run, { s: 'douse', x: r2(cx), z: r2(cz) }); run.mons.delete(m); removeMonster(world, m); if (run.st === st) this.add(world, run, st, -st.def.cold, '찬물'); return true; }
        const [tx, tz] = dunSteer(run, m.x, m.z, cx, cz); stepToward(world, m, tx, tz, m.def.speed * 0.72, dt); return true;
      };
      line(world, run, '찬물을 진 야차가 용광로로 향합니다! 막으세요!'); say(world, run, { s: 'cold', id: m.id });
    },
  },

  // 화차 밀기. st.s 화차가 온 길이, st.w 지금 앞을 막은 얼음벽의 번호
  convoy: {
    start(world, run, st) {
      const d = run.dun, P = pathPos(d, 0.5); st.s = 0.5; st.w = 0; st.n = 0; st.mode = 'roll'; st.i = 0; st.foeAt = world.now + 2500; st.gustAt = world.now + sec(st.def.gust); st.last = world.now; st.why = ''; run.keepBack = true;
      st.car = prop(world, run, 'hwacha', P.x, P.z, { r: P.r, rad: 1.5, hold: 0.8, keep: 1, usable: false, use: (p) => this.fire(world, run, st, p) }); setProp(world, st.car, 0, false);
      this.show(world, run, st, true);
    },
    stop: (d, k) => { const l = d.links[k], P = pathOf(d); return P.at[d.path.indexOf(l[0])] + d.rooms[l[0]][2] - 5.5; },      // 얼음벽 앞에서 멈출 자리
    show(world, run, st, force) {
      const W = st.def.walls[st.w], why = st.mode === 'wall' ? 'wall' : st.why, key = why + st.n + st.w + Math.floor((st.s / pathOf(run.dun).len) * 25); if (!force && key === st.key) return; st.key = key;
      const T = { wall: ['화차로 얼음벽을 쏘아 무너뜨리세요', '화차가 채워질 때까지 요괴를 막으세요'], foe: ['화차에 붙은 요괴를 떼어 내세요', '요괴가 붙으면 화차가 멈춥니다'], far: ['화차 곁으로 돌아오세요', '곁에 사람이 있어야 화차가 굴러갑니다'], '': ['화차를 밀고 나아가세요', '돌풍이 불면 화차 뒤로 숨으세요'] }[why];
      goal(world, run, { txt: T[0], sub: T[1], ...(why === 'wall' ? { n: st.n, of: W[1] } : {}), bar: st.s / this.stop(run.dun, st.def.walls.at(-1)[0]), marks: st.def.walls.map((w) => this.stop(run.dun, w[0]) / this.stop(run.dun, st.def.walls.at(-1)[0])).slice(0, -1) });
    },
    fire(world, run, st, p) {
      const [k, need] = st.def.walls[st.w]; volley(world, run, st.car, st.car.r, 26, p, 0.5); setProp(world, st.car, 1, false); st.n++;
      for (const e of run.walls[k]) setProp(world, e, st.n >= need ? 5 : Math.min(4, Math.round((st.n / need) * 5))); this.show(world, run, st);
      if (st.n < need) return world.schedule(world.now + sec(st.def.reload), () => { if (run.st === st && st.mode === 'wall') setProp(world, st.car, 0, true); });
      st.mode = 'done'; world.schedule(world.now + 1100, () => { if (run.st === st) this.pass(world, run, st); });
    },
    pass(world, run, st) {
      const k = st.def.walls[st.w][0]; for (const e of run.walls[k]) setProp(world, e, 5); run.open |= 1 << k; st.w++; st.n = 0; setProp(world, st.car, 0, false);
      if (st.w >= st.def.walls.length) return clear(world, run, '마지막 얼음벽이 와르르 무너졌습니다');
      run.step++; st.mode = 'roll'; route(world, run, '얼음벽이 무너졌습니다'); this.show(world, run, st, true);
    },
    skip(world, run, st) { st.mode = 'done'; st.s = this.stop(run.dun, st.def.walls[st.w][0]); this.pass(world, run, st); },
    tick(world, run, st, now) {
      const d = run.dun, D = st.def, c = st.car, dt = (now - st.last) / 1000, n = heads(run); st.last = now;
      if (st.mode === 'roll') {
        const near = alive(run).filter(({ p }) => Math.hypot(p.x - c.x, p.z - c.z) < 7).length, foe = [...run.mons].some((m) => !m.dead && Math.hypot(m.x - c.x, m.z - c.z) < 4.6), goalS = this.stop(d, D.walls[st.w][0]);
        st.why = !near ? 'far' : foe ? 'foe' : '';
        if (near && !foe && now >= (st.wind || 0)) {
          st.s = Math.min(goalS, st.s + (D.speed + 0.35 * (near - 1)) * dt); const q = pathPos(d, st.s); c.r = q.r; world.moveEnt(c, q.x, q.z);
          if (st.s >= goalS) { st.mode = 'wall'; setProp(world, c, 0, true); const [id, m, el] = D.big[st.w % D.big.length], b = pathPos(d, st.s - 15); callAt(world, run, b.x, b.z, id, m + n - 1, el || 0); line(world, run, '얼음벽이 길을 막았습니다! 화차로 쏘세요!'); st.foeAt = now + sec(D.every); }
        }
      }
      const b = pathPos(d, st.s - 9); run.back = { x: b.x, z: b.z, r: b.r }; run.room = whereRoom(run, st.s); this.show(world, run, st);
      if (run.mons.size > n) st.foeAt = Math.max(st.foeAt, now + (run.hard ? 3000 : 5000));      // 앞선 무리를 치워야 다음 무리가 온다
      if (now >= st.foeAt && st.mode !== 'done') {
        st.foeAt = now + sec(D.every) * (n > 1 ? 0.8 : 1); const [id, m] = D.foe[st.i++ % D.foe.length];
        if (run.mons.size < D.most) { const ahead = st.mode === 'roll' && Math.random() < 0.7, q = pathPos(d, ahead ? Math.min(st.s + 17, this.stop(d, D.walls[st.w][0]) + 3) : st.s - 16); callAt(world, run, q.x, q.z, id, m + n - 1); }
      }
      if (now >= st.gustAt && st.mode !== 'done') { const dur = 2.6; st.gustAt = now + sec(D.gust) * (run.hard ? 0.8 : 1); st.wind = now + sec(dur) + 300; blow(world, run, c.x, c.z, 24, [{ x: c.x, z: c.z, rad: 1.7 }], dur, 0.26, () => run.st === st); }
    },
  },
};
const whereRoom = (run, s) => { const P = pathOf(run.dun); let i = 0; while (i < P.at.length - 1 && s > P.at[i + 1] - run.dun.rooms[run.dun.path[i + 1]][2]) i++; return run.dun.path[i]; };

// 우두머리 방의 일을 걸어 둔다. 누군가 들어서면 시작된다
export function readyBoss(run) { const B = run.dun.boss; run.defs[B.room] = B; run.done &= ~(1 << B.room); run.to = [B.room]; run.step = run.dun.steps - 1; run.keepBack = false; run.back = enterPos(run.dun, B.room); }
const later = (world, run, t, fn) => world.schedule(world.now + t, () => { if (world.runs.has(run.id) && run.state === 'play') fn(); });

// ---------------------------------------------------------------- 곳마다의 흐름
// begin 들어올 때, gate(k) 길 k 의 문 모양(''이면 세우지 않는다), clear 방 i 를 마쳤을 때, tick, sync, boss 확인용으로 우두머리 앞까지
export const FLOW = {
  temple: {
    begin(world, run) {
      const d = run.dun, [x, z] = roomPos(d, 1); for (const q of d.posts) prop(world, run, 'post', d.x + q[0], d.z + q[1], { rad: q[2], keep: 1 });
      run.altar = prop(world, run, 'altar', x, z, { r: inDir(d, 1), rad: 2, keep: 1, hold: 2, can: () => (run.st ? '법당의 일을 먼저 마쳐야 합니다.' : ''), use: () => this.wake(world, run) }); setProp(world, run.altar, 0, false);
    },
    halls: (run) => [2, 3, 4].filter((i) => (run.done >> i) & 1),
    clear(world, run, i, txt) {
      run.step++; if (i === 1) { later(world, run, 700, () => { for (const k of [1, 2, 3]) openLink(world, run, k); run.to = [2, 3, 4]; route(world, run, '세 법당의 문이 열렸습니다'); this.show(world, run); }); return; }
      const B = { 2: ['lamp', '석등의 불빛이 돌미륵을 비춥니다. 돌갑옷이 더디게 붙습니다'], 3: ['bell', '종소리에 돌미륵의 몸에 금이 갔습니다'], 4: ['eye', '향내가 넋을 붙듭니다. 넋이 하나 늘었습니다'] }[i];
      run.boon[B[0]] = 1; if (i === 4) { run.lives++; say(world, run, { s: 'lives', lives: run.lives }); }
      const n = this.halls(run).length; run.to = [2, 3, 4].filter((k) => !((run.done >> k) & 1)); if (n >= 2) run.to.push(1); if (n === 3) run.extra = 1;
      later(world, run, 700, () => { route(world, run, txt || '법당이 고요해졌습니다'); line(world, run, B[1] + (n === 3 ? '. 보물도 하나 더 나옵니다' : '')); if (n >= 2 && !run.awake) setProp(world, run.altar, 0, true); this.show(world, run); });
    },
    show(world, run) {
      const n = this.halls(run).length;
      goal(world, run, n < 2 ? { txt: '세 법당을 원하는 차례로 푸세요', n, of: 3, sub: '두 곳을 풀면 마당의 돌미륵을 깨울 수 있습니다' } : n < 3 ? { txt: '마당의 돌미륵을 깨우거나, 남은 법당을 마저 푸세요', n, of: 3, sub: '셋을 다 풀면 싸움이 쉬워지고 보물이 늘어납니다' } : { txt: '마당의 돌미륵을 깨우세요', sub: '세 법당의 힘이 모두 함께합니다' });
    },
    wake(world, run) {
      if (run.awake || run.st) return; run.awake = 1; setProp(world, run.altar, 1, false); say(world, run, { s: 'wake', x: r2(run.altar.x), z: r2(run.altar.z) });
      line(world, run, '천 년 동안 감겨 있던 돌미륵의 눈이 번쩍 뜨입니다!');
      later(world, run, 2200, () => { toRoom(world, run, 1, (p) => !inRoom(run.dun, 1, p.x, p.z, 0)); for (const k of [1, 2, 3]) shutLink(world, run, k); drop(world, run, run.altar); readyBoss(run); route(world, run); startRoom(world, run, 1); });
    },
    boss(world, run) { if (!run.awake) { run.awake = 1; drop(world, run, run.altar); for (const k of [1, 2, 3]) shutLink(world, run, k); readyBoss(run); } },
  },

  palace: {
    // 쓰러졌다가 일어나면 물이 조금 물러나 있다
    back(run) { const st = run.st; if (st?.def.kind === 'chase') { st.f = Math.min(st.f, pathAt(run.dun, run.back.x, run.back.z) - 20); st.sent = 0; } return run.back; },
    pick(world, run, k, txt) { if (run.pick) return; run.pick = k; for (const q of run.signs) drop(world, run, q); openLink(world, run, k); run.to = [k + 1]; route(world, run, txt); goal(world, run, { txt: '고른 길로 나아가세요' }); },
    skip(world, run) { if (run.step === 1) this.pick(world, run, 7); },
    clear(world, run, i, txt) {
      run.step++;
      if (i === 1) {
        say(world, run, { s: 'flood', end: 1 }); toRoom(world, run, 6, (p) => !inRoom(run.dun, 6, p.x, p.z, -1.5)); run.back = enterPos(run.dun, 6); run.room = 6; run.keepBack = false; for (const k of [1, 2, 3, 5]) openLink(world, run, k); shutLink(world, run, 4); run.to = [];
        const G = [[6, '조개밭으로 가는 길', 'clam'], [7, '물종으로 가는 길', 'bell']], signs = G.map(([k, name, s], j) => { const g = gatePos(run.dun, k), x = g.x - Math.sin(g.r) * 3.6, z = g.z - Math.cos(g.r) * 3.6, e = prop(world, run, 'signpost', x, z, { r: g.r + Math.PI, name, s: j, hold: 1, keep: 1, use: () => this.pick(world, run, k, name.replace('으로 가는', '')) }); return e; });
        route(world, run, '물이 빠지고 갈림길이 나타났습니다'); goal(world, run, { txt: '두 길 가운데 하나를 고르세요', sub: '조개밭: 넋이 하나 늘어난다 · 물종: 자라 장군의 종 하나가 미리 울린다' }); run.signs = signs;
        return;
      }
      if (i === 7) { run.lives++; run.boon.pearl = 1; say(world, run, { s: 'lives', lives: run.lives }); } else run.boon.bell = 1;
      readyBoss(run); run.back = doorPos(run.dun, i + 1); run.keepBack = true;
      later(world, run, 700, () => { openLink(world, run, i + 1); route(world, run, txt); goal(world, run, { txt: '용왕의 자리로 나아가세요', sub: i === 7 ? '진주가 넋을 하나 더해 줍니다' : '물종의 울림이 뒤를 따릅니다' }); });
    },
    boss(world, run) { run.open |= 1 << (run.pick === 6 ? 8 : 9); readyBoss(run); },
  },

  forge: {
    clear(world, run, i, txt) {
      run.step++; run.to = [1]; route(world, run, txt); goal(world, run, { txt: '가운데로 모이세요', sub: '달아오른 용광로 밑에서 무언가 올라옵니다' }); run.defs[1] = null; say(world, run, { s: 'melt', x: r2(roomPos(run.dun, 1)[0]), z: r2(roomPos(run.dun, 1)[1]) });
      later(world, run, 4200, () => this.boss(world, run));
    },
    boss(world, run) {
      if (run.awake) return; run.awake = 1; toRoom(world, run, 1, (p) => !inRoom(run.dun, 1, p.x, p.z, 0)); for (const k of [1, 2, 3]) shutLink(world, run, k); run.open &= ~(openRing); for (const e of [...run.props]) if (['furnace', 'brazier', 'bellows', 'lever'].includes(e.type)) drop(world, run, e);
      readyBoss(run); route(world, run);
    },
  },

  fortress: {
    gate: (d, k) => '',
    begin(world, run) {
      const d = run.dun; run.walls = {}; for (const q of d.posts) prop(world, run, 'boulder', d.x + q[0], d.z + q[1], { rad: q[2], keep: 1, stay: 1 });
      for (const [k] of d.stages[1].walls) { const g = gatePos(d, k), w = d.links[k][2] || DUNGEON.hall, n = w > 5.5 ? 2 : 1; run.walls[k] = Array.from({ length: n }, (_, j) => { const o = n === 1 ? 0 : (j ? 1 : -1) * (w / 2 + 0.2); return prop(world, run, 'icewall', g.x + Math.cos(g.r) * o, g.z - Math.sin(g.r) * o, { r: g.r, wide: w / n + 0.6, keep: 1 }); }); }
    },
    clear(world, run, i, txt) {
      run.step = 3; const car = run.dun && [...run.props].find((e) => e.type === 'hwacha'); readyBoss(run); if (car) { car.usable = false; setProp(world, car, 1, false); }
      route(world, run, txt); goal(world, run, { txt: '산성 안뜰로 나아가세요', sub: '안뜰 양옆에 버려진 화차 둘이 보입니다' }); later(world, run, 12000, () => car && !car.gone && drop(world, run, car));
    },
    boss(world, run) { for (const k in run.walls) { run.open |= 1 << k; for (const e of run.walls[k]) setProp(world, e, 5); } readyBoss(run); },
  },

  night: {
    gate: (d, k) => (k === d.maze.door ? 'gate' : ''),
    begin(world, run) {
      const d = run.dun, M = d.maze, inner = d.links.map((l, k) => k).filter((k) => k && k !== M.door), seen = new Set([M.first]), stack = [M.first], cut = new Set(inner);
      while (stack.length) { const a = stack.at(-1), next = shuffle(inner.filter((k) => d.links[k].includes(a) && !seen.has(other(d, k, a)))); if (!next.length) { stack.pop(); continue; } cut.delete(next[0]); const b = other(d, next[0], a); seen.add(b); stack.push(b); }
      for (const k of shuffle([...cut]).slice(0, M.extra)) cut.delete(k);
      for (const k of inner) if (!cut.has(k)) run.open |= 1 << k;
      for (const k of cut) for (const back of [false, true]) { const g = gatePos(d, k, back); prop(world, run, 'veil', g.x, g.z, { r: g.r }); }
      // 별등은 들머리에서 먼 방에 놓일 때가 많다
      const far = new Map([[M.first, 0]]), q = [M.first]; for (const a of q) for (const k of inner) if (!cut.has(k) && d.links[k].includes(a)) { const b = other(d, k, a); if (!far.has(b)) { far.set(b, far.get(a) + 1); q.push(b); } }
      const rooms = [1, 3, 4, 5, 6, 7, 8, 9].map((i) => [i, far.get(i) + Math.random() * 3]).sort((a, b) => b[1] - a[1]).map((x) => x[0]), T = shuffle(d.tasks.slice()), S = shuffle(d.side.slice()), A = shuffle(d.ambush.slice());
      run.lamps = {}; run.far = far; run.stalk = { m: null, at: Infinity };
      rooms.forEach((i, n) => {
        if (n < M.lamps) { run.defs[i] = { ...T[n], lamp: 1 }; const [x, z] = at(run, i, Math.PI / 4, 10.6); run.lamps[i] = prop(world, run, 'starlamp', x, z, { keep: 1 }); return; }
        const k = S[n - M.lamps], [x, z] = roomPos(d, i);
        if (k === 'ambush') run.defs[i] = { kind: 'fight', waves: [A.pop()], opt: 1 };
        else if (k === 'spring') { const e = prop(world, run, 'starspring', x, z, { hold: 1.2, keep: 1, use: () => { setProp(world, e, 1, false); for (const { p } of alive(run)) if (inRoom(d, i, p.x, p.z, -1)) { p.hp = Math.min(p.stats.mhp, p.hp + p.stats.mhp * 0.6); p.mp = p.stats.mmp; world.sendVitals(p); world.sendHp(p); } line(world, run, '별이 고인 샘이 상처를 씻어 줍니다.'); } }); }
        else { const e = prop(world, run, 'treasure', x, z, { r: Math.random() * PI2, hold: 1.3, keep: 1, use: () => { setProp(world, e, 1, false); if (Math.random() < 0.35) { line(world, run, '궤 속에서 어둠이 튀어나옵니다!'); return callAt(world, run, x, z, 'murk', 2); } for (const m of run.mem) if (m.p) pay(world, m, { xp: 0, gold: Math.round((60 + run.lv * 22) * rnd(0.8, 1.3)), items: [{ id: 'essence', n: Math.round(run.lv * 0.35) }] }); } }); }
      });
    },
    show(world, run) { const n = Object.values(run.lamps).filter((e) => e.s).length; goal(world, run, n < 3 ? { txt: '어둠 속에서 별등 셋을 찾아 밝히세요', n, of: 3, sub: '따라오는 그림자는 쓰러지지 않습니다. 별등이 켜진 방으로 달아나세요' } : { txt: '열린 문으로 달려가세요', sub: '어둑시니의 자리로 가는 문이 북쪽에 열렸습니다' }); },
    clear(world, run, i, txt, st) {
      if (!st.def.lamp) { for (const m of run.mem) if (m.p) pay(world, m, { xp: 0, gold: 0, items: [{ id: 'essence', n: 6 }] }); this.show(world, run); return; }
      run.step++; setProp(world, run.lamps[i], 1); const n = Object.values(run.lamps).filter((e) => e.s).length; say(world, run, { s: 'lit', x: r2(run.lamps[i].x), z: r2(run.lamps[i].z), n });
      later(world, run, 900, () => { if (n < 3) { route(world, run, txt); return this.show(world, run); } this.door(world, run); route(world, run, '별등 셋이 어둠에 길을 냈습니다'); this.show(world, run); if (run.stalk.m) line(world, run, '그림자가 성이 나서 내달립니다! 문으로 뛰세요!'); });
    },
    door(world, run) { openLink(world, run, run.dun.maze.door); readyBoss(run); run.back = enterPos(run.dun, run.dun.boss.room); },
    boss(world, run) { this.door(world, run); this.lose(world, run); run.stalk.at = Infinity; },
    // 따라오는 그림자: 때려도 닿지 않는다. 별등이 켜진 방과 일이 벌어진 방에는 들어오지 못한다
    lose(world, run) { const m = run.stalk.m; if (m) { run.stalk.m = null; m.dead = true; removeMonster(world, m); } },
    safe: (run, i) => run.lamps[i]?.s === 1 || (run.st && run.room === i) || i === 0 || i === run.dun.boss.room,
    tick(world, run, now) {
      const S = run.stalk, d = run.dun, who = alive(run).map((x) => x.p);
      if (run.st?.def.kind === 'boss' || run.night) { this.lose(world, run); return; }
      if (S.at === Infinity) { if (who.some((p) => inRoom(d, d.maze.first, p.x, p.z, 0)) && !S.on) { S.on = 1; S.at = now + (run.hard ? 14000 : 22000); this.show(world, run); } return; }
      const prey = who.filter((p) => { const w = whereIn(run, p.x, p.z); return !(w.r !== undefined && this.safe(run, w.r)); });
      if (!S.m) {
        if (now < S.at || !prey.length) return;
        // 사람들에게서 먼 방에서 스며 나온다
        const spots = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((i) => !this.safe(run, i)).map((i) => { const [x, z] = roomPos(d, i); return [Math.min(...who.map((p) => Math.hypot(p.x - x, p.z - z))), x, z]; }).sort((a, b) => b[0] - a[0]); if (!spots.length || spots[0][0] < 16) return;
        const [, x, z] = spots[Math.floor(Math.random() * Math.min(2, spots.length))], m = createMonster(world, { ...tuned(world, run, 'stalker'), aggro: 0, leash: 999 }, x, z, { run }); m.awake = true; m.state = 'chase'; m.diving = true; m.stalker = 1; S.m = m;
        m.brain = (_, t, dt) => {
          const list = run.prey || [], p = list.length ? list.reduce((a, b) => (Math.hypot(a.x - m.x, a.z - m.z) <= Math.hypot(b.x - m.x, b.z - m.z) ? a : b)) : null; if (!p) { setMv(world, m, 0); return true; }
          const [tx, tz] = dunSteer(run, m.x, m.z, p.x, p.z), v = m.def.speed * (run.step >= 3 ? 1.3 : 1) * (run.hard ? 1.1 : 1), k = Math.min(1, (v * dt) / Math.max(0.01, Math.hypot(tx - m.x, tz - m.z))), w = roomAt(d, m.x + (tx - m.x) * k, m.z + (tz - m.z) * k, -0.5);
          if (w >= 0 && this.safe(run, w)) setMv(world, m, 0); else stepToward(world, m, tx, tz, v, dt);
          if (Math.hypot(p.x - m.x, p.z - m.z) < 2.1) { say(world, run, { s: 'grab', id: p.id, x: r2(p.x), z: r2(p.z) }); trap(world, p, run.hard ? 0.42 : 0.34); darken(world, p, 4); this.lose(world, run); S.at = t + (run.step >= 3 ? 6000 : 13000); }
          return true;
        };
        say(world, run, { s: 'stalk', id: m.id, x: r2(x), z: r2(z) }); line(world, run, '어둠이 발을 얻어 따라오기 시작합니다……');
      }
      run.prey = prey;
      if (S.m && !prey.length) { S.lost ||= now + 5000; if (now >= S.lost) { this.lose(world, run); S.at = now + 9000; S.lost = 0; } } else S.lost = 0;
    },
  },
};
const openRing = (1 << 4) | (1 << 5);
const other = (d, k, a) => (d.links[k][0] === a ? d.links[k][1] : d.links[k][0]);
void isOpen; void gate; void MONSTERS;
