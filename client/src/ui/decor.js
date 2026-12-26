// 집 꾸미기: 위에서 내려다보며 가구를 고르고, 끌어 옮기고, 돌리고, 보관함에서 꺼내 놓는다.
//   한 손가락으로 밀면 둘러보고, 고른 가구를 끌면 옮긴다. 두 손가락으로 벌리면 가까이, 비틀면 방향이 돈다.
import * as THREE from 'three';
import { FURN, HOMES, cozyOf, placeWhy, snapTo } from '@shared/home.js';
import { PLOT, HOUSE, toLocal, toWorld, floorAt } from '@shared/plot.js';
import { josa } from '@shared/josa.js';
import { state } from '../state.js';
import { net } from '../net.js';
import { mineRoom } from '../homeinfo.js';
import { itemHeight } from '../engine/home.js';
import { openPanel, closePanels } from './panels.js';
import { h } from './dom.js';
import { uiIcon } from './icons.js';
import { furnPic } from './portrait.js';

const _ray = new THREE.Raycaster(), _p = new THREE.Vector2(), _a = new THREE.Vector3(), _box = new THREE.Box3(), _m = new THREE.Matrix4(), _i = new THREE.Matrix4();
const START = { in: { x: 0, z: -10.6, dist: 15, min: 8, max: 22 }, out: { x: 0, z: 4, dist: 24, min: 10, max: 38 } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Decor {
  constructor(home) {
    this.home = home; this.on = false; this.view = 'in';
    this.sel = null;          // 고른 가구 { i 번호, it:[k,x,z,r], ok, held 끄는 중, off:[dx,dz] }
    this.want = null;         // 방금 꺼내 놓아 달라고 한 가구
    this.fingers = new Map();
  }
  get skip() { return this.on && this.sel ? this.sel.i : -1; }
  get items() { return state.home.items; }

  open() {
    if (this.on || !mineRoom()) return;
    const g = this.home.game;
    this.home.stand(); g.input.reset(); g.player.halt(); closePanels();
    this.on = true; this.sel = null;
    this._build();
    g.hud.el.classList.add('decor');
    const [lx, lz] = toLocal(state.me.x, state.me.z);
    this.go(lz < HOUSE.z1 && Math.abs(lx) < HOUSE.x && lz > HOUSE.z0 ? 'in' : 'out');
    g.player._itKey = null; g.player.interactTarget = null; g.hud.setInteract(null);
    this.sync();
  }
  close() {
    if (!this.on) return;
    const g = this.home.game;
    this.on = false; this.sel = null; this.want = null; this.fingers.clear();
    this.el.remove(); this.el = null;
    this.home.scene.setLive(null); this.home.show();
    g.cam.free = null; g.cam.initialized = false; g.cam.pitch = 0.42; g.cam.dist = 8.5;
    g.hud.el.classList.remove('decor'); g.player._itKey = null;
  }
  go(view) {
    this.view = view; this._drop();
    const s = START[view];
    this.at = { x: s.x, z: s.z }; this.dist = s.dist; this.yaw = this.yaw ?? PLOT.rot + Math.PI;
    this.el.querySelectorAll('.dc-view button').forEach((b) => b.classList.toggle('on', b.dataset.v === view));
    this._cam(); this._tray();
  }
  _cam() {
    const [x, z] = toWorld(this.at.x, this.at.z);
    this.home.game.cam.free = { x, y: PLOT.h + (this.view === 'in' ? HOUSE.floor : 0), z, yaw: this.yaw, pitch: 0.98, dist: this.dist };
  }

  // ---------------------------------------------------------- 화면
  _build() {
    const btn = (icon, text, fn, cls = '') => h('button', { class: 'dc-btn ' + cls, onclick: () => { this.home.game.sfx.play('ui'); fn(); } }, h('i', { html: uiIcon(icon) }), text);
    this.el = h('div', { id: 'decor' },
      this.pad = h('div', { class: 'dc-pad' }),
      h('div', { class: 'dc-top' }, h('b', null, '꾸미기'), this.info = h('span', { class: 'dc-info' }),
        h('div', { class: 'seg dc-view' }, [['in', '방 안'], ['out', '마당']].map(([k, t]) => h('button', { 'data-v': k, onclick: () => this.go(k) }, t))),
        h('button', { class: 'btn primary small dc-done', onclick: () => this.close() }, '다 됐어요')),
      h('div', { class: 'dc-turn' }, btn('turnl', '', () => { this.yaw -= Math.PI / 4; this._cam(); }), btn('turnr', '', () => { this.yaw += Math.PI / 4; this._cam(); })),
      this.acts = h('div', { class: 'dc-acts hidden' }, this.name = h('b'), btn('turnr', '돌리기', () => this._turn()), btn('box', '넣기', () => this._take())),
      this.msg = h('div', { class: 'dc-msg hidden' }),
      this.tray = h('div', { class: 'dc-tray' }));
    document.body.appendChild(this.el);
    const P = this.pad;
    P.addEventListener('pointerdown', (e) => this._down(e));
    P.addEventListener('pointermove', (e) => this._move(e));
    for (const ev of ['pointerup', 'pointercancel']) P.addEventListener(ev, (e) => this._up(e));
    P.addEventListener('wheel', (e) => { e.preventDefault(); this._zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });
  }
  _tray() {
    const H = state.home, fit = (k) => FURN[k].at === 'any' || (FURN[k].at === 'in') === (this.view === 'in'), list = Object.keys(H.store).filter((k) => H.store[k] > 0 && fit(k)), rest = Object.keys(H.store).filter((k) => H.store[k] > 0 && !fit(k)).length;
    const old = this.tray.querySelector('.dc-list')?.scrollLeft || 0;
    this.tray.replaceChildren(h('button', { class: 'dc-make', onclick: () => { openPanel('home', { tab: 'furn' }); } }, h('i', { html: uiIcon('forge') }), '가구 짓기'),
      h('div', { class: 'dc-list' }, list.length ? list.map((k) => h('button', { onclick: () => this._bring(k) }, h('i', null, furnPic(k, state.home?.pots)), h('span', null, FURN[k].name), H.store[k] > 1 ? h('em', null, H.store[k]) : null))
        : h('p', null, rest ? `보관함에 있는 것은 ${this.view === 'in' ? '마당' : '방 안'}에 놓는 것뿐입니다.` : '보관함이 비었습니다. 가구를 지어 보세요.')));
    this.tray.querySelector('.dc-list').scrollLeft = old;
  }
  _say(text) { this.msg.textContent = text; this.msg.classList.remove('hidden'); clearTimeout(this.msgT); this.msgT = setTimeout(() => this.msg?.classList.add('hidden'), 1900); }

  // 서버가 알려 준 집에 맞춘다
  sync() {
    if (!this.on) return;
    if (!mineRoom()) { this.close(); return; }
    const H = state.home;
    this.info.textContent = `아늑함 ${cozyOf(H)} · 가구 ${H.items.length}/${HOMES[H.lv].max}`;
    if (this.want) { const i = H.items.length - 1; if (i >= 0 && H.items[i][0] === this.want) { this.want = null; this._pick(i); } }
    else if (this.sel && !this.sel.held) { const it = H.items[this.sel.i]; if (it && it[0] === this.sel.it[0]) { this.sel.it = [...it]; this._live(); } else this._drop(); }
    this._tray();
  }

  // ---------------------------------------------------------- 고르기
  _pick(i) {
    const it = this.items[i];
    if (!it) return;
    this.sel = { i, it: [...it], held: false };
    this.home.show(); this.home.scene.setLive(it[0]); this._live();
    this.name.textContent = FURN[it[0]].name; this.acts.classList.remove('hidden');
  }
  _drop() {
    if (!this.sel) return;
    this.sel = null; this.acts.classList.add('hidden');
    this.home.scene.setLive(null); this.home.show();
  }
  _live() { const s = this.sel; s.why = placeWhy(this.items, s.it, s.i); this.home.scene.moveLive(s.it, !s.why, s.held); }

  // 가까운 빈자리. 없으면 null
  _near([k, x, z, r], i, reach) {
    let best = null, bd = reach * reach;
    for (let dx = -reach; dx <= reach; dx += 0.25) for (let dz = -reach; dz <= reach; dz += 0.25) {
      const d = dx * dx + dz * dz;
      if (d >= bd) continue;
      const it = [k, snapTo(x + dx), snapTo(z + dz), r];
      if (this.view === 'in' ? floorAt(it[1], it[2]) < 0.3 : floorAt(it[1], it[2]) > 0.3) continue;
      if (!placeWhy(this.items, it, i)) { bd = d; best = it; }
    }
    return best;
  }
  _send() { const s = this.sel, [k, x, z, r] = s.it; net.send({ t: 'home', a: 'put', k, x, z, r, i: s.i }); }
  _turn() {
    const s = this.sel; if (!s) return;
    const it = this._near([s.it[0], s.it[1], s.it[2], (s.it[3] + 1) % 8], s.i, 1.5) || this._near([s.it[0], s.it[1], s.it[2], (s.it[3] + 2) % 8], s.i, 1.5);
    if (!it) { this._say('돌릴 자리가 없습니다. 조금 넓은 곳으로 옮겨 보세요.'); return; }
    s.it = it; this._live(); this._send();
  }
  _take() { const s = this.sel; if (!s) return; const k = s.it[0], i = s.i; this._drop(); net.send({ t: 'home', a: 'take', i, k }); }
  _bring(k) {
    const H = state.home;
    if (H.items.length >= HOMES[H.lv].max) { this._say(`가구는 ${HOMES[H.lv].max}개까지 놓을 수 있습니다. 집을 고쳐 지으면 늘어납니다.`); return; }
    const it = this._near([k, snapTo(this.at.x), snapTo(this.at.z), 0], -1, 3) || this._near([k, snapTo(this.at.x), snapTo(this.at.z), 0], -1, 16);
    if (!it) { this._say(`${josa(FURN[k].name, '을')} 놓을 빈자리가 없습니다.`); return; }
    this._drop(); this.want = k;
    net.send({ t: 'home', a: 'put', k, x: it[1], z: it[2], r: it[3] });
  }

  // ---------------------------------------------------------- 손가락
  _ground(e, up = 0) {
    const cam = this.home.game.world.camera, y = PLOT.h + (this.view === 'in' ? HOUSE.floor : 0) + up;
    _p.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    _ray.setFromCamera(_p, cam);
    const o = _ray.ray.origin, d = _ray.ray.direction, t = (y - o.y) / d.y;
    return toLocal(o.x + d.x * t, o.z + d.z * t);
  }
  // 손끝에 닿은 가구. 작은 것도 잡히게 조금 넉넉히 본다
  _hit(e) {
    this._ground(e);
    let best = -1, bd = Infinity;
    this.items.forEach((it, i) => {
      const inside = floorAt(it[1], it[2]) > 0.3;
      if (inside !== (this.view === 'in')) return;
      const f = FURN[it[0]], pad = 0.18, y = PLOT.h + (inside ? HOUSE.floor : 0), [x, z] = toWorld(it[1], it[2]);
      _m.makeRotationY(PLOT.rot + it[3] * Math.PI / 4).setPosition(x, y, z); _i.copy(_m).invert();
      _box.min.set(-f.w / 2 - pad, 0, -f.d / 2 - pad); _box.max.set(f.w / 2 + pad, f.soft ? 0.12 : Math.min(2.2, itemHeight(it[0])), f.d / 2 + pad);
      const r = _ray.ray.clone().applyMatrix4(_i);
      if (!r.intersectBox(_box, _a)) return;
      const d = r.origin.distanceTo(_a) + (f.soft === 1 ? 4 : f.soft ? 2 : 0);          // 깔개는 그 위의 것보다 뒤로
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }
  _down(e) {
    e.preventDefault(); this.pad.setPointerCapture?.(e.pointerId);
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.fingers.size === 2) { this._cancel(); this.two = this._pair(); return; }
    if (this.fingers.size > 2) return;
    const hit = this._hit(e);
    this.tap = { hit, x: e.clientX, y: e.clientY, moved: false };
    if (this.sel && (hit === this.sel.i)) { const [gx, gz] = this._ground(e); this.grab = [this.sel.it[1] - gx, this.sel.it[2] - gz]; }
    else this.grab = null;
  }
  _pair() { const [a, b] = [...this.fingers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; }
  _move(e) {
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y;
    f.x = e.clientX; f.y = e.clientY;
    if (this.fingers.size === 2 && this.two) {
      const q = this._pair();
      if (this.two.d > 10 && q.d > 10) this._zoom(this.two.d / q.d);
      let t = q.a - this.two.a; t = Math.atan2(Math.sin(t), Math.cos(t));
      this.yaw -= t; this.two = q; this._cam(); return;
    }
    if (this.fingers.size !== 1 || !this.tap) return;
    if (!this.tap.moved && Math.hypot(e.clientX - this.tap.x, e.clientY - this.tap.y) < 9) return;
    this.tap.moved = true;
    if (this.grab && this.sel) {
      const [gx, gz] = this._ground(e), s = this.sel;
      s.held = true; s.it[1] = snapTo(clamp(gx + this.grab[0], -PLOT.hw, PLOT.hw)); s.it[2] = snapTo(clamp(gz + this.grab[1], -PLOT.hd, PLOT.hd));
      this._live(); return;
    }
    // 둘러보기: 손가락 밑의 땅이 손을 따라온다
    const k = (2 * this.dist * Math.tan((this.home.game.world.camera.fov * Math.PI) / 360)) / innerHeight, y = this.yaw - PLOT.rot, mx = dx * k, mz = (dy * k) / 0.83;
    const room = this.view === 'in';
    this.at.x = clamp(this.at.x + Math.cos(y) * mx + Math.sin(y) * mz, room ? -7 : -PLOT.hw, room ? 7 : PLOT.hw);
    this.at.z = clamp(this.at.z - Math.sin(y) * mx + Math.cos(y) * mz, room ? -15 : -PLOT.hd, room ? -7 : PLOT.hd);
    this._cam();
  }
  _up(e) {
    if (!this.fingers.delete(e.pointerId)) return;
    if (this.fingers.size) { this.two = null; this.tap = null; return; }
    const t = this.tap, s = this.sel;
    this.tap = null; this.two = null;
    if (!t) return;
    if (s?.held) {
      s.held = false;
      if (s.why) {
        const near = this._near(s.it, s.i, 1.5), why = s.why;
        s.it = near || [...this.items[s.i]];
        if (!near) { this._say(why); this.home.game.sfx.play('fail'); this._live(); return; }
      }
      this._live(); this._send(); return;
    }
    if (t.moved) return;
    if (t.hit >= 0) { if (t.hit !== s?.i) { this.home.game.sfx.play('ui'); this._drop(); this._pick(t.hit); } } else this._drop();
  }
  _cancel() { const s = this.sel; if (s?.held) { s.held = false; s.it = [...this.items[s.i]]; this._live(); } this.tap = null; this.grab = null; }
  _zoom(k) { const s = START[this.view]; this.dist = clamp(this.dist * k, s.min, s.max); this._cam(); }

  update() { if (this.on && (!mineRoom() || state.me.dead)) this.close(); }
}
