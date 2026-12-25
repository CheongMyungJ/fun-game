// 낚시: 물고기마다의 크기와 힘, 무는 때, 줄다리기 규칙. 줄다리기는 서버와 클라이언트가 같은 셈을 똑같이 되풀이한다
// (삼각함수를 쓰지 않는다: 브라우저마다 끝자리가 달라질 수 있다)
import { ITEMS, FISH_TABLE } from './items.js';

// cm: 크기 범위, pow: 힘(0..1), at: 무는 때의 설명. 등급은 FISH_TABLE 의 셋째 칸(0 흔함 1 귀함 2 전설)
const F = (lo, hi, pow, at = '') => ({ cm: [lo, hi], pow, at });
export const FISH = {
  crucian: F(14, 38, 0.12), carp: F(28, 85, 0.3), catfish: F(30, 95, 0.38), mandarin: F(22, 58, 0.52), gold_carp: F(50, 110, 0.86, '맑은 날 더 잘 문다'),
  sweetfish: F(12, 27, 0.18, '낮'), eel: F(35, 98, 0.55, '비 오는 날'), mudfish: F(8, 19, 0.1), snakehead: F(35, 90, 0.6),
  old_catfish: F(120, 190, 0.95, '밤'), mist_mandarin: F(55, 92, 0.9, '안개 낀 날'), marsh_king: F(95, 150, 0.95, '비 오는 날'),
  mackerel: F(18, 44, 0.2), seabream: F(22, 74, 0.4), jeoneo: F(12, 28, 0.12, '낮'), squid: F(16, 42, 0.22, '밤'), seabass: F(40, 98, 0.5), yellowtail: F(55, 118, 0.62),
  sailfish: F(170, 290, 1, '맑은 낮'), dragon_fish: F(60, 120, 0.92, '비 오는 날 더 잘 문다'),
  daegu: F(35, 98, 0.36), herring: F(16, 38, 0.14), flounder: F(30, 88, 0.42), salmon: F(50, 102, 0.6), aurora_salmon: F(75, 130, 0.93, '밤'),
  star_minnow: F(5, 13, 0.08), silver_bung: F(18, 46, 0.3), galaxy_carp: F(60, 124, 0.72), baby_mir: F(90, 170, 0.97),
  bingeo: F(7, 16, 0.06), sancheoneo: F(18, 48, 0.34), snow_fish: F(45, 85, 0.88, '눈 오는 날 더 잘 문다'),
};
export const FISH_IDS = Object.keys(FISH);
export const FISH_RANK = {};       // 0 흔함 1 귀함 2 전설
export const FISH_AT = {};         // 물고기 → 사는 물
for (const [spot, list] of Object.entries(FISH_TABLE)) for (const [id, , rank] of list) { FISH_RANK[id] = Math.max(FISH_RANK[id] || 0, rank || 0); (FISH_AT[id] ||= []).push(spot); }
export const RANK_NAME = ['', '귀한 물고기', '전설의 물고기'];

export const isNight = (day) => day < 0.2 || day > 0.8;
const fits = (c, day, w) => (!c ? true : !(c.night && !isNight(day)) && !(c.day && isNight(day)) && !(c.w && c.w !== w));

// 지금 이 물에서 물 수 있는 물고기와 가중치. sky: { day 0..1, w: 'clear'|'rain'|'snow'|'fog' }
export function fishPool(spot, lv, bait, sky) {
  const out = [];
  for (const [id, w, rank = 0, cond] of FISH_TABLE[spot]) {
    if (!fits(cond, sky.day, sky.w)) continue;
    const love = cond?.love === sky.w ? 4 : 1;
    out.push([id, w * love * (rank ? (1 + 0.15 * (lv - 1)) * (bait ? 2 : 1) : 1), rank]);
  }
  return out;
}
export function rollFish(spot, lv, bait, sky, rnd = Math.random) {
  const pool = fishPool(spot, lv, bait, sky);
  let r = rnd() * pool.reduce((a, e) => a + e[1], 0), e = pool[0];
  for (e of pool) if ((r -= e[1]) < 0) break;
  const q = Math.pow(rnd(), 1.6), [lo, hi] = FISH[e[0]].cm;
  return { id: e[0], rank: e[2], q, cm: Math.round((lo + (hi - lo) * q) * 10) / 10, pow: Math.min(1, FISH[e[0]].pow * (0.85 + 0.3 * q)) };
}
export const BIG = 0.82;           // 이보다 크면 월척

// 낚싯대: 가방에 가진 것 중 가장 좋은 것을 쓴다
export const RODS = ['', 'rod_ash', 'rod_thunder', 'rod_jade'];
export const rodOf = (inv) => { let best = 0; for (const s of inv) { const k = s ? RODS.indexOf(s.id) : -1; if (k > best) best = k; } return best; };

// ---------------------------------------------------------------- 줄다리기
// 당기면 물고기가 끌려오지만 줄이 팽팽해지고, 몸부림칠 때 억지로 당기면 끊어진다. 너무 늦추면 바늘이 빠진다.
// 물고기가 달아나는 반대쪽으로 낚싯대를 기울이면 버티기 쉽다.
export const PULL = { step: 50, late: 24, sec: 60, warn: 7, hot: 0.9, snap: 0.55, slack: 0.07, slip: 1.5 };
const DT = PULL.step / 1000;

export function newPull({ seed, pow, lv = 1, rod = 0 }) {
  const D = 4.5 + 13 * pow;
  return {
    k: 0, rng: seed >>> 0, pow, D, d: D, reel: 2.2 * (1 + 0.012 * (lv - 1) + 0.08 * rod), line: 1 - 0.08 * rod,
    ten: 0.3, over: 0, slack: 0, hold: 0, tilt: 0,
    run: 0, dir: 0, str: 0, from: 0, to: 14, end: '',
  };
}
function rnd(f) {   // mulberry32
  f.rng = (f.rng + 0x6d2b79f5) >>> 0;
  let t = f.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function nextTurn(f) {
  const tired = Math.max(0.5, 1 - (f.k * DT) / 50);
  f.from = f.k;
  if (f.run) { f.run = 0; f.dir = 0; f.str = 0; f.to = f.k + Math.round((1 + rnd(f) * 1.1) * (1.25 - 0.4 * f.pow) / DT); return; }
  f.run = 1; f.dir = rnd(f) < 0.5 ? -1 : 1; f.str = (0.65 + 0.35 * rnd(f)) * tired;
  f.to = f.k + PULL.warn + Math.round((0.6 + rnd(f) * 0.7) * (0.6 + 0.7 * f.pow) * tired / DT);
}
export const pulling = (f) => !!f.run && f.k >= f.from + PULL.warn;   // 정말로 달아나는 중(그 앞은 몸을 뒤트는 낌새)

// 한 걸음(0.05초). 끝나면 f.end: 'land' 끌어올림, 'snap' 끊어짐, 'slip' 바늘 빠짐, 'away' 너무 멀리·너무 오래
export function stepPull(f) {
  if (f.end) return f;
  if (f.k >= f.to) nextTurn(f);
  const fast = pulling(f), lean = fast ? f.tilt * f.dir : 0;     // -1 반대쪽으로 버팀, 1 끌려감
  let want, rate;
  if (f.hold) {
    if (fast) { want = 0.72 + 0.85 * f.pow * f.str + (lean < 0 ? -0.24 : lean > 0 ? 0.18 : 0); rate = 1.3 + 0.9 * f.pow; if (lean < 0) f.d -= f.reel * 0.4 * DT; }
    else { want = 0.5; rate = 2.4; f.d -= f.reel * DT; }
  } else if (fast) { want = 0.42; rate = 1.2; f.d += (0.6 + 1.6 * f.pow) * f.str * (lean < 0 ? 0.45 : 1) * DT; }
  else { want = 0; rate = 1.5; }
  f.ten += (want * f.line - f.ten) * rate * DT;
  f.over = f.ten >= PULL.hot ? f.over + DT : Math.max(0, f.over - DT * 1.5);
  f.slack = f.ten < PULL.slack ? f.slack + DT : 0;
  f.k++;
  if (f.d <= 0) { f.d = 0; f.end = 'land'; }
  else if (f.over >= PULL.snap) f.end = 'snap';
  else if (f.slack >= PULL.slip) f.end = 'slip';
  else if (f.d > f.D + 12 || f.k * DT > PULL.sec) f.end = 'away';
  return f;
}
export const PULL_WHY = { snap: '줄이 끊어졌습니다. 몸부림칠 때는 늦춰 주세요.', slip: '줄이 느슨해져 바늘이 빠졌습니다.', away: '물고기가 멀리 달아났습니다.' };

// 도감: life.book = { 물고기: [마릿수, 가장 큰 크기] }
export function cleanBook(b) {
  const out = {};
  if (b && typeof b === 'object') for (const id of FISH_IDS) {
    const e = Object.hasOwn(b, id) && Array.isArray(b[id]) ? b[id] : null;
    if (e && e[0] > 0 && e[1] > 0) out[id] = [Math.min(1e6, e[0] | 0), Math.min(FISH[id].cm[1], Number(e[1]) || 0)];
  }
  return out;
}
for (const id of FISH_IDS) if (!ITEMS[id]) throw new Error('물고기 자료 없음: ' + id);
