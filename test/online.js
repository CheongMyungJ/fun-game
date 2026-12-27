// 운영·사회 기능 통합 테스트: 계정 관리, 중복 접속, 파티, 채팅, 차단·신고, 관리자, 일일 의뢰, 서버 재시작, 보안.  `node test/online.js`
import http from 'node:http';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import WebSocket from 'ws';
import { check, step, api, Bot, sleep, serverErrors, runSuite, join, startServer, stopServer } from './harness.js';
import { STRUCTURE_LIST, STRUCTURES, SPAWNS, NPCS } from '../shared/world.js';
import { getAction } from '../shared/classes.js';
import { dailyQuests } from '../shared/daily.js';
import { PARTY } from '../shared/constants.js';

const ENV = { ADMIN_USERS: 'boss_gm', METRICS_TOKEN: 'metrics-secret', MAX_CONN_PER_IP: '20', AUTH_LIMIT: '1000', REGISTER_LIMIT: '1000' };
const sys = (re) => (g) => g.t === 'sys' && re.test(g.text);
const errOf = (p) => p.then(() => null, (e) => e);

async function accounts() {
  let r = await api('POST', '/api/register', { username: 'noagree', password: 'secret12' });
  check('가입: 약관 동의가 없으면 거부', r.status === 400 && /동의/.test(r.data.error));
  r = await api('POST', '/api/register', { username: 'weakling', password: 'password', agree: true });
  check('가입: 쉬운 비밀번호 거부', r.status === 400);
  r = await api('POST', '/api/register', { username: 'owner_1', password: 'secret12', agree: true });
  const { token, recovery } = r.data;
  check('가입: 복구 코드 발급', /^\w{4}(-\w{4}){3}$/.test(recovery || ''));
  r = await api('POST', '/api/characters', { name: '운영자님', classId: 'mage' }, token);
  check('캐릭터: 운영자 사칭 이름 거부', r.status === 400);

  r = await api('POST', '/api/password', { current: 'wrong-one', next: 'newpass99' }, token);
  check('비밀번호 변경: 지금 비밀번호가 틀리면 거부', r.status === 403);
  r = await api('POST', '/api/password', { current: 'secret12', next: 'newpass99' }, token);
  const token2 = r.data.token;
  check('비밀번호 변경: 새 토큰 발급', r.data.ok && !!token2);
  check('비밀번호 변경: 옛 토큰은 무효', (await api('GET', '/api/characters', undefined, token)).status === 401);

  r = await api('POST', '/api/recover', { username: 'owner_1', code: 'AAAA-BBBB-CCCC-DDDD', password: 'hacker123' });
  check('복구: 틀린 코드 거부', r.status === 401);
  r = await api('POST', '/api/recover', { username: 'nobody_x', code: recovery, password: 'hacker123' });
  check('복구: 없는 아이디도 같은 답', r.status === 401 && /복구 코드/.test(r.data.error));
  r = await api('POST', '/api/recover', { username: 'owner_1', code: recovery.toLowerCase(), password: 'recovered1' });
  check('복구: 코드로 비밀번호 재설정', r.data.ok && r.data.recovery !== recovery);
  check('복구: 한 번 쓴 코드는 무효', (await api('POST', '/api/recover', { username: 'owner_1', code: recovery, password: 'again1234' })).status === 401);
  check('복구: 다른 기기는 로그아웃', (await api('GET', '/api/characters', undefined, token2)).status === 401);

  const t3 = (await api('POST', '/api/login', { username: 'owner_1', password: 'recovered1' })).data.token;
  await api('POST', '/api/logout', {}, t3);
  check('로그아웃한 토큰은 무효', (await api('GET', '/api/characters', undefined, t3)).status === 401);

  let codes = [];
  for (let i = 0; i < 12; i++) codes.push((await api('POST', '/api/login', { username: 'owner_1', password: 'guess-' + i })).status);
  check('로그인: 여러 번 틀리면 잠시 막힘', codes.slice(0, 10).every((c) => c === 401) && codes[11] === 429, codes.join());
  check('로그인: 막힌 동안은 맞아도 거부', (await api('POST', '/api/login', { username: 'owner_1', password: 'recovered1' })).status === 429);

  // 해시 계산이 느린 틈에 한꺼번에 보내도 한도를 넘지 못한다
  codes = await Promise.all(Array.from({ length: 30 }, (_, i) => api('POST', '/api/login', { username: 'nobody_y', password: 'guess-' + i }).then((z) => z.status)));
  check('로그인: 한꺼번에 보내도 10번까지만 맞춰 봄', codes.filter((c) => c === 401).length === 10, codes.join());
  // 게임에 들어와 있는 남의 접속은 비밀번호를 바꾸면 끊긴다
  const h1 = await join('hijack_1', '주인님아');
  const other = (await api('POST', '/api/login', { username: 'hijack_1', password: 'secret12' })).data.token;
  r = await api('POST', '/api/password', { current: 'secret12', next: 'changed99' }, h1.token);
  await sleep(100);
  check('비밀번호 변경: 이 기기의 접속은 그대로', r.data.ok && !h1.closed);
  r = await api('POST', '/api/password', { current: 'changed99', next: 'changed88' }, (await api('POST', '/api/login', { username: 'hijack_1', password: 'changed99' })).data.token);
  await sleep(100);
  check('비밀번호 변경: 다른 기기의 접속은 끊김', r.data.ok && h1.closed && (await api('GET', '/api/characters', undefined, other)).status === 401);

  const x = await join('leaver_1', '떠날이');
  check('탈퇴: 비밀번호가 틀리면 거부', (await api('DELETE', '/api/account', { password: 'nope-nope' }, x.token)).status === 403);
  r = await api('DELETE', '/api/account', { password: 'secret12' }, x.token);
  await sleep(100);
  check('탈퇴: 접속 종료, 로그인 불가', r.data.ok && x.closed && (await api('POST', '/api/login', { username: 'leaver_1', password: 'secret12' })).status === 401);
  const y = await join('leaver_2', '떠날이');
  check('탈퇴: 이름을 다시 쓸 수 있음', !!y.me);
  y.close();
}

async function sessions() {
  const a = await join('dup_1', '겹침이');
  a.cmd('/gold 777');
  await a.waitFor((g) => g.t === 'me' && g.gold !== undefined, 0, 2000, '엽전');
  const gold = a.me.gold;
  const b = new Bot('겹침이2');
  await b.connect(a.token, a.charId);
  for (let i = 0; i < 40 && !a.closed; i++) await sleep(50);      // 느린 기계에서는 끊김이 조금 늦게 닿는다
  check('중복 접속: 이전 접속은 dup 으로 끊김', a.closed && a.log.some((g) => g.t === 'err' && g.code === 'dup'));
  check('중복 접속: 방금 전 상태를 이어받음', b.me.gold === gold, `${b.me.gold} / ${gold}`);
  // 동시에 여러 번 접속해도 하나만 남는다
  const many = [0, 1, 2, 3].map((i) => new Bot('m' + i));
  await Promise.all(many.map((m) => errOf(m.connect(a.token, a.charId))));
  for (let i = 0; i < 40 && many.filter((m) => !m.closed).length !== 1; i++) await sleep(50);
  await sleep(100);
  check('동시 접속 시도: 하나만 남고 엽전 그대로', many.filter((m) => !m.closed).length === 1 && many.find((m) => !m.closed).me.gold === gold);
  many.forEach((m) => m.close());
  const e = await errOf(new Bot('x').connect('bad-token-bad-token', a.charId));
  check('접속: 잘못된 토큰은 code auth', e?.code === 'auth');
  const e2 = await errOf(new Bot('x').connect(a.token, 999999));
  check('접속: 남의(없는) 캐릭터는 code char', e2?.code === 'char');
}

async function social() {
  const a = await join('soc_a', '가온'), b = await join('soc_b', '나래', 'archer'), c = await join('soc_c', '다온', 'mage');
  await a.tp(0, 200); await b.tp(3, 200); await c.tp(-330, 60);   // c 는 시야 밖
  let m = [a, b, c].map((x) => x.mark());
  const got = (x, i, re, ch) => x.waitFor((g) => g.t === 'chat' && re.test(g.text) && (!ch || g.ch === ch), m[i], 700, '채팅').then(() => true, () => false);
  a.send({ t: 'chat', text: '모두 안녕', ch: 'all' });
  a.send({ t: 'chat', text: '가까이만', ch: 'near' });
  a.send({ t: 'chat', text: '씨발 욕설', ch: 'all' });
  const [r1, r2, r3, r4] = await Promise.all([got(c, 2, /모두 안녕/, 'all'), got(b, 1, /가까이만/, 'near'), got(c, 2, /가까이만/), got(b, 1, /\*\* 욕설/)]);
  check('채팅: 전체는 멀리까지, 주변은 가까이만', r1 && r2 && !r3);
  check('채팅: 욕설은 가려짐', r4);
  m = [a, b, c].map((x) => x.mark());
  a.send({ t: 'chat', text: '비밀 이야기', ch: 'w', to: '다온' });
  const w = await Promise.all([got(c, 2, /비밀/, 'w'), got(b, 1, /비밀/)]);
  check('귓속말: 받는 사람에게만', w[0] && !w[1]);

  // 파티
  b.send({ t: 'partyReq', n: '가온' });
  await a.waitFor((g) => g.t === 'party' && g.s === 'req' && g.n === '나래', m[0], 1500, '파티 초대');
  a.send({ t: 'partyAns', id: b.me.id, ok: true });
  await a.waitFor((g) => g.t === 'party' && g.s === 'set', m[0], 1500, '파티 구성');
  await sleep(50);
  check('파티: 초대와 수락', a.party?.m.length === 2 && b.party?.lead === b.charId);
  a.send({ t: 'partyReq', n: '다온' });
  check('파티: 파티장만 초대', await a.waitFor(sys(/파티장만/), m[0], 1000).then(() => true, () => false));
  m = [a, b, c].map((x) => x.mark());
  a.send({ t: 'chat', text: '파티 말', ch: 'party' });
  const pc = await Promise.all([got(b, 1, /파티 말/, 'party'), got(c, 2, /파티 말/)]);
  check('파티 채팅: 파티원에게만', pc[0] && !pc[1]);

  // 함께 사냥: 나래만 때려도 가온에게 임무 진척과 경험치
  const zone = SPAWNS.filter((s) => s.m === 'wolf').at(-1);   // 일일 의뢰 묶음이 쓰지 않는 사냥터
  a.cmd('/lv 5'); b.cmd('/lv 5');
  await a.tp(zone.x, zone.z); await b.tp(zone.x + 1, zone.z);
  await sleep(1100);
  m = [a, b, c].map((x) => x.mark());
  const before = a.me.daily.p[1];
  b.cmd('/kill 45');
  const loot = await a.waitFor((g) => g.t === 'loot' && g.xp > 0, m[0], 2500, '파티 보상').catch(() => null);
  check('파티: 가까운 파티원도 경험치', !!loot && loot.items.length === 0);
  await sleep(100);
  check('파티: 가까운 파티원도 일일 의뢰 진척', a.me.daily.p[1] > before, `${before} → ${a.me.daily.p[1]}`);
  check('파티: 상태 알림', a.log.some((g) => g.t === 'pst' && g.m.length === 2));

  // 접속이 끊겨도 자리가 남는다
  b.close();
  await a.waitFor((g) => g.t === 'party' && g.s === 'set' && g.m.some((x) => !x.on), m[0], 1500, '파티원 끊김');
  const b2 = new Bot('나래2');
  await b2.connect(b.token, b.charId);
  await sleep(100);
  check('파티: 다시 접속하면 자리로 돌아옴', b2.party?.m.length === 2 && a.party.m.every((x) => x.on));
  b2.send({ t: 'partyLeave' });
  await sleep(150);
  check('파티: 둘 중 하나가 나가면 해산', a.party === null && b2.party === null);

  // 차단
  m = [a, b2, c].map((x) => x.mark());
  a.send({ t: 'block', n: '다온' });
  await a.waitFor((g) => g.t === 'blocks' && g.list.includes('다온'), m[0], 1000, '차단 목록');
  c.send({ t: 'chat', text: '들리나요', ch: 'all' });
  c.send({ t: 'chat', text: '귓속말도', ch: 'w', to: '가온' });
  c.send({ t: 'partyReq', n: '가온' });
  await sleep(300);
  const heard = a.log.slice(m[0] - (a.base || 0));
  check('차단: 채팅·귓속말·파티 초대가 오지 않음', !heard.some((g) => (g.t === 'chat' && g.n === '다온') || (g.t === 'party' && g.s === 'req')));
  check('차단: 다른 사람에게는 들림', b2.log.some((g) => g.t === 'chat' && g.text === '들리나요'));

  // 도배
  for (let i = 0; i < 8; i++) c.send({ t: 'chat', text: '도배' + i });
  await sleep(200);
  check('채팅: 도배 제한', b2.log.filter((g) => g.t === 'chat' && /^도배/.test(g.text)).length <= 5 && c.log.some(sys(/너무 빨리/)));

  // 신고 + 관리자
  const gm = await join('boss_gm', '지킴이');
  check('관리자: ADMIN_USERS 계정', gm.me.gm === 1);
  let g0 = gm.mark();
  a.send({ t: 'report', n: '다온', kind: 'spam', memo: '도배해요' });
  check('신고: 접속 중인 관리자에게 알림', await gm.waitFor(sys(/\[신고\] 가온 → 다온/), g0, 1500).then(() => true, () => false));
  gm.cmd('/신고');
  const rep = await gm.waitFor(sys(/^#\d+ 가온 → 다온/), g0, 1500, '신고 목록');
  check('신고: 최근 대화가 함께 남음', /도배/.test(rep.text));
  gm.cmd('/처리 ' + /^#(\d+)/.exec(rep.text)[1]);
  await gm.waitFor(sys(/처리했습니다/), g0, 1500, '신고 처리');
  // 신고 횟수는 다시 접속해도 이어진다. 채널 이름에 넣은 이상한 글자는 기록에 남지 않는다
  const odd = await join('odd_1', '이상이');
  odd.send({ t: 'chat', text: '이상한 채널', ch: '\u0000' + 'x'.repeat(3000) });
  await sleep(100);
  const snitch = await join('rep_1', '신고쟁이');
  for (let i = 0; i < 4; i++) snitch.send({ t: 'report', n: '이상이', kind: 'spam' });
  await sleep(150);
  snitch.close();
  const snitch2 = new Bot('신고쟁이');
  await sleep(100);
  await snitch2.connect(snitch.token, snitch.charId);
  for (let i = 0; i < 4; i++) snitch2.send({ t: 'report', n: '이상이', kind: 'spam' });
  await sleep(200);
  check('신고: 다시 접속해도 한 시간에 다섯 번', snitch.log.filter(sys(/접수했습니다/)).length === 4 && snitch2.log.filter(sys(/접수했습니다/)).length === 1 && snitch2.log.some(sys(/다섯 번까지/)));
  g0 = gm.mark();
  gm.cmd('/신고');
  const oddRep = await gm.waitFor(sys(/^#\d+ 신고쟁이 → 이상이/), g0, 1500, '신고 목록');
  check('신고: 채널 이름은 정해진 것만 남음', /\[all\] 이상한 채널/.test(oddRep.text) && !/xxx/.test(oddRep.text), oddRep.text.slice(0, 200));
  snitch2.close(); odd.close();
  let ma = a.mark();
  gm.cmd('/공지 곧 점검합니다');
  check('관리자: 공지', await a.waitFor((g) => g.t === 'notice' && g.text === '곧 점검합니다', ma, 1500).then(() => true, () => false));
  gm.cmd('/채금 다온 5');
  await c.waitFor(sys(/채팅을 제한/), 0, 1500, '채팅 제한');
  const mb = b2.mark();
  await sleep(100);
  c.send({ t: 'chat', text: '말이 될까', ch: 'all' });
  await sleep(200);
  check('관리자: 채팅 제한', !b2.log.slice(mb - (b2.base || 0)).some((g) => g.t === 'chat' && g.n === '다온'));
  ma = a.mark();
  a.cmd('/정지 다온 1');
  await sleep(150);
  check('일반 사람은 관리자 명령을 쓸 수 없음', !c.closed);
  gm.cmd('/정지 다온 1 도배');
  await gm.waitFor(sys(/다온님을 1일 정지/), g0, 1500, '정지');
  await sleep(100);
  const banned = await api('POST', '/api/login', { username: 'soc_c', password: 'secret12' });
  check('관리자: 정지하면 끊기고 로그인도 막힘', c.closed && banned.status === 403 && /도배/.test(banned.data.error));
  gm.cmd('/해제 다온');
  await gm.waitFor(sys(/정지를 풀었습니다/), g0, 1500, '해제');
  check('관리자: 해제하면 다시 로그인', (await api('POST', '/api/login', { username: 'soc_c', password: 'secret12' })).data.ok);
  for (const x of [a, b2, gm]) x.close();
  await sleep(100);
}

async function daily() {
  const p = await join('day_1', '하루');
  check('출석: 첫날 받을 수 있음', p.me.att.can === true && p.me.att.n === 0);
  let m = p.mark();
  p.send({ t: 'attClaim' });
  await p.waitFor((g) => g.t === 'daily' && g.att.can === false, m, 1500, '출석');
  const pots = p.count('pot_hp1');
  p.send({ t: 'attClaim' });
  await sleep(150);
  check('출석: 하루 한 번만', p.count('pot_hp1') === pots && p.me.att.n === 1);

  const qs = dailyQuests(p.me.daily.day, p.me.daily.lv);
  p.send({ t: 'dailyClaim', i: 1 });
  await sleep(100);
  check('일일 의뢰: 다 하지 않으면 못 받음', p.me.daily.c[1] === 0);
  p.cmd('/lv 20');
  await sleep(100);
  // 늑대와 여우는 다른 묶음이 쓰므로 그쪽까지 쓸어버리지 않을 곳만 돈다
  const wolves = SPAWNS.filter((x) => x.m === 'wolf' || x.m === 'fox');
  for (const z of SPAWNS.filter((x) => !/heukho/.test(x.m) && wolves.every((w) => Math.hypot(w.x - x.x, w.z - x.z) > w.r + 70))) {
    if (p.me.daily.p[1] >= qs[1].obj.n) break;
    await p.tp(z.x, z.z);
    p.cmd('/kill 60');
    await sleep(120);
  }
  check('일일 의뢰: 처치 수가 쌓임', p.me.daily.p[1] === qs[1].obj.n, `${p.me.daily.p[1]}/${qs[1].obj.n}`);
  const gold = p.me.gold;
  m = p.mark();
  p.send({ t: 'dailyClaim', i: 1 });
  await p.waitFor((g) => g.t === 'daily' && g.daily.c[1] === 1, m, 1500, '의뢰 보상');
  check('일일 의뢰: 보상 지급', p.me.gold === gold + qs[1].reward.gold);
  p.send({ t: 'dailyClaim', i: 1 });
  p.send({ t: 'dailyClaim', i: 'bonus' });
  for (const i of [-1, 3, 1.5, 'x', null, '__proto__']) p.send({ t: 'dailyClaim', i });
  await sleep(200);
  check('일일 의뢰: 두 번 받거나 덤을 먼저 받을 수 없음', p.me.gold === gold + qs[1].reward.gold && p.me.daily.b === 0);

  // 우두머리 소식
  const boss = SPAWNS.find((s) => s.m === 'heukho');
  await p.tp(boss.x, boss.z + 4);
  await sleep(1200);
  m = p.mark();
  p.cmd('/kill 20');
  const down = await p.waitFor((g) => g.t === 'boss' && g.s === 'down', m, 3000, '우두머리 처치').catch(() => null);
  check('우두머리: 처치 소식과 다시 나타나는 때', down?.m === 'heukho' && down.by.includes('하루') && down.at > Date.now());
  p.close();
  const rk = await api('GET', '/api/ranking');
  check('순위: 공개 정보만', Array.isArray(rk.data.ranking) && rk.data.ranking.every((x) => Object.keys(x).sort().join() === 'classId,level,name'));
}

async function movement() {
  const p = await join('mover_1', '벽돌이');
  // 가장 큰 네모 건물의 한쪽에 섰다가 반대쪽으로 뚫고 지나가 본다
  const box = STRUCTURE_LIST.filter((s) => STRUCTURES[s.kind].solid && !STRUCTURES[s.kind].round).sort((a, b) => STRUCTURES[b.kind].w - STRUCTURES[a.kind].w)[0];
  const d = STRUCTURES[box.kind].d / 2 + 0.7, sx = Math.sin(box.rot), sz = Math.cos(box.rot);
  await p.tp(box.x + sx * d, box.z + sz * d);
  await sleep(1200);
  let m = p.mark();
  const steps = Math.ceil((d * 2) / 0.45);
  for (let i = 1; i <= steps; i++) { const k = d - (2 * d * i) / steps; p.send({ t: 'mv', x: box.x + sx * k, z: box.z + sz * k, r: 0, m: 1 }); await sleep(80); }
  check('이동: 건물을 뚫고 지나갈 수 없음', p.log.slice(m - (p.base || 0)).some((g) => g.t === 'pos'));
  const npc = NPCS[0];
  await p.tp(npc.x + 1.5, npc.z + 1.5);
  m = p.mark();
  p.send({ t: 'mv', x: p.me.x + 60, z: p.me.z, r: 0, m: 1 });
  check('이동: 순간이동 거부', await p.waitFor((g) => g.t === 'pos', m, 1000).then(() => true, () => false));
  p.close();
}

// 기본 공격의 걸음과 회피를 제자리에서 되풀이해 이동 예산을 모은 뒤 한 번에 멀리 뛰는 조작
async function hoard() {
  const p = await join('hoard_1', '모으미');
  await p.tp(-60, 150);
  for (let i = 0; i < 30; i++) { p.send({ t: 'cast', k: 'b2', r: 0 }); p.send({ t: 'dodge', r: 0 }); await sleep(150); }
  // 통신이 들쭉날쭉해 조금 이르게 온 기술은 거절하지 않고 이어서 낸다. 너무 이르면 거절한다
  p.cmd('/lv 12'); p.cmd('/heal');
  await sleep(1200);
  const b0 = getAction('swordsman', 'b0'), ready = (b0.cancel ?? b0.dur * 0.75) * 850;
  let c0 = p.mark();
  p.send({ t: 'cast', k: 'b0', r: 0 });
  await sleep(ready - 90);
  p.send({ t: 'cast', k: 'sw_dash', r: 0 });
  check('시전: 조금 이르면 이어서 나감', await p.waitFor((g) => (g.t === 'cd' || g.t === 'castNo') && g.k === 'sw_dash', c0, 1500).then((g) => g.t === 'cd', () => false));
  await sleep(1200);
  c0 = p.mark();
  p.send({ t: 'cast', k: 'b0', r: 0 }); p.send({ t: 'cast', k: 'b1', r: 0 });
  check('시전: 너무 이르면 거절', await p.waitFor((g) => g.t === 'castNo' && g.k === 'b1', c0, 1000).then((g) => g.why === 'busy', () => false));
  for (let i = 0; i < 14; i++) { p.send({ t: 'cast', k: 'b2', r: 0 }); p.send({ t: 'dodge', r: 0 }); await sleep(150); }
  const m = p.mark();
  p.send({ t: 'mv', x: -60, z: 150 - 30, r: 0, m: 1 });
  check('이동: 예산을 모아 순간이동할 수 없음', await p.waitFor((g) => g.t === 'pos', m, 1000).then(() => true, () => false));
  p.close();
}

// 결투로 체력을 공짜로 채울 수 없다
async function duelHeal() {
  const [a, b] = [await join('heal_1', '다친이'), await join('heal_2', '돕는이')];
  const den = SPAWNS.find((s) => s.m === 'fox');
  a.cmd('/lv 12'); b.cmd('/lv 12');
  await a.tp(den.x, den.z);
  await sleep(300);
  const near = a.nearest((e) => e.k === 'm' && e.m === 'fox' && !e.dead);
  if (near) await a.tp(near.x + 1.2, near.z);
  await a.waitFor((g) => g.t === 'hit' && g.g === a.me.id && g.hp < a.me.mhp * 0.85, 0, 9000, '여우에게 맞기');
  await a.tp(3, 205); await b.tp(4, 206);
  const before = a.me.hp;
  a.send({ t: 'duelReq', id: b.me.id });
  await b.waitFor((g) => g.t === 'duel' && g.s === 'req', 0, 1500, '결투 신청');
  b.send({ t: 'duelAns', id: a.me.id, ok: true });
  await a.waitFor((g) => g.t === 'duel' && g.s === 'start', 0, 1500, '결투 시작');
  const m = a.mark();
  a.send({ t: 'duelQuit' });
  await a.waitFor((g) => g.t === 'duel' && g.s === 'end', m, 1500, '결투 끝');
  await sleep(100);
  check('결투: 끝나도 원래 다친 체력은 그대로', a.me.hp < a.me.mhp * 0.95 && a.me.hp >= before, `${before} → ${a.me.hp}/${a.me.mhp}`);
  a.close(); b.close();
}

async function security(srv) {
  let res = await fetch(srv.base + '/healthz');
  let j = await res.json();
  check('상태 점검: 정상', res.status === 200 && j.ok && j.db);
  check('보안 머리글', /default-src 'self'/.test(res.headers.get('content-security-policy')) && res.headers.get('x-content-type-options') === 'nosniff');
  check('지표: 토큰 없이는 안 보임', (await fetch(srv.base + '/metrics')).status === 404);
  res = await fetch(srv.base + '/metrics', { headers: { Authorization: 'Bearer metrics-secret' } });
  const text = await res.text();
  check('지표: 토큰이 있으면 보임', res.status === 200 && /tigerhill_tick_ms_p99/.test(text));
  // 자동 시험 기계(CI)는 코어 둘에서 다섯 묶음을 한꺼번에 돌려 느리다
  check('지표: 틱 시간 여유', Number(/tick_ms_p99 ([\d.]+)/.exec(text)[1]) < (process.env.CI ? 70 : 25), /tick_ms_p99 .*/.exec(text)[0]);
  // 큰 본문
  const big = await new Promise((resolve) => {
    const r = http.request(srv.base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' } }, (rs) => { rs.resume(); resolve(rs.statusCode); });
    r.on('error', (e) => resolve(e.code));
    r.end('x'.repeat(200000));
  });
  check('큰 요청 거부', big === 413 || big === 'ECONNRESET' || big === 'EPIPE', String(big));
  check('클라이언트 오류 수집', (await api('POST', '/api/client-error', { message: 'test', stack: 'x'.repeat(2000) })).data.ok);
  // 이상한 메시지를 쏟아도 서버는 멀쩡하다
  const f = await join('fuzz_1', '두들김');
  const junk = [null, 1, 'x', [], {}, { a: 1 }, 1e308, -1, '__proto__', 'constructor', NaN];
  const types = ['mv', 'cast', 'dodge', 'gather', 'gatherHit', 'fish', 'fishReel', 'fishPull', 'use', 'equip', 'unequip', 'drop', 'move', 'buy', 'sell', 'tradeInfo', 'tradeBuy', 'tradeSell', 'craft', 'enhance', 'qAccept', 'qTurnIn', 'qAbandon', 'chat', 'block', 'unblock', 'report', 'partyReq', 'partyAns', 'partyKick', 'partyLead', 'dailyClaim', 'duelReq', 'duelAns', 'ping', 'constructor', '__proto__', 'toString'];
  const keys = ['id', 'n', 'x', 'z', 'r', 'k', 'd', 'slot', 'from', 'to', 'npc', 'item', 'recipe', 'where', 'text', 'ch', 'kind', 'cid', 'i', 'ok', 'eslot', 'm'];
  for (let i = 0; i < 1200; i++) {
    const o = { t: types[i % types.length] };
    for (const k of keys) if (Math.random() < 0.6) o[k] = junk[Math.floor(Math.random() * junk.length)];
    if (o.t === 'chat' && typeof o.text === 'string' && o.text[0] === '/') continue;
    f.send(o);
    if (i % 60 === 59) await sleep(600);
    if (i === 0) f.send('{not json');
  }
  await sleep(200);
  check('이상한 메시지 1200개: 연결과 서버가 멀쩡함', !f.closed && (await api('GET', '/api/status')).data.ok);
  f.close();
}

async function connLimit(srv) {
  await sleep(200);
  const open = [], codes = [];
  for (let i = 0; i < 24; i++) {
    const ws = new WebSocket(srv.base.replace('http', 'ws') + '/ws');
    codes.push(await new Promise((r) => { ws.on('open', () => { open.push(ws); r('ok'); }); ws.on('unexpected-response', (_, rs) => { r(rs.statusCode); ws.terminate(); }); ws.on('error', () => {}); }));
  }
  check('한 IP 의 연결 수 제한', codes.filter((c) => c === 'ok').length <= 20 && codes.includes(429), codes.join());
  open.forEach((w) => w.terminate());
}

// 서버를 껐다 켜도 캐릭터가 그대로이고, 종료 전에 저장하고 1012 로 닫는다
async function restart(srv) {
  const p = await join('keep_1', '지속이');
  p.cmd('/gold 4321'); p.cmd('/lv 9');
  await p.waitFor((g) => g.t === 'lvup', 0, 1500, '레벨');
  await p.tp(12, 190);
  p.send({ t: 'attClaim' });
  await sleep(200);
  const gold = p.me.gold;
  const bad = await join('keep_2', '깨진이');
  bad.cmd('/lv 7');
  await sleep(100);
  const t0 = Date.now();
  await stopServer(srv, true);
  const took = Date.now() - t0;
  await sleep(100);
  check('종료: 정상 종료 코드', srv.child.code === 0, String(srv.child.code));
  check('종료: 뒤에서 하던 일을 기다리지 않고 곧 끝남', took < 6000, `${took}ms`);
  check('종료: 클라이언트에 1012(재시작)로 알림', p.closeCode === 1012, String(p.closeCode));
  const raw = new DatabaseSync(path.join(srv.dataDir, 'game.db'));
  raw.prepare('UPDATE characters SET data = ? WHERE id = ?').run('{"xp":1,', bad.charId);
  raw.close();
  const s2 = await startServer(ENV, srv.dataDir);
  Object.assign(srv, s2);
  const q = new Bot('지속이2');
  await q.connect(p.token, p.charId);
  check('재시작: 캐릭터가 그대로', q.me.lv === 9 && q.me.gold === gold && Math.hypot(q.me.x - 12, q.me.z - 190) < 1 && q.me.att.can === false, JSON.stringify([q.me.lv, q.me.gold, gold, q.me.x, q.me.z]));
  // 읽을 수 없는 자료는 새 캐릭터로 덮어쓰지 않고 접속을 막는다
  const errs = serverErrors.length;
  const why = await new Bot('깨진이2').connect(bad.token, bad.charId).then(() => '접속됨', (e) => e.code);
  await sleep(100);
  const online = (await api('GET', '/api/status')).data.online;
  q.close();
  const peek = new DatabaseSync(path.join(srv.dataDir, 'game.db'), { readOnly: true });
  const left = peek.prepare('SELECT data FROM characters WHERE id = ?').get(bad.charId).data;
  peek.close();
  check('깨진 자료: 접속을 막고 원본을 남김', why === 'char' && left === '{"xp":1,' && online === 1, JSON.stringify([why, left, online]));
  serverErrors.length = errs;   // 일부러 낸 오류는 빼고 센다
}

await runSuite('운영·사회', async (srv) => {
  // 서로 상관없는 묶음은 함께 돌린다
  await Promise.all([step('계정', accounts), step('접속', sessions), step('사회', social), step('일일', daily), step('이동', movement), step('예산', hoard), step('결투 회복', duelHeal), step('보안', () => security(srv))]);
  await step('연결 제한', () => connLimit(srv));
  await step('재시작', () => restart(srv));
  check('서버 오류 로그 없음', serverErrors.length === 0, serverErrors.join(' | ').slice(0, 500));
}, ENV);
