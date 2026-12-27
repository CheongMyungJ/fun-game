// 절기 잔치에서만 얻는 꾸미기 열다섯 벌(shared/festival.js 의 가게): 잔치마다 머리·옷·등 하나씩
//   outfits.js 의 손놀림(h)을 받아 부위별 그리는 법을 돌려준다
import * as THREE from 'three';
import { shade, mix, TAU } from './util.js';
import { headCap } from './hats.js';
import { D2R } from './skull.js';

const PI = Math.PI, SIDES = [['L', 1], ['R', -1]], GOLD = '#f0c655';
const lerp = (a, b, t) => a + (b - a) * t;
const step = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n, i));

// 몇 점만 적은 길을 부드럽게 잇는다(점마다 숫자 몇 개든)
const smooth = (P, k = 3) => { const out = [], g = (i) => P[Math.max(0, Math.min(P.length - 1, i))]; for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < k; j++) { const t = j / k, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); out.push(b.map((v, n) => 0.5 * (2 * v + (c[n] - a[n]) * t + (2 * a[n] - 5 * v + 4 * c[n] - d[n]) * t * t + (3 * v - a[n] - 3 * c[n] + d[n]) * t * t * t))); } out.push(P[P.length - 1]); return out; };
export function festWear(h) {
  const { robe, headSurf, headAt, strap, decal, ringPath, hoop, petals } = h, head = {}, body = {}, back = {}, hb = { bone: 'head' }, cb = { bone: 'chest' };
  const cloud = (B, o, x, y, z, r, c = '#fff3e8', c2 = '#ffd2c8') => { for (const [dx, dy, k] of [[0, 0, 1], [-0.95, -0.2, 0.72], [0.95, -0.24, 0.68], [0.4, 0.34, 0.66]]) B.orb(r * k, c2, { ...o, pos: [x + dx * r, y + dy * r, z], scale: [1.25, 0.72, 0.5], color2: c }, 10, 7); };
  // 뒤로 드리운 띠 둘
  const tails = (B, ctx, y0, z0, c0, c1, len = 1.6) => { const R = ctx.d.headR; for (const q of [1, -1]) B.sweep(step(4, (t) => ({ p: headAt(ctx, q * (0.2 + t * 0.3), y0 - t * len, z0 - Math.sin(t * 2.4) * 0.34), rx: (0.1 + t * 0.05) * R, rz: 0.016 * R, col: mix(c0, c1, t) })), { seg: 6, ...hb, ref: [0, 0, -1], capStart: 'flat', capEnd: 'flat' }); };

  // ================================================================ 새해 해맞이
  // 해돋이 관: 물결 띠 위로 첫 해가 반쯤 떠올랐다
  const SUN = (ctx) => headAt(ctx, 0, 0.6, 1.2), LEAN = -0.2;
  const ray = (ctx, a, r) => { const R = ctx.d.headR, p = SUN(ctx), y = Math.cos(a) * r * R; return [p[0] + Math.sin(a) * r * R, p[1] + y * Math.cos(LEAN), p[2] + y * Math.sin(LEAN)]; };
  head.haedoji = (s) => {
    s.extras.push((B, ctx) => {
      const R = ctx.d.headR, T = [-0.12, 0, 0], ln = (l) => l.map(([r, y]) => [r * R, y * R]), z = -0.07;
      B.lathe(ln([[1.14, 0], [1.23, 0.01], [1.27, 0.1], [1.26, 0.24], [1.2, 0.33], [1.12, 0.34]]), 40, '#1f4f9a', { ...hb, pos: headAt(ctx, 0, 0.24, z), rot: T, color2: '#4f9ad8' });
      const tilt = (a) => Math.cos(a) * 0.15; for (const [y, k, r, col, n, f] of [[0.34, 1.285, 0.028, '#8fd4f0', 9, 0], [0.44, 1.28, 0.034, '#ffffff', 9, 0.5], [0.54, 1.255, 0.024, '#bfe8f8', 11, 0.2]]) hoop(B, ctx, y, k, r, col, { z, n: 90, wave: (a) => tilt(a) + Math.abs(Math.sin((a * n) / 2 + f)) * 0.075 });
      // 햇살: 금빛 살이 길고 짧게
      for (let i = -5; i <= 5; i++) { const a = i * 0.27, L = i % 2 ? 0.26 : 0.42, p = ray(ctx, a, 0.66 + L / 2); B.cone((i % 2 ? 0.06 : 0.085) * R, L * R, 4, i % 2 ? '#ffd56a' : '#f2a43a', { ...hb, pos: p, rot: [LEAN, 0, -a], scale: [1, 1, 0.42], order: 'XYZ', color2: '#fff0b0' }); }
      B.add(new THREE.TorusGeometry(0.585 * R, 0.04 * R, 7, 24, PI), GOLD, { ...hb, pos: SUN(ctx), rot: [LEAN, 0, 0] });
      for (const q of [1, -1]) { const p = headAt(ctx, q * 0.52, 0.66, 1.2); cloud(B, hb, p[0], p[1], p[2], 0.17 * R); }
      tails(B, ctx, 0.42, -1.28, '#ff8a4a', '#ffd9a0');
    });
    s.glow.push((G, ctx) => {
      const R = ctx.d.headR, p = SUN(ctx), up = (k) => [p[0], p[1], p[2] + k * R];
      for (const [r, th, c] of [[0.56, 0.09, '#ff5a36'], [0.42, 0.12, '#ff8a42'], [0.26, 0.15, '#ffd070']]) G.add(new THREE.CylinderGeometry(r * R, r * R, th * R, 28, 1, false, PI / 2, PI), c, { ...hb, pos: up(0), rot: [PI / 2 + LEAN, 0, 0] });
    });
  };
  // 해맞이 두루마기: 자락은 바다, 가슴 위는 새벽 하늘. 수평선에 해가 걸렸다
  const DAWN = ['#ff9250', '#ff9c58', '#ffa863', '#ffb674', '#ffc48a', '#fdcda2', '#f7c9b6', '#eec0cc', '#e0b6d8', '#cda9e0', '#b59ae2'];
  body.haedoji = (s) => {
    robe({ coat: '#2f74ba', coat2: '#1f4f96', coatLen: 0.8, coatFlare: 0.33, trim: '#fff4dc', hem: '#eaf8ff', sash: '#e8503a', sashLen: 0.52, pants: '#f6f1e4', sleeve: 'wide', cuff: '#eaf8ff' })(s);
    s.extras.push((B, ctx) => {
      const T = ctx.torso, C = ctx.coat, L = ctx.L, y0 = L.yC - 0.03, y1 = L.ySh + 0.012, n = DAWN.length;
      for (let i = 0; i < n; i++) B.band(T, ringPath(T, lerp(y0 + 0.012, y1, i / (n - 1))), 0.03, DAWN[i], { lift: 0.0036 + i * 0.0001, sub: 2 });
      for (const [Ln] of SIDES) { const A = ctx.arms[Ln]; for (let i = -2; i < n; i++) B.band(A, ringPath(A, L.ySh - 0.012 - i * 0.025), 0.036, DAWN[Math.min(n - 1, n - 1 - i)], { lift: 0.0036, sub: 1 }); B.band(A, ringPath(A, L.ySh - 0.012 - n * 0.025 + 0.006), 0.008, '#fff6d8', { lift: 0.006, sub: 2 }); }
      // 해와 수평선
      for (const a of [62, 270]) { const p = T.point(a * D2R, T.atY(y0 + 0.012)), q = T.normal(a * D2R, T.atY(y0 + 0.02)), yaw = Math.atan2(q.x, q.z), half = (r, d, c) => { const g = new THREE.SphereGeometry(r, 16, 5, 0, TAU, 0, PI / 2); B.add(g, c, { ...cb, pos: [p.x + q.x * d, y0 - L.yC, p.z + q.z * d], rot: [0, yaw, 0], scale: [1, 1, 0.13] }); }; half(0.058, 0.0035, '#ffeeb8'); half(0.044, 0.0075, '#ff5a36'); }
      B.band(T, ringPath(T, y0 - 0.03), 0.06, '#2f74ba', { lift: 0.0104, sub: 2 }); B.band(T, ringPath(T, y0), 0.007, '#fff6d8', { lift: 0.0118, sub: 2 });
      // 자락 끝의 겹친 물결
      for (const [f, w, c, e, k] of [[1.62, 0.1, '#4f9ad8', '#d8f2ff', 0], [1.16, 0.1, '#3a84c8', '#d8f2ff', 0.5], [0.7, 0.1, '#69b6e6', '#ffffff', 0], [0.3, 0.1, '#4f9ad8', '#ffffff', 0.5]]) for (let i = 0; i < 18; i++) decal(B, C, ((i + k) / 18) * TAU, f, [{ w: w * 1.08, h: w * 0.92, shape: 'disc', col: c, edge: e, inset: 0.86, lift: 0.004 + (1.7 - f) * 0.0022 }, ...(f > 1.4 || f < 0.4 ? [] : [{ w: w * 0.52, h: w * 0.48, shape: 'disc', col: shade(c, 0.12), edge: e, inset: 0.8, lift: 0.0052 + (1.7 - f) * 0.0022 }])]);
    });
    // 물 위의 반짝임
    s.glow.push((G, ctx) => { const C = ctx.coat, n = C.n - 1; for (let i = 0; i < 22; i++) { const a = i * 137.5 % 360, f = lerp(2.1, n - 0.8, ((i * 7) % 22) / 21), r = 0.008 + (i % 3) * 0.003; if (a > 60 && a < 100) continue; decal(G, C, a * D2R, f, [0, 1].map((k) => ({ w: k ? r * 0.7 : r * 0.6, h: k ? r * 3.2 : r * 1.9, shape: 'leaf', rot: k * PI / 2, col: i % 3 ? '#fff0c0' : '#ffc890', edge: '#fff0c0', lift: 0.0075 + k * 0.0005 }))); } });
  };
  // 꼬마 범종: 지게에 매단 구리 종. 걸을 때마다 흔들린다
  back.jong = (s) => {
    s.rigs.push(() => ({ bones: [['jong', 'chest', 0, 0.235, -0.225]], dangles: [{ name: 'jong', rest: [0, -1, -0.04], grav: 0.5, hold: 0.9, drag: 0.09, k: 22, damp: 1.7, max: 0.42, sway: 0.14, limit: (v) => { if (v.z > 0.08) v.z = 0.08; } }] }));
    s.extras.push((B, ctx) => {
      const W = '#8a5a36', W2 = '#b07a4a', o = { bone: 'jong' };
      for (const q of [1, -1]) { B.tube([q * 0.17, -0.24, -0.15], [q * 0.085, 0.33, -0.19], 0.0155, 0.0125, 7, W, { ...cb, color2: W2 }); B.tube([q * 0.135, -0.12, -0.15], [q * 0.15, -0.16, -0.36], 0.012, 0.009, 6, W, { ...cb, color2: W2 }); }
      for (const [y, x] of [[0.26, 0.13], [-0.05, 0.15]]) B.tube([-x, y, -0.18], [x, y, -0.18], 0.012, 0.012, 7, W2, cb); B.tube([-0.125, 0.265, -0.225], [0.125, 0.265, -0.225], 0.0135, 0.0135, 7, W, cb); for (const q of [1, -1]) B.orb(0.018, '#d8463a', { ...cb, pos: [q * 0.115, 0.265, -0.225] }, 9, 6);
      // 종: 위띠와 아래띠, 젖꼭지 셋씩 네 모둠, 치는 자리의 꽃
      const BR = '#7d5f2c', BR2 = '#caa250', LT = '#f0cf7c', P = [[0.001, -0.252], [0.112, -0.252], [0.122, -0.246], [0.121, -0.22], [0.115, -0.17], [0.107, -0.11], [0.094, -0.066], [0.066, -0.04], [0.03, -0.034], [0, -0.033]], rr = (y) => { for (let i = 1; i < P.length - 1; i++) if (y >= P[i][1] && y <= P[i + 1][1]) return lerp(P[i][0], P[i + 1][0], (y - P[i][1]) / (P[i + 1][1] - P[i][1])); return 0.1; };
      B.lathe(P, 30, BR, { ...o, color2: BR2 }); B.add(new THREE.TorusGeometry(0.02, 0.0075, 7, 16), BR2, { ...o, pos: [0, -0.02, 0] });
      for (const [y, w] of [[-0.236, 0.006], [-0.212, 0.0035], [-0.075, 0.0045], [-0.1, 0.003]]) B.add(new THREE.TorusGeometry(rr(y) + 0.001, w, 6, 34), LT, { ...o, pos: [0, y, 0], rot: [PI / 2, 0, 0] });
      for (let i = 0; i < 4; i++) for (const [dx, dy] of [[-0.24, 0], [0, 0], [0.24, 0], [-0.24, 1], [0, 1], [0.24, 1]]) { const a = (i / 4) * TAU + PI / 4 + dx, y = -0.118 - dy * 0.022; B.orb(0.0062, LT, { ...o, pos: [Math.sin(a) * rr(y), y, Math.cos(a) * rr(y)] }, 7, 5); }
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU, y = -0.182, r = rr(y) + 0.002; for (let j = 0; j < 7; j++) { const b = (j / 7) * TAU, q = j === 6 ? 0 : 0.0125; const A = a + (Math.cos((j / 6) * TAU) * q) / r; B.orb(0.008, j === 6 ? '#fff0b8' : LT, { ...o, pos: [Math.sin(A) * r, y + Math.sin((j / 6) * TAU) * q, Math.cos(A) * r], scale: [1, 1, 0.8] }, 7, 5); void b; } }
      B.tube([0, -0.24, 0], [0, -0.3, 0], 0.0035, 0.0035, 5, '#d8463a', o); B.orb(0.013, '#ffd25e', { ...o, pos: [0, -0.302, 0] }, 9, 6); B.tube([0, -0.31, 0], [0, -0.38, 0], 0.008, 0.015, 8, '#e8553f', { ...o, color2: '#c8342c' });
      strap(B, ctx, '#7a4a2c', 0.02);
    });
  };

  // ================================================================ 설날
  // 복건: 검은 비단 머리쓰개. 뒤로 긴 자락이 드리우고 이마에 금박 띠를 둘렀다
  head.bokgeon = (s) => {
    s.cover = 'helm';
    s.rigs.push((d, L) => ({ bones: [['bok', 'head', 0, L.hc[1] + d.headR * 0.05, L.hc[2] - d.headR * 1.12]], dangles: [{ name: 'bok', rest: [0, -1, -0.16], grav: 0.5, hold: 1, drag: 0.08, k: 60, damp: 5, max: 0.7, sway: 0.05, limit: (v) => { if (v.z > -0.12) v.z = -0.12; } }] }));
    s.extras.push((B, ctx) => {
      const R = ctx.d.headR, K = '#24222e', K2 = '#3b3850', cut = (az) => { const a = Math.abs(az); return a < 0.9 ? 0.44 : a < 1.5 ? lerp(0.44, -0.45, (a - 0.9) / 0.6) : lerp(-0.45, -0.72, Math.min(1, (a - 1.5) / 0.8)); };
      headCap(B, ctx, K, K2, cut, 1.2, [0, 0.012, -0.012]);
      // 정수리의 둥근 마루와 솔기
      B.sweep(smooth([[1.02, 0.74, 0.05], [1.27, 0.42, 0.12], [1.36, 0, 0.16], [1.26, -0.5, 0.15], [0.94, -0.92, 0.09], [0.42, -1.18, 0.04]]).map(([y, z, r]) => ({ p: headAt(ctx, 0, y, z), rx: r * R * 1.3, rz: r * R * 0.8, col: K2 })), { seg: 10, ...hb, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
      B.sweep(smooth([[1.07, 0.76], [1.35, 0.44], [1.47, 0], [1.36, -0.54], [0.98, -1.0]]).map(([y, z]) => ({ p: headAt(ctx, 0, y, z), r: 0.016 * R, col: '#59557a' })), { seg: 5, ...hb, ref: [1, 0, 0] });
      // 금박 띠: 꽃과 구슬 무늬
      const S = headSurf(ctx, 1.215, [0, 0.012, -0.012]), at = (a) => { const q = Math.max(0, Math.min(1, (Math.abs(a) - 40) / 56)); return lerp(121, 82, q * q * (3 - 2 * q)); };
      B.band(S, step(20, (t) => { const a = lerp(-92, 92, t); return [a * D2R, at(a)]; }), 0.027, '#2f2a44', { lift: 0.003, sub: 1, edge: GOLD });
      for (const a of [-66, -44, -22, 0, 22, 44, 66]) decal(B, S, a * D2R, at(a), a % 44 ? [0, 1, 2, 3].map((i) => ({ x: Math.cos(i * PI / 2) * 0.0055, y: Math.sin(i * PI / 2) * 0.0055, w: 0.0085, h: 0.0085, shape: 'round', col: GOLD, edge: '#c8922e', lift: 0.006 })) : [0, 1, 2, 3, 4].map((i) => ({ x: Math.cos(i * TAU / 5 + PI / 2) * 0.0065, y: Math.sin(i * TAU / 5 + PI / 2) * 0.0065, w: 0.0105, h: 0.0105, shape: 'round', col: '#ffdf85', edge: '#c8922e', lift: 0.006 })));
      decal(B, S, 0, at(0), [{ w: 0.0095, h: 0.0095, shape: 'round', col: '#e8483f', edge: '#a82a2a', lift: 0.0095 }]);
      // 뒤 자락과 끝단의 금박
      const D = [[0.1, 0.1, 0.92], [-0.35, -0.02, 1.08], [-0.95, -0.07, 1.16], [-1.6, -0.08, 1.2], [-2.0, -0.05, 1.18]]; B.sweep(D.map(([y, z, w]) => ({ p: [0, y * R, z * R], rx: w * R, rz: 0.055 * R, col: y > -0.5 ? K2 : K })), { seg: 14, bone: 'bok', ref: [0, 0, -1], capStart: 'round', capEnd: 'flat' });
      for (const [y, w] of [[-1.92, 0.05], [-1.78, 0.018]]) B.sweep(step(8, (t) => { const u = t * 2 - 1; return { p: [u * 1.17 * R, y * R, (-0.045 - Math.sqrt(Math.max(0, 1 - u * u)) * 0.058) * R], r: w * R * 0.7, col: GOLD }; }), { seg: 5, bone: 'bok', ref: [0, 1, 0] });
      for (let i = -2; i <= 2; i++) for (let j = 0; j < 5; j++) { const a = (j / 5) * TAU; B.orb(0.052 * R, '#ffdf85', { bone: 'bok', pos: [(i * 0.42 + Math.cos(a) * 0.07) * R, (-1.55 + (i % 2) * 0.16 + Math.sin(a) * 0.07) * R, -0.132 * R], scale: [1, 1, 0.35] }, 6, 4); }
    });
  };
  // 설빔: 까치두루마기. 연둣빛 길에 보라 옆폭, 남색 깃, 색동 소매
  body.seolbim = (s) => {
    robe({ coat: '#dcedb0', coat2: '#c6df90', coatLen: 0.66, coatFlare: 0.31, trim: '#2f5fc4', hem: '#ef6f94', sash: '#e8404a', sashLen: 0.5, pants: '#fdf9ee', sleeve: 'striped', stripes: ['#e8483f', '#ffd24a', '#4fae6a', '#ffffff', '#f58fae', '#3f7fdc', '#8f62d0'], cuff: '#2f5fc4' })(s);
    s.extras.push((B, ctx) => {
      const T = ctx.torso, C = ctx.coat, L = ctx.L, n = C.n - 1;
      // 보랏빛 옆폭과 노란 앞섶
      for (const a of [14, 166, 214, 326]) B.band(C, step(6, (t) => [(a + (a > 90 && a < 270 ? -1 : 1) * (1 - t) * 3) * D2R, lerp(0.42, n - 0.3, t), lerp(0.082, 0.05, t)]), 0.07, '#9a6ad6', { lift: 0.0032, sub: 2 });
      // 아랫단의 금박 꽃
      for (let i = 0; i < 14; i++) decal(B, C, ((i + 0.5) / 14) * TAU, 0.86, i % 2 ? petals(0.0125, '#ffdf7a') : [{ w: 0.013, h: 0.013, shape: 'round', col: GOLD, edge: '#c8922e', lift: 0.006 }, { x: 0.018, w: 0.0085, h: 0.0085, shape: 'round', col: GOLD, edge: '#c8922e', lift: 0.006 }, { x: -0.018, w: 0.0085, h: 0.0085, shape: 'round', col: GOLD, edge: '#c8922e', lift: 0.006 }]);
      for (const a of [128, 52]) decal(B, T, a * D2R, T.atY(L.yC + 0.035), petals(0.014, '#ffb8cc'));
      // 허리에 찬 복주머니 둘
      for (const [a, col, c2, dy] of [[38, '#e8404a', '#ff7a6a', 0], [18, '#2f5fc4', '#6a9af0', -0.03]]) {
        const p = T.point(a * D2R, T.atY(L.yW - 0.01)), k = 1.16, x = p.x * k, z = p.z * k + 0.008, y = -0.07 + dy, o = { bone: 'hips' }; void o;
        const yy = L.yW + y - L.yC; B.tube([x, yy + 0.066, z - 0.006], [x, yy + 0.028, z], 0.0032, 0.0032, 5, GOLD, cb); B.orb(0.036, col, { ...cb, pos: [x, yy - 0.006, z], scale: [1.08, 0.94, 0.66], color2: c2 }, 14, 10); B.cone(0.02, 0.024, 9, c2, { ...cb, pos: [x, yy + 0.03, z], rot: [PI, 0, 0] });
        for (const q of [1, -1]) B.orb(0.0065, GOLD, { ...cb, pos: [x + q * 0.011, yy + 0.021, z + 0.014] }, 7, 5); B.orb(0.0085, '#ffdf7a', { ...cb, pos: [x, yy - 0.006, z + 0.023], scale: [1, 1, 0.5] }, 8, 6); for (const q of [1, 0, -1]) B.tube([x + q * 0.007, yy - 0.036, z], [x + q * 0.011, yy - 0.07, z + 0.002], 0.0024, 0.0032, 5, q ? GOLD : col, cb);
      }
    });
  };
  // 복조리 한 쌍: 대오리로 엮은 조리를 어긋매껴 등에 졌다
  back.jori = (s) => {
    s.rigs.push(() => ({ bones: [['jtas', 'chest', 0, 0.06, -0.2]], dangles: [{ name: 'jtas', rest: [0, -1, -0.12], grav: 0.7, hold: 0.8, drag: 0.1, k: 24, damp: 2.2, max: 0.8, sway: 0.1, limit: (v) => { if (v.z > -0.06) v.z = -0.06; } }] }));
    s.extras.push((B, ctx) => {
      const ST = '#e6c67c', ST2 = '#c79f52', DK = '#9a7234';
      for (const [q, z] of [[1, -0.185], [-1, -0.205]]) {
        const d = [q * 0.5, 0.866], nx = [d[1], -d[0]], base = [-q * 0.16, -0.24], P = (l, w, dz = 0) => [base[0] + d[0] * l + nx[0] * w, base[1] + d[1] * l + nx[1] * w, z + dz];
        B.tube(P(0, 0), P(0.4, 0), 0.0125, 0.0105, 8, ST2, { ...cb, color2: ST }); for (const l of [0.03, 0.2, 0.33]) B.tube(P(l, 0), P(l + 0.014, 0), 0.015, 0.015, 8, DK, cb);
        // 바구니: 배가 뒤로 볼록한 부채꼴
        const W = (t) => 0.014 + Math.sin(Math.min(1, t * 1.06) * PI * 0.56) * 0.118, bow = (t, u) => -0.055 * Math.sin(t * PI * 0.86) * (1 - u * u * 0.8), at = (t, u, lift = 0) => P(0.36 + t * 0.27 - u * u * 0.03 * t, u * W(t), bow(t, u) + lift);
        for (let i = 0; i < 11; i++) { const u = -1 + (i / 10) * 2; B.sweep(step(7, (t) => ({ p: at(t, u * 0.985), rx: (W(t) / 10) * 1.02, rz: 0.0042, col: i % 2 ? ST : '#f2d999' })), { ...cb, seg: 5, ref: [nx[0], nx[1], 0], capStart: 'flat', capEnd: 'flat' }); }
        for (let j = 1; j <= 6; j++) { const t = 0.16 + j * 0.125; for (const l of [-0.0045, 0.0045]) B.sweep(step(8, (k) => ({ p: at(t, (k * 2 - 1) * 0.98, l), r: 0.0034, col: j % 2 ? ST2 : DK })), { ...cb, seg: 5, ref: [0, 0, 1] }); }
        B.sweep([...step(7, (t) => ({ p: at(t, -1), r: 0.0075, col: DK })), ...step(6, (k) => ({ p: at(1, k * 2 - 1), r: 0.0085, col: DK })).slice(1, -1), ...step(7, (t) => ({ p: at(1 - t, 1), r: 0.0075, col: DK }))], { ...cb, seg: 6, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
      }
      // 어긋난 자리를 묶은 붉은 실타래와 술
      const RED = '#e23a3a'; B.orb(0.034, RED, { ...cb, pos: [0, 0.055, -0.205], scale: [1, 1, 0.8], color2: '#ff6a5a' }, 12, 8);
      for (const q of [1, -1]) B.sweep(step(8, (t) => { const a = t * TAU; return { p: [q * (0.045 - Math.cos(a) * 0.04), 0.065 + Math.sin(a) * 0.026, -0.212], r: 0.0068, col: RED }; }), { ...cb, seg: 6, ref: [0, 0, 1] });
      for (const [x, l, c] of [[-0.03, 0.17, RED], [0, 0.21, '#ffd25e'], [0.03, 0.17, '#2f6fd0']]) { B.tube([x * 0.4, 0, 0], [x, -l, -0.004], 0.0042, 0.0042, 5, c, { bone: 'jtas' }); B.orb(0.0125, GOLD, { bone: 'jtas', pos: [x, -l, -0.004] }, 8, 6); B.tube([x, -l - 0.008, -0.004], [x * 1.1, -l - 0.072, -0.004], 0.008, 0.0145, 8, c, { bone: 'jtas', color2: shade(c, 0.12) }); }
      strap(B, ctx, '#c23a3a', 0.016);
    });
  };

  // ================================================================ 정월 대보름
  // 달토끼 귀: 한쪽이 꺾인 흰 귀와 초승달 핀
  head.dalto = (s) => {
    s.rigs.push((d, L) => ({ bones: SIDES.map(([n, q]) => ['ear' + n, 'head', q * d.headR * 0.42, L.hc[1] + d.headR * 1.02, L.hc[2] - d.headR * 0.12]), dangles: SIDES.map(([n, q]) => ({ name: 'ear' + n, rest: [q * 0.24, 0.96, -0.1], grav: 0, hold: 1.5, drag: 0.06, k: 70, damp: 4.2, max: 0.55, sway: n === 'L' ? 0.05 : 0.09 })) }));
    s.extras.push((B, ctx) => {
      const R = ctx.d.headR, W = '#ffffff', W2 = '#e6e2f4', PK = '#ffb3c4';
      hoop(B, ctx, 0.86, 0.86, 0.075, W, { z: -0.12, wave: (a) => Math.cos(a) * 0.12 }); for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; B.orb(0.12 * R, i % 2 ? W : W2, { ...hb, pos: headAt(ctx, Math.sin(a) * 0.88, 0.87 + Math.cos(a) * 0.12, -0.12 + Math.cos(a) * 0.88), scale: [1, 0.85, 1] }, 7, 5); }
      // 곧은 귀(왼쪽)와 앞으로 꺾인 귀(오른쪽)
      const ear = (n, pts) => {
        pts = smooth(pts.map((q) => [q[0], q[1], q[2], q[3], q[4] || 0, q[5] ?? 1]), 4); B.sweep(pts.map(([x, y, z, w]) => ({ p: [x * R, y * R, z * R], rx: Math.max(0.01, w) * R, rz: Math.max(0.01, w) * R * 0.42, col: W })), { bone: 'ear' + n, seg: 14, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
        B.sweep(pts.slice(3, -3).map(([x, y, z, w, dy, dz]) => ({ p: [x * R, (y + dy * w * 0.3) * R, (z + dz * w * 0.3) * R], rx: w * R * 0.6, rz: w * R * 0.2, col: PK })), { bone: 'ear' + n, seg: 10, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
        B.orb(0.2 * R, W, { bone: 'ear' + n, pos: [0, 0.03 * R, 0], scale: [1.1, 0.7, 0.9] }, 11, 8);
      };
      ear('L', [[0, 0, 0, 0.16], [0.01, 0.4, -0.02, 0.25], [0.02, 0.9, -0.03, 0.31], [0, 1.4, 0, 0.27], [-0.05, 1.8, 0.06, 0.08]]);
      ear('R', [[0, 0, 0, 0.16], [-0.01, 0.38, -0.04, 0.25], [-0.02, 0.8, -0.04, 0.3, 0.2, 1], [-0.03, 1.08, 0.12, 0.31, 0.9, 0.6], [-0.05, 1.1, 0.46, 0.27, 1, -0.1], [-0.07, 0.9, 0.78, 0.09, 1, -0.4]]);
    });
    s.glow.push((G, ctx) => { const R = ctx.d.headR, c = headAt(ctx, 0.66, 0.74, 0.86); G.sweep(step(12, (t) => { const a = lerp(-1.9, 1.9, t) + PI * 0.86, k = Math.sin(t * PI); return { p: [c[0] + Math.cos(a) * 0.17 * R, c[1] + Math.sin(a) * 0.17 * R, c[2]], rx: (0.012 + k * 0.07) * R, rz: 0.03 * R, col: k > 0.6 ? '#fff8d0' : '#ffe58a' }; }), { seg: 7, ...hb, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); G.orb(0.035 * R, '#ffffff', { ...hb, pos: [c[0] + 0.05 * R, c[1], c[2] + 0.01] }, 7, 5); });
  };
  // 보름밤 저고리: 남빛 밤, 등에는 토끼가 사는 보름달. 자락 끝에 쥐불이 탄다
  body.boreum = (s) => {
    robe({ coat: '#2c3a7c', coat2: '#1d2758', coatLen: 0.42, coatFlare: 0.27, trim: '#fbf3da', hem: '#161c40', sash: '#f3cf6a', sashLen: 0.46, pants: '#ece8f6', sleeve: 'wide', cuff: '#fbf3da' })(s);
    s.extras.push((B, ctx) => {
      const T = ctx.torso, C = ctx.coat, L = ctx.L, y = L.yC + 0.012, b = 270 * D2R, bar = (a, yy, w, col, l) => decal(B, T, a * D2R, T.atY(yy), [{ w, h: 0.016, shape: 'disc', col, edge: col, lift: l }, { x: w * 0.22, y: 0.009, w: w * 0.5, h: 0.015, shape: 'disc', col, edge: col, lift: l + 0.0004 }]);
      decal(B, T, b, T.atY(y), [{ w: 0.196, h: 0.196, shape: 'disc', col: '#4a5aa8', edge: '#3a4890', lift: 0.0034 }]);
      for (const [a, yy, w, c] of [[238, y - 0.062, 0.1, '#8f9ee0'], [300, y - 0.044, 0.12, '#aab6ee'], [306, y + 0.062, 0.08, '#8f9ee0'], [232, y + 0.05, 0.07, '#7484cc'], [118, L.yC + 0.03, 0.055, '#6a7ac8'], [60, L.yC - 0.03, 0.06, '#7484cc']]) bar(a, yy, w, c, 0.0082);
      // 자락의 마른 들풀
      for (let i = 0; i < 34; i++) decal(B, C, ((i + 0.5) / 34) * TAU, 0.62, [{ w: 0.011, h: 0.05 + (i % 3) * 0.014, shape: 'leaf', rot: Math.sin(i * 2.7) * 0.35, col: ['#6a5a3c', '#8a7446', '#574a36'][i % 3], edge: '#2c2620', lift: 0.005 }]);
    });
    s.glow.push((G, ctx) => {
      const T = ctx.torso, C = ctx.coat, L = ctx.L, y = L.yC + 0.012, b = 270 * D2R, d = (x, yy, w, hh, col, l, rot = 0, shape = 'disc') => ({ x, y: yy, w, h: hh, shape, rot, col, edge: col, lift: l });
      decal(G, T, b, T.atY(y), [d(0, 0, 0.15, 0.15, '#fff3bc', 0.0052), d(0.012, -0.024, 0.05, 0.036, '#ecd48a', 0.0062), d(-0.016, 0.004, 0.03, 0.03, '#ecd48a', 0.0062), d(-0.025, 0.021, 0.0085, 0.032, '#ecd48a', 0.0062, 0.3, 'leaf'), d(-0.012, 0.024, 0.0085, 0.032, '#ecd48a', 0.0062, -0.12, 'leaf'), d(0.042, -0.026, 0.024, 0.03, '#e2c678', 0.0062), d(0.02, 0.012, 0.007, 0.05, '#e2c678', 0.0066, -0.5, 'leaf')]);
      for (const [S, a, yy, r] of [[T, 122, L.yC + 0.07, 0.012], [T, 58, L.yC + 0.04, 0.01], [T, 140, L.yC - 0.02, 0.009], [T, 214, L.yC + 0.08, 0.011], [T, 326, L.yC + 0.085, 0.01], [T, 40, L.yC - 0.05, 0.008]]) for (const i of [0, 1]) decal(G, S, a * D2R, S.atY(yy), [d(0, 0, r * 0.75, r * 2.6, '#fff6d8', 0.0085, i * PI / 2, 'leaf')]);
      for (let i = 0; i < 17; i++) { const a = ((i + 0.3) / 17) * TAU, q = 0.6 + ((i * 7) % 5) * 0.12; decal(G, C, a, 0.52 + (i % 3) * 0.06, [d(0, 0, 0.026 * q, 0.05 * q, '#ff7a2e', 0.0078, Math.sin(i) * 0.2, 'leaf'), d(0, -0.004, 0.014 * q, 0.03 * q, '#ffd45a', 0.0092, Math.sin(i) * 0.2, 'leaf')]); }
    });
  };
  // 보름달 등: 휜 장대 끝에 둥근 달을 매달았다
  back.daldeung = (s) => {
    s.rigs.push(() => ({ bones: [['dal', 'chest', 0.27, 0.72, -0.27]], dangles: [{ name: 'dal', rest: [0, -1, 0], grav: 0.8, hold: 0.7, drag: 0.08, k: 16, damp: 1.6, max: 0.5, sway: 0.1 }] }));
    s.extras.push((B, ctx) => {
      const o = { bone: 'dal' }, c = [0, -0.17, 0], r = 0.118;
      B.sweep(smooth([[-0.13, -0.3, -0.13, 0.0135], [-0.07, 0.0, -0.17, 0.0125], [-0.01, 0.34, -0.2, 0.0115], [0.08, 0.62, -0.225, 0.0098], [0.19, 0.745, -0.25, 0.0075], [0.275, 0.735, -0.27, 0.0055]]).map(([x, y, z, q], i) => ({ p: [x, y, z], r: q, col: mix('#8aa04a', '#c8cf78', i / 15) })), { ...cb, seg: 8, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
      for (const [x, y, z] of [[-0.088, -0.09, -0.158], [-0.045, 0.14, -0.184], [0.012, 0.42, -0.206]]) B.add(new THREE.TorusGeometry(0.0125, 0.0042, 6, 12), '#6f7f38', { ...cb, pos: [x, y, z], rot: [PI / 2, 0, 0] });
      B.tube([0, 0.012, 0], [0, -0.05, 0], 0.003, 0.003, 5, '#e8553f', o); B.lathe([[0, 0.012], [0.022, 0.008], [0.036, -0.004], [0.03, -0.01], [0, -0.01]].reverse(), 14, GOLD, { ...o, pos: [0, -0.052, 0] }); B.lathe([[0, 0], [0.028, 0.002], [0.034, 0.012], [0, 0.014]], 14, GOLD, { ...o, pos: [0, c[1] - r - 0.008, 0] });
      // 달 앞을 지나는 구름과 아래의 술
      for (const [a, y, k] of [[0.5, 0.03, 1], [2.7, -0.045, 1.1], [4.5, 0.0, 0.85]]) { const x = Math.sin(a) * (r + 0.018), z = Math.cos(a) * (r + 0.018); for (const [d, dy, q] of [[0, 0, 0.034], [0.3, -0.006, 0.024], [-0.3, -0.008, 0.026], [0.1, 0.016, 0.022]]) { const A = a + d * k; B.orb(q * k, '#dfe4fb', { ...o, pos: [Math.sin(A) * (r + 0.014), c[1] + y + dy, Math.cos(A) * (r + 0.014)], rot: [0, A, 0], scale: [1.35, 0.6, 0.5], color2: '#ffffff' }, 9, 6); } void x; void z; }
      B.orb(0.012, '#ffd25e', { ...o, pos: [0, c[1] - r - 0.022, 0] }, 8, 6); for (const q of [-1, 0, 1]) B.tube([q * 0.006, c[1] - r - 0.03, 0], [q * 0.014, c[1] - r - 0.12, 0], 0.0045, 0.008, 6, q ? '#ffd98a' : '#e8553f', o);
      strap(B, ctx, '#3a4684', 0.017);
    });
    s.glow.push((G) => { const o = { bone: 'dal' }, r = 0.118; G.orb(r, '#ffe9a0', { ...o, pos: [0, -0.17, 0], color2: '#fffbe4' }, 26, 18); for (const [a, e, q] of [[0.3, 0.35, 0.034], [0.9, -0.3, 0.022], [-0.7, 0.1, 0.03], [-0.2, -0.45, 0.026], [2.4, 0.3, 0.036], [3.2, -0.25, 0.028], [4.1, 0.15, 0.03], [2.9, 0.55, 0.018]]) { const C = Math.cos(e); G.orb(q, '#f2cf7a', { ...o, pos: [Math.sin(a) * C * r * 0.985, -0.17 + Math.sin(e) * r * 0.985, Math.cos(a) * C * r * 0.985], rot: [-e, a, 0], order: 'YXZ', scale: [1, 0.86, 0.12] }, 10, 6); } });
  };

  // ================================================================ 단오
  // 창포꽃 비녀: 붉은 점을 찍은 뿌리 비녀와 보랏빛 창포꽃 두 송이
  const iris = (B, c, r, yaw, tilt, col) => {
    const e = new THREE.Euler(tilt, yaw, 0, 'YXZ'), W = (x, y, z) => { const v = new THREE.Vector3(x * r, y * r, z * r).applyEuler(e); return [c[0] + v.x, c[1] + v.y, c[2] + v.z]; }, D = (x, y, z) => new THREE.Vector3(x, y, z).applyEuler(e).toArray();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU, x = Math.sin(a), z = Math.cos(a), side = D(Math.cos(a), 0, -Math.sin(a));
      B.sweep(smooth([[0.05, 0.05, 0.1], [0.4, 0.2, 0.26], [0.8, 0.08, 0.46], [1.08, -0.32, 0.42], [1.12, -0.66, 0.1]], 2).map(([d, y, w], j) => ({ p: W(x * d, y, z * d), rx: w * r, rz: 0.035 * r, col: j ? mix('#e6c8ff', col, Math.min(1, j / 4)) : '#fff0a0' })), { ...hb, seg: 9, ref: side, capStart: 'round', capEnd: 'round' });
      B.sweep([[0.12, 0.12, 0.035], [0.4, 0.27, 0.05], [0.66, 0.24, 0.02]].map(([d, y, w]) => ({ p: W(x * d, y, z * d), r: w * r, col: '#ffd94a' })), { ...hb, seg: 6, ref: side, capStart: 'round', capEnd: 'round' });
      const b = a + PI / 3, X = Math.sin(b), Z = Math.cos(b); B.sweep(smooth([[0.06, 0.05, 0.12], [0.26, 0.45, 0.3], [0.24, 0.9, 0.26], [0.08, 1.16, 0.05]], 2).map(([d, y, w], j) => ({ p: W(X * d, y, Z * d), rx: w * r, rz: 0.035 * r, col: mix(col, '#d9b4ff', 0.3 + j * 0.08) })), { ...hb, seg: 9, ref: D(Math.cos(b), 0, -Math.sin(b)), capStart: 'round', capEnd: 'round' });
    }
    B.orb(0.15 * r, '#fff0b0', { ...hb, pos: W(0, 0.12, 0) }, 8, 6);
  };
  head.changpo = (s) => {
    s.extras.push((B, ctx) => {
      const R = ctx.d.headR, at = (x, y, z) => headAt(ctx, x, y, z);
      // 비녀: 뒷머리를 가로지르는 깎은 뿌리
      B.sweep([[-1.42, 0.3, 0.05], [-1.3, 0.31, 0.075], [-0.5, 0.36, 0.06], [0.6, 0.42, 0.06], [1.36, 0.47, 0.085], [1.5, 0.48, 0.07]].map(([x, y, r], i) => ({ p: at(x, y, -0.86), r: r * R, col: i === 0 || i === 5 ? '#d8383a' : i === 1 || i === 4 ? '#fff6e0' : '#ead9b0' })), { ...hb, seg: 8, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
      B.orb(0.1 * R, '#d8383a', { ...hb, pos: at(1.52, 0.482, -0.86) }, 10, 7);
      // 잎: 칼처럼 뻗은 네 장
      for (const [dx, dy, dz, l, c] of [[0.35, 1, -0.35, 1.25, '#4a9a58'], [0.62, 0.8, 0.1, 1.05, '#6ab868'], [0.1, 0.9, -0.75, 1.1, '#3f8a50'], [0.55, 0.3, -0.75, 0.9, '#5aa85e']]) { const q = Math.hypot(dx, dy, dz); B.sweep(step(4, (t) => ({ p: at(0.86 + (dx / q) * l * t, 0.66 + (dy / q) * l * t - t * t * 0.16, 0.1 + (dz / q) * l * t), rx: [0.05, 0.085, 0.08, 0.05, 0.006][Math.round(t * 4)] * R, rz: 0.014 * R, col: mix(c, '#a8dc8a', t * 0.6) })), { ...hb, seg: 6, ref: [0.4, 0, 0.9], capStart: 'round', capEnd: 'round' }); }
      iris(B, at(0.94, 0.76, 0.42), 0.36 * R, 1.0, 0.75, '#8a5ae0'); iris(B, at(1.0, 0.42, -0.08), 0.27 * R, 1.5, 1.0, '#a878ee');
      // 봉오리와 이슬
      B.sweep([[0, 0.05], [0.12, 0.09], [0.28, 0.06], [0.38, 0.008]].map(([t, r]) => ({ p: at(0.72 + t * 0.2, 1.02 + t, 0.36), r: r * R, col: t < 0.1 ? '#6ab868' : '#8a54d8' })), { ...hb, seg: 8, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    });
    s.glow.push((G, ctx) => { for (const [x, y, z, r] of [[1.16, 0.62, 0.66, 0.03], [0.86, 1.05, 0.62, 0.022], [1.2, 0.3, 0.12, 0.024]]) G.orb(r * ctx.d.headR, '#e8fbff', { ...hb, pos: headAt(ctx, x, y, z) }, 7, 5); });
  };
  // 모시옷: 올이 비치는 하늘빛 옷. 자락에 물결과 붉은 붕어 두 마리
  body.mosi = (s) => {
    robe({ coat: '#dcf0f6', coat2: '#b8dff0', coatLen: 0.78, coatFlare: 0.35, trim: '#ffffff', hem: '#7cc4e2', sash: '#3f9cba', sashLen: 0.62, pants: '#ffffff', sleeve: 'wide', cuff: '#ffffff' })(s);
    s.extras.push((B, ctx) => {
      const T = ctx.torso, C = ctx.coat, L = ctx.L, n = C.n - 1;
      for (let i = 0; i < 26; i++) B.band(C, [[(i / 26) * TAU, 1.5], [(i / 26) * TAU, n - 0.4]], 0.0026, i % 2 ? '#f6fcff' : '#a4d2e6', { lift: 0.0028, sub: 4 });
      for (const [f, w, c, k, m] of [[0.42, 0.034, '#8acce6', 0.05, 0], [0.78, 0.018, '#5fb2d8', 0.09, 0.5], [1.06, 0.009, '#ffffff', 0.1, 0.9], [1.34, 0.006, '#8acce6', 0.1, 1.4]]) B.band(C, step(54, (t) => [(104 + t * 312) * D2R, f + Math.sin(t * 50 + m) * k]), w, c, { lift: 0.0044, sub: 1 });
      for (const [a, f, q, rot] of [[64, 1.72, 1, 0.25], [128, 1.3, -1, -0.2], [262, 1.9, 1, 0.1], [300, 1.35, -1, 0.3]]) decal(B, C, a * D2R, f, [{ w: 0.05, h: 0.025, shape: 'leaf', rot: PI / 2 + rot, col: '#ff7a4a', edge: '#e0502e', lift: 0.006, ww: 0 }, { x: -q * 0.004, w: 0.036, h: 0.022, shape: 'disc', col: '#ff8a58', edge: '#e0502e', lift: 0.0068 }, { x: -q * 0.032, y: 0.007, w: 0.012, h: 0.028, shape: 'leaf', rot: q * 1.1, col: '#ffb48a', edge: '#e0502e', lift: 0.0062 }, { x: -q * 0.032, y: -0.007, w: 0.012, h: 0.028, shape: 'leaf', rot: q * 2.0, col: '#ffb48a', edge: '#e0502e', lift: 0.0062 }, { x: q * 0.009, y: 0.003, w: 0.0048, h: 0.0048, shape: 'disc', col: '#2a1a16', edge: '#2a1a16', lift: 0.0085 }]);
      // 창포 잎 수와 옥 단추
      for (const [a, y, r] of [[122, L.yC + 0.01, 0.35], [130, L.yC + 0.012, 0.1], [138, L.yC + 0.004, -0.2]]) decal(B, T, a * D2R, T.atY(y), [{ w: 0.012, h: 0.075, shape: 'leaf', rot: r, col: '#7cc08a', edge: '#4a9a68', lift: 0.005 }]); decal(B, T, 128 * D2R, T.atY(L.yC + 0.05), petals(0.013, '#a884ea'));
      const k = T.point(56 * D2R, T.atY(L.yC + 0.03)); B.orb(0.011, '#9fe0c4', { ...cb, pos: [k.x, k.y - L.yC, k.z + 0.01] }, 9, 6);
    });
  };
  // 단오 부채: 산과 물을 그린 커다란 접부채를 활짝 펴서 졌다
  const FAN = { c: [0, -0.2, -0.205], r0: 0.2, r1: 0.56, a: 1.32, n: 44 };
  const fanAt = (u, r, dz = 0) => { const a = (u - 0.5) * 2 * FAN.a; return [FAN.c[0] + Math.sin(a) * r, FAN.c[1] + Math.cos(a) * r, FAN.c[2] - r * 0.1 + dz]; };
  const paper = () => {
    const hill = (u, b, k, m) => b + Math.abs(Math.sin(u * k + m)) * 0.052 + Math.sin(u * k * 2.3 + m * 2) * 0.014, L = [(u) => FAN.r0, (u) => 0.262 + Math.sin(u * 30) * 0.004, (u) => hill(u, 0.285, 5, 0.6), (u) => Math.max(hill(u, 0.285, 5, 0.6) + 0.006, hill(u, 0.34, 7, 2.1)), (u) => Math.max(hill(u, 0.34, 7, 2.1) + 0.012, hill(u, 0.385, 4, 4.4)), () => 0.53, () => FAN.r1];
    const COL = [['#fdf6e2', '#cfe9f2'], ['#8fcbe6', '#bfe4f2'], ['#3f8a6a', '#6fb884'], ['#4f86b8', '#86b4d8'], ['#fff4d8', '#fffaf0'], ['#d8443a', '#e8604a']], pos = [], nor = [], col = [], uv = [], idx = [], c0 = new THREE.Color(), n = FAN.n;
    for (const sd of [1, -1]) for (let k = 0; k < COL.length; k++) for (let i = 0; i < n; i++) {
      const b = pos.length / 3, z = (j) => (j % 2 ? 0.007 : -0.007) + sd * 0.0016;
      for (const [j, e] of [[i, 0], [i + 1, 0], [i, 1], [i + 1, 1]]) { const u = j / n, p = fanAt(u, L[k + e](u), z(j) * (0.5 + 0.5 * L[k + e](u) / FAN.r1)); pos.push(...p); const s = i % 2 ? 0.42 : -0.42, a = (u - 0.5) * 2 * FAN.a; nor.push(Math.cos(a) * s * sd, -Math.sin(a) * s * sd, sd * 0.9); c0.set(COL[k][e]).multiplyScalar(i % 2 ? 1 : 0.93); col.push(c0.r, c0.g, c0.b); uv.push(u, e); }
      if (sd > 0) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); else idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
  };
  back.danoseon = (s) => {
    s.rigs.push(() => ({ bones: [['fant', 'chest', 0, -0.2, -0.24]], dangles: [{ name: 'fant', rest: [0, -1, -0.14], grav: 0.7, hold: 0.8, drag: 0.1, k: 24, damp: 2.2, max: 0.8, sway: 0.1, limit: (v) => { if (v.z > -0.08) v.z = -0.08; } }] }));
    s.extras.push((B, ctx) => {
      B.add(paper(), null, { ...cb });
      // 살: 검게 옻칠한 겉살 둘과 대로 깎은 속살
      const n = 12; for (let i = 0; i <= n; i++) { const u = i / n, end = i === 0 || i === n; B.tube(fanAt(u, 0.0, (i - n / 2) * 0.0012), fanAt(u, end ? FAN.r1 + 0.006 : FAN.r0 + 0.02, end ? -0.001 : 0), end ? 0.0085 : 0.0058, end ? 0.0105 : 0.0066, 6, end ? '#3a1f22' : i % 2 ? '#c89a5a' : '#e0ba78', { ...cb, color2: end ? '#6a3430' : '#f0d49a' }); }
      for (const z of [0.02, -0.022]) { B.orb(0.021, GOLD, { ...cb, pos: [0, FAN.c[1], FAN.c[2] + z], scale: [1, 1, 0.5] }, 12, 8); B.orb(0.01, '#d8443a', { ...cb, pos: [0, FAN.c[1], FAN.c[2] + z * 1.45], scale: [1, 1, 0.6] }, 8, 6); }
      // 나는 학 두 마리
      for (const [u, r, k] of [[0.62, 0.468, 1], [0.7, 0.505, 0.7]]) { const p = fanAt(u, r, -0.012); B.orb(0.012 * k, '#ffffff', { ...cb, pos: p, scale: [2, 0.7, 0.4], rot: [0, 0, 0.3] }, 8, 6); for (const q of [1, -1]) B.orb(0.011 * k, q > 0 ? '#ffffff' : '#e8ecf4', { ...cb, pos: [p[0] + q * 0.006 * k, p[1] + 0.016 * k, p[2]], scale: [0.6, 1.8, 0.3], rot: [0, 0, q * 0.7] }, 8, 6); B.orb(0.0052 * k, '#2a2a34', { ...cb, pos: [p[0] - 0.027 * k, p[1] - 0.007 * k, p[2]] }, 6, 5); }
      const c = '#4aa884'; B.tube([0, 0.0, 0], [0, -0.07, 0], 0.0036, 0.0036, 5, c, { bone: 'fant' }); B.orb(0.016, '#bfe6d4', { bone: 'fant', pos: [0, -0.08, 0], scale: [1, 1, 0.6] }, 10, 7); B.tube([0, -0.095, 0], [0, -0.2, -0.004], 0.0085, 0.017, 9, c, { bone: 'fant', color2: '#8fdcb8' });
      strap(B, ctx, '#3a1f22', 0.017);
    });
    s.glow.push((G) => { const p = fanAt(0.3, 0.475, -0.013); G.orb(0.034, '#ff5a42', { ...cb, pos: p, scale: [1, 1, 0.16] }, 18, 8); });
  };

  // ================================================================ 한가위
  // 감 가지 띠: 감이 익은 가지를 둥글게 휘어 둘렀다
  const persimmon = (B, p, r, o = hb) => { B.orb(r, '#f0641e', { ...o, pos: p, scale: [1.12, 0.9, 1.12], color2: '#ff9a3e' }, 16, 11); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; B.orb(r * 0.46, '#7f9a4a', { ...o, pos: [p[0] + Math.cos(a) * r * 0.4, p[1] + r * 0.82, p[2] + Math.sin(a) * r * 0.4], scale: [1.1, 0.24, 1.1], rot: [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4], color2: '#a8bc62' }, 8, 5); } B.tube([p[0], p[1] + r * 0.82, p[2]], [p[0] + r * 0.1, p[1] + r * 1.4, p[2]], r * 0.12, r * 0.1, 5, '#6a4a30', o); B.orb(r * 0.16, '#fff0d8', { ...o, pos: [p[0] + r * 0.5, p[1] + r * 0.38, p[2] + r * 0.72], scale: [1, 1.3, 0.5] }, 7, 5); };
  head.gamttae = (s) => {
    s.rigs.push((d, L) => ({ bones: [['gam', 'head', d.headR * 1.12, L.hc[1] + d.headR * 0.42, L.hc[2] + d.headR * 0.36]], dangles: [{ name: 'gam', rest: [0.2, -1, 0.06], grav: 0.9, hold: 0.5, drag: 0.09, k: 14, damp: 1.6, max: 0.7, sway: 0.1, limit: (v) => { if (v.x < 0.12) v.x = 0.12; } }] }));
    s.extras.push((B, ctx) => {
      const R = ctx.d.headR, at = (a, y, k = 1.2, dy = 0) => headAt(ctx, Math.sin(a) * k, y + Math.cos(a) * 0.12 + dy, -0.06 + Math.cos(a) * k), w = (a) => Math.cos(a) * 0.12;
      for (const [q, c, r] of [[0, '#7a5236', 0.062], [PI, '#5e3e2a', 0.05]]) hoop(B, ctx, 0.46, 1.19, r, c, { z: -0.06, n: 90, wave: w, twist: [7, 0.05, q] });
      for (const [a, l, dy] of [[-0.7, 0.36, 0.3], [1.25, 0.42, 0.34], [2.6, 0.32, 0.3], [-2.2, 0.38, 0.28]]) B.tube(at(a, 0.46), at(a + 0.18, 0.46, 1.2 + l * 0.35, dy), 0.034 * R, 0.014 * R, 6, '#7a5236', { ...hb, color2: '#a07448' });
      // 물든 잎
      const LC = ['#e2622a', '#f29a34', '#c8412a', '#b8b040', '#f0b848']; for (let i = 0; i < 19; i++) { const a = i * 0.3307 * 1.01 - 2.9 + (i % 2) * 0.1, up = i % 3 === 0 ? 0.2 : i % 3 === 1 ? -0.13 : 0.08, p0 = at(a, 0.46, 1.22, up * 0.3), p1 = at(a + (i % 2 ? 0.16 : -0.14), 0.46, 1.36, up * 1.5), c = LC[(i * 3) % 5]; B.sweep([0, 0.35, 0.7, 1].map((t, j) => ({ p: p0.map((v, k) => lerp(v, p1[k], t)), rx: [0.02, 0.115, 0.095, 0.006][j] * R, rz: 0.014 * R, col: mix(c, '#ffd27a', t * 0.35) })), { ...hb, seg: 7, ref: [Math.cos(a) * 0.5, 0.8, -Math.sin(a) * 0.5], capStart: 'round', capEnd: 'round' }); }
      persimmon(B, at(-0.62, 0.46, 1.32, 0.08), 0.235 * R); persimmon(B, at(-0.16, 0.46, 1.34, 0.02), 0.19 * R);
      B.tube([0, 0.01, 0], [0, -0.3 * R, 0], 0.02 * R, 0.02 * R, 5, '#6a4a30', { bone: 'gam' }); persimmon(B, [0, -0.6 * R, 0], 0.215 * R, { bone: 'gam' });
    });
  };
  // 한가위빔: 감빛 옷자락에 금실로 놓은 벼 이삭, 어깨에 앉은 고추잠자리
  body.hangabim = (s) => {
    robe({ coat: '#f6b870', coat2: '#e08c40', coatLen: 0.74, coatFlare: 0.32, trim: '#fff4dc', hem: '#7a3826', sash: '#5f8040', sashLen: 0.54, pants: '#fbf3df', sleeve: 'wide', cuff: '#7a3826' })(s);
    s.extras.push((B, ctx) => {
      const T = ctx.torso, C = ctx.coat, L = ctx.L, n = C.n - 1, G1 = '#ffe07a', G2 = '#c98a22';
      // 벼 이삭: 자락 끝에서 솟아 고개를 숙였다
      for (let i = 0; i < 13; i++) {
        const a0 = ((i + 0.2) / 13) * 360, q = i % 2 ? 1 : -1, H = [n - 1.0, n - 1.7, n - 1.3][i % 3], P = (t) => [(a0 + q * (t < 0.6 ? t * t * 9 : 3.2 + (t - 0.6) * 38)) * D2R, t < 0.7 ? 0.62 + (H - 0.62) * (t / 0.7) : H - ((t - 0.7) / 0.3) ** 1.5 * 0.7];
        B.band(C, step(10, (t) => [...P(t), 0.006 - t * 0.0025]), 0.006, '#b8a84a', { lift: 0.0042, sub: 1 });
        for (let k = 0; k < 9; k++) { const t = 0.6 + k * 0.048, [a, f] = P(t); decal(B, C, a, f, [{ x: (k % 2 ? 1 : -1) * 0.007, y: -0.004, w: 0.0115, h: 0.021, shape: 'leaf', rot: q * (-0.5 - k * 0.22) + (k % 2 ? 0.5 : -0.5), col: G1, edge: G2, lift: 0.0058 }]); }
        for (const [t, r] of [[0.16, 0.5], [0.34, -0.55]]) { const [a, f] = P(t); decal(B, C, a, f, [{ x: r * 0.03, y: 0.016, w: 0.0105, h: 0.066, shape: 'leaf', rot: -r * 1.2, col: '#a8b048', edge: '#6f7a30', lift: 0.0046 }]); }
      }
      for (const [Ln] of SIDES) { const A = ctx.arms[Ln]; B.band(A, ringPath(A, L.ySh - 0.33), 0.012, G1, { lift: 0.005, sub: 2 }); B.band(A, ringPath(A, L.ySh - 0.31), 0.004, G1, { lift: 0.005, sub: 2 }); }
      // 가슴의 단풍과 고추잠자리
      for (const [a, y, c, r] of [[126, L.yC + 0.03, '#d8402a', 0.2], [134, L.yC - 0.014, '#f0c04a', -0.4], [118, L.yC - 0.05, '#e2622a', 0.6]]) decal(B, T, a * D2R, T.atY(y), [-1.1, -0.55, 0, 0.55, 1.1].map((k, i) => ({ x: Math.sin(k) * 0.009, y: Math.cos(k) * 0.009, w: 0.01, h: i === 2 ? 0.03 : 0.025, shape: 'leaf', rot: -k + r, col: c, edge: shade(c, -0.2), lift: 0.005 + i * 0.0003 })));
      const p = T.point(28 * D2R, T.atY(L.ySh + 0.008)), y = p.y - L.yC + 0.022, X = p.x * 0.96, Z = p.z * 0.6; B.sweep([[0.03, 0.0085], [0.012, 0.012], [-0.008, 0.0065], [-0.05, 0.0052], [-0.082, 0.004]].map(([d, r]) => ({ p: [X, y + 0.006 - d * 0.1, Z + d], r, col: d > 0.02 ? '#7a1f1c' : '#e2382c' })), { ...cb, seg: 7, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
      for (const q of [1, -1]) { B.orb(0.0085, '#a82a22', { ...cb, pos: [X + q * 0.007, y + 0.006, Z + 0.036] }, 7, 5); for (const [d, k, r] of [[0.012, 1, 0.25], [-0.008, 0.9, -0.2]]) B.orb(0.035 * k, '#fff6e8', { ...cb, pos: [X + q * 0.036, y + 0.014, Z + d + r * 0.03], scale: [1, 0.06, 0.24], rot: [0, -q * r, q * 0.16], color2: '#ffd8b0' }, 9, 5); }
    });
  };
  // 옥토끼: 초승달에 걸터앉아 떡방아를 찧는 흰 토끼
  back.oktokki = (s) => {
    s.rigs.push(() => ({ bones: [['tok', 'chest', 0.055, -0.03, -0.245], ['tokE', 'tok', 0, 0.165, 0], ['gong', 'chest', -0.055, 0.13, -0.27]], dangles: [{ name: 'tokE', rest: [0.1, 1, 0.2], grav: 0, hold: 1.2, drag: 0.09, k: 50, damp: 3, max: 0.7, sway: 0.12 }, { name: 'gong', rest: [-0.08, -1, 0], grav: 0.2, hold: 1.4, drag: 0.03, k: 26, damp: 1.2, max: 0.3, sway: 0.3 }] }));
    s.extras.push((B, ctx) => {
      const t = { bone: 'tok' }, W = '#ffffff', W2 = '#e8e4f4', PK = '#ffb3c4';
      B.orb(0.066, W2, { ...t, pos: [0, 0.03, 0], scale: [0.95, 1.12, 0.92], color2: W }, 16, 12); B.orb(0.022, W, { ...t, pos: [0.062, 0.0, 0.018] }, 9, 7);
      // 색동 조끼와 옥 방울
      B.lathe([[0.066, 0.005], [0.0665, 0.03], [0.058, 0.066], [0.04, 0.086]], 18, '#e8505a', { ...t, color2: '#ff8a7a' }); B.lathe([[0.0672, 0.004], [0.0688, 0.01], [0.068, 0.016]], 18, GOLD, t); B.orb(0.0135, '#6fd8b0', { ...t, pos: [-0.018, 0.077, -0.044], color2: '#c8fae4' }, 9, 7);
      // 머리: 뒤쪽(보는 이 쪽)을 본다
      B.orb(0.06, W, { ...t, pos: [0, 0.128, -0.006], scale: [1.05, 0.95, 0.96], color2: W }, 18, 13); B.orb(0.026, W, { ...t, pos: [-0.012, 0.114, -0.05], scale: [1.2, 0.8, 0.7] }, 11, 7); B.orb(0.0062, '#ff8a9a', { ...t, pos: [-0.015, 0.122, -0.069], scale: [1.3, 0.8, 0.7] }, 7, 5);
      for (const q of [1, -1]) { B.orb(0.0118, '#2c1c22', { ...t, pos: [-0.012 + q * 0.028, 0.136, -0.0545], scale: [0.9, 1.15, 0.5] }, 10, 8); B.orb(0.004, W, { ...t, pos: [-0.012 + q * 0.028 - 0.003, 0.1405, -0.06] }, 6, 5); B.orb(0.011, PK, { ...t, pos: [-0.012 + q * 0.043, 0.118, -0.046], scale: [1.2, 0.7, 0.4] }, 8, 5); B.sweep([[q * 0.04, 0.056, -0.02, 0.0185], [-0.035 + q * 0.018, 0.058, -0.052, 0.016], [-0.092 + q * 0.012, 0.075 + q * 0.012, -0.03, 0.016]].map(([x, y, z, r]) => ({ p: [x, y, z], r, col: W })), { ...t, seg: 8, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' }); B.sweep([[q * 0.034, -0.012, -0.03, 0.026], [q * 0.04, -0.03, -0.064, 0.02], [q * 0.04, -0.026, -0.082, 0.017]].map(([x, y, z, r]) => ({ p: [x, y, z], r, col: W })), { ...t, seg: 8, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
        const e = [[0, 0, 0, 0.014], [q * 0.01, 0.045, 0.004, 0.021], [q * 0.02, 0.09, 0.012, 0.02], [q * 0.024, 0.122, 0.022, 0.006]]; B.sweep(e.map(([x, y, z, r]) => ({ p: [q * 0.024 + x, y, z], rx: r, rz: r * 0.45, col: W })), { bone: 'tokE', seg: 9, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' }); B.sweep(e.slice(1, 3).map(([x, y, z, r]) => ({ p: [q * 0.024 + x, y, z - r * 0.32], rx: r * 0.58, rz: r * 0.2, col: PK })), { bone: 'tokE', seg: 7, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' }); }
      // 절구와 떡, 절굿공이
      B.lathe([[0, 0], [0.04, 0], [0.044, 0.012], [0.03, 0.036], [0.033, 0.05], [0.055, 0.088], [0.056, 0.098], [0.046, 0.1], [0.036, 0.088], [0, 0.082]], 18, '#7a5236', { ...cb, pos: [-0.075, -0.072, -0.27], color2: '#b98a58' }); B.add(new THREE.TorusGeometry(0.0545, 0.0045, 6, 20), '#d8b078', { ...cb, pos: [-0.075, 0.024, -0.27], rot: [PI / 2, 0, 0] }); B.orb(0.037, '#fffaf0', { ...cb, pos: [-0.075, 0.02, -0.27], scale: [1, 0.5, 1] }, 12, 7);
      B.tube([0, 0.05, 0], [0, -0.11, 0], 0.0105, 0.0105, 8, '#c89a62', { bone: 'gong' }); B.sweep([[0.056, 0.012], [0.03, 0.019], [-0.02, 0.012]].map(([y, r]) => ({ p: [0, y, 0], r, col: '#a8784a' })), { bone: 'gong', seg: 9, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' }); B.sweep([[-0.04, 0.012], [-0.075, 0.021], [-0.115, 0.018]].map(([y, r]) => ({ p: [0, y, 0], r, col: '#a8784a' })), { bone: 'gong', seg: 9, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
      for (const [x, y, z, r] of [[0.2, -0.13, -0.2, 0.034], [-0.19, -0.14, -0.2, 0.03]]) cloud(B, cb, x, y, z, r, '#ffffff', '#cfd8f6');
      strap(B, ctx, '#8f9ee0', 0.017);
    });
    s.glow.push((G) => { const c = [0, 0.1, -0.2], r = 0.215; G.sweep(step(24, (t) => { const a = lerp(-1.95, 1.95, t) - PI / 2, k = Math.sin(t * PI); return { p: [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2]], rx: 0.005 + k * 0.045, rz: 0.004 + k * 0.034, col: mix('#ffd97a', '#fff8d8', k) }; }), { seg: 10, ...cb, ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); for (const [x, y, q] of [[0.09, 0.3, 0.011], [-0.12, 0.26, 0.008], [0.0, 0.36, 0.007]]) G.orb(q, '#fff6d0', { ...cb, pos: [x, y, -0.2] }, 7, 5); });
  };
  return { head, body, back };
}
