// 무당의 무기: 신방울(bell, 오른손) · 무당부채(bellfan, 왼손) · 오방기의 깃대(flag). 깃대의 비단과 방울의 끈은 silk.js 가 매 장면 날린다
//   좌표는 weapons.js 와 같다(손잡이 = (0, GRIP_Y, 0), 긴 축 = +Z). 단계 1~10, 꾸미기 'lotus'(방울·부채) · 'fine'(깃대), 전설 dok·gang·tig·eod
import * as THREE from 'three';
import { shade, mix } from './util.js';
import { relicHorn as horn, relicFlame as flame, relicImp as imp, relicStripe as stripe, relicGloom as gloom, relicGlare as glare } from './relicarms.js';
import { GRIP_Y, TIER, hilt, both, flower, collar, shard, sprig, snowStar, star, star5, crescent, DIPPER, PATCH, PEARL } from './weaponkit.js';
import { fan, poleShaft } from './weapons2.js';

const PI = Math.PI, g = GRIP_Y;
export const OBANG = ['#e8362c', '#f7f8fb', '#ffc62a', '#2f6fe8', '#22a45a'];      // 다섯 방위의 빛깔: 빨강·하양·노랑·파랑·초록
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), Y = new THREE.Vector3(0, 1, 0);
const turn = (d) => { V.set(...d).normalize(); E.setFromQuaternion(Q.setFromUnitVectors(Y, V)); return [E.x, E.y, E.z]; };

// ------------------------------------------------------------------ 방울 하나
// p: 매달린 자리(꼭지), d: 늘어진 쪽, r: 반지름
function jing(B, p, d, r, col, o = {}) {
  const m = Math.hypot(...d), u = d.map((v) => v / m), at = (q) => p.map((v, i) => v + u[i] * r * q), rot = turn(u.map((v) => -v)), hi = shade(col, 0.2), lo = shade(col, -0.16, 0.7);
  B.orb(r * 0.2, lo, { pos: at(0.12) }, 7, 5);
  B.orb(r, col, { pos: at(1.2), color2: hi }, 14, 10);
  B.lathe([[r * 0.985, -r * 0.09], [r * 1.09, -r * 0.05], [r * 1.09, r * 0.05], [r * 0.985, r * 0.09]], 16, hi, { rot, pos: at(1.2) });
  if (o.slit === false) return;
  // 아래쪽의 소리구멍: 가로 틈과 양 끝의 둥근 구멍
  B.box(r * 1.32, r * 0.1, r * 0.15, '#2a1a14', { rot, pos: at(2.13) });
  for (const s of [1, -1]) { V.set(s * r * 0.66, 0, 0).applyQuaternion(Q.setFromEuler(E.set(...rot))); const c = at(1.93); B.orb(r * 0.15, '#2a1a14', { pos: [c[0] + V.x, c[1] + V.y, c[2] + V.z] }, 6, 5); }
}
// 축 둘레에 n 개를 늘어뜨린 한 단: z 자리, R 퍼진 거리, t 앞으로 기운 몫
const ring = (n, z, R, a0 = 0, t = 0.25) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * PI * 2, c = Math.cos(a), s = Math.sin(a); return { a, c, s, p: [c * R, g + s * R, z], d: [c, s, t] }; });
const hang = (B, T, o, r, col = T.metal, stem = T.guard) => { B.tube([0, g, o.p[2] - 0.02], o.p, 0.006, 0.005, 6, stem); jing(B, o.p, o.d, r, col); };
function grip(B, T, z1 = 0.13, r = 0.0185) {
  hilt(B, T, -0.1, z1, r, 4);
  B.lathe([[0.012, 0], [0.026, 0.008], [0.03, 0.022], [0.018, 0.036]], 12, T.guard, { rot: [PI / 2, 0, 0], pos: [0, g, -0.134] });
  B.add(new THREE.TorusGeometry(0.014, 0.0045, 6, 14), T.guard, { rot: [0, PI / 2, 0], pos: [0, g, -0.146] });      // 끈을 매는 고리
}
const cuff = (B, T, z, r = 0.03) => B.lathe([[r * 0.7, 0], [r, 0.008], [r * 0.82, 0.02], [r * 1.05, 0.032], [r * 0.6, 0.044]], 14, T.guard, { rot: [PI / 2, 0, 0], pos: [0, g, z] });
// 구름머리: 양쪽으로 말린 장식
const scroll = (B, col, z, w, s = 1) => both((q) => B.sweep([[0.012, 0, 0.012], [0.05, 0.016, 0.013], [0.082, 0.05, 0.011], [0.07, 0.082, 0.009], [0.044, 0.072, 0.006], [0.046, 0.052, 0.003]].map(([y, dz, r]) => ({ p: [0, g + q * y * w, z + dz * w * s], r: r * w, col })), { seg: 7, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' }));

const BELL = {
  // 헌 방울: 휘어진 나뭇가지에 노끈으로 매단 방울 셋
  1(B, G, T, k) {
    B.sweep([[-0.13, 0, 0.014], [-0.02, 0.003, 0.017], [0.1, -0.004, 0.015], [0.2, 0.008, 0.013], [0.29, 0.034, 0.009]].map(([z, y, r]) => ({ p: [0, g + y, z * k], r, col: T.wood })), { seg: 8, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    B.tube([0, g, 0.16 * k], [0, g - 0.055, 0.235 * k], 0.01, 0.006, 6, T.wood);
    for (const z of [-0.06, -0.04, 0.05, 0.07]) B.rod(0.0195, 0.0195, z - 0.007, z + 0.007, 8, '#d9cdb4', { pos: [0, g, 0] });
    for (const [p, d, r] of [[[0, g + 0.034, 0.285 * k], [0.3, 0.5, 1], 0.034], [[0, g - 0.055, 0.232 * k], [-0.2, -1, 0.7], 0.031], [[0.006, g + 0.004, 0.2 * k], [1, 0.1, 0.5], 0.027]]) { B.tube(p, p.map((v, i) => v + d[i] * 0.022), 0.004, 0.004, 5, '#d9cdb4'); jing(B, p.map((v, i) => v + d[i] * 0.02), d, r, '#b98a4a'); }
    return 0.4 * k;
  },
  // 무쇠 방울: 가로대에 다섯을 나란히 달았다
  2(B, G, T, k) {
    grip(B, T); cuff(B, T, 0.12); B.rod(0.012, 0.011, 0.15, 0.3 * k, 9, T.metal, { pos: [0, g, 0] });
    B.capsule(0.0105, 0.22 * k, T.guard, { pos: [0, g, 0.25 * k] }, 9, 3);
    [-0.105, -0.052, 0.052, 0.105].forEach((y, i) => jing(B, [0, g + y * k, 0.26 * k], [i % 2 ? 0.5 : -0.5, y * 2.4, 1], 0.03 * k, T.metal));
    jing(B, [0, g, 0.3 * k], [0, 0, 1], 0.037 * k, T.metal2);
    return 0.4 * k;
  },
  // 놋쇠 칠성방울: 둥근 테에 일곱을 둘렀다
  3(B, G, T, k) {
    grip(B, T); cuff(B, T, 0.12); B.rod(0.012, 0.012, 0.15, 0.2 * k, 9, T.guard, { pos: [0, g, 0] });
    const cz = 0.27 * k, R = 0.062 * k;
    B.add(new THREE.TorusGeometry(R, 0.0085, 8, 26), T.guard, { rot: [0, PI / 2, 0], pos: [0, g, cz] });
    B.orb(0.02 * k, T.gem, { pos: [0, g, cz], scale: [0.8, 1, 1] }, 10, 8); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; B.tube([0, g + Math.sin(a) * 0.018 * k, cz + Math.cos(a) * 0.018 * k], [0, g + Math.sin(a) * R, cz + Math.cos(a) * R], 0.004, 0.004, 5, T.guard); }
    for (let i = 0; i < 7; i++) { const a = ((i - 3) / 7) * PI * 1.86, s = Math.sin(a), c = Math.cos(a); jing(B, [0, g + s * R, cz + c * R], [i % 2 ? 0.55 : -0.55, s, c], 0.026 * k, '#ecc35a'); }
    return 0.4 * k;
  },
  // 명장의 방울: 구름머리 위에 넷과 셋, 두 단으로 핀 금방울
  4(B, G, T, k) {
    grip(B, T); cuff(B, T, 0.12, 0.034); B.rod(0.013, 0.012, 0.15, 0.36 * k, 9, T.guard, { pos: [0, g, 0] }); scroll(B, T.accent, 0.15, 1.05 * k);
    for (const o of ring(4, 0.24 * k, 0.05 * k, PI / 4, 0.2)) hang(B, T, o, 0.031 * k, '#ffcf52');
    for (const o of ring(3, 0.33 * k, 0.032 * k, PI / 2, 0.75)) hang(B, T, o, 0.028 * k, '#ffcf52');
    both((s) => flower(B, [s * 0.012, g, 0.185 * k], 0.03 * k, '#fff0e0', 'x', s)); G.orb(0.017 * k, T.gem, { pos: [0, g, 0.385 * k] }, 9, 7);
    return 0.42 * k;
  },
  // 산군의 방울: 발톱 셋이 큰 방울을 움켜쥐고, 이빨 사이로 작은 방울이 운다
  5(B, G, T, k) {
    grip(B, T); for (const z of [-0.06, -0.015, 0.03, 0.075]) stripe(B, 0.021, z, 0, 0.008);
    B.orb(0.048 * k, '#e08a2a', { pos: [0, g, 0.165 * k], scale: [0.9, 1.05, 1.1] }, 13, 10); for (const z of [0.14, 0.165, 0.19]) stripe(B, 0.046 * k, z * k, 0, 0.007 * k);
    for (const o of ring(6, 0.185 * k, 0.045 * k, 0.3, 0.05)) hang(B, T, o, 0.024 * k, '#ffd05a');
    jing(B, [0, g, 0.215 * k], [0, 0, 1], 0.052 * k, '#ffb347');
    for (const o of ring(3, 0.19 * k, 0.034 * k, PI / 2)) horn(B, [[o.c * 0.03 * k, g + o.s * 0.03 * k, 0.19 * k], [o.c * 0.078 * k, g + o.s * 0.078 * k, 0.24 * k], [o.c * 0.076 * k, g + o.s * 0.076 * k, 0.31 * k], [o.c * 0.036 * k, g + o.s * 0.036 * k, 0.365 * k]], 0.018 * k, '#fff0d0', '#ffffff', { smooth: true });
    G.orb(0.016 * k, T.glow, { pos: [0, g, 0.345 * k] }, 9, 7);
    return 0.4 * k;
  },
  // 용왕의 방울: 붉은 산호 가지마다 진주 방울이 맺혔다
  6(B, G, T, k) {
    grip(B, T); cuff(B, T, 0.12, 0.034);
    const tips = [[[0, 0, 0.42], 0.034], [[0.0, 0.1, 0.35], 0.03], [[0, -0.1, 0.34], 0.03], [[0.075, 0.045, 0.32], 0.026], [[-0.075, -0.045, 0.31], 0.026], [[-0.07, 0.055, 0.27], 0.023], [[0.07, -0.055, 0.265], 0.023]];
    B.sweep([[0.15, 0.015], [0.24, 0.013], [0.33, 0.01], [0.4, 0.006]].map(([z, r], i) => ({ p: [i === 1 ? 0.006 : 0, g, z * k], r, col: mix(T.accent, '#ff9a8a', i / 3) })), { seg: 7, ref: [1, 0, 0], capEnd: 'round' });
    tips.forEach(([[x, y, z], r], i) => {
      if (i) B.sweep([[0, 0], [0.55, 0.35], [1, 1]].map(([u, v], j) => ({ p: [x * v * k, g + y * v * k, (z - 0.13 + u * 0.13) * k], r: [0.011, 0.008, 0.005][j], col: mix(T.accent, '#ffb0a0', j / 2) })), { seg: 6, ref: [1, 0, 0], capEnd: 'round' });
      jing(B, [x * k, g + y * k, z * k], [x * 6, y * 6, 1], r * k, '#dffaf4');
    });
    both((s) => B.sweep([[0.02, 0.0, 0.02], [0.07, 0.03, 0.024], [0.1, 0.075, 0.012], [0.115, 0.12, 0.002]].map(([y, dz, r]) => ({ p: [0, g + s * y * k, (0.15 + dz) * k], rx: r * 0.35, rz: r, col: mix('#1f8f96', '#8af0e2', y * 8) })), { seg: 7, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' }));
    G.orb(0.018 * k, T.gem, { pos: [0, g, 0.2 * k], scale: [1.5, 1, 1] }, 9, 7);
    return 0.5 * k;
  },
  // 흰뫼의 방울: 눈꽃의 여섯 가지 끝에 하나씩, 한가운데 얼음 방울
  7(B, G, T, k) {
    grip(B, T); cuff(B, T, 0.12, 0.034); const cz = 0.285 * k, R = 0.105 * k; B.rod(0.012, 0.008, 0.15, cz, 8, '#a8d4ff', { pos: [0, g, 0] });
    for (const [d, L] of [[[0, 1, 0.5], 0.1], [[0, -1, 0.5], 0.1], [[1, 0, 0.6], 0.07], [[-1, 0, 0.6], 0.07]]) shard(B, [0, g, 0.155], d, L * k, 0.016 * k, T.wood);
    snowStar(B, [0, g, cz], R, '#ffffff', 0.009 * k); snowStar(B, [0.006, g, cz], R * 0.6, '#9fd4ff', 0.006 * k);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + PI / 6, s = Math.sin(a), c = Math.cos(a); if (c < -0.8) continue; jing(B, [0, g + s * R, cz + c * R], [i % 2 ? 0.4 : -0.4, s, c + 0.3], 0.027 * k, '#cfe8ff'); }
    both((s) => jing(B, [s * 0.006, g, cz - 0.02 * k], [s, 0, 0.3], 0.03 * k, '#eaf6ff')); G.orb(0.02 * k, T.gem, { pos: [0, g, cz], scale: [2, 1, 1] }, 9, 7);
    return 0.45 * k;
  },
  // 봄맞이 방울: 은방울꽃 줄기에 조르르 달린 일곱 송이
  8(B, G, T, k) {
    grip(B, T); cuff(B, T, 0.12, 0.03);
    const P = (u, s) => [s * 0.012, g + s * (0.02 + Math.sin(u * 2.2) * 0.12) * k, (0.15 + u * 0.3 - u * u * 0.11) * k];
    for (const s of [1, -1]) B.sweep([0, 0.25, 0.5, 0.75, 1].map((u) => ({ p: P(u, s), r: 0.0095 - u * 0.005, col: mix('#4f9a46', '#8fd45a', u) })), { seg: 7, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    const bud = (p, d, r) => { const m = Math.hypot(...d), u = d.map((v) => v / m), rot = turn(u); B.tube(p, p.map((v, i) => v + u[i] * r * 0.8), 0.004, 0.003, 5, '#6fb052'); B.lathe([[r * 0.18, 0], [r * 0.72, r * 0.24], [r * 0.98, r * 0.9], [r * 0.86, r * 1.35], [r * 1.12, r * 1.75], [r * 1.02, r * 1.72], [r * 0.7, r * 1.2], [0, r * 1.05]], 12, '#ffffff', { rot, pos: p.map((v, i) => v + u[i] * r * 0.6), color2: '#ffe6ee' }); G.orb(r * 0.3, T.gem, { pos: p.map((v, i) => v + u[i] * r * 2.35) }, 7, 5); };
    [[0.42, 0.03], [0.68, 0.028], [0.96, 0.025]].forEach(([u, r], i) => both((s) => bud(P(u, s), [s * (i % 2 ? -0.7 : 0.7), s * 0.8, 0.9 - i * 0.1], r * k)));
    bud([0, g, 0.17 * k], [0, 0, 1], 0.036 * k); for (const s of [1, -1]) { sprig(B, [s * 0.012, g, 0.15], [s * 0.9, 0.3 * s, 0.9], 0.15 * k, 0.034 * k, '#6fbf4a', [0, s, 0]); flower(B, [s * 0.02, g, 0.155], 0.03 * k, T.accent, 'x', s); }
    return 0.44 * k;
  },
  // 꿈쇠 방울: 초승달에 조각보 빛깔의 방울이 조르르
  9(B, G, T, k) {
    grip(B, T); cuff(B, T, 0.12, 0.034); const cz = 0.29 * k, R = 0.115 * k; B.rod(0.013, 0.011, 0.15, cz - R * 0.8, 9, T.guard, { pos: [0, g, 0] });
    crescent(B, [0, g, cz], R, 0.05 * k, PI / 2 + 0.5, T.guard); star(G, [0, g + 0.035 * k, cz + 0.02 * k], 0.045 * k, T.gem);
    for (let i = 0; i < 7; i++) { const a = -2.62 + i * 0.52, s = Math.sin(a), c = Math.cos(a), q = 0.6 + (i % 2) * 0.55; const p0 = [0, g + s * R, cz + c * R], p1 = [0, g + s * (R + 0.026 * q * k), cz + c * (R + 0.026 * q * k)]; B.tube(p0, p1, 0.0035, 0.0035, 5, T.gem); jing(B, p1, [i % 2 ? 0.35 : -0.35, s, c], 0.026 * k, PATCH[i % PATCH.length]); }
    return 0.46 * k;
  },
  // 별빛 방울: 북두칠성의 자리마다 별 방울이 하나씩
  10(B, G, T, k) {
    grip(B, T); cuff(B, T, 0.12, 0.036); both((s) => star5(B, [s * 0.012, g, 0.15], 0.05, T.guard, 'x', 0));
    const at = DIPPER.map(([z, y]) => [0, g + (y * 0.2 - 0.02) * k, (0.2 + z * 0.27) * k]);
    B.sweep([[0.15, 0], [0.18, 0.06]].map(([z, y]) => ({ p: [0, g + y * k, z * k], r: 0.01, col: T.guard })).concat([{ p: at[0], r: 0.009, col: T.guard }]), { seg: 7, ref: [1, 0, 0], capStart: 'round' });
    for (let i = 0; i < 6; i++) G.tube(at[i], at[i + 1], 0.0048 * k, 0.0048 * k, 6, T.glow); G.tube(at[6], at[3], 0.0036 * k, 0.0036 * k, 6, T.glow);
    at.forEach((p, i) => { const s = i % 2 ? 1 : -1, r = (0.026 + (i === 3 ? 0.007 : 0)) * k; jing(B, p, [s, 0.15 * s, 0.35], r, PEARL[i % PEARL.length]); star(G, [p[0] - s * 0.012, p[1], p[2]], r * 1.35, T.gem); });
    return 0.5 * k;
  },
  // 연꽃 방울(꾸미기): 봉오리 안에서 방울이 운다
  lotus(B, G, T, k) {
    B.sweep([[-0.14, 0.012], [0, 0.0165], [0.16, 0.013]].map(([z, r]) => ({ p: [0, g, z], r, col: '#5aa85a' })), { seg: 9, ref: [1, 0, 0], capStart: 'round' }); for (const z of [-0.07, 0.07]) B.rod(0.022, 0.022, z - 0.006, z + 0.006, 10, '#ffd76a', { pos: [0, g, 0] });
    const leaf = (n, L, w, open, c0, c1, a0) => { for (const o of ring(n, 0, 1, a0)) B.sweep([[0, 0.02, 0.3], [0.3, open * 0.75, 0.9], [0.66, open, 1], [1, open * 0.72, 0.05]].map(([t, q, r]) => ({ p: [o.c * q * k, g + o.s * q * k, (0.165 + t * L) * k], rx: 0.005 * r * k + 0.001, rz: w * r * k, col: mix(c0, c1, t) })), { seg: 7, ref: [o.c, o.s, 0], capEnd: 'round' }); };
    leaf(8, 0.13, 0.034, 0.105, '#fff0f4', '#ff8ab4', 0.2); leaf(6, 0.17, 0.034, 0.066, '#ffffff', '#ff9cc0', 0.55); leaf(5, 0.06, 0.03, 0.075, '#7cc850', '#4f9a46', 0);
    for (const o of ring(6, 0.2 * k, 0.03 * k, 0, 0.9)) jing(B, o.p, o.d, 0.021 * k, '#ffd05a'); jing(B, [0, g, 0.235 * k], [0, 0, 1], 0.028 * k, '#ffd05a'); G.orb(0.013 * k, '#fff0a0', { pos: [0, g, 0.31 * k] }, 8, 6);
    return 0.4 * k;
  },
  // 도깨비불 방울: 두 뿔 사이에서 푸른 불이 타고, 금못 박은 방울이 여섯
  dok(B, G, T, k) {
    grip(B, T); cuff(B, T, 0.12, 0.034); imp(B, G, T, 0, 0.175 * k, 0.95 * k);
    both((s) => horn(B, [[0, g + s * 0.035 * k, 0.18 * k], [0, g + s * 0.1 * k, 0.21 * k], [0, g + s * 0.135 * k, 0.29 * k], [0, g + s * 0.105 * k, 0.4 * k]], 0.026 * k, '#7a5a3a', '#fff2c8'));
    for (const o of ring(6, 0.205 * k, 0.05 * k, 0.5, 0.2)) hang(B, T, o, 0.027 * k, '#f2b93c');
    G.sweep([[0.22, 0.014], [0.26, 0.036], [0.31, 0.036], [0.37, 0.02], [0.45, 0.002]].map(([z, r]) => ({ p: [Math.sin(z * 40) * 0.006, g, z * k], r: r * k, col: T.glow })), { seg: 9, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    return 0.46 * k;
  },
  // 불비늘 방울: 용이 문 불방울, 비늘마다 작은 방울
  gang(B, G, T, k) {
    grip(B, T); cuff(B, T, 0.12, 0.036);
    for (let j = 0; j < 3; j++) for (const o of ring(7, (0.17 + j * 0.035) * k, (0.036 + j * 0.012) * k, j * 0.45)) B.orb(0.024 * k, (j + o.a) % 2 < 1 ? '#c8301c' : '#e8501e', { pos: o.p, scale: [0.8, 0.8, 1.3] }, 8, 6);
    for (const o of ring(6, 0.235 * k, 0.06 * k, 0.4, 0.3)) hang(B, T, o, 0.026 * k, '#ffb02a');
    jing(B, [0, g, 0.23 * k], [0, 0, 1], 0.054 * k, '#ff8a2a'); for (const o of ring(3, 0.22 * k, 0.034 * k, PI / 2)) flame(B, (o.s * 0.05) * k, 0.36 * k, 0.16 * k, 0.09 * k, o.s || 1, '#ffe07a', '#ff3a12', o.c * 0.05 * k);
    both((s) => horn(B, [[0, g + s * 0.04 * k, 0.2 * k], [0, g + s * 0.1 * k, 0.17 * k], [0, g + s * 0.14 * k, 0.12 * k], [0, g + s * 0.14 * k, 0.06 * k]], 0.018 * k, '#ffb02a', '#fff2c0')); G.orb(0.02 * k, T.glow, { pos: [0, g, 0.36 * k] }, 9, 7);
    return 0.44 * k;
  },
  // 첫 범의 목방울: 주먹보다 큰 금방울 하나. 목줄과 이빨이 그대로 남아 있다
  tig(B, G, T, k) {
    grip(B, T); for (const z of [-0.06, -0.015, 0.03, 0.075]) stripe(B, 0.0205, z, 0, 0.008);
    B.rod(0.024, 0.026, 0.11, 0.2 * k, 10, T.guard, { pos: [0, g, 0] });
    B.lathe([[0.03, 0], [0.062, 0.012], [0.068, 0.03], [0.058, 0.05], [0.03, 0.058]], 16, '#c8302a', { rot: [PI / 2, 0, 0], pos: [0, g, 0.13 * k], scale: [k, k, 1] });
    for (const o of ring(8, 0.16 * k, 0.066 * k)) { B.orb(0.0085 * k, T.guard, { pos: o.p }, 7, 5); if (o.c > -0.99) horn(B, [[o.c * 0.06 * k, g + o.s * 0.06 * k, 0.175 * k], [o.c * 0.092 * k, g + o.s * 0.092 * k, 0.19 * k], [o.c * 0.1 * k, g + o.s * 0.1 * k, 0.225 * k]], 0.0125 * k, '#fff3d0', '#ffffff', { smooth: true, seg: 6 }); }
    jing(B, [0, g, 0.18 * k], [0, 0, 1], 0.085 * k, '#ffc83a'); for (const [z, w] of [[0.255, 0.08], [0.29, 0.085], [0.325, 0.074]]) stripe(B, w * 1.03 * k, z * k, 0, 0.0095 * k, 1), stripe(B, w * 1.03 * k, z * k, 0, 0.0095 * k, -1);
    G.orb(0.026 * k, T.glow, { pos: [0, g, 0.365 * k], scale: [1.4, 0.7, 1] }, 9, 7);
    return 0.46 * k;
  },
  // 밤 방울: 눈을 뜬 어둠에 매달린 별 방울 여덟
  eod(B, G, T, k) {
    grip(B, T); cuff(B, T, 0.12, 0.035);
    B.orb(0.07 * k, T.wood, { pos: [0, g, 0.24 * k], scale: [0.85, 1.05, 1.1] }, 16, 12); glare(B, G, 0.004 * k, 0.245 * k, 0.034 * k, 0.046 * k);
    for (const o of ring(6, 0.27 * k, 0.05 * k, 0.5)) gloom(B, o.p, [o.c * 0.8, o.s * 0.8, 1], 0.17 * k, 0.03 * k, 0.24, [o.c, o.s, 0]);
    for (const o of ring(8, 0.205 * k, 0.055 * k, 0.2, 0.1)) hang(B, T, o, 0.025 * k, '#c3ccf4');
    both((s) => star(G, [s * 0.02 * k, g, 0.44 * k], 0.045 * k, T.gem));
    return 0.46 * k;
  },
};

// ------------------------------------------------------------------ 무당부채: 도사의 쌍부채보다 넓게 펴고 큰 꽃을 그렸다
const PEONY = (c, c2 = '#ffd84a') => [[-0.98, 0.3, 0.02, c2], [-0.56, 0.29, 0.034, c], [0, 0.32, 0.042, c], [0.56, 0.29, 0.034, c], [0.98, 0.3, 0.02, c2], [-0.28, 0.2, 0.017, '#7cc06a'], [0.28, 0.2, 0.017, '#7cc06a']];
const wide = (o) => fan({ airy: true, N: 13, r1: 0.42, span: 2.75, ...o });
const BELLFAN = {
  1: wide({ N: 9, r1: 0.34, span: 2.3, inner: '#e6d9ba', outer: '#d8c69c', rim: '#a08254', rib: '#6a4a2c', spots: [[0, 0.24, 0.03, '#c8705a']] }),
  2: wide({ N: 10, r1: 0.37, span: 2.5, inner: '#8a97a8', outer: '#e4eaf0', rim: '#c8443a', rib: '#2c2c38', spots: [[-0.5, 0.26, 0.026, '#d8584a'], [0.5, 0.26, 0.026, '#d8584a']] }),
  3: wide({ r1: 0.4, span: 2.6, inner: ['#e8463c', '#3a78e0', '#ffcf4a'], outer: '#fffaf0', rim: '#e23a34', rib: '#22304f', spots: [[-0.7, 0.33, 0.022, '#f07a9a'], [0, 0.34, 0.026, '#f07a9a'], [0.7, 0.33, 0.022, '#f07a9a']] }),
  4: wide({ inner: '#fff6ea', outer: '#ffe2e2', rim: '#e8c35a', rib: '#7a1f24', spots: PEONY('#e84a6a') }),
  5: wide({ inner: ['#f0962e', '#2a1810', '#f7b04a'], outer: '#fff0d4', rim: '#ffcf5a', rib: '#3a1a10', wavy: 0.05, spots: [[0, 0.33, 0.034, '#e8502a'], [-0.7, 0.33, 0.024, '#e8502a'], [0.7, 0.33, 0.024, '#e8502a']] }),
  6: wide({ r1: 0.43, inner: '#1f7a84', outer: '#d8fbf4', rim: '#4affe0', rib: '#2a1050', glowRim: true, wavy: 0.08, spots: [[-0.8, 0.31, 0.024, '#ff7a6a'], [-0.25, 0.34, 0.03, '#ff7a6a'], [0.3, 0.31, 0.024, '#ffb0a0'], [0.85, 0.34, 0.03, '#ff7a6a']] }),
  7: wide({ r1: 0.44, inner: '#7ab4ee', outer: '#f6fbff', rim: '#8fd4ff', rib: '#1f3a68', blade: 0.05, glowRim: true, stars: [[-0.9, 0.31, 0.04], [-0.3, 0.33, 0.05], [0.3, 0.33, 0.05], [0.9, 0.31, 0.04]] }),
  8: wide({ N: 15, r1: 0.45, inner: '#bfe88a', outer: '#fffbe6', rim: '#ff9ab8', rib: '#2c6a40', wavy: 0.07, spots: PEONY('#ff7fa8', '#ffd84a') }),
  9: wide({ N: 14, r1: 0.45, inner: [...PATCH], outer: '#3a4080', rim: '#c0a8ff', rib: '#f3cf6a', glowRim: true, lights: [[-1.1, 0.37, 0.028], [-0.7, 0.38, 0.034], [-0.25, 0.37, 0.024], [0.2, 0.385, 0.036], [0.65, 0.37, 0.024], [1.05, 0.38, 0.03]] }),
  10: wide({ N: 15, r1: 0.47, span: 2.85, inner: ['#26347a', '#e9e4ff', '#31449a', '#dfe9ff'], outer: '#fbfcff', rim: '#8fd8ff', rib: '#ffe08c', blade: 0.05, glowRim: true, lights: [[-1.15, 0.33, 0.028], [-0.75, 0.36, 0.036], [-0.3, 0.33, 0.026], [0.1, 0.37, 0.04], [0.55, 0.34, 0.026], [1.0, 0.36, 0.034]] }),
  lotus: wide({ N: 15, r1: 0.43, inner: '#7ccf8a', outer: '#c4f0b8', rim: '#ff8ab4', rib: '#3f8a4a', wavy: 0.08, spots: [[0, 0.3, 0.05, '#ff9cc0'], [-0.75, 0.3, 0.03, '#ffffff'], [0.75, 0.3, 0.03, '#ffffff']] }),
  dok: wide({ inner: '#4c3a7c', outer: '#2f6ad0', rim: '#58ccff', rib: '#f2b93c', glowRim: true, wavy: 0.06, spots: PEONY('#a8ecff', '#f2b93c') }),
  gang: wide({ r1: 0.45, inner: '#8a1f16', outer: '#ff8a2a', rim: '#ffd86a', rib: '#ffb02a', blade: 0.05, glowRim: true, wavy: 0.12 }),
  tig: wide({ r1: 0.46, inner: ['#f0962e', '#241812', '#fff6e4'], outer: '#fff6e4', rim: '#ffd65a', rib: '#ffc23a', blade: 0.05, glowRim: true, spots: [[0, 0.37, 0.034, '#e8502a']] }),
  eod: wide({ N: 15, r1: 0.47, span: 2.85, inner: ['#14102c', '#2a2562', '#1c1844'], outer: '#4450c4', rim: '#93a4ff', rib: '#c3ccf4', glowRim: true, wavy: 0.09, lights: [[-0.42, 0.3, 0.05], [0.42, 0.3, 0.05], [-1.1, 0.36, 0.024], [1.1, 0.36, 0.024], [0, 0.4, 0.022]] }),
};

// ------------------------------------------------------------------ 오방기의 깃대. 비단은 silk.js 가 SILK_Z 사이에 다섯 폭을 단다
export const SILK_Z = [0.36, 1.2];       // 비단이 붙는 자리(손잡이에서 앞으로)
const TOP = 1.3;
const pole = (more, o) => (B, G, T, k) => { poleShaft(B, T, -0.78, TOP, { rings: 0, wrap: [[-0.12, 0.12]], ...o }); for (const z of [SILK_Z[0] - 0.02, SILK_Z[1] + 0.03]) B.rod(0.024, 0.024, z - 0.012, z + 0.012, 10, T.guard, { pos: [0, g, 0] }); collar(B, T, TOP, 1.3); return TOP + more(B, G, T, k) * k; };
const spear = (B, T, z, L, w) => B.sweep([[0, 0.5], [0.24, 1], [0.6, 0.62], [1, 0.04]].map(([t, q]) => ({ p: [0, g, z + t * L], rx: w * 0.32 * q + 0.001, rz: w * q, col: mix(T.metal, T.metal2, t) })), { seg: 6, ref: [1, 0, 0], capStart: 'round' });
const FLAG = {
  1: pole((B, G, T) => { B.orb(0.034, T.wood, { pos: [0, g, TOP + 0.05] }, 10, 8); return 0.09; }, { wob: 0.005 }),
  2: pole((B, G, T, k) => { spear(B, T, TOP + 0.02, 0.16 * k, 0.03 * k); return 0.18; }),
  3: pole((B, G, T, k) => { B.orb(0.03 * k, T.guard, { pos: [0, g, TOP + 0.05] }, 12, 9); spear(B, T, TOP + 0.07, 0.17 * k, 0.034 * k); both((s) => jing(B, [0, g + s * 0.02, TOP], [0, s, 0], 0.022, '#ecc35a')); return 0.24; }, { rings: 2 }),
  4: pole((B, G, T, k) => { scroll(B, T.guard, TOP, 1.1 * k); both((s) => flower(B, [s * 0.014, g, TOP + 0.05], 0.042 * k, '#ff7a90', 'x', s)); spear(B, T, TOP + 0.08, 0.18 * k, 0.034 * k); G.orb(0.014, T.gem, { pos: [0, g, TOP + 0.06], scale: [2, 1, 1] }, 8, 6); return 0.27; }, { rings: 2 }),
  5: pole((B, G, T, k) => { B.orb(0.05 * k, '#e08a2a', { pos: [0, g, TOP + 0.05], scale: [0.85, 1, 1.05] }, 12, 9); for (const z of [0.03, 0.052, 0.074]) stripe(B, 0.047 * k, TOP + z, 0, 0.007); both((s) => horn(B, [[0, g + s * 0.03 * k, TOP + 0.06], [0, g + s * 0.085 * k, TOP + 0.1 * k], [0, g + s * 0.08 * k, TOP + 0.18 * k], [0, g + s * 0.035 * k, TOP + 0.26 * k]], 0.02 * k, '#fff0d0', '#ffffff', { smooth: true })); G.orb(0.022 * k, T.gem, { pos: [0, g, TOP + 0.15 * k] }, 10, 8); return 0.27; }, { rings: 2 }),
  6: pole((B, G, T, k) => { both((s) => B.sweep([[0.02, 0, 0.016], [0.1, 0.03, 0.02], [0.13, 0.12, 0.013], [0.08, 0.22, 0.003]].map(([y, z, r]) => ({ p: [0, g + s * y * k, TOP + z * k], rx: r * 0.5, rz: r, col: mix(T.accent, '#ffb0a0', z * 4) })), { seg: 7, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' })); G.orb(0.04 * k, T.gem, { pos: [0, g, TOP + 0.1 * k] }, 13, 10); spear(B, T, TOP + 0.13 * k, 0.16 * k, 0.026 * k); return 0.3; }, { rings: 2 }),
  7: pole((B, G, T, k) => { snowStar(B, [0, g, TOP + 0.1 * k], 0.11 * k, '#ffffff', 0.008); shard(B, [0, g, TOP + 0.02], [0, 0, 1], 0.28 * k, 0.03 * k, T.wood); both((s) => shard(B, [0, g, TOP + 0.02], [0, s, 0.7], 0.13 * k, 0.02 * k, T.wood)); G.orb(0.02, T.gem, { pos: [0, g, TOP + 0.1 * k], scale: [2, 1, 1] }, 9, 7); return 0.3; }, { rings: 2 }),
  8: pole((B, G, T, k) => { both((s) => { sprig(B, [0, g, TOP], [0, s, 0.9], 0.16 * k, 0.034 * k, '#7cc850'); sprig(B, [0, g, TOP - 0.02], [s, 0.2, 0.8], 0.12 * k, 0.028 * k, '#a6e070', [0, 1, 0]); flower(B, [s * 0.016, g, TOP + 0.09 * k], 0.06 * k, T.accent, 'x', s); }); spear(B, T, TOP + 0.13 * k, 0.15 * k, 0.026 * k); G.orb(0.016, T.gem, { pos: [0, g, TOP + 0.09 * k], scale: [2, 1, 1] }, 8, 6); return 0.28; }),
  9: pole((B, G, T, k) => { crescent(B, [0, g, TOP + 0.12 * k], 0.1 * k, 0.045 * k, 0, T.guard); star(G, [0, g, TOP + 0.15 * k], 0.06 * k, T.gem); both((s) => jing(B, [0, g + s * 0.1 * k, TOP + 0.12 * k], [0, s, -0.4], 0.024 * k, PATCH[s > 0 ? 0 : 2])); return 0.24; }, { rings: 2 }),
  10: pole((B, G, T, k) => { both((s) => star5(B, [s * 0.008, g, TOP + 0.12 * k], 0.11 * k, T.guard, 'x', 0)); G.orb(0.03 * k, T.gem, { pos: [0, g, TOP + 0.12 * k], scale: [1.2, 1, 1] }, 10, 8); spear(B, T, TOP + 0.2 * k, 0.16 * k, 0.026 * k); both((s) => star(G, [0, g + s * 0.13 * k, TOP + 0.06 * k], 0.034 * k, T.gem)); return 0.36; }, { rings: 2 }),
  fine: pole((B, G, T, k) => { const c = TOP + 0.05; for (const o of ring(7, 0, 1)) B.sweep([[0, 0.02, 0.3], [0.4, 0.06, 1], [0.75, 0.056, 0.8], [1, 0.03, 0.05]].map(([t, q, r]) => ({ p: [o.c * q * k, g + o.s * q * k, c + t * 0.15 * k], rx: 0.004 * r + 0.001, rz: 0.03 * r * k, col: mix('#fff0f4', '#ff8ab4', t) })), { seg: 7, ref: [o.c, o.s, 0], capEnd: 'round' }); G.orb(0.02, '#fff0a0', { pos: [0, g, c + 0.07 * k] }, 8, 6); return 0.2; }, { rings: 2 }),
  dok: pole((B, G, T, k) => { imp(B, G, T, 0, TOP + 0.03, 1.1 * k); both((s) => horn(B, [[0, g + s * 0.03, TOP + 0.04], [0, g + s * 0.1 * k, TOP + 0.08 * k], [0, g + s * 0.12 * k, TOP + 0.17 * k], [0, g + s * 0.08 * k, TOP + 0.27 * k]], 0.026 * k, '#7a5a3a', '#fff2c8')); G.sweep([[0.08, 0.012], [0.12, 0.032], [0.18, 0.028], [0.29, 0.002]].map(([z, r]) => ({ p: [0, g, TOP + z * k], r: r * k, col: T.glow })), { seg: 9, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' }); return 0.3; }, { rings: 2 }),
  gang: pole((B, G, T, k) => { both((s) => { flame(B, s * 0.02, TOP + 0.18 * k, 0.2 * k, 0.12 * k, s, '#ffe07a', '#ff3a12'); flame(B, s * 0.015, TOP + 0.27 * k, 0.2 * k, 0.08 * k, s, '#ffd060', '#ff5a1a'); }); G.orb(0.032 * k, T.gem, { pos: [0, g, TOP + 0.08 * k] }, 12, 9); spear(B, T, TOP + 0.11 * k, 0.24 * k, 0.034 * k); return 0.36; }, { rings: 2 }),
  tig: pole((B, G, T, k) => { jing(B, [0, g, TOP], [0, 0, 1], 0.055 * k, '#ffc83a'); for (const o of ring(6, 0, 1, 0.3)) horn(B, [[o.c * 0.03 * k, g + o.s * 0.03 * k, TOP], [o.c * 0.075 * k, g + o.s * 0.075 * k, TOP + 0.03 * k], [o.c * 0.09 * k, g + o.s * 0.09 * k, TOP + 0.1 * k]], 0.016 * k, '#fff3d0', '#ffffff', { smooth: true }); horn(B, [[0, g, TOP + 0.12 * k], [0, g - 0.01, TOP + 0.22 * k], [0, g + 0.02, TOP + 0.34 * k]], 0.03 * k, '#f8ecc8', '#ffffff', { smooth: true, seg: 9 }); return 0.35; }, { rings: 2 }),
  eod: pole((B, G, T, k) => { B.orb(0.055 * k, T.wood, { pos: [0, g, TOP + 0.05], scale: [0.8, 1.05, 1] }, 13, 10); glare(B, G, 0, TOP + 0.052, 0.028 * k, 0.034 * k); both((s) => { gloom(B, [0, g + s * 0.03 * k, TOP + 0.04], [0, s, 0.5], 0.17 * k, 0.03 * k, 0.6, [0, 0, 1]); gloom(B, [0, g + s * 0.02 * k, TOP + 0.09 * k], [0, s * 0.35, 1], 0.22 * k, 0.026 * k, 0.1, [0, s, 0]); star(G, [s * 0.01, g, TOP + 0.3 * k], 0.05 * k, T.gem); }); return 0.36; }, { rings: 2 }),
};
const big = (set, q) => Object.fromEntries(Object.entries(set).map(([id, fn]) => [id, (B, G, T, k) => fn(B, G, T, k * q)]));      // 손안의 작은 방울이 멀리서도 읽히게 조금 키운다
export const MUDANG_ARMS = { bell: big(BELL, 1.16), bellfan: BELLFAN, flag: FLAG };
TIER.lotus = { size: 1.12, metal: '#ffe9f0', metal2: '#ffffff', guard: '#ffd76a', wrap: '#4f9a46', wood: '#5aa85a', accent: '#ff8ab4', gem: '#fff0a0', glow: '#ffb8d4' };
