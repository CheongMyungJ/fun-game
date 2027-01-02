// 감정 표현의 몸짓. 관절 각도의 뜻은 character.js 의 ACTIONS 와 같다:
//   팔 x 음수 = 앞으로 들기, armL z 양수 / armR z 음수 = 옆으로 벌리기, 팔뚝 x 음수 = 팔꿈치 굽히기, 다리 x 음수 = 앞으로 들기, 정강이 x 양수 = 무릎 굽히기
import { BEAT } from '@shared/emotes.js';

const TAU = Math.PI * 2, sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const E = { calm: true, hideWeapon: true, emote: true, open: true };
const add = (Q, i, x, y = 0, z = 0) => { Q[i * 3] += x; Q[i * 3 + 1] += y; Q[i * 3 + 2] += z; };
const env = (u, a = 0.12, b = 0.12) => sm(u / a) * sm((1 - u) / b);

// 무릎 꿇기: 정강이를 바닥에 대고 발꿈치 위에 앉는다
const KNEEL = { hips: [0, 0, 0], legL: [-1.42, 0.1, 0.1], shinL: [2.96, 0, 0], legR: [-1.42, -0.1, -0.1], shinR: [2.96, 0, 0] };
const JOIN = { armR: [-0.95, 0.42, 0.1], foreR: [-1.5, 0.5, 0], armL: [-0.95, -0.42, -0.1], foreL: [-1.5, -0.5, 0] };       // 두 손을 앞에 모은다
const BROW = { armR: [-1.75, 0.5, 0.2], foreR: [-1.35, 0.5, 0], armL: [-1.75, -0.5, -0.2], foreL: [-1.35, -0.5, 0] };       // 모은 손을 이마로
const LOW = { hips: [0.62, 0, 0], spine: [0.95, 0, 0], head: [0.35, 0, 0], legL: [-2.04, 0.1, 0.1], shinL: [2.96, 0, 0], legR: [-2.04, -0.1, -0.1], shinR: [2.96, 0, 0], armR: [-1.95, 0.2, -0.08], foreR: [-0.7, 0.55, 0], armL: [-1.95, -0.2, 0.08], foreL: [-0.7, -0.55, 0], handL: [-0.7, 0, 0], handR: [-0.7, 0, 0] };
const FOLD = { spine: [-0.05, 0, 0], head: [0.02, 0, 0], armR: [-0.5, 0.42, -0.1], foreR: [-1.72, 0.86, 0], armL: [-0.56, -0.42, 0.1], foreL: [-1.5, -0.9, 0], handL: [0, 0, -0.2], handR: [0, 0, 0.2], legL: [0.02, 0, 0.09], legR: [-0.06, 0, -0.09], shinR: [0.06, 0, 0] };
const DOZE = { spine: [0.2, 0, 0.04], head: [0.42, 0, 0.1], armR: [0.04, 0, -0.07], foreR: [-0.16, 0, 0], armL: [0.04, 0, 0.07], foreL: [-0.16, 0, 0], legL: [-0.1, 0, 0.07], shinL: [0.2, 0, 0], legR: [-0.1, 0, -0.07], shinR: [0.2, 0, 0] };
const REST = { spine: [0, 0, 0] };

export const EMOTE_ACTIONS = {
  e_wave: {
    ...E, upper: true,
    keys: [[0.16, { spine: [-0.03, -0.05, 0.05], head: [-0.06, 0, 0.1], armR: [-0.35, 0, -2.45], foreR: [-0.2, 0, -0.3], armL: [0.02, 0, 0.12], foreL: [-0.3, 0, 0], legL: [0.02, 0, 0.05], legR: [-0.03, 0, -0.06] }, 'out'], [0.84, { spine: [-0.03, -0.05, 0.05], head: [-0.06, 0, 0.1], armR: [-0.35, 0, -2.45], foreR: [-0.2, 0, -0.3], armL: [0.02, 0, 0.12], foreL: [-0.3, 0, 0], legL: [0.02, 0, 0.05], legR: [-0.03, 0, -0.06] }]],
    fn(Q, u, t, m) { const I = m.I, k = env(u, 0.2, 0.2), s = Math.sin(t * 13); add(Q, I.foreR, 0, 0, 0.42 * s * k); add(Q, I.handR, 0, 0, 0.26 * Math.sin(t * 13 - 0.7) * k); add(Q, I.spine, 0, 0, 0.03 * s * k); add(Q, I.head, 0, 0, -0.03 * s * k); },
  },
  e_bow: {
    ...E,
    keys: [
      [0.16, { spine: [0, 0, 0], armR: [-0.42, 0.3, 0.04], foreR: [-0.82, 0.55, 0], armL: [-0.42, -0.3, -0.04], foreL: [-0.82, -0.55, 0], legL: [0, 0, 0.02], legR: [0, 0, -0.02] }],
      [0.42, { hips: [0.34, 0, 0], spine: [0.62, 0, 0], head: [0.24, 0, 0], armR: [-0.62, 0.3, 0.04], foreR: [-0.55, 0.5, 0], armL: [-0.62, -0.3, -0.04], foreL: [-0.55, -0.5, 0], legL: [-0.34, 0, 0.02], legR: [-0.34, 0, -0.02] }, 'out'],
      [0.62, { hips: [0.34, 0, 0], spine: [0.64, 0, 0], head: [0.26, 0, 0], armR: [-0.62, 0.3, 0.04], foreR: [-0.55, 0.5, 0], armL: [-0.62, -0.3, -0.04], foreL: [-0.55, -0.5, 0], legL: [-0.34, 0, 0.02], legR: [-0.34, 0, -0.02] }],
      [0.86, { spine: [0.02, 0, 0], head: [-0.04, 0, 0], armR: [-0.4, 0.3, 0.04], foreR: [-0.8, 0.55, 0], armL: [-0.4, -0.3, -0.04], foreL: [-0.8, -0.55, 0] }],
    ],
  },
  // 큰절: 손을 모아 이마에 대고, 무릎을 꿇고, 엎드렸다가 천천히 일어난다
  e_deepbow: {
    ...E,
    keys: [
      [0.08, { ...JOIN, legL: [0, 0, 0.02], legR: [0, 0, -0.02] }], [0.17, { ...BROW, head: [0.12, 0, 0], legL: [0, 0, 0.02], legR: [0, 0, -0.02] }],
      [0.33, { ...KNEEL, ...BROW, spine: [0.1, 0, 0], head: [0.14, 0, 0] }], [0.48, LOW, 'io'], [0.66, { ...LOW, spine: [0.98, 0, 0] }],
      [0.79, { ...KNEEL, ...JOIN, spine: [0.08, 0, 0], head: [0.1, 0, 0] }], [0.92, { ...JOIN, spine: [0.1, 0, 0], head: [0.12, 0, 0], legL: [-0.05, 0, 0.03], shinL: [0.1, 0, 0], legR: [-0.05, 0, -0.03], shinR: [0.1, 0, 0] }],
    ],
  },
  e_point: {
    ...E, upper: true,
    keys: [
      [0.16, { spine: [0.02, 0.25, 0], head: [0, -0.2, 0], armR: [-0.5, 0, -0.35], foreR: [-1.7, 0, 0] }],
      [0.32, { spine: [0.08, -0.28, 0], head: [-0.08, 0.2, 0], armR: [-1.72, -0.12, -0.1], foreR: [-0.04, 0, 0], armL: [0.1, 0, 0.3], foreL: [-1.1, -0.2, 0], legL: [0.12, 0, 0.08], legR: [-0.24, 0, -0.06], shinR: [0.1, 0, 0] }, 'out'],
      [0.8, { spine: [0.1, -0.3, 0], head: [-0.08, 0.24, 0], armR: [-1.78, -0.12, -0.1], foreR: [-0.04, 0, 0], armL: [0.1, 0, 0.3], foreL: [-1.1, -0.2, 0], legL: [0.12, 0, 0.08], legR: [-0.24, 0, -0.06], shinR: [0.1, 0, 0] }],
    ],
    fn(Q, u, t, m) { const k = env(u, 0.34, 0.2), s = Math.max(0, Math.sin(t * 9)) * k; add(Q, m.I.armR, -0.1 * s); add(Q, m.I.foreR, -0.16 * s); },
  },
  e_clap: {
    ...E, upper: true,
    keys: [[0.14, { spine: [0.02, 0, 0], head: [-0.04, 0, 0.05], armR: [-0.86, 0, -0.3], foreR: [-1.25, 0.42, 0], armL: [-0.86, 0, 0.3], foreL: [-1.25, -0.42, 0], handR: [0, -0.5, 0], handL: [0, 0.5, 0] }], [0.88, { spine: [0.02, 0, 0], head: [-0.04, 0, -0.05], armR: [-0.86, 0, -0.3], foreR: [-1.25, 0.42, 0], armL: [-0.86, 0, 0.3], foreL: [-1.25, -0.42, 0], handR: [0, -0.5, 0], handL: [0, 0.5, 0] }]],
    fn(Q, u, t, m) { const I = m.I, k = env(u), c = Math.cos(t * 20), s = c * k; add(Q, I.armR, 0, 0.13 * s, 0.07 * s); add(Q, I.armL, 0, -0.13 * s, -0.07 * s); add(Q, I.spine, 0.02 * s, 0, 0.05 * Math.sin(t * 5) * k); Q[m.rig.PY] += 0.012 * Math.abs(Math.sin(t * 10)) * k; },
  },
  e_laugh: {
    ...E,
    keys: [
      [0.14, { spine: [-0.24, 0, 0], head: [-0.34, 0, 0], armR: [0.1, 0, -0.34], foreR: [-1.75, 0.9, 0], armL: [0.1, 0, 0.34], foreL: [-1.75, -0.9, 0], legL: [0.02, 0, 0.1], legR: [0.02, 0, -0.1] }, 'out'],
      [0.5, { spine: [-0.26, 0.04, 0], head: [-0.38, 0, 0.06], armR: [0.1, 0, -0.34], foreR: [-1.75, 0.9, 0], armL: [0.1, 0, 0.34], foreL: [-1.75, -0.9, 0], legL: [0.02, 0, 0.1], legR: [0.02, 0, -0.1] }],
      [0.74, { spine: [0.42, 0, 0], head: [0.12, 0, -0.08], armR: [-0.2, 0, -0.2], foreR: [-1.62, 1.0, 0], armL: [-0.55, -0.1, 0.1], foreL: [-0.3, 0, 0], legL: [-0.35, 0, 0.1], shinL: [0.42, 0, 0], legR: [-0.3, 0, -0.1], shinR: [0.4, 0, 0] }],
      [0.88, { spine: [0.38, 0, 0], head: [0.1, 0, 0.06], armR: [-0.2, 0, -0.2], foreR: [-1.62, 1.0, 0], armL: [-0.55, -0.1, 0.1], foreL: [-0.3, 0, 0], legL: [-0.35, 0, 0.1], shinL: [0.42, 0, 0], legR: [-0.3, 0, -0.1], shinR: [0.4, 0, 0] }],
    ],
    fn(Q, u, t, m) { const I = m.I, s = Math.sin(t * 19) * env(u, 0.16, 0.14); add(Q, I.spine, 0.05 * s); add(Q, I.head, -0.05 * s); Q[m.rig.PY] += 0.008 * s; },
  },
  // 두 팔로 머리 위에 커다란 사랑 모양을 그린다
  e_heart: {
    ...E,
    keys: [
      [0.16, { spine: [0.06, 0, 0], head: [0.08, 0, 0], ...JOIN, legL: [-0.12, 0, 0.04], shinL: [0.24, 0, 0], legR: [-0.12, 0, -0.04], shinR: [0.24, 0, 0] }],
      [0.36, { root: [0, 0.04, 0], spine: [-0.06, 0, 0.09], head: [-0.06, 0, 0.16], armR: [-0.12, 0, -2.2], foreR: [0, 0, -1.5], handR: [0, 0, -0.55], armL: [-0.12, 0, 2.2], foreL: [0, 0, 1.5], handL: [0, 0, 0.55], legL: [0, 0, 0.02], legR: [0.18, 0, -0.03], shinR: [0.8, 0, 0] }, 'out'],
      [0.84, { root: [0, 0.04, 0], spine: [-0.06, 0, 0.09], head: [-0.06, 0, 0.16], armR: [-0.12, 0, -2.2], foreR: [0, 0, -1.5], handR: [0, 0, -0.55], armL: [-0.12, 0, 2.2], foreL: [0, 0, 1.5], handL: [0, 0, 0.55], legL: [0, 0, 0.02], legR: [0.18, 0, -0.03], shinR: [0.8, 0, 0] }],
    ],
    fn(Q, u, t, m) { const s = Math.sin(t * 7.5) * env(u, 0.4, 0.2); add(Q, m.I.spine, 0, 0, -0.07 * s); add(Q, m.I.head, 0, 0, -0.06 * s); },
  },
  e_thumb: {
    ...E, upper: true, open: 'L',
    keys: [
      [0.16, { spine: [0, 0.2, 0], head: [0, -0.15, 0], armR: [-0.2, 0, -0.3], foreR: [-1.9, 0.2, 0], armL: [0.12, 0, 0.42], foreL: [-1.4, -1.0, 0] }],
      [0.32, { spine: [0.03, -0.12, 0], head: [-0.02, 0.06, 0.12], armR: [-1.2, 0.08, -0.12], foreR: [-0.62, 0, 0], handR: [-0.7, 0, 0], armL: [0.12, 0, 0.42], foreL: [-1.4, -1.0, 0], legL: [0.04, 0, 0.06], legR: [-0.1, 0, -0.06] }, 'out'],
      [0.82, { spine: [0.03, -0.12, 0], head: [-0.02, 0.06, 0.12], armR: [-1.2, 0.08, -0.12], foreR: [-0.62, 0, 0], handR: [-0.7, 0, 0], armL: [0.12, 0, 0.42], foreL: [-1.4, -1.0, 0], legL: [0.04, 0, 0.06], legR: [-0.1, 0, -0.06] }],
    ],
  },
  e_flex: {
    ...E, open: false,
    keys: [
      [0.18, { spine: [0.2, 0, 0], head: [0.1, 0, 0], armR: [-0.3, 0.2, 0.1], foreR: [-1.0, 0.6, 0], armL: [-0.3, -0.2, -0.1], foreL: [-1.0, -0.6, 0], legL: [-0.4, 0, 0.16], shinL: [0.7, 0, 0], legR: [-0.4, 0, -0.16], shinR: [0.7, 0, 0] }],
      [0.36, { spine: [-0.1, 0, 0], head: [-0.05, 0, 0], armR: [-0.1, 0, -1.5], foreR: [0, 0, -1.75], armL: [-0.1, 0, 1.5], foreL: [0, 0, 1.75], legL: [-0.12, 0, 0.26], shinL: [0.14, 0, 0], legR: [-0.12, 0, -0.26], shinR: [0.14, 0, 0] }, 'snap'],
      [0.84, { spine: [-0.1, 0, 0], head: [-0.05, 0, 0], armR: [-0.1, 0, -1.55], foreR: [0, 0, -1.8], armL: [-0.1, 0, 1.55], foreL: [0, 0, 1.8], legL: [-0.12, 0, 0.26], shinL: [0.14, 0, 0], legR: [-0.12, 0, -0.26], shinR: [0.14, 0, 0] }],
    ],
    fn(Q, u, t, m) { const I = m.I, k = env(u, 0.42, 0.16), s = Math.max(0, Math.sin(t * 8)) * k; add(Q, I.armR, 0, 0, 0.1 * s); add(Q, I.armL, 0, 0, -0.1 * s); add(Q, I.foreR, 0, 0, -0.14 * s); add(Q, I.foreL, 0, 0, 0.14 * s); add(Q, I.head, 0, 0.35 * Math.sin(t * 2.6) * k); },
  },
  e_wow: {
    ...E,
    keys: [
      [0.14, { root: [0, 0.07, -0.05], spine: [-0.16, 0, 0], head: [-0.1, 0, 0], armR: [-0.55, 0.2, -0.75], foreR: [-1.75, 0, 0], armL: [-0.55, -0.2, 0.75], foreL: [-1.75, 0, 0], legL: [0.1, 0, 0.12], legR: [-0.16, 0, -0.12], shinR: [0.2, 0, 0] }, 'snap'],
      [0.28, { spine: [-0.12, 0, 0], head: [-0.06, 0, 0], armR: [-0.95, 0.12, -0.16], foreR: [-1.95, 0.24, 0], armL: [-0.95, -0.12, 0.16], foreL: [-1.95, -0.24, 0], legL: [0.08, 0, 0.08], legR: [-0.1, 0, -0.08], shinR: [0.14, 0, 0] }],
      [0.82, { spine: [-0.08, 0, 0], head: [-0.02, 0, 0], armR: [-0.95, 0.12, -0.16], foreR: [-1.95, 0.24, 0], armL: [-0.95, -0.12, 0.16], foreL: [-1.95, -0.24, 0], legL: [0.08, 0, 0.08], legR: [-0.1, 0, -0.08], shinR: [0.14, 0, 0] }],
    ],
  },
  e_shrug: {
    ...E, upper: true,
    keys: [[0.24, { spine: [-0.02, 0, 0.04], head: [0.03, 0.05, 0.26], armR: [-0.28, 0, -0.5], foreR: [-1.35, -0.75, 0], handR: [-0.5, 0, 0], armL: [-0.28, 0, 0.5], foreL: [-1.35, 0.75, 0], handL: [-0.5, 0, 0] }, 'out'], [0.72, { spine: [-0.02, 0, 0.04], head: [0.03, -0.05, 0.28], armR: [-0.28, 0, -0.56], foreR: [-1.4, -0.8, 0], handR: [-0.5, 0, 0], armL: [-0.28, 0, 0.56], foreL: [-1.4, 0.8, 0], handL: [-0.5, 0, 0] }]],
  },
  e_cry: {
    ...E,
    keys: [
      [0.12, { spine: [0.24, 0, 0], head: [0.26, 0, 0], armR: [-1.15, 0.16, -0.2], foreR: [-1.98, 0.2, 0], armL: [-1.15, -0.16, 0.2], foreL: [-1.98, -0.2, 0], legL: [-0.12, 0.1, 0.02], shinL: [0.24, 0, 0], legR: [-0.12, -0.1, -0.02], shinR: [0.24, 0, 0] }],
      [0.9, { spine: [0.28, 0, 0], head: [0.3, 0, 0], armR: [-1.15, 0.16, -0.2], foreR: [-1.98, 0.2, 0], armL: [-1.15, -0.16, 0.2], foreL: [-1.98, -0.2, 0], legL: [-0.16, 0.1, 0.02], shinL: [0.3, 0, 0], legR: [-0.16, -0.1, -0.02], shinR: [0.3, 0, 0] }],
    ],
    fn(Q, u, t, m) { const I = m.I, k = env(u), s = Math.sin(t * 15) * k, w = Math.sin(t * 6.5) * k; add(Q, I.spine, 0.035 * s); add(Q, I.head, 0.02 * s, 0.12 * Math.sin(t * 2.4) * k); add(Q, I.foreR, 0, 0.16 * w); add(Q, I.foreL, 0, 0.16 * w); },
  },
  e_angry: {
    ...E, open: false,
    keys: [
      [0.14, { spine: [0.1, 0, 0], head: [0.06, 0, 0], armR: [0.2, 0, -0.22], foreR: [-0.35, 0, 0], armL: [0.2, 0, 0.22], foreL: [-0.35, 0, 0] }],
      [0.86, { spine: [0.12, 0, 0], head: [0.06, 0, 0], armR: [0.22, 0, -0.24], foreR: [-0.35, 0, 0], armL: [0.22, 0, 0.24], foreL: [-0.35, 0, 0] }],
    ],
    fn(Q, u, t, m) {
      const I = m.I, k = env(u), c = Math.sin(t * 11), a = Math.max(0, c) ** 0.7 * k, b = Math.max(0, -c) ** 0.7 * k;
      add(Q, I.legR, -0.95 * a); add(Q, I.shinR, 1.35 * a); add(Q, I.legL, -0.95 * b); add(Q, I.shinL, 1.35 * b);
      add(Q, I.armR, 0.35 * c * k); add(Q, I.armL, -0.35 * c * k); add(Q, I.head, 0, 0.16 * Math.sin(t * 5.5) * k); add(Q, I.spine, 0.05 * Math.abs(c) * k);
    },
  },
  e_stretch: {
    ...E,
    keys: [
      [0.2, { spine: [0.04, 0, 0], head: [0.05, 0, 0], ...JOIN }],
      [0.46, { root: [0, 0.03, 0], spine: [-0.26, 0, 0], head: [-0.32, 0, 0], armR: [-0.2, 0, -2.95], foreR: [-0.12, 0, 0.12], armL: [-0.2, 0, 2.95], foreL: [-0.12, 0, -0.12], legL: [0.04, 0, 0.06], legR: [0.04, 0, -0.06] }, 'out'],
      [0.62, { root: [0, 0.03, 0], spine: [-0.2, 0, 0.24], head: [-0.24, 0, 0.12], armR: [-0.2, 0, -2.9], foreR: [-0.12, 0, 0.16], armL: [-0.2, 0, 3.0], foreL: [-0.12, 0, -0.1], legL: [0.02, 0, 0.06], legR: [0.02, 0, -0.08] }],
      [0.76, { spine: [-0.18, 0, -0.22], head: [-0.2, 0, -0.12], armR: [-0.2, 0, -3.0], foreR: [-0.12, 0, 0.1], armL: [-0.2, 0, 2.9], foreL: [-0.12, 0, -0.16], legL: [0.02, 0, 0.08], legR: [0.02, 0, -0.06] }],
    ],
  },
  e_fold: { ...E, loop: true, keys: [[0, FOLD], [1, FOLD]], fn(Q, u, t, m) { const I = m.I, s = Math.sin(t * 1.5); add(Q, I.spine, 0.015 * s, 0.05 * Math.sin(t * 0.5)); add(Q, I.head, 0.03 * Math.sin(t * 0.9), 0.2 * Math.sin(t * 0.42)); add(Q, I.legR, 0, 0, 0); } },
  e_doze: {
    ...E, loop: true, keys: [[0, DOZE], [1, DOZE]],
    // 고개가 서서히 떨어지다가 화들짝 들린다
    fn(Q, u, t, m) { const I = m.I, c = (t % 3.6) / 3.6, d = c < 0.78 ? sm(c / 0.78) : 1 - sm((c - 0.78) / 0.07), w = Math.sin(t * 0.9); add(Q, I.head, -0.3 + 0.52 * d, 0, 0.05 * w); add(Q, I.spine, -0.06 + 0.13 * d, 0, 0.05 * w); },
  },
  // 앉아 쉬기는 몸을 통째로 낮추는 앉은 자세(body.js 의 setSit)를 쓴다
  e_sit: { ...E, loop: true, sit: true, keys: [[0, REST], [1, REST]], fn(Q, u, t, m) { Q.set(m.sitEasy); const I = m.I, s = Math.sin(t * 1.4); add(Q, I.spine, 0.02 * s, 0.05 * Math.sin(t * 0.4)); add(Q, I.head, -0.06 + 0.03 * Math.sin(t * 0.7), 0.24 * Math.sin(t * 0.33)); } },

  // ---- 춤. t 는 서버 시각의 박자에 맞춰 시작하므로 함께 추면 저절로 맞는다. 한 장단 = BEAT 초
  // 덩실춤: 두 팔을 벌려 물결치고, 무릎을 굽신거리며 한 발씩 든다
  e_dance: {
    ...E, loop: true, dance: true, keys: [[0, REST], [1, REST]],
    fn(Q, u, t, m) {
      const I = m.I, c = (t / BEAT) * TAU, s = Math.sin(c), d = Math.sin(c - 0.55), e = Math.sin(c - 1.1), b = 0.5 - 0.5 * Math.cos(c * 2), a = Math.max(0, Math.sin(c + 0.3)), f = Math.max(0, -Math.sin(c + 0.3));
      add(Q, I.armR, -0.22, 0, -1.42 - 0.3 * s); add(Q, I.foreR, 0, 0, -0.34 - 0.42 * d); add(Q, I.handR, 0, 0, 0.35 - 0.55 * e);
      add(Q, I.armL, -0.22, 0, 1.42 - 0.3 * s); add(Q, I.foreL, 0, 0, 0.34 - 0.42 * d); add(Q, I.handL, 0, 0, -0.35 - 0.55 * e);
      add(Q, I.hips, 0, 0.14 * d, -0.07 * s); add(Q, I.spine, 0.04 + 0.05 * b, 0.12 * s, 0.15 * s); add(Q, I.head, -0.04, -0.08 * s, -0.14 * d);
      add(Q, I.legL, -0.16 - 0.16 * b - 0.52 * a, 0, 0.07); add(Q, I.shinL, 0.3 + 0.3 * b + 0.55 * a); add(Q, I.legR, -0.16 - 0.16 * b - 0.52 * f, 0, -0.07); add(Q, I.shinR, 0.3 + 0.3 * b + 0.55 * f);
    },
  },
  // 탈춤: 한 팔씩 크게 휘두르며 껑충 뛴다
  e_mask: {
    ...E, loop: true, dance: true, keys: [[0, REST], [1, REST]],
    fn(Q, u, t, m) {
      const I = m.I, c = (t / BEAT) * TAU, s = Math.sin(c), h = Math.abs(s) ** 0.8, side = s >= 0 ? 1 : 0, r = sm(0.5 + s * 0.9), l = 1 - r;
      // 뛰는 쪽의 팔은 위로 뿌리고, 반대 팔은 옆으로 접는다
      add(Q, I.armR, -0.35, 0, -1.0 - 1.55 * r); add(Q, I.foreR, -0.1, 0, -1.25 + 1.15 * r + 0.4 * Math.sin(c * 2)); add(Q, I.handR, 0, 0, -0.5 + 0.9 * r);
      add(Q, I.armL, -0.35, 0, 1.0 + 1.55 * l); add(Q, I.foreL, -0.1, 0, 1.25 - 1.15 * l - 0.4 * Math.sin(c * 2)); add(Q, I.handL, 0, 0, 0.5 - 0.9 * l);
      add(Q, I.legR, -0.2 - (side ? 1.05 * h : 0), 0, -0.1 - (side ? 0.2 * h : 0)); add(Q, I.shinR, 0.4 + (side ? 1.0 * h : -0.25 * h));
      add(Q, I.legL, -0.2 - (side ? 0 : 1.05 * h), 0, 0.1 + (side ? 0 : 0.2 * h)); add(Q, I.shinL, 0.4 + (side ? -0.25 * h : 1.0 * h));
      add(Q, I.spine, 0.12 - 0.16 * h, 0.22 * s, -0.12 * s); add(Q, I.head, -0.1 * h, -0.2 * s, 0.16 * s);
      Q[m.rig.PY] += 0.13 * h;
    },
  },
  // 빙글춤: 팔을 벌리고 옷자락을 날리며 돈다. 두 장단에 한 바퀴
  e_spin: {
    ...E, loop: true, dance: true, keys: [[0, REST], [1, REST]],
    fn(Q, u, t, m) {
      const I = m.I, c = (t / BEAT) * TAU, s = Math.sin(c), b = 0.5 - 0.5 * Math.cos(c * 2), w = 0.5 + 0.5 * Math.sin(c * 0.5);
      add(Q, I.armR, -0.15, 0, -1.55 - 0.7 * w); add(Q, I.foreR, 0, 0, -0.25 - 0.2 * s); add(Q, I.handR, 0, 0, 0.3 - 0.4 * s);
      add(Q, I.armL, -0.15, 0, 2.2 - 0.7 * w); add(Q, I.foreL, 0, 0, 0.25 - 0.2 * s); add(Q, I.handL, 0, 0, -0.3 - 0.4 * s);
      add(Q, I.spine, -0.08, 0, 0.12 * Math.sin(c * 0.5)); add(Q, I.head, -0.1, 0, 0.14 * Math.sin(c * 0.5 + 0.6));
      const a = Math.max(0, s), f = Math.max(0, -s); add(Q, I.legL, -0.12 - 0.3 * a, 0, 0.1); add(Q, I.shinL, 0.2 + 0.55 * a); add(Q, I.legR, -0.12 - 0.3 * f, 0, -0.1); add(Q, I.shinR, 0.2 + 0.55 * f);
      Q[m.rig.PY] += 0.035 * b; Q[m.rig.SPIN] = -c * 0.5;
    },
  },

  // ---- 사진용 자세(사진 찍기에서만 고른다)
  p_back: { ...E, loop: true, keys: [[0, { spine: [-0.06, 0.1, 0], head: [-0.05, -0.18, 0], armR: [0.42, 0, -0.16], foreR: [-0.72, 1.2, 0], armL: [0.42, 0, 0.16], foreL: [-0.72, -1.2, 0], legL: [0.04, 0, 0.05], legR: [-0.08, 0, -0.06], shinR: [0.08, 0, 0] }], [1, { spine: [-0.06, 0.1, 0], head: [-0.05, -0.18, 0], armR: [0.42, 0, -0.16], foreR: [-0.72, 1.2, 0], armL: [0.42, 0, 0.16], foreL: [-0.72, -1.2, 0], legL: [0.04, 0, 0.05], legR: [-0.08, 0, -0.06], shinR: [0.08, 0, 0] }]] },
  p_hip: { ...E, loop: true, open: false, keys: [[0, { hips: [0, 0, -0.08], spine: [-0.04, -0.12, 0.12], head: [-0.03, 0.1, 0.1], armR: [0.28, 0, -0.78], foreR: [-1.55, 1.05, 0], armL: [0.02, 0, 0.12], foreL: [-0.25, 0, 0], legL: [0.02, 0, 0.14], legR: [-0.1, 0, -0.02], shinR: [0.18, 0, 0] }], [1, { hips: [0, 0, -0.08], spine: [-0.04, -0.12, 0.12], head: [-0.03, 0.1, 0.1], armR: [0.28, 0, -0.78], foreR: [-1.55, 1.05, 0], armL: [0.02, 0, 0.12], foreL: [-0.25, 0, 0], legL: [0.02, 0, 0.14], legR: [-0.1, 0, -0.02], shinR: [0.18, 0, 0] }]] },
  p_chin: { ...E, loop: true, keys: [[0, { spine: [0.02, 0.08, -0.05], head: [0.02, -0.1, -0.14], armR: [-0.95, 0.42, -0.02], foreR: [-2.0, 0.2, 0], armL: [-0.42, -0.45, 0.06], foreL: [-1.45, -0.85, 0], legL: [0.04, 0, 0.05], legR: [-0.1, 0, -0.04], shinR: [0.14, 0, 0] }], [1, { spine: [0.02, 0.08, -0.05], head: [0.02, -0.1, -0.14], armR: [-0.95, 0.42, -0.02], foreR: [-2.0, 0.2, 0], armL: [-0.42, -0.45, 0.06], foreL: [-1.45, -0.85, 0], legL: [0.04, 0, 0.05], legR: [-0.1, 0, -0.04], shinR: [0.14, 0, 0] }]] },
  p_v: { ...E, loop: true, open: 'V', keys: [[0, { hips: [0, 0, 0.05], spine: [-0.03, 0.06, -0.08], head: [-0.03, -0.04, -0.14], armR: [-0.95, -0.1, -0.5], foreR: [-2.05, -0.1, 0], handR: [0.02, 0, -0.14], armL: [0.28, 0, 0.78], foreL: [-1.55, -1.05, 0], legL: [-0.1, 0, 0.02], shinL: [0.18, 0, 0], legR: [0.02, 0, -0.12] }], [1, { hips: [0, 0, 0.05], spine: [-0.03, 0.06, -0.08], head: [-0.03, -0.04, -0.14], armR: [-0.95, -0.1, -0.5], foreR: [-2.05, -0.1, 0], handR: [0.02, 0, -0.14], armL: [0.28, 0, 0.78], foreL: [-1.55, -1.05, 0], legL: [-0.1, 0, 0.02], shinL: [0.18, 0, 0], legR: [0.02, 0, -0.12] }]] },
  p_jump: { ...E, loop: true, keys: [[0, { root: [0, 0.42, 0], spine: [-0.18, 0, 0.05], head: [-0.16, 0, 0.08], armR: [-0.3, 0, -2.5], foreR: [-0.2, 0, -0.2], armL: [-0.1, 0, 1.9], foreL: [0, 0, 0.35], legL: [0.32, 0, 0.12], shinL: [1.5, 0, 0], legR: [-0.55, 0, -0.14], shinR: [1.15, 0, 0] }], [1, { root: [0, 0.42, 0], spine: [-0.18, 0, 0.05], head: [-0.16, 0, 0.08], armR: [-0.3, 0, -2.5], foreR: [-0.2, 0, -0.2], armL: [-0.1, 0, 1.9], foreL: [0, 0, 0.35], legL: [0.32, 0, 0.12], shinL: [1.5, 0, 0], legR: [-0.55, 0, -0.14], shinR: [1.15, 0, 0] }]] },
};
