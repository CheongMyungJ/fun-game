// 얼굴 사진: 상태창, 캐릭터 창, 주민과의 대화 창에 넣는 가슴 위 모습.
// 같은 모습은 한 번만 그려 기억해 두고, 다 그려지면 캔버스에 나타난다.
import { createCharacter } from '../models/character.js';
import { parseLook } from '@shared/looks.js';
import { strHash } from '../models/util.js';
import { Studio, makeRenderer } from './studio.js';
import { h } from './dom.js';

const SIZE = 208, KEEP = 40, IDLE_MS = 15000;
const done = new Map();       // 모습 → 다 그린 캔버스
const waiting = new Map();    // 모습 → { spec, els }
let renderer = null, studio = null, timer = 0, rest = 0, failed = false;

function draw(spec) {
  renderer ||= makeRenderer();
  studio ||= new Studio(20);
  renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE, false);
  const m = createCharacter(spec);
  for (const w of m.weaponMeshes) w.visible = false;
  studio.scene.add(m.group);
  m.group.rotation.y = -0.32;
  m.lookYaw = 0.2;
  for (let i = 0; i < 24; i++) m.update(1 / 30);          // 머리카락과 옷자락이 자리를 잡게
  m.material.map = m.face.open;
  const c = m.headCenter();
  studio.aim(c.y - 0.045, 0.52, 1, 0.02, c.x);
  studio.render(renderer);
  const out = document.createElement('canvas');
  out.width = out.height = SIZE;
  out.getContext('2d').drawImage(renderer.domElement, 0, 0);
  studio.scene.remove(m.group);
  m.dispose();
  return out;
}

const paint = (el, pic) => { el.width = el.height = SIZE; el.getContext('2d').drawImage(pic, 0, 0); el.classList.add('on'); };

function work() {
  timer = 0;
  const next = waiting.entries().next().value;
  if (!next) return;
  const [key, { spec, els }] = next;
  waiting.delete(key);
  try {
    const pic = draw(spec);
    done.set(key, pic);
    if (done.size > KEEP) done.delete(done.keys().next().value);
    for (const el of els) paint(el, pic);
  } catch (e) { failed = true; waiting.clear(); console.error('얼굴 그림 실패', e); }
  if (waiting.size) timer = setTimeout(work, 60);
  clearTimeout(rest);
  rest = setTimeout(() => { if (renderer) { renderer.dispose(); renderer.forceContextLoss?.(); renderer = null; studio = null; } }, IDLE_MS);
}

function picture(key, spec) {
  const el = h('canvas', { class: 'pic' });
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
  return picture([classId, L.head, L.face, L.body, L.back, L.fc, strHash(name) % 60].join('|'), { classId, look: look || '', seed: strHash(name) });
}
export const npcPic = (id, npcLook) => picture('npc|' + npcLook + '|' + (strHash(id) % 60), { npcLook, seed: strHash(id) });
