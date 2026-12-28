// 전설 장비의 기운과 전설 보물의 고유 능력 연출(shared/relics.js, server/game/relics.js)
//   차고 있는 것마다 다른 기운이 몸에 어려 멀리서도 알아본다: 도깨비불, 불티, 금빛 줄, 보랏빛 연기, 물방울, 눈보라, 흰 털, 여우구슬, 새벽 깃, 해 불티, 자라는 그림자
import * as THREE from 'three';
import { auraColor } from './models/aura.js';
import { parseLook } from '@shared/looks.js';
import { RELICS } from '@shared/relics.js';
import { groundAt } from './engine/terrain.js';
import { createMonster } from './models/monster.js';
import { whenMonster, monsterReady, warmMonsters } from './models/bank.js';
import { buildWeapon } from './models/weapons.js';
import { state } from './state.js';
import { makeToon, glowMaterial, addOutline, outlineMaterial } from './models/util.js';

const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const PARTS = ['weapon', 'head', 'body', 'feet', 'acc'];
const FAR = 62;

// 넋으로 나타난 짐승: 속은 어둡고 가장자리가 빛난다
const ghostMat = (inner, rim) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: true, uniforms: { uA: { value: 1 }, uI: { value: new THREE.Color(inner) }, uR: { value: new THREE.Color(rim) } },
  vertexShader: `#include <common>
    #include <skinning_pars_vertex>
    varying vec3 vN, vV;
    void main() {
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <defaultnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      #include <project_vertex>
      vN = normalize(transformedNormal); vV = normalize(-mvPosition.xyz);
    }`,
  fragmentShader: `uniform float uA; uniform vec3 uI, uR; varying vec3 vN, vV;
    void main() { float f = pow(1.0 - clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0), 1.7); gl_FragColor = vec4(mix(uI, uR, smoothstep(0.12, 0.86, f)), uA * mix(0.72, 1.0, f));
      #include <colorspace_fragment>
    }`,
});
// 물 껍질: 여섯모 무늬가 흐르는 얇은 막
const shellGeo = new THREE.IcosahedronGeometry(1, 4);
const shellMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uA: { value: 0 } },
  vertexShader: 'varying vec3 vP, vN, vV; void main() { vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
  fragmentShader: `uniform float uT, uA; varying vec3 vP, vN, vV;
    float hexEdge(vec2 p) { p *= 5.5; vec2 s = vec2(1.0, 1.7320508); vec2 a = mod(p, s) - s * 0.5, b = mod(p + s * 0.5, s) - s * 0.5; vec2 q = abs(dot(a, a) < dot(b, b) ? a : b); return smoothstep(0.38, 0.5, max(dot(q, vec2(0.5, 0.8660254)), q.x)); }
    void main() {
      float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2), h = hexEdge(vec2(atan(vP.x, vP.z) * 1.05, vP.y * 1.7));
      float w = 0.5 + 0.5 * sin(vP.y * 7.0 - uT * 3.0);
      gl_FragColor = vec4(mix(vec3(0.1, 0.72, 0.68), vec3(0.72, 1.0, 0.94), f), uA * (f * 0.72 + h * (0.1 + 0.26 * w) * (0.35 + f)));
      #include <colorspace_fragment>
    }`,
});
const orbGeo = new THREE.SphereGeometry(0.085, 12, 9), haloGeo = new THREE.PlaneGeometry(0.62, 0.62);
let orbMat = null, haloMat = null, sunMat = null, sunHalo = null;
const sunGeo = new THREE.SphereGeometry(0.21, 18, 13), sunHaloGeo = new THREE.PlaneGeometry(2.1, 2.1);

export class RelicFx {
  constructor(game) { this.game = game; this.fx = game.fx; this.ents = game.ents; this.runs = []; this.fires = []; this.clubs = []; this.suns = []; this.giants = []; this.t = 0; this.club = null; }

  // 차림에서 빛나는 부위를 뽑는다. { on: [[부위, 보물 이름 | 's'], …], fox, heuk … }
  kit(ent) {
    if (ent.rlLook === ent.look) return ent.rl;
    ent.rlLook = ent.look; ent.rl = null;
    const L = parseLook(ent.look), on = [];
    for (const s of PARTS) { const v = L[s]; if (Object.hasOwn(RELICS, v)) on.push([s, v]); else if (/^\d+s$/.test(v)) on.push([s, 's']); }
    if (on.length) { ent.rl = { on, t: on.map(() => Math.random() * 0.3), fox: on.some((q) => q[1] === 'fox') }; const w = on.map((q) => (q[1] === 'heuk' ? 'heukho' : q[1] === 'tig' ? 'firsttiger' : q[1] === 'eod' ? 'eoduksini' : null)).filter(Boolean); if (w.length && ent.isMe) warmMonsters(w); }
    if (!ent.rl?.fox) this._dropOrbs(ent);
    return ent.rl;
  }
  _dropOrbs(ent) { if (ent.orbs) { ent.orbs.g.removeFromParent(); ent.orbs = null; } }

  update(dt) {
    this.t += dt;
    const me = this.ents.me;
    if (me) for (const ent of this.ents.map.values()) {
      if ((ent.kind !== 'p' && !(ent.kind === 'e' && ent.look)) || !ent.group) continue;
      const K = this.kit(ent), d = Math.hypot(ent.x - me.x, ent.z - me.z), hide = ent.dead || ent.beast || ent.ghost || !ent.group.visible || ent.model?._stealth;
      if (ent.orbs) ent.orbs.g.visible = !hide && d < FAR;
      if (ent.shell) this._shell(ent, dt, hide);
      if (ent.model?.weaponGlow > 10 && d < 26 && !hide) this._wake(ent, dt);
      if (!K || d > FAR || hide) continue;
      if (K.fox) this._orbs(ent, dt);
      const slow = d > 34 ? 2.2 : 1;
      K.on.forEach(([slot, v], i) => { if ((K.t[i] -= dt) <= 0) K.t[i] = this._air(ent, slot, v) * slow * (0.75 + Math.random() * 0.5); });
    }
    if (this.runs.length) this._run(dt);
    if (this.clubs.length) this._clubs(dt);
    if (this.fires.length) this._fires(dt);
    if (this.suns.length) this._suns(dt);
    if (this.giants.length) this._giants(dt);
  }
  clear() {
    for (const r of this.runs) { r.m.group.removeFromParent(); r.mat.dispose(); r.m.dispose?.(); } for (const c of this.clubs) c.g.removeFromParent();
    for (const s of this.suns) s.g.removeFromParent(); for (const q of this.giants) { q.m.group.removeFromParent(); q.mat.dispose(); q.m.dispose?.(); }
    this.runs = []; this.clubs = []; this.fires = []; this.suns = []; this.giants = [];
  }
  // 사라지는 사람의 것을 거둔다
  drop(ent) { this._dropOrbs(ent); this._unshell(ent); }

  // 범이 깨어난 무기(+11~): 날을 따라 빛 알갱이가 피어오른다
  _wake(ent, dt) {
    const m = ent.model, e = m.weaponGlow; if ((ent.wkT = (ent.wkT || 0) - dt) > 0 || m._weaponHidden || !m.weaponMeshes?.length) return; ent.wkT = 0.42 - (e - 11) * 0.06;
    m.weaponMeshes[0].getWorldPosition(_a); m.weaponTip.getWorldPosition(_b); _a.lerp(_b, 0.25 + Math.random() * 0.8); this.fx.glints(_a.x, _a.y, _a.z, { color: auraColor(e), n: e > 13 ? 2 : 1, rad: 0.08, life: 0.75, size: 0.24 + (e - 11) * 0.03, rise: 0.9 });
  }

  // 부위의 자리에서 한 번 피어오르고, 다음까지 쉴 시간을 돌려준다
  _air(ent, slot, v) {
    const { fx } = this, m = ent.model, k = m.scale || 1, s = Math.sin(ent.r), c = Math.cos(ent.r);
    if (slot === 'weapon') {
      if (m._weaponHidden || !m.weaponMeshes?.length) return 0.4;
      const hold = m.weaponMeshes[Math.random() < 0.5 && m.weaponMeshes.length > 3 ? m.weaponMeshes.length - 1 : 0]; hold.getWorldPosition(_a); m.weaponTip.getWorldPosition(_b);
      const other = hold !== m.weaponMeshes[0]; if (other) _b.copy(_a).y -= 0.2;
      const q = rnd(0.35, 1), x = _a.x + (_b.x - _a.x) * q, y = _a.y + (_b.y - _a.y) * q, z = _a.z + (_b.z - _a.z) * q;
      if (v === 'dok') { fx.flames(x, y, z, { n: 1, rad: 0.05, size: 0.32, speed: 0.6, life: 0.5, color: '#2f9bff', core: '#d0f6ff' }); return 0.1; }
      if (v === 'gang') { fx.flames(x, y, z, { n: 1, rad: 0.05, size: 0.36, speed: 0.8, life: 0.45, color: '#ff5a1c', core: '#ffe48a' }); if (Math.random() < 0.25) fx.sparks(x, y, z, { color: '#ffc24a', n: 1, speed: 1.6, life: 0.6, size: 0.1, gravity: 3 }); return 0.085; }
      if (v === 'tig') { fx.flames(x, y, z, { n: 1, rad: 0.04, size: 0.28, speed: 0.5, life: 0.45, color: '#ffb82a', core: '#fffbe0' }); if (Math.random() < 0.4) fx.glints(x, y, z, { color: '#fff2b0', n: 1, rad: 0.12, life: 0.6, size: 0.42, rise: 0.5 }); return 0.12; }
      if (v === 'eod') { const n = ent.isMe ? state.rx.eod : 4; fx.flames(x, y, z, { n: 1, rad: 0.05 + n * 0.008, size: 0.3 + n * 0.035, speed: 0.6 + n * 0.05, life: 0.55, color: '#2a2cb0', core: '#8f9cff' }); if (Math.random() < 0.3) fx.glints(x, y, z, { color: '#fff4cc', n: 1, rad: 0.18, life: 0.7, size: 0.26, rise: 0.4 }); return n >= 12 ? 0.05 : 0.11; }
      fx.glints(x, y, z, { color: '#ffe07a', n: 1, rad: 0.06, life: 0.6, size: 0.4, rise: 0.5 }); return 0.2;
    }
    const at = (up, out, side) => [ent.x + s * out + c * side, ent.y + (ent.hy || 0) + (ent.lift || 0) + up * k, ent.z + c * out - s * side];
    if (v === 'heuk') { const [x, y, z] = at(rnd(1.5, 1.72), rnd(-0.3, -0.16), rnd(-0.14, 0.14)); fx.puffs(x, y, z, { color: '#8a5aff', color2: '#3a1a90', n: 1, speed: 0.3, size: 0.2, life: 0.75, up: 0.9, rad: 0.05, alpha: 0.62, opq: 0.5, grow: 1.9 }); if (Math.random() < 0.3) fx.glints(x, y, z, { color: '#c8a0ff', n: 1, rad: 0.2, life: 0.6, size: 0.22, rise: 0.8 }); return 0.1; }
    if (v === 'geo') { const a = this.t * 1.4 + Math.random() * 0.8, h = rnd(0.5, 1.4), [x, y, z] = at(h, Math.sin(a) * 0.62, Math.cos(a) * 0.62); fx.glints(x, y, z, { color: Math.random() < 0.5 ? '#5affdc' : '#d8fff6', n: 1, rad: 0.05, life: 0.9, size: 0.3, rise: 0.35 }); return 0.13; }
    if (v === 'dong') { const [x, y, z] = at(rnd(1.2, 1.6), rnd(-0.2, 0.1), rnd(-0.36, 0.36)); fx.puffs(x, y, z, { color: '#e8f6ff', color2: '#a8d4fa', n: 1, speed: 0.25, size: 0.34, life: 1, up: -0.4, rad: 0.1, alpha: 0.42, opq: 0.4 }); if (Math.random() < 0.6) fx.glints(x, y + 0.2, z, { color: '#ffffff', n: 1, rad: 0.35, life: 1, size: 0.2, rise: -0.6 }); return 0.16; }
    if (v === 'jang') { const [x, y, z] = at(0.12, rnd(-0.3, 0), rnd(-0.18, 0.18)); fx.puffs(x, y, z, { color: '#ffffff', color2: '#c8dcf8', n: 1, speed: 0.3, size: 0.3, life: 0.8, up: 0.25, rad: 0.08, alpha: 0.5, opq: 0.4 }); return 0.17; }
    if (v === 'dak') { const [x, y, z] = at(rnd(1.85, 2.1), rnd(-0.25, 0.1), rnd(-0.05, 0.05)); fx.flames(x, y, z, { n: 1, rad: 0.05, size: 0.26, speed: 0.7, life: 0.45, color: '#ff4a24', core: '#ffe08a' }); if (Math.random() < 0.25) fx.glints(x, y, z, { color: '#ffe9a0', n: 1, rad: 0.2, life: 0.8, size: 0.24, rise: 0.8 }); return 0.12; }
    if (v === 'sam') { const [x, y, z] = at(0.1, rnd(-0.32, 0.05), rnd(-0.2, 0.2)); fx.sparks(x, y, z, { color: '#ffa53a', n: 1, speed: 0.9, life: 0.7, size: 0.09, gravity: -1 }); return 0.13; }
    if (v === 'fox') { const [x, y, z] = at(rnd(0.7, 1.4), 0, 0); fx.glints(x, y, z, { color: '#ff9ad8', n: 1, rad: 0.6, life: 0.7, size: 0.24, rise: 0.4 }); return 0.4; }
    // 이름난 보물이 아닌 전설 등급: 그 부위에서 금빛이 반짝인다
    const h = { head: 1.68, body: 1.15, feet: 0.2, acc: 0.95 }[slot], [x, y, z] = at(h, 0, 0); fx.glints(x, y, z, { color: '#ffd76a', n: 1, rad: slot === 'body' ? 0.34 : 0.22, life: 0.6, size: 0.32, rise: 0.4 }); return 0.36;
  }

  // ---------------------------------------------------------------- 여우구슬 세 알
  _orbs(ent, dt) {
    let O = ent.orbs;
    if (!O) {
      orbMat ||= new THREE.MeshBasicMaterial({ color: '#ffb8e4' });
      haloMat ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU; void main(){ vU = uv * 2.0 - 1.0; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy; gl_Position = projectionMatrix * c; }', fragmentShader: 'varying vec2 vU; void main(){ float d = 1.0 - min(1.0, length(vU)); gl_FragColor = vec4(1.0, 0.36, 0.72, d * d * 0.85);\n#include <colorspace_fragment>\n}' });
      const g = new THREE.Group(), b = [0, 1, 2].map(() => { const o = new THREE.Mesh(orbGeo, orbMat), q = new THREE.Mesh(haloGeo, haloMat); q.renderOrder = 6; o.add(q); g.add(o); return { o, wait: 0, s: 1 }; });
      this.game.world.scene.add(g); O = ent.orbs = { g, b, a: Math.random() * TAU, x: ent.x, y: ent.y, z: ent.z };
    }
    O.a += dt * 1.9; const e = 1 - Math.exp(-dt * 9), Y = ent.y + (ent.hy || 0) + (ent.lift || 0);
    O.x += (ent.x - O.x) * e; O.z += (ent.z - O.z) * e; O.y += (Y - O.y) * e;
    O.b.forEach((q, i) => {
      if (q.wait > 0) { q.wait -= dt; q.s = 0; } else q.s = Math.min(1, q.s + dt * 3);
      const a = O.a + (i / 3) * TAU, r = 0.78 + Math.sin(this.t * 1.3 + i * 2) * 0.08; q.o.visible = q.s > 0.02;
      q.o.position.set(O.x + Math.sin(a) * r, O.y + 1.15 + Math.sin(this.t * 2.2 + i * 2.1) * 0.2, O.z + Math.cos(a) * r); q.o.scale.setScalar(Math.max(0.01, q.s));
    });
  }
  _foxShot(ent, m) {
    const to = this.ents.get(m.to), { fx } = this; if (!ent || !to) return;
    const q = ent.orbs?.b.filter((b) => b.s > 0.5)[0], x0 = q ? q.o.position.x : ent.x, y0 = q ? q.o.position.y : ent.y + 1.2, z0 = q ? q.o.position.z : ent.z; if (q) q.wait = 1.1;
    const n = 9, side = Math.random() < 0.5 ? 1 : -1;
    this.game.sfx.play('orbs');
    for (let i = 0; i <= n; i++) this.ents.later((i / n) * 0.36, () => {
      const k = i / n, dx = to.x - x0, dz = to.z - z0, w = Math.sin(k * Math.PI) * 0.9 * side, L = Math.hypot(dx, dz) || 1, x = x0 + dx * k + (dz / L) * w, z = z0 + dz * k - (dx / L) * w, y = y0 + (to.y + to.height * 0.5 - y0) * k + Math.sin(k * Math.PI) * 0.7;
      fx.flames(x, y, z, { n: 2, rad: 0.06, size: 0.6, speed: 0.3, life: 0.32, color: '#ff5ab0', core: '#ffe8f6' }); fx.glints(x, y, z, { color: '#ffb8e4', n: 1, rad: 0.15, life: 0.5, size: 0.3, rise: 0.2 });
      if (i === n) { fx.burst(x, y, z, { rad: 0.75, color: '#ff8ed0', smoke: false }); fx.ringBB(x, y, z, { color: '#ffc2e4', size: 2.4, life: 0.3 }); fx.glints(to.x, to.y + to.height, to.z, { color: '#ff9ad8', n: 5, rad: 0.5, life: 0.9, rise: 0.8 }); }
    });
  }

  // ---------------------------------------------------------------- 물 껍질
  _shellUp(ent) {
    if (!ent || ent.shell) return;
    const m = new THREE.Mesh(shellGeo, shellMat()); m.renderOrder = 5; this.game.world.scene.add(m); ent.shell = { m, a: 0 };
    this.fx.ring(ent.x, ent.z, { rad: 1.5, color: '#5affdc', life: 0.4 }); this.fx.glints(ent.x, ent.y + 1, ent.z, { color: '#a8fff0', n: 8, rad: 0.8, life: 0.7, rise: 1 });
    if (ent.isMe) this.game.sfx.play('bubble');
  }
  _shell(ent, dt, hide) {
    const S = ent.shell, k = ent.model?.scale || 1; S.a = Math.min(1, S.a + dt * 3); S.m.visible = !hide; S.m.material.uniforms.uT.value = this.t; S.m.material.uniforms.uA.value = S.a * 0.85;
    S.m.position.set(ent.x, ent.y + (ent.hy || 0) + (ent.lift || 0) + 0.95 * k, ent.z); S.m.scale.set(0.82 * k, 1.12 * k, 0.82 * k); S.m.rotation.y = this.t * 0.25;
    if (!this.kit(ent)?.on.some((q) => q[1] === 'geo') && ent.isMe) this._unshell(ent);
  }
  _unshell(ent) { if (ent.shell) { ent.shell.m.removeFromParent(); ent.shell.m.material.dispose(); ent.shell = null; } }

  // ---------------------------------------------------------------- 방망이: 하늘에서 내려와 땅을 찧고 튀어 오른다
  _clubDown(x, y, z, r) {
    if (!this.club) { const w = buildWeapon('sword', 'dok'); this.club = { w, mat: makeToon({ wx: false, rim: 0.6, spec: { k: 0.4, p: 16 } }) }; }
    const g = new THREE.Group(), body = new THREE.Mesh(this.club.w.geometry, this.club.mat); addOutline(body, outlineMaterial()); body.castShadow = true; g.add(body); if (this.club.w.glow) g.add(new THREE.Mesh(this.club.w.glow, glowMaterial()));
    // 방망이 머리가 아래로 가게 세운다
    body.parent.children.forEach((q) => { q.rotation.x = Math.PI / 2; q.position.y = 1.18; });
    const cam = this.game.world.camera.position, yaw = Math.atan2(x - cam.x, z - cam.z) + 0.3; g.rotation.set(0, yaw, 0, 'YXZ'); g.scale.setScalar(3.4); this.game.world.scene.add(g);
    this.clubs.push({ g, x, y, z, t: 0, hit: false, near: r }); this.game.sfx.play('whistle', { gain: 0.4, rate: 0.7 });
    this.fx.ring(x, z, { rad: 3.8, color: '#58ccff', life: 0.4 });
  }
  _clubs(dt) {
    const { fx, sfx, cam } = this.game;
    this.clubs = this.clubs.filter((c) => {
      c.t += dt; const DOWN = 0.4, END = 1.1;
      if (c.t < DOWN) { const k = c.t / DOWN; c.g.position.set(c.x, c.y + 9 * (1 - k * k * k), c.z); c.g.rotation.x = -0.9 * (1 - k); }
      else {
        if (!c.hit) {
          c.hit = true; fx.burst(c.x, c.y + 0.6, c.z, { rad: 2.2, color: '#7adcff' }); fx.ring(c.x, c.z, { rad: 4.2, color: '#8fe4ff', core: '#ffffff', life: 0.45 }); fx.crack(c.x, c.z, { rad: 3, color: '#58ccff', life: 1.4 }); fx.dust(c.x, c.y, c.z, { n: 12, size: 1, speed: 6, ring: 1.4 });
          fx.shards(c.x, c.y + 0.4, c.z, { color: '#ffd24a', color2: '#fff2b0', n: 12, speed: 7, size: 0.2, gravity: 15, life: 0.8 }); fx.flames(c.x, c.y + 0.2, c.z, { n: 10, rad: 1.8, size: 1, speed: 2, color: '#2f9bff', core: '#d8f8ff' });
          sfx.play('nmClub'); sfx.play('boom'); if (c.near < 20) { cam.addShake(0.34 * (1 - c.near / 26)); cam.punch(2); }
        }
        const k = (c.t - DOWN) / (END - DOWN), hop = Math.sin(Math.min(1, k * 1.6) * Math.PI) * 0.7, sq = 1 + Math.sin(Math.min(1, k * 4) * Math.PI) * -0.22, s = 3.4 * (k > 0.7 ? Math.max(0.01, 1 - (k - 0.7) / 0.3) : 1);
        c.g.position.set(c.x, c.y + hop, c.z); c.g.scale.set(s / Math.sqrt(sq), s * sq, s / Math.sqrt(sq)); c.g.rotation.x = k * 0.5;
        if (c.t >= END) { fx.poof(c.x, c.y + 1.4, c.z, { color: '#c8ecff', size: 1.3 }); c.g.removeFromParent(); return false; }
      }
      return true;
    });
  }

  // ---------------------------------------------------------------- 그림자 범과 첫 범
  _tiger(kind, m, big) {
    const go = () => {
      if (!this.ents.me) return;
      const M = createMonster(kind), mat = big ? ghostMat('#c8700c', '#fff2b0') : ghostMat('#150a30', '#b080ff'), dx = Math.sin(m.r), dz = Math.cos(m.r), size = (big ? 3.4 : 2.1) / M.height;
      M.mesh.material = mat; M.mesh.castShadow = false; M.mesh.renderOrder = 4; if (M.outline) M.outline.visible = false; M.inWorld = true; M.group.scale.setScalar(size);
      const side = big ? 0 : 1.2, x = m.x - dx * (big ? 3.2 : 2) + dz * side, z = m.z - dz * (big ? 3.2 : 2) - dx * side; M.group.position.set(x, Math.max(groundAt(x, z), 0), z); M.group.rotation.y = m.r; this.game.world.scene.add(M.group);
      this.runs.push({ m: M, mat, big, x, z, dx, dz, r: m.r, len: m.rad + (big ? 1 : 2), t: 0, puff: 0, size, cut: false }); M.setMove?.(1);
    };
    if (monsterReady(kind)) go(); else whenMonster(kind).then(go);
  }
  _run(dt) {
    const { fx, sfx, cam } = this.game;
    this.runs = this.runs.filter((q) => {
      q.t += dt; const HOLD = q.big ? 0.3 : 0.08, RUN = q.big ? 0.3 : 0.34, END = HOLD + RUN + (q.big ? 0.5 : 0.3), k = Math.max(0, Math.min(1, (q.t - HOLD) / RUN)), e = q.big ? k * k * (3 - 2 * k) : k, x = q.x + q.dx * q.len * e, z = q.z + q.dz * q.len * e, y = Math.max(groundAt(x, z), 0) + Math.sin(k * Math.PI) * (q.big ? 1.5 : 0.8);
      q.m.group.position.set(x, y, z);
      if (!q.cut && k > 0.05) {
        q.cut = true; q.m.play?.('strike', q.big ? 0.6 : 0.42, { attack: 0 }); const gy = Math.max(groundAt(q.x, q.z), 0), cx = q.x + q.dx * q.len * 0.55, cz = q.z + q.dz * q.len * 0.55;
        if (q.big) for (const [i, s] of [[0, 1], [1, -1], [2, 1]]) this.ents.later(0.06 + i * 0.07, () => fx.slash(cx + q.dx * i, gy + 1.6 + i * 0.25, cz + q.dz * i, q.r, { range: 6.4, angle: 150, color: '#ffb82a', core: '#fffbe0', edge: '#ff7a1c', tilt: s * 0.6, life: 0.34, width: 0.5, flip: s < 0 }));
        else for (const s of [-0.5, 0, 0.5]) fx.thrust(q.x + q.dz * s, gy + 1 + s * 0.4, q.z - q.dx * s, q.r, { len: q.len, width: 0.55, color: '#8a4aff', core: '#f0e0ff', edge: '#3a10a0', life: 0.32 });
        if (q.big) { cam.addShake(0.4); cam.punch(4); fx.ring(cx, cz, { rad: 6, color: '#ffcf5a', life: 0.5 }); fx.dust(cx, gy, cz, { n: 16, size: 1.2, speed: 7, ring: 2 }); }
      }
      if ((q.puff -= dt) <= 0) { q.puff = 0.035; if (q.big) { fx.flames(x + rnd(-1, 1), y + rnd(0.3, 2.4), z + rnd(-1, 1), { n: 2, rad: 0.4, size: 1.1, speed: 1.4, life: 0.5, color: '#ff9a1c', core: '#fff6c8' }); } else fx.flames(x + rnd(-0.4, 0.4), y + rnd(0.3, 1.2), z + rnd(-0.4, 0.4), { n: 1, rad: 0.2, size: 0.55, speed: 0.6, life: 0.4, color: '#4a1ac8', core: '#b48aff' }); }
      const inn = Math.min(1, q.t / 0.12), out = Math.min(1, Math.max(0, (END - q.t) / 0.22)); q.mat.uniforms.uA.value = inn * out; q.m.group.scale.setScalar(q.size * (0.7 + 0.3 * inn)); q.m.update(dt);
      if (q.t < END) return true;
      fx.poof(x, y + 0.6, z, { color: q.big ? '#ffe49a' : '#8a5ae0', size: q.big ? 2 : 1.2 }); q.m.group.removeFromParent(); q.mat.dispose(); q.m.dispose?.(); void sfx; return false;
    });
  }

  // ---------------------------------------------------------------- 불비: 그 자리에서 3초 동안 타오르는 불
  _fires(dt) {
    this.fires = this.fires.filter((f) => {
      f.t += dt; if ((f.p -= dt) <= 0) { f.p = 0.07; const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * f.rad, x = f.x + Math.sin(a) * r, z = f.z + Math.cos(a) * r; this.fx.flames(x, Math.max(groundAt(x, z), 0), z, { n: 2, rad: 0.3, size: 1.15, speed: 1.9, life: 0.55, color: '#ff4a14', core: '#ffd86a' }); }
      if (f.t >= f.n * 0.5 && f.n < 6) { f.n++; this.fx.ring(f.x, f.z, { rad: f.rad, color: '#ff9a4a', life: 0.36, teeth: 18 }); }
      // 하늘에서 불비가 듣는다
      if ((f.r -= dt) <= 0 && f.t < 2.6) { f.r = 0.16; const a = Math.random() * TAU, r = Math.random() * f.rad, x = f.x + Math.sin(a) * r, z = f.z + Math.cos(a) * r, y = Math.max(groundAt(x, z), 0); this.fx.line(x + 0.6, y + 2.2, z, { color: '#ffb84a', len: 2.6, width: 0.12, life: 0.14, ang: 1.25 }); this.fx.sparks(x, y + 0.1, z, { color: '#ffc24a', n: 3, speed: 3, life: 0.35 }); }
      return f.t < 3;
    });
  }

  // ---------------------------------------------------------------- 셋째 발자국: 작은 해가 떠올라 머리 위를 돈다
  _sunUp(ent) {
    if (!ent) return; const { fx } = this, old = this.suns.find((s) => s.ent === ent); if (old) { old.t = Math.min(old.t, 0.4); return; }
    sunMat ||= new THREE.MeshBasicMaterial({ color: '#ffe9a0' });
    sunHalo ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv * 2.0 - 1.0; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy; gl_Position = projectionMatrix * c; }', fragmentShader: 'uniform float uT; varying vec2 vU; void main(){ float r = length(vU), a = atan(vU.y, vU.x), ray = 0.62 + 0.24 * sin(a * 9.0 + uT * 1.7) + 0.14 * sin(a * 5.0 - uT * 2.6), d = max(0.0, 1.0 - r / ray); gl_FragColor = vec4(1.0, 0.42 + 0.4 * d, 0.1 + 0.4 * d * d, min(1.0, d * d * 1.5));\n#include <colorspace_fragment>\n}' });
    const g = new THREE.Group(), core = new THREE.Mesh(sunGeo, sunMat), halo = new THREE.Mesh(sunHaloGeo, sunHalo); halo.renderOrder = 6; g.add(core, halo); this.game.world.scene.add(g); g.position.set(ent.x, ent.y + 0.2, ent.z);
    this.suns.push({ ent, g, t: 0, puff: 0 });
    // 발자국 셋이 차례로 타오른다
    for (let i = 0; i < 3; i++) { const b = 1.5 - i * 0.6, s = i % 2 ? 0.2 : -0.2, x = ent.x - Math.sin(ent.r) * b + Math.cos(ent.r) * s, z = ent.z - Math.cos(ent.r) * b - Math.sin(ent.r) * s; this.ents.later(i * 0.1, () => { fx.ring(x, z, { rad: 0.6, color: '#ff8a2a', core: '#fff0a8', life: 0.45 }); fx.flames(x, Math.max(groundAt(x, z), 0) + 0.05, z, { n: 4, rad: 0.18, size: 0.5, speed: 1.2, life: 0.5, color: '#ff5a1c', core: '#ffe08a' }); }); }
    fx.glints(ent.x, ent.y + 1, ent.z, { color: '#ffd45a', n: 12, rad: 0.9, life: 0.9, rise: 2 }); if (ent.isMe) this.game.sfx.play('skSun', { gain: 0.6 });
  }
  _suns(dt) {
    sunHalo.uniforms.uT.value = this.t;
    this.suns = this.suns.filter((s) => {
      const { ent, g } = s, END = 6.2; s.t += dt; const k = Math.min(1, s.t / 0.5), out = Math.min(1, Math.max(0, (END - s.t) / 0.35)), a = this.t * 1.1;
      if (s.t >= END || ent.dead || !ent.group || !this.ents.get(ent.id) && !ent.isMe) { this.fx.poof(g.position.x, g.position.y, g.position.z, { color: '#ffcf7a', size: 0.7 }); g.removeFromParent(); return false; }
      const e = 1 - Math.exp(-dt * 6), h = (ent.model?.scale || 1) * 2.55; g.position.x += (ent.x + Math.sin(a) * 0.5 - g.position.x) * e; g.position.z += (ent.z + Math.cos(a) * 0.5 - g.position.z) * e; g.position.y += (ent.y + (ent.hy || 0) + h * k + Math.sin(this.t * 2) * 0.1 - g.position.y) * e;
      g.scale.setScalar(Math.max(0.01, (0.35 + 0.65 * k) * out * (1 + Math.sin(this.t * 9) * 0.03))); g.visible = ent.group.visible;
      if ((s.puff -= dt) <= 0) { s.puff = 0.09; this.fx.sparks(g.position.x, g.position.y, g.position.z, { color: '#ffb84a', n: 1, speed: 1.4, life: 0.6, size: 0.1, gravity: 2 }); }
      return true;
    });
  }
  _sunRay(ent, m) {
    const to = this.ents.get(m.to), s = this.suns.find((q) => q.ent === ent), { fx } = this; if (!to || !ent) return;
    const x0 = s ? s.g.position.x : ent.x, y0 = s ? s.g.position.y : ent.y + 2.4, z0 = s ? s.g.position.z : ent.z, n = 7;
    for (let i = 1; i <= n; i++) this.ents.later((i / n) * 0.11, () => { const k = i / n, x = x0 + (to.x - x0) * k, y = y0 + (to.y + to.height * 0.45 - y0) * k, z = z0 + (to.z - z0) * k; fx.flames(x, y, z, { n: 2, rad: 0.08, size: 0.55, speed: 0.2, life: 0.22, color: '#ff6a1c', core: '#fff0a8' }); if (i === n) { fx.burst(to.x, to.y + to.height * 0.45, to.z, { rad: 0.9, color: '#ffa53a', smoke: false }); fx.ring(to.x, to.z, { rad: m.rad, color: '#ff8a2a', core: '#ffe9a0', life: 0.35 }); } });
    this.game.sfx.play('fire', { gain: 0.32, rate: 1.5 });
  }

  // ---------------------------------------------------------------- 올려다보기: 내 그림자가 어둑시니만큼 커져서 덮친다
  _giant(ent, m) {
    const go = () => {
      if (!this.ents.me) return; const M = createMonster('eoduksini'), mat = ghostMat('#07061a', '#5a68f0'), dx = Math.sin(m.r), dz = Math.cos(m.r), px = ent ? ent.x : m.x - dx * 4, pz = ent ? ent.z : m.z - dz * 4, d = Math.hypot(m.x - px, m.z - pz), back = Math.min(d, 3.4), x = m.x - dx * back, z = m.z - dz * back, size = 6 / M.height;
      M.mesh.material = mat; M.mesh.castShadow = false; M.mesh.renderOrder = 4; if (M.outline) M.outline.visible = false; M.inWorld = true; M.group.position.set(x, Math.max(groundAt(x, z), 0), z); M.group.rotation.y = m.r; M.group.scale.setScalar(size * 0.05); this.game.world.scene.add(M.group);
      this.giants.push({ m: M, mat, x, z, size, t: 0, hit: false, tx: m.x, tz: m.z, rad: m.rad }); M.play?.('strike', 0.5, { attack: 1 });
    };
    if (monsterReady('eoduksini')) go(); else whenMonster('eoduksini').then(go);
  }
  _giants(dt) {
    const { fx, cam, sfx } = this.game;
    this.giants = this.giants.filter((q) => {
      q.t += dt; const HIT = 0.5, END = 1.05, k = Math.min(1, q.t / 0.4), e = 1 - Math.pow(1 - k, 3), out = Math.min(1, Math.max(0, (END - q.t) / 0.4));
      q.m.group.scale.set(q.size * e, q.size * e * (1.12 - 0.12 * k), q.size * e); q.mat.uniforms.uA.value = 0.9 * out; q.m.group.rotation.x = q.t > HIT ? Math.min(0.5, (q.t - HIT) * 3) : 0; q.m.update(dt);
      if (!q.hit && q.t >= HIT) {
        q.hit = true; const y = Math.max(groundAt(q.tx, q.tz), 0);
        fx.ring(q.tx, q.tz, { rad: q.rad, color: '#5a68f0', core: '#e4ecff', life: 0.5 }); fx.crack(q.tx, q.tz, { rad: q.rad * 0.8, color: '#4a56e0', life: 1.6 }); fx.puffs(q.tx, y + 0.5, q.tz, { color: '#1a1650', color2: '#5a62d8', n: 20, speed: 5.5, size: 1.4, life: 0.9, rad: 1.6 }); fx.flames(q.tx, y + 0.2, q.tz, { n: 14, rad: 2.4, size: 1.2, speed: 2.6, color: '#2a2cb0', core: '#a9b8ff' }); fx.glints(q.tx, y + 1.2, q.tz, { color: '#fff4cc', n: 14, rad: 2.6, life: 1.1, rise: 1.6 });
        sfx.play('boom'); const me = this.ents.me, d = Math.hypot(me.x - q.tx, me.z - q.tz); if (d < 22) { cam.addShake(0.36 * (1 - d / 28)); cam.punch(2.5); }
      }
      if (q.t < END) return true; q.m.group.removeFromParent(); q.mat.dispose(); q.m.dispose?.(); return false;
    });
  }

  // ---------------------------------------------------------------- 서버가 알려 온 능력
  play(ent, m, y) {
    const { fx, sfx, cam } = this.game, me = this.ents.me, d = Math.hypot(m.x - me.x, m.z - me.z), f = m.f.slice(2);
    if (f === 'dok') { this._clubDown(m.x, y, m.z, d); if (ent?.isMe) { const to = this.ents.me; this.ents.later(0.4, () => this.game.hud.damage({ x: m.x, y, z: m.z, height: 3.4, _to: to }, 0, 'ttuk')); } }
    else if (f === 'heuk') { this._tiger('heukho', m, false); sfx.play('growl', { rate: 1.1 }); if (ent) fx.puffs(ent.x - Math.sin(m.r) * 1.6, ent.y + 0.6, ent.z - Math.cos(m.r) * 1.6, { color: '#4a2ac0', color2: '#8a6ae8', n: 6, size: 0.8, speed: 1.2, life: 0.5 }); }
    else if (f === 'tig') { this._tiger('firsttiger', m, true); sfx.play('roar'); fx.pillar(m.x, m.z, { color: '#ffc84a', rad: 1.8, height: 10, life: 0.7 }); fx.sigil(m.x, m.z, { rad: 3.4, color: '#ffc84a', life: 0.9 }); if (ent?.isMe) { cam.addShake(0.25); this.game.hud.damage(ent, 0, 'pohyo'); } }
    else if (f === 'gang') { this.fires.push({ x: m.x, z: m.z, rad: m.rad, t: 0, p: 0, r: 0, n: 1 }); fx.burst(m.x, y + 0.6, m.z, { rad: 1.8, color: '#ff8a3a' }); fx.crack(m.x, m.z, { rad: m.rad * 0.9, color: '#ff7a2a', life: 3 }); sfx.play('fire'); }
    else if (f === 'geoup') this._shellUp(ent);
    else if (f === 'geo') { if (ent) this._unshell(ent); fx.ring(m.x, m.z, { rad: m.rad, color: '#5affdc', core: '#ffffff', life: 0.5 }); fx.splash(m.x, m.z, { size: 2.2 }); fx.spin(m.x, y, m.z, { rad: m.rad * 0.8, color: '#8affe8', edge: '#1a9a90', life: 0.42, height: 1.1 }); fx.shards(m.x, y + 1, m.z, { color: '#a8fff0', color2: '#ffffff', n: 16, speed: 8, size: 0.22, gravity: 12, life: 0.6 }); sfx.play('splash'); if (ent?.isMe) cam.addShake(0.16); }
    else if (f === 'dong') { fx.ring(m.x, m.z, { rad: m.rad, color: '#c8ecff', core: '#ffffff', life: 0.5 }); fx.shards(m.x, y + 0.8, m.z, { color: '#b8e0ff', color2: '#ffffff', n: 18, speed: 8, size: 0.26, gravity: 9, life: 0.7 }); fx.puffs(m.x, y + 0.5, m.z, { color: '#ffffff', color2: '#b8dcfa', n: 14, speed: 4.4, size: 1.1, life: 0.8, rad: 1.4 }); fx.spikes(m.x, m.z, { rad: m.rad * 0.72, height: 1.7, life: 1.2 }); sfx.play('freeze'); if (ent?.isMe) cam.addShake(0.16); }
    else if (f === 'jang') { fx.puffs(m.x, y + 0.9, m.z, { color: '#ffffff', color2: '#c8dcf8', n: 18, speed: 4.6, size: 1.2, life: 0.85, rad: 0.8 }); fx.ring(m.x, m.z, { rad: m.rad, color: '#dcecff', core: '#ffffff', life: 0.5 }); fx.glints(m.x, y + 1, m.z, { color: '#ffffff', n: 14, rad: 1.6, life: 1, rise: 1.4 }); sfx.play('howl', { gain: 0.5, rate: 1.4 }); sfx.play('dreamPoof'); }
    else if (f === 'fox') this._foxShot(ent, m);
    else if (f === 'sam') this._sunUp(ent); else if (f === 'samray') this._sunRay(ent, m);
    else if (f === 'eod') { this._giant(ent, m); sfx.play('skDark'); fx.puffs(m.x, y + 0.2, m.z, { color: '#120f38', color2: '#3a3aa8', n: 8, speed: 1, size: 1.2, life: 0.6, rad: m.rad * 0.5 }); if (ent?.isMe) this.game.hud.damage(ent, 0, 'eodup'); }
    else if (f === 'dak') {
      sfx.play('rooster'); fx.pillar(m.x, m.z, { color: '#ffd76a', rad: 2.4, height: 16, life: 1.3 }); fx.sigil(m.x, m.z, { rad: 3.6, color: '#ffb84a', life: 1.3 });
      for (let i = 0; i < 3; i++) this.ents.later(0.35 + i * 0.16, () => fx.ring(m.x, m.z, { rad: m.rad * (0.55 + i * 0.22), color: i ? '#ffd76a' : '#ff7a4a', core: '#ffffff', life: 0.6 }));
      fx.shards(m.x, y + 1.6, m.z, { color: '#ffd76a', color2: '#ff5a3c', n: 24, speed: 7, size: 0.24, gravity: 5, life: 1.3 }); fx.flames(m.x, y + 0.3, m.z, { n: 16, rad: 1.4, size: 1, speed: 3, color: '#ff6a2a', core: '#fff0a8' }); fx.glints(m.x, y + 1.4, m.z, { color: '#fff3c4', n: 26, rad: 2.4, life: 1.6, rise: 2.4 });
      if (ent?.isMe) { cam.addShake(0.35); cam.punch(4); this.game.hud.center('첫새벽', '닭이 울었습니다. 다시 일어섭니다', 'gold'); }
    }
  }
}
