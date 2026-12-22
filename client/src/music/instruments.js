// 배경 음악의 악기: 소리 파일 없이 계산으로 한 음씩 구워 둔다. (순수 계산이라 일꾼 스레드와 시험에서 그대로 쓴다)
//   뜯는 줄(가야금, 베이스)  줄을 따라 도는 물결을 흉내낸다
//   피아노                   배음마다 따로 사그라드는 울림을 더한다
//   현악·합창·호른           배음을 조금씩 퍼뜨린 뒤 되돌려(역변환) 여럿이 함께 켜는 소리를 만든다. 끝과 처음이 이어져 끊김 없이 돈다
import { seeded } from '../hitsound.js';

export const SR = 32000;
const TAU = Math.PI * 2;
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// ---- 도구
function biquad(type, f, q) {
  const w = (TAU * Math.min(f, SR * 0.45)) / SR, c = Math.cos(w), a = Math.sin(w) / (2 * q), a0 = 1 + a;
  const b = type === 'lp' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : type === 'hp' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [a, 0, -a];
  return [b[0] / a0, b[1] / a0, b[2] / a0, (-2 * c) / a0, (1 - a) / a0];
}
function filter(x, type, f, q = 0.707) {
  const [b0, b1, b2, a1, a2] = biquad(type, f, q), y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  return y;
}
const noise = (n, rnd) => Float32Array.from({ length: n }, () => rnd() * 2 - 1);
function level(x, peak) {
  let m = 0;
  for (const v of x) m = Math.max(m, Math.abs(v));
  if (m > 0) for (let i = 0; i < x.length; i++) x[i] *= peak / m;
  return x;
}
function levelRms(x, rms) {
  let e = 0;
  for (const v of x) e += v * v;
  const k = rms / Math.sqrt(e / x.length || 1);
  for (let i = 0; i < x.length; i++) x[i] *= k;
  return x;
}
// 앞뒤를 부드럽게 여닫는다(초)
function fade(x, a, b) {
  const na = Math.round(a * SR), nb = Math.round(b * SR), n = x.length;
  for (let i = 0; i < na; i++) x[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / na);
  for (let i = 0; i < nb; i++) x[n - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / nb);
  return x;
}

// ---- 뜯는 줄: 줄 모양의 물결이 양 끝을 오가며 조금씩 무뎌지고 잦아든다
function pluck({ m, len, t60, damp, pick, soft, seed, body = [], knock = 0.1 }) {
  const rnd = seeded(seed), f = hz(m), n = Math.round(len * SR), out = new Float32Array(n), P = SR / f;
  // 되먹임 거르개(damp)가 늦추는 만큼 빼고, 남은 소수 자리는 올패스로 맞춰 음정을 지킨다
  const D = P - damp, N = Math.floor(D - 0.4), fr = D - N, c = (1 - fr) / (1 + fr), g = 10 ** ((-3 * P) / SR / t60);
  const line = new Float32Array(N);
  // 처음 물결: pick 자리에서 당겼다 놓은 줄 + 손끝의 거친 소리
  const w = Math.max(2, Math.round(N * pick));
  for (let i = 0; i < N; i++) line[i] = (i < w ? 1 : -w / (N - w)) + (rnd() * 2 - 1) * 0.12;
  const k = Math.exp((-TAU * soft) / SR);
  for (let r = 0; r < 2; r++) { let y = line[N - 1]; for (let i = 0; i < N; i++) { y = line[i] * (1 - k) + y * k; line[i] = y; } }
  let mean = 0;
  for (const v of line) mean += v / N;
  for (let i = 0; i < N; i++) line[i] -= mean;
  let p = 0, x1 = 0, ax = 0, ay = 0;
  for (let i = 0; i < n; i++) {
    const x = line[p], y = g * ((1 - damp) * x + damp * x1); x1 = x;
    ay = c * y + ax - c * ay; ax = y;
    line[p] = ay; out[i] = x;
    if (++p === N) p = 0;
  }
  // 울림통
  const res = new Float32Array(n);
  for (const [bf, q, bg] of body) { const y = filter(out, 'bp', bf, q); for (let i = 0; i < n; i++) res[i] += y[i] * bg; }
  const kn = filter(noise(Math.round(0.05 * SR), rnd), 'bp', 900, 0.8);
  for (let i = 0; i < n; i++) out[i] += res[i];
  level(out, 1);
  for (let i = 0; i < kn.length; i++) out[i] += kn[i] * knock * Math.exp(-i / SR / 0.006);
  return { data: level(fade(out, 0.0008, Math.min(0.4, len * 0.3)), 0.9), f };
}

// ---- 부드러운 피아노: 천을 덧댄 망치처럼 높은 배음을 눌러 둔다
function piano({ m, len, seed }) {
  const rnd = seeded(seed), f0 = hz(m), n = Math.round(len * SR), out = new Float32Array(n);
  const B = 0.00022 * 2 ** ((m - 48) / 14), base = 6.4 * 2 ** (-(m - 48) / 22);
  for (let h = 1; h <= 22; h++) {
    const f = f0 * h * Math.sqrt(1 + B * h * h);
    if (f > 9000) break;
    // 망치가 닿는 자리(1/8.3)의 배음이 비고, 위로 갈수록 여려진다
    const a = (Math.abs(Math.sin((Math.PI * h) / 8.3)) + 0.12) * h ** -0.72 / (1 + (f / 2100) ** 2);
    if (a < 0.0006) continue;
    const slow = base / (1 + 0.24 * (h - 1)), fast = slow * 0.3;
    // 한 음에 줄 두 개: 아주 조금 어긋나 물결친다
    for (const [cents, ga] of [[-0.55, 0.55], [0.6, 0.45]]) {
      const w = (TAU * f * 2 ** (cents / 1200)) / SR, c = 2 * Math.cos(w), ph = rnd() * 0.6;
      let y1 = Math.sin(ph - w), y2 = Math.sin(ph - 2 * w), e1 = a * ga * 0.6, e2 = a * ga * 0.4;
      const k1 = Math.exp(-6.9 / SR / fast), k2 = Math.exp(-6.9 / SR / slow);
      for (let i = 0; i < n; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; out[i] += y * (e1 + e2); e1 *= k1; e2 *= k2; }
    }
  }
  level(out, 1);
  const th = filter(noise(Math.round(0.12 * SR), rnd), 'lp', 420, 0.8);
  for (let i = 0; i < th.length; i++) out[i] += th[i] * 0.22 * Math.exp(-i / SR / 0.018);
  return { data: level(fade(out, 0.0035, Math.min(0.6, len * 0.3)), 0.9), f: f0 };
}

// ---- 역변환: 주파수마다의 크기와 자리에서 소리를 얻는다. 크기는 2의 거듭제곱
function ifft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  const cs = new Float64Array(n / 2), sn = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) { cs[i] = Math.cos((TAU * i) / n); sn[i] = Math.sin((TAU * i) / n); }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, st = n / len;
    for (let i = 0; i < n; i += len) for (let k = 0, q = 0; k < h; k++, q += st) {
      const a = i + k, b = a + h, xr = re[b] * cs[q] - im[b] * sn[q], xi = re[b] * sn[q] + im[b] * cs[q];
      re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
    }
  }
}
// 배음을 퍼뜨린 소리. amp(h, f): 배음 크기, wide: 퍼지는 너비(센트), solo: 한 사람이 내는 또렷한 몫(0~1), air: [[주파수, 너비, 크기]] 숨소리
function spread({ m, size, seed, amp, wide = 40, solo = 0, air = [], top = 9000 }) {
  const rnd = seeded(seed), re = new Float64Array(size), im = new Float64Array(size), bin = SR / size, mag = new Float64Array(size / 2);
  const f0 = Math.round(hz(m) / bin) * bin;                          // 고리가 딱 맞물리는 음높이
  const bell = (f, sig, a) => { const s = sig / bin, c = f / bin, lo = Math.max(1, Math.floor(c - s * 4)), hi = Math.min(size / 2 - 1, Math.ceil(c + s * 4)); for (let i = lo; i <= hi; i++) mag[i] += (a / Math.sqrt(s)) * Math.exp(-(((i - c) / s) ** 2) / 2); };
  for (let h = 1; h * f0 < top; h++) {
    const a = amp(h, h * f0);
    if (a < 0.0004) continue;
    if (solo < 1) bell(h * f0, Math.max(bin * 0.8, h * f0 * (2 ** (wide / 1200) - 1) * h ** -0.15), a * (1 - solo));
    if (solo > 0) mag[Math.round((h * f0) / bin)] += a * solo * 1.6;
  }
  for (const [f, w, a] of air) bell(f, w, a);
  for (let i = 1; i < size / 2; i++) { const p = rnd() * TAU; re[i] = mag[i] * Math.cos(p); im[i] = mag[i] * Math.sin(p); }
  ifft(re, im);
  return { data: levelRms(Float32Array.from(re), 0.2), f: f0, loop: true };
}
const peak = (f, c, w, a) => a * Math.exp(-(((Math.log2(f / c)) / w) ** 2));

const string = (m, seed) => spread({ m, seed, size: 1 << 17, wide: 34, amp: (h, f) => (h ** -0.86 * (0.5 + peak(f, 330, 0.7, 0.6) + peak(f, 1150, 0.6, 0.5) + peak(f, 2700, 0.4, 0.25))) / (1 + (110 / f) ** 2) / (1 + (f / 4300) ** 3), top: 11000 });
const choir = (m, seed) => spread({ m, seed, size: 1 << 16, wide: 46, amp: (h, f) => h ** -0.7 * (0.1 + peak(f, 480, 0.55, 1) + peak(f, 850, 0.4, 0.5) + peak(f, 2700, 0.35, 0.09)), air: [[3000, 1100, 0.006]], top: 7000 });
const horn = (m, seed) => spread({ m, seed, size: 1 << 16, wide: 13, solo: 0.3, amp: (h, f) => h ** -0.4 * (0.3 + peak(f, 480, 0.9, 1)) / (1 + (120 / f) ** 2) / (1 + (f / 1700) ** 2.6), top: 7000 });
// 대금: 첫 배음이 굵고, 숨소리가 얇게 섞인다
const FLUTE = [0, 1, 0.5, 0.26, 0.1, 0.075, 0.03, 0.022, 0.01];
const flute = (m, seed) => { const f = hz(m); return spread({ m, seed, size: 1 << 15, solo: 1, amp: (h, q) => (FLUTE[h] || 0) * (1 + peak(q, 1300, 0.6, 0.5)), air: [[f, f * 0.09, 0.03], [f * 2, f * 0.16, 0.026], [f * 3.1, f * 0.5, 0.012], [3400, 1300, 0.007]], top: 8000 }); };

// ---- 북과 쇠
function drum({ len, f, drop = 0.5, dropT = 0.03, modes, tau, slap = [], drive = 1, seed }) {
  const rnd = seeded(seed), n = Math.round(len * SR), out = new Float32Array(n);
  for (const [r, a, k] of modes) {
    let ph = rnd() * 0.5;
    for (let i = 0; i < n; i++) { const t = i / SR; ph += (TAU * f * r * (1 + drop * Math.exp(-t / dropT))) / SR; out[i] += Math.sin(ph) * a * Math.exp(-t / (tau * k)); }
  }
  if (drive > 1) for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * drive) / Math.tanh(drive);
  for (const [type, sf, q, a, t] of slap) { const x = filter(noise(Math.min(n, Math.round(t * 8 * SR)), rnd), type, sf, q); for (let i = 0; i < x.length; i++) out[i] += x[i] * a * Math.exp(-i / SR / t); }
  return { data: level(fade(out, 0.0008, len * 0.25), 0.95), f: 0 };
}
const SKIN = [[1, 1, 1], [1.59, 0.55, 0.6], [2.14, 0.32, 0.45], [2.65, 0.2, 0.36], [3.16, 0.12, 0.3]];
const DRUMS = {
  // 큰북: 폰의 작은 스피커에서도 들리게 몸통을 눌러 배음을 만든다
  buk: () => drum({ len: 1.8, f: 74, drop: 0.55, dropT: 0.035, modes: [[1, 0.7, 0.8], [1.59, 0.7, 0.7], [2.14, 0.5, 0.55], [2.65, 0.34, 0.45], [3.16, 0.24, 0.4], [4.1, 0.14, 0.3]], tau: 0.28, drive: 2.6, slap: [['lp', 1600, 0.7, 0.6, 0.012], ['bp', 280, 0.8, 1.1, 0.06], ['bp', 620, 0.9, 0.4, 0.03]], seed: 11 }),
  // 중간 북
  tom: () => drum({ len: 1.1, f: 112, drop: 0.4, dropT: 0.028, modes: SKIN, tau: 0.2, drive: 2.2, slap: [['lp', 2400, 0.7, 0.5, 0.009], ['bp', 480, 0.8, 0.8, 0.035]], seed: 12 }),
  // 장구 북편(쿵), 채편(덕)
  kung: () => drum({ len: 0.8, f: 128, drop: 0.22, dropT: 0.03, modes: [[1, 1, 1], [1.52, 0.4, 0.6], [2.1, 0.18, 0.4]], tau: 0.15, drive: 1.8, slap: [['lp', 1300, 0.8, 0.35, 0.01], ['bp', 340, 0.9, 0.4, 0.03]], seed: 13 }),
  deok: () => drum({ len: 0.35, f: 415, drop: 0.1, dropT: 0.01, modes: [[1, 0.7, 1], [1.62, 0.5, 0.8], [2.4, 0.3, 0.5]], tau: 0.045, slap: [['bp', 2100, 0.7, 0.9, 0.012], ['hp', 4200, 0.7, 0.15, 0.008]], seed: 14 }),
  // 북 테를 치는 나무 소리
  rim: () => drum({ len: 0.25, f: 820, drop: 0, modes: [[1, 1, 1], [1.47, 0.6, 0.7], [2.7, 0.25, 0.5]], tau: 0.022, slap: [['bp', 2800, 1, 0.5, 0.005]], seed: 15 }),
  // 작은 알갱이가 든 흔들이
  shake: () => { const rnd = seeded(16), n = Math.round(0.16 * SR), x = filter(filter(noise(n, rnd), 'hp', 4200), 'lp', 9500); for (let i = 0; i < n; i++) { const t = i / SR; x[i] *= t < 0.03 ? (t / 0.03) ** 2 : Math.exp(-(t - 0.03) / 0.028); } return { data: level(x, 0.8), f: 0 }; },
  // 대금을 불기 시작할 때 새는 숨
  breath: () => { const rnd = seeded(18), n = Math.round(0.4 * SR), x = noise(n, rnd), a = filter(x, 'bp', 1174, 1.6), b = filter(x, 'bp', 3300, 0.8), out = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / SR; out[i] = (a[i] + b[i] * 0.45) * (t < 0.025 ? t / 0.025 : Math.exp(-(t - 0.025) / 0.06)); } return { data: level(fade(out, 0.002, 0.1), 0.8), f: hz(74) }; },
  // 차오르는 바라: 부풀었다가 가라앉는다
  swell: () => { const rnd = seeded(17), n = Math.round(4.2 * SR), a = filter(noise(n, rnd), 'bp', 3300, 0.6), b = filter(noise(n, rnd), 'bp', 6200, 0.8), out = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / SR, e = t < 2 ? (t / 2) ** 3 : Math.exp(-(t - 2) / 0.6); out[i] = (a[i] * 0.8 + b[i] * 0.5 * e) * e; } return { data: level(fade(out, 0.01, 0.4), 0.8), f: 0 }; },
};
// 풍경: 맑은 쇳소리
function bell({ m, seed }) {
  const rnd = seeded(seed), f = hz(m), n = Math.round(3.4 * SR), out = new Float32Array(n);
  for (const [r, a, t] of [[1, 1, 1.1], [2.005, 0.22, 0.8], [2.76, 0.42, 0.55], [5.4, 0.16, 0.22], [8.9, 0.05, 0.1]]) {
    if (f * r > SR * 0.42) continue;
    for (const d of [-0.7, 0.7]) { const w = (TAU * (f * r + d)) / SR, ph = rnd() * TAU; for (let i = 0; i < n; i++) out[i] += Math.sin(ph + w * i) * a * 0.5 * Math.exp(-i / SR / t); }
  }
  return { data: level(fade(out, 0.002, 0.8), 0.85), f };
}

// ---- 울림: 넓은 전각에서 소리가 사그라드는 모양(왼쪽, 오른쪽)
export function room(sr, sec = 2.6) {
  const n = Math.round(sec * sr), chans = [];
  for (let c = 0; c < 2; c++) {
    const rnd = seeded(101 + c * 7), out = new Float32Array(n);
    // 높은 소리일수록 빨리 사라진다: 한 겹 거르개의 문턱을 시간에 따라 낮춘다
    let lo = 0, lo2 = 0, hp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, k = 1 - Math.exp((-TAU * (900 + 5600 * Math.exp(-t / 0.55))) / sr), x = rnd() * 2 - 1;
      lo += (x - lo) * k; lo2 += (lo - lo2) * k; hp += (lo2 - hp) * (1 - Math.exp((-TAU * 170) / sr));
      out[i] = (lo2 - hp) * Math.min(1, t / 0.035) ** 1.5 * Math.exp((-6.9 * t) / (sec * 0.92));
    }
    // 가까운 벽에서 먼저 돌아오는 소리
    for (const [t, a] of c ? [[0.0143, 0.5], [0.0271, -0.36], [0.0437, 0.3], [0.0613, -0.2]] : [[0.0117, 0.5], [0.0233, 0.38], [0.0391, -0.3], [0.0571, 0.22]]) { const at = Math.round(t * sr); for (let i = 0; i < 24; i++) out[at + i] += a * 0.16 * Math.exp(-i / 5); }
    let e = 0;
    for (const v of out) e += v * v;
    const g = 1 / Math.sqrt(e);
    for (let i = 0; i < n; i++) out[i] *= g;
    chans.push(out);
  }
  return chans;
}

// ---- 악기 목록: 음 몇 개만 굽고 사이 음은 빠르기를 바꿔 낸다
const each = (list, make) => list.map((m, i) => ({ m, make: () => make(m, i) }));
const GAYA = [[210, 3, 0.5], [430, 4, 0.55], [760, 5, 0.3], [1500, 3, 0.18]];
export const BANK = {
  piano: each([33, 40, 46, 52, 57, 62, 67, 72, 77, 82, 88], (m, i) => piano({ m, len: m < 50 ? 4.2 : m < 70 ? 3.6 : 2.6, seed: 200 + i })),
  gaya: each([45, 50, 55, 60, 64, 69, 74, 79, 84], (m, i) => pluck({ m, len: m < 60 ? 3 : m < 74 ? 2.5 : 1.8, t60: 5 * 2 ** (-(m - 45) / 28), damp: m < 66 ? 0.36 : 0.26, pick: 0.17, soft: 3800, seed: 300 + i, body: GAYA, knock: 0.16 })),
  bass: each([28, 34, 40, 46], (m, i) => pluck({ m, len: 1.9, t60: 2.4, damp: 0.5, pick: 0.28, soft: 650, seed: 400 + i, body: [[110, 1.5, 0.6], [240, 2, 0.4]], knock: 0.05 })),
  str: each([36, 41, 46, 51, 56, 61, 66, 71, 76, 81], (m, i) => string(m, 500 + i)),
  choir: each([48, 55, 62, 69, 76], (m, i) => choir(m, 600 + i)),
  horn: each([38, 45, 52, 59, 66], (m, i) => horn(m, 700 + i)),
  flute: each([57, 62, 67, 72, 77, 82, 87], (m, i) => flute(m, 800 + i)),
  bell: each([81, 90], (m, i) => bell({ m, seed: 900 + i })),
  ...Object.fromEntries(Object.entries(DRUMS).map(([k, make]) => [k, [{ m: k === 'breath' ? 74 : 0, make }]])),
};
// 느린 흔들림: 사람이 불고 켤 때의 고르지 않음(-1 … 1). 8초마다 되풀이된다
export function drift(sr = 8000, sec = 8, per = 5) {
  const rnd = seeded(71), n = sr * sec, k = sec * per, p = Array.from({ length: k }, () => rnd() * 2 - 1), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / n) * k, a = Math.floor(x), f = x - a, s = f * f * (3 - 2 * f); out[i] = p[a] * (1 - s) + p[(a + 1) % k] * s; }
  return out;
}
