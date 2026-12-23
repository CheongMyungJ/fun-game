// 고른 생김새(shared/face.js)를 몸 만들기 설정(spec)에 입힌다. 색과 모양의 실제 값이 모두 여기 있다.
import { FACE_PARTS, STEPS } from '@shared/face.js';
import { STYLE } from './facedraw.js';

export const SKIN = ['#ffe4d0', '#fbd8bc', '#ffe9da', '#f3cba8', '#ffd9cc', '#f7ece8', '#dfa980', '#c58a62', '#a06a4a', '#7c4f38'];
export const EYE = ['#c9822e', '#3fa063', '#3f9fe6', '#b06cf0', '#7a4a2a', '#3c3a48', '#2f62c8', '#d0403f', '#35b7a6', '#e8709c', '#e6b422', '#8a97a8'];
// [바탕, 끝, 윤기]
export const HAIR = [
  ['#2b2734', '#4a4660'], ['#7a4a2e', '#b8783f'], ['#2b3350', '#56648f'], ['#33273f', '#6a4a8a'], ['#1b1a20', '#34323e'], ['#432c24', '#6e4a38'], ['#8a3a24', '#c8623a'], ['#c4562a', '#ef9044'],
  ['#b98a3e', '#e8c878'], ['#a9b2c2', '#dbe2ee', '#ffffff'], ['#e9e6ee', '#ffffff', '#ffffff'], ['#2c5cae', '#62a0ea'], ['#1f8a80', '#5ccfb8'], ['#7a3f9e', '#b478dc'], ['#e88aa8', '#ffc4d2', '#ffffff'], ['#3a2830', '#e08aa4'],
];
// 물들이는 색(머리끝·색 가닥). 0 은 물들이지 않음
export const DYE = [null, '#f4f5fb', '#ff9ab8', '#e0443a', '#f08a3a', '#f2c84a', '#9ad65a', '#6fe0c0', '#4db4ff', '#a878f0', '#26242e'];
// 머리 모양과 앞머리: models/hair.js 의 이름과 설정
const BACK = [{ back: 'spiky' }, { back: 'pony' }, { back: 'long' }, { back: 'short' }, { back: 'bob' }, { back: 'braid' }, { back: 'bun' }, { back: 'topknot' }, { back: 'twin' }, { back: 'long', knot: 1 }, { back: 'wolf' }, { back: 'long', wave: 0.012 }];
const BANG = ['down', 'see', 'curtain', 'up', 'comma', 'blunt'];
const KIN = [null, 'tiger', 'fox', 'dokkaebi', 'dragon'], IMP = ['B', 'A', 'C'];
export const TALL = [0.915, 0.945, 0.972, 1, 1.026, 1.052, 1.08];
export const HEIGHT_CM = [[165, 170, 175, 180, 185, 189, 194], [158, 163, 168, 173, 177, 182, 187]];      // [남, 여]
// 체형: 체격(body.js 의 FRAME)과 그 위에 곱하는 굵기(k)·뼈대(d)
const SHAPE = [
  { frame: 'slim', k: { sh: 0.98, waist: 0.87, hip: 0.92, limb: 0.83 }, d: { shoulderW: 0.94, hipW: 0.94 } }, { frame: 'slim' }, { frame: 'hero' },
  { frame: 'hero', k: { sh: 1.03, waist: 1.14, hip: 1.08, limb: 1.13, belly: 0.15 }, d: { shoulderW: 1.05, hipW: 1.06 } },
  { frame: 'slim', k: { sh: 1.04, waist: 1.38, hip: 1.26, limb: 1.24, belly: 0.85 }, d: { shoulderW: 1.08, hipW: 1.09 } },
];
// 얼굴형: 턱 너비, 볼 너비, 턱 길이
const HEAD = [{}, { jaw: 0.12, cheek: 0.06, chin: -0.07 }, { jaw: 0.2, chin: 0.01 }, { jaw: -0.14, chin: 0.07 }, { jaw: 0.05, cheek: 0.07, chin: -0.12 }, { jaw: 0.03, cheek: -0.035, chin: 0.12 }];
// 눈·눈썹·입: 인상(facedraw.js 의 STYLE)의 치수에 곱하거나(이름 그대로) 더하는(+이름) 값, 또는 갈아 끼우는(=이름) 값
const EYES = [
  {}, { eyeH: 1.22, eyeW: 1.01, irx: 1.14, iry: 1.16, '=lid': 'round', '+tilt': -0.02 }, { eyeH: 0.86, eyeW: 1.05, '+tilt': 0.05, '=lid': 'sharp', '+wing': [0.04, 0.05], irx: 0.92, iry: 0.92 },
  { eyeH: 1.04, '+tilt': -0.13, '=lid': 'round', '+wing': [0, -0.03] }, { eyeH: 0.78, '+tilt': -0.04, T: 1.12, crease: 1.4, '+iy': 0.026, iry: 1.02 }, { eyeH: 1.12, eyeW: 0.97, '+tilt': 0.1, '=lid': 'sharp', '+wing': [0.05, 0.07], irx: 1.06, iry: 1.08 },
  { eyeH: 0.94, '=lid': 'smile', '+tilt': -0.02, '=bag': 0.34 }, { eyeH: 1.08, eyeW: 1.05, T: 1.24, crease: 1.35, irx: 1.05, iry: 1.05 },
];
const BROW = [{}, { browW: 0.86, '+browAng': 0.03, '+browArch': 0.01 }, { browW: 1.42, browL: 1.04 }, { browW: 0.62, '+browArch': 0.012 }, { '+browAng': -0.045, '+browArch': 0.022, '+browGap': 0.03 }, { '+browAng': 0.05, '+browArch': 0.024, '+browGap': 0.012 }];
const MOUTH = [{}, { '+smile': 0.024, mouthW: 1.16 }, { '+smile': -0.02, mouthW: 1.06 }, { '=lipK': 1.35, '+lipA': 0.4 }, { mouthW: 0.74, '+smile': 0.004 }];
const BEARD = [null, 'mus', 'full', 'stub'];
function tune(out, base, m) {
  for (const q in m) {
    const n = q.slice(1), at = (key) => out[key] ?? base[key] ?? 0;
    if (q[0] === '=') out[n] = m[q]; else if (q[0] !== '+') out[q] = at(q) * m[q]; else out[n] = Array.isArray(m[q]) ? m[q].map((v, i) => (at(n)[i] || 0) + v) : at(n) + m[q];
  }
}
const mul = (...list) => { const out = {}; for (const o of list) for (const q in o) out[q] = q === 'belly' || q === 'bust' ? (out[q] || 0) + o[q] : (out[q] ?? 1) * o[q]; return out; };
// 막대 값(-1 ~ 1)을 곱하는 값으로: 작게 끝 a, 크게 끝 b
const side = (t, a, b) => 1 + (t < 0 ? -t * (a - 1) : t * (b - 1));

// spec(직업과 옷차림의 설정)에 생김새 f 를 덮어쓴다
export function applyFace(spec, f) {
  const fem = f.sex === 1, [hair, hair2, hairHi] = HAIR[f.hairC], S = SHAPE[f.shape], imp = IMP[f.imp], v = (id) => f[id] / STEPS;
  const base = STYLE[imp][fem ? 'f' : 'm'], face = {}, skin = SKIN[f.skin], ownFace = spec.face;
  spec.build = fem ? 'f' : 'm'; spec.frame = S.frame; spec.imp = imp; spec.kin = KIN[f.kin];
  spec.skin = skin; spec.eye = EYE[f.eyeC]; spec.hair = hair; spec.hair2 = hair2; spec.hairHi = hairHi;
  // 머리: 앞머리를 넘기고 뒤를 묶으면 옆머리도 함께 넘긴다
  spec.hairdo = { ...BACK[f.hair], bang: BANG[f.bang], tip: DYE[f.tip] || undefined, streak: DYE[f.streak] || undefined };
  if (f.bang === 3 && [1, 5, 6, 7].includes(f.hair)) spec.hairdo.lock = 0;
  // 얼굴: 얼굴형과 인상 위에 막대로 민 만큼 더한다
  spec.skull = mulAdd(HEAD[f.head], { jaw: v('jaw') * (v('jaw') < 0 ? 0.26 : 0.36), chin: v('chin') * (v('chin') < 0 ? 0.17 : 0.21), cheek: v('cheek') * (v('cheek') < 0 ? 0.09 : 0.17), nose: v('nose') * 0.7 });
  tune(face, base, EYES[f.eye]); tune(face, base, BROW[f.brow]); tune(face, base, MOUTH[f.mouth]);
  const eyeS = v('eyeS');
  tune(face, base, { eyeH: side(eyeS, 0.66, 1.5), eyeW: side(eyeS, 0.84, 1.16), irx: side(eyeS, 0.82, 1.32), iry: side(eyeS, 0.8, 1.34), '+tilt': v('eyeT') * 0.19, '+eyeX': v('eyeG') * 0.045, '+eyeY': v('eyeY') * 0.065, mouthW: side(v('lipW'), 0.6, 1.5), nose: side(v('nose'), 0.6, 1.5) });
  face.eyeH = Math.min(face.eyeH, 0.48); face.irx = Math.min(face.irx, 0.2); face.iry = Math.min(face.iry, 0.235);
  if (f.kin && f.kin !== 3) face.slit = 1;
  if (f.eye2) face.eye2 = EYE[f.eye2 - 1];
  if (f.ink) face.ink = f.ink;
  if (f.mark) face.deco = f.mark;
  if (f.beard) face.beard = BEARD[f.beard];
  spec.beard = f.beard === 2 ? hair : null;
  // 얼굴이 어두우면 혈색과 입술도 따라 짙어진다
  if (f.skin >= 6) { face.blush = 0.1; face.lip = f.skin >= 8 ? '#a4564c' : '#c0685a'; face.mouthCol = '#6e2c2a'; }
  spec.face = { ...ownFace, ...face };
  // 몸: 체형 위에 어깨·허리·근육·살집·팔다리 막대
  const mus = v('mus'), fat = v('fat'), big = Math.max(0, fat);
  spec.bodyK = mul(S.k, { waist: side(v('wai'), 0.76, 1.32), hip: side(v('wai'), 1, 1.06), limb: side(v('lim'), 0.74, 1.34) }, { limb: side(mus, 0.84, 1.3), sh: side(mus, 0.98, 1.04), bust: fem ? 0 : mus }, { waist: side(fat, 0.82, 1.45), hip: side(fat, 0.86, 1.34), limb: side(fat, 0.78, 1.32), belly: big });
  spec.dimK = mul(S.d, { shoulderW: side(v('sho'), 0.85, 1.17) }, { shoulderW: side(mus, 0.96, 1.08) }, { shoulderW: side(fat, 0.94, 1.1), hipW: side(fat, 0.9, 1.12) });
  return spec;
}
const mulAdd = (a, b) => { const out = { ...a }; for (const q in b) out[q] = (out[q] || 0) + b[q]; return out; };
export const scaleOf = (f) => (f ? TALL[f.tall] : 1);
// 색을 고르는 항목의 색
export const SWATCH = { skin: SKIN, eyeC: EYE, eye2: [null, ...EYE], tip: DYE, streak: DYE, hairC: HAIR.map(([a, b]) => `linear-gradient(135deg, ${a} 38%, ${b})`) };
if (import.meta.env?.DEV) for (const p of FACE_PARTS) if (SWATCH[p.id] && SWATCH[p.id].length !== p.opts.length) console.error('생김새 색의 수가 다릅니다', p.id);
