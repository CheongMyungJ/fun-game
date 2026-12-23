// 캐릭터를 나란히 놓고 보는 개발용 화면. 게임에는 들어가지 않는다.
//   window.__sheet = { title, sub, w, h, fov, rows: [{ name, desc, now, cells: [{ t:'이름', cls, look, npc, view, zoom, turn, abs, act:[동작, 시각] }…] }…] }
import * as THREE from 'three';
import { createCharacter } from '../src/models/character.js';
import { Studio, makeRenderer } from '../src/ui/studio.js';
const D = window.__sheet || JSON.parse(new URLSearchParams(location.search).get('c')), g = document.getElementById('g');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
// [높이, 담는 높이, 도는 각, 얼굴을 가운데로]
const V = { face: [0, 0.4, 0, 1], q: [0, 0.4, 0.62, 1], side: [0, 0.4, 1.5, 1], port: [-0.03, 0.46, 0.3, 1], horn: [0.012, 0.52, 0.28, 1], bust: [-0.14, 0.72, 0.35, 1], full: [0.51, 1.16, 0.3, 0], front: [0.51, 1.16, 0, 0], fside: [0.51, 1.16, 1.45, 0], back: [0.51, 1.16, Math.PI - 0.5, 0] };
const r = makeRenderer(), st = new Studio(D.fov || 20), v = new THREE.Vector3(); r.setPixelRatio(window.devicePixelRatio);
if (D.title) g.append(el('h1', '', D.title)); if (D.sub) g.append(el('p', '', D.sub));
for (const row of D.rows) {
  const W = row.w || D.w || 300, H = row.h || D.h || 300, line = el('div', 'r'); r.setSize(W, H, false); g.append(line);
  if (row.name) { const n = el('div', 'n' + (row.now ? ' now' : '')); n.append(el('b', '', row.name), el('span', '', row.desc)); line.append(n); }
  for (const c of row.cells) {
    const m = createCharacter({ classId: c.cls || 'swordsman', look: c.look ?? null, seed: c.seed ?? 0, npcLook: c.npc || null, two: c.two || 0 });
    if (m.gait) m.gait = { ...m.gait, look: 0, idle: 0 };
    st.scene.add(m.group); for (let i = 0; i < 40; i++) m.update(0.033);
    const [y, span, turn, near] = V[c.view || 'face']; m.group.rotation.y = c.turn ?? turn; for (let i = 0; i < 12; i++) m.update(0.016);
    if (c.act) { m.play(c.act[0], c.act[2] || 0.6); for (let t = 0; t < c.act[1]; t += 0.016) m.update(0.016); }
    if (m.face && !c.shut) m.material.map = m.face.open;
    m.group.updateMatrixWorld(true);
    const hc = m.headCenter(v), S = c.abs || m.stature, k = c.zoom || 1;
    if (near) st.aim(hc.y + y * S - 0.012, span * k * (S / 1.8), W / H, 0.02, hc.x); else st.aim(S * y, S * span * k, W / H, 0.1, 0);
    st.render(r);
    const cv = el('canvas'); cv.width = r.domElement.width; cv.height = r.domElement.height; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.getContext('2d').drawImage(r.domElement, 0, 0);
    const d = el('div', 'c'); d.append(cv); if (c.t) d.append(el('b', '', c.t)); line.append(d);
    st.scene.remove(m.group); m.dispose();
  }
}
window.__ready = true;
