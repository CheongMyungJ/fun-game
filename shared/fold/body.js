// 그림 속에서 움직이는 몸: 걷고, 뛰고, 부딪히고, 올라선다. 그림마다 다른 규칙은 garden·inkwar·goldnight 가 정한다.
//   화면과 떨어진 순수한 셈이라 시험에서 그대로 돌려 볼 수 있다(움직임은 그 사람의 화면에서만 셈하고, 서버는 지나간 차례와 시간만 본다)
//
// 막는 것(solid): { k:'c', x, z, r } 둥근 기둥 | { k:'b', x, z, hw, hd, a } 네모(a: 돌린 각도). y0~y1 높이. y1 위에는 올라설 수 있다
//   plat: 위에서만 디딜 수 있다   on: false 면 없는 것으로 친다   boing: 밟으면 튀어 오르는 빠르기   mx,mz: 이번 걸음에 움직인 거리(올라탄 몸을 함께 옮긴다)
export const G = 19, STEP = 0.42;
// 몸마다의 재주: v 빠르기, jump 뛰는 빠르기, glide 천천히 떨어지는 빠르기, flap 날갯짓, swim 물에 들어간다
export const GAIT = {
  '': { v: 5.2, jump: 7.4 }, beom: { v: 7.2, jump: 12, rad: 0.7 }, yeo: { v: 6.6, jump: 8.4, rad: 0.45 },
  du: { v: 6.4, jump: 8, glide: 1.5, flap: 5.4, rad: 0.45 }, su: { v: 5.6, jump: 6.8, swim: 1, rad: 0.45 },
};
const FAR = -1e9;

export class Body {
  constructor(x, y, z, r = Math.PI) {
    Object.assign(this, { x, y, z, r, vx: 0, vz: 0, vy: 0, air: false, on: null, form: '', tall: 1.6, coy: 0, want: 0, fall: 0, seed: 0, flapT: 0, under: false, sp: 0 });
  }
  get gait() { return GAIT[this.form]; }
  get rad() { return this.gait.rad || 0.36; }
  put(x, y, z, r = this.r) { Object.assign(this, { x, y, z, r, vx: 0, vz: 0, vy: 0, air: false, on: null, seed: 0, fall: 0, under: false, want: 0 }); }

  // st: { solids, ground(x, z), water?(x, z) 물낯의 높이 }, ix·iz: 가려는 쪽(길이 1 까지), jump: 방금 눌렀나, hold: 누르고 있나. 튀어 오르면 'boing', 내려서면 'land' 를 돌려준다
  step(dt, st, ix, iz, jump = false, hold = false) {
    let ev = '';
    if (jump) this.want = 0.13;
    for (let left = Math.min(dt, 0.12); left > 1e-6; left -= 1 / 60) ev = this._sub(Math.min(left, 1 / 60), st, ix, iz, hold) || ev;
    return ev;
  }
  _sub(dt, st, ix, iz, hold) {
    const g = this.gait, m = Math.min(1, Math.hypot(ix, iz)), was = this.on;
    // 올라탄 것이 움직이면 함께 간다
    if (was && (was.mx || was.mz)) { this.x += was.mx * dt; this.z += was.mz * dt; }
    const k = 1 - Math.exp(-dt * (this.air ? 6 : 14));
    this.vx += (ix * g.v - this.vx) * k; this.vz += (iz * g.v - this.vz) * k;
    this.sp = Math.hypot(this.vx, this.vz);
    if (m > 0.05) { const to = Math.atan2(ix, iz), d = Math.atan2(Math.sin(to - this.r), Math.cos(to - this.r)); this.r += d * (1 - Math.exp(-dt * 14)); }
    this.x += this.vx * dt; this.z += this.vz * dt;
    this._block(st);
    // 뛰기: 막 발을 뗀 뒤와 땅에 닿기 바로 전에 눌러도 받아 준다
    this.want -= dt; this.coy = this.air ? this.coy - dt : 0.1; this.flapT -= dt;
    let ev = '';
    if (this.want > 0 && this.coy > 0) { this.vy = g.jump; this.air = true; this.coy = 0; this.want = 0; this.on = null; ev = 'jump'; }
    else if (this.want > 0 && g.flap && this.flapT <= 0) { this.vy = Math.max(this.vy, g.flap); this.want = 0; this.flapT = 0.42; ev = 'flap'; }
    // 물: 수달만 들어가고, 누르고 있으면 떠오른다
    const w = st.water ? st.water(this.x, this.z) : FAR;
    if (g.swim && this.y < w - 0.2) {
      this.under = this.y < w - 0.7; this.vy += ((hold ? 3.4 : -1.9) - this.vy) * (1 - Math.exp(-dt * 5)); this.air = true; this.coy = 0.1;
    } else {
      this.under = false;
      this.vy -= G * dt * (this.vy > 0 && hold && this.air ? 0.86 : 1);
      const slow = this.seed > 0 ? 0.95 : g.glide && hold ? g.glide : 0;
      if (slow && this.vy < -slow) this.vy = -slow;
      if (this.seed > 0) this.seed -= dt;
    }
    const y0 = this.y; this.y += this.vy * dt;
    const f = this._floor(st, y0);
    if (this.y <= f.y) {
      const fell = this.vy; this.y = f.y; this.vy = 0; this.on = f.s;
      if (f.s?.boing && fell < -0.5) { this.vy = f.s.boing; this.air = true; this.on = null; this.coy = 0; f.s.hit = 1; return 'boing'; }
      if (this.air) { this.air = false; if (fell < -3) ev = 'land'; if (this.seed > 0) this.seed = 0; }
    } else if (!this.air) {
      // 비탈을 내려갈 때는 땅에 붙어 있는다
      if (this.y - f.y < STEP && this.vy <= 0) { this.y = f.y; this.vy = 0; this.on = f.s; } else { this.air = true; this.on = null; }
    }
    return ev;
  }
  // 발밑의 높이: 땅과, 발보다 높지 않은 것들의 윗면
  _floor(st, from) {
    let y = st.ground(this.x, this.z), s = null;
    if (y > from + STEP * 2) y = Math.max(y, FAR);
    for (const o of st.solids) {
      if (o.on === false || o.y1 <= y || o.y1 > from + (this.vy > 0.1 ? 0.02 : STEP)) continue;
      if (over(o, this.x, this.z, o.plat ? 0.12 : 0.08)) { y = o.y1; s = o; }
    }
    return { y, s };
  }
  _block(st) {
    const R = this.rad;
    for (const o of st.solids) {
      if (o.on === false || o.plat || this.y >= o.y1 - STEP || this.y + this.tall <= o.y0) continue;
      const dx = this.x - o.x, dz = this.z - o.z;
      if (o.k === 'c') {
        const d = Math.hypot(dx, dz), r = o.r + R;
        if (d < r) { const e = d > 1e-4 ? r / d : 0; this.x = o.x + (e ? dx * e : r); this.z = o.z + dz * e; }
        continue;
      }
      const c = Math.cos(o.a || 0), s = Math.sin(o.a || 0), lx = dx * c - dz * s, lz = dx * s + dz * c, ex = o.hw + R - Math.abs(lx), ez = o.hd + R - Math.abs(lz);
      if (ex <= 0 || ez <= 0) continue;
      const nx = ex < ez ? lx + Math.sign(lx || 1) * ex : lx, nz = ex < ez ? lz : lz + Math.sign(lz || 1) * ez;
      this.x = o.x + nx * c + nz * s; this.z = o.z - nx * s + nz * c;
    }
    // 가파른 땅은 벽과 같다
    if (st.ground(this.x, this.z) > this.y + STEP * 2) { this.x -= this.vx / 60 * 1.05; this.z -= this.vz / 60 * 1.05; }
  }
}
export function over(o, x, z, pad = 0) {
  const dx = x - o.x, dz = z - o.z;
  if (o.k === 'c') return dx * dx + dz * dz < (o.r + pad) ** 2;
  const c = Math.cos(o.a || 0), s = Math.sin(o.a || 0);
  return Math.abs(dx * c - dz * s) < o.hw + pad && Math.abs(dx * s + dz * c) < o.hd + pad;
}
export const cyl = (x, z, r, y1, o = {}) => ({ k: 'c', x, z, r, y0: -1, y1, ...o });
export const box = (x, z, hw, hd, y1, a = 0, o = {}) => ({ k: 'b', x, z, hw, hd, a, y0: -1, y1, ...o });
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const clampv = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, v) => { const t = clampv((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export function seeded(n) { let s = (n >>> 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

// 세 폭이 함께 쓰는 것: 지나온 자리, 다친 횟수, 찾은 낙관, 화면에 알릴 일(out)
export class Stage {
  constructor(seed = 1) {
    this.rnd = seeded(seed); this.t = 0; this.out = []; this.solids = []; this.seals = []; this.mark = 0; this.hurts = 0; this.down = 0; this.over = false; this.found = 0;
  }
  say(e, o = {}) { this.out.push({ e, ...o }); }
  drain() { const o = this.out; this.out = []; return o; }
  // 다음 자리에 이르렀다
  pass(n) { if (n > this.mark) { this.mark = n; this.say('mark', { n }); } }
  seal(x, y, z, o = {}) { this.seals.push({ x, y, z, got: false, i: this.seals.length, ...o }); }
  pickSeals() {
    const b = this.me;
    for (const s of this.seals) if (!s.got && s.on !== false && Math.hypot(b.x - s.x, b.z - s.z) < 1.15 && Math.abs(b.y + 0.8 - s.y) < 1.5) { s.got = true; this.found |= 1 << s.i; this.say('seal', { i: s.i, x: s.x, y: s.y, z: s.z }); }
  }
}
