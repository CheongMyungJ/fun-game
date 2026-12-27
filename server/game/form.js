// 둔갑: 몸 바꾸기와 풀기, 짐승의 몸으로 다니기, 뛰어오르기·날갯짓·냄새 맡기·땅 파기·조개 줍기, 숨은 자리 찾기
import { FORMS, FORM, FLY, LEAP, SECRETS, SECRET_BY_ID, PERKS, SHELLS, SHELL_LOOT, DRAFTS_AT, formCan, formSpeed, standable, waterAt, onStone, perk } from '../../shared/forms.js';
import { sealCount } from '../../shared/folding.js';
import { NODE_TYPES, NPCS, inTown, landNo, groundHeight, walkable } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { xpShare } from '../../shared/formulas.js';
import { dayKey } from '../../shared/daily.js';
import { ITEMS } from '../../shared/items.js';
import { ST_STUN } from '../../shared/protocol.js';
import { josa } from '../../shared/josa.js';
import { addBuff, addBudget, recalc } from './player.js';
import { stopLife } from './life.js';
import { standUp } from './inn.js';
import { dismount } from './horse.js';
import { stunMonster, engage } from './monsters.js';
import { monstersNear } from './effects.js';
import { giveItems, addXp } from './rewards.js';
import { canAddAll } from './inventory.js';
import { questCredit } from './quests.js';
import { countDeed } from './deeds.js';
import { mateCall } from './mates.js';
import { closeDraw } from './talisman.js';
import { isInt, isNum, r2, clamp, randInt } from './util.js';

const speedUp = (p) => (perk(p.dos, 'swift') ? 1.08 : 1);
const thrift = (p) => (perk(p.dos, 'light') ? 0.8 : 1);
export const beastSpeed = (p) => formSpeed(p.form, p.y !== undefined) * speedUp(p);
const spend = (world, p, n) => { p.sta = Math.max(0, p.sta - n); p.sent.sta = Math.floor(p.sta); world.send(p, { t: 'me', sta: p.sent.sta }); };
export const sendDos = (world, p) => world.send(p, { t: 'dos', dos: p.dos });

// 들판에 조개 자리를 만든다. 수달이 된 사람에게만 보인다
export function createShells(world) {
  for (const s of SHELLS) {
    const n = { id: world.nextId++, kind: 'n', isPlayer: false, type: 'shell', x: s.x, z: s.z, up: 1, respawnAt: 0, cell: -1, moved: false, dead: false, only: (p) => p.form === 'su' };
    world.nodes.set(n.id, n); world.grid.add(n);
  }
}

// ---------------------------------------------------------------- 바꾸고 풀기
function problem(world, p, f) {
  const now = world.now;
  if (p.dead || p.stunUntil > now) return '지금은 둔갑할 수 없습니다.';
  if (p.run || p.grid || p.room) return '이곳에서는 둔갑할 수 없습니다.';
  if (p.duel) return '결투 중에는 둔갑할 수 없습니다.';
  if (p.carry) return '짐을 든 채로는 둔갑할 수 없습니다.';
  if (p.tame) return '고삐를 쥔 채로는 둔갑할 수 없습니다.';
  if (now < p.formAt) return `아직 몸이 덜 풀렸습니다. ${Math.ceil((p.formAt - now) / 1000)}초 뒤에 다시 하세요.`;
  if (!formCan(f, landNo(p.z), p.x, p.z)) return '이 자리에서는 그 몸이 될 수 없습니다.';
  return '';
}
// { f: 둔갑 id | '' }
export function handleForm(world, p, msg) {
  if (msg.f === '') return releaseForm(world, p);
  if (typeof msg.f !== 'string' || !Object.hasOwn(FORMS, msg.f) || p.form === msg.f) return;
  const why = !p.dos.f.includes(msg.f) ? '아직 배우지 않은 둔갑입니다.' : problem(world, p, msg.f);
  if (why) { world.sys(p, why, 'warn'); return world.send(p, { t: 'form', id: p.id, f: p.form, no: 1 }); }
  stopLife(world, p, ''); standUp(world, p); dismount(world, p, 'act'); closeDraw(world, p);
  p.parry = null; p.emo = null;
  if (!p.form) p.safe = [p.x, p.z];
  p.form = msg.f; p.land = landNo(p.z); p.y = undefined; p.away = false; p.scent = null; p.formM = 0;
  p.formAt = world.now + FORM.wait * 1000;
  world.sendNear(p, { t: 'form', id: p.id, f: p.form, k: p.form === 'beom' && p.tg.sk || undefined });
  countDeed(world, p, 'form', 1);
  mateCall(world, p, 'f_' + p.form, true);
}
// why: 'hurt' 맞아서, 'act' 사람의 일을 하려고, 'dead', 'charm' 홀리며
export function releaseForm(world, p, why = '') {
  if (!p.form) return;
  const was = p.form, now = world.now;
  p.form = ''; p.y = undefined; p.away = false; p.leapUntil = 0; p.scent = null;
  p.formAt = now + (why === 'hurt' ? FORM.hurt : FORM.wait) * 1000;
  world.sendNear(p, { t: 'form', id: p.id, f: '', was, why });
  // 사람이 설 수 없는 자리(물속, 지붕 위)면 마지막으로 땅을 밟은 데로
  if (why !== 'move' && !p.grid && !standable(p.x, p.z) && p.safe) {
    world.teleport(p, p.safe[0], p.safe[1]);
    if (why !== 'dead') world.sys(p, waterAt(p.x, p.z) ? '물가로 나왔습니다.' : '둔갑이 풀려 발 디딜 데로 돌아왔습니다.', 'info');
  }
  if (why !== 'move') p.safe = null;
}
export const formHurt = (world, p) => { if (p.form && p.form !== 'beom') releaseForm(world, p, 'hurt'); };

// ---------------------------------------------------------------- 다니기(combat.js 의 applyMove 가 부른다)
// 이 자리로 갈 수 있나
export function beastWalk(world, p, x, z) {
  const up = world.now < p.leapUntil || p.y !== undefined;
  return formCan(p.form, p.land, x, z, up) && (up || p.form === 'su' || !insideSolid(x, z, -0.6) || insideSolid(p.x, p.z, -0.6));
}
// mv 에 실려 온 높이. 두루미는 땅과 물 위로, 수달은 물 밑으로만
export function beastHeight(p, x, z, y) {
  if (!isNum(y) || (p.form !== 'du' && p.form !== 'su')) { p.y = undefined; p.away = false; return; }
  const g = groundHeight(x, z);
  if (p.form === 'du') {
    const base = Math.max(g, 0), v = clamp(y, base, base + FORM.ceil + 40);
    p.y = v > base + 0.35 ? r2(v) : undefined; p.away = v > base + FLY.away;
  } else {
    const v = clamp(y, g, 0);
    p.y = g < -0.6 && v < -0.05 ? r2(v) : undefined; p.away = g < -0.9;
  }
}
export function beastMoved(world, p, d) {
  if (!p.away && p.y === undefined && world.now >= p.leapUntil && standable(p.x, p.z)) p.safe = [p.x, p.z];
  const k = p.form === 'du' ? (p.y !== undefined ? 'fly' : '') : p.form === 'su' ? (p.away ? 'swim' : '') : '';
  if (!k) return;
  p.formM += d;
  if (p.formM < 10) return;
  questCredit(world, p, k, '', Math.round(p.formM)); countDeed(world, p, k, Math.round(p.formM));
  p.formM = 0;
}
// 바람기둥 안이면 떠 있어도 기력이 찬다
export const airborne = (p) => p.form === 'du' && p.y !== undefined && !DRAFTS_AT(p.x, p.z);

// ---------------------------------------------------------------- 짐승의 재주 { a, … }
export function handleFact(world, p, msg) {
  if (p.dead || p.stunUntil > world.now) return;
  if (msg.a === 'find') return find(world, p, msg.id);
  const fn = p.form && Object.hasOwn(ACT, msg.a) && ACT[msg.a];
  if (fn && fn.f === p.form) fn(world, p, msg);
}
const act = (f, fn) => Object.assign(fn, { f });
const ACT = {
  leap: act('beom', (world, p, m) => {
    if (!isNum(m.x) || !isNum(m.z) || world.now < p.leapUntil - 200) return;
    const d = Math.hypot(m.x - p.x, m.z - p.z), cost = LEAP.sta * thrift(p);
    if (d > LEAP.max + 1.5 || p.sta < cost - 1 || !formCan('beom', p.land, m.x, m.z) || insideSolid(m.x, m.z, 0) || groundHeight(m.x, m.z) - groundHeight(p.x, p.z) > LEAP.up + 1.2) return world.send(p, { t: 'pos', x: r2(p.x), z: r2(p.z) });
    const dur = 0.42 + d * 0.035;
    stopLife(world, p, '');
    p.leapUntil = world.now + dur * 1000 + 450;
    addBudget(p, d + 2); spend(world, p, cost);
    world.sendNear(p, { t: 'leap', id: p.id, x: r2(m.x), z: r2(m.z), d: r2(dur) }, p);
  }),
  flap: act('du', (world, p) => {
    const cost = FLY.sta * thrift(p);
    if (p.sta < cost - 2 || world.now < p.flapAt) return spend(world, p, 0);
    p.flapAt = world.now + FLY.gap * 1000 * 0.7;
    spend(world, p, cost);
    world.sendNear(p, { t: 'flap', id: p.id }, p);
  }),
  // 홀리기: 둔갑을 풀며 둘레의 넋을 빼놓는다
  charm: act('yeo', (world, p) => {
    if (world.now < (p.cds.fm_charm || 0)) return;
    p.cds.fm_charm = world.now + FORM.charm.cd * 1000;
    world.send(p, { t: 'cd', k: 'fm_charm', until: p.cds.fm_charm });
    const x = p.x, z = p.z;
    releaseForm(world, p, 'charm');
    for (const m of monstersNear(world, p, x, z, FORM.charm.rad)) {
      if (m.state === 'return') continue;
      const s = stunMonster(world, m, FORM.charm.stun);
      engage(world, m, p, true);
      if (s) world.setSt(m, m.st | ST_STUN);
    }
    addBuff(world, p, { id: 'charm', name: '여우 홀림', atk: FORM.charm.atk }, FORM.charm.sec);
    world.sendNear(p, { t: 'fx', id: p.id, f: 'charm', x: r2(x), z: r2(z), rad: FORM.charm.rad });
  }),
  // 냄새 맡기: 가까운 여우굴이 먼저, 없으면 땅에 묻힌 것
  sniff: act('yeo', (world, p) => {
    if (world.now < (p.sniffAt || 0)) return;
    p.sniffAt = world.now + FORM.sniff.cd * 1000;
    if (p.scent && Math.hypot(p.scent.x - p.x, p.scent.z - p.z) < FORM.sniff.max + 30) return world.send(p, { t: 'scent', ...p.scent });
    const den = SECRETS.filter((s) => s.k === 'den' && !p.dos.s.includes(s.id) && landNo(s.z) === p.land && Math.hypot(s.x - p.x, s.z - p.z) < 130).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (den) { p.scent = { x: den.x, z: den.z, den: den.id }; return world.send(p, { t: 'scent', ...p.scent }); }
    if (digs(world, p) >= FORM.sniff.day) return world.sys(p, '오늘은 더 나는 냄새가 없습니다.', 'info');
    const at = buried(p);
    if (!at) return world.sys(p, '바람이 흩어져 냄새가 잡히지 않습니다. 자리를 옮겨 보세요.', 'info');
    p.scent = at;
    world.send(p, { t: 'scent', ...at });
  }),
  dig: act('yeo', (world, p) => {
    const s = p.scent;
    if (!s || s.den || Math.hypot(s.x - p.x, s.z - p.z) > FORM.sniff.dig + 0.8) return;
    const luck = Math.random(), lv = p.lv, items = [{ id: 'essence', n: 2 + Math.floor(lv / 4) }];
    if (luck < 0.12) items.push({ id: 'pearl', n: 1 }); else if (luck < 0.4) items.push({ id: Math.random() < 0.5 ? 'stone_w' : 'stone_a', n: 1 + Math.floor(lv / 12) }); else if (luck < 0.75) items.push({ id: lv < 25 ? 'insam' : 'yeongji', n: randInt(1, 3) });
    if (!canAddAll(p.inv, items)) return world.sys(p, '가방이 가득 차서 파낼 수 없습니다.', 'warn');
    p.scent = null; digs(world, p); p.dos.dig++;
    const gold = Math.round((30 + lv * 14) * (0.8 + Math.random() * 0.5) * (1 + p.stats.mods.gold));
    p.gold += gold;
    world.sendNear(p, { t: 'fx', id: p.id, f: 'dig', x: r2(p.x), z: r2(p.z), rad: 1.6 });
    world.send(p, { t: 'loot', items: giveItems(world, p, items), gold, xp: 0 });
    world.sendGold(p); world.sendInv(p); sendDos(world, p);
    questCredit(world, p, 'dig', '', 1); countDeed(world, p, 'dig', 1);
  }),
  pick: act('su', (world, p, m) => {
    const node = isInt(m.id, 1, 1e9) && world.nodes.get(m.id);
    if (!node || node.type !== 'shell' || !node.up || Math.hypot(node.x - p.x, node.z - p.z) > FORM.pick + 1) return;
    const items = [{ id: 'clam', n: randInt(...SHELL_LOOT.clam) }];
    if (Math.random() < SHELL_LOOT.pearl) items.push({ id: 'pearl', n: 1 });
    if (!canAddAll(p.inv, items)) return world.sys(p, '가방이 가득 찼습니다.', 'warn');
    node.up = 0; node.respawnAt = world.now + NODE_TYPES.shell.respawn * 1000;
    world.sendNear(node, { t: 'node', id: node.id, up: 0 });
    world.send(p, { t: 'loot', items: giveItems(world, p, items), gold: 0, xp: 0 });
    world.sendInv(p);
    if (items[1]) world.sys(p, `${josa(ITEMS.pearl.name, '을')} 찾았습니다!`, 'good');
    questCredit(world, p, 'shell', '', 1); countDeed(world, p, 'shell', 1);
  }),
};
const digs = (world, p) => { const day = dayKey(world.now); if (p.dos.day !== day) { p.dos.day = day; p.dos.dig = 0; } return p.dos.dig; };
// 걸어서 갈 수 있는 곧은길 끝의 빈 땅
function buried(p) {
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * Math.PI * 2, d = FORM.sniff.min + Math.random() * (FORM.sniff.max - FORM.sniff.min) * (i < 40 ? 1 : 0.4), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
    if (inTown(x, z) || !formCan('yeo', p.land, x, z)) continue;
    let ok = true, h = groundHeight(p.x, p.z);
    for (let s = 2.5; s <= d && ok; s += 2.5) { const u = p.x + Math.sin(a) * s, v = p.z + Math.cos(a) * s, g = groundHeight(u, v); ok = walkable(u, v) && g > 0 && !insideSolid(u, v, 0.4) && Math.abs(g - h) < 3; h = g; }
    if (ok) return { x: r2(x), z: r2(z) };
  }
  return null;
}

// ---------------------------------------------------------------- 숨은 자리
function find(world, p, id) {
  const s = typeof id === 'string' && Object.hasOwn(SECRET_BY_ID, id) ? SECRET_BY_ID[id] : null;
  if (!s || s.k === 'tal' || p.dos.s.includes(s.id) || p.run || p.grid) return;
  const d = Math.hypot(p.x - s.x, p.z - s.z);
  if (s.stone ? !onStone(s, p.x, p.z) || p.y !== undefined : d > FORM.lore + 1) return;
  if (s.k === 'deep' && (p.form !== 'su' || !(p.y < s.y + 3))) return;
  if (s.k === 'den' && p.form !== 'yeo') return;
  if (s.k === 'den') p.scent = null;
  grantSecret(world, p, s);
}
// 다른 공간에 들어가기 전에 적어 두는 돌아올 자리. 둔갑한 채 물 위나 물속에 있었다면 마지막으로 발을 디딘 땅으로 돌아온다
export function backPoint(p) {
  const at = p.safe && !standable(p.x, p.z) ? p.safe : [p.x, p.z];
  if (!p.form) p.safe = null;
  return { x: at[0], z: at[1], r: p.r };
}
export function grantSecret(world, p, s) {
  if (p.dos.s.includes(s.id)) return false;
  const before = p.dos.s.length;
  p.dos.s.push(s.id);
  const lv = Math.max(6, p.lv), gold = 120 + lv * 45, xp = Math.round(xpShare(p.lv) * 0.035), n = p.dos.s.length;
  p.gold += gold;
  sendDos(world, p);
  world.send(p, { t: 'secret', id: s.id, n });
  world.send(p, { t: 'loot', items: giveItems(world, p, [{ id: 'essence', n: 4 + Math.floor(lv / 5) }], '숨은 자리를 찾은 상'), gold, xp });
  world.sendGold(p); world.sendInv(p);
  addXp(world, p, xp);
  const got = PERKS.find((q) => q.n > before && q.n <= n);
  if (got) { recalc(p); world.sendStats(p); }
  countDeed(world, p, 'secret', n);
  world.savePlayer(p);
  return true;
}
export const foundOf = (p, k) => (k === 'seal' ? sealCount(p.fold) : p.dos.s.filter((id) => SECRET_BY_ID[id].k === k).length);

// ---------------------------------------------------------------- 얻기(임무 보상)
export function learnForm(world, p, f) {
  if (p.dos.f.includes(f)) return;
  p.dos.f.push(f);
  sendDos(world, p);
  world.send(p, { t: 'formNew', f });
  world.sys(p, `${josa(FORMS[f].name, '으로')} 둔갑하는 법을 익혔습니다!`, 'good');
}

// 1초마다: 범이 마을을 걸으면 사람들이 놀란다
export function formSecond(world, p) {
  if (p.form !== 'beom') return;
  if (!inTown(p.x, p.z)) { p.scared = null; return; }
  p.scared ||= new Set();
  for (const n of NPCS) if (!p.scared.has(n.id) && n.id !== 'granny_beomgol' && Math.abs(n.x - p.x) < FORM.calm && Math.hypot(n.x - p.x, n.z - p.z) < FORM.calm) { p.scared.add(n.id); questCredit(world, p, 'scare', '', 1); countDeed(world, p, 'scare', 1); }
}
