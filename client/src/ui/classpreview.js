// 로그인 화면(캐릭터 선택·생성)의 직업 카드에 3D 캐릭터 미리보기를 그린다.
// 작은 전용 렌더러 하나로 직업별 모델을 번갈아 그려 각 카드의 2D 캔버스에 복사한다.
import * as THREE from 'three';
import { createCharacter } from '../models/character.js';
import { env } from '../models/util.js';
import { CLASSES } from '@shared/classes.js';

let renderer = null, scene = null, camera = null;
const models = {};            // classId → model
let targets = [];             // { el, canvas, ctx, classId }
let observer = null, raf = 0, last = 0, scanT = 0, spin = 0, failed = false;

function ensure() {
  if (renderer || failed) return !failed;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch { failed = true; return false; }
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xe4ecff, 0xa69a92, 1.55));
  const key = new THREE.DirectionalLight(0xfff3e0, 1.9);
  key.position.set(2.5, 4, 3.5);
  scene.add(key);
  camera = new THREE.PerspectiveCamera(26, 1, 0.1, 30);
  return true;
}

function modelFor(classId) {
  if (models[classId]) return models[classId];
  let m = null;
  try { m = createCharacter({ classId, weaponTier: 3, seed: 7 }); } catch (e) { console.error('미리보기 모델 실패', classId, e); return null; }
  m.group.visible = false;
  scene.add(m.group);
  models[classId] = m;
  return m;
}

function scan() {
  scanT = 0;
  const els = [...document.querySelectorAll('.class-preview[data-class]')].filter((el) => CLASSES[el.dataset.class]);
  targets = targets.filter((t) => t.el.isConnected && els.includes(t.el));
  for (const el of els) {
    if (targets.some((t) => t.el === el)) continue;
    if (!ensure()) return;
    const canvas = document.createElement('canvas');
    el.appendChild(canvas);
    el.classList.add('has3d');
    targets.push({ el, canvas, ctx: canvas.getContext('2d'), classId: el.dataset.class });
  }
  if (targets.length && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
}

function frame(now) {
  raf = 0;
  if (!targets.length || !renderer) return;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  spin += dt * 0.6;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  for (const id in models) models[id].update(dt);
  for (const t of targets) {
    const w = Math.round(t.el.clientWidth * dpr), h = Math.round(t.el.clientHeight * dpr);
    if (w < 8 || h < 8) continue;
    const m = modelFor(t.classId);
    if (!m) continue;
    if (t.canvas.width !== w || t.canvas.height !== h) { t.canvas.width = w; t.canvas.height = h; }
    const size = renderer.getSize(_size);
    if (size.x !== w || size.y !== h) renderer.setSize(w, h, false);
    for (const id in models) models[id].group.visible = id === t.classId;
    m.group.rotation.y = (t.classId === 'mage' ? -0.4 : 0.45) + Math.sin(spin) * 0.5;   // 도사는 지팡이가 얼굴을 가리지 않는 쪽으로
    // 카드가 납작하면 상반신을, 길쭉하면 전신을 잡는다
    const aspect = w / h;
    camera.aspect = aspect;
    const full = aspect < 1.15;
    const H = m.height || 1.8;
    const lookY = full ? H * 0.52 : H * 0.74;
    const span = full ? H * 1.22 : H * 0.72;
    const dist = span / (2 * Math.tan((camera.fov * Math.PI) / 360));
    camera.position.set(0, lookY + 0.15, dist);
    camera.lookAt(0, lookY, 0);
    camera.updateProjectionMatrix();
    // 등불 빛·구름 그림자는 게임 세계의 것이므로 여기서는 잠깐 끈다
    const lampK = env.uLampK.value, cloudK = env.uCloud.value.z;
    env.uLampK.value = 0; env.uCloud.value.z = 0;
    renderer.render(scene, camera);
    env.uLampK.value = lampK; env.uCloud.value.z = cloudK;
    t.ctx.clearRect(0, 0, w, h);
    t.ctx.drawImage(renderer.domElement, 0, 0, w, h);
  }
  raf = requestAnimationFrame(frame);
}
const _size = new THREE.Vector2();

// 로그인 화면이 떠 있는 동안 카드가 다시 그려질 때마다 미리보기를 붙인다
export function startClassPreviews() {
  if (observer) return;
  observer = new MutationObserver(() => { if (!scanT) scanT = setTimeout(scan, 30); });
  observer.observe(document.body, { childList: true, subtree: true });
  scan();
}

export function stopClassPreviews() {
  if (observer) { observer.disconnect(); observer = null; }
  clearTimeout(scanT); scanT = 0;
  if (raf) { cancelAnimationFrame(raf); raf = 0; }
  targets = [];
  for (const id in models) { scene.remove(models[id].group); models[id].dispose?.(); delete models[id]; }
  if (renderer) { renderer.dispose(); renderer.forceContextLoss?.(); renderer = null; scene = null; camera = null; }
}
