// 무당: 방울과 부채로 신을 불러 싸우는 다섯째 직업. 기술·비결·신불·둘째 무기(오방기)를 여기 모아 두고 classes.js · growth.js · awaken.js 가 가져다 쓴다.
//
// 신불(신의 불빛): 신을 부르는 기술(god)을 쓰면 그 신의 불이 하나 켜진다. 같은 신은 한 번만 켜지고, 마지막으로 켠 뒤 LIGHT.sec 초가 지나면 모두 꺼진다.
//   서로 다른 불이 LIGHT.need 개 모이면 다음에 부르는 신은 '큰 신'으로 내려오고(enlarge) 불은 꺼진다. 무엇을 크게 부를지는 그때그때 고른다.
//   큰 신으로 쓴 동작은 비결 번호에 BIG 을 더해 부른다: resolveAction(직업, 기술, 단, 비결 + BIG). cast 메시지의 v 도 같은 값이다.
//
// 이어지는 기술(art). server/game/godarts.js 가 다룬다
//   doll : dur 초 동안 내가 받을 피해의 cut 만큼을 짚 인형이 대신 받는다. 끝나면 받은 것의 keep 배와 mult 를 둘레 rad 에 되갚는다(배율로 cap 까지)
//   gut  : dur 초 동안 펼친 굿판. 안의 우리 편은 공격력이 atk 만큼 오르고, 굿판 안에서 부른 내 신은 잠시 뒤 echo 배로 한 번 더 온다
//   pole : 꽂은 기. every 초마다 둘레 rad 를 때린다. max 개까지. 셋이 서면 그 사이의 적도 jin 배로 때린다
//   reap : 꽂아 둔 기를 모두 터뜨리며 거둔다(기마다 rad 안에 mult)
//   draw : 다섯 빛깔 기에서 n 개를 뽑는다. 무엇이 나와도 나와 가까운(party) 우리 편에게 좋은 일이 생긴다. pow: 세기
export const BIG = 10;
export const LIGHT = { need: 3, sec: 24 };
export const GODS = {
  jang: { name: '장군', color: '#ff7a5a' },
  dong: { name: '동자', color: '#ffd84a' },
  san: { name: '산신', color: '#9af09a' },
  yong: { name: '용왕', color: '#6ac8ff' },
};
export const GOD_IDS = Object.keys(GODS);
// 기 뽑기의 다섯 빛깔
export const FLAGS = [
  { id: 'red', name: '빨간 기', color: '#f0402e', say: '장군님이 칼을 빌려주신다', eff: '공격력이 크게 오릅니다', buff: { atk: 0.25 } },
  { id: 'white', name: '하얀 기', color: '#f6f8ff', say: '산신님이 어루만지신다', eff: '체력을 되찾습니다', heal: 0.16 },
  { id: 'yellow', name: '노란 기', color: '#ffc92e', say: '조상님이 앞을 막아 주신다', eff: '방어력이 크게 오릅니다', buff: { def: 0.4 } },
  { id: 'blue', name: '파란 기', color: '#3a7bf0', say: '용왕님이 물길을 여신다', eff: '재사용 대기가 줄어듭니다', cds: 3.5 },
  { id: 'green', name: '초록 기', color: '#2fae62', say: '액을 저쪽으로 돌려보낸다', eff: '둘레의 적이 더 아프게 맞습니다', weak: 0.2 },
];

const at = (list, o) => list.map((t) => ({ t, ...o }));
const each = (a, fn) => a.hits.map((h, i) => ({ ...h, ...fn(h, i) }));
const art = (o) => (a) => ({ art: { ...a.art, ...(typeof o === 'function' ? o(a.art) : o) } });
const B = (o) => ({ mp: 0, cd: 0, aim: 'dir', ...o });
const S = (id, name, lv, o) => [id, { id, name, lv, aim: 'dir', ...o }];

// ---------------------------------------------------------------- 신방울과 부채
export const MU_SKILLS = Object.fromEntries([
  S('mu_jang', '장군 모시기', 1, {
    god: 'jang', mp: 10, cd: 6, dur: 0.72, cancel: 0.5, anim: 'mCall', range: 6.6,
    hits: [{ t: 0.36, shape: 'arc', range: 7.4, angle: 130, mult: 2.1, kb: 1.2 }],
    fx: { kind: 'jang', color: '#ff7a5a' },
    desc: '장군신을 불러 앞을 크게 베게 한다.',
  }),
  S('mu_dong', '동자 부르기', 3, {
    god: 'dong', mp: 14, cd: 9, dur: 0.6, cancel: 0.44, anim: 'mToss', range: 11, aim: 'ground', aimMax: 13, aimDefault: 8,
    hits: [...at([0.36, 0.58, 0.8, 1.02], { shape: 'circle', rad: 3.7, mult: 0.46, slow: { pct: 0.35, dur: 1.4 } }), { t: 1.24, shape: 'circle', rad: 3.9, mult: 0.7, slow: { pct: 0.35, dur: 1.4 }, stun: 0.5 }],
    fx: { kind: 'dong', color: '#ffd84a' },
    desc: '장난꾸러기 동자들을 풀어놓는다. 적의 발목을 잡고 콩콩 뛰며 다섯 번 때린다.',
  }),
  S('mu_san', '산신의 범', 6, {
    god: 'san', mp: 16, cd: 12, dur: 0.66, cancel: 0.52, anim: 'mRide', range: 8, move: { dist: 8.5, t0: 0.05, t1: 0.42 }, iframe: [0, 0.48], heal: 0.06,
    hits: [{ t: 0.46, shape: 'circle', rad: 4.5, fwd: 0.6, mult: 1.7, stun: 0.8 }],
    fx: { kind: 'san', color: '#9af09a' },
    desc: '산신의 흰 범을 타고 앞으로 뛰어 덮친다. 뛰는 동안 무적이고 체력을 6% 되찾는다.',
  }),
  S('mu_yong', '용왕의 물결', 10, {
    god: 'yong', mp: 32, cd: 20, dur: 0.95, cancel: 0.76, anim: 'mCall2', range: 13,
    hits: [...at([0.42, 0.62, 0.82], { shape: 'rect', len: 15, back: 0.5, wid: 5.4, mult: 0.95, slow: { pct: 0.3, dur: 2 } }), { t: 1.06, shape: 'rect', len: 16, back: 0.5, wid: 6, mult: 1.75, kb: 3.5 }],
    fx: { kind: 'yong', color: '#6ac8ff' },
    desc: '용왕이 큰 물결을 몰고 앞을 길게 쓸고 지나간다.',
  }),
  S('mu_doll', '대신 맞는 짚 인형', 15, {
    mp: 18, cd: 18, dur: 0.5, cancel: 0.36, anim: 'mPin', range: 7, hits: [],
    art: { k: 'doll', dur: 7, cut: 0.4, rad: 5.6, mult: 1.8, keep: 1.2, cap: 7 },
    fx: { kind: 'doll', color: '#ffe0a0' },
    desc: '7초 동안 내가 받을 피해의 40%를 짚 인형이 대신 받는다. 끝나면 받은 아픔을 둘레의 적에게 되갚는다.',
  }),
  S('mu_gut', '굿판 벌이기', 25, {
    mp: 34, cd: 30, dur: 0.7, cancel: 0.52, anim: 'mGut', range: 7, hits: [],
    art: { k: 'gut', rad: 7, dur: 12, atk: 0.15, echo: 0.5 },
    fx: { kind: 'gut', color: '#ff9ad0' },
    desc: '선 자리에 12초 동안 굿판을 편다. 안의 우리 편은 공격력이 15% 오르고, 굿판에서 부른 신은 절반의 힘으로 한 번 더 온다.',
  }),
  S('mu_ult', '만신 내림', 5, {
    ult: true, mp: 0, rage: 100, cd: 6, dur: 1.8, cancel: 1.45, anim: 'mUlt', range: 8, iframe: [0, 1.4],
    hits: [{ t: 0.5, shape: 'arc', range: 9, angle: 200, mult: 3 }, { t: 0.8, shape: 'circle', rad: 6.5, fwd: 3.5, mult: 2.2, slow: { pct: 0.5, dur: 2 } }, { t: 1.08, shape: 'circle', rad: 7, fwd: 3.5, mult: 3, stun: 0.6 }, { t: 1.42, shape: 'circle', rad: 8.5, fwd: 3.5, mult: 5.2, kb: 3, stun: 1.4 }],
    fx: { kind: 'mansin', color: '#ffb0e0' },
    desc: '모시는 신을 한꺼번에 불러 내린다. 장군이 베고, 동자가 붙들고, 범이 덮치고, 용왕이 쓸어 간다. 쓰는 동안 무적.',
  }),
]);

export const MU_CLASS = {
  id: 'mudang', name: '무당', role: '중거리 · 신내림', weapon: 'bell', range: 9, color: '#d6468f',
  desc: '방울과 부채로 신을 불러 함께 싸운다. 서로 다른 신을 셋 부르면 다음 신이 크게 내려온다.',
  base: { hp: 124, hpL: 23, mp: 105, mpL: 10.5, atk: 7.4, atkL: 2.5, def: 1.6, defL: 0.9, crit: 0.09 },
  basic: [
    B({ dur: 0.46, cancel: 0.34, anim: 'mBell', hits: [{ t: 0.18, shape: 'proj', speed: 29, range: 14, rad: 0.75, mult: 1 }] }),
    B({ dur: 0.46, cancel: 0.34, anim: 'mFan', hits: [{ t: 0.18, shape: 'proj', speed: 29, range: 14, rad: 0.75, mult: 1 }] }),
    B({ dur: 0.66, cancel: 0.5, anim: 'mTurn', hits: [{ t: 0.3, shape: 'proj', speed: 24, range: 13, rad: 1.15, pierce: true, mult: 1.25 }] }),
  ],
  skills: ['mu_jang', 'mu_dong', 'mu_san', 'mu_yong', 'mu_doll', 'mu_gut'], ult: 'mu_ult',
};

export const MU_TRAITS = {
  mu_jang: [
    { name: '쌍칼 장군', desc: '장군이 되돌려 한 번 더 벤다.', mod: (a) => ({ hits: [...a.hits, { ...a.hits[0], t: 0.62, mult: a.hits[0].mult * 0.65, kb: 0 }] }) },
    { name: '성미 급한 장군', desc: '재사용 대기가 40% 준다.', mod: (a) => ({ cd: a.cd * 0.6 }) },
  ],
  mu_dong: [
    { name: '떼 지은 동자', desc: '더 많은 동자가 넓은 곳을 헤집으며 두 번 더 때린다.', mod: (a) => ({ hits: [...a.hits.slice(0, 4).map((h) => ({ ...h, rad: 4.9 })), { ...a.hits[0], t: 1.24, rad: 4.9 }, { ...a.hits[0], t: 1.46, rad: 4.9 }, { ...a.hits[4], t: 1.68, rad: 5 }] }) },
    { name: '발목 잡기', desc: '훨씬 느려지게 하고, 마지막에 1.5초 기절시킨다.', mod: (a) => ({ hits: each(a, (h) => ({ slow: { pct: 0.65, dur: 3 }, ...(h.stun ? { stun: 1.5 } : null) })) }) },
  ],
  mu_san: [
    { name: '산신의 품', desc: '나와 가까운 파티원이 체력을 14% 되찾는다.', mod: () => ({ heal: 0.14, healParty: 9 }) },
    { name: '큰 발톱', desc: '덮치는 피해가 60% 늘고 더 넓게, 더 오래 기절시킨다.', mod: (a) => ({ hits: each(a, (h) => ({ mult: h.mult * 1.6, rad: 5.8, stun: h.stun + 0.5 })) }) },
  ],
  mu_yong: [
    { name: '썰물', desc: '밀어내지 않고 앞으로 끌어당기며, 피해가 15% 는다.', mod: (a) => ({ hits: each(a, (h, i) => ({ mult: h.mult * 1.15, kb: i === a.hits.length - 1 ? -3.5 : -1.2 })) }) },
    { name: '마르지 않는 샘', desc: '준 피해의 10%를 체력으로 되찾는다.', mod: (a) => ({ hits: each(a, () => ({ leech: 0.1 })) }) },
  ],
  mu_doll: [
    { name: '단단히 엮은 짚', desc: '인형이 받을 피해의 65%를 대신 받는다.', mod: art({ cut: 0.65 }) },
    { name: '바늘 꽂기', desc: '되갚는 힘이 두 배가 되고 1.2초 기절시킨다.', mod: art((a) => ({ mult: a.mult * 2, keep: a.keep * 2, cap: a.cap * 1.6, stun: 1.2 })) },
  ],
  mu_gut: [
    { name: '밤샘 굿', desc: '굿판이 19초 동안 이어진다.', mod: art({ dur: 19 }) },
    { name: '큰 메아리', desc: '한 번 더 오는 신이 85%의 힘으로 때린다.', mod: art({ echo: 0.85 }) },
  ],
};

// 큰 신: 더 세고 넓게, 더 오래
export function enlarge(a) {
  const g = (v, k) => (v === undefined ? undefined : Math.round(v * k * 100) / 100);
  const hits = a.hits.map((h) => {
    const o = { ...h, mult: h.mult * 1.6 };
    for (const [k, m] of [['rad', 1.28], ['range', 1.25], ['len', 1.2], ['wid', 1.35]]) if (h[k]) o[k] = g(h[k], m);
    if (h.stun) o.stun = h.stun + 0.5;
    return o;
  });
  return { ...a, hits, big: 1, ...(a.heal ? { heal: a.heal * 2 } : null) };
}

// ---------------------------------------------------------------- 둘째 무기 · 오방기
export const MB_LIST = [
  S('mb_silk', '비단 휘감기', 20, {
    mp: 14, cd: 8, dur: 0.95, cancel: 0.74, anim: 'bWrap', range: 5.2,
    hits: [...at([0.2, 0.4], { shape: 'circle', rad: 6.4, fwd: 0, mult: 0.75, kb: -2.4 }), { t: 0.68, shape: 'circle', rad: 5.2, fwd: 0, mult: 1.6, kb: 1 }],
    fx: { kind: 'silk', color: '#ffb84a' },
    desc: '다섯 빛깔 비단을 크게 돌려 둘레의 적을 휘감아 끌어온 뒤 털어 낸다.',
  }),
  S('mb_plant', '기 꽂기', 20, {
    mp: 11, cd: 5, dur: 0.6, cancel: 0.44, anim: 'bPlant', range: 9, aim: 'ground', aimMax: 11, aimDefault: 5,
    hits: [{ t: 0.4, shape: 'circle', rad: 3, mult: 1.1 }], art: { k: 'pole', rad: 3.8, arm: 0.3, dur: 15, every: 0.75, mult: 0.26, max: 3, jin: 1 },
    fx: { kind: 'plant', color: '#ffd84a' },
    desc: '기를 던져 꽂는다. 15초 동안 둘레의 적을 때린다. 셋까지 세울 수 있고, 셋이 서면 그 사이의 적도 함께 때린다.',
  }),
  S('mb_reap', '기 거두기', 22, {
    mp: 18, cd: 12, dur: 0.66, cancel: 0.5, anim: 'bReap', range: 5,
    hits: [{ t: 0.3, shape: 'circle', rad: 5.2, fwd: 0, mult: 1.3 }], art: { k: 'reap', rad: 4.4, mult: 1.8 },
    fx: { kind: 'reap', color: '#ff9a5a' },
    desc: '둘레를 치면서, 꽂아 둔 기를 모두 터뜨리며 손안으로 불러들인다.',
  }),
  S('mb_draw', '기 뽑기', 26, {
    mp: 20, cd: 22, dur: 0.7, cancel: 0.52, anim: 'bDraw', range: 5, hits: [], art: { k: 'draw', n: 1, dur: 10, party: 9, pow: 1 },
    fx: { kind: 'draw', color: '#fff0c0' },
    desc: '눈을 감고 다섯 빛깔 기에서 하나를 뽑는다. 빛깔마다 다른 신이 10초 동안 나와 가까운 파티원을 돕는다.',
  }),
  S('mb_ult', '작두 타기', 20, {
    ult: true, mp: 0, rage: 100, cd: 6, dur: 1.9, cancel: 1.55, anim: 'bUlt', range: 6, iframe: [0, 1.55],
    hits: [...at([0.36, 0.54, 0.72, 0.9, 1.08], { shape: 'circle', rad: 6.6, fwd: 0, mult: 1.55, kb: -1.2 }), { t: 1.44, shape: 'circle', rad: 8.6, fwd: 0, mult: 6, kb: 3, stun: 1.2 }],
    fx: { kind: 'jakdu', color: '#bfe0ff' },
    desc: '시퍼런 작두날 위에 맨발로 올라 춤춘다. 날이 온 둘레를 베고, 뛰어내리며 땅을 울린다. 쓰는 동안 무적.',
  }),
];
export const MB_SWAP = [
  ['mb_on', 1, '기 펼치기', { dur: 0.5, cancel: 0.35, anim: 'bOn', range: 4.6, hits: [{ t: 0.2, shape: 'circle', rad: 4.8, fwd: 0, mult: 1.45, kb: 1.5 }], fx: { kind: 'silk', color: '#ffb84a' } }, '오방기를 활짝 펼치며 둘레를 휩쓴다.'],
  ['mb_off', 0, '방울 울리기', { dur: 0.5, cancel: 0.35, anim: 'mRing', range: 5, hits: [{ t: 0.22, shape: 'circle', rad: 5.2, fwd: 0, mult: 1.35, slow: { pct: 0.4, dur: 2.5 } }], fx: { kind: 'ring', color: '#ffe08a' } }, '방울을 꺼내 크게 울려 둘레의 적을 느리게 한다.'],
];
export const MB_AWAKEN = {
  weapon: 'flag', wname: '오방기', first: '신방울', range: 3.9, ult: 'mb_ult', swap: ['mb_off', 'mb_on'], skills: ['mb_silk', 'mb_plant', 'mb_reap', 'mb_draw'],
  say: '다섯 방위의 빛깔을 단 큰 기. 터를 잡아 기를 세우고, 기를 뽑아 운을 연다.',
  basic: [
    B({ dur: 0.5, cancel: 0.37, anim: 'bSweepR', hits: [{ t: 0.21, shape: 'arc', range: 4.5, angle: 165, mult: 1.25 }] }),
    B({ dur: 0.5, cancel: 0.37, anim: 'bSweepL', hits: [{ t: 0.21, shape: 'arc', range: 4.5, angle: 165, mult: 1.25 }] }),
    B({ dur: 0.76, cancel: 0.58, anim: 'bTwirl', hits: [{ t: 0.24, shape: 'circle', rad: 4.5, fwd: 0, mult: 0.85 }, { t: 0.42, shape: 'circle', rad: 4.8, fwd: 0, mult: 1.15, kb: 1.2 }] }),
  ],
};
export const MB_TRAITS = {
  mb_silk: [
    { name: '열두 자 비단', desc: '훨씬 넓은 둘레에서 끌어온다.', mod: (a) => ({ hits: each(a, (h, i) => ({ rad: i < 2 ? 8.6 : 6.6 })) }) },
    { name: '명주실 감기', desc: '준 피해의 9%를 체력으로 되찾는다.', mod: (a) => ({ hits: each(a, () => ({ leech: 0.09 })) }) },
  ],
  mb_plant: [
    { name: '깊이 박은 기', desc: '기가 24초 동안 서 있고 더 넓게 때린다.', mod: art({ dur: 24, rad: 4.8 }) },
    { name: '울부짖는 기', desc: '기가 거의 두 배로 자주 때린다.', mod: art({ every: 0.42 }) },
  ],
  mb_reap: [
    { name: '명줄 잇기', desc: '거둔 기 하나마다 체력을 5% 되찾는다.', mod: art({ heal: 0.05 }) },
    { name: '다시 꽂을 채비', desc: '기를 하나라도 거두면 기 꽂기를 바로 다시 쓸 수 있고, 터지는 힘이 25% 는다.', mod: art((a) => ({ again: 1, mult: a.mult * 1.25 })) },
  ],
  mb_draw: [
    { name: '두 자루 뽑기', desc: '서로 다른 기를 둘 뽑는다.', mod: art({ n: 2 }) },
    { name: '용한 손', desc: '뽑은 기의 힘이 60% 세진다.', mod: art({ pow: 1.6 }) },
  ],
};
