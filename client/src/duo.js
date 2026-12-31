// 합동기의 화면: 동료나 길들인 요괴가 재주를 부리면 기술 단추에 고리가 조여 온다. 고리가 꼭 맞는 순간 기술을 쓰면 '한마음'.
//   규칙은 server/game/duo.js, 자료는 shared/duo.js. 써 본 합동기는 동료 창의 '합동기'에 모인다
import { DUO, DUOS, DUO_FX } from '@shared/duo.js';
import { lookString } from '@shared/looks.js';
import { state } from './state.js';
import { net } from './net.js';
import { h } from './ui/dom.js';
import { playerPic, petPic } from './ui/portrait.js';
import { matePic } from './ui/p_mates.js';
import { buzz } from './impact.js';
import './ui/duo.css';

const hypot = Math.hypot;
const HOW = { line: 'slashDown', rain: 'castUp', cross: 'crossSlash', mill: 'spin', seal: 'castFwd', dance: 'spin', bloom: 'castUp' };

export class Duo {
  constructor(game) { this.game = game; this.win = null; this.dances = []; net.on('duo', (m) => this[m.s === 'open' ? '_open' : m.s === 'fire' ? '_fire' : '_did'](m)); }
  clear() { this._shut(); this.dances.length = 0; }
  _shut() { if (!this.win) return; for (const el of this.win.els) el.remove(); this.box?.classList.remove('duo'); this.win = null; }

  // 틈이 열렸다: 기술 단추마다 고리가 조여 들고, 짝의 얼굴이 뜬다
  _open(m) {
    const g = this.game, D = DUOS[m.k], e = g.ents.get(m.by), me = g.ents.me; if (!D || !me) return; this._shut();
    const box = this.box = g.hud.q('.hud-actions'), els = []; box.classList.add('duo'); box.style.setProperty('--dc', D.c);
    const ring = (b) => { const u = document.createElement('u'); u.className = 'du-ring'; b.appendChild(u); els.push(u); u.animate([{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'scale(1.55)', opacity: 0.9, offset: 0.12 }, { transform: 'scale(1)', opacity: 1 }], { duration: m.beat * 1000, fill: 'forwards', easing: 'linear' }); };
    for (const b of box.querySelectorAll('.act.skill:not(.locked):not(.cooling), .act.ult:not(.locked)')) if (b.offsetWidth) ring(b);
    const chip = h('div', { class: 'du-chip' }, h('i', null, D.mate ? matePic(D.mate) : petPic(e?.pet || state.pets.on, e?.hue || 0)), h('span', null, h('b', null, D.name), h('small', null, '기술을 이으세요!'))); g.hud.el.appendChild(chip); els.push(chip);
    this.win = { k: m.k, at: performance.now(), t: 0, beat: m.beat, sec: m.sec, els, chip, hit: false };
    if (e) { g.fx.ring(e.x, e.z, { rad: 2.2, color: D.c, life: 0.6 }); g.fx.glints(e.x, e.y + 1.2, e.z, { color: D.c, n: 10, rad: 0.5, life: 0.8, rise: 1.8 }); }
    g.sfx.play('chime', { gain: 0.45 });
  }
  update() {
    const w = this.win; if (w) {
      w.t = (performance.now() - w.at) / 1000;      // 화면이 느려도 고리와 어긋나지 않게 진짜 시간으로 센다
      if (!w.hit && w.t >= w.beat - 0.05) { w.hit = true; for (const u of w.els) u.classList.add('now'); if (!state.auto) { this.game.sfx.play('ink', { gain: 0.6 }); buzz(18); } }
      if (w.hit && !w.late && w.t > w.beat + DUO.slip) { w.late = true; for (const u of w.els) { u.classList.remove('now'); u.classList.add('late'); } }
      if (w.t > w.sec) this._shut();
    }
  }
  _did(m) {
    const g = this.game, D = DUOS[m.k];
    if (m.fresh) { g.hud.sysLine(`새 합동기 ‘${D.name}’! 동료 창의 합동기 도감에 적었습니다. 엽전 +${DUO.first}`); setTimeout(() => g.hud.toast(`새 합동기 ‘${D.name}’ · 엽전 +${DUO.first}`, 'good'), 1200); }
  }

  _fire(m) {
    const g = this.game, D = DUOS[m.k], me = g.ents.get(m.id), by = g.ents.get(m.by), mine = !!me?.isMe; if (!D || !me) return;
    if (mine) { this._shut(); this._cut(D, by, m.p); g.cam.punch(5); g.slow(0.22, 0.4); buzz(m.p ? [30, 30, 50] : 30, true); g.sfx.play(m.p ? 'seal4' : 'ult', { gain: 0.9 }); }
    const cam = g.ents.me; if (!cam || hypot(m.x - cam.x, m.z - cam.z) > 45) return;
    if (by && !by.dead) { const foe = m.g && g.ents.get(m.g); by.r = by.tr = foe ? Math.atan2(foe.x - by.x, foe.z - by.z) : m.r; if (by.pet) { by.model.play?.('windup', 0.2, { attack: 0 }); g.ents.schedule(by, 0.2, () => by.model.play?.('strike', 0.35, { attack: 0 })); } else by.model.play?.(HOW[D.fx], 0.7); by.busyT = g.ents.clock + 0.8; }
    link(g, me, by, D.c); FXS[D.fx](g, m, D, me, by, mine); (SPICE[D.mate || 'pet'] || (() => {}))(g, m, D, me, by);
    if (D.heal) g.ents.later(0.5, () => { if (me.group) { g.fx.ring(me.x, me.z, { rad: 9, color: '#8dffa0', life: 0.7, width: 0.5 }); g.fx.glints(me.x, me.y + 1, me.z, { color: '#8dffa0', n: 14, rad: 2.4, life: 0.9, rise: 1.6 }); } });
  }
  // 두 얼굴이 마주 스치고 합동기 이름이 뜬다
  _cut(D, by, fine) {
    const hud = this.game.hud, el = hud.q('.hud-cut'), me = state.me; clearTimeout(hud._cutT);
    el.replaceChildren(h('div', { class: 'du-cut' + (fine ? ' fine' : state.auto ? ' lite' : '') + (D.name.length > 5 ? ' long' : ''), style: { '--c': D.c } }, h('i'), h('u', { class: 'l' }, playerPic(me.classId, lookString(state.eq, state.dress, state.face), me.name)), h('u', { class: 'r' }, D.mate ? matePic(D.mate) : petPic(by?.pet || state.pets.on, by?.hue || 0)), h('span', null, D.name, fine ? h('em', null, '한마음') : null)));
    hud._cutT = setTimeout(() => { el.innerHTML = ''; }, 1250);
  }
}

// 두 사람을 잇는 빛
function link(g, a, b, c) { if (!b) return; const y = b.y + (b.height || 1.6) * 0.6; g.fx.arcBolt(b.x, y, b.z, a.x, a.y + 1.1, a.z, { color: c, width: 0.2, jitter: 0.35, life: 0.3 }); g.fx.aura(b.x, b.y, b.z, { color: c, dur: 0.8, rad: 0.7 }); g.fx.aura(a.x, a.y, a.z, { color: c, dur: 0.8, rad: 0.8 }); g.fx.sigil(a.x, a.z, { rad: 2.6, color: c, life: 0.8 }); }

// ---------------------------------------------------------------- 큰 기술의 꼴
const at = (g, F, i, fn) => g.ents.later(Math.max(0, F.hits[i][0] - 0.04), fn);
const FXS = {
  line(g, m, D, me, by, mine) {
    const F = DUO_FX.line, { fx } = g, sx = Math.sin(m.r), sz = Math.cos(m.r), y = me.y; fx.charge(m.x + sx, y + 1.1, m.z + sz, F.hits[0][0], { color: D.c, rad: 1.6 });
    at(g, F, 0, () => {
      for (const o of [-1.1, 0, 1.1]) fx.projectile({ x: m.x + sz * o, y: y + 0.95, z: m.z - sx * o, yaw: m.r, speed: 46, range: F.len, rad: 1.2, kind: 'crescent', color: D.c, core: '#ffffff', pierce: true, big: true });
      fx.thrust(m.x, y + 1, m.z, m.r, { len: F.len, width: 1.7, color: D.c, life: 0.34 });
      for (let i = 1; i < 7; i++) g.ents.later(i * 0.035, () => { const d = i * 2; fx.crack(m.x + sx * d, m.z + sz * d, { rad: 1.5, color: D.c, life: 1 }); fx.dust(m.x + sx * d, y, m.z + sz * d, { n: 4, size: 0.7, speed: 3, ring: 1 }); fx.pillar(m.x + sx * d, m.z + sz * d, { color: D.c, rad: 0.7, height: 4.5, life: 0.4 }); });
      if (mine) g.cam.addShake(0.3); g.sfx.play('swingBig'); g.sfx.play('boom', { gain: 0.5 });
    });
  },
  rain(g, m, D, me, by, mine) {
    const F = DUO_FX.rain, { fx } = g; fx.sigil(m.x, m.z, { rad: F.rad, color: D.c, life: 1.9 }); fx.telegraph?.('circle', m.x, m.z, 0, 0.3, D.c, 0.4); fx.rain(m.x, m.z, F.rad, 1.5, D.c);
    F.hits.forEach((_, i) => at(g, F, i, () => { const a = i * 2.4, d = F.rad * (0.2 + (i % 3) * 0.28), x = m.x + Math.sin(a) * d, z = m.z + Math.cos(a) * d; fx.pillar(x, z, { color: D.c, rad: 0.8, height: 9, life: 0.35 }); fx.burst(x, me.y + 0.4, z, { rad: 1, color: D.c, smoke: false }); fx.ring(x, z, { rad: 2.4, color: D.c, life: 0.3 }); fx.shards(x, me.y + 0.4, z, { color: D.c, n: 6, speed: 6, life: 0.5 }); if (mine) g.cam.addShake(0.07); g.sfx.play(i % 2 ? 'thok' : 'thud', { gain: 0.7 }); }));
  },
  cross(g, m, D, me, by, mine) {
    const { fx } = g, F = DUO_FX.cross, y = me.y; [1, -1].forEach((s, i) => at(g, F, i, () => { const r = m.r + s * 0.75, sx = Math.sin(r), sz = Math.cos(r); fx.thrust(m.x - sx * 5, y + 1.1, m.z - sz * 5, r, { len: 10, width: 1.1, color: D.c, life: 0.3 }); fx.slash(m.x - sx, y + 1, m.z - sz, r, { range: 3.8, angle: 170, tilt: s * 0.5, color: D.c, life: 0.3, width: 0.8 }); fx.speedLines(m.x - sx * 4, y + 1, m.z - sz * 4, sx, sz, { n: 10, color: D.c, life: 0.3 }); fx.shards(m.x, y + 1, m.z, { color: D.c, n: 12, speed: 8, life: 0.6 }); if (i) { fx.ring(m.x, m.z, { rad: F.rad, color: D.c, life: 0.4 }); fx.flash(m.x, y + 1.1, m.z, { color: D.c, size: 4 }); } if (mine) g.cam.addShake(0.12 + i * 0.12); g.sfx.play('swingBig'); }));
  },
  mill(g, m, D, me, by, mine) {
    const { fx } = g, F = DUO_FX.mill, y = me.y; fx.sigil(m.x, m.z, { rad: F.rad, color: D.c, life: 1.5 });
    F.hits.forEach((_, i) => at(g, F, i, () => { const last = i === F.hits.length - 1; for (const k of [0.45, 0.75, 1]) fx.spin(m.x, y + 0.4 + k * 0.5, m.z, { rad: F.rad * k, color: D.c, life: 0.32, yaw: i * 1.7 + k * 2, tilt: (k - 0.7) * 0.4, height: 0.9 }); fx.dust(m.x, y, m.z, { n: 9, size: 0.8, speed: 3, ring: F.rad * 0.7 }); if (last) { fx.crack(m.x, m.z, { rad: F.rad * 0.7, color: D.c, life: 1.8 }); fx.burst(m.x, y + 0.6, m.z, { rad: 2.6, color: D.c }); fx.ring(m.x, m.z, { rad: F.rad, color: D.c, life: 0.5 }); g.sfx.play('boom', { gain: 0.8 }); } else g.sfx.play('swing'); if (mine) g.cam.addShake(last ? 0.32 : 0.07); }));
  },
  seal(g, m, D, me, by, mine) {
    const { fx } = g, F = DUO_FX.seal, y = me.y; fx.sigil(m.x, m.z, { rad: F.rad, color: D.c, life: 2 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.ents.later(i * 0.05, () => fx.arcBolt(m.x + Math.sin(a) * F.rad, y + 0.2, m.z + Math.cos(a) * F.rad, m.x + Math.sin(a + 2.09) * F.rad, y + 0.2, m.z + Math.cos(a + 2.09) * F.rad, { color: D.c, width: 0.3, jitter: 0.25, life: 0.5 })); }
    at(g, F, 0, () => { fx.lightning(m.x, m.z, { color: D.c, rad: F.rad }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; fx.pillar(m.x + Math.sin(a) * F.rad * 0.85, m.z + Math.cos(a) * F.rad * 0.85, { color: D.c, rad: 0.5, height: 5, life: 1.7 }); } fx.crack(m.x, m.z, { rad: F.rad * 0.8, color: D.c, life: 1.8 }); fx.ring(m.x, m.z, { rad: F.rad, color: D.c, life: 0.5 }); if (mine) g.cam.addShake(0.34); g.sfx.play('thunder', { gain: 0.8 }); });
  },
  dance(g, m, D, me, by, mine) {
    const { fx } = g, F = DUO_FX.dance; if (mine) me.model.play?.('spin', 1.25, { loop: true });
    F.hits.forEach((_, i) => at(g, F, i, () => { if (!me.group || me.dead) return; const last = i === F.hits.length - 1, a = m.r + i * 1.15; fx.slash(me.x, me.y + 1, me.z, a, { range: F.rad, angle: 200, tilt: (i % 2 ? 1 : -1) * (0.25 + i * 0.05), color: D.c, life: 0.28, width: 0.8, flip: !!(i % 2) }); fx.spin(me.x, me.y + 0.9, me.z, { rad: F.rad * (0.6 + i * 0.06), color: D.c, life: 0.26, yaw: a, follow: me }); fx.shards(me.x + Math.sin(a) * 2.4, me.y + 1.2, me.z + Math.cos(a) * 2.4, { color: D.c, color2: '#ffffff', n: 6, speed: 4, gravity: 3, life: 0.7 }); if (last) { fx.ring(me.x, me.z, { rad: F.rad + 1, color: D.c, life: 0.5 }); fx.flash(me.x, me.y + 1.1, me.z, { color: D.c, size: 5 }); fx.dust(me.x, me.y, me.z, { n: 12, speed: 4, size: 0.7, ring: 2 }); } if (mine) g.cam.addShake(last ? 0.28 : 0.06); g.sfx.play(last ? 'swingBig' : 'swing', { rate: 1 + i * 0.05 }); }));
  },
  bloom(g, m, D, me, by, mine) {
    const { fx } = g, F = DUO_FX.bloom; fx.charge(me.x, me.y + 1.2, me.z, 0.45, { color: D.c, rad: 2.4 });
    F.hits.forEach((_, i) => at(g, F, i, () => { if (!me.group) return; const R = F.rad * (i ? 1 : 0.72); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + i * 0.39; fx.thrust(me.x, me.y + 0.5 + i * 0.5, me.z, a, { len: R, width: 1.5, color: D.c, life: 0.45, pitch: i ? 0.1 : 0.32 }); fx.flames(me.x + Math.sin(a) * R * 0.8, me.y + 0.5, me.z + Math.cos(a) * R * 0.8, { n: 4, rad: 0.5, size: 0.9, color: D.c, core: '#ffffff', life: 0.5 }); } fx.sigil(me.x, me.z, { rad: R, color: D.c, life: 0.9 }); fx.ring(me.x, me.z, { rad: R, color: D.c, life: 0.45 }); fx.shards(me.x, me.y + 1.6, me.z, { color: D.c, color2: '#ffffff', n: 18, speed: 6, gravity: 2.5, life: 1.1, size: 0.26 }); if (mine) g.cam.addShake(0.2); g.sfx.play(i ? 'boom' : 'gust', { gain: 0.8 }); }));
  },
};
// 짝마다 섞이는 맛: 솔이의 화살, 바우의 돌가루, 여울의 물빛 등불, 그믐의 먹빛, 아리의 방울과 오방색, 요괴의 발자국
const SPICE = {
  sol(g, m, D, me, by) { if (by) for (let i = 0; i < 5; i++) g.ents.later(0.06 + i * 0.05, () => g.fx.projectile({ x: by.x, y: by.y + 1.5, z: by.z, yaw: Math.atan2(m.x - by.x, m.z - by.z) + (i - 2) * 0.07 || by.r, speed: 44, range: 14, rad: 0.5, kind: 'arrow', color: D.c, core: '#ffffff', pierce: true })); },
  bawu(g, m, D, me, by) { const p = by || me; g.ents.later(0.2, () => { g.fx.crack(p.x, p.z, { rad: 3, color: D.c, life: 1.6 }); g.fx.shards(p.x, p.y + 0.3, p.z, { color: '#b8a58a', color2: '#e8dcc0', n: 16, speed: 8, size: 0.34, gravity: 18, life: 0.9 }); }); },
  yeoul(g, m, D, me) { for (let i = 0; i < 6; i++) g.ents.later(0.1 + i * 0.12, () => { const a = i * 1.05; g.fx.flash(me.x + Math.sin(a) * 3, me.y + 0.8 + i * 0.35, me.z + Math.cos(a) * 3, { color: '#fff0b8', size: 1.1, life: 0.5 }); g.fx.splash(me.x + Math.sin(a) * 2.6, me.z + Math.cos(a) * 2.6, { size: 0.9 }); }); },
  geumeum(g, m, D, me) { g.fx.smoke(m.x, me.y + 0.8, m.z, { color: '#3a3052', n: 16, life: 0.9, size: 1.3 }); g.ents.later(0.35, () => g.fx.puffs(m.x, me.y + 0.5, m.z, { color: '#241c3a', color2: '#6a58a8', n: 12, speed: 4, size: 1.1, life: 0.8, rad: 1.6 })); },
  ari(g, m, D, me) { const C5 = ['#ff5a5a', '#ffd84a', '#5ad08a', '#5aa8ff', '#ffffff']; C5.forEach((c, i) => g.ents.later(0.08 + i * 0.13, () => { const a = i / 5 * 6.283; g.fx.pillar(me.x + Math.sin(a) * 4, me.z + Math.cos(a) * 4, { color: c, rad: 0.45, height: 6, life: 1.1 }); g.sfx.play('mbell', { gain: 0.35, rate: 1 + i * 0.09 }); })); },
  pet(g, m, D, me, by) { if (!by) return; for (let i = 0; i < 8; i++) g.ents.later(i * 0.05, () => { const k = i / 7, x = by.x + (m.x - by.x) * k, z = by.z + (m.z - by.z) * k; g.fx.flash(x, me.y + 0.15, z, { color: D.c, size: 0.7, life: 0.5 }); g.fx.glints(x, me.y + 0.4, z, { color: D.c, n: 3, rad: 0.3, life: 0.7 }); }); },
};
