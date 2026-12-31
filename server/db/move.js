// 저장소 옮기기: 다른 Postgres(from)의 자료를 비어 있는 새 저장소(to)로 한 번에 옮긴다.
//   환경 변수 MOVE_FROM_DATABASE_URL 이 있으면 서버를 켤 때 한 번 한다(server/db/index.js). 옛 자료는 지우지 않는다
import { MIGRATIONS } from './schema.js';

const TABLES = [...new Set(MIGRATIONS.flatMap((m) => [...m.sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?(\w+)/g)].map((x) => x[1])))];
const DONE = 'moved', BATCH = 100;

// 이미 옮겼으면 null, 옮겼으면 표마다 옮긴 줄 수. 잘못되면 새 저장소에는 아무것도 남기지 않고 오류를 낸다
export async function moveDb(from, to) {
  return to.tx(async (t) => {
    if (to.kind === 'postgres') await t.run('SELECT pg_advisory_xact_lock(740121)');
    if (await t.get('SELECT k FROM kv WHERE k = ?', [DONE])) return null;
    for (const k of ['accounts', 'characters']) if (Number((await t.get(`SELECT COUNT(*) AS n FROM ${k}`)).n)) throw new Error('새 저장소가 비어 있지 않아 옮기지 않았습니다. 새 저장소의 주소가 맞는지 확인하세요.');
    const out = {};
    await from.tx(async (f) => {
      const old = (await f.all('SELECT id FROM schema_migrations')).map((r) => r.id);
      if (MIGRATIONS.some((m) => !old.includes(m.id))) throw new Error('옛 저장소의 표가 지금 판과 달라 옮기지 않았습니다.');
      if (from.kind === 'postgres') await f.exec(`LOCK TABLE ${TABLES.join(', ')} IN SHARE ROW EXCLUSIVE MODE`);
      // 아직 켜져 있는 옛 서버가 이 뒤로 옛 저장소에 저장하지 못하게 한다(그 접속은 끊기고, 다시 들어오면 새 저장소를 쓴다)
      await f.run('UPDATE characters SET rev = rev + 1');
      for (const k of TABLES) {
        const rows = await f.all(`SELECT * FROM ${k}`), cols = rows.length ? Object.keys(rows[0]) : [];
        await t.run(`DELETE FROM ${k}`);
        for (let i = 0; i < rows.length; i += BATCH) {
          const part = rows.slice(i, i + BATCH);
          await t.run(`INSERT INTO ${k} (${cols.join(', ')}) VALUES ${part.map(() => `(${cols.map(() => '?').join(', ')})`).join(', ')}`, part.flatMap((r) => cols.map((c) => r[c])));
        }
        const { n } = await t.get(`SELECT COUNT(*) AS n FROM ${k}`);
        if (Number(n) !== rows.length) throw new Error(`${k}: ${rows.length}줄 가운데 ${n}줄만 옮겨졌습니다.`);
        // 다음에 매길 번호를 옮겨 온 번호 뒤로
        if (to.kind === 'postgres' && cols.includes('id')) await t.get(`SELECT setval(pg_get_serial_sequence('${k}', 'id'), (SELECT MAX(id) FROM ${k}))`);
        out[k] = rows.length;
      }
      await t.run('INSERT INTO kv (k, v, updated) VALUES (?, ?, ?)', [DONE, JSON.stringify(out), Date.now()]);
    });
    return out;
  });
}
