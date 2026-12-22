// 우편함: 장터에서 판 돈, 산 물건, 되돌아온 물건이 여기로 온다. 접속해 있지 않아도 남는다.
// 꺼내기는 우편을 지우는 일과 캐릭터 저장이 한 묶음이라, 서버가 언제 꺼져도 두 번 받거나 잃지 않는다.
import crypto from 'node:crypto';
import { ITEMS } from '../../shared/items.js';
import { takeMail } from '../db/together.js';
import { addItem, canAddAll } from './inventory.js';
import { tooFast } from './later.js';
import { isInt } from './util.js';

const PAGE = 60;   // 한 번에 읽어 두는 수. 비우면 다음 것을 읽는다
export const newOp = (kind) => `${kind}:${crypto.randomUUID()}`;

function sendList(world, p) {
  const list = [...p.mail.values()].sort((a, b) => b.id - a.id).map(({ id, kind, title, gold, items, at }) => ({ id, kind, title, gold, items, at }));
  world.send(p, { t: 'mail', list, ...(p.mailMore ? { more: 1 } : null) });
}
async function load(world, p) {
  const rows = await world.db.mails(p.charId, PAGE);
  if (p.gone) return;
  for (const m of rows) if (!p.mailGot.has(m.id)) p.mail.set(m.id, m);
  p.mailMore = rows.length >= PAGE;
  sendList(world, p);
}
export const mailJoin = (world, p) => { load(world, p).catch((e) => world.fail('우편 읽기', e)); };

// DB 에 이미 넣은 우편을 받는 사람 화면에 알린다. 접속해 있지 않으면 다음에 들어올 때 읽는다
export function mailArrived(world, charId, mail, say = '') {
  const p = world.byChar.get(charId);
  if (!p) return;
  if (!p.mailGot.has(mail.id)) { p.mail.set(mail.id, mail); sendList(world, p); }
  if (say) world.sys(p, say, 'good');
}

// 우편 보내기. mail: { kind, title, gold?, items?: [{ id, n, r?, … }] }. 접속해 있지 않은 사람에게도 간다
export async function sendMail(world, charId, mail, say = '우편이 왔습니다. 우편함을 열어 보세요.') {
  const m = await world.db.addMail(charId, mail);
  mailArrived(world, charId, m, say);
  return m;
}

// 받을 수 있는 것을 가방에 넣는다. 가방에 다 들어가지 않는 우편은 남겨 둔다. 받은 우편 수를 돌려준다
export function takeMails(world, p, list) {
  if (p.gone) return 0;
  const got = [], ids = [];
  let gold = 0;
  for (const m of list) {
    if (!p.mail.has(m.id) || p.mailGot.has(m.id)) continue;
    const items = m.items.filter((it) => ITEMS[it.id]);   // 없어진 물건은 건너뛴다
    if (!canAddAll(p.inv, items)) continue;
    for (const it of items) { addItem(p.inv, it.id, it.n, it); got.push(it.r !== undefined ? { id: it.id, n: it.n, r: it.r, u: it.u } : { id: it.id, n: it.n }); }
    gold += m.gold;
    ids.push(m.id);
    p.mail.delete(m.id); p.mailGot.add(m.id);
  }
  if (!ids.length) return 0;
  p.gold += gold;
  world.savePlayer(p, {
    op: newOp('mail'), kind: 'mail', run: (t) => takeMail(t, p.charId, ids),
    done: () => { if (p.mailMore && !p.gone && !p.mail.size) mailJoin(world, p); },
    // 우편이 이미 없다 = 메모리가 DB 와 어긋났다. 받은 것을 없던 일로 하고 DB 에 적힌 대로 다시 시작하게 한다
    fail: () => { p.noSave = true; if (!p.gone) world.kick(p, '우편함이 어긋나 다시 접속합니다.', 'busy'); return 'drop'; },
  });
  world.send(p, { t: 'loot', items: got, gold, xp: 0 });
  if (gold) world.sendGold(p);
  if (got.length) world.sendInv(p);
  sendList(world, p);
  return ids.length;
}

// { id } 하나만, 없으면 모두
export function handleMailTake(world, p, msg) {
  if (tooFast(world, p, 'mail', 30)) return;
  const one = isInt(msg.id, 1, 1e15) ? p.mail.get(msg.id) : null;
  if (msg.id !== undefined && !one) return;
  const list = one ? [one] : [...p.mail.values()].sort((a, b) => a.id - b.id);
  if (!list.length) return;
  const n = takeMails(world, p, list);
  if (n < list.length) world.sys(p, n ? '가방이 가득 차서 일부는 우편함에 남겨 두었습니다.' : '가방에 빈칸이 모자랍니다.', 'warn');
}
