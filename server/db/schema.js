// 스키마 변경 목록. 한번 배포한 항목은 고치지 말고 새 항목을 뒤에 더한다.
// {ID} 는 자동 증가 기본 키, {BIG} 은 큰 정수(ms 시각 등), {NOCASE} 는 대소문자 무시로 바뀐다.
export const MIGRATIONS = [
  {
    id: 1, name: '기본 표',
    sql: `
      CREATE TABLE IF NOT EXISTS accounts (
        id {ID},
        username TEXT NOT NULL UNIQUE,
        hash TEXT NOT NULL,
        salt TEXT NOT NULL,
        created {BIG} NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        account_id {BIG} NOT NULL,
        created {BIG} NOT NULL
      );
      CREATE TABLE IF NOT EXISTS characters (
        id {ID},
        account_id {BIG} NOT NULL,
        name TEXT NOT NULL,
        class_id TEXT NOT NULL,
        level INTEGER NOT NULL DEFAULT 1,
        data TEXT NOT NULL,
        created {BIG} NOT NULL,
        updated {BIG} NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_char_account ON characters(account_id);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_char_name ON characters(lower(name));`,
  },
  {
    id: 2, name: '운영: 권한·제재·복구 코드·차단·신고·기록',
    sql: `
      ALTER TABLE accounts ADD COLUMN role TEXT NOT NULL DEFAULT 'user';
      ALTER TABLE accounts ADD COLUMN recovery TEXT;
      ALTER TABLE accounts ADD COLUMN banned_until {BIG} NOT NULL DEFAULT 0;
      ALTER TABLE accounts ADD COLUMN ban_reason TEXT;
      ALTER TABLE accounts ADD COLUMN muted_until {BIG} NOT NULL DEFAULT 0;
      ALTER TABLE accounts ADD COLUMN last_login {BIG} NOT NULL DEFAULT 0;
      ALTER TABLE accounts ADD COLUMN terms_at {BIG} NOT NULL DEFAULT 0;
      ALTER TABLE characters ADD COLUMN xp {BIG} NOT NULL DEFAULT 0;
      ALTER TABLE characters ADD COLUMN rev {BIG} NOT NULL DEFAULT 0;
      DELETE FROM sessions;
      ALTER TABLE sessions ADD COLUMN used {BIG} NOT NULL DEFAULT 0;
      CREATE INDEX IF NOT EXISTS idx_session_account ON sessions(account_id);
      CREATE INDEX IF NOT EXISTS idx_char_rank ON characters(level DESC, xp DESC);
      CREATE TABLE blocks (
        account_id {BIG} NOT NULL,
        blocked_id {BIG} NOT NULL,
        name TEXT NOT NULL,
        created {BIG} NOT NULL,
        PRIMARY KEY (account_id, blocked_id)
      );
      CREATE TABLE reports (
        id {ID},
        reporter_id {BIG} NOT NULL,
        reporter TEXT NOT NULL,
        target_id {BIG} NOT NULL,
        target TEXT NOT NULL,
        kind TEXT NOT NULL,
        memo TEXT NOT NULL,
        chat TEXT NOT NULL,
        created {BIG} NOT NULL,
        done {BIG} NOT NULL DEFAULT 0
      );
      CREATE TABLE audit (
        id {ID},
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        target TEXT NOT NULL,
        detail TEXT NOT NULL,
        created {BIG} NOT NULL
      );
      CREATE TABLE kv (
        k TEXT PRIMARY KEY,
        v TEXT NOT NULL,
        updated {BIG} NOT NULL
      );`,
  },
  {
    // friends: (나, 상대). state 0 신청함 / 1 친구(양쪽에 한 줄씩)     guild_members.grade: 0 문하, 1 장로, 2 문주     guild_joins.kind: 'ask' 신청 / 'inv' 초대
    // market.price: 한 개 값     trades: 저장과 함께 끝낸 거래. 답을 못 받아 다시 할 때 같은 일을 두 번 하지 않게 하고, 다툼이 생겼을 때 살펴본다
    id: 3, name: '함께: 친구·문파·장터·우편',
    sql: `
      CREATE TABLE friends (
        char_id {BIG} NOT NULL,
        other_id {BIG} NOT NULL,
        state INTEGER NOT NULL DEFAULT 0,
        created {BIG} NOT NULL,
        PRIMARY KEY (char_id, other_id)
      );
      CREATE INDEX idx_friend_other ON friends(other_id, state);
      CREATE TABLE guilds (
        id {ID},
        name TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        level INTEGER NOT NULL DEFAULT 1,
        xp {BIG} NOT NULL DEFAULT 0,
        week TEXT NOT NULL DEFAULT '',
        created {BIG} NOT NULL
      );
      CREATE UNIQUE INDEX idx_guild_name ON guilds(lower(name));
      CREATE TABLE guild_members (
        char_id {BIG} PRIMARY KEY,
        guild_id {BIG} NOT NULL,
        grade INTEGER NOT NULL DEFAULT 0,
        joined {BIG} NOT NULL
      );
      CREATE INDEX idx_member_guild ON guild_members(guild_id);
      CREATE TABLE guild_joins (
        guild_id {BIG} NOT NULL,
        char_id {BIG} NOT NULL,
        kind TEXT NOT NULL,
        created {BIG} NOT NULL,
        PRIMARY KEY (guild_id, char_id)
      );
      CREATE INDEX idx_joins_char ON guild_joins(char_id);
      CREATE TABLE market (
        id {ID},
        seller_id {BIG} NOT NULL,
        seller TEXT NOT NULL,
        cat TEXT NOT NULL,
        item TEXT NOT NULL,
        inst TEXT NOT NULL,
        n INTEGER NOT NULL,
        price {BIG} NOT NULL,
        until {BIG} NOT NULL,
        created {BIG} NOT NULL
      );
      CREATE INDEX idx_market_cat ON market(cat, price);
      CREATE INDEX idx_market_item ON market(item, price);
      CREATE INDEX idx_market_seller ON market(seller_id);
      CREATE INDEX idx_market_until ON market(until);
      CREATE TABLE mail (
        id {ID},
        char_id {BIG} NOT NULL,
        kind TEXT NOT NULL,
        title TEXT NOT NULL,
        gold {BIG} NOT NULL DEFAULT 0,
        items TEXT NOT NULL DEFAULT '[]',
        created {BIG} NOT NULL
      );
      CREATE INDEX idx_mail_char ON mail(char_id, id);
      CREATE TABLE trades (
        op TEXT PRIMARY KEY,
        char_id {BIG} NOT NULL,
        kind TEXT NOT NULL,
        detail TEXT NOT NULL,
        created {BIG} NOT NULL
      );
      CREATE INDEX idx_trades_created ON trades(created);`,
  },
  {
    // 집에 놀러 온 사람. word: 방명록에 남긴 글의 번호(-1 없음), help: 0 없음 / 1 텃밭을 돌봤지만 주인이 아직 모름 / 2 반영됨
    id: 4, name: 'home',
    sql: `
      CREATE TABLE home_visits (
        owner_id {BIG} NOT NULL,
        guest_id {BIG} NOT NULL,
        day TEXT NOT NULL,
        name TEXT NOT NULL,
        word INTEGER NOT NULL DEFAULT -1,
        help INTEGER NOT NULL DEFAULT 0,
        created {BIG} NOT NULL,
        PRIMARY KEY (owner_id, guest_id, day)
      );
      CREATE INDEX idx_home_visits_guest ON home_visits(guest_id);
      CREATE INDEX idx_home_visits_created ON home_visits(created);`,
  },
  {
    id: 5, name: '문파 마을',
    sql: `ALTER TABLE guilds ADD COLUMN vil TEXT NOT NULL DEFAULT '';`,
  },
];

export async function migrate(driver, onApply = () => {}) {
  // 서버 두 대가 동시에 켜져도 한쪽만 바꾸도록 잠근다(Postgres). SQLite 는 BEGIN IMMEDIATE 가 같은 일을 한다
  const lock = async (t) => { if (driver.kind === 'postgres') await t.run('SELECT pg_advisory_xact_lock(740120)'); };
  await driver.tx(async (t) => {
    await lock(t);
    await t.exec(driver.dialect('CREATE TABLE IF NOT EXISTS schema_migrations (id INTEGER PRIMARY KEY, name TEXT NOT NULL, applied {BIG} NOT NULL)'));
  });
  for (const m of MIGRATIONS) {
    const applied = await driver.tx(async (t) => {
      await lock(t);
      if (await t.get('SELECT id FROM schema_migrations WHERE id = ?', [m.id])) return false;
      await t.exec(driver.dialect(m.sql));
      await t.run('INSERT INTO schema_migrations (id, name, applied) VALUES (?, ?, ?)', [m.id, m.name, Date.now()]);
      return true;
    });
    if (applied) onApply(m);
  }
}
