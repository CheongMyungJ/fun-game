// 사람을 짓는 시험이 먼저 부르는 것: 머리와 옷의 바탕 자료를 파일에서 읽어 둔다
import { readFileSync } from 'node:fs';
// 그림판 흉내: 그리는 일은 모두 흘려듣고, 점을 읽으면 빈 그림을 준다
const paint = (c) => new Proxy({ canvas: c }, { set: (t, k, v) => { t[k] = v; return true; }, get: (t, k) => {
  const s = String(k);
  return k in t ? t[k] : /^create.*Gradient$/.test(s) ? () => ({ addColorStop() {} }) : s === 'createPattern' ? () => ({ setTransform() {} }) : s === 'measureText' ? () => ({ width: 10 })
    : /ImageData$/.test(s) && s !== 'putImageData' ? (...a) => { const [w, h] = a.length > 2 ? a.slice(2) : a; return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; } : () => {};
} });
globalThis.document ??= { createElement: () => { const c = { width: 1, height: 1, style: {} }; c.getContext = () => (c.g ??= paint(c)); return c; }, createElementNS: () => ({ style: {} }) };
globalThis.window ??= globalThis; globalThis.DOMMatrix ??= class { scale() { return this; } };
const url = (f) => 'data:application/octet-stream;base64,' + readFileSync(new URL('../client/src/' + f, import.meta.url)).toString('base64');
export async function loadFigure() {
  const toon = await import('../client/src/models/toondata.js'), wear = await import('../client/src/models/wear.js');
  await Promise.all([toon.loadToon(url('models/toon.bin')), wear.loadWear(url('models/wear/wear.bin'))]);
}
// 사진 맞추기 시험만 쓰는 사람 머리
export const loadHuman = async () => { const h = await import('../client/src/fit/human.js'); await h.loadHead(url('fit/head.bin')); return h; };
