// 만화 얼굴의 모양: 바탕 얼굴에 표정을 더하고, 막대가 가리키는 만큼 눈·코·입·턱을 부드럽게 옮긴다. 단위는 자료 그대로 미터(두 눈 사이가 원점).
import { TOUCH } from '@shared/face.js';
import { toonData } from './toondata.js';

const PI = Math.PI, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, g1 = (d, s) => Math.exp(-(d * d) / (s * s));
export const KIND = { skin: 0, mouth: 1, white: 2, iris: 3, hi: 4, line: 5, lash: 6, brow: 7 };
export const HEAD_K = [1.14, 1.15], MIDT = [0, 0.04, -0.08];                 // 게임에서의 크기(남, 여), 머리카락과 모자가 재는 머리의 가운데
// 옛 얼굴판의 자리(R 단위. 눈이 y = -0.2) → 이 얼굴의 자리. 찍는 무늬와 문신이 쓴다
export const PLANE = { k: 0.1115, y: 0.2 };
// 손끝으로 빚는 점의 자리(shared/face.js 의 TOUCH, 데시미터) → 이 얼굴의 자리
export const fromTouch = (x, y) => [x * 0.145, y > 0.2 ? (y - 0.2) * 0.155 : (y - 0.2) * 0.093];
const TR = [0.03, 0.013, 0.012, 0.012, 0.01, 0.009, 0.009, 0.018, 0.026, 0.013, 0.013, 0.013, 0.009, 0.02, 0.019, 0.022, 0.01, 0.022, 0.02, 0.008, 0.008];

// w: { 이름: 값 }(모두 0 이면 바탕 그대로). 돌려주는 함수: (x, y, z, 조각 k, 귀인가, out) → out
export function warper(w, fem) {
  const ex = toonData().faces[fem ? 'f' : 'm'].ex, v = (id, d = 0) => w[id] ?? d, eW = v('eyeW', 1), eH = v('eyeH', 1), iK = v('irisK', 1), touch = [];
  TOUCH.forEach(([, tx, ty], i) => { const d = ['x', 'y', 'z'].map((q) => w[`t${i.toString(36)}${q}`] || 0); if (d.some(Boolean)) { const [x, y] = fromTouch(tx, ty); touch.push([x, y, TR[i], ...d.map((q) => q * (0.35 * TR[i] + 0.0015))]); } });
  const T = { l1: 0, l2: 0, l3: 0, low: 0, tilt: 0, c1x: 0, c1y: 0, c2x: 0, c2y: 0, apart: 0, eyeY: 0, eyeZ: 0, irisY: 0, browY: 0, browG: 0, browA: 0, browZ: 0, nose: 0, noseY: 0, noseW: 0, noseU: 0, bridge: 0, hump: 0, mouthW: 0, mouthY: 0, mouthZ: 0, corner: 0, lipU: 0, lipL: 0, jaw: 0, jawY: 0, jawC: 0, chin: 0, chinW: 0, chinZ: 0, cheek: 0, cheekZ: 0, boneW: 0, boneY: 0, boneZ: 0, foreW: 0, foreZ: 0, headW: 0, headH: 0, headD: 0, nape: 0, erS: 0, erP: 0, erO: 0, erY: 0, erL: 0, yBr: 0, yEy: 0, yEs: 0, yNo: 0, yMo: 0, yJw: 0, yCk: 0 }; for (const q in T) T[q] = w[q] || 0;
  return (x0, y, z, k, ear, out) => {
    const s = x0 < 0 ? -1 : 1, ax = Math.abs(x0), side = ss(0, 0.008, ax); let X = ax, Y = y, Z = z;
    if (ear) {                                   // 귀: 뿌리를 붙박고 키우고, 벌리고, 끝을 뾰족하게 뺀다
      const rx = 0.072, ry = -0.012, rz = -0.088, k1 = 0.9 + 0.3 * T.erS, u = clamp((y + 0.012) / 0.033), p = Math.max(0, T.erP), o = clamp((ax - rx) / 0.036);
      X = rx + (ax - rx) * k1; Y = ry + (y - ry) * k1; Z = rz + (z - rz) * k1; if (y < ry) Y += (y - ry) * 0.45 * T.erL * o;
      X += p * 0.042 * u * u * (0.35 + 0.65 * o) + T.erO * 0.02 * o; Y += p * 0.045 * u * u * u + T.erY * 0.014; Z -= p * 0.024 * u * u + T.erO * 0.012 * o;
    } else {
      const eye = k > 1 && k < 7, F = k ? 1 : ss(-0.052, -0.012, z);
      if (F > 0) {
        const dx = ax - ex, f = Math.exp(-((dx / 0.04) ** 2 + (y / 0.04) ** 2)) * F;
        if (k === 3 || k === 4) {                 // 눈동자: 눈 크기를 조금만 따라가고, 제 크기와 높이를 갖는다
          const e = iK * Math.pow(eW * eH, 0.5); X = ex + dx * e; Y = y * e + T.irisY * 0.006;
        } else {
          X = ex + dx * lerp(1, eW, f); Y = y * lerp(1, eH, f);
          // 위 눈꺼풀 세 자리, 아래 눈시울, 앞뒤 꼬리
          const up = ss(-0.004, 0.006, y) * g1(y - 0.01, 0.02) * F; if (up > 0.001) Y += (T.l1 * g1(dx + 0.016, 0.012) + T.l2 * g1(dx, 0.013) + T.l3 * g1(dx - 0.018, 0.013)) * 0.0065 * up;
          const lo = ss(0.003, -0.007, y) * g1(y + 0.012, 0.018) * g1(dx, 0.022) * F; if (lo > 0.001) Y -= T.low * 0.005 * lo;
          const c1 = g1(dx + 0.021, 0.011) * g1(y + 0.004, 0.014) * F, c2 = g1(dx - 0.026, 0.014) * g1(y, 0.016) * F; X += T.c2x * 0.006 * c2 - T.c1x * 0.005 * c1; Y += T.c1y * 0.005 * c1 + T.c2y * 0.0065 * c2;
          Y += dx * T.tilt * 0.3 * f;
        }
        const row = g1(y, 0.045) * F; if (row > 0.001) { X += T.apart * 0.006 * row * ss(0.004, 0.03, ax) * ss(0.105, 0.075, ax); Y += T.eyeY * 0.008 * row; Z -= T.eyeZ * 0.006 * g1(dx, 0.03) * g1(y - 0.004, 0.026) * F; }
        const br = (k === 7 ? 1 : g1(y - 0.036, 0.018) * F) * ss(0.105, 0.075, ax); if (br > 0.001) { Y += T.browY * 0.008 * br + (k === 7 ? (ax - 0.045) * T.browA * 0.28 : 0); if (k === 7) X += T.browG * 0.006; Z += T.browZ * 0.005 * br; }
        if (ax < 0.05) {
          // 코: 끝과 콧대, 콧방울
          const n = g1(ax, 0.0115) * g1(y + 0.0385, 0.013) * F, b = g1(ax, 0.0095) * g1(y + 0.01, 0.021) * F; Z += T.nose * 0.009 * n + T.bridge * 0.008 * b + T.hump * 0.006 * g1(ax, 0.009) * g1(y + 0.018, 0.01) * F;
          Y += (T.noseY * -0.007 + T.noseU * 0.004) * g1(ax, 0.02) * g1(y + 0.038, 0.015) * F; X *= 1 + T.noseW * 0.3 * g1(ax, 0.015) * g1(y + 0.042, 0.01) * F;
          // 입
          const my = y + 0.063, m = Math.exp(-((my / 0.02) ** 4) - (ax / 0.037) ** 4) * F; if (m > 0.001) { X = lerp(X, X * (1 + T.mouthW * 0.32), m); Y += T.mouthY * 0.006 * m; Z += T.mouthZ * 0.005 * m; Y += T.corner * 0.0035 * g1(ax - 0.019, 0.011) * g1(my, 0.011) * F; const lz = g1(ax, 0.014) * F; Z += T.lipU * 0.0022 * lz * g1(my - 0.006, 0.005) + T.lipL * 0.0024 * lz * g1(my + 0.007, 0.005); }
        }
        // 볼과 광대, 이마
        X += T.cheekZ * 0.003 * g1(ax - 0.055, 0.024) * g1(y + 0.04, 0.022) * F; Z += (T.cheekZ * 0.006 * g1(ax - 0.042, 0.022) * g1(y + 0.038, 0.02) + T.boneZ * 0.005 * g1(ax - 0.052, 0.02) * g1(y + 0.018 - T.boneY * 0.007, 0.014)) * F; Z += T.foreZ * 0.007 * g1(y - 0.085, 0.036) * g1(ax, 0.06) * F;
        // 턱 끝
        const cz = ss(-0.045, 0.0, z); X *= 1 + T.chinW * 0.34 * ss(-0.06, -0.098, y) * cz; Z += T.chinZ * 0.009 * g1(y + 0.092, 0.018) * g1(ax, 0.034) * cz;
        // 양쪽을 다르게
        if (T.yBr && k === 7) Y += T.yBr * s * -0.004; if (T.yEy) Y += T.yEy * s * -0.0035 * f; if (T.yEs && (eye || !k)) { const e = 1 - T.yEs * s * 0.13 * f; X = ex + (X - ex) * e; Y *= e; }
      }
      // 턱과 볼, 이마의 너비(옆얼굴까지)
      const d = ss(-0.016, -0.086, y); X *= 1 + T.jaw * 0.16 * d + T.cheek * 0.085 * g1(y + 0.038, 0.032) + T.boneW * 0.05 * g1(y + 0.012 - T.boneY * 0.008, 0.024) + T.foreW * 0.055 * ss(0.015, 0.075, y) + T.jawC * 0.07 * g1(y + 0.062 - T.jawY * 0.014, 0.018) * ss(0.03, -0.03, z)
        + T.boneY * 0.026 * (g1(y - 0.006, 0.017) - g1(y + 0.034, 0.017)) + T.jawY * 0.034 * (g1(y + 0.046, 0.016) - g1(y + 0.08, 0.016));
      if (T.boneY && !k) Z += T.boneY * 0.0022 * g1(ax - 0.052, 0.018) * (g1(y + 0.006, 0.012) - g1(y + 0.032, 0.012));
      Y -= T.chin * 0.015 * ss(-0.034, -0.092, y); if (T.nape && y < -0.05 && z < 0) Y -= T.nape * 0.006 * ss(-0.05, -0.08, y) * ss(0.01, -0.03, z);
      if (T.yCk) X *= 1 - T.yCk * s * 0.05 * g1(y + 0.04, 0.03);
      if (touch.length) for (const [tx, ty, r, a, b, c] of touch) { const q = Math.exp(-(((ax - tx) / r) ** 2 + ((y - ty) / r) ** 2)) * (k ? 1 : ss(-0.05, -0.005, z)); if (q > 0.002) { X += a * q * side; Y += b * q; Z += c * q; } }
    }
    X *= 1 + T.headW * 0.07; Y *= 1 + T.headH * 0.075; Z = -0.078 + (Z + 0.078) * (1 + T.headD * 0.07);
    let x = X * s; if (!ear) { if (T.yNo) x += T.yNo * -0.0035 * g1(ax, 0.016) * g1(y + 0.03, 0.022) * ss(-0.02, 0, z); if (T.yMo) x += T.yMo * -0.0045 * g1(ax, 0.034) * g1(y + 0.063, 0.02) * ss(-0.03, 0, z); if (T.yJw) x += T.yJw * -0.007 * ss(-0.045, -0.095, y); }
    out[0] = x; out[1] = Y; out[2] = Z; return out;
  };
}

// ------------------------------------------------------------------ 표정
// m: 표정 조각의 세기. 같은 자리(눈썹 BRW·눈 EYE·입 MTH)의 바탕 표정은 물러난다. shut: 눈을 감은 정도, one: 한쪽 눈만(오른쪽)
export const TOON_EXPR = {
  smile: { m: { MTH_Fun: 1.15, BRW_Joy: 0.3 }, shut: 0 }, joy: { m: { EYE_Joy: 1, MTH_Joy: 0.75, BRW_Joy: 0.8 }, shut: 1 }, laugh: { m: { EYE_Joy: 1, MTH_Joy: 0.8, MTH_A: 0.35, BRW_Joy: 1 }, shut: 1 }, bright: { m: { MTH_Joy: 0.85, BRW_Joy: 0.7 }, shut: 0 },
  wink: { m: { EYE_Joy: 1, MTH_Joy: 0.6, BRW_Joy: 0.5 }, shut: 1, one: 1 }, proud: { m: { EYE_Joy: 1, MTH_Fun: 1.2, BRW_Fun: 0.7 }, shut: 1 }, sad: { m: { BRW_Sorrow: 1, EYE_Sorrow: 0.8, MTH_Sorrow: 0.7 }, shut: 0 }, cry: { m: { EYE_Close: 1, BRW_Sorrow: 1, MTH_Sorrow: 1 }, shut: 1 },
  wow: { m: { BRW_Surprised: 1, EYE_Surprised: 0.9, MTH_O: 0.65 }, shut: 0 }, angry: { m: { BRW_Angry: 1, EYE_Angry: 0.8, MTH_Angry: 0.9 }, shut: 0 }, doze: { m: { EYE_Close: 1, MTH_Fun: 0.3 }, shut: 1 },
};
const add = (P, F, name, k, one) => { const m = F.morphs[name]; if (!m || !k) return; for (let j = 0; j < m.i.length; j++) { const v = m.i[j] * 3, q = one && P[v] > 0 ? 0 : k * m.s; if (q) { P[v] += m.d[j * 3] * q; P[v + 1] += m.d[j * 3 + 1] * q; P[v + 2] += m.d[j * 3 + 2] * q; } } };
// 바탕 표정(base)에 x 를 얹은 점들의 자리(빚기 전)
export function pose(F, base, x) {
  const P = F.pos.slice(), top = new Set(x ? Object.keys(x.m).map((q) => q.slice(0, 3)) : []);
  for (const q in base) if (!top.has(q.slice(0, 3))) add(P, F, q, base[q]); else if (x.one) { const m = F.morphs[q]; for (let j = 0; m && j < m.i.length; j++) { const v = m.i[j] * 3; if (F.pos[v] > 0) for (let c = 0; c < 3; c++) P[v + c] += m.d[j * 3 + c] * m.s * base[q]; } }
  if (x) for (const q in x.m) add(P, F, q, x.m[q], x.one && q.startsWith('EYE'));
  // 웃으며 감은 눈에서는 눈동자와 눈빛을 머리 안으로 물린다(감은 줄 사이로 비치지 않게)
  if (x?.m.EYE_Joy) for (let i = 0; i < F.n; i++) if ((F.kind[i] === 3 || F.kind[i] === 4) && !(x.one && F.pos[i * 3] > 0)) P[i * 3 + 2] -= 0.02 * x.m.EYE_Joy;
  return P;
}

// ------------------------------------------------------------------ 머리통까지의 거리(머리카락·모자·귀·뿔이 읽는다)
const maps = new Map(), OCCI = 0.19;
// 머리의 가운데(MIDT)에서 본 바탕 머리통. 자료의 표는 조금 다른 자리에서 잰 것이라 빛살을 쏘아 옮긴다
export function skull0(q) {
  if (maps.has(q)) return maps.get(q); const D = toonData(), { NA, NE, cen } = D, S = D.faces[q].skull, M = new Float32Array(NA * NE * 3);
  const r = (x, y, z) => { const l = Math.hypot(x, y, z) || 1e-6, u = ((Math.atan2(x, z) / (PI * 2)) * NA + NA) % NA, w = (Math.asin(clamp(y / l, -1, 1)) / PI + 0.5) * (NE - 1), i = Math.floor(u) % NA, j = Math.min(NE - 2, Math.floor(w)), a = u - Math.floor(u), b = w - j, k = (i + 1) % NA, o = j * NA; return (S[o + i] * (1 - a) + S[o + k] * a) * (1 - b) + (S[o + NA + i] * (1 - a) + S[o + NA + k] * a) * b - l; };
  for (let e = 0; e < NE; e++) for (let a = 0; a < NA; a++) {
    const el = (e / (NE - 1) - 0.5) * PI, az = (a / NA) * PI * 2, d = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]; let lo = 0.01, hi = 0.3;
    for (let i = 0; i < 18; i++) { const t = (lo + hi) / 2; if (r(...d.map((v, c) => v * t + MIDT[c] - cen[c])) > 0) lo = t; else hi = t; }
    for (let c = 0; c < 3; c++) M[(e * NA + a) * 3 + c] = d[c] * lo + MIDT[c];
  }
  maps.set(q, M); return M;
}
// 빚은 얼굴의 머리통 표. unit: 자료 1m 를 표의 단위(머리 반지름 R 의 배수)로 옮기는 값
export function toonMap(fem, warp, unit) {
  const { NA, NE } = toonData(), S = skull0(fem ? 'f' : 'm'), M = new Float32Array(NA * NE), o = [0, 0, 0];
  for (let i = 0; i < M.length; i++) { warp(S[i * 3], S[i * 3 + 1], S[i * 3 + 2], 0, 0, o); M[i] = Math.hypot(o[0] - MIDT[0], o[1] - MIDT[1], o[2] - MIDT[2]) * unit; }
  // 표본의 머리통은 귀 뒤가 납작하다. 옆에서 볼 때 뒤통수가 둥글게 나오도록 뒤로 빼고, 목덜미 쪽은 그대로 둔다
  for (let e = 0; e < NE; e++) for (let a = 0; a < NA; a++) { const el = (e / (NE - 1) - 0.5) * 180, b = Math.max(0, -Math.cos((a / NA) * PI * 2)); M[e * NA + a] *= 1 + OCCI * Math.pow(b, 1.2) * Math.exp(-(((el - 12) / (el > 12 ? 44 : 40)) ** 2)); }
  for (const e of [0, NE - 1]) { let s = 0; for (let u = 0; u < NA; u++) s += M[e * NA + u] / NA; for (let u = 0; u < NA; u++) M[e * NA + u] = s; }
  warp(0, -0.0385, 0.035, 0, 0, o); M.nose = [(o[1] - MIDT[1]) * unit, (o[2] - MIDT[2]) * unit, 0.016 * unit]; M.flat = true; return M;          // 코끝(복면이 걸리는 자리). flat: 각도를 옮겨 재지 않는다
}
// 머리통의 한 방향이 얼마나 먼가(머리 반지름 R 의 배수)
export function mapAt(M, x, y, z, out) {
  const { NA, NE } = toonData(), l = Math.hypot(x, y, z) || 1, el = Math.asin(clamp(y / l, -1, 1)), a = Math.atan2(x, z), u = ((a / (PI * 2)) * NA + NA) % NA, w = (el / PI + 0.5) * (NE - 1), i = Math.floor(u) % NA, j = Math.min(NE - 2, Math.floor(w)), fu = u - Math.floor(u), fw = w - j, i1 = (i + 1) % NA, o = j * NA, r = (M[o + i] * (1 - fu) + M[o + i1] * fu) * (1 - fw) + (M[o + NA + i] * (1 - fu) + M[o + NA + i1] * fu) * fw, c = Math.cos(el);
  out[0] = Math.sin(a) * c * r; out[1] = (y / l) * r; out[2] = Math.cos(a) * c * r; return out;
}
