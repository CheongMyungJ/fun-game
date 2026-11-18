/* 밸런스 점검용 자동 플레이.
   사용법: node tools/sim.js [판 수] [맵|all] [난이도|all] [빌드|all] [최대 웨이브]
   빌드는 봇이 탑을 짓는 순서로, 한 가지 방식만 통하는지 여러 방식이 통하는지 비교하는 데 씁니다.
   최대 웨이브를 25보다 크게 주면 무한 모드까지 이어서 돌리고, 웨이브별로 탑과 유성이 준 피해 비중과
   제한시간을 넘겨 다음 웨이브가 겹쳐 온 횟수를 보여 줍니다. */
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

const BUILDS = {
  balanced: ['arrow', 'cannon', 'frost', 'arrow', 'tesla', 'poison', 'trap', 'cannon', 'gust', 'arrow', 'tesla', 'beacon', 'mine', 'poison', 'trap', 'cannon', 'frost', 'tesla'],
  cannon: ['cannon', 'cannon', 'arrow', 'cannon', 'frost', 'cannon', 'cannon', 'arrow', 'cannon', 'cannon', 'frost', 'cannon', 'beacon', 'cannon', 'cannon'],
  arrow: ['arrow', 'arrow', 'arrow', 'frost', 'arrow', 'arrow', 'beacon', 'arrow', 'arrow', 'arrow', 'frost', 'arrow', 'arrow', 'arrow'],
  magic: ['frost', 'tesla', 'poison', 'tesla', 'frost', 'poison', 'tesla', 'beacon', 'tesla', 'poison', 'frost', 'tesla', 'poison', 'tesla'],
  phys: ['arrow', 'arrow', 'cannon', 'arrow', 'trap', 'cannon', 'arrow', 'beacon', 'trap', 'arrow', 'cannon', 'arrow', 'trap', 'arrow', 'cannon'],
  trapper: ['arrow', 'trap', 'trap', 'frost', 'trap', 'poison', 'trap', 'tesla', 'trap', 'arrow', 'trap', 'gust', 'trap', 'tesla', 'trap', 'poison'],
  eco: ['arrow', 'mine', 'cannon', 'mine', 'frost', 'arrow', 'mine', 'tesla', 'poison', 'cannon', 'mine', 'tesla', 'arrow', 'trap', 'beacon', 'poison'],
  wind: ['arrow', 'gust', 'cannon', 'tesla', 'gust', 'cannon', 'frost', 'poison', 'arrow', 'gust', 'tesla', 'cannon', 'beacon', 'poison'],
  tesla: ['tesla', 'arrow', 'tesla', 'frost', 'tesla', 'tesla', 'arrow', 'tesla', 'beacon', 'tesla', 'tesla', 'frost', 'tesla'],
  poison: ['poison', 'arrow', 'poison', 'frost', 'poison', 'poison', 'arrow', 'poison', 'beacon', 'poison', 'poison', 'frost', 'poison'],
  frost: ['frost', 'arrow', 'frost', 'cannon', 'frost', 'arrow', 'frost', 'cannon', 'frost', 'tesla', 'frost', 'arrow', 'frost'],
};

function analyse(g) {
  const pt = { x: 0, y: 0, dx: 0, dy: 0 };
  const samples = [];
  g.paths.forEach(function (p) {
    for (let d = 0.5; d < p.total; d += 0.25) { TD.Game.pathAt(p, d, pt); samples.push({ x: pt.x, y: pt.y }); }
  });
  const land = [], road = [];
  for (let r = 0; r < TD.ROWS; r++) {
    for (let c = 0; c < TD.COLS; c++) {
      const kind = g.cell(c, r);
      if (kind === 0) {
        let n = 0;
        for (const s of samples) if (Math.hypot(s.x - c - 0.5, s.y - r - 0.5) <= 2.6) n++;
        land.push({ c, r, n });
      } else if (kind === 1) {
        road.push({ c, r });
      }
    }
  }
  land.sort((a, b) => b.n - a.n);
  return { land, road };
}

function pickCell(g, bot, type) {
  if (type === 'beacon') {
    let best = null, bn = 0;
    for (const cell of bot.land) {
      if (!g.canBuild(cell.c, cell.r, type)) continue;
      let n = 0;
      for (const t of g.towers) if (t.type !== 'beacon' && t.type !== 'mine' && Math.hypot(t.x - cell.c - 0.5, t.y - cell.r - 0.5) <= 1.6) n++;
      if (n > bn) { bn = n; best = cell; }
    }
    return bn >= 3 ? best : null;
  }
  if (type === 'trap') {
    // 다른 탑이 많이 겨누는 길 칸부터
    let best = null, bn = -1;
    for (const cell of bot.road) {
      if (!g.canBuild(cell.c, cell.r, type)) continue;
      let n = 0;
      for (const t of g.towers) if (t.type !== 'trap' && t.type !== 'mine' && Math.hypot(t.x - cell.c - 0.5, t.y - cell.r - 0.5) <= 2.4) n++;
      if (n > bn) { bn = n; best = cell; }
    }
    return best;
  }
  if (type === 'mine') {
    for (let i = bot.land.length - 1; i >= 0; i--) if (g.canBuild(bot.land[i].c, bot.land[i].r, type)) return bot.land[i];
    return null;
  }
  for (const cell of bot.land) if (g.canBuild(cell.c, cell.r, type)) return cell;
  return null;
}

function spend(g, bot) {
  for (let guard = 0; guard < 40; guard++) {
    const wantTowers = 3 + Math.floor(g.wave * 0.55);
    const nonMax = g.towers.filter(t => t.spec < 0);
    if (g.towers.length < wantTowers || !nonMax.length) {
      const type = bot.order[bot.orderIdx % bot.order.length];
      const cell = pickCell(g, bot, type);
      if (!cell) {
        bot.skips++;
        if (bot.skips > bot.order.length) { if (!nonMax.length) return; } else { bot.orderIdx++; continue; }
      } else {
        if (g.gold < g.buildCost(type)) return;
        g.build(type, cell.c, cell.r);
        bot.orderIdx++;
        bot.skips = 0;
        continue;
      }
    }
    if (!nonMax.length) return;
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

// 남는 골드로 확률 강화: 가장 활약한 탑부터. 본편에서는 하락 위험이 없는 단계까지만, 무한 모드에서는 끝까지.
function gamble(g, bot) {
  const reserve = 120 + g.wave * 12;
  const cap = g.endless ? TD.PLUS.max : TD.PLUS.dropFrom;
  for (let guard = 0; guard < (g.endless ? 30 : 6); guard++) {
    if (g.gold < reserve) return;
    const cand = g.towers.filter(t => t.type !== 'mine' && t.type !== 'gust' && t.plus < cap)
      .sort((a, b) => b.dmgDealt - a.dmgDealt)[0];
    if (!cand) return;
    const info = g.plusInfo(cand);
    if (!info || g.gold - info.cost < reserve * 0.5) return;
    g.enhance(cand);
  }
}

// 고장 난 탑은 골드가 되면 바로 고친다
function fix(g) {
  for (const t of g.towers) if (t.broken && g.gold >= g.repairCost(t)) g.repair(t);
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
  if (g.skills.freeze.cd <= 0 && g.enemies.some(e => e.pathTotal - e.dist < 5)) g.castFreeze();
}

function play(mapId, diff, seed, maxWave, build, opts) {
  opts = Object.assign({}, opts || {});
  const noPlus = !!opts.noPlus, noFix = !!opts.noFix;
  delete opts.noPlus;
  delete opts.noFix;
  const g = new TD.Game(Object.assign({ mapId, diff, seed, silent: true }, opts));
  const a = analyse(g);
  const bot = { rng: rngFrom(seed * 7 + 1), orderIdx: 0, skips: 0, order: BUILDS[build || 'balanced'], land: a.land, road: a.road, noPlus: noPlus, noFix: noFix };
  const leaksByWave = {};
  const leakTypes = {};
  const share = {};   // 웨이브별 피해: 탑 / 유성 / 그 밖(유물의 연쇄 폭발 등)
  const rush = {};    // 제한시간을 넘긴 웨이브
  const origRush = g.rushWave;
  g.rushWave = function () { const w = this.wave; const r = origRush.call(this); if (r) rush[w] = 1; return r; };
  const dt = 1 / 30;
  let tick = 0;
  const origLeak = g.leak;
  g.leak = function (en) { leakTypes[en.type] = (leakTypes[en.type] || 0) + 1; return origLeak.call(this, en); };
  const origDamage = g.damage;
  g.damage = function (en, amount, o) {
    const d = origDamage.call(this, en, amount, o);
    const s = share[this.wave] || (share[this.wave] = { tower: 0, meteor: 0, other: 0 });
    if (o && o.kind === 'meteor') s.meteor += d; else if (o && o.src) s.tower += d; else s.other += d;
    return d;
  };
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
    if (++tick % 30 === 0) { if (!bot.noFix) fix(g); spend(g, bot); if (!bot.noPlus) gamble(g, bot); useSkills(g); }
    if (tick > 30 * 60 * (maxWave > TD.MAX_WAVE ? 600 : 120)) break;
  }
  return { share: share, rush: rush, broken: g.stats.broken || 0, brokenBy: g.stats.brokenBy || {}, won: g.phase === 'won' || (g.wave >= maxWave && g.phase !== 'over'), wave: g.wave, lives: g.lives, leaksByWave, leakTypes, earned: g.stats.earned, time: g.time, dmg: g.stats.dmg, towers: g.towers.length, stalled: tick > 30 * 60 * (maxWave > TD.MAX_WAVE ? 600 : 120) };
}

function summarize(mapId, diff, build, runs, maxWave) {
  maxWave = maxWave || TD.MAX_WAVE;
  let wins = 0, waveSum = 0, livesSum = 0, timeSum = 0, stalled = 0;
  const leak = {}, dmg = {}, types = {}, share = {}, rush = {}, reached = [];
  for (let i = 0; i < runs; i++) {
    const r = play(mapId, diff, 1000 + i * 37, maxWave, build);
    if (r.won) wins++;
    if (r.stalled) stalled++;
    reached.push(r.wave);
    waveSum += r.wave; livesSum += r.lives; timeSum += r.time;
    for (const w in r.leaksByWave) leak[w] = (leak[w] || 0) + r.leaksByWave[w];
    for (const k in r.dmg) dmg[k] = (dmg[k] || 0) + r.dmg[k];
    for (const k in r.leakTypes) types[k] = (types[k] || 0) + r.leakTypes[k];
    for (const w in r.share) {
      const s = share[w] || (share[w] = { tower: 0, meteor: 0, other: 0, runs: 0 });
      s.tower += r.share[w].tower; s.meteor += r.share[w].meteor; s.other += r.share[w].other; s.runs++;
    }
    for (const w in r.rush) rush[w] = (rush[w] || 0) + 1;
  }
  reached.sort((a, b) => a - b);
  return { wins, runs, wave: waveSum / runs, lives: livesSum / runs, time: timeSum / runs / 60, leak, dmg, types, stalled, share, rush, reached };
}

function main() {
  const runs = parseInt(process.argv[2] || '12', 10);
  const pick = (arg, all) => (arg && arg !== 'all' ? [arg] : all);
  const maps = pick(process.argv[3], TD.MAPS.map(m => m.id));
  const diffs = pick(process.argv[4], ['easy', 'normal', 'hard']);
  const builds = process.argv[5] === 'all' ? Object.keys(BUILDS) : [process.argv[5] || 'balanced'];
  const maxWave = parseInt(process.argv[6] || String(TD.MAX_WAVE), 10);
  const endless = maxWave > TD.MAX_WAVE;
  for (const mapId of maps) {
    for (const diff of diffs) {
      for (const build of builds) {
        const s = summarize(mapId, diff, build, runs, maxWave);
        const leakStr = Object.keys(s.leak).sort((a, b) => a - b).map(w => w + ':' + (s.leak[w] / runs).toFixed(1)).join(' ');
        const tot = Object.values(s.dmg).reduce((a, b) => a + b, 0) || 1;
        const dmgStr = Object.keys(s.dmg).sort((a, b) => s.dmg[b] - s.dmg[a]).map(k => k + ' ' + Math.round(s.dmg[k] / tot * 100) + '%').join(', ');
        const typeStr = Object.keys(s.types).sort((a, b) => s.types[b] - s.types[a]).map(k => k + ' ' + (s.types[k] / runs).toFixed(1)).join(', ');
        console.log(`${mapId.padEnd(7)} ${diff.padEnd(6)} ${build.padEnd(9)} 승률 ${(s.wins / runs * 100).toFixed(0).padStart(3)}%  평균 웨이브 ${s.wave.toFixed(1)}  남은 생명 ${s.lives.toFixed(1)}  시간 ${s.time.toFixed(1)}분${s.stalled ? '  (시간 초과 ' + s.stalled + ')' : ''}`);
        console.log(`        웨이브별 누수  ${leakStr || '없음'}`);
        console.log(`        새어 나간 적  ${typeStr || '없음'}`);
        console.log(`        피해 비중  ${dmgStr}`);
        if (endless) {
          const row = [];
          for (let w = TD.MAX_WAVE; w <= maxWave; w += 5) {
            const x = s.share[w];
            if (!x) continue;
            const t = x.tower + x.meteor + x.other || 1;
            row.push(`${w}웨이브(${x.runs}판) 탑 ${Math.round(x.tower / t * 100)}% 유성 ${Math.round(x.meteor / t * 100)}%`);
          }
          const late = [];
          for (let w = TD.MAX_WAVE + 1; w <= maxWave; w += 10) {
            let n = 0, tot = 0;
            for (let x = w; x < w + 10; x++) { if (s.share[x]) { tot += s.share[x].runs; n += s.rush[x] || 0; } }
            if (tot) late.push(`${w}~${w + 9}웨이브 ${Math.round(n / tot * 100)}%`);
          }
          console.log(`        도달 웨이브  ${s.reached.join(' ')}`);
          console.log(`        무한 모드 피해  ${row.join(' | ')}`);
          console.log(`        제한시간 초과  ${late.join(' | ')}`);
        }
      }
    }
  }
}

if (require.main === module) main();
module.exports = { play, summarize, BUILDS };
