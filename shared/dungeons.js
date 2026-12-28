// 던전 일곱 곳: 1~4명이 장치를 풀고 우두머리와 겨룬다. 곳마다 짜임이 다르다. 바다 저편의 외딴 자리라 걸어서는 갈 수 없다.
//   temple 마당과 세 법당(고르는 차례) | palace 쫓아오는 물길과 갈림길 | forge 섬 셋을 오가며 달구는 용광로 | fortress 화차를 밀고 가는 외길
//   night 들어갈 때마다 바뀌는 미로 | turtle, sky 한 판의 큰 싸움
//
// rooms[i]: [x, z, 반지름] (던전 한가운데 기준). 0 은 들머리
// links[k]: [방 a, 방 b, 반폭?] 두 방을 잇는 곧은 길. 적지 않으면 방을 차례로 잇는다.  start: 처음부터 열린 길의 번호들
//   열린 길은 비트로 적는다(run.open). 문은 길의 a 쪽 어귀에 선다
// posts: [x, z, 반지름]  지나갈 수 없는 기둥
// steps: 진행 칸의 수(우두머리까지)   boss: { room, kind, m }
// stages[i]: 방 i 에서 할 일
//   fight  : waves [[몬스터, 수, 정예 수?], ...] 물결마다 모두 쓰러뜨린다
//   lamps  : 비석의 수수께끼대로 석등 넷을 켠다. 틀리면 모두 꺼지고 요괴가 나온다
//   bell   : 종을 울린 뒤 sec 초 동안 종을 지킨다
//   gaze   : 돌부처가 노래하는 동안만 움직여 향 셋을 피운다. 눈을 떴을 때 움직이면 문밖으로 날아간다
//   chase  : 뒤에서 물이 차오른다. 길목마다 막는 것을 치우며 path 를 따라 달아난다
//   tide   : 때때로 방에 물이 찬다(빛나는 물방울 안은 안전하다). 종 셋을 모두 울린 상태로 만든다
//   clams  : 조개를 열어 진주 셋을 찾는다. 거품을 뿜는 조개에 진주가 있다
//   works  : 불씨·풀무·쇳물 수문으로 용광로를 백까지 달군다. 찬물을 진 야차가 불을 끄러 온다
//   convoy : 신기전 화차를 path 를 따라 밀고 가며 얼음벽을 쏘아 무너뜨린다. 돌풍이 불면 화차 뒤에 숨는다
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
  hard: { lv: 30, over: 5, minus: 2, hp: 1.6, atk: 1.45, lives: 2 },     // 어려움의 레벨: lv 와 (보통 + over) 가운데 높은 쪽. 그보다 minus 낮은 레벨부터 들어간다
  roomXp: 0.015, clearXp: 0.06, dayXp: 0.6,       // 하루 일감의 한 몫(pace.js 의 xpShare)에 대한 비율. dayXp 는 그 던전을 그날 처음 깼을 때
  dayMul: [1, 0.75, 0.5, 0.35, 0.25],              // 하루에 여러 던전을 돌면 첫 완료의 덤이 차례로 준다
};
export const dayMul = (nth) => DUNGEON.dayMul[Math.min(nth, DUNGEON.dayMul.length - 1)];

export const DUNGEONS = {
  temple: {
    name: '잊힌 절터', color: '#c8a24a', lv: 12, minLv: 10, mare: 42, x: 470, z: -424, h: 5, mood: 'temple',
    desc: '안개 바다에 잠긴 옛 절. 돌부처 하나가 아직도 빈 법당을 지킨다고 합니다.',
    shape: '마당과 세 법당', tip: '세 법당을 원하는 차례로. 두 곳이면 돌미륵을 깨울 수 있고, 세 곳을 다 풀면 더 쉬워지고 보물도 늘어납니다',
    rooms: [[0, 84, 8], [0, 38, 20], [-48, 14, 14], [48, 14, 14], [0, -34, 17]],
    links: [[0, 1], [1, 2], [1, 3], [1, 4]], start: [0], steps: 5,
    posts: [[-10, 48, 1.3], [10, 48, 1.3], [-10, 28, 1.3], [10, 28, 1.3]],
    stages: [null,
      { kind: 'fight', waves: [['jangseung', 3], ['fox', 4, 1]] },
      { kind: 'lamps', guard: ['statue', 2], foe: ['geuseundae', 2] },
      { kind: 'bell', sec: 55, every: 9, foes: [['jangseung', 2], ['geuseundae', 2], ['fox', 3]] },
      { kind: 'gaze', n: 3, foe: ['statue', 2] }],
    boss: { room: 1, kind: 'boss', m: 'mireuk' },
  },
  palace: {
    name: '가라앉은 용궁', color: '#3ac0c8', lv: 18, minLv: 16, mare: 43, x: -462, z: -448, h: 3.2, mood: 'palace',
    desc: '용왕이 떠난 뒤 물에 잠긴 궁궐. 새우와 게 병졸들은 주인이 돌아온 줄만 압니다.',
    shape: '쫓아오는 물과 갈림길', tip: '뒤에서 차오르는 물을 피해 달리고, 조개밭과 물종 가운데 한 길을 고르세요. 고른 길마다 우두머리와 싸울 때 얻는 도움이 다릅니다',
    rooms: [[-84, 58, 8], [-58, 36, 9], [-68, 0, 8], [-44, -30, 9], [-12, -10, 8], [-22, 28, 9], [16, 46, 13], [54, 58, 14], [22, 4, 14.5], [66, 4, 19.5]],
    links: [[0, 1, 4.6], [1, 2, 4.6], [2, 3, 4.6], [3, 4, 4.6], [4, 5, 4.6], [5, 6, 4.6], [6, 7], [6, 8], [7, 9], [8, 9]], start: [0], steps: 3, path: [0, 1, 2, 3, 4, 5, 6],
    posts: [],
    stages: [null,
      { kind: 'chase', v: [1.9, 2.3, 2.5], wait: 7, burn: [0.08, 0.11, 0.13], pay: 2, legs: { 1: { foe: [['saeu', 4]] }, 2: { wheels: 1, foe: [['ge', 2]] }, 3: { foe: [['ge', 1], ['saeu', 3]], dam: 1 }, 4: { wheels: 2, foe: [['saeu', 3]] }, 5: { foe: [['ge', 2, 1], ['saeu', 2]], dam: 1 } } },
      null, null, null, null, null,
      { kind: 'clams', guard: ['ge', 3], foe: ['saeu', 3] },
      { kind: 'tide', every: 13, foe: [['saeu', 2], ['ge', 1]], most: 4 }],
    boss: { room: 9, kind: 'boss', m: 'jara' },
  },
  forge: {
    name: '저승 대장간', color: '#ff7a3a', lv: 25, minLv: 23, mare: 44, x: 476, z: 482, h: 5, mood: 'forge',
    desc: '저승의 쇠를 벼리던 곳. 쇠란 쇠는 모조리 먹어 치우는 짐승이 자리를 잡았습니다.',
    shape: '섬 셋을 오가는 큰 용광로', tip: '불씨 나르기, 풀무 밟기, 쇳물 수문 열기를 오가며 식기 전에 용광로를 백까지 달구세요. 찬물을 진 야차를 먼저 막아야 합니다',
    rooms: [[0, 66, 8], [0, 8, 20], [-54, 28, 13.5], [0, -52, 13.5], [54, 28, 13.5]],
    links: [[0, 1], [1, 2, 4.2], [1, 3, 4.2], [1, 4, 4.2], [2, 3], [3, 4]], start: [0], steps: 4,
    posts: [],
    stages: [null, { kind: 'works', pay: 3, heat: 15, cool: [0.2, 0.25, 0.28], ember: 17, puff: 9, pour: 20, foe: [['bulgae', 2], ['geuseundae', 2], ['yacha', 1]], every: 10, most: 5, cold: 10, coldEvery: [26, 25, 24] }],
    boss: { room: 1, kind: 'boss', m: 'bulgasari' },
  },
  turtle: {
    name: '걸어 다니는 섬', color: '#5ac8a0', lv: 30, minLv: 28, mare: 45, x: -450, z: 468, h: 0.9, mood: 'shoal',
    desc: '바람벌 앞바다의 섬은 등에 산을 진 거북이었습니다. 등에 박힌 검은 쇠못 때문에 석 달째 몸부림치며 너울을 일으킵니다.',
    shape: '산만 한 거북 한 마리', tip: '다리를 꺾어 무너뜨리기, 쇠사슬을 타고 등에 오르기, 털어내려 할 때 꽉 붙잡기',
    rooms: [[0, 48, 9], [0, 0, 44]], steps: 1,
    posts: [],
    stages: [null, { kind: 'titan', m: 'geobuk' }],
    boss: { room: 1, kind: 'titan', m: 'geobuk' },
  },
  fortress: {
    name: '얼어붙은 산성', color: '#7ac8f0', lv: 35, minLv: 33, mare: 46, x: 484, z: -1212, h: 6, mood: 'fortress',
    desc: '하룻밤 사이에 군사와 함께 통째로 얼어붙은 북쪽 끝의 산성. 성벽 위에서 아직도 북소리가 들립니다.',
    shape: '화차를 밀고 가는 외길', tip: '곁에 있어야 화차가 굴러가고, 요괴가 붙으면 멈춥니다. 얼음벽은 화차로 쏘고, 돌풍이 불면 화차 뒤로 숨으세요',
    rooms: [[-72, 48, 8], [-44, 32, 12], [-8, 50, 11], [30, 38, 12], [58, 8, 11], [34, -26, 13], [-16, -48, 21]],
    links: [[0, 1], [1, 2, 7], [2, 3, 7], [3, 4, 7], [4, 5, 7], [5, 6, 5]], start: [0, 1, 3], steps: 4, path: [1, 2, 3, 4, 5, 6],
    posts: [[-6, -38, 1.4], [-26, -38, 1.4], [-6, -58, 1.4], [-26, -58, 1.4]],
    // walls: [막힌 길의 번호, 맞혀야 하는 수]
    stages: [null, { kind: 'convoy', pay: 3, speed: 2.5, reload: 6, walls: [[2, 2], [4, 3], [5, 3]], gust: 17, every: 11, foe: [['nundo', 4], ['spearman', 3], ['snowman', 2], ['bowman', 2]], big: [['spearman', 3, 1], ['nundo', 4, 1], ['snowman', 3, 1]], most: 8 }],
    boss: { room: 6, kind: 'boss', m: 'frostgiant' },
  },
  sky: {
    name: '하늘 마루', color: '#f0a05a', lv: 40, minLv: 38, hard: 42, mare: 48, x: 430, z: -1800, h: 3, mood: 'sky',
    desc: '해와 달이 스쳐 지나는 하늘의 문턱. 옛날 옛적 썩은 줄에서 떨어진 첫 범이, 다시 하늘에 오르려고 기다리고 있습니다.',
    shape: '해와 달의 마지막 싸움', tip: '해와 달의 빛 바꿔 들기, 같은 빛은 스며들고 다른 빛은 벤다, 성한 동아줄 골라 오르기',
    rooms: [[0, 46, 8], [0, 0, 31]], steps: 1,
    posts: [],
    stages: [null, { kind: 'sky', m: 'firsttiger' }],
    boss: { room: 1, kind: 'sky', m: 'firsttiger' },
  },
  // 방 1~9 는 석 줄 석 칸의 미로다. 어느 길이 뚫리고 어느 방에 무엇이 있는지는 들어갈 때마다 다르다(server/game/dunrooms.js)
  night: {
    name: '밤의 뱃속', color: '#8a7aff', lv: 50, minLv: 47, hard: 53, mare: 54, x: 486, z: -2200, h: 4, mood: 'night',
    desc: '어둑시니가 삼킨 것들이 가라앉아 있는 곳. 별도 등불도 여기서는 제 빛을 잊습니다.',
    shape: '들어갈 때마다 바뀌는 미로', tip: '숨은 별등 셋을 찾아 밝히세요. 어둠을 떠도는 그림자는 쓰러지지 않으니, 별등이 켜진 방으로 달아나야 합니다',
    rooms: [[0, 84, 8], [-37, 50, 13], [0, 50, 13], [37, 50, 13], [-37, 12, 13], [0, 12, 13], [37, 12, 13], [-37, -26, 13], [0, -26, 13], [37, -26, 13], [0, -72, 21]],
    links: [[0, 2], [1, 2], [2, 3], [4, 5], [5, 6], [7, 8], [8, 9], [1, 4], [2, 5], [3, 6], [4, 7], [5, 8], [6, 9], [8, 10]], start: [0], steps: 4,
    posts: [], maze: { lamps: 3, extra: 2, door: 13, first: 2 },
    stages: [null, null, null, null, null, null, null, null, null, null],
    // 별등이 있는 방의 일들과 나머지 방에 있을 것들
    tasks: [{ kind: 'dipper', guard: ['crowman', 3], foe: ['murk', 1] }, { kind: 'drift', every: 9, foe: [['murk', 2], ['crowman', 2], ['eyelamp', 1]], most: 4 }, { kind: 'fight', waves: [['crowman', 3], ['silkspider', 3, 1], ['murk', 2, 2]] }],
    side: ['ambush', 'chest', 'spring', 'ambush', 'chest'], ambush: [['silkspider', 3], ['crowman', 3], ['murk', 2, 1]],
    boss: { room: 10, kind: 'boss', m: 'eoduksini' },
  },
};
// hard: 어려움의 레벨을 따로 정한 곳
export const hardLv = (d) => d.hard || Math.max(DUNGEON.hard.lv, d.lv + DUNGEON.hard.over);
export const hardMin = (d) => hardLv(d) - DUNGEON.hard.minus;
// 난이도 h: 0 보통, 1 어려움, 2 악몽(어려움을 한 번 깨면 열린다. shared/mare.js)
export const MODES = ['보통', '어려움', '악몽'];
export const lvAt = (d, h) => (h === 2 ? d.mare : h ? hardLv(d) : d.lv);
export const minAt = (d, h) => Math.min(MAX_LEVEL, h === 2 ? d.mare - MARE.minus : h ? hardMin(d) : d.minLv);      // 만렙이면 어디든 두드려 볼 수 있다
// 보통 던전의 요괴는 들판과 같은 잣대(그 레벨의 영웅 장비 +5)에 맞춰 더 세게 문다. 어려움과 악몽은 저마다의 몫이 따로 있다
export const dunBite = (lv) => 1 + 0.2 * Math.max(0, Math.min(1, (lv - 8) / 10));
export const modeMul = (h) => (h === 2 ? MARE : h ? DUNGEON.hard : { hp: 1, atk: 1 });
export const recKey = (id, h) => id + '+'.repeat(h || 0);
export const modeOpen = (n, id, h) => !h || !!n[recKey(id, h - 1)];
export const DUNGEON_IDS = Object.keys(DUNGEONS);
for (const id of DUNGEON_IDS) { const d = DUNGEONS[id]; d.id = id; d.links ||= d.rooms.slice(1).map((_, i) => [i, i + 1]); d.start ||= [0]; d.R = Math.max(...d.rooms.map((r) => Math.hypot(r[0], r[1]) + r[2])) + 8; }
const LIST = Object.values(DUNGEONS);

// ---------------------------------------------------------------- 모양
function segDist(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t);
}
const half = (l) => l[2] || DUNGEON.hall;
// 던전 바닥 가장자리까지의 거리(안쪽이 음수)
export function dunEdge(d, x, z) {
  const lx = x - d.x, lz = z - d.z;
  let e = Infinity;
  for (const r of d.rooms) e = Math.min(e, Math.hypot(lx - r[0], lz - r[1]) - r[2]);
  for (const l of d.links) e = Math.min(e, segDist(lx, lz, d.rooms[l[0]], d.rooms[l[1]]) - half(l));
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
// ---------------------------------------------------------------- 길과 방: open 은 열린 길을 비트로 적은 수
export const openOf = (list) => list.reduce((n, k) => n | (1 << k), 0);
export const isOpen = (open, k) => (open >> k) & 1;
export const linksOf = (d, i) => d.links.map((l, k) => (l[0] === i ? [k, l[1]] : l[1] === i ? [k, l[0]] : null)).filter(Boolean);
export const roomOpen = (d, open, i) => i === 0 || d.links.some((l, k) => isOpen(open, k) && (l[0] === i || l[1] === i));
export const linkWidth = (d, k) => half(d.links[k]);
// 던전 안에서 걸을 수 있는 곳인가
export function dunWalk(d, open, x, z, pad = 0) {
  const lx = x - d.x, lz = z - d.z;
  let ok = false;
  for (let i = 0; i < d.rooms.length && !ok; i++) { const r = d.rooms[i]; ok = Math.hypot(lx - r[0], lz - r[1]) < r[2] - pad && roomOpen(d, open, i); }
  for (let k = 0; k < d.links.length && !ok; k++) if (isOpen(open, k)) { const l = d.links[k]; ok = segDist(lx, lz, d.rooms[l[0]], d.rooms[l[1]]) < half(l) - pad; }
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
// 길 k 를 막는 문의 자리: 방 a 의 가장자리에서 b 를 바라본다. back 이면 b 쪽 어귀에서 a 를 바라본다
export function gatePos(d, k, back) {
  const l = d.links[k], a = d.rooms[l[back ? 1 : 0]], b = d.rooms[l[back ? 0 : 1]], r = Math.atan2(b[0] - a[0], b[1] - a[1]);
  return { x: d.x + a[0] + Math.sin(r) * (a[2] + 0.6), z: d.z + a[1] + Math.cos(r) * (a[2] + 0.6), r };
}
// 방 i 로 들어오는 길(첫 번째)과 나가는 길(첫 번째). 없으면 -1
const inLink = (d, i) => d.links.findIndex((l) => l[1] === i), outLink = (d, i) => d.links.findIndex((l) => l[0] === i);
// 방 i 에서 다음 길이 난 쪽의 방향, 들어온 쪽의 방향
export const inDir = (d, i) => { const k = inLink(d, i), a = d.rooms[i], b = d.rooms[k < 0 ? 0 : d.links[k][0]]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };
export const outDir = (d, i) => { const k = outLink(d, i); if (k < 0) return inDir(d, i) + Math.PI; const a = d.rooms[i], b = d.rooms[d.links[k][1]]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };
// 길 k 로 방 b(back 이면 a)에 들어서기 바로 앞(쓰러졌다가 일어나는 자리). 방 안을 바라본다
export const doorPos = (d, k, back) => { const g = gatePos(d, k, !back); return { x: g.x + Math.sin(g.r) * 1.6, z: g.z + Math.cos(g.r) * 1.6, r: g.r + Math.PI }; };
export const enterPos = (d, i) => { const k = inLink(d, i); return k < 0 ? { x: d.x + d.rooms[0][0], z: d.z + d.rooms[0][1], r: outDir(d, 0) } : doorPos(d, k); };
// 방 a 에서 b 로 가는 가장 짧은 방의 줄(열린 길만). 못 가면 null
export function dunRoute(d, open, a, b) {
  if (a === b) return [a];
  const from = new Map([[a, -1]]), q = [a];
  for (let h = 0; h < q.length; h++) for (const [k, o] of linksOf(d, q[h])) if (isOpen(open, k) && !from.has(o)) { from.set(o, q[h]); if (o === b) { const out = [b]; for (let x = b; (x = from.get(x)) >= 0;) out.unshift(x); return out; } q.push(o); }
  return null;
}

// ---------------------------------------------------------------- d.path 를 따라 잰 길이(쫓아오는 물, 밀고 가는 화차)
// { len 전체 길이, at: [방마다의 길이] }
export function pathOf(d) {
  if (d._path) return d._path;
  const at = [0]; for (let i = 1; i < d.path.length; i++) { const a = d.rooms[d.path[i - 1]], b = d.rooms[d.path[i]]; at.push(at[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  Object.defineProperty(d, '_path', { value: { at, len: at.at(-1) } }); return d._path;
}
// 길이 s 인 자리 { x, z, r 나아가는 쪽 }
export function pathPos(d, s) {
  const { at, len } = pathOf(d); s = Math.max(0, Math.min(len, s));
  let i = 1; while (i < at.length - 1 && s > at[i]) i++;
  const a = d.rooms[d.path[i - 1]], b = d.rooms[d.path[i]], t = (s - at[i - 1]) / (at[i] - at[i - 1]);
  return { x: d.x + a[0] + (b[0] - a[0]) * t, z: d.z + a[1] + (b[1] - a[1]) * t, r: Math.atan2(b[0] - a[0], b[1] - a[1]) };
}
// (x,z) 는 길이로 얼마쯤인가
export function pathAt(d, x, z) {
  const { at } = pathOf(d), lx = x - d.x, lz = z - d.z; let best = 0, bd = Infinity;
  for (let i = 1; i < at.length; i++) {
    const a = d.rooms[d.path[i - 1]], b = d.rooms[d.path[i]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((lx - a[0]) * dx + (lz - a[1]) * dz) / (dx * dx + dz * dz))), q = Math.hypot(lx - a[0] - dx * t, lz - a[1] - dz * t);
    if (q < bd - 1e-6) { bd = q; best = at[i - 1] + (at[i] - at[i - 1]) * t; }
  }
  return best;
}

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
