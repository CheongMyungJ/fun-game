// 짐수레 무역길: 소가 끄는 수레에 짐을 싣고 길을 떠나 다른 마을에 판다. 서버와 화면이 함께 쓴다.
//   길은 큰길(산적이 드묾)과 샛길(위험하지만 웃돈을 받음) 둘. 돌과 웅덩이를 피해 몰고, 길에서 만나는 일을 풀어 가며, 남은 짐의 상태만큼 값을 받는다
//   저장(p.van): { c 상단 신용, n 다녀온 수, day, d 오늘 제값 받은 수, ox 소 털빛, name 소 이름, b 소의 정, far 가장 비싸게 판 한 번, trip 가던 길 | null }
import { clamp, mulberry32 } from './noise.js';
import { RUN_SPEED } from './constants.js';
import { deckAt, groundHeight, walkable } from './world.js';
import { insideSolid } from './collision.js';
import { WAYS } from './vanways.js';
import { dayKey } from './day.js';

export const VAN = {
  lv: 8, paid: 4,             // 이 레벨부터. 하루 제값(신용·경험치)을 받는 수
  walk: 5.6, trot: 8.4,       // 걸음과 몰아치는 걸음(m/s). 짐 하나에 heavy 만큼 느려진다
  heavy: 0.16, calm: 4.4,     // 소에게 맡기면 calm 으로 길을 따라간다. calm 아래에서는 돌을 밟아도 덜컹이지 않는다
  trotSec: 5, rest: 9,        // 몰아치는 시간, 다시 기운을 차리는 시간(초)
  road: 5.5,                  // 길 가운데서 이만큼까지가 길이다. 벗어나면 느려지고 내내 덜컹인다
  off: 0.72, cover: 0.82,     // 길 밖, 거적을 덮었을 때의 빠르기
  reach: 4.6, end: 9,         // 수레에 오르는 거리, 다 왔다고 치는 거리
  lost: 70, guard: 45,        // 산적이 이만큼 달아나면 짐을 잃는다. 호위 몫을 받는 거리
  share: 0.25, wild: 1.35,    // 호위 한 사람의 삯(번 돈의 몫), 샛길의 웃돈
  par: 5.6, soon: 0.08,       // 몰고 간 시간이 이 빠르기보다 빠르면 '제때 닿은 짐'으로 웃돈을 받는다
  quit: 0.6,                  // 도중에 그만두면 짐값의 이만큼을 돌려받는다
  nameMax: 6,
};
// ---------------------------------------------------------------- 상단의 등급
export const RANKS = [
  { need: 0, name: '떠돌이 장수', slots: 3, cart: 0, soft: 1, up: '맨 수레와 누렁소 한 마리' },
  { need: 25, name: '봇짐장수', slots: 3, cart: 1, soft: 0.88, up: '짚을 댄 바퀴와 거적 지붕. 덜컹임이 줄어듭니다' },
  { need: 80, name: '장돌뱅이', slots: 4, cart: 1, soft: 0.88, up: '짐칸이 하나 늘어납니다' },
  { need: 190, name: '보부상', slots: 4, cart: 2, soft: 0.76, up: '쇠테 두른 바퀴와 등롱 단 새 수레' },
  { need: 380, name: '객주', slots: 5, cart: 2, soft: 0.76, up: '짐칸이 하나 늘어납니다' },
  { need: 720, name: '대객주', slots: 5, cart: 3, soft: 0.64, up: '단청 입힌 수레와 범무늬 칡소' },
  { need: 1250, name: '거상', slots: 6, cart: 3, soft: 0.55, up: '짐칸 여섯과 상단 깃발' },
];
export const rankOf = (c) => { let r = 0; while (r < RANKS.length - 1 && c >= RANKS[r + 1].need) r++; return r; };
// 소. rank: 상단이 이만큼 커지면 고를 수 있다
export const OXEN = {
  nureong: { name: '누렁소', rank: 0, desc: '순하고 힘센 누런 소' },
  geomjeong: { name: '검정소', rank: 1, desc: '밤길에도 겁이 없는 검은 소' },
  huin: { name: '흰소', rank: 3, desc: '눈처럼 흰 귀한 소' },
  chik: { name: '칡소', rank: 5, desc: '범처럼 줄무늬가 진 소. 산적도 멀리서 보고 움찔한다' },
};
export const OX_IDS = Object.keys(OXEN);
const OX_NAMES = ['누렁이', '복실이', '워낭이', '순둥이', '달구지', '뚜벅이', '콩알이', '느림보'];
// 소의 정: 길을 함께할수록 쌓여 오래 달린다
export const BOND = [0, 4, 12, 26, 48, 80];
export const bondOf = (b) => { let r = 0; while (r < BOND.length - 1 && b >= BOND[r + 1]) r++; return r; };
export const trotSec = (b) => VAN.trotSec + bondOf(b) * 0.6;

// ---------------------------------------------------------------- 짐
// 막짐(b) 튼튼하다 · 젖는 짐(w) 비에 약하다 · 깨지는 짐(f) 덜컹이면 상한다 · 귀한 짐(d) 산적이 노린다
export const TRAITS = {
  b: { name: '튼튼한 짐', short: '튼튼', mul: 1, jolt: 0.35, wet: 0.25, tip: '웬만해서는 상하지 않습니다' },
  w: { name: '젖는 짐', short: '젖음', mul: 1.35, jolt: 0.45, wet: 1, tip: '비가 오면 거적을 덮어야 합니다' },
  f: { name: '깨지는 짐', short: '깨짐', mul: 1.5, jolt: 1, wet: 0.2, tip: '돌과 웅덩이를 피해 몰아야 합니다' },
  d: { name: '귀한 짐', short: '귀함', mul: 1.8, jolt: 0.5, wet: 0.5, tip: '소문을 듣고 산적이 더 붙습니다' },
};
const G = (id, name, k, line) => ({ id, name, k, line });
// 짐을 싣고 부리는 자리. at 수레가 서는 자리는 길의 끝점에서 정해진다
export const STOPS = {
  beomgol: { land: 0, name: '범골 마을', who: '만석', goods: [G('rice', '볏섬', 'b', '가을걷이한 햅쌀'), G('paper', '범골 한지', 'w', '닥나무로 뜬 종이'), G('honey', '꿀단지', 'f', '들꽃 꿀이 찰랑인다')] },
  naru: { land: 0, name: '해오름 나루', who: '금동', goods: [G('dried', '말린 조기', 'b', '바닷바람에 꾸덕꾸덕'), G('salt', '천일염', 'w', '비를 맞으면 녹는다'), G('pearl', '진주 상자', 'd', '해녀가 건진 진주')] },
  sanchae: { land: 0, name: '구름재 산채', who: '흑돌', goods: [G('timber', '참나무 널', 'b', '한 백 년은 가는 나무'), G('charcoal', '참숯 가마니', 'w', '젖으면 불이 안 붙는다'), G('antler', '산채 녹용', 'd', '깊은 산의 약재')] },
  salt: { land: 0, name: '소금밭', who: '염부 어르신', goods: [G('seaweed', '햇미역 다발', 'b', '짭조름한 갯내'), G('whitesalt', '꽃소금', 'w', '새벽에만 걷는 소금'), G('jeot', '새우젓 독', 'f', '뚜껑이 덜그럭거린다')] },
  light: { land: 0, name: '범꼬리 등대', who: '불씨 영감', goods: [G('drift', '떠내려온 나무', 'b', '먼 바다를 건너온 나무'), G('oil', '등대 기름 독', 'f', '엎지르면 큰일 난다'), G('coral', '붉은 산호', 'd', '꼬리 끝 바위에서 땄다')] },
  hin: { land: 1, name: '흰여울 마을', who: '달포', goods: [G('fur', '토끼털 누비', 'b', '두툼하고 가볍다'), G('icehoney', '얼음꿀 단지', 'f', '겨울잠 자는 벌이 모았다'), G('sable', '담비 털', 'd', '남쪽 부자들이 줄을 선다')] },
  goat: { land: 1, name: '산양 고원', who: '바위솔', goods: [G('wool', '산양 털실', 'w', '젖으면 엉겨 붙는다'), G('cheese', '산양젖 묵', 'b', '돌처럼 굳혀 두었다'), G('horn', '빠진 산양 뿔', 'd', '저절로 빠진 것만 줍는다')] },
  floe: { land: 1, name: '물범 곶', who: '흰코', goods: [G('icefish', '언 대구', 'b', '두드리면 쇳소리가 난다'), G('icelamp', '얼음 등잔', 'f', '속에 불을 켜도 녹지 않는다'), G('amber', '파도 호박', 'd', '빙산 속에서 나온 돌')] },
  susu: { land: 2, name: '수숫골 마을', who: '마른손', goods: [G('sorghum', '붉은 수수', 'b', '해 질 녘에만 여문다'), G('gotgam', '곶감 두름', 'w', '비를 맞으면 곰팡이가 핀다'), G('redpot', '붉은 옹기', 'f', '노을빛 흙으로 빚었다')] },
  sunhill: { land: 2, name: '해바라기 언덕', who: '씨앗 아재', goods: [G('seed', '해바라기 씨', 'b', '자루마다 고소하다'), G('dye', '노을 물감', 'f', '항아리마다 저녁이 담겼다'), G('sunsilk', '금빛 명주', 'd', '해바라기 실로 짰다')] },
  isle: { land: 2, name: '해 걸린 섬', who: '삼족이', goods: [G('embers', '해 부스러기 숯', 'w', '물이 닿으면 꺼진다'), G('sunglass', '햇빛 유리', 'f', '들여다보면 눈이 부시다'), G('feather', '금빛 깃털', 'd', '세 발 까마귀가 떨군 것')] },
  star: { land: 3, name: '별나루 마을', who: '돛대', goods: [G('sail', '낡은 돛폭', 'b', '하늘을 건넌 배의 돛'), G('dew', '은하 이슬병', 'f', '새벽마다 한 병씩'), G('nightsilk', '밤하늘 비단', 'd', '어두운 데서 별이 뜬다')] },
  whale: { land: 3, name: '고래뼈 벌', who: '너울', goods: [G('bone', '고래 뼈 기둥', 'b', '웬만한 바위보다 단단하다'), G('spout', '고래 숨 풍선', 'f', '터지면 휘파람 소리가 난다'), G('ambergris', '별고래 향', 'd', '한 줌이면 집 한 채')] },
  glass: { land: 3, name: '유리 숲', who: '맑음 할멈', goods: [G('sand', '별 모래', 'w', '젖으면 빛을 잃는다'), G('goblet', '별유리 잔', 'f', '부딪치면 노래한다'), G('leaf', '유리 잎사귀', 'd', '천 년에 한 잎 진다')] },
  wish: { land: 3, name: '소원 언덕', who: '소원이', goods: [G('lantern', '소원 등', 'w', '종이라 비에 약하다'), G('rope', '새끼 금줄', 'b', '소원만큼 꼬아 두었다'), G('starstone', '떨어진 별 조각', 'd', '아직 따뜻하다')] },
};
export const STOP_IDS = Object.keys(STOPS);
const GOODS = Object.fromEntries(STOP_IDS.flatMap((s) => STOPS[s].goods.map((g) => [g.id, { ...g, from: s }])));
export const goodOf = (id) => (typeof id === 'string' && Object.hasOwn(GOODS, id) ? GOODS[id] : null);
export const GOOD_IDS = Object.keys(GOODS);

// ---------------------------------------------------------------- 땅마다의 벌이와 산적
export const LANDS = [
  { lv: 8, foe: [8, 28], gain: 250, who: '산적', chief: '털보 두령' },
  { lv: 30, foe: [30, 37], gain: 760, who: '눈밭 산적', chief: '서릿발 두령' },
  { lv: 38, foe: [38, 43], gain: 1150, who: '고갯길 도적', chief: '붉은 두령' },
  { lv: 41, foe: [41, 50], gain: 1450, who: '별도둑', chief: '그믐 두령' },
];
// ---------------------------------------------------------------- 길: 좌표는 tools/vanways.js 가 만들어 둔다
const LINK = { naru: ['beomgol', 'naru'], sanchae: ['beomgol', 'sanchae'], haean: ['naru', 'sanchae'], salt: ['beomgol', 'salt'], light: ['sanchae', 'light'], goat: ['hin', 'goat'], floe: ['hin', 'floe'], sunhill: ['susu', 'sunhill'], isle: ['susu', 'isle'], whale: ['star', 'whale'], wish: ['star', 'wish'], glass: ['star', 'glass'] };
export const ROUTES = Object.keys(LINK).map((id) => ({ id, a: LINK[id][0], b: LINK[id][1] }));
export const ROUTE = Object.fromEntries(ROUTES.map((r) => [r.id, r]));
// 그 자리에서 갈 수 있는 곳: [{ id, to, land }]
export const outOf = (s) => ROUTES.filter((r) => r.a === s || r.b === s).map((r) => ({ id: r.id, to: r.a === s ? r.b : r.a }));

// 꺾인 자리를 둥글린 길. 앞뒤로 쓰므로 한 번만 만든다
const round2 = (v) => Math.round(v * 100) / 100, cache = new Map();
// { p: [[x,z]…], s: [처음부터의 거리…], len }
export function wayOf(id, from, wild) {
  const key = id + (from === ROUTE[id].a ? '>' : '<') + (wild ? 1 : 0); let w = cache.get(key); if (w) return w;
  const q = WAYS[id][wild ? 1 : 0], p = [q[0].slice()]; for (let i = 1; i < q.length; i++) { const [a, b] = [q[i - 1], q[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.6)); for (let k = 1; k <= n; k++) p.push([round2(a[0] + (b[0] - a[0]) * k / n), round2(a[1] + (b[1] - a[1]) * k / n)]); } if (from !== ROUTE[id].a) p.reverse();
  const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  w = { p, s, len: s.at(-1) }; cache.set(key, w); return w;
}
// 길의 d 미터 자리: [x, z, 나아가는 방향]
export function spotOn(w, d) { d = clamp(d, 0, w.len); let i = 1; while (i < w.s.length - 1 && w.s[i] < d) i++; const [a, b] = [w.p[i - 1], w.p[i]], L = w.s[i] - w.s[i - 1] || 1, k = (d - w.s[i - 1]) / L; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[0] - a[0], b[1] - a[1])]; }
// (x,z) 에서 가장 가까운 길의 자리: [거리 d, 길 가운데서 벗어난 만큼]. 앞서 있던 d0 둘레만 살핀다
export function onWay(w, x, z, d0 = -1) {
  let bd = 1e9, at = 0; for (let i = 1; i < w.p.length; i++) { if (d0 >= 0 && (w.s[i] < d0 - 45 || w.s[i - 1] > d0 + 60)) continue; const [a, b] = [w.p[i - 1], w.p[i]], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, k = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L2, 0, 1), q = Math.hypot(a[0] + dx * k - x, a[1] + dz * k - z); if (q < bd) { bd = q; at = w.s[i - 1] + Math.sqrt(L2) * k; } }
  return d0 >= 0 && bd > 80 ? onWay(w, x, z) : [at, bd];
}
// (x,z) 가 수레길에서 r 미터 안인가. 나무와 바위가 길 위에 서지 않게 할 때 쓴다
let strip = null;
export function onVanRoad(x, z, r = 3) {
  if (!strip) { strip = new Map(); for (const two of Object.values(WAYS)) for (const p of two) for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5)); for (let k = 0; k <= n; k++) { const X = a[0] + (b[0] - a[0]) * k / n, Z = a[1] + (b[1] - a[1]) * k / n, c = Math.floor(X / 8) * 4096 + Math.floor(Z / 8); if (!strip.has(c)) strip.set(c, []); strip.get(c).push(X, Z); } } }
  const cx = Math.floor(x / 8), cz = Math.floor(z / 8); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = strip.get((cx + i) * 4096 + cz + j); if (l) for (let k = 0; k < l.length; k += 2) if (Math.hypot(l[k] - x, l[k + 1] - z) < r) return true; }
  return false;
}
// 짐을 부리는 자리(길의 끝)와 그 방향. 마을마다 길이 여럿이면 자리도 여럿이다
// 길의 끝점은 다듬어도 그대로이므로 길을 다 만들지 않고 얻는다(처음 켤 때 화면이 멈추지 않게)
export const depotsOf = (s) => outOf(s).map((o) => { const p = WAYS[o.id][0], [a, b] = ROUTE[o.id].a === s ? [p[0], p[1]] : [p.at(-1), p.at(-2)]; return { id: o.id, to: o.to, x: a[0], z: a[1], r: Math.atan2(b[0] - a[0], b[1] - a[1]) }; });
export const DEPOTS = STOP_IDS.flatMap((s) => { const out = []; for (const d of depotsOf(s)) if (!out.some((q) => Math.hypot(q.x - d.x, q.z - d.z) < 14)) out.push({ s, x: d.x, z: d.z, r: d.r }); return out; });

// ---------------------------------------------------------------- 길바닥: 돌, 웅덩이, 부러진 가지는 피하고 풀은 소가 먹는다
export const BUMPS = { rock: { hurt: 5, r: 1.25 }, hole: { hurt: 4, r: 1.35 }, log: { hurt: 6, r: 1.5 }, grass: { hurt: 0, r: 1.6 } };
export function bumpsOf(id, from, wild, seed) {
  const w = wayOf(id, from, wild), R = mulberry32(seed ^ 0x51ed27), out = [], gap = wild ? 13 : 17; let d = 30, side = R() < 0.5 ? -1 : 1;
  while (d < w.len - 24) {
    const u = R(), k = u < 0.18 ? 'grass' : u < 0.52 ? 'rock' : u < 0.84 ? 'hole' : 'log', [x, z, r] = spotOn(w, d); side = R() < 0.72 ? -side : side; const off = side * (0.4 + R() * 2.3), bx = round2(x + Math.cos(r) * off), bz = round2(z - Math.sin(r) * off);
    if (deckAt(bx, bz, 3) === -Infinity && !insideSolid(bx, bz, 1.2) && groundHeight(bx, bz) > -0.2) out.push({ k, x: bx, z: bz, r: round2(R() * 6.28), d: Math.round(d) });
    d += gap * (0.55 + R() * 0.9);
  }
  return out;
}

// ---------------------------------------------------------------- 길에서 만나는 일
//   foe 산적 · stuck 바퀴가 빠짐 · rain 소나기 · guest 길손 · toll 길세 받는 도깨비 · ox 소가 멈춤 · find 떨어진 보따리
export const EVENTS = ['foe', 'stuck', 'rain', 'guest', 'toll', 'ox', 'find'];
export function eventsOf(id, from, wild, seed, dear = 0) {
  const w = wayOf(id, from, wild), R = mulberry32(seed ^ 0x2f6e2b), n = (wild ? 4 : 3) + (w.len > 650 ? 1 : w.len < 260 ? -1 : 0), W = { foe: wild ? 1.6 : 0.7, stuck: 1, rain: 1, guest: 1.3, toll: wild ? 1.1 : 0.7, ox: 1.1, find: 0.8 }, list = [];
  const need = (wild ? 1 : 0) + (dear > 0 ? 1 : 0); for (let i = 0; i < need && i < n; i++) list.push('foe');
  while (list.length < n) { const can = EVENTS.filter((k) => list.filter((q) => q === k).length < (k === 'foe' ? 2 : 1)); let s = can.reduce((a, k) => a + W[k], 0) * R(), k = can[0]; for (const q of can) { s -= W[q]; if (s < 0) { k = q; break; } } list.push(k); }
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  // 산적 둘이 잇달아 나오지 않게 사이를 벌린다
  for (let i = 1; i < list.length; i++) if (list[i] === 'foe' && list[i - 1] === 'foe') { const j = list.findIndex((k, q) => k !== 'foe' && Math.abs(q - i) > 1 || (k !== 'foe' && q > i)); if (j >= 0) [list[i], list[j]] = [list[j], list[i]]; }
  // 다리 위에서는 아무 일도 일어나지 않는다(길손이 물에 서지 않게)
  const wet = (d) => [0, 4, -3].some((q) => { const [x, z] = spotOn(w, d + q); return deckAt(x, z, 3) !== -Infinity; }), last = Math.round(w.len - VAN.end - 8), dry = (d) => { let q = d; while (q < last && wet(q)) q += 3; if (q >= last) for (q = Math.min(d, last); q > 20 && wet(q); q -= 3); return q; };
  return list.map((k, i) => ({ k, d: dry(Math.round(w.len * (0.13 + (0.76 * (i + 0.25 + R() * 0.5)) / list.length))), v: Math.floor(R() * 1e6) }));
}
// 길손. good 태우면 좋은 일 | bad 나쁜 일. look 은 겉모습, hint 는 자세히 살폈을 때 보이는 것
export const GUESTS = [
  { id: 'farmer', good: 1, name: '장 보러 가는 농부', look: 'guest_farmer', say: '다리가 천근만근이오. 저 앞까지만 얻어 탑시다.', hint: '짚신이 다 해졌고 손에는 굳은살이 박였다. 지게에서 풋고추 냄새가 난다.', thanks: '덕분에 살았소. 이거라도 받으시오.', gift: 'gold' },
  { id: 'child', good: 1, name: '길 잃은 아이', look: 'guest_child', say: '집에 가는 길을 모르겠어요…. 태워 주시면 안 돼요?', hint: '눈가에 마른 눈물 자국이 있다. 소매에 이름을 수놓은 실이 보인다.', thanks: '엄마다! 고맙습니다!', gift: 'credit' },
  { id: 'sage', good: 1, name: '흰 수염 노인', look: 'guest_sage', say: '늙은이 하나 더 탄다고 소가 힘들어하겠나.', hint: '먼 길을 온 듯한데 신에 흙이 하나도 없다. 소가 먼저 고개를 숙인다.', thanks: '허허, 앞길은 내가 쓸어 두었네.', gift: 'clear' },
  { id: 'singer', good: 1, name: '떠돌이 소리꾼', look: 'guest_singer', say: '삯은 노래로 치르리다. 한 자락 어떻소?', hint: '북채를 쥔 손이 가만있지를 못한다. 목에 두른 수건이 땀에 절었다.', thanks: '소 걸음에 장단이 절로 붙는구려!', gift: 'trot' },
  { id: 'fox', good: 0, name: '고운 아가씨', look: 'guest_fox', say: '해가 지기 전에 고개를 넘어야 하는데… 부탁드려요.', hint: '치맛자락 밑에서 붉은 털끝이 살랑거린다. 짐 쪽을 보며 자꾸 침을 삼킨다.', bad: '아가씨가 재주를 넘더니 짐 하나를 물고 달아납니다!', harm: 'steal' },
  { id: 'spy', good: 0, name: '점잖은 선비', look: 'guest_spy', say: '과거 보러 가는 길이오. 동행합시다.', hint: '책 보따리가 유난히 납작하고, 도포 자락 사이로 칼자루가 비친다.', bad: '선비가 휘파람을 불자 숲에서 산적이 튀어나옵니다!', harm: 'foe' },
  { id: 'wet', good: 0, name: '젖은 옷의 여인', look: 'guest_wet', say: '강 건너까지만… 태워 주세요….', hint: '비도 안 왔는데 옷에서 물이 뚝뚝 떨어진다. 발밑에 그림자가 없다.', bad: '여인이 사라진 자리에 물이 흥건합니다. 짐이 젖었습니다!', harm: 'wet' },
];
// 소가 왜 섰나. 몸짓을 보고 알맞은 것을 해 준다
export const OX_CARE = ['water', 'hay', 'scratch', 'bell'];
export const CARE = { water: { name: '물을 먹인다', sign: '혀로 코를 자꾸 핥으며 냇물 쪽을 봅니다.' }, hay: { name: '여물을 준다', sign: '배에서 꼬르륵 소리가 나고 땅의 풀을 자꾸 킁킁거립니다.' }, scratch: { name: '등을 긁어 준다', sign: '꼬리로 등을 철썩철썩 치고 수레에 몸을 비빕니다.' }, bell: { name: '워낭을 고친다', sign: '고개를 갸웃갸웃 흔드는데 방울 소리가 나지 않습니다.' } };
// 떨어진 보따리. good 싣고 가면 이득, bad 산적의 미끼
export const FINDS = [
  { good: 1, say: '길가에 보따리 하나가 떨어져 있습니다.', hint: '매듭이 풀려 있고, 방금 지나간 바퀴 자국이 옆에 나 있다. 앞서 간 장수가 흘린 모양이다.' },
  { good: 0, say: '길가에 보따리 하나가 떨어져 있습니다.', hint: '보따리에 가는 실이 묶여 숲으로 이어진다. 덤불이 살짝 움직였다.' },
];
export const tollOf = (lv, land) => Math.round((40 + lv * 9) * (1 + land * 0.35) / 10) * 10;
export const PUSHES = 3;            // 빠진 바퀴를 미는 수
// 영차: 표시가 오가는 자리(-1~1)와 힘이 실리는 가운데(폭 PUSH.w). 미는 때 t(ms)가 맞으면 1, 아니면 0
export const PUSH = { sec: 1.25, w: 0.3 };
export const pushMark = (t, seed, n) => Math.sin((t / 1000 / (PUSH.sec * (1 - n * 0.12))) * Math.PI + (seed % 7) - 1.57);
export const pushAt = (t, seed, n) => (Math.abs(pushMark(t, seed, n)) <= PUSH.w + 0.04 ? 1 : 0);

// ---------------------------------------------------------------- 셈
const long = (id, from, wild) => Math.pow(wayOf(id, from, wild).len / 450, 0.92);
// 짐 하나: { cost 짐값, gain 성한 채로 닿았을 때 남는 돈 }
export function dealOf(good, id, from, wild) { const g = GOODS[good], L = LANDS[STOPS[from].land], gain = L.gain * TRAITS[g.k].mul * long(id, from, 0) * (wild ? VAN.wild : 1); return { cost: Math.round(gain * 1.3 / 10) * 10, gain: Math.round(gain / 10) * 10 }; }
// 상태(0~100)에 따라 받는 몫. 95 부터는 '온전한 짐'
export const priceMul = (c) => (c >= 95 ? 1.06 : c >= 80 ? 1 : 0.35 + (c / 80) * 0.65);
export const condWord = (c) => (c >= 95 ? '온전함' : c >= 80 ? '좋음' : c >= 55 ? '흠집' : c >= 30 ? '상함' : '엉망');
export const creditOf = (id, from, wild, mul) => Math.max(1, Math.round(10 * long(id, from, wild) * (wild ? 1.3 : 1) * mul));
export const foeLv = (land, lv) => clamp(lv, ...LANDS[land].foe);
// 수레의 빠르기. o: { n 짐 수, trot, off 길 밖, cover }
export const vanSpeed = (o) => ((o.trot ? VAN.trot : VAN.walk) - VAN.heavy * (o.n || 0)) * (o.off ? VAN.off : 1) * (o.cover ? VAN.cover : 1);
// 제때 닿았나. 길이 len 을 sec 초 동안 몰았다(싸우거나 이야기하느라 선 동안은 치지 않는다)
export const inTime = (len, sec) => sec <= len / VAN.par;
export const VAN_MAX = Math.max(VAN.trot, RUN_SPEED) + 0.4;
// 덜컹: 빠를수록 크게 상한다. k 상단의 바퀴(soft), v 빠르기
export const joltOf = (hurt, trait, soft, v) => hurt * TRAITS[trait].jolt * soft * clamp((v - VAN.calm) / 2.6, 0, 1.4);

// ---------------------------------------------------------------- 저장
const int = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : a);
export const NAME_RE = /^[가-힣a-zA-Z0-9]{1,6}$/;
export function cleanVan(raw) {
  const o = { c: 0, n: 0, day: '', d: 0, g: 0, ox: 'nureong', name: OX_NAMES[0], b: 0, far: 0, trip: null }; if (!raw || typeof raw !== 'object') return o;
  o.c = int(raw.c, 0, 1e7); o.n = int(raw.n, 0, 1e7); o.d = int(raw.d, 0, 999); o.g = int(raw.g, 0, 999); o.b = int(raw.b, 0, 1e6); o.far = int(raw.far, 0, 1e9); if (typeof raw.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.day)) o.day = raw.day;
  if (Object.hasOwn(OXEN, raw.ox) && OXEN[raw.ox].rank <= rankOf(o.c)) o.ox = raw.ox; if (typeof raw.name === 'string' && NAME_RE.test(raw.name)) o.name = raw.name;
  const t = raw.trip, R = t && Object.hasOwn(ROUTE, t.id) ? ROUTE[t.id] : null;
  if (R && (t.from === R.a || t.from === R.b) && Array.isArray(t.load) && t.load.length <= 7 && Number.isFinite(t.x) && Number.isFinite(t.z) && Number.isFinite(t.d)) {
    const load = t.load.filter((q) => q && goodOf(q.id) && Number.isFinite(q.c)).map((q) => ({ id: q.id, c: clamp(q.c, 0, 100), cost: int(q.cost, 0, 1e6), gain: int(q.gain, 0, 1e6) }));
    if (load.length) o.trip = { id: t.id, from: t.from, wild: t.wild ? 1 : 0, seed: int(t.seed, 0, 2 ** 31), x: t.x, z: t.z, r: Number(t.r) || 0, d: clamp(t.d, 0, 5000), i: int(t.i, 0, 20), load, n0: int(t.n0, 1, 9), pay: int(t.pay, 0, 1e7), clear: t.clear ? 1 : 0, bonus: int(t.bonus, 0, 60), dear: t.dear ? 1 : 0, sec: Number.isFinite(t.sec) ? clamp(t.sec, 0, 1e5) : 0 };
  }
  return o;
}
export function rollVan(v, now) { const k = dayKey(now); if (v.day === k) return false; v.day = k; v.d = v.g = 0; return true; }
// 수레의 모습: van.<수레>.<소>.<짐의 성질들>.<거적>.<길손>
export const vanCode = (v, load, cover = 0, guest = '') => `van.${RANKS[rankOf(v.c)].cart}.${v.ox}.${load.map((q) => goodOf(q.id)?.k || 'b').join('')}.${cover ? 1 : 0}.${guest || ''}`;
export const vanParse = (look) => { const [, cart, ox, load, cover, guest] = String(look).split('.'); return { cart: clamp(Number(cart) || 0, 0, 3), ox: Object.hasOwn(OXEN, ox) ? ox : 'nureong', load: (load || '').replace(/[^bwfd]/g, '').slice(0, 7), cover: cover === '1', guest: guest || '' }; };
export const isVan = (look) => typeof look === 'string' && look.startsWith('van.');
