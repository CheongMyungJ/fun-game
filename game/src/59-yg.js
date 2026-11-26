/* 해무리뎐 · 지킴이 아홉의 싸움터와 장치: 넷째~열두째 고을의 지킴이는 저마다 다른 터에서 다른 수로 싸운다 */

/* ----- 싸움터 짓기: 고을마다 모양이 다르다. 문은 늘 아래 한가운데 세 칸 ----- */
const YARD_FLOOR = '.,:;"%=';
function yard(id, o) {
  const d = MAPDEFS[id + '2'];
  if (!d) return;
  const W = o.w, H = o.h, cx = (W - 1) / 2, g = [], pillars = {};
  for (let y = 0; y < H; y++) { g.push([]); for (let x = 0; x < W; x++) g[y].push(y > 0 && y < H - 2 && x > 0 && x < W - 1 ? o.cell(x, y) : 'T'); }
  (o.put || []).forEach((q) => { g[q[1]][q[0]] = q[2]; });
  (o.pillars || []).forEach((q) => { g[q[1]][q[0]] = o.pillar; pillars[q[0] + ',' + q[1]] = 1; });
  let sy = H - 1;          // 문에서 터까지 세 칸 너비 길을 낸다. 물 위는 다리가 된다
  for (; sy > 0; sy--) {
    if (sy < H - 2 && YARD_FLOOR.indexOf(g[sy][cx]) >= 0) break;
    for (let x = cx - 1; x <= cx + 1; x++) g[sy][x] = g[sy][x] === '~' ? '=' : ':';
  }
  d.rows = g.map((r) => r.join(''));
  d.start = [cx, sy];
  d.boss.x = o.boss[0]; d.boss.y = o.boss[1];
  d.portals.forEach((pt, i) => { pt.x = cx - 1 + (i % 3); pt.y = H - 1; });
  d.yard = { spots: o.spots || [], dry: o.dry || [], pillars: pillars };
  const f = MAPDEFS[id + '1'], inn = f && (f.portals || []).find((q) => q.to === id + '2');
  if (inn) { inn.tx = d.start[0]; inn.ty = d.start[1]; }
  [o.boss].concat(o.spots || [], o.dry || []).forEach((q) => { if (YARD_FLOOR.indexOf(g[q[1]][q[0]]) < 0) console.warn('싸움터 자리 오류', id, q); });
}
(function buildYards() {
  const ell = (cx, cy, rx, ry, pw) => (x, y) => Math.pow(Math.abs(x - cx) / rx, pw || 2) + Math.pow(Math.abs(y - cy) / ry, pw || 2);
  const fleck = (x, y, n) => (x * 31 + y * 17) % 97 < n;
  /* 달맞이: 억새에 둘러싸인 둥근 언덕마루, 위쪽에 계수나무 */
  const dal = ell(11, 7.5, 9.7, 6.3);
  yard('dal', { w: 23, h: 17, boss: [11, 5], spots: [[5, 7], [17, 7], [7, 11], [15, 11]],
    cell: (x, y) => { const v = dal(x, y); return v > 1 ? 'T' : v > 0.74 ? '"' : fleck(x, y, 9) ? ',' : '.'; },
    put: [[10, 2, 't'], [11, 2, 't'], [12, 2, 't']] });
  /* 미르못: 못 한가운데 바위섬. 다리 하나로 건너고, 돌 깔린 높은 자리가 넷 */
  const isle = ell(12, 7.5, 8.7, 4.7), pond = ell(12, 7.5, 11.2, 6.8), dry = [[7, 6], [17, 6], [7, 9], [17, 9]];
  yard('mir', { w: 25, h: 18, boss: [12, 5], dry: dry,
    cell: (x, y) => (isle(x, y) <= 1 ? (dry.some((q) => Math.abs(q[0] - x) <= 1 && Math.abs(q[1] - y) <= 1) ? ':' : fleck(x, y, 7) ? ',' : '.') : pond(x, y) <= 1 ? '~' : 'R') });
  /* 구렁늪: 모서리가 둥근 굴 바닥, 귀퉁이마다 웅덩이, 위쪽에 장독대 */
  const den = ell(10, 7.5, 8.7, 6.2, 4), pool = (x, y) => (x === 4 || x === 5 || x === 15 || x === 16) && (y === 4 || y === 5 || y === 10 || y === 11);
  yard('gur', { w: 21, h: 17, boss: [10, 5],
    cell: (x, y) => { const v = den(x, y); return v > 1 ? 'R' : pool(x, y) ? '~' : v > 0.5 ? ';' : '.'; },
    put: [[8, 2, 'O'], [9, 2, 'O'], [11, 2, 'O'], [12, 2, 'O']] });
  /* 바람벌: 울타리를 두른 넓고 긴 달림터, 위아래로 바위 넷 */
  const run = ell(13, 6.5, 12.2, 5.6);
  yard('bar', { w: 27, h: 15, boss: [13, 3], pillar: 'R', pillars: [[6, 3], [20, 3], [6, 10], [20, 10]],
    cell: (x, y) => { const v = run(x, y); return v > 1.3 ? 'T' : v > 1 ? (fleck(x, y, 20) ? 'K' : 'F') : fleck(x, y, 6) ? ',' : '.'; } });
  /* 구름재: 구름 위에 뜬 마름모 풀밭 */
  yard('gum', { w: 23, h: 17, boss: [11, 4], spots: [[11, 3], [5, 7], [17, 7], [8, 10], [14, 10], [11, 8]],
    cell: (x, y) => (Math.abs(x - 11) / 10.2 + Math.abs(y - 7.5) / 6.7 > 1 ? 'R' : fleck(x, y, 8) ? ',' : '.'),
    put: [[11, 1, 'P']] });
  /* 재주골: 나무 기둥이 선 놀이판 */
  yard('jae', { w: 21, h: 17, boss: [10, 4], pillar: 'T', pillars: [[6, 5], [14, 5], [6, 10], [14, 10], [10, 8]],
    cell: (x, y) => (x < 2 || x > 18 || y < 2 || y > 13 || Math.abs(x - 10) + Math.abs(y - 7.5) > 12 ? 't' : fleck(x, y, 10) ? ',' : '.'),
    put: [[3, 2, 'O'], [17, 2, 'O']] });
  /* 새벽재: 홰나무 꼭대기의 여덟 모 터, 몸 숨길 바위가 여섯 */
  yard('sae', { w: 19, h: 15, boss: [9, 3], pillar: 'R', pillars: [[5, 4], [13, 4], [4, 8], [14, 8], [8, 7], [11, 10]],
    cell: (x, y) => (x < 2 || x > 16 || y < 2 || y > 11 || Math.abs(x - 9) + Math.abs(y - 6.5) > 9.5 ? 'R' : fleck(x, y, 6) ? ',' : '.'),
    put: [[7, 1, 'S'], [11, 1, 'S']] });
  /* 까막나루: 검은 물 위의 섬 아홉과 널다리 */
  const band = (v, a) => v >= a && v <= a + 4, bandY = (v, a) => v >= a && v <= a + 2;
  yard('kka', { w: 23, h: 17, boss: [11, 4],
    cell: (x, y) => {
      if (x === 1 || x === 21 || y === 1 || y === 14) return 'R';
      const ix = band(x, 3) || band(x, 9) || band(x, 15), iy = bandY(y, 3) || bandY(y, 7) || bandY(y, 11);
      if (ix && iy) return '.';
      if (iy && (x === 8 || x === 14) && (y === 4 || y === 8 || y === 12)) return '=';
      if (ix && (y === 6 || y === 10) && (x === 5 || x === 11 || x === 17)) return '=';
      return '~';
    },
    put: [[3, 3, 'L'], [19, 3, 'L'], [3, 13, 'L'], [19, 13, 'L']] });
  /* 복고개: 장독과 볏가리로 둘러친 곳간 마당 */
  yard('bok', { w: 25, h: 17, boss: [12, 4], spots: [[4, 3], [20, 3], [4, 12], [20, 12], [12, 10], [8, 7], [16, 7]],
    cell: (x, y) => (x < 2 || x > 22 || y < 2 || y > 13 ? ((x + y) % 3 ? 'O' : 'K') : (x >= 10 && x <= 14) || (y >= 6 && y <= 9) ? ':' : '.'),
    put: [[6, 5, 'K'], [18, 5, 'K'], [6, 10, 'K'], [18, 10, 'K']] });
})();

/* ----- 장치에 쓰는 것들 ----- */
SPR.yg_mortar = outline(mkf(['.......tt.......', '.......tt.......', '......tttt......', '......tTTt......', '.......TT.......', '...kkkkTTkkkk...', '..kttttwwttttk..', '..kTttwwwwttTk..',
  '...kTttttttTk...', '....kTttttTk....', '....kTTttTTk....', '...kTTttttTTk...', '..kTTttttttTTk..', '..kkkkkkkkkkkk..']), '#1c1728');
SPR.yg_feast = outline(mkf(['....rr..yy.gg...', '...rrrryyyyggg..', '..wwwwwwwwwwwww.', '.kkkkkkkkkkkkkkk', '.kttttttttttttTk', '.kkkkkkkkkkkkkkk', '..kT........Tk..', '..kT........Tk..', '..kk........kk..']), '#1c1728');
const YG_PROP = {
  mortar: { id: 'yg_mortar', name: '약절구', spr: 'yg_mortar', lv: 1, hp: 1, atk: [0, 0], def: 0, exp: 0, gold: [0, 0], speed: 999, atkCd: 1e9, sight: 0, h: 14, ai: 'still', col: ['#ad7842', '#7a522d', '#f4efe3'], loot: {} },
  feast: { id: 'yg_feast', name: '잔칫상', spr: 'yg_feast', lv: 1, hp: 1, atk: [0, 0], def: 0, exp: 0, gold: [0, 0], speed: 999, atkCd: 1e9, sight: 0, h: 10, ai: 'still', col: ['#f2c443', '#d8503f', '#f4efe3'], loot: {} }
};
/* 요괴록에 오르지 않는 세간: 움직이지도 치지도 않고, 맞으면 부서질 뿐이다 */
function ygProp(def, x, y, hp) {
  MOBS[def.id] = def;
  const m = makeMob(def.id, x, y, null);
  delete MOBS[def.id];
  m.summoned = true; m.cd = 1e12; m.hp = m.mhp = Math.max(1, Math.round(hp));
  fx.push({ type: 'puff', x: x * TS + 8, y: y * TS + 6, t: 0, d: 340 });
  return m;
}
const ygAlive = (m) => m.hp > 0 && mobs.indexOf(m) >= 0;
const ygS = (m) => m.yg || (m.yg = { last: time });          // 지킴이 한 판의 장치 상태. 다시 겨루면 새 요괴라 저절로 비워진다
const ygHint = (m, k, text) => { if (m.yg && !m.yg['h_' + k]) { m.yg['h_' + k] = 1; log(text, 'warn'); } };
const ygBox = (cx, cy, r) => { const t = []; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) t.push([cx + dx, cy + dy]); return t; };
const ygRing = (cx, cy, r) => ygBox(cx, cy, r).filter((q) => Math.max(Math.abs(q[0] - cx), Math.abs(q[1] - cy)) === r);
function ygFloor() { const t = []; for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (!solid[K(x, y)] && !portalAt.has(K(x, y))) t.push([x, y]); return t; }
function ygShuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
const ygFree = (m, list) => ygShuffle(list).filter((q) => !blocked(q[0], q[1], m) && dist({ x: q[0], y: q[1] }, p) > 0);
const YG_GHOST = new Map();
const ygGhost = (spr) => { if (!YG_GHOST.has(spr)) YG_GHOST.set(spr, alpha(spr, 0.45)); return YG_GHOST.get(spr); };
function ygHeal(m, n) {
  n = Math.min(Math.round(n), m.mhp - m.hp);
  if (n <= 0) return 0;
  m.hp += n; floatText(m.fx * TS + 8, m.fy * TS - m.def.h - 4, '+' + n, '#8fe28a', 12);
  return n;
}

/* ----- 새 수법: 지킴이마다 제 것이 있다 ----- */
/* 장치와 새 수법의 세기: 지킴이 평타(mobRoll)의 몇 곱인지. 난이도를 만질 때는 여기만 고치면 된다 */
const YG_DMG = { pound: 1.25, flood: 2.2, coil: 1.4, tail: 2, ram: 1.8, hail: 1.25, swap: 1.7, mimic: 1.3, crow: 2.3, bounce: 1.6, mortar: 1.1, zap: 1.3, burst: 1.6, zap2: 1.1, hound: 0.7 };
PAT.pound3 = function (m, fast) {          // 떡메 세 번: 길손이 선 자리를 잇달아 내리친다
  ygHint(m, 'pound', '옥토끼가 절굿공이를 치켜든다. 세 번 내리친다, 멈추지 마라!');
  m.busy = 1040 + 620 * fast + 200; Snd.sfx('gong');
  for (let i = 0; i < 3; i++) later(i * 520, () => {
    if (!ygAlive(m) || p.dead) return;
    m.atkT = 260; facePlayer(m); m.atkDir = m.dir;
    telegraph(ygBox(p.x, p.y, 1), 620 * fast, Math.round(mobRoll(m) * YG_DMG.pound), { after: () => { shake = 200; shakeAmp = 3; Snd.sfx('thud'); } });
  });
  return 3600 * fast;
};
PAT.flood = function (m, fast) {          // 큰물: 돌 깔린 높은 자리 둘만 남기고 섬이 잠긴다
  const near = ((CUR.yard && CUR.yard.dry) || []).slice().sort((a, b) => dist({ x: a[0], y: a[1] }, p) - dist({ x: b[0], y: b[1] }, p));
  const keep = near.length ? [near[ri(0, Math.min(1, near.length - 1))]] : [], rest = near.filter((q) => q !== keep[0]);
  if (rest.length) keep.push(pick(rest));
  const safe = (x, y) => keep.some((q) => Math.abs(q[0] - x) <= 1 && Math.abs(q[1] - y) <= 1), delay = 2600 * fast;
  ygHint(m, 'flood', '못물이 차오른다! 돌 깔린 높은 자리 가운데 물빛이 비치지 않는 곳으로 올라서라.');
  m.busy = delay + 600; ygS(m).floods = (ygS(m).floods || 0) + 1; Snd.sfx('gong'); shake = 300; shakeAmp = 2;
  telegraph(ygFloor().filter((q) => !safe(q[0], q[1])), delay, Math.round(mobRoll(m) * YG_DMG.flood), { after: () => { shake = 340; shakeAmp = 4; Snd.sfx('spin'); } });
  return delay + 2600 * fast;
};
PAT.coil = function (m, fast) {          // 똬리: 바깥부터 조여 오고, 끝에는 품 안을 꼬리로 쓴다
  const cheb = (q) => Math.max(Math.abs(q[0] - m.x), Math.abs(q[1] - m.y)), tiles = ygFloor().filter((q) => cheb(q) >= 3);
  const far = tiles.reduce((a, q) => Math.max(a, cheb(q)), 3), step = 300 * fast, t0 = 900 * fast, dmg = Math.round(mobRoll(m) * YG_DMG.coil), end = t0 + (far - 3) * step;
  ygHint(m, 'coil', '업구렁이가 똬리를 튼다. 바깥부터 조여 온다! 품 안으로 파고들었다가, 꼬리가 돌기 전에 빠져나와라.');
  for (let rr = far; rr >= 3; rr--) telegraph(tiles.filter((q) => cheb(q) === rr), t0 + (far - rr) * step, dmg);
  m.busy = end + 1000 * fast + 300; ygS(m).coils = (ygS(m).coils || 0) + 1; Snd.sfx('gong');
  const cx = m.x, cy = m.y;
  later(end, () => {
    if (!ygAlive(m)) return;
    m.atkT = 300;
    telegraph(ygRing(cx, cy, 1).concat(ygRing(cx, cy, 2)), 1000 * fast, Math.round(mobRoll(m) * YG_DMG.tail), { after: () => { shake = 300; shakeAmp = 4; Snd.sfx('spin'); } });
  });
  return m.busy + 1600 * fast;
};
PAT.ram = function (m, fast) {          // 내리닫기: 바위에 걸리면 제풀에 쓰러진다
  facePlayer(m);
  const dir = m.dir, v = DIRS[dir], P = (CUR.yard && CUR.yard.pillars) || {}, delay = 1100 * fast;
  ygHint(m, 'ram', '천마가 땅을 긁는다. 바위가 천마와 길손 사이에 오게 섰다가 비켜라! 바위에 걸리면 한동안 비틀거린다.');
  m.busy = delay + 500;
  telegraph(lineTiles(m, dir, 30, true).tiles, delay, Math.round(mobRoll(m) * YG_DMG.ram), { after: () => {
    if (!ygAlive(m)) return;
    let x = m.x, y = m.y, hit = false;
    for (let i = 0; i < 30 && !hit; i++) {
      const nx = x + v[0], ny = y + v[1];
      if (P[nx + ',' + ny]) { hit = true; break; }
      if (blocked(nx, ny, m) || portalAt.has(K(nx, ny))) break;
      x = nx; y = ny;
      if (P[(x - v[1]) + ',' + (y - v[0])] || P[(x + v[1]) + ',' + (y + v[0])]) hit = true;
    }
    if (x !== m.x || y !== m.y) { fx.push({ type: 'dash', x0: m.x, y0: m.y, x1: x, y1: y, t: 0, d: 240 }); place(m, x, y); }
    shake = 260; shakeAmp = 4; Snd.sfx('thud');
    ygS(m).rams = (ygS(m).rams || 0) + 1;
    if (!hit) return;
    const d = Math.min(m.hp - 1, Math.round(m.mhp * 0.05));
    if (d > 0) { m.hp -= d; m.flash = 220; floatText(m.fx * TS + 8, m.fy * TS - m.def.h - 4, d, '#ffd23f', 24); }
    m.stun = 3200; m.busy = 0; m.bt = Math.max(m.bt, 700); ygS(m).crash = (ygS(m).crash || 0) + 1;
    shake = 420; shakeAmp = 5; Snd.sfx('gong'); burst(m.fx * TS + 8, m.fy * TS, 0, 0, 16, ['#ffffff', '#ffd23f', '#a3a8ad'], 1.2);
    log('천마가 바위에 걸려 비틀거린다! 지금이다!', 'g2');
  } });
  return (m.rage ? 2300 : 3200) * fast;
};
PAT.hail = function (m, fast) {          // 우박: 바둑판처럼 한 칸 걸러 번갈아 떨어진다
  const a = [], b = [], dmg = Math.round(mobRoll(m) * YG_DMG.hail);
  ygBox(p.x, p.y, 4).forEach((q) => (((q[0] - p.x + q[1] - p.y) & 1) ? b : a).push(q));
  ygHint(m, 'hail', '우박이 바둑판처럼 번갈아 떨어진다. 붉은 칸이 터지면 그 칸으로 옮겨 디뎌라!');
  m.busy = 700; m.atkT = 300; Snd.sfx('bolt');
  telegraph(a, 900 * fast, dmg); telegraph(b, 900 * fast + 650, dmg, { after: () => { shake = 200; shakeAmp = 3; Snd.sfx('thud'); } });
  if (m.rage) telegraph(a, 900 * fast + 1300, dmg);
  return 3400 * fast;
};
PAT.swap = function (m, fast) {          // 바꿔치기: 제 발밑에 폭탄을 깔고 길손과 자리를 바꾼다
  const delay = 1500 * fast;
  ygHint(m, 'swap', '재주꾼이 제 발밑에 도토리 폭탄을 깔았다. 자리를 바꿔치기할 속셈이다! 바뀌면 곧장 달아나라.');
  m.busy = delay + 300; m.atkT = 300; m.atkDir = m.dir; Snd.sfx('toss');
  telegraph(ygBox(m.x, m.y, 2), delay, Math.round(mobRoll(m) * YG_DMG.swap), { after: () => { shake = 240; shakeAmp = 4; Snd.sfx('thud'); } });
  later(delay * 0.4, () => {
    if (!ygAlive(m) || p.dead || busy() || fade.mode) return;
    const ax = m.x, ay = m.y, bx = p.x, by = p.y;
    fx.push({ type: 'dash', x0: ax, y0: ay, x1: bx, y1: by, t: 0, d: 220 }, { type: 'puff', x: ax * TS + 8, y: ay * TS + 6, t: 0, d: 340 }, { type: 'puff', x: bx * TS + 8, y: by * TS + 6, t: 0, d: 340 });
    place(m, bx, by); place(p, ax, ay);
    ygS(m).swaps = (ygS(m).swaps || 0) + 1; Snd.sfx('spin');
    floatText(p.fx * TS + 8, p.fy * TS - 26, '바뀌었다!', '#ffd23f', 24);
  });
  return 3300 * fast;
};
PAT.mimic = function (m, fast) {          // 흉내: 길손의 재주 하나를 훔쳐 한동안 못 쓰게 하고, 돌개베기를 따라 한다
  const ids = (p.slots || []).filter((id) => id && SKILLS[id]);
  if (ids.length) {
    const id = pick(ids), nm = skillOf(id).name;
    p.cds[id] = Math.max(p.cds[id] || 0, 7000); hudDirty = true; ygS(m).stolen = id;
    log('재주꾼이 길손의 ' + nm + ' 재주를 훔쳐 흉내 낸다! 한동안 쓸 수 없다.', 'warn');
    floatText(m.fx * TS + 8, m.fy * TS - m.def.h - 6, nm + '!', '#ffd23f', 24);
  }
  m.busy = 950 * fast + 200; m.atkT = 300; Snd.sfx('spin');
  telegraph(ygRing(m.x, m.y, 1), 650 * fast, Math.round(mobRoll(m) * YG_DMG.mimic));
  telegraph(ygRing(m.x, m.y, 2), 950 * fast, Math.round(mobRoll(m) * YG_DMG.mimic), { after: () => { shake = 200; shakeAmp = 3; Snd.sfx('thud'); } });
  return 2800 * fast;
};
PAT.crow = function (m, fast) {          // 홰치는 소리: 금계가 보이는 자리는 모두 터진다. 바위 그늘만 무사하다
  const rocks = Object.keys((CUR.yard && CUR.yard.pillars) || {}).map((k) => k.split(',').map(Number)), delay = 2000 * fast;
  const shaded = (x, y) => rocks.some((q) => {
    const ax = x - m.x, ay = y - m.y, bx = q[0] - m.x, by = q[1] - m.y, L = Math.hypot(ax, ay);
    if (!L) return false;
    const proj = (ax * bx + ay * by) / L;
    return proj > 0 && proj < L && Math.abs(ax * by - ay * bx) / L <= 0.55;
  });
  ygHint(m, 'crow', '금계가 목을 길게 뺀다. 홰치는 소리가 터진다! 바위 뒤 그늘로 숨어라.');
  m.busy = delay + 700; ygS(m).crows = (ygS(m).crows || 0) + 1; Snd.sfx('gong'); shake = 260; shakeAmp = 2;
  telegraph(ygFloor().filter((q) => !shaded(q[0], q[1])), delay, Math.round(mobRoll(m) * YG_DMG.crow), { after: () => { shake = 360; shakeAmp = 5; Snd.sfx('hawk'); } });
  return delay + 2600 * fast;
};
PAT.hound = function (m, fast) {          // 그림자 물기: 한동안 길손의 발자국을 그림자가 쫓아와 문다
  ygHint(m, 'hound', '삽살개가 길손의 그림자를 물었다! 그림자가 발자국을 쫓아온다. 멈추지 말고 달려라!');
  ygS(m).hound = { until: time + 5200, next: time + 500, gap: 460 * fast };
  m.busy = 700; m.atkT = 300; Snd.sfx('gong');
  fx.push({ type: 'ring', e: p, t: 0, d: 5200, col: '#8a6ab8' });
  return 5600 * fast;
};
PAT.bounce = function (m, fast) {          // 굴러 박치기: 몸을 말아 벽에 튕기며 구른다
  let vx = p.x >= m.x ? 1 : -1, vy = p.y >= m.y ? 1 : -1, x = m.x, y = m.y;
  const wall = (ax, ay) => ax < 0 || ay < 0 || ax >= MW || ay > CUR.start[1] || solid[K(ax, ay)] === 1;          // 들머리 길로는 굴러 들어가지 않는다
  const path = [], turns = [[x, y]], delay = 1100 * fast;
  for (let i = 0; i < (m.rage ? 22 : 16); i++) {
    const ox = vx, oy = vy;
    if (wall(x + vx, y)) vx = -vx;
    if (wall(x, y + vy)) vy = -vy;
    if (wall(x + vx, y + vy)) {          // 모서리에 걸리면 한쪽으로만 튕긴다. 온 길을 되짚지 않게
      if (!wall(x - vx, y + vy)) vx = -vx; else if (!wall(x + vx, y - vy)) vy = -vy; else { vx = -vx; vy = -vy; }
      if (wall(x + vx, y + vy)) break;
    }
    if (ox !== vx || oy !== vy) turns.push([x, y]);
    x += vx; y += vy; path.push([x, y]);
  }
  ygHint(m, 'bounce', '복돼지가 몸을 말아 굴러 온다! 벽에 튕기는 길이 붉게 보인다, 비켜라.');
  m.busy = delay + 400; ygS(m).rolls = (ygS(m).rolls || 0) + 1; Snd.sfx('spin');
  telegraph(path, delay, Math.round(mobRoll(m) * YG_DMG.bounce), { after: () => {
    if (!ygAlive(m)) return;
    let end = null;
    for (let i = path.length - 1; i >= 0 && !end; i--) if (!blocked(path[i][0], path[i][1], m)) end = path[i];
    if (end) { turns.push(end); for (let i = 1; i < turns.length; i++) fx.push({ type: 'dash', x0: turns[i - 1][0], y0: turns[i - 1][1], x1: turns[i][0], y1: turns[i][1], t: 0, d: 260 }); place(m, end[0], end[1]); }
    shake = 280; shakeAmp = 4; Snd.sfx('thud');
  } });
  return 3300 * fast;
};

/* ----- 지킴이에 장치 얹기: 본디 부름과 성냄은 그대로 두고, 수법 차례와 장치만 바꾼다 ----- */
function trick(id, G) {
  const base = BOSS[id];
  if (!base) return;
  BOSS[id] = {
    trick: G,
    phase(m, r) {
      base.phase(m, r);
      if (!m.yg) { m.yg = { last: time }; if (G.start) G.start(m, m.yg); }
      const dt = Math.min(400, Math.max(0, time - m.yg.last));
      m.yg.last = time;
      if (G.tick) G.tick(m, m.yg, r, dt);
    },
    next(m) {
      m.n = (m.n || 0) + 1;
      if (!m.yg) m.yg = { last: time };
      return PAT[G.cycle[m.n % G.cycle.length]](m, Math.max(0.58, (m.rage ? 0.75 : 1) * (G.fast ? G.fast(m) : 1)) * tgK());
    }
  };
}

/* 옥토끼: 약절구가 도는 동안은 떡을 먹고 기운을 차린다. 절구는 둘레를 쿵쿵 울린다 */
function ygMortars(m, g, n) {
  ygFree(m, CUR.yard.spots).slice(0, n).forEach((q) => { const t = ygProp(YG_PROP.mortar, q[0], q[1], m.mhp * 0.012); t.poundAt = time + 1600 + rand() * 800; g.mortars.push(t); });
  g.waves++; g.had = g.mortars.length;
}
trick('moonrabbit', {
  cycle: ['scatter', 'pound3', 'rings', 'pounce', 'pound3'],
  start(m, g) {
    g.mortars = []; g.waves = 0; g.acc = 0; g.healed = 0; g.broke = 0;
    ygMortars(m, g, 2);
    log('약절구가 쿵덕쿵덕 돈다. 절구가 도는 동안 옥토끼는 떡을 먹고 기운을 차린다. 절구부터 깨라!', 'warn');
  },
  tick(m, g, r, dt) {
    const n0 = g.mortars.length;
    g.mortars = g.mortars.filter(ygAlive);
    if (g.mortars.length < n0) { g.broke += n0 - g.mortars.length; log(g.mortars.length ? '약절구가 깨졌다! 남은 절구 ' + g.mortars.length + '개.' : '약절구가 모두 깨졌다. 옥토끼의 떡이 떨어졌다!', 'g2'); }
    if ((g.waves < 2 && r < 0.66) || (g.waves < 3 && r < 0.33)) { ygMortars(m, g, 2); log('옥토끼가 새 절구를 내온다!', 'warn'); Snd.sfx('gong'); }
    if (!g.mortars.length) return;
    g.acc += dt;
    if (g.acc >= 1000) { g.acc -= 1000; g.healed += ygHeal(m, m.mhp * 0.003 * g.mortars.length); }
    g.mortars.forEach((t) => {
      if (time < t.poundAt) return;
      t.poundAt = time + 3600; t.flash = 120;
      telegraph(ygRing(t.x, t.y, 1), 800, Math.round(mobRoll(m) * YG_DMG.mortar), { after: () => Snd.sfx('thud') });
    });
  }
});

/* 미르: 큰물 */
trick('dragon', { cycle: ['cross', 'fan', 'flood', 'rain', 'rush'] });

/* 업구렁이: 똬리 */
trick('serpent', { cycle: ['pools', 'coil', 'rush', 'scatter', 'coil', 'rings'] });

/* 천마: 내리닫다가 바위에 걸린다 */
trick('horse', { cycle: ['ram', 'lanes', 'ram', 'rings', 'fan'] });

/* 구름양: 구름 속으로 흩어진다. 흐릿한 것은 가짜다 */
function ygHideEnd(m, g) { g.hide.clones.filter(ygAlive).forEach(removeMob); g.hide = null; }
trick('sheep', {
  cycle: ['hail', 'cross', 'scatter', 'lanes', 'hail', 'rings'],
  start(m, g) { g.hides = 0; g.found = 0; g.missed = 0; g.hide = null; },
  tick(m, g, r) {
    const H = g.hide;
    if (!H) {
      if (g.hides >= 3 || r >= [0.78, 0.52, 0.27][g.hides] || m.busy > 0) return;
      const spots = ygFree(m, CUR.yard.spots);
      if (spots.length < 3) return;
      const n = Math.min(spots.length - 1, m.rage ? 4 : 3), ghost = ygGhost(m.spr);
      const def = Object.assign({}, m.def, { id: 'yg_cloud', name: '구름 분신', boss: null, elite: false, hp: 1, atk: [0, 0], exp: 0, gold: [0, 0], sight: 0, ai: 'still', atkCd: 1e9, loot: {} });
      fx.push({ type: 'puff', x: m.fx * TS + 8, y: m.fy * TS + 6, t: 0, d: 340 });
      place(m, spots[0][0], spots[0][1]);
      fx.push({ type: 'puff', x: m.fx * TS + 8, y: m.fy * TS + 6, t: 0, d: 340 });
      g.hide = { hp0: m.hp, until: time + 9000, zap: time + 1800, pun: 0, clones: spots.slice(1, n + 1).map((q) => { const c = ygProp(def, q[0], q[1], 1); c.spr = ghost; c.face = m.face; return c; }) };
      g.hides++; m.busy = 9300; Snd.sfx('gong');
      log(g.hides === 1 ? '구름양이 구름 속으로 흩어졌다! 흐릿하게 비치는 구름은 가짜다. 또렷한 진짜를 쳐라!' : '구름양이 다시 구름 속으로 흩어진다!', 'warn');
      return;
    }
    const n0 = H.clones.length;
    H.clones = H.clones.filter(ygAlive);
    if (H.clones.length < n0 && time > H.pun) {          // 가짜를 건드리면 벼락이 떨어진다
      H.pun = time + 900;
      telegraph(ygBox(p.x, p.y, 1), 750, Math.round(mobRoll(m) * YG_DMG.zap), { after: () => Snd.sfx('thud') });
      log('가짜 구름이다! 벼락이 떨어진다.', 'warn');
    }
    if (m.hp < H.hp0) {          // 진짜를 찾았다
      ygHideEnd(m, g); g.found++; m.busy = 0; m.stun = 2600; m.bt = Math.max(m.bt, 600);
      shake = 260; shakeAmp = 3; Snd.sfx('parry');
      log('진짜를 찾았다! 구름양이 어지러워 주저앉는다.', 'g2');
    } else if (time >= H.until) {          // 못 찾으면 구름이 터지고 비가 구름양을 적신다
      const dmg = Math.round(mobRoll(m) * YG_DMG.burst);
      H.clones.forEach((c) => telegraph(ygBox(c.x, c.y, 2), 900, dmg));
      const cl = H.clones;
      later(900, () => { cl.filter(ygAlive).forEach(removeMob); shake = 260; shakeAmp = 4; Snd.sfx('thud'); });
      g.hide = null; g.missed++; m.busy = 1300; ygHeal(m, m.mhp * 0.04);
      log('구름이 터지며 비가 쏟아진다! 구름양이 비를 맞고 기운을 차린다.', 'warn');
    } else if (time >= H.zap) {
      H.zap = time + 1900;
      telegraph(ygBox(p.x, p.y, 1), 800, Math.round(mobRoll(m) * YG_DMG.zap2));
    }
  }
});

/* 재주꾼: 바꿔치기와 흉내 */
trick('monkeyking', { cycle: ['swap', 'fan', 'pounce', 'mimic', 'swap', 'scatter'] });

/* 금계: 홰치는 소리 */
trick('rooster', { cycle: ['cross', 'claw', 'crow', 'pounce', 'fan', 'crow', 'lanes'] });

/* 삽살개: 발자국을 쫓는 그림자 */
trick('dog', {
  cycle: ['claw', 'hound', 'rush', 'rings', 'hound', 'pounce', 'scatter'],
  tick(m, g) {
    const H = g.hound;
    if (!H) return;
    if (time > H.until || p.dead) { g.hound = null; return; }
    if (time < H.next) return;
    H.next = time + H.gap; g.bites = (g.bites || 0) + 1;
    telegraph([[p.x, p.y], [p.x + 1, p.y], [p.x - 1, p.y], [p.x, p.y + 1], [p.x, p.y - 1]], 850, Math.round(mobRoll(m) * YG_DMG.hound));
  }
});

/* 복돼지: 잔칫상을 먹으면 기운을 차리고 손이 빨라진다. 먼저 엎어야 한다 */
trick('pig', {
  cycle: ['bounce', 'scatter', 'rush', 'lanes', 'bounce', 'pools', 'rings'],
  fast: (m) => Math.max(0.76, 1 - 0.06 * ((m.yg && m.yg.fat) || 0)),
  start(m, g) { g.feastAt = time + 7000; g.fat = 0; g.eaten = 0; g.upset = 0; g.feast = null; },
  tick(m, g) {
    const F = g.feast;
    if (!F) {
      if (time < g.feastAt) return;
      const spots = ygFree(m, CUR.yard.spots).slice(0, 3);
      if (!spots.length) return;
      g.feast = { eatAt: time + 9500, warned: false, tables: spots.map((q) => ygProp(YG_PROP.feast, q[0], q[1], m.mhp * 0.008)) };
      Snd.sfx('gong');
      log(g.eaten + g.upset ? '잔칫상이 또 차려졌다! 복돼지가 먹기 전에 엎어라.' : '잔칫상이 차려졌다! 복돼지가 먹으면 기운을 차리고 손이 빨라진다. 먹기 전에 엎어라!', 'warn');
      return;
    }
    const left = F.tables.filter(ygAlive);
    if (!left.length) {
      g.feast = null; g.feastAt = time + 20000; g.upset++; m.stun = 2200;
      log('잔칫상을 모두 엎었다! 복돼지가 허탈해 주저앉는다.', 'g2'); Snd.sfx('parry');
    } else if (time >= F.eatAt) {
      left.forEach((t) => { fx.push({ type: 'dash', x0: t.x, y0: t.y, x1: m.x, y1: m.y, t: 0, d: 300 }); removeMob(t); });
      g.feast = null; g.feastAt = time + 20000; g.fat += left.length; g.eaten += left.length;
      ygHeal(m, m.mhp * 0.045 * left.length); fx.push({ type: 'heal', e: m, t: 0, d: 700 }); Snd.sfx('heal');
      log('복돼지가 잔칫상 ' + left.length + '개를 먹어 치웠다! 기운을 차리고 손이 빨라진다.', 'warn');
    } else if (!F.warned && time >= F.eatAt - 2500) { F.warned = true; log('복돼지가 군침을 삼킨다…', 'warn'); }
  }
});

window.HMRX = window.HMRX || {};
window.HMRX.yg = { BOSS: BOSS, PAT: PAT, ids: ['moonrabbit', 'dragon', 'serpent', 'horse', 'sheep', 'monkeyking', 'rooster', 'dog', 'pig'], alive: ygAlive, hazards: hazards, place: place, now: () => time };
