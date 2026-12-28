// 손댈 수 있는 기물의 모습(던전 장치, 임무의 물건). createProp(종류) → { group, height, update(dt), setState(s, 처음인가, game, ent), dispose }
//   PROPS[종류] = { name 이름표, rad 손이 닿는 반지름, verb 단추 글, doing 하는 동안의 글, icon, solid 막아서는 반지름 }
// 도형은 종류마다 한 번만 만들어 나눠 쓴다
import * as THREE from 'three';
import { Builder, baseMaterial, glowMaterial, outlineGeometry } from './util.js';
import { rockBlob, propOutline } from './propkit.js';
import { hangul } from './hangul.js';
import { fadeMaterial } from '../engine/scatter.js';
import { BUILD as TOWN } from './structures.js';
import { twisted, frayed } from './dusk.js';
import { LATE_PROPS, lateBuild } from './lateprops.js';
import { MIRI_PROPS, miriBuild } from './miriprops.js';
import { DUN_PROPS, dunBuild } from './dunprops.js';
import { GV_PROPS, gvBuild } from '../gv/props.js';
import { createMonster } from './monster.js';
import { makeCrow, flyCrow, straws } from '../reedfx.js';

const PI = Math.PI, TAU = PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);

export const PROPS = {
  gate: { rad: 1 },
  lamp: { name: '석등', rad: 0.9, verb: '불 켜기', doing: '불을 붙이는 중…', icon: 'hand', solid: 0.55 },
  stele: { name: '비석', rad: 1.1, verb: '읽기', doing: '읽는 중…', icon: 'scroll', solid: 0.8 },
  bell: { name: '범종', rad: 1.6, verb: '울리기', doing: '당목을 당기는 중…', icon: 'hand', solid: 1.3 },
  wbell: { name: '물종', rad: 0.9, verb: '울리기', doing: '종을 울리는 중…', icon: 'hand', solid: 0.6 },
  bubble: { rad: 1 },
  clam: { name: '큰 조개', rad: 1.1, verb: '열기', doing: '조개를 여는 중…', icon: 'hand', solid: 0.8 },
  brazier: { name: '불씨 화로', rad: 1, verb: '불씨 들기', doing: '불씨를 담는 중…', icon: 'hand', solid: 0.7 },
  furnace: { name: '용광로', rad: 2, verb: '불씨 넣기', doing: '불씨를 넣는 중…', icon: 'hand', solid: 1.7 },
  lever: { name: '지렛대', rad: 1, verb: '당기기', doing: '지렛대를 당기는 중…', icon: 'hand', solid: 0.6 },
  post: { name: '', rad: 1.2, solid: 1.1 },
  stake: { name: '쇠말뚝', rad: 0.9, verb: '달구기', doing: '말뚝을 달구는 중…', icon: 'hand', solid: 0.45 },
  treasure: { name: '보물 궤', rad: 1.3, verb: '열기', doing: '궤를 여는 중…', icon: 'hand', solid: 0.9 },
  portal: { name: '돌아가는 길', rad: 1.3, verb: '나가기', icon: 'hand' },
  // 임무 현장
  trace: { name: '자취', rad: 1, verb: '살피기', doing: '자취를 살피는 중…', icon: 'hand' },
  ember: { name: '타다 남은 불씨', rad: 1, verb: '살피기', doing: '불씨를 살피는 중…', icon: 'hand' },
  sprout: { name: '산삼 동자', rad: 1, verb: '붙잡기', doing: '붉은 실을 묶는 중…', icon: 'hand' },
  sack: { name: '봇짐', rad: 0.9, verb: '챙기기', doing: '짐을 챙기는 중…', icon: 'hand' },
  dongi: { name: '물동이', rad: 0.8, verb: '이기', doing: '동이를 이는 중…', icon: 'water' },
  scroll: { name: '저승 장부', rad: 0.8, verb: '줍기', doing: '장부를 줍는 중…', icon: 'hand' },
  parcel: { name: '나를 짐', rad: 0.9, verb: '들기', doing: '짐을 드는 중…', icon: 'hand' },
  beacon: { name: '봉화대', rad: 1.1, verb: '불 붙이기', doing: '불을 붙이는 중…', icon: 'hand', solid: 0.75 },
  totem: { name: '말하는 장승', rad: 0.9, verb: '말 걸기', icon: 'scroll', solid: 0.5 },
  gong: { name: '징', rad: 0.9, verb: '치기', doing: '징채를 드는 중…', icon: 'hand', solid: 0.45 },
  scarecrow: { name: '허수아비', rad: 0.8, solid: 0.35 },
  lantern: { name: '혼불 등롱', rad: 0.9, solid: 0.5 },
  kiln: { name: '숯가마', rad: 2, solid: 1.7 },
  talkman: { name: '말하는 눈사람', rad: 0.95, verb: '말 걸기', icon: 'scroll', solid: 0.65 },
  strawman: { name: '허수아비', rad: 0.95, verb: '살피기', doing: '허수아비를 살피는 중…', icon: 'hand', solid: 0.4 },
  nest: { name: '회오리매 둥지', rad: 1.3, verb: '뒤지기', doing: '둥지를 뒤지는 중…', icon: 'hand', solid: 1.1 },
  claw: { name: '큰 웅덩이', rad: 1.6, verb: '살피기', doing: '웅덩이를 살피는 중…', icon: 'hand' },
  duck: { name: '말하는 솟대', rad: 0.9, verb: '말 걸기', icon: 'scroll', solid: 0.4 },
  trap: { name: '쇠덫', rad: 1, verb: '걷어 내기', doing: '덫을 푸는 중…', icon: 'hand' },
  cairn: { name: '돌무더기', rad: 1.1, solid: 0.8 },
  wlamp: { name: '물가의 등불', rad: 0.9, verb: '들여다보기', doing: '등불을 들여다보는 중…', icon: 'hand', solid: 0.3 },
  talkman2: { name: '꺼벙이 도깨비', rad: 0.95, verb: '말 걸기', icon: 'scroll', solid: 0.55 },
  bud: { name: '첫 새싹', rad: 0.9, verb: '눈 걷기', doing: '눈을 걷어 내는 중…', icon: 'hand' },
  // 해거름
  ripple: { name: '물그림자', rad: 1.2, verb: '들여다보기', doing: '얼음 밑을 들여다보는 중…', icon: 'hand' },
  tteok: { name: '흩어진 떡함지', rad: 0.9, verb: '줍기', doing: '떡을 주워 담는 중…', icon: 'hand' },
  sieve: { name: '장대', rad: 0.9, verb: '체 걸기', doing: '체를 거는 중…', icon: 'hand', solid: 0.35 },
  talkrabbit: { name: '절구 옆의 토끼', rad: 0.9, verb: '말 걸기', icon: 'scroll', solid: 0.5 },
  stonepile: { name: '고갯마루 돌무더기', rad: 1.1, verb: '돌 얹기', doing: '돌을 얹는 중…', icon: 'hand', solid: 0.75 },
  rope_ok: { name: '동아줄', rad: 1.2, verb: '잡고 오르기', doing: '줄을 당겨 보는 중…', icon: 'hand' },
  rope_bad: { name: '동아줄', rad: 1.2, verb: '잡고 오르기', doing: '줄을 당겨 보는 중…', icon: 'hand' },
  ...MIRI_PROPS,
  ...LATE_PROPS,
  ...GV_PROPS,
  ...DUN_PROPS,
  // 얼어붙은 산성
  boulder: { rad: 1.5, solid: 1.35 },
  icewall: { rad: 1 },
  // 섬거북의 등: 몸은 거북과 쇠사슬(titanfight.js)이 그리고 여기서는 손댈 자리만 빛낸다
  chain: { name: '쇠사슬', rad: 1.2, verb: '오르기', doing: '쇠사슬을 잡는 중…', icon: 'hand' },
  nail: { name: '헐거워진 쇠못', rad: 1, verb: '뽑기', doing: '온 힘을 다해 뽑는 중…', icon: 'hand' },
  hwacha: { name: '신기전 화차', rad: 1.5, verb: '쏘기', doing: '심지에 불을 붙이는 중…', icon: 'hand', solid: 1.1 },
};

// ---------------------------------------------------------------- 도형 창고
const cache = new Map();
// 이름마다 한 번만 빚는다. fn(B 빛 받는 부분, G 스스로 밝은 부분)
export function part(key, fn, line = true) {
  let e = cache.get(key);
  if (!e) { const B = new Builder(), G = new Builder(); fn(B, G); e = { b: B.build(), g: G.build() }; cache.set(key, e); }
  const o = new THREE.Group();
  if (e.b) { const m = new THREE.Mesh(e.b, fadeMaterial(baseMaterial())); m.castShadow = m.receiveShadow = true; o.add(m); if (line) { const l = new THREE.Mesh(outlineGeometry(e.b), propOutline({ thick: 0.022 })); l.userData.outline = true; o.add(l); } }
  if (e.g) o.add(new THREE.Mesh(e.g, glowMaterial()));
  return o;
}
// 불꽃: 붉은 겉불 세 갈래 위에 노란 속불을 겹친다. 눈밭처럼 환한 데서도 하얗게 타지 않게 겉불은 그대로 칠하고, 혀 모양은 결마다 비틀린다
const flameMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.94, depthWrite: false }), flameGeos = [];
function flameGeoOf(kind) {
  if (flameGeos[kind]) return flameGeos[kind];
  const rows = [[0.02, 0], [0.19, 0.05], [0.265, 0.17], [0.235, 0.33], [0.16, 0.5], [0.085, 0.68], [0.03, 0.84], [0, 0.95]], g = new THREE.LatheGeometry(rows.map(([x, y]) => new THREE.Vector2(x, y)), 12), pos = g.attributes.position, col = new Float32Array(pos.count * 3), [lo, mid, hi] = [['#ff9a26', '#ff6a1c', '#e23a14'], ['#fff0a8', '#ffcf4a', '#ff9a2a']][kind].map((v) => new THREE.Color(v)), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(x, z), u = Math.min(1, y / 0.9), r = Math.hypot(x, z) * (1 + 0.2 * Math.sin(a * 3 + y * 7) * u), tw = y * 1.1;
    pos.setXYZ(i, Math.sin(a + tw) * r + Math.sin(y * 4.2) * 0.07 * u, y, Math.cos(a + tw) * r); c.copy(lo).lerp(mid, Math.min(1, u * 2)); if (u > 0.5) c.lerp(hi, (u - 0.5) * 2); col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return (flameGeos[kind] = g);
}
export function flame(size = 1) {
  // [갈래, x, z, 굵기, 키, 도는 각]
  const g = new THREE.Group(), ms = [[0, 0, 0, 1, 1, 0], [0, 0.13, 0.05, 0.6, 0.66, 2.2], [0, -0.1, -0.09, 0.56, 0.58, 4.1], [1, 0, 0.02, 0.6, 0.62, 1]].map(([k, x, z, w, h, a], i) => { const m = new THREE.Mesh(flameGeoOf(k), flameMat); m.position.set(x, 0, z); m.rotation.y = a; m.renderOrder = 4 + i; g.add(m); return [m, w, h]; });
  let t = Math.random() * 9;
  g.scale.setScalar(size); g.userData.k = 1;
  g.userData.tick = (dt) => { t += dt; ms.forEach(([m, w, h], i) => { const q = 0.9 + 0.14 * Math.sin(t * (8 + i * 2.6) + i * 2) + 0.06 * Math.sin(t * 17 + i); m.scale.set(w * (1.12 - q * 0.12), h * q, w * (1.12 - q * 0.12)); m.rotation.z = Math.sin(t * (4.4 + i) + i) * 0.12; m.rotation.y += dt * (i % 2 ? 1.6 : -1.3); }); };
  g.userData.tick(0); return g;
}
// 바닥에 깔리는 빛 고리
let glowTex = null;
export function halo(r, color, a = 0.8) {
  if (!glowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, 'rgba(255,255,255,0.36)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
    glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace;
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: glowTex, color, transparent: true, opacity: a, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  m.rotation.x = -PI / 2; m.position.y = 0.06; m.renderOrder = 3;
  return m;
}
// 손댈 자리: 바닥의 빛, 위로 옅어지는 빛기둥, 까딱이는 화살표
function beam(color, r, top) {
  const g = new THREE.Group(), h = halo(r, color, 0.7), mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, vertexColors: true });
  const geo = new THREE.CylinderGeometry(r * 0.56, r * 0.42, 1.7, 24, 1, true).translate(0, 0.85, 0), n = geo.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.fill(geo.attributes.position.getY(i) < 1 ? 1 : 0, i * 3, i * 3 + 3); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const c = new THREE.Mesh(geo, mat), a = part('beam:arrow', (B, G) => { G.cone(0.5, 0.74, 4, '#ffe48a', { pos: [0, 0, 0], rot: [PI, 0, 0] }); G.box(0.24, 0.46, 0.24, '#ffe48a', { pos: [0, 0.5, 0] }); }, false); g.add(h, c, a);
  let t = 0, on = 1, k = 1;
  return { group: g, height: top + 0.5, update(dt) { t += dt; k += (on - k) * Math.min(1, dt * 5); h.material.opacity = (0.55 + 0.2 * Math.sin(t * 4)) * k; mat.opacity = (0.34 + 0.1 * Math.sin(t * 4)) * k; a.position.y = top + Math.abs(Math.sin(t * 3.4)) * 0.5; a.rotation.y = t * 1.6; a.scale.setScalar(Math.max(0.001, k)); }, setState(s) { on = s ? 0 : 1; }, dispose() { geo.dispose(); mat.dispose(); h.geometry.dispose(); h.material.dispose(); g.removeFromParent(); } };
}
const burst = (game, ent, y, color, n = 16) => { if (!game || !ent) return; game.fx.sparks(ent.x, ent.y + y, ent.z, { color, n, speed: 3.6, life: 0.5, gravity: 5 }); game.fx.glints(ent.x, ent.y + y, ent.z, { color, n: 8, rad: 0.6, life: 0.7, rise: 1.8 }); };
// 살피거나 줍는 작은 물건: 멀리서도 눈에 띄게 반짝이고, 손대고 나면 빛을 잃는다
function clue(g, color, sound, fire = null) {
  const h = halo(1.7, color, 0.5); g.add(h); let t = Math.random() * 4, k = 1, want = 1, tick = 0, G = null, E = null;
  return { group: g, height: 1.2, update(dt) { t += dt; k += (want - k) * Math.min(1, dt * 4); h.material.opacity = (0.4 + 0.2 * Math.sin(t * 3)) * k; if (fire) { fire.userData.tick(dt); fire.scale.setScalar(0.42 * Math.max(0.15, k)); } if (want && G && (tick -= dt) < 0) { tick = 0.5; G.fx.glints(E.x, E.y + 0.5, E.z, { color, n: 2, rad: 0.7, life: 1.2, size: 0.2, rise: 1.1 }); } },
    setState(s, now, game, ent) { G = game; E = ent; if (!now && s && want && near(game, ent)) { game.sfx.play(sound); burst(game, ent, 0.5, color, 12); } want = s ? 0 : 1; if (now) k = want; }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
}
const near = (game, ent, d = 30) => !!(game && ent && game.ents.me && Math.hypot(game.ents.me.x - ent.x, game.ents.me.z - ent.z) < d);

const mixHex = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
function skyRope(ok) {
  const H = 30, g = new THREE.Group(), b = part('skyrope' + ok, (B) => {
    const pts = Array.from({ length: 11 }, (_, i) => { const v = i / 10; return [Math.sin(v * 6) * 0.16 * (1 - v), 0.5 + (H - 0.5) * v, Math.cos(v * 5) * 0.14 * (1 - v), 0.15 * (1 - v * 0.7)]; }), [c0, c1] = ok ? ['#8f5c22', '#f2cf7c'] : ['#4a3826', '#b4965c'];
    twisted(B, pts, (v, k) => mixHex(c0, ok || Math.sin(v * 90) < 0.5 ? c1 : '#6d6a48', k), { turns: 24, seg: 12, sub: 14, deep: 0.3 });
    frayed(B, pts[0][0], 0.55, pts[0][2], 0.13, ok ? 9 : 15, ok ? 0.32 : 0.5, c1, c0, true, ok ? 2 : 6);
    if (!ok) for (let i = 0; i < 12; i++) { const y = 0.9 + i * 0.42, a = i * 2.1; B.tube([Math.cos(a) * 0.12, y, 0.14 + Math.sin(a) * 0.12], [Math.cos(a) * 0.26, y - 0.16, 0.14 + Math.sin(a) * 0.26], 0.02, 0.004, 4, i % 2 ? c1 : c0); }
  }), h = halo(2, '#ffe0a0', 0.5); g.add(b, h); let t = Math.random() * 5, G = null, E = null, tick = 0, drop = 0;
  return { group: g, height: 2.6, update(dt) { t += dt; b.position.y = drop < 1 ? (1 - (drop = Math.min(1, drop + dt * 1.4))) ** 2 * 22 : 0; b.rotation.z = Math.sin(t * 1.3) * 0.012; h.material.opacity = 0.35 + 0.15 * Math.sin(t * 3);
    if (G && E && (tick -= dt) < 0) { tick = ok ? 0.22 : 0.34; const y = E.y + 0.8 + Math.random() * 3; if (ok) G.fx.glints(E.x, y, E.z, { color: '#ffe48a', n: 2, rad: 0.35, life: 0.8, rise: 0.5 }); else G.fx.shards(E.x, y, E.z, { color: '#7a6240', color2: '#3a2c20', n: 2, speed: 0.6, size: 0.07, gravity: 5, life: 0.8 }); } },
    setState(s, now, game, ent) { G = game; E = ent; if (now) drop = 1; }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
}
const ST = { a: '#b6b4a8', d: '#87857b', l: '#d8d5c8', wood: '#8a5a3c', woodD: '#573624', gold: '#f2c650', iron: '#4a4f5c', ironL: '#8b94a4', red: '#c4402f', bronze: '#6f8a6a', bronzeL: '#a8bf8c', bronzeD: '#4d6550' };
const BUILD = {
  // ---- 길목의 문: 돌기둥 둘에 홍살을 두른 쇠창살. 열리면 땅속으로 가라앉는다
  gate() {
    const g = new THREE.Group();
    g.add(part('gate:frame', (B, G) => {
      for (const s of [1, -1]) {
        B.box(1.2, 0.5, 1.2, ST.d, { pos: [s * 4.2, 0.25, 0] }); B.cyl(0.42, 0.5, 4.2, 10, ST.a, { pos: [s * 4.2, 2.5, 0] });
        B.box(1.05, 0.26, 1.05, ST.l, { pos: [s * 4.2, 4.66, 0] }); B.box(0.8, 0.24, 0.8, ST.d, { pos: [s * 4.2, 4.42, 0] });
        G.box(0.12, 1.0, 0.03, '#ffcf6a', { pos: [s * 4.2, 2.6, 0.45] }); G.box(0.12, 1.0, 0.03, '#ffcf6a', { pos: [s * 4.2, 2.6, -0.45] });
      }
      B.box(10.4, 0.34, 0.5, ST.red, { pos: [0, 4.95, 0] }); B.box(9.6, 0.24, 0.4, '#8f2d25', { pos: [0, 4.42, 0] });
      for (let i = -7; i <= 7; i++) { B.box(0.1, 1.15 - Math.abs(i) * 0.035, 0.1, ST.red, { pos: [i * 0.5, 5.3, 0] }); B.cone(0.09, 0.24, 4, ST.gold, { pos: [i * 0.5, 5.98 - Math.abs(i) * 0.018, 0] }); }
      B.orb(0.42, ST.gold, { pos: [0, 4.95, 0], scale: [1, 1, 0.75] }, 14, 8); B.orb(0.3, ST.red, { pos: [0, 4.95, 0.12], scale: [1, 1, 0.75] }, 12, 8);
    }));
    const bars = part('gate:bars', (B) => {
      for (let i = -6; i <= 6; i++) { B.box(0.15, 4.0, 0.15, ST.woodD, { pos: [i * 0.58, 2.0, 0] }); B.cone(0.13, 0.3, 4, ST.iron, { pos: [i * 0.58, 4.12, 0] }); }
      for (const y of [0.6, 1.9, 3.3]) { B.box(7.5, 0.26, 0.24, ST.wood, { pos: [0, y, 0] }); for (let i = -6; i <= 6; i += 2) for (const z of [0.14, -0.14]) B.orb(0.075, ST.gold, { pos: [i * 0.58, y, z] }, 6, 4); }
    });
    // 봉인: 부적 무늬의 막
    const seal = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 4), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 1 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float t, k; varying vec2 v; void main(){ vec2 p = (v - 0.5) * vec2(7.4, 4.0); float d = length(p);
        float ring = smoothstep(0.06, 0.0, abs(d - 1.25)) + smoothstep(0.04, 0.0, abs(d - 1.05)); float a = atan(p.y, p.x) + t * 0.4;
        float tri = smoothstep(0.12, 0.0, abs(fract(a * 8.0 / 6.2832) - 0.5) - 0.28) * smoothstep(0.03, 0.0, abs(d - 1.45) - 0.07);
        float flow = 0.5 + 0.5 * sin(p.y * 5.0 - t * 2.4 + sin(p.x * 2.0 + t)); float edge = smoothstep(0.0, 0.14, v.x) * smoothstep(0.0, 0.14, 1.0 - v.x);
        gl_FragColor = vec4(vec3(1.0, 0.62, 0.26) * (ring * 0.9 + tri * 0.9 + 0.1 + flow * 0.12) * edge * k, 1.0); }`,
    }));
    seal.position.y = 2; seal.renderOrder = 5; bars.add(seal);
    g.add(bars);
    let open = 0, want = 0;
    return {
      group: g, height: 5, update(dt) { seal.material.uniforms.t.value += dt; if (open !== want) { open = Math.min(want, open + dt / 1.6); bars.position.y = -4.4 * ease(open); bars.position.x = open < 1 ? Math.sin(open * 90) * 0.025 : 0; seal.material.uniforms.k.value = Math.max(0, 1 - open * 2.4); bars.visible = open < 1; } },
      setState(s, now, game, ent) { want = s ? 1 : 0; if (now) { open = want - 1e-4; } else if (s && near(game, ent, 45)) { game.sfx.play('gate'); game.cam.addShake(0.25); for (const k of [-3, -1, 1, 3]) game.fx.dust(ent.x + Math.cos(ent.r) * k, ent.y, ent.z - Math.sin(ent.r) * k, { n: 5 }); } },
      dispose() { seal.geometry.dispose(); seal.material.dispose(); },
    };
  },

  // ---- 석등
  lamp() {
    const g = part('lamp', (B) => {
      B.cyl(0.62, 0.72, 0.22, 8, ST.d, { pos: [0, 0.11, 0] }); B.cyl(0.4, 0.58, 0.2, 8, ST.a, { pos: [0, 0.32, 0] });
      B.cyl(0.17, 0.2, 0.85, 8, ST.a, { pos: [0, 0.84, 0] }); B.cyl(0.5, 0.26, 0.24, 8, ST.l, { pos: [0, 1.38, 0] });
      for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2; B.box(0.12, 0.5, 0.12, ST.a, { pos: [Math.sin(a) * 0.36, 1.74, Math.cos(a) * 0.36], rot: [0, a, 0] }); }
      B.cyl(0.42, 0.42, 0.08, 8, ST.d, { pos: [0, 1.52, 0] }); B.cyl(0.3, 0.74, 0.28, 8, ST.d, { pos: [0, 2.12, 0] }); B.cyl(0.1, 0.3, 0.16, 8, ST.a, { pos: [0, 2.32, 0] }); B.orb(0.12, ST.l, { pos: [0, 2.48, 0] }, 8, 6);
      B.orb(0.24, '#7fae58', { pos: [0.34, 2.2, -0.1], scale: [1, 0.35, 1] }, 7, 4);
    });
    const f = flame(0.52); f.position.y = 1.56; const h = halo(2.6, '#ffb04a', 0); h.position.y = 0.05; g.add(f, h);
    let k = 0, want = 0;
    return { group: g, height: 2.6, update(dt) { f.userData.tick(dt); k += (want - k) * Math.min(1, dt * 6); f.scale.setScalar(0.52 * Math.max(0.001, k)); f.visible = k > 0.02; h.material.opacity = 0.5 * k; },
      setState(s, now, game, ent) { if (!now && s !== want && near(game, ent)) { game.sfx.play(s ? 'ignite' : 'snuff'); if (s) burst(game, ent, 1.8, '#ffb04a', 10); else game.fx.smoke(ent.x, ent.y + 1.8, ent.z, { n: 3 }); } want = s ? 1 : 0; if (now) k = want; }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },

  // ---- 비석(거북 받침)
  stele() {
    const g = part('stele', (B, G) => {
      B.orb(1, ST.d, { pos: [0, 0.3, 0], scale: [0.95, 0.42, 1.2] }, 14, 7); B.orb(0.32, ST.a, { pos: [0, 0.42, 1.3], scale: [0.85, 0.8, 1.1] }, 10, 7);
      for (const s of [1, -1]) { B.orb(0.05, '#3a3a34', { pos: [s * 0.18, 0.52, 1.52] }, 6, 4); for (const z of [0.75, -0.7]) B.orb(0.28, ST.a, { pos: [s * 0.85, 0.16, z], scale: [1.2, 0.6, 1] }, 8, 5); }
      B.box(1.15, 1.9, 0.32, ST.a, { pos: [0, 1.55, 0] }); B.box(1.36, 0.34, 0.5, ST.l, { pos: [0, 2.62, 0] }); B.orb(0.5, ST.l, { pos: [0, 2.74, 0], scale: [1.2, 0.5, 0.42] }, 12, 6);
      B.box(0.98, 1.62, 0.02, '#4a4a44', { pos: [0, 1.52, 0.165] });
      // 새긴 글: 한 줄씩 가로로 읽는다
      ['등불을', '켜면', '길이', '열린다'].forEach((line, r) => hangul(line).forEach((segs, c, l) => { const x = (c - (l.length - 1) / 2) * 0.3, y = 2.1 - r * 0.385; for (const [a, b, e, f] of segs) G.box(Math.hypot((e - a) * 0.115, (f - b) * 0.135) + 0.022, 0.028, 0.012, '#ffdf9a', { pos: [x + (a + e) * 0.0575, y + (b + f) * 0.0675, 0.18], rot: [0, 0, Math.atan2((f - b) * 0.135, (e - a) * 0.115)] }); }));
    });
    const h = halo(2.4, '#ffdf9a', 0.3); g.add(h); let t = 0;
    return { group: g, height: 3, update(dt) { t += dt; h.material.opacity = 0.28 + 0.1 * Math.sin(t * 2); }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },

  // ---- 범종(종틀과 당목)
  bell() {
    const g = part('bell:frame', (B) => {
      for (const s of [1, -1]) for (const z of [0.9, -0.9]) { B.box(0.3, 3.9, 0.3, ST.red, { pos: [s * 1.75, 1.95, z], rot: [z > 0 ? -0.06 : 0.06, 0, s * 0.05] }); B.box(0.6, 0.26, 0.6, ST.a, { pos: [s * 1.84, 0.13, z * 1.07] }); }
      B.box(4.6, 0.36, 0.42, ST.wood, { pos: [0, 3.9, 0] }); for (const s of [1, -1]) { B.box(0.32, 0.28, 2.6, ST.wood, { pos: [s * 1.68, 3.72, 0] }); B.box(0.24, 0.22, 2.0, '#2f9a7c', { pos: [s * 1.72, 2.9, 0] }); }
      for (const s of [1, -1]) B.box(5.0, 0.14, 1.75, '#46566f', { pos: [0, 4.36, s * 0.72], rot: [s * 0.5, 0, 0] }); B.box(5.1, 0.24, 0.3, '#e2e3da', { pos: [0, 4.76, 0] });
    });
    const swing = new THREE.Group(); swing.position.y = 3.72;
    const bell = part('bell:bell', (B) => {
      B.lathe([[0, -0.32], [0.42, -0.36], [0.72, -0.5], [0.84, -0.8], [0.9, -1.4], [0.94, -2.0], [1.0, -2.36], [1.05, -2.48], [0.92, -2.5], [0.84, -2.0], [0.7, -0.8]].reverse(), 20, ST.bronze);
      for (const [y, r] of [[-0.62, 0.79], [-0.94, 0.88], [-2.24, 0.99]]) B.add(new THREE.TorusGeometry(r, 0.045, 6, 24), ST.bronzeL, { pos: [0, y, 0], rot: [PI / 2, 0, 0] });
      for (let i = 0; i < 4; i++) { const a = (i * PI) / 2 + PI / 4; for (let j = 0; j < 9; j++) B.orb(0.045, ST.bronzeL, { pos: [Math.sin(a + ((j % 3) - 1) * 0.17) * 0.885, -1.08 - Math.floor(j / 3) * 0.15, Math.cos(a + ((j % 3) - 1) * 0.17) * 0.885] }, 6, 4); }
      for (let i = 0; i < 2; i++) { const a = (i * PI) + PI / 2; B.orb(0.21, ST.bronzeL, { pos: [Math.sin(a) * 0.93, -1.86, Math.cos(a) * 0.93], scale: [0.4, 1, 1] }, 10, 6); }
      B.add(new THREE.TorusGeometry(0.17, 0.06, 6, 14), ST.bronzeD, { pos: [0, -0.2, 0] });
    });
    swing.add(bell); g.add(swing);
    const log = part('bell:log', (B) => { B.cyl(0.14, 0.14, 1.5, 8, ST.woodD, { pos: [0, 1.85, 2.05], rot: [PI / 2, 0, 0] }); B.cyl(0.17, 0.17, 0.14, 8, ST.gold, { pos: [0, 1.85, 1.4], rot: [PI / 2, 0, 0] }); for (const z of [1.7, 2.4]) B.cyl(0.022, 0.022, 2.0, 4, '#e4cc88', { pos: [0, 2.85, z] }); });
    g.add(log);
    let a = 0, v = 0, l = 0;
    return { group: g, height: 4.6, update(dt) { v += (-a * 16 - v * 0.9) * dt; a += v * dt; swing.rotation.x = a; l *= Math.exp(-dt * 3); log.position.z = -l; }, flash() {}, impact(k = 0.5) { v += k * 0.7; }, setState(s, now) { if (!now && s) { v -= 1.2; l = 0.45; } }, ring() { v -= 1.5; l = 0.45; } };
  },

  // ---- 물종: 산호 받침에 걸린 옥종
  wbell() {
    const g = part('wbell:stand', (B) => {
      rockBlob(B, { p: [0, 0.16, 0], r: 0.62, s: [1, 0.45, 1], seed: 4, c0: '#5a7f92', c1: '#a8cdd0' });
      const cor = (s, c) => { B.tube([s * 0.42, 0.15, 0], [s * 0.6, 1.3, 0], 0.13, 0.1, 7, c); B.tube([s * 0.6, 1.3, 0], [s * 0.36, 2.1, 0], 0.1, 0.07, 7, c); B.tube([s * 0.36, 2.1, 0], [0, 2.32, 0], 0.075, 0.07, 7, c); B.tube([s * 0.58, 1.1, 0], [s * 0.86, 1.62, 0.1], 0.07, 0.035, 6, c); B.orb(0.05, '#ffd0c4', { pos: [s * 0.87, 1.66, 0.1] }, 6, 4); B.tube([s * 0.5, 1.7, 0], [s * 0.74, 2.2, -0.08], 0.055, 0.03, 6, c); B.orb(0.045, '#ffd0c4', { pos: [s * 0.75, 2.24, -0.08] }, 6, 4); };
      cor(1, '#ff7f78'); cor(-1, '#f0686a');
    });
    const sw = new THREE.Group(); sw.position.y = 2.3;
    sw.add(part('wbell:bell', (B, G) => { B.lathe([[0, -0.1], [0.16, -0.14], [0.27, -0.34], [0.31, -0.7], [0.36, -0.9], [0.31, -0.9], [0.24, -0.5]].reverse(), 14, '#4fb8a4'); for (const [y, r] of [[-0.36, 0.28], [-0.8, 0.345]]) B.add(new THREE.TorusGeometry(r, 0.025, 5, 16), ST.gold, { pos: [0, y, 0], rot: [PI / 2, 0, 0] }); G.orb(0.07, '#bff6ff', { pos: [0, -0.98, 0] }, 8, 6); }));
    const h = halo(3, '#5ad8ff', 0), hb = halo(0.95, '#8aeaff', 0); hb.rotation.x = 0; hb.position.set(0, 1.75, 0); g.add(sw, h, hb);
    let k = 0, want = 0, t = 0, u = false;
    return { group: g, height: 2.5, update(dt, cam) { t += dt; k += (want - k) * Math.min(1, dt * 5); sw.rotation.x = Math.sin(t * 7) * 0.34 * k + Math.sin(t * 1.4) * 0.04; h.material.opacity = 0.7 * k; hb.material.opacity = 0.6 * k + (u ? 0.14 + 0.08 * Math.sin(t * 4) : 0); void cam; },
      setState(s, now, game, ent) { u = !!ent?.usable && !s; if (!now && s && !want && near(game, ent, 40)) { game.sfx.play('chime'); game.fx.ring(ent.x, ent.z, { rad: 5, color: '#7ae8ff', life: 0.8 }); burst(game, ent, 1.6, '#9af0ff', 10); } want = s ? 1 : 0; if (now) k = want; }, dispose() { for (const m of [h, hb]) { m.geometry.dispose(); m.material.dispose(); } } };
  },

  // ---- 물방울 자리
  bubble() {
    const g = part('bubble', (B, G) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; B.orb(0.2, i % 2 ? '#ffe0c8' : '#f2a89a', { pos: [Math.sin(a) * 2.5, 0.06, Math.cos(a) * 2.5], scale: [1, 0.45, 1] }, 8, 5); } G.add(new THREE.TorusGeometry(2.3, 0.03, 4, 40), '#6adcf0', { pos: [0, 0.07, 0], rot: [PI / 2, 0, 0] }); });
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 }, t: { value: 0 } },
      vertexShader: 'varying vec3 n, e, p; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; e = -m.xyz; p = position; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform float k, t; varying vec3 n, e, p; void main(){ float f = 1.0 - abs(dot(normalize(n), normalize(e))); float w = 0.5 + 0.5 * sin(p.y * 4.0 + p.x * 2.0 + t * 2.0); vec3 c = mix(vec3(0.35, 0.85, 1.0), vec3(0.95, 0.75, 1.0), w * f); gl_FragColor = vec4(c, (0.1 + f * f * 0.75 + w * 0.05) * k); }' });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.7, 28, 14, 0, TAU, 0, PI / 2), mat); dome.renderOrder = 6;
    const h = halo(4, '#6ae4ff', 0); g.add(dome, h);
    let k = 0, want = 0;
    return { group: g, height: 2.7, update(dt) { k += (want - k) * Math.min(1, dt * 5); mat.uniforms.k.value = k; mat.uniforms.t.value += dt; dome.visible = k > 0.02; dome.scale.setScalar(Math.max(0.01, k * (1 + 0.02 * Math.sin(mat.uniforms.t.value * 4)))); h.material.opacity = 0.8 * k; },
      setState(s, now, game, ent) { if (!now && s && near(game, ent, 40)) game.sfx.play('bubble'); want = s ? 1 : 0; }, dispose() { dome.geometry.dispose(); mat.dispose(); h.geometry.dispose(); h.material.dispose(); } };
  },

  // ---- 큰 조개. 1 은 숨을 쉰다
  clam() {
    const shell = (B, up) => { const n = 22, c1 = '#7d6f9a', c2 = '#b7a6cc'; for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.5; B.orb(1, i % 2 ? c1 : c2, { pos: [Math.sin(a) * 0.52, up * 0.16, Math.cos(a) * 0.52 + 0.05], scale: [0.2, 0.2, 0.52], rot: [0, a, 0], order: 'YXZ' }, 8, 6); } B.orb(1, c1, { pos: [0, up * 0.13, 0.22], scale: [0.78, 0.26, 0.66] }, n, 8); B.orb(0.2, '#5c5078', { pos: [0, up * 0.1, -0.36], scale: [1.6, 0.8, 0.8] }, 10, 6); };
    const g = part('clam:low', (B, G) => { shell(B, 1); B.orb(1, '#f6c8d0', { pos: [0, 0.3, 0.24], scale: [0.66, 0.1, 0.56] }, 14, 6); void G; });
    const top = new THREE.Group(); top.position.set(0, 0.34, -0.4);
    const lid = part('clam:top', (B) => { shell(B, 1); B.orb(1, '#f2bcc8', { pos: [0, 0.02, 0.22], scale: [0.68, 0.06, 0.58] }, 14, 5); }); lid.position.set(0, 0, 0.4); lid.scale.y = 1; top.add(lid);
    const pearl = part('clam:pearl', (B, G) => { G.orb(0.21, '#fff4ff', { pos: [0, 0.5, 0.2] }, 14, 10); }); const h = halo(1.8, '#ffd8ff', 0);
    g.add(top, pearl, h);
    let s0 = 0, a = 0.1, t = Math.random() * 9, tick = 0, G = null, E = null;
    return { group: g, height: 1.1, update(dt) {
      t += dt; const breath = Math.max(0, Math.sin(t * 1.5)), want = s0 >= 2 ? 1.15 : s0 === 1 ? 0.06 + 0.2 * breath : 0.05;
      a += (want - a) * Math.min(1, dt * (s0 >= 2 ? 6 : 8)); top.rotation.x = -a; pearl.visible = s0 === 2 || (s0 === 1 && a > 0.12); h.material.opacity = s0 === 2 ? 0.7 : s0 === 1 ? breath * 0.4 : 0;
      if (s0 === 1 && G && (tick -= dt) < 0) { tick = 0.35 + Math.random() * 0.4; if (breath > 0.3) G.fx.glints(E.x, E.y + 0.6, E.z, { color: '#d8f6ff', n: 2, rad: 0.4, life: 1.1, size: 0.16, rise: 1.4 }); }
    }, setState(s, now, game, ent) { G = game; E = ent; if (!now && s !== s0 && s >= 2 && near(game, ent)) { game.sfx.play(s === 2 ? 'chime' : 'thud'); burst(game, ent, 0.7, s === 2 ? '#ffe0ff' : '#8a9ab0', 12); } s0 = s; if (now && s >= 2) a = 1.15; }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },

  // ---- 불씨 화로
  brazier() {
    const g = part('brazier', (B, G) => { for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; B.tube([Math.sin(a) * 0.55, 0, Math.cos(a) * 0.55], [Math.sin(a) * 0.3, 0.7, Math.cos(a) * 0.3], 0.07, 0.06, 6, ST.iron); } B.lathe([[0, 0.55], [0.4, 0.6], [0.62, 0.86], [0.7, 1.06], [0.62, 1.06], [0.5, 0.9], [0, 0.86]], 14, ST.iron); B.add(new THREE.TorusGeometry(0.67, 0.05, 6, 18), ST.gold, { pos: [0, 1.05, 0], rot: [PI / 2, 0, 0] }); for (let i = 0; i < 7; i++) G.orb(0.17, i % 2 ? '#ff7a2a' : '#ffb03a', { pos: [Math.sin(i * 2.4) * 0.34, 0.98, Math.cos(i * 2.4) * 0.34], scale: [1, 0.6, 1] }, 7, 5); });
    const f = flame(1.25); f.position.y = 1.0; const h = halo(3.4, '#ff8a3a', 0.6); g.add(f, h);
    return { group: g, height: 2.2, update(dt) { f.userData.tick(dt); }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },

  // ---- 용광로: 불씨가 들어갈수록 타오른다
  furnace() {
    const g = part('furnace', (B, G) => {
      B.lathe([[0, 0], [1.75, 0], [1.8, 0.4], [1.62, 1.3], [1.25, 2.3], [0.85, 3.1], [0.78, 3.7], [0.9, 3.78], [0.9, 3.95], [0.62, 3.95], [0.6, 3.5]], 12, '#8a6a5a');
      for (const [y, r] of [[0.42, 1.8], [1.35, 1.63], [2.35, 1.25]]) B.add(new THREE.TorusGeometry(r, 0.09, 6, 24), ST.iron, { pos: [0, y, 0], rot: [PI / 2, 0, 0] });
      for (let i = 0; i < 24; i++) { const a = i * 2.4, y = 0.25 + (i % 8) * 0.32, r = lerp(1.78, 1.2, y / 2.6); if (Math.cos(a) > 0.72 && y < 1.5) continue; B.box(0.42, 0.2, 0.12, i % 3 ? '#a5806c' : '#6f5448', { pos: [Math.sin(a) * r, y, Math.cos(a) * r], rot: [0, a, 0] }); }
      B.box(1.5, 1.35, 0.5, ST.iron, { pos: [0, 0.75, 1.55] }); B.box(1.1, 0.95, 0.3, '#1c1412', { pos: [0, 0.75, 1.72] }); B.box(1.8, 0.24, 0.8, ST.a, { pos: [0, 0.12, 1.8] }); for (const s of [1, -1]) B.orb(0.09, ST.gold, { pos: [s * 0.62, 1.3, 1.8] }, 7, 5);
      G.box(0.9, 0.12, 0.06, '#ff6a1a', { pos: [0, 0.36, 1.86] });
    });
    const f = flame(1); f.position.set(0, 0.36, 1.8); const top = flame(1); top.position.y = 3.7; const h = halo(4, '#ff7a2a', 0.2); h.position.z = 2; g.add(f, top, h);
    let k = 0, want = 0;
    return { group: g, height: 4.2, update(dt) { f.userData.tick(dt); top.userData.tick(dt); k += (want - k) * Math.min(1, dt * 3); f.scale.setScalar(0.45 + k * 0.32); top.scale.setScalar(Math.max(0.001, k * 0.75)); top.visible = k > 0.05; h.material.opacity = 0.2 + k * 0.25; },
      setState(s, now, game, ent) { if (!now && s > want && near(game, ent, 40)) { game.sfx.play('ignite'); burst(game, ent, 1.0, '#ff9a3a', 22); game.cam.addShake(0.15); } want = s; if (now) k = s; }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },

  // ---- 지렛대
  lever() {
    const g = part('lever', (B) => { B.box(1.1, 0.3, 0.9, ST.d, { pos: [0, 0.15, 0] }); for (const s of [1, -1]) { B.box(0.16, 0.9, 0.5, ST.iron, { pos: [s * 0.32, 0.7, 0] }); B.cyl(0.12, 0.12, 0.1, 10, ST.gold, { pos: [s * 0.44, 0.9, 0], rot: [0, 0, PI / 2] }); } B.cyl(0.26, 0.26, 0.4, 12, ST.ironL, { pos: [0, 0.9, 0], rot: [0, 0, PI / 2] }); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; B.box(0.36, 0.1, 0.1, ST.iron, { pos: [0, 0.9 + Math.sin(a) * 0.27, Math.cos(a) * 0.27], rot: [-a, 0, 0] }); } });
    const arm = part('lever:arm', (B, G) => { B.cyl(0.055, 0.075, 1.5, 7, ST.ironL, { pos: [0, 0.75, 0] }); B.orb(0.15, ST.red, { pos: [0, 1.55, 0] }, 10, 7); G.orb(0.05, '#ffd86a', { pos: [0, 1.6, 0.12] }, 6, 4); }); arm.position.y = 0.9; g.add(arm);
    let a = 0.75, want = 0.75;
    return { group: g, height: 2.3, update(dt) { a += (want - a) * Math.min(1, dt * 7); arm.rotation.x = a; }, setState(s, now, game, ent) { want = s ? -0.85 : 0.75; if (now) a = want; else if (s && near(game, ent, 40)) { game.sfx.play('gate'); game.fx.sparks(ent.x, ent.y + 0.9, ent.z, { n: 14 }); } } };
  },

  // ---- 돌기둥(돌미륵이 들이받는다)
  post() {
    const g = new THREE.Group();
    const full = part('post', (B) => { B.cyl(1.25, 1.35, 0.4, 10, ST.d, { pos: [0, 0.2, 0] }); B.cyl(0.8, 0.92, 4.4, 12, ST.a, { pos: [0, 2.6, 0] }); for (const [y, c] of [[0.62, ST.gold], [4.5, ST.gold]]) B.cyl(0.9, 0.95, 0.16, 12, c, { pos: [0, y, 0] }); B.box(2.0, 0.34, 2.0, ST.red, { pos: [0, 4.95, 0] }); B.box(1.5, 0.3, 1.5, '#2f9a7c', { pos: [0, 4.66, 0] }); for (let i = 0; i < 5; i++) B.orb(0.18, '#7fae58', { pos: [Math.sin(i * 1.7) * 0.84, 0.9 + i * 0.55, Math.cos(i * 1.7) * 0.84], scale: [1.2, 1.6, 0.5], rot: [0, i * 1.7, 0] }, 6, 4); });
    const bits = part('post:bits', (B) => { B.cyl(1.25, 1.35, 0.4, 10, ST.d, { pos: [0, 0.2, 0] }); B.cyl(0.5, 0.92, 0.7, 9, ST.a, { pos: [0.1, 0.7, 0] }); for (let i = 0; i < 9; i++) { const a = i * 2.3, r = 1.2 + (i % 3) * 0.55; rockBlob(B, { p: [Math.sin(a) * r, 0.2, Math.cos(a) * r], r: 0.3 + (i % 4) * 0.1, seed: i + 3, detail: 0 }); } B.cyl(0.78, 0.8, 1.6, 12, ST.a, { pos: [1.9, 0.72, -0.8], rot: [PI / 2, 0.7, 0], order: 'YXZ' }); });
    bits.visible = false; g.add(full, bits); let rise = 1;
    return { group: g, height: 5, solidOff: () => bits.visible, update(dt) { if (rise < 1) { rise = Math.min(1, rise + dt / 1.2); full.position.y = -5 * (1 - ease(rise)); } },
      setState(s, now, game, ent) { full.visible = !s; bits.visible = !!s; if (now) return; if (s) { game?.sfx.play('crash'); game?.cam.addShake(0.6); for (let i = 0; i < 5; i++) game?.fx.debris(ent.x, ent.y + 0.8 + i * 0.8, ent.z, { p: 1, size: 1.8, mat: 'stone', tint: ST.a, tint2: ST.l }); game?.fx.dust(ent.x, ent.y + 0.3, ent.z, { n: 16 }); } else { rise = 0; full.position.y = -5; game?.fx.dust(ent.x, ent.y, ent.z, { n: 8 }); } } };
  },

  // ---- 쇠말뚝: 1 달궈짐, 2 먹힘
  stake() {
    const g = part('stake:base', (B) => { B.cyl(0.55, 0.65, 0.3, 8, ST.d, { pos: [0, 0.15, 0] }); B.cyl(0.2, 0.22, 0.3, 8, ST.iron, { pos: [0, 0.42, 0] }); });
    const cold = part('stake:cold', (B) => { B.cyl(0.17, 0.2, 2.1, 8, ST.ironL, { pos: [0, 1.4, 0] }); for (const y of [0.8, 1.5, 2.2]) B.cyl(0.24, 0.24, 0.12, 8, ST.iron, { pos: [0, y, 0] }); B.cone(0.2, 0.42, 8, ST.ironL, { pos: [0, 2.64, 0] }); });
    const hot = part('stake:hot', (B, G) => { G.cyl(0.17, 0.2, 2.1, 8, '#ff7a2a', { pos: [0, 1.4, 0] }); for (const y of [0.8, 1.5, 2.2]) G.cyl(0.24, 0.24, 0.12, 8, '#ffb84a', { pos: [0, y, 0] }); G.cone(0.2, 0.42, 8, '#ffd27a', { pos: [0, 2.64, 0] }); });
    const h = halo(2.4, '#ff7a2a', 0); g.add(cold, hot, h); let s0 = 0, t = 0, up = 1;
    hot.visible = false;
    return { group: g, height: 2.8, solidOff: () => s0 === 2, update(dt) { t += dt; h.material.opacity = s0 === 1 ? 0.6 + 0.2 * Math.sin(t * 6) : 0; if (up < 1) { up = Math.min(1, up + dt); cold.position.y = -2.6 * (1 - up); } },
      setState(s, now, game, ent) { if (!now && s0 === 2 && s === 0) { up = 0; } cold.visible = s === 0; hot.visible = s === 1; if (!now && s === 1 && near(game, ent, 40)) { game.sfx.play('ignite'); game.fx.sparks(ent.x, ent.y + 1.4, ent.z, { n: 16 }); } if (!now && s === 2) game?.sfx.play('crash'); s0 = s; }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },

  // ---- 보물 궤
  treasure() {
    const W = 1.7, D = 1.05;
    const g = part('tre:box', (B, G) => { B.box(W + 0.3, 0.18, D + 0.3, ST.a, { pos: [0, 0.09, 0] }); B.box(W, 0.72, D, '#8f2d25', { pos: [0, 0.54, 0] }); for (const x of [-0.72, 0, 0.72]) B.box(0.13, 0.76, D + 0.05, ST.gold, { pos: [x, 0.54, 0] }); B.box(W + 0.05, 0.1, D + 0.05, ST.gold, { pos: [0, 0.88, 0] }); for (const x of [-0.37, 0.37]) B.orb(0.12, ST.gold, { pos: [x, 0.54, D / 2 + 0.02], scale: [1, 1, 0.3] }, 10, 6); G.box(W - 0.2, 0.05, D - 0.2, '#ffe08a', { pos: [0, 0.92, 0] }); for (let i = 0; i < 12; i++) G.orb(0.12, i % 3 ? '#ffd24a' : '#ff9adf', { pos: [Math.sin(i * 2.4) * 0.6, 0.95, Math.cos(i * 1.9) * 0.3], scale: [1, 0.6, 1] }, 7, 5); });
    const lid = new THREE.Group(); lid.position.set(0, 0.94, -D / 2);
    const l = part('tre:lid', (B) => { B.box(W + 0.06, 0.22, D + 0.06, '#a5372c', { pos: [0, 0.11, D / 2] }); B.box(W - 0.2, 0.16, D - 0.2, '#8f2d25', { pos: [0, 0.29, D / 2] }); for (const x of [-0.72, 0, 0.72]) B.box(0.13, 0.26, D + 0.1, ST.gold, { pos: [x, 0.12, D / 2] }); B.box(0.34, 0.36, 0.1, ST.gold, { pos: [0, -0.02, D + 0.05] }); B.orb(0.07, ST.red, { pos: [0, 0.0, D + 0.12] }, 7, 5); }); lid.add(l);
    const h = halo(3.4, '#ffd86a', 0.45); g.add(lid, h); let a = 0, want = 0, t = 0;
    return { group: g, height: 1.5, update(dt) { t += dt; a += (want - a) * Math.min(1, dt * 5); lid.rotation.x = -a; h.material.opacity = 0.4 + 0.15 * Math.sin(t * 3) + (want ? 0.25 : 0); }, setState(s, now, game, ent) { want = s ? 1.7 : 0; if (now) a = want; else if (s) { game?.sfx.play('fanfare'); burst(game, ent, 1.2, '#ffd86a', 26); } }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },

  // ---- 손댈 자리를 알리는 빛기둥과 아래를 가리키는 화살표(쇠사슬, 쇠못)
  chain: () => beam('#ffd86a', 2.6, 3.1), nail: () => beam('#ffd86a', 2.8, 4.6),

  // ---- 돌아가는 길
  portal() {
    const g = part('portal', (B, G) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; rockBlob(B, { p: [Math.sin(a) * 1.45, 0.18, Math.cos(a) * 1.45], r: 0.28, seed: i, detail: 0 }); G.orb(0.07, '#bfe8ff', { pos: [Math.sin(a) * 1.45, 0.52, Math.cos(a) * 1.45] }, 6, 4); } });
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float t; varying vec2 v; void main(){ float f = fract(v.y * 1.0 - t * 0.35 + v.x * 2.0); float s = smoothstep(0.75, 1.0, f) * (1.0 - v.y); gl_FragColor = vec4(vec3(0.45, 0.8, 1.0) * (s * 0.7 + (1.0 - v.y) * (1.0 - v.y) * 0.35), 1.0); }' });
    const c = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 3.4, 28, 1, true), mat); c.position.y = 1.7; const h = halo(2.6, '#7ad0ff', 0.8); g.add(c, h);
    return { group: g, height: 2.4, update(dt) { mat.uniforms.t.value += dt; }, dispose() { c.geometry.dispose(); mat.dispose(); h.geometry.dispose(); h.material.dispose(); } };
  },

  // ================================================================ 임무 현장
  // ---- 자취: 커다란 발자국 줄. 살피고 나면 흐려진다
  trace() {
    const g = part('trace', (B) => {
      for (let i = 0; i < 5; i++) {
        const s = i % 2 ? 1 : -1, z = -1.5 + i * 0.75, x = s * 0.22 + Math.sin(i * 1.3) * 0.08;
        B.orb(0.17, '#3b2c1e', { pos: [x, 0.015, z], scale: [1, 0.12, 1.1] }, 10, 5);
        for (let k = -1.5; k <= 1.5; k++) B.orb(0.06, '#33261a', { pos: [x + k * 0.095, 0.015, z + 0.22 - Math.abs(k) * 0.035], scale: [0.9, 0.2, 1.2] }, 6, 4);
      }
      for (let i = 0; i < 7; i++) B.tube([Math.sin(i * 2.4) * 0.5, 0.02, Math.cos(i * 2.4) * 0.9], [Math.sin(i * 2.4) * 0.5 + 0.12, 0.05, Math.cos(i * 2.4) * 0.9 + 0.08], 0.012, 0.004, 4, '#d8d2c4');
    }, false);
    return clue(g, '#ffe6a0', 'chime');
  },
  // ---- 타다 남은 불씨
  ember() {
    const g = part('ember', (B, G) => {
      for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.15 + (i % 3) * 0.3; rockBlob(B, { p: [Math.sin(a) * r, 0.05, Math.cos(a) * r], r: 0.13 + (i % 2) * 0.06, c0: '#1f1a1a', c1: '#4a3c36', seed: i, detail: 0 }); G.orb(0.05, i % 2 ? '#ff7a2a' : '#ffc04a', { pos: [Math.sin(a + 0.5) * r, 0.09, Math.cos(a + 0.5) * r] }, 6, 4); }
    }, false);
    const f = flame(0.42); f.position.y = 0.06; g.add(f);
    return clue(g, '#ff8a3a', 'ignite', f);
  },
  // ---- 산삼 동자: 잎을 인 뿌리 아이가 폴짝거린다
  sprout() {
    const g = new THREE.Group(), b = part('sprout', (B, G) => {
      B.orb(0.26, '#f0dcae', { pos: [0, 0.34, 0], scale: [1, 1.25, 0.9] }, 14, 10); B.orb(0.23, '#f4e4bc', { pos: [0, 0.76, 0] }, 14, 10);
      for (const s of [1, -1]) {
        B.tube([s * 0.2, 0.5, 0], [s * 0.42, 0.66, 0.05], 0.06, 0.02, 6, '#f0dcae'); B.tube([s * 0.12, 0.16, 0], [s * 0.18, 0, 0.04], 0.08, 0.05, 6, '#e6cf9c');
        B.orb(0.035, '#3a2a1c', { pos: [s * 0.085, 0.78, 0.205] }, 8, 6); B.orb(0.04, '#f2a48c', { pos: [s * 0.14, 0.7, 0.18], scale: [1.2, 0.7, 0.4] }, 8, 5);
        for (const z of [-1, 1]) B.orb(0.17, z > 0 ? '#5fa83e' : '#4b8e34', { pos: [s * 0.2, 1.14, z * 0.16], scale: [1.4, 0.22, 0.8], rot: [0, s * z * 0.7, s * 0.35] }, 10, 5);
      }
      B.tube([0, 0.95, 0], [0, 1.24, 0], 0.03, 0.02, 6, '#5c9a3c'); for (let i = 0; i < 6; i++) B.orb(0.05, '#e0402f', { pos: [Math.sin(i) * 0.06, 1.28 + (i % 2) * 0.05, Math.cos(i * 1.7) * 0.06] }, 7, 5);
      B.add(new THREE.TorusGeometry(0.2, 0.02, 5, 16), '#c4402f', { pos: [0, 0.56, 0], rot: [PI / 2, 0, 0] });
    });
    const h = halo(1.6, '#c8ff9a', 0.4); g.add(b, h); let t = Math.random() * 5, k = 0, want = 1;
    return { group: g, height: 1.5, update(dt) { t += dt; k += (want - k) * Math.min(1, dt * 9); const j = Math.abs(Math.sin(t * 5)); b.position.y = j * 0.32 - (1 - k) * 1.5; b.rotation.y = Math.sin(t * 2.5) * 0.6; b.scale.set(1.06 - j * 0.1, 0.92 + j * 0.14, 1.06 - j * 0.1); h.material.opacity = 0.35 * k; },
      setState(s, now, game, ent) { if (s && !now && near(game, ent)) { game.sfx.play('pop'); game.fx.dust?.(ent.x, ent.y, ent.z, { n: 6 }); burst(game, ent, 0.8, '#c8ff9a', 12); } want = s ? 0 : 1; }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },
  // ---- 봇짐 더미
  sack() {
    const g = part('sack', (B) => {
      B.orb(0.5, '#c9a46a', { pos: [0, 0.38, 0], scale: [1, 0.85, 0.95] }, 12, 9); B.orb(0.34, '#b98a54', { pos: [0.52, 0.26, 0.24], scale: [1, 0.85, 1] }, 10, 8); B.orb(0.3, '#7d8fb0', { pos: [-0.46, 0.24, 0.3], scale: [1.1, 0.8, 1] }, 10, 8);
      B.cyl(0.12, 0.2, 0.2, 8, '#b58f58', { pos: [0, 0.84, 0] }); B.orb(0.15, '#c9a46a', { pos: [0, 0.98, 0], scale: [1.2, 0.8, 1.2] }, 8, 6);
      for (const r of [0, PI / 2]) B.add(new THREE.TorusGeometry(0.5, 0.025, 5, 20), '#7a5230', { pos: [0, 0.38, 0], rot: [0, r, 0], scale: [1, 0.86, 1] });
      B.add(new THREE.TorusGeometry(0.15, 0.03, 5, 12), '#c4402f', { pos: [0, 0.86, 0], rot: [PI / 2, 0, 0] });
    });
    return clue(g, '#ffd86a', 'coin');
  },
  // ---- 저승 장부: 펼쳐진 두루마리
  scroll() {
    const g = part('scroll', (B, G) => {
      B.box(0.62, 0.02, 0.9, '#f0e4c4', { pos: [0, 0.04, 0] }); for (const z of [0.46, -0.46]) { B.cyl(0.06, 0.06, 0.7, 8, '#efe2c0', { pos: [0, 0.07, z], rot: [0, 0, PI / 2] }); for (const s of [1, -1]) B.orb(0.06, '#2c2430', { pos: [s * 0.38, 0.07, z] }, 7, 5); }
      for (let c = 0; c < 4; c++) for (let r = 0; r < 6; r++) G.box(0.06, 0.006, 0.05, (c * 5 + r) % 7 === 0 ? '#ff5a4a' : '#6a4ad0', { pos: [-0.2 + c * 0.135, 0.055, -0.3 + r * 0.12] });
    });
    return clue(g, '#b08aff', 'ui');
  },
  // ---- 나를 짐: 보자기로 싼 항아리
  dongi() {
    const g = part('dongi', (B) => {
      B.lathe([[0, 0], [0.26, 0.01], [0.46, 0.2], [0.52, 0.46], [0.42, 0.72], [0.3, 0.8], [0.34, 0.9], [0.3, 0.92]], 22, '#8e4f38'); B.lathe([[0, 0.8], [0.3, 0.8]], 18, '#6fc4e8'); B.lathe([[0.525, 0.4], [0.535, 0.44], [0.525, 0.48]], 22, '#d9a86c');
      for (const s of [1, -1]) B.add(new THREE.TorusGeometry(0.1, 0.03, 6, 12), '#7a4030', { pos: [s * 0.52, 0.5, 0], rot: [PI / 2, 0, 0] });
      B.add(new THREE.TorusGeometry(0.24, 0.07, 7, 18), '#e6cf92', { pos: [0.72, 0.06, 0.34], rot: [PI / 2, 0, 0] });
    });
    return clue(g, '#8fd8ff', 'splash');
  },
  parcel() {
    const g = part('parcel', (B) => {
      B.lathe([[0, 0], [0.3, 0.02], [0.42, 0.24], [0.4, 0.46], [0.24, 0.62], [0.2, 0.7], [0, 0.72]], 14, '#c4483a'); B.box(0.75, 0.05, 0.06, '#f2c650', { pos: [0, 0.3, 0.38] });
      for (const s of [1, -1]) { B.orb(0.12, '#d85a48', { pos: [s * 0.13, 0.8, 0], scale: [1.3, 0.7, 0.6], rot: [0, 0, s * 0.5] }, 8, 6); B.tube([s * 0.05, 0.76, 0], [s * 0.26, 0.62, 0.12], 0.05, 0.015, 5, '#b23c30'); }
      B.orb(0.07, '#d85a48', { pos: [0, 0.76, 0] }, 7, 5); B.box(1, 0.08, 0.7, '#8a5a3c', { pos: [0, -0.02, 0] });
    });
    return clue(g, '#ffd86a', 'ui');
  },
  // ---- 봉화대: 돌탑 위의 장작에 불이 오른다
  beacon() {
    const g = part('beacon', (B) => {
      B.lathe([[0, 0], [0.85, 0], [0.88, 0.2], [0.72, 1.15], [0.8, 1.25], [0.8, 1.42], [0, 1.42]], 9, ST.a);
      for (let i = 0; i < 22; i++) { const a = i * 2.4, y = 0.14 + (i % 6) * 0.19; B.box(0.32, 0.17, 0.1, i % 3 ? ST.d : ST.l, { pos: [Math.sin(a) * lerp(0.86, 0.72, y / 1.2), y, Math.cos(a) * lerp(0.86, 0.72, y / 1.2)], rot: [0, a, 0] }); }
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; B.tube([Math.sin(a) * 0.5, 1.4, Math.cos(a) * 0.5], [Math.sin(a) * 0.08, 2.05, Math.cos(a) * 0.08], 0.06, 0.05, 6, i % 2 ? ST.wood : ST.woodD); }
    });
    const f = flame(1.7); f.position.y = 1.55; const h = halo(5, '#ffa04a', 0); g.add(f, h); let k = 0, want = 0, tick = 0, G = null, E = null;
    return { group: g, height: 2.7, update(dt) { f.userData.tick(dt); k += (want - k) * Math.min(1, dt * 4); f.visible = k > 0.02; f.scale.setScalar(1.7 * Math.max(0.001, k)); h.material.opacity = 0.55 * k; if (k > 0.5 && G && (tick -= dt) < 0) { tick = 0.3; G.fx.smoke(E.x, E.y + 3, E.z, { n: 1 }); } },
      setState(s, now, game, ent) { G = game; E = ent; if (!now && s && !want && near(game, ent, 60)) { game.sfx.play('ignite'); burst(game, ent, 2, '#ffb04a', 24); game.cam.addShake(0.12); } want = s ? 1 : 0; if (now) k = want; }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },
  // ---- 말하는 장승: 0 기다림, 1 제정신, 2 성남
  totem() {
    const g = new THREE.Group(), b = part('totem', (B) => {
      B.cyl(0.4, 0.46, 2.5, 10, '#9a6a42', { pos: [0, 1.25, 0] }); B.cyl(0.56, 0.42, 0.34, 10, '#2f3038', { pos: [0, 2.6, 0] }); B.cyl(0.72, 0.72, 0.06, 12, '#2f3038', { pos: [0, 2.46, 0] }); B.cyl(0.34, 0.36, 0.34, 10, '#2f3038', { pos: [0, 2.86, 0] });
      B.orb(0.17, '#b9824f', { pos: [0, 1.82, 0.42], scale: [1, 1.5, 0.9] }, 10, 7); B.box(0.5, 0.2, 0.1, '#5a2a20', { pos: [0, 1.38, 0.4] }); for (let i = 0; i < 6; i++) B.box(0.07, 0.09, 0.05, '#f6efdc', { pos: [-0.2 + i * 0.08, 1.41, 0.45] });
      for (const s of [1, -1]) { B.orb(0.15, '#fdf6e4', { pos: [s * 0.2, 2.06, 0.34], scale: [1, 1, 0.5] }, 12, 8); B.tube([s * 0.06, 2.22, 0.42], [s * 0.36, 2.34, 0.3], 0.045, 0.02, 6, '#3a2618'); B.orb(0.1, '#9a6a42', { pos: [s * 0.44, 1.95, 0] , scale: [0.5, 1.5, 1] }, 7, 5); B.tube([s * 0.04, 1.62, 0.44], [s * 0.3, 1.56, 0.4], 0.03, 0.012, 5, '#3a2618'); }
      B.box(0.34, 0.86, 0.04, '#f0e4c4', { pos: [0, 0.72, 0.43] }); for (let i = 0; i < 4; i++) { B.box(0.16, 0.022, 0.02, '#2a2420', { pos: [0, 1.02 - i * 0.19, 0.455] }); B.box(0.022, 0.12, 0.02, '#2a2420', { pos: [0.02, 0.98 - i * 0.19, 0.455] }); }
      B.tube([0.05, 1.2, 0.42], [0.02, 0.98, 0.52], 0.09, 0.02, 6, '#e8e2d4');
    });
    const eye = (c) => part('totem:eye' + c, (B, G) => { for (const s of [1, -1]) G.orb(0.07, c, { pos: [s * 0.2, 2.05, 0.42], scale: [1, 1, 0.5] }, 10, 7); }), es = [eye('#5a7ad8'), eye('#ffd24a'), eye('#ff3a2a')], h = halo(2.2, '#9ac0ff', 0.45); g.add(b, h); b.add(...es);
    let t = 0, s0 = 0, jolt = 0;
    const show = () => { es.forEach((e, i) => { e.visible = i === s0; }); h.material.color.set(['#9ac0ff', '#ffe08a', '#ff5a3a'][s0]); };
    show();
    return { group: g, height: 3.1, update(dt) { t += dt; jolt = Math.max(0, jolt - dt * 1.6); b.rotation.z = Math.sin(t * 1.3) * 0.02 + Math.sin(t * 40) * 0.07 * jolt; b.position.y = s0 === 1 ? Math.abs(Math.sin(t * 7)) * 0.16 * Math.min(1, jolt * 2) : 0; h.material.opacity = 0.35 + 0.15 * Math.sin(t * 2.4); },
      setState(s, now, game, ent) { if (!now && s !== s0 && near(game, ent)) { jolt = 1; if (s === 1) { game.sfx.play('boon'); burst(game, ent, 2, '#ffe08a', 22); } else if (s === 2) { game.sfx.play('roar'); burst(game, ent, 2, '#ff5a3a', 18); game.cam.addShake(0.25); } } s0 = s; show(); }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },
  // ---- 말하는 눈사람: 갓을 쓴 눈덩이 셋. 0 기다림, 1 제정신, 2 성남
  talkman() {
    const g = new THREE.Group(), b = part('talkman', (B) => {
      B.orb(0.74, '#f2f7ff', { pos: [0, 0.58, 0], scale: [1, 0.86, 1], color2: '#ffffff' }, 16, 12); B.orb(0.54, '#f6faff', { pos: [0, 1.42, 0], color2: '#ffffff' }, 16, 12); B.orb(0.4, '#f8fbff', { pos: [0, 2.12, 0], color2: '#ffffff' }, 16, 12);
      for (const s of [1, -1]) { B.tube([s * 0.44, 1.5, 0.1], [s * 1.05, 1.86, 0.2], 0.045, 0.025, 6, '#5a3f2c'); B.tube([s * 0.86, 1.75, 0.17], [s * 1.02, 2.1, 0.22], 0.025, 0.012, 5, '#5a3f2c'); B.tube([s * 0.92, 1.78, 0.18], [s * 1.18, 1.74, 0.3], 0.022, 0.01, 5, '#5a3f2c'); B.tube([s * 0.08, 2.32, 0.33], [s * 0.26, 2.38, 0.28], 0.03, 0.016, 5, '#2a2426'); }
      B.cone(0.075, 0.42, 8, '#f08a34', { pos: [0, 2.1, 0.56], rot: [PI / 2, 0, 0] }); for (let i = -2; i <= 2; i++) B.orb(0.032, '#2a2426', { pos: [i * 0.075, 1.94 + i * i * 0.012, 0.365] }, 6, 5);
      for (let i = 0; i < 3; i++) B.orb(0.055, '#2a2426', { pos: [0, 1.65 - i * 0.2, 0.5 + (i === 1 ? 0.035 : 0)] }, 7, 5);
      B.cyl(0.66, 0.66, 0.045, 18, '#26242c', { pos: [0, 2.42, 0], rot: [0.05, 0, 0.09] }); B.cyl(0.27, 0.31, 0.4, 12, '#26242c', { pos: [-0.02, 2.62, 0], rot: [0.05, 0, 0.09] }); B.orb(0.3, '#ffffff', { pos: [-0.03, 2.84, 0], scale: [1, 0.35, 1] }, 9, 6);
      B.add(new THREE.TorusGeometry(0.4, 0.09, 7, 20), '#c4402f', { pos: [0, 1.8, 0], rot: [PI / 2, 0, 0] }); B.box(0.17, 0.6, 0.08, '#b2362a', { pos: [0.22, 1.5, 0.46], rot: [-0.16, 0, 0.1] });
    });
    const eye = (c) => part('talkman:eye' + c, (B, G) => { for (const s of [1, -1]) G.orb(0.062, c, { pos: [s * 0.15, 2.2, 0.35] }, 9, 7); }), es = [eye('#3a4668'), eye('#ffb42a'), eye('#ff3a2a')], h = halo(2.2, '#bfe4ff', 0.4);
    g.add(b, ...es, h); let t = 0, s0 = 0, jolt = 0;
    const show = () => { es.forEach((e, i) => { e.visible = i === s0; }); h.material.color.set(['#bfe4ff', '#ffe08a', '#ff5a3a'][s0]); };
    show();
    return { group: g, height: 3, update(dt) { t += dt; jolt = Math.max(0, jolt - dt * 1.4); const w = Math.sin(t * 1.6) * 0.03 + Math.sin(t * 34) * 0.08 * jolt; b.rotation.z = w; for (const e of es) e.rotation.z = w; const y = s0 === 1 ? Math.abs(Math.sin(t * 7)) * 0.18 * Math.min(1, jolt * 2) : 0; b.position.y = y; for (const e of es) e.position.y = y; h.material.opacity = 0.32 + 0.12 * Math.sin(t * 2.2); },
      setState(s, now, game, ent) { if (!now && s !== s0 && near(game, ent)) { jolt = 1; if (s === 1) { game.sfx.play('boon'); burst(game, ent, 2, '#ffe08a', 22); } else if (s === 2) { game.sfx.play('roar'); burst(game, ent, 2, '#ff5a3a', 18); } } s0 = s; show(); }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },
  // ================================================================ 바람벌
  // ---- 허수아비: 까마귀가 앉아 있다가, 살피면 푸드덕 날아간다
  strawman() {
    const g = new THREE.Group(), b = part('strawman', (B, G) => TOWN.strawman({ B, D: B, Lm: G })), crow = makeCrow(); crow.position.set(0.62, 1.68, 0); crow.rotation.y = 0.9; crow.scale.setScalar(0.95); g.add(b, crow);
    const c = clue(g, '#ffe6a0', 'rustle'); let t = Math.random() * 9, jolt = 0, gone = false;
    return { ...c, height: 2.6, update(dt) { c.update(dt); t += dt; jolt = Math.max(0, jolt - dt * 1.3); b.rotation.z = Math.sin(t * 1.1) * 0.02 + Math.sin(t * 28) * 0.08 * jolt; if (!gone) { crow.userData.flap(Math.sin(t * 0.8) > 0.93 ? t : 0.06); crow.position.y = 1.68 + Math.sin(t * 1.1) * 0.02; } },
      setState(s, now, game, ent) { c.setState(s, now, game, ent); if (s && !gone) { gone = true; crow.visible = false; if (!now && near(game, ent)) { jolt = 1; straws(game.fx, ent.x, ent.y + 1.4, ent.z, 12); flyCrow(game.fx, ent.x, ent.y + 1.9, ent.z, Math.random() * TAU); game.sfx.play('caw'); } } else if (!s) { gone = false; crow.visible = true; } } };
  },
  // ---- 회오리매 둥지: 바위 위에 엮은 삭정이 둥지. 알과 반짝이는 것들이 들었다
  nest() {
    const g = part('nest', (B, G) => {
      for (const [x, z, r, sy, k] of [[0, 0, 0.95, 0.62, 1], [0.6, 0.45, 0.5, 0.6, 2], [-0.65, 0.25, 0.45, 0.7, 3], [0.1, -0.7, 0.45, 0.6, 4]]) rockBlob(B, { p: [x, r * 0.28, z], r, s: [1, sy, 1], detail: 1, seed: 40 + k, cuts: 6, c0: '#77736c', c1: '#b8b2a2', moss: '#8a9a4e', mossAmt: 0.3 });
      const y0 = 0.86, tw = ['#6a4c34', '#8a6a48', '#a5845c', '#54402f'];
      for (let i = 0; i < 64; i++) { const a = i * 2.399, l = i / 64, r = 0.5 + l * 0.3 + ((i * 7) % 5) * 0.02, y = y0 + l * 0.32, d = 0.38 + ((i * 3) % 4) * 0.05, c = Math.cos(a), s = Math.sin(a); B.tube([c * r - s * d, y + ((i * 5) % 3) * 0.05 - 0.05, s * r + c * d], [c * r + s * d, y + ((i * 2) % 3) * 0.06, s * r - c * d], 0.03, 0.012, 5, tw[i % 4]); }
      B.cyl(0.55, 0.4, 0.16, 14, '#4a3a2c', { pos: [0, y0 + 0.02, 0] });
      for (const [x, z, r] of [[-0.14, 0.08, 0.3], [0.13, 0.13, -0.4], [0.02, -0.15, 1.2]]) { B.orb(0.13, '#efe4cc', { pos: [x, y0 + 0.17, z], scale: [0.85, 0.95, 1.2], rot: [0, r, 0], color2: '#fffaf0' }, 12, 9); for (let i = 0; i < 5; i++) { const a = i * 1.9 + r; B.orb(0.018, '#9a6a4a', { pos: [x + Math.sin(a) * 0.085, y0 + 0.265 - (i % 2) * 0.02, z + Math.cos(a) * 0.1], scale: [1, 0.5, 1] }, 5, 4); } }
      G.orb(0.05, '#ffd76a', { pos: [0.33, y0 + 0.16, -0.08] }, 8, 6); G.orb(0.04, '#8af0e0', { pos: [-0.32, y0 + 0.15, -0.14] }, 8, 6); B.tube([0.26, y0 + 0.14, -0.26], [0.46, y0 + 0.42, -0.4], 0.025, 0.025, 6, '#c8a45a');
      for (let i = 0; i < 6; i++) { const a = i * 1.3 + 0.4; B.box(0.07, 0.008, 0.34, i % 2 ? '#7a5a3e' : '#f3e6cc', { pos: [Math.sin(a) * 0.8, y0 + 0.2 + (i % 3) * 0.06, Math.cos(a) * 0.8], rot: [-0.5 + (i % 3) * 0.3, a + 0.6, 0.2] }); }
    });
    return { ...clue(g, '#ffe27a', 'chime'), height: 1.7 };
  },
  // ---- 큰 웅덩이: 배 한 척은 들어갈 발자국. 깊은 발톱 홈 셋과 검은 쇠못
  claw() {
    const g = part('claw', (B, G) => {
      const D = (r, y, c, sx = 1, sz = 1, ox = 0, oz = 0) => B.cyl(r, r, 0.02, 26, c, { pos: [ox, y, oz], scale: [sx, 1, sz] });
      for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, r = 1.62 + (i % 3) * 0.05; rockBlob(B, { p: [Math.sin(a) * r * 1.05, 0.0, Math.cos(a) * r - 0.1], r: 0.3 + (i % 4) * 0.05, s: [1.35, 0.42, 1], detail: 0.5, seed: 70 + i, cuts: 2, c0: '#b79a68', c1: '#e8d2a0', moss: null }); }
      D(1.6, 0.03, '#7d6744', 1.05); D(1.4, 0.045, '#5d6f6a', 1.04, 0.98); D(1.15, 0.055, '#6fa6ac', 1.02, 0.95, 0, -0.05); D(0.55, 0.062, '#a4d6d6', 1.3, 0.5, -0.25, -0.35);
      for (const x of [-0.95, 0, 0.95]) { const z = 1.55 + (x ? -0.12 : 0.12); B.sweep([[-0.3, 0.27], [0.25, 0.24], [0.8, 0.13], [1.25, 0.01]].map(([d, r]) => ({ p: [x * (1 + d * 0.22), 0.035, z + d], rx: r, rz: 0.03, col: d > 0.5 ? '#8a7048' : '#5f4e34' })), { seg: 8, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' }); for (const s of [1, -1]) B.sweep([[-0.2, 0.05], [0.3, 0.09], [0.8, 0.07], [1.25, 0.02]].map(([d, r]) => ({ p: [x * (1 + d * 0.22) + s * (0.33 - Math.max(0, d) * 0.18), 0.04, z + d], r, col: '#dcc490' })), { seg: 6, capStart: 'round', capEnd: 'round' }); }
      // 서리가 앉은 검은 쇠못
      B.sweep([{ p: [0.55, 0.06, 0.5], r: 0.015, col: '#5a6680' }, { p: [0.42, 0.12, 0.2], r: 0.075, col: '#2a2f3c' }, { p: [0.24, 0.2, -0.22], r: 0.095, col: '#1f232e' }], { seg: 6, capStart: 'round', capEnd: 'flat' }); B.cyl(0.18, 0.15, 0.1, 8, '#2f3442', { pos: [0.21, 0.215, -0.28], rot: [PI / 2 - 0.2, -0.4, 0] }); for (let i = 0; i < 5; i++) G.cone(0.018, 0.09 + (i % 2) * 0.04, 4, '#bfe4ff', { pos: [0.24 + Math.sin(i * 1.3) * 0.1, 0.3, -0.24 + Math.cos(i * 1.3) * 0.1], rot: [Math.cos(i) * 0.5, 0, Math.sin(i) * 0.5] });
    }, false);
    return { ...clue(g, '#bfe4ff', 'chime'), height: 1 };
  },
  // ---- 말하는 솟대: 장대 끝의 커다란 나무 오리가 고개를 숙이고 묻는다. 0 기다림, 1 제정신, 2 성남
  duck() {
    const g = new THREE.Group(), pole = part('duck:pole', (B) => {
      B.tube([0, 0, 0], [0.03, 1.72, 0], 0.09, 0.065, 8, '#8f8478', { color2: '#c8bba6' }); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; rockBlob(B, { p: [Math.cos(a) * 0.34, 0.06, Math.sin(a) * 0.34], r: 0.19 + (i % 3) * 0.04, s: [1.1, 0.8, 1], detail: 0.5, seed: 240 + i, cuts: 4, c0: '#87857b', c1: '#c6c3b4', moss: null }); }
      const cols = ['#d8483a', '#f4efe2', '#3f6cc0', '#f0be3c', '#3a9a6c']; for (const y of [1.2, 1.3]) B.cyl(0.11, 0.11, 0.06, 8, '#cfae6a', { pos: [0.02, y, 0] }); for (let i = 0; i < 5; i++) { const a = i * 1.25, c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < 3; k++) B.box(0.08, 0.2, 0.012, cols[i], { pos: [0.02 + c * (0.11 + k * 0.05), 1.14 - k * 0.18, s * (0.11 + k * 0.05)], rot: [0, -a, 0.2 + 0.12 * k] }); }
    }), bird = part('duck', (B) => {
      const w = '#b8926a', w2 = '#e4c79c', dk = '#7a5c42';
      B.sweep([[-0.62, 0.12, 0.03, 0.02], [-0.45, 0.05, 0.15, 0.1], [-0.15, 0, 0.25, 0.2], [0.15, 0.02, 0.24, 0.2], [0.35, 0.12, 0.14, 0.13]].map(([z, y, rx, rz]) => ({ p: [0, y, z], rx, rz, col: z < -0.4 ? dk : w })), { seg: 12, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
      B.sweep([[0.24, 0.08, 0.12], [0.36, 0.28, 0.095], [0.36, 0.46, 0.09]].map(([z, y, r]) => ({ p: [0, y, z], r, col: w })), { seg: 10, capStart: 'round', capEnd: 'round' }); B.orb(0.165, w, { pos: [0, 0.55, 0.4], scale: [0.95, 0.92, 1.12], color2: w2 }, 14, 10);
      B.sweep([[0.52, 0.53, 0.1, 0.05], [0.66, 0.5, 0.095, 0.03], [0.76, 0.5, 0.06, 0.018]].map(([z, y, rx, rz]) => ({ p: [0, y, z], rx, rz, col: '#d88a3a' })), { seg: 8, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
      for (const s of [1, -1]) { for (let i = 0; i < 3; i++) B.box(0.025, 0.055, 0.4 - i * 0.08, i % 2 ? w2 : dk, { pos: [s * (0.235 - i * 0.006), 0.1 - i * 0.065, -0.08 - i * 0.03], rot: [0.1, 0, s * 0.18] }); B.tube([s * 0.06, 0.67, 0.5], [s * 0.15, 0.68, 0.42], 0.018, 0.012, 5, dk); }
      B.cyl(0.115, 0.115, 0.03, 12, '#c4402f', { pos: [0, 0.4, 0.365], rot: [0.1, 0, 0] });
    });
    const eye = (c) => part('duck:eye' + c, (B, G) => { for (const s of [1, -1]) G.orb(0.04, c, { pos: [s * 0.125, 0.585, 0.475], scale: [0.6, 1, 1] }, 9, 7); }), es = [eye('#3a4668'), eye('#ffd24a'), eye('#ff3a2a')], h = halo(2, '#bfe4ff', 0.4); bird.position.set(0.03, 1.78, 0); bird.scale.setScalar(1.15); bird.add(...es); g.add(pole, bird, h);
    let t = 0, s0 = 0, jolt = 0; const show = () => { es.forEach((e, i) => { e.visible = i === s0; }); h.material.color.set(['#bfe4ff', '#ffe08a', '#ff5a3a'][s0]); }; show();
    return { group: g, height: 2.8, update(dt) { t += dt; jolt = Math.max(0, jolt - dt * 1.3); bird.rotation.x = 0.2 + Math.sin(t * 1.5) * 0.06; bird.rotation.y = Math.sin(t * 0.7) * 0.25 + Math.sin(t * 30) * 0.2 * jolt; bird.rotation.z = Math.sin(t * 1.1) * 0.05; bird.position.y = 1.78 + (s0 === 1 ? Math.abs(Math.sin(t * 8)) * 0.2 * Math.min(1, jolt * 2) : 0); pole.rotation.z = Math.sin(t * 1.1) * 0.012; h.material.opacity = 0.32 + 0.12 * Math.sin(t * 2.2); },
      setState(s, now, game, ent) { if (!now && s !== s0 && near(game, ent)) { jolt = 1; if (s === 1) { game.sfx.play('boon'); burst(game, ent, 2.2, '#ffe08a', 22); } else if (s === 2) { game.sfx.play('caw'); burst(game, ent, 2.2, '#ff5a3a', 18); } } s0 = s; show(); }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },
  // ---- 첫 새싹: 눈이 동그랗게 녹은 자리에 돋은 풀빛 싹. 살피면 꽃이 핀다
  bud() {
    const g = part('bud', (B) => {
      B.cyl(0.5, 0.56, 0.05, 12, '#7a5a3c', { pos: [0, 0.03, 0] }); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; B.orb(0.17, '#f4f9ff', { pos: [Math.sin(a) * 0.6, 0.05, Math.cos(a) * 0.6], scale: [1.2, 0.55, 1] }, 8, 5); }
      B.tube([0, 0.02, 0], [0.03, 0.42, 0.02], 0.035, 0.025, 6, '#7cc04a'); for (const s of [1, -1]) B.orb(0.2, s > 0 ? '#9ade5a' : '#7cc84a', { pos: [s * 0.17, 0.5, 0.02], scale: [1.15, 0.24, 0.62], rot: [0, 0, s * 0.5] }, 10, 6);
      for (let i = 0; i < 6; i++) { const a = i * 1.1; B.tube([Math.sin(a) * 0.3, 0.04, Math.cos(a) * 0.3], [Math.sin(a) * 0.36, 0.22, Math.cos(a) * 0.36], 0.02, 0.005, 4, '#8fd05a'); }
    });
    const f = part('bud:flower', (B, G) => { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; B.orb(0.12, '#ffb0d0', { pos: [Math.sin(a) * 0.14, 0.72, Math.cos(a) * 0.14], scale: [1, 0.4, 1], color2: '#ffe4f0' }, 8, 5); } G.orb(0.07, '#ffe27a', { pos: [0, 0.75, 0] }, 7, 5); });
    f.scale.setScalar(0.001); g.add(f); const c = clue(g, '#c8ff9a', 'pop'); let k = 0, want = 0;
    return { ...c, update(dt) { c.update(dt); k += (want - k) * Math.min(1, dt * 4); f.scale.setScalar(Math.max(0.001, k)); }, setState(s, now, game, ent) { c.setState(s, now, game, ent); want = s ? 1 : 0; if (now) k = want; } };
  },
  // ================================================================ 얼어붙은 산성
  // ---- 바람막이 바위: 바람 맞은 쪽에 고드름이 옆으로 자랐다
  boulder() {
    const g = part('boulder', (B) => {
      rockBlob(B, { p: [0, 1.05, 0], r: 1.35, s: [1.05, 1.15, 0.95], seed: 5, detail: 2, cuts: 7, c0: '#5a677c', c1: '#a4b2c4' }); rockBlob(B, { p: [0.8, 0.4, 0.5], r: 0.62, s: [1.1, 0.85, 1], seed: 8, detail: 1, cuts: 5, c0: '#5a677c', c1: '#94a4b8' }); rockBlob(B, { p: [-0.8, 0.35, -0.5], r: 0.56, s: [1.1, 0.8, 1], seed: 9, detail: 1, cuts: 5, c0: '#5a677c', c1: '#94a4b8' });
      B.orb(0.95, '#f4f9ff', { pos: [0, 2.32, 0], scale: [1.1, 0.34, 1] }, 12, 7); B.orb(0.5, '#f4f9ff', { pos: [0.82, 0.9, 0.5], scale: [1.1, 0.32, 1] }, 9, 6);
      for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2; B.cone(0.09 + (i % 3) * 0.03, 0.5 + (i % 4) * 0.16, 5, '#a8dcf4', { pos: [Math.sin(a) * 1.12, 1.95 - (i % 3) * 0.12, Math.cos(a) * 1.02], rot: [PI, 0, 0], color2: '#e8f8ff' }); }
    });
    return { group: g, height: 2.8 };
  },
  // ---- 길을 막은 얼음벽: 맞을 때마다 금이 가고, 다섯 번째에 무너진다
  icewall() {
    const col = (B, lo, seed) => {
      for (let i = 0; i < 9; i++) {
        const q = Math.abs(Math.sin(i * 12.9898 + seed) * 43758.5453) % 1, x = -3.9 + i * 0.98, h = (3.1 + q * 1.7 - Math.abs(i - 4) * 0.12) * lo, r = 0.66 + q * 0.16;
        const a = new THREE.CylinderGeometry(r * 0.74, r, h, 6); a.translate(0, h / 2, 0); B.add(a, '#4f98cc', { pos: [x, -0.1, (q - 0.5) * 0.6], rot: [(q - 0.5) * 0.16, q * 3, (q - 0.5) * 0.18], color2: '#bfe8fc', flat: true });
        const c = new THREE.ConeGeometry(r * 0.74, r * 1.1, 6); c.translate(0, h + r * 0.55, 0); B.add(c, '#bfe8fc', { pos: [x, -0.1, (q - 0.5) * 0.6], rot: [(q - 0.5) * 0.16, q * 3, (q - 0.5) * 0.18], color2: '#ffffff', flat: true });
        B.orb(0.52, '#f4f9ff', { pos: [x, 0.12, 0.72], scale: [1.2, 0.45, 0.8] }, 8, 5);
      }
    };
    const g = new THREE.Group(), sets = [part('iw:0', (B) => col(B, 1, 1)), part('iw:1', (B) => { col(B, 0.86, 4); for (let i = 0; i < 9; i++) rockBlob(B, { p: [-3.6 + i * 0.9, 0.18, 1.1 + (i % 3) * 0.4], r: 0.3, seed: i, c0: '#7ab8dc', c1: '#dff4ff', detail: 0 }); }), part('iw:2', (B) => { col(B, 0.58, 9); for (let i = 0; i < 16; i++) rockBlob(B, { p: [-3.8 + (i % 9) * 0.95, 0.22, 1.0 + (i % 4) * 0.5], r: 0.4, seed: i, c0: '#7ab8dc', c1: '#dff4ff', detail: 0 }); })];
    const cr = part('iw:crack', (B, G) => { for (let i = 0; i < 13; i++) { const x = -3.4 + i * 0.56, y = 1 + ((i * 7) % 5) * 0.45; G.box(0.06, 1.0, 0.03, '#eafaff', { pos: [x, y, 0.8], rot: [0, 0, ((i % 5) - 2) * 0.5] }); } });
    g.add(...sets, cr); let s0 = 0, jolt = 0, fall = 0;
    const show = () => { sets.forEach((m, i) => { m.visible = i === (s0 < 2 ? 0 : s0 < 4 ? 1 : 2); }); cr.visible = s0 > 0 && s0 < 5; };
    show();
    return { group: g, height: 4.6, update(dt) { jolt = Math.max(0, jolt - dt * 3); g.children.forEach((c) => { c.position.x = Math.sin(jolt * 60) * 0.06 * jolt; }); if (s0 >= 5 && fall < 1) { fall = Math.min(1, fall + dt / 0.9); for (const m of sets) m.position.y = -5.5 * fall * fall; } },
      setState(s, now, game, ent) { if (!now && s > s0 && near(game, ent, 50)) { jolt = 1; game.sfx.play('crash'); game.cam.addShake(s >= 5 ? 0.6 : 0.3); for (let i = -3; i <= 3; i++) { const x = ent.x + Math.cos(ent.r) * i * 1.1, z = ent.z - Math.sin(ent.r) * i * 1.1; game.fx.shards(x, ent.y + 1.2 + (i & 1), z, { color: '#bfe8ff', color2: '#ffffff', n: s >= 5 ? 12 : 5, size: 0.4, speed: 7, up: 1.4 }); if (s >= 5) game.fx.dust(x, ent.y, z, { n: 6, size: 1, color: '#dcecf8', color2: '#ffffff' }); } } s0 = s; if (now) fall = s >= 5 ? 1 : 0; if (now && s >= 5) for (const m of sets) m.position.y = -5.5; show(); } };
  },
  // ---- 신기전 화차: 수레 위 벌집 같은 틀에 불화살이 그득하다. 0 채워짐, 1 빈 틀
  hwacha() {
    const T = (x, y, z) => { const a = -0.38, c = Math.cos(a), s = Math.sin(a); return [x, 1.55 + y * c - z * s, 0.1 + y * s + z * c]; }, rot = [-0.38, 0, 0], nx = 8, ny = 5;
    const g = part('hwacha', (B, G) => {
      for (const s of [1, -1]) {
        B.box(0.12, 0.14, 3.1, ST.wood, { pos: [s * 0.62, 0.84, -0.62], rot: [0.1, 0, 0] }); B.box(0.12, 1.0, 0.12, ST.woodD, { pos: [s * 0.86, 1.32, 0.1] }); B.orb(0.09, ST.gold, { pos: [s * 0.86, 1.86, 0.1] }, 7, 5);
      }
      B.cyl(0.07, 0.07, 2.1, 8, ST.iron, { pos: [0, 0.76, -0.1], rot: [0, 0, PI / 2] }); B.box(1.24, 0.08, 1.5, ST.wood, { pos: [0, 0.94, -0.2] });
      B.box(1.66, 1.06, 0.9, '#8f2d25', { pos: T(0, 0, 0), rot, color2: '#b8402f' }); for (const y of [0.55, -0.55]) B.box(1.76, 0.1, 1.0, ST.woodD, { pos: T(0, y, 0), rot }); for (const x of [0.86, -0.86]) B.box(0.1, 1.16, 1.0, ST.gold, { pos: T(x, 0, 0), rot });
      B.box(1.5, 0.94, 0.03, '#1c1412', { pos: T(0, 0, 0.455), rot });
      for (const p of [[-0.6, 0.12], [0.6, 0.12]]) B.orb(0.2, '#f4f9ff', { pos: T(p[0], 0.62, p[1]), scale: [1.6, 0.4, 1.2] }, 8, 5);
    });
    const wheels = [1, -1].map((s) => { const w = part('hwacha:wheel', (B) => { B.add(new THREE.TorusGeometry(0.72, 0.075, 7, 24), ST.woodD, { rot: [0, PI / 2, 0] }); B.cyl(0.14, 0.14, 0.26, 10, ST.iron, { rot: [0, 0, PI / 2] }); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; B.tube([0, Math.sin(a) * 0.12, Math.cos(a) * 0.12], [0, Math.sin(a) * 0.68, Math.cos(a) * 0.68], 0.04, 0.035, 5, ST.wood); } }); w.position.set(s * 1.02, 0.76, -0.1); g.add(w); return w; });
    const load = part('hwacha:load', (B, G) => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = (i - (nx - 1) / 2) * 0.185, y = (j - (ny - 1) / 2) * 0.185; B.cyl(0.028, 0.028, 0.34, 5, '#e8d8b0', { pos: T(x, y, 0.55), rot: [PI / 2 - 0.38, 0, 0] }); B.cone(0.05, 0.13, 5, '#aeb8c8', { pos: T(x, y, 0.78), rot: [PI / 2 - 0.38, 0, 0] }); G.orb(0.03, '#ffb84a', { pos: T(x, y, 0.62) }, 5, 4); } });
    const h = halo(3, '#ffb84a', 0.4); g.add(load, h); let k = 1, want = 1, t = 0;
    return { group: g, height: 2.4, roll(dt) { if (dt) for (const w of wheels) w.rotation.x += dt * 3.5; }, update(dt) { t += dt; k += (want - k) * Math.min(1, dt * 5); load.visible = k > 0.05; load.scale.setScalar(Math.max(0.05, k)); h.material.opacity = (0.36 + 0.14 * Math.sin(t * 3)) * k; }, setState(s, now, game, ent) { want = s ? 0 : 1; if (now) k = want; else if (!s && near(game, ent, 40)) { game.sfx.play('ui'); burst(game, ent, 1.8, '#ffb84a', 10); } else if (s) k = 0; }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },
  // ---- 징
  gong() {
    const g = part('gong', (B) => { for (const s of [1, -1]) { B.cyl(0.06, 0.08, 2, 8, ST.wood, { pos: [s * 0.72, 1, 0] }); B.box(0.16, 0.1, 0.8, ST.woodD, { pos: [s * 0.72, 0.05, 0] }); } B.box(1.9, 0.12, 0.14, ST.wood, { pos: [0, 2.02, 0] }); for (const s of [1, -1]) B.orb(0.1, ST.red, { pos: [s * 0.95, 2.05, 0] }, 8, 6); });
    const d = new THREE.Group(), dd = part('gong:disc', (B) => { B.cyl(0.5, 0.5, 0.1, 22, ST.gold, { pos: [0, -0.72, 0], rot: [PI / 2, 0, 0] }); B.cyl(0.2, 0.26, 0.08, 16, '#d8a83a', { pos: [0, -0.72, 0.08], rot: [PI / 2, 0, 0] }); for (const s of [1, -1]) B.tube([s * 0.3, -0.36, 0], [s * 0.3, 0, 0], 0.02, 0.02, 5, ST.red); });
    d.add(dd); d.position.y = 1.96; g.add(d); let a = 0;
    return { group: g, height: 2.3, update(dt) { a = Math.max(0, a - dt * 0.5); d.rotation.x = Math.sin(a * 26) * 0.45 * a; }, setState(s, now, game, ent) { if (!now && s && near(game, ent, 50)) { a = 1; game.sfx.play('bell'); for (let i = 0; i < 3; i++) game.ents.later(i * 0.16, () => game.fx.ring(ent.x, ent.z, { rad: 4 + i * 3, color: '#ffe6a0', core: '#ffffff', life: 0.7, width: 0.5 })); } }, dispose() {} };
  },
  // ---- 허수아비
  scarecrow() {
    const g = new THREE.Group(), b = part('scarecrow', (B) => {
      B.cyl(0.05, 0.06, 1.9, 7, ST.wood, { pos: [0, 0.95, 0] }); B.cyl(0.04, 0.04, 1.7, 6, ST.wood, { pos: [0, 1.4, 0], rot: [0, 0, PI / 2] });
      B.lathe([[0.36, 0.72], [0.32, 1], [0.24, 1.35], [0.13, 1.58], [0, 1.6]], 10, '#7d8f6a'); for (const s of [1, -1]) { B.box(0.62, 0.3, 0.2, '#7d8f6a', { pos: [s * 0.45, 1.4, 0], rot: [0, 0, s * -0.08] }); for (let i = 0; i < 6; i++) B.tube([s * 0.78, 1.38, 0], [s * (0.95 + (i % 3) * 0.03), 1.22 + i * 0.06, -0.12 + (i % 4) * 0.08], 0.018, 0.006, 4, '#dcc070'); }
      B.orb(0.24, '#e6cf96', { pos: [0, 1.82, 0], scale: [1, 1.05, 1] }, 12, 9); for (const s of [1, -1]) B.box(0.1, 0.03, 0.02, '#3a2a1c', { pos: [s * 0.09, 1.86, 0.22] }); B.box(0.14, 0.025, 0.02, '#3a2a1c', { pos: [0, 1.73, 0.225], rot: [0, 0, 0.15] });
      B.cone(0.52, 0.34, 14, '#c8a552', { pos: [0, 2.14, 0] }); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; B.tube([Math.sin(a) * 0.3, 0.8, Math.cos(a) * 0.3], [Math.sin(a) * 0.4, 0.55, Math.cos(a) * 0.4], 0.02, 0.008, 4, '#dcc070'); }
    });
    g.add(b); let t = Math.random() * 6; return { group: g, height: 2.4, update(dt) { t += dt; b.rotation.z = Math.sin(t * 1.7) * 0.05; b.rotation.y = Math.sin(t * 0.8) * 0.12; }, setState() {}, setDead() { b.rotation.x = -1.4; }, dispose() {} };
  },
  // ---- 혼불 등롱: 지키는 동안 불이 자란다
  lantern() {
    const g = part('lantern', (B, G) => {
      B.cyl(0.5, 0.6, 0.2, 8, ST.d, { pos: [0, 0.1, 0] }); B.cyl(0.07, 0.09, 2.5, 8, ST.woodD, { pos: [0, 1.35, 0] }); B.tube([0, 2.55, 0], [0, 2.7, 0.62], 0.05, 0.04, 6, ST.woodD);
      B.cyl(0.3, 0.42, 0.14, 8, ST.red, { pos: [0, 2.52, 0.62] }); B.cyl(0.28, 0.22, 0.1, 8, ST.red, { pos: [0, 1.72, 0.62] }); G.cyl(0.36, 0.32, 0.66, 12, '#bfe8ff', { pos: [0, 2.1, 0.62] }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; B.box(0.03, 0.68, 0.03, ST.red, { pos: [Math.sin(a) * 0.36, 2.1, 0.62 + Math.cos(a) * 0.36], rot: [0, a, 0] }); }
      for (let i = 0; i < 3; i++) B.tube([Math.sin(i * 2) * 0.05, 1.68, 0.62], [Math.sin(i * 2) * 0.08, 1.34, 0.62 + Math.cos(i * 2) * 0.05], 0.018, 0.008, 4, ST.gold);
    });
    const h = halo(4, '#9ad8ff', 0.5); h.position.z = 0.4; g.add(h); let t = 0, k = 0, want = 0;
    return { group: g, height: 2.9, update(dt) { t += dt; k += (want - k) * Math.min(1, dt * 0.4); h.scale.setScalar(1 + k * 0.9); h.material.opacity = 0.4 + 0.25 * k + 0.08 * Math.sin(t * 3); }, setState(s) { want = s ? 1 : 0; }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },
  // ================================================================ 동료의 이야기(matestory.js)
  // ---- 쇠덫: 이빨을 벌린 두 턱과 사슬, 자리를 표시한 붉은 천. 걷어 내면 덜컥 닫힌다
  trap() {
    const g = new THREE.Group(), base = part('trap:base', (B) => {
      B.cyl(0.34, 0.36, 0.035, 18, '#5b606b', { pos: [0, 0.03, 0] }); B.cyl(0.13, 0.15, 0.03, 14, '#8b94a4', { pos: [0, 0.062, 0] }); B.box(0.98, 0.04, 0.1, '#4a4f5c', { pos: [0, 0.035, 0] });
      for (const s of [1, -1]) { B.cyl(0.045, 0.045, 0.16, 8, '#363a45', { pos: [s * 0.46, 0.06, 0], rot: [PI / 2, 0, 0] }); B.box(0.1, 0.06, 0.2, '#363a45', { pos: [s * 0.46, 0.04, 0] }); }
      for (let i = 0; i < 7; i++) B.add(new THREE.TorusGeometry(0.045, 0.014, 5, 10), '#7c8493', { pos: [0.56 + i * 0.07, 0.03 + (i % 2) * 0.012, 0.05 + Math.sin(i * 0.9) * 0.07], rot: [i % 2 ? PI / 2 : 0.5, 0, 0.4] });
      B.cyl(0.032, 0.02, 0.62, 7, '#7a5234', { pos: [1.08, 0.24, 0.1], rot: [0, 0, 0.16] }); B.box(0.2, 0.13, 0.012, '#d23b32', { pos: [1.13, 0.46, 0.11], rot: [0.1, 0.25, 0.12] }); B.box(0.06, 0.18, 0.012, '#b22d27', { pos: [1.05, 0.38, 0.12], rot: [0, 0.2, -0.12] });
    }), jaw = () => part('trap:jaw', (B) => {
      const n = 15, P = (a, r = 0.46) => [Math.cos(a) * r, 0, Math.sin(a) * r];
      for (let i = 0; i < n; i++) { const a = PI * i / n, b = PI * (i + 1) / n; B.tube(P(a), P(b), 0.026, 0.026, 6, '#6a7180'); }
      for (let i = 1; i < 12; i++) { const a = PI * i / 12, [x, , z] = P(a); B.cone(0.026, 0.12, 5, '#c3cad6', { pos: [x * 0.98, 0.07, z * 0.98] }); }
    }), a = jaw(), b = jaw();
    b.rotation.y = PI; const L = new THREE.Group(), R = new THREE.Group(); L.add(a); R.add(b); L.position.y = R.position.y = 0.06; g.add(base, L, R);
    const c = clue(g, '#ff9a7a', 'snap'); let k = 0, want = 0;
    const set = () => { L.rotation.x = -1.42 * k; R.rotation.x = 1.42 * k; };
    return { ...c, height: 0.8, update(dt) { c.update(dt); if (k !== want) { k = Math.min(1, k + dt * 9); set(); } }, setState(s, now, game, ent) { c.setState(s, now, game, ent); want = s ? 1 : 0; if (now) { k = want; set(); } } };
  },
  // ---- 돌무더기: 하나씩 얹은 돌과 빛바랜 천, 그 앞의 밥그릇 둘
  cairn() {
    const g = part('cairn', (B) => {
      const C = [['#8f9290', '#c4c7c0'], ['#7e827f', '#b2b6ae'], ['#9a9688', '#cfcab8']];
      const lay = [[7, 0.62, 0.17, 0.3], [6, 0.44, 0.47, 0.27], [4, 0.27, 0.74, 0.24], [2, 0.1, 0.98, 0.2]]; let s = 3;
      for (const [n, r, y, d] of lay) for (let i = 0; i < n; i++) { const a = i / n * TAU + y * 5, [c0, c1] = C[(i + s) % 3]; rockBlob(B, { p: [Math.sin(a) * r, y, Math.cos(a) * r], r: d * (0.92 + ((i * 7 + s) % 5) * 0.05), c0, c1, seed: ++s }); }
      rockBlob(B, { p: [0, 1.26, 0], r: 0.17, c0: '#a7a596', c1: '#dcd8c6', seed: 40 });
      B.tube([0.5, 0, -0.5], [0.42, 1.55, -0.42], 0.03, 0.022, 6, '#6b4a30'); for (let i = 0; i < 3; i++) B.box(0.09, 0.42 - i * 0.07, 0.012, ['#c94a40', '#e8dcc0', '#4a78b8'][i], { pos: [0.36 + i * 0.09, 1.28, -0.4 + i * 0.02], rot: [0.08, 0.2, (i - 1) * 0.16] });
      B.box(0.62, 0.06, 0.32, '#8d8c84', { pos: [0, 0.06, 0.98] });
      for (const x of [-0.15, 0.15]) { B.cyl(0.105, 0.06, 0.09, 14, '#d9b45a', { pos: [x, 0.135, 0.98] }); B.orb(0.088, '#fffdf4', { pos: [x, 0.175, 0.98], scale: [1, 0.72, 1] }, 12, 8); }
    });
    const h = halo(2.2, '#ffe2a8', 0.22); h.position.y = 0.5; g.add(h);
    return { group: g, height: 1.7, update() {}, setState() {}, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },
  // ---- 물가의 등불: 연꽃잎을 두른 종이등. 받침대 위에서 일렁인다
  wlamp() {
    const g = new THREE.Group(); g.add(part('wlamp:stand', (B) => {
      for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; B.tube([Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3], [Math.sin(a) * 0.09, 0.62, Math.cos(a) * 0.09], 0.028, 0.022, 6, '#6b4a30'); }
      B.cyl(0.2, 0.16, 0.05, 12, '#7d5638', { pos: [0, 0.64, 0] });
    }));
    const top = part('wlamp:top', (B, G) => {
      for (const [n, r, y, t, c, w] of [[8, 0.3, 0.02, 0.62, '#f7a9c4', 0.11], [8, 0.22, 0.05, 0.34, '#ffd3e0', 0.1]]) for (let i = 0; i < n; i++) { const a = (i + (y > 0.03 ? 0.5 : 0)) / n * TAU; B.orb(w, c, { pos: [Math.sin(a) * r, y + 0.05, Math.cos(a) * r], scale: [0.8, 0.28, 1.6], rot: [-t, a, 0] }, 9, 6); }
      B.cyl(0.17, 0.17, 0.03, 8, '#c8504a', { pos: [0, 0.07, 0] }); G.cyl(0.13, 0.155, 0.3, 8, '#ffe2a0', { pos: [0, 0.24, 0] }); B.cyl(0.03, 0.15, 0.06, 8, '#c8504a', { pos: [0, 0.42, 0] });
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; B.tube([Math.sin(a) * 0.157, 0.09, Math.cos(a) * 0.157], [Math.sin(a) * 0.132, 0.39, Math.cos(a) * 0.132], 0.008, 0.008, 4, '#a8403a'); }
    }); top.position.y = 0.67; g.add(top);
    const h = halo(2.6, '#ffc97a', 0.5); h.position.y = 0.95; g.add(h);
    let t = Math.random() * 9, k = 1, want = 1;
    return { group: g, height: 1.4, update(dt) { t += dt; k += (want - k) * Math.min(1, dt * 2); top.position.y = 0.67 + Math.sin(t * 1.3) * 0.018; top.rotation.y = Math.sin(t * 0.4) * 0.3; h.material.opacity = (0.4 + 0.1 * Math.sin(t * 2.6) + 0.05 * Math.sin(t * 7.1)) * (0.35 + k * 0.65); h.material.color.set(want > 0.5 ? '#ffc97a' : '#9ad8ff'); },
      setState(s, now, game, ent) { if (!now && s && near(game, ent)) { game.sfx.play('chime'); burst(game, ent, 1, '#ffd9a0', 14); } }, dispose() { h.geometry.dispose(); h.material.dispose(); } };
  },
  // ---- 물에 뜬 등불. 물결을 따라 흔들린다
  flamp() {
    const m = BUILD.wlamp(), [stand, top] = m.group.children; stand.visible = false; top.scale.setScalar(1.25); const h = m.group.children[2]; let t = Math.random() * 9;
    return { ...m, height: 0.8, setState() {}, update(dt) { m.update(dt); t += dt; top.position.y = 0.02 + Math.sin(t * 1.1) * 0.04; top.rotation.x = Math.sin(t * 0.9) * 0.06; top.rotation.z = Math.cos(t * 0.75) * 0.06; h.position.y = 0.34; } };
  },
  // ---- 꺼벙이 도깨비: 수수께끼를 좋아하는 진짜 도깨비
  talkman2() {
    const m = createMonster('dokkaebi'), g = new THREE.Group(); m.group.scale.multiplyScalar(0.92); g.add(m.group); let s0 = 0;
    return { group: g, height: (m.height || 1.7) * 0.92, update(dt) { m.update(dt); }, setOutline(on) { m.setOutline?.(on); },
      setState(s, now, game, ent) { if (!now && s !== s0 && near(game, ent)) { if (s === 1) { m.impact?.(0.7, 0, -1); game.sfx.play('boon'); burst(game, ent, 1.6, '#ffe08a', 20); } else if (s === 2) { m.play?.('attack', 1, { attack: 0 }); game.sfx.play('roar'); burst(game, ent, 1.6, '#ff5a3a', 20); } } s0 = s; }, dispose() { m.dispose?.(); } };
  },
  // ================================================================ 해거름
  // ---- 물그림자: 얼음 밑에 비친 흔들리는 동아줄
  ripple() {
    const g = new THREE.Group(), mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { t: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float t; uniform float k; varying vec2 v; void main(){ float r = length(v); if (r > 1.0) discard; float w = sin(r * 26.0 - t * 3.0) * 0.5 + 0.5; vec3 c = mix(vec3(0.05, 0.1, 0.24), vec3(0.62, 0.4, 0.5), smoothstep(0.9, 0.0, length(v - vec2(0.1, -0.5))));
        float x = v.x + sin(v.y * 7.0 + t * 1.6) * 0.07 * (0.4 + r), tw = abs(sin((v.y * 9.0 + x * 9.0) * 1.6)); float rope = smoothstep(0.1, 0.075, abs(x)) * smoothstep(-0.75, -0.6, v.y); c = mix(c, mix(vec3(0.5, 0.26, 0.08), vec3(1.0, 0.85, 0.5), tw), rope * k);
        c += vec3(0.5, 0.7, 1.0) * pow(w, 6.0) * 0.3; gl_FragColor = vec4(c, smoothstep(1.0, 0.72, r) * (0.55 + 0.4 * k));
        #include <colorspace_fragment>
      }` });
    const m = new THREE.Mesh(new THREE.CircleGeometry(1.35, 40), mat); m.rotation.x = -PI / 2; m.position.y = 0.07; m.renderOrder = 2; g.add(m);
    const c = clue(g, '#ffd9a0', 'chime'); let k = 1, want = 1;
    return { ...c, height: 0.9, update(dt) { c.update(dt); mat.uniforms.t.value += dt; k += (want - k) * Math.min(1, dt * 1.5); mat.uniforms.k.value = k; }, setState(s, now, game, ent) { c.setState(s, now, game, ent); want = s ? 0 : 1; if (now) k = want; if (!now && s && near(game, ent)) game.fx.ring(ent.x, ent.z, { rad: 2.6, color: '#ffd9a0', core: '#ffffff', life: 0.9, width: 0.3 }); }, dispose() { c.dispose(); m.geometry.dispose(); mat.dispose(); } };
  },
  // ---- 흩어진 떡함지: 엎어진 함지와 구르는 떡
  tteok() {
    const basin = part('tteok:basin', (B) => { B.lathe([[0.001, 0], [0.2, 0], [0.33, 0.13], [0.35, 0.15], [0.32, 0.155], [0.19, 0.035], [0.001, 0.035]], 20, '#7a4e30', { color2: '#b98350' }); }), g = new THREE.Group(), cakes = part('tteok:cakes', (B) => {
      const c = ['#ffffff', '#d8604a', '#cfe2a4', '#f4c8d0'];
      for (let i = 0; i < 15; i++) { const a = i * 2.399, r = 0.12 + Math.sqrt(i / 15) * 0.72; B.orb(0.085, c[i % 4], { pos: [Math.cos(a) * r + 0.1, 0.06, Math.sin(a) * r + 0.12], scale: [1.25, 0.72, 0.92], rot: [0, a * 1.7, 0] }, 9, 6); }
      B.box(0.62, 0.012, 0.5, '#fbf5e6', { pos: [0.05, 0.012, 0.15], rot: [0, 0.4, 0] }); B.add(new THREE.TorusGeometry(0.1, 0.035, 7, 18), '#d8b468', { pos: [-0.62, 0.04, 0.3], rot: [PI / 2, 0, 0] });
    });
    basin.position.set(-0.28, 0.2, -0.26); basin.rotation.set(1.05, 0.4, 0.35); g.add(basin, cakes);
    const c = clue(g, '#ffe0b0', 'pickup'); return { ...c, height: 0.7, setState(s, now, game, ent) { c.setState(s, now, game, ent); cakes.visible = !s; } };
  },
  // ---- 체 거는 장대: 걸고 나면 체가 매달려 돈다. 야광귀는 구멍을 세느라 넋이 나간다
  sieve() {
    const g = part('sieve:pole', (B) => { B.cyl(0.05, 0.065, 2.3, 8, ST.wood, { pos: [0, 1.15, 0] }); B.tube([0, 2.12, 0], [0.62, 2.3, 0], 0.04, 0.03, 6, ST.wood); B.tube([0, 1.8, 0], [0.34, 2.2, 0], 0.028, 0.024, 6, ST.woodD); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; rockBlob(B, { p: [Math.cos(a) * 0.22, 0.08, Math.sin(a) * 0.22], r: 0.15, seed: 20 + i, detail: 0, c0: ST.d, c1: ST.l }); } });
    const hang = new THREE.Group(), net = part('sieve:net', (B) => {
      B.tube([0, 0, 0], [0, -0.3, 0], 0.012, 0.012, 5, '#c4402f'); B.cyl(0.36, 0.36, 0.16, 22, '#c39058', { pos: [0, -0.66, 0], rot: [PI / 2, 0, 0], color2: '#e8bd84' }); B.cyl(0.325, 0.325, 0.17, 22, '#4a3626', { pos: [0, -0.66, 0], rot: [PI / 2, 0, 0] });
      for (let i = -4; i <= 4; i++) { const q = i * 0.07, l = Math.sqrt(0.32 * 0.32 - q * q); for (const z of [0.088, -0.088]) { B.box(0.012, l * 2, 0.008, '#f0e2c0', { pos: [q, -0.66, z] }); B.box(l * 2, 0.012, 0.008, '#e2cfa4', { pos: [0, -0.66 + q, z] }); } }
    });
    hang.add(net); hang.position.set(0.6, 2.28, 0); g.add(hang); const c = clue(g, '#d8ffb0', 'chime'); let t = 0, sw = 0; hang.visible = false;
    return { ...c, height: 2.5, update(dt) { c.update(dt); t += dt; sw = Math.max(0, sw - dt * 0.4); hang.rotation.z = Math.sin(t * 2.6) * (0.08 + sw * 0.5); hang.rotation.y = Math.sin(t * 0.8) * 0.7; }, setState(s, now, game, ent) { c.setState(s, now, game, ent); hang.visible = !!s; if (!now && s) sw = 1; } };
  },
  // ---- 절구 옆의 토끼: 두 발로 서서 절굿공이에 기대 있다
  talkrabbit() {
    const m = createMonster('moonrabbit'), g = new THREE.Group(); g.add(m.group); let s0 = 0;
    return { group: g, height: m.height || 1.6, update(dt) { m.update(dt); }, setOutline(on) { m.setOutline?.(on); },
      setState(s, now, game, ent) { if (!now && s !== s0 && near(game, ent)) { if (s === 1) { m.impact?.(0.7, 0, -1); game.sfx.play('boon'); burst(game, ent, 1.4, '#fff0b8', 20); } else if (s === 2) { m.play?.('attack', 1, { attack: 0 }); game.sfx.play('snort'); burst(game, ent, 1.4, '#ff8a7a', 18); } } s0 = s; }, dispose() { m.dispose?.(); } };
  },
  // ---- 고갯마루 돌무더기: 얹으면 꼭대기에 돌 하나가 더 앉는다
  stonepile() {
    const g = part('stonepile', (B) => { let s = 60; for (const [n, r, y, d] of [[7, 0.52, 0.15, 0.26], [5, 0.34, 0.42, 0.24], [3, 0.18, 0.66, 0.21]]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + y * 4, w = (i + s) % 3; rockBlob(B, { p: [Math.sin(a) * r, y, Math.cos(a) * r], r: d, c0: ['#8f8478', '#7a7068', '#9c8f7c'][w], c1: ['#cdbfaa', '#b0a494', '#dccdb2'][w], seed: ++s }); } B.tube([-0.5, 0, -0.35], [-0.44, 1.5, -0.3], 0.028, 0.02, 6, '#6b4a30'); for (let i = 0; i < 3; i++) B.box(0.09, 0.4 - i * 0.06, 0.012, ['#c94a40', '#e8dcc0', '#4a78b8'][i], { pos: [-0.44 + (i - 1) * 0.09, 1.24, -0.28 + i * 0.015], rot: [0.08, 0.2, (i - 1) * 0.16] }); });
    const top = part('stonepile:top', (B) => { rockBlob(B, { p: [0, 0, 0], r: 0.2, s: [1.1, 0.75, 1], c0: '#c8b48e', c1: '#fff0cc', seed: 99 }); }); top.position.y = 0.94; top.visible = false; g.add(top);
    const c = clue(g, '#ffe6b0', 'mine'); let f = 1; return { ...c, height: 1.5, update(dt) { c.update(dt); if (f < 1) { f = Math.min(1, f + dt * 3.2); top.position.y = 0.94 + (1 - f) * (1 - f) * 0.9; } }, setState(s, now, game, ent) { c.setState(s, now, game, ent); top.visible = !!s; if (!now && s) f = 0; } };
  },
  // ---- 하늘에서 내려온 두 줄: 성한 줄은 금빛 보푸라기가 일고, 썩은 줄은 거무스름하고 가루가 떨어진다
  rope_ok: () => skyRope(true), rope_bad: () => skyRope(false),
  // ---- 숯가마
  kiln() {
    const g = part('kiln', (B, G) => {
      B.orb(1.9, '#a5714c', { pos: [0, 0.1, 0], scale: [1, 0.86, 1.05] }, 18, 12); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 0.2 + (i % 5) * 0.28, r = Math.sqrt(Math.max(0, 1 - (y / 1.72) ** 2)) * 1.92; if (Math.cos(a) > 0.75 && y < 1.1) continue; rockBlob(B, { p: [Math.sin(a) * r, y, Math.cos(a) * r], r: 0.24, c0: '#7a6450', c1: i % 2 ? '#b09a80' : '#9c866c', seed: i, detail: 0 }); }
      B.box(1.1, 1.05, 0.5, ST.d, { pos: [0, 0.55, 1.75] }); B.box(0.76, 0.78, 0.2, '#1c1412', { pos: [0, 0.46, 1.95] }); G.box(0.6, 0.12, 0.05, '#ff7a2a', { pos: [0, 0.14, 2.06] }); B.cyl(0.26, 0.34, 0.6, 9, '#8a5a3c', { pos: [0, 1.9, -0.5] });
      for (let i = 0; i < 8; i++) B.cyl(0.09, 0.09, 1, 7, i % 2 ? ST.wood : ST.woodD, { pos: [2.15 + (i % 3) * 0.19, 0.1 + ((i / 3) | 0) * 0.18, 0.2], rot: [PI / 2, 0, 0] });
    });
    const f = flame(0.9); f.position.set(0, 0.14, 1.95); g.add(f); let tick = 0, on = 0, G = null, E = null;
    return { group: g, height: 2.5, update(dt) { f.userData.tick(dt); f.scale.setScalar(0.35 + on * 0.65); if (on && G && (tick -= dt) < 0) { tick = 0.24; G.fx.smoke(E.x, E.y + 2.4, E.z - 0.5, { n: 1 }); } }, setState(s, now, game, ent) { G = game; E = ent; if (s && !on && !now) game.sfx.play('ignite'); on = s ? 1 : 0; }, dispose() {} };
  },
};
Object.assign(BUILD, miriBuild({ part, clue, halo, burst, near }), lateBuild({ part, clue }), gvBuild({ part, halo, flame }), dunBuild({ part, halo, burst, near }));
export const PROP_IDS = Object.keys(BUILD);
export function createProp(type) { return BUILD[type](); }
