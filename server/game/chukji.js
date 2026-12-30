// 축지 짚신: 자동 이동의 목적지 앞까지 땅을 접어 간다(shared/chukji.js)
import { CHUK, chukCost, chukLand } from '../../shared/chukji.js';
import { ITEMS } from '../../shared/items.js';
import { WORLD, walkable, groundHeight, roadDist, inTown, inBounds, TOWNS } from '../../shared/world.js';
import { insideSolid } from '../../shared/collision.js';
import { josa } from '../../shared/josa.js';
import { countItem, removeItem } from './inventory.js';
import { isNum, r2 } from './util.js';

const C = 3, N = Math.round(WORLD.w / C), known = new Map();
const free = (x, z) => walkable(x, z) && !insideSolid(x, z, 0.25);
// 그 자리가 걸어서 오갈 수 있는 땅인가: 가까운 마을 쪽으로 길을 더듬어 큰길이나 마을에 닿으면 된다.
// 외딴섬이나 사람의 걸음으로 못 가는 벼랑 위는 닿지 못한다
export function onFootLand(x, z, most = 9000) {
  if (!inBounds(x, z) || !free(x, z)) return false;
  const near = (px, pz) => roadDist(px, pz) < 2.6 || inTown(px, pz), id = Math.floor((x - WORLD.x0) / C) + Math.floor((z - WORLD.z0) / C) * N;
  if (near(x, z)) return true;
  if (known.has(id)) return known.get(id);
  const T = TOWNS.reduce((a, b) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b));
  const seen = new Set(['0,0']), heap = [[Math.hypot(T.x - x, T.z - z), 0, 0, groundHeight(x, z)]];
  let ok = false;
  while (heap.length && seen.size < most) {
    let b = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[b][0]) b = i;
    const [, i, j, y] = heap[b]; heap[b] = heap[heap.length - 1]; heap.pop();
    if (near(x + i * C, z + j * C)) { ok = true; break; }
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const a = i + di, c = j + dj, key = a + ',' + c; if (seen.has(key)) continue;
      const px = x + a * C, pz = z + c * C, len = Math.hypot(di, dj) * C; if (!free(px, pz)) continue;
      const g = groundHeight(px, pz); if ((y - g) / len > 1.6 || (g - y) / len > 1.6) continue;
      seen.add(key); heap.push([Math.hypot(T.x - px, T.z - pz), a, c, g]);
    }
  }
  if (known.size > 4000) known.clear();
  known.set(id, ok); return ok;
}

// 지금 신을 수 없는 까닭. 없으면 ''
export function chukNo(world, p) {
  if (p.dead) return '쓰러진 상태입니다.';
  if (p.run || p.room || p.grid || p.pro) return '이곳에서는 땅을 접을 수 없습니다.';
  if (p.duel) return '결투 중에는 쓸 수 없습니다.';
  if (p.carry) return '들고 있는 것을 내려놓고 쓰세요.';
  if (p.ride?.van) return '짐수레에서 내린 뒤에 쓰세요.';
  if (p.ftRun || p.nmRun || p.play || p.act || p.stunUntil > world.now || p.pullUntil > world.now) return '하던 일을 마친 뒤에 쓰세요.';
  if (world.now - p.lastCombatAt < CHUK.calm) return '싸움을 마친 뒤에 쓰세요.';
  if (world.now - (p.chukAt || 0) < CHUK.cool) return '숨을 고른 뒤에 다시 쓰세요.';
  return '';
}

export function handleChuk(world, p, msg) {
  if (!isNum(msg.x) || !isNum(msg.z)) return;
  const no = (why) => { world.sys(p, why, 'warn'); world.send(p, { t: 'chuk', s: 'no' }); };
  const why = chukNo(world, p); if (why) return no(why);
  const { x, z } = msg, cost = chukCost(Math.hypot(x - p.x, z - p.z));
  if (!cost) return no('걸어가도 금방인 곳입니다.');
  if (!inBounds(x, z) || !chukLand(z, p.lv, p.q.done)) return no('아직 건너가 보지 못한 땅입니다.');
  if (countItem(p.inv, CHUK.item) < cost) return no(`${josa(ITEMS[CHUK.item].name, '이')} ${cost}켤레 있어야 합니다.`);
  if (!onFootLand(x, z)) return no('그곳까지는 땅이 이어져 있지 않습니다.');
  p.chukAt = world.now;
  removeItem(p.inv, CHUK.item, cost); world.sendInv(p);
  world.sendNear(p, { t: 'chuk', s: 'out', id: p.id, x: r2(p.x), z: r2(p.z) }, p);
  world.teleport(p, x, z, isNum(msg.r) ? msg.r : undefined);
  p.graceUntil = Math.max(p.graceUntil || 0, world.now + CHUK.grace);
  world.sendNear(p, { t: 'chuk', s: 'in', id: p.id, x: r2(x), z: r2(z) }, p);
  world.send(p, { t: 'chuk', s: 'ok', n: cost });
  world.savePlayer(p);
}
