// 로그인 화면(캐릭터 선택·생성)의 직업 카드에 3D 캐릭터 미리보기를 그린다.
// 작은 전용 렌더러 하나로 직업별 모델을 번갈아 그려 각 카드의 2D 캔버스에 복사한다.
import * as THREE from 'three';
import { createCharacter } from '../models/character.js';
import { strHash } from '../models/util.js';
import { CLASSES } from '@shared/classes.js';
import { encodeFace, firstFace } from '@shared/face.js';
import { Studio, makeRenderer } from './studio.js';

let renderer = null, studio = null;
const models = {};            // 직업|모습|이름 → model
let targets = [];             // { el, canvas, ctx, key }
let observer = null, raf = 0, last = 0, scanT = 0, spin = 0, failed = false;

function ensure() {
  if (renderer || failed) return !failed;
  try { renderer = makeRenderer(); } catch { failed = true; return false; }
  renderer.setPixelRatio(1);
  studio = new Studio(26);
  return true;
}

// 만들어 둔 캐릭터는 실제로 입은 차림 그대로, 새로 만들 때는 직업의 본보기 차림으로 보여 준다
function modelFor(t) {
  if (models[t.key]) return models[t.key];
  const { classId, look, name } = t;
  let m = null;
  try { m = createCharacter(look != null ? { classId, look, seed: strHash(name) } : { classId, look: '3.......' + encodeFace(firstFace(classId)), seed: 7 }); } catch (e) { console.error('미리보기 모델 실패', t.key, e); return null; }
  m.group.visible = false;
  studio.scene.add(m.group);
  models[t.key] = m;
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
    const { class: classId, look, name = '' } = el.dataset;
    targets.push({ el, canvas, ctx: canvas.getContext('2d'), classId, look, name, key: [classId, look ?? '*', name].join('|') });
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
    const m = modelFor(t);
    if (!m) continue;
    if (t.canvas.width !== w || t.canvas.height !== h) { t.canvas.width = w; t.canvas.height = h; }
    const size = renderer.getSize(_size);
    if (size.x !== w || size.y !== h) renderer.setSize(w, h, false);
    for (const k in models) models[k].group.visible = k === t.key;
    m.group.rotation.y = (t.classId === 'mage' ? -0.4 : 0.45) + Math.sin(spin) * 0.5;   // 도사는 지팡이가 얼굴을 가리지 않는 쪽으로
    // 카드가 납작하면 상반신을, 길쭉하면 전신을 잡는다. 전신은 이름이 적히는 아래쪽을 비워 둔다
    const aspect = w / h, full = aspect < 1.15, H = m.stature;
    studio.aim(full ? H * 0.45 : H * 0.76, Math.max(H * (full ? 1.36 : 0.72), full ? (H * 0.62) / aspect : 0), aspect, 0.15);
    studio.render(renderer);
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
  for (const k in models) { studio.scene.remove(models[k].group); models[k].dispose(); delete models[k]; }
  if (renderer) { renderer.dispose(); renderer.forceContextLoss?.(); renderer = null; studio = null; }
}
