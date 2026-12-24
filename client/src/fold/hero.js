// 그림 속의 나: 사람의 몸과 둔갑한 몸을 바꿔 끼고, 셈한 자리(stage.me)를 따라 움직인다
import * as THREE from 'three';
import { createCharacter } from '../models/character.js';
import { createForm } from '../models/monster.js';
import { whenMonster, monsterReady } from '../models/bank.js';
import { blob } from './kit.js';

export const TALL = { '': 1.6, beom: 1.3, yeo: 1, du: 1.5, su: 0.8 };
export class Hero {
  constructor(scene, me, { classId = 'swordsman', look = null, seed = 1, two = 0 } = {}, style = 0) {
    this.scene = scene; this.me = me; this.style = style; this.act = ''; this.cutN = 0; this.lamp = false; this.hold = 0;
    this.human = createCharacter({ classId, look, seed, two }); this.human.inWorld = true; this.human.setOutline?.(false); this.human.group.rotation.order = 'YXZ'; scene.add(this.human.group); this.model = this.human;
    this.shadow = blob(style === 2 ? '#04081a' : '#2a1a14', style === 1 ? 0.5 : 0.42); scene.add(this.shadow); this.pop = 1; this.form = '';
  }
  // 둔갑한 몸을 미리 빚어 둔다
  static ready(ids) { return Promise.all(ids.map((f) => (monsterReady('form:' + f) ? null : whenMonster('form:' + f)))); }
  wear(f) {
    if (f === this.form) return; const was = this.model;
    if (this.model !== this.human) { this.model.group.removeFromParent(); this.model.dispose?.(); }
    this.form = f; this.act = '';
    if (f) { this.human.stop?.(); this.human.group.removeFromParent(); this.model = createForm(f); this.model.inWorld = true; this.model.setOutline?.(false); this.model.group.rotation.order = 'YXZ'; this.scene.add(this.model.group); }
    else { this.model = this.human; this.scene.add(this.human.group); }
    this.model.group.position.copy(was.group.position); this.model.group.rotation.set(0, this.me.r, 0); this.base = this.model.group.scale.x; this.pop = 0;
  }
  // 이어지는 동작: 같은 것이면 그대로 둔다
  _keep(name) { if (this.act === name) return; this.act = name; if (name) this.human.play(name, 0.9, { loop: true }); else this.human.stop(); }
  cut() { this.hold = 0.36; this.act = '-'; this.human.play(this.cutN++ % 2 ? 'f_cut2' : 'f_cut1', 0.36); return this.cutN % 2 ? 1 : -1; }
  once(name, dur) { this.hold = dur; this.act = '-'; if (!this.form) this.human.play(name, dur); }
  hand(n = 'handR', out = new THREE.Vector3()) { const m = this.human; return m.bones[m.I[n]].getWorldPosition(out); }
  update(dt, st) {
    const me = this.me, m = this.model, g = m.group; g.position.set(me.x, me.y, me.z); g.rotation.set(0, me.r, 0);
    const v = Math.min(1, me.sp / me.gait.v); m.setMove(st.ride || st.over || st.down > 0 ? 0 : v); this.hold -= dt;
    if (this.form) { m.air = me.air && this.form === 'du' ? 1 : 0; m.vy = me.vy; m.wet = m.under = !!me.under; if (this.pop < 1) { this.pop = Math.min(1, this.pop + dt * 4); const k = 1 + Math.sin(this.pop * Math.PI) * 0.22 - (1 - this.pop) * 0.5; g.scale.setScalar((this.base || 1) * k); } if (this.form === 'beom' || this.form === 'yeo' || this.form === 'su') g.rotation.x = me.air && !me.under ? -Math.max(-0.5, Math.min(0.5, me.vy * 0.05)) : 0; }
    else if (this.hold <= 0) this._keep(st.ride ? 'f_ride' : me.seed > 0 && me.air ? 'f_puff' : me.air ? (me.vy > 1 ? 'f_jump' : 'f_fall') : this.lamp ? 'f_lamp' : st.carry ? 'f_carry' : '');
    g.visible = !(st.down > 0 && st.down < 0.55); m.update(dt);
    const s = this.shadow, y = this.floor ?? st.ground(me.x, me.z); s.visible = g.visible && y > -12; if (s.visible) { const h = Math.max(0, me.y - y); s.position.set(me.x, y + 0.03, me.z); s.scale.setScalar((this.form === 'beom' ? 1.1 : 0.62) * (1 + h * 0.07)); s.material.uniforms.uA.value = (this.style === 1 ? 0.55 : 0.46) / (1 + h * 0.12); }
  }
  dispose() { if (this.model !== this.human) this.model.dispose?.(); this.human.dispose?.(); }
}
