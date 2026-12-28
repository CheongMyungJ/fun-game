// 구운 옷 자료(tools/forge/wear)에 먼 거리용 가벼운 모양을 더해 게임 자료로 옮긴다.
//   node tools/wearpack.mjs <wear.json 이 있는 곳> <그림이 있는 곳> <meshoptimizer 가 깔린 곳>
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const [src, pics, lib] = process.argv.slice(2), DST = new URL('../client/src/models/wear/', import.meta.url);
const { MeshoptSimplifier: M } = await import(createRequire(lib + '/').resolve('meshoptimizer')); await M.ready;
const head = JSON.parse(readFileSync(src + '/wear.json', 'utf8')), raw = readFileSync(src + '/wear.raw'), ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
const out = [Buffer.from(raw)]; let off = raw.length, a = 0, b = 0;
const store = (T) => { const q = Buffer.from(T.buffer), pad = Buffer.alloc((4 - (q.length % 4)) % 4), at = [off, T.length]; out.push(q, pad); off += q.length + pad.length; return at; };
const KEEP = { handO: 0.3, handG: 0.3, throat: 0.4, lamL: 0.5, brass: 0.35, sash: 0.45, top: 0.5 };
for (const k in head.parts) {
  const p = head.parts[k], P = Float32Array.from(new Int16Array(ab, p.pm[0], p.pm[1]), (v) => v / 16000), I = Uint32Array.from(new Uint16Array(ab, p.idx[0], p.idx[1])), N = Float32Array.from(new Int8Array(ab, p.nm[0], p.nm[1]), (v) => v / 127);
  const n = Math.floor((I.length * (KEEP[k] ?? 0.45)) / 3) * 3, [L] = M.simplifyWithAttributes(I, P, 3, N, 3, [0.012, 0.012, 0.012], null, n, 0.05, ['LockBorder'].slice(k === 'throat' ? 0 : 1)), u = Uint16Array.from(L), q = Buffer.from(u.buffer), pad = Buffer.alloc((4 - (q.length % 4)) % 4);
  p.far = [off, u.length]; out.push(q, pad); off += q.length + pad.length; a += I.length / 3; b += u.length / 3;
}
let h = Buffer.from(JSON.stringify(head)); h = Buffer.concat([h, Buffer.alloc((4 - ((h.length + 4) % 4)) % 4, 32)]); const n = Buffer.alloc(4); n.writeUInt32LE(h.length);
writeFileSync(new URL('wear.bin', DST), Buffer.concat([n, h, ...out])); for (const f of ['wearN.jpg', 'wearT.jpg']) copyFileSync(pics + '/' + f, new URL(f, DST));
console.log('면', a, '→', b, 'KB', (off + h.length) >> 10);
