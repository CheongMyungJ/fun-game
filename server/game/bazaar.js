// 장터: 물건을 올려 두면 접속해 있지 않아도 팔린다. 무역품 시세(economy.js 의 market)와는 다른 것이다.
//
// 물건과 돈이 늘거나 사라지지 않게 하는 차례
//   1. 메모리에서 물건이나 돈을 먼저 뺀다(그 사이에 기다리는 일이 없어 두 번 쓸 수 없다)
//   2. '뺀 상태의 캐릭터 저장'과 '장터·우편 표 바꾸기'를 트랜잭션 하나로 한다(db/saves.js 의 extra)
//   3. 할 수 없는 일이었으면(이미 팔림 등) 모두 없던 일이 되고, 뺐던 것을 메모리에 돌려준 뒤 다시 저장한다
// 서버가 2 가 끝나기 전에 꺼지면 처음 그대로이고, 끝난 뒤에 꺼지면 우편함에 남아 있다.
import { BAZAAR, BAZAAR_CATS, BAZAAR_SORTS, bazaarCat, searchItems } from '../../shared/bazaar.js';
import { ITEMS } from '../../shared/items.js';
import { gearName } from '../../shared/gear.js';
import { josa } from '../../shared/josa.js';
import { inTown } from '../../shared/world.js';
import { putMail, putSale, takeSale } from '../db/together.js';
import { addItem, removeFromSlot } from './inventory.js';
import { later, refuse, tooFast } from './later.js';
import { mailArrived, newOp, takeMails } from './mail.js';
import { isInt } from './util.js';

const SWEEP_MS = 30000;
const nameOf = (id, inst, n) => { const s = ITEMS[id] ? gearName({ ...inst, id }) : '물건'; return n > 1 ? `${s} ${n}개` : s; };
const BACK = { mine: (id, inst, n) => `${nameOf(id, inst, n)} 거둔 물건`, late: (id, inst, n) => `${nameOf(id, inst, n)} 팔리지 않은 물건` };

const SELL_WORDS = { full: `장터에는 ${BAZAAR.slots}가지까지 올릴 수 있습니다.` };
const BUY_WORDS = {
  gone: '이미 팔렸거나 거두어 간 물건입니다.', mine: '내가 올린 물건입니다.', price: '값이 달라졌습니다. 다시 확인해 주세요.',
  few: (e) => `남은 것이 ${e.left}개뿐입니다.`,
};

// ---------------------------------------------------------------- 보기
export function handleMkList(world, p, msg) {
  if (tooFast(world, p, 'mkList', 30)) return;
  const cat = BAZAAR_CATS.some((c) => c.id === msg.cat) ? msg.cat : '';
  const sort = BAZAAR_SORTS.some((s) => s.id === msg.sort) ? msg.sort : 'low';
  const page = isInt(msg.page, 0, 200) ? msg.page : 0;
  const q = typeof msg.q === 'string' ? msg.q.trim().slice(0, 20) : '';
  later(world, p, '장터 보기', async () => {
    const { list, more } = await world.db.sales({ cat, items: q ? searchItems(q) : null, sort, page });
    world.send(p, { t: 'mk', s: 'list', cat, sort, page, q, more: more ? 1 : 0, list: list.map((r) => ({ ...sale(r), by: r.seller, ...(r.sellerId === p.charId ? { my: 1 } : null) })) });
  });
}
const sale = (r) => ({ id: r.id, it: { ...r.inst, id: r.item, n: r.n }, price: r.price, until: r.until });

async function sendMine(world, p) {
  const list = await world.db.mySales(p.charId);
  world.send(p, { t: 'mk', s: 'mine', list: list.map(sale) });
}
export function handleMkMine(world, p) {
  if (tooFast(world, p, 'mkMine')) return;
  later(world, p, '내 물건 보기', async () => {
    if (world.now >= world.sweepAt - SWEEP_MS + 2000) await sweep(world);
    await sendMine(world, p);
  });
}
// 같은 물건의 가장 싼 값(얼마에 올릴지 참고하라고)
export function handleMkLow(world, p, msg) {
  if (typeof msg.item !== 'string' || !bazaarCat(msg.item) || tooFast(world, p, 'mkLow', 30)) return;
  const r = isInt(msg.r, 0, 4) ? msg.r : 0;
  later(world, p, '장터 값 보기', async () => { world.send(p, { t: 'mk', s: 'low', item: msg.item, r, price: await world.db.lowPrice(msg.item, r) }); });
}

// ---------------------------------------------------------------- 올리기
// { slot, item: 그 칸의 물건 id(가방이 그사이 바뀌었는지 본다), n, price: 한 개 값 }
export function handleMkSell(world, p, msg) {
  if (!isInt(msg.slot, 0, p.inv.length - 1) || tooFast(world, p, 'mkSell', 40)) return;
  const it = p.inv[msg.slot];
  if (!it || it.id !== msg.item) return;
  const cat = bazaarCat(it.id), n = it.n === undefined ? 1 : msg.n;
  if (!cat) return world.sys(p, '장터에 올릴 수 없는 물건입니다.', 'warn');
  if (!isInt(n, 1, it.n || 1)) return;
  if (!isInt(msg.price, 1, BAZAAR.priceMax)) return world.sys(p, '값을 다시 적어 주세요.', 'warn');
  const { id, n: _n, ...inst } = it;
  removeFromSlot(p.inv, msg.slot, n);
  world.sendInv(p);
  world.savePlayer(p, {
    op: newOp('sell'), kind: 'sell', run: (t) => putSale(t, { id: p.charId, name: p.name }, { cat, item: id, inst, n, price: msg.price }),
    done: () => {
      world.sys(p, `${josa(nameOf(id, inst, n), '을')} 장터에 올렸습니다.`, 'good');
      if (!p.gone) sendMine(world, p).catch((e) => world.fail('내 물건 보기', e));
    },
    fail: (e) => { giveBack(world, p, { ...inst, id, n }); refuse(world, p, e, SELL_WORDS); },
  });
}
// 올리지 못한 물건을 돌려준다. 그사이 가방이 가득 찼으면 우편함으로
function giveBack(world, p, it) {
  const left = addItem(p.inv, it.id, it.n, it);
  if (left > 0) {
    const back = { ...it, n: left };
    world.savePlayer(p, { op: newOp('back'), kind: 'back', run: async (t) => ({ mail: await putMail(t, p.charId, { kind: 'back', title: `${nameOf(it.id, it, left)} 올리지 못한 물건`, items: [back] }) }), done: (r) => mailArrived(world, p.charId, r.mail, '가방이 가득 차서 우편함에 넣어 두었습니다.') });
  } else world.savePlayer(p);
  if (!p.gone) world.sendInv(p);
}

// ---------------------------------------------------------------- 사기
// { id, n, price: 화면에서 본 한 개 값 }. 마을 안에서만
export function handleMkBuy(world, p, msg) {
  if (!isInt(msg.id, 1, 1e15) || !isInt(msg.n, 1, 9999) || !isInt(msg.price, 1, BAZAAR.priceMax)) return;
  const no = (t) => { if (t) world.sys(p, t, 'warn'); world.send(p, { t: 'mk', s: 'miss', id: msg.id }); };      // 답을 주어야 화면의 단추가 풀린다
  if (tooFast(world, p, 'mkBuy')) return no('');
  if (p.dead || p.grid || !inTown(p.x, p.z)) return no('장터 물건은 마을 안에서만 살 수 있습니다.');
  const total = msg.n * msg.price;
  if (p.gold < total) return no('엽전이 모자랍니다.');
  p.gold -= total;
  world.sendGold(p);
  world.savePlayer(p, {
    op: newOp('buy'), kind: 'buy', run: (t) => takeSale(t, { id: p.charId }, { id: msg.id, n: msg.n, price: msg.price }, nameOf, world.db.rowLock),
    done: (r) => {
      world.metrics.trades = (world.metrics.trades || 0) + 1;
      mailArrived(world, r.seller, r.paid, `장터에 올린 ${josa(nameOf(r.item, r.got.items[0], r.n), '이')} 팔렸습니다. 우편함에 엽전이 와 있습니다.`);
      const s = world.byChar.get(r.seller);
      if (s) sendMine(world, s).catch((e) => world.fail('내 물건 보기', e));
      if (p.gone) return;
      mailArrived(world, p.charId, r.got);
      world.send(p, { t: 'mk', s: 'bought', id: r.id, n: r.n });
      if (!takeMails(world, p, [r.got])) world.sys(p, '가방이 가득 차서 산 물건을 우편함에 두었습니다.', 'warn');
    },
    fail: (e) => {
      p.gold += total;
      world.savePlayer(p);
      if (p.gone) return;
      world.sendGold(p);
      refuse(world, p, e, BUY_WORDS);
      world.send(p, { t: 'mk', s: 'miss', id: msg.id, left: e.left || 0 });
    },
  });
}

// ---------------------------------------------------------------- 거두기
export function handleMkCancel(world, p, msg) {
  if (!isInt(msg.id, 1, 1e15) || tooFast(world, p, 'mkCancel')) return;
  later(world, p, '장터에서 거두기', async () => {
    const m = await world.db.cancelSale(p.charId, msg.id, BACK.mine);
    if (m) {
      mailArrived(world, p.charId, m);
      if (takeMails(world, p, [m])) world.sys(p, '물건을 거두었습니다.', 'good');
      else world.sys(p, '가방이 가득 차서 거둔 물건을 우편함에 두었습니다.', 'warn');
    } else world.sys(p, '이미 팔렸거나 거둔 물건입니다. 우편함을 확인해 보세요.', 'warn');
    await sendMine(world, p);
  });
}

// 때가 지난 물건 돌려보내기
async function sweep(world) {
  world.sweepAt = world.now + SWEEP_MS;
  for (const { charId, mail } of await world.db.expireSales(BACK.late)) mailArrived(world, charId, mail, '장터에서 팔리지 않은 물건이 우편함으로 돌아왔습니다.');
}
export function updateBazaar(world, now) {
  if (now < world.sweepAt || !world.people) return;   // 아무도 없으면 DB 를 건드리지 않는다
  sweep(world).catch((e) => world.fail('장터 정리', e));
}
