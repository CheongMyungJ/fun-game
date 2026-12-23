// 주막: 상 앞에 앉아 쉬기, 한 상 차려 나눠 먹기, 소문 듣기. 규칙은 shared/tavern.js
//   p.inn 앉아 있는 자리 { i 주막, s 자리, at, rest } | null, world.inns: '주막|상' → 차려 놓은 상이 치워지는 때
//   → { t:'inn', a:'sit', i, s } | { a:'up' } | { a:'order' } | { a:'talk' }
//   ← { t:'inn', s:'sit', id, i, n 자리 } | { s:'up', id } | { s:'dish', i, tb 상, by } | { s:'talk', text, go? }
import { TAVERNS, SEATS, DISHES, INN_REST, seatOpen, innWorld } from '../../shared/tavern.js';
import { TOWN_BY_ID, ZONES, FISH_SPOT_NAMES, areaAt, isNorth } from '../../shared/world.js';
import { MONSTERS } from '../../shared/monsters.js';
import { FIELD_EVENTS } from '../../shared/fieldevents.js';
import { ITEMS, TRADE_GOODS } from '../../shared/items.js';
import { tradeSellPrice, demandFactor } from '../../shared/formulas.js';
import { FISH_AT, FISH_RANK, FISH } from '../../shared/fishing.js';
import { SPELL, frontAt, weatherAt } from '../../shared/weather.js';
import { josa } from '../../shared/josa.js';
import { addBuff } from './player.js';
import { stopLife } from './life.js';
import { dismount } from './horse.js';
import { gridOf } from './aoi.js';
import { tooFast } from './later.js';
import { isInt } from './util.js';

const DISH_MS = 180e3;
const key = (i, tb) => i + '|' + tb;
export const dishUp = (world, i, tb) => (world.inns.get(key(i, tb)) || 0) > world.now;
export const innMsg = (world, p) => (p.inn ? [p.inn.i, p.inn.s, dishUp(world, p.inn.i, SEATS[p.inn.s][3]) ? 1 : 0] : undefined);
const near = (world, i) => [...world.players.values()].filter((q) => q.inn?.i === i);

export function standUp(world, p) {
  if (!p.inn) return;
  p.inn = null;
  const m = { t: 'inn', s: 'up', id: p.id };
  world.send(p, m); world.sendNear(p, m, p);
}

function sit(world, p, msg) {
  if (!isInt(msg.i, 0, TAVERNS.length - 1) || !seatOpen(msg.s) || p.dead || p.run || p.grid || p.room) return;
  const t = TAVERNS[msg.i], [lx, lz, yaw] = SEATS[msg.s], [x, z] = innWorld(t, lx, lz);
  if (Math.hypot(p.x - x, p.z - z) > 4) return;
  if (p.duel) return world.sys(p, '결투 중에는 앉을 수 없습니다.', 'warn');
  if (p.carry) return world.sys(p, '짐을 든 채로는 앉을 수 없습니다.', 'warn');
  if (world.now - p.lastCombatAt < 4000 || p.stunUntil > world.now) return world.sys(p, '싸움을 마친 뒤에 앉을 수 있습니다.', 'warn');
  if (near(world, msg.i).some((q) => q !== p && q.inn.s === msg.s)) return world.sys(p, '다른 사람이 앉은 자리입니다.', 'warn');
  stopLife(world, p, ''); dismount(world, p);
  p.x = x; p.z = z; p.r = yaw + t.rot; p.mv = 0;
  gridOf(world, p).update(p); world.markMoved(p);
  p.inn = { i: msg.i, s: msg.s, x, z, at: world.now, rest: false };
  const m = { t: 'inn', s: 'sit', id: p.id, i: msg.i, n: msg.s, d: dishUp(world, msg.i, SEATS[msg.s][3]) ? 1 : 0 };
  world.send(p, m); world.sendNear(p, m, p);
}

// 한 상: 시킨 사람이 값을 치르고, 같은 상에 앉은 사람이 모두 먹는다
function order(world, p) {
  if (!p.inn) return;
  const { i, s } = p.inn, t = TAVERNS[i], d = DISHES[t.id], tb = SEATS[s][3];
  if (tooFast(world, p, 'inn', 6)) return;
  if (dishUp(world, i, tb) && p.buffs.some((b) => b.id === 'food' && b.name === d.name && b.until - world.now > d.min * 30000)) return world.sys(p, '이미 한 상 가득 먹었습니다.', 'warn');
  if (p.gold < d.price) return world.sys(p, '엽전이 부족합니다.', 'warn');
  p.gold -= d.price; world.sendGold(p);
  world.inns.set(key(i, tb), world.now + DISH_MS);
  const all = near(world, i).filter((q) => SEATS[q.inn.s][3] === tb), m = { t: 'inn', s: 'dish', i, tb, by: p.name };
  for (const q of all) {
    addBuff(world, q, { id: 'food', name: d.name, ...d.buff }, d.min * 60);
    q.hp = Math.min(q.stats.mhp, q.hp + q.stats.mhp * 0.3); world.sendVitals(q); world.sendHp(q);
    world.sys(q, q === p ? `${josa(d.name, '을')} 받았습니다.${all.length > 1 ? ` ${all.length}명이 나눠 먹습니다.` : ''}` : `${josa(p.name, '이')} ${josa(d.name, '을')} 냈습니다.`, 'good');
  }
  world.send(p, m); world.sendNear(p, m, p);
}

// ---------------------------------------------------------------- 소문
const DIR = ['남쪽', '남동쪽', '동쪽', '북동쪽', '북쪽', '북서쪽', '서쪽', '남서쪽'];
const dirOf = (dx, dz) => DIR[Math.round((Math.atan2(dx, dz) + Math.PI * 2) / (Math.PI / 4)) % 8];
const place = (x, z) => { const a = areaAt(x, z); return a.kind === 'zone' || a.kind === 'town' ? a.name : ZONES.reduce((b, o) => (!b || Math.hypot(o.x - x, o.z - z) < Math.hypot(b.x - x, b.z - z) ? o : b), null).name + ' 근처'; };
const mins = (ms) => Math.max(1, Math.round(ms / 60000));
// 그때그때의 진짜 일로 짓는 말. [말, 가 볼 곳?]
export function rumors(world, p, t) {
  const out = [], now = world.now;
  for (const e of world.fieldEvents.values()) if (isNorth(e.z) === isNorth(t.z)) out.push([`${place(e.x, e.z)}에서 난리가 났다던데. ‘${FIELD_EVENTS[e.kind].name}’라나 뭐라나.`, { x: e.x, z: e.z, label: FIELD_EVENTS[e.kind].name }]);
  // 우두머리
  for (const s of world.slots) {
    const d = MONSTERS[s.spawn.m];
    if (!d.boss || Math.abs(d.lv - p.lv) > 8 || isNorth(s.spawn.z) !== isNorth(t.z)) continue;
    if (s.mon && !s.mon.dead) out.push([`${place(s.spawn.x, s.spawn.z)}에 ${josa(d.name, '이')} 버티고 있다네. 혼자 갈 거면 단단히 챙기게.`, { x: s.spawn.x, z: s.spawn.z, label: d.name }]);
    else if (s.respawnAt > now) out.push([`${d.name} 말이야, 쓰러졌다고 끝이 아니야. ${mins(s.respawnAt - now)}분쯤 뒤면 또 어슬렁거릴걸.`]);
  }
  // 날씨
  const w0 = weatherAt(world.front, t.x, t.z).k;
  for (let k = 1; k <= 6; k++) {
    const at = (Math.floor(now / 1000 / SPELL) + k) * SPELL * 1000, w = weatherAt(frontAt(at), t.x, t.z).k;
    if (w === w0) continue;
    const m = mins(at - now);
    out.push([w === 'clear' ? `이 궂은 날도 ${m}분쯤이면 갤 게야.` : w === 'rain' ? `무릎이 쑤시는 걸 보니 ${m}분 안에 비가 오겠구먼. 비 오는 날엔 물고기가 잘 물지.` : w === 'snow' ? `${m}분쯤 뒤면 눈이 내릴 걸세. 눈 오는 날엔 광맥이 잘 보인다더군.` : `${m}분 뒤엔 안개가 깔릴 거야. 숨어 다니기엔 그만이지.`]);
    break;
  }
  // 장사: 이 고을 물건을 가장 비싸게 쳐주는 곳
  if (TOWN_BY_ID[t.id]) {
    const good = TRADE_GOODS.filter((g) => ITEMS[g].origin === t.id && world.market.stock[g] > 0);
    const g = good[Math.floor(Math.random() * good.length)];
    if (g) {
      const best = Object.keys(world.market.sold).filter((id) => id !== t.id && isNorth(TOWN_BY_ID[id].z) === isNorth(t.z)).map((id) => [id, tradeSellPrice(g, id, demandFactor(world.market.sold[id][g]), p.life.trade.lv)]).sort((a, b) => b[1] - a[1])[0];
      if (best) out.push([`${josa(ITEMS[g].name, '은')} 요즘 ${TOWN_BY_ID[best[0]].name}에서 하나에 ${best[1]}닢까지 쳐준다더군.`]);
    }
  }
  // 가까운 궤짝
  let c = null, cd = 260;
  for (const n of world.nodes.values()) if (n.type === 'chest' && n.up) { const d = Math.hypot(n.x - t.x, n.z - t.z); if (d < cd && isNorth(n.z) === isNorth(t.z)) { cd = d; c = n; } }
  if (c) out.push([`${dirOf(c.x - t.x, c.z - t.z)}으로 ${Math.round(cd / 10) * 10}걸음쯤, ${place(c.x, c.z)}에 임자 없는 궤짝이 있다던데… 자네한테만 하는 얘기야.`, { x: c.x, z: c.z, label: '소문의 궤짝' }]);
  // 전설의 물고기
  const legend = Object.keys(FISH_AT).filter((f) => FISH_RANK[f] === 2);
  const f = legend[Math.floor(Math.random() * legend.length)];
  if (f) out.push([`${FISH_SPOT_NAMES[FISH_AT[f][0]]}에는 ${josa(ITEMS[f].name, '이')} 산다네. ${FISH[f].at ? FISH[f].at.replace(/ 더 잘 문다$/, '') + '에 잘 문다고들 하지.' : '아무 때나 물지는 않아.'}`]);
  return out;
}
function talk(world, p) {
  if (!p.inn || tooFast(world, p, 'innTalk', 5)) return;
  const list = rumors(world, p, TAVERNS[p.inn.i]).filter(([s]) => s !== p.inn.said);
  if (!list.length) return;
  const [text, go] = list[Math.floor(Math.random() * list.length)];
  p.inn.said = text;
  world.send(p, { t: 'inn', s: 'talk', text, go });
}

export function handleInn(world, p, msg) {
  if (msg.a === 'sit') sit(world, p, msg);
  else if (msg.a === 'up') standUp(world, p);
  else if (msg.a === 'order') order(world, p);
  else if (msg.a === 'talk') talk(world, p);
}

// 1초마다: 앉아 있으면 빨리 낫고, 한참 앉아 있으면 푹 쉰 것으로 친다(집에서 쉰 것보다 낫지는 않다)
export function innSecond(world, p, now) {
  if (!p.inn || p.dead) return;
  const s = p.stats;
  p.hp = Math.min(s.mhp, p.hp + s.mhp * INN_REST.hp); p.mp = Math.min(s.mmp, p.mp + s.mmp * INN_REST.mp);
  if (p.inn.rest || now - p.inn.at < INN_REST.sec * 1000) return;
  p.inn.rest = true;
  const was = p.buffs.find((b) => b.id === 'rest');
  if (was && (was.xp > INN_REST.xp || was.until - now > INN_REST.min * 30000)) return;
  addBuff(world, p, { id: 'rest', name: '푹 쉼', xp: INN_REST.xp }, INN_REST.min * 60);
  world.sys(p, `따뜻한 데 앉아 쉬었더니 몸이 풀립니다. ${INN_REST.min}분 동안 경험치를 ${Math.round(INN_REST.xp * 100)}% 더 얻습니다.`, 'good');
}
