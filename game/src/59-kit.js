/* 해무리뎐 · 고을 틀: 들판과 싸움터를 짓고, 장비·요괴·의뢰를 한 묶음으로 올린다. 장승 길과 날씨도 여기 있다 */

/* ----- 날씨와 빛깔 ----- */
function drawWeather(w, h) {
  if (CUR.tint) { wctx.fillStyle = CUR.tint; wctx.fillRect(0, 0, w, h); }
  const k = CUR.weather || (CUR.seasonal ? { spring: 'petal', autumn: 'leaf', winter: 'snowlight' }[season()] : null);
  if (!k) return;
  const t = time, dot = (n, col, fx, fy, big) => { wctx.fillStyle = col; for (let i = 0; i < n; i++) { const x = ((fx(i) % w) + w) % w, y = ((fy(i) % h) + h) % h, s = big && i % 3 === 0 ? 2 : 1; wctx.fillRect(Math.round(x), Math.round(y), s, s); } };
  if (k === 'rain') { wctx.fillStyle = 'rgba(190,220,255,.55)'; for (let i = 0; i < 46; i++) wctx.fillRect(Math.round((((i * 97 - t * 0.1) % w) + w) % w), Math.round((i * 61 + t * 0.5) % h), 1, 5); }
  else if (k === 'snow' || k === 'snowlight') dot(k === 'snow' ? 36 : 14, 'rgba(255,255,255,.9)', (i) => i * 83 + Math.sin(t / 900 + i) * 6, (i) => i * 47 + t * 0.03 * (1 + (i % 3) * 0.4), true);
  else if (k === 'petal') dot(12, '#f7b7c8', (i) => i * 91 + t * 0.02, (i) => i * 53 + t * 0.025 + Math.sin(t / 700 + i) * 4, true);
  else if (k === 'leaf') dot(10, '#e08a3c', (i) => i * 91 + t * 0.03, (i) => i * 53 + t * 0.03 + Math.sin(t / 600 + i) * 5, true);
  else if (k === 'wind') { wctx.fillStyle = 'rgba(255,255,255,.24)'; for (let i = 0; i < 7; i++) wctx.fillRect(Math.round((i * 131 + t * 0.35) % (w + 60)) - 30, (i * 71 + 17) % h, 14 + (i % 3) * 6, 1); }
  else if (k === 'fog') { wctx.fillStyle = 'rgba(205,215,200,.09)'; for (let i = 0; i < 5; i++) wctx.fillRect(Math.round((i * 150 + t * 0.012) % (w + 160)) - 80, Math.round(i * h / 5 + Math.sin(t / 2000 + i) * 6), 120, 22); }
  else if (k === 'firefly') { for (let i = 0; i < 12; i++) { if (Math.sin(t / 400 + i * 1.7) < 0) continue; const x = (i * 89 + Math.sin(t / 1300 + i * 2) * 14 + w) % w, y = (i * 67 + Math.cos(t / 1700 + i) * 10 + h) % h; wctx.fillStyle = 'rgba(230,255,150,.9)'; wctx.fillRect(Math.round(x), Math.round(y), 1, 1); wctx.fillStyle = 'rgba(230,255,150,.25)'; wctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3); } }
}
['beom1', 'beom2', 'beom3'].forEach((k) => { MAPDEFS[k].weather = 'snow'; });

/* ----- 들판 짓기: 큰길은 서에서 동으로, 마을은 서쪽, 지킴이 문은 동쪽 위나 아래 ----- */
const FIELD_SOLID = 'TtRPYJSLWOFBHAGNK~';
function genField(o) {
  const W = 44, H = 30, r = mulberry(o.seed), g = [], ey = 14, top = o.village === 'n', vx = 4, vy = top ? 3 : 19, keep = new Set();
  for (let y = 0; y < H; y++) { g.push([]); for (let x = 0; x < W; x++) g[y].push(x === 0 || y === 0 || x === W - 1 || y === H - 1 ? 'T' : '.'); }
  const hold = (x, y) => keep.add(y * W + x), held = (x, y) => keep.has(y * W + x);
  const set = (x, y, ch) => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) g[y][x] = ch; };
  for (let x = 0; x < W; x++) { g[ey][x] = ':'; hold(x, ey); hold(x, ey - 1); hold(x, ey + 1); }
  for (let y = vy - 1; y <= vy + 7; y++) for (let x = vx - 1; x <= vx + 14; x++) hold(x, y);
  const stamp = (x, y, s) => { for (let i = 0; i < s.length; i++) set(vx + x + i, vy + y, s[i]); };
  stamp(1, 1, 'HHH'); stamp(1, 2, 'HHH'); stamp(7, 1, 'HHH'); stamp(7, 2, 'HHH'); stamp(12, 2, 'W');
  stamp(1, 4, 'L'); stamp(2, 4, ':::::::::'); stamp(11, 4, 'L'); stamp(5, 5, 'N'); stamp(9, 5, 'J'); stamp(10, 3, 'A');
  const cx = vx + 6, gx = 36, gy = o.gate === 'n' ? 0 : H - 1;
  for (let y = Math.min(vy + 4, ey); y <= Math.max(vy + 4, ey); y++) { set(cx, y, ':'); hold(cx - 1, y); hold(cx + 1, y); hold(cx, y); }
  for (let y = Math.min(gy, ey); y <= Math.max(gy, ey); y++) { g[y][gx] = ':'; hold(gx - 1, y); hold(gx + 1, y); hold(gx, y); }
  if (o.water === 'river') {
    let rx = 23 + Math.floor(r() * 4);
    for (let y = 1; y < H - 1; y++) {
      if (Math.abs(y - ey) > 2 && r() < 0.3) rx = clamp(rx + (r() < 0.5 ? -1 : 1), 21, 29);
      for (let i = 0; i < 2; i++) g[y][rx + i] = y === ey ? '=' : '~';
    }
  } else if (o.water === 'lake') {
    for (let n = 0; n < 5; n++) {
      const lx = 18 + Math.floor(r() * 22), ly = 4 + Math.floor(r() * 22), rr = 2 + Math.floor(r() * 3);
      for (let y = ly - rr; y <= ly + rr; y++) for (let x = lx - rr - 1; x <= lx + rr + 1; x++) { const dx = (x - lx) / (rr + 1), dy = (y - ly) / rr; if (dx * dx + dy * dy <= 1 && !held(x, y) && g[y] && g[y][x] === '.') set(x, y, '~'); }
    }
  }
  for (let n = 0; n < 3 && o.patch; n++) {          // 억새밭이나 갈대밭
    const px = 16 + Math.floor(r() * 20), py = 3 + Math.floor(r() * 21);
    for (let y = py; y < py + 4; y++) for (let x = px; x < px + 7; x++) if (!held(x, y) && g[y] && g[y][x] === '.') set(x, y, o.patch);
  }
  const tree = () => (r() < (o.leafy || 0.3) ? 't' : 'T');
  for (let n = 0; n < 7; n++) { const tx = 3 + Math.floor(r() * 38), ty = 3 + Math.floor(r() * 24); for (let y = ty - 2; y <= ty + 2; y++) for (let x = tx - 2; x <= tx + 2; x++) if (!held(x, y) && g[y] && g[y][x] === '.' && r() < 0.55) set(x, y, tree()); }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (g[y][x] !== '.' || held(x, y)) continue;
    const edge = x === 1 || y === 1 || x === W - 2 || y === H - 2, q = r();
    if (edge && q < 0.55) g[y][x] = tree(); else if (q < (o.dense || 0.5) * 0.09) g[y][x] = tree(); else if (q < (o.dense || 0.5) * 0.09 + 0.014) g[y][x] = 'R'; else if (q > 0.95) g[y][x] = ',';
  }
  /* 닿지 못하는 빈터는 나무로 메운다 */
  const DV = [[1, 0], [-1, 0], [0, 1], [0, -1]], open = (x, y) => FIELD_SOLID.indexOf(g[y][x]) < 0, dist = new Map([[ey * W + 1, 0]]), q = [[1, ey]];
  for (let i = 0; i < q.length; i++) { const c = q[i], dd = dist.get(c[1] * W + c[0]); DV.forEach((v) => { const ax = c[0] + v[0], ay = c[1] + v[1]; if (ax < 1 || ay < 0 || ax >= W || ay >= H || !open(ax, ay) || dist.has(ay * W + ax)) return; dist.set(ay * W + ax, dd + 1); q.push([ax, ay]); }); }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (open(x, y) && !dist.has(y * W + x)) g[y][x] = 'T';
  /* 약초와 궤짝은 길을 막지 않게 나무가 섰던 칸에 */
  const rim = [];
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    if ('TtR'.indexOf(g[y][x]) < 0 || held(x, y)) continue;
    const nb = DV.map((v) => dist.get((y + v[1]) * W + x + v[0])).filter((d) => d != null);
    if (nb.length) rim.push([x, y, Math.min.apply(null, nb)]);
  }
  const take = (minD) => { for (let i = 0; i < 80 && rim.length; i++) { const k = Math.floor(r() * rim.length), c = rim[k]; if (c[2] >= minD && 'TtR'.indexOf(g[c[1]][c[0]]) >= 0) { rim.splice(k, 1); g[c[1]][c[0]] = '.'; return [c[0], c[1]]; } } return null; };
  const nodes = []; for (let i = 0; i < 6; i++) { const c = take(8); if (c) nodes.push(c); }
  const chest = take(45) || take(25) || take(8);
  /* 요괴 자리: 마을을 뺀 다섯 구역 */
  const cells = [[15, 2, 29, 11], [30, 2, 42, 11], [15, 17, 29, 27], [30, 17, 42, 27], top ? [2, 17, 14, 27] : [2, 2, 14, 11]];
  const free = (z) => { let n = 0; for (let y = z[1]; y <= z[3]; y++) for (let x = z[0]; x <= z[2]; x++) if (dist.has(y * W + x) && !held(x, y)) n++; return n; };
  const zones = cells.filter((z) => free(z) >= 24);
  const ez = o.gate === 'n' ? [30, 2, 42, 9] : [30, 19, 42, 27];
  for (let i = 0; i < 14 && o.props; i++) { const c = rim.length ? rim.splice(Math.floor(r() * rim.length), 1)[0] : null; if (c && 'TtR'.indexOf(g[c[1]][c[0]]) >= 0) g[c[1]][c[0]] = o.props[i % o.props.length]; }
  return { rows: g.map((row) => row.join('')), start: [1, ey], ey: ey, respawn: [vx + 6, vy + 5], safe: [[vx - 1, vy - 1, vx + 14, vy + 7]], inns: [(vx + 1) + ',' + (vy + 1)],
    spots: { chief: [vx + 3, vy + 3], shop: [vx + 9, vy + 3], rest: [vx + 12, vy + 5] }, gate: [gx, gy], zones: zones, elite: ez, nodes: nodes, chest: chest };
}
function genArena(wall, pillar) {
  const rows = ['TTTTTTTTTTTTTTTTTTTTT', 'TWWWWWWWWWWWWWWWWWWWT'];
  for (let y = 2; y < 12; y++) rows.push('TW' + (y === 4 || y === 9 ? '...P.........P...' : '.................') + 'WT');
  rows.push('TWWWWWWWW...WWWWWWWWT', 'TTTTTTTTT:::TTTTTTTTT', 'TTTTTTTTT:::TTTTTTTTT');
  return rows.map((s, y) => (y === 0 || y > 12 ? s : s.replace(/W/g, wall).replace(/P/g, pillar)));
}

/* ----- 요괴의 구실: 같은 레벨이라도 구실에 따라 몸과 손이 다르다 ----- */
const ROLE = {
  melee: { hp: 1, atk: 1, speed: 280, atkCd: 1150, sight: 5 }, swarm: { hp: 0.8, atk: 0.85, speed: 210, atkCd: 950, sight: 4, ai: 'swarm' },
  tank: { hp: 1.5, atk: 1.1, speed: 340, atkCd: 1400, sight: 4 }, spit: { hp: 0.85, atk: 1, speed: 320, atkCd: 1400, sight: 6, ai: 'spit' },
  charge: { hp: 1.25, atk: 1.15, speed: 300, atkCd: 1300, sight: 4, ai: 'charge' }, skirmish: { hp: 0.8, atk: 1, speed: 190, atkCd: 1000, sight: 5, ai: 'skirmish' },
  hex: { hp: 0.8, atk: 1.1, speed: 330, atkCd: 2800, sight: 6, ai: 'hex' }, boom: { hp: 0.7, atk: 1.1, speed: 330, atkCd: 1500, sight: 5, ai: 'boom', x: { float: true, glow: '150,100,200' } }
};
const REGIONS = [];
const FIELD_PROPS = { dal: 'PPS', mir: 'OOL', gur: 'PO', bar: 'KKKS', gum: 'PPS', jae: 'OOK', sae: 'SSL', kka: 'LLLP', bok: 'KKOOL' };
function region(R) {
  REGIONS.push(R);
  const n = R.n, lv = R.lv, id = R.id, C = R.col, base = 4 * n - 4, Wn = (i) => 'W' + (base + i), line = '#1c1728';
  const KW = [1.9, 2, 2.15, 2.35], WB = { sword: '칼', bow: '활', bell: '방울', stick: '채' };
  /* 무기 네 단계 */
  Object.keys(WTYPES).forEach((wt) => KW.forEach((k, i) => {
    const l = lv + i * 2, st = { atk: Math.round(l * k) }, tint = [i === 3 ? '#fff1a8' : C[0], C[1], i >= 2 ? C[2] : '#ad7842'], sw = WTYPES[wt].swap(tint);
    if (i >= 2) st.crit = 3 + i;
    gear(wt + (base + i), 'w', R.wpre[i] + ' ' + WB[wt], i, l, st, { wt: wt, cls: WTYPES[wt].cls, price: i ? undefined : Math.round(lv * lv * 9.4), ico: [wt, sw], hand: sw, blade: [WOODS.T, tint[0], '#ffffff'] });
  }));
  /* 옷가지와 노리개 */
  const A = R.armor, hid = 'h' + n, cid = 'c' + n, fid = 'f' + n, aid = 'a' + n, cloth = (a, b, c, d) => ({ w: a, W: b, b: c, B: d });
  gear(hid + 'a', 'h', A.h[0], 0, lv, { hp: Math.round(lv * 3.25), def: Math.round(lv / 5.5) }, { price: Math.round(lv * lv * 6), ico: ['hat', { t: C[1], T: C[2], r: '#412a1e' }] });
  gear(hid + 'b', 'h', A.h[1], 1, lv + 1, { hp: Math.round((lv + 1) * 3.75), def: Math.round(lv / 5.5) + 1 }, { set: id, ico: ['hat', { t: C[0], T: C[1], r: C[2] }] });
  gear(cid + 'a', 'c', A.c[0], 0, lv, { hp: Math.round(lv * 5.25), def: Math.round(lv / 4.2) }, { price: Math.round(lv * lv * 8), ico: ['jeogori', { w: C[1], W: C[2], b: '#412a1e', r: '#f4efe3' }, true], swap: cloth(C[1], C[2], '#412a1e', '#2a1f1a') });
  gear(cid + 'b', 'c', A.c[1], 1, lv + 2, { hp: Math.round((lv + 2) * 5.8), def: Math.round(lv / 4.2) + 1 }, { set: id, ico: ['vest', { e: C[0], E: C[1] }], swap: cloth(C[0], C[1], C[2], '#2a1f1a') });
  gear(cid + 'c', 'c', A.c[2], 2, lv + 4, { hp: Math.round((lv + 4) * 6.4), def: Math.round(lv / 4.2) + 2, mp: lv }, { ico: ['jeogori', { w: '#ffffff', W: C[0], b: C[2], r: C[2] }], swap: cloth('#ffffff', C[0], C[2], C[1]) });
  gear(fid + 'a', 'f', A.f[0], 0, lv, { hp: Math.round(lv * 1.5), mv: 7 }, { price: Math.round(lv * lv * 5), ico: ['shoe', { t: C[1], T: C[2] }] });
  gear(fid + 'b', 'f', A.f[1], 1, lv + 2, { hp: Math.round((lv + 2) * 1.9), mv: 9 }, { set: id, ico: ['shoe', { t: C[0], T: C[1] }] });
  gear(aid + 'a', 'a', A.a[0], 1, lv + 1, { atk: Math.round(lv / 6), def: Math.round(lv / 9) }, { ico: ['tooth', { w: C[0], W: C[1], r: C[2], R: C[2] }] });
  gear(aid + 'b', 'a', A.a[1], 2, lv + 2, { mp: lv + 6, crit: 5 }, { ico: ['ring', { y: C[0], Y: C[1] }] });
  gear(aid + 'c', 'a', A.a[2], 3, lv + 6, { atk: Math.round(lv / 3.5), crit: 8, hp: Math.round(lv * 2.3) }, { ico: ['ember', { A: C[1], a: C[0], w: '#ffffff' }] });
  SETS[id] = { name: A.set, 2: { atk: Math.round(lv / 5.5) }, 3: { crit: 6, hp: Math.round(lv * 2.5) }, txt: ['둘: 공격+' + Math.round(lv / 5.5), '셋: 급소+6%, 체력+' + Math.round(lv * 2.5)] };
  /* 재료: 요괴 셋, 이름난 요괴, 지킴이 */
  const M = R.mats.map((q, i) => { const mid = id + (i < 3 ? i + 1 : i === 3 ? 'e' : 'b'); MATS[mid] = { name: q[0], ico: mid }; SPR.mat[mid] = outline(mkf(MAT_ROWS[q[1]], q[2]), line); return mid; });
  /* 요괴 */
  const set3 = [hid + 'b', cid + 'b', fid + 'b'], stat = (L, role, k) => Object.assign({ lv: L, hp: Math.round(17 * L * role.hp * (k ? 5 : 1)), atk: [Math.round(1.3 * L * role.atk * (k ? 1.35 : 1)), Math.round(1.75 * L * role.atk * (k ? 1.35 : 1))],
    def: Math.round(L / 3), exp: Math.round((0.45 * L * L + 5) * (k ? 5.5 : 1)), gold: [L * (k ? 6 : 1), Math.round(L * 1.6 * (k ? 6 : 1))], speed: role.speed, atkCd: role.atkCd, sight: role.sight + (k ? 1 : 0), ai: role.ai }, role.x || {});
  R.mobs.forEach((q, i) => {
    const L = lv + i + (i === 2 ? 1 : 0);
    MOBS[q.id] = Object.assign({ id: q.id, name: q.name, spr: q.spr, h: q.h || 14, col: q.col || [C[0], C[1], '#ffffff'], lore: q.lore,
      loot: { mats: [[M[i], 0.4], ['stone', 0.1]], gear: [[set3[i], 0.006], [Wn(1), 0.005]].concat(i === 2 ? [[aid + 'a', 0.006]] : []), use: [['jerky', 0.06]] } }, stat(L, ROLE[q.role]), q.x || {});
  });
  const E = R.elite, B = R.boss, mobIds = R.mobs.map((q) => q.id);
  MOBS[E.id] = Object.assign({ id: E.id, name: E.name, spr: E.spr, h: E.h || 28, big: true, elite: true, col: [C[0], C[1], '#ffffff'], lore: E.lore,
    loot: { mats: [[M[3], 1], [M[2], 1], ['stone', 1]], gear: [[Wn(2), 0.06], [cid + 'c', 0.05], [aid + 'b', 0.06], [Wn(1), 0.3]] } }, stat(lv + 4, ROLE[E.role || 'melee'], true), E.x || {});
  const BL = lv + 6;
  MOBS[B.id] = { id: B.id, name: B.name, spr: B.spr, lv: BL, hp: 500 * BL, atk: [Math.round(2.1 * BL), Math.round(2.7 * BL)], def: Math.round(BL / 2.5), exp: Math.round((0.45 * BL * BL + 5) * 20), gold: [BL * 40, BL * 55],
    speed: 250, atkCd: 1100, sight: 99, h: B.h || 28, big: true, boss: B.id, col: [C[0], C[2], '#ffffff'], lore: B.lore,
    loot: { mats: [[M[4], 1], [M[3], 1], ['stone', 1]], gear: [[Wn(3), 0.08], [aid + 'c', 0.08], [Wn(2), 0.15], [cid + 'c', 0.12], [Wn(1), 0.5]] } };
  BOSS[B.id] = bossOf({ calls: [[0.68, B.call || mobIds[0], 3, B.callLine], [0.4, B.call || mobIds[0], 3, B.callLine]], rageAt: 0.35, rageLine: B.rageLine, cycle: B.cycle });
  MASKS[B.id] = B.mask; BOSSTXT[B.id] = B.txt;
  NPCS[B.id + 'N'] = { name: B.free, spr: B.spr + 'Free' }; TALK[B.id + 'N'] = (npc) => rematch(npc, B.id);
  /* 만들기와 가게 */
  const g2 = lv * lv * 2, N = R.npcs, sid = N.shop[0];
  [[hid + 'b', { [M[0]]: 20 }, 1], [cid + 'b', { [M[1]]: 30 }, 1.4], [fid + 'b', { [M[0]]: 18 }, 0.9], [aid + 'a', { [M[2]]: 25 }, 1.2], [Wn(1), { [M[1]]: 30, stone: 8 }, 2.4],
    [Wn(2), { [M[3]]: 3, [M[2]]: 40 }, 5], [cid + 'c', { [M[3]]: 2, [M[2]]: 30 }, 4.4], [Wn(3), { [M[4]]: 5, [M[3]]: 5 }, 12]].forEach((q) => RECIPES.push({ at: sid, base: q[0], need: q[1], gold: Math.round(g2 * q[2] / 50) * 50 }));
  SHOPS[sid] = { gear: [Wn(0), hid + 'a', cid + 'a', fid + 'a'], use: ['herb', 'rice', 'jerky', 'tonic'] };
  /* 지도 */
  R.field.props = FIELD_PROPS[id];
  const F = genField(R.field), f1 = id + '1', f2 = id + '2', T = R.theme, up = R.field.gate === 'n';
  MAPDEFS[f1] = Object.assign({ id: f1, name: R.name, region: R.sub, zodiac: R.zodiac, rows: F.rows, start: F.start, respawn: F.respawn, safe: F.safe, inns: F.inns,
    portals: [{ x: 0, y: F.ey, to: R.from.map, tx: R.from.bx, ty: R.from.by, dir: 'left' },
      { x: F.gate[0], y: F.gate[1], to: f2, tx: 10, ty: 12, dir: up ? 'up' : 'down', need: 'bossgate' + n, deny: R.gateDeny }],
    npcs: [[N.chief[0], F.spots.chief[0], F.spots.chief[1]], [sid, F.spots.shop[0], F.spots.shop[1]], [N.rest[0], F.spots.rest[0], F.spots.rest[1]]],
    spawns: F.zones.map((z, i) => [mobIds[[0, 1, 2, 0, 1][i]], z, [4, 3, 3, 4, 3][i], 17000]).concat([[E.id, F.elite, 1, 480000]]),
    nodes: F.nodes, chests: F.chest ? [{ id: f1, x: F.chest[0], y: F.chest[1], gold: lv * 40, mats: { stone: 10 }, gear: aid + 'a' }] : [], looks: {} }, T);
  MAPDEFS[f2] = Object.assign({ id: f2, name: R.arena, region: R.sub, zodiac: R.zodiac, rows: genArena(R.wall || 'R', R.pillar || 'R'), start: [10, 12],
    portals: [9, 10, 11].map((x) => ({ x: x, y: 14, to: f1, tx: F.gate[0], ty: F.gate[1] + (up ? 1 : -1), dir: up ? 'down' : 'up' })),
    npcs: [], spawns: [], boss: { mob: B.id, x: 10, y: 4, flag: B.id + '_freed' }, looks: {} }, T, { music: 'boss' });
  const P = MAPDEFS[R.from.map];
  P.rows[R.from.y] = P.rows[R.from.y].slice(0, R.from.x) + ':' + P.rows[R.from.y].slice(R.from.x + 1);
  P.portals.push({ x: R.from.x, y: R.from.y, to: f1, tx: 1, ty: F.ey, dir: 'right', need: 'shard' + (n - 1), deny: R.deny });
  /* 사람들 */
  const rest = () => { p.hp = p.mhp; p.mp = p.mmp; hudDirty = true; fx.push({ type: 'heal', e: p, t: 0, d: 600 }); Snd.sfx('heal'); log('한숨 돌리고 기운이 가득 찼다.', 'loot'); };
  NPCS[N.chief[0]] = { name: N.chief[1], spr: N.chief[2] }; NPCS[sid] = { name: N.shop[1], spr: N.shop[2] }; NPCS[N.rest[0]] = { name: N.rest[1], spr: N.rest[2] };
  TALK[N.chief[0]] = (npc) => say(npc.name, [pick(R.tips)]);
  TALK[sid] = (npc) => say(npc.name, [N.shop[3]], () => openShop(sid));
  TALK[N.rest[0]] = (npc) => choose(npc.name, N.rest[3], [{ t: '쉬어 간다 (기운을 다 채운다)', f: rest }, { t: '괜찮습니다', f: null }]);
  /* 의뢰 다섯과 곁의뢰 하나 */
  const Qs = R.q, ne = needExp(lv), chief = N.chief[0], qid = (k) => 'm' + n + k, where = R.name;
  QUESTS[qid('a')] = { name: Qs.a.name, main: true, giver: R.prev[0], after: R.prev[1], offer: Qs.a.offer,
    steps: [{ talk: chief, t: N.chief[1] + ' 만나기', where: Qs.a.where, lines: Qs.a.lines }], reward: { exp: Math.round(ne * 0.1) } };
  [['b', 0, 10, 0.45, 2.3], ['c', 1, 10, 0.55, 3]].forEach((q) => {
    const S = Qs[q[0]], mob = R.mobs[S.mob == null ? q[1] : S.mob];
    QUESTS[qid(q[0])] = { name: S.name, main: true, giver: chief, after: qid(q[0] === 'b' ? 'a' : 'b'), offer: S.offer,
      steps: [{ kill: mob.id, n: S.n || q[2], t: mob.name + ' 물리치기', where: where }], back: chief, done: S.done, reward: { exp: Math.round(ne * q[3]), gold: Math.round(lv * lv * q[4]), mats: { stone: 5 } } };
  });
  QUESTS[qid('d')] = { name: Qs.d.name, main: true, giver: chief, after: qid('c'), offer: Qs.d.offer, steps: [{ kill: E.id, n: 1, t: E.name + ' 잡기', where: where + ' 동쪽 끝' }], back: chief,
    done: Qs.d.done, onDone: () => setFlag('bossgate' + n), reward: { exp: Math.round(ne * 0.8), gold: Math.round(lv * lv * 4.5), mats: { stone: 8 } } };
  QUESTS[qid('e')] = { name: Qs.e.name, main: true, giver: chief, after: qid('d'), offer: Qs.e.offer, steps: [{ flag: B.id + '_freed', t: B.name + ' 되돌리기', where: R.arena }], back: chief,
    done: Qs.e.done, onDone: () => { setFlag('shard' + n); if (R.after) R.after(); }, reward: { exp: Math.round(ne * 1.5), gold: Math.round(lv * lv * 11) } };
  QUESTS['s' + n + 'x'] = { name: Qs.s.name, giver: N.rest[0], after: qid('a'), offer: Qs.s.offer, steps: [{ have: M[2], n: 15, t: MATS[M[2]].name + ' 모으기', where: R.mobs[2].name }], back: N.rest[0], take: true,
    done: Qs.s.done, reward: { exp: Math.round(ne * 0.4), gold: Math.round(lv * lv * 2), mats: { stone: 8 } } };
  ['a', 'b', 'c', 'd', 'e'].forEach((k) => QUEST_ORDER.push(qid(k))); QUEST_ORDER.push('s' + n + 'x');
  DEEP_POOL.push([lv - 3, mobIds]); DEEP_ELITE.push(E.id); DEEP_GEAR.push(set3);
}

/* ----- 장승 길: 한 번 본 마을의 장승끼리는 길이 이어진다 ----- */
const townList = () => Object.keys(MAPDEFS).filter((k) => MAPDEFS[k].respawn && flags['been_' + k]);
function travelMenu(look) {
  if (townList().length < 2) { say(look[0], look[1].concat(['장승끼리는 길이 이어져 있다고 한다. 다른 마을의 장승을 보고 오면 길이 열릴 것이다.'])); return; }
  if (time - p.lastHit < 5000) { say(look[0], ['싸우는 중에는 장승이 길을 열어 주지 않는다.']); return; }
  openWin('travel', 0);
}
function rowsTravel() {
  const rows = [{ text: '장승이 눈을 끔벅인다. 가 본 마을의 장승 앞으로 데려다준다.' }];
  townList().forEach((k) => {
    const d = MAPDEFS[k], here = CUR.id === k;
    rows.push({ title: d.name, sub: d.region + (here ? ' · 지금 있는 곳' : ''), g: here ? 1 : 0, acts: [{ label: '가기', dis: here, act: () => { closeWin(); travel(k, d.respawn[0], d.respawn[1], 'down'); } }], on: here });
  });
  return rows;
}
(function () {
  const put = (id, x, y, ch) => { const d = MAPDEFS[id]; d.rows[y] = d.rows[y].slice(0, x) + ch + d.rows[y].slice(x + 1); };
  put('nureong1', 26, 9, 'J'); put('beom1', 12, 7, 'J');
})();

/* ----- 몸에 붙는 탈: 독 ----- */
function poisonPlayer(dmg, ms) {
  if (p.dead) return;
  if (!(p.poison > 0)) log('독이 퍼진다! 약초나 탕약을 먹으면 풀린다.', 'warn');
  p.poison = Math.max(p.poison || 0, ms); p.poisonDmg = Math.max(1, dmg); p.poisonT = 0;
}
function updateStatus(dt) {
  if (p.chill > 0) p.chill -= dt;
  if (!(p.poison > 0) || p.dead) return;
  p.poison -= dt; p.poisonT += dt;
  if (p.poisonT < 1000) return;
  p.poisonT = 0;
  const d = Math.min(p.poisonDmg, Math.max(0, Math.round(p.hp) - 1));
  if (d > 0) { p.hp -= d; p.lastHit = time; hudDirty = true; floatText(p.fx * TS + 8, p.fy * TS - 14, '-' + d, '#9fe08f'); }
}
function venomMob(m, raw) {
  if (m.def.boss && m.dot > 0) return;
  m.dot = 3000; m.dotT = 0; m.dotDmg = Math.max(1, Math.round(raw * 0.12));
}
function tickDot(m, dt) {
  if (!(m.dot > 0)) return;
  m.dot -= dt; m.dotT += dt;
  if (m.dotT < 600) return;
  m.dotT = 0; m.hp -= m.dotDmg;
  floatText(m.fx * TS + 8, m.fy * TS - 6, m.dotDmg, '#9fe08f');
  if (m.hp <= 0) killMob(m);
}

/* ----- 새 수법 ----- */
PAT.lanes = function (m, fast) {          // 여러 갈래로 휩쓴다: 가로줄 셋이 차례로 터진다
  const ys = [p.y, p.y + (rand() < 0.5 ? -2 : 2), p.y + (rand() < 0.5 ? -1 : 1)];
  m.busy = 1900 * fast; Snd.sfx('gong');
  ys.forEach((y, i) => { const t = []; for (let x = 1; x < MW - 1; x++) t.push([x, y]); telegraph(t, (800 + i * 520) * fast, Math.round(mobRoll(m) * 1.35), i === 2 ? { after: () => { shake = 200; shakeAmp = 3; Snd.sfx('thud'); } } : null); });
  return 3700 * fast;
};
PAT.rain = function (m, fast) {          // 벼락비: 세 차례에 걸쳐 길손 둘레에 떨어진다
  m.busy = 1700 * fast; Snd.sfx('gong');
  for (let w = 0; w < 3; w++) { const t = [[p.x, p.y]]; for (let i = 0; i < 6; i++) t.push([p.x + ri(-3, 3), p.y + ri(-3, 3)]); telegraph(t, (700 + w * 480) * fast, Math.round(mobRoll(m) * 1.25)); }
  return 3300 * fast;
};
PAT.pools = function (m, fast) {          // 독 웅덩이: 같은 자리가 세 번 터진다
  const t = [[p.x, p.y]];
  for (let i = 0; i < 8; i++) t.push([p.x + ri(-3, 3), p.y + ri(-3, 3)]);
  m.busy = 600; m.atkT = 300; m.atkDir = m.dir; Snd.sfx('toss');
  for (let w = 0; w < 3; w++) telegraph(t, (900 + w * 700) * fast, Math.round(mobRoll(m) * 1.05));
  return 3600 * fast;
};
