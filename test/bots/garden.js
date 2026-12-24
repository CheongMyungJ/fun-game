// 첫째 폭을 스스로 깨는 놀이꾼. 사람처럼 보이는 것만 보고 움직인다
import { Garden, SHROOMS, PUFFS, LEAVES, MELON, HOPPER, TWIGS, mid } from '../../shared/fold/garden.js';
import { dist } from '../../shared/fold/body.js';

export function playGarden(seed = 1, { max = 240, log = null, use = null, each = null } = {}) {
  const g = use || new Garden(seed), b = g.me, dt = 1 / 30, ev = []; let t = 0, prevJ = false;
  const inp = { ix: 0, iz: 0, jump: false, hold: false, act: false, tal: '' };
  const to = (x, z, v = 1) => { const dx = x - b.x, dz = z - b.z, L = Math.hypot(dx, dz) || 1; inp.ix = dx / L * v; inp.iz = dz / L * v; return L; };
  const jump = () => { if (!prevJ) { inp.jump = inp.hold = true; } };
  while (!g.over && t < max) {
    Object.assign(inp, { ix: 0, iz: 0, jump: false, hold: b.vy > 0, act: false, tal: '' });
    const over = dist({ x: b.x, z: b.z }, SHROOMS[0]);
    if (b.z > -18.5) {      // 버섯을 밟고 가지를 넘는다
      if (b.y > 1.6) to(b.x, -22); else if (over < 2.7 && over > 1.2 && !b.air) { to(SHROOMS[0].x, SHROOMS[0].z); jump(); } else to(SHROOMS[0].x, SHROOMS[0].z);
    } else if (b.z > -53.5) { if (b.air || b.seed) to(mid(-57), -57); else if (to(PUFFS[0].x, PUFFS[0].z) < 2) inp.act = g.can() === 'puff'; }
    else if (!g.brush && b.z > -109) {      // 잎 밑에서 기다렸다가 닭이 멀거나 딴 데를 볼 때 다음 잎으로
      const h = g.hen, next = LEAVES.find((l) => l.z < b.z - 2.5) || { x: mid(-111), z: -111 }, here = LEAVES.find((l) => dist(l, b) < 2.4);
      const seen = (x, z) => { const a = Math.atan2(x - h.x, z - h.z) - h.r; return Math.hypot(x - h.x, z - h.z) < 21 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 1.4; };
      const busy = h.st === 'chase' || h.st === 'peck' || h.st === 'rest', safe = !busy && !seen((b.x + next.x) / 2, (b.z + next.z) / 2) && Math.hypot(h.x - next.x, h.z - next.z) > 9;
      if (here && !safe && g.t - (g.waitFrom ??= g.t) < 14) { to(here.x, here.z, dist(here, b) > 1 ? 0.5 : 0); if (dist(here, b) < 1) inp.ix = inp.iz = 0; } else { g.waitFrom = here ? g.waitFrom : undefined; if (!here) g.waitFrom = undefined; to(next.x, next.z); }
    } else if (!g.brush) {
      if (dist(b, MELON) > 5) to(MELON.x, MELON.z + 3); else { const m = g.mice[g.holder]; to(m.x + Math.sin(m.r) * m.sp * 0.25, m.z + Math.cos(m.r) * m.sp * 0.25); }
    } else {
      let x = mid(b.z - 8), z = b.z - 8;
      const L = g.slams.filter((o) => !o.hit && Math.hypot(o.x - b.x, o.z - b.z) < 7);
      if (L.length > 1) x = (L[0].x + L[1].x) / 2;
      else if (L.length) { const s = L[0], c = mid(b.z); x = b.x + ((b.x >= s.x && b.x < c + 9) || b.x < c - 9 ? 6 : -6); z = b.z - 2; }
      to(x, z); if (TWIGS.some((w) => b.z - w.z > 0.3 && b.z - w.z < 1.7)) jump();
      if (dist(b, HOPPER) < 12) to(HOPPER.x, HOPPER.z);
      inp.act = g.can() === 'hop';
    }
    prevJ = inp.jump; if (each) { if (each(dt, inp) === false) break; } else g.step(dt, inp); t += dt;
    for (const e of g.drain()) { ev.push(e.e); if (log && !['jump', 'land', 'aim', 'paw', 'slam'].includes(e.e)) log(t.toFixed(1), e.e, e.why || e.n || '', b.x.toFixed(1), b.y.toFixed(1), b.z.toFixed(1)); }
  }
  return { g, t, ev };
}
