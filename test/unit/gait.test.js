// 걸음걸이: 디딘 발이 땅에서 미끄러지지 않고, 발이 땅에 묻히거나 뜨지 않는가
import test from 'node:test';
import assert from 'node:assert/strict';
import { bipedLegs, restFeet, bipedGait, bipedGround, legFK, legIK, rotYXZ } from '../../client/src/models/gait.js';

const BONES = ['hips', 'spine', 'chest', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];
const dims = { thigh: 0.445, shin: 0.475, ankle: 0.075, hipW: 0.078, legDrop: 0.04, hipY: 0.96 };

function walker() {
  const I = Object.fromEntries(BONES.map((n, i) => [n, i])), count = BONES.length, n3 = count * 3;
  const M = {
    I, rig: { count, PX: n3, PY: n3 + 1, PZ: n3 + 2 }, gait: { stride: 1, width: 1, kick: 1, arm: 0.8, armL: 1, armR: 1, hip: 1, twist: 1, bounce: 1, idle: 1, look: 1 },
    runPose: new Float32Array(n3 + 3), stance: new Float32Array(n3 + 3), soft: 1, waddle: 0, calmW: 1, seed: 0.4, v: 0, dist: 0, dir: 1, cyc: 0, shuffle: 0, leanX: 0, leanZ: 0, turn: 0,
  };
  bipedLegs(M, dims, 0.12, 0.066);
  M.rest = restFeet(M, M.stance);
  return M;
}

for (const [name, speed] of [['걷기', 1.4], ['속보', 3], ['달리기', 6.5]]) {
  test(`${name}(초속 ${speed}m): 디딘 발이 제자리에 있다`, () => {
    const M = walker(), P = new Float32Array(M.stance.length), R = new Float64Array(9), a = [0, 0, 0], dt = 1 / 60;
    M.v = speed; M.dist = speed * dt;
    let z = 0, slip = 0, go = 0, planted = 0; const last = [null, null];
    for (let f = 0; f < 300; f++) {
      z += M.dist; P.fill(0);
      bipedGait(M, P, f * dt, 1, dt);
      assert.ok(P.every(Number.isFinite), '관절 값이 수여야 한다');
      const root = P[M.rig.PY] + bipedGround(M, P) + M.hipY;
      rotYXZ(P[0], P[1], P[2], R);
      let low = Infinity;
      M.legs.forEach((g, j) => {
        legFK(g, R, P[g.li], P[g.li + 1], P[g.li + 2], P[g.si], a);
        const y = root + a[1] - g.ank, wz = z + P[M.rig.PZ] + a[2]; low = Math.min(low, y);
        // 발이 땅에 평평하게 닿아 있는 동안만 잰다
        const flat = y < 0.012 && Math.abs(P[g.fi]) < 0.1;
        if (flat && last[j] !== null) { slip += Math.abs(wz - last[j]); go += M.dist; planted++; }
        last[j] = flat ? wz : null;
      });
      assert.ok(low > -0.02, `발이 땅에 묻혔다 ${low.toFixed(3)}`);
    }
    assert.ok(planted > 20, `디딘 순간이 있어야 한다(${planted})`);
    assert.ok(slip / go < 0.12, `미끄러짐 ${(slip / go * 100).toFixed(1)}%`);
  });
}

test('다리 역운동학은 닿을 수 있는 자리에 발목을 정확히 놓는다', () => {
  const M = walker(), g = M.legs[0], R = rotYXZ(0.1, 0.2, 0.05, new Float64Array(9)), q = [0, 0, 0, 0], a = [0, 0, 0];
  for (const [x, y, z] of [[0.08, -0.8, 0.1], [0.1, -0.7, -0.25], [0.02, -0.6, 0.35], [0.15, -0.75, 0]]) {
    legIK(g, R, x, y, z, 0.1, q);
    legFK(g, R, q[0], q[1], q[2], q[3], a);
    assert.ok(Math.hypot(a[0] - x, a[1] - y, a[2] - z) < 1e-3, `${[x, y, z]} → ${a.map((v) => v.toFixed(3))}`);
    assert.ok(q[3] >= 0, '무릎은 뒤로만 굽는다');
  }
});
