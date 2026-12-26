// 도자기(clay.js 의 규칙): 물레 → 유약과 무늬 → 가마. 점수는 모두 서버가 매긴다
import { POTS, GLAZES, PATS, PAT_LV, N, WHEEL, KILN, KILN_STEPS, WORKS, shapeScore, runKiln, fireScore, potQ, potXp, potItem, cleanWork } from '../../shared/clay.js';
import { hasPerk, lifeXp } from '../../shared/lifeskill.js';
import { ITEMS } from '../../shared/items.js';
import { josa } from '../../shared/josa.js';
import { sendMail } from './mail.js';
import { addItem, countItem, removeItem, canAddAll } from './inventory.js';
import { addLifeXp } from './life.js';
import { addXp } from './rewards.js';
import { nearNpc, questCredit } from './quests.js';
import { atStation, homeChanged } from './home.js';
import { countDeed } from './deeds.js';
import { isInt } from './util.js';

const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), FUEL = 2;
const atWheel = (world, p, npc) => (npc === 'home' ? atStation(p, 'clay') : nearNpc(world, p, npc)?.roles.includes('clay'));
const lack = (p, k) => (countItem(p.inv, 'chalheuk') < POTS[k].clay ? '찰흙이 부족합니다.' : countItem(p.inv, 'pine_log') < FUEL ? '땔감으로 쓸 소나무 목재가 부족합니다.' : null);

const ACTS = {
  start(world, p, m) {
    if (!has(POTS, m.k) || !atWheel(world, p, m.npc) || p.dead) return;
    if (p.life.clay.lv < POTS[m.k].lv) return world.sys(p, `도자기 Lv.${POTS[m.k].lv} 필요`, 'warn');
    const why = lack(p, m.k) || (!canAddAll(p.inv, [{ id: potItem(m.k, 1), n: 2 }]) ? '가방이 가득 찼습니다.' : null); if (why) return world.sys(p, why, 'warn');
    p.clay = { k: m.k, st: 'wheel', at: world.now, npc: m.npc };
    world.send(p, { t: 'clay', s: 'wheel', k: m.k, easy: hasPerk(p.life, 'clay', 0) ? 1 : 0 });
  },
  shape(world, p, m) {
    const C = p.clay; if (C?.st !== 'wheel' || !Array.isArray(m.p) || m.p.length !== N || !m.p.every((v) => isInt(v, 16, 112)) || world.now - C.at < WHEEL.min * 1000) return;
    if (world.now - C.at > (WHEEL.sec + WHEEL.grace) * 1000 * 2) { p.clay = null; return world.send(p, { t: 'clay', s: 'end', why: '흙이 말라 버렸습니다.' }); }
    const why = lack(p, C.k); if (why) { p.clay = null; return world.send(p, { t: 'clay', s: 'end', why }); }
    removeItem(p.inv, 'chalheuk', POTS[C.k].clay); removeItem(p.inv, 'pine_log', FUEL); world.sendInv(p);
    C.p = m.p.slice(); C.a = shapeScore(C.k, m.p.map((v) => v / 100), hasPerk(p.life, 'clay', 0) ? 0.018 : 0); C.st = 'paint';
    world.send(p, { t: 'clay', s: 'shape', a: Math.round(C.a * 100) });
  },
  fire(world, p, m) {
    const C = p.clay, lv = p.life.clay.lv; if (C?.st !== 'paint' || !has(GLAZES, m.g) || !has(PATS, m.m) || GLAZES[m.g].lv > lv || PAT_LV[m.m] > lv) return;
    C.g = m.g; C.m = m.m; C.st = 'kiln'; C.t0 = world.now; C.wide = hasPerk(p.life, 'clay', 1) ? 0.03 : 0;
    world.send(p, { t: 'clay', s: 'kiln', wide: C.wide });
  },
  done(world, p, m) {
    const C = p.clay; if (C?.st !== 'kiln' || !Array.isArray(m.f) || m.f.length > KILN_STEPS || !m.f.every((v) => isInt(v, 1, KILN_STEPS)) || world.now - C.t0 < KILN.sec * 1000 - 900) return;
    const b = fireScore(runKiln(m.f, C.wide)), q = potQ(C.a, b), P = POTS[C.k], id = potItem(C.k, q === 3), twin = q && hasPerk(p.life, 'clay', 2) && Math.random() < 0.3 ? 1 : 0;
    p.clay = null; let n = 0;
    if (q) {
      const left = addItem(p.inv, id, n = 1 + twin); world.sendInv(p);
      if (left) sendMail(world, p.charId, { kind: 'keep', title: '가마에서 나온 그릇', gold: 0, items: [{ id, n: left }] }, '가방이 가득 차서 그릇을 우편함에 넣어 두었습니다.').catch((e) => world.fail('그릇 우편', e));
    }
    const xp = q ? lifeXp('clay', p.lv, [0, 0.8, 1, 1.4][q]) : 0;
    C.st = 'keep'; C.q = q; if (q) p.clay = C;
    world.send(p, { t: 'clay', s: 'done', q, a: Math.round(C.a * 100), b: Math.round(b * 100), item: q ? id : '', n, xp });
    if (n) world.send(p, { t: 'loot', items: [{ id, n }], gold: 0, xp }); addXp(world, p, xp);
    addLifeXp(world, p, 'clay', potXp(C.k, q));
    if (!q) return;
    questCredit(world, p, 'clay', C.k, 1); countDeed(world, p, 'clay', 1); if (q === 3) { questCredit(world, p, 'clayBest', C.k, 1); countDeed(world, p, 'clayBest', 1); }
    if (q === 3 && P.lv >= 21) world.sendAll({ t: 'sys', text: `${p.name}님이 ${josa(ITEMS[id].name, '을')} 구워 냈습니다!`, kind: 'good' });
  },
  // 방금 구운 그릇을 내 작품으로 남긴다: 집에 놓을 수 있는 자리(셋) 가운데 하나에
  keep(world, p, m) {
    const C = p.clay; if (C?.st !== 'keep' || !isInt(m.i, 0, WORKS - 1)) return;
    if (!p.home.lv) return world.sys(p, '우리 집이 생기면 작품을 남길 수 있습니다.', 'warn');
    const w = cleanWork(C); if (!w) return; (p.home.pots ||= [null, null, null])[m.i] = w; p.clay = null;
    const f = 'work' + (m.i + 1); if (!p.home.store[f] && !p.home.items.some((it) => it[0] === f)) p.home.store[f] = 1;
    homeChanged(world, p); world.savePlayer(p); world.sys(p, '작품을 우리 집 보관함에 넣어 두었습니다. 꾸미기에서 놓을 수 있습니다.', 'good');
  },
  quit(world, p) { p.clay = null; },
};
export function handleClay(world, p, m) { if (has(ACTS, m.a)) ACTS[m.a](world, p, m); }
