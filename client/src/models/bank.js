// 몬스터 모양 곳간: 곧 만날 몬스터를 뒤에서 미리 빚어 둔다.
//   warmMonsters(이름들, 급한가) 미리 빚기 · monsterReady(이름) 바로 세울 수 있는가 · whenMonster(이름) 다 되면 이어지는 약속
//   일꾼을 못 쓰는 곳에서는 만날 때 바로 빚는다(createMonster 가 스스로 한다).
import * as THREE from 'three';
import { hasMonster, putMonster } from './monster.js';

let worker = null, off = typeof Worker === 'undefined', busy = null, idle = 0;
const queue = [], waits = new Map();

export const unpack = (p) => {
  if (!p) return null;
  const g = new THREE.BufferGeometry();
  for (const k in p.at) g.setAttribute(k, new THREE.BufferAttribute(...p.at[k]));
  g.setIndex(new THREE.BufferAttribute(p.index, 1));
  g.boundingBox = new THREE.Box3(new THREE.Vector3(...p.box.slice(0, 3)), new THREE.Vector3(...p.box.slice(3))); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  if (p.lineCount) { g.userData.lineCount = p.lineCount; g.userData.lineVerts = p.lineVerts; }
  if (p.line) {
    const o = new THREE.BufferGeometry(); for (const k in g.attributes) if (k !== 'normal') o.setAttribute(k, g.attributes[k]);
    o.setAttribute('normal', new THREE.BufferAttribute(p.line, 3)); o.setIndex(g.index); if (p.lineCount) o.setDrawRange(0, p.lineCount); o.boundingBox = g.boundingBox; o.boundingSphere = g.boundingSphere; g.userData.outline = o;
  }
  if (p.far) g.userData.far = unpack(p.far);
  return g;
};
// 이미 있는 모양의 삼각형을 뒤에서 줄인다. o: simplify 의 선택지, 또는 단계별 선택지의 목록(level.js). 일꾼을 못 쓰면 null 로 이어진다
let thinner = typeof Worker === 'undefined' ? false : null, thinNo = 0, thinIdle = 0; const thinWait = new Map();
export function thin(geo, o, names = Object.keys(geo.attributes)) {
  if (thinner === false) return Promise.resolve(null);
  if (!thinner) {
    try { thinner = new Worker(new URL('./forge.js', import.meta.url), { type: 'module' }); } catch { thinner = false; return Promise.resolve(null); }
    thinner.onmessage = ({ data }) => {
      const go = thinWait.get(data.thin); thinWait.delete(data.thin); if (data.err) console.warn('모양을 줄이지 못했습니다', data.err);
      go?.(data.err ? null : data.levels || unpack(data.geo)); clearTimeout(thinIdle); if (!thinWait.size) thinIdle = setTimeout(() => { if (!thinWait.size) { thinner?.terminate(); thinner = null; } }, 15000);
    };
    thinner.onerror = () => { thinner = false; for (const go of thinWait.values()) go(null); thinWait.clear(); };
  }
  const at = {}; for (const k of names) { const a = geo.attributes[k]; if (a) at[k] = [a.array, a.itemSize, a.normalized]; }
  return new Promise((go) => { const id = ++thinNo; thinWait.set(id, go); thinner.postMessage({ thin: id, at, index: geo.index.array, line: geo.userData.lineCount || 0, ...(Array.isArray(o) ? { steps: o } : { opts: o }) }); });
}
const settle = (key) => { waits.get(key)?.go(); waits.delete(key); };
// 일꾼이 멎으면 남은 것은 만날 때 바로 빚는다
function quit(why) { if (why) console.warn('몬스터 일꾼을 쓰지 못합니다', why); off = true; worker?.terminate(); worker = null; busy = null; queue.length = 0; for (const k of [...waits.keys()]) settle(k); }
function next() {
  if (off || busy) return;
  while (queue.length && hasMonster(queue[0])) settle(queue.shift());
  clearTimeout(idle);
  if (!queue.length) { if (worker) idle = setTimeout(() => { if (!busy) { worker?.terminate(); worker = null; } }, 20000); return; }
  if (!worker) {
    try { worker = new Worker(new URL('./forge.js', import.meta.url), { type: 'module' }); } catch (e) { quit(e); return; }
    worker.onmessage = ({ data }) => { busy = null; if (data.err) console.warn('몬스터 모양을 빚지 못했습니다', data.key, data.err); else putMonster(data.key, data.geos.map(unpack)); settle(data.key); next(); };
    worker.onerror = (e) => quit(e.message || '읽지 못함');
  }
  busy = queue.shift(); worker.postMessage({ key: busy });
}
export const monsterReady = (key) => off || hasMonster(key);
export function warmMonsters(keys, rush = false) {
  if (off) return;
  for (const k of rush ? [...keys].reverse() : keys) {
    if (hasMonster(k) || busy === k) continue;
    const i = queue.indexOf(k); if (i >= 0) { if (!rush) continue; queue.splice(i, 1); }
    rush ? queue.unshift(k) : queue.push(k);
  }
  next();
}
export function whenMonster(key) {
  if (monsterReady(key)) return Promise.resolve();
  let w = waits.get(key); if (!w) { let go; const p = new Promise((r) => { go = r; }); waits.set(key, (w = { p, go })); }
  warmMonsters([key], true);
  return w.p;
}
