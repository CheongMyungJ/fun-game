// 사람의 몸을 화면에 보이는 크기에 맞춰 성기게 그린다. 점은 하나만 두고 삼각형의 색인만 세 벌로 갈아 끼운다.
//   성긴 색인은 뒤에서 만들어(bank.js 의 thin) 오는 대로 쓴다. 그 전에는 본디 모양을 그린다
import * as THREE from 'three';
import { thin } from './bank.js';

export const STEPS = [{ target: 17000, err: 0.0045, col: 0.02, passes: 24, seam: 0.12 }, { target: 5200, err: 0.045, col: 0.02, passes: 30, crumb: 0.03, seam: 0.2 }];
// 화면에 선 키(점)가 이보다 작으면 한 단계 성기게. scale 은 품질 설정
export const LOD = { near: 560, far: 150, scale: 1 };
const _p = new THREE.Vector3(), _c = new THREE.Vector3(), _s = new THREE.Vector2();
const wear = (g, k) => {
  const L = g.userData.lod, line = g.userData.outline, q = k && L ? L[k - 1] : null; if (g.index !== (q ? q.at : g.userData.full)) g.setIndex(q ? q.at : g.userData.full);
  if (line && line.index !== g.index) { line.setIndex(g.index); line.setDrawRange(0, q ? q.line : g.userData.lineCount || Infinity); }
};
export function levelBody(model) {
  const g = model.mesh.geometry;
  if (!g.userData.full) { g.userData.full = g.index; thin(g, STEPS, ['position', 'normal', 'color', 'uv', 'skinIndex', 'skinWeight']).then((L) => { if (L) g.userData.lod = L.map((l) => ({ at: new THREE.BufferAttribute(l.index, 1), line: l.line })); }); }
  const pick = (r, cam) => {
    if (!cam.isPerspectiveCamera) return 0; r.getDrawingBufferSize(_s); const m = model.mesh.matrixWorld, d = Math.max(0.3, _c.setFromMatrixPosition(cam.matrixWorld).distanceTo(_p.setFromMatrixPosition(m).setY(_p.y + 1)));
    const px = (cam.projectionMatrix.elements[5] * model.height * _s.y * LOD.scale) / (d * 2); return px > LOD.near ? 0 : px > LOD.far ? 1 : 2;
  };
  for (const o of [model.mesh, model.outline]) if (o) o.onBeforeRender = (r, scene, cam) => wear(g, pick(r, cam));
  model.mesh.onBeforeShadow = () => wear(g, 2);
}
