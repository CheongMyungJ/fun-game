// 꾸미기 화면의 무대: 온 화면을 채우는 내 캐릭터. 빈 곳을 끌면 돌아가고, 두 손가락으로 당겨 보며, 점을 잡아 끌면 그 자리가 빚어진다.
//   얼굴만 달라지면 머리통과 얼굴 그림만 그 자리에서 고치고(수 밀리초), 머리카락이나 몸이 달라지면 새로 짓는다. 새로 짓는 일은 기기가 버티는 만큼만 잇달아 한다.
import * as THREE from 'three';
import { createCharacter, reface } from '../models/character.js';
import { applyFace, changeOf, DECAL_REACH } from '../models/custom.js';
import { STYLE } from '../models/facedraw.js';
import { depthAt } from '../models/skull.js';
import { DECAL_MAX, FINE, POS, amount } from '@shared/face.js';
import { Studio, makeRenderer } from './studio.js';
import { HANDLES, REAL_HANDLES } from './facehandles.js';
import { DM, MID } from '../models/realface.js';
import { h } from './dom.js';

// 어디를 얼마나 가까이, 어느 쪽에서 볼지. 얼굴 쪽은 [머리 중심에서의 높이, 담는 높이, 도는 각](R), 몸 쪽은 키를 1로 본 [높이, 담는 높이, 도는 각]
const VIEW = {
  pick: [-0.42, 4.5, 0.22], kin: [0.34, 4.3, 0.34], vault: [-0.42, 4.5, 0.22],
  face: [-0.16, 3.2, 0.2], head: [0, 3.5, 0.3], chin: [-0.62, 2.5, 0.36], cheek: [-0.46, 2.6, 0.5], nose: [-0.36, 1.8, 0.66], mouth: [-0.74, 1.6, 0.12], brow: [0.02, 1.8, 0.1], ear: [-0.18, 2.5, 1.2], beard: [-0.42, 2.8, 0.2],
  shape: [-0.2, 1.75, 0.06], lid: [-0.17, 1.4, 0.06], iris: [-0.2, 1.4, 0], lash: [-0.2, 1.4, 0.1],
  m_eye: [-0.15, 1.7, 0.06], m_line: [-0.2, 1.5, 0.12], m_blush: [-0.4, 2.4, 0.1], m_lip: [-0.72, 1.5, 0.08], stamp: [-0.18, 2.6, 0], ink: [-0.15, 2.9, 0.25],
  style: [-0.35, 5.2, 0.62], bang: [0.16, 3, 0.16], len: [-0.95, 6.4, 0.95], tint: [-0.2, 4.7, 0.6],
  shape_b: [0.455, 1.32, 0.3, 1], upper: [0.71, 0.72, 0.24, 1], lower: [0.25, 0.8, 0.34, 1], skin: [0.74, 0.66, 0.24, 1],
  whole: [0.455, 1.32, 0.3, 1],
};
// 실제 같은 얼굴은 이목구비의 자리가 달라 따로 잡는다
const REAL_VIEW = {
  face: [-0.32, 3.1, 0.2], head: [0.1, 3.2, 0.3], temple: [0.2, 2.9, 0.5], chin: [-0.8, 2.3, 0.4], jaw: [-0.72, 2.4, 0.62], cheek: [-0.42, 2.3, 0.55], nose: [-0.32, 1.45, 0.6], ridge: [-0.2, 1.6, 0.9], mouth: [-0.78, 1.35, 0.14], lips: [-0.78, 1, 0.2], brow: [0.08, 1.5, 0.1], ear: [-0.2, 2.1, 1.3], beard: [-0.6, 2.4, 0.2], skew: [-0.32, 2.9, 0], flesh: [-0.35, 2.1, 0.35], touch: [-0.35, 2.7, 0.3],
  shape: [-0.06, 1.35, 0.05], corner: [-0.08, 1.05, 0.12], lid: [-0.06, 1.05, 0.16], iris: [-0.08, 0.95, 0], lash: [-0.06, 1.1, 0.12], m_eye: [-0.04, 1.35, 0.08], m_line: [-0.06, 1.2, 0.12], m_blush: [-0.4, 2.2, 0.15], m_lip: [-0.76, 1.15, 0.1], stamp: [-0.3, 2.6, 0], ink: [-0.3, 2.9, 0.25], pick: [-0.42, 4.2, 0.22], photo: [-0.3, 2.9, 0],
};
// 빛: 하늘빛·땅빛·세기, 비추는 빛의 색·세기·자리
export const LIGHTS = [
  { id: 'day', n: '한낮', hemi: [0xe4ecff, 0xa69a92, 1.55], key: [0xfff3e0, 1.9, [2.5, 4, 3.5]] },
  { id: 'dusk', n: '노을', hemi: [0xffd8c8, 0x8a6a8a, 1.3], key: [0xffb27a, 2.2, [4, 1.8, 2.6]] },
  { id: 'lamp', n: '등불', hemi: [0x7a78a8, 0x5a3a2a, 0.85], key: [0xffc27a, 2, [-1.6, 1.2, 3.4]] },
  { id: 'moon', n: '달밤', hemi: [0x9ab4f0, 0x3a4470, 1.05], key: [0xc8dcff, 1.5, [-2.5, 4.5, 2]] },
];
// 이 자리를 볼 때는 머리카락을 걷고 본다(고른 머리는 그대로)
const LIFT = new Set(['ear', 'head', 'brow']);
const TRACED = new Set(['photo', 'face', 'head', 'temple', 'chin', 'jaw', 'cheek', 'nose', 'ridge', 'mouth', 'lips', 'brow', 'ear', 'beard', 'skew', 'flesh', 'touch', 'shape', 'corner', 'lid', 'iris', 'lash']);
const REACH_PX = 27, STEP_PX = 5, FAST = 15, CALM = 32;
const _m4 = new THREE.Matrix4(), _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class FaceStage {
  // look(부호 만들 값, 맨머리로): 모습 글.  pad(): 판이 가린 만큼 [오른쪽, 아래] px.  grab(점)·drag(점, 가로, 세로, 앞뒤)·place(무늬 번호, x, y)·drop(): 빚는 동안 부른다
  constructor({ classId, seed, look, pad, grab, drag, place, drop, tap }) {
    Object.assign(this, { classId, seed, look, pad, cb: { grab, drag, place, drop, tap } });
    this.dots = h('div', { class: 'fr-dots' }); this.say = h('div', { class: 'fr-say' }); this.el = h('div', { class: 'fr-stage' });
    this.model = null; this.alt = null; this.dead = false; this.raf = 0; this.last = 0; this.cost = 60;
    this.spin = 0; this.tip = 0; this.zoom = 1; this.panY = 0; this.view = VIEW.pick; this.now = [...VIEW.pick]; this.mix = 0; this.region = 'pick'; this.bare = true; this.expr = ''; this.act = ''; this.sel = -1; this.points = true;
    this.pool = []; this.live = []; this.touch = new Map(); this.held = null;
    try { this.r = makeRenderer(); } catch { this.r = null; this.el.appendChild(h('p', { class: 'muted small' }, '이 기기에서는 미리보기를 띄울 수 없습니다.')); return; }
    this.sheet = h('div', { class: 'fr-sheet' }); this.trace = null; this.el.append(this.r.domElement, this.sheet, this.dots, this.say);
    this.studio = new Studio(22); this.lights(LIGHTS[0]);
    for (const [k, fn] of [['pointerdown', this.down], ['pointermove', this.move], ['pointerup', this.up], ['pointercancel', this.up]]) this.el.addEventListener(k, fn.bind(this));
    this.el.addEventListener('wheel', (e) => { this.zoom = clamp(this.zoom * Math.exp(e.deltaY * 0.0012), 0.4, 2.6); e.preventDefault(); }, { passive: false });
    this.frame = this.frame.bind(this); this.raf = requestAnimationFrame(this.frame);
  }

  lights(L) {
    const { hemi, key } = this.studio; this.light = L;
    hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2];
    key.color.set(L.key[0]); key.intensity = L.key[1]; key.position.set(...L.key[2]);
  }

  // 보는 자리와 보일 점을 바꾼다. 같은 자리면 돌려 둔 각도를 지킨다
  focus(region) {
    if (region === this.region) return;
    const was = this.lifted; this.region = region; if (was !== this.lifted) this.hard ||= performance.now(); this.see(); this.zoom = 1; this.panY = 0; this.tip = 0;
    this.spin = Math.atan2(Math.sin(this.spin), Math.cos(this.spin)) * 0.15;
  }
  see() { this.view = (this.f?.real && REAL_VIEW[this.region]) || VIEW[this.region] || VIEW.face; }
  whole(on) { this.wide = on; if (this.lifted) this.hard ||= performance.now(); this.zoom = 1; this.panY = 0; this.tip = 0; this.showArms(); }
  showArms() { for (const m of [this.model, this.alt]) for (const w of m?.weaponMeshes || []) w.visible = !!this.wide; }

  // 새 모습. live: 막대나 점을 끄는 중(가볍게 고치고, 놓으면 제대로 짓는다)
  set(f, live = false, force = false) {
    const d = !this.f || force ? 3 : changeOf(this.f, f);
    const kind = this.f?.real; this.f = f; this.liveNow = live; if (kind !== f.real) this.see();
    if (d) { const s = applyFace({}, f), S = STYLE[s.imp][f.sex ? 'f' : 'm']; const o = { ...S, ...s.face }; this.o = { ...o, browIn: o.eyeX + (o.browX || 0) - o.browL * 0.5, browY: o.eyeY + o.eyeH * 0.5 + (o.T || 0) + o.browGap, hrB: amount(f, 'hrB'), hrS: amount(f, 'hrS'), hrL: amount(f, 'hrL') }; }
    const t = performance.now();
    if (d === 1) this.soft = true; else if (d === 2) { this.soft = true; this.hard ||= t + (live ? 240 : 0); if (live) this.hard = t + 240; } else if (d === 3) this.hard ||= Math.max(t, (this.builtAt || 0) + (live ? this.cost * 1.1 : 0));
    if (!live && this.rough) this.hard ||= t; if (!live && this.lo) this.soft = true;
    if (d && this.model) this.model._blink = 1.6;
  }
  // 사진 겹쳐 보기: { cv 얼굴만 잘라 낸 사진, pose 그 사진의 고개 방향과 자리, alpha 짙기 }. 얼굴과 눈을 다듬는 동안 같은 각도에서 겹쳐 보인다
  setTrace(t) { const on = !!t && t.cv !== this.trace?.cv; this.trace = t; if (!t) this.sheet.replaceChildren(); else if (on) this.sheet.replaceChildren(t.cv); if (t) t.cv.style.opacity = t.alpha; }
  get tracing() { const t = this.trace; return !!(t && t.on && !this.wide && !this.alt && this.model?.real && TRACED.has(this.region)); }
  aimTrace(m, w, hh, padR, padB) {
    const { pose, cv } = this.trace, R = pose.R, at = m.body.real.at, K = DM * (at.k || 1), D = 1 / clamp(pose.k, 0.02, 0.32), px = Math.min((hh - padB) / 2.7, (w - padR) / 2.5) / this.zoomS, c = this.studio.cam;
    _a.set(at.hc[0] - MID[0] * K + R[6] * D * K, at.hc[1] - MID[1] * K + R[7] * D * K, at.hc[2] - MID[2] * K + R[8] * D * K);
    _m4.set(R[0], R[3], R[6], _a.x, R[1], R[4], R[7], _a.y, R[2], R[5], R[8], _a.z, 0, 0, 0, 1).premultiply(m.bones[m.I.head].matrixWorld).decompose(c.position, c.quaternion, _b);
    const down = -0.02 * hh + this.panY * hh; c.fov = (2 * Math.atan(hh / px / 2 / D) * 180) / Math.PI; c.aspect = w / hh; c.near = 0.05; c.setViewOffset(w, hh, padR / 2, padB / 2 + down, w, hh); c.updateMatrixWorld();
    const k = px / pose.s, x = (w - padR) / 2 - pose.tx * k, y = (hh - padB) / 2 - down - pose.ty * k; cv.style.width = cv.width * k + 'px'; cv.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }
  get lifted() { return this.lift ?? LIFT.has(this.region); }
  text(f = this.f) { return this.look(this.lifted && !this.wide ? { ...f, bang: 9, hair: 3, hrS: -FINE, hrB: 0 } : f, this.bare); }

  build(live) {
    const t0 = performance.now(), fine = live && this.cost > 90 ? 0 : 1; let m;
    this.hard = 0; this.soft = this.lo = false;
    try { m = createCharacter({ classId: this.classId, look: this.text(), seed: this.seed, fine, solo: 1 }); } catch (e) { console.error('꾸미기 미리보기 실패', e); return; }
    if (this.model) { m.takeOver(this.model); this.model.dispose(); }
    this.model = m; this.rough = !fine; this.calm(m); m.setExpr(this.expr); this.studio.scene.add(m.group); this.showArms();
    if (this.alt) m.group.visible = false;
    this.builtAt = performance.now(); if (fine) this.cost = this.cost * 0.5 + (this.builtAt - t0) * 0.5;
  }
  calm(m) { m._idleT = 1e9; if (m.real) m.real.fixed = true; if (m.gait) m.gait = { ...m.gait, look: 0, idle: 0.35 }; }
  // 처음 모습과 견주기: 누르고 있는 동안만 보인다
  compare(f) {
    if (!this.model) return;
    if (!f) { if (this.alt) { this.alt.dispose(); this.alt = null; this.model.group.visible = true; } return; }
    this.alt = createCharacter({ classId: this.classId, look: this.text(f), seed: this.seed, fine: 1 }); this.alt.takeOver(this.model); this.calm(this.alt); this.alt.setExpr(this.expr);
    this.studio.scene.add(this.alt.group); this.model.group.visible = false; this.showArms();
  }
  setExpr(e) { this.expr = e; this.model?.setExpr(e); }
  setAct(a) { const m = this.model; this.act = a; if (!m) return; m.stop?.(); m.setSit?.(null); m.setMove(a === 'walk' ? 0.42 : a === 'run' ? 1 : 0); if (a && a !== 'walk' && a !== 'run') m.emote(a, 0); if (this.expr) m.setExpr(this.expr); }

  // ---------------------------------------------------------- 손
  at(e) { const r = this.el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  down(e) {
    if (e.target.closest?.('button')) return;
    const [x, y] = this.at(e); this.touch.set(e.pointerId, { x, y, x0: x, y0: y }); this.el.setPointerCapture?.(e.pointerId);
    if (this.touch.size > 1) { this.release(); this.pinch = null; return; }
    let best = REACH_PX, hit = null;
    if (this.points && !this.alt) for (const q of this.live) { const l = Math.hypot(q.x - x, q.y - y) - (q.h.decal === this.sel ? 8 : 0); if (l < best) { best = l; hit = q; } }
    if (!hit) return;
    this.held = { h: hit.h, s: hit.s, x, y, ox: hit.x - x, oy: hit.y - y, dep: 0 }; this.cb.grab?.(hit.h);
    this.model && (this.model._blink = 3);
  }
  move(e) {
    const p = this.touch.get(e.pointerId); if (!p) return;
    const [x, y] = this.at(e), dx = x - p.x, dy = y - p.y; p.x = x; p.y = y;
    if (this.touch.size > 1) {
      const [a, b] = [...this.touch.values()], l = Math.hypot(a.x - b.x, a.y - b.y), my = (a.y + b.y) / 2;
      if (this.pinch) { this.zoom = clamp(this.zoom * (this.pinch.l / Math.max(20, l)), 0.4, 2.6); this.panY = clamp(this.panY + (my - this.pinch.y) / (this.el.clientHeight || 1) * this.span, -1.2, 1.2); }
      this.pinch = { l, y: my }; return;
    }
    const H = this.held;
    if (!H) { this.spin += dx * 0.0105; this.tip = clamp(this.tip + dy * 0.006, -0.55, 0.85); return; }
    if (H.h.decal !== undefined) { const q = this.surface(x + H.ox, y + H.oy); if (q) this.cb.place?.(H.h.decal, ...q); return; }
    // 앞에서는 가로로 끌면 너비, 옆에서는 가로로 끌면 앞뒤가 바뀐다
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), deep = H.h.z && (Math.abs(s) > 0.6 || !H.h.x), mx = x - H.x, my = H.y - y;
    this.cb.drag?.(H.h, deep ? 0 : Math.round((mx * (H.s || 1) * (c < 0 ? -1 : 1)) / STEP_PX), Math.round(my / STEP_PX), deep ? Math.round((mx * (Math.abs(s) > 0.2 ? Math.sign(s) : H.s || 1)) / STEP_PX) : 0);
  }
  up(e) {
    const p = this.touch.get(e.pointerId); this.touch.delete(e.pointerId); this.pinch = null;
    if (p && !this.held && !this.touch.size && e.type === 'pointerup' && Math.hypot(p.x - p.x0, p.y - p.y0) < 7) { const q = this.surface(p.x, p.y); if (q) this.cb.tap?.(...q); }
    if (!this.touch.size) this.release();
  }
  release() { if (this.held) { this.held = null; this.cb.drop?.(); } }

  // ---------------------------------------------------------- 자리 셈
  // 머리 중심에서 잰 자리(R) → 화면
  headPoint(x, y, z, out) { const m = this.model, d = m.body.dims, R = d.headR; return m.bones[m.I.head].localToWorld(out.set(x * R, d.headY + y * R, 0.012 + z * R)); }
  toScreen(v) { v.project(this.studio.cam); return [(v.x * 0.5 + 0.5) * this.w, (0.5 - v.y * 0.5) * this.hh]; }
  // 화면의 자리 → 얼굴 위의 자리(R). 얼굴 밖이면 null
  surface(px, py) {
    const m = this.model; if (!m) return null;
    const d = m.body.dims, R = d.headR, bone = m.bones[m.I.head], ndc = [(px / this.w) * 2 - 1, 1 - (py / this.hh) * 2];
    const loc = (z, out) => { out.set(ndc[0], ndc[1], z).unproject(this.studio.cam); bone.worldToLocal(out); return out.set(out.x / R, (out.y - d.headY) / R, (out.z - 0.012) / R); };
    if (m.real) { const o = bone.worldToLocal(_a.set(ndc[0], ndc[1], -1).unproject(this.studio.cam)), e = bone.worldToLocal(_b.set(ndc[0], ndc[1], 1).unproject(this.studio.cam)).sub(o).normalize(), q = m.body.real.pick(o, e); return q && [clamp(q[0], -1.05, 1.05), clamp(q[1], -1.05, 1.05)]; }
    loc(-1, _a); loc(1, _b); _b.sub(_a).normalize();
    const mid = -_a.dot(_b); let was = null;
    for (let i = 0; i <= 90; i++) {
      const t = mid - 1.5 + i / 30, x = _a.x + _b.x * t, y = _a.y + _b.y * t, z = _a.z + _b.z * t, dep = depthAt(x, y, m.body.sk), g = dep == null ? null : z - dep;
      if (g != null && g <= 0) { if (was == null) return null; return [clamp(x, -1, 1), clamp(y, -1, 1)]; }
      was = g ?? was;
    }
    return null;
  }

  // 지금 보일 점들의 자리
  place() {
    const m = this.model, out = this.live = []; if (!m || !this.points || this.alt || this.wide || !this.o) return;
    const real = m.body.real, bone = m.bones[m.I.head], onHead = (v) => bone.localToWorld(v);
    const eye = this.studio.cam.position, C = this.headPoint(0, 0, 0, _b).clone(), far = C.distanceTo(eye);
    const add = (hd, s, v, ahead) => { if (ahead != null && v.distanceTo(eye) > ahead) return; const [x, y] = this.toScreen(v); if (x > 6 && y > 6 && x < this.w - this.padR - 6 && y < this.hh - 6) out.push({ h: hd, s, x, y }); };
    if (this.region === 'stamp') {
      for (let i = 0; i < DECAL_MAX; i++) if (this.f[`d${i}k`]) { const x = (this.f[`d${i}x`] / POS) * DECAL_REACH, y = (this.f[`d${i}y`] / POS) * DECAL_REACH; this.STAMP ||= [0, 1, 2, 3].map((n) => ({ decal: n, n: '무늬' })); add(this.STAMP[i], 1, real ? onHead(real.plane(x, y, _v)) : this.headPoint(x, y, depthAt(x, y, m.body.sk) ?? 0.4, _v), far + 0.01); }
      return;
    }
    const d = m.body.dims, sk = m.body.sk, R = d.headR;
    for (const H of real ? REAL_HANDLES : HANDLES) {
      if (!(H.tags ||= H.r.split(' ')).includes(this.region)) continue;
      for (const s of H.both ? [1, -1] : [1]) {
        if (H.bone) { const b = Array.isArray(H.bone) ? H.bone[s > 0 ? 0 : 1] : H.bone, [x, y, z] = H.off(d); add(H, s, m.bones[m.I[b]].localToWorld(_v.set(x * s, y, z))); }
        else if (H.p) { const v = onHead(real.spot(H.p[0] * s, H.p[1], _v)); add(H, s, H.p[0] && H.p[0] < 0.2 && s * Math.sin(this.yaw) > 0.35 ? _v.set(0, -99, 0) : v, H.far ? far + R * 0.2 : far - R * 0.12); }
        else if (H.ear !== undefined) add(H, s, this.headPoint(s * (sk.W[2] + 0.06 + 0.1 * Math.max(0, sk.erO || 0)), -0.2 + H.ear * (1 + 0.3 * (sk.erS || 0)) * (H.ear > 0 ? 0.8 + 1.1 * Math.max(0, sk.erP || 0) : 1), -0.1, _v), far + R * 0.2);
        else { const [x, y, z] = H.at(sk, this.o), dep = z ?? depthAt(x, y, sk); if (dep != null) add(H, s, H.both && x < 0.2 && s * Math.sin(this.yaw) > 0.3 ? _v.set(0, -99, 0) : this.headPoint(x * s, y, dep, _v), H.air ? null : far - R * 0.08); }
      }
    }
  }
  paint() {
    const L = this.live, held = this.held;
    while (this.pool.length < L.length) { const e = h('i', { class: 'fr-dot' }); this.pool.push(e); this.dots.appendChild(e); }
    this.pool.forEach((e, i) => { const q = L[i]; if (!q) { if (e.style.display !== 'none') e.style.display = 'none'; return; } e.style.display = ''; e.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px)`; e.className = 'fr-dot' + (held ? held.h === q.h ? ' on' : ' dim' : '') + (q.h.decal !== undefined ? q.h.decal === this.sel ? ' stamp sel' : ' stamp' : ''); });
  }

  frame(t) {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    if (t - this.last < (this.touch.size || this.liveNow ? FAST : CALM) - 4 || !this.f || !this.el.isConnected) return;
    const dt = Math.min(0.06, (t - this.last) / 1000), w = this.el.clientWidth, hh = this.el.clientHeight; this.last = t;
    if (w < 8 || hh < 8) return;
    if (this.w !== w || this.hh !== hh) { this.w = w; this.hh = hh; this.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); this.r.setSize(w, hh, false); }
    const T = performance.now();
    if (!this.model || (this.hard && T >= this.hard)) this.build(this.liveNow);
    else if (this.soft) { this.soft = false; this.lo = this.liveNow; if (reface(this.model, this.text(), this.seed, this.liveNow)) this.model._look(this.model._shut); else this.build(this.liveNow); }
    const m = this.alt || this.model; if (!m) return;
    const V = this.wide ? VIEW.whole : this.view, k = 1 - Math.exp(-dt * 8), N = this.now, H = V === VIEW.shape_b || V === VIEW.whole ? 1.78 : m.stature, body = V[3] ? 1 : 0, R = m.body.dims.headR * (m.scale || 1);
    m.lookYaw = 0; m.update(dt); this.mix += (body - this.mix) * k;
    const goal = body ? [V[0] * H, V[1] * H, V[2]] : [V[0] * R, V[1] * R, V[2]]; if (this.first === undefined) { this.first = 1; this.now = goal; this.mix = body; }
    for (let i = 0; i < 3; i++) this.now[i] += (goal[i] - this.now[i]) * k;
    this.zoomS = (this.zoomS ?? 1) + (this.zoom - (this.zoomS ?? 1)) * Math.min(1, k * 1.8); this.tipS = (this.tipS || 0) + (this.tip - (this.tipS || 0)) * Math.min(1, k * 2);
    this.yaw = this.now[2] + this.spin; m.group.rotation.y = this.yaw;
    const [padR, goB] = this.pad(), padB = this.padB = this.padB === undefined ? goB : this.padB + (goB - this.padB) * k; this.padR = padR;
    const aspect = (w - padR) / (hh - padB), c = this.mix < 0.999 ? m.headCenter(_a) : _a.set(0, 0, 0), near = 1 - this.mix, span = this.span = Math.max(this.now[1], (this.now[1] * (this.mix > 0.5 ? 0.5 : 0.82)) / aspect) * this.zoomS;
    const over = this.tracing; if (over !== this.traced) { this.traced = over; this.sheet.classList.toggle('on', over); if (!over) this.studio.cam.fov = 22; }
    if (over) { m.group.rotation.y = 0; m.group.updateMatrixWorld(true); this.yaw = Math.asin(clamp(this.trace.pose.R[2], -1, 1)); this.aimTrace(m, w, hh, padR, padB); }
    else this.aim(c.x * near, c.y * near + this.now[0] + this.panY * span, c.z * near * 0.5, (span * hh) / (hh - padB), w, hh, padR, padB, near * 0.12);          // 얼굴은 눈높이보다 조금 위에서
    this.studio.render(this.r); this.place(); this.paint();
  }
  aim(x, y, z, span, w, hh, padR, padB, up = 0) {
    const c = this.studio.cam, D = span / (2 * Math.tan((c.fov * Math.PI) / 360)), a = (this.tipS || 0) + up; c.aspect = w / hh; c.near = Math.max(0.02, D - 1.6);
    c.position.set(x, y + Math.sin(a) * D, z + Math.cos(a) * D); c.lookAt(x, y, z); c.setViewOffset(w, hh, padR / 2, padB / 2, w, hh); c.updateMatrixWorld();
  }

  destroy() {
    if (this.dead) return;
    this.dead = true; cancelAnimationFrame(this.raf); this.alt?.dispose(); this.model?.dispose(); this.alt = this.model = null;
    if (this.r) { this.r.dispose(); this.r.forceContextLoss?.(); this.r = null; }
    this.el.remove();
  }
}
