/* 해무리뎐 · 세계: 시간, 지도 불러오기, 사물, 엔티티, 요괴 움직임 */

/* ----- 시간: 게임 속 하루는 24분 ----- */
let clock = 8.2, dayNo = 1, time = 0;
const HOUR_PER_MS = 1 / 60000;
const SIJIN = '자축인묘진사오미신유술해', HANJA = '子丑寅卯辰巳午未申酉戌亥';
const ANIMALS = ['쥐', '소', '범', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];
function darkness(h) { if (h >= 20 || h < 4) return 1; if (h >= 17) return (h - 17) / 3; if (h < 6) return 1 - (h - 4) / 2; return 0; }
function duskiness(h) { const tri = (a, b, c) => h <= a || h >= c ? 0 : h < b ? (h - a) / (b - a) : (c - h) / (c - b); return tri(16.5, 18.5, 20.5) + tri(4, 5.2, 6.5); }
const sijin = () => Math.floor(((clock + 1) % 24) / 2);
const isNight = () => darkness(clock) > 0.5;
/* 그 고을 짐승의 시간에는 요괴가 사나워지고 귀한 것이 더 잘 나온다 */
const zodiacHour = () => CUR && CUR.zodiac === sijin();

/* ----- 저장되는 진행 ----- */
const flags = {};
const Q = { active: {}, done: {} };
const best = {};
const inv = { gear: [], mats: {}, use: { herb: 3 }, eq: { w: null, h: null, c: null, f: null, a1: null, a2: null }, masks: [], seen: {}, pin: null };
const opened = {};
const eliteDown = {};
const stats = { play: 0, kills: 0, deaths: 0 };
const settings = { autoHerb: true, diff: 1, pace: 1 };
/* 걸음 빠르기: 길손이든 요괴든 한 칸 딛는 데 걸리는 시간에 곱한다. 맨 끝이 예전 빠르기 */
const PACE = [{ n: '느긋하게', k: 1.36 }, { n: '보통', k: 1.18 }, { n: '빠르게', k: 1 }];
const pace = () => (PACE[settings.pace] || PACE[1]).k;
const tgK = () => 1 + (pace() - 1) * 0.7;          // 걸음이 느려진 만큼 요괴의 예고와 지킴이 수법도 조금 느긋하게
/* 맵기: 받는 피해, 요괴 체력, 얻는 것 */
const DIFF = [{ n: '순한맛', hurt: 0.7, hp: 0.85, gain: 1 }, { n: '보통', hurt: 1, hp: 1, gain: 1 }, { n: '매운맛', hurt: 1.35, hp: 1.3, gain: 1.2 }];
const diff = () => DIFF[settings.diff] || DIFF[1];
/* 방어는 빼는 값이 아니라 줄이는 비율이다. 같은 레벨에서 방어가 레벨만큼이면 넷에 하나쯤 덜 아프다 */
const defCut = () => (30 + 2 * p.lv) / (30 + 2 * p.lv + p.def);

/* ----- 지금 있는 지도 ----- */
let CUR = null, MAP = [], MW = 0, MH = 0;
const K = (x, y) => y * MW + x;
let solid = new Uint8Array(0), ground = [null, null];
const groundCache = {};
const objects = [], lights = [], items = [], mobs = [], npcs = [], spawns = [], hazards = [], traps = [], allies = [], shots = [], nodes = [];
const fx = [], floats = [], parts = [];
const lookAt = new Map(), portalAt = new Map(), occ = new Map();

const G_OUT = { ':': 'path', '~': 'water', '=': 'bridge', '%': 'farm', ',': 'flower', '"': 'rice', ';': 'stubble', i: 'ice', u: 'mud', c: 'cliff', h: 'hole' };
const G_CAVE = { '#': 'wall', '~': 'water', ',': 'pebble' };
function gtype(x, y) {
  const ch = MAP[clamp(y, 0, MH - 1)][clamp(x, 0, MW - 1)];
  return CUR.cave ? (G_CAVE[ch] || 'floor') : (G_OUT[ch] || 'grass');
}

let RC = ['#d2b04a', '#b08d34', '#f0dc86', '#fff1a8'];
const RICE_GOLD = RC;
function drawRice(g, ox, oy, r) {
  g.fillStyle = RC[0]; g.fillRect(ox, oy, 16, 16);
  for (let x = 0; x < 16; x += 2) {
    const h = 5 + (r() * 5 | 0), y0 = (r() * 4 | 0);
    g.fillStyle = RC[1]; g.fillRect(ox + x, oy + y0, 1, 16 - y0);
    g.fillStyle = RC[2]; g.fillRect(ox + x + (r() < 0.5 ? 0 : 1), oy + y0 + (r() * 3 | 0), 1, h > 7 ? 2 : 1);
  }
  for (let i = 0; i < 3; i++) { g.fillStyle = RC[3]; g.fillRect(ox + (r() * 15 | 0), oy + (r() * 8 | 0), 1, 1); }
}
function drawStubble(g, ox, oy, r) {
  g.fillStyle = '#b89a5a'; g.fillRect(ox, oy, 16, 16);
  for (let i = 0; i < 6; i++) { g.fillStyle = '#a58648'; g.fillRect(ox + (r() * 15 | 0), oy + (r() * 16 | 0), 2, 1); }
  for (let y = 2; y < 16; y += 5) for (let x = 2; x < 16; x += 4) {
    if (r() < 0.25) continue;
    g.fillStyle = '#8a6a2c'; g.fillRect(ox + x, oy + y, 1, 2);
    g.fillStyle = '#e0c878'; g.fillRect(ox + x, oy + y - 1, 1, 1);
  }
}
function drawCaveFloor(g, ox, oy, r, pebble) {
  g.fillStyle = '#4b4036'; g.fillRect(ox, oy, 16, 16);
  for (let i = 0; i < 6; i++) { g.fillStyle = '#3f352d'; g.fillRect(ox + (r() * 15 | 0), oy + (r() * 16 | 0), 2, 1); }
  for (let i = 0; i < 3; i++) { g.fillStyle = '#5c4f43'; g.fillRect(ox + (r() * 15 | 0), oy + (r() * 16 | 0), 2, 1); }
  if (pebble) for (let i = 0; i < 3; i++) {
    const x = ox + 2 + (r() * 11 | 0), y = oy + 3 + (r() * 10 | 0);
    g.fillStyle = '#7a6d60'; g.fillRect(x, y, 2, 2); g.fillStyle = '#9a8d7e'; g.fillRect(x, y, 1, 1); g.fillStyle = '#2e2620'; g.fillRect(x, y + 2, 2, 1);
  }
}
function drawCaveWall(g, x, y, ox, oy, r) {
  g.fillStyle = '#17131f'; g.fillRect(ox, oy, 16, 16);
  for (let i = 0; i < 4; i++) { g.fillStyle = '#221c2c'; g.fillRect(ox + (r() * 14 | 0), oy + (r() * 14 | 0), 2, 2); }
  if (y < MH - 1 && gtype(x, y + 1) !== 'wall') {
    g.fillStyle = '#5a4a3c'; g.fillRect(ox, oy + 5, 16, 11);
    g.fillStyle = '#75624e'; g.fillRect(ox, oy + 5, 16, 2);
    g.fillStyle = '#43362c'; g.fillRect(ox, oy + 10, 16, 1);
    const off = (x * 5 + y * 3) % 8;
    g.fillRect(ox + off, oy + 7, 1, 3); g.fillRect(ox + (off + 8) % 16, oy + 7, 1, 3); g.fillRect(ox + (off + 4) % 16, oy + 11, 1, 4); g.fillRect(ox + (off + 12) % 16, oy + 11, 1, 4);
    g.fillStyle = '#241d18'; g.fillRect(ox, oy + 15, 16, 1);
  }
  g.fillStyle = '#2e2639';
  if (x > 0 && gtype(x - 1, y) !== 'wall') g.fillRect(ox, oy, 1, 5);
  if (x < MW - 1 && gtype(x + 1, y) !== 'wall') g.fillRect(ox + 15, oy, 1, 5);
}
function buildGround(frame) {
  const c = cv(MW * TS, MH * TS), g = c.getContext('2d');
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const t = gtype(x, y), ox = x * TS, oy = y * TS, r = mulberry(x * 7919 + y * 104729 + 13);
    if (t === 'path') { drawPath(g, ox, oy, r); fringe(g, x, y, ox, oy, r); }
    else if (t === 'farm') { drawFarm(g, ox, oy, r); fringe(g, x, y, ox, oy, r); }
    else if (t === 'water') { if (CUR.cave) drawCaveFloor(g, ox, oy, r, false); drawWater(g, x, y, ox, oy, r, frame); }
    else if (t === 'bridge') { drawWater(g, x, y, ox, oy, r, frame); drawBridge(g, ox, oy); }
    else if (t === 'rice') drawRice(g, ox, oy, r);
    else if (t === 'ice') drawIce(g, ox, oy, r);
    else if (t === 'mud') { drawMud(g, ox, oy, r, frame); fringe(g, x, y, ox, oy, r); }
    else if (t === 'cliff') drawCliff(g, x, y, ox, oy, r);
    else if (t === 'hole') { drawGrass(g, ox, oy, r, false); drawHole(g, ox, oy); }
    else if (t === 'stubble') { drawStubble(g, ox, oy, r); fringe(g, x, y, ox, oy, r); }
    else if (t === 'wall') drawCaveWall(g, x, y, ox, oy, r);
    else if (t === 'floor' || t === 'pebble') drawCaveFloor(g, ox, oy, r, t === 'pebble');
    else drawGrass(g, ox, oy, r, t === 'flower');
  }
  return c;
}

/* ----- 사물 ----- */
function addObj(spr, x, y, ox, oy, extra) {
  const o = Object.assign({ spr: spr, px: x * TS + ox, py: (y + 1) * TS - spr.height + oy, sortY: (y + 1) * TS }, extra || {});
  objects.push(o); return o;
}
const LOOKS = {
  P: ['돌탑', ['누군가 소원을 빌며 쌓은 돌탑이다. 맨 위에 돌 하나를 살며시 올렸다.']],
  J: ['장승', ['마을 어귀를 지키는 장승이다. …방금 눈이 마주친 것 같다.'], 'travel'],
  S: ['솟대', ['장대 끝의 나무 오리가 해 뜨는 쪽을 보고 있다.']],
  W: ['우물', ['우물 속에 하늘이 동그랗게 비친다.']],
  A: ['모루', ['달궈진 쇠 냄새가 난다. 대장장이의 모루다.']],
  B: ['이정표', ['글씨가 닳아 읽을 수 없다.']],
  K: ['볏가리', ['거두다 만 볏단이 쌓여 있다.']],
  O: ['장독', ['장 익는 냄새가 난다. 뚜껑 위에 솔잎이 얹혀 있다.']],
  L: ['등불', ['누군가 밤길을 걱정해 걸어 둔 등불이다.']],
  m: ['빛버섯', ['어둠 속에서 푸르게 빛나는 버섯이다.']],
  '^': ['좁은 틈', ['벽에 좁은 틈이 나 있다. 쥐라면 지나가겠다.']]
};
function buildObjects() {
  const seen = new Set(), inns = CUR.inns || [], snow = !!CUR.snow;
  const PINES = snow ? SPR.pinesSnow : SPR.pines, LEAFS = leafSet(), HOUSE = snow ? SPR.houseSnow : SPR.house, INN = snow ? SPR.innSnow : SPR.inn;
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const ch = MAP[y][x], h = (x * 31 + y * 17) % 97, k = K(x, y);
    if (ch === '~' || ch === '#' || ch === 'c') solid[k] = 1;
    if ('TtRPYJSLWOFBHAGNKmo'.indexOf(ch) >= 0) solid[k] = 1;
    if (LOOKS[ch]) lookAt.set(k, LOOKS[ch]);
    if (ch === 'T') addObj(PINES[h % 3], x, y, -9, -1);
    else if (ch === 't') addObj(LEAFS[h % 2], x, y, -9, -1, { leaf: h % 2 });
    else if (ch === 'R') addObj(snow ? SPR.rockSnow : SPR.rock, x, y, 0, 0);
    else if (ch === 'P') addObj(SPR.tower, x, y, 0, -1);
    else if (ch === 'Y') { addObj(SPR.shrine, x, y, -21, -1); lookAt.set(k, ['서낭나무', ['오색 헝겊이 바람에 나부낀다.', '두 손을 모으자 마음이 가라앉는다.'], 'pray']); }
    else if (ch === 'J') addObj(SPR.jang, x, y, 0, -1);
    else if (ch === 'S') addObj(SPR.sotdae, x, y, 0, -1);
    else if (ch === 'L') { addObj(SPR.lantern, x, y, -1, -1); lights.push({ x: x * TS + 10, y: y * TS - 4, r: 54, glow: '255,196,96' }); }
    else if (ch === 'W') addObj(SPR.well, x, y, -1, 0);
    else if (ch === 'O' || ch === 'o') addObj(SPR.jars, x, y, -1, 0);
    else if (ch === 'F') addObj(SPR.fence, x, y, 0, 0);
    else if (ch === 'B') addObj(SPR.sign, x, y, 0, -1);
    else if (ch === 'A') addObj(SPR.anvil, x, y, 0, 0);
    else if (ch === 'K') addObj(SPR.hay, x, y, -1, 0);
    else if (ch === 'N') { addObj(SPR.board, x, y, -1, -1); lookAt.set(k, ['관아 방', [], 'board']); }
    else if (ch === 'm') { addObj(SPR.shroom, x, y, 0, 0); lights.push({ x: x * TS + 8, y: y * TS + 8, r: 40, glow: '110,230,215', always: true }); }
    else if (ch === '^') { solid[k] = 2; addObj(SPR.crack, x, y, 0, 0, { sortY: y * TS + 1 }); }
    else if ((ch === 'H' || ch === 'G') && !seen.has(k)) {
      for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) seen.add(K(x + i, y + j));
      if (ch === 'G') objects.push({ spr: SPR.store, px: x * TS - 6, py: (y + 2) * TS - 54, sortY: (y + 2) * TS });
      else {
        const set = inns.indexOf(x + ',' + y) >= 0 ? INN : HOUSE;
        objects.push({ spr: set[0], lit: set[1], px: x * TS - 6, py: (y + 2) * TS - 54, sortY: (y + 2) * TS });
        lights.push({ x: x * TS + 10, y: (y + 1) * TS + 10, r: 30, glow: '255,205,110' });
      }
    }
  }
  const looks = CUR.looks || {};
  Object.keys(looks).forEach((key) => { const q = key.split(','); lookAt.set(K(+q[0], +q[1]), looks[key]); });
  (CUR.portals || []).forEach((pt) => {
    portalAt.set(K(pt.x, pt.y), pt);
    if (pt.deco === 'trapdoor') addObj(SPR.trapdoor, pt.x, pt.y, 0, 0, { sortY: pt.y * TS + 1 });
    else if (pt.deco === 'ladder') addObj(SPR.ladder, pt.x, pt.y, 0, 0, { sortY: pt.y * TS + 1 });
    else if (pt.deco === 'gate') addObj(SPR.gate, pt.x, pt.y, 0, 0, { sortY: pt.y * TS + 1 });
    else if (pt.deco === 'cave') addObj(SPR.cave, pt.x, pt.y, -3, 2, { sortY: pt.y * TS + 1 });
    if (pt.deco) lights.push({ x: pt.x * TS + 8, y: pt.y * TS + 6, r: 26, glow: '255,225,170', always: true });
  });
  (CUR.chests || []).forEach((ch) => {
    const k = K(ch.x, ch.y);
    solid[k] = 1;
    const o = addObj(SPR.chest[opened[ch.id] ? 1 : 0], ch.x, ch.y, 0, 0);
    lookAt.set(k, ['궤짝', [], 'chest', ch, o]);
  });
  (CUR.nodes || []).forEach((q, i) => {
    const k = K(q[0], q[1]);
    solid[k] = 1;
    const n = { x: q[0], y: q[1], ready: true, t: 0, o: addObj(SPR.node[0], q[0], q[1], 0, 0) };
    nodes.push(n);
    lookAt.set(k, ['약초 풀', [], 'node', n]);
  });
  if (CUR.id === 'solme') townObjects();
}

/* ----- 엔티티 ----- */
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DIR_NAMES = ['up', 'down', 'left', 'right'];
function blocked(x, y, self) {
  if (x < 0 || y < 0 || x >= MW || y >= MH) return true;
  const s = solid[K(x, y)];
  if (s === 1 || (s === 2 && !(self === p && maskHas('crack')))) return true;
  const e = occ.get(K(x, y));
  return !!e && e !== self;
}
function ent(o) {
  const e = Object.assign({ x: 0, y: 0, fx: 0, fy: 0, sx: 0, sy: 0, dir: 'down', face: 1, moving: false, mt: 0, md: 1, step: 0, flash: 0, atkT: 0, atkDir: 'down', seed: rand() * 1000 }, o);
  e.fx = e.x; e.fy = e.y; occ.set(K(e.x, e.y), e);
  return e;
}
function place(e, x, y) { if (occ.get(K(e.x, e.y)) === e) occ.delete(K(e.x, e.y)); e.x = x; e.y = y; e.fx = x; e.fy = y; e.moving = false; occ.set(K(x, y), e); }
function startMove(e, dir, dur) {
  const d = DIRS[dir], nx = e.x + d[0], ny = e.y + d[1];
  e.dir = dir; if (d[0]) e.face = d[0];
  if (blocked(nx, ny, e)) return false;
  occ.delete(K(e.x, e.y));
  e.sx = e.x; e.sy = e.y; e.x = nx; e.y = ny; occ.set(K(nx, ny), e);
  e.moving = true; e.mt = 0; e.md = Math.round(dur * pace());
  return true;
}
function tickMove(e, dt) {
  if (!e.moving) return false;
  e.mt += dt;
  const t = Math.min(1, e.mt / e.md);
  e.fx = e.sx + (e.x - e.sx) * t; e.fy = e.sy + (e.y - e.sy) * t;
  if (t >= 1) { e.moving = false; e.step++; return true; }
  return false;
}
function inSafe(x, y) {
  const s = CUR.safe;
  if (!s) return false;
  for (const r of s) if (x >= r[0] && y >= r[1] && x <= r[2] && y <= r[3]) return true;
  return false;
}
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

const p = {
  kind: 'player', name: '길손', x: 0, y: 0, fx: 0, fy: 0, sx: 0, sy: 0, dir: 'down', face: 1, moving: false, mt: 0, md: 1, step: 0, flash: 0, atkT: 0, atkDir: 'down', seed: 0,
  lv: 1, exp: 0, hp: 60, mhp: 60, mp: 20, mmp: 20, atk: [5, 8], critP: 0.1, def: 0, atkCdMs: 400, moveMs: MOVE_MS, light: 34, gold: 0, cls: null,
  atkCd: 0, cds: {}, slots: ['stone', null, null, null], dead: false, deadT: 0, lastHit: -9999, buffs: {}, parryT: 0, combo: 0, mask: null, potion: 'herb', potCd: 0, idleT: 0,
  map: 'solme', home: 'solme'
};
const maskHas = (k) => !!(p.mask && MASKS[p.mask][k]);

function makeMob(type, x, y, sp) {
  const def = CUR && CUR.scaleDef ? CUR.scaleDef(MOBS[type]) : MOBS[type].follow ? followDef(MOBS[type]) : MOBS[type];
  const m = ent({ kind: 'mob', type: type, def: def, name: def.name, spr: SPR[def.spr], x: x, y: y, hp: Math.round(def.hp * diff().hp), mhp: Math.round(def.hp * diff().hp), home: [x, y],
    zone: sp ? sp.zone : [x - 5, y - 5, x + 5, y + 5], aggro: false, cd: 0, think: rand() * 1500, sp: sp || null, stun: 0, slow: 0, root: 0, kbT: 0, kbx: 0, kby: 0, st: {} });
  mobs.push(m);
  return m;
}
function spawnMob(sp, anywhere) {
  const z = sp.zone;
  for (let tries = 0; tries < 40; tries++) {
    const x = ri(z[0], z[2]), y = ri(z[1], z[3]);
    if (blocked(x, y) || inSafe(x, y) || portalAt.has(K(x, y)) || (!anywhere && dist({ x: x, y: y }, p) < 6)) continue;
    sp.mob = makeMob(sp.type, x, y, sp);
    return sp.mob;
  }
  return null;
}

/* ----- 지도 불러오기 ----- */
/* 막힌 칸에 서게 되는 일이 없도록, 가장 가까운 빈칸을 찾는다 */
function freeNear(x, y) {
  for (let r = 0; r <= 8; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.abs(dx) + Math.abs(dy) !== r) continue;
    const ax = x + dx, ay = y + dy;
    if (ax < 0 || ay < 0 || ax >= MW || ay >= MH || solid[K(ax, ay)] || portalAt.has(K(ax, ay))) continue;
    return [ax, ay];
  }
  return CUR.start.slice();
}
function loadMap(id, x, y, dir) {
  CUR = MAPDEFS[id]; MAP = CUR.rows; MW = MAP[0].length; MH = MAP.length;
  RC = CUR.rice || RICE_GOLD;
  if (CUR.respawn) flags['been_' + id] = 1;
  GR = CUR.seasonal ? SEASON_GRASS[season()] : CUR.grass || GRASS.green; WT = CUR.water || (CUR.cave ? WATER.cave : WATER.river);
  solid = new Uint8Array(MW * MH);
  [objects, lights, items, mobs, npcs, spawns, hazards, traps, allies, shots, nodes, fx, floats, parts].forEach((a) => { a.length = 0; });
  lookAt.clear(); portalAt.clear(); occ.clear();
  const gk = groundKey();
  if (!groundCache[gk]) groundCache[gk] = [buildGround(0), buildGround(1)];
  ground = groundCache[gk];
  buildObjects();
  if (x < 0 || y < 0 || x >= MW || y >= MH || solid[K(x, y)]) { const q = freeNear(clamp(x, 0, MW - 1), clamp(y, 0, MH - 1)); x = q[0]; y = q[1]; }
  p.map = id; p.x = x; p.y = y; p.fx = x; p.fy = y; p.moving = false; if (dir) p.dir = dir;
  occ.set(K(x, y), p);
  if (CUR.respawn) p.home = id;
  (CUR.npcs || []).forEach((q) => {
    const def = NPCS[q[0]];
    if ((def.when && !def.when()) || (q[4] === 'night' && !isNight())) return;
    npcs.push(ent({ kind: 'npc', id: q[0], name: def.name, spr: SPR[def.spr], x: q[1], y: q[2], home: q[3] ? [q[1], q[2]] : null, roam: q[3] || 0, think: 1500, only: q[4] || null }));
  });
  (CUR.spawns || []).forEach((q, i) => {
    for (let n = 0; n < q[2]; n++) {
      const o = q[4] || {}, sp = { type: q[0], zone: q[1], mob: null, timer: 0, respawn: q[3], key: id + ':' + i, night: !!(MOBS[q[0]].night || o.night), fest: o.fest == null ? null : o.fest };
      if (MOBS[q[0]].elite) { const down = eliteDown[sp.key]; if (down != null) sp.timer = Math.max(0, q[3] - (stats.play - down)); }
      spawns.push(sp);
      if (!sp.night && sp.fest == null && sp.timer <= 0) spawnMob(sp, true);
    }
  });
  (CUR.finds || []).forEach((f) => { if (Q.active[f.quest] && !inv.mats[f.mat]) items.push({ type: 'mat', mat: f.mat, amt: 1, x: f.x, y: f.y, t: 0, shine: true }); });
  if (CUR.boss) setupBoss();
  gigEnter();
  palSnap();
  Snd.setMood(moodNow());
  storyEvent('enter', id);
  hudDirty = true;
}
function moodNow() {
  if (titleOpen || !CUR) return 'title';
  if (ssi.on || yut.on || gig.mem) return 'mini';
  if (dlg.open && talkId.indexOf('t_') === 0) return 'tale';          // 옛이야기를 듣는 동안
  const m = CUR.music;
  if (CUR.boss) return mobs.some((q) => q.def.boss) ? m : CUR.id === 'yeol' && flags.ending ? 'ending' : CUR.calm || (CUR.cave ? 'cave' : 'night');          // 지킴이가 물러나면 고을의 여느 가락으로
  if (m === 'day') return isNight() ? 'solme_night' : fest() && dayNo > TERM_LEN && (dayNo - 1) % TERM_LEN === 0 ? 'fest' : 'solme';          // 명절 첫날 낮에는 풍물
  if ((m === 'nureong' || m === 'beom') && isNight()) return 'night';
  return m;
}
/* 가락은 반 숨마다 살핀다: 놀이판, 지킴이, 싸움의 열기 */
let musT = 0;
function musicTick(dt) {
  musT -= dt;
  if (musT > 0) return;
  musT = 500; Snd.setMood(moodNow());
  const boss = mobs.find((m) => m.def.boss);
  Snd.setHeat(p.dead ? 0 : boss ? (boss.rage ? 1 : 0.5) : mobs.some((m) => m.aggro && !m.def.peace) ? 1 : 0);
}

/* 지도 사이 이동: 화면이 잠깐 어두워졌다 밝아진다 */
const fade = { t: 0, d: 0, mode: null, next: null };
function travel(to, tx, ty, dir) {
  if (fade.mode) return;
  fade.mode = 'out'; fade.t = 0; fade.d = 260; fade.next = [to, tx, ty, dir];
  keys.dirs.length = 0; keys.attack = false; tapDir = null;
  Snd.sfx('door');
}
function tickFade(dt) {
  if (!fade.mode) return;
  fade.t += dt;
  if (fade.t < fade.d) return;
  if (fade.mode === 'out') {
    const n = fade.next;
    loadMap(n[0], n[1], n[2], n[3]);
    banner(CUR.name, CUR.region);
    fade.mode = 'in'; fade.t = 0; fade.d = 320;
    saveSoon();
  } else fade.mode = null;
}

/* ----- 요괴 움직임 ----- */
function stepToward(m, tx, ty, away) {
  let dx = tx - m.x, dy = ty - m.y;
  if (away) { dx = -dx; dy = -dy; }
  const hor = dx > 0 ? 'right' : 'left', ver = dy > 0 ? 'down' : 'up';
  const order = Math.abs(dx) >= Math.abs(dy) ? [hor, ver] : [ver, hor];
  const sp = m.def.speed * (m.slow > 0 ? 1.7 : 1);
  for (const d of order) {
    const v = DIRS[d], nx = m.x + v[0], ny = m.y + v[1];
    if ((d === hor && dx === 0) || (d === ver && dy === 0)) continue;
    if (inSafe(nx, ny) || portalAt.has(K(nx, ny))) continue;
    if (startMove(m, d, sp)) return true;
  }
  return false;
}
function facePlayer(m) {
  if (p.x !== m.x) m.face = p.x > m.x ? 1 : -1;
  m.dir = Math.abs(p.x - m.x) >= Math.abs(p.y - m.y) ? (p.x > m.x ? 'right' : 'left') : (p.y > m.y ? 'down' : 'up');
}
function hidden() { return maskHas('stealth') && p.idleT > 2000; }
function updateMob(m, dt) {
  m.flash = Math.max(0, m.flash - dt); m.cd -= dt; m.think -= dt; m.atkT = Math.max(0, m.atkT - dt); m.kbT = Math.max(0, m.kbT - dt);
  m.slow = Math.max(0, m.slow - dt); m.root = Math.max(0, m.root - dt);
  tickMove(m, dt); tickDot(m, dt);
  if (m.hp <= 0) return;
  if (m.stun > 0) { m.stun -= dt; return; }
  if (m.def.boss) { bossTick(m, dt); return; }
  if (m.moving) return;
  const d = dist(m, p), safe = inSafe(p.x, p.y), def = m.def, hide = hidden();
  const cowed = maskHas('fear') && !def.elite && def.lv <= p.lv - 6;
  if (!m.aggro && def.sight && !p.dead && !safe && !hide && !cowed && d <= def.sight) wake(m);
  if (m.aggro && (p.dead || d > 11 || (safe && d > 1) || hide)) m.aggro = false;
  const ai = def.ai;
  if (ai === 'herd') { herdThink(m, d); return; }
  if (ai === 'run') { runThink(m, d); return; }
  if (ai === 'still') {
    if (m.aggro && d <= 2 && m.cd <= 0 && !p.dead) {
      facePlayer(m); m.cd = def.atkCd; m.atkT = 300; m.atkDir = m.dir;
      const v = DIRS[m.dir], tiles = [];
      for (let i = -1; i <= 1; i++) for (let j = 1; j <= 2; j++) tiles.push([m.x + v[0] * j + (v[0] ? 0 : i), m.y + v[1] * j + (v[1] ? 0 : i)]);
      telegraph(tiles, Math.round(780 * tgK()), mobRoll(m));
    }
    return;
  }
  if (m.aggro) {
    if (ai === 'hex') {          // 가까이 오지 않고 발밑을 노린다
      if (m.cd <= 0 && d <= 6) {
        m.cd = def.atkCd; m.atkT = 300; facePlayer(m); m.atkDir = m.dir;
        const t = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t.push([p.x + dx, p.y + dy]);
        telegraph(t, Math.round(1000 * tgK()), Math.round(mobRoll(m) * 1.05), { chill: def.chill || 0 }); Snd.sfx('bolt');
        return;
      }
      if (d <= 2) { if (m.think <= 0 && m.root <= 0) { m.think = 200; stepToward(m, p.x, p.y, true); } return; }
      if (d <= 4) return;
    }
    if (ai === 'skirmish' && m.flee > time) { if (m.think <= 0 && m.root <= 0) { m.think = 60; stepToward(m, p.x, p.y, true); } return; }
    if (d === 1) {
      facePlayer(m);
      if (m.cd <= 0 && !p.moving) { m.cd = def.atkCd; mobAttack(m); if (ai === 'skirmish') m.flee = time + 900; }
      else if (m.cd <= 0) m.cd = 200;
      return;
    }
    if (ai === 'spit' && m.cd <= 0 && d <= 5 && (m.x === p.x || m.y === p.y) && clearLine(m, p)) {
      facePlayer(m); m.cd = def.atkCd + 500; m.atkT = 200; m.atkDir = m.dir;
      const v = DIRS[m.dir];
      shots.push({ foe: true, kind: 'mud', x: m.x * TS + 8 + v[0] * 6, y: m.y * TS + 4 + v[1] * 6, dx: v[0], dy: v[1], left: 6 * TS, tx: m.x, ty: m.y, dmg: Math.round(mobRoll(m) * 0.9), sp: 0.13, venom: def.venom || 0 });
      Snd.sfx('toss');
      return;
    }
    if (ai === 'charge' && m.cd <= 0 && d >= 2 && d <= 5 && (m.x === p.x || m.y === p.y) && clearLine(m, p)) {
      facePlayer(m); m.cd = def.atkCd + 2400; m.atkT = 200; m.atkDir = m.dir; m.root = 800;
      const dir = m.dir, L = lineTiles(m, dir, 5, false);
      telegraph(L.tiles, Math.round(800 * tgK()), Math.round(mobRoll(m) * 1.45), { after: () => { if (m.hp > 0 && mobs.indexOf(m) >= 0) { rushTo(m, dir, 5); m.stun = Math.max(m.stun, 900); Snd.sfx('thud'); } } });
      return;
    }
    if (m.root > 0) return;
    if (m.think <= 0) { m.think = 80; if (def.gust && rand() < 0.4) startMove(m, pick(DIR_NAMES), def.speed); else stepToward(m, p.x, p.y, false); }
    return;
  }
  if (m.think <= 0) {
    m.think = 700 + rand() * 1900;
    if (rand() < 0.7 && m.root <= 0) {
      const dn = pick(DIR_NAMES), v = DIRS[dn], nx = m.x + v[0], ny = m.y + v[1], z = m.zone;
      if (nx >= z[0] && nx <= z[2] && ny >= z[1] && ny <= z[3] && !inSafe(nx, ny) && !portalAt.has(K(nx, ny))) startMove(m, dn, def.speed * 1.5);
    }
  }
}
/* 줄을 따라 막히기 전까지 내달린다 */
function rushTo(m, dir, max) {
  const v = DIRS[dir]; let x = m.x, y = m.y;
  for (let i = 0; i < max; i++) { if (blocked(x + v[0], y + v[1], m) || portalAt.has(K(x + v[0], y + v[1]))) break; x += v[0]; y += v[1]; }
  if (x === m.x && y === m.y) return;
  fx.push({ type: 'dash', x0: m.x, y0: m.y, x1: x, y1: y, t: 0, d: 240 });
  place(m, x, y);
}
function wake(m) {
  if (m.aggro) return;
  m.aggro = true;
  if (m.def.ai === 'swarm') for (const o of mobs) if (o !== m && o.type === m.type && !o.aggro && dist(o, m) <= 4) o.aggro = true;
}
function clearLine(a, b) {
  const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
  let x = a.x + dx, y = a.y + dy, n = 0;
  while ((x !== b.x || y !== b.y) && n++ < 12) { if (solid[K(x, y)] === 1 && MAP[y][x] !== '~') return false; x += dx; y += dy; }
  return true;
}
function updateNpc(n, dt) {
  tickMove(n, dt);
  if (!n.home || n.moving || busy()) return;
  n.think -= dt;
  if (n.think <= 0) {
    n.think = 1200 + rand() * 2600;
    const d = pick(DIR_NAMES), v = DIRS[d], nx = n.x + v[0], ny = n.y + v[1];
    if (Math.abs(nx - n.home[0]) <= n.roam && Math.abs(ny - n.home[1]) <= n.roam && !portalAt.has(K(nx, ny))) startMove(n, d, 380);
  }
}
function updateSpawns(dt) {
  const dark = CUR.dark != null ? 0 : darkness(clock);
  for (const sp of spawns) {
    const night = sp.night;
    if (sp.fest != null && sp.fest !== termIdx()) { if (sp.mob) removeMob(sp.mob); continue; }
    if (sp.mob) { if (night && dark < 0.25) { removeMob(sp.mob); sp.timer = 0; } continue; }
    if (night && dark < 0.6) continue;
    sp.timer -= dt;
    if (sp.timer <= 0 && !spawnMob(sp, false)) sp.timer = 1500;
  }
  for (const n of nodes) if (!n.ready) { n.t -= dt; if (n.t <= 0) { n.ready = true; n.o.spr = SPR.node[0]; } }
}
function removeMob(m) {
  if (occ.get(K(m.x, m.y)) === m) occ.delete(K(m.x, m.y));
  const i = mobs.indexOf(m); if (i >= 0) mobs.splice(i, 1);
  if (m.sp) m.sp.mob = null;
  fx.push({ type: 'puff', x: m.fx * TS + 8, y: m.fy * TS + 6, t: 0, d: 340 });
}
