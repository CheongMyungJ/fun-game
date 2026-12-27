// 꾸미기 화면의 '손으로 빚는 점': 얼굴과 몸 위의 자리와, 끌었을 때 움직이는 막대(shared/face.js 의 fine 항목).
//   r: 보이는 갈래들,  at(k): 머리 중심에서의 자리(R, 앞면),  bone/off(d): 몸의 자리,  both: 양쪽에 하나씩
//   x: 바깥쪽으로 끌 때 늘어나는 막대, y: 위로 끌 때 늘어나는 막대, z: 옆에서 보며 앞으로 끌 때 늘어나는 막대. 앞에 - 를 붙이면 거꾸로
export const HANDLES = [
  // 얼굴
  { r: 'face chin', n: '턱 끝', at: (k) => [0, -k.H * 0.95], x: 'cnW', y: '-xchin', z: 'cnZ' },
  { r: 'face chin', n: '턱 모서리', both: 1, at: (k) => [k.W[7] * 0.88, -k.H * 0.68], x: 'xjaw', y: 'jwY' },
  { r: 'face cheek', n: '광대', both: 1, at: (k) => [0.56, -0.38 + 0.07 * (k.ckY || 0)], x: 'ckW', y: 'ckY', z: 'ckZ' },
  { r: 'cheek', n: '볼', both: 1, at: () => [0.46, -0.68], x: 'xcheek', z: 'chZ' },
  { r: 'face head', n: '이마 옆', both: 1, at: () => [0.66, 0.16], x: 'fhW' },
  { r: 'head', n: '이마', at: () => [0, 0.34], z: 'fhZ', y: 'hdS' },
  { r: 'nose', n: '콧대', at: () => [0, -0.19], x: 'nbW', z: 'nbZ' },
  { r: 'nose', n: '콧등', at: (k) => [0, (k.tip - 0.19) / 2], z: 'nbH', x: 'nbW' },
  { r: 'face nose', n: '코끝', at: (k) => [0, k.tip - 0.01], x: 'nsT', y: '-nsY', z: 'xnose' },
  { r: 'nose', n: '콧방울', both: 1, at: (k) => [0.105 + 0.02 * (k.nsW || 0), k.tip - 0.035], x: 'nsW', y: 'nsU' },
  { r: 'face mouth', n: '입꼬리', both: 1, at: (k, o) => [o.mouthW * 0.56, o.mouthY], x: 'xlipW', y: 'lpC' },
  { r: 'mouth', n: '윗입술', at: (k, o) => [0, o.mouthY + 0.1], y: 'lpU', x: 'lpB' },
  { r: 'mouth', n: '아랫입술', at: (k, o) => [0, o.mouthY - 0.1], y: '-lpL' },
  { r: 'mouth', n: '입 자리', at: (k, o) => [0, o.mouthY - 0.22], y: 'mtY', z: 'lpZ' },
  { r: 'face brow', n: '눈썹 머리', both: 1, at: (k, o) => [o.browIn, o.browY], x: 'bwG', y: 'bwY' },
  { r: 'brow', n: '눈썹 산', both: 1, at: (k, o) => [o.browIn + o.browL * 0.62, o.browY + o.browArch + 0.04], y: 'bwC', x: 'bwT' },
  { r: 'brow', n: '눈썹 꼬리', both: 1, at: (k, o) => [o.browIn + o.browL * 0.98, o.browY + o.browAng], x: 'bwL', y: 'bwA' },
  { r: 'ear', n: '귀 끝', both: 1, ear: 0.34, y: 'erP', x: 'erO' },
  { r: 'ear', n: '귓불', both: 1, ear: -0.42, y: '-erS', x: 'erO' },
  // 눈
  { r: 'face shape', n: '눈 자리', both: 1, at: (k, o) => [o.eyeX, o.eyeY], x: 'xeyeG', y: 'xeyeY' },
  { r: 'shape', n: '눈꼬리', both: 1, at: (k, o) => [o.eyeX + o.eyeW * 0.56, o.eyeY + o.tilt * 0.5], x: 'eyW', y: 'xeyeT' },
  { r: 'shape lid', n: '윗눈꺼풀', both: 1, at: (k, o) => [o.eyeX, o.eyeY + o.eyeH * 0.6], y: 'eyH', x: 'eyP' },
  { r: 'lid', n: '아래 눈시울', both: 1, at: (k, o) => [o.eyeX, o.eyeY - o.eyeH * 0.62], y: '-eyL' },
  { r: 'lid', n: '눈 앞머리', both: 1, at: (k, o) => [o.eyeX - o.eyeW * 0.55, o.eyeY - o.tilt * 0.5], x: '-eyI' },
  { r: 'lid', n: '눈두덩', both: 1, at: (k, o) => [o.eyeX + 0.06, o.eyeY + o.eyeH * 0.5 + 0.13], y: 'crH', z: '-eyZ' },
  { r: 'iris', n: '눈동자', both: 1, at: (k, o) => [o.eyeX, o.eyeY], x: 'irS', y: 'irY' },
  // 머리
  { r: 'bang', n: '앞머리', air: 1, at: (k, o) => [0, 0.16 - 0.22 * o.hrB, 1.06], y: '-hrB' },
  { r: 'bang', n: '이마선', air: 1, at: () => [0.3, 0.72, 0.9], y: 'hrH' },
  { r: 'len', n: '정수리', air: 1, at: () => [0, 1.18, 0.1], y: 'hrV' },
  { r: 'len bang', n: '옆머리', both: 1, air: 1, at: (k, o) => [0.94, -1.05 - 0.5 * o.hrS, 0.42], y: '-hrS', x: 'hrW' },
  { r: 'len', n: '뒷머리', both: 1, air: 1, at: (k, o) => [0.62, -2 - 0.7 * o.hrL, -0.75], y: '-hrL', x: 'hrW' },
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
