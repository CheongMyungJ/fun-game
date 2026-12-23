// 감정 표현: 내 몸짓을 보내고 남의 몸짓을 보여 준다. 머리 위의 표시, 동료의 따라 하기, 마을 사람의 화답도 여기서 한다.
import * as THREE from 'three';
import { EMOTE, isDance } from '@shared/emotes.js';
import { state, events, serverNow } from './state.js';
import { net } from './net.js';
import { angleDiff } from '@shared/noise.js';

const _v = new THREE.Vector3();
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const svg = (d, c) => `<svg viewBox="0 0 24 24" fill="${c}" stroke="#2a1c30" stroke-width="1.4" stroke-linejoin="round">${d}</svg>`;
// 머리 위로 떠오르는 표시. every: 다음 것까지의 시간(초)
const MARKS = {
  heart: { every: 0.45, html: () => svg('<path d="M12 20S3.5 14.6 3.5 8.9A4.6 4.6 0 0 1 12 6.4a4.6 4.6 0 0 1 8.5 2.5C20.5 14.6 12 20 12 20z"/>', pick(['#ff6f91', '#ff8fab', '#ff5a7d'])) },
  note: { every: 0.7, html: () => svg('<path d="M9 5.5 19 3v11.2a3 2.4 0 1 1-1.9-2.2V7.2L10.9 8.7v8.5a3 2.4 0 1 1-1.9-2.2z"/>', pick(['#ffd45e', '#8fe0c0', '#9cc4ff', '#ff9fb4'])) },
  tear: { every: 0.32, cls: 'fall', html: () => svg('<path d="M12 3s6 7.2 6 11.4A6 6 0 0 1 6 14.4C6 10.2 12 3 12 3z"/>', '#7cc8ff') },
  z: { every: 1.1, html: () => svg('<path d="M6 5h12v2.6L10.2 16H18v3H6v-2.6L13.6 8H6z"/>', '#cfe0ff') },
  huff: { every: 0.55, html: () => svg('<path d="M7 17.5a4 4 0 0 1-.4-8A5 5 0 0 1 16 8a4.3 4.3 0 0 1 1.4 9.5z"/>', '#f4f4f8') },
  ha: { every: 0.5, html: () => '<b>하</b>' },
};
// 동료는 따라 하거나 달랜다
const MATE = { cry: 'shrug', deepbow: 'bow', point: 'wow', angry: 'shrug' };

export class Emotes {
  constructor(game) {
    this.game = game; this.live = new Map(); this.jobs = []; this.t = 0; this.saidAt = new Map();
    net.on('emo', (m) => { const e = game.ents.get(m.id); if (e) this.show(e, m.k); });
  }
  // 내 몸짓
  mine(k) {
    const g = this.game, me = g.ents.me, e = EMOTE[k];
    if (!e || !me || state.me.dead) return false;
    const why = me.horse ? '말에서 내려야 할 수 있습니다.' : g.inn.sit ? '자리에서 일어나야 할 수 있습니다.' : g.angler.S || g.player.gather || g.player.action ? '하던 일을 마치고 해 보세요.' : '';
    if (why) { g.hud.toast(why); return false; }
    if (me.model.emoting === k && e.loop) { this.stop(me); net.send({ t: 'emo', k: '' }); return true; }
    if (state.auto) g.player.setAuto(false);
    g.nav.stop(); g.player.halt?.();
    if (!this.show(me, k)) return false;
    net.send({ t: 'emo', k });
    this._answer(me, e);
    return true;
  }
  show(ent, k) {
    if (!k) { this.stop(ent); return false; }
    const m = ent.model;
    if (!m?.emote || ent.horse || !m.emote(k, serverNow() / 1000)) return false;
    this.live.set(ent, { k, at: 0.35 });
    // 함께 다니는 동료: 조금 뒤에 따라 한다
    if (ent.kind === 'p') for (const a of this.game.ents.map.values()) {
      if (!a.mate || a.own !== ent.id || a.dead || a.horse || Math.hypot(a.x - ent.x, a.z - ent.z) > 9) continue;
      this.jobs.push({ t: 0.45 + Math.random() * 0.4, fn: () => { if (a.dead || !a.model?.emote || a.model.moveTarget > 0) return; if (this.show(a, MATE[k] || k)) this.live.get(a).lead = EMOTE[k].loop ? ent : null; } });
    }
    return true;
  }
  stop(ent) { if (ent.model?.emoting) ent.model.stop(); this.live.delete(ent); }

  // 가장 가까운 마을 사람이 되받는다
  _answer(me, e) {
    if (!e.npc) return;
    const g = this.game, near = [];
    for (const n of g.ents.map.values()) if (n.kind === 'npc' && n.model?.group.visible) near.push([Math.hypot(n.x - me.x, n.z - me.z), n.model, n, (t) => g.ents.say(n, t)]);
    for (const a of g.townlife.people?.() || []) near.push([Math.hypot(a.x - me.x, a.z - me.z), a.model, a, (t) => g.townlife.tell(a, t)]);
    near.sort((a, b) => a[0] - b[0]);
    const dance = isDance(e.id);
    for (const [d, model, who, say] of near.slice(0, dance ? 4 : 1)) {
      if (d > (dance ? 10 : 7)) break;
      const quiet = this.t - (this.saidAt.get(who) ?? -99) < 5;
      this.jobs.push({ t: 0.7 + Math.random() * (dance ? 1.6 : 0.4), fn: () => {
        const r = e.npc[0];
        if (!model.action) { if (model.emote && !model._grips && EMOTE[r] && Math.abs(angleDiff(Math.atan2(me.x - who.x, me.z - who.z), who.r ?? model.group.rotation.y)) < 2) { if (model.emote(r, serverNow() / 1000) && EMOTE[r].loop) this.jobs.push({ t: 5, fn: () => model.emoting && model.stop() }); } else model.play?.('nod', 1.6); }
        if (!quiet) { this.saidAt.set(who, this.t); say(pick(e.npc[1])); }
      } });
    }
  }

  update(dt) {
    this.t += dt;
    if (this.jobs.length) { for (const j of this.jobs) j.t -= dt; const due = this.jobs.filter((j) => j.t <= 0); if (due.length) { this.jobs = this.jobs.filter((j) => j.t > 0); for (const j of due) j.fn(); } }
    const g = this.game, me = g.ents.me;
    for (const [ent, L] of this.live) {
      const m = ent.model;
      if (!m || m.emoting !== L.k) { if (ent.isMe && EMOTE[L.k]?.loop) events.emit('emote', ''); this.live.delete(ent); continue; }
      if (L.lead && (L.lead.model?.emoting !== L.k || !g.ents.map.has(L.lead.id))) { this.stop(ent); continue; }
      const mark = MARKS[EMOTE[L.k].say];
      if (!mark || (L.at -= dt) > 0) continue;
      L.at = mark.every * (0.8 + Math.random() * 0.4);
      if (me && Math.hypot(ent.x - me.x, ent.z - me.z) < 26 && m.group.visible) this._float(m, mark);
    }
  }
  _float(model, mark) {
    model.headCenter(_v); _v.y += mark.cls === 'fall' ? 0.02 : 0.24; _v.project(this.game.world.camera);
    if (_v.z > 1 || Math.abs(_v.x) > 1.1 || this.game.photo?.on) return;
    const el = document.createElement('i'); el.className = 'emo-mark ' + (mark.cls || ''); el.innerHTML = mark.html();
    el.style.left = ((_v.x * 0.5 + 0.5) * 100 + (Math.random() - 0.5) * 3).toFixed(2) + '%'; el.style.top = ((0.5 - _v.y * 0.5) * 100).toFixed(2) + '%';
    el.style.setProperty('--dx', ((Math.random() - 0.5) * 44).toFixed(0) + 'px');
    this.game.ents.platesEl.appendChild(el); setTimeout(() => el.remove(), 1500);
  }
  clear() { this.live.clear(); this.jobs.length = 0; }
}
