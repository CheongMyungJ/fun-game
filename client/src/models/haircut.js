// 만화풍 머리 모양을 늘리는 가위질. 표본의 가닥(toonhair.js)을 자르고 돌리고 말아 새 모양을 엮고, 모자라는 가닥은 손으로 빚는다(lay).
//   CUTS[이름] = { own 앞머리까지 모양에 들어 있는가, swept 이마를 드러내는가, ears 귀가 드러나는가, fade(a) 옆을 짧게 민 높이(도, a 는 방위각의 크기), stub 민 자리의 짙기, make(k) }
//   k: { H 표본의 한 부위를 입힌다, lay 손으로 빚은 가닥, up 부풀기, cutAt 가닥을 어느 높이에서 자르는 비율, …머리 상태 }
const PI = Math.PI, D = 180 / PI, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const rnd = (n) => { let s = n * 7919 + 13; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

// ---- 자리 손질(put 의 bend): c 는 머리 가운데에서 잰 자리, t 는 뿌리 0 ~ 끝 1, q 는 그 자리 머리통까지의 거리
const el = (c) => Math.asin(clamp(c[1] / (Math.hypot(...c) || 1), -1, 1)) * D;
const mix2 = (...f) => (c, t, q) => { for (const g of f) g?.(c, t, q); };
// 끝을 밖으로(+) 또는 목 쪽으로(-) 말기
const flick = (k, from = 0.62, rise = 0) => (c, t, q) => { const u = smooth((t - from) / (1 - from)); const s = 1 + k * u; c[0] *= s; c[2] *= s; c[1] += rise * u * q; };
// 머리통에 붙이기: 겉에 뜬 만큼을 k 배로
const hug = (k, from = 0) => (c, t, q) => { const l = Math.hypot(...c) || 1, h = l / q, e = 1 + (h - 1) * lerp(1, k, smooth((t - from) * 4)); for (let a = 0; a < 3; a++) c[a] *= e / h; };
// 한쪽으로 쓸기(도). 내려올수록 더 돈다
const sweep = (deg) => (c, t) => { const a = (deg / D) * smooth(t * 1.2), cs = Math.cos(a), sn = Math.sin(a), x = c[0]; c[0] = x * cs + c[2] * sn; c[2] = c[2] * cs - x * sn; };
// 목덜미로 내려오는 짧은 머리는 끝을 목 쪽으로 오므린다
const nape = (c, t) => { const l = Math.hypot(...c), b = Math.max(0, -c[2] / l), k = 1 - 0.3 * smooth((-Math.asin(c[1] / l) * D - 14) / 34) * b * t; c[0] *= k; c[2] *= k; };
// 귀 뒤로 넘기기: 옆에서 앞으로 나온 가닥을 귀 뒤로 돌린다
const tuck = (c, t) => { const l = Math.hypot(c[0], c[2]), a = Math.atan2(c[0], c[2]), b = Math.abs(a) * D, n = lerp(b, Math.max(b, 112), smooth(t * 1.6 - 0.2)) / D; c[0] = Math.sin(n) * l * Math.sign(a); c[2] = Math.cos(n) * l; };

// ---- 자주 쓰는 묶음
// 짧은 옆과 뒤: 표본의 뒤통수 가닥을 높이 e 에서 자른다
const crown = (k, p = {}) => { if (!k.cap) k.H('shag', 'top', { puff: k.V, ...p }); };
const round = (k, e, p = {}, only) => k.H('shag', 'back', { puff: k.V, only, ...p, each: (s) => ({ len: k.cutAt(s, e) * (p.len || 1), ...(p.each?.(s) || null) }) });
// 짧게 선 가닥: 머리통에서 dir 쪽으로 솟는다. list = [[방위각, 고도, 길이, 눕는 방위각, 눕는 정도]]
const tuft = (k, a, e, l, lean = 0, tilt = 0, w = 0.1, o = {}) => k.lay([[a, e, 1.03], [a + lean * 0.35, e + tilt * 0.35, 1.05 + l * 0.6], [a + lean, e + tilt, 1.06 + l]], w, { n: 6, seg: 6, th: 0.075, v0: 0.1, soft: 0.5, ...o });
// 온 머리를 고루 덮는 자리들
const dots = (n, lo, hi = 90) => { const out = [], g = PI * (3 - Math.sqrt(5)), y0 = Math.sin(lo / D), y1 = Math.sin(hi / D); for (let i = 0; i < n; i++) out.push([((i * g * D + 540) % 360) - 180, Math.asin(lerp(y1, y0, (i + 0.5) / n)) * D]); return out; };

const dir = (a, e) => [Math.sin(a / D) * Math.cos(e / D), Math.sin(e / D), Math.cos(a / D) * Math.cos(e / D)];
// 빗은 가닥: A 에서 Z 까지 머리통을 타고 곧장 간다. lift 가운데서 뜨는 높이, end 끝이 뜬 높이
const comb = (k, A, Z, w, o = {}) => {
  const a = dir(...A), z = dir(...Z), g = Math.acos(clamp(a[0] * z[0] + a[1] * z[1] + a[2] * z[2], -1, 1)), lift = o.lift ?? 0.12, n = o.pts || 6; if (g < 0.05) return;
  k.lay(Array.from({ length: n }, (_, m) => { const t = m / (n - 1), s0 = Math.sin((1 - t) * g) / Math.sin(g), s1 = Math.sin(t * g) / Math.sin(g), v = a.map((c, i) => c * s0 + z[i] * s1), h = Math.sin(PI * Math.pow(t, o.peak ?? 0.75)); return [Math.atan2(v[0], v[2]) * D, Math.asin(clamp(v[1], -1, 1)) * D, (o.root ?? 1.0) + lift * h + (o.end ?? 0.07) * smooth(t * 2)]; }), w, { n: 12, seg: 7, th: 0.075, v0: 0, v1: 0.95, ...o });
};
// 두 자리를 거쳐 빗은 가닥(정수리를 넘어 반대편까지)
const comb2 = (k, A, M, Z, w, o = {}) => { const p = [dir(...A), dir(...M), dir(...Z)], N = o.pts || 9, arc = (a, z, t) => { const g = Math.acos(clamp(a[0] * z[0] + a[1] * z[1] + a[2] * z[2], -1, 1)) || 1e-3, s0 = Math.sin((1 - t) * g) / Math.sin(g), s1 = Math.sin(t * g) / Math.sin(g); return a.map((c, i) => c * s0 + z[i] * s1); }; k.lay(Array.from({ length: N }, (_, m) => { const t = m / (N - 1), f = t * 2, v = f < 1 ? arc(p[0], p[1], f) : arc(p[1], p[2], f - 1); return [Math.atan2(v[0], v[2]) * D, Math.asin(clamp(v[1], -1, 1)) * D, (o.root ?? 1) + (o.lift ?? 0.12) * Math.sin(PI * Math.pow(t, o.peak ?? 0.6)) + (o.end ?? 0.08) * smooth(t * 2.4)]; }), w, { n: 16, seg: 7, th: 0.075, v0: 0, v1: 0.95, ...o }); };
// 이마선에서 세워 옆으로 넘기기: p 가르마 자리(도), lift 앞을 세운 높이
const over = (k, p, lift, zl = [-128, 16], zr = [128, 8]) => { const N = 19; for (let r = 0; r < 2; r++) for (let i = 0; i < N - r * 4; i++) { const n = N - r * 4, a = ((i + 0.5) / n - 0.5) * (136 - r * 24), left = a < p, j = ((i * 7) % 5) / 4 - 0.5, near = Math.exp(-(((a - p * 0.4) / 34) ** 2)); comb(k, [a, k.line(Math.abs(a)) + r * 17 + j * 2], left ? [zl[0] + a * 0.35, zl[1] + r * 20 + j * 8] : [zr[0] + (a - p) * 0.35, zr[1] + r * 20 + j * 8], 0.17, { lift: (left ? 0.1 + lift * near : 0.1 + lift * 0.35 * near) * k.V, peak: left ? 0.5 : 0.7, end: 0.09 + ((i * 3) % 4) * 0.012 }); } };
// 고리로 말린 짧은 곱슬: n 자리에 반지름 q 의 용수철
const rings = (k, n, lo, hi, q, o = {}) => { const r = rnd(11), R = k.R; for (const [a, e] of dots(n, lo, hi)) { const front = Math.abs(a) < 86; if (front && e < k.line(Math.abs(a)) + (o.low ?? -9)) continue; if (Math.abs(a) < 104 && Math.abs(a) >= 60 && e < -6) continue; k.coil(a, e, q * (0.82 + 0.4 * r()), r() * 7, r() > 0.5 ? 1 : -1); } };

// 뒤통수까지 빗어 모으기: 머리 밑선에서 묶는 자리 Z 까지. from: 모으기 시작하는 방위각(그보다 앞은 남긴다)
const gather = (k, Z, from = 0, o = {}) => { const L0 = [[34, 66], [52, 50], [70, 36], [83, 6], [94, -6], [106, -13], [116, -23], [127, -31], [142, -37], [159, -38], [174, -38]]; for (const x of [1, -1]) for (const [i, [a, e]] of L0.entries()) { if (a < from || e < (o.low ?? -90)) continue; comb(k, [x * a, e], Z, 0.2, { root: 1.02, lift: 0.03, end: 0.075 + (i % 2) * 0.012, th: 0.06, v0: 0.06, v1: 0.5, n: 9, ...o }); } };
// 이마에서 넘겨 모으기(앞머리를 넘긴 모양)
const sweptUp = (k, Z, o = {}) => { for (let i = 0; i < 13; i++) { const a = (i - 6) * 12.4; comb(k, [a, k.line(Math.abs(a)) - 1], Z, 0.17, { root: 1.0, lift: 0.07, end: 0.08 + (i % 2) * 0.012, v1: 0.6, ...o }); } };
// 틀어 올린 타래: 머리통의 (a, e)에 반지름 r 로 가닥을 꼬아 감는다
const bun = (k, a, e, r, o = {}) => {
  const u = dir(a, e), t1 = [Math.cos(a / D), 0, -Math.sin(a / D)], t2 = [u[1] * t1[2] - u[2] * t1[1], u[2] * t1[0] - u[0] * t1[2], u[0] * t1[1] - u[1] * t1[0]], q = k.R * r, d = k.at(a, e, 1.06 + r * (o.out ?? 0.62)), n = 5;
  k.B.orb(q * 0.62, k.hairC, { bone: 'head', pos: d }, 12, 9);
  for (let i = 0; i < n; i++) k.strand(Array.from({ length: 22 }, (_, m) => { const f = (m / 21) * PI * 2 * 1.04 + i * 1.26, g = f * 1.5 + (i / n) * PI * 2, rr = q * (0.62 + 0.27 * Math.cos(g)), h = q * 0.32 * Math.sin(g); return { p: d.map((v, x) => v + (t1[x] * Math.cos(f) + t2[x] * Math.sin(f)) * rr + u[x] * h), r: q * (o.th ?? 0.3) }; }), u, i * 0.19);
};
// 댕기 매듭: 머리통의 (a, e)에 나비 모양으로 맨 끈
const bow = (k, a, e, r, tail = 1.3) => {
  const u = dir(a, e), t1 = [Math.cos(a / D), 0, -Math.sin(a / D)], d = k.at(a, e, 1.17), q = k.R * r, P = (x, y, z) => d.map((v, i) => v + t1[i] * x * q + u[i] * z * q + (i === 1 ? y * q : 0));
  for (const s of [1, -1]) { k.band([[0, 0, 0], [0.45, 0.34, 0.16], [0.95, 0.42, 0.12], [1.12, 0.05, 0.06], [0.85, -0.2, 0.02], [0.4, -0.12, 0.02], [0, 0, 0]].map(([x, y, z]) => P(s * x, y, z)), [0.05, 0.17, 0.25, 0.25, 0.2, 0.12, 0.05].map((v) => v * q), u); k.band([[0, 0, 0.02], [0.28, -0.5, 0.1], [0.42, -1.0 * tail, 0.05], [0.58, -1.5 * tail, 0.02]].map(([x, y, z]) => P(s * x, y, z)), [0.07, 0.15, 0.2, 0.22].map((v) => v * q), u); }
  k.B.orb(q * 0.2, k.tie, { bone: 'head', pos: P(0, 0, 0.12), scale: [1, 0.9, 1] }, 9, 7);
};
// 목덜미에서 짧게 늘어진 꽁지
const stub = (k, Z, l, n = 7, spread = 0.12, fall = 1, q = 1.12, out = 1) => { const d = k.at(...Z, q).map((v, i) => (v - k.hc[i]) / k.R), u = dir(...Z), w = rnd(9); for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2, x = Math.cos(a) * spread * (i ? 1 : 0), y = Math.sin(a) * spread * (i ? 1 : 0), m = l * (0.82 + 0.3 * w()); k.lay([{ p: d }, { p: [d[0] + x, d[1] + y * 0.5 - m * 0.2 * fall + u[1] * m * 0.3, d[2] + u[2] * m * 0.36 * out] }, { p: [d[0] + x * 2, d[1] + y - m * 0.62 * fall, d[2] + u[2] * m * 0.52 * out] }, { p: [d[0] + x * 2.4, d[1] + y - m * fall, d[2] + u[2] * m * 0.5 * out] }], 0.15, { n: 10, th: 0.1, v0: 0.2 }); } k.B.cyl(k.R * 0.13, k.R * 0.15, k.R * 0.12, 12, k.tie, { bone: 'head', pos: k.at(...Z, q + 0.01), rot: [Math.atan2(u[2], u[1]), 0, 0] }); };
const only = (...ids) => (s) => ids.includes(s.id), not = (...ids) => (s) => !ids.includes(s.id);
const SIDE = (a) => 24 - 10 * smooth((a - 60) / 90);          // 투블록의 밀어 올린 선
// 어깨까지 오는 머리: 단발 가닥을 늘여 끝을 만다
const shoulder = (k, len, bend, p = {}) => { k.H('bob', 'back', { len: k.L * len, bend, rows: 18, ...p }); if (!k.ears) k.side('bob', { len: len * 0.97, bend: k.swept ? tuck : bend, rows: 16, ...p }); };
// 귀를 덮도록 옆을 메우는 가닥
const cheeks = (k, p = {}) => { if (k.ears) return; const len = p.len || 1; for (const m of [0, 1]) for (const [i, t] of [[0, -11], [0, -22], [1, -40], [1, -54]]) { const s = k.S('bob', 'back').find((q) => q.id === i); k.put(s, { thin: 1.12, ...p, len: len * k.L, mirror: m, turn: m ? -t : t }); } };
const fine = (k, p = {}) => ({ w: k.chain, ...p });

export const CUTS = {
  // 투블록: 옆과 뒤를 짧게 밀고 윗머리만 덮는다
  two: { ears: 1, fade: SIDE, make(k) { crown(k); round(k, 12, { bend: hug(0.7) }); k.H('shag', 'side', { only: (s) => Math.abs(s.az) > (k.swept ? 92 : 60), each: (s) => ({ len: k.cutAt(s, 14) }) }); } },
  // 바싹 깎은 머리
  buzz: { own: 1, swept: 1, ears: 1, fade: () => 99, make() {} },
  // 스포츠머리: 옆은 밀고 위는 짧게 세운다
  crew: { own: 1, swept: 1, ears: 1, thin: 1, fade: (a) => 24 - 12 * smooth((a - 60) / 90), make(k) { if (k.cap) return; for (const [a, e] of dots(130, 10)) { const b = Math.abs(a), f = 24 - 12 * smooth((b - 60) / 90), front = b < 62 && e < 56; if (b < 84 && e < k.line(b) + 1 || e < f) continue; tuft(k, a, e, (0.01 + 0.09 * smooth((e - f) / 30) + (front ? 0.1 : 0)) * (1 + 0.8 * k.Lv) * k.V, front ? -a * 0.25 : 0, front ? 13 : -9, 0.13, { th: 0.07, v0: 0.42, v1: 0.9 }); } } },
  // 밤송이머리: 온 머리가 짧게 뻗쳐 선다
  burr: { own: 1, swept: 1, ears: 1, make(k) { const r = rnd(5); for (const [a, e] of dots(k.cap ? 40 : 62, -34, k.cap ? 8 : 90)) { const b = Math.abs(a); if (b < 92 && e < k.line(b) + 1 || b < 104 && e < 4) continue; k.lay([[a, e - 5, 1.0], [a, e, 1.2], [a + (r() - 0.5) * 8, e + 3, 1.3 + (0.12 + 0.14 * r()) * k.V * (1 + 0.6 * k.Lv)]], 0.24, { n: 8, seg: 7, th: 0.16, v0: 0.12, prof: (t) => (t < 0.3 ? 0.75 + 0.25 * smooth(t / 0.3) : Math.pow(1 - (t - 0.3) / 0.7, 0.9) + 0.01) }); } } },
  // 닭볏머리: 옆을 밀고 가운데만 높이 세운다
  crest: { own: 1, swept: 1, ears: 1, fade: () => 99, make(k) { if (k.cap) return; const N = 17; for (const x of [-1, 1, 0]) for (let i = 0; i < N; i++) { const e = 32 + i * 8.6, back = e > 90, E = back ? 180 - e : e, A = back ? 180 : 0, l = (x ? 0.4 : 0.52) * (0.72 + 0.5 * Math.sin(PI * Math.min(1, 0.22 + i / N * 0.9))) * k.V * (1 + 0.4 * k.Lv), off = x * 9 / Math.max(0.3, Math.cos(E / D)); if (Math.abs(off) > 80) continue; const o = back ? -off : off; k.lay([[A + o, E, 1.0], [A + o * 0.8, E + (back ? -5 : 5), 1.12 + l * 0.4], [A + o * 0.4, E + (back ? -13 : 9), 1.08 + l]], 0.17, { n: 8, seg: 7, th: 0.13, v0: 0.02 }); } } },
  // 가일 머리: 가르마에서 앞머리를 세워 옆으로 넘긴다
  guile: { own: 1, swept: 1, ears: 1, fade: (a) => 20 - 6 * smooth((a - 60) / 90), make(k) { if (k.cap) return; round(k, 10, { bend: hug(0.7) }); over(k, 30, 0.34); } },
  // 뽀글머리: 온통 동글동글 말린 짧은 곱슬
  curl: { own: 1, make(k) { rings(k, k.cap ? 60 : 120, -36, k.cap ? 14 : 90, 0.16 * (1 + 0.25 * k.Lv)); } },
  // 단정한 짧은 머리: 귀 위에서 둥글게 다듬는다
  dandy: { make(k) { const b = mix2(hug(0.62), nape); k.H('mush', 'back', { len: 1, bend: b, puff: k.V * 0.9, each: (s) => ({ len: k.cutAt(s, -34 + 14 * smooth((130 - Math.abs(s.az)) / 40) - 14 * k.Lv) }) }); if (!k.ears) k.H('mush', 'side', { bend: hug(0.7), each: (s) => ({ len: k.cutAt(s, -6 - 26 * k.Sv) }) }); k.H('layer', 'side', { bend: hug(0.8), only: (s) => s.az > 70 || s.az < -70 }); } },
  // 바가지머리: 가지런히 둘러 자른다
  bowl: { fade: () => -6, make(k) { for (const [part, p] of [['back', 'back'], ['side', 'side']]) k.H('mush', p, { puff: k.V * 1.05, rows: 14, bend: flick(-0.05, 0.7), each: (s) => ({ len: k.cutAt(s, (part === 'back' ? -14 : -12) - 22 * k.Lv), thin: 1.2 }) }); k.H('layer', 'side', { puff: k.V }); round(k, -10, { puff: k.V * 0.8 }); } },
  // 굽슬 파마: 짧은 머리에 굵은 물결
  perm: { wave: 0.075, make(k) { crown(k, { rows: 13, puff: k.V * 1.05 }); k.H('shag', 'back', { rows: 18, len: k.L * 1.05, puff: k.V * 1.12, bend: nape }); k.H('layer', 'back', { rows: 14, puff: k.V * 1.1, only: (s) => s.el > -20, thin: 0.9 }); k.side('shag', { rows: 16, puff: k.V * 1.05, len: 0.92 }); k.side('layer', { rows: 12, puff: k.V * 1.1 }); } },
  // 잎사귀 머리: 귀를 스치고 목덜미에서 밖으로 뻗친다
  leaf: { make(k) { k.H('flare', 'back', { len: k.L * 0.74, rows: 18, bend: mix2(hug(0.6), flick(0.42, 0.72, 0.1)) }); k.side('flare', { len: 0.62, rows: 16, bend: mix2(hug(0.7), flick(0.34, 0.7, 0.08)), only: not(11, 12, 13, 14) }); k.H('layer', 'side', { len: 1.15 }); } },
  // 바람머리: 바람이 한쪽에서 쓸고 간 듯 한 방향으로 날린다
  gust: { make(k) { const b = sweep(34); if (!k.cap) k.H('shag', 'top', { puff: k.V * 1.15, bend: b }); k.H('shag', 'back', { puff: k.V * 1.1, len: k.L * 1.12, bend: b }); k.H('shag', 'side', { puff: k.V * 1.1, len: k.ears ? 0.5 : 0.95, bend: b }); k.H('layer', 'back', { bend: mix2(b, nape), only: (s) => s.el < -20 }); } },
  // 한쪽만 민 머리
  half: { own: 1, fade: (a, az) => (az > 0 ? 30 - 6 * smooth((a - 60) / 60) : -90), thin: 1, make(k) { k.H('flare', 'back', { len: k.L * 0.72, only: (s) => s.az < -100 || s.az > 172, bend: flick(-0.1) }); k.H('flare', 'side', { len: 0.8 * (1 + 0.4 * k.Sv), only: (s) => s.az < -30, each: (s) => ({ len: 0.78 * (1 + 0.4 * k.Sv) * (s.az > -50 ? 0.9 : 1) }) }); if (k.cap) return; for (let r = 0; r < 3; r++) for (let i = 0; i < 9 - r; i++) { const e = 34 + i * 7 + r * 3, a = i < 6 ? 44 - i * 2 : 130, z = [-52 - i * 8 - r * 10, -8 - r * 10 + (i % 2) * 6]; comb(k, [a, Math.max(e, k.line(44) + i * 6)], z, 0.19, { lift: (0.16 + r * 0.03) * k.V, end: 0.13, root: 1.02, peak: 0.55 }); } } },
  // 뒤만 긴 머리: 옆은 짧고 목덜미에서 길게 늘어진다
  mullet: { ears: 1, fade: (a) => (a < 112 ? 16 : -80), make(k) { crown(k); round(k, 2, { puff: k.V }); k.H('shag', 'side', { only: (s) => Math.abs(s.az) > 60, each: (s) => ({ len: k.cutAt(s, 8) }) }); k.H('long', 'back', fine(k, { len: k.L * 0.66, thin: 0.8, only: (s) => Math.abs(s.az) > 126, bend: flick(0.12, 0.7) })); } },
  // 짧은 꽁지머리: 목덜미에서 짧게 묶는다
  tail: { make(k) { const Z = [180, -22]; gather(k, Z, k.swept ? 80 : 0); if (!k.swept && !k.ears) k.side('shag', { only: only(3, 4, 5, 14, 15, 16, 19) }); stub(k, Z, 0.62 * k.L); } },
  // 반상투: 윗머리만 뒤로 틀어 묶고 아래는 풀어 둔다
  halfknot: { make(k) { round(k, -90, { len: k.L * 1.1, bend: nape }); k.H('layer', 'back', { bend: nape, only: (s) => s.el < -20 }); if (!k.ears && !k.swept) k.side('shag', { only: only(3, 4, 5, 14, 15, 16, 19) }); if (k.cap) return; const Z = [180, 58]; for (const x of [1, -1]) for (const [a, e] of [[28, 66], [44, 52], [58, 42], [70, 30], [84, 20], [100, 14], [118, 12], [138, 12], [160, 14]]) comb(k, [x * a, e], Z, 0.19, { root: 1.09, lift: 0.04, end: 0.1, v1: 0.6, n: 9 }); bun(k, ...Z, 0.36); } },
  // 뒤로 넘긴 머리: 이마에서 목덜미까지 모두 빗어 넘긴다
  slickback: { own: 1, swept: 1, ears: 1, make(k) { for (let i = 0; i < 19; i++) { const a = ((i + 0.5) / 19 - 0.5) * 158, b = Math.abs(a), x = Math.sign(a || 1); if (k.cap && b < 50) continue; const u = smooth(b / 74); comb2(k, [a, k.line(b) - 1], [x * lerp(168, 98, u), lerp(74, 22, u)], [x * lerp(176, 128, u), -36 - (i % 2) * 9], 0.18, { lift: (0.05 + 0.16 * Math.exp(-((b / 34) ** 2))) * k.V, end: 0.085 + ((i * 3) % 4) * 0.012, peak: 0.5 }); } k.H('shag', 'back', { len: k.L * 1.1, bend: nape, only: (s) => s.el < -25 && Math.abs(s.az) > 118 }); k.H('layer', 'back', { len: k.L * 1.2, bend: flick(0.25, 0.6), only: (s) => s.el < -50 && Math.abs(s.az) > 130 }); } },
  // 귀를 덮는 머리: 귀와 목덜미를 수수하게 덮는 길이
  medium: { make(k) { crown(k); k.H('bob', 'back', { len: k.L * 0.9, bend: mix2(hug(0.72), nape), thin: 0.95 }); k.H('shag', 'back', { len: k.L * 1.15 }); cheeks(k, { len: 0.72, bend: hug(0.7) }); k.side('shag', { len: 1.08 }); } },
  // 짧은 커트: 뒤는 바짝, 귀 앞에 뾰족한 옆머리
  pixie: { make(k) { crown(k, { puff: k.V * 0.85 }); k.H('shag', 'back', { len: k.L, puff: k.V * 0.8, bend: nape }); k.H('layer', 'back', { len: k.L * 1.05, puff: k.V * 0.8, bend: nape, only: (s) => s.el < -45 && Math.abs(s.az) > 125 }); if (!k.ears) { k.side('twin', { only: only(12, 13), len: 0.72 }); k.side('shag', { only: only(3, 5, 6, 9, 39, 50), puff: k.V * 0.85 }); } } },
  // 칼단발: 턱에서 자로 잰 듯 자른다
  blunt: { make(k) { k.H('bob', 'back', { len: k.L * 1.04, thin: 1.08 }); cheeks(k, { len: 1.02 }); k.side('bob', { len: 0.9, only: only(20, 21, 22, 23, 42) }); } },
  // 앞이 긴 단발: 뒤는 짧고 앞으로 갈수록 길어진다
  aline: { make(k) { const f = (s) => lerp(1.14, 0.74, smooth((Math.abs(s.az) - 96) / 70)); k.H('bob', 'back', { each: (s) => ({ len: k.L * f(s) }), bend: mix2(hug(0.85), flick(-0.12, 0.6)) }); cheeks(k, { len: 1.2, bend: flick(-0.08, 0.7) }); k.side('bob', { len: 1.24, only: only(20, 21, 22, 23, 42) }); } },
  // 물결 단발
  wavebob: { wave: 0.085, make(k) { k.H('bob', 'back', { len: k.L * 1.06, rows: 20, puff: k.V * 1.12 }); cheeks(k, { len: 0.98, rows: 18, puff: k.V * 1.08 }); k.side('bob', { rows: 18, len: 1.02, puff: k.V * 1.05 }); } },
  // 안으로 말린 어깨 머리
  inward: { make(k) { const b = flick(-0.24, 0.8); shoulder(k, 1.34, b); cheeks(k, { len: 1.26, rows: 16, bend: b }); } },
  // 밖으로 뻗친 어깨 머리
  outward: { make(k) { const b = flick(0.55, 0.68, 0.2); shoulder(k, 1.3, b); cheeks(k, { len: 1.2, rows: 16, bend: b }); } },
  // 층을 낸 긴 머리: 정수리는 짧은 층, 끝은 가늘게 흘러내린다
  hush: { make(k) { crown(k, { puff: k.V * 0.72 }); k.H('shag', 'back', { len: k.L * 1.1 }); k.H('bob', 'back', { len: k.L * 0.98, thin: 0.8, bend: flick(0.14, 0.7), only: (s) => s.id % 2 === 0 }); k.H('long', 'back', fine(k, { len: k.L * 0.86, thin: 0.78, bend: flick(0.1, 0.8) })); k.side('shag', { len: 1.3, bend: flick(0.16, 0.7) }); k.side('flare', { len: 0.95, only: only(13, 14), thin: 0.8 }); } },
  // 앞옆을 자른 긴 머리: 볼 옆은 뺨에서 가지런히, 뒤는 길게
  hime: { make(k) { k.H('long', 'back', fine(k, { len: k.L * 1.04 })); cheeks(k, { len: 0.86 * (1 + 0.4 * k.Sv), thin: 1.1 }); k.side('bob', { len: 0.86, thin: 1.15, only: only(20, 21, 22, 23, 42) }); } },
  // 탐스럽게 만 긴 머리: 아래로 갈수록 굵은 고리로 말린다
  barrel: { wave: 0.05, make(k) { const v = 0.21 * (1 + Math.min(0, k.h.hrW || 0) * 0.6); k.H('long', 'back', fine(k, { len: k.L * 0.96, wave: v, freq: 3.9, rows: 28, puff: k.V * 1.1 })); k.side('long', { len: 0.98, wave: v * 0.9, freq: 3.9, rows: 26, puff: k.V * 1.05 }); } },
  // 꼬불꼬불 긴 머리: 잔물결로 부풀었다
  crimp: { wave: 0.05, make(k) { const p = { wave: 0.085, freq: 11, rows: 40, puff: k.V * 1.3 }; k.H('long', 'back', fine(k, { ...p, len: k.L * 0.88 })); k.side('long', { ...p, len: 0.9 }); k.H('mush', 'back', { ...p, rows: 30, wave: 0.07, puff: k.V * 1.25 }); } },
  // 한쪽으로 넘긴 긴 머리: 모두 한 어깨 앞으로 모아 내린다
  drape: { make(k) { const b = (c, t) => { const l = Math.hypot(c[0], c[2]), a = Math.atan2(c[0], -c[2]), n = lerp(a, 1.95, 0.86 * smooth(t * 1.5 - 0.12)); c[0] = Math.sin(n) * l * lerp(1, 0.92, t); c[2] = -Math.cos(n) * l; }; k.H('long', 'back', fine(k, { len: k.L * 0.94, bend: b, rows: 24 })); if (!k.ears) k.H('long', 'side', { len: 1, bend: k.swept ? tuck : null, only: (s) => s.az > 0 || k.swept || s.id === 10 || s.id === 11 }); } },
  // 귀 뒤로 넘긴 긴 머리
  tucked: { make(k) { k.H('long', 'back', fine(k, { len: k.L })); k.H('long', 'side', { len: 1, bend: tuck, w: k.chain, thin: 0.9 }); } },
  // 위로 틀어 올린 머리
  topbun: { make(k) { const Z = [180, 74]; gather(k, Z, k.swept ? 80 : 0, { pts: 8, n: 13 }); if (!k.swept && !k.ears) k.side('twin', { only: only(18, 19), thin: 0.7, len: 0.9 }); if (!k.cap) bun(k, ...Z, 0.46 * (1 + 0.3 * k.Lv), { out: 0.5 }); } },
  // 느슨하게 틀어 올린 머리: 뒤통수에 헝클어진 타래, 몇 가닥은 흘러내린다
  loosebun: { make(k) { const Z = [180, k.cap ? -20 : 8]; gather(k, Z, k.swept ? 80 : 0, { lift: 0.07 }); if (!k.ears) { k.side('twin', { only: only(12, 13, 18, 19), thin: 0.62 }); k.H('layer', 'back', { thin: 0.5, len: 1.2, only: (s) => s.el < -55 }); } bun(k, ...Z, 0.44 * (1 + 0.3 * k.Lv), { th: 0.26 }); for (const [x, l] of [[1, 0.95], [-1, 0.7], [0.4, 0.6]]) k.lay([[180 - x * 30, Z[1] - 14, 1.12], { p: [x * 0.5, -0.62, -0.96] }, { p: [x * 0.42, -0.62 - l * 0.45, -0.86] }, { p: [x * 0.56, -0.62 - l, -0.92] }], 0.07, { n: 12, seg: 6, v0: 0.4 }); } },
  // 반묶음 꽁지: 윗머리를 높이 묶고 나머지는 길게 내린다
  halfpony: { make(k) { k.H('long', 'back', fine(k, { len: k.L })); k.side('long', {}); if (k.cap) return; const Z = [180, 52]; for (const x of [1, -1]) for (const [a, e] of [[24, 68], [40, 56], [54, 46], [66, 34], [78, 24], [92, 20], [110, 18], [130, 18], [154, 20]]) comb(k, [x * a, e], Z, 0.19, { root: 1.1, lift: 0.04, end: 0.12, v1: 0.6, n: 9 }); stub(k, Z, 1.35, 9, 0.14, 0.95, 1.24, 1.15); } },
  // 댕기 반묶음: 귀 위의 머리를 뒤로 모아 댕기로 맨다
  ribbon: { make(k) { k.H('long', 'back', fine(k, { len: k.L })); k.side('long', {}); if (k.cap) return; const Z = [180, 18]; for (const x of [1, -1]) for (const [a, e] of [[58, 40], [68, 30], [78, 20], [88, 12]]) comb(k, [x * a, e], Z, 0.13, { root: 1.14, lift: 0.05, end: 0.17, v1: 0.5, n: 14, pts: 8 }); bow(k, ...Z, 0.62); } },
  // 벼머리: 이마 옆에서 땋아 뒤로 두르고 아래는 길게 내린다
  plaitband: { make(k) { k.H('long', 'back', fine(k, { len: k.L })); k.side('long', { only: (s) => s.id !== 10 && s.id !== 11 }); if (k.cap) return; for (const x of [1, -1]) k.braid((t) => { const a = lerp(34, 176, t), e = lerp(50, 14, smooth(t * 1.15)); return [x * a, e, 1.2 + 0.03 * Math.sin(PI * t)]; }, 6.5, 0.115, 0.085); k.B.orb(k.R * 0.1, k.tie, { bone: 'head', pos: k.at(180, 13, 1.24), scale: [1.6, 1, 1] }, 10, 7); } },
  // 옆으로 땋아 내린 머리(묶는 자리는 '옆으로 늘어뜨린 머리'와 같다)
  sideplait: { keep: 1, tail: 'plait' },
  // 높이 묶어 땋은 머리
  highplait: { keep: 1, tail: 'plait' },
  // 마디마디 묶은 머리
  bubble: { keep: 1, tail: 'bubble' },
  // 낮은 양 갈래: 귀 아래에서 묶어 앞으로 내린다
  lowtwin: { twin: { w: 1, l: 1 }, make(k) { for (const x of [1, -1]) for (const [a, e] of [[38, 62], [56, 46], [72, 30], [86, 4], [96, 40], [110, 54], [120, 10], [130, 40], [140, -14], [150, 24], [160, -34], [164, 56], [172, 4], [174, -30]]) comb(k, [x * (a > 165 ? 178 : a), e], [x * 116, -40], 0.2, { root: 1.05, lift: 0.04, end: 0.06, v1: 0.6, n: 10 }); if (!k.ears && !k.swept) k.side('twin', { only: only(12, 13, 18, 19), thin: 0.8 }); } },
  // 짧은 양 갈래: 위에서 묶어 뻗친 짧은 꼬리
  puff: { make(k) { k.H('twin', 'gather'); if (!k.ears) k.side('twin', { len: 0.95 }); k.H('twin', 'tail', { len: k.L * 0.62, thin: 1.25, puff: 1.12, bend: flick(0.3, 0.5, 0.12), each: (s) => ({ w: k.twin(s.az > 0 ? 'L' : 'R') }) }); } },
  // 낮은 양쪽 쪽: 목덜미 양옆에 작은 타래 둘
  lowbuns: { make(k) { for (const x of [1, -1]) { for (const [a, e] of [[38, 62], [56, 46], [72, 30], [86, 4], [96, 40], [110, 54], [122, 14], [132, 40], [150, 26], [160, -30], [164, 56], [174, 0], [174, -34]]) comb(k, [x * (a > 165 ? 178 : a), e], [x * 138, -22], 0.2, { root: 1.05, lift: 0.04, end: 0.07, v1: 0.6, n: 10 }); bun(k, x * 138, -24, 0.32 * (1 + 0.3 * k.Lv)); } if (!k.ears && !k.swept) k.side('twin', { only: only(12, 13, 18, 19), thin: 0.8 }); } },
  // 크게 얹은머리: 굵게 땋은 다리를 겹겹이 틀어 올린다
  gache: { make(k) { const Z = [180, 60]; gather(k, Z, k.swept ? 80 : 0, { pts: 8, n: 12 }); if (!k.ears && !k.swept) k.side('twin', { only: only(18, 19), thin: 0.7 }); if (k.cap) return; for (const [e0, e1, q, r, x] of [[36, 18, 1.17, 0.18, 1], [58, 44, 1.3, 0.17, -1], [79, 69, 1.38, 0.14, 1]]) k.braid((t) => { const a = x * t * 360 + 20; return [a, lerp(e1, e0, 0.5 + 0.5 * Math.cos(a / D)), q]; }, 7, r, r, 1); k.B.orb(k.R * 0.12, k.tie, { bone: 'head', pos: k.at(24, 58, 1.45), scale: [1.3, 0.8, 1] }, 10, 7); } },
  // 가닥가닥 땋은 머리: 온 머리를 가늘게 땋아 늘어뜨린다
  locs: { own: 1, swept: 1, ears: 1, make(k) { const r = rnd(21), P = (a, e, q) => k.at(a, e, q); for (let i = 0; i < 30; i++) { const b = i < 14 ? (i - 6.5) * 11.5 : (i - 21.5) * 23, front = i < 14, x = Math.sign(b || 1), a0 = front ? b : 180 - b * 0.5, e0 = front ? k.line(Math.abs(b)) : 66 - (i % 3) * 8, a1 = front ? x * lerp(170, 100, Math.abs(b) / 75) : 180 - b * 0.62, L0 = (1.5 + 0.35 * r()) * k.L; if (k.cap && front) continue; const y = [Math.sin(a1 / D), Math.cos(a1 / D)]; k.rope([P(a0, e0, 1.03), P(lerp(a0, a1 + (a1 * a0 < 0 ? 360 * Math.sign(a0) : 0), 0.4), front ? 70 - Math.abs(b) * 0.3 : 40, 1.16), P(a1, 6, 1.18), [k.hc[0] + y[0] * k.R * 0.98, k.hc[1] - k.R * 0.62, k.hc[2] + y[1] * k.R * 0.98], [k.hc[0] + y[0] * k.R * 0.9, k.hc[1] - k.R * L0, k.hc[2] + y[1] * k.R * 0.95]], 0.062, k.chain); } } },
};
