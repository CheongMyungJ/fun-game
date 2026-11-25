/* 해무리뎐 · 자료: 범바위골(셋째 고을), 물고기와 음식 */

/* 무기 여덟째~열한째 단계 */
(function () {
  const tiers = [{ g: 0, lv: 16, atk: 30, price: 2400 }, { g: 1, lv: 18, atk: 36 }, { g: 2, lv: 20, atk: 43, crit: 5 }, { g: 3, lv: 22, atk: 52, crit: 7 }];
  const tint = [['#b9c0c7', '#7f8791', '#ad7842'], ['#e9e2d2', '#a3a8ad', '#d8503f'], ['#ffffff', '#cfe0ff', '#8fb8ff'], ['#ffd27a', '#f08a3c', '#1c1728']];
  const names = {
    sword: ['사냥꾼의 칼', '늑대 이빨 칼', '갈기 칼', '산군의 발톱'], bow: ['물푸레 활', '늑대 심줄 활', '갈기 활', '산군의 활'],
    bell: ['산방울', '늑대 뼈 방울', '갈기 방울', '산군의 방울'], stick: ['물푸레 채', '늑대 뼈 채', '갈기 채', '산군의 채']
  };
  Object.keys(names).forEach((wt) => tiers.forEach((tr, i) => {
    const st = { atk: tr.atk }; if (tr.crit) st.crit = tr.crit;
    const sw = WTYPES[wt].swap(tint[i]);
    gear(wt + (i + 8), 'w', names[wt][i], tr.g, tr.lv, st, { wt: wt, cls: WTYPES[wt].cls, price: tr.price, ico: [wt, sw], hand: sw, blade: [WOODS.T, tint[i][0], '#ffffff'] });
  }));
})();
gear('h6', 'h', '털벙거지', 0, 16, { hp: 52, def: 3 }, { price: 1500, ico: ['hat', { t: '#9a7850', T: '#6a4c30', r: '#412a1e' }] });
gear('h7', 'h', '멧돼지 가죽 투구', 1, 17, { hp: 64, def: 4 }, { set: 'hunt', ico: ['hat', { t: '#7a522d', T: '#412a1e', r: '#f4efe3' }] });
gear('c7', 'c', '솜 두루마기', 0, 16, { hp: 84, def: 4 }, { price: 2000, ico: ['jeogori', { w: '#b9b2a6', W: '#8d867b', b: '#412a1e', r: '#d8503f' }, true], swap: { w: '#b9b2a6', W: '#8d867b', b: '#412a1e', B: '#2a1f1a' } });
gear('c8', 'c', '늑대 가죽 옷', 1, 18, { hp: 104, def: 5 }, { set: 'hunt', ico: ['vest', { e: '#8f959c', E: '#5a606a' }], swap: { w: '#8f959c', W: '#5a606a', b: '#412a1e', B: '#2a1f1a' } });
gear('c9', 'c', '흰 갈기 도포', 2, 20, { hp: 128, def: 6, mp: 20 }, { ico: ['jeogori', { w: '#ffffff', W: '#dfe6ee', b: '#d8503f', r: '#d8503f' }], swap: { w: '#ffffff', W: '#dfe6ee', b: '#d8503f', B: '#9a2e2c' } });
gear('f5', 'f', '털신', 0, 16, { hp: 24, mv: 7 }, { price: 1300, ico: ['shoe', { t: '#9a7850', T: '#6a4c30' }] });
gear('f6', 'f', '늑대 가죽신', 1, 18, { hp: 34, mv: 9 }, { set: 'hunt', ico: ['shoe', { t: '#8f959c', T: '#5a606a' }] });
gear('a8', 'a', '창귀의 댕기', 2, 18, { mp: 24, crit: 5 }, { ico: ['tooth', { w: '#d8503f', W: '#9a2e2c', r: '#1c1728', R: '#1c1728', y: '#f4efe3' }] });
gear('a9', 'a', '산군의 수염', 3, 22, { atk: 6, crit: 8, hp: 50 }, { ico: ['tooth', { w: '#ffffff', W: '#f08a3c', r: '#f08a3c', R: '#b8602a' }] });
gear('a10', 'a', '멧돼지 엄니 노리개', 1, 17, { atk: 3, def: 2 }, { ico: ['tooth', { r: '#7a522d', R: '#412a1e' }] });
SETS.hunt = { name: '사냥꾼 한 벌', 2: { atk: 3 }, 3: { crit: 6, hp: 40 }, txt: ['둘: 공격+3', '셋: 급소+6%, 체력+40'] };

Object.assign(MATS, {
  pelt: { name: '늑대 가죽', ico: 'pelt' }, thread: { name: '넋의 실', ico: 'thread' }, mane: { name: '흰 갈기', ico: 'mane' },
  tusk: { name: '멧돼지 엄니', ico: 'tusk' }, tigerm: { name: '산군의 방울', ico: 'tigerm' }
});
Object.assign(USES, {
  jerky: { name: '육포', heal: 100, pct: 35, price: 90, ico: () => SPR.mat.jerky },
  f1: { name: '붕어', heal: 15, pct: 5, sell: 8, fish: true, ico: () => SPR.fish.f1 },
  f2: { name: '잉어', heal: 25, pct: 8, sell: 18, fish: true, ico: () => SPR.fish.f2 },
  f3: { name: '메기', heal: 35, pct: 10, sell: 30, fish: true, ico: () => SPR.fish.f3 },
  f4: { name: '황금 잉어', heal: 100, pct: 100, sell: 300, fish: true, ico: () => SPR.fish.f4 },
  grill: { name: '생선구이', heal: 50, pct: 22, ico: () => SPR.fish.grill },
  juk: { name: '약초 어죽', heal: 80, pct: 30, buff: 180000, ico: () => SPR.fish.juk }
});
/* 주막 부엌에서 해 주는 음식. any 는 물고기 아무거나 */
const COOK = [
  { out: 'grill', n: 1, any: 1, need: {}, gold: 5, note: '물고기 한 마리' },
  { out: 'juk', n: 1, any: 2, need: { herb: 2 }, gold: 10, note: '물고기 둘, 약초 둘 · 먹으면 한동안 공격이 오른다' }
];
RECIPES.push(
  { at: 'hunter', base: 'h7', need: { tusk: 20 }, gold: 500 }, { at: 'hunter', base: 'c8', need: { pelt: 30 }, gold: 700 },
  { at: 'hunter', base: 'f6', need: { pelt: 18 }, gold: 450 }, { at: 'hunter', base: 'a10', need: { tusk: 25 }, gold: 600 },
  { at: 'hunter', base: 'W9', need: { pelt: 30, stone: 8 }, gold: 1200 }, { at: 'hunter', base: 'W10', need: { mane: 3, thread: 40 }, gold: 2600 },
  { at: 'hunter', base: 'c9', need: { mane: 2, thread: 30 }, gold: 2200 }, { at: 'hunter', base: 'W11', need: { tigerm: 5, mane: 5 }, gold: 6000 }
);
SHOPS.hunter = { gear: ['W8', 'h6', 'c7', 'f5'], use: ['herb', 'rice', 'jerky'] };

Object.assign(MOBS, {
  wolf: { name: '늑대', spr: 'wolf', lv: 16, hp: 380, atk: [16, 22], def: 5, exp: 160, gold: [16, 26], speed: 210, atkCd: 1000, sight: 4, h: 13, ai: 'swarm', col: ['#a3a8ad', '#6c7280', '#f4efe3'],
    loot: { mats: [['pelt', 0.4], ['stone', 0.1]], gear: [['f6', 0.006], ['W9', 0.005]], use: [['jerky', 0.06]] },
    lore: ['범바위골의 늑대. 빠르고, 하나를 건드리면 무리가 다 온다.', '가죽을 남긴다. 좁은 길목에 서서 한 마리씩 상대하면 수월하다.', '산군이 탈을 쓴 뒤로 겁 없이 사냥막까지 내려온다.'] },
  boar: { name: '멧돼지', spr: 'boar', lv: 17, hp: 520, atk: [24, 31], def: 6, exp: 200, gold: [18, 30], speed: 300, atkCd: 1300, sight: 4, h: 13, ai: 'charge', col: ['#ad7842', '#7a522d', '#f4efe3'],
    loot: { mats: [['tusk', 0.4], ['stone', 0.1]], gear: [['h7', 0.006], ['a10', 0.006]], use: [['jerky', 0.1]] },
    lore: ['성질 급한 멧돼지. 곧게 들이받는다.', '바닥이 붉어지면 옆으로 한 칸 비키면 된다. 들이받은 뒤에는 잠깐 멍해진다.', '엄니로 좋은 투구를 만든다.'] },
  chang: { name: '창귀', spr: 'chang', lv: 18, hp: 380, atk: [24, 32], def: 4, exp: 210, gold: [20, 32], speed: 330, atkCd: 1500, sight: 6, h: 24, float: true, ai: 'spit', human: true, glow: '200,230,210', col: ['#f4efe3', '#a9c4b4', '#d8503f'],
    loot: { mats: [['thread', 0.4], ['stone', 0.12]], gear: [['a8', 0.0025], ['c8', 0.005]], mask: ['chang', 0.0025] },
    lore: ['범에게 잡아먹힌 넋. 범의 길잡이 노릇을 한다.', '멀리서 곡소리를 쏜다. 곧게 서 있지 말 것.', '산군이 풀려나면 이들도 저승길을 찾을 것이다.'] },
  jangsan: { name: '장산범', spr: 'jangsan', lv: 20, hp: 3600, atk: [40, 52], def: 8, exp: 1500, gold: [120, 180], speed: 230, atkCd: 1000, sight: 7, h: 26, big: true, elite: true, col: ['#f4efe3', '#cdc5b6', '#d8503f'],
    loot: { mats: [['mane', 1], ['thread', 1], ['stone', 1]], gear: [['W10', 0.06], ['c9', 0.05], ['a8', 0.06], ['W9', 0.3]] },
    lore: ['희고 긴 털의 짐승. 사람 목소리를 흉내 내어 꾀어낸다.', '흰 갈기를 반드시 남긴다.', '인시, 범의 시간에 가장 사납다.'] },
  tiger: { name: '탈 쓴 산군', spr: 'tiger', lv: 22, hp: 17000, soft: 0.7, atk: [58, 74], def: 9, exp: 6500, gold: [900, 1200], speed: 240, atkCd: 1100, sight: 99, h: 28, big: true, boss: 'tiger', col: ['#f08a3c', '#1c1728', '#f4efe3'],
    loot: { mats: [['tigerm', 1], ['mane', 1], ['stone', 1]], gear: [['W11', 0.08], ['a9', 0.08], ['W10', 0.15], ['c9', 0.12], ['W9', 0.5]] },
    lore: ['범 고을의 지킴이, 산군. 산의 임금.', '멀리서 덮치고, 울부짖어 땅을 울린다.', '탈이 벗겨지면 담배 피우던 시절 이야기를 들려준다.'] }
});
Object.keys(MOBS).forEach((k) => { MOBS[k].id = k; });
Object.assign(MASKS, {
  tiger: { name: '산군 탈', g: 3, desc: '공격이 오르고, 나보다 한참 약한 요괴는 덤비지 못한다.', st: { atk: 6, crit: 3 }, fear: true },
  chang: { name: '창귀 탈', g: 2, desc: '기력이 크게 늘고 빨리 찬다.', st: { mp: 40 }, mpRegen: 1 }
});

/* 도깨비 굴에서 모은 도깨비 엽전으로 바꾸는 것들 */
gear('club3', 'w', '금 나와라 방망이', 3, 10, { atk: 16, crit: 8 }, { wt: 'club', ico: ['club2', { t: '#f2c443', T: '#7a522d', y: '#fff1a8' }], blade: ['#7a522d', '#f2c443', '#fff1a8'], trail: 'gold' });
gear('h8', 'h', '도깨비감투', 3, 12, { hp: 40, crit: 4, mv: 6 }, { ico: ['hat', { t: '#7fe7d8', T: '#34877f', r: '#f2c443' }] });
gear('a11', 'a', '잉어 비늘 노리개', 3, 6, { hp: 30, mp: 20, mv: 4 }, { ico: ['ember', { A: '#f2a23f', a: '#ffd23f', w: '#fff1a8' }] });
gear('a12', 'a', '도깨비 부적 주머니', 2, 8, { mp: 20, atk: 3 }, { ico: ['tooth', { w: '#9f7fd0', W: '#6a4c9c', r: '#f2c443', R: '#c48f27' }] });
gear('a13', 'a', '뚝딱 가락지', 3, 14, { atk: 5, crit: 6 }, { ico: ['ring', { y: '#7fe7d8', Y: '#34877f' }] });
MATS.token = { name: '도깨비 엽전', ico: 'token' };
RECIPES.push(
  { at: 'gobl', base: 'a12', need: { token: 15 }, gold: 0 }, { at: 'gobl', base: 'club3', need: { token: 30, shard: 80 }, gold: 0 },
  { at: 'gobl', base: 'h8', need: { token: 40 }, gold: 0 }, { at: 'gobl', base: 'a13', need: { token: 60 }, gold: 0 }
);
SHOPS.gobl = { gear: [], use: ['herb', 'rice'] };
USES.f4.keep = true;
