// 캐릭터를 나란히 놓고 보는 개발용 화면. 게임에는 들어가지 않는다.
//   window.__sheet = { title, sub, w, h, fov, rows: [{ name, desc, now, cells: [{ t:'이름', cls, look, npc, view, zoom, turn, abs, act:[동작, 시각] }…] }…] }
import * as THREE from 'three';
import { createCharacter } from '../src/models/character.js';
import { createMonster, createMountainTiger, createDog } from '../src/models/monster.js';
import { reskin } from '../src/models/ghost.js';
import { createHorse, seat } from '../src/models/horse.js';
import { createBandit } from '../src/models/bandit.js';
import { createShade } from '../src/models/shade.js';
import { MONSTERS } from '@shared/monsters.js';
import { loadHead } from '../src/models/realhead.js';
import { loadWear, loadWearTex } from '../src/models/wear.js';
import { Studio, makeRenderer } from '../src/ui/studio.js';
const D = window.__sheet || JSON.parse(new URLSearchParams(location.search).get('c')), g = document.getElementById('g');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
// [높이, 담는 높이, 도는 각, 얼굴을 가운데로]
const V = { face: [0, 0.4, 0, 1], q: [0, 0.4, 0.62, 1], side: [0, 0.4, 1.5, 1], port: [-0.03, 0.46, 0.3, 1], horn: [0.012, 0.52, 0.28, 1], bust: [-0.14, 0.72, 0.35, 1], full: [0.51, 1.16, 0.3, 0], front: [0.51, 1.16, 0, 0], fside: [0.51, 1.16, 1.45, 0], back: [0.51, 1.16, Math.PI - 0.5, 0] };
// 몬스터: 몸 전체의 크기를 재서 화면에 맞춘다
function show(m, c, line, W, H) {
  st.render(r); const cv = el('canvas'); cv.width = r.domElement.width; cv.height = r.domElement.height; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.getContext('2d').drawImage(r.domElement, 0, 0);
  const d = el('div', 'c'); d.append(cv); if (c.t) d.append(el('b', '', c.t)); line.append(d); st.scene.remove(m.group); m.dispose();
}
const box = new THREE.Box3(), size = new THREE.Vector3(), mid = new THREE.Vector3();
function mob(m, c, line, W, H) {
  box.makeEmpty(); m.group.traverse((o) => { if (o.isSkinnedMesh && o.visible) { o.computeBoundingBox(); const b = o.boundingBox.clone().applyMatrix4(o.matrixWorld); box.union(b); } }); box.getSize(size); box.getCenter(mid);
  if (c.head) { const b = m.bones[m.rig.index.head ?? m.rig.index.eyes]; b.getWorldPosition(v); st.aim(v.y + (c.dy || 0) * size.y, size.y * c.head, W / H, 0.12, v.x); show(m, c, line, W, H); return; }
  const k = c.zoom || 1, fit = Math.max(size.y, Math.max(size.x, size.z) * H / W * 0.92); st.aim(c.y !== undefined ? c.y : mid.y, (c.span || fit * 1.12) * k, W / H, 0.12, c.x ?? mid.x); show(m, c, line, W, H);
}
await Promise.all([D.real && loadHead(), loadWear(), loadWearTex()]);
const r = makeRenderer(), st = new Studio(D.fov || 20), v = new THREE.Vector3(); r.setPixelRatio(window.devicePixelRatio);
if (D.title) g.append(el('h1', '', D.title)); if (D.sub) g.append(el('p', '', D.sub));
for (const row of D.rows) {
  const W = row.w || D.w || 300, H = row.h || D.h || 300, line = el('div', 'r'); r.setSize(W, H, false); g.append(line);
  if (row.name) { const n = el('div', 'n' + (row.now ? ' now' : '')); n.append(el('b', '', row.name), el('span', '', row.desc)); line.append(n); }
  for (const c of row.cells) {
    const m = c.man ? createBandit(MONSTERS[c.man], c.seed || 0) : c.shade ? createShade(Object.values(MONSTERS).find((d) => d.look?.cls === c.shade), c.look, 1) : c.mob ? (c.mob === 'tiger' ? createMountainTiger() : c.mob === 'dog' ? createDog() : createMonster(c.mob)) : createCharacter({ classId: c.cls || 'swordsman', look: c.look ?? null, seed: c.seed ?? 0, npcLook: c.npc || null, two: c.two || 0, fine: c.fine ?? 0, real: c.real || null });
    if (c.far) m.setFar(true); if (c.noline) m.outline.visible = false; if (c.skin) { m.setOutline?.(false); for (const q of reskin(m, c.skin, { value: 1 }, ...c.col)) { if (q.uniforms?.uH) q.uniforms.uH.value = m.height; if (q.uniforms?.uB) q.uniforms.uB.value = 0.8; if (q.uniforms?.uA) q.uniforms.uA.value = 1; } }
    if (m.gait) m.gait = { ...m.gait, look: 0, idle: 0 };
    st.scene.add(m.group); for (let i = 0; i < 40; i++) m.update(0.033);
    const [y, span, turn, near] = c.mob ? (c.near ? V[c.view || 'q'] : [0.5, 1.2, c.turn ?? 0.7, 0]) : V[c.view || 'face']; if (c.speed) m.setSpeed?.(c.speed); m.group.rotation.y = c.turn ?? turn; for (let i = 0; i < 12; i++) m.update(0.016);
    if (c.dead) { m.setDead(true); for (let i = 0; i < 120; i++) m.update(0.016); } if (c.down) m.setDown?.(true); if (c.run) m.setMove(1); if (c.walk) for (let i = 0; i < c.walk; i++) m.update(0.016);
    if (c.act) { m.play(c.act[0], c.act[2] || 0.6); for (let t = 0; t < c.act[1]; t += 0.016) m.update(0.016); }
    if (m.real) { if (c.expr) { m.setExpr(c.expr); } for (let i = 0; i < 20; i++) m.real.update(0.05, c.shut ? 1 : 0, 0, 0); m.real.mat.userData.look.value.x = m.real.mat.userData.look.value.y = 0; } else if (m.face && !c.shut) m.material.map = m.face.open;
    let hs = null; if (c.ride) { hs = createHorse('jeolda', 0); hs.group.rotation.y = c.turn ?? turn; st.scene.add(hs.group); for (let i = 0; i < 30; i++) { hs.update(0.033); hs.group.updateMatrixWorld(true); seat(hs, m, 0.033); } }
    m.group.updateMatrixWorld(true);
    if (c.mob) { mob(m, c, line, W, H); continue; }
    const hc = m.headCenter(v), S = c.abs || m.stature, k = c.zoom || 1;
    if (near) st.aim(hc.y + (y - (c.dy || 0)) * S - 0.012, span * k * (S / 1.8), W / H, 0.02, hc.x); else st.aim(S * y, S * span * k, W / H, 0.1, 0);
    st.render(r);
    const cv = el('canvas'); cv.width = r.domElement.width; cv.height = r.domElement.height; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.getContext('2d').drawImage(r.domElement, 0, 0);
    const d = el('div', 'c'); d.append(cv); if (c.t) d.append(el('b', '', c.t)); line.append(d);
    st.scene.remove(m.group); if (hs) st.scene.remove(hs.group); m.dispose();
  }
}

window.__ready = true;
