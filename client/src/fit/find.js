// 사진에서 얼굴의 자리 478점을 찾는다. 도구(MediaPipe Face Landmarker, Apache 2.0)와 그 자료는 우리 서버에서 받아 이 기기 안에서만 돌린다: 사진은 어디로도 보내지 않는다.
import LOADER from '../../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url';
import WASM from '../../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url';
import MODEL from './face.task?url';
import HAIR from './hair.task?url';

let ready = null;
export const FIND_MB = 8;                    // 처음 한 번 받는 크기(압축해서)
async function pull(url, tell) {
  const r = await fetch(url); if (!r.ok) throw new Error('받지 못했습니다 ' + r.status);
  const out = [], rd = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; out.push(value); n += value.length; tell(n); }
  const b = new Uint8Array(n); let at = 0; for (const c of out) { b.set(c, at); at += c.length; } return b;
}
// tell(0~1): 받는 정도
export function openFinder(tell = () => {}) {
  return (ready ||= (async () => {
    const full = [9.6e6, 3.8e6, 0.8e6], got = full.map(() => 0), all = full.reduce((a, b) => a + b, 0), say = (i) => (n) => { got[i] = Math.min(n, full[i]); tell(got.reduce((a, b) => a + b, 0) / all); };
    const [{ FaceLandmarker, ImageSegmenter }, , model, comb] = await Promise.all([import('@mediapipe/tasks-vision'), pull(WASM, say(0)), pull(MODEL, say(1)), pull(HAIR, say(2)).catch(() => null)]);      // 도구는 미리 받아 두었으므로(진행을 보이려고) 아래에서는 저장된 것을 읽는다
    const F = await FaceLandmarker.createFromOptions({ wasmLoaderPath: LOADER, wasmBinaryPath: WASM }, { baseOptions: { modelAssetBuffer: model, delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 3, outputFaceBlendshapes: true, minFaceDetectionConfidence: 0.3, minFacePresenceConfidence: 0.3 });
    return { find: (cv) => pickFace(F.detect(cv), cv.width, cv.height), hair: (list) => combs(ImageSegmenter, comb, list), close() { F.close(); ready = null; } };
  })().catch((e) => { ready = null; throw e; }));
}
// 그림마다 머리카락인 정도(0~1)를 그림과 같은 크기의 표로. 얼굴 찾는 도구와 함께 두면 기억을 많이 쓰므로 쓸 때만 띄운다. 못 하면 null
async function combs(Segmenter, model, list) {
  if (!model) return list.map(() => null); let S = null;
  try {
    S = await Segmenter.createFromOptions({ wasmLoaderPath: LOADER, wasmBinaryPath: WASM }, { baseOptions: { modelAssetBuffer: model.slice(), delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true });
    return list.map((cv) => { const r = S.segment(cv), m = r.confidenceMasks?.at(-1), o = m && { w: m.width, h: m.height, a: m.getAsFloat32Array().slice() }; r.close(); return o; });
  } catch (e) { console.warn('머리카락을 찾지 못함', e); return list.map(() => null); } finally { S?.close(); }
}
// 여럿이면 가장 큰 얼굴. 자리는 그림의 px(z 도 같은 단위, 작을수록 앞)
function pickFace(r, w, h) {
  let best = null, size = 0;
  (r.faceLandmarks || []).forEach((L, i) => { const s = Math.hypot((L[10].x - L[152].x) * w, (L[10].y - L[152].y) * h); if (s > size) { size = s; best = { pts: L.map((p) => [p.x * w, p.y * h, p.z * w]), mood: Object.fromEntries((r.faceBlendshapes?.[i]?.categories || []).map((c) => [c.categoryName, c.score])), size: s, many: r.faceLandmarks.length }; } });
  return best;
}
