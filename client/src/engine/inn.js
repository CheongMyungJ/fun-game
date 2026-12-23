// 주막의 모습: 바깥에서는 집 한 채, 안에 들어가면 지붕과 카메라 쪽 벽을 걷어 방 안을 보여 준다. 자리는 shared/tavern.js
import * as THREE from 'three';
import { env } from '../models/util.js';
import { TAVERNS, INN, TABLES, TABLE, HEARTH, innLocal, innWorld } from '@shared/tavern.js';
import { innOuter, innPart, innFloorGroup, innStuffGroup, dishGroup } from '../models/inn.js';

const NEAR = 38, WARM = 22;           // 살림을 그리는 거리, 벽을 미리 나눠 짓는 거리
const FR = ['f', 'b', 'l', 'r'];

export class InnScene {
  constructor(world, root, { dress, extras }) {
    this.world = world; this.dress = dress; this.at = -1;
    this.list = TAVERNS.map((t) => {
      const g = new THREE.Group(), q = { t, g, walls: {}, lines: [], near: [], dishes: new Map(), glow: [], shell: [] };
      g.name = 'inn-' + t.id; g.position.set(t.x, t.y, t.z); g.rotation.y = t.rot;
      const add = (o, solid) => { g.add(o); g.updateMatrixWorld(true); return dress(o, solid); };
      try { q.outer = innOuter(t.look); q.lines.push(...add(q.outer)); q.floor = innFloorGroup(t.look); q.lines.push(...add(q.floor, true)); q.stuff = innStuffGroup(t.look); q.near = add(q.stuff, true); } catch (e) { console.error('주막 짓기 실패', t.id, e); }
      root.add(g); g.updateMatrixWorld(true); extras(q.outer);
      const find = (o, out) => o.traverse((m) => { if (m.userData.lamp) out.push(...world.lights.find(m, !!m.userData.window)); });
      find(q.outer, q.shell); for (const l of q.shell) l.i = 0.42;
      // 방 안: 상마다 놓인 작은 등잔은 어둡게, 화롯불과 등잔대가 방을 밝힌다
      const [hx, hz] = innWorld(t, ...HEARTH);
      q.glow = [{ x: hx, y: t.y + 1.1, z: hz, s: 1, i: 0.5, bare: true }];
      for (const [lx, lz] of [[-1.85, 2], [5.45, -0.35], [-5.55, -0.7], [1.9, -4.35], [-3.8, -4]]) { const [x, z] = innWorld(t, lx, lz); q.glow.push({ x, y: t.y + 1.75, z, s: 0.9, i: 0.4 }); }
      return q;
    });
  }
  lights() { for (const q of this.list) this._light(q); }
  _light(q) { this.world.lights.setGroup('inn' + q.t.i, this.at === q.t.i ? q.glow : [...q.shell, { ...q.glow[0], i: 0.4 }]); }

  // 들어가 있는 주막의 번호(-1 바깥)
  enter(i) {
    if (this.at === i) return;
    const was = this.list[this.at]; this.at = i;
    if (was) { was.outer.visible = true; for (const k in was.walls) was.walls[k].visible = false; this._light(was); }
    const q = this.list[i];
    if (q) { for (const k of FR) this._wall(q, k); this._light(q); }
  }
  _wall(q, k) {
    if (q.walls[k]) return;
    const o = q.walls[k] = innPart(q.t.look, k);
    q.g.add(o); q.g.updateMatrixWorld(true); q.lines.push(...this.dress(o)); o.visible = false;
  }
  // 상에 차려진 음식. on: 놓을까 치울까
  dish(i, tb, on) {
    const q = this.list[i], had = q.dishes.get(tb);
    if (on && !had) {
      const o = dishGroup(q.t.look), [x, z] = TABLES[tb];
      o.position.set(x, INN.floor + TABLE.h + 0.035, z); q.g.add(o); q.g.updateMatrixWorld(true); q.near.push(...this.dress(o, true)); q.dishes.set(tb, o);
    } else if (had) had.visible = on;
  }

  update(camera, me) {
    const c = camera.position, vd = this.world.viewDist, low = this.world.quality === 'low';
    let roof = null, rd = 90;
    for (const q of this.list) {
      const { t, g } = q, d = Math.hypot(me.x - t.x, me.z - t.z);
      if (d < rd) { rd = d; roof = t; }
      g.visible = d < vd + 25;
      if (!g.visible) continue;
      const inside = this.at === t.i;
      q.stuff.visible = d < NEAR; for (const o of q.dishes.values()) if (d > 60) o.visible = false;
      if (d < WARM && !inside) for (const k of FR) if (!q.walls[k]) { this._wall(q, k); break; }      // 한 프레임에 한 쪽씩
      if (inside) {
        const [lx, lz] = innLocal(t, c.x, c.z), W = q.walls;
        q.outer.visible = false;
        W.f.visible = lz <= INN.z1; W.b.visible = lz >= INN.z0; W.l.visible = lx >= -INN.x; W.r.visible = lx <= INN.x;
      }
      const line = !low && d < 46, fine = !low && d < 18;
      if (line !== q.line) { q.line = line; for (const o of q.lines) o.visible = line; }
      if (fine !== q.fine || q.near.length !== q.nearN) { q.fine = fine; q.nearN = q.near.length; for (const o of q.near) o.visible = fine; }
    }
    // 가장 가까운 주막의 지붕 아래에는 비와 눈이 닿지 않는다
    if (roof) { const [x, z] = innWorld(roof, 0, (INN.z0 + INN.porch) / 2); env.uRoofA.value.set(x, z, roof.c, roof.s); env.uRoofB.value.set(INN.x + 0.45, (INN.porch - INN.z0) / 2 + 0.2, roof.y + 2.9); }
  }
}
