// 병풍 속 세상을 게임에 잇는다: 그림에 들고 나는 연출, 조작을 무대에 넘기기, 서버와 주고받기.
//   들어가기 { t:'fold', a:'in', n } → 's:in' → 무대가 다 서면 'go' → 자리마다 'mark' → 끝내면 'end'. 무대는 show.js, 셈은 shared/fold, 단추와 글은 ui/foldhud.js
import { FOLD, PANELS } from '@shared/folding.js';

import { DAY_LENGTH } from '@shared/constants.js';
import { state, events } from '../state.js';
import { net } from '../net.js';
import { h } from '../ui/dom.js';
import { closePanels, isPanelOpen } from '../ui/panels.js';
import { env } from '../models/util.js';
import { warmMonsters, monsterReady } from '../models/bank.js';
import { strHash } from '../models/util.js';
import { buzz } from '../impact.js';
import { FoldHud } from '../ui/foldhud.js';
import { panelUrl, ART_W, ART_H } from './art.js';
import { paintScreen, leafRect } from './screen.js';

const VIEWS = [() => import('./garden.js').then((m) => m.GardenView), () => import('./ink.js').then((m) => m.InkView), () => import('./gold.js').then((m) => m.GoldView)];
const MOOD = ['tale', 'geomungo', 'night'], ART_Y = 0.46, OPEN = 860, SHUT = 620;
const frame = () => new Promise((r) => requestAnimationFrame(() => r())), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const WHY = { water: '물에 젖어 물감이 번졌습니다', hen: '암탉에게 쪼였습니다', cat: '고양이 앞발에 눌렸습니다', arrow: '화살에 맞아 지워졌습니다', sword: '칼에 베여 지워졌습니다', spear: '창에 찔려 지워졌습니다', boss: '먹 장수에게 베였습니다', shade: '어둑시니에게 삼켜졌습니다' };

export class Fold {
  constructor(game) {
    this.game = game; this.on = false; this.show = null; this.n = 0; this.job = 0; this.again = -1; this.mv = [0, 0]; this.phase = '';
    this.hud = new FoldHud(this, game);
    net.on('fold', (m) => this._msg(m));
    window.addEventListener('resize', () => this.show?.resize(innerWidth, innerHeight));
  }
  // ---------------------------------------------------------- 병풍 앞에서
  // 병풍 앞의 자리(그 폭 앞)
  front(n = 1, d = 3.4) { const x = (PANELS[n].at - 3.5) * 0.9, s = Math.sin(FOLD.r), c = Math.cos(FOLD.r); return { x: FOLD.x + x * c + d * s, z: FOLD.z - x * s + d * c }; }
  interact(ent) {
    if (state.run || Math.abs(ent.x - FOLD.x) > 9 || Math.abs(ent.z - FOLD.z) > 9) return null;
    const dx = ent.x - FOLD.x, dz = ent.z - FOLD.z, s = Math.sin(FOLD.r), c = Math.cos(FOLD.r), lx = dx * c - dz * s, lz = dx * s + dz * c;
    return Math.abs(lx) < 5 && lz > 0.4 && lz < 4.6 ? { type: 'fold', key: 'screen', label: '병풍', icon: 'scroll' } : null;
  }
  // 가까이 가면 폭마다 그림을 그려 넣는다. game._play 가 부른다
  near(me) { if (Math.abs(me.x - FOLD.x) < 70 && Math.abs(me.z - FOLD.z) < 70) paintScreen(); }
  enter(n) { if (this.on) return; net.send({ t: 'fold', a: 'in', n }); }

  // ---------------------------------------------------------- 서버의 답
  _msg(m) {
    if (m.fold) { state.fold = m.fold; events.emit('fold', m); }
    if (m.s === 'in') this._in(m.n);
    else if (m.s === 'end') { this.wait = 0; this.hud.end(m); }
    else if (m.s === 'out') this._out(m);
  }

  // ---------------------------------------------------------- 그림 속으로
  _cover() { const W = innerWidth, H = innerHeight, k = Math.max(W / ART_W, H / ART_H), w = ART_W * k, q = ART_H * k; return [(W - w) / 2, (H - q) * (1 - ART_Y), w, q]; }
  _veil(n) {
    if (!this.veil) { this.veil = h('div', { class: 'fd-veil' }, h('i'), h('div', { class: 'fd-art' })); document.body.append(this.veil); }
    const a = this.veil.lastChild, [x, y, w, q] = this._cover(); a.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${q}px;background-image:url(${panelUrl(n)})`; return a;
  }
  // 병풍의 그 폭 자리에서 화면 가득으로(또는 거꾸로)
  _small(n) { const r = leafRect(PANELS[n].at, this.game.world.camera, innerWidth, innerHeight) || [innerWidth / 2 - innerHeight * 0.12, innerHeight * 0.26, innerHeight * 0.24, innerHeight * 0.48], [x, y, w, q] = this._cover(); return `translate(${r[0] - x}px,${r[1] - y}px) scale(${r[2] / w},${r[3] / q})`; }
  _unveil(ms = 260) { const v = this.veil; this.veil = null; if (v) { v.style.pointerEvents = 'none'; v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }); setTimeout(() => v.remove(), ms); } }

  async _in(n) {
    const g = this.game, job = ++this.job, held = !!this.veil; this._drop();
    Object.assign(this, { n, on: true, phase: 'open', over: false, wait: 0, jump: false, hold: false, act: false, tal: '', again: -1, t: 0 });
    g.dangers.length = 0; g.nav.stop(); g.input.reset(); g.player.attackHeld = false; g.brush.clear(); closePanels(); document.body.classList.add('folding'); g.sfx.play('unveil');
    warmMonsters(state.dos.f.map((f) => 'form:' + f), true);
    const need = Promise.all([import('./show.js'), VIEWS[n]()]); need.catch(() => {});
    const a = this._veil(n); if (!held) { await a.animate([{ transform: this._small(n), filter: 'brightness(0.9)' }, { transform: 'none', filter: 'none' }], { duration: OPEN, easing: 'cubic-bezier(.55,.02,.2,1)' }).finished.catch(() => {}); }
    if (job !== this.job) return;
    a.classList.add('live');
    try {
      const [{ FoldShow }, View] = await need; await frame(); await frame(); if (job !== this.job) return;
      const me = g.ents.me, w = g.world; this._env = [env.uLampK.value, env.uCloud.value.z, env.uWx.value.clone()]; env.uLampK.value = 0; env.uCloud.value.z = 0; env.uWx.value.set(0, 0, 0, 0);
      const S = new FoldShow(w.renderer, n, View, { hero: { classId: me.classId, look: me.look, seed: strHash(me.name) }, sfx: g.sfx, seed: this.seed = 1 + (Math.random() * 1e6 | 0) });
      S.resize(innerWidth, innerHeight); S.warm(); S.paint.u.uArt.value = 1; S.rig.sens = state.settings.camSens || 1; await frame(); if (job !== this.job) { S.dispose(); return; }
      this.show = S; S.step(0.016, { mx: 0, my: 0, tal: '' }); S.render(0.016);
    } catch (e) { console.error('그림을 펼치지 못했습니다', e); g.hud.toast('그림을 펼치지 못했습니다. 다시 들어가 보세요.', 'warn'); net.send({ t: 'fold', a: 'out' }); return; }
    await frame(); await frame(); if (job !== this.job) return;
    this._unveil(); this.phase = 'in'; this.hud.open(n); net.send({ t: 'fold', a: 'go' });
  }
  // 나가기: 물감이 다시 덮이고, 그림이 병풍의 제자리로 물러난다
  async _out() {
    const g = this.game, job = ++this.job, n = this.n, again = this.again; this.again = -1; this.hud.close(); g.brush.clear(); g.input.reset();
    if (this.show) { this.phase = 'shut'; g.sfx.play('unveil', { rate: 0.8 }); await sleep(SHUT); if (job !== this.job) return; }
    const a = this._veil(n); this._drop();
    if (again >= 0) { net.send({ t: 'fold', a: 'in', n: again }); await sleep(3000); if (job === this.job && !this.on) this._unveil(); return; }
    g.cam.yaw = FOLD.r + Math.PI; g.cam.pitch = 0.12; await frame(); await sleep(60); if (job !== this.job) return;
    const v = this.veil; this.veil = null; v.style.pointerEvents = 'none'; v.classList.add('off');
    a.animate([{ transform: 'none', opacity: 1 }, { transform: this._small(n), opacity: 1, offset: 0.86 }, { transform: this._small(n), opacity: 0 }], { duration: 760, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }); setTimeout(() => v.remove(), 780);
  }
  _drop() {
    if (this.show) { this.show.dispose(); this.show = null; if (this._env) { env.uLampK.value = this._env[0]; env.uCloud.value.z = this._env[1]; env.uWx.value.copy(this._env[2]); this._env = null; } this.game.last = 0; }
    this.on = false; this.phase = ''; document.body.classList.remove('folding'); this.hud.close();
  }
  // 접속이 끊기거나 처음 화면으로 갈 때
  clear() { this.job++; this.again = -1; this.veil?.remove(); this.veil = null; this._drop(); }

  // ---------------------------------------------------------- 조작
  key(a, down) {
    if (this.game.brush.on) { if (down && (a === 'close' || a === 'brush')) this.game.brush.close(); return; }
    if (a === 'dodge') this.press('jump', down); else if (a === 'attack' || a === 'interact') this.press('act', down); else if (!down) return; else if (a === 'form') this.hud.tapForm(); else if (a === 'brush') this.draw(); else if (a === 'close') this.hud.ask();
  }
  press(k, down) { if (k === 'jump') { this.hold = down; if (down) this.jump = true; } else if (down) this.act = true; }
  wear(f) { const S = this.show; if (!S || this.over) return; if (f && !monsterReady('form:' + f)) return this.game.hud.toast('아직 몸을 빚고 있습니다. 조금 뒤에 다시 눌러 주세요.'); if (S.wear(f)) { this.game.sfx.play('swapOn'); this.hud.forms(); } }
  // 붓을 든다. 그림 속에서는 누구나 붓을 들 수 있다
  draw() {
    const S = this.show; if (!S || this.over || this.phase !== 'on' || S.stage.down > 0 || S.stage.ride) return;
    this.hold = false; this.game.brush.ask(S.stage.spot(), (id) => { this.tal = id; });
  }
  leave() { this.hud.ask(false); net.send({ t: 'fold', a: 'out' }); }
  retry() { this.again = this.n; net.send({ t: 'fold', a: 'out' }); }
  turn(dx, dy) { this.show?.rig.turn(dx * this.show.rig.sens, dy * this.show.rig.sens); }
  zoom(d) { const r = this.show?.rig; if (r) r.zoom = Math.max(0.7, Math.min(1.45, r.zoom + d * 0.09)); }

  // ---------------------------------------------------------- 프레임
  step(dt) {
    const g = this.game, S = this.show; state.day = (state.day + dt / DAY_LENGTH) % 1; if (!S) return;
    this.t += dt; const u = S.paint.u.uArt, st = S.stage;
    if (this.phase === 'in') { u.value = Math.max(0, u.value - dt / 1.35); if (!u.value) this.phase = 'on'; } else if (this.phase === 'shut') u.value = Math.min(1, Math.max(0.02, u.value) + dt * 1000 / (SHUT - 60));
    const idle = isPanelOpen() || g.brush.on || this.over || this.phase === 'shut' || u.value > 0.6 || this.hud.asking; g.input.enabled = !idle; if (idle) this.mv[0] = this.mv[1] = 0; else g.input.getMove(this.mv);
    g.brush.update(dt);
    const ev = S.step(dt * (g.brush.on ? 0.12 : 1), { mx: this.mv[0], my: this.mv[1], jump: !idle && this.jump, hold: !idle && this.hold, act: !idle && this.act, tal: this.tal }); this.jump = this.act = false; this.tal = '';
    for (const e of ev) {
      if (e.e === 'mark') { if (e.n <= PANELS[this.n].gap.length) net.send({ t: 'fold', a: 'mark', n: e.n }); }
      else if (e.e === 'end') { this.over = true; this.wait = 6; this.hold = false; if (this.hud.asking) this.hud.ask(false); g.sfx.play('clear'); setTimeout(() => { if (this.show === S) net.send({ t: 'fold', a: 'end', h: st.hurts, f: st.found }); }, 700); }
      else if (e.e === 'hurt') { buzz(40, true); this.hud.note(WHY[e.why] || '물감이 번졌습니다'); }
      else if (e.e === 'seal') { buzz(24, true); this.hud.note('숨은 낙관을 찾았습니다'); }
      else if (e.e === 'idle') this.hud.note('아무 일도 일어나지 않았습니다');
    }
    if (this.wait > 0 && (this.wait -= dt) <= 0) this.hud.end(null);
    this.hud.tick(dt, S);
    g.music.setMood(this.n === 1 && st.boss?.on ? 'battle' : MOOD[this.n]);
  }
  render(dt = 1 / 60) { this.show.render(dt); }
}
