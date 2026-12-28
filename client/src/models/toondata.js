// 만화 얼굴과 머리카락 가닥의 바탕 자료(tools/toonbake.mjs 가 굽는다). 단위는 미터, 두 눈 사이가 원점, 위가 +y, 앞이 +z, 캐릭터의 왼쪽이 +x.
let D = null, wait = null;
export const toonReady = () => !!D;
export const toonData = () => D;
export function parseToon(buf) {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n, at = (T, [p, c]) => new T(buf, o + p, c), out = { NA: h.na, NE: h.ne, cen: h.cen, faces: {}, hair: {} };
  for (const q in h.faces) {
    const F = h.faces[q], kind = at(Uint8Array, F.kind), morphs = {};
    for (const m in F.morphs) { const x = F.morphs[m]; morphs[m] = { i: at(Uint16Array, x.i), d: at(Int8Array, x.d), s: x.s }; }
    out.faces[q] = { n: F.n, ex: F.ex, pos: Float32Array.from(at(Int16Array, F.pos), (v) => v / h.ps), uv: Float32Array.from(at(Uint16Array, F.uv), (v) => v / 65535), kind: Uint8Array.from(kind, (k) => k & 7), ear: Uint8Array.from(kind, (k) => k >> 3), lv: F.lv.map((l) => at(Uint16Array, l)), morphs, skull: Float32Array.from(at(Uint16Array, F.skull), (v) => v / h.ps), shade: at(Uint8Array, F.shade) };
  }
  // 머리카락: 가닥마다 뿌리에서 끝으로 고리를 늘어놓은 것. k: 고리 하나의 점 수(5 둥근 가닥, 3 얇은 띠), u: 그림의 가로 자리, t: 고리마다 뿌리(0)~끝(1)
  for (const q in h.hair) {
    const H = h.hair[q], I = at(Uint8Array, H.info), P = at(Int16Array, H.pts), list = []; let i = 0, p = 0;
    for (let s = 0; s < H.n; s++) { const k = I[i], r = I[i + 1], u = [I[i + 2] / 100, I[i + 2] / 100 + I[i + 3] / 200], t = Float32Array.from(I.subarray(i + 4, i + 4 + r), (v) => v / 255); i += 4 + r; list.push({ k, r, u, t, p: Float32Array.from(P.subarray(p, p + k * r * 3), (v) => v / h.ps) }); p += k * r * 3; }
    out.hair[q] = { sex: H.sex, list, acc: (H.acc || []).map((a) => ({ p: Float32Array.from(at(Int16Array, a.p), (v) => v / h.ps), i: at(Uint16Array, a.i) })) };
  }
  return out;
}
const FILE = new URL('./toon.bin', import.meta.url).href;
export const loadToon = (url = FILE) => (wait ||= fetch(url).then((r) => { if (!r.ok) throw new Error('toon ' + r.status); return r.arrayBuffer(); }).then((b) => (D = parseToon(b))).catch((e) => { wait = null; throw e; }));
