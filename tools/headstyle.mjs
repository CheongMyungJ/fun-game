// 머리 자료(head.bin)의 바탕을 게임의 그림체로 빚은 자리로 바꾼다. 본디 자리는 ref 로 남긴다(살결 그림과 손질의 자리가 이것을 따른다)
//   node tools/headstyle.mjs 본디head.bin 빚은자리.json 나올head.bin
import fs from 'node:fs';
const [, , src, sty, out] = process.argv, b = fs.readFileSync(src), n = b.readUInt32LE(0), m = JSON.parse(b.subarray(4, 4 + n).toString()), W = JSON.parse(fs.readFileSync(sty)), body = Buffer.from(b.subarray(4 + n));
if (m.ref) throw new Error('이미 빚은 자료'); let at = body.length; const parts = [body]; m.ref = {};
for (const q of ['f', 'm']) { const [o, c] = m.base[q]; parts.push(body.subarray(o, o + c * 2)); m.ref[q] = [at, c]; at += c * 2; const p = (4 - (at % 4)) % 4; parts.push(Buffer.alloc(p)); at += p; Buffer.from(Int16Array.from(W[q], (v) => Math.round(v * m.ps)).buffer).copy(body, o); m.eye[q] = W['e' + q].map((v) => +v.toFixed(4)); }
let h = JSON.stringify(m); while ((4 + Buffer.byteLength(h)) % 4) h += ' '; const hb = Buffer.from(h), l = Buffer.alloc(4); l.writeUInt32LE(hb.length); fs.writeFileSync(out, Buffer.concat([l, hb, ...parts])); console.log(out, 4 + hb.length + at);
