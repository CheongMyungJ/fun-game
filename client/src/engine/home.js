// 우리 집의 장면: 집채와 담, 놓인 가구, 텃밭, 등불. 자료(shared/home.js)를 받아 그리기만 한다. 사람과 조작은 client/src/home.js
import * as THREE from 'three';
import { FURN, HOMES, grown } from '@shared/home.js';
import { PLOT, HOUSE, BEDS, floorAt, toLocal, toWorld } from '@shared/plot.js';
import { buildHouse, buildYard } from '../models/house.js';
import { waveFlag } from '../models/vilwear.js';
import { furnGeo, workKind, createFurniture, createMove, mergeParts, disposeMerged, placeAt, bedGeo } from '../models/furniture.js';
import { fadeMaterial } from './scatter.js';

const EIGHTH = Math.PI / 4;
// 등불이 달린 높이
const LAMP_Y = { candle: 0.96, lamp: 0.35, brazier: 0.5, stove: 0.35, pole: 1.95, stonelamp: 1.75, anvil: 0.85, t_fox: 0.8, sealamp: 0.32, k_yeoul: 0.45 };
export const itemHeight = (k) => (furnGeo(k).top ||= Math.max(0.3, new THREE.Box3().setFromBufferAttribute(furnGeo(k).main.attributes.position).max.y));

export class HomeScene {
  constructor(world) {
    this.world = world;
    this.root = new THREE.Group(); this.root.name = 'home';
    this.root.position.set(PLOT.x, PLOT.h, PLOT.z); this.root.rotation.y = PLOT.rot;
    this.root.updateMatrixWorld(true);
    world.scene.add(this.root);
    this.lv = 0; this.built = new Map();
    this.moves = []; this.t = 0;
    this.items = null; this.beds = null; this.bedKey = '';
    this.live = null;             // 옮기는 중인 가구
  }

  _dress(obj) {
    obj.traverse((o) => {
      if (!o.isMesh) return;
      if (o.userData.outline) { o.castShadow = o.receiveShadow = false; return; }
      if (o.userData.lamp) { if (!this.world.lamps.includes(o.material)) this.world.lamps.push(o.material); o.castShadow = false; return; }
      o.castShadow = true; o.receiveShadow = !o.userData.sway;
      o.material = fadeMaterial(o.material);
    });
    return obj;
  }

  // 집의 급을 바꾼다. 한 번 지은 집은 기억해 둔다(놀러 갔다 돌아올 때)
  setLevel(lv) {
    lv = Math.max(1, Math.min(HOMES.length - 1, lv || 1));
    if (lv === this.lv) return;
    if (this.house) for (const o of this._parts()) o.removeFromParent();
    this.lv = lv;
    let b = this.built.get(lv);
    if (!b) {
      b = { house: buildHouse(lv), ...buildYard(lv), lights: [] };
      for (const o of [b.house.floor, b.house.roof, ...Object.values(b.house.walls), b.yard, b.gate]) {
        this._dress(o); this.root.add(o); o.updateMatrixWorld(true);
        o.traverse((m) => { if (m.userData.lamp) for (const l of this.world.lights.find(m, !!m.userData.window)) b.lights.push(o === b.yard ? l : { ...l, [o === b.gate ? 'gate' : 'shell']: true }); });
      }
      // 방 안의 등잔: 등을 하나도 놓지 않아도 캄캄하지 않다
      for (const lx of [-3.8, 3.8]) { const [x, z] = toWorld(lx, -11); b.lights.push({ x, y: PLOT.h + 2.1, z, s: 0.8, i: 0.3, bare: true, room: true }); }
      this.built.set(lv, b);
    }
    this.house = b.house; this.yard = b.yard; this.gate = b.gate; this.lights = b.lights; this.gate.visible = !this.open;
    for (const o of this._parts()) this.root.add(o);
    this._light();
  }
  _parts() { return [this.house.floor, this.house.roof, ...Object.values(this.house.walls), this.yard, this.gate]; }

  // 놓인 가구. skip: 따로 그리는(옮기는 중인) 것의 번호, dark: 끈 등의 번호들
  setItems(items, { skip = -1, dark = null } = {}) {
    this.items = items; this.dark = dark;
    if (this.stuff) disposeMerged(this.stuff);
    for (const m of this.moves) m.removeFromParent();
    this.moves = [];
    const parts = [];
    items.forEach(([k, x, z, r], i) => {
      if (i === skip) return;
      const y = floorAt(x, z) > 0.3 ? HOUSE.floor : 0, m = placeAt(x, y, z, r * EIGHTH), e = furnGeo(workKind(k, this.pots));
      parts.push({ e, m, dark: dark?.has(i) });
      if (e.shell) { const s = this._dress(e.shell.clone()); s.position.y = 0.16; const hold = new THREE.Group(); hold.applyMatrix4(m); hold.add(s); this.root.add(hold); hold.userData = { k: 'shell' }; this.moves.push(hold); }
      if (e.move) for (let n = 0; n < (k === 'pond' ? 2 : 1); n++) {
        const hold = new THREE.Group(), o = this._dress(createMove(k));
        hold.applyMatrix4(m); hold.add(o); this.root.add(hold);
        hold.userData = { k, i, o, n, seed: x * 3.1 + z * 1.7 + n * 3 };
        this.moves.push(hold);
      }
    });
    this.stuff = this._dress(mergeParts(parts, 'stuff'));
    this.root.add(this.stuff); this.stuff.updateMatrixWorld(true);
    this._light();
  }
  _light() {
    // 방 안을 들여다볼 때는 걷어 낸 지붕과 벽의 불빛도 함께 걷는다
    const list = (this.lights || []).filter((l) => (this.inside ? !l.shell : !l.room) && !(l.gate && this.open));
    (this.items || []).forEach(([k, x, z], i) => {
      if (!FURN[k].lamp || this.dark?.has(i)) return;
      const [wx, wz] = toWorld(x, z);
      list.push({ x: wx, y: PLOT.h + (floorAt(x, z) > 0.3 ? HOUSE.floor : 0) + (LAMP_Y[k] || 0.8), z: wz, s: Math.max(0.6, FURN[k].lamp) });
    });
    this.world.lights.setGroup('home', list);
  }

  // 텃밭. now: 서버 시각
  setBeds(beds, now) {
    const st = beds.map((b) => { if (!b) return '-0'; const g = grown(b, now); return b.k + (g >= 1 ? 2 : g > 0.3 ? 1 : 0) + (b.w && g < 1 ? 'w' : ''); }), key = st.join();
    if (key === this.bedKey) return;
    this.bedKey = key;
    if (this.garden) disposeMerged(this.garden);
    this.garden = this._dress(mergeParts(beds.map((b, i) => {
      const wet = st[i].endsWith('w'), n = +st[i].replace('w', '').slice(-1);
      return { e: bedGeo(b?.k, n, wet), m: placeAt(BEDS[i][0], 0, BEDS[i][1], 0) };
    }), 'garden'));
    this.root.add(this.garden); this.garden.updateMatrixWorld(true);
  }

  // 꾸미는 동안 손에 든 가구
  setLive(k) {
    if (this.live) { this.live.removeFromParent(); this.live = null; }
    if (!k) { if (this.mark) this.mark.visible = false; return; }
    this.live = this._dress(createFurniture(workKind(k, this.pots))); this.live.userData.k = k;
    this.root.add(this.live);
    if (!this.mark) {
      this.mark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false, fog: false }));
      this.mark.renderOrder = 2; this.root.add(this.mark);
    }
  }
  moveLive([k, x, z, r], ok, held) {
    const y = floorAt(x, z) > 0.3 ? HOUSE.floor : 0, f = FURN[k];
    this.live.position.set(x, y + (held ? 0.12 : 0), z); this.live.rotation.y = r * EIGHTH;
    this.mark.visible = true; this.mark.position.set(x, y + 0.05, z); this.mark.rotation.y = r * EIGHTH; this.mark.scale.set(f.w, 1, f.d);
    this.mark.material.color.set(ok ? '#7be08a' : '#ff6a5a');
  }

  // view: 'in' 이면 지붕을 걷고 카메라 쪽 벽을, 'yard' 이면 카메라를 가리는 대문을 감춘다. swing: 그네를 탄 사람이 흔드는 각 | null
  update(dt, camera, view, swings = null) {
    this.t += dt;
    const c = camera.position, d = Math.hypot(c.x - PLOT.x, c.z - PLOT.z);
    this.root.visible = d < this.world.viewDist + 30;
    if (!this.root.visible || !this.house) return;
    const inside = view === 'in', [lx, lz] = toLocal(c.x, c.z), W = this.house.walls;
    this.house.roof.visible = !inside;
    if (inside !== !!this.inside) { this.inside = inside; this._light(); }
    W.f.visible = !(inside && lz > HOUSE.z1); W.b.visible = !(inside && lz < HOUSE.z0);
    W.l.visible = !(inside && lx < -HOUSE.x); W.r.visible = !(inside && lx > HOUSE.x);
    const open = view === 'yard' && lz > PLOT.hd - 0.6;
    if (open !== !!this.open) { this.open = open; this.gate.visible = !open; this._light(); }
    const near = d < 75;
    if (near !== this.near) { this.near = near; this.root.traverse((o) => { if (o.userData.outline) o.visible = near; }); }
    if (d > 60) return;
    for (const h of this.moves) if (h.userData.o) {
      const { k, i, o, n, seed } = h.userData, t = this.t + seed;
      if (k === 'munpagi') waveFlag(o, t);
      else if (k === 'swing') o.rotation.x = swings?.i === i ? swings.a : Math.sin(t * 1.1) * 0.035;
      else if (k === 'k_ari') { if (h.userData.pet > 0) h.userData.pet -= dt; const w = h.userData.pet > 0 ? h.userData.pet * 0.32 : 0; o.rotation.x = Math.sin(t * (w ? 11 : 1.3)) * (0.03 + w); }
      else if (k === 'k_geumeum') { o.scale.set(1, 1 + Math.sin(t * 2.2) * 0.012, 1); o.rotation.y = Math.sin(t * 0.23) * 0.35; o.rotation.z = h.userData.pet > 0 ? Math.sin(t * 9) * 0.05 : 0; if (h.userData.pet > 0) h.userData.pet -= dt; }
      else {        // 잉어: 연못을 느긋하게 돈다
        const a = t * (0.32 + n * 0.07) * (n ? -1 : 1), rx = 1.05 - n * 0.35, rz = 0.72 - n * 0.2;
        o.position.set(Math.sin(a) * rx + 0.1, 0.055, Math.cos(a) * rz); o.rotation.y = Math.atan2(Math.cos(a) * rx, -Math.sin(a) * rz) + (n ? Math.PI : 0) + Math.sin(t * 5) * 0.16;
      }
    }
  }
}
