/* 컴퓨터 선수: 공의 궤적을 예측해 자리를 잡고, 상황에 맞는 샷과 코스를 고른다.
   복식에서는 파트너와 누가 받을지 정하고, 받지 않는 쪽은 빈 자리를 지킨다. */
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
    /* level 0(초보) ~ 1(고수), 1 을 넘으면 달인(1.2 까지). style 은 선수의 버릇: 아래 값들을 덮어쓴다.
         rush  치고 나서 네트로 달려드는 정도(0~1)      stay  절대 네트로 나오지 않는다
         mix   평소 샷 배합 [탑스핀, 플랫, 슬라이스]   dropK·lobK  드롭샷·로브를 즐기는 정도(1 이 보통)
         perf·off  타이밍이 퍼펙트일 확률 / 어긋날 확률   smart  상대의 역동작과 지친 틈을 노리는 정도(0~1) */
    create(level, style) {
      const L = clamp(level, 0, 1), X = clamp((level - 1) / 0.2, 0, 1);
      const a = {
        L, rush: 0, stay: false, mix: null, dropK: 1, lobK: 1,
        react: lerp(0.5, 0.24, L) - 0.05 * X,
        speedMul: lerp(0.78, 1.0, L),
        posErr: lerp(0.5, 0.08, L),
        errMul: lerp(1.9, 0.8, L) - 0.1 * X,
        aggro: lerp(0.12, 0.9, L) + 0.1 * X,
        perf: lerp(0.1, 0.4, L) + 0.12 * X,
        off: lerp(0.2, 0.04, L) - 0.015 * X,
        smart: clamp((L - 0.35) / 0.55, 0, 1) * (0.75 + 0.25 * X),
        chargeMax: lerp(0.2, 1.0, L),
        leaveOut: lerp(0.35, 0.98, L),
        serveQ: lerp(0.3, 0.93, L),
        serveFlat: lerp(0.15, 0.75, L),
        whiff: lerp(0.10, 0, L),
        lag: lerp(0.4, 0.1, L),
        hitId: -1, reactT: 0, plan: null, wait: 0,
        serveT: 0, serveArmed: false, tossHitT: 0.7, serveType: 'flat', serveAim: 0,
        netMode: false, side: 0,
      };
      if (style) Object.assign(a, style);
      return a;
    },

    reset(a) {
      a.hitId = -1; a.reactT = 0; a.plan = null; a.wait = 0;
      a.serveT = 0; a.serveArmed = false; a.netMode = false; a.side = 0;
    },

    update(m, p, dt) {
      const a = p.ai, b = m.ball, st = m.state;
      const isServer = m.srv === p.idx;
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
        if (isServer && m.tossT >= a.tossHitT && m.serveHit(p, a.serveType, { x: a.serveAim, y: 0 })) {
          if (a.rush && Math.random() < a.rush) a.netMode = true; // 서브 앤 발리
        }
        return;
      }
      if (st !== 'rally') { p.charging = false; return; }

      if (m.doubles) AI.formation(m, p, a);

      if (b.lastTeam === p.team) {
        // 우리 팀이 친 공이 날아가는 중: 다음 공에 대비해 자리로 돌아간다
        a.plan = null; p.charging = false;
        if (p.swingT >= 0 && p.swingT < a.lag) return; // 친 직후 잠깐 공을 바라본다
        const h = AI.home(m, p, a);
        moveTo(p, h.x, h.y, 0.25);
        p.wishX *= 0.8; p.wishY *= 0.8;
        return;
      }

      if (a.hitId !== b.hitId) {
        a.hitId = b.hitId;
        a.reactT = a.react * (0.75 + 0.5 * Math.random()) + (b.fx === 'ghost' ? 0.2 : 0); // 도깨비 샷은 읽는 데 한 박자 더 걸린다
        a.plan = null; a.wait = 0;
      }
      if (a.reactT > 0) { a.reactT -= dt; return; }

      if (m.doubles && AI.taker(m, p.team) !== p.idx) {
        // 파트너가 받을 공: 빈 쪽을 지킨다
        a.plan = null; p.charging = false; a.wait = 0;
        const h = AI.cover(m, p, a);
        moveTo(p, h.x, h.y, 0.25);
        p.wishX *= 0.8; p.wishY *= 0.8;
        return;
      }

      if (!a.plan) a.plan = AI.makePlan(m, p);
      const pl = a.plan;
      if (pl.leave) { p.charging = false; return; }
      if (p.sp && p.gauge >= 1) AI.special(m, p, pl);

      const d = moveTo(p, pl.px, pl.py, 0.12);
      const tLeft = pl.t - m.time;
      if (d < 0.9) a.wait += dt;
      p.charging = tLeft < 0.6 && tLeft > -0.3;
      p.charge = clamp(a.wait / 0.7, 0, a.chargeMax);
      if (!pl.whiff && m.canHit(p) && (tLeft <= 0.02 || m.shouldAutoSwing(p))) {
        const c = AI.chooseShot(m, p, a, pl);
        const atNet = Math.abs(p.y) < 5.0;
        m.doHit(p, c.type, c.aim, c.putAway ? Math.max(p.charge, 0.45 + 0.45 * a.L) : p.charge, AI.timing(m, p, pl));
        // 짧은 공을 받았을 때는 네트로 전진해 마무리를 노린다
        const shortBall = Math.abs(b.y) < 8.5 && c.type !== 'lob';
        a.netMode = !a.stay && (a.L > 0.3 || a.rush > 0) && (atNet || (shortBall && Math.random() < 0.5 * a.L)
          || (c.type === 'drop' && Math.random() < 0.5) || Math.random() < a.rush * (shortBall ? 1 : 0.45));
      }
    },

    /* 이번 타구의 타이밍. 사람은 버튼을 떼는 순간으로 가리지만, 컴퓨터는 실력에 따른 확률로 정한다.
       몰려서 치거나(늦게 도착, 팔을 뻗음) 지쳤을수록 어긋나기 쉽다: 상대를 흔들면 실수가 나온다. */
    timing(m, p, pl) {
      const a = p.ai, fat = m.fatigue(p);
      const press = (pl.late ? 1 : 0) + clamp(Math.abs(m.ball.x - p.x) / C.REACH_X - 0.55, 0, 0.45) * 2.2;
      const perf = a.perf * (1 - 0.6 * fat) / (1 + 1.2 * press);
      const off = Math.min(0.8, a.off * (1 + 1.4 * fat) * (1 + press));
      const r = Math.random();
      if (r < perf) return { g: 1, k: 0 };
      if (r < perf + off) return Math.random() < 0.45 ? { g: 2, k: Math.random() * 0.8 } : { g: 3, k: 0.3 + Math.random() * 0.6 };
      return { g: 0, k: 0 };
    },

    // 필살기: 강화형은 필요할 때 바로 쓰고, 타구형은 무리 없이 칠 수 있는 공에 걸어 둔다(상대가 미리 알아챌 틈이 생긴다)
    special(m, p, pl) {
      const S = MG.SPECIALS[p.sp];
      if (S.kind === 'buff') {
        if (p.buff) return;
        const far = Math.hypot(pl.px - p.x, pl.py - p.y) > 2.2;
        if (p.sp !== 'dash' || far || pl.late) m.useSpecial(p);
        return;
      }
      if (p.spArmed || pl.whiff || pl.late) return;
      if (p.sp === 'feather') {
        // 깃털 드롭은 상대가 뒤에 물러나 있고, 내가 너무 뒤에 있지 않을 때만
        for (const q of m.players) if (q.team !== p.team && Math.abs(q.y) < C.HALF_L - 1.5) return;
        if (Math.abs(pl.py) > C.HALF_L + 0.5) return;
      }
      m.useSpecial(p);
    },

    // ───────── 복식 대형 ─────────
    // 파트너와 좌우를 나눠 맡는다. 포인트가 시작될 때 서 있던 자리로 앞/뒤 역할도 정해진다.
    formation(m, p, a) {
      const mate = m.players[p.idx ^ 2];
      if (!a.side) {
        a.side = p.x >= mate.x ? 1 : -1;
        a.netMode = Math.abs(p.y) < 6.5;
      } else if ((p.x - mate.x) * a.side < -0.8) {
        a.side = -a.side; // 파트너와 자리가 엇갈렸으면 지금 있는 쪽을 맡는다
      }
    },

    home(m, p, a) {
      const b = m.ball;
      if (!m.doubles) return { x: clamp(b.x * 0.18, -1.4, 1.4), y: a.netMode ? p.sg * 3.0 : p.sg * (C.HALF_L + 0.7) };
      return { x: a.side * 2.75 + clamp(b.x * 0.12, -0.7, 0.7), y: a.netMode ? p.sg * 3.3 : p.sg * (C.HALF_L + 0.5) };
    },

    cover(m, p, a) {
      const h = AI.home(m, p, a);
      const k = m._tk && m._tk[p.team];
      // 파트너가 내 쪽까지 넘어와서 받으면 반대쪽을 메운다
      if (k && k.px != null && k.px * a.side > 1.0) h.x = -a.side * 2.4;
      return h;
    },

    // 이 공을 팀에서 누가 받을지. 두 선수가 같은 계산을 하므로 서로 미루거나 겹치지 않는다.
    taker(m, team) {
      const b = m.ball;
      const tk = m._tk || (m._tk = [{ hitId: -1, until: 0, idx: -1, px: null }, { hitId: -1, until: 0, idx: -1, px: null }]);
      const k = tk[team];
      if (k.hitId === b.hitId && m.time < k.until) return k.idx;
      const prev = k.hitId === b.hitId ? k.idx : -1;
      let idx = team, px = null;
      if (b.isServe) {
        idx = m.rcv;
      } else {
        const path = MG.tracePath(b, m.surf, 5);
        let bs = -1e9;
        for (let j = 0; j < 2; j++) {
          const q = m.players[team + j * 2];
          const e = AI.evalReach(m, q, path);
          let s = e ? e.score - e.dist * 0.25 : -50;
          if (q.ctrl !== 'ai') s += 0.3;   // 사람 파트너에게는 조금 양보한다
          if (q.idx === prev) s += 0.3;    // 한번 정했으면 쉽게 바꾸지 않는다
          if (s > bs) { bs = s; idx = q.idx; px = e ? e.px : null; }
        }
      }
      k.hitId = b.hitId; k.until = m.time + 0.2; k.idx = idx; k.px = px;
      return idx;
    },

    // 선수가 이 공을 가장 무리 없이 맞힐 수 있는 지점과 그 여유
    evalReach(m, p, path) {
      const b = m.ball;
      const sp = m.topSpeed(p);
      const nearNet = Math.abs(p.y) < 6.5;
      const lim = m.xLimit - 0.2;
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
        const px = clamp(pt.x - p.fwd * 0.45, -lim, lim);
        let py = pt.y - p.fwd * 0.3;
        py = p.sg < 0 ? clamp(py, -(C.HALF_L + 4.1), -0.8) : clamp(py, 0.8, C.HALF_L + 4.1);
        const dist = Math.hypot(px - p.x, py - p.y);
        const need = Math.max(0, dist - 0.9) / sp;
        const slack = pt.t - need;
        let score = slack >= 0 ? 2 + Math.min(slack, 0.6) : slack * 4;
        score -= Math.abs(pt.z - 1.05) * 1.2;
        if (volley) score += pt.z >= C.SMASH_Z ? 0.9 : 0.3;
        score -= pt.t * 0.15;
        if (score > bestScore) { bestScore = score; best = { pt, px, py, slack, dist, score }; }
      }
      return best;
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
            out = yy <= 0 || yy > C.HALF_L + mg || Math.abs(fb.x) > m.halfW + mg;
          }
          if (fb.net || yy <= 0) return { leave: true };
          if (out && Math.random() < a.leaveOut) return { leave: true };
        } else if (path.wall && Math.random() < a.leaveOut) {
          return { leave: true }; // 바운드 없이 담장까지 날아가는 공
        }
      }

      const best = AI.evalReach(m, p, path);
      if (!best) return { leave: true };
      const pe = a.posErr + (b.fx === 'ghost' ? 0.5 : 0); // 흐릿한 공은 자리를 잘못 잡기 쉽다
      return {
        px: best.px + gauss() * pe,
        py: best.py + gauss() * pe * 0.6,
        t: m.time + best.pt.t,
        late: best.slack < 0.12,
        whiff: best.slack < 0.3 && Math.random() < a.whiff,
        leave: false,
      };
    },

    chooseShot(m, p, a, pl) {
      const b = m.ball, L = a.L;
      const opps = [];
      for (const q of m.players) if (q.team !== p.team) opps.push(q);
      let nNet = 0, nDeep = 0;
      for (const o of opps) {
        if (Math.abs(o.y) < 5.0) nNet++;
        if (Math.abs(o.y) > C.HALF_L + 1.0) nDeep++;
      }
      const oNet = nNet === opps.length;   // 상대가 모두 네트 앞
      const oDeep = nDeep === opps.length; // 상대가 모두 뒤쪽
      const stretch = Math.abs(b.x - p.x) / C.REACH_X;
      const defensive = pl.late || stretch > 0.75;
      const r = Math.random();
      // 드롭샷은 가장 예민한 샷이라, 지금 자세와 받는 공으로 무리 없이 칠 수 있을 때만 노린다(고수일수록 가린다)
      const dropRisk = m.shotError(p, 'drop', {
        charge: 0, stretch: clamp(stretch, 0, 1), run: clamp(Math.hypot(p.vx, p.vy) / p.maxSpeed, 0, 1),
        pace: clamp((Math.hypot(b.vx, b.vy, b.vz) - 11) / 13, 0, 1), z: b.z, dist: Math.abs(b.y),
        heavy: m.heavyOf(p), smash: false, volley: b.bounces === 0,
      }) / (p.ctlF * p.errMul);
      const dropOk = dropRisk <= lerp(3.0, 1.9, L);
      const mix = a.mix;
      // 드롭샷을 즐기는 선수는 상대가 베이스라인 근처에만 있어도 노린다
      const dropSpot = a.dropK > 1 ? opps.every(o => Math.abs(o.y) > C.HALF_L - 1.2) && Math.abs(b.y) < 10.5 : oDeep && Math.abs(b.y) < 9.5;
      let type;
      if (b.z >= C.SMASH_Z) type = 'flat';
      else if (oNet) type = r < (0.25 + 0.3 * L) * a.lobK ? 'lob' : (r < 0.8 ? 'topspin' : 'flat');
      else if (m.doubles && nNet > 0 && r < 0.07 + 0.1 * L) type = 'lob';
      else if (defensive) type = r < 0.5 ? 'slice' : (r < 0.7 ? 'lob' : 'topspin');
      else if (dropSpot && dropOk && r < 0.25 * L * a.dropK) type = 'drop';
      else if (a.lobK > 1 && Math.random() < 0.05 * (a.lobK - 1)) type = 'lob';
      else if (mix) {
        const t = Math.random() * (mix[0] + mix[1] + mix[2]);
        type = t < mix[0] ? 'topspin' : (t < mix[0] + mix[1] ? 'flat' : 'slice');
      }
      else type = r < 0.5 ? 'topspin' : (r < 0.72 + 0.12 * L ? 'flat' : 'slice');
      // 숨이 찰 때는 느린 공으로 시간을 번다
      const fat = m.fatigue(p);
      if (fat > 0.45 && !oNet && b.z < C.SMASH_Z && type !== 'drop' && Math.random() < 0.55 * fat) type = Math.random() < 0.6 ? 'slice' : 'lob';
      // 낮게 깔린 공을 플랫으로 때리면 그물에 걸리기 쉽다: 감아 올리거나 깎아서 넘긴다
      if (type === 'flat' && b.bounces > 0 && b.z < 0.45 && Math.random() < 0.25 + 0.6 * L) type = Math.random() < 0.6 ? 'topspin' : 'slice';
      // 복식의 네트 플레이: 높이 뜬 발리는 빈 곳으로 강하게 끝낸다
      const putAway = m.doubles && b.bounces === 0 && b.z > 1.05 && b.z < C.SMASH_Z
        && Math.abs(p.y) < 6.5 && Math.random() < 0.35 + 0.5 * L;
      if (putAway) type = 'flat';

      let ax;
      // 지친 상대는 더 집요하게 뛰게 만든다
      let tired = 0;
      for (const o of opps) tired = Math.max(tired, m.fatigue(o));
      const hunt = a.smart * tired;
      if (!putAway && !p.spArmed && Math.random() >= a.aggro + (1 - a.aggro) * hunt) {
        ax = (Math.random() * 2 - 1) * 0.6;
      } else if (!m.doubles) {
        const o = opps[0];
        const open = o.x >= 0 ? -1 : 1;
        ax = open * (0.5 + 0.5 * Math.random());
        // 빈 곳으로 달려가는 상대의 뒤(역동작)를 찌른다
        if (o.vx * open > 2.6 && Math.abs(o.x) < 2.2 && Math.random() < 0.45 * a.smart) ax = -open * (0.55 + 0.4 * Math.random());
      } else {
        // 두 상대에게서 가장 먼 코스를 고른다(네트 앞 선수는 옆으로 덜 움직인다고 본다)
        let bd = -1; ax = 0;
        for (const c of [-1, -0.5, 0, 0.5, 1]) {
          const tx = c * (m.halfW - 0.9);
          let d = 99;
          for (const o of opps) d = Math.min(d, Math.abs(o.x - tx) + (Math.abs(o.y) < 5 ? 0 : 0.8));
          d += Math.random() * 0.9;
          if (d > bd) { bd = d; ax = c; }
        }
      }
      let ay = lerp(-0.3, 0.55, Math.random()) * (0.5 + 0.5 * L);
      if (type === 'lob') ay = 0.1;
      if (type === 'drop') ay = Math.random() * 0.6 - 0.3;
      if (putAway) ay = -0.35;
      if (p.spArmed) ay = p.sp === 'feather' ? -0.3 : 0.25; // 필살기는 빈 곳 깊숙이(깃털 드롭은 짧게)
      return { type, aim: { x: ax, y: ay }, putAway };
    },
  };

  MG.AI = AI;
})(typeof window !== 'undefined' ? window : globalThis);
