// 고른 생김새(shared/face.js)를 몸 만들기 설정(spec)에 입힌다. 색과 모양의 실제 값이 모두 여기 있다.
import { FACE_PARTS } from '@shared/face.js';

export const SKIN = ['#ffe4d0', '#fbd8bc', '#ffe9da', '#f3cba8', '#ffd9cc', '#f7ece8', '#dfa980', '#c58a62', '#a06a4a', '#7c4f38'];
export const EYE = ['#c9822e', '#3fa063', '#3f9fe6', '#b06cf0', '#7a4a2a', '#3c3a48', '#2f62c8', '#d0403f', '#35b7a6', '#e8709c', '#e6b422', '#8a97a8'];
// [바탕, 끝, 윤기]
export const HAIR = [
  ['#2b2734', '#4a4660'], ['#7a4a2e', '#b8783f'], ['#2b3350', '#56648f'], ['#33273f', '#6a4a8a'], ['#1b1a20', '#34323e'], ['#432c24', '#6e4a38'], ['#8a3a24', '#c8623a'], ['#c4562a', '#ef9044'],
  ['#b98a3e', '#e8c878'], ['#a9b2c2', '#dbe2ee', '#ffffff'], ['#e9e6ee', '#ffffff', '#ffffff'], ['#2c5cae', '#62a0ea'], ['#1f8a80', '#5ccfb8'], ['#7a3f9e', '#b478dc'], ['#e88aa8', '#ffc4d2', '#ffffff'], ['#3a2830', '#e08aa4'],
];
// 머리 모양: models/head.js 의 이름과 옆머리 길이
const STYLE = [['spiky'], ['pony'], ['long', -58], ['short'], ['bob', -52], ['braid'], ['bun'], ['topknot']];
const BANG = ['m', 'f', 'part', 'back'];
export const TALL = [0.915, 0.945, 0.972, 1, 1.026, 1.052, 1.08];
export const HEIGHT_CM = [[165, 170, 175, 180, 185, 189, 194], [158, 163, 168, 173, 177, 182, 187]];      // [남, 여]
const SHAPE = [
  { sh: 0.94, waist: 0.92, hip: 0.95, limb: 0.9 }, {}, { sh: 1.07, waist: 0.99, hip: 1.01, limb: 1.12 },
  { sh: 1.13, waist: 1.12, hip: 1.07, limb: 1.2 }, { sh: 1.04, waist: 1.14, hip: 1.12, limb: 1.1, belly: 0.75 },
];
// 얼굴형: 턱 너비, 볼 너비, 턱 길이
const HEAD = [{}, { jaw: 0.12, cheek: 0.06, chin: -0.06 }, { jaw: 0.21, chin: 0.01, brow: 0.5 }, { jaw: -0.15, chin: 0.07 }, { jaw: 0.05, cheek: 0.07, chin: -0.12 }, { jaw: 0.03, cheek: -0.035, chin: 0.12 }];
// 눈 모양: [남, 여]. 비운 값은 성별의 기본값
const EYES = [
  [{}, {}],
  [{ eyeH: 0.33, eyeW: 0.42, irisK: 0.5, eyeTilt: 0.04 }, { eyeH: 0.4, eyeW: 0.44, irisK: 0.48 }],
  [{ eyeH: 0.235, eyeTilt: 0.13, irisK: 0.56, wing: true, wingUp: 0.16, creaseY: 0.05 }, { eyeH: 0.29, eyeTilt: 0.12, irisK: 0.52, wingUp: 0.18 }],
  [{ eyeH: 0.29, eyeTilt: -0.055, irisK: 0.52 }, { eyeH: 0.35, eyeTilt: -0.07, irisK: 0.5, wingUp: -0.02 }],
  [{ eyeH: 0.215, eyeTilt: -0.01, irisK: 0.66, crease: 0.75, creaseY: 0.035, lidA: 0.36 }, { eyeH: 0.265, eyeTilt: 0, irisK: 0.62, crease: 0.7, creaseY: 0.035, lidA: 0.4 }],
  [{ eyeH: 0.3, eyeTilt: 0.17, eyeW: 0.4, irisK: 0.52, irisR: 0.68, wing: true, wingUp: 0.24 }, { eyeH: 0.36, eyeTilt: 0.17, eyeW: 0.41, irisK: 0.5, irisR: 0.68, wingUp: 0.26 }],
  [{ eyeH: 0.23, eyeTilt: 0.01, irisK: 0.6, cheekUp: 0.34 }, { eyeH: 0.29, eyeTilt: 0, irisK: 0.56, cheekUp: 0.34 }],
  [{ eyeH: 0.25, eyeW: 0.44, lashW: 0.066, crease: 0.7, irisK: 0.56 }, { eyeH: 0.33, eyeW: 0.45, lashW: 0.07, crease: 0.7, irisK: 0.51 }],
];
const BROW = [
  [{}, {}], [{ browW: 0.052, browAng: 0.045, browArch: 0.028, browGap: 0.085 }, { browW: 0.04, browAng: 0.035, browArch: 0.03, browGap: 0.095 }], [{ browW: 0.088, browL: 0.52 }, { browW: 0.066, browL: 0.47 }],
  [{ browW: 0.038 }, { browW: 0.026, browArch: 0.055 }], [{ browAng: -0.035, browArch: 0.05, browGap: 0.12 }, { browAng: -0.038, browArch: 0.05, browGap: 0.13 }], [{ browAng: 0.065, browArch: 0.05, browGap: 0.09 }, { browAng: 0.06, browArch: 0.055, browGap: 0.1 }],
];
const MOUTH = [
  [{}, {}], [{ smile: 0.036, mouthW: 0.32 }, { smile: 0.036, mouthW: 0.25 }], [{ smile: -0.008, mouthW: 0.29 }, { smile: -0.007, mouthW: 0.22 }],
  [{ lipK: 1.25, lipA: 0.62 }, { lipK: 1.35, lipA: 1.15 }], [{ mouthW: 0.21, smile: 0.008 }, { mouthW: 0.165, smile: 0.012 }],
];
const BEARD = [null, 'mus', 'full', 'stub'];

// spec(직업과 옷차림의 설정)에 생김새 f 를 덮어쓴다
export function applyFace(spec, f) {
  const g = f.sex, [hair, hair2, hairHi] = HAIR[f.hairC], [style, side] = STYLE[f.hair], fem = g === 1;
  spec.build = fem ? 'f' : 'm';
  spec.skin = SKIN[f.skin]; spec.eye = EYE[f.eyeC];
  spec.hair = hair; spec.hair2 = hair2; spec.hairHi = hairHi;
  spec.hairStyle = style; spec.bangs = BANG[f.bang]; spec.sideLock = side ?? (f.bang === 3 && f.hair > 4 ? 0 : undefined); spec.hairline = f.bang === 3 ? 0.52 : undefined;
  spec.skull = HEAD[f.head];
  const base = fem ? { sh: 1, waist: 0.87, hip: 0.97, limb: 0.86, bust: 1 } : { sh: 1, waist: 1, hip: 1, limb: 1, bust: 0 }, k = SHAPE[f.shape];
  spec.bodyK = { bust: base.bust, belly: k.belly || 0, ...Object.fromEntries(['sh', 'waist', 'hip', 'limb'].map((q) => [q, base[q] * (k[q] || 1)])) };
  spec.beard = f.beard === 2 ? hair : null;
  spec.face = { style: fem ? 'f' : 'm', ...EYES[f.eye][g], ...BROW[f.brow][g], ...MOUTH[f.mouth][g], ...(f.beard ? { beard: BEARD[f.beard] } : null), ...(f.mark ? { deco: f.mark } : null) };
  // 얼굴이 어두우면 혈색과 입술도 따라 짙어진다
  if (f.skin >= 6) { spec.face.blush = 0.1; spec.face.lip = f.skin >= 8 ? '#a4564c' : '#c0685a'; spec.face.mouthCol = '#6e2c2a'; }
  return spec;
}
export const scaleOf = (f) => (f ? TALL[f.tall] : 1);
// 색을 고르는 항목의 색
export const SWATCH = { skin: SKIN, eyeC: EYE, hairC: HAIR.map(([a, b]) => `linear-gradient(135deg, ${a} 38%, ${b})`) };
if (import.meta.env?.DEV) for (const p of FACE_PARTS) if (SWATCH[p.id] && SWATCH[p.id].length !== p.opts.length) console.error('생김새 색의 수가 다릅니다', p.id);
