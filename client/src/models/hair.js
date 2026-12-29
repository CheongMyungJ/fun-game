// 머리카락과 핏줄의 겉모습(귀·뿔·꼬리). 가닥마다 두상을 따라 흐르는 다발을 겹쳐 머리 모양을 만든다.
import * as THREE from 'three';
import { mix, shade, HAIR_V } from './util.js';
import { hairUV } from './face.js';
import { underHat, headRing, bandAt } from './hats.js';
import { shapeAt, weldNormals, D2R } from './skull.js';
import { fitHair } from './toonhair.js';
import { CUTS } from './haircut.js';

const PI = Math.PI, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, _h = [0, 0, 0];

// ------------------------------------------------------------------ 머리카락
const cr = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
const through = (pts, t) => { const f = clamp(t, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)]; return [0, 1, 2].map((q) => cr(a[q], b[q], c[q], d[q], u)); };
// 가닥의 너비: 뿌리에서 금세 넓어졌다가 끝에서 붓끝처럼 모인다
const leaf = (t) => (t < 0.24 ? lerp(0.45, 1, smooth(t / 0.24)) : Math.pow(1 - Math.pow((t - 0.24) / 0.76, 1.5), 1.12) * 0.99 + 0.01);
// 세 가닥 땋기: at(t) → { p 가운데, x 옆, z 뒤(단위 벡터), w 무게 }. 가닥은 옆으로 한 번 흔들리는 동안 앞뒤로 두 번 오간다
function plait(B, at, turns, r0, r1, o = {}) {
  const N = Math.round(turns * (o.fine ? 14 : 8)) + 1, sp = o.spread ?? 1;
  for (let k = 0; k < 3; k++) B.sweep(Array.from({ length: N }, (_, i) => {
    const t = i / (N - 1), a = (t * turns + k / 3) * PI * 2, r = lerp(r0, r1, t) * (t > 0.94 ? 1 - (t - 0.94) * 5 : 1), q = at(t), x = Math.sin(a) * r * 0.92 * sp, z = Math.sin(a * 2) * r * 0.42 * sp;
    return { p: [0, 1, 2].map((m) => q.p[m] + q.x[m] * x + q.z[m] * z), rx: r * 0.72, rz: r * 0.6, col: '#ffffff', w: q.w };
  }), { seg: o.fine ? 11 : 7, bone: o.bone, ref: o.ref || [0, 0, 1], capStart: 'round', capEnd: 'round', uv: (u, v) => hairUV(0.1 + k * 0.3 + u * 0.12, o.tip ? lerp(0.12, 0.88, v) : 0.1 + 0.45 * ((v * turns * 2) % 1 > 0.5 ? 1 - ((v * turns * 2) % 1) : (v * turns * 2) % 1) * 2) });
}
const lens = (a) => (Math.sin(a) < -0.1 ? 0.45 : 1);

// s.hairdo: { back 뒷모양, bang 앞머리, lock 옆머리 길이(R, 0 이면 귀 위), vol 부풀기, wave 굽이, tip·streak 물들인 색, knot 반묶음, line 이마선 }
//   back: 'short' | 'spiky' | 'wolf' | 'bob' | 'twin' | 'pony' | 'long' | 'braid' | 'bun' | 'topknot'
//         'buns' 양쪽 말아 올린 머리 | 'mop' 더벅머리 | 'crown' 땋아 두른 머리.  low 낮게 묶기, aside 옆으로 묶어 앞으로 늘어뜨리기, plait 양 갈래를 땋기
//   bang: 'down' | 'see' | 'curtain' | 'up' | 'comma' | 'blunt' | 'veil' | 'crop' | 'trio' | 'slick' | 'none'
//   손으로 빚은 값(-1.25 ~ 1.25): hrL 뒷머리·hrS 옆머리·hrB 앞머리 길이, hrV 숱, hrW 굽이, hrH 이마선
const LOCK = { short: 0.9, spiky: 0.95, wolf: 1.1, bob: 0.95, twin: 0.9, braid: 1.15, bun: 1.05, topknot: 0, buns: 0.95, mop: 0, crown: 0.95 };
// 뒷머리 길이 막대가 늘어진 머리의 마디 길이에 곱하는 값(body.js 의 사슬)
export const tailLen = (h) => (h.tl || 1) * (1 + (h.hrL || 0) * (h.hrL < 0 ? 0.5 : 0.62));
export function addHair(B, s, d, hc, ctx, k) {
  const R = d.headR, h = s.hairdo, fem = s.build === 'f', C = (k.map && CUTS[h.cut]) || null, kind = h.back || (fem ? 'long' : 'short'), c = [ctx.headW[0] + hc[0], ctx.headW[1] + hc[1], ctx.headW[2] + hc[2]], W = '#ffffff';
  // 모자를 쓰면 챙보다 위의 머리는 눌려 두상에 붙는다(lid: 눌리기 시작하는 높이, 도)
  const Lv = h.hrL || 0, Sv = h.hrS || 0, Bv = h.hrB || 0, Vv = h.hrV || 0, Wv = h.hrW || 0, curl = Math.max(0, Wv) * 0.1, fine = !!s.fine;
  const helm = s.cover === 'helm' || s.hat === 'helmet', cap = !!s.cover || underHat(s), lid = helm ? 5 : s.cover ? 20 : s.hat === 'gat' ? 34 : s.hat === 'paeraengi' ? 18 : s.hat === 'gokkal' ? 16 : s.hat === 'kerchief' ? 14 : 28;
  const pt = (az, el, q0) => { const q = k.map ? 1 + (q0 - 1) * 0.62 + 0.012 : q0, e = el * D2R, a = az * D2R, ce = Math.cos(e); shapeAt(k, Math.sin(a) * ce, Math.sin(e), Math.cos(a) * ce, _h); return [_h[0] * R * q, _h[1] * R * q, _h[2] * R * q]; };
  // 모자가 누르거나 머리띠가 조이는 곳에서는 두상 쪽으로 당긴다(띠는 앞이 낮고 뒤가 높다)
  // 망건: 상투를 틀고 이마를 드러낸 머리에만 두른다
  const net = kind === 'topknot' && !cap && s.hat !== 'headband' && (h.bang === 'none' || h.bang === 'up' || h.bang === 'slick');
  const band = s.hat === 'headband' || net, tight = helm || s.hat === 'paeraengi' ? 0.95 : 0.84;
  const [be, bd] = bandAt(k), press = (p) => {
    const xz = Math.hypot(p[0], p[2]), l = Math.hypot(xz, p[1]), e0 = Math.atan2(p[1], xz) / D2R, el = e0;
    if (el < -8 || l < 1e-6) return p;
    if (k.map && xz > 1e-6) shapeAt(k, (p[0] / xz) * Math.cos(el * D2R), Math.sin(el * D2R), (p[2] / xz) * Math.cos(el * D2R), _h); else shapeAt(k, p[0] / l, p[1] / l, p[2] / l, _h);
    const q0 = l / R / Math.hypot(_h[0], _h[1], _h[2]); let q = q0;
    if (cap && q > 1) q = 1 + (q - 1) * (1 - tight * smooth((el - lid + 12) / 12));
    if (band) q = Math.min(q, (k.map ? 1.05 : 1.085) + (k.map ? 0.2 : 0.16) * smooth((Math.abs(el - be + bd * p[2] / (xz || 1)) - (k.map ? 7 : 4)) / 15));
    return q === q0 ? p : p.map((v) => (v * q) / q0);
  };
  let no = 0;
  const held = h.tip && /pony|braid|bun|topknot|crown|twin/.test(kind) ? 0.4 : 1;          // 끝만 물들인 머리를 묶으면 당겨 묶은 자리는 아직 뿌리 쪽 색이다
  // 한 다발: path = [[방위각, 고도, 머리 표면에서의 배율]…]
  const T = (path, w, o = {}) => {
    if (o.streak && h.streak) o = { ...o, col: h.streak, col2: mix(h.streak, '#ffffff', 0.12) };
    const pts = path.map((q) => (q.p ? q.p.map((v, i) => v * R * (k.map && i !== 1 ? (i ? 0.95 : 0.86) : 1)) : pt(...q))), N0 = Math.max(7, Math.round((o.n ?? 10) * 0.82)), N = fine ? N0 * 2 : curl ? Math.max(N0, 13) : N0, ph = no * 2.4, wv = curl * (o.wave ?? 1), off = ((no++ * 0.377) % 1) * 0.84, prof = o.prof || leaf, th = o.th ?? 0.085;
    // 굽이: 가닥이 흐르는 쪽과 두상에 직각인 방향으로 물결친다
    const bend = (p, t) => { const a = through(pts, t - 0.04), b = through(pts, t + 0.04), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], s1 = [p[1] * d[2] - p[2] * d[1], p[2] * d[0] - p[0] * d[2], p[0] * d[1] - p[1] * d[0]], l = Math.hypot(...s1) || 1, k1 = (wv * R * Math.sin(t * PI * 3.4 + ph) * smooth(t * 1.7 - 0.12)) / l, k2 = 1 + wv * 0.32 * Math.cos(t * PI * 3.4 + ph) * smooth(t * 1.7 - 0.12); return p.map((v, i) => v * k2 + s1[i] * k1); };
    B.sweep(Array.from({ length: N }, (_, i) => { const t = i / (N - 1), p0 = through(pts, t), p1 = wv ? bend(p0, t) : p0, p = cap || band ? press(p1) : p1, q = prof(t); return { p: [hc[0] + p[0], hc[1] + p[1], hc[2] + p[2]], rx: w * R * q, rz: th * R * (0.1 + 0.9 * q), col: o.col ? mix(o.col, o.col2 || o.col, t) : W }; }),
      { seg: (o.seg ?? 6) + (fine ? 4 : 0), phase: 0.5, bone: 'head', ref: pts[0], capEnd: 'flat', capStart: o.cap ? 'round' : null, shape: lens, uv: o.col ? null : (u, v) => hairUV(off + u * 0.15, lerp(o.v0 ?? 0.06, o.v1 ?? 1, v)), soft: { c, k: o.soft ?? 0.62, under: k.map } });
  };
  // 옆머리 길이(R). 말끔히 넘기거나 옆머리를 바싹 자르면 귀가 드러난다(ears)
  const len0 = h.lock ?? (fem ? LOCK[kind] ?? 1.55 : kind === 'long' ? 1.3 : 0), len1 = len0 ? len0 * (1 + Sv * (Sv < 0 ? 0.45 : 0.75)) : Sv > 0.12 ? 0.7 + Sv * 1.1 : 0, ears = !!C?.ears || kind !== 'mop' && kind !== 'bob' && (Sv < -0.9 || ((h.bang === 'slick' || h.bang === 'wisp') && len1 < 0.62)), len = ears || len1 < 0.62 ? 0 : len1;
  // 바탕 껍질
  const swept = C?.own ? !!C.swept : h.bang === 'up' || h.bang === 'slick' || h.bang === 'wisp', open = h.bang === 'curtain' || h.bang === 'comma' || swept || h.bang === 'none', part = k.map && ['curtain', 'trio', 'side', 'ripple', 'lift'].includes(h.bang), front = (h.line ?? (part ? 0.5 : open ? (k.map ? 0.43 : 0.55) : 0.6)) + 0.12 * (h.hrH || 0), sideY = k.map ? -0.2 : ears ? 0.17 : -0.1, back = -0.6;
  const brow = (a) => net ? (k.map ? 26 - 30 * smooth((a - 44) / 32) : 23 - 20 * smooth((a - 44) / 32)) : (k.map ? (s.hat === 'headband' ? 28 : 31) : 41) + 8 * (h.hrH || 0) + 4 * smooth(a / 24) - 42 * smooth((a - 34) / 40);          // 넘긴 머리의 이마선(고도): 가운데가 조금 내려오고 관자놀이로 휘어 내린다
  // 만화풍 옆머리선: 관자놀이에서 비스듬히 내려와 귀 앞에서 짧은 살쩍으로 뾰족해졌다가 귀 위로 돌아간다
  const burn = (a) => (a < 1.36 ? lerp(0.12, -0.44, Math.pow(clamp((a - 0.78) / 0.58, 0, 1), 1.25)) : lerp(-0.44, sideY, smooth((a - 1.36) / 0.16)));
  const cut = (az) => { const a = Math.abs(az); if (k.map && !swept && a < 1.5) return open || part ? Math.min(lerp(front, sideY, Math.pow(clamp(a / 1.02, 0, 1), part ? 1.15 : 2.6)), a > 1.02 ? burn(a) : 1) : lerp(front, burn(a), smooth((a - 0.42) / 0.38)); if (k.map && swept && a < 1.5) { const y = Math.sin((brow(a / D2R) + (net ? 1.5 : -2.6)) * D2R); return net && a >= 1.38 ? sideY : net ? y : Math.min(y, burn(a) + 0.34 * (1 - smooth((a - 0.88) / 0.36))); } return a < 1.5 ? lerp(front, sideY, open || part ? Math.pow(clamp(a / (swept ? 1.24 : 1.02), 0, 1), swept ? 1.9 : part ? 1.15 : 2.6) : smooth((a - 0.5) / 0.46)) : lerp(sideY, back, smooth((a - (k.map ? 1.86 : ears ? 1.8 : 1.5)) / (k.map ? 0.3 : ears ? 0.95 : 0.7))); };
  // 바탕 껍질 하나: 아래 선 line(az), 두께 thin 이면 민 머리(살빛이 비치는 짧은 결)
  const shell = (line, thin) => {
    const g = new THREE.SphereGeometry(1, fine ? 64 : part ? 52 : k.map ? 48 : open ? 36 : 28, fine ? 34 : part ? 26 : k.map ? 22 : 18), pos = g.attributes.position, tint = new Float32Array(pos.count * 3).fill(1), c0 = new THREE.Color(s.skin), c1 = new THREE.Color(s.hair), c2 = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); const az = Math.atan2(x, z), yc = line(az), up0 = y; let q = thin ? 1.02 : 1.045 + 0.02 * Vv;
      if (y < yc) { const deep = yc - y > 0.2, r = Math.sqrt(Math.max(0, 1 - yc * yc)), r0 = Math.hypot(x, z) || 1; x = (x / r0) * r; z = (z / r0) * r; y = yc; q = deep ? 0.9 : thin ? 1.012 : C?.fade ? 1.022 : 1.03; }
      shapeAt(k, x, y, z, _h); if (!thin) q += (s.hat === 'paeraengi' ? -0.06 : cap ? -0.012 : 0.045 + 0.04 * Vv) * smooth((y - 0.35) / 0.45); pos.setXYZ(i, _h[0] * R * q, _h[1] * R * q + 0.004, _h[2] * R * q - 0.004);
      if (thin) { const top = Math.sin(Math.min(90, C.fade(Math.abs(az) / D2R, az)) * D2R), u = smooth((up0 - yc) / Math.max(0.25, Math.min(0.9, top - yc))); c2.lerpColors(c0, c1, (C.stub ?? 0.985) * lerp(0.74, 1, Math.pow(u, 0.7))); tint.set([c2.r, c2.g, c2.b], i * 3); }
    }
    g.computeVertexNormals(); weldNormals(g);
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) { if (thin) { uv.setXY(i, B.plain[0], B.plain[1]); continue; } const y = pos.getY(i) / (R * 1.045), az = Math.atan2(pos.getX(i), pos.getZ(i)), q = hairUV(k.map ? lerp(Math.abs(az) / PI, 0.5 + pos.getX(i) / R * 0.34, smooth((y - 0.5) / 0.3)) : Math.abs(az) / PI, 0.4 + 0.12 * clamp(1 - y, 0, 1)); uv.setXY(i, q[0], q[1]); }
    g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    B.add(g, null, { bone: 'head', pos: hc, keepUV: true });
  };
  if (C?.fade) { shell(cut, 1); if (C.fade(0) < 90) shell((az) => Math.max(cut(az), Math.sin(Math.max(-88, Math.min(88, C.fade(Math.abs(az) / D2R, az))) * D2R * smooth((Math.abs(az) - 0.45) / 0.35)))); } else shell(cut);

  // 만화풍 머리: 표본의 가닥을 엮는다. 넘긴 앞머리와 묶는 자리로 모은 가닥, 묶어 늘어뜨린 다발은 아래에서 손으로 빚는다
  const toon = !!k.map, tied = /pony|braid|bun$|topknot|crown/.test(kind), gather = tied && (fem || swept || h.bang === 'none' || h.low || kind !== 'pony');
  const sway = (key, pre) => { const q = ctx.chains[key]; if (!q) return null; const names = Array.from({ length: q.n }, (_, i) => pre + 'ABC'[i]); return (y) => { const f = clamp((q.o[1] - y) / (-q.dir[1] * q.seg), 0, q.n - 0.001), i = Math.floor(f), r = f - i; if (!i && r < 0.4) return { head: 1 - r / 0.4, [names[0]]: r / 0.4 }; if (r > 0.7 && i < q.n - 1) { const u = (r - 0.7) / 0.6; return { [names[i]]: 1 - u, [names[i + 1]]: u }; } if (r < 0.3 && i) { const u = 0.5 - r / 0.6; return { [names[i - 1]]: u, [names[i]]: 1 - u }; } return { [names[i]]: 1 }; }; };
  const V = (h.vol ?? (kind === 'topknot' ? 0.3 : kind === 'mop' ? 1.05 : fem ? 0.72 : 0.7)) * (1 + Vv * (Vv < 0 ? 0.6 : 0.85)), up = (x) => 1 + (x - 1) * V;
  if (toon) fitHair(B, { ...h, back: kind }, { R, K: ctx.K0, hc, hw: ctx.headW, M: k.map, rig: ctx.rig, plain: B.plain, press: cap || band ? press : null, fem, cap, helm, ears, swept: swept || h.bang === 'none', gather, chain: sway('hair', 'hair'), twin: (q) => sway('twin' + q, 'twin' + q), tie: s.tie || '#d6304a', knot: s.knot, cut: C, lay: T, plait, fine, hairC: s.hair, up: (x) => up(x), line: brow });
  // ---- 앞머리: [뿌리 az, 가운데 az, 끝 az, 끝 el, 너비, 끝의 말림, 부풀기]
  const bangEl = (el) => (Bv < 0 ? el - (44 - el) * 0.62 * Bv : Math.max(-56, el - 30 * Bv));
  const bang = (list, e0 = 82) => list.forEach(([r, m, t, e1, w, curl = 0, lift = 0], i) => { const el = bangEl(e1); T([[r * 1.6, e0, 1.085], [lerp(r, m, 0.4), e0 - 22, up(1.2 + lift + (i % 2) * 0.02)], [m, lerp(e0 - 22, el, 0.42), up(1.22 + lift + (i % 2) * 0.025)], [lerp(m, t, 0.72), lerp(e0 - 22, el, 0.8), up(1.18 + lift * 0.7 + (i % 2) * 0.02)], [t + curl, el, 1.075 + (i % 2) * 0.015]], w, { n: 13, seg: 8, streak: w < 0.08 || (h.streakN && i === h.streakN) }); });
  const BANG = {
    // 자연스럽게 내린 앞머리: 눈썹 위에서 가볍게 갈라진다
    down: () => { bang([[24, 6, -6, 0, 0.2, -7], [24, -10, -25, 1, 0.21, -8, 0.02], [22, -27, -43, -8, 0.2, -7, 0.01], [18, -43, -60, -26, 0.18, -4], [25, 21, 21, 7, 0.17, 6, 0.01], [26, 37, 47, -2, 0.2, 7, 0.02], [26, 51, 65, -20, 0.18, 5]]); bang([[24, 4, -3, -11, 0.06, -7, 0.05], [23, -22, -42, -17, 0.055, -8, 0.05], [25, 28, 34, -8, 0.055, 8, 0.05], [22, -36, -52, -24, 0.05, -6, 0.04]]); },
    // 옆 가르마(쉼표 머리): 한쪽 이마가 시원하게 드러나고 끝이 안으로 말린다
    comma: () => { bang([[22, 0, -14, 3, 0.17, 9, 0.05], [22, -14, -30, 2, 0.19, 9, 0.05], [21, -30, -47, -10, 0.19, 8, 0.03], [19, -46, -62, -28, 0.18, 6], [24, 38, 52, 6, 0.17, -4, 0.04], [25, 52, 66, -14, 0.18, -4, 0.02]]); bang([[22, 8, 1, 11, 0.075, 9, 0.07], [22, -26, -52, -16, 0.06, 9, 0.06], [24, 44, 60, -6, 0.055, -5, 0.05]]); },
    // 가운데 가르마에서 볼까지 흐르는 커튼 앞머리
    curtain: () => { for (const x of [1, -1]) { bang([[x * 1, x * 15, x * 33, 13, 0.16, x * 7, 0.04], [x * 1, x * 29, x * 49, -6, 0.18, x * 7, 0.05], [x * 2, x * 44, x * 62, -25, 0.18, x * 6, 0.04], [x * 0.5, x * 6, x * 20, 24, 0.13, x * 5, 0.02]]); bang([[x * 1, x * 22, x * 41, 1, 0.05, x * 10, 0.08], [x * 2, x * 38, x * 57, -17, 0.05, x * 9, 0.07]]); } },
    // 성긴 앞머리(시스루): 이마가 비치게 가는 가닥만 내린다
    see: () => { bang([[-3, -6, -10, -1, 0.12, -4], [3, 6, 8, 1, 0.11, 3], [-6, -17, -23, 3, 0.12, -5, 0.01], [7, 18, 23, 2, 0.12, 5, 0.01], [-7, -27, -34, -2, 0.11, -5], [8, 28, 35, -3, 0.11, 5], [0, -1, -1, 5, 0.09, 2]]); bang([[0, 0, -2, -7, 0.036, -3, 0.04], [-4, -8, -9, -4, 0.036, -4, 0.04], [5, 8, 8, -10, 0.036, 2, 0.04]]); for (const x of [1, -1]) bang([[x * 7, x * 38, x * 47, -17, 0.13, x * 5, 0.01], [x * 8, x * 51, x * 60, -32, 0.15, x * 4, 0.01]]); },
    // 가지런히 자른 앞머리
    blunt: () => bang([-46, -34, -22, -11, 0, 11, 22, 34, 46].map((a, i) => [a * 0.3, a * 0.82, a, -1 - Math.abs(a) * 0.18 - (i % 2) * 1.2, 0.145]).concat([[-22, -50, -57, -20, 0.14], [22, 50, 57, -20, 0.14]])),
    // 이마를 드러내고 위로 넘긴 머리
    // 실제 같은 얼굴: 이마선에서 솟아 정수리와 옆통수를 타고 뒤로 넘어간다(두 방향 사이를 둥글게 잇는다)
    up: (wisp = 1) => { if (k.map) { const wide = C?.fade ? 50 : 77, N = C?.fade ? 13 : 17, dir = (a, e) => [Math.sin(a * D2R) * Math.cos(e * D2R), Math.sin(e * D2R), Math.cos(a * D2R) * Math.cos(e * D2R)]; for (let i = 0; i < N; i++) { const az = ((i - (N - 1) / 2) / ((N - 1) / 2)) * wide, a = Math.abs(az), j = ((i * 7) % 5) / 4 - 0.5, A = dir(az, brow(a) + j * 1.4), knot = kind === 'topknot', Z = knot ? dir(az, 88) : dir(180 - az * 0.3, 20), g = Math.acos(clamp(A[0] * Z[0] + A[1] * Z[1] + A[2] * Z[2], -1, 1)), lift = (wisp ? 0.05 : 0) * (1 - smooth(a / 60)) + ((i * 3) % 4) * 0.014, q = knot ? [1, 1.05, 1.1, 1.12, 1.1] : [1, 1.1 + lift, 1.2 + lift, 1.19 + lift * 0.6, 1.1]; T([0, 0.11, 0.33, 0.64, 1].map((t, m) => { const s0 = Math.sin((1 - t) * g) / Math.sin(g), s1 = Math.sin(t * g) / Math.sin(g), v = A.map((c, n) => c * s0 + Z[n] * s1); return [Math.atan2(v[0], v[2]) / D2R, Math.asin(clamp(v[1], -1, 1)) / D2R, m ? (knot ? q[m] : up(q[m])) : 1]; }), 0.19, { n: 13, seg: 7, th: 0.07, v0: 0, v1: Math.min(0.85, held), prof: (t) => (t < 0.14 ? 0.3 + 0.7 * smooth(t / 0.14) : 1 - 0.5 * Math.pow((t - 0.14) / 0.86, 2)) }); } if (wisp && !net) bang([[16, 8, -4, 10, 0.05, -8, 0.1], [18, 22, 22, 16, 0.045, 6, 0.1]]); return; } for (let i = 0; i < 19; i++) { const az = (i - 9) * 8.4, a = Math.abs(az), e = 34.5 + 8 * (h.hrH || 0) - a * a * 0.0056 + ((i * 7) % 5) * 0.5, q = ((i * 3) % 4) * 0.018; T([[az, e, 1.0], [az * 0.98 - 3, e + 9, 1.1 + q], [az * 0.88 - 6, 62 - a * 0.1, 1.19 + q], [az * 0.6 - 8, 82, 1.17 + q], [180 - az * 0.8, 70, 1.12]], 0.15, { n: 13, seg: 8, v0: 0.02, v1: 0.85, prof: (t) => (t < 0.16 ? 0.25 + 0.75 * smooth(t / 0.16) : 1 - 0.6 * Math.pow((t - 0.16) / 0.84, 2)) }); } if (wisp) bang([[16, 8, -4, 8, 0.05, -8, 0.1], [18, 20, 18, 14, 0.045, 6, 0.1]]); },
    slick: () => BANG.up(0),
    // 말끔히 넘기고 얼굴 옆으로 몇 가닥만 흘린
    wisp: () => { BANG.up(0); const l = 1 + 0.6 * Bv; for (const x of [1, -1]) { T([[x * 40, brow(40) + 2, 1.02], [x * 47, 34, 1.2], [x * 58, 6, 1.17], { p: [x * 0.8, -0.62 * l, 0.5] }, { p: [x * 0.7, -0.98 * l, 0.52] }], 0.085, { n: 14, seg: 7, v0: 0.05 }); T([[x * 34, brow(34) + 3, 1.02], [x * 38, 38, 1.24], [x * 50, 14, 1.24], [x * 57, -12 * l, 1.16]], 0.055, { n: 12, seg: 6, v0: 0.05 }); } },
    // 한쪽 눈을 덮는 긴 앞머리
    veil: () => { bang([[20, 2, -14, -30, 0.2, 5, 0.05], [20, -12, -29, -36, 0.21, 6, 0.05], [19, -28, -46, -40, 0.2, 6, 0.03], [18, -45, -62, -44, 0.18, 5], [22, 10, 2, -14, 0.13, 6, 0.07], [23, 36, 50, 4, 0.17, -4, 0.04], [24, 52, 66, -16, 0.18, -4, 0.02]]); bang([[21, -4, -20, -42, 0.06, 7, 0.08], [22, 12, 6, -8, 0.05, 8, 0.1], [24, 44, 60, -8, 0.055, -5, 0.05]]); },
    // 이마 위에서 삐죽삐죽 짧게 자른 앞머리
    crop: () => bang([[-46, -52, 8, -3], [-34, -40, 13, 3], [-23, -27, 17, -3], [-12, -14, 15, 3], [-2, -1, 19, -2], [9, 12, 15, 3], [20, 24, 18, -3], [31, 37, 13, 3], [44, 52, 7, -3]].map(([m, t, el, c1], i) => [m * 0.4, m, t, el, 0.15, c1, 0.02 + (i % 2) * 0.03]).concat([[-20, -52, -61, -22, 0.15, 3], [20, 52, 61, -22, 0.15, -3]])),
    // 가운데 한 가닥이 콧등까지 내려오고 양옆으로 갈라지는 앞머리
    trio: () => { bang([[0, 1, -1, -22, 0.1, -3, 0.07], [-2, -8, -13, -10, 0.07, -5, 0.05]]); for (const x of [1, -1]) bang([[x * 5, x * 22, x * 34, 6, 0.17, x * 7, 0.05], [x * 5, x * 34, x * 49, -9, 0.18, x * 6, 0.04], [x * 7, x * 47, x * 62, -27, 0.18, x * 5, 0.03], [x * 6, x * 27, x * 42, -4, 0.05, x * 9, 0.08]]); },
    none: () => {},
  };
  if (!C?.own && !(helm && swept) && (!toon || swept || (h.bang === 'none' && kind !== 'topknot'))) BANG[toon && h.bang === 'none' ? 'slick' : h.bang || (fem ? 'see' : 'down')]?.();

  // ---- 옆머리: 관자놀이를 덮고 귀 앞으로 내려온다. len: 끝 높이(R)
  const fw = smooth((len - 1.45) / 0.7);     // fw: 어깨에 닿을 만큼 길면 앞으로 넘겨 가슴 위로 늘어뜨린다
  for (const x of [1, -1]) {
    if (toon && (!(swept && gather) || (C && !C.keep))) break;
    if (k.map && swept) T([[x * 75, 6, 1.0], [x * 88, 13, up(1.12)], [x * 108, 13, up(1.15)], [x * 130, -2, up(1.12)], [x * 146, -28, 1.06]], 0.13, { n: 11, seg: 8, v0: 0 });          // 관자놀이에서 귀 위를 지나 뒤로
    if (toon) continue;
    if (len) {
      T([[x * 34, 80, 1.085], [x * 54, 46, up(1.21)], [x * 68, 10, up(1.2)], { p: [x * 0.86, -0.42, 0.42] }, { p: [x * 0.82, -0.42 - (len - 0.42) * 0.55, 0.42 + fw * 0.3] }, { p: [x * (0.74 - fw * 0.06), -len, 0.36 + fw * 0.62] }], 0.17, { n: 14, seg: 8 });
      T([[x * 48, 80, 1.085], [x * 72, 42, up(1.2)], [x * 84, 6, up(1.19)], { p: [x * 0.93, -0.45, 0.2] }, { p: [x * 0.9, -0.45 - (len - 0.45) * 0.5, 0.2 + fw * 0.4] }, { p: [x * (0.86 - fw * 0.02), -len * 0.92, 0.2 + fw * 0.74] }], 0.17, { n: 13 });
      T([[x * 56, 30, up(1.24)], [x * 66, 0, up(1.24)], { p: [x * 0.83, -0.55, 0.5] }, { p: [x * 0.7, -len * 0.86, 0.5 + fw * 0.5] }], 0.05, { n: 9, v0: 0.3 });
    } else if (ears) {
      // 귀 위로 바싹 붙여 뒤로 넘긴 옆머리
      if (!swept) for (const [a0, e1, w] of [[40, 20, 0.17], [58, 13, 0.16]]) T([[x * a0, 78, 1.085], [x * (a0 + 14), 50, up(1.16)], [x * (a0 + 26), e1 + 12, up(1.12)], [x * (a0 + 40), e1, 1.06]], w, { n: 10 });
      continue;
    } else {
      T([[x * 34, 80, 1.085], [x * 52, 48, up(1.2)], [x * 65, 18, up(1.18)], [x * 70, -6, 1.09], [x * 66, -25, 1.04]], 0.17, { n: 12, seg: 8 });
      T([[x * 48, 80, 1.085], [x * 70, 46, up(1.19)], [x * 81, 14, up(1.17)], [x * 85, -10, 1.08], [x * 80, -31, 1.04]], 0.16, { n: 11 });
      T([[x * 60, 40, up(1.2)], [x * 60, 12, up(1.22)], [x * 61, -8, 1.12], [x * 57, -20, 1.07]], 0.055, { n: 8, v0: 0.3 });
    }
    // 귀를 살짝 덮는 다발
    T([[x * 66, 82, 1.085], [x * 92, 44, up(1.19)], [x * 101, 8, up(1.18)], [x * 103, -26, 1.08]], 0.2, { n: 10 });
  }

  // ---- 뒤통수
  const rows = (list, o) => list.forEach(([az, e0, e1, w, out = 1.12, dz = 0]) => T([[az * 0.98, e0, e0 > 70 ? 1.085 : 1.06], [az, lerp(e0, e1, 0.3), up(1.16)], [az + dz * 0.4, lerp(e0, e1, 0.68), up(1.18)], [az + dz, e1, out]], w, { n: 9, v1: held, ...o }));
  if (toon && (!gather || (C && !C.keep))) { /* 뒤통수는 표본의 가닥이 덮는다 */ } else if (kind === 'short' || kind === 'wolf' || kind === 'spiky' || kind === 'twin' || kind === 'buns' || kind === 'mop') {
    const wolf = kind === 'wolf';
    // 뒷머리를 기르면 목덜미로 가닥이 내려온다
    if (!wolf && Lv > 0.15 && kind !== 'twin' && kind !== 'buns') for (let i = 0; i < 9; i++) { const a = 116 + i * 16, x = Math.sin(a * D2R), z = Math.cos(a * D2R), l = 0.92 + 0.78 * Lv - Math.abs(i - 4) * 0.05 - (i % 2) * 0.1; T([[a, 4, 1.12], { p: [x * 0.88, -0.5, z * 0.88 - 0.04] }, { p: [x * 0.7, -0.5 - (l - 0.5) * 0.6, z * 0.7 - 0.12] }, { p: [x * 0.74, -l, z * 0.72 - 0.16] }], 0.18, { n: 11, v0: 0.3 }); }
    rows([[180, 2, -54, 0.22, 1.08], [156, 2, -53, 0.22, 1.08, 4], [-156, 2, -53, 0.22, 1.08, -4], [132, 4, ears ? -36 : -46, 0.21, 1.08, 4], [-132, 4, ears ? -36 : -46, 0.21, 1.08, -4]]);
    if (!ears) rows([[112, 6, -38, 0.19, 1.08, 4], [-112, 6, -38, 0.19, 1.08, -4]]);
    rows([[168, 52, -22, 0.23, 1.16, 5], [-168, 52, -26, 0.23, 1.16, -5], [143, 52, -20, 0.22, 1.16, 6], [-143, 52, -18, 0.22, 1.16, -6], [120, 52, -16, 0.21, 1.15, 6], [-120, 52, -18, 0.21, 1.15, -6]]);
    rows([[180, 88, 6, 0.22, 1.2, 6], [152, 86, 10, 0.22, 1.2, 8], [-154, 86, 8, 0.22, 1.2, -8], [126, 84, 12, 0.21, 1.19, 8], [-128, 84, 12, 0.21, 1.19, -8], [104, 82, 16, 0.19, 1.17, 6], [-104, 82, 16, 0.19, 1.17, -6]]);
    if (wolf) for (let i = 0; i < 9; i++) { const a = 112 + i * 17, x = Math.sin(a * D2R), z = Math.cos(a * D2R), l = (1.62 - Math.abs(i - 4) * 0.06 - (i % 2) * 0.14) * (1 + Lv * (Lv < 0 ? 0.28 : 0.4)); T([[a, 8, 1.13], { p: [x * 0.86, -0.5, z * 0.86 - 0.04] }, { p: [x * 0.66, -0.98, z * 0.6 - 0.14] }, { p: [x * 0.72, -l * 0.86, z * 0.66 - 0.2] }, { p: [x * 0.98, -l, z * 0.8 - 0.26] }], 0.17, { n: 11, v0: 0.3 }); }
    // 더벅머리: 부풀어 헝클어진 가닥이 귀와 목덜미를 덮는다
    if (kind === 'mop') for (const [az, el, q, w] of [[62, -14, 1.16, 0.18], [-62, -18, 1.16, 0.18], [82, -30, 1.18, 0.2], [-82, -26, 1.18, 0.2], [100, -36, 1.2, 0.2], [-100, -38, 1.2, 0.2], [124, -44, 1.2, 0.2], [-124, -42, 1.2, 0.2], [150, -48, 1.18, 0.2], [-150, -50, 1.18, 0.2], [180, -50, 1.18, 0.2], [70, 20, 1.3, 0.15], [-76, 24, 1.3, 0.15], [140, 22, 1.34, 0.18], [-140, 18, 1.34, 0.18], [178, 36, 1.36, 0.17]]) if (!cap || el < 0) T([[az * 0.9, Math.min(84, el + 64), 1.08], [az * 0.96, el + 38, up(1.2)], [az, el + 16, up(1.22)], [az + (az > 0 ? 6 : -6), el, q]], w, { n: 10, th: 0.12 });
    // 양쪽에 말아 올린 머리
    if (kind === 'buns') for (const x of [1, -1]) { const q = 1 + 0.3 * Lv, y = cap ? -0.5 : 0.78, c1 = [hc[0] + x * R * (cap ? 0.86 : 0.74), hc[1] + R * y, hc[2] - R * (cap ? 0.62 : 0.36)]; for (const [r, w, v] of [[0.25, 0.15, 0.1], [0.12, 0.14, 0.5]]) B.sweep(Array.from({ length: 14 }, (_, i) => { const a = (i / 13) * PI * 2.06; return { p: [c1[0] + x * R * q * (0.05 + (0.25 - r) * 0.6), c1[1] + Math.cos(a) * R * r * q, c1[2] + Math.sin(a) * R * r * q], r: R * w * q, col: W }; }), { seg: 8, bone: 'head', ref: [x, 0, 0], uv: (u, t) => hairUV(v + u * 0.14, 0.12 + 0.5 * Math.abs(t * 2 - 1)) }); B.sweep(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * PI * 2; return { p: [c1[0] - x * R * 0.09, c1[1] - R * 0.02 + Math.cos(a) * R * 0.23 * q, c1[2] + Math.sin(a) * R * 0.23 * q], r: R * 0.05, col: s.tie || '#d6304a' }; }), { seg: 6, bone: 'head', ref: [x, 0, 0] }); }
    // 뻗친 머리: 뒤통수와 정수리에서 끝이 제멋대로 일어선다
    if (kind === 'spiky') for (const [az, el, q, w] of [[-176, 34, 1.36, 0.2], [104, 32, 1.28, 0.17], [-126, 30, 1.31, 0.19], [148, 30, 1.33, 0.2], [168, 0, 1.36, 0.2], [-150, -6, 1.36, 0.2], [124, -4, 1.3, 0.18], [-104, 14, 1.28, 0.16], [178, 26, 1.4, 0.2]]) if (!cap || el < 10) T([[az * 0.97, Math.min(84, el + 46), 1.07], [az, el + 24, 1.2], [az + 5, el + 7, 1.24], [az + 9, el, q]], w, { n: 9, v0: 0.08, th: 0.12 });
  } else if (kind === 'pony' || kind === 'braid' || kind === 'bun' || kind === 'topknot' || kind === 'crown') {
    // 묶은 머리: 위에서도 목덜미에서도 묶은 자리(te 높이)로 빗어 모은다
    const te = kind === 'topknot' ? 80 : kind === 'crown' ? 8 : kind === 'pony' ? (helm || h.low || h.aside ? -22 : cap ? 6 : 30) : kind === 'bun' ? -18 : -30, full = (t) => 1 - 0.45 * t, sp = (a, t) => lerp(a, 180, t);
    for (const x of [1, -1]) {
      if (toon) {
        // 빗어 모은 가닥: 머리 밑선에서 묶는 자리까지 두상을 타고 곧장 간다
        const Z = kind === 'crown' ? null : h.aside ? [112, -40] : [180, te], dir = (a, e) => [Math.sin(a * D2R) * Math.cos(e * D2R), Math.sin(e * D2R), Math.cos(a * D2R) * Math.cos(e * D2R)];
        const from = [...(swept ? [] : [[34, 66], [52, 50], [70, 36], [83, 6]]), [94, -6], [106, -13], [116, -23], [127, -31], [142, -37], [159, -38], [174, -38]];
        from.forEach(([a, e], i) => {
          if (Z && te < 0 && !h.aside && Math.hypot((180 - a) * 0.8, e - te) < 17) return; const A = dir(x * a, e), z = Z || [a, 30], q = dir(h.aside ? z[0] : x * z[0], z[1]), g = Math.acos(clamp(A[0] * q[0] + A[1] * q[1] + A[2] * q[2], -1, 1)); if (g < 0.12) return;
          T([0, 0.12, 0.36, 0.7, 1].map((t, m) => { const s0 = Math.sin((1 - t) * g) / Math.sin(g), s1 = Math.sin(t * g) / Math.sin(g), v = A.map((c, n) => c * s0 + q[n] * s1); return [Math.atan2(v[0], v[2]) / D2R, Math.asin(clamp(v[1], -1, 1)) / D2R, [1.03, 1.075, 1.1, 1.1, 1.09][m] + (i % 2) * 0.012]; }), 0.2, { n: 9, th: 0.06, v0: 0.06, v1: Math.min(0.5, held), prof: (t) => (t < 0.16 ? 0.35 + 0.65 * smooth(t / 0.16) : 1 - 0.55 * Math.pow((t - 0.16) / 0.84, 1.6)) });
        });
        continue;
      }
      if (te < 70) for (const a of k.map && swept ? [138, 162] : [66, 90, 114, 138, 162]) T([[x * a * 0.5, 84, 1.085], [x * a * 0.92, lerp(84, te, 0.42), 1.14], [x * sp(a, 0.42), lerp(84, te, 0.78), 1.13], [x * sp(a, 0.86), te + 3, 1.1]], 0.21, { n: 9, prof: full, v1: held });
      if (te > -25) for (const a of te > 70 ? (ears || k.map ? [138, 156, 174] : [104, 126, 150, 172]) : k.map ? [...(ears || swept ? [] : [90]), 136, 150, 166] : ears ? [122, 142, 162] : [84, 108, 132, 158]) { const e = k.map && te <= 70 ? (a < 100 ? 14 : a < 140 ? -30 : -46) : ears ? -a * 0.62 + 52 : a > 112 ? -48 : te > 70 ? -34 : a > 100 ? -48 : -24; T([[x * a, e, 1.03], [x * sp(a, te > 70 ? 0 : 0.3), lerp(e, te, 0.5), 1.1], [x * sp(a, te > 70 ? 0.1 : 0.84), te - 4, 1.1]], 0.19, { n: 8, v0: held < 1 ? 0.12 : 0.92, v1: held < 1 ? held : 0.25, prof: (t) => full(t) * (0.25 + 0.75 * smooth(t * 3.2)) }); }
    }
    if (kind === 'topknot') {
      for (let i = 0; i < 12; i++) { const az = i * 30 + 15; if (k.map && h.bang !== 'none' && (az < 100 || az > 260)) continue; T([[az, 26, 1.05], [az, 56, 1.1], [az, 86, 1.13]], 0.25, { n: 8, v0: k.map ? 0.5 : 0.9, v1: k.map ? 0.12 : 0.2, prof: (t) => 1 - 0.7 * t }); }
      // 망건과 상투, 동곳
      if (net) headRing(B, ctx, ...bandAt(k), 5, toon ? 1.1 : 1.17, '#26232c');
      if (!cap) { B.orb(R, s.hair, { bone: 'head', pos: [hc[0], hc[1] + R * 1.3, hc[2] - R * 0.08], scale: [0.25, 0.31, 0.25].map((v) => v * (1 + 0.3 * Lv)) }, fine ? 20 : 12, fine ? 14 : 9); B.cyl(R * 0.16, R * 0.2, R * 0.2, 12, s.pin || '#d7c9a8', { bone: 'head', pos: [hc[0], hc[1] + R * 1.1, hc[2] - R * 0.08] }); }
    }
    if (kind === 'crown' && !cap) {
      // 얹은머리: 땋은 다발을 머리에 두른다
      const m = 26, q = 1 + 0.22 * Lv, at = (a) => { const el = (30 + 12 * Math.cos(a)) * D2R, p = pt((a / D2R), el / D2R, 1.12 + 0.05 * q); return [hc[0] + p[0], hc[1] + p[1], hc[2] + p[2]]; };
      plait(B, (t) => { const a = t * PI * 2, p = at(a), l = Math.hypot(p[0] - hc[0], p[2] - hc[2]) || 1; return { p: [p[0] + ctx.headW[0], p[1] + ctx.headW[1], p[2] + ctx.headW[2]], x: [0, 1, 0], z: [(p[0] - hc[0]) / l, 0, (p[2] - hc[2]) / l], w: { head: 1 } }; }, 7, R * 0.17 * q, R * 0.17 * q, { fine, ref: [0, 1, 0] });
      const p = at(0.62); B.orb(R * 0.1, s.tie || '#d6304a', { bone: 'head', pos: [p[0] * 1.06, p[1] + R * 0.02, p[2] + R * 0.12] }, 9, 7);
    }
    if (kind === 'bun') {
      // 쪽: 돌려 감은 타래와 비녀
      const y = hc[1] - R * 0.36, z = hc[2] - R * (toon ? 1.2 : 1.1);
      B.orb(R, s.hair, { bone: 'head', pos: [hc[0], y, z], scale: [0.38, 0.33, 0.3].map((v) => v * (1 + 0.22 * Lv)) }, fine ? 22 : 14, fine ? 16 : 10);
      B.sweep(Array.from({ length: 12 }, (_, i) => { const a = (i / 11) * PI * 1.9 + 0.5; return { p: [hc[0] + Math.cos(a) * R * 0.31, y + Math.sin(a) * R * 0.26, z - R * 0.06], r: R * (0.13 - 0.05 * (i / 11)), col: W }; }), { seg: 7, bone: 'head', ref: [0, 0, -1], capStart: 'round', capEnd: 'round', uv: (u, v) => hairUV(0.3 + u * 0.14, 0.15 + v * 0.7) });
      B.rod(0.0045, 0.0045, -R * 0.64, R * 0.64, 6, s.pin || '#e2b84a', { bone: 'head', rot: [0, PI / 2, 0], pos: [hc[0], y + R * 0.06, z + R * 0.02] });
      B.orb(0.011, '#d6455a', { bone: 'head', pos: [hc[0] + R * 0.66, y + R * 0.06, z + R * 0.02] }, 8, 6);
    }
  } else if (kind === 'long') {
    // 긴 머리: 정수리에서 어깨 위까지 층지게 덮어, 아래로 늘어지는 타래와 자연스럽게 이어진다
    for (let i = 0; i < 13; i++) { const a = 96 + i * 14, x = Math.sin(a * D2R), z = Math.cos(a * D2R), l = (1.5 - (i % 2) * 0.32 - Math.abs(i - 6) * 0.03) * (1 + Math.min(0, Lv) * 0.26); T([[a * 0.98 + 3.6, 87, 1.085], [a, 50, up(1.2)], [a, 8, up(1.22)], { p: [x * 0.98, -0.5, z * 1.08 - 0.03] }, { p: [x * 0.98, -l, z * 1.04 - 0.16] }], 0.235, { n: 12, v1: 0.75 }); }
  } else {
    rows([[180, 88, -34, 0.26, 1.1], [156, 86, -34, 0.25, 1.1], [-156, 86, -34, 0.25, 1.1], [132, 84, -34, 0.24, 1.12], [-132, 84, -34, 0.24, 1.12], [110, 82, -34, 0.22, 1.12], [-110, 82, -34, 0.22, 1.12]], { prof: (t) => (t < 0.2 ? 0.5 + 0.5 * smooth(t / 0.2) : 1 - 0.25 * t), n: 9, v1: kind === 'long' || kind === 'bob' ? 0.5 : 1 });
  }
  // 단발: 턱선에서 안으로 말리는 끝
  if (kind === 'bob' && !toon) for (let i = 0; i < 11; i++) { const a = 90 + i * 18, x = Math.sin(a * D2R), z = Math.cos(a * D2R), l = Lv * (Lv < 0 ? 0.24 : 0.6); T([[a, 20, up(1.2)], { p: [x * 1.02, -0.35 - l * 0.2, z * 0.98 - 0.06] }, { p: [x * 1.0, -0.78 - l * 0.7, z * 0.94 - 0.08] }, { p: [x * 0.86, -1.08 - l + (i % 2) * 0.05, z * 0.78 - 0.08] }], 0.23, { n: 10, v0: 0.25 }); }
  // 양 갈래: 귀 뒤 높이 묶어 굽이치며 내려온다(좌우 본 사슬에 매달려 흔들린다)
  if (kind === 'twin') for (const [Ln, x] of [['L', 1], ['R', -1]]) {
    const c1 = ctx.chains['twin' + Ln], P = (t) => c1.o.map((v, i) => ctx.headW[i] + v + c1.dir[i] * t), total = c1.seg * 2, nA = 'twin' + Ln + 'A', nB = 'twin' + Ln + 'B';
    const wAt = (y) => { const f = y / c1.seg; return f < 0.2 ? { head: 1 - f * 4.5, [nA]: f * 4.5 + 0.0001 } : f < 0.75 ? { [nA]: 1 } : f < 1.25 ? { [nA]: 1 - (f - 0.75) * 2, [nB]: (f - 0.75) * 2 } : { [nB]: 1 }; };
    B.orb(R * 0.16, s.tie || '#d6304a', { bone: 'head', pos: c1.o, scale: [0.75, 1, 1] }, 10, 8);
    if (h.plait) {
      // 쌍땋은 머리
      const at = (y) => { const w = wAt(y), bn = Object.keys(w).sort((a, b) => w[b] - w[a])[0]; return [bn, ctx.rig.world[ctx.rig.index[bn]], P(y)]; };
      plait(B, (t) => ({ p: P(t * total * 0.97), x: [0, 0, 1], z: [x, 0, 0], w: wAt(t * total * 0.97) }), 3.6, 0.026, 0.013, { fine, tip: h.tip, ref: [x, 0, 0] });
      const [bn, bw, e] = at(total * 0.98); B.orb(0.011, s.tie || '#d6304a', { bone: bn, pos: [e[0] - bw.x, e[1] - bw.y, e[2] - bw.z], scale: [1, 0.8, 1] }, 8, 6); B.sweep([[0, 0.006], [0.5, 0.011], [1, 0.002]].map(([t, w]) => ({ p: [e[0] - bw.x, e[1] - bw.y - 0.05 * t, e[2] - bw.z], r: w, col: h.tip || s.hair })), { seg: 7, bone: bn, ref: [0, 0, 1], capEnd: 'round' });
      continue;
    }
    if (toon && !C?.twin) continue;
    for (const [dx, dz, w, l, wv, st] of [[0, 0, 0.27, 1, 0.1], [0.18, 0.08, 0.2, 0.88, 0.13, 1], [0.04, -0.24, 0.2, 0.92, -0.1], [-0.08, 0.17, 0.17, 0.8, -0.11], [0.24, -0.12, 0.12, 0.74, 0.14]]) {
      const off = ((no++ * 0.377) % 1) * 0.84, N = 11, col = st && h.streak ? h.streak : null;
      B.sweep(Array.from({ length: N }, (_, i) => { const t = i / (N - 1), y = total * l * t, p = P(y), q = leaf(0.08 + t * 0.92), b = Math.sin(PI * Math.min(1, t * 1.6)) * 0.22; return { p: [p[0] + x * R * (smooth(t * 2) * dx + b + wv * Math.sin(t * PI * 2.6)), p[1], p[2] + R * dz * smooth(t * 2)], rx: w * R * q, rz: 0.17 * R * (0.1 + 0.9 * q), col: col || W, w: wAt(y) }; }), { seg: 7, phase: 0.5, ref: [x, 0, 0.2], capStart: 'round', capEnd: 'flat', capSeg: 2, uv: col ? null : (u, v) => hairUV(off + u * 0.15, lerp(0.05, 1, v)) });
    }
  }
  // 반묶음: 정수리 뒤에 얹은 고와 뒤꽂이
  if (h.knot && !cap) { for (const x of [1, -1]) B.orb(R, s.hair, { bone: 'head', pos: [hc[0] + x * R * 0.24, hc[1] + R * 1.0, hc[2] - R * 0.52], scale: [0.27, 0.2, 0.2], rot: [0.4, 0, x * 0.5] }, 12, 9); B.orb(R * 0.1, '#e2b84a', { bone: 'head', pos: [hc[0], hc[1] + R * 1.04, hc[2] - R * 0.42] }, 9, 7); for (const [x, c1] of [[0.5, '#d6455a'], [-0.5, '#d6455a']]) { B.rod(0.0035, 0.0035, 0, R * 0.55, 6, '#e2b84a', { bone: 'head', pos: [hc[0], hc[1] + R * 1.04, hc[2] - R * 0.42], rot: [0, x > 0 ? 1.4 : -1.4, 0] }); B.orb(R * 0.085, c1, { bone: 'head', pos: [hc[0] + x * R * 1.12, hc[1] + R * 1.04, hc[2] - R * 0.34] }, 8, 7); } }
  // ---- 흔들리는 뒷머리
  const ch = ctx.chains.hair;
  if (!ch) return; const thick0 = 1 + 0.24 * Vv;
  const { o, dir, seg, n } = ch, hw = ctx.headW, total = seg * n, wave = Math.max(0, (h.wave || 0) * (1 + Math.min(0, Wv)) + Math.max(0, Wv) * 0.014), str = 1 + Math.min(0, Wv) * 0.8;
  const P = (t) => [hw[0] + o[0] + dir[0] * t, hw[1] + o[1] + dir[1] * t, hw[2] + o[2] + dir[2] * t];
  const wAt = (t) => { const f = clamp(t / seg, 0, n), i = Math.min(n - 1, Math.floor(f)), r = f - i, cur = 'hair' + 'ABC'[i]; if (i === 0 && r < 0.2) return { head: 1 - r / 0.2 * 0.8, [cur]: r / 0.2 * 0.8 + 0.0001 }; if (r > 0.75 && i < n - 1) { const q = (r - 0.75) / 0.5; return { [cur]: 1 - q, ['hair' + 'ABC'[i + 1]]: q }; } if (r < 0.25 && i > 0) { const q = 0.5 + r / 0.5; return { ['hair' + 'ABC'[i - 1]]: 1 - q, [cur]: q }; } return { [cur]: 1 }; };
  const thick = 1 + 0.24 * Vv, tress = (x0, x1, z0, z1, w0, th0, len, wv0 = 0, v0 = 0.25) => { const off = ((no++ * 0.377) % 1) * 0.84, N = fine ? 24 : wave ? 15 : 11, w = w0 * thick, th = th0 * thick, wv = wv0 * str; B.sweep(Array.from({ length: N }, (_, i) => { const t = i / (N - 1), y = len * t, p = P(y), q = t < 0.2 ? lerp(kind === 'long' ? 0.35 : 0.6, 1, smooth(t / 0.2)) : Math.pow(1 - Math.pow((t - 0.2) / 0.8, 2.6), 0.9) * 0.97 + 0.03; return { p: [p[0] + lerp(x0, x1, smooth(t)) + (wv + wave * Math.sign(x0 || 1)) * Math.sin(t * PI * (wave ? 3.2 : 1.7)) * (0.3 + t), p[1], p[2] + lerp(z0, z1, t) + (kind === 'long' ? 0.034 * (1 - smooth(t * 4.5)) : 0) + wave * 0.6 * Math.cos(t * PI * 3 + x0 * 40)], rx: w * q, rz: th * (0.12 + 0.88 * q), col: W, w: wAt(y) }; }), { seg: fine ? 11 : 7, phase: 0.5, ref: [0, 0.2, -1], capStart: 'round', capEnd: 'flat', capSeg: 2, shape: lens, uv: (u, v) => hairUV(off + u * 0.15, lerp(v0, 1, v)) }); };
  if (kind === 'braid') {
    // 땋은 머리와 댕기: 양쪽 타래가 번갈아 겹친다
    const last = 'hair' + 'ABC'[n - 1], xx = [1, 0, 0], zz = [0, -dir[2], dir[1]].map((v) => -v); plait(B, (t) => ({ p: P(t * total * 0.92), x: xx, z: zz, w: wAt(t * total * 0.92) }), 4.2 + 1.2 * Math.max(0, Lv), 0.03 * thick0, 0.015 * thick0, { fine, tip: h.tip });
    const e = P(total * 0.93), bw = ctx.rig.world[ctx.rig.index[last]], tie = s.tie || '#d6304a';
    for (const [dx, a, l] of [[0.012, 0.16, 0.12], [-0.012, -0.14, 0.1]]) B.sweep([[0, 0.008], [0.4, 0.016], [0.9, 0.022], [1, 0.02]].map(([t, w]) => ({ p: [e[0] - bw.x + dx * t + a * l * t, e[1] - bw.y - l * t, e[2] - bw.z - 0.004], rx: w, rz: 0.004, col: tie })), { seg: 6, bone: last, ref: [0, 0, -1], capEnd: 'flat', capStart: 'round' });
    B.orb(0.014, shade(tie, -0.05), { bone: last, pos: [e[0] - bw.x, e[1] - bw.y, e[2] - bw.z], scale: [1.5, 0.9, 1] }, 9, 6);
  } else if (kind === 'long') {
    if (!toon) for (const [x0, x1, z, w, l, wv] of [[0, 0, 0.0, 0.05, 1, 0.005], [0.045, 0.05, 0.006, 0.046, 0.95, 0.006], [-0.045, -0.05, 0.006, 0.046, 0.97, -0.006], [0.082, 0.088, 0.026, 0.04, 0.86, 0.007], [-0.082, -0.088, 0.026, 0.04, 0.89, -0.007], [0.11, 0.108, 0.058, 0.03, 0.7, 0.006], [-0.11, -0.108, 0.058, 0.03, 0.74, -0.006], [0.024, 0.03, -0.014, 0.03, 0.82, -0.006], [-0.026, -0.03, -0.014, 0.03, 0.88, 0.006], [0.062, 0.07, -0.002, 0.024, 0.78, 0.006], [-0.064, -0.07, -0.002, 0.024, 0.75, -0.006]]) tress(x0, x1, z, z * 0.4, w, 0.028, total * l, wv);
  } else if (kind === 'pony') {
    B.cyl(R * 0.17, R * 0.2, R * 0.15, 12, s.tie || '#c0392b', { bone: 'head', pos: [o[0], o[1], o[2] + R * 0.02], rot: [h.low || h.aside ? -0.2 : -0.8, 0, h.aside ? -0.3 : 0] });
    if (C?.tail) {
      const xx = h.aside ? [-0.756, 0.288, 0.589] : [1, 0, 0], zz = h.aside ? [0.634, 0.553, 0.544] : [0, -dir[2], dir[1]].map((v) => -v), last = 'hair' + 'ABC'[n - 1], bw = ctx.rig.world[ctx.rig.index[last]];
      if (C.tail === 'plait') plait(B, (t) => ({ p: P(t * total * 1.02), x: xx, z: zz, w: wAt(t * total * 1.02) }), 4.6 + 1.2 * Math.max(0, Lv), 0.034 * thick0, 0.017 * thick0, { fine, tip: h.tip });
      else for (let i = 0; i < 4; i++) { const L0 = i / 4, off = i * 0.2; B.sweep(Array.from({ length: 9 }, (_, m) => { const t = m / 8, y = total * (L0 + t / 4); return { p: P(y), rx: 0.05 * thick0 * (1 - i * 0.1) * (0.34 + 0.66 * Math.pow(Math.sin(PI * Math.min(1, 0.06 + t * 0.9)), 0.7)), rz: 0.044 * thick0 * (1 - i * 0.1) * (0.34 + 0.66 * Math.pow(Math.sin(PI * Math.min(1, 0.06 + t * 0.9)), 0.7)), col: W, w: wAt(y) }; }), { seg: 10, ref: [0, 0.2, -1], capStart: 'round', capEnd: 'round', uv: (u, v) => hairUV(off + ((u * 5) % 1) * 0.15, lerp(0.15, 0.7, Math.abs(v * 2 - 1))) }); if (i) { const p = P(total * L0), w = wAt(total * L0), bn = Object.keys(w).sort((q, r) => w[r] - w[q])[0], bb = ctx.rig.world[ctx.rig.index[bn]]; B.orb(0.021, s.tie || '#c0392b', { bone: bn, pos: [p[0] - bb.x, p[1] - bb.y, p[2] - bb.z], scale: [1, 0.7, 1] }, 9, 6); } }
      const e = P(total * 1.03); B.orb(0.017, s.tie || '#c0392b', { bone: last, pos: [e[0] - bw.x, e[1] - bw.y, e[2] - bw.z], scale: [1, 0.8, 1] }, 9, 6);
      B.sweep([[0, 0.012], [0.4, 0.022], [1, 0.003]].map(([t, w]) => ({ p: [e[0] - bw.x + dir[0] * 0.075 * t, e[1] - bw.y + dir[1] * 0.075 * t, e[2] - bw.z + dir[2] * 0.075 * t], r: w, col: h.tip || s.hair })), { seg: 8, bone: last, ref: [0, 0, 1], capEnd: 'round' });
    } else for (const [x0, x1, z0, z1, w, l, wv] of [[0, 0, 0, 0, 0.046, 1, 0.008], [0.014, 0.05, 0.004, 0.016, 0.036, 0.9, 0.012], [-0.014, -0.05, 0.004, 0.014, 0.036, 0.95, -0.012], [0.006, 0.026, -0.02, -0.045, 0.032, 0.84, -0.008], [-0.006, -0.028, -0.02, -0.04, 0.03, 0.78, 0.01], [0.02, 0.075, 0, 0.02, 0.022, 0.7, 0.012], [-0.02, -0.078, 0, 0.02, 0.022, 0.72, -0.012]]) tress(x0, x1, z0, z1, w, 0.03, total * l, wv, 0.05);
    // 묶은 끈: 자락 둘이 다발의 등을 따라 길게 늘어진다
    if (toon && !C?.tail) for (const x of [1, -1]) B.sweep(Array.from({ length: 13 }, (_, i) => { const t = i / 12, y = total * (x > 0 ? 0.8 : 0.62) * t, p = P(y), g = smooth(t * 3); return { p: [p[0] + x * R * (0.1 + 0.2 * g - 0.06 * t) + 0.006 * Math.sin(t * 8 + x), p[1] + R * 0.05 * Math.sin(Math.min(1, t * 3) * PI), p[2] - R * (0.2 + 0.44 * g - 0.14 * t)], rx: R * (0.05 + 0.045 * g), rz: R * 0.026, col: shade(s.tie || '#d0312c', -0.05), w: wAt(y) }; }), { seg: 6, ref: [x * 0.25, 0.1, -1], capStart: 'round', capEnd: 'flat' });
  }
}

// ------------------------------------------------------------------ 핏줄: 범·여우·도깨비·용의 귀와 뿔, 꼬리
// 모자를 쓰면 귀와 뿔이 모자를 뚫고 나온 듯 옮겨 앉는다: [옆으로 x 배, 최소 x, 위로 +y]
const HAT_LIFT = { gat: [1, 0.98, 0], paeraengi: [1, 1.02, -0.06], jeonrip: [1, 1.12, -0.12], gokkal: [1, 1.12, -0.3], straw: [1, 0.66, 0.42], helmet: [1, 0.6, 0.3], helm: [1, 0.62, 0.34], cap: [1, 0.6, 0.26], brim: [1, 0.62, 0.5] };
export function addKin(B, s, d, hc, ctx) {
  const R = d.headR, t = s.kin, hat = HAT_LIFT[s.cover === 'helm' ? 'helm' : s.cover ? (s.brim ? 'brim' : 'cap') : s.hat];
  const base = { tiger: 0.5, fox: 0.5, dokkaebi: 0.36, dragon: 0.42 }[t], P = (x, y, z) => [hc[0] + (x + (hat && base < hat[1] ? Math.sign(x) * (hat[1] - base) * (t === 'dokkaebi' ? 0 : 1) : 0)) * R, hc[1] + (y + (hat ? hat[2] : 0)) * R, hc[2] + (z + (hat && t === 'dokkaebi' ? 0.1 : 0)) * R];
  const horn = (pts, r0, r1, c0, c1, o = {}) => B.sweep(Array.from({ length: 9 }, (_, i) => { const u = i / 8, p = through(pts, u); return { p: P(...p), r: R * lerp(r0, r1, Math.pow(u, 0.85)) * (o.ring && i % 2 ? 1.12 : 1), col: mix(c0, c1, u) }; }), { seg: 9, bone: 'head', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
  // 짐승 귀: 앞이 오목한 잎 모양. 안쪽 털은 밝은 색
  const ear = (x, w, h, c, tip, inner, lean) => {
    const pts = [[x * 0.5, 0.72, 0.02], [x * (0.62 + lean * 0.3), 0.72 + h * 0.5, 0.0], [x * (0.62 + lean), 0.72 + h, -0.06]];
    B.sweep(Array.from({ length: 9 }, (_, i) => { const u = i / 8, q = tip.round ? Math.sqrt(Math.max(0, 1 - Math.pow(u, 2.6))) : Math.pow(1 - u, 0.72); return { p: P(...through(pts, u)), rx: R * w * (0.05 + 0.95 * q) * (u < 0.2 ? 0.9 + u * 0.5 : 1), rz: R * 0.1 * (0.2 + 0.8 * q), col: u > tip.at ? tip.c : c }; }), { seg: 12, bone: 'head', ref: [0, 0, 1], capStart: 'round', capEnd: 'round', capLen: R * 0.02 });
    B.sweep(Array.from({ length: 7 }, (_, i) => { const u = i / 6, q = tip.round ? Math.sqrt(Math.max(0, 1 - Math.pow(u, 2.6))) : Math.pow(1 - u, 0.75), p = through(pts, u * 0.8 + 0.06); return { p: P(p[0], p[1], p[2] + 0.075), rx: R * w * 0.64 * (0.04 + 0.96 * q), rz: R * 0.045 * (0.2 + 0.8 * q), col: mix(inner, '#ffffff', u * 0.2) }; }), { seg: 10, bone: 'head', ref: [0, 0, 1], capStart: 'round', capEnd: 'round', capLen: R * 0.01 });
  };
  for (const x of [1, -1]) {
    if (t === 'tiger') { ear(x, 0.3, 0.62, '#e08a34', { c: '#2a2024', at: 0.72, round: 1 }, '#fbe9dc', 0.12); }
    if (t === 'fox') ear(x, 0.3, 0.98, s.hair, { c: '#5a3a44', at: 0.8 }, '#f3b8c2', 0.16);
    if (t === 'dokkaebi') horn([[x * 0.36, 0.62, 0.72], [x * 0.44, 0.98, 0.9], [x * 0.36, 1.42, 0.82]], 0.13, 0.02, '#7a2e3a', '#ffb46a', { ring: 1 });
    if (t === 'dragon') {
      horn([[x * 0.42, 0.8, 0.2], [x * 0.62, 1.2, 0.02], [x * 0.66, 1.62, -0.34], [x * 0.86, 1.98, -0.52]], 0.1, 0.026, '#35a598', '#fff0b4');
      horn([[x * 0.6, 1.16, 0.04], [x * 0.88, 1.34, 0.16], [x * 1.0, 1.62, 0.12]], 0.066, 0.02, '#66c4aa', '#fff0b4');
      horn([[x * 0.66, 1.52, -0.24], [x * 0.5, 1.8, -0.2], [x * 0.5, 2.06, -0.3]], 0.054, 0.018, '#a2dcb0', '#fff0b4');
    }
  }
  // 꼬리(본 사슬 tail)
  const o = ctx.rig.index.tailA != null && ctx.rig.world[ctx.rig.index.tailA];
  if (!o) return;
  const fox = t === 'fox', dirs = TAIL[t].dirs, seg = TAIL[t].seg, pts = [[o.x, o.y, o.z]];
  for (const v of dirs) { const l = Math.hypot(...v), q = pts[pts.length - 1]; pts.push([q[0] + v[0] / l * seg, q[1] + v[1] / l * seg, q[2] + v[2] / l * seg]); }
  const N = fox ? 15 : 19;
  B.sweep(Array.from({ length: N }, (_, i) => { const u = i / (N - 1), f = u * dirs.length, a = Math.min(dirs.length - 1, Math.floor(f)), b = f - a, n0 = 'tail' + 'ABC'[a], w = b > 0.7 && a < 2 ? { [n0]: 1 - (b - 0.7) / 0.6, ['tail' + 'ABC'[a + 1]]: (b - 0.7) / 0.6 } : b < 0.3 && a > 0 ? { ['tail' + 'ABC'[a - 1]]: 0.5 - b / 0.6, [n0]: 0.5 + b / 0.6 } : { [n0]: 1 };
    const r = fox ? 0.022 + 0.088 * Math.pow(Math.sin(PI * Math.pow(u, 0.72)), 0.9) * (1 - 0.1 * u) : 0.026 - 0.004 * u, c = fox ? (u > 0.72 ? (s.hairdo.tip || '#ffffff') : mix(s.hair, '#ffffff', 0.05)) : u > 0.86 || i % 4 > 1 ? '#2a2024' : '#e08a34';
    return { p: through(pts, u), r: r * (i === N - 1 ? 0.3 : 1), col: c, w }; }), { seg: 12, ref: [1, 0, 0], capStart: 'round', capEnd: 'round', shape: fox ? (a, i) => 1 + 0.07 * Math.sin(a * 6 + i * 1.7) : null });
}
const TAIL = { tiger: { seg: 0.24, dirs: [[0.12, -0.75, -0.65], [0.3, -0.1, -0.95], [0.5, 0.85, -0.3]] }, fox: { seg: 0.24, dirs: [[0.2, -0.35, -0.9], [0.45, 0.35, -0.8], [0.35, 1, -0.05]] } };
export function tailRig(kind) {
  const T = TAIL[kind];
  if (!T) return null;
  return () => { const u = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, [a, b, c] = T.dirs.map(u), g = T.seg; return { bones: [['tailA', 'hips', 0, 0.045, -0.1], ['tailB', 'tailA', a[0] * g, a[1] * g, a[2] * g], ['tailC', 'tailB', b[0] * g, b[1] * g, b[2] * g]], dangles: [a, b, c].map((v, i) => ({ name: 'tail' + 'ABC'[i], rest: v, grav: 0.1, hold: 1.5, drag: 0.08, k: 60, damp: 6, max: 0.8, sway: 0.1 })) }; };
}

// 머리카락에 든 꼭짓점마다 올이 흐르는 쪽(뿌리 쪽을 봄)을 심는다. 윤기가 이 방향을 따라 흐른다(util.js 의 HAIR_SPEC)
export function combFlow(g) {
  const P = g.attributes.position.array, U = g.attributes.uv.array, I = g.index?.array, n = P.length / 3, T = new Float32Array(n * 3), [v0, v1] = HAIR_V, isHair = (i) => U[i * 2 + 1] >= v0 && U[i * 2 + 1] <= v1;
  for (let t = 0, N = I ? I.length : n; t < N; t += 3) {
    const a = I ? I[t] : t, b = I ? I[t + 1] : t + 1, c = I ? I[t + 2] : t + 2; if (!isHair(a) || !isHair(b) || !isHair(c)) continue;
    const x = U[b * 2] - U[a * 2], y = U[b * 2 + 1] - U[a * 2 + 1], z = U[c * 2] - U[a * 2], w = U[c * 2 + 1] - U[a * 2 + 1], s = Math.sign(x * w - z * y); if (!s) continue;
    for (let k = 0; k < 3; k++) { const d = ((P[c * 3 + k] - P[a * 3 + k]) * x - (P[b * 3 + k] - P[a * 3 + k]) * z) * s; T[a * 3 + k] += d; T[b * 3 + k] += d; T[c * 3 + k] += d; }
  }
  const out = new Int8Array(n * 4); for (let i = 0; i < n; i++) { const l = Math.hypot(T[i * 3], T[i * 3 + 1], T[i * 3 + 2]); if (l > 1e-12) for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round((T[i * 3 + k] / l) * 127); }
  g.setAttribute('aHair', new THREE.BufferAttribute(out, 4, true)); return g;
}
