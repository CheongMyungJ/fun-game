// 꾸미기 화면의 '손으로 빚는 점': 얼굴과 몸 위의 자리와, 끌었을 때 움직이는 막대(shared/face.js 의 fine 항목).
//   r: 보이는 갈래들,  p: 얼굴 위의 자리(shared/face.js 의 TOUCH 와 같은 자),  at(o): 머리 중심에서의 자리(R, 머리카락),  ear: 귀의 높이,  bone/off(d): 몸의 자리,  both: 양쪽에 하나씩
//   x: 바깥쪽으로 끌 때 늘어나는 막대, y: 위로 끌 때 늘어나는 막대, z: 옆에서 보며 앞으로 끌 때 늘어나는 막대. 앞에 - 를 붙이면 거꾸로
import { TOUCH } from '@shared/face.js';
// 만질 수 있는 점마다의 막대 셋
const T = (i, both) => ({ x: both ? `t${i.toString(36)}x` : undefined, y: `t${i.toString(36)}y`, z: `t${i.toString(36)}z` });
export const HANDLES = [
  // 얼굴
  { r: 'face chin', n: '턱 끝', p: [0, -0.86], x: 'cnW', y: '-xchin', z: 'rPg' },
  { r: 'chin', n: '턱 앞', p: [0, -0.72], x: 'cnW', z: 'cnZ', y: 'jwY' },
  { r: 'face jaw', n: '턱 모서리', both: 1, p: [0.5, -0.46], x: 'xjaw', y: 'rJc', far: 1 },
  { r: 'chin jaw', n: '옆 턱선', both: 1, p: [0.3, -0.7], x: 'rJl', y: 'jwY' },
  { r: 'face cheek', n: '광대', both: 1, p: [0.5, 0.0], x: 'ckW', y: 'ckY', z: 'ckZ' },
  { r: 'cheek', n: '앞볼', both: 1, p: [0.28, -0.16], x: 'rKi', z: 'rKi', y: 'ckY' },
  { r: 'face cheek', n: '볼', both: 1, p: [0.42, -0.3], x: 'xcheek', z: 'chZ' },
  { r: 'face', n: '얼굴 옆', both: 1, p: [0.56, 0.3], x: 'rHw', y: 'rHh', far: 1 },
  { r: 'head temple', n: '이마 옆', both: 1, p: [0.42, 0.7], x: 'fhW', y: 'rFh' },
  { r: 'temple head', n: '관자놀이', both: 1, p: [0.54, 0.46], x: 'rTm', far: 1 },
  { r: 'head', n: '이마', p: [0, 0.72], z: 'fhZ', y: 'rFh' },
  { r: 'temple', n: '눈썹뼈', both: 1, p: [0.3, 0.46], z: 'rBo', x: 'rBo' },
  { r: 'nose', n: '콧대', p: [0, 0.12], z: 'nbZ' },
  { r: 'nose', n: '콧등', p: [0, 0.0], z: 'nbH' },
  { r: 'face nose', n: '코끝', p: [0, -0.12], y: 'nsU', z: 'xnose' },
  { r: 'nose', n: '코 밑', p: [0, -0.24], y: '-nsY' },
  { r: 'nose', n: '콧방울', both: 1, p: [0.08, -0.17], x: 'nsW', y: 'nsY' },
  { r: 'mouth', n: '인중', p: [0, -0.34], y: 'rPl' },
  { r: 'face mouth', n: '입꼬리', both: 1, p: [0.17, -0.47], x: 'xlipW', y: 'lpC' },
  { r: 'mouth', n: '입 자리', p: [0, -0.66], y: 'mtY', z: 'lpZ' },
  { r: 'mouth', n: '윗입술', p: [0, -0.43], y: 'lpU', x: 'lpB' },
  { r: 'mouth', n: '아랫입술', p: [0, -0.54], y: '-lpL' },
  { r: 'face brow', n: '눈썹 머리', both: 1, p: [0.13, 0.38], x: 'bwG', y: 'bwY' },
  { r: 'brow', n: '눈썹 산', both: 1, p: [0.32, 0.46], y: 'bwC', x: 'bwT' },
  { r: 'brow', n: '눈썹 꼬리', both: 1, p: [0.46, 0.36], x: 'bwL', y: 'bwA' },
  { r: 'ear', n: '귀 끝', both: 1, ear: 0.3, x: 'erO', y: 'erP' },
  { r: 'ear', n: '귓불', both: 1, ear: -0.38, x: 'erO', y: '-rEl' },
  // 눈
  { r: 'face shape', n: '눈 자리', both: 1, p: [0.25, 0.2], x: 'xeyeG', y: 'xeyeY' },
  { r: 'shape', n: '눈 크기', both: 1, p: [0.25, -0.02], x: 'xeyeS', y: '-eyH' },
  { r: 'shape corner', n: '눈꼬리', both: 1, p: [0.4, 0.2], x: 'rEd', y: 'xeyeT' },
  { r: 'corner', n: '눈 앞머리', both: 1, p: [0.13, 0.16], x: '-rEc', y: 'rEa' },
  { r: 'corner lid', n: '뒤쪽 눈꺼풀', both: 1, p: [0.36, 0.27], x: 'eyP', y: 'rE3' },
  { r: 'lid', n: '가운데 눈꺼풀', both: 1, p: [0.27, 0.305], y: 'rE2', z: '-rEz' },
  { r: 'lid', n: '앞쪽 눈꺼풀', both: 1, p: [0.18, 0.27], y: 'rE1' },
  { r: 'lid', n: '쌍꺼풀', both: 1, p: [0.27, 0.36], y: 'crH', z: '-eyZ' },
  { r: 'corner lid', n: '아래 눈시울', both: 1, p: [0.27, 0.0], y: '-eyL' },
  { r: 'iris', n: '눈동자', both: 1, p: [0.25, 0.17], x: 'irS', y: 'irY' },
  { r: 'skew', n: '눈썹 높이', p: [0.3, 0.42], y: 'yBr' }, { r: 'skew', n: '눈 높이', p: [0.25, 0.2], y: 'yEy' }, { r: 'skew', n: '코 치우침', p: [0, -0.12], x: 'yNo' }, { r: 'skew', n: '입 치우침', p: [0, -0.48], x: 'yMo' }, { r: 'skew', n: '턱 치우침', p: [0, -0.86], x: 'yJw' },
  ...TOUCH.map(([n, x, y], i) => ({ r: 'touch', n, p: [x, y], both: x ? 1 : 0, ...T(i, x), far: x > 0.5 })),
  // 머리
  { r: 'bang', n: '앞머리', air: 1, at: (o) => [0, 0.02 - 0.24 * o.hrB, 1.2], y: '-hrB' },
  { r: 'bang', n: '이마선', air: 1, at: () => [0.34, 0.6, 1.02], y: 'hrH' },
  { r: 'len', n: '정수리', air: 1, at: () => [0, 1.28, 0.1], y: 'hrV' },
  { r: 'len bang', n: '옆머리', both: 1, air: 1, at: (o) => [0.94, -1.25 - 0.5 * o.hrS, 0.5], y: '-hrS', x: 'hrW' },
  { r: 'len', n: '뒷머리', both: 1, air: 1, at: (o) => [0.62, -2 - 0.7 * o.hrL, -0.75], y: '-hrL', x: 'hrW' },
  // 몸
  { r: 'upper', n: '목', both: 1, bone: 'chest', off: (d) => [0.05, d.neckY + 0.01, 0.02], x: 'nkT', y: 'nkL' },
  { r: 'upper shape_b', n: '어깨', both: 1, bone: 'chest', off: (d) => [d.shoulderW + 0.035, d.shoulderY + 0.035, 0], x: 'xsho', y: 'shY' },
  { r: 'upper', n: '가슴통', bone: 'chest', off: () => [0, 0.08, 0.12], x: 'cst', z: 'cst' },
  { r: 'upper', n: '팔', both: 1, bone: ['foreL', 'foreR'], off: () => [0.05, -0.02, 0], x: 'amT', y: '-amL' },
  { r: 'upper', n: '손', both: 1, bone: ['handL', 'handR'], off: () => [0.03, -0.06, 0], x: 'hnS', y: '-hnS' },
  { r: 'lower shape_b', n: '허리', both: 1, bone: 'spine', off: () => [0.115, 0, 0], x: 'xwai' },
  { r: 'lower', n: '골반', both: 1, bone: 'hips', off: (d) => [d.hipW + 0.07, -0.02, 0], x: 'hpW' },
  { r: 'lower', n: '허벅지', both: 1, bone: ['legL', 'legR'], off: (d) => [0.08, -d.thigh * 0.55, 0], x: 'thT', y: '-lgL' },
  { r: 'lower', n: '종아리', both: 1, bone: ['shinL', 'shinR'], off: (d) => [0.055, -d.shin * 0.35, 0], x: 'cfT', y: '-lgL' },
  { r: 'lower', n: '발', both: 1, bone: ['footL', 'footR'], off: () => [0.03, -0.02, 0.08], x: 'ftS', y: 'ftS' },
];
// 'xjaw' 또는 '-xchin' → [막대 이름, 방향]
export const axis = (v) => (v ? (v[0] === '-' ? [v.slice(1), -1] : [v, 1]) : null);
