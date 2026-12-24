// 도깨비 밤장: 밤마다 다른 자리에 서고, 엽전은 받지 않는다. 씨름 한 판, 장단 한 가락, 오늘 낚은 물고기 자랑, 그림자 하루치로 값을 치른다.
// 자리와 그날 밤의 물건은 '몇 번째 밤인가'에서 정해지므로 서버를 다시 켜도 그대로다
import { DAY_LENGTH } from './constants.js';
import { mulberry32 } from './noise.js';
import { dayKey } from './daily.js';
import { ITEMS, FISH_TABLE } from './items.js';
import { FURN } from './home.js';
import { FISH } from './fishing.js';

export const NM = { open: 0.8, shut: 0.2, r: 15, reach: 5.2, lv: 5, shadeMs: DAY_LENGTH * 1000, kimSay: 3 };
export const SPOTS = [
  { id: 'field', name: '범골 들판', x: -32, z: 28, r: 0.3 }, { id: 'grass', name: '남쪽 풀밭', x: -32, z: 316, r: 2.9 }, { id: 'bank', name: '강 둔덕', x: 120, z: 244, r: -1.2 },
  { id: 'wolf', name: '늑대 숲 어귀', x: -160, z: 148, r: 1.3 }, { id: 'ruin', name: '도깨비 터 앞', x: 152, z: 4, r: -1.1 }, { id: 'cloud', name: '구름재 뒤편', x: -320, z: -236, r: 0.9 }, { id: 'ferry', name: '나루 뒷동산', x: 320, z: 164, r: -1.7 },
];
export const isOpen = (day) => day >= NM.open || day < NM.shut;
// 몇 번째 밤인가. 한낮에 하나씩 늘어서, 한 밤 안에서는 바뀌지 않는다
export const nightNo = (now, base) => Math.floor((now - base) / 1000 / DAY_LENGTH + 0.5);
export const msToDawn = (day) => Math.round((((NM.shut - day) % 1) + 1) % 1 * DAY_LENGTH * 1000);
export const msToDusk = (day) => Math.round((((NM.open - day) % 1) + 1) % 1 * DAY_LENGTH * 1000);
// 일곱 밤에 한 바퀴. 이어지는 두 밤이 같은 자리인 일은 없다
function round(c) { const rnd = mulberry32((c * 7919 + 13) >>> 0), a = SPOTS.map((_, i) => i); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function spotOf(n) {
  const c = Math.floor(n / SPOTS.length), k = n - c * SPOTS.length, a = round(c);
  if (a[0] === round(c - 1).at(-1)) [a[0], a[1]] = [a[1], a[0]];
  return a[k];
}
export const toWorld = (s, x, z) => { const c = Math.cos(s.r), k = Math.sin(s.r); return [s.x + x * c + z * k, s.z - x * k + z * c]; };

// 가게. x, z 는 장터 안의 자리(앞이 +z), r 은 바라보는 쪽
export const STALLS = [
  { id: 'ssireum', name: '씨름판', who: '털보', job: '씨름판 터줏대감', x: 0, z: -1.2, at: [0, 3.2], price: '씨름 한 판', say: ['엽전? 그 쇠붙이로 뭘 하게! 샅바나 잡아라!', '도깨비는 말이야, 씨름이라면 자다가도 벌떡 일어난다.', '이기면 물건을 주마. 지면… 한 판 더 하면 되지!'] },
  { id: 'dance', name: '장단 마당', who: '방울이', job: '장구 치는 도깨비', x: -9.6, z: 0.6, at: [-6.4, 1.4], price: '장단 한 가락', say: ['쿵 하면 왼손, 덕 하면 오른손! 덩은 둘 다!', '흥이 없는 사람한테는 안 팔아.', '틀려도 괜찮아. 웃기면 더 좋고!'] },
  { id: 'fish', name: '물고기 저울', who: '물렁이', job: '입맛 까다로운 도깨비', x: 9.8, z: 0.4, at: [6.9, 1.2], price: '오늘 낚은 물고기 자랑', say: ['오늘 잡은 것 중에 제일 큰 놈이 얼마나 되나? 뺏어 먹지는 않아. 재 보기만 할게.', '어제 것은 안 돼. 오늘 것!', '우리 저울은 거짓말을 못 해. 나는 하지만.'] },
  { id: 'shade', name: '그림자 전당', who: '그믐밤', job: '그림자를 맡아 두는 도깨비', x: -6.4, z: -9, at: [-4.6, -6.1], price: '그림자 하루치', say: ['그림자, 잠깐만 맡겨 봐. 어차피 밤에는 안 쓰잖아?', '하루면 제 발로 돌아가. 가끔 안 가겠다고 우는 놈도 있지만.', '네 그림자, 일을 참 잘하게 생겼네.'] },
  { id: 'club', name: '뚝딱 방망이', who: '뚝딱이', job: '방망이 주인', x: 6.4, z: -9, at: [4.6, -6.1], price: '큰 소리로 외치기', say: ['하루에 한 번은 그냥 두드려 줄게. 뭐가 나올지는 나도 몰라!', '금 나와라 하면 금이 나온다고? 누가 그래?', '방망이가 요새 귀가 어두워서 말이야.'] },
];
export const STALL_ID = Object.fromEntries(STALLS.map((s, i) => [s.id, i]));
export const GREET = '어서 오게, 어서 와! 엽전은 넣어 두고!';
export const RANKS = ['첫째 단', '둘째 단', '셋째 단'];
export const FISH_CM = [30, 65, 100];
export const fishTier = (cm) => FISH_CM.reduce((a, v, i) => (cm >= v ? i + 1 : a), 0);
export const SHADE_TIER = 2;

// 값을 치르면 그 단까지의 물건 가운데 하나를 고른다. 사람마다 하루에 가게마다 하나
const T = [
  [(v) => ['memilmuk', 3], (v) => ['essence', 6 + Math.floor(v / 3)], () => ['dok_purse', 1], () => ['bait', 12], () => ['carrot', 10]],
  [(v) => ['stone_w', 1 + Math.floor(v / 14)], (v) => ['stone_a', 1 + Math.floor(v / 14)], (v) => ['jade', 1 + Math.floor(v / 20)], () => ['clear_quartz', 1], () => ['dok_purse', 2], (v) => ['essence', 16 + Math.floor(v * 0.7)]],
  [(v) => ['stone_w', 2 + Math.floor(v / 9)], (v) => ['stone_a', 2 + Math.floor(v / 9)], (v) => ['jade', 3 + Math.floor(v / 14)], () => ['pearl', 1], (v) => ['essence', 34 + Math.floor(v * 1.2)]],
];
export const CLUB = 'c_back_club';          // 셋째 단의 자랑거리. 이미 가졌으면 다른 것이 놓인다
// night: 몇 번째 밤, stall: 가게 차례 → [{ tier, id, n }] 아홉 가지(단마다 셋)
export function goodsOf(night, stall, lv, owned = false) {
  const rnd = mulberry32((night * 131 + stall * 17 + 5) >>> 0), out = [];
  T.forEach((pool, t) => { const left = pool.slice(); for (let i = 0; i < 3; i++) { const [id, n] = left.splice(Math.floor(rnd() * left.length), 1)[0](lv); out.push({ tier: t + 1, id, n }); } });
  if (!owned && stall < 2) Object.assign(out[8], { id: CLUB, n: 1 });      // 씨름과 장단의 셋째 단에만
  return out;
}

// 방망이 두드리기: 무엇을 외치든 방망이 마음이다. f: 나오는 것, say: 한마디
export const CALLS = ['금 나와라 뚝딱!', '묵 나와라 뚝딱!', '아무거나 나와라 뚝딱!'];
export const WHIMS = [
  { id: 'gold', w: [46, 6, 14], say: '엽전이 와르르 쏟아졌다!', gold: (v) => 120 + v * 26 },
  { id: 'rain', w: [6, 2, 5], say: '엽전 소나기다! 다들 바가지를 들어라!', gold: (v) => 600 + v * 90 },
  { id: 'muk', w: [10, 58, 12], say: '메밀묵이 탱글탱글하게 나왔다.', item: () => ['memilmuk', 4] },
  { id: 'leaf', w: [14, 6, 8], say: '금… 금빛 가랑잎이다. 방망이가 잘못 들었나 보다.', item: () => ['dok_purse', 1] },
  { id: 'stone', w: [9, 6, 10], say: '금이 아니라 돌이 나왔다. 그런데 꽤 쓸 만한 돌이다.', item: () => ['stone_w', 1] },
  { id: 'glow', w: [6, 6, 16], say: '반짝이는 가루가 펑 터졌다!', item: (v) => ['essence', 10 + Math.floor(v / 2)] },
  { id: 'lump', w: [6, 8, 15], say: '뺨에 혹이 하나 나왔다! 동이 트면 떨어질 거란다.', lump: 1, gold: (v) => 60 + v * 10 },
  { id: 'carrot', w: [3, 8, 12], say: '당근이 우수수. 말은 좋아하겠다.', item: () => ['carrot', 15] },
  { id: 'pearl', w: [0, 0, 8], say: '조개가 하나 나오더니 입을 쩍 벌렸다. 진주다!', item: () => ['pearl', 1] },
];
export function whimOf(call, r) { let sum = 0; for (const w of WHIMS) sum += w.w[call]; let x = r * sum; for (const w of WHIMS) if ((x -= w.w[call]) < 0) return w; return WHIMS[0]; }
// 도깨비 돈주머니: 동이 트면 가랑잎이 된다는데, 열어 보기 전에는 모른다
export const purseGold = (r, r2, lv) => (r < 0.42 ? 0 : r < 0.92 ? Math.round((90 + lv * 22) * (0.7 + r2 * 0.8)) : Math.round((90 + lv * 22) * 5));

// 단골에게 주는 선물(값을 치른 횟수)
export const NM_GIFTS = [{ n: 3, id: 'c_head_gamtu' }, { n: 8, furn: 'dokbul' }, { n: 15, id: 'c_back_dokbul' }];
// 물고기: 가장 큰 것만 남긴다
// { day, t: 오늘 값을 치르고 물건까지 받은 가게(자리마다 한 비트), w: 오늘 가게마다 이긴 단, b: [씨름, 장단] 여태 이긴 단(비트), n: 값을 치른 횟수, g: 받은 선물 수,
//   sh: 그림자가 돌아올 때(ms), hy: 혹이 떨어질 때(ms), f: 오늘 낚은 가장 큰 물고기 { id, cm }, s: [장단마다 가장 잘 친 점수 0..100], k: 김서방을 이긴 수 }
export function cleanNm(raw, now = 0) {
  const r = raw && typeof raw === 'object' ? raw : {}, int = (v, hi) => Math.min(hi, Math.max(0, v | 0)), at = (a, i) => (Array.isArray(a) ? a[i] : 0);
  const day = typeof r.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(r.day) ? r.day : '', time = (v) => (Number.isFinite(v) && v > now && v < now + NM.shadeMs + 60000 ? v : 0);
  return {
    day, t: int(r.t, 31), w: STALLS.map((_, i) => int(at(r.w, i), 3)), b: [int(at(r.b, 0), 7), int(at(r.b, 1), 7)], n: int(r.n, 1e6), g: int(r.g, NM_GIFTS.length), sh: time(r.sh), hy: time(r.hy),
    f: r.f && Object.hasOwn(FISH, r.f.id) && r.f.cm > 0 ? { id: r.f.id, cm: Math.min(FISH[r.f.id].cm[1], Math.round(Number(r.f.cm) * 10) / 10) } : null, s: [0, 1, 2].map((i) => int(at(r.s, i), 100)), k: int(r.k, 1e6),
  };
}
// 날이 바뀌면 오늘의 셈을 비운다
export function rollNm(nm, now) { const d = dayKey(now); if (nm.day === d) return false; nm.day = d; nm.t = 0; nm.w = STALLS.map(() => 0); nm.f = null; return true; }
export const taken = (nm, k) => !!(nm.t & (1 << k));
export const rankOpen = (nm, k, r) => r === 0 || !!(nm.b[k] & (1 << (r - 1)));
export const winsOf = (nm) => nm.n;
export const giftName = (g) => (g.id ? ITEMS[g.id].name : FURN[g.furn].name);
export const fishSpots = Object.keys(FISH_TABLE);
