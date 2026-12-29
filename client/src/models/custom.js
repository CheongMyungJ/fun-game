// 고른 생김새(shared/face.js)를 몸 만들기 설정(spec)에 입힌다. 색과 모양의 실제 값이 모두 여기 있다.
import { FACE_PARTS, FINE, POS, DECAL_MAX, amount } from '@shared/face.js';
import { STYLE } from './facedraw.js';
import { toonOf } from './tooncustom.js';
import { CUTS } from './haircut.js';

export const SKIN = ['#ffe2d0', '#fddac2', '#fff0e6', '#f3cba8', '#ffd9cc', '#f7ece8', '#dfa980', '#c58a62', '#a06a4a', '#7c4f38'];
export const EYE = ['#c9822e', '#3fa063', '#3f9fe6', '#b06cf0', '#8a4a34', '#3c3a48', '#2f62c8', '#d0403f', '#35b7a6', '#e8709c', '#e6b422', '#8a97a8'];
// [바탕, 끝, 윤기]
export const HAIR = [
  ['#2b2636', '#4a4560'], ['#7a4a2e', '#b8783f'], ['#2b3350', '#56648f'], ['#30263c', '#5a4478'], ['#1b1a20', '#34323e'], ['#432c24', '#6e4a38'], ['#8a3a24', '#c8623a'], ['#c4562a', '#ef9044'],
  ['#b98a3e', '#e8c878'], ['#a9b2c2', '#dbe2ee', '#ffffff'], ['#e9e6ee', '#ffffff', '#ffffff'], ['#2c5cae', '#62a0ea'], ['#1f8a80', '#5ccfb8'], ['#7a3f9e', '#b478dc'], ['#e88aa8', '#ffc4d2', '#ffffff'], ['#3a2830', '#e08aa4'],
];
// 물들이는 색(머리끝·색 가닥). 0 은 물들이지 않음
export const DYE = [null, '#f4f5fb', '#ff9ab8', '#e0443a', '#f08a3a', '#f2c84a', '#9ad65a', '#6fe0c0', '#4db4ff', '#a878f0', '#26242e'];
// 머리 모양과 앞머리: models/hair.js 의 이름과 설정
const BACK = [{ back: 'spiky' }, { back: 'pony' }, { back: 'long' }, { back: 'short' }, { back: 'bob' }, { back: 'braid' }, { back: 'bun' }, { back: 'topknot' }, { back: 'twin' }, { back: 'long', knot: 1 }, { back: 'wolf' }, { back: 'long', wave: 0.012 }, { back: 'pony', low: 1 }, { back: 'pony', aside: 1 }, { back: 'twin', plait: 1 }, { back: 'buns' }, { back: 'long', lock: 2.5 }, { back: 'mop' }, { back: 'crown' },
  // cut: 만화풍 머리에서 쓰는 가위질(models/haircut.js). back 은 멀리서 쓰는 성긴 모습과 흔들리는 본이 따르는 바탕이다
{ back: 'short', cut: 'two' }, { back: 'short', cut: 'buzz' }, { back: 'short', cut: 'crew' }, { back: 'spiky', cut: 'burr' }, { back: 'short', cut: 'crest' }, { back: 'short', cut: 'guile' }, { back: 'mop', cut: 'curl' },
  { back: 'short', cut: 'dandy' }, { back: 'mop', cut: 'bowl' }, { back: 'mop', cut: 'perm' }, { back: 'wolf', cut: 'leaf' }, { back: 'spiky', cut: 'gust' }, { back: 'short', cut: 'half' }, { back: 'long', cut: 'mullet' },
  { back: 'short', cut: 'tail' }, { back: 'short', cut: 'halfknot' }, { back: 'short', cut: 'slickback' }, { back: 'mop', cut: 'medium' }, { back: 'short', cut: 'pixie' }, { back: 'bob', cut: 'blunt' },
  { back: 'bob', cut: 'aline' }, { back: 'bob', cut: 'wavebob' }, { back: 'bob', cut: 'inward' }, { back: 'bob', cut: 'outward' }, { back: 'long', cut: 'hush' }, { back: 'long', cut: 'hime' }, { back: 'long', cut: 'barrel' },
  { back: 'long', cut: 'crimp' }, { back: 'long', cut: 'drape' }, { back: 'long', cut: 'tucked' }, { back: 'bun', cut: 'topbun' }, { back: 'bun', cut: 'loosebun' }, { back: 'long', cut: 'halfpony' },
  { back: 'long', cut: 'ribbon' }, { back: 'long', cut: 'plaitband' }, { back: 'pony', cut: 'sideplait', aside: 1 }, { back: 'pony', cut: 'highplait' }, { back: 'pony', cut: 'bubble' }, { back: 'twin', cut: 'lowtwin', low: 1 },
  { back: 'twin', cut: 'puff', tl: 0.62 }, { back: 'buns', cut: 'lowbuns' }, { back: 'crown', cut: 'gache' }, { back: 'long', cut: 'locs' }];
// 넘긴 앞머리와 함께 옆머리도 넘기는 묶은 머리, 넘겨도 옆머리가 남는 긴 머리와 단발
const TIED = [1, 5, 6, 7, 12, 18, ...BACK.flatMap((b, i) => (['tail', 'topbun', 'loosebun', 'sideplait', 'highplait', 'bubble', 'lowtwin', 'lowbuns', 'gache'].includes(b.cut) ? [i] : []))], LOOSE = BACK.flatMap((b, i) => (b.cut && (b.back === 'long' || b.back === 'bob') ? [i] : []));
// 앞머리를 스스로 정한 머리 모양(고른 앞머리가 보이지 않는다)
export const OWNS = BACK.flatMap((b, i) => (CUTS[b.cut]?.own ? [i] : []));
const BANG = ['down', 'see', 'curtain', 'up', 'comma', 'blunt', 'veil', 'crop', 'trio', 'slick', 'side', 'baby', 'arch', 'curly', 'ripple', 'lift', 'spike', 'wisp', 'slant', 'cover'];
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
  { eyeH: 0.92, eyeW: 1.08, '=lid': 'fox', '+wing': [0.05, 0.03], irx: 0.96, iry: 0.98 }, { eyeH: 1.06, '=lid': 'half', '+tilt': -0.03, crease: 1.3, irx: 1.04, iry: 1.02 }, { eyeH: 1.12, '=lid': 'droop', '+tilt': -0.05, '+wing': [0.0, -0.05], irx: 1.12, iry: 1.12 }, { eyeH: 0.64, eyeW: 1.06, '=lid': 'almond', '+tilt': 0.02, irx: 0.86, iry: 0.86, '+iy': 0.012 },
];
const BROW = [{}, { browW: 0.86, '+browAng': 0.03, '+browArch': 0.01 }, { browW: 1.42, browL: 1.04 }, { browW: 0.62, '+browArch': 0.012 }, { '+browAng': -0.045, '+browArch': 0.022, '+browGap': 0.03 }, { '+browAng': 0.05, '+browArch': 0.024, '+browGap': 0.012 }, { '=browArch': 0.002, '=browAng': 0.0, browW: 1.12 }, { browL: 0.62, browW: 1.3, '+browArch': 0.02, '+browGap': 0.02 }, { '+browAng': 0.022, browW: 1.1, '=browCut': 1 }, { browL: 1.12, browW: 0.78, '+browAng': 0.035, '+browArch': -0.012 }];
const MOUTH = [{}, { '+smile': 0.024, mouthW: 1.16 }, { '+smile': -0.02, mouthW: 1.06 }, { '=lipK': 1.35, '+lipA': 0.4 }, { mouthW: 0.74, '+smile': 0.004 }, { '+smile': 0.012, mouthW: 0.92, '=lipB': 0.9, '=lipK': 1.15, '+lipA': 0.3 }, { mouthW: 1.22, '=lipK': 0.8 }, { '+smile': -0.008, mouthW: 0.84, '=lipK': 1.2, '=lipU': 0.8, '=lipL': 1.3, '+lipA': 0.3 }];
const BEARD = [null, 'mus', 'full', 'stub', 'full', 'mus', 'stub', 'full', 'stub', 'full', 'full', 'full', 'stub', 'mus', 'mus', 'mus'],
  tufted = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), t = r * 0.3 + g * 0.59 + b * 0.11 > 140 ? 0.12 : 0.78; return '#' + [[r, 26], [g, 18], [b, 20]].map(([v, d]) => Math.round(v + (d - v) * t).toString(16).padStart(2, '0')).join(''); },      // 가닥은 빛을 받아 떠 보이므로 얼굴에 그린 수염보다 짙게
  // 턱에서 늘어지는 가닥이 있는 수염(models/hats.js 의 realBeard)
  TUFT = { 2: 'full', 6: 'goat', 7: 'ring', 10: 'bushy', 11: 'long', 14: 'sage' };
function tune(out, base, m) {
  for (const q in m) {
    const n = q.slice(1), at = (key) => out[key] ?? base[key] ?? 0;
    if (q[0] === '=') out[n] = m[q]; else if (q[0] !== '+') out[q] = at(q) * m[q]; else out[n] = Array.isArray(m[q]) ? m[q].map((v, i) => (at(n)[i] || 0) + v) : at(n) + m[q];
  }
}
const mul = (...list) => { const out = {}; for (const o of list) for (const q in o) out[q] = q === 'belly' || q === 'bust' ? (out[q] || 0) + o[q] : (out[q] ?? 1) * o[q]; return out; };
// 막대 값(-1 ~ 1)을 곱하는 값으로: 작게 끝 a, 크게 끝 b
const side = (t, a, b) => 1 + (t < 0 ? -t * (a - 1) : t * (b - 1));

// 마음대로 고른 색: 세 글자(색상·진하기·밝기, 저마다 서른여섯 단계) ↔ 색
export function hexOf(c) {
  if (!c) return null;
  const [h, s, v] = [...c].map((x) => parseInt(x, 36) / 35), H = (h * 35) / 6, i = Math.floor(H) % 6, f = H - Math.floor(H), p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  return '#' + [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}
export function codeOf(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  const h = d ? (v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4) * 6 : 0, k = (x) => Math.min(35, Math.round(x)).toString(36), out = (Math.round(h) % 36).toString(36) + k(v ? (d / v) * 35 : 0) + k(v * 35);
  return out === '000' ? '001' : out;
}
const mixHex = (a, b, t) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16); return '#' + [16, 8, 0].map((q) => Math.round(((A >> q) & 255) * (1 - t) + ((B >> q) & 255) * t).toString(16).padStart(2, '0')).join(''); };
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
// 고른 머리색 하나에서 [바탕, 끝, 윤기]를 만든다
const hairOf = (hex) => { const l = lum(hex); return [hex, mixHex(hex, '#ffffff', 0.2 + 0.14 * (1 - l)), l > 0.6 ? '#ffffff' : undefined]; };

// 굽은 정도를 재는 가장 큰 값. 막대를 끝까지 밀어도 얼굴이 무너지지 않게
const cap = (o, k, lo, hi) => { if (o[k] !== undefined) o[k] = Math.max(lo, Math.min(hi, o[k])); };
export const DECAL_REACH = 1.05;      // 찍는 무늬의 자리가 닿는 끝(R)

// spec(직업과 옷차림의 설정)에 생김새 f 를 덮어쓴다
export function applyFace(spec, f) {
  const fem = f.sex === 1, own = hexOf(f.cHr), [hair, hair2, hairHi] = own ? hairOf(own) : HAIR[f.hairC], S = SHAPE[f.shape], imp = IMP[f.imp], v = (id) => amount(f, id);
  const base = STYLE[imp][fem ? 'f' : 'm'], face = {}, skin = hexOf(f.cSk) || SKIN[f.skin], ownFace = spec.face, dark = f.cSk ? lum(skin) : 0;
  spec.build = fem ? 'f' : 'm'; spec.frame = S.frame; spec.imp = imp; spec.kin = KIN[f.kin];
  spec.skin = skin; spec.eye = hexOf(f.cE1) || EYE[f.eyeC]; spec.hair = hair; spec.hair2 = hair2; spec.hairHi = hairHi;
  if (f.cBw) spec.brow = hexOf(f.cBw);
  // 머리: 앞머리를 넘기고 뒤를 묶으면 옆머리도 함께 넘긴다
  spec.hairdo = { ...BACK[f.hair], bang: BANG[f.bang], tip: hexOf(f.cTp) || DYE[f.tip] || undefined, streak: hexOf(f.cSt) || DYE[f.streak] || undefined };
  if (f.bang === 3 && TIED.includes(f.hair)) spec.hairdo.lock = 0;
  if ((f.bang === 9 || f.bang === 17) && ![2, 4, 9, 11, 13, 16, ...LOOSE].includes(f.hair)) spec.hairdo.lock = 0;
  for (const q of ['hrL', 'hrS', 'hrB', 'hrV', 'hrW', 'hrH', 'hrG']) if (f[q]) spec.hairdo[q] = v(q);
  // 얼굴: 얼굴형과 인상 위에 막대로 민 만큼 더한다
  const eyeS = v('eyeS'), up = (id, a, b) => side(v(id), a, b);
  tune(face, base, EYES[f.eye]); tune(face, base, BROW[f.brow]); tune(face, base, MOUTH[f.mouth]);
  tune(face, base, { eyeH: side(eyeS, 0.66, 1.5) * up('eyH', 0.55, 1.45), eyeW: side(eyeS, 0.84, 1.16) * up('eyW', 0.82, 1.17), irx: side(eyeS, 0.82, 1.32) * up('irS', 0.62, 1.4), iry: side(eyeS, 0.8, 1.34) * up('irS', 0.62, 1.4), '+tilt': v('eyeT') * 0.19, '+eyeX': v('eyeG') * 0.045 + Math.max(0, v('eyW')) * 0.02, '+eyeY': v('eyeY') * 0.065,
    mouthW: up('lipW', 0.6, 1.5), '+smile': v('lpC') * 0.034, '+mouthY': v('mtY') * 0.055, nose: up('nose', 0.6, 1.5), T: up('laT', 0.5, 1.7), '+iy': v('irY') * 0.035,
    browW: up('bwT', 0.45, 1.8), browL: up('bwL', 0.68, 1.24), '+browGap': v('bwY') * 0.055, '+browAng': v('bwA') * 0.07, '+browArch': v('bwC') * 0.045 });
  Object.assign(face, { browX: v('bwG') * 0.045, browD: up('bwD', 0.35, 1.5), inn: v('eyI'), peak: v('eyP'), low: v('eyL'), pupil: up('puS', 0.45, 1.6), noseY: -0.485 - 0.05 * v('nsY') + 0.012 * v('nsU'), noseW: up('nsW', 0.55, 1.5) * up('nsT', 0.8, 1.25), noseU: v('nsU'), lipU: up('lpU', 0.35, 1.8), lipL: up('lpL', 0.4, 1.7) });
  if (f.lpB) face.lipB = (face.lipB || 0) + v('lpB');
  const at = (k) => face[k] ?? base[k] ?? 0;
  if (f.crA) face.crease = Math.max(0, at('crease') * (1 + Math.min(0, v('crA'))) + Math.max(0, v('crA')) * 0.5);
  if (f.crH) face.creaseY = at('creaseY') * up('crH', 0.35, 2);
  if (f.bgA) face.bag = Math.max(0, at('bag') + v('bgA') * (v('bgA') < 0 ? at('bag') : 0.36));
  if (f.nbZ || f.nbW) face.bridge = Math.max(0, at('bridge') + v('nbZ') * 0.5 - v('nbW') * 0.2);
  // 남자도 속눈썹을 기를 수 있다
  if (f.lsL) { face.lashK = up('lsL', 0.15, 1.9); if (v('lsL') > 0.1) face.lashes = 1; }
  if (f.lsD) face.lashLow = Math.max(0, (at('lashes') ? 1 : 0) + v('lsD') * (at('lashes') ? 1 : 1.4));
  if (f.eyH > 0 || eyeS > 0) face.irx = at('irx') * (1 + 0.06 * Math.max(0, v('eyH')));
  cap(face, 'eyeH', 0.05, 0.5); cap(face, 'irx', 0.04, 0.215); cap(face, 'iry', 0.045, 0.25); cap(face, 'eyeX', 0.27, 0.46); cap(face, 'eyeY', -0.4, -0.05); cap(face, 'mouthW', 0.07, 0.46); cap(face, 'browGap', -0.02, 0.26); cap(face, 'crease', 0, 1);
  if (f.kin && f.kin !== 3) face.slit = 1;
  if (f.cE2 || f.eye2) face.eye2 = hexOf(f.cE2) || EYE[f.eye2 - 1];
  if (f.ink) { face.ink = f.ink; if (f.cIk) face.inkC = hexOf(f.cIk); }
  if (f.mark) face.deco = f.mark;
  if (f.beard) face.beard = BEARD[f.beard];
  const tuft = TUFT[f.beard]; spec.beard = !tuft ? null : tuft === 'long' || tuft === 'sage' ? 'long' : hair; if (tuft) { spec.beardColor = spec.beard === 'long' ? tufted(hair) : (spec.beard = tufted(hair)); spec.beardCut = tuft; spec.beardK = 1 + v('bdL') * (v('bdL') < 0 ? 0.55 : 0.8); }
  // 얼굴이 어두우면 혈색과 입술도 따라 짙어진다
  if (f.cSk ? dark < 0.66 : f.skin >= 6) { face.blush = 0.1; face.lip = (f.cSk ? dark < 0.45 : f.skin >= 8) ? '#a4564c' : '#c0685a'; face.mouthCol = '#6e2c2a'; }
  // 화장과 눈동자
  if (f.irM) face.irM = f.irM;
  if (f.hlM) face.hl = f.hlM;
  if (f.mkS || f.mkSa || f.cSh) { face.mkS = f.mkS; face.shC = hexOf(f.cSh) || undefined; face.shA = 0.42 * up('mkSa', 0.25, 1.9); face.shK = up('mkSa', 0.2, 2); }
  if (f.mkL) face.liner = f.mkL;
  if (f.cLn) face.lnC = hexOf(f.cLn);
  if (f.mkB || f.mkBa || f.cBl) { face.mkB = f.mkB; face.blC = hexOf(f.cBl) || undefined; face.blK = up('mkBa', 0.2, 2); }
  if (f.mkP || f.mkPa || f.cLp) { face.mkP = f.mkP || (f.cLp || f.mkPa > 0 ? 2 : 0); face.lipC = hexOf(f.cLp) || undefined; face.lipKA = Math.min(1, 0.72 * up('mkPa', 0.3, 1.4)); if (!f.mkP && f.mkPa < 0) face.lipA = at('lipA') * up('mkPa', 0.2, 1); }
  // 찍은 무늬
  const deck = [];
  for (let i = 0; i < DECAL_MAX; i++) if (f[`d${i}k`]) deck.push([f[`d${i}k`], (f[`d${i}x`] / POS) * DECAL_REACH, (f[`d${i}y`] / POS) * DECAL_REACH, 0.13 * Math.pow(3, f[`d${i}s`] / FINE), (f[`d${i}r`] / 36) * Math.PI * 2, side(f[`d${i}a`] / FINE, 0.2, 1.18) * 0.85, f[`d${i}m`], hexOf(f[`d${i}c`])]);
  if (deck.length) face.decals = deck;
  for (const q in face) if (face[q] === undefined) delete face[q];
  spec.face = { ...ownFace, ...face };
  // 두상: 그림의 눈·코·입 자리를 따라간다
  const fine = {}; for (const q of ['jwY', 'cnW', 'cnZ', 'chZ', 'ckW', 'ckY', 'ckZ', 'fhW', 'fhZ', 'nsY', 'nsW', 'nsT', 'nsU', 'nbZ', 'nbW', 'nbH', 'lpU', 'lpL', 'lpZ', 'eyZ', 'erS', 'erP', 'erO']) if (f[q]) fine[q] = v(q);
  spec.skull = { ...mulAdd(HEAD[f.head], { jaw: v('jaw') * (v('jaw') < 0 ? 0.26 : 0.36), chin: v('chin') * (v('chin') < 0 ? 0.17 : 0.21), cheek: v('cheek') * (v('cheek') < 0 ? 0.1 : 0.17), nose: v('nose') * 0.7 }), ...fine, eyeX: at('eyeX'), eyeY: at('eyeY'), lipD: v('mtY') * 0.055 };
  if (f.real) spec.real = toonOf(f, { skin, hair, brow: hexOf(f.cBw), eye: spec.eye, ownE: !!f.cE1, eye2: face.eye2, ownE2: !!f.cE2, sh: hexOf(f.cSh), ln: hexOf(f.cLn), bl: hexOf(f.cBl), lp: hexOf(f.cLp), ink: face.inkC, decals: face.decals });
  // 몸: 체형 위에 어깨·허리·근육·살집·팔다리 막대
  const mus = v('mus'), fat = v('fat'), big = Math.max(0, fat);
  spec.bodyK = mul(S.k, { waist: up('wai', 0.76, 1.32), hip: up('wai', 1, 1.06) * up('hpW', 0.84, 1.24), limb: up('lim', 0.74, 1.34) }, { limb: side(mus, 0.84, 1.3), sh: side(mus, 0.98, 1.04), bust: fem ? 0 : mus }, { waist: side(fat, 0.82, 1.45), hip: side(fat, 0.86, 1.34), limb: side(fat, 0.78, 1.32), belly: big });
  spec.dimK = mul(S.d, { shoulderW: up('sho', 0.85, 1.17), hipW: up('hpW', 0.92, 1.12) }, { shoulderW: side(mus, 0.96, 1.08) }, { shoulderW: side(fat, 0.94, 1.1), hipW: side(fat, 0.9, 1.12) },
    { headR: up('hdS', 0.92, 1.09), headY: up('hdS', 0.95, 1.05), neckY: up('nkL', 0.9, 1.1), thigh: up('lgL', 0.93, 1.07), shin: up('lgL', 0.93, 1.07), upperArm: up('amL', 0.94, 1.06), foreArm: up('amL', 0.94, 1.06) });
  // 부위 하나만의 굵기(body.js 의 part)
  const part = { arm: up('amT', 0.72, 1.36), thigh: up('thT', 0.78, 1.28), calf: up('cfT', 0.74, 1.34), hand: up('hnS', 0.86, 1.18), foot: up('ftS', 0.86, 1.18), neck: up('nkT', 0.78, 1.26), slope: v('shY'), chest: v('cst') };
  if (f.amT || f.thT || f.cfT || f.hnS || f.ftS || f.nkT || f.shY || f.cst) spec.part = part;
  return spec;
}
const mulAdd = (a, b) => { const out = { ...a }; for (const q in b) out[q] = (out[q] || 0) + b[q]; return out; };
// 두 생김새의 차이가 어디까지 미치는가: 0 같음, 1 머리통과 얼굴 그림만, 2 턱과 볼처럼 머리카락·귀까지 따라 바뀌는 것, 3 몸까지 새로
const EDGE = new Set(['xjaw', 'jwY', 'xcheek', 'chZ', 'ckW', 'fhW', 'fhZ', 'erS', 'erP', 'erO', 'rHw', 'rHh', 'rHd', 'rFh', 'rTm', 'rBo', 'rJl', 'rJc', 'rFt', 'rSx', 'rAg', 'rEl', 'rEy', 't0y', 't0z', 't8x', 't8y', 't8z', 'tfx', 'tfz', 'cSk']), FACE_ONLY = new Set(['brow', 'mouth', 'mark', 'ink', 'cIk', 'cBw']);
const depthOf = (p) => (EDGE.has(p.id) ? 2 : p.group === 'touch' || p.group === 'make' || p.group === 'deco' || p.group === 'eye' || FACE_ONLY.has(p.id) || (p.group === 'face' && p.fine && p.id !== 'hdS') ? 1 : 3);
export function changeOf(a, b) { let d = 0; for (const p of FACE_PARTS) if (a[p.id] !== b[p.id]) { d = Math.max(d, depthOf(p)); if (d === 3) break; } return d; }
export const scaleOf = (f) => (f ? TALL[f.tall] : 1);
// 색을 고르는 항목의 색
export const SWATCH = { skin: SKIN, eyeC: EYE, eye2: [null, ...EYE], tip: DYE, streak: DYE, hairC: HAIR.map(([a, b]) => `linear-gradient(135deg, ${a} 38%, ${b})`) };
if (import.meta.env?.DEV) for (const p of FACE_PARTS) if (p.opts && SWATCH[p.id] && SWATCH[p.id].length !== p.opts.length) console.error('생김새 색의 수가 다릅니다', p.id);
