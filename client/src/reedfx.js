// 바람벌 몬스터의 연출: 허재비의 정체가 드러나는 순간과 까마귀 떼, 수살귀의 닻사슬, 회오리매의 회오리와 추락, 탑게의 돌비
import * as THREE from 'three';
import { groundAt } from './engine/terrain.js';
import { rockBlob } from './models/propkit.js';
import { Builder, baseMaterial } from './models/util.js';

const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _z = new THREE.Vector3(0, 0, 1), _half = new THREE.Quaternion().setFromAxisAngle(_z, Math.PI / 2);

// ------------------------------------------------------------------ 닻과 사슬
const LINKS = 60;
let linkGeo = null, hookGeo = null;
function takeChain(fx) {
  if (!linkGeo) { const B = new Builder(); B.add(new THREE.TorusGeometry(0.075, 0.026, 6, 10).scale(0.72, 1.15, 1).rotateX(Math.PI / 2), '#8d939e'); linkGeo = B.build(); }      // 앞뒤(z)로 길쭉한 고리
  if (!hookGeo) {
    const B = new Builder(); B.tube([0, 0, -0.35], [0, 0, 0.3], 0.045, 0.05, 7, '#6a6e78');
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78, c = Math.cos(a), s = Math.sin(a); B.sweep([[0, 0.3, 0.045], [0.16, 0.26, 0.045], [0.28, 0.08, 0.035], [0.3, -0.1, 0.008]].map(([r, z, w]) => ({ p: [c * r, s * r, z], r: w, col: z < 0 ? '#c8ced8' : '#7a6a60' })), { seg: 6, ref: [-s, c, 0] }); }
    hookGeo = B.build();
  }
  return fx._take('anchor', () => { const g = new THREE.Group(), l = new THREE.InstancedMesh(linkGeo, baseMaterial(), LINKS), h = new THREE.Mesh(hookGeo, baseMaterial()); l.frustumCulled = false; h.frustumCulled = false; g.add(l, h); g.userData = { l, h }; return g; });
}
// a 에서 b 로 사슬을 늘어뜨린다. sag: 처진 정도
function layChain(g, a, b, sag, wave) {
  const { l, h } = g.userData, len = a.distanceTo(b), n = Math.min(LINKS, Math.max(1, Math.round(len / 0.15))), at = (u, o) => o.set(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * sag, a.z + (b.z - a.z) * u + Math.sin(u * 9 + wave) * 0.06 * sag);
  for (let i = 0; i < n; i++) { at(i / n, _a); at((i + 1) / n, _b); const mx = (_a.x + _b.x) / 2, my = (_a.y + _b.y) / 2, mz = (_a.z + _b.z) / 2; _b.sub(_a).normalize(); _q.setFromUnitVectors(_z, _b); if (i & 1) _q.multiply(_half); _m.compose(_a.set(mx, my, mz), _q, _s); l.setMatrixAt(i, _m); }
  l.count = n; l.instanceMatrix.needsUpdate = true;
  _b.copy(b).sub(a); if (_b.lengthSq() > 1e-4) { _b.normalize(); h.quaternion.setFromUnitVectors(_z, _b); } h.position.copy(b);
}
const hand = (ent) => new THREE.Vector3(ent.x + Math.sin(ent.r) * 0.9 - Math.cos(ent.r) * 0.35, ent.y + ent.height * 0.52, ent.z + Math.cos(ent.r) * 0.9 + Math.sin(ent.r) * 0.35);
// 던졌다가 거두어들인다
export function throwAnchor(game, ent, yaw, len) {
  const { fx, sfx } = game, g = takeChain(fx), fX = Math.sin(yaw), fZ = Math.cos(yaw), end = new THREE.Vector3(), y1 = groundAt(ent.x + fX * len, ent.z + fZ * len) + 0.35; let hit = false;
  sfx.play('chainSwing');
  ent.chain = fx._add(g, 0.62, (k) => {
    if (ent.pulling) return false;
    const u = k < 0.3 ? 1 - (1 - k / 0.3) ** 2 : 1 - Math.max(0, (k - 0.42) / 0.58) ** 1.5, a = hand(ent); end.set(ent.x + fX * (0.8 + (len - 0.8) * u), a.y + (y1 - a.y) * u, ent.z + fZ * (0.8 + (len - 0.8) * u)); layChain(g, a, end, k < 0.3 ? 0.1 : 0.5, k * 30);
    if (!hit && k > 0.3) { hit = true; fx.dust(end.x, y1 - 0.35, end.z, { n: 5, size: 0.5, speed: 2.4 }); fx.sparks(end.x, y1, end.z, { color: '#ffe0a0', n: 8, speed: 6 }); sfx.play('chainHit'); }
    return undefined;
  });
}
// 걸렸다: 사슬이 팽팽해지며 끌려온다
export function playPull(game, m) {
  const { fx, ents, sfx, cam } = game, to = ents.get(m.id), by = ents.get(m.s); if (!to) return;
  if (to.isMe) game.player.pull(m.x, m.z, m.dur); else { to.tx = m.x; to.tz = m.z; }
  const dx = m.x - to.x, dz = m.z - to.z, d = Math.hypot(dx, dz) || 1; to.fly = { t: 0, dur: m.dur + 0.15, k: 0.55, dx: dx / d, dz: dz / d };
  if (m.k === 'ring') { fx.speedLines(to.x, to.y, to.z, dx / d, dz / d, { n: 8, color: '#e8dcff', speed: 15, rad: 0.8, life: 0.2 }); if (to.isMe) { cam.addShake(0.12); sfx.play('dodge'); } return; }
  fx.flash(to.x, to.y + 1, to.z, { color: '#8affe4', size: 1.8, life: 0.16 }); fx.speedLines(to.x, to.y, to.z, dx / d, dz / d, { n: 10, color: '#d8fff4', speed: 18, rad: 0.9, life: 0.2 });
  if (by) { by.pulling = true; const g = takeChain(fx), end = new THREE.Vector3(); fx._add(g, m.dur + 0.1, (k) => { layChain(g, hand(by), end.set(to.x, to.y + 1, to.z), 0.04, k * 60); return undefined; }, () => { by.pulling = false; }); ents.later(m.dur, () => fx.dust(to.x, to.y, to.z, { n: 7, size: 0.55, speed: 2.4, ring: 0.4 })); }
  const me = ents.me; if (me && Math.hypot(to.x - me.x, to.z - me.z) < 30) sfx.play('chain');
  if (to.isMe) { cam.addShake(0.2); cam.punch(-3); }
}

// ------------------------------------------------------------------ 허재비
// 허수아비가 고개를 번쩍 든다
export function unmask(game, ent) {
  const { fx, sfx, ents } = game, me = ents.me, d = me ? Math.hypot(ent.x - me.x, ent.z - me.z) : 99, y = ent.y + ent.height * 0.75;
  straws(fx, ent.x, ent.y + ent.height * 0.5, ent.z, 16); fx.flash(ent.x + Math.sin(ent.r) * 0.4, y, ent.z + Math.cos(ent.r) * 0.4, { color: '#ff8a3a', size: 1.6, life: 0.25 }); fx.dust(ent.x, ent.y, ent.z, { n: 5, size: 0.5, speed: 1.8, ring: 0.4 });
  for (let i = 0; i < 2; i++) flyCrow(fx, ent.x, y + 0.4, ent.z, rnd(0, TAU));
  if (d < 26) sfx.play('caw');
}
export const straws = (fx, x, y, z, n) => fx.debris(x, y, z, { p: n / 14, size: 1.1, mat: 'straw', tint: '#d9b45e', tint2: '#f4dc92' });

// ------------------------------------------------------------------ 까마귀: 몸과 두 날개. 날갯짓은 쓰는 쪽이 시킨다
let crowGeo = null;
export function makeCrow() {
  if (!crowGeo) {
    const B = new Builder(), W = new Builder(), bk = '#20242f', bl = '#3d4663'; B.orb(0.12, bk, { scale: [0.85, 0.8, 1.7], color2: bl }, 10, 7); B.orb(0.085, bk, { pos: [0, 0.05, 0.2], color2: bl }, 9, 7); B.cone(0.035, 0.14, 5, '#c8a45a', { pos: [0, 0.04, 0.32], rot: [Math.PI / 2 + 0.1, 0, 0] });
    for (const x of [-0.05, 0, 0.05]) B.box(0.06, 0.012, 0.24, bk, { pos: [x, 0.01, -0.28], rot: [0, x * 4, 0] }); for (const s of [1, -1]) B.orb(0.018, '#ffd24a', { pos: [s * 0.055, 0.075, 0.255] }, 6, 5);
    for (let i = 0; i < 6; i++) W.box(0.3 - i * 0.02, 0.012, 0.075, i % 2 ? bk : bl, { pos: [0.16 + (5 - i) * 0.045, 0, 0.09 - i * 0.055], rot: [0, 0.25 + i * 0.12, 0] });
    crowGeo = [B.build(), W.build()];
  }
  const g = new THREE.Group(), mat = baseMaterial(), l = new THREE.Mesh(crowGeo[1], mat), r = new THREE.Mesh(crowGeo[1], mat); r.scale.x = -1; g.add(new THREE.Mesh(crowGeo[0], mat), l, r);
  g.userData.flap = (t) => { const a = Math.sin(t * 26) * 0.75 + 0.15; l.rotation.z = a; r.rotation.z = -a; }; return g;
}
// 푸드덕 날아오른다
export function flyCrow(fx, x, y, z, yaw) {
  const g = fx._take('crow', makeCrow), v = rnd(4, 6), up = rnd(2.6, 3.8), ph = rnd(0, 9); g.position.set(x, y, z); g.rotation.set(-0.5, yaw, 0);
  fx._add(g, 1.7, (k, dt) => { g.position.x += Math.sin(yaw) * v * dt; g.position.z += Math.cos(yaw) * v * dt; g.position.y += up * dt; g.scale.setScalar(k > 0.8 ? (1 - k) * 5 : 1); g.userData.flap(ph + k * 1.7); return undefined; });
}

// ------------------------------------------------------------------ 회오리: 바닥에서 말려 올라가는 바람기둥
export function whirl(game, x, z, rad, near) {
  const { fx, sfx } = game, y = Math.max(groundAt(x, z), 0);
  for (let i = 0; i < 4; i++) fx.later(i * 0.045, () => { fx.spin(x, y + i * 0.75 - 0.6, z, { rad: rad * (0.5 + i * 0.17), color: i % 2 ? '#bff2ff' : '#8adcf4', core: '#ffffff', life: 0.42, flip: false, yaw: i * 1.3, width: 0.5, height: 1 }); return undefined; });
  fx.puffs(x, y + 0.4, z, { color: '#d8f2f4', color2: '#ffffff', n: 7, speed: 2.8, size: 0.8, life: 0.55, up: 3.6, rad: rad * 0.5, alpha: 0.6 }); fx.shards(x, y + 0.3, z, { color: '#d8dcb8', color2: '#f4f0d8', n: 9, speed: 5, size: 0.16, gravity: 5, life: 0.8, up: 1.8 }); fx.dust(x, y, z, { n: 4, size: 0.6, speed: 2.4, ring: rad * 0.4 });
  if (near) sfx.play('gust');
}
// 회오리매가 땅에 처박힌다 · 탑게가 뒤집힌다
export function crashDown(game, ent) {
  const { fx, sfx, cam, ents } = game, me = ents.me, d = me ? Math.hypot(ent.x - me.x, ent.z - me.z) : 99, crab = ent.def.look.arch === 'crab', y = Math.max(ent.y, 0);
  ents.later(crab ? 0.24 : 0.12, () => {
    if (ent.dead) return;
    fx.dust(ent.x, y, ent.z, { n: crab ? 12 : 9, size: crab ? 0.9 : 0.7, speed: 4, ring: ent.radius * 0.7, life: 0.6 }); fx.ring(ent.x, ent.z, { rad: 2 + ent.radius, color: '#f4e6c4', life: 0.35, teeth: 18 });
    if (crab) { fx.shards(ent.x, y + 0.5, ent.z, { color: '#8a8e84', color2: '#c8ccc0', n: 12, speed: 6, size: 0.24, gravity: 17 }); fx.crack(ent.x - Math.sin(ent.r) * 0.8, ent.z - Math.cos(ent.r) * 0.8, { rad: 2.2, color: '#c8b080', life: 1.2 }); } else fx.debris(ent.x, y + 0.5, ent.z, { p: 1, size: 1.3, mat: 'fur', tint: '#7a5a3e', tint2: '#f3e6cc' });
    if (d < 28) { sfx.play(crab ? 'crash' : 'thud'); cam.addShake(Math.max(0, (crab ? 0.26 : 0.16) - d * 0.008)); }
  });
}

// ------------------------------------------------------------------ 돌비: 예고가 차는 끝에 돌이 떨어진다
let rockGeo = null;
export function dropRock(game, x, z, rad, dur) {
  const { fx } = game, y = Math.max(groundAt(x, z), 0), T = 0.42; if (!rockGeo) { const B = new Builder(); rockBlob(B, { p: [0, 0, 0], r: 0.6, s: [1, 0.85, 1], detail: 1, seed: 9, cuts: 8, c0: '#7d827a', c1: '#c0c4b6', moss: '#7d9a52', mossAmt: 0.4 }); rockGeo = B.build(); }
  fx.later(Math.max(0.01, dur - T), () => { const g = fx._take('towerRock', () => new THREE.Mesh(rockGeo, baseMaterial())), a = rnd(0, 6), sx = rnd(5, 9), sz = rnd(5, 9); g.scale.setScalar(rad * 0.62); fx._add(g, T, (k) => { g.position.set(x, y + 0.3 + 13 * (1 - k * k), z); g.rotation.set(a + k * sx * 0.4, a, k * sz * 0.4); return undefined; }); return undefined; });
}
export function rockHit(game, x, z, rad, near) {
  const { fx, sfx } = game, y = Math.max(groundAt(x, z), 0); fx.shards(x, y + 0.3, z, { color: '#8a8e84', color2: '#d0d4c6', n: 11, speed: 7, size: 0.26, gravity: 18, life: 0.75 }); fx.puffs(x, y + 0.3, z, { color: '#cfc6ae', color2: '#f2ecdc', n: 5, speed: 2.2, size: 0.8, life: 0.55, up: 1.2, rad: rad * 0.4 }); fx.crack(x, z, { rad: rad * 0.9, color: '#c8b080', life: 1.2 }); if (near) sfx.hit('stone', { gain: 0.8, rate: 0.8 });
}
