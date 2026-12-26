// 도자기: 물레 위의 흙을 손가락으로 밀고 당겨 본에 맞추고, 빛깔과 무늬를 고른 뒤 가마에서 굽는다
//   옆모습은 바닥에서 아가리까지 열두 마디의 반지름(0~1)이다. 화면과 서버가 같은 셈으로 점수를 매긴다
export const N = 12;
const S = (name, lv, clay, h, w, value, xp, prof, o = {}) => ({ name, lv, clay, h, w, value, xp, prof, ...o });
// h 높이(m), w 가장 굵은 곳의 반지름(m), prof 본의 옆모습
export const POTS = {
  sabal: S('막사발', 1, 2, 0.34, 0.4, 26, 34, [0.42, 0.4, 0.46, 0.58, 0.68, 0.76, 0.82, 0.87, 0.91, 0.94, 0.97, 1], { open: 1, desc: '밥도 담고 막걸리도 담는, 욕심 없는 그릇.' }),
  ttuk: S('뚝배기', 3, 3, 0.42, 0.42, 48, 52, [0.6, 0.72, 0.84, 0.92, 0.97, 1, 1, 0.98, 0.95, 0.92, 0.9, 0.94], { open: 1, desc: '불에서 내려도 한참을 보글거린다.' }),
  danji: S('꿀단지', 6, 3, 0.5, 0.4, 86, 80, [0.5, 0.66, 0.82, 0.93, 1, 1, 0.95, 0.84, 0.68, 0.52, 0.46, 0.52], { desc: '숨겨 둔 곳을 아이들이 다 안다.' }),
  byeong: S('술병', 9, 4, 0.8, 0.34, 140, 116, [0.6, 0.8, 0.94, 1, 0.98, 0.86, 0.66, 0.44, 0.3, 0.24, 0.24, 0.34], { desc: '기울이면 꿀렁꿀렁 노래를 한다.' }),
  onggi: S('옹기 독', 12, 6, 1, 0.52, 210, 160, [0.5, 0.62, 0.74, 0.85, 0.94, 1, 1, 0.96, 0.88, 0.78, 0.7, 0.76], { desc: '숨 쉬는 독. 장독대에 놓으면 담글 수 있는 독이 하나 는다.' }),
  kkot: S('꽃병', 16, 5, 0.9, 0.32, 300, 210, [0.62, 0.56, 0.6, 0.72, 0.88, 1, 0.98, 0.8, 0.5, 0.34, 0.4, 0.66], { desc: '꽃이 없어도 꽃병 노릇을 한다.' }),
  dal: S('달항아리', 21, 7, 0.8, 0.5, 520, 300, [0.4, 0.58, 0.76, 0.9, 0.98, 1, 1, 0.98, 0.9, 0.76, 0.56, 0.46], { desc: '조금 일그러진 것이 더 보름달 같다.' }),
  maebyeong: S('매병', 27, 8, 1.1, 0.4, 900, 430, [0.56, 0.5, 0.48, 0.5, 0.56, 0.66, 0.8, 0.94, 1, 0.9, 0.42, 0.34], { desc: '어깨는 넓고 허리는 잘록하다. 매화 한 가지면 족하다.' }),
};
export const POT_IDS = Object.keys(POTS);
export const potItem = (k, best) => 'pot_c_' + k + (best ? '_x' : '');
// 빛깔(유약)과 무늬. lv 부터 고를 수 있다
export const GLAZES = {
  ash: { name: '잿물', lv: 1, c: '#8a5a40', d: '#5a3524', l: '#c08a62' }, white: { name: '백자', lv: 4, c: '#f4f2ea', d: '#b8bccb', l: '#ffffff' }, bun: { name: '분청', lv: 8, c: '#a9a79a', d: '#6d6e68', l: '#dcd9cb' },
  celadon: { name: '청자', lv: 13, c: '#8fbfa8', d: '#4f8576', l: '#cdebdc' }, black: { name: '흑유', lv: 18, c: '#33303a', d: '#17151c', l: '#7a7488' }, red: { name: '진사', lv: 24, c: '#c0443c', d: '#7a1f24', l: '#f29a86' },
};
export const GLAZE_IDS = Object.keys(GLAZES);
export const PATS = { none: '민무늬', line: '줄무늬', crane: '구름과 학', fish: '물고기', bamboo: '대나무', peony: '모란', grape: '포도', tiger: '범과 까치' };
export const PAT_IDS = Object.keys(PATS);
export const PAT_LV = { none: 1, line: 1, fish: 3, bamboo: 7, peony: 11, grape: 15, crane: 20, tiger: 25 };

export const WHEEL = { sec: 34, min: 5, grace: 8 };      // 물레가 도는 시간, 아무리 빨라도 걸리는 시간(초)
// 흙덩이의 처음 모습
export const LUMP = Array.from({ length: N }, (_, i) => Math.round((0.72 - i * 0.012) * 100) / 100);
// 손가락이 (y 0~1 높이, r 반지름)에 닿았을 때: 그 마디와 둘레가 부드럽게 따라온다
export function press(prof, y, r, k = 0.35) {
  const at = y * (N - 1), out = prof.slice();
  for (let i = 0; i < N; i++) { const d = i - at, w = Math.exp(-(d * d) / 1.1) * k; out[i] = Math.max(0.16, Math.min(1.12, out[i] + (r - out[i]) * w)); }
  return out;
}
// 본과 얼마나 닮았나 0~1. 어긋난 만큼 깎는다
export function shapeScore(k, prof, easy = 0) {
  const T = POTS[k].prof; let e = 0, m = 0;
  for (let i = 0; i < N; i++) { const d = Math.max(0, Math.abs(prof[i] - T[i]) - 0.02 - easy); e += d; m = Math.max(m, d); }
  return Math.max(0, Math.min(1, 1 - (e / N) * 5.2 - m * 0.5));
}

// 가마: 불은 저절로 사그라들고, 풀무를 밟으면 확 오른다. 알맞은 불(띠)에 머문 시간이 점수다
export const KILN = { step: 50, sec: 13, fall: 0.0085, cool: 0.0032, puff: 0.1, start: 0.25, over: 1 };
export const kilnBand = (t, wide = 0) => { const u = Math.min(1, t / (KILN.sec * 1000)), m = 0.42 + 0.3 * Math.min(1, u * 1.5) + 0.05 * (u > 0.7 ? 1 : 0); return [m - 0.115 - wide, m + 0.115 + wide]; };
export const newKiln = () => ({ k: 0, h: KILN.start, v: 0, ok: 0, hot: 0, n: 0 });
// 한 걸음(50ms). puff: 이 걸음에 풀무를 밟았나
export function stepKiln(s, puff, wide = 0) {
  s.k++; if (puff) { s.v += KILN.puff; s.n++; } s.h = Math.max(0.02, Math.min(1, s.h + s.v * 0.24)); s.v *= 0.72; s.h -= KILN.fall * 0.55 + s.h * KILN.cool;
  const t = s.k * KILN.step, [a, b] = kilnBand(t, wide); if (t > 2000) { s.n2 = (s.n2 || 0) + 1; if (s.h >= a && s.h <= b) s.ok++; if (s.h > 0.97) s.hot++; }
  return s;
}
export const KILN_STEPS = (KILN.sec * 1000) / KILN.step;
export const fireScore = (s) => Math.max(0, Math.min(1, ((s.ok / Math.max(1, s.n2 || 0)) * 1.12) - s.hot * 0.004));
// 풀무를 밟은 걸음들로 처음부터 다시 셈한다(서버)
export function runKiln(puffs, wide = 0) { const s = newKiln(), set = new Set(puffs); for (let k = 1; k <= KILN_STEPS; k++) stepKiln(s, set.has(k), wide); return s; }

// 됨됨이: 3 명품, 2 잘 빚음, 1 쓸 만함, 0 깨짐
export const POT_Q = ['깨졌습니다', '쓸 만한 그릇', '잘 빚은 그릇', '명품'];
export const potQ = (a, b) => { const s = a * 0.6 + b * 0.4; return a >= 0.88 && b >= 0.72 && s >= 0.86 ? 3 : s >= 0.66 ? 2 : s >= 0.36 ? 1 : 0; };
export const potXp = (k, q) => POTS[k].xp * [0.35, 0.8, 1.1, 1.6][q];
// 전시해 둔 그릇(집에 놓을 수 있는 내 작품 셋): { k, p: 열두 수(0~112), g, m }
export const WORKS = 3;
export function cleanWork(w) {
  if (!w || !Object.hasOwn(POTS, w.k) || !Array.isArray(w.p) || w.p.length !== N || !w.p.every((v) => Number.isInteger(v) && v >= 16 && v <= 112)) return null;
  return { k: w.k, p: w.p.slice(), g: Object.hasOwn(GLAZES, w.g) ? w.g : 'ash', m: Object.hasOwn(PATS, w.m) ? w.m : 'none', q: Math.max(0, Math.min(3, w.q | 0)) };
}
