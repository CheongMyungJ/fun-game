/* 공 물리: 중력 + 스핀, 네트, 바운드. 무작위 요소 없이 결정적으로 움직인다(온라인 동기화용). */
(function (root) {
  'use strict';
  const MG = root.MG;
  const C = MG.C;

  MG.netHeightAt = function (x, nw) {
    const t = Math.min(1, Math.abs(x) / (nw || C.NET_HALF_W));
    return C.NET_H + (C.NET_POST_H - C.NET_H) * t * t;
  };

  MG.newBall = function () {
    return {
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
      spinA: 0, shot: 'flat', bounces: 0, rolling: false,
      lastHitter: -1, lastTeam: -1, dead: false, isServe: false, boxSign: 1, touchedNet: false,
      hitId: 0, visible: false,
      fx: null, // 이 공에 실린 필살기(없으면 null)
    };
  };

  MG.copyBall = function (b) {
    return Object.assign({}, b);
  };

  // 한 스텝 진행. ev 배열에 {type:'bounce'|'net'|'cord'|'wall'} 사건을 쌓는다.
  MG.stepBall = function (b, dt, surf, ev) {
    const px = b.x, py = b.y, pz = b.z;
    b.vz -= (C.G + b.spinA) * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;

    // 네트 통과 판정
    if (py !== 0 && ((py < 0) !== (b.y < 0) || b.y === 0)) {
      const t = py / (py - b.y);
      const xi = px + (b.x - px) * t;
      const zi = pz + (b.z - pz) * t;
      const NW = surf.netHalfW || C.NET_HALF_W;
      if (Math.abs(xi) <= NW) {
        const nh = MG.netHeightAt(xi, NW);
        if (zi < nh - 0.03) {
          // 네트에 걸림: 친 쪽 코트로 떨어진다
          b.x = xi;
          b.y = (py > 0 ? 1 : -1) * 0.08;
          b.z = Math.max(zi, 0);
          b.vx *= 0.15;
          b.vy *= -0.07;
          b.vz = Math.min(b.vz, 0.5) * 0.4;
          b.spinA = 0;
          if (ev) ev.push({ type: 'net', x: xi, z: zi });
        } else if (zi < nh + 0.05) {
          // 네트 코드: 맞고 넘어간다
          b.vy *= 0.5;
          b.vx *= 0.6;
          b.vz = Math.abs(b.vz) * 0.25 + 1.4;
          b.spinA = 0;
          b.touchedNet = true;
          if (ev) ev.push({ type: 'cord', x: xi, z: zi });
        }
      }
    }

    // 바닥
    if (b.z <= 0 && b.vz <= 0) {
      b.z = 0;
      if (b.rolling) {
        b.vz = 0;
        const k = Math.max(0, 1 - 3 * dt);
        b.vx *= k; b.vy *= k;
      } else {
        const S = MG.SHOTS[b.shot] || MG.SHOTS.flat;
        const first = b.bounces === 0;
        const e = surf.e * (first ? S.bounceV : 1);
        const f = MG.clamp(surf.f + (first ? S.bounceH : 0), 0.2, 0.95);
        const vin = -b.vz;
        b.vz = vin * e;
        b.vx *= f; b.vy *= f;
        b.spinA *= 0.25;
        b.bounces++;
        if (b.vz < 0.7) { b.vz = 0; b.rolling = true; }
        if (ev) ev.push({ type: 'bounce', x: b.x, y: b.y, n: b.bounces, speed: vin });
      }
    }

    // 담장
    if (Math.abs(b.y) > C.BOUND_Y) {
      b.y = MG.sign(b.y) * C.BOUND_Y;
      b.vy *= -0.3; b.vx *= 0.6;
      if (ev) ev.push({ type: 'wall', x: b.x, y: b.y, z: b.z });
    }
    if (Math.abs(b.x) > C.BOUND_X) {
      b.x = MG.sign(b.x) * C.BOUND_X;
      b.vx *= -0.3; b.vy *= 0.6;
      if (ev) ev.push({ type: 'wall', x: b.x, y: b.y, z: b.z });
    }
  };

  // 목표 지점에 떨어지는 초기 속도 계산. 네트를 clear 만큼 넘기도록 필요하면 궤적을 띄운다.
  MG.solveShot = function (p0, tx, ty, vh, g, clear, nw) {
    const dx = tx - p0.x, dy = ty - p0.y;
    const d = Math.hypot(dx, dy) || 0.001;
    let t = d / Math.max(vh, 1);
    if ((p0.y < 0) !== (ty < 0) && Math.abs(dy) > 0.01) {
      const f = MG.clamp(Math.abs(p0.y) / Math.abs(dy), 0.03, 0.97);
      const xn = p0.x + dx * f;
      const zn = MG.netHeightAt(xn, nw) + clear;
      const rhs = 2 * (zn - p0.z * (1 - f)) / (g * f * (1 - f));
      if (rhs > 0) t = Math.max(t, Math.sqrt(rhs));
    }
    const vz = (0.5 * g * t * t - p0.z) / t;
    return { vx: dx / t, vy: dy / t, vz, t };
  };

  // 다음 첫 바운드 지점 예측 (착지 표시용)
  MG.predictBounce = function (b, surf) {
    const c = MG.copyBall(b);
    const ev = [];
    const dt = C.DT;
    for (let i = 0; i < 120 * 5; i++) {
      MG.stepBall(c, dt, surf, ev);
      for (let k = 0; k < ev.length; k++) {
        if (ev[k].type === 'bounce') return { x: ev[k].x, y: ev[k].y, t: (i + 1) * dt };
      }
      ev.length = 0;
    }
    return null;
  };

  // 궤적 샘플링 (AI 예측용). 1/60초 간격으로, 두 번째 바운드나 담장에 닿기 전까지(그 뒤의 공은 칠 수 없다).
  // 돌려주는 배열에 wall(담장에 닿아 끝났는가), cord(네트를 스쳤는가)를 함께 적는다.
  MG.tracePath = function (b, surf, maxT) {
    const c = MG.copyBall(b);
    const ev = [];
    const dt = C.DT;
    const pts = [];
    const n = Math.floor((maxT || 4) / dt);
    let net = false;
    pts.wall = false;
    for (let i = 0; i < n; i++) {
      MG.stepBall(c, dt, surf, ev);
      let bounced = false, wall = false;
      for (let k = 0; k < ev.length; k++) {
        if (ev[k].type === 'bounce') bounced = true;
        else if (ev[k].type === 'net') net = true;
        else if (ev[k].type === 'wall') wall = true;
      }
      ev.length = 0;
      if (i % 2 === 1 || bounced) {
        pts.push({ t: (i + 1) * dt, x: c.x, y: c.y, z: c.z, vz: c.vz, v: Math.hypot(c.vx, c.vy, c.vz), nb: c.bounces, bounced, net });
      }
      if (wall) { pts.wall = true; break; }
      if (c.bounces >= 2) break;
    }
    pts.cord = c.touchedNet;
    return pts;
  };

  // 코트의 선(바닥 좌표의 사각형 [x0, y0, x1, y1]). 판정과 똑같이 맞춘 정밀한 선이다:
  // 공 자국(반지름 MARK_R)이 선에 조금이라도 닿으면 인, 곧 선의 바깥 가장자리는 경계에서 LINE_TOL - MARK_R 만큼 밖에 있다.
  MG.courtLines = function (halfW) {
    const o = C.LINE_TOL - C.MARK_R;
    const HL = C.HALF_L, SV = C.SERVICE, SW = C.HALF_W;
    const L = [];
    for (let s = -1; s <= 1; s += 2) {
      const band = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
      let q = band(halfW - 0.05, halfW + o);
      L.push([q[0], -HL - o, q[1], HL + o]);                // 사이드라인
      if (halfW > SW + 0.01) { q = band(SW - 0.05, SW + o); L.push([q[0], -HL - o, q[1], HL + o]); } // 복식 코트의 단식 사이드라인
      q = band(HL - 0.08, HL + o);
      L.push([-halfW - o, q[0], halfW + o, q[1]]);          // 베이스라인
      q = band(SV - 0.03, SV + o);
      L.push([-SW - o, q[0], SW + o, q[1]]);                // 서비스 라인
      q = band(HL - 0.3, HL);
      L.push([-o, q[0], o, q[1]]);                          // 센터 마크
    }
    L.push([-o, -SV - o, o, SV + o]);                       // 센터 서비스 라인
    return L;
  };

  // 공 자국이 어느 선에든 닿았는가(분필 가루 효과용)
  MG.onLine = function (x, y, halfW) {
    const r = C.MARK_R, L = MG.courtLines(halfW);
    for (let i = 0; i < L.length; i++) {
      const q = L[i];
      if (x + r >= q[0] && x - r <= q[2] && y + r >= q[1] && y - r <= q[3]) return true;
    }
    return false;
  };
})(typeof window !== 'undefined' ? window : globalThis);
