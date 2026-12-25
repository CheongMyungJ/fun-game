// 미리내의 손댈 수 있는 물건(props.js 에 섞여 들어간다): 별 조각, 말하는 떨어진 별, 말하는 고인돌, 글자를 새긴 돌, 실패, 직녀의 베틀, 별돌
// 이름표와 단추 글은 MIRI_PROPS, 모습은 miriBuild(props.js 의 도구들)
import * as THREE from 'three';
import { rockBlob } from './propkit.js';
import { hangul } from './hangul.js';
import { starShape } from './miri.js';

const PI = Math.PI, TAU = PI * 2;
const NAVY = { c0: '#33345e', c1: '#6e73ac' }, STONE = { c0: '#585c7c', c1: '#a9aecb' };
export const MIRI_PROPS = {
  starbit: { name: '떨어진 별 조각', rad: 1.1, verb: '살피기', doing: '별 조각을 살피는 중…', icon: 'hand' },
  talkstar: { name: '떨어진 별', rad: 1.2, verb: '말 걸기', icon: 'scroll', solid: 0.8 },
  talkstone: { name: '말하는 고인돌', rad: 1.5, verb: '말 걸기', icon: 'scroll', solid: 1.3 },
  rubbing: { name: '글자를 새긴 돌', rad: 1.1, verb: '본뜨기', doing: '종이를 대고 먹을 두드리는 중…', icon: 'scroll', solid: 0.6 },
  spool: { name: '은실 실패', rad: 0.9, verb: '챙기기', doing: '실패를 챙기는 중…', icon: 'hand' },
  loom: { name: '베틀', rad: 1.6, solid: 1.3 },
  starstone: { name: '', rad: 1.3 },
  bloom: { name: '검은 꽃', rad: 1.1, verb: '악몽 부르기', doing: '검은 꽃에 손을 대는 중…', icon: 'boss' },
};

// 붓글씨처럼 두꺼운 획으로 글자를 새긴다: 가로 한 줄, 가운데 (x, y, z)
function carve(G, word, x, y, z, k, col, d = 0.014) {
  hangul(word).forEach((segs, c, l) => { const x0 = x + (c - (l.length - 1) / 2) * k * 2.5; for (const [a, b, e, f] of segs) G.box(Math.hypot((e - a) * k, (f - b) * k * 1.15) + k * 0.2, k * 0.24, d, col, { pos: [x0 + ((a + e) * k) / 2, y + ((b + f) * k * 1.15) / 2, z], rot: [0, 0, Math.atan2((f - b) * k * 1.15, (e - a) * k)] }); });
}
// 말하는 물건: 눈빛이 세 가지(0 보통, 1 맞혔다, 2 틀렸다)로 바뀌고, 맞히면 폴짝, 틀리면 부르르 떤다
function talker({ halo, burst, near }, body, eyes, o) {
  const g = new THREE.Group(), top = new THREE.Group(), h = halo(o.halo, o.tone[0], 0.42); top.add(body, ...eyes); g.add(top, h); if (o.base) g.add(o.base);
  let t = Math.random() * 9, s0 = 0, jolt = 0; const show = () => { eyes.forEach((e, i) => { e.visible = i === s0; }); h.material.color.set(o.tone[s0]); }; show();
  return { group: g, height: o.height, update(dt) { t += dt; jolt = Math.max(0, jolt - dt * 1.4); const hop = s0 === 1 ? Math.abs(Math.sin(t * 7)) * 0.2 * Math.min(1, jolt * 2) : 0; top.position.y = hop + (o.bob || 0) * Math.sin(t * 1.5); top.rotation.z = Math.sin(t * 1.2) * o.sway + (s0 === 2 ? Math.sin(t * 38) * 0.06 * jolt : 0); h.material.opacity = 0.36 + 0.14 * Math.sin(t * 2.3); o.tick?.(t, s0, dt); },
    setState(s, now, game, ent) { if (!now && s !== s0 && near(game, ent)) { jolt = 1; if (s === 1) { game.sfx.play('boon'); burst(game, ent, o.height * 0.6, '#ffe08a', 24); } else if (s === 2) { game.sfx.play('roar'); burst(game, ent, o.height * 0.6, '#ff5a6a', 18); game.cam.addShake(0.2); } } s0 = s; show(); }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
}

export const miriBuild = (T) => { const { part, clue, halo, burst, near } = T; return {
  // ---- 검은 꽃: 우두머리가 쓰러진 자리에 핀다. 겹겹의 검은 꽃잎 가장자리가 보랏빛으로 타고, 속에서 붉은 빛이 숨 쉰다
  bloom() {
    const g = new THREE.Group(), petal = (B, a, tilt, len, wid, col, edge, y) => {
      const D = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), P = []; for (let i = 0; i <= 7; i++) { const v = i / 7, t = tilt + v * v * 0.5, r = 0.1 + len * v * Math.cos(t), h = y + len * v * Math.sin(t); P.push({ p: [D.x * r, h, D.z * r], r: Math.max(0.012, wid * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.12)) ** 0.8), col: v > 0.86 ? edge : col, s: 0.2 }); }
      B.sweep(P.map((q) => ({ p: q.p, r: q.r, col: q.col })), { seg: 10, ref: [-D.x * Math.sin(tilt), Math.cos(tilt), -D.z * Math.sin(tilt)], flat: 0.18, capStart: 'round', capEnd: 'round' });
    };
    const ring = [part('bloom:0', (B) => { for (let i = 0; i < 9; i++) petal(B, (i / 9) * TAU, 0.16, 1.25, 0.3, '#0c0916', '#5a2ab0', 0.1); }), part('bloom:1', (B) => { for (let i = 0; i < 7; i++) petal(B, (i / 7) * TAU + 0.3, 0.72, 1.05, 0.28, '#100b1c', '#7a3ad0', 0.16); }), part('bloom:2', (B) => { for (let i = 0; i < 5; i++) petal(B, (i / 5) * TAU, 1.16, 0.8, 0.24, '#180e2a', '#a24af0', 0.2); })];
    const heart = part('bloom:heart', (B, G) => { G.orb(0.2, '#ff4a6a', { pos: [0, 0.5, 0], scale: [1, 1.2, 1] }, 14, 10); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; G.tube([Math.sin(a) * 0.08, 0.5, Math.cos(a) * 0.08], [Math.sin(a) * 0.28, 0.95 + (i % 3) * 0.1, Math.cos(a) * 0.28], 0.016, 0.01, 5, '#ff9ab0'); G.orb(0.045, '#ffd0e0', { pos: [Math.sin(a) * 0.28, 0.97 + (i % 3) * 0.1, Math.cos(a) * 0.28] }, 7, 5); } });
    const root = part('bloom:root', (B) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2, w = 0.4 * Math.sin(i * 2.7); B.sweep([0.2, 0.7, 1.2, 1.7].map((r, j) => ({ p: [Math.sin(a + w * j * 0.3) * r, 0.03, Math.cos(a + w * j * 0.3) * r], r: 0.075 * (1 - j * 0.28), col: j > 1 ? '#5a2a9a' : '#1a1028' })), { seg: 6, capEnd: 'point' }); } }, false);
    const h = halo(3, '#8a3ae0', 0.5); g.add(root, ...ring, heart, h); let t = 0, open = 0, tick = 0, G = null, E = null;
    return { group: g, height: 1.9, update(dt) { t += dt; open = Math.min(1, open + dt * 0.8); const o = 1 - (1 - open) ** 3; ring.forEach((r, i) => { const k = Math.min(1, Math.max(0, o * 1.6 - i * 0.25)); r.scale.set(k * 0.6 + 0.4 * k * k, k * (1 + 0.04 * Math.sin(t * 2 + i)), k * 0.6 + 0.4 * k * k); r.rotation.y = (1 - k) * 2 * (i % 2 ? -1 : 1); }); heart.scale.setScalar(o * (1 + 0.1 * Math.sin(t * 4))); root.scale.set(o, 1, o); h.material.opacity = (0.4 + 0.16 * Math.sin(t * 4)) * o;
      if (G && E && (tick -= dt) <= 0 && near(G, E)) { tick = 0.14; const a = Math.random() * TAU; G.fx.puffs(E.x + Math.sin(a) * 0.9, E.y + 0.3, E.z + Math.cos(a) * 0.9, { color: '#140a26', color2: '#6a2ac0', n: 1, speed: 0.3, size: 0.6, life: 1.3, up: 1.6, rad: 0.2, alpha: 0.7 }); if (Math.random() < 0.6) G.fx.glints(E.x, E.y + 0.8, E.z, { color: '#ff6a9a', n: 1, rad: 0.7, life: 1, rise: 1.8 }); } },
      setState(s, now, game, ent) { G = game; E = ent; }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },
  // ---- 떨어진 별 조각: 움푹 팬 자리에 비스듬히 꽂힌 별 한 조각
  starbit() {
    const g = part('starbit:pit', (B) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, r = 0.62 + (i % 3) * 0.08; rockBlob(B, { p: [Math.cos(a) * r, 0.03, Math.sin(a) * r], r: 0.17 + (i % 4) * 0.035, seed: 40 + i, detail: 0, ...NAVY }); } B.orb(0.5, '#2a2a52', { pos: [0, -0.02, 0], scale: [1, 0.12, 1] }, 14, 5); });
    const lit = part('starbit:lit', (B, G) => { G.add(starShape(0.46, 0.34, 0.5, 5, 'gold'), null, { pos: [0, 0.36, 0], rot: [0.34, 0.5, 0.3] }); G.add(starShape(0.13, 0.4, 0.5, 5, 'blue'), null, { pos: [0.5, 0.12, 0.3], rot: [1.2, 0, 0.5] }); G.add(starShape(0.1, 0.4, 0.5, 5, 'lilac'), null, { pos: [-0.46, 0.1, 0.34], rot: [1.3, 0.4, 0] }); }, false);
    const cold = part('starbit:cold', (B) => { B.add(starShape(0.46, 0.34, 0.5, 5), '#8d8aa8', { pos: [0, 0.36, 0], rot: [0.34, 0.5, 0.3], flat: true }); }); cold.visible = false; g.add(lit, cold);
    const c = clue(g, '#ffe08a', 'chime'); let t = 0; return { ...c, height: 1.1, update(dt) { c.update(dt); t += dt; lit.scale.setScalar(1 + 0.05 * Math.sin(t * 3.4)); }, setState(s, now, game, ent) { c.setState(s, now, game, ent); lit.visible = !s; cold.visible = !!s; } };
  },
  // ---- 떨어진 별: 구덩이에 반쯤 묻혀 투덜대는 큰 별. 볼이 발그레하다
  talkstar() {
    const base = part('talkstar:pit', (B) => { for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU, r = 1.05 + (i % 3) * 0.1; rockBlob(B, { p: [Math.cos(a) * r, 0.05, Math.sin(a) * r], r: 0.24 + (i % 4) * 0.05, seed: 60 + i, detail: 0, ...NAVY }); } B.orb(0.95, '#2a2a52', { pos: [0, -0.02, 0], scale: [1, 0.1, 1] }, 16, 5); });
    const body = part('talkstar:body', (B, G) => {
      const g = starShape(1.15, 0.36, 0.56, 5), p = g.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color('#c8720e'), b = new THREE.Color('#ffc648'), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)) / 1.15; c.copy(b).lerp(a, Math.pow(r, 1.4)); col.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      G.add(g, null, { pos: [0, 0.95, 0], rot: [-0.12, 0, 0.1] });
      B.orb(0.46, '#ffc85a', { pos: [0, 0.95, 0.1], scale: [1.12, 0.86, 0.8], line: false }, 20, 14);      // 얼굴이 볼록하다
      for (const s of [1, -1]) { B.orb(0.075, '#ff8a6a', { pos: [s * 0.32, 0.84, 0.38], scale: [1.3, 0.8, 0.4], rot: [0, s * 0.6, 0] }, 9, 6); B.tube([s * 0.08, 1.16, 0.44], [s * 0.27, 1.12 + 0.03, 0.39], 0.02, 0.012, 6, '#6a3410'); }
      B.sweep([[-0.13, 0.75], [-0.05, 0.7], [0.05, 0.7], [0.13, 0.75]].map(([x, y]) => ({ p: [x, y, 0.45 - Math.abs(x) * 0.1], r: 0.019, col: '#6a3410' })), { seg: 6, capStart: 'round', capEnd: 'round' });
    });
    const eyes = ['#3a2210', '#2a5ad8', '#d82a3a'].map((c, i) => part('talkstar:eye' + i, (B) => { for (const s of [1, -1]) { B.orb(0.082, c, { pos: [s * 0.18, 0.97, 0.425], scale: i === 2 ? [1.1, 0.6, 0.5] : [0.8, 1.15, 0.5], rot: [0, s * 0.3, i === 2 ? s * 0.35 : 0] }, 12, 9); B.orb(0.026, '#ffffff', { pos: [s * 0.18 + 0.025, 1.005, 0.468] }, 7, 5); } }, false));
    return talker(T, body, eyes, { base, halo: 2.6, tone: ['#ffd98a', '#fff2a8', '#ff6a7a'], height: 2.3, sway: 0.035, bob: 0.03 });
  },
  // ---- 말하는 고인돌: 덮개돌에 이마 주름과 굵은 코가 있다. 별자리 구멍이 뺨에 박혀 있다
  talkstone() {
    const body = part('talkstone', (B, G) => {
      for (const s of [1, -1]) rockBlob(B, { p: [s * 0.86, 0.78, -0.05], r: 0.78, s: [0.5, 1.1, 0.95], seed: 80 + s, cuts: 7, detail: 1, ...STONE });
      rockBlob(B, { p: [0, 1.98, 0], r: 1.28, s: [1.42, 0.62, 1.02], seed: 84, cuts: 6, detail: 2, c0: '#666a8c', c1: '#bcc1dc' });
      // 얼굴: 처진 눈썹돌, 코, 두툼한 입술
      for (const s of [1, -1]) { rockBlob(B, { p: [s * 0.5, 2.22, 1.2], r: 0.3, s: [1.35, 0.42, 0.6], seed: 86 + s, detail: 1, ...STONE }); B.orb(0.19, '#2c2f4c', { pos: [s * 0.48, 2.0, 1.22], scale: [1.15, 0.8, 0.5] }, 12, 8); }
      rockBlob(B, { p: [0, 1.88, 1.38], r: 0.25, s: [0.9, 1.15, 0.9], seed: 90, detail: 1, c0: '#7a7ea2', c1: '#c8cce4' });
      B.sweep([[-0.44, 1.56], [-0.2, 1.52], [0.2, 1.52], [0.44, 1.58]].map(([x, y]) => ({ p: [x, y, 1.26 - Math.abs(x) * 0.28], rx: 0.07, rz: 0.05, col: '#4a4e6c' })), { seg: 8, capStart: 'round', capEnd: 'round' });
      // 이끼와 덮개돌 위의 풀
      for (const [x, z, r] of [[-0.8, 0.2, 0.44], [0.5, -0.4, 0.5], [1.1, 0.3, 0.3]]) B.orb(r, '#5f8f7c', { pos: [x, 2.62 - Math.abs(x) * 0.16, z], scale: [1.2, 0.22, 1], color2: '#9fd0b4' }, 11, 6);
      const P = [[1.12, 2.3, 0.86], [1.28, 2.08, 0.72], [1.2, 1.86, 0.78], [-1.14, 2.24, 0.84], [-1.3, 2.02, 0.7]]; for (const [x, y, z] of P) G.orb(0.052, '#8fc4ff', { pos: [x, y, z] }, 8, 6);
    });
    const eyes = ['#5a86d8', '#ffd24a', '#ff4a3a'].map((c, i) => part('talkstone:eye' + i, (B, G) => { for (const s of [1, -1]) G.orb(0.09, c, { pos: [s * 0.48, 2.0, 1.3], scale: [1, i === 2 ? 0.6 : 1, 0.6] }, 11, 8); }, false));
    return talker(T, body, eyes, { halo: 3, tone: ['#9ac0ff', '#ffe08a', '#ff5a3a'], height: 3.1, sway: 0.008 });
  },
  // ---- 글자를 새긴 돌: 본을 뜨면 먹 묻은 종이가 붙는다
  rubbing() {
    const LINES = ['일곱', '아이의', '이름'];
    const g = part('rubbing', (B, G) => { rockBlob(B, { p: [0, 0.95, -0.12], r: 0.98, s: [0.82, 1.12, 0.36], seed: 71, cuts: 5, detail: 2, ...STONE }); rockBlob(B, { p: [0.62, 0.14, 0.2], r: 0.28, seed: 72, detail: 0, ...STONE }); rockBlob(B, { p: [-0.66, 0.1, 0.12], r: 0.22, seed: 73, detail: 0, ...STONE }); B.box(1.02, 1.32, 0.05, '#7b80a4', { pos: [0, 1.0, 0.215], rot: [-0.03, 0, 0] }); LINES.forEach((w, i) => carve(G, w, 0, 1.42 - i * 0.4, 0.245 + i * 0.012, 0.108, '#8fb8ff')); for (const [x, y] of [[-0.4, 1.58], [0.4, 1.58], [0, 0.42]]) G.orb(0.03, '#ffe08a', { pos: [x, y, 0.24] }, 7, 5); });
    const paper = part('rubbing:paper', (B, G) => { B.box(1.08, 1.4, 0.012, '#f7efdc', { pos: [0, 1.0, 0.285], rot: [-0.03, 0, 0] }); for (let i = 0; i < 16; i++) { const a = i * 2.399, r = Math.sqrt(i / 16); G.orb(0.17, '#3a3c56', { pos: [Math.cos(a) * r * 0.34, 1.0 + Math.sin(a) * r * 0.5, 0.296 - Math.sin(a) * r * 0.015], scale: [1, 1, 0.02] }, 10, 4); } LINES.forEach((w, i) => carve(G, w, 0, 1.42 - i * 0.4, 0.302 + i * 0.012, 0.108, '#fbf5e4', 0.01)); for (const s of [1, -1]) B.orb(0.045, '#c4503a', { pos: [s * 0.46, 1.64, 0.28] }, 8, 6); }); paper.visible = false; g.add(paper);
    const c = clue(g, '#9fc4ff', 'ui'); return { ...c, height: 2.2, setState(s, now, game, ent) { c.setState(s, now, game, ent); paper.visible = !!s; } };
  },
  // ---- 은실 실패: 은하를 감은 네모 실패
  spool() {
    const g = part('spool', (B, G) => {
      const W = '#a06a3e';
      for (const y of [-0.36, 0.36]) { B.cyl(0.34, 0.34, 0.07, 22, W, { pos: [0, 0.4, y], rot: [PI / 2, 0, 0], color2: '#d8a468' }); B.cyl(0.1, 0.1, 0.16, 12, '#7a4a28', { pos: [0, 0.4, y * 1.1], rot: [PI / 2, 0, 0] }); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; B.orb(0.03, '#ffd76a', { pos: [Math.cos(a) * 0.24, 0.4 + Math.sin(a) * 0.24, y + Math.sign(y) * 0.04] }, 7, 5); } }
      for (let i = 0; i < 11; i++) { const z = -0.29 + i * 0.058; G.cyl(0.25 + Math.sin((i / 10) * PI) * 0.035, 0.25 + Math.sin((i / 10) * PI) * 0.035, 0.05, 18, ['#8fb4f4', '#b9a4f0', '#d8e4ff'][i % 3], { pos: [0, 0.4, z], rot: [PI / 2, 0, 0] }); }
      G.sweep([[0.28, 0.42, 0.1], [0.5, 0.2, 0.2], [0.62, 0.05, 0.05], [0.46, 0.04, -0.24], [0.7, 0.04, -0.4]].map((p) => ({ p, r: 0.016, col: '#bcd4ff' })), { seg: 5 });
    });
    return clue(g, '#a9c4ff', 'pickup');
  },
  // ---- 직녀의 베틀: 다리 넷에 도투마리와 앉을깨. 짜던 은하가 걸려 있다. 다치면(s 1) 빛이 잦아든다
  loom() {
    const g = part('loom', (B, G) => {
      const W = '#8a5c3c', L = '#c08c5c', P = '#5a3a2a';
      for (const s of [1, -1]) { B.tube([s * 0.72, 0, 1.05], [s * 0.72, 1.15, 0.85], 0.06, 0.05, 8, W); B.tube([s * 0.72, 0, -0.95], [s * 0.72, 2.0, -0.7], 0.07, 0.055, 8, W); B.tube([s * 0.72, 0.62, 1.1], [s * 0.72, 0.8, -1.05], 0.055, 0.055, 8, L); B.tube([s * 0.72, 1.98, -0.75], [s * 0.6, 2.12, 0.5], 0.05, 0.035, 8, L); B.orb(0.075, '#ffd76a', { pos: [s * 0.72, 2.04, -0.7] }, 9, 7); }
      for (const [y, z, r, c] of [[1.15, 0.85, 0.06, L], [2.0, -0.7, 0.06, L], [0.78, -0.95, 0.12, P], [2.1, 0.48, 0.035, W]]) B.cyl(r, r, 1.62, 11, c, { pos: [0, y, z], rot: [0, 0, PI / 2] });
      B.box(1.2, 0.08, 0.34, L, { pos: [0, 0.62, 1.38] }); for (const s of [1, -1]) B.box(0.08, 0.6, 0.28, W, { pos: [s * 0.5, 0.3, 1.38] });
      for (let i = 0; i < 25; i++) { const x = -0.54 + i * 0.045; G.tube([x, 1.2, 0.85], [x, 1.52, -0.05], 0.006, 0.006, 3, i % 3 ? '#c8d8ff' : '#e8d4ff'); G.tube([x, 1.52, -0.05], [x, 0.9, -0.95], 0.006, 0.006, 3, i % 3 ? '#a9bcf4' : '#d0b8f4'); }
      B.box(1.24, 0.34, 0.05, P, { pos: [0, 1.5, 0] }); for (let i = 0; i < 22; i++) B.box(0.014, 0.28, 0.06, '#e8d4a8', { pos: [-0.53 + i * 0.05, 1.5, 0] });
      // 짜던 은하: 앞기둥을 넘어 무릎 위로 흘러내린다
      const cl = new THREE.PlaneGeometry(1.12, 1.24, 18, 22), q = cl.attributes.position, col = new Float32Array(q.count * 3), T3 = ['#1f2060', '#3a3fa4', '#7f8cf0', '#e4ecff'].map((x) => new THREE.Color(x)), k = new THREE.Color();
      for (let i = 0; i < q.count; i++) { const x = q.getX(i), v = 0.62 - q.getY(i), d = Math.abs(x - Math.sin(v * 4.2) * 0.24) / 0.42, e = Math.max(0, Math.min(2.999, (1 - Math.min(1, d)) * 3.3 + 0.35 * Math.sin(x * 61 + v * 47) * Math.sin(v * 83))), j = Math.floor(e); k.copy(T3[j]).lerp(T3[j + 1], e - j); col.set([k.r, k.g, k.b], i * 3); const over = v - 0.42; q.setXYZ(i, x, over < 0 ? 1.2 : 1.2 - over * 0.97, over < 0 ? 0.5 + v : 0.92 + Math.min(1, over * 6) * 0.02 + over * 0.05); }
      cl.setAttribute('color', new THREE.BufferAttribute(col, 3)); cl.computeVertexNormals(); G.add(cl, null, {}); const bk = cl.clone(); const ix = bk.index.array; for (let i = 0; i < ix.length; i += 3) { const h0 = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = h0; } G.add(bk, null, {});
      for (const [x, y, z, r] of [[-0.3, 1.0, 0.96, 0.05], [0.12, 0.8, 0.99, 0.06], [0.36, 1.06, 0.95, 0.042], [-0.1, 0.62, 1.02, 0.045]]) G.add(starShape(r, 0.3, 0.46, 5, 'gold'), null, { pos: [x, y, z] });
      B.sweep([[-0.2, 0.004], [-0.12, 0.05], [0.12, 0.05], [0.2, 0.004]].map(([x, r]) => ({ p: [x + 0.2, 1.3, 0.55], rx: r, rz: r * 0.7, col: '#c4503a' })), { seg: 9, capStart: 'round', capEnd: 'round' });
    });
    const h = halo(2.8, '#a9b8ff', 0.45); g.add(h); let t = 0; return { group: g, height: 2.6, update(dt) { t += dt; h.material.opacity = 0.36 + 0.14 * Math.sin(t * 2.2); }, setState() {}, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },
  // ---- 별돌: 바닥에 깔린 둥근 디딤돌. 밟으면 별이 켜지고, 차례를 보일 때는 flash() 로 번쩍인다
  starstone() {
    const g = part('starstone', (B) => { B.cyl(1.22, 1.34, 0.24, 28, '#3b3d68', { pos: [0, 0.1, 0], color2: '#7378ac' }); B.cyl(1.02, 1.02, 0.05, 28, '#2a2b52', { pos: [0, 0.225, 0] }); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; B.orb(0.075, '#9ea4d4', { pos: [Math.cos(a) * 1.13, 0.235, Math.sin(a) * 1.13], scale: [1, 0.5, 1] }, 8, 5); } });
    const off = part('starstone:off', (B) => { B.add(starShape(0.82, 0.05, 0.46, 5), '#5c61a0', { pos: [0, 0.25, 0], rot: [-PI / 2, 0, 0], flat: true }); }, false), on = part('starstone:on', (B, G) => { G.add(starShape(0.86, 0.08, 0.48, 5, 'gold'), null, { pos: [0, 0.26, 0], rot: [-PI / 2, 0, 0] }); }, false);
    const h = halo(2.3, '#ffe08a', 0), geo = new THREE.CylinderGeometry(0.86, 0.72, 4.2, 26, 1, true).translate(0, 2.1, 0), n = geo.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.fill(geo.attributes.position.getY(i) < 1 ? 1 : 0, i * 3, i * 3 + 3); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.MeshBasicMaterial({ color: '#ffc860', vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), ray = new THREE.Mesh(geo, mat); h.position.y = 0.3; ray.position.y = 0.25; on.visible = false; g.add(off, on, h, ray);
    let t = 0, s0 = 0, k = 0, fl = 0, hint = 0; const col0 = new THREE.Color('#ffe08a'), red = new THREE.Color('#ff5a5a'); let bad = 0;
    return { group: g, height: 0.9, update(dt) { t += dt; fl = Math.max(0, fl - dt); bad = Math.max(0, bad - dt * 1.2); const want = s0 || fl > 0 ? 1 : hint ? 0.35 + 0.3 * Math.sin(t * 6) : 0; k += (want - k) * Math.min(1, dt * (want > k ? 16 : 6)); on.visible = k > 0.08; on.scale.set(1, 1, 1).multiplyScalar(0.7 + 0.3 * k); h.material.color.copy(col0).lerp(red, bad); h.material.opacity = Math.max(k * 0.85, bad * 0.8); mat.opacity = k * (fl > 0 ? 0.42 : 0.15); ray.visible = k > 0.02; },
      flash(sec) { fl = sec; }, hint(on2) { hint = on2 ? 1 : 0; }, bad() { bad = 1; }, setState(s, now) { s0 = s; if (now) k = s ? 1 : 0; if (s) hint = 0; }, dispose() { h.geometry.dispose(); h.material.dispose(); geo.dispose(); mat.dispose(); } };
  },
}; };
