/* 정식 테니스 점수 규칙: 15-30-40, 듀스/어드밴티지, 게임, 세트, 타이브레이크 */
(function (root) {
  'use strict';
  const MG = root.MG;
  const POINT_TEXT = ['0', '15', '30', '40'];

  class Score {
    constructor(formatKey, firstServer) {
      const f = MG.FORMATS[formatKey] || MG.FORMATS.short;
      this.format = f.key;
      this.gamesToWin = f.games;
      this.setsToWin = f.sets;
      this.points = [0, 0];
      this.games = [0, 0];
      this.sets = [];            // 끝난 세트: {g:[a,b], tb:null|패자 타이브레이크 점수}
      this.setsWon = [0, 0];
      this.gameServer = firstServer | 0; // 이번 게임(또는 타이브레이크 첫 포인트)의 서버
      this.turn = 0;             // 지금까지 끝난 게임 수(복식 서브 순서 계산용)
      this.tiebreak = false;
      this.serveNum = 1;         // 1: 퍼스트, 2: 세컨드
      this.winner = -1;
    }

    get server() {
      if (!this.tiebreak) return this.gameServer;
      const n = this.points[0] + this.points[1];
      return Math.floor((n + 1) / 2) % 2 === 0 ? this.gameServer : 1 - this.gameServer;
    }

    // 복식: 서브 차례가 팀의 두 번째 선수인가(0|1). 순서는 A1 → B1 → A2 → B2.
    get serverHigh() {
      const n = this.points[0] + this.points[1];
      const t = this.turn + (this.tiebreak ? Math.floor((n + 1) / 2) : 0);
      return Math.floor(t / 2) % 2;
    }

    // 듀스 코트(오른쪽) / 애드 코트(왼쪽)
    get side() {
      return (this.points[0] + this.points[1]) % 2 === 0 ? 'deuce' : 'ad';
    }

    isDeuce() {
      return !this.tiebreak && this.points[0] >= 3 && this.points[0] === this.points[1];
    }

    advantage() {
      if (this.tiebreak) return -1;
      const p = this.points;
      if (p[0] >= 3 && p[1] >= 3 && p[0] !== p[1]) return p[0] > p[1] ? 0 : 1;
      return -1;
    }

    pointText(i) {
      const p = this.points;
      if (this.tiebreak) return String(p[i]);
      if (p[0] >= 3 && p[1] >= 3) {
        if (p[0] === p[1]) return '40';
        return p[i] > p[1 - i] ? 'AD' : '40';
      }
      return POINT_TEXT[Math.min(p[i], 3)];
    }

    // 포인트 획득. 발생한 사건 목록을 돌려준다.
    award(w) {
      if (this.winner >= 0) return [];
      const l = 1 - w;
      this.serveNum = 1;
      this.points[w]++;
      const p = this.points;
      let gameWon = false;
      if (this.tiebreak) gameWon = p[w] >= 7 && p[w] - p[l] >= 2;
      else gameWon = p[w] >= 4 && p[w] - p[l] >= 2;
      if (!gameWon) return [{ type: 'point', winner: w }];

      const ev = [{ type: 'game', winner: w }];
      const wasTB = this.tiebreak;
      const tbLoser = wasTB ? Math.min(p[0], p[1]) : null;
      this.games[w]++;
      this.points = [0, 0];
      this.tiebreak = false;
      this.gameServer = 1 - this.gameServer;
      this.turn++;
      const g = this.games;
      const setWon = wasTB || (g[w] >= this.gamesToWin && g[w] - g[l] >= 2);
      if (setWon) {
        this.sets.push({ g: g.slice(), tb: tbLoser });
        this.setsWon[w]++;
        this.games = [0, 0];
        ev.push({ type: 'set', winner: w });
        if (this.setsWon[w] >= this.setsToWin) {
          this.winner = w;
          ev.push({ type: 'match', winner: w });
        }
      } else if (g[0] === this.gamesToWin && g[1] === this.gamesToWin) {
        this.tiebreak = true;
        ev.push({ type: 'tiebreak' });
      }
      return ev;
    }

    // 다음 포인트에 걸린 것: 'match' | 'set' | 'break' | null (+ 누구에게 기회인지)
    stakes() {
      let best = null;
      const rank = { match: 3, set: 2, break: 1 };
      for (let i = 0; i < 2; i++) {
        const c = this.clone();
        const srv = this.server;
        const ev = c.award(i);
        let kind = null;
        if (ev.some(e => e.type === 'match')) kind = 'match';
        else if (ev.some(e => e.type === 'set')) kind = 'set';
        else if (ev.some(e => e.type === 'game') && !this.tiebreak && srv !== i) kind = 'break';
        if (kind && (!best || rank[kind] > rank[best.kind])) best = { kind, player: i };
      }
      return best;
    }

    clone() {
      const c = new Score(this.format, 0);
      c.load(this.serialize());
      return c;
    }

    serialize() {
      return {
        f: this.format, p: this.points.slice(), g: this.games.slice(),
        s: this.sets.map(s => ({ g: s.g.slice(), tb: s.tb })), sw: this.setsWon.slice(),
        gs: this.gameServer, tb: this.tiebreak, sn: this.serveNum, w: this.winner, tn: this.turn,
      };
    }

    load(d) {
      const f = MG.FORMATS[d.f] || MG.FORMATS.short;
      this.format = f.key; this.gamesToWin = f.games; this.setsToWin = f.sets;
      this.points = d.p.slice(); this.games = d.g.slice();
      this.sets = d.s.map(s => ({ g: s.g.slice(), tb: s.tb }));
      this.setsWon = d.sw.slice(); this.gameServer = d.gs; this.tiebreak = d.tb;
      this.serveNum = d.sn; this.winner = d.w; this.turn = d.tn | 0;
      return this;
    }

    // 상대 시점의 점수판으로 뒤집기 (온라인 대전용)
    static flip(d) {
      const sw = a => [a[1], a[0]];
      return {
        f: d.f, p: sw(d.p), g: sw(d.g),
        s: d.s.map(s => ({ g: sw(s.g), tb: s.tb })), sw: sw(d.sw),
        gs: 1 - d.gs, tb: d.tb, sn: d.sn, w: d.w < 0 ? -1 : 1 - d.w, tn: d.tn | 0,
      };
    }
  }

  MG.Score = Score;
})(typeof window !== 'undefined' ? window : globalThis);
