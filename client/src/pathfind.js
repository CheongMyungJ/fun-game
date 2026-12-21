// 길찾기: 3m 격자 위의 A*. 한 프레임에 조금씩 나눠 찾으므로 화면이 멈추지 않는다.
// 길을 좋아하고(길 밖은 더 비싸다), 깊은 물·가파른 오르막·건물은 피한다.
import { WORLD, roadDist, inTown, deckHeight, ZONES } from '@shared/world.js';
import { MAX_WADE_DEPTH } from '@shared/constants.js';
import { heightAt, groundAt } from './engine/terrain.js';
import { resolveCollision, nearWall } from './engine/scatter.js';

const C = 3;
const N = Math.round(WORLD.size / C);
const HALF = WORLD.half;
const BODY = 0.42;                 // player.js 의 충돌 반지름과 같다
const SLOPE = 1.5;
const out = [0, 0];

const cost = new Float32Array(N * N);        // 0 모름, -1 막힘, 그 밖에는 1m 당 비용
const wall = new Uint8Array(N * N);          // 1 이면 둘레에 건물 벽이 있어 꼼꼼히 확인해야 한다
const gs = new Float32Array(N * N);
const from = new Int32Array(N * N);
const mark = new Uint32Array(N * N);         // 이번 탐색에서 손댄 칸(번호가 같으면)
const shut = new Uint32Array(N * N);
let run = 0;

const cellOf = (x, z) => Math.max(0, Math.min(N - 1, Math.floor((x + HALF) / C))) + Math.max(0, Math.min(N - 1, Math.floor((z + HALF) / C))) * N;
const cx = (i) => -HALF + ((i % N) + 0.5) * C;
const cz = (i) => -HALF + (Math.floor(i / N) + 0.5) * C;

function cellCost(i) {
  let c = cost[i];
  if (c !== 0) return c;
  const x = cx(i), z = cz(i);
  c = -1;
  if (Math.abs(x) < WORLD.bound - 4 && Math.abs(z) < WORLD.bound - 4 && groundAt(x, z) > -(MAX_WADE_DEPTH - 0.25)) {
    resolveCollision(x, z, BODY + 0.1, out);
    const push = Math.hypot(out[0] - x, out[1] - z);
    if (push < 1.1) {
      c = roadDist(x, z) < 2.6 || inTown(x, z) ? 1 : 1.35;
      if (push > 0.05) c += 0.5;
      if (heightAt(x, z) < -0.35 && deckHeight(x, z) === -Infinity) c += 1.4;
    }
  }
  if (c > 0 && nearWall(x, z, 2.6)) wall[i] = 1;
  cost[i] = c;
  return c;
}

export function passableStep(x0, z0, x1, z1) {
  const g1 = groundAt(x1, z1);
  if (g1 < -(MAX_WADE_DEPTH - 0.15)) return false;
  const d = Math.hypot(x1 - x0, z1 - z0);
  return !(d > 0.01 && (g1 - groundAt(x0, z0)) / d > 1.6);
}
// (x0,z0) 에서 곧장 걸어가면 (x1,z1) 에 닿는가. 실제 이동과 같은 방식으로 미리 걸어 본다
export function canWalkStraight(x0, z0, x1, z1) {
  const step = 0.6;
  const len = Math.hypot(x1 - x0, z1 - z0);
  let x = x0, z = z0;
  for (let n = Math.ceil(len / step) + 2; n > 0; n--) {
    const dx = x1 - x, dz = z1 - z, d = Math.hypot(dx, dz);
    if (d < step) return true;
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
    this.fx = fx; this.fz = fz; this.to = to;
    this.r = Math.max(to.r || 0, C * 0.75);
    this.bad = bad;
    this.danger = ZONES.filter((z) => z.lv[0] > level + 2 && Math.hypot(to.x - z.x, to.z - z.z) > z.r);
    this.heapF = []; this.heapI = [];
    this.done = false; this.path = null; this.count = 0;
    let s = cellOf(fx, fz);
    if (cellCost(s) < 0) {           // 벽에 붙어 서 있으면 가까운 빈 칸에서 시작한다
      let best = -1, bd = 1e9;
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const i = s + dx + dz * N;
        if (i < 0 || i >= N * N || cellCost(i) < 0) continue;
        const d = Math.hypot(cx(i) - fx, cz(i) - fz);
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
      const x = cx(i), z = cz(i);
      if (Math.hypot(x - this.to.x, z - this.to.z) <= this.r) { this._finish(i); return; }
      const ix = i % N, g0 = groundAt(x, z), gi = gs[i];
      for (const [dx, dz, w] of DIRS) {
        if (ix + dx < 0 || ix + dx >= N) continue;
        const j = i + dx + dz * N;
        if (j < 0 || j >= N * N || shut[j] === id) continue;
        let c = cellCost(j);
        if (c < 0 || (this.bad && this.bad.has(j))) continue;
        const nx = cx(j), nz = cz(j);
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
    const p = [];
    for (let k = i; k >= 0; k = from[k]) p.push([cx(k), cz(k)]);
    p.reverse();
    if (p.length > 1) p.shift();       // 지금 서 있는 칸의 가운데로 되돌아가지 않는다
    // 곧은 구간은 하나로 합친다
    const q = [];
    for (let k = 0; k < p.length; k++) {
      const a = q[q.length - 1], b = p[k], c = p[k + 1];
      if (a && c && Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) < 1e-3 && Math.hypot(b[0] - a[0], b[1] - a[1]) < 24) continue;
      q.push(b);
    }
    this.path = q;
    this.done = true;
  }
}
export function blockCell(set, x, z) { set.add(cellOf(x, z)); }
// 지도에서 물 위나 산을 눌렀을 때: 가장 가까운 걸을 수 있는 곳
export function nearestWalkable(x, z, maxR = 60) {
  for (let r = 0; r <= maxR; r += C) {
    const n = Math.max(1, Math.round((r * 2 * Math.PI) / C / 1.5));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (cellCost(cellOf(px, pz)) > 0) { const i = cellOf(px, pz); return { x: cx(i), z: cz(i) }; }
    }
  }
  return null;
}
