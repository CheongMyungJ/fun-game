// 사람도 몬스터도 아닌 것들: 몬스터가 노리는 우리 편(분신, 길동무, 지켜야 할 것)과 손댈 수 있는 기물(석등, 종, 짐)
//   kind 'e' 우리 편: hp 가 있고 몬스터가 노린다(bait). 움직이면 mv·r 을 함께 바꾼다
//             safe 면 다치지 않는다. 동료(mates.js)는 mate 가 있고, 구르는 동안(iframeUntil) 피하며 soft 만큼만 아프다
//   kind 'o' 기물   : s(모습 번호)만 바뀐다. use(p) 가 있으면 가까이서 손댈 수 있다. hold 는 손대는 데 걸리는 초
//                  only(p) 가 있으면 그 사람에게만 보인다
import { hurtDamage } from '../../shared/formulas.js';
import { ST_GATHER } from '../../shared/protocol.js';
import { gridOf, onTop } from './aoi.js';
import { stopLife } from './life.js';
import { dismount } from './horse.js';
import { r2, isInt } from './util.js';

const TOUCH_RANGE = 3.9;      // 화면의 단추는 3.6 + 기물의 크기에서 뜬다. 오가는 사이의 어긋남만큼 넉넉히 본다

// o: { kind, x, z, r?, grid?, run?, ... }
export function createPawn(world, o) {
  const e = { id: world.nextId++, isPlayer: false, r: 0, mv: 0, st: 0, cell: -1, moved: false, dead: false, gone: false, grid: null, run: null, ...o };
  if (e.kind === 'e') { e.mhp = e.hp; e.bait = e.bait !== false; e.guard ||= 0; e.lv ||= 1; }
  else { e.s ||= 0; e.hold ??= 0; }
  world.pawns.set(e.id, e);
  gridOf(world, e).add(e);
  return e;
}

export function removePawn(world, e) {
  if (e.gone) return;
  e.gone = true; e.dead = true;
  gridOf(world, e).remove(e);
  world.pawns.delete(e.id);
}

// 몬스터가 노리는 것을 번호로 찾는다: 사람이거나 우리 편
export const bodyOf = (world, id) => world.players.get(id) || world.pawns.get(id);

export function pawnMsg(e) {
  const up = onTop(e) ? 1 : undefined;
  if (e.kind === 'e') return { up, id: e.id, k: 'e', n: e.name, lk: e.look, c: e.classId, nl: e.npcLook, m: e.type, x: r2(e.x), z: r2(e.z), r: r2(e.r), hp: Math.max(0, Math.ceil(e.hp)), mhp: e.mhp, st: e.st, own: e.owner || undefined, gh: e.ghost || undefined, mt: e.mate, rd: e.ride || undefined, pt: e.pet ? 1 : undefined, v: e.tint || undefined, sz: e.big || undefined };
  return { up, id: e.id, k: 'o', m: e.type, x: r2(e.x), z: r2(e.z), r: r2(e.r), s: e.s, u: e.use && e.usable !== false ? 1 : 0, n: e.name || undefined, d: e.hold || undefined, ak: e.act || undefined, w: e.wide || undefined };
}

// 기물의 모습이 바뀜
export function setProp(world, e, s, usable) {
  e.s = s;
  if (usable !== undefined) e.usable = usable;
  world.sendNear(e, { t: 'prop', id: e.id, s, u: e.use && e.usable !== false ? 1 : 0 });
}

// 몬스터에게 맞음. o: { atk, mult, lv }
export function hurtPawn(world, e, srcId, atk, mult, lv) {
  if (e.dead || e.gone || e.safe) return 0;
  if (e.iframeUntil > world.now) { world.sendNear(e, { t: 'miss', s: srcId, g: e.id }); return 0; }
  const dmg = e.tick || Math.max(1, Math.round(hurtDamage(atk, mult, e.guard, lv, Math.random()) * (e.soft || 1)));      // tick: 한 번 맞을 때마다 같은 만큼만 깎인다
  e.hp -= dmg;
  world.sendNear(e, { t: 'hit', s: srcId, g: e.id, d: dmg, c: 0, hp: Math.max(0, Math.ceil(e.hp)) });
  e.onHurt?.(dmg, srcId);
  if (e.hp <= 0 && !e.dead) {
    e.dead = true; e.hp = 0;
    world.sendNear(e, { t: 'die', id: e.id, by: srcId || 0 });
    e.onDeath?.(srcId);
  }
  return dmg;
}

// 기물에 손대기: hold 초 동안 가만히 있어야 한다. 채집과 같은 자리(p.gather)를 써서 움직이거나 맞으면 끊긴다
export function handleTouch(world, p, msg) {
  if (!isInt(msg.id, 1, 1e12) || p.dead || p.gather || p.fishing || p.stunUntil > world.now) return;
  const e = world.pawns.get(msg.id);
  if (!e || e.kind !== 'o' || (e.only && !e.only(p)) || !e.use || e.usable === false || e.gone || (e.grid || null) !== (p.grid || null)) return;
  if (Math.hypot(e.x - p.x, e.z - p.z) > TOUCH_RANGE + (e.rad || 1)) return world.sys(p, '너무 멉니다.', 'warn');
  const why = e.can?.(p);
  if (why) return world.sys(p, why, 'warn');
  dismount(world, p, 'act');
  if (!e.hold) return e.use(p);
  stopLife(world, p, '');
  p.gather = { prop: e, id: e.id, x: p.x, z: p.z, endAt: world.now + e.hold * 1000 };
  p.mv = 0;
  world.setSt(p, p.st | ST_GATHER);
  world.send(p, { t: 'gather', s: 'start', id: e.id, dur: e.hold });
}

// 손대기가 끝까지 이어졌을 때(life.js 가 부른다)
export function finishTouch(world, p, e) {
  if (e.gone || e.usable === false || e.can?.(p)) return world.send(p, { t: 'gather', s: 'cancel', why: '이미 늦었습니다.' });
  world.send(p, { t: 'gather', s: 'done', id: e.id });
  e.use(p);
}
