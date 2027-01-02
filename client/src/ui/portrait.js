// 얼굴 사진: 상태창, 캐릭터 창, 주민과의 대화 창에 넣는 가슴 위 모습. 집에 놓는 가구의 사진도 여기서 찍는다.
// 같은 모습은 한 번만 그려 기억해 두고, 다 그려지면 캔버스에 나타난다.
import * as THREE from 'three';
import { createCharacter, reface } from '../models/character.js';
import { changeOf } from '../models/custom.js';
import { createFurniture, workKind } from '../models/furniture.js';
import { createMonster } from '../models/monster.js';
import { createCalf } from '../models/calf.js';
import { petBeast } from '../models/petbeast.js';
import { whenMonster } from '../models/bank.js';
import { parseLook } from '@shared/looks.js';
import { parseFace } from '@shared/face.js';
import { strHash } from '../models/util.js';
import { Studio, makeRenderer } from './studio.js';
import { h } from './dom.js';

const SIZE = 208, FURN = 144, KEEP = 140, IDLE_MS = 15000;
const HORN = [0, 0.03, 0.1, 0.1, 0.17];      // 핏줄마다 머리 위로 더 솟은 만큼
const done = new Map();       // 모습 → 다 그린 캔버스
const waiting = new Map();    // 모습 → { spec, els }
let renderer = null, studio = null, timer = 0, rest = 0, failed = false;

// 가구: 비스듬히 위에서 내려다본 모습
function drawFurn(kind) {
  renderer.setPixelRatio(1); renderer.setSize(FURN, FURN, false);
  const o = createFurniture(kind), box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  const hold = new THREE.Group(); o.position.set(-c.x, 0, -c.z); hold.add(o); hold.rotation.y = -0.5;
  o.traverse((m) => { if (m.userData.lamp) m.material.emissiveIntensity = 1.2; });
  studio.scene.add(hold);
  const flat = Math.hypot(s.x, s.z), span = Math.max(s.y * 0.94 + flat * 0.42, flat * 1.02) * 1.08;
  studio.aim(c.y, span, 1, span * 1.35);
  studio.render(renderer);
  studio.scene.remove(hold);
  return snap(FURN);
}
const snap = (n) => { const out = document.createElement('canvas'); out.width = out.height = n; out.getContext('2d').drawImage(renderer.domElement, 0, 0); return out; };

// 우두머리와 쇠동이: 온몸이 다 들어오게
const BEAST = 400;
function drawBeast({ mon, calf }) {
  renderer.setPixelRatio(1); renderer.setSize(BEAST, BEAST, false);
  const m = mon ? createMonster(mon) : createCalf(calf); m.group.rotation.y = mon ? 0.42 : -0.5; studio.scene.add(m.group);
  if (mon) m.play?.('roar', 1.6); for (let i = 0; i < 16; i++) m.update(1 / 24);
  const box = new THREE.Box3(), v = new THREE.Vector3(); m.group.updateMatrixWorld(true);
  m.group.traverse((o) => { if (!o.isSkinnedMesh || !o.visible) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 5) box.expandByPoint(o.localToWorld(o.getVertexPosition(i, v))); });
  if (box.isEmpty()) box.setFromObject(m.group); const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), span = Math.max(s.y, s.x) * 1.08 + s.z * 0.12;
  studio.cam.far = span * 8; studio.aim(c.y, span, 1, span * 0.16, c.x); studio.render(renderer); studio.cam.far = 30;
  studio.scene.remove(m.group); m.dispose?.();
  return snap(BEAST);
}

// 길들인 요괴: 작은 몸을 비스듬히
const PETP = 132;
function drawPet({ pet, hue }) {
  renderer.setPixelRatio(1); renderer.setSize(PETP, PETP, false);
  const m = petBeast(pet, { hue }); m.group.rotation.y = -0.42; studio.scene.add(m.group); m.setMove?.(0); for (let i = 0; i < 10; i++) m.update(1 / 24);
  const box = new THREE.Box3(), v = new THREE.Vector3(); m.group.updateMatrixWorld(true);
  m.group.traverse((o) => { if (!o.isSkinnedMesh || !o.visible) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 9) box.expandByPoint(o.localToWorld(o.getVertexPosition(i, v))); });
  if (box.isEmpty()) box.setFromObject(m.group); const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()); studio.aim(c.y, Math.max(s.y, s.x) * 1.12, 1, 0.1, c.x); studio.render(renderer);
  studio.scene.remove(m.group); m.dispose?.();
  return snap(PETP);
}

// 감정 표현의 작은 그림: 캐릭터를 한 번만 만들어 자세만 바꿔 가며 찍는다
const EMO = 116;
const SHOT = {        // [찍는 때(초), 가운데 높이(키에 대한 비율), 담는 높이(비율), 보는 쪽]
  wave: [1.2, 0.8, 0.62], bow: [0.95, 0.62, 0.85, 0.7], deepbow: [3, 0.3, 0.85, 0.9], point: [1.2, 0.76, 0.66], clap: [1.1, 0.78, 0.58], cheer: [1.1, 0.72, 1], laugh: [1.5, 0.78, 0.6], heart: [1.4, 0.84, 0.54],
  thumb: [1.2, 0.78, 0.58], flex: [1.4, 0.78, 0.68], wow: [0.9, 0.8, 0.56], shrug: [1.1, 0.78, 0.66], cry: [1.6, 0.8, 0.54], angry: [1.1, 0.74, 0.68], stretch: [1.7, 0.72, 1],
  stand: [0, 0.54, 1.14], p_back: [0.8, 0.72, 0.8], p_hip: [0.8, 0.72, 0.8], p_chin: [0.8, 0.8, 0.6], p_v: [0.8, 0.8, 0.6], p_jump: [0.8, 0.72, 1.35],
  sit: [1, 0.36, 0.86, 0.6], doze: [1, 0.8, 0.56], fold: [1, 0.78, 0.6], dance: [0.8, 0.56, 1.2], mask: [1.2, 0.54, 1.25], spin: [0.5, 0.52, 1.2],
};
let posed = null;
function dropPosed() { if (posed) { studio.scene.remove(posed.m.group); posed.m.dispose(); posed = null; } }
function drawEmo(spec) {
  renderer.setPixelRatio(1); renderer.setSize(EMO, EMO, false);
  const id = [spec.classId, spec.look, spec.seed].join('|');
  if (posed?.id !== id) { dropPosed(); posed = { id, m: createCharacter(spec) }; studio.scene.add(posed.m.group); }
  const m = posed.m, [t, y, span, r = -0.35] = SHOT[spec.emo] || [1, 0.6, 1.1], H = m.height || 1.75;
  m.stop(); m.setSit(null); m.group.rotation.y = r;
  for (let i = 0; i < 16; i++) m.update(1 / 20);
  const k = spec.emo;
  if (k[0] === ':') {          // 표정만: 얼굴 가까이
    m.group.rotation.y = -0.2; m.setExpr(k === ':none' ? '' : k.slice(1)); m.update(1 / 24);
    const c = m.headCenter(); studio.aim(c.y - 0.02, 0.4, 1, 0.02, c.x); studio.render(renderer); m.setExpr('');
    return snap(EMO);
  }
  if (k[0] === 'p') { if (k[1] === '_') m.play(k, 2); else m.emote(k, 0); } else if (k !== 'stand') m.emote(k, 0);
  for (let s = 0; s < t; s += 1 / 24) m.update(1 / 24);
  studio.aim(H * y, H * span, 1, 0.1, 0);
  studio.render(renderer);
  return snap(EMO);
}

// 흥정하는 장사꾼: 몸짓과 표정으로 낯빛을 보인다. [몸짓, 찍는 때, 표정]
const MOOD = [['e_laugh', 0.9, 'laugh'], ['', 0.8, 'smile'], ['e_shrug', 1, 'sad'], ['p_hip', 0.8, 'angry'], ['e_fold', 1, 'angry']], FOLK = 360;
function drawMood(spec) {
  renderer.setPixelRatio(1); renderer.setSize(FOLK, FOLK, false);
  const m = createCharacter(spec), [act, at, face] = MOOD[spec.mood], H = m.height || 1.75; for (const w of m.weaponMeshes) w.visible = false;
  studio.scene.add(m.group); m.group.rotation.y = 0.34; if (act[0] === 'e') m.emote(act.slice(2), 0); else if (act) m.play(act, 2); m.setExpr(face); for (let s = 0; s < at; s += 1 / 24) m.update(1 / 24); m.setExpr(face); m.update(1 / 48);
  m.real?.head.closer(); m.update(0); studio.aim(H * 0.845, H * 0.47, 1, 0.05); studio.render(renderer); studio.scene.remove(m.group); m.dispose(); return snap(FOLK);
}
// 꾸미기의 작은 사진: 눈·입처럼 고르는 자리만 가까이. 얼굴만 다른 모습은 한 사람을 고쳐 가며 찍는다. [머리 중심에서의 높이, 담는 높이, 도는 각, 옆으로](R)
const CROP = { face: [-0.3, 2.95, -0.26], near: [-0.4, 2.65, 0], hair: [-0.45, 5.2, -0.62], eye: [-0.3, 1.8, 0], brow: [-0.12, 1.75, 0], mouth: [-0.88, 1.45, -0.12], iris: [-0.34, 0.86, 0, 0.36], cheek: [-0.6, 2.2, -0.2] };
let sitter = null;
function dropSitter() { if (sitter) { studio.scene.remove(sitter.m.group); sitter.m.dispose(); sitter = null; } }
function drawCrop({ classId, look, seed, crop }) {
  renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE, false);
  const L = parseLook(look), f = parseFace(L.fc), id = [classId, seed, look.slice(0, look.lastIndexOf(L.fc))].join('|'), V = CROP[crop];
  if (sitter && f && sitter.id === id && changeOf(sitter.f, f) < 2) { reface(sitter.m, look, seed); sitter.m._look(false); } else {
    dropSitter(); const m = createCharacter({ classId, look, seed, solo: 1 }); m._idleT = 1e9; for (const w of m.weaponMeshes) w.visible = false;
    if (m.gait) m.gait = { ...m.gait, look: 0, idle: 0 }; studio.scene.add(m.group); for (let i = 0; i < 16; i++) m.update(1 / 30); sitter = { id, m };
  }
  sitter.f = f; const m = sitter.m, R = m.body.dims.headR * m.scale; m._look(false); m.group.rotation.y = V[2];
  const c = m.headCenter(), up = crop === 'face' || crop === 'hair' ? HORN[f?.kin | 0] : 0;
  studio.aim(c.y + (V[0] - V[1] * 0.07) * R + up * 0.4, V[1] * R + up, 1, 0.01, c.x + (V[3] || 0) * R); studio.render(renderer);
  return snap(SIZE);
}
function draw(spec) {
  renderer ||= makeRenderer();
  studio ||= new Studio(20);
  if (spec.furn) return drawFurn(spec.furn);
  if (spec.pet) return drawPet(spec);
  if (spec.mon || spec.calf !== undefined) return drawBeast(spec);
  if (spec.emo) return drawEmo(spec);
  if (spec.crop) return drawCrop(spec);
  if (spec.mood !== undefined) return drawMood(spec);
  renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE, false);
  const m = createCharacter(spec);
  for (const w of m.weaponMeshes) w.visible = false;
  studio.scene.add(m.group);
  m.group.rotation.y = -0.32;
  m.lookYaw = 0.2;
  for (let i = 0; i < 24; i++) m.update(1 / 30);          // 머리카락과 옷자락이 자리를 잡게
  m.material.map = m.face.open;
  const c = m.headCenter(), up = HORN[parseFace(parseLook(spec.look || '').fc)?.kin | 0];       // 귀와 뿔이 잘리지 않게
  if (spec.brief) studio.aim(c.y - 0.012 + up * 0.4, 0.4 + up, 1, 0.02, c.x);
  else studio.aim(c.y - 0.045 + up * 0.4, 0.52 + up, 1, 0.02, c.x);
  studio.render(renderer);
  const out = snap(SIZE);
  studio.scene.remove(m.group);
  m.dispose();
  return out;
}

const paint = (el, pic) => { el.width = el.height = pic.width; el.getContext('2d').drawImage(pic, 0, 0); el.classList.add('on'); };

function work() {
  timer = 0;
  // 지금 화면에 있는 것부터 그린다
  let next = null;
  for (const w of waiting) if (w[1].els.some((e) => e.isConnected)) { next = w; break; }
  if (!next) for (const [k, w] of waiting) if (w.spec.brief) waiting.delete(k);        // 고르다 지나간 사진은 그리지 않는다
  next ||= waiting.entries().next().value;
  if (!next) return;
  const [key, { spec, els }] = next;
  waiting.delete(key);
  try {
    const pic = draw(spec);
    done.set(key, pic);
    if (done.size > KEEP) done.delete(done.keys().next().value);
    for (const el of els) paint(el, pic);
  } catch (e) { failed = true; waiting.clear(); console.error('얼굴 그림 실패', e); }
  if (waiting.size) timer = setTimeout(work, spec.crop ? 24 : 60);
  clearTimeout(rest);
  rest = setTimeout(() => { if (renderer) { dropPosed(); dropSitter(); renderer.dispose(); renderer.forceContextLoss?.(); renderer = null; studio = null; } }, IDLE_MS);
}

const picture = (key, spec) => fill(h('canvas', { class: 'pic' }), key, spec);
function fill(el, key, spec) {
  const pic = done.get(key);
  if (pic) paint(el, pic);
  else if (!failed) {
    const w = waiting.get(key);
    if (w) w.els.push(el); else waiting.set(key, { spec, els: [el] });
    timer ||= setTimeout(work, 120);
  }
  return el;
}

// 플레이어: 얼굴 사진에 보이는 부위(머리, 얼굴, 옷, 등)가 같으면 같은 그림
export function playerPic(classId, look, name) {
  const L = parseLook(look);
  return picture([classId, L.head, L.face, L.body, L.back, L.fc, L.dye, strHash(name) % 60].join('|'), { classId, look: look || '', seed: strHash(name) });
}
// 생김새 고르기의 작은 사진
export const facePic = (classId, look, seed, crop = 'face') => picture(`${classId}|${look}|${seed}|${crop}`, { classId, look, seed, crop, brief: 1 });
export const emotePic = (emo, classId, look, name) => picture(`emo|${emo}|${classId}|${look}|${strHash(name) % 60}`, { emo, classId, look, seed: strHash(name), brief: 1 });
export const npcPic = (id, npcLook) => picture('npc|' + npcLook + '|' + (strHash(id) % 60), { npcLook, seed: strHash(id) });
export const moodPic = (id, npcLook, mood) => picture(`mood|${npcLook}|${mood}|${strHash(id) % 60}`, { npcLook, seed: strHash(id), mood });
// 우두머리는 모양이 다 빚어진 뒤에 찍는다
export function monPic(id) { const el = h('canvas', { class: 'pic' }); whenMonster(id).then(() => fill(el, 'mon|' + id, { mon: id })); return el; }
export function petPic(id, hue = 0) { const el = h('canvas', { class: 'pic' }); whenMonster(id).then(() => fill(el, `pet|${id}|${hue}`, { pet: id, hue })); return el; }
export const calfPic = (stage) => picture('calf|' + stage, { calf: stage });
export const furnPic = (kind, pots) => { const k = workKind(kind, pots); return picture('furn|' + k, { furn: k }); };
