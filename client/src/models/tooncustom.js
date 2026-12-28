// 생김새 부호(shared/face.js)를 만화 얼굴의 모양(w), 바탕 표정(base), 그림(look)으로 옮긴다.
import { FINE, TOUCH, amount } from '@shared/face.js';
import { mixC } from './toonskin.js';

// 인상(갸름한·맑은·강한)마다 [여자, 남자]
const IMP = [
  [{ w: { eyeW: 1.05, eyeH: 1.08, cheek: -0.12, jaw: -0.1 }, base: { BRW_Joy: 0.18, MTH_Fun: 0.55 }, look: { bT: 12, bC: 22, wing: 0 } }, { w: { eyeH: 1.03, jaw: -0.12, chin: 0.05 }, base: { BRW_Angry: 0.3, EYE_Angry: 0.12, MTH_Fun: 0.5 }, look: { bT: 17, bA: 10, bC: 18 } }],
  [{ w: { eyeW: 1.08, eyeH: 1.18, cheek: 0.05, chin: -0.12 }, base: { BRW_Joy: 0.25, MTH_Fun: 0.65 }, look: { bT: 12, bC: 24 } }, { w: { eyeW: 1.03, eyeH: 1.12, chin: -0.12 }, base: { BRW_Joy: 0.05, MTH_Fun: 0.6 }, look: { bT: 18, bA: 2, bC: 18 } }],
  [{ w: { eyeW: 1.08, eyeH: 1.02, tilt: 0.3, cheek: -0.15, chin: 0.05 }, base: { BRW_Angry: 0.25, EYE_Angry: 0.25, MTH_Fun: 0.45 }, look: { bT: 14, bA: 12, bC: 18 } }, { w: { eyeH: 0.98, tilt: 0.12, jaw: 0.05, chin: 0.1 }, base: { BRW_Angry: 0.45, EYE_Angry: 0.28, MTH_Fun: 0.45 }, look: { bT: 21, bA: 14, bC: 15 } }],
];
const HEADS = [{}, { cheek: 0.6, chin: -0.4, jaw: 0.3, chinW: 0.3 }, { jaw: 0.55, jawC: 0.75, chinW: 0.7 }, { jaw: -0.45, chin: 0.3, chinW: -0.7 }, { cheek: 0.5, chin: -0.75, eyeY: -0.35, headH: -0.15 }, { chin: 0.65, headH: 0.3, cheek: -0.35 }];
// 눈: 둥근 · 날카로운 · 처진 · 졸린 · 고양이 · 웃는 · 큰 쌍꺼풀 · 여우 · 꿈꾸는 · 강아지 · 가느다란
const EYES = [
  {}, { w: { eyeH: 1.14, l2: 0.4, irisK: 1.05 } }, { w: { eyeH: 0.88, tilt: 0.35, c2x: 0.4 }, base: { EYE_Angry: 0.35 } }, { w: { tilt: -0.6, l3: -0.2 }, base: { EYE_Sorrow: 0.3 } }, { w: { eyeH: 0.86, l1: -0.3, l2: -0.5, l3: -0.35 }, look: { crease: 0.4 } }, { w: { tilt: 0.65, c2x: 0.4, eyeH: 1.04, l3: 0.3 } }, { w: { low: -0.7 }, base: { EYE_Joy: 0.16 }, look: { bag: 0.5 } }, { w: { eyeH: 1.08, eyeW: 1.05 }, look: { crease: 0.45, creaseH: 0.5, lineT: 0.25 } },
  { w: { tilt: 0.55, eyeH: 0.86, eyeW: 1.08, c2x: 0.8, c1x: 0.4 }, look: { lineT: 0.12 } }, { w: { l2: -0.45, l3: -0.2, tilt: -0.15 }, look: { crease: 0.3, creaseH: 0.4 } }, { w: { tilt: -0.75, eyeH: 1.08, irisK: 1.06 }, base: { EYE_Sorrow: 0.2 } }, { w: { eyeH: 0.72, eyeW: 1.05, irisK: 0.95 }, look: { lineT: 0.1 } },
];
// 입: 담담한 · 미소 · 다문 · 도톰한 · 작은 · 앵두 · 시원한 · 뾰로통한
const MOUTHS = [{}, { w: { corner: 0.5 }, look: { mouthW: 0.008, smile: 0.35 } }, { w: { corner: -0.15 }, look: { mouthW: 0.004, smile: -0.45 } }, { look: { lipU: 0.35, lipL: 0.4, lipA: 0.3 } }, { look: { mouthW: -0.016 } }, { look: { mouthW: -0.01, lipU: 0.3, lipL: 0.25, lipA: 0.32, lipB: 0.7 } }, { look: { mouthW: 0.02, smile: 0.2 } }, { w: { mouthY: 0.2 }, look: { mouthW: -0.013, smile: -1.0, lipL: 0.35 } }];
const BROWS = [{}, { bT: -3, bA: 14 }, { bT: 11, bL: 0.06 }, { bT: -5, bC: 3 }, { bA: -34, bC: 6 }, { bA: 36, bC: 4 }, { bC: -17, bA: -8, bT: 3 }, { bL: -0.42, bT: 8 }, { bA: 12, cut: 1 }, { bT: -4, bL: 0.14, bC: 6 }];
// 막대 → 모양과 그림. [이름, 왼쪽 끝, 오른쪽 끝]. 이름 앞의 @ 는 그림, * 는 곱하는 값
export const BAR = {
  jaw: [['jaw', 1, 1]], jwY: [['jawY', 1, 1], ['jawC', 0, 0.3]], chin: [['chin', 1, 1]], cnW: [['chinW', 1, 1]], cnZ: [['chinZ', 1, 1]], cheek: [['cheek', 1, 1]], chZ: [['cheekZ', 1, 1]], ckW: [['boneW', 1, 1]], ckY: [['boneY', 1, 1]], ckZ: [['boneZ', 1, 1]], fhW: [['foreW', 1, 1]], fhZ: [['foreZ', 1, 1]],
  nose: [['nose', 1, 1], ['@noseA', 0.4, 0.15]], nsY: [['noseY', 1, 1]], nsW: [['noseW', 1, 1], ['@noseW', 0.4, 0.55]], nsT: [['@noseW', 0.3, 0.3]], nsU: [['noseU', 1, 1]], nbZ: [['bridge', 0.8, 1]], nbH: [['hump', 1, 1]],
  lipW: [['mouthW', 0.3, 0.3], ['@mouthW', 0.022, 0.028]], mtY: [['mouthY', 1, 1]], lpU: [['lipU', 0.6, 1], ['@lipU', 0.6, 0.9], ['@lipA', 0, 0.25]], lpL: [['lipL', 0.6, 1], ['@lipL', 0.55, 0.8], ['@lipA', 0, 0.2]], lpC: [['corner', 0.7, 0.8], ['@smile', 1.4, 0.75]], lpB: [['@lipB', 1, 1]], lpZ: [['mouthZ', 1, 1]],
  bwY: [['browY', 1, 1]], bwG: [['browG', 1, 1]], bwL: [['@bL', 0.4, 0.18]], bwT: [['@bT', 8, 15]], bwA: [['browA', 0.6, 0.6], ['@bA', 22, 22]], bwC: [['@bC', 18, 20]], bwD: [['@bD', 0.75, 0.35]], erS: [['erS', 1, 1.1]], erP: [['erP', 0, 1]], erO: [['erO', 0.8, 1]],
  eyeS: [['*eyeW', 0.14, 0.13], ['*eyeH', 0.2, 0.2]], eyW: [['*eyeW', 0.16, 0.16]], eyH: [['*eyeH', 0.38, 0.28]], eyeT: [['tilt', 0.95, 1]], eyeG: [['apart', 1, 1]], eyeY: [['eyeY', 1, 1]], eyI: [['c1x', 0.6, 1], ['c1y', 0, -0.4]], eyP: [['l1', -0.5, -0.5], ['l3', 0.6, 0.6]], eyL: [['low', 1, 1]], eyZ: [['eyeZ', 1, 1]],
  crH: [['@creaseH', 0.9, 1.3]], crA: [['@crease', 0.55, 0.45]], bgA: [['@bag', 0, 0.9]], irS: [['*irisK', 0.25, 0.2]], puS: [['@pupil', 0.55, 0.65]], irY: [['irisY', 1, 1]], lsL: [['@lash', 1, 0.95]], lsD: [['@lashLow', 0, 1.3]], laT: [['@lineT', 0.5, 0.65], ['@lineLow', 0.8, 1]],
  rSx: [['jaw', 0.35, 0.4], ['jawC', 0.2, 0.4], ['browZ', 0.4, 0.8], ['@bT', 2, 5]], rFt: [['cheek', 0.8, 0.8], ['cheekZ', 0.7, 0.7], ['jaw', 0.25, 0.35]], rHw: [['headW', 1, 1]], rHh: [['headH', 1, 1]], rHd: [['headD', 1, 1]], rFh: [['headH', 0.35, 0.35], ['foreZ', -0.3, -0.3], ['browY', -0.5, -0.5]], rTm: [['foreW', 0.8, 0.8]], rBo: [['browZ', 1, 1]],
  rJc: [['jawC', 1, 1]], rJl: [['jaw', 0.55, 0.55], ['cheek', 0.35, 0.35]], rCt: [['chinW', -0.8, -0.8]], rPg: [['chinZ', 1, 1], ['mouthZ', 0.35, 0.35]], rNd: [['nape', 0, 1]], rKi: [['cheekZ', 0.9, 1]], rLa: [['@fold', 0, 1]],
  rNc: [['hump', 0.8, 0.8]], rPl: [['mouthY', -0.7, -0.7]], rMd: [['@mouthD', 0.3, 0.45]], rEl: [['erL', 0.6, 1]], rEy: [['erY', 1, 1]], rAg: [['@age', 0, 1], ['chin', 0.5, 0.1], ['*eyeH', -0.06, -0.1], ['cheek', -0.3, -0.25]],
  yBr: [['yBr', 1, 1]], yEy: [['yEy', 1, 1]], yEs: [['yEs', 1, 1]], yNo: [['yNo', 1, 1]], yMo: [['yMo', 1, 1]], yJw: [['yJw', 1, 1]], yCk: [['yCk', 1, 1]], rFl: [['@flush', 0.4, 0.8], ['@blushA', 0.2, 0.25]], rFk: [['@freck', 0, 1]], rGl: [['@gloss', 0, 0.8]],
  rE1: [['l1', 1, 1]], rE2: [['l2', 1, 1]], rE3: [['l3', 1, 1]], rEa: [['c1y', 1, 1]], rEb: [['c2y', 1, 1]], rEc: [['c1x', 1, 1]], rEd: [['c2x', 1, 1]], rEh: [['@bag', 0, 0.5]], rEz: [['eyeZ', 1, 1]], rIw: [['@white', 1, 1]],
};
export const TOON_BARS = new Set(Object.keys(BAR));
const LIM = { jaw: [-1.15, 1.3], chin: [-1.1, 1.2], cheek: [-1.2, 1.3], tilt: [-1.2, 1.3], eyeW: [0.76, 1.32], eyeH: [0.55, 1.5], irisK: [0.7, 1.28], apart: [-1.1, 1.2], l1: [-1, 1.1], l2: [-1, 1.1], l3: [-1, 1.1], headW: [-1.2, 1.2], headH: [-1.2, 1.2] };
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; }, cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

// f: 생김새, c: 이미 정해진 색 { skin, hair, brow·sh·ln·bl·lp 고른 색, eye, eye2, ink, decals }, at: 막대가 가리키는 정도(-1 ~ 1)
export function toonOf(f, c, at = (id) => amount(f, id)) {
  const fem = f.sex === 1 ? 1 : 0, w = { eyeW: 1, eyeH: 1, irisK: 1 }, base = {}, L = { smile: fem ? 0.7 : 0.25, mouthW: fem ? 0.045 : 0.056, bT: 12, bA: 0, bC: 20, bL: 1, bD: 1, lipU: 1, lipL: 1, lipB: 0, lipA: fem ? 0.28 : 0, mouthD: 1, crease: 0.5, creaseH: 0, bag: 0, lineT: 1, lineLow: 1, noseA: 0.75, noseW: 1, lash: fem ? 1 : 0, lashLow: 0, pupil: 1, flush: 0, blushA: fem ? 0.4 : 0.2, freck: 0, gloss: 0, age: 0, fold: 0, white: 0, cut: 0 };
  const mul = { eyeW: 1, eyeH: 1, irisK: 1 }, put = (o, first) => { if (!o) return; for (const q in o.w) if (mul[q]) w[q] *= o.w[q]; else w[q] = (w[q] || 0) + o.w[q]; for (const q in o.base) base[q] = Math.min(1, (base[q] || 0) + o.base[q]); for (const q in o.look) L[q] = first ? o.look[q] : (L[q] || 0) + o.look[q]; };
  put(IMP[f.imp][fem ? 0 : 1], 1); put({ w: HEADS[f.head] }); put(EYES[f.eye]); put(MOUTHS[f.mouth]); put({ look: BROWS[f.brow] });
  for (const id in BAR) { const v = at(id); if (!v) continue; for (const [k, lo, hi] of BAR[id]) { const d = v * (v < 0 ? lo : hi); if (k[0] === '@') L[k.slice(1)] = (L[k.slice(1)] || 0) + d; else if (k[0] === '*') w[k.slice(1)] *= Math.max(0.3, 1 + d); else w[k] = (w[k] || 0) + d; } }
  // 눈썹과 눈의 기울기가 처지는 쪽이면 치켜뜬 바탕 표정을 덜어 낸다
  if (base.BRW_Angry && (w.browA || 0) + L.bA / 60 < 0) base.BRW_Angry *= 0.4; if (base.EYE_Angry && w.tilt < -0.2) base.EYE_Angry *= 0.2;
  TOUCH.forEach((_, i) => { for (const q of 'xyz') { const id = `t${i.toString(36)}${q}`, v = (f[id] | 0) / FINE; if (v) w[id] = v; } });
  for (const q in w) { const [a, b] = LIM[q] || [-1.35, 1.35]; w[q] = q[0] === 't' && q.length === 3 ? w[q] : cl(w[q], a, b); if (Math.abs(w[q] - (mul[q] || 0)) < 1e-4) delete w[q]; }
  // ---- 그림
  const hairL = lum(c.hair), dark = lum(c.skin), look = { ...L, skin: c.skin, fem, brow: c.brow || (hairL > 0.62 ? mixC(c.hair, '#7a6a70', 0.45) : mixC(c.hair, '#2a2228', hairL > 0.25 ? 0.3 : 0.55)), eyeL: c.eye, eyeR: c.eye2 || null };
  Object.assign(look, { mouthW: cl(L.mouthW, 0.018, 0.095), bT: cl(L.bT, 4, 46), bL: cl(L.bL, 0.35, 1.18), bA: cl(L.bA, -60, 62), bC: cl(L.bC, -8, 46), bD: cl(L.bD, 0.15, 1.4), crease: cl(L.crease, 0, 1), bag: cl(L.bag), lineT: cl(L.lineT, 0.45, 1.8), lineLow: cl(L.lineLow, 0.2, 2.2), lash: cl(L.lash, 0, 1.9), lashLow: cl(L.lashLow, 0, 1.4), lipU: cl(L.lipU, 0.3, 2), lipL: cl(L.lipL, 0.3, 2), smile: cl(L.smile, -1.6, 1.9), noseW: cl(L.noseW, 0.5, 1.9), noseA: cl(L.noseA, 0.25, 0.95), pupil: cl(L.pupil, 0.4, 1.7) });
  look.lash = f.lsL || fem ? look.lash : 0; look.line = c.ln || (hairL > 0.62 && fem ? mixC(c.hair, '#3a2430', 0.72) : '#1a1118'); look.wing = f.mkL;
  const sa = 1 + at('mkSa') * (at('mkSa') < 0 ? 0.8 : 0.9); look.shade = c.sh || null; look.shadeS = f.mkS || (c.sh || f.mkSa ? 2 : 0); look.shadeA = (look.shadeS > 1 ? 0.55 : fem && !look.shadeS ? 0.1 : 0) * sa;
  const ba = 1 + at('mkBa') * (at('mkBa') < 0 ? 0.8 : 0.9); look.blush = c.bl || null; look.blushS = f.mkB || (c.bl || f.mkBa ? 3 : 0); look.blushA = look.blushS === 1 ? 0 : cl((L.blushA + (look.blushS ? 0.12 : 0)) * ba, 0, 0.95);
  const la = 1 + at('mkPa') * (at('mkPa') < 0 ? 0.75 : 0.6), P = f.mkP || (c.lp || f.mkPa > 0 ? 2 : 0); look.lip = c.lp || null; look.lipS = P; look.lipA = P === 1 ? 0 : cl((P ? 0.78 : L.lipA) * la);
  look.irisM = f.irM || (f.kin && f.kin !== 3 ? 2 : 0); look.hl = f.hlM; if (f.mark === 4) look.freck += 0.7; else if (f.mark) look.mark = f.mark;
  if (f.beard === 3) look.stub = 1; else if (f.beard) look.beard = f.beard; if (f.beard) look.beardC = hairL > 0.55 ? mixC(c.hair, '#8a7a80', 0.2) : null;
  if (f.ink) { look.ink = f.ink; look.inkC = c.ink || null; } if (c.decals) look.decals = c.decals;
  return { fem, w, base, look };
}
