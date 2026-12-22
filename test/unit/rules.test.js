// 규칙 단위 테스트: 설정, 접속 IP, 비밀번호, 말 거르기, 일일 의뢰, 건물 충돌
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../../server/config.js';
import { makeClientIp, ipKey, banText } from '../../server/http.js';
import { hashPassword, checkPassword, newRecoveryCode, checkRecovery, passwordProblem } from '../../server/accounts.js';
import { RateLimiter } from '../../server/ratelimit.js';
import { maskChat, nameProblem } from '../../server/filter.js';
import { dailyQuests, dailyBonus, dayKey, msToNextDay, ATTENDANCE } from '../../shared/daily.js';
import { insideSolid } from '../../shared/collision.js';
import { STRUCTURE_LIST, STRUCTURES, NPCS, TOWNS, SPAWN_POINT, SPAWNS, walkable } from '../../shared/world.js';
import { addBudget } from '../../server/game/player.js';
import { ITEMS } from '../../shared/items.js';
import { MONSTERS } from '../../shared/monsters.js';
import { MAX_LEVEL } from '../../shared/constants.js';

test('설정: 기본값과 잘못된 값', () => {
  assert.equal(loadConfig({}).port, 8080);
  assert.throws(() => loadConfig({ PORT: 'abc' }), /PORT/);
  assert.throws(() => loadConfig({ DATABASE_URL: 'mysql://x' }), /DATABASE_URL/);
  assert.ok(loadConfig({ ADMIN_USERS: 'Boss, gm_1' }).adminUsers.has('boss'));
});

test('접속 IP: 지어낸 헤더에 속지 않는다', () => {
  const req = (h) => ({ headers: h, socket: { remoteAddress: '10.0.0.9' } });
  const xff = { 'x-forwarded-for': '1.1.1.1, 2.2.2.2, 3.3.3.3' };
  assert.equal(makeClientIp(loadConfig({}))(req(xff)), '10.0.0.9');
  assert.equal(makeClientIp(loadConfig({ TRUST_PROXY: '1' }))(req(xff)), '3.3.3.3');
  assert.equal(makeClientIp(loadConfig({ TRUST_PROXY: '2' }))(req(xff)), '2.2.2.2');
  assert.equal(makeClientIp(loadConfig({ TRUST_PROXY: '1', CLIENT_IP_HEADER: 'CF-Connecting-IP' }))(req({ ...xff, 'cf-connecting-ip': '9.9.9.9' })), '9.9.9.9');
});

test('접속 IP: IPv6 는 /64 하나로 센다', () => {
  assert.equal(ipKey('2001:db8:1:2:3:4:5:6'), ipKey('2001:db8:1:2:ffff::1'));
  assert.equal(ipKey('2001:0DB8:0001:0002::1'), ipKey('2001:db8:1:2::9'));
  assert.notEqual(ipKey('2001:db8:1:2::1'), ipKey('2001:db8:1:3::1'));
  assert.equal(ipKey('::ffff:10.1.2.3'), '10.1.2.3');
  assert.equal(ipKey('::1'), '0:0:0:0::/64');
  assert.equal(ipKey('10.1.2.3'), '10.1.2.3');
  assert.equal(ipKey(undefined), '?');
});

test('이동 예산: 얹어 주는 것을 쌓아 두어도 상한이 있다', () => {
  const p = { budget: 8 };
  for (let i = 0; i < 100; i++) addBudget(p, 10);
  assert.ok(p.budget <= 25);
});

test('비밀번호와 복구 코드', async () => {
  const a = await hashPassword('correct horse');
  assert.ok(await checkPassword(a, 'correct horse'));
  assert.ok(!await checkPassword(a, 'correct hors'));
  assert.ok(!await checkPassword(null, 'x'));
  const rec = newRecoveryCode();
  assert.match(rec.code, /^[2-9A-Z]{4}(-[2-9A-Z]{4}){3}$/);
  assert.ok(checkRecovery({ recovery: rec.hash }, rec.code.toLowerCase().replaceAll('-', ' ')));
  assert.ok(!checkRecovery({ recovery: rec.hash }, newRecoveryCode().code));
  assert.ok(!checkRecovery({ recovery: null }, rec.code));
  assert.ok(!checkRecovery(null, rec.code));
  for (const bad of ['short', 'password', 'aaaaaaaaa', 'tester_a', 5]) assert.ok(passwordProblem(bad, 'Tester_A'), String(bad));
  assert.equal(passwordProblem('secret12', 'tester_a'), null);
});

test('정지 안내문', () => {
  assert.equal(banText({ banned_until: 0 }), null);
  assert.match(banText({ banned_until: Date.now() + 1e6, ban_reason: '도배' }), /까지, 사유: 도배/);
  assert.match(banText({ banned_until: Date.now() + 100 * 365 * 86400000 }), /영구/);
});

test('요청 제한', () => {
  const l = new RateLimiter();
  assert.deepEqual([1, 2, 3].map(() => l.hit('k', 2, 1000)), [false, false, true]);
  assert.ok(l.full('k', 2)); l.clear('k'); assert.ok(!l.full('k', 2));
});

test('욕설 가리기: 흔한 말은 그대로', () => {
  for (const ok of ['안녕하세요', '다시 발견했어요', '시발점', '시발역 앞', '새끼 도깨비 잡아요', '보지 마세요', '자지 말고 사냥', '숫자 18 개', '개년도 달력?'.slice(4)]) assert.equal(maskChat(ok), ok);
  for (const bad of ['씨발', '시1발', '병.신', '개새끼야', 'ㅅㅂ', 'fuck']) assert.match(maskChat(bad), /\*/, bad);
  assert.equal(maskChat('씨발 뭐야 씨발'), '** 뭐야 **');
});

test('이름 검사', () => {
  for (const ok of ['범돌', '이순신', '달래', 'bigman', '호랑이']) assert.equal(nameProblem(ok), null, ok);
  for (const bad of ['운영자', 'GM범', 'Admin7', '씨발놈', '시1발']) assert.ok(nameProblem(bad), bad);
});

test('일일 의뢰: 모든 레벨과 날짜에서 올바르다', () => {
  for (let d = 0; d < 60; d++) {
    const day = dayKey(Date.UTC(2026, 0, 1) + d * 86400000);
    for (let lv = 1; lv <= MAX_LEVEL; lv++) {
      const qs = dailyQuests(day, lv);
      assert.equal(qs.length, 3);
      assert.deepEqual(qs, dailyQuests(day, lv));
      for (const q of qs) {
        assert.ok(q.obj.n > 0 && q.reward.gold > 0 && q.reward.xp >= 0);
        for (const [id] of q.reward.items) assert.ok(ITEMS[id], id);
        if (q.obj.type === 'kill') assert.ok(MONSTERS[q.obj.target].lv <= lv + 2 && SPAWNS.some((s) => s.m === q.obj.target), `${lv} ${q.obj.target}`);
      }
    }
  }
  for (const r of [...ATTENDANCE, dailyBonus(1), dailyBonus(20)]) for (const [id] of r.items) assert.ok(ITEMS[id], id);
});

test('날짜는 한국 자정에 바뀐다', () => {
  assert.equal(dayKey(Date.UTC(2026, 0, 1, 14, 59)), '2026-01-01');
  assert.equal(dayKey(Date.UTC(2026, 0, 1, 15, 0)), '2026-01-02');
  assert.equal(msToNextDay(Date.UTC(2026, 0, 1, 14, 59)), 60000);
});

test('건물 충돌체: 건물 안은 막히고 사람과 시작점은 밖에 있다', () => {
  let n = 0;
  for (const s of STRUCTURE_LIST) if (STRUCTURES[s.kind].solid) { n++; assert.ok(insideSolid(s.x, s.z), s.kind); }
  assert.ok(n > 10);
  assert.ok(!insideSolid(SPAWN_POINT.x, SPAWN_POINT.z, 0.4));
  for (const p of NPCS) assert.ok(!insideSolid(p.x, p.z, -0.6), p.id);
  for (const t of TOWNS) assert.ok(walkable(t.x, t.z), t.id);
});
