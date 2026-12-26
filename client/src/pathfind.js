// 길찾기: 3m 격자 위의 A*. 한 프레임에 조금씩 나눠 찾으므로 화면이 멈추지 않는다.
// 길을 좋아하고(길 밖은 더 비싸다), 깊은 물·가파른 오르막·건물은 피한다.
import { WORLD, inBounds, roadDist, inTown, deckHeight, deckAt, deckIn, STEP_UP, DECKS, ZONES } from '@shared/world.js';
import { innAt, innWorld } from '@shared/tavern.js';
import { MAX_WADE_DEPTH } from '@shared/constants.js';
import { heightAt, groundAt } from './engine/terrain.js';
import { resolveCollision, nearWall } from './engine/scatter.js';

const C = 3;
const N = Math.round(WORLD.w / C), M = Math.round(WORLD.d / C), ALL = N * M;
const X0 = WORLD.x0, Z0 = WORLD.z0;
const BODY = 0.42;                 // player.js 의 충돌 반지름과 같다
const SLOPE = 1.5;
const out = [0, 0];

const cost = new Float32Array(ALL);        // 0 모름, -1 막힘, 그 밖에는 1m 당 비용
const wall = new Uint8Array(ALL);          // 1 이면 둘레에 건물 벽이 있어 꼼꼼히 확인해야 한다
const ox = new Float32Array(ALL), oz = new Float32Array(ALL);      // 칸 한가운데가 벽에 걸리면 밀려난 만큼. 실제로 설 수 있는 자리로 셈해야 얇은 담을 뚫고 이어지지 않는다
const gs = new Float32Array(ALL);
const from = new Int32Array(ALL);
const mark = new Uint32Array(ALL);         // 이번 탐색에서 손댄 칸(번호가 같으면)
const shut = new Uint32Array(ALL);
let run = 0;

const cellOf = (x, z) => Math.max(0, Math.min(N - 1, Math.floor((x - X0) / C))) + Math.max(0, Math.min(M - 1, Math.floor((z - Z0) / C))) * N;
const cx = (i) => X0 + ((i % N) + 0.5) * C;
const cz = (i) => Z0 + (Math.floor(i / N) + 0.5) * C;
const px = (i) => cx(i) + ox[i], pz = (i) => cz(i) + oz[i];      // 그 칸에서 설 자리(cellCost 를 거친 칸만)

function cellCost(i) {
  let c = cost[i];
  if (c !== 0) return c;
  const x = cx(i), z = cz(i);
  c = -1;
  if (inBounds(x, z) && groundAt(x, z) > -(MAX_WADE_DEPTH - 0.25)) {
    resolveCollision(x, z, BODY + 0.1, out);
    const push = Math.hypot(out[0] - x, out[1] - z);
    if (push < 1.1) {
      c = roadDist(x, z) < 2.6 || inTown(x, z) ? 1 : 1.35;
      if (push > 0.05) { c += 0.5; ox[i] = out[0] - x; oz[i] = out[1] - z; }
      if (heightAt(x, z) < -0.35 && deckHeight(x, z) === -Infinity) c += 1.4;
    }
  }
  if (c > 0 && (nearWall(x, z, 2.6) || deckAt(x, z, 3) !== -Infinity)) wall[i] = 1;
  cost[i] = c;
  return c;
}

export function passableStep(x0, z0, x1, z1) {
  const g1 = groundAt(x1, z1);
  if (g1 < -(MAX_WADE_DEPTH - 0.15)) return false;
  const d = Math.hypot(x1 - x0, z1 - z0), up = g1 - groundAt(x0, z0);
  if (up > STEP_UP * 0.7 && d < 1 && deckAt(x1, z1) === g1) return false;       // 다리 옆구리는 기어오르지 못한다(실제보다 조금 깐깐하게)
  return !(d > 0.01 && up / d > 1.6);
}
// (x0,z0) 에서 곧장 걸어가면 (x1,z1) 에 닿는가. 실제 이동과 같은 방식으로 미리 걸어 본다
export function canWalkStraight(x0, z0, x1, z1, step = 0.5) {      // 기본 0.5: 가장 얇은 벽(주막 0.32m)의 절반에 몸 반지름을 더한 것보다 짧아야 벽을 건너뛰지 않는다
  const len = Math.hypot(x1 - x0, z1 - z0);
  let x = x0, z = z0;
  for (let n = Math.ceil(len / step) + 2; n > 0; n--) {
    const dx = x1 - x, dz = z1 - z, d = Math.hypot(dx, dz);
    if (d < step) return d < 0.01 || passableStep(x, z, x1, z1);
    resolveCollision(x + (dx / d) * step, z + (dz / d) * step, BODY, out);
    if (!passableStep(x, z, out[0], out[1])) return false;
    if (Math.hypot(out[0] - x, out[1] - z) < step * 0.35) return false;
    x = out[0]; z = out[1];
  }
  return Math.hypot(x1 - x, z1 - z) < step * 1.5;
}

const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

export class PathSearch {
  // to: { x, z, r } — r 안에 들어가면 닿은 것으로 본다. level: 내 레벨(너무 센 곳은 되도록 돌아간다). bad: 피할 칸들
  constructor(fx, fz, to, { level = 99, bad = null } = {}) {
    this.id = ++run;
    // 주막은 문으로만 드나든다: 안에서 시작하거나 안으로 가는 길은 문 앞에서 끊어 잇는다
    const a = innAt(fx, fz), b = innAt(to.x, to.z); this.pre = []; this.post = [];
    if (a || b) {
      const at = (t, x, z) => innWorld(t, x, z), end = to.type === 'npc' && b ? at(b, -2.1, -1.0) : [to.x, to.z];
      if (a && a === b) { this.done = true; this.path = canWalkStraight(fx, fz, ...end) ? [end] : [at(a, -0.4, 0.75), end]; return; }
      if (a) { this.pre = [at(a, 0, 1.5), at(a, 0, 5.8)]; [fx, fz] = this.pre[1]; }
      if (b) { const [x, z] = at(b, 0, 6.2); this.post = [[x, z], at(b, 0, 1.5), end]; to = { ...to, x, z, r: 1.5 }; }
    }
    this.fx = fx; this.fz = fz; this.to = to;
    this.r = Math.max(to.r || 0, C * 0.75);
    this.bad = bad;
    this.danger = ZONES.filter((z) => z.lv[0] > level + 2 && Math.hypot(to.x - z.x, to.z - z.z) > z.r);
    this.heapF = []; this.heapI = [];
    this.done = false; this.path = null; this.count = 0;
    let s = cellOf(fx, fz);
    if (cellCost(s) < 0 || !canWalkStraight(fx, fz, px(s), pz(s))) {           // 벽에 붙어 서 있거나 칸 가운데가 담 너머면, 걸어서 닿는 가까운 칸에서 시작한다
      let best = -1, bd = 1e9;
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const i = s + dx + dz * N;
        if (i < 0 || i >= ALL || cellCost(i) < 0) continue;
        const d = Math.hypot(px(i) - fx, pz(i) - fz) + (canWalkStraight(fx, fz, px(i), pz(i)) ? 0 : 50);
        if (d < bd) { bd = d; best = i; }
      }
      if (best >= 0) s = best;
    }
    this.start = s;
    gs[s] = 0; from[s] = -1; mark[s] = this.id;
    this._push(this._h(s), s);
  }

  _h(i) { return Math.max(0, Math.hypot(cx(i) - this.to.x, cz(i) - this.to.z) - this.r) * 1.08; }

  // 최소 힙
  _push(f, i) {
    const F = this.heapF, I = this.heapI;
    let k = F.length;
    F.push(f); I.push(i);
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (F[p] <= f) break;
      F[k] = F[p]; I[k] = I[p]; k = p;
    }
    F[k] = f; I[k] = i;
  }
  _pop() {
    const F = this.heapF, I = this.heapI;
    const top = I[0], f = F.pop(), i = I.pop(), n = F.length;
    if (n) {
      let k = 0;
      for (;;) {
        let c = k * 2 + 1;
        if (c >= n) break;
        if (c + 1 < n && F[c + 1] < F[c]) c++;
        if (F[c] >= f) break;
        F[k] = F[c]; I[k] = I[c]; k = c;
      }
      F[k] = f; I[k] = i;
    }
    return top;
  }

  // budget 밀리초만큼 찾는다. 끝나면 done 이 참이 되고 path 에 [[x, z], ...] 또는 null
  step(budget) {
    // 다른 탐색이 배열을 덮어썼으면 결과를 믿을 수 없다
    if (this.done || this.id !== run) { this.done = true; return; }
    const end = performance.now() + budget;
    const id = this.id;
    while (this.heapI.length) {
      if ((++this.count & 63) === 0 && performance.now() > end) return;
      const i = this._pop();
      if (shut[i] === id) continue;
      shut[i] = id;
      const x = px(i), z = pz(i);
      if (Math.hypot(x - this.to.x, z - this.to.z) <= this.r) { this._finish(i); return; }
      const ix = i % N, g0 = groundAt(x, z), gi = gs[i];
      for (const [dx, dz, w] of DIRS) {
        if (ix + dx < 0 || ix + dx >= N) continue;
        const j = i + dx + dz * N;
        if (j < 0 || j >= ALL || shut[j] === id) continue;
        let c = cellCost(j);
        if (c < 0 || (this.bad && this.bad.has(j))) continue;
        const nx = px(j), nz = pz(j);
        for (const d of this.danger) if (Math.hypot(nx - d.x, nz - d.z) < d.r * 0.85) { c += 1.6; break; }
        const rise = (groundAt(nx, nz) - g0) / (w * C);
        if (rise > SLOPE) continue;
        if (rise > 0.6) c += 0.5;
        const g = gi + c * w * C;
        if (mark[j] === id && g >= gs[j]) continue;
        // 모퉁이를 깎아 지나거나 얇은 벽을 뚫지 않는지
        if ((wall[i] || wall[j]) && !canWalkStraight(x, z, nx, nz)) continue;
        gs[j] = g; from[j] = i; mark[j] = id;
        this._push(g + this._h(j), j);
      }
    }
    this.done = true;
  }

  _finish(i) {
    let p = [];
    for (let k = i; k >= 0; k = from[k]) p.push([px(k), pz(k)]);
    p.reverse();
    if (p.length > 1 && canWalkStraight(this.fx, this.fz, ...p[1])) p.shift();       // 지금 서 있는 칸의 가운데로 되돌아가지 않는다
    // 곧은 구간은 하나로 합친다
    const q = []; p = centred(p, this.fx, this.fz);
    for (let k = 0; k < p.length; k++) {
      const a = q[q.length - 1], b = p[k], c = p[k + 1];
      if (a && c && Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) < 1e-3 && Math.hypot(b[0] - a[0], b[1] - a[1]) < 24) continue;
      q.push(b);
    }
    this.path = this.pre.length || this.post.length ? [...this.pre, ...q, ...this.post] : q;
    this.done = true;
  }
}
// 다리 위의 점들을 다리 가운데 줄로 옮긴다. 물가에서 올라설 때는 다리 어귀부터 밟아 옆구리에 걸리거나 물에 빠지지 않는다
function centred(p, sx, sz) {
  const out = [];
  for (let k = 0; k < p.length;) {
    const d = DECKS.find((o) => o.kind !== 'pier' && deckIn(o, ...p[k]));
    if (!d) { out.push(p[k++]); continue; }
    let e = k; while (e + 1 < p.length && deckIn(d, ...p[e + 1])) e++;
    const al = ([x, z]) => (x - d.x) * d.sin + (z - d.z) * d.cos, H = d.len / 2, at = (a) => [d.x + d.sin * a, d.z + d.cos * a], a0 = al(p[k]), a1 = al(p[e]), dir = Math.sign(a1 - a0) || 1, b = k ? p[k - 1] : [sx, sz], c = p[e + 1];
    if (!deckIn(d, ...b) && H - Math.abs(a0) < 14) out.push(at(Math.sign(a0) * (H + 1)));
    for (let a = a0; (a1 - a) * dir > 0; a += dir * 6) out.push(at(a));
    if (c) { out.push(at(a1)); if (H - Math.abs(a1) < 14) out.push(at(Math.sign(a1) * (H + 1))); } else out.push(p[e]);
    k = e + 1;
  }
  return out;
}
export function blockCell(set, x, z) { set.add(cellOf(x, z)); }
// 지도에서 물 위나 산을 눌렀을 때: 가장 가까운 걸을 수 있는 곳
export function nearestWalkable(x, z, maxR = 60) {
  for (let r = 0; r <= maxR; r += C) {
    const n = Math.max(1, Math.round((r * 2 * Math.PI) / C / 1.5));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, i = cellOf(x + Math.sin(a) * r, z + Math.cos(a) * r);
      if (cellCost(i) > 0) return { x: px(i), z: pz(i) };
    }
  }
  return null;
}
