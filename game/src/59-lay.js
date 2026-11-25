/* 해무리뎐 · 고을 지형: 고을마다 뼈대가 다르다. 다랑이 언덕, 섬과 다리, 늪 미로, 넓은 벌, 오르막, 숲 구멍길, 긴 능선, 나루, 장터 */

const FIELD_SOLID = 'TtRPYJSLWOFBHAGNK~c';
function fieldKit(W, H, seed) {
  const r = mulberry(seed), g = [], keep = new Set();
  for (let y = 0; y < H; y++) { g.push([]); for (let x = 0; x < W; x++) g[y].push(x === 0 || y === 0 || x === W - 1 || y === H - 1 ? 'T' : '.'); }
  const k = { W: W, H: H, r: r, g: g, marks: {} };
  k.ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  k.ok = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1;
  k.hold = (x, y) => keep.add(y * W + x); k.held = (x, y) => keep.has(y * W + x);
  k.set = (x, y, ch, hold) => { if (k.ok(x, y)) { g[y][x] = ch; if (hold) k.hold(x, y); } };
  k.box = (x0, y0, x1, y1, ch, hold) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (ch) k.set(x, y, ch); if (hold) k.hold(x, y); } };
  /* 길: 가로 먼저, 그다음 세로. 길 양옆 한 칸에는 나무를 심지 않는다 */
  k.road = (x0, y0, x1, y1, ch) => {
    let x = x0, y = y0;
    const put = () => { if (x >= 0 && y >= 0 && x < W && y < H) { g[y][x] = ch || ':'; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) k.hold(x + dx, y + dy); } };
    put(); while (x !== x1) { x += x1 > x ? 1 : -1; put(); } while (y !== y1) { y += y1 > y ? 1 : -1; put(); }
  };
  /* 표시: 사물이나 사람이 설 자리. 둘레를 비워 둔다 */
  k.mark = (name, x, y) => { (k.marks[name] = k.marks[name] || []).push([x, y]); k.box(x - 1, y - 1, x + 1, y + 1, null, true); if (FIELD_SOLID.indexOf(g[y][x]) >= 0) g[y][x] = '.'; };
  return k;
}
function stampVillage(k, vx, vy) {
  k.box(vx - 1, vy - 1, vx + 14, vy + 7, '.', true);
  const st = (x, y, s) => { for (let i = 0; i < s.length; i++) k.set(vx + x + i, vy + y, s[i]); };
  st(1, 1, 'HHH'); st(1, 2, 'HHH'); st(7, 1, 'HHH'); st(7, 2, 'HHH'); st(12, 2, 'W');
  st(1, 4, 'L'); st(2, 4, ':::::::::'); st(11, 4, 'L'); st(5, 5, 'N'); st(9, 5, 'J'); st(10, 3, 'A');
  return { respawn: [vx + 6, vy + 5], safe: [[vx - 1, vy - 1, vx + 14, vy + 7]], inns: [(vx + 1) + ',' + (vy + 1)], spots: { chief: [vx + 3, vy + 3], shop: [vx + 9, vy + 3], rest: [vx + 12, vy + 5] } };
}
/* 마무리: 나무와 바위를 흩고, 닿지 못하는 빈터를 메우고, 약초·궤짝·꾸밈을 놓는다 */
function sealField(k, o, F) {
  const W = k.W, H = k.H, g = k.g, r = k.r, tree = () => (r() < (o.leafy == null ? 0.3 : o.leafy) ? 't' : 'T');
  for (let n = 0; n < (o.clumps == null ? 6 : o.clumps); n++) { const tx = k.ri(3, W - 4), ty = k.ri(3, H - 4); for (let y = ty - 2; y <= ty + 2; y++) for (let x = tx - 2; x <= tx + 2; x++) if (!k.held(x, y) && g[y] && g[y][x] === '.' && r() < 0.55) k.set(x, y, tree()); }
  const d0 = (o.dense == null ? 0.5 : o.dense) * 0.09;
  for (let y = 1; y < H - 1 && !o.bare; y++) for (let x = 1; x < W - 1; x++) {
    if (g[y][x] !== '.' || k.held(x, y)) continue;
    const edge = x === 1 || y === 1 || x === W - 2 || y === H - 2, q = r();
    if (edge && q < 0.55) g[y][x] = tree(); else if (q < d0) g[y][x] = tree(); else if (q < d0 + 0.014) g[y][x] = 'R'; else if (q > 0.95) g[y][x] = ',';
  }
  const DV = [[1, 0], [-1, 0], [0, 1], [0, -1]], open = (x, y) => FIELD_SOLID.indexOf(g[y][x]) < 0, dist = new Map([[F.inA[1] * W + F.inA[0], 0]]), q = [F.inA.slice()];
  const link = new Map(); (F.links || []).forEach((l) => { link.set(l[1] * W + l[0], [l[2], l[3]]); link.set(l[3] * W + l[2], [l[0], l[1]]); });
  for (let i = 0; i < q.length; i++) {
    const c = q[i], dd = dist.get(c[1] * W + c[0]), nb = DV.map((v) => [c[0] + v[0], c[1] + v[1]]), l = link.get(c[1] * W + c[0]);
    if (l) nb.push(l);
    nb.forEach((a) => { if (a[0] < 0 || a[1] < 0 || a[0] >= W || a[1] >= H || !open(a[0], a[1]) || dist.has(a[1] * W + a[0])) return; dist.set(a[1] * W + a[0], dd + 1); q.push(a); });
  }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (open(x, y) && !dist.has(y * W + x)) g[y][x] = o.fill || 'T';
  const rim = [];
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    if ('TtR'.indexOf(g[y][x]) < 0 || k.held(x, y)) continue;
    const nb = DV.map((v) => dist.get((y + v[1]) * W + x + v[0])).filter((d) => d != null);
    if (nb.length) rim.push([x, y, Math.min.apply(null, nb)]);
  }
  const take = (minD) => { for (let i = 0; i < 80 && rim.length; i++) { const n = Math.floor(r() * rim.length), c = rim[n]; if (c[2] >= minD && 'TtR'.indexOf(g[c[1]][c[0]]) >= 0) { rim.splice(n, 1); g[c[1]][c[0]] = '.'; return [c[0], c[1]]; } } return null; };
  const nodes = []; for (let i = 0; i < 6; i++) { const c = take(8); if (c) nodes.push(c); }
  const chest = take(45) || take(25) || take(8);
  for (let i = 0; i < 14 && o.props; i++) { const c = rim.length ? rim.splice(Math.floor(r() * rim.length), 1)[0] : null; if (c && 'TtR'.indexOf(g[c[1]][c[0]]) >= 0) g[c[1]][c[0]] = o.props[i % o.props.length]; }
  const free = (z) => { let n = 0; for (let y = z[1]; y <= z[3]; y++) for (let x = z[0]; x <= z[2]; x++) if (dist.has(y * W + x)) n++; return n; };
  F.zones = F.zones.filter((z) => free(z[0]) >= 8);
  for (const name in k.marks) k.marks[name].forEach((m) => { if (!dist.has(m[1] * W + m[0]) && !DV.some((v) => dist.has((m[1] + v[1]) * W + m[0] + v[0]))) console.warn('닿지 못하는 표시', o.type, name, m); });
  if (!dist.has(F.outA[1] * W + F.outA[0]) || !dist.has(F.gateA[1] * W + F.gateA[0])) console.warn('길이 끊겼다', o.type);
  return Object.assign(F, { rows: g.map((row) => row.join('')), nodes: nodes, chest: chest, marks: k.marks });
}
const LAY = {
  /* 다랑이 언덕: 벼랑 세 줄을 갈지자로 오른다. 마을은 맨 아래, 지킴이는 꼭대기 */
  terrace(o) {
    const k = fieldKit(44, 36, o.seed), V = stampVillage(k, 3, 22);
    [[20, [36, 37, 20, 21]], [13, [6, 7, 24, 25]], [6, [36, 37]]].forEach((c) => { for (let x = 1; x < 43; x++) k.set(x, c[0], c[1].indexOf(x) >= 0 ? ':' : 'c', true); });
    k.road(0, 31, 37, 31); k.road(9, 26, 9, 31); k.road(37, 31, 37, 17); k.road(43, 17, 6, 17); k.road(6, 17, 6, 10); k.road(6, 10, 37, 10); k.road(37, 10, 37, 3); k.road(37, 3, 22, 3); k.road(22, 3, 22, 0);
    k.road(20, 20, 20, 21); k.road(21, 20, 21, 19); k.road(24, 13, 24, 14); k.road(25, 13, 25, 12);
    [[10, 15], [27, 18], [12, 8], [28, 11], [30, 23], [24, 33]].forEach((q) => { for (let y = q[1]; y < q[1] + 2; y++) for (let x = q[0]; x < q[0] + 7; x++) if (!k.held(x, y) && k.g[y][x] === '.') k.set(x, y, '"'); });
    k.mark('use', 30, 15); k.mark('use', 14, 8); k.mark('use', 41, 8); k.mark('npc', 3, 9); k.mark('tale', 28, 29);
    return sealField(k, o, Object.assign(V, { inP: [0, 31], inA: [1, 31], inDir: 'right', outP: [43, 17], outA: [42, 17], outDir: 'right', gate: [22, 0], gateA: [22, 1], gateDir: 'up',
      zones: [[[19, 21, 42, 34], 0, 4], [[8, 14, 22, 19], 1, 4], [[8, 7, 21, 12], 2, 3], [[24, 14, 35, 19], 0, 3], [[23, 7, 42, 12], 1, 3]], elite: [24, 1, 42, 5] }));
  },
  /* 섬과 다리: 큰 못에 섬 넷. 지킴이는 못 한가운데 바위섬 */
  isles(o) {
    const k = fieldKit(48, 34, o.seed);
    k.box(1, 1, 46, 32, '~');
    const land = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!((x === x0 || x === x1) && (y === y0 || y === y1) && x0 > 1)) k.set(x, y, '.'); };
    land(1, 1, 16, 32); land(20, 13, 28, 23); land(22, 2, 40, 8); land(22, 27, 42, 32); land(36, 13, 46, 23); land(30, 18, 32, 20);
    const V = stampVillage(k, 2, 9);
    k.road(0, 19, 16, 19); k.road(8, 13, 8, 19); k.road(17, 19, 19, 19, '='); k.road(20, 19, 24, 19); k.road(24, 19, 24, 13); k.road(24, 12, 24, 9, '='); k.road(24, 8, 24, 5); k.road(24, 5, 38, 5); k.road(38, 5, 38, 8);
    k.road(38, 9, 38, 12, '='); k.road(38, 13, 38, 19); k.road(36, 19, 47, 19); k.road(35, 19, 33, 19, '='); k.road(32, 19, 30, 19);
    k.road(25, 19, 25, 23); k.road(25, 24, 25, 26, '='); k.road(25, 27, 25, 29); k.road(25, 29, 40, 29); k.road(40, 29, 40, 27); k.road(40, 26, 40, 24, '='); k.road(40, 23, 40, 19);
    k.set(30, 18, 'P', true); k.set(30, 20, 'P', true);
    k.mark('use', 44, 15); k.mark('use', 31, 27); k.mark('use', 32, 3);
    [[21, 14], [27, 22], [23, 7], [39, 3], [23, 28], [42, 28], [45, 21]].forEach((q) => k.mark('find', q[0], q[1]));
    k.mark('tale', 13, 21);
    return sealField(k, Object.assign({ fill: '~' }, o), Object.assign(V, { inP: [0, 19], inA: [1, 19], inDir: 'right', outP: [47, 19], outA: [46, 19], outDir: 'right', gate: [30, 19], gateA: [31, 19], gateDir: 'left',
      zones: [[[20, 13, 28, 23], 0, 4], [[22, 2, 30, 8], 1, 3], [[31, 2, 40, 8], 2, 3], [[22, 27, 31, 32], 0, 3], [[32, 27, 42, 32], 1, 3]], elite: [39, 13, 46, 23] }));
  },
  /* 늪 미로: 물과 갈대로 된 벽 사이를 헤맨다. 진흙은 발이 느려진다 */
  maze(o) {
    const k = fieldKit(42, 34, o.seed), r = k.r, CX = 10, CY = 8, cell = (cx, cy) => [1 + cx * 4, 1 + cy * 4];
    for (let y = 1; y < 33; y++) for (let x = 1; x < 41; x++) k.set(x, y, r() < 0.22 ? 't' : '~');
    const inV = (cx, cy) => cx <= 3 && cy <= 2, seen = new Set(), key = (cx, cy) => cy * CX + cx;
    const carve = (cx, cy) => { const c = cell(cx, cy), mud = r() < 0.3; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) k.set(c[0] + x, c[1] + y, mud ? 'u' : '.'); };
    const openWall = (cx, cy, dx, dy) => { const c = cell(cx, cy); for (let i = 0; i < 3; i++) k.set(dx ? c[0] + (dx > 0 ? 3 : -1) : c[0] + i, dy ? c[1] + (dy > 0 ? 3 : -1) : c[1] + i, '.'); };
    for (let cy = 0; cy < CY; cy++) for (let cx = 0; cx < CX; cx++) if (!inV(cx, cy)) carve(cx, cy);
    const stack = [[4, 2]]; seen.add(key(4, 2));
    while (stack.length) {
      const c = stack[stack.length - 1], nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map((v) => [c[0] + v[0], c[1] + v[1], v[0], v[1]]).filter((n) => n[0] >= 0 && n[1] >= 0 && n[0] < CX && n[1] < CY && !inV(n[0], n[1]) && !seen.has(key(n[0], n[1])));
      if (!nb.length) { stack.pop(); continue; }
      const n = nb[Math.floor(r() * nb.length)]; openWall(c[0], c[1], n[2], n[3]); seen.add(key(n[0], n[1])); stack.push([n[0], n[1]]);
    }
    for (let i = 0; i < 9; i++) { const cx = k.ri(0, CX - 2), cy = k.ri(3, CY - 2); openWall(cx, cy, r() < 0.5 ? 1 : 0, 0); if (r() < 0.5) openWall(cx, cy, 0, 1); }
    k.box(1, 1, 15, 11, '.'); k.box(16, 1, 16, 8, 't');
    const V = stampVillage(k, 1, 2);
    k.road(0, 11, 16, 11); k.road(7, 6, 7, 11); k.set(16, 9, '.'); k.set(16, 10, '.');
    k.road(40, 14, 41, 14); k.road(30, 32, 30, 33);
    [[8, 0], [1, 4], [5, 5], [2, 7]].forEach((c) => { const t = cell(c[0], c[1]); k.mark('use', t[0], t[1]); });
    k.mark('npc', 38, 30); k.mark('tale', 13, 9);
    return sealField(k, Object.assign({ fill: '~', clumps: 0, bare: true }, o), Object.assign(V, { inP: [0, 11], inA: [1, 11], inDir: 'right', outP: [41, 14], outA: [40, 14], outDir: 'right', gate: [30, 33], gateA: [30, 32], gateDir: 'down',
      zones: [[[17, 1, 40, 11], 0, 4], [[1, 13, 16, 24], 1, 4], [[17, 13, 39, 23], 2, 4], [[1, 25, 20, 32], 0, 3], [[21, 25, 28, 32], 1, 3]], elite: [25, 25, 35, 31] }));
  },
  /* 넓은 벌: 가릴 것 없는 들판에 마적 진 셋 */
  plain(o) {
    const k = fieldKit(60, 30, o.seed), V = stampVillage(k, 3, 3);
    k.road(0, 14, 59, 14); k.road(9, 7, 9, 14); k.road(54, 14, 54, 0);
    const camps = [[24, 4, 1], [36, 20, -1], [47, 5, 1]];
    camps.forEach((c) => {
      for (let x = c[0]; x <= c[0] + 6; x++) for (let y = c[1]; y <= c[1] + 4; y++) { const rim = x === c[0] || x === c[0] + 6 || y === c[1] || y === c[1] + 4, door = x === c[0] + 3 && y === (c[2] > 0 ? c[1] + 4 : c[1]); k.set(x, y, rim && !door ? 'F' : '.', true); }
      k.box(c[0] - 1, c[1] - 1, c[0] + 7, c[1] + 5, null, true); k.mark('use', c[0] + 3, c[1] + 2); k.set(c[0] + 1, c[1] + 1, 'K', true);
    });
    [[20, 14], [30, 24], [45, 26], [57, 18], [43, 3], [32, 2], [20, 10]].forEach((q) => k.mark('race', q[0], q[1]));
    [[26, 18], [40, 14], [50, 22], [14, 22]].forEach((q) => { for (let y = q[1]; y < q[1] + 3; y++) for (let x = q[0]; x < q[0] + 8; x++) if (!k.held(x, y) && k.g[y][x] === '.') k.set(x, y, '"'); });
    k.mark('npc', 19, 12); k.mark('tale', 28, 12);
    return sealField(k, Object.assign({ clumps: 2 }, o), Object.assign(V, { inP: [0, 14], inA: [1, 14], inDir: 'right', outP: [59, 14], outA: [58, 14], outDir: 'right', gate: [54, 0], gateA: [54, 1], gateDir: 'up', camps: camps,
      zones: [[[18, 16, 33, 28], 0, 5], [[36, 10, 46, 13], 1, 2], [[2, 17, 16, 28], 0, 4], [[44, 16, 58, 28], 1, 3], [[25, 5, 29, 7], 2, 3], [[37, 21, 41, 23], 2, 3], [[48, 6, 52, 8], 2, 3]], elite: [50, 9, 58, 13] }));
  },
  /* 오르막: 좁고 긴 산길. 턱을 다섯 번 넘고, 얼음판에서는 막힐 때까지 미끄러진다 */
  climb(o) {
    const k = fieldKit(30, 52, o.seed), V = stampVillage(k, 7, 40);
    [[37, 23], [30, 4], [23, 23], [16, 4], [9, 14]].forEach((c) => { for (let x = 1; x < 29; x++) k.set(x, c[0], x === c[1] || x === c[1] + 1 ? ':' : 'c', true); });
    k.road(0, 49, 29, 49); k.road(13, 44, 13, 49); k.road(24, 49, 24, 34); k.road(24, 34, 5, 34); k.road(5, 34, 5, 27); k.road(5, 27, 24, 27); k.road(24, 27, 24, 20); k.road(24, 20, 5, 20); k.road(5, 20, 5, 13); k.road(5, 13, 7, 13);
    k.road(15, 9, 15, 0);
    k.box(10, 24, 18, 29, 'i', true); [[13, 24], [15, 26], [12, 28], [16, 29], [11, 26], [17, 25]].forEach((q) => k.set(q[0], q[1], 'R'));
    k.box(8, 10, 20, 15, 'i', true); [[12, 13], [16, 10], [9, 11], [18, 12], [13, 15], [19, 14], [10, 14]].forEach((q) => k.set(q[0], q[1], 'R'));
    k.road(21, 13, 22, 13);
    for (let y = 31; y <= 33; y++) k.set(25, y, y === 32 ? '.' : 'F', true);
    for (let x = 25; x <= 28; x++) k.set(x, 34, 'F', true);
    k.box(26, 31, 28, 33, '.', true);
    k.mark('use', 2, 32); k.mark('use', 27, 18); k.mark('use', 26, 11);
    [[9, 32], [14, 35], [18, 32], [20, 36]].forEach((q) => k.mark('herd', q[0], q[1]));
    k.mark('npc', 22, 32); k.mark('tale', 26, 47);
    return sealField(k, o, Object.assign(V, { inP: [0, 49], inA: [1, 49], inDir: 'right', outP: [29, 49], outA: [28, 49], outDir: 'right', gate: [15, 0], gateA: [15, 1], gateDir: 'up', pen: [26, 31, 28, 33], penDoor: [25, 32], herdZone: [1, 31, 28, 36],
      zones: [[[1, 38, 5, 48], 0, 3], [[19, 24, 28, 29], 1, 3], [[1, 17, 28, 22], 2, 4], [[21, 10, 28, 15], 0, 3], [[1, 24, 9, 29], 1, 3]], elite: [1, 1, 28, 7] }));
  },
  /* 숲 구멍길: 빽빽한 숲 속 빈터 여섯. 잔나비 굴로 건너뛴다 */
  groves(o) {
    const k = fieldKit(46, 32, o.seed), r = k.r;
    for (let y = 1; y < 31; y++) for (let x = 1; x < 45; x++) k.set(x, y, r() < 0.8 ? 't' : 'T');
    const glade = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!((x === x0 || x === x1) && (y === y0 || y === y1))) k.set(x, y, '.'); };
    k.box(1, 1, 17, 12, '.'); glade(22, 2, 31, 11); glade(36, 2, 44, 11); glade(2, 17, 13, 29); glade(18, 16, 29, 29); glade(34, 16, 44, 29);
    k.box(18, 8, 21, 13, '.'); k.box(14, 21, 17, 26, '.'); k.box(40, 12, 42, 15, '.');
    const V = stampVillage(k, 2, 2);
    k.road(0, 11, 23, 11); k.road(8, 6, 8, 11); k.road(13, 24, 18, 24); k.road(41, 11, 41, 16); k.road(39, 29, 39, 31); k.road(44, 6, 45, 6);
    const links = [[30, 9, 4, 19], [27, 18, 38, 9]];
    links.forEach((l) => { k.set(l[0], l[1], 'h', true); k.set(l[2], l[3], 'h', true); k.box(l[0] - 1, l[1] - 1, l[0] + 1, l[1] + 1, null, true); k.box(l[2] - 1, l[3] - 1, l[2] + 1, l[3] + 1, null, true); });
    [[31, 3], [3, 26], [28, 26], [43, 3], [23, 3], [12, 18]].forEach((q) => k.mark('find', q[0], q[1]));
    k.mark('npc', 9, 20); k.mark('tale', 25, 5);
    return sealField(k, Object.assign({ clumps: 0 }, o), Object.assign(V, { inP: [0, 11], inA: [1, 11], inDir: 'right', outP: [45, 6], outA: [44, 6], outDir: 'right', gate: [39, 31], gateA: [39, 30], gateDir: 'down', links: links,
      zones: [[[22, 2, 31, 10], 0, 4], [[2, 17, 13, 29], 1, 4], [[18, 16, 23, 29], 2, 3], [[24, 20, 29, 29], 0, 3], [[36, 2, 44, 11], 1, 3]], elite: [34, 17, 44, 28] }));
  },
  /* 긴 능선: 벼랑 사이로 굽이치는 한 줄기 길. 종루 셋과 홰 */
  ridge(o) {
    const k = fieldKit(64, 24, o.seed);
    k.box(1, 1, 62, 22, 'c');
    const cy = (x) => (x < 19 ? 13 : 12 + Math.round(2.5 * Math.sin((x - 19) / 6.5))), hw = (x) => ((x >= 26 && x <= 28) || (x >= 42 && x <= 44) ? 1 : x >= 46 && x <= 51 ? 5 : 4);
    for (let x = 1; x < 63; x++) for (let y = cy(x) - hw(x); y <= cy(x) + hw(x); y++) k.set(x, y, '.');
    k.box(1, 3, 18, 15, '.');
    const V = stampVillage(k, 2, 4);
    for (let x = 0; x < 63; x++) k.road(x, cy(x), x + 1, cy(x + 1));
    k.road(8, 8, 8, 13);
    const spur = (x, up) => { const y0 = up ? cy(x) - hw(x) - 3 : cy(x) + hw(x) + 1; k.box(x - 1, y0, x + 1, y0 + 2, '.'); k.mark('use', x, up ? y0 : y0 + 2); };
    spur(22, true); spur(37, false); spur(54, true);
    k.mark('ward', 48, cy(48) - 3);
    for (let y = cy(58) - hw(58); y >= 0; y--) { k.g[y][58] = ':'; k.hold(58, y); k.hold(57, y); k.hold(59, y); }
    k.mark('tale', 17, 15);
    return sealField(k, Object.assign({ fill: 'c', clumps: 0 }, o), Object.assign(V, { inP: [0, 13], inA: [1, 13], inDir: 'right', outP: [63, cy(63)], outA: [62, cy(62)], outDir: 'right', gate: [58, 0], gateA: [58, 1], gateDir: 'up',
      zones: [[[19, 3, 25, 20], 0, 3], [[29, 3, 35, 20], 1, 4], [[36, 3, 41, 20], 2, 3], [[45, 3, 51, 20], 0, 3], [[52, 3, 62, 20], 1, 3]], elite: [53, 9, 62, 20] }));
  },
  /* 나루: 넓은 강이 고을을 둘로 가른다. 나룻배가 아니면 건널 수 없다 */
  harbor(o) {
    const k = fieldKit(46, 30, o.seed);
    for (let y = 0; y < 30; y++) for (let x = 20; x <= 25; x++) k.g[y][x] = '~';
    const V = stampVillage(k, 3, 3);
    k.road(0, 14, 19, 14); k.road(9, 7, 9, 14); k.road(20, 14, 20, 14, '='); k.road(25, 14, 25, 14, '='); k.road(26, 14, 45, 14); k.road(38, 14, 38, 29);
    [[14, 17], [2, 22], [10, 25], [28, 3], [36, 8], [28, 20], [40, 22]].forEach((q) => { for (let y = q[1]; y < q[1] + 3; y++) for (let x = q[0]; x < q[0] + 5; x++) if (!k.held(x, y) && k.g[y] && k.g[y][x] === '.') k.set(x, y, ';'); });
    k.mark('ghost', 4, 25); k.mark('ghost', 16, 20); k.mark('ghost', 18, 12);
    k.mark('ward', 28, 12);
    [[30, 9], [42, 4], [43, 21], [30, 26]].forEach((q) => k.mark('find', q[0], q[1]));
    k.mark('tale', 12, 16);
    return sealField(k, o, Object.assign(V, { inP: [0, 14], inA: [1, 14], inDir: 'right', outP: [45, 14], outA: [44, 14], outDir: 'right', gate: [38, 29], gateA: [38, 28], gateDir: 'down', links: [[20, 14, 25, 14]], boats: [[21, 14], [24, 14]],
      zones: [[[1, 16, 18, 28], 0, 4], [[27, 1, 44, 12], 1, 4], [[27, 16, 36, 28], 2, 3], [[40, 16, 44, 27], 0, 3], [[1, 11, 5, 13], 2, 2]], elite: [30, 20, 44, 28] }));
  },
  /* 장터: 담장 안의 골목과 가게. 요괴는 뒷골목에 숨어 있다 */
  town(o) {
    const k = fieldKit(46, 34, o.seed), V = stampVillage(k, 3, 7);
    k.road(0, 17, 45, 17); k.road(9, 11, 9, 17); k.road(26, 0, 26, 31); k.road(19, 5, 43, 5); k.road(3, 26, 43, 26); k.road(19, 5, 19, 17); k.road(34, 5, 34, 26);
    const house = (x, y) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) k.set(x + i, y + j, 'H', true); };
    [[21, 8], [21, 12], [28, 8], [30, 12], [36, 8], [40, 8], [37, 12], [21, 20], [28, 20], [29, 23], [36, 20], [40, 22]].forEach((q) => house(q[0], q[1]));
    [[24, 11, 'O'], [24, 15, 'K'], [32, 11, 'L'], [31, 15, 'O'], [41, 12, 'O'], [43, 15, 'K'], [36, 15, 'L'], [24, 19, 'L'], [21, 23, 'O'], [24, 23, 'K'], [32, 20, 'O'], [36, 23, 'K'], [43, 19, 'L'], [40, 20, 'O'], [18, 19, 'S'], [12, 19, 'K'], [5, 20, 'O'], [44, 7, 'S']].forEach((q) => k.set(q[0], q[1], q[2], true));
    k.mark('trade', 22, 16); k.mark('trade', 30, 18); k.mark('trade', 39, 16); k.mark('npc', 12, 28); k.mark('tale', 6, 19);
    return sealField(k, Object.assign({ clumps: 1 }, o), Object.assign(V, { inP: [0, 17], inA: [1, 17], inDir: 'right', outP: [45, 17], outA: [44, 17], outDir: 'right', gate: [26, 0], gateA: [26, 1], gateDir: 'up',
      zones: [[[19, 1, 33, 4], 0, 4], [[14, 27, 24, 32], 1, 4], [[2, 19, 17, 25], 2, 3], [[28, 27, 44, 32], 0, 3], [[35, 1, 44, 4], 1, 3]], elite: [36, 27, 44, 32], streets: [19, 5, 44, 26] }));
  }
};
