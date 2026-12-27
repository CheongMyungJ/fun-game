// 산군의 하루를 게임에 잇는다: 산신당 앞의 단추, 그림 속으로 들고 나는 연출, 한 프레임의 차례, 서버와 주고받기.
//   { t:'tg', a:'in', n } → 's:in' → 무대가 다 서면 'go' → 자리마다 'mark' → 끝내면 'end'. 무대는 stage.js, 이야기는 days.js, 글과 단추는 hud.js
import { SG, DAYS } from '@shared/sangun.js';
import { DAY_LENGTH } from '@shared/constants.js';
import { areaAt } from '@shared/world.js';
import { state, events } from '../state.js';
import { net } from '../net.js';
import { h } from '../ui/dom.js';
import { closePanels, isPanelOpen } from '../ui/panels.js';
import { warmMonsters, monsterReady } from '../models/bank.js';
import { groundAt } from '../engine/terrain.js';
import { nearShrine, setTale } from './shrine.js';
import { tigerArt } from './art.js';
import { TgHud } from './hud.js';

const NEED = [['tale:doe', 'tale:fawn', 'tale:stag', 'boar'], ['dog:yellow'], ['wolf'], ['tale:fawn'], ['tale:cub'], [], ['shadowtiger', 'heukho', 'wolf']];
const frame = () => new Promise((r) => requestAnimationFrame(() => r())), sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Sangun {
  constructor(game) {
    this.game = game; this.on = false; this.show = null; this.n = 0; this.job = 0; this.again = -1; this.mv = [0, 0]; this.hud = new TgHud(this, game); this.hid = [];
    net.on('tg', (m) => this._msg(m));
  }
  get end() { const n = state.tg.n; return n < 0 ? '' : ['warm', 'alone', 'fear'][n]; }
  // ---------------------------------------------------------- 산신당 앞에서
  front(d = 3) { return { x: SG.x + Math.sin(SG.r) * d, z: SG.z + Math.cos(SG.r) * d }; }
  interact(ent) { if (state.run || Math.hypot(ent.x - SG.x, ent.z - SG.z) > 7) return null; const f = this.front(2.4); return Math.hypot(ent.x - f.x, ent.z - f.z) < 3 ? { type: 'tg', key: 'shrine', label: '산신당', icon: 'g_tg' } : null; }
  near(me) { if (nearShrine(me.x, me.z) && Math.hypot(me.x - SG.x, me.z - SG.z) < 10) { const f = this.front(-0.7), g = this.game; g.sfx.play('chime', { rate: 0.7, gain: 0.5 }); g.fx.glints(f.x, groundAt(SG.x, SG.z) + 1.9, f.z, { color: '#ffd27a', n: 8, rad: 0.6, life: 1.1, rise: 0.6 }); } }
  enter(n) { if (!this.on) net.send({ t: 'tg', a: 'in', n }); }
  // ---------------------------------------------------------- 서버의 답
  _msg(m) {
    if (m.tg) { state.tg = m.tg; setTale(this.end); events.emit('tg', m); }
    if (m.s === 'in') this._in(m.n); else if (m.s === 'end') { this.wait = 0; this.hud.end(m); } else if (m.s === 'out') this._out(m);
  }
  // 자리마다 적어도 걸릴 시간이 있다(shared DAYS gap). 그보다 일찍 닿았으면 때를 기다렸다가 알린다
  _due(n, fn) { const job = this.job, t = DAYS[this.n].gap.slice(0, n).reduce((a, b) => a + b, 0) * 1000 + 250 - (performance.now() - this.goAt); setTimeout(() => job === this.job && this.on && fn(), Math.max(0, t)); }
  sendMark(n) { if (n <= this.mk) return; for (let i = this.mk + 1; i <= n; i++) this._due(i, () => net.send({ t: 'tg', a: 'mark', n: i })); this.mk = n; }
  sendEnd(c) { const n = DAYS[this.n].gap.length; this.sendMark(n); this._due(n, () => setTimeout(() => { if (!this.on) return; this.wait = 6; net.send({ t: 'tg', a: 'end', c }); }, 80)); }
  // 살아 움직이는 것들을 모두 걷어 둔다. 옛날의 언덕에는 지금 사람들이 없다
  _hide() { this.hid = []; const g = this.game; for (const o of g.world.scene.children) { if (!o.visible) continue; let k = false; o.traverse((c) => { if (c.isSkinnedMesh) k = true; }); if (k) { o.visible = false; this.hid.push(o); } } g.ents.platesEl.classList.add('hidden'); }
  _show() { for (const o of this.hid) o.visible = true; this.hid = []; this.game.ents.platesEl.classList.remove('hidden'); }

  async _in(n) {
    const g = this.game, job = ++this.job, held = !!this.veil; this._drop(); Object.assign(this, { n, on: true, over: false, wait: 0 });
    g.dangers.length = 0; g.nav.stop(); g.input.reset(); g.player.attackHeld = false; closePanels(); document.body.classList.add('folding'); g.sfx.play('unveil'); warmMonsters(['form:sangun', ...NEED[n]], true);
    if (!held) { const c = tigerArt(this.end, 1); this.veil = h('div', { class: 'tg-veil' }, c); document.body.append(this.veil); this.veil.animate([{ background: 'rgba(11,8,7,0)' }, { background: '#0b0807' }], 700); await c.animate([{ transform: 'translateY(8%) scale(0.3)', opacity: 0 }, { transform: 'translateY(8%) scale(0.5)', opacity: 1, offset: 0.4 }, { transform: 'translateY(84%) scale(3.2)', opacity: 1, offset: 0.92 }, { transform: 'translateY(100%) scale(4)', opacity: 0 }], { duration: 1500, easing: 'cubic-bezier(.6,.02,.3,1)', fill: 'forwards' }).finished.catch(() => {}); if (job === this.job) g.sfx.play('tigerRoar', { gain: 0.5, rate: 0.8 }); }
    if (job !== this.job) return; this.hud.open(n); this.hud.title(n); this.veil?.remove(); this.veil = null;
    try {
      const t0 = performance.now(), [{ Stage }, { DAY }] = await Promise.all([import('./stage.js'), import('./days.js')]); while (!['form:sangun', ...NEED[n]].every(monsterReady) && performance.now() - t0 < 14000) await sleep(80);
      await frame(); if (job !== this.job) return; this._hide(); const S = new Stage(g, this.hud, n, state.tg.c); this.show = S; S.ground = groundAt; this._wx = 1; g.cam.kept = null;
      this.story = DAY[n](S).catch((e) => { if (!e?.gone && !e?.again) { console.error('이야기가 끊겼습니다', e); g.hud.toast('이야기가 끊겼습니다. 다시 들어가 보세요.', 'warn'); if (job === this.job) this.leave(); } });
      this.step(0.016); while (performance.now() - t0 < 2600) await sleep(60); await frame(); await frame();
    } catch (e) { console.error('이야기를 펼치지 못했습니다', e); g.hud.toast('이야기를 펼치지 못했습니다. 다시 들어가 보세요.', 'warn'); net.send({ t: 'tg', a: 'out' }); return; }
    if (job !== this.job) return; this.hud.untitle(); this.live = true; g.last = 0; this.mk = 0; this.goAt = performance.now(); net.send({ t: 'tg', a: 'go' });
  }
  async _out() {
    const g = this.game, job = ++this.job, again = this.again; this.again = -1; g.input.reset(); if (!this.veil) { this.veil = h('div', { class: 'tg-veil' }); document.body.append(this.veil); this.veil.animate([{ opacity: 0 }, { opacity: 1 }], 280); } await sleep(300); if (job !== this.job) return; this._drop();
    if (again >= 0) { net.send({ t: 'tg', a: 'in', n: again }); await sleep(3200); if (job === this.job && !this.on) this._unveil(); return; }
    g.cam.yaw = SG.r + Math.PI; g.cam.pitch = 0.18; g.cam.initialized = false; await frame(); await sleep(120); if (job === this.job) this._unveil();
  }
  _unveil() { const v = this.veil; this.veil = null; if (v) { v.style.pointerEvents = 'none'; v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' }); setTimeout(() => v.remove(), 620); } }
  _drop() {
    this.game.scatter?.setClear(null);
    const g = this.game; if (this.show) { this.show.dispose(); this.show = null; this._show(); const c = g.cam; c.free = null; c.bl = c.bf = c.bw = 0; c.initialized = false; g.world.setMood(null, true); g._wxAt = null; g.areaAcc = 1; state.area = null; g.last = 0; g.fx.clear?.(); g.music.setHeat(0); }
    this.on = this.live = false; document.body.classList.remove('folding'); this.hud.close();
  }
  clear() { this.job++; this.again = -1; this.veil?.remove(); this.veil = null; this._drop(); }
  // ---------------------------------------------------------- 조작
  key(a, down) { if (!down || !this.show) return; const k = { attack: 'act', interact: 'act', dodge: 'leap', s0: 'nose', s1: 'roar', s2: 'creep', ult: 'roar', form: 'creep' }[a]; if (k) this.press(k); else if (a === 'close') this.hud.ask(!this.hud.asking); }
  press(k) { if (this.live && !this.hud.asking) this.show?.press(k); }
  leave() { this.hud.ask(false); net.send({ t: 'tg', a: 'out' }); }
  retry(n) { this.again = n; net.send({ t: 'tg', a: 'out' }); }
  // ---------------------------------------------------------- 프레임. 게임의 본디 차례를 대신한다
  step(dt) {
    const g = this.game, S = this.show, w = g.world, cam = w.camera; state.day = (state.day + dt / DAY_LENGTH) % 1; if (!S) return;
    const idle = isPanelOpen() || this.hud.asking || !this.live; g.input.enabled = !idle && !S.lock; if (g.input.enabled) g.input.getMove(this.mv); else this.mv[0] = this.mv[1] = 0;
    if (!idle) S.step(dt, this.mv[0], this.mv[1]); else if (this.wait === undefined) S.me._put(dt); const me = S.me, y = me.jump ? groundAt(me.x, me.z) + (me.y - groundAt(me.x, me.z)) * 0.5 : me.y;
    g.cam.k = state.settings.shake ?? 1; g.cam.update(dt, me.x, y, me.z); g.scatter.setFade(g.cam.curDist); cam.updateMatrixWorld(); const F = g.cam.free; if (F) g._setHole(F.x, F.y, F.z, 1.6); else g._setHole(me.x, y + 0.9, me.z, 1.6);
    g.fx.update(dt); const a = areaAt(me.x, me.z), v = w.viewDist, H = g.canvas.height;
    if (this._sky !== S.sky || this._wx) { g.weather.set(S.sky, 60, !!this._wx, null); this._sky = S.sky; this._wx = 0; } g.weather.update(dt, cam, me, w.night, H, []); g.sfx.air(w.wx.rain, w.wx.fog * 0.35 + w.wx.rain * 0.4);
    w.setDay(S.time); w.setMood(S.tone || a.biome); w.update(dt, { x: me.x, y, z: me.z }); g.grass.update(me.x, y, me.z); g.ambient.update(dt, cam, w.night, H, Math.min(1, (w.wx.rain + w.wx.fog * 0.6) * 1.4)); w.lights.dim = 1; w.lights.update(dt, cam, w.night, me.x, me.z, w.quality, H, v); g.dayNow = S.time; g._smoke(dt, cam); g._cull(me.x, me.z); if (F) g.scatter.update((F.x + me.x) / 2, (F.z + me.z) / 2, v);
    g.music.setMood(S.mood); g.music.setHeat(S.heat); this.hud.tick(dt, S); if (this.wait > 0 && (this.wait -= dt) <= 0) this.hud.end(null); g._autoQuality(dt);
  }
}
void DAYS;
