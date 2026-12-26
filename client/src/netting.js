// 풀벌레 잡기: 살금살금 다가가 채를 들고, 날개를 접는 틈에 휘두른다. 잡으면 손끝에 앉혀 들여다본다
import * as THREE from 'three';
import { BUGS, HUNTBUG, bugItem } from '@shared/bugs.js';
import { josa } from '@shared/josa.js';
import { net } from './net.js';
import { state } from './state.js';
import { bugBody, bugSize } from './models/bugs.js';
import { groundAt } from './engine/terrain.js';
import { playSparkle } from './combatfx.js';
import { BugHud } from './ui/bughud.js';
import { buzz } from './impact.js';

const _v = new THREE.Vector3(), _q = new THREE.Vector3(), RANK = ['', '귀한 풀벌레', '전설의 풀벌레'];
const WHY = { early: '날개를 펴고 있을 때 휘둘러 놓쳤습니다.', late: '머뭇거리는 사이 날아갔습니다.', move: '발소리에 놀라 날아갔습니다.' };

export class Netting {
  constructor(game) {
    this.g = game; this.S = null; this.held = null; this.near = false;      // near: 놀랄 만큼 가까이에 벌레가 있다
    this.seen = new Set(); this.tipAt = 0;
    this.hud = new BugHud(game.hud.el, this);
    net.on('bug', (m) => this._on(m));
  }
  get on() { return !!this.S; }
  clear() { this._off(); this._drop(); this.seen.clear(); }
  _off() { const S = this.S; this.S = null; this.hud.close(); this.g.cam.look = S?.look ? null : this.g.cam.look; if (S) this.g.player._itKey = null; }
  _drop() { const H = this.held; if (!H) return; this.held = null; H.b.root.parent?.removeFromParent(); H.box.removeFromParent(); H.b.dispose(); if (H.cam) this.g.cam.talk(null); }

  _on(m) {
    const g = this.g, me = g.player.ent; if (!me) return;
    if (m.s === 'net') {
      const e = g.ents.get(m.id); if (!e) return; this._drop();
      if (state.auto) g.player.setAuto(false);
      this.S = { e, k: m.k, wins: m.wins, t0: performance.now(), done: false }; e.model.net?.(m.wins, this.S.t0);
      me.r = Math.atan2(e.x - me.x, e.z - me.z); me.model.play('netUp', 600, { loop: true }); g.sfx.play('gust');
      this.S.look = g.cam.look = { yaw: me.r + Math.PI + 0.42, pitch: 0.3, x: (me.x + e.x) / 2, z: (me.z + e.z) / 2, dist: 4.6 }; this.hud.open(m.k); g.player._itKey = null; return;
    }
    const S = this.S; if (!S) return;
    if (m.s === 'miss') { this._off(); if (!S.done) me.model.stop(); else g.ents.schedule?.(me, 0.35, () => { if (!this.on && !this.held) me.model.stop(); }); g.sfx.play('fail'); if (WHY[m.why]) g.hud.toast(WHY[m.why], 'warn'); return; }
    // 잡았다
    const K = BUGS[m.k], p = S.at || _v.set(S.e.x, S.e.y + 0.8, S.e.z).clone(); this._off();
    playSparkle(g, p.x, p.y, p.z, K.glow || K.c[1]); buzz([20, 30, 50], true); g.sfx.play(m.rank === 2 ? 'levelup' : m.rank || m.first ? 'quest' : 'ok'); if (m.rank === 2) { g.sfx.play('chime'); g.fx.pillar(p.x, p.z, { color: K.glow || '#ffd76a', rad: 1.1, height: 7, life: 1.4 }); }
    g.angler.hud.card({ item: bugItem(m.k), n: m.n, cm: m.cm, rank: m.rank, first: m.first, rec: m.rec, tag: m.rank === 2 ? RANK[2] : m.first ? '' : m.rec ? '' : m.rank ? RANK[1] : '' });
    const grand = m.rank || m.first || m.rec;
    g.ents.later(0.42, () => {
      if (!g.player.ent || this.on || g.player.inputMoving || g.player.action) return; const ent = g.player.ent, b = bugBody(m.k), box = new THREE.Group(); box.add(b.root); b.root.scale.setScalar(bugSize(m.k) * 0.56); g.ents.scene.add(box);
      this.held = { b, box, t: 0, dur: grand ? 2.8 : 1.5, form: K.form }; ent.model.play('bugHold', this.held.dur + 0.1);
      if (grand && !document.querySelector('.panel-root .panel')) { const y = Math.max(groundAt(ent.x, ent.z), 0); this.held.cam = true; g.cam.talk({ x: ent.x, y: y + 1.3, z: ent.z, yaw: ent.r + Math.PI + 0.3, pitch: 0.04, dist: 2.9, fov: 36 }); }
    });
  }

  // 휘두르기. 서버가 셈하도록 채를 든 뒤 흐른 시간을 보낸다
  swing() {
    const S = this.S, g = this.g; if (!S || S.done) return; S.done = true;
    const k = Math.round(performance.now() - S.t0); net.send({ t: 'bug', a: 'swing', k });
    g.player.ent.model.play('netSwing', 0.5); g.sfx.play('gust'); buzz(20, true); this.hud.swung(S.wins.some(([a, b]) => k >= a - 30 && k <= b + HUNTBUG.lag / 2)); S.end = S.t0 + k + 2500;
  }
  quit() { if (!this.S) return; net.send({ t: 'bug', a: 'quit' }); this.S.e.model.net?.(null, 0); this._off(); this.g.player.ent?.model.stop(); }

  update(dt) {
    const g = this.g, S = this.S, me = g.player.ent; this.near = false; if (!me) return;
    if (S) {
      if (!g.ents.get(S.e.id) && !S.done || performance.now() > (S.end || S.t0 + 20000)) { this._off(); me.model.stop(); return; }
      if (S.e.model.point) { S.at = S.e.model.point(S.at || new THREE.Vector3()); this.hud.update(performance.now() - S.t0, S.wins, _q.copy(S.at).project(g.world.camera)); }
      return;
    }
    const H = this.held;
    if (H) {
      H.t += dt; if (H.t > H.dur || (g.player.inputMoving && H.t > 0.3) || g.player.action || g.player.dodge) { if (H.t <= H.dur) me.model.stop(); this._drop(); return; }
      me.model.getAnchor('handR').getWorldPosition(_v); const u = Math.min(1, H.t / 0.25), fine = H.form === 'butterfly';
      H.box.position.set(_v.x + Math.sin(me.r) * 0.03, _v.y + 0.12, _v.z + Math.cos(me.r) * 0.03); H.box.scale.setScalar(u); H.box.rotation.y = me.r + 0.9 + Math.sin(H.t * 0.8) * 0.2; H.b.root.rotation.x = -0.18;
      H.b.pose(fine ? 0.45 + 0.45 * Math.sin(H.t * 3.2) : H.t % 1.4 < 0.35 ? 0.8 : 0, H.t, fine ? 0 : H.t % 1.4 < 0.35 ? 1 : 0); return;
    }
    // 가까이 나타난 풀벌레를 알려 준다
    if (state.auto || state.run || state.me?.dead) return;
    for (const e of g.ents.props) {
      const k = e.model?.bug; if (!k || !e.usable) continue; const d = Math.hypot(e.x - me.x, e.z - me.z); if (d < HUNTBUG.sense + 1) this.near = true;
      if (!this.seen.has(e.id)) { if (this.seen.size > 200) this.seen.clear(); this.seen.add(e.id); if (BUGS[k].rank) { g.hud.toast(BUGS[k].rank === 2 ? `전설의 풀벌레 ${josa(BUGS[k].name, '이')} 가까이 있습니다!` : `귀한 풀벌레 ${josa(BUGS[k].name, '이')} 가까이 있습니다.`, 'good'); g.sfx.play('chime'); } }
      if (d < HUNTBUG.sense + 2 && performance.now() > this.tipAt && (state.life?.bug?.lv || 1) < 4) { this.tipAt = performance.now() + 60000; g.hud.tip('풀벌레', '뛰어가면 놀라 날아갑니다. 막대를 끝까지 밀지 않으면 살금살금 걷습니다. 다가가서 ‘잡기’를 누르세요.', 6500); }
    }
  }
}
