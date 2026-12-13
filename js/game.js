/* 경기 진행: 선수 이동, 서브, 타구, 판정, 온라인 동기화. 화면/소리와 무관한 순수 로직.
   선수 번호: 짝수는 이쪽(y<0) 팀, 홀수는 건너편(y>0) 팀. 0 이 이 화면의 주인공, 2 가 그 파트너(복식).
   온라인에서는 기기마다 자기 팀이 이쪽에 오도록 좌표를 뒤집어 쓰고, 주고받을 때만 공통 좌표로 바꾼다. */
(function (root) {
  'use strict';
  const MG = root.MG;
  const C = MG.C;
  const clamp = MG.clamp, lerp = MG.lerp, gauss = MG.gauss;

  const TOSS_V0 = 5.6;
  const SERVE_Y = C.HALF_L + 0.45;
  const K_YAW = 0.019, K_SPD = 0.016, K_VZ = 0.25; // 타구 오차 크기
  const ERR_MAX = 12;                              // 아무리 몰려도 오차는 이 배율을 넘지 않는다
  const ASSIST_SPEED = 0.55; // 조준 중 자동으로 자리를 잡을 때의 속도(최고 속도 대비)
  // 필살기 게이지가 차는 양: 랠리 타구(+힘을 모은 만큼), 서브, 포인트를 땄을 때 / 잃었을 때
  // 한 포인트 안에서 타구로 채울 수 있는 양에는 한도(G_CAP)가 있다: 랠리가 아무리 길어도 필살기는 네댓 포인트에 한 번
  const G_HIT = 0.024, G_CHG = 0.012, G_SRV = 0.02, G_CAP = 0.2, G_WIN = 0.06, G_LOSE = 0.04;
  const MOD0 = { runK: 1, stretchK: 1, paceK: 1, lowK: 1, highK: 1, heavyK: 1, sta: 1, serve: 1, serveErr: 1, gauge: 1, charge: 1, tw: 1, err: null };
  /* 타이밍: 공이 몸 앞 T_RY 지점(가장 치기 좋은 타점)을 지나는 순간이 기준이다. 버튼을 뗀 순간이 그보다 얼마나 이르거나 늦었는지(초)로
     퍼펙트(±T_PERF) / 좋음 / 빠름(T_EARLY 보다 이름) / 늦음(T_LATE 보다 늦음)을 가린다. 끝까지 누르고만 있으면 T_AUTO 뒤에 늦은 스윙이 나간다.
     느린 공은 T_VMIN 의 속도로 오는 것처럼 따져서, 공과의 거리만 맞으면 된다. */
  const T_RY = 0.55, T_PERF = 0.048, T_EARLY = 0.10, T_LATE = 0.085, T_AUTO = 0.095, T_VMIN = 5, T_LOW = 0.4;
  // 한 번 튄 공이 다시 걷어 올리기 힘든 높이(T_LOW)로 내려앉기까지 걸리는 시간
  function fallTime(z, vz, g) {
    const d = vz * vz + 2 * g * (z - T_LOW);
    if (d < 0) return Math.max(0, vz / g);          // 그 높이까지 오르지도 못한다: 꼭대기에서 끝
    return z < T_LOW && vz <= 0 ? 0 : (vz + Math.sqrt(d)) / g;
  }
  const TM_GOOD = { g: 0, k: 0 };
  const G_PERF = 0.014; // 퍼펙트 타구에 더 차는 필살기 게이지
  /* 체력: 전력으로 뛰거나 힘껏 칠수록 줄고, 서 있거나 포인트가 끝나면 돌아온다. 절반 아래로 떨어지면 지친다(발이 느려지고 샷이 흔들린다). */
  const STA_RUN = 0.062, STA_HIT = 0.02, STA_STRETCH = 0.035, STA_REST = 0.03, STA_TIRED = 0.5;
  const r3 = v => Math.round(v * 1000) / 1000;

  // 한 방향으로 d 만큼 가는 데 걸리는 시간(선수 이동과 같은 가속 규칙: 출발·가속 15, 역동작 제동 28)
  function runTime(d, v0, vmax) {
    if (d <= 1e-6) return 0;
    if (vmax <= 1e-6) return 1e9;
    let t = 0;
    if (v0 < 0) { t = -v0 / 28; d += v0 * v0 / 56; v0 = 0; }
    v0 = Math.min(v0, vmax);
    const ta = (vmax - v0) / 15, da = (v0 + vmax) * 0.5 * ta;
    if (d <= da) return t + (Math.sqrt(v0 * v0 + 30 * d) - v0) / 15;
    return t + ta + (d - da) / vmax;
  }

  function mkPlayer(idx, char, ctrl) {
    const team = idx & 1;
    const sg = team === 0 ? -1 : 1;
    return {
      idx, team, sg, fwd: -sg, char, ctrl,
      x: 0, y: sg * (C.HALF_L + 0.6), vx: 0, vy: 0, wishX: 0, wishY: 0,
      maxSpeed: 4.05 + 0.42 * char.spd,
      powF: 0.88 + 0.06 * char.pow,
      ctlF: 1.21 - 0.07 * char.ctl,
      speedMul: 1, errMul: 1,
      charging: false, charge: 0, shotType: null,
      buffer: 0, bufType: null, bufCharge: 0,
      swingT: -1, swingKind: 'fh', swingHit: false,
      recover: 0, runPhase: 0, moving: false,
      aim: { x: 0, y: 0 }, aiming: false, assist: null, est: null, emote: null, emoteT: 0,
      ai: null,
      // 스토리 모드: 장비가 주는 보정(mod), 필살기(sp)와 그 게이지, 걸어 둔 필살기, 진행 중인 강화 효과
      mod: Object.assign({}, MOD0, char.mods),
      sp: char.special && MG.SPECIALS[char.special] ? char.special : null,
      gauge: 0, gPt: 0, spArmed: false, buff: null, reachMul: 1,
      sta: 1, bufTm: null, perfRun: 0,
      net: { x: 0, y: 0, has: false },
      remoteHuman: false, lag: 0.15, // 온라인: 다른 기기의 사람인지, 그쪽까지의 지연(초)
    };
  }

  function mkStats() {
    return { points: 0, aces: 0, winners: 0, dfs: 0, errors: 0, perf: 0 };
  }

  class Match {
    /* o: { chars:[...2|4], ctrl:['human'|'ai'|'remote', ...], names, surface, format,
            firstServer(팀), aiLevel:[...], online, host, vslot, humanRemote:[...], send,
            review(아슬아슬한 판정을 비디오 판독으로 보여 줄지, 기본 켬),
            start({ points:[a,b], games:[a,b] } 처음 점수), oneServe([팀0, 팀1] 서브 기회가 한 번뿐인가),
            gauge([...] 처음 필살기 게이지) } */
    constructor(o) {
      const n = o.chars.length;
      this.doubles = n === 4;
      this.surfKey = o.surface;
      this.halfW = this.doubles ? C.HALF_W_D : C.HALF_W;
      this.xLimit = this.doubles ? 8.3 : 7.6;
      this.surf = Object.assign({}, MG.surfaceOf(o.surface),
        { netHalfW: this.doubles ? C.NET_HALF_W_D : C.NET_HALF_W });
      this.score = new MG.Score(o.format, o.firstServer | 0);
      this.players = o.chars.map((c, i) => mkPlayer(i, c, o.ctrl[i]));
      this.names = o.names || o.chars.map(c => c.name);
      this.online = !!o.online;
      this.authority = !this.online || !!o.host; // 판정은 방장 한 곳에서만 내린다
      this.vslot = o.vslot | 0;                  // 이 화면 주인공의 공통 자리 번호
      this.flip = this.vslot & 1;                // 공통 좌표와 앞뒤가 뒤집혀 있는가
      this.pflip = (this.vslot >> 1) & 1;        // 팀 안에서 첫째/둘째 선수가 바뀌어 있는가
      this.send = o.send || function () {};
      this.ball = MG.newBall();
      this.state = 'intro';
      this.stateT = 0;
      this.time = 0;
      this.tossT = 0; this.tossX = 0; this.tossY = 0;
      this.rally = 0;
      this.maxRally = 0;
      this.pointDur = 2.3;
      this.holdDur = 1.4;  // 폴트·렛 뒤 다음 서브까지
      this.review = o.review !== false;
      this.clean = null;   // 받을 수 없는 위너가 나왔을 때: { t(첫 바운드 시각), x, y, kind }
      this.cheerW = -1; this.cheerAt = 0; // 판독이 있으면 결과가 나온 뒤에 기뻐한다
      this.pending = null; // 방장: 멀리 있는 선수의 타구 소식을 잠깐 기다리는 판정
      this.events = [];
      this.ballEv = [];
      this.stats = [mkStats(), mkStats()];
      this.posTimer = 0;
      this.lastServeQ = 0;
      this.rest = 0;       // 다음 포인트 전에 얼마나 쉬는가(0 포인트 사이, 1 게임이 끝남, 2 세트가 끝남)
      for (const p of this.players) {
        if (p.ctrl === 'ai') this.makeAI(p, (o.aiLevel && o.aiLevel[p.idx] != null) ? o.aiLevel[p.idx] : 0.5);
        if (o.humanRemote && o.humanRemote[p.idx]) p.remoteHuman = true;
        if (o.gauge && o.gauge[p.idx] != null && p.sp) p.gauge = clamp(o.gauge[p.idx], 0, 1);
      }
      // 필살기: 캐릭터에 필살기가 있을 때만(온라인은 방 설정이 켜져 있을 때만 필살기를 실어 보낸다)
      this.gaugeOn = this.players.some(p => p.sp);
      this.oneServe = o.oneServe || null;
      this.fixServer = o.fixServer != null && !this.doubles ? o.fixServer : null; // 서브 연습: 늘 같은 쪽이 서브한다
      if (this.fixServer != null) this.score.gameServer = this.fixServer;
      if (o.start) {
        if (o.start.points) this.score.points = o.start.points.slice();
        if (o.start.games) this.score.games = o.start.games.slice();
      }
      if (this.oneServe && this.oneServe[this.score.server]) this.score.serveNum = 2;
      this.placeForServe();
    }

    makeAI(p, level) {
      // 버릇과 약점: 캐릭터에 따로 정해져 있지 않으면 그 종의 것을 따른다
      const st = MG.STYLES[p.char.sp || p.char.id];
      p.ai = MG.AI.create(level, p.char.style || (st && st.style));
      if (st && st.weak && !p.char.mods) Object.assign(p.mod, st.weak);
      p.speedMul = p.ai.speedMul;
      p.errMul = p.ai.errMul;
    }

    // 나간 사람의 자리를 컴퓨터가 이어받는다(방장 쪽에서만 호출)
    takeOver(idx, level) {
      const p = this.players[idx];
      if (!p || p.ctrl !== 'remote') return;
      p.ctrl = 'ai'; p.remoteHuman = false;
      p.charging = false; p.charge = 0;
      if (p.buff) this.endBuff(p); // 강화 중이었으면 풀고 이어받는다(빨라진 발이 그대로 남지 않게)
      p.spArmed = false;
      this.makeAI(p, level);
    }

    emit(type, data) {
      const e = data ? Object.assign({ type }, data) : { type };
      this.events.push(e);
    }

    // 지금 서브할 선수 / 그 서브를 받을 선수
    get srv() {
      const t = this.score.server;
      return this.doubles ? (t | ((this.score.serverHigh ^ this.pflip) << 1)) : t;
    }

    get rcv() {
      const t = 1 - this.score.server;
      if (!this.doubles) return t;
      const high = this.score.side === 'deuce' ? 0 : 1; // 첫째 선수가 듀스 코트, 둘째가 애드 코트
      return t | ((high ^ this.pflip) << 1);
    }

    teamName(t) {
      const a = [];
      for (const p of this.players) if (p.team === t) a.push(this.names[p.idx]);
      return a.join('·');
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
        // 다른 기기의 선수는 그쪽에서 알려 주는 대로 따라간다(netSp)
        if (p.buff && this.state === 'rally' && p.ctrl !== 'remote') { p.buff.t -= dt; if (p.buff.t <= 0) this.endBuff(p); }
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
        const s = this.players[this.srv];
        b.visible = true;
        b.x = s.x - s.fwd * 0.38; b.y = s.y + s.fwd * 0.2; b.z = 1.0;
        b.vx = b.vy = b.vz = 0;
      } else if (b.visible) {
        MG.stepBall(b, dt, this.surf, this.ballEv);
        if (this.ballEv.length) this.handleBallEvents();
      }

      if (this.pending && this.time >= this.pending.t) {
        const pd = this.pending;
        this.pending = null;
        if (this.state === 'rally' && this.rally === pd.rally) this.endPoint(pd.w, pd.reason, pd.hk);
      }

      switch (this.state) {
        case 'intro':
          if (this.stateT >= 1.7) { this.state = 'serve'; this.stateT = 0; this.emit('serveSetup', { server: this.srv, num: this.score.serveNum }); }
          break;
        case 'point':
          if (this.cheerW >= 0 && this.stateT >= this.cheerAt) this.celebrate();
          if (this.stateT >= this.pointDur) {
            if (this.score.winner >= 0) { this.state = 'over'; this.stateT = 0; this.emit('matchOver', { winner: this.score.winner }); }
            else this.setupServe();
          }
          break;
        case 'fault':
        case 'let':
          if (this.stateT >= this.holdDur) this.setupServe();
          break;
      }

      if (this.online) {
        this.posTimer -= dt;
        if (this.posTimer <= 0) {
          this.posTimer = 1 / 30;
          // 이 기기가 움직이는 선수(나, 방장이 맡은 컴퓨터)의 위치를 알린다
          const F = this.flip ? -1 : 1;
          let a = null;
          for (const p of this.players) {
            if (p.ctrl === 'remote') continue;
            const e = [p.idx ^ this.vslot, r3(F * p.x), r3(F * p.y), r3(F * p.vx), r3(F * p.vy), p.charging ? r3(p.charge) : -1, r3(p.sta)];
            // 필살기: 게이지, 상태(1 걸어 둠, 2 강화 중), 강화가 남은 시간
            if (p.sp) e.push(r3(p.gauge), p.buff ? 2 : p.spArmed ? 1 : 0, p.buff ? r3(p.buff.t) : 0);
            (a || (a = [])).push(e);
          }
          if (a) this.send({ t: 'ps', a });
        }
      }
    }

    // ───────── 선수 이동 ─────────
    // 지친 정도(0 = 멀쩡, 1 = 녹초)
    fatigue(p) {
      return clamp((STA_TIRED - p.sta) / STA_TIRED, 0, 1);
    }

    topSpeed(p) {
      return p.maxSpeed * p.speedMul * (1 - 0.16 * this.fatigue(p));
    }

    movePlayer(p, dt) {
      let sp = this.topSpeed(p);
      if (p.recover > 0) sp *= 0.45;
      const tvx = p.wishX * sp, tvy = p.wishY * sp;
      // 출발은 묵직하게, 멈출 때는 빠르게: 역동작에 걸리면 따라가기 어렵다
      const ax = (tvx * p.vx <= 0 ? 28 : 15) * dt;
      const ay = (tvy * p.vy <= 0 ? 28 : 15) * dt;
      p.vx += clamp(tvx - p.vx, -ax, ax);
      p.vy += clamp(tvy - p.vy, -ay, ay);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.x = clamp(p.x, -this.xLimit, this.xLimit);
      const yN = 0.7, yF = C.HALF_L + 4.2;
      if (p.sg < 0) p.y = clamp(p.y, -yF, -yN); else p.y = clamp(p.y, yN, yF);
      const st = this.state;
      if ((st === 'serve' || st === 'toss' || st === 'intro') && this.srv === p.idx) {
        // 서버는 베이스라인 뒤, 자기 쪽 절반 안에서만 좌우로 움직인다
        p.y = p.sg * SERVE_Y; p.vy = 0;
        const s = (this.score.side === 'deuce' ? 1 : -1) * p.fwd;
        p.x = s * clamp(p.x * s, 0.25, this.halfW - 0.1);
      }
      const v = Math.hypot(p.vx, p.vy);
      p.moving = v > 0.5;
      if (p.moving) p.runPhase += dt * (4 + v * 1.3);
      if (st === 'rally') {
        const r = clamp(v / (p.maxSpeed * p.speedMul), 0, 1);
        if (r > 0.3) {
          const was = p.sta;
          p.sta = Math.max(0, p.sta - STA_RUN * r * r * dt / p.mod.sta);
          if (was >= 0.25 && p.sta < 0.25) this.emit('tired', { p: p.idx });
        } else p.sta = Math.min(1, p.sta + STA_REST * dt);
      }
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
      for (let i = 0; i < edges.length; i++) if (edges[i].type === 'special' && edges[i].down) this.useSpecial(p);

      if (st === 'serve' || st === 'toss' || st === 'intro') {
        p.charging = false; p.buffer = 0; p.assist = null;
        if (this.srv === p.idx) {
          p.wishX = st === 'serve' ? mx * 0.5 : 0;
          p.wishY = 0;
          for (let i = 0; i < edges.length; i++) {
            const e = edges[i];
            if (e.type === 'special') continue;
            if (e.sw) {
              // 밀어서 치기(터치·마우스): 누르면 토스, 떼는 순간에 치고 그때 민 방향이 서브 종류가 된다
              if (e.down) { if (!e.chg && this.state === 'serve' && this.stateT > 0.3) this.toss(p); }
              else if (this.state === 'toss') this.serveHit(p, e.type, p.aim);
              continue;
            }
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
        if (e.type === 'special') continue;
        if (e.down) {
          if (!p.charging) {
            if (e.chg) continue; // 누른 채 샷만 바꾼 것으로는 새로 힘을 모으지 않는다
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
        p.charge = Math.min(1, p.charge + dt / C.CHARGE_TIME * p.mod.charge);
        if (was < 1 && p.charge >= 1) this.emit('chargeFull', { p: p.idx });
        if (this.shouldAutoSwing(p)) this.doHit(p, p.shotType, p.aim, p.charge, this.judge(0, true, p));
      }
      if (p.buffer > 0) {
        p.buffer -= dt;
        if (this.canHit(p)) { p.buffer = 0; this.doHit(p, p.bufType, p.aim, p.bufCharge, p.bufTm); }
        else if (p.buffer <= 0) this.whiff(p);
      }
      // 조준 모드: 상대 공이 오는 동안 샷 버튼을 누르고 있으면 방향 입력은 조준에만 쓰이고,
      // 선수는 공을 칠 자리로 스스로 움직인다. 버튼을 누르기 전까지는 직접 뛰어야 한다.
      const b = this.ball;
      const mine = !(b.isServe && this.rcv !== p.idx); // 복식: 파트너가 받을 서브는 내 공이 아니다
      if (p.charging && b.lastTeam === 1 - p.team && mine) {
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
      const eta = this.hitEta(p);
      const tm = this.judge(eta == null ? 0 : -eta, false, p); // 버튼을 뗀 이 순간이 판정 기준이다
      if (this.canHit(p)) this.doHit(p, p.shotType, p.aim, p.charge, tm);
      else if (this.ballFar(p)) p.charge = 0; // 공이 아직 멀면 헛스윙 없이 자세만 푼다
      else { p.buffer = 0.26; p.bufType = p.shotType; p.bufCharge = p.charge; p.bufTm = tm; }
    }

    /* 가장 좋은 타점까지 남은 시간(초). 이미 지나쳤으면 음수, 칠 공이 없으면 null.
       보통은 공이 몸 앞 T_RY 에 닿는 때이고, 그 전에 공이 죽는(두 번째로 떨어지는) 짧고 낮은 공이면 죽기 T_AUTO 전이다.
       타점보다 앞에 떨어져 튀어 오는 공은 바운드로 느려지는 만큼을 더한다(공기 저항은 없어서 그 밖에는 등속). */
    hitEta(p) {
      const b = this.ball;
      if (this.state !== 'rally' || b.lastTeam !== 1 - p.team || b.dead || b.bounces >= 2 || !b.visible) return null;
      const gap = (b.y - p.y) * p.fwd - T_RY;
      const ap = -b.vy * p.fwd;
      const g = C.G + b.spinA;
      if (b.bounces >= 1) return Math.min(gap / Math.max(T_VMIN, ap), fallTime(b.z, b.vz, g) - T_AUTO);
      if (gap <= 0 || ap <= 0.5) return gap / Math.max(T_VMIN, ap);
      const vin = Math.sqrt(b.vz * b.vz + 2 * g * Math.max(b.z, 0));
      const tb = (b.vz + vin) / g;
      if (gap <= ap * tb) return gap / Math.max(T_VMIN, ap); // 바운드 전에 닿는 공(발리)
      const S = MG.SHOTS[b.shot] || MG.SHOTS.flat;
      const f = clamp(this.surf.f + S.bounceH, 0.2, 0.95);
      const v1 = vin * this.surf.e * S.bounceV;
      const dead = tb + (v1 < 0.7 ? 0 : fallTime(0, v1, C.G + b.spinA * 0.25));
      return Math.min(tb + (gap - ap * tb) / Math.max(T_VMIN, ap * f), dead - T_AUTO);
    }

    // 타이밍 판정. g: 0 좋음, 1 퍼펙트, 2 빠름, 3 늦음 / k: 어긋난 정도(0~1) / auto: 누르고만 있어서 나간 스윙
    // 집중력(mod.tw)이 좋은 선수는 퍼펙트의 폭이 넓고, 빠름·늦음도 조금 더 봐준다
    judge(dt, auto, p) {
      if (auto) return { g: 3, k: 0.36, auto: true };
      const tw = p ? p.mod.tw : 1, w2 = 1 + (tw - 1) * 0.5;
      if (Math.abs(dt) <= T_PERF * tw) return { g: 1, k: 0 };
      if (dt < -T_EARLY * w2) return { g: 2, k: clamp((-dt - T_EARLY * w2) / 0.14, 0, 1) };
      if (dt > T_LATE * w2) return { g: 3, k: 0.3 + 0.7 * clamp((dt - T_LATE * w2) / 0.12, 0, 1) };
      return TM_GOOD;
    }

    // 지금 휘둘러도 닿을 가망이 없을 만큼 공이 먼가
    ballFar(p) {
      const b = this.ball;
      if (b.lastTeam !== 1 - p.team) return true;
      const gap = (b.y - p.y) * p.fwd;
      const approach = -b.vy * p.fwd;
      return gap > 0 && (approach < 0.5 || gap / approach > 0.42);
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
      const res = { hitId: b.hitId, nb: b.bounces, ok: false, px: p.x, py: p.y, z: 1, v: 0, at: this.time };
      const path = MG.tracePath(b, this.surf, 3.5);
      const sp = this.topSpeed(p) * ASSIST_SPEED;
      const nearNet = Math.abs(p.y) < 6.5;
      const lim = this.xLimit - 0.2;
      let best = -1e9;
      for (let i = 0; i < path.length; i++) {
        const pt = path[i];
        if (pt.nb >= 2) break;
        if (pt.y * p.sg <= 0.4) continue;
        if (pt.z > C.REACH_Z || pt.z < 0.12) continue;
        const volley = pt.nb === 0;
        if (volley) {
          if (b.isServe || pt.z < 0.5) continue;
          if (!nearNet && pt.z < C.SMASH_Z) continue;
        }
        // 공이 오는 쪽에 맞춰 포핸드/백핸드 자리를 정한다(애매하면 포핸드)
        const side = (pt.x - p.x) * p.fwd >= -0.35 ? 1 : -1;
        const px = clamp(pt.x - p.fwd * side * 0.45, -lim, lim);
        let py = pt.y - p.fwd * 0.5;
        py = p.sg < 0 ? clamp(py, -(C.HALF_L + 4.1), -0.8) : clamp(py, 0.8, C.HALF_L + 4.1);
        const dist = Math.hypot(px - p.x, py - p.y);
        const slack = pt.t - dist / sp;
        let score = slack >= 0 ? 2 + Math.min(slack, 0.4) : slack * 4;
        score -= Math.abs(pt.z - 1.0) * 0.8 + dist * 0.35;
        if (volley && pt.z >= C.SMASH_Z) score += 0.6;
        if (score > best) { best = score; res.ok = true; res.px = px; res.py = py; res.z = pt.z; res.v = pt.v; }
      }
      return res;
    }

    whiff(p) {
      p.swingT = 0; p.swingKind = 'fh'; p.swingHit = false;
      p.recover = 0.3; p.charging = false; p.charge = 0;
      this.emit('whiff', { p: p.idx });
      if (this.online && p.ctrl !== 'remote') this.send({ t: 'whiff', s: p.idx ^ this.vslot });
    }

    // ───────── 타구 가능 여부 ─────────
    canHit(p) {
      const b = this.ball;
      if (this.state !== 'rally' || b.lastTeam !== 1 - p.team || b.dead) return false;
      if (b.y * p.sg <= 0) return false;
      if (b.bounces >= 2) return false;
      if (b.isServe && (b.bounces === 0 || p.idx !== this.rcv)) return false;
      const rx = b.x - p.x, ry = (b.y - p.y) * p.fwd, k = p.reachMul;
      if (Math.abs(rx) > C.REACH_X * k) return false;
      if (ry < -C.REACH_BACK * k || ry > C.REACH_FRONT * k) return false;
      if (b.z > C.SMASH_REACH_Z) return false;
      return true;
    }

    // 버튼을 끝까지 누르고만 있으면, 공을 놓치기 직전에야 스윙이 나간다(늦은 타이밍으로 친 것이 된다)
    shouldAutoSwing(p) {
      if (!this.canHit(p)) return false;
      const b = this.ball;
      const eta = this.hitEta(p);
      if (eta != null && -eta >= T_AUTO) return true;                        // 타점을 지나쳤다
      if ((b.y - p.y) * p.fwd <= -C.REACH_BACK * p.reachMul + 0.3) return true; // 몸 뒤로 빠져나가기 직전
      if (b.bounces === 1 && b.vz < 0 && b.z < T_LOW) return true;           // 두 번 튀기 직전
      return false;
    }

    targetFor(p, type, aim) {
      const S = MG.SHOTS[type] || MG.SHOTS.topspin;
      const depth = clamp(S.depth + aim.y * S.depthRange, 1.3, C.HALF_L - 0.4);
      return { x: clamp(aim.x, -1, 1) * (this.halfW - S.margin), y: p.fwd * depth };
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
    /* 타구가 얼마나 흔들리는가(오차 배율). 샷마다 기본 정확도가 다르고, 치는 상황과 받는 공에 따라 달라진다.
       k: { charge, stretch(팔을 뻗은 정도), run(달리는 정도), pace(받는 공의 빠르기), z(맞는 높이),
            dist(네트까지의 거리), heavy(받는 공의 스핀), smash, volley } */
    shotError(p, type, k) {
      const S = MG.SHOTS[type] || MG.SHOTS.topspin;
      const M = p.mod;
      const low = k.smash ? 0 : clamp((0.6 - k.z) / 0.4, 0, 1);    // 무릎 아래: 퍼 올려야 한다
      const high = k.smash ? 0 : clamp((k.z - 1.35) / 0.6, 0, 1);  // 어깨 위: 눌러 치기 어렵다
      const far = clamp((k.dist - 7) / 6, 0, 1);                   // 네트에서 멀수록 섬세한 샷이 어렵다
      let e = S.err * (S.chg ? 0.7 + S.chg * k.charge * k.charge : 1)
        * (1 + S.kS * M.stretchK * k.stretch * k.stretch) * (1 + S.kR * M.runK * k.run * k.run) * (1 + S.kP * M.paceK * k.pace)
        * (1 + S.kL * M.lowK * low) * (1 + S.kH * M.highK * high) * (1 + S.kF * far) * (1 + S.kW * M.heavyK * k.heavy);
      if (k.smash) e *= 1.1; else if (k.volley) e *= 0.9;
      if (M.err) e *= M.err[S.base || type] || 1; // 장비: 특정 샷의 정확도
      e *= 1 + 0.45 * this.fatigue(p);            // 지치면 샷이 흔들린다
      return Math.min(e, ERR_MAX) * p.ctlF * p.errMul;
    }

    // 지금 날아오는 공이 받는 쪽에게 얼마나 묵직한가(스핀)
    heavyOf(p) {
      const b = this.ball;
      if (b.lastHitter < 0 || b.lastTeam === p.team) return 0;
      return (MG.SHOTS[b.shot] || MG.SHOTS.flat).heavy || 0;
    }

    /* 조준 표시의 크기(미터): 지금 이 샷을 치면 얼마나 흩어질지. 공이 오는 중이면 칠 자리의 높이·속도로 미리 따진다. */
    aimSpread(p) {
      const spc = p.spArmed && p.sp ? MG.SPECIALS[p.sp] : null;
      const wall = !!p.buff && p.buff.id === 'wall';
      const type = (spc && spc.shot) || p.shotType || 'topspin';
      const S = MG.SHOTS[type] || MG.SHOTS.topspin;
      const b = this.ball;
      const k = { charge: clamp(p.charge, 0, 1), stretch: wall ? 0 : 0.25, run: wall ? 0 : clamp(Math.hypot(p.vx, p.vy) / p.maxSpeed, 0, 1),
        pace: 0, z: 1, dist: Math.abs(p.y), heavy: 0, smash: false, volley: false };
      if (this.state === 'rally' && b.lastTeam === 1 - p.team && !b.dead && b.bounces < 2) {
        let a = p.assist;
        if (!a || a.hitId !== b.hitId || a.nb !== b.bounces) {
          // 직접 뛰는 중이면 칠 자리가 계속 바뀌므로 조금씩 다시 가늠한다
          a = p.est;
          if (!a || a.hitId !== b.hitId || a.nb !== b.bounces || this.time - a.at > 0.25) a = p.est = this.planContact(p);
        }
        k.heavy = this.heavyOf(p);
        if (a.ok) {
          k.z = a.z; k.pace = clamp((a.v - 11) / 13, 0, 1); k.dist = Math.abs(a.py);
          // 자리를 잡으러 가는 중이면 도착할 무렵에는 멈춰 있을 것으로 본다
          if (p.aiming) k.run *= clamp(Math.hypot(a.px - p.x, a.py - p.y) / 1.5, 0.25, 1);
          k.smash = k.z >= C.SMASH_Z && (type === 'flat' || type === 'topspin');
        }
      }
      const e = this.shotError(p, type, k) * (spc && spc.errK != null ? spc.errK : 1) * (wall ? 0.7 : 1);
      return clamp(0.25 + 0.25 * e * Math.sqrt(((S.eS || 1) + (S.eZ || 1)) / 2), spc ? 0.3 : 0.4, 2.4);
    }

    doHit(p, type, aim, charge, tm) {
      const b = this.ball;
      // 필살기를 걸어 두었으면 이번 타구에 실린다(전용 타구가 있는 기술은 고른 샷을 대신한다)
      const spc = p.spArmed && p.sp ? MG.SPECIALS[p.sp] : null;
      if (spc && spc.shot) type = spc.shot;
      tm = tm || TM_GOOD;
      if (spc && tm.g > 1) tm = TM_GOOD; // 필살기는 타이밍이 어긋나도 제대로 맞는다
      const wall = !!p.buff && p.buff.id === 'wall'; // 철벽: 뻗거나 뛰면서 쳐도 흔들리지 않는다
      const S = MG.SHOTS[type] || MG.SHOTS.topspin;
      const rx = b.x - p.x;
      const stretch = wall ? 0 : clamp(Math.abs(rx) / C.REACH_X, 0, 1);
      const smash = b.z >= C.SMASH_Z && (type === 'flat' || type === 'topspin');
      const volley = b.bounces === 0 && !smash;
      charge = clamp(charge, 0, 1);
      let vh = lerp(S.v0, S.v1, charge) * p.powF;
      let spinA = S.spin, clear = S.clear;
      const margin = S.margin;
      // 파워가 좋을수록 공을 더 강하게 눌러 쳐서, 빠른 공도 코트 안에 떨어뜨린다
      if (type === 'topspin' || type === 'flat') spinA += (p.char.pow - 3) * 0.4;
      let depth = S.depth + aim.y * S.depthRange;
      // 압박 요소: 뛰면서 치거나, 빠르고 묵직한 공을 받거나, 팔을 뻗거나, 너무 낮거나 높은 공을 칠수록 부정확해진다
      const run = wall ? 0 : clamp(Math.hypot(p.vx, p.vy) / p.maxSpeed, 0, 1);
      const pace = clamp((Math.hypot(b.vx, b.vy, b.vz) - 11) / 13, 0, 1);
      const hv = this.heavyOf(p);
      let err = this.shotError(p, type, { charge, stretch, run, pace, z: b.z, dist: Math.abs(b.y), heavy: hv, smash, volley });
      if (spc && spc.errK != null) err *= spc.errK;
      if (wall) err *= 0.7;
      if (hv > 1.5) vh *= 1 - 0.1 * (hv - 1.5); // 유난히 묵직한 공은 라켓이 밀려서 되받아친 공이 약해진다
      if (smash) {
        vh = lerp(26, 33, charge) * p.powF; spinA = 2; clear = 0.3;
        depth = 7.6 + aim.y * 2.2;
      } else {
        if (volley) { vh *= 0.92; depth -= 0.5; }
        // 낮게 깔린 공은 퍼 올려야 해서 강하게 치기 어렵다
        if (S.lift) vh *= 1 - S.lift * clamp((0.6 - b.z) / 0.4, 0, 1);
      }
      vh *= (1 - 0.2 * stretch * stretch) * (1 - 0.14 * run) * (1 - 0.06 * this.fatigue(p));
      if (spc && spc.v) vh *= spc.v;
      /* 타이밍: 퍼펙트는 더 빠르고 정확하다. 이르면 공을 당겨 쳐서 공이 온 반대쪽으로, 늦으면 밀려서 공이 온 쪽으로 쏠리고 흔들린다.
         늦은 공은 힘이 실리지 않아 느리고 짧다. 많이 어긋날수록 크게 쏠려서, 코너를 노리다가는 아웃이 된다. */
      let pull = 0;
      if (tm.g === 1) { err *= 0.62; vh *= 1.06; }
      else if (tm.g === 2) { err *= 1.2 + 0.8 * tm.k; vh *= 1 - 0.03 * tm.k; pull = -(0.2 + 1.1 * tm.k); }
      else if (tm.g === 3) { err *= 1.1 + 0.6 * tm.k; vh *= 0.9 - 0.12 * tm.k; pull = 1.2 * Math.pow(tm.k, 1.5); if (!smash) depth -= 1.1 * tm.k; }
      p.sta = Math.max(0, p.sta - (STA_HIT * (0.5 + 0.5 * charge) + STA_STRETCH * stretch * stretch) / p.mod.sta);
      const tx = clamp(aim.x, -1, 1) * (this.halfW - margin) + pull * (rx >= 0 ? 1 : -1);
      const ty = p.fwd * clamp(depth, 1.3, C.HALF_L - 0.4);
      const p0 = { x: b.x, y: b.y, z: Math.max(b.z, 0.12) };
      const sol = MG.solveShot(p0, tx, ty, vh, C.G + spinA, clear, this.surf.netHalfW);
      const yaw = gauss() * err * K_YAW, cs = Math.cos(yaw), sn = Math.sin(yaw);
      const sp = 1 + gauss() * err * K_SPD * (S.eS || 1);
      const vx = (sol.vx * cs - sol.vy * sn) * sp;
      const vy = (sol.vx * sn + sol.vy * cs) * sp;
      // 섬세한 샷을 빗맞히면 공이 죽지 않고 떠 버리는 쪽이 더 흔하다(eUp)
      const vz = sol.vz + (gauss() + (S.eUp || 0)) * err * K_VZ * (S.eZ || 1);
      if (spc) { p.spArmed = false; p.gauge = 0; }
      this.applyHit(p.idx,
        { x: p0.x, y: p0.y, z: p0.z, vx, vy, vz, spinA, shot: type, isServe: false, boxSign: 1 },
        { smash, volley, charge, kind: smash ? 'smash' : (rx * p.fwd >= 0 ? 'fh' : 'bh'), sp: spc ? spc.key : null, tq: tm.g, au: tm.auto ? 1 : 0 }, false);
    }

    // ───────── 필살기 ─────────
    addGauge(p, v, hit) {
      if (!this.gaugeOn || !p.sp || p.gauge >= 1 || p.ctrl === 'remote') return; // 게이지는 그 선수를 움직이는 기기가 센다
      if (hit) { v = Math.min(v, G_CAP - p.gPt); if (v <= 0) return; p.gPt += v; }
      p.gauge = Math.min(1, p.gauge + v * p.mod.gauge);
      if (p.gauge >= 1) this.emit('gaugeFull', { p: p.idx });
    }

    // 게이지가 가득 찼을 때 필살기를 쓴다. 타구형은 다음 타구에 걸어 두고, 강화형은 바로 시작한다.
    useSpecial(p) {
      const S = p.sp ? MG.SPECIALS[p.sp] : null;
      if (!S || !this.gaugeOn || p.gauge < 1 || this.score.winner >= 0) return false;
      const st = this.state;
      if (st !== 'rally' && st !== 'serve' && st !== 'toss') return false;
      if (S.kind === 'buff') {
        if (p.buff) return false;
        p.gauge = 0;
        this.startBuff(p, S);
      } else {
        if (p.spArmed) return false;
        p.spArmed = true;
      }
      this.emit('special', { p: p.idx, id: S.key, kind: S.kind });
      return true;
    }

    startBuff(p, S) {
      p.buff = { id: S.key, t: S.dur, dur: S.dur };
      if (S.key === 'dash') p.speedMul *= 1.45;
      else if (S.key === 'wall') p.reachMul = 1.3;
    }

    // 온라인: 다른 기기가 움직이는 선수의 필살기 상태를 그대로 따라간다(g 게이지, st 1 걸어 둠·2 강화 중, t 강화가 남은 시간)
    netSp(p, g, st, t) {
      const S = MG.SPECIALS[p.sp];
      p.gauge = clamp(g, 0, 1);
      if (S.kind === 'buff') {
        if (st === 2) {
          if (!p.buff) { this.startBuff(p, S); this.emit('special', { p: p.idx, id: S.key, kind: S.kind }); }
          if (Number.isFinite(t)) p.buff.t = clamp(t, 0, S.dur);
        } else if (p.buff) this.endBuff(p);
      } else if (st === 1) {
        if (!p.spArmed) { p.spArmed = true; this.emit('special', { p: p.idx, id: S.key, kind: S.kind }); }
      } else p.spArmed = false;
    }

    endBuff(p) {
      const f = p.buff;
      if (!f) return;
      if (f.id === 'dash') p.speedMul /= 1.45;
      else if (f.id === 'wall') p.reachMul = 1;
      p.buff = null;
      this.emit('buffEnd', { p: p.idx, id: f.id });
    }

    // 도전 과제를 이루었거나 놓쳤을 때: 점수와 상관없이 경기를 끝낸다
    finish(w) {
      if (this.state === 'over') return;
      for (const p of this.players) { p.charging = false; p.charge = 0; p.buffer = 0; if (p.buff) this.endBuff(p); }
      this.score.winner = w;
      this.pending = null;
      this.state = 'over'; this.stateT = 0;
      this.emit('matchOver', { winner: w, forced: true });
    }

    applyHit(idx, s, meta, remote) {
      const b = this.ball, p = this.players[idx];
      b.x = s.x; b.y = s.y; b.z = s.z; b.vx = s.vx; b.vy = s.vy; b.vz = s.vz;
      b.spinA = s.spinA; b.shot = s.shot; b.isServe = !!s.isServe; b.boxSign = s.boxSign;
      b.bounces = 0; b.rolling = false; b.touchedNet = false; b.dead = false;
      b.lastHitter = idx; b.lastTeam = idx & 1; b.hitId++; b.visible = true;
      b.mark = null; b.smash = !!meta.smash;
      b.fx = meta.sp || null;
      const tq = meta.tq === 1 || meta.tq === 2 || meta.tq === 3 ? meta.tq : 0;
      b.perf = tq === 1;
      if (tq === 1) { p.perfRun++; this.stats[p.team].perf++; } else if (!s.isServe) p.perfRun = 0;
      this.pending = null;
      // 받을 수 없는 타구인지는 친 기기에서 한 번만 따지고, 다른 기기에는 타구 소식에 실어 보낸다
      if (!remote) meta.cw = this.cleanShot(p);
      const cw = meta.cw === 1 || meta.cw === 2 ? meta.cw : 0;
      this.clean = null;
      if (cw) {
        const pb = MG.predictBounce(b, this.surf);
        if (pb) this.clean = { t: this.time + pb.t, x: pb.x, y: pb.y, kind: cw };
      }
      p.swingT = 0; p.swingKind = meta.kind; p.swingHit = true;
      p.recover = 0.26; p.charging = false; p.charge = 0; p.buffer = 0;
      if (this.state !== 'rally') { this.state = 'rally'; this.stateT = 0; }
      this.rally++;
      if (this.gaugeOn) this.addGauge(p, s.isServe ? G_SRV : G_HIT + G_CHG * (meta.charge || 0) + (tq === 1 ? G_PERF : 0), true);
      this.emit('hit', {
        p: idx, shot: s.shot, smash: !!meta.smash, volley: !!meta.volley, serve: !!s.isServe,
        charge: meta.charge || 0, q: meta.q || 0, x: s.x, y: s.y, z: s.z, tq, auto: !!meta.au, run: p.perfRun,
        speed: Math.hypot(s.vx, s.vy, s.vz), clean: this.clean ? this.clean.kind : 0, sp: meta.sp || null,
      });
      if (this.online && !remote) {
        const F = this.flip ? -1 : 1;
        this.send({
          t: 'hit', s: idx ^ this.vslot, b: [F * s.x, F * s.y, s.z, F * s.vx, F * s.vy, s.vz], sa: s.spinA, sh: s.shot,
          sv: s.isServe ? 1 : 0, bs: F * s.boxSign, m: meta, r: this.rally, sn: this.score.serveNum,
        });
      }
    }

    // ───────── 서브 ─────────
    placeForServe() {
      const sc = this.score;
      const si = this.srv, ri = this.rcv;
      const srv = this.players[si], rcv = this.players[ri];
      const side = sc.side === 'deuce' ? 1 : -1;
      srv.x = side * srv.fwd * (this.doubles ? 2.0 : 1.4); srv.y = srv.sg * SERVE_Y;
      rcv.x = -side * srv.fwd * (this.doubles ? 3.3 : 3.0); rcv.y = rcv.sg * (C.HALF_L + 0.8);
      if (this.doubles) {
        // 서버의 파트너는 네트 앞 반대쪽, 리시버의 파트너는 서비스 라인 근처 반대쪽
        const sp = this.players[si ^ 2], rp = this.players[ri ^ 2];
        sp.x = -side * srv.fwd * 2.7; sp.y = sp.sg * 3.2;
        rp.x = side * srv.fwd * 2.3; rp.y = rp.sg * (C.SERVICE + 0.4);
      }
      for (const p of this.players) {
        p.vx = p.vy = 0; p.wishX = p.wishY = 0;
        p.charging = false; p.charge = 0; p.buffer = 0; p.recover = 0;
        p.aiming = false; p.assist = null; p.est = null; p.bufTm = null; p.perfRun = 0;
        if (p.ctrl === 'remote') p.net.has = false;
        if (p.ai) MG.AI.reset(p.ai);
      }
      const b = this.ball;
      b.visible = true; b.vx = b.vy = b.vz = 0; b.bounces = 0; b.rolling = false;
      b.lastHitter = -1; b.lastTeam = -1; b.dead = false; b.isServe = false; b.touchedNet = false; b.spinA = 0;
      b.mark = null; b.perf = false;
      this.rally = 0;
      this.pending = null;
      this.clean = null;
    }

    setupServe() {
      if (this.fixServer != null && !this.score.tiebreak) this.score.gameServer = this.fixServer;
      this.placeForServe();
      this.state = 'serve'; this.stateT = 0;
      if (this.oneServe && this.oneServe[this.score.server]) this.score.serveNum = 2; // 서브 기회가 한 번뿐인 도전
      if (this.score.serveNum === 1 || this.oneServe) {
        // 새 포인트: 숨을 고른다(게임이 끝났으면 더 많이, 세트가 끝났으면 다 돌아온다)
        const rest = this.rest; this.rest = 0;
        for (const p of this.players) {
          p.gPt = 0;
          if (p.ctrl !== 'remote') p.sta = rest >= 2 ? 1 : Math.min(1, p.sta + (1 - p.sta) * (rest ? 0.6 : 0.34) + 0.05);
        }
      }
      this.emit('serveSetup', { server: this.srv, num: this.score.serveNum });
    }

    toss(p, remote) {
      if (this.state !== 'serve') return;
      this.state = 'toss'; this.stateT = 0; this.tossT = 0;
      this.tossX = p.x - p.fwd * 0.12;
      this.tossY = p.y + p.fwd * 0.35;
      this.emit('toss', { p: p.idx });
      if (this.online && !remote) {
        const F = this.flip ? -1 : 1;
        this.send({ t: 'toss', s: p.idx ^ this.vslot, x: F * p.x, y: F * p.y });
      }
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
      const fat = this.fatigue(p);
      const vh = lerp(S.v0, S.v1, q) * (0.55 + 0.45 * p.powF) * p.mod.serve * (1 - 0.05 * fat);
      const err = S.err * (1.5 - 0.9 * q) * p.ctlF * p.errMul * p.mod.serveErr * (1 + 0.3 * fat);
      const p0 = { x: b.x, y: b.y, z: b.z };
      const sol = MG.solveShot(p0, tg.x, tg.y, vh, C.G + S.spin, S.clear, this.surf.netHalfW);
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

    // ───────── 받을 수 없는 타구 ─────────
    // 방금 친 공을 상대가 아무도 받을 수 없으면 1(네트 앞 상대를 지나치는 패싱샷이면 2)을 돌려준다.
    // 친 순간 상대의 위치·속도·최고 속도로 따져서, 가장 빨리 움직여도 닿지 않을 때만 인정한다.
    cleanShot(p) {
      const b = this.ball;
      const path = MG.tracePath(b, this.surf, 5);
      let fb = null;
      for (let i = 0; i < path.length; i++) if (path[i].bounced) { fb = path[i]; break; }
      if (!fb) return 0;
      const yy = fb.y * p.fwd;
      if (yy <= 0 || this.lineExcess(fb.x, yy) > C.LINE_TOL) return 0; // 코트에 들어가는 공이어야 한다
      if (b.isServe && path.cord) return 0;                            // 네트를 스친 서브는 렛
      let passing = false;
      for (const q of this.players) {
        if (q.team === p.team || (b.isServe && q.idx !== this.rcv)) continue;
        if (this.canReach(q, path)) return 0;
        if (Math.abs(q.y) < 6 && Math.abs(fb.y) > Math.abs(q.y) + 1) passing = true;
      }
      return passing && !b.isServe ? 2 : 1;
    }

    // 선수 q 가 궤적 위의 어느 한 점에라도 제때 닿을 수 있는가
    canReach(q, path) {
      const b = this.ball;
      const vmax = this.topSpeed(q);
      // 움직이기 시작할 때까지의 시간: 컴퓨터는 반응이 조금 늦고, 다른 기기의 선수는 지연만큼 이미 더 움직였을 수 있다
      // (방장이 보는 손님은 왕복 지연만큼, 손님이 보는 다른 선수는 방장을 거쳐 오므로 그 두 배만큼 여유를 준다)
      const head = q.ai ? Math.min(q.ai.react * 0.75, 0.22)
        : q.ctrl === 'remote' ? -clamp((this.authority ? 1 : 2) * q.lag, 0.08, 0.5) : 0.08;
      const yF = C.HALF_L + 4.2;
      for (let i = 0; i < path.length; i++) {
        const pt = path[i];
        if (pt.nb >= 2) break;
        if (pt.y * q.sg <= 0 || pt.z > C.SMASH_REACH_Z) continue;
        if (b.isServe && pt.nb === 0) continue;
        const dx = pt.x - q.x, ry = (pt.y - q.y) * q.fwd;
        const RF = C.REACH_FRONT * q.reachMul, RB = C.REACH_BACK * q.reachMul;
        const mx = Math.sign(dx) * Math.max(0, Math.abs(dx) - C.REACH_X * q.reachMul);
        const my = (ry > RF ? ry - RF : ry < -RB ? ry + RB : 0) * q.fwd;
        if (Math.abs(q.x + mx) > this.xLimit) continue; // 선수가 갈 수 없는 자리
        const ay = (q.y + my) * q.sg;
        if (ay < 0.7 || ay > yF) continue;
        const d = Math.hypot(mx, my);
        let t = 0;
        if (d > 1e-6) {
          t = head + Math.max(
            runTime(Math.abs(mx), q.vx * Math.sign(mx), vmax * Math.abs(mx) / d),
            runTime(Math.abs(my), q.vy * Math.sign(my), vmax * Math.abs(my) / d));
        }
        if (t <= pt.t + 0.03) return true;
      }
      return false;
    }

    // 받을 수 없는 위너가 떨어지는 앞뒤로 시간이 느리게 흐른다(0 = 보통, 1 = 가장 느림).
    // 공의 진행에만 달려 있어서 모든 기기가 같은 장면을 같은 길이로 본다.
    slowAmt() {
      const c = this.clean;
      if (!c) return 0;
      const u = this.time - c.t;
      if (u <= -0.34 || u >= 0.36) return 0;
      const k = u < -0.18 ? (u + 0.34) / 0.16 : u > 0.12 ? (0.36 - u) / 0.24 : 1;
      return k * k * (3 - 2 * k);
    }

    timeScale() {
      return 1 - 0.74 * this.slowAmt();
    }

    // ───────── 판정 ─────────
    // 첫 바운드가 경계를 얼마나 벗어났는가(음수면 안쪽). yy 는 네트에서 건너편 쪽으로 잰 거리.
    lineExcess(x, yy) {
      const b = this.ball;
      if (b.isServe) {
        const bx = x * b.boxSign;
        return Math.max(yy - C.SERVICE, bx - C.HALF_W, -bx);
      }
      return Math.max(yy - C.HALF_L, Math.abs(x) - this.halfW);
    }

    // 아슬아슬하게 떨어진 공의 자국: 위치, 날아온 방향(d), 가장 가까운 경계의 바깥 방향(n), 인/아웃과 그 차이(mm)
    makeMark(e, ex, inb, fwd) {
      const b = this.ball;
      const v = Math.hypot(b.vx, b.vy) || 1;
      let nx = 0, ny = fwd;
      if (b.isServe) {
        const bx = e.x * b.boxSign;
        if (bx - C.HALF_W >= ex - 1e-9) { nx = b.boxSign; ny = 0; }
        else if (-bx >= ex - 1e-9) { nx = -b.boxSign; ny = 0; }
      } else if (Math.abs(e.x) - this.halfW >= ex - 1e-9) { nx = Math.sign(e.x) || 1; ny = 0; }
      return {
        x: e.x, y: e.y, dx: b.vx / v, dy: b.vy / v, nx, ny, in: inb,
        mm: Math.max(1, Math.round(Math.abs(ex - C.LINE_TOL) * 1000)),
        bx: b.isServe ? b.boxSign : 0, // 서브라면 넣어야 하는 박스가 어느 쪽인지
      };
    }

    handleBallEvents() {
      const b = this.ball;
      const evs = this.ballEv;
      const tol = C.LINE_TOL;
      for (let i = 0; i < evs.length; i++) {
        const e = evs[i];
        this.emit(e.type, { x: e.x, y: e.y, z: e.z, n: e.n, speed: e.speed, shot: b.shot });
        if (this.state !== 'rally' || b.lastHitter < 0) continue;
        const ht = b.lastTeam;
        const hp = this.players[b.lastHitter];
        let w = -1, reason = null, fault = null, isLet = false;
        if (e.type === 'bounce' && e.n === 1) {
          const yy = e.y * hp.fwd;
          const ex = this.lineExcess(e.x, yy);
          const inb = yy > 0 && ex <= tol;
          // 라인 근처에 떨어진 공은 자국을 남겨 두었다가, 그 공으로 포인트가 끝나면 판독 화면으로 보여 준다
          b.mark = yy > 0 && Math.abs(ex - tol) <= C.HAWK_NEAR ? this.makeMark(e, ex, inb, hp.fwd) : null;
          this.emit('land', { p: b.lastHitter, team: ht, in: inb, serve: b.isServe, let: !!(b.isServe && b.touchedNet), shot: b.shot });
          if (!inb) {
            b.dead = true; // 이미 벗어난 공은 더 칠 수 없다
            const why = yy <= 0 ? 'net' : 'out';
            if (b.isServe) fault = why; else { w = 1 - ht; reason = why; }
          } else if (b.isServe && b.touchedNet) {
            isLet = true;
          }
        } else if (e.type === 'bounce' && e.n === 2) {
          w = ht; reason = b.isServe ? 'ace' : 'winner';
        } else if (e.type === 'wall' && !b.dead) {
          // 담장에 닿은 공은 끝난 공이다: 바운드 전이면 아웃, 코트에 한 번 떨어진 뒤면 받지 못한 것
          b.dead = true;
          if (b.bounces === 0) { if (b.isServe) fault = 'out'; else { w = 1 - ht; reason = 'out'; } }
          else { w = ht; reason = b.isServe ? 'ace' : 'winner'; }
        }
        if (!this.authority || this.pending) continue;
        const hk = this.review && !isLet && b.mark ? b.mark : null;
        if (fault) this.fault(fault, false, fault === 'out' ? hk : null);
        else if (isLet) this.callLet();
        else if (w >= 0) {
          // 받는 쪽에 다른 기기의 사람이 있으면, 그 사람이 먼저 친 소식이 오는 중일 수 있어 잠깐 기다린다
          const g = this.graceFor(1 - ht, b.isServe);
          if (g > 0) this.pending = { t: this.time + g, rally: this.rally, w, reason, hk };
          else this.endPoint(w, reason, hk);
        }
      }
      evs.length = 0;
    }

    graceFor(team, isServe) {
      if (!this.online) return 0;
      let g = 0;
      for (const p of this.players) {
        if (p.team !== team || p.ctrl !== 'remote' || !p.remoteHuman) continue;
        if (isServe && p.idx !== this.rcv) continue;
        g = Math.max(g, clamp(p.lag + 0.09, 0.12, 0.6));
      }
      return g;
    }

    endPoint(w, reason, hk) {
      const st = this.stats;
      const evs = this.score.award(w);
      st[w].points++;
      if (reason === 'ace') st[w].aces++;
      else if (reason === 'winner') st[w].winners++;
      else if (reason === 'doublefault') st[1 - w].dfs++;
      else st[1 - w].errors++;
      this.maxRally = Math.max(this.maxRally, this.rally);
      if (this.online) {
        const m = this.snapshot();
        m.t = 'pt'; m.w = w ^ this.flip; m.reason = reason;
        if (hk) m.hk = this.hkOut(hk);
        this.send(m);
      }
      this.finishPoint(w, reason, evs, hk);
    }

    // 판독 자국을 공통 좌표로 바꿔 보내고, 받은 것은 이 화면의 좌표로 되돌린다
    hkOut(k) {
      const F = this.flip ? -1 : 1;
      return [r3(F * k.x), r3(F * k.y), r3(F * k.dx), r3(F * k.dy), F * k.nx, F * k.ny, k.in ? 1 : 0, k.mm, F * k.bx];
    }

    hkIn(a) {
      if (!Array.isArray(a) || a.length < 8) return null;
      for (let i = 0; i < 8; i++) if (!Number.isFinite(a[i])) return null;
      const F = this.flip ? -1 : 1;
      return {
        x: F * a[0], y: F * a[1], dx: F * a[2], dy: F * a[3], nx: F * Math.sign(a[4]), ny: F * Math.sign(a[5]),
        in: !!a[6], mm: clamp(Math.round(a[7]), 1, 999), bx: F * (Math.sign(a[8]) || 0),
      };
    }

    // 공통 좌표 기준의 점수 상태(득점 알림, 늦게 들어온 관전자 맞추기용)
    snapshot() {
      const sc = this.score.serialize(), st = this.stats;
      return { t: 'sync', sc: this.flip ? MG.Score.flip(sc) : sc, st: this.flip ? [st[1], st[0]] : st, mr: this.maxRally };
    }

    loadSnapshot(m) {
      this.score.load(this.flip ? MG.Score.flip(m.sc) : m.sc);
      this.stats = this.flip ? [m.st[1], m.st[0]] : m.st;
      this.maxRally = m.mr | 0;
    }

    finishPoint(w, reason, evs, hk) {
      this.state = 'point'; this.stateT = 0;
      this.pending = null;
      const big = evs.some(e => e.type === 'game' || e.type === 'set' || e.type === 'match');
      this.rest = evs.some(e => e.type === 'set') ? 2 : big ? 1 : 0;
      const wait = hk ? C.HAWK_T : 0; // 판독 화면이 나오는 동안은 결과를 모른다
      this.pointDur = (big ? 3.3 : 2.3) + wait;
      for (const p of this.players) { p.charging = false; p.charge = 0; p.buffer = 0; this.addGauge(p, p.team === w ? G_WIN : G_LOSE); }
      this.cheerW = w; this.cheerAt = wait;
      if (!wait) this.celebrate();
      const cl = this.clean && (reason === 'winner' || reason === 'ace') && w === this.ball.lastTeam ? this.clean.kind : 0;
      this.emit('point', { winner: w, reason, evs, rally: this.rally, hk: hk || null, clean: cl, shot: this.ball.shot, smash: !!this.ball.smash, hitter: this.ball.lastHitter });
    }

    celebrate() {
      for (const p of this.players) {
        p.emote = p.team === this.cheerW ? 'joy' : 'sad';
        p.emoteT = 1.9;
      }
      this.cheerW = -1;
    }

    fault(reason, remote, hk) {
      const sc = this.score;
      if (sc.serveNum === 1) {
        sc.serveNum = 2;
        this.state = 'fault'; this.stateT = 0;
        this.holdDur = 1.4 + (hk ? C.HAWK_T : 0);
        this.emit('fault', { reason, server: this.srv, hk: hk || null });
        if (this.online && !remote) {
          const m = { t: 'fault', reason };
          if (hk) m.hk = this.hkOut(hk);
          this.send(m);
        }
      } else if (!remote) {
        this.endPoint(1 - sc.server, 'doublefault', hk);
      }
    }

    callLet(remote) {
      this.state = 'let'; this.stateT = 0;
      this.holdDur = 1.4;
      this.emit('let', {});
      if (this.online && !remote) this.send({ t: 'let' });
    }

    // ───────── 온라인 수신 ─────────
    // 공통 좌표로 온 소식을 이 화면의 좌표로 바꿔 적용한다. 방장은 false 가 돌아오면 다른 사람에게 전하지 않는다.
    onNet(m) {
      const F = this.flip ? -1 : 1;
      switch (m.t) {
        case 'ps': {
          const a = m.a;
          if (!Array.isArray(a)) return false;
          for (let k = 0; k < a.length; k++) {
            const e = a[k], rp = this.players[e[0] ^ this.vslot];
            if (!rp || rp.ctrl !== 'remote') continue;
            const x = F * e[1], y = F * e[2], vx = F * e[3], vy = F * e[4];
            rp.net.x = x + vx * 0.05; rp.net.y = y + vy * 0.05;
            if (!rp.net.has) { rp.x = x; rp.y = y; rp.net.has = true; }
            rp.charging = e[5] >= 0;
            rp.charge = e[5] >= 0 ? e[5] : 0;
            if (Number.isFinite(e[6])) rp.sta = clamp(e[6], 0, 1);
            if (this.gaugeOn && rp.sp && Number.isFinite(e[7])) this.netSp(rp, e[7], e[8], e[9]);
          }
          return true;
        }
        case 'toss': {
          const i = m.s ^ this.vslot, rp = this.players[i];
          if (!rp || rp.ctrl !== 'remote' || this.score.winner >= 0) return false;
          if (this.authority && i !== this.srv) return false;
          if (this.state === 'rally' || (this.authority && this.state === 'intro')) return false;
          if (this.state !== 'serve') this.setupServe();
          rp.x = F * m.x; rp.y = F * m.y; rp.net.x = rp.x; rp.net.y = rp.y;
          this.toss(rp, true);
          return true;
        }
        case 'hit': {
          const i = m.s ^ this.vslot, rp = this.players[i];
          if (!rp || rp.ctrl !== 'remote' || this.score.winner >= 0) return false;
          const a = m.b;
          if (!Array.isArray(a) || a.length < 6) return false;
          if (this.authority) {
            // 방장이 타구 순서를 확정한다: 차례가 아닌 타구(같은 공을 둘이 쳤거나, 이미 끝난 공)는 버린다
            if (m.sv) { if (i !== this.srv || this.state === 'rally' || this.state === 'intro') return false; }
            else if (this.state !== 'rally' || (m.r | 0) !== this.rally + 1 || this.ball.lastTeam === rp.team) return false;
          }
          // 필살기가 실린 타구는 그 선수의 필살기일 때만 받아들인다(전용 타구는 필살기로만 칠 수 있다)
          const meta = m.m || { kind: 'fh' };
          const spShot = MG.SHOTS[m.sh] && MG.SHOTS[m.sh].base ? m.sh : null;
          const S = meta.sp && this.gaugeOn && rp.sp === meta.sp ? MG.SPECIALS[rp.sp] : null;
          if (meta.sp ? (!S || S.kind !== 'shot' || m.sv || (S.shot || null) !== spShot) : !!spShot) return false;
          if (m.sv && this.state !== 'serve' && this.state !== 'toss' && this.state !== 'rally') this.setupServe();
          if (m.sv && !this.authority) this.score.serveNum = m.sn;
          if (S) {
            if (!rp.spArmed) this.emit('special', { p: rp.idx, id: S.key, kind: S.kind }); // 걸자마자 쳐서, 걸었다는 소식이 아직 안 왔다
            rp.spArmed = false; rp.gauge = 0;
          }
          this.rally = Math.max(0, (m.r | 0) - 1);
          this.applyHit(i,
            { x: F * a[0], y: F * a[1], z: a[2], vx: F * a[3], vy: F * a[4], vz: a[5], spinA: m.sa, shot: m.sh, isServe: !!m.sv, boxSign: F * m.bs },
            meta, true);
          return true;
        }
        case 'whiff': {
          const rp = this.players[m.s ^ this.vslot];
          if (!rp || rp.ctrl !== 'remote') return false;
          rp.swingT = 0; rp.swingKind = 'fh'; rp.swingHit = false;
          this.emit('whiff', { p: rp.idx });
          return true;
        }
        case 'pt': {
          if (this.authority || this.score.winner >= 0) return false;
          const w = m.w ^ this.flip;
          const evs = this.score.award(w);
          this.loadSnapshot(m);
          this.finishPoint(w, m.reason, evs, this.hkIn(m.hk));
          return true;
        }
        case 'fault':
          if (this.authority) return false;
          this.fault(m.reason, true, this.hkIn(m.hk));
          return true;
        case 'let':
          if (this.authority) return false;
          this.callLet(true);
          return true;
        case 'sync':
          // 경기 도중에 들어온 관전자: 점수만 맞추고 다음 타구부터 따라간다
          if (this.authority) return false;
          this.loadSnapshot(m);
          if (this.score.winner < 0) this.setupServe();
          return true;
      }
      return false;
    }
  }

  MG.Match = Match;
  MG.TIMING = { PERF: T_PERF, EARLY: T_EARLY, LATE: T_LATE, AUTO: T_AUTO };
})(typeof window !== 'undefined' ? window : globalThis);
