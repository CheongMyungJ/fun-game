// 저장소: 계정, 세션, 캐릭터, 차단, 신고, 운영 기록. 드라이버(SQLite/Postgres)와 무관하게 모두 비동기다.
import crypto from 'node:crypto';
import { openSqlite } from './sqlite.js';
import { migrate } from './schema.js';
import { togetherDb, forgetChar, runExtras } from './together.js';

const DAY = 24 * 3600 * 1000;
const SESSION_TTL = 30 * DAY;
// 개인정보 처리방침에 적은 보관 기간. 바꾸면 client/public/privacy.html 도 함께 고친다
const REPORT_KEEP = 90 * DAY, AUDIT_KEEP = 365 * DAY, TRADE_KEEP = 90 * DAY, VISIT_KEEP = 120 * DAY;
export const tokenHash = (token) => crypto.createHash('sha256').update(token).digest('hex');   // DB 가 새어도 로그인할 수 없게

export async function openDb({ dataDir, databaseUrl, dbPoolMax, moveFrom, log }) {
  let d;
  if (databaseUrl) {
    const { openPostgres } = await import('./postgres.js');
    d = openPostgres(databaseUrl, { max: dbPoolMax, onError: (e) => log?.warn('DB 연결이 끊겼습니다(자동으로 다시 연결)', { err: e }) });
  } else d = openSqlite(dataDir);
  await migrate(d, (m) => log?.info('DB 스키마 적용', { id: m.id, name: m.name }));
  if (databaseUrl && moveFrom && moveFrom !== databaseUrl) {
    const { openPostgres } = await import('./postgres.js'), { moveDb } = await import('./move.js'), old = openPostgres(moveFrom, { max: 1, queryTimeout: 120000 });
    // 옮기지 못하면 서버를 켜지 않는다. 빈 저장소로 게임이 열리면 기록이 사라진 것처럼 보이고, 두 곳에 나뉘어 쌓인다
    try { const n = await moveDb(old, d); log?.info(n ? '저장소를 옮겼습니다' : '저장소는 이미 옮겨져 있습니다. MOVE_FROM_DATABASE_URL 을 지워도 됩니다', n || {}); } finally { await old.close().catch(() => {}); }
  }

  const charRow = (c) => ({ id: c.id, name: c.name, classId: c.class_id, level: c.level });
  return {
    kind: d.kind,
    driver: d,
    async ping() { await d.get('SELECT 1 AS ok'); },

    // ---------------------------------------------------------- 계정
    // 아이디가 겹치면 null
    async createAccount({ username, hash, salt, recovery, role = 'user' }) {
      const now = Date.now();
      try {
        const r = await d.get('INSERT INTO accounts (username, hash, salt, recovery, role, created, last_login, terms_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id',
          [username.toLowerCase(), hash, salt, recovery || null, role, now, now, now]);
        return r.id;
      } catch (e) { if (d.isUniqueError(e)) return null; throw e; }
    },
    getAccount: (username) => d.get('SELECT * FROM accounts WHERE username = ?', [String(username).toLowerCase()]),
    getAccountById: (id) => d.get('SELECT * FROM accounts WHERE id = ?', [id]),
    async setPassword(id, hash, salt, recovery) {
      if (recovery) await d.run('UPDATE accounts SET hash = ?, salt = ?, recovery = ? WHERE id = ?', [hash, salt, recovery, id]);
      else await d.run('UPDATE accounts SET hash = ?, salt = ? WHERE id = ?', [hash, salt, id]);
    },
    setRecovery: (id, recovery) => d.run('UPDATE accounts SET recovery = ? WHERE id = ?', [recovery, id]),
    setRole: (id, role) => d.run('UPDATE accounts SET role = ? WHERE id = ?', [role, id]),
    touchLogin: (id) => d.run('UPDATE accounts SET last_login = ? WHERE id = ?', [Date.now(), id]),
    setBan: (id, until, reason) => d.run('UPDATE accounts SET banned_until = ?, ban_reason = ? WHERE id = ?', [until, reason || '', id]),
    setMute: (id, until) => d.run('UPDATE accounts SET muted_until = ? WHERE id = ?', [until, id]),
    // 계정과 딸린 자료를 모두 지운다. 신고 기록은 남기되 누구였는지는 지운다
    deleteAccount: (id) => d.tx(async (t) => {
      await t.run('DELETE FROM sessions WHERE account_id = ?', [id]);
      for (const c of await t.all('SELECT id FROM characters WHERE account_id = ?', [id])) await forgetChar(t, c.id);
      await t.run('DELETE FROM characters WHERE account_id = ?', [id]);
      await t.run('DELETE FROM blocks WHERE account_id = ? OR blocked_id = ?', [id, id]);
      await t.run("UPDATE reports SET reporter = '(탈퇴)', reporter_id = 0 WHERE reporter_id = ?", [id]);
      await t.run("UPDATE reports SET target = '(탈퇴)', target_id = 0, chat = '' WHERE target_id = ?", [id]);
      await t.run('DELETE FROM accounts WHERE id = ?', [id]);
    }),

    // ---------------------------------------------------------- 세션
    async createSession(accountId) {
      const token = crypto.randomBytes(24).toString('base64url');
      const now = Date.now();
      await d.run('INSERT INTO sessions (token, account_id, created, used) VALUES (?, ?, ?, ?)', [tokenHash(token), accountId, now, now]);
      // 한 계정의 로그인 기기는 최근 10개까지
      await d.run('DELETE FROM sessions WHERE account_id = ? AND token NOT IN (SELECT token FROM sessions WHERE account_id = ? ORDER BY created DESC LIMIT 10)', [accountId, accountId]);
      return token;
    },
    // 토큰 → 계정 행 (없거나 만료면 null)
    async sessionAccount(token) {
      if (typeof token !== 'string' || token.length < 10 || token.length > 100) return null;
      return d.get('SELECT a.* FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token = ? AND s.created >= ?', [tokenHash(token), Date.now() - SESSION_TTL]);
    },
    deleteSession: (token) => d.run('DELETE FROM sessions WHERE token = ?', [tokenHash(String(token))]),
    deleteSessions: (accountId) => d.run('DELETE FROM sessions WHERE account_id = ?', [accountId]),
    // 보관 기간이 지난 자료 지우기: 로그인 기록, 처리한 신고, 운영 기록
    async clean() {
      const now = Date.now();
      await d.run('DELETE FROM sessions WHERE created < ?', [now - SESSION_TTL]);
      await d.run('DELETE FROM reports WHERE done > 0 AND done < ?', [now - REPORT_KEEP]);
      await d.run('DELETE FROM audit WHERE created < ?', [now - AUDIT_KEEP]);
      await d.run('DELETE FROM trades WHERE created < ?', [now - TRADE_KEEP]);
      await d.run('DELETE FROM home_visits WHERE created < ?', [now - VISIT_KEEP]);
    },

    // ---------------------------------------------------------- 캐릭터
    async listCharacters(accountId) {
      return (await d.all('SELECT id, name, class_id, level, data FROM characters WHERE account_id = ? ORDER BY id', [accountId])).map((c) => ({ ...charRow(c), data: c.data }));
    },
    getCharacter: (id) => d.get('SELECT * FROM characters WHERE id = ?', [id]),
    findCharacter: (name) => d.get('SELECT id, account_id, name, class_id, level FROM characters WHERE lower(name) = lower(?)', [name]),
    // 반환: { id } | { error: 'full' | 'name' }
    async createCharacter(accountId, name, classId, data, slots) {
      const now = Date.now();
      try {
        return await d.tx(async (t) => {
          if (d.kind === 'postgres') await t.get('SELECT id FROM accounts WHERE id = ? FOR UPDATE', [accountId]);
          const { n } = await t.get('SELECT COUNT(*) AS n FROM characters WHERE account_id = ?', [accountId]);
          if (Number(n) >= slots) return { error: 'full' };
          const r = await t.get('INSERT INTO characters (account_id, name, class_id, level, data, created, updated) VALUES (?, ?, ?, 1, ?, ?, ?) RETURNING id',
            [accountId, name, classId, JSON.stringify(data), now, now]);
          return { id: r.id };
        });
      } catch (e) { if (d.isUniqueError(e)) return { error: 'name' }; throw e; }
    },
    deleteCharacter: (id, accountId) => d.tx(async (t) => {
      if (!await t.run('DELETE FROM characters WHERE id = ? AND account_id = ?', [id, accountId])) return false;
      await forgetChar(t, id);
      return true;
    }),
    // 접속: rev 를 하나 올려 이 서버(이 접속)가 주인임을 표시하고 최신 데이터를 읽는다.
    // 이후 저장은 같은 rev 일 때만 되므로, 배포 교체 중 옛 서버가 새 데이터를 덮어쓸 수 없다.
    claimCharacter: (id, accountId) => d.get('UPDATE characters SET rev = rev + 1 WHERE id = ? AND account_id = ? RETURNING *', [id, accountId]),
    // 저장. 주인이 바뀌었거나 지워졌으면 false
    // extras: 이 저장과 한 몸으로 끝나야 하는 일(장터, 우편, 문파 세우기). 모두 되거나 모두 안 된다. 있으면 그 결과들의 배열을 돌려준다
    async saveCharacter(id, rev, level, xp, data, extras) {
      const save = (t) => t.run('UPDATE characters SET level = ?, xp = ?, data = ?, updated = ? WHERE id = ? AND rev = ?', [level, xp, data, Date.now(), id, rev]);
      if (!extras?.length) return (await save(d)) > 0;
      return d.tx(async (t) => ((await save(t)) > 0 ? runExtras(t, id, extras) : false));
    },
    async ranking(limit = 50) {
      return (await d.all('SELECT id, name, class_id, level, xp FROM characters WHERE (level > 1 OR xp > 0) ORDER BY level DESC, xp DESC, updated ASC LIMIT ?', [limit])).map(charRow);
    },

    // ---------------------------------------------------------- 차단·신고·기록
    blocks: (accountId) => d.all('SELECT blocked_id, name FROM blocks WHERE account_id = ? ORDER BY created', [accountId]),
    addBlock: (accountId, blockedId, name) => d.run('INSERT INTO blocks (account_id, blocked_id, name, created) VALUES (?, ?, ?, ?) ON CONFLICT (account_id, blocked_id) DO NOTHING', [accountId, blockedId, name, Date.now()]),
    removeBlock: (accountId, blockedId) => d.run('DELETE FROM blocks WHERE account_id = ? AND blocked_id = ?', [accountId, blockedId]),
    addReport: (r) => d.run('INSERT INTO reports (reporter_id, reporter, target_id, target, kind, memo, chat, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [r.reporterId, r.reporter, r.targetId, r.target, r.kind, r.memo, r.chat, Date.now()]),
    openReports: (limit = 20) => d.all('SELECT * FROM reports WHERE done = 0 ORDER BY id DESC LIMIT ?', [limit]),
    closeReport: (id) => d.run('UPDATE reports SET done = ? WHERE id = ? AND done = 0', [Date.now(), id]),
    audit: (actor, action, target = '', detail = '') => d.run('INSERT INTO audit (actor, action, target, detail, created) VALUES (?, ?, ?, ?, ?)', [actor, action, target, detail, Date.now()]),

    // ---------------------------------------------------------- 친구·문파·장터·우편
    ...togetherDb(d),

    // ---------------------------------------------------------- 서버 상태 보관
    async kvGet(k) { const r = await d.get('SELECT v FROM kv WHERE k = ?', [k]); try { return r ? JSON.parse(r.v) : null; } catch { return null; } },
    kvSet: (k, v) => d.run('INSERT INTO kv (k, v, updated) VALUES (?, ?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v, updated = excluded.updated', [k, JSON.stringify(v), Date.now()]),
    async counts() {
      const a = await d.get('SELECT COUNT(*) AS n FROM accounts'), c = await d.get('SELECT COUNT(*) AS n FROM characters'), r = await d.get('SELECT COUNT(*) AS n FROM reports WHERE done = 0');
      return { accounts: Number(a.n), characters: Number(c.n), openReports: Number(r.n) };
    },
    backup: d.backup ? (to) => d.backup(to) : null,
    close: () => d.close(),
  };
}
