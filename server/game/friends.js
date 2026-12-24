// 친구: 신청은 상대가 접속해 있지 않아도 남는다. 목록에는 접속 여부와 있는 곳이 보이고, 친구가 들어오면 알려 준다.
import { FRIENDS } from '../../shared/constants.js';
import { NAME_RE } from '../../shared/protocol.js';
import { areaAt } from '../../shared/world.js';
import { findOnline } from './social.js';
import { later, tooFast } from './later.js';
import { homeName } from './home.js';
import { isInt } from './util.js';

const BACK_QUIET = 90000;   // 잠깐 끊겼다 다시 들어온 것은 알리지 않는다

const WORDS = {
  already: '이미 친구입니다.', asked: '이미 신청했습니다. 답을 기다리는 중입니다.', gone: '이미 사라진 신청입니다.',
  full: `친구는 ${FRIENDS.max}명까지 맺을 수 있습니다.`, theirFull: '상대의 친구 목록이 가득 찼습니다.',
  asks: `답을 기다리는 신청이 너무 많습니다. (${FRIENDS.asks}명까지)`, theirAsks: '상대에게 온 신청이 너무 많아 보낼 수 없습니다.',
};

// 지금 있는 곳의 이름
export const placeName = (p) => (p.room ? homeName(p) : p.run?.dun ? p.run.dun.name : p.run?.pro ? '장승 고개' : p.run?.hunt ? '쇠동이의 꿈속' : p.run ? '산군의 시련' : areaAt(p.x, p.z).name);

const brief = (f) => ({ cid: f.id, n: f.name, c: f.classId, lv: f.lv });
function row(world, f) {
  const q = world.byChar.get(f.id);
  return q ? { ...brief(f), lv: q.lv, on: 1, at: placeName(q) } : { ...brief(f), on: 0, seen: f.seen };
}
function sendList(world, p) {
  if (!p.fr) return;
  world.send(p, { t: 'friends', s: 'set', list: p.fr.list.map((f) => row(world, f)), reqs: p.fr.reqs.filter((f) => !p.blocked.has(f.accountId)).map(brief), sent: p.fr.sent.map(brief) });
}

// DB 에서 다시 읽어 보낸다. 겹쳐 부르면 나중 것만 쓴다
async function load(world, p) {
  const seq = p.frSeq = (p.frSeq || 0) + 1;
  const fr = await world.db.friends(p.charId);
  if (p.gone || p.frSeq !== seq) return;
  p.fr = fr;
  sendList(world, p);
}
const reload = (world, p) => { if (p && !p.gone) load(world, p).catch((e) => world.fail('친구 읽기', e)); };

export function friendsJoin(world, p) {
  const left = world.leftAt.get(p.charId) || 0, quiet = world.now - left < BACK_QUIET;
  load(world, p).then(() => {
    if (p.gone || !p.fr) return;
    for (const f of p.fr.list) {
      const q = world.byChar.get(f.id);
      if (q) world.send(q, { t: 'friends', s: 'on', ...row(world, { id: p.charId, name: p.name, classId: p.classId, lv: p.lv }), ...(quiet ? { quiet: 1 } : null) });
    }
  }).catch((e) => world.fail('친구 읽기', e));
}
export function friendsLeave(world, p) {
  world.leftAt.set(p.charId, world.now);
  for (const f of p.fr?.list || []) {
    const q = world.byChar.get(f.id);
    if (!q) continue;
    const mine = q.fr?.list.find((x) => x.id === p.charId);
    if (mine) { mine.seen = Date.now(); mine.lv = p.lv; }
    world.send(q, { t: 'friends', s: 'off', cid: p.charId });
  }
}
// 캐릭터가 지워졌다
export function friendsForget(world, charId) {
  for (const q of world.players.values()) if (q.fr && [q.fr.list, q.fr.reqs, q.fr.sent].some((l) => l.some((f) => f.id === charId))) reload(world, q);
}

export function handleFriends(world, p) {
  if (!tooFast(world, p, 'friends', 15)) sendList(world, p);
}

export function handleFriendReq(world, p, msg) {
  if (tooFast(world, p, 'friendReq', 10)) return;
  const t = findOnline(world, msg);
  const name = t ? t.name : typeof msg.n === 'string' ? msg.n.trim() : '';
  if (!NAME_RE.test(name)) return world.sys(p, t || msg.n === undefined ? '접속해 있지 않은 사람입니다.' : '그런 이름의 사람이 없습니다.', 'warn');
  later(world, p, '친구 신청', async () => {
    const c = t ? { id: t.charId, account_id: t.accountId, name: t.name } : await world.db.findCharacter(name);
    if (!c) return world.sys(p, '그런 이름의 사람이 없습니다.', 'warn');
    if (c.account_id === p.accountId) return world.sys(p, '내 캐릭터와는 친구를 맺을 수 없습니다.', 'warn');
    if (p.blocked.has(c.account_id)) return world.sys(p, '차단한 사람입니다. 먼저 차단을 풀어 주세요.', 'warn');
    const said = `${c.name}님에게 친구 신청을 보냈습니다.`;
    if (await world.db.isBlocked(c.account_id, p.accountId)) return world.sys(p, said);   // 차단당했는지는 알리지 않는다
    const r = await world.db.friendAsk(p.charId, c.id);
    const q = world.byChar.get(c.id);
    reload(world, p); reload(world, q);
    if (r === 'friends') return madeFriends(world, p, q, c.name);
    world.sys(p, said);
    if (q) world.send(q, { t: 'friends', s: 'req', cid: p.charId, n: p.name, c: p.classId, lv: p.lv });
  }, WORDS);
}
function madeFriends(world, p, q, name) {
  world.sys(p, `${name}님과 친구가 되었습니다.`, 'good');
  if (q) world.sys(q, `${p.name}님과 친구가 되었습니다.`, 'good');
}

export function handleFriendAns(world, p, msg) {
  if (!isInt(msg.cid, 1, 1e15) || tooFast(world, p, 'friendAns')) return;
  const from = p.fr?.reqs.find((f) => f.id === msg.cid);
  if (!from) return;
  later(world, p, '친구 신청 답', async () => {
    await world.db.friendAnswer(p.charId, from.id, !!msg.ok);
    const q = world.byChar.get(from.id);
    reload(world, p); reload(world, q);
    if (msg.ok) madeFriends(world, p, q, from.name);
  }, WORDS);
}

// 친구 지우기, 보낸 신청 거두기
export function handleFriendDel(world, p, msg) {
  if (!isInt(msg.cid, 1, 1e15) || tooFast(world, p, 'friendDel')) return;
  const f = p.fr && [...p.fr.list, ...p.fr.sent].find((x) => x.id === msg.cid);
  if (!f) return;
  later(world, p, '친구 지우기', async () => {
    await world.db.friendRemove(p.charId, f.id);
    reload(world, p); reload(world, world.byChar.get(f.id));
    world.sys(p, `${f.name}님을 친구 목록에서 지웠습니다.`);
  });
}

// 차단하면 친구와 신청도 없앤다
export function friendBlocked(world, p, t) {
  world.db.friendRemove(p.charId, t.charId).then((n) => { if (n) { reload(world, p); reload(world, t); } }).catch((e) => world.fail('친구 지우기', e));
}
