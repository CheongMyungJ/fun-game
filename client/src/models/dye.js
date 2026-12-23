// 옷 물들이기: 다 지은 옷의 빛깔을 부위마다 살펴 '바탕'과 '장식' 두 무리로 나누고, 고른 빛깔로 옮긴다.
// 옷마다 색을 따로 적어 두지 않아도 되고, 밝고 어두운 무늬와 결은 그대로 남는다. 살결·머리카락·탈은 건드리지 않는다.
import * as THREE from 'three';
import { DYES, dyeOf } from '@shared/dye.js';

const TAU = Math.PI * 2, _c = new THREE.Color();
// 선형 RGB ↔ OKLab (밝기 L, 빛깔 a b)
function toLab(r, g, b) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function toRgb(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3, k = (v) => Math.min(1, Math.max(0, v));
  return [k(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), k(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), k(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
}
const turn = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const GREY = 0.032, NEAR = 0.62;      // 이보다 옅으면 무채색으로 친다 / 같은 빛깔로 치는 색상 차이(라디안)
const lin = (hex) => { _c.set(hex); return [_c.r, _c.g, _c.b]; };
const gap = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]);

// geos: { userData.part } 가 붙은 조각들. s: 몸 설계(살빛과 신 빛깔을 가려내는 데 쓴다)
export function dyeParts(geos, code, s, skins) {
  const skin = skins.map(lin), shoe = [s.boots, s.legWrap, s.bootTrim, s.ankleTie, s.sole].filter(Boolean).map(lin), cloth = [s.pants, s.coat, s.coat2, s.coatSkirt].filter(Boolean).map(lin);
  const coat = [s.coat, s.coat2, s.coatSkirt].filter(Boolean).map(lin);
  const parts = { head: new Map(), body: new Map(), back: new Map(), feet: new Map() }, near = (list, c) => list.reduce((m, q) => Math.min(m, gap(q, c)), 9);
  const bright = (list, c) => list.some((q) => gap(q, c) < 0.03);
  const jobs = [];
  for (const g of geos) {
    const p0 = g.userData.part; if (!p0) continue;
    const col = g.attributes.color, pos = g.attributes.position, ix = g.index, n = col.count, area = new Float32Array(n);
    for (let i = 0, m = ix ? ix.count : n; i < m; i += 3) {
      const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2;
      const ux = pos.getX(b) - pos.getX(a), uy = pos.getY(b) - pos.getY(a), uz = pos.getZ(b) - pos.getZ(a), vx = pos.getX(c) - pos.getX(a), vy = pos.getY(c) - pos.getY(a), vz = pos.getZ(c) - pos.getZ(a);
      const w = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); area[a] += w; area[b] += w; area[c] += w;
    }
    const tone = new Array(n);
    for (let i = 0; i < n; i++) {
      const c = [col.getX(i), col.getY(i), col.getZ(i)];
      const part = p0 === 'leg' ? (near(shoe, c) < near(cloth, c) ? 'feet' : 'body') : p0;
      if (part !== 'head' && part !== 'back' && bright(skin, c)) continue;
      const k = (Math.round(c[0] * 255) << 16) | (Math.round(c[1] * 255) << 8) | Math.round(c[2] * 255), M = parts[part];
      let e = M.get(k); if (!e) { const [L, a, b] = toLab(...c); M.set(k, e = { rgb: c, L, C: Math.hypot(a, b), h: Math.atan2(b, a), w: 0, out: null }); }
      e.w += area[i]; tone[i] = e;
    }
    jobs.push([col, tone]);
  }
  for (const slot in parts) {
    const main = dyeOf(code, slot, 0), sub = dyeOf(code, slot, 1);
    if (!main && !sub) continue;
    const all = [...parts[slot].values()]; if (!all.length) continue;
    // 바지는 웃옷의 빛깔을 정하는 데 끼지 않는다. 바탕과 같은 무리일 때만 함께 물든다
    const legs = new Set(slot === 'body' && s.pants && near(coat, lin(s.pants)) > 0.05 ? all.filter((e) => gap(e.rgb, lin(s.pants)) < 0.05) : []);
    for (const e of legs) e.w *= 1e-3;
    // 무리: 색상이 가까운 것끼리 큰 것부터 묶는다. 무채색은 밝은 것과 어두운 것으로 나눈다
    const groups = [], light = { list: [], w: 0, grey: 1 }, dark = { list: [], w: 0, grey: 1 };
    let rest = [];
    for (const e of all) if (e.C < GREY) { const g = e.L > 0.5 ? light : dark; g.list.push(e); g.w += e.w; } else rest.push(e);
    while (rest.length) {
      let best = null, bw = -1;
      for (const e of rest) { let w = 0; for (const q of rest) if (Math.abs(turn(q.h - e.h)) < NEAR) w += q.w; if (w > bw) { bw = w; best = e; } }
      const list = rest.filter((q) => Math.abs(turn(q.h - best.h)) < NEAR); groups.push({ list, w: bw }); rest = rest.filter((q) => !list.includes(q));
      if (groups.length > 6) break;
    }
    for (const g of [light, dark]) if (g.list.length) groups.push(g);
    groups.sort((a, b) => b.w - a.w);
    const total = groups.reduce((a, g) => a + g.w, 0), first = groups[0];
    // 겉옷의 여러 빛깔(몸판·소매·자락) 가운데 하나라도 바탕이면 모두 바탕으로 본다: 소매만 따로 물들지 않게
    if (slot === 'body') {
      const fam = coat.map((c) => all.filter((e) => gap(e.rgb, c) < 0.02)).filter((l) => l.length);
      if (fam.some((l) => first.list.includes(l[0]))) for (const e of fam.flat()) if (!first.list.includes(e)) { for (const g of groups) if (g !== first && g.list.includes(e)) { g.list = g.list.filter((q) => q !== e); g.w -= e.w; } first.list.push(e); first.w += e.w; }
    }
    // 장식: 빛깔 있는 둘째 무리가 먼저, 없으면 눈에 띄는 무채색
    const second = groups.slice(1).filter((g) => !g.grey && g.w > total * 0.012).sort((a, b) => b.w - a.w)[0] || groups[1];
    if (second && legs.size) second.list = second.list.filter((e) => !legs.has(e));
    for (const [g, d] of [[first, main], [second, sub]]) {
      if (!g?.list.length || !d) continue;
      const [L1, a1, b1] = toLab(...lin(DYES[d].col)), C1 = Math.hypot(a1, b1), h1 = Math.atan2(b1, a1);
      let L0 = 0, C0 = 0, hx = 0, hy = 0, W = 0; for (const e of g.list) { L0 += e.L * e.w; C0 += e.C * e.w; hx += Math.cos(e.h) * e.w; hy += Math.sin(e.h) * e.w; W += e.w; }
      if (!W) { W = 1; L0 = g.list[0].L; C0 = g.list[0].C; } L0 /= W; C0 /= W; const h0 = Math.atan2(hy, hx);
      for (const e of g.list) {
        const L = Math.min(0.995, Math.max(0.06, L1 + (e.L - L0) * (e.L > L0 ? 0.62 : 0.85))), C = g.grey ? C1 : C1 * Math.min(1.35, Math.max(0.55, 0.45 + 0.55 * (e.C / Math.max(0.02, C0)))), h = h1 + (g.grey ? 0 : turn(e.h - h0) * 0.3);
        e.out = toRgb(L, C * Math.cos(h), C * Math.sin(h));
      }
    }
  }
  for (const [col, tone] of jobs) { let hit = false; for (let i = 0; i < tone.length; i++) { const o = tone[i]?.out; if (o) { col.setXYZ(i, o[0], o[1], o[2]); hit = true; } } if (hit) col.needsUpdate = true; }
}
