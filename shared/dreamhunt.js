// 꿈사냥: 쇠붙이와 나쁜 꿈을 먹고 자라는 아기 불가살이 '쇠동이'가 배탈이 났다. 그 꿈속으로 들어가 체한 악몽을 쫓는다(1~4명, 레벨 40부터).
//   주마다 꿈에 나오는 우두머리와 꿈의 규칙이 바뀐다. 깊이 내려갈수록 세지고, 규칙이 하나씩 더 붙는다.
//   깨면 '꿈쇠'를 얻고, 쇠동이가 그것을 먹고 자라며 꿈쇠 장비를 빚어 준다. 꿈쇠 장비는 여기서만 얻는다.
import { hourXp } from './pace.js';
import { MONSTERS, scaleDef } from './monsters.js';
import { weekKey, msToNextWeek } from './trial.js';
import { dayKey } from './daily.js';
import { ITEMS } from './items.js';
import { CLASSES } from './classes.js';
import { EQUIP_SLOTS } from './constants.js';

export const HUNT = {
  lv: 40, max: 10, npc: 'soedong', r: 20,       // r: 꿈속 이불의 반지름
  sec: 360, ready: 5.4, joinSec: 15, keepSec: 45, over: 5.5,
  lives: 2, riseSec: 3,                          // 쓰러져도 두 번까지는 다시 일어난다(함께하는 사람마다 하나씩 더)
  hpPerPlayer: 0.7, hp: 120000, atk: 520, def: 32, hpUp: 1.22, atkUp: 1.13,
  dayIron: 2,                                    // 이미 깬 깊이를 다시 깨도 하루 두 번은 꿈쇠를 하나 얻는다
};
export const IRON = 'dream_iron';

// ---------------------------------------------------------------- 꿈의 규칙
//   deal·take: 주고받는 피해 배율.  no: 함께 나오지 않는 규칙
export const RULES = {
  dark: { name: '그믐밤', c: '#8a94e8', line: '꿈이 캄캄합니다. 내 둘레만 겨우 보입니다.', tip: '바닥에 뜨는 붉은 빛은 어둠 속에서도 보입니다. 우두머리에게서 멀어지지 마세요.' },
  mugung: { name: '무궁화 꽃이 피었습니다', c: '#ff8fb8', line: '달이 술래입니다. 노래가 끝나고 달이 눈을 뜨면 꼼짝하지 마세요.', tip: '눈을 뜬 동안에는 걸어도, 굴러도, 칼을 휘둘러도 들킵니다. 우두머리도 함께 굳습니다.', every: [9, 13], sing: [1.7, 3.2], look: 1.7, grace: 0.35, hurt: 0.24 },
  twin: { name: '쌍둥이 꿈', c: '#7fd8c8', line: '우두머리가 둘입니다. 하나만 재우면 곧 다시 일어납니다.', tip: '하나가 쓰러지면 14초 안에 나머지도 쓰러뜨리세요.', hp: 0.62, atk: 0.8, sec: 14, back: 0.35 },
  ring: { name: '말려드는 이불', c: '#ffb45a', line: '이불이 바깥부터 말려 들어옵니다. 말린 곳에 있으면 숨이 막힙니다.', tip: '우두머리의 자세를 무너뜨리면 이불이 다시 펴집니다.', from: 20.5, to: 8, sec: 75, back: 7, hurt: 0.045 },
  echo: { name: '메아리', c: '#b89aff', line: '우두머리가 친 자리는 한 박자 뒤에 저절로 한 번 더 터집니다.', tip: '피한 자리로 곧장 되돌아가지 마세요.', delay: 1.25, mult: 0.7 },
  dry: { name: '바싹 마른 꿈', c: '#e8c878', line: '약초탕이 듣지 않습니다. 대신 간파하면 체력이 차오릅니다.', tip: '맞기 직전에 굴러 간파하면 체력 8%, 자세를 무너뜨리면 25%를 되찾습니다.', evade: 0.08, broke: 0.25 },
  fake: { name: '허깨비', c: '#9ae0ff', line: '우두머리가 허깨비 속에 섞입니다. 그림자가 없는 놈이 허깨비입니다.', tip: '허깨비를 건드리면 펑 터집니다. 진짜를 골라 치세요.', every: [15, 20], n: 2, sec: 11, rad: 3.4, no: ['twin', 'dark'] },
  ice: { name: '얼음판', c: '#a8e4ff', line: '이불이 꽁꽁 얼었습니다. 발이 미끄러집니다.', tip: '멈추려면 미리 손을 떼세요. 구르면 바로 방향을 바꿀 수 있습니다.' },
  glass: { name: '종이 몸', c: '#fff0d0', line: '모두가 종이처럼 가볍습니다. 세게 때리고, 세게 맞습니다.', tip: '주는 피해가 60%, 받는 피해가 60% 늘어납니다.', deal: 1.6, take: 1.6 },
};
// 이웃한 둘이 그 주의 규칙이 된다. 아홉 주에 한 바퀴이고 두 주 잇따라 같은 규칙이 나오지 않는다
const CYCLE = ['dark', 'mugung', 'twin', 'ring', 'echo', 'dry', 'fake', 'ice', 'glass'];
export const RULE_IDS = CYCLE;
const clash = (a, b) => RULES[a].no?.includes(b) || RULES[b].no?.includes(a);

// ---------------------------------------------------------------- 꿈에 나오는 우두머리
//   sky: 꿈 하늘 빛 [위, 아래], cloth: 이불 조각의 빛깔
export const DREAMS = [
  { m: 'dokkaebi_boss', name: '방망이가 산만 해지는 꿈', line: '금 나와라 뚝딱, 하고 치는데 나온 것은 금이 아니었다.', sky: ['#2a1a4e', '#e8743a'], cloth: ['#e8743a', '#f4c05a', '#7a3a8c', '#3a6a9c', '#f4e4c8'] },
  { m: 'gumiho', name: '아홉 번 웃는 꿈', line: '누군가 등 뒤에서 웃는다. 돌아볼 때마다 하나씩 는다.', sky: ['#2a1648', '#f07aa8'], cloth: ['#f07aa8', '#fff0f4', '#8a4ac8', '#e84a6a', '#f8c8a8'] },
  { m: 'bulgasari', name: '엄마를 닮은 꿈', line: '쇠동이가 가장 자주 꾸는 꿈. 나보다 아주아주 큰 그림자가 온다.', sky: ['#1c2038', '#c86a4a'], cloth: ['#8a94a8', '#c86a4a', '#3a4258', '#e8c08a', '#5a6a88'] },
  { m: 'heukho', name: '언덕이 캄캄해지는 꿈', line: '촛불이 하나씩 꺼지고, 그 자리에 눈이 두 개씩 켜진다.', sky: ['#0c0a24', '#7a4ae8'], cloth: ['#4a3a8c', '#1e1a3a', '#e8b84a', '#7a4ae8', '#c8c0e8'] },
  { m: 'gangcheori', name: '비가 거꾸로 오는 꿈', line: '빗방울이 하늘로 떨어진다. 그 위에 긴 것이 누워 있다.', sky: ['#0e2a3a', '#e8a03a'], cloth: ['#2a8a7a', '#e8a03a', '#1a4a5a', '#c84a2a', '#e8e0b8'] },
  { m: 'jangsan', name: '내 목소리가 부르는 꿈', line: '문밖에서 내가 나를 부른다. 문은 이미 열려 있다.', sky: ['#1a2a44', '#c8d8f0'], cloth: ['#e8eef8', '#7a9ac8', '#c84a5a', '#3a4a6a', '#a8c8e8'] },
  { m: 'frostgiant', name: '밥이 얼어붙는 꿈', line: '숟가락이 그릇에 붙었다. 천장에서 아주 큰 손이 내려온다.', sky: ['#12284a', '#8ae0ff'], cloth: ['#8ae0ff', '#f4fbff', '#3a78b8', '#c8a8e8', '#4ac0c8'] },
  { m: 'dongjang', name: '봄이 안 오는 꿈', line: '세고 또 세어도 겨울이다. 갑옷 부딪는 소리만 가까워진다.', sky: ['#141c3e', '#9ab0f0'], cloth: ['#3a4a8c', '#dce6ff', '#e87a9a', '#26365e', '#8ae4ff'] },
];

const DAY = 86400000, FIRST = Date.parse('2026-12-21T00:00:00Z');       // 꿈사냥이 열린 주
export const huntWeekNo = (now) => Math.round((Date.parse(weekKey(now) + 'T00:00:00Z') - FIRST) / (7 * DAY));
const mod = (a, n) => ((a % n) + n) % n;
// 그 주의 꿈: 우두머리와 규칙 셋(깊어질수록 앞에서부터 하나씩 더해진다)
export function weekDream(now) {
  const no = huntWeekNo(now), i = mod(no * 2 + 1, CYCLE.length), a = CYCLE[i], b = CYCLE[(i + 1) % CYCLE.length];
  let c = null;
  for (let k = 4; !c; k++) { const x = CYCLE[(i + k) % CYCLE.length]; if (x !== a && x !== b && !clash(x, a) && !clash(x, b)) c = x; }
  const n = mod(no, DREAMS.length);
  return { wk: weekKey(now), no, n, ...DREAMS[n], rules: [a, b, c] };
}
export const RULE_AT = [1, 3, 7];       // 이 깊이부터 규칙이 하나, 둘, 셋
export const rulesAt = (dream, d) => dream.rules.filter((_, i) => d >= RULE_AT[i]);
export const depthName = (d) => `${['한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'][d - 1]} 길`;
export { msToNextWeek, weekKey };

// 꿈속의 우두머리. 어느 꿈이든 같은 깊이면 같은 세기다. n: 함께 들어온 사람 수
export function dreamDef(m, d, n = 1, o = {}) {
  const base = scaleDef(MONSTERS[m], HUNT.lv), k = 1 + HUNT.hpPerPlayer * (n - 1);
  return {
    ...base, hp: Math.round(HUNT.hp * HUNT.hpUp ** (d - 1) * k * (o.hp || 1)), atk: Math.round(HUNT.atk * HUNT.atkUp ** (d - 1) * (o.atk || 1)), def: HUNT.def,
    xp: 0, gold: [0, 0], drops: [], eq: null, aggro: 99, leash: 999, scaled: `꿈${d}`, tag: o.tag || '꿈속의',
    phases: (MONSTERS[m].phases || []).map((p) => ({ ...p, call: undefined })),      // 꿈속에는 졸개가 오지 않는다
  };
}
// 이불 밖으로는 나갈 수 없다(가운데에서 잰 거리)
export const onQuilt = (dx, dz, pad = 0) => Math.hypot(dx, dz) < HUNT.r + pad;

// ---------------------------------------------------------------- 보상
// first: 이번 주에 이 깊이를 처음 깼나
export function huntReward(d, first) {
  const k = 1 + 0.12 * (d - 1);
  return first ? { iron: 4 + Math.floor((d - 1) / 2), xp: Math.round(hourXp(45) * 0.8 * k), gold: Math.round(3000 * k), essence: 20 + 5 * d } : { iron: 0, xp: Math.round(hourXp(45) * 0.2 * k), gold: Math.round(900 * k), essence: 5 + d };
}

// p.hunt = { best 이제껏 가장 깊이, wk 주, w 이번 주에 깬 깊이(비트), d 이번 주 최고, t 그 깊이의 가장 빠른 시간(초), day·dn 오늘 다시 깨고 얻은 꿈쇠, fed 쇠동이가 먹은 꿈쇠, b 이긴 꿈(비트) }
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
export function cleanHunt(raw) {
  const s = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
  return { best: int(raw?.best, HUNT.max), wk: s(raw?.wk), w: int(raw?.w, 2 ** HUNT.max - 1), d: int(raw?.d, HUNT.max), t: Math.max(0, Math.min(9999, Number(raw?.t) || 0)), day: s(raw?.day), dn: int(raw?.dn, 99), fed: int(raw?.fed, 1e6), b: int(raw?.b, 2 ** DREAMS.length - 1) };
}
export function rollHuntWeek(h, now) {
  const wk = weekKey(now); if (h.wk === wk) return false;
  h.wk = wk; h.w = 0; h.d = 0; h.t = 0; return true;
}
export const firstLeft = (h, d, now) => h.wk !== weekKey(now) || !(h.w & (1 << (d - 1)));
export const dayIronLeft = (h, now) => (h.day === dayKey(now) ? Math.max(0, HUNT.dayIron - h.dn) : HUNT.dayIron);
export const dreamsWon = (h) => { let n = 0; for (let i = 0; i < DREAMS.length; i++) if (h.b & (1 << i)) n++; return n; };
export const canDepth = (h, d) => Number.isInteger(d) && d >= 1 && d <= Math.min(HUNT.max, h.best + 1);

// ---------------------------------------------------------------- 쇠동이와 꿈쇠 장비
// 먹은 꿈쇠에 따라 자란다(내 눈에만)
export const GROW = [{ at: 0, name: '젖먹이' }, { at: 14, name: '개구쟁이' }, { at: 45, name: '송아지만 한' }, { at: 90, name: '황소만 한' }, { at: 150, name: '집채만 한' }];
export const growOf = (fed) => { let i = 0; while (GROW[i + 1] && fed >= GROW[i + 1].at) i++; return i; };

export const DREAM_TIER = 9;
export const DREAM_COST = { weapon: 14, body: 12, head: 9, feet: 9, acc: 10 };
export const DREAM_GOLD = 12000;
export const WAKE = { iron: 12, essence: 80 };      // 영웅 등급의 꿈쇠 장비를 전설로 깨운다. 고유 능력은 스스로 고른다
export const dreamItem = (slot, classId) => (slot === 'weapon' ? `w_${CLASSES[classId].weapon}_${DREAM_TIER}` : `a_${slot}_${DREAM_TIER}`);
export const isDream = (id) => ITEMS[id]?.type === 'equip' && ITEMS[id].tier === DREAM_TIER;
export const dreamWorn = (eq) => EQUIP_SLOTS.filter((s) => eq?.[s] && isDream(eq[s].id)).length;
// 함께 찰 때의 힘
export const DREAM_SET = [
  { n: 2, line: '정예와 우두머리에게 주는 피해 +6%', mods: { boss: 0.06 } },
  { n: 3, line: '간파하면 쇠동이의 넋이 달려들어 들이받는다(공격력 320%, 자세를 크게 흔든다. 6초에 한 번)', fx: 'calf' },
  { n: 5, line: '공격력 +6%, 최대 체력 +6%, 재사용 대기 3% 감소', mods: { atk: 0.06, mhp: 0.06, cdr: 0.03 } },
];
export const CALF = { cd: 6, mult: 3.2, stag: 9, rad: 2.6 };
export function setMods(eq) { const n = dreamWorn(eq), out = {}; for (const s of DREAM_SET) if (n >= s.n) for (const [k, v] of Object.entries(s.mods || {})) out[k] = (out[k] || 0) + v; return out; }
export const setFx = (eq) => { const n = dreamWorn(eq); return DREAM_SET.filter((s) => s.fx && n >= s.n).map((s) => s.fx); };
