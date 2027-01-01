// 전투: 이동 검증, 시전, 판정(부채꼴/원/사각/투사체), 피해, 사망과 부활
import { buildAction } from '../../shared/growth.js';
import { SWAP } from '../../shared/awaken.js';
import { DODGE, DUEL, DEATH, COMBAT, SALVO } from '../../shared/constants.js';
import { calcDamage, hurtDamage, CRIT_MULT } from '../../shared/formulas.js';
import { walkable, TOWNS, landNo, isDusk, isMiri, ALTAR } from '../../shared/world.js';
import { onQuilt } from '../../shared/dreamhunt.js';
import { BIMU } from '../../shared/bimu.js';
import { RING, inRing, ringDist } from '../../shared/ring.js';
import { inShape } from '../../shared/geom.js';
import { insideSolid } from '../../shared/collision.js';
import { ST_DEAD, ST_STUN, ST_STEALTH, ST_DUEL } from '../../shared/protocol.js';
import { isInvulnerable, addBuff, addBudget, startPoint } from './player.js';
import { engage, killMonster, stunMonster, knockback, cutAttack, biteOn } from './monsters.js';
import { stopLife } from './life.js';
import { endDuel } from './duel.js';
import { gridOf, onTop } from './aoi.js';
import { strike, afterHit, onEvade, onDodge, dodgeCost, onUlt, onHurt, surviveLethal, gainRage, rageOnHit, gapWith } from './effects.js';
import { leaveSoul } from './trace.js';
import { trialDeath, leaveTrial } from './trial.js';
import { gogaeHurt } from './gogae.js';
import { GOGAE } from '../../shared/gogae.js';
import { VIL, vilWalk } from '../../shared/gvil.js';
import { dunRise, carryEnd } from './dungeon.js';
import { carryHurt } from './errand.js';
import { dunWalk } from '../../shared/dungeons.js';
import { titanWalk } from '../../shared/titan.js';
import { SKY } from '../../shared/skyfight.js';
import { darken } from './miri.js';
import { soak, barred } from './skyfight.js';
import { jineRise } from './jine.js';
import { castArt, artOnHit, tryParry, wardBlocks, clearArts, guardCut, friendsNear } from './arts.js';
import { asBig, godCalled, dollHurt } from './godarts.js';
import { ringAction, ringCast, ringSaw } from './bimu.js';
import { relicGuard } from './relics.js';
import { hurtPawn } from './pawns.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { canTwo } from './awaken.js';
import { proHurt, proHit } from './prologue.js';
import { mateHit } from './mates.js';
import { roomOk } from './home.js';
import { standUp } from './inn.js';
import { dismount, rideMoved, rideHurt, endTame } from './horse.js';
import { beastWalk, beastHeight, beastMoved, formHurt, releaseForm } from './form.js';
import { closeDraw } from './talisman.js';
import { duoCast } from './duo.js';
import { petCut } from './pets.js';
import { DRAW } from '../../shared/talisman.js';
import { perk } from '../../shared/forms.js';
import { isNum, r2, clamp, normAngle } from './util.js';

const PLAYER_RADIUS = 0.45;

// n 발 중 k 번째 탄의 방향. spread 는 부채꼴 전체 각도(도).
//   spread >= 360 → r + k * (2π / n) (고른 원형),  그 외 → r + (k - (n-1)/2) * (spread / (n-1)),  n = 1 → r
export function projAngle(r, k, n, spreadDeg) {
  if (n <= 1) return r;
  if (spreadDeg >= 360) return r + k * ((Math.PI * 2) / n);
  return r + (k - (n - 1) / 2) * (((spreadDeg * Math.PI) / 180) / (n - 1));
}

// ---------------------------------------------------------------- 이동
// 건물을 뚫고 지나갔는가. 클라이언트가 벽을 스치는 정도는 봐준다(안쪽으로 0.6m 줄여서 검사).
// 이미 안에 있으면(순간이동 등) 나올 수 있게 막지 않는다
function crossesSolid(x0, z0, x1, z1, dist) {
  if (insideSolid(x0, z0, -0.6)) return false;
  const n = Math.max(1, Math.ceil(dist / 0.7));
  for (let i = 1; i <= n; i++) if (insideSolid(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, -0.6)) return true;
  return false;
}

// 사람의 걸음으로 갈 수 있나
const footWalk = (world, p, x, z, dist) => walkable(x, z) && (!p.run?.hunt || onQuilt(x - ALTAR.x, z - ALTAR.z, 0.6)) && (!p.run?.bimu || inRing(x, z, 0.1)) && (!p.run?.gg || Math.hypot(x - p.run.gg.x, z - p.run.gg.z) < GOGAE.R + 0.6) && (!p.run?.gwi || Math.hypot(x - p.run.gwi.x, z - p.run.gwi.z) < GOGAE.R + 0.6) && (!p.run?.gv || vilWalk(p.run.gv.g.vil, x - VIL.x, z - VIL.z, 0.05)) && !(p.run?.dun && (!dunWalk(p.run.dun, p.run.open, x, z, -0.7) || barred(p, x, z) || !titanWalk(p.run.tt, onTop(p), x, z, -1.2))) && (p.room ? roomOk(x, z) : !crossesSolid(p.x, p.z, x, z, dist));

// 위치 갱신을 검증하고 적용. 거부하면 pos 로 되돌린다. y: 뜨거나 잠긴 짐승의 높이
export function applyMove(world, p, x, z, r, mv, y) {
  if (p.pullUntil > world.now) return false;
  const dist = Math.hypot(x - p.x, z - p.z), y0 = p.y, away0 = p.away;
  if (p.form) beastHeight(p, x, z, y);
  if (dist > 0.001) {
    if (dist > p.budget + 0.6 || !(p.form ? beastWalk(world, p, x, z) : footWalk(world, p, x, z, dist))) {
      p.y = y0; p.away = away0;
      world.send(p, { t: 'pos', x: r2(p.x), z: r2(p.z), up: onTop(p) ? 1 : undefined });
      world.metrics.moveRejects++;
      if (++p.rejects === 60) world.log.warn('이동 거부가 잦습니다(변조 또는 심한 지연)', { charId: p.charId, x: r2(p.x), z: r2(p.z) });
      return false;
    }
    p.budget -= dist;
    if (p.inn && Math.hypot(x - p.inn.x, z - p.inn.z) > 0.5) standUp(world, p);
    if (p.grip && dist > 0.15) p.grip = false;      // 움직이면 붙잡은 손이 풀린다
    p.x = x; p.z = z;
    gridOf(world, p).update(p);
    if (p.ride) rideMoved(world, p, dist); else if (p.form) beastMoved(world, p, dist);
    const act = p.gather || p.fishing;
    if (act && Math.hypot(x - act.x, z - act.z) > 0.6) stopLife(world, p, p.gather ? '움직여서 채집이 취소되었습니다.' : '움직여서 낚시가 취소되었습니다.');
  }
  p.r = normAngle(r);
  p.mv = mv ? 1 : 0;
  world.markMoved(p);
  return true;
}

export function handleMv(world, p, msg) {
  if (!isNum(msg.x) || !isNum(msg.z) || !isNum(msg.r) || p.dead) return;
  if (p.stunUntil > world.now) {
    if (Math.hypot(msg.x - p.x, msg.z - p.z) > 0.3) world.send(p, { t: 'pos', x: r2(p.x), z: r2(p.z), up: onTop(p) ? 1 : undefined });
    return;
  }
  applyMove(world, p, msg.x, msg.z, msg.r, msg.m, msg.y);
}

export function handleDodge(world, p, msg) {
  const now = world.now;
  if (!isNum(msg.r) || p.dead || p.stunUntil > now) return;
  if (now - p.lastDodgeAt < 300) return;
  if (p.form === 'du' && p.y !== undefined) return;      // 떠 있을 때는 날갯짓뿐이다
  if (p.tame) endTame(world, p, '');
  if (!p.form) dismount(world, p, 'act');
  closeDraw(world, p);
  if (p.duel?.ring && now < p.duel.at - 40) return;
  const cost = dodgeCost(p, DODGE.cost);
  if (p.sta < cost) { world.send(p, { t: 'castNo', k: 'dodge', why: 'sta' }); return; }
  p.sta -= cost;
  p.lastDodgeAt = now;
  p.iframeFrom = now;
  p.iframeUntil = now + DODGE.iframe * 1000;
  const fromX = p.x, fromZ = p.z;
  addBudget(p, DODGE.dist + 1.5);
  // 회피는 진행 중인 동작의 '아직 안 나간' 판정을 끊는다
  if (p.curCast && now < p.curCast.cancelAt) p.cutCast = { seq: p.curCast.seq, before: p.curCast.cancelAt };
  stopLife(world, p, ''); standUp(world, p);
  p.parry = null; p.grip = false;
  if (p.coldK === 'rope' && p.coldUntil > now) { p.coldUntil = 0; world.sendNear(p, { t: 'cold', id: p.id, dur: 0, k: 'rope' }); }      // 구르면 감긴 줄이 풀린다
  if (isNum(msg.x) && isNum(msg.z)) applyMove(world, p, msg.x, msg.z, msg.r, 1, msg.y ?? p.y);
  p.actReadyAt = now + DODGE.dur * 1000 * 0.8;
  p.sent.sta = Math.floor(p.sta);
  world.send(p, { t: 'me', sta: p.sent.sta });
  world.sendNear(p, { t: 'cast', id: p.id, k: 'dodge', x: r2(p.x), z: r2(p.z), r: r2(normAngle(msg.r)) }, p);
  onDodge(world, p, fromX, fromZ);
  if (p.duel?.ring) ringSaw(world, p, 'dodge');
}

// ---------------------------------------------------------------- 시전
const EARLY_CAST = 160;   // ms

export function handleCast(world, p, msg) {
  const now = world.now;
  const k = msg.k;
  if (typeof k !== 'string' || k.length > 16 || !isNum(msg.r) || p.dead) return;
  const no = (why) => world.send(p, { t: 'castNo', k, why });
  if (p.stunUntil > now) return no('stun');
  if (p.form && p.form !== 'beom') releaseForm(world, p, 'act');
  const beast = p.form === 'beom', a = asBig(world, p, p.run?.bimu ? ringAction(p, k) : buildAction(beast ? 'beom' : p.classId, k, p.sk));
  if (!a) return no('none');
  if (p.duel?.ring && now < p.duel.at - 40) return no('busy');
  if (!a.basic && p.lv < a.lv && !(a.ult && p.run?.pro)) return no('lv');      // 첫 장면에서는 필살기를 미리 써 본다
  // 둘째 무기의 기술은 각성한 뒤, 그 무기를 들고 있을 때만 쓴다
  if (a.swap !== undefined ? !canTwo(p) || p.two === a.swap : !beast && (a.two || 0) !== p.two) return no('two');
  // 무기 바꾸기는 하던 동작을 끊고 들어간다(이미 나간 판정은 그대로 이어진다)
  const cutIn = a.swap !== undefined && p.curCast && now >= p.curCast.from + SWAP.early * 1000;
  if (now < p.actReadyAt && !cutIn) {
    // 통신이 들쭉날쭉해 조금 이르게 온 것은 거절하지 않고, 준비되는 때에 그 자리에서 낸다(한 번에 하나)
    if (p.actReadyAt - now > EARLY_CAST || p.castWait) return no('busy');
    p.castWait = true;
    world.schedule(p.actReadyAt, () => { p.castWait = false; if (!p.gone) handleCast(world, p, { ...msg, x: undefined, z: undefined }); });
    return;
  }
  const ck = a.cdk || k;
  if (a.cd && (p.cds[ck] || 0) > now + 120) { world.send(p, { t: 'cd', k: ck, until: p.cds[ck] }); return no('cd'); }
  if (a.mp && p.mp < a.mp) return no('mp');
  if (a.ult && p.rage < COMBAT.rageMax) return no('rage');

  p.grip = false; p.emo = null;
  stopLife(world, p, ''); standUp(world, p); closeDraw(world, p);
  if (p.tame) endTame(world, p, '');
  if (!beast) dismount(world, p, 'act');
  if (p.carry) { if (p.carry.drop) p.carry.drop(); else carryEnd(world, p, p.carry.k === 'ember' ? '기술을 쓰는 바람에 불씨가 꺼졌습니다.' : '기술을 쓰느라 짐을 떨어뜨렸습니다.'); }
  if (isNum(msg.x) && isNum(msg.z)) applyMove(world, p, msg.x, msg.z, msg.r, p.mv);
  const r = normAngle(msg.r);
  p.r = r;
  world.markMoved(p);

  const cancel = a.cancel ?? a.dur * 0.75;
  p.actReadyAt = now + cancel * 1000 * 0.85;
  const seq = (p.castSeq = (p.castSeq || 0) + 1);
  p.curCast = { seq, from: now, cancelAt: now + cancel * 1000 };
  if (a.swap !== undefined) { p.two = a.swap; p.flowUntil = now + SWAP.flow * 1000; questCredit(world, p, 'swap', '', 1); countDeed(world, p, 'swap', 1); }

  if (a.mp) { p.mp -= a.mp; p.sent.mp = Math.floor(p.mp); world.send(p, { t: 'me', mp: p.sent.mp }); }
  if (a.ult) { p.rage = 0; p.sent.rage = 0; world.send(p, { t: 'me', rage: 0 }); }
  if (a.cd) { p.cds[ck] = now + a.cd * (1 - (a.ult ? 0 : p.stats.mods.cdr)) * 1000; world.send(p, { t: 'cd', k: ck, until: p.cds[ck] }); }
  // 기본 공격의 짧은 걸음은 평소 달리기 예산으로 넉넉하다. 여기서 또 얹어 주면 제자리에서 끝없이 모을 수 있다
  if (a.move && !a.basic) addBudget(p, Math.abs(a.move.dist) + 1.5);
  if (a.iframe) { p.iframeFrom = now + a.iframe[0] * 1000; p.iframeUntil = now + a.iframe[1] * 1000; }

  // 지면 지정 기술: 장판 중심은 '시전 시점'에 고정된다
  let d, gx, gz;
  if (a.aim === 'ground') {
    d = clamp(isNum(msg.d) ? msg.d : a.aimDefault, 0, a.aimMax);
    gx = p.x + Math.sin(r) * d; gz = p.z + Math.cos(r) * d;
  } else if (a.aim === 'seek') {      // 적의 등 뒤로: 옮겨 갈 만큼만 이동 예산을 얹어 준다
    d = clamp(isNum(msg.d) ? msg.d : 0, 0, a.aimMax);
    addBudget(p, d + 1.5);
  }
  p.parry = null;
  for (const h of a.hits) {
    const at = now + h.t * 1000;
    world.schedule(at, () => playerHit(world, p, a, h, r, gx, gz, seq, at));
  }

  const out = { t: 'cast', id: p.id, k, x: r2(p.x), z: r2(p.z), r: r2(r) };
  if (d !== undefined) out.d = r2(d);
  if (a.trait) out.v = a.trait;
  world.sendNear(p, out, p);

  if (a.stealth) {
    p.stealthUntil = now + a.stealth * 1000;
    world.setSt(p, p.st | ST_STEALTH);
  }
  if (a.buff) for (const q of a.buff.party ? friendsNear(world, p, p.x, p.z, a.buff.party) : [p]) addBuff(world, q, a.buff, a.buff.dur);
  if (a.healParty) for (const q of friendsNear(world, p, p.x, p.z, a.healParty)) { if (q === p) continue; q.hp = Math.min(q.stats.mhp, q.hp + q.stats.mhp * a.heal); world.sendVitals(q); world.sendHp(q); }
  if (a.heal) { p.hp = Math.min(p.stats.mhp, p.hp + p.stats.mhp * a.heal); world.sendVitals(p); world.sendHp(p); }
  if (a.ult) onUlt(world, p);
  if (p.duoWin) duoCast(world, p, a, !!msg.au);
  if (a.art) castArt(world, p, a, r, gx, gz, seq);
  if (a.god) godCalled(world, p, a, r, gx, gz);
  if (p.duel?.ring) ringCast(world, p, a, r, gx, gz);
}

const kindOf = (k) => (k[0] === 'b' && k.length === 2 ? 'basic' : k.endsWith('_ult') ? 'ult' : 'skill');

function playerHit(world, p, a, h, r, gx, gz, seq, at) {
  if (p.gone || p.dead || p.stunUntil > world.now) return;
  if (p.cutCast && p.cutCast.seq === seq && at <= p.cutCast.before) return;
  if (h.shape === 'proj') {
    spawnProjectiles(world, p.id, true, p.x, p.z, r, h, a.id, 0, gridOf(world, p));   // 판정 시각의 시전자 위치에서 출발
    return;
  }
  hitAt(world, p, a, h, gx ?? p.x, gz ?? p.z, r);
}
// (ox,oz) 를 가운데로 한 번의 판정
export function hitAt(world, p, a, h, ox, oz, r) {
  const targets = [];
  const g = gridOf(world, p);
  g.forNear(g.cellOf(ox, oz), (c) => {
    for (const e of c.others) {
      if (e.kind === 'm' && !e.dead && inShape(h, ox, oz, r, e.x, e.z, e.def.radius)) targets.push(e);
    }
  });
  const opp = duelOpponent(world, p);
  if (opp && inShape(h, ox, oz, r, opp.x, opp.z, PLAYER_RADIUS)) targets.push(opp);
  // 넉백 기준점: 지면 지정 기술은 장판 중심, 그 외는 시전자
  for (const t of targets) applyPlayerHit(world, p, t, h, a.id, ox, oz, r);
}

// 결투가 '시작된' 상대(없으면 null)
export function duelOpponent(world, p) {
  const d = p.duel;
  if (!d || world.now < d.at) return null;
  const o = d.a === p ? d.b : d.a;
  return o.dead || o.gone ? null : o;
}

function breakStealth(world, p) {
  if (p.st & ST_STEALTH) { p.stealthUntil = 0; world.setSt(p, p.st & ~ST_STEALTH); }
}

// 플레이어 p 의 판정 h 가 대상 t 에 적중
export function applyPlayerHit(world, p, t, h, k, fromX, fromZ, r) {
  if (p.mate) return mateHit(world, p, t, h, k, fromX, fromZ, r);
  const now = world.now;
  if (t.kind === 'm') {
    if (t.dead) return;
    if (t.state === 'return') { world.sendNear(t, { t: 'miss', s: p.id, g: t.id }); return; }
    const kind = kindOf(k);
    if (t.run?.pro) proHit(world, t, kind);
    const claw = p.form === 'beom' ? (1 + p.lv * 0.01) * (perk(p.dos, 'claw') ? 1.12 : 1) : 1;      // 발톱은 단련하지 않는 대신 레벨만큼 매워진다
    const res = strike(world, p, t, h.mult * claw, { kind, k, crit: h.crit, leech: h.leech, stun: h.stun, exec: h.exec, execMul: h.execMul });
    if (!res) return;
    breakStealth(world, p);
    const msg = { t: 'hit', s: p.id, g: t.id, d: res.dmg, c: res.crit ? 1 : 0, hp: Math.max(0, t.hp), k };
    if (res.caught) msg.b = 3; else if (res.back) msg.b = 1; else if (res.block) msg.b = 2;
    if (res.tone) msg.l = res.tone > 0 ? 1 : 2;      // 해와 달: 1 깊이 베었다, 2 스며들었다
    if (t.poiseMax) msg.po = Math.min(100, Math.round((t.poise / t.poiseMax) * 100));
    if (t.hp <= 0) {
      world.sendNear(t, msg);
      killMonster(world, t, p, res.back);
      if (h.reset) onExecKill(world, p, h, k);
      return;
    }
    let stunned = 0;
    // 맥 끊기: 큰 기술을 모으는 동안 기절시키거나 세게 밀치거나 등 뒤를 기술로 찌르면
    if (h.stun || Math.abs(h.kb || 0) >= COMBAT.cutKb || (res.back && kind === 'skill')) cutAttack(world, p, t);
    if (h.stun) stunned = stunMonster(world, t, h.stun);
    if (stunned) msg.stun = r2(stunned);
    if (h.kb && knockback(world, t, fromX, fromZ, h.kb, r)) msg.kb = [r2(t.x), r2(t.z)];
    if (h.slow) { t.slowUntil = now + h.slow.dur * 1000; t.slowPct = h.slow.pct; }
    engage(world, t, p);
    world.sendNear(t, msg);
    if (stunned) world.setSt(t, t.st | ST_STUN);
    afterHit(world, p, t, res, kind);
    return;
  }

  hitFoe(world, p, t, { mult: h.mult, crit: h.crit, stun: h.stun, slow: h.slow, kb: h.kb, leech: h.leech, exec: h.exec, execMul: h.execMul, k, kind: kindOf(k), x: fromX, z: fromZ, r });
}

// 겨루는 상대 t 를 맞혔다. 결투와 비무장(bimu.js)이 함께 쓴다. 비무장에서는 간파·기세·밀림이 살아 있고 기절은 잇달아 걸리지 않는다
//   o: { mult, k, kind 'basic'|'skill'|'ult'|'fx', crit 가산, stun, slow, kb, leech, exec, execMul, x·z 밀치는 기준점, r }.  돌려주는 값: 준 피해(맞지 않았으면 0)
export function hitFoe(world, p, t, o) {
  const now = world.now, duel = p.duel, ring = duel?.ring || null, kind = o.kind || 'fx', fx = kind === 'fx';
  if (!duel || now < duel.at || t === p || t.dead || p.gone || (duel.a !== t && duel.b !== t)) return 0;
  if (!isInvulnerable(t, now) && tryParry(world, t)) { if (ring) ringSaw(world, t, 'parry'); return 0; }
  if (isInvulnerable(t, now)) {
    world.sendNear(t, { t: 'miss', s: p.id, g: t.id });
    if (ring && !fx && onEvade(world, t)) ringSaw(world, t, 'evade');
    return 0;
  }
  const mods = p.stats.mods, crit = Math.random() < p.stats.crit + (o.crit || 0);
  let mult = o.mult * guardCut(world, t);
  if (now < (t.weakUntil || 0)) mult *= 1 + t.weakPct;
  if (o.exec && t.hp < t.stats.mhp * o.exec) mult *= o.execMul;
  if (kind === 'skill' && now < p.flowUntil) mult *= 1 + SWAP.bonus;
  if (ring) mult *= kind === 'ult' ? BIMU.ult : fx ? BIMU.fx : 1;
  const raw = ring ? calcDamage(p.stats.atk, mult, t.stats.def, crit, Math.random(), CRIT_MULT) : calcDamage(p.stats.atk, mult, t.stats.def * 0.45, crit, Math.random(), CRIT_MULT + mods.critd * 0.5) * DUEL.dmgMult;
  const dmg = Math.max(1, Math.round(raw)), before = t.hp;
  if (t.doll) dollHurt(world, t, dmg);
  breakStealth(world, p);
  p.lastCombatAt = now; t.lastCombatAt = now;
  t.hp = Math.max(ring ? 0 : 1, t.hp - dmg);
  t.duelHurt += before - t.hp;
  stopLife(world, t, '공격받아 취소되었습니다.');
  const hp = Math.ceil(t.hp), msg = { t: 'hit', s: p.id, g: t.id, d: dmg, c: crit ? 1 : 0, hp, k: o.k };
  if (o.stun && !(ring && now < (t.firmUntil || 0))) {
    const dur = ring ? Math.min(BIMU.stunMax, o.stun * BIMU.stun) : o.stun * 0.5;
    t.stunUntil = Math.max(t.stunUntil, now + dur * 1000);   // 플레이어를 기절시키는 것은 겨루기뿐이라 끝나면 풀어 준다
    t.firmUntil = now + (dur + BIMU.firm) * 1000;
    msg.stun = r2(dur);
  }
  if (o.leech) p.hp = Math.min(p.stats.mhp, p.hp + Math.min(p.stats.mhp * 0.05, dmg * o.leech));
  t.lastHpB = hp;
  world.sendNear(t, msg);
  if (!p.known.has(t.id)) world.send(p, msg);
  if (msg.stun) world.setSt(t, t.st | ST_STUN);
  rageOnHit(world, p, kind);
  if (ring) {
    gainRage(world, t, COMBAT.rageHurt * 0.6);
    if (o.slow && t.hp > 0) chill(world, t, o.slow.dur * BIMU.slow, 'slow');
    if (o.kb && t.hp > 0) shove(world, p, t, o);
    ringSaw(world, p, 'hit', { t, dmg, k: o.k, kind, stun: msg.stun || 0 });
  }
  if (!fx && t.hp > (ring ? 0 : 1)) artOnHit(world, p, t, { dmg, mult: o.mult });
  if (t.hp <= (ring ? 0 : 1) && p.duel === duel) endDuel(world, duel, p, t, 'ko');
  return dmg;
}
// 비무장에서 밀치고 당기기. 조금 밀리는 것은 화면의 몸짓으로만 보인다
function shove(world, p, t, o) {
  const now = world.now, far = Math.min(BIMU.shoveMax, Math.abs(o.kb) * BIMU.shove);
  if (far < 0.9 || now < (t.shoveAt || 0) || now < t.pullUntil) return;
  let dx = t.x - o.x, dz = t.z - o.z, d = Math.hypot(dx, dz);
  if (d < 0.2) { dx = Math.sin(o.r ?? p.r); dz = Math.cos(o.r ?? p.r); d = 1; }
  const s = o.kb > 0 ? far : -Math.min(far, Math.max(0, Math.hypot(t.x - p.x, t.z - p.z) - 1.6));
  if (Math.abs(s) < 0.6) return;
  let x = t.x + (dx / d) * s, z = t.z + (dz / d) * s;
  const q = ringDist(x, z), max = RING.r - 0.6; if (q > max) { x = RING.x + ((x - RING.x) / q) * max; z = RING.z + ((z - RING.z) / q) * max; }
  const dur = 0.14 + Math.abs(s) * 0.03;
  t.shoveAt = now + BIMU.shoveCd * 1000; t.pullUntil = now + dur * 1000 + 100;
  t.x = x; t.z = z; t.mv = 0;
  gridOf(world, t).update(t); world.markMoved(t);
  world.sendNear(t, { t: 'pull', id: t.id, s: s < 0 ? p.id : 0, x: r2(x), z: r2(z), dur: r2(dur), k: 'ring' });
}

// 숨통 끊기로 쓰러뜨렸다: 바로 다시 쓸 수 있다
function onExecKill(world, p, h, k) {
  p.cds[k] = world.now;
  world.send(p, { t: 'cd', k, until: p.cds[k] });
  p.sta = Math.min(100, p.sta + 15); p.nextMeAt = 0;
  if (!h.onKill) return;
  p.hp = Math.min(p.stats.mhp, p.hp + p.stats.mhp * h.onKill.heal);
  addBuff(world, p, h.onKill.buff, h.onKill.dur);
}

// ---------------------------------------------------------------- 투사체
// grid: 쏜 이가 있는 격자, lv: 몬스터 탄의 레벨(피해 계산용)
export function spawnProjectiles(world, ownerId, isPlayer, ox, oz, r, h, k, atk, grid, lv = 1) {
  const n = h.n || 1, volley = !isPlayer && n > SALVO.full ? new Map() : null;      // 이 한 번의 발사에 누가 몇 발째 맞나
  for (let i = 0; i < n; i++) {
    const a = projAngle(r, i, n, h.spread || 0);
    world.projectiles.push({
      owner: ownerId, isPlayer, grid, lv, x: ox, z: oz, r: a, dx: Math.sin(a), dz: Math.cos(a),
      speed: h.speed, left: h.range, rad: h.rad, pierce: !!h.pierce, explode: h.explode || 0,
      h, k, atk, seen: new Set(), volley,
    });
  }
}

function explode(world, pr, owner) {
  const targets = [];
  pr.grid.forNear(pr.grid.cellOf(pr.x, pr.z), (c) => {
    for (const e of c.others) {
      if (e.kind === 'm' && !e.dead && Math.hypot(e.x - pr.x, e.z - pr.z) <= pr.explode + e.def.radius) targets.push(e);
    }
  });
  const opp = duelOpponent(world, owner);
  if (opp && Math.hypot(opp.x - pr.x, opp.z - pr.z) <= pr.explode + PLAYER_RADIUS) targets.push(opp);
  for (const t of targets) applyPlayerHit(world, owner, t, pr.h, pr.k, pr.x, pr.z, pr.r);
}

// 한 걸음 나아간 뒤 충돌 검사. 탄이 소멸하면 true
function collidePlayerProj(world, pr, owner) {
  const hits = [];
  pr.grid.forNear(pr.grid.cellOf(pr.x, pr.z), (c) => {
    for (const e of c.others) {
      if (e.kind !== 'm' || e.dead || pr.seen.has(e.id)) continue;
      const d = Math.hypot(e.x - pr.x, e.z - pr.z);
      if (d <= pr.rad + e.def.radius) hits.push([d, e]);
    }
  });
  const opp = duelOpponent(world, owner);
  if (opp && !pr.seen.has(opp.id)) {
    const d = Math.hypot(opp.x - pr.x, opp.z - pr.z);
    if (d <= pr.rad + PLAYER_RADIUS) hits.push([d, opp]);
  }
  if (!hits.length) return false;
  if (pr.explode) { explode(world, pr, owner); return true; }
  hits.sort((a, b) => a[0] - b[0]);
  if (!pr.pierce) {
    applyPlayerHit(world, owner, hits[0][1], pr.h, pr.k, pr.x - pr.dx, pr.z - pr.dz, pr.r);
    return true;
  }
  for (const [, e] of hits) {
    pr.seen.add(e.id);
    applyPlayerHit(world, owner, e, pr.h, pr.k, pr.x - pr.dx, pr.z - pr.dz, pr.r);
  }
  return false;
}

function collideMonsterProj(world, pr) {
  if (world.zones.length && wardBlocks(world, pr)) return true;
  let victim = null, best = Infinity;
  pr.grid.forNear(pr.grid.cellOf(pr.x, pr.z), (c) => {
    for (const p of c.players) {
      if (p.dead || p.away || pr.seen.has(p.id)) continue;
      const d = Math.hypot(p.x - pr.x, p.z - pr.z);
      if (d <= pr.rad + PLAYER_RADIUS && d < best) { best = d; victim = p; }
    }
    if (world.pawns.size) for (const e of c.others) {
      if (e.kind !== 'e' || e.dead || pr.seen.has(e.id)) continue;
      const d = Math.hypot(e.x - pr.x, e.z - pr.z);
      if (d <= pr.rad + PLAYER_RADIUS && d < best) { best = d; victim = e; }
    }
  });
  if (!victim) return false;
  if (!victim.isPlayer) { hurtPawn(world, victim, pr.owner, pr.atk * (victim.type === 'mate' ? gapWith(victim, { run: victim.run, def: pr }).take : biteOn(victim, world.monsters.get(pr.owner))), pr.h.mult, pr.lv); return true; }
  if (pr.h.hue && soak(world, victim, pr.h.hue)) return true;
  if (isInvulnerable(victim, world.now)) {
    pr.seen.add(victim.id);   // 무적으로 통과
    world.sendNear(victim, { t: 'miss', s: pr.owner, g: victim.id });
    onEvade(world, victim);
    return false;
  }
  if (tryParry(world, victim)) return true;
  const nth = pr.volley?.get(victim.id) || 0; pr.volley?.set(victim.id, nth + 1);
  damagePlayer(world, pr.owner, victim, hurtDamage(pr.atk * gapWith(victim, { run: victim.run, def: pr }).take, pr.h.mult * (pr.h.hue ? SKY.foe : 1) * (nth < SALVO.full ? 1 : SALVO.rest), victim.stats.def, pr.lv, Math.random()));
  if (pr.h.cold) chill(world, victim, pr.h.cold);
  if (pr.h.dark) darken(world, victim, pr.h.dark);
  return true;
}

export function updateProjectiles(world, now, dt) {
  const list = world.projectiles;
  for (let i = list.length - 1; i >= 0; i--) {
    const pr = list[i];
    let owner = null, done = false;
    if (pr.isPlayer) {
      owner = world.players.get(pr.owner) || world.pawns.get(pr.owner);      // 쏜 이는 사람이거나 동료
      if (!owner || gridOf(world, owner) !== pr.grid) done = true;
    }
    let total = pr.speed * dt;
    if (!pr.isPlayer) { const m = world.monsters.get(pr.owner); if (m && now < m.holdUntil) total *= m.holdK; }      // 붓 앞에서는 날아오는 것도 느리다
    while (!done && total > 1e-6) {
      const step = Math.min(0.7, total, pr.left);
      pr.x += pr.dx * step; pr.z += pr.dz * step;
      pr.left -= step; total -= step;
      done = pr.isPlayer ? collidePlayerProj(world, pr, owner) : collideMonsterProj(world, pr);
      if (!done && pr.left <= 1e-6) {
        if (pr.isPlayer && pr.explode) explode(world, pr, owner);
        done = true;
      }
    }
    if (done) { list[i] = list[list.length - 1]; list.pop(); }
  }
}

// ---------------------------------------------------------------- 피해/사망/부활
// soft: 하던 일(기물에 손대기)을 끊지 않는 피해
export function damagePlayer(world, srcId, p, dmg, soft) {
  if (p.dead || world.now < p.graceUntil) return;
  const cut = guardCut(world, p) * petCut(world, p) * (p.taming || p.draw && world.now < p.draw.until ? 1 - DRAW.cut : 1);
  if (cut < 1) dmg = Math.max(1, Math.round(dmg * cut));
  if (p.doll) dollHurt(world, p, dmg);
  if (p.run?.pro) dmg = proHurt(world, p, srcId);
  if (p.run?.take > 1) dmg = Math.round(dmg * p.run.take);
  if (p.run?.gg) gogaeHurt(world, p.run);
  dmg = relicGuard(world, p, dmg);
  p.hp -= dmg;
  p.lastCombatAt = world.now;
  if (!soft) stopLife(world, p, '공격받아 취소되었습니다.');
  rideHurt(world, p, dmg); formHurt(world, p);
  if (p.hp <= 0) surviveLethal(world, p);
  const hp = Math.max(0, Math.ceil(p.hp));
  p.lastHpB = hp;
  world.sendNear(p, { t: 'hit', s: srcId, g: p.id, d: dmg, c: 0, hp });
  if (p.carry?.sc) carryHurt(world, p);
  if (p.hp <= 0) killPlayer(world, p, srcId); else onHurt(world, p);
}

// 몸이 언다: 그동안 발이 느려진다. 뜨끈한 국을 먹었으면 절반만
// k: 언 것이 아니라 다른 까닭(rope 줄에 감김: 구르면 풀린다, shoe 신을 빼앗겨 맨발), by: 신을 가져간 몬스터
export function chill(world, p, sec, k, by) {
  if (p.dead || world.now < p.graceUntil) return;
  if (!k && p.fx.r_dong) return;                     // 동장군의 갑옷은 추위를 타지 않는다
  if (!k && p.buffs.some((b) => b.warm)) sec *= 0.5;
  const until = world.now + sec * 1000;
  if (until <= (p.coldUntil || 0) + 200) return;
  p.coldUntil = until; p.coldK = k;
  world.sendNear(p, { t: 'cold', id: p.id, dur: r2(sec), k, by });
}

export function killPlayer(world, p, byId) {
  if (p.dead) return;
  p.dead = true;
  p.hp = 0;
  p.deadAt = world.now;
  p.mv = 0;
  p.stunUntil = 0; p.stealthUntil = 0; p.coldUntil = 0;
  p.spiritUntil = 0;
  clearArts(world, p); closeDraw(world, p);
  stopLife(world, p, ''); standUp(world, p);
  dismount(world, p, 'fall');
  world.setSt(p, ST_DEAD | (p.st & ST_DUEL));
  world.sendNear(p, { t: 'die', id: p.id, by: byId || 0 });
  p.sent.hp = 0;
  world.send(p, { t: 'me', hp: 0 });
  const hadDuel = !!p.duel;
  if (p.duel) endDuel(world, p.duel, p.duel.a === p ? p.duel.b : p.duel.a, p, 'death');
  if (p.run) trialDeath(world, p);
  else if (!hadDuel) leaveSoul(world, p, byId);
}

function respawnPoint(world, p) {
  const by = jineRise(world, p); if (by) return by;      // 천 마디 지네와 싸우다 쓰러졌다
  let best = TOWNS[0], bestD = Infinity;
  for (const t of TOWNS) {
    if (landNo(t.z) !== landNo(p.z)) continue;      // 바다 건너 마을에서 깨어나지는 않는다
    const d = Math.hypot(p.x - t.x, p.z - t.z);
    if (d < bestD) { bestD = d; best = t; }
  }
  if (best.id === 'beomgol') return startPoint();
  const [dx, dz] = best.rise || [0, 2];
  return { x: best.x + dx, z: best.z + dz, r: Math.PI };
}

export function handleRespawn(world, p) {
  const now = world.now;
  if (!p.dead || now < p.deadAt + DEATH.respawnDelay * 1000 - 100) return;
  if (p.run?.dun) return dunRise(world, p);
  if ((p.run?.hunt || p.run?.gwi) && p.mem.rise) return;      // 곧 저절로 일어난다
  if (p.run) return leaveTrial(world, p);      // 시련에서 쓰러졌으면 포기하고 나간다
  p.dead = false;
  p.hp = Math.ceil(p.stats.mhp * 0.5);
  p.mp = Math.max(p.mp, Math.ceil(p.stats.mmp * 0.5));
  p.lastCombatAt = 0;
  const pt = respawnPoint(world, p);
  world.teleport(p, pt.x, pt.z, pt.r);
  p.st &= ~ST_DEAD;
  world.send(p, { t: 'revive', id: p.id, x: r2(pt.x), z: r2(pt.z), hp: p.hp });
  world.send(p, { t: 'st', id: p.id, st: p.st });
  world.sendVitals(p);
  p.lastHpB = p.hp;
}
