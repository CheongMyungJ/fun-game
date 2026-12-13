/* 연습장: 혼자 하는 미니게임(과녁 맞히기 · 서브 과녁 · 랠리 버티기 · 풍선 터뜨리기 · 상자 부수기 · 별 줍기 · 발리 연타 · 움직이는 과녁).
   경기 엔진(MG.Match)을 물려받아 점수 대신 연습 기록을 세고, 서브 대신 코치가 공을 넘겨 준다.
   화면(목록·결과·기록판)도 여기서 그린다. 경기 진행 자체는 app.js 가 맡는다.
   스토리 시즌 2(별빛 투어)의 훈련과 미니게임 스테이지도 이 엔진을 쓴다(결과 화면만 tour.js 가 맡는다). */
(function (root) {
  'use strict';
  const MG = root.MG, C = MG.C, clamp = MG.clamp, lerp = MG.lerp;

  /* star: 별 하나·둘·셋을 받는 기록.  total: 공의 수(dash 는 초).  lives: 놓쳐도 되는 횟수.
     short: 투어의 훈련에서 쓰는 짧은 판.  tour: 별빛 투어에서 만나야 연습장에 나온다. */
  const LIST = [
    { id: 'target', name: '과녁 맞히기', unit: '점', star: [1000, 3000, 5500], total: 20, sub: '과녁을 노려요 · 공 20개',
      desc: '코치가 넘겨 주는 공 20개를 과녁에! 퍼펙트 타이밍은 1.5배, 연속으로 맞히면 점수가 불어나요.' },
    { id: 'serve', name: '서브 과녁', unit: '점', star: [1000, 2200, 3300], total: 10, sub: '빛나는 과녁에 서브',
      short: { total: 6, star: [700, 1500, 2200] },
      desc: '서브 10개를 빛나는 과녁에! 토스가 가장 높을 때 칠수록 점수가 크고, 빠른 플랫 서브는 1.5배예요.' },
    { id: 'wall', name: '랠리 버티기', unit: '타', star: [15, 35, 60], lives: 3, sub: '놓치지 말고 넘겨요 · 기회 3번',
      desc: '코치와 랠리! 넘길수록 공이 빨라져요. 코트 안에 넣은 공을 세고, 세 번 놓치면 끝나요.' },
    { id: 'balloon', name: '풍선 터뜨리기', unit: '점', star: [700, 2000, 3500], total: 16, sub: '공으로 풍선을 터뜨려요', tour: true,
      short: { total: 10, star: [350, 1100, 2100] },
      desc: '네트 뒤에 뜬 풍선을 공으로 터뜨려요. 낮은 풍선은 탑스핀·플랫으로, 하늘 높이 뜬 풍선은 로브로! 금빛 풍선은 세 배예요.' },
    { id: 'crate', name: '상자 부수기', unit: '점', star: [1000, 2800, 4500], total: 16, sub: '상자를 맞혀 부숴요', tour: true,
      short: { total: 10, star: [700, 1800, 2700] },
      desc: '건너편 상자를 맞혀 부숴요. 퍼펙트 타이밍과 힘을 모은 강타는 한 번에 더 크게 부서져요. 다 부수면 더 단단한 상자가 나와요.' },
    { id: 'dash', name: '별 줍기', unit: '점', star: [1500, 3000, 4600], total: 40, sub: '사라지기 전에 별을 주워요', tour: true,
      short: { total: 25, star: [900, 1900, 2800] },
      desc: '코트에 떨어지는 별을 사라지기 전에 주워요. 놓치지 않고 이어 주우면 점수가 불어나요. 쉬지 않고 뛰면 지쳐서 발이 느려져요.' },
    { id: 'volley', name: '발리 연타', unit: '점', star: [15, 35, 60], lives: 3, sub: '네트 앞에서 받아넘겨요 · 기회 3번', tour: true,
      desc: '네트 앞에서 날아오는 공을 바로 받아넘겨요. 넘기면 1점, 퍼펙트면 2점! 넘길수록 공이 빠르고 넓게 와요. 세 번 놓치면 끝나요.' },
    { id: 'mtarget', name: '움직이는 과녁', unit: '점', star: [900, 2300, 3800], total: 16, sub: '과녁이 지나갈 자리를 노려요 · 공 16개', tour: true,
      desc: '좌우로 움직이는 과녁에 공 16개! 공이 날아가는 동안 과녁이 움직이니 한발 앞을 노리세요.' },
  ];
  const info = id => LIST.find(d => d.id === id) || LIST[0];
  // 별 기준(star 를 따로 주면 그 기준으로: 투어의 스테이지마다 기준이 다르다)
  const starsOf = (id, v, short, star) => (star || (short && info(id).short ? info(id).short.star : info(id).star)).filter(s => v >= s).length;

  const T = (x, y, r, pts) => ({ x, y, r, pts, hitT: -9 });
  const MT = (x, y, r, pts, vx, lim) => Object.assign(T(x, y, r, pts), { vx, lim });
  const WALL_N = 30;                                     // 랠리 버티기: 이만큼 넘기면 코치의 공이 제 빠르기가 된다
  const VOLLEY_N = 18;                                   // 발리 연타도 마찬가지
  const VOLLEY_Y = 2.8;                                  // 발리 연타에서 내가 서는 자리(네트에서의 거리)
  const SERVE_R = 0.6;                                   // 서브 과녁의 반지름(m)
  const SERVE_MUL = { flat: 1.5, slice: 1.25, topspin: 1 }; // 빠른 서브일수록 점수가 크다(대신 덜 정확하다)
  // 과녁 맞히기: 공 다섯 개마다 과녁이 바뀐다(깊게 → 양쪽 코너 → 짧은 각 → 좁은 코너와 드롭)
  const ROUNDS = [
    () => [T(0, 8.7, 1.9, 100)],
    () => [T(-2.8, 8.8, 1.4, 150), T(2.8, 8.8, 1.4, 150)],
    () => [T(-2.9, 6.1, 1.2, 200), T(2.9, 6.1, 1.2, 200), T(0, 10.4, 1.2, 150)],
    () => [T(-3.0, 10.5, 1.1, 250), T(3.0, 10.5, 1.1, 250), T(0, 2.5, 1.2, 250)],
  ];
  // 움직이는 과녁: 공 네 개마다 바뀐다(하나 → 엇갈리는 둘 → 빠른 둘 → 작고 빠른 셋)
  const MROUNDS = [
    () => [MT(0, 8.7, 1.5, 150, 1.3, 2.7)],
    () => [MT(-2, 8.9, 1.3, 200, 1.8, 2.9), MT(2, 6.3, 1.3, 200, -1.8, 2.9)],
    () => [MT(0, 8.8, 1.15, 250, 2.5, 3.0), MT(0, 6.2, 1.15, 250, -2.1, 3.0)],
    () => [MT(-1, 8.9, 1.05, 300, 2.9, 3.0), MT(1, 6.3, 1.05, 300, -2.9, 3.0), MT(0, 2.5, 1.15, 300, 1.2, 2.2)],
  ];
  /* 풍선: 네트 바로 뒤에 뜬다. 낮은 풍선은 보통 스트로크가, 하늘 풍선은 로브가 지나가는 높이다.
     줄(cols)은 방향키만으로 겨눠도(왼쪽·가운데·오른쪽) 공이 지나가는 자리에 맞췄다. */
  const BL = { y: 1.0, low: { z: 1.45, r: 0.58, cols: [-1.9, 0, 1.9], pts: 100 }, sky: { z: 5.4, r: 1.0, cols: [-1.6, 0, 1.6], pts: 150 } };
  const BL_COL = ['#FF6B8B', '#4DA6FF', '#6DDB8B', '#C58BFF', '#FF8A3D'];
  // 상자: 건너편 깊숙이 세 개. w·d 는 반폭·반깊이. 친 공이 pow(m/s)보다 빠르면 강타.
  const CR = { y: 9.3, w: 0.78, d: 0.5, h: 1.15, xs: [-3.15, 0, 3.15], pow: 27.5, waves: [[1, 1, 1], [2, 2, 2], [3, 3, 3], [4, 4, 4]] };
  const STAR_R = 0.85;                                   // 별 줍기: 이만큼 다가가면 줍는다

  class Drill extends MG.Match {
    /* o: MG.Match 의 값에 더해 kind(LIST 의 id), short(짧은 판). 선수 0 이 나, 1 이 코치. */
    constructor(o) {
      const I = info(o.kind), kind = I.id, mine = kind === 'serve';
      super(Object.assign({}, o, { format: 'short', firstServer: mine ? 0 : 1, fixServer: mine ? 0 : 1, review: false, online: false }));
      const short = !!o.short && !!I.short;
      this.drill = {
        kind, short, n: 0, total: short ? I.short.total : I.total || 0,
        score: 0, combo: 0, hits: 0, lives: I.lives || 0, lives0: I.lives || 0, targets: [], active: -1, bx: 0, by: 0, landed: false,
        balloons: null, pop: 0, crates: null, wave: 0, shotV: 0, stars: null, left: 0, sec: -1, got: 0, px: 0,
      };
      const d = this.drill;
      if (kind === 'balloon') d.balloons = [];
      if (kind === 'crate') d.crates = [];
      if (kind === 'dash') { d.stars = []; d.left = d.total; }
      this.gaugeOn = false;
      for (const p of this.players) p.sp = null;
      const c = this.players[1];
      if (c.ai) { c.errMul *= 0.2; c.mod.sta = 1e6; this.ramp(); } // 랠리 버티기의 코치는 지치지 않고 실수도 드물다
      this.place();
    }

    get feeds() { const k = this.drill.kind; return k !== 'serve' && k !== 'dash'; }
    get byLife() { return this.drill.lives0 > 0; }

    // 랠리 버티기: 넘긴 공이 늘수록 코치의 공이 빨라지고, 점점 구석을 찌른다
    ramp() {
      const c = this.players[1], a = c.ai, k = this.drill.score / WALL_N;
      c.powF = Math.min(1.5, lerp(0.84, 1.12, Math.min(k, 1)) + 0.14 * Math.max(0, k - 1));
      a.aggro = clamp(0.1 + 0.6 * k, 0.1, 0.95);
      a.chargeMax = clamp(0.3 + 0.5 * k, 0.3, 1);
      a.mix = k < 0.5 ? [0.7, 0, 0.3] : [0.5, 0.3, 0.2];
    }

    // 과녁·풍선·상자를 놓고, 코치가 공을 넘겨 주는 연습이면 둘 다 제자리에 선다
    place() {
      const d = this.drill, me = this.players[0], c = this.players[1];
      if (d.kind === 'volley') { me.x = clamp(d.px, -3, 3); me.y = -VOLLEY_Y; c.x = 0; }
      else if (d.kind === 'dash') { me.x = 0; me.y = -7; c.x = 0; }
      else if (this.feeds) { me.x = 0; me.y = -(C.HALF_L + 0.9); c.x = 0; }
      d.landed = false;
      me.sta = 1;
      if (d.kind === 'target' || d.kind === 'mtarget') {
        const R = d.kind === 'target' ? ROUNDS : MROUNDS;
        const r = Math.min(R.length - 1, Math.floor(d.n / (d.kind === 'target' ? 5 : 4)));
        if (d.round !== r) { d.round = r; d.targets = R[r](); }
      } else if (d.kind === 'serve') {
        const bs = this.serveBoxSign(me);
        d.targets = [T(bs * 3.45, 5.2, SERVE_R, 300), T(bs * 0.7, 5.2, SERVE_R, 300), T(bs * 2.06, 5.2, SERVE_R, 300)]; // 와이드 · 센터 · 몸쪽
        d.active = [0, 1, 2, 1, 0, 2, 0, 1, 2, 1][d.n % 10];
      } else if (d.kind === 'balloon') {
        while (d.balloons.length < 3) this.addBalloon();
      } else if (d.kind === 'crate') {
        if (!d.crates.some(x => x.hp > 0)) {
          const hp = CR.waves[Math.min(d.wave, CR.waves.length - 1)];
          d.wave++;
          d.crates = CR.xs.map((x, i) => ({ x, y: CR.y, hp: hp[i], max: hp[i], hitT: -9 }));
        }
      }
    }

    // 풍선 하나를 빈자리에 띄운다. 처음 몇 개는 낮은 풍선만, 그 뒤로는 하늘 풍선이 늘 하나 떠 있다
    addBalloon() {
      const d = this.drill, k = d.n / d.total;
      const sky = k >= 0.2 && !d.balloons.some(b => b.sky);
      const tier = sky ? BL.sky : BL.low;
      const free = tier.cols.filter(x => !d.balloons.some(b => b.sky === sky && b.x === x));
      const x = free[Math.floor(Math.random() * free.length)];
      const gold = !sky && k >= 0.3 && Math.random() < 0.3 && !d.balloons.some(b => b.gold);
      d.balloons.push({
        x, y: BL.y, z: tier.z, r: gold ? tier.r * 0.72 : tier.r, sky, gold, pts: gold ? 300 : tier.pts,
        col: gold ? '#FFD23F' : BL_COL[Math.floor(Math.random() * BL_COL.length)], born: this.time, ph: Math.random() * 6,
      });
    }

    setupServe() {
      const d = this.drill;
      if (d.kind === 'serve') { this.score.points = [d.n % 2, 0]; this.score.serveNum = 1; } // 듀스 코트와 애드 코트를 번갈아
      d.px = this.players[0].x;
      super.setupServe();
      this.place();
    }

    step(dt, input) {
      const d = this.drill, a = this.players[1].ai;
      if (a && this.state === 'serve') { a.serveArmed = true; a.serveT = 9; } // 코치는 서브하지 않는다
      super.step(dt, input);
      // 코치가 공을 넘겨 준다(서브 대신)
      if (this.feeds && this.state === 'serve' && this.stateT >= (d.kind === 'volley' ? 0.3 : 0.5)) this.feed();
      if (d.kind === 'mtarget') {
        for (const t of d.targets) { t.x += t.vx * dt; if (Math.abs(t.x) > t.lim) { t.x = Math.sign(t.x) * t.lim; t.vx = -t.vx; } }
      } else if (d.kind === 'balloon') this.balloonStep();
      else if (d.kind === 'crate') this.crateStep();
      else if (d.kind === 'dash') this.dashStep(dt);
    }

    feed() {
      const d = this.drill, c = this.players[1];
      if (d.kind === 'volley') { this.feedVolley(); return; }
      const wall = d.kind === 'wall', calm = d.kind === 'balloon' || d.kind === 'crate';
      const k = wall ? clamp(d.score / WALL_N, 0, 1) : clamp(d.n / d.total, 0, 1); // 갈수록 넓고 빠르게
      // 풍선과 상자는 겨누는 연습이라 공이 가운데로 얌전하게 온다
      const wide = wall ? 2.0 : calm ? lerp(0.5, 1.1, k) : d.kind === 'mtarget' ? lerp(1.0, 2.4, k) : lerp(1.0, 3.1, k);
      const tx = (Math.random() * 2 - 1) * wide, ty = -lerp(7.4, 9.8, Math.random());
      const vh = wall ? lerp(14.5, 17, k) : calm ? lerp(13.5, 15.5, k) : lerp(13.5, 17.5, k);
      const S = MG.SHOTS.topspin;
      const p0 = { x: c.x, y: c.y - 0.5, z: 1.0 };
      const sol = MG.solveShot(p0, tx, ty, vh, C.G + S.spin, S.clear + 0.35, this.surf.netHalfW);
      this.applyHit(1, { x: p0.x, y: p0.y, z: p0.z, vx: sol.vx, vy: sol.vy, vz: sol.vz, spinA: S.spin, shot: 'topspin', isServe: false, boxSign: 1 },
        { kind: 'fh', charge: 0.3 }, false);
    }

    // 발리 연타: 내 앞을 가슴 높이로 지나가는 공. 넘길수록 빠르고 넓게 온다
    feedVolley() {
      const d = this.drill, c = this.players[1], me = this.players[0];
      const k = d.hits / VOLLEY_N, k1 = Math.min(k, 1);
      const mx = clamp(me.x + (Math.random() < 0.5 ? -1 : 1) * lerp(0.4, 1, Math.random()) * lerp(1.2, 3.1, k1), -3.4, 3.4);
      const vh = lerp(14, 22, k1) + 3 * Math.max(0, k - 1);
      const p0 = { x: c.x, y: c.y - 0.5, z: 1.15 }, g = C.G + 1.5;
      let lo = -11, hi = -4.2, sol = null;
      for (let i = 0; i < 8; i++) {
        const ty = (lo + hi) / 2;
        const tx = p0.x + (mx - p0.x) * (ty - p0.y) / (me.y - p0.y);
        sol = MG.solveShot(p0, tx, ty, vh, g, 0.45, this.surf.netHalfW);
        const t = (me.y - p0.y) / sol.vy;
        if (p0.z + sol.vz * t - 0.5 * g * t * t > 1.2) lo = ty; else hi = ty; // 너무 높으면 더 짧게
      }
      this.applyHit(1, { x: p0.x, y: p0.y, z: p0.z, vx: sol.vx, vy: sol.vy, vz: sol.vz, spinA: 1.5, shot: 'flat', isServe: false, boxSign: 1 },
        { kind: 'fh', charge: 0.3 }, false);
    }

    // 내가 친 공이 풍선을 지나가면 터진다(공은 그대로 날아가서 한 번에 둘도 터뜨릴 수 있다)
    balloonStep() {
      const d = this.drill, b = this.ball;
      if (this.state !== 'rally' || b.lastTeam !== 0 || b.bounces > 0) return;
      for (let i = d.balloons.length - 1; i >= 0; i--) {
        const o = d.balloons[i];
        if (Math.hypot(b.x - o.x, b.y - o.y, b.z - o.z) > o.r + 0.1) continue;
        d.balloons.splice(i, 1);
        const pts = Math.round(o.pts * (b.perf ? 1.5 : 1) * (1 + 0.1 * Math.min(d.combo, 10)) / 10) * 10;
        d.combo++; d.hits++; d.pop++;
        d.score += pts;
        super.emit('drill', { x: o.x, y: o.y, z: o.z, pts, kind: o.gold ? 'bull' : 'pop', col: o.col, combo: d.combo,
          text: o.gold ? '금빛 풍선!' : d.pop >= 2 ? '한 번에 둘!' : b.perf ? '퍼펙트 펑!' : '펑!' });
      }
    }

    // 내가 친 공이 상자에 닿으면 금이 가거나 부서지고, 공은 튕겨 나온다
    crateStep() {
      const d = this.drill, b = this.ball;
      if (this.state !== 'rally' || b.lastTeam !== 0 || b.dead || b.bounces > 1) return;
      if (b.y > CR.y + CR.d + 0.8) { this.endPoint(0, 'past'); return; } // 상자를 지나쳤다
      for (const c of d.crates) {
        if (c.hp <= 0 || Math.abs(b.x - c.x) > CR.w + 0.1 || Math.abs(b.y - c.y) > CR.d + 0.12 || b.z > CR.h + 0.1) continue;
        const pow = d.shotV >= CR.pow, dmg = Math.min(c.hp, 1 + (b.perf ? 1 : 0) + (pow ? 1 : 0));
        c.hp -= dmg; c.hitT = this.time;
        const broke = c.hp <= 0, clear = broke && !d.crates.some(x => x.hp > 0);
        const pts = dmg * 50 + (broke ? 100 * c.max : 0) + (clear ? 100 + 200 * d.wave : 0); // 단단한 상자일수록, 뒤의 물결일수록 크다
        d.score += pts; d.hits++; if (broke) d.got++;
        b.vy = -Math.abs(b.vy) * 0.22; b.vx *= 0.3; b.vz = Math.max(b.vz, 2.2); b.dead = true;
        super.emit('drill', { x: c.x, y: c.y, z: CR.h, pts, kind: broke ? 'bull' : 'crack', combo: 0, clear,
          text: clear ? '모두 부쉈다!' : broke ? (b.perf && pow ? '퍼펙트 강타!' : '와장창!') : b.perf ? '퍼펙트! 금이 갔어요' : pow ? '강타! 금이 갔어요' : '금이 갔어요' });
        this.endPoint(0, 'crate');
        return;
      }
    }

    // 별 줍기: 공 없이 뛰어다닌다. 별은 저마다 남은 시간이 있고, 주우면 바로 새 별이 뜬다
    dashStep(dt) {
      const d = this.drill, me = this.players[0];
      this.ball.visible = false;
      if (this.state !== 'serve') return;
      d.left = Math.max(0, d.left - dt);
      const k = 1 - d.left / d.total;
      // 전력으로 뛰면 지친다(경기의 체력 규칙보다 조금 빠르게)
      const r = clamp(Math.hypot(me.vx, me.vy) / (me.maxSpeed * me.speedMul), 0, 1);
      if (r > 0.3) me.sta = Math.max(0, me.sta - 0.085 * r * r * dt / me.mod.sta); else me.sta = Math.min(1, me.sta + 0.12 * dt);
      for (let i = d.stars.length - 1; i >= 0; i--) {
        const s = d.stars[i];
        s.t += dt;
        if (Math.hypot(me.x - s.x, me.y - s.y) <= STAR_R) {
          d.stars.splice(i, 1);
          const pts = Math.round((s.gold ? 250 : 100) * (1 + 0.1 * Math.min(d.combo, 10)) / 10) * 10;
          d.combo++; d.hits++; d.score += pts;
          super.emit('drill', { x: s.x, y: s.y, z: 0.6, pts, kind: s.gold ? 'bull' : 'star', combo: d.combo, text: '' });
        } else if (s.t >= s.life) {
          d.stars.splice(i, 1);
          d.combo = 0;
          super.emit('drillGone', { x: s.x, y: s.y });
        }
      }
      const want = k < 0.3 ? 1 : k < 0.7 ? 2 : 3;
      while (d.left > 0.6 && d.stars.length < want) {
        // 너무 가깝지도 멀지도 않은 자리에, 달려가면 닿을 만큼의 시간을 준다
        let x = 0, y = 0, dist = 0;
        for (let i = 0; i < 12; i++) {
          x = (Math.random() * 2 - 1) * 3.9; y = -lerp(1.8, 12.4, Math.random());
          dist = Math.hypot(x - me.x, y - me.y);
          if (dist >= 3 && dist <= 8.5 && !d.stars.some(s => Math.hypot(s.x - x, s.y - y) < 2.5)) break;
        }
        const gold = k >= 0.25 && Math.random() < 0.18;
        d.stars.push({ x, y, t: 0, gold, life: dist / (me.maxSpeed * 0.85) + lerp(1.0, 0.55, k) + 0.75 * d.stars.length - (gold ? 0.2 : 0) });
      }
      const sec = Math.ceil(d.left);
      if (sec !== d.sec) { d.sec = sec; super.emit('drillTick', { sec }); }
      if (d.left <= 0) {
        this.score.winner = 0;
        this.state = 'point'; this.stateT = 0; this.pointDur = 1.5;
        super.emit('drillBall', { w: 0, reason: 'time', over: true, miss: false });
      }
    }

    cleanShot() { return 0; } // 연습에는 느린 화면이 없다

    emit(type, data) {
      super.emit(type, data);
      const d = this.drill;
      if (!d) return;
      if (type === 'bounce' && data.n === 1) { d.bx = data.x; d.by = data.y; }
      else if (type === 'hit' && data.p === 0) d.shotV = data.speed;
      else if (type === 'land' && data.p === 0) this.myLand(data);
    }

    // 내가 친 공이 떨어졌다: 과녁 점수를 매긴다
    myLand(e) {
      const d = this.drill, b = this.ball;
      if (d.landed) return;
      d.landed = true;
      const say = (pts, text, kind) => super.emit('drill', { x: d.bx, y: d.by, pts, text, kind, combo: d.combo });
      if (d.kind === 'wall' || d.kind === 'volley') {
        if (!e.in) return;
        const two = d.kind === 'volley' && b.perf; // 발리 연타: 퍼펙트로 넘기면 2점
        d.score += two ? 2 : 1; d.hits++;
        super.emit('drillHit', { x: d.bx, y: d.by, n: d.score, two });
        if (d.kind === 'wall') { d.landed = false; this.ramp(); }
        else this.endPoint(0, 'in'); // 발리 연타: 넣었으면 곧바로 다음 공
        return;
      }
      if (d.kind === 'crate') return;                               // 상자는 떨어진 자리를 따지지 않는다
      if (d.kind === 'balloon') { if (e.in) this.endPoint(0, 'in'); return; }
      if (!e.in || (d.kind === 'serve' && e.let)) { if (!e.let) d.combo = 0; return; }
      let best = null, bd = 9;
      d.targets.forEach((t, i) => {
        const dist = Math.hypot(d.bx - t.x, d.by - t.y) / t.r;
        if (dist <= 1 && dist < bd && (d.active < 0 || d.active === i)) { bd = dist; best = t; }
      });
      if (!best) {
        d.combo = 0;
        const pts = d.kind === 'serve' ? 60 : 20;
        d.score += pts;
        say(pts, d.kind === 'serve' ? '박스 안' : '코트 안', 'in');
        this.endPoint(0, 'in');
        return;
      }
      const bull = bd <= 0.42;
      // 서브는 토스 타이밍(q), 스트로크는 타이밍 판정이 점수를 키운다
      const q = this.lastServeQ;
      const mul = d.kind === 'serve' ? (0.4 + 0.6 * q * q) * (SERVE_MUL[b.shot] || 1) : (b.perf ? 1.5 : 1);
      const pts = Math.round(best.pts * mul * (bull ? 1.5 : 1) * (1 + (d.kind === 'serve' ? 0.05 : 0.1) * Math.min(d.combo, 10)) / 10) * 10;
      d.combo++; d.hits++;
      d.score += pts;
      best.hitT = this.time;
      say(pts, bull ? '정중앙!' : (b.perf || (d.kind === 'serve' && this.lastServeQ > 0.85) ? '퍼펙트 명중!' : '명중!'), bull ? 'bull' : 'hit');
      this.endPoint(0, 'in'); // 두 번째 바운드를 기다리지 않고 다음 공으로
    }

    // 공 하나가 끝났다. 점수판은 건드리지 않는다
    endPoint(w, reason) {
      const d = this.drill, life = this.byLife;
      if (d.kind === 'volley' && this.ball.lastTeam === 1) w = 1; // 발리 연타: 건드리지 못한 공은 어디에 떨어지든 놓친 공
      this.maxRally = Math.max(this.maxRally, this.rally);
      if (life) { if (w === 1) d.lives--; }
      else {
        d.n++;
        if (w === 1 || (d.kind === 'balloon' && !d.pop)) d.combo = 0; // 풍선: 하나도 못 터뜨린 공이면 연속이 끊긴다
        d.pop = 0;
      }
      const over = life ? d.lives <= 0 : d.n >= d.total;
      if (over) this.score.winner = 0;
      this.state = 'point'; this.stateT = 0; this.pending = null;
      this.pointDur = over ? 1.5 : life && w === 1 ? 1.5 : d.kind === 'volley' ? 0.3 : d.kind === 'crate' ? 0.7 : 0.85;
      this.cheerW = -1;
      for (const p of this.players) { p.charging = false; p.charge = 0; p.buffer = 0; }
      super.emit('drillBall', { w, reason, over, miss: w === 1 });
    }

    // 서브 과녁: 폴트는 그 공이 0점으로 끝난다(세컨드 서브 없음)
    fault(reason) {
      this.drill.combo = 0;
      super.emit('drillFault', { reason });
      this.endPoint(1, 'fault');
    }
  }
  MG.Drill = Drill;
  Drill.LIST = LIST;
  Drill.info = info;
  Drill.starsOf = starsOf;
  Drill.CR = CR;

  // 별 셋이면 업적
  MG.Meta.addAch([
    { id: 'd1', name: '과녁 명사수', desc: `연습장 '과녁 맞히기'에서 ${LIST[0].star[2]}점 넘기기`, get: (s, x) => x.d.target || 0, goal: LIST[0].star[2], item: 'wings' },
    { id: 'd2', name: '서브 명인', desc: `연습장 '서브 과녁'에서 ${LIST[1].star[2]}점 넘기기`, get: (s, x) => x.d.serve || 0, goal: LIST[1].star[2], title: 1 },
    { id: 'd3', name: '랠리 장인', desc: `연습장 '랠리 버티기'에서 ${LIST[2].star[2]}타 넘기기`, get: (s, x) => x.d.wall || 0, goal: LIST[2].star[2], title: 1 },
    { id: 'd4', name: '놀이의 달인', desc: '별빛 투어의 미니게임 다섯 가지에서 모두 별 셋 받기', title: 1, goal: 5,
      get: (s, x) => LIST.filter(d => d.tour && (x.d[d.id] || 0) >= d.star[2]).length },
  ]);

  // ───────── 화면 ─────────
  let X = null, $ = null, el = null, A = null;
  const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const starText = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  // 별빛 투어에서 만난 미니게임만 연습장에 나온다(한 번이라도 기록이 있으면 만난 것으로 친다)
  const known = d => !d.tour || MG.Meta.drillBest(d.id) > 0 || !!(MG.Tour && MG.Tour.knows(d.id));

  function open() {
    const body = $('#drill-body');
    body.textContent = '';
    body.append(el('p', { class: 'lead', text: '타이밍과 코스를 연습해요. 별을 따면 스토리 코인도 받아요.' }));
    for (const d of LIST) {
      if (!known(d)) {
        body.append(el('div', { class: 'drill-card lock' }, [
          el('div', null, [el('b', { text: '???' }), el('p', { text: '스토리 시즌 2 · 별빛 투어에서 만나면 열려요.' })]),
          el('span', { class: 'lead', text: '잠김' }),
        ]));
        continue;
      }
      const best = MG.Meta.drillBest(d.id), st = starsOf(d.id, best);
      const go = el('button', { type: 'button', class: 'btn primary', text: '시작' });
      go.addEventListener('click', () => { A.click(); start(d.id); });
      body.append(el('div', { class: 'drill-card' }, [
        el('div', null, [
          el('b', { text: d.name }),
          el('span', { class: 'stars s' + st, text: starText(st), 'aria-label': `별 ${st}개` }),
          el('p', { text: d.desc }),
          el('small', { text: (best ? `최고 ${fmt(best)}${d.unit}` : '아직 기록이 없어요') + ` · 별 ${d.star.map(fmt).join(' / ')}${d.unit}` }),
        ]),
        go,
      ]));
    }
    X.showScreen('s-drill');
    body.scrollTop = 0;
  }

  /* 미니게임을 시작한다. o: { short, tour(투어에서 부른 판: 결과와 그만두기를 tour.js 가 맡는다), me(내 캐릭터), surface, sub } */
  function start(kind, o) {
    o = o || {};
    const I = info(kind);
    const coach = MG.STORY.npcChar({ id: 'co', st: [3.6, 3.2, 5], style: 'steady' });
    const short = !!o.short && !!I.short;
    X.startMatch({
      mode: 'drill', drill: I.id, short, tourRun: o.tour || null,
      chars: [o.me || X.myLook(), coach], ctrl: ['human', I.id === 'wall' ? 'ai' : 'coach'], aiLevel: [0, 0.6],
      surface: o.surface || 'hard', format: 'short', firstServer: 0,
      intro: { main: I.name, sub: o.sub || I.sub + (I.total && I.id !== 'dash' && !/\d개/.test(I.sub) ? ` · ${short ? I.short.total : I.total}개` : I.id === 'dash' ? ` · ${short ? I.short.total : I.total}초` : '') },
    });
  }

  // 왼쪽 위 기록판
  function board(m, box) {
    const d = m.drill, I = info(d.kind);
    box.textContent = '';
    const done = m.state === 'point' || m.state === 'over';
    const left = d.lives0 ? '♥'.repeat(Math.max(0, d.lives)) + '♡'.repeat(d.lives0 - Math.max(0, d.lives))
      : d.kind === 'dash' ? `${Math.ceil(d.left)}초` : `공 ${Math.min(d.n + (done ? 0 : 1), d.total)}/${d.total}`;
    const sub = d.kind === 'crate' ? `${Math.max(1, d.wave)}번째 상자` : !d.lives0 && d.combo >= 2 ? `연속 ${d.combo}` : '기록';
    box.append(el('div', { class: 'sb-row drill' }, [
      el('span', { class: 'tag', style: `background:${MG.OUTFITS[0]}` }),
      el('span', { class: 'nm', text: I.name }),
      el('span', { class: 'dl' + (d.lives0 ? ' hearts' : ''), text: left }),
    ]), el('div', { class: 'sb-row drill' }, [
      el('span', { class: 'tag', style: 'background:var(--butter)' }),
      el('span', { class: 'nm', text: sub }),
      el('span', { class: 'pt', text: fmt(d.score) + I.unit }),
    ]));
  }

  const ROUND_TIP = ['', '과녁이 바뀌었어요 · 양쪽 코너!', '과녁이 바뀌었어요 · 짧은 각과 깊은 공!', '마지막 과녁 · 좁은 코너와 드롭샷!'];
  const MROUND_TIP = ['', '과녁이 둘로 늘었어요!', '과녁이 빨라졌어요!', '마지막 · 작고 빠른 과녁과 드롭샷 과녁!'];
  // 공을 새로 줄 때마다: 기록판을 고치고, 필요한 안내를 띄운다. btn: '샷 버튼을' 같은 조작 이름
  function setup(m, btn) {
    const d = m.drill, key = btn === 'Z 키를';
    board(m, $('#board'));
    const first = d.n === 0 && d.score === 0;
    switch (d.kind) {
      case 'target':
        if (d.n === 0) X.hint(`${btn} 누르는 동안 방향으로 과녁을 겨누고, 고리가 겹치는 순간 떼세요!`, 5000);
        else if (d.n % 5 === 0 && d.tip !== d.n) { d.tip = d.n; X.hint(ROUND_TIP[Math.min(3, d.n / 5)], 2600); }
        break;
      case 'mtarget':
        if (d.n === 0) X.hint('공이 날아가는 동안에도 과녁은 움직여요. 과녁이 갈 자리를 노리세요!', 5000);
        else if (d.n % 4 === 0 && d.tip !== d.n) { d.tip = d.n; X.hint(MROUND_TIP[Math.min(3, d.n / 4)], 2600); }
        break;
      case 'serve':
        if (d.n === 0) X.hint('토스한 뒤 방향으로 빛나는 과녁을 겨누고, 공이 가장 높을 때 치세요!', 5000);
        break;
      case 'balloon':
        if (first) X.hint('겨누는 점선이 풍선 줄 밑을 지나가게 맞춰요. 낮은 풍선은 탑스핀이나 플랫으로!', 5500);
        else if (!d.tip && d.balloons.some(b => b.sky)) { d.tip = 1; X.hint(`하늘 높이 뜬 풍선은 로브(${key ? 'V 키' : '위로 길게 밀기'})로 터뜨려요!`, 4200); }
        break;
      case 'crate':
        if (first) X.hint('상자가 있는 쪽을 겨눠 깊게 치세요. 퍼펙트 타이밍과 힘을 모은 강타는 더 크게 부서져요!', 5500);
        else if (d.wave >= 2 && d.tip !== d.wave && d.crates.every(c => c.hp === c.max)) { d.tip = d.wave; X.hint(d.wave === 2 ? '더 단단한 상자예요 · 두 번 맞히거나 퍼펙트로!' : '쇠테 두른 상자 · 퍼펙트 강타면 한 번에!', 2800); }
        break;
      case 'dash':
        X.hint('별이 사라지기 전에 달려가서 주워요! 놓치지 않고 이어 주우면 점수가 커져요', 4500);
        break;
      case 'volley':
        if (d.score === 0 && d.lives === d.lives0) X.hint(`${btn} 누르고 있다가 공이 올 때 떼세요. 넘기면 1점, 퍼펙트면 2점!`, 4500);
        break;
      default:
        if (d.score === 0 && d.lives === d.lives0) X.hint('코트 안에만 넣으면 1타! 무리하지 말고 오래 버텨요', 4500);
    }
  }

  // 경기 중의 사건. 처리했으면 true
  function onEvent(e, m, r) {
    const d = m.drill;
    switch (e.type) {
      case 'drill': {
        const gold = e.kind === 'bull';
        const air = e.z != null; // 풍선·상자·별: 떠 있는 자리에서 글자가 나온다
        const at = air ? { x: e.x, y: e.y, h: e.z + 0.5 } : { x: e.x, y: e.y, low: true };
        r.addLabel(at, `+${e.pts}`, e.kind === 'in' ? '#FFFFFF' : gold ? '#FFD23F' : '#B8FF5C', e.kind === 'in' ? 0.8 : 1.1);
        if (air) {
          const col = e.kind === 'pop' ? e.col : e.kind === 'crack' ? '#D9B27C' : e.kind === 'star' ? '#FFE45C' : '#FFD23F';
          r.addBurst(e.x, e.y, e.z, col, gold ? 16 : 10, gold ? 5 : 3.5);
          r.addStar(e.x, e.y, e.z, gold ? '#FFD23F' : '#FFFFFF', gold ? 0.9 : 0.6);
          if (d.kind === 'crate') { r.shake = Math.max(r.shake, gold ? 0.16 : 0.07); if (gold) r.addBurst(e.x, e.y, 0.5, '#A8793F', 14, 4.5); }
          if (d.kind === 'balloon') A.pop(gold); else if (d.kind === 'dash') A.coin(); else A.crack(gold);
          if (gold && d.kind !== 'dash') A.cheer(false);
          if (e.text) X.hint(`${e.text}${e.combo >= 2 ? ` · 연속 ${e.combo}` : ''}`, 900);
          return true;
        }
        if (e.kind !== 'in') { r.addRing(e.x, e.y, gold ? '#FFD23F' : '#FFFFFF', 1.4); r.addBurst(e.x, e.y, 0.2, gold ? '#FFD23F' : '#FFFFFF', gold ? 14 : 8, 3); A.perfect(); if (gold) A.cheer(false); }
        X.hint(e.kind === 'in' ? e.text : `${e.text}${e.combo >= 2 ? ` · 연속 ${e.combo}` : ''}`, 900);
        return true;
      }
      case 'drillHit':
        if (d.kind === 'volley') r.addLabel({ x: e.x, y: e.y, low: true }, e.two ? '+2' : '+1', e.two ? '#FFD23F' : '#FFFFFF', e.two ? 1.1 : 0.8);
        else if (e.n % 10 === 0) { r.addLabel({ x: e.x, y: e.y, low: true }, `${e.n}타!`, '#FFD23F', 1.1); A.perfect(); }
        return true;
      case 'drillGone': r.addRing(e.x, e.y, '#FF9DB4', 0.9); return true;
      case 'drillTick': if (e.sec <= 5 && e.sec > 0) A.select(); return true;
      case 'drillFault': A.fault(); X.hint(e.reason === 'net' ? '폴트 · 네트에 걸렸어요' : '폴트 · 박스를 벗어났어요', 1000); return true;
      case 'drillBall':
        if (e.miss && e.reason !== 'fault') {
          const life = d.lives0 > 0;
          const why = e.reason === 'out' ? '아웃' : e.reason === 'net' ? '네트에 걸렸어요' : '놓쳤어요';
          if (e.reason === 'out') A.out();
          if (life && !e.over) A.jingle('lose');
          if (!e.over) X.hint(life ? `${why} · 남은 기회 ${d.lives}번` : why, life ? 1300 : 900);
        }
        if (e.over) { A.jingle('set'); X.callout(X.app.cfg && X.app.cfg.tourRun ? '끝!' : '연습 끝!', `${fmt(d.score)}${info(d.kind).unit}`, '', 1400); }
        return true;
    }
    return false;
  }

  // 결과 화면에 적는 한 줄들
  function resultLines(m) {
    const d = m.drill, a = [];
    if (d.kind === 'wall' || d.kind === 'volley') a.push(d.kind === 'wall' ? `가장 긴 랠리 ${m.maxRally}타` : `넘긴 공 ${d.hits}개`);
    else if (d.kind === 'balloon') a.push(`터뜨린 풍선 ${d.hits}개`);
    else if (d.kind === 'crate') a.push(`부순 상자 ${d.got}개`);
    else if (d.kind === 'dash') a.push(`주운 별 ${d.hits}개`);
    else a.push(`과녁 명중 ${d.hits}/${d.total}`);
    if (d.kind !== 'serve' && d.kind !== 'dash') a.push(`퍼펙트 ${m.stats[0].perf}번`);
    return a;
  }

  let last = null;
  function onResult(m) {
    const d = m.drill, I = info(d.kind), score = d.score;
    const run = X.app.cfg && X.app.cfg.tourRun;
    if (run && MG.Tour) { // 투어의 훈련·스테이지: 기록만 남기고 결과는 투어가 보여 준다
      if (!d.short) MG.Meta.drillScore(d.kind, score);
      MG.Meta.finish(m, 0, { mode: 'drill', format: 'short' });
      MG.Tour.onDrill(m, run, resultLines(m));
      return;
    }
    const before = MG.Meta.drillBest(d.kind), was = starsOf(d.kind, before);
    const isBest = MG.Meta.drillScore(d.kind, score);
    const st = starsOf(d.kind, score);
    // 코인: 점수만큼 조금, 처음 딴 별마다 넉넉히(스토리 저장 칸이 있을 때)
    const rate = 30 / I.star[2];
    const coin = Math.min(30, Math.round(score * rate)) + Math.max(0, st - was) * 60;
    const paid = coin > 0 && MG.Story.addCoin(coin);
    last = d.kind;
    const box = $('#drill-end');
    box.textContent = '';
    const again = el('button', { type: 'button', class: 'btn primary', text: '다시 하기' });
    const menu = el('button', { type: 'button', class: 'btn ghost', text: '연습장으로' });
    again.addEventListener('click', () => { A.click(); start(last); });
    menu.addEventListener('click', () => { A.click(); X.toAttract(); open(); });
    box.append(...[
      el('h2', { class: 'result-title', text: I.name }),
      el('div', { class: 'result-score', text: fmt(score) + I.unit }),
      el('div', { class: 'stars big s' + st, text: starText(st), 'aria-label': `별 ${st}개` }),
      el('p', { class: 'lead', text: (isBest && score > 0 ? '새 최고 기록! · ' : `최고 ${fmt(Math.max(before, score))}${I.unit} · `) + resultLines(m).join(' · ') }),
      el('p', { class: 'lead', text: st < 3 ? `다음 별까지 ${fmt(I.star[st] - score)}${I.unit}` : '별 셋을 모두 모았어요!' }),
      paid ? el('p', { class: 'coin-line', text: `스토리 코인 +${coin} · ${MG.Story.who()}` }) : null,
      el('div', { class: 'row-btns' }, [again, menu]),
    ].filter(Boolean));
    A.jingle(st > was || isBest ? 'match' : 'game');
    if (paid) X.later(() => A.coin(), 700);
    X.showScreen('s-drill-end');
    const got = MG.Meta.finish(m, 0, { mode: 'drill', format: 'short' });
    const more = MG.Meta.check();
    const all = got.concat(more.filter(a => !got.includes(a)));
    if (all.length) X.later(() => MG.Meta.toast(all), 900);
  }

  MG.DrillUI = {
    init(api) {
      X = api; $ = api.$; el = api.el; A = api.A;
      $('#drill-back').addEventListener('click', () => { A.click(); X.showScreen('s-title'); });
    },
    open, start, board, setup, onEvent, onResult, fmt, starText,
    // 경기를 그만둘 때: 투어에서 부른 판이면 투어로, 아니면 연습장으로
    quit() {
      const run = X.app.cfg && X.app.cfg.tourRun;
      X.toAttract();
      if (run && MG.Tour) MG.Tour.quit(run); else open();
    },
    again() { if (last) start(last); },
  };
})(window);
