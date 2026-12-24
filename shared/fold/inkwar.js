// 둘째 폭 「멈춘 싸움」: 먹으로 그린 산수. 내가 움직일 때만 때가 흐른다. 날아오는 화살 사이를 걷고, 떨어지다 멎은 바위를 딛고,
// 먹 병사들을 하나씩 지운 뒤 먹 장수와 겨룬다. 누구든 한 번이면 지워진다(나도). 나아가는 쪽은 -z
import { Body, Stage, cyl, box, dist, clampv, smooth, turn } from './body.js';

export const COURT = { x: 0, z: -62, r: 13 }, GORGE = [-79, -107], FAR = 1.2, YARD = { x: 0, z: -124, r: 14 }, GATE = { x: 0, z: -144 };
export const HALF = 7;
const V = 1, P = 7;              // 바위가 떨어지는 빠르기와 위아래 사이
// 골짜기의 바위 줄: [x, z, 반지름, 높이 차례]. 옆 줄과의 높이 차는 늘 그대로라 계단처럼 함께 내려간다
export const COLS = [[0.6, -81.6, 1.5, 0], [-2.2, -85.2, 1.4, 1.1], [0.9, -88.6, 1.4, 2.2], [3.4, -92, 1.4, 3.25], [0.6, -95.4, 1.45, 4.35], [-2.4, -98.8, 1.4, 5.4], [0, -102.4, 1.5, 6.4], [7.4, -94.2, 1.2, 4.6]];
export const CLIFF = { x: -6.6, z: -36, r: 1.7, y: 4.3 };      // 두루미나 범만 오르는 바위
export const BOULDER = { x: 9.6, z: -66, r: 1.6, y: 1.2 }, TOWER = { x: 12.2, z: -67.6, r: 1.5, y: 2.3 };
const ARROW = 9.5, HIT = 0.5, REACH = 2.9;

export class InkWar extends Stage {
  constructor(seed) {
    super(seed);
    this.me = new Body(0, 0, 0); this.safe = [0, 0, 0]; this.flow = 0; this.burst = 0; this.wt = 0; this.cut = 0; this.bolt = 1; this.kills = 0;
    const S = this.solids;
    for (const [x, z, r] of [[-3.4, -13, 1], [3.2, -20, 1.1], [-2.6, -28.5, 1.15], [4.6, -34, 1]]) S.push(cyl(x, z, r, 1.7, { stone: 1 }));
    S.push(cyl(CLIFF.x, CLIFF.z, CLIFF.r, CLIFF.y, { stone: 1 }), cyl(BOULDER.x, BOULDER.z, BOULDER.r, BOULDER.y, { stone: 1 }), cyl(TOWER.x, TOWER.z, TOWER.r, TOWER.y, { stone: 1 }));
    // 마당의 문: 병사를 모두 지우면 먹이 번져 사라진다
    this.gateIn = box(0, COURT.z + 16, 7, 0.5, 6, 0, { on: false, gate: 1 }); this.gateOut = box(0, COURT.z - 13.4, 7, 0.5, 6, 0, { gate: 2 }); S.push(this.gateIn, this.gateOut);
    this.rocks = []; COLS.forEach(([x, z, r, h], c) => { for (let k = 0; k < 4; k++) { const o = cyl(x, z, r, 0, { plat: 1, rock: c, n: k, h }); this.rocks.push(o); S.push(o); } });
    this.pav = box(GATE.x, GATE.z - 3, 3.4, 2.6, FAR + 0.35, 0, {}); S.push(this.pav);
    this.seal(CLIFF.x, CLIFF.y + 0.9, CLIFF.z);
    this.seal(TOWER.x, TOWER.y + 1, TOWER.z);
    this.seal(COLS[7][0], 0, COLS[7][1], { rock: 1 });
    this.foes = []; this.arrows = []; this.boss = null; this.wave = 0; this.fid = 1; this._setA(); this._rocks(0);
  }
  ground(x, z) {
    if (z < GORGE[0] && z > GORGE[1]) return -40;
    if (z <= GORGE[1]) return FAR;
    return 0;
  }
  // ---------------------------------------------------------------- 무대마다 놓이는 것
  _foe(kind, x, z, o = {}) { const f = { id: this.fid++, kind, x, z, y: z < GORGE[1] ? FAR : 0, r: 0, st: 'idle', t: o.t ?? 0.6, sp: 0, on: true, sw: 0, ...o }; this.foes.push(f); return f; }
  _setA() {      // 대숲 길: 활잡이 넷. 처음부터 화살 몇 대가 공중에 멎어 있다
    this.foes = []; this.arrows = [];
    this._foe('bow', 1.4, -17, { t: 1.2 }); this._foe('bow', -1.8, -25, { t: 0.7 }); this._foe('bow', 2.6, -32, { t: 1.6 }); this._foe('bow', -1, -40, { t: 0.4 });
    for (const [x, z] of [[0, -5.2], [-1.5, -7.4], [1.3, -8.6]]) this._arrow(x, 1.05, z, 0, 1);
  }
  _setB() {
    this.foes = []; this.arrows = []; this.wave = 1; this.gateIn.on = true; this.gateOut.on = true;
    for (const [x, z] of [[-4.5, -61], [4.5, -61], [0, -66]]) this._foe('sword', x, z, { t: 0.4 + this.rnd() * 0.5 });
    this._foe('bow', -8, -70, { t: 1.2 }); this._foe('bow', 8, -71, { t: 1.8 });
    this.say('gate', { n: 1 });
  }
  _waveB() {
    this.wave = 2; this.say('wave');
    for (const [x, z] of [[-8, -57], [8, -57], [-6, -70], [6, -70]]) this._foe('sword', x, z, { t: 0.5 + this.rnd() * 0.6 });
    this._foe('spear', 0, -72, { t: 0.7 });
  }
  _setD() {
    this.foes = []; this.arrows = []; this.boss = this._foe('boss', 0, YARD.z - 6, { hp: 3, t: 1, no: 0, real: true }); this.say('boss');
  }
  _arrow(x, y, z, dx, dz) { const L = Math.hypot(dx, dz) || 1; this.arrows.push({ id: this.fid++, x, y, z, vx: dx / L * ARROW, vz: dz / L * ARROW, t: 0 }); }

  hurt(why) {
    if (this.down > 0) return;
    this.hurts++; this.down = 1.2; this.me.vx = this.me.vz = 0; this.say('hurt', { why, x: this.me.x, y: this.me.y, z: this.me.z });
  }
  _back() {
    this.me.put(this.safe[0], this.safe[1], this.safe[2], Math.PI); this.bolt = 1; this.burst = 0;
    if (this.mark === 0) this._setA(); else if (this.mark === 1) this._setB(); else if (this.mark >= 3 && !(this.boss && !this.boss.on)) this._setD();
    this.say('back');
  }

  // inp: { ix, iz, jump, hold, act: 베기, tal }
  step(dt, inp) {
    const b = this.me; this.t += dt; if (this.over) return;
    if (this.down > 0) { this.down -= dt; if (this.down <= 0) this._back(); return; }
    const ev = b.step(dt, this, inp.ix, inp.iz, inp.jump, inp.hold);
    if (ev) this.say(ev, { x: b.x, y: b.y, z: b.z });
    // 가장자리
    const inB = b.z < COURT.z + 12.8 && b.z > COURT.z - 12.8, inD = b.z < YARD.z + 15 && b.z > YARD.z - 13;
    if (b.z > GORGE[0] || b.z < GORGE[1]) { const w = inB ? Math.max(6.4, Math.sqrt(Math.max(0, 13 * 13 - (b.z - COURT.z) ** 2))) + 1 : inD ? Math.max(6.4, Math.sqrt(Math.max(0, 14 * 14 - (b.z - YARD.z) ** 2))) : HALF - 0.6; b.x = clampv(b.x, -w, w); }
    b.z = clampv(b.z, GATE.z - 3, 1.2);
    if (b.y < -11) return this.hurt('fall');
    this.cut -= dt;
    if (inp.act) this.act();
    if (inp.tal) this.draw(inp.tal);
    // 때: 움직인 만큼만 흐른다
    this.burst = Math.max(0, this.burst - dt);
    const go = b.air ? 1 : this.burst > 0 ? 0.85 : smooth(0.25, b.gait.v * 0.9, b.sp);
    this.flow += (Math.max(0.012, go) - this.flow) * (1 - Math.exp(-dt * (go > this.flow ? 18 : 12)));
    const w = Math.min(dt, 0.1) * this.flow; this.wt += w;
    this._rocks(w); this._foes(w); this._arrows(w);
    this.pickSeals();
    if (this.mark === 0 && b.z < -47.6) { this.safe = [0, 0, -48]; this.pass(1); this._setB(); }
    else if (this.mark === 1 && this.foes.every((f) => !f.on)) {
      if (this.wave === 1) this._waveB(); else { this.gateIn.on = this.gateOut.on = false; this.safe = [0, 0, -76.6]; this.pass(2); this.say('gate', { n: 2 }); }
    } else if (this.mark === 2 && b.z < GORGE[1] - 1 && !b.air) { this.safe = [0, FAR, GORGE[1] - 1.6]; this.pass(3); this._setD(); }
    else if (this.mark === 3 && this.boss && !this.boss.on && dist(b, { x: GATE.x, z: GATE.z }) < 2.6) { this.over = true; this.pass(4); this.say('end'); }
  }

  _rocks(w) {
    for (const o of this.rocks) {
      const y = (((o.h + o.n * P - this.wt * V) % (P * 4)) + P * 4) % (P * 4) - 12, was = o.y1;
      o.y1 = y; o.y0 = y - 1.2; o.on = y > -11 && y < 15; o.jumped = Math.abs(y - was) > 3;
    }
    const s = this.seals[2]; if (!s.got) { const o = this.rocks.filter((r) => r.rock === 7 && r.on).sort((a, b) => Math.abs(a.y1 - this.me.y) - Math.abs(b.y1 - this.me.y))[0]; if (o) s.y = o.y1 + 0.9; }
  }

  // ---------------------------------------------------------------- 화살
  _arrows(w) {
    const b = this.me;
    for (const a of this.arrows) {
      const n = Math.max(1, Math.ceil(w * ARROW / 0.3));
      for (let i = 0; i < n && !a.off; i++) {
        a.x += a.vx * w / n; a.z += a.vz * w / n; a.t += w / n;
        if (Math.hypot(a.x - b.x, a.z - b.z) < HIT && a.y > b.y - 0.1 && a.y < b.y + b.tall) { a.off = true; this.hurt('arrow'); }
        else if (a.t > 7 || this.solids.some((o) => (o.stone || o.gate) && o.on !== false && a.y < o.y1 && Math.hypot(a.x - o.x, a.z - o.z) < (o.r || 0) + (o.gate && Math.abs(a.x - o.x) < o.hw && Math.abs(a.z - o.z) < 0.5 ? 9 : 0))) a.off = true;
      }
    }
    if (this.arrows.some((a) => a.off)) this.arrows = this.arrows.filter((a) => !a.off);
  }

  // ---------------------------------------------------------------- 먹 병사
  _foes(w) {
    const b = this.me; let near = this.foes.filter((f) => f.on && f.kind !== 'bow' && f.st === 'wind').length;
    for (const f of this.foes) {
      if (!f.on) { f.gone = (f.gone || 0) + w; continue; }
      const dx = b.x - f.x, dz = b.z - f.z, d = Math.hypot(dx, dz), to = Math.atan2(dx, dz);
      f.t -= w; f.sp = 0; if (f.safe > 0) f.safe -= w;
      if (f.st !== 'wind' && f.st !== 'swing' && f.st !== 'dash') f.r = turn(f.r, to, 1 - Math.exp(-w * 7));
      if (f.kind === 'boss') { this._boss(f, w, d, to); continue; }
      if (f.kind === 'bow') {
        if (f.st === 'idle') { if (f.t <= 0 && d < 21) { f.st = 'wind'; f.t = 0.75; } }
        else if (f.t <= 0) { f.st = 'idle'; f.t = 1.9 + this.rnd() * 0.7; f.shot = this.wt; const lead = clampv(d / ARROW, 0, 0.8) * 0.45; this._arrow(f.x + Math.sin(to) * 0.8, 1.05 + f.y, f.z + Math.cos(to) * 0.8, dx + b.vx * lead, dz + b.vz * lead); this.say('shot', { x: f.x, z: f.z }); }
        else f.r = turn(f.r, to, 1 - Math.exp(-w * 10));
        continue;
      }
      const long = f.kind === 'spear', reach = long ? 4.1 : 2.15;
      if (f.st === 'idle') {
        // 한꺼번에 둘까지만 덤비고 나머지는 둘레를 돈다
        if (d < reach - 0.25 && f.t <= 0 && near < 2) { near++; f.st = 'wind'; f.t = f.wait = long ? 0.75 : 0.6; f.aim = to; f.r = to; this.say('aim', { x: f.x, z: f.z, r: reach, a: to, w: long ? 0.24 : 0.95, dur: f.wait, id: f.id }); }
        else { const v = d > reach - 0.5 ? (d > 6 || near < 2 ? 3.7 : 1.2) : -1.2, side = near >= 2 ? 1.6 : 0.25; f.x += (Math.sin(to) * v + Math.cos(to) * side * (f.id % 2 ? 1 : -1)) * w; f.z += (Math.cos(to) * v - Math.sin(to) * side * (f.id % 2 ? 1 : -1)) * w; f.sp = Math.abs(v); this._apart(f); }
      } else if (f.st === 'wind') { if (f.t <= 0) { f.st = 'swing'; f.t = 0.3; f.sw = this.wt; this._hit(f, reach, long ? 0.24 : 0.95); this.say('swing', { x: f.x, z: f.z, id: f.id }); } }
      else if (f.t <= 0) { f.st = 'idle'; f.t = 0.8 + this.rnd() * 0.5; }
    }
  }
  _hit(f, reach, half) {
    const b = this.me, a = Math.atan2(b.x - f.x, b.z - f.z) - f.r, d = dist(f, b);
    const inside = half < 0.4 ? d < reach + 0.4 && Math.abs(Math.sin(a)) * d < 0.85 && Math.cos(a) > 0 : d < reach + 0.25 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < half;
    if (inside && b.y < f.y + 1.5) this.hurt(f.kind);
  }
  _apart(f) {
    const C = f.z > GORGE[0] ? COURT : YARD;
    for (const o of this.foes) if (o !== f && o.on) { const d = dist(o, f); if (d < 1.3 && d > 0.01) { f.x += (f.x - o.x) / d * 0.03; f.z += (f.z - o.z) / d * 0.03; } }
    const d = Math.hypot(f.x - C.x, f.z - C.z); if (d > C.r - 1 && f.z < COURT.z + 14) { f.x = C.x + (f.x - C.x) * (C.r - 1) / d; f.z = C.z + (f.z - C.z) * (C.r - 1) / d; }
    for (const s of this.solids) if (s.stone) { const e = Math.hypot(f.x - s.x, f.z - s.z), r = s.r + 0.5; if (e < r && e > 0.01) { f.x = s.x + (f.x - s.x) * r / e; f.z = s.z + (f.z - s.z) * r / e; } }
  }

  // ---------------------------------------------------------------- 먹 장수: 휘두르기, 내달려 찌르기, 화살 부르기. 마지막에는 둘로 갈라지고 붉은 도장이 찍힌 쪽이 진짜다
  _boss(f, w, d, to) {
    const go = (v) => { f.x += Math.sin(f.r) * v * w; f.z += Math.cos(f.r) * v * w; f.sp = v; this._apart(f); };
    if (f.st === 'idle') {
      if (d > 3.4) go(f.hp > 2 ? 2.7 : 3.3);
      if (f.t > 0) return;
      const k = f.no++ % 3;
      if (k === 1 || d > 7) { f.st = 'wind'; f.k = 'dash'; f.t = f.wait = 0.85; f.r = to; this.say('aim', { x: f.x, z: f.z, r: 9, a: to, w: 0.24, dur: f.wait, id: f.id }); }
      else if (k === 2 && f.real) { f.st = 'wind'; f.k = 'call'; f.t = f.wait = 0.7; }
      else if (d < 5) { f.st = 'wind'; f.k = 'sweep'; f.t = f.wait = 0.95; f.r = to; this.say('aim', { x: f.x, z: f.z, r: 4.3, a: to, w: 1.5, dur: f.wait, id: f.id }); }
      else f.t = 0.2;
    } else if (f.st === 'wind') {
      if (f.t > 0) return;
      f.sw = this.wt;
      if (f.k === 'sweep') { f.st = 'swing'; f.t = 0.95; this._hit(f, 4.3, 1.5); this.say('swing', { x: f.x, z: f.z, big: 1, id: f.id }); }
      else if (f.k === 'dash') { f.st = 'dash'; f.t = 0.6; this.say('swing', { x: f.x, z: f.z, id: f.id }); }
      else { f.st = 'swing'; f.t = 1.1; const n = f.hp > 1 ? 7 : 5, b = this.me; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2 + this.rnd() * 0.3; this._arrow(b.x + Math.sin(a) * 9.5, FAR + 1.05, b.z + Math.cos(a) * 9.5, -Math.sin(a) + (this.rnd() - 0.5) * 0.12, -Math.cos(a) + (this.rnd() - 0.5) * 0.12); } this.say('call', { x: f.x, z: f.z }); }
    } else if (f.st === 'dash') { go(15); if (d < 1.25 && this.me.y < FAR + 1.5) this.hurt('boss'); if (f.t <= 0) { f.st = 'swing'; f.t = 1; } }
    else if (f.t <= 0) { f.st = 'idle'; f.t = 0.5; }
  }

  can() { return 'cut'; }
  act() {      // 베기: 앞을 넓게 벤다. 날아오는 화살도 쳐 낸다
    if (this.cut > 0) return;
    const b = this.me; this.cut = 0.32; this.burst = Math.max(this.burst, 0.2);
    // 가까운 적 쪽으로 몸을 튼다
    let best = null, bd = 4.6; for (const f of this.foes) if (f.on && Math.abs(f.y - b.y) < 1.6) { const d = dist(f, b); if (d < bd) { bd = d; best = f; } }
    if (best) { b.r = Math.atan2(best.x - b.x, best.z - b.z); if (bd > 1.6) { b.vx += Math.sin(b.r) * 3.4; b.vz += Math.cos(b.r) * 3.4; } }
    this.say('cut', { x: b.x, y: b.y, z: b.z, r: b.r });
    for (const f of this.foes) if (f.on && Math.abs(f.y - b.y) < 1.8) this._try(f, REACH, 1.15);
    for (const a of this.arrows) { const g = Math.atan2(a.x - b.x, a.z - b.z) - b.r; if (dist(a, b) < 2.3 && Math.abs(Math.atan2(Math.sin(g), Math.cos(g))) < 1.2) { a.off = true; this.say('clink', { x: a.x, y: a.y, z: a.z }); } }
    this.arrows = this.arrows.filter((a) => !a.off);
  }
  _try(f, reach, half) { const b = this.me, a = Math.atan2(f.x - b.x, f.z - b.z) - b.r, d = dist(f, b); if (d < 0.9 || (d < reach && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < half)) this._cut(f); }
  _cut(f) {
    if (!f.on || f.safe > 0) return;
    if (f.kind === 'boss') {
      if (!f.real) { f.on = false; this.say('kill', { x: f.x, y: f.y, z: f.z, id: f.id, fake: 1 }); return; }
      if (!this.open(f)) { f.safe = 0.35; f.t = Math.min(f.t, 0.25); const a = Math.atan2(this.me.x - f.x, this.me.z - f.z); this.me.vx = Math.sin(a) * 9; this.me.vz = Math.cos(a) * 9; this.say('guard', { x: f.x, y: f.y, z: f.z }); return; }
      f.hp--; f.safe = 1.1; f.st = 'idle'; f.t = 0.9; const b = this.me, a = Math.atan2(f.x - b.x, f.z - b.z);
      this.say('bossHit', { hp: f.hp, x: f.x, y: f.y, z: f.z });
      if (f.hp > 0) {
        f.x += Math.sin(a) * 6; f.z += Math.cos(a) * 6; this._apart(f);
        if (f.hp === 1) { this._apart(f); const o = this._foe('boss', -f.x, YARD.z * 2 - f.z, { hp: 1, t: 1.3, no: 1, real: false }); this._apart(o); this.say('split', { x: o.x, z: o.z }); }
        return;
      }
      for (const o of this.foes) if (o !== f && o.on) { o.on = false; this.say('kill', { x: o.x, y: o.y, z: o.z, id: o.id, fake: 1 }); }
      this.arrows = [];
    }
    f.on = false; this.kills++; this.say('kill', { x: f.x, y: f.y, z: f.z, id: f.id, big: f.kind === 'boss' ? 1 : 0 });
  }
  // 장수의 틈: 휘두르고 난 뒤, 화살을 부르는 동안, 등 뒤
  open(f) { const a = Math.atan2(this.me.x - f.x, this.me.z - f.z) - f.r; return f.st === 'swing' || (f.st === 'wind' && f.k === 'call') || Math.cos(a) < -0.35 || f.struck; }
  // 벼락: 때가 멎은 사이에 그리면 둘레의 병사를 한꺼번에 지운다. 다시 살아날 때까지 한 번
  draw(id) {
    const b = this.me;
    if (id !== 'bolt' || !this.bolt) { this.say('idle', { k: id }); return false; }
    this.bolt = 0; const L = this.foes.filter((f) => f.on && dist(f, b) < 15 && Math.abs(f.y - b.y) < 4);
    this.say('bolt', { at: L.map((f) => [f.x, f.y, f.z]) }); this.arrows = [];
    for (const f of L) { if (f.kind === 'boss') { f.safe = 0; f.struck = true; } this._cut(f); f.struck = false; }
    return true;
  }
  spot() { return this.bolt && this.foes.filter((f) => f.on && dist(f, this.me) < 14 && Math.abs(f.y - this.me.y) < 3).length >= 2 ? 'bolt' : ''; }
  goal() {
    const left = this.foes.filter((f) => f.on).length;
    if (this.mark === 0) return { x: 0, z: -47, text: '멈추면 모두 멎습니다. 화살 사이로 걸어가세요' };
    if (this.mark === 1) return { x: 0, z: -62, text: `먹 병사 지우기 · ${left}명 남음` };
    if (this.mark === 2) return { x: 0, z: GORGE[1] - 1, text: '떨어지는 바위를 딛고 골짜기를 건너세요' };
    if (this.boss?.on) return { x: this.boss.x, z: this.boss.z, text: this.boss.hp === 1 ? '가슴에 붉은 도장이 찍힌 쪽이 진짜입니다' : `먹 장수가 휘두른 뒤의 틈을 베세요 ${3 - this.boss.hp}/3` };
    return { x: GATE.x, z: GATE.z, text: '정자 앞으로 가세요' };
  }
}
