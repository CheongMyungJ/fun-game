// 전투력: 레벨·장비·단련·깨달음으로 얼마나 강해졌는지 한눈에 견주는 값. 보여 주기만 하고 아무 데도 문을 걸지 않는다.
//   '얼마나 빨리 쓰러뜨리나(공세)'와 '얼마나 오래 버티나(수세)'를 곱해 제곱근을 낸다. 둘 다 두 배가 되면 전투력도 두 배다.
//   실제 피해 계산(calcDamage, hurtDamage)과 같은 셈을 따르므로, 그 계산식을 고치면 여기도 함께 고친다. test/unit/power.test.js 가 진짜 싸움과 견준다.
//   잠깐 걸리는 효과(음식, 무공의 기운, 시련의 가호)는 넣지 않는다.
import { CLASSES, CLASS_IDS, SKILLS } from './classes.js';
import { ITEMS } from './items.js';
import { EQUIP_SLOTS, MAX_LEVEL } from './constants.js';
import { playerStats, guardBase, gapOf, CRIT_MULT } from './formulas.js';
import { setMods, setFx } from './dreamhunt.js';
import { edgeOf } from './monsters.js';

const SCALE = 10;
const MIX = { basic: 0.4, skill: 0.5, ult: 0.1 };      // 온 피해에서 기본 공격, 기술, 필살기가 차지하는 몫(어림)
const RANK = 0.008;                                     // 기술 단련 한 단이 온 피해에 보태는 몫
const LEVEL = 1.01;                                     // 레벨이 높으면 레벨 차이(gapOf)에 덜 눌린다
// 전설 장비의 고유 능력은 어림한 몫으로 셈한다 [공세, 수세]
const UNIQ = { thunder: [0.1, 0], echo: [0.1, 0], finisher: [0.08, 0], fury: [0.05, 0], insight: [0.03, 0], undying: [0, 0.15], thorn: [0.05, 0], gale: [0.04, 0], feather: [0, 0.03], harvest: [0.02, 0.05], fortune: [0, 0] };
const RELIC = { weapon: [0.12, 0], head: [0.08, 0], body: [0.04, 0.08], feet: [0.05, 0.03], acc: [0.1, 0] };
const CALF = 0.04;
// 몸과 무기의 생김새가 달라도 같은 레벨에 같은 장비면 비슷한 숫자가 되게 맞춘다
const EVEN = { swordsman: 1.05, archer: 1, mage: 0.965, assassin: 1.03, mudang: 0.985 };

// c: { classId, lv, eq, mods: [장비 밖의 능력 배율들], sk: 기술 단련 }
export function powerOf(c) {
  const s = playerStats(c.classId, c.lv, c.eq, [], [...(c.mods || []).filter(Boolean), setMods(c.eq)]), m = s.mods;
  let a = 1, b = 1;
  for (const [id, r] of Object.entries(c.sk?.r || {})) if (SKILLS[id]) a += (r - 1) * RANK;
  for (const slot of EQUIP_SLOTS) {
    const it = c.eq?.[slot], w = it?.u && (ITEMS[it.id]?.relic ? RELIC[slot] : UNIQ[it.u]);
    if (w) { a += w[0]; b += w[1]; }
  }
  if (setFx(c.eq).includes('calf')) a += CALF;
  const off = a * s.atk * (1 + s.crit * (CRIT_MULT - 1 + m.critd)) * (1 + MIX.basic * m.basic + MIX.skill * m.skill + MIX.ult * m.ult) * (1 + m.boss * 0.3) / (1 - m.cdr * MIX.skill);
  const hold = b * s.mhp * (1 + s.def / guardBase(c.lv)) * (1 + m.leech * 4);
  return Math.round((SCALE * Math.sqrt(off * hold) * LEVEL ** c.lv) / (EVEN[c.classId] || 1));
}

// ---------------------------------------------------------------- 권장 전투력
// 들판의 기세(monsters.js 의 WILD)와 같은 잣대: 스무 레벨부터는 그 레벨에 찰 수 있는 가장 높은 단계의 영웅 장비 +5, 여덟 레벨은 고급 장비 +2, 첫 레벨은 처음 받은 무기와 옷. 그 사이는 고르게 잇는다
// 옵션과 수련이 쌓이는 스물여섯 레벨부터는 요괴가 세진 만큼(edgeOf) 권하는 힘도 오른다
const TIERS = [1, 2, 3, 4, 5, 6, 7, 8, 10];
const wear = (classId, lv, r, e, slots = EQUIP_SLOTS) => {
  const t = TIERS.filter((n) => ITEMS[`a_head_${n}`].lv <= lv).at(-1) || 1;
  return Object.fromEntries(slots.map((s) => [s, { id: s === 'weapon' ? `w_${CLASSES[classId].weapon}_${t}` : `a_${s}_${t}`, r, e }]));
};
export const refPower = (classId, lv) => {
  const at = (r, e, slots) => powerOf({ classId, lv, eq: wear(classId, lv, r, e, slots) }), k = Math.max(0, Math.min(1, (lv - 8) / 12)), j = Math.max(0, (8 - lv) / 7);
  return lv < 8 ? at(0, 0, ['weapon', 'body']) * j + at(1, 2) * (1 - j) : at(1, 2) * (1 - k) + at(3, 5) * k;
};
const neat = (v) => { const q = v < 3000 ? 50 : v < 10000 ? 100 : 500; return Math.round(v / q) * q; };
const REC = [];
// 새 단계의 장비가 열리는 레벨에서 갑자기 뛰지 않게 앞뒤 두 레벨과 고르게 한다
function recAt(lv) {
  const n = Math.max(1, Math.min(MAX_LEVEL, Math.round(lv)));
  return (REC[n] ||= neat([-2, -1, 0, 1, 2].reduce((s, d) => s + CLASS_IDS.reduce((a, c) => a + refPower(c, Math.max(1, Math.min(MAX_LEVEL, n + d))), 0), 0) / 5 / CLASS_IDS.length * edgeOf(n)));
}
export const STRONG = 1.15;      // 우두머리와 정예는 조금 더 높게 권한다
export const recPower = (lv, strong = false) => (strong ? neat(recAt(lv) * STRONG) : recAt(lv));
// 내 힘이 알맞은가: fit 넉넉함 | near 조금 모자람 | hard 벅참.  foe: 상대의 레벨. 레벨이 많이 모자라면 힘이 다 통하지 않는 만큼 깎아서 본다
export function powerFit(power, rec, lv, foe) {
  const g = gapOf(lv, foe), k = (power * Math.sqrt(g.give / g.take)) / Math.max(1, rec);
  return k >= 0.97 ? 'fit' : k >= 0.78 ? 'near' : 'hard';
}
