// 생김새 막대를 사람 머리(human.js)의 변형 세기로 옮긴다. 사진 맞추기가 얼굴을 풀 때 쓰는 자다.
import { FINE, amount, TOUCH } from '@shared/face.js';

// 아무것도 만지지 않은 첫 얼굴. 인상(갸름한·맑은·강한)마다 [여자, 남자]. 이름은 자료의 변형, 값의 부호가 방향
const BASE = [
  [{ hWid: -0.2, hHei: -0.05, eS: 0.85, eH2: 0.42, eH1: 0.12, eP1: 0.45, eC1: 0.3, eFoH: 0.35, eX: -0.05, nWid: -0.55, nW3: -0.6, nW2: -0.3, nTipW: -0.45, nVol: -0.5, nHei: -0.12, nDep: 0.08, mWid: -0.3, mY: 0.12, mUpV: 0.05, mLoV: 0, mUpH: -0.1, mLoH: -0.3, mAng: 0.18, mDep: -0.15, cWid: -0.6, cHei: -0.35, cTri: 0.45, cBon: -0.5, jl: -0.7, jc: -0.3, kBon: -0.35, kVol: -0.14, wes: 0.2, hFat: -0.3, eEpi: -0.5, age: -0.15 },
    { hWid: -0.12, eS: 0.62, eH2: 0.36, eH1: 0.1, eP1: 0.35, eC1: 0.1, nWid: -0.45, nW3: -0.52, nVol: -0.45, nTipW: -0.2, nDep: 0.2, nHum: 0.06, cPrm: 0.1, cBon: 0, jl: -0.32, cWid: -0.2, cHei: -0.15, mWid: -0.25, mUpH: -0.1, mLoH: -0.25, mAng: 0.2, mDep: -0.1, wes: 0.25, hFat: -0.32, eEpi: -0.5, sex: 0.12 }],
  [{ hWid: -0.02, hHei: -0.18, eS: 1.1, eH2: 0.52, eH1: 0.25, eP1: 0.3, eC1: 0.02, eFoH: 0.25, nWid: -0.55, nW3: -0.55, nTipW: -0.35, nVol: -0.6, nHei: -0.28, nTipY: 0.12, mWid: -0.36, mY: 0.18, mUpV: 0.12, mLoV: 0.1, mLoH: -0.28, mAng: 0.2, mDep: -0.15, cWid: -0.5, cHei: -0.45, cTri: 0.3, cBon: -0.4, jl: -0.62, kBon: -0.45, kVol: -0.04, hFat: -0.14, wes: 0.12, eEpi: -0.45, age: -0.35 },
    { hWid: -0.05, hHei: -0.12, eS: 0.85, eH2: 0.45, eH1: 0.15, eP1: 0.3, nWid: -0.5, nW3: -0.52, nVol: -0.55, nTipW: -0.25, nHei: -0.15, nDep: 0.1, cBon: -0.2, jl: -0.35, cHei: -0.25, cWid: -0.3, kBon: -0.3, mWid: -0.32, mLoH: -0.25, mAng: 0.28, mDep: -0.1, wes: 0.18, hFat: -0.15, eEpi: -0.45, age: -0.2, sex: 0.35 }],
  [{ hWid: -0.15, eS: 0.75, eC1: 0.6, eP1: 0.7, eH2: 0.2, eFoH: 0.4, nWid: -0.55, nW3: -0.58, nW2: -0.35, nVol: -0.5, nTipW: -0.35, nDep: 0.18, mWid: -0.25, mAng: 0.14, mUpV: 0.2, mLoV: 0.2, mLoH: -0.15, mDep: -0.1, cWid: -0.4, cHei: -0.15, cTri: 0.3, cBon: -0.2, jl: -0.55, cPrm: 0.12, kBon: 0.1, wes: 0.35, hFat: -0.35, eEpi: -0.55 },
    { hWid: -0.08, eS: 0.45, eC1: 0.35, eP1: 0.42, eH2: 0.1, bOut: 0.1, nWid: -0.4, nW3: -0.42, nVol: -0.35, nDep: 0.3, nHum: 0.16, cPrm: 0.25, cBon: 0.35, cWid: 0.08, jl: -0.15, kBon: 0.15, wes: 0.42, hFat: -0.45, mUpV: -0.1, mLoH: -0.2, mWid: -0.12, mAng: 0.08, eEpi: -0.55 }],
];
const HEADS = [{}, { round: 0.7, hHei: -0.12 }, { square: 0.7, cBon: 0.3 }, { inv: 0.6, cTri: 0.5, cWid: -0.4 }, { round: 0.35, hHei: -0.25, age: -0.6, kVol: 0.2, cHei: -0.2 }, { rect: 0.35, hHei: 0.35, hWid: -0.1 }];
const EYES = [{}, { eS: 0.4, eH2: 0.35, eH1: 0.25, eH3: 0.1 }, { eC1: 0.4, eH2: -0.25, eC2: -0.3, eP1: 0.2 }, { eC1: -0.5, eH2: 0.15, eH1: 0.1 }, { eH2: -0.35, eH1: -0.25, eFoH: -0.3, eFoA: -0.3 }, { eC1: 0.6, eS: 0.3, eH3: 0.3, eP1: 0.3, eH2: 0.2 }, { eH2: -0.15, low: -0.8, eBag: 0.25 }, { eS: 0.35, eP1: 0.35, eP2: 0.3, eH2: 0.15 }, { eC1: 0.5, eP1: 0.7, eH2: -0.25, eH3: -0.1 }, { eH2: 0.35, low: -0.7, eH3: -0.15 }, { eC1: -0.6, eH3: 0.35, eS: 0.35, eP1: 0.2 }, { eH1: -0.3, eH2: -0.45, eH3: -0.35, eP1: 0.6, eP2: 0.3 }];
const MOUTHS = [{}, { mAng: 0.45, mWid: 0.15 }, { mAng: -0.2, mUpV: -0.3, mLoV: -0.3, mUpH: -0.3 }, { mUpV: 0.6, mLoV: 0.6, mLoH: 0.25, mUpH: 0.3 }, { mWid: -0.5 }, { mWid: -0.4, mUpV: 0.6, mLoV: 0.5, mCup: 0.5, mUpM: 0.3 }, { mWid: 0.55, mUpV: -0.1, mAng: 0.1 }, { mAng: -0.25, mLoV: 0.7, mLoH: 0.2, mWid: -0.15 }];
// 막대 → 변형. [이름, 왼쪽 끝의 세기, 오른쪽 끝의 세기]
export const BAR = {
  xjaw: [['cBon', 0.75, 0.9]], jwY: [['cJaw', 1, 1]], xchin: [['cHei', 0.75, 0.75]], cnW: [['cWid', 1, 0.8]], cnZ: [['cPrm', 1, 1]], xcheek: [['kVol', 0.85, 0.8]], chZ: [['kVol', 0.4, 0.3], ['hFat', 0.25, 0.25]], ckW: [['kw', 1, 1]], ckY: [['kY', 1, 1]], ckZ: [['kz', 1, 1], ['kBon', 0.4, 0.4]], fhW: [['fw', 1, 1]], fhZ: [['fz', 1, 1]],
  xnose: [['nDep', 0.75, 0.8]], nsY: [['nHei', 0.8, 0.75]], nsW: [['nW3', 1, 1]], nsT: [['nTipW', 0.9, 0.9], ['nVol', 0.3, 0.3]], nsU: [['nTipY', 0.55, 0.6]], nbZ: [['bz', 1, 1.1]], nbW: [['bw', 1, 1.1]], nbH: [['nHum', 0.9, 0.9]],
  xlipW: [['mWid', 0.95, 0.9]], mtY: [['mY', 0.8, 0.8]], lpU: [['mUpH', 0.9, 0.9]], lpL: [['mLoH', 0.7, 0.6]], lpC: [['mAng', 0.7, 0.8]], lpB: [['mCup', 0.9, 0.9], ['mCupW', 0, -0.3]], lpZ: [['mDep', 0.6, 0.6]], bwY: [['bHei', 0.35, 0.35]], erS: [['rS', 0.9, 0.9]], erP: [['rPoi', 0, 1]], erO: [['rWin', 0.8, 1]],
  xeyeS: [['eS', 1, 1.1]], eyW: [['eP1', 0.9, 0.9], ['eP2', 0.7, 0.7]], eyH: [['eH1', 0.6, 0.6], ['eH2', 0.7, 0.7], ['eH3', 0.6, 0.6]], xeyeT: [['eC1', 0.9, 1], ['eC2', -0.5, -0.4]], xeyeG: [['eX', 0.9, 0.9]], xeyeY: [['eY', 0.7, 0.7]], eyI: [['eP2', 0.3, 0.6], ['eC2', -0.3, -0.5]], eyP: [['eH1', -0.6, -0.6], ['eH3', 0.6, 0.6]], eyL: [['low', 1.1, 1.2]], eyZ: [['eFoC', -0.8, -0.9]], crH: [['eFoH', 0.7, 0.8]], bgA: [['eBag', 0.2, 0.35]],
  rAg: [['age', 0.9, 0.5], ['old', 0, 0.75]], rSx: [['sex', 0, 0]], rWs: [['wes', 0.6, 1]], rSo: [['sou', 0, 1]], rFt: [['hFat', 1, 1]], rHw: [['hWid', 0.7, 0.6]], rHh: [['hHei', 0.6, 0.55]], rHd: [['hDep', 0.7, 0.7]], rFh: [['fh', 1, 1], ['fHei', 0.6, 0.6]], rTm: [['fTem', 1, 1]], rBo: [['bOut', 0.6, 0.6]],
  rJc: [['jc', 1.1, 1.1]], rJl: [['jl', 1.1, 1.1]], rCt: [['cTri', 0, 1], ['cWid', -0.3, 0]], rCl: [['cCle', 0, 1]], rPg: [['cPrg', 0.7, 0.7]], rNd: [['nkDbl', 0.6, 0.8]], rKi: [['kInn', 1, 1]], rLa: [['mLau', 0.7, 0.9]],
  rNx: [['nWid', 0.9, 0.8]], rNr: [['nGre', 1, 1]], rNc: [['nCur', 0.9, 0.9]], rN1: [['nW1', 1, 1]], rNt: [['nTipW', 1, 1]], rNv: [['nVol', 0.8, 0.8]], rNf: [['nFla', 1, 0.8]], rNa: [['nBase', 0.7, 0.7]], rNs: [['nSep', 0.8, 0.8]], rNo: [['hole', 1, 1]],
  rPh: [['mPhi', 1, 1]], rPl: [['nY', 0.5, 0.5], ['mY', -0.35, -0.35]], rUw: [['mUpW', 1, 1]], rLw: [['mLoW', 1, 1]], rUc: [['mUpM', 1, 1]], rLc: [['mLoM', 1, 1]], rUv: [['mUpV', 1, 1]], rLv: [['mLoV', 1, 1]], rMc: [['part', 0, 0.4], ['open', 0, 0.16], ['press', -0.45, 0]], rMd: [['mDim', 1, 1]], rEl: [['rLob', 1, 1]], rEy: [['rY', 0.8, 0.8]], rEr: [['rRot', 0.8, 0.8]],
  yBr: [['yBr', 1, 1]], yEy: [['yEy', 1, 1]], yEs: [['yEs', 1, 1]], yNo: [['yNo', 1, 1]], yMo: [['yMo', 1, 1]], yJw: [['yJw', 1, 1]], yCk: [['yCk', 1, 1]],
  rE1: [['eH1', 0.9, 0.9]], rE2: [['eH2', 0.9, 0.9]], rE3: [['eH3', 0.9, 0.9]], rEa: [['eC2', 0.9, 0.9]], rEb: [['eC1', 0.9, 0.9]], rEc: [['eP2', 0.9, 0.9]], rEd: [['eP1', 0.9, 0.9]], rEm: [['eEpi', 0.5, 0.8]], rEf: [['eFoA', -0.9, -0.9], ['eFoH', -0.3, -0.4]], rEh: [['eBagO', 0.6, 0.6], ['eBag', 0.2, 0.2]], rEz: [['eyeZ', 1, 1]],
};
export const LIMIT = { eS: 1.35, eH1: 1.25, eH2: 1.25, eH3: 1.2, cHei: 1, hWid: 0.95, hHei: 0.95, nHei: 1.1, mWid: 1.2, sex: 1, eC1: 1.3, eC2: 1.2, wes: 1.1, nDep: 1.15, hFat: 1.05, age: 1 };

export const realWeights = (f) => clampWeights(rawWeights(f, (id) => amount(f, id)), (id) => (f[id] | 0) / FINE);
// 바탕을 조금 더 편안한 낯으로: 막대로 치면 이만큼 [여자, 남자]
const EASE = [{ lpC: 4, rPl: -3, eyH: -1, xeyeG: -1, ckW: -2, xlipW: -1, nsW: -2 }, { lpC: 3, rPl: -3, xlipW: -2, nsW: -1 }];
// 자르기 전의 세기. at(막대) 는 막대가 가리키는 정도(-1 ~ 1). 사진에 맞출 때(fit/solve.js)는 정수가 아닌 값으로도 부른다
export function rawWeights(f, at) {
  const s = {}, fem = f.sex === 1, add = (o, k = 1) => { for (const q in o) s[q] = (s[q] || 0) + o[q] * k; };
  add(BASE[f.imp][fem ? 0 : 1]); add(HEADS[f.head]); add(EYES[f.eye]); add(MOUTHS[f.mouth]);
  const E = EASE[fem ? 0 : 1];
  for (const id in BAR) { const v = at(id[0] === 'x' ? id.slice(1) : id) + (E[id] || 0) / FINE; if (v) for (const [m, lo, hi] of BAR[id]) s[m] = (s[m] || 0) + v * (v < 0 ? lo : hi); }
  const sx = at('rSx') * (fem ? 1 : -1); s.sex = (s.sex || 0) + (sx > 0 ? sx * 0.9 : sx * 0.45);
  return s;
}
export function clampWeights(s, touch) {
  const w = {}; for (const m in s) { const L = LIMIT[m] || 1.25, v = Math.max(-L, Math.min(L, s[m])); if (Math.abs(v) < 1e-4) continue; if (m === 'sex') w.sex = v; else if (ALIAS[m]) w[ALIAS[m]] = v; else w[m + (v < 0 ? '-' : '+')] = Math.abs(v); }
  TOUCH.forEach((_, i) => { for (const q of 'xyz') { const id = `t${i.toString(36)}${q}`, v = touch(id); if (v) w[id] = v; } });
  return w;
}
const ALIAS = { part: 'xPart', open: 'xOpen', press: 'xPress' };
