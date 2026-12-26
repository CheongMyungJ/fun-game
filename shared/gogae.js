// 끝없는 고개: 「떡 하나 주면 안 잡아먹지」. 밤의 고개를 하나씩 넘는 끝없는 도전.
//   고개마다 다른 땅에서 요괴 무리와 싸우고, 다섯 고개마다 우두머리가 새 공격(mare.js)을 들고 나온다.
//   한 고개를 넘으면 가호를 하나 고른다. 그러면 범이 길을 막고 값을 달라고 한다: 떡을 하나 주거나, 셋 가운데 하나의 저주(curses.js)를 받아야 다음 고개로 간다.
//   같은 주에는 모두가 같은 차례의 고개를 넘는다. 주마다 순위를 겨룬다(많이 넘은 순, 같으면 빨리 넘은 순. 혼자와 함께를 따로 센다).
import { hourXp } from './pace.js';
import { CURSE_IDS } from './curses.js';
import { weekKey } from './trial.js';

export const GOGAE = {
  lv: 40, npc: 'tteok_dusk', R: 17,                  // 들어갈 수 있는 레벨, 떡장수, 싸움터 반지름
  tteok: 3, hold: 5, boss: 5,                         // 처음에 지닌 떡, 지닐 수 있는 떡, 우두머리가 나오는 고개
  sec: 90, eliteSec: 120, bossSec: 180, pickSec: 25, tollSec: 25, joinSec: 15, startSec: 2.6, goSec: 1.5,
  perHead: 0.62, iron: 4, board: 50,                  // 한 사람 늘 때마다 체력, 하루에 우두머리 고개에서 얻는 별쇠, 순위에 남는 사람
  base: { hp: 0.95, atk: 0.7, bossHp: 0.19 }, grow: { hp: 1.145, atk: 1.09 }, mlv: 50,
  ease: [1, 1, 1, 0.68],                                  // 땅마다 요괴의 체력에 곱하는 값(미리내의 요괴는 본디 1.5배쯤 질기다)
};
export const LAND_NAMES = ['범의 땅', '흰뫼', '해거름', '미리내'];
// 고개가 되는 자리. mons: 그 땅의 요괴
const V = (id, land, name, x, z, mons, line) => ({ id, land, name, x, z, mons, line });
export const VENUES = [
  V('pine', 0, '늑대 고개', -225, 81, ['wolf', 'shadowtiger', 'bulgae'], '소나무 사이로 눈들이 반짝입니다'),
  V('pass', 0, '장승 고개', -66, -10, ['jangseung', 'dokkaebi', 'statue'], '길가의 장승이 고개를 돌립니다'),
  V('ruins', 0, '성터 고개', 165, -313, ['statue', 'yacha', 'geuseundae'], '무너진 성에서 발소리가 납니다'),
  V('nether', 0, '저승 고개', -61, -408, ['yacha', 'geuseundae', 'bulgae'], '이 길은 산 사람의 길이 아닙니다'),
  V('reed', 0, '갈대 고개', 391, -159, ['heojaebi', 'gale', 'susal'], '갈대가 바람 없이도 흔들립니다'),
  V('bamboo', 0, '도깨비 고개', 222, -109, ['dokkaebi', 'heojaebi', 'jangseung'], '대숲에서 북소리가 들립니다'),
  V('birch', 1, '자작나무 고개', 187, -814, ['frostwolf', 'changgwi', 'snowman'], '흰 나무 뒤에 흰 것이 서 있습니다'),
  V('snow', 1, '눈꽃 고개', -131, -786, ['snowman', 'nundo', 'frostwolf'], '발자국이 하나 더 있습니다'),
  V('cliff', 1, '벼랑 고개', -266, -972, ['icedeer', 'changgwi', 'frostwolf'], '아래에서 찬 숨이 올라옵니다'),
  V('peak', 1, '하늘못 고개', 0, -1010, ['spearman', 'bowman', 'icedeer'], '얼어붙은 군사들이 줄을 맞춥니다'),
  V('twelve', 2, '열두 고개', -77, -1577, ['yagwang', 'mimictiger', 'ropesnake'], '누군가 문을 두드립니다. "엄마 왔다."'),
  V('mill', 2, '방아 고개', 109, -1547, ['moonrabbit', 'yagwang', 'mimictiger'], '밤새 떡방아 찧는 소리가 납니다'),
  V('rope', 2, '썩은 줄 고개', 73, -1773, ['ropesnake', 'yagwang', 'moonrabbit'], '하늘에서 줄이 내려와 있습니다'),
  V('susu', 2, '수수밭 고개', -57, -1677, ['mimictiger', 'ropesnake', 'moonrabbit'], '수수 대가 붉게 물들었습니다'),
  V('star', 3, '별똥 고개', -112, -2104, ['starling', 'starox', 'jelly'], '떨어진 별이 아직 뜨겁습니다'),
  V('ford', 3, '여울 고개', 100, -2138, ['starox', 'jelly', 'starling'], '은하수 건너는 소리가 납니다'),
  V('dolmen', 3, '칠성 고개', 128, -2262, ['dolman', 'silkspider', 'starox'], '돌이 고개를 듭니다'),
  V('loom', 3, '베틀 고개', -130, -2233, ['silkspider', 'crowman', 'jelly'], '베 짜는 소리가 뚝 그칩니다'),
  V('night', 3, '밤의 끝', 62, -2388, ['murk', 'eyelamp', 'crowman'], '여기부터는 별도 없습니다'),
];
export const VENUE_BY_ID = Object.fromEntries(VENUES.map((v) => [v.id, v]));
// 다섯 고개마다의 우두머리와 그 자리. 열째 고개마다 길을 막던 범이 몸소 나온다
export const GOGAE_BOSS = [['dokkaebi_boss', 'bamboo'], ['gumiho', 'pine'], ['heukho', 'ruins'], ['gangcheori', 'nether'], ['jangsan', 'snow'], ['dongjang', 'peak'], ['samjogo', 'star']];
export const TIGER = 'gogae_beom', TIGER_AT = 'twelve';
export const isBossPass = (k) => k % GOGAE.boss === 0;
export const isTiger = (k) => k % 10 === 0;

// 주마다 정해지는 난수. 같은 주, 같은 고개면 누구에게나 같다
export function seeded(text) {
  let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
const shuffle = (list, rnd) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// 그 주의 k 째 고개: { k, v 자리, boss?, kinds, waves, elites }
export function passOf(wk, k) {
  const lap = Math.floor((k - 1) / 20), land = Math.floor((k - 1) / 5) % 4, i = (k - 1) % 5, rnd = seeded(`${wk}:${k}`);
  if (isBossPass(k)) {
    if (isTiger(k)) return { k, boss: TIGER, v: VENUE_BY_ID[TIGER_AT] };
    const list = shuffle(GOGAE_BOSS, seeded(`${wk}:boss:${Math.floor((k / 5 - 1) / 14)}`)), [boss, at] = list[((k - 5) / 10) % list.length];
    return { k, boss, v: VENUE_BY_ID[at] };
  }
  const v = shuffle(VENUES.filter((q) => q.land === land), seeded(`${wk}:land:${land}:${lap}`))[i];
  return { k, v, kinds: shuffle(v.mons, rnd), waves: k < 6 ? 2 : 3, elites: k % 5 === 3 ? 2 : k > 7 ? 1 : 0 };
}
export const passPower = (k) => ({ hp: GOGAE.base.hp * Math.pow(GOGAE.grow.hp, k - 1), atk: GOGAE.base.atk * Math.pow(GOGAE.grow.atk, k - 1) });
// 첫 고개, 2번째 고개 …
export const passName = (k) => (k === 1 ? '첫 고개' : `${k}번째 고개`);
export const passCount = (k, n = 1) => Math.min(10, Math.round((3.4 + Math.min(k, 16) / 5) * (1 + 0.3 * (n - 1))));
export const passSec = (k) => (isBossPass(k) ? GOGAE.bossSec : k % 5 === 3 ? GOGAE.eliteSec : GOGAE.sec);

// ---------------------------------------------------------------- 범에게 치르는 값
export const TTEOK = 'tteok';
export const TIGER_SAYS = ['떡 하나 주면 안 잡아먹지!', '고소한 냄새가 나는데. 광주리 좀 볼까?', '또 너로구나. 이번 고개는 값이 다르다.', '떡이 없으면 다른 것을 다오.', '밤이 길다. 천천히 골라라.', '이 고개는 내 고개다.'];
export const TIGER_ATE = ['꿀꺽. 지나가거라.', '음, 팥고물이구나. 좋다.', '하나만? …그래, 약속은 약속이지.'];
export const TIGER_TOOK = ['그것도 맛있지. 지나가거라.', '잘 받았다. 다음 고개에서 보자.', '흐흐. 발이 무거워졌을 게다.'];

// ---------------------------------------------------------------- 상
export const passGain = (k) => { const b = isBossPass(k) ? 3 : 1; return { xp: Math.round(hourXp(45) * (0.03 + 0.001 * k) * b), gold: Math.round((260 + 34 * k) * b), essence: (2 + Math.floor(k / 3)) * (b > 1 ? 4 : 1) }; };
// 한 주에 가장 멀리 간 고개의 상(다음 주에 받는다)
export function gogaeWeek(k) {
  if (k < 3) return null;
  return { gold: 1500 * k, items: [['star_iron', 2 + Math.floor(k * 0.8)], ['essence', k * 6], ['jade', 2 + Math.floor(k / 2)]] };
}
// 처음으로 그 고개를 넘었을 때 한 번
export const GOGAE_FIRST = [
  { k: 5, items: [['star_iron', 5], ['essence', 40]] }, { k: 10, items: [['c_head_beomsu', 1], ['star_iron', 5]] }, { k: 15, items: [['star_iron', 12], ['jade', 15]] },
  { k: 20, items: [['c_back_cub', 1], ['star_iron', 10]] }, { k: 25, items: [['star_iron', 20]] }, { k: 30, items: [['star_iron', 30], ['jade', 40]] },
];

// ---------------------------------------------------------------- 저장
// best: 가장 멀리 넘은 고개, wk·wf: 이번 주와 그 주의 최고, last: 지난주 최고(상을 아직 안 받았으면), day·n: 오늘 얻은 별쇠, ms: 받은 첫 상(비트), t: 모두 넘은 고개
export function cleanGogae(d) {
  const int = (v, m) => Math.max(0, Math.min(m, Math.floor(Number(v) || 0))), str = (v) => (typeof v === 'string' ? v.slice(0, 10) : '');
  return { best: int(d?.best, 999), wk: str(d?.wk), wf: int(d?.wf, 999), last: int(d?.last, 999), day: str(d?.day), n: int(d?.n, 99), ms: int(d?.ms, 1023), t: int(d?.t, 1e7) };
}
export function rollGogaeWeek(g, now) { const wk = weekKey(now); if (g.wk === wk) return false; g.last = g.wk ? Math.max(g.last, g.wf) : 0; g.wk = wk; g.wf = 0; return true; }
export const curseCount = (cu) => CURSE_IDS.reduce((n, id) => n + (cu?.[id] || 0), 0);
export const farther = (a, b) => b.k - a.k || a.s - b.s || a.at - b.at;
