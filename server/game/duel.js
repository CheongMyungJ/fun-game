// 결투: 신청 → 수락 → 카운트다운 → 대결 → 종료(결투에서 잃은 체력 복구)
import { DUEL } from '../../shared/constants.js';
import { ST_DUEL, ST_STUN } from '../../shared/protocol.js';
import { countDeed } from './deeds.js';
import { dismount } from './horse.js';
import { ringDown } from './bimu.js';
import { isInt } from './util.js';

export function handleDuelReq(world, p, msg) {
  const now = world.now;
  if (!isInt(msg.id, 1, 1e9) || p.dead) return;
  const t = world.players.get(msg.id);
  if (!t || t === p || t.gone || t.dead) return;
  if (t.blocked.has(p.accountId) || p.blocked.has(t.accountId)) return world.sys(p, '결투를 신청할 수 없는 상대입니다.', 'warn');
  if (p.duel) return world.sys(p, '이미 결투 중입니다.', 'warn');
  if (t.duel) return world.sys(p, '상대가 이미 결투 중입니다.', 'warn');
  if (p.grid || t.grid) return world.sys(p, '지금은 결투할 수 없습니다.', 'warn');
  if (Math.hypot(p.x - t.x, p.z - t.z) > DUEL.reqRange) return world.sys(p, '상대가 너무 멀리 있습니다.', 'warn');
  if (now - p.lastDuelReqAt < 3000) return world.sys(p, '잠시 후 다시 신청하세요.', 'warn');
  p.lastDuelReqAt = now;
  t.duelReqs.set(p.id, now + 20000);
  world.send(t, { t: 'duel', s: 'req', id: p.id, n: p.name });
  world.sys(p, `${t.name}님에게 결투를 신청했습니다.`);
}

export function handleDuelAns(world, p, msg) {
  const now = world.now;
  if (!isInt(msg.id, 1, 1e9)) return;
  const exp = p.duelReqs.get(msg.id);
  if (!exp) return;
  p.duelReqs.delete(msg.id);
  const a = world.players.get(msg.id);
  if (!a || a.gone) return;
  if (!msg.ok) { world.send(a, { t: 'duel', s: 'decline', id: p.id }); return; }
  if (exp < now || a.dead || p.dead || a.duel || p.duel || a.grid || p.grid || Math.hypot(a.x - p.x, a.z - p.z) > DUEL.reqRange + 6) {
    world.sys(p, '결투를 시작할 수 없습니다.', 'warn');
    return;
  }
  const at = now + DUEL.countdown * 1000;
  const duel = { a, b: p, at, endAt: at + DUEL.timeout * 1000, done: false };
  a.duel = duel; p.duel = duel;
  a.duelHurt = 0; p.duelHurt = 0;
  world.duels.add(duel);
  dismount(world, a); dismount(world, p);
  world.setSt(a, a.st | ST_DUEL);
  world.setSt(p, p.st | ST_DUEL);
  const m = { t: 'duel', s: 'start', a: a.id, b: p.id, at };
  world.send(a, m);
  world.send(p, m);
}

export function handleDuelQuit(world, p) {
  const d = p.duel;
  if (d) endDuel(world, d, d.a === p ? d.b : d.a, p, 'quit');
}

// win/lose: 플레이어 또는 null(무승부). why: 'ko'|'quit'|'leave'|'death'|'far'|'timeout'
export function endDuel(world, duel, win, lose, why) {
  if (duel.ring) return ringDown(world, duel, win, lose, why);      // 비무장의 판(bimu.js)
  if (duel.done) return;
  duel.done = true;
  world.duels.delete(duel);
  const msg = { t: 'duel', s: 'end', win: win ? win.id : 0, lose: lose ? lose.id : 0, why };
  for (const q of [duel.a, duel.b]) {
    q.duel = null;
    if (q.gone) continue;
    world.send(q, msg);
    let st = q.st & ~ST_DUEL;
    if (!q.dead) {
      // 결투에서 잃은 만큼만 되돌린다(몬스터에게 맞은 것까지 채워 주면 공짜 물약이 된다)
      q.hp = Math.min(q.stats.mhp, q.hp + q.duelHurt);
      q.stunUntil = 0;
      st &= ~ST_STUN;
      world.sendVitals(q);
      world.sendHp(q);
    }
    world.setSt(q, st);
  }
  if (why === 'ko' && win && lose && !win.gone) {
    countDeed(world, win, 'duel', 1);
    world.sendNear(win, { t: 'sys', text: `${win.name}님이 ${lose.name}님과의 결투에서 이겼습니다!`, kind: 'info' });
  }
}

export function updateDuels(world, now) {
  for (const d of world.duels) {
    if (now > d.endAt) {
      const ra = d.a.hp / d.a.stats.mhp, rb = d.b.hp / d.b.stats.mhp;
      if (Math.abs(ra - rb) < 0.001) endDuel(world, d, null, null, 'timeout');
      else endDuel(world, d, ra > rb ? d.a : d.b, ra > rb ? d.b : d.a, 'timeout');
    } else if (Math.hypot(d.a.x - d.b.x, d.a.z - d.b.z) > DUEL.leash) {
      endDuel(world, d, null, null, 'far');
    }
  }
}
