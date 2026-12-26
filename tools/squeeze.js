// 빌드한 파일을 미리 압축해 둔다(.br, .gz). 가장 센 압축은 몇 초씩 걸려서, 서버가 켜질 때마다 하면 작은 서버에서는 깨어난 직후의 게임이 느려진다.
// `npm run build` 의 마지막 걸음. 서버(server/static.js)는 이 파일들이 있으면 그대로 쓴다
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { squeezable } from '../server/static.js';

const brotli = promisify(zlib.brotliCompress), gzip = promisify(zlib.gzip), Z = zlib.constants;
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const files = fs.readdirSync(dist, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name)).filter((f) => squeezable(path.relative(dist, f), fs.statSync(f).size));
const sum = [0, 0, 0];
await Promise.all(files.map(async (f) => {
  const raw = fs.readFileSync(f), [br, gz] = await Promise.all([brotli(raw, { params: { [Z.BROTLI_PARAM_QUALITY]: 11, [Z.BROTLI_PARAM_SIZE_HINT]: raw.length } }), gzip(raw, { level: 9 })]);
  fs.writeFileSync(f + '.br', br); fs.writeFileSync(f + '.gz', gz); [raw, br, gz].forEach((b, i) => { sum[i] += b.length; });
}));
console.log(`미리 압축: 파일 ${files.length}개, ${sum.map((n) => (n / 1048576).toFixed(2) + 'MB').join(' → ')} (br, gz)`);
