import * as THREE from 'three';
import { buildBump, buildPack, piece } from '../src/van/road.js';
import * as R from '../src/van/road.js';
import { createVan } from '../src/models/ox.js';
import { createCharacter } from '../src/models/character.js';
const Q = new URLSearchParams(location.search), r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; document.body.appendChild(r.domElement);
const s = new THREE.Scene(); s.background = new THREE.Color('#cfe3f0'); s.add(new THREE.HemisphereLight('#eaf4ff', '#8a9a70', 1.6)); const L = new THREE.DirectionalLight('#fff2d8', 2.4); L.position.set(6, 12, 8); L.castShadow = true; s.add(L); for (const k of ['left', 'bottom']) L.shadow.camera[k] = -14; for (const k of ['right', 'top']) L.shadow.camera[k] = 14; L.shadow.mapSize.set(2048, 2048);
const g = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#a8c088' })); g.receiveShadow = true; s.add(g);
const show = Q.get('show') || 'depot', ups = [];
if (show === 'depot') [0, 1, 2, 3].forEach((l) => { const d = R.depotPiece(l); d.position.set((l - 1.5) * 9, 0, 0); s.add(d); });
if (show === 'bump') { ['rock', 'hole', 'log', 'grass'].forEach((k, i) => { const m = buildBump(k); m.position.set((i - 1.5) * 3.4, 0, 0); s.add(m); }); const p = buildPack(); p.position.set(0, 0, 2.6); s.add(p); }
if (show === 'van') (Q.get('look') || 'van.1.nureong.bwf.0.').split('|').forEach((look, i, A) => { const v = createVan(look); v.group.position.set((i - (A.length - 1) / 2) * 5, 0, 0); v.setMove(+Q.get('move') || 0); s.add(v.group); const m = createCharacter({ classId: ['swordsman', 'archer', 'mage', 'assassin'][i % 4], look: '', seed: 5 + i }); m._stow?.(true); m.setSit(JSON.parse(Q.get('sit') || '{"h":0.0}')); s.add(m.group); const G = v.guest && createCharacter({ npcLook: v.guest, classId: 'swordsman', seed: 3 }); if (G) { G._stow?.(true); G.setSit({ h: 0.02, low: true, easy: true }); s.add(G.group); } ups.push((dt) => { v.update(dt); v.seat(m, dt); if (G) v.seat(G, dt, 1, null, true); }); });
const [d, y, p] = (Q.get('cam') || '16,20,14').split(',').map(Number), [lx, ly, lz] = (Q.get('at') || '0,1.2,0').split(',').map(Number), c = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 200), ya = y * Math.PI / 180, pi = p * Math.PI / 180;
c.position.set(lx + Math.sin(ya) * Math.cos(pi) * d, ly + Math.sin(pi) * d, lz + Math.cos(ya) * Math.cos(pi) * d); c.lookAt(lx, ly, lz); let t = 0; (function f() { requestAnimationFrame(f); t += 0.033; for (const u of ups) u(0.033); r.render(s, c); })();
