// 전체 검사: 단위 테스트와 통합 테스트 묶음을 동시에 돌리고 결과만 간추려 보여준다.  `npm test`  (-v: 모두 출력)
// 환경 변수 TEST_DATABASE_URL 이 있으면 저장소 단위 테스트를 Postgres 로도 돌린다.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const all = process.argv.includes('-v');
const jobs = [
  ['단위', ['--test', '--test-reporter=dot', 'test/unit/*.test.js']],
  ['놀이', ['test/play.js', ...(all ? [] : ['-q'])]],
  ['운영·사회', ['test/online.js', ...(all ? [] : ['-q'])]],
  ['깊이', ['test/deeper.js', ...(all ? [] : ['-q'])]],
  ['함께', ['test/together.js', ...(all ? [] : ['-q'])]],
];
const t0 = Date.now();
const codes = await Promise.all(jobs.map(([name, args]) => new Promise((resolve) => {
  const c = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', ...args], { cwd: root, env: process.env });
  let out = '';
  c.stdout.on('data', (d) => { out += d; });
  c.stderr.on('data', (d) => { out += d; });
  c.on('exit', (code) => { console.log(`── ${name}: ${code === 0 ? '통과' : '실패'} (${((Date.now() - t0) / 1000).toFixed(1)}초)\n${out.trim()}\n`); resolve(code ?? 1); });
})));
process.exit(codes.some((c) => c) ? 1 : 0);
