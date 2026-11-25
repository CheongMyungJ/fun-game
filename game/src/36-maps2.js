/* 해무리뎐 · 지도 2: 범바위골(범의 고을), 도깨비 굴(들어갈 때마다 바뀌는 끝없는 굴) */

MAPDEFS.beom1 = {
  name: '범바위골 사냥막', region: '범의 고을', music: 'beom', grass: GRASS.snow, water: WATER.ice, snow: true, zodiac: 2,
  rows: [
    'TTTTTTTTTTTTTTTTTTTT:TTTTTTTTTTTTTTTTTTTTTTT',
    'TTtTTT..TTT...TtT...:...TTtT....TTT..TTTtTTT',
    'TT.......T..........:.........T........TTTTT',
    'T....HHH......HHH...:....HHH..........R..TTT',
    'T....HHH......HHH...:....HHH.....t........TT',
    'T.....:........:....:.....:...............TT',
    'T..L..::::::::::::::::::::::..L......R.....T',
    'T.........N.........:..A..................TT',
    'T..FFFFFFFFFFFF.....:.....FFFFFFFF.........T',
    'T...................:......................T',
    'Tt.....R............:..........t.....R.....T',
    'T...........t.......:......................T',
    'T...................::::::::::::...........T',
    'T....R.........................:.....t.....T',
    '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~=~~~~~~~~~~~~',
    '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~=~~~~~~~~~~~~',
    'T..............................:...........T',
    'T.....t.................R......:......R....T',
    'T..............................:...........T',
    'T...R.........::::::::::::::::::...........T',
    'T.............:........................t...T',
    'T.............:.....R......................T',
    'Tt............:..................R.........T',
    'T.....R.......:............t...............T',
    'T.............:............................T',
    'T..t..........:......R.............R.......T',
    'TT............:...........................TT',
    'TTT...t.......:.......t..........t......TTTT',
    'TTTTt...TT....:..TT......TTt.....TT...TTTTTT',
    'TTTTTTTTTTTTTT:TTTTTTTTTTTTTTTTTTTTTTTTTTTTT'
  ],
  start: [20, 1], respawn: [20, 9], safe: [[1, 1, 34, 9]], inns: ['5,3'],
  portals: [
    { x: 20, y: 0, to: 'nureong1', tx: 16, ty: 28, dir: 'up' },
    { x: 14, y: 29, to: 'beom2', tx: 19, ty: 1, dir: 'down', need: 'deepwood', deny: '깊은 숲에서 곡소리가 들린다. 사냥꾼 억쇠가 아직은 들어가지 말라고 했다.' }
  ],
  npcs: [['hunter', 24, 7], ['herbwife', 7, 5], ['hunter2', 17, 7, 2]],
  spawns: [
    ['wolf', [2, 10, 18, 13], 3, 16000], ['wolf', [1, 16, 12, 27], 4, 16000], ['wolf', [16, 20, 30, 27], 3, 16000],
    ['boar', [33, 16, 42, 27], 4, 18000], ['boar', [22, 16, 30, 18], 2, 18000], ['wisp', [16, 20, 42, 27], 3, 16000]
  ],
  nodes: [[38, 5], [3, 11], [25, 22], [40, 22], [8, 26], [35, 12]],
  chests: [{ id: 'bm1', x: 41, y: 26, gold: 500, mats: { stone: 8 }, use: { jerky: 3 } }],
  looks: {}
};

MAPDEFS.beom2 = {
  name: '범바위골 깊은 숲', region: '범의 고을', music: 'beom', grass: GRASS.snow, water: WATER.ice, snow: true, shade: 0.34, zodiac: 2,
  rows: [
    'TTTTTTTTTTTTTTTTTTT:TTTTTTTTTTTTTTTTTTTT',
    'TTTTTtTTTT...TTT...:...TTTTT....TTTTTTTT',
    'TTT.......T.........:......T.......TTTTT',
    'TT....t.......R.....:..........t.....TTT',
    'T...........T.......:....T............TT',
    'T..R.....................R.....T.......T',
    'T.......T......t...........T...........T',
    'TT..........TT.......P..........R......T',
    'T....t..............TTT......t........TT',
    'T.........R........TTTTT...............T',
    'T...T.........t.....TTT.....T......t...T',
    'T......................................T',
    'TT.......T......R.........R............T',
    'T...t........T.........t.......T.......T',
    'T.....................................TT',
    'T..R......t.......T.........t..........T',
    'T...............................R......T',
    'TT.....T.....R.........T...............T',
    'T..................t..........T....t...T',
    'T....t.....T...........................T',
    'T...............R..........T...........T',
    'T.......t..............t.........R.....T',
    'TT.................T...................T',
    'T.....R......t...............t........TT',
    'T..................................J...T',
    'TT....t......T.....R.......T......::::.T',
    'TTT.......TT......TT.....TTT....TT:TTTTT',
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT:TTTTT'
  ],
  start: [19, 1],
  portals: [
    { x: 19, y: 0, to: 'beom1', tx: 14, ty: 28, dir: 'up' },
    { x: 34, y: 27, to: 'beom3', tx: 10, ty: 12, dir: 'down', need: 'tigergate', deny: '바위 너머에서 낮게 으르렁대는 소리가 난다. 아직은 때가 아니다.' }
  ],
  npcs: [],
  spawns: [
    ['wolf', [2, 2, 16, 8], 4, 16000], ['chang', [22, 2, 37, 10], 4, 20000], ['boar', [2, 11, 16, 18], 3, 18000],
    ['chang', [3, 19, 17, 25], 4, 20000], ['wolf', [20, 12, 37, 20], 4, 16000], ['chang', [20, 20, 32, 25], 2, 20000],
    ['jangsan', [24, 19, 36, 24], 1, 480000]
  ],
  nodes: [[5, 5], [30, 6], [10, 14], [33, 14], [9, 22]],
  chests: [{ id: 'bm2', x: 2, y: 24, gold: 800, mats: { stone: 10 }, gear: 'a10' }],
  looks: { '21,7': ['돌탑', ['범에게 잡혀간 이들을 위해 쌓은 돌탑이다. 돌마다 이름이 적혀 있다.']] }
};

MAPDEFS.beom3 = {
  name: '범바위', region: '범의 고을', music: 'boss', calm: 'beom', grass: GRASS.snow, snow: true, zodiac: 2,
  rows: [
    'TTTTTTTTTTTTTTTTTTTTT',
    'TRRRRRRRRRRRRRRRRRRRT',
    'TR.................RT',
    'TR.................RT',
    'TR...R.........R...RT',
    'TR.................RT',
    'TR.................RT',
    'TR.................RT',
    'TR.................RT',
    'TR...R.........R...RT',
    'TR.................RT',
    'TR.................RT',
    'TRRRRRRRR...RRRRRRRRT',
    'TTTTTTTTT:::TTTTTTTTT',
    'TTTTTTTTT:::TTTTTTTTT'
  ],
  start: [10, 12],
  portals: [{ x: 10, y: 14, to: 'beom2', tx: 34, ty: 26, dir: 'down' }, { x: 9, y: 14, to: 'beom2', tx: 34, ty: 26, dir: 'down' }, { x: 11, y: 14, to: 'beom2', tx: 34, ty: 26, dir: 'down' }],
  npcs: [], spawns: [], boss: { mob: 'tiger', x: 10, y: 4, flag: 'tiger_freed' }, looks: {}
};

/* 앞서 만든 지도에 새 길을 잇는다 */
(function () {
  const put = (d, y, x, ch) => { d.rows[y] = d.rows[y].slice(0, x) + ch + d.rows[y].slice(x + 1); };
  const n = MAPDEFS.nureong1, s = MAPDEFS.solme;
  put(n, 27, 16, ':'); put(n, 28, 16, ':'); put(n, 29, 16, ':');
  n.portals.push({ x: 16, y: 29, to: 'beom1', tx: 20, ty: 1, dir: 'down', need: 'shard2', deny: '남쪽 고갯길은 눈에 막혀 있다. 범 고을로 가는 길이라 한다.' });
  n.looks['17,26'] = ['고갯길', ['「남쪽 · 범바위골 넘는 고개」']];
  s.portals.push({ x: 22, y: 28, deep: 'in', deco: 'cave', need: 'shard1', deny: '돌무더기에 막힌 굴이다. 안쪽에서 씨름판 벌이는 소리가 난다.' });
  s.npcs.push(['gobl', 24, 27]);
})();
normMaps();

/* ----- 도깨비 굴 ----- */
const deep = { floor: 0, seed: 1 };
const DEEP_POOL = [
  [1, ['caverat', 'firewisp', 'dok']], [4, ['caverat', 'nailrat', 'firewisp']], [8, ['nailrat', 'hopper', 'muddok']],
  [13, ['muddok', 'wolf', 'hopper', 'firewisp']], [18, ['wolf', 'boar', 'chang']], [24, ['chang', 'boar', 'wolf', 'nailrat']]
];
const DEEP_ELITE = ['bigrat', 'cavelord', 'reddok', 'jangsan'];
const DEEP_GEAR = [['a1', 'h2', 'f2'], ['a3', 'a4', 'c3'], ['a5', 'h4', 'c5'], ['h5', 'a10', 'f6'], ['a8', 'c8', 'h7']];
/* 켜가 깊어질수록 같은 요괴가 세진다 */
function deepDef(def, L) {
  const dl = L - def.lv, hpK = Math.pow(1.15, dl), aK = (3 + 1.7 * L) / (3 + 1.7 * def.lv);
  const eK = (0.56 * L * L + 6) / (0.56 * def.lv * def.lv + 6), gK = (L + 3) / (def.lv + 3);
  return Object.assign({}, def, {
    lv: L, hp: Math.max(8, Math.round(def.hp * hpK)), atk: [Math.max(1, Math.round(def.atk[0] * aK)), Math.max(2, Math.round(def.atk[1] * aK))],
    def: Math.max(0, Math.round(def.def + dl * 0.35)), exp: Math.max(1, Math.round(def.exp * eK)), gold: [Math.round(def.gold[0] * gK), Math.round(def.gold[1] * gK)],
    loot: { mats: (def.loot.mats || []).concat([['token', def.elite ? 1 : 0.05]]), gear: def.loot.gear || [], mask: def.loot.mask, use: def.loot.use }
  });
}
function deepLock() {
  const left = mobs.filter((m) => !m.summoned).length;
  return left > 2 ? '널문이 꿈쩍도 않는다. 요괴를 더 물리쳐야 열린다. 남은 요괴 ' + left + '마리.' : '';
}
function genDeep(floor, seed) {
  const W = 30, H = 22, r = mulberry(seed), g = [], open = [], DV = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let y = 0; y < H; y++) g.push(new Array(W).fill('#'));
  const carve = (x, y) => { if (g[y][x] === '#') { g[y][x] = r() < 0.06 ? ',' : '.'; open.push([x, y]); } };
  let x = W >> 1, y = H >> 1, dir = 0, guard = 0;
  const goal = Math.floor(W * H * 0.34);
  carve(x, y);
  while (open.length < goal && guard++ < 20000) {
    if (r() < 0.35) dir = Math.floor(r() * 4);
    x = clamp(x + DV[dir][0], 2, W - 3); y = clamp(y + DV[dir][1], 3, H - 3);
    carve(x, y);
    if (r() < 0.3) carve(clamp(x + 1, 2, W - 3), y);
    if (r() < 0.3) carve(x, clamp(y + 1, 3, H - 3));
    if (r() < 0.02) { const q = open[Math.floor(r() * open.length)]; x = q[0]; y = q[1]; }
  }
  const bfs = (sx, sy) => {
    const d = new Map([[sy * W + sx, 0]]), q = [[sx, sy]];
    for (let i = 0; i < q.length; i++) {
      const c = q[i], dd = d.get(c[1] * W + c[0]);
      DV.forEach((v) => { const ax = c[0] + v[0], ay = c[1] + v[1]; if (g[ay][ax] !== '#' && !d.has(ay * W + ax)) { d.set(ay * W + ax, dd + 1); q.push([ax, ay]); } });
    }
    return d;
  };
  const far = (d) => { let b = null, bd = -1; open.forEach((t) => { const v = d.get(t[1] * W + t[0]); if (v > bd) { bd = v; b = t; } }); return b; };
  const a0 = open[Math.floor(r() * open.length)], st = far(bfs(a0[0], a0[1])), lad = far(bfs(st[0], st[1]));
  const dl = bfs(lad[0], lad[1]);
  let start = lad;
  DV.forEach((v) => { if (start === lad && g[lad[1] + v[1]][lad[0] + v[0]] !== '#') start = [lad[0] + v[0], lad[1] + v[1]]; });
  /* 길을 막지 않도록 꾸밈은 벽이던 칸에만 놓는다 */
  const rim = [];
  for (let yy = 2; yy < H - 1; yy++) for (let xx = 1; xx < W - 1; xx++) {
    if (g[yy][xx] !== '#') continue;
    const nb = DV.map((v) => [xx + v[0], yy + v[1]]).filter((q) => g[q[1]][q[0]] === '.' || g[q[1]][q[0]] === ',');
    if (nb.length) rim.push([xx, yy, dl.get(nb[0][1] * W + nb[0][0]) || 0]);
  }
  const takeRim = (minD) => { for (let i = 0; i < 60 && rim.length; i++) { const k = Math.floor(r() * rim.length), q = rim[k]; if (q[2] >= minD && g[q[1]][q[0]] === '#') { rim.splice(k, 1); return q; } } return null; };
  for (let i = 0; i < 6; i++) { const q = takeRim(0); if (q) g[q[1]][q[0]] = 'm'; }
  for (let i = 0; i < 2; i++) { const q = takeRim(3); if (q) g[q[1]][q[0]] = 'o'; }
  for (let i = 0; i < 2; i++) { const q = takeRim(4); if (q) g[q[1]][q[0]] = '~'; }
  const big = floor % 5 === 0, chests = [], cq = takeRim(8) || takeRim(3);
  if (cq) {
    g[cq[1]][cq[0]] = '.';
    const ch = { id: 'deep', x: cq[0], y: cq[1], gold: 15 + floor * 10 + Math.floor(r() * 20), mats: { token: big ? 4 : 1 } };
    if (r() < 0.4 || big) ch.mats.stone = big ? 3 : 1;
    if (big) ch.gear = DEEP_GEAR[Math.min(DEEP_GEAR.length - 1, floor / 5 - 1)][Math.floor(r() * 3)];
    chests.push(ch);
  }
  let pool = DEEP_POOL[0][1];
  DEEP_POOL.forEach((q) => { if (floor >= q[0]) pool = q[1]; });
  const spawns = [], spots = open.filter((t) => (dl.get(t[1] * W + t[0]) || 0) >= 7 && !(t[0] === st[0] && t[1] === st[1]));
  const n = 6 + Math.min(8, floor >> 1);
  for (let i = 0; i < n && spots.length; i++) {
    const q = spots[Math.floor(r() * spots.length)];
    spawns.push([pool[Math.floor(r() * pool.length)], [q[0] - 1, q[1] - 1, q[0] + 1, q[1] + 1], 1, 1e12]);
  }
  if (big) spawns.push([DEEP_ELITE[(floor / 5 - 1) % DEEP_ELITE.length], [st[0] - 2, st[1] - 2, st[0] + 2, st[1] + 2], 1, 1e12]);
  const L = 3 + floor, cache = {};
  return {
    id: 'deep', name: '도깨비 굴 ' + floor + '켜', region: '깊이를 모르는 굴', music: 'deep', cave: true, dark: 0.84, deep: true,
    rows: g.map((row) => row.join('')), start: start,
    portals: [{ x: lad[0], y: lad[1], to: 'solme', tx: 22, ty: 27, dir: 'up', deco: 'ladder' }, { x: st[0], y: st[1], deep: 'down', deco: 'trapdoor', lock: deepLock }],
    npcs: [], spawns: spawns, chests: chests, looks: {},
    scaleDef: (d) => cache[d.id] || (cache[d.id] = deepDef(d, d.elite ? L + 2 : L))
  };
}
function buildDeep() { MAPDEFS.deep = genDeep(deep.floor, deep.seed); delete groundCache.deep; }
