// 사진 보고 맞추기: 사진에서 얼굴 자리를 찾고 → 막대를 풀고 → 그 얼굴을 같은 각도로 그려 같은 도구로 다시 찾아 어긋난 만큼 고친다(두 번).
//   그림에서도 같은 도구가 같은 버릇으로 자리를 짚으므로, 견준 차이만 남기면 도구의 버릇은 지워진다. 눈썹과 눈동자는 그림이라 이렇게 견주어야만 맞출 수 있다.
import * as THREE from 'three';
import { FINE, encodeFace } from '@shared/face.js';
import { createCharacter } from '../models/character.js';
import { shapeHead } from '../models/realhead.js';
import { realWeights } from '../models/realcustom.js';
import { DM, MID } from '../models/realface.js';
import { Studio, makeRenderer } from '../ui/studio.js';
import { SKIN, HAIR, EYE, hexOf } from '../models/custom.js';
import { mixC } from '../models/realskin.js';
import { moodOf, moodWeights, solve, wear, predict } from './solve.js';
import { matchTone, readTone } from './tint.js';

const S = 448, SPAN = 3, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const BARE = { hair: 3, bang: 9, kin: 0, ink: 0, mark: 0, beard: 0, d0k: 0, d1k: 0, d2k: 0, d3k: 0 };
const _m = new THREE.Matrix4(), _v = new THREE.Vector3();

// 고개 방향 pose 로 본 얼굴 그림
export class Painter {
  constructor() { this.r = makeRenderer(); this.r.setPixelRatio(1); this.r.setSize(S, S, false); this.st = new Studio(20); this.st.scene.background = new THREE.Color('#a8b0bc'); this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = S; this.g = this.cv.getContext('2d', { willReadFrequently: true }); }
  draw(f, pose, classId, look = {}, mood = null) {
    const m = createCharacter({ classId, look: '1.x.x.....' + encodeFace({ ...f, ...BARE, ...look }), solo: 1 }); m._idleT = 1e9; if (m.gait) m.gait = { ...m.gait, look: 0, idle: 0 }; for (const w of m.weaponMeshes) w.visible = false; m._blink = 99; if (m.real) m.real.fixed = true; this.st.scene.add(m.group); for (let i = 0; i < 8; i++) m.update(1 / 24); m._look(false); if (mood && m.real) { m.real.act(mood); m.real.update(0, 0, 0, 0); } m.group.updateMatrixWorld(true);
    const bone = m.bones[m.I.head], at = m.body.real.at, K = DM * (at.k || 1), R = pose.R, D = 1 / clamp(pose.k, 0.02, 0.2), c = this.st.cam; _v.set(at.hc[0] - MID[0] * K + R[6] * D * K, at.hc[1] - MID[1] * K + R[7] * D * K, at.hc[2] - MID[2] * K + R[8] * D * K);
    _m.set(R[0], R[3], R[6], _v.x, R[1], R[4], R[7], _v.y, R[2], R[5], R[8], _v.z, 0, 0, 0, 1).premultiply(bone.matrixWorld).decompose(c.position, c.quaternion, _v); c.fov = (2 * Math.atan(SPAN / 2 / D) * 180) / Math.PI; c.aspect = 1; c.near = 0.05; c.updateProjectionMatrix(); c.updateMatrixWorld(); this.st.render(this.r); this.g.drawImage(this.r.domElement, 0, 0); this.st.scene.remove(m.group); m.dispose(); return this.cv;
  }
  close() { this.r.dispose(); this.r.forceContextLoss?.(); }
}
// ---- 사진 읽기
export const SIDE = 640;                                                          // 얼굴만 잘라 낸 사진의 크기(px). 얼굴을 그릴 때와 같은 틀로 자른다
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
// 그림 속 자리(px) → 얼굴 크기로 잰 자리(dm, 위가 +)
export const unit = (pose) => (p) => [(p[0] - pose.tx) / pose.s, -(p[1] - pose.ty) / pose.s, -(p[2] || 0) / pose.s];
export const HERE = { s: S / SPAN, tx: S / 2, ty: S / 2 };

// finder: find.js 의 도구, views: [{ cv 사진 그림판 }], f: 지금 얼굴(성별과 머리 모양 따위를 이어받는다), tell(0~1)
export async function fitPhotos({ finder, views, f, classId, tell = () => {}, rounds = 3, color = true, step = () => {} }) {
  const seen = views.map((v) => v.found || finder.find(v.cv)); if (seen.some((v) => !v)) throw new Error('얼굴을 찾지 못했습니다'); const rest = () => new Promise((r) => setTimeout(r, 0)), pen = new Painter();
  try {
    const base = { ...f, real: 1 }; let got = null; for (const imp of [0, 1, 2]) { const r = solve(seen, { ...base, imp }, { rounds: 12 }); r.imp = imp; r.score = r.cost + (r.err / 0.01) ** 2 * 60; if (!got || r.score < got.score) got = r; await rest(); tell(0.1 + imp * 0.08); }
    base.imp = got.imp; let out = wear(base, got.v), note = {}; step(out, got); const tones = color && views.map((v, i) => readTone(v.cv, seen[i].pts));
    for (let k = 0; k < rounds; k++) {
      const fixed = [], pairs = [];
      for (let i = 0; i < seen.length; i++) {
        const pose = got.poses[i], mine = finder.find(pen.draw(out, pose, classId, {}, moodWeights(pose.mood))); await rest(); tell(0.35 + ((k + (i + 1) / seen.length) / rounds) * 0.55); if (!mine) { fixed.push(seen[i]); continue; }
        // 내 그림에서 짚은 자리와 셈한 자리의 차이가 도구의 버릇이다
        const said = predict(out, pose), a = unit(HERE), q = unit(pose); let far = 0; for (const [j, e] of said) far += (a(mine.pts[j])[2] - e[2]) / said.size; fixed.push({ ...seen[i], pts: seen[i].pts.map((p, j) => { const e = said.get(j); if (!e) return p; const m = a(mine.pts[j]), dx = clamp(m[0] - e[0], -0.07, 0.07), dy = clamp(m[1] - e[1], -0.07, 0.07); return [p[0] - dx * pose.s, p[1] + dy * pose.s, p[2] + clamp(m[2] - e[2] - far, -0.3, 0.3) * pose.s]; }) }); pairs.push({ photo: seen[i].pts.map(q), mine: mine.pts.map(a), pose, mood: seen[i].mood, tone: tones && [tones[i], readTone(pen.cv, mine.pts)] });
      }
      got = { ...solve(fixed, base, { rounds: 10, start: got, even: true }), imp: got.imp }; const brow = { ...Object.fromEntries(Object.keys(GAIN).map((k) => [k, out[k]])), ...eyebrow(pairs, out) }, skin = hexOf(out.cSk) || SKIN[out.skin];
      const tint = tones && pairs.length ? matchTone(out, { skin, hair: hexOf(out.cHr) || HAIR[out.hairC][0], lip: hexOf(out.cLp) || mixC(skin, '#cc4a5c', 0.6), iris: hexOf(out.cE1) || EYE[out.eyeC] }, pairs.map((p) => p.tone[0]), pairs.map((p) => p.tone[1])) : {};
      out = { ...wear(base, got.v), ...brow, ...held(out), ...tint }; note = { pairs }; step(out, got, pairs);
    }
    tell(1); return { f: out, poses: got.poses, err: got.err, note, ids: Object.keys(got.v), brows: Object.keys(GAIN).concat(color ? [] : ['bwT', 'bwD']), tint: color ? held(out) : {}, mood: Math.min(...seen.map((v) => { const q = moodOf(v.mood); return Math.max(q.smile, q.jaw); })) };
  } finally { pen.close(); }
}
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
// 막대를 한 칸 움직일 때 위의 모양이 얼마나 바뀌는가(client/dev/fit.js 로 잰 것)
export const GAIN = {
  bwY: [3.99, 0.15, -0.06, 0.28, -1.51, 0.7], bwG: [-0.03, 0.41, 0.61, 0.11, 0.66, 0.15], bwL: [0.1, 0.25, 0.57, 0.11, 0.35, 0.09], bwA: [2.03, 0.3, 0.44, 0.33, 1.27, 0.86], bwC: [2.1, -0.01, -0.13, 0.23, 0.38, 0.8],
};                                                                                // 천분의 dm, 차례대로 y g l t a c
function eyebrow(pairs, was) {
  if (!pairs?.length) return {};
  const a = pairs.map((p) => browShape(p.photo)), b = pairs.map((p) => browShape(p.mine)), ks = ['y', 'g', 'l', 't', 'a', 'c'], d = ks.map((k) => avg(a.map((x, i) => x[k] - b[i][k]))), ids = Object.keys(GAIN), n = ids.length, A = Array.from({ length: n }, () => new Array(n + 1).fill(0));
  ids.forEach((q, i) => { ids.forEach((r, j) => { ks.forEach((k, m) => { A[i][j] += GAIN[q][m] * GAIN[r][m]; }); }); A[i][i] += 0.9; ks.forEach((k, m) => { A[i][n] += GAIN[q][m] * d[m] * 1e3; }); });
  for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; [A[i], A[p]] = [A[p], A[i]]; for (let j = 0; j < n; j++) if (j !== i) { const s = A[j][i] / A[i][i]; for (let k = i; k <= n; k++) A[j][k] -= A[i][k] * s; } }
  return Object.fromEntries(ids.map((q, i) => [q, clamp(Math.round((was[q] | 0) + (A[i][n] / A[i][i]) * 0.9), -FINE, FINE) || 0]));
}
