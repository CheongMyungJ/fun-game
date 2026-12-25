// 천 마디 지네: 한 시간마다 지네골에 나타나 그 자리에 모인 사람 모두가 함께 잡는 거대 우두머리.
//   몸은 머리가 지나간 길을 그대로 따라 기어간다. 마디 열둘은 저마다 따로 다치고, 넷이 한꺼번에 끊기면 은혜 갚은 두꺼비가 혀로 머리를 붙들어 땅에 떨어뜨린다.
//   끊긴 마디는 잠시 뒤 다시 붙으므로 흩어져서 함께 끊어야 한다. 머리의 체력을 셋으로 나누어, 세 번 떨어뜨리면 이긴다.
//   세기는 레벨과 상관없다: 주는 피해는 제 레벨의 보통 장비를 1로 놓고 셈하고, 받는 피해는 제 체력의 몇 할로 정해진다.
export const JINE = {
  x: 262, z: 10, R: 30, near: 42, lv: 8,              // 한가운데, 싸움터 반지름, 함께 싸우는 것으로 치는 거리, 낄 수 있는 레벨
  every: 3600, notice: 300, stay: 900, limit: 600,    // 한 시간마다, 5분 전에 알리고, 15분 동안 기다리며, 싸움은 10분까지
  n: 12, first: 3.0, gap: 2.45, need: 4, rounds: 3, regrow: 38, down: 13,
  crawl: 4.4, dash: 30, under: 13,                    // 기는 빠르기, 내지르는 빠르기, 땅속 빠르기
  joint: 32, head: 80,                                // 사람 하나 몫의 체력(마디 하나, 머리의 셋 가운데 하나). 단위는 '보통 장비로 준 피해 / 공격력'
  help: 0.42, crowd: 0.88,                            // 동료 하나는 사람의 몇 할로 치나, 사람이 늘 때 체력이 느는 지수
  seats: 6, day: 2,                                   // 이만큼이 될 때까지 동료들이 자리를 채운다, 하루에 넉넉히 받는 횟수
  h: 6.4, rise: 2.3,                                  // 우묵한 바닥의 높이, 둘레 둔덕의 높이
  toad: [-19, 13],                                    // 두꺼비가 늘 앉아 있는 자리(한가운데에서)
};
// 지네골의 땅: 바닥은 판판하고 둘레가 둔덕져 있다. h0: 본디 높이
export function jineGround(x, z, h0) {
  const d = Math.hypot(x - JINE.x, z - JINE.z), R = JINE.R; if (d > R + 18) return h0;
  const s = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, h = JINE.h + JINE.rise * s(R - 2, R + 5, d); return h + (h0 - h) * s(R + 5, R + 18, d);
}
export const JINE_NAME = '천 마디 지네', JINE_PLACE = '지네골';
// 사람 수에 따라 저마다 데리고 싸우는 동료의 수
export const helpersOf = (n) => (n >= JINE.seats + 1 ? 0 : n >= 3 ? 1 : n === 2 ? 2 : 4);
export const unitsOf = (people, mates) => Math.pow(Math.max(1, people + JINE.help * mates), JINE.crowd);
export const inJine = (x, z, pad = 0) => Math.hypot(x - JINE.x, z - JINE.z) < JINE.R + pad;

// ---------------------------------------------------------------- 때
const HOUR = JINE.every * 1000;
// → { no 몇 번째, at 나타나는(나타난) 때, open 지금 와 있을 때인가, left 다음까지(와 있으면 떠날 때까지) 남은 ms, soon 곧 온다 }
export function jineTime(now) {
  const no = Math.floor(now / HOUR), at = no * HOUR, t = now - at;
  if (t < JINE.stay * 1000) return { no, at, open: true, left: at + JINE.stay * 1000 - now, soon: false };
  return { no: no + 1, at: at + HOUR, open: false, left: at + HOUR - now, soon: at + HOUR - now <= JINE.notice * 1000 };
}

// ---------------------------------------------------------------- 공격
// hurt: 제 체력의 몇 할. ph: 몇 번째 대목부터 쓰나. line: 피하는 법
export const JMOVES = {
  bite: { name: '독니', line: '머리가 겨눈 줄에서 비키세요', ph: 0, w: 3.6, len: 15, warn: 1.15, go: 10.5, gap: 1.25, n: [1, 2, 3], hurt: 0.36, rest: 2.6 },
  spit: { name: '독침 비', line: '발밑의 동그라미에서 비키세요', ph: 0, rad: 2.6, warn: 1.25, n: [2, 3, 4], gap: 0.85, hurt: 0.24, rest: 2.4 },
  stamp: { name: '다리 물결', line: '머리부터 꼬리까지 차례로 밟습니다. 물결이 닿을 때 구르세요', ph: 0, rad: 3.3, warn: 1.1, step: 0.13, hurt: 0.28, rest: 2.6 },
  coil: { name: '휘감기', line: '조이기 전에 몸을 굴러 넘거나, 끊긴 마디 사이로 빠져나가세요', ph: 1, rad: 6.4, to: 4.7, run: 12.5, warn: 2.7, hurt: 0.6, touch: 0.1, rest: 3 },
  dig: { name: '땅속 솟구치기', line: '땅이 부푸는 자리에서 멀어지세요', ph: 1, rad: 5, warn: 1.5, n: [2, 2, 3], hop: 9.5, high: 4.6, hurt: 0.42, rest: 2 },
  mist: { name: '붉은 안개', line: '두꺼비의 푸른 숨 안으로 들어가세요', ph: 2, warn: 3.4, dur: 9, rad: 7, tick: 0.09, bite: 2, rest: 1.5 },
};
for (const [k, m] of Object.entries(JMOVES)) m.id = k;
export const MOVE_IDS = Object.keys(JMOVES);

// ---------------------------------------------------------------- 몸이 놓이는 자리
// 길(trail)은 머리가 지나간 점들 [x, z, y 땅에서의 높이, s 지나온 거리]. s 뒤쪽 자리를 찾는다
export function layAt(tr, s) {
  let i = tr.length - 1; if (i < 0) return [0, 0, 0];
  if (s >= tr[i][3]) return tr[i];
  while (i > 0 && tr[i - 1][3] > s) i--;
  if (!i) return tr[0];
  const a = tr[i - 1], b = tr[i], k = (s - a[3]) / Math.max(1e-6, b[3] - a[3]);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, s];
}
// 솟구쳤다 다시 파고드는 몸의 높이. u: 0 솟는 구멍 ~ 1 들어가는 구멍
export const hopY = (u, high = JMOVES.dig.high) => 4 * high * u * (1 - u) - 0.3;
// 마디의 모습(form) 비트: 1 끊겼다, 2 다시는 붙지 않는다, 4 땅속이다, 8 떨어진 머리(때릴 때)
export const JF = { broken: 1, gone: 2, under: 4, open: 8 };

// ---------------------------------------------------------------- 세기를 고르게
// 제 레벨의 보통 장비를 1로 놓았을 때의 공격력. 좋은 장비는 그 비율의 0.55 제곱만큼만 앞선다
export const gearEdge = (atk, ref) => Math.max(0.6, Math.min(2.2, Math.pow(atk / Math.max(1, ref), 0.55)));
export const armorEdge = (def, ref) => Math.max(0.62, Math.min(1.3, Math.pow(ref / Math.max(1, def), 0.4)));

// ---------------------------------------------------------------- 상
// 저장: 오늘 몇 번 잡았나(n), 모두 몇 번(t)
export const cleanJine = (d) => { const int = (v, m) => Math.max(0, Math.min(m, Math.floor(Number(v) || 0))); return { day: typeof d?.day === 'string' ? d.day.slice(0, 10) : '', n: int(d?.n, 99), t: int(d?.t, 1e6) }; };
// 한 일의 몫(share 0~1, 여럿이면 사람 수로 고른 몫). 하루 두 번은 넉넉하다
export function jineLoot(lv, first, win, rnd = Math.random) {
  if (!win) return { iron: 0, shell: 1, essence: 4 + Math.floor(lv / 4), gold: lv * 60, xp: 0.012, gear: false };
  return { iron: lv >= 40 ? (first ? 2 : rnd() < 0.5 ? 1 : 0) : 0, shell: first ? 3 : 1, essence: Math.round((first ? 12 : 5) + lv * (first ? 0.7 : 0.3)), gold: Math.round(lv * lv * (first ? 6 : 2) + 200), xp: first ? 0.09 : 0.03, gear: first || rnd() < 0.3 };
}
// 화면: 이 몸을 지금 칠 수 있나. 땅속에 있거나 이미 끊긴 마디는 못 친다
export const jineSolid = (e) => !((e.form || 0) & (JF.broken | JF.under)) && !(e.yOff < -0.9);
