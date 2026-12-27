// 야습에서 손대는 자리와 세우는 것(models/props.js 에 섞여 들어간다): 팥 자리와 거기 선 금줄·화톳불·허수아비·쇠뇌, 문을 고치는 연장 자리
import * as THREE from 'three';

const PI = Math.PI;
export const GV_PROPS = {
  // names: 놓인 것마다의 이름. 덧댄 만큼 별이 붙는다
  gv_slot: { name: '팥 자리', names: (s) => ['팥 자리', '금줄', '화톳불', '허수아비', '쇠뇌'][s ? ((s - 1) % 4) + 1 : 0] + '★'.repeat(s ? (s - 1) >> 2 : 0), rad: 1.5, verb: '놓기', icon: 'hand' },
  gv_fix: { name: '문 고치기', rad: 1.3, verb: '고치기', doing: '문을 고치는 중…', icon: 'hand' },
  gv_doll: { rad: 0.8 },
};
const straw = (B) => {
  B.tube([0, 0, 0], [0, 1.9, 0], 0.055, 0.045, 7, '#8a5e3c'); B.tube([-0.78, 1.3, 0], [0.78, 1.34, 0], 0.04, 0.04, 6, '#8a5e3c');
  B.cyl(0.24, 0.42, 0.85, 12, '#d8b45a', { pos: [0, 0.96, 0], color2: '#f0d684' }); for (const y of [0.72, 1.12]) B.cyl(0.33 - (y - 0.7) * 0.2, 0.34 - (y - 0.7) * 0.2, 0.07, 12, '#a5402f', { pos: [0, y, 0] });
  for (const s of [-1, 1]) { B.cyl(0.13, 0.09, 0.5, 9, '#e0c068', { pos: [s * 0.5, 1.32, 0], rot: [0, 0, PI / 2] }); for (let i = 0; i < 5; i++) B.box(0.02, 0.2, 0.02, '#f0d684', { pos: [s * 0.82, 1.24 + i * 0.03, -0.05 + i * 0.025], rot: [0, 0, s * (0.9 + i * 0.12)] }); }
  B.orb(0.25, '#f0e2bc', { pos: [0, 1.66, 0], color2: '#fff6dc' }, 12, 9); for (const s of [-1, 1]) B.box(0.08, 0.025, 0.02, '#3a2a24', { pos: [s * 0.09, 1.7, 0.235], rot: [0, 0, s * -0.3] }); B.box(0.12, 0.022, 0.02, '#a5402f', { pos: [0, 1.57, 0.235] });
  B.cyl(0.62, 0.62, 0.03, 16, '#caa35a', { pos: [0, 1.84, 0] }); B.cone(0.3, 0.34, 14, '#d8b45a', { pos: [0, 2.0, 0], color2: '#f0d684' });
};
export const gvBuild = ({ part, halo, flame }) => ({
  gv_slot() {
    const g = new THREE.Group(), mark = new THREE.Group(), ring = halo(2.3, '#ffd87a', 0.55); ring.position.y = 0.05; const pouch = part('gv:pouch', (B) => { B.lathe([[0.001, 0], [0.2, 0.02], [0.27, 0.16], [0.2, 0.32], [0.1, 0.38], [0.16, 0.46]], 12, '#c0392e', { color2: '#e8604a' }); B.cyl(0.115, 0.115, 0.05, 10, '#f2c65a', { pos: [0, 0.37, 0] }); for (let i = 0; i < 9; i++) B.orb(0.045, '#8f1f1a', { pos: [Math.sin(i * 2.4) * (0.3 + (i % 3) * 0.08), 0.04, Math.cos(i * 2.4) * (0.3 + (i % 3) * 0.08)] }, 7, 5); });
    mark.add(ring, pouch); g.add(mark); const sets = [], gild = [1, 2].map((i) => { const o = halo(2.1 + i * 0.5, i > 1 ? '#ff9a5a' : '#ffd87a', 0.4); o.position.y = 0.05 + i * 0.01; o.visible = false; g.add(o); return o; }); let up = 0, was = -1, t = 0, k = 0, pop = 1, bow = null, fl = null;
    const make = [null,
      () => part('gv:rope', (B) => { const n = 5, R = 1.7; for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2, b = ((i + 1) / n) * PI * 2, p = [Math.sin(a) * R, 1.05, Math.cos(a) * R], q = [Math.sin(b) * R, 1.05, Math.cos(b) * R]; B.tube([p[0], 0, p[2]], [p[0], 1.25, p[2]], 0.065, 0.05, 6, '#8a5e3c'); let last = p; for (let j = 1; j <= 5; j++) { const u = j / 5, w = [p[0] + (q[0] - p[0]) * u, 1.05 - Math.sin(u * PI) * 0.2, p[2] + (q[2] - p[2]) * u]; B.tube(last, w, 0.04, 0.04, 6, j % 2 ? '#d8b878' : '#bf9a5c'); last = w; if (j < 5) { B.box(0.13, 0.26, 0.012, '#ffffff', { pos: [w[0], w[1] - 0.17, w[2]], rot: [0, a + 0.6, (j % 2 ? 1 : -1) * 0.12] }); if (j === 2) B.cone(0.05, 0.16, 6, '#c0392e', { pos: [w[0] + 0.05, w[1] - 0.12, w[2]], rot: [PI, 0, 0] }); } } } }),
      () => { const o = part('gv:fire', (B, G) => { for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2; B.tube([Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62], [Math.sin(a) * 0.2, 1.05, Math.cos(a) * 0.2], 0.045, 0.045, 6, '#4a4c56'); } B.lathe([[0.2, 0.84], [0.44, 0.98], [0.52, 1.24]], 12, '#4a4c56', { color2: '#7a7e8c' }); for (let i = 0; i < 6; i++) B.cyl(0.06, 0.07, 0.62, 6, '#7a4a30', { pos: [Math.sin(i * 1.05) * 0.16, 1.28, Math.cos(i * 1.05) * 0.16], rot: [0.5 * Math.cos(i), 0, 0.5 * Math.sin(i)] }); G.orb(0.3, '#ff7a22', { pos: [0, 1.2, 0], scale: [1, 0.5, 1], color2: '#ffd060' }, 9, 6); }); fl = flame(1.35); fl.position.y = 1.2; o.add(fl); return o; },
      null,
      () => { const o = part('gv:bowbase', (B) => { for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; B.tube([Math.sin(a) * 0.75, 0, Math.cos(a) * 0.75], [0, 0.86, 0], 0.07, 0.06, 6, '#7a5236'); } B.cyl(0.18, 0.22, 0.22, 10, '#4a4c56', { pos: [0, 0.92, 0] }); }); bow = part('gv:bow', (B) => { B.box(0.2, 0.16, 1.9, '#8a5a38', { pos: [0, 0, 0.1] }); B.box(0.08, 0.05, 1.7, '#d8b45a', { pos: [0, 0.1, 0.1] }); let l = [0, 0.02, 0.86], r = [0, 0.02, 0.86]; for (let i = 1; i <= 5; i++) { const x = i * 0.2, z = 0.86 - i * i * 0.028, a = [x, 0.02, z], b = [-x, 0.02, z]; B.tube(l, a, 0.06 - i * 0.006, 0.055 - i * 0.006, 6, '#a5402f'); B.tube(r, b, 0.06 - i * 0.006, 0.055 - i * 0.006, 6, '#a5402f'); l = a; r = b; } B.tube(l, [0, 0.06, -0.3], 0.012, 0.012, 4, '#f4ecd8'); B.tube(r, [0, 0.06, -0.3], 0.012, 0.012, 4, '#f4ecd8'); B.tube([0, 0.12, -0.34], [0, 0.12, 1.0], 0.024, 0.02, 6, '#caa36a'); B.cone(0.06, 0.2, 5, '#c8d0da', { pos: [0, 0.12, 1.08], rot: [PI / 2, 0, 0] }); B.cyl(0.11, 0.11, 0.42, 10, '#4a4c56', { pos: [0, 0, -0.72], rot: [0, 0, PI / 2] }); }); bow.position.y = 1.1; o.add(bow); return o; }];
    return {
      group: g, height: 1.7,
      setState(v, now) { if (v === was) return; const s = v ? ((v - 1) % 4) + 1 : 0; up = v ? (v - 1) >> 2 : 0; was = v; k = s; mark.visible = !s; gild.forEach((o, i) => { o.visible = i < up; }); if (make[s] && !sets[s]) { sets[s] = make[s](); g.add(sets[s]); } sets.forEach((o, i) => o && (o.visible = i === s)); pop = now ? 1 : 0; },
      aim(yaw) { if (bow) { bow.rotation.y = yaw - g.rotation.y; bow.position.z = -0.14; } },
      update(dt) { t += dt; pop = Math.min(1, pop + dt * 3.4); const e = 1 + Math.sin(pop * PI) * 0.28 * (1 - pop); pouch.position.y = 0.12 + Math.sin(t * 2.4) * 0.07; pouch.rotation.y = t * 0.8; ring.scale.setScalar(1 + Math.sin(t * 2.4) * 0.05); if (sets[k]) sets[k].scale.set(e, 0.3 + 0.7 * pop + (e - 1), e).multiplyScalar(1 + up * 0.13); if (up) gild.forEach((o, i) => o.scale.setScalar(1 + Math.sin(t * 2 + i) * 0.04)); fl?.userData.tick(dt); if (bow) bow.position.z *= Math.exp(-dt * 6); },
      dispose() {},
    };
  },
  gv_fix() {
    const g = new THREE.Group(), o = part('gv:fix', (B) => { for (let i = 0; i < 4; i++) B.box(1.3, 0.07, 0.2, i % 2 ? '#c79a66' : '#a87848', { pos: [0.02 * i, 0.06 + i * 0.075, (i % 2) * 0.1], rot: [0, 0.12 * (i % 3), 0] }); B.box(0.5, 0.26, 0.3, '#7a5236', { pos: [-0.15, 0.5, 0.05] }); B.tube([-0.36, 0.62, 0.05], [0.06, 0.62, 0.05], 0.022, 0.022, 6, '#caa36a'); B.tube([0.3, 0.42, 0.12], [0.62, 0.86, 0.1], 0.03, 0.03, 6, '#caa36a'); B.box(0.12, 0.12, 0.28, '#4a4c56', { pos: [0.64, 0.88, 0.1] }); }), ring = halo(1.3, '#9ad0ff', 0.4); ring.position.y = 0.04; g.add(ring, o); let t = 0;
    return { group: g, height: 1.2, setState() {}, update(dt) { t += dt; ring.scale.setScalar(1 + Math.sin(t * 2.4) * 0.06); }, dispose() {} };
  },
  gv_doll() {
    const g = new THREE.Group(), o = part('gv:doll', straw); g.add(o); let t = 0, hit = 0, dead = 0, d = false, pop = 0;
    return { group: g, height: 2.2, setState() {}, setMove() {}, play() {}, stop() {}, flash() { hit = 1; }, impact() { hit = 1; }, setDead(v = true) { d = v; }, tickFlash() {}, update(dt) { t += dt; pop = Math.min(1, pop + dt * 4); hit = Math.max(0, hit - dt * 3.4); dead += ((d ? 1 : 0) - dead) * Math.min(1, dt * 7); o.rotation.set(dead * -1.45, Math.sin(t * 1.1) * 0.05, Math.sin(t * 1.7) * 0.03 + Math.sin(hit * 14) * 0.24 * hit); o.scale.setScalar(0.4 + 0.6 * pop); }, dispose() {} };
  },
});
