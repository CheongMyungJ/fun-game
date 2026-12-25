// 배경 음악의 악보: 가락과 화음을 직접 적어 두고, 장소마다 다른 악기와 장단으로 편곡한다. (순수 계산이라 시험할 수 있다)
// 첫 화면의 주제 가락(라-도-레 | 파-레 | 도-레-라)이 들판, 밤, 싸움에서도 모습을 바꿔 되풀이된다.
//   마디 = beats 박.  시간은 모두 박 단위로 적고, 연주기(music.js)가 빠르기를 곱한다.
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitch = (s) => PC[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0);
export const midi = (s) => { const [, n, o] = /^([A-G][#b]?)(-?\d)$/.exec(s); return pitch(n) + (Number(o) + 1) * 12; };

// '음이름과 옥타브, 길이(박)'를 이어 적는다. 예) A4 1.5 C5 .5 r 은 쉼, | 는 보기 좋으라고 넣은 마디 줄
export function line(str, up = 0) {
  const w = str.replace(/\|/g, ' ').trim().split(/\s+/), out = [];
  let t = 0;
  for (let i = 0; i < w.length; i += 2) { const d = Number(w[i + 1]); if (w[i] !== 'r') out.push({ t, d, m: midi(w[i]) + up }); t += d; }
  out.len = t;
  return out;
}

// 한 박을 셋으로 쪼개 적는 가락(길이 3 이 한 박)
export function tri(str) { const l = line(str); for (const n of l) { n.t /= 3; n.d /= 3; } l.len /= 3; return l; }

const QUAL = { '': [0, 4, 7], m: [0, 3, 7], add9: [0, 2, 4, 7], madd9: [0, 2, 3, 7], maj7: [0, 4, 7, 11], maj9: [0, 2, 4, 7, 11], m7: [0, 3, 7, 10], m9: [0, 2, 3, 7, 10], m6: [0, 3, 7, 9], 6: [0, 4, 7, 9], sus2: [0, 2, 7], sus4: [0, 5, 7], '9sus': [0, 2, 5, 7, 10] };
export function chord(sym) {
  const [, r, q, , b] = /^([A-G][#b]?)([a-z0-9]*)(\/([A-G][#b]?))?$/.exec(sym), root = (pitch(r) + 12) % 12;
  if (!QUAL[q]) throw new Error('모르는 화음 ' + sym);
  return { sym, root, bass: b ? (pitch(b) + 12) % 12 : root, pcs: QUAL[q].map((x) => (root + x) % 12) };
}
const low = (pc, from) => from + ((pc - from) % 12 + 12) % 12;      // from 이상에서 처음 만나는 그 음

// 펼친 화음: 낮은 으뜸음에서 위로 5도, 8도, 3도, 5도, 7도, 9도. 피아노와 현이 이 음들을 골라 짚는다
export function open(c, from = 36) {
  const b = low(c.bass, from), out = [b];
  for (const want of [7, 12, 15.5, 19, 22.5, 26]) {
    let best = null;
    for (let m = out[out.length - 1] + 1; m <= b + 31; m++) if (c.pcs.includes(m % 12) && (best === null || Math.abs(m - b - want) < Math.abs(best - b - want))) best = m;
    out.push(best);
  }
  return out;
}
// 깔리는 화음 네 성부: 앞 화음에서 가장 조금 움직이는 자리를 고른다
export function voice(c, prev, lo = 53, hi = 74) {
  let pcs = c.pcs;
  if (pcs.length > 4) pcs = pcs.filter((x) => x !== c.root);          // 으뜸음은 낮은 악기에 맡긴다
  else if (pcs.length < 4) pcs = [...pcs, c.root];                   // 세 음이면 으뜸음을 겹쳐 늘 네 성부로
  const pick = pcs.map((pc) => { const o = []; for (let m = low(pc, lo); m <= hi; m += 12) o.push(m); return o; });
  let best = null, cost = Infinity;
  const go = (i, v) => {
    if (i === pick.length) {
      const s = [...v].sort((a, b) => a - b);
      let k = 0;
      for (let j = 1; j < s.length; j++) { const d = s[j] - s[j - 1]; if (!d) k += 14; else if (d < 2) k += 9; else if (d < 3 && s[j] < 60) k += 5; if (d > 9) k += 3; }
      k += prev ? s.reduce((a, m, j) => a + Math.abs(m - prev[j]), 0) + Math.abs((s[0] + s[s.length - 1] - lo - hi) / 2) * 0.35 : Math.abs((s[0] + s[s.length - 1]) / 2 - (lo + hi) / 2);
      if (k < cost) { cost = k; best = s; }
      return;
    }
    for (const m of pick[i]) go(i + 1, [...v, m]);
  };
  go(0, []);
  return best;
}

// ---- 편곡 조각. 저마다 (구절 정보) → 소리 목록
// 한 구절의 화음을 이어진 것끼리 묶는다
const held = (S) => { const o = []; for (const c of S.chords) { const l = o[o.length - 1]; if (l && l.sym === c.sym) l.d += c.d; else o.push({ ...c }); } return o; };
// 깔개: 화음마다 부드럽게 갈아탄다
const pad = (i, v, o = {}) => (S) => { let prev = null; return held(S).flatMap((c) => { prev = voice(c.c, prev, o.lo, o.hi); return prev.map((m) => ({ i, m, t: c.t, d: c.d + (o.over ?? 0.3), v, a: o.a ?? 0.7, r: o.r ?? 1.1, wide: true })); }); };
// 낮은 줄: 으뜸음을 길게
const root = (i, v, o = {}) => (S) => held(S).map((c) => ({ i, m: low(c.c.bass, o.from ?? 36), t: c.t, d: c.d + 0.1, v, a: o.a ?? 0.25, r: o.r ?? 0.7 }));
// 펼침: pat 의 숫자는 펼친 화음의 몇째 음, null 은 쉼. 마디 첫머리는 조금 세게
const arp = (i, pat, step, v, o = {}) => (S) => S.chords.flatMap((c) => {
  const v0 = open(c.c, o.from ?? 36), out = [];
  for (let t = Math.ceil(c.t / step - 1e-6) * step; t < c.t + c.d - 1e-6; t += step) {
    const k = Math.round(t / step) % pat.length, x = pat[k];
    if (x != null) out.push({ i, m: v0[x] + (o.up ?? 0), t, d: step * (o.hold ?? 3), v: v * (Math.abs(t - c.t) < 1e-6 ? 1.12 : 0.82 + 0.14 * Math.sin(k * 2.4)), a: o.a, r: o.r });
  }
  return out;
});
// 짧게 켜는 현: 세기 무늬가 장단이 된다
const ost = (i, pat, acc, step, v, o = {}) => (S) => arp(i, pat, step, 1, { hold: o.hold ?? 0.7, a: 0.012, r: 0.09, from: o.from, up: o.up })(S).map((e) => ({ ...e, v: v * acc[Math.round(e.t / step) % acc.length], short: true }));
// 화음 짚기
const comp = (i, pat, v, o = {}) => (S) => { let prev = null, was = ''; const out = []; for (let b = 0; b < S.bars; b++) for (const [t, d, k] of pat) { const c = at(S, b * S.beats + t); if (c.sym !== was) { prev = voice(c.c, prev, o.lo ?? 55, o.hi ?? 72); was = c.sym; } prev.forEach((m, n) => out.push({ i, m, t: b * S.beats + t + n * 0.018, d, v: v * k * (n === prev.length - 1 ? 1 : 0.8) })); } return out; };
const at = (S, t) => S.chords.find((c) => t >= c.t - 1e-6 && t < c.t + c.d - 1e-6);
// 베이스: [박, 음(0 으뜸음, 1 다섯째, 2 한 옥타브 위), 길이, 세기]
const bass = (pat, v, i = 'bass') => (S) => { const out = []; for (let b = 0; b < S.bars; b++) for (const [t, n, d, k] of pat) { const c = at(S, b * S.beats + t), r = low(c.c.bass, 31); out.push({ i, m: n === 1 ? open(c.c, 31)[1] : r + (n === 2 ? 12 : 0), t: b * S.beats + t, d, v: v * k }); } return out; };
// 장단: { 악기: [[박, 세기], …] }.  every 마디마다, fill 은 구절 마지막 마디에서 대신 친다
const beat = (pat, v = 1, o = {}) => (S) => { const out = []; for (let b = 0; b < S.bars; b++) { if (b % (o.every ?? 1)) continue; for (const [i, l] of Object.entries(o.fill && b === S.bars - 1 ? o.fill : pat)) for (const [t, k] of l) out.push({ i, t: b * S.beats + t, v: v * k }); } return out; };
// 드문드문 울리는 풍경: [마디, 박, 음, 세기]
const bells = (l, v) => (S) => l.filter(([b]) => b < S.bars).map(([b, t, n, k]) => ({ i: 'bell', m: midi(n), t: b * S.beats + t, d: 3, v: v * k }));
// 다음 구절로 넘어가며 차오르는 바라
const rise = (v) => (S) => [{ i: 'swell', t: S.bars * S.beats, back: 2, v }];
// 가락. key: 어느 줄(mel, cnt)을 연주할지, up: 옥타브 옮기기
const lead = (i, v, o = {}) => (S) => {
  const l = S.sec[o.key ?? 'mel'];
  if (!l) return [];
  if (i !== 'flute') return l.map((n, k) => ({ i, m: n.m + (o.up ?? 0), t: n.t, d: n.d * (o.leg ?? 1), v: v * (n.d >= 1.5 ? 1 : 0.84) * (k % 2 ? 0.95 : 1), a: o.a ?? 0.09, r: o.r ?? 0.35, lead: true, grace: i === 'gaya' && n.d >= 1 && k % 3 === 0 }));
  // 대금은 숨 한 번에 부는 만큼씩 묶는다. 긴 음 뒤나 쉼에서 숨을 쉰다
  const out = [];
  let ph = null;
  for (const n of l) {
    if (!ph || n.t > ph.end + 0.3 || ph.last.d >= 2.5) { ph = { i, t: n.t, v, notes: [], lead: true }; out.push(ph); }
    ph.last = { t: n.t - ph.t, d: n.d, m: n.m + (o.up ?? 0) }; ph.notes.push(ph.last); ph.end = n.t + n.d; ph.d = ph.end - ph.t;
  }
  for (const p of out) { p.last.d -= Math.min(0.35, p.last.d * 0.25); delete p.last; delete p.end; }
  return out;
};

// ---- 주제 가락(라단조, 한 마디 3박)
const TH = {
  A: 'A4 1.5 C5 .5 D5 1 | F5 2 D5 1 | C5 1.5 D5 .5 A4 1 | A4 3 | G4 1.5 A4 .5 C5 1 | D5 1 C5 2 | G4 1.5 A4 .5 E4 1 | D4 3',
  A2: 'A4 1.5 C5 .5 D5 1 | F5 2 D5 1 | C5 1.5 D5 .5 A4 1 | A4 3 | G4 1 C5 1 D5 1 | F5 1.5 E5 .5 C5 1 | D5 1.5 C5 .5 E5 1 | D5 3',
  B: 'D5 1 F5 1 G5 1 | A5 2 G5 1 | E5 1.5 G5 .5 E5 1 | D5 2 C5 1 | D5 1 F5 1 A5 1 | C6 2 A5 1 | G5 1.5 F5 .5 D5 1 | F5 1.5 E5 1.5',
};
const CH = { A: 'Dm9 Dm9/C Bbmaj9 Bbmaj9 Gm9 F/A Cadd9 Dm9', A2: 'Dm9 Dm9/C Bbmaj9 Bbmaj9 Gm9 F/A Bbmaj7,C Dm9', B: 'Bbmaj9 Cadd9 Am7 Dm9 Gm9 F/A Bbmaj9 Csus4,C' };
// 네 박 마디로 옮긴 주제(가온음 옮기기 up)
const TH4 = {
  A: 'A4 1.5 C5 .5 D5 2 | F5 3 D5 1 | C5 1.5 D5 .5 A4 2 | A4 4 | G4 1.5 A4 .5 C5 2 | D5 1 C5 3 | G4 1.5 A4 .5 E4 2 | D4 4',
  A2: 'A4 1.5 C5 .5 D5 2 | F5 3 D5 1 | C5 1.5 D5 .5 A4 2 | A4 4 | G4 1 C5 1 D5 2 | F5 1.5 E5 .5 C5 2 | D5 1.5 C5 .5 E5 2 | D5 4',
  B: 'D5 1 F5 1 G5 2 | A5 3 G5 1 | E5 1.5 G5 .5 E5 2 | D5 3 C5 1 | D5 1 F5 1 A5 2 | C6 3 A5 1 | G5 1.5 F5 .5 D5 2 | F5 2 E5 2',
};

// 들판에서 사냥할 때 지금 흐르는 곡 위에 얹는 조각: 먼저 북(h1), 싸움이 커지면 잘게 켜는 현과 호른(h2). 화음은 바탕 곡을 따른다
const hunt = (kit, fill, k = 1) => ({
  h1: beat(kit, 0.95 * k, { fill }),
  h2: (S) => [
    ...ost('str', [2, 2, 4, 2, 3, 2, 4, 2, 2, 2, 5, 2, 4, 2, 3, 2], [1, 0.42, 0.5, 0.86, 0.42, 0.5, 0.92, 0.46], 0.25, 0.74 * k)(S),
    ...ost('str', [0, null, 0, 0, 0, null, 0, 0], [1, 0, 0.6, 0.45, 0.8, 0, 0.6, 0.5], 0.5, 0.8 * k)(S),
    ...root('horn', 0.36 * k, { a: 0.09, r: 0.4 })(S),
  ],
});
const HUNT4 = [{ buk: [[0, 1], [0.75, 0.55], [1.5, 0.8], [2.5, 0.6], [3, 0.85]], tom: [[0.5, 0.2], [1, 0.36], [1.25, 0.22], [2, 0.5], [2.25, 0.24], [2.75, 0.3], [3.5, 0.5], [3.75, 0.36]], deok: [[1, 0.22], [3, 0.28]], shake: [[0, 0.16], [0.5, 0.1], [1, 0.18], [1.5, 0.1], [2, 0.16], [2.5, 0.1], [3, 0.18], [3.5, 0.12]] },
  { buk: [[0, 1], [0.75, 0.55], [1.5, 0.8], [2, 0.6], [3, 0.9]], tom: [[0.5, 0.2], [1, 0.36], [2, 0.36], [2.25, 0.4], [2.5, 0.44], [2.75, 0.48], [3, 0.52], [3.25, 0.56], [3.5, 0.6], [3.75, 0.64]], deok: [[1, 0.22], [3.5, 0.34]] }];
const HUNT3 = [{ buk: [[0, 1], [1.5, 0.7], [2.25, 0.5]], tom: [[0.5, 0.26], [0.75, 0.2], [1, 0.4], [1.75, 0.26], [2, 0.5], [2.5, 0.4], [2.75, 0.32]], deok: [[1, 0.18], [2, 0.24]], shake: [[0, 0.14], [0.5, 0.1], [1, 0.16], [1.5, 0.1], [2, 0.16], [2.5, 0.12]] },
  { buk: [[0, 1], [1.5, 0.8], [2, 0.6]], tom: [[0.5, 0.26], [1, 0.4], [1.25, 0.36], [1.5, 0.4], [1.75, 0.44], [2, 0.5], [2.25, 0.54], [2.5, 0.58], [2.75, 0.62]] }];

// form: [구절, '편곡 조각 이름들']. 한 바퀴 돌 때마다 forms 를 번갈아 쓴다
export const PIECES = {
  // 첫 화면: 피아노로 조용히 열고 현악과 대금이 넓게 받는다
  title: {
    bpm: 82, beats: 3, rub: 0.07,
    secs: {
      I: { ch: 'Dm9 Bbmaj9 Gm9 Asus4' },
      A: { ch: CH.A, mel: line(TH.A) },
      A2: { ch: CH.A2, mel: line(TH.A2), cnt: line('r 3 | r 3 | r 3 | r .5 D4 .5 F4 .5 A4 .5 C5 .5 D5 .5 | r 3 | r 3 | r 3 | D5 .5 C5 .5 A4 .5 G4 .5 F4 .5 D4 .5') },
      B: { ch: CH.B, mel: line(TH.B), cnt: line('r 3 | r 3 | r 1 C5 .5 E5 .5 G4 1 | r 1 F4 .5 A4 .5 D5 1 | r 3 | r 3 | r 1 D5 .5 C5 .5 A4 1 | r 3') },
      O: { ch: 'Dm9 Bbmaj9 Gm9 Dsus2' },
    },
    parts: {
      arp: arp('piano', [0, 1, 3, 4, 3, 1, 0, 1, 2, 4, 5, 4], 0.5, 0.4), thin: arp('piano', [0, null, 1, 3, null, 4], 0.5, 0.36),
      pad: pad('str', 0.27, { a: 1.1, r: 1.6 }), full: pad('str', 0.34, { hi: 77 }), low: root('str', 0.4), bass: root('bass', 0.6),
      piano: lead('piano', 0.72), oct: lead('piano', 0.3, { up: 12 }), flute: lead('flute', 0.62), gaya: lead('gaya', 0.62), cnt: lead('gaya', 0.42, { key: 'cnt' }), str: lead('str', 0.62, { up: 0 }), horn: lead('horn', 0.4, { up: -12, a: 0.14 }),
      buk: beat({ buk: [[0, 0.5]], tom: [[2, 0.2]] }, 0.8, { every: 2 }), rise: rise(0.35),
      bell: bells([[0, 1.5, 'A6', 0.7], [2, 0.5, 'D6', 0.5], [5, 1, 'A6', 0.4], [7, 1.5, 'D6', 0.6]], 0.4),
    },
    forms: [
      [['I', 'thin pad bell'], ['A', 'arp pad piano'], ['A2', 'arp pad bass piano oct cnt rise'], ['B', 'arp full low bass str piano buk'], ['A2', 'arp full low bass flute cnt horn buk'], ['O', 'thin pad bell']],
      [['I', 'thin pad bell'], ['A', 'thin pad gaya'], ['A2', 'arp pad bass piano oct cnt'], ['B', 'arp full low bass flute cnt'], ['A', 'thin pad flute bell'], ['O', 'thin pad bell']],
    ],
  },
  // 마을: 가볍게 흔들리는 장단 위에 가야금과 대금이 주고받는다
  town: {
    bpm: 88, beats: 4, swing: 0.57,
    secs: {
      I: { ch: 'Bbmaj9 C9sus Fmaj9 F6' },
      A: { ch: 'Bbmaj9 Cadd9 Am7 Dm9 Gm9 C9sus Fmaj9 F6', mel: line('r .5 A4 .5 C5 .5 D5 .5 F5 1 D5 1 | C5 1.5 A4 .5 G4 2 | r .5 G4 .5 A4 .5 C5 .5 D5 1 C5 1 | A4 3 r 1 | r .5 A4 .5 C5 .5 D5 .5 F5 1 G5 1 | A5 1.5 G5 .5 F5 1 D5 1 | C5 1 D5 .5 A4 .5 C5 2 | r 4'), cnt: line('r 4 | r 4 | r 4 | r 2 D4 .5 F4 .5 A4 .5 C5 .5 | r 4 | r 4 | r 4 | r .5 F4 .5 A4 .5 C5 .5 D5 1 C5 1') },
      A2: { ch: 'Bbmaj9 Cadd9 Am7 Dm9 Gm9 C9sus Fmaj9 F6', mel: line('r .5 A4 .5 C5 .5 D5 .5 F5 1 D5 1 | C5 1.5 A4 .5 G4 2 | r .5 G4 .5 A4 .5 C5 .5 D5 1 C5 1 | A4 3 r 1 | r .5 A4 .5 C5 .5 D5 .5 F5 1 G5 1 | A5 1 G5 .5 F5 .5 D5 1 C5 1 | F5 4 | r 4'), cnt: line('r 4 | r 2.5 D5 .5 C5 .5 A4 .5 | r 4 | r 1.5 D4 .5 F4 .5 G4 .5 A4 1 | r 4 | r 4 | r 1 A4 .5 C5 .5 D5 .5 C5 .5 A4 1 | F4 2 r 2') },
      B: { ch: 'Dm9 Am7 Bbmaj9 F/A Gm9 Am7 Bbmaj9 C9sus', mel: line('D5 1.5 E5 .5 F5 1 A5 1 | G5 1.5 E5 .5 C5 2 | D5 1.5 C5 .5 D5 1 F5 1 | C5 3 r 1 | D5 1.5 F5 .5 A5 1 G5 1 | E5 1.5 G5 .5 C5 2 | D5 1 F5 1 G5 1 A5 1 | G5 3 r 1'), cnt: line('r 4 | r 2 G4 .5 A4 .5 C5 1 | r 4 | r 1 F4 .5 A4 .5 C5 .5 A4 .5 F4 1 | r 4 | r 2 G4 .5 A4 .5 C5 1 | r 4 | r 1 D5 .5 C5 .5 A4 .5 G4 .5 F4 1') },
    },
    parts: {
      comp: comp('piano', [[0, 1.3, 1], [1.5, 0.45, 0.6], [2.5, 1.3, 0.8]], 0.36), arp: arp('gaya', [2, null, 4, 5, null, 4, 3, null], 0.5, 0.3, { hold: 2 }),
      bass: bass([[0, 0, 1.4, 1], [1.5, 1, 0.45, 0.7], [2, 0, 1.4, 0.85], [3.5, 2, 0.45, 0.55]], 0.72), pad: pad('str', 0.26, { a: 0.9 }), warm: pad('choir', 0.2, { a: 0.9 }),
      gaya: lead('gaya', 0.72), flute: lead('flute', 0.56), piano: lead('piano', 0.6), str: lead('str', 0.34, { up: -12 }), cnt: lead('gaya', 0.42, { key: 'cnt' }),
      drum: beat({ kung: [[0, 0.62], [2.5, 0.4]], deok: [[1, 0.2], [3, 0.28], [3.5, 0.1]], shake: [[0, 0.12], [0.5, 0.2], [1, 0.12], [1.5, 0.22], [2, 0.12], [2.5, 0.2], [3, 0.12], [3.5, 0.24]] }, 0.8, { fill: { kung: [[0, 0.62], [2, 0.4], [2.5, 0.45]], deok: [[1, 0.2], [3, 0.24], [3.25, 0.16], [3.5, 0.3]], shake: [[0, 0.12], [0.5, 0.2], [1, 0.12], [1.5, 0.22]] } }),
      soft: beat({ shake: [[0.5, 0.18], [1.5, 0.2], [2.5, 0.18], [3.5, 0.22]], rim: [[1, 0.08], [3, 0.1]] }, 0.8),
      bell: bells([[0, 3, 'C7', 0.4], [3, 2, 'F6', 0.5]], 0.35),
    },
    forms: [
      [['I', 'comp soft pad'], ['A', 'comp soft bass gaya'], ['A2', 'comp drum bass flute cnt pad'], ['B', 'comp drum bass flute str cnt pad'], ['A2', 'comp drum bass gaya pad arp'], ['I', 'comp bell pad']],
      [['I', 'arp soft warm'], ['A', 'arp soft bass piano warm'], ['A2', 'comp drum bass gaya pad'], ['B', 'comp drum bass piano cnt pad'], ['A', 'comp soft bass flute cnt warm'], ['I', 'comp bell pad']],
    ],
  },
  // 들판: 넓게 비워 두고, 가락은 가끔만 나온다
  field: {
    bpm: 74, beats: 4, rub: 0.04,
    secs: {
      I: { ch: 'Gmaj9 Gmaj9 Cmaj9 Cmaj9 Em9 Em9 Cmaj9 Dsus4', cnt: line('r 4 | r 2 D4 .5 G4 .5 A4 1 | r 4 | r 4 | r 4 | r 1.5 B4 .5 D5 .5 E5 1.5 | r 4 | r 1 D5 .5 B4 .5 A4 2') },
      A: { ch: 'Gmaj9 Em9 Cmaj9 G/B Am9 Cmaj9 Dsus4 Gadd9', mel: line('B4 1.5 D5 .5 E5 2 | G5 3 E5 1 | D5 1.5 E5 .5 B4 2 | B4 3 r 1 | A4 1.5 B4 .5 D5 2 | E5 1 D5 3 | A4 1.5 B4 .5 G4 2 | G4 4'), cnt: line('r 4 | r 4 | r 4 | r 1 D4 .5 G4 .5 B4 .5 D5 1.5 | r 4 | r 4 | r 4 | r 1 D5 .5 B4 .5 A4 .5 G4 .5 D4 1') },
      B: { ch: 'Cmaj9 D Bm7 Em9 Am9 G/B Cmaj9 Dsus4,D', mel: line(TH4.B, 2) },
    },
    parts: {
      ...hunt(...HUNT4),
      arp: arp('piano', [0, 1, 3, 4, 5, 4, 3, 1, 0, 1, 2, 4, 6, 4, 3, null], 0.5, 0.34), thin: arp('piano', [0, null, null, 3, null, 4, null, null, 0, null, 1, null, 5, null, null, null], 0.5, 0.38, { hold: 5 }),
      pad: pad('str', 0.32, { a: 1.6, r: 2 }), warm: pad('choir', 0.26, { a: 1.8, r: 2 }), low: root('str', 0.42, { a: 0.8 }), bass: root('bass', 0.5),
      flute: lead('flute', 0.6), gaya: lead('gaya', 0.62), piano: lead('piano', 0.6), horn: lead('horn', 0.42, { up: -12, a: 0.16, r: 0.5 }), cnt: lead('gaya', 0.4, { key: 'cnt' }),
      buk: beat({ buk: [[0, 0.5]], tom: [[2.5, 0.2], [3, 0.26]] }, 0.8, { every: 2 }), rise: rise(0.28),
      bell: bells([[1, 2, 'D7', 0.4], [3, 1, 'G6', 0.5], [6, 2.5, 'B6', 0.4]], 0.35),
    },
    forms: [
      [['I', 'thin warm cnt'], ['A', 'arp pad flute'], ['I', 'thin pad bell'], ['A', 'arp pad low gaya rise'], ['B', 'arp pad low bass horn flute buk'], ['I', 'thin warm bell']],
      [['I', 'thin pad bell'], ['A', 'thin warm piano cnt'], ['B', 'arp pad bass flute'], ['I', 'thin warm cnt'], ['A', 'arp pad low flute cnt'], ['I', 'thin warm bell']],
    ],
  },
  // 밤: 주제 가락을 피아노가 낮고 느리게
  night: {
    bpm: 60, beats: 3, rub: 0.1,
    secs: {
      I: { ch: 'Bm9 Gmaj9 Em9 F#m7' },
      A: { ch: 'Bm9 Bm9/A Gmaj9 Gmaj9 Em9 D/F# Aadd9 Bm9', mel: line(TH.A, -3) },
      A2: { ch: 'Bm9 Bm9/A Gmaj9 Gmaj9 Em9 D/F# Gmaj7,A Bm9', mel: line(TH.A2, -3) },
      B: { ch: 'Gmaj9 Aadd9 F#m7 Bm9 Em9 D/F# Gmaj9 Asus4,A', mel: line(TH.B, -3) },
    },
    parts: {
      ...hunt(...HUNT3, 0.94),
      thin: arp('piano', [0, null, 1, 3, 4, null], 0.5, 0.34, { hold: 4 }), pad: pad('str', 0.24, { a: 1.8, r: 2.4 }), warm: pad('choir', 0.3, { a: 1.8, r: 2.4 }), low: root('str', 0.3, { a: 0.9 }),
      piano: lead('piano', 0.6), flute: lead('flute', 0.5), gaya: lead('gaya', 0.5),
      bell: bells([[0, 1, 'F#6', 0.5], [1, 2, 'B6', 0.4], [3, 1.5, 'D7', 0.35], [6, 0.5, 'F#6', 0.4]], 0.4),
    },
    forms: [
      [['I', 'thin warm bell'], ['A', 'thin warm piano'], ['I', 'thin pad bell'], ['A2', 'thin warm low flute'], ['B', 'thin pad low piano'], ['I', 'warm bell']],
      [['I', 'warm bell'], ['A', 'thin pad gaya'], ['I', 'thin warm bell'], ['B', 'thin warm low flute'], ['A2', 'thin warm piano bell'], ['I', 'warm bell']],
    ],
  },
  // 동료의 이야기: 말소리 뒤에 깔리는 잔잔한 피아노. 주제의 라-도-레가 밝은 화음 위에서 한 번 스쳐 간다
  tale: {
    bpm: 66, beats: 4, rub: 0.08,
    secs: {
      I: { ch: 'Fmaj9 Cadd9/E Dm9 Bbmaj9' },
      A: { ch: 'Fmaj9 Cadd9/E Dm9 Am7 Bbmaj9 F/A Gm9 Csus4,C', mel: line('A4 1.5 C5 .5 F5 2 | E5 1 D5 .5 C5 .5 G4 2 | A4 1.5 C5 .5 D5 2 | C5 3 r 1 | D5 1.5 C5 .5 A4 1 F4 1 | A4 1 C5 3 | D5 1.5 C5 .5 Bb4 1 A4 1 | G4 4') },
      A2: { ch: 'Fmaj9 Cadd9/E Dm9 Am7 Bbmaj9 F/A Gm9,C Fadd9', mel: line('A4 1.5 C5 .5 F5 2 | E5 1 D5 .5 C5 .5 G4 2 | A4 1.5 C5 .5 D5 2 | C5 3 r 1 | D5 1.5 C5 .5 A4 1 F4 1 | A4 1 C5 3 | Bb4 1 A4 1 G4 1 E4 1 | F4 4') },
      B: { ch: 'Dm9 Bbmaj9 Fmaj9 Cadd9 Gm9 Dm9/F Bbmaj9 Csus4,C', mel: line('F5 1.5 E5 .5 D5 1 A4 1 | D5 3 C5 1 | A4 1.5 C5 .5 F5 1 G5 1 | E5 3 r 1 | D5 1.5 F5 .5 A5 2 | G5 1 F5 1 D5 2 | D5 1.5 C5 .5 A4 1 C5 1 | G4 2 C5 2') },
    },
    parts: {
      arp: arp('piano', [0, 1, 3, 4, 3, 1, 2, 3], 0.5, 0.26, { hold: 4 }), thin: arp('piano', [0, null, 1, null, 3, null, 4, null], 0.5, 0.3, { hold: 5 }),
      pad: pad('str', 0.22, { a: 1.8, r: 2.4 }), warm: pad('choir', 0.24, { a: 1.8, r: 2.4 }), low: root('str', 0.28, { a: 0.9 }),
      piano: lead('piano', 0.54), flute: lead('flute', 0.44), gaya: lead('gaya', 0.46), bell: bells([[1, 2, 'G6', 0.4], [3, 1.5, 'C7', 0.35], [6, 2, 'D6', 0.4]], 0.34),
    },
    forms: [
      [['I', 'thin warm'], ['A', 'thin warm piano'], ['A2', 'arp pad piano'], ['B', 'arp pad low flute'], ['A2', 'thin warm gaya bell'], ['I', 'thin warm bell']],
      [['I', 'thin pad bell'], ['A', 'arp warm flute'], ['B', 'thin pad low piano'], ['A2', 'thin warm piano bell'], ['I', 'warm bell']],
    ],
  },
  // 험한 곳: 낮게 떨리는 현과 북, 어두운 호른
  wild: {
    bpm: 92, beats: 4,
    secs: {
      I: { ch: 'Am9 Am9 Fmaj9 Em7' },
      A: { ch: 'Am9 Am9 Fmaj9 Fmaj9 Dm9 Dm9 Esus4 Em7', mel: line('E4 1.5 G4 .5 A4 2 | C5 3 A4 1 | G4 1.5 A4 .5 E4 2 | E4 4 | D4 1.5 E4 .5 G4 2 | A4 1 G4 3 | B3 1 D4 1 E4 2 | E4 4'), cnt: line('r 4 | r 2 E4 .5 G4 .5 A4 1 | r 4 | r 1 C5 .5 A4 .5 G4 .5 E4 1.5 | r 4 | r 2 D5 .5 C5 .5 A4 1 | r 4 | r 1 E4 .5 D4 .5 B3 2') },
      B: { ch: 'Fmaj7 G Am7 Am7 Fmaj7 G Esus4 Em7', mel: line('C5 2 A4 1 C5 1 | D5 3 B4 1 | C5 1 E5 1 D5 1 C5 1 | A4 4 | C5 2 A4 1 C5 1 | D5 2 G5 2 | E5 2 D5 1 B4 1 | E5 4') },
    },
    parts: {
      ...hunt(...HUNT4, 0.92),
      ost: ost('str', [2, 2, 4, 2, 3, 2, 4, 2], [1, 0.45, 0.6, 0.9, 0.45, 0.55, 0.85, 0.5], 0.5, 0.72), ost2: ost('str', [2, 2, 4, 2, 5, 2, 4, 3], [1, 0.45, 0.6, 1, 0.45, 0.6, 1, 0.55], 0.5, 0.84),
      pad: pad('str', 0.26, { a: 1.4, lo: 50, hi: 70 }), dark: pad('choir', 0.3, { a: 1.6, lo: 48, hi: 69 }), low: root('str', 0.42, { a: 0.4 }), deep: root('horn', 0.32, { a: 0.5, from: 36 }),
      thin: arp('piano', [0, null, null, 4, null, 3, null, null, 0, null, null, 5, null, null, 4, null], 0.5, 0.4, { hold: 5 }),
      horn: lead('horn', 0.5, { a: 0.12, r: 0.5 }), flute: lead('flute', 0.54, { up: 12 }), flute0: lead('flute', 0.54), gaya: lead('gaya', 0.6), str: lead('str', 0.5, { up: -12 }), cnt: lead('gaya', 0.42, { key: 'cnt' }),
      buk: beat({ buk: [[0, 0.75], [1.5, 0.45], [3, 0.55]], rim: [[2, 0.09], [3.5, 0.08]] }, 0.8, { every: 2 }),
      drum: beat({ buk: [[0, 0.8], [1.5, 0.5], [3, 0.65]], tom: [[2, 0.34], [2.5, 0.2], [3.5, 0.36]], shake: [[0.5, 0.14], [1, 0.1], [1.5, 0.18], [2.5, 0.14], [3, 0.1], [3.5, 0.2]] }, 0.85, { fill: { buk: [[0, 0.8], [1.5, 0.5]], tom: [[2, 0.3], [2.5, 0.36], [3, 0.44], [3.25, 0.4], [3.5, 0.55]] } }),
      rise: rise(0.34), bell: bells([[1, 2, 'E6', 0.5], [3, 1, 'B6', 0.35], [5, 3, 'A6', 0.4]], 0.32),
    },
    forms: [
      [['I', 'low dark thin'], ['A', 'ost low dark buk cnt'], ['A', 'ost low pad buk horn'], ['B', 'ost2 low pad deep drum flute0 str rise'], ['I', 'low dark thin bell'], ['A', 'ost low pad buk flute cnt']],
      [['I', 'low dark bell'], ['A', 'thin low dark gaya'], ['B', 'ost low pad buk horn rise'], ['A', 'ost2 low pad deep drum flute'], ['I', 'ost low dark'], ['I', 'low dark thin']],
    ],
  },
  // 흰뫼: 눈송이처럼 떨어지는 높은 피아노와 풍경 소리. 가락은 겨울 속에서 봄을 기다린다
  snow: {
    bpm: 72, beats: 3, rub: 0.08,
    secs: {
      I: { ch: 'Emaj9 C#m9 Amaj9 B9sus', cnt: line('r 3 | r 1 B4 .5 C#5 .5 E5 1 | r 3 | r 1 F#5 .5 E5 .5 B4 1') },
      A: { ch: 'Emaj9 C#m9 Amaj9 E/G# F#m9 C#m9 Amaj9 B9sus', mel: line('B4 1 E5 1 F#5 1 | G#5 2 F#5 1 | E5 1 C#5 .5 E5 .5 B4 1 | B4 3 | C#5 1 E5 1 F#5 1 | B5 1.5 G#5 .5 E5 1 | F#5 1.5 E5 .5 C#5 1 | F#5 3'), cnt: line('r 3 | r 3 | r 3 | r 1 G#4 .5 B4 .5 E5 1 | r 3 | r 3 | r 3 | r .5 F#4 .5 A4 .5 B4 .5 C#5 .5 E5 .5') },
      A2: { ch: 'Emaj9 C#m9 Amaj9 E/G# F#m9 C#m9 B9sus Emaj9', mel: line('B4 1 E5 1 F#5 1 | G#5 2 F#5 1 | E5 1 C#5 .5 E5 .5 B4 1 | B4 3 | C#5 1 E5 1 G#5 1 | B5 1.5 G#5 .5 E5 1 | F#5 1 E5 1 C#5 1 | E5 3'), cnt: line('r 3 | r 2 B4 .5 G#4 .5 | r 3 | r 1 G#4 .5 B4 .5 E5 1 | r 3 | r 3 | r 3 | r 1 B4 .5 G#4 .5 E4 1') },
      B: { ch: 'Amaj9 E/G# F#m9 B9sus Amaj9 C#m9 F#m9 B9sus,B', mel: line('G#5 1 B5 1 C#6 1 | B5 2 G#5 1 | F#5 1.5 G#5 .5 E5 1 | F#5 3 | E5 1 G#5 1 B5 1 | C#6 2 B5 1 | G#5 1 F#5 1 E5 1 | F#5 3'), cnt: line('r 3 | r 3 | r 3 | r .5 B4 .5 C#5 .5 E5 .5 C#5 .5 B4 .5 | r 3 | r 3 | r 3 | r 3') },
    },
    parts: {
      ...hunt(...HUNT3, 0.94),
      fall: arp('piano', [6, null, 5, 4, null, 5, 6, 5, null, 3, 4, null], 0.5, 0.26, { up: 12, hold: 4 }), thin: arp('piano', [0, null, 1, 3, 4, null], 0.5, 0.34, { hold: 5 }), arp: arp('piano', [0, 1, 3, 4, 5, 4, 0, 1, 2, 4, 6, 4], 0.5, 0.34),
      warm: pad('choir', 0.3, { a: 1.8, r: 2.4 }), pad: pad('str', 0.27, { a: 1.6, r: 2.2 }), full: pad('str', 0.32, { a: 1.2, r: 1.8, hi: 77 }), low: root('str', 0.36, { a: 0.8 }), bass: root('bass', 0.5),
      piano: lead('piano', 0.62), flute: lead('flute', 0.54), gaya: lead('gaya', 0.58), horn: lead('horn', 0.36, { up: -12, a: 0.18, r: 0.6 }), cnt: lead('gaya', 0.38, { key: 'cnt' }),
      buk: beat({ buk: [[0, 0.45]], tom: [[2, 0.18]] }, 0.8, { every: 2 }), rise: rise(0.28),
      bell: bells([[0, 1, 'B6', 0.5], [1, 2.5, 'G#6', 0.4], [3, 0.5, 'E7', 0.32], [4, 2, 'C#7', 0.36], [6, 1, 'B6', 0.42], [7, 1.5, 'F#6', 0.4]], 0.42),
    },
    forms: [
      [['I', 'fall warm bell'], ['A', 'thin warm piano bell'], ['I', 'fall pad cnt'], ['A2', 'arp pad low flute cnt rise'], ['B', 'arp full low bass flute horn buk cnt'], ['A2', 'thin warm piano bell']],
      [['I', 'fall warm cnt'], ['A', 'thin pad gaya bell'], ['B', 'arp pad low flute'], ['I', 'fall warm bell'], ['A2', 'arp pad low bass gaya cnt'], ['I', 'warm bell']],
    ],
  },
  // 해거름: 저물다 만 저녁. 가야금이 자장가처럼 흔들리고 대금이 멀리서 받는다
  dusk: {
    bpm: 68, beats: 4, rub: 0.08,
    secs: {
      I: { ch: 'Dm9 Bbmaj9 Fmaj9 C9sus', cnt: line('r 4 | r 1 A4 .5 C5 .5 D5 2 | r 4 | r 1 G4 .5 A4 .5 C5 2') },
      A: { ch: 'Dm9 Bbmaj9 Fmaj9 C9sus Gm9 Dm9 Bbmaj9 C9sus', mel: line('A4 1.5 C5 .5 D5 2 | F5 1 D5 1 C5 2 | A4 1 C5 .5 D5 .5 C5 2 | G4 4 | Bb4 1.5 D5 .5 F5 1 G5 1 | A5 1.5 G5 .5 F5 1 D5 1 | F5 1 D5 1 C5 1 D5 1 | C5 4'), cnt: line('r 4 | r 4 | r 4 | r 1 C5 .5 D5 .5 G5 2 | r 4 | r 4 | r 4 | r 1 G4 .5 A4 .5 C5 .5 D5 1.5') },
      A2: { ch: 'Dm9 Bbmaj9 Fmaj9 C9sus Gm9 Dm9 C9sus Dm9', mel: line('A4 1.5 C5 .5 D5 2 | F5 1 D5 1 C5 2 | A4 1 C5 .5 D5 .5 F5 2 | G5 4 | Bb5 1.5 A5 .5 G5 1 F5 1 | A5 1.5 G5 .5 F5 1 D5 1 | G4 1 A4 1 C5 2 | D5 4'), cnt: line('r 4 | r 2 A4 .5 F4 .5 D4 1 | r 4 | r 1 D5 .5 C5 .5 G4 2 | r 4 | r 4 | r 4 | r 1 A4 .5 F4 .5 D4 2') },
      B: { ch: 'Bbmaj9 F/A Gm9 C9sus Bbmaj9 Dm9 Gm9 C9sus,C', mel: line('D5 1 F5 1 A5 2 | G5 1 F5 1 C5 2 | D5 1.5 F5 .5 G5 1 Bb5 1 | A5 1 G5 3 | F5 1 A5 1 D6 2 | C6 1 A5 1 F5 2 | G5 1 F5 .5 D5 .5 F5 1 D5 1 | C5 4'), cnt: line('r 4 | r 1 C5 .5 A4 .5 F4 2 | r 4 | r 1 G4 .5 C5 .5 D5 2 | r 4 | r 1 F5 .5 D5 .5 A4 2 | r 4 | r 1 C5 .5 G4 .5 E4 2') },
    },
    parts: {
      ...hunt(...HUNT4, 0.94),
      sway: arp('gaya', [0, null, 3, 4, null, 3, 5, null, 0, null, 2, 4, null, 3, 6, null], 0.5, 0.3, { hold: 3 }), thin: arp('piano', [0, null, null, 3, null, 4, null, null, 1, null, null, 4, null, 5, null, null], 0.5, 0.34, { hold: 5 }), arp: arp('piano', [0, 1, 3, 4, 5, 4, 3, 1, 0, 1, 2, 4, 6, 4, 3, 1], 0.5, 0.3),
      warm: pad('choir', 0.3, { a: 2, r: 2.6 }), pad: pad('str', 0.28, { a: 1.8, r: 2.4 }), full: pad('str', 0.34, { a: 1.3, r: 2, hi: 77 }), low: root('str', 0.38, { a: 0.9 }), bass: root('bass', 0.5),
      flute: lead('flute', 0.56), gaya: lead('gaya', 0.62), piano: lead('piano', 0.56), horn: lead('horn', 0.36, { up: -12, a: 0.18, r: 0.6 }), cnt: lead('gaya', 0.42, { key: 'cnt' }), far: lead('flute', 0.3, { key: 'cnt' }),
      buk: beat({ buk: [[0, 0.42]], tom: [[2.5, 0.16], [3, 0.2]] }, 0.8, { every: 2 }), rise: rise(0.26),
      bell: bells([[0, 2, 'A6', 0.42], [2, 3, 'C7', 0.34], [4, 1, 'D7', 0.36], [6, 2.5, 'G6', 0.42]], 0.36),
    },
    forms: [
      [['I', 'thin warm bell'], ['A', 'sway warm flute'], ['I', 'thin pad cnt'], ['A2', 'sway pad low gaya far rise'], ['B', 'arp full low bass flute horn buk cnt'], ['A2', 'thin warm piano bell']],
      [['I', 'sway warm far'], ['A', 'thin pad gaya bell'], ['B', 'arp pad low flute buk'], ['I', 'thin warm bell'], ['A2', 'sway pad low bass flute cnt'], ['I', 'thin warm cnt']],
    ],
  },
  // 던전: 낮은 울림과 심장 같은 북, 높은 피아노 몇 음
  dun: {
    bpm: 64, beats: 4, rub: 0.05,
    secs: {
      I: { ch: 'Dmadd9 Dmadd9 Ebmaj7/D Ebmaj7/D' },
      A: { ch: 'Dmadd9 Dmadd9 Ebmaj7/D Ebmaj7/D Dmadd9 Bbmaj7/D Gm6/D Dsus2', mel: line('r 1 A4 1 D5 2 | F5 1 E5 3 | r 1 G4 1 D5 2 | Bb4 4 | r 1 A4 1 C5 1 D5 1 | A4 4 | G4 1.5 Bb4 .5 E4 2 | D4 4'), cnt: line('r 2 D3 .5 A3 1.5 | r 4 | r 2 D3 .5 G3 1.5 | r 4 | r 2 D3 .5 F3 1.5 | r 4 | r 2 E3 .5 D3 1.5 | r 4') },
    },
    parts: {
      dark: pad('choir', 0.34, { a: 2, r: 2.6, lo: 48, hi: 69 }), pad: pad('str', 0.22, { a: 2, r: 2.6, lo: 50, hi: 70 }), low: root('str', 0.42, { a: 1.2, r: 1.8 }), deep: root('horn', 0.3, { a: 1, r: 1.5 }),
      piano: lead('piano', 0.5, { leg: 1.6 }), oct: lead('piano', 0.22, { up: 12, leg: 1.6 }), flute: lead('flute', 0.42, { up: 0 }), cnt: lead('gaya', 0.5, { key: 'cnt' }),
      heart: beat({ buk: [[0, 0.5], [0.66, 0.3]] }, 0.8, { every: 2 }), drum: beat({ buk: [[0, 0.55], [0.66, 0.34], [2.5, 0.3]], deok: [[3, 0.1]], rim: [[1.5, 0.07], [3.5, 0.06]] }, 0.8),
      pulse: ost('str', [2, null, 2, null, 2, null, 2, 1], [0.8, 0, 0.5, 0, 0.65, 0, 0.5, 0.4], 0.5, 0.9, { hold: 0.6 }),
      bell: bells([[0, 2, 'A5', 0.6], [1, 3, 'E6', 0.4], [3, 1, 'D6', 0.45], [5, 2, 'A5', 0.5], [6, 3, 'Bb5', 0.4]], 0.42),
    },
    forms: [
      [['I', 'dark low heart bell'], ['A', 'dark low heart piano oct'], ['I', 'dark low pulse drum'], ['A', 'pad low deep pulse drum cnt'], ['A', 'dark low heart flute bell']],
      [['I', 'dark low heart bell'], ['A', 'dark low cnt bell heart'], ['A', 'pad low deep drum pulse piano'], ['I', 'dark low heart']],
    ],
  },
  // 우리 집의 거문고: 주제 가락을 낮은 줄로 느리게 뜯고, 빈 줄을 울려 받친다
  geomungo: {
    bpm: 63, beats: 4, rub: 0.06,
    secs: {
      I: { ch: 'Dm9 Bbmaj9', mel: line('D4 1.5 A4 .5 D5 2 | r 1 C5 .5 A4 .5 F4 2') },
      A: { ch: CH.A, mel: line(TH4.A) },
      A2: { ch: CH.A2, mel: line(TH4.A2) },
      B: { ch: CH.B, mel: line(TH4.B) },
    },
    parts: {
      mel: lead('gaya', 0.92, { up: -12 }), low: arp('gaya', [0, null, null, null, 1, null, null, null], 0.5, 0.62, { hold: 7 }), roll: arp('gaya', [0, null, 1, null, 2, null, 1, null], 0.5, 0.5, { hold: 5 }),
      tap: beat({ rim: [[0, 0.05], [2.5, 0.07]] }, 0.9),
    },
    forms: [[['I', 'mel low'], ['A', 'mel low'], ['A2', 'mel low tap'], ['B', 'mel roll tap'], ['A2', 'mel low']]],
  },
  // 비무장: 한 박을 셋으로 쪼갠 자진모리. 북과 채가 맞물려 돌고, 대금과 가야금이 장터처럼 흥겹게 주고받는다
  bimu: {
    bpm: 112, beats: 4,
    secs: {
      I: { ch: 'Dm Dm F C' },
      A: { ch: 'Dm Dm F C Dm Bbmaj7 Gm9,C Dm', mel: tri('A4 2 C5 1 D5 3 D5 2 C5 1 A4 3 | C5 2 A4 1 G4 3 A4 6 | C5 2 D5 1 F5 3 F5 2 D5 1 C5 3 | D5 2 C5 1 A4 2 G4 1 G4 6 | A4 2 C5 1 D5 3 F5 3 D5 3 | F5 2 G5 1 F5 2 D5 1 D5 3 F5 3 | G5 3 F5 2 D5 1 C5 2 D5 1 C5 2 A4 1 | D5 9 r 3'), cnt: tri('r 12 | r 6 D5 1 C5 1 A4 1 G4 1 A4 1 C5 1 | r 12 | r 6 G4 1 A4 1 C5 1 D5 1 C5 1 A4 1 | r 12 | r 12 | r 12 | r 3 A4 1 C5 1 D5 1 F5 1 D5 1 C5 1 A4 1 G4 1 F4 1') },
      B: { ch: 'Bbmaj7 C Am7 Dm Gm9 F Bb,C Asus4,A', mel: tri('F5 3 F5 2 G5 1 F5 3 D5 3 | G5 3 G5 2 A5 1 G5 6 | A5 2 G5 1 E5 3 G5 2 E5 1 C5 3 | D5 3 F5 3 A5 6 | D5 2 F5 1 G5 3 G5 2 F5 1 D5 3 | C5 2 D5 1 F5 3 A5 2 G5 1 F5 3 | D5 3 F5 3 G5 3 E5 3 | D5 3 E5 3 A4 6') },
      C: { ch: 'Dm C Bb C', cnt: tri('D5 1 C5 1 A4 1 D5 1 C5 1 A4 1 G4 2 A4 1 C5 3 | E5 1 D5 1 C5 1 E5 1 D5 1 C5 1 A4 2 C5 1 G4 3 | F5 1 D5 1 C5 1 F5 1 D5 1 C5 1 A4 2 C5 1 D5 3 | G4 1 A4 1 C5 1 D5 1 E5 1 G5 1 A5 6') },
    },
    parts: {
      gung: beat({ buk: [[0, 1], [1, 0.6], [2, 0.86], [3, 0.7]], deok: [[8 / 3, 0.42], [10 / 3, 0.46]], tom: [[4 / 3, 0.2], [5 / 3, 0.24], [11 / 3, 0.34]], shake: [[0, 0.16], [2 / 3, 0.09], [1, 0.12], [5 / 3, 0.09], [2, 0.14], [8 / 3, 0.09], [3, 0.12], [11 / 3, 0.1]] }, 0.95,
        { fill: { buk: [[0, 1], [1, 0.7], [2, 0.8], [7 / 3, 0.5], [8 / 3, 0.6], [3, 0.9]], deok: [[4 / 3, 0.4], [5 / 3, 0.44], [10 / 3, 0.5], [11 / 3, 0.56]], tom: [[2, 0.3], [7 / 3, 0.36], [8 / 3, 0.42], [3, 0.5], [10 / 3, 0.54], [11 / 3, 0.6]] } }),
      half: beat({ buk: [[0, 0.95], [2, 0.7]], deok: [[8 / 3, 0.36], [10 / 3, 0.4]], rim: [[1, 0.2], [3, 0.24]] }, 0.85), rise: rise(0.4),
      low: bass([[0, 0, 0.9, 1], [1, 0, 0.6, 0.7], [2, 1, 0.9, 0.85], [3, 2, 0.6, 0.7]], 0.72), roll: arp('gaya', [0, 2, 3, 4, 3, 2, 1, 3, 4, 5, 4, 3], 1 / 3, 0.5, { hold: 2.2, from: 41 }), chop: ost('str', [2, 4, 3, 2, 4, 3], [0.95, 0.42, 0.62, 0.8, 0.42, 0.66], 1 / 3, 0.62),
      pad: pad('str', 0.24, { a: 0.3, r: 0.5 }), flute: lead('flute', 0.86), pluck: lead('gaya', 0.7), str: lead('str', 0.5, { a: 0.05, r: 0.25 }), horn: lead('horn', 0.42, { up: -12, a: 0.05, r: 0.25 }), answer: lead('gaya', 0.72, { key: 'cnt' }),
    },
    forms: [
      [['I', 'gung low rise'], ['A', 'gung low roll flute answer'], ['A', 'gung low chop pad flute pluck answer'], ['B', 'gung low chop pad str horn rise'], ['C', 'half answer roll'], ['A', 'gung low chop roll flute str answer rise'], ['B', 'gung low chop pad flute horn'], ['C', 'half low answer rise']],
    ],
  },
  // 우두머리: 주제 가락을 호른과 현이 크게 외치고, 북이 몰아친다
  battle: {
    bpm: 140, beats: 4,
    secs: {
      I: { ch: 'Dm Dm Bb C' },
      A: { ch: 'Dm9 Dm9/C Bbmaj7 Bbmaj7 Gm9 F/A C Dm', mel: line(TH4.A), cnt: line('r 4 | r 4 | r 4 | r .5 D5 .5 C5 .5 A4 .5 G4 .5 A4 .5 F4 .5 D4 .5 | r 4 | r 4 | r 4 | D4 .5 F4 .5 G4 .5 A4 .5 C5 .5 D5 .5 F5 .5 A5 .5') },
      A2: { ch: 'Dm9 Dm9/C Bbmaj7 Bbmaj7 Gm9 F/A Bb,C Dm', mel: line(TH4.A2), cnt: line('r 4 | r 4 | r 4 | r .5 D5 .5 C5 .5 A4 .5 G4 .5 A4 .5 F4 .5 D4 .5 | r 4 | r 4 | r 4 | r .5 D5 .5 C5 .5 A4 .5 G4 .5 F4 .5 D4 1') },
      B: { ch: 'Bbmaj7 C Am7 Dm9 Gm9 F/A Bbmaj7 Asus4,A', mel: line(TH4.B.replace('F5 2 E5 2', 'D5 2 E5 2')) },
    },
    parts: {
      ost: ost('str', [2, 2, 4, 2, 2, 5, 4, 2], [1, 0.5, 0.55, 1, 0.5, 0.55, 0.95, 0.6], 0.5, 0.95), run: ost('str', [4, 5, 4, 3, 4, 5, 4, 3], [0.9, 0.5, 0.5, 0.9, 0.5, 0.5, 0.85, 0.5], 0.5, 0.75, { up: 12 }),
      low: ost('str', [0, 0, 0, 0, 0, 0, 0, 0], [1, 0.4, 0.4, 0.9, 0.4, 0.4, 0.8, 0.5], 0.5, 0.95), deep: root('horn', 0.44, { a: 0.06, r: 0.3 }), pad: pad('str', 0.27, { a: 0.25, r: 0.5 }), choir: pad('choir', 0.3, { a: 0.3, r: 0.6 }),
      horn: lead('horn', 0.8, { up: -12, a: 0.05, r: 0.25 }), str: lead('str', 0.7, { a: 0.05, r: 0.25 }), str8: lead('str', 0.4, { up: 12, a: 0.05, r: 0.25 }), flute: lead('flute', 0.6), cnt: lead('gaya', 0.46, { key: 'cnt' }),
      drum: beat({ buk: [[0, 1], [1.5, 0.8], [3, 0.9]], tom: [[0.5, 0.2], [1, 0.26], [2, 0.5], [2.5, 0.3], [3.5, 0.5], [3.75, 0.34]], deok: [[1, 0.24], [3, 0.3]], shake: [[0, 0.16], [0.5, 0.1], [1, 0.16], [1.5, 0.1], [2, 0.16], [2.5, 0.1], [3, 0.16], [3.5, 0.12]] }, 0.62,
        { fill: { buk: [[0, 1], [1.5, 0.8], [2, 0.6], [3, 0.8]], tom: [[0.5, 0.26], [1, 0.32], [2, 0.4], [2.25, 0.34], [2.5, 0.46], [2.75, 0.4], [3, 0.56], [3.25, 0.5], [3.5, 0.66], [3.75, 0.6]], deok: [[1, 0.24], [3.5, 0.34]] } }),
      half: beat({ buk: [[0, 0.9], [2.5, 0.5]], tom: [[1.5, 0.3], [3, 0.36], [3.5, 0.3]] }, 0.6), rise: rise(0.5),
    },
    forms: [
      [['I', 'low drum rise'], ['A', 'low ost deep drum horn cnt'], ['A2', 'low ost deep pad drum horn str cnt rise'], ['B', 'low ost run deep pad drum str flute'], ['I', 'low ost half choir'], ['A', 'low ost choir half flute cnt rise'], ['A2', 'low ost run deep pad drum horn str str8 cnt']],
    ],
  },
};

// 한 구절을 소리 목록으로 푼다: [{ i 악기, m 음, t 박, d 박, v 세기, … }] 시간 차례로
export function play(piece, name, parts) {
  const P = PIECES[piece], sec = P.secs[name], beats = P.beats, syms = sec.ch.split(' ');
  const chords = syms.flatMap((s, b) => { const l = s.split(','), d = beats / l.length; return l.map((sym, k) => ({ sym, c: chord(sym), t: b * beats + k * d, d })); });
  const S = { sec, bars: syms.length, beats, chords };
  const sw = (t) => { if (!P.swing) return t; const b = Math.floor(t + 1e-6), f = t - b; return b + (f < 0.5 ? f * 2 * P.swing : P.swing + (f - 0.5) * 2 * (1 - P.swing)); };
  // 구절 마지막 마디에서 조금씩 늦춘다(사람이 연주하듯). 마디가 beats * rub 만큼 길어진다
  const L = S.bars * beats, L0 = L - beats, wp = (t) => { const u = t - L0; return !P.rub || u <= 0 ? t : t + (P.rub * u * Math.min(u, beats)) / beats; }, at2 = (t) => wp(sw(t));
  const evs = parts.split(' ').flatMap((k) => { if (!P.parts[k]) throw new Error(`${piece}: 모르는 조각 ${k}`); return P.parts[k](S).map((e) => { const t = at2(e.t); return { ...e, part: k, t, d: at2(e.t + (e.d || 0)) - t, notes: e.notes && e.notes.map((n) => { const a = at2(e.t + n.t); return { m: n.m, t: a - t, d: at2(e.t + n.t + n.d) - a }; }) }; }); });
  evs.sort((a, b) => a.t - b.t);
  return { evs, beats: wp(L) };
}
// 싸울 때 얹는 조각이 있는 곡인가
export const hunts = (piece) => !!PIECES[piece].parts.h1;
// 곡에 나오는 악기
export function needs(piece) {
  const l = new Set(PIECES[piece].forms.flat().flatMap(([s, p]) => play(piece, s, p).evs.map((e) => e.i)));
  if (l.has('flute')) l.add('breath');
  return l;
}
