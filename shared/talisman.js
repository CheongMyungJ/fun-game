// 부적: 손가락으로 그은 획을 알아보고 얼마나 잘 그렸는지 매긴다. 화면과 서버가 같은 셈을 쓴다(서버의 답이 옳다).
//   획은 0~255 정수 좌표를 이어 붙인 배열 [x0,y0,x1,y1,…]. y 는 아래로 자란다.
//   알아보는 법: 획을 고르게 다시 찍고 → 무늬마다 본보기와 겹쳐 어긋난 정도를 재고 → 꺾인 정도·감긴 바퀴 수로 거른다.
export const PATTERNS = {
  fire: { id: 'fire', name: '불꽃', shape: '세모', lv: 1, color: '#ff7a3c', col2: '#ffd27a', desc: '겨눈 적이 터지는 불길에 휩싸여 한동안 탄다.', how: '산봉우리처럼 세모를 한 번에 긋는다.' },
  bolt: { id: 'bolt', name: '벼락', shape: '꺾인 줄', lv: 1, color: '#8ab4ff', col2: '#eef4ff', desc: '벼락이 적에게서 적으로 옮겨 가며 잠시 굳게 한다.', how: '번개처럼 각지게 두 번 넘게 꺾는다.' },
  moon: { id: 'moon', name: '보름달', shape: '동그라미', lv: 8, color: '#ffe9a0', col2: '#fffbe6', desc: '달무리가 나와 곁의 동료를 감싸 덜 아프게 한다.', how: '동그라미를 그려 처음 자리에서 만난다.' },
  wave: { id: 'wave', name: '물결', shape: '너울', lv: 11, color: '#4fc6d8', col2: '#d8fbff', desc: '맑은 물이 상처를 씻고 몸에 걸린 것을 풀어 준다.', how: '둥글게 오르내리는 너울을 긋는다.' },
  whirl: { id: 'whirl', name: '소용돌이', shape: '달팽이', lv: 15, color: '#8ee0a0', col2: '#eafff0', desc: '바람이 둘레의 적을 한자리로 끌어모은다.', how: '안에서 밖으로, 또는 밖에서 안으로 두 바퀴 감는다.' },
  star: { id: 'star', name: '별', shape: '다섯 모', lv: 20, color: '#c9a6ff', col2: '#fff4c8', desc: '별똥별이 둘레의 적에게 쏟아진다.', how: '붓을 떼지 않고 다섯 모 별을 긋는다.' },
};
export const PATTERN_IDS = Object.keys(PATTERNS);
// 점수 → 등급. 1 엉성 2 좋음 3 훌륭함 4 신묘함
export const GRADES = [null, { name: '엉성함', at: 0, k: 0.7 }, { name: '좋음', at: 58, k: 1 }, { name: '훌륭함', at: 74, k: 1.3 }, { name: '신묘함', at: 87, k: 1.6 }];
export const gradeOf = (score) => (score >= GRADES[4].at ? 4 : score >= GRADES[3].at ? 3 : score >= GRADES[2].at ? 2 : 1);

export const INK = { max: 3, sec: 15 };                      // 먹: 한 장에 하나, sec 초마다 하나씩 찬다
export const DRAW = { sec: 5, near: 15, slow: 0.1, strong: 0.42, cut: 0.7, chain: 9, pts: 64 };      // 붓을 든 동안: 둘레의 적이 slow(정예·우두머리는 strong)배로 느려지고 받는 피해가 cut 만큼 준다. chain: 겹부적으로 이어지는 초

// 겹부적: 앞서 쓴 무늬 → 이어 쓴 무늬
export const CHAINS = {
  'whirl>fire': { id: 'firewind', name: '불바람', color: '#ff8a4a', desc: '끌어모은 자리에 불바람이 돌며 태운다.' },
  'wave>bolt': { id: 'wetbolt', name: '젖은 벼락', color: '#9fd0ff', desc: '젖은 적에게 벼락이 두 배로 번지고 오래 굳는다.' },
  'fire>wave': { id: 'steam', name: '김 서림', color: '#dfeaf0', desc: '뜨거운 김이 눈을 가려 적의 공격이 약해지고 더 아프게 맞는다.' },
  'moon>star': { id: 'milky', name: '은하수', color: '#d8c8ff', desc: '별이 곱절로 쏟아지고 그만큼 기운이 돌아온다.' },
  'whirl>bolt': { id: 'stormeye', name: '폭풍의 눈', color: '#a8e0ff', desc: '한자리에 모인 적을 벼락이 거듭 내리친다.' },
};
export const chainOf = (a, b) => CHAINS[a + '>' + b] || null;

// ---------------------------------------------------------------- 본보기
const TAU = Math.PI * 2;
const poly = (...p) => p;
const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const sine = (per, ph) => curve(40, (t) => [t * 2.2, 0.5 + 0.42 * Math.sin(t * TAU * per + ph)]);
const spiral = (turns, dir, a0 = 0) => curve(60, (t) => { const r = 0.08 + 0.92 * t, a = a0 + dir * t * TAU * turns; return [r * Math.cos(a), r * Math.sin(a)]; });
const starPts = Array.from({ length: 6 }, (_, i) => { const a = -Math.PI / 2 + (i * 2 * TAU) / 5; return [Math.cos(a), Math.sin(a)]; });
// closed: 어디서 시작해도 된다, free: 비스듬히 그려도 되는 각(라디안)
const SHAPES = {
  fire: { closed: true, free: 0.6, list: [poly([0.5, 0], [1, 0.9], [0, 0.9], [0.5, 0])] },
  moon: { closed: true, free: 0, list: [curve(48, (t) => [Math.cos(t * TAU), Math.sin(t * TAU)])] },
  star: { closed: true, free: 0.65, list: [starPts] },
  bolt: { free: 0.5, list: [
    poly([0.62, 0], [0.12, 0.52], [0.82, 0.48], [0.3, 1]), poly([0.38, 0], [0.88, 0.52], [0.18, 0.48], [0.7, 1]),
    poly([0, 0], [1, 0], [0, 1], [1, 1]), poly([1, 0], [0, 0], [1, 1], [0, 1]), poly([0, 1], [0, 0], [1, 1], [1, 0]), poly([0, 0], [0, 1], [1, 0], [1, 1]),
    ...[3, 4, 5, 6].flatMap((n) => [0, 1].flatMap((o) => { const p = Array.from({ length: n + 1 }, (_, i) => [i / n, (i + o) % 2]); return n > 3 ? [p, p.map(([x, y]) => [y, x])] : [p]; })),
  ] },
  wave: { free: 0.45, list: [2, 1.5, 2.5, 3, 1.25, 1.75, 2.25, 2.75, 3.5, 1].flatMap((n) => [sine(n, Math.PI), sine(n, 0), ...(n > 1 ? [sine(n, Math.PI / 2), sine(n, -Math.PI / 2)] : [])]) },
  whirl: { free: Math.PI, list: [2, 2.5, 3, 1.75].flatMap((n) => [spiral(n, 1), spiral(n, -1)]) },
};

const N = 48;
// 길이가 고르게 n 점으로
function resample(pts, n = N) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  if (!(len > 1e-6)) return null;
  const step = len / (n - 1), out = [pts[0].slice()];
  let acc = 0, a = pts[0];
  for (let i = 1; i < pts.length; i++) {
    let b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (acc + d >= step && out.length < n) {
      const k = (step - acc) / d; a = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      out.push(a); d = Math.hypot(b[0] - a[0], b[1] - a[1]); acc = 0;
    }
    acc += d; a = b;
  }
  while (out.length < n) out.push(pts[pts.length - 1].slice());
  return out;
}
const smooth = (p) => p.map((q, i) => (i && i < p.length - 1 ? [(p[i - 1][0] + q[0] * 2 + p[i + 1][0]) / 4, (p[i - 1][1] + q[1] * 2 + p[i + 1][1]) / 4] : q));
// 가로세로를 따로 1 에 맞춘다. 넓적한 정도(asp)는 따로 돌려준다
function fit(p) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of p) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const w = x1 - x0 || 1e-6, h = y1 - y0 || 1e-6;
  return { p: p.map(([x, y]) => [(x - x0) / w - 0.5, (y - y0) / h - 0.5]), asp: w / h };
}
const turn = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return p.map(([x, y]) => [x * c - y * s, x * s + y * c]); };
const gap = (a, b, off = 0, rev = false) => {
  let s = 0; const n = a.length, m = n - 1;
  for (let i = 0; i < n; i++) { const j = off ? (i + off) % m : i, q = b[rev ? m - j : j]; s += Math.hypot(a[i][0] - q[0], a[i][1] - q[1]); }
  return s / n;
};
const T = {};
for (const [k, s] of Object.entries(SHAPES)) T[k] = s.list.map((l) => fit(resample(l)));

// 꺾임: turns 감긴 바퀴(부호 있음), sharp 각진 정도(0~1), corners 모서리 수, open 처음과 끝이 떨어진 정도
export function strokeInfo(raw) {
  const p = smooth(smooth(resample(raw, 64) || [[0, 0], [0, 0]])), n = p.length, dir = [];
  for (let i = 1; i < n; i++) dir.push(Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]));
  const d = [0];
  for (let i = 1; i < dir.length; i++) { let a = dir[i] - dir[i - 1]; while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; d.push(a); }
  let sum = 0, all = 0;
  for (const a of d) { sum += a; all += Math.abs(a); }
  // 다섯 점 창에서 가장 크게 꺾인 자리부터 모서리로 센다
  const win = d.map((_, i) => { let s = 0; for (let k = -2; k <= 2; k++) s += d[i + k] || 0; return Math.abs(s); }), used = new Array(d.length).fill(false);
  let corners = 0;
  for (;;) {
    let b = -1; for (let i = 0; i < win.length; i++) if (!used[i] && (b < 0 || win[i] > win[b])) b = i;
    if (b < 0 || win[b] < 0.82) break;
    corners++;
    for (let k = -4; k <= 4; k++) used[b + k] = true;
  }
  // 곧은 데가 많을수록(각질수록) 1, 고르게 굽을수록 0
  const w3 = d.map((a, i) => Math.abs((d[i - 1] || 0) + a + (d[i + 1] || 0))), mean = w3.reduce((a, b) => a + b, 0) / w3.length, mid = [...w3].sort((a, b) => a - b)[w3.length >> 1];
  const { asp } = fit(p); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { turns: sum / TAU, all: all / TAU, corners, sharp: mean > 0.02 ? Math.max(0, 1 - mid / mean) : 0, open: Math.hypot(p[0][0] - p[n - 1][0], p[0][1] - p[n - 1][1]) / (Math.hypot(x1 - x0, y1 - y0) || 1), asp };
}

const ramp = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));      // a 에서 0, b 에서 1
// 무늬마다 꺾임새가 맞는가(0~1)
const GATE = {
  fire: (s) => ramp(s.open, 0.5, 0.25) * ramp(Math.abs(s.turns), 0.42, 0.6) * ramp(Math.abs(s.turns), 1.4, 1.2) * (s.corners >= 2 && s.corners <= 4 ? 1 : 0.4) * ramp(s.sharp, 0.32, 0.55),
  moon: (s) => ramp(s.open, 0.45, 0.24) * ramp(Math.abs(s.turns), 0.7, 0.86) * ramp(Math.abs(s.turns), 1.5, 1.25) * ramp(s.sharp, 0.55, 0.3) * ramp(s.all - Math.abs(s.turns), 0.7, 0.3),
  star: (s) => ramp(s.open, 0.55, 0.3) * ramp(Math.abs(s.turns), 1.15, 1.42) * ramp(s.corners, 2, 4) * ramp(s.sharp, 0.4, 0.62),
  bolt: (s) => ramp(s.open, 0.25, 0.45) * ramp(Math.abs(s.turns), 0.75, 0.5) * ramp(s.corners, 1, 2) * ramp(s.sharp, 0.38, 0.54),
  wave: (s) => ramp(s.open, 0.35, 0.6) * ramp(Math.abs(s.turns), 0.72, 0.5) * ramp(s.sharp, 0.8, 0.68) * ramp(s.all, 0.42, 0.7),
  whirl: (s) => ramp(Math.abs(s.turns), 1.2, 1.45) * ramp(s.sharp, 0.5, 0.32) * ramp(s.all - Math.abs(s.turns), 0.9, 0.4) * ramp(s.open, 0.04, 0.14),
};
const SPAN = { fire: 0.24, moon: 0.22, star: 0.34, bolt: 0.23, wave: 0.27, whirl: 0.3 };      // 이만큼 어긋나면 0 점

function score(k, base, info) {
  const g = GATE[k](info);
  if (g < 0.05) return 0;
  const S = SHAPES[k]; let best = 1;
  const steps = S.free ? (k === 'whirl' ? 12 : 5) : 0;
  for (let r = -steps; r <= steps; r++) {
    const f = fit(r ? turn(base, (r / steps) * S.free) : base), tilt = k === 'whirl' ? 0 : steps ? Math.abs(r / steps) * 0.02 : 0;
    for (const t of T[k]) {
      const a = Math.abs(Math.log(f.asp / t.asp)), squash = k === 'bolt' || k === 'wave' ? Math.max(0, a - 1.1) * 0.06 : Math.max(0, a - 0.12) * 0.16;
      if (S.closed) for (let o = 0; o < N - 1; o += 2) for (const v of [false, true]) best = Math.min(best, gap(f.p, t.p, o, v) + squash + tilt);
      else for (const v of [false, true]) best = Math.min(best, gap(f.p, t.p, 0, v) + squash + tilt);
    }
  }
  return Math.max(0, 1 - best / SPAN[k]) * (0.55 + 0.45 * g);
}

// 획 [x0,y0,…] → { id, score 0~100, grade } 또는 null. ids: 알고 있는 무늬만 본다
export function readStroke(flat, ids = PATTERN_IDS) {
  if (!Array.isArray(flat) || flat.length < 12 || flat.length > DRAW.pts * 2 + 2 || flat.length % 2) return null;
  const raw = [];
  for (let i = 0; i < flat.length; i += 2) { const x = flat[i], y = flat[i + 1]; if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x > 255 || y > 255) return null; raw.push([x, y]); }
  const base = resample(raw);
  if (!base) return null;
  const info = strokeInfo(raw), all = ids.map((id) => [id, score(id, smooth(base), info)]).sort((a, b) => b[1] - a[1]);
  if (!all.length || all[0][1] < 0.3) return null;
  const s = Math.round(100 * Math.min(1, all[0][1] * 1.04));
  return { id: all[0][0], score: s, grade: gradeOf(s) };
}

// 들판의 부적 자리처럼 본보기(pat)를 따라 긋는 곳에서: 아직 배우지 않은 무늬도, 조금 삐뚤어도 그 무늬로 읽히면 된다.
// 그 무늬로 읽히지 않으면 무엇을 그은 것인지 돌려준다
export const readSpot = (flat, pat) => readStroke(flat, [pat]) || readStroke(flat);

// 화면 좌표의 획을 보낼 수 있는 꼴로: 긴 쪽을 0~255 로
export function packStroke(pts) {
  const p = resample(pts, DRAW.pts);
  if (!p) return null;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of p) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const k = 255 / Math.max(x1 - x0, y1 - y0, 1e-6);
  return p.flatMap(([x, y]) => [Math.round((x - x0) * k), Math.round((y - y0) * k)]);
}
// 본보기 획(도움말 그림과 따라 긋는 점선). 0~1 좌표의 점들
const GUIDE = { fire: 0, moon: 0, star: 0, bolt: 0, wave: 0, whirl: 0 };
export function guide(id, n = 60) {
  const f = SHAPES[id].list[GUIDE[id]], p = resample(f, n);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = 1 / Math.max(x1 - x0, y1 - y0), ox = (1 - (x1 - x0) * k) / 2, oy = (1 - (y1 - y0) * k) / 2;
  return p.map(([x, y]) => [ox + (x - x0) * k, oy + (y - y0) * k]);
}
