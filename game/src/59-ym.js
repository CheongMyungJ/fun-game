/* 해무리뎐 · 요괴 탈과 절기 요괴: 탈 그림은 귀, 눈, 입 모양을 엮어서 그린다 */

function maskGen(o) {
  const c = cv(16, 16), g = c.getContext('2d'), q = pen(g), B = o.b, D = o.d, I = o.in || D, E = o.e || '#1c1728', HN = o.horn || '#f2c443';
  if (o.ear === 'round') { q(2, 2, 4, 4, B); q(10, 2, 4, 4, B); q(3, 3, 2, 2, I); q(11, 3, 2, 2, I); }
  else if (o.ear === 'point') { q(3, 1, 2, 4, B); q(11, 1, 2, 4, B); q(2, 3, 1, 2, B); q(13, 3, 1, 2, B); q(3, 2, 1, 2, I); q(12, 2, 1, 2, I); }
  else if (o.ear === 'long') { q(4, 0, 2, 5, B); q(10, 0, 2, 5, B); q(4, 1, 1, 3, I); q(11, 1, 1, 3, I); }
  else if (o.ear === 'horn') { q(3, 1, 2, 3, HN); q(11, 1, 2, 3, HN); q(4, 0, 1, 1, HN); q(11, 0, 1, 1, HN); }
  else if (o.ear === 'one') q(7, 0, 2, 4, HN);
  else if (o.ear === 'tuft') { q(3, 2, 2, 2, D); q(11, 2, 2, 2, D); q(2, 1, 1, 2, D); q(13, 1, 1, 2, D); }
  q(3, 4, 10, 8, B); q(2, 5, 12, 6, B); q(4, 12, 8, 1, B); q(5, 13, 6, 1, D);
  q(2, 9, 1, 2, D); q(13, 9, 1, 2, D); q(3, 11, 1, 1, D); q(12, 11, 1, 1, D); q(4, 4, 3, 1, o.hi || B);
  if (o.eye === 'big') { q(4, 6, 3, 3, '#f4efe3'); q(9, 6, 3, 3, '#f4efe3'); q(5, 7, 1, 1, E); q(10, 7, 1, 1, E); }
  else if (o.eye === 'slit') { q(4, 7, 3, 1, E); q(9, 7, 3, 1, E); }
  else if (o.eye === 'glow') { q(4, 6, 3, 2, E); q(9, 6, 3, 2, E); }
  else { q(4, 6, 2, 2, '#f4efe3'); q(10, 6, 2, 2, '#f4efe3'); q(5, 7, 1, 1, E); q(10, 7, 1, 1, E); }
  if (o.mouth === 'fang') { q(5, 10, 6, 1, '#1c1728'); q(5, 11, 1, 1, '#f4efe3'); q(10, 11, 1, 1, '#f4efe3'); }
  else if (o.mouth === 'beak') { q(7, 8, 2, 3, '#f2c443'); q(7, 11, 2, 1, '#c48f27'); }
  else if (o.mouth === 'snout') { q(6, 9, 4, 3, I); q(7, 10, 1, 1, '#1c1728'); q(9, 10, 1, 1, '#1c1728'); }
  else if (o.mouth === 'wide') { q(4, 10, 8, 1, '#1c1728'); q(5, 11, 6, 1, I); }
  else q(6, 10, 4, 1, '#1c1728');
  if (o.mark) q(7, 4, 2, 2, o.mark);
  const f = cv(10, 6), fg = f.getContext('2d'), fq = pen(fg), half = cv(5, 6);
  fq(0, 0, 10, 5, B); fq(1, 5, 8, 1, D);
  if (o.eye === 'slit') { fq(1, 2, 2, 1, E); fq(7, 2, 2, 1, E); } else if (o.eye === 'glow') { fq(1, 1, 2, 2, E); fq(7, 1, 2, 2, E); } else { fq(1, 1, 2, 2, '#f4efe3'); fq(7, 1, 2, 2, '#f4efe3'); fq(2, 2, 1, 1, E); fq(7, 2, 1, 1, E); }
  if (o.mouth === 'beak') fq(4, 2, 2, 3, '#f2c443'); else if (o.mouth === 'snout') fq(3, 3, 4, 2, I); else fq(3, 4, 4, 1, '#1c1728');
  if (o.mark) fq(4, 0, 2, 1, o.mark);
  half.getContext('2d').drawImage(f, -5, 0);
  return { ico: outline(c, '#1c1728'), face: { down: f, right: half, left: flipX(half) } };
}
/* [요괴, 탈 이름, 등급, 풀이, 능력치, 특성, 그림, 떨어질 확률] */
const MOB_MASKS = [
  ['bigrat', '얼룩 대장쥐 탈', 2, '급소가 잘 보이고 발이 가볍다.', { crit: 4, mv: 4 }, {}, { b: '#d6cfc0', d: '#7a6f66', in: '#ee96a4', ear: 'round', mouth: 'snout' }, 0.04],
  ['cavelord', '굴 지킴 탈', 2, '몸이 단단해진다.', { hp: 40, def: 2 }, {}, { b: '#7a5a3a', d: '#4a321f', in: '#d8503f', ear: 'round', mouth: 'fang' }, 0.04],
  ['reddok', '외뿔 두목 탈', 2, '공격이 오르고, 급소를 맞은 요괴가 잠깐 얼어붙는다.', { atk: 7 }, { critStun: 500 }, { b: '#d8503f', d: '#9a2e2c', ear: 'one', eye: 'big', mouth: 'fang' }, 0.04],
  ['wolf', '늑대 탈', 2, '공격과 급소가 오른다.', { atk: 5, crit: 3 }, {}, { b: '#a3a8ad', d: '#6c7280', in: '#f4efe3', ear: 'point', eye: 'slit', mouth: 'snout' }, 0.003],
  ['boar', '멧돼지 탈', 2, '체력이 늘고, 맞은 피해의 다섯에 하나를 되돌려 준다.', { hp: 70 }, { thorn: 0.2 }, { b: '#ad7842', d: '#7a522d', in: '#f4efe3', ear: 'tuft', mouth: 'snout' }, 0.003],
  ['jangsan', '장산범 탈', 2, '급소가 크게 오르고, 가만히 서 있으면 요괴가 알아보지 못한다.', { crit: 8 }, { stealth: true }, { b: '#f4efe3', d: '#cdc5b6', e: '#d8503f', ear: 'point', eye: 'glow', mouth: 'fang' }, 0.04],
  ['rabbit', '산토끼 탈', 2, '발과 손이 빨라진다.', { mv: 10, spd: 4 }, {}, { b: '#cdb89a', d: '#a58a6a', in: '#ee96a4', ear: 'long', eye: 'big' }, 0.003],
  ['toad', '달두꺼비 탈', 2, '기력이 크게 늘고 빨리 찬다.', { mp: 35 }, { mpRegen: 1 }, { b: '#8fa85a', d: '#5f7a3a', in: '#e9e2b8', eye: 'big', mouth: 'wide' }, 0.003],
  ['blackrabbit', '검은 귀 탈', 2, '급소가 오르고, 멀쩡한 요괴에게 먹이는 첫 타가 절반 더 아프다.', { crit: 7 }, { first: 0.5 }, { b: '#4a4458', d: '#2e2539', in: '#d8503f', e: '#d8503f', ear: 'long', eye: 'glow' }, 0.04],
  ['turtle', '자라 탈', 2, '방어가 오르고, 맞은 피해의 넷에 하나를 되돌려 준다.', { def: 6 }, { thorn: 0.25 }, { b: '#9fc48a', d: '#4a7a5a', eye: 'slit', mouth: 'beak' }, 0.003],
  ['waterghost', '물귀신 탈', 2, '기력이 늘고, 낚시에서 입질이 빨리 오며 황금 잉어가 곱절로 잘 문다.', { mp: 30 }, { fisher: true }, { b: '#bfe0fa', d: '#6f93d2', e: '#22386b', eye: 'glow', mark: '#22386b' }, 0.003],
  ['imugi', '이무기 탈', 2, '공격이 크게 오르고, 기술의 쉼이 열에 하나 준다.', { atk: 9 }, { cdr: 0.1 }, { b: '#3f63ad', d: '#2a437f', e: '#ffd23f', ear: 'horn', eye: 'glow', mouth: 'fang', horn: '#8fb8ff' }, 0.04],
  ['viper', '살모사 탈', 2, '급소가 오르고, 멀쩡한 요괴에게 먹이는 첫 타가 절반 더 아프다.', { crit: 4 }, { first: 0.5 }, { b: '#8a9a4a', d: '#5f6e30', e: '#d8503f', eye: 'slit', mouth: 'fang' }, 0.003],
  ['mosquito', '모기 탈', 2, '입힌 피해의 스물다섯에 하나만큼 체력을 되찾는다.', {}, { leech: 0.04 }, { b: '#4a4458', d: '#2e2539', e: '#d8503f', eye: 'glow', mouth: 'beak' }, 0.003],
  ['python', '구렁이 탈', 2, '체력이 크게 늘고, 싸우는 중에도 체력이 조금씩 찬다.', { hp: 140 }, { regen: true }, { b: '#5a4a2a', d: '#3a2b14', e: '#f2c443', eye: 'slit', mouth: 'wide', mark: '#f2c443' }, 0.04],
  ['whirl', '회오리 탈', 2, '발과 손이 훨씬 빨라진다.', { mv: 12, spd: 6 }, {}, { b: '#f1e9d2', d: '#c9b27a', eye: 'slit' }, 0.003],
  ['bandit', '마적 탈', 2, '공격이 오르고 엽전을 다섯에 하나 더 줍는다.', { atk: 6 }, { gold: 0.2 }, { b: '#4a4458', d: '#2e2539', eye: 'slit', mark: '#d8503f' }, 0.003],
  ['banditboss', '마적 두목 탈', 2, '공격이 크게 오르고, 첫 타가 절반 더 아프다.', { atk: 11 }, { first: 0.5 }, { b: '#9a2e2c', d: '#6a1f1f', eye: 'glow', e: '#f2c443', mouth: 'fang', mark: '#f2c443' }, 0.04],
  ['snowmaid', '눈각시 탈', 2, '기력이 크게 늘고, 기술의 쉼이 열에 하나 준다.', { mp: 50 }, { cdr: 0.1 }, { b: '#ffffff', d: '#cfe0ff', e: '#4a5788', eye: 'slit', mark: '#8fb8ff' }, 0.003],
  ['biggoat', '큰뿔 탈', 2, '체력과 방어가 크게 오른다.', { hp: 180, def: 6 }, {}, { b: '#f4efe3', d: '#a3a8ad', ear: 'horn', horn: '#3f63ad', eye: 'slit', mouth: 'snout' }, 0.04],
  ['monkey', '잔나비 탈', 2, '발이 가볍고, 엽전과 흔적을 가끔 곱절로 줍는다.', { mv: 6 }, { twice: 0.15 }, { b: '#ad7842', d: '#7a522d', in: '#f6d2aa', ear: 'round', mouth: 'snout' }, 0.003],
  ['whitemonkey', '흰 잔나비 탈', 2, '급소가 크게 오르고 경험을 조금 더 얻는다.', { crit: 9 }, { exp: 0.06 }, { b: '#f4efe3', d: '#cdc5b6', in: '#ee96a4', ear: 'round', mouth: 'snout' }, 0.04],
  ['owl', '부엉이 탈', 2, '어둠 속을 멀리 보고, 경험을 조금 더 얻는다.', { light: 2 }, { exp: 0.08 }, { b: '#ad7842', d: '#7a522d', ear: 'tuft', eye: 'big', mouth: 'beak' }, 0.003],
  ['centi', '지네 탈', 2, '공격이 오르고, 치는 족족 독이 번진다.', { atk: 8 }, { venom: true }, { b: '#d8503f', d: '#9a2e2c', ear: 'tuft', eye: 'slit', mouth: 'fang' }, 0.003],
  ['bigcenti', '왕지네 탈', 2, '공격이 크게 오르고, 입힌 피해의 일부만큼 체력을 되찾는다.', { atk: 14 }, { leech: 0.03 }, { b: '#9068c0', d: '#5f4290', ear: 'tuft', eye: 'glow', e: '#f2c443', mouth: 'fang' }, 0.04],
  ['crow', '까마귀 탈', 2, '급소가 오르고 귀한 것이 조금 더 잘 나온다.', { crit: 5 }, { luck: 1.15 }, { b: '#3a3352', d: '#1c1728', e: '#f2c443', eye: 'glow', mouth: 'beak' }, 0.003],
  ['yagwang', '야광귀 탈', 2, '어둠 속을 아주 멀리 보고 발이 빨라진다. 가만히 서 있으면 요괴가 알아보지 못한다.', { light: 3, mv: 10 }, { stealth: true }, { b: '#b8f2c0', d: '#7fd08a', e: '#14403c', eye: 'glow', mouth: 'wide', in: '#14403c' }, 0.003],
  ['bulga', '불가사리 탈', 2, '방어가 크게 오르고 받는 피해가 열에 하나 준다.', { def: 12 }, { ward: 0.1 }, { b: '#7f8791', d: '#33343f', e: '#f2c443', ear: 'tuft', eye: 'glow', mouth: 'snout' }, 0.04],
  ['golddok', '욕심 도깨비 탈', 2, '엽전을 셋에 하나 더 줍는다.', {}, { gold: 0.35 }, { b: '#f2c443', d: '#c48f27', ear: 'one', horn: '#d8503f', eye: 'big', mouth: 'fang' }, 0.003],
  ['goldtoad', '금두꺼비 탈', 2, '귀한 것이 더 잘 나오고 엽전을 더 줍는다.', {}, { luck: 1.2, gold: 0.2 }, { b: '#f2c443', d: '#c48f27', in: '#fff1a8', eye: 'big', mouth: 'wide' }, 0.04],
  ['darkling', '어둑시니 탈', 2, '공격과 급소가 크게 오른다. 대신 체력이 준다.', { atk: 16, crit: 6, hp: -80 }, {}, { b: '#2e2539', d: '#0d0a14', e: '#d8503f', eye: 'glow', mouth: 'wide', in: '#d8503f' }, 0.003]
];
MOB_MASKS.forEach((q) => {
  const id = q[0], art = maskGen(q[6]);
  MASKS[id] = Object.assign({ name: q[1], g: q[2], desc: q[3], st: q[4] }, q[5]);
  SPR.mask[id] = art.ico; SPR.maskFace[id] = art.face;
  MOBS[id].loot.mask = [id, q[7]];
});

/* ----- 절기 요괴: 그 절기의 밤에만, 정해진 곳에 나타난다. 세기는 길손의 레벨을 따라온다 ----- */
const SEASON_EV = {
  2: { mob: 'icemaid', map: 'solme', zone: [23, 3, 37, 17], where: '솔메 동쪽 들판' },
  6: { mob: 'blossom', map: 'solme', zone: [2, 22, 36, 27], where: '솔메 남쪽 풀밭' },
  14: { mob: 'firefly', map: 'nureong1', zone: [3, 14, 28, 26], where: '누렁들의 논' },
  20: { mob: 'strawking', map: 'nureong1', zone: [33, 14, 41, 26], where: '누렁들 동쪽 무논' }
};
(function () {
  const defs = {
    icemaid: { name: '고드름 각시', spr: 'icemaid', h: 24, float: true, human: true, glow: '200,230,255', ai: 'hex', chill: 3000, col: ['#ffffff', '#cfe0ff', '#8fb8ff'],
      lore: ['대한 절기의 밤에만 솔메 들판에 내려오는 각시.', '발밑에 서리를 내린다. 탈을 아주 드물지 않게 남긴다.'], mask: ['고드름 각시 탈', '기력이 크게 늘고, 받는 피해가 열에 하나 준다.', { mp: 45 }, { ward: 0.1 }, { b: '#eaf6ff', d: '#8fb8ff', e: '#3f63ad', eye: 'slit', mark: '#8fb8ff' }] },
    blossom: { name: '꽃도깨비', spr: 'blossom', h: 22, col: ['#f7b7c8', '#c96a80', '#ffffff'],
      lore: ['춘분 절기의 밤에만 풀밭에서 춤추는 도깨비.', '꽃잎을 뿌리며 논다. 탈을 남긴다.'], mask: ['꽃도깨비 탈', '체력이 늘고, 싸우는 중에도 체력이 조금씩 찬다.', { hp: 60 }, { regen: true }, { b: '#f7b7c8', d: '#c96a80', ear: 'one', horn: '#62a655', eye: 'big', mouth: 'wide', in: '#ffffff' }] },
    firefly: { name: '반딧불 각시', spr: 'fireflymaid', h: 24, float: true, human: true, glow: '220,255,140', ai: 'skirmish', col: ['#e6ff96', '#93cc6c', '#ffffff'],
      lore: ['대서 절기의 밤에만 논 위를 떠도는 각시.', '치고 달아난다. 탈을 남긴다.'], mask: ['반딧불 각시 탈', '어둠 속을 아주 멀리 보고, 경험을 조금 더 얻는다.', { light: 3 }, { exp: 0.07 }, { b: '#e6ff96', d: '#93cc6c', e: '#3e7c45', eye: 'glow' }] },
    strawking: { name: '허수아비 임금', spr: 'strawking', h: 44, big: true, ai: 'still', atkCd: 2300, col: ['#f2c443', '#d8503f', '#f4efe3'],
      lore: ['상강 절기의 밤에만 무논에 서는 큰 허수아비.', '가까이 가면 팔을 휘두른다. 탈을 남긴다.'], mask: ['허수아비 임금 탈', '귀한 것이 더 잘 나오고, 가만히 서 있으면 요괴가 알아보지 못한다.', {}, { luck: 1.2, stealth: true }, { b: '#f0dc93', d: '#c7a658', eye: 'slit', mouth: 'wide', in: '#d8503f', mark: '#f2c443' }] }
  };
  SPR.icemaid = SPR.snowmaid; SPR.blossom = mk(DOK, { c: '#f7b7c8', C: '#c96a80', y: '#62a655', Y: '#3e7c45' });
  SPR.fireflymaid = alpha(mk(JUMO, { h: '#3e7c45', H: '#62a655', s: '#f1ffd0', S: '#c9e68a', g: '#e6ff96', G: '#93cc6c', r: '#93cc6c', R: '#62a655', w: '#ffffff', p: '#c9e68a', k: '#2b5a33' }), 0.88);
  SPR.strawking = scale2(mkf(SCARE_ROWS, { y: '#f2c443', r: '#9a2e2c', R: '#6a1f1f' }));
  Object.keys(defs).forEach((id) => {
    const d = defs[id], art = maskGen(d.mask[4]);
    MASKS[id] = Object.assign({ name: d.mask[0], g: 3, desc: d.mask[1], st: d.mask[2] }, d.mask[3]);
    SPR.mask[id] = art.ico; SPR.maskFace[id] = art.face;
    MOBS[id] = Object.assign({ id: id, lv: 6, hp: 300, atk: [10, 14], def: 2, exp: 80, gold: [20, 30], speed: 300, atkCd: 1500, sight: 5, elite: true, follow: true,
      loot: { mats: [['stone', 1], ['token', 0.5]], gear: [], mask: [id, 0.1] } }, d);
    delete MOBS[id].mask;
  });
  Object.keys(SEASON_EV).forEach((t) => { const e = SEASON_EV[t]; MAPDEFS[e.map].spawns.push([e.mob, e.zone, 2, 150000, { night: true, fest: +t }]); });
})();
/* 길손의 레벨에 맞춘 세기 */
const followCache = {};
function followDef(def) {
  const L = Math.max(def.lv, p.lv), key = def.id + ':' + L;
  if (!followCache[key]) followCache[key] = Object.assign({}, def, { lv: L, hp: Math.round(32 * L * 3.2), atk: [Math.round(1.25 * L * 1.3), Math.round(1.65 * L * 1.3)], def: Math.round(L / 3),
    exp: Math.round((0.56 * L * L + 6) * 4.5), gold: [L * 3, L * 5] });
  return followCache[key];
}
