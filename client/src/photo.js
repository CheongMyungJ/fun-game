// 사진 찍기: 내 캐릭터(와 동료)를 세워 놓고 자세·표정·배경·빛·색감·틀을 골라 찍는다.
// 배경을 바꾸면 화면에서만 그곳으로 옮겨 간다(서버에는 알리지 않으며, 끝나면 서 있던 자리로 돌아온다).
import * as THREE from 'three';
import { EMOTES, EMOTE } from '@shared/emotes.js';
import { MATES, MATE_IDS } from '@shared/mates.js';
import { wornLook } from '@shared/matestory.js';
import { kitOf, getAction } from '@shared/classes.js';
import { lookString } from '@shared/looks.js';
import { areaAt } from '@shared/world.js';
import { clamp, angleDiff } from '@shared/noise.js';
import { createCharacter } from './models/character.js';
import { strHash } from './models/util.js';
import { groundAt } from './engine/terrain.js';
import { buildingHeightAt } from './engine/scatter.js';
import { state } from './state.js';
import { h } from './ui/dom.js';
import { uiIcon } from './ui/icons.js';
import { emotePic, playerPic } from './ui/portrait.js';
import { skillArt } from './ui/skillart.js';
import { matePic } from './ui/p_mates.js';
import { drawFrame, FRAMES } from './photoframe.js';
import { PHOTO_SPOTS } from './photospots.js';

const POSES = [['p_back', '뒷짐'], ['p_hip', '허리에 손'], ['p_chin', '턱 괴기'], ['p_jump', '폴짝']];
export const HOLD = { wave: 1.2, bow: 0.95, deepbow: 3, point: 1.2, clap: 1.1, cheer: 1.1, laugh: 1.5, heart: 1.4, thumb: 1.2, flex: 1.4, wow: 0.9, shrug: 1.1, cry: 1.6, angry: 1.1, stretch: 1.7 };
const FACES = [['', '자세대로'], ['none', '담담'], ['smile', '미소'], ['joy', '눈웃음'], ['laugh', '활짝'], ['bright', '반짝'], ['wink', '윙크'], ['proud', '흐뭇'], ['wow', '깜짝'], ['sad', '시무룩'], ['cry', '울음'], ['angry', '씩씩'], ['doze', '졸림']];
const TIMES = [[null, '지금'], [0.268, '새벽'], [0.45, '한낮'], [0.735, '해 질 녘'], [0.92, '밤']];
const SKIES = [['', '지금'], ['clear', '맑음'], ['rain', '비'], ['snow', '눈'], ['fog', '안개']];
const BLURS = [[0, '없음'], [0.011, '조금'], [0.026, '많이']];
const CROPS = [[0, '화면 그대로'], [1, '네모'], [0.8, '세로'], [9 / 16, '길게']];
// 색감: 채도, 대비, 어두운 곳 색, 밝은 곳 색, [옛 사진, 먹그림, 부드러운 빛, 밝기], 전체 색
const TONES = [
  ['', '그대로'],
  ['clear', '또렷하게', { sat: 1.16, con: 0.16, tone: [0, 0, 0, 1.03] }],
  ['soft', '보드랍게', { sat: 0.98, con: -0.12, lo: [1.06, 1.03, 1.08], tone: [0, 0, 0.28, 1.12] }],
  ['spring', '봄날', { sat: 1.04, con: -0.06, lo: [1.1, 0.98, 1.08], hi: [1.03, 0.98, 1.0], tone: [0, 0, 0.2, 1.1] }],
  ['glow', '노을빛', { sat: 1.08, con: 0.06, lo: [1.06, 0.94, 1.02], hi: [1.1, 1.0, 0.86], tone: [0, 0, 0.14, 1.02] }],
  ['dawn', '새벽빛', { sat: 0.88, con: 0.06, lo: [0.84, 0.96, 1.2], hi: [0.94, 1.0, 1.08], tone: [0, 0, 0.1, 1.04] }],
  ['deep', '깊은 밤', { sat: 0.8, con: 0.34, lo: [0.78, 0.9, 1.16], hi: [1.02, 1, 0.98], vig: 0.3, tone: [0, 0, 0, 0.92] }],
  ['old', '옛 사진', { sat: 1, con: 0.06, vig: 0.25, tone: [0.92, 0, 0.08, 1.04] }],
  ['ink', '먹그림', { sat: 1, con: 0, vig: -0.2, tone: [0, 1, 0, 1.12] }],
];
const TONE = Object.fromEntries(TONES.map((t) => [t[0], t[2]]));
const TABS = [['pose', '자세'], ['face', '표정'], ['mate', '동료'], ['spot', '배경'], ['light', '빛'], ['tone', '색감'], ['frame', '틀']];
const SEAT = [[0.98, -0.22, -0.2], [-0.98, -0.22, 0.2], [1.85, -0.62, -0.32], [-1.85, -0.62, 0.32]];     // 함께 서는 자리 [오른쪽, 앞, 안쪽으로 튼 정도]
const _v = new THREE.Vector3();

export class Photo {
  constructor(game) { this.game = game; this.on = false; this.guests = new Map(); }

  // 찍을 수 없을 때는 까닭을 알린다
  _why() {
    const g = this.game, me = g.ents.me;
    if (!me || state.me.dead || g.pro.on) return '지금은 사진을 찍을 수 없습니다.';
    if (g.foughtAt && g.ents.clock - g.foughtAt < 5) return '싸움이 끝난 뒤에 찍을 수 있습니다.';
    if (me.horse) return '말에서 내려야 찍을 수 있습니다.';
    if (g.inn.sit) return '자리에서 일어나야 찍을 수 있습니다.';
    if (g.angler.S || g.player.gather || g.home.decor.on || g.dun.stage) return '하던 일을 마치고 찍어 보세요.';
    return '';
  }
  open() {
    if (this.on) return;
    const g = this.game, me = g.ents.me, why = this._why();
    if (why) { g.hud.toast(why); return; }
    if (state.auto) g.player.setAuto(false);
    g.nav.stop(); g.player.halt?.(); g.player.vx = g.player.vz = 0; g.input.reset(); me.model.setMove(0); me.model.stop?.();
    this.on = true; this.frozen = false; this.hp = state.me.hp; this.home = null; this.tab ||= 'pose';
    this.o = { pose: '', face: '', eye: true, arm: false, mates: state.mates.on.filter((id) => state.mates.own[id]).slice(0, 1), spot: '', time: null, sky: '', lamp: false, blur: 0, tone: '', frame: 'name', crop: 0, folk: true };
    this.v = { yaw: me.r + Math.PI + 0.3, pitch: 0.05, dist: 4.5, side: 0, up: -0.24 };
    this.keep = { yaw: g.cam.yaw, pitch: g.cam.pitch };
    this.canGo = !state.run && !state.room && !g.inn.indoor && !['trial', 'dun'].includes(state.area?.kind);
    g.world.setPhoto(true);
    document.body.classList.add('shooting');
    this._ui(); this._mates(); this._pose();
    // 뒤가 막혀 있으면 트인 쪽에서 본다
    const open = (a) => { let d = 0.6; while (d < 4.4 && !(buildingHeightAt(me.x - Math.sin(a) * d, me.z - Math.cos(a) * d) > 0.6)) d += 0.4; return d; };
    if (open(this.v.yaw) < 3.6) { let best = 0, at = this.v.yaw; for (let i = 0; i < 8; i++) { const a = this.v.yaw + i * 0.785, d = open(a) - Math.min(i, 8 - i) * 0.05; if (d > best) { best = d; at = a; } } this.v.yaw = at; this._face(at + Math.PI); }
  }
  close(back = true) {
    if (!this.on) return;
    const g = this.game, me = g.ents.me;
    this.on = false; this.el?.remove(); this.el = null; this.sheet?.remove(); this.sheet = null;
    for (const a of this.guests.values()) this._drop(a);
    this.guests.clear();
    g.world.lights.setGroup('photo', []);
    if (me) {
      if (back && this.home) this._put(this.home);
      me.model.holdAt = undefined; me.model.stop(); me.model.setExpr(''); me.model._stow?.(false); me.model._weaponHidden = false; me.model._applyWeaponVis?.();
    }
    g.world.setPhoto(false); g.world.resize();
    g.cam.free = null; g.cam.yaw = this.keep.yaw; g.cam.pitch = this.keep.pitch; g.cam.dist = g.cam.targetDist; g.cam.initialized = false;
    document.body.classList.remove('shooting');
    this.home = null; g._wxAt = null; g.areaAcc = 1;
  }
  toggleFreeze() { this.frozen = !this.frozen; this._mark(); }

  // ---------------------------------------------------------------- 사람들
  _put(p) {
    const me = this.game.ents.me;
    me.x = me.tx = me.stepX = p.x; me.z = me.tz = me.stepZ = p.z; me.r = me.tr = p.r; me.y = this.game.ents.floorOf(me);
    me.group.position.set(me.x, me.y, me.z); me.group.rotation.y = me.r;
    Object.assign(state.me, { x: me.x, z: me.z, r: me.r }); this.game.player.lastSent = { x: this.home?.x ?? me.x, z: this.home?.z ?? me.z, r: this.home?.r ?? me.r, m: 0 };
    this.game.cam.initialized = false;
  }
  _face(r) { const me = this.game.ents.me; me.r = me.tr = state.me.r = r; }
  _spot(id) {
    const me = this.game.ents.me, p = PHOTO_SPOTS.find((s) => s.id === id);
    this.o.spot = id;
    if (!p) { if (this.home) { this._put(this.home); this.home = null; } } else { this.home ||= { x: me.x, z: me.z, r: me.r }; this._put(p); }
    const r = me.r; this.v = { yaw: r + Math.PI + (p?.turn ?? 0.3), pitch: p?.pitch ?? 0.05, dist: p?.dist ?? 4.5, side: p?.side ?? 0, up: p?.up ?? -0.24 };
    this.jump = true;
  }
  // 함께 찍는 동료: 들판에서 따라다니는 이와 따로, 사진을 위해 옆에 세운다
  _mates() {
    const want = this.o.mates.slice(0, SEAT.length);
    for (const [id, a] of this.guests) if (!want.includes(id)) { this._drop(a); this.guests.delete(id); }
    for (const id of want) if (!this.guests.has(id)) {
      const d = MATES[id], m = createCharacter({ classId: d.cls, look: wornLook(id, state.mates.own[id]), seed: strHash(d.name) });
      m.inWorld = true; m.group.rotation.order = 'YXZ'; m.setOutline?.(true);
      this.game.world.scene.add(m.group); this.guests.set(id, { id, model: m, group: m.group });
    }
  }
  _drop(a) { a.group.removeFromParent(); a.model.dispose?.(); }
  _models() { return [this.game.ents.me.model, ...[...this.guests.values()].map((a) => a.model)]; }

  _pose() {
    const k = this.o.pose; this.frozen = false;
    for (const m of this._models()) this._strike(m, k);
  }
  _strike(m, k) {
    m.holdAt = undefined;
    if (!k) { m.stop(); m.setExpr(''); }
    else if (k.startsWith('a:')) {
      // 기술의 한 순간. 동료는 제 무기의 같은 차례 기술로 맞선다
      const i = +k.slice(2), kit = kitOf(m.classId, m === this.game.ents.me.model ? state.me.two : 0), a = getAction(m.classId, i < 0 ? kit.ult : kit.skills[i]);
      m.play(a.anim, a.dur); m.holdAt = Math.max(0.12, Math.min(a.dur * 0.62, (a.hits?.[0]?.t ?? a.dur * 0.42) - 0.03)); m.setExpr('angry');
    } else if (k.startsWith('p_')) { m.play(k, 2); m.setExpr(''); }
    else { m.emote(k, 0); m.holdAt = HOLD[k]; }
    this._arm(m, k);
  }
  _arm(m, k) {
    if (!m._stow) return;
    const fight = k.startsWith('a:'), hand = !k || fight, on = this.o.arm || fight;
    m._stow(on && !hand); m._weaponHidden = !on; m._applyWeaponVis();
  }

  // ---------------------------------------------------------------- 매 프레임
  // 카메라와 자리. 사람들의 시간(멈춤)은 game._play 가 frozen 을 보고 정한다
  step(dt) {
    const g = this.game, me = g.ents.me, v = this.v;
    if (state.me.dead || state.me.hp < this.hp - 0.5 || me.horse) { const hurt = state.me.hp < this.hp - 0.5; this.close(); if (hurt) g.hud.toast('위험합니다! 사진을 그만 찍습니다.'); return; }
    this.hp = state.me.hp;
    const H = me.model.height || 1.75, y = g.ents.floorOf(me), rx = -Math.cos(v.yaw), rz = Math.sin(v.yaw);
    v.pitch = clamp(v.pitch, -0.42, 1.25); v.dist = clamp(v.dist, 1.05, 13); v.side = clamp(v.side, -2.6, 2.6); v.up = clamp(v.up, -0.75, 2.4);
    // 가까이 갈수록 얼굴로, 물러나면 몸 가운데로 겨눈다. 땅이나 집에 막히면 먼저 위로 들고, 그래도 막히면 다가선다
    const tx = me.x + rx * v.side, tz = me.z + rz * v.side, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    let d = v.dist, pitch = v.pitch, ty = 0;
    for (let i = 0; i < 40; i++) {
      ty = y + H * (0.86 - 0.3 * clamp((d - 1.1) / 2.6, 0, 1)) + v.up;
      const cp = Math.cos(pitch), cx = tx - fx * cp * d, cz = tz - fz * cp * d, cy = ty + Math.sin(pitch) * d, b = buildingHeightAt(cx, cz);
      if (d < 0.8 || (cy > Math.max(groundAt(cx, cz), me.deck ? -99 : -0.4) + 0.16 && !(b && cy < y + b && !state.room))) break;
      if (pitch < v.pitch + 0.32) pitch += 0.04; else d *= 0.93;
    }
    const F = { x: tx, y: ty, z: tz, yaw: v.yaw, pitch, dist: d, fov: 38 }, c = g.cam;
    if (this.jump || !c.free) { this.jump = false; Object.assign(c, { tx, ty, tz, yaw: v.yaw, pitch, dist: d }); }
    c.free = F;
    const cam = g.world.camera.position; this.eye = { x: cam.x, y: cam.y, z: cam.z, height: 0 };
    // 등불: 찍는 이가 들고 있는 빛
    if (this.o.lamp) { const L = this.lampAt ||= { s: 1, bare: true, i: 1.1 }; L.x = cam.x + (me.x - cam.x) * 0.45 - rx * 0.9; L.z = cam.z + (me.z - cam.z) * 0.45 - rz * 0.9; L.y = Math.max(y + 1.9, cam.y + 0.5); if (this.lit !== L) { this.lit = L; g.world.lights.setGroup('photo', [L]); } } else if (this.lit) { this.lit = null; g.world.lights.setGroup('photo', []); }
    const post = g.world.post; post.blur = this.o.blur; post.focus = Math.hypot(cam.x - me.x, cam.y - (y + H * 0.8), cam.z - me.z);
  }
  // 사람들이 다 움직인 뒤
  after(dt) {
    const g = this.game, me = g.ents.me, o = this.o;
    for (const e of g.ents.map.values()) { if (e.isMe || !e.group) continue; if (e.mate || !o.folk) { e.group.visible = false; if (e.horse) e.horse.group.visible = false; } }
    if (!o.folk) for (const a of g.townlife.list) if (a.kind === 'man' || a.kind === 'work') a.group.visible = false;
    let i = 0;
    const s = Math.sin(me.r), c = Math.cos(me.r);
    for (const a of this.guests.values()) {
      const [sx, sz, turn] = SEAT[i++], x = me.x + sx * c + sz * s, z = me.z - sx * s + sz * c, y = g.ents.floorOf({ x, z, deck: me.deck });
      a.group.position.set(x, Math.abs(y - me.y) < 1.2 ? y : me.y, z); a.group.rotation.y = a.r = me.r + turn;
      a.model.ground = me.model.ground;
      const yaw = angleDiff(Math.atan2(this.eye.x - x, this.eye.z - z), a.r);
      a.model.lookYaw = o.eye && Math.abs(yaw) < 1.9 ? yaw : 0; a.model.lookPitch = o.eye ? clamp((y + 1.5 - this.eye.y) * 0.3, -0.4, 0.4) : 0;
      if (dt > 0) a.model.update(dt);
    }
    if (o.face) for (const m of this._models()) m.setExpr(o.face === 'none' ? '' : o.face);
  }
  // 색감: world3d 가 시간대에 맞춰 둔 값에 덧입힌다
  grade() {
    const u = this.game.world.post.u, T = TONE[this.o.tone];
    if (!T) { u.uTone.value.set(0, 0, 0, 1); u.uTint.value.set(1, 1, 1); return; }
    u.uSat.value *= T.sat; u.uCon.value = Math.max(0, u.uCon.value + T.con); u.uVig.value = Math.max(0, u.uVig.value + (T.vig || 0));
    if (T.lo) u.uLo.value.multiply(_v.set(...T.lo)); if (T.hi) u.uHi.value.multiply(_v.set(...T.hi));
    u.uTone.value.set(...T.tone);
  }
  get day() { return this.on && this.o.time !== null ? this.o.time : null; }
  get sky() { return this.on && this.o.sky ? { k: this.o.sky, v: this.o.sky === 'clear' ? 0 : 0.85 } : null; }

  // ---------------------------------------------------------------- 찍기
  _tag() { const me = state.me, d = new Date(), p = areaAt(me.x, me.z, this.game.spring); return { name: me.name, place: (this.o.spot && PHOTO_SPOTS.find((s) => s.id === this.o.spot)?.name) || p.name || '호랑이언덕', date: `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.` }; }
  shoot() {
    const g = this.game, W = g.world, cam = W.camera, r = W.renderer, q = W.quality;
    const as = this.o.crop || innerWidth / innerHeight, max = q === 'low' ? 1440 : q === 'mid' ? 1920 : 2400, long = Math.min(max, W.renderer.capabilities.maxTextureSize);
    const w = Math.round(as >= 1 ? long : long * as), hh = Math.round(as >= 1 ? long / as : long);
    const out = document.createElement('canvas'); out.width = w; out.height = hh;
    const c = out.getContext('2d'), asp = cam.aspect;
    try {
      r.setPixelRatio(1); r.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix();
      g.weather.update(0, cam, g.ents.me, W.night, hh, g.ents.map.values()); g.ambient.update(0, cam, W.night, hh); W.lights.update(0, cam, W.night, g.ents.me.x, g.ents.me.z, q, hh, W.viewDist);
      W.render(); c.drawImage(r.domElement, 0, 0);
    } finally { cam.aspect = asp; W.resize(); W.render(); }
    drawFrame(c, w, hh, this.o.frame, this._tag());
    return out;
  }
  async take() {
    if (this.busy) return; this.busy = true;
    const g = this.game; g.sfx.play('shutter');
    const fl = h('div', { class: 'ph-flash' }); this.el.append(fl); setTimeout(() => fl.remove(), 420);
    try {
      const cv = this.shoot(); g.acts.shot(g.world.camera); const blob = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.93));
      if (blob && this.on) this._result(blob, cv.width, cv.height);
    } catch (e) { console.error('사진 찍기 실패', e); g.hud.toast('사진을 찍지 못했습니다. 다시 해 보세요.'); }
    this.busy = false;
  }
  _result(blob, w, hh) {
    const d = new Date(), two = (n) => String(n).padStart(2, '0'), name = `호랑이언덕_${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}_${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.jpg`;
    const url = URL.createObjectURL(blob), file = new File([blob], name, { type: 'image/jpeg' }), g = this.game;
    const done = () => { this.sheet?.remove(); this.sheet = null; setTimeout(() => URL.revokeObjectURL(url), 60000); };
    const can = !!navigator.canShare?.({ files: [file] });
    const save = h('a', { class: 'btn primary', href: url, download: name, onclick: () => { msg.textContent = '저장했습니다. 폰의 다운로드나 사진첩에서 볼 수 있습니다.'; } }, '저장');
    const msg = h('p', { class: 'ph-msg' }, '사진을 길게 눌러도 저장할 수 있습니다.');
    this.sheet = h('div', { class: 'ph-sheet' }, h('img', { src: url, alt: '찍은 사진', style: { 'aspect-ratio': `${w} / ${hh}` } }),
      h('div', { class: 'ph-acts' }, h('b', {}, '잘 나왔습니다!'), save,
        can && h('button', { class: 'btn', onclick: async () => { try { await navigator.share({ files: [file], title: '호랑이언덕' }); } catch (e) { if (e?.name !== 'AbortError') msg.textContent = '보내지 못했습니다. 저장해서 보내 주세요.'; } } }, '보내기'),
        h('button', { class: 'btn', onclick: done }, '다시 찍기'), h('button', { class: 'btn', onclick: () => { done(); this.close(); } }, '그만 찍기'), msg));
    g.uiRoot.appendChild(this.sheet);
  }

  // ---------------------------------------------------------------- 화면
  _ui() {
    const g = this.game, pad = h('div', { class: 'ph-pad' });
    this.over = h('canvas', { class: 'ph-over' }); this.masks = [h('i', { class: 'ph-mask' }), h('i', { class: 'ph-mask' })];
    const ic = (cls, icon, label, fn) => { const b = h('button', { class: cls, 'aria-label': label, onclick: () => { g.sfx.play('ui'); fn(); } }); b.innerHTML = uiIcon(icon); return b; };
    this.tray = h('div', { class: 'ph-tray' });
    this.tabs = h('div', { class: 'ph-tabs' }, TABS.map(([k, n]) => h('button', { 'data-t': k, onclick: () => { g.sfx.play('ui'); this.tab = k; this._draw(); } }, n)));
    this.stopBtn = ic('ph-btn ph-stop', 'pause', '멈추기', () => this.toggleFreeze());
    const turn = (s) => { let id = 0; const b = ic('ph-btn', s > 0 ? 'turnL' : 'turnR', '몸 돌리기', () => {}); const go = () => { this._face(g.ents.me.r + s * 0.05); id = requestAnimationFrame(go); }; b.addEventListener('pointerdown', () => { cancelAnimationFrame(id); go(); }); for (const e of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(e, () => cancelAnimationFrame(id)); return b; };
    this.el = h('div', { id: 'photo' }, ...this.masks, this.over, pad,
      h('div', { class: 'ph-ui' }, ic('ph-btn ph-x', 'close', '그만 찍기', () => this.close()), h('p', { class: 'ph-hint' }, '한 손가락으로 돌리고, 두 손가락으로 키우고 옮깁니다. 빈 곳을 누르면 단추가 숨습니다.'),
        h('div', { class: 'ph-side' }, turn(1), h('button', { class: 'ph-shot', 'aria-label': '찍기', onclick: () => this.take() }), turn(-1), this.stopBtn),
        h('div', { class: 'ph-dock' }, this.tabs, this.tray)));
    g.uiRoot.appendChild(this.el);
    this._touch(pad); this._draw(); this._mask();
    this.onSize = () => this.on ? this._mask() : removeEventListener('resize', this.onSize); addEventListener('resize', this.onSize);
  }
  _touch(pad) {
    const T = new Map(); let moved = 0, two = null;
    pad.addEventListener('pointerdown', (e) => { T.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (T.size === 1) moved = 0; two = null; try { pad.setPointerCapture(e.pointerId); } catch { /* 무시 */ } e.preventDefault(); });
    pad.addEventListener('pointermove', (e) => {
      const t = T.get(e.pointerId); if (!t) return;
      const dx = e.clientX - t.x, dy = e.clientY - t.y, v = this.v; t.x = e.clientX; t.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (T.size === 1) { if (moved > 6) { v.yaw -= dx * 0.0062; v.pitch += dy * 0.0045; } return; }
      const [a, b] = [...T.values()], s = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (two) { v.dist *= two.d / Math.max(20, s.d); const k = v.dist * 0.69 / innerHeight; v.side -= (s.x - two.x) * k; v.up += (s.y - two.y) * k; }
      two = s;
    });
    const end = (e) => { if (!T.delete(e.pointerId)) return; two = null; if (e.type === 'pointerup' && !T.size && moved < 8) this.el.classList.toggle('bare'); };
    pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
    pad.addEventListener('wheel', (e) => { this.v.dist *= 1 + e.deltaY * 0.0012; }, { passive: true });
  }
  // 잘라 낼 바깥을 어둡게 하고 틀을 미리 보여 준다
  _mask() {
    if (!this.el) return;
    const W = innerWidth, H = innerHeight, as = this.o.crop || W / H, w = Math.min(W, H * as), x = (W - w) / 2, k = Math.min(2, devicePixelRatio || 1);
    this.masks[0].style.cssText = `left:0;width:${x}px`; this.masks[1].style.cssText = `right:0;width:${x}px`;
    const c = this.over; c.style.left = x + 'px'; c.style.width = w + 'px'; c.width = Math.round(w * k); c.height = Math.round(H * k);
    const draw = () => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); drawFrame(g, c.width, c.height, this.o.frame, this._tag()); };
    draw(); document.fonts?.load?.('700 20px "Gowun Batang"', this._tag().name + '호랑이언덕').then(() => this.on && this.over === c && draw(), () => {});
  }
  _set(k, v) {
    const o = this.o; this.game.sfx.play('ui');
    if (k === 'mates') { o.mates = o.mates.includes(v) ? o.mates.filter((x) => x !== v) : [...o.mates, v]; this._mates(); this._pose(); }
    else if (k === 'spot') this._spot(v);
    else o[k] = v;
    if (k === 'pose' || k === 'arm') this._pose();
    if (k === 'face') { this.frozen = false; if (!v) this._pose(); }
    if (k === 'sky' || k === 'spot') { this.game._wxAt = null; this.game.areaAcc = 1; }
    if (k === 'crop' || k === 'frame' || k === 'spot') this._mask();
    this._mark();
  }
  _mark() {
    const o = this.o; this.stopBtn.innerHTML = uiIcon(this.frozen ? 'play' : 'pause'); this.stopBtn.classList.toggle('on', this.frozen);
    for (const b of this.tray.querySelectorAll('[data-k]')) { const { k } = b.dataset, v = b._v; b.classList.toggle('on', k === 'mates' ? o.mates.includes(v) : k.startsWith('?') ? !!o[k.slice(1)] : o[k] === v); }
  }
  _draw() {
    const me = state.me, look = lookString(state.eq, state.dress, state.face), o = this.o, T = this.tray;
    for (const b of this.tabs.children) b.classList.toggle('on', b.dataset.t === this.tab);
    const pick = (k, v, label, pic, off = '') => { const b = h('button', { class: pic ? 'ph-pic' : 'ph-chip', 'data-k': k, disabled: !!off, onclick: () => this._set(k, v) }, pic, h('span', {}, off || label)); b._v = v; return b; };
    const flip = (k, label) => { const b = h('button', { class: 'ph-chip', 'data-k': '?' + k, onclick: () => this._set(k, !o[k]) }, label); return b; };
    const lab = (s) => h('em', {}, s), art = (k) => { const i = h('i', { class: 'pic ph-art' }); i.innerHTML = skillArt(k); return i; };
    const pose = (id, name) => pick('pose', id, name, emotePic(id || 'stand', me.classId, look, me.name));
    const box = {
      pose: () => { const kit = kitOf(me.classId, me.two); return [flip('arm', '무기 보이기'), pose('', '그냥 서기'), ...POSES.map(([k, n]) => pose(k, n)), ...EMOTES.map((e) => pose(e.id, e.name)), lab('싸움 자세'), ...[...kit.skills, kit.ult].map((s, i) => { const a = getAction(me.classId, s); return pick('pose', 'a:' + (i < kit.skills.length ? i : -1), a.name, art(s)); })]; },
      face: () => [flip('eye', '눈 맞추기'), ...FACES.map(([k, n]) => (k ? pick('face', k, n, emotePic(':' + k, me.classId, look, me.name)) : pick('face', k, n)))],
      mate: () => { const met = MATE_IDS.filter((id) => state.mates.own[id]); return met.length ? met.map((id) => pick('mates', id, MATES[id].name, matePic(id))) : [h('p', {}, '아직 함께 찍을 동료가 없습니다. 동료를 만나면 여기에서 옆에 세울 수 있습니다.')]; },
      spot: () => [flip('folk', '다른 사람 보이기'), pick('spot', '', '지금 이 자리'), ...(this.canGo ? PHOTO_SPOTS.map((s) => pick('spot', s.id, s.name, null, me.lv < s.lv ? `${s.name} (${s.lv}레벨)` : '')) : [h('p', {}, '이곳에서는 다른 배경을 고를 수 없습니다.')])],
      light: () => [...TIMES.map(([v, n]) => pick('time', v, n)), lab('날씨'), ...SKIES.map(([v, n]) => pick('sky', v, n)), lab('밤 조명'), flip('lamp', '등불 비추기')],
      tone: () => [...TONES.map(([v, n]) => pick('tone', v, n)), lab('배경 흐림'), ...BLURS.map(([v, n]) => pick('blur', v, n))],
      frame: () => [...FRAMES.map(([v, n]) => pick('frame', v, n)), lab('크기'), ...CROPS.map(([v, n]) => pick('crop', v, n))],
    };
    T.replaceChildren(...box[this.tab]()); T.scrollLeft = 0; this._mark();
  }
}
