// 던전 일곱 곳: 1~4명이 방을 차례로 지나며 장치를 풀고 우두머리와 겨룬다. 바다 저편의 외딴 자리라 걸어서는 갈 수 없다.
//
// rooms[i]: [x, z, 반지름] (던전 한가운데 기준). 0 은 들머리, 마지막은 우두머리 방. 이웃한 방은 곧은 길로 이어진다.
//   길 i 는 방 i 와 i+1 사이. 방 i 의 일을 마치면 열린다(open = 열린 길의 수)
// posts: [x, z, 반지름]  지나갈 수 없는 기둥
// stages[i]: 방 i 에서 할 일
//   fight  : waves [[몬스터, 수, 정예 수?], ...] 물결마다 모두 쓰러뜨린다
//   lamps  : 비석의 수수께끼대로 석등 넷을 켠다. 틀리면 모두 꺼지고 요괴가 나온다
//   bell   : 종을 울린 뒤 sec 초 동안 종을 지킨다
//   tide   : 때때로 방에 물이 찬다(빛나는 물방울 안은 안전하다). 종 셋을 모두 울린 상태로 만든다
//   clams  : 조개를 열어 진주 셋을 찾는다. 거품을 뿜는 조개에 진주가 있다
//   carry  : 화로의 불씨를 용광로로 n 번 나른다. 기술을 쓰면 불씨가 꺼진다
//   lava   : 바닥에서 쇳물이 번갈아 솟는다. 지렛대 둘을 당긴다
//   gust   : 돌풍이 불 때마다 바위 뒤로 숨으며 봉화 넷에 불을 붙인다
//   hwacha : 몰려드는 요괴를 신기전 화차로 쓸어 버리며 얼음벽을 다섯 번 쏘아 무너뜨린다
//   boss   : 우두머리
//   dipper : 별돌 일곱이 반짝인 차례를 외워 그대로 밟는다(shared/nightfight.js)
//   drift  : 방을 떠도는 별빛 안에서 버틴다
//   titan  : 산만 한 우두머리. 다리를 꺾어 주저앉히고 등에 올라가 쇠못을 뽑는다(shared/titan.js). 방은 하나뿐이다
//   sky    : 해와 달의 빛을 바꿔 들며 겨루는 마지막 우두머리(shared/skyfight.js). 방은 하나뿐이다
import { smoothstep } from './noise.js';
import { MAX_LEVEL } from './constants.js';
import { MARE, MARE_FIELD_IDS } from './mare.js';

export const DUNGEON = {
  max: 4, joinSec: 15, keepSec: 90, limitSec: 25 * 60,
  lives: 3,                    // 함께 쓰는 넋. 쓰러져도 이만큼은 다시 일어난다(한 사람 늘 때마다 하나 더)
  hpPerPlayer: 0.6, hpPerMate: 0.16, hall: 3.7,  // hpPer…: 한 명 늘 때마다 더해지는 몬스터 체력(사람, 동료)  hall: 길의 반폭
  hard: { lv: 30, over: 5, minus: 2, hp: 1.3, atk: 1.12 },     // 어려움의 레벨: lv 와 (보통 + over) 가운데 높은 쪽. 그보다 minus 낮은 레벨부터 들어간다
  roomXp: 0.015, clearXp: 0.06, dayXp: 0.6,       // 하루 일감의 한 몫(pace.js 의 xpShare)에 대한 비율. dayXp 는 그 던전을 그날 처음 깼을 때
  dayMul: [1, 0.75, 0.5, 0.35, 0.25],              // 하루에 여러 던전을 돌면 첫 완료의 덤이 차례로 준다
};
export const dayMul = (nth) => DUNGEON.dayMul[Math.min(nth, DUNGEON.dayMul.length - 1)];

export const DUNGEONS = {
  temple: {
    name: '잊힌 절터', color: '#c8a24a', lv: 12, minLv: 10, mare: 42, x: 420, z: -420, h: 5, mood: 'temple',
    desc: '안개 바다에 잠긴 옛 절. 돌부처 하나가 아직도 빈 법당을 지킨다고 합니다.',
    tip: '석등에 불을 켜는 차례, 종을 지키는 싸움, 돌기둥을 이용해야 하는 우두머리',
    rooms: [[0, 86, 8], [0, 56, 14], [-36, 30, 14], [-12, -10, 14], [24, -46, 19]],
    posts: [[14, -36, 1.3], [34, -36, 1.3], [14, -56, 1.3], [34, -56, 1.3]],
    stages: [null,
      { kind: 'fight', waves: [['jangseung', 3], ['fox', 4], ['jangseung', 3, 1]] },
      { kind: 'lamps', guard: ['statue', 2], foe: ['geuseundae', 2] },
      { kind: 'bell', sec: 60, every: 10, foes: [['jangseung', 2], ['geuseundae', 2], ['fox', 3]] },
      { kind: 'boss', m: 'mireuk' }],
  },
  palace: {
    name: '가라앉은 용궁', color: '#3ac0c8', lv: 18, minLv: 16, mare: 43, x: -440, z: -440, h: 3.2, mood: 'palace',
    desc: '용왕이 떠난 뒤 물에 잠긴 궁궐. 새우와 게 병졸들은 주인이 돌아온 줄만 압니다.',
    tip: '차오르는 밀물, 진주를 품은 조개, 껍데기에 숨는 우두머리',
    rooms: [[-78, 44, 8], [-50, 26, 14], [-12, 44, 15], [28, 22, 14], [20, -32, 19]],
    posts: [],
    stages: [null,
      { kind: 'fight', waves: [['saeu', 4], ['ge', 3], ['saeu', 5], ['ge', 3, 1]] },
      { kind: 'tide', every: 15, foe: [['saeu', 2], ['ge', 1]], most: 3 },
      { kind: 'clams', guard: ['ge', 3], foe: ['saeu', 3] },
      { kind: 'boss', m: 'jara' }],
  },
  forge: {
    name: '저승 대장간', color: '#ff7a3a', lv: 25, minLv: 23, mare: 44, x: 420, z: 440, h: 5, mood: 'forge',
    desc: '저승의 쇠를 벼리던 곳. 쇠란 쇠는 모조리 먹어 치우는 짐승이 자리를 잡았습니다.',
    tip: '꺼지기 쉬운 불씨 나르기, 솟구치는 쇳물, 쇠를 먹고 커지는 우두머리',
    rooms: [[66, 62, 8], [40, 40, 14], [-2, 52, 14], [-40, 22, 15], [-16, -32, 19]],
    posts: [],
    stages: [null,
      { kind: 'fight', waves: [['yacha', 3], ['bulgae', 4], ['yacha', 3], ['bulgae', 4, 1]] },
      { kind: 'carry', n: 4, every: 11, foe: [['bulgae', 1], ['geuseundae', 2]], most: 4 },
      { kind: 'lava', every: 3.1, guard: ['geuseundae', 4], foe: ['bulgae', 2] },
      { kind: 'boss', m: 'bulgasari' }],
  },
  turtle: {
    name: '걸어 다니는 섬', color: '#5ac8a0', lv: 30, minLv: 28, mare: 45, x: -450, z: 468, h: 0.9, mood: 'shoal',
    desc: '바람벌 앞바다의 섬은 등에 산을 진 거북이었습니다. 등에 박힌 검은 쇠못 때문에 석 달째 몸부림치며 너울을 일으킵니다.',
    tip: '다리를 꺾어 무너뜨리기, 쇠사슬을 타고 등에 오르기, 털어내려 할 때 꽉 붙잡기',
    rooms: [[0, 48, 9], [0, 0, 44]],
    posts: [],
    stages: [null, { kind: 'titan', m: 'geobuk' }],
  },
  fortress: {
    name: '얼어붙은 산성', color: '#7ac8f0', lv: 35, minLv: 33, mare: 46, x: 436, z: -1212, h: 6, mood: 'fortress',
    desc: '하룻밤 사이에 군사와 함께 통째로 얼어붙은 북쪽 끝의 산성. 성벽 위에서 아직도 북소리가 들립니다.',
    tip: '몸을 날리는 돌풍, 신기전 화차, 얼음 갑옷을 두른 우두머리',
    rooms: [[-62, 72, 8], [-46, 44, 14], [-8, 58, 16], [34, 40, 16], [18, -20, 20]],
    posts: [[-14, 63, 1.5], [-2, 63, 1.5], [-14, 52.5, 1.5], [-2, 52.5, 1.5], [-8, 68.5, 1.3]],
    stages: [null,
      { kind: 'fight', waves: [['nundo', 4], ['spearman', 3], ['bowman', 3], ['spearman', 3, 1]] },
      { kind: 'gust', every: 9.5, foe: [['snowman', 2], ['nundo', 2]], most: 3 },
      { kind: 'hwacha', n: 5, reload: 9, foe: [['spearman', 3], ['nundo', 4], ['bowman', 2]], most: 9 },
      { kind: 'boss', m: 'frostgiant' }],
  },
  sky: {
    name: '하늘 마루', color: '#f0a05a', lv: 40, minLv: 38, hard: 42, mare: 48, x: 430, z: -1800, h: 3, mood: 'sky',
    desc: '해와 달이 스쳐 지나는 하늘의 문턱. 옛날 옛적 썩은 줄에서 떨어진 첫 범이, 다시 하늘에 오르려고 기다리고 있습니다.',
    tip: '해와 달의 빛 바꿔 들기, 같은 빛은 스며들고 다른 빛은 벤다, 성한 동아줄 골라 오르기',
    rooms: [[0, 46, 8], [0, 0, 31]],
    posts: [],
    stages: [null, { kind: 'sky', m: 'firsttiger' }],
  },
  night: {
    name: '밤의 뱃속', color: '#8a7aff', lv: 50, minLv: 47, hard: 53, mare: 54, x: 436, z: -2200, h: 4, mood: 'night',
    desc: '어둑시니가 삼킨 것들이 가라앉아 있는 곳. 별도 등불도 여기서는 제 빛을 잊습니다.',
    tip: '반짝인 차례대로 별돌 밟기, 떠도는 별빛 안에서 버티기, 쳐다보면 커지는 우두머리',
    rooms: [[-70, 60, 8], [-46, 34, 14], [-6, 48, 15], [34, 24, 15], [12, -32, 21]],
    posts: [],
    stages: [null,
      { kind: 'fight', waves: [['crowman', 3], ['murk', 2], ['silkspider', 3], ['murk', 2, 1]] },
      { kind: 'dipper', guard: ['crowman', 3], foe: ['murk', 1] },
      { kind: 'drift', every: 9, foe: [['murk', 2], ['crowman', 2], ['eyelamp', 1]], most: 4 },
      { kind: 'boss', m: 'eoduksini' }],
  },
};
// hard: 어려움의 레벨을 따로 정한 곳
export const hardLv = (d) => d.hard || Math.max(DUNGEON.hard.lv, d.lv + DUNGEON.hard.over);
export const hardMin = (d) => hardLv(d) - DUNGEON.hard.minus;
// 난이도 h: 0 보통, 1 어려움, 2 악몽(어려움을 한 번 깨면 열린다. shared/mare.js)
export const MODES = ['보통', '어려움', '악몽'];
export const lvAt = (d, h) => (h === 2 ? d.mare : h ? hardLv(d) : d.lv);
export const minAt = (d, h) => Math.min(MAX_LEVEL, h === 2 ? d.mare - MARE.minus : h ? hardMin(d) : d.minLv);      // 만렙이면 어디든 두드려 볼 수 있다
export const modeMul = (h) => (h === 2 ? MARE : h ? DUNGEON.hard : { hp: 1, atk: 1 });
export const recKey = (id, h) => id + '+'.repeat(h || 0);
export const modeOpen = (n, id, h) => !h || !!n[recKey(id, h - 1)];
export const DUNGEON_IDS = Object.keys(DUNGEONS);
for (const id of DUNGEON_IDS) { const d = DUNGEONS[id]; d.id = id; d.R = Math.max(...d.rooms.map((r) => Math.hypot(r[0], r[1]) + r[2])) + 8; }
const LIST = Object.values(DUNGEONS);

// ---------------------------------------------------------------- 모양
function segDist(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t);
}
// 던전 바닥 가장자리까지의 거리(안쪽이 음수)
export function dunEdge(d, x, z) {
  const lx = x - d.x, lz = z - d.z;
  let e = Infinity;
  for (let i = 0; i < d.rooms.length; i++) {
    const r = d.rooms[i];
    e = Math.min(e, Math.hypot(lx - r[0], lz - r[1]) - r[2]);
    if (i) e = Math.min(e, segDist(lx, lz, d.rooms[i - 1], r) - DUNGEON.hall);
  }
  return e;
}
// (x,z) 둘레의 던전
export function dungeonAt(x, z, pad = 0) {
  if (Math.abs(x) < 240 || Math.abs(z) < 240) return null;
  for (const d of LIST) if (Math.hypot(x - d.x, z - d.z) < d.R + pad) return d;
  return null;
}
// 지형: 방과 길만 물 위로 솟는다
export function dungeonHeight(x, z, h) {
  const d = dungeonAt(x, z, 4);
  if (!d) return h;
  const e = dunEdge(d, x, z);
  return e > 5 ? h : h + (d.h - h) * smoothstep(5, 1.2, e);
}
// 던전 안에서 걸을 수 있는 곳인가. open: 열린 길의 수
export function dunWalk(d, open, x, z, pad = 0) {
  const lx = x - d.x, lz = z - d.z;
  let ok = false;
  for (let i = 0; i <= open && i < d.rooms.length && !ok; i++) {
    const r = d.rooms[i];
    ok = Math.hypot(lx - r[0], lz - r[1]) < r[2] - pad || (i < open && i + 1 < d.rooms.length && segDist(lx, lz, r, d.rooms[i + 1]) < DUNGEON.hall - pad);
  }
  if (ok) for (const p of d.posts) if (Math.hypot(lx - p[0], lz - p[1]) < p[2] + pad) return false;
  return ok;
}
export const roomPos = (d, i) => [d.x + d.rooms[i][0], d.z + d.rooms[i][1]];
// 몇 번째 방 안인가(없으면 -1)
export function roomAt(d, x, z, pad = 0) {
  for (let i = d.rooms.length - 1; i >= 0; i--) { const r = d.rooms[i]; if (Math.hypot(x - d.x - r[0], z - d.z - r[1]) < r[2] - pad) return i; }
  return -1;
}
// 방 i 의 둥근 터 안인가
export const inRoom = (d, i, x, z, pad = 0) => Math.hypot(x - d.x - d.rooms[i][0], z - d.z - d.rooms[i][1]) < d.rooms[i][2] - pad;
// 길 i 를 막는 문의 자리: 방 i 의 가장자리, 다음 방을 바라본다
export function gatePos(d, i) {
  const a = d.rooms[i], b = d.rooms[i + 1], r = Math.atan2(b[0] - a[0], b[1] - a[1]);
  return { x: d.x + a[0] + Math.sin(r) * (a[2] + 0.6), z: d.z + a[1] + Math.cos(r) * (a[2] + 0.6), r };
}
// 방 i 에서 다음 길이 난 쪽의 방향, 들어온 쪽의 방향
export const outDir = (d, i) => { const a = d.rooms[i], b = d.rooms[i + 1] || [2 * a[0] - d.rooms[i - 1][0], 2 * a[1] - d.rooms[i - 1][1]]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };
export const inDir = (d, i) => { const a = d.rooms[i], b = d.rooms[i - 1]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };

// ---------------------------------------------------------------- 석등 수수께끼: names 는 켜야 하는 차례
export const RIDDLES = [
  { text: '꽃 피고, 매미 울고, 단풍 들고, 눈이 내린다.', names: ['봄', '여름', '가을', '겨울'] },
  { text: '열두 띠가 도는 차례로 불을 밝혀라.', names: ['소', '토끼', '말', '닭'] },
  { text: '열두 띠가 도는 차례로 불을 밝혀라.', names: ['쥐', '호랑이', '뱀', '돼지'] },
  { text: '작은 것이 먼저, 큰 것이 나중이다.', names: ['개미', '참새', '사슴', '고래'] },
  { text: '물은 높은 데서 낮은 데로 흐른다.', names: ['구름', '산', '내', '바다'] },
  { text: '어린 것이 자라 늙은 것이 된다.', names: ['씨앗', '새싹', '나무', '그루터기'] },
  { text: '새벽부터 밤까지 하루가 흐른다.', names: ['닭 울음', '한낮 해', '노을', '부엉이'] },
];

// ---------------------------------------------------------------- 보상
export function dungeonChest(lv, hard, first) {
  const h = +hard || 0;
  return { essence: Math.round((8 + lv * 0.9) * [1, 2, 2.6][h]), gold: Math.round((120 + lv * lv * 1.6) * [1, 1.5, 2.2][h]), minRarity: (h ? 2 : 1) + (first ? 1 : 0), gear: h ? 2 : 1, stones: first ? [4, 7, 11][h] : [1, 2, 4][h], iron: h === 2 ? (first ? 3 : 1) : 0 };
}
// 저장되는 기록 { day, got: { 던전: 1 } 오늘 처음 받은 것, n: { 던전: 깬 횟수 }, best: { 던전|던전+ : 초 } }
export function sanitizeDungeon(s) {
  const out = { day: typeof s?.day === 'string' ? s.day.slice(0, 10) : '', got: {}, n: {}, best: {} };
  for (const id of DUNGEON_IDS) {
    if (s?.got?.[id]) out.got[id] = 1;
    for (const k of [id, id + '+', id + '++']) {
      if (s?.n?.[k] > 0) out.n[k] = Math.min(1e6, s.n[k] | 0);
      if (s?.best?.[k] > 0) out.best[k] = Math.min(1e5, s.best[k] | 0);
    }
  }
  for (const id of MARE_FIELD_IDS) { const k = 'b_' + id; if (s?.got?.[k]) out.got[k] = 1; if (s?.n?.[k] > 0) out.n[k] = Math.min(1e6, s.n[k] | 0); }      // 들판의 악몽
  return out;
}
