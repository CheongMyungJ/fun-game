// 도깨비 장단: 장구의 왼편(쿵)과 오른편(덕)을 가락에 맞춰 친다. 덩은 양편을 함께. 셈은 씨름과 마찬가지로 씨앗과 손놀림만으로 정해진다
import { mulberry32 } from '../noise.js';

export const FINE = 60, NEAR = 125, LEAD = 2600;      // LEAD: 첫 박이 오기까지(그 사이 도깨비가 넉 박을 세어 준다)
// D 덩 K 쿵 T 덕 . 쉼. 앞의 것이 기본 가락이고, 뒤는 사이사이 끼는 변주
export const SONGS = [
  { id: 'gut', name: '굿거리', mood: '느긋하게 어깨춤', slot: 250, bars: 10, beat: 3, need: 0.55, pats: ['D.TK..K.TK..', 'D.TK.TK.TK..', 'D..K.TK..K.T', 'D.TK..K.TKTT'] },
  { id: 'jajin', name: '자진모리', mood: '발이 저절로 들썩', slot: 172, bars: 16, beat: 3, need: 0.65, pats: ['D..K..K.TK..', 'D.TK..K.TK..', 'D..K.TK.TK..', 'D.TK.TK.TK.T'] },
  { id: 'hwi', name: '휘모리', mood: '숨 돌릴 틈도 없이', slot: 168, bars: 23, beat: 4, need: 0.72, pats: ['D.TTKTK.', 'D.T.KTK.', 'D.TTK.K.', 'D.TTKTKT'] },
  { id: 'gang', name: '강강술래', mood: '달빛 아래 손에 손잡고', slot: 190, bars: 15, beat: 3, need: 0.45, pats: ['D..T..K..T..', 'D..K..T.KT..', 'D..T.TK..K..', 'D.TK..T.K.T.'] },      // 한가위 잔치(festival.js)에서만
];
export const songLen = (s) => LEAD + s.bars * s.pats[0].length * s.slot + 900;
// 한 판의 악보: [{ t, k }] k: 0 쿵(왼손) 1 덕(오른손) 2 덩(양손)
export function chartOf(song, seed) {
  const s = SONGS[song], rnd = mulberry32(seed >>> 0), out = [];
  let t = LEAD;
  for (let b = 0; b < s.bars; b++) {
    const last = b === s.bars - 1, p = last ? s.pats[0] : b < 2 || rnd() < 0.45 ? s.pats[b < 2 ? 0 : 1] : s.pats[Math.floor(rnd() * s.pats.length)];
    for (let i = 0; i < p.length; i++) { const c = p[i]; if (c !== '.') out.push({ t: t + i * s.slot, k: c === 'D' ? 2 : c === 'K' ? 0 : 1 }); }
    t += p.length * s.slot;
  }
  out.push({ t, k: 2 });                       // 마지막 한 번, 덩!
  return out;
}
export class Beat {
  constructor(song, seed) { this.song = SONGS[song]; this.notes = chartOf(song, seed).map((n) => ({ ...n, s: 0, half: 0 })); this.i = 0; this.pts = 0; this.combo = 0; this.best = 0; this.fine = 0; this.near = 0; this.miss = 0; this.stray = 0; this.ev = []; this.over = false; this.end = this.notes.at(-1).t + 700; }
  // 지나간 박은 놓친 것
  advance(t) {
    while (this.i < this.notes.length && this.notes[this.i].t + NEAR < t) { const n = this.notes[this.i++]; if (!n.s) { n.s = -1; this.miss++; this.combo = 0; this.ev.push({ e: 'miss', n, t }); } }
    if (t >= this.end) this.over = true;
  }
  // side: 0 왼편 1 오른편
  hit(t, side) {
    this.advance(t); if (this.over) return -1;
    let best = null, bd = NEAR + 1;
    for (let i = this.i; i < this.notes.length && this.notes[i].t - t <= NEAR; i++) { const n = this.notes[i], d = Math.abs(n.t - t); if (n.s || (n.k !== 2 && n.k !== side) || (n.half & (1 << side))) continue; if (d < bd) { bd = d; best = n; } }
    if (!best) { this.stray++; this.ev.push({ e: 'stray', side, t }); return 0; }
    if (best.k === 2) { best.half |= 1 << side; best.off = Math.max(best.off || 0, bd); if (best.half !== 3) { this.ev.push({ e: 'half', n: best, side, t }); return 1; } bd = best.off; }
    const g = bd <= FINE ? 2 : 1; best.s = g; this.pts += g === 2 ? 1 : 0.6; if (g === 2) this.fine++; else this.near++;
    this.combo++; this.best = Math.max(this.best, this.combo); this.ev.push({ e: 'hit', g, n: best, side, t }); return g;
  }
  // 0..1. 마구 두드리면 깎인다
  score() { return Math.max(0, Math.min(1, (this.pts - Math.max(0, this.stray - 3) * 0.35) / this.notes.length)); }
}
export function judge(song, seed, hits) {
  const b = new Beat(song, seed); let last = 0;
  for (const [t, k] of hits) { if (t < last) return null; last = t; b.hit(t, k); }
  b.advance(b.end + 1); return b;
}
