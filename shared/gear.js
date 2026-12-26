// 장비의 무작위 옵션(o), 전설 장비의 고유 능력(u), 재련과 분해.
// 장비 한 점 = { id, r, e, f?, o?: [[옵션 id, 값(%)], ...], u?: 고유 능력 id, q?: 재련한 횟수 }
import { wakeOf } from './forging.js';
import { ITEMS, RARITY } from './items.js';
import { RELICS, RELIC_IDS } from './relics.js';

// 능력 배율(mods)에 쓰는 이름. 값은 모두 '더해지는 비율'이다(regen 만 초당 체력)
//   atk def mhp 공격력·방어력·최대 체력    crit 치명타 확률    critd 치명타 피해    cdr 재사용 대기 감소    leech 준 피해의 일부를 체력으로
//   rage 기세 획득    boss 우두머리·정예에게 주는 피해    basic 기본 공격 피해    skill 기술 피해    ult 필살기 피해    stag 자세 피해
//   sta 지구력 회복    mpr 내공 회복    luck 좋은 등급이 나올 확률    gold 엽전    xp 사냥 경험치    regen 초당 체력
export const MOD_KEYS = ['atk', 'def', 'mhp', 'crit', 'critd', 'cdr', 'leech', 'rage', 'boss', 'basic', 'skill', 'ult', 'stag', 'sta', 'mpr', 'luck', 'gold', 'xp', 'regen'];

// 옵션 종류. v: [최소, 최대](6단계 장비 기준 %, 낮은 단계는 작아진다)
export const OPTIONS = {
  atk: { name: '공격력', v: [2, 5], slots: ['weapon', 'acc', 'head'] },
  mhp: { name: '최대 체력', v: [2, 6], slots: ['head', 'body', 'feet'] },
  def: { name: '방어력', v: [3, 8], slots: ['head', 'body', 'feet'] },
  crit: { name: '치명타 확률', v: [1, 3], slots: ['weapon', 'acc', 'head'] },
  critd: { name: '치명타 피해', v: [5, 14], slots: ['weapon', 'acc'] },
  cdr: { name: '재사용 대기 감소', v: [1, 3], slots: ['weapon', 'head', 'acc'] },
  leech: { name: '피해 흡수', v: [0.6, 1.8], slots: ['weapon', 'acc'] },
  rage: { name: '기세 획득', v: [4, 12], slots: ['head', 'feet', 'acc'] },
  boss: { name: '강한 적에게 주는 피해', v: [3, 8], slots: ['weapon', 'acc'] },
  basic: { name: '기본 공격 피해', v: [4, 10], slots: ['weapon', 'feet'] },
  skill: { name: '기술 피해', v: [4, 10], slots: ['weapon', 'head'] },
  ult: { name: '필살기 피해', v: [6, 16], slots: ['weapon', 'acc', 'body'] },
  stag: { name: '자세 피해', v: [6, 16], slots: ['weapon', 'feet'] },
  sta: { name: '지구력 회복', v: [4, 12], slots: ['feet', 'body'] },
  mpr: { name: '내공 회복', v: [8, 22], slots: ['head', 'body', 'feet'] },
  luck: { name: '좋은 등급 확률', v: [4, 12], slots: ['feet', 'acc'] },
  gold: { name: '엽전 획득', v: [5, 14], slots: ['feet', 'body', 'acc'] },
};

// 고유 능력(전설 장비). fx 이름은 server/game/effects.js 가 쓰며 시련의 가호와 함께 쓴다
export const UNIQUES = {
  thunder: { slot: 'weapon', pre: '벼락을 부르는', desc: '치명타가 나면 벼락이 떨어져 둘레의 적에게 공격력 160% 피해를 준다. (1초에 한 번)' },
  echo: { slot: 'weapon', pre: '메아리치는', desc: '기본 공격을 네 번 맞힐 때마다 앞으로 기운이 뻗어 나가 공격력 180% 피해를 준다.' },
  finisher: { slot: 'weapon', pre: '숨통을 끊는', desc: '체력이 30% 아래로 떨어진 적에게 주는 피해가 30% 는다.' },
  fury: { slot: 'head', pre: '불타는 투지의', desc: '필살기를 쓰면 8초 동안 공격력이 25% 오른다.' },
  insight: { slot: 'head', pre: '꿰뚫어 보는', desc: '간파에 성공하면 모든 기술의 재사용 대기가 1.5초 준다.' },
  undying: { slot: 'body', pre: '쓰러지지 않는', desc: '죽을 피해를 입으면 버텨 내고 체력을 30% 되찾는다. (90초에 한 번)' },
  thorn: { slot: 'body', pre: '가시 돋친', desc: '맞을 때마다 둘레의 적에게 공격력 90% 피해를 되돌려 준다.' },
  gale: { slot: 'feet', pre: '회오리를 끄는', desc: '회피하면 떠난 자리에 회오리가 일어 공격력 130% 피해를 준다.' },
  feather: { slot: 'feet', pre: '깃털 같은', desc: '회피에 드는 지구력이 30% 준다.' },
  harvest: { slot: 'acc', pre: '넋을 거두는', desc: '적을 쓰러뜨리면 체력 4%를 되찾고 기세가 6 오른다.' },
  fortune: { slot: 'acc', pre: '복을 부르는', desc: '좋은 등급이 나올 확률이 25%, 엽전이 30% 는다.', mods: { luck: 0.25, gold: 0.3 } },
};
// 전설 보물(relics.js)의 능력은 그 보물에만 있다. 이름은 'r_' + 보물
for (const k of RELIC_IDS) UNIQUES['r_' + k] = { slot: RELICS[k].slot, pre: '', name: RELICS[k].pow, desc: RELICS[k].desc, relic: k };
export const UNIQUE_CD = { undying: 90 };

export const optionCount = (r) => r || 0;                       // 고급 1 · 희귀 2 · 영웅 3 · 전설 4
const tierK = (tier) => 0.45 + 0.55 * (tier / 6);
const round1 = (v) => Math.round(v * 10) / 10;
const round2 = (v) => Math.round(v * 100) / 100;                // 키운 보물의 값: 여러 번 키워도 좋고 나쁨이 틀어지지 않게 더 잘게 간직한다(보일 때는 0.1 단위)
const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

export function optionRange(key, tier) { const [a, b] = OPTIONS[key].v, k = tierK(tier); return [round1(a * k), round1(b * k)]; }
export const optionsFor = (slot) => Object.keys(OPTIONS).filter((k) => OPTIONS[k].slots.includes(slot));
export const uniquesFor = (slot) => Object.keys(UNIQUES).filter((k) => UNIQUES[k].slot === slot && !UNIQUES[k].relic);

function rollLine(def, taken, rnd) {
  const pool = optionsFor(def.slot).filter((k) => !taken.includes(k));
  const key = pick(pool, rnd), [a, b] = optionRange(key, def.tier);
  return [key, round1(a + (b - a) * rnd())];
}

// 등급에 맞는 옵션과 고유 능력을 새로 붙인다(inst 를 고쳐서 돌려준다)
export function rollOptions(inst, rnd = Math.random) {
  const def = ITEMS[inst.id];
  if (!def || def.type !== 'equip') return inst;
  if (def.relic) inst.r = 4;                      // 보물은 언제나 전설이다
  const n = optionCount(inst.r);
  if (n > 0) {
    inst.o = [];
    while (inst.o.length < n) inst.o.push(rollLine(def, inst.o.map((x) => x[0]), rnd));
  } else delete inst.o;
  if (inst.r >= 4) inst.u = def.relic ? 'r_' + def.relic : pick(uniquesFor(def.slot), rnd); else delete inst.u;
  return inst;
}

// 영웅 장비를 전설로 깨운다: 있던 옵션은 그대로 두고 한 줄을 더 붙이며, 고유 능력은 고른 것으로(꿈쇠 장비, dreamhunt.js)
export function wakeOptions(inst, u, rnd = Math.random) {
  const def = ITEMS[inst.id];
  inst.r = 4; inst.o ||= [];
  while (inst.o.length < optionCount(4)) inst.o.push(rollLine(def, inst.o.map((x) => x[0]), rnd));
  inst.u = u;
  return inst;
}

// 별 깨우기: 영웅 등급의 별빛(열째 단계) 장비를 별쇠로 전설까지 올린다. 고유 능력을 고를 수 있다
export const STAR_WAKE = { star: 14, essence: 120, gold: 20000 };
export const canStarWake = (it) => ITEMS[it?.id]?.tier === 10 && !ITEMS[it.id].relic && it.r === 3;

// 보물을 다음 단계로 키운다: 옵션의 좋고 나쁨은 그대로 두고 값만 새 단계에 맞춘다. 강화도 그대로 간다
export function growInst(inst, id) {
  const from = ITEMS[inst.id].tier, to = ITEMS[id].tier;
  for (const line of inst.o || []) { const [a, b] = optionRange(line[0], to); line[1] = round2(a + (b - a) * optionQuality(line, from)); }
  inst.id = id;
  return inst;
}

// 저장된 옵션 정리. 규칙에 맞지 않으면 null(다시 붙인다)
export function cleanOptions(it, def) {
  const r = it.r | 0, n = optionCount(r);
  if (!n) return {};
  if (!Array.isArray(it.o) || it.o.length !== n) return null;
  const o = [], seen = new Set();
  for (const line of it.o) {
    const [k, v] = Array.isArray(line) ? line : [];
    if (!OPTIONS[k] || !OPTIONS[k].slots.includes(def.slot) || seen.has(k) || !Number.isFinite(v)) return null;
    seen.add(k);
    const [a, b] = optionRange(k, def.tier);
    o.push([k, Math.min(b, Math.max(a, round2(v)))]);
  }
  const out = { o };
  if (it.q > 0) out.q = Math.min(999, it.q | 0);
  if (def.relic) { if (r < 4) return null; out.u = 'r_' + def.relic; }
  else if (r >= 4) { if (UNIQUES[it.u]?.slot !== def.slot || UNIQUES[it.u].relic) return null; out.u = it.u; }
  return out;
}

// 장비 한 점이 주는 능력 배율
export function gearMods(inst) {
  const out = {};
  if (!inst) return out;
  for (const [k, v] of inst.o || []) out[k] = (out[k] || 0) + v / 100;
  for (const [k, v] of Object.entries(UNIQUES[inst.u]?.mods || {})) out[k] = (out[k] || 0) + v;
  return out;
}
export const optionText = ([k, v]) => `${OPTIONS[k].name} +${round1(v)}%`;
// 그 줄이 범위에서 얼마나 좋은가 0..1
export function optionQuality([k, v], tier) { const [a, b] = optionRange(k, tier); return b > a ? Math.max(0, Math.min(1, (v - a) / (b - a))) : 1; }

// ---------------------------------------------------------------- 분해와 재련
export const ESSENCE = 'essence';
const SALVAGE = [1, 4, 14, 45, 130];
export function salvageYield(inst) {
  const def = ITEMS[inst.id];
  if (!def || def.type !== 'equip') return [];
  const out = [{ id: ESSENCE, n: Math.max(1, Math.round(SALVAGE[inst.r || 0] * (0.5 + def.tier * 0.25))) }];
  const st = Math.floor((inst.e || 0) / 2);
  if (st > 0) out.push({ id: def.slot === 'weapon' ? 'stone_w' : 'stone_a', n: st });
  return out;
}
export function rerollCost(inst) {
  const def = ITEMS[inst.id];
  if (!def || def.type !== 'equip' || !(inst.o?.length)) return null;
  const q = Math.min(12, inst.q || 0);
  return { essence: Math.round((3 + 2 * inst.r) * (0.5 + def.tier * 0.25) * (1 + q * 0.25)), gold: Math.round(50 * def.tier * inst.r * (1 + q * 0.25)) };
}
// i 번째 줄을 새로 뽑는다. 다른 줄과 겹치지 않고, 방금 것과 똑같은 값은 나오지 않는다
export function rerollLine(inst, i, rnd = Math.random) {
  const def = ITEMS[inst.id], old = inst.o[i];
  const others = inst.o.filter((_, j) => j !== i).map((x) => x[0]);
  let line = old;
  for (let n = 0; n < 8 && line[0] === old[0] && line[1] === old[1]; n++) line = rollLine(def, others, rnd);
  inst.o[i] = line;
  inst.q = (inst.q || 0) + 1;
  return line;
}

export function gearName(inst) {
  const def = ITEMS[inst.id];
  return `${inst.e > 10 ? wakeOf(inst.e).name + ' ' : ''}${UNIQUES[inst.u]?.pre ? UNIQUES[inst.u].pre + ' ' : ''}${def.name}`;
}
export { RARITY };
