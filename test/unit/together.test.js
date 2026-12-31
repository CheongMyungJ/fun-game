// 문파 의뢰·레벨과 장터 규칙 단위 테스트
import test from 'node:test';
import assert from 'node:assert/strict';
import { GUILD, GUILD_KEYS, GUILD_NAME_RE, addGuildXp, guildMods, guildNeed, guildQuests, QUEST_XP, ALL_XP } from '../../shared/guild.js';
import { BAZAAR_CATS, bazaarCat, bazaarFee, searchItems } from '../../shared/bazaar.js';
import { ITEMS } from '../../shared/items.js';
import { MOD_KEYS } from '../../shared/gear.js';
import { weekKey } from '../../shared/trial.js';
import { togetherInit } from '../../server/game/together.js';
import { guildJoin, guildCredit, guildPlayers, updateGuilds } from '../../server/game/guild.js';
import { countDeed } from '../../server/game/deeds.js';

test('주간 의뢰: 주와 문파원 수만으로 정해지고, 사람이 늘면 목표가 늘되 한 사람 몫은 줄어든다', () => {
  const seen = new Set();
  for (let w = 0; w < 60; w++) {
    const k = weekKey(Date.UTC(2026, 0, 5) + w * 7 * 86400000), one = guildQuests(k, 1), many = guildQuests(k, 20);
    assert.deepEqual(one, guildQuests(k, 1));
    assert.equal(new Set(one.map((q) => q.key)).size, 3);
    one.forEach((q, i) => {
      seen.add(q.key);
      assert.equal(many[i].key, q.key);
      assert.ok(many[i].n > q.n && many[i].n / 20 < q.n, q.key);
    });
    for (let s = 1; s < GUILD.max; s++) guildQuests(k, s).forEach((q, i) => assert.ok(guildQuests(k, s + 1)[i].n >= q.n));
  }
  assert.deepEqual(seen, GUILD_KEYS);      // 모든 의뢰가 언젠가는 나온다
  assert.ok(seen.has('dungeon'));
});

test('문파 레벨: 끝까지 오르고, 힘은 능력 배율 이름으로만 준다', () => {
  const g = { level: 1, xp: 0 };
  let weeks = 0;
  while (g.level < GUILD.maxLevel) { addGuildXp(g, QUEST_XP * 3 + ALL_XP); weeks++; }
  assert.ok(weeks > 8 && weeks < 30, String(weeks));
  assert.deepEqual([g.xp, guildNeed(g.level), addGuildXp(g, 999)], [0, 0, 0]);
  for (let l = 1; l <= GUILD.maxLevel; l++) for (const [k, v] of Object.entries(guildMods(l))) assert.ok(MOD_KEYS.includes(k) && v > 0 && v <= 0.1);
  for (const ok of ['청룡', '백호문12', 'TigerHil']) assert.ok(GUILD_NAME_RE.test(ok));
  for (const no of ['용', '아홉글자나되는문파', '청 룡', '<b>']) assert.ok(!GUILD_NAME_RE.test(no));
});

test('장터: 분류와 찾기', () => {
  const cats = new Set(BAZAAR_CATS.map((c) => c.id)), used = new Set();
  for (const d of Object.values(ITEMS)) { const c = bazaarCat(d.id); if (d.type === 'trade' || d.bound) assert.equal(c, null, d.id); else { assert.ok(cats.has(c), d.id); used.add(c); } }
  assert.deepEqual(used, cats);
  assert.equal(bazaarCat('constructor'), null);
  assert.deepEqual([bazaarFee(1), bazaarFee(100), bazaarFee(101)], [1, 5, 6]);
  assert.ok(searchItems('철 광석').includes('iron_ore'));
  assert.ok(!searchItems('범골 한지').length && !searchItems(' ').length);
});

// 가짜 세계에서 문파 의뢰를 끝까지 해 본다
test('문파 의뢰: 업적을 세는 곳에서 함께 세고, 셋을 끝내면 레벨이 오른다. 주가 바뀌면 새로 시작한다', async () => {
  const sent = [], saved = [];
  const row = (id, grade) => ({ id, name: 'p' + id, classId: 'mage', lv: 10, seen: 0, grade, joined: 0 });
  const world = {
    now: Date.UTC(2026, 11, 22), clock() { return this.now; }, players: new Map(), send: (p, o) => sent.push([p.charId, typeof o === 'string' ? JSON.parse(o) : o]), sys() {}, sendStats() {}, sendNear() {}, fail(w, e) { throw e; },
    db: { guildIdOf: async () => 7, loadGuild: async () => ({ id: 7, name: '청룡문', note: '', level: 1, xp: 0, week: null, members: [row(1, 2), row(2, 0)], asks: [] }), saveGuild: async (g) => { saved.push(structuredClone({ level: g.level, xp: g.xp, week: g.week })); } },
  };
  togetherInit(world);
  const player = (charId) => ({ charId, name: 'p' + charId, classId: 'mage', lv: 10, eq: {}, buffs: [], sk: { lv: {}, tr: {}, ps: {} }, deeds: { cnt: {}, got: [], title: '' }, title: '', mem: null, guild: null, joins: [], hp: 1, mp: 1, stats: null });
  const [a, b] = [player(1), player(2)];
  for (const p of [a, b]) { world.byChar.set(p.charId, p); guildJoin(world, p); }
  await new Promise((r) => setTimeout(r, 20));
  const g = a.guild;
  assert.ok(g && b.guild === g && guildPlayers(world, g).length === 2);      // 함께 들어와도 문파는 하나만 읽는다
  assert.equal(a.stats.mods.xp, 0.01);
  const qs = guildQuests(weekKey(world.now), 2);
  assert.deepEqual(g.qs, qs);
  countDeed(world, a, qs[0].key, 1);
  assert.equal(g.week.p[0], 1);
  countDeed(world, a, 'nothing', 5);
  guildCredit(world, b, qs[0].key, 1e9);                                     // 넘쳐도 목표까지만
  assert.deepEqual([g.week.p[0], g.week.c[0], g.xp, g.level], [qs[0].n, 1, QUEST_XP, 1]);
  guildCredit(world, b, qs[0].key, 5);
  assert.equal(g.xp, QUEST_XP);                                              // 끝낸 의뢰는 다시 세지 않는다
  for (const q of qs.slice(1)) guildCredit(world, a, q.key, q.n);
  assert.deepEqual([g.level, g.xp], [2, QUEST_XP * 3 + ALL_XP - guildNeed(1)]);
  assert.equal(a.stats.mods.gold, 0.02);
  assert.ok(Math.round(g.week.by[1] + g.week.by[2]) === 300);
  updateGuilds(world, world.now);
  assert.equal(saved.at(-1).level, 2);
  world.now += 7 * 86400000;
  updateGuilds(world, world.now);
  assert.deepEqual([g.week.k, g.week.p, g.week.c, g.level], [weekKey(world.now), [0, 0, 0], [0, 0, 0], 2]);
  assert.ok(sent.some(([id, m]) => id === 2 && m.t === 'guild' && m.s === 'wk'));
  // 아무도 없으면 메모리에서 내린다
  world.byChar.clear();
  world.now += 60000; updateGuilds(world, world.now);
  world.now += 61000; updateGuilds(world, world.now);
  assert.equal(world.guilds.size, 0);
});
