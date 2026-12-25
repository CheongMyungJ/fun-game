// 새로 드러난 땅의 손댈 수 있는 물건(props.js 에 섞여 들어간다): 떨어진 연, 곶감 줄, 물고기 바구니, 떨어진 소원등, 산양 방울, 유리 조각
import * as THREE from 'three';
import { gem } from './miri.js';

const PI = Math.PI, TAU = PI * 2, PAPER = ['#e8503a', '#f6c83a', '#3a78d8', '#4aa86a', '#fbf3dc'];
export const LATE_PROPS = {
  kitebit: { name: '떨어진 연', rad: 1, verb: '줍기', doing: '연줄을 감아 거두는 중…', icon: 'hand' },
  gamjul: { name: '곶감 줄', rad: 1.1, verb: '걷기', doing: '곶감 줄을 걷는 중…', icon: 'hand', solid: 0.6 },
  fishbasket: { name: '물고기 바구니', rad: 0.9, verb: '챙기기', doing: '바구니를 챙기는 중…', icon: 'hand' },
  wishlamp: { name: '떨어진 소원등', rad: 0.9, verb: '줍기', doing: '젖은 등을 펴 보는 중…', icon: 'hand' },
  goatbell: { name: '산양 방울', rad: 0.8, verb: '줍기', doing: '눈을 털어 내는 중…', icon: 'hand' },
  glassbit: { name: '큰 유리 조각', rad: 1.2, verb: '들여다보기', doing: '유리 속을 들여다보는 중…', icon: 'hand', solid: 0.5 },
};
let turn = 0;
export const lateBuild = ({ part, clue }) => ({
  // ---- 떨어진 연: 풀에 비스듬히 꽂힌 방패연. 색이 셋(붉은 것, 푸른 것, 흰 것)
  kitebit() {
    const v = turn++ % 3, col = [PAPER[0], PAPER[2], PAPER[4]][v], g = new THREE.Group(), k = part('kitebit' + v, (B) => {
      B.box(1.15, 1.42, 0.025, '#fbf3dc', { pos: [0, 0, 0] }); B.box(1.16, 0.36, 0.032, col, { pos: [0, 0.53, 0] }); B.box(1.16, 0.34, 0.032, v === 2 ? '#f0e6c8' : PAPER[1], { pos: [0, -0.54, 0] });
      B.add(new THREE.TorusGeometry(0.25, 0.035, 6, 24), '#2a2a34', { pos: [0, 0, 0.012] }); B.cyl(0.235, 0.235, 0.036, 20, '#cfe6f2', { pos: [0, 0, 0], rot: [PI / 2, 0, 0] });
      for (const s of [1, -1]) B.box(1.78, 0.025, 0.02, '#c49a68', { pos: [0, 0, -0.024], rot: [0, 0, s * 0.89] }); B.box(0.025, 1.42, 0.02, '#c49a68', { pos: [0, 0, -0.024] });
      for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const x = s * 0.36 + Math.sin(i * 1.3 + s) * 0.07, y = -0.76 - i * 0.12; B.box(0.1, 0.13, 0.014, i % 2 ? '#fbf3dc' : col, { pos: [x, y, 0.02 + i * 0.03], rot: [-0.25, 0, Math.cos(i * 1.3 + s) * 0.4] }); }
    });
    k.position.set(0, 0.72, 0); k.rotation.set(-0.72, 0.3, 0.32); g.add(k, part('kiteline', (B) => { let p = [0.1, 0.62, 0.1]; for (let i = 1; i <= 9; i++) { const a = i * 0.9, r = 0.5 + i * 0.08, q = [Math.cos(a) * r, 0.05, Math.sin(a) * r + 0.3]; B.tube(p, q, 0.012, 0.012, 4, '#f4f0e4'); p = q; } B.cyl(0.13, 0.13, 0.26, 10, '#e0b878', { pos: [0.85, 0.13, 0.75], rot: [0, 0.4, PI / 2] }); for (const s of [1, -1]) B.cyl(0.17, 0.17, 0.03, 10, '#8c6242', { pos: [0.85 + s * 0.13 * Math.cos(0.4), 0.15, 0.75 - s * 0.13 * Math.sin(0.4)], rot: [0, 0.4, PI / 2] }); }));
    const c = clue(g, '#ffe0a0', 'pickup'); return { ...c, height: 1.4, setState(s, now, game, ent) { c.setState(s, now, game, ent); g.children[0].visible = g.children[1].visible = !s; } };
  },
  // ---- 곶감 줄: 장대 둘 사이에 주렁주렁 걸렸다
  gamjul() {
    const g = new THREE.Group(), frame = part('gamjul:f', (B) => {
      for (const s of [1, -1]) { B.tube([s * 0.95, 0, 0.32], [s * 0.88, 1.85, 0], 0.045, 0.035, 7, '#8c6242'); B.tube([s * 0.95, 0, -0.32], [s * 0.88, 1.85, 0], 0.045, 0.035, 7, '#8c6242'); } B.tube([-1.08, 1.8, 0], [1.08, 1.8, 0], 0.045, 0.04, 7, '#b98a54');
    }), gam = part('gamjul:g', (B) => {
      for (let j = 0; j < 6; j++) { const x = -0.72 + j * 0.29, n = 4 + (j % 2); B.tube([x, 1.78, 0], [x, 1.76 - n * 0.27, 0], 0.014, 0.014, 4, '#e8dcc0'); for (let i = 0; i < n; i++) { const y = 1.6 - i * 0.27; B.orb(0.115, i % 3 === j % 3 ? '#c8542a' : '#e07a34', { pos: [x + Math.sin(i * 2.1 + j) * 0.03, y, 0.02], scale: [0.92, 1.12, 0.86], rot: [0, i, 0], color2: '#f4b878' }, 10, 8); B.cyl(0.07, 0.05, 0.03, 6, '#6a4a2c', { pos: [x + Math.sin(i * 2.1 + j) * 0.03, y + 0.12, 0.02] }); } }
    });
    g.add(frame, gam); const c = clue(g, '#ffc070', 'pickup'); return { ...c, height: 2.1, setState(s, now, game, ent) { c.setState(s, now, game, ent); gam.visible = !s; } };
  },
  // ---- 물고기 바구니: 대바구니에 은빛 물고기가 삐죽삐죽
  fishbasket() {
    const g = new THREE.Group(), a = part('fishbasket', (B) => {
      B.lathe([[0.001, 0], [0.3, 0], [0.4, 0.2], [0.46, 0.44], [0.42, 0.44], [0.001, 0.36]], 18, '#a8804e', { color2: '#dcb880' }); for (const y of [0.12, 0.26, 0.4]) B.add(new THREE.TorusGeometry(0.34 + y * 0.28, 0.022, 5, 22), '#7a5230', { pos: [0, y, 0], rot: [PI / 2, 0, 0] }); B.add(new THREE.TorusGeometry(0.42, 0.028, 5, 18, PI), '#8c6242', { pos: [0, 0.42, 0] });
      for (let i = 0; i < 7; i++) { const q = i * 0.9, r = 0.16 + (i % 2) * 0.08, x = Math.cos(q) * r, z = Math.sin(q) * r, c = ['#9fb6c8', '#c8d6e0', '#86a8c4'][i % 3], up = [Math.cos(q) * 0.35, 1, Math.sin(q) * 0.35]; B.orb(0.11, c, { pos: [x + up[0] * 0.12, 0.5, z + up[2] * 0.12], scale: [0.62, 1.7, 0.8], rot: [Math.sin(q) * 0.35, 0, -Math.cos(q) * 0.35], color2: '#eef4f8' }, 9, 8); B.cone(0.1, 0.13, 4, c, { pos: [x + up[0] * 0.33, 0.73, z + up[2] * 0.33], rot: [PI + Math.sin(q) * 0.35, 0, -Math.cos(q) * 0.35], scale: [1, 1, 0.35] }); B.orb(0.018, '#1c1820', { pos: [x + up[0] * 0.08 + 0.05, 0.42, z + up[2] * 0.08 + 0.05] }, 5, 4); }
    });
    g.add(a); const c = clue(g, '#a8dcff', 'pickup'); return { ...c, height: 1, setState(s, now, game, ent) { c.setState(s, now, game, ent); a.visible = !s; } };
  },
  // ---- 떨어진 소원등: 한쪽이 찌그러진 종이 등. 안에 불씨가 가물거린다
  wishlamp() {
    const g = new THREE.Group(), a = part('wishlamp', (B, G) => {
      G.lathe([[0.2, 0], [0.33, 0.16], [0.37, 0.4], [0.3, 0.62], [0.12, 0.7], [0.001, 0.71]], 14, '#ffcf8a', { color2: '#fff0c8' }); B.add(new THREE.TorusGeometry(0.21, 0.025, 6, 18), '#8c6242', { pos: [0, 0, 0], rot: [PI / 2, 0, 0] });
      for (let i = 0; i < 7; i++) { const q = (i / 7) * TAU; B.tube([Math.cos(q) * 0.215, 0.02, Math.sin(q) * 0.215], [Math.cos(q) * 0.375, 0.4, Math.sin(q) * 0.375], 0.01, 0.01, 4, '#c49a68'); }
      for (const [y, w] of [[0.44, 0.17], [0.36, 0.13], [0.28, 0.16]]) B.box(w, 0.022, 0.012, '#3a3450', { pos: [0, y, 0.375], rot: [-0.1, 0, 0] }); B.box(0.1, 0.24, 0.01, '#e8503a', { pos: [0.02, -0.16, 0.14], rot: [0.5, 0, 0.1] });
    });
    a.position.set(0, 0.26, 0); a.rotation.set(0.5, 0.2, 0.62); g.add(a);
    const c = clue(g, '#ffd08a', 'pickup'); return { ...c, height: 0.9, setState(s, now, game, ent) { c.setState(s, now, game, ent); a.visible = !s; } };
  },
  // ---- 산양 방울: 가죽끈에 달린 놋방울이 눈에 반쯤 묻혔다
  goatbell() {
    const g = new THREE.Group(), a = part('goatbell', (B) => {
      B.lathe([[0.001, 0.4], [0.1, 0.39], [0.17, 0.3], [0.2, 0.14], [0.26, 0], [0.22, 0], [0.16, 0.14], [0.001, 0.3]], 16, '#b8842c', { color2: '#f6d878' }); B.orb(0.06, '#7a5230', { pos: [0, 0.02, 0] }, 8, 6); B.add(new THREE.TorusGeometry(0.06, 0.018, 6, 14), '#d8a83c', { pos: [0, 0.44, 0] }); B.add(new THREE.TorusGeometry(0.26, 0.03, 5, 24), '#8a3a2a', { pos: [0.04, 0.62, -0.1], rot: [0.9, 0.2, 0], scale: [1, 0.75, 1] });
      for (let i = 0; i < 5; i++) B.box(0.05, 0.03, 0.008, '#7a5418', { pos: [-0.09 + i * 0.045, 0.16, 0.2 - Math.abs(i - 2) * 0.012], rot: [-0.2, 0, 0] });
    }), sn = part('goatbell:s', (B) => { B.orb(0.42, '#f6faff', { pos: [-0.1, -0.02, -0.08], scale: [1.3, 0.3, 1.05] }, 12, 7); B.orb(0.2, '#e4eef8', { pos: [0.32, 0, 0.18], scale: [1.2, 0.35, 1] }, 9, 6); });
    a.position.set(0.02, 0.1, 0); a.rotation.set(0.25, 0.3, -0.5); g.add(a, sn);
    const c = clue(g, '#ffe08a', 'chime'); return { ...c, height: 0.9, setState(s, now, game, ent) { c.setState(s, now, game, ent); a.visible = !s; } };
  },
  // ---- 큰 유리 조각: 땅에서 솟은 별유리. 앞면이 거울처럼 판판하고 안에서 다른 빛이 지나간다
  glassbit() {
    const g = new THREE.Group(), a = part('glassbit', (B, G) => {
      for (const [x, z, h, r, t, c] of [[-0.42, -0.1, 1.2, 0.2, 0.22, '#7ac4e8'], [0.46, -0.12, 1.45, 0.22, -0.18, '#a48ae8'], [0.2, 0.32, 0.6, 0.13, -0.3, '#8fe0d0'], [-0.24, 0.34, 0.5, 0.12, 0.3, '#f0a8d8']]) G.add(gem(r, h), c, { pos: [x, h * 0.42, z], rot: [z * 0.4, x * 3, t], color2: '#f4fbff', flat: true });
      B.orb(0.8, '#4a4f7c', { pos: [0, 0, 0], scale: [1.1, 0.2, 0.9] }, 12, 6);
    }), mat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float t; uniform float k; varying vec2 v; void main(){ float y = v.y * 0.5 + 0.5; vec3 c = mix(vec3(0.16, 0.2, 0.46), vec3(0.62, 0.78, 0.96), y); float b = smoothstep(0.12, 0.0, abs(v.x + v.y * 0.4 - mod(t * 0.5, 4.0) + 2.0)); c += vec3(0.8, 0.86, 1.0) * b * 0.5;
        float a = t * 1.1, st = sin(a) * 0.02, hd = length((v - vec2(0.0, 0.16 + abs(st))) * vec2(1.0, 1.0)), bd = max(abs(v.x) - 0.12 - (0.1 - v.y) * 0.16, max(v.y - 0.02, -0.62 - v.y)); float f = max(smoothstep(0.17, 0.14, hd), smoothstep(0.03, 0.0, bd)); c = mix(c, vec3(0.1, 0.12, 0.3), f * 0.75 * k);
        gl_FragColor = vec4(c, 0.94);
        #include <colorspace_fragment>
      }` });
    const sh = new THREE.Shape([[-0.36, 0], [0.3, 0], [0.46, 0.8], [0.22, 1.85], [-0.02, 2.1], [-0.34, 1.6], [-0.48, 0.7]].map(([x, y]) => new THREE.Vector2(x, y))), geo = new THREE.ShapeGeometry(sh), U = geo.attributes.uv, P = geo.attributes.position;
    for (let i = 0; i < U.count; i++) U.setXY(i, (P.getX(i) + 0.48) / 0.94, P.getY(i) / 2.1);
    const m = new THREE.Mesh(geo, mat); m.position.set(0, 0.04, 0.06); m.rotation.x = -0.1; g.add(a, m);
    const c = clue(g, '#bfe0ff', 'chime'); let k = 1, want = 1; return { ...c, height: 2.2, update(dt) { c.update(dt); mat.uniforms.t.value += dt; k += (want - k) * Math.min(1, dt * 1.6); mat.uniforms.k.value = k; }, setState(s, now, game, ent) { c.setState(s, now, game, ent); want = s ? 0 : 1; if (now) k = want; }, dispose() { c.dispose(); geo.dispose(); mat.dispose(); } };
  },
});
