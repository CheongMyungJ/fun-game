// 저주: 싸움을 까다롭게 만드는 규칙. 악몽 던전에는 주마다 던전마다 하나씩 걸려 있고, 끝없는 도전에서는 층이 오를수록 쌓인다.
//   max: 겹칠 수 있는 수.  desc(n): n 겹일 때의 설명
export const CURSES = {
  dry: { name: '메마름', max: 3, desc: (n) => `체력을 되찾는 양이 ${[0, 35, 55, 70][n]}% 줄어듭니다` },
  haste: { name: '서두르는 발톱', max: 3, desc: (n) => `요괴의 공격이 ${n * 14}% 빨라집니다` },
  grudge: { name: '맺힌 한', max: 1, desc: () => '쓰러진 요괴가 잠시 뒤 그 자리에서 터집니다' },
  paper: { name: '종이 몸', max: 3, desc: (n) => `받는 피해가 ${n * 18}% 늘어납니다` },
  thorn: { name: '발밑 가시', max: 2, desc: (n) => `${n > 1 ? 5 : 8}초마다 발밑에서 가시가 솟습니다` },
  heavy: { name: '무거운 발', max: 2, desc: (n) => `구르기에 드는 지구력이 ${n * 35}% 늘어납니다` },
  leak: { name: '새는 기운', max: 2, desc: (n) => `내공과 지구력이 차는 속도가 ${n * 30}% 줄어듭니다` },
  hide: { name: '질긴 살갗', max: 3, desc: (n) => `요괴의 체력이 ${n * 22}% 늘어납니다` },
  fang: { name: '벼린 이빨', max: 3, desc: (n) => `요괴의 공격력이 ${n * 15}% 늘어납니다` },
  hurry: { name: '짧은 밤', max: 2, desc: (n) => `주어진 시간이 ${n * 20}% 줄어듭니다` },
};
export const CURSE_IDS = Object.keys(CURSES);

export const CURSE = {
  dry: [0, 0.35, 0.55, 0.7], haste: 0.14, paper: 0.18, thorn: [0, 8, 5], thornCut: 0.13, thornRad: 1.9, heavy: 0.35, leak: 0.3, hide: 0.22, fang: 0.15, hurry: 0.2,
  grudge: { rad: 3.4, delay: 1.3, mult: 0.9 },
};
// 이번 주 그 던전에 걸린 저주. 던전마다 다르고 주가 바뀌면 옮겨 간다
const WEEKLY = ['dry', 'haste', 'grudge', 'paper', 'thorn', 'heavy', 'leak', 'hurry'];
export function weekCurse(wk, i) {
  const n = Math.floor(Date.parse(wk + 'T00:00:00Z') / (7 * 86400000));
  return WEEKLY[(((n * 3 + i * 5) % WEEKLY.length) + WEEKLY.length) % WEEKLY.length];
}
// 아직 겹칠 수 있는 것 가운데 n 개
export function rollCurses(have, n = 3, rnd = Math.random) {
  const pool = CURSE_IDS.filter((id) => (have[id] || 0) < CURSES[id].max), out = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return out;
}
export const curseText = (id, n = 1) => `${CURSES[id].name}: ${CURSES[id].desc(n)}`;
