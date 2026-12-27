// 둘째 무기의 연출: 월도의 반달과 갈라지는 땅, 창의 돌진과 용오름, 부채의 바람·깃·꽃잎·봉황, 사슬의 고리와 회오리.
//   playAction(combatfx.js)이 부른다. start2 는 동작을 시작할 때, hit2 는 판정마다. 맡았으면 true 를 돌려준다
import * as THREE from 'three';
import { groundAt } from './engine/terrain.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const yAt = (x, z) => Math.max(groundAt(x, z), 0);

export const SECOND_WEAPONS = new Set(['glaive', 'spear', 'fan', 'chain', 'flag']);
export const PAL2 = {
  swordsman: { main: '#a8ecff', core: '#ffffff', edge: '#2a7ad8' },
  archer: { main: '#b8ffb0', core: '#ffffff', edge: '#0f9a5a' },
  mage: { main: '#c8fff0', core: '#ffffff', edge: '#2ab8a0' },
  assassin: { main: '#e0c8ff', core: '#ffffff', edge: '#7a3de0' },
  mudang: { main: '#ffc24a', core: '#ffffff', edge: '#e8402a' },
};
export const SKILL_PAL2 = {
  sg_split: { main: '#9fe0ff', core: '#ffffff', edge: '#2a6ae0' }, sg_store: { main: '#ffd27a', core: '#ffffff', edge: '#ff8a1e' }, sg_ult: { main: '#c8f4ff', core: '#ffffff', edge: '#3a86ff' },
  ap_throw: { main: '#c8ff9a', core: '#ffffff', edge: '#3a9a2a' }, ap_ult: { main: '#8affd0', core: '#ffffff', edge: '#1a9ab8' },
  mf_crane: { main: '#ffffff', core: '#ffffff', edge: '#8ac8e8' }, mf_petal: { main: '#ffb0cc', core: '#ffffff', edge: '#e0407a' }, mf_ult: { main: '#ffb46a', core: '#fff6d8', edge: '#f0321a' },
  ac_hook: { main: '#d9b8ff', core: '#ffffff', edge: '#7a3de0' }, ac_bind: { main: '#b89aff', core: '#ffffff', edge: '#5a2ab8' }, ac_ult: { main: '#e6d0ff', core: '#ffffff', edge: '#8a3df0' },
  fx_store: { main: '#ffd27a', core: '#ffffff' }, fx_pin: { main: '#c8ff9a' }, fx_twister: { main: '#c8fff0' }, fx_bloom: { main: '#ffb0cc' }, fx_link: { main: '#b89aff', core: '#ffffff' },
};

// ------------------------------------------------------------------ 날아다니는 큰 형상
const glowMat = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexColors: true, ...o });
function tri(list) {          // [[x,y,z,'색']…] 셋씩
  const g = new THREE.BufferGeometry(), p = [], c = [], q = new THREE.Color();
  for (const [x, y, z, col] of list) { p.push(x, y, z); q.set(col); c.push(q.r, q.g, q.b); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}
// 봉황: 물방울 몸, 깃이 갈라진 두 날개, 세 갈래 꼬리
function makePhoenix() {
  const g = new THREE.Group(), mat = glowMat({ opacity: 0.95 }), HOT = '#fff2b8', MID = '#ffa62a', RED = '#f0381a', DK = '#7a0f08';
  const body = new THREE.Mesh(tri([[0, 0.1, 1.15, HOT], [0.2, 0, 0.2, MID], [-0.2, 0, 0.2, MID], [0.2, 0, 0.2, MID], [0, 0.05, -0.9, RED], [-0.2, 0, 0.2, MID], [0, 0.34, 1.5, HOT], [0.09, 0.12, 0.9, MID], [-0.09, 0.12, 0.9, MID], [0, 0.34, 1.5, HOT], [0, 0.26, 1.78, '#ffffff'], [0, 0.2, 1.4, MID]]), mat);
  g.add(body);
  g.userData.w = [];
  for (const s of [1, -1]) {
    const v = [];
    v.push([0, 0, 0.55, HOT], [s * 1.2, 0.1, 0.75, MID], [0, 0, -0.35, MID], [s * 1.2, 0.1, 0.75, MID], [s * 1.1, 0.02, -0.1, RED], [0, 0, -0.35, MID]);
    for (let i = 0; i < 7; i++) { const u = i / 6, x0 = s * (0.7 + u * 0.55), z0 = 0.55 + u * 0.2, x1 = s * (1.0 + u * 1.75), z1 = -1.15 + u * 1.15; v.push([x0, 0.06, z0, HOT], [x1, 0.02, z1, DK], [x0 + s * 0.2, 0.05, z0 - 0.32, RED]); }
    const w = new THREE.Mesh(tri(v), mat); w.position.set(s * 0.12, 0.08, 0.1); g.add(w); g.userData.w.push(w);
  }
  g.userData.t = [];
  for (let i = -1; i <= 1; i++) { const t = new THREE.Mesh(tri([[0, 0, 0, MID], [0.12, 0, -1.3, RED], [-0.12, 0, -1.3, RED], [0.12, 0, -1.3, RED], [0, 0, -2.8, DK], [-0.12, 0, -1.3, RED], [0.16, 0.01, -2.2, HOT], [0, 0.01, -2.75, MID], [-0.16, 0.01, -2.2, HOT]]), mat); t.position.set(i * 0.12, 0, -0.7); t.rotation.y = i * -0.22; g.add(t); g.userData.t.push(t); }
  g.traverse((o) => { o.frustumCulled = false; o.renderOrder = 6; });
  return g;
}
function phoenix(game, x, y, z, yaw, len, scale, life) {
  const { fx } = game, m = fx._take('phoenix', makePhoenix), dx = Math.sin(yaw), dz = Math.cos(yaw);
  m.rotation.set(0, yaw, 0, 'YXZ');
  let emit = 0;
  fx._add(m, life, (k, dt) => {
    const u = 1 - Math.pow(1 - k, 1.5), d = u * len, h = 1.3 + Math.sin(k * Math.PI) * 0.9, px = x + dx * d, pz = z + dz * d, py = Math.max(y, yAt(px, pz)) + h;
    m.position.set(px, py, pz);
    m.scale.setScalar(scale * Math.min(1, k * 7) * (1 - Math.max(0, k - 0.82) / 0.18));
    const f = Math.sin(k * 15) * 0.6;
    m.userData.w[0].rotation.z = f; m.userData.w[1].rotation.z = -f; m.userData.t.forEach((t, i) => { t.rotation.x = Math.sin(k * 12 + i) * 0.12; });
    if ((emit += dt) > 0.028) { emit = 0; fx.flames(px - dx * scale, py - 0.5, pz - dz * scale, { n: 3, rad: scale * 0.8, size: 1.1, speed: 1.2, life: 0.42 }); }
  });
}
// 용오름: 나선으로 감아 오르는 물기둥
function makeColumn() {
  const pos = [], uv = [], idx = [], S = 26, H = 16;
  for (let j = 0; j <= H; j++) for (let i = 0; i <= S; i++) { const a = (i / S) * TAU, v = j / H, r = 0.5 + v * v * 0.55 + 0.1 * Math.sin(v * 9); pos.push(Math.cos(a) * r, v, Math.sin(a) * r); uv.push(i / S, v); }
  for (let j = 0; j < H; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i, b = a + S + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uA: { value: 1 }, uC: { value: new THREE.Color() }, uE: { value: new THREE.Color() }, uN: { value: 3 } },
    vertexShader: 'varying vec2 vUv; varying float vF; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * vec3(position.x, 0.0, position.z)); vF = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uT, uA, uN; uniform vec3 uC, uE; varying vec2 vUv; varying float vF;
      void main(){ float s = fract(vUv.x * uN + vUv.y * 2.6 - uT * 2.2); float band = smoothstep(0.0, 0.16, s) * (1.0 - smoothstep(0.34, 0.62, s));
        float thin = smoothstep(0.7, 0.76, s) * (1.0 - smoothstep(0.8, 0.88, s));
        float a = (band * 0.62 + thin * 0.5 + (1.0 - vF) * 0.16) * smoothstep(0.0, 0.06, vUv.y) * (1.0 - smoothstep(0.62, 1.0, vUv.y)) * uA;
        if (a < 0.01) discard; vec3 c = mix(uE, uC, band); c = mix(c, vec3(1.0), smoothstep(0.1, 0.3, band) * thin + band * band * 0.35); gl_FragColor = vec4(c, a); }`,
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 4;
  return m;
}
export function column(fx, x, z, { rad = 3, height = 7, color = '#a8ffe0', edge = '#1a9ab8', life = 1, arms = 3, follow = null } = {}) {
  const m = fx._take('column', makeColumn), u = m.material.uniforms, y = yAt(x, z);
  u.uC.value.set(color); u.uE.value.set(edge); u.uN.value = arms; m.position.set(x, y, z);
  return fx._add(m, life, (k) => {
    if (follow) m.position.set(follow.x, yAt(follow.x, follow.z), follow.z);
    const g = 1 - Math.pow(1 - Math.min(1, k * 4), 3); u.uT.value = k * life; u.uA.value = Math.min(1, (1 - k) / 0.3);
    m.scale.set(rad * (0.55 + 0.45 * g), height * g, rad * (0.55 + 0.45 * g));
  });
}
// 흩날리는 깃·꽃잎
export const feathers = (fx, x, y, z, color, color2, n, rad = 1.4) => { fx.shards(x, y, z, { color, color2, n, speed: rad * 2.4, size: 0.24, gravity: 1.6, life: 1.1, up: 0.8, opq: 0.9, drag: 2.4 }); };

// 땅이 길게 갈라지며 솟구친다
function rift(game, ent, r, len, wid, pal, second, near) {
  const { fx, ents } = game, dx = Math.sin(r), dz = Math.cos(r), x = ent.x, z = ent.z, n = Math.ceil(len / 2.1);
  for (let i = 0; i < n; i++) ents.later(i * 0.022, () => {
    const d = 1.4 + i * 2.1, px = x + dx * d, pz = z + dz * d, y = yAt(px, pz);
    if (!second) fx.crack(px, pz, { rad: wid * 0.62, color: pal.main, life: 1.7 });
    const c = game.world.camera.position;       // 눈앞에서 솟는 것은 화면을 가리므로 뺀다
    if (Math.hypot(px - c.x, pz - c.z) > 6) for (const s of [-1, 1]) fx.thrust(px + dz * s * wid * 0.12, y - 0.3, pz - dx * s * wid * 0.12, r + s * 0.5, { len: second ? 3.8 : 2.4, width: second ? 0.52 : 0.36, color: pal.main, core: pal.core, edge: pal.edge, life: second ? 0.38 : 0.26, pitch: -1.2 + rnd(-0.1, 0.1) });
    fx.shards(px, y + 0.2, pz, { color: '#6b5a48', color2: '#b0a088', n: 3, speed: second ? 9 : 6, size: 0.24, gravity: 17, life: 0.7 });
    if (i % 2 === 0) fx.dust(px, y, pz, { n: 3, size: 0.8, speed: 3, ring: wid * 0.2, life: 0.6 });
  });
  if (near) { game.sfx.play('boom'); }
}
const near2 = (game, ent, d) => !!ent.isMe || (game.ents.me && Math.hypot(ent.x - game.ents.me.x, ent.z - game.ents.me.z) < d);
const shake = (game, ent, a, punch = 0) => { game.cam.addShake(ent.isMe ? a : a * 0.35); if (ent.isMe && punch) game.cam.punch(punch); };

// ------------------------------------------------------------------ 시작
export function start2(game, ent, action, kind, r, gx, gz, pal, play) {
  const { fx, ents } = game, fX = Math.sin(r), fZ = Math.cos(r), w = ent.model.weaponKind;
  switch (kind) {
    case 'moon': play('swingBig'); return true;
    case 'split':
      if (!action.ult) { fx.ring(ent.x, ent.z, { rad: 2, color: pal.main, life: 0.3, teeth: 14 }); fx.dust(ent.x, ent.y, ent.z, { n: 6, size: 0.6, speed: 3 }); }
      play('swingBig'); return true;
    case 'store':
      ents.schedule(ent, 0.28, () => { fx.ring(ent.x, ent.z, { rad: 2.6, color: pal.main, life: 0.45 }); fx.crack(ent.x, ent.z, { rad: 1.6, color: pal.main, life: 1.4 }); fx.pillar(ent.x, ent.z, { color: pal.main, rad: 0.9, height: 6, life: 0.7 }); if (near2(game, ent, 24)) game.sfx.play('plant'); });
      play('guard'); return true;
    case 'lance': play(action.move && action.move.dist > 3 ? 'dash' : 'thrust'); return true;
    case 'land': fx.dust(ent.x, ent.y, ent.z, { n: 6, size: 0.6, speed: 3 }); play('dash'); return true;
    case 'spearfall':
      ents.schedule(ent, 0.31, () => {
        // 손을 떠난 창이 겨눈 자리까지 날아가 꽂힌다
        const x0 = ent.x + fX * 0.6, z0 = ent.z + fZ * 0.6, y0 = ent.y + 1.7, y1 = yAt(gx, gz), len = Math.hypot(gx - x0, gz - z0), n = 5;
        for (let i = 0; i < n; i++) ents.later(i * 0.036, () => { const k = i / n, up = Math.sin(k * Math.PI) * 1.4, dy = (y1 - y0) / Math.max(1, len) + Math.cos(k * Math.PI) * 0.5; fx.thrust(x0 + (gx - x0) * k, y0 + (y1 - y0) * k + up, z0 + (gz - z0) * k, r, { len: len / n + 2.2, width: 0.42, color: pal.main, core: pal.core, edge: pal.edge, life: 0.2, pitch: -Math.atan(dy) }); });
        play('bowBig');
      });
      play('swing'); return true;
    case 'dragon': fx.sigil(ent.x + fX * 1.5, ent.z + fZ * 1.5, { rad: 5, color: pal.main, life: 1.3 }); play('swingBig'); return true;
    case 'gust': play('gust'); return true;
    case 'twister': fx.ring(ent.x, ent.z, { rad: 2, color: pal.main, life: 0.4 }); play('gust'); return true;
    case 'feather': play('gust'); return true;
    case 'petal':
      ents.schedule(ent, 0.2, () => { fx.ring(ent.x, ent.z, { rad: action.art.rad, color: pal.main, life: 0.6 }); feathers(fx, ent.x, ent.y + 1.2, ent.z, '#ffb0cc', '#ffffff', 22, 2.6); });
      play('bloom'); return true;
    case 'phoenix': fx.sigil(ent.x, ent.z, { rad: 3.4, color: pal.main, life: 1 }); fx.aura(ent.x, ent.y, ent.z, { color: pal.main, dur: 0.6, rate: 40 }); play('charge'); return true;
    case 'hook': play('chain'); return true;
    case 'chainspin': play('chain'); return true;
    case 'chainleap': {
      const x0 = ent.fromX ?? ent.x, z0 = ent.fromZ ?? ent.z, len = Math.hypot(ent.x - x0, ent.z - z0);
      ent.fromX = ent.fromZ = undefined;
      fx.smoke(x0, ent.y, z0, { color: '#6a4a98', n: 6, life: 0.45, size: 0.7 });
      if (len > 0.5) for (const h of [0.9, 1.3]) fx.thrust(x0, ent.y + h, z0, Math.atan2(ent.x - x0, ent.z - z0), { len: len + 0.8, width: 0.4, color: pal.main, edge: pal.edge, life: 0.26 });
      play('chain'); play('dash'); return true;
    }
    case 'bind': fx.sigil(ent.x, ent.z, { rad: 4.5, color: pal.main, life: 0.9 }); play('chain'); return true;
    default:
  }
  if (!SECOND_WEAPONS.has(w)) return false;
  // 기본 공격
  if (w === 'fan') play('gust'); else if (w === 'chain') play('chainSwing'); else if (w === 'spear') play(action.anim === 'pSweep' ? 'swing' : 'thrust'); else play('swingBig');
  return true;
}

// ------------------------------------------------------------------ 판정마다. early: 미리 그려 둘 시간(초)
export const lead2 = (w, hit) => (hit.shape === 'proj' ? 0 : w === 'spear' ? 0.02 : w === 'chain' ? 0.05 : hit.shape === 'arc' || hit.shape === 'circle' ? 0.07 : 0.02);
export function hit2(game, ent, action, kind, hit, i, r, gx, gz, pal, step) {
  const { fx, ents, sfx } = game, w = ent.model.weaponKind;
  if (!SECOND_WEAPONS.has(w)) return false;
  const x = ent.x, y = ent.y, z = ent.z, fX = Math.sin(r), fZ = Math.cos(r), near = near2(game, ent, 34), last = i === action.hits.length - 1, C3 = { color: pal.main, core: pal.core, edge: pal.edge };
  const play = (n) => { if (near) sfx.play(n); };
  const flip = (step + i) % 2 === 1;
  switch (kind) {
    case 'moon':
      if (hit.shape === 'proj') return false;
      if (hit.shape === 'circle') fx.spin(x, y, z, { rad: hit.rad, ...C3, life: 0.4, width: 0.4, tilt: 0.12 });
      else fx.slash(x, y, z, r, { range: hit.range * 0.9, angle: hit.angle + 20, flip: false, tilt: -0.34, life: 0.3, width: 0.44, ...C3 });
      fx.dust(x + fX * 2, y, z + fZ * 2, { n: 6, size: 0.6, speed: 3 }); shake(game, ent, 0.12, 1.4);
      return true;
    case 'spin':
      fx.spin(x, y, z, { rad: (hit.rad || 4) * (last ? 1.05 : 0.95), ...C3, yaw: r + i * 1.5, flip: false, tilt: (i % 2 ? 0.1 : -0.1), life: 0.34, width: last ? 0.42 : 0.32, follow: ent });
      fx.dust(x, y, z, { n: 6, size: 0.6, speed: hit.kb < 0 ? -2.4 : 4, ring: hit.rad * 0.5 });
      if (last) { fx.ring(x, z, { rad: hit.rad, color: pal.main, life: 0.36 }); if (i) shake(game, ent, 0.18, 1.6); }
      play(last ? 'swingBig' : 'swing');
      return true;
    case 'split':
      if (hit.shape === 'arc') { fx.slash(x, y, z, r, { range: hit.range * 0.86, angle: hit.angle + 10, flip: i === 1, tilt: i ? 0.28 : -0.28, life: 0.32, width: 0.44, ...C3 }); play('swingBig'); shake(game, ent, 0.16); return true; }
      if (!(i && !action.ult)) {
        // 위에서 내려긋는 세로 초승달
        fx.slash(x + fX * 1.2, y, z + fZ * 1.2, r, { range: action.ult ? 6.4 : 4.2, angle: 175, tilt: -1.5, pitch: 0, life: 0.34, width: 0.46, height: 1.6, ...C3 });
        fx.burst(x + fX * 2, y + 0.6, z + fZ * 2, { rad: 1.4, color: pal.main, smoke: false });
        shake(game, ent, action.ult ? 0.55 : 0.36, action.ult ? 5 : 3); play('boom');
      } else shake(game, ent, 0.24, 1.5);
      rift(game, ent, r, hit.len, hit.wid, pal, !!i, near);
      return true;
    case 'lance': {
      const back = hit.back || 0, big = action.basic ? false : last;
      if (action.anim === 'pFlurry' && !last) { const s = rnd(-0.55, 0.55), h = rnd(0.7, 1.6); fx.thrust(x + fZ * s, y + h, z - fX * s, r + rnd(-0.09, 0.09), { len: hit.len + 0.5, width: 0.42, ...C3, life: 0.16 }); play('thrust'); return true; }
      fx.thrust(x - fX * back, y + 1.1, z - fZ * back, r, { len: back + hit.len + 0.6, width: big ? 0.8 : 0.55, ...C3, life: 0.28 });
      if (big) { fx.ringDir(x + fX * (hit.len - 0.6), y + 1.15, z + fZ * (hit.len - 0.6), r, { rad: 1.5, color: pal.main, life: 0.26 }); fx.flash(x + fX * hit.len, y + 1.15, z + fZ * hit.len, { color: pal.main, size: 2.2, life: 0.18 }); play('thrust'); shake(game, ent, 0.1, 1); }
      return true;
    }
    case 'land':
      fx.thrust(x, y + 3.4, z, r, { len: 3.6, width: 0.55, ...C3, life: 0.2, pitch: 1.4 });
      fx.ring(x, z, { rad: hit.rad, color: pal.main, life: 0.42 }); fx.crack(x + fX * 0.6, z + fZ * 0.6, { rad: hit.rad * 0.7, color: pal.main, life: 1.5 });
      fx.dust(x, y, z, { n: 9, size: 0.8, speed: 4.4, ring: 0.8, life: 0.6 }); fx.shards(x, y + 0.2, z, { color: '#6b5a48', color2: '#a89880', n: 9, speed: 7, size: 0.22, gravity: 17, life: 0.7 });
      play('boom'); shake(game, ent, 0.3, 2.4);
      return true;
    case 'spearfall': {
      const cy = yAt(gx, gz);
      fx.ring(gx, gz, { rad: hit.rad, color: pal.main, life: 0.4 }); fx.crack(gx, gz, { rad: hit.rad * 0.8, color: pal.main, life: 1.8 }); fx.burst(gx, cy + 0.5, gz, { rad: 1.2, color: pal.main, smoke: false });
      fx.dust(gx, cy, gz, { n: 8, size: 0.8, speed: 4, ring: 0.7 }); play('thok'); play('boom'); shake(game, ent, 0.26, 1.5);
      return true;
    }
    case 'dragon': {
      const cx = x + fX * (hit.fwd || 0), cz = z + fZ * (hit.fwd || 0);
      if (!last) {
        if (!i) { column(fx, cx, cz, { rad: hit.rad * 0.8, height: 10, color: pal.main, edge: pal.edge, life: 1.05, arms: 2 }); column(fx, cx, cz, { rad: hit.rad * 0.42, height: 12, color: '#e8fff8', edge: pal.main, life: 1, arms: 1 }); }
        fx.spin(cx, y + i * 0.5, cz, { rad: hit.rad * (1 - i * 0.08), ...C3, life: 0.34, yaw: i * 1.7, width: 0.25 });
        fx.splash?.(cx + rnd(-2, 2), cz + rnd(-2, 2), { size: 1.2 }); play(i ? 'swing' : 'well');
      } else {
        fx.thrust(cx, y + 7, cz, r, { len: 7.4, width: 0.95, ...C3, life: 0.26, pitch: 1.5 }); fx.pillar(cx, cz, { color: pal.main, rad: 2, height: 11, life: 0.8 });
        fx.ring(cx, cz, { rad: hit.rad, color: pal.main, life: 0.5 }); fx.ring(cx, cz, { rad: hit.rad * 0.6, color: '#ffffff', life: 0.36, teeth: 16 }); fx.crack(cx, cz, { rad: hit.rad * 0.8, color: pal.main, life: 2 });
        fx.shards(cx, y + 0.5, cz, { color: '#a8ffe8', color2: '#ffffff', n: 20, speed: 11, size: 0.28, gravity: 14, life: 0.8 });
        play('boom'); shake(game, ent, 0.55, 5);
      }
      return true;
    }
    case 'gust':
      if (hit.shape === 'circle') { fx.spin(x, y, z, { rad: hit.rad, ...C3, life: 0.36, width: 0.5 }); fx.ring(x, z, { rad: hit.rad, color: pal.main, life: 0.36 }); }
      else {
        for (let k = 0; k < 3; k++) ents.later(k * 0.045, () => fx.slash(x + fX * k * 1.1, y, z + fZ * k * 1.1, r, { range: 3.2 + k * 1.9, angle: hit.angle + 10, flip: k % 2 === 1, tilt: (k - 1) * 0.16, life: 0.34, width: 0.3, height: 0.8 + k * 0.35, ...C3 }));
        fx.speedLines(x + fX * 2, y, z + fZ * 2, fX, fZ, { n: 22, color: '#ffffff', speed: 24, rad: 2.4, life: 0.34, spread: 0.5 });
      }
      fx.dust(x + fX * 2, y, z + fZ * 2, { n: 8, size: 0.7, speed: 5, dir: [fX * 5, fZ * 5] }); shake(game, ent, 0.14, 1.4);
      return true;
    case 'feather':
      fx.spin(x, y, z, { rad: hit.rad, ...C3, life: 0.4, width: 0.25, follow: ent, tilt: i % 2 ? 0.16 : -0.16 }); feathers(fx, x, y + 1.3, z, '#ffffff', '#cfe8ff', 12, 2.4); play('gust');
      return true;
    case 'phoenix':
      phoenix(game, x - fX * 1.5, y, z - fZ * 1.5, r + (last ? 0 : i ? -0.1 : 0.1), hit.len + 2, last ? 2.5 : 1.6, last ? 0.75 : 0.6);
      fx.speedLines(x + fX * 3, y, z + fZ * 3, fX, fZ, { n: 12, color: '#ffd08a', speed: 22, rad: 2.4, life: 0.3 });
      if (last) { fx.ring(x, z, { rad: 5, color: pal.main, life: 0.45 }); for (let k = 0; k < 5; k++) ents.later(k * 0.05, () => { const d = 3 + k * 3.6; fx.flames(x + fX * d, yAt(x + fX * d, z + fZ * d), z + fZ * d, { n: 7, rad: 2.4, size: 1.5, speed: 2.6, life: 0.6 }); }); shake(game, ent, 0.5, 4.5); play('boom'); } else shake(game, ent, 0.16);
      play('fire');
      return true;
    case 'hook':
      fx.thrust(x, y + 1.15, z, r, { len: hit.len, width: 0.36, ...C3, life: 0.2 });
      ents.later(0.07, () => { fx.thrust(x + fX * hit.len, y + 1.1, z + fZ * hit.len, r + Math.PI, { len: hit.len - 1.6, width: 0.3, ...C3, life: 0.24 }); });
      play('chainHit'); shake(game, ent, 0.1, -1.4);
      return true;
    case 'chainspin':
      if (hit.shape !== 'circle') break;
      fx.spin(x, y, z, { rad: hit.rad, ...C3, yaw: r + i * 1.9, flip: i % 2 === 1, tilt: (i % 2 ? 0.12 : -0.12), life: 0.3, width: last && i ? 0.27 : 0.17, follow: ent, height: 1.2 });
      if (last && i) { fx.ring(x, z, { rad: hit.rad, color: pal.main, life: 0.4 }); fx.crack(x, z, { rad: hit.rad * (action.ult ? 0.8 : 0.45), color: pal.main, life: 1.5 }); fx.dust(x, y, z, { n: 9, size: 0.7, speed: 4.4, ring: 1.4 }); play('boom'); shake(game, ent, action.ult ? 0.5 : 0.22, action.ult ? 4 : 1.6); }
      play('chainSwing');
      return true;
    case 'chainleap':
      for (let k = 0; k < 2; k++) fx.slash(x, y, z, r, { range: hit.rad * 0.95, angle: 200, tilt: k ? 0.6 : -0.6, flip: k === 1, life: 0.24, width: 0.46, ...C3 });
      play('swingBig'); shake(game, ent, 0.14, 1.4);
      return true;
    case 'bind':
      fx.ring(x, z, { rad: hit.rad, color: pal.main, life: 0.5, teeth: 26 });
      for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; fx.thrust(x + Math.sin(a) * hit.rad, y + 0.25, z + Math.cos(a) * hit.rad, a + Math.PI, { len: hit.rad * 0.9, width: 0.3, ...C3, life: 0.36 }); }
      play('chainHit'); shake(game, ent, 0.2, -1.6);
      return true;
    default:
  }
  // ---- 기본 공격
  if (hit.shape === 'proj') return false;
  if (w === 'spear' && hit.shape === 'rect') { const s = step === 1 ? 0.16 : -0.16; fx.thrust(x + fX * 0.4 + fZ * s, y + 1.12, z + fZ * 0.4 - fX * s, r, { len: hit.len + 0.3, width: 0.5, ...C3, life: 0.17 }); if (i) play('thrust'); return true; }
  if (w === 'glaive') {
    if (action.anim === 'gChop') { fx.slash(x + fX * 0.7, y, z + fZ * 0.7, r, { range: 3.4, angle: 175, tilt: -1.46, pitch: 0, life: 0.28, width: 0.46, height: 1.4, ...C3 }); ents.schedule(ent, 0.09, () => { const cx = ent.x + fX * 3, cz = ent.z + fZ * 3; fx.ring(cx, cz, { rad: 2.4, color: pal.main, life: 0.32, teeth: 14 }); fx.crack(cx, cz, { rad: 1.4, color: pal.main, life: 0.9 }); fx.dust(cx, ent.y, cz, { n: 6, size: 0.6, speed: 3 }); shake(game, ent, 0.1); }); return true; }
    fx.slash(x, y, z, r, { range: hit.range * 0.9, angle: hit.angle + 10, flip, tilt: flip ? 0.24 : -0.24, life: 0.24, width: 0.42, ...C3 });
    return true;
  }
  if (w === 'chain') {
    if (hit.shape === 'circle') { fx.spin(x, y, z, { rad: hit.rad, ...C3, life: 0.28, width: 0.28, follow: ent, height: 1.15 }); return true; }
    fx.slash(x, y, z, r, { range: hit.range * 0.94, angle: hit.angle + 16, flip, tilt: flip ? 0.2 : -0.2, life: 0.22, width: action.anim === 'cReap' ? 0.5 : 0.26, ...C3 });
    if (action.anim === 'cReap') fx.slash(x, y, z, r, { range: 2.8, angle: 150, flip: false, tilt: -0.5, life: 0.22, width: 0.5, ...C3 });
    return true;
  }
  if (hit.shape === 'circle') { fx.spin(x, y, z, { rad: hit.rad, ...C3, life: 0.32, width: 0.4 }); fx.dust(x, y, z, { n: 5, size: 0.5, speed: 3.4, ring: 1 }); return true; }
  fx.slash(x, y, z, r, { range: (hit.range || 4) * 0.85, angle: (hit.angle || 120) + 10, flip, tilt: flip ? 0.3 : -0.3, life: 0.22, width: 0.5, ...C3 });
  return true;
}

// 벼르기가 터진다
export function storeBurst(game, m) {
  const { fx, sfx, cam, ents } = game, y = yAt(m.x, m.z), ent = ents.get(m.id);
  if (ent && !ent.model.action) ent.model.play?.(ent.two ? 'gOn' : 'spin', 0.5);
  fx.pillar(m.x, m.z, { color: '#ffd27a', rad: 1.8, height: 10, life: 0.7 });
  ents.later(0.14, () => {
    for (let i = 0; i < 2; i++) fx.spin(m.x, y, m.z, { rad: m.rad * (1 - i * 0.25), color: '#ffd27a', edge: '#ff7a1e', life: 0.42, height: 0.7 + i * 0.8, yaw: i * 2, flip: i === 1, width: 0.6 });
    fx.ring(m.x, m.z, { rad: m.rad, color: '#ffd27a', life: 0.5 }); fx.crack(m.x, m.z, { rad: m.rad * 0.75, color: '#ffb03a', life: 1.8 });
    fx.shards(m.x, y + 0.6, m.z, { color: '#ffd27a', color2: '#ffffff', n: 18, speed: 10, size: 0.26, gravity: 9, life: 0.7 });
    sfx.play('boom'); cam.addShake(ent?.isMe ? 0.42 : 0.15); if (ent?.isMe) cam.punch(3.4);
  });
}
