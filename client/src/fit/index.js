// 사진 보고 맞추기: 사진에서 얼굴 자리를 찾고 → 고개 방향과 이목구비를 함께 풀어 → 그 사람이 보통 얼굴(habit.js 의 평균)에서 벗어난 만큼을 만화 얼굴의 막대로 옮긴다.
//   만화 얼굴은 눈이 크고 코와 입이 작아서 사진과 똑같아질 수는 없다. 그 사람다운 점(턱의 모양, 눈꼬리, 눈썹, 입술, 살빛·머리빛)을 조금 부풀려 옮긴다.
import { FINE } from '@shared/face.js';
import { loadHead } from './human.js';
import { SKIN, HAIR, EYE, hexOf } from '../models/custom.js';
import { mixC } from '../models/toonskin.js';
import { moodOf, predict, solve, wear } from './solve.js';
import { matchTone, readTone, toonTone } from './tint.js';
import { BROW0, TONE0 } from './habit.js';

const SPAN = 3, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;

// ---- 사진 읽기
export const SIDE = 640;                                                          // 얼굴만 잘라 낸 사진의 크기(px)
export async function readPhoto(file) {
  let im; try { im = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { const url = URL.createObjectURL(file); try { im = new Image(); im.src = url; await im.decode(); } finally { URL.revokeObjectURL(url); } }
  const w = im.width || im.naturalWidth, h = im.height || im.naturalHeight, k = Math.min(1, 1800 / Math.max(w, h)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k)); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); im.close?.(); return cv;
}
const cut = (cv, x, y, w, h, side) => { const o = document.createElement('canvas'); o.width = side; o.height = Math.round((side * h) / w); const g = o.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#a8b0bc'; g.fillRect(0, 0, o.width, o.height); g.imageSmoothingQuality = 'high'; g.drawImage(cv, (-x * side) / w, (-y * side) / w, (cv.width * side) / w, (cv.height * side) / w); return o; };
// 사진에서 얼굴을 찾아 얼굴만 잘라 낸다: { cv, found, px 본디 얼굴 높이, many }. 못 찾으면 null. 작은 얼굴은 사진을 나누어 다시 찾는다
export function cropFace(finder, photo) {
  const W = photo.width, H = photo.height, M = Math.max(W, H); let best = null;
  const look = (x, y, w, h) => { const side = Math.min(1024, Math.round(w)), L = finder.find(cut(photo, x, y, w, h, side)), k = w / side; if (L && L.size * k > (best?.size || 0)) best = { size: L.size * k, many: L.many, mid: [((L.pts[10][0] + L.pts[152][0]) / 2) * k + x, ((L.pts[10][1] + L.pts[152][1]) / 2) * k + y] }; };
  look(0, 0, W, H); if (!best) look(-M * 0.25, -M * 0.25, W + M * 0.5, H + M * 0.5);
  if (!best) for (const q of [0.55, 0.34]) { const t = M * q, nx = Math.ceil((W - t * 0.3) / (t * 0.7)), ny = Math.ceil((H - t * 0.3) / (t * 0.7)); for (let j = 0; j < Math.max(1, ny); j++) for (let i = 0; i < Math.max(1, nx); i++) look(Math.min(i * t * 0.7, Math.max(0, W - t)), Math.min(j * t * 0.7, Math.max(0, H - t)), t, t); if (best) break; }
  if (!best) return null; const side = (best.size * SPAN) / 1.72, cv = cut(photo, best.mid[0] - side / 2, best.mid[1] - side / 2, side, side, SIDE), found = finder.find(cv); return found && { cv, found, px: best.size, many: best.many };
}
// 사진 속 자리(px) → 얼굴 크기로 잰 자리(dm, 위가 +)
export const unit = (pose) => (p) => [(p[0] - pose.tx) / pose.s, -(p[1] - pose.ty) / pose.s, -(p[2] || 0) / pose.s];
// ---- 얼굴의 비율 재기. P(번호) → [x, y, z](dm, 고개를 바로 들고 표정을 푼 얼굴)
const two = (f) => (f(0) + f(1)) / 2, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export function measure(P) {
  const d = (a, b) => dist(P(a), P(b)), W = d(234, 454), H = d(10, 152), Y = (i) => P(i)[1], Z = (i) => P(i)[2], E = [[33, 133, 159, 145, 160, 158, 1], [263, 362, 386, 374, 385, 387, -1]], long = (e) => d(E[e][0], E[e][1]);
  return {
    long: H / W, brow: d(54, 284) / W, bone: d(116, 345) / W, jaw: d(172, 397) / W, side: d(150, 379) / W, tip: d(148, 377) / W, chin: d(17, 152) / H, chinZ: (Z(152) - Z(2)) / H, flesh: (Z(205) + Z(425) - Z(234) - Z(454)) / 2 / H,
    noseZ: (Z(4) - (Z(50) + Z(280)) / 2) / H, noseY: (Y(168) - Y(2)) / H, noseW: d(48, 278) / W, noseU: (Y(4) - Y(2)) / H, root: (Z(168) - two((e) => Z(E[e][1]))) / H,
    lipW: d(61, 291) / W, lipU: d(0, 13) / H, lipL: d(14, 17) / H, lipC: ((Y(61) + Y(291)) / 2 - (Y(13) + Y(14)) / 2) / H, lipY: (Y(2) - Y(0)) / H,
    eyeW: two(long) / W, eyeH: two((e) => d(E[e][2], E[e][3]) / long(e)), tilt: two((e) => (Y(E[e][0]) - Y(E[e][1])) / long(e)), gap: d(133, 362) / W, eyeY: (two((e) => (Y(E[e][0]) + Y(E[e][1])) / 2) - Y(152)) / H,
  };
}
// 비율 → 막대: [막대, 사람마다 흔히 다른 정도(표준편차), 옮기는 몫]. 음수면 거꾸로
const CARRY = {
  long: [['rHh', 0.045, 0.8], ['xchin', 0.045, 0.2]], brow: [['fhW', 0.025, 0.7]], bone: [['ckW', 0.018, 0.8]], jaw: [['xjaw', 0.024, 0.75], ['rJc', 0.024, 0.8]], side: [['rJl', 0.026, 0.9], ['jwY', 0.026, -0.3]], tip: [['cnW', 0.013, 1]], chin: [['xchin', 0.014, 0.8]], chinZ: [['cnZ', 0.02, 0.8]], flesh: [['xcheek', 0.02, 0.6], ['rFt', 0.02, 0.5]],
  noseZ: [['xnose', 0.022, 1]], noseY: [['nsY', 0.014, 0.9]], noseW: [['nsW', 0.017, 1]], noseU: [['nsU', 0.01, 0.8]], root: [['nbZ', 0.012, 0.8]],
  lipW: [['xlipW', 0.024, 1]], lipU: [['lpU', 0.008, 1]], lipL: [['lpL', 0.01, 1]], lipC: [['lpC', 0.007, 0.8]], lipY: [['mtY', 0.01, -0.7]],
  eyeW: [['eyW', 0.009, 0.7], ['xeyeS', 0.009, 0.35]], eyeH: [['eyH', 0.035, 0.8], ['xeyeS', 0.035, 0.3]], tilt: [['xeyeT', 0.045, 1]], gap: [['xeyeG', 0.012, 0.9]], eyeY: [['xeyeY', 0.014, 0.7]],
};
// 사진에서 재면 흔히 나오는 비율. [남자, 여자]
const USUAL = [
  { long: 1.04, brow: 0.785, bone: 0.845, jaw: 0.798, side: 0.545, tip: 0.17, chin: 0.25, chinZ: -0.142, flesh: 0.478, noseZ: 0.308, noseY: 0.297, noseW: 0.241, noseU: 0.084, root: 0.112, lipW: 0.355, lipU: 0.063, lipL: 0.042, lipC: 0.015, lipY: 0.062, eyeW: 0.178, eyeH: 0.285, tilt: 0.005, gap: 0.212, eyeY: 0.693 },
  { long: 1.045, brow: 0.785, bone: 0.845, jaw: 0.775, side: 0.515, tip: 0.156, chin: 0.253, chinZ: -0.162, flesh: 0.452, noseZ: 0.295, noseY: 0.292, noseW: 0.222, noseU: 0.084, root: 0.109, lipW: 0.32, lipU: 0.06, lipL: 0.045, lipC: 0.011, lipY: 0.062, eyeW: 0.186, eyeH: 0.325, tilt: 0.05, gap: 0.213, eyeY: 0.682 },
];
const FRONT = { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], k: 0 }, ids = [...new Set(Object.values(CARRY).flat().map((q) => q[0]))], look = (f) => { const m = predict(f, FRONT); return measure((i) => m.get(i)); };
// 좌우가 다른 정도는 푼 막대를 그대로 쓴다
const ODD = ['yBr', 'yEy', 'yNo', 'yMo', 'yJw'];
export function carry(now, usual) { const o = Object.fromEntries(ids.map((id) => [id, 0])); for (const k in CARRY) for (const [id, sd, part] of CARRY[k]) o[id] += clamp((now[k] - usual[k]) / sd, -2.4, 2.4) * 0.42 * part; return o; }

// finder: find.js 의 도구, views: [{ cv 사진 그림판 }], f: 지금 얼굴(성별과 머리 모양 따위를 이어받는다), tell(0~1)
export async function fitPhotos({ finder, views, f, tell = () => {}, color = true }) {
  const seen = views.map((v) => v.found || finder.find(v.cv)); if (seen.some((v) => !v)) throw new Error('얼굴을 찾지 못했습니다'); const rest = () => new Promise((r) => setTimeout(r, 0)); await loadHead(); tell(0.15);
  const fem = f.sex === 1, base = { ...f, real: 1, head: 0, eye: 0, brow: 0, mouth: 0 }; for (const id in f) if (id !== 'real' && BARE.test(id)) base[id] = 0;
  let got = null; for (const imp of [0, 1, 2]) { const r = solve(seen, { ...base, imp }, { rounds: 14, touch: false, even: true }); r.imp = imp; r.score = r.cost + (r.err / 0.01) ** 2 * 60; if (!got || r.score < got.score) got = r; await rest(); tell(0.3 + imp * 0.2); }
  const mine = { ...base, imp: got.imp }, v = carry(look(wear(mine, got.v)), USUAL[fem ? 1 : 0]); for (const id of ODD) v[id] = (got.v[id] || 0) * 0.8; const out = wear(mine, v);
  Object.assign(out, eyebrow(seen.map((q, i) => browShape(q.pts.map(unit(got.poses[i])))), BROW0));
  if (color) { const t = TONE0[fem ? 1 : 0], now = fem ? { skin: SKIN[2], hair: HAIR[5][0], iris: EYE[4] } : { skin: SKIN[1], hair: HAIR[4][0], iris: EYE[5] }; Object.assign(out, toonTone(matchTone(out, { ...now, lip: mixC(now.skin, '#cc4a5c', 0.6) }, views.map((q, i) => readTone(q.cv, seen[i].pts)), views.map(() => t)), f)); }
  tell(1); return { f: out, poses: got.poses, err: got.err, ids: Object.keys(v), brows: Object.keys(GAIN).concat(color ? ['bwT', 'bwD'] : []), tint: color ? held(out) : {}, mood: Math.min(...seen.map((q) => { const m = moodOf(q.mood); return Math.max(m.smile, m.jaw); })) };
}
// 사진에서 새로 풀 것이라 먼저 비우는 막대
const BARE = /^(jaw|chin|cheek|nose|lipW|xjaw|xchin|xcheek|xnose|xlipW|x?eye[STGY]|jw|cn|ck|ch|fh|ns|nb|mt|lp|bw[YGLAC]$|ey[WHILPZ]|r(?!To|Fl|Fk|Ag|Hd)[SFHTJCKPNULWA]|rE[1-3a-d]|y[BENMJC]|t.[xyz]$)/;
const TONES = ['cSk', 'cLp', 'mkP', 'cHr', 'cBw', 'bwT', 'bwD', 'cE1', 'cE2', 'eye2', 'eyeC'], held = (f) => Object.fromEntries(TONES.map((k) => [k, f[k]]));
// ---- 눈썹의 자리: 사진과 내 그림에서 잰 모양의 차이를 막대로 옮긴다(굵기와 짙기는 tint.js)
const UP = [[107, 66, 105, 63, 70], [336, 296, 334, 293, 300]], LO = [[55, 65, 52, 53, 46], [285, 295, 282, 283, 276]], LID = [[33, 133], [263, 362]];
export function browShape(P) {
  const o = { y: [], g: [], l: [], t: [], a: [], c: [] };
  for (let e = 0; e < 2; e++) {
    const sd = e ? 1 : -1, mid = UP[e].map((u, i) => [(P[u][0] + P[LO[e][i]][0]) / 2, (P[u][1] + P[LO[e][i]][1]) / 2]), eye = [(P[LID[e][0]][0] + P[LID[e][1]][0]) / 2, (P[LID[e][0]][1] + P[LID[e][1]][1]) / 2];
    o.y.push(avg(mid.map((p) => p[1])) - eye[1]); o.g.push(mid[0][0] * sd); o.l.push(mid[4][0] * sd); o.t.push(avg([1, 2, 3].map((i) => P[UP[e][i]][1] - P[LO[e][i]][1]))); o.a.push(mid[4][1] - mid[0][1]); o.c.push(mid[2][1] - (mid[0][1] + mid[4][1]) / 2);
  }
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, avg(v)]));
}
// 막대를 한 칸 움직일 때 위의 모양이 얼마나 바뀌는가(얼굴 바탕에서 잰 것). 천분의 dm, 차례대로 y g l t a c
export const GAIN = {
  bwY: [3.99, 0.15, -0.06, 0.28, -1.51, 0.7], bwG: [-0.03, 0.41, 0.61, 0.11, 0.66, 0.15], bwL: [0.1, 0.25, 0.57, 0.11, 0.35, 0.09], bwA: [2.03, 0.3, 0.44, 0.33, 1.27, 0.86], bwC: [2.1, -0.01, -0.13, 0.23, 0.38, 0.8],
};
function eyebrow(a, was) {
  const ks = ['y', 'g', 'l', 't', 'a', 'c'], d = ks.map((k) => avg(a.map((x) => x[k])) - was[k]), ids = Object.keys(GAIN), n = ids.length, A = Array.from({ length: n }, () => new Array(n + 1).fill(0));
  ids.forEach((q, i) => { ids.forEach((r, j) => { ks.forEach((k, m) => { A[i][j] += GAIN[q][m] * GAIN[r][m]; }); }); A[i][i] += 1.6; ks.forEach((k, m) => { A[i][n] += GAIN[q][m] * d[m] * 1e3; }); });
  for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; [A[i], A[p]] = [A[p], A[i]]; for (let j = 0; j < n; j++) if (j !== i) { const s = A[j][i] / A[i][i]; for (let k = i; k <= n; k++) A[j][k] -= A[i][k] * s; } }
  return Object.fromEntries(ids.map((q, i) => [q, clamp(Math.round(A[i][n] / A[i][i]), -FINE, FINE) || 0]));
}
