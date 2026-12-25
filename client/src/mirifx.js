// 미리내와 밤의 연출: 해파리 사이의 번갯줄, 어둑이가 커지고 터지는 모습, 눈앞이 어두워지는 장막, 사라졌다가 덮치는 공격(별로 흩어지기·하늘로 솟기·그림자로 가라앉기)
import * as THREE from 'three';
import { groundAt } from './engine/terrain.js';
import { starShape } from './models/miri.js';
import { glowMaterial } from './models/util.js';

const floor = (x, z) => Math.max(groundAt(x, z), 0);

// ---------------------------------------------------------------- 번갯줄
let bandGeo = null; const bandMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, t: { value: 0 }, a: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float k; uniform float t; uniform float a; varying vec2 v; void main(){ float e = abs(v.x * 2.0 - 1.0), w = smoothstep(1.0, 0.86, e), rim = smoothstep(0.78, 0.94, e) * w; float dash = step(0.45, fract(v.y * 9.0 - t * 2.4)); float fill = step(e, k) * 0.34;
    vec3 c = mix(vec3(1.0, 0.26, 0.24), vec3(1.0, 0.86, 0.4), rim * 0.4); gl_FragColor = vec4(c, a * w * (0.16 + fill + rim * (0.4 + 0.5 * dash)));
    #include <colorspace_fragment>
  }` });
// 두 해파리 사이에 줄이 팽팽해졌다가 번쩍한다. 그동안 서로 움직여도 줄이 따라간다
export function playBolt(game, m) {
  const { fx, ents, sfx } = game, b = ents.get(m.b), me = ents.me; if (!b || !me) return;
  const heart = (e) => e.y + e.height * 0.62;
  if (m.z) {      // 짝을 잃은 놈에게 번개가 되돌아간다
    const y = floor(m.x, m.y) + 1.6; for (let i = 0; i < 3; i++) ents.later(i * 0.07, () => fx.arcBolt(m.x, y, m.y, b.x, heart(b), b.z, { color: '#9fd8ff', width: 0.4 - i * 0.08, jitter: 1, life: 0.22 }));
    fx.flash(b.x, heart(b), b.z, { color: '#cfeaff', size: 3, life: 0.2 }); fx.sparks(b.x, heart(b), b.z, { color: '#bfe6ff', n: 18, speed: 7, life: 0.5, gravity: 8 }); fx.shards(b.x, heart(b), b.z, { color: '#7fc4ff', color2: '#ffffff', n: 9, speed: 5, size: 0.2 }); if (Math.hypot(b.x - me.x, b.z - me.z) < 30) sfx.play('thunder', { gain: 0.6 }); return;
  }
  const a = ents.get(m.a); if (!a) return;
  const near = Math.min(Math.hypot(a.x - me.x, a.z - me.z), Math.hypot(b.x - me.x, b.z - me.z)) < 30; if (near) sfx.play('chime', { gain: 0.5 });
  bandGeo ||= new THREE.PlaneGeometry(1, 1, 1, 10).rotateX(-Math.PI / 2);
  const mat = bandMat(), g = new THREE.Mesh(bandGeo, mat); g.renderOrder = 3; g.frustumCulled = false;
  const danger = { shape: { shape: 'rect', len: 1, wid: 2 }, x: a.x, z: a.z, r: 0, id: 'bolt' + m.a, until: ents.clock + m.w, pow: a.atk || a.def.atk, lv: a.lv, strong: a.strong }; game.dangers.push(danger);
  let spark = 0, done = false;
  const lay = () => { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, x = (a.x + b.x) / 2, z = (a.z + b.z) / 2; g.position.set(x, Math.max(floor(a.x, a.z), floor(b.x, b.z), floor(x, z)) + 0.12, z); g.rotation.y = Math.atan2(dx, dz); g.scale.set(2, 1, d); danger.x = a.x; danger.z = a.z; danger.r = Math.atan2(dx, dz); danger.shape.len = d; };
  lay();
  fx._add(g, m.w + 0.24, (k, dt, e) => {
    if (a.dead || b.dead || a.gone || b.gone) { danger.until = 0; if (e.t < m.w) return false; }
    lay(); mat.uniforms.t.value = e.t; mat.uniforms.k.value = Math.min(1, e.t / m.w); mat.uniforms.a.value = e.t < m.w ? Math.min(1, e.t / 0.12) : Math.max(0, 1 - (e.t - m.w) / 0.24);
    if (e.t < m.w && (spark -= dt) < 0) { spark = 0.13 - 0.07 * (e.t / m.w); fx.arcBolt(a.x, heart(a), a.z, b.x, heart(b), b.z, { color: '#7fc0ff', width: 0.07 + 0.08 * (e.t / m.w), jitter: 0.5, life: 0.1 }); }
    if (e.t >= m.w && !done) { done = true; for (let i = 0; i < 3; i++) fx.arcBolt(a.x, heart(a) - i * 0.4, a.z, b.x, heart(b) - i * 0.4, b.z, { color: i ? '#7fc0ff' : '#e6f6ff', width: 0.62 - i * 0.16, jitter: 0.9 + i * 0.4, life: 0.26 }); const n = 4; for (let i = 0; i <= n; i++) { const u = i / n, x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u; fx.sparks(x, g.position.y + 0.3, z, { color: '#cfeaff', n: 5, speed: 5, life: 0.35, gravity: 9 }); } if (near) { sfx.play('thunder', { gain: 0.7 }); game.cam.addShake(0.12); } }
    return undefined;
  }, () => { mat.dispose(); });
}

// ---------------------------------------------------------------- 어둠
const INK = { color: '#1d1638', color2: '#35275f' };
export const gloom = (fx, x, y, z, k = 1, n = 10) => fx.puffs(x, y + 0.4 * k, z, { ...INK, n: Math.ceil(n * 0.55), speed: 1.7 * k, size: 1.05 * k, life: 0.85, up: 0.7, rad: 0.9 * k, alpha: 0.8 });
// 어둑이가 한 뼘 자란다
export function playGrow(game, ent, f, was) { if (f <= was) return; const { fx } = game; gloom(fx, ent.x, ent.y, ent.z, 0.6 + f * 0.1, 3 + (f >> 1)); if (f === 10) { fx.ring(ent.x, ent.z, { rad: 5, color: '#8a5ae0', life: 0.6 }); game.sfx.play('roar', { gain: 0.6 }); game.cam.addShake(0.2); } }
// 다 자란 어둑이에게서 고개를 돌리면 바람이 빠지며 터진다
export function playPop(game, ent) {
  const { fx, sfx, ents } = game, y = ent.y + ent.height * 0.5, me = ents.me; ent.model.pop?.();
  gloom(fx, ent.x, ent.y, ent.z, 1.5, 14); fx.ring(ent.x, ent.z, { rad: 4.6, color: '#c8a4ff', core: '#ffffff', life: 0.5, teeth: 26 }); fx.shards(ent.x, y, ent.z, { color: '#4a34a0', color2: '#c8a4ff', n: 16, speed: 9, size: 0.3, gravity: 12, life: 0.9 }); fx.glints(ent.x, y, ent.z, { color: '#e8d8ff', n: 12, rad: 1.6, life: 0.9, rise: 2.2 });
  if (me && Math.hypot(ent.x - me.x, ent.z - me.z) < 30) { sfx.play('dreamPoof'); game.cam.addShake(0.14); }
}
// 눈앞이 캄캄해진다: 가운데만 남기고 화면이 어두워진다. deep 이면 거의 아무것도 보이지 않는다
let veil = null, off = 0;
export function darkness(dur, deep = 0) {
  if (!veil) { veil = document.createElement('div'); veil.className = 'night-veil'; (document.getElementById('plates')?.parentNode || document.body).appendChild(veil); }
  clearTimeout(off); veil.classList.toggle('deep', !!deep); veil.classList.add('on'); off = setTimeout(() => veil.classList.remove('on'), Math.max(200, dur * 1000));
}
export function lightUp() { clearTimeout(off); veil?.classList.remove('on'); }

// ---------------------------------------------------------------- 사라졌다가 덮친다
export const diveKind = (ent) => { const l = ent.def.look || {}; return l.arch === 'bird' || l.miri === 'crow' ? 'sky' : l.miri === 'eoduk' ? 'shade' : l.miri === 'starox' ? 'star' : ''; };
export function skyDive(game, ent, wind, msg) {      // 하늘로 솟구쳤다가 내리꽂힌다
  const { fx, ents, sfx } = game, look = ent.def.look, sun = look.legs === 3, col = sun ? '#ffb03a' : '#8f7ae0', top = Math.max(10, ent.height * 4);
  fx.dust(ent.x, ent.y, ent.z, { n: 12, size: 0.8, speed: 4, ring: ent.radius }); fx.speedLines(ent.x, ent.y + 1, ent.z, 0, 0, { n: 8, color: col, speed: 10, rad: ent.radius, life: 0.3, height: 4 }); sfx.play('caw');
  ent.gone = true; ent.sink = top; ent.sinkV = top / Math.min(0.42, wind * 0.35);
  ents.schedule(ent, Math.min(0.5, wind * 0.4), () => { if (ent.gone) { ent.x = ent.tx = msg.tx; ent.z = ent.tz = msg.tz; } });
  for (let i = 1; i < 5; i++) ents.schedule(ent, wind * (0.35 + i * 0.12), () => { if (ent.gone) fx.ring(msg.tx, msg.tz, { rad: 1 + i * 0.5, color: col, life: 0.3, width: 0.5 }); });
  ents.schedule(ent, wind - 0.16, () => { if (!ent.gone) return; ent.sinkV = top / 0.15; ent.sink = 0; fx.pillar(msg.tx, msg.tz, { color: col, rad: 1.2, height: top, life: 0.34 }); });
  ents.schedule(ent, wind - 0.01, () => { ent.gone = false; ent.sinkV = 0; if (sun) { fx.flames(msg.tx, floor(msg.tx, msg.tz) + 0.3, msg.tz, { n: 22, rad: 2.6, size: 1.4, speed: 4 }); fx.burst(msg.tx, floor(msg.tx, msg.tz) + 0.8, msg.tz, { rad: 3, color: '#ff9a2a' }); } else for (let i = 0; i < 8; i++) fx.debris(msg.tx, floor(msg.tx, msg.tz) + 0.6, msg.tz, { p: 0.6, size: 1.3, mat: 'straw', tint: '#1e1a2e', tint2: '#4a4468' }); });
}
export function shadeDive(game, ent, wind, msg) {      // 그림자로 녹아 바닥을 미끄러져 와서 솟는다
  const { fx, ents, sfx } = game, x0 = ent.x, z0 = ent.z; ent.sink = -(ent.height + 0.6); sfx.play('dive'); gloom(fx, x0, ent.y, z0, 2, 16); fx.ring(x0, z0, { rad: 4, color: '#6a4ad0', life: 0.5 });
  ents.schedule(ent, 0.35, () => { if (ent.sink < 0) { ent.x = ent.tx = msg.tx; ent.z = ent.tz = msg.tz; } });
  const n = 9; for (let i = 1; i <= n; i++) ents.schedule(ent, 0.1 + (wind - 0.3) * (i / n), () => { if (ent.sink < 0) { const u = Math.min(1, (i / n) * 1.3); gloom(fx, x0 + (msg.tx - x0) * u, floor(msg.tx, msg.tz), z0 + (msg.tz - z0) * u, 0.9 + u * 0.7, 5); } });
  ents.schedule(ent, wind - 0.06, () => { ent.sink = 0; gloom(fx, msg.tx, floor(msg.tx, msg.tz), msg.tz, 2.4, 20); fx.pillar(msg.tx, msg.tz, { color: '#7a4ae0', rad: 2.2, height: 9, life: 0.5 }); fx.shards(msg.tx, floor(msg.tx, msg.tz) + 0.6, msg.tz, { color: '#2a1a5a', color2: '#b08aff', n: 14, speed: 9, size: 0.34, gravity: 13, life: 0.9 }); });
}
// 바닥에 그려지는 별자리: 별이 하나씩 켜지고 그 사이에 줄이 그어진다. P [[x, z]…], L [[i, j]…]
let conGeo = null;
export function constellation(fx, P, L, y, dur, color = '#ffe08a') {
  conGeo ||= { star: starShape(0.42, 0.16, 0.46, 5, 'gold').rotateX(-Math.PI / 2), line: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2) };
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), at = (i) => y + 0.24 + Math.max(0, groundAt(P[i][0], P[i][1]) - y);
  const stars = P.map(([x, z], i) => { const m = new THREE.Mesh(conGeo.star, glowMaterial()); m.position.set(x, at(i), z); m.rotation.y = i * 1.7; m.scale.setScalar(0.001); g.add(m); return m; });
  const lines = L.map(([a, b]) => { const m = new THREE.Mesh(conGeo.line, mat), dx = P[b][0] - P[a][0], dz = P[b][1] - P[a][1]; m.userData = { d: Math.hypot(dx, dz), a, b }; m.rotation.y = Math.atan2(dx, dz); m.renderOrder = 4; m.visible = false; g.add(m); return m; });
  for (const m of [...stars, ...lines]) m.frustumCulled = false;
  return fx._add(g, dur, (k, dt, e) => { const n = P.length, end = Math.min(1, (1 - k) * 9); stars.forEach((m, i) => { const q = Math.max(0, Math.min(1, (e.t - (i / n) * dur * 0.5) * 7)); m.scale.setScalar(Math.max(0.001, (q + Math.sin(q * Math.PI) * 0.7) * end)); m.rotation.y += dt; });
    lines.forEach((m) => { const { a, b, d } = m.userData, q = Math.max(0, Math.min(1, (e.t - (Math.max(a, b) / n) * dur * 0.5) * 5)); m.visible = q > 0.01; m.scale.set(0.12, 1, d * q); m.position.set(P[a][0] + (P[b][0] - P[a][0]) * q * 0.5, (at(a) + at(b)) / 2, P[a][1] + (P[b][1] - P[a][1]) * q * 0.5); }); mat.opacity = 0.85 * end; }, () => mat.dispose());
}
export function starDive(game, ent, wind, msg) {      // 별로 흩어져 날아가 덮칠 자리에 별자리로 모인다
  const { fx, ents, sfx } = game, x0 = ent.x, z0 = ent.z, y0 = ent.y + ent.height * 0.6, x1 = msg.tx, z1 = msg.tz, gy = floor(x1, z1), S = 1.7 + ent.radius;
  ent.model.scatter?.(true); ent.gone = true; sfx.play('chime'); fx.glints(x0, y0, z0, { color: '#cfe0ff', n: 18, rad: ent.radius * 1.2, life: 0.8, rise: 2 }); fx.flash(x0, y0, z0, { color: '#9fc0ff', size: 3, life: 0.2 });
  const P = [[-1, 0.3], [-0.45, 0.75], [0.3, 0.6], [0.95, 0.85], [0.7, 0.1], [0.2, -0.35], [-0.5, -0.5], [0.8, -0.85]].map(([x, z]) => [x1 + x * S, z1 + z * S]), L = [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5], [5, 6], [5, 7]];
  P.forEach(([px, pz], i) => { const t = 0.12 + (i / P.length) * wind * 0.42; ents.schedule(ent, t, () => { if (!ent.gone) return; for (let k = 0; k < 5; k++) fx.glints(x0 + (px - x0) * (k / 4), y0 + (gy + 0.5 - y0) * (k / 4) + Math.sin((k / 4) * Math.PI) * 2.6, z0 + (pz - z0) * (k / 4), { color: '#fff0b8', n: 2, rad: 0.2, life: 0.45, rise: 0.4 }); fx.flash(px, gy + 0.5, pz, { color: '#fff0b8', size: 1.1, life: 0.3 }); }); });
  ent.starFx = constellation(fx, P, L, gy, wind);
  ents.schedule(ent, 0.3, () => { if (ent.gone) { ent.x = ent.tx = x1; ent.z = ent.tz = z1; } });
  ents.schedule(ent, wind - 0.45, () => { if (ent.gone) { ent.yOff = ent.sink = 6; ent.model.scatter?.(false); } });      // 허공에서 몸이 모이고, 그대로 떨어진다
  ents.schedule(ent, wind - 0.16, () => { if (ent.gone) { ent.sinkV = 50; ent.sink = 0; } });
  ents.schedule(ent, wind - 0.02, () => { ent.gone = false; ent.sinkV = 0; fx.burst(x1, gy + 0.6, z1, { rad: 3.2, color: '#8fb4ff', smoke: false }); fx.shards(x1, gy + 0.5, z1, { color: '#ffe39a', color2: '#ffffff', n: 16, speed: 9, size: 0.26, gravity: 12, life: 0.8 }); fx.ring(x1, z1, { rad: 5.4, color: '#a9c8ff', core: '#ffffff', life: 0.5, teeth: 30 }); });
}
// 덮치려다 기절로 끊겼을 때 제 모습으로 되돌린다
export function undive(ent) { if (!ent.gone) return; if (ent.starFx) ent.starFx.dead = true; ent.gone = false; ent.sinkV = 0; ent.sink = 0; ent.model.scatter?.(false); }
// 고인돌 거인의 덮개돌이 떨어져 깨진다
export function capFall(game, ent) {
  const { fx, sfx, cam } = game, y = ent.y + ent.height, fX = Math.sin(ent.r), fZ = Math.cos(ent.r), x = ent.x - fX * 1.1, z = ent.z - fZ * 1.1;
  for (let i = 0; i < 6; i++) fx.debris(x + Math.sin(i) * 0.7, y - i * 0.22, z + Math.cos(i) * 0.7, { p: 1, size: 1.6, mat: 'stone', tint: '#6f7498', tint2: '#b9bdd8' });
  fx.dust(x, ent.y, z, { n: 14, size: 1, speed: 4.5, ring: 1.6 }); fx.ring(x, z, { rad: 5, color: '#ffe08a', life: 0.5 }); fx.glints(ent.x, y * 0.7 + ent.y * 0.3, ent.z, { color: '#bfd4ff', n: 12, rad: 1, life: 0.9, rise: 1.6 }); sfx.play('crash'); cam.addShake(0.35); game.slow?.(0.35, 0.25);
}
