// 브이 손(handV)을 짓는다: 편 손과 쥔 손은 점의 차례가 같으니, 검지와 중지는 편 손에서, 나머지는 쥔 손에서 가져와 매끈하게 잇고 두 손가락을 벌린다.
//   node tools/vhand.mjs      (tools/wearpack.mjs 로 wear.bin 을 새로 만든 뒤에는 이것도 다시 돌린다)
import { readFileSync, writeFileSync } from 'node:fs';
const FILE = new URL('../client/src/models/wear/wear.bin', import.meta.url), SPREAD = [5, -23], LIFT = 14, KNUCKLE = 0.095, FINGER = 0.13, PALM = 0.07, TUCK = 0.072, SMALL = 0.84;
const THUMB = [[0.03, 0.035, 0.015], [0.12, 0.01, 0.07], [0.085, -0.032, 0.052]];      // 엄지: 뿌리, 쥔 손의 끝, 접어 넣을 끝 [손끝 쪽, 엄지 쪽, 손바닥 쪽]
const raw = readFileSync(FILE), h0 = raw.readUInt32LE(0), head = JSON.parse(raw.subarray(4, 4 + h0).toString()); let data = raw.buffer.slice(raw.byteOffset + 4 + h0, raw.byteOffset + raw.length);
if (head.parts.handV) { data = data.slice(0, head.parts.handV.pm[0]); delete head.parts.handV; }        // 앞서 지은 것은 늘 맨 끝에 있다
const { handO: PO, handG: PG } = head.parts, n = PO.n, idx = new Uint16Array(data, ...PO.idx);
if (n !== PG.n || !new Uint16Array(data, ...PG.idx).every((v, i) => v === idx[i])) throw new Error('두 손의 점 차례가 다르다');
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => a.map((v) => v / (Math.hypot(...a) || 1)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const turn = (p, k, a) => { const c = Math.cos(a), s = Math.sin(a), x = cross(k, p), d = dot(k, p) * (1 - c); return p.map((v, i) => v * c + x[i] * s + k[i] * d); };
const near = Array.from({ length: n }, () => new Set()); for (let k = 0; k < idx.length; k += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { near[idx[k + a]].add(idx[k + b]); near[idx[k + b]].add(idx[k + a]); }
const frame = (q) => { const a = unit(head.hand[q][0]), b0 = head.hand[q][1], b = unit(sub(b0, a.map((v) => v * dot(a, b0)))); return { a, b, c: cross(a, b), o: head.j[q].handL }; };
const load = (P, k, q, T, d) => { const s = new T(data, ...P[k + q]); return Array.from({ length: n }, (_, i) => [s[i * 3] / d, s[i * 3 + 1] / d, s[i * 3 + 2] / d]); };
// 손가락을 가른다: 마디 위로는 손가락마다 따로 떨어진 덩이가 된다. 그 사이 손바닥은 이웃의 평균으로 이어 준다
const { a, b, o } = frame('m'), open = load(PO, 'p', 'm', Int16Array, 16000), T = open.map((p) => dot(sub(p, o), a)), S = open.map((p) => dot(sub(p, o), b));
const lumps = (t) => { const seen = new Set(), out = []; for (let i = 0; i < n; i++) if (T[i] > t && !seen.has(i)) { const l = [i]; seen.add(i); for (const e of l) for (const j of near[e]) if (T[j] > t && !seen.has(j)) { seen.add(j); l.push(j); } out.push(l); } return out; }, mid = (l) => l.reduce((s, i) => s + S[i], 0) / l.length, top = (l) => Math.max(...l.map((i) => T[i]));
const parts = lumps(FINGER), fingers = parts.filter((l) => top(l) > 0.17).sort((p, q) => mid(q) - mid(p)), root = fingers.slice(0, 2).map(mid); if (fingers.length !== 3) throw new Error('손가락을 가르지 못했다');
const fixed = new Float32Array(n).fill(NaN); for (let i = 0; i < n; i++) if (T[i] < PALM) fixed[i] = -1; for (const l of parts) for (const i of l) fixed[i] = fingers.indexOf(l); const thumb = lumps(KNUCKLE).find((l) => top(l) < 0.15 && mid(l) > 0); for (const i of thumb) fixed[i] = -1;
const root1 = new Float32Array(n).fill(NaN); for (let i = 0; i < n; i++) if (T[i] < 0.03 || S[i] < 0.01 || fixed[i] >= 0) root1[i] = -1; for (const i of thumb) root1[i] = 0;
const field = (f, fixed) => { let w = Float32Array.from(fixed, (v) => (v === f ? 1 : 0)); for (let r = 0; r < 600; r++) { const q = w.slice(); for (let i = 0; i < n; i++) if (Number.isNaN(fixed[i])) { let s = 0; for (const j of near[i]) s += w[j]; q[i] = s / near[i].size; } w = q; } return w; }, W = [field(0, fixed), field(1, fixed)], W1 = field(0, root1);
// 손목의 테두리: 소매 속으로 조금 늘여, 팔을 들었을 때 소매 끝과 손 사이가 벌어지지 않게 한다
const edge = new Map(); for (let k = 0; k < idx.length; k += 3) for (const [x, y] of [[0, 1], [1, 2], [2, 0]]) { const p = idx[k + x], q = idx[k + y], e = Math.min(p, q) * 65536 + Math.max(p, q); edge.set(e, (edge.get(e) || 0) + 1); } const rim = new Set(); for (const [e, c] of edge) if (c === 1) { rim.add(e >> 16); rim.add(e & 65535); }
const part = { ...PO }, bufs = []; let at = data.byteLength; const store = (A) => { const q = Buffer.from(A.buffer), pad = Buffer.alloc((4 - (q.length % 4)) % 4), r = [at, A.length]; bufs.push(q, pad); at += q.length + pad.length; return r; };
// 여자 몸의 편 손은 손가락이 많이 굽어 있어 브이가 되지 않는다. 남자 손으로 지은 모양을 줄여 여자 손목의 자리와 방향에 놓는다
const F = frame('m'), O = open, G = load(PG, 'p', 'm', Int16Array, 16000), GN = load(PG, 'n', 'm', Int8Array, 127), from = (q, o) => o.map((v, j) => v + F.a[j] * q[0] + F.b[j] * q[1] + F.c[j] * q[2]);
const base = from(THUMB[0], F.o), u = unit(sub(from(THUMB[1], F.o), base)), v1 = unit(sub(from(THUMB[2], F.o), base)), tk = unit(cross(u, v1)), ta = Math.acos(dot(u, v1)), rad = Math.PI / 180;
const P = G.map((g, i) => {
  let p = O[i]; const w = W[0][i] + W[1][i], t = turn(sub(g, base), tk, ta * W1[i]).map((v, j) => v + base[j]);
  for (const f of [0, 1]) { const c = from([KNUCKLE, root[f], 0], F.o); p = turn(turn(sub(p, c), F.b, LIFT * rad * W[f][i]), F.c, SPREAD[f] * rad * W[f][i]).map((v, j) => v + c[j]); }
  return t.map((v, j) => v + (p[j] - v) * w - (rim.has(i) ? F.a[j] * TUCK : 0));
}), N = P.map(() => [0, 0, 0]);
for (let t = 0; t < idx.length; t += 3) { const [x, y, z] = [idx[t], idx[t + 1], idx[t + 2]], m = cross(sub(P[y], P[x]), sub(P[z], P[x])); for (const i of [x, y, z]) for (let j = 0; j < 3; j++) N[i][j] += m[j]; }
for (let i = 0; i < n; i++) N[i] = T[i] < 0.03 ? GN[i] : unit(N[i]);
for (const q of ['m', 'f']) {
  const E = frame(q), to = (v, k) => [0, 1, 2].map((j) => (E.a[j] * dot(v, F.a) + E.b[j] * dot(v, F.b) + E.c[j] * dot(v, F.c)) * k);
  part['p' + q] = store(Int16Array.from(P.map((p) => to(sub(p, F.o), q === 'f' ? SMALL : 1).map((v, j) => v + E.o[j])).flat(), (v) => Math.round(v * 16000))); part['n' + q] = store(Int8Array.from(N.map((m) => to(m, 1)).flat(), (v) => Math.round(v * 127)));
}
head.parts.handV = part; let h = Buffer.from(JSON.stringify(head)); h = Buffer.concat([h, Buffer.alloc((4 - ((h.length + 4) % 4)) % 4, 32)]); const len = Buffer.alloc(4); len.writeUInt32LE(h.length);
writeFileSync(FILE, Buffer.concat([len, h, Buffer.from(data), ...bufs])); console.log('handV', n, '점', (4 + h.length + at) >> 10, 'KB');
