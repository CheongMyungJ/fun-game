// SQLite 드라이버 (Node 내장). 파일 하나에 저장하므로 혼자 운영할 때 가장 간단하다.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export function openSqlite(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'game.db');
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;');
  const cache = new Map();
  const prep = (sql) => {
    let s = cache.get(sql);
    if (!s) { s = db.prepare(sql); cache.set(sql, s); }
    return s;
  };
  const ops = {
    async all(sql, params = []) { return prep(sql).all(...params); },
    async get(sql, params = []) { return prep(sql).get(...params) || null; },
    async run(sql, params = []) { return Number(prep(sql).run(...params).changes); },
    async exec(sql) { db.exec(sql); },
  };
  // 연결이 하나뿐이므로 트랜잭션은 한 번에 하나씩, 그동안 다른 질의는 기다린다(끼어들면 함께 되돌려질 수 있다)
  let chain = Promise.resolve();
  let active = 0;
  const outer = {};
  for (const [name, fn] of Object.entries(ops)) outer[name] = async (...a) => { while (active) await chain; return fn(...a); };
  return {
    kind: 'sqlite', file,
    ...outer,
    dialect: (sql) => sql.replaceAll('{ID}', 'INTEGER PRIMARY KEY AUTOINCREMENT').replaceAll('{BIG}', 'INTEGER'),
    tx(fn) {
      active++;
      const job = chain.then(async () => {
        db.exec('BEGIN IMMEDIATE');
        try { const r = await fn(ops); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
      }).finally(() => { active--; });
      chain = job.catch(() => {});
      return job;
    },
    isUniqueError: (e) => /UNIQUE constraint/i.test(e?.message || ''),
    // 열려 있는 상태에서 안전하게 사본을 만든다
    async backup(to) {
      while (active) await chain;
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.rmSync(to, { force: true });
      db.prepare('VACUUM INTO ?').run(to);
    },
    async close() { await chain; try { db.close(); } catch { /* 이미 닫힘 */ } },
  };
}
