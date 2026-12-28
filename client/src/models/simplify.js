// 모양을 지키며 삼각형을 줄인다. 거의 평평한 곳의 점을 이웃 점으로 모아 없앤다(모서리 합치기).
//   simplify(geometry, { weld 색·법선·그림 자리까지 같은 점은 먼저 하나로 붙인다(삼각형마다 점이 따로인 모양을 줄이려면 꼭 켠다), crumb 이보다 작은 외딴 조각은 버린다, uv 그림이 다른 칸을 가리키는 점은 합치지 않는다(얼굴 그림을 지킨다), err 허용하는 어긋남(모델 단위), target 남길 삼각형 수(0 이면 err 까지만), col 색이 다른 점을 아끼는 정도, skin 뼈 비중이 다른 점을 아끼는 정도 })
// 색이나 법선이 갈라지는 금(같은 자리에 점이 둘 이상)은 금을 따라서만 합친다. userData 의 lineCount/lineVerts(외곽선 있는 앞부분)는 그대로 나뉜다.
import * as THREE from 'three';

export function simplify(geo, { err = 0.002, target = 0, col = 0.02, skin = 0.12, passes = 14, crumb = 0, uv = null, weld = false, seam = 0 } = {}) {
  const P = geo.attributes.position.array, C = geo.attributes.color.array, N = geo.attributes.normal.array, SI = geo.attributes.skinIndex?.array, SW = geo.attributes.skinWeight?.array, nV = P.length / 3, cs = geo.attributes.color.itemSize;
  const split = geo.userData.lineCount || geo.index.count; let idx0 = geo.index.array;
  // 같은 자리의 점을 하나로 묶는다
  const pid = new Int32Array(nV), first = [], seen = new Map();
  for (let i = 0; i < nV; i++) { const k = Math.round(P[i * 3] * 2e4) + ',' + Math.round(P[i * 3 + 1] * 2e4) + ',' + Math.round(P[i * 3 + 2] * 2e4); let p = seen.get(k); if (p === undefined) { p = first.length; first.push(i); seen.set(k, p); } pid[i] = p; }
  if (weld) { const U = geo.attributes.uv?.array, at = new Map(), one = new Uint32Array(nV); for (let i = 0; i < nV; i++) { const k = `${pid[i]},${Math.round(N[i * 3] * 6)},${Math.round(N[i * 3 + 1] * 6)},${Math.round(N[i * 3 + 2] * 6)},${Math.round(C[i * cs] * 50)},${Math.round(C[i * cs + 1] * 50)},${Math.round(C[i * cs + 2] * 50)},${U ? Math.round(U[i * 2] * 200) + ',' + Math.round(U[i * 2 + 1] * 200) : ''}`, a = at.get(k); if (a === undefined) at.set(k, i); one[i] = a ?? i; } idx0 = Uint32Array.from(idx0, (i) => one[i]); }
  const nP = first.length, X = new Float64Array(nP * 3), Q = new Float64Array(nP * 10), A = new Float64Array(nP);
  for (let p = 0; p < nP; p++) for (let a = 0; a < 3; a++) X[p * 3 + a] = P[first[p] * 3 + a];
  let T = Uint32Array.from(idx0), nT = 0; const part = new Uint8Array(T.length / 3);
  { let m = 0; for (let t = 0; t < T.length; t += 3) { const a = pid[T[t]], b = pid[T[t + 1]], c = pid[T[t + 2]]; if (a === b || b === c || a === c) continue; T[m] = T[t]; T[m + 1] = T[t + 1]; T[m + 2] = T[t + 2]; part[m / 3] = t < split ? 0 : 1; m += 3; } nT = m / 3; }
  const addQ = (p, nx, ny, nz, d, w) => { const q = p * 10; Q[q] += w * nx * nx; Q[q + 1] += w * nx * ny; Q[q + 2] += w * nx * nz; Q[q + 3] += w * nx * d; Q[q + 4] += w * ny * ny; Q[q + 5] += w * ny * nz; Q[q + 6] += w * ny * d; Q[q + 7] += w * nz * nz; Q[q + 8] += w * nz * d; Q[q + 9] += w * d * d; };
  const cross = (a, b, c, o) => { const ux = X[b * 3] - X[a * 3], uy = X[b * 3 + 1] - X[a * 3 + 1], uz = X[b * 3 + 2] - X[a * 3 + 2], vx = X[c * 3] - X[a * 3], vy = X[c * 3 + 1] - X[a * 3 + 1], vz = X[c * 3 + 2] - X[a * 3 + 2]; o[0] = uy * vz - uz * vy; o[1] = uz * vx - ux * vz; o[2] = ux * vy - uy * vx; return Math.hypot(o[0], o[1], o[2]); };
  const n = [0, 0, 0], m = [0, 0, 0];
  { // 면마다의 평면과, 한쪽이 트인 가장자리를 지키는 평면
    const edge = new Map(), key = (a, b) => (a < b ? a * nP + b : b * nP + a);
    for (let t = 0; t < nT; t++) { const a = pid[T[t * 3]], b = pid[T[t * 3 + 1]], c = pid[T[t * 3 + 2]], l = cross(a, b, c, n); if (l < 1e-14) continue; const nx = n[0] / l, ny = n[1] / l, nz = n[2] / l, d = -(nx * X[a * 3] + ny * X[a * 3 + 1] + nz * X[a * 3 + 2]), w = l / 2; for (const p of [a, b, c]) { addQ(p, nx, ny, nz, d, w); A[p] += w; } for (const [u, v] of [[a, b], [b, c], [c, a]]) { const k = key(u, v); edge.set(k, edge.has(k) ? -1 : t * 4 + (u === a ? 0 : u === b ? 1 : 2)); } }
    const guard = (t, s) => { const u = pid[T[t * 3 + s]], v = pid[T[t * 3 + (s + 1) % 3]], w = pid[T[t * 3 + (s + 2) % 3]], l = cross(u, v, w, n); if (l < 1e-14) return; const ex = X[v * 3] - X[u * 3], ey = X[v * 3 + 1] - X[u * 3 + 1], ez = X[v * 3 + 2] - X[u * 3 + 2]; let px = ey * n[2] - ez * n[1], py = ez * n[0] - ex * n[2], pz = ex * n[1] - ey * n[0]; const pl = Math.hypot(px, py, pz) || 1; px /= pl; py /= pl; pz /= pl; const d = -(px * X[u * 3] + py * X[u * 3 + 1] + pz * X[u * 3 + 2]), g = (ex * ex + ey * ey + ez * ez) * 3; addQ(u, px, py, pz, d, g); addQ(v, px, py, pz, d, g); };
    for (const e of edge.values()) if (e >= 0) guard(e >> 2, e & 3);
    // 빛깔이 뚜렷이 갈리는 선(망토 단, 소매 띠)도 가장자리처럼 지킨다. 안 그러면 단이 비스듬한 쐐기로 번진다
    if (seam) { const hue = (a, b) => Math.abs(C[a * cs] - C[b * cs]) + Math.abs(C[a * cs + 1] - C[b * cs + 1]) + Math.abs(C[a * cs + 2] - C[b * cs + 2]); for (let t = 0; t < nT; t++) for (let s = 0; s < 3; s++) { const a = T[t * 3 + s], b = T[t * 3 + (s + 1) % 3], c = T[t * 3 + (s + 2) % 3]; if (hue(a, b) < seam * 0.25 && hue(a, c) > seam && hue(b, c) > seam) guard(t, s); } }
  }
  if (crumb) { // 멀리서는 보이지 않는 부스러기(단추, 매듭, 구슬): 이어진 덩어리의 크기를 재어 작은 것을 뺀다
    const up = new Int32Array(nP).map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, box = new Map(); for (let t = 0; t < nT; t++) { const a = root(pid[T[t * 3]]); up[root(pid[T[t * 3 + 1]])] = a; up[root(pid[T[t * 3 + 2]])] = a; }
    for (let p = 0; p < nP; p++) { const g = root(p); let b = box.get(g); if (!b) box.set(g, (b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9])); for (let a = 0; a < 3; a++) { const v = X[p * 3 + a]; if (v < b[a]) b[a] = v; if (v > b[a + 3]) b[a + 3] = v; } }
    let k = 0; for (let t = 0; t < nT; t++) { const b = box.get(root(pid[T[t * 3]])); if (Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) < crumb) continue; for (let i = 0; i < 3; i++) T[k * 3 + i] = T[t * 3 + i]; part[k++] = part[t]; } nT = k;
  }
  const UV = uv && geo.attributes.uv?.array, cell = UV && Uint8Array.from({ length: nV }, (_, i) => uv.findIndex((v) => UV[i * 2 + 1] >= v) + 1);
  const evalQ = (p, v) => { const q = p * 10, x = X[v * 3], y = X[v * 3 + 1], z = X[v * 3 + 2]; return Math.max(0, x * (Q[q] * x + 2 * (Q[q + 1] * y + Q[q + 2] * z + Q[q + 3])) + y * (Q[q + 4] * y + 2 * (Q[q + 5] * z + Q[q + 6])) + z * (Q[q + 7] * z + 2 * Q[q + 8]) + Q[q + 9]); };
  // 점 a 를 b 로 옮길 때 색과 뼈 비중이 얼마나 달라지나
  const attr = (a, b, len) => { if (cell && cell[a] !== cell[b]) return 1; let d = Math.abs(C[a * cs] - C[b * cs]) + Math.abs(C[a * cs + 1] - C[b * cs + 1]) + Math.abs(C[a * cs + 2] - C[b * cs + 2]), e = d * col; if (SI) { let s = 0; for (let i = 0; i < 4; i++) { const w = SW[a * 4 + i]; if (!w) continue; let o = 0; for (let j = 0; j < 4; j++) if (SI[b * 4 + j] === SI[a * 4 + i]) o += SW[b * 4 + j]; s += Math.max(0, w - o); } e += s * skin * len; } const nd = 1 - (N[a * 3] * N[b * 3] + N[a * 3 + 1] * N[b * 3 + 1] + N[a * 3 + 2] * N[b * 3 + 2]); return e + nd * 0.012; };
  const to = new Int32Array(nV), lim = err * err, ban = new Set(), stampA = new Int32Array(nP).fill(-1), stampB = new Int32Array(nP).fill(-1); for (let i = 0; i < nV; i++) to[i] = i; let st = 0;
  for (let pass = 0; pass < passes; pass++) {
    if (target && nT <= target) break;
    // 점마다 가장 싸게 옮겨 갈 이웃
    const best = new Float64Array(nP).fill(Infinity), dst = new Int32Array(nP).fill(-1), cnt = new Int32Array(nP + 1);
    for (let t = 0; t < nT; t++) for (let s = 0; s < 3; s++) {
      const a = T[t * 3 + s], b = T[t * 3 + (s + 1) % 3], u = pid[a], v = pid[b]; cnt[u + 1]++;
      const len = Math.hypot(X[u * 3] - X[v * 3], X[u * 3 + 1] - X[v * 3 + 1], X[u * 3 + 2] - X[v * 3 + 2]);
      const c1 = Math.sqrt(evalQ(u, v) / (A[u] || 1e-9)) + attr(a, b, len), c2 = Math.sqrt(evalQ(v, u) / (A[v] || 1e-9)) + attr(b, a, len);
      if (c1 < best[u] && !ban.has(u * nP + v)) { best[u] = c1; dst[u] = v; } if (c2 < best[v] && !ban.has(v * nP + u)) { best[v] = c2; dst[v] = u; }
    }
    for (let p = 0; p < nP; p++) cnt[p + 1] += cnt[p];
    const fan = new Int32Array(nT * 3), at = cnt.slice(0, nP); for (let t = 0; t < nT; t++) for (let s = 0; s < 3; s++) fan[at[pid[T[t * 3 + s]]]++] = t;
    const e1 = Math.sqrt(lim), order = []; for (let p = 0; p < nP; p++) if (dst[p] >= 0 && best[p] <= e1) order.push(p); order.sort((a, b) => best[a] - best[b]);
    const hold = new Uint8Array(nP); let gone = 0, moved = 0; const most = target ? nT - target : 1e9;
    for (const u of order) {
      if (gone >= most) break; const v = dst[u]; if (hold[u] || hold[v]) continue;
      // 사라지는 면에서 색 가닥끼리 짝을 짓는다. 짝이 없는 가닥이 있으면 금을 넘는 셈이라 그만둔다
      const pair = new Map(); let shared = 0, ok = true; st++;
      for (let i = cnt[u]; i < cnt[u + 1]; i++) { const t = fan[i]; let a = -1, b = -1; for (let s = 0; s < 3; s++) { const w = T[t * 3 + s], p = pid[w]; if (p === u) a = w; else { stampA[p] = st; if (p === v) b = w; } } if (b >= 0) { shared++; pair.set(a, b); } }
      let common = 0; for (let i = cnt[v]; i < cnt[v + 1]; i++) for (let s = 0; s < 3; s++) { const p = pid[T[fan[i] * 3 + s]]; if (p !== u && p !== v && stampA[p] === st && stampB[p] !== st) { stampB[p] = st; common++; } }
      if (common !== shared || shared > 2) ok = false;
      for (let i = cnt[u]; ok && i < cnt[u + 1]; i++) { const t = fan[i], a = pid[T[t * 3]], b = pid[T[t * 3 + 1]], c = pid[T[t * 3 + 2]]; if (a === v || b === v || c === v) continue; if (!pair.has(T[t * 3 + (a === u ? 0 : b === u ? 1 : 2)])) { ok = false; break; } const l0 = cross(a, b, c, n), l1 = cross(a === u ? v : a, b === u ? v : b, c === u ? v : c, m); if (l1 < 1e-12 || n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0.35 * l0 * l1) ok = false; }
      if (!ok) { ban.add(u * nP + v); continue; }
      for (let i = cnt[u]; i < cnt[u + 1]; i++) for (let s = 0; s < 3; s++) { const w = T[fan[i] * 3 + s]; if (pid[w] === u) to[w] = pair.get(w) ?? w; }
      for (let i = 0; i < 10; i++) Q[v * 10 + i] += Q[u * 10 + i]; A[v] += A[u]; hold[u] = 1; hold[v] = 1; moved++; gone += shared;
      // 이웃도 이번 바퀴에는 쉰다(뒤집힘 검사가 틀리지 않게)
      for (let i = cnt[u]; i < cnt[u + 1]; i++) for (let s = 0; s < 3; s++) hold[pid[T[fan[i] * 3 + s]]] = 1;
    }
    if (!moved) break;
    let k = 0; for (let t = 0; t < nT; t++) { const a = to[T[t * 3]], b = to[T[t * 3 + 1]], c = to[T[t * 3 + 2]]; if (pid[a] === pid[b] || pid[b] === pid[c] || pid[a] === pid[c]) continue; T[k * 3] = a; T[k * 3 + 1] = b; T[k * 3 + 2] = c; part[k] = part[t]; k++; } nT = k;
    for (let i = 0; i < nV; i++) to[i] = i;
  }
  // 쓰인 점만 모은다. 외곽선이 있는 쪽이 앞에 온다
  const map = new Int32Array(nV).fill(-1), list = [], out = []; let lineCount = 0, lineVerts = 0;
  for (const side of [0, 1]) { for (let t = 0; t < nT; t++) if (part[t] === side) for (let s = 0; s < 3; s++) { const w = T[t * 3 + s]; if (map[w] < 0) { map[w] = list.length; list.push(w); } out.push(map[w]); } if (!side) { lineCount = out.length; lineVerts = list.length; } }
  const g = new THREE.BufferGeometry();
  for (const name in geo.attributes) { const s = geo.attributes[name], k = s.itemSize, a = new s.array.constructor(list.length * k); for (let i = 0; i < list.length; i++) for (let j = 0; j < k; j++) a[i * k + j] = s.array[list[i] * k + j]; g.setAttribute(name, new THREE.BufferAttribute(a, k, s.normalized)); }
  g.setIndex(new THREE.BufferAttribute(list.length > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1)); g.userData = geo.userData.lineCount ? { lineCount, lineVerts } : {};
  g.computeBoundingBox(); g.computeBoundingSphere(); g.userData.ids = list;      // 남은 점이 본디 몇 번째 점이었나
  return g;
}
// 점은 그대로 두고 삼각형만 줄인 색인을 단계마다 만든다(다음 단계는 앞 단계를 다시 줄인 것). 반환: [{ index, line 외곽선이 있는 앞부분의 길이 }]
export function thinLevels(geo, steps) {
  const out = []; let ids = null, g = geo; const big = geo.attributes.position.count > 65535;
  for (const o of steps) { g = simplify(g, o); const cur = g.userData.ids, at = ids ? cur.map((i) => ids[i]) : cur; ids = at; out.push({ index: (big ? Uint32Array : Uint16Array).from(g.index.array, (i) => at[i]), line: g.userData.lineCount || g.index.count }); }
  return out;
}

// 멀리서 볼 모습: 잘게 나눈 칸마다 점 하나만 남긴다. 얇은 막대나 판이 사라지지 않게 바라보는 쪽(여섯 방향)이 다르면 따로 세고,
// 팔과 몸통이 붙어 버리지 않게 따르는 뼈가 달라도 따로 센다
export function coarse(geo, cell) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, SI = geo.attributes.skinIndex?.array, SW = geo.attributes.skinWeight?.array, n = P.length / 3, cells = new Map(), rep = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const a = i * 3, x = Math.floor(P[a] / cell), y = Math.floor(P[a + 1] / cell), z = Math.floor(P[a + 2] / cell), ax = Math.abs(N[a]), ay = Math.abs(N[a + 1]), az = Math.abs(N[a + 2]), d = ax > ay && ax > az ? (N[a] > 0 ? 0 : 1) : ay > az ? (N[a + 1] > 0 ? 2 : 3) : N[a + 2] > 0 ? 4 : 5;
    let bone = 0; if (SI) for (let j = 1, w = SW[i * 4]; j < 4; j++) if (SW[i * 4 + j] > w) { w = SW[i * 4 + j]; bone = j; } bone = SI ? SI[i * 4 + bone] : 0;
    const k = (((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512)) * 768 + bone * 6 + d; let c = cells.get(k); if (!c) cells.set(k, (c = { x: 0, y: 0, z: 0, v: [] })); c.x += P[a]; c.y += P[a + 1]; c.z += P[a + 2]; c.v.push(i);
  }
  for (const c of cells.values()) { const m = c.v.length; let b = c.v[0], lo = 1e9; for (const i of c.v) { const d = (P[i * 3] - c.x / m) ** 2 + (P[i * 3 + 1] - c.y / m) ** 2 + (P[i * 3 + 2] - c.z / m) ** 2; if (d < lo) { lo = d; b = i; } } for (const i of c.v) rep[i] = b; }
  const map = new Int32Array(n).fill(-1), list = [], out = [], T = geo.index.array, split = geo.userData.lineCount || T.length, seen = new Set(); let lineCount = 0, lineVerts = 0;
  for (let t = 0; t < T.length; t += 3) {
    if (t === split) { lineCount = out.length; lineVerts = list.length; }
    const v = [rep[T[t]], rep[T[t + 1]], rep[T[t + 2]]]; if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue; const s = [...v].sort((p, q) => p - q), k = (s[0] * n + s[1]) * n + s[2]; if (seen.has(k)) continue; seen.add(k);
    for (const w of v) { if (map[w] < 0) { map[w] = list.length; list.push(w); } out.push(map[w]); }
  }
  const g = new THREE.BufferGeometry();
  for (const name in geo.attributes) { const s = geo.attributes[name], k = s.itemSize, a = new s.array.constructor(list.length * k); for (let i = 0; i < list.length; i++) for (let j = 0; j < k; j++) a[i * k + j] = s.array[list[i] * k + j]; g.setAttribute(name, new THREE.BufferAttribute(a, k, s.normalized)); }
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(out), 1)); g.userData = geo.userData.lineCount ? { lineCount, lineVerts } : {}; g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
