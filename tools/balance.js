#!/usr/bin/env node
/* 밸런스 점검용 헤드리스 시뮬레이터.
 *   node tools/balance.js [판 수=300] [bot=smart|naive] [--verbose]
 * smart: 매 웨이브 예고를 보고 재배치·구매·강화를 하는 휴리스틱 봇
 * naive: 처음 한 번만 배치하고 무작위로 구매·강화하는 봇 (획일 전략이 통하는지 확인용) */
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
if (process.env.BOUNTY) RD.TUNE.bounty = +process.env.BOUNTY;
if (process.env.BUDGET) { const f = RD.TUNE.waveBudget, k = +process.env.BUDGET; RD.TUNE.waveBudget = (w) => f(w) * k; }
let enrages = 0, battles = 0, battleTime = 0;

const FRONT = { guard: 3, sword: 2, lancer: 1 };
const isFront = (u) => FRONT[u.cls] > 0;

function laneThreat(run) {
  const th = new Array(RD.COLS).fill(0), air = new Array(RD.COLS).fill(0);
  for (const g of run.next.groups) {
    const d = RD.MONSTERS[g.type];
    const v = (d.cost || 25) * g.n * (g.elite ? 4 : 1) + (g.boss ? 60 : 0);
    if (d.flying) air[g.lane] += v; else th[g.lane] += v;
  }
  return { th, air };
}

function power(u) { return RD.CLASSES[u.cls].cost * [1, 1.8, 3.2][u.lv - 1]; }

function arrange(run) {
  const cap = RD.capOf(run);
  const { th, air } = laneThreat(run);
  for (const u of run.units) { u.c = null; u.r = null; u.bench = null; }
  const all = run.units.slice().sort((a, b) => power(b) - power(a));
  const lanes = [];
  for (let c = 0; c < RD.COLS; c++) if (th[c] > 0) lanes.push(c);
  lanes.sort((a, b) => th[b] - th[a]);

  const used = new Set();
  const occupied = new Set();
  const put = (u, c, r) => {
    // 가장 가까운 빈 배치 가능 칸을 찾는다
    const cand = [];
    for (let rr = RD.FIRST_ROW; rr < RD.ROWS; rr++) for (let cc = 0; cc < RD.COLS; cc++) {
      if (!RD.canPlace(run, cc, rr) || occupied.has(cc + ',' + rr)) continue;
      cand.push([Math.abs(cc - c) * 3 + Math.abs(rr - r), cc, rr]);
    }
    if (!cand.length) return false;
    cand.sort((a, b) => a[0] - b[0]);
    u.c = cand[0][1]; u.r = cand[0][2];
    occupied.add(u.c + ',' + u.r); used.add(u);
    return true;
  };
  let slots = cap;
  const fronts = all.filter(isFront).sort((a, b) => FRONT[b.cls] * 100 + power(b) - (FRONT[a.cls] * 100 + power(a)));
  const others = all.filter((u) => !isFront(u));
  // 1) 위협 레인마다 전열 하나
  const frontRow = 3;
  const laneFront = {};
  const assigned = {};
  for (const c of lanes) {
    if (slots <= 0) break;
    const f = fronts.find((u) => !used.has(u));
    if (!f) break;
    if (put(f, c, frontRow)) { laneFront[c] = f; assigned[c] = power(f); slots--; }
  }
  // 2) 남은 유닛을 위협 큰 레인부터 뒤에 쌓는다
  const rest = all.filter((u) => !used.has(u));
  const order = lanes.length ? lanes : [2];
  let i = 0;
  const depth = {};
  const airLanes = [];
  for (let c = 0; c < RD.COLS; c++) if (air[c] > 0) airLanes.push(c);
  for (const u of rest) {
    if (slots <= 0) break;
    let c;
    if ((u.cls === 'archer') && airLanes.length && i % 2 === 1) c = airLanes[i % airLanes.length];
    else { // 위협 대비 배치 전력이 가장 부족한 레인
      c = order[0]; let worst = -1;
      for (const l of order) { const need = th[l] / (40 + (assigned[l] || 0)); if (need > worst) { worst = need; c = l; } }
    }
    assigned[c] = (assigned[c] || 0) + power(u);
    i++;
    depth[c] = (depth[c] || 0) + 1;
    let r = frontRow + depth[c];
    if (u.cls === 'priest' || u.cls === 'bard') r = frontRow + 1;
    if (!laneFront[c] && isFront(u)) r = frontRow;
    if (put(u, c, Math.min(RD.ROWS - 1, r))) slots--;
  }
  // 나머지는 대기석
  let bi = 0;
  for (const u of run.units) if (u.r == null) u.bench = bi < RD.BENCH ? bi++ : null;
  // 대기석도 넘치면 판매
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
    const lanesNext = run.next.lanesInfo.filter((l) => l.some((e) => !RD.MONSTERS[e.type].flying)).length;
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
        if (FRONT[c] && fronts < Math.min(lanesNext, cap)) s = 10 + FRONT[c];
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
  const spots = [[2, 3], [1, 3], [3, 3], [2, 4], [1, 4], [3, 4], [0, 3], [4, 3], [2, 5], [0, 4], [4, 4], [1, 5], [3, 5]];
  for (const u of run.units) {
    if (u.r != null) continue;
    if (RD.placedCount(run) >= RD.capOf(run)) break;
    const s = spots.find(([c, r]) => RD.canPlace(run, c, r) && !RD.unitAt(run, c, r));
    if (s) { u.c = s[0]; u.r = s[1]; u.bench = null; }
  }
}

function playOne(seed) {
  const rng = RD.makeRng(seed);
  const setup = RD.rollSetup(rng);
  const run = RD.newRun(setup, seed);
  while (!run.over) {
    if (BOT === 'smart') { shopSmart(run); arrange(run); } else { shopNaive(run); arrangeNaive(run); }
    const b = RD.runBattleHeadless(run);
    if (!b) { run.over = true; break; }
    battles++; battleTime += b.t; if (b.enraged) enrages++;
    if (process.env.DEBUG_STALL && b.enraged) {
      const left = {}; for (const m of b.monsters) if (m.alive || true) left[m.type] = (left[m.type] || 0) + (m.alive ? 1 : 0);
      console.log(`STALL w${run.wave} ${run.legion} units=${run.units.filter((u) => u.r != null).map((u) => u.cls[0] + u.lv + (u.spec ? '*' : '') + '@' + u.c + ',' + u.r).join(' ')} wave=${run.next.groups.map((g) => g.type + 'x' + g.n + '@' + g.lane).join(' ')} leaks=${b.leaks}`);
    }
    if (process.env.DEBUG_LOSE && b.gateHp <= 0) console.log(`LOSE w${run.wave} ${run.legion} gold=${run.gold} units=${run.units.filter((u) => u.r != null).map((u) => u.cls[0] + u.lv + (u.spec ? '*' : '') + '@' + u.c + ',' + u.r).join(' ')} wave=${run.next.groups.map((g) => g.type + 'x' + g.n + '@' + g.lane + (g.elite ? 'E' : '')).join(' ')} affix=${run.next.affix} leaks=${b.leaks} t=${b.t.toFixed(0)}`);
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
