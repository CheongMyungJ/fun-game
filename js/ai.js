/* 컴퓨터 선수: 공의 궤적을 예측해 자리를 잡고, 상황에 맞는 샷과 코스를 고른다. */
(function (root) {
  'use strict';
  const MG = root.MG;
  const C = MG.C;
  const clamp = MG.clamp, lerp = MG.lerp, gauss = MG.gauss;

  function moveTo(p, x, y, tol) {
    const dx = x - p.x, dy = y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < tol) { p.wishX = 0; p.wishY = 0; return d; }
    const k = Math.min(1, d / 0.5);
    p.wishX = dx / d * k; p.wishY = dy / d * k;
    return d;
  }

  const AI = {
    // level 0(초보) ~ 1(고수)
    create(level) {
      const L = clamp(level, 0, 1);
      return {
        L,
        react: lerp(0.5, 0.24, L),
        speedMul: lerp(0.78, 1.0, L),
        posErr: lerp(0.5, 0.08, L),
        errMul: lerp(1.9, 0.8, L),
        aggro: lerp(0.12, 0.9, L),
        chargeMax: lerp(0.2, 1.0, L),
        leaveOut: lerp(0.35, 0.98, L),
        serveQ: lerp(0.3, 0.93, L),
        serveFlat: lerp(0.15, 0.75, L),
        whiff: lerp(0.10, 0, L),
        lag: lerp(0.4, 0.1, L),
        hitId: -1, reactT: 0, plan: null, wait: 0,
        serveT: 0, serveArmed: false, tossHitT: 0.7, serveType: 'flat', serveAim: 0,
        netMode: false,
      };
    },

    reset(a) {
      a.hitId = -1; a.reactT = 0; a.plan = null; a.wait = 0;
      a.serveT = 0; a.serveArmed = false; a.netMode = false;
    },

    update(m, p, dt) {
      const a = p.ai, b = m.ball, st = m.state;
      const o = m.players[1 - p.idx];
      const isServer = m.score.server === p.idx;
      p.wishX = 0; p.wishY = 0;

      if (st === 'serve') {
        p.charging = false;
        if (!isServer) return;
        if (!a.serveArmed) { a.serveArmed = true; a.serveT = 0.9 + Math.random() * 0.9; }
        a.serveT -= dt;
        if (a.serveT <= 0) {
          a.serveArmed = false;
          const first = m.score.serveNum === 1;
          if (first) a.serveType = Math.random() < a.serveFlat ? 'flat' : (Math.random() < 0.5 ? 'slice' : 'topspin');
          else a.serveType = 'topspin';
          const q = clamp(a.serveQ + (Math.random() - 0.5) * 0.3, 0.05, 1);
          const off = (1 - q) * C.TOSS_WINDOW * (Math.random() < 0.5 ? -1 : 1);
          a.tossHitT = clamp(C.TOSS_IDEAL + off, 0.3, 1.0);
          const spots = [-0.85, 0, 0.85];
          a.serveAim = (a.L < 0.3 || !first ? 0 : spots[Math.floor(Math.random() * 3)]) + (Math.random() - 0.5) * 0.3;
          m.toss(p);
        }
        return;
      }
      if (st === 'toss') {
        if (isServer && m.tossT >= a.tossHitT) m.serveHit(p, a.serveType, { x: a.serveAim, y: 0 });
        return;
      }
      if (st !== 'rally') { p.charging = false; return; }

      if (b.lastHitter === p.idx) {
        // 내가 친 공이 날아가는 중: 다음 공에 대비해 자리로 돌아간다
        a.plan = null; p.charging = false;
        if (p.swingT >= 0 && p.swingT < a.lag) return; // 친 직후 잠깐 공을 바라본다
        const hx = clamp(b.x * 0.18, -1.4, 1.4);
        const hy = a.netMode ? p.sg * 3.0 : p.sg * (C.HALF_L + 0.7);
        moveTo(p, hx, hy, 0.25);
        p.wishX *= 0.8; p.wishY *= 0.8;
        return;
      }

      if (a.hitId !== b.hitId) {
        a.hitId = b.hitId;
        a.reactT = a.react * (0.75 + 0.5 * Math.random());
        a.plan = null; a.wait = 0;
      }
      if (a.reactT > 0) { a.reactT -= dt; return; }
      if (!a.plan) a.plan = AI.makePlan(m, p);
      const pl = a.plan;
      if (pl.leave) { p.charging = false; return; }

      const d = moveTo(p, pl.px, pl.py, 0.12);
      const tLeft = pl.t - m.time;
      if (d < 0.9) a.wait += dt;
      p.charging = tLeft < 0.6 && tLeft > -0.3;
      p.charge = clamp(a.wait / 0.7, 0, a.chargeMax);
      if (!pl.whiff && m.canHit(p) && (tLeft <= 0.02 || m.shouldAutoSwing(p))) {
        const c = AI.chooseShot(m, p, a, o, pl);
        const atNet = Math.abs(p.y) < 5.0;
        m.doHit(p, c.type, c.aim, p.charge);
        // 짧은 공을 받았을 때는 네트로 전진해 마무리를 노린다
        const shortBall = Math.abs(b.y) < 8.5 && c.type !== 'lob';
        a.netMode = a.L > 0.3 && (atNet || (shortBall && Math.random() < 0.5 * a.L) || (c.type === 'drop' && Math.random() < 0.5));
      }
    },

    makePlan(m, p) {
      const a = p.ai, b = m.ball;
      const path = MG.tracePath(b, m.surf, 5);
      if (!path.length) return { leave: true };

      // 아웃될 공은 건드리지 않는다
      if (b.bounces === 0) {
        let fb = null;
        for (let i = 0; i < path.length; i++) if (path[i].bounced) { fb = path[i]; break; }
        if (fb) {
          const yy = fb.y * p.sg, mg = 0.25;
          let out;
          if (b.isServe) {
            const bx = fb.x * b.boxSign;
            out = yy <= 0 || yy > C.SERVICE + mg || bx < -mg || bx > C.HALF_W + mg;
          } else {
            out = yy <= 0 || yy > C.HALF_L + mg || Math.abs(fb.x) > C.HALF_W + mg;
          }
          if (fb.net || yy <= 0) return { leave: true };
          if (out && Math.random() < a.leaveOut) return { leave: true };
        }
      }

      const sp = p.maxSpeed * p.speedMul;
      const nearNet = Math.abs(p.y) < 6.5;
      let best = null, bestScore = -1e9;
      for (let i = 0; i < path.length; i++) {
        const pt = path[i];
        if (pt.nb >= 2) break;
        if (pt.y * p.sg <= 0.4) continue;
        if (pt.z > C.REACH_Z + 0.2) continue;
        const volley = pt.nb === 0;
        if (volley) {
          if (b.isServe) continue;
          if (!nearNet && pt.z < C.SMASH_Z) continue;
          if (pt.z < 0.5) continue;
        }
        const px = clamp(pt.x - p.fwd * 0.45, -7.4, 7.4);
        let py = pt.y - p.fwd * 0.3;
        py = p.sg < 0 ? clamp(py, -(C.HALF_L + 4.1), -0.8) : clamp(py, 0.8, C.HALF_L + 4.1);
        const dist = Math.hypot(px - p.x, py - p.y);
        const need = Math.max(0, dist - 0.9) / sp;
        const slack = pt.t - need;
        let score = slack >= 0 ? 2 + Math.min(slack, 0.6) : slack * 4;
        score -= Math.abs(pt.z - 1.05) * 1.2;
        if (volley) score += pt.z >= C.SMASH_Z ? 0.9 : 0.3;
        score -= pt.t * 0.15;
        if (score > bestScore) { bestScore = score; best = { pt, px, py, slack }; }
      }
      if (!best) return { leave: true };
      return {
        px: best.px + gauss() * a.posErr,
        py: best.py + gauss() * a.posErr * 0.6,
        t: m.time + best.pt.t,
        late: best.slack < 0.12,
        whiff: best.slack < 0.3 && Math.random() < a.whiff,
        leave: false,
      };
    },

    chooseShot(m, p, a, o, pl) {
      const b = m.ball, L = a.L;
      const oNet = Math.abs(o.y) < 5.0;
      const oDeep = Math.abs(o.y) > C.HALF_L + 1.0;
      const stretch = Math.abs(b.x - p.x) / C.REACH_X;
      const defensive = pl.late || stretch > 0.75;
      const r = Math.random();
      let type;
      if (b.z >= C.SMASH_Z) type = 'flat';
      else if (oNet) type = r < 0.25 + 0.3 * L ? 'lob' : (r < 0.8 ? 'topspin' : 'flat');
      else if (defensive) type = r < 0.5 ? 'slice' : (r < 0.7 ? 'lob' : 'topspin');
      else if (oDeep && Math.abs(b.y) < 9.5 && r < 0.25 * L) type = 'drop';
      else type = r < 0.5 ? 'topspin' : (r < 0.72 + 0.12 * L ? 'flat' : 'slice');

      const open = o.x >= 0 ? -1 : 1;
      let ax;
      if (Math.random() < a.aggro) ax = open * (0.5 + 0.5 * Math.random());
      else ax = (Math.random() * 2 - 1) * 0.6;
      let ay = lerp(-0.3, 0.55, Math.random()) * (0.5 + 0.5 * L);
      if (type === 'lob') ay = 0.1;
      if (type === 'drop') ay = Math.random() * 0.6 - 0.3;
      return { type, aim: { x: ax, y: ay } };
    },
  };

  MG.AI = AI;
})(typeof window !== 'undefined' ? window : globalThis);
