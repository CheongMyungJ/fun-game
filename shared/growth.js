// 기술 성장: 기술 점수로 올리는 단련(1~5단)과 3단에서 고르는 비결(둘 중 하나), 심신 수련.
// 캐릭터의 배분 상태 sk = { r: { [기술 id]: 단 }, t: { [기술 id]: 1|2|3 }, p: { [수련 id]: 단 } }.  적히지 않은 기술은 1단.
import { CLASSES, SKILLS, getAction } from './classes.js';
import { AWAKEN, AWAKEN_TRAITS, art, each } from './awaken.js';
import { MAX_LEVEL } from './constants.js';
import { MU_TRAITS, BIG, enlarge } from './mudang.js';

export const RANK_MAX = 5;
export const TRAIT_RANK = 3;                 // 이 단부터 비결을 고를 수 있다
// 쌍비결: 5단에 이른 기술 하나에 두 비결을 함께 얹는다(t 값 3). 45레벨에 하나, 50레벨에 하나 더
export const TWIN = { rank: 5, lv: [45, 50] };
export const twinMax = (lv) => TWIN.lv.filter((n) => lv >= n).length;
export const twinUsed = (sk) => Object.values(sk?.t || {}).filter((t) => t === 3).length;
const RANK_MULT = 0.08, RANK_CD = 0.04, RANK_BUFF = 0.1;

// 비결: 기술의 모양을 바꾼다. mod(동작) → 바꿀 칸만 담은 객체
export const TRAITS = {
  // 검객
  sw_dash: [
    { name: '꿰뚫는 돌진', desc: '9m를 달리고, 달리는 동안 무적이 된다.', mod: (a) => ({ move: { ...a.move, dist: 9 }, iframe: [0, 0.32], hits: each(a, () => ({ back: 9 })) }) },
    { name: '잇단 돌진', desc: '재사용 대기와 드는 내공이 절반으로 준다.', mod: (a) => ({ cd: a.cd * 0.5, mp: Math.round(a.mp * 0.5) }) },
  ],
  sw_spin: [
    { name: '소용돌이', desc: '적을 앞으로 끌어당기며 베고 범위가 넓어진다.', mod: (a) => ({ hits: each(a, (h) => ({ rad: 5.2, kb: -3, mult: h.mult * 1.1 })) }) },
    { name: '멈추지 않는 칼', desc: '두 번 더 벤다.', mod: (a) => ({ dur: 1.25, cancel: 1.05, hits: [...a.hits.slice(0, 1), { ...a.hits[0], t: 0.42 }, { ...a.hits[0], t: 0.64 }, { ...a.hits[1], t: 0.9 }] }) },
  ],
  sw_roar: [
    { name: '산천을 울리는 호령', desc: '범위가 넓어지고 1초 더 오래 기절시킨다.', mod: (a) => ({ hits: each(a, (h) => ({ rad: 7.6, stun: h.stun + 1 })) }) },
    { name: '끓는 투지', desc: '체력을 15% 되찾고, 호령이 이어지는 동안 공격력도 25% 오른다.', mod: (a) => ({ heal: 0.15, buff: { ...a.buff, atk: 0.25 } }) },
  ],
  sw_tiger: [
    { name: '산울림', desc: '땅울림이 한 번 더 넓게 번진다.', mod: (a) => ({ hits: [...a.hits, { t: 0.85, shape: 'circle', rad: 7.8, fwd: 1.5, mult: 1.9, slow: { pct: 0.4, dur: 2 } }] }) },
    { name: '범의 심장', desc: '치명타 확률이 30% 오르고 준 피해의 12%를 체력으로 되찾는다.', mod: (a) => ({ hits: each(a, () => ({ crit: 0.3, leech: 0.12 })) }) },
  ],
  sw_parry: [
    { name: '물 흐르듯', desc: '성공하면 재사용 대기가 모두 사라진다.', mod: art({ refund: 1 }) },
    { name: '철벽', desc: '성공하면 체력을 12% 되찾고 5초 동안 방어력이 50% 오른다.', mod: art({ heal: 0.12, def: 0.5 }) },
  ],
  sw_swords: [
    { name: '아홉 자루', desc: '칼이 세 자루 늘어난다.', mod: art((a) => ({ n: a.n + 3 })) },
    { name: '칼 울타리', desc: '칼이 돌고 있는 동안 받는 피해가 25% 준다.', mod: art({ cut: 0.25 }) },
  ],
  // 궁사
  ar_rapid: [
    { name: '부챗살', desc: '앞으로 넓게 퍼지는 화살 다섯 발씩 두 번 쏜다.', mod: (a) => ({ dur: 0.75, cancel: 0.6, range: 10, hits: [0.2, 0.48].map((t) => ({ ...a.hits[0], t, n: 5, spread: 44, mult: 0.72 })) }) },
    { name: '한곳 쏘기', desc: '화살이 두 발 늘고 뒤로 갈수록 세진다.', mod: (a) => ({ hits: [0.12, 0.24, 0.36, 0.48, 0.6, 0.7, 0.8].map((t, i) => ({ ...a.hits[0], t, mult: 0.55 + i * 0.05 })) }) },
  ],
  ar_back: [
    { name: '발목 화살', desc: '맞은 적이 1.4초 동안 기절한다.', mod: (a) => ({ hits: each(a, () => ({ stun: 1.4 })) }) },
    { name: '제비 걸음', desc: '재사용 대기가 45% 줄고 더 멀리 물러난다.', mod: (a) => ({ cd: a.cd * 0.55, move: { ...a.move, dist: -7.5 } }) },
  ],
  ar_rain: [
    { name: '장대비', desc: '화살비가 세 번 더 쏟아진다.', mod: (a) => ({ hits: [0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0].map((t) => ({ ...a.hits[0], t })) }) },
    { name: '얼음비', desc: '범위가 넓어지고, 마지막에 적을 1초 얼린다.', mod: (a) => ({ hits: each(a, (h, i) => ({ rad: 5.6, slow: { pct: 0.6, dur: 2.5 }, ...(i === 3 ? { stun: 1 } : null) })) }) },
  ],
  ar_snipe: [
    { name: '산을 뚫는 화살', desc: '맞은 자리마다 치명타 확률이 50% 오르고 피해가 15% 는다.', mod: (a) => ({ hits: each(a, (h) => ({ crit: 0.5, mult: h.mult * 1.15 })) }) },
    { name: '숨 고르기', desc: '재사용 대기가 40% 줄고 더 빨리 쏜다.', mod: (a) => ({ cd: a.cd * 0.6, dur: 0.85, cancel: 0.68, hits: each(a, () => ({ t: 0.45 })) }) },
  ],
  ar_trap: [
    { name: '덫 밭', desc: '세 개까지 깔 수 있고 재사용 대기가 3초 준다.', mod: (a) => ({ cd: a.cd - 3, ...art({ max: 3 })(a) }) },
    { name: '쇠 가시', desc: '더 넓게 터지고 피해가 60% 는다.', mod: art((a) => ({ boom: 5, mult: a.mult * 1.6 })) },
  ],
  ar_hawk: [
    { name: '날랜 매', desc: '훨씬 자주 쪼아 댄다.', mod: art({ every: 0.55 }) },
    { name: '매서운 발톱', desc: '쪼인 적이 받는 피해가 30% 늘어난다.', mod: art({ weak: 0.3 }) },
  ],
  // 도사
  mg_fire: [
    { name: '세 갈래 불', desc: '불부적 세 장을 부채꼴로 던진다.', mod: (a) => ({ hits: each(a, () => ({ n: 3, spread: 30, mult: 1.15 })) }) },
    { name: '큰불', desc: '폭발이 넓고 거세지지만 재사용 대기가 1초 는다.', mod: (a) => ({ cd: a.cd + 1, hits: each(a, () => ({ explode: 5, mult: 2.7, kb: 1.5 })) }) },
  ],
  mg_frost: [
    { name: '된서리', desc: '범위가 넓어지고 1초 더 오래 얼린다.', mod: (a) => ({ hits: each(a, (h) => ({ rad: 7.4, stun: h.stun + 1 })) }) },
    { name: '서리 갑옷', desc: '6초 동안 방어력이 60% 오르고 체력을 12% 되찾는다.', mod: () => ({ heal: 0.12, buff: { id: 'frostarmor', name: '서리 갑옷', dur: 6, def: 0.6 } }) },
  ],
  mg_blink: [
    { name: '벼락 걸음', desc: '도착한 자리에 벼락이 떨어져 큰 피해를 주고 1초 기절시킨다.', mod: (a) => ({ hits: each(a, () => ({ rad: 4.2, mult: 2.4, stun: 1 })) }) },
    { name: '구름 걸음', desc: '재사용 대기가 절반으로 준다.', mod: (a) => ({ cd: a.cd * 0.5 }) },
  ],
  mg_thunder: [
    { name: '소나기 벼락', desc: '벼락이 두 번 더 내리친다.', mod: (a) => ({ hits: [0.5, 0.72, 0.94, 1.16, 1.4].map((t, i) => ({ ...a.hits[i === 4 ? 2 : 0], t })) }) },
    { name: '하늘의 벌', desc: '한 줄기에 모든 힘을 모은다. 치명타 확률이 40% 오른다.', mod: (a) => ({ hits: [{ ...a.hits[2], t: 0.6, rad: 4, mult: 5.6, crit: 0.4, stun: 1.5 }] }) },
  ],
  mg_well: [
    { name: '큰 소용돌이', desc: '훨씬 넓은 곳의 적을 끌어모은다.', mod: art({ rad: 9.5, pull: 1.7 }) },
    { name: '맥을 묶는 태극', desc: '터질 때 피해가 두 배가 되고 1.5초 기절시킨다.', mod: art((a) => ({ end: a.end * 2, stun: 1.5 })) },
  ],
  mg_ward: [
    { name: '무쇠 울타리', desc: '안에서 받는 피해가 65% 준다.', mod: art({ cut: 0.65 }) },
    { name: '맑은 샘', desc: '안에 있는 우리 편이 1초마다 체력과 내공을 3%씩 되찾는다.', mod: art({ heal: 0.03 }) },
  ],
  // 자객
  as_stab: [
    { name: '그림자 잇기', desc: '재사용 대기가 절반으로 준다.', mod: (a) => ({ cd: a.cd * 0.5 }) },
    { name: '급소 찌르기', desc: '피해가 20% 늘고 치명타 확률이 45% 오른다.', mod: (a) => ({ hits: each(a, (h) => ({ mult: h.mult * 1.2, crit: 0.45 })) }) },
  ],
  as_flurry: [
    { name: '피의 춤', desc: '준 피해의 14%를 체력으로 되찾는다.', mod: (a) => ({ hits: each(a, () => ({ leech: 0.14 })) }) },
    { name: '돌개바람', desc: '앞뒤를 가리지 않고 둘레의 적을 모두 벤다.', mod: (a) => ({ hits: each(a, (h) => ({ shape: 'circle', rad: 3.8, fwd: 0, mult: h.mult * 1.1 })) }) },
  ],
  as_stealth: [
    { name: '독 바른 칼', desc: '기습이 더 매서워져 공격력이 85% 오른다.', mod: (a) => ({ buff: { ...a.buff, atk: 0.85 } }) },
    { name: '달 그림자', desc: '6초 동안 숨고 체력을 15% 되찾는다. 재사용 대기도 25% 준다.', mod: (a) => ({ stealth: 6, heal: 0.15, cd: a.cd * 0.75 }) },
  ],
  as_storm: [
    { name: '끝없는 바람', desc: '세 번 더 베고 더 멀리 돌진한다.', mod: (a) => ({ dur: 1.15, cancel: 1, move: { ...a.move, dist: 11, t1: 1 }, iframe: [0.1, 1], hits: [0.16, 0.3, 0.44, 0.58, 0.72, 0.86, 1].map((t) => ({ ...a.hits[0], t, mult: 1.05 })) }) },
    { name: '피바람', desc: '적을 끌어모으고 준 피해의 10%를 체력으로 되찾는다.', mod: (a) => ({ hits: each(a, () => ({ kb: -2.5, rad: 4.2, leech: 0.1 })) }) },
  ],
  as_decoy: [
    { name: '독 그림자', desc: '터질 때 피해가 60% 늘고 4초 동안 적을 크게 늦춘다.', mod: art((a) => ({ mult: a.mult * 1.6, slow: { pct: 0.6, dur: 4 } })) },
    { name: '질긴 그림자', desc: '분신이 7초 동안 버틴다.', mod: art({ dur: 7 }) },
  ],
  as_exec: [
    { name: '저승길', desc: '체력이 절반 아래인 적에게부터 피해가 크게 는다.', mod: (a) => ({ hits: each(a, () => ({ exec: 0.5 })) }) },
    { name: '사냥꾼의 맥', desc: '쓰러뜨리면 6초 동안 공격력이 30% 오르고 체력을 8% 되찾는다.', mod: (a) => ({ hits: each(a, () => ({ onKill: { heal: 0.08, buff: { id: 'hunt', name: '사냥꾼의 맥', atk: 0.3 }, dur: 6 } })) }) },
  ],
  ...MU_TRAITS,
  ...AWAKEN_TRAITS,
};
// 두 비결을 그대로 이으면 한쪽이 묻히거나 지나치게 세지는 기술은 함께 쓸 때의 모양을 따로 정한다
TRAITS.ar_rapid.both = (a) => ({ dur: 0.95, cancel: 0.8, range: 10, hits: [0.12, 0.3, 0.48, 0.66, 0.82].map((t, i) => ({ ...a.hits[0], t, n: 5, spread: 40, mult: 0.32 + i * 0.03 })) });
TRAITS.mg_fire.both = (a) => ({ cd: a.cd + 1, hits: each(a, () => ({ n: 3, spread: 30, explode: 4.2, mult: 1.75, kb: 1.5 })) });
TRAITS.mg_thunder.both = (a) => ({ hits: [0.4, 0.62, 0.84, 1.06, 1.35].map((t, i) => (i < 4 ? { ...a.hits[0], t, mult: a.hits[0].mult * 0.8 } : { ...a.hits[2], t, rad: 4, mult: 5, crit: 0.4, stun: 1.5 })) });
// 비무장에서는 비결을 하나만 쓴다
export const oneTrait = (t) => (t === 3 ? 1 : t);
export const traitNames = (id, t) => (TRAITS[id] && t ? (t === 3 ? '쌍비결' : TRAITS[id][t - 1].name) : '');

// 심신 수련: 한 단마다 mods 만큼 오른다(배율 가산)
export const PASSIVES = {
  might: { name: '근력 단련', desc: '공격력 +2%', mods: { atk: 0.02 } },
  body: { name: '강골', desc: '최대 체력 +3%, 방어력 +2%', mods: { mhp: 0.03, def: 0.02 } },
  keen: { name: '급소 공부', desc: '치명타 확률 +1%, 치명타 피해 +4%', mods: { crit: 0.01, critd: 0.04 } },
  spirit: { name: '기백', desc: '기세 획득 +8%, 자세 피해 +6%', mods: { rage: 0.08, stag: 0.06 } },
  breath: { name: '호흡법', desc: '재사용 대기 -1%, 내공 회복 +15%', mods: { cdr: 0.01, mpr: 0.15 } },
};
export const PASSIVE_MAX = 5;

export const newBuild = () => ({ r: {}, t: {}, p: {} });
export const skillsOf = (classId) => [CLASSES[classId], AWAKEN[classId]].flatMap((c) => [...c.skills, c.ult]);
export const rankOf = (sk, id) => sk?.r?.[id] || 1;
export const traitOf = (sk, id) => (rankOf(sk, id) >= TRAIT_RANK ? sk?.t?.[id] || 0 : 0);

// 레벨마다 1점, 새 기술을 배우는 15·25레벨과 30·35·45레벨에는 2점, 둘째 무기를 얻는 20레벨에는 4점, 40·50레벨에는 3점을 더 얻는다
export const POINT_BONUS = { 15: 2, 20: 4, 25: 2, 30: 2, 35: 2, 40: 3, 45: 2, 50: 3 };
export const pointsTotal = (lv) => Math.max(0, lv - 1) + Object.entries(POINT_BONUS).reduce((n, [at, v]) => n + (lv >= +at ? v : 0), 0);
export function pointsSpent(sk) {
  let n = 0;
  for (const v of Object.values(sk?.r || {})) n += v - 1;
  for (const v of Object.values(sk?.p || {})) n += v;
  return n;
}
export const pointsLeft = (lv, sk) => pointsTotal(lv) - pointsSpent(sk);
export const resetCost = (lv) => lv * 40;

// 저장된 값을 안전하게 정리한다. 점수를 넘기면 처음부터 다시 나누게 한다
export function sanitizeBuild(raw, classId, lv) {
  const out = newBuild();
  if (!raw || typeof raw !== 'object') return out;
  for (const id of skillsOf(classId)) {
    const r = raw.r?.[id] | 0;
    if (r > 1 && lv >= SKILLS[id].lv) out.r[id] = Math.min(RANK_MAX, r);
    const t = raw.t?.[id] | 0;
    if (t >= 1 && t <= 3 && TRAITS[id] && rankOf(out, id) >= TRAIT_RANK) out.t[id] = t === 3 && (rankOf(out, id) < TWIN.rank || twinUsed(out) >= twinMax(lv)) ? 1 : t;
  }
  for (const id of Object.keys(PASSIVES)) { const v = raw.p?.[id] | 0; if (v > 0) out.p[id] = Math.min(PASSIVE_MAX, v); }
  return pointsSpent(out) > pointsTotal(Math.min(MAX_LEVEL, lv)) ? newBuild() : out;
}

export function passiveMods(sk) {
  const out = {};
  for (const [id, n] of Object.entries(sk?.p || {})) for (const [k, v] of Object.entries(PASSIVES[id]?.mods || {})) out[k] = (out[k] || 0) + v * n;
  return out;
}

// 단련과 비결을 입힌 실제 동작. 같은 조합은 한 번만 만든다
const cache = new Map();
export function resolveAction(classId, k, rank = 1, trait = 0) {
  const base = getAction(classId, k);
  if (!base || base.basic || (rank <= 1 && !trait)) return base;
  const key = `${k}|${rank}|${trait}`;
  let a = cache.get(key);
  if (a) return a;
  if (trait >= BIG) { a = { ...enlarge(resolveAction(classId, k, rank, trait - BIG)), trait }; cache.set(key, a); return a; }      // 큰 신으로 부른 무당의 기술
  a = { ...base };
  const T = TRAITS[k];
  if (trait === 3 && T) { if (T.both) Object.assign(a, T.both(base)); else for (const tr of T) Object.assign(a, tr.mod(a)); } else if (trait && T?.[trait - 1]) Object.assign(a, T[trait - 1].mod(base));
  const n = rank - 1;
  if (n > 0) {
    a.hits = a.hits.map((h) => ({ ...h, mult: h.mult * (1 + RANK_MULT * n) }));
    if (a.art?.mult) a.art = { ...a.art, mult: a.art.mult * (1 + RANK_MULT * n) };
    else if (a.art?.dur) a.art = { ...a.art, dur: a.art.dur * (1 + RANK_BUFF * n) };
    if (!a.ult) a.cd *= 1 - RANK_CD * n;
    if (a.buff) a.buff = { ...a.buff, dur: a.buff.dur * (1 + RANK_BUFF * n) };
  }
  a.cd = Math.round(a.cd * 100) / 100;
  a.trait = trait;
  cache.set(key, a);
  return a;
}
export const buildAction = (classId, k, sk) => resolveAction(classId, k, rankOf(sk, k), traitOf(sk, k));

// 화면 설명용: 다음 단에서 좋아지는 점
export function rankGain(id) {
  const s = SKILLS[id];
  const out = [];
  if (s.hits.length || s.art?.mult) out.push(`피해 +${Math.round(RANK_MULT * 100)}%`);
  if (!s.ult) out.push(`재사용 -${Math.round(RANK_CD * 100)}%`);
  if (s.buff || (s.art?.dur && !s.art.mult)) out.push(`지속 +${Math.round(RANK_BUFF * 100)}%`);
  return out.join(', ');
}
