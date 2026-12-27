// 절기 잔치의 놀이를 대신 해 주는 손. skill: 1 이면 딱 맞추고, 작을수록 때를 놓친다
import { Bell, BELL, Jwibul, JWI, Geune, GEUNE, Songpyeon, SONG } from '../../shared/fest/games.js';
import { Yut } from '../../shared/fest/yut.js';
import { Bout, GOOD, LIMIT } from '../../shared/nm/ssireum.js';
import { chartOf } from '../../shared/nm/jangdan.js';
import { GANG, HWANG } from '../../shared/festival.js';
import { mulberry32 } from '../../shared/noise.js';

const near = (rnd, skill, ms) => Math.round((rnd() - 0.5) * 2 * ms * (1 - skill));
export const HANDS = {
  bell(seed, skill, rnd) { const b = new Bell(seed), m = []; for (const q of b.beats) { const t = q.t + near(rnd, skill, 420); m.push([t - 760, 0], [t, 1]); } return m.sort((a, c) => a[0] - c[0]); },
  jwi(seed, skill, rnd) {
    const g = new Jwibul(seed), m = []; let wait = 0;
    for (let t = 0; t < JWI.limit && !g.over; t += 10) {
      g.advance(t); if (g.over) break; if (g.air || t < g.from || t < wait) continue;
      if (g.hot && g.w > 1.9) { if (Math.abs(g.off(JWI.at) - (g.thr ??= near(rnd, skill, 150))) < 12) { m.push([t, 1]); g.input(t, 1); wait = t + 200; g.thr = undefined; } continue; }
      const o = g.off(), aim = g.aim ?? (g.aim = near(rnd, skill, 260)); if (Math.round(g.u) !== g.lap && Math.abs(o - aim) < 12) { m.push([t, 0]); g.input(t, 0); g.aim = undefined; }
    }
    return m;
  },
  geune(seed, skill, rnd) { const g = new Geune(seed), m = []; while (!g.over) { const low = g.low, i = g.i, t = Math.max(g.from + 200, low + near(rnd, skill, 420)); m.push([low - 440, 0]); g.input(low - 440, 0); m.push([t, 1]); g.input(t, 1); while (!g.over && g.i === i) g.advance(g.from + g.H); } return m; },
  song(seed, skill, rnd) {
    const g = new Songpyeon(seed), m = [], put = (t, k) => { m.push([t, k]); g.input(t, k); };
    for (let i = 0; i < SONG.n; i++) {
      const c = g.cur; let t = Math.max(g.t, g.from) + 60; put(t, 0); t += Math.round(c.size * SONG.roll) + near(rnd, skill, 420); put(Math.max(t, g.t + 200), 1);
      t = g.at + Math.round(c.p * 0.5) + near(rnd, skill, 420); put(Math.max(t, g.at + 5), 2); t = g.at + 60; for (let d = 0; d < SONG.dots; d++) { if (rnd() > skill && d) put(t, 20); put(t, 10 + d); t += 120; }
    }
    return m;
  },
  yut(seed, skill, rnd) { const y = new Yut(seed), m = []; while (!y.over) { if (y.who === 1) { y.foe(); continue; } const f = rnd() < skill ? 1 : 0; y.toss(f === 1); const l = y.moves(), i = l.length ? l.reduce((a, b) => (y._far(b.to) - y._far(b.at) + (y.mal[1].includes(b.to) ? 20 : 0) > y._far(a.to) - y._far(a.at) + (y.mal[1].includes(a.to) ? 20 : 0) ? b : a)).i : 9; m.push([f, i]); y.move(l.length ? i : -1); } return m; },
  dance(seed, skill, rnd) { const m = []; for (const n of chartOf(GANG, seed)) { if (rnd() > 0.4 + skill * 0.6) continue; const t = n.t + near(rnd, skill, 140); if (n.k === 2) m.push([t, 0], [t + 4, 1]); else m.push([t, n.k]); } return m.sort((a, b) => a[0] - b[0]); },
  ssireum(seed, skill, rnd) {
    const b = new Bout(seed, HWANG), m = []; for (let t = 0; t < LIMIT && !b.over; t += 10) {
      b.advance(t); if (b.over) break; const T = b.tell; if (b.st === 'open') { if (t > b.open.from + 420) { const k = rnd() < skill ? 5 : 6; m.push([t, k]); b.input(t, k); } continue; }
      if (b.st === 'tell' && !T.spent && !T.sw) { T.aim ??= near(rnd, skill, GOOD * 1.8); if (t - T.at >= T.aim) { m.push([t, T.k]); b.input(t, T.k); } }
    }
    return m;
  },
};
export const handOf = (g, seed, skill = 1) => HANDS[g](seed, skill, mulberry32((seed ^ 0x5bd1e995) >>> 0));
