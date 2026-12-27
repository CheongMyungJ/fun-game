// 산군의 하루: 범골 북쪽 어귀의 산신당. 벽에 그려진 범과 눈을 맞추면, 산군이 검은 기운에 물들기 전 마지막 이레를 그 몸으로 살아 본다
//   움직임은 그 사람의 화면에서 셈하고(client/src/sangun), 서버는 지나온 자리의 차례와 걸린 시간만 본다. 힘과 장비는 통하지 않아 레벨이 달라도 똑같다
import { dayKey } from './daily.js';

export const SG = { x: -14.5, z: 157, r: 0.62, reach: 12, lv: 12, load: 90, sec: 1500 };
// 하루가 남기는 흔적: 0 고마움, 1 홀로, 2 두려움
export const MARKS = [
  { id: 'warm', name: '고마움', color: '#ffb84a', line: '사람들이 고마워할 일' },
  { id: 'alone', name: '홀로', color: '#8fb4d8', line: '아무도 모르는 일' },
  { id: 'fear', name: '두려움', color: '#e0566a', line: '사람들이 두려워할 일' },
];
// time: 그날의 때(하루 중 0..1)   gap: 자리마다 적어도 걸리는 시간(초)   did: 고른 일마다 남는 한 줄(고마움, 홀로, 두려움). 마지막 날은 앞선 엿새가 끝을 정한다
export const DAYS = [
  { id: 'hunger', n: 0, lv: 12, name: '주린 새벽', time: 0.262, gap: [4, 3], line: '사흘을 굶었다. 숨을 죽이고 다가가 먹이를 덮친다',
    did: ['밭을 헤집던 멧돼지를 잡았다', '늙은 수사슴을 끝까지 쫓아가 잡았다', '새끼 딸린 어미 사슴을 덮쳤다'], first: { gold: 500, items: [['essence', 16]] } },
  { id: 'gotgam', n: 1, lv: 12, name: '곶감', time: 0.9, gap: [6, 8, 8], line: '밤 마을에 숨어들었다가, 저보다 무섭다는 놈의 이름을 듣는다',
    did: ['소도둑을 느티나무 아래 내려놓고 갔다', '소도둑을 산길에 떨구고 돌아섰다', '마을 한복판에서 크게 울부짖었다'], first: { gold: 600, items: [['essence', 18]] } },
  { id: 'child', n: 2, lv: 14, name: '재 넘는 아이', time: 0.8, gap: [8, 12, 12], line: '혼자 고개를 넘는 아이를, 들키지 않게 뒤에서 지킨다',
    did: ['아이가 잃은 꽃신을 물어다 길목에 놓았다', '끝까지 들키지 않고 배웅했다', '아이 앞에 모습을 드러내고 말았다'], first: { gold: 800, items: [['essence', 22]] } },
  { id: 'trap', n: 3, lv: 16, name: '쇠 냄새', time: 0.4, gap: [10, 3, 5], line: '산에 깔린 덫을 냄새로 찾아 부순다. 그러다 내가 걸린다',
    did: ['나무꾼에게 앞발을 맡겼다', '박힌 쇠를 제 이빨로 뽑았다', '나무꾼을 으르렁거려 쫓아 보냈다'], first: { gold: 1000, items: [['essence', 26], ['stone_a', 1]] } },
  { id: 'fire', n: 4, lv: 18, name: '붉은 바람', time: 0.7, gap: [6, 10, 8], line: '산불이 바람을 타고 내려온다. 무엇부터 구할 것인가',
    did: ['마을 외양간의 소를 풀어 주었다', '굴속의 새끼들만 물어 냈다', '불길에 놀라 울부짖기만 했다'], first: { gold: 1300, items: [['essence', 30], ['stone_w', 1]] } },
  { id: 'hunt', n: 5, lv: 20, name: '몰이꾼의 북', time: 0.36, gap: [8, 10, 5], line: '범 사냥꾼들이 산을 에워쌌다. 오늘은 내가 쫓긴다',
    did: ['벼랑에 매달린 젊은 몰이꾼을 끌어 올렸다', '벼랑에 매달린 몰이꾼을 못 본 체했다', '사냥꾼들에게 달려들어 활을 꺾었다'], first: { gold: 1600, items: [['essence', 36], ['stone_a', 2]] } },
  { id: 'rope', n: 6, lv: 22, name: '검은 비', time: 0.835, gap: [6, 20, 10], line: '하늘에서 썩은 줄이 내려온다. 이레째 밤, 산군이 고른 일',
    did: [], first: { gold: 2400, items: [['essence', 50], ['stone_w', 2], ['stone_a', 2]] } },
];
export const DAY_BY_ID = Object.fromEntries(DAYS.map((d) => [d.id, d]));
export const NTH = ['첫째 날', '둘째 날', '셋째 날', '넷째 날', '다섯째 날', '여섯째 날', '이레째 날'];
// 이레의 끝. skin: 범으로 둔갑했을 때 고를 수 있는 털빛
export const ENDS = [
  { id: 'warm', name: '횃불의 밤', color: '#ffb84a', skin: 'geum', line: '마을 사람들이 횃불을 들고 나와 범의 곁에 섰다.', now: '범골 사람들은 범을 봐도 달아나지 않습니다. 떡을 내놓고 고개를 숙입니다.' },
  { id: 'alone', name: '아무도 모르는 밤', color: '#a8c8e8', skin: 'hin', line: '누가 지켜 주었는지, 재 넘던 아이 하나만 알았다.', now: '어른들은 여전히 놀라지만, 아이들은 범에게 손을 흔듭니다.' },
  { id: 'fear', name: '닫힌 문', color: '#e0566a', skin: 'meok', line: '마을은 문을 걸어 잠갔고, 범은 문밖에서 혼자 싸웠다.', now: '범골 사람들은 범을 보면 문을 걸어 잠급니다. 도둑이 얼씬도 하지 않게 되었습니다.' },
];
export const SKINS = {
  geum: { name: '금빛 산군', line: '횃불에 물든 털', color: '#ffb84a', end: 0 },
  hin: { name: '눈빛 산군', line: '달빛 아래 걷던 털', color: '#dfe9f6', end: 1 },
  meok: { name: '먹빛 산군', line: '밤을 삼킨 털', color: '#4a4660', end: 2 },
};
// 엿새의 흔적이 정하는 끝(ENDS 의 차례): 고마움 넷이면 횃불의 밤, 두려움 셋이면 닫힌 문, 나머지는 아무도 모르는 밤
export function endOf(c) {
  const n = [0, 0, 0]; for (let i = 0; i < 6; i++) if (c[i] >= 0) n[c[i]]++;
  return n[0] >= 4 ? 0 : n[2] >= 3 ? 2 : 1;
}
export const countMarks = (c) => { const n = [0, 0, 0]; for (let i = 0; i < 6; i++) if (c[i] >= 0) n[c[i]]++; return n; };

// { d: 살아 본 날(비트), c: 날마다 고른 일(-1 은 아직), e: 본 끝(비트), n: 지금 남아 있는 옛이야기(-1 은 아직), sk: 고른 털빛, day: 마지막으로 보상을 받은 날 }
export function cleanTg(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, int = (v, a, b, d) => (Number.isInteger(v) && v >= a && v <= b ? v : d), e = int(r.e, 0, 7, 0), n = int(r.n, 0, 2, -1);
  return {
    d: int(r.d, 0, 127, 0), c: DAYS.slice(0, 6).map((_, i) => int(r.c?.[i], 0, 2, -1)), e, n: n >= 0 && e >> n & 1 ? n : -1,
    sk: typeof r.sk === 'string' && Object.hasOwn(SKINS, r.sk) && e >> SKINS[r.sk].end & 1 ? r.sk : '', day: typeof r.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(r.day) ? r.day : '',
  };
}
export const dayDone = (s, n) => !!(s.d >> n & 1);
export const daysDone = (s) => { let k = 0; for (let i = 0; i < 7; i++) k += s.d >> i & 1; return k; };
export const endsSeen = (s) => (s.e & 1) + (s.e >> 1 & 1) + (s.e >> 2 & 1);
// 앞날을 산 뒤에야 다음 날이 열린다
export const dayOpen = (s, n, lv) => lv >= DAYS[n].lv && (n === 0 || dayDone(s, n - 1));
export const nextDay = (s, lv) => { for (let i = 0; i < 7; i++) if (!dayDone(s, i)) return dayOpen(s, i, lv) ? i : -1; return -1; };
export const paidToday = (s, now) => s.day === dayKey(now);
// 날마다 처음 하루를 살아 냈을 때의 보상
export const dayPay = (lv) => ({ gold: 100 + lv * 30, items: [['essence', 5 + Math.floor(lv / 4)]], xp: 0.04 });
