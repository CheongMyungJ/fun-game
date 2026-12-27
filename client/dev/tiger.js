// 산군의 하루 그림과 모델 보기: /dev/tiger.html (그림) · ?show=beasts|props|shrine &cam=거리,요,피치 &at=x,y,z &move=0..1 &act=동작
import * as THREE from 'three';
import { tigerArt, dayArt } from '../src/sangun/art.js';
const Q = new URLSearchParams(location.search), show = Q.get('show');
if (!show) {
  for (const e of ['', 'warm', 'alone', 'fear']) { const c = tigerArt(e); c.style.width = '256px'; document.body.append(c); }
  for (let i = 0; i < 7; i++) { const m = new Image(); m.src = dayArt(i); m.style.width = '256px'; m.style.height = '160px'; document.body.append(m); }
} else {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; document.body.style.padding = 0; document.body.append(r.domElement);
  const s = new THREE.Scene(); s.background = new THREE.Color('#cfe3f0'); s.add(new THREE.HemisphereLight('#eaf4ff', '#8a9a70', 1.6)); const L = new THREE.DirectionalLight('#fff2d8', 2.4); L.position.set(6, 12, 8); L.castShadow = true; for (const k of ['left', 'bottom']) L.shadow.camera[k] = -16; for (const k of ['right', 'top']) L.shadow.camera[k] = 16; L.shadow.mapSize.set(2048, 2048); s.add(L);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#a8c088' })); g.receiveShadow = true; s.add(g);
  const ups = [], put = (m, x, z = 0) => { const o = m.group || m; o.position.set(x, 0, z); s.add(o); if (m.update) { m.setMove?.(+Q.get('move') || 0); if (Q.get('act')) { m.play(Q.get('act'), 1.2); setInterval(() => m.play(Q.get('act'), 1.2), 1800); } ups.push(m); } };
  if (show === 'beasts') { const { createForm, createTale } = await import('../src/models/monster.js'); (Q.get('ids') || 'form:sangun|form:geum|form:hin|form:meok|tale:stag|tale:doe|tale:fawn|tale:cub').split('|').forEach((k, i, A) => { const m = k.startsWith('form:') ? createForm(k.slice(5)) : createTale(k.slice(5)); put(m, (i - (A.length - 1) / 2) * 2.3); m.group.rotation.y = +(Q.get('turn') || 0.6); }); }
  if (show === 'men') { const { createCharacter } = await import('../src/models/character.js'); (Q.get('ids') || 'tg_wood|tg_thief|tg_watch|tg_hunter|tg_beater|tg_girl|child|bugkid|toadkid|magpie_kid|granny|villager_f').split('|').forEach((k, i, A) => { const m = createCharacter({ npcLook: k, seed: i + 3 }); put(m, (i - (A.length - 1) / 2) * 1.15); m._stow?.(true); m.group.rotation.y = 0.2; }); }
  if (show === 'shrine') { const { createStructure } = await import('../src/models/structures.js'); await import('../src/models/village.js'); const { shrineArt } = await import('../src/sangun/shrine.js'); const o = createStructure('sansindang'); o.add(shrineArt(Q.get('end') || '')); put(o, 0); }
  if (show === 'props') { const P = await import('../src/sangun/props.js'); (Q.get('ids') || Object.keys(P.PROPS).join('|')).split('|').forEach((k, i, A) => { const n = Math.ceil(Math.sqrt(A.length * 1.8)); put(P.prop(k), (i % n - (n - 1) / 2) * 5, (Math.floor(i / n) - 0.5) * 6); }); }
  const [d, y, p] = (Q.get('cam') || '16,20,14').split(',').map(Number), at = (Q.get('at') || '0,1.2,0').split(',').map(Number), c = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 200), ya = y * Math.PI / 180, pi = p * Math.PI / 180;
  c.position.set(at[0] + Math.sin(ya) * Math.cos(pi) * d, at[1] + Math.sin(pi) * d, at[2] + Math.cos(ya) * Math.cos(pi) * d); c.lookAt(...at); (function f() { requestAnimationFrame(f); for (const m of ups) m.update(0.033); r.render(s, c); })();
}
