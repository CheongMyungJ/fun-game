// 윷놀이: 말 두 동으로 겨룬다. 윷가락은 씨앗에서 나오고, 내가 고르는 것은 던지는 맵시와 옮길 말이다.
// 화면과 서버가 같은 판을 같은 손놀림으로 놓아 보므로 결과가 똑같다
import { mulberry32 } from '../noise.js';

export const THROWS = [{ n: 5, name: '모', more: 1 }, { n: 1, name: '도' }, { n: 2, name: '개' }, { n: 3, name: '걸' }, { n: 4, name: '윷', more: 1 }, { n: -1, name: '뒷도' }];
export const MALS = 2, HOME = 99, OUT = -1;
// 길: 바깥 0~19(0 은 참먹이, 5 모, 10 뒷모, 15 찌모), 5 에서 꺾으면 20 21 22(방) 23 24 → 15, 10 에서 꺾으면 25 26 22 27 28 → 0
const NEXT = { 19: 0, 20: 21, 21: 22, 23: 24, 24: 15, 25: 26, 26: 22, 27: 28, 28: 0 };
const PREV = { 0: 19, 20: 5, 21: 20, 22: 26, 23: 22, 24: 23, 25: 10, 26: 25, 27: 22, 28: 27 };
// 한 칸 앞. first: 그 자리에서 떠나는 첫걸음(모·뒷모·방에서는 지름길로 꺾는다), via: 바로 앞에 있던 자리(방을 지나칠 때 곧장 간다)
function ahead(at, first, via) {
  if (at === 5 && first) return 20; if (at === 10 && first) return 25;
  if (at === 22) return first ? 27 : via === 21 ? 23 : 27;
  if (at === 0) return HOME;
  return NEXT[at] ?? at + 1;
}
// 말이 거쳐 가는 자리들(마지막이 멈추는 자리). 새 말은 OUT 에서 0 을 거치지 않고 1 부터 센다
export function pathOf(at, n) {
  if (at === HOME) return null;
  if (n < 0) { if (at === OUT) return null; return [at === 1 ? 0 : PREV[at] ?? at - 1]; }
  const out = []; let q = at, via = null;
  for (let i = 0; i < n; i++) { const nx = q === OUT ? 1 : ahead(q, i === 0, via); via = q; q = nx; out.push(q); if (q === HOME) break; }
  return out;
}
// 자리의 그림 좌표(-1..1). 참먹이가 오른쪽 아래
export const SPOT_XY = (() => {
  const o = []; for (let i = 0; i < 5; i++) { o[i] = [1, 1 - i * 0.4]; o[5 + i] = [1 - i * 0.4, -1]; o[10 + i] = [-1, -1 + i * 0.4]; o[15 + i] = [-1 + i * 0.4, 1]; }
  o[20] = [0.66, -0.66]; o[21] = [0.33, -0.33]; o[22] = [0, 0]; o[23] = [-0.33, 0.33]; o[24] = [-0.66, 0.66]; o[25] = [-0.66, -0.66]; o[26] = [-0.33, -0.33]; o[27] = [0.33, 0.33]; o[28] = [0.66, 0.66]; return o;
})();
const TURNS = 80;
export class Yut {
  constructor(seed) { this.rnd = mulberry32(seed >>> 0); this.mal = [Array(MALS).fill(OUT), Array(MALS).fill(OUT)]; this.who = 0; this.th = null; this.over = 0; this.turn = 0; this.cuts = [0, 0]; this.log = []; }
  // 윷을 던진다. fine: 맵시 있게 던졌는가(윷가락이 조금 더 잘 엎어진다)
  toss(fine = false) {
    if (this.over || this.th) return null; const p = fine ? 0.66 : 0.58, s = [0, 1, 2, 3].map(() => (this.rnd() < p ? 1 : 0)), n = s[0] + s[1] + s[2] + s[3], back = n === 1 && s[3] === 1;      // 넷째 가락에 표시가 있다: 혼자 뒤집히면 뒷도
    this.th = { ...THROWS[back ? 5 : n], s, i: back ? 5 : n }; return this.th;
  }
  // 옮길 수 있는 말들. 같은 자리에 업힌 말은 하나로 본다
  moves(w = this.who) {
    if (!this.th) return []; const out = [], seen = new Set();
    this.mal[w].forEach((at, i) => { if (at === HOME || seen.has(at)) return; const path = pathOf(at, this.th.n); if (!path) return; seen.add(at); out.push({ i, at, path, to: path.at(-1), with: this.mal[w].filter((q) => q === at && at !== OUT).length || 1 }); });
    return out;
  }
  // 말 하나를 옮긴다(옮길 것이 없으면 i = -1). 잡으면 한 번 더 던진다
  move(i) {
    const w = this.who, T = this.th, m = this.moves().find((q) => q.i === i); if (!T) return null; let cut = 0;
    if (m) {
      const from = m.at; this.mal[w] = this.mal[w].map((q, j) => (j === i || (q === from && from !== OUT) ? m.to : q));
      if (m.to !== HOME) { cut = this.mal[1 - w].filter((q) => q === m.to).length; if (cut) { this.mal[1 - w] = this.mal[1 - w].map((q) => (q === m.to ? OUT : q)); this.cuts[w] += cut; } }
    }
    const more = !!T.more || cut > 0; this.th = null; if (this.mal[w].every((q) => q === HOME)) this.over = w === 0 ? 1 : -1; else if (!more) this.who = 1 - w; if (++this.turn >= TURNS && !this.over) this.over = this._lead() >= 0 ? 1 : -1;
    return { w, m, cut, more: more && !this.over };
  }
  _far(at) { if (at === HOME) return 24; if (at === OUT) return 0; if (at === 0) return 20; if (at < 5) return at; if (at < 10) return at; if (at < 15) return at; if (at < 20) return at; return { 20: 11, 21: 13, 22: 16, 23: 14, 24: 15, 25: 13, 26: 15, 27: 18, 28: 19 }[at]; }
  _lead() { const f = (w) => this.mal[w].reduce((a, q) => a + this._far(q), 0); return f(0) - f(1); }
  // 상대의 생각: 잡기 > 나기 > 업기 > 지름길 > 많이 온 말 달아나기. 가끔 한눈을 판다
  think() {
    const w = this.who, l = this.moves(); if (!l.length) return -1; const foe = this.mal[1 - w];
    const v = (m) => { const near = (at) => foe.some((q) => q >= 0 && q !== HOME && [1, 2, 3, 4, 5].some((n) => pathOf(q, n)?.at(-1) === at)); return (foe.includes(m.to) ? 40 + this._far(m.to) : 0) + (m.to === HOME ? 26 + m.with * 8 : 0) + (m.at !== OUT && this.mal[w].some((q, j) => j !== m.i && q === m.to) ? 14 : 0) + ([5, 10, 22].includes(m.to) ? 9 : 0) + (m.at >= 0 && near(m.at) ? this._far(m.at) * 0.7 : 0) - (m.to !== HOME && near(m.to) ? this._far(m.to) * 0.45 : 0) + this._far(m.at) * 0.12 + this.rnd() * 9; };
    return l.map((m) => [v(m), m.i]).sort((a, b) => b[0] - a[0])[0][1];
  }
  // 상대의 차례 하나
  foe() { const th = this.toss(false), i = this.think(), r = this.move(i); return { th, i, r }; }
  pts() { const left = this.mal[1].filter((q) => q === HOME).length; return this.over === 1 ? 72 + (left ? 0 : 16) + Math.min(12, this.cuts[0] * 4) : Math.min(48, 14 + this.mal[0].filter((q) => q === HOME).length * 18 + this.cuts[0] * 5); }
}
// 손놀림: [맵시(0·1), 말(0·1, 옮길 것이 없으면 9)] 를 내 차례마다. 끝까지 두지 않았으면 null
export function replayYut(seed, moves) {
  const y = new Yut(seed); let k = 0;
  while (!y.over) {
    if (y.who === 1) { y.foe(); continue; }
    const m = moves[k++]; if (!m) return null; y.toss(m[0] === 1); const l = y.moves(); if (l.length ? !l.some((q) => q.i === m[1]) : m[1] !== 9) return null; y.move(l.length ? m[1] : -1);
  }
  return k === moves.length ? { pts: y.pts(), win: y.over === 1, turns: y.turn, y } : null;
}
