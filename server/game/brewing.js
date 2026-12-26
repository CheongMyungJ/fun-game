// 담그기(brew.js 의 규칙): 주모의 뒤뜰이나 우리 집 장독대에서. 익는 동안은 게임을 꺼 두어도 된다
import { BREWS, JARS, ripe, stirNow, brewYield, brewXp, stirCount, cleanJar } from '../../shared/brew.js';
import { hasPerk, lifeXp } from '../../shared/lifeskill.js';
import { ITEMS } from '../../shared/items.js';
import { josa } from '../../shared/josa.js';
import { canAddAll, countItem, removeItem } from './inventory.js';
import { addLifeXp } from './life.js';
import { addXp, giveItems } from './rewards.js';
import { nearNpc, questCredit } from './quests.js';
import { atStation } from './home.js';
import { countDeed } from './deeds.js';
import { isInt } from './util.js';

const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
export const jarSlots = (life) => Math.min(JARS.max, JARS.base + (life.own || 0) + (hasPerk(life, 'brew', 0) ? 1 : 0));
export function cleanJars(raw, own) { const l = Array.isArray(raw) ? raw.slice(0, JARS.max).map(cleanJar) : []; while (l.length && !l.at(-1)) l.pop(); return l; }
const atJars = (world, p, npc) => (npc === 'home' ? atStation(p, 'brew') : nearNpc(world, p, npc)?.roles.includes('cook'));

const ACTS = {
  set(world, p, m) {
    const B = has(BREWS, m.k) ? BREWS[m.k] : null, L = p.life; if (!B || !isInt(m.i, 0, jarSlots(L) - 1) || L.jars[m.i]) return;
    if (L.brew.lv < B.lv) return world.sys(p, `담그기 Lv.${B.lv} 필요`, 'warn');
    for (const [id, n] of Object.entries(B.in)) if (countItem(p.inv, id) < n) return world.sys(p, `${josa(ITEMS[id].name, '이')} 부족합니다.`, 'warn');
    for (const [id, n] of Object.entries(B.in)) removeItem(p.inv, id, n);
    while (L.jars.length <= m.i) L.jars.push(null);
    L.jars[m.i] = { k: m.k, at: world.now, h: Math.round(B.h * (hasPerk(L, 'brew', 1) ? JARS.fast : 1) * 100) / 100, s: 0 };
    world.sendInv(p); world.sendLife(p); world.send(p, { t: 'brew', s: 'set', i: m.i, k: m.k }); questCredit(world, p, 'brewSet', m.k, 1); world.savePlayer(p);
  },
  stir(world, p, m) {
    const j = isInt(m.i, 0, JARS.max - 1) && p.life.jars[m.i], n = j ? stirNow(j, world.now) : -1; if (n < 0) return;
    j.s |= 1 << n; const xp = lifeXp('stir', p.lv); addXp(world, p, xp); addLifeXp(world, p, 'brew', Math.max(4, BREWS[j.k].xp * 0.08)); world.sendLife(p); world.send(p, { t: 'brew', s: 'stir', i: m.i, n: stirCount(j) }); countDeed(world, p, 'stir', 1); questCredit(world, p, 'stir', j.k, 1);
  },
  take(world, p, m) {
    const j = isInt(m.i, 0, JARS.max - 1) && p.life.jars[m.i]; if (!j || ripe(j, world.now) < 1) return;
    const B = BREWS[j.k], items = [{ id: B.out, n: brewYield(j, hasPerk(p.life, 'brew', 2)) }]; if (!canAddAll(p.inv, items)) return world.sys(p, '가방이 가득 찼습니다.', 'warn');
    p.life.jars[m.i] = null; const xp = lifeXp('brew', p.lv, Math.min(2, 0.4 + B.h / 8)); world.send(p, { t: 'loot', items: giveItems(world, p, items), gold: 0, xp }); world.sendInv(p); addXp(world, p, xp);
    addLifeXp(world, p, 'brew', brewXp(j)); world.sendLife(p); world.send(p, { t: 'brew', s: 'take', i: m.i, k: j.k, n: items[0].n, q: stirCount(j) });
    questCredit(world, p, 'brew', j.k, 1); countDeed(world, p, 'brew', 1); if (stirCount(j) === 3) countDeed(world, p, 'brewDeep', 1); world.savePlayer(p);
  },
  dump(world, p, m) { if (!isInt(m.i, 0, JARS.max - 1) || !p.life.jars[m.i]) return; p.life.jars[m.i] = null; world.sendLife(p); },
  // 내가 구운 옹기 독을 놓아 담글 수 있는 독을 늘린다
  jar(world, p) {
    const L = p.life, id = ['pot_c_onggi', 'pot_c_onggi_x'].find((o) => countItem(p.inv, o)); if (!id) return world.sys(p, '가마에서 구운 옹기 독이 있어야 합니다.', 'warn');
    if (JARS.base + (L.own || 0) + 1 >= JARS.max) return world.sys(p, '더 놓을 자리가 없습니다.', 'warn');
    removeItem(p.inv, id, 1); L.own = (L.own || 0) + 1; world.sendInv(p); world.sendLife(p); world.sys(p, '독이 하나 늘었습니다.', 'good'); world.savePlayer(p);
  },
};
export function handleBrew(world, p, m) { if (has(ACTS, m.a) && !p.dead && atJars(world, p, m.npc)) ACTS[m.a](world, p, m); }
