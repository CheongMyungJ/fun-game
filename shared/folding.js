// 병풍 속 세상: 범골에 선 여덟 폭 병풍. 그려진 폭으로 걸어 들어가면 그림마다 다른 규칙이 하나씩 있다(shared/fold/*.js)
//   움직임은 그 사람의 화면에서 셈하고, 서버는 지나온 자리의 차례와 걸린 시간만 본다. 힘과 장비는 통하지 않아 레벨이 달라도 똑같다
import { dayKey } from './daily.js';

export const FOLD = { x: -22, z: 246, r: 2.62, reach: 7.5, w: 8.6, load: 60, sec: 1500 };
// need: 이 임무를 받은 뒤부터 열린다   gap: 자리마다 적어도 걸리는 시간(초)   seals: 도장 셋(끝내기, 다치지 않기, 숨은 낙관)
export const PANELS = [
  { id: 'garden', n: 0, at: 0, name: '쥐만 한 나', art: '풀벌레 그림', lv: 10, need: 'w1', gap: [1.5, 3, 6, 2, 6], safe: 2, color: '#d9503f',
    rule: '그림에 들어서면 몸이 쥐만큼 작아집니다.', tip: '버섯을 밟으면 튀어 오르고, 호박잎 밑에 있으면 암탉이 보지 못합니다.',
    goal: '들쥐가 훔쳐 간 할아버지의 붓을 되찾기', first: { gold: 400, items: [['essence', 16]] } },
  { id: 'inkwar', n: 1, at: 3, name: '멈춘 싸움', art: '먹으로 그린 산수', lv: 14, need: 'w3', gap: [3, 4, 3, 3], safe: 3, color: '#2f343c',
    rule: '내가 움직일 때만 때가 흐릅니다.', tip: '멈춰 서면 화살도 바위도 공중에 멎습니다. 누구든 한 번 베이면 지워집니다. 나도 그렇습니다.',
    goal: '먹 장수를 베고 정자에 오르기', first: { gold: 900, items: [['essence', 26], ['stone_w', 1], ['stone_a', 1]] } },
  { id: 'goldnight', n: 2, at: 6, name: '등불이 비춘 곳', art: '남빛 종이에 금빛 그림', lv: 21, need: 'w5', gap: [3, 1, 1.5, 1, 6, 2], safe: 2, color: '#d8a838',
    rule: '빛이 닿은 것만 있습니다.', tip: '다리는 비춰야 생기고 담은 가리면 사라집니다. 어둑시니는 볼수록 커집니다.',
    goal: '어둑시니를 지나 할아버지를 찾기', first: { gold: 1800, items: [['essence', 40], ['stone_w', 2], ['stone_a', 2]] } },
];
export const PANEL_BY_ID = Object.fromEntries(PANELS.map((p) => [p.id, p]));
export const SEAL_NAMES = ['끝까지 가기', '다치지 않기', '숨은 낙관 셋'];
// 모은 도장이 이만큼이면 받는 선물(모두 아홉)
export const FOLD_GIFTS = [{ n: 3, id: 'c_head_leaf' }, { n: 6, furn: 'byeong' }, { n: 9, id: 'c_body_ink' }];
export const SEAL_MAX = PANELS.length * 3;

const bits = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);
export const sealCount = (f) => f.s.reduce((a, m) => a + bits(m), 0);
export const sealWord = (p, i) => (i === 1 ? (p.safe ? `${p.safe}번까지만 다치기` : SEAL_NAMES[1]) : SEAL_NAMES[i]);
// { s: 폭마다 찍힌 도장, f: 찾은 낙관, b: 가장 빠른 기록(초), day: 마지막으로 보상을 받은 날, t: 그날 끝낸 폭, g: 받은 선물 수 }
export function cleanFold(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, m = (a, i) => (Array.isArray(a) ? a[i] : 0) & 7;
  return {
    s: PANELS.map((_, i) => m(r.s, i)), f: PANELS.map((_, i) => m(r.f, i)), b: PANELS.map((_, i) => { const v = Math.round(Number(r.b?.[i]) * 10) / 10; return v > 0 && v < 1e5 ? v : 0; }),
    day: typeof r.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(r.day) ? r.day : '', t: (r.t | 0) & 7, g: Math.min(FOLD_GIFTS.length, Math.max(0, r.g | 0)),
  };
}
export const doneToday = (f, n, now) => f.day === dayKey(now) && !!(f.t & (1 << n));
export const panelOpen = (p, lv, q) => lv >= p.lv && (q.done.includes(p.need) || !!q.active[p.need]);
// 날마다 처음 끝냈을 때의 보상
export const dayReward = (lv) => ({ gold: 80 + lv * 24, items: [['essence', 4 + Math.floor(lv / 4)]], xp: 0.03 });
