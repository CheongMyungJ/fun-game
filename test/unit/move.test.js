// 저장소 옮기기: 빠짐없이 옮기고, 두 번 옮기지 않고, 비어 있지 않은 곳은 건드리지 않는다. TEST_DATABASE_URL 이 있으면 Postgres 로도 돌린다
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDb } from '../../server/db/index.js';
import { moveDb } from '../../server/db/move.js';

const acc = (username) => ({ username, hash: 'aa', salt: 'bb', recovery: 'cc' });
async function fill(db) {
  const a = await db.createAccount(acc('alice_1')), gone = await db.createAccount(acc('gone_1')), b = await db.createAccount(acc('bob_22')); await db.deleteAccount(gone);
  const c = (await db.createCharacter(a, '범이', 'mage', { gold: 77, memo: "따옴표 ' 와 ? 와 \\" }, 4)).id;
  for (let i = 0; i < 230; i++) await db.audit('운영', '시험' + i);
  await db.addBlock(a, b, 'bob'); await db.kvSet('world', { day: 0.4 }); const token = await db.createSession(a);
  return { a, b, c, token, row: await db.claimCharacter(c, a) };
}
async function suite(from, to) {
  const s = await fill(from), n = await moveDb(from.driver, to.driver);
  assert.equal(n.accounts, 2); assert.equal(n.characters, 1); assert.equal(n.audit, 230);
  const c = await to.getCharacter(s.c); assert.deepEqual(JSON.parse(c.data), { gold: 77, memo: "따옴표 ' 와 ? 와 \\" }); assert.equal(c.name, '범이'); assert.equal(c.created, s.row.created);
  assert.equal((await to.sessionAccount(s.token)).id, s.a, '로그인이 이어진다'); assert.deepEqual(await to.kvGet('world'), { day: 0.4 }); assert.equal((await to.blocks(s.a)).length, 1);
  assert.equal(await from.saveCharacter(s.c, s.row.rev, 9, 9, '{}'), false, '옛 서버는 더 저장하지 못한다');
  assert.ok(await to.createAccount(acc('new_33')) > s.b, '번호가 이어진다');
  // 다시 켜도 새 저장소의 자료를 되돌리지 않는다
  const r = await to.claimCharacter(s.c, s.a); assert.equal(await to.saveCharacter(s.c, r.rev, 5, 10, '{"gold":1}'), true);
  assert.equal(await moveDb(from.driver, to.driver), null); assert.equal((await to.getCharacter(s.c)).level, 5);
  assert.equal((await from.getAccount('alice_1')).id, s.a, '옛 자료는 남는다');
}
async function refuses(from, to) {
  await fill(from); await to.createAccount(acc('other_1'));
  await assert.rejects(moveDb(from.driver, to.driver), /비어 있지 않아/); assert.equal((await to.counts()).accounts, 1);
}

for (const [name, run] of [['모두 옮긴다', suite], ['비어 있지 않으면 거절한다', refuses]]) test('SQLite: ' + name, async () => {
  const dirs = [0, 1].map(() => fs.mkdtempSync(path.join(os.tmpdir(), 'tigerhill-move-'))), [a, b] = await Promise.all(dirs.map((dataDir) => openDb({ dataDir })));
  try { await run(a, b); } finally { await a.close(); await b.close(); for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); }
});

const PG = process.env.TEST_DATABASE_URL;
for (const [name, run] of [['모두 옮긴다', suite], ['비어 있지 않으면 거절한다', refuses]]) test('Postgres: ' + name, { skip: !PG }, async () => {
  const { default: pg } = await import('pg'), top = new pg.Client({ connectionString: PG }); await top.connect();
  const names = ['a', 'b'].map((k) => `move_${k}_${process.pid}_${Date.now()}`), urls = names.map((n) => { const u = new URL(PG); u.pathname = '/' + n; return u.href; }), dbs = [];
  try {
    for (const n of names) await top.query('CREATE DATABASE ' + n);
    for (const databaseUrl of urls) dbs.push(await openDb({ databaseUrl })); await run(...dbs);
    if (run === suite) { const again = await openDb({ databaseUrl: urls[1], moveFrom: urls[0] }); assert.equal((await again.counts()).accounts, 3); await again.close(); }
  } finally { for (const d of dbs) await d.close(); for (const n of names) await top.query('DROP DATABASE IF EXISTS ' + n); await top.end(); }
});
