// 일꾼(Web Worker): 몬스터의 모양을 뒤에서 빚어 숫자 배열로 보낸다. 화면은 그동안에도 끊기지 않는다.
//   받는 것: { key }   보내는 것: { key, geos } 또는 { key, err }
//   받는 것: { thin 번호, at 속성들, index, line, opts | steps }   보내는 것: { thin, geo | levels } — 이미 있는 모양의 삼각형을 줄인다(비무장의 구경꾼 arena/crowd.js, 멀리 있는 사람 level.js)
import * as THREE from 'three';
import { forgeMonster } from './monster.js';
import { simplify, thinLevels } from './simplify.js';

const pack = (g, send) => {
  if (!g) return null;
  const at = {};
  for (const k in g.attributes) { const a = g.attributes[k]; at[k] = [a.array, a.itemSize, a.normalized]; send.add(a.array.buffer); }
  const line = g.userData.outline?.attributes.normal.array; if (line) send.add(line.buffer);
  send.add(g.index.array.buffer);
  return { at, index: g.index.array, line, lineCount: g.userData.lineCount || 0, lineVerts: g.userData.lineVerts || 0, box: [...g.boundingBox.min, ...g.boundingBox.max], far: pack(g.userData.far, send) };
};
self.onmessage = ({ data }) => {
  if (data.thin !== undefined) {
    try {
      const g = new THREE.BufferGeometry(); for (const k in data.at) g.setAttribute(k, new THREE.BufferAttribute(...data.at[k])); g.setIndex(new THREE.BufferAttribute(data.index, 1)); if (data.line) g.userData.lineCount = data.line;
      if (data.steps) { const levels = thinLevels(g, data.steps); self.postMessage({ thin: data.thin, levels }, levels.map((l) => l.index.buffer)); return; }
      const send = new Set(), geo = pack(simplify(g, data.opts), send); self.postMessage({ thin: data.thin, geo }, [...send]);
    } catch (e) { self.postMessage({ thin: data.thin, err: String(e?.stack || e) }); }
    return;
  }
  try { const send = new Set(), geos = forgeMonster(data.key).map((g) => pack(g, send)); self.postMessage({ key: data.key, geos }, [...send]); } catch (e) { self.postMessage({ key: data.key, err: String(e?.stack || e) }); }
};
