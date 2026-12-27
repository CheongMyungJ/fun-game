// 시전한 뒤에도 남는 것: 바닥의 덫·태극 소용돌이·결계·꽂힌 창·돌개바람, 몸을 도는 칼·매·꽃보라·벼르기, 적을 엮은 사슬, 되받아치기
// 판정은 모두 서버가 한다. 여기서는 zone·zoneEnd·art·fx 메시지를 그린다
import * as THREE from 'three';
import { groundAt } from './engine/terrain.js';
import { serverNow } from './state.js';
import { buzz } from './impact.js';
import { column } from './secondfx.js';
import { buildWeapon } from './models/weapons.js';
import { makeToon } from './models/util.js';
import { Stand } from './gods/stand.js';
import { tickGods, warmGods } from './gods/godfx.js';

const TAU = Math.PI * 2;
const C = (c) => new THREE.Color(c);
const lerp = (a, b, k) => a + (b - a) * k;

// ------------------------------------------------------------------ 바닥 무늬(그림은 한 번만 만든다)
const texCache = new Map();
function canvasTex(key, S, draw) {
  let t = texCache.get(key);
  if (!t) {
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'); g.translate(S / 2, S / 2);
    draw(g, S / 2);
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    texCache.set(key, t);
  }
  return t;
}
const TRIGRAMS = [0b111, 0b110, 0b101, 0b100, 0b000, 0b001, 0b010, 0b011];
function trigrams(g, r, w, h, color) {
  g.fillStyle = color;
  TRIGRAMS.forEach((bits, i) => {
    g.save(); g.rotate((i / 8) * TAU); g.translate(0, -r);
    for (let k = 0; k < 3; k++) { const y = k * h * 1.6; if (bits & (1 << k)) g.fillRect(-w / 2, y, w, h); else { g.fillRect(-w / 2, y, w * 0.42, h); g.fillRect(w * 0.08, y, w * 0.42, h); } }
    g.restore();
  });
}
const taegeuk = () => canvasTex('taegeuk', 512, (g, R) => {
  const a = R * 0.56;
  g.globalAlpha = 0.9;
  g.fillStyle = '#ff4a34'; g.beginPath(); g.arc(0, 0, a, Math.PI, 0); g.fill();
  g.fillStyle = '#2f78ff'; g.beginPath(); g.arc(0, 0, a, 0, Math.PI); g.fill();
  g.fillStyle = '#ff4a34'; g.beginPath(); g.arc(-a / 2, 0, a / 2, 0, TAU); g.fill();
  g.fillStyle = '#2f78ff'; g.beginPath(); g.arc(a / 2, 0, a / 2, 0, TAU); g.fill();
  g.globalAlpha = 1; g.strokeStyle = '#e8f4ff';
  g.lineWidth = R * 0.02; g.beginPath(); g.arc(0, 0, a, 0, TAU); g.stroke();
  g.lineWidth = R * 0.03; g.beginPath(); g.arc(0, 0, R * 0.95, 0, TAU); g.stroke();
  g.lineWidth = R * 0.012; g.beginPath(); g.arc(0, 0, R * 0.62, 0, TAU); g.stroke();
  trigrams(g, R * 0.88, R * 0.26, R * 0.045, '#e8f4ff');
});
// 금줄: 왼새끼로 꼰 새끼줄을 둥글게 두르고 한지와 고추, 솔잎을 끼운다. 가운데는 연꽃무늬
const wardTex = () => canvasTex('ward', 512, (g, R) => {
  const rr = R * 0.86;
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = '#c99a45'; g.lineWidth = R * 0.075; g.beginPath(); g.arc(0, 0, rr, 0, TAU); g.stroke();
  g.strokeStyle = '#fff0b8'; g.lineWidth = R * 0.018;
  for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU; g.beginPath(); g.moveTo(Math.cos(a) * (rr - R * 0.036), Math.sin(a) * (rr - R * 0.036)); g.lineTo(Math.cos(a + 0.07) * (rr + R * 0.036), Math.sin(a + 0.07) * (rr + R * 0.036)); g.stroke(); }
  for (let i = 0; i < 16; i++) {
    g.save(); g.rotate((i / 16) * TAU); g.translate(0, -rr + R * 0.05);
    if (i % 2 === 0) { g.fillStyle = '#fffaf0'; g.beginPath(); g.moveTo(-R * 0.03, 0); g.lineTo(R * 0.03, 0); g.lineTo(R * 0.03, R * 0.08); g.lineTo(R * 0.055, R * 0.09); g.lineTo(R * 0.035, R * 0.19); g.lineTo(-R * 0.025, R * 0.17); g.lineTo(-R * 0.005, R * 0.09); g.lineTo(-R * 0.03, R * 0.08); g.closePath(); g.fill(); }
    else if (i % 4 === 1) { g.fillStyle = '#ff5a3a'; g.beginPath(); g.moveTo(-R * 0.022, 0); g.quadraticCurveTo(R * 0.05, R * 0.06, -R * 0.005, R * 0.16); g.quadraticCurveTo(-R * 0.035, R * 0.08, -R * 0.022, 0); g.fill(); }
    else { g.strokeStyle = '#a8e07a'; g.lineWidth = R * 0.01; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(k * R * 0.024, R * 0.13); g.stroke(); } }
    g.restore();
  }
  g.strokeStyle = '#fff0b8'; g.lineWidth = R * 0.014;
  for (const [n, r0, r1, w] of [[8, 0.2, 0.56, 0.2], [8, 0.14, 0.4, 0.15]]) for (let i = 0; i < n; i++) {
    g.save(); g.rotate(((i + (r0 < 0.18 ? 0.5 : 0)) / n) * TAU); g.beginPath(); g.moveTo(0, -R * r0); g.quadraticCurveTo(R * w, -R * (r0 + r1) * 0.5, 0, -R * r1); g.quadraticCurveTo(-R * w, -R * (r0 + r1) * 0.5, 0, -R * r0); g.stroke(); g.restore();
  }
  g.beginPath(); g.arc(0, 0, R * 0.12, 0, TAU); g.stroke();
});

// 땅의 높낮이를 따라 덮는 판. 무늬는 텍스처를 돌려서 움직인다
function drape(x, z, rad, tex, color, add = true) {
  const n = Math.max(6, Math.round(rad * 2.4)), geo = new THREE.PlaneGeometry(rad * 2, rad * 2, n, n);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, Math.max(groundAt(x + p.getX(i), z + p.getZ(i)), 0) + 0.09);
  const map = tex.clone(); map.center.set(0.5, 0.5); map.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, 0, z); m.renderOrder = 3;
  return m;
}
// 테두리만 밝은 반투명 둥근 막
function makeDome(color) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uC: { value: C(color) }, uA: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vN, vV, vP; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; vP = position; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 uC; uniform float uA, uT; varying vec3 vN, vV, vP;
      void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float a = atan(vP.x, vP.z) * 12.0 / 3.14159, h = vP.y * 9.0;
        float grid = max(smoothstep(0.93, 1.0, abs(fract(a) * 2.0 - 1.0)), smoothstep(0.93, 1.0, abs(fract(h) * 2.0 - 1.0)));
        float wave = smoothstep(0.12, 0.0, abs(fract(vP.y - uT * 0.35) - 0.5));
        gl_FragColor = vec4(uC, (f * f * f * 0.2 + grid * 0.05 + wave * 0.05 + smoothstep(0.1, 0.0, vP.y) * 0.2) * uA); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 14, 0, TAU, 0, Math.PI / 2), mat);
  m.renderOrder = 4;
  return m;
}
// 올무: 새끼줄 고리와 말뚝
function makeTrap() {
  const g = new THREE.Group();
  const rope = new THREE.MeshLambertMaterial({ color: '#c8a468' }), wood = new THREE.MeshLambertMaterial({ color: '#7a5232' }), iron = new THREE.MeshLambertMaterial({ color: '#cfd4dc' });
  for (const [r, t] of [[0.72, 0.045], [0.5, 0.03]]) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 5, 26), rope); m.rotation.x = Math.PI / 2; m.position.y = 0.06; g.add(m); }
  g.userData.jaws = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, s = new THREE.Mesh(new THREE.ConeGeometry(0.07, i % 2 ? 0.34 : 0.26, 5), i % 2 ? iron : wood);
    s.position.set(Math.sin(a) * 0.72, 0.14, Math.cos(a) * 0.72); s.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
    g.add(s);
  }
  return g;
}
// 몸을 도는 칼 한 자루
let bladeGeo = null;
function makeBlade(color) {
  if (!bladeGeo) {
    bladeGeo = new THREE.ConeGeometry(0.085, 0.95, 4); bladeGeo.scale(1, 1, 0.32); bladeGeo.translate(0, 0.42, 0);
    const hilt = new THREE.BoxGeometry(0.2, 0.05, 0.06), p = bladeGeo.toNonIndexed(), q = hilt.toNonIndexed(); q.translate(0, -0.08, 0);
    const pos = new Float32Array(p.attributes.position.count * 3 + q.attributes.position.count * 3);
    pos.set(p.attributes.position.array); pos.set(q.attributes.position.array, p.attributes.position.array.length);
    bladeGeo = new THREE.BufferGeometry(); bladeGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  }
  return new THREE.Mesh(bladeGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false }));
}
// 매: 몸통과 두 날개
function makeHawk() {
  const g = new THREE.Group(), brown = new THREE.MeshLambertMaterial({ color: '#7a5636', side: THREE.DoubleSide }), pale = new THREE.MeshLambertMaterial({ color: '#e8d2a4', side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), brown); body.scale.set(0.85, 0.8, 1.9); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.095, 7, 6), pale); head.position.set(0, 0.05, 0.3); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 5), new THREE.MeshLambertMaterial({ color: '#ffb02a' })); beak.rotation.x = Math.PI / 2 + 0.4; beak.position.set(0, 0.03, 0.42); g.add(beak);
  const wing = (s) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.17, s * 0.55, 0.03, 0.2, s * 0.5, 0.02, -0.12, 0, 0, 0.17, s * 0.5, 0.02, -0.12, 0, 0, -0.17, s * 0.55, 0.03, 0.2, s * 1.05, 0, -0.1, s * 0.5, 0.02, -0.12], 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, brown); m.position.set(s * 0.07, 0.05, 0); g.add(m); return m;
  };
  g.userData.w = [wing(1), wing(-1)];
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 4), pale); tail.scale.y = 1; tail.rotation.x = Math.PI / 2; tail.scale.set(1, 1, 0.2); tail.position.set(0, 0.01, -0.38); g.add(tail);
  g.scale.setScalar(1.05);
  return g;
}

// 꽃보라의 꽃잎 하나(둥근 하트꼴)
let petalGeo = null;
function makePetals(n, colors) {
  if (!petalGeo) {
    const sh = new THREE.Shape(); sh.moveTo(0, -0.13); sh.bezierCurveTo(0.13, -0.04, 0.12, 0.11, 0.035, 0.13); sh.lineTo(0, 0.09); sh.lineTo(-0.035, 0.13); sh.bezierCurveTo(-0.12, 0.11, -0.13, -0.04, 0, -0.13);
    petalGeo = new THREE.ShapeGeometry(sh, 5);
  }
  const m = new THREE.InstancedMesh(petalGeo.clone(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0 }), n), c = new THREE.Color();
  for (let i = 0; i < n; i++) m.setColorAt(i, c.set(colors[i % colors.length]));
  m.frustumCulled = false; m.userData.s = Array.from({ length: n }, () => ({ a: Math.random() * TAU, r: 0.25 + Math.random() * 0.75, h: Math.random(), v: 0.7 + Math.random() * 0.9, w: Math.random() * TAU }));
  return m;
}
const _white = new THREE.Color('#ffffff'), _half = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2), left0 = (z, t) => t < z.until;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1);
let ropeGeo = null;
// 적과 적을 잇는 사슬 한 마디
function makeRope(n) {
  if (!ropeGeo) { ropeGeo = new THREE.TorusGeometry(0.1, 0.035, 4, 8); ropeGeo.scale(0.75, 1, 1.7); ropeGeo.rotateY(Math.PI / 2); }
  const m = new THREE.InstancedMesh(ropeGeo.clone(), new THREE.MeshBasicMaterial({ color: '#c8a8ff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }), n);
  m.frustumCulled = false; m.renderOrder = 4;
  return m;
}

export class Arts {
  constructor(game) {
    this.game = game;
    this.scene = game.world.scene;
    this.zones = new Map();     // 자리 번호 → { k, x, z, rad, until, from, obj… }
    this.orbs = new Map();      // 사람 번호 → { list, until }
    this.hawks = new Map();
    this.stores = new Map();    // 벼르는 사람 → { until, born }
    this.links = [];            // 사슬로 엮인 적들 { ids, until, mesh, hot }
    this.stand = new Stand(game);      // 무당의 것(gods/stand.js)
    this.t = 0;
  }

  // ---------------------------------------------------------- 자리에 남는 것
  onZone(m) {
    const { fx, ents } = this.game, now = serverNow();
    this._dropZone(m.id);
    const z = { ...m, born: this.t, from: this.t + m.arm, until: this.t + Math.max(0.1, (m.until - now) / 1000), obj: [], tick: 0 };
    const y = Math.max(groundAt(m.x, m.z), 0), mine = ents.me && m.o === ents.me.id;
    if (m.k === 'trap') {
      const g = makeTrap(); g.position.set(m.x, y, m.z); z.obj.push(g);
      fx.dust(m.x, y, m.z, { n: 4, size: 0.4, speed: 1.4 });
      z.mine = mine;
    } else if (m.k === 'well') {
      z.disc = drape(m.x, m.z, m.rad, taegeuk(), '#ffffff', false); z.disc.material.opacity = 0; z.obj.push(z.disc);
      fx.pillar(m.x, m.z, { color: '#8fb8ff', rad: 1.2, height: 7, life: 0.7 });
    } else if (m.k === 'ward') {
      z.disc = drape(m.x, m.z, m.rad, wardTex(), '#ffd860', false); z.disc.material.opacity = 0;
      z.dome = makeDome('#ffd76a'); z.dome.position.set(m.x, y - 0.1, m.z); z.dome.scale.setScalar(0.1);
      z.obj.push(z.disc, z.dome);
      fx.ring(m.x, m.z, { rad: m.rad, color: '#ffe6a0', life: 0.5 });
    } else if (m.k === 'pin') {
      const who = ents.get(m.o), w = buildWeapon('spear', who?.model?.weaponCode || '4'), g = new THREE.Mesh(w.geometry, makeToon({ wx: false, rim: 0.55, spec: { k: 0.42, p: 18 } }));
      g.position.set(m.x, y + 1.25, m.z); g.rotation.set(1.36, Math.random() * TAU, 0, 'YXZ'); g.castShadow = true; g.userData.keep = true;
      z.obj.push(g);
    } else if (m.k === 'twister') {
      const life = z.until - this.t;
      column(fx, m.x, m.z, { rad: m.rad * 0.95, height: 5.2, color: '#d8fff4', edge: '#3ac8a8', life, arms: 3, follow: z }); column(fx, m.x, m.z, { rad: m.rad * 0.5, height: 6, color: '#ffffff', edge: '#8affe0', life, arms: 2, follow: z });
    } else if (m.k === 'bloom') {
      z.petals = makePetals(46, ['#ffb0cc', '#ffd0e0', '#ffffff', '#ff8ab0']); z.obj.push(z.petals);
    }
    if (m.k === 'pole' || m.k === 'gut') { z.god = true; this.stand.zone(z, y); }
    for (const o of z.obj) this.scene.add(o);
    this.zones.set(m.id, z);
  }
  onZoneEnd(m) {
    const z = this.zones.get(m.id);
    if (!z) return;
    const { fx, sfx, cam, ents } = this.game, y = Math.max(groundAt(z.x, z.z), 0), me = ents.me, near = me && Math.hypot(z.x - me.x, z.z - me.z) < 32;
    if (z.god) this.stand.endZone(m, z, y, near);
    else if (m.b && z.k === 'trap') {
      fx.ring(z.x, z.z, { rad: z.rad, color: '#ffe07a', life: 0.36 });
      fx.shards(z.x, y + 0.3, z.z, { color: '#c8a468', color2: '#cfd4dc', n: 14, speed: 8, size: 0.24, gravity: 14, life: 0.6 });
      fx.dust(z.x, y, z.z, { n: 9, size: 0.7, speed: 4, ring: z.rad * 0.3 });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; fx.thrust(z.x + Math.sin(a) * z.rad * 0.9, y + 0.15, z.z + Math.cos(a) * z.rad * 0.9, a + Math.PI, { len: z.rad * 0.8, width: 0.28, color: '#ffe07a', life: 0.26, pitch: -0.5 }); }
      if (near) { sfx.play('trap'); cam.addShake(0.14); }
    } else if (m.b && z.k === 'well') {
      fx.burst(z.x, y + 0.9, z.z, { rad: 2.4, color: '#7aa8ff', smoke: false });
      fx.ring(z.x, z.z, { rad: z.rad, color: '#8fb8ff', life: 0.5 }); fx.ring(z.x, z.z, { rad: z.rad * 0.6, color: '#ff7a5a', life: 0.4, teeth: 16 });
      fx.shards(z.x, y + 0.8, z.z, { color: '#8fb8ff', color2: '#ff8a6a', n: 18, speed: 9, size: 0.26, gravity: 8, life: 0.7 });
      fx.pillar(z.x, z.z, { color: '#b8d0ff', rad: 1.6, height: 9, life: 0.7 });
      if (near) { sfx.play('boom'); cam.addShake(0.26); }
    }
    this._dropZone(m.id);
  }
  _dropZone(id) {
    const z = this.zones.get(id);
    if (!z) return;
    if (z.god) { this.stand.drop(z); this.zones.delete(id); return; }
    for (const o of z.obj) { this.scene.remove(o); o.traverse?.((c) => { if (!o.userData.keep) c.geometry?.dispose(); c.dispose?.(); if (c.material) { if (c.material.map) c.material.map.dispose(); c.material.dispose(); } }); }
    this.zones.delete(id);
  }
  // 결계 안으로 들어온 적의 탄은 거기서 스러진다
  blocks(x, z) {
    for (const o of this.zones.values()) if (o.k === 'ward' && Math.hypot(x - o.x, z - o.z) < o.rad) return true;
    return false;
  }

  // ---------------------------------------------------------- 몸에 두르는 것
  onArt(m) {
    if (!m.k || m.k === 'orbs') this._dropOrbs(m.id);
    if (!m.k || m.k === 'hawk') this._dropHawk(m.id);
    if (!m.k || m.k === 'store') this.stores.delete(m.id);
    const sec = (m.until - serverNow()) / 1000;
    this.stand.art(m, sec);
    if (m.k === 'store' && sec > 0) this.stores.set(m.id, { until: this.t + sec, born: this.t, tick: 0 });
    if (m.k === 'link' && sec > 0) this._link(m.g, sec);
    if (m.k === 'orbs' && sec > 0) {
      const list = Array.from({ length: m.n }, () => { const b = makeBlade('#bfe8ff'); this.scene.add(b); return b; });
      this.orbs.set(m.id, { list, until: this.t + sec, born: this.t });
    } else if (m.k === 'hawk' && sec > 0) {
      const g = makeHawk(); this.scene.add(g);
      this.hawks.set(m.id, { g, until: this.t + sec, born: this.t, dive: null, x: null });
    }
  }
  // 칼이 날아가 꽂힌다
  onOrb(m) {
    const { ents, fx, sfx } = this.game, ent = ents.get(m.id), o = this.orbs.get(m.id);
    if (!ent) return;
    const many = m.g.length > 1;
    m.g.forEach((id, i) => {
      const to = ents.get(id), b = o?.list.pop();
      if (b) this.scene.remove(b), b.material.dispose();
      if (!to) return;
      const x0 = b ? b.position.x : ent.x, y0 = b ? b.position.y : ent.y + 1.6, z0 = b ? b.position.z : ent.z;
      const go = () => {
        const x1 = to.x, z1 = to.z, y1 = to.y + to.height * 0.5, dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz, y1 - y0);
        fx.thrust(x0, y0, z0, Math.atan2(dx, dz), { len, width: 0.34, color: '#bfe8ff', edge: '#3a86ff', life: 0.2, pitch: -Math.atan2(y1 - y0, Math.hypot(dx, dz)) });
        fx.flash(x1, y1, z1, { color: '#bfe8ff', size: 1.3, life: 0.14 });
      };
      if (many) ents.later(0.12 + i * 0.03, go); else ents.later(0.1, go);
    });
    if (ents.me && Math.hypot(ent.x - ents.me.x, ent.z - ents.me.z) < 30) sfx.play(many ? 'swingBig' : 'stab');
  }
  // 저승 사슬: 엮인 적들을 가까운 차례로 잇는다
  _link(ids, sec) {
    const { ents, fx } = this.game;
    const mesh = makeRope(140); this.scene.add(mesh);
    this.links.push({ ids, until: this.t + sec, mesh, hot: 0 });
    for (const id of ids) { const e = ents.get(id); if (e) { fx.ring(e.x, e.z, { rad: 1.4 + e.radius, color: '#b89aff', life: 0.5, teeth: 16 }); fx.flash(e.x, e.y + e.height * 0.5, e.z, { color: '#c8a8ff', size: 1.6, life: 0.2 }); } }
  }
  // 하나가 맞아 나머지도 함께 울린다
  onLink(m) {
    const { ents, fx, sfx } = this.game, l = this.links.find((o) => o.ids.includes(m.g[0]));
    if (l) l.hot = 1;
    for (const id of m.g.slice(1)) { const e = ents.get(id); if (e) fx.flash(e.x, e.y + e.height * 0.55, e.z, { color: '#c8a8ff', size: 1.3, life: 0.14 }); }
    sfx.play('chainHit');
  }
  _dropLink(l) { this.scene.remove(l.mesh); l.mesh.geometry.dispose(); l.mesh.material.dispose(); l.mesh.dispose(); this.links.splice(this.links.indexOf(l), 1); }
  onPeck(m) {
    const h = this.hawks.get(m.id);
    if (h) h.dive = { at: this.t, to: m.to };
  }
  _dropOrbs(id) { const o = this.orbs.get(id); if (!o) return; for (const b of o.list) { this.scene.remove(b); b.material.dispose(); } this.orbs.delete(id); }
  _dropHawk(id) { const h = this.hawks.get(id); if (!h) return; this.scene.remove(h.g); h.g.traverse((c) => { c.geometry?.dispose(); c.material?.dispose(); }); this.hawks.delete(id); }

  // ---------------------------------------------------------- 되받아치기와 맥 끊기
  onParry(ent, m) {
    const { fx, cam, sfx, hud } = this.game;
    if (!ent) return;
    const fX = Math.sin(ent.r), fZ = Math.cos(ent.r), x = ent.x + fX * 0.7, z = ent.z + fZ * 0.7, y = ent.y + 1.3;
    ent.model.play?.('slashR', 0.42);
    fx.flash(x, y, z, { color: '#fff0b0', size: 3.2, life: 0.18 });
    fx.critBurst(x, y, z, { dir: [fX, fZ], size: 1.1 });
    fx.sparks(x, y, z, { color: '#ffe08a', n: 18, speed: 9, life: 0.4 });
    this.game.ents.schedule(ent, 0.07, () => {
      fx.spin(ent.x, ent.y, ent.z, { rad: m.rad, color: '#ffe08a', edge: '#ff8a1e', life: 0.34, height: 1.05 });
      fx.ring(ent.x, ent.z, { rad: m.rad, color: '#ffd76a', life: 0.42 });
    });
    if (!ent.isMe) return;
    sfx.play('parry'); sfx.duck(0.25, 0.25);
    this.game.slow(0.24, 0.3);
    cam.punch(-3.4); cam.addShake(0.26);
    hud.damage(ent, 0, 'parry'); hud.focusLines(0.7);
    buzz(45, true);
    // 막는 자세를 거두고 바로 이어 움직일 수 있다
    const p = this.game.player;
    if (p.action?.k === 'sw_parry') p.action = null;
  }
  onCut(ent, m) {
    const { fx, cam, sfx, hud, ents } = this.game, y = ent.y + ent.height * 0.7;
    fx.ringBB(ent.x, y, ent.z, { color: '#8ad8ff', size: 3 + ent.radius * 2, life: 0.32 });
    fx.shards(ent.x, y, ent.z, { color: '#8ad8ff', color2: '#ffffff', n: 16, speed: 8, size: 0.26, gravity: 9, life: 0.7 });
    fx.flash(ent.x, y, ent.z, { color: '#bfeaff', size: 2.4 + ent.radius, life: 0.2 });
    ent.model.play?.('hit', 0.5);
    const mine = ents.me && m.by === ents.me.id;
    if (!ents.me || Math.hypot(ent.x - ents.me.x, ent.z - ents.me.z) > 34) return;
    sfx.play('cut'); hud.damage(ent, 0, 'cut');
    if (mine) { this.game.slow(0.2, 0.34); cam.punch(-2.4); cam.addShake(0.2); hud.focusLines(0.5); buzz(35, true); }
  }
  onDecoyEnd(m) {
    const { fx, sfx, cam, ents } = this.game, y = Math.max(groundAt(m.x, m.z), 0);
    fx.smoke(m.x, y, m.z, { color: '#9a7ae0', n: 16, life: 0.9, size: 1.1 });
    fx.ring(m.x, m.z, { rad: m.rad, color: '#b89aff', life: 0.45 });
    fx.shards(m.x, y + 1, m.z, { color: '#9a7ae0', color2: '#e6dcff', n: 16, speed: 8, size: 0.26, gravity: 8, life: 0.6 });
    for (let i = 0; i < 3; i++) fx.slash(m.x, y, m.z, i * 2.1, { range: m.rad * 0.8, angle: 150, tilt: (i - 1) * 0.6, life: 0.26, width: 0.5, color: '#c8a8ff', edge: '#6a3ad0' });
    if (ents.me && Math.hypot(m.x - ents.me.x, m.z - ents.me.z) < 32) { sfx.play('boom'); cam.addShake(0.16); }
  }

  // ---------------------------------------------------------- 매 프레임
  update(dt) {
    const { fx, ents } = this.game, me = ents.me;
    this.t += dt;
    const t = this.t;
    for (const z of [...this.zones.values()]) {
      if (t > z.until + 0.6 || (me && Math.hypot(z.x - me.x, z.z - me.z) > 90)) { this._dropZone(z.id); continue; }
      if (z.vx !== undefined && t > z.from && left0(z, t)) { z.x += z.vx * dt; z.z += z.vz * dt; }
      const age = t - z.born, left = z.until - t, a = Math.min(1, age / 0.3) * Math.min(1, Math.max(0, left / 0.35));
      if (z.god) this.stand.tickZone(z, dt, age, left, a);
      else if (z.k === 'trap') {
        z.obj[0].scale.setScalar(Math.min(1, age / 0.18));
        if (z.mine && t > z.from && (z.tick -= dt) <= 0) { z.tick = 1.3; fx.ring(z.x, z.z, { rad: 1.5, color: '#ffe07a', life: 0.7, width: 0.35, teeth: 12, from: 0.6 }); }
      } else if (z.k === 'well') {
        z.disc.material.opacity = a * 0.8; z.disc.material.map.rotation = age * 2.6;
        if ((z.tick -= dt) <= 0) {
          z.tick = 0.05;
          const an = Math.random() * TAU, r = z.rad * (0.6 + Math.random() * 0.4), x = z.x + Math.sin(an) * r, zz = z.z + Math.cos(an) * r, y = Math.max(groundAt(x, zz), 0) + 0.3 + Math.random();
          fx.speedLines(x, y - 0.6, zz, -Math.sin(an + 0.7), -Math.cos(an + 0.7), { n: 1, color: Math.random() < 0.5 ? '#9ac0ff' : '#ffa08a', speed: 11, rad: 0.2, life: 0.34 });
        }
      } else if (z.k === 'ward') {
        z.disc.material.opacity = a * 0.8; z.disc.material.map.rotation = -age * 0.35;
        z.dome.scale.setScalar(z.rad * (1 - Math.pow(1 - Math.min(1, age / 0.35), 3)));
        z.dome.material.uniforms.uA.value = a; z.dome.material.uniforms.uT.value = t;
        if ((z.tick -= dt) <= 0) { z.tick = 0.4; fx.glints(z.x, Math.max(groundAt(z.x, z.z), 0) + 0.6, z.z, { color: '#ffe9a0', n: 2, rad: z.rad * 0.7, life: 1, rise: 1.4 }); }
      } else if (z.k === 'pin') {
        const g = z.obj[0]; g.rotation.x = 1.36 + Math.sin(age * 60) * 0.05 * Math.exp(-age * 5); g.visible = left > 0;
        if (left > 0 && (z.tick -= dt) <= 0) { z.tick = 0.5; fx.ring(z.x, z.z, { rad: z.rad, color: '#c8ff9a', life: 0.55, width: 0.5 }); g.rotation.x += 0.03; }
      } else if (z.k === 'twister') {
        if (left > 0 && (z.tick -= dt) <= 0) {
          z.tick = 0.06; const an = Math.random() * TAU, r = z.rad * (0.5 + Math.random() * 0.5), y = Math.max(groundAt(z.x, z.z), 0);
          fx.speedLines(z.x + Math.sin(an) * r, y + Math.random() * 1.6, z.z + Math.cos(an) * r, Math.cos(an), -Math.sin(an), { n: 1, color: '#e8fff8', speed: 12, rad: 0.2, life: 0.3 });
          if (Math.random() < 0.3) fx.dust(z.x, y, z.z, { n: 1, size: 0.7, speed: 3, ring: z.rad * 0.5, life: 0.6 });
        }
      } else if (z.k === 'bloom') {
        const who = ents.get(z.o); if (who) { z.x = who.x; z.z = who.z; }
        const y0 = who ? who.y : Math.max(groundAt(z.x, z.z), 0), g = z.petals;
        g.material.opacity = a * 0.95;
        g.userData.s.forEach((q, i) => {
          const an = q.a + t * q.v * (2.6 - q.r), r = z.rad * q.r * Math.min(1, age / 0.5), h = 0.25 + q.h * 2.1 + Math.sin(t * 1.7 + q.w) * 0.3;
          _m.compose(_p.set(z.x + Math.sin(an) * r, y0 + h, z.z + Math.cos(an) * r), _q.setFromEuler(_e.set(t * 2.2 * q.v + q.w, an, t * 1.6 + q.w)), _s.setScalar(1.25)); g.setMatrixAt(i, _m);
        });
        g.instanceMatrix.needsUpdate = true;
        if (left > 0 && (z.tick -= dt) <= 0) { z.tick = 1; fx.ring(z.x, z.z, { rad: z.rad, color: '#ffb0cc', life: 0.8, width: 0.4 }); }
      }
    }
    tickGods(dt); this.stand.update(dt, this.zones);
    if (!warmGods.done && (this.warm = (this.warm ?? 1) - dt) < 0) { this.warm = 2; if ([...ents.map.values()].some((e) => e.classId === 'mudang')) warmGods(this.game); }
    for (const [id, o] of [...this.stores]) {
      const ent = ents.get(id);
      if (!ent || ent.dead || t > o.until + 0.3) { this.stores.delete(id); continue; }
      if ((o.tick -= dt) > 0) continue;
      const k = Math.min(1, (t - o.born) / Math.max(1, o.until - o.born)); o.tick = 0.34 - 0.2 * k;
      fx.aura(ent.x, ent.y, ent.z, { color: '#ffd27a', dur: 0.2, rate: 16 + 30 * k, rad: 0.7 + 0.3 * k });
      if (k > 0.5) fx.ring(ent.x, ent.z, { rad: 1.4 + k, color: '#ffb03a', life: 0.3, width: 0.5, teeth: 14 });
    }
    for (const l of [...this.links]) {
      const list = l.ids.map((id) => ents.get(id)).filter((e) => e && !e.dead);
      if (list.length < 2 || t > l.until) { this._dropLink(l); continue; }
      l.hot = Math.max(0, l.hot - dt * 4); l.mesh.material.opacity = 0.7 + 0.3 * l.hot; l.mesh.material.color.set('#b088ff').lerp(_white, l.hot * 0.7);
      let j = 0;
      for (let i = 0; i < list.length - 1 && j < 140; i++) {
        const p = list[i], q = list[i + 1], len = Math.hypot(q.x - p.x, q.z - p.z), n = Math.min(140 - j, Math.max(2, Math.ceil(len / 0.32)));
        const pt = (u, o) => o.set(p.x + (q.x - p.x) * u, (p.y + p.height * 0.5) * (1 - u) + (q.y + q.height * 0.5) * u - Math.sin(u * Math.PI) * Math.min(0.7, len * 0.09) + Math.sin(u * 14 - t * 18) * 0.08 * l.hot, p.z + (q.z - p.z) * u);
        for (let k = 0; k < n; k++) { pt(k / n, _a); pt((k + 1) / n, _b); _p.copy(_a).lerp(_b, 0.5); _b.sub(_a); const d = _b.length() || 0.01; _q.setFromUnitVectors(_z, _b.multiplyScalar(1 / d)); if (k & 1) _q.multiply(_half); _m.compose(_p, _q, _s.set(1, 1, Math.max(1, d / 0.32))); l.mesh.setMatrixAt(j++, _m); }
      }
      l.mesh.count = j; l.mesh.instanceMatrix.needsUpdate = true;
    }
    for (const [id, o] of [...this.orbs]) {
      const ent = ents.get(id);
      if (!ent || ent.dead || t > o.until || !o.list.length) { this._dropOrbs(id); continue; }
      const n = o.list.length, y = ent.y + 1.15, grow = Math.min(1, (t - o.born) / 0.35), hide = ent.group.visible;
      o.list.forEach((b, i) => {
        const a = t * 2.4 + (i / n) * TAU, r = 1.25 * grow;
        b.visible = hide;
        b.position.set(ent.x + Math.sin(a) * r, y + Math.sin(t * 3 + i * 1.7) * 0.12, ent.z + Math.cos(a) * r);
        b.rotation.set(0.35 * Math.cos(a), a, -0.35 * Math.sin(a));
        b.scale.setScalar(grow * 1.05);
      });
    }
    for (const [id, h] of [...this.hawks]) {
      const ent = ents.get(id), out = h.until - t;
      if (!ent || out < -0.8) { this._dropHawk(id); continue; }
      const a = t * 1.9, up = out < 0 ? -out * 14 : Math.max(0, 1 - (t - h.born) / 0.6) * 6;
      let x = ent.x + Math.sin(a) * 1.7, z = ent.z + Math.cos(a) * 1.7, y = ent.y + 2.75 + Math.sin(t * 2.2) * 0.2 + up, flap = 9, yaw = a + Math.PI / 2, pitch = 0;
      const d = h.dive, to = d && ents.get(d.to);
      if (d) {
        const k = (t - d.at) / 0.62;
        if (k >= 1 || !to) h.dive = null;
        else {
          // 0.26 초에 내리꽂혔다가 돌아온다
          const w = Math.sin(Math.min(1, k < 0.42 ? k / 0.42 * 0.5 : 0.5 + (k - 0.42) / 0.58 * 0.5) * Math.PI);
          x = lerp(x, to.x, w); z = lerp(z, to.z, w); y = lerp(y, to.y + to.height * 0.8, w);
          yaw = k < 0.42 ? Math.atan2(to.x - h.g.position.x, to.z - h.g.position.z) : yaw; pitch = k < 0.42 ? 0.9 : -0.6; flap = k < 0.42 ? 0 : 20;
          if (k > 0.38 && !d.hit) { d.hit = true; fx.shards(to.x, to.y + to.height * 0.8, to.z, { color: '#e8d2a4', color2: '#8a6440', n: 6, speed: 3, size: 0.18, gravity: 3, life: 0.6 }); this.game.sfx.play('peck'); }
        }
      }
      const k = 1 - Math.exp(-dt * 16);
      if (h.x === null) { h.x = x; h.y = y; h.z = z; }
      h.x += (x - h.x) * k; h.y += (y - h.y) * k; h.z += (z - h.z) * k;
      h.g.position.set(h.x, h.y, h.z);
      h.g.rotation.set(pitch, yaw, 0, 'YXZ');
      const f = flap ? Math.sin(t * flap) * 0.55 + 0.1 : 1.05;
      h.g.userData.w[0].rotation.z = f; h.g.userData.w[1].rotation.z = -f;
    }
  }
  // 내가 꽂아 둔 기의 수
  poles(id) { let n = 0; for (const z of this.zones.values()) if (z.k === 'pole' && z.o === id && z.until > this.t) n++; return n; }

  clear() {
    for (const id of [...this.zones.keys()]) this._dropZone(id);
    for (const id of [...this.orbs.keys()]) this._dropOrbs(id);
    for (const id of [...this.hawks.keys()]) this._dropHawk(id);
    for (const l of [...this.links]) this._dropLink(l);
    this.stores.clear(); this.stand.clear();
  }
}
