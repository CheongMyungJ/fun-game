// 도깨비 씨름: 상대가 힘을 쓰는 때에 맞춰 그 힘이 가는 쪽으로 흘린다. 같은 씨앗과 같은 손놀림이면 어디서 셈해도 결과가 같아서,
// 화면은 바로 보여 주고 서버는 손놀림([때, 손])만 받아 처음부터 다시 셈한다. 때는 모두 밀리초 정수
import { mulberry32 } from '../noise.js';

// 손: 0 왼쪽 1 오른쪽 2 위 3 아래 4 버티기(톡) 5 왼다리 6 오른다리
export const HOLDS = ['밀기', '당기기', '들기', '누르기', '고함'];
export const PERFECT = 95, GOOD = 215, LIMIT = 75000;
export const FOES = [
  { id: 'kko', name: '꼬마 도깨비', hp: 100, wind: [1080, 860], gap: [640, 460], hit: 20, feint: 0, roar: 0, leg: 2300, arrow: 1, need: 0,
    tip: '힘을 거스르지 말고, 힘이 가는 쪽으로 같이 밀어요.', brag: ['나 밥 세 그릇 먹었다!', '흥, 간지럽다!'] },
  { id: 'teol', name: '털보 도깨비', hp: 150, wind: [900, 700], gap: [540, 360], hit: 25, feint: 0.2, roar: 0.14, leg: 1800, arrow: 1, need: 1,
    tip: '방향을 바꾸는 속임수를 씁니다. 고함을 지르면 톡 눌러 버티세요.', brag: ['내 털이 몇 가닥인지 아느냐!', '어림없다, 어림없어!'] },
  { id: 'kim', name: '김서방', hp: 195, wind: [780, 580], gap: [460, 280], hit: 30, feint: 0.32, roar: 0.16, leg: 1400, arrow: 0, need: 2, lie: 0.5,
    tip: '화살표가 보이지 않습니다. 몸짓을 보세요. 말은 절반이 거짓말입니다.', brag: ['이보게 김서방! …아니, 김서방은 나지.', '삼백 년 동안 진 적이 없네.'] },
  { id: 'hwang', name: '황소 장사', hp: 165, wind: [860, 660], gap: [500, 320], hit: 24, feint: 0.24, roar: 0.1, leg: 1700, arrow: 1, need: 0,      // 단오 잔치(festival.js)에서만
    tip: '힘을 주는 쪽으로 같이 밀고, 틈이 나면 왼다리를 거세요.', brag: ['황소도 내가 메쳤다!', '어이쿠, 제법인데!'] },
];
const PAR = [0, 9, 15], LEG = 30;

export class Bout {
  constructor(seed, rank) {
    this.rnd = mulberry32(seed >>> 0); this.d = FOES[rank]; this.rank = rank; this.t = 0; this.me = 100; this.hp = this.d.hp;
    this.st = 'gap'; this.next = 1500; this.n = 0; this.run = 0; this.fine = 0; this.miss = 0; this.over = 0; this.ev = []; this.tell = null; this.open = null;
  }
  _pick(not = -1) { let k; do k = Math.floor(this.rnd() * 4); while (k === not); return k; }
  _gap(t, more = 0) { const g = this.d.gap, u = Math.min(1, this.n / 14); this.st = 'gap'; this.tell = this.open = null; this.next = t + Math.round(g[0] + (g[1] - g[0]) * u + this.rnd() * 220) + more; }
  _end(win, why) { this.over = win ? 1 : -1; this.why = why; this.ev.push({ e: 'end', win, why, t: this.next }); }
  // 때가 된 일 하나
  _turn() {
    const t = this.next, d = this.d;
    if (t >= LIMIT) return this._end(false, 'time');
    if (this.st === 'gap') {
      const u = Math.min(1, this.n / 14), w = Math.round(d.wind[0] + (d.wind[1] - d.wind[0]) * u), roar = this.n > 2 && this.rnd() < d.roar, fe = !roar && this.n > 1 && this.rnd() < d.feint;
      const k = roar ? 4 : this._pick(this.tell?.k), to = fe ? this._pick(k) : k, lie = d.lie && !roar ? this.rnd() < d.lie : null, says = lie === null ? -1 : lie ? this._pick(to) : to;
      this.n++; this.st = 'tell';
      this.tell = { k, to, at: t + w + (fe ? 260 : 0), from: t, sw: fe ? t + Math.round(w * 0.5) : 0, spent: false };
      this.next = this.tell.sw || this.tell.at + GOOD;
      this.ev.push({ e: 'tell', k, at: this.tell.at, t, says });
    } else if (this.st === 'tell') {
      const T = this.tell;
      if (T.sw) { T.k = T.to; T.sw = 0; this.next = T.at + GOOD; this.ev.push({ e: 'feint', k: T.k, t }); return; }
      this._hurt(t, T.spent ? 'early' : 'late', 0);
    } else if (this.st === 'open') {
      if (this.open.fin) this.hp = Math.max(this.hp, Math.round(d.hp * 0.15));
      this.ev.push({ e: 'slip', t }); this._gap(t, 300);
    }
  }
  _hurt(t, why, more) {
    this.me -= this.d.hit + more; this.run = 0; this.miss++;
    this.ev.push({ e: 'hurt', why, k: this.tell.k, t, me: this.me });
    if (this.me <= 0) { this.me = 0; this.next = t; return this._end(false, 'down'); }
    this._gap(t, 420);
  }
  advance(t) { while (!this.over && this.next <= t) this._turn(); if (t > this.t) this.t = t; }
  // 손놀림 하나. 돌려주는 값: 2 딱 맞음, 1 맞음, 0 빗나감, -1 아무 일 없음
  input(t, k) {
    this.advance(t); if (this.over) return -1;
    if (this.st === 'open') {
      if (k !== 5 && k !== 6) return -1;
      const fin = this.open.fin;
      if (k === 5) {
        if (fin) { this.hp = 0; this.next = t; this.ev.push({ e: 'leg', ok: 1, fin, t }); this._end(true, 'throw'); return 2; }
        this.hp = Math.max(1, this.hp - LEG); this.ev.push({ e: 'leg', ok: 1, fin, t });
      } else { this.hp = fin ? Math.round(this.d.hp * 0.28) : Math.min(this.d.hp, this.hp + 14); this.ev.push({ e: 'leg', ok: 0, fin, t }); }
      this._gap(t, 760); return k === 5 ? 2 : 0;
    }
    const T = this.tell;
    if (this.st !== 'tell' || T.spent || k > 4) return -1;
    const off = t - T.at;
    if (off < -GOOD) { T.spent = true; this.ev.push({ e: 'early', t }); return 0; }      // 너무 이르면 이번 힘은 그대로 받는다
    if (k !== T.k) { this._hurt(t, 'wrong', 6); return 0; }
    const g = Math.abs(off) <= PERFECT ? 2 : 1;
    this.hp = Math.max(0, this.hp - PAR[g]); this.run += 1; if (g === 2) { this.fine++; this.me = Math.min(100, this.me + 4); }
    this.ev.push({ e: 'par', g, k, t, off, run: this.run });
    if (this.hp <= 0 || this.run >= 4) {
      const fin = this.hp <= 0; this.st = 'open'; this.run = 0; this.open = { fin, sw: this.rnd() < 0.5 ? 1 : 0, from: t, until: t + 380 + this.d.leg }; this.next = this.open.until; this.tell = null;
      this.ev.push({ e: 'open', fin, sw: this.open.sw, t, until: this.next });
    } else this._gap(t);
    return g;
  }
}

// 서버의 확인: 손놀림을 처음부터 다시 놓아 본다. 걸린 시간(ms)도 함께 돌려준다
export function replay(seed, rank, moves) {
  const b = new Bout(seed, rank); let last = 0;
  for (const [t, k] of moves) { if (t < last) return null; last = t; b.input(t, k); if (b.over) break; }
  if (!b.over) b.advance(LIMIT + 1);
  return b;
}
export const cleanMoves = (m, max, kmax, tmax) => Array.isArray(m) && m.length <= max && m.every((a) => Array.isArray(a) && a.length === 2 && Number.isInteger(a[0]) && a[0] >= 0 && a[0] <= tmax && Number.isInteger(a[1]) && a[1] >= 0 && a[1] <= kmax);
