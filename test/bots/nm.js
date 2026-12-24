// 씨름과 장단을 하는 봇. 솜씨(skill 0..1)에 따라 때를 어긋나게 놓는다. 씨앗이 같으면 늘 같은 손놀림
import { Bout, GOOD } from '../../shared/nm/ssireum.js';
import { SONGS, chartOf, songLen } from '../../shared/nm/jangdan.js';
import { mulberry32 } from '../../shared/noise.js';

export function playSsireum(seed, rank, skill = 1, { leg = 5, salt = 1 } = {}) {
  const b = new Bout(seed, rank), rnd = mulberry32((seed ^ (salt * 7919)) >>> 0), moves = [];
  const jig = (s) => (rnd() + rnd() + rnd() - 1.5) * s;
  let t = 0, seen = null, plan = null;
  while (!b.over && t < 90000) {
    t += 10; b.advance(t);
    if (b.st === 'tell' && b.tell !== seen) { seen = b.tell; const slow = 40 + (1 - skill) * 260; plan = { t: Math.max(t + slow, b.tell.at + jig(40 + (1 - skill) * 420)), wrong: rnd() < (1 - skill) * 0.3 }; }
    if (b.st === 'open' && b.open !== seen) { seen = b.open; plan = { t: t + 380 + rnd() * 300 }; }
    if (plan && t >= plan.t) {
      const m = Math.round(t), k = b.st === 'open' ? leg : b.st === 'tell' ? (plan.wrong ? (b.tell.k + 1) % 4 : b.tell.k) : -1; plan = null;
      if (k >= 0) { moves.push([m, k]); b.input(m, k); }
    }
  }
  return { b, moves };
}
export function playJangdan(seed, song, sd, { drop = 0, salt = 1 } = {}) {
  const rnd = mulberry32((seed ^ (salt * 104729)) >>> 0), jig = () => (rnd() + rnd() + rnd() - 1.5) * 1.63 * sd, hits = [];
  for (const n of chartOf(song, seed)) { if (rnd() < drop) continue; for (const k of n.k === 2 ? [0, 1] : [n.k]) hits.push([Math.max(0, Math.round(n.t + jig())), k]); }
  return hits.sort((a, b) => a[0] - b[0]);
}
export { GOOD, SONGS, songLen };
