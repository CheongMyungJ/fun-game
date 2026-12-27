// 친구·문파·장터·우편 자료. 여럿이 한꺼번에 하거나 서버가 도중에 꺼져도 물건과 돈이 늘거나 사라지지 않게, 옮기는 일은 모두 트랜잭션 하나로 한다.
import { FRIENDS } from '../../shared/constants.js';
import { GUILD } from '../../shared/guild.js';
import { BAZAAR, bazaarFee } from '../../shared/bazaar.js';

// 할 수 없는 일. why 는 까닭의 이름, more 는 알려 줄 값
export class Refused extends Error { constructor(why, more = {}) { super(why); this.why = why; Object.assign(this, more); } }

const json = (s, or) => { try { return JSON.parse(s); } catch { return or; } };
const mailRow = (m) => ({ id: m.id, kind: m.kind, title: m.title, gold: Number(m.gold), items: json(m.items, []), at: Number(m.created) });
const saleRow = (r) => ({ id: r.id, seller: r.seller, sellerId: r.seller_id, item: r.item, inst: json(r.inst, {}), n: r.n, price: Number(r.price), until: Number(r.until) });

// 캐릭터 저장에 딸린 일들을 그 저장과 같은 묶음에서 한다(saves.js 참고).
// op 를 함께 적어 두므로, 끝났다는 답을 못 받아 다시 하더라도 같은 일을 두 번 하지 않고 지난번 결과를 돌려준다
export async function runExtras(t, charId, extras) {
  const out = [];
  for (const x of extras) {
    const old = await t.get('SELECT detail FROM trades WHERE op = ?', [x.op]);
    if (old) { out.push(json(old.detail, {})); continue; }
    let r;
    try { r = await x.run(t) || {}; } catch (e) { if (e instanceof Refused) e.extra = x; throw e; }
    await t.run('INSERT INTO trades (op, char_id, kind, detail, created) VALUES (?, ?, ?, ?, ?)', [x.op, charId, x.kind, JSON.stringify(r), Date.now()]);
    out.push(r);
  }
  return out;
}

// ---------------------------------------------------------------- 묶음 안에서 하는 일 (t: 트랜잭션)
const lock = (d) => (d.kind === 'postgres' ? ' FOR UPDATE' : '');   // SQLite 는 쓰는 트랜잭션이 어차피 하나씩이다

// 우편 넣기. { id, kind, title, gold, items, at }
export async function putMail(t, charId, { kind, title, gold = 0, items = [] }) {
  const now = Date.now();
  const r = await t.get('INSERT INTO mail (char_id, kind, title, gold, items, created) VALUES (?, ?, ?, ?, ?, ?) RETURNING id', [charId, kind, title, gold, JSON.stringify(items), now]);
  return { id: r.id, kind, title, gold, items, at: now };
}
// 우편 꺼내기. 하나라도 없으면 거절
export async function takeMail(t, charId, ids) {
  for (const id of ids) if (!await t.run('DELETE FROM mail WHERE id = ? AND char_id = ?', [id, charId])) throw new Refused('gone');
  return { ids };
}

// 장터에 올리기. it: { cat, item, inst, n, price }
export async function putSale(t, seller, it) {
  const { n } = await t.get('SELECT COUNT(*) AS n FROM market WHERE seller_id = ?', [seller.id]);
  if (Number(n) >= BAZAAR.slots) throw new Refused('full');
  const now = Date.now();
  const r = await t.get('INSERT INTO market (seller_id, seller, cat, item, inst, n, price, until, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id',
    [seller.id, seller.name, it.cat, it.item, JSON.stringify(it.inst), it.n, it.price, now + BAZAAR.hours * 3600000, now]);
  return { id: r.id, item: it.item, inst: it.inst, n: it.n, price: it.price };
}
// 사기: 산 물건은 산 사람의 우편으로, 값은 수수료를 떼고 판 사람의 우편으로. 돈은 부르는 쪽이 캐릭터 저장에서 이미 뺐다.
// forUpdate: 두 사람이 같은 물건을 살 때 한 사람이 끝날 때까지 다른 사람이 기다리게 한다
export async function takeSale(t, buyer, { id, n, price }, names, forUpdate = '') {
  const r = await t.get('SELECT * FROM market WHERE id = ?' + forUpdate, [id]);
  if (!r || Number(r.until) <= Date.now()) throw new Refused('gone');
  if (r.seller_id === buyer.id) throw new Refused('mine');
  if (Number(r.price) !== price) throw new Refused('price');
  if (n > r.n) throw new Refused('few', { left: r.n });
  if (n === r.n) await t.run('DELETE FROM market WHERE id = ?', [id]);
  else await t.run('UPDATE market SET n = n - ? WHERE id = ?', [n, id]);
  const total = n * price, fee = bazaarFee(total), inst = json(r.inst, {}), what = names(r.item, inst, n);
  return {
    id, item: r.item, n, price, total, seller: r.seller_id,
    got: await putMail(t, buyer.id, { kind: 'buy', title: `${what} 산 물건`, items: [{ ...inst, id: r.item, n }] }),
    paid: await putMail(t, r.seller_id, { kind: 'sold', title: `${what} 판 값 (수수료 ${fee}냥 뺌)`, gold: total - fee }),
  };
}
// 장터에서 내려 주인의 우편으로
const backMail = (t, r, title) => putMail(t, r.seller_id, { kind: 'back', title, items: [{ ...json(r.inst, {}), id: r.item, n: r.n }] });

// 문파 세우기
export async function makeGuild(t, charId, name) {
  if (await t.get('SELECT guild_id FROM guild_members WHERE char_id = ?', [charId])) throw new Refused('member');
  if (await t.get('SELECT id FROM guilds WHERE lower(name) = lower(?)', [name])) throw new Refused('name');
  const now = Date.now();
  const { id } = await t.get('INSERT INTO guilds (name, created) VALUES (?, ?) RETURNING id', [name, now]);
  await t.run('INSERT INTO guild_members (char_id, guild_id, grade, joined) VALUES (?, ?, 2, ?)', [charId, id, now]);
  await t.run('DELETE FROM guild_joins WHERE char_id = ?', [charId]);
  return { id };
}
async function dropGuild(t, id) {
  await t.run('DELETE FROM guild_members WHERE guild_id = ?', [id]);
  await t.run('DELETE FROM guild_joins WHERE guild_id = ?', [id]);
  await t.run('DELETE FROM guilds WHERE id = ?', [id]);
}

// 캐릭터를 지울 때 딸린 것들. 문주였으면 등급이 높고 먼저 들어온 사람에게 넘어가고, 아무도 없으면 문파도 사라진다
export async function forgetChar(t, id) {
  await t.run('DELETE FROM friends WHERE char_id = ? OR other_id = ?', [id, id]);
  await t.run('DELETE FROM guild_joins WHERE char_id = ?', [id]);
  await t.run('DELETE FROM market WHERE seller_id = ?', [id]);
  await t.run('DELETE FROM mail WHERE char_id = ?', [id]);
  await t.run('DELETE FROM trades WHERE char_id = ?', [id]);
  await t.run('DELETE FROM home_visits WHERE owner_id = ? OR guest_id = ?', [id, id]);
  const m = await t.get('SELECT guild_id, grade FROM guild_members WHERE char_id = ?', [id]);
  if (!m) return;
  await t.run('DELETE FROM guild_members WHERE char_id = ?', [id]);
  const next = await t.get('SELECT char_id FROM guild_members WHERE guild_id = ? ORDER BY grade DESC, joined, char_id LIMIT 1', [m.guild_id]);
  if (!next) await dropGuild(t, m.guild_id);
  else if (m.grade === 2) await t.run('UPDATE guild_members SET grade = 2 WHERE char_id = ?', [next.char_id]);
}

// ---------------------------------------------------------------- db 객체에 더하는 것
export function togetherDb(d) {
  const person = (r) => ({ id: r.id, name: r.name, classId: r.class_id, lv: r.level, seen: Number(r.updated) });
  const PERSON = 'c.id, c.name, c.class_id, c.level, c.updated';
  const countFriends = async (t, id) => Number((await t.get('SELECT COUNT(*) AS n FROM friends WHERE char_id = ? AND state = 1', [id])).n);
  async function befriend(t, a, b) {
    if (await countFriends(t, a) >= FRIENDS.max) throw new Refused('full');
    if (await countFriends(t, b) >= FRIENDS.max) throw new Refused('theirFull');
    const now = Date.now();
    for (const [x, y] of [[a, b], [b, a]]) await t.run('INSERT INTO friends (char_id, other_id, state, created) VALUES (?, ?, 1, ?) ON CONFLICT (char_id, other_id) DO UPDATE SET state = 1', [x, y, now]);
  }
  return {
    rowLock: lock(d),

    // ---------------------------------------------------------- 친구
    // { list: 친구, reqs: 나에게 온 신청, sent: 내가 보낸 신청 }
    async friends(id) {
      const mine = await d.all(`SELECT f.state, ${PERSON} FROM friends f JOIN characters c ON c.id = f.other_id WHERE f.char_id = ? ORDER BY c.name`, [id]);
      const asks = await d.all(`SELECT ${PERSON}, c.account_id FROM friends f JOIN characters c ON c.id = f.char_id WHERE f.other_id = ? AND f.state = 0 ORDER BY f.created DESC LIMIT 60`, [id]);
      return { list: mine.filter((r) => r.state === 1).map(person), sent: mine.filter((r) => r.state === 0).map(person), reqs: asks.map((r) => ({ ...person(r), accountId: r.account_id })) };
    },
    // 신청. 상대가 먼저 신청해 두었으면 바로 친구가 된다. 'sent' | 'friends'
    friendAsk: (from, to) => d.tx(async (t) => {
      const mine = await t.get('SELECT state FROM friends WHERE char_id = ? AND other_id = ?', [from, to]);
      if (mine) throw new Refused(mine.state ? 'already' : 'asked');
      if (await t.get('SELECT state FROM friends WHERE char_id = ? AND other_id = ?', [to, from])) { await befriend(t, from, to); return 'friends'; }
      if (await countFriends(t, from) >= FRIENDS.max) throw new Refused('full');
      const { n } = await t.get('SELECT COUNT(*) AS n FROM friends WHERE char_id = ? AND state = 0', [from]);
      if (Number(n) >= FRIENDS.asks) throw new Refused('asks');
      const { n: their } = await t.get('SELECT COUNT(*) AS n FROM friends WHERE other_id = ? AND state = 0', [to]);
      if (Number(their) >= FRIENDS.max) throw new Refused('theirAsks');
      await t.run('INSERT INTO friends (char_id, other_id, state, created) VALUES (?, ?, 0, ?)', [from, to, Date.now()]);
      return 'sent';
    }),
    // from 이 보낸 신청에 답한다
    friendAnswer: (me, from, ok) => d.tx(async (t) => {
      if (!await t.get('SELECT state FROM friends WHERE char_id = ? AND other_id = ? AND state = 0', [from, me])) throw new Refused('gone');
      if (ok) await befriend(t, me, from); else await t.run('DELETE FROM friends WHERE char_id = ? AND other_id = ?', [from, me]);
    }),
    // 친구, 보낸 신청, 받은 신청을 모두 없앤다
    friendRemove: (a, b) => d.run('DELETE FROM friends WHERE (char_id = ? AND other_id = ?) OR (char_id = ? AND other_id = ?)', [a, b, b, a]),
    isBlocked: async (accountId, blockedId) => !!await d.get('SELECT 1 AS ok FROM blocks WHERE account_id = ? AND blocked_id = ?', [accountId, blockedId]),

    // ---------------------------------------------------------- 놀러 간 집
    homeRow: (id) => d.get('SELECT name, level, data FROM characters WHERE id = ?', [id]),
    // 하루에 글 한 번, 텃밭 돕기 한 번. 이미 했으면 Refused('done')
    homeVisit: (owner, guest, name, day, { word = -1, help = 0 }) => d.tx(async (t) => {
      const was = await t.get('SELECT word, help FROM home_visits WHERE owner_id = ? AND guest_id = ? AND day = ?' + lock(d), [owner, guest, day]);
      if (was && ((word >= 0 && was.word >= 0) || (help && was.help))) throw new Refused('done');
      if (was) await t.run('UPDATE home_visits SET name = ?, word = ?, help = ?, created = ? WHERE owner_id = ? AND guest_id = ? AND day = ?', [name, word >= 0 ? word : was.word, help || was.help, Date.now(), owner, guest, day]);
      else await t.run('INSERT INTO home_visits (owner_id, guest_id, day, name, word, help, created) VALUES (?, ?, ?, ?, ?, ?, ?)', [owner, guest, day, name, word, help, Date.now()]);
    }),
    homeBook: async (owner, limit) => (await d.all('SELECT name, word, help, created FROM home_visits WHERE owner_id = ? ORDER BY created DESC LIMIT ?', [owner, limit])).map((r) => ({ n: r.name, w: r.word, help: r.help ? 1 : 0, at: Number(r.created) })),
    // 주인이 모르는 사이 텃밭을 돌봐 준 사람들. 한 번만 돌려준다
    homeHelps: async (owner) => (await d.all('UPDATE home_visits SET help = 2 WHERE owner_id = ? AND help = 1 RETURNING name', [owner])).map((r) => r.name),

    // ---------------------------------------------------------- 우편
    mails: async (id, limit) => (await d.all('SELECT * FROM mail WHERE char_id = ? ORDER BY id LIMIT ?', [id, limit])).map(mailRow),
    addMail: (id, mail) => d.tx((t) => putMail(t, id, mail)),

    // ---------------------------------------------------------- 장터
    // 살 수 있는 물건. { list, more }
    async sales({ cat, items, sort, page }) {
      const where = ['until > ?'], args = [Date.now()];
      if (cat) { where.push('cat = ?'); args.push(cat); }
      if (items) { if (!items.length) return { list: [], more: false }; where.push(`item IN (${items.map(() => '?').join(', ')})`); args.push(...items); }
      const order = { low: 'price, id', high: 'price DESC, id', new: 'id DESC' }[sort] || 'price, id';
      const rows = await d.all(`SELECT * FROM market WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ? OFFSET ?`, [...args, BAZAAR.page + 1, page * BAZAAR.page]);
      return { list: rows.slice(0, BAZAAR.page).map(saleRow), more: rows.length > BAZAAR.page };
    },
    mySales: async (id) => (await d.all('SELECT * FROM market WHERE seller_id = ? ORDER BY id', [id])).map(saleRow),
    // 같은 물건이 지금 얼마에 나와 있나. 장비는 등급이 같은 것끼리 견준다
    async lowPrice(item, r) {
      const rows = await d.all('SELECT inst, price FROM market WHERE item = ? AND until > ? ORDER BY price LIMIT 200', [item, Date.now()]);
      const hit = rows.find((x) => (json(x.inst, {}).r || 0) === (r || 0));
      return hit ? Number(hit.price) : 0;
    },
    // 거두기: 내린 물건은 우편으로. 이미 팔렸으면 null
    cancelSale: (sellerId, id, title) => d.tx(async (t) => {
      const r = await t.get('DELETE FROM market WHERE id = ? AND seller_id = ? RETURNING *', [id, sellerId]);
      return r ? backMail(t, r, title(r.item, json(r.inst, {}), r.n)) : null;
    }),
    // 때가 지난 물건을 주인에게 돌려보낸다. [{ charId, mail }]
    async expireSales(title, limit = 100) {
      const old = await d.all('SELECT id FROM market WHERE until <= ? ORDER BY until LIMIT ?', [Date.now(), limit]);
      if (!old.length) return [];
      return d.tx(async (t) => {
        const out = [];
        for (const { id } of old) {
          const r = await t.get('DELETE FROM market WHERE id = ? RETURNING *', [id]);   // 다른 서버가 먼저 치웠으면 없다
          if (r) out.push({ charId: r.seller_id, mail: await backMail(t, r, title(r.item, json(r.inst, {}), r.n)) });
        }
        return out;
      });
    },

    // ---------------------------------------------------------- 문파
    guildIdOf: async (charId) => (await d.get('SELECT guild_id FROM guild_members WHERE char_id = ?', [charId]))?.guild_id || 0,
    // { id, name, note, level, xp, week, members: [], asks: [] } | null
    async loadGuild(id) {
      const g = await d.get('SELECT * FROM guilds WHERE id = ?', [id]);
      if (!g) return null;
      const members = await d.all(`SELECT m.grade, m.joined, ${PERSON} FROM guild_members m JOIN characters c ON c.id = m.char_id WHERE m.guild_id = ? ORDER BY m.grade DESC, m.joined`, [id]);
      const asks = await d.all(`SELECT ${PERSON} FROM guild_joins j JOIN characters c ON c.id = j.char_id WHERE j.guild_id = ? AND j.kind = 'ask' ORDER BY j.created`, [id]);
      return { id: g.id, name: g.name, note: g.note, level: g.level, xp: Number(g.xp), week: json(g.week, null), vil: json(g.vil, null), members: members.map((m) => ({ ...person(m), grade: m.grade, joined: Number(m.joined) })), asks: asks.map(person) };
    },
    saveGuild: (g) => d.run('UPDATE guilds SET level = ?, xp = ?, week = ?, vil = ? WHERE id = ?', [g.level, g.xp, JSON.stringify(g.week), JSON.stringify(g.vil || null), g.id]),
    // 마을을 거니는 문파원들의 모습
    guildLooks: (ids) => (ids.length ? d.all(`SELECT id, name, class_id, level, data FROM characters WHERE id IN (${ids.map(() => '?').join(',')})`, ids) : Promise.resolve([])),
    guildNote: (id, note) => d.run('UPDATE guilds SET note = ? WHERE id = ?', [note, id]),
    findGuilds: async (text, limit = 20) => (await d.all(
      `SELECT g.id, g.name, g.note, g.level, g.vil, (SELECT COUNT(*) FROM guild_members m WHERE m.guild_id = g.id) AS n FROM guilds g ${text ? "WHERE lower(g.name) LIKE ? ESCAPE '!'" : ''} ORDER BY g.level DESC, g.xp DESC, g.id LIMIT ?`,
      text ? [`%${text.toLowerCase().replace(/[!%_]/g, (c) => '!' + c)}%`, limit] : [limit])).map((g) => ({ id: g.id, name: g.name, note: g.note, level: g.level, n: Number(g.n), v: Object.values(json(g.vil, null)?.lv || {}).reduce((a, b) => a + (Number(b) || 0), 0) })),
    // 나에게 온 초대와 내가 한 신청
    guildJoins: async (charId) => (await d.all('SELECT j.kind, g.id, g.name, g.level FROM guild_joins j JOIN guilds g ON g.id = j.guild_id WHERE j.char_id = ? ORDER BY j.created DESC', [charId])),
    // 신청('ask')이나 초대('inv')를 남긴다. 상대 쪽에서 이미 청해 두었으면 'match'(바로 들이면 된다)
    guildJoinPut: (gid, charId, kind) => d.tx(async (t) => {
      if (await t.get('SELECT guild_id FROM guild_members WHERE char_id = ?', [charId])) throw new Refused('member');
      const old = await t.get('SELECT kind FROM guild_joins WHERE guild_id = ? AND char_id = ?', [gid, charId]);
      if (old) { if (old.kind === kind) throw new Refused('asked'); return 'match'; }
      if (!await t.get('SELECT id FROM guilds WHERE id = ?', [gid])) throw new Refused('gone');
      const { n } = await t.get('SELECT COUNT(*) AS n FROM guild_joins WHERE guild_id = ? AND kind = ?', [gid, kind]);
      if (Number(n) >= GUILD.asksMax) throw new Refused('asks');
      const { n: mine } = await t.get('SELECT COUNT(*) AS n FROM guild_joins WHERE char_id = ? AND kind = ?', [charId, kind]);
      if (Number(mine) >= GUILD.myAsksMax) throw new Refused('myAsks');
      await t.run('INSERT INTO guild_joins (guild_id, char_id, kind, created) VALUES (?, ?, ?, ?)', [gid, charId, kind, Date.now()]);
      return 'sent';
    }),
    guildJoinDrop: (gid, charId) => d.run('DELETE FROM guild_joins WHERE guild_id = ? AND char_id = ?', [gid, charId]),
    // 신청·초대가 있는 사람을 문하로 들인다. 들어온 사람을 돌려준다
    guildAdmit: (gid, charId, kind) => d.tx(async (t) => {
      if (!await t.get('SELECT id FROM guilds WHERE id = ?' + lock(d), [gid])) throw new Refused('gone');
      if (!await t.get('SELECT kind FROM guild_joins WHERE guild_id = ? AND char_id = ? AND kind = ?', [gid, charId, kind])) throw new Refused('gone');
      if (await t.get('SELECT guild_id FROM guild_members WHERE char_id = ?', [charId])) throw new Refused('member');
      const { n } = await t.get('SELECT COUNT(*) AS n FROM guild_members WHERE guild_id = ?', [gid]);
      if (Number(n) >= GUILD.max) throw new Refused('full');
      const now = Date.now();
      await t.run('INSERT INTO guild_members (char_id, guild_id, grade, joined) VALUES (?, ?, 0, ?)', [charId, gid, now]);
      await t.run('DELETE FROM guild_joins WHERE char_id = ?', [charId]);
      return { ...person(await t.get(`SELECT ${PERSON} FROM characters c WHERE c.id = ?`, [charId])), grade: 0, joined: now };
    }),
    guildRemove: (gid, charId) => d.run('DELETE FROM guild_members WHERE guild_id = ? AND char_id = ?', [gid, charId]),
    guildGrade: (gid, charId, grade) => d.run('UPDATE guild_members SET grade = ? WHERE guild_id = ? AND char_id = ?', [grade, gid, charId]),
    guildHand: (gid, from, to) => d.tx(async (t) => {
      if (!await t.run('UPDATE guild_members SET grade = 2 WHERE guild_id = ? AND char_id = ?', [gid, to])) throw new Refused('gone');
      await t.run('UPDATE guild_members SET grade = 1 WHERE guild_id = ? AND char_id = ?', [gid, from]);
    }),
    guildEnd: (gid) => d.tx((t) => dropGuild(t, gid)),
  };
}
