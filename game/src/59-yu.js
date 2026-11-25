/* 해무리뎐 · 한 벌 다섯 점, 전설 장비, 지킴이 탈의 기술 */

/* ----- 한 벌 다섯 점: 머리, 옷, 신에 그 고을의 좋은 무기와 노리개를 더한다 ----- */
(function () {
  const five = (set, wtier, acc, bonus, txt) => {
    Object.keys(WTYPES).forEach((wt) => { if (ITEMS[wt + wtier]) ITEMS[wt + wtier].set = set; });
    ITEMS[acc].set = set; SETS[set][5] = bonus; SETS[set].txt.push(txt);
  };
  five('rat', 2, 'a1', { atk: 3, spd: 4 }, '다섯: 공격+3, 빠르기+4%');
  five('straw', 5, 'a5', { atk: 5, spd: 5 }, '다섯: 공격+5, 빠르기+5%');
  five('hunt', 9, 'a10', { atk: 7, spd: 5 }, '다섯: 공격+7, 빠르기+5%');
  REGIONS.forEach((R) => { const a = Math.round(R.lv / 4); five(R.id, 4 * R.n - 3, 'a' + R.n + 'a', { atk: a, spd: 6 }, '다섯: 공격+' + a + ', 빠르기+6%'); });
})();

/* ----- 전설 장비: 지킴이들이 남긴 것을 여러 날에 걸쳐 모아 솔메 대장간에서 짓는다 ----- */
(function () {
  const gold = ['#fff1a8', '#f2c443', '#d8503f'];
  const W = { sword: '해무리 칼', bow: '해무리 활', bell: '해무리 방울', stick: '해무리 채' };
  Object.keys(W).forEach((wt) => { const sw = WTYPES[wt].swap(['#ffffff', '#f2c443', '#d8503f']); gear(wt + '99', 'w', W[wt], 4, 62, { atk: 170, crit: 10, spd: 5 }, { wt: wt, cls: WTYPES[wt].cls, ico: [wt, sw], hand: sw, blade: [WOODS.T, '#fff1a8', '#ffffff'], trail: 'gold' }); });
  gear('lgh', 'h', '열두 띠 관', 4, 30, { hp: 170, def: 9, crit: 4 }, { ico: ['band', { y: gold[1], Y: gold[2] }] });
  gear('lgc', 'c', '해무리 도포', 4, 45, { hp: 380, def: 15, mp: 40 }, { ico: ['jeogori', { w: '#fff8dc', W: gold[1], b: gold[2], r: gold[2] }], swap: { w: '#fff8dc', W: '#f2c443', b: '#d8503f', B: '#9a2e2c' } });
  gear('lgf', 'f', '구름 밟는 신', 4, 55, { hp: 160, mv: 14, spd: 6 }, { ico: ['shoe', { t: '#ffffff', T: '#8fb8ff' }] });
  gear('lga', 'a', '열두 고을 노리개', 4, 58, { atk: 20, crit: 8, hp: 150 }, { ico: ['tooth', { w: gold[0], W: gold[1], r: gold[2], R: gold[2] }] });
  gear('lgb', 'a', '금 간 방울', 4, 20, { mp: 60, crit: 6, atk: 8, light: 1 }, { ico: ['ember', { A: '#c48f27', a: '#f2c443', w: '#ffffff' }] });
  const bm = (ids, n) => { const o = {}; ids.forEach((k) => { o[k] = n; }); return o; };
  RECIPES.push(
    { at: 'smith', base: 'lgh', need: bm(['bellm', 'oxbell', 'tigerm', 'dalb'], 3), gold: 6000 },
    { at: 'smith', base: 'lgc', need: bm(['mirb', 'gurb', 'barb', 'gumb'], 3), gold: 15000 },
    { at: 'smith', base: 'lgf', need: bm(['jaeb', 'saeb'], 4), gold: 20000 },
    { at: 'smith', base: 'lga', need: Object.assign(bm(['kkab', 'bokb'], 4), { token: 30 }), gold: 25000 },
    { at: 'smith', base: 'W99', need: bm(['jaeb', 'saeb', 'kkab', 'bokb'], 3), gold: 40000, cond: () => taleCount() >= TALES.length, condTxt: '설화 조각을 모두 모아야 한다' }
  );
  QUESTS.lg1 = { name: '금 간 방울', giver: 'granny', after: 'm5', offer: ['네가 쥐고 온 그 방울, 금이 가 있지. 옛이야기가 모이면 그 금으로 소리가 샌다고 했다.', '열두 고을에 옛이야기가 하나씩 숨어 있다. 다 듣고 오너라. 그러면 방울을 고쳐 주마. 아니, 금 간 채로 울게 해 주마.'],
    steps: [{ flag: 'tales_all', t: '설화 조각 열둘 모으기', where: '고을마다 사연 있는 이를 찾아서' }], back: 'granny',
    done: ['다 들었구나. 이야기는 금 간 데로 스미는 법이지.', '자, 네 방울이다. 금은 그대로 두었다. 그래야 네 것이지.'], reward: { exp: 20000, gear: 'lgb' } };
  QUEST_ORDER.push('lg1');
})();
function taleFlag() { if (!flags.tales_all && taleCount() >= TALES.length) setFlag('tales_all'); }

/* ----- 지킴이 탈의 기술: 탈을 쓰면 돌팔매 자리가 그 탈의 기술로 바뀐다 ----- */
function blinkAhead(n) {
  const d = DIRS[p.dir]; let x = p.x, y = p.y, hit = null;
  for (let i = 0; i < n; i++) { const nx = x + d[0], ny = y + d[1]; hit = mobAt(nx, ny); if (hit || blocked(nx, ny, p) || portalAt.has(K(nx, ny))) break; x = nx; y = ny; }
  fx.push({ type: 'dash', x0: p.x, y0: p.y, x1: x, y1: y, t: 0, d: 240 }); place(p, x, y); onArrive(); Snd.sfx('spin');
  return hit;
}
const MASK_SKILL = {
  seo: { name: '쥐구멍', mp: 4, cd: 5000, desc: '앞으로 세 칸을 눈 깜짝할 새 빠져나간다.', use() { blinkAhead(3); } },
  ox: { name: '들이받기', mp: 8, cd: 7000, desc: '앞으로 세 칸을 내달려 처음 부딪친 요괴를 크게 받는다.', use() { const m = blinkAhead(3); if (m) { const h = rollHit(2.4); m.stun = Math.max(m.stun, m.def.boss ? 300 : 1200); hitMob(m, h[0], DIRS[p.dir], h[1]); shake = 200; shakeAmp = 3; } } },
  tiger: { name: '포효', mp: 10, cd: 12000, desc: '둘레 두 칸의 요괴를 치고 한동안 얼어붙게 한다.', use() { fx.push({ type: 'ring', e: p, t: 0, d: 500, col: '#f08a3c' }); shake = 220; shakeAmp = 3; Snd.sfx('gong'); hitTiles(around(2), 0.8, { stun: 1600 }); } },
  moonrabbit: { name: '떡 한 입', mp: 12, cd: 15000, desc: '체력을 다섯에 하나 채운다.', use() { p.hp = Math.min(p.mhp, p.hp + Math.round(p.mhp * 0.2)); fx.push({ type: 'heal', e: p, t: 0, d: 700 }); Snd.sfx('heal'); } },
  dragon: { name: '벼락', mp: 12, cd: 8000, desc: '앞으로 여섯 칸에 벼락을 내리꽂는다.', use() { const d = DIRS[p.dir], t = []; for (let i = 1; i <= 6; i++) t.push([p.x + d[0] * i, p.y + d[1] * i]); p.atkT = 200; p.atkDir = p.dir; telegraph(t, 180, 0, { mine: true, mult: 2.4 }); Snd.sfx('bolt'); } },
  serpent: { name: '독 안개', mp: 10, cd: 9000, desc: '둘레 두 칸에 독을 뿜는다. 맞은 요괴는 느려진다.', use() { fx.push({ type: 'ring', e: p, t: 0, d: 600, col: '#9fe08f' }); Snd.sfx('spin'); hitTiles(around(2), 0.9, { slow: 3500 }); } },
  horse: { name: '질주', mp: 8, cd: 15000, desc: '다섯 숨 동안 손과 발이 빨라진다.', use() { p.buffs.cheer = Math.max(p.buffs.cheer || 0, 5000); recalc(); fx.push({ type: 'levelup', e: p, t: 0, d: 700 }); Snd.sfx('level'); } },
  sheep: { name: '구름 솜', mp: 10, cd: 18000, desc: '여섯 숨 동안 방어가 오르고 받는 피해가 준다.', use() { p.buffs.guard = Math.max(p.buffs.guard || 0, 6000); recalc(); fx.push({ type: 'ring', e: p, t: 0, d: 700, col: '#ffffff' }); Snd.sfx('gong'); } },
  monkeyking: { name: '분신', mp: 12, cd: 25000, desc: '털을 뽑아 분신을 만든다. 열두 숨 동안 곁에서 요괴를 친다.', use() { allies.push({ life: 12000, cd: 400, x: p.fx * TS, y: p.fy * TS - 14 }); Snd.sfx('gong'); } },
  rooster: { name: '홰치기', mp: 10, cd: 10000, desc: '앞쪽 여섯 칸을 치고 눈을 멀게 해 얼어붙게 한다.', use() { const d = DIRS[p.dir], t = []; for (let i = -1; i <= 1; i++) for (let j = 1; j <= 2; j++) t.push([p.x + d[0] * j + (d[0] ? 0 : i), p.y + d[1] * j + (d[1] ? 0 : i)]); p.atkT = 200; p.atkDir = p.dir; Snd.sfx('hawk'); hitTiles(t, 1.2, { stun: 1800 }); } },
  dog: { name: '컹컹', mp: 8, cd: 12000, desc: '둘레 세 칸의 요괴가 놀라 잠깐 얼어붙는다.', use() { fx.push({ type: 'ring', e: p, t: 0, d: 500, col: '#e9dcc0' }); Snd.sfx('gong'); hitTiles(around(3), 0.5, { stun: 1200 }); } },
  pig: { name: '복주머니', mp: 5, cd: 60000, desc: '주머니에서 엽전이 나온다.', use() { const g = p.lv * 8; p.gold += g; floatText(p.fx * TS + 8, p.fy * TS - 24, '+' + g + '닢', '#ffd23f', 24); Snd.sfx('coin'); } },
  halo: { name: '해무리', mp: 20, cd: 20000, desc: '둘레 세 칸을 볕으로 크게 치고, 체력을 열에 하나 채운다.', use() { fx.push({ type: 'spin', e: p, t: 0, d: 560, trail: 'gold', big: true }); shake = 260; shakeAmp = 4; Snd.sfx('gong'); hitTiles(around(3), 3); p.hp = Math.min(p.mhp, p.hp + Math.round(p.mhp * 0.1)); } }
};
MASK_SKILL.halo2 = Object.assign({}, MASK_SKILL.halo, { name: '금 간 해무리', desc: '둘레 세 칸을 볕으로 크게 치고, 체력을 열에 하나 채운다.' });
const skillOf = (id) => (id === 'stone' && p.mask && MASK_SKILL[p.mask] ? MASK_SKILL[p.mask] : SKILLS[id]);
