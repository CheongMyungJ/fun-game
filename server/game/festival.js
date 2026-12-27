// 절기 잔치(shared/festival.js): 날짜가 되면 잔치 마당을 열고 닫으며, 놀이는 손놀림을 받아 처음부터 다시 셈해 복을 준다
//   world.fest { id, key, from, until } | null, world.bells 온 마을이 친 종, p.ft 저장되는 것, p.ftRun { k, g, seed, at } 하고 있는 판, p.ftBack 꽃가마를 타기 전에 있던 자리
//   → { t:'fest', a:'play', k } { a:'done', m } { a:'stop' } { a:'rite', w } { a:'buy', i } { a:'ride' } { a:'back' }      ← { t:'fest', s: … } (protocol.js)
import { FEST, FT, FESTS, FEST_IDS, GAMES, RITES, WINDOWS, festAt, riteOpen, buffOf, starOf, bokOf, judgeGame, goodsOf, goodKey, goodName, gamesOf, rollFt, BELL } from '../../shared/festival.js';
import { toWorld } from '../../shared/nightmarket.js';
import { xpShare } from '../../shared/formulas.js';
import { josa } from '../../shared/josa.js';
import { canAddAll } from './inventory.js';
import { giveItems, addXp } from './rewards.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { wearNew } from './items.js';
import { homeChanged } from './home.js';
import { releaseForm, backPoint } from './form.js';
import { dismount } from './horse.js';
import { stopLife } from './life.js';
import { addBuff } from './player.js';
import { startKite } from './sights.js';
import { isInt } from './util.js';

const say = (world, p, o) => world.send(p, { t: 'fest', ...o });
const no = (world, p, text) => world.sys(p, text, 'warn');

// ---------------------------------------------------------------- 열고 닫기
export const festMsg = (world) => (world.fest ? { id: world.fest.id, key: world.fest.key, from: world.fest.from, until: world.fest.until, bells: world.bells || 0 } : null);
export function updateFest(world, now) {
  const f = world.festForce || festAt(now); if (f?.key === world.fest?.key) return;
  world.fest = f; world.bells = 0;
  for (const p of world.players.values()) { p.ftRun = null; if (f) rollFt(p.ft, now, f.key); }
  world.sendAll({ t: 'fest', s: f ? 'open' : 'shut', f: festMsg(world) });
}
// /fest hae|seol|boreum|dano|hangawi|off: 날짜와 상관없이 그 잔치를 연다
export function forceFest(world, id) { const w = WINDOWS.find((q) => q.id === id); world.festForce = w ? { id, key: id + '2026', from: world.now - 86400000, until: world.now + 5 * 86400000 } : null; updateFest(world, world.now); }
const has = (id) => FEST_IDS.includes(id);
export const isFest = has;

// ---------------------------------------------------------------- 손님
export function handleFest(world, p, msg) {
  if (msg.a === 'stop') { p.ftRun = null; return; }
  if (msg.a === 'done') return done(world, p, msg.m);
  if (msg.a === 'back') return back(world, p);
  const f = world.fest; if (!f) return no(world, p, '지금은 잔치가 없습니다.');
  if (p.lv < FT.lv) return no(world, p, `레벨 ${FT.lv}부터 잔치에 낄 수 있습니다.`);
  if (msg.a === 'ride') return ride(world, p);
  const S = FESTS[f.id].stalls, k = msg.k; if (!isInt(k, 0, S.length - 1)) return;
  const s = S[k], [x, z] = toWorld(FEST, ...s.at);
  if (p.run || p.grid || p.dead || p.ftRun || p.play || p.duel || Math.hypot(p.x - x, p.z - z) > FT.reach + 1.5) return;
  if (p.carry) return no(world, p, '짐을 내려놓고 오세요.');
  if (rollFt(p.ft, world.now, f.key)) say(world, p, { s: 'set', ft: p.ft });
  if (msg.a === 'play' && s.g) play(world, p, s, k); else if (msg.a === 'rite' && s.rite) rite(world, p, s, msg.w); else if (msg.a === 'buy' && s.shop) buy(world, p, msg.i);
}
function still(world, p) { stopLife(world, p, ''); dismount(world, p, 'act'); releaseForm(world, p, 'move'); p.parry = null; p.emo = null; }
function play(world, p, s, k) {
  still(world, p); const [x, z] = toWorld(FEST, ...s.at); world.teleport(p, x, z, FEST.r + (s.r ?? 0) + Math.PI);
  if (s.g === 'kite') return startKite(world, p, 1);
  p.ftRun = { k, g: s.g, seed: Math.floor(Math.random() * 2 ** 31), at: world.now };
  say(world, p, { s: 'go', k, g: s.g, seed: p.ftRun.seed });
}
function done(world, p, m) {
  const run = p.ftRun; if (!run || !world.fest) return; p.ftRun = null;
  const r = judgeGame(run.g, run.seed, m), took = world.now - run.at; if (!r) return;
  if (took < GAMES[run.g].min || took < r.t - 2500) return;      // 손놀림보다 빨리 끝날 수는 없다
  finish(world, p, run.g, r.pts);
}
// 한 판을 마쳤다. 하루 세 판까지 복을 받는다
function finish(world, p, g, pts) {
  const ft = p.ft, f = world.fest, star = starOf(g, pts), n = ft.n[g] || 0, top = pts > (ft.b[g] || 0), paid = n < FT.plays, bok = paid ? bokOf(star) : 0;
  if (top) ft.b[g] = pts; ft.c++; if (paid) ft.n[g] = n + 1; ft.bok += bok; ft.w |= 1 << FEST_IDS.indexOf(f.id);
  const xp = paid ? Math.round(xpShare(p.lv) * 0.007) : 0; if (xp) addXp(world, p, xp);
  if (g === 'bell') { world.bells = (world.bells || 0) + BELL.n; const all = Math.floor(world.bells / FT.bellAll) > Math.floor((world.bells - BELL.n) / FT.bellAll); world.sendAll({ t: 'fest', s: 'bells', n: world.bells, all: all ? 1 : 0, name: p.name }); }
  questCredit(world, p, 'fest', g, 1); countDeed(world, p, 'fest', 1); if (star === 3) countDeed(world, p, 'festtop', 1);
  say(world, p, { s: 'end', g, pts, star, top: top ? 1 : 0, bok, left: FT.plays - (ft.n[g] || 0), all: allDone(world, p), ft }); world.savePlayer(p);
}
// 연날리기는 볼거리의 연을 그대로 쓴다(sights.js 가 끝날 때 부른다)
export function festKite(world, p, h) { if (world.fest && gamesOf(world.fest.id).includes('kite')) finish(world, p, 'kite', h); }
// 오늘 놀이마다 한 판 이상 하고 풍속까지 했으면 덤
function allDone(world, p) {
  const ft = p.ft; if (ft.a || !ft.r || !gamesOf(world.fest.id).every((g) => ft.n[g])) return 0;
  ft.a = 1; ft.bok += FT.all; world.sys(p, `오늘의 잔치를 두루 즐겼습니다! 복 ${FT.all}을 더 받았습니다.`, 'good'); return 1;
}
// 풍속: 하루 한 번
function rite(world, p, s, w) {
  const ft = p.ft, R = RITES[s.rite]; if (!isInt(w, 0, 2)) return;
  if (ft.r) return no(world, p, '오늘은 벌써 했습니다. 내일 다시 오세요.');
  if (!riteOpen(s.rite, world.dayTime(world.now))) return no(world, p, R.sky === 'sun' ? '아직 해가 뜰 때가 아닙니다.' : '아직 달이 뜰 때가 아닙니다.');
  still(world, p); const [x, z] = toWorld(FEST, ...s.at); world.teleport(p, x, z);
  ft.r = 1; ft.c++; ft.bok += FT.rite; ft.w |= 1 << FEST_IDS.indexOf(world.fest.id); const b = buffOf(w); addBuff(world, p, b, 3600);
  const gold = R.money ? 150 + p.lv * 40 : 0; if (gold) { p.gold += gold; world.sendGold(p); }
  const xp = Math.round(xpShare(p.lv) * 0.01); if (xp) addXp(world, p, xp);
  questCredit(world, p, 'fest', 'rite', 1); countDeed(world, p, 'fest', 1);
  world.sendNear(p, { t: 'fest', s: 'bow', id: p.id, r: s.rite }, p);
  say(world, p, { s: 'rite', r: s.rite, w, gold, bok: FT.rite, buff: b.name, all: allDone(world, p), ft }); world.savePlayer(p);
}
function buy(world, p, i) {
  const ft = p.ft, G = goodsOf(world.fest.id), g = isInt(i, 0, G.length - 1) ? G[i] : null; if (!g) return;
  if (g.once && (ft.got.includes(goodKey(g)) || (g.id && p.dress.own.includes(g.id)))) return no(world, p, '이미 받아 간 물건입니다.');
  if (ft.bok < g.c) return no(world, p, `복이 ${g.c - ft.bok} 모자랍니다.`);
  if (!g.once && !canAddAll(p.inv, [{ id: g.id, n: g.n }])) return no(world, p, '가방이 가득 찼습니다.');
  ft.bok -= g.c;
  if (g.furn) { p.home.store[g.furn] = (p.home.store[g.furn] || 0) + 1; ft.got.push(goodKey(g)); homeChanged(world, p); world.sys(p, `${josa(goodName(g), '을')} 우리 집 살림에 넣어 두었습니다.`, 'good'); }
  else if (g.once) { ft.got.push(goodKey(g)); wearNew(world, p, g.id); world.send(p, { t: 'newDress', id: g.id }); }
  else { world.send(p, { t: 'loot', items: giveItems(world, p, [{ id: g.id, n: g.n }]), gold: 0, xp: 0, quiet: 1 }); world.sendInv(p); }
  if (g.once) countDeed(world, p, 'festgood', 1);
  say(world, p, { s: 'got', i, ft }); world.savePlayer(p);
}

// ---------------------------------------------------------------- 꽃가마: 어디서든 잔치 마당으로, 그리고 타기 전 자리로
function ride(world, p) {
  if (p.run || p.grid) return no(world, p, '하던 일을 마치고 나와야 꽃가마를 탈 수 있습니다.');
  if (p.dead || p.duel || p.carry || p.ftRun || p.play) return no(world, p, p.carry ? '짐을 내려놓고 타세요.' : '지금은 탈 수 없습니다.');
  if (world.now - p.lastCombatAt < 5000) return no(world, p, '싸우는 중에는 꽃가마를 탈 수 없습니다.');
  if (Math.hypot(p.x - FEST.x, p.z - FEST.z) < FT.r + 8) return;
  const b = backPoint(p); p.ftBack = [b.x, b.z, b.r]; const [x, z] = toWorld(FEST, (Math.random() - 0.5) * 2, 11);
  world.teleport(p, x, z, FEST.r + Math.PI); say(world, p, { s: 'here', ret: 1 });
}
function back(world, p) { const q = p.ftBack; if (!q || p.run || p.grid || p.dead || p.duel || p.ftRun || p.play || world.now - p.lastCombatAt < 5000) return; p.ftBack = null; world.teleport(p, q[0], q[1], q[2]); say(world, p, { s: 'home' }); }
