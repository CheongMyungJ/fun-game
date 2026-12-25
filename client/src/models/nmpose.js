// 도깨비 밤장의 몸짓: 샅바 잡기, 메다꽂혀 눕기, 장구 치기. 각도의 뜻은 character.js 의 ACTIONS 와 같다
//   샅바 잡기는 m.nm 으로 움직인다 { lean 앞으로 숙임, knee 무릎, arm 팔을 끌어당김, head 고개, air 발이 뜬 정도, leg 가까운 다리가 들린 정도, tw 몸통 비틀기, up 두 팔로 번쩍 든 정도 }
const E = { calm: true, hideWeapon: true, emote: true, open: true };
const add = (Q, i, x, y = 0, z = 0) => { Q[i * 3] += x; Q[i * 3 + 1] += y; Q[i * 3 + 2] += z; };
// 허리를 숙이고 상대의 샅바를 쥔 채 어깨를 맞댄다. 왼발이 앞
const HOLD = { hips: [0.34, 0, 0], spine: [0.42, 0.06, 0.03], head: [-0.4, 0.1, 0.06], armR: [-1.08, 0.16, -0.12], foreR: [-0.62, 0.34, 0], armL: [-1.02, -0.16, 0.12], foreL: [-0.7, -0.34, 0], legL: [-0.98, 0.1, 0.12], shinL: [0.86, 0, 0], legR: [-0.02, -0.12, -0.14], shinR: [0.5, 0, 0] };
const LIE = { hips: [0, 0, 0], spine: [-0.06, 0.08, 0], head: [0.16, 0.3, 0], armR: [-0.4, 0.1, -1.5], foreR: [-0.5, 0, -0.2], armL: [-0.3, -0.1, 1.7], foreL: [-0.4, 0, 0.3], legL: [-0.7, 0.2, 0.26], shinL: [1.0, 0, 0], legR: [-0.24, -0.2, -0.3], shinR: [0.4, 0, 0] };
const REST = { spine: [0, 0, 0] }, NONE = { lean: 0, knee: 0, arm: 0, head: 0, air: 0, leg: 0, tw: 0, up: 0 };
const REEL = { hips: [0, -0.12, 0], spine: [-0.08, 0.1, 0], head: [-0.36, 0, 0], armR: [-0.86, 0.3, -0.04], foreR: [-1.05, 0.5, 0], armL: [-0.98, -0.28, 0.06], foreL: [-1.0, -0.52, 0], legL: [-0.2, 0.1, 0.1], shinL: [0.22, 0, 0], legR: [0.14, -0.16, -0.12], shinR: [0.14, 0, 0] };
const SAND = { hips: [0.34, 0, 0], spine: [0.42, 0, 0], head: [-0.1, 0, 0], armR: [-1.05, 0.22, 0.04], foreR: [-0.55, 0.2, 0], armL: [-1.05, -0.22, -0.04], foreL: [-0.55, -0.2, 0], legL: [-1.76, 0.12, 0.12], shinL: [2.96, 0, 0], legR: [-1.76, -0.12, -0.12], shinR: [2.96, 0, 0] };
const GLIDE = { hips: [1.18, 0, 0], spine: [0.08, 0, 0], head: [-0.92, 0, 0], armR: [-0.5, 0, -1.62], foreR: [-0.1, 0, 0], armL: [-0.5, 0, 1.62], foreL: [-0.1, 0, 0], legL: [0.1, 0, 0.12], shinL: [0.24, 0, 0], legR: [0.06, 0, -0.12], shinR: [0.36, 0, 0] };
export const NM_ACTIONS = {
  n_hold: {
    ...E, loop: true, keys: [[0, HOLD], [1, HOLD]],
    fn(Q, u, t, m) {
      const I = m.I, N = m.nm || NONE, b = Math.sin(t * 2.7 + (m.nmPh || 0)), l = N.lean, a = N.air, k = N.knee * (1 - a), w = Math.sin(t * 15) * a;
      add(Q, I.hips, l * 0.34, N.tw * 0.3); add(Q, I.spine, l * 0.42 + 0.025 * b, N.tw * 0.5, 0.02 * b); add(Q, I.head, -l * 0.42 + N.head, -N.tw * 0.4);
      // 다리는 숙인 만큼 되돌려 땅에 심는다
      add(Q, I.legL, -l * 0.34 - k * 0.52 + a * 0.6 + 0.32 * w - N.leg * 0.72, 0, N.leg * 0.12); add(Q, I.shinL, k * 0.98 - a * 0.36 + Math.max(0, w) * 0.4 + N.leg * 0.7);
      add(Q, I.legR, -l * 0.34 - k * 0.44 - a * 0.2 - 0.32 * w); add(Q, I.shinR, k * 0.86 + Math.max(0, -w) * 0.4);
      for (const [n, s] of [['L', 1], ['R', -1]]) { add(Q, I['arm' + n], -l * 0.4 - N.arm * 0.35 - (N.up || 0) * 1.75, 0, s * 0.04 * b); add(Q, I['fore' + n], N.arm * 0.42 - Math.max(0, -l) * 0.1 + (N.up || 0) * 0.45); }
    },
  },
  // 연 날리기: 고개를 들고 두 손으로 얼레를 감는다. m.pull = 줄이 팽팽한 정도
  k_kite: {
    ...E, loop: true, keys: [[0, REEL], [1, REEL]],
    fn(Q, u, t, m) { const I = m.I, p = m.pull ?? 0.5, w = t * (5 + p * 6), b = Math.sin(t * 1.6); add(Q, I.hips, -0.05 * p); add(Q, I.spine, -0.1 * p + 0.03 * b, 0.05 * Math.sin(t * 0.9), 0.04 * b); add(Q, I.head, 0.05 * b, 0.1 * Math.sin(t * 0.6)); add(Q, I.armR, 0.1 * Math.sin(w) - 0.16 * p, 0, 0.05 * Math.cos(w)); add(Q, I.foreR, 0.16 * Math.cos(w)); add(Q, I.armL, -0.1 * p + 0.03 * b); add(Q, I.legR, 0.1 * p); },
  },
  // 모래성: 무릎을 꿇고 두 손으로 모래를 다진다
  k_sand: { ...E, loop: true, keys: [[0, SAND], [1, SAND]], fn(Q, u, t, m) { const I = m.I, s = Math.sin(t * 6.4); add(Q, I.armR, 0.22 * s); add(Q, I.armL, -0.22 * s); add(Q, I.foreR, -0.2 * s); add(Q, I.foreL, 0.2 * s); add(Q, I.spine, 0.03 * s, 0.05 * s); } },
  // 바람을 탄다: 두 팔을 벌리고 엎드려 난다
  w_glide: {
    ...E, noGround: true, keys: [[0.03, { ...GLIDE, hips: [0.1, 0, 0], legL: [-0.9, 0, 0.05], shinL: [1.3, 0, 0], legR: [-0.2, 0, -0.05], shinR: [0.9, 0, 0] }, 'out'], [0.12, GLIDE], [0.86, GLIDE], [0.96, { spine: [0.1, 0, 0], armR: [-0.3, 0, -1.5], armL: [-0.3, 0, 1.5], legL: [-0.6, 0, 0.1], shinL: [0.7, 0, 0], legR: [-0.3, 0, -0.1], shinR: [0.6, 0, 0] }]],
    fn(Q, u, t, m) { const I = m.I, k = u < 0.12 ? u / 0.12 : u > 0.9 ? (1 - u) / 0.1 : 1, s = Math.sin(t * 2.1) * k, f = Math.sin(t * 17) * k; add(Q, I.hips, 0, 0, 0.16 * s); add(Q, I.armR, 0.03 * f, 0, 0.1 * s); add(Q, I.armL, -0.03 * f, 0, 0.1 * s); add(Q, I.legL, 0.08 * Math.sin(t * 5) * k); add(Q, I.legR, -0.08 * Math.sin(t * 5) * k); },
  },
  n_lie: { ...E, loop: true, noGround: true, keys: [[0, LIE], [1, LIE]], fn(Q, u, t, m) { const I = m.I, s = Math.sin(t * 1.9); add(Q, I.spine, 0.03 * s); add(Q, I.head, 0.04 * s, 0.1 * Math.sin(t * 0.8)); add(Q, I.legL, 0.05 * s); } },
  // 장구: 책상다리로 앉아 왼손은 손바닥으로 쿵, 오른손은 채로 덕. m.dr = [왼손, 오른손] 이 1 에서 0 으로 잦아든다
  n_drum: {
    ...E, loop: true, sit: true, keys: [[0, REST], [1, REST]],
    fn(Q, u, t, m) {
      Q.set(m.sitEasy); const I = m.I, [l, r] = m.dr || [0, 0], g = m.groove || 0, c = Math.sin(t * 4.2 + (m.nmPh || 0)), up = (k) => (k > 0.72 ? (1 - k) / 0.28 : k / 0.72);
      Q[I.armL * 3] = -0.62 + 0.24 * l; Q[I.armL * 3 + 1] = -0.1; Q[I.armL * 3 + 2] = 0.62 - 0.3 * l; Q[I.foreL * 3] = -0.92 + 0.28 * l; Q[I.foreL * 3 + 1] = -0.5 - 0.5 * l; Q[I.foreL * 3 + 2] = 0; Q[I.handL * 3] = -0.2 - 0.5 * up(l);
      Q[I.armR * 3] = -0.66 + 0.2 * r; Q[I.armR * 3 + 1] = 0.1; Q[I.armR * 3 + 2] = -0.62 + 0.26 * r; Q[I.foreR * 3] = -1.0 + 0.36 * r; Q[I.foreR * 3 + 1] = 0.5 + 0.42 * r; Q[I.foreR * 3 + 2] = 0; Q[I.handR * 3] = -0.3 - 0.6 * up(r);
      add(Q, I.spine, 0.05 + 0.03 * (l + r), 0.07 * (r - l) + 0.05 * c * g, 0.07 * c * g); add(Q, I.head, 0.05 + 0.05 * (l + r), -0.05 * c * g, 0.1 * c * g);
    },
  },
  // 샅바를 고쳐 매고 허리춤을 탁 친다(차례를 기다리는 씨름꾼)
  n_ready: { ...E, open: false, keys: [[0.2, { spine: [0.1, 0, 0], head: [0.12, 0, 0], armR: [-0.3, 0.2, -0.3], foreR: [-1.5, 0.9, 0], armL: [-0.3, -0.2, 0.3], foreL: [-1.5, -0.9, 0], legL: [-0.3, 0, 0.2], shinL: [0.5, 0, 0], legR: [-0.3, 0, -0.2], shinR: [0.5, 0, 0] }], [0.45, { spine: [-0.16, 0, 0], head: [-0.2, 0, 0], armR: [-0.2, 0, -1.3], foreR: [0, 0, -1.7], armL: [-0.2, 0, 1.3], foreL: [0, 0, 1.7], legL: [-0.1, 0, 0.26], shinL: [0.12, 0, 0], legR: [-0.1, 0, -0.26], shinR: [0.12, 0, 0] }, 'snap'], [0.8, { spine: [-0.14, 0, 0], head: [-0.16, 0, 0], armR: [-0.2, 0, -1.3], foreR: [0, 0, -1.75], armL: [-0.2, 0, 1.3], foreL: [0, 0, 1.75], legL: [-0.1, 0, 0.26], shinL: [0.12, 0, 0], legR: [-0.1, 0, -0.26], shinR: [0.12, 0, 0] }]] },
};
