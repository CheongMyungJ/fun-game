// 사진 보고 맞추기: 사진에서 얼굴 자리를 찾고 고개 방향을 풀어(solve.js), 그 사람이 보통 사람에서 얼마나 벗어났는지를 잰다(ruler.js) → 만화 얼굴을 빚고 똑같은 자로 되재어, 똑같이 벗어날 때까지 고친다.
//   만화 얼굴은 눈이 크고 코와 입이 작아서 사진과 똑같아질 수는 없다. 그 사람다운 점(얼굴선, 눈매와 쌍꺼풀, 눈썹, 입, 머리 모양, 살빛·머리빛)을 옮긴다.
import { FINE, plainFace } from '@shared/face.js';
import { loadHead } from './human.js';
import { SKIN, HAIR } from '../models/custom.js';
import { mixC } from '../models/toonskin.js';
import { moodOf, predict, solve, wear } from './solve.js';
import { hairOf, irisOf, matchTone, readLid, readTone, skinOf, toonTone } from './tint.js';
import { TONE0 } from './habit.js';
import { HANDS, aim, bare, chase, odds, ofFace, ofToon } from './ruler.js';
import { dress, readHair } from './hair.js';
export { dress };
import { beardOf, molesOf, readBeard, readMoles, spotOf } from './marks.js';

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
  if (!best) return null; const side = (best.size * SPAN) / 1.72, x0 = best.mid[0] - side / 2, y0 = best.mid[1] - side / 2, cv = cut(photo, x0, y0, side, side, SIDE), found = finder.find(cv); return found && { cv, found, px: best.size, many: best.many, wide: broad(photo, found.pts, x0, y0, side / SIDE) };
}
// 머리카락까지 넓게, 고개를 바로 세워 자른 사진: { cv, move(cv 의 자리 → 이 그림의 자리), known 사진이 닿는 자리(cv 의 자리로) }
const WIDE = 512;
function broad(photo, P, x0, y0, k) {
  const e = [33, 133, 263, 362].reduce((s, i) => [s[0] + P[i][0] / 4, s[1] + P[i][1] / 4], [0, 0]), H = Math.hypot(P[10][0] - P[152][0], P[10][1] - P[152][1]), a = Math.atan2(P[10][0] - P[152][0], P[152][1] - P[10][1]), s = WIDE / (H * 3.6), c = Math.cos(a) * s, n = Math.sin(a) * s, ox = WIDE / 2, oy = WIDE * 0.32, move = ([x, y]) => [(x - e[0]) * c + (y - e[1]) * n + ox, -(x - e[0]) * n + (y - e[1]) * c + oy];
  const cv = document.createElement('canvas'); cv.width = cv.height = WIDE; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#a8b0bc'; g.fillRect(0, 0, WIDE, WIDE); g.imageSmoothingQuality = 'high'; const o = move([-x0 / k, -y0 / k]); g.setTransform(c / k, -n / k, n / k, c / k, o[0], o[1]); g.drawImage(photo, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
  return { cv, move, known: [-x0 / k, -y0 / k, (photo.width - x0) / k, (photo.height - y0) / k] };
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
// 만화 얼굴에서는 잴 수 없는 것(코의 높이, 이마, 턱끝의 앞뒤)만 비율에서 막대로 바로 옮긴다: [막대, 옮기는 몫]. 나머지는 ruler.js 가 만화 얼굴을 되재며 맞춘다
const CARRY = { long: [['rHh', 0.5]], brow: [['fhW', 0.6]], chinZ: [['cnZ', 0.8]], noseZ: [['xnose', 1]], noseW: [['nsW', 1]], noseU: [['nsU', 0.8]], root: [['nbZ', 0.8]], eyeY: [['rHh', -0.3]] };
// 사진에서 재면 흔히 나오는 비율과 흩어진 정도(표본 여든 장). [남자, 여자]
const USUAL = [
  { long: [1.069, 0.035], brow: [0.808, 0.015], chinZ: [-0.145, 0.027], noseZ: [0.272, 0.025], noseW: [0.236, 0.011], noseU: [0.087, 0.0055], root: [0.107, 0.01], eyeY: [0.692, 0.013] },
  { long: [1.074, 0.038], brow: [0.805, 0.018], chinZ: [-0.166, 0.03], noseZ: [0.272, 0.018], noseW: [0.225, 0.0095], noseU: [0.092, 0.006], root: [0.111, 0.01], eyeY: [0.673, 0.013] },
];
const FRONT = { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], k: 0 }, ids = [...new Set(Object.values(CARRY).flat().map((q) => q[0]))], look = (f) => { const m = predict(f, FRONT); return measure((i) => m.get(i)); };
// 좌우가 다른 정도는 푼 막대를 그대로 쓴다
const ODD = ['yBr', 'yEy', 'yNo', 'yMo', 'yJw'], pause = () => new Promise((r) => setTimeout(r, 0));
export function carry(now, usual) { const o = Object.fromEntries(ids.map((id) => [id, 0])); for (const k in CARRY) for (const [id, part] of CARRY[k]) o[id] += 2.2 * Math.tanh((now[k] - usual[k][0]) / usual[k][1] / 2.2) * 0.42 * part; return o; }
// 고개를 바로 돌려놓은 자리에서 잰다. 웃거나 입을 벌린 만큼은 사람 머리의 표정으로 어림해 덜어 낸다
function still(seen, pose, human) { const u = unit(pose), R = pose.R, m = ofFace((i) => { const p = u(seen.pts[i]); return [R[0] * p[0] + R[3] * p[1] + R[6] * p[2], R[1] * p[0] + R[4] * p[1] + R[7] * p[2], R[2] * p[0] + R[5] * p[1] + R[8] * p[2]]; }), A = predict(human, FRONT), B = predict(human, { ...FRONT, mood: pose.mood }), a = ofFace((i) => A.get(i)), b = ofFace((i) => B.get(i)); for (const k in m) m[k] += a[k] - b[k]; return m; }

// 사진 살피기: 얼굴의 비율과 빛깔, 쌍꺼풀, 머리 모양을 읽어 둔다. 얼굴은 이것을 보고 carve 가 빚는다
//   finder: find.js 의 도구, views: [{ cv 사진 그림판, wide 머리까지 넓게 자른 것 }], f: 지금 얼굴(성별 따위를 이어받는다), tell(0~1)
export async function study({ finder, views, f, tell = () => {} }) {
  const seen = views.map((v) => v.found || finder.find(v.cv)); if (seen.some((v) => !v)) throw new Error('얼굴을 찾지 못했습니다'); await loadHead(); tell(0.1);
  const fem = f.sex === 1 ? 1 : 0, base = { ...f, real: 1, imp: 0, head: 0, eye: 0, brow: 0, mouth: 0 }; for (const id in f) if (id !== 'real' && BARE.test(id)) base[id] = 0;
  const got = solve(seen, base, { rounds: 14, touch: false, even: true }), human = wear(base, got.v); await pause(); tell(0.45);
  // 앞을 보는 사진일수록 더 믿는다
  const front = got.poses.map((p) => Math.max(0.02, Math.max(0, p.R[8]) ** 6)), all = front.reduce((a, b) => a + b), M = seen.map((q, i) => still(q, got.poses[i], human)), now = Object.fromEntries(Object.keys(M[0]).map((k) => [k, M.reduce((t, m, i) => t + (m[k] * front[i]) / all, 0)]));
  const tones = views.map((q, i) => readTone(q.cv, seen[i].pts)), some = tones.map((t) => t.brow).filter(Boolean), lids = views.map((q, i) => readLid(q.cv, seen[i].pts)), best = front.indexOf(Math.max(...front)); now.browK = some.length ? avg(some.map((b) => b.mass)) : NaN; await pause(); tell(0.6);
  const deep = carry(look(human), USUAL[fem]); for (const id of ODD) deep[id] = (got.v[id] || 0) * 0.8;
  const out = { fem, z: odds(now, fem), now, deep, tones, dark: some.length ? avg(some.map((b) => b.peak)) : NaN, lid: lids[best] || lids.find(Boolean) || null, poses: got.poses, err: got.err, mood: Math.min(...seen.map((q) => { const m = moodOf(q.mood); return Math.max(m.smile, m.jaw); })), hair: null, beard: null, moles: [] };
  out.kinds = kinds(out, f); await pause(); tell(0.75); try { out.hair = finder.hair ? await readHair(finder, views, seen, got.poses, fem) : null; } catch (e) { console.warn('머리 모양을 읽지 못함', e); } tell(0.9); await pause();
  try { Object.assign(out, marks(views, seen, front, fem, out.hair?.cover)); } catch (e) { console.warn('수염과 점을 읽지 못함', e); } tell(1); return out;
}
// 수염은 앞을 보는 사진들을 견주어 재고, 점은 가장 앞을 보는 사진에서 찾는다. cover: { view 사진의 차례, at(x, y) 머리카락인 정도 }
function marks(views, seen, front, fem, cover) {
  const best = cover?.view ?? front.indexOf(Math.max(...front)), img = (q) => q.cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, q.cv.width, q.cv.height), P = seen[best].pts; let beard = null;
  if (!fem) { const L = views.map((q, i) => [front[i], readBeard(img(q), seen[i].pts, q.px)]).filter(([w], i) => i === best || w > 0.5 * front[best]), all = L.reduce((t, [w]) => t + w, 0); beard = Object.fromEntries(Object.keys(L[0][1]).map((k) => [k, L.reduce((t, [w, b]) => t + (b[k] * w) / all, 0)])); }
  const half = Math.hypot(P[454][0] - P[234][0], P[454][1] - P[234][1]) / 2 || 1, moles = views[best].px < 180 ? [] : readMoles(img(views[best]), P, { hair: cover?.at, bearded: beardOf(beard).beard > 0 }).map((g) => ({ ...g, at: spotOf(P, g.x, g.y), size: (g.r / half) * 0.95 })); return { beard, moles };
}
// 눈·눈썹·입: 막대를 가장 덜 움직이고도 과녁에 닿는 모양부터 차례로. 쌍꺼풀이 뚜렷하면 쌍꺼풀 있는 눈을 앞에 둔다
const CREASED = { 4: 0.4, 7: 1, 9: 0.5 }, SLIT = { 2: 0.3, 5: 0.2, 11: 0.6 }, PARTS = {
  eye: { n: 12, keys: ['eyeW', 'eyeO', 'eyeT', 'lean', 'dome', 'bag', 'sag'], ids: ['xeyeS', 'eyW', 'eyH', 'xeyeT', 'eyL', 'rE1', 'rE2', 'rE3'] },
  brow: { n: 10, keys: ['browY', 'browT', 'browC', 'browG', 'browK'], ids: ['bwY', 'bwA', 'bwC', 'bwG', 'bwT'], skip: [7, 8] },
  mouth: { n: 8, keys: ['lipW', 'lipC', 'lipY', 'lipT'], ids: ['xlipW', 'lpC', 'mtY', 'lpU', 'lpL'] },
};
const KIN = [0, 0, 1, 2, 3, 1, 4, 0, 1, 3, 2, 3];                                    // 눈 모양의 갈래: 둥근 · 치켜 오른 · 처진 · 나른한 · 웃는
const creased = (lid) => (lid ? clamp((lid.deep - 0.08) / 0.3, 0, 1) : 0.5);
export function kinds(S, f) {
  const g = bare({ ...plainFace(f), sex: S.fem }), T = aim(S.z, g, 1.25), o = {}, c = creased(S.lid);
  for (const part in PARTS) { const { n, keys, ids, skip = [] } = PARTS[part], L = []; for (let i = 0; i < n; i++) if (!skip.includes(i)) { const r = chase({ ...g, [part]: i }, T, { rounds: 2, hold: 1.3, keys, ids }); L.push([i, r.cost + (part === 'eye' ? (1 - (CREASED[i] || 0)) * c * 1.2 + (CREASED[i] || 0) * (1 - c) * 2 - (SLIT[i] || 0) * (1 - c) * 0.8 : 0) + (i ? (part === 'mouth' && i === 7 ? 0.5 : 0.15) : 0)]); } o[part] = L.sort((a, b) => a[1] - b[1]).map((q) => q[0]); }
  // '다른 눈매'로 내놓을 차례: 첫째와 갈래가 다른 것부터
  const [one, ...rest] = o.eye, far = (i) => (KIN[i] === KIN[one] ? 1 : 0); o.eye = [one, ...rest.filter((i) => !far(i)), ...rest.filter(far)]; return o;
}
// carve 가 정하는 것들. BARS: 닮음의 세기를 따라 늘고 주는 막대, WORN: 고른 얼굴에서 옮겨 입힐 것 모두
export const BARS = [...new Set([...HANDS, ...ids, ...ODD, 'bwD'])], WORN = [...BARS, 'imp', 'head', 'eye', 'brow', 'mouth', 'crA', 'crH', 'hair', 'bang', 'hrV', 'hrL', 'hrW', 'hrB', 'hrS', 'hrH', 'tip', 'streak', 'cTp', 'cSt', 'cHr', 'cSk', 'cLp', 'mkP', 'cBw', 'cE1', 'cE2', 'eye2', 'eyeC', 'beard', 'bdD', 'bdL', ...[0, 1, 2, 3].flatMap((i) => [...'kxysarmc'].map((q) => `d${i}${q}`))];
export const PLAIN = { much: 1.25, eyes: 1, line: 1, brows: 1, eye: 0, hair: 0 };
const LINE = ['tall', 'w0', 'w1', 'w2', 'w3', 'w4'], bars = (v) => Object.fromEntries(Object.entries(v).map(([id, x]) => [id, clamp(Math.round(x * FINE), -FINE, FINE) || 0]));
// 읽어 둔 것(S)으로 얼굴을 빚는다. how: 닮음의 세기 much, 부위마다의 세기 eyes·line·brows, 몇째로 가까운 눈·머리를 쓸지 eye·hair
export function carve(S, f, how = PLAIN, { color = true, hair = true, marks = true } = {}) {
  const q = { ...PLAIN, ...how }, only = {}; for (const k of PARTS.eye.keys.concat('eyeG')) only[k] = q.eyes; for (const k of LINE) only[k] = q.line; for (const k of PARTS.brow.keys) only[k] = q.brows;
  const g = { ...bare({ ...plainFace(f), sex: S.fem }), eye: S.kinds.eye[Math.min(q.eye, S.kinds.eye.length - 1)], brow: S.kinds.brow[0], mouth: S.kinds.mouth[0] }, T = aim(S.z, g, q.much, only), c = creased(S.lid);
  if (q.eye) { const M = ofToon(g); for (const k of PARTS.eye.keys) T[k] += (M[k] - T[k]) * 0.45; } const r = chase(g, T);      // 다른 눈매를 고르면 그 모양다움을 반쯤 남긴다
  Object.assign(g, bars(r.v), bars(Object.fromEntries(Object.entries(S.deep).map(([k, v]) => [k, v * q.much])))); if (S.lid) Object.assign(g, bars({ crA: c * 1.7 - 0.8, crH: c > 0.2 ? clamp((S.lid.high - 0.11) * 4, -0.6, 0.9) : 0 })); if (Number.isFinite(S.dark)) g.bwD = clamp(Math.round((((S.dark - 0.54) / 0.15) * 0.35 * q.brows + (S.fem ? 0.1 : 0.3)) * FINE), -FINE, FINE) || 0;
  if (color) Object.assign(g, tinted(S, g)); if (hair && S.hair) Object.assign(g, dress(S.hair, q.hair, S.fem)); if (S.fem) g.beard = 0; else if (marks && S.beard) Object.assign(g, beardOf(S.beard)); if (marks) Object.assign(g, molesOf(S.moles || [], g)); return g;
}
// 빛깔: 사진과 우리 얼굴 바탕을 똑같이 재어 살빛보다 얼마나 짙은지를 옮긴다. 머리빛은 머리카락 자리 전체에서 고른 색이 있으면 그것을 쓴다
function tinted(S, f) {
  const t = TONE0[S.fem], now = S.fem ? { skin: SKIN[2], hair: HAIR[5][0] } : { skin: SKIN[1], hair: HAIR[4][0] }, tones = S.hair?.tone ? S.tones.map((q) => ({ ...q, hair: S.hair.tone, bald: false })) : S.tones, o = toonTone(matchTone(f, { ...now, lip: mixC(now.skin, '#cc4a5c', 0.6) }, tones, tones.map(() => t))); delete o.bwT; delete o.bwD; return Object.assign(o, { cSk: skinOf(tones) }, S.hair?.tone && { cHr: hairOf(S.hair.tone, tones) }, irisOf(tones));
}
// 후보 넷. how: 지금 고른 것, turn: 몇 번째 다듬기인가(뒤로 갈수록 조금씩 바꾼다)
export function four(S, how = PLAIN, turn = 0, hair = true) {
  const d = [0.45, 0.3, 0.2][Math.min(turn, 2)], up = (k, v) => ({ ...how, [k]: clamp(how[k] + v, 0.3, 2.2) }), eyes = S.kinds.eye.length, hairs = (hair && S.hair?.list.length) || 1;
  if (!turn) return [['고르게', how], ['또렷하게', up('much', d + 0.25)], ['다른 눈매', { ...how, eye: (how.eye + 1) % eyes }], hairs > 1 ? ['다른 머리', { ...how, hair: (how.hair + 1) % hairs }] : ['부드럽게', up('much', -d)]];
  return [['지금 얼굴', how], ...(turn % 2 ? [['눈을 더 닮게', up('eyes', d)], ['얼굴선을 더 닮게', up('line', d)], ['전체를 부드럽게', up('much', -d)]] : [['눈썹을 더 닮게', up('brows', d)], ['다른 눈매', { ...how, eye: (how.eye + 1) % Math.min(4, eyes) }], hairs > 1 ? ['다른 머리', { ...how, hair: (how.hair + 1) % hairs }] : ['전체를 또렷하게', up('much', d)]])];
}
// 사진에서 새로 풀 것이라 먼저 비우는 막대
const BARE = /^(jaw|chin|cheek|nose|lipW|xjaw|xchin|xcheek|xnose|xlipW|x?eye[STGY]|jw|cn|ck|ch|fh|ns|nb|mt|lp|bw[YGLAC]$|ey[WHILPZ]|r(?!To|Fl|Fk|Ag|Hd)[SFHTJCKPNULWA]|rE[1-3a-d]|y[BENMJC]|t.[xyz]$)/;
