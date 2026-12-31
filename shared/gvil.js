// 문파 마을: 빈터, 건물과 재료, 터다지기, 오늘의 몫, 공로, 야습(몰려오는 요괴 막기). 서버와 화면이 함께 쓴다
//   빈터는 범골 북쪽 못가에 있다. 들판에서는 말뚝과 금줄만 있는 빈 땅이고, 들어가면 같은 자리의 '우리 문파 마을'로 옮겨 간다.
//   자리는 빈터 한가운데를 (0, 0) 으로 하는 [x, z] 로 적는다(+x 동쪽 못, +z 남쪽 정문).
//   문파의 자료 g.vil = { lv:{ 건물: 급 }, on: 짓는 중 { id, need:{w,s,f,m,k}, got:{…}, by:{ 캐릭터 id: 보탠 몫 } } | null, by:{ 건물: [지은 사람 이름] }, em:[무늬, 바탕빛, 무늬빛],
//     best 가장 높이 막은 단계, spar:[[이름, 직업, 초당 피해, 캐릭터 id]], wk 허수아비 기록의 주, log:[[때, 이름, 한 일, 무엇]] }
//   사람의 자료 p.gv = { m 공로, day, k 오늘 터다진 횟수, s 오늘의 몫을 받음, r 오늘 상을 받은 야습 수, t 오늘 힘을 실은 줄다리기 판 수, b:{ 물건: 오늘 산 수 } }
import { ITEMS } from './items.js';
import { MONSTERS } from './monsters.js';
import { mulberry32 } from './noise.js';

export * from './gvsite.js';
export const HEART = { x: 0, z: 0, r: 1.7 };             // 당산나무
export const DRUM = { x: 5.2, z: 4.6 };                  // 북
export const BOARD = { x: -5, z: 5 };                    // 알림판

// ---------------------------------------------------------------- 건물
// at: [x, z, 바라보는 쪽], box: [반너비, 반깊이], k: 품이 드는 정도
export const BLD = {
  hall: { name: '대청', at: [0, -20.5, 0], box: [6.4, 4.2], k: 1.5, does: ['다른 건물을 첫째 급까지 올릴 수 있다', '다른 건물을 둘째 급까지 올릴 수 있다', '다른 건물을 셋째 급까지 올릴 수 있다'], war: ['당산나무가 조금 더 버틴다', '당산나무가 더 버틴다', '당산나무가 훨씬 더 버틴다'] },
  fence: { name: '목책', at: [0, 33, 0], box: null, k: 1.2, does: ['마을 둘레에 말뚝 울타리를 두른다', '굵은 통나무 울타리로 바꾼다', '돌로 밑을 받친 울타리로 바꾼다'], war: ['길목마다 문이 요괴를 막는다', '길목의 문이 더 튼튼하다', '길목의 문이 아주 튼튼하다'] },
  store: { name: '곳간', at: [-15.5, -20, 0.32], box: [3.9, 2.9], k: 1, does: ['오늘의 몫에 재료가 들어간다', '오늘의 몫에 영석 하나가 더 들어간다', '오늘의 몫에 영석 둘이 더 들어간다'], war: ['팥을 20 더 가지고 시작한다', '팥을 40 더 가지고 시작한다', '팥을 60 더 가지고 시작한다'] },
  forge: { name: '대장간', at: [-21, -7, Math.PI / 2], box: [3.8, 3], k: 1, does: ['마을에서 쇠를 두드려 만들 수 있다', '화롯불이 더 세진다', '이름난 대장간이 된다'], war: ['쇠뇌와 화톳불이 20% 세진다', '쇠뇌와 화톳불이 40% 세진다', '쇠뇌와 화톳불이 60% 세진다'] },
  herb: { name: '약방', at: [21, -7, -Math.PI / 2], box: [3.7, 3], k: 1, does: ['오늘의 몫에 약초탕 넷이 들어간다', '오늘의 몫에 약초탕 일곱이 들어간다', '오늘의 몫에 약초탕 열이 들어간다'], war: ['쓰러져도 12초 만에 일어난다', '쓰러져도 9초 만에 일어난다', '쓰러져도 6초 만에 일어난다'] },
  kitchen: { name: '밥집', at: [-21, 11, Math.PI / 2], box: [3.8, 3], k: 1, does: ['오늘의 몫에 한솥밥: 한 시간 동안 공격력·방어력 2%', '한솥밥: 한 시간 동안 공격력·방어력 3.5%', '한솥밥: 한 시간 동안 공격력·방어력 5%'], war: ['물결 사이에 체력을 20% 되찾는다', '물결 사이에 체력을 35% 되찾는다', '물결 사이에 체력을 50% 되찾는다'] },
  yard: { name: '연무장', at: [20, 12, -Math.PI / 2], box: null, k: 1, does: ['허수아비를 치며 솜씨를 잰다', '허수아비가 셋이 된다', '이름난 연무장이 된다'], war: ['수련생 하나가 함께 싸운다', '수련생 둘이 함께 싸운다', '수련생 셋이 함께 싸운다'] },
  tower: { name: '망루', at: [-29, -21, 0], box: null, k: 1.1, does: ['망루 하나가 서쪽을 지킨다', '동쪽에도 망루를 세운다', '북쪽에도 망루를 세운다'], war: ['활잡이 하나가 저절로 쏜다', '활잡이 둘이 저절로 쏜다', '활잡이 셋이 저절로 쏜다'] },
  shrine: { name: '서낭당', at: [15.5, -21, -0.3], box: [1.7, 1.7], k: 0.9, does: ['오늘의 몫에 서낭의 복: 한 시간 동안 경험치 2%', '서낭의 복: 한 시간 동안 경험치 3%', '서낭의 복: 한 시간 동안 경험치 4%'], war: ['야습마다 범을 한 번 부른다', '범의 포효가 더 세진다', '야습마다 범을 두 번 부른다'] },
};
export const BLD_IDS = Object.keys(BLD);
export const BLD_MAX = 3;
export const RANKS_V = ['빈터', '초가 마을', '기와 마을', '이름난 마을'];
export const TOWERS = [[-28.5, -9.5], [28.5, -9.5], [16.5, -28.5]];      // 급마다 하나씩
export const DUMMIES = [[21.5, 12], [19.5, 16.4], [19.5, 7.6]];
export const YARD = { x: 20, z: 12, r: 7 };
export const levelOf = (vil, id) => vil?.lv?.[id] || 0;
export const rankOfVil = (vil) => levelOf(vil, 'hall');
export const builtCount = (vil, lv = 1) => BLD_IDS.filter((id) => levelOf(vil, id) >= lv).length;

// 지금 지을 수 없는 까닭(없으면 빈 글)
export function planWhy(vil, id) {
  const lv = levelOf(vil, id);
  if (vil.on) return `지금은 ${BLD[vil.on.id].name}${tail(BLD[vil.on.id].name)} 짓는 중입니다.`;
  if (lv >= BLD_MAX) return '더 올릴 급이 없습니다.';
  if (id === 'hall') {
    const need = [0, 5, 7][lv];
    if (builtCount(vil, lv) < need) return `${['', '첫째', '둘째'][lv]} 급 건물이 ${need}채 있어야 합니다.`;
  } else if (lv >= rankOfVil(vil)) return lv ? '대청을 먼저 올려야 합니다.' : '대청을 먼저 세워야 합니다.';
  return '';
}
const tail = (w) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '을' : '를');

// 재료의 갈래: w 목재, s 돌과 쇠, f 살림(풀·가죽·곡식·물고기). 값이 나가는 것일수록 여러 몫으로 친다
export const KINDS = { w: '목재', s: '돌과 쇠', f: '살림거리', m: '엽전', k: '일손' };
const OF = {
  w: ['pine_log', 'bamboo', 'birch_log', 'silver_log', 'cursed_wood'],
  s: ['iron_ore', 'chalheuk', 'copper_ore', 'jade', 'ice_crystal', 'star_jade', 'iron_ingot', 'copper_ingot', 'tower_stone', 'statue_core', 'winter_iron', 'old_slab'],
  f: ['ssuk', 'insam', 'yeongji', 'seolsam', 'susu', 'star_flower', 'jip', 'ssal', 'cabbage', 'pepper', 'pumpkin', 'kong', 'boar_hide', 'wolf_fang', 'shadow_fur', 'gale_feather', 'walrus_tusk', 'ram_horn', 'silver_silk'],
};
const WORTH = {};
for (const [k, l] of Object.entries(OF)) for (const id of l) if (ITEMS[id]) WORTH[id] = { k, v: worth(ITEMS[id].value) };
for (const it of Object.values(ITEMS)) if (it.type === 'fish' && it.value < 200) WORTH[it.id] = { k: 'f', v: worth(it.value) };
function worth(v) { return Math.max(1, Math.round(v ** 0.6 / 2.3)); }
export const worthOf = (id) => (Object.hasOwn(WORTH, id) ? WORTH[id] : null);
export const WORTH_IDS = Object.keys(WORTH);

// 다음 급을 짓는 데 드는 것. size: 문파원 수. 여럿일수록 많이 들지만 한 사람 몫은 줄어든다
const COST = [null, { w: 40, s: 30, f: 20, m: 2000, k: 8 }, { w: 150, s: 110, f: 80, m: 10000, k: 20 }, { w: 440, s: 340, f: 240, m: 40000, k: 40 }];
export const vilScale = (size) => Math.max(1, size) ** 0.6;
export function costOf(id, lv, size = 1) {
  const c = COST[lv], k = BLD[id].k * vilScale(size), neat = (n, u) => Math.max(u, Math.round(n / u) * u);
  return { w: neat(c.w * k, 5), s: neat(c.s * k, 5), f: neat(c.f * k, 5), m: neat(c.m * k, 500), k: neat(c.k * k, 1) };
}
export const NEED_KEYS = ['w', 's', 'f', 'm', 'k'];
// 얼마나 지었는가 0~1: 다섯 가지를 고르게 친다
export const doneOf = (on) => (on ? NEED_KEYS.reduce((v, k) => v + Math.min(1, (on.got[k] || 0) / on.need[k]), 0) / NEED_KEYS.length : 0);
// 보탠 몫(공로를 셈하는 자): 재료 한 몫 1, 엽전 100냥 1, 일손 하나 5
export const shareOf = (k, n) => (k === 'm' ? n / 100 : k === 'k' ? n * 5 : n);

// ---------------------------------------------------------------- 터다지기: 여럿이 줄을 잡고 돌을 들었다 놓는다. 박자에 맞춰 누른다
export const BEATS = { n: 8, first: 1700, gap: 1150, fine: 130, good: 270, day: 4 };       // 하루 네 번까지 품으로 친다
export const beatAt = (i) => BEATS.first + i * BEATS.gap;
export const beatJudge = (off) => (Math.abs(off) <= BEATS.fine ? 2 : Math.abs(off) <= BEATS.good ? 1 : 0);
export const beatWork = (score) => (score >= 14 ? 4 : score >= 10 ? 3 : score >= 5 ? 2 : 1);       // 점수(많아야 16) → 일손
export const SONG = [['에이여라 지경이요', '에이여라 지경이요!'], ['이 터전이 뉘 터전인고', '우리 문파 터전일세!'], ['한 번 들어 잡귀 쫓고', '에이여라 지경이요!'], ['두 번 들어 복을 묻고', '에이여라 지경이요!']];

// ---------------------------------------------------------------- 공로와 바꾸는 것
export const MERIT = { per: 10, beat: 4, win: 20, lose: 6, step: 2, hot: 2, day: 2, spar: 3 };      // per: 보탠 몫 열에 하나, day: 하루에 온 상을 받는 야습 수
export const GOODS_V = [
  { id: 'c_back_munpa', n: 1, m: 260, once: true },
  { id: 'c_head_munpa', n: 1, m: 200, once: true },
  { id: 'stone_w', n: 2, m: 24, day: 2 }, { id: 'stone_a', n: 2, m: 24, day: 2 }, { id: 'essence', n: 20, m: 12, day: 3 },
  { id: 'geumjul', n: 1, m: 90, day: 1 }, { furn: 'munpagi', n: 1, m: 120 }, { furn: 'buk', n: 1, m: 160 },
];
export const GV0 = () => ({ m: 0, day: '', k: 0, s: 0, r: 0, t: 0, b: {}, w: 0 });
export function cleanGv(raw, day = '') {
  const o = raw && typeof raw === 'object' ? raw : {}, int = (v, hi) => (Number.isFinite(v) ? Math.max(0, Math.min(hi, Math.floor(v))) : 0), g = GV0();
  g.m = int(o.m, 1e6); g.w = int(o.w, 1e6);
  if (typeof o.day === 'string' && o.day.length <= 12) g.day = o.day;
  if (!day || g.day === day) { g.k = int(o.k, 99); g.s = o.s ? 1 : 0; g.r = int(o.r, 99); g.t = int(o.t, 99); for (const [i] of GOODS_V.entries()) if (o.b?.[i] > 0) g.b[i] = int(o.b[i], 99); }
  if (day) g.day = day;
  return g;
}

// ---------------------------------------------------------------- 문장: 깃발에 넣는 무늬와 빛
export const MARKS_V = ['범 발자국', '소나무', '초승달', '해돋이', '물결', '연꽃', '매화', '산봉우리', '칼 두 자루', '구름', '물고기', '번개'];
export const CLOTHS = [['#b8342c', '주홍'], ['#24457f', '쪽빛'], ['#2c7a58', '솔빛'], ['#e0a02c', '치자빛'], ['#6a3a86', '자줏빛'], ['#26262e', '먹빛'], ['#efe6d2', '무명빛'], ['#c8577e', '꽃분홍']];
export const INKS = [['#f7eedb', '흰빛'], ['#f2c65a', '금빛'], ['#1f1c1e', '검은빛'], ['#c4382c', '붉은빛'], ['#3a6ac0', '푸른빛'], ['#e8a8bc', '연분홍']];
export const okMark = (e) => Array.isArray(e) && e.length === 3 && e.every(Number.isInteger) && e[0] >= 0 && e[0] < MARKS_V.length && e[1] >= 0 && e[1] < CLOTHS.length && e[2] >= 0 && e[2] < INKS.length && CLOTHS[e[1]][0] !== INKS[e[2]][0];
export function markOf(name) { let h = 7; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0; return [h % MARKS_V.length, (h >>> 5) % 6, (h >>> 9) % 2]; }
export const markCode = (e) => e.map((v) => v.toString(36)).join('');
export const markFrom = (s) => { const e = [...String(s || '')].map((c) => parseInt(c, 36)); return okMark(e) ? e : null; };

export const VIL0 = (name = '') => ({ lv: {}, on: null, by: {}, em: markOf(name), best: 0, spar: [], wk: '', log: [] });
export function cleanVil(raw, name = '') {
  const v = VIL0(name), o = raw && typeof raw === 'object' ? raw : {}, num = (x, hi = 1e9) => (Number.isFinite(x) && x > 0 ? Math.min(hi, x) : 0), str = (s, n) => (typeof s === 'string' ? s.slice(0, n) : '');
  for (const id of BLD_IDS) { const l = Math.floor(num(o.lv?.[id], BLD_MAX)); if (l) v.lv[id] = l; if (Array.isArray(o.by?.[id])) v.by[id] = o.by[id].slice(0, 5).map((s) => str(s, 12)); }
  if (o.on && Object.hasOwn(BLD, o.on.id) && levelOf(v, o.on.id) < BLD_MAX) {
    const need = {}, got = {}; for (const k of NEED_KEYS) { need[k] = Math.max(1, num(o.on.need?.[k])); got[k] = Math.min(need[k], num(o.on.got?.[k])); }
    v.on = { id: o.on.id, need, got, by: Object.fromEntries(Object.entries(o.on.by || {}).slice(0, 60).map(([k, x]) => [k, Array.isArray(x) ? [str(x[0], 12), num(x[1])] : ['', 0]])) };
  }
  if (okMark(o.em)) v.em = o.em; v.best = Math.floor(num(o.best, RAID.max)); v.wk = str(o.wk, 12);
  if (Array.isArray(o.spar)) v.spar = o.spar.filter((e) => Array.isArray(e) && typeof e[0] === 'string' && Number.isFinite(e[2])).slice(0, 10).map((e) => [str(e[0], 12), str(e[1], 12), num(e[2]), num(e[3], 1e15)]);
  if (Array.isArray(o.log)) v.log = o.log.filter((e) => Array.isArray(e) && Number.isFinite(e[0])).slice(-LOG_MAX).map((e) => [e[0], str(e[1], 12), str(e[2], 8), str(e[3], 24)]);
  return v;
}
export const LOG_MAX = 14;
// 화면으로 보내는 마을의 모습. id: 보는 사람의 캐릭터 번호는 화면이 안다
export const packVil = (g) => ({ id: g.id, n: g.name, sz: g.m.size, lv: g.vil.lv, on: g.vil.on, by: g.vil.by, em: g.vil.em, best: g.vil.best, spar: g.vil.spar, log: g.vil.log });

// 오늘의 몫: 곳간의 재료와 영석, 약방의 약, 밥집의 한솥밥, 서낭당의 복. 짓지 않은 건물의 것은 빠진다
export const RICE = [0, 0.02, 0.035, 0.05], LUCK = [0, 0.02, 0.03, 0.04], BUFF_SEC = 3600;
export function shareOfDay(vil, lv) {
  const items = [], store = levelOf(vil, 'store'), herb = levelOf(vil, 'herb'), t = lv < 15 ? 0 : lv < 25 ? 1 : lv < 36 ? 2 : 3;
  if (store) items.push(...[[['pine_log', 8], ['iron_ore', 8]], [['bamboo', 8], ['copper_ore', 6]], [['birch_log', 6], ['jade', 4]], [['silver_log', 4], ['star_jade', 3]]][t]);
  if (store > 1) items.push(['stone_w', store > 2 ? 2 : 1]);
  if (store > 2) items.push(['stone_a', 1]);
  if (herb) items.push([lv < 8 ? 'pot_hp1' : lv < 15 ? 'pot_hp2' : lv < 28 ? 'pot_hp3' : lv < 41 ? 'pot_hp4' : 'pot_hp5', [0, 4, 7, 10][herb]]);
  return { items: items.map(([id, n]) => ({ id, n })), rice: RICE[levelOf(vil, 'kitchen')], luck: LUCK[levelOf(vil, 'shrine')] };
}
export const hasShare = (vil) => ['store', 'herb', 'kitchen', 'shrine'].some((id) => levelOf(vil, id));

// ---------------------------------------------------------------- 야습
export const RAID = { max: 30, sec: 100, prep: 24, rest: 16, joinSec: 20, heads: 8, bean: 60, kill: 3, elite: 14, wave: 25, fix: 8, fixSec: 1.6, fixUp: 0.4, slotR: 2.4 };
// 길목: 바깥에서 당산나무까지 걸어오는 자리들. gate: 목책문의 자리와 돌린 각
export const LANES = {
  w: { name: '서쪽 길', gate: [-33, 1.6, Math.PI / 2], pts: [[-47, 1], [-33, 1.6], [-20, 1.8], [-3, 0.6]] },
  e: { name: '동쪽 못가', gate: [33, 1.6, Math.PI / 2], pts: [[44.5, 2.4], [33, 1.6], [20, 1.8], [3, 0.6]] },
  n: { name: '북쪽 비탈', gate: [9.4, -31.8, 0], pts: [[10, -47], [9.4, -31.8], [9.4, -14], [1.6, -2.6]] },
  s: { name: '남쪽 정문', gate: null, pts: [[0, 47], [0, 33], [0, 12], [0, 3]] },
};
export const LANE_IDS = Object.keys(LANES);
// 물건을 놓는 자리 [x, z, 길목]
export const SLOTS = [[-26.5, -1.6, 'w'], [-15, 4.8, 'w'], [26.5, -1.6, 'e'], [15, 4.8, 'e'], [12.6, -25.5, 'n'], [6.2, -13, 'n']];
// 팥으로 세우는 것. r 닿는 거리
export const GEAR_V = {
  rope: { name: '금줄', cost: 25, r: 3.4, desc: '지나는 요괴의 발이 절반으로 느려진다' },
  fire: { name: '화톳불', cost: 40, r: 3.2, desc: '가까이 온 요괴를 태운다' },
  doll: { name: '허수아비', cost: 30, r: 6, hp: 26, desc: '요괴가 사람인 줄 알고 덤빈다' },
  bow: { name: '쇠뇌', cost: 60, r: 15, desc: '멀리서 오는 요괴에게 굵은 살을 쏜다' },
};
// 덧대기: 이미 놓은 것을 두 번까지 더 튼튼하게. 힘과 넓이, 금줄이 발을 늦추는 정도가 는다
export const GEAR_UP = { max: 3, pow: [1, 1.6, 2.4], wide: [1, 1.2, 1.4], slow: [0.5, 0.6, 0.7], desc: { rope: '더 넓게, 발을 더 늦춘다', fire: '더 넓게, 더 뜨겁게 태운다', doll: '더 오래 버틴다', bow: '살이 더 굵어진다' } };
export const upCost = (k, lv) => GEAR_V[k].cost * lv;
// 밤마다 몰려오는 무리. run 사람을 지나쳐 달리는 것, mob 보통, far 멀리서 던지는 것, brk 문부터 부수는 것
export const NIGHTS = [
  { name: '도깨비 난장', say: '방망이 두드리는 소리가 산을 넘어옵니다.', run: 'imp', mob: 'dokkaebi', far: 'bandit_bow', brk: 'boar', boss: 'dokkaebi_boss' },
  { name: '붉은 눈의 밤', say: '숲 가장자리에 붉은 눈이 줄지어 있습니다.', run: 'wolf', mob: 'imugi', far: 'fox', brk: 'jangseung', boss: 'gumiho' },
  { name: '못에서 나온 것들', say: '못물이 거꾸로 일렁입니다.', run: 'saeu', mob: 'potcrab', far: 'geuseundae', brk: 'ge', boss: 'jara' },
  { name: '저승 문이 열린 밤', say: '개 짖는 소리가 땅 밑에서 올라옵니다.', run: 'bulgae', mob: 'yacha', far: 'changgwi', brk: 'statue', boss: 'heukho' },
  { name: '눈보라 치는 밤', say: '철도 아닌데 눈발이 날립니다.', run: 'frostwolf', mob: 'snowman', far: 'nundo', brk: 'walrus', boss: 'dongjang' },
  { name: '별이 지는 밤', say: '별똥이 자꾸 이쪽으로 떨어집니다.', run: 'emberchick', mob: 'crowman', far: 'redfly', brk: 'dolman', boss: 'jangsan' },
];
for (const n of NIGHTS) for (const k of ['run', 'mob', 'far', 'brk', 'boss']) if (!MONSTERS[n[k]]) throw new Error('야습의 무리: ' + n[k]);
export const nightOf = (st) => NIGHTS[(st - 1) % NIGHTS.length];
export const raidPower = (st) => ({ hp: 1.066 ** (st - 1), atk: 1.034 ** (st - 1) });
export const isBossNight = (st) => st % 5 === 0;
// 단계마다 몰려오는 차례. n: 막는 사람 수 → [{ lanes, list:[{ k 갈래, lane, at 초, elite? }], boss? }]
export function raidPlan(st, n = 1) {
  const rnd = mulberry32(st * 7919 + 13), waves = st < 3 ? 3 : st < 12 ? 4 : 5, open = st < 2 ? ['w'] : st < 5 ? ['w', 'e'] : ['w', 'e', 'n'], out = [];
  for (let i = 0; i < waves; i++) {
    const last = i === waves - 1, m = Math.min(open.length, 1 + (i > 0 ? 1 : 0) + (i > 2 ? 1 : 0)), lanes = [...open].sort(() => rnd() - 0.5).slice(0, last ? open.length : m);
    const cnt = Math.round((5 + i * 1.4 + Math.min(6, st * 0.28)) * (1 + 0.42 * (n - 1))), list = [];
    for (let j = 0; j < cnt; j++) {
      const q = rnd(), k = i === 0 && st < 3 ? (q < 0.7 ? 'mob' : 'run') : q < 0.24 ? 'run' : q < 0.4 ? 'far' : q < 0.56 ? 'brk' : 'mob';
      list.push({ k, lane: lanes[j % lanes.length], at: Math.round((j * Math.max(0.9, 13 / cnt) + rnd()) * 10) / 10, ...(st >= 4 && i > 0 && j === cnt - 1 ? { elite: 1 } : null) });
    }
    if (last && isBossNight(st)) list.push({ k: 'boss', lane: 's', at: 5 });
    out.push({ lanes: [...new Set(list.map((e) => e.lane))], list });
  }
  return out;
}
// 요기가 짙은 때(한국 시각): 이때 막으면 공로가 두 배
export const HOT = [[12, 14], [20, 23]];
export const hourOfKst = (now) => ((now / 3600e3 + 9) % 24 + 24) % 24;
export const isHot = (now) => { const h = hourOfKst(now); return HOT.some(([a, b]) => h >= a && h < b); };
export const isYagan = (st) => st >= 10;
// 팥으로 고치는 데 드는 값을 빼고 남은 급의 힘
export const beanStart = (vil) => RAID.bean + levelOf(vil, 'store') * 20;
export const wakeSec = (vil) => [16, 12, 9, 6][levelOf(vil, 'herb')];
export const roars = (vil) => [0, 1, 1, 2][levelOf(vil, 'shrine')];

// ---------------------------------------------------------------- 부딪힘: 지은 건물만큼 막는다. [x, z, 반너비, 반깊이, 돌린 각]
export function boxesOf(vil) {
  const out = [[HEART.x, HEART.z, 1.2, 1.2, 0], [BOARD.x, BOARD.z, 1.1, 0.3, 0.5], [DRUM.x, DRUM.z, 0.8, 0.7, -0.6]];
  for (const id of BLD_IDS) { const B = BLD[id]; if (B.box && (levelOf(vil, id) || vil.on?.id === id)) out.push([B.at[0], B.at[1], B.box[0], B.box[1], B.at[2]]); }
  TOWERS.slice(0, levelOf(vil, 'tower')).forEach(([x, z]) => out.push([x, z, 1.5, 1.5, 0]));
  return out;
}
// 야습에서 당산나무와 문이 버티는 힘. 요괴가 한 번 칠 때마다 HIT 만큼 깎인다
export const HIT = { run: 1.6, mob: 2, far: 1.2, brk: 2, boss: 7 }, BRK = 3;      // BRK: 문을 부수는 놈이 문에 주는 배
export const heartMax = (vil) => [100, 120, 145, 175][rankOfVil(vil)];
export const gateMax = (vil) => [0, 60, 100, 150][levelOf(vil, 'fence')];
// 목책을 둘렀으면 길목이 아닌 데로는 드나들 수 없다
export const RING_R = 33.6;
const GAPS = Object.values(LANES).map((L) => Math.atan2(L.pts[1][0], L.pts[1][1]));
export const inGap = (x, z, pad = 2.6) => { const a = Math.atan2(x, z), r = Math.hypot(x, z); return GAPS.some((g) => { let d = Math.abs(a - g); if (d > Math.PI) d = Math.PI * 2 - d; return d * r < pad; }); };
export function vilWalk(vil, x, z, pad = 0.35) {
  const r = Math.hypot(x, z); if (r > 50) return false;
  if (levelOf(vil, 'fence') && Math.abs(r - RING_R) < 0.45 + pad && !inGap(x, z)) return false;
  for (const [bx, bz, hw, hd, a] of boxesOf(vil)) { const dx = x - bx, dz = z - bz, c = Math.cos(a), s = Math.sin(a); if (Math.abs(dx * c - dz * s) < hw + pad && Math.abs(dx * s + dz * c) < hd + pad) return false; }
  return true;
}
