// 빠진 수레를 뒤에서 미는 몸짓. 각도의 뜻은 character.js 의 ACTIONS 와 같다
const E = { calm: true, hideWeapon: true, emote: true, open: true };
const add = (Q, i, x, y = 0, z = 0) => { Q[i * 3] += x; Q[i * 3 + 1] += y; Q[i * 3 + 2] += z; };
// 두 손을 수레 뒤에 대고 몸을 기울인다. 왼발이 앞
const LEAN = { hips: [0.42, 0, 0], spine: [0.2, 0, 0], head: [-0.42, 0, 0], armR: [-1.72, 0.1, -0.06], foreR: [-0.5, 0.1, 0], handR: [-0.7, 0, 0], armL: [-1.72, -0.1, 0.06], foreL: [-0.5, -0.1, 0], handL: [-0.7, 0, 0], legL: [-1.1, 0.04, 0.08], shinL: [0.86, 0, 0], legR: [0.16, -0.06, -0.08], shinR: [0.24, 0, 0] };
const PULL = { ...LEAN, hips: [0.3, 0, 0], spine: [0.1, 0, 0], armR: [-1.4, 0.16, -0.1], foreR: [-1.2, 0.2, 0], armL: [-1.4, -0.16, 0.1], foreL: [-1.2, -0.2, 0], legL: [-1.2, 0.04, 0.08], shinL: [1.3, 0, 0], legR: [-0.1, -0.06, -0.08], shinR: [0.7, 0, 0] };
const SHOVE = { ...LEAN, hips: [0.62, 0, 0], spine: [0.26, 0, 0], head: [-0.1, 0, 0], armR: [-1.9, 0.06, -0.04], foreR: [-0.1, 0, 0], armL: [-1.9, -0.06, 0.04], foreL: [-0.1, 0, 0], legL: [-1.0, 0.04, 0.08], shinL: [0.56, 0, 0], legR: [0.3, -0.06, -0.08], shinR: [0.02, 0, 0] };
export const VAN_ACTIONS = {
  v_lean: { ...E, loop: true, keys: [[0, LEAN], [1, LEAN]], fn(Q, u, t, m) { const I = m.I, s = Math.sin(t * 2.4); add(Q, I.spine, 0.03 * s); add(Q, I.head, -0.02 * s, 0.12 * Math.sin(t * 0.9)); add(Q, I.foreR, -0.05 * s); add(Q, I.foreL, -0.05 * s); } },
  v_heave: { ...E, keys: [[0.2, PULL, 'out'], [0.46, SHOVE, 'out'], [0.8, SHOVE], [1, LEAN]], fn(Q, u, t, m) { const k = u > 0.42 && u < 0.85 ? 1 : 0, s = Math.sin(t * 46) * 0.018 * k; add(Q, m.I.armR, s); add(Q, m.I.armL, -s); add(Q, m.I.spine, s); } },
};
