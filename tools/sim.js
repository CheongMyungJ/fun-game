/* 밸런스 점검용 자동 플레이. 사용법: node tools/sim.js [판 수] [맵] [난이도] */
'use strict';
require('../js/data.js');
require('../js/game.js');
const TD = globalThis.TD;

function rngFrom(seed) {
  let a = seed | 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ORDER = ['arrow', 'arrow', 'cannon', 'frost', 'arrow', 'tesla', 'poison', 'cannon', 'arrow', 'tesla', 'beacon', 'poison', 'cannon', 'frost', 'tesla', 'arrow'];

function coverage(g) {
  const pt = { x: 0, y: 0, dx: 0, dy: 0 };
  const samples = [];
  g.paths.forEach(function (p) {
    for (let d = 0.5; d < p.total; d += 0.25) { TD.Game.pathAt(p, d, pt); samples.push({ x: pt.x, y: pt.y }); }
  });
  const cells = [];
  for (let r = 0; r < TD.ROWS; r++) {
    for (let c = 0; c < TD.COLS; c++) {
      if (g.cell(c, r) !== 0) continue;
      let n = 0;
      for (const s of samples) if (Math.hypot(s.x - c - 0.5, s.y - r - 0.5) <= 2.6) n++;
      cells.push({ c, r, n });
    }
  }
  cells.sort((a, b) => b.n - a.n);
  return cells;
}

function bestCell(g, cells, type) {
  if (type === 'beacon') {
    let best = null, bn = 0;
    for (const cell of cells) {
      if (!g.canBuild(cell.c, cell.r)) continue;
      let n = 0;
      for (const t of g.towers) if (t.type !== 'beacon' && Math.hypot(t.x - cell.c - 0.5, t.y - cell.r - 0.5) <= 1.6) n++;
      if (n > bn) { bn = n; best = cell; }
    }
    return bn >= 3 ? best : null;
  }
  for (const cell of cells) if (g.canBuild(cell.c, cell.r)) return cell;
  return null;
}

function spend(g, bot) {
  for (let guard = 0; guard < 40; guard++) {
    const wantTowers = 3 + Math.floor(g.wave * 0.55);
    const nonMax = g.towers.filter(t => t.spec < 0);
    if (g.towers.length < wantTowers || !nonMax.length) {
      let type = ORDER[bot.orderIdx % ORDER.length];
      let cell = bestCell(g, bot.cells, type);
      if (!cell && type === 'beacon') { bot.orderIdx++; continue; }
      if (!cell) { if (!nonMax.length) return; } else {
        if (g.gold < g.buildCost(type)) return;
        g.build(type, cell.c, cell.r);
        bot.orderIdx++;
        continue;
      }
    }
    if (!nonMax.length) return;
    // 가장 낮은 단계부터 강화
    nonMax.sort((a, b) => a.level - b.level || a.id - b.id);
    const t = nonMax[0];
    if (g.canSpec(t)) {
      const i = bot.rng() < 0.5 ? 0 : 1;
      if (g.gold < g.specCost(t, i)) return;
      g.specialize(t, i);
    } else {
      if (g.gold < g.upgradeCost(t)) return;
      g.upgrade(t);
    }
  }
}

function useSkills(g) {
  if (g.phase !== 'wave' || !g.enemies.length) return;
  if (g.skills.meteor.cd <= 0) {
    let best = null, bn = 0;
    for (const a of g.enemies) {
      let n = a.boss ? 4 : 0;
      for (const b of g.enemies) if (Math.hypot(a.x - b.x, a.y - b.y) <= 1.5) n++;
      if (n > bn) { bn = n; best = a; }
    }
    if (best && bn >= 5) g.castMeteor(best.x, best.y);
  }
  if (g.skills.freeze.cd <= 0) {
    const danger = g.enemies.some(e => e.pathTotal - e.dist < 5);
    if (danger) g.castFreeze();
  }
}

function play(mapId, diff, seed, maxWave) {
  const g = new TD.Game({ mapId, diff, seed, silent: true });
  const bot = { rng: rngFrom(seed * 7 + 1), orderIdx: 0, cells: coverage(g) };
  const leaksByWave = {};
  const dt = 1 / 30;
  let tick = 0;
  for (;;) {
    if (g.relicOffer) g.chooseRelic(g.relicOffer[Math.floor(bot.rng() * g.relicOffer.length)]);
    if (g.phase === 'won') {
      if (maxWave > TD.MAX_WAVE) g.continueEndless(); else break;
      continue;
    }
    if (g.phase === 'over') break;
    if (g.phase === 'build') {
      if (g.wave >= maxWave) break;
      spend(g, bot);
      g.startWave();
    }
    const before = g.lives;
    g.update(dt);
    if (g.lives < before) leaksByWave[g.wave] = (leaksByWave[g.wave] || 0) + (before - g.lives);
    if (++tick % 30 === 0) { spend(g, bot); useSkills(g); }
    if (tick > 30 * 60 * 90) break;
  }
  return { won: g.phase === 'won' || g.wave >= maxWave && g.phase !== 'over', wave: g.wave, lives: g.lives, leaksByWave, earned: g.stats.earned, time: g.time, dmg: g.stats.dmg, towers: g.towers.length };
}

function main() {
  const runs = parseInt(process.argv[2] || '12', 10);
  const maps = process.argv[3] && process.argv[3] !== 'all' ? [process.argv[3]] : TD.MAPS.map(m => m.id);
  const diffs = process.argv[4] ? [process.argv[4]] : ['easy', 'normal', 'hard'];
  for (const mapId of maps) {
    for (const diff of diffs) {
      let wins = 0, waveSum = 0, livesSum = 0, timeSum = 0, earned = 0;
      const leak = {};
      const dmg = {};
      for (let i = 0; i < runs; i++) {
        const r = play(mapId, diff, 1000 + i * 37, TD.MAX_WAVE);
        if (r.won) wins++;
        waveSum += r.wave; livesSum += r.lives; timeSum += r.time; earned += r.earned;
        for (const w in r.leaksByWave) leak[w] = (leak[w] || 0) + r.leaksByWave[w];
        for (const k in r.dmg) dmg[k] = (dmg[k] || 0) + r.dmg[k];
      }
      const leakStr = Object.keys(leak).sort((a, b) => a - b).map(w => w + ':' + (leak[w] / runs).toFixed(1)).join(' ');
      const tot = Object.values(dmg).reduce((a, b) => a + b, 0) || 1;
      const dmgStr = Object.keys(dmg).map(k => k + ' ' + Math.round(dmg[k] / tot * 100) + '%').join(', ');
      console.log(`${mapId.padEnd(7)} ${diff.padEnd(6)} 승률 ${(wins / runs * 100).toFixed(0).padStart(3)}%  평균 웨이브 ${(waveSum / runs).toFixed(1)}  남은 생명 ${(livesSum / runs).toFixed(1)}  시간 ${(timeSum / runs / 60).toFixed(1)}분  수입 ${Math.round(earned / runs)}`);
      console.log(`        웨이브별 평균 누수  ${leakStr || '없음'}`);
      console.log(`        피해 비중  ${dmgStr}`);
    }
  }
}

if (require.main === module) main();
module.exports = { play };
