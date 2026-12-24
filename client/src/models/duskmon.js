// 해 질 녘 땅의 몬스터: 야광귀와 달토끼, 흉내범(두 발), 썩은 동아줄이 된 줄구렁이의 거죽, 해와 달을 번갈아 두르는 첫 범
// 두 발은 monster.js 의 뼈대와 동작을 쓰고, 첫 범은 네발짐승의 뼈대에 털빛과 불기운을 더한다
import * as THREE from 'three';
import { Builder, mix, makeToon, WHITE_UV } from './util.js';
import { shade, SIDES } from './monster.js';
import { Flesh, lock, eye, stroke, sm as sst } from './flesh.js';
import { man, manFine, kit, drape, ragged, skirtSkin, isHead, isTrunk, ring, handClaws, toeNails } from './folk.js';
import { ear, horned } from './beasts.js';

const TAU = Math.PI * 2, PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => (v < a ? a : v > b ? b : v), mixL = (a, b, t) => [a, b, cl(t, 0, 1)], V = (p) => new THREE.Vector3(...p);

// 굽은 길을 따라가는 띠·끈·머리카락. pts [[x, y, z, 폭, 두께?]…] 모델 좌표, bone 이름 또는 (t) → {본: 무게}
function ribbon(B, pts, col, bone, o = {}) {
  const cv = new THREE.CatmullRomCurve3(pts.map((p) => V(p))), n = o.n || (pts.length - 1) * 3, rig = B.rig, one = typeof bone === 'string', w0 = one ? rig.world[rig.index[bone]] : null, q = new THREE.Vector3();
  B.sweep(Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, f = t * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)), e = f - k, a = pts[k], b = pts[k + 1], rx = lerp(a[3], b[3], e), rz = lerp(a[4] ?? a[3], b[4] ?? b[3], e); cv.getPoint(t, q);
    const p = one ? [q.x - w0.x, q.y - w0.y, q.z - w0.z] : [q.x, q.y, q.z]; return { p, rx, rz, col: typeof col === 'function' ? col(t) : col, ...(one ? {} : { w: bone(t) }) };
  }), { seg: o.seg || 7, ref: o.ref || [0, 0, 1], capStart: o.cap || 'round', capEnd: o.cap || 'round', ...(one ? { bone } : {}) });
}
// 머리에 꼭 맞는 껍질(머릿수건·머리털): c 에서 사방으로 쏘아 살갗을 찾고 lift 만큼 띄운다. end(a) 정수리에서 끝단까지의 각, col(a, t)
function hood(B, HF, c, o) {
  if (Builder.replay) return; const n = o.n || 34, m = o.m || 10, pos = [], nor = [], cs = [], si = [], sw = [], idx = [], bi = B.rig.index.head;
  const P = (a, t) => { const e = t * o.end(a), q = HF.hit(c, [Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)]), f = o.lift(a, t), l = Math.hypot(...q.n) || 1; return q.p.map((v, i) => v + (q.n[i] / l) * f); };
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, t = Math.max(j / m, 0.004), p = P(a, t), d = 0.05, u = P(a + d, t), w = P(a, Math.min(1, t + d)), v0 = P(a, Math.max(0.004, t - d)), x = V(u).sub(V(p)), y = V(w).sub(V(v0)), nn = y.cross(x).normalize(); if (j === 0) nn.set(0, 1, 0); if (nn.x * (p[0] - c[0]) + nn.y * (p[1] - c[1]) + nn.z * (p[2] - c[2]) < 0) nn.negate(); const col = new THREE.Color(o.col(a, t)); pos.push(...p); nor.push(nn.x, nn.y, nn.z); cs.push(col.r, col.g, col.b); si.push(bi, 0, 0, 0); sw.push(1, 0, 0, 0); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i, q = p + n + 1; idx.push(p, p + 1, q + 1, p, q + 1, q); }
  const g = new THREE.BufferGeometry(), f = (a, k, T = THREE.Float32BufferAttribute) => new T(a, k); g.setAttribute('position', f(pos, 3)); g.setAttribute('normal', f(nor, 3)); g.setAttribute('color', f(cs, 3)); g.setAttribute('skinIndex', f(si, 4, THREE.Uint16BufferAttribute)); g.setAttribute('skinWeight', f(sw, 4)); g.setIndex(idx); B.add(g, null, {});
}
// 신 한 짝: 앞코가 살짝 들린 배 모양. p 는 본 기준 자리
function shoe(B, bone, p, r, col, inn, rot = [0, 0, 0], straw = false) {
  const e = new THREE.Euler(...rot), P = (x, y, z) => { const v = new THREE.Vector3(x * r, y * r, z * r).applyEuler(e); return [p[0] + v.x, p[1] + v.y, p[2] + v.z]; };
  B.orb(r, col, { bone, pos: P(0, 0, 0), scale: [0.5, 0.36, 1.15], rot }, 12, 8); B.orb(r * 0.62, inn, { bone, pos: P(0, 0.2, -0.22), scale: [0.58, 0.32, 1.15], rot }, 10, 6);
  B.cone(r * 0.2, r * 0.42, 6, col, { bone, pos: P(0, 0.2, 1.08), rot: [rot[0] + 0.55, rot[1], rot[2]] });
  if (straw) for (const z of [-0.6, -0.1, 0.4]) B.tube(P(-0.5, 0.05, z), P(0.5, 0.05, z), r * 0.05, r * 0.05, 4, '#8a6a34', { bone }); else B.orb(r * 0.2, '#ffe08a', { bone, pos: P(0, 0.3, 0.62), scale: [1.2, 0.5, 1], rot }, 7, 5);
}

// ------------------------------------------------------------------ 야광귀: 신을 훔쳐 달아나는 밤도깨비. 온몸에 반딧불 같은 점이 박혀 있다
function buildGlow(look) {
  const skin = look.skin, skD = '#1f2748', skL = '#6877ac', st = look.cloth, stD = '#97743a', stL = '#f2dca0', glow = look.glow, hair = '#1a1c34', H = { bone: 'head' };
  const K = kit({ thigh: 0.25, shin: 0.27, ankle: 0.055, hipW: 0.1, legDrop: 0.03, spineY: 0.12, chestY: 0.18, shoulderY: 0.1, shoulderW: 0.2, neckY: 0.13, upperArm: 0.29, foreArm: 0.31, headR: 0.245 },
    ({ rel, h }) => [['eyes', 'head', ...rel(h(0, 0.06, 0.8))], ['earL', 'head', ...rel(h(0.92, 0.12, -0.1))], ['earR', 'head', ...rel(h(-0.92, 0.12, -0.1))], ['mane', 'head', ...rel(h(0, 0.75, -0.55))], ['shA', 'hips', 0.17, 0.02, 0.05], ['shB', 'hips', -0.16, 0.03, 0.08], ['shC', 'hips', -0.05, 0.02, -0.17], ['cape', 'chest', 0, 0.04, -0.13]],
    () => [...SIDES.map(([n, s]) => ({ name: 'ear' + n, rest: [s, 0.15, -0.25], grav: 0.3, hold: 1.1, drag: 0.06, k: 80, damp: 6, max: 0.6 })), { name: 'mane', rest: [0, 0.75, -0.66], grav: 0.25, hold: 1, drag: 0.08, k: 60, damp: 6, max: 0.6 },
      ...[['shA', [0.25, -1, 0.05]], ['shB', [-0.25, -1, 0.1]], ['shC', [0, -1, -0.25]]].map(([name, rest]) => ({ name, rest, grav: 1.1, hold: 0.3, drag: 0.1, k: 52, damp: 4.5, max: 1.2 })), { name: 'cape', rest: [0, -1, -0.3], grav: 0.9, hold: 0.7, drag: 0.1, k: 50, damp: 6, max: 0.9, limit: (q) => { if (q.z > -0.08) q.z = -0.08; } }]);
  const { d, R, L, h, rig, B, G, at, hy: HY, c } = K, { yH, yW, yC, ySh, yN } = L;
  const v = { hip: [0.125, 0.112], belly: [0.15, 0.15, 0.035], chest: [0.158, 0.125], neck: 0.052, arm: [0.056, 0.046, 0.038, 0.05, 0.036], fist: 0.066, leg: [0.075, 0.064, 0.05, 0.058, 0.04], foot: [0.088, 0.045, 0.23] };
  const F = new Flesh(rig, { sym: true, k: 0.05, ao: 0.5 });
  man(F, c, v, { mus: 0.2, hands: ['long', 'long'], k: 0.05 });
  // 머리: 납작한 양파 꼴. 볼이 넓고 턱이 뾰족하다
  F.ball(h(0, 0.14, -0.06), [R * 1.04, R * 0.9, R * 0.96], { ...H, k: 0.05 }); F.ball(h(0, -0.34, 0.2), [R * 0.72, R * 0.46, R * 0.66], { ...H, k: 0.07 }); F.ball(h(0, -0.66, 0.42), [R * 0.24, R * 0.18, R * 0.22], { ...H, k: 0.05 }); F.ball(h(0.6, -0.2, 0.42), [R * 0.32, R * 0.28, R * 0.32], { ...H, both: 1, k: 0.05 });
  F.limb(h(0.14, 0.42, 0.84), h(0.68, 0.5, 0.5), R * 0.1, R * 0.08, { ...H, both: 1, k: 0.035 }); F.limb(h(0, 0.06, 0.92), h(0, -0.1, 1.1), R * 0.06, R * 0.075, { ...H, k: 0.03 }); F.ball(h(0.38, 0.12, 1.02), [R * 0.27, R * 0.25, R * 0.16], { ...H, both: 1, k: 0.04, cut: 1 });
  F.limb(h(0.05, -0.55, 0.9), h(0.62, -0.26, 0.66), R * 0.075, R * 0.05, { ...H, both: 1, k: 0.03 });
  const bl = (x, y, z) => 0.5 + 0.5 * Math.sin(x * 26 + y * 17) * Math.sin(z * 23 - y * 19);
  F.paint((x, y, z, nx, ny, nz) => { const u = (y - HY) / R, a = Math.abs(x) / R; if (y > yN - 0.02 && a < 1.3) return mixL(mix(skin, skL, 0.55 * sst(0.1, 0.9, u) + 0.2), skD, 0.75 * sst(0.44, 0.2, Math.hypot(a - 0.38, u - 0.1)) + 0.3 * sst(-0.3, -0.9, u)); return mixL(mix(skin, skL, 0.4 * bl(x, y, z)), skD, 0.4 * sst(0.2, -0.7, ny) + (Math.abs(x) > d.shoulderW * 0.7 || y < yH - 0.25 ? 0.45 * sst(ySh - 0.35, ySh - 0.6, y) : 0)); });
  F.mark((x, y, z) => { const u = (y - HY) / R, a = Math.abs(x) / R; if (z < 0 || y < yN) return 1; return Math.abs(u + 0.41 - a * a * 0.68) - 0.095 * Math.sqrt(Math.max(0, 1 - Math.pow(a / 0.74, 2))) + (a > 0.74 ? 1 : 0); }, '#0b0d1e');
  F.mesh(B, { cell: 0.034, fine: manFine(F, c, v, { head: R * 0.085, hand: 0.018, foot: 0.02 }, { long: 1 }) });
  const HF = F.part(isHead), TF = F.part(isTrunk);
  handClaws(B, c, 1, v.fist, '#c8d2ff', 0.045, 1.7); handClaws(B, c, -1, v.fist, '#c8d2ff', 0.045, 1.7); toeNails(B, c, v, '#c8d2ff');
  // 부엉이처럼 둥근 눈: 스스로 빛난다
  for (const s of [1, -1]) {
    const e = h(s * 0.4, 0.12, 0.72), w = R * 0.29, E = (x, y, z) => at('eyes', [e[0] + x * w, e[1] + y * w, e[2] + z * w]), g = s * 0.16;      // 부리부리하고 둥근 눈
    G.orb(w, look.eyes, { bone: 'eyes', pos: E(0, 0, 0) }, 20, 14); G.orb(w * 0.7, '#fbffd8', { bone: 'eyes', pos: E(g * 0.9, 0.0, 0.42) }, 18, 12); B.orb(w * 0.44, '#0b0d1e', { bone: 'eyes', pos: E(g * 1.05, -0.02, 0.86), scale: [0.78, 1.05, 0.8] }, 12, 9); G.orb(w * 0.13, '#ffffff', { bone: 'eyes', pos: E(g + 0.14, 0.2, 1.2) }, 8, 6);
    B.sweep(Array.from({ length: 17 }, (_, i) => { const a = lerp(-0.32, PI + 0.32, i / 16), c = Math.cos(a) * s, sn = Math.sin(a); return { p: at('head', [e[0] + c * w * 1.0, e[1] + sn * w * 0.92 - s * c * w * 0.16, e[2] + w * (0.42 - Math.abs(c) * 0.24)]), r: w * (0.1 + 0.17 * Math.max(0, sn)), col: skD }; }), { seg: 7, bone: 'head', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
    const Ln = s > 0 ? 'earL' : 'earR', o = rig.world[rig.index[Ln]], EP = (x, y, z) => [o.x + s * x, o.y + y, o.z + z];
    ribbon(B, [[-0.03, -0.015, 0.02, 0.055, 0.03], [0.07, 0.03, -0.015, 0.088, 0.03], [0.19, 0.07, -0.05, 0.07, 0.022], [0.3, 0.09, -0.09, 0.034, 0.014], [0.36, 0.085, -0.12, 0.004, 0.004]].map(([x, y, z, a, b2]) => [...EP(x, y, z), a, b2]), (t) => (t > 0.82 ? '#4c5aa0' : skin), Ln, { n: 18, seg: 10, ref: [0, 0.2, 1] });
    ribbon(B, [[0.02, 0.0, 0.034, 0.03], [0.08, 0.032, 0.017, 0.056], [0.19, 0.072, -0.024, 0.042], [0.29, 0.088, -0.07, 0.006]].map(([x, y, z, a]) => [...EP(x, y, z), a, 0.007]), '#8f7ab8', Ln, { n: 12, seg: 7, ref: [0, 0.2, 1] });
  }
  // 톱니 이빨
  for (let i = 0; i < 10; i++) { const x = ((i - 4.5) / 4.5) * 0.6, mid = -0.41 + x * x * 0.68, hh = 0.095 * Math.sqrt(Math.max(0, 1 - (x / 0.74) ** 2)), q = HF.hit(h(0, mid, 0.1), [x * 1.02, 0, 1]), z = q.p[2] + 0.006, X = q.p[0]; horned(B, 'head', [[X, HY + (mid + hh * 1.05) * R, z - 0.008], [X, HY + mid * R, z + 0.004], [X, HY + (mid - hh * (i % 3 ? 0.55 : 1)) * R, z]], R * 0.058, '#f4f6e0', { n: 2, seg: 5, tip: '#ffffff' }); if (i % 2) horned(B, 'head', [[X + 0.012, HY + (mid - hh) * R, z - 0.01], [X + 0.012, HY + (mid - hh * 0.4) * R, z], [X + 0.012, HY + (mid + hh * 0.1) * R, z]], R * 0.045, '#dfe4c4', { n: 2, seg: 5 }); }
  // 살갗의 반딧불 점과 등줄기의 빛
  const spot = (F2, p, dir, r) => { const q = F2.hit(p, dir); G.orb(r, glow, { bone: rig.names[F2.skin(...q.p)[0][0]], pos: at(rig.names[F2.skin(...q.p)[0][0]], q.p), scale: [1, 1, 0.45], rot: [-Math.asin(cl(q.n[1], -1, 1)), Math.atan2(q.n[0], q.n[2]), 0], order: 'YXZ' }, 8, 5); };
  for (const s of [1, -1]) { for (const [a, u, r] of [[0.92, -0.12, 0.05], [0.86, -0.3, 0.036], [0.98, 0.06, 0.03]]) spot(HF, h(0, u, 0.05), [s * a, 0, 0.62], R * r); for (const [x, u, r] of [[0.2, 0.72, 0.045], [0.42, 0.66, 0.035], [0.08, 0.86, 0.03]]) spot(HF, h(0, u - 0.3, 0.1), [s * x, 0.5, 0.8], R * r); }
  const limbSpot = (bone, y, a, r) => { const w = rig.world[rig.index[bone]], i = Math.sign(w.x) || 1; G.orb(r, glow, { bone, pos: [i * Math.cos(a) * 0.047, y, Math.sin(a) * 0.05], scale: [1, 1.25, 1] }, 7, 5); };
  for (const n of ['L', 'R']) { for (const [y, a, r] of [[-0.09, 0.5, 0.013], [-0.16, 1.2, 0.01], [-0.23, 0.2, 0.012]]) limbSpot('arm' + n, y, a, r); for (const [y, a, r] of [[-0.06, 0.9, 0.013], [-0.13, 0.1, 0.011], [-0.2, 1.0, 0.009]]) limbSpot('fore' + n, y, a, r); }
  for (let i = 0; i < 5; i++) { const q = TF.hit([0, lerp(yH + 0.03, ySh, i / 4), 0], [0, 0, -1]); G.orb(0.02 - i * 0.0015, glow, { bone: i < 2 ? 'hips' : i < 4 ? 'spine' : 'chest', pos: at(i < 2 ? 'hips' : i < 4 ? 'spine' : 'chest', q.p), scale: [0.9, 1.4, 0.7] }, 8, 6); }
  // 곤두선 머리카락: 끝이 풀빛으로 탄다
  { const c0 = h(0, 0.1, -0.1), end = (a) => 1.72 - 0.72 * sst(-0.35, 0.85, Math.sin(a)) + 0.13 * Math.sin(a * 8); hood(B, HF, c0, { end, lift: (a, t) => 0.018 * (1 - t * 0.8) + 0.007 * Math.sin(a * 12), col: (a, t) => mix(hair, '#2c3160', 0.5 + 0.5 * Math.sin(a * 12)) });
    for (let i = 0; i < 58; i++) { const a = i * 2.399, k = Math.sqrt((i + 0.5) / 58), e = k * end(a) * 0.93, dir = [Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)], q = HF.hit(c0, dir), big = 0.85 + 0.4 * (((i * 7) % 5) / 4), bk = dir[2] < 0 ? 1 : 0.55;
      lock(B, F, q, [dir[0] * 0.9, 0.55 - k * 0.3, -0.8 + dir[2] * 0.6], { len: R * (0.95 + 0.25 * bk) * big, w: R * 0.2, th: R * 0.13, up: 0.95 - k * 0.35, bend: [0, 0.1, -0.3], curl: ((i % 3) - 1) * 0.25, col: hair, tip: i % 4 ? '#4c5aa0' : glow, bone: k < 0.6 ? 'mane' : 'head', pow: 0.75 }); }
    for (const [x, l, cu] of [[-0.3, 0.5, 0.4], [0.04, 0.62, -0.3], [0.32, 0.46, -0.5]]) lock(B, F, HF.hit(h(x, 0.5, 0.3), [x * 0.4, 0.62, 0.8]), [x * 0.6, -0.55, 0.6], { len: R * l, w: R * 0.12, th: R * 0.06, up: 0.5, bend: [0, -0.5, 0.05], curl: cu, col: hair, tip: '#4c5aa0', bone: 'head' }); }
  // 짚을 엮은 어깨 도롱이와 아랫도리
  const straw = (bone, a, b, r, col, bd = [0, 0, 0]) => { const p = at(bone, a), q = at(bone, b), m = p.map((x, i) => (x + q[i]) / 2 + bd[i]); B.sweep([{ p, r, col }, { p: m, r: r * 0.92, col }, { p: q, r: r * 0.25, col: mix(col, '#fff4c8', 0.4) }], { seg: 4, bone, capStart: 'flat' }); };
  ring(B, [0, ySh + 0.045, -0.01], 0.108, 0.1, 0.02, 0.014, '#7a5a2c', { chest: 1 }, { seg: 18 });
  for (const [n, r0, l, k, y0] of [[30, 0.105, 0.24, 0.115, 0.04], [26, 0.1, 0.16, 0.09, 0.055]]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + y0 * 40, cs = Math.cos(a), sn = Math.sin(a), len = l * (0.82 + 0.3 * Math.abs(Math.sin(i * 5.3))) * (sn > 0.55 ? 0.72 : 1), b = sn < -0.3 ? 'cape' : 'chest'; straw(b, [cs * r0, ySh + y0, sn * r0 * 0.95 - 0.01], [cs * (r0 + k * (1 + Math.abs(cs) * 0.75)), ySh + y0 - len, sn * (r0 + k * 0.72) - 0.01], 0.015, [st, stL, stD, st][i % 4], [cs * 0.045, 0.045, sn * 0.035]); }
  const top = yW + 0.02; ring(B, [0, top, 0.012], 0.15, 0.148, 0.024, 0.014, '#7a5a2c', { hips: 0.6, spine: 0.4 }, { seg: 22 });
  for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU, cs = Math.cos(a), sn = Math.sin(a), l = 0.22 * (0.8 + 0.34 * Math.abs(Math.sin(i * 6.7))); straw('hips', [cs * 0.148, top - 0.01, sn * 0.146 + 0.012], [cs * 0.215, top - l, sn * 0.2 + 0.012], 0.017, [st, stD, stL, st][i % 4], [cs * 0.022, 0, sn * 0.022]); }
  // 허리에 줄줄이 꿴 훔친 신
  for (const [b, list] of [['shA', [[0.0, '#c8a052', '#5a4020', 1], [0.1, '#d8506a', '#fff0e0', 0]]], ['shB', [[0.02, '#4a6ab8', '#fff0e0', 0]]], ['shC', [[0.0, '#e8e2d4', '#7a7264', 0], [0.11, '#a87a3a', '#4a3418', 1]]]]) { B.tube([0, 0.02, 0], [0, -0.1 - list.length * 0.09, 0], 0.008, 0.008, 5, '#efe0b8', { bone: b }); list.forEach(([dy, col, inn, sw], i) => shoe(B, b, [i % 2 ? -0.03 : 0.025, -0.12 - dy, 0], 0.078, col, inn, [1.15, i % 2 ? 0.7 : -0.5, 0.2], sw)); }
  const geometry = B.build(); return { rig, dims: d, geometry, glowGeometry: G.build(), height: h(0, 1.2, 0)[1], dangles: K.dangles };
}

// ------------------------------------------------------------------ 달토끼: 떡메를 둘러멘 큰 토끼
function buildRabbit(look) {
  const fur = look.skin, furD = '#b9b4dc', furL = '#ffffff', vest = look.cloth, vD = shade(vest, -0.12), vL = shade(vest, 0.12), pink = '#f2a4b8', H = { bone: 'head' };
  const K = kit({ thigh: 0.2, shin: 0.23, ankle: 0.06, hipW: 0.125, legDrop: 0.03, spineY: 0.15, chestY: 0.2, shoulderY: 0.1, shoulderW: 0.235, neckY: 0.13, upperArm: 0.24, foreArm: 0.25, headR: 0.24 },
    ({ rel, h, d }) => [['eyes', 'head', ...rel(h(0, 0.06, 0.8))], ...SIDES.flatMap(([n, s]) => [['ear' + n, 'head', ...rel(h(s * 0.36, 0.86, -0.16))], ['tip' + n, 'ear' + n, s * 0.05, 0.3, -0.04]]), ['tieA', 'spine', 0.05, -0.02, 0.24], ['bandA', 'head', ...rel(h(0.1, 0.5, -0.98))], ['puff', 'hips', 0, 0.0, -0.2]].map((b) => (void d, b)),
    () => [...SIDES.flatMap(([n, s]) => [{ name: 'ear' + n, rest: [s * 0.18, 1, -0.12], grav: 0.2, hold: 1.4, drag: 0.07, k: 85, damp: 6, max: 0.6 }, { name: 'tip' + n, rest: s > 0 ? [0.55, -0.5, 0.45] : [-0.12, 1, -0.25], grav: 0.35, hold: 1, drag: 0.1, k: 60, damp: 5, max: 0.8 }]), { name: 'tieA', rest: [0.1, -1, 0.1], grav: 1, hold: 0.4, drag: 0.1, k: 50, damp: 5, max: 1.1, limit: (q) => { if (q.z < 0.03) q.z = 0.03; } }, { name: 'bandA', rest: [0.1, -0.9, -0.4], grav: 1, hold: 0.4, drag: 0.12, k: 48, damp: 5, max: 1.2 }, { name: 'puff', rest: [0, 0.35, -1], grav: 0.1, hold: 1.5, drag: 0.05, k: 100, damp: 6, max: 0.4 }]);
  const { d, R, L, h, rig, B, G, at, hy: HY, c } = K, { yH, yW, yC, ySh, yN } = L;
  const v = { hip: [0.205, 0.19], belly: [0.232, 0.22, 0.04], chest: [0.205, 0.17], neck: 0.1, arm: [0.088, 0.078, 0.066, 0.078, 0.06], fist: 0.082, leg: [0.135, 0.125, 0.088, 0.09, 0.062], foot: [0.088, 0.062, 0.36] };
  const F = new Flesh(rig, { sym: true, k: 0.06, ao: 0.4 });
  man(F, c, v, { mus: 0.2, hands: ['fist', 'fist'], k: 0.08 }); F.ball([d.hipW * 1.15, yH - 0.09, 0.02], [0.13, 0.17, 0.155], { bone: 'legL', both: 1, k: 0.06 });
  // 머리: 둥근 이마, 불룩한 볼, 두 갈래로 갈라진 주둥이
  F.ball(h(0, 0.1, -0.06), [R * 0.94, R * 0.98, R * 1.0], { ...H, k: 0.05 }); F.ball(h(0.44, -0.28, 0.28), [R * 0.46, R * 0.42, R * 0.46], { ...H, both: 1, k: 0.06 }); F.limb(h(0, 0.16, 0.7), h(0, -0.12, 0.98), R * 0.22, R * 0.16, { ...H, k: 0.07 });
  F.ball(h(0.16, -0.34, 0.92), [R * 0.22, R * 0.18, R * 0.2], { ...H, both: 1, k: 0.02 }); F.ball(h(0, -0.62, 0.72), [R * 0.24, R * 0.16, R * 0.2], { ...H, k: 0.04 }); F.ball(h(0, -0.5, 1.0), [R * 0.17, R * 0.07, R * 0.16], { ...H, k: 0.014, cut: 1 });
  F.limb(h(0.16, 0.36, 0.8), h(0.6, 0.44, 0.52), R * 0.1, R * 0.08, { ...H, both: 1, k: 0.04 }); F.ball(h(0.42, 0.1, 0.96), [R * 0.24, R * 0.2, R * 0.16], { ...H, both: 1, k: 0.05, cut: 1 });
  const inVest = (x, y) => y < ySh + 0.05 && y > yW - 0.075, open = (y) => 0.03 + 0.42 * (y - yW + 0.05) * (y > yW - 0.05 ? 1 : 0);
  F.paint((x, y, z, nx, ny, nz) => { const ax = Math.abs(x), u = (y - HY) / R; if (y > yN - 0.01 && ax < R * 1.3) return mixL(mixC2(fur, furL, 0.5 * sst(-0.1, 0.7, u)), furD, 0.55 * sst(-0.15, -0.95, u) + 0.35 * sst(0.4, 0.16, Math.hypot(ax / R - 0.42, u - 0.08))); return mixL(fur, furD, 0.5 * sst(0.1, -0.75, ny) + 0.14 * (0.5 + 0.5 * Math.sin(x * 31 + y * 27) * Math.sin(z * 29 - y * 21))); });
  // 배자: 앞이 벌어진 조끼와 흰 털 가선
  const arm = (x) => Math.abs(x) > d.shoulderW * 0.86;
  F.mark((x, y, z, nx, ny, nz) => (arm(x) || !inVest(x, y) || (z > 0 && Math.abs(x) < open(y)) ? 1 : -1), (x, y, z, nx, ny) => mixL(vest, vD, 0.55 * sst(0.2, -0.6, ny) + 0.25 * (Math.sin(y * 60 + Math.abs(x) * 20) > 0.8)));
  F.mark((x, y, z) => { const u = (y - HY) / R, a = Math.abs(x) / R, w = z / R; return y < yN || w < 0.5 ? 1 : Math.min(Math.hypot(a / 0.135, (u + 0.135) / 0.085) - 1, a < 0.02 && u < -0.15 && u > -0.36 ? -1 : 1); }, '#e8788e');
  F.mark((x, y, z) => { const u = (y - HY) / R, a = Math.abs(x) / R; return y < yN || z < R * 0.6 ? 1 : Math.hypot(a / 0.16, (u + 0.5) / 0.075) - 1; }, '#5a1c2c');
  F.mesh(B, { cell: 0.036, fine: manFine(F, c, v, { head: R * 0.085, hand: 0.021, foot: 0.026 }) });
  const HF = F.part(isHead), TF = F.part(isTrunk), LS = (P, p, dir, to, o) => lock(B, F, P.hit(p, dir), to, o);
  for (const s of [1, -1]) {
    const q = HF.hit(h(s * 0.4, 0.1, 0.3), [s * 0.2, 0, 1]), w = R * 0.235, n = [q.n[0] * 0.55 + s * 0.16, 0.04, 1]; eye(B, G, q.p.map((a, i) => a + n[i] * R * 0.04), n, s, { w, up: w * 0.92, lo: w * 0.72, lw: R * 0.055, bulge: 1.6, tilt: 0.3, frown: 0.95, col: '#ffe4ea', iris: look.eyes, irisR: w * 0.66, pupil: 'round', line: '#2a1430', bone: 'eyes' });
    B.box(R * 0.105, R * 0.17, R * 0.05, '#fffdf4', { bone: 'head', pos: at('head', h(s * 0.058, -0.5, 1.0)), rot: [0.1, s * 0.12, 0] });
    for (let i = 0; i < 3; i++) LS(HF, h(0, -0.3 - i * 0.03, 0.3), [s * 0.36, 0, 1], [s, 0.14 - i * 0.16, 0.12], { len: R * 0.95, w: R * 0.02, th: R * 0.02, up: 0.22, bend: [0, -0.22, -0.3], col: '#ffffff', bone: 'head', row: 3, sink: 0 });
    for (let i = 0; i < 6; i++) { const t = i / 5; LS(HF, h(0, 0.02 - t * 0.55, -0.02), [s, 0.1 - t * 0.35, 0.1 - t * 0.1], [s * 0.55, -0.55 - t * 0.5, -0.55], { len: R * (0.5 + 0.12 * Math.sin(i * 2.4)), w: R * 0.17, up: 0.42, col: furL, tip: furD, bone: 'head' }); }
    // 귀: 납작하고 긴 두 마디. 왼쪽은 끝이 꺾였다
    const Ln = s > 0 ? 'L' : 'R', e0 = rig.world[rig.index['ear' + Ln]], t0 = rig.world[rig.index['tip' + Ln]], bent = s > 0, E = bent ? [[e0.x - s * 0.02, e0.y - 0.06, e0.z, 0.05], [e0.x + s * 0.012, e0.y + 0.1, e0.z - 0.015, 0.078], [t0.x, t0.y - 0.02, t0.z, 0.09], [t0.x + 0.075, t0.y + 0.03, t0.z + 0.05, 0.086], [t0.x + 0.17, t0.y - 0.08, t0.z + 0.13, 0.066], [t0.x + 0.22, t0.y - 0.21, t0.z + 0.17, 0.012]] : [[e0.x - s * 0.02, e0.y - 0.06, e0.z, 0.05], [e0.x + s * 0.012, e0.y + 0.1, e0.z - 0.015, 0.078], [t0.x, t0.y, t0.z, 0.09], [t0.x + s * 0.03, t0.y + 0.17, t0.z - 0.04, 0.076], [t0.x + s * 0.045, t0.y + 0.3, t0.z - 0.09, 0.044], [t0.x + s * 0.045, t0.y + 0.37, t0.z - 0.125, 0.008]];
    const w2 = (t) => { const k = sst(0.32, 0.52, t); return { ['ear' + Ln]: 1 - k, ['tip' + Ln]: k }; }, rf = bent ? [0.75, 0.55, 0.35] : [0.96, 0.05, 0.22];
    ribbon(B, E.map(([x, y, z, r]) => [x, y, z, r * 0.34 + 0.004, r]), (t) => (t > 0.88 ? furD : fur), w2, { n: 16, seg: 9, ref: rf });
    const off = bent ? [-0.02, 0.026, 0.03] : [s * 0.008, 0, 0.032]; ribbon(B, E.slice(1).map(([x, y, z, r], i) => [x + off[0] * (i > 1 ? 1 : 0.4), y + (i > 1 ? off[1] : 0), z + off[2] * (r / 0.08), 0.006, r * 0.6]), pink, (t) => w2(0.2 + t * 0.8), { n: 13, seg: 7, ref: rf });
  }
  // 정수리 솜털, 가슴 털, 꼬리
  for (let i = 0; i < 7; i++) { const x = (i - 3) / 3; LS(HF, h(x * 0.12, 0.6, 0.1), [x * 0.35, 1, 0.25], [x * 0.8, 0.5, 0.5], { len: R * 0.42, w: R * 0.13, up: 0.7, bend: [0, -0.3, 0.2], col: furL, tip: fur, bone: 'head', line: false }); }
  for (let r = 0; r < 3; r++) for (const x of [-0.5, -0.17, 0.17, 0.5]) LS(TF, [0, ySh + 0.02 - r * 0.075, 0], [x * (0.75 - r * 0.14), 0.05, 1], [x * 0.35, -1, 0.15], { len: 0.12, w: 0.05, up: 0.3, col: furL, tip: fur, bone: 'chest', line: false });
  for (let i = 0; i < 30; i++) { const y = 1 - (2 * (i + 0.5)) / 30, a = i * 2.399, r = Math.sqrt(1 - y * y), n = [Math.cos(a) * r, y, Math.sin(a) * r - 0.25], w = rig.world[rig.index.puff]; lock(B, F, { p: [w.x + n[0] * 0.05, w.y + n[1] * 0.05, w.z - 0.05 + n[2] * 0.05], n }, [n[0], n[1] + 0.2, n[2]], { len: 0.1, w: 0.045, th: 0.03, up: 0.7, bend: [0, 0, 0], col: furL, tip: furD, bone: 'puff', line: i % 2 ? false : undefined }); } B.orb(0.085, fur, { bone: 'puff', pos: [0, 0, -0.05] }, 12, 9);
  // 조끼 가선(흰 털)과 단추, 등에 달무늬
  for (const s of [1, -1]) { const E = [[yW - 0.07, 0.03], [yW + 0.06, 0.07], [yC, 0.12], [ySh, 0.17]].map(([y, x]) => TF.hit([s * x * 0.5, y, 0], [s * x * 1.9, 0, 1]).p); ribbon(B, E.map((p) => [p[0], p[1], p[2] + 0.004, 0.02]), furL, (t) => ({ hips: Math.max(0, 1 - t * 3) * 0.6, spine: t < 0.55 ? 1 - Math.max(0, 1 - t * 3) * 0.6 : 0, chest: t >= 0.55 ? 1 : 0 }), { n: 12, seg: 7 });
    const an = 'arm' + (s > 0 ? 'L' : 'R'); ring(B, [s * d.shoulderW, ySh - 0.045, 0], 0.098, 0.1, 0.026, 0.02, furL, { [an]: 1 }, { seg: 16 });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, n = [Math.cos(a), -0.1, Math.sin(a)]; lock(B, F, { p: [s * d.shoulderW + n[0] * 0.108, ySh - 0.05, n[2] * 0.11], n }, [n[0] * 0.3, -1, n[2] * 0.3], { len: 0.06, w: 0.026, up: 0.5, col: furL, tip: furD, bone: an, line: false }); } }
  { const M = [], n = 30; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, q = TF.hit([Math.cos(a) * 0.075, yC + 0.04 + Math.sin(a) * 0.075, 0], [0, 0, -1]); M.push(q); } const m = TF.hit([0, yC + 0.04, 0], [0, 0, -1]); G.orb(0.072, '#ffe9a0', { bone: 'chest', pos: at('chest', [m.p[0], m.p[1], m.p[2] + 0.002]), scale: [1, 1, 0.14] }, 18, 9); void M; }
  // 허리띠와 이마에 질끈 동여맨 무명 띠
  const top = yW + 0.0; ring(B, [0, top, 0.022], 0.232, 0.222, 0.03, 0.013, '#e8c24a', { hips: 0.5, spine: 0.5 }, { seg: 28 }); for (const s of [1, -1]) { B.orb(0.04, '#e8c24a', { bone: 'tieA', pos: [-0.04 + s * 0.045, 0.02, 0.02], scale: [1.3, 0.75, 0.5], rot: [0, 0, s * 0.35] }, 10, 7); B.sweep([[0, 0, 0.018], [s * 0.03, -0.1, 0.024], [s * 0.045, -0.21, 0.028], [s * 0.05, -0.24, 0.02]].map(([x, y, r]) => ({ p: [x - 0.04, y, 0.018], rx: r, rz: 0.006, col: '#e8c24a' })), { seg: 7, bone: 'tieA', ref: [0, 0, 1] }); }
  { const N = 26; for (const [o, col] of [[0, '#fff8ec'], [PI, '#d8523f']]) B.sweep(Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * TAU, q = HF.hit(h(0, 0.38, -0.1), [Math.cos(a), 0.14 - Math.sin(a) * 0.1, Math.sin(a)]), k = Math.sin(a * 9 + o) * 0.018; return { p: at('head', [q.p[0] + q.n[0] * (0.012 + Math.cos(a * 9 + o) * 0.012), q.p[1] + k, q.p[2] + q.n[2] * (0.012 + Math.cos(a * 9 + o) * 0.012)]), r: 0.021, col }; }), { seg: 6, bone: 'head', ref: [0, 1, 0] });
    for (const [x, l] of [[0.03, 0.26], [-0.03, 0.2]]) B.sweep([[0, 0, 0.02], [x, -l * 0.5, 0.026], [x * 1.8, -l, 0.03]].map(([a, y, r]) => ({ p: [a, y, 0], rx: r, rz: 0.006, col: '#fff8ec' })), { seg: 6, bone: 'bandA', ref: [0, 0, 1] }); B.orb(0.034, '#d8523f', { bone: 'bandA', pos: [0, 0.01, 0.01] }, 9, 7); }
  // 떡메: 굵은 통나무 머리, 한쪽에 찰떡이 붙어 늘어진다
  { const b = 'handR', y = -0.085, Z = 1.0, w1 = '#b98a52', w2 = '#8a5f34', w3 = '#e0b87c';
    B.sweep([[-0.34, 0.03], [-0.3, 0.036], [0.3, 0.03], [Z, 0.034], [Z + 0.2, 0.034]].map(([z, r]) => ({ p: [0, y, z], r, col: '#7a5030' })), { seg: 9, bone: b, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' }); ring2(B, b, [0, y, 0.02], 0.037, 0.07, '#efe4cc'); ring2(B, b, [0, y, 0.34], 0.036, 0.05, '#d8523f');
    B.sweep([[-0.34, 0.15], [-0.33, 0.172], [-0.2, 0.182], [0, 0.176], [0.2, 0.182], [0.33, 0.172], [0.34, 0.15]].map(([q, r]) => ({ p: [0, y + q, Z], r, col: Math.abs(q) > 0.32 ? w3 : w1 })), { seg: 20, bone: b, ref: [0, 0, 1], capStart: 'flat', capEnd: 'flat' });
    for (const q of [-0.24, 0.24]) B.sweep([[-0.028, 0.18], [-0.024, 0.196], [0.024, 0.196], [0.028, 0.18]].map(([e, r]) => ({ p: [0, y + q + e, Z], r, col: w2 })), { seg: 20, bone: b, ref: [0, 0, 1] });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, r = 0.181; B.tube([Math.cos(a) * r, y - 0.19, Z + Math.sin(a) * r], [Math.cos(a + 0.12) * r, y + 0.17, Z + Math.sin(a + 0.12) * r], 0.005, 0.004, 4, w2, { bone: b }); }
    for (const [x, z, r, q] of [[0, 0, 0.13, 0.35], [0.075, 0.06, 0.075, 0.345], [-0.08, 0.03, 0.07, 0.345], [0.03, -0.085, 0.07, 0.345]]) B.orb(r, '#fffaf0', { bone: b, pos: [x, y - q, Z + z], scale: [1, 0.42, 1] }, 14, 8);
    for (const [x, z, l] of [[0.05, 0.05, 0.16], [-0.06, 0.02, 0.1], [0.0, -0.07, 0.13]]) B.sweep([{ p: [x, y - 0.37, Z + z], r: 0.034, col: '#fffaf0' }, { p: [x * 1.1, y - 0.37 - l * 0.6, Z + z], r: 0.014 }, { p: [x * 1.1, y - 0.37 - l, Z + z], r: 0.022 }, { p: [x * 1.1, y - 0.39 - l, Z + z], r: 0.008 }], { seg: 7, bone: b, ref: [0, 0, 1], capEnd: 'round' }); }
  const geometry = B.build(); void yH; void vL; return { rig, dims: d, geometry, glowGeometry: G.build(), height: h(0, 2.2, 0)[1], dangles: K.dangles };
}
const mixC2 = (a, b, t) => mix(a, b, cl(t, 0, 1));
const ring2 = (B, bone, p, r, h, col) => B.sweep([{ p: [p[0], p[1], p[2] - h], r: r * 0.95, col }, { p: [p[0], p[1], p[2] - h * 0.8], r: r * 1.12, col }, { p: [p[0], p[1], p[2] + h * 0.8], r: r * 1.12, col }, { p: [p[0], p[1], p[2] + h], r: r * 0.95, col }], { seg: 10, bone, ref: [0, 1, 0] });

// ------------------------------------------------------------------ 흉내범: 할머니의 치마저고리를 입고 두 발로 선 범
function buildMimic(look) {
  const fur = look.skin, furB = '#b8652a', bel = look.belly, st = look.stripes, skirt = '#7d5a78', skD = '#553c58', skL = '#a07f9c', jeo = '#e8dcc4', jeD = '#b9a988', white = '#f6f1e6', red = '#a8485a', H = { bone: 'head' };
  const K = kit({ thigh: 0.31, shin: 0.31, ankle: 0.07, hipW: 0.13, legDrop: 0.04, spineY: 0.14, chestY: 0.25, shoulderY: 0.13, shoulderW: 0.3, neckY: 0.17, upperArm: 0.32, foreArm: 0.31, headR: 0.25 },
    ({ rel, h, d }) => [['eyes', 'head', ...rel(h(0, 0.12, 0.8))], ['jaw', 'head', ...rel(h(0, -0.3, 0.2))], ['tA', 'hips', 0, -0.12, -0.2], ['tB', 'tA', 0, -0.3, -0.2], ['tC', 'tB', 0.0, -0.06, -0.3], ['tD', 'tC', 0, 0.16, -0.24], ['skA', 'hips', 0, -0.25, 0], ['tieA', 'chest', 0.06, -0.06, 0.3], ['knot', 'head', ...rel(h(0, -0.2, -1.12))], ...SIDES.map(([n]) => ['slv' + n, 'fore' + n, 0, -d.foreArm * 0.4, 0])],
    () => [{ name: 'tB', rest: [0, -0.3, -0.75], grav: 0.12, hold: 1.2, drag: 0.09, k: 46, damp: 5, max: 0.8, sway: 0.16 }, { name: 'tC', rest: [0, 0.4, -0.8], grav: 0.12, hold: 1.2, drag: 0.1, k: 42, damp: 5, max: 0.9, sway: 0.22 }, { name: 'tD', rest: [0, 0.9, -0.5], grav: 0.1, hold: 1.1, drag: 0.11, k: 40, damp: 5, max: 1.0, sway: 0.3 }, { name: 'skA', rest: [0, -1, 0], grav: 0.9, hold: 1, drag: 0.08, k: 60, damp: 6, max: 0.45 },
      { name: 'tieA', rest: [0.08, -1, 0.12], grav: 1, hold: 0.4, drag: 0.1, k: 50, damp: 5, max: 1.1, limit: (q) => { if (q.z < 0.04) q.z = 0.04; } }, { name: 'knot', rest: [0, -0.8, -0.5], grav: 1, hold: 0.5, drag: 0.12, k: 48, damp: 5, max: 1 }, ...SIDES.map(([n]) => ({ name: 'slv' + n, rest: [0, -1, -0.1], grav: 1.1, hold: 0.25, drag: 0.11, k: 45, damp: 5, max: 1.2 }))]);
  const { d, R, L, h, rig, B, G, at, hy: HY, c } = K, { yH, yW, yC, ySh, yN } = L, k = R / 0.118, hc = h(0, 0.02, -0.05), t3 = (x, y, z) => [hc[0] + x * k, hc[1] + y * k, hc[2] + z * k];
  const v = { hip: [0.2, 0.18], belly: [0.22, 0.2, 0.02], chest: [0.26, 0.19], neck: 0.13, arm: [0.104, 0.096, 0.085, 0.106, 0.082], fist: 0.108, leg: [0.13, 0.12, 0.09, 0.1, 0.078], foot: [0.115, 0.065, 0.28] };
  const F = new Flesh(rig, { sym: true, k: 0.06, ao: 0.45 });
  man(F, c, v, { mus: 0.25, hands: ['claw', 'claw'], k: 0.08 });
  // 범의 머리: 둥근 이마, 넓은 광대, 짧고 묵직한 주둥이
  F.ball(t3(0, 0.045, 0), [0.122 * k, 0.108 * k, 0.125 * k], { ...H, k: 0.06 }); F.ball(t3(0.074, 0, 0.045), [0.062 * k, 0.066 * k, 0.066 * k], { ...H, both: 1, k: 0.05 }); F.limb(t3(0, 0.052, 0.07), t3(0, 0.018, 0.175), 0.05 * k, 0.036 * k, { ...H, k: 0.045, sq: [0.85, 1, 1] });
  F.ball(t3(0.031, -0.018, 0.158), [0.042 * k, 0.037 * k, 0.05 * k], { ...H, both: 1, k: 0.02 }); F.ball(t3(0.056, 0.088, 0.085), [0.048 * k, 0.02 * k, 0.042 * k], { ...H, both: 1, k: 0.022, rot: [0.35, 0.35, 0.3] }); F.ball(t3(0.07, 0.04, 0.142), 0.03 * k, { ...H, both: 1, k: 0.05, cut: 1 }); F.ball(t3(0, 0.024, 0.2), [0.023 * k, 0.013 * k, 0.013 * k], { ...H, k: 0.012 });
  const HL = (x, y, z) => [x / k, (y - hc[1]) / k, (z - hc[2]) / k], inH = (y) => y > yN - 0.03;
  F.paint((x, y, z, nx, ny) => { const [, u] = HL(x, y, z); return inH(y) ? mixL(fur, furB, sst(0.06, 0.15, u) * 0.8) : mixL(fur, furB, 0.45 * sst(0.2, -0.7, ny)); });
  F.mark((x, y, z) => { const [a, u, w] = HL(Math.abs(x), y, z); return inH(y) && z > 0 ? Math.min(Math.hypot(a / 0.078, (u + 0.03) / 0.055, (w - 0.18) / 0.075) - 1, Math.hypot((a - 0.062) / 0.03, (u - 0.098) / 0.016, (w - 0.1) / 0.08) - 1, u + 0.045 + 0.01 * Math.sin(w * 70)) : 1; }, bel);
  F.mark((x, y, z) => { if (inH(y)) return 1; const ax = Math.abs(x), q = ax > d.shoulderW * 0.8 ? y * 13 + Math.sin(z * 20) * 0.2 : y * 11 + 0.4, e = Math.abs(q - Math.floor(q) - 0.5), lo = y < 0.12 || (ax > d.shoulderW * 0.8 && y < ySh - d.upperArm - d.foreArm - 0.02); return lo ? 1 : e - 0.17; }, st);
  F.mark((x, y, z) => { const [a, u, w] = HL(Math.abs(x), y, z); return Math.hypot(a / 0.026, (u - 0.026) / 0.0165, (w - 0.206) / 0.03) - 1; }, '#a8483e');
  F.mark((x, y, z, nx, ny) => { const [a, u, w] = HL(Math.abs(x), y, z); return w > 0.09 && u < 0 && ny < -0.6 && a < 0.055 ? -1 : 1; }, '#7a2f38');
  F.mesh(B, { cell: 0.042, fine: manFine(F, c, v, { head: R * 0.09, hand: 0.026, foot: 0.03 }) });
  const HF = F.part(isHead), TF = F.part(isTrunk);
  handClaws(B, c, 1, v.fist, '#f2ead6', 0.07); handClaws(B, c, -1, v.fist, '#f2ead6', 0.07); toeNails(B, c, v, '#f2ead6');
  { const J = new Flesh(rig, { k: 0.03 }); J.limb(t3(0, -0.066, 0.05), t3(0, -0.066, 0.152), 0.05 * k, 0.034 * k, { bone: 'jaw', sq: [0.9, 1.5, 1] }); J.ball(t3(0, -0.074, 0.165), [0.032 * k, 0.026 * k, 0.026 * k], { bone: 'jaw' }); J.paint(() => bel); J.mark((x, y, z, nx, ny) => 0.5 - ny, '#8e3a44'); J.mesh(B, { cell: 0.02 * k }); }
  for (const s of [1, -1]) {
    horned(B, 'head', [t3(s * 0.034, -0.035, 0.175), t3(s * 0.037, -0.08, 0.186), t3(s * 0.034, -0.125, 0.17)], 0.0125 * k, '#f7f0e0', { n: 4 }); horned(B, 'jaw', [t3(s * 0.024, -0.05, 0.155), t3(s * 0.027, -0.03, 0.16), t3(s * 0.027, -0.008, 0.154)], 0.0085 * k, '#f7f0e0', { n: 3 });
    const q = HF.hit(t3(s * 0.02, 0.05, 0.02), [s * 0.5, 0, 0.86]); eye(B, G, q.p.map((a, i) => a + q.n[i] * 0.007 * k), [q.n[0] * 0.7 + s * 0.06, q.n[1] * 0.4 + 0.12, q.n[2] + 0.35], s, { bulge: 1.9, w: 0.04 * k, up: 0.028 * k, lo: 0.02 * k, lw: 0.0088 * k, tilt: 0.36, frown: 0.75, col: '#fff0c0', iris: look.eyes, irisR: 0.024 * k, pupil: 'slit', line: '#3a1c10', bone: 'eyes' });
    for (let i = 0; i < 3; i++) lock(B, F, { p: t3(s * 0.052, -0.012 - i * 0.012, 0.18), n: [s * 0.7, 0, 0.7] }, [s, 0.12 - i * 0.16, 0.05], { len: 0.13 * k, w: 0.0024 * k, th: 0.0024 * k, up: 0.2, bend: [0, -0.3, -0.35], col: '#ffffff', bone: 'head', row: 3, sink: 0 });
    for (let i = 0; i < 6; i++) { const t = i / 5; lock(B, F, HF.hit(t3(0, 0.01 - t * 0.07, 0), [s, 0.3 - t * 1.3, 0.16]), [s * 0.62, -0.1 - t * 0.8, -0.5], { len: (0.1 + 0.035 * Math.sin(i * 2.1)) * k, w: 0.034 * k, up: 0.42, col: t < 0.3 ? fur : bel, tip: i % 2 ? st : bel, bone: 'head' }); }
    const o = t3(0, 0.03, 0.01), S = (pts, w, kk) => stroke(B, HF, pts.map((e) => [o, e]), w * k, st, kk);
    if (s > 0) S([[0, 0.4, 0.98], [0, 0.7, 0.75], [0, 0.95, 0.4]], 0.009, { fat: 1, n: 5 });
    for (const [y, z, w, e] of [[0.62, 0.9, 0.0085, 0.42], [0.86, 0.66, 0.0105, 0.58]]) S([[s * 0.09, y, z], [s * e * 0.6, y * 0.98, z + 0.02], [s * e * 1.2, y * 0.82, z - 0.08]], w, { n: 5 });
    for (const [y, z, w, l] of [[0.3, 0.42, 0.0085, 0.24], [0.0, 0.34, 0.0105, 0.3], [-0.34, 0.3, 0.0115, 0.3]]) S([[s, y, z - 0.1], [s, y - 0.06, z - 0.1 + l * 0.6], [s, y + 0.02, z - 0.08 + l * 1.3]], w, { n: 5 });
    // 머릿수건을 뚫고 솟은 귀
    ear(B, t3(s * 0.088, 0.118, -0.02), [s * 0.62, 1, -0.05], [s * 0.3, 0, 1], { h: 0.06 * k, w: 0.05 * k, round: 1, col: furB, tip: '#2a1a16', inn: '#e8b09a' });
  }
  // 머릿수건: 이마를 감싸고 뒤에서 묶었다
  { hood(B, HF, t3(0, 0.05, -0.01), { n: 44, m: 12, end: (a) => 1.36 + 0.5 * sst(0.25, -0.9, Math.sin(a)) - 0.1 * sst(0.7, 1, Math.sin(a)), lift: (a, t) => 0.018 + 0.007 * Math.sin(a * 7 + t * 9) * t + 0.01 * sst(0.9, 1, t), col: (a, t) => mix(white, '#c4b8a4', 0.6 * sst(0.93, 1, t) + 0.35 * Math.max(0, Math.sin(a * 7 + t * 9 + 0.9)) * t) });
    B.orb(0.05, white, { bone: 'knot', pos: [0, 0.02, 0.0], scale: [1.2, 0.8, 0.8] }, 10, 7); for (const s of [1, -1]) B.sweep([[0, 0, 0, 0.022], [s * 0.05, -0.08, -0.03, 0.04], [s * 0.075, -0.2, -0.05, 0.05], [s * 0.08, -0.25, -0.05, 0.03]].map(([x, y, z, r]) => ({ p: [x, y, z], rx: r, rz: 0.008, col: white })), { seg: 7, bone: 'knot', ref: [0, 0, 1] }); }
  // 저고리: 몸판, 깃과 동정, 고름, 넓은 소매
  const jt = ySh + 0.05, jl = jt - (yC - 0.07); drape(B, { top: jt, len: jl, r0: [0.21, 0.185], r1: [0.35, 0.312], n: 46, m: 8, pow: 0.34, z0: -0.01, z1: 0.008, pleat: [7, 0.02], hem: ragged(9, 0.03, 4), skin: (x, y) => { const t = sst(yC + 0.06, yC - 0.1, y); return { chest: 1 - t * 0.6, spine: t * 0.6 }; }, col: (t, a) => mixL(jeo, jeD, 0.25 * t + (Math.sin(a * 7) > 0.7 ? 0.3 : 0)) });
  const JP = (x, y) => { const a = Math.asin(cl(x / 0.33, -1, 1)), t = cl((jt - y) / jl, 0, 1), e = Math.pow(t, 0.34); return [x, y, lerp(-0.01, 0.008, t) + lerp(0.185, 0.312, e) * Math.cos(a) + 0.012]; };
  for (const [s, x1, w, col, lf] of [[-1, 0.06, 0.03, jeD, 0], [1, -0.1, 0.034, skirt, 0.008], [1, -0.082, 0.014, white, 0.016]]) ribbon(B, [[s * 0.13, jt + 0.012, 0.0, w, 0.012], ...[0.14, 0.34, 0.55, 0.78, 1].map((t) => { const p = JP(lerp(s * 0.14, x1, t), jt - jl * t * 0.98); return [p[0], p[1], p[2] + lf, w, 0.01]; })], col, (t) => ({ chest: 1 }), { n: 14, seg: 7, ref: [0, 0, 1], cap: 'flat' });
  for (const s of [1, -1]) { B.orb(0.05, red, { bone: 'tieA', pos: [-0.03 + s * 0.05, 0.02, 0.028], scale: [1.3, 0.7, 0.4], rot: [0, 0, s * 0.4] }, 10, 7); B.sweep([[0, 0, 0.02], [s * 0.03, -0.16, 0.026], [s * 0.05, -0.36, 0.032], [s * 0.055, -0.42, 0.024]].map(([x, y, r]) => ({ p: [x - 0.03, y, 0.028], rx: r, rz: 0.006, col: red })), { seg: 7, bone: 'tieA', ref: [0, 0, 1] }); }
  for (const [Ln, s] of SIDES) {
    const x = s * d.shoulderW, yE = ySh - d.upperArm, yR = yE - d.foreArm, sw = (px, y) => { const a = sst(yE + 0.08, yE - 0.08, y), b = sst(yR + 0.24, yR + 0.06, y); return { ['arm' + Ln]: 1 - a, ['fore' + Ln]: a * (1 - b), ['slv' + Ln]: a * b }; };
    drape(B, { x0: x * 0.98, top: ySh + 0.145, len: ySh + 0.145 - yR - 0.09, r0: [0.125, 0.135], r1: [0.148, 0.18], n: 26, m: 12, pow: 0.6, pleat: [5, 0.05], hem: ragged(7, 0.09, s + 5), skin: sw, col: (t, a) => (t > 0.9 ? red : mixL(jeo, jeD, 0.3 * t + (Math.sin(a * 5 + t * 6) > 0.75 ? 0.3 : 0))) });
  }
  // 치마: 가슴에서 부풀어 내려오는 큰 주름치마. 앞자락이 찢겨 털발이 보인다
  const top = yC - 0.02, len = top - 0.13, base = skirtSkin(d, yH + 0.02, len * 0.62, 0.55), sk = (x, y) => { const w = base(x, y), t = sst(yH, yH - 0.3, y) * 0.45, o = {}; for (const n in w) o[n] = w[n] * (1 - t); o.skA = t; if (y > yH) { const u = sst(yH, yW + 0.05, y); return { hips: 1 - u, spine: u }; } return o; };
  drape(B, { top, len, r0: [0.29, 0.262], r1: [0.48, 0.45], n: 84, m: 9, pow: 0.62, pleat: [22, 0.055], hem: ragged(13, 0.1, 9), skin: sk, col: (t, a) => (Math.sin(a * 22) > 0.45 ? mixL(skL, skirt, 0.45 + t * 0.4) : t > 0.93 ? skD : mixL(skirt, skD, 0.25 + t * 0.4 + (Math.sin(a * 22) < -0.6 ? 0.35 : 0))) });
  drape(B, { top: top + 0.045, len: 0.09, r0: [0.29, 0.262], r1: [0.296, 0.268], n: 40, m: 2, skin: () => ({ spine: 0.7, chest: 0.3 }), col: () => white });
  // 헝겊을 덧댄 자리
  { const w = rig.world[rig.index.skA]; for (const [a, y, z, col, r] of [[1.2, 0.5, 0.17, '#8d9a62', 0.2], [2.2, 0.32, 0.15, '#c98a4a', -0.25]]) { const t = Math.pow((top - y) / len, 0.62), rr = [lerp(0.29, 0.48, t) + 0.03, lerp(0.262, 0.45, t) + 0.03]; B.box(z, z * 0.9, 0.012, col, { bone: 'skA', pos: [Math.cos(a) * rr[0] - w.x, y - w.y, Math.sin(a) * rr[1] - w.z], rot: [-0.32, PI / 2 - a, r], order: 'YXZ' }); } }
  // 꼬리: 치마 밑으로 빠져나와 끝이 들린다
  { const W = ['tA', 'tB', 'tC', 'tD'].map((n) => rig.world[rig.index[n]]), end = [W[3].x, W[3].y + 0.2, W[3].z - 0.08], P = [...W.map((w) => [w.x, w.y, w.z]), end], wt = (t) => { const f = cl(t * 4, 0, 3.999), i = Math.floor(f), e = f - i, N = ['tA', 'tB', 'tC', 'tD'], b = sst(0.7, 1, e) * 0.5, a = sst(0.3, 0, e) * 0.5, o = { [N[i]]: 1 - (i < 3 ? b : 0) - (i > 0 ? a : 0) }; if (i < 3) o[N[i + 1]] = b; if (i > 0) o[N[i - 1]] = a; return o; };
    ribbon(B, P.map(([x, y, z], i) => [x, y, z, [0.07, 0.068, 0.062, 0.056, 0.03][i]]), (t) => (t > 0.86 || Math.abs((t * 8) % 1 - 0.5) < 0.2 ? st : fur), wt, { n: 40, seg: 11, ref: [1, 0, 0] }); }
  void TF; const geometry = B.build(); return { rig, dims: d, geometry, glowGeometry: G.build(), height: h(0, 1.5, 0)[1], dangles: K.dangles };
}

// 사람인 척: 두 손을 모으고 고개를 숙인 채 서 있다가, 들키면 와락 몸을 편다
function mimicForm(m) {
  const up = m.afterUpdate, I = m.I, b = m.bones; let sham = 0, look = 0, t = Math.random() * 9;
  const T = {}; for (const [n, r] of [['armL', [-0.62, 0.35, 0.22]], ['armR', [-0.62, -0.35, -0.22]], ['foreL', [-1.12, -0.62, 0]], ['foreR', [-1.12, 0.62, 0]], ['handL', [0.2, 0, 0]], ['handR', [0.2, 0, 0]], ['spine', [0.12, 0, 0]], ['chest', [0.1, 0, 0]], ['hips', [0, 0, 0]], ['legL', [0, 0, 0.02]], ['legR', [0, 0, -0.02]], ['shinL', [0, 0, 0]], ['shinR', [0, 0, 0]]]) if (I[n] !== undefined) T[I[n]] = r;
  m.look = 0; m.setSham = (on) => { m.sham = on; };
  m.afterUpdate = (dt) => {
    up.call(m, dt); t += dt; sham += ((m.sham && !m.dead ? 1 : 0) - sham) * Math.min(1, dt * (m.sham ? 3 : 12)); look += (m.look - look) * Math.min(1, dt * 2);
    if (m.dead) return; if (I.jaw !== undefined) b[I.jaw].rotation.x += (m.action ? 0.55 : 0.12 + 0.05 * Math.sin(t * 1.7)) * (1 - sham);
    if (sham > 0.01) { for (const i in T) { const r = b[i].rotation, q = T[i]; r.set(lerp(r.x, q[0], sham), lerp(r.y, q[1], sham), lerp(r.z, q[2], sham)); } b[I.head].rotation.set(lerp(b[I.head].rotation.x, 0.42, sham), lerp(b[I.head].rotation.y, look * 0.7, sham), lerp(b[I.head].rotation.z, Math.sin(t * 0.8) * 0.05, sham)); }
  };
}
// 야광귀: 훔친 신을 손에 들고 달아난다
function thiefForm(m) {
  const I = m.I; let held = null;
  m.carry = (on) => { if (on && !held) { const B = new Builder(); shoe(B, undefined, [0, 0, 0], 0.13, '#f6efe2', '#c8506a', [0.3, 0, 0]); held = new THREE.Mesh(B.build(), makeToon({ wx: false })); held.position.set(-0.03, -0.2, 0.05); m.bones[I.handL].add(held); } if (held) held.visible = !!on; };
}

export function duskBiped(look, defs) {
  if (look.dusk === 'rabbit') return {
    body: buildRabbit(look), defs: defs(),
    cfg: { toon: { rim: 0.75, detail: { s: 3.4, a: 0.16, w: 0.3, fur: true } }, lie: 0.24, foot: 0.2, waddle: 0.05,
      stance: { spine: [0.1, 0, 0], head: [-0.04, 0, 0], armL: [-0.75, 0.25, 0.2], foreL: [-1.15, -0.4, 0], armR: [-0.5, 0, -0.35], foreR: [-1.5, 0.2, 0], handR: [-0.55, 0, 0], legL: [-0.5, 0, 0.14], shinL: [0.9, 0, 0], legR: [-0.5, 0, -0.14], shinR: [0.9, 0, 0] },
      gait: { arm: 0.3, armR: 0.1, lean: 0.26, bounce: 2.4, kick: 0.9 }, runOver: { armR: [-0.55, 0, -0.35], foreR: [-1.6, 0.2, 0], handR: [-0.55, 0, 0], armL: [-0.7, 0.25, 0.2], foreL: [-1.2, -0.4, 0] } },
  };
  if (look.dusk === 'mimic') return {
    body: buildMimic(look), defs: defs(), init: mimicForm,
    cfg: { toon: { rim: 0.65, detail: { s: 2.4, a: 0.2, w: 0.32 } }, lie: 0.24, waddle: 0.04,
      stance: { spine: [0.3, 0, 0], head: [-0.24, 0, 0], armL: [-0.75, 0, 0.42], foreL: [-1.0, 0, 0], handL: [0.5, 0, 0], armR: [-0.75, 0, -0.42], foreR: [-1.0, 0, 0], handR: [0.5, 0, 0], legL: [-0.4, 0, 0.12], shinL: [0.75, 0, 0], legR: [-0.4, 0, -0.12], shinR: [0.75, 0, 0] },
      gait: { arm: 0.4, lean: 0.4, bounce: 1.1, hip: 1.3 }, runOver: { armL: [-0.9, 0, 0.4], armR: [-0.9, 0, -0.4], foreL: [-0.8, 0, 0], foreR: [-0.8, 0, 0], handL: [0.5, 0, 0], handR: [0.5, 0, 0] } },
  };
  return {
    body: buildGlow(look), defs: defs(), init: thiefForm,
    cfg: { toon: { rim: 0.95, detail: { s: 1.5, a: 0.26, w: 0.34 }, spec: { k: 0.1, p: 24 } }, lie: 0.14, waddle: 0.06,
      stance: { spine: [0.5, 0, 0], head: [-0.42, 0, 0], armL: [-0.75, 0, 0.42], foreL: [-1.05, 0, 0], handL: [0.55, 0, 0], armR: [-0.6, 0, -0.5], foreR: [-1.2, 0, 0], handR: [0.55, 0, 0], legL: [-0.7, 0, 0.2], shinL: [1.15, 0, 0], legR: [-0.7, 0, -0.2], shinR: [1.15, 0, 0] },
      gait: { arm: 0.7, lean: 0.5, bounce: 1.6, kick: 1.5 }, runOver: { armL: [-0.5, 0, 0.5], armR: [-0.5, 0, -0.5], foreL: [-1.1, 0, 0], foreR: [-1.1, 0, 0], handL: [0.4, 0, 0], handR: [0.4, 0, 0] } },
  };
}
void PI; void WHITE_UV;

// ------------------------------------------------------------------ 줄구렁이: 하늘에서 떨어져 썩은 동아줄. 세 가닥이 꼬인 몸, 골마다 검은 기운이 샌다
export function ropeSkin({ look, rig, B, G, curve, rAt, wAt, hp, K }) {
  const dry = '#c0924e', dryL = '#ecca86', rot = '#54391f', deep = '#1c1220', moss = '#5c6a34', glow = look.glow, H = { bone: 'head' }, nz = (a, b) => 0.5 + 0.5 * Math.sin(a * 3.1 + Math.sin(b * 2.3) * 1.7) * Math.sin(a * 1.3 - b * 1.9 + 1);
  const F0 = new Flesh(rig);
  const T = new THREE.Vector3(), Pt = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), memo = new Map();
  const frame = (u) => { const k = Math.round(u * 1e4); let f = memo.get(k); if (!f) { const t = cl(u / 10, 0, 1); curve.getPoint(t, Pt); curve.getTangent(t, T).normalize(); S.copy(X).addScaledVector(T, -T.x).normalize(); U.crossVectors(T, S); f = { p: Pt.toArray(), t: T.toArray(), s: S.toArray(), u: U.toArray() }; memo.set(k, f); } return f; };
  const thick = (u) => rAt(u) * 1.12 * (1 + 0.05 * Math.sin(u * 5.3) + 0.04 * Math.sin(u * 11.1)), at = (u, a, r) => { const f = frame(u), c = Math.cos(a), s = Math.sin(a); return [0, 1, 2].map((i) => f.p[i] + (f.u[i] * c + f.s[i] * s) * r); }, turn = (u) => u * 3.9;
  // 거죽: 정점이 가닥을 따라 돌아가 골이 또렷하다
  if (!Builder.replay) {
    const N = 200, Q = 24, st = 3, pos = [], cs = [], si = [], sw = [], idx = [], nor = [], c = new THREE.Color(), c2 = new THREE.Color();
    const bump = (j) => Math.sqrt(Math.abs(Math.sin((j / Q) * st * PI))), P = (i, j) => { const u = (i / N) * 9.9 + 0.02, r = thick(u) * (0.68 + 0.36 * bump(j)) * (i === 0 ? 0.3 : 1); return at(u, (j / Q) * TAU + turn(u), r); };
    for (let i = 0; i <= N; i++) for (let j = 0; j <= Q; j++) {
      const u = (i / N) * 9.9 + 0.02, p = P(i, j), a = P(Math.min(N, i + 1), j), b = P(Math.max(0, i - 1), j), e = P(i, j + 1), g = P(i, j - 1), n = V(e).sub(V(g)).cross(V(a).sub(V(b))).normalize(), f = frame(u), o = [p[0] - f.p[0], p[1] - f.p[1], p[2] - f.p[2]]; if (n.x * o[0] + n.y * o[1] + n.z * o[2] < 0) n.negate(); pos.push(...p); nor.push(n.x, n.y, n.z);
      const h = bump(j), fib = 0.5 + 0.5 * Math.sin(i * 2.1 + j * 7.3) , k = nz(u * 2.4, (j / Q) * 6 + u), under = o[1] < 0 ? 0.28 : 0; c.set(deep).lerp(c2.set(rot), cl(h * 1.5, 0, 1)).lerp(c2.set(k > 0.74 ? moss : dry), cl((h - 0.48) * 2.4, 0, 1) * (0.62 + 0.38 * fib)).lerp(c2.set(dryL), cl((h - 0.82) * 4, 0, 1) * 0.5 * fib * (k < 0.6 ? 1 : 0.2)).lerp(c2.set(rot), under + 0.45 * sst(0.7, 0.98, nz(u * 1.1 + 4, u * 0.7))); cs.push(c.r, c.g, c.b);
      const W = Object.entries(wAt(u)); for (let q = 0; q < 4; q++) { si.push(W[q] ? rig.index[W[q][0]] : 0); sw.push(W[q] ? W[q][1] : 0); }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < Q; j++) { const p = i * (Q + 1) + j, q = p + Q + 1; idx.push(p, p + 1, q + 1, p, q + 1, q); }
    { const a = V([pos[0], pos[1], pos[2]]), M = (90 * (Q + 1)) * 3, p0 = V([pos[M], pos[M + 1], pos[M + 2]]), p1 = V([pos[M + 3], pos[M + 4], pos[M + 5]]), q1 = V([pos[M + (Q + 2) * 3], pos[M + (Q + 2) * 3 + 1], pos[M + (Q + 2) * 3 + 2]]), n = p1.clone().sub(p0).cross(q1.clone().sub(p0)); void a; if (n.x * nor[M] + n.y * nor[M + 1] + n.z * nor[M + 2] < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } }
    const g = new THREE.BufferGeometry(), f = (a, k, C = THREE.Float32BufferAttribute) => new C(a, k); g.setAttribute('position', f(pos, 3)); g.setAttribute('normal', f(nor, 3)); g.setAttribute('color', f(cs, 3)); g.setAttribute('skinIndex', f(si, 4, THREE.Uint16BufferAttribute)); g.setAttribute('skinWeight', f(sw, 4)); g.setIndex(idx); B.add(g, null, {});
    // 골에서 새는 검은 기운
    for (const s of [0, 1, 2]) for (const [u0, u1] of [[0.8 + s * 0.5, 2.0 + s * 0.5], [3.4 + s * 0.6, 4.7 + s * 0.6], [6.4 + s * 0.5, 7.8 + s * 0.5]]) G.sweep(Array.from({ length: 23 }, (_, i) => { const t = i / 22, u = lerp(u0, u1, t); return { p: at(u, (s / 3) * TAU + turn(u), thick(u) * 0.74), r: 0.02 * Math.sin(PI * cl(t, 0.02, 0.98)) + 0.002, col: glow, w: wAt(u) }; }), { seg: 5, ref: [0, 1, 0] });
    // 풀려 나온 올
    for (let i = 0; i < 46; i++) { const u = 0.5 + (i / 46) * 8.9, a = i * 2.399, r = thick(u) * 0.98, p = at(u, a, r), q = at(u, a, r + 0.1), n = [q[0] - p[0], q[1] - p[1], q[2] - p[2]].map((v) => v * 10), f2 = frame(u), w = wAt(u), b = Object.entries(w).sort((x, y) => y[1] - x[1])[0][0], l = 0.09 + 0.09 * nz(i, 3); if (p[1] < 0.05) continue; lock(B, F0, { p, n }, [f2.t[0] * (i % 2 ? 1 : -1) + n[0] * 0.5, f2.t[1] * (i % 2 ? 1 : -1) + n[1] * 0.5, f2.t[2] * (i % 2 ? 1 : -1)], { len: l, w: 0.012, th: 0.009, up: 0.7, bend: [0, -0.5, 0], col: i % 3 ? dry : rot, tip: dryL, bone: b, row: 3, line: false }); }
    // 꼬리 끝: 가닥이 풀어헤쳐졌다
    const e = frame(0.05); for (let i = 0; i < 16; i++) { const a = i * 2.399, k = Math.sqrt((i + 0.5) / 16), d = [0, 1, 2].map((q) => -e.t[q] + (e.u[q] * Math.cos(a) + e.s[q] * Math.sin(a)) * 0.75 * k); lock(B, F0, { p: [e.p[0], e.p[1] + 0.02, e.p[2]], n: [e.u[0], 1, e.u[2]] }, d, { len: 0.34 + 0.16 * nz(i, 1), w: 0.028, th: 0.02, up: 0.15 * k, bend: [0, 0.12, 0], curl: (i % 3 - 1) * 0.4, col: i % 3 ? dry : rot, tip: i % 4 ? dryL : glow, bone: 't5', row: 4 }); }
  }
  // ---- 머리: 줄 끝을 옹쳐 맨 매듭이 뱀의 낯을 하고 있다
  const h = (x, y, z) => [x * K, hp[1] + y * K, hp[2] + z * K], hb = (p) => [p[0] - hp[0], p[1] - hp[1], p[2] - hp[2]], F = new Flesh(rig, { sym: true, k: 0.05, ao: 0.6 });
  F.limb(h(0, -0.2, -0.05), h(0, 0, -0.05), 0.15, 0.17, { bone: 'head', k: 0.06 }); F.ball(h(0, 0.05, -0.02), [0.182 * K, 0.128 * K, 0.18 * K], H); F.limb(h(0, 0.05, 0.1), h(0, 0.022, 0.38), 0.112 * K, 0.082 * K, { ...H, k: 0.07 }); F.ball(h(0, 0.02, 0.42), [0.098 * K, 0.056 * K, 0.06 * K], { ...H, k: 0.05 });
  F.limb(h(0.06, 0.12, 0.24), h(0.16, 0.165, 0.05), 0.03 * K, 0.04 * K, { ...H, both: 1, k: 0.03 }); F.ball(h(0.15, 0, -0.02), [0.085 * K, 0.092 * K, 0.13 * K], { ...H, both: 1, k: 0.06 }); F.limb(h(0.135, -0.012, 0.06), h(0.075, -0.016, 0.41), 0.038 * K, 0.03 * K, { ...H, both: 1, k: 0.035 }); F.ball(h(0.165, 0.09, 0.14), [0.055 * K, 0.046 * K, 0.075 * K], { ...H, both: 1, k: 0.03, cut: 1 }); F.ball(h(0.045, 0.062, 0.475), 0.015 * K, { ...H, both: 1, k: 0.01, cut: 1 });
  F.slab(h(0, -0.155, 0.32), [0.3 * K, 0.1 * K, 0.34 * K], 0.01, { ...H, cut: 1, k: 0.015 });
  const strand = (x, y, z) => Math.sin(Math.atan2(x, y - 0.02) * 13 + z * 16 * Math.sign(x || 1)), head = (x, y, z, ny) => { const f = strand(x, y, z); return [mix(f > 0.55 ? dryL : dry, rot, 0.45 * nz(x * 14 + 2, z * 9 + y * 6)), f < -0.45 ? deep : rot, f < -0.45 ? 0.75 : 0.25 * sst(0.2, -0.6, ny) + 0.35 * sst(0.1, 0.2, y)]; };
  F.paint((x, y, z, nx, ny) => { const q = hb([x, y, z]).map((v) => v / K); return ny < -0.6 && q[1] < -0.035 && q[2] > 0.04 ? '#5a1c34' : head(...q, ny); }); F.mesh(B, { cell: 0.04, fine: [{ box: [h(-0.28, -0.12, -0.2), h(0.28, 0.26, 0.56)], cell: 0.0165 * K }] });
  const HF = F.part(isHead), J = new Flesh(rig, { sym: true, k: 0.035, ao: 0.5 }), jb = { bone: 'jaw' };
  J.limb(h(0.12, -0.066, 0), h(0.058, -0.072, 0.36), 0.035 * K, 0.028 * K, { ...jb, both: 1 }); J.ball(h(0, -0.075, 0.375), [0.075 * K, 0.032 * K, 0.055 * K], { ...jb, k: 0.03 }); J.slab(h(0, -0.09, 0.18), [0.075 * K, 0.004 * K, 0.17 * K], 0.024 * K, { ...jb, k: 0.03 }); J.slab(h(0, 0.02, 0.2), [0.3 * K, 0.055 * K, 0.4 * K], 0.01, { ...jb, cut: 1, k: 0.012 });
  J.paint((x, y, z, nx, ny) => { const q = hb([x, y, z]).map((v) => v / K); return ny > 0.6 && Math.abs(q[0]) < 0.09 ? '#5a1c34' : head(q[0], -q[1], q[2], ny); }); J.mesh(B, { cell: 0.021 * K });
  const jw = rig.world[rig.index.jaw], jl = (p) => [p[0] - jw.x, p[1] - jw.y, p[2] - jw.z];
  for (const s of [1, -1]) {
    const q = HF.hit(h(s * 0.04, 0.09, 0.13), [s, 0.05, 0.36]); eye(B, G, q.p.map((v, i) => v + q.n[i] * 0.024 * K), [s * 0.95, 0.14, 0.7], s, { w: 0.07 * K, up: 0.05 * K, lo: 0.034 * K, tilt: 0.36, frown: 1.15, col: '#ffd890', iris: look.eyes, irisR: 0.052 * K, pupil: 'slit', line: '#140c12', lw: 0.015 * K, bulge: 1.7 });
    for (const [z, l, m] of [[0.4, 0.12, 0.018], [0.32, 0.05, 0.011], [0.25, 0.06, 0.012], [0.18, 0.045, 0.01]]) { const x = lerp(0.128, 0.07, (z - 0.1) / 0.32); horned(B, 'head', [h(s * x, -0.022, z), h(s * (x + 0.006), -0.022 - l * 0.55, z + 0.006), h(s * (x - 0.002), -0.022 - l, z - 0.014)], m * K, '#efe2c0', { n: 4, seg: 7, tip: '#ffffff' }); }
    for (const [z, l, m] of [[0.38, 0.06, 0.012], [0.3, 0.035, 0.009], [0.22, 0.04, 0.01]]) { const x = lerp(0.105, 0.055, z / 0.4); horned(B, 'jaw', [h(s * x, -0.05, z), h(s * (x + 0.004), -0.05 + l * 0.6, z + 0.004), h(s * x, -0.05 + l, z - 0.008)], m * K, '#efe2c0', { n: 3, seg: 6, tip: '#ffffff' }); }
    B.sweep([[0.004, -0.046, 0.12, 0.022], [0.006, -0.03, 0.3, 0.02], [0.012, -0.024, 0.44, 0.012], [0.05, -0.04, 0.54, 0.009], [0.09, -0.02, 0.62, 0.002]].map(([x, y, z, r]) => ({ p: jl(h(s * x, y, z)), r: r * 0.7 * K, col: '#c03a5a' })), { seg: 6, bone: 'jaw', ref: [0, 1, 0], capEnd: 'round' });
    // 뺨에서 풀려 흔들리는 올
    const w1 = rig.world[rig.index['wh' + (s > 0 ? 'L' : 'R') + '1']], w2 = rig.world[rig.index['wh' + (s > 0 ? 'L' : 'R') + '2']], Ln = s > 0 ? 'L' : 'R';
    B.sweep([[w1.x - s * 0.03, w1.y, w1.z - 0.05, 0.017], [w1.x + s * 0.08, w1.y - 0.01, w1.z - 0.03, 0.014], [w2.x, w2.y, w2.z, 0.012]].map(([x, y, z, r]) => ({ p: [x - w1.x, y - w1.y, z - w1.z], r, col: dry })), { seg: 5, bone: 'wh' + Ln + '1', capStart: 'round' }); B.sweep([[0, 0, 0, 0.012], [0.09, -0.06, -0.08, 0.01], [0.14, -0.1, -0.2, 0.006], [0.2, -0.08, -0.3, 0.002]].map(([x, y, z, r]) => ({ p: [s * x, y, z], r, col: dryL })), { seg: 5, bone: 'wh' + Ln + '2', capEnd: 'round' });
  }
  // 목을 옹친 매듭, 뒤로 뻗친 지푸라기 갈기, 금줄의 흰 종이 자락
  for (const [y, z, r, k] of [[-0.02, -0.13, 0.2, 0.046], [-0.09, -0.07, 0.19, 0.05], [-0.15, -0.02, 0.172, 0.046]]) for (const o of [0, PI]) B.sweep(Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU, b = a * 10 + o; return { p: hb([Math.cos(a) * (r + Math.cos(b) * k * 0.42) * K, hp[1] + (y + Math.sin(a) * 0.05 + Math.sin(b) * k * 0.42) * K, hp[2] + (z + Math.sin(a) * r * 0.86) * K]), r: k * 0.62 * K, col: o ? dryL : '#8e6a38' }; }), { seg: 6, bone: 'head', ref: [0, 1, 0] });
  for (let i = 0; i < 40; i++) { const a = -PI * 0.1 + (i / 39) * PI * 1.2, r = i % 2, n = [Math.cos(a), Math.max(-0.2, Math.sin(a)), -0.25], p = h(Math.cos(a) * 0.15, 0.04 + Math.sin(a) * 0.1, -0.12 - r * 0.05); lock(B, F0, { p, n }, [n[0] * 0.8, n[1] * 0.7 + 0.12, -1], { len: (0.26 + 0.14 * nz(i, 5)) * K, w: 0.024 * K, th: 0.014 * K, up: 0.6, bend: [0, -0.35, 0], curl: ((i % 3) - 1) * 0.35, col: i % 3 ? dry : rot, tip: i % 5 ? dryL : glow, bone: 'head', row: 4, line: i % 2 ? false : undefined }); }
  for (const [a, l] of [[0.5, 0.26], [1.2, 0.3], [1.95, 0.27], [2.65, 0.24]]) { const c = Math.cos(a), s = Math.sin(a), p = hb(h(c * 0.21, -0.12, -0.04 + s * 0.17)); B.sweep([[0, 0], [0.05, -0.33], [-0.02, -0.36], [0.03, -0.7], [-0.04, -0.72], [0.0, -1]].map(([x, y]) => ({ p: [p[0] + c * 0.03 + x * s * 0.8, p[1] + y * l, p[2] + s * 0.05 - x * c * 0.8], rx: 0.045, rz: 0.005, col: '#f4efe2' })), { seg: 6, bone: 'head', ref: [c, 0, s], capStart: 'flat', capEnd: 'flat' }); }
}

// ------------------------------------------------------------------ 첫 범: 해를 삼키고 하늘에서 떨어진 자. 털빛이 해(금빛)와 달(푸른빛)로 뒤바뀐다
export const FIRST_PAL = { body: '#ec8d2c', back: '#bf5c1a', belly: '#fff0d2', leg: '#e2832a', paw: '#fff0dc', muzzle: '#fff4e2', earIn: '#ffd07a', nose: '#7a2c22', lid: '#4a1a10', stripe: '#2a1210', ruff: '#ffd894', eyeW: '#fff6cf' };
// 썩은 줄이 감긴 목, 수숫대에 찔려 붉게 물든 앞발과 꼬리, 갈기의 불꽃, 이마의 해무늬
export function firstTiger(c) {
  const { B, G, rig, H, s, K, F, h } = c, bz = s.zB, fz = s.zF, hd = rig.world[rig.index.head], gl = '#ffb43a', glL = '#fff0a8', L = (Bd, p, d, dir, o) => { const q = F.hit(p, d); lock(Bd, F, q, dir, o); };
  // 불꽃 갈기: 뺨에서 어깨까지 세 겹
  for (let r = 0; r < 3; r++) for (let i = 0; i < 13; i++) { const t = r / 2.6, a = (i / 12) * PI * 1.5 - PI * 0.75, zz = lerp(hd.z - 0.1, fz + 0.1, t), yy = lerp(hd.y - 0.02, H + 0.12, t), up = Math.cos(a) > 0.2; L(r % 2 === (i % 2) ? G : B, [0, yy, zz], [Math.sin(a + r * 0.1), Math.cos(a + r * 0.1), 0], [Math.sin(a) * 0.45, up ? 0.5 : -0.15, -1], { len: (0.3 + 0.09 * ((i * 5 + r) % 4) / 3) * (up ? 1.15 : 0.9), w: 0.075, th: 0.045, up: up ? 0.85 : 0.5, bend: [0, up ? 0.35 : 0.1, -0.1], curl: ((i % 3) - 1) * 0.3, col: gl, tip: r % 2 ? glL : '#ff7a2a' }); }
  for (let i = 0; i < 15; i++) { const t = i / 14, z = lerp(fz + 0.16, bz - 0.04, t), k = 1 - Math.abs(t - 0.2) * 0.65; L(i % 2 ? G : B, [0, H + (z > fz ? 0.1 : 0), z], [i % 2 ? 0.14 : -0.14, 1, 0], [0, 0.55, -1], { len: 0.34 * k, w: 0.07 * k, up: 1.1, bend: [0, 0.3, -0.1], curl: i % 2 ? 0.25 : -0.25, col: i % 2 ? gl : '#7a2414', tip: glL }); }
  // 이마의 해무늬
  { const o = h(0, 0.03, 0.01), S = (pts, w) => stroke(G, F, pts.map((e) => [o, e]), w * K, glL, { fat: 1, n: 7, lift: 0.008 }); for (const sx of [1, -1]) S([[0, 0.72, 0.8], [sx * 0.17, 0.82, 0.66], [sx * 0.15, 0.95, 0.46], [0, 1.0, 0.38]], 0.0085); }
  // 목에 감긴 썩은 동아줄과 끊긴 끝
  const w = rig.world[rig.index.neck], ny = 0.1; for (const [k, dy, rr] of [[0, 0, 0.29], [1, 0.07, 0.275]]) for (const o of [0, PI]) B.sweep(Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * TAU, b = a * 11 + o + k, q = F.hit([0, H + 0.12 + dy, fz + 0.13 + dy * 0.8], [Math.cos(a), Math.sin(a) * 0.9, -Math.sin(a) * 0.35]), e = 0.03 + Math.cos(b) * 0.022; void rr; void ny; return { p: [q.p[0] + q.n[0] * e - w.x, q.p[1] + q.n[1] * e + Math.sin(b) * 0.008 - w.y, q.p[2] + q.n[2] * e + Math.sin(b) * 0.022 - w.z], r: 0.032, col: o ? '#a88450' : '#5c4228' }; }), { seg: 6, bone: 'neck', ref: [0, 0, 1] });
  { const q = F.hit([0, H + 0.02, fz + 0.1], [0.25, -0.4, 1]); for (const [x, l, cl2] of [[0.0, 0.42, '#a88450'], [0.05, 0.36, '#5c4228'], [-0.045, 0.3, '#8a6a3c']]) lock(B, F, q, [x * 3 + 0.05, -1, 0.1], { len: l, w: 0.036, th: 0.03, up: 0.2, bend: [0, -0.2, 0.05], curl: x * 5, col: cl2, tip: '#d8b478', bone: 'neck' }); }
}
// 등 뒤에 뜨는 해무리와 달무리. 첫 범의 털빛을 멀리서도 알아보게 한다
function halo(kind) {
  const g = new THREE.Group(), sun = kind === 1, col = sun ? ['#ffe28a', '#ff9a2e'] : ['#e4f4ff', '#6ab4ff'], tri = [], cs = [], a = new THREE.Color(col[0]), b = new THREE.Color(col[1]), put = (x, y, c) => { tri.push(x, y, 0); cs.push(c.r, c.g, c.b); }, N = 48;
  const arc = (r0, r1, f = () => 1) => { for (let i = 0; i < N; i++) { const p = (i / N) * TAU, q = ((i + 1) / N) * TAU, A = (r, t) => [Math.cos(t) * r, Math.sin(t) * r], k = f(p), l = f(q), m = (r0 + r1) / 2, e = (r1 - r0) / 2, P = [A(m - e * k, p), A(m + e * k, p), A(m - e * l, q), A(m + e * l, q)]; for (const j of [0, 1, 3, 0, 3, 2]) put(...P[j], j % 2 ? b : a); } };
  if (sun) { arc(0.8, 0.88); arc(0.95, 0.975); for (let i = 0; i < 16; i++) { const t = (i / 16) * TAU, l = i % 2 ? 1.2 : 1.42, w = i % 2 ? 0.055 : 0.085; put(Math.cos(t - w) * 1.02, Math.sin(t - w) * 1.02, a); put(Math.cos(t + w) * 1.02, Math.sin(t + w) * 1.02, a); put(Math.cos(t) * l, Math.sin(t) * l, b); } }
  else { arc(0.78, 1.0, (t) => 0.06 + 0.94 * Math.pow(0.5 - 0.5 * Math.sin(t), 1.6)); arc(1.1, 1.12); for (let i = 0; i < 12; i++) { const t = (i / 12) * TAU, r = i % 3 ? 0.022 : 0.05, x = Math.cos(t) * 1.24, y = Math.sin(t) * 1.24; for (const [u, v, w, z] of [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]]) { put(x, y, a); put(x + u * r, y + v * r, b); put(x + w * r, y + z * r, b); } } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false, fog: false })); m.frustumCulled = false; g.add(m); g.m = m; return g;
}
// m.setHue(1 해 | 2 달, 바로), m.warnHue(sec) 곧 바뀐다는 깜빡임
export function firstForm(m) {
  const u = m.material.userData.hue || { value: 0 }, sun = halo(1), moon = halo(2), hold = new THREE.Group(); hold.add(sun, moon); hold.position.set(0, 0.42, -0.02); hold.rotation.x = -0.18; hold.scale.setScalar(0.92); m.bones[m.I.chest].add(hold);
  if (m.glowMesh) { const gm = new THREE.MeshBasicMaterial({ vertexColors: true }); hueGlow(gm, u); m.glowMesh.material = gm; m._glowOwn = gm; }
  let to = 0, k = 0, t = 0, warn = 0, pop = 0; m.hue = 1; m.setHue = (h, now) => { if (m.hue !== h) pop = 1; m.hue = h; to = h === 2 ? 1 : 0; warn = 0; if (now) k = to; }; m.warnHue = (s) => { warn = s; };
  const up = m.afterUpdate; m.afterUpdate = (dt) => {
    up.call(m, dt); t += dt; k += (to - k) * Math.min(1, dt * 7); pop = Math.max(0, pop - dt * 1.6); if (warn > 0) warn -= dt; u.value = cl(k + (warn > 0 ? Math.sin(t * 26) * 0.35 * (to ? -1 : 1) + (to ? -0.15 : 0.15) : 0), 0, 1);
    const on = m.dead ? 0 : 1; sun.m.rotation.z = t * 0.22; moon.m.rotation.z = Math.sin(t * 0.4) * 0.1; for (const [g, v] of [[sun, 1 - k], [moon, k]]) { const s = on * v * (1 + 0.03 * Math.sin(t * 2.2) + pop * pop * 0.5); g.visible = s > 0.02; g.scale.setScalar(Math.max(0.001, s)); g.m.material.opacity = 0.9 * Math.min(1, v * 1.4); }
  };
}
// 주황을 파랑으로: 붉은 빛과 푸른 빛을 맞바꾼다
export const HUE_GLSL = 'diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.bgr * vec3( 1.05, 1.02, 1.0 ) + vec3( 0.015, 0.03, 0.05 ) * diffuseColor.r, uHue );';
function hueGlow(m, u) { m.onBeforeCompile = (sh) => { sh.uniforms.uHue = u; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHue;').replace('#include <color_fragment>', '#include <color_fragment>\n' + HUE_GLSL); }; m.customProgramCacheKey = () => 'hueglow'; }
