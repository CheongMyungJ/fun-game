/* 경기 진행: 선수 이동, 서브, 타구, 판정, 온라인 동기화. 화면/소리와 무관한 순수 로직. */
(function (root) {
  'use strict';
  const MG = root.MG;
  const C = MG.C;
  const clamp = MG.clamp, lerp = MG.lerp, gauss = MG.gauss;

  const TOSS_V0 = 5.6;
  const SERVE_Y = C.HALF_L + 0.45;
  const K_YAW = 0.019, K_SPD = 0.016, K_VZ = 0.25; // 타구 오차 크기
  const ASSIST_SPEED = 0.55; // 조준 중 자동으로 자리를 잡을 때의 속도(최고 속도 대비)

  function mkPlayer(idx, char, ctrl) {
    const sg = idx === 0 ? -1 : 1;
    return {
      idx, sg, fwd: -sg, char, ctrl,
      x: 0, y: sg * (C.HALF_L + 0.6), vx: 0, vy: 0, wishX: 0, wishY: 0,
      maxSpeed: 4.05 + 0.42 * char.spd,
      powF: 0.88 + 0.06 * char.pow,
      ctlF: 1.21 - 0.07 * char.ctl,
      speedMul: 1, errMul: 1,
      charging: false, charge: 0, shotType: null,
      buffer: 0, bufType: null, bufCharge: 0,
      swingT: -1, swingKind: 'fh', swingHit: false,
      recover: 0, runPhase: 0, moving: false,
      aim: { x: 0, y: 0 }, aiming: false, assist: null, emote: null, emoteT: 0,
      ai: null,
      net: { x: 0, y: 0, has: false },
    };
  }

  function mkStats() {
    return { points: 0, aces: 0, winners: 0, dfs: 0, errors: 0 };
  }

  class Match {
    /* o: { chars:[c0,c1], ctrl:['human'|'ai'|'remote', ...], names, surface, format,
            firstServer, aiLevel:[l0,l1], online, send } */
    constructor(o) {
      this.surfKey = o.surface;
      this.surf = MG.SURFACES[o.surface] || MG.SURFACES.hard;
      this.score = new MG.Score(o.format, o.firstServer | 0);
      this.players = [mkPlayer(0, o.chars[0], o.ctrl[0]), mkPlayer(1, o.chars[1], o.ctrl[1])];
      this.names = o.names || [o.chars[0].name, o.chars[1].name];
      this.online = !!o.online;
      this.send = o.send || function () {};
      this.ball = MG.newBall();
      this.state = 'intro';
      this.stateT = 0;
      this.time = 0;
      this.tossT = 0; this.tossX = 0; this.tossY = 0;
      this.rally = 0;
      this.maxRally = 0;
      this.pointDur = 2.3;
      this.events = [];
      this.ballEv = [];
      this.stats = [mkStats(), mkStats()];
      this.posTimer = 0;
      this.lastServeQ = 0;
      for (const p of this.players) {
        if (p.ctrl === 'ai') {
          p.ai = MG.AI.create((o.aiLevel && o.aiLevel[p.idx] != null) ? o.aiLevel[p.idx] : 0.5);
          p.speedMul = p.ai.speedMul;
          p.errMul = p.ai.errMul;
        }
      }
      this.placeForServe();
    }

    emit(type, data) {
      const e = data ? Object.assign({ type }, data) : { type };
      this.events.push(e);
    }

    isAuthority() {
      return !this.online || this.ball.lastHitter === 1;
    }

    // ───────── 메인 스텝 ─────────
    step(dt, input) {
      this.time += dt;
      this.stateT += dt;
      const b = this.ball;

      for (const p of this.players) {
        if (p.ctrl === 'human') this.humanControl(p, input, dt);
        else if (p.ctrl === 'ai') MG.AI.update(this, p, dt);
        if (p.ctrl === 'remote') this.remoteMove(p, dt);
        else this.movePlayer(p, dt);
        if (p.swingT >= 0) { p.swingT += dt; if (p.swingT > 0.42) p.swingT = -1; }
        if (p.recover > 0) p.recover -= dt;
        if (p.emoteT > 0) { p.emoteT -= dt; if (p.emoteT <= 0) p.emote = null; }
      }

      const st = this.state;
      if (st === 'toss') {
        this.tossT += dt;
        const t = this.tossT;
        b.x = this.tossX; b.y = this.tossY;
        b.z = 1.5 + TOSS_V0 * t - 4.9 * t * t;
        if (b.z < 1.25 && t > 0.6) {
          this.state = 'serve'; this.stateT = 0;
          this.emit('tossDrop');
        }
      } else if (st === 'serve' || st === 'intro') {
        const s = this.players[this.score.server];
        b.visible = true;
        b.x = s.x - s.fwd * 0.38; b.y = s.y + s.fwd * 0.2; b.z = 1.0;
        b.vx = b.vy = b.vz = 0;
      } else if (b.visible) {
        MG.stepBall(b, dt, this.surf, this.ballEv);
        if (this.ballEv.length) this.handleBallEvents();
      }

      switch (this.state) {
        case 'intro':
          if (this.stateT >= 1.7) { this.state = 'serve'; this.stateT = 0; this.emit('serveSetup', { server: this.score.server, num: this.score.serveNum }); }
          break;
        case 'point':
          if (this.stateT >= this.pointDur) {
            if (this.score.winner >= 0) { this.state = 'over'; this.stateT = 0; this.emit('matchOver', { winner: this.score.winner }); }
            else this.setupServe();
          }
          break;
        case 'fault':
        case 'let':
          if (this.stateT >= 1.4) this.setupServe();
          break;
      }

      if (this.online) {
        this.posTimer -= dt;
        if (this.posTimer <= 0) {
          this.posTimer = 1 / 30;
          const p = this.players[0];
          this.send({ t: 'pos', x: p.x, y: p.y, vx: p.vx, vy: p.vy, c: p.charging ? p.charge : -1 });
        }
      }
    }

    // ───────── 선수 이동 ─────────
    movePlayer(p, dt) {
      let sp = p.maxSpeed * p.speedMul;
      if (p.recover > 0) sp *= 0.45;
      const tvx = p.wishX * sp, tvy = p.wishY * sp;
      // 출발은 묵직하게, 멈출 때는 빠르게: 역동작에 걸리면 따라가기 어렵다
      const ax = (tvx * p.vx <= 0 ? 28 : 15) * dt;
      const ay = (tvy * p.vy <= 0 ? 28 : 15) * dt;
      p.vx += clamp(tvx - p.vx, -ax, ax);
      p.vy += clamp(tvy - p.vy, -ay, ay);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.x = clamp(p.x, -7.6, 7.6);
      const yN = 0.7, yF = C.HALF_L + 4.2;
      if (p.sg < 0) p.y = clamp(p.y, -yF, -yN); else p.y = clamp(p.y, yN, yF);
      const st = this.state;
      if ((st === 'serve' || st === 'toss' || st === 'intro') && this.score.server === p.idx) {
        // 서버는 베이스라인 뒤, 자기 쪽 절반 안에서만 좌우로 움직인다
        p.y = p.sg * SERVE_Y; p.vy = 0;
        const s = (this.score.side === 'deuce' ? 1 : -1) * p.fwd;
        p.x = s * clamp(p.x * s, 0.25, C.HALF_W - 0.1);
      }
      const v = Math.hypot(p.vx, p.vy);
      p.moving = v > 0.5;
      if (p.moving) p.runPhase += dt * (4 + v * 1.3);
    }

    remoteMove(p, dt) {
      if (!p.net.has) return;
      const k = Math.min(1, dt * 16);
      const nx = p.x + (p.net.x - p.x) * k, ny = p.y + (p.net.y - p.y) * k;
      p.vx = (nx - p.x) / dt; p.vy = (ny - p.y) / dt;
      p.x = nx; p.y = ny;
      const v = Math.hypot(p.vx, p.vy);
      p.moving = v > 0.7;
      if (p.moving) p.runPhase += dt * (4 + Math.min(v, 9) * 1.3);
    }

    // ───────── 사람 조작 ─────────
    humanControl(p, inp, dt) {
      if (!inp) { p.wishX = p.wishY = 0; return; }
      const st = this.state;
      const mx = inp.mx, my = inp.my;
      // 조준 값은 이동 값과 따로 받는다(키보드 대각선도 코너 끝까지 겨냥할 수 있게)
      const ax = inp.ax != null ? inp.ax : mx, ay = inp.ay != null ? inp.ay : my;
      const k = Math.min(1, dt * 14);
      p.aim.x += (ax - p.aim.x) * k;
      p.aim.y += (ay - p.aim.y) * k;
      const edges = inp.edges;
      p.aiming = false;

      if (st === 'serve' || st === 'toss' || st === 'intro') {
        p.charging = false; p.buffer = 0; p.assist = null;
        if (this.score.server === p.idx) {
          p.wishX = st === 'serve' ? mx * 0.5 : 0;
          p.wishY = 0;
          for (let i = 0; i < edges.length; i++) {
            const e = edges[i];
            if (!e.down) continue;
            if (this.state === 'serve' && this.stateT > 0.3) this.toss(p);
            else if (this.state === 'toss') this.serveHit(p, e.type, p.aim);
          }
        } else {
          p.wishX = mx; p.wishY = my;
        }
        return;
      }
      if (st !== 'rally') {
        p.charging = false; p.buffer = 0; p.assist = null;
        p.wishX = mx; p.wishY = my;
        return;
      }

      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        if (e.down) {
          if (!p.charging) {
            p.charging = true; p.charge = 0; p.shotType = e.type; p.buffer = 0;
          } else if (e.type !== p.shotType) {
            p.shotType = e.type;
          }
        } else if (p.charging && e.type === p.shotType) {
          this.releaseSwing(p);
        }
      }
      if (p.charging && !inp.held[p.shotType]) this.releaseSwing(p);
      if (p.charging) {
        const was = p.charge;
        p.charge = Math.min(1, p.charge + dt / C.CHARGE_TIME);
        if (was < 1 && p.charge >= 1) this.emit('chargeFull', { p: p.idx });
        if (this.shouldAutoSwing(p)) this.doHit(p, p.shotType, p.aim, p.charge);
      }
      if (p.buffer > 0) {
        p.buffer -= dt;
        if (this.canHit(p)) { p.buffer = 0; this.doHit(p, p.bufType, p.aim, p.bufCharge); }
        else if (p.buffer <= 0) this.whiff(p);
      }
      // 조준 모드: 상대 공이 오는 동안 샷 버튼을 누르고 있으면 방향 입력은 조준에만 쓰이고,
      // 선수는 공을 칠 자리로 스스로 움직인다. 버튼을 누르기 전까지는 직접 뛰어야 한다.
      const b = this.ball;
      if (p.charging && b.lastHitter >= 0 && b.lastHitter !== p.idx) {
        p.aiming = true;
        this.assistMove(p);
      } else {
        p.assist = null;
        const slow = p.charging ? 0.45 : 1;
        p.wishX = mx * slow; p.wishY = my * slow;
      }
    }

    releaseSwing(p) {
      p.charging = false;
      if (this.canHit(p)) this.doHit(p, p.shotType, p.aim, p.charge);
      else if (this.ballFar(p)) p.charge = 0; // 공이 아직 멀면 헛스윙 없이 자세만 푼다
      else { p.buffer = 0.26; p.bufType = p.shotType; p.bufCharge = p.charge; }
    }

    // 지금 휘둘러도 닿을 가망이 없을 만큼 공이 먼가
    ballFar(p) {
      const b = this.ball;
      if (b.lastHitter < 0 || b.lastHitter === p.idx) return true;
      const gap = (b.y - p.y) * p.fwd;
      const approach = -b.vy * p.fwd;
      return gap > 0 && (approach < 0.5 || gap / approach > 0.45);
    }

    // ───────── 조준 중 자동 자리 잡기 ─────────
    assistMove(p) {
      const b = this.ball;
      let a = p.assist;
      if (!a || a.hitId !== b.hitId || a.nb !== b.bounces) a = p.assist = this.planContact(p);
      const dx = a.px - p.x, dy = a.py - p.y, d = Math.hypot(dx, dy);
      if (!a.ok || d < 0.06) { p.wishX = p.wishY = 0; return; }
      const s = ASSIST_SPEED * Math.min(1, d / 0.5);
      p.wishX = dx / d * s; p.wishY = dy / d * s;
    }

    // 지금 위치에서 가장 무리 없이 공을 맞힐 수 있는 자리를 고른다
    planContact(p) {
      const b = this.ball;
      const res = { hitId: b.hitId, nb: b.bounces, ok: false, px: p.x, py: p.y };
      const path = MG.tracePath(b, this.surf, 3.5);
      const sp = p.maxSpeed * p.speedMul * ASSIST_SPEED;
      const nearNet = Math.abs(p.y) < 6.5;
      let best = -1e9;
      for (let i = 0; i < path.length; i++) {
        const pt = path[i];
        if (pt.nb >= 2) break;
        if (pt.y * p.sg <= 0.4) continue;
        if (pt.z > C.REACH_Z || pt.z < 0.25) continue;
        const volley = pt.nb === 0;
        if (volley) {
          if (b.isServe || pt.z < 0.5) continue;
          if (!nearNet && pt.z < C.SMASH_Z) continue;
        }
        // 공이 오는 쪽에 맞춰 포핸드/백핸드 자리를 정한다(애매하면 포핸드)
        const side = (pt.x - p.x) * p.fwd >= -0.35 ? 1 : -1;
        const px = clamp(pt.x - p.fwd * side * 0.45, -7.4, 7.4);
        let py = pt.y - p.fwd * 0.5;
        py = p.sg < 0 ? clamp(py, -(C.HALF_L + 4.1), -0.8) : clamp(py, 0.8, C.HALF_L + 4.1);
        const dist = Math.hypot(px - p.x, py - p.y);
        const slack = pt.t - dist / sp;
        let score = slack >= 0 ? 2 + Math.min(slack, 0.4) : slack * 4;
        score -= Math.abs(pt.z - 1.0) * 0.8 + dist * 0.35;
        if (volley && pt.z >= C.SMASH_Z) score += 0.6;
        if (score > best) { best = score; res.ok = true; res.px = px; res.py = py; }
      }
      return res;
    }

    whiff(p) {
      p.swingT = 0; p.swingKind = 'fh'; p.swingHit = false;
      p.recover = 0.3; p.charging = false; p.charge = 0;
      this.emit('whiff', { p: p.idx });
      if (this.online && p.idx === 0) this.send({ t: 'whiff' });
    }

    // ───────── 타구 가능 여부 ─────────
    canHit(p) {
      const b = this.ball;
      if (this.state !== 'rally' || b.lastHitter === p.idx) return false;
      if (b.y * p.sg <= 0) return false;
      if (b.bounces >= 2) return false;
      if (b.isServe && b.bounces === 0) return false;
      const rx = b.x - p.x, ry = (b.y - p.y) * p.fwd;
      if (Math.abs(rx) > C.REACH_X) return false;
      if (ry < -C.REACH_BACK || ry > C.REACH_FRONT) return false;
      if (b.z > C.SMASH_REACH_Z) return false;
      return true;
    }

    // 버튼을 누르고 있으면 가장 치기 좋은 순간에 자동으로 스윙한다
    shouldAutoSwing(p) {
      if (!this.canHit(p)) return false;
      const b = this.ball;
      const ry = (b.y - p.y) * p.fwd;
      const approach = -b.vy * p.fwd;
      if (ry <= 0.55) return true;
      if (approach < 2.5) return true;
      if (b.bounces === 1 && b.vz < 0 && b.z < 0.4) return true;
      return false;
    }

    targetFor(p, type, aim) {
      const S = MG.SHOTS[type] || MG.SHOTS.topspin;
      const depth = clamp(S.depth + aim.y * S.depthRange, 1.3, C.HALF_L - 0.4);
      return { x: clamp(aim.x, -1, 1) * (C.HALF_W - S.margin), y: p.fwd * depth };
    }

    serveBoxSign(p) {
      return -(this.score.side === 'deuce' ? 1 : -1) * p.fwd;
    }

    serveTargetFor(p, st, aim) {
      const S = MG.SERVES[st] || MG.SERVES.flat;
      const bs = this.serveBoxSign(p);
      let tx = bs * 2.06 + clamp(aim.x, -1, 1) * 1.6;
      tx = bs * clamp(tx * bs, 0.3, C.HALF_W - 0.3);
      const ty = p.fwd * clamp(S.depth + aim.y * 0.7, 3.6, 5.9);
      return { x: tx, y: ty, bs };
    }

    // ───────── 타구 ─────────
    doHit(p, type, aim, charge) {
      const b = this.ball;
      const S = MG.SHOTS[type] || MG.SHOTS.topspin;
      const rx = b.x - p.x;
      const stretch = clamp(Math.abs(rx) / C.REACH_X, 0, 1);
      const smash = b.z >= C.SMASH_Z && (type === 'flat' || type === 'topspin');
      const volley = b.bounces === 0 && !smash;
      charge = clamp(charge, 0, 1);
      let vh = lerp(S.v0, S.v1, charge) * p.powF;
      let spinA = S.spin, clear = S.clear, margin = S.margin;
      // 파워가 좋을수록 공을 더 강하게 눌러 쳐서, 빠른 공도 코트 안에 떨어뜨린다
      if (type === 'topspin' || type === 'flat') spinA += (p.char.pow - 3) * 0.4;
      let depth = S.depth + aim.y * S.depthRange;
      // 압박 요소: 뛰면서 치거나, 빠른 공을 받거나, 팔을 뻗어 칠수록 부정확해진다
      const run = clamp(Math.hypot(p.vx, p.vy) / p.maxSpeed, 0, 1);
      const pace = clamp((Math.hypot(b.vx, b.vy, b.vz) - 11) / 13, 0, 1);
      let err = S.err * (0.7 + 0.8 * charge * charge) * (1 + 1.3 * stretch * stretch)
        * (1 + 0.9 * run * run) * (1 + 1.0 * pace) * p.ctlF * p.errMul;
      if (smash) {
        vh = lerp(26, 33, charge) * p.powF; spinA = 2; clear = 0.3;
        depth = 7.6 + aim.y * 2.2; err *= 1.1;
      } else if (volley) {
        vh *= 0.92; depth -= 0.5; err *= 0.9;
      }
      if (b.z < 0.22 && type !== 'slice' && type !== 'drop' && type !== 'lob') { vh *= 0.88; err *= 1.15; }
      vh *= (1 - 0.2 * stretch * stretch) * (1 - 0.14 * run);
      const tx = clamp(aim.x, -1, 1) * (C.HALF_W - margin);
      const ty = p.fwd * clamp(depth, 1.3, C.HALF_L - 0.4);
      const p0 = { x: b.x, y: b.y, z: Math.max(b.z, 0.12) };
      const sol = MG.solveShot(p0, tx, ty, vh, C.G + spinA, clear);
      const yaw = gauss() * err * K_YAW, cs = Math.cos(yaw), sn = Math.sin(yaw);
      const sp = 1 + gauss() * err * K_SPD;
      const vx = (sol.vx * cs - sol.vy * sn) * sp;
      const vy = (sol.vx * sn + sol.vy * cs) * sp;
      const vz = sol.vz + gauss() * err * K_VZ;
      this.applyHit(p.idx,
        { x: p0.x, y: p0.y, z: p0.z, vx, vy, vz, spinA, shot: type, isServe: false, boxSign: 1 },
        { smash, volley, charge, kind: smash ? 'smash' : (rx * p.fwd >= 0 ? 'fh' : 'bh') }, false);
    }

    applyHit(idx, s, meta, remote) {
      const b = this.ball, p = this.players[idx];
      b.x = s.x; b.y = s.y; b.z = s.z; b.vx = s.vx; b.vy = s.vy; b.vz = s.vz;
      b.spinA = s.spinA; b.shot = s.shot; b.isServe = !!s.isServe; b.boxSign = s.boxSign;
      b.bounces = 0; b.rolling = false; b.touchedNet = false;
      b.lastHitter = idx; b.hitId++; b.visible = true;
      p.swingT = 0; p.swingKind = meta.kind; p.swingHit = true;
      p.recover = 0.26; p.charging = false; p.charge = 0; p.buffer = 0;
      if (this.state !== 'rally') { this.state = 'rally'; this.stateT = 0; }
      this.rally++;
      this.emit('hit', {
        p: idx, shot: s.shot, smash: !!meta.smash, volley: !!meta.volley, serve: !!s.isServe,
        charge: meta.charge || 0, q: meta.q || 0, x: s.x, y: s.y, z: s.z,
        speed: Math.hypot(s.vx, s.vy, s.vz),
      });
      if (this.online && !remote) {
        this.send({
          t: 'hit', b: [s.x, s.y, s.z, s.vx, s.vy, s.vz], sa: s.spinA, sh: s.shot,
          sv: s.isServe ? 1 : 0, bs: s.boxSign, m: meta, r: this.rally, sn: this.score.serveNum,
        });
      }
    }

    // ───────── 서브 ─────────
    placeForServe() {
      const sc = this.score;
      const srv = this.players[sc.server], rcv = this.players[1 - sc.server];
      const side = sc.side === 'deuce' ? 1 : -1;
      srv.x = side * srv.fwd * 1.4; srv.y = srv.sg * SERVE_Y;
      rcv.x = -side * srv.fwd * 3.0; rcv.y = rcv.sg * (C.HALF_L + 0.8);
      for (const p of this.players) {
        p.vx = p.vy = 0; p.wishX = p.wishY = 0;
        p.charging = false; p.charge = 0; p.buffer = 0; p.recover = 0;
        p.aiming = false; p.assist = null;
        if (p.ctrl === 'remote') p.net.has = false;
        if (p.ai) MG.AI.reset(p.ai);
      }
      const b = this.ball;
      b.visible = true; b.vx = b.vy = b.vz = 0; b.bounces = 0; b.rolling = false;
      b.lastHitter = -1; b.isServe = false; b.touchedNet = false; b.spinA = 0;
      this.rally = 0;
    }

    setupServe() {
      this.placeForServe();
      this.state = 'serve'; this.stateT = 0;
      this.emit('serveSetup', { server: this.score.server, num: this.score.serveNum });
    }

    toss(p, remote) {
      if (this.state !== 'serve') return;
      this.state = 'toss'; this.stateT = 0; this.tossT = 0;
      this.tossX = p.x - p.fwd * 0.12;
      this.tossY = p.y + p.fwd * 0.35;
      this.emit('toss', { p: p.idx });
      if (this.online && !remote) this.send({ t: 'toss', x: p.x, y: p.y });
    }

    serveQuality() {
      return clamp(1 - Math.abs(this.tossT - C.TOSS_IDEAL) / C.TOSS_WINDOW, 0, 1);
    }

    serveHit(p, type, aim) {
      if (this.state !== 'toss' || this.tossT < 0.25) return false;
      const b = this.ball;
      if (b.z < 1.9) return false;
      const q = this.serveQuality();
      const st = type === 'lob' ? 'topspin' : type === 'drop' ? 'slice' : (MG.SERVES[type] ? type : 'flat');
      const S = MG.SERVES[st];
      const tg = this.serveTargetFor(p, st, aim);
      const vh = lerp(S.v0, S.v1, q) * (0.55 + 0.45 * p.powF);
      const err = S.err * (1.5 - 0.9 * q) * p.ctlF * p.errMul;
      const p0 = { x: b.x, y: b.y, z: b.z };
      const sol = MG.solveShot(p0, tg.x, tg.y, vh, C.G + S.spin, S.clear);
      const yaw = gauss() * err * 0.014, cs = Math.cos(yaw), sn = Math.sin(yaw);
      const sp = 1 + gauss() * err * 0.012;
      const vx = (sol.vx * cs - sol.vy * sn) * sp;
      const vy = (sol.vx * sn + sol.vy * cs) * sp;
      const vz = sol.vz + gauss() * err * 0.22;
      this.lastServeQ = q;
      this.applyHit(p.idx,
        { x: p0.x, y: p0.y, z: p0.z, vx, vy, vz, spinA: S.spin, shot: st, isServe: true, boxSign: tg.bs },
        { kind: 'serve', q, charge: q }, false);
      return true;
    }

    // ───────── 판정 ─────────
    handleBallEvents() {
      const b = this.ball;
      const evs = this.ballEv;
      const tol = C.LINE_TOL;
      for (let i = 0; i < evs.length; i++) {
        const e = evs[i];
        this.emit(e.type, { x: e.x, y: e.y, z: e.z, n: e.n, speed: e.speed, shot: b.shot });
        if (this.state !== 'rally' || !this.isAuthority() || b.lastHitter < 0) continue;
        const h = b.lastHitter;
        const hp = this.players[h];
        if (e.type === 'bounce' && e.n === 1) {
          const yy = e.y * hp.fwd;
          let inb;
          if (b.isServe) {
            const bx = e.x * b.boxSign;
            inb = yy > 0 && yy <= C.SERVICE + tol && bx >= -tol && bx <= C.HALF_W + tol;
          } else {
            inb = yy > 0 && yy <= C.HALF_L + tol && Math.abs(e.x) <= C.HALF_W + tol;
          }
          if (!inb) {
            const why = yy <= 0 ? 'net' : 'out';
            if (b.isServe) this.fault(why); else this.endPoint(1 - h, why);
          } else if (b.isServe && b.touchedNet) {
            this.callLet();
          }
        } else if (e.type === 'bounce' && e.n === 2) {
          this.endPoint(h, b.isServe ? 'ace' : 'winner');
        } else if (e.type === 'wall' && b.bounces === 0) {
          if (b.isServe) this.fault('out'); else this.endPoint(1 - h, 'out');
        }
      }
      evs.length = 0;
    }

    endPoint(w, reason) {
      const st = this.stats;
      const evs = this.score.award(w);
      st[w].points++;
      if (reason === 'ace') st[w].aces++;
      else if (reason === 'winner') st[w].winners++;
      else if (reason === 'doublefault') st[1 - w].dfs++;
      else st[1 - w].errors++;
      this.maxRally = Math.max(this.maxRally, this.rally);
      if (this.online) {
        this.send({ t: 'pt', w, reason, sc: this.score.serialize(), st: this.stats, mr: this.maxRally });
      }
      this.finishPoint(w, reason, evs);
    }

    finishPoint(w, reason, evs) {
      this.state = 'point'; this.stateT = 0;
      const big = evs.some(e => e.type === 'game' || e.type === 'set' || e.type === 'match');
      this.pointDur = big ? 3.3 : 2.3;
      for (const p of this.players) {
        p.charging = false; p.charge = 0; p.buffer = 0;
        p.emote = p.idx === w ? 'joy' : 'sad';
        p.emoteT = 1.9;
      }
      this.emit('point', { winner: w, reason, evs, rally: this.rally });
    }

    fault(reason, remote) {
      const sc = this.score;
      if (sc.serveNum === 1) {
        sc.serveNum = 2;
        this.state = 'fault'; this.stateT = 0;
        this.emit('fault', { reason, server: sc.server });
        if (this.online && !remote) this.send({ t: 'fault', reason });
      } else if (!remote) {
        this.endPoint(1 - sc.server, 'doublefault');
      }
    }

    callLet(remote) {
      this.state = 'let'; this.stateT = 0;
      this.emit('let', {});
      if (this.online && !remote) this.send({ t: 'let' });
    }

    // ───────── 온라인 수신 ─────────
    onNet(m) {
      const rp = this.players[1];
      switch (m.t) {
        case 'pos':
          rp.net.x = -(m.x + m.vx * 0.05);
          rp.net.y = -(m.y + m.vy * 0.05);
          if (!rp.net.has) { rp.x = -m.x; rp.y = -m.y; rp.net.has = true; }
          rp.charging = m.c >= 0;
          rp.charge = m.c >= 0 ? m.c : 0;
          break;
        case 'toss':
          if (this.score.winner >= 0) break;
          if (this.state !== 'serve') this.setupServe();
          rp.x = -m.x; rp.y = -m.y; rp.net.x = rp.x; rp.net.y = rp.y;
          this.toss(rp, true);
          break;
        case 'hit': {
          if (this.score.winner >= 0) break;
          if (m.sv && this.state !== 'serve' && this.state !== 'toss' && this.state !== 'rally') this.setupServe();
          if (m.sv) this.score.serveNum = m.sn;
          const a = m.b;
          this.rally = Math.max(this.rally, (m.r | 0) - 1);
          this.applyHit(1,
            { x: -a[0], y: -a[1], z: a[2], vx: -a[3], vy: -a[4], vz: a[5], spinA: m.sa, shot: m.sh, isServe: !!m.sv, boxSign: -m.bs },
            m.m || { kind: 'fh' }, true);
          break;
        }
        case 'whiff':
          rp.swingT = 0; rp.swingKind = 'fh'; rp.swingHit = false;
          this.emit('whiff', { p: 1 });
          break;
        case 'pt': {
          if (this.score.winner >= 0) break;
          const w = 1 - m.w;
          const evs = this.score.award(w);
          this.score.load(MG.Score.flip(m.sc));
          this.stats = [m.st[1], m.st[0]];
          this.maxRally = m.mr;
          this.finishPoint(w, m.reason, evs);
          break;
        }
        case 'fault':
          this.fault(m.reason, true);
          break;
        case 'let':
          this.callLet(true);
          break;
      }
    }
  }

  MG.Match = Match;
})(typeof window !== 'undefined' ? window : globalThis);
