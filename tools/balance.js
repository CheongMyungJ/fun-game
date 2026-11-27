#!/usr/bin/env node
/* 밸런스 점검용 헤드리스 시뮬레이터.
 *   node tools/balance.js [판 수=300] [bot=smart|naive|wall|oracle] [--verbose]
 * smart : 웨이브마다 길을 보고 재배치·구매·강화를 하는 휴리스틱 봇
 * naive : 고정 진형에 무작위로 구매·강화하는 봇 (획일 전략이 통하는지 확인용)
 * wall  : 고정 진형 + smart의 구매 방식
 * oracle: smart의 구매 방식 + 여러 배치를 미리 시뮬레이션해 가장 덜 새는 배치를 고르는 탐색 (배치 실력의 상한선) */
'use strict';
const path = require('path');
for (const f of ['data', 'sim', 'run']) require(path.join('..', 'js', f + '.js'));
const RD = globalThis.RD;

const N = parseInt(process.argv[2] || '300', 10);
const BOT = process.argv[3] || 'smart';
const VERBOSE = process.argv.includes('--verbose');
// 환경 변수로 조정값 덮어쓰기: HP=0.8 ATK=0.9 BOUNTY=1.5 node tools/balance.js
if (process.env.HP) RD.TUNE.monsterHp = +process.env.HP;
if (process.env.ATK) RD.TUNE.monsterAtk = +process.env.ATK;
if (process.env.BOSS) RD.TUNE.bossHp = +process.env.BOSS;
if (process.env.BOUNTY) RD.TUNE.bounty = +process.env.BOUNTY;
if (process.env.BUDGET) { const f = RD.TUNE.waveBudget, k = +process.env.BUDGET; RD.TUNE.waveBudget = (w) => f(w) * k; }
let enrages = 0, battles = 0, battleTime = 0;

const FRONT = { guard: 3, sword: 2, lancer: 1 };
const isFront = (u) => FRONT[u.cls] > 0;
const isBlocker = (u) => u.cls === 'guard' || u.cls === 'sword';

function routeThreat(run) {
  const th = run.next.routes.map(() => 0);
  for (const g of run.next.groups) {
    const d = RD.MONSTERS[g.type];
    th[g.route] += (d.cost || 25) * g.n * (g.elite ? 4 : 1) + (g.boss ? 60 : 0);
  }
  return th;
}
function distToRoute(x, y, route) {
  let bd = Infinity;
  for (const p of route.pts) { const dd = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y); if (dd < bd) bd = dd; }
  return Math.sqrt(bd);
}
function power(u) { return RD.CLASSES[u.cls].cost * [1, 1.8, 3.2][u.lv - 1]; }

function arrange(run) {
  const cap = RD.capOf(run);
  const routes = run.next.routes, th = routeThreat(run);
  const ground = routes.map((r, i) => i).filter((i) => !routes[i].air && th[i] > 0);
  for (const u of run.units) { u.c = null; u.r = null; u.bench = null; }
  const field = run.units.slice().sort((a, b) => power(b) - power(a)).slice(0, cap);
  const cells = [];
  for (let r = RD.FIRST_ROW; r < RD.ROWS; r++) for (let c = 0; c < RD.COLS; c++) {
    if (!RD.canPlace(run, c, r)) continue;
    const x = c + 0.5, y = r + 0.5;
    const dist = routes.map((rt) => distToRoute(x, y, rt));
    let near = Infinity;
    for (const i of ground) near = Math.min(near, dist[i]);
    cells.push({ c, r, x, y, dist, near, used: false, tile: run.tiles[r][c] });
  }
  const placed = [];
  const put = (u, cell) => { u.c = cell.c; u.r = cell.r; cell.used = true; placed.push({ u, x: cell.x, y: cell.y }); };
  const best = (score) => { let bc = null, bs = -Infinity; for (const cell of cells) { if (cell.used) continue; const sc = score(cell); if (sc > bs) { bs = sc; bc = cell; } } return bc; };
  const blockers = [];

  // 1) 길마다 저지 유닛 하나씩(위협 큰 길부터), 남는 저지 유닛은 위협 대비 전력이 부족한 길에
  const assigned = routes.map(() => 0);
  const sturdy = (u) => FRONT[u.cls] ? FRONT[u.cls] * 100 + power(u) : power(u) * 0.1;
  const pool = field.slice().sort((a, b) => sturdy(b) - sturdy(a));
  const onRoute = (u, ri) => {
    const cell = best((cell) => {
      if (cell.dist[ri] > 0.55) return -1e9;
      let sc = -Math.abs(cell.y - RD.ROWS * 0.56) * 2;
      for (const i of ground) if (i !== ri && cell.dist[i] < 1.0) sc += th[i] * 0.3;
      for (const o of blockers) if (Math.hypot(o.x - cell.x, o.y - cell.y) < 1.2) sc -= 6;
      return sc;
    });
    if (cell) { put(u, cell); blockers.push({ x: cell.x, y: cell.y, p: power(u) }); assigned[ri] += power(u); }
  };
  const byThreat = ground.slice().sort((a, b) => th[b] - th[a]);
  for (const ri of byThreat) { const u = pool.find((x) => x.r == null); if (u) onRoute(u, ri); }
  for (const u of pool.filter((x) => x.r == null && isBlocker(x))) {
    if (!ground.length) break;
    let ri = ground[0], worst = -1;
    for (const i of ground) { const need = th[i] / (40 + assigned[i]); if (need > worst) { worst = need; ri = i; } }
    onRoute(u, ri);
  }
  const nearBlock = (cell, R) => { let n = 0; for (const o of blockers) if (Math.hypot(o.x - cell.x, o.y - cell.y) <= R) n += o.p; return n; };
  // 길 위 지점의 가중치: 저지 유닛 근처에서는 적이 오래 머문다
  const cover = (cell, range, air) => {
    let sc = 0;
    routes.forEach((rt, i) => {
      if (th[i] <= 0 || (rt.air && !air)) return;
      for (const p of rt.pts) {
        if (p[1] < 0 || p[1] > RD.ROWS) continue;
        if ((p[0] - cell.x) * (p[0] - cell.x) + (p[1] - cell.y) * (p[1] - cell.y) > range * range) continue;
        let wgt = 1;
        for (const o of blockers) if (Math.hypot(o.x - p[0], o.y - p[1]) < 1.0) wgt = 3;
        sc += th[i] * wgt;
      }
    });
    return sc;
  };
  const safe = (cell) => (cell.near < 0.95 ? -1e6 : 0);
  for (const u of field) {
    if (u.r != null) continue;
    const C = RD.CLASSES[u.cls];
    let cell = null;
    if (u.cls === 'lancer') {
      cell = best((cell) => (cell.near > 1.1 ? -1e6 : 0) + nearBlock(cell, 1.7) + cover(cell, 1.9, false) * 0.02 - (blockers.length ? 0 : Math.abs(cell.y - 4.8)));
    } else if (u.cls === 'archer' || u.cls === 'mage') {
      const range = C.range + (u.cls === 'archer' ? 0 : 0);
      cell = best((cell) => safe(cell) + cover(cell, range + (cell.tile === 'high' ? 1 : 0), u.cls === 'archer') * (cell.tile === 'high' ? 1.15 : 1) * (cell.tile === 'well' ? 1.25 : 1));
    } else if (u.cls === 'priest') {
      cell = best((cell) => safe(cell) + nearBlock(cell, 2.1) - Math.abs(cell.y - 5) * 0.1);
    } else if (u.cls === 'bard') {
      cell = best((cell) => { let n = 0; for (const o of placed) if (Math.max(Math.abs(o.x - cell.x), Math.abs(o.y - cell.y)) <= 1.01) n++; return safe(cell) + n * 10 + cover(cell, 3, true) * 0.001; });
    } else { // 남는 저지 유닛
      cell = best((cell) => -cell.near * 5 - Math.abs(cell.y - 5));
    }
    if (cell) put(u, cell);
  }
  let bi = 0;
  for (const u of run.units) if (u.r == null) u.bench = bi < RD.BENCH ? bi++ : null;
  for (const u of run.units.slice()) if (u.r == null && u.bench == null) RD.sell(run, u);
}

function specFor(run, u) {
  const L = run.legion;
  const m = {
    sword: L === 'horde' ? 'blademaster' : 'berserker',
    guard: 'taunt',
    archer: L === 'iron' ? 'sniper' : 'volley',
    mage: L === 'beasts' ? 'cryo' : 'pyro',
    priest: 'bishop',
    lancer: L === 'beasts' ? 'dragoon' : 'phalanx',
    bard: 'warsong',
  };
  return Math.random() < 0.8 ? m[u.cls] : RD.CLASSES[u.cls].specs[Math.floor(Math.random() * 2)];
}

function shopSmart(run) {
  let guardN = 0;
  for (let iter = 0; iter < 30; iter++) {
    const cap = RD.capOf(run);
    const n = run.units.length;
    const fronts = run.units.filter(isFront).length;
    const lanesNext = run.next.routes.filter((rt) => !rt.air).length;
    const counts = {};
    for (const u of run.units) counts[u.cls] = (counts[u.cls] || 0) + 1;
    // 구매 점수
    let best = -1, bestScore = 0;
    run.shop.offers.forEach((o, i) => {
      if (o.sold) return;
      const cost = RD.offerCost(run, o);
      if (cost > run.gold) return;
      let s = 0;
      if (o.kind === 'relic') s = 6;
      else if (n < cap + 1 && RD.freeBench(run) >= 0) {
        const c = o.cls;
        if (FRONT[c] && fronts < Math.min(lanesNext + 1, cap)) s = 10 + FRONT[c];
        else if (c === 'archer' || c === 'mage') s = 7 - (counts[c] || 0);
        else if (c === 'priest') s = n >= 3 && !counts.priest ? 8 : 1;
        else if (c === 'bard') s = n >= 5 && !counts.bard ? 6 : 0.5;
        else if (c === 'lancer') s = 5 - (counts[c] || 0);
        else s = 4 - (counts[c] || 0);
        if (o.lv === 2) s += 1.5;
        if (run.legion === 'beasts' && (c === 'archer' || c === 'mage')) s += 2;
        if ((run.legion === 'undead' || run.legion === 'iron') && c === 'mage') s += 2;
      }
      if (s > bestScore) { bestScore = s; best = i; }
    });
    // 강화 후보
    let upU = null, upCost = Infinity;
    for (const u of run.units) {
      const c = RD.upgradeCost(run, u);
      if (c != null && c <= run.gold && c < upCost) { upU = u; upCost = c; }
    }
    const capCost = RD.capCost(run);
    if (best >= 0 && bestScore >= 4) { RD.buy(run, best); continue; }
    if (n > cap && capCost != null && capCost <= run.gold) { RD.buyCap(run); continue; }
    if (upU && (n >= cap || run.gold >= upCost + 40)) { RD.upgrade(run, upU, upU.lv === 2 ? specFor(run, upU) : null); continue; }
    if (best >= 0 && bestScore > 0 && n < cap) { RD.buy(run, best); continue; }
    if (run.gateHp <= run.gateMax - 3 && !run.repaired && run.gold >= RD.TUNE.repairCost && run.gateHp <= 10) { RD.repair(run); continue; }
    if (run.gold >= 150 && RD.rerollCost(run) <= 20 && guardN++ < 3) { RD.reroll(run); continue; }
    break;
  }
}

function shopNaive(run) {
  for (let iter = 0; iter < 10; iter++) {
    const opts = [];
    run.shop.offers.forEach((o, i) => { if (!o.sold && RD.offerCost(run, o) <= run.gold && (o.kind === 'relic' || RD.freeBench(run) >= 0)) opts.push(() => RD.buy(run, i)); });
    for (const u of run.units) { const c = RD.upgradeCost(run, u); if (c != null && c <= run.gold) opts.push(() => RD.upgrade(run, u, u.lv === 2 ? RD.CLASSES[u.cls].specs[Math.floor(Math.random() * 2)] : null)); }
    const cc = RD.capCost(run);
    if (cc != null && cc <= run.gold && run.units.length > RD.capOf(run)) opts.push(() => RD.buyCap(run));
    if (!opts.length) break;
    opts[Math.floor(Math.random() * opts.length)]();
  }
}

function arrangeNaive(run) {
  // 고정 진형: 가운데부터 채우고 다시는 옮기지 않는다
  const spots = [[3, 6], [4, 6], [3, 7], [4, 7], [2, 6], [5, 6], [2, 7], [5, 7], [3, 5], [4, 5], [1, 6], [6, 6], [1, 7], [6, 7]];
  for (const u of run.units) {
    if (u.r != null) continue;
    if (RD.placedCount(run) >= RD.capOf(run)) break;
    const s = spots.find(([c, r]) => RD.canPlace(run, c, r) && !RD.unitAt(run, c, r));
    if (s) { u.c = s[0]; u.r = s[1]; u.bench = null; }
  }
}

/* 탐색형 봇: 이번 웨이브를 여러 배치로 미리 돌려 보고 가장 덜 새는 배치를 고른다 (배치 실력의 상한선 추정용) */
function evalLayout(run) {
  const gold = run.gold;
  const b = RD.createBattle(run, { headless: true });
  let guard = 0;
  while (!b.over && guard++ < 30 * 400) RD.stepBattle(b, 1 / 30);
  run.gold = gold;
  return (run.gateHp - Math.max(0, b.gateHp)) * 100 + (b.gateHp <= 0 ? 1e5 : 0) + b.t * 0.1;
}
const snapshot = (run) => run.units.map((u) => [u, u.c, u.r, u.bench]);
const restore = (snap) => { for (const [u, c, r, bench] of snap) { u.c = c; u.r = r; u.bench = bench; } };
function arrangeOracle(run, iters) {
  arrange(run);
  let best = snapshot(run), bestScore = evalLayout(run);
  const tryIt = () => { const sc = evalLayout(run); if (sc < bestScore) { bestScore = sc; best = snapshot(run); } else restore(best); };
  restore(best);
  for (let i = 0; i < iters && bestScore > 0.1 * 400; i++) {
    const placed = run.units.filter((u) => u.r != null);
    if (!placed.length) break;
    const u = placed[Math.floor(Math.random() * placed.length)];
    if (Math.random() < 0.25 && placed.length > 1) {
      const v = placed[Math.floor(Math.random() * placed.length)];
      if (v !== u) { const c = u.c, r = u.r; u.c = v.c; u.r = v.r; v.c = c; v.r = r; }
    } else {
      // 길 근처의 무작위 빈 칸으로
      for (let k = 0; k < 20; k++) {
        const c = Math.floor(Math.random() * RD.COLS), r = RD.FIRST_ROW + Math.floor(Math.random() * (RD.ROWS - RD.FIRST_ROW));
        if (!RD.canPlace(run, c, r) || RD.unitAt(run, c, r)) continue;
        u.c = c; u.r = r; break;
      }
    }
    tryIt();
  }
  restore(best);
}

function playOne(seed) {
  const rng = RD.makeRng(seed);
  const setup = RD.rollSetup(rng);
  const run = RD.newRun(setup, seed);
  while (!run.over) {
    if (BOT === 'smart') { shopSmart(run); arrange(run); }
    else if (BOT === 'oracle') { shopSmart(run); arrangeOracle(run, +(process.env.ITERS || 40)); }
    else if (BOT === 'wall') { shopSmart(run); for (const u of run.units) { u.c = null; u.r = null; u.bench = null; } arrangeNaive(run); let bi = 0; for (const u of run.units) if (u.r == null) u.bench = bi++; }
    else { shopNaive(run); arrangeNaive(run); }
    const b = RD.runBattleHeadless(run);
    if (!b) { run.over = true; break; }
    battles++; battleTime += b.t; if (b.enraged) enrages++;
    if (process.env.DEBUG_STALL && b.enraged) {
      const left = {}; for (const m of b.monsters) if (m.alive || true) left[m.type] = (left[m.type] || 0) + (m.alive ? 1 : 0);
      console.log(`STALL w${run.wave} ${run.legion} units=${run.units.filter((u) => u.r != null).map((u) => u.cls[0] + u.lv + (u.spec ? '*' : '') + '@' + u.c + ',' + u.r).join(' ')} wave=${run.next.groups.map((g) => g.type + 'x' + g.n + '@' + g.route).join(' ')} leaks=${b.leaks}`);
    }
    if (process.env.DEBUG_LOSE && b.gateHp <= 0) console.log(`LOSE w${run.wave} ${run.legion} gold=${run.gold} units=${run.units.filter((u) => u.r != null).map((u) => u.cls[0] + u.lv + (u.spec ? '*' : '') + '@' + u.c + ',' + u.r).join(' ')} wave=${run.next.groups.map((g) => g.type + 'x' + g.n + '@' + g.route + (g.elite ? 'E' : '')).join(' ')} affix=${run.next.affix} leaks=${b.leaks} t=${b.t.toFixed(0)}`);
    const res = RD.endBattle(run, b);
    if (VERBOSE) console.log(`  w${res.wave} t=${b.t.toFixed(0)}s kills=${b.kills} leaks=${b.leaks} gate=${run.gateHp} gold=${run.gold} units=${run.units.map((u) => u.cls[0] + u.lv).join(',')}`);
  }
  return { run, setup };
}

const agg = { wins: 0, waves: 0, byLegion: {}, bySquad: {}, byMap: {}, byRelic: {}, deathWave: new Array(RD.TOTAL_WAVES + 2).fill(0), gate: 0 };
const bump = (o, k, win, wave) => { o[k] = o[k] || { n: 0, w: 0, wave: 0 }; o[k].n++; o[k].w += win ? 1 : 0; o[k].wave += wave; };
for (let i = 0; i < N; i++) {
  const { run, setup } = playOne(1000 + i * 7);
  const reached = run.won ? RD.TOTAL_WAVES + 1 : run.wave;
  if (VERBOSE) console.log(`#${i} ${setup.squad}/${setup.relic}/${setup.map}/${setup.legion} → ${run.won ? 'WIN' : 'lose@' + run.wave}`);
  agg.wins += run.won ? 1 : 0; agg.waves += reached; agg.deathWave[reached]++;
  if (run.won) agg.gate += run.gateHp;
  bump(agg.byLegion, setup.legion, run.won, reached);
  bump(agg.bySquad, setup.squad, run.won, reached);
  bump(agg.byMap, setup.map, run.won, reached);
  bump(agg.byRelic, setup.relic, run.won, reached);
}
const pct = (a, b) => (b ? ((100 * a) / b).toFixed(0) + '%' : '-');
console.log(`bot=${BOT} runs=${N} win=${pct(agg.wins, N)} avgReached=${(agg.waves / N).toFixed(2)} avgGateOnWin=${agg.wins ? (agg.gate / agg.wins).toFixed(1) : '-'}`);
console.log(`평균 전투 시간 ${(battleTime / battles).toFixed(0)}s, 광란 발생 ${pct(enrages, battles)}`);
console.log('패배 웨이브 분포:', agg.deathWave.map((n, w) => (w >= 1 ? `${w > RD.TOTAL_WAVES ? 'WIN' : 'w' + w}:${n}` : '')).filter(Boolean).join(' '));
for (const [label, o] of [['legion', agg.byLegion], ['squad', agg.bySquad], ['map', agg.byMap], ['relic', agg.byRelic]]) {
  console.log(label + ': ' + Object.keys(o).sort().map((k) => `${k} ${pct(o[k].w, o[k].n)}(${(o[k].wave / o[k].n).toFixed(1)})`).join('  '));
}
