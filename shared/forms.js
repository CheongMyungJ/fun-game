// 둔갑: 네 짐승으로 몸을 바꿔 다니기, 그 몸으로만 닿는 숨은 자리.
//   서버에는 높이가 없다. 뜨거나 잠긴 몸(두루미·수달)만 mv 메시지에 y(절대 높이)를 실어 보내고, 서버가 테두리를 잘라 둘레에 그대로 전한다.
import { DRAFTS, STONE_BY_ID, STONES, stoneAt } from './stones.js';
import { dungeonAt } from './dungeons.js';
import { inBounds, walkable, groundHeight, terrainHeight, landNo, onAltar, WORLD } from './world.js';
import { insideSolid } from './collision.js';
export { FORM_KIT, FORM_SKILLS } from './beast.js';

export const FORMS = {
  beom: { id: 'beom', name: '범', lv: 7, run: 8.6, color: '#ff9a4a', soft: '#ffe0b8', line: '벼랑을 뛰어오르고 발톱으로 싸운다.',
    desc: ['보통 사람은 못 오르는 선바위와 벼랑으로 뛰어오른다.', '발톱으로 할퀴고, 덮치고, 포효로 둘레를 얼어붙게 한다.', '레벨이 한참 낮은 요괴는 덤비지 못하고 달아난다. 마을 사람도 마찬가지다.'] },
  su: { id: 'su', name: '수달', lv: 11, run: 5.4, swim: 8.4, color: '#5cc4d8', soft: '#d2f4fa', line: '깊은 물속을 헤엄친다.',
    desc: ['사람은 못 들어가는 깊은 물에서 헤엄치고 잠수한다.', '물 밑의 조개를 줍는다. 가끔 진주가 들어 있다.', '맞으면 둔갑이 풀린다.'] },
  du: { id: 'du', name: '두루미', lv: 15, run: 4.8, fly: 11.5, color: '#e9eef8', soft: '#ffffff', line: '날아올라 바람을 타고 미끄러진다.',
    desc: ['날갯짓으로 떠올라 물과 벼랑을 건너 미끄러진다. 날갯짓에는 기력이 들고, 땅에 내려야 다시 찬다.', '바람기둥에 들면 저절로 떠오른다.', '높이 뜬 동안에는 요괴가 닿지 못하고, 숨은 궤짝이 반짝여 보인다.'] },
  yeo: { id: 'yeo', name: '여우', lv: 19, run: 7.8, color: '#ffb45c', soft: '#fff0d8', line: '요괴 무리에 섞여도 들키지 않는다.',
    desc: ['먼저 건드리지 않으면 요괴가 알아보지 못한다. 우두머리는 속지 않는다.', '냄새를 맡아 땅에 묻힌 것을 찾아 판다.', '홀리기로 둔갑을 풀면 둘레가 잠시 넋을 잃고, 그 틈에 더 세게 때린다.'] },
};
export const FORM_IDS = Object.keys(FORMS);
export const FORM = { wait: 1.2, hurt: 6, calm: 8.5, bold: 3, charm: { rad: 6.5, stun: 2.4, atk: 0.35, sec: 5, cd: 14 }, sniff: { cd: 5, min: 26, max: 62, dig: 2.8, day: 8 }, pick: 3.2, lore: 3.2, ceil: 46 };
// 두루미의 날기(화면이 셈하고 서버는 높이만 확인한다): 날갯짓 한 번에 sta 만큼 기력이 들고 lift 만큼 솟는다
export const FLY = { sta: 17, lift: 6.6, fall: 9.5, sink: 1.15, rise: 6.2, gap: 0.34, away: 2.4 };
export const LEAP = { max: 11, min: 3, up: 8.4, sta: 24, flat: 8 };

// ---------------------------------------------------------------- 갈 수 있는가
const shut = (x, z) => !inBounds(x, z) || !!dungeonAt(x, z) || onAltar(x, z);
// 짐승의 몸으로 (x,z) 에 있을 수 있나. land: 둔갑한 땅(바다 건너 다른 땅으로는 갈 수 없다), up: 떠 있거나 뛰는 중
export function formCan(f, land, x, z, up = false) {
  if (shut(x, z) || landNo(z) !== land || Math.abs(x) > WORLD.bound - 14) return false;
  if (f === 'du') return up || walkable(x, z);
  if (f === 'su') return true;
  return up || walkable(x, z);
}
// 사람이 서 있어도 되는 자리
export const standable = (x, z) => walkable(x, z) && !insideSolid(x, z, 0.05);
export const waterAt = (x, z) => { const h = groundHeight(x, z); return h < 0 ? -h : 0; };
export const formSpeed = (f, up) => (f === 'du' ? (up ? FORMS.du.fly : FORMS.du.run) : f === 'su' ? FORMS.su.swim : f ? FORMS[f].run : 0);

// ---------------------------------------------------------------- 숨은 자리
//   k: rock 범이 뛰어오르는 선바위 / sky 두루미의 높은 바위 / deep 물 밑 / den 여우굴 / tal 부적을 받는 것(pat 무늬, prop 모습, night 밤에만)
const R = (id, stone, name, text) => ({ id, k: STONE_BY_ID[stone].sky ? 'sky' : 'rock', stone, x: STONE_BY_ID[stone].x, z: STONE_BY_ID[stone].z, y: STONE_BY_ID[stone].y, name, text });
const D = (id, x, z, prop, name, text) => ({ id, k: 'deep', prop, x, z, y: terrainHeight(x, z), name, text });
const E = (id, x, z, name, text) => ({ id, k: 'den', x, z, name, text });
const T = (id, x, z, pat, prop, name, text, o) => ({ id, k: 'tal', pat, prop, x, z, name, text, ...o });
export const SECRETS = [
  R('r1', 'r1', '범바위', '바위에 오래된 발톱 자국이 있다. 재어 보니 내 앞발과 꼭 맞는다.'),
  R('r2', 'r2', '장승이 등진 바위', '장승들은 모두 이 바위를 등지고 서 있다. 지키는 게 아니라 모른 척해 주는 것이었다.'),
  R('r3', 'r3', '구름 베개', '구름이 허리까지 온다. 누군가 여기서 낮잠을 잔 자리가 움푹하다.'),
  R('r4', 'r4', '늪의 섬돌', '아래에서는 이무기가, 위에서는 별이 헤엄친다.'),
  R('r5', 'r5', '피리 바위', '바위 구멍으로 바람이 들락거리며 낮은 소리를 낸다. 소슬의 가락이 여기서 나왔나 보다.'),
  R('r6', 'r6', '눈 덮인 망루', '흰뫼가 한눈에 든다. 봄은 산 아래에서부터 조금씩 올라오고 있다.'),
  R('s1', 's1', '달못 둥지', '빈 둥지에 달빛 조각 같은 껍데기가 남아 있다. 여기서 깬 새는 지금 어디쯤 날고 있을까.'),
  R('s2', 's2', '해가 쉬는 바위', '바위가 따뜻하다. 해가 바다에서 올라오다 잠깐 앉았다 간다더니 정말인가 보다.'),
  R('s3', 's3', '지는 해의 기둥', '서쪽 끝. 뱃사람들이 돌아갈 때를 아는 바위다. 꼭대기에 낡은 등잔이 하나 있다.'),
  R('s4', 's4', '언덕의 귀', '호랑이언덕보다 높은 곳. 온 땅의 소리가 여기까지 올라와 작은 메아리가 된다.'),
  R('s5', 's5', '저녁별 자리', '해가 다 지지 못한 하늘에 별 하나가 손 닿을 듯 떠 있다.'),
  D('d1', 110, 74, 'bell', '달못에 잠긴 종', '이끼 낀 종이 바닥에 누워 있다. 앞발로 톡 치자 물결이 먼저 울린다.'),
  D('d2', 462, 140, 'boat', '가라앉은 고깃배', '뱃머리에 새긴 이름이 아직 읽힌다. 「돌아오마」.'),
  D('d3', -432, 84, 'jar', '항아리 밭', '제사상에 오르지 못한 술 항아리들. 물고기들이 하나씩 차지하고 산다.'),
  D('d4', 96, 498, 'gate', '물에 잠긴 문', '문 하나만 서 있다. 지나가 보아도 이쪽과 저쪽이 같다. 그래도 왠지 인사를 하게 된다.'),
  D('d5', 44.3, -605.6, 'turtle', '거북 비석', '비석을 진 돌거북. 북쪽을 보고 있다. 흰뫼까지 가다가 쉬는 중인 모양이다.'),
  E('e1', 96, 268, '강가의 여우굴', '굴 안에 사람 신발 한 짝이 곱게 놓여 있다. 아이 것이다. 강물에 떠내려온 것을 건져 둔 모양이다.'),
  E('e2', -259.5, 86.8, '늑대 숲의 여우굴', '벽에 발자국으로 그린 그림이 있다. 여우 하나, 사람 하나, 둘이 손을 잡았다.'),
  E('e3', 286, 48, '동쪽 길의 여우굴', '댕기, 구슬, 부러진 비녀. 묘한 할미가 두른 것과 같은 무늬의 댕기다.'),
  E('e4', -70, -930, '흰뫼의 여우굴', '눈처럼 흰 털이 한 줌. 아홉 갈래로 가지런히 묶여 있다.'),
  T('f1', -20.9, 59.7, 'fire', 'lamp', '달못 길 석등', '불이 붙자 석등 그림자 속에서 누군가 고개를 숙이고 지나갔다.'),
  T('f2', -128, 150, 'fire', 'lamp', '서쪽 길 석등', '오래 꺼져 있던 불. 나무꾼들이 이제 밤에도 이 길로 다니겠다.'),
  T('f3', 17.1, -874.2, 'fire', 'lamp', '눈길 석등', '눈 위로 불빛이 길을 그린다. 여기까지가 산 사람의 길이라고.'),
  T('w1', -201.5, -55.7, 'wave', 'tree', '목마른 매화', '가지 끝까지 물이 오르더니 철 모르는 꽃이 피었다.'),
  T('w2', -20, -1690, 'wave', 'tree', '재 속의 매화', '재투성이 땅에서 꽃 한 송이. 해거름에도 봄은 올 모양이다.'),
  T('h1', -155.6, -193, 'whirl', 'fog', '안개 덩이', '안개가 걷히자 길 잃은 나비 떼가 한꺼번에 날아올랐다.'),
  T('h2', 304.5, -251.7, 'whirl', 'fog', '늪의 숨', '늪이 내쉬던 숨이 멎고 물 밑까지 훤히 보인다.'),
  T('b1', 262, 112, 'bolt', 'jang', '잠든 장승', '벼락을 맞은 장승이 하품을 했다. 「백 년 만에 잘 잤다」.'),
  T('n1', 56.5, 90.8, 'moon', 'mirror', '달맞이 돌', '돌 거울에 보름달이 들어앉았다. 하늘의 달은 오늘 반쪽인데.', { night: 1 }),
  T('c1', -23.6, -286.3, 'star', 'chart', '별자리 돌', '돌에 뚫린 구멍마다 별이 들어찬다. 다 이으니 엎드린 범이 된다.'),
];
export const SECRET_BY_ID = Object.fromEntries(SECRETS.map((s) => [s.id, s]));
export const SECRET_KINDS = { rock: { name: '선바위', form: 'beom' }, sky: { name: '하늘 바위', form: 'du' }, deep: { name: '물 밑', form: 'su' }, den: { name: '여우굴', form: 'yeo' }, tal: { name: '부적 자리', form: '' } };
export const secretsOf = (k) => SECRETS.filter((s) => s.k === k);
export const TAL_REACH = 6.5;
export const onStone = (s, x, z) => stoneAt(x, z)?.id === s.stone;

// 찾은 수에 따라 붙는 힘
export const PERKS = [
  { n: 4, id: 'light', name: '가벼운 발', desc: '뛰어오르기와 날갯짓에 드는 기력 20% 감소' },
  { n: 9, id: 'swift', name: '짐승의 걸음', desc: '둔갑한 동안 이동 속도 8% 증가' },
  { n: 14, id: 'ink', name: '마르지 않는 먹', desc: '부적 한 장 더 지니기' },
  { n: 20, id: 'claw', name: '산의 힘', desc: '범의 공격과 부적의 위력 12% 증가' },
  { n: SECRETS.length, id: 'all', name: '산천의 벗', desc: '먹이 차는 속도 25% 증가' },
];
export const perk = (dos, id) => !!dos && dos.s.length >= PERKS.find((p) => p.id === id).n;

// 물 밑의 조개. 수달에게만 보인다
export const SHELLS = [
  [84, 40], [108, 58], [92, 78], [78, 62], [104, 36],
  [452, 122], [470, 116], [446, 84], [478, 92], [492, 128], [486, 66], [455, 60],
  [-468, 20], [-474, -18], [-440, 60], [-428, 132], [-452, 34],
  [20, 478], [58, 486], [118, 482], [-30, 492],
  [30, -600], [62, -598], [-34, -602], [14, -612],
].map(([x, z]) => ({ x, z }));
export const SHELL_LOOT = { clam: [1, 2], pearl: 0.16 };

// ---------------------------------------------------------------- 저장: { f: [얻은 둔갑], s: [찾은 자리], tal: 부적을 배웠나, day, dig }
export function cleanDos(raw) {
  const out = { f: [], s: [], tal: 0, day: '', dig: 0 };
  if (!raw || typeof raw !== 'object') return out;
  if (Array.isArray(raw.f)) for (const f of raw.f) if (typeof f === 'string' && Object.hasOwn(FORMS, f) && !out.f.includes(f)) out.f.push(f);
  if (Array.isArray(raw.s)) for (const s of raw.s) if (typeof s === 'string' && Object.hasOwn(SECRET_BY_ID, s) && !out.s.includes(s)) out.s.push(s);
  out.tal = raw.tal ? 1 : 0;
  if (typeof raw.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(raw.day)) { out.day = raw.day; out.dig = Math.max(0, Math.min(99, raw.dig | 0)); }
  return out;
}
export const DRAFTS_AT = (x, z) => DRAFTS.find((d) => Math.hypot(x - d.x, z - d.z) < d.r) || null;
export { STONES, DRAFTS };
// 선바위와 숨은 자리의 둘레: 나무·바위·풀을 비워 둔다(풀 한 포기마다 묻기 때문에 칸으로 나눠 둔다)
const WC = 16, wild = new Map();
for (const o of [...STONES.map((s) => ({ x: s.x, z: s.z, r: s.r * 1.2 + 0.9 })), ...SECRETS.filter((s) => s.k === 'tal' || s.k === 'den').map((s) => ({ x: s.x, z: s.z, r: s.k === 'den' ? 2.4 : 1.7 }))]) {
  const R = o.r + 2; for (let i = Math.floor((o.x - R) / WC); i <= Math.floor((o.x + R) / WC); i++) for (let j = Math.floor((o.z - R) / WC); j <= Math.floor((o.z + R) / WC); j++) { const k = i * 4096 + j; wild.has(k) ? wild.get(k).push(o) : wild.set(k, [o]); }
}
export function wildAt(x, z, more = 1.8) {
  const l = wild.get(Math.floor(x / WC) * 4096 + Math.floor(z / WC));
  if (l) for (const o of l) if (Math.hypot(x - o.x, z - o.z) < o.r + more) return true;
  return false;
}
