// 셋째 폭 「등불이 비춘 곳」: 남빛 종이에 금빛 먹. 빛이 닿은 것만 있다. 다리는 비춰야 생기고, 담은 가리면 사라진다.
// 반딧불을 따라 강을 건너고, 볼수록 커지는 어둑시니에게서 눈을 떼면 할아버지가 있는 문 앞에 이른다. 나아가는 쪽은 -z
import { Body, Stage, cyl, box, dist, clampv, smooth, turn } from './body.js';

export const ISLES = [[0, -4, 6.6], [0, -36, 7], [0, -47.5, 5.6], [0, -62.6, 1.7], [0, -75, 6], [2.6, -96.4, 2.3], [0, -117.5, 6], [9.6, -21, 2]].map(([x, z, r]) => ({ x, z, r }));
export const HALL = { x0: -4.6, x1: 4.6, z0: -120, z1: -156 };              // 어둑시니가 막아선 긴 마루
const line = (pts, gap) => { const out = []; let left = 0; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = left; d < L; d += gap) { out.push([a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L, Math.atan2(b[0] - a[0], b[1] - a[1])]); left = d + gap - L; } } return out; };
export const BRIDGE1 = line([[0, -10.8], [-5, -16], [3.4, -23], [0, -29.6]], 1.15);
export const FORK = line([[3.4, -23], [7.6, -21.6]], 1.15).slice(1);          // 숨은 낙관이 있는 샛길
export const BRIDGE2 = line([[0, -53], [0, -59.6]], 1.15), BRIDGE3 = line([[0, -64.4], [0, -69.4]], 1.15);
export const WALL1 = { x: 0, z: -41.6 }, WALL2 = { x: 0, z: -60.7 }, STONE = { x: 1.9, z: -51.4 };      // 석등(불꽃 부적)
export const FLY = [[[0, -81.6], [-4.6, -86.4], [-1.6, -91.6], [2.4, -94.6]], [[2.4, -98.2], [-3.4, -101.6], [-3.8, -106.4], [0, -111.4]]];
export const HIGH = { x: -9.4, z: -104.6, r: 1.5, y: 2.6 };                     // 범이나 두루미만 닿는 바위
export const SHADE = { x: 0, z: -141 }, DOOR = { x: 0, z: -152.5 };
const LAMP = 5.4, STONE_R = 7.6, FLY_R = 3.5;

export class GoldNight extends Stage {
  constructor(seed) {
    super(seed);
    this.me = new Body(0, 0, -0.4); this.safe = [0, 0, -0.4];
    this.lamp = { has: false, cover: false, out: false, x: 0, z: -5, k: 0 }; this.stone = false; this.lights = [];
    const S = this.solids, need = (o) => { S.push(o); return o; };
    for (const [L, w] of [[BRIDGE1, 0.95], [FORK, 0.8], [BRIDGE2, 0.95], [BRIDGE3, 0.95]]) for (const [x, z, a] of L) need(box(x, z, w, 0.62, 0, a, { y0: -0.25, plat: 1, lit: 1, plank: 1, on: false }));
    this.fly = FLY.map((p, i) => ({ path: p, len: p.slice(1).reduce((s, q, j) => s + Math.hypot(q[0] - p[j][0], q[1] - p[j][1]), 0), d: i ? 6 : 0, dir: 1, wait: i ? 0 : 1.5, x: p[0][0], z: p[0][1], i }));
    for (const f of FLY) for (const [x, z] of line(f, 1.3)) need(cyl(x, z, 1.25, 0, { y0: -0.3, plat: 1, lit: 1, tile: 1, on: false }));
    this.wall1 = need(box(WALL1.x, WALL1.z, 6.4, 0.32, 3.4, 0, { lit: 1, wall: 1, on: false })); this.wall2 = need(box(WALL2.x, WALL2.z, 2.6, 0.26, 3.4, 0, { lit: 1, wall: 2, on: false }));
    need(cyl(STONE.x, STONE.z, 0.5, 1.7, { stone: 1 }));
    need(cyl(HIGH.x, HIGH.z, HIGH.r, HIGH.y, { y0: HIGH.y - 1, high: 1 }));
    this.seal(ISLES[7].x, 0.9, ISLES[7].z); this.seal(-3.9, 0.9, -45.6, { lit: 1 }); this.seal(HIGH.x, HIGH.y + 0.9, HIGH.z);
    this.shade = { x: SHADE.x, z: SHADE.z, s: 1.7, st: 'stand', r: 0, seen: false, gone: 0 }; this.yaw = Math.PI; this._light(0);
  }
  ground(x, z) {
    for (const i of ISLES) if ((x - i.x) ** 2 + (z - i.z) ** 2 < i.r * i.r) return 0;
    if (x > HALL.x0 && x < HALL.x1 && z < HALL.z0 && z > HALL.z1) return 0;
    return -40;
  }
  bright(x, z, pad = 0) { return this.lights.some((l) => (l.x - x) ** 2 + (l.z - z) ** 2 < (l.r + pad) ** 2); }
  hurt(why) { if (this.down > 0) return; this.hurts++; this.down = 1.2; this.me.vx = this.me.vz = 0; this.say('hurt', { why, x: this.me.x, y: this.me.y, z: this.me.z }); }

  // inp: { ix, iz, jump, hold, act, tal, yaw: 바라보는 쪽 }
  step(dt, inp) {
    const b = this.me; this.t += dt; if (this.over) return;
    if (inp.yaw !== undefined) this.yaw = inp.yaw;
    if (this.down > 0) {
      this.down -= dt; this._light(dt);
      if (this.down <= 0) { b.put(this.safe[0], 0, this.safe[1] ?? 0, Math.PI); b.z = this.safe[2]; this.lamp.cover = false; if (this.mark >= 5 && !this.shade.gone) Object.assign(this.shade, { x: SHADE.x, z: SHADE.z, s: 1.7, st: 'stand' }); this.say('back'); }
      return;
    }
    const ev = b.step(dt, this, inp.ix, inp.iz, inp.jump, inp.hold);
    if (ev) this.say(ev, { x: b.x, y: b.y, z: b.z });
    if (b.z < HALL.z0 && !b.air) { b.x = clampv(b.x, HALL.x0 + 0.4, HALL.x1 - 0.4); b.z = Math.max(b.z, HALL.z1 + 0.6); }
    if (b.y < -8) return this.hurt('fall');
    if (inp.act) this.act();
    if (inp.tal) this.draw(inp.tal);
    const L = this.lamp;
    if (!L.has && Math.hypot(b.x - L.x, b.z - L.z) < 1.3) { L.has = true; this.say('lamp', { x: L.x, z: L.z }); }
    // 강바람이 등불을 끈다. 건너편 화로에서 다시 붙는다
    if (L.has && !L.out && b.z < -80.4 && b.z > -110) { L.out = true; this.say('gust'); }
    if (L.out && (b.z < -113 || b.z > -79) && !b.air) { L.out = false; this.say('relight', { x: b.x, z: b.z }); }
    this._flies(dt); this._light(dt); this._shade(dt);
    this.pickSeals();
    if (!b.air) {
      const at = (n, z, sz) => { if (b.z < z && this.mark < n) { this.safe = [0, 0, sz]; this.pass(n); } };
      at(1, -30, -32); at(2, -42.4, -45); at(3, -61.2, -62.6); at(4, -70, -73); at(5, -112.4, -116);
    }
    if (this.shade.gone && dist(b, DOOR) < 2.4) { this.over = true; this.pass(6); this.say('end'); }
  }

  _light(dt) {
    const L = this.lamp, b = this.me, out = [];
    const want = L.has && !L.cover && !L.out ? 1 : 0; L.k += (want - L.k) * (1 - Math.exp(-dt * 9)); if (Math.abs(want - L.k) < 0.02) L.k = want;
    if (!L.has) out.push({ x: L.x, z: L.z, r: 2.6, kind: 'wait' });
    else if (L.k > 0.05) out.push({ x: b.x, z: b.z, r: LAMP * L.k, kind: 'lamp' });
    if (this.stone) out.push({ x: STONE.x, z: STONE.z, r: STONE_R, kind: 'stone' });
    for (const f of this.fly) if (this.mark >= 3) out.push({ x: f.x, z: f.z, r: FLY_R, kind: 'fly' });
    this.lights = out;
    for (const o of this.solids) if (o.lit) {
      const on = this.bright(o.x, o.z, (o.on ? 0.35 : 0) + (o.wall ? (o.wall === 1 ? 0 : -1) : 0));
      if (on && !o.on && o.wall && Math.abs(b.z - o.z) < o.hd + b.rad && Math.abs(b.x - o.x) < o.hw) continue;      // 담 속에 서 있으면 비켜설 때까지 생기지 않는다
      if (on !== o.on) { o.on = on; if (o.wall) this.say('wall', { n: o.wall, on }); }
    }
    this.seals[1].on = this.bright(this.seals[1].x, this.seals[1].z);
  }
  _flies(dt) {
    for (const f of this.fly) {
      if (f.wait > 0) { f.wait -= dt; continue; }
      f.d += f.dir * 2.9 * dt;
      if (f.d >= f.len) { f.d = f.len; f.dir = -1; f.wait = 2.6; } else if (f.d <= 0) { f.d = 0; f.dir = 1; f.wait = 2.6; }
      let d = f.d; for (let i = 1; i < f.path.length; i++) { const [a, c] = [f.path[i - 1], f.path[i]], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (d <= L || i === f.path.length - 1) { const k = Math.min(1, d / L); f.x = a[0] + (c[0] - a[0]) * k; f.z = a[1] + (c[1] - a[1]) * k; break; } d -= L; }
    }
  }
  // 어둑시니: 바라보면 자라고, 눈을 떼면 줄어든다
  _shade(dt) {
    const s = this.shade, b = this.me; if (this.mark < 5) return;
    if (s.gone) { s.gone += dt; return; }
    const to = Math.atan2(s.x - b.x, s.z - b.z), a = Math.abs(Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw))), d = dist(s, b);
    s.seen = a < 0.95 && b.z < HALL.z0 + 3; s.r = turn(s.r, to + Math.PI, 1 - Math.exp(-dt * 5));
    const was = s.s;
    s.s = clampv(s.s + (s.seen ? 0.42 * Math.max(0.35, 1 - d / 34) : -0.34) * dt, 0.22, 5);
    if (was < 2.4 && s.s >= 2.4) this.say('grow');
    if (s.s > 3 && s.st !== 'come') { s.st = 'come'; this.say('roar', { x: s.x, z: s.z }); }
    if (s.st === 'come') { if (s.s < 2.2) s.st = 'stand'; else if (d > 0.1) { s.x += (b.x - s.x) / d * 3.6 * dt; s.z += (b.z - s.z) / d * 3.6 * dt; } }
    else if (Math.hypot(s.x - SHADE.x, s.z - SHADE.z) > 0.2) { const L = Math.hypot(SHADE.x - s.x, SHADE.z - s.z); s.x += (SHADE.x - s.x) / L * 2.4 * dt; s.z += (SHADE.z - s.z) / L * 2.4 * dt; }
    if (s.s <= 0.62 && d < 1.7) { s.gone = 0.01; this.say('shoo', { x: s.x, z: s.z }); return; }
    const R = 0.45 + s.s * 0.62;
    if (d < R + b.rad && s.s > 0.62) { if (s.s > 2) this.hurt('shade'); else { const k = R + b.rad; b.x = s.x + (b.x - s.x) * k / (d || 1); b.z = s.z + (b.z - s.z) * k / (d || 1); } }
    // 옆으로 돌아 지나가지 못한다
    if (b.z < s.z + 0.4) { b.z = s.z + 0.4; b.vz = 0; }
  }

  can() { return this.lamp.has && !this.lamp.out ? (this.lamp.cover ? 'open' : 'cover') : ''; }
  act() { if (!this.can()) return; this.lamp.cover = !this.lamp.cover; this.say(this.lamp.cover ? 'cover' : 'open'); }
  draw(id) {
    if (id === 'fire' && !this.stone && dist(this.me, STONE) < 6.5) { this.stone = true; this.say('stone', { x: STONE.x, z: STONE.z }); return true; }
    this.say('idle', { k: id }); return false;
  }
  spot() { return !this.stone && dist(this.me, STONE) < 5.5 ? 'fire' : ''; }
  goal() {
    const b = this.me, L = this.lamp;
    if (!L.has) return { x: L.x, z: L.z, text: '등불을 집으세요' };
    if (this.mark < 1) return { x: 0, z: -31, text: '비춘 곳에만 다리가 생깁니다. 길을 더듬어 건너세요' };
    if (this.mark < 2) return { x: 0, z: -44, text: L.cover ? '담이 사라졌습니다. 그대로 지나가세요' : '비추면 담이 생깁니다. 등불을 가려 보세요' };
    if (this.mark < 3) return this.stone ? { x: 0, z: -62.6, text: L.cover ? '석등이 비추는 다리 끝에서 바위로 뛰어오르세요' : '등불을 가리면 다리 끝의 담이 사라집니다' } : { x: STONE.x, z: STONE.z, text: '석등 앞에서 붓으로 불꽃 무늬를 그리세요' };
    if (this.mark < 4) return { x: 0, z: -71, text: '등불을 다시 켜고 건너세요' };
    if (this.mark < 5) return { x: b.z < -95 ? 0 : 2.6, z: b.z < -95 ? -113 : -96.4, text: L.out ? '바람에 등불이 꺼졌습니다. 반딧불을 따라 건너세요' : '강가로 가세요' };
    if (!this.shade.gone) return { x: SHADE.x, z: SHADE.z, text: this.shade.s <= 0.62 ? '작아졌습니다! 그대로 다가가 쫓으세요' : this.shade.seen ? '바라볼수록 커집니다. 화면을 돌려 눈을 떼세요' : '어둑시니가 작아지고 있습니다. 보지 말고 기다리세요' };
    return { x: DOOR.x, z: DOOR.z, text: '문 안에 누가 앉아 있습니다' };
  }
}
