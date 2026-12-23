// 일꾼(Web Worker): 몬스터의 모양을 뒤에서 빚어 숫자 배열로 보낸다. 화면은 그동안에도 끊기지 않는다.
//   받는 것: { key }   보내는 것: { key, geos } 또는 { key, err }
import { forgeMonster } from './monster.js';

const pack = (g, send) => {
  if (!g) return null;
  const at = {};
  for (const k in g.attributes) { const a = g.attributes[k]; at[k] = [a.array, a.itemSize, a.normalized]; send.add(a.array.buffer); }
  const line = g.userData.outline?.attributes.normal.array; if (line) send.add(line.buffer);
  send.add(g.index.array.buffer);
  return { at, index: g.index.array, line, lineCount: g.userData.lineCount || 0, lineVerts: g.userData.lineVerts || 0, box: [...g.boundingBox.min, ...g.boundingBox.max], far: pack(g.userData.far, send) };
};
self.onmessage = ({ data }) => {
  try { const send = new Set(), geos = forgeMonster(data.key).map((g) => pack(g, send)); self.postMessage({ key: data.key, geos }, [...send]); } catch (e) { self.postMessage({ key: data.key, err: String(e?.stack || e) }); }
};
