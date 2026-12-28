// 얼굴 바탕 굽기: 공개(CC0) 두상 자료에서 얼굴에 쓰는 정점과 부위별 변형만 추려 한 파일로 줄인다.
//   MESHOPT=<meshoptimizer/index.js 자리> node tools/headbake.mjs <makehuman/data 폴더> <나올 파일>      (MESHOPT 는 멀리서 볼 때 쓸 성긴 면을 추리는 도구, npm 의 meshoptimizer)
// 바탕 자료: github.com/makehumancommunity/makehuman (LICENSE.ASSETS.md, CC0 1.0). 단위는 데시미터, 위가 +y, 앞이 +z, 캐릭터의 왼쪽이 +x.
import fs from 'node:fs'; import path from 'node:path';
const [, , DATA, OUT] = process.argv, rd = (f) => fs.readFileSync(path.join(DATA, f), 'utf8');

const V = [], T = [], G = {};
{ let g = ''; for (const l of rd('3dobjs/base.obj').split('\n')) {
  if (l.startsWith('v ')) V.push(l.split(/\s+/).slice(1, 4).map(Number)); else if (l.startsWith('vt ')) T.push(l.split(/\s+/).slice(1, 3).map(Number)); else if (l.startsWith('g ')) g = l.slice(2).trim();
  else if (l.startsWith('f ')) (G[g] ||= []).push(l.trim().split(/\s+/).slice(1).map((q) => q.split('/').slice(0, 2).map((a) => a - 1))); } }

// ---- 그림 펼침의 섬으로 부위를 가른다: 얼굴과 머리, 입안, 목
const par = T.map((_, i) => i), fd = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
for (const f of G.body) for (const q of f) par[fd(q[1])] = fd(f[0][1]);
const isl = new Map(); for (const f of G.body) { const k = fd(f[0][1]); if (!isl.has(k)) isl.set(k, []); isl.get(k).push(f); }
const top = (fs) => Math.max(...fs.flatMap((f) => f.map((q) => V[q[0]][1]))), byN = [...isl.values()].filter((f) => top(f) > 5.5).sort((a, b) => b.length - a.length);
const head = byN.find((f) => top(f) > 8.4), mouth = byN.find((f) => f.length === 398), sockets = byN.filter((f) => f.length === 293), torso = byN.find((f) => f.length === 3938);
const setOf = (fs) => new Set(fs.flatMap((f) => f.map((q) => q[0]))), H = setOf(head);
// 목: 머리 바로 아래 고리 몇 줄(옷깃 속까지)
const neck = []; { let edge = H; for (let k = 0; k < 7; k++) { const add = torso.filter((f) => !neck.includes(f) && f.some((q) => edge.has(q[0])) && f.every((q) => Math.abs(V[q[0]][0]) < 0.8)); neck.push(...add); edge = setOf(add); } }
// ---- 정점 다시 매기기. 그림 자리가 갈라지는 정점은 둘로 나눈다. kind 0 살갗, 1 입안, 2 이
const vid = [], uv = [], kind = [], map = new Map(), id = (q, k) => { const s = q[0] + '/' + (k ? k : q[1]); if (!map.has(s)) { map.set(s, vid.length); vid.push(q[0]); uv.push(T[q[1]] || [0, 0]); kind.push(k); } return map.get(s); };
const quads = [], put = (fs, k) => { for (const f of fs) quads.push(f.map((q) => id(q, k))); };
put(head, 0); const nHead = quads.length; put(neck, 0); const nSkin = quads.length; put(mouth, 1); const nMouth = quads.length; put([...G['helper-upper-teeth'], ...G['helper-lower-teeth']], 2);

// ---- 눈꺼풀 가장자리와 입술 안쪽 고리: 두 섬이 맞닿은 모서리를 차례로 잇는다
function loop(fsB, from) {
  const B = setOf(fsB), nb = new Map();
  for (const f of head) for (let i = 0; i < 4; i++) { const a = f[i][0], b = f[(i + 1) % 4][0]; if (B.has(a) && B.has(b) && fsB.some((g) => g.some((q) => q[0] === a) && g.some((q) => q[0] === b))) { (nb.get(a) || nb.set(a, []).get(a)).push(b); (nb.get(b) || nb.set(b, []).get(b)).push(a); } }
  let s = [...nb.keys()].reduce((p, q) => (from(V[q]) > from(V[p]) ? q : p)), out = [s], seen = new Set(out);
  for (;;) { const n = nb.get(out.at(-1)).find((q) => !seen.has(q) && (out.length > 1 || V[q][1] >= V[out[0]][1])) ?? nb.get(out.at(-1)).find((q) => !seen.has(q)); if (n === undefined) break; out.push(n); seen.add(n); }
  return out;
}
const first = new Map(); vid.forEach((v, i) => { if (!first.has(v) || kind[first.get(v)] > kind[i]) first.set(v, i); });
const loc = (a) => a.map((v) => first.get(v)), eyeL = sockets.find((f) => V[f[0][0][0]][0] > 0), eyeR = sockets.find((f) => V[f[0][0][0]][0] < 0);
// 바깥 눈꼬리에서 시작해 위 눈꺼풀을 지나 앞머리로, 아래로 돌아온다
const loops = { eyeL: loc(loop(eyeL, (p) => p[0])), eyeR: loc(loop(eyeR, (p) => -p[0])), lips: loc(loop(mouth, (p) => p[0])) };

// ---- 그림 자리 다시 펴기: 본디 자리에서 시작해, 눈·입·눈썹이 넓은 자리를 갖는 크기로 세모마다 늘이고 줄인다(늘어남과 줄어듦을 함께 벌하므로 뒤집히지 않는다)
function unfold() {
  const P = vid.map((v) => V[v]), n = P.length, Q = quads.slice(0, nHead), in0 = [...new Set(Q.flat())];
  const dist = (name) => { const d = new Map(); let fr = loops[name]; fr.forEach((v) => d.set(v, 0)); for (let k = 1; k < 16; k++) { const nx = []; for (const q of Q) if (q.some((v) => d.get(v) === k - 1)) for (const v of q) if (!d.has(v)) nx.push(v); nx.forEach((v) => d.set(v, k)); } return d; };
  const eL = dist('eyeL'), eR = dist('eyeR'), lp = dist('lips'), g = (x, a, b) => { const t = Math.min(1, Math.max(0, (b - x) / (b - a))); return t * t * (3 - 2 * t); };
  const dens = P.map((p, i) => { const [x, y, z] = p, e = Math.min(eL.get(i) ?? 99, eR.get(i) ?? 99), l = lp.get(i) ?? 99, front = g(-z, -0.75, 0.1) * g(Math.abs(x), 0.6, 0.85) * g(-y, -6.5, -6.2); return 0.2 + 0.7 * front + 1.7 * g(e, 5, 13) + 0.7 * g(l, 6, 12) + 0.8 * g(Math.abs(y - 7.5), 0.1, 0.25) * g(Math.abs(Math.abs(x) - 0.3), 0.18, 0.3) * front; });
  const sgn = Math.sign(in0.reduce((s, i) => s + (uv[i][1] - 0.4836) * P[i][0], 0)), NV = n + 3, X = new Float64Array(NV), Y = new Float64Array(NV); for (const i of in0) { X[i] = (uv[i][1] - 0.4836) * sgn; Y[i] = uv[i][0] - 0.82; }
  const T = []; for (const q of Q) for (const t of [[0, 1, 2], [0, 2, 3]]) { const [a, b, c] = t.map((k) => q[k]), k = (dens[a] + dens[b] + dens[c]) / 3, u = P[b].map((v, m) => (v - P[a][m]) * k), w = P[c].map((v, m) => (v - P[a][m]) * k), l = Math.hypot(...u) || 1e-6, wx = (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / l, wy = Math.sqrt(Math.max(1e-10, w[0] ** 2 + w[1] ** 2 + w[2] ** 2 - wx * wx)); T.push([a, b, c, l, wx, Math.max(wy, l * 0.08), 1]); }
  // 눈과 입의 구멍도 가운데 점을 두고 메워, 위아래 가장자리가 서로 넘나들지 않게 한다
  ['lips', 'eyeL', 'eyeR'].forEach((name, h) => { const lp2 = loops[name], m = lp2.length, o = n + h, w = Math.abs(P[lp2[0]][0] - P[lp2[m >> 1]][0]) / 2 * dens[lp2[0]] * (h ? 0.7 : 1), b = w * (h ? 0.3 : 0.12), at = (i) => { const a = (i / m) * Math.PI * 2; return [w * Math.cos(a), b * Math.sin(a)]; }; for (const v of lp2) { X[o] += X[v] / m; Y[o] += Y[v] / m; } in0.push(o); for (let i = 0; i < m; i++) { const u = at(i), v = at(i + 1), l = Math.hypot(...u), wx = (u[0] * v[0] + u[1] * v[1]) / l; T.push([o, lp2[i], lp2[(i + 1) % m], l, wx, Math.abs(u[0] * v[1] - u[1] * v[0]) / l, 0.3]); } });
  const sOf = (t) => Math.sign((X[t[1]] - X[t[0]]) * (Y[t[2]] - Y[t[0]]) - (X[t[2]] - X[t[0]]) * (Y[t[1]] - Y[t[0]])), main = Math.sign(T.filter((t) => t[6] === 1).reduce((s, t) => s + sOf(t), 0)); { const hole = T.filter((t) => t[6] !== 1); if (Math.sign(hole.reduce((s, t) => s + sOf(t), 0)) !== main) for (const t of hole) { [t[1], t[2]] = [t[2], t[1]]; const l = Math.hypot(t[4], t[5]), h = (t[3] * t[5]) / l, wx = (t[3] * t[4]) / l; t[3] = l; t[4] = wx; t[5] = h; } }
  const s0 = Math.sign(T.reduce((s, [a, b, c]) => s + Math.sign((X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a])), 0)); if (s0 < 0) for (const t of T) { [t[1], t[2]] = [t[2], t[1]]; const l = Math.hypot(t[4], t[5]), h = (t[3] * t[5]) / l, wx = (t[3] * t[4]) / l; t[3] = l; t[4] = wx; t[5] = h; }
  let a0 = 0, a1 = 0; for (const [a, b, c, l, , h] of T) { a0 += Math.abs((X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a])); a1 += l * h; } const k0 = Math.sqrt(a1 / a0); for (const i of in0) { X[i] *= k0; Y[i] *= k0; }
  // 왼쪽과 오른쪽이 똑같게: 정점마다 맞은편 짝
  const twin = new Int32Array(NV); twin[n] = n; twin[n + 1] = n + 2; twin[n + 2] = n + 1; for (const i of in0) if (i < n) { let b = i, bd = 9; for (const j of in0) if (j < n) { const d = Math.abs(P[i][0] + P[j][0]) + Math.abs(P[i][1] - P[j][1]) + Math.abs(P[i][2] - P[j][2]) + 0.2 * (Math.abs(X[i] + X[j]) + Math.abs(Y[i] - Y[j])); if (d < bd) { bd = d; b = j; } } twin[i] = b; } console.log('짝', in0.filter((i) => twin[twin[i]] === i).length, in0.length);
  const N = T.length, gx = new Float64Array(NV), gy = new Float64Array(NV), mx = new Float64Array(NV), my = new Float64Array(NV), vv = new Float64Array(NV), ox = new Float64Array(NV), oy = new Float64Array(NV), det = ([a, b, c]) => (X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a]), IT = 5200; let bad = T.filter((t) => det(t) <= 0).length; console.log('처음 뒤집힘', bad);
  for (let it = 1; it <= IT; it++) {
    gx.fill(0); gy.fill(0); let E = 0;
    for (let q = 0; q < N; q++) {
      const [a, b, c, l, wx, h, ww] = T[q], ex = X[b] - X[a], ey = Y[b] - Y[a], fx = X[c] - X[a], fy = Y[c] - Y[a], f0 = ex / l, f1 = ey / l, f2 = (fx - (wx / l) * ex) / h, f3 = (fy - (wx / l) * ey) / h, J = Math.max(0.02, f0 * f3 - f1 * f2), s = f0 * f0 + f1 * f1 + f2 * f2 + f3 * f3, A = (l * h * 0.5 + 1e-5) * ww, k = A * (2 + 2 / (J * J)), m = (-2 * A * s) / (J * J * J); E += A * s * (1 + 1 / (J * J));
      const g0 = k * f0 + m * f3, g1 = k * f1 - m * f2, g2 = k * f2 - m * f1, g3 = k * f3 + m * f0, cx = g2 / h, cy = g3 / h, bx = g0 / l - (cx * wx) / l, by = g1 / l - (cy * wx) / l; gx[b] += bx; gy[b] += by; gx[c] += cx; gy[c] += cy; gx[a] -= bx + cx; gy[a] -= by + cy;
    }
    const lr = 0.012 * (it < 400 ? 0.4 + it / 666 : 1) * (1 - it / IT) ** 0.7 + 2e-5; for (const i of in0) { ox[i] = X[i]; oy[i] = Y[i]; mx[i] = mx[i] * 0.9 + gx[i] * 0.1; my[i] = my[i] * 0.9 + gy[i] * 0.1; vv[i] = vv[i] * 0.99 + (gx[i] ** 2 + gy[i] ** 2) * 0.01; const r = (lr * 0.35) / (Math.sqrt(vv[i]) + 1e-9); X[i] -= mx[i] * r; Y[i] -= my[i] * r; }
    for (const i of in0) { const j = twin[i]; if (j >= i && twin[j] === i) { const x = (X[i] - X[j]) / 2, y = (Y[i] + Y[j]) / 2; X[i] = x; X[j] = -x; Y[i] = Y[j] = y; } }
    for (let k = 0; k < 6; k++) { let c = 0; for (let q = 0; q < N; q++) if (det(T[q]) < T[q][3] * T[q][5] * 0.01) { c++; for (const v of T[q].slice(0, 3)) { X[v] = (X[v] + ox[v]) / 2; Y[v] = (Y[v] + oy[v]) / 2; } } if (!c) break; }
    if (it % 1300 === 0) console.log('펴기', it, E.toFixed(2));
  }
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const i of in0) { x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); y0 = Math.min(y0, Y[i]); y1 = Math.max(y1, Y[i]); } console.log('너비 높이', (x1 - x0).toFixed(2), (y1 - y0).toFixed(2), '뒤집힘', T.filter((t) => det(t) <= 0).length);
  for (const i of in0) if (i < n) uv[i] = [0.004 + (0.992 * (X[i] - x0)) / (x1 - x0), 0.004 + (0.992 * (Y[i] - y0)) / (y1 - y0)];
}
unfold();

// ---- 변형
const TD = (f) => { const m = new Map(); for (const l of rd('targets/' + f + '.target').split('\n')) { if (!l || l[0] === '#') continue; const [i, x, y, z] = l.trim().split(/\s+/).map(Number); m.set(i, [x || 0, y || 0, z || 0]); } return m; };
const sum = (...a) => { const m = new Map(); for (const [t, k] of a) for (const [i, d] of t) { const o = m.get(i) || [0, 0, 0]; m.set(i, [o[0] + d[0] * k, o[1] + d[1] * k, o[2] + d[2] * k]); } return m; };
const both = (f) => sum([TD(f.replace('*', 'l')), 1], [TD(f.replace('*', 'r')), 1]);
const eyeBox = ['l', 'r'].map((s) => [...setOf(G[`helper-${s}-eye`])]);
const eyeOf = (P) => eyeBox.map((ids) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const i of ids) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], P(i)[a]); hi[a] = Math.max(hi[a], P(i)[a]); } return [...lo.map((v, a) => (v + hi[a]) / 2), (hi[0] - lo[0] + hi[1] - lo[1]) / 4]; });
// 키가 달라지며 머리가 통째로 오르내린 만큼은 뺀다(머리 정점의 평균이 제자리에 있게)
const MID = [...H].reduce((a, i) => a.map((v, k) => v + V[i][k] / H.size), [0, 0, 0]);
const still = (m, home) => { const c = [0, 0, 0]; for (const i of H) { const d = m.get(i); if (d) for (let a = 0; a < 3; a++) c[a] += d[a] / H.size; } if (home) c.forEach((v, a) => { c[a] = v + MID[a]; }); const o = new Map(); for (let i = 0; i < V.length; i++) { const d = m.get(i) || [0, 0, 0]; o.set(i, d.map((v, a) => v - c[a])); } return o; };
const base = {}; for (const [q, s] of [['f', 'female'], ['m', 'male']]) base[q] = still(sum([TD(`macrodetails/asian-${s}-young`), 1], [TD(`macrodetails/universal-${s}-young-averagemuscle-averageweight`), 1]), true);
const posOf = (m) => (i) => { const d = m.get(i); return d ? V[i].map((v, a) => v + d[a]) : V[i]; };
const M = [];           // { id, t: 변형 }
const pair = (id, f, a, b) => { const g = f.includes('*') ? both : TD; if (a) M.push({ id: id + '-', t: g(f + a) }); if (b) M.push({ id: id + '+', t: g(f + b) }); };
const di = ['-decr', '-incr'];
for (const [i, f, a, b] of [
  ['age', 'head/head-age', ...di], ['hAng', 'head/head-angle', '-in', '-out'], ['hBack', 'head/head-back-scale-depth', ...di], ['hFat', 'head/head-fat', ...di], ['hDep', 'head/head-scale-depth', ...di], ['hWid', 'head/head-scale-horiz', ...di], ['hHei', 'head/head-scale-vert', ...di],
  ['oval', 'head/head-oval', '', null], ['round', 'head/head-round', '', null], ['square', 'head/head-square', '', null], ['rect', 'head/head-rectangular', '', null], ['tri', 'head/head-triangular', '', null], ['inv', 'head/head-invertedtriangular', '', null], ['dia', 'head/head-diamond', '', null],
  ['fNub', 'forehead/forehead-nubian', ...di], ['fHei', 'forehead/forehead-scale-vert', ...di], ['fTem', 'forehead/forehead-temple', ...di], ['fOut', 'forehead/forehead-trans', '-backward', '-forward'],
  ['bAng', 'eyebrows/eyebrows-angle', '-down', '-up'], ['bOut', 'eyebrows/eyebrows-trans', '-backward', '-forward'], ['bHei', 'eyebrows/eyebrows-trans', '-down', '-up'],
  ['nkDbl', 'neck/neck-double', ...di],
  ['eBag', 'eyes/*-eye-bag', ...di], ['eBagH', 'eyes/*-eye-bag-height', ...di], ['eBagO', 'eyes/*-eye-bag', '-in', '-out'], ['eC1', 'eyes/*-eye-corner1', '-down', '-up'], ['eC2', 'eyes/*-eye-corner2', '-down', '-up'], ['eEpi', 'eyes/*-eye-epicanthus', '-in', '-out'],
  ['eFoA', 'eyes/*-eye-eyefold-angle', '-down', '-up'], ['eFoC', 'eyes/*-eye-eyefold', '-concave', '-convex'], ['eFoH', 'eyes/*-eye-eyefold', '-down', '-up'], ['eH1', 'eyes/*-eye-height1', ...di], ['eH2', 'eyes/*-eye-height2', ...di], ['eH3', 'eyes/*-eye-height3', ...di],
  ['eP1', 'eyes/*-eye-push1', '-in', '-out'], ['eP2', 'eyes/*-eye-push2', '-in', '-out'], ['eS', 'eyes/*-eye-scale', ...di], ['eX', 'eyes/*-eye-trans', '-in', '-out'], ['eY', 'eyes/*-eye-trans', '-down', '-up'],
  ['nBase', 'nose/nose-base', '-down', '-up'], ['nComp', 'nose/nose-compression', '-compress', '-uncompress'], ['nCur', 'nose/nose-curve', '-concave', '-convex'], ['nFla', 'nose/nose-flaring', ...di], ['nGre', 'nose/nose-greek', ...di], ['nHum', 'nose/nose-hump', ...di], ['nNoA', 'nose/nose-nostrils-angle', '-down', '-up'], ['nNoW', 'nose/nose-nostrils-width', ...di],
  ['nTipY', 'nose/nose-point', '-down', '-up'], ['nTipW', 'nose/nose-point-width', ...di], ['nDep', 'nose/nose-scale-depth', ...di], ['nWid', 'nose/nose-scale-horiz', ...di], ['nHei', 'nose/nose-scale-vert', ...di], ['nSep', 'nose/nose-septumangle', ...di], ['nZ', 'nose/nose-trans', '-backward', '-forward'], ['nY', 'nose/nose-trans', '-down', '-up'], ['nVol', 'nose/nose-volume', ...di], ['nW1', 'nose/nose-width1', ...di], ['nW2', 'nose/nose-width2', ...di], ['nW3', 'nose/nose-width3', ...di],
  ['mAng', 'mouth/mouth-angles', '-down', '-up'], ['mCup', 'mouth/mouth-cupidsbow', ...di], ['mCupW', 'mouth/mouth-cupidsbow-width', ...di], ['mDim', 'mouth/mouth-dimples', '-in', '-out'], ['mLau', 'mouth/mouth-laugh-lines', '-in', '-out'], ['mLoE', 'mouth/mouth-lowerlip-ext', '-down', '-up'], ['mLoH', 'mouth/mouth-lowerlip-height', ...di], ['mLoM', 'mouth/mouth-lowerlip-middle', '-down', '-up'], ['mLoV', 'mouth/mouth-lowerlip-volume', ...di], ['mLoW', 'mouth/mouth-lowerlip-width', ...di],
  ['mPhi', 'mouth/mouth-philtrum-volume', ...di], ['mDep', 'mouth/mouth-scale-depth', ...di], ['mWid', 'mouth/mouth-scale-horiz', ...di], ['mHei', 'mouth/mouth-scale-vert', ...di], ['mZ', 'mouth/mouth-trans', '-backward', '-forward'], ['mY', 'mouth/mouth-trans', '-down', '-up'], ['mUpE', 'mouth/mouth-upperlip-ext', '-down', '-up'], ['mUpH', 'mouth/mouth-upperlip-height', ...di], ['mUpM', 'mouth/mouth-upperlip-middle', '-down', '-up'], ['mUpV', 'mouth/mouth-upperlip-volume', ...di], ['mUpW', 'mouth/mouth-upperlip-width', ...di],
  ['rFla', 'ears/*-ear-flap', ...di], ['rLob', 'ears/*-ear-lobe', ...di], ['rRot', 'ears/*-ear-rot', '-backward', '-forward'], ['rS', 'ears/*-ear-scale', ...di], ['rHei', 'ears/*-ear-scale-vert', ...di], ['rWin', 'ears/*-ear-wing', ...di], ['rPoi', 'ears/*-ear-shape-pointed', '', null], ['rY', 'ears/*-ear-trans', '-down', '-up'],
  ['cBon', 'chin/chin-bones', ...di], ['cCle', 'chin/chin-cleft', ...di], ['cHei', 'chin/chin-height', ...di], ['cJaw', 'chin/chin-jaw-drop', ...di], ['cPrg', 'chin/chin-prognathism', ...di], ['cPrm', 'chin/chin-prominent', ...di], ['cTri', 'chin/chin-triangle', '', null], ['cWid', 'chin/chin-width', ...di],
  ['kBon', 'cheek/*-cheek-bones', ...di], ['kInn', 'cheek/*-cheek-inner', ...di], ['kY', 'cheek/*-cheek-trans', '-down', '-up'], ['kVol', 'cheek/*-cheek-volume', ...di],
]) if (b === null) { M.push({ id: i + '+', t: (f.includes('*') ? both : TD)(f) }); } else pair(i, f, a, b);
// 좌우가 다른 얼굴
for (const [i, f] of [['aBro', 'asym-brown-1'], ['aEyY', 'asym-eye-1'], ['aEyS', 'asym-eye-4'], ['aChk', 'asym-cheek-1'], ['aJaw', 'asym-jaw-1'], ['aMou', 'asym-mouth-1'], ['aNos', 'asym-nose-1'], ['aEar', 'asym-ear-1']]) pair(i, 'asym/' + f, '-l', '-r');
// 나이·살집·골격: 성별마다 따로
for (const [q, s] of [['f', 'female'], ['m', 'male']]) {
  const u = (a, m, w) => TD(`macrodetails/universal-${s}-${a}-${m}muscle-${w}weight`), A = u('young', 'average', 'average');
  M.push({ id: 'old+' + q, t: still(sum([TD(`macrodetails/asian-${s}-old`), 1], [TD(`macrodetails/asian-${s}-young`), -1], [u('old', 'average', 'average'), 1], [A, -1])) });
  M.push({ id: 'fat+' + q, t: still(sum([u('young', 'average', 'max'), 1], [A, -1])) }, { id: 'fat-' + q, t: still(sum([u('young', 'average', 'min'), 1], [A, -1])) }, { id: 'mus+' + q, t: still(sum([u('young', 'max', 'average'), 1], [A, -1])) });
  for (const [r, n] of [['wes+', 'caucasian'], ['sou+', 'african']]) M.push({ id: r + q, t: still(sum([TD(`macrodetails/${n}-${s}-young`), 1], [TD(`macrodetails/asian-${s}-young`), -1])) });
}
// 표정
for (const [i, f] of [['xShutL', 'eye-left-closure'], ['xShutR', 'eye-right-closure'], ['xSlitL', 'eye-left-slit'], ['xSlitR', 'eye-right-slit'], ['xWideL', 'eye-left-opened-up'], ['xWideR', 'eye-right-opened-up'], ['xBrDnL', 'eyebrows-left-down'], ['xBrDnR', 'eyebrows-right-down'], ['xBrInL', 'eyebrows-left-inner-up'], ['xBrInR', 'eyebrows-right-inner-up'], ['xBrUpL', 'eyebrows-left-up'], ['xBrUpR', 'eyebrows-right-up'],
  ['xOpen', 'mouth-open'], ['xSmile', 'mouth-corner-puller'], ['xSad', 'mouth-depression'], ['xGrin', 'mouth-elevation'], ['xPart', 'mouth-parling'], ['xPurse', 'mouth-pursing'], ['xRetr', 'mouth-retraction'], ['xPress', 'mouth-compression'], ['xFlareL', 'nose-left-elevation'], ['xFlareR', 'nose-right-elevation']]) M.push({ id: i, t: TD('expression/units/asian/' + f) });

// ---- 담기: 머리글(JSON) 길이 4바이트, 머리글, 그 뒤로 배열을 차례로(각각 4바이트에 맞춘다)
const parts = []; let at = 0; const push = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), o = at, pad = (4 - (b.length % 4)) % 4; parts.push(b, Buffer.alloc(pad)); at += b.length + pad; return [o, a.length]; };
const n = vid.length, PS = 4000, pos = (m) => { const P = posOf(m), a = new Int16Array(n * 3); for (let i = 0; i < n; i++) P(vid[i]).forEach((v, k) => { a[i * 3 + k] = Math.round(v * PS); }); return a; };
// 그늘: 정점마다 둘레가 얼마나 막혔는가(콧구멍, 눈꺼풀 주름, 입술 사이, 귓속, 턱 밑)
function shadeOf(m, q) {
  const keep = process.env.AO && path.join(process.env.AO, `ao-${q}.bin`); if (keep && fs.existsSync(keep)) return new Uint8Array(fs.readFileSync(keep));
  const P = vid.map(posOf(m)), eye = eyeOf(posOf(m)), N = P.map(() => [0, 0, 0]), rep = vid.map((v) => vid.indexOf(v)), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const tri = []; for (const q of quads.slice(0, nMouth)) { const c = cr(sub(P[q[2]], P[q[0]]), sub(P[q[3]], P[q[1]])); for (const i of q) c.forEach((v, a) => { N[rep[i]][a] += v; }); for (const t of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) tri.push({ a: P[t[0]], e: sub(P[t[1]], P[t[0]]), f: sub(P[t[2]], P[t[0]]), v: t.map((i) => rep[i]) }); }
  const RAY = 128, FAR = 0.55, dirs = Array.from({ length: RAY }, (_, i) => { const u = (i + 0.5) / RAY, r = Math.sqrt(u), a = i * 2.39996; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]; }), out = new Uint8Array(P.length);
  P.forEach((p, i) => {
    if (rep[i] !== i) { out[i] = out[rep[i]]; return; }
    const l = Math.hypot(...N[i]) || 1, n = N[i].map((v) => v / l), t = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], x0 = cr(t, n), xl = Math.hypot(...x0), x = x0.map((v) => v / xl), y = cr(n, x), o = p.map((v, a) => v + n[a] * 0.004), near = tri.filter((q) => !q.v.includes(i) && Math.abs(q.a[0] - p[0]) < FAR + 0.2 && Math.abs(q.a[1] - p[1]) < FAR + 0.2 && Math.abs(q.a[2] - p[2]) < FAR + 0.2 && dt(sub(q.a, p), n) > -0.12); let open = 0;
    for (const d0 of dirs) {
      const d = [0, 1, 2].map((a) => x[a] * d0[0] + y[a] * d0[1] + n[a] * d0[2]); let hit = 1;
      for (const e of [0, 4]) { const c = sub(eye.slice(e, e + 3), o), b = dt(c, d), q = dt(c, c) - b * b, r2 = eye[e + 3] ** 2; if (b > 0 && q < r2 && b - Math.sqrt(r2 - q) > 0) hit = Math.min(hit, 0.45); }
      for (const q of near) { const h = cr(d, q.f), a = dt(q.e, h); if (Math.abs(a) < 1e-9) continue; const s = sub(o, q.a), u = dt(s, h) / a; if (u < 0 || u > 1) continue; const k = cr(s, q.e), v = dt(d, k) / a; if (v < 0 || u + v > 1) continue; const z = dt(q.f, k) / a; if (z > 0.0008 && z < FAR) { hit = Math.min(hit, (z / FAR) ** 0.8); if (hit < 0.02) break; } }
      open += hit;
    }
    out[i] = Math.round((open / RAY) * 255);
  });
  if (keep) fs.writeFileSync(keep, out);
  return out;
}
const meta = { n, ps: PS, quads: [nHead, nSkin, nMouth, quads.length], loops, base: {}, eye: {}, ao: {}, morphs: {} };
for (const q in base) { meta.base[q] = push(pos(base[q])); meta.eye[q] = eyeOf(posOf(base[q])).flat().map((v) => +v.toFixed(4)); meta.ao[q] = push(shadeOf(base[q], q)); }
meta.uv = push(Uint16Array.from(uv.flat().map((v) => Math.round(Math.min(1, Math.max(0, v)) * 65535)))); meta.kind = push(Uint8Array.from(kind)); meta.idx = push(Uint16Array.from(quads.flat()));
{ // 같은 자리의 갈라진 정점(법선을 함께 셈할 짝)
  const w = Uint16Array.from(vid.map((v) => vid.indexOf(v))); meta.weld = push(w); }
// 멀리서 볼 때 쓰는 성긴 면(정점은 그대로, 면 차례만 추린다)
if (process.env.MESHOPT) {
  const { MeshoptSimplifier: Z } = await import(process.env.MESHOPT); await Z.ready; const P = Float32Array.from(vid.map(posOf(base.f)).flat()), tri = Uint32Array.from(quads.slice(0, nSkin).flatMap((q) => [q[0], q[1], q[2], q[0], q[2], q[3]])), at2 = Float32Array.from(uv.flat());
  meta.low = [2600, 760].map((t) => { const [ix, e] = Z.simplifyWithAttributes(tri, P, 3, at2, 2, [0.6, 0.6], null, t * 3, 0.2, ['Prune']); console.log('성긴 면', ix.length / 3, '어긋남', e.toFixed(4)); return push(Uint16Array.from(ix)); });
}
let tot = 0;
for (const { id, t } of M) {
  const ix = [], dl = []; let mx = 1e-6; for (let i = 0; i < n; i++) { const d = t.get(vid[i]); if (d && Math.hypot(...d) > 0.0016) { ix.push(i); dl.push(...d); for (const v of d) mx = Math.max(mx, Math.abs(v)); } }
  const s = mx / 127, e0 = eyeOf(posOf(base.f)), e1 = eyeOf(posOf(sum([base.f, 1], [t, 1]))), eye = e1.flat().map((v, i) => +(v - e0.flat()[i]).toFixed(4)), o = { i: push(Uint16Array.from(ix)), d: push(Int8Array.from(dl.map((v) => Math.round(v / s)))), s: +s.toPrecision(5) };
  if (eye.some((v) => Math.abs(v) > 0.0008)) o.e = eye; meta.morphs[id] = o; tot += ix.length;
}
const hd = Buffer.from(JSON.stringify(meta)), pad = Buffer.alloc((4 - (hd.length % 4)) % 4, 32), len = Buffer.alloc(4); len.writeUInt32LE(hd.length + pad.length);
fs.writeFileSync(OUT, Buffer.concat([len, hd, pad, ...parts])); console.log('점', n, '면', meta.quads, '변형', M.length, '평균 점', Math.round(tot / M.length), 'KB', (at / 1024) | 0, '고리', loops.eyeL.length, loops.eyeR.length, loops.lips.length, '눈', meta.eye.f);
