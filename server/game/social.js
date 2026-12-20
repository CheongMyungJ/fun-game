// 채팅과 개발용 치트 명령(DEV_CHEATS=1 일 때만)
import { CHAT_MAX } from '../../shared/protocol.js';
import { ITEMS } from '../../shared/items.js';
import { walkable } from '../../shared/world.js';
import { MAX_LEVEL, LIFE_SKILLS, LIFE_MAX_LEVEL, STAMINA_MAX, DAY_LENGTH } from '../../shared/constants.js';
import { recalc } from './player.js';
import { killMonster } from './monsters.js';
import { giveItems } from './rewards.js';
import { isNum, clamp, r2 } from './util.js';

export function handleChat(world, p, msg) {
  if (typeof msg.text !== 'string') return;
  // eslint-disable-next-line no-control-regex
  const text = msg.text.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, CHAT_MAX);
  if (!text) return;
  const now = world.now;
  if (world.cheats && text[0] === '/') return cheat(world, p, text);
  p.chatTimes = p.chatTimes.filter((t) => now - t < 6000);
  if (p.chatTimes.length >= 5) return world.sys(p, '채팅을 너무 빨리 보내고 있습니다.', 'warn');
  p.chatTimes.push(now);
  world.sendAll({ t: 'chat', id: p.id, n: p.name, text });
}

function cheat(world, p, text) {
  const [cmd, ...a] = text.slice(1).split(/\s+/);
  const now = world.now;
  switch (cmd) {
    case 'tp': {
      const x = Number(a[0]), z = Number(a[1]);
      if (p.dead || !isNum(x) || !isNum(z) || !walkable(x, z)) return world.sys(p, '갈 수 없는 곳입니다.', 'warn');
      world.teleport(p, x, z);
      break;
    }
    case 'lv': {
      p.lv = clamp(Math.floor(Number(a[0])) || 1, 1, MAX_LEVEL);
      p.xp = 0;
      recalc(p);
      if (!p.dead) { p.hp = p.stats.mhp; p.mp = p.stats.mmp; }
      world.sendNear(p, { t: 'lvup', id: p.id, lv: p.lv });
      world.sendStats(p);
      world.sendHp(p);
      break;
    }
    case 'gold':
      p.gold = Math.max(0, p.gold + (Math.floor(Number(a[0])) || 0));
      world.sendGold(p);
      break;
    case 'give': {
      const def = ITEMS[a[0]];
      if (!def) return world.sys(p, '없는 아이템입니다.', 'warn');
      const n = clamp(Math.floor(Number(a[1])) || 1, 1, 999);
      const r = clamp(Math.floor(Number(a[2])) || 0, 0, 4);
      giveItems(world, p, [def.type === 'equip' ? { id: def.id, n, r } : { id: def.id, n }]);
      world.sendInv(p);
      break;
    }
    case 'heal':
      if (p.dead) return;
      p.hp = p.stats.mhp; p.mp = p.stats.mmp; p.sta = STAMINA_MAX;
      world.sendVitals(p);
      world.sendHp(p);
      break;
    case 'kill': {
      const rad = Number(a[0]) > 0 ? Math.min(60, Number(a[0])) : 8;
      const list = [];
      world.grid.forNear(p.cell, (c) => {
        for (const e of c.others) if (e.kind === 'm' && !e.dead && Math.hypot(e.x - p.x, e.z - p.z) <= rad) list.push(e);
      });
      for (const m of list) {
        m.dmgBy.set(p.id, m.mhp);
        world.sendNear(m, { t: 'hit', s: p.id, g: m.id, d: m.hp, c: 0, hp: 0 });
        killMonster(world, m, p);
      }
      break;
    }
    case 'life': {
      if (!LIFE_SKILLS.includes(a[0])) return world.sys(p, `기술: ${LIFE_SKILLS.join(', ')}`, 'warn');
      p.life[a[0]] = { lv: clamp(Math.floor(Number(a[1])) || 1, 1, LIFE_MAX_LEVEL), xp: 0 };
      world.sendLife(p);
      break;
    }
    case 'time': {
      const v = clamp(Number(a[0]) || 0, 0, 1);
      world.dayBase = now - v * DAY_LENGTH * 1000;
      world.sendAll({ t: 'time', now, day: Math.round(world.dayTime(now) * 10000) / 10000 });
      break;
    }
    case 'pos':
      world.sys(p, `x ${r2(p.x)}  z ${r2(p.z)}`);
      break;
    default:
      world.sys(p, '명령: /tp x z, /lv n, /gold n, /give id [n] [등급], /heal, /kill [반경], /life 기술 lv, /time 0~1, /pos', 'warn');
  }
}
