// 첫째 폭 「수박 서리」: 풀벌레 그림 속에서 쥐만 해진다. 버섯을 밟고 튀어 오르고, 홀씨를 타고 웅덩이를 건너고, 암탉의 눈을 피해 숨고,
// 들쥐들이 훔쳐 간 붓을 되찾아 고양이 앞발 사이로 달아난다. 나아가는 쪽은 -z
import { Body, Stage, cyl, box, dist, clampv, smooth, turn } from './body.js';

export const mid = (z) => 3.6 * Math.sin(z * 0.042) * smooth(0, -14, z);      // 길 한가운데의 x
export const HALF = 13.5;                                                       // 길의 반너비. 바깥은 풀숲
export const POND = [-35, -53], YARD = [-60, -106], MELON = { x: mid(-124), z: -124, r: 6.4, in: 5.1, y: 0.9 }, END = -192;
const at = (dx, z) => [mid(z) + dx, z];
export const LEAVES = [at(-4.5, -58.5), at(4.6, -70), at(-5, -81.5), at(3.8, -93), at(-1, -104.5)].map(([x, z]) => ({ x, z, r: 3.3, y: 4.3 }));
export const SHROOMS = [[2.2, -11, 1.25, 1.05, 12.2], [-8.2, -8.6, 1.05, 1.0, 11.6], [-10.6, -12.2, 1.1, 4.4, 12.4]].map(([dx, z, r, y1, boing]) => { const [x] = at(dx, z); return { x, z, r, y1, boing }; });
export const PUFFS = [at(-3.4, -31), at(4.4, -32)].map(([x, z]) => ({ x, z }));      // 민들레
export const PADS = [at(5.5, -40), at(-3.5, -44), at(3, -48.5)].map(([x, z]) => ({ x, z }));
export const VINE = { x: mid(-60) + 10.4, z: -60 };                             // 시든 나팔꽃(물결 부적)
export const ROCK = { x: mid(-88) - 10.2, z: -88, r: 1.9, y: 3.75 };             // 범만 오르는 돌
export const GRAINS = [at(-1.5, -64), at(1.2, -86)].map(([x, z]) => ({ x, z }));
export const TWIGS = [-142, -153, -165, -176].map((z, i) => ({ x: mid(z) + (i % 2 ? 2 : -2), z, hw: 6.5, a: i % 2 ? 0.16 : -0.14 }));
export const HOPPER = { x: mid(-188), z: -188 };

export class Garden extends Stage {
  constructor(seed) {
    super(seed);
    this.me = new Body(mid(-1), 0, -1);
    this.safe = [this.me.x, 0, this.me.z];
    const S = this.solids;
    for (const m of SHROOMS) { S.push(cyl(m.x, m.z, m.r, m.y1, { boing: m.boing, shroom: 1 })); if (m.y1 > 2) S.at(-1).y0 = m.y1 - 0.7; }
    S.push(box(mid(-16.6), -16.6, 15.5, 1.25, 2.8, 0.06));                      // 길을 가로막은 가지
    for (const p of PADS) S.push(cyl(p.x, p.z, 1.75, -0.12, { y0: -0.8, plat: 1 }));
    for (const l of LEAVES) S.push(cyl(l.x + 1.4, l.z - 0.6, 0.24, 5));
    S.push(cyl(ROCK.x, ROCK.z, ROCK.r, ROCK.y));
    // 나팔꽃 잎: 물결 부적을 그리면 계단처럼 펴진다
    this.steps = [[0, 0, 1.1], [-0.9, -2, 2.2], [0.8, -3.6, 3.3], [-0.4, -5.4, 4.4]].map(([x, z, y], i) => { const o = cyl(VINE.x + x, VINE.z + z, 1.05, y, { y0: y - 0.3, plat: 1, on: false, step: i }); S.push(o); return o; });
    // 수박: 앞쪽을 파먹어 훤히 열려 있다. 뒷문은 붓을 되찾으면 열린다
    this.back = [];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, d = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      if (d < 0.72) continue;
      const o = cyl(MELON.x + Math.sin(a) * 6, MELON.z + Math.cos(a) * 6, 0.95, 8);
      S.push(o); if (Math.PI - d < 0.42) this.back.push(o);
    }
    for (const t of TWIGS) S.push(box(t.x, t.z, t.hw, 0.3, 0.85, t.a));
    this.seal(SHROOMS[2].x, 10.2, SHROOMS[2].z);
    this.seal(VINE.x - 0.4, 5.6, VINE.z - 5.4);
    this.seal(ROCK.x, ROCK.y + 0.9, ROCK.z);
    this.hen = { x: mid(-84) - 4, z: -86, r: 0, st: 'walk', t: 0, to: 0, see: 0, px: 0, pz: 0, sp: 0 };
    this.grain = GRAINS.map((g) => ({ ...g, up: true, y: 0 })); this.carry = false; this.thrown = null;
    this.mice = [0, 1, 2].map((i) => ({ x: MELON.x + Math.sin(2.2 + i * 1) * 3.2, z: MELON.z + Math.cos(2.2 + i * 1) * 3.2, r: 0, sp: 0, rest: 0, out: 0, ph: i * 2.1 }));
    this.holder = 1; this.tags = 0; this.brush = false; this.bloom = false;
    this.cat = null; this.slams = []; this.ride = null; this.puffT = PUFFS.map(() => 0);
  }
  ground(x, z) {
    if (z < POND[0] && z > POND[1]) { const k = smooth(POND[0], POND[0] - 2, z) * smooth(POND[1], POND[1] + 2, z); return 0.05 - 1.9 * k; }
    const d = Math.hypot(x - MELON.x, z - MELON.z);
    if (d < 8.4) { const a = Math.abs(Math.atan2(x - MELON.x, z - MELON.z)), open = a < 0.8 || Math.PI - a < 0.5; return d < MELON.in + 0.5 ? MELON.y : open ? MELON.y * smooth(8.4, 5.6, d) : 0; }
    return 0.12 * Math.sin(x * 0.7 + z * 0.3) * smooth(0, 3, Math.abs(x - mid(z)));
  }
  // 잎 그늘에 있나
  hid(b = this.me) { return LEAVES.some((l) => Math.hypot(b.x - l.x, b.z - l.z) < l.r - 0.3); }
  hurt(why) {
    if (this.down > 0) return;
    this.hurts++; this.down = 1.25; this.me.vx = this.me.vz = 0; this.say('hurt', { why, x: this.me.x, y: this.me.y, z: this.me.z });
  }

  // inp: { ix, iz, jump, hold, act, tal: 그린 무늬 }
  step(dt, inp) {
    const b = this.me; this.t += dt;
    if (this.over) return;
    if (this.ride) return this._ride(dt);
    if (this.down > 0) {
      this.down -= dt;
      if (this.down <= 0) { b.put(this.safe[0], this.safe[1], this.safe[2], Math.PI); this.slams.length = 0; if (this.hen.st !== 'eat') { this.hen.st = 'walk'; this.hen.see = 0; this.hen.t = 0; } this.say('back'); }
      this._world(dt); return;
    }
    const ev = b.step(dt, this, inp.ix, inp.iz, inp.jump, inp.hold);
    if (ev) this.say(ev, { x: b.x, y: b.y, z: b.z });
    // 풀숲이 양옆을 막는다. 뒤로는 그림의 끝까지만
    const c = mid(b.z); b.x = clampv(b.x, c - HALF, c + HALF); b.z = clampv(b.z, END - 2, 1.5);
    if (b.y < -0.75 && b.z < POND[0] && b.z > POND[1] && b.form !== 'su') this.hurt('water');
    if (inp.act) this.act();
    if (inp.tal) this.draw(inp.tal);
    this._world(dt);
    this.pickSeals();
    // 돌아올 자리와 지나온 곳
    if (!b.air) {
      if (b.z < -19 && b.z > -33) this._safe(1, mid(-21), -21);
      else if (b.z < POND[1] - 1 && b.z > -59.5) this._safe(2, LEAVES[0].x, LEAVES[0].z + 2);
      for (let i = 1; i < LEAVES.length; i++) if (dist(b, LEAVES[i]) < 2.6 && b.z < this.safe[2]) this._safe(2, LEAVES[i].x, LEAVES[i].z);
      if (b.z < -109 && b.z > -118 && !this.brush) this._safe(3, mid(-111), -111);
    }
    if (this.brush) for (const z of [-134, -147, -159, -171]) if (b.z < z && this.safe[2] > z + 1) this._safe(4, mid(z), z);
  }
  _safe(n, x, z) { if (z < this.safe[2] - 0.5) this.safe = [x, this.ground(x, z), z]; this.pass(n); }

  // 눈앞의 것에 할 수 있는 일: '' | 'puff' | 'throw' | 'hop'
  can() {
    const b = this.me;
    if (this.brush && dist(b, HOPPER) < 3.4) return 'hop';
    const i = PUFFS.findIndex((p) => dist(b, p) < 2.4);
    if (i >= 0 && !b.seed) return 'puff';
    return this.carry ? 'throw' : '';
  }
  act() {
    const b = this.me, k = this.can();
    if (k === 'hop') { this.ride = { t: 0, x: b.x, z: b.z }; this.slams.length = 0; this.say('ride'); }
    else if (k === 'puff') { const i = PUFFS.findIndex((p) => dist(b, p) < 2.4); this.puffT[i] = 6; b.vy = 12.6; b.air = true; b.on = null; b.coy = 0; b.seed = 9; this.say('puff', { x: PUFFS[i].x, z: PUFFS[i].z, i }); }
    else if (k === 'throw') {
      this.carry = false; const d = 12;
      this.thrown = { x0: b.x, z0: b.z, x: clampv(b.x + Math.sin(b.r) * d, mid(b.z) - 11, mid(b.z) + 11), z: b.z + Math.cos(b.r) * d, t: 0, eat: 0 };
      this.say('throw', { x: this.thrown.x, z: this.thrown.z });
    }
  }
  // 그린 무늬를 쓴다. 쓸 데가 있었으면 true
  draw(id) {
    if (id === 'wave' && !this.bloom && dist(this.me, VINE) < 8) { this.bloom = true; this.steps.forEach((s) => { s.on = true; }); this.say('bloom', { x: VINE.x, z: VINE.z }); return true; }
    this.say('idle', { k: id }); return false;
  }
  // 붓을 들 만한 자리: 필요한 무늬
  spot() { return !this.bloom && dist(this.me, VINE) < 7 ? 'wave' : ''; }

  _world(dt) {
    for (let i = 0; i < PUFFS.length; i++) this.puffT[i] = Math.max(0, this.puffT[i] - dt);
    this._hen(dt); this._mice(dt); this._cat(dt);
    for (const g of this.grain) if (g.up && !this.carry && dist(this.me, g) < 1.3) { g.up = false; this.carry = true; this.say('grain', { x: g.x, z: g.z }); }
    // 던진 낟알이 떨어져 있는 동안
    const T = this.thrown; if (T) { T.t += dt; if (T.t > 0.7 && !T.land) { T.land = true; this.say('drop', { x: T.x, z: T.z }); } if (T.t > 11 || T.eat > 4.5) { this.thrown = null; const g = this.grain.find((o) => !o.up); if (g) g.up = true; } }
  }

  // ---------------------------------------------------------------- 암탉: 어슬렁거리다 눈에 띄면 달려와 쫀다. 잎 밑은 보지 못한다
  _hen(dt) {
    const h = this.hen, b = this.me, near = b.z < YARD[0] + 4 && b.z > YARD[1] - 6, d = dist(h, b);
    h.t -= dt;
    const go = (x, z, v) => { const dx = x - h.x, dz = z - h.z, L = Math.hypot(dx, dz); h.sp = L > 0.4 ? v : 0; if (L > 0.4) { h.r = turn(h.r, Math.atan2(dx, dz), 1 - Math.exp(-dt * 3.4)); const f = Math.max(0, Math.cos(Math.atan2(dx, dz) - h.r)); h.x += Math.sin(h.r) * v * f * dt; h.z += Math.cos(h.r) * v * f * dt; } return L; };
    if (h.st === 'peck') {
      h.sp = 0;
      if (h.t <= 0) { h.st = 'rest'; h.t = 1.15; this.say('peck', { x: h.px, z: h.pz }); if (this.down <= 0 && Math.hypot(b.x - h.px, b.z - h.pz) < 2.05 && b.y < 3) this.hurt('hen'); }
      return;
    }
    if (h.st === 'rest') { h.sp = 0; if (h.t <= 0) h.st = h.see > 0.4 ? 'chase' : 'walk'; return; }
    const T = this.thrown;
    if (T?.land && h.st !== 'eat' && Math.hypot(T.x - h.x, T.z - h.z) < 46) { h.st = 'eat'; this.say('lure'); }
    if (h.st === 'eat') { if (!T) { h.st = 'walk'; h.see = 0; h.t = 0; return; } if (go(T.x - Math.sin(h.r) * 4.5, T.z - Math.cos(h.r) * 4.5, 8.5) < 1.6 || Math.hypot(T.x - h.x, T.z - h.z) < 5.4) { h.sp = 0; T.eat += dt; } return; }
    const ang = Math.abs(Math.atan2(Math.sin(Math.atan2(b.x - h.x, b.z - h.z) - h.r), Math.cos(Math.atan2(b.x - h.x, b.z - h.z) - h.r)));
    const sees = near && this.down <= 0 && !this.hid() && d < 25 && (ang < 1.25 || d < 8);
    h.see = clampv(h.see + (sees ? dt / 0.55 : -dt / 0.9), 0, 1);
    if (h.see >= 1 && h.st !== 'chase') { h.st = 'chase'; this.say('cluck', { x: h.x, z: h.z }); }
    if (h.st === 'chase') {
      if (h.see <= 0) { h.st = 'walk'; h.t = 0; return; }
      const L = go(b.x, b.z, 7.6);
      if (L < 7.2 && ang < 0.55) { h.st = 'peck'; h.t = 0.95; h.px = b.x + b.vx * 0.35; h.pz = b.z + b.vz * 0.35; this.say('aim', { x: h.px, z: h.pz, dur: 0.95, r: 2.05 }); }
      return;
    }
    // 어슬렁: 마당의 네 자리를 돌며 두리번거린다
    if (h.st === 'look') { h.sp = 0; h.r += Math.sin(this.t * 1.7) * dt * 0.9; if (h.t <= 0) { h.st = 'walk'; h.to = (h.to + 1) % 4; h.t = 9; } return; }
    const P = [[-5, -68], [6, -78], [-4, -90], [5, -100]][h.to];
    if (go(mid(P[1]) + P[0], P[1], 3.6) < 1 || h.t < -9) { h.st = 'look'; h.t = 1.8; }
  }

  // ---------------------------------------------------------------- 들쥐 셋: 붓을 든 놈을 세 번 잡으면 돌려준다
  _mice(dt) {
    const b = this.me, inside = dist(b, MELON) < 5.7;
    this.mice.forEach((m, i) => {
      if (this.brush) {      // 뒷문으로 먼저 달아난다
        m.out += dt; const z = MELON.z - 3 - m.out * 8.2 + i * 1.6, x = mid(z) + (i - 1) * 2.6; m.sp = 6; m.r = Math.PI; m.x += (x - m.x) * Math.min(1, dt * 6); m.z += (z - m.z) * Math.min(1, dt * 6); return;
      }
      m.rest -= dt;
      let vx = 0, vz = 0; const hold = i === this.holder, d = dist(b, m);
      if (hold && inside) {
        const a = Math.atan2(m.x - b.x, m.z - b.z), ca = Math.atan2(m.x - MELON.x, m.z - MELON.z), rr = dist(m, MELON);
        // 벽에 몰리면 옆으로 빠져나간다
        const side = Math.sin(a - ca) >= 0 ? 1 : -1, wall = smooth(2.8, 4.3, rr);
        vx = Math.sin(a) * (1 - wall * 0.75) + Math.sin(ca + side * 1.75) * wall; vz = Math.cos(a) * (1 - wall * 0.75) + Math.cos(ca + side * 1.75) * wall;
        const L = Math.hypot(vx, vz) || 1, v = m.rest > 0 ? 0.6 : d < 3.6 ? 5 : 2.4; vx *= v / L; vz *= v / L;
        if (m.rest < -2.2 && d < 4) m.rest = 0.75;      // 숨이 차 잠깐 멈칫한다
      } else { const a = this.t * (0.7 + i * 0.1) + m.ph, r = 2.4 + Math.sin(this.t * 0.6 + i) * 1.1; vx = (MELON.x + Math.sin(a) * r - m.x) * 2; vz = (MELON.z + Math.cos(a) * r - m.z) * 2; }
      m.x += vx * dt; m.z += vz * dt;
      const dx = m.x - MELON.x, dz = m.z - MELON.z, L = Math.hypot(dx, dz); if (L > 4.5) { m.x = MELON.x + dx * 4.5 / L; m.z = MELON.z + dz * 4.5 / L; }
      m.sp = Math.hypot(vx, vz); if (m.sp > 0.3) m.r = turn(m.r, Math.atan2(vx, vz), 1 - Math.exp(-dt * 12));
      if (hold && inside && this.down <= 0 && d < 1.2 && !(m.safe > this.t)) {
        this.tags++; this.say('tag', { n: this.tags, x: m.x, z: m.z });
        if (this.tags >= 3) return this._gotBrush();
        // 가장 먼 놈에게 던져 준다
        let best = 0, bd = -1; this.mice.forEach((o, j) => { if (j !== i && dist(o, b) > bd) { bd = dist(o, b); best = j; } });
        this.holder = best; this.mice[best].safe = this.t + 0.8; this.mice[best].rest = -0.5;
      }
    });
  }
  _gotBrush() {
    this.brush = true; for (const o of this.back) o.on = false;
    this.safe = [MELON.x, MELON.y, MELON.z]; this.pass(4);
    this.cat = { t: -2.6, n: 0, paw: 0 }; this.say('brush');
  }

  // ---------------------------------------------------------------- 고양이: 앞발이 그림자를 드리웠다가 내리꽂힌다
  _cat(dt) {
    const c = this.cat, b = this.me;
    for (const s of this.slams) { s.t += dt; if (!s.hit && s.t >= s.wait) { s.hit = true; this.say('slam', { x: s.x, z: s.z, side: s.side }); if (this.down <= 0 && Math.hypot(b.x - s.x, b.z - s.z) < s.r) this.hurt('cat'); } }
    this.slams = this.slams.filter((s) => s.t < s.wait + 0.75);
    if (!c || this.down > 0) return;
    if (c.t < 0) { c.t += dt; if (c.t >= 0) { c.t = 0.5; this.say('cat'); } return; }
    c.t -= dt; if (c.t > 0 || b.z > MELON.z - 4 || b.z < HOPPER.z + 5) return;
    c.n++;
    const put = (x, z, wait, side) => { this.slams.push({ x: clampv(x, mid(z) - 12, mid(z) + 12), z, t: 0, wait, r: 2.45, side, hit: false }); this.say('paw', { x, z, dur: wait, r: 2.45 }); };
    if (c.n % 3 === 0) { const z = b.z + b.vz * 1.05; put(b.x - 3.3, z, 1.1, -1); put(b.x + 3.3, z, 1.1, 1); c.t = 1.75; }      // 두 발: 가운데가 빈다
    else { put(b.x + b.vx * 0.85, b.z + b.vz * 0.85, 1, c.n % 2 ? 1 : -1); c.t = 1.35; }
  }

  // ---------------------------------------------------------------- 방아깨비를 타고 그림 밖으로
  _ride(dt) {
    const R = this.ride, b = this.me; R.t += dt;
    const n = Math.floor(R.t / 1.15), u = (R.t % 1.15) / 1.15, d = [9, 14, 22];
    if (n !== R.n) { R.n = n; if (n < 3) this.say('hop', { n }); }
    if (n >= 3) { this.over = true; this.pass(5); this.say('end'); return; }
    let z = HOPPER.z; for (let i = 0; i < n; i++) z -= d[i];
    z -= d[n] * u; b.x = HOPPER.x + (R.x - HOPPER.x) * Math.max(0, 1 - R.t * 3); b.z = z; b.y = 1.3 + Math.sin(Math.min(1, u) * Math.PI) * (3 + n * 2.5) + (n === 2 ? u * 6 : 0); b.r = Math.PI; b.air = true; b.sp = 0;
  }
  goal() {
    if (this.brush) return { x: HOPPER.x, z: HOPPER.z, text: this.cat?.t < 0 ? '붓을 되찾았다! …그런데 무슨 소리지?' : '고양이 앞발을 피해 방아깨비에게 달리세요' };
    if (this.mark >= 3 && this.me.z < -110) { const m = this.mice[this.holder]; return { x: m.x, z: m.z, text: `붓을 든 들쥐 잡기 ${this.tags}/3` }; }
    if (this.mark >= 2) return { x: MELON.x, z: MELON.z + 7, text: this.hen.st === 'chase' || this.hen.st === 'peck' ? '암탉이 봤다! 호박잎 밑으로 숨으세요' : '호박잎에서 호박잎으로, 암탉 눈을 피해 가세요' };
    if (this.mark >= 1) return { x: mid(-56), z: -56, text: this.me.seed > 0 ? '바람을 타고 웅덩이를 건너세요' : '민들레 홀씨를 잡고 웅덩이를 건너세요' };
    return { x: SHROOMS[0].x, z: SHROOMS[0].z, text: '버섯을 밟고 튀어 올라 가지를 넘으세요' };
  }
}
