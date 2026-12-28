// 던전마다 다른 짜임에 쓰이는 물건(props.js 에 섞여 들어간다)
//   절터: 눈 감은 돌부처, 향로, 잠든 돌미륵 | 용궁: 수문 바퀴, 물막이, 갈림길 팻말 | 대장간: 발풀무 | 밤의 뱃속: 별등, 어둠의 장막, 별이 고인 샘
// 이름표와 단추 글은 DUN_PROPS, 모습은 dunBuild(props.js 의 도구들)
import * as THREE from 'three';
import { rockBlob } from './propkit.js';
import { hangul } from './hangul.js';
import { starShape } from './miri.js';
import { createMonster } from './monster.js';

const PI = Math.PI, TAU = PI * 2, S = Math.sin, C = Math.cos;
const ST = { a: '#aeb0a2', d: '#7f8076', l: '#d8d6c6', moss: '#7fa35a', wood: '#8a5f42', woodD: '#5f4032', red: '#a5372c', gold: '#e6b84a', iron: '#4a4f5e', ironL: '#7c8498', bronze: '#7a6a42', bronzeL: '#c2a45c' };
export const DUN_PROPS = {
  buddha: { name: '', rad: 2.2, solid: 2.1 },
  incense: { name: '향로', rad: 1, verb: '향 피우기', doing: '향을 피우는 중…', icon: 'hand', solid: 0.6 },
  altar: { name: '잠든 돌미륵', rad: 2, verb: '깨우기', doing: '돌미륵의 이마에 손을 얹는 중…', icon: 'boss', solid: 1.7 },
  wheel: { name: '수문 바퀴', rad: 1.1, verb: '돌리기', doing: '바퀴를 돌리는 중…', icon: 'hand', solid: 0.6 },
  dam: { name: '물막이', rad: 1.1, verb: '내리기', doing: '물막이를 내리는 중…', icon: 'water', solid: 0.5 },
  signpost: { name: '', rad: 1, verb: '이 길로 가기', doing: '길을 정하는 중…', icon: 'scroll', solid: 0.4 },
  bellows: { name: '발풀무', rad: 1.6, verb: '밟기', doing: '풀무를 밟는 중…', icon: 'hand', solid: 1.1 },
  starlamp: { name: '', rad: 1, solid: 0.45 },
  veil: { name: '', rad: 1 },
  starspring: { name: '별이 고인 샘', rad: 1.4, verb: '마시기', doing: '별빛을 떠 마시는 중…', icon: 'water', solid: 1 },
};
// 글자를 새긴다: 가운데 (x, y, z), 한 글자의 너비 k
const carve = (G, word, x, y, z, k, col, d = 0.02) => hangul(word).forEach((segs, c, l) => { const x0 = x + (c - (l.length - 1) / 2) * k * 2.5; for (const [a, b, e, f] of segs) G.box(Math.hypot((e - a) * k, (f - b) * k * 1.15) + k * 0.2, k * 0.24, d, col, { pos: [x0 + ((a + e) * k) / 2, y + ((b + f) * k * 1.15) / 2, z], rot: [0, 0, Math.atan2((f - b) * k * 1.15, (e - a) * k)] }); });

export function dunBuild({ part, halo, burst, near }) {
  const drop = (...ms) => () => { for (const m of ms) { m.geometry.dispose(); m.material.dispose(); } };
  // 바퀴처럼 둥근 나무 테
  const ring = (B, r, t, col, o) => B.add(new THREE.TorusGeometry(r, t, 7, 30), col, o);
  return {
    // ---- 노래하는 돌부처: 연꽃 자리에 앉아 눈을 감았다 뜬다
    buddha() {
      const g = part('buddha', (B, G) => {
        // 연꽃 자리: 두 겹의 꽃잎
        B.cyl(2.3, 2.5, 0.36, 24, ST.d, { pos: [0, 0.18, 0] }); B.cyl(1.7, 2.05, 0.5, 24, ST.a, { pos: [0, 0.6, 0] });
        for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; B.orb(0.42, ST.l, { pos: [S(a) * 1.92, 0.52, C(a) * 1.92], scale: [0.86, 1.05, 0.42], rot: [0.42, a, 0], order: 'YXZ', color2: ST.a }, 10, 7); const b = a + PI / 16; B.orb(0.42, '#c8c8b8', { pos: [S(b) * 1.86, 0.98, C(b) * 1.86], scale: [0.86, 1.1, 0.4], rot: [-0.3, b, 0], order: 'YXZ', color2: ST.l }, 10, 7); }
        B.cyl(1.9, 1.76, 0.22, 24, ST.l, { pos: [0, 1.22, 0] });
        // 책상다리와 무릎을 덮은 옷자락
        B.orb(1, ST.a, { pos: [0, 1.62, 0.16], scale: [1.72, 0.46, 1.16], color2: ST.l }, 22, 11); for (const s of [1, -1]) B.orb(0.62, ST.a, { pos: [s * 1.24, 1.62, 0.38], scale: [1.08, 0.66, 1.0], color2: ST.l }, 16, 10);
        for (let i = 0; i < 5; i++) { const w = 1.36 - i * 0.2; B.sweep(Array.from({ length: 11 }, (_, j) => { const u = j / 10 - 0.5; return { p: [u * 2 * w, 1.8 - Math.abs(u) * 0.42 - i * 0.075, 0.86 + i * 0.09 + C(u * PI) * 0.2], r: 0.042, col: '#8e9084' }; }), { seg: 5, capStart: 'round', capEnd: 'round' }); }
        // 몸통: 어깨가 넓고 허리가 잘록하다
        B.lathe([[0.02, 1.6], [0.86, 1.62], [0.8, 2.0], [0.84, 2.4], [1.02, 2.86], [1.06, 3.16], [0.8, 3.42], [0.42, 3.56], [0.36, 3.72], [0.02, 3.74]], 22, ST.a, { scale: [1, 1, 0.72], pos: [0, 0, 0.02] });
        // 비스듬히 걸친 옷의 주름
        for (let i = 0; i < 7; i++) B.sweep(Array.from({ length: 12 }, (_, j) => { const u = j / 11, x = -0.98 + u * 1.78 - i * 0.02, y = 3.3 - u * (0.9 + i * 0.17) - i * 0.07, q = Math.max(0.05, 1 - (x / 1.12) ** 2); return { p: [x, y, 0.06 + Math.sqrt(q) * 0.77 * (0.94 + (y - 2) * 0.045)], r: 0.045 * (0.6 + S(u * PI) * 0.6), col: i % 2 ? '#97998c' : '#c4c5b6' }; }), { seg: 5, capStart: 'round', capEnd: 'round' });
        // 팔과 무릎 위에 포갠 손
        for (const s of [1, -1]) { B.sweep([[1.0, 3.14, 0, 0.34], [1.22, 2.7, 0.06, 0.31], [1.24, 2.24, 0.22, 0.28], [0.94, 1.98, 0.62, 0.24], [0.46, 1.96, 0.94, 0.18]].map(([x, y, z, r], i) => ({ p: [s * x, y, z], r, col: s < 0 ? ['#a2a497', ST.a, ST.a, ST.a, ST.l][i] : [ST.l, ST.l, ST.a, ST.l, ST.l][i] })), { seg: 11, capStart: 'round', capEnd: 'round' }); B.orb(0.27, ST.l, { pos: [s * 0.2, 1.98 + (s > 0 ? 0.08 : 0), 1.02], scale: [1.25, 0.4, 0.8] }, 12, 7); B.tube([s * 0.3, 2.06, 1.0], [s * 0.05, 2.28, 1.02], 0.06, 0.045, 6, ST.l); }
        // 머리: 도톰한 볼, 긴 귀, 소라 같은 머리카락
        B.orb(0.72, ST.l, { pos: [0, 4.26, 0.04], scale: [0.95, 1.12, 0.98], color2: '#e6e4d6' }, 24, 16); B.orb(0.42, ST.l, { pos: [0, 3.86, 0.26], scale: [1.1, 0.6, 0.8] }, 14, 8);
        for (const s of [1, -1]) { B.orb(0.24, ST.l, { pos: [s * 0.7, 4.18, -0.04], scale: [0.34, 1.7, 0.72] }, 10, 9); B.orb(0.12, ST.a, { pos: [s * 0.72, 3.78, 0], scale: [0.6, 1.1, 0.8] }, 8, 6); B.orb(0.26, '#dedccc', { pos: [s * 0.32, 4.02, 0.5], scale: [0.9, 0.8, 0.5] }, 12, 8); B.sweep([[0.08, 4.5, 0.735], [0.2, 4.57, 0.7], [0.36, 4.55, 0.63], [0.5, 4.44, 0.5]].map(([x, y, z], i) => ({ p: [s * x, y, z], r: [0.028, 0.034, 0.03, 0.016][i], col: '#8a8c80' })), { seg: 5, capStart: 'round', capEnd: 'round' }); }
        B.sweep([[0, 4.5, 0.72, 0.04], [0, 4.32, 0.8, 0.055], [0, 4.16, 0.86, 0.085]].map(([x, y, z, r]) => ({ p: [x, y, z], r, col: ST.l })), { seg: 7, capStart: 'round', capEnd: 'round' }); for (const s of [1, -1]) B.orb(0.055, ST.l, { pos: [s * 0.075, 4.15, 0.8] }, 7, 5);
        B.sweep([[-0.19, 3.99, 0.7], [-0.07, 3.955, 0.76], [0.07, 3.955, 0.76], [0.19, 3.99, 0.7]].map((p, i) => ({ p, r: [0.014, 0.034, 0.034, 0.014][i], col: '#9c8a7c' })), { seg: 6, capStart: 'round', capEnd: 'round' });
        for (let k = 0; k < 7; k++) { const y = 4.52 + k * 0.105, r = 0.71 * Math.sqrt(Math.max(0.02, 1 - ((y - 4.3) / 0.86) ** 2)), n = Math.max(1, Math.round(r * 18)); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + (k % 2) * 0.13; if (C(a) > 0.45 && k < 2) continue; B.orb(0.106, k % 2 ? '#76786e' : '#6c6e65', { pos: [S(a) * r, y, C(a) * r - 0.02] }, 6, 5); } }
        B.orb(0.3, '#6c6e65', { pos: [0, 5.2, -0.06], scale: [1, 0.85, 1] }, 12, 8); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; B.orb(0.08, '#7c7e73', { pos: [S(a) * 0.25, 5.22 + (i % 2) * 0.11, C(a) * 0.25 - 0.06] }, 6, 5); }
        G.orb(0.055, '#ffe6a0', { pos: [0, 4.66, 0.68] }, 9, 7);
        // 등 뒤의 둥근 빛무리 돌
        B.add(new THREE.CylinderGeometry(1.42, 1.42, 0.14, 40).rotateX(PI / 2), '#97998c', { pos: [0, 4.3, -0.72] }); ring(B, 1.42, 0.09, ST.l, { pos: [0, 4.3, -0.7] }); ring(B, 1.0, 0.045, ST.gold, { pos: [0, 4.3, -0.64] }); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; B.orb(0.14, i % 2 ? '#c2a45c' : ST.l, { pos: [S(a) * 1.2, 4.3 + C(a) * 1.2, -0.64], scale: [0.6, 1.25, 0.4], rot: [0, 0, -a] }, 8, 5); }
        B.box(1.0, 2.9, 0.2, ST.d, { pos: [0, 2.7, -0.78] });
        for (const [x, y, z, r] of [[-1.3, 1.92, 0.5, 0.3], [0.98, 3.36, -0.2, 0.3], [-0.5, 5.06, -0.3, 0.22], [1.45, 1.3, -0.7, 0.3], [-1.35, 0.34, 1.72, 0.3]]) B.orb(r, ST.moss, { pos: [x, y, z], scale: [1.2, 0.34, 1.0] }, 12, 6);
      });
      const shut = part('buddha:shut', (B) => { for (const s of [1, -1]) B.sweep([[0.13, 4.29, 0.72], [0.23, 4.245, 0.7], [0.35, 4.25, 0.64], [0.46, 4.31, 0.55]].map(([x, y, z], i) => ({ p: [s * x, y, z], r: [0.012, 0.022, 0.024, 0.012][i], col: '#55574e' })), { seg: 5, capStart: 'round', capEnd: 'round' }); }, false);
      const open = part('buddha:open', (B, G) => { for (const s of [1, -1]) { G.orb(0.135, '#ff9a2e', { pos: [s * 0.295, 4.3, 0.615], scale: [1.25, 0.72, 0.62], rot: [0, s * 0.42, 0] }, 14, 9); G.orb(0.062, '#fff6c8', { pos: [s * 0.31, 4.3, 0.7], scale: [0.8, 1.05, 0.5], rot: [0, s * 0.42, 0] }, 9, 7); } }, false);
      const h = halo(4.4, '#ffd27a', 0.3), glare = [1, -1].map((s) => { const q = halo(0.9, '#ff8a2a', 0); q.rotation.x = 0; q.position.set(s * 0.3, 4.3, 0.82); return q; }); open.visible = false; g.add(shut, open, h, ...glare); let k = 0, want = 0, t = 0;
      return { group: g, height: 5.6, update(dt) { t += dt; k += (want - k) * Math.min(1, dt * 9); shut.visible = k < 0.5; open.visible = k >= 0.5; h.material.color.set(want ? '#ff4a2a' : '#ffd27a'); h.material.opacity = 0.26 + 0.08 * S(t * 1.6) + k * 0.4; for (const q of glare) { q.material.opacity = k * (0.8 + 0.15 * S(t * 18)); q.scale.setScalar(0.6 + k * 0.7); } },
        setState(s, now) { want = s ? 1 : 0; if (now) k = want; }, dispose: drop(h, ...glare) };
    },
    // ---- 향로: 세 발 달린 놋그릇
    incense() {
      const g = part('incense', (B, G) => {
        B.cyl(0.62, 0.7, 0.16, 8, ST.d, { pos: [0, 0.08, 0] }); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; B.sweep([[0.42, 0.16, 0.07], [0.5, 0.34, 0.075], [0.4, 0.56, 0.1]].map(([r, y, w]) => ({ p: [S(a) * r, y, C(a) * r], r: w, col: ST.bronze })), { seg: 7, capStart: 'round', capEnd: 'round' }); }
        B.lathe([[0.02, 0.46], [0.36, 0.5], [0.53, 0.7], [0.55, 0.92], [0.46, 1.04], [0.54, 1.12], [0.5, 1.16], [0.4, 1.06], [0.02, 1.02]], 22, ST.bronze, { color2: ST.bronzeL }); ring(B, 0.55, 0.03, ST.bronzeL, { pos: [0, 0.86, 0], rot: [PI / 2, 0, 0] });
        for (const s of [1, -1]) B.add(new THREE.TorusGeometry(0.17, 0.045, 6, 14, PI), ST.bronzeL, { pos: [s * 0.5, 1.12, 0], rot: [0, PI / 2, 0] });
        for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; B.orb(0.05, ST.bronzeL, { pos: [S(a) * 0.545, 0.72, C(a) * 0.545] }, 6, 4); } B.orb(0.42, '#cfc8b8', { pos: [0, 1.03, 0], scale: [1, 0.18, 1] }, 14, 5);
        for (const [x, z, r] of [[0, 0, 0], [0.13, 0.05, 0.1], [-0.12, 0.07, -0.1]]) B.cyl(0.016, 0.016, 0.62, 5, '#c8623e', { pos: [x, 1.36, z], rot: [0, 0, -r] });
        void G;
      });
      const tips = part('incense:lit', (B, G) => { for (const [x, z] of [[0, 0], [0.16, 0.05], [-0.15, 0.07]]) G.orb(0.042, '#ff7a3a', { pos: [x, 1.68, z] }, 7, 5); }, false), h = halo(2.4, '#ffcf7a', 0.4); tips.visible = false; g.add(tips, h); let on = 0, t = Math.random() * 5, tick = 0, G0 = null, E = null;
      return { group: g, height: 1.9, update(dt) { t += dt; h.material.opacity = on ? 0.62 : 0.3 + 0.16 * S(t * 3); if (on && G0 && (tick -= dt) < 0) { tick = 0.3; G0.fx.smoke(E.x, E.y + 1.8, E.z, { n: 1, size: 0.34, color: '#e8e4f0' }); } }, setState(s, now, game, ent) { G0 = game; E = ent; if (!now && s && !on && near(game, ent, 40)) { game.sfx.play('ignite'); burst(game, ent, 1.7, '#ffcf7a', 14); game.fx.ring(ent.x, ent.z, { rad: 4, color: '#ffe0a0', life: 0.8 }); } on = s; tips.visible = !!s; }, dispose: drop(h) };
    },
    // ---- 잠든 돌미륵: 우두머리와 같은 몸이 눈을 감고 이끼를 쓴 채 앉아 있다. 1 이면 깨어난다
    altar() {
      const m = createMonster('mireuk'), g = new THREE.Group(), body = new THREE.Group(); body.add(m.group); g.add(body); m.group.scale.multiplyScalar(0.86); m.update?.(0.3);
      g.add(part('altar', (B, G) => {
        B.cyl(2.2, 2.4, 0.18, 28, ST.d, { pos: [0, 0.05, 0] }); ring(B, 1.95, 0.05, ST.l, { pos: [0, 0.15, 0], rot: [PI / 2, 0, 0] });
        for (let i = 0; i < 7; i++) { const a = -0.9 + (i / 6) * 1.8; B.cyl(0.05, 0.06, 0.2 + (i % 3) * 0.08, 7, '#f4ead2', { pos: [S(a) * 2.05, 0.26, C(a) * 2.05] }); G.orb(0.045, '#ffb84a', { pos: [S(a) * 2.05, 0.44 + (i % 3) * 0.05, C(a) * 2.05], scale: [0.8, 1.5, 0.8] }, 6, 5); }
        for (let i = 0; i < 10; i++) { const a = i * 2.4; rockBlob(B, { p: [S(a) * 2.3, 0.1, C(a) * 2.3], r: 0.16 + (i % 3) * 0.07, seed: i, detail: 0 }); }
      }));
      const h = halo(4, '#ffcf6a', 0.2); g.add(h); let t = 0, on = 0, u = false, wake = 0, G0 = null, E = null, tick = 0;
      return { group: g, height: (m.height || 3) * 0.86, setOutline(v) { m.setOutline?.(v); }, update(dt) {
        t += dt; h.material.opacity = u ? 0.5 + 0.2 * S(t * 3) : 0.12; if (!on) { m.update?.(dt * 0.12); return; }
        wake += dt; m.update?.(dt); body.position.x = S(t * 70) * 0.05 * Math.max(0, 1 - wake / 2.4); if (G0 && (tick -= dt) < 0) { tick = 0.16; G0.fx.dust(E.x + S(t * 9) * 1.4, E.y + 1.4 + (t * 3) % 2, E.z + C(t * 7) * 1.4, { n: 2, size: 0.6 }); }
      }, setState(s, now, game, ent) { G0 = game; E = ent; u = !!ent?.usable && !s; if (s && !on && !now) { m.play?.('roar', 1.6); if (near(game, ent, 50)) { game.sfx.play('roar'); game.cam.addShake(0.5); } } on = s; }, dispose() { h.geometry.dispose(); h.material.dispose(); m.dispose?.(); } };
    },
    // ---- 수문 바퀴: 돌리면 두 바퀴 돌고 멎는다
    wheel() {
      const g = part('wheel', (B, G) => {
        rockBlob(B, { p: [0, 0.18, -0.3], r: 0.86, s: [1.1, 0.42, 0.8], seed: 6, c0: '#4a7284', c1: '#a4cccc' }); B.box(0.62, 1.5, 0.42, '#c9dcd4', { pos: [0, 0.92, -0.5], color2: '#eef6ee' }); B.box(0.86, 0.2, 0.62, ST.gold, { pos: [0, 1.72, -0.5] }); B.cyl(0.13, 0.13, 0.6, 12, ST.iron, { pos: [0, 1.24, -0.12], rot: [PI / 2, 0, 0] });
        for (const s of [1, -1]) B.tube([s * 0.3, 0.2, -0.5], [s * 0.72, 1.0, -0.62], 0.09, 0.045, 7, s > 0 ? '#ff8a80' : '#e8707a'); void G;
      });
      const w = new THREE.Group(); w.position.set(0, 1.24, 0.16);
      w.add(part('wheel:rim', (B, G) => { ring(B, 0.74, 0.085, ST.woodD, {}); ring(B, 0.74, 0.04, ST.gold, { pos: [0, 0, 0.07] }); B.cyl(0.2, 0.2, 0.18, 14, ST.gold, { rot: [PI / 2, 0, 0] }); G.orb(0.1, '#9af2ff', { pos: [0, 0, 0.1] }, 10, 7); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; B.tube([S(a) * 0.16, C(a) * 0.16, 0], [S(a) * 0.72, C(a) * 0.72, 0], 0.05, 0.045, 6, ST.wood); B.tube([S(a) * 0.76, C(a) * 0.76, 0], [S(a) * 0.98, C(a) * 0.98, 0], 0.045, 0.06, 7, ST.red); } }));
      const h = halo(2.2, '#6ae4ff', 0.4); g.add(w, h); let a = 0, want = 0, t = 0, done = 0;
      return { group: g, height: 2.3, update(dt) { t += dt; a += (want - a) * Math.min(1, dt * 2.2); w.rotation.z = -a; h.material.opacity = done ? 0.12 : 0.44 + 0.2 * S(t * 4); }, setState(s, now, game, ent) { done = s; want = s ? TAU * 1.5 : 0; if (now) a = want; else if (s && near(game, ent, 40)) { game.sfx.play('gate'); game.fx.splash?.(ent.x, ent.z, { size: 1.2 }); burst(game, ent, 1.4, '#8aeaff', 14); } }, dispose: drop(h) };
    },
    // ---- 물막이: 틀에 매달린 널문. 줄을 풀면 내려앉는다
    dam() {
      const g = part('dam', (B) => { for (const s of [1, -1]) { B.box(0.24, 3.0, 0.3, ST.red, { pos: [s * 0.92, 1.5, -0.3] }); B.box(0.44, 0.22, 0.5, ST.d, { pos: [s * 0.92, 0.11, -0.3] }); B.box(0.34, 0.14, 0.4, ST.gold, { pos: [s * 0.92, 3.04, -0.3] }); } B.cyl(0.11, 0.11, 2.1, 9, ST.woodD, { pos: [0, 2.78, -0.3], rot: [0, 0, PI / 2] }); for (const x of [-0.5, 0.5]) ring(B, 0.17, 0.045, '#e4cc88', { pos: [x, 2.78, -0.3], rot: [0, PI / 2, 0] }); });
      const door = part('dam:door', (B, G) => { for (let i = 0; i < 5; i++) B.box(1.56, 0.27, 0.14, i % 2 ? ST.wood : '#9a6e4c', { pos: [0, 0.15 + i * 0.28, -0.3] }); for (const x of [-0.56, 0.56]) { B.box(0.12, 1.42, 0.2, ST.iron, { pos: [x, 0.71, -0.3] }); B.cyl(0.02, 0.02, 1.3, 5, '#e4cc88', { pos: [x * 0.9, 2.05, -0.3] }); } G.box(0.5, 0.06, 0.02, '#8aeaff', { pos: [0, 0.72, -0.21] }); G.box(0.06, 0.4, 0.02, '#8aeaff', { pos: [0, 0.72, -0.21] }); });
      const arm = part('dam:arm', (B) => { B.cyl(0.05, 0.06, 0.95, 7, ST.woodD, { pos: [0, 0.45, 0] }); B.orb(0.12, ST.red, { pos: [0, 0.95, 0] }, 9, 7); }); arm.position.set(1.12, 1.1, -0.1);
      const h = halo(2, '#6ae4ff', 0.4); g.add(door, arm, h); let y = 1.25, want = 1.25, t = 0;
      return { group: g, height: 3.2, update(dt) { t += dt; y += (want - y) * Math.min(1, dt * 7); door.position.y = y; arm.rotation.z = -0.7 + y * 1.1; h.material.opacity = want ? 0.44 + 0.2 * S(t * 4) : 0.1; }, setState(s, now, game, ent) { want = s ? 0 : 1.25; if (now) y = want; else if (s && near(game, ent, 40)) { game.sfx.play('gate'); game.sfx.play('splash'); game.cam.addShake(0.3); game.fx.dust(ent.x, ent.y, ent.z, { n: 8 }); } }, dispose: drop(h) };
    },
    // ---- 갈림길 팻말: 0 조개밭, 1 물종
    signpost() {
      const one = (j) => part('signpost:' + j, (B, G) => {
        rockBlob(B, { p: [0, 0.12, 0], r: 0.5, s: [1.1, 0.4, 1], seed: 3 + j, c0: '#4a7284', c1: '#a4cccc' }); B.cyl(0.09, 0.11, 2.5, 8, ST.woodD, { pos: [0, 1.25, 0] }); B.box(1.9, 0.82, 0.12, '#a47a54', { pos: [0, 2.05, 0.08], color2: '#c49a6c' }); for (const y of [1.6, 2.5]) B.box(2.0, 0.09, 0.18, ST.gold, { pos: [0, y, 0.08] });
        carve(G, j ? '물종' : '조개', -0.24, 2.05, 0.15, 0.17, '#fff2c0');
        if (j) { B.lathe([[0, 0.26], [0.1, 0.22], [0.17, 0.02], [0.23, -0.2], [0.2, -0.2], [0, 0.1]].reverse(), 12, '#4fb8a4', { pos: [0.64, 2.05, 0.24] }); G.orb(0.04, '#bff6ff', { pos: [0.64, 1.82, 0.24] }, 7, 5); } else { for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.1; B.orb(0.12, i % 2 ? '#c8b4dc' : '#8f7fac', { pos: [0.64 + S(a) * 0.15, 2.0 + C(a) * 0.12, 0.2], scale: [0.45, 1.3, 0.6], rot: [0, 0, -a] }, 7, 5); } G.orb(0.06, '#fff4ff', { pos: [0.64, 1.88, 0.28] }, 8, 6); }
        B.orb(0.16, '#ff8a80', { pos: [0, 2.62, 0.04], scale: [1, 0.8, 1] }, 9, 6);
      });
      const g = new THREE.Group(), A = [one(0), one(1)], h = halo(2.2, '#8aeaff', 0.45); g.add(...A, h); let t = 0; const show = (s) => A.forEach((m, i) => { m.visible = i === (s ? 1 : 0); }); show(0);
      return { group: g, height: 2.8, update(dt) { t += dt; h.material.opacity = 0.42 + 0.18 * S(t * 3); }, setState(s) { show(s); }, dispose: drop(h) };
    },
    // ---- 발풀무: 널을 밟으면 가죽 주머니 둘이 번갈아 숨을 뿜는다. 1 식는 중
    bellows() {
      const g = part('bellows', (B, G) => {
        B.box(3.2, 0.34, 1.9, '#6a5a56', { pos: [0, 0.17, 0] }); for (const x of [-1.5, 1.5]) B.box(0.22, 0.5, 2.0, ST.iron, { pos: [x, 0.25, 0] }); B.box(0.34, 1.0, 1.5, ST.woodD, { pos: [0, 0.72, 0] }); B.cyl(0.09, 0.09, 1.9, 9, ST.ironL, { pos: [0, 1.24, 0], rot: [PI / 2, 0, 0] });
        for (const s of [1, -1]) { B.box(0.16, 2.5, 0.16, ST.wood, { pos: [0, 1.5, s * 1.02] }); } B.cyl(0.075, 0.075, 2.3, 8, ST.wood, { pos: [0, 2.7, 0], rot: [PI / 2, 0, 0] }); for (const z of [-0.4, 0.4]) { B.cyl(0.018, 0.018, 0.7, 5, '#e4cc88', { pos: [0, 2.38, z] }); ring(B, 0.1, 0.025, ST.gold, { pos: [0, 1.96, z] }); }
        B.tube([0, 0.3, 0.9], [0, 0.42, 1.9], 0.24, 0.15, 10, ST.iron); G.cyl(0.11, 0.11, 0.05, 10, '#ff8a3a', { pos: [0, 0.42, 1.92], rot: [PI / 2, 0, 0] });
      });
      const board = part('bellows:board', (B) => { B.box(3.0, 0.13, 1.1, ST.wood, { pos: [0, 0.06, 0], color2: '#a87a54' }); for (const s of [1, -1]) { B.box(0.8, 0.07, 0.94, ST.red, { pos: [s * 0.96, 0.15, 0] }); for (const z of [-0.3, 0, 0.3]) B.box(0.7, 0.04, 0.07, ST.gold, { pos: [s * 0.96, 0.2, z] }); } }); board.position.y = 1.26;
      const bag = () => { const o = part('bellows:bag', (B) => { for (let i = 0; i < 5; i++) { B.cyl(0.52, 0.52, 0.06, 16, '#5a3226', { pos: [0, 0.08 + i * 0.19, 0], scale: [1.05, 1, 0.86] }); B.orb(0.56, i % 2 ? '#a5603c' : '#96532f', { pos: [0, 0.17 + i * 0.19, 0], scale: [1.08, 0.2, 0.9] }, 16, 5); } }); return o; }, L = bag(), R = bag(); L.position.set(-0.96, 0.32, 0); R.position.set(0.96, 0.32, 0);
      const h = halo(2.6, '#ff9a4a', 0.4); g.add(board, L, R, h); let t = 0, pump = 0, off = 0, G0 = null, E = null, tick = 0;
      return { group: g, height: 2.9, update(dt) { t += dt; pump = Math.max(0, pump - dt); const a = pump > 0 ? S(t * 7) * 0.2 : off ? 0.02 : S(t * 1.3) * 0.03; board.rotation.z = a; L.scale.y = Math.max(0.3, 0.9 - S(a) * -2.0); R.scale.y = Math.max(0.3, 0.9 - S(a) * 2.0); h.material.opacity = off ? 0.1 : 0.42 + 0.2 * S(t * 4); if (pump > 0 && G0 && (tick -= dt) < 0) { tick = 0.12; const r = E.r || 0; G0.fx.flames?.(E.x + S(r) * 2.2, E.y + 0.4, E.z + C(r) * 2.2, { n: 2, rad: 0.2, size: 0.5, speed: 3 }); } },
        setState(s, now, game, ent) { G0 = game; E = ent; if (!now && s && !off) { pump = 1.8; if (near(game, ent, 40)) { game.sfx.play('gale'); game.cam.addShake(0.12); } } off = s; }, dispose: drop(h) };
    },
    // ---- 별등: 꺼진 것은 보랏빛 실눈처럼 깜빡이고, 켜지면 방 하나를 금빛으로 채운다
    starlamp() {
      const g = part('starlamp', (B) => {
        for (let i = 0; i < 3; i++) B.cyl(0.62 - i * 0.14, 0.7 - i * 0.14, 0.16, 6, ['#3a3558', '#4c4672', '#5f5890'][i], { pos: [0, 0.08 + i * 0.16, 0], rot: [0, i * 0.3, 0] });
        B.sweep([[0, 0.4, 0, 0.085], [0, 1.6, 0, 0.07], [0, 2.7, 0, 0.062], [0.12, 3.25, 0, 0.055], [0.42, 3.52, 0, 0.05], [0.74, 3.42, 0, 0.042], [0.84, 3.2, 0, 0.034]].map(([x, y, z, r]) => ({ p: [x, y, z], r, col: '#8f88c4' })), { seg: 8, capEnd: 'round' });
        for (const y of [1.0, 2.1]) B.orb(0.12, '#c9c2f0', { pos: [0, y, 0], scale: [1, 0.55, 1] }, 9, 6); B.sweep([[0, 2.7, 0, 0.04], [-0.24, 2.95, 0, 0.032], [-0.3, 3.2, 0, 0.02]].map(([x, y, z, r]) => ({ p: [x, y, z], r, col: '#8f88c4' })), { seg: 6, capEnd: 'round' });
      });
      const hang = new THREE.Group(); hang.position.set(0.84, 3.2, 0); hang.add(part('starlamp:cage', (B) => { B.cyl(0.02, 0.02, 0.3, 5, '#c9c2f0', { pos: [0, -0.12, 0] }); B.cone(0.3, 0.2, 6, '#5f5890', { pos: [0, -0.32, 0] }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; B.sweep([[0.26, -0.4], [0.42, -0.72], [0.22, -1.06]].map(([r, y]) => ({ p: [S(a) * r, y, C(a) * r], r: 0.022, col: '#a59ee0' })), { seg: 5 }); } B.cyl(0.22, 0.12, 0.1, 6, '#5f5890', { pos: [0, -1.1, 0] }); }));
      const off = part('starlamp:off', (B, G) => { G.add(starShape(0.2, 0.1, 0.46, 5, 'lilac'), null, { pos: [0, -0.72, 0] }); }, false), on = part('starlamp:on', (B, G) => { G.add(starShape(0.32, 0.16, 0.46, 5, 'gold'), null, { pos: [0, -0.72, 0] }); }, false); hang.add(off, on);
      const h = halo(13.5, '#ffd98a', 0), aura = halo(2.6, '#ffe6a8', 0); aura.rotation.x = 0; aura.position.set(0.84, 2.5, 0); g.add(hang, h, aura); let k = 0, want = 0, t = Math.random() * 9;
      return { group: g, height: 3.7, update(dt, cam) { t += dt; k += (want - k) * Math.min(1, dt * 2.6); hang.rotation.z = S(t * 1.3) * 0.07; off.visible = k < 0.5; on.visible = k >= 0.5; off.scale.setScalar(0.85 + 0.25 * S(t * 2.2)); on.rotation.y = t * 0.8; h.material.opacity = 0.34 * k; aura.material.opacity = 0.1 + 0.6 * k + 0.05 * S(t * 3); if (cam?.quaternion) aura.quaternion.copy(g.quaternion).invert().multiply(cam.quaternion); },
        setState(s, now, game, ent) { if (!now && s && !want && near(game, ent, 60)) { game.sfx.play('chime'); burst(game, ent, 2.6, '#ffe08a', 26); } want = s ? 1 : 0; if (now) k = want; }, dispose: drop(h, aura) };
    },
    // ---- 어둠의 장막: 막힌 길목에 드리운다
    veil() {
      const g = part('veil', (B) => { for (const s of [1, -1]) { B.sweep([[4.1, -0.3, 0.3, 0.42], [4.0, 1.4, 0.1, 0.32], [3.7, 3.2, -0.1, 0.24], [3.0, 4.7, 0.1, 0.17], [1.9, 5.5, 0, 0.1], [0.9, 5.6, 0.1, 0.03]].map(([x, y, z, r], i) => ({ p: [s * x, y, z], r, col: ['#1c1530', '#2c2248', '#3a2d60', '#4a3a7a', '#5d4a96', '#7a64b8'][i] })), { seg: 8, capEnd: 'round' }); for (const [x, y, a] of [[4.0, 1.7, 0.9], [3.6, 3.4, 1.2]]) B.cone(0.12, 0.7, 6, '#7a64b8', { pos: [s * (x - 0.3), y + 0.1, 0.05], rot: [0, 0, s * a] }); } });
      const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: Math.random() * 20 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float t; varying vec2 v; float h(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
          void main(){ vec2 p = vec2((v.x - 0.5) * 8.0, v.y * 5.6); float w = n(p * vec2(0.9, 0.42) + vec2(n(p + t * 0.2) * 1.2, -t * 0.32)), q = n(p * vec2(2.4, 0.9) + vec2(t * 0.1, -t * 0.7));
          float top = smoothstep(5.5, 4.2, p.y + p.x * p.x * 0.09 + q * 0.7), side = smoothstep(3.9, 3.2, abs(p.x)); vec3 c = mix(vec3(0.035, 0.02, 0.08), vec3(0.24, 0.14, 0.46), smoothstep(0.42, 0.95, w) * 0.8 + q * 0.16); c += vec3(0.42, 0.28, 0.8) * smoothstep(0.075, 0.0, abs(w - 0.6)) * 0.4;
          gl_FragColor = vec4(c, top * mix(0.72, 0.97, w) * mix(0.5, 1.0, side)); }` });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 5.6).translate(0, 2.8, 0), mat); m.renderOrder = 5; g.add(m);
      return { group: g, height: 5.4, update(dt) { mat.uniforms.t.value += dt; }, dispose() { m.geometry.dispose(); mat.dispose(); } };
    },
    // ---- 별이 고인 샘
    starspring() {
      const g = part('starspring', (B) => { for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; rockBlob(B, { p: [S(a) * 1.18, 0.22, C(a) * 1.18], r: 0.36 + (i % 3) * 0.06, s: [1, 0.85, 1], seed: i * 3, detail: 1, c0: '#3a3a64', c1: '#8a88c4' }); } B.cyl(1.1, 1.0, 0.12, 24, '#23224a', { pos: [0, 0.16, 0] }); });
      const lit = part('starspring:lit', (B, G) => { G.cyl(1.0, 1.0, 0.02, 28, '#7a8cff', { pos: [0, 0.3, 0] }); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.18 + (i % 4) * 0.2; G.add(starShape(0.07 + (i % 3) * 0.035, 0.03, 0.46, 4), i % 3 ? '#fff6e0' : '#ffe08a', { pos: [S(a) * r, 0.33, C(a) * r], rot: [-PI / 2, 0, a] }); } }, false);
      const h = halo(3.2, '#9ab0ff', 0.5); g.add(lit, h); let on = 1, t = 0, tick = 0, G0 = null, E = null;
      return { group: g, height: 1.1, update(dt) { t += dt; h.material.opacity = on ? 0.5 + 0.14 * S(t * 2.4) : 0.06; if (on && G0 && (tick -= dt) < 0) { tick = 0.4; G0.fx.glints(E.x, E.y + 0.5, E.z, { color: '#c8d4ff', n: 2, rad: 0.9, life: 1.4, rise: 1.5 }); } }, setState(s, now, game, ent) { G0 = game; E = ent; on = s ? 0 : 1; lit.visible = !!on; if (!now && s && near(game, ent, 40)) { game.sfx.play('boon'); burst(game, ent, 0.6, '#c8d4ff', 24); } }, dispose: drop(h) };
    },
  };
}
