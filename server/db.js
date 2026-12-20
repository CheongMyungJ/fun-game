// SQLite 저장소: 계정, 세션, 캐릭터
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const SESSION_TTL = 30 * 24 * 3600 * 1000;

export function openDb(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, 'game.db'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      account_id INTEGER NOT NULL,
      created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS characters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER NOT NULL,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      class_id TEXT NOT NULL,
      level INTEGER NOT NULL DEFAULT 1,
      data TEXT NOT NULL,
      created INTEGER NOT NULL,
      updated INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_char_account ON characters(account_id);
  `);
  const q = {
    insAccount: db.prepare('INSERT INTO accounts (username, hash, salt, created) VALUES (?, ?, ?, ?)'),
    getAccount: db.prepare('SELECT * FROM accounts WHERE username = ?'),
    insSession: db.prepare('INSERT INTO sessions (token, account_id, created) VALUES (?, ?, ?)'),
    getSession: db.prepare('SELECT * FROM sessions WHERE token = ?'),
    delOldSessions: db.prepare('DELETE FROM sessions WHERE created < ?'),
    listChars: db.prepare('SELECT id, name, class_id, level FROM characters WHERE account_id = ? ORDER BY id'),
    countChars: db.prepare('SELECT COUNT(*) AS n FROM characters WHERE account_id = ?'),
    getChar: db.prepare('SELECT * FROM characters WHERE id = ?'),
    getCharByName: db.prepare('SELECT id FROM characters WHERE name = ?'),
    insChar: db.prepare('INSERT INTO characters (account_id, name, class_id, level, data, created, updated) VALUES (?, ?, ?, 1, ?, ?, ?)'),
    saveChar: db.prepare('UPDATE characters SET level = ?, data = ?, updated = ? WHERE id = ?'),
    delChar: db.prepare('DELETE FROM characters WHERE id = ? AND account_id = ?'),
  };
  q.delOldSessions.run(Date.now() - SESSION_TTL);

  return {
    createAccount(username, hash, salt) {
      return Number(q.insAccount.run(username.toLowerCase(), hash, salt, Date.now()).lastInsertRowid);
    },
    getAccount(username) { return q.getAccount.get(username.toLowerCase()) || null; },
    createSession(token, accountId) { q.insSession.run(token, accountId, Date.now()); },
    // 토큰 → 계정 id (없거나 만료면 null)
    sessionAccount(token) {
      if (typeof token !== 'string' || token.length < 10 || token.length > 100) return null;
      const s = q.getSession.get(token);
      if (!s || s.created < Date.now() - SESSION_TTL) return null;
      return s.account_id;
    },
    listCharacters(accountId) {
      return q.listChars.all(accountId).map((c) => ({ id: c.id, name: c.name, classId: c.class_id, level: c.level }));
    },
    countCharacters(accountId) { return q.countChars.get(accountId).n; },
    getCharacter(id) { return q.getChar.get(id) || null; },
    nameTaken(name) { return !!q.getCharByName.get(name); },
    createCharacter(accountId, name, classId, data) {
      const now = Date.now();
      return Number(q.insChar.run(accountId, name, classId, JSON.stringify(data), now, now).lastInsertRowid);
    },
    saveCharacter(id, level, data) { q.saveChar.run(level, JSON.stringify(data), Date.now(), id); },
    deleteCharacter(id, accountId) { return q.delChar.run(id, accountId).changes > 0; },
    close() { try { db.close(); } catch { /* 이미 닫힘 */ } },
  };
}
