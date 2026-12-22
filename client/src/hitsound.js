// 타격음 합성: 한 방의 소리를 여러 겹으로 미리 구워 둔다. (순수 계산이라 시험할 수 있다)
//   click 부딪는 순간의 '딱'   body 음높이가 뚝 떨어지는 몸통(북소리)   noise 살·바람·부스러짐   modes 쇠·나무·돌의 울림   grit 뼈 으스러지는 잔 알갱이
// 폰 스피커는 200Hz 아래를 거의 못 내므로, 몸통을 눌러(drive) 배음을 만들어 작은 스피커에서도 묵직하게 들리게 한다.
const TAU = Math.PI * 2;

// 2차 필터(RBJ). type: 'lp' | 'hp' | 'bp'
function biquad(type, f, q, sr) {
  const w = (TAU * Math.min(f, sr * 0.45)) / sr, c = Math.cos(w), a = Math.sin(w) / (2 * q), a0 = 1 + a;
  const b = type === 'lp' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : type === 'hp' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [a, 0, -a];
  return [b[0] / a0, b[1] / a0, b[2] / a0, (-2 * c) / a0, (1 - a) / a0];
}

// 소리 한 벌을 굽는다. sp: 아래 SOUNDS 의 값, v: 음높이 배율, rnd: 난수
export function bake(sp, sr, rnd = Math.random, v = 1) {
  const n = Math.ceil(sp.len * sr), out = new Float32Array(n);
  const at = (d) => Math.round((d || 0) * sr);

  for (const b of sp.body || []) {
    const s0 = at(b.at), dr = b.drive || 1, k = 1 / Math.tanh(dr);
    const ke = Math.exp(-1 / sr / b.tau), kd = Math.exp(-1 / sr / b.drop), w1 = (TAU * v * b.f1) / sr, w0 = (TAU * v * (b.f0 - b.f1)) / sr, up = 1 / (0.0012 * sr);
    let ph = 0, e = b.g * k, d = 1;
    for (let i = s0; i < n && e > 0.0008; i++) {
      ph += w1 + w0 * d; d *= kd; e *= ke;
      const x = Math.sin(ph) * dr, a = Math.min(1, (i - s0) * up);
      out[i] += (x > 3 ? 1 : x < -3 ? -1 : (x * (27 + x * x)) / (27 + 9 * x * x)) * e * a;      // tanh 어림
    }
  }
  for (const m of sp.noise || []) {
    const s0 = at(m.at), end = Math.min(n, s0 + Math.ceil(m.tau * 7.5 * sr));
    const ke = Math.exp(-1 / sr / m.tau), up = 1 / ((m.rise || 0.0006) * sr);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, c = null, e = m.g;
    for (let i = s0; i < end; i++) {
      const t = (i - s0) / sr;
      // 쓸려 내려가는 필터는 64표본마다 다시 계산한다
      if (!c || (m.f1 && (i - s0) % 64 === 0)) c = biquad(m.type, v * (m.f1 ? m.f1 + (m.f - m.f1) * Math.exp(-t / (m.sweep || m.tau)) : m.f), m.q || 0.8, sr);
      const x = rnd() * 2 - 1, y = c[0] * x + c[1] * x1 + c[2] * x2 - c[3] * y1 - c[4] * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      e *= ke;
      out[i] += y * e * Math.min(1, (i - s0) * up);
    }
  }
  for (const m of sp.modes || []) {
    const s0 = at(m.at), w = (TAU * m.f * v * (1 + (rnd() - 0.5) * 0.03)) / sr, ph = rnd() * TAU, end = Math.min(n, s0 + Math.ceil(m.tau * 7 * sr));
    const ke = Math.exp(-1 / sr / m.tau), up = 1 / (0.0008 * sr);
    for (let i = s0, e = m.g; i < end; i++) { e *= ke; out[i] += Math.sin(ph + w * (i - s0)) * e * Math.min(1, (i - s0) * up); }
  }
  // 잔 알갱이: 아주 짧은 소음 조각을 흩뿌린다
  if (sp.grit) {
    const { n: cnt, over, g, f = 2600 } = sp.grit;
    for (let k = 0; k < cnt; k++) {
      const s0 = at((sp.grit.at || 0) + over * Math.pow(rnd(), 1.4)), tau = 0.0016 + rnd() * 0.004, c = biquad('bp', f * (0.5 + rnd()) * v, 1.2, sr), gg = g * (0.4 + rnd() * 0.6);
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = s0; i < Math.min(n, s0 + tau * 7 * sr); i++) {
        const x = rnd() * 2 - 1, y = c[0] * x + c[1] * x1 + c[2] * x2 - c[3] * y1 - c[4] * y2;
        x2 = x1; x1 = x; y2 = y1; y1 = y;
        out[i] += y * gg * Math.exp(-(i - s0) / sr / tau);
      }
    }
  }
  if (sp.click) for (let i = 0; i < Math.min(n, 0.004 * sr); i++) out[i] += (rnd() * 2 - 1) * sp.click * Math.exp(-i / sr / 0.0007);

  // 가장 큰 곳을 맞추고 살짝 눌러 단단하게, 끝은 부드럽게 닫는다
  let mx = 1e-6;
  for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(out[i]));
  const hard = sp.hard || 1.6, k = hard / mx, z = (sp.peak || 0.9) / Math.tanh(hard), fade = Math.min(n, Math.round(0.012 * sr));
  for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * k) * z * (i > n - fade ? (n - i) / fade : 1);
  return out;
}

export const SOUNDS = {
  // ---- 무기가 몸에 닿는 소리
  // 칼: 얇게 가르는 소리 뒤에 묵직한 몸통
  cut: { len: 0.3, click: 0.9, hard: 1.9, body: [{ f0: 420, f1: 165, drop: 0.018, tau: 0.045, g: 0.62, drive: 2.6 }],
    noise: [{ type: 'bp', f: 6200, f1: 2400, q: 0.8, tau: 0.03, g: 2.6 }, { type: 'bp', f: 1500, q: 0.6, tau: 0.032, g: 2.2 }, { type: 'bp', f: 900, q: 0.8, tau: 0.075, g: 0.6, at: 0.006 }] },
  // 비수: 짧고 날카롭게
  stab: { len: 0.2, click: 1, hard: 1.8, body: [{ f0: 560, f1: 230, drop: 0.012, tau: 0.03, g: 0.55, drive: 2.4 }],
    noise: [{ type: 'bp', f: 7000, f1: 3400, q: 1, tau: 0.018, g: 3 }, { type: 'bp', f: 2100, q: 0.7, tau: 0.02, g: 1.9 }] },
  // 화살: 과녁에 박히는 '턱'
  arrow: { len: 0.24, click: 1, hard: 1.8, body: [{ f0: 560, f1: 210, drop: 0.012, tau: 0.036, g: 0.75, drive: 2.2 }],
    noise: [{ type: 'bp', f: 2300, q: 0.6, tau: 0.018, g: 2.6 }], modes: [{ f: 760, tau: 0.03, g: 0.42 }, { f: 1480, tau: 0.02, g: 0.3 }] },
  // 도술: 기운이 터지는 소리
  magic: { len: 0.36, click: 0.5, hard: 1.7, body: [{ f0: 460, f1: 140, drop: 0.03, tau: 0.07, g: 0.6, drive: 2 }],
    noise: [{ type: 'bp', f: 4200, f1: 900, q: 0.8, tau: 0.06, g: 2.4 }, { type: 'hp', f: 5200, tau: 0.035, g: 0.6 }],
    modes: [{ f: 1244, tau: 0.07, g: 0.2 }, { f: 1865, tau: 0.06, g: 0.16, at: 0.01 }, { f: 2794, tau: 0.05, g: 0.12, at: 0.02 }] },

  // ---- 세게 때릴 때 겹치는 소리
  heavy: { len: 0.5, click: 0.9, hard: 2.2, body: [{ f0: 300, f1: 84, drop: 0.026, tau: 0.11, g: 0.75, drive: 4 }, { f0: 720, f1: 260, drop: 0.016, tau: 0.045, g: 0.6, drive: 2 }],
    noise: [{ type: 'bp', f: 2600, f1: 500, q: 0.6, tau: 0.06, g: 3.2 }, { type: 'bp', f: 620, q: 0.7, tau: 0.13, g: 1, at: 0.006 }], grit: { n: 9, over: 0.05, g: 2.2, f: 2600, at: 0.003 } },
  // 치명타: 칼날이 우는 '챙' + 채찍 같은 파열
  crit: { len: 0.6, click: 1.2, hard: 1.8, peak: 0.85, body: [{ f0: 420, f1: 120, drop: 0.024, tau: 0.07, g: 0.5, drive: 3 }],
    noise: [{ type: 'bp', f: 3600, f1: 1900, q: 0.7, tau: 0.042, g: 3.2 }, { type: 'hp', f: 6000, tau: 0.03, g: 1 }],
    modes: [{ f: 2217, tau: 0.13, g: 0.36 }, { f: 3322, tau: 0.17, g: 0.3 }, { f: 4989, tau: 0.12, g: 0.2 }, { f: 6640, tau: 0.08, g: 0.12 }] },
  // 숨통을 끊는 한 방: 으스러지는 소리 + 긴 울림
  kill: { len: 0.7, click: 1, hard: 2.4, body: [{ f0: 320, f1: 74, drop: 0.036, tau: 0.15, g: 0.8, drive: 4.5 }, { f0: 820, f1: 290, drop: 0.016, tau: 0.055, g: 0.6, drive: 2.4 }],
    noise: [{ type: 'bp', f: 4200, f1: 520, q: 0.55, tau: 0.09, g: 3.6, sweep: 0.05 }, { type: 'bp', f: 760, q: 0.6, tau: 0.2, g: 0.8, at: 0.02 }], grit: { n: 16, over: 0.11, g: 2.6, f: 2300, at: 0.003 } },

  // ---- 맞은 몸의 재질
  stone: { len: 0.34, click: 1, hard: 1.6, peak: 0.7, noise: [{ type: 'bp', f: 2600, q: 1, tau: 0.03, g: 1 }], modes: [{ f: 1130, tau: 0.05, g: 0.5 }, { f: 1890, tau: 0.042, g: 0.4 }, { f: 3070, tau: 0.03, g: 0.3 }], grit: { n: 12, over: 0.16, g: 0.9, f: 3400, at: 0.02 } },
  wood: { len: 0.3, click: 0.7, hard: 1.6, peak: 0.75, body: [{ f0: 330, f1: 230, drop: 0.01, tau: 0.045, g: 0.7, drive: 1.6 }], modes: [{ f: 540, tau: 0.05, g: 0.6 }, { f: 1010, tau: 0.032, g: 0.45 }, { f: 1720, tau: 0.02, g: 0.3 }], grit: { n: 6, over: 0.07, g: 1, f: 2000, at: 0.006 } },
  scale: { len: 0.3, click: 0.6, hard: 1.5, peak: 0.55, noise: [{ type: 'bp', f: 4200, f1: 2600, q: 1.4, tau: 0.03, g: 1 }], modes: [{ f: 1950, tau: 0.06, g: 0.3 }, { f: 2650, tau: 0.07, g: 0.3 }, { f: 4120, tau: 0.06, g: 0.2 }] },

  // ---- 그 밖
  // 내가 맞음: 둔탁하게 눌린 소리
  hurt: { len: 0.42, click: 0.7, hard: 2.4, body: [{ f0: 280, f1: 100, drop: 0.026, tau: 0.085, g: 0.75, drive: 4 }, { f0: 520, f1: 300, drop: 0.02, tau: 0.05, g: 0.4, drive: 2 }], noise: [{ type: 'bp', f: 1300, f1: 420, q: 0.6, tau: 0.07, g: 3 }] },
  // 쓰러진 몸이 땅에 떨어짐
  bodyfall: { len: 0.42, hard: 1.8, peak: 0.8, body: [{ f0: 210, f1: 88, drop: 0.024, tau: 0.075, g: 0.7, drive: 3 }], noise: [{ type: 'bp', f: 800, f1: 320, q: 0.6, tau: 0.08, g: 2.4, rise: 0.003 }, { type: 'bp', f: 1900, q: 0.6, tau: 0.06, g: 0.6, at: 0.012 }] },
};
export const VARIANTS = 3;

// 정해진 씨앗의 난수(시험에서 같은 소리를 얻으려고)
export function seeded(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
