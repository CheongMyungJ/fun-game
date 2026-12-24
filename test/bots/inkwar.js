// 둘째 폭을 스스로 깨는 놀이꾼. 멈추면 때가 멎는다는 것을 써서 한 걸음 앞을 셈해 보고 움직인다
import { InkWar, COLS, GORGE, FAR, GATE } from '../../shared/fold/inkwar.js';
import { dist } from '../../shared/fold/body.js';

export function playInk(seed = 1, { max = 420, log = null, use = null, each = null } = {}) {
  const g = use || new InkWar(seed), b = g.me, dt = 1 / 30; let t = 0; const ev = [];
  const inp = { ix: 0, iz: 0, jump: false, hold: false, act: false, tal: '' };
  const to = (x, z) => { const dx = x - b.x, dz = z - b.z, L = Math.hypot(dx, dz) || 1; inp.ix = dx / L; inp.iz = dz / L; };
  // 그쪽으로 0.6초 걸을 때 위험한 만큼
  const risk = (ix, iz) => {
    let r = 0;
    for (let i = 1; i <= 9; i++) {
      const s = i * 0.08, x = b.x + ix * 5 * s, z = b.z + iz * 5 * s;
      for (const a of g.arrows) if (Math.hypot(a.x + a.vx * s - x, a.z + a.vz * s - z) < 0.95) r += 10 / i;
      for (const f of g.foes) if (f.on && f.st === 'wind' && f.kind !== 'bow' && f.t - s < 0.12) { const a = Math.atan2(x - f.x, z - f.z) - f.r, d = Math.hypot(x - f.x, z - f.z); if (f.k === 'dash' ? Math.abs(Math.sin(a)) * d < 1.6 && Math.cos(a) > 0 : d < (f.kind === 'spear' ? 4.8 : f.kind === 'boss' ? 4.9 : 2.7) && Math.cos(a) > (f.kind === 'boss' ? -0.1 : 0.3)) r += 14 / i; }
      for (const f of g.foes) if (f.on && f.st === 'dash') { const d = Math.hypot(f.x + Math.sin(f.r) * 15 * s - x, f.z + Math.cos(f.r) * 15 * s - z); if (d < 1.8) r += 14 / i; }
    }
    return r;
  };
  while (!g.over && t < max) {
    Object.assign(inp, { ix: 0, iz: 0, jump: false, hold: b.vy > 0, act: false, tal: '' });
    if (g.down <= 0 && g.mark !== 2) {
      const foe = g.foes.filter((f) => f.on && (f.real !== false)).sort((p, q) => dist(p, b) - dist(q, b))[0];
      const goal = g.mark === 0 ? (foe && dist(foe, b) < 9 ? foe : { x: 0, z: b.z - 6 }) : foe || GATE;
      const shy = foe?.kind === 'boss' && !g.open(foe) && dist(foe, b) < 5.2, base = Math.atan2(goal.x - b.x, goal.z - b.z) + (shy ? 1.9 : 0); let best = 1e9, dir = null;
      for (let i = 0; i < 16; i++) { const a = base + i * Math.PI / 8, ix = Math.sin(a), iz = Math.cos(a), edge = Math.abs(b.x + ix * 2) > (g.mark ? 12 : 6) ? 5 : 0, wall = g.solids.some((o) => o.stone && Math.hypot(b.x + ix - o.x, b.z + iz - o.z) < o.r + 0.4) ? 6 : 0; const s = risk(ix, iz) + (1 - Math.cos(a - base)) * 1.3 + edge + wall; if (s < best) { best = s; dir = [ix, iz]; } }
      if (foe && dist(foe, b) < 2.7 && Math.abs(foe.y - b.y) < 1 && !(foe.safe > 0) && g.cut <= 0 && (foe.kind !== 'boss' || g.open(foe)) && risk(0, 0) < 6) inp.act = true;
      else if (g.bolt && g.foes.filter((f) => f.on && dist(f, b) < 14).length >= 4) inp.tal = 'bolt';
      else [inp.ix, inp.iz] = dir;
    } else if (g.down <= 0) {      // 골짜기: 다음 줄의 바위가 알맞은 높이일 때 뛴다
      const c = b.z > GORGE[0] ? -1 : COLS.slice(0, 7).reduce((k, o, i) => (dist({ x: o[0], z: o[1] }, b) < dist({ x: COLS[k][0], z: COLS[k][1] }, b) ? i : k), 0);
      const n = b.air ? g.want : c + 1; if (!b.air) g.want = n;
      const aim = n > 6 ? { x: 0, z: GORGE[1] - 2 } : { x: COLS[n][0], z: COLS[n][1] };
      if (b.air) { if (Math.hypot(aim.x - b.x, aim.z - b.z) > 0.3) to(aim.x, aim.z); }
      else {
        const edge = c < 0 ? { x: 0.4, z: GORGE[0] + 0.5 } : null, y = n > 6 ? FAR : Math.max(...g.rocks.filter((o) => o.rock === n && o.on && o.y1 < b.y + 1.5).map((o) => o.y1)), ok = y > b.y - 2.2 && y - b.y < 1.5;
        if (c < 0 && dist(edge, b) > 0.5) to(edge.x, edge.z);
        else if (ok) { to(aim.x, aim.z); inp.jump = inp.hold = true; } else { inp.ix = Math.sin(t * 9) * 0.9; inp.iz = Math.cos(t * 9) * 0.9; }      // 제자리를 맴돌아 때를 보낸다
      }
    }
    if (each) { if (each(dt, inp) === false) break; } else g.step(dt, inp); t += dt;
    for (const e of g.drain()) { ev.push(e.e); if (log && !['jump', 'land', 'aim', 'shot', 'swing', 'cut', 'clink', 'guard'].includes(e.e)) log(t.toFixed(1), e.e, e.why || e.n || '', b.x.toFixed(1), b.y.toFixed(1), b.z.toFixed(1)); }
  }
  return { g, t, ev };
}
