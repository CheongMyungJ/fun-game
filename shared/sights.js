// 볼거리: 네 땅 곳곳의 이름난 자리와, 그 자리에서만 할 수 있는 놀이.
//   가까이 가면 저절로 수첩에 적힌다(SIGHTS). act 가 있으면 그 앞에서 놀이 단추가 뜬다(ACTS).
//   하루 첫 놀이에는 작은 선물이 있고, 그 뒤로는 놀이 자체와 잠깐의 기운만 남는다. 규칙은 서버(server/game/sights.js)가 정한다.
import { TAIL, SALT, KITE, DUNE, GOAT, FLOE, GAMGOL, SUNHILL, LONGSHADE, ISLE, PYRE, WHALE, BELLS, GLASS, WISH, DIALS, DOLMENS, NIGHT, FALL, LOOM, MILL, LANDS, landNo } from './world.js';
import { dayKey } from './day.js';

const at = (id, zone, x, z, r, name, text, act) => ({ id, zone, x, z, r, name, text, act: act || '' });
export const SIGHTS = [
  // ---------------------------------------------------------------- 범의 땅
  at('a1', '범골 들판', 42, 82, 9, '달못 정자', '물에 비친 정자에는 사람이 하나 더 앉아 있다. 늘 이쪽을 보고 웃는다.'),
  at('a2', '호랑이언덕', 0, -272, 10, '언덕 위 산신각', '문고리가 반질반질하다. 사람 손이 닿기엔 조금 낮고, 범이 앞발을 얹기에 꼭 맞는 높이다.'),
  at('a3', '바람벌', 457, -153, 9, '벼랑 끝 정자', '억새는 바다처럼 일렁이고 바다는 억새처럼 사각거린다. 여기 앉으면 둘을 헷갈리게 된다.'),
  at('a4', '범꼬리 모래톱', TAIL.light[0], TAIL.light[1], 13, '범꼬리 등대', '범의 꼬리 끝에 불이 하나. 뱃사람들은 이 불을 보고 “범이 꼬리를 흔든다”고 한다.', 'lamp'),
  at('a5', '범꼬리 모래톱', -531, -22, 11, '모래에 묻힌 배', '뱃머리에 아이 글씨로 ‘우리 배’라고 적혀 있다. 지금은 소라게 일곱 식구가 세 들어 산다.'),
  at('a6', '소금밭', SALT.x, SALT.z, 13, '하늘을 담은 소금밭', '물이 얕게 고인 칸마다 하늘이 한 장씩 들었다. 해가 하늘을 말리면 소금이 된다.'),
  at('a7', '연 언덕', KITE.x, KITE.z, 12, '바람이 모이는 언덕', '들판의 바람이 다 이리로 올라온다. 풀들이 모두 한쪽으로 머리를 빗었다.', 'kite'),
  at('a8', '모래성 물가', DUNE.castle[0], DUNE.castle[1], 9, '아무나 쌓는 모래성', '누가 처음 쌓았는지 아무도 모른다. 지나는 사람마다 한 줌씩 얹는데, 밀물이 들면 처음부터 다시다.', 'castle'),
  // ---------------------------------------------------------------- 흰뫼
  at('b1', '눈꽃벌', 70, -846, 9, '얼음못 정자', '못이 얼 때 물결까지 그대로 얼었다. 누가 던진 돌멩이의 동그라미도 아직 퍼지는 중이다.'),
  at('b2', '흰뫼', 0, -953, 9, '하늘못 어귀', '문은 있는데 담이 없다. 그래도 다들 이 문으로만 지나간다. 산에 들어간다고 알리는 문이라서.'),
  at('b3', '산양 고원', GOAT.arch[0], GOAT.arch[1], 11, '바람 문', '바람이 백 년을 드나들며 뚫은 문이다. 귀를 대면 어디로 가느냐고 묻는 소리가 난다.', 'wind'),
  at('b4', '산양 고원', -452, -1052, 14, '할퀸 자국이 보이는 벼랑', '산 아래로 물길 셋이 나란하다. 산군이 봄을 못 가게 붙잡으려다 할퀸 자국이라고 한다.'),
  at('b5', '물범 곶', FLOE.rock[0], FLOE.rock[1], 10, '물범 바위', '물범들이 배를 깔고 누워 있다. 다가가면 하나가 눈만 뜨고, 옆의 물범을 툭 친다.', 'seal'),
  at('b6', '물범 곶', FLOE.ship[0], FLOE.ship[1], 15, '얼음에 든 배', '돛까지 통째로 얼었다. 얼음 속에서 밥 짓던 김이 아직 피어오르는 모양 그대로다.'),
  at('b7', '더운샘 골', 256, -962, 13, '눈밭의 더운샘', '눈송이가 물에 닿기도 전에 녹는다. 물가의 돌 위에 누가 삶은 달걀 껍데기를 두고 갔다.'),
  // ---------------------------------------------------------------- 해거름
  at('c1', '수숫골', PYRE[0], PYRE[1], 11, '백 년 묵은 달집', '달이 뜨면 태우려고 쌓은 솔가지다. 이 땅에는 달이 뜬 적이 없어서 아직도 기다리고 있다.', 'pyre'),
  at('c2', '감나무 골', GAMGOL.x - 14, GAMGOL.z + 18, 13, '곶감 덕장', '해가 지지 않으니 곶감이 쉬지 않고 익는다. 셀 때마다 몇 개가 모자란다.'),
  at('c3', '달방아 골', MILL.x, MILL.z, 14, '달토끼의 절구', '절구 소리가 조금씩 어긋난다. 귀 기울여 보면 서로 주고받는 말 같다.'),
  at('c4', '붉은 수수밭', FALL.x, FALL.z, 9, '하늘에서 내린 줄', '위를 올려다봐도 끝이 없다. 줄을 잡으니 저 위에서 누가 가만히 마주 잡아당긴다.'),
  at('c5', '해바라기 언덕', SUNHILL.x, SUNHILL.z, 14, '고개 돌린 해바라기', '모두 같은 곳을 본다. 걸려 버린 해가 심심할까 봐 백 년째 눈을 맞춰 준다.'),
  at('c6', '긴 그림자 벌', LONGSHADE.x, LONGSHADE.z, 14, '그림자가 자는 선돌', '돌은 아홉인데 그림자는 열이다. 하나는 돌이 없어서 아무 데나 눕는다.'),
  at('c7', '해 걸린 섬', ISLE.tree[0], ISLE.tree[1], 13, '해가 걸린 뽕나무', '달아나던 해가 가지에 옷자락이 걸렸다. 가까이서 보니 졸린 얼굴이다.', 'sun'),
  at('c8', '해 걸린 섬', ISLE.roost[0], ISLE.roost[1], 11, '금닭의 홰', '새벽마다 울려고 올라앉던 자리다. 발톱 자국이 한 곳에만 깊다. 백 년째 같은 자리에서 때를 기다린다.'),
  // ---------------------------------------------------------------- 미리내
  at('e1', '고래뼈 벌', -214, -2098, 13, '별고래의 머리', '눈이 있던 자리로 별이 드나든다. 이 고래는 바다가 아니라 하늘을 헤엄치다 잠들었다.', 'whale'),
  at('e2', '종소리 언덕', BELLS.frame[0], BELLS.frame[1], 11, '별종 다섯', '종 다섯 개가 저마다 다른 별의 소리를 낸다. 제 차례가 아니면 울리지 않는다.', 'bells'),
  at('e3', '유리 숲', GLASS.x, GLASS.z, 14, '별이 녹아 자란 숲', '별이 떨어진 자리의 모래가 녹아 숲이 되었다. 바람이 불면 숲 전체가 작게 쨍그랑거린다.'),
  at('e4', '소원 언덕', WISH.tree[0], WISH.tree[1], 11, '소원 나무', '가지마다 종이가 매달렸다. 이뤄진 소원은 저절로 하늘로 올라간다고 한다. 빈 가지가 꽤 많다.', 'wish'),
  at('e5', '별시계 마당', DIALS.at[0], DIALS.at[1], 10, '별시계', '해시계는 낮을 재고 별시계는 앞날을 잰다. 하루에 한 번, 한 사람 몫만큼만.', 'dial'),
  at('e6', '별시계 마당', 14, -2246, 10, '별똥 마당', '바닥에 작은 웅덩이가 총총하다. 이 땅의 아이들은 별똥별을 치마폭에 받으며 논다.', 'stars'),
  at('e7', '베틀 골짜기', LOOM.at[0], LOOM.at[1], 12, '직녀의 베틀', '베틀에 걸린 비단이 하늘까지 이어져 있다. 한 올을 튕기니 멀리서 별 하나가 깜박인다.'),
  at('e8', '칠성 고개', DOLMENS.x, DOLMENS.z, 14, '일곱 고인돌', '하늘의 국자와 꼭 같은 자리에 돌이 놓였다. 넷째 돌만 조금 작다. 하늘에서도 넷째 별이 가장 흐리다.'),
  at('e9', '밤의 끝', NIGHT.x, NIGHT.z + 26, 14, '밤의 구멍', '여기서부터는 밤이 아니라 밤이 나오는 곳이다. 손을 뻗으면 손끝부터 저녁이 된다.'),
];
export const SIGHT_BY_ID = Object.fromEntries(SIGHTS.map((s) => [s.id, Object.assign(s, { land: landNo(s.z) })]));
export const sightsOf = (land) => SIGHTS.filter((s) => s.land === land);
export const sightAt = (x, z) => { const l = landNo(z); return SIGHTS.find((s) => s.land === l && Math.abs(s.x - x) < s.r && Math.hypot(s.x - x, s.z - z) < s.r) || null; };

// ---------------------------------------------------------------- 놀이
//   name 단추와 창에 쓰는 이름, verb 단추 글, reach 이만큼 가까이서, day 하루 첫 놀이의 선물 [물건, 수], line 한 줄 소개
export const PLAY = {
  lamp: { name: '등대 불 켜기', verb: '불 켜기', icon: 'flame', reach: 9, day: [['essence', 10], ['bait', 5]], line: '밤이 되면 꺼진 등대에 불을 켠다. 켜 두면 날이 밝을 때까지 온 바다를 비춘다.' },
  kite: { name: '연 날리기', verb: '연 날리기', icon: 'kite', reach: 14, day: [['essence', 8], ['pot_mp1', 5]], line: '바람이 셀 때 줄을 풀고 약할 때 감아서 가장 높이 날린다.' },
  castle: { name: '모래성 쌓기', verb: '한 줌 얹기', icon: 'hand', reach: 7, day: [['essence', 8], ['clam', 2]], line: '때를 맞춰 모래를 얹는다. 모두가 함께 쌓고, 밀물이 들면 사라진다.' },
  wind: { name: '바람 타기', verb: '바람 타기', icon: 'wind', reach: 8, day: [['essence', 20]], line: '바람 문에서 뛰어 흰뫼 하늘을 건넌다.' },
  seal: { name: '물범 먹이 주기', verb: '물고기 주기', icon: 'fish', reach: 11, day: [['essence', 20], ['clam', 3]], line: '물고기 한 마리를 던져 주면 물범들이 손뼉을 친다.' },
  pyre: { name: '달집 태우기', verb: '수수 바치기', icon: 'flame', reach: 9, day: [['essence', 24]], line: '붉은 수수를 여섯 번 바치면 달집에 불이 붙고, 둘레의 모두에게 기운이 깃든다.' },
  sun: { name: '볕 쬐기', verb: '볕 쬐기', icon: 'sun', reach: 11, day: [['essence', 24]], line: '해 밑에 잠깐 앉으면 몸이 데워지고 상처가 아문다.' },
  whale: { name: '고래 노래 듣기', verb: '귀 대기', icon: 'hand', reach: 11, day: [['essence', 28]], line: '머리뼈에 귀를 대면 아주 낮은 노래가 들린다.' },
  bells: { name: '별종 가락', verb: '종 울리기', icon: 'bell', reach: 9, day: [['essence', 30], ['star_iron', 1]], line: '종이 울린 차례를 듣고 그대로 따라 친다. 맞힐수록 가락이 길어진다.' },
  wish: { name: '소원등 띄우기', verb: '소원 빌기', icon: 'lantern', reach: 9, day: [['essence', 28]], line: '소원을 하나 골라 등에 적어 하늘로 올린다. 다른 이들이 띄운 소원도 읽을 수 있다.' },
  dial: { name: '오늘의 별점', verb: '별점 보기', icon: 'star', reach: 8, day: [['essence', 28]], line: '하루에 한 번, 오늘의 별자리가 한 시간 동안 힘을 빌려준다.' },
  stars: { name: '별똥별 받기', verb: '별똥별 받기', icon: 'star', reach: 10, day: [['essence', 30], ['star_iron', 1]], line: '빛나는 자리로 달려가 떨어지는 별을 받는다.' },
};
export const PLAY_IDS = Object.keys(PLAY);
export const playSight = (k) => SIGHTS.find((s) => s.act === k);
export const playNear = (x, z) => { const s = sightAt(x, z) || SIGHTS.find((o) => o.act && o.land === landNo(z) && Math.hypot(o.x - x, o.z - z) < PLAY[o.act].reach); return s && s.act && Math.hypot(s.x - x, s.z - z) < PLAY[s.act].reach ? s : null; };

// 한 번에 하나만 깃드는 기운(먼저 것은 새것으로 바뀐다)
export const BOON = {
  lamp: { name: '등댓불', min: 30, luck: 0.08, what: '30분 동안 행운 +8%' },
  sun: { name: '따뜻한 볕', min: 25, mhp: 0.05, regen: 6, warm: 1, what: '25분 동안 최대 체력 +5%, 추위를 덜 탄다' },
  whale: { name: '고래의 노래', min: 25, mpr: 0.2, cdr: 0.04, what: '25분 동안 기력이 빨리 차고 기술 대기 시간 -4%' },
  pyre: { name: '달집의 불기운', min: 25, atk: 0.04, xp: 0.08, what: '25분 동안 공격력 +4%, 경험치 +8%' },
  wish: { name: '품은 소원', min: 25, luck: 0.06, gold: 0.06, what: '25분 동안 행운 +6%, 엽전 +6%' },
  castle: { name: '함께 쌓은 성', min: 25, def: 0.06, gold: 0.06, what: '25분 동안 방어력 +6%, 엽전 +6%' },
};
// 별점: 날과 사람으로 정해진다. 글은 별자리가 하는 말
export const STARS_SAY = [
  { name: '범 자리', atk: 0.05, what: '공격력 +5%', say: '앞만 보고 걸어도 되는 날이다. 뒤는 별이 본다.' },
  { name: '거북 자리', def: 0.08, mhp: 0.03, what: '방어력 +8%, 최대 체력 +3%', say: '느려도 괜찮은 날이다. 서두른 별은 다 떨어졌다.' },
  { name: '두루미 자리', cdr: 0.05, sta: 0.08, what: '기술 대기 시간 -5%, 기력 +8%', say: '몸이 가벼운 날이다. 먼 길을 이런 날에 가라.' },
  { name: '여우 자리', crit: 0.04, what: '치명타 +4%', say: '눈이 밝은 날이다. 다만 남의 비밀은 모른 척해 주어라.' },
  { name: '두꺼비 자리', luck: 0.1, gold: 0.08, what: '행운 +10%, 엽전 +8%', say: '주머니가 묵직해지는 날이다. 주운 것 가운데 하나는 돌려주어라.' },
  { name: '수달 자리', xp: 0.07, what: '경험치 +7%', say: '배우는 것이 잘 들어오는 날이다. 물장구도 배움이다.' },
];
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; return h >>> 0; };
export const starOf = (day, who) => hash(day + '|' + who) % STARS_SAY.length;

export const WISHES = ['모두 무사히 돌아오게 해 주세요', '오늘보다 조금만 더 강해지게 해 주세요', '잃어버린 것을 찾게 해 주세요', '그 사람이 저를 기억하게 해 주세요', '배부르고 등 따숩게 해 주세요', '친구가 생기게 해 주세요', '전설을 한 번만 보게 해 주세요', '아픈 사람이 낫게 해 주세요', '이 언덕에 오래오래 봄이 있게 해 주세요', '별일 없는 하루를 주세요'];
export const WISH_KEEP = 16;        // 나무에 매달려 남는 소원 수

export const PYRE_COST = 3, PYRE_NEED = 6, PYRE_MS = 8 * 60e3, PYRE_R = 26;          // 한 번에 바치는 수수, 불이 붙는 횟수, 타는 시간, 기운이 닿는 거리
export const CASTLE_FULL = 60, CASTLE_TAPS = 6, TIDE_MS = 40 * 60e3;                    // 다 쌓은 높이, 한 번에 얹는 수, 밀물이 드는 틈
export const castleTall = (n) => Math.min(1, n / CASTLE_FULL);
export const KITE_SEC = 34, KITE_MAX = 400, kiteCap = (sec) => Math.min(KITE_MAX, 24 + sec * 14);     // 연이 그 시간에 오를 수 있는 가장 높은 데
export const BELL_N = 5, BELL_FIRST = 3, BELL_ROUNDS = 5;                              // 종 수, 첫 가락 길이, 가락 수
export const BELL_HZ = [523.3, 587.3, 659.3, 784, 880];                                // 도 레 미 솔 라
export const STAR_N = 12, STAR_LEAD = 2.7, STAR_GAP = 2.15, STAR_R = 2.6;              // 별똥별 수, 떨어지는 데 걸리는 시간, 사이, 받을 수 있는 거리
export const WIND_TO = [
  { id: 'hin', name: '흰여울 마을', x: 10, z: -748, dur: 9.5, h: 40 },
  { id: 'peak', name: '하늘못 어귀', x: 0, z: -938, dur: 8.6, h: 42 },
  { id: 'floe', name: '물범 곶', x: 398, z: -872, dur: 12.5, h: 60 },
];

// ---------------------------------------------------------------- 저장: { s: [찾은 볼거리], day, d: { 놀이: 오늘 한 수 }, b: { kite, bells, stars 가장 잘한 값 }, n: 다 더한 놀이 수 }
const PEAK = { kite: KITE_MAX, bells: BELL_ROUNDS, stars: STAR_N };
export function cleanSg(raw) {
  const out = { s: [], day: '', d: {}, b: { kite: 0, bells: 0, stars: 0 }, n: 0 };
  if (!raw || typeof raw !== 'object') return out;
  if (Array.isArray(raw.s)) for (const s of raw.s) if (typeof s === 'string' && Object.hasOwn(SIGHT_BY_ID, s) && !out.s.includes(s)) out.s.push(s);
  if (typeof raw.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(raw.day)) { out.day = raw.day; for (const k of PLAY_IDS) { const v = raw.d?.[k] | 0; if (v > 0) out.d[k] = Math.min(999, v); } }
  for (const k in PEAK) out.b[k] = Math.max(0, Math.min(PEAK[k], Math.floor(Number(raw.b?.[k]) || 0)));
  out.n = Math.max(0, Math.min(1e6, raw.n | 0));
  return out;
}
export const rollSg = (sg, now) => { const d = dayKey(now); if (sg.day === d) return false; sg.day = d; sg.d = {}; return true; };
export const playedToday = (sg, k, now) => (sg.day === dayKey(now) ? sg.d[k] || 0 : 0);
export const landDone = (sg, land) => sightsOf(land).every((s) => sg.s.includes(s.id));
export const landFound = (sg, land) => sightsOf(land).filter((s) => sg.s.includes(s.id)).length;
export const SIGHT_LANDS = LANDS.map((l, i) => ({ n: i, name: l.name }));
