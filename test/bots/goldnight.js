// 셋째 폭을 스스로 깨는 놀이꾼
import { GoldNight, BRIDGE1, STONE, SHADE, DOOR } from '../../shared/fold/goldnight.js';
import { dist } from '../../shared/fold/body.js';

export function playGold(seed = 1, { max = 300, log = null, use = null, each = null } = {}) {
  const g = use || new GoldNight(seed), b = g.me, dt = 1 / 30; let t = 0, i = 0; const ev = [];
  const inp = { ix: 0, iz: 0, jump: false, hold: false, act: false, tal: '', yaw: Math.PI };
  const to = (x, z, v = 1) => { const dx = x - b.x, dz = z - b.z, L = Math.hypot(dx, dz) || 1; if (L < 0.25) return L; inp.ix = dx / L * v; inp.iz = dz / L * v; return L; };
  while (!g.over && t < max) {
    Object.assign(inp, { ix: 0, iz: 0, jump: false, hold: b.vy > 0, act: false, tal: '', yaw: Math.PI });
    const L = g.lamp;
    if (g.down > 0) i = 0;
    else if (!L.has) to(L.x, L.z);
    else if (g.mark < 1) { const p = BRIDGE1[i]; if (!p) to(0, -32); else if (to(p[0], p[1]) < 0.5) i++; }
    else if (g.mark < 2) { if (b.z > -39.6) to(0, -40.4); else if (!L.cover) inp.act = true; else to(0, -46); }
    else if (g.mark < 3) {
      if (!g.stone) { if (dist(b, STONE) > 4) to(STONE.x - 1.9, STONE.z + 1); else inp.tal = 'fire'; } else if (!L.cover) inp.act = true;
      else { to(0, -62.6); if (b.z < -58.8 && !b.air) inp.jump = inp.hold = true; if (b.air) inp.hold = true; }
    } else if (g.mark < 4) { if (L.cover) inp.act = true; else to(0, -73); }
    else if (g.mark < 5) {
      const f = g.fly[b.z < -95 && dist(b, { x: 2.6, z: -96.4 }) < 9 || b.z < -98 ? 1 : 0];
      const rest = f.i ? { x: 2.6, z: -97.4 } : { x: 0, z: -80.2 }, end = f.i ? { x: 0, z: -114 } : { x: 2.6, z: -96.4 };
      const on = b.z < rest.z - 0.9 || (f.i === 0 && b.z < -81);
      if (!on) { if (dist(f, { x: f.path[0][0], z: f.path[0][1] }) < 1.6 && (f.wait > 0 || f.dir > 0)) to(f.x, f.z); else to(rest.x, rest.z); }
      else if (dist(b, end) < (f.i ? 5 : 4.2) && f.wait > 0) to(end.x, end.z); else to(f.x, f.z, Math.min(1, dist(f, b) / 1.2));
    } else if (!g.shade.gone) { inp.yaw = 0; if (b.z > -124) to(0, -125); else if (g.shade.s < 0.55) to(SHADE.x, SHADE.z); }
    else to(DOOR.x, DOOR.z);
    if (each) { if (each(dt, inp) === false) break; } else g.step(dt, inp); t += dt;
    for (const e of g.drain()) { ev.push(e.e); if (log && !['jump', 'land'].includes(e.e)) log(t.toFixed(1), e.e, e.why || e.n || '', b.x.toFixed(1), b.y.toFixed(1), b.z.toFixed(1)); }
  }
  return { g, t, ev };
}
