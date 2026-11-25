/* 해무리뎐 · 자료: 등급, 장비, 재료, 요괴, 탈, 길 */

const GRADES = [
  { n: '보통', c: '#f1e9d2', rgb: '241,233,210' },
  { n: '좋은', c: '#9fe08f', rgb: '159,224,143' },
  { n: '빼어난', c: '#8fb8ff', rgb: '143,184,255' },
  { n: '신령한', c: '#ffd23f', rgb: '255,210,63' },
  { n: '전설', c: '#ff7a6b', rgb: '255,122,107' }
];
const STAT_KEYS = ['atk', 'hp', 'mp', 'crit', 'def', 'spd', 'mv', 'light'];
const STAT_TXT = {
  atk: (v) => '공격+' + v, hp: (v) => '체력+' + v, mp: (v) => '기력+' + v, crit: (v) => '급소+' + v + '%',
  def: (v) => '방어+' + v, spd: (v) => '빠르기+' + v + '%', mv: (v) => '발걸음+' + v + '%', light: () => '밤눈'
};
const SLOTS = ['w', 'h', 'c', 'f', 'a1', 'a2'];
const SLOT_NAMES = { w: '무기', h: '머리', c: '옷', f: '신', a: '노리개', a1: '노리개', a2: '노리개' };

/* ----- 길(직업) ----- */
const CLASSES = {
  kal: { name: '칼잡이', road: '칼의 길', wt: 'sword', hp: 1.2, mp: 0.9, atk: 1, defLv: 0.35, crit: 0,
    desc: '앞에 서서 버티고 베는 길. 체력과 방어가 높고, 받아치기로 큰 틈을 만든다.' },
  hwal: { name: '사냥꾼', road: '활의 길', wt: 'bow', hp: 0.95, mp: 1, atk: 0.95, defLv: 0.15, crit: 5,
    desc: '거리를 벌려 쏘는 길. 급소를 잘 맞히고 덫으로 길목을 막는다.' },
  gut: { name: '무당', road: '굿의 길', wt: 'bell', hp: 0.85, mp: 1.6, atk: 0.85, defLv: 0.1, crit: 0,
    desc: '방울과 부적으로 신령을 부르는 길. 몸은 약하지만 기술이 세고 스스로를 고친다.' },
  garak: { name: '풍물꾼', road: '가락의 길', wt: 'stick', hp: 1, mp: 1.2, atk: 0.9, defLv: 0.2, crit: 0,
    desc: '채를 휘둘러 둘레를 쓸어 버리는 길. 칠수록 가락이 쌓여 기술이 세진다.' }
};
/* 기본 공격 방식: 무기 종류가 정한다 */
const WSTYLE = {
  club: { kind: 'melee', cd: 400 }, sword: { kind: 'melee', cd: 380 },
  stick: { kind: 'sweep', cd: 440 }, bow: { kind: 'shot', cd: 540, range: 5, mult: 1, shot: 'arrow' },
  bell: { kind: 'shot', cd: 580, range: 4, mult: 0.9, shot: 'bolt' }
};

/* ----- 궤적 빛깔 ----- */
TRAILS.cool = ['#ffffff', '#dff1fc', '#bfe0fa', '#8fb8ff', '#6f93d2', '#22386b', '#3f63ad'];
TRAILS.gold = ['#ffffff', '#fff8dc', '#ffe9a0', '#ffd23f', '#f2a23f', '#7a3a12', '#b5562a'];
['cool', 'gold'].forEach((name) => {
  SPR.slash[name] = {};
  ['up', 'down', 'left', 'right'].forEach((d) => { SPR.slash[name][d] = [0, 1, 2, 3].map((ph) => slashSprite(d, ph, TRAILS[name])); });
});
const TRAIL_BY_GRADE = ['warm', 'warm', 'cool', 'gold', 'gold'];

/* ----- 장비 ----- */
const ITEMS = {};
function gear(id, slot, name, g, lv, st, o) { ITEMS[id] = Object.assign({ id: id, slot: slot, name: name, g: g, lv: lv, st: st }, o || {}); }
const WOODS = { t: '#ad7842', T: '#7a522d', y: '#c9965a' };
gear('club0', 'w', '나무 방망이', 0, 1, {}, { wt: 'club', ico: ['club', WOODS], blade: ['#7a522d', '#ad7842', '#c9965a'] });
gear('club1', 'w', '박달 방망이', 0, 2, { atk: 2 }, { wt: 'club', price: 60, ico: ['club', { t: '#d9b27a', T: '#7a522d', y: '#8f6a3e' }], blade: ['#7a522d', '#d9b27a', '#f1dcae'] });
gear('club2', 'w', '도깨비 방망이', 2, 4, { atk: 6, crit: 6 }, { wt: 'club', ico: ['club2', { t: '#57b8a8', T: '#7a522d', y: '#f2c443' }], blade: ['#7a522d', '#57b8a8', '#f2c443'], trail: 'dok' });

/* 길마다 무기가 일곱 단계. 모양은 같고 빛깔과 이름이 다르다 */
const WTIERS = [
  { g: 0, lv: 5, atk: 6, price: 180 }, { g: 1, lv: 8, atk: 10 }, { g: 2, lv: 9, atk: 13, crit: 4 },
  { g: 0, lv: 10, atk: 12, price: 620 }, { g: 1, lv: 12, atk: 16 }, { g: 2, lv: 13, atk: 20, crit: 5 }, { g: 3, lv: 15, atk: 25, crit: 6 }
];
const WTINT = [
  ['#a3a8ad', '#6c7280', '#c9965a'], ['#e4e8ec', '#9aa0a8', '#f2c443'], ['#bfe0fa', '#6f93d2', '#f2c443'],
  ['#cdd2d6', '#7f8791', '#d8503f'], ['#eaf6e4', '#8fbf8a', '#f2c443'], ['#ffd0c8', '#d8503f', '#2e2539'], ['#fff1a8', '#f2c443', '#d8503f']
];
const WTYPES = {
  sword: { cls: 'kal', names: ['무쇠 칼', '서슬 칼', '곳간지기 칼', '벼린 칼', '논두렁 칼', '두목의 칼', '누렁 뿔칼'], swap: (c) => ({ w: c[0], e: c[1], y: c[2] }) },
  bow: { cls: 'hwal', names: ['박달 활', '쥐심줄 활', '곳간지기 활', '뽕나무 활', '참새 쫓는 활', '두목의 활', '누렁 뿔활'], swap: (c) => ({ t: c[1], y: c[2], e: c[0], w: '#f4efe3' }) },
  bell: { cls: 'gut', names: ['놋 방울', '쥐 방울', '곳간지기 방울', '서낭 방울', '풍년 방울', '두목의 방울', '누렁 워낭'], swap: (c) => ({ y: c[0], Y: c[1], r: c[2] }) },
  stick: { cls: 'garak', names: ['박달 채', '쥐꼬리 채', '곳간지기 채', '대추나무 채', '풍년 채', '두목의 채', '누렁 뿔채'], swap: (c) => ({ t: c[0], r: c[2], b: c[1] }) }
};
Object.keys(WTYPES).forEach((wt) => {
  const T = WTYPES[wt];
  WTIERS.forEach((tr, i) => {
    const st = { atk: tr.atk }; if (tr.crit) st.crit = tr.crit;
    const sw = T.swap(WTINT[i]);
    gear(wt + (i + 1), 'w', T.names[i], tr.g, tr.lv, st, { wt: wt, cls: T.cls, price: tr.price, ico: [wt, sw], hand: sw, blade: [WOODS.T, WTINT[i][0], '#ffffff'] });
  });
});

gear('h1', 'h', '무명 머리띠', 0, 1, { hp: 6 }, { price: 40, ico: ['band', { y: '#f4efe3', Y: '#cdc5b6' }] });
gear('h2', 'h', '쥐가죽 모자', 1, 4, { hp: 14, def: 1 }, { set: 'rat', ico: ['hat', { t: '#a3a8ad', T: '#6c7280', r: '#ee96a4' }] });
gear('h3', 'h', '패랭이', 0, 9, { hp: 24, def: 1 }, { price: 420, ico: ['hat', { t: '#d9bd66', T: '#a58236', r: '#412a1e' }] });
gear('h4', 'h', '허수아비 밀짚모자', 1, 10, { hp: 30, def: 2 }, { set: 'straw', ico: ['hat', { t: '#f0dc93', T: '#c7a658', r: '#d8503f' }] });
gear('h5', 'h', '두목의 뿔투구', 2, 13, { hp: 44, def: 3, atk: 2 }, { ico: ['band', { y: '#d8503f', Y: '#9a2e2c' }] });

gear('c0', 'c', '삼베옷', 0, 1, {}, { ico: ['jeogori', null] });
gear('c1', 'c', '누비옷', 0, 2, { hp: 10 }, { price: 80, ico: ['jeogori', { w: '#6f93d2', W: '#3f63ad', b: '#f4efe3', r: '#f4efe3' }, true], swap: { w: '#6f93d2', W: '#3f63ad', b: '#f4efe3', B: '#cdc5b6' } });
gear('c2', 'c', '쥐가죽 조끼', 1, 4, { hp: 20, def: 1 }, { set: 'rat', ico: ['vest', null], swap: { w: '#b9b2a6', W: '#8d867b' } });
gear('c3', 'c', '곳간지기 도포', 2, 8, { hp: 34, def: 2, mp: 8 }, { ico: ['jeogori', { w: '#f4efe3', W: '#cdc5b6', b: '#2e2539', r: '#2e2539' }], swap: { w: '#fbf8f0', W: '#d8d2c4', b: '#2e2539', B: '#1c1728' } });
gear('c4', 'c', '무명 두루마기', 0, 9, { hp: 36, def: 2 }, { price: 560, ico: ['jeogori', { w: '#e3d5a8', W: '#b8a878', b: '#7a522d', r: '#7a522d' }], swap: { w: '#e3d5a8', W: '#b8a878', b: '#7a522d', B: '#5a3a22' } });
gear('c5', 'c', '도롱이', 1, 11, { hp: 48, def: 3 }, { set: 'straw', ico: ['vest', { e: '#d9bd66', E: '#a58236', w: '#f0dc93', W: '#c7a658' }], swap: { w: '#d9bd66', W: '#a58236' } });
gear('c6', 'c', '누렁 가죽옷', 3, 15, { hp: 80, def: 5, atk: 2 }, { ico: ['vest', { e: '#f2c443', E: '#c48f27', w: '#fff1a8', W: '#f2c443' }], swap: { w: '#f2c443', W: '#c48f27', b: '#7a522d', B: '#5a3a22' } });

gear('f1', 'f', '짚신', 0, 1, { mv: 4 }, { price: 30, ico: ['shoe', { t: '#d9bd66', T: '#a58236' }] });
gear('f2', 'f', '쥐가죽 버선', 1, 4, { hp: 8, mv: 6 }, { set: 'rat', ico: ['shoe', { t: '#a3a8ad', T: '#6c7280' }] });
gear('f3', 'f', '미투리', 0, 9, { hp: 12, mv: 6 }, { price: 380, ico: ['shoe', { t: '#e3d5a8', T: '#8f6a3e' }] });
gear('f4', 'f', '볏짚 장화', 1, 11, { hp: 18, mv: 8 }, { set: 'straw', ico: ['shoe', { t: '#f0dc93', T: '#c7a658' }] });

gear('a1', 'a', '쥐 이빨 노리개', 1, 1, { atk: 1, crit: 3 }, { ico: ['tooth', null] });
gear('a2', 'a', '푸른 불씨', 2, 3, { mp: 10, light: 1 }, { ico: ['ember', null] });
gear('a3', 'a', '얼룩 꼬리 노리개', 2, 5, { crit: 6, spd: 4 }, { ico: ['tooth', { w: '#ee96a4', W: '#c96a80', r: '#3f63ad', R: '#2a437f' }] });
gear('a4', 'a', '손톱 가락지', 2, 7, { atk: 4, crit: 4 }, { ico: ['ring', { y: '#e4e8ec', Y: '#9aa0a8' }] });
gear('a5', 'a', '볏단 노리개', 1, 9, { hp: 20, mp: 6 }, { ico: ['tooth', { w: '#f0dc93', W: '#c7a658', r: '#62a655', R: '#3e7c45' }] });
gear('a6', 'a', '누렁 워낭', 3, 15, { hp: 40, atk: 3, mv: 5 }, { ico: ['ember', { A: '#c48f27', a: '#f2c443', w: '#fff1a8' }] });
gear('a7', 'a', '우물 각시의 비녀', 2, 5, { mp: 16, hp: 12 }, { ico: ['ring', { y: '#bfe0fa', Y: '#6f93d2' }] });

const SETS = {
  rat: { name: '쥐가죽 한 벌', 2: { hp: 15 }, 3: { crit: 5, mv: 4 }, txt: ['둘: 체력+15', '셋: 급소+5%, 발걸음+4%'] },
  straw: { name: '볏짚 한 벌', 2: { def: 2 }, 3: { hp: 40, mp: 10 }, txt: ['둘: 방어+2', '셋: 체력+40, 기력+10'] }
};

/* 붙는 말: 같은 이름의 장비라도 얻을 때마다 달라진다 */
const AFFIX = [
  { n: '매운', roll: (lv) => ({ atk: 1 + Math.floor(lv / 4) + ri(0, 1) }) },
  { n: '질긴', roll: (lv) => ({ hp: 6 + lv + ri(0, 4) }) },
  { n: '밝은', roll: () => ({ crit: ri(3, 5) }) },
  { n: '날랜', roll: () => ({ spd: ri(5, 7) }) },
  { n: '든든한', roll: (lv) => ({ def: 1 + Math.floor(lv / 6) }) },
  { n: '맑은', roll: (lv) => ({ mp: 6 + Math.floor(lv / 2) }) },
  { n: '가벼운', roll: () => ({ mv: ri(3, 5) }) }
];

/* ----- 재료와 먹을 것 ----- */
const MATS = {
  hide: { name: '쥐가죽', ico: 'hide' }, shard: { name: '방망이 조각', ico: 'shard' }, tail: { name: '얼룩 꼬리', ico: 'tail' },
  nail: { name: '손톱 조각', ico: 'nail' }, stone: { name: '숫돌 조각', ico: 'stone' }, bellm: { name: '서생원의 방울', ico: 'bell' },
  grain: { name: '볏단', ico: 'grain' }, wing: { name: '메뚜기 날개', ico: 'wing' }, horn: { name: '뿔 조각', ico: 'horn' },
  oxbell: { name: '누렁이의 워낭 조각', ico: 'bell' }, pin: { name: '녹슨 비녀', ico: 'nail' }, top: { name: '솔이의 팽이', ico: 'horn' }
};
const USES = {
  herb: { name: '약초', heal: 30, pct: 12, price: 12, ico: () => SPR.ui.herb },
  rice: { name: '주먹밥', heal: 60, pct: 25, price: 34, ico: () => SPR.mat.rice }
};

/* ----- 만들기 ----- */
/* W2 같은 이름은 내 길의 무기 n단계를 뜻한다 */
const RECIPES = [
  { at: 'smith', base: 'h2', need: { hide: 15 }, gold: 25 }, { at: 'smith', base: 'c2', need: { hide: 20 }, gold: 30 },
  { at: 'smith', base: 'f2', need: { hide: 12 }, gold: 20 }, { at: 'smith', base: 'club2', need: { shard: 60 }, gold: 100 },
  { at: 'smith', base: 'a3', need: { tail: 3 }, gold: 80 }, { at: 'smith', base: 'W2', need: { hide: 25, stone: 3 }, gold: 120 },
  { at: 'smith', base: 'W3', need: { nail: 40, stone: 6 }, gold: 300 }, { at: 'smith', base: 'c3', need: { nail: 30, hide: 30 }, gold: 250 },
  { at: 'peddler', base: 'h4', need: { grain: 20 }, gold: 150 }, { at: 'peddler', base: 'c5', need: { grain: 30 }, gold: 220 },
  { at: 'peddler', base: 'f4', need: { grain: 15 }, gold: 120 }, { at: 'peddler', base: 'W5', need: { wing: 25, grain: 20 }, gold: 400 },
  { at: 'peddler', base: 'W6', need: { horn: 3, wing: 40 }, gold: 900 }, { at: 'peddler', base: 'W7', need: { oxbell: 5, horn: 5 }, gold: 2000 },
  { at: 'peddler', base: 'c6', need: { oxbell: 4, grain: 40 }, gold: 1800 }
];
const SHOPS = {
  smith: { gear: ['club1', 'h1', 'c1', 'f1', 'W1'], use: [] },
  jumo: { gear: [], use: ['herb'] },
  peddler: { gear: ['W4', 'h3', 'c4', 'f3'], use: ['herb', 'rice'] }
};
/* 벼리기: 단계마다 드는 엽전 배수, 성공 확률, 드는 숫돌 */
const PLUS = { rate: [100, 90, 80, 65, 50, 40, 30, 20, 12], stone: [1, 1, 2, 2, 3, 3, 4, 5, 6] };

/* ----- 요괴 ----- */
/* loot.gear 의 값은 한 마리당 떨어질 확률. 본편 속도에 맞춘 낮은 값이다 */
const MOBS = {
  rat: { name: '들쥐', spr: 'rat', lv: 1, hp: 14, atk: [2, 4], def: 0, exp: 7, gold: [1, 3], speed: 250, atkCd: 1100, sight: 0, h: 12, col: ['#a3a8ad', '#6c7280', '#ee96a4'],
    loot: { mats: [['hide', 0.4]], gear: [['a1', 0.008]], use: [['herb', 0.12]] },
    lore: ['곳간을 터는 들쥐. 먼저 덤비지는 않는다.', '쥐가죽을 떨어뜨린다. 드물게 이빨을 노리개로 쓸 만한 놈이 있다.', '해무리가 깨진 밤부터 겁이 없어졌다고 한다.'] },
  dok: { name: '새끼 도깨비', spr: 'dok', lv: 3, hp: 40, atk: [4, 6], def: 0, exp: 18, gold: [3, 7], speed: 310, atkCd: 1300, sight: 3, h: 22, col: ['#57b8a8', '#34877f', '#f2c443'],
    loot: { mats: [['shard', 0.45], ['stone', 0.06]], gear: [['club2', 0.0025]], mask: ['dok', 0.0025], use: [['herb', 0.2]] },
    lore: ['씨름을 좋아하는 새끼 도깨비. 눈이 마주치면 달려든다.', '방망이 조각을 흘린다. 온전한 방망이는 아주 드물다.', '진 놈은 이긴 놈을 따라다니는 버릇이 있다.'] },
  wisp: { name: '도깨비불', spr: 'wisp', lv: 4, hp: 30, atk: [5, 8], def: 0, exp: 20, gold: [3, 7], speed: 340, atkCd: 1500, sight: 5, h: 20, night: true, float: true, col: ['#d9f3ff', '#7cc0f2', '#ffffff'],
    loot: { mats: [['stone', 0.08]], gear: [['a2', 0.006]], mask: ['wisp', 0.004] },
    lore: ['밤에만 떠도는 푸른 불. 닭이 울면 스러진다.', '꺼지지 않는 불씨를 드물게 남긴다.', '등불 가까이에는 잘 오지 않는다.'] },
  bigrat: { name: '얼룩 대장쥐', spr: 'bigrat', lv: 5, hp: 190, atk: [7, 10], def: 1, exp: 100, gold: [20, 35], speed: 300, atkCd: 1200, sight: 4, h: 22, big: true, elite: true, col: ['#d6cfc0', '#7a6f66', '#ee96a4'],
    loot: { mats: [['tail', 1], ['hide', 1], ['stone', 0.5]], gear: [['a3', 0.06], ['a1', 0.15], ['h2', 0.06]] },
    lore: ['들쥐 떼를 이끄는 얼룩무늬 대장.', '얼룩 꼬리를 반드시 남긴다.', '한번 쓰러지면 한참 뒤에야 다시 나타난다.'] },
  caverat: { name: '굴쥐', spr: 'caverat', lv: 4, hp: 46, atk: [5, 7], def: 1, exp: 22, gold: [3, 6], speed: 240, atkCd: 1050, sight: 4, h: 12, ai: 'swarm', col: ['#9a7850', '#6a4c30', '#ee96a4'],
    loot: { mats: [['hide', 0.4], ['stone', 0.08]], gear: [['W2', 0.006], ['f2', 0.006]], use: [['herb', 0.15]] },
    lore: ['곳간 밑 땅굴에 사는 쥐. 하나를 건드리면 둘레가 다 달려든다.', '쥐가죽과 숫돌 조각을 떨어뜨린다.', '서생원의 탈이 난 뒤로 굴을 넓히고 있다.'] },
  firewisp: { name: '쥐불', spr: 'firewisp', lv: 5, hp: 38, atk: [6, 9], def: 0, exp: 26, gold: [4, 7], speed: 330, atkCd: 1500, sight: 5, h: 20, float: true, ai: 'boom', glow: '255,160,80', col: ['#ffd27a', '#f08a3c', '#ffffff'],
    loot: { mats: [['stone', 0.12]], gear: [['a2', 0.004]] },
    lore: ['굴속을 떠도는 붉은 불. 쥐불놀이에서 달아난 불이라고 한다.', '꺼질 때 둘레를 태운다. 쓰러뜨리면 바로 물러서야 한다.', '정월 대보름에는 들판까지 나온다.'] },
  nailrat: { name: '손톱 먹은 쥐', spr: 'nailrat', lv: 7, hp: 100, atk: [7, 10], def: 2, exp: 48, gold: [8, 14], speed: 240, atkCd: 1000, sight: 5, h: 24, human: true, col: ['#5d4f73', '#2e2539', '#8f1f2a'],
    loot: { mats: [['nail', 0.5], ['stone', 0.1]], gear: [['a4', 0.0025], ['W2', 0.008], ['c3', 0.002]], use: [['herb', 0.15]] },
    lore: ['사람 손톱을 주워 먹고 그 사람 모습이 된 쥐. 길손을 흉내 낸다.', '손톱 조각을 남긴다. 드물게 가락지를 끼고 있다.', '진짜와 가짜를 가리는 법은 고양이 앞에 세우는 것이라 한다.'] },
  cavelord: { name: '굴 지킴 큰쥐', spr: 'cavelord', lv: 8, hp: 420, atk: [10, 15], def: 3, exp: 210, gold: [40, 60], speed: 280, atkCd: 1150, sight: 6, h: 22, big: true, elite: true, col: ['#7a5a3a', '#4a321f', '#d8503f'],
    loot: { mats: [['tail', 1], ['nail', 1], ['stone', 1]], gear: [['W3', 0.06], ['c3', 0.05], ['a4', 0.05], ['W2', 0.3]] },
    lore: ['서생원의 방 앞을 지키는 큰쥐.', '곳간지기 장비를 지니고 있을 때가 있다.', '쥐의 시간인 자시에 가장 사납다.'] },
  seo: { name: '탈 쓴 서생원', spr: 'seo', lv: 9, hp: 2800, atk: [15, 22], def: 3, exp: 700, gold: [150, 200], speed: 260, atkCd: 1100, sight: 99, h: 30, big: true, boss: 'seo', col: ['#f4efe3', '#2e2539', '#d8503f'],
    loot: { mats: [['bellm', 1], ['stone', 1], ['nail', 1]], gear: [['W3', 0.15], ['c3', 0.12], ['a4', 0.1], ['W2', 0.5]] },
    lore: ['쥐 고을의 지킴이. 낯선 탈을 쓴 뒤로 넋을 잃었다.', '쌀알을 뿌리고 굴쥐를 부른다.', '탈이 벗겨지면 본디 점잖은 선비다.'] },
  scare: { name: '허수아비', spr: 'scare', lv: 9, hp: 170, atk: [14, 20], def: 3, exp: 70, gold: [8, 14], speed: 400, atkCd: 2300, sight: 2, h: 24, ai: 'still', col: ['#d9bd66', '#d8503f', '#f4efe3'],
    loot: { mats: [['grain', 0.45], ['stone', 0.08]], gear: [['h4', 0.007], ['c5', 0.006]], mask: ['scare', 0.0025], use: [['herb', 0.12]] },
    lore: ['논 한가운데 선 허수아비. 가까이 가면 팔을 휘두른다.', '휘두르기 전에 바닥이 붉어진다. 그때 물러서면 된다.', '참새를 쫓던 버릇이 사람에게로 옮았다.'] },
  hopper: { name: '메뚜기 떼', spr: 'hopper', lv: 10, hp: 85, atk: [7, 10], def: 1, exp: 54, gold: [6, 10], speed: 200, atkCd: 900, sight: 5, h: 12, ai: 'swarm', col: ['#62a655', '#3e7c45', '#93cc6c'],
    loot: { mats: [['wing', 0.45], ['grain', 0.15]], gear: [['a5', 0.007], ['f4', 0.006], ['W5', 0.005]] },
    lore: ['벼를 갉아 먹는 메뚜기 떼. 빠르고 떼로 덤빈다.', '날개와 볏단을 떨어뜨린다.', '가을걷이가 멈춘 것은 이놈들 탓이 크다.'] },
  muddok: { name: '논도깨비', spr: 'muddok', lv: 12, hp: 260, atk: [17, 24], def: 4, exp: 100, gold: [12, 20], speed: 300, atkCd: 1250, sight: 5, h: 22, ai: 'spit', col: ['#8a9a4a', '#5f6e30', '#c9a25a'],
    loot: { mats: [['grain', 0.3], ['wing', 0.1], ['stone', 0.12]], gear: [['W5', 0.007], ['c5', 0.006], ['h4', 0.006]], use: [['rice', 0.05]] },
    lore: ['논바닥에 사는 도깨비. 멀리서 진흙을 던진다.', '옆으로 한 칸만 비켜서면 진흙은 맞지 않는다.', '누렁이가 논을 갈던 시절에는 얌전했다.'] },
  reddok: { name: '외뿔 두목', spr: 'reddok', lv: 13, hp: 1300, atk: [26, 34], def: 5, exp: 560, gold: [70, 100], speed: 290, atkCd: 1200, sight: 6, h: 44, big: true, elite: true, col: ['#d8503f', '#9a2e2c', '#f2c443'],
    loot: { mats: [['horn', 1], ['stone', 1], ['grain', 1]], gear: [['W6', 0.06], ['h5', 0.05], ['a5', 0.15], ['W5', 0.3]] },
    lore: ['논도깨비를 거느린 붉은 두목.', '뿔 조각을 반드시 남긴다.', '씨름으로 이기면 물러난다는 말이 있지만 아무도 이긴 적이 없다.'] },
  ox: { name: '탈 쓴 누렁이', spr: 'ox', lv: 15, hp: 7500, soft: 0.8, atk: [34, 46], def: 6, exp: 2600, gold: [400, 500], speed: 300, atkCd: 1200, sight: 99, h: 28, big: true, boss: 'ox', col: ['#f2c443', '#c48f27', '#f4efe3'],
    loot: { mats: [['oxbell', 1], ['horn', 1], ['stone', 1]], gear: [['W7', 0.08], ['a6', 0.08], ['W6', 0.15], ['h5', 0.12], ['W5', 0.5]] },
    lore: ['소 고을의 지킴이. 누렁들의 논을 갈던 소.', '곧게 들이받고, 발을 굴러 땅을 울린다.', '탈이 벗겨지면 다시 느릿느릿 논을 간다.'] }
};
Object.keys(MOBS).forEach((k) => { MOBS[k].id = k; });

/* ----- 탈 ----- */
const MASKS = {
  seo: { name: '서생원 탈', g: 3, desc: '엽전을 셋에 하나 더 줍는다. 벽에 난 좁은 틈을 지나간다.', st: {}, gold: 0.3, crack: true },
  ox: { name: '누렁이 탈', g: 3, desc: '체력이 크게 늘고 방어가 오른다.', st: { hp: 60, def: 2 } },
  dok: { name: '새끼 도깨비 탈', g: 2, desc: '급소가 잘 터지고, 급소를 맞은 요괴가 잠깐 얼어붙는다.', st: { crit: 6 }, critStun: 600 },
  wisp: { name: '도깨비불 탈', g: 2, desc: '어둠 속을 멀리 보고 기력이 빨리 찬다.', st: { light: 2 }, mpRegen: 1 },
  scare: { name: '허수아비 탈', g: 2, desc: '두 숨 동안 가만히 서 있으면 요괴가 알아보지 못한다.', st: {}, stealth: true }
};

/* ----- 요괴록 단계: 몇 마리째에 무엇이 드러나는가 ----- */
const BEST_TIERS = [1, 30, 120];
