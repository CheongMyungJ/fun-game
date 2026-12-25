// 미리내 사람들의 차림(npcLook): 달배 사공, 견우, 별쇠 대장장이, 직녀, 칠성 어멈. character.js 의 NPC_LOOK 에 섞여 들어간다
//   extras(B, ctx) 빛을 받는 부분, glow(G, ctx) 스스로 빛나는 부분
import * as THREE from 'three';
import { star, star5 } from './weaponkit.js';

const PI = Math.PI, TAU = PI * 2, D = PI / 180;
const at = (bone, x, y, z, o = {}) => ({ bone, pos: [x, y, z], ...o });
// 옷자락에 수놓은 별: 표면을 따라 붙는다. [도는 각(도, 앞이 90), 높이(0 아래 ~ 1 위), 크기]
const stitch = (B, S, list, col, edge) => { if (S) B.plates(S, list.map(([a, t, r]) => ({ a: a * D, f: t * (S.n - 1), w: r, h: r, shape: 'star', col, edge: edge || col, lift: 0.004 })), { tilt: 0, bulge: 0.004, inset: 0.6 }); };
// 초승달: 두 원 사이의 살. d 는 두께, a0 은 벌어진 쪽
export function crescent(r, d, cut = 0.55, n = 14) {
  const s = new THREE.Shape(), k = r * cut, R2 = Math.hypot(r, k), h = Math.atan2(r, k); s.absarc(0, 0, r, PI / 2, -PI / 2 + TAU, false);
  for (let i = 0; i <= n; i++) { const a = PI + h - (2 * h * i) / n; s.lineTo(k + Math.cos(a) * R2, Math.sin(a) * R2); }
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: r * 0.06, bevelThickness: d * 0.3, bevelSegments: 1, curveSegments: 18, steps: 1 }); g.translate(0, 0, -d / 2); g.deleteAttribute('uv'); return g;
}
// 몸통을 비껴 두르는 끈: 앞(왼어깨 → 오른 허리)과 뒤를 이어 표면에 붙인다
const slung = (B, ctx, w, col, o = {}) => { const S = ctx.torso, L = ctx.L, f = (y) => S.atY(y), y0 = L.ySh + 0.022 + (o.y || 0), y1 = L.yW + 0.03 + (o.y || 0), P = (g) => Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [(90 + g * (52 - t * 104)) * D + (g < 0 ? PI : 0), f(y0 + (y1 - y0) * t)]; }); for (const g of [1, -1]) B.band(S, P(g), w, col, { lift: o.lift ?? 0.012, sub: 3 }); };
// 매끈하게 이은 긴 천: 점 [x, y, z, 반폭] 사이를 둥글게 잇는다
const cloth = (B, pts, cols, n, o) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), m = pts.length - 1, col = (t) => { const k = t * (cols.length - 1), i = Math.min(cols.length - 2, Math.floor(k)); return [cols[i], cols[i + 1], k - i]; }; B.sweep(Array.from({ length: n + 1 }, (_, i) => { const t = i / n, k = t * m, j = Math.min(m - 1, Math.floor(k)), p = c.getPoint(t); return { p: [p.x, p.y, p.z], rx: pts[j][3] + (pts[j + 1][3] - pts[j][3]) * (k - j), rz: 0.005, col: '#' + new THREE.Color(col(t)[0]).lerp(new THREE.Color(col(t)[1]), col(t)[2]).getHexString() }; }), o); };
// 손에 쥔 막대 위의 자리: 막대는 손의 z 쪽으로 뻗는다
const F = (z = 0, o = {}) => ({ bone: 'handR', pos: [0, -0.045, z], ...o });

export const MIRIFOLK = {
  // 달배 사공: 밤빛 장옷에 은실 물결, 초승달을 꽂은 삿갓, 끝에 달등이 걸린 긴 노
  moonferry: {
    spec: {
      hands: { R: 'grip' },
      build: 'm', imp: 'C', skin: '#e2b592', hair: '#38405e', hair2: '#6a78a8', eye: '#7aa8e8', brow: '#2c3450', hairdo: { back: 'long', bang: 'see' }, face: { smile: 0.02, blush: 0.14 },
      coat: '#2f3f78', coat2: '#26346a', coatLen: 0.66, coatFlare: 0.31, trim: '#dfe8ff', hem: '#a9bdf0', sash: '#c9d8ff', sashLen: 0.46, pants: '#dfe4f4', legWrap: '#eef1fb', boots: '#252a48', sleeve: 'wide', cuff: '#a9bdf0', hat: 'straw', hatColor: '#cfc6b8',
      extras(B, ctx) {
        // 삿갓 앞의 은빛 초승달, 옷자락에 수놓은 별과 허리의 물결 장식
        const R = ctx.d.headR, h = ctx.hc; B.add(crescent(R * 0.3, 0.012), '#f2f5ff', at('head', h[0], h[1] + R * 1.22, h[2] + R * 0.98, { rot: [-0.62, 0, PI * 0.72] }));
        stitch(B, ctx.coat, [[126, 0.2, 0.062], [150, 0.42, 0.034], [140, 0.14, 0.026], [112, 0.5, 0.024], [50, 0.24, 0.056], [30, 0.46, 0.036], [66, 0.52, 0.024], [36, 0.14, 0.024], [178, 0.2, 0.05], [2, 0.18, 0.05], [214, 0.3, 0.04], [262, 0.2, 0.06], [308, 0.34, 0.04]], '#f4f6ff', '#9fb4f0');
        { const q = ctx.torso.point(62 * D, ctx.torso.atY(ctx.L.yC + 0.03)); B.add(crescent(0.034, 0.008), '#eef2ff', at('chest', q.x, q.y - ctx.L.yC, q.z + 0.006, { rot: [0, 0.4, -0.5] })); }
        for (let i = 0; i < 3; i++) B.add(new THREE.TorusGeometry(0.052 - i * 0.012, 0.007, 6, 18, PI), i % 2 ? '#8fa8ea' : '#eef2ff', at('hips', -0.17, -0.09, 0.09, { rot: [0, -0.9, 0] }));
        // 노: 별빛이 밴 흰 나무, 끝에 매단 갈고리
        B.rod(0.017, 0.02, -0.75, 1.02, 9, '#b9bedc', F()); B.box(0.13, 0.028, 0.6, '#d9ddf2', F(1.28)); B.box(0.135, 0.032, 0.05, '#6f7fc0', F(1.02)); B.box(0.135, 0.032, 0.05, '#6f7fc0', F(1.56));
        B.sweep([[0, -0.045, 0.72], [0, -0.11, 0.79], [0, -0.165, 0.76], [0, -0.17, 0.7]].map((p) => ({ p, r: 0.009, col: '#8a90b8' })), { seg: 7, bone: 'handR', capStart: 'round', capEnd: 'round' });
      },
      glow(G) { G.add(crescent(0.085, 0.04), '#ffe39a', { bone: 'handR', pos: [0, -0.165, 0.6], rot: [PI / 2, 0, 0.4], order: 'XYZ' }); G.orb(0.022, '#fffbe6', { bone: 'handR', pos: [0, -0.185, 0.595] }, 9, 7); },
    },
    stance: { armR: [-0.35, 0, -0.3], foreR: [-1.0, 0, 0], handR: [-0.35, 0, 0], armL: [0.02, 0, 0.12], foreL: [-0.5, -0.3, 0], spine: [-0.02, 0.06, 0], head: [0.02, -0.08, 0.03], legL: [0, 0, 0.07], legR: [0, 0, -0.07] },
    gait: { stride: 0.9, kick: 0.45 },
  },
  // 견우: 하늘빛 쾌자에 별 머리띠. 어깨에 감은 고삐와 빈 코뚜레, 허리의 쇠방울. 소를 잃고 한숨이 늘었다
  oxherd: {
    spec: {
      hands: { R: 'grip' },
      build: 'm', frame: 'hero', imp: 'A', skin: '#e4ac80', hair: '#2b2a3e', hair2: '#54557c', eye: '#5a7ad0', hairdo: { back: 'pony', bang: 'curtain' }, face: { smile: 0.0, tilt: -0.04, blush: 0.16, browArch: 0.05 },
      coat: '#4f8fd8', coat2: '#3f7cc4', coatLen: 0.56, coatFlare: 0.28, trim: '#fdf4dc', hem: '#fdf4dc', sash: '#e0a03a', sashLen: 0.4, pants: '#efe8d6', legWrap: '#d9c9a4', boots: '#6a4a34', sleeve: 'bare', bracer: '#fdf4dc', hat: 'headband', hatColor: '#fdf4dc',
      bodyK: { sh: 1.04, limb: 1.06 },
      extras(B, ctx) {
        const R = ctx.d.headR, h = ctx.hc; star5(B, [h[0], h[1] + R * 0.5, h[2] + R * 1.09], R * 0.2, '#ffce4a', 'z', PI / 2, { bone: 'head' });
        // 어깨에 비껴 감은 고삐 세 가닥, 등에 걸린 매듭
        for (const k of [0, 1, 2]) slung(B, ctx, 0.022, k % 2 ? '#8a5a30' : '#c8924e', { y: -k * 0.024, lift: 0.014 + (k % 2) * 0.004 });
        // 손에 든 빈 코뚜레와 늘어진 줄
        B.add(new THREE.TorusGeometry(0.07, 0.013, 8, 22), '#7a4a28', F(0.02, { rot: [0, PI / 2, 0], pos: [0, -0.115, 0.02] })); B.orb(0.022, '#c8924e', at('handR', 0, -0.045, 0.03), 8, 6);
        for (const [x, l] of [[0.012, 0.3], [-0.014, 0.22]]) B.tube([x, -0.18, 0.02], [x * 2.4, -0.18 - l, 0.05], 0.008, 0.006, 5, '#c8924e', { bone: 'handR' });
        // 허리의 쇠방울 둘과 여물 주머니
        for (const [x, y, r] of [[0.15, -0.12, 0.042], [0.19, -0.08, 0.03]]) { B.tube([x, 0.0, 0.135], [x, y + r, 0.15], 0.005, 0.005, 5, '#8a5a30', { bone: 'hips' }); B.lathe([[r * 0.9, -r * 0.7], [r * 1.05, -r * 0.7], [r * 0.8, 0], [r * 0.5, r], [0.0, r * 1.1]], 12, '#e0a03a', at('hips', x, y, 0.15, { color2: '#ffe08a' })); B.orb(r * 0.34, '#7a4a1a', at('hips', x, y - r * 0.85, 0.15), 7, 5); }
        B.orb(0.062, '#cbb489', at('hips', -0.19, -0.1, 0.03, { scale: [0.8, 1.1, 1] }), 12, 9); for (let i = 0; i < 6; i++) B.tube([-0.19, -0.05, 0.03], [-0.19 + Math.sin(i * 1.7) * 0.045, 0.03 + (i % 3) * 0.012, 0.03 + Math.cos(i * 1.7) * 0.04], 0.006, 0.002, 4, i % 2 ? '#b8c86a' : '#8fae54', { bone: 'hips' });
        stitch(B, ctx.coat, [[128, 0.24, 0.05], [146, 0.4, 0.03], [48, 0.24, 0.05], [30, 0.4, 0.03], [270, 0.3, 0.07]], '#ffe39a', '#e0a03a');
      },
    },
    stance: { armR: [-0.12, 0, -0.16], foreR: [-0.95, 0.35, 0], handR: [0.1, 0, 0], armL: [0.0, 0, 0.5], foreL: [-1.4, -1.1, 0], spine: [0.05, 0, 0], head: [0.04, 0.05, 0.05], legL: [0, 0, 0.08], legR: [0, 0, -0.08] },
    gait: { stride: 0.95, kick: 0.5 },
  },
  // 풀무 할멈: 그을린 팔뚝, 별 조각이 튄 가죽 앞치마, 비녀 대신 꽂은 집게, 별쇠가 아직 식지 않은 망치
  starsmith: {
    spec: {
      hands: { R: 'grip' },
      build: 'f', frame: 'hero', imp: 'E', skin: '#d49a72', hair: '#cfd2e4', hair2: '#f2f4ff', eye: '#ffb03a', hairdo: { back: 'bun', bang: 'none', line: 0.6 }, brow: '#9a9cb4', face: { smile: 0.03, blush: 0.2, browW: 0.08, browArch: 0.02, nose: 1.16, deco: 4 },
      coat: '#8a4a3a', coat2: '#6e382e', coatLen: 0.36, coatFlare: 0.26, trim: null, collar: false, sash: '#2c2a3c', sashTails: 0, pants: '#4a4660', legWrap: '#6a6484', boots: '#26232e', sleeve: 'bare', bracer: '#2c2a3c', bracerTrim: '#c9a24a', hat: 'headband', hatColor: '#e8604a',
      bodyK: { sh: 1.0, limb: 1.16, waist: 1.24, hip: 1.1, belly: 0.16, bust: 0.94 },
      extras(B, ctx) {
        const S = ctx.torso, top = ctx.coat.n - 1, half = (s, f0, f1, w0, w1, lift) => { const L = [], Rr = []; for (let i = 0; i < 7; i++) { const t = i / 6, f = f0 + (f1 - f0) * t, w = w0 + (w1 - w0) * t; L.push([(90 - w) * D, f]); Rr.push([(90 + w) * D, f]); } B.gore(s, L, Rr, '#3a3248', { lift, nu: 8 }); for (const e of [L, Rr]) B.band(s, e, 0.009, '#7a6a9a', { lift: lift + 0.001, sub: 1, line: false }); return [L, Rr]; };
        half(ctx.coat, top, 0.3, 46, 40, 0.006); const [l1, r1] = half(S, 2, 6.4, 40, 30, 0.006);
        for (const e of [l1, r1]) { const q = e[e.length - 1]; B.band(S, [q, [q[0], q[1] + 1.4], [PI / 2 + (q[0] - PI / 2) * 1.35, q[1] + 3.2]], 0.014, '#2a2438', { lift: 0.005, sub: 2, line: false }); }
        // 비녀 대신 꽂은 집게
        const R = ctx.d.headR, h = ctx.hc; for (const s of [1, -1]) B.tube([h[0] - R * 0.95, h[1] + R * (0.62 + s * 0.05), h[2] - R * 0.92], [h[0] + R * 1.15, h[1] + R * (0.92 + s * 0.2), h[2] - R * 0.86], 0.0095, 0.007, 7, '#6a7090', { bone: 'head' });
        B.orb(0.017, '#c9a24a', { bone: 'head', pos: [h[0] + R * 0.1, h[1] + R * 0.77, h[2] - R * 0.89] }, 8, 6);
        // 망치: 자루와 검푸른 쇳덩이
        B.rod(0.017, 0.017, -0.12, 0.42, 9, '#6b4526', F()); for (const z of [-0.1, 0.02]) B.rod(0.021, 0.021, z, z + 0.05, 9, '#2c2a3c', F()); B.box(0.092, 0.19, 0.11, '#3f4668', F(0.45)); for (const s of [1, -1]) B.box(0.1, 0.03, 0.118, '#8f98c8', F(0.45, { pos: [0, -0.045 + s * 0.085, 0.45] }));
        // 허리의 정과 별쇠 덩이를 담은 그물
        for (const [x, c] of [[-0.16, '#aeb5c8'], [-0.19, '#8a90a8']]) B.box(0.018, 0.11, 0.016, c, at('hips', x, -0.12, 0.08)); B.orb(0.07, '#4a4260', at('hips', 0.21, -0.1, 0.01, { scale: [0.75, 1, 1] }), 12, 9);
      },
      glow(G, ctx) { for (const s of [1, -1]) G.box(0.094, 0.008, 0.112, '#ffb84a', F(0.45, { pos: [0, -0.045 + s * 0.102, 0.45] })); for (const [x, y, z, r] of [[0.245, -0.06, 0.03, 0.02], [0.262, -0.11, 0.0, 0.026], [0.24, -0.13, 0.05, 0.016]]) G.add(new THREE.OctahedronGeometry(r, 0), '#7fb0ff', at('hips', x, y, z, { rot: [0.4, x * 9, 0.3] })); if (ctx.coat) for (const [a, t, r] of [[74, 0.62, 0.02], [104, 0.4, 0.026], [82, 0.22, 0.016], [112, 0.74, 0.014]]) G.plates(ctx.coat, [{ a: a * D, f: t * (ctx.coat.n - 1), w: r, h: r, shape: 'spark', col: '#ffd26a', edge: '#ff8a3a', lift: 0.012 }], { tilt: 0 }); },
    },
    stance: { armR: [0.05, 0, -0.24], foreR: [-0.7, 0, 0], handR: [0.4, 0, 0], armL: [0, 0, 0.55], foreL: [-1.45, -1.15, 0], spine: [0.12, 0, 0], head: [-0.08, 0, 0], legL: [0, 0, 0.11], legR: [0, 0, -0.11] },
    gait: { stride: 0.84, kick: 0.45 },
  },
  // 직녀: 은하를 짜 넣은 치마와 날개옷 자락. 손에는 북, 머리에는 베틀 빗과 별 비녀
  weaver: {
    spec: {
      hands: { R: 'grip' },
      build: 'f', imp: 'B', skin: '#f8dccb', hair: '#3a3466', hair2: '#7a72c8', hairHi: '#cfd0ff', eye: '#8a7af0', hairdo: { back: 'long', bang: 'curtain' }, pin: '#ffe08a', face: { smile: 0.008, blush: 0.24, lip: '#d8627e' },
      skirt: '#3d3a86', skirtFlare: 0.4, skirtLen: 1.08, skirtBand: '#ffffff', coat: '#fbf7ff', coat2: '#f0eaff', trim: '#b8a4f4', ribbon: '#ff8fb0', hem: '#8fb4ff', sleeve: 'wide', cuff: '#a9c4ff', boots: '#f6f3ea',
      extras(B, ctx) {
        const S = ctx.skirt, R = ctx.d.headR, h = ctx.hc, C = ctx.torso;
        // 치마를 비스듬히 가로지르는 은하: 넓은 빛띠 둘레로 별이 흩어진다
        const rnd = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); }, river = (t) => 0.13 + t * 0.62 + Math.sin(t * PI * 1.7) * 0.06, dust = [], big = [];
        for (let i = 0; i < 150; i++) { const t = (i + rnd(i, 1)) / 150, u = (rnd(i, 2) + rnd(i, 3) + rnd(i, 4)) / 1.5 - 1, e = 1 - Math.abs(u), r = 0.011 + e * e * 0.03 * (0.5 + rnd(i, 5)); dust.push({ a: (178 - t * 176) * D, f: Math.max(0.03, river(t) + u * 0.17) * (S.n - 1), w: r * 1.5, h: r, rot: 0.5, shape: 'round', col: e > 0.72 ? '#dfe8ff' : e > 0.48 ? '#9fb0ff' : e > 0.25 ? '#8a7ae0' : '#6a5cc0', edge: e > 0.5 ? '#8f9cf4' : '#5a50b0', lift: 0.004 + e * 0.004 }); }
        B.plates(S, dust, { tilt: 0, bulge: 0.0015, inset: 0.66 });
        for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9; big.push([178 - t * 176, river(t) + (i % 2 ? 0.05 : -0.04), 0.05 + (i % 3) * 0.018]); } for (let i = 0; i < 16; i++) big.push([200 + i * 9.2, 0.12 + rnd(i, 7) * 0.6, 0.026 + rnd(i, 8) * 0.03]); if (S) B.plates(S, big.map(([a, t, r]) => ({ a: a * D, f: t * (S.n - 1), w: r, h: r, shape: 'star', col: '#fff6cf', edge: '#ffe39a', lift: 0.011 })), { tilt: 0, bulge: 0.004, inset: 0.6 });
        // 날개옷: 등 뒤로 넓게 두르고 팔꿈치에 걸쳐 흘러내리는 얇은 자락
        const half = [[0.12, 0.11, -0.2, 0.05], [0.24, 0.16, -0.15, 0.048], [0.33, 0.02, -0.1, 0.05], [0.36, -0.22, -0.1, 0.055], [0.35, -0.5, -0.16, 0.058], [0.4, -0.78, -0.25, 0.052], [0.47, -1.0, -0.33, 0.016]], all = [...half.map(([x, y, z, w]) => [-x, y, z, w]).reverse(), [0, 0.03, -0.22, 0.055], ...half];
        cloth(B, all, ['#fff4f4', '#ffcfe2', '#eccdf8', '#cfe0ff', '#eccdf8', '#ffcfe2', '#fff4f4'], 44, { seg: 8, bone: 'chest', ref: [0, 0.25, -1], capStart: 'round', capEnd: 'round' });
        // 베틀 빗과 별 비녀
        B.add(new THREE.TorusGeometry(R * 0.36, R * 0.045, 7, 18, PI), '#ffd76a', { bone: 'head', pos: [h[0], h[1] + R * 0.86, h[2] - R * 0.35], rot: [-0.35, 0, 0] }); for (let i = 0; i < 9; i++) B.box(R * 0.03, R * 0.2, R * 0.03, '#f0b83a', { bone: 'head', pos: [h[0] + (i - 4) * R * 0.082, h[1] + R * 0.84, h[2] - R * 0.35], rot: [-0.35, 0, 0] });
        for (const s of [1, -1]) star5(B, [h[0] + s * R * 0.92, h[1] + R * 0.52, h[2] + R * 0.3], R * 0.17, s > 0 ? '#ffe08a' : '#ffb0c8', 'x', PI / 2, { bone: 'head' });
        // 북(베틀의 배 모양 실통)과 손에서 흘러나온 실
        B.sweep([[-0.13, 0.002], [-0.09, 0.02], [0, 0.031], [0.09, 0.02], [0.13, 0.002]].map(([z, r]) => ({ p: [0, -0.05, z + 0.02], rx: r, rz: r * 0.72, col: '#a8683a' })), { seg: 10, bone: 'handR', ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
        if (C) for (const s of [1, -1]) B.orb(0.014, '#ff8fb0', at('chest', s * 0.03, 0.05, 0.12), 8, 6);
      },
      glow(G) { G.rod(0.017, 0.017, -0.045, 0.085, 9, '#bfe0ff', { bone: 'handR', pos: [0, -0.036, 0] }); G.sweep([[0, -0.03, 0.06], [0.03, -0.14, 0.12], [0.02, -0.32, 0.1], [0.06, -0.52, 0.16], [0.02, -0.72, 0.14]].map((p, i) => ({ p, r: 0.0045 * (1 - i * 0.12), col: i % 2 ? '#ffe9ff' : '#a9d8ff' })), { seg: 5, bone: 'handR' }); },
    },
    stance: { armR: [-0.35, 0.1, -0.24], foreR: [-1.3, 0.35, 0], handR: [0.1, 0, 0], armL: [-0.3, 0, 0.24], foreL: [-1.15, -0.8, 0], spine: [-0.02, 0.05, 0], head: [0.08, -0.06, 0.05] },
    gait: { stride: 0.8, kick: 0.4 },
  },
  // 칠성 어멈: 남빛 치마에 북두칠성, 허리에는 일곱 아들의 버선. 물에 젖은 치맛단, 손에는 아이들을 부르던 등불
  starmom: {
    spec: {
      hands: { R: 'grip' },
      build: 'f', imp: 'E', skin: '#ecc09a', hair: '#e2e0ea', hair2: '#ffffff', eye: '#5a6a9a', hairdo: { back: 'bun', bang: 'none', line: 0.58 }, pin: '#8fb4ff', brow: '#b4b0c0', face: { smile: 0.03, blush: 0.3, tilt: 0.05, browW: 0.05, browArch: 0.07, nose: 1.06 }, bodyK: { waist: 1.12, bust: 0.94 },
      skirt: '#33457e', skirtFlare: 0.36, skirtLen: 0.98, coat: '#f4ecd8', coat2: '#f4ecd8', trim: '#6a86cc', ribbon: '#ffce5a', hem: '#7f9ad8', sleeve: 'narrow', bracer: '#6a86cc', bracerTrim: '#ffffff', boots: '#f6f3ea',
      extras(B, ctx) {
        const S = ctx.skirt, n = S.n - 1, P = [[138, 0.5], [122, 0.55], [108, 0.49], [94, 0.44], [88, 0.27], [66, 0.24], [60, 0.4]];
        B.plates(S, P.slice(1).flatMap((q, i) => Array.from({ length: 6 }, (_, k) => { const t = (k + 1) / 7; return { a: (P[i][0] + (q[0] - P[i][0]) * t) * D, f: (P[i][1] + (q[1] - P[i][1]) * t) * n, w: 0.012, h: 0.012, shape: 'round', col: '#cfdcff', edge: '#9fb8ff', lift: 0.006 }; })), { tilt: 0, bulge: 0.002 });
        stitch(B, S, P.map(([a, t], i) => [a, t, i === 6 ? 0.088 : 0.07]), '#ffe28a', '#fff8dc');
        // 허리에 매단 버선 일곱 짝: 저마다 크기가 다르다
        for (let i = 0; i < 7; i++) { const a = [152, 140, 128, 52, 40, 28, 16][i] * D, s = 1.5 - i * 0.11, q = S.point(a, n * 0.68), N = S.normal(a, n * 0.68), x = q.x + N.x * 0.014, z = q.z + N.z * 0.014, y = q.y - ctx.L.yH, r = [0, PI / 2 - a, 0]; B.tube([q.x * 0.86, y + 0.09, q.z * 0.86], [x, y + 0.02, z], 0.0035, 0.0035, 4, '#ffce5a', { bone: 'hips' }); B.box(0.026 * s, 0.05 * s, 0.018, '#fbf8f0', at('hips', x, y, z, { rot: r })); B.orb(0.021 * s, ['#ff8fa0', '#8fb4ff', '#ffd27a', '#b8e0a0', '#ffb07a', '#c9b0ff', '#8fe0d8'][i], at('hips', x + Math.sin(a) * 0.016 * s, y - 0.027 * s, z - Math.cos(a) * 0.016 * s, { rot: r, scale: [1.5, 0.72, 0.7] }), 9, 6); }
        // 어깨의 무명 포대기 띠
        slung(B, ctx, 0.05, '#8fa4d8', { lift: 0.01 });
        // 등불: 휜 대, 매듭
        B.rod(0.011, 0.012, -0.22, 0.5, 8, '#8a6a4a', F()); B.sweep([[0, -0.045, 0.49], [0, -0.06, 0.57], [0, -0.11, 0.62], [0, -0.17, 0.6]].map((p) => ({ p, r: 0.0105, col: '#8a6a4a' })), { seg: 7, bone: 'handR', capEnd: 'round' }); B.tube([0, -0.17, 0.6], [0, -0.17, 0.5], 0.004, 0.004, 5, '#d8b45a', { bone: 'handR' });
        for (const z of [0.505, 0.345]) B.cyl(0.05, 0.05, 0.018, 12, '#4a3a5a', at('handR', 0, -0.17, z, { rot: [PI / 2, 0, 0] })); B.cone(0.012, 0.09, 7, '#e0605a', at('handR', 0, -0.17, 0.29, { rot: [PI / 2, 0, 0] }));
      },
      glow(G) { G.orb(0.072, '#ffd98a', at('handR', 0, -0.17, 0.425, { scale: [1, 1, 1.06] }), 16, 11); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; star(G, [Math.cos(a) * 0.066, -0.17 + Math.sin(a) * 0.066, 0.425 + (i % 2 ? 0.02 : -0.02)], 0.02, '#fffbe6', Math.abs(Math.cos(a)) > 0.7 ? 'x' : 'y', { bone: 'handR' }); } },
    },
    stance: { spine: [0.16, 0, 0], head: [-0.12, 0.04, 0.03], armR: [-0.55, 0, -0.24], foreR: [-0.95, 0, 0], handR: [0.05, 0, 0], armL: [-0.28, 0, 0.2], foreL: [-1.3, -0.95, 0] },
    gait: { stride: 0.72, kick: 0.36 },
  },
};
