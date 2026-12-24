// 병풍 속 무대를 골라 보는 개발용 화면
//   n=0..2 폭   at=x,z[,y] 서 있을 자리   yaw·pitch(도)·dist   t=초 만큼 돌린 뒤 멈춘다   mx,my=그동안 미는 쪽   run=js 무대를 손보는 코드(s: 무대, w: 틀)   art=1 그림만   form=둔갑
import * as THREE from 'three';
import { FoldShow } from '../src/fold/show.js';
import { Hero } from '../src/fold/hero.js';
import { panelArt, gardenScroll, inkScroll, goldScroll } from '../src/fold/art.js';

const Q = new URLSearchParams(location.search), num = (k, d) => (Q.has(k) ? +Q.get(k) : d);
if (Q.has('art')) { document.body.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;overflow:auto'; for (const n of [0, 1, 2, 3, 5]) { const c = panelArt(n); c.style.height = '460px'; document.body.append(c); } for (const f of [gardenScroll, inkScroll, goldScroll]) { const c = f(); c.style.width = '1200px'; document.body.append(c); } window.__ready = 1; }
else {
  const n = num('n', 0), V = await [() => import('../src/fold/garden.js').then((m) => m.GardenView), () => import('../src/fold/ink.js').then((m) => m.InkView), () => import('../src/fold/gold.js').then((m) => m.GoldView)][n]();
  if (Q.get('form')) await Hero.ready([Q.get('form')]);
  const r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); r.setPixelRatio(devicePixelRatio); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement);
  const t0 = performance.now(), w = new FoldShow(r, n, V, { hero: { classId: Q.get('cls') || 'swordsman', look: Q.get('look') || null, seed: 5 }, seed: 1 }), s = w.stage; w.resize(innerWidth, innerHeight); window.w = w; console.log('build ms', Math.round(performance.now() - t0));
  if (Q.get('at')) { const [x, z, y] = Q.get('at').split(',').map(Number); s.me.put(x, y ?? Math.max(0, s.ground(x, z)), z, Math.PI); }
  if (Q.get('run')) new Function('s', 'w', 'me', Q.get('run'))(s, w, s.me);
  if (Q.get('form')) w.wear(Q.get('form'));
  if (Q.has('yaw')) w.rig.yaw = num('yaw', 180) * Math.PI / 180; if (Q.has('pitch')) w.rig.pitch = num('pitch', 12) * Math.PI / 180;
  const N = Math.round(num('t', 1) * 60); let first = true; for (let i = 0; i < N; i++) { w.rig.free = 0; if (i === N - num('last', 0)) new Function('s', 'w', 'me', Q.get('then') || '')(s, w, s.me); w.step(1 / 60, { mx: num('mx', 0), my: num('my', 0), jump: first && Q.has('jump'), hold: Q.has('jump'), act: first && Q.has('act'), tal: '' }); first = false; if (Q.has('dist')) { w.rig.dist = num('dist', 6); } }
  if (Q.has('dist')) { w.rig.d = num('dist', 6); const c = w.rig; c.dist = num('dist', 6); for (let i = 0; i < 30; i++) c.update(0.05, s, {}); }
  // bot=초: 놀이꾼이 그때까지 놀게 한다(yaw 는 길 쪽)
  if (Q.has('bot')) { const { playGarden, playInk, playGold } = await import('../../test/bots/all.js'), T = num('bot', 10); let q = 0; try { [playGarden, playInk, playGold][n](1, { use: s, each: (dt, inp) => { q += dt; w.rig.free = 2; if (n === 2) w.rig.yaw += Math.atan2(Math.sin(inp.yaw - w.rig.yaw), Math.cos(inp.yaw - w.rig.yaw)) * 0.2; w.step(dt, { ...inp, mx: 0, my: 0 }); return q < T && !(Q.get('stop') && new Function('s', 'w', 'me', 'return ' + Q.get('stop'))(s, w, s.me)); } }); } catch (e) { console.error(e); } console.log('bot t', q.toFixed(1), 'z', s.me.z.toFixed(1), 'mark', s.mark); }
  if (Q.has('uArt')) w.paint.u.uArt.value = num('uArt', 1); if (Q.has('uHurt')) w.paint.u.uHurt.value = num('uHurt', 0);
  w.render(0.016); if (Q.has('raw')) { r.setRenderTarget(null); r.render(w.scene, w.camera); } r.info.autoReset = false; r.info.reset(); r.render(w.scene, w.camera); console.log('calls', r.info.render.calls, 'tris', r.info.render.triangles); w.render(0.016);
  if (Q.has('top')) { const L = []; w.scene.traverse((o) => { if (o.isMesh && o.visible) { const g = o.geometry, t = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.count || 1); let q = o, v = true; while (q) { v &&= q.visible; q = q.parent; } if (v) L.push([Math.round(t), o.count || 1, o.parent?.children.indexOf(o), Math.round(g.boundingSphere?.center.y || 0)]); } }); L.sort((a, b) => b[0] - a[0]); console.log('calls top', JSON.stringify(L.slice(0, 26))); }
  window.__ready = 1; if (Q.has('live')) { let last = performance.now(); const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; w.step(dt, { mx: num('mx', 0), my: num('my', 0) }); w.render(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
}
