// 부하 시험: 임시 서버에 봇 N 명을 넣어 사냥시키고 서버가 버티는지 본다.  `node test/load.js [명수=100] [초=25] [--town]`
// --town 은 모두 한 마을에 모이는 최악의 경우. 봇은 서버와 다른 프로세스라 서버 수치에 섞이지 않는다(같은 컴퓨터의 CPU 는 나눠 쓴다).
import { api, Bot, sleep, startServer, stopServer, serverErrors } from './harness.js';
import { CLASSES } from '../shared/classes.js';
import { SPAWNS, walkable, TOWNS } from '../shared/world.js';

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a)).map(Number);
const N = nums[0] || 100, SEC = nums[1] || 25, TOWN = process.argv.includes('--town');
const STEP = 0.1, SPEED = 6.2;
const classes = Object.keys(CLASSES);
const rand = (a, b) => a + Math.random() * (b - a);

const srv = await startServer({ METRICS_TOKEN: 'load', TRUST_PROXY: '1', REGISTER_LIMIT: '100000', AUTH_LIMIT: '100000', MAX_CONN_PER_IP: '100000', MAX_PLAYERS: String(N + 10) });
const metrics = async () => {
  const text = await (await fetch(srv.base + '/metrics', { headers: { Authorization: 'Bearer load' } })).text();
  return Object.fromEntries(text.trim().split('\n').map((l) => { const [k, v] = l.split(' '); return [k.replace('tigerhill_', ''), Number(v)]; }));
};

let bytes = 0, msgs = 0;
const gaps = [];
const bots = [];
async function add(i) {
  // 같은 컴퓨터에서 가입 요청을 쏟아부으므로 분당 요청 한도에 걸리지 않게 다른 주소에서 온 것처럼 보낸다
  const ip = { 'X-Forwarded-For': `10.${(i >> 8) & 255}.${i & 255}.1` };
  const reg = await api('POST', '/api/register', { username: `load_${i}`, password: 'secret12', agree: true }, undefined, ip);
  const ch = await api('POST', '/api/characters', { name: `봇${i}`, classId: classes[i % 4] }, reg.data.token, ip);
  if (!ch.data.character) throw new Error('캐릭터 실패: ' + JSON.stringify(ch.data) + JSON.stringify(reg.data));
  const b = new Bot('봇' + i);
  await b.connect(reg.data.token, ch.data.character.id);
  let last = 0;
  b.ws.on('message', (d) => {
    bytes += d.length; msgs++;
    if (d.length > 8 && d.toString('latin1', 0, 11) === '{"t":"snap"') { const t = performance.now(); if (last) gaps.push(t - last); last = t; }
  });
  b.cmd('/lv 8');
  const sp = TOWN ? { x: TOWNS[0].x, z: TOWNS[0].z, r: 25 } : SPAWNS.filter((s) => s.n > 2)[i % SPAWNS.filter((s) => s.n > 2).length];
  let x, z; do { x = sp.x + rand(-sp.r, sp.r); z = sp.z + rand(-sp.r, sp.r); } while (!walkable(x, z));
  await b.tp(x, z);
  b.home = sp; b.combo = 0;
  bots.push(b);
}

// 사람처럼: 가까운 몬스터로 걸어가 치고, 없으면 어슬렁거린다
function think(b) {
  if (b.closed) return;
  const me = b.me;
  if (me.dead) { if (Math.random() < 0.05) b.send({ t: 'respawn' }); return; }
  if (Math.random() < 0.002) b.send({ t: 'chat', text: '안녕하세요', ch: 'near' });
  if (Math.random() < 0.01 && me.hp < me.mhp * 0.5) b.cmd('/heal');
  const m = TOWN ? null : b.nearest((e) => e.k === 'm' && !e.dead);
  const cls = CLASSES[me.classId];
  if (m && Math.hypot(m.x - me.x, m.z - me.z) < cls.range * 0.8) {
    if ((b.cool = (b.cool || 0) - STEP) <= 0) { b.cool = 0.55; b.send({ t: 'cast', k: 'b' + (b.combo++ % 3), x: me.x, z: me.z, r: Math.atan2(m.x - me.x, m.z - me.z) }); }
    return;
  }
  if (!b.to || Math.hypot(b.to.x - me.x, b.to.z - me.z) < 1) b.to = { x: b.home.x + rand(-b.home.r, b.home.r), z: b.home.z + rand(-b.home.r, b.home.r) };
  const to = m && Math.hypot(m.x - me.x, m.z - me.z) < 30 ? m : b.to;
  const r = Math.atan2(to.x - me.x, to.z - me.z), x = me.x + Math.sin(r) * SPEED * STEP, z = me.z + Math.cos(r) * SPEED * STEP;
  if (walkable(x, z)) b.mv(x, z, r); else b.to = null;
}

let code = 0;
try {
  const t0 = Date.now();
  for (let i = 0; i < N; i += 8) await Promise.all(Array.from({ length: Math.min(8, N - i) }, (_, k) => add(i + k)));
  console.log(`봇 ${bots.length}명 접속 (${((Date.now() - t0) / 1000).toFixed(1)}초)`);
  const run = setInterval(() => { for (const b of bots) think(b); }, STEP * 1000);
  await sleep(4000);
  bytes = 0; msgs = 0; gaps.length = 0;
  const from = Date.now(), cpu0 = (await metrics()).uptime_seconds;
  void cpu0;
  await sleep(SEC * 1000);
  clearInterval(run);
  const s = (Date.now() - from) / 1000, m = await metrics();
  gaps.sort((a, b) => a - b);
  const q = (p) => gaps[Math.floor(gaps.length * p)]?.toFixed(0);
  const gone = bots.filter((b) => b.closed).length;
  console.log(`서버 한 틱(50ms 안에 끝나야 함): 평균 ${m.tick_ms_avg}ms · 99% ${m.tick_ms_p99}ms · 최대 ${m.tick_ms_max}ms`);
  console.log(`메모리 ${(m.memory_rss_bytes / 1048576).toFixed(0)}MB · 이벤트 루프 지연 99% ${m.event_loop_delay_ms_p99}ms`);
  console.log(`한 사람이 받는 양 ${(bytes / N / s / 1024).toFixed(1)}KB/초 (${(msgs / N / s).toFixed(1)}개/초) · 위치 갱신 간격 중간값 ${q(0.5)}ms, 99% ${q(0.99)}ms`);
  console.log(`끊긴 봇 ${gone} · 서버 오류 ${m.errors_total} · 거부한 이동 ${m.move_rejects_total} · 저장 실패 ${m.save_failures}`);
  const ok = m.tick_ms_p99 < 40 && !gone && !m.errors_total && !m.save_failures && !serverErrors.length;
  console.log(ok ? '통과' : '실패');
  code = ok ? 0 : 1;
} catch (e) { console.error(e); code = 1; }
for (const b of bots) b.close();
await stopServer(srv);
process.exit(code);
