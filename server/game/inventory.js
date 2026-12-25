// 인벤토리 조작 도우미. 칸 형식: null | { id, n } | { id, r, e, f?, o?, u?, q? }(옵션은 gear.js)
import { ITEMS } from '../../shared/items.js';
import { cleanOptions, rollOptions } from '../../shared/gear.js';
import { maxEnhance } from '../../shared/formulas.js';
import { INV_SIZE, EQUIP_SLOTS } from '../../shared/constants.js';

export function emptyInv(size = INV_SIZE) {
  return new Array(size).fill(null);
}

export function isEquipInst(it) {
  return !!it && ITEMS[it.id]?.type === 'equip';
}

function cleanSlot(it) {
  if (!it || typeof it !== 'object') return null;
  const def = ITEMS[it.id];
  if (!def) return null;
  if (def.type === 'equip') {
    const out = { id: def.id, r: def.relic ? 4 : Math.min(4, Math.max(0, it.r | 0)), e: Math.min(maxEnhance(def.id), Math.max(0, it.e | 0)) };
    if (it.f > 0) out.f = it.f | 0;
    const opt = cleanOptions({ ...it, r: out.r }, def);
    return opt ? Object.assign(out, opt) : rollOptions(out);      // 옵션이 생기기 전에 얻은 장비에는 새로 붙여 준다
  }
  const n = it.n | 0;
  return n > 0 ? { id: def.id, n: Math.min(n, def.stack) } : null;
}

// 저장된 데이터를 안전한 형태로 정리
export function sanitizeInv(raw, size = INV_SIZE) {
  const inv = emptyInv(size);
  if (Array.isArray(raw)) for (let i = 0; i < size && i < raw.length; i++) inv[i] = cleanSlot(raw[i]);
  return inv;
}

// 정리: 흩어진 같은 물건을 합치고, 쓰는 것 · 장비 · 옷 · 재료 · 물고기 · 무역품 차례로 앞에서부터 채운다
const KINDS = ['consum', 'equip', 'costume', 'stone', 'mat', 'fish', 'trade'], ORDER = new Map(Object.keys(ITEMS).map((id, i) => [id, i]));
const rank = (it) => { const d = ITEMS[it.id]; return [KINDS.indexOf(d.type), ...(d.type === 'equip' ? [EQUIP_SLOTS.indexOf(d.slot), -d.tier, -it.r, -it.e] : []), ORDER.get(it.id)]; };
export function sortInv(inv) {
  const sum = new Map(), one = [];
  for (const it of inv) if (it) { if (it.n === undefined) one.push(it); else sum.set(it.id, (sum.get(it.id) || 0) + it.n); }
  for (const [id, n] of sum) for (let k = n; k > 0; k -= ITEMS[id].stack) one.push({ id, n: Math.min(k, ITEMS[id].stack) });
  const list = one.map((it) => [rank(it), it]).sort(([a], [b]) => { for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) return (a[i] ?? 0) - (b[i] ?? 0); return 0; });
  return list.map(([, it]) => it).concat(emptyInv(inv.length - list.length));
}
export function sanitizeEq(raw) {
  const eq = {};
  for (const s of EQUIP_SLOTS) {
    const it = cleanSlot(raw?.[s]);
    eq[s] = it && ITEMS[it.id].type === 'equip' && ITEMS[it.id].slot === s ? it : null;
  }
  return eq;
}

export function countItem(inv, id) {
  let n = 0;
  for (const it of inv) if (it && it.id === id) n += it.n || 1;
  return n;
}

export function freeSlots(inv) {
  let n = 0;
  for (const it of inv) if (!it) n++;
  return n;
}

// 아이템을 넣고, 못 넣은 개수를 돌려준다. 장비는 inst({ r, e, f?, o?, u?, q? })를 복사해 칸마다 하나씩. 등급이 있는데 옵션이 없으면 붙인다
export function addItem(inv, id, n = 1, inst = null) {
  const def = ITEMS[id];
  if (!def || n <= 0) return n;
  if (def.type === 'equip') {
    for (let i = 0; i < inv.length && n > 0; i++) {
      if (inv[i]) continue;
      const it = { id, r: inst?.r || 0, e: inst?.e || 0 };
      if (inst?.f) it.f = inst.f;
      if (inst?.o) { it.o = inst.o.map((x) => [...x]); if (inst.u) it.u = inst.u; if (inst.q) it.q = inst.q; } else if (it.r) rollOptions(it);
      inv[i] = it; n--;
    }
    return n;
  }
  for (let i = 0; i < inv.length && n > 0; i++) {
    const it = inv[i];
    if (it && it.id === id && it.n < def.stack) {
      const k = Math.min(n, def.stack - it.n);
      it.n += k; n -= k;
    }
  }
  for (let i = 0; i < inv.length && n > 0; i++) {
    if (!inv[i]) {
      const k = Math.min(n, def.stack);
      inv[i] = { id, n: k }; n -= k;
    }
  }
  return n;
}

// 쌓이는 아이템을 id 기준으로 n 개 제거. 부족하면 아무것도 하지 않고 false.
export function removeItem(inv, id, n) {
  if (countItem(inv, id) < n) return false;
  for (let i = inv.length - 1; i >= 0 && n > 0; i--) {
    const it = inv[i];
    if (!it || it.id !== id) continue;
    const k = Math.min(n, it.n || 1);
    n -= k;
    if (it.n === undefined || it.n - k <= 0) inv[i] = null; else it.n -= k;
  }
  return true;
}

// 칸에서 n 개 제거(장비는 통째로). 실제 제거한 개수
export function removeFromSlot(inv, slot, n) {
  const it = inv[slot];
  if (!it) return 0;
  if (it.n === undefined) { inv[slot] = null; return 1; }
  const k = Math.min(n, it.n);
  it.n -= k;
  if (it.n <= 0) inv[slot] = null;
  return k;
}

export function cloneInv(inv) {
  return inv.map((it) => (it ? { ...it } : null));
}

// list: [{ id, n, r? }] 가 모두 들어가는지 (복사본에 넣어 본다)
export function canAddAll(inv, list) {
  const copy = cloneInv(inv);
  for (const it of list) if (addItem(copy, it.id, it.n, it) > 0) return false;
  return true;
}
