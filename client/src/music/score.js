// 배경 음악의 악보: 가락과 화음을 직접 적어 두고, 장소마다 다른 조와 박자, 악기와 장단으로 편곡한다. (순수 계산이라 시험할 수 있다)
// 첫 화면의 주제 가락(레-라-레-미 | 파)이 들판에서는 밝은 조로, 우두머리와 싸울 때는 몰아치는 북 위에서, 거문고로는 홀로 되풀이된다.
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

const QUAL = { '': [0, 4, 7], m: [0, 3, 7], add9: [0, 2, 4, 7], madd9: [0, 2, 3, 7], maj7: [0, 4, 7, 11], maj9: [0, 2, 4, 7, 11], m7: [0, 3, 7, 10], m9: [0, 2, 3, 7, 10], m6: [0, 3, 7, 9], 6: [0, 4, 7, 9], sus2: [0, 2, 7], sus4: [0, 5, 7], '9sus': [0, 2, 5, 7, 10], 7: [0, 4, 7, 10] };
export function chord(sym, up = 0) {
  const [, r, q, , b] = /^([A-G][#b]?)([a-z0-9]*)(\/([A-G][#b]?))?$/.exec(sym), root = (pitch(r) + up + 24) % 12;
  if (!QUAL[q]) throw new Error('모르는 화음 ' + sym);
  return { sym, root, bass: b ? (pitch(b) + up + 24) % 12 : root, pcs: QUAL[q].map((x) => (root + x) % 12) };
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

// ---- 악기 나누기: 현과 금관은 높이에 따라 맡는 악기가 다르다
const SPLIT = { str: (m) => (m >= 61 ? 'vln' : m >= 50 ? 'vla' : m >= 36 ? 'vc' : 'cb'), brass: (m) => (m >= 57 ? 'horn' : 'tbn'), low: (m) => (m >= 38 ? 'vc' : 'cb') };
const who = (i, m) => (SPLIT[i] ? SPLIT[i](m) : i);

// ---- 편곡 조각. 저마다 (구절 정보) → 소리 목록
// 한 구절의 화음을 이어진 것끼리 묶는다
const held = (S) => { const o = []; for (const c of S.chords) { const l = o[o.length - 1]; if (l && l.sym === c.sym) l.d += c.d; else o.push({ ...c }); } return o; };
const at = (S, t) => S.chords.find((c) => t >= c.t - 1e-6 && t < c.t + c.d - 1e-6);
// 깔개: 화음마다 부드럽게 갈아탄다. grow: 구절이 흐를수록 커지는 몫, f: 세게 켠다
const pad = (i, v, o = {}) => (S) => { let prev = null; const L = S.bars * S.beats, k = i === 'choir' ? v * 0.85 : v * 0.44; return held(S).flatMap((c) => { prev = voice(c.c, prev, o.lo, o.hi); return prev.map((m) => ({ i: who(i, m), m, t: c.t, d: c.d + (o.over ?? 0.25), v: k * (1 + (o.grow ?? 0) * (c.t / L - 0.35)), a: o.a ?? 0.7, r: o.r ?? 1, soft: !o.f, wide: i === 'choir', mid: true })); }); };
// 낮은 줄: 으뜸음을 길게. two: 한 옥타브 아래를 겹친다
const root = (i, v, o = {}) => (S) => held(S).flatMap((c) => { const m = low(c.c.bass, o.from ?? 36), e = { t: c.t, d: c.d + 0.1, a: o.a ?? 0.2, r: o.r ?? 0.6, soft: !o.f }; return [{ i: who(i, m), m, v, ...e }, ...(o.two ? [{ i: who(i, m - 12), m: m - 12, v: v * 0.9, ...e }] : [])].filter((x) => x.m >= 28); });
// 펼침: pat 의 숫자는 펼친 화음의 몇째 음, null 은 쉼. 마디 첫머리는 조금 세게
const arp = (i, pat, step, v, o = {}) => (S) => S.chords.flatMap((c) => {
  const v0 = open(c.c, o.from ?? 36), out = [];
  for (let t = Math.ceil(c.t / step - 1e-6) * step; t < c.t + c.d - 1e-6; t += step) {
    const k = Math.round(t / step) % pat.length, x = pat[k];
    if (x != null) { const m = v0[x] + (o.up ?? 0); out.push({ i: who(i, m), m, t, d: step * (o.hold ?? 3), v: v * (Math.abs(t - c.t) < 1e-6 ? 1.12 : 0.82 + 0.14 * Math.sin(k * 2.4)), a: o.a, r: o.r }); }
  }
  return out;
});
// 짧게 켜는 현: 세기 무늬가 장단이 된다
const ost = (pat, acc, step, v, o = {}) => (S) => arp(o.i ?? 'spic', pat, step, 1, { hold: o.hold ?? 0.9, from: o.from, up: o.up })(S).map((e) => ({ ...e, v: v * acc[Math.round(e.t / step) % acc.length] }));
// 화음 짚기
const comp = (i, pat, v, o = {}) => (S) => { let prev = null, was = ''; const out = []; for (let b = 0; b < S.bars; b++) for (const [t, d, k] of pat) { const c = at(S, b * S.beats + t); if (c.sym !== was) { prev = voice(c.c, prev, o.lo ?? 55, o.hi ?? 72); was = c.sym; } prev.forEach((m, n) => out.push({ i: who(i, m), m, t: b * S.beats + t + n * (o.roll ?? 0.018), d, v: v * k * (n === prev.length - 1 ? 1 : 0.8), a: o.a, r: o.r })); } return out; };
// 베이스: [박, 음(0 으뜸음, 1 다섯째, 2 한 옥타브 위), 길이, 세기]
const bass = (pat, v, i = 'bass', o = {}) => (S) => { const out = []; for (let b = 0; b < S.bars; b++) for (const [t, n, d, k] of pat) { const c = at(S, b * S.beats + t), r = low(c.c.bass, o.from ?? 31), m = n === 1 ? open(c.c, o.from ?? 31)[1] : r + (n === 2 ? 12 : 0); out.push({ i: who(i, m), m, t: b * S.beats + t, d, v: v * k, a: o.a, r: o.r }); } return out; };
// 팀파니: 으뜸음(0)과 다섯째(1)를 41~52 사이에서 친다
const timp = (pat, v, o = {}) => (S) => { const out = []; for (let b = 0; b < S.bars; b++) if (b % (o.every ?? 1) === (o.on ?? 0)) for (const [t, n, k] of pat) { const c = at(S, b * S.beats + t), r = c.c.bass; out.push({ i: 'timp', m: low(n ? (r + 7) % 12 : r, 41), t: b * S.beats + t, d: 2, v: v * k }); } return out; };
// 장단: { 악기: [[박, 세기], …] }.  every 마디마다, alt 는 둘째 마디마다, fill 은 구절 마지막 마디에서 대신 친다
const beat = (pat, v = 1, o = {}) => (S) => { const out = []; for (let b = 0; b < S.bars; b++) { if (b % (o.every ?? 1)) continue; for (const [i, l] of Object.entries(o.fill && b === S.bars - 1 ? o.fill : o.alt && b % 2 ? o.alt : pat)) for (const [t, k] of l) out.push({ i, t: b * S.beats + t, v: v * k }); } return out; };
// 드문드문 울리는 맑은 소리: [마디, 박, 음, 세기]
const bells = (l, v, i = 'bell') => (S) => l.filter(([b]) => b < S.bars).map(([b, t, n, k]) => ({ i, m: midi(n) + S.up, t: b * S.beats + t, d: 3, v: v * k }));
// 다음 구절로 넘어가는 대목: 차오르는 바라, 구르는 팀파니, 하프를 훑어 올리기
const rise = (v) => (S) => [{ i: 'swell', t: S.bars * S.beats, back: 2, v }];
const roll = (v, n) => (S) => { const d = n ?? S.beats, t = S.bars * S.beats - d, c = at(S, t); return [{ i: 'roll', m: low(c.c.bass, 40), t, d, v, ab: d * 0.92, r: 0.25 }]; };
const gliss = (v, i = 'harp') => (S) => { const c = S.chords[S.chords.length - 1].c, o = []; for (let m = 50; m <= 89; m++) if (c.pcs.includes(m % 12)) o.push(m); const st = 1.5 / o.length; return o.map((m, k) => ({ i, m, t: S.bars * S.beats - (o.length - k) * st, d: 1.4, v: v * (0.45 + (0.55 * k) / o.length) })); };
// 구절 첫머리의 큰 한 방
const boom = (v, crash = 0.6) => (S) => [{ i: 'gran', t: 0, v }, ...(crash ? [{ i: 'crash', t: 0, v: v * crash }] : [])];
// 가락. key: 어느 줄(mel, cnt)을 연주할지, up: 옥타브 옮기기. 네 마디를 한 숨으로 보고 가운데를 살짝 부풀린다
const BREATH = { flute: 1, piri: 1 }, FRONT = { vln: 1.4, piri: 1.24, flute: 1.12, tbn: 1.12, harp: 1.3, vc: 1.1, tpt: 1.1 };
const lead = (i, v0, o = {}) => (S) => {
  const l = S.sec[o.key ?? 'mel'], v = v0 * (FRONT[i] ?? 1) * (o.key && !S.sec.mel ? 1.4 : 1);         // 가락이 없는 구절에서는 곁가락이 앞에 나선다
  if (!l) return [];
  const up = (o.up ?? 0) + S.up, arc = (t) => 0.93 + 0.13 * Math.sin((Math.PI * (t % (S.beats * 4))) / (S.beats * 4));
  if (!BREATH[i]) return l.map((n, k) => ({ i: who(i, n.m + up), m: n.m + up, t: n.t, d: n.d * (o.leg ?? 1), v: v * arc(n.t) * (n.d >= 1.5 ? 1 : 0.86) * (k % 2 ? 0.95 : 1), a: o.a ?? 0.03, r: o.r ?? 0.3, lead: true, slur: k > 0 && Math.abs(l[k - 1].t + l[k - 1].d - n.t) < 0.02, grace: i === 'gaya' && n.d >= 1 && k % 3 === 0 }));
  // 대금과 피리는 숨 한 번에 부는 만큼씩 묶는다. 긴 음 뒤나 쉼에서 숨을 쉰다
  const out = [];
  let ph = null;
  for (const n of l) {
    if (!ph || n.t > ph.end + 0.3 || ph.last.d >= 2.5) { ph = { i, t: n.t, v: v * arc(n.t), notes: [], lead: true }; out.push(ph); }
    ph.last = { t: n.t - ph.t, d: n.d, m: n.m + up }; ph.notes.push(ph.last); ph.end = n.t + n.d; ph.d = ph.end - ph.t;
  }
  for (const p of out) { p.last.d -= Math.min(0.35, p.last.d * 0.25); delete p.last; delete p.end; }
  return out;
};
// 둘째 줄: 가락의 굵은 음마다 화음 안에서 3도~6도 아래 음을 골라 나란히 간다
const harm = (i, v, o = {}) => (S) => {
  const l = (S.sec[o.key ?? 'mel'] || []).filter((n) => n.d >= 1 || Math.abs(n.t % S.beats) < 1e-6), up = (o.up ?? 0) + S.up;
  return l.map((n, k) => { const c = at(S, n.t).c, end = Math.min(n.t + n.d + 0.5, l[k + 1]?.t ?? S.bars * S.beats, S.bars * S.beats); let best = null; for (let d = 3; d <= 9; d++) if (c.pcs.includes((n.m + S.up - d + 120) % 12) && (best === null || Math.abs(d - 5) < Math.abs(best - 5))) best = d; const m = n.m + up - (best ?? 12); return { i: who(i, m), m, t: n.t, d: end - n.t, v: v * (k % 2 ? 0.95 : 1), a: o.a ?? 0.05, r: o.r ?? 0.35, soft: !o.f, slur: k > 0 }; });
};
// 천천히 움직이는 속가락: 화음의 셋째·일곱째 음을 이어 가장 조금씩 움직인다
const guide = (i, v, o = {}) => (S) => { let p = o.from ?? 57; return held(S).map((c) => { const r = c.c.root, want = c.c.pcs.filter((x) => [2, 3, 4, 5, 9, 10, 11].includes((x - r + 12) % 12)); let best = null; for (let m = (o.from ?? 57) - 6; m <= (o.from ?? 57) + 8; m++) if (want.includes(m % 12) && (best === null || Math.abs(m - p) < Math.abs(best - p))) best = m; p = best; return { i: who(i, best), m: best, t: c.t, d: c.d + 0.1, v, a: o.a ?? 0.25, r: o.r ?? 0.6, soft: !o.f }; }); };
const both = (...l) => (S) => l.flatMap((f) => f(S));

// ---- 사냥할 때 지금 흐르는 곡 위에 얹는 조각: 먼저 북(h1), 싸움이 커지면 잘게 켜는 현과 금관(h2).
// 화음과 가락은 바탕 곡을 따르고, 장단과 켜는 무늬와 앞에 나서는 악기는 곳마다 다르다
const hunt = ({ kit, alt, fill, k = 1, pat, acc, step = 0.25, up = 0, low: lp = [0, 0, 0, 0, 0, 0, 0, 0], lacc = [1, 0.5, 0.55, 0.9, 0.5, 0.55, 0.9, 0.6], lstep = 0.5, drum = [[0, 0, 1], [2.5, 1, 0.6]], tune = 'horn', tup = -12, tv = 0.62, hum = 'brass', hv = 0.34 }) => ({
  h1: beat(kit, 0.72 * k, { fill, alt }),
  h2: (S) => [
    ...ost(pat, acc, step, 0.56 * k, { up })(S), ...ost(pat, acc, step, 0.42 * k, { up: up + 12 })(S), ...ost(lp, lacc, lstep, 0.78 * k, { from: 36 })(S), ...timp(drum, 0.55 * k)(S),
    ...(S.sec.mel ? lead(tune, tv * k, { up: tup })(S) : guide(tune, tv * k * 0.8, { f: 1 })(S)), ...root(hum, hv * k, { a: 0.08, r: 0.4, from: 36, f: 1 })(S),
  ],
});
// 큰북 네 박: 말이 달리듯 몰아가는 장단
const GALLOP = { kit: { buk: [[0, 1], [0.75, 0.5], [1.5, 0.75], [2, 0.8], [2.75, 0.5], [3.5, 0.7]], tom: [[0.5, 0.22], [1.25, 0.3], [2.5, 0.34], [3, 0.44], [3.25, 0.3]], snare: [[1, 0.34], [3, 0.4], [3.75, 0.16]], shake: [[0, 0.16], [0.5, 0.1], [1, 0.18], [1.5, 0.1], [2, 0.16], [2.5, 0.1], [3, 0.18], [3.5, 0.12]] },
  fill: { buk: [[0, 1], [0.75, 0.55], [1.5, 0.8], [2, 0.7], [3, 0.95]], tom: [[2, 0.4], [2.25, 0.36], [2.5, 0.46], [2.75, 0.42], [3, 0.56], [3.25, 0.5], [3.5, 0.66], [3.75, 0.6]], snare: [[1, 0.34], [3.5, 0.3], [3.75, 0.36]], crash: [[0, 0.3]] } };
// 셋-셋-둘로 엇나가는 무거운 장단
const LIMP = { kit: { buk: [[0, 1], [1.5, 0.9], [3, 0.8]], gran: [[0, 0.5]], tom: [[0.5, 0.3], [1, 0.34], [2, 0.4], [2.5, 0.34], [3.5, 0.5], [3.75, 0.36]], rim: [[0.75, 0.12], [2.25, 0.14], [3.25, 0.12]], shake: [[0, 0.14], [1.5, 0.16], [3, 0.18]] },
  fill: { buk: [[0, 1], [1.5, 0.9], [2, 0.6], [3, 0.95]], gran: [[0, 0.5], [3, 0.4]], tom: [[2, 0.36], [2.25, 0.4], [2.5, 0.46], [2.75, 0.5], [3, 0.54], [3.25, 0.58], [3.5, 0.64], [3.75, 0.7]] } };
// 도깨비 장단: 나무와 작은북이 통통 튄다
const HOP = { kit: { buk: [[0, 0.95], [1.5, 0.6], [2.5, 0.8]], tom: [[1, 0.36], [3, 0.4], [3.5, 0.34]], wood: [[0.5, 0.3], [1.25, 0.2], [2, 0.34], [3.25, 0.26]], clave: [[1, 0.2], [2.75, 0.24]], deok: [[1, 0.3], [3, 0.36]], shake: [[0.5, 0.18], [1.5, 0.2], [2.5, 0.18], [3.5, 0.22]] },
  fill: { buk: [[0, 0.95], [1.5, 0.6], [3, 0.8]], tom: [[2, 0.4], [2.25, 0.34], [2.5, 0.46], [3.5, 0.6], [3.75, 0.5]], wood: [[0.5, 0.3], [2.75, 0.3], [3.25, 0.36]], deok: [[1, 0.3], [3, 0.4]] } };
// 세 박: 여우고개는 휘돌고, 흰뫼는 눈보라처럼 구른다
const WHIRL = { kit: { buk: [[0, 1], [1.5, 0.55]], tom: [[0.75, 0.24], [1, 0.4], [2, 0.44], [2.5, 0.3]], deok: [[1, 0.28], [2, 0.34], [2.75, 0.2]], shake: [[0, 0.14], [0.5, 0.1], [1, 0.18], [1.5, 0.1], [2, 0.18], [2.5, 0.12]] }, alt: { buk: [[0, 0.8], [1, 0.5], [2, 0.7]], tom: [[0.5, 0.3], [1.5, 0.36], [2.5, 0.42], [2.75, 0.3]], deok: [[1, 0.26], [2.25, 0.3]], shake: [[0, 0.14], [0.5, 0.1], [1, 0.18], [1.5, 0.1], [2, 0.18], [2.5, 0.12]] },
  fill: { buk: [[0, 1], [1, 0.6], [2, 0.8]], tom: [[0.5, 0.34], [1, 0.4], [1.25, 0.38], [1.5, 0.46], [1.75, 0.44], [2, 0.54], [2.25, 0.52], [2.5, 0.62], [2.75, 0.6]] } };
const BLIZ = { kit: { buk: [[0, 1], [1, 0.45], [1.5, 0.75], [2.5, 0.6]], tom: [[0.25, 0.2], [0.5, 0.28], [1.75, 0.26], [2, 0.46], [2.25, 0.3]], snare: [[1, 0.24], [2, 0.32]], shake: [[0, 0.14], [0.5, 0.1], [1, 0.16], [1.5, 0.1], [2, 0.16], [2.5, 0.12]] },
  fill: { buk: [[0, 1], [1.5, 0.8], [2, 0.6]], tom: [[0.5, 0.26], [1, 0.4], [1.25, 0.36], [1.5, 0.4], [1.75, 0.44], [2, 0.5], [2.25, 0.54], [2.5, 0.58], [2.75, 0.62]], crash: [[0, 0.26]] } };
// 다섯 박(셋+둘)
const FIVE = { kit: { buk: [[0, 1], [1.5, 0.6], [3, 0.85], [4.5, 0.4]], tom: [[1, 0.34], [2, 0.42], [2.5, 0.26], [4, 0.48]], deok: [[2, 0.24], [4, 0.3]], shake: [[0, 0.14], [1, 0.12], [2, 0.16], [3, 0.14], [4, 0.18]] },
  fill: { buk: [[0, 1], [1.5, 0.6], [3, 0.9]], tom: [[2, 0.36], [2.5, 0.4], [3, 0.44], [3.5, 0.5], [4, 0.56], [4.25, 0.5], [4.5, 0.62], [4.75, 0.6]] } };
// 여섯 박: 셋씩 두 번 구르며 별이 물살을 타고 쏟아진다
const TIDE = { kit: { buk: [[0, 1], [2, 0.4], [3, 0.82], [5, 0.5]], tom: [[1, 0.3], [2, 0.36], [4, 0.34], [5, 0.44], [5.5, 0.3]], snare: [[3, 0.3]], shake: [[0, 0.16], [1, 0.1], [2, 0.12], [3, 0.16], [4, 0.1], [5, 0.14]] },
  alt: { buk: [[0, 0.9], [1.5, 0.6], [3, 0.85], [4.5, 0.6]], tom: [[0.5, 0.24], [2, 0.36], [2.5, 0.28], [4, 0.4], [5, 0.46], [5.5, 0.36]], snare: [[3, 0.34]], shake: [[0, 0.16], [1, 0.1], [2, 0.12], [3, 0.16], [4, 0.1], [5, 0.14]] },
  fill: { buk: [[0, 1], [1.5, 0.7], [3, 0.8], [4.5, 0.8]], tom: [[2, 0.36], [2.5, 0.34], [3, 0.44], [3.5, 0.4], [4, 0.5], [4.5, 0.54], [5, 0.62], [5.5, 0.58]], crash: [[0, 0.28]] } };
// 일곱 박(둘+둘+셋): 까마귀가 절뚝이며 뛰듯 마지막 박에서 발이 걸린다
const SEVEN = { kit: { buk: [[0, 1], [2, 0.74], [4, 0.92], [5.5, 0.5]], tom: [[1, 0.3], [3, 0.36], [5, 0.4], [6, 0.48], [6.5, 0.34]], clave: [[0.5, 0.22], [2.5, 0.2], [4.5, 0.24]], rim: [[1.5, 0.12], [3.5, 0.12], [6, 0.14]], gran: [[0, 0.34]] },
  fill: { buk: [[0, 1], [2, 0.8], [4, 0.9], [5, 0.7], [6, 0.8]], tom: [[1, 0.3], [2.5, 0.38], [3, 0.44], [3.5, 0.42], [4.5, 0.5], [5, 0.56], [5.5, 0.54], [6, 0.64], [6.5, 0.66]], crash: [[0, 0.26]] } };

// ---- 주제 가락(라단조)
const TH = {
  A: { ch: 'Dm9 Bbmaj9 Fadd9 Cadd9 Gm9 Dm/F Bbmaj9 Csus4,C', mel: 'D5 1.5 A4 .5 D5 1 E5 1 | F5 2 E5 .5 D5 .5 C5 1 | A4 1.5 C5 .5 F5 1 G5 1 | E5 3 D5 .5 C5 .5 | D5 1.5 Bb4 .5 D5 1 F5 1 | A5 2 F5 1 D5 1 | G5 1.5 F5 .5 D5 1 C5 1 | D5 2 E5 2' },
  A2: { ch: 'Dm9 Bbmaj9 Fadd9 F/A Gm9 Dm/F Bbmaj7,C Dm9', mel: 'D5 1.5 A4 .5 D5 1 E5 1 | F5 2 E5 .5 D5 .5 C5 1 | A4 1.5 C5 .5 F5 1 G5 1 | A5 3 G5 .5 F5 .5 | Bb5 1.5 A5 .5 G5 1 F5 1 | A5 2 F5 1 D5 1 | F5 1 D5 1 E5 1 C5 1 | D5 4' },
  B: { ch: 'Bbmaj9 Cadd9 Am7 Dm9 Gm9 C Fmaj9 Asus4,A', mel: 'F5 1.5 G5 .5 A5 2 | G5 1.5 A5 .5 E5 2 | C5 1 E5 1 A5 1 G5 1 | F5 3 E5 .5 D5 .5 | D5 1.5 F5 .5 Bb5 2 | A5 1 G5 1 E5 2 | C5 1 F5 1 A5 1 C6 1 | A5 4' },
};
const T = (k, more = {}) => ({ ch: TH[k].ch, mel: line(TH[k].mel), ...more });

// form: [구절, '조각 이름들', 옮길 음]. 조각 이름 뒤의 :0.7 은 크기. 한 바퀴 돌 때마다 forms 를 번갈아 쓴다. duck: 사냥 편곡이 커지면 한발 물러서는 조각
export const PIECES = {
  // 첫 화면: 하프와 대금으로 조용히 열고, 현과 금관이 넓게 받아 언덕 너머까지 울린다
  title: {
    bpm: 84, beats: 4, rub: 0.06,
    secs: {
      I: { ch: 'Dm9 Bbmaj9 Gm9 Asus4', cnt: line('r 4 | r 1 F4 .5 A4 .5 D5 2 | r 4 | r 1 E4 .5 A4 .5 D5 1 E5 1') },
      A: T('A', { cnt: line('r 4 | r 4 | r 4 | r 1 G4 .5 A4 .5 C5 2 | r 4 | r 2 A4 .5 D5 .5 F5 1 | r 4 | r 2 G4 .5 C5 .5 E5 1') }),
      A2: T('A2', { cnt: line('r 4 | r 4 | r 4 | r 1 C5 .5 F5 .5 A4 2 | r 4 | r 2 A4 .5 D5 .5 F5 1 | r 4 | r 1 D4 .5 F4 .5 A4 .5 C5 .5 D5 1') }),
      B: T('B', { cnt: line('r 4 | r 4 | r 4 | r 1 A4 .5 D5 .5 F5 2 | r 4 | r 2 G4 .5 C5 .5 E5 1 | r 4 | r 1 D5 .5 E5 .5 A4 2') }),
      O: { ch: 'Dm9 Bbmaj9 Gm9 Dsus2', cnt: line('r 4 | r 1 F4 .5 A4 .5 D5 2 | r 4 | D4 4') },
    },
    parts: {
      harp: arp('harp', [0, 1, 2, 3, 4, 3, 2, 1], 0.5, 0.62, { hold: 4 }), wide: arp('harp', [0, 1, 2, 4, 5, 6, 5, 4, 3, 4, 5, 6, 5, 4, 3, 2], 0.25, 0.4, { hold: 6 }), piano: arp('piano', [0, null, 2, 3, null, 4, 3, null], 0.5, 0.5, { hold: 3 }),
      air: pad('str', 0.42, { a: 1.4, r: 1.8, lo: 60, hi: 79 }), pad: pad('str', 0.46, { a: 0.8, grow: 0.4 }), full: pad('str', 0.6, { a: 0.35, r: 0.8, hi: 77, f: 1 }), choir: pad('choir', 0.34, { a: 0.8 }), low: root('low', 0.6, { a: 0.35 }), deep: root('low', 0.74, { two: 1, f: 1 }), brass: root('brass', 0.42, { a: 0.2, from: 40, f: 1 }),
      flute: lead('flute', 0.72), gaya: lead('gaya', 0.72), cnt: lead('gaya', 0.5, { key: 'cnt' }), hcnt: lead('harp', 0.6, { key: 'cnt' }), vln: lead('vln', 0.7), v8: lead('vln', 0.4, { up: 12 }), vcm: lead('vc', 0.62, { up: -12 }), vharm: harm('str', 0.4), horn: lead('horn', 0.66, { up: -12 }), hharm: guide('horn', 0.42, { a: 0.3 }), tpt: lead('tpt', 0.4),
      buk: beat({ buk: [[0, 0.6], [2.5, 0.34]], tom: [[3, 0.2], [3.5, 0.26]] }, 0.8), big: beat({ buk: [[0, 0.9], [1.5, 0.5], [2.5, 0.7]], tom: [[1, 0.24], [3, 0.4], [3.5, 0.44], [3.75, 0.34]], shake: [[0.5, 0.1], [1.5, 0.12], [2.5, 0.1], [3.5, 0.14]] }, 0.85, { fill: { buk: [[0, 0.9], [1.5, 0.6], [2.5, 0.7]], tom: [[2, 0.3], [2.5, 0.36], [3, 0.46], [3.25, 0.42], [3.5, 0.56], [3.75, 0.52]] } }), timp: timp([[0, 0, 1], [2.5, 1, 0.5], [3.5, 0, 0.6]], 0.5),
      boom: boom(0.7), rise: rise(0.4), roll: roll(0.5), gliss: gliss(0.5), bell: bells([[0, 1.5, 'A5', 0.7], [2, 0.5, 'D6', 0.5], [5, 1, 'A5', 0.5], [7, 1.5, 'D6', 0.6]], 0.42, 'glock'),
    },
    forms: [
      [['I', 'harp air bell'], ['A', 'harp air flute low:.6'], ['A2', 'harp pad low vln:.8 cnt gliss rise'], ['B', 'wide full deep vln vharm horn:.7 buk boom roll'], ['A2', 'wide full deep vln v8 horn tpt:.7 brass big timp boom'], ['O', 'harp air hcnt bell']],
      [['I', 'piano air cnt'], ['A', 'piano air:.7 gaya'], ['A2', 'piano pad low vcm hcnt'], ['B', 'harp pad low flute vharm buk rise gliss'], ['A', 'wide full deep horn v8 vharm big timp boom'], ['A2', 'wide full deep vln v8 tpt horn choir brass big timp boom'], ['O', 'harp air bell cnt']],
    ],
  },
  // 마을: 굿거리장단. 한 박을 셋으로 쪼개 어깨가 들썩이고, 대금과 가야금과 피리가 장날처럼 주고받는다
  town: {
    bpm: 80, beats: 4,
    secs: {
      I: { ch: 'G C G D', cnt: tri('G4 2 B4 1 D5 3 G4 2 B4 1 D5 3 | G4 2 C5 1 E5 3 D5 2 C5 1 A4 3 | G4 2 B4 1 D5 3 G5 2 D5 1 B4 3 | A4 2 D5 1 F#4 3 A4 6') },
      A: { ch: 'G C G D Em C Am7,D G', mel: tri('D5 2 E5 1 G5 3 E5 2 D5 1 B4 3 | C5 2 D5 1 E5 3 G5 2 E5 1 D5 3 | B4 2 D5 1 G4 3 A4 2 B4 1 D5 3 | E5 2 D5 1 A4 6 r 3 | G5 2 A5 1 B5 3 A5 2 G5 1 E5 3 | G5 2 E5 1 C5 3 D5 2 E5 1 G5 3 | E5 2 D5 1 C5 3 A4 2 B4 1 D5 3 | B4 2 A4 1 G4 6 r 3'), cnt: tri('r 12 | r 12 | r 12 | r 3 D4 1 F#4 1 A4 1 D5 2 A4 1 F#4 3 | r 12 | r 12 | r 12 | r 3 G4 1 B4 1 D5 1 G5 2 D5 1 B4 3') },
      A2: { ch: 'G C G D Em C D G', mel: tri('D5 2 E5 1 G5 3 A5 2 G5 1 E5 3 | G5 2 E5 1 C5 3 E5 2 G5 1 A5 3 | B5 2 A5 1 G5 3 E5 2 D5 1 B4 3 | A4 2 B4 1 D5 6 r 3 | G5 2 A5 1 B5 3 D6 2 B5 1 A5 3 | G5 2 E5 1 C5 3 E5 2 G5 1 E5 3 | D5 3 E5 2 D5 1 B4 2 A4 1 F#4 3 | G4 9 r 3'), cnt: tri('r 12 | r 12 | r 12 | r 6 A4 1 D5 1 F#5 1 D5 3 | r 12 | r 12 | r 12 | r 3 G4 1 A4 1 B4 1 D5 1 E5 1 G5 1 D5 3') },
      B: { ch: 'C D Bm7 Em C G/B Am7 D', mel: tri('E5 3 G5 3 C6 3 B5 2 A5 1 | A5 3 F#5 3 D5 6 | D5 3 F#5 3 B5 3 A5 2 F#5 1 | G5 9 r 3 | E5 2 G5 1 C6 3 B5 2 A5 1 G5 3 | D5 2 G5 1 B5 3 A5 2 G5 1 D5 3 | C5 2 E5 1 A5 3 G5 2 E5 1 C5 3 | D5 9 r 3'), cnt: tri('r 12 | r 6 D4 1 F#4 1 A4 1 D5 3 | r 12 | r 3 E4 1 G4 1 B4 1 E5 2 B4 1 G4 3 | r 12 | r 12 | r 12 | r 3 A4 1 D5 1 F#5 1 A5 1 F#5 1 D5 1 A4 3') },
      C: { ch: 'G Em Am7 D G Em C D', cnt: tri('G5 1 D5 1 B4 1 G4 2 A4 1 B4 2 D5 1 B4 3 | E5 1 B4 1 G4 1 E4 2 G4 1 B4 2 D5 1 E5 3 | A5 1 E5 1 C5 1 A4 2 C5 1 E5 2 D5 1 C5 3 | D5 2 A4 1 F#4 2 A4 1 D5 6 | G5 1 D5 1 B4 1 G4 2 A4 1 B4 2 D5 1 G5 3 | B5 2 G5 1 E5 2 D5 1 B4 2 G4 1 E4 3 | C5 1 E5 1 G5 1 C6 2 G5 1 E5 2 D5 1 C5 3 | D5 1 E5 1 F#5 1 A5 3 D5 6') },
    },
    parts: {
      pizz: comp('pizz', [[1, 0.4, 0.8], [5 / 3, 0.4, 0.5], [3, 0.4, 0.85], [11 / 3, 0.4, 0.5]], 0.36, { roll: 0 }), bass: bass([[0, 0, 0.9, 1], [2, 1, 0.9, 0.85], [11 / 3, 0, 0.3, 0.5]], 0.8, 'pizz', { from: 36 }), harp: arp('harp', [0, 2, 3, 4, 3, 2, 1, 3, 4, 5, 4, 3], 1 / 3, 0.4, { hold: 4 }), str: arp('gaya', [0, null, 3, 4, null, 3, 1, null, 3, 4, null, 2], 1 / 3, 0.36, { hold: 3 }),
      pad: pad('str', 0.34, { a: 0.6, lo: 57, hi: 76 }), low: root('low', 0.42), hum: guide('horn', 0.3, { from: 59 }),
      flute: lead('flute', 0.72), piri: lead('piri', 0.5), gaya: lead('gaya', 0.86), vln: lead('vln', 0.52), vharm: harm('str', 0.34), pharm: harm('piri', 0.3), g2: lead('gaya', 0.62, { key: 'cnt' }), h2: lead('harp', 0.6, { key: 'cnt' }), glock: lead('glock', 0.2, { up: 12 }), solo: lead('gaya', 0.66, { key: 'cnt' }), soloh: lead('pizz', 0.5, { key: 'cnt' }),
      gut: beat({ kung: [[0, 0.72], [2, 0.5], [8 / 3, 0.3]], deok: [[1, 0.34], [5 / 3, 0.16], [3, 0.36], [10 / 3, 0.14], [11 / 3, 0.22]], shake: [[0, 0.1], [2 / 3, 0.12], [1, 0.16], [5 / 3, 0.12], [2, 0.1], [8 / 3, 0.12], [3, 0.16], [11 / 3, 0.14]] }, 1.45, { alt: { kung: [[0, 0.68], [4 / 3, 0.3], [2, 0.52]], deok: [[1, 0.3], [8 / 3, 0.24], [3, 0.38], [11 / 3, 0.26]], shake: [[0, 0.1], [2 / 3, 0.12], [1, 0.16], [5 / 3, 0.12], [2, 0.1], [8 / 3, 0.12], [3, 0.16], [11 / 3, 0.14]] }, fill: { kung: [[0, 0.7], [1, 0.4], [2, 0.6]], deok: [[4 / 3, 0.26], [5 / 3, 0.3], [7 / 3, 0.3], [8 / 3, 0.34], [3, 0.44], [10 / 3, 0.3], [11 / 3, 0.36]] } }),
      soft: beat({ kung: [[0, 0.4]], deok: [[3, 0.16], [11 / 3, 0.1]], shake: [[1, 0.12], [5 / 3, 0.08], [3, 0.14], [11 / 3, 0.1]] }, 1.4), wood: beat({ wood: [[2 / 3, 0.22], [5 / 3, 0.26], [10 / 3, 0.24]] }, 0.8), tri: beat({ tri: [[0, 0.16], [2, 0.1]] }, 0.8, { every: 2 }), gliss: gliss(0.42),
    },
    forms: [
      [['I', 'solo soft bass'], ['A', 'pizz bass gut flute g2'], ['A2', 'pizz bass gut gaya h2 pad'], ['B', 'harp bass gut vln vharm low hum g2'], ['A2', 'pizz bass gut flute pharm pad low glock h2'], ['C', 'solo gut wood bass']],
      [['I', 'harp soft'], ['A', 'harp soft bass gaya tri'], ['B', 'pizz bass gut piri pad h2'], ['C', 'soloh gut wood bass g2:.5'], ['A2', 'pizz str bass gut flute vharm low'], ['A', 'harp bass soft vln pad tri gliss']],
      [['C', 'solo soft'], ['A2', 'pizz bass gut piri g2'], ['B', 'harp bass gut flute pad low'], ['A', 'pizz bass gut gaya flute:.6 h2 wood'], ['I', 'solo gut bass wood'], ['A2', 'pizz harp:.7 bass gut vln vharm low hum glock']],
    ],
  },
  // 들판: 주제 가락을 밝은 조로 옮긴 모험의 노래. 아침처럼 열리고, 현과 호른이 지평선을 그린다
  field: {
    bpm: 92, beats: 4, rub: 0.03, duck: 'flute gaya harp piano vln vharm v8 cnt hcnt solo',
    secs: {
      I: { ch: 'Dadd9 Gmaj9 Dadd9 Asus4', cnt: line('r 1 A4 .5 D5 .5 E5 .5 F#5 1.5 | r 1 D5 .5 B4 .5 A4 2 | r 1 A4 .5 D5 .5 F#5 .5 A5 1.5 | r 1 E5 .5 D5 .5 B4 .5 A4 1.5') },
      A: { ch: 'Dadd9 Gmaj9 D/F# A Bm7 Gmaj9 Em7,A D', mel: line('D5 1.5 A4 .5 D5 1 E5 1 | G5 2 F#5 .5 E5 .5 D5 1 | A4 1.5 D5 .5 F#5 1 A5 1 | E5 3 r 1 | F#5 1.5 D5 .5 F#5 1 A5 1 | B5 2 A5 1 G5 1 | G5 1 F#5 .5 E5 .5 C#5 1 E5 1 | D5 3 r 1'), cnt: line('r 4 | r 4 | r 4 | r 1 A4 .5 C#5 .5 E5 .5 A5 1.5 | r 4 | r 4 | r 4 | r 1 D5 .5 A4 .5 F#4 .5 D4 1.5') },
      A2: { ch: 'Dadd9 Gmaj9 D/F# A Bm7 G A D', mel: line('D5 1.5 A4 .5 D5 1 E5 1 | F#5 1.5 G5 .5 D5 2 | A4 1.5 D5 .5 F#5 1 A5 1 | C#5 1 E5 3 | D5 1.5 F#5 .5 B5 1 A5 1 | G5 1.5 F#5 .5 G5 1 B5 1 | A5 2 E5 1 C#5 1 | D5 4'), cnt: line('r 4 | r 4 | r 4 | r 2 A4 .5 E4 .5 C#4 1 | r 4 | r 4 | r 4 | r 1 D4 .5 F#4 .5 A4 .5 D5 1.5') },
      B: { ch: 'G A F#m7 Bm7 G D/F# Em7 A', mel: line('B5 2 A5 1 G5 1 | A5 2 E5 2 | C#5 1 F#5 1 A5 2 | F#5 3 E5 .5 D5 .5 | B4 1 D5 1 G5 2 | A5 1.5 F#5 .5 D5 2 | G5 1 F#5 .5 E5 .5 B4 2 | E5 4'), cnt: line('r 4 | r 2 A4 .5 C#5 .5 E5 1 | r 4 | r 1 F#4 .5 B4 .5 D5 2 | r 4 | r 2 A4 .5 F#4 .5 D4 1 | r 4 | r 1 E4 .5 A4 .5 C#5 .5 E5 1.5') },
      C: { ch: 'Gmaj9 D/F# Em9 Dadd9 Gmaj9 D/F# C G/B', cnt: line('r 1 D5 .5 E5 .5 F#5 1 D5 1 | A4 3 r 1 | r 1 E5 .5 F#5 .5 G5 1 E5 1 | D5 3 r 1 | r 1 B4 .5 D5 .5 G5 1 A5 1 | F#5 3 r 1 | E5 1 G5 1 E5 1 C5 1 | D5 3 r 1') },
    },
    parts: {
      ...hunt({ ...GALLOP, pat: [2, 2, 3, 2, 4, 2, 3, 2, 2, 2, 3, 4, 5, 4, 3, 2], acc: [1, 0.45, 0.5, 0.8, 0.45, 0.5, 0.9, 0.5], tune: 'horn', tv: 0.8 }),
      harp: arp('harp', [0, 2, 3, 4, 5, 4, 3, 2], 0.5, 0.56, { hold: 4 }), thin: arp('harp', [0, null, 3, null, 4, null, null, null, 1, null, 3, null, 5, null, null, null], 0.5, 0.56, { hold: 5 }), pno: arp('piano', [0, null, 3, 4, null, 3, 2, null], 0.5, 0.44, { hold: 4 }),
      air: pad('str', 0.34, { a: 1.6, r: 2, lo: 60, hi: 79 }), pad: pad('str', 0.4, { a: 0.9, grow: 0.3 }), full: pad('str', 0.5, { a: 0.4, hi: 77, f: 1 }), low: root('low', 0.52, { a: 0.4 }), deep: root('low', 0.62, { two: 1 }), hum: guide('horn', 0.4, { a: 0.4 }),
      flute: lead('flute', 0.68), gaya: lead('gaya', 0.72), piano: lead('piano', 0.72), vln: lead('vln', 0.62), v8: lead('vln', 0.32, { up: 12 }), vharm: harm('str', 0.36), horn: lead('horn', 0.6, { up: -12 }), cnt: lead('gaya', 0.46, { key: 'cnt' }), hcnt: lead('harp', 0.56, { key: 'cnt' }), solo: lead('flute', 0.6, { key: 'cnt' }), pcnt: lead('piano', 0.6, { key: 'cnt' }),
      pizz: bass([[0, 0, 0.8, 1], [1.5, 1, 0.4, 0.6], [2.5, 2, 0.8, 0.8]], 0.62, 'pizz', { from: 36 }), step: beat({ buk: [[0, 0.44], [2.5, 0.26]], shake: [[0.5, 0.09], [1, 0.12], [1.5, 0.09], [2.5, 0.09], [3, 0.14], [3.5, 0.1]] }, 0.8), ride: beat({ buk: [[0, 0.7], [1.5, 0.34], [2.5, 0.5]], tom: [[1, 0.18], [3, 0.3], [3.5, 0.3]], shake: [[0, 0.1], [0.5, 0.07], [1, 0.14], [1.5, 0.07], [2, 0.1], [2.5, 0.07], [3, 0.14], [3.5, 0.1]] }, 0.8),
      rise: rise(0.28), gliss: gliss(0.42), bell: bells([[0, 1, 'A5', 0.5], [2, 2.5, 'D6', 0.4], [5, 1.5, 'B5', 0.4], [7, 2, 'A5', 0.4]], 0.36, 'glock'),
    },
    forms: [
      [['I', 'thin air solo'], ['A', 'harp air flute low:.7'], ['A2', 'harp pad low vln pizz step cnt gliss'], ['C', 'pno air pcnt'], ['B', 'harp full low vln vharm horn:.6 ride rise'], ['A2', 'harp full deep horn v8 vharm ride cnt'], ['I', 'thin air hcnt bell']],
      [['I', 'pno air:.8 bell'], ['A', 'pno air gaya'], ['C', 'thin air solo'], ['A', 'harp pad pizz step flute hcnt'], ['B', 'harp pad low flute vharm pizz step'], ['A2', 'harp full low vln hum ride rise'], ['C', 'thin air pcnt bell']],
      [['C', 'thin air cnt'], ['A2', 'pno pad piano pizz'], ['B', 'harp pad low vln hum step'], ['I', 'thin air solo'], ['A', 'harp pad low horn cnt pizz step'], ['A2', 'harp air flute pizz bell'], ['I', 'pno air']],
    ],
  },
  // 밤: 하프 위에서 피아노와 낮은 대금이 속삭이는 세 박 자장가
  night: {
    bpm: 72, beats: 3, rub: 0.09, duck: 'flute gaya harp piano vln cnt vcm',
    secs: {
      I: { ch: 'Em9 Cmaj7 Em9 Bm7', cnt: line('r 3 | r 1 E5 .5 G5 .5 B4 1 | r 3 | r 1 D5 .5 B4 .5 F#4 1') },
      A: { ch: 'Em9 Cmaj7 Gadd9 D Am7 Em/G Cmaj7 Bm7', mel: line('B4 2 E5 1 | G5 2 F#5 1 | D5 2 B4 1 | A4 3 | C5 1 E5 1 A5 1 | G5 2 E5 1 | G5 1 E5 1 C5 1 | B4 3'), cnt: line('r 3 | r 3 | r 3 | r .5 D4 .5 F#4 .5 A4 .5 D5 1 | r 3 | r 3 | r 3 | r .5 D4 .5 F#4 .5 B4 .5 D5 1') },
      A2: { ch: 'Em9 Cmaj7 Gadd9 D Am7 Em/G Am7,D Em9', mel: line('B4 2 E5 1 | G5 2 F#5 1 | D5 2 B4 1 | A4 3 | C5 1 E5 1 A5 1 | B5 2 G5 1 | A5 1 E5 .5 F#5 1 D5 .5 | E5 3'), cnt: line('r 3 | r 3 | r 3 | r .5 D4 .5 F#4 .5 A4 .5 D5 1 | r 3 | r 3 | r 3 | r .5 E4 .5 G4 .5 B4 .5 E5 1') },
      B: { ch: 'Cmaj7 D Bm7 Em9 Am7 D Gmaj7 Bsus4', mel: line('E5 1 G5 1 C6 1 | A5 2 F#5 1 | D5 1 F#5 1 B5 1 | G5 3 | C5 1 E5 1 A5 1 | F#5 1.5 E5 .5 D5 1 | B4 1 D5 1 G5 1 | F#5 3') },
    },
    parts: {
      ...hunt({ ...WHIRL, k: 0.92, pat: [2, 3, 4, 3, 5, 4, 3, 4, 2, 3, 4, 3], acc: [1, 0.5, 0.6, 0.5, 0.85, 0.5, 0.6, 0.5], low: [0, null, 0, 0, 2, 0], lacc: [1, 0, 0.6, 0.85, 0.7, 0.6], drum: [[0, 0, 1], [2, 1, 0.6]], tune: 'vc', tv: 0.72 }),
      harp: arp('harp', [0, 2, 3, 4, 3, 2], 0.5, 0.5, { hold: 4 }), thin: arp('harp', [0, null, 3, null, 4, null], 0.5, 0.5, { hold: 5 }), pno: arp('piano', [0, null, 2, 3, 4, null], 0.5, 0.36, { hold: 4 }),
      air: pad('str', 0.3, { a: 1.6, r: 2.2, lo: 59, hi: 78 }), warm: pad('choir', 0.24, { a: 1.6, r: 2.2 }), low: root('low', 0.42, { a: 0.7 }),
      piano: lead('piano', 0.7, { leg: 1.3 }), flute: lead('flute', 0.56), gaya: lead('gaya', 0.6), vln: lead('vln', 0.44), vcm: lead('vc', 0.56, { up: -12 }), cnt: lead('harp', 0.5, { key: 'cnt' }), pcnt: lead('piano', 0.5, { key: 'cnt' }),
      bell: bells([[0, 1, 'B5', 0.5], [1, 2, 'E6', 0.4], [3, 1.5, 'D6', 0.4], [6, 0.5, 'B5', 0.4]], 0.4, 'glock'),
    },
    forms: [
      [['I', 'thin air bell'], ['A', 'thin air:.7 piano'], ['A2', 'harp air low flute cnt'], ['I', 'thin warm pcnt'], ['B', 'harp air low vln'], ['A2', 'harp air low vcm bell'], ['I', 'thin air bell']],
      [['I', 'pno warm'], ['A', 'harp air gaya'], ['B', 'pno air low flute'], ['A2', 'thin air piano bell'], ['I', 'thin warm cnt'], ['A', 'harp air low vln:.8 pcnt'], ['I', 'thin air bell']],
    ],
  },
  // 동료의 이야기: 말소리 뒤에 깔리는 잔잔한 피아노
  tale: {
    bpm: 66, beats: 4, rub: 0.08,
    secs: {
      I: { ch: 'Fmaj9 Cadd9/E Dm9 Bbmaj9' },
      A: { ch: 'Fmaj9 Cadd9/E Dm9 Am7 Bbmaj9 F/A Gm9 Csus4,C', mel: line('A4 1.5 C5 .5 F5 2 | E5 1 D5 .5 C5 .5 G4 2 | A4 1.5 C5 .5 D5 2 | C5 3 r 1 | D5 1.5 C5 .5 A4 1 F4 1 | A4 1 C5 3 | D5 1.5 C5 .5 Bb4 1 A4 1 | G4 4') },
      A2: { ch: 'Fmaj9 Cadd9/E Dm9 Am7 Bbmaj9 F/A Gm9,C Fadd9', mel: line('A4 1.5 C5 .5 F5 2 | E5 1 D5 .5 C5 .5 G4 2 | A4 1.5 C5 .5 D5 2 | C5 3 r 1 | D5 1.5 C5 .5 A4 1 F4 1 | A4 1 C5 3 | Bb4 1 A4 1 G4 1 E4 1 | F4 4') },
      B: { ch: 'Dm9 Bbmaj9 Fmaj9 Cadd9 Gm9 Dm9/F Bbmaj9 Csus4,C', mel: line('F5 1.5 E5 .5 D5 1 A4 1 | D5 3 C5 1 | A4 1.5 C5 .5 F5 1 G5 1 | E5 3 r 1 | D5 1.5 F5 .5 A5 2 | G5 1 F5 1 D5 2 | D5 1.5 C5 .5 A4 1 C5 1 | G4 2 C5 2') },
    },
    parts: {
      arp: arp('piano', [0, 1, 3, 4, 3, 1, 2, 3], 0.5, 0.34, { hold: 4 }), thin: arp('piano', [0, null, 1, null, 3, null, 4, null], 0.5, 0.4, { hold: 5 }), harp: arp('harp', [0, 2, 3, 4, 5, 4, 3, 2], 0.5, 0.44, { hold: 4 }),
      pad: pad('str', 0.3, { a: 1.4, r: 2 }), air: pad('str', 0.26, { a: 1.6, r: 2.2, lo: 60, hi: 78 }), low: root('low', 0.4, { a: 0.7 }), piano: lead('piano', 0.7), flute: lead('flute', 0.5), gaya: lead('gaya', 0.56), vln: lead('vln', 0.42), vcm: lead('vc', 0.5, { up: -12 }), bell: bells([[1, 2, 'G5', 0.4], [3, 1.5, 'C6', 0.35], [6, 2, 'D6', 0.4]], 0.34, 'glock'),
    },
    forms: [
      [['I', 'thin air'], ['A', 'thin air piano'], ['A2', 'arp pad piano'], ['B', 'arp pad low vln'], ['A2', 'harp air gaya bell'], ['I', 'thin air bell']],
      [['I', 'harp air bell'], ['A', 'harp air flute'], ['B', 'thin pad low piano'], ['A2', 'arp pad low vcm'], ['I', 'thin air']],
    ],
  },
  // 늑대 숲, 도깨비 터, 장승 고개: 도깨비가 나무 뒤에서 뒤꿈치를 들고 따라온다. 뜯는 현과 나무 소리, 능청스러운 피리
  wood: {
    bpm: 104, beats: 4, swing: 0.6, duck: 'piri gaya flute pz vln cnt',
    secs: {
      I: { ch: 'Gm Gm Eb D7', cnt: line('G4 .5 Bb4 .5 r .5 D5 .5 C5 .5 Bb4 .5 G4 1 | r 4 | G4 .5 Bb4 .5 r .5 Eb5 .5 D5 .5 Bb4 .5 G4 1 | F#4 1 A4 1 C5 .5 A4 .5 D4 1') },
      A: { ch: 'Gm Gm Eb D7 Gm Cm D7 Gm', mel: line('G4 .5 Bb4 .5 D5 .5 r .5 C5 .5 Bb4 .5 G4 1 | Bb4 .5 C5 .5 D5 1 F5 .5 D5 .5 C5 1 | Bb4 .5 Eb5 .5 G5 .5 r .5 F5 .5 Eb5 .5 Bb4 1 | A4 1 F#4 1 D4 1 r 1 | G4 .5 Bb4 .5 D5 .5 r .5 F5 .5 D5 .5 Bb4 1 | Eb5 .5 D5 .5 C5 1 G4 .5 C5 .5 Eb5 1 | D5 .5 C5 .5 A4 .5 F#4 .5 A4 1 C5 1 | Bb4 .5 A4 .5 G4 1 r 2'), cnt: line('r 4 | r 4 | r 4 | r 2 D4 .5 F#4 .5 A4 .5 C5 .5 | r 4 | r 4 | r 4 | r 2 G4 .5 D5 .5 G5 1') },
      B: { ch: 'Eb F Gm Gm Cm Eb D7 D7', mel: line('G5 2 Eb5 1 G5 1 | F5 2.5 G5 .5 A5 1 | Bb5 2 A5 .5 G5 .5 D5 1 | G5 3 r 1 | Eb5 2 C5 1 Eb5 1 | G5 1.5 F5 .5 Eb5 1 Bb4 1 | A4 1 C5 1 F#5 1 D5 1 | A5 2 F#5 1 D5 1'), cnt: line('r 4 | r 4 | r 4 | r 1 D5 .5 Bb4 .5 G4 .5 A4 .5 Bb4 1 | r 4 | r 4 | r 4 | r 2 A4 .5 C5 .5 D5 1') },
      C: { ch: 'Gm Gm Cm D7', cnt: line('r .5 D5 .5 r .5 D5 .5 C5 .5 D5 .5 Bb4 1 | r .5 G4 .5 r .5 Bb4 .5 A4 .5 Bb4 .5 G4 1 | r .5 Eb5 .5 r .5 Eb5 .5 D5 .5 Eb5 .5 C5 1 | A4 .5 C5 .5 D5 .5 F#5 .5 A5 1 D5 1') },
    },
    parts: {
      ...hunt({ ...HOP, pat: [2, null, 3, 2, 4, null, 3, 2], acc: [1, 0, 0.6, 0.5, 0.9, 0, 0.7, 0.5], up: 12, low: [0, 0, 1, 0, 0, 0, 2, 1], tune: 'horn', tv: 0.66, drum: [[0, 0, 1], [1.5, 0, 0.5], [2.5, 1, 0.7]] }),
      walk: bass([[0, 0, 0.7, 1], [1, 1, 0.5, 0.7], [2, 0, 0.7, 0.9], [3, 2, 0.4, 0.6], [3.5, 1, 0.4, 0.5]], 0.86, 'pizz', { from: 36 }), chop: comp('pizz', [[1, 0.3, 0.8], [2.5, 0.3, 0.7], [3, 0.3, 0.5]], 0.36, { roll: 0 }), harp: arp('harp', [0, null, 3, null, 4, null, 3, 5], 0.5, 0.4, { hold: 3 }),
      dark: pad('str', 0.26, { a: 1, lo: 48, hi: 68 }), high: pad('str', 0.24, { a: 1.2, r: 1.6, lo: 67, hi: 84 }), low: root('low', 0.42), hum: guide('horn', 0.34, { from: 53 }),
      piri: lead('piri', 0.58), flute: lead('flute', 0.62), gaya: lead('gaya', 0.8), pz: lead('pizz', 0.66), vln: lead('vln', 0.52), vharm: harm('str', 0.32), cnt: lead('pizz', 0.5, { key: 'cnt' }), gcnt: lead('gaya', 0.6, { key: 'cnt' }), pcnt: lead('piri', 0.44, { key: 'cnt' }), glock: lead('glock', 0.18, { up: 12 }),
      tick: beat({ wood: [[0.5, 0.26], [2, 0.3], [3.5, 0.2]], clave: [[1, 0.14], [2.75, 0.16]], shake: [[0.5, 0.1], [1.5, 0.13], [2.5, 0.1], [3.5, 0.14]] }, 0.85), hop: beat({ kung: [[0, 0.6], [1.5, 0.3], [2.5, 0.46]], deok: [[1, 0.2], [3, 0.28], [3.5, 0.14]], wood: [[0.5, 0.24], [2, 0.28]], shake: [[0.5, 0.1], [1.5, 0.13], [2.5, 0.1], [3.5, 0.14]] }, 1.3, { fill: { kung: [[0, 0.6], [2, 0.4]], deok: [[2.5, 0.3], [3, 0.36], [3.5, 0.4]], wood: [[1, 0.3], [1.5, 0.34]] } }), rise: rise(0.24),
    },
    forms: [
      [['I', 'walk tick cnt'], ['A', 'walk chop tick piri'], ['C', 'walk hop gcnt'], ['A', 'walk chop hop gaya cnt low'], ['B', 'harp dark low vln vharm hop'], ['A', 'walk chop hop flute glock hum cnt'], ['I', 'dark harp pcnt']],
      [['I', 'dark walk pcnt'], ['A', 'walk tick pz glock'], ['B', 'harp high low flute tick'], ['C', 'walk hop cnt'], ['A', 'walk chop hop piri gcnt dark'], ['B', 'walk harp dark vln hum hop rise'], ['C', 'walk tick gcnt high']],
      [['C', 'harp tick gcnt high:.7'], ['A', 'walk chop tick gaya pcnt'], ['I', 'dark walk tick cnt'], ['B', 'harp dark low piri vharm hop'], ['A', 'walk chop hop vln glock cnt'], ['C', 'walk hop pcnt gcnt:.6'], ['A', 'walk tick flute low']],
    ],
  },
  // 여우고개, 바람벌, 열두 고개: 홀리는 세 박 춤. 가야금이 돌고 바이올린이 한숨처럼 미끄러진다
  maple: {
    bpm: 108, beats: 3, rub: 0.04, duck: 'gaya flute piri vln vharm cnt hcnt v8 vcm',
    secs: {
      I: { ch: 'Am F Dm Esus4', cnt: line('A4 .5 C5 .5 E5 1 C5 1 | A4 .5 C5 .5 F5 1 C5 1 | D5 .5 F5 .5 A5 1 F5 1 | E5 1 B4 1 A4 1') },
      A: { ch: 'Am F C G Dm Am F Esus4,E', mel: line('E5 2 A5 1 | C6 2 B5 .5 A5 .5 | G5 2 E5 1 | D5 3 | F5 2 A5 1 | E5 2 C5 1 | A4 1 C5 1 F5 1 | E5 3'), cnt: line('r 3 | r 3 | r 3 | r .5 G4 .5 B4 .5 D5 .5 G5 1 | r 3 | r 3 | r 3 | r .5 E4 .5 A4 .5 B4 .5 E5 1') },
      A2: { ch: 'Am F C G Dm Am F,G Am', mel: line('E5 2 A5 1 | C6 2 B5 .5 A5 .5 | G5 2 E5 1 | D5 3 | F5 1 A5 1 D6 1 | C6 2 A5 1 | A5 1.5 B5 1.5 | A5 3'), cnt: line('r 3 | r 3 | r 3 | r .5 G4 .5 B4 .5 D5 .5 G5 1 | r 3 | r 3 | r 3 | r .5 A4 .5 C5 .5 E5 .5 A4 1') },
      B: { ch: 'F G Em7 Am F G C Esus4,E', mel: line('A5 1 C6 1 A5 1 | B5 2 G5 1 | G5 1 B5 1 G5 1 | E5 3 | F5 1 A5 1 C6 1 | D6 2 B5 1 | G5 1 C6 1 E6 1 | B5 3'), cnt: line('r 3 | r 3 | r 3 | r .5 A4 .5 C5 .5 E5 .5 A5 1 | r 3 | r 3 | r 3 | r .5 E4 .5 G#4 .5 B4 .5 E5 1') },
      C: { ch: 'Dm Am E Am Dm Am Bm7 E', mel: line('A4 1 D5 1 F5 1 | E5 2 C5 1 | B4 1 E5 1 G#5 1 | A5 3 | F5 1 E5 1 D5 1 | C5 1 E5 1 A5 1 | F#5 1 D5 1 B4 1 | E5 3') },
    },
    parts: {
      ...hunt({ ...WHIRL, pat: [2, 3, 4, 5, 4, 3, 2, 3, 4, 5, 6, 4], acc: [1, 0.45, 0.6, 0.5, 0.9, 0.5, 0.6, 0.5, 0.9, 0.5, 0.65, 0.5], low: [0, 0, 2, 0, 1, 0], lacc: [1, 0.5, 0.7, 0.85, 0.7, 0.5], drum: [[0, 0, 1], [1.5, 1, 0.5]], tune: 'vln', tup: 0, tv: 0.74, hum: 'brass' }),
      turn: arp('gaya', [0, 2, 3, 4, 3, 2], 0.5, 0.35, { hold: 3 }), harp: arp('harp', [0, 3, 4, 5, 4, 3], 0.5, 0.46, { hold: 4 }), waltz: both(bass([[0, 0, 0.9, 1]], 0.8, 'pizz', { from: 36 }), comp('pizz', [[1, 0.4, 0.8], [2, 0.4, 0.65]], 0.32, { roll: 0 })),
      pad: pad('str', 0.32, { a: 0.7 }), air: pad('str', 0.28, { a: 1.1, r: 1.6, lo: 62, hi: 80 }), low: root('low', 0.46), hum: guide('horn', 0.34, { from: 57 }),
      gaya: lead('gaya', 0.8), flute: lead('flute', 0.62), piri: lead('piri', 0.5), vln: lead('vln', 0.62, { a: 0.05 }), v8: lead('vln', 0.28, { up: 12 }), vcm: lead('vc', 0.6, { up: -12 }), vharm: harm('str', 0.36), cnt: lead('gaya', 0.5, { key: 'cnt' }), hcnt: lead('harp', 0.54, { key: 'cnt' }),
      soft: beat({ kung: [[0, 0.44]], deok: [[1, 0.12], [2, 0.18]], shake: [[1, 0.1], [2, 0.12]] }, 1.35), drum: beat({ kung: [[0, 0.66], [1.5, 0.26]], deok: [[1, 0.2], [2, 0.32], [2.5, 0.16]], shake: [[0, 0.08], [0.5, 0.07], [1, 0.12], [1.5, 0.07], [2, 0.14], [2.5, 0.1]] }, 1.4, { alt: { kung: [[0, 0.6], [1, 0.3]], deok: [[1.5, 0.2], [2, 0.34], [2.75, 0.18]], shake: [[0, 0.08], [0.5, 0.07], [1, 0.12], [1.5, 0.07], [2, 0.14], [2.5, 0.1]] } }),
      rise: rise(0.26), gliss: gliss(0.42), bell: bells([[0, 1, 'E6', 0.4], [3, 1, 'D6', 0.4], [7, 1, 'B5', 0.4]], 0.34, 'glock'),
    },
    forms: [
      [['I', 'turn air'], ['A', 'turn air vln low:.7'], ['A2', 'turn waltz soft flute cnt'], ['C', 'harp pad vcm low'], ['B', 'harp waltz drum vln vharm hum low'], ['A2', 'turn waltz drum vln v8 vharm low hcnt gliss'], ['I', 'harp air bell cnt']],
      [['I', 'harp soft cnt'], ['A', 'harp waltz:.8 soft gaya'], ['B', 'turn pad flute low soft'], ['A', 'turn waltz drum piri hcnt low'], ['C', 'turn air vln'], ['A2', 'harp waltz drum vln vharm hum low cnt'], ['I', 'turn air bell']],
      [['C', 'turn pad flute low:.7'], ['A2', 'harp waltz soft vln cnt'], ['I', 'turn soft air hcnt'], ['B', 'turn waltz drum piri vharm pad low'], ['A', 'harp pad vcm low cnt soft'], ['A2', 'turn waltz drum gaya v8 hum low hcnt'], ['C', 'harp air vln bell']],
    ],
  },
  // 이무기 늪, 옛 성터, 호랑이언덕, 저승 어귀: 셋-셋-둘로 절뚝이는 큰북 위에서 피리가 운다
  wild: {
    bpm: 100, beats: 4, duck: 'piri flute gaya vcm cnt horn',
    secs: {
      I: { ch: 'Cm Cm Ab Gsus4', cnt: line('r 2 G4 .5 C5 .5 Eb5 1 | D5 1.5 C5 .5 G4 2 | r 2 Ab4 .5 C5 .5 Eb5 1 | D5 4') },
      A: { ch: 'Cm Cm Ab Ab Fm Cm Ab,Bb Gsus4,G', mel: line('G4 1.5 C5 .5 Eb5 2 | D5 1 Eb5 .5 D5 .5 C5 2 | Eb5 1.5 C5 .5 Ab4 1 C5 1 | G4 4 | Ab4 1.5 C5 .5 F5 2 | Eb5 1.5 D5 .5 C5 1 G4 1 | C5 1 Eb5 1 D5 1 F5 1 | D5 4'), cnt: line('r 4 | r 4 | r 4 | r 1 C5 .5 Ab4 .5 Eb4 .5 G4 1.5 | r 4 | r 4 | r 4 | r 1 G4 .5 C5 .5 D5 .5 B4 .5 G4 1') },
      A2: { ch: 'Cm Cm Ab Ab Fm Cm Ab,G Cm', mel: line('G4 1.5 C5 .5 Eb5 2 | F5 1 Eb5 .5 D5 .5 C5 2 | Ab5 1.5 G5 .5 Eb5 1 C5 1 | G5 4 | Ab5 1.5 G5 .5 F5 1 C5 1 | Eb5 1.5 D5 .5 C5 1 G4 1 | Ab4 1 C5 1 D5 1 B4 1 | C5 4'), cnt: line('r 4 | r 4 | r 4 | r 1 Eb5 .5 C5 .5 Ab4 .5 G4 1.5 | r 4 | r 4 | r 4 | r 1 G4 .5 Eb4 .5 C4 2') },
      B: { ch: 'Ab Bb Gm Cm Fm Bb Eb Gsus4,G', mel: line('Eb5 2 C5 1 Eb5 1 | F5 3 D5 1 | D5 1 G5 1 F5 1 D5 1 | Eb5 3 r 1 | Ab5 2 G5 .5 F5 .5 C5 1 | F5 2 D5 1 Bb4 1 | G4 1 Bb4 1 Eb5 1 G5 1 | G5 2 D5 2') },
      C: { ch: 'Cm Fm/C Cm Gsus4', cnt: line('C5 .5 r 1 C5 .5 Eb5 .5 D5 .5 C5 1 | C5 .5 r 1 C5 .5 F5 .5 Eb5 .5 C5 1 | G5 .5 r 1 F5 .5 Eb5 .5 D5 .5 C5 1 | D5 1 C5 .5 D5 .5 G4 2') },
    },
    parts: {
      ...hunt({ ...LIMP, pat: [2, 2, 3, 2, 2, 3, 2, 4], acc: [1, 0.5, 0.5, 1, 0.5, 0.5, 0.95, 0.6], step: 0.5, up: 12, low: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 1, 0], lacc: [1, 0.35, 0.4, 0.4, 0.4, 0.35, 0.95, 0.4, 0.4, 0.35, 0.4, 0.4, 0.9, 0.4, 0.5, 0.45], lstep: 0.25, drum: [[0, 0, 1], [1.5, 0, 0.8], [3, 1, 0.8]], tune: 'tbn', tv: 0.96, hv: 0.44, hum: 'brass' }),
      drone: root('low', 0.6, { two: 1, a: 0.6 }), dark: pad('str', 0.32, { a: 1.2, lo: 48, hi: 67 }), choir: pad('choir', 0.32, { a: 1.2, lo: 48, hi: 69 }), hum: guide('brass', 0.4, { from: 51, a: 0.5 }), high: pad('str', 0.24, { a: 1.5, r: 2, lo: 67, hi: 84 }),
      limp: ost([0, 0, 2, 0, 0, 2, 0, 1], [1, 0.4, 0.4, 0.9, 0.4, 0.4, 0.8, 0.5], 0.5, 0.66), creep: ost([0, null, null, 2, null, null, 1, null], [1, 0, 0, 0.8, 0, 0, 0.7, 0], 0.5, 0.74, { i: 'pizz' }), harp: arp('harp', [0, null, null, 3, null, null, 4, null], 0.5, 0.5, { hold: 5 }),
      piri: lead('piri', 0.66), flute: lead('flute', 0.6), gaya: lead('gaya', 0.76), vcm: lead('vc', 0.66, { up: -12 }), horn: lead('horn', 0.6, { up: -12 }), vharm: harm('str', 0.32), cnt: lead('gaya', 0.54, { key: 'cnt' }), pcnt: lead('piri', 0.5, { key: 'cnt' }),
      heart: beat({ buk: [[0, 0.6], [1.5, 0.4], [3, 0.44]], rim: [[2.25, 0.08], [3.5, 0.08]] }, 0.8, { every: 2 }), drum: beat({ buk: [[0, 0.8], [1.5, 0.6], [3, 0.6]], tom: [[1, 0.2], [2, 0.3], [2.5, 0.22], [3.5, 0.36]], rim: [[0.75, 0.1], [2.25, 0.12]], shake: [[0, 0.1], [1.5, 0.12], [3, 0.14]] }, 0.85, { fill: { buk: [[0, 0.8], [1.5, 0.6]], tom: [[2, 0.3], [2.5, 0.36], [3, 0.44], [3.25, 0.4], [3.5, 0.55]] } }),
      timp: timp([[0, 0, 1], [3, 1, 0.6]], 0.44), boom: boom(0.6, 0.4), rise: rise(0.34), roll: roll(0.4), bell: bells([[1, 2, 'G5', 0.4], [3, 1, 'D6', 0.35]], 0.3),
    },
    forms: [
      [['I', 'drone dark heart pcnt'], ['A', 'drone creep heart piri'], ['C', 'limp drone drum cnt'], ['A2', 'limp drone dark drum vcm cnt'], ['B', 'limp drone hum choir drum horn vharm rise'], ['A', 'limp drone dark drum flute timp'], ['I', 'drone high harp cnt']],
      [['I', 'drone choir harp bell'], ['A', 'drone harp dark gaya'], ['A2', 'limp drone drum piri choir:.8'], ['C', 'creep heart pcnt'], ['B', 'limp drone dark drum horn choir timp boom roll'], ['A2', 'limp drone hum drum piri vharm cnt'], ['I', 'drone creep heart']],
      [['C', 'drone creep heart cnt'], ['A', 'limp drone dark drum vcm pcnt'], ['I', 'drone high harp cnt heart'], ['B', 'drone creep choir flute heart hum'], ['A2', 'limp drone dark drum gaya vharm timp'], ['C', 'limp drone drum pcnt'], ['A', 'drone dark harp heart piri']],
    ],
  },
  // 흰뫼와 북쪽 땅: 하프와 글로켄이 눈송이처럼 떨어지고, 가락은 겨울 속에서 봄을 기다린다
  snow: {
    bpm: 84, beats: 3, rub: 0.06, duck: 'flute gaya harp vln vharm v8 cnt piano fall',
    secs: {
      I: { ch: 'Emaj9 C#m9 Amaj9 B9sus', cnt: line('r 3 | r 1 B4 .5 C#5 .5 E5 1 | r 3 | r 1 F#5 .5 E5 .5 B4 1') },
      A: { ch: 'Emaj9 C#m9 Amaj9 E/G# F#m9 C#m9 Amaj9 B9sus', mel: line('B4 1 E5 1 F#5 1 | G#5 2 F#5 1 | E5 1 C#5 .5 E5 .5 B4 1 | B4 3 | C#5 1 E5 1 F#5 1 | B5 1.5 G#5 .5 E5 1 | F#5 1.5 E5 .5 C#5 1 | F#5 3'), cnt: line('r 3 | r 3 | r 3 | r 1 G#4 .5 B4 .5 E5 1 | r 3 | r 3 | r 3 | r .5 F#4 .5 A4 .5 B4 .5 C#5 .5 E5 .5') },
      A2: { ch: 'Emaj9 C#m9 Amaj9 E/G# F#m9 C#m9 B9sus Emaj9', mel: line('B4 1 E5 1 F#5 1 | G#5 2 F#5 1 | E5 1 C#5 .5 E5 .5 B4 1 | B4 3 | C#5 1 E5 1 G#5 1 | B5 1.5 G#5 .5 E5 1 | F#5 1 E5 1 C#5 1 | E5 3'), cnt: line('r 3 | r 2 B4 .5 G#4 .5 | r 3 | r 1 G#4 .5 B4 .5 E5 1 | r 3 | r 3 | r 3 | r 1 B4 .5 G#4 .5 E4 1') },
      B: { ch: 'Amaj9 E/G# F#m9 B9sus Amaj9 C#m9 F#m9 B9sus,B', mel: line('G#5 1 B5 1 C#6 1 | B5 2 G#5 1 | F#5 1.5 G#5 .5 E5 1 | F#5 3 | E5 1 G#5 1 B5 1 | C#6 2 B5 1 | G#5 1 F#5 1 E5 1 | F#5 3'), cnt: line('r 3 | r 3 | r 3 | r .5 B4 .5 C#5 .5 E5 .5 C#5 .5 B4 .5 | r 3 | r 3 | r 3 | r 3') },
      C: { ch: 'C#m9 Amaj9 E B C#m9 Amaj9 F#m9 B', mel: line('C#5 2 G#5 1 | E5 2 C#5 1 | B4 1 E5 1 G#5 1 | F#5 3 | E5 1 G#5 1 C#6 1 | B5 2 A5 .5 G#5 .5 | A5 1 F#5 1 C#5 1 | D#5 3') },
    },
    parts: {
      ...hunt({ ...BLIZ, pat: [2, 3, 4, 5, 4, 3, 2, 3, 4, 6, 5, 3], acc: [1, 0.5, 0.6, 0.55, 0.9, 0.5, 0.95, 0.5, 0.6, 0.55, 0.85, 0.5], up: 0, low: [0, 0, 0, 0, 0, 0], lacc: [1, 0.5, 0.6, 0.9, 0.5, 0.7], drum: [[0, 0, 1], [1.5, 1, 0.6]], tune: 'horn', tv: 0.82 }),
      fall: arp('glock', [6, null, 5, 4, null, 5, 6, 5, null, 3, 4, null], 0.5, 0.17, { up: 24, hold: 4 }), harp: arp('harp', [0, 2, 3, 4, 5, 4, 1, 2, 4, 6, 5, 4], 0.5, 0.52, { hold: 4 }), thin: arp('harp', [0, null, 3, null, 5, null], 0.5, 0.5, { hold: 5 }), pno: arp('piano', [0, null, 2, 3, 4, null], 0.5, 0.4, { hold: 5 }),
      air: pad('str', 0.34, { a: 1.5, r: 2.2, lo: 63, hi: 83 }), warm: pad('choir', 0.26, { a: 1.6, r: 2.2 }), pad: pad('str', 0.36, { a: 1, r: 1.6, grow: 0.3 }), full: pad('str', 0.48, { a: 0.5, hi: 78, f: 1 }), low: root('low', 0.48, { a: 0.5 }), deep: root('low', 0.6, { two: 1 }), hum: guide('horn', 0.36, { a: 0.5, from: 56 }),
      piano: lead('piano', 0.72, { leg: 1.3 }), flute: lead('flute', 0.62), gaya: lead('gaya', 0.68), vln: lead('vln', 0.58), v8: lead('vln', 0.3, { up: 12 }), vcm: lead('vc', 0.56, { up: -12 }), vharm: harm('str', 0.36), horn: lead('horn', 0.56, { up: -12 }), cnt: lead('gaya', 0.42, { key: 'cnt' }), hcnt: lead('harp', 0.54, { key: 'cnt' }),
      buk: beat({ buk: [[0, 0.5]], tom: [[2, 0.2], [2.5, 0.16]] }, 0.8, { every: 2 }), rise: rise(0.28), gliss: gliss(0.44), tri: beat({ tri: [[0, 0.12]] }, 0.8, { every: 2 }),
    },
    forms: [
      [['I', 'fall air'], ['A', 'thin air piano fall:.7'], ['A2', 'harp air low flute cnt'], ['C', 'pno pad vcm low'], ['B', 'harp full low vln vharm horn:.6 buk gliss'], ['A2', 'harp full deep vln v8 hum buk fall'], ['I', 'fall air hcnt']],
      [['I', 'fall warm cnt'], ['A', 'harp air gaya'], ['C', 'harp air vln low'], ['A2', 'thin warm flute hcnt tri'], ['B', 'harp pad low flute hum buk rise'], ['A', 'harp full low horn v8 vharm buk'], ['I', 'fall air thin']],
      [['C', 'harp warm flute low:.7'], ['A2', 'pno air vln cnt'], ['I', 'fall warm hcnt tri'], ['B', 'harp pad low vcm vharm buk'], ['A', 'thin air gaya fall:.6'], ['C', 'harp full low vln hum buk rise'], ['A2', 'harp pad low flute v8 cnt']],
    ],
  },
  // 해거름: 저물다 만 저녁. 셋과 둘로 나뉜 다섯 박이 꿈처럼 기우뚱거리고, 가야금이 자장가처럼 흔들린다
  dusk: {
    bpm: 96, beats: 5, key: 3, rub: 0.04, duck: 'flute gaya vln vharm cnt far piri vcm',
    secs: {
      I: { ch: 'Dm9 Bbmaj7 Dm9 Cadd9', cnt: line('r 3 A4 1 C5 1 | D5 5 | r 3 A4 1 D5 1 | E5 3 C5 2') },
      A: { ch: 'Dm9 Bbmaj7 Fadd9 Cadd9 Gm7 Dm/F Bbmaj7 Cadd9', mel: line('A4 3 D5 1 E5 1 | F5 3 D5 2 | C5 3 A4 1 C5 1 | E5 2 D5 1 C5 2 | Bb4 3 D5 1 F5 1 | A5 3 F5 2 | G5 2 F5 1 D5 2 | E5 5'), cnt: line('r 5 | r 5 | r 5 | r 3 G4 .5 C5 .5 E5 1 | r 5 | r 5 | r 5 | r 1 G4 .5 C5 .5 E5 1 D5 1 C5 1') },
      A2: { ch: 'Dm9 Bbmaj7 Fadd9 Cadd9 Gm7 Dm/F C Dm9', mel: line('A4 3 D5 1 E5 1 | F5 3 D5 2 | C5 3 F5 1 A5 1 | G5 3 E5 2 | F5 2 D5 1 Bb5 2 | A5 3 F5 2 | E5 2 C5 1 E5 2 | D5 5'), cnt: line('r 5 | r 5 | r 5 | r 3 G4 .5 C5 .5 E5 1 | r 5 | r 5 | r 5 | r 1 A4 .5 D5 .5 F5 1 E5 1 D5 1') },
      B: { ch: 'Bbmaj7 C Am7 Dm Bbmaj7 C F Asus4', mel: line('D5 2 F5 1 A5 2 | G5 3 E5 2 | C5 2 E5 1 G5 2 | F5 5 | D5 1 F5 1 A5 1 D6 2 | C6 3 G5 2 | A5 2 G5 1 F5 2 | E5 5') },
    },
    parts: {
      ...hunt({ ...FIVE, k: 0.95, pat: [2, 3, 4, 3, 5, 3, 2, 4, 3, 4], acc: [1, 0.5, 0.65, 0.5, 0.6, 0.5, 0.95, 0.5, 0.7, 0.5], step: 0.5, up: 0, low: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1], lacc: [1, 0.5, 0.5, 0.7, 0.5, 0.5, 0.95, 0.5, 0.7, 0.5], drum: [[0, 0, 1], [3, 1, 0.8]], tune: 'horn', tv: 0.76 }),
      sway: arp('gaya', [0, 2, 3, 4, 3, 2, 1, 3, 4, 3], 0.5, 0.46, { hold: 3 }), harp: arp('harp', [0, null, 3, 4, null, 3, 1, null, 4, 5], 0.5, 0.48, { hold: 4 }), pno: arp('piano', [0, null, 3, null, 4, null, 1, null, 3, null], 0.5, 0.42, { hold: 4 }),
      air: pad('str', 0.34, { a: 1.6, r: 2.2, lo: 60, hi: 79 }), pad: pad('str', 0.36, { a: 1.1, r: 1.6, grow: 0.3 }), warm: pad('choir', 0.28, { a: 1.6, r: 2.2 }), low: root('low', 0.5, { a: 0.5 }), hum: guide('horn', 0.36, { from: 57, a: 0.5 }),
      flute: lead('flute', 0.64), gaya: lead('gaya', 0.76), vln: lead('vln', 0.56), vcm: lead('vc', 0.6, { up: -12 }), piri: lead('piri', 0.48), vharm: harm('str', 0.34), cnt: lead('gaya', 0.5, { key: 'cnt' }), far: lead('flute', 0.42, { key: 'cnt' }),
      pulse: beat({ kung: [[0, 0.42], [3, 0.3]], deok: [[2, 0.1], [4, 0.14]], shake: [[1, 0.08], [2, 0.1], [4, 0.12]] }, 1.4), buk: beat({ buk: [[0, 0.5], [3, 0.36]], tom: [[2, 0.16], [4, 0.24]] }, 0.8), rise: rise(0.28), bell: bells([[0, 2, 'A5', 0.42], [2, 3, 'C6', 0.36], [4, 1, 'D6', 0.36], [6, 3, 'G5', 0.42]], 0.36, 'glock'),
    },
    forms: [
      [['I', 'sway air'], ['A', 'sway air flute'], ['A2', 'harp pad low gaya far pulse'], ['I', 'pno warm bell cnt'], ['B', 'harp sway:.7 pad low vln vharm hum buk rise'], ['A2', 'sway pad low vcm pulse cnt'], ['I', 'harp air bell']],
      [['I', 'pno air far'], ['A', 'harp air gaya'], ['B', 'sway warm low flute pulse'], ['A', 'harp pad low vln cnt buk'], ['I', 'sway warm'], ['A2', 'pno air piri cnt low'], ['I', 'sway air bell']],
    ],
  },
  // 미리내: 별이 흐르는 강. 여섯 박이 노 젓듯 흔들리고, 대금이 강 이쪽에서 부르면 해금 같은 바이올린이 저쪽에서 답한다
  starry: {
    bpm: 132, beats: 6, key: 1, rub: 0.05, duck: 'flute vln gaya vcm vharm cnt far fall v8',
    secs: {
      I: { ch: 'Fmaj9 Em7 Fmaj9 Am9', cnt: line('r 6 | r 2 B4 1 D5 1 G5 2 | r 6 | r 2 C5 1 E5 1 B4 2') },
      A: { ch: 'Fmaj9 G Em7 Am9 Dm9 Em7 Fmaj9 Gsus4,G', mel: line('C5 3 A4 1 C5 1 E5 1 | D5 4 B4 2 | G4 2 B4 1 D5 2 E5 1 | C5 6 | F5 3 E5 1 D5 1 A4 1 | B4 3 D5 1 E5 1 G5 1 | A5 3 G5 1 E5 2 | D5 6'), cnt: line('r 6 | r 6 | r 6 | r 2 E4 1 G4 1 B4 1 E5 1 | r 6 | r 6 | r 6 | r 1 G4 1 C5 1 B4 1 D5 1 G5 1') },
      A2: { ch: 'Fmaj9 G Em7 Am9 Dm9 Em7 Fmaj9,G Am9', mel: line('C5 3 A4 1 C5 1 E5 1 | D5 4 B4 2 | G4 2 B4 1 D5 2 E5 1 | C5 6 | F5 3 E5 1 D5 1 A4 1 | B4 3 D5 1 E5 1 G5 1 | C6 2 A5 1 B5 2 G5 1 | A5 6'), cnt: line('r 6 | r 6 | r 6 | r 2 E4 1 G4 1 B4 1 E5 1 | r 6 | r 6 | r 6 | r 2 E5 1 C5 1 B4 1 G4 1') },
      B: { ch: 'Dm9 G Cmaj9 Fmaj9 Dm9 Em7 Fmaj9 Esus4,E', mel: line('A5 2 F5 1 A5 1 C6 2 | B5 4 G5 2 | E5 2 G5 1 D5 2 E5 1 | C5 4 E5 1 G5 1 | F5 2 A5 1 E5 2 D5 1 | G5 3 B5 3 | C6 2 A5 1 G5 2 E5 1 | A5 3 G#5 3'), cnt: line('r 6 | r 6 | r 6 | r 2 A4 1 C5 1 E5 2 | r 6 | r 6 | r 6 | r 6') },
      C: { ch: 'Am9 Fmaj9 Cadd9 G Am9 Fmaj9 Dm9 Em7', cnt: line('A4 2 C5 1 E5 2 B4 1 | C5 4 A4 2 | G4 2 C5 1 D5 2 E5 1 | D5 4 B4 2 | A4 2 E5 1 G5 2 E5 1 | F5 1 E5 2 C5 3 | A4 2 D5 1 F5 2 E5 1 | D5 3 B4 3') },
    },
    parts: {
      ...hunt({ ...TIDE, k: 0.95, pat: [2, 3, 4, 5, 4, 3, 2, 4, 5, 6, 5, 4], acc: [1, 0.5, 0.6, 0.5, 0.75, 0.55, 0.95, 0.5, 0.6, 0.5, 0.8, 0.6], step: 0.5, up: 0, low: [0, 0, 0, 0, 0, 0], lacc: [1, 0.5, 0.6, 0.95, 0.5, 0.7], lstep: 1, drum: [[0, 0, 1], [3, 1, 0.7], [5, 0, 0.5]], tune: 'tpt', tup: -12, tv: 0.6 }),
      row: arp('harp', [0, 2, 3, 4, 3, 2], 1, 0.52, { hold: 3 }), run: arp('harp', [0, 2, 3, 4, 5, 6, 5, 4, 3, 5, 4, 3], 0.5, 0.42, { hold: 5 }), pno: arp('piano', [0, null, 3, 4, null, 2], 1, 0.44, { hold: 3 }), pluck: arp('gaya', [0, 2, 4, 3, 2, 4], 1, 0.42, { hold: 2 }),
      fall: arp('glock', [6, 5, null, 4, null, 3, 5, null, 4, null, 6, null], 0.5, 0.15, { up: 24, hold: 4 }),
      air: pad('str', 0.32, { a: 1.8, r: 2.6, lo: 62, hi: 82 }), warm: pad('choir', 0.28, { a: 1.8, r: 2.6 }), pad: pad('str', 0.38, { a: 1.2, r: 1.8, grow: 0.3 }), full: pad('str', 0.5, { a: 0.5, hi: 79, f: 1 }), low: root('low', 0.5, { a: 0.7 }), deep: root('low', 0.62, { two: 1 }), hum: guide('horn', 0.38, { a: 0.6, from: 57 }),
      flute: lead('flute', 0.66), vln: lead('vln', 0.58), v8: lead('vln', 0.3, { up: 12 }), vcm: lead('vc', 0.62, { up: -12 }), gaya: lead('gaya', 0.72), vharm: harm('str', 0.36), horn: lead('horn', 0.56, { up: -12 }), cnt: lead('gaya', 0.6, { key: 'cnt' }), far: lead('flute', 0.62, { key: 'cnt' }), pcnt: lead('piano', 0.78, { key: 'cnt' }), ccnt: lead('vc', 0.64, { key: 'cnt', up: -12 }),
      oar: beat({ kung: [[0, 0.4], [3, 0.26]], shake: [[2, 0.08], [5, 0.1]] }, 1.3), buk: beat({ buk: [[0, 0.56], [3, 0.36]], tom: [[2, 0.16], [5, 0.24]] }, 0.8), rise: rise(0.3), gliss: gliss(0.46), tri: beat({ tri: [[0, 0.12]] }, 0.8, { every: 2 }),
    },
    forms: [
      [['I', 'fall air'], ['A', 'row air flute'], ['C', 'pno warm ccnt low'], ['A2', 'run pad low vln cnt oar gliss'], ['B', 'run full deep vln vharm horn:.6 buk rise'], ['A2', 'row full deep flute v8 hum buk'], ['I', 'fall air pcnt']],
      [['I', 'pno warm far'], ['A', 'pluck air vln'], ['B', 'row warm low flute oar'], ['C', 'run pad low cnt hum buk rise'], ['A2', 'row pad deep vcm v8:.8 vharm buk'], ['I', 'fall warm cnt tri']],
      [['C', 'row air far'], ['A', 'pno air gaya low'], ['A2', 'run warm low flute vharm oar'], ['I', 'fall air tri'], ['B', 'run full deep vcm v8 hum buk gliss'], ['C', 'pluck warm pcnt low']],
    ],
  },
  // 까막재와 밤의 뱃속: 일곱 박이 절뚝이며 따라온다. 별이 있던 가락이 어둠에 삼켜져 반쪽만 남는다
  crow: {
    bpm: 108, beats: 7, key: -3, rub: 0.03, duck: 'piri flute vcm cnt piano gaya vln',
    secs: {
      I: { ch: 'Dm9 Ebmaj7/D Dm9 Gm6/D', cnt: line('r 7 | r 4 Bb4 1 D5 2 | r 7 | r 4 Bb4 1 G4 2') },
      A: { ch: 'Dm9 Dm9 Ebmaj7/D Ebmaj7/D Gm9 Dm/F Bbmaj7 Asus4,A', mel: line('D5 3 A4 1 F5 2 E5 1 | D5 4 r 1 C5 1 D5 1 | Eb5 3 D5 1 Bb4 3 | G4 4 Bb4 1 D5 2 | F5 3 D5 1 G5 2 F5 1 | A5 4 F5 3 | G5 2 F5 1 D5 1 Bb4 3 | D5 3 E5 1 C#5 3'), cnt: line('r 7 | r 4 A3 1 D4 1 F4 1 | r 7 | r 7 | r 7 | r 4 A4 1 F4 1 D4 1 | r 7 | r 7') },
      B: { ch: 'Bbmaj7 C Dm9 Gm9 Bbmaj7 C F Asus4,A', mel: line('F5 2 D5 2 A5 3 | G5 4 E5 3 | F5 2 A5 2 D6 3 | Bb5 3 A5 1 F5 3 | D5 2 F5 2 Bb5 3 | C6 4 G5 3 | A5 3 F5 1 C5 3 | D5 4 C#5 3'), cnt: line('r 7 | r 4 G4 1 C5 1 E5 1 | r 7 | r 7 | r 7 | r 4 E5 1 C5 1 G4 1 | r 7 | r 7') },
    },
    parts: {
      ...hunt({ ...SEVEN, pat: [2, 2, 3, 2, 2, 2, 4, 2, 2, 2, 3, 2, 5, 3], acc: [1, 0.45, 0.6, 0.45, 0.9, 0.45, 0.6, 0.45, 0.95, 0.45, 0.6, 0.7, 0.65, 0.5], step: 0.5, up: 0, low: [0, 0, 0, 0, 0, 0, 0], lacc: [1, 0.5, 0.85, 0.5, 0.95, 0.5, 0.6], lstep: 1, drum: [[0, 0, 1], [2, 0, 0.6], [4, 1, 0.8]], tune: 'tbn', tv: 0.86, hv: 0.36 }),
      drone: root('low', 0.62, { two: 1, a: 0.9, r: 1.6 }), choir: pad('choir', 0.36, { a: 1.6, r: 2.2, lo: 49, hi: 70 }), dark: pad('str', 0.34, { a: 1.4, r: 2, lo: 49, hi: 69 }), high: pad('str', 0.22, { a: 2, r: 2.4, lo: 70, hi: 86 }), full: pad('str', 0.46, { a: 0.4, f: 1 }), hum: root('tbn', 0.36, { a: 0.8, r: 1.4 }),
      limp: arp('pizz', [0, null, 2, null, 1, 3, null], 1, 0.62), peck: arp('gaya', [null, 3, null, 4, null, null, 2, 3, null, null, 4, null, null, 2], 0.5, 0.4, { hold: 1.4 }), pulse: ost([0, null, 0, null, 0, null, 0], [0.9, 0, 0.6, 0, 0.8, 0, 0.5], 1, 0.74), harp: arp('harp', [0, 3, 4, 2, 5, 4, 3], 1, 0.42, { hold: 3 }),
      piri: lead('piri', 0.5), flute: lead('flute', 0.52), vcm: lead('vc', 0.62, { up: -12 }), vln: lead('vln', 0.52), gaya: lead('gaya', 0.95), piano: lead('piano', 0.8, { leg: 1.5 }), cnt: lead('gaya', 0.98, { key: 'cnt' }), pcnt: lead('piano', 0.95, { key: 'cnt' }), vharm: harm('str', 0.34),
      heart: beat({ buk: [[0, 0.6], [0.66, 0.34]] }, 0.8), drum: beat({ buk: [[0, 0.62], [2, 0.4], [4, 0.54]], rim: [[1, 0.08], [3, 0.08], [6, 0.1]], tom: [[5, 0.18], [6, 0.24]] }, 0.8), roll: roll(0.32), rise: rise(0.28), bell: bells([[0, 4, 'A5', 0.5], [2, 2, 'D6', 0.4], [3, 5, 'Bb5', 0.36], [6, 4, 'F5', 0.45]], 0.4),
    },
    forms: [
      [['I', 'drone choir heart bell'], ['A', 'drone dark limp piano'], ['A', 'drone choir pulse drum vcm cnt'], ['I', 'drone peck high pcnt'], ['B', 'drone full harp drum vln vharm hum rise'], ['A', 'drone choir limp drum piri'], ['I', 'drone dark heart roll']],
      [['I', 'drone dark peck'], ['A', 'drone high harp flute heart'], ['B', 'drone choir pulse drum vcm hum'], ['I', 'drone choir limp cnt bell'], ['A', 'drone dark pulse peck drum gaya'], ['B', 'drone dark harp heart piano']],
    ],
  },
  // 던전: 낮은 울림과 심장 같은 북. 가락이 다 드러나지 않고 어둠 속에서 몇 음씩 떠오른다
  dun: {
    bpm: 76, beats: 4, key: -1, rub: 0.03, duck: 'piano piri flute gaya cnt vcm',
    secs: {
      I: { ch: 'Dmadd9 Dmadd9 Ebmaj7/D Ebmaj7/D' },
      A: { ch: 'Dmadd9 Dmadd9 Ebmaj7/D Ebmaj7/D Dmadd9 Bbmaj7/D Gm6/D Dsus2', mel: line('r 1 A4 1 D5 2 | F5 1 E5 3 | r 1 G4 1 D5 2 | Bb4 4 | r 1 A4 1 C5 1 D5 1 | A4 4 | G4 1.5 Bb4 .5 E4 2 | D4 4'), cnt: line('r 2 D3 .5 A3 1.5 | r 4 | r 2 D3 .5 G3 1.5 | r 4 | r 2 D3 .5 F3 1.5 | r 4 | r 2 E3 .5 D3 1.5 | r 4') },
      B: { ch: 'Gm Dm/F Eb Dm Gm Bb A7 Dm', mel: line('D5 2 Bb4 1 D5 1 | A4 3 F4 1 | G4 1 Bb4 1 Eb5 2 | D5 4 | G5 2 F5 .5 D5 .5 Bb4 1 | F5 2 D5 2 | E5 1 C#5 1 A4 1 G4 1 | A4 4'), cnt: line('r 4 | r 2 D4 .5 F4 .5 A4 1 | r 4 | r 1 A4 .5 F4 .5 D4 2 | r 4 | r 4 | r 4 | r 1 D4 .5 A3 .5 D3 2') },
    },
    parts: {
      ...hunt({ ...LIMP, k: 0.95, pat: [2, 2, 2, 2, 3, 2, 2, 2, 2, 2, 4, 2, 3, 2, 2, 2], acc: [1, 0.4, 0.45, 0.8, 0.4, 0.45, 0.9, 0.45], low: [0, 0, 0, 0, 0, 0, 0, 0], drum: [[0, 0, 1], [1.5, 0, 0.8], [3, 0, 0.8]], tune: 'tbn', tv: 0.7, hv: 0.42 }),
      drone: root('low', 0.66, { two: 1, a: 0.9, r: 1.6 }), choir: pad('choir', 0.38, { a: 1.6, r: 2.2, lo: 48, hi: 69 }), dark: pad('str', 0.32, { a: 1.6, r: 2.2, lo: 48, hi: 67 }), high: pad('str', 0.22, { a: 2, r: 2.4, lo: 69, hi: 86 }), hum: root('tbn', 0.36, { a: 1, r: 1.4 }),
      piano: lead('piano', 0.66, { leg: 1.6 }), oct: lead('piano', 0.3, { up: 12, leg: 1.6 }), piri: lead('piri', 0.46), flute: lead('flute', 0.5), gaya: lead('gaya', 0.66), vcm: lead('vc', 0.58, { up: -12 }), cnt: lead('gaya', 0.72, { key: 'cnt' }),
      heart: beat({ buk: [[0, 0.6], [0.66, 0.36]] }, 0.8, { every: 2 }), drum: beat({ buk: [[0, 0.6], [0.66, 0.38], [2.5, 0.36]], rim: [[1.5, 0.08], [3.5, 0.08]], tom: [[3, 0.16]] }, 0.8), pulse: ost([0, null, 0, null, 0, null, 0, 2], [0.8, 0, 0.5, 0, 0.65, 0, 0.5, 0.4], 0.5, 0.7), pluck: arp('pizz', [0, null, null, 3, null, 2, null, null], 0.5, 0.5), harp: arp('harp', [0, null, 3, null, 4, null, 5, null], 0.5, 0.44, { hold: 5 }), roll: roll(0.34),
      bell: bells([[0, 2, 'A5', 0.6], [1, 3, 'E6', 0.4], [3, 1, 'D6', 0.45], [5, 2, 'A5', 0.5], [6, 3, 'Bb5', 0.4]], 0.4),
    },
    forms: [
      [['I', 'drone choir heart bell'], ['A', 'drone dark heart piano oct'], ['I', 'drone pulse drum high'], ['A', 'drone dark pulse drum cnt vcm:.7'], ['B', 'drone choir harp drum piri'], ['A', 'drone choir heart flute bell']],
      [['I', 'drone dark heart high'], ['A', 'drone choir cnt pluck heart'], ['B', 'drone dark pulse drum vcm hum'], ['I', 'drone choir harp bell'], ['A', 'drone dark pluck drum gaya'], ['I', 'drone high heart roll']],
    ],
  },
  // 우리 집의 거문고: 주제 가락을 낮은 줄로 느리게 뜯고, 빈 줄을 울려 받친다
  geomungo: {
    bpm: 63, beats: 4, rub: 0.06,
    secs: { I: { ch: 'Dm9 Bbmaj9', mel: line('D4 1.5 A4 .5 D5 2 | r 1 C5 .5 A4 .5 F4 2') }, A: T('A'), A2: T('A2'), B: T('B') },
    parts: {
      mel: lead('gaya', 0.95, { up: -12 }), low: arp('gaya', [0, null, null, null, 1, null, null, null], 0.5, 0.62, { hold: 7 }), roll: arp('gaya', [0, null, 1, null, 2, null, 1, null], 0.5, 0.5, { hold: 5 }),
      tap: beat({ rim: [[0, 0.05], [2.5, 0.07]] }, 0.9),
    },
    forms: [[['I', 'mel low'], ['A', 'mel low'], ['A2', 'mel low tap'], ['B', 'mel roll tap'], ['A2', 'mel low']]],
  },
  // 비무장: 한 박을 셋으로 쪼갠 자진모리. 북과 채가 맞물려 돌고, 대금과 가야금이 장터처럼 흥겹게 주고받는다
  bimu: {
    bpm: 116, beats: 4,
    secs: {
      I: { ch: 'Dm Dm F C' },
      A: { ch: 'Dm Dm F C Dm Bbmaj7 Gm9,C Dm', mel: tri('A4 2 C5 1 D5 3 D5 2 C5 1 A4 3 | C5 2 A4 1 G4 3 A4 6 | C5 2 D5 1 F5 3 F5 2 D5 1 C5 3 | D5 2 C5 1 A4 2 G4 1 G4 6 | A4 2 C5 1 D5 3 F5 3 D5 3 | F5 2 G5 1 F5 2 D5 1 D5 3 F5 3 | G5 3 F5 2 D5 1 C5 2 D5 1 C5 2 A4 1 | D5 9 r 3'), cnt: tri('r 12 | r 6 D5 1 C5 1 A4 1 G4 1 A4 1 C5 1 | r 12 | r 6 G4 1 A4 1 C5 1 D5 1 C5 1 A4 1 | r 12 | r 12 | r 12 | r 3 A4 1 C5 1 D5 1 F5 1 D5 1 C5 1 A4 3') },
      B: { ch: 'Bbmaj7 C Am7 Dm Gm9 F Bb,C Asus4,A', mel: tri('F5 3 F5 2 G5 1 F5 3 D5 3 | G5 3 G5 2 A5 1 G5 6 | A5 2 G5 1 E5 3 G5 2 E5 1 C5 3 | D5 3 F5 3 A5 6 | D5 2 F5 1 G5 3 G5 2 F5 1 D5 3 | C5 2 D5 1 F5 3 A5 2 G5 1 F5 3 | D5 3 F5 3 G5 3 E5 3 | D5 3 E5 3 A4 6') },
      C: { ch: 'Dm C Bb C', cnt: tri('D5 1 C5 1 A4 1 D5 1 C5 1 A4 1 G4 2 A4 1 C5 3 | E5 1 D5 1 C5 1 E5 1 D5 1 C5 1 A4 2 C5 1 G4 3 | F5 1 D5 1 C5 1 F5 1 D5 1 C5 1 A4 2 C5 1 D5 3 | G4 1 A4 1 C5 1 D5 1 E5 1 G5 1 A5 6') },
    },
    parts: {
      gung: beat({ buk: [[0, 1], [1, 0.6], [2, 0.86], [3, 0.7]], deok: [[8 / 3, 0.42], [10 / 3, 0.46]], tom: [[4 / 3, 0.2], [5 / 3, 0.24], [11 / 3, 0.34]], shake: [[0, 0.16], [2 / 3, 0.09], [1, 0.12], [5 / 3, 0.09], [2, 0.14], [8 / 3, 0.09], [3, 0.12], [11 / 3, 0.1]] }, 0.95,
        { fill: { buk: [[0, 1], [1, 0.7], [2, 0.8], [7 / 3, 0.5], [8 / 3, 0.6], [3, 0.9]], deok: [[4 / 3, 0.4], [5 / 3, 0.44], [10 / 3, 0.5], [11 / 3, 0.56]], tom: [[2, 0.3], [7 / 3, 0.36], [8 / 3, 0.42], [3, 0.5], [10 / 3, 0.54], [11 / 3, 0.6]] } }),
      half: beat({ buk: [[0, 0.95], [2, 0.7]], deok: [[8 / 3, 0.36], [10 / 3, 0.4]], wood: [[1, 0.3], [3, 0.34]] }, 0.85), rise: rise(0.4), boom: boom(0.6), timp: timp([[0, 0, 1], [2, 1, 0.7]], 0.5),
      low: bass([[0, 0, 0.9, 1], [1, 0, 0.6, 0.7], [2, 1, 0.9, 0.85], [3, 2, 0.6, 0.7]], 0.72, 'spic', { from: 36 }), roll: arp('gaya', [0, 2, 3, 4, 3, 2, 1, 3, 4, 5, 4, 3], 1 / 3, 0.5, { hold: 2.2, from: 41 }), chop: ost([2, 4, 3, 2, 4, 3], [0.95, 0.42, 0.62, 0.8, 0.42, 0.66], 1 / 3, 0.6),
      pad: pad('str', 0.36, { a: 0.3, r: 0.5, f: 1 }), flute: lead('flute', 0.86), piri: lead('piri', 0.6), pluck: lead('gaya', 0.8), vln: lead('vln', 0.62), vharm: harm('str', 0.4, { f: 1 }), horn: lead('horn', 0.7, { up: -12 }), tpt: lead('tpt', 0.44), answer: lead('gaya', 0.72, { key: 'cnt' }), pans: lead('piri', 0.5, { key: 'cnt' }),
    },
    forms: [
      [['I', 'gung low rise'], ['A', 'gung low roll flute answer'], ['A', 'gung low chop pad piri pluck answer'], ['B', 'gung low chop pad vln vharm horn timp rise'], ['C', 'half answer roll'], ['A', 'gung low chop roll flute vln answer rise', 2], ['B', 'gung low chop pad flute horn tpt timp boom', 2], ['C', 'half low pans rise']],
    ],
  },
  // 우두머리: 주제 가락을 금관이 외치고, 현과 북이 숨 돌릴 틈 없이 몰아친다
  battle: {
    bpm: 148, beats: 4,
    secs: {
      I: { ch: 'Dm Dm Bb C' },
      A: { ch: 'Dm Dm Bb C Dm F Gm Asus4,A', mel: line('D5 1.5 A4 .5 D5 1 E5 1 | F5 1.5 E5 .5 D5 2 | F5 1 G5 .5 F5 .5 D5 1 Bb4 1 | G5 3 E5 1 | A5 1.5 G5 .5 F5 1 D5 1 | A5 1 C6 1 A5 2 | Bb5 1.5 A5 .5 G5 1 D5 1 | A5 2 E5 1 C#5 1') },
      A2: { ch: 'Dm Dm Bb C Dm F Bb,C Dm', mel: line('D5 1.5 A4 .5 D5 1 E5 1 | F5 1.5 E5 .5 D5 2 | F5 1 G5 .5 F5 .5 D5 1 Bb4 1 | G5 3 E5 1 | A5 1.5 G5 .5 F5 1 D5 1 | C6 1.5 A5 .5 F5 2 | D5 1 F5 1 G5 1 E5 1 | D5 4') },
      B: { ch: 'Bb C Dm Dm Gm C F Asus4,A', mel: line('D5 1 F5 1 Bb5 2 | C6 2 G5 1 E5 1 | A5 3 F5 1 | D5 .5 E5 .5 F5 .5 G5 .5 A5 2 | Bb5 2 A5 1 G5 1 | G5 2 C6 2 | A5 2 F5 1 A5 1 | D5 2 E5 2') },
      C: { ch: 'Dm Dm Eb Dm Dm Dm Bb C', cnt: line('A4 .5 D5 .5 r .5 D5 .5 C5 .5 A4 .5 G4 .5 A4 .5 | D5 .5 F5 .5 r .5 D5 .5 C5 .5 D5 .5 A4 1 | G4 .5 Bb4 .5 r .5 Bb4 .5 Eb5 1 D5 .5 Bb4 .5 | A4 3 r 1 | D5 .5 F5 .5 r .5 F5 .5 G5 .5 F5 .5 D5 .5 C5 .5 | D5 .5 A4 .5 r .5 A4 .5 C5 .5 D5 .5 F5 1 | F5 .5 D5 .5 r .5 D5 .5 F5 .5 G5 .5 A5 1 | G5 2 E5 1 G5 1') },
    },
    parts: {
      ost: ost([2, 2, 3, 2, 2, 4, 3, 2], [1, 0.5, 0.55, 1, 0.5, 0.55, 0.95, 0.6], 0.5, 0.72), run: ost([2, 3, 4, 3, 5, 4, 3, 4, 2, 3, 4, 5, 6, 5, 4, 3], [1, 0.5, 0.6, 0.5, 0.9, 0.5, 0.6, 0.5], 0.25, 0.7, { up: 12 }),
      low: ost([0, 0, 0, 0, 0, 0, 0, 0], [1, 0.5, 0.5, 1, 0.5, 0.5, 0.9, 0.6], 0.5, 0.86), riff: ost([0, null, 0, 0, null, 0, 2, 1], [1, 0, 0.6, 1, 0, 0.6, 0.9, 0.7], 0.5, 0.5, { i: 'tbn', hold: 0.75 }), deep: root('brass', 0.5, { a: 0.06, r: 0.3, f: 1, from: 38 }), pad: pad('str', 0.42, { a: 0.2, r: 0.4, f: 1 }), choir: pad('choir', 0.42, { a: 0.2, r: 0.5 }), stab: comp('brass', [[0, 0.35, 1], [1.5, 0.35, 0.8]], 0.42, { roll: 0, lo: 50, hi: 67, r: 0.12 }),
      horn: lead('horn', 0.95, { up: -12 }), hharm: harm('brass', 0.5, { up: -12, f: 1 }), tpt: lead('tpt', 0.62), vln: lead('vln', 0.78), v8: lead('vln', 0.44, { up: 12 }), vharm: harm('str', 0.44, { f: 1 }), flute: lead('flute', 0.6), piri: lead('piri', 0.72), cnt: lead('piri', 0.56, { key: 'cnt' }), gcnt: lead('gaya', 0.62, { key: 'cnt' }), vcnt: lead('spic', 0.6, { key: 'cnt' }),
      drum: beat({ buk: [[0, 1], [1.5, 0.8], [3, 0.9]], gran: [[0, 0.5]], tom: [[0.5, 0.2], [1, 0.26], [2, 0.5], [2.5, 0.3], [3.5, 0.5], [3.75, 0.34]], snare: [[1, 0.3], [2, 0.18], [3, 0.38]], shake: [[0, 0.14], [0.5, 0.1], [1, 0.16], [1.5, 0.1], [2, 0.14], [2.5, 0.1], [3, 0.16], [3.5, 0.12]] }, 0.6,
        { fill: { buk: [[0, 1], [1.5, 0.8], [2, 0.6], [3, 0.8]], gran: [[0, 0.5]], tom: [[0.5, 0.26], [1, 0.32], [2, 0.4], [2.25, 0.34], [2.5, 0.46], [2.75, 0.4], [3, 0.56], [3.25, 0.5], [3.5, 0.66], [3.75, 0.6]], snare: [[1, 0.3], [3, 0.3], [3.25, 0.26], [3.5, 0.38], [3.75, 0.36]] } }),
      half: beat({ buk: [[0, 0.9], [2.5, 0.5]], tom: [[1.5, 0.3], [3, 0.36], [3.5, 0.3]], kung: [[0, 0.5], [1.5, 0.5]], deok: [[1, 0.36], [2, 0.3], [3, 0.44], [3.5, 0.24]] }, 0.75), timp: timp([[0, 0, 1], [1.5, 0, 0.7], [3, 1, 0.8]], 0.62), boom: boom(0.85), rise: rise(0.5), roll: roll(0.6),
    },
    forms: [
      [['I', 'low drum boom rise'], ['A', 'low ost riff drum timp horn'], ['A2', 'low run deep pad drum timp vln vharm horn:.7 boom rise'], ['B', 'low run riff choir drum timp vln v8 hharm horn boom'], ['C', 'low half gcnt cnt roll'], ['A', 'low run deep choir drum timp tpt horn hharm boom'], ['I', 'low riff half stab rise'], ['B', 'low run deep pad drum timp tpt vln v8 choir boom'], ['A2', 'low run riff deep pad drum timp horn tpt vln v8 choir boom']],
      [['C', 'low half vcnt cnt roll'], ['A', 'low ost stab drum timp vln vharm boom'], ['B', 'low run deep choir drum timp horn hharm vln boom rise'], ['I', 'low riff half stab'], ['A2', 'low run deep pad drum timp piri vln horn boom'], ['C', 'low riff drum gcnt vcnt'], ['A2', 'low run riff deep choir drum timp horn tpt vln v8 boom']],
    ],
    // 우두머리의 힘이 얼마 남지 않으면: 한 음 올라가 모두 함께 몰아친다
    peak: [['A', 'low run riff deep choir drum timp horn tpt vln v8 hharm boom', 2], ['B', 'low run deep pad choir drum timp tpt horn vln v8 boom rise', 2], ['A2', 'low run riff deep choir drum timp horn tpt vln v8 hharm boom', 2], ['I', 'low run riff stab drum timp rise', 2]],
  },
  // 언덕의 주인들(산군, 첫 범, 동장군, 강철이 …): 한 박을 셋으로 짓밟는 무거운 걸음. 합창과 낮은 금관이 산처럼 막아선다
  doom: {
    bpm: 98, beats: 4,
    secs: {
      I: { ch: 'Cm Db Cm Db' },
      A: { ch: 'Cm Db Cm Bbm Ab Fm Db Gsus4,G', mel: tri('C5 3 G4 3 C5 3 Eb5 3 | F5 6 Ab5 3 F5 3 | G5 3 Eb5 2 D5 1 C5 6 | Db5 3 F5 3 Bb4 6 | C5 3 Eb5 3 Ab5 6 | Ab5 3 G5 2 F5 1 C5 6 | Ab4 3 Db5 3 F5 3 Ab5 3 | G5 6 D5 3 B4 3') },
      A2: { ch: 'Cm Db Cm Bbm Ab Fm Db,G Cm', mel: tri('C5 3 G4 3 C5 3 Eb5 3 | F5 6 Ab5 3 F5 3 | G5 3 Eb5 2 D5 1 C5 6 | Db5 3 F5 3 Bb5 6 | C6 3 Bb5 2 Ab5 1 Eb5 6 | F5 3 Ab5 3 C6 6 | Ab5 3 F5 3 D5 3 B4 3 | C5 9 r 3') },
      B: { ch: 'Ab Bb Gm Cm Fm Db Fm G', mel: tri('C6 6 Ab5 3 Eb5 3 | D6 6 Bb5 3 F5 3 | Bb5 3 G5 3 D5 6 | Eb5 2 F5 1 G5 3 C6 6 | Ab5 6 C6 3 Ab5 3 | F5 3 Ab5 3 Db6 6 | C6 3 Ab5 3 F5 6 | G5 9 r 3') },
      C: { ch: 'Cm Cm Db Db', cnt: tri('C5 2 C5 1 r 3 Eb5 2 D5 1 C5 3 | G4 2 G4 1 r 3 C5 6 | F5 2 F5 1 r 3 Ab5 2 F5 1 Db5 3 | Ab4 2 Ab4 1 r 3 Db5 6') },
    },
    parts: {
      chop: ost([2, 2, 2, 3, 2, 2, 2, 2, 4, 3, 2, 2], [1, 0.45, 0.6, 0.85, 0.45, 0.6, 0.95, 0.45, 0.65, 0.85, 0.5, 0.65], 1 / 3, 0.64), low: ost([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [1, 0.4, 0.55, 0.9, 0.4, 0.55, 1, 0.4, 0.55, 0.9, 0.5, 0.65], 1 / 3, 0.84), high: ost([4, 5, 6, 5, 4, 3], [0.9, 0.5, 0.65, 0.8, 0.5, 0.6], 1 / 3, 0.62, { up: 12 }),
      tread: bass([[0, 0, 0.8, 1], [2, 0, 0.8, 0.9], [11 / 3, 1, 0.3, 0.6]], 0.6, 'tbn', { from: 36 }), deep: root('brass', 0.56, { a: 0.08, r: 0.35, f: 1, from: 36 }), choir: pad('choir', 0.5, { a: 0.3, r: 0.6 }), pad: pad('str', 0.44, { a: 0.25, r: 0.5, f: 1 }), stab: comp('brass', [[0, 0.5, 1], [2, 0.5, 0.85]], 0.44, { roll: 0, lo: 48, hi: 66, r: 0.15 }),
      horn: lead('horn', 1, { up: -12 }), hharm: harm('brass', 0.54, { up: -12, f: 1 }), tpt: lead('tpt', 0.6), vln: lead('vln', 0.8), v8: lead('vln', 0.42, { up: 12 }), vharm: harm('str', 0.46, { f: 1 }), piri: lead('piri', 0.8), cnt: lead('piri', 0.62, { key: 'cnt' }), ccnt: lead('vc', 0.6, { key: 'cnt', up: -12 }), gcnt: lead('gaya', 0.7, { key: 'cnt' }),
      drum: beat({ gran: [[0, 0.8], [2, 0.55]], buk: [[0, 1], [2 / 3, 0.5], [1, 0.7], [2, 0.95], [8 / 3, 0.5], [3, 0.7], [11 / 3, 0.6]], tom: [[1 / 3, 0.2], [4 / 3, 0.3], [5 / 3, 0.36], [7 / 3, 0.24], [10 / 3, 0.44]], snare: [[1, 0.24], [3, 0.3]], shake: [[0, 0.12], [1, 0.14], [2, 0.12], [3, 0.14]] }, 0.64,
        { fill: { gran: [[0, 0.8], [3, 0.6]], buk: [[0, 1], [1, 0.8], [2, 0.7], [3, 1]], tom: [[2, 0.4], [7 / 3, 0.44], [8 / 3, 0.5], [3, 0.56], [10 / 3, 0.62], [11 / 3, 0.7]], snare: [[2, 0.2], [7 / 3, 0.22], [8 / 3, 0.26], [3, 0.3], [10 / 3, 0.34], [11 / 3, 0.4]] } }),
      march: beat({ gran: [[0, 0.7]], buk: [[0, 0.9], [1, 0.4], [2, 0.8], [11 / 3, 0.4]], rim: [[1, 0.16], [3, 0.2]] }, 0.8), timp: timp([[0, 0, 1], [2, 0, 0.9], [8 / 3, 0, 0.5], [3, 1, 0.7]], 0.66), boom: boom(0.95), rise: rise(0.5), roll: roll(0.6),
    },
    forms: [
      [['I', 'low march tread boom roll'], ['A', 'low tread march timp choir horn'], ['A2', 'low chop tread drum timp horn hharm vln boom rise'], ['C', 'low march cnt ccnt'], ['B', 'low chop deep choir drum timp vln v8 horn boom'], ['A', 'low chop stab drum timp tpt horn choir boom roll'], ['C', 'low high drum gcnt cnt stab rise'], ['B', 'low high chop deep choir pad drum timp tpt horn vln boom'], ['A2', 'low chop high tread choir drum timp horn hharm tpt vln v8 boom']],
      [['C', 'low march ccnt choir roll'], ['A2', 'low chop tread drum timp piri vharm boom'], ['B', 'low high deep choir drum timp horn hharm vln boom rise'], ['I', 'low stab march cnt roll'], ['A', 'low chop deep pad drum timp vln v8 horn boom'], ['A2', 'low chop high deep choir drum timp tpt horn hharm vln boom']],
    ],
    peak: [['A', 'low chop high deep choir drum timp horn tpt vln v8 hharm boom', 2], ['B', 'low chop high deep pad choir drum timp tpt horn vln v8 boom rise', 2], ['A2', 'low chop high tread deep choir drum timp horn tpt vln v8 hharm boom', 2], ['C', 'low high drum timp stab cnt ccnt rise', 2]],
  },
  // 우두머리를 쓰러뜨린 뒤의 짧은 울림: 주제의 첫머리를 밝은 조로
  win: {
    bpm: 112, beats: 4, rub: 0.12, once: true, secs: { A: { ch: 'D G,A Bm7,G D', mel: line('D5 .75 A4 .25 D5 1 E5 1 F#5 1 | G5 1.5 F#5 .5 E5 1 A5 1 | B5 1.5 A5 .5 G5 1 E5 1 | F#5 4') } },
    parts: { low: root('low', 0.7, { two: 1, f: 1 }), pad: pad('str', 0.56, { a: 0.12, f: 1, hi: 78 }), brass: root('brass', 0.5, { a: 0.05, f: 1, from: 38 }), horn: lead('horn', 0.9, { up: -12 }), hharm: harm('brass', 0.5, { up: -12, f: 1 }), tpt: lead('tpt', 0.7), vln: lead('vln', 0.7), harp: arp('harp', [0, 2, 3, 4, 5, 6, 5, 4], 0.25, 0.4, { hold: 5 }), timp: timp([[0, 0, 1], [2, 1, 0.7], [3, 0, 0.6]], 0.6), drum: beat({ buk: [[0, 0.9], [2, 0.6], [3, 0.5]], tom: [[2.5, 0.3], [3.5, 0.4]] }, 0.8, { fill: { buk: [[0, 1]], gran: [[0, 0.7]], crash: [[0, 0.5]], tri: [[0, 0.2]] } }), boom: boom(0.8) },
    forms: [[['A', 'low pad brass horn hharm tpt vln harp timp drum boom']]],
  },
};

// 한 구절을 소리 목록으로 푼다: [{ i 악기, m 음, t 박, d 박, v 세기, … }] 시간 차례로. up: 통째로 옮길 반음 수
const OPEN = new Map();
export function play(piece, name, parts, up = 0) {
  const memo = piece + name + parts + up; if (OPEN.has(memo)) return OPEN.get(memo);
  const P = PIECES[piece], sec = P.secs[name], beats = P.beats, syms = sec.ch.split(' '), key = (P.key ?? 0) + up;
  const chords = syms.flatMap((s, b) => { const l = s.split(','), d = beats / l.length; return l.map((sym, k) => ({ sym, c: chord(sym, key), t: b * beats + k * d, d })); });
  const S = { sec, bars: syms.length, beats, chords, up: key };
  const sw = (t) => { if (!P.swing) return t; const b = Math.floor(t + 1e-6), f = t - b; return b + (f < 0.5 ? f * 2 * P.swing : P.swing + (f - 0.5) * 2 * (1 - P.swing)); };
  // 구절 마지막 마디에서 조금씩 늦춘다(사람이 연주하듯). 마디가 beats * rub 만큼 길어진다
  const L = S.bars * beats, L0 = L - beats, wp = (t) => { const u = t - L0; return !P.rub || u <= 0 ? t : t + (P.rub * u * Math.min(u, beats)) / beats; }, at2 = (t) => wp(sw(t)), duck = P.ducks ||= new Set((P.duck || '').split(' '));
  const evs = parts.split(' ').flatMap((w) => {
    const [k, vol] = w.split(':'), g = vol === undefined ? 1 : Number(vol); if (!P.parts[k]) throw new Error(`${piece}: 모르는 조각 ${k}`); if (!g) return [];
    return P.parts[k](S).map((e) => { const t = at2(e.t); return { ...e, v: e.v * g, part: k, lay: duck.has(k) ? 3 : 0, t, d: at2(e.t + (e.d || 0)) - t, notes: e.notes && e.notes.map((n) => { const a = at2(e.t + n.t); return { m: n.m, t: a - t, d: at2(e.t + n.t + n.d) - a }; }) }; });
  });
  evs.sort((a, b) => a.t - b.t);
  const out = { evs, beats: wp(L) }; OPEN.set(memo, out); return out;
}
// 싸울 때 얹는 조각이 있는 곡인가
export const hunts = (piece) => !!PIECES[piece].parts.h1;
// 곡에 나오는 악기(사냥할 때 얹는 악기는 따로)
export function needs(piece, layers = false) {
  const P = PIECES[piece], l = new Set();
  for (const f of [...P.forms, ...(P.peak ? [P.peak] : [])]) for (const [s, p, up] of f) for (const e of play(piece, s, p, up).evs) l.add(e.i);
  if (layers && hunts(piece)) for (const s of Object.keys(P.secs)) for (const h of ['h1', 'h2']) for (const e of play(piece, s, h).evs) l.add(e.i);
  if (l.has('flute') || l.has('piri')) l.add('breath');
  return l;
}
