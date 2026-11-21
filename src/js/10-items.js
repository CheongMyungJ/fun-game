// ===== 장비: 생성, 능력치 계산, 강화 =====

function enhMult(e) {
  // 강화 1당 +10%, +5/+10/+15 에서 추가 도약
  return 1 + 0.1 * e + (e >= 5 ? 0.1 : 0) + (e >= 10 ? 0.2 : 0) + (e >= 15 ? 0.4 : 0);
}
function tierName(ilvl) { return TIERS[Math.min(TIERS.length - 1, Math.floor((ilvl - 1) / 5))]; }
function itemBase(it) { return BASES[it.slot].find(b => b.id === it.base); }
function itemName(it) { return (it.enh ? '+' + it.enh + ' ' : '') + tierName(it.ilvl) + ' ' + itemBase(it).name; }
function itemStat(it, k) { return (it.b[k] || 0) * enhMult(it.enh); }

// bonus: 0 일반 몬스터, 1 정예·상자, 2 보스(희귀 이상 확정)
function rollRarity(floor, bonus, luckPct) {
  const d = Math.min(floor, 60);
  const w = [60 - d * 0.5, 27 + d * 0.2, 10 + d * 0.18, 2.6 + d * 0.09, 0.4 + d * 0.03];
  if (bonus === 1) { w[0] *= 0.5; w[2] *= 1.6; w[3] *= 1.8; w[4] *= 1.8; }
  if (bonus === 2) { w[0] = 0; w[1] = 0; w[3] *= 2.5; w[4] *= 3; }
  const lk = 1 + (luckPct || 0) / 100;
  w[2] *= lk; w[3] *= lk; w[4] *= lk;
  let x = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < 5; i++) { x -= w[i]; if (x <= 0) return i; }
  return 0;
}

function makeItem(floor, rar, slot, baseId) {
  slot = slot || pick(SLOTS);
  const base = baseId ? BASES[slot].find(b => b.id === baseId) : pick(BASES[slot]);
  const ilvl = Math.max(1, floor);
  const s = scaleF(ilvl) * RARITY[rar].mult * (0.94 + rnd() * 0.12);
  const it = { id: S.uid++, slot, base: base.id, rar, ilvl, enh: 0, fail: 0, b: {}, o: {} };
  for (const k of ['atk', 'def', 'hp']) if (base[k]) it.b[k] = r1(base[k] * s);
  const keys = Object.keys(OPTS).filter(k => !(base.imp && base.imp[k]));
  for (let i = 0; i < RARITY[rar].opts; i++) {
    const k = keys.splice(ri(0, keys.length - 1), 1)[0], d = OPTS[k];
    it.o[k] = r1(d.min + (d.max - d.min) * rnd());
  }
  return it;
}

// 영웅의 최종 능력치. eq 를 넘기면 그 장비 구성으로 계산(비교용)
function heroStats(eq) {
  eq = eq || S.equip;
  const h = S.hero;
  let atk = 6 + 0.6 * h.lvl, def = 2 + 0.3 * h.lvl, hp = 60 + 6 * h.lvl;
  const o = { atkP: 0, defP: 0, hpP: 0, crit: 5, critDmg: 50, dodge: 0, leech: 0, onKill: 0, goldP: 0, xpP: 0, luck: 0 };
  for (const sl of SLOTS) {
    const it = eq[sl];
    if (!it) continue;
    const m = enhMult(it.enh);
    atk += (it.b.atk || 0) * m; def += (it.b.def || 0) * m; hp += (it.b.hp || 0) * m;
    const imp = itemBase(it).imp;
    if (imp) for (const k in imp) o[k] += imp[k];
    for (const k in it.o) o[k] += it.o[k];
  }
  atk *= 1 + (h.str * 1 + o.atkP) / 100;
  hp *= 1 + (h.vit * 1.2 + o.hpP) / 100;
  def *= 1 + (h.vit * 0.5 + o.defP) / 100;
  return {
    atk, def, maxHp: Math.round(hp),
    crit: Math.min(75, o.crit + h.agi * 0.25),
    critMult: 1 + o.critDmg / 100,
    dodge: Math.min(50, o.dodge + h.agi * 0.12),
    leech: o.leech, onKill: o.onKill, goldP: o.goldP, xpP: o.xpP, luck: o.luck,
  };
}

// 전투력: 장비 비교와 층 난이도 가늠에 쓰는 하나의 숫자
function power(st) {
  const off = st.atk * (1 + st.crit / 100 * (st.critMult - 1));
  return Math.round(off * 3 + st.def * 2 + st.maxHp / (1 - st.dodge / 100) * 0.5);
}
function powerDelta(it) {
  const eq = Object.assign({}, S.equip);
  eq[it.slot] = it;
  return power(heroStats(eq)) - power(heroStats());
}
// 그 층에서 무리 없이 싸울 수 있는 전투력(자동 플레이 시뮬레이션으로 맞춘 값)
function recPower(floor) { return Math.round(100 * monScale(floor)); }

function findItem(id) {
  id = +id;
  for (const sl of SLOTS) if (S.equip[sl] && S.equip[sl].id === id) return S.equip[sl];
  return S.inv.find(i => i.id === id) || null;
}
function isEquipped(it) { return S.equip[it.slot] === it; }

function sellValue(it) { return Math.round(5 * scaleF(it.ilvl) * RARITY[it.rar].sell * (1 + 0.25 * it.enh)); }
function stoneValue(it) { return RARITY[it.rar].stones + it.enh; }

// ----- 강화 -----
function enhGold(ilvl, e) { return 8 * scaleF(ilvl) * Math.pow(e + 1, 1.7); }
function enhCost(it) { return { gold: Math.round(enhGold(it.ilvl, it.enh)), stones: ENH_STONES[it.enh] }; }
function enhChance(it) { return Math.min(100, ENH_RATE[it.enh] + it.fail * ENH_PITY); }

function enhance(id) {
  const it = findItem(id);
  if (!it || it.enh >= ENH_MAX) return null;
  const c = enhCost(it);
  if (S.gold < c.gold || S.stones < c.stones) return { err: true };
  S.gold -= c.gold; S.stones -= c.stones;
  const ok = rnd() * 100 < enhChance(it);
  if (ok) {
    it.enh++; it.fail = 0; S.st.enhOk++;
    S.st.maxEnh = Math.max(S.st.maxEnh, it.enh);
  } else {
    it.fail++; S.st.enhFail++;
  }
  checkAch();
  return { ok, it };
}

// 계승: 강화 수치를 같은 부위의 다른 장비와 맞바꾼다.
// 비용은 받는 장비를 그 수치까지 직접 강화할 때 드는 골드의 절반(강화석·실패 없음)
function transferCost(from, to) {
  let g = 0;
  for (let e = to.enh; e < from.enh; e++) g += enhGold(to.ilvl, e);
  return Math.round(g * 0.5);
}
function transfer(fromId, toId) {
  const a = findItem(fromId), b = findItem(toId);
  if (!a || !b || a === b || a.slot !== b.slot || a.enh <= b.enh) return null;
  const cost = transferCost(a, b);
  if (S.gold < cost) return { err: true };
  S.gold -= cost;
  const t = a.enh; a.enh = b.enh; b.enh = t;
  a.fail = 0; b.fail = 0;
  checkAch();
  return { ok: true, it: b };
}

// ----- 가방 -----
function potionCap() { return 5 + S.up.potion; }
function bagCap() { return 24 + 6 * S.up.bag; }

function equipItem(id) {
  const it = findItem(id);
  if (!it || isEquipped(it)) return false;
  const i = S.inv.indexOf(it), old = S.equip[it.slot];
  S.inv.splice(i, 1);
  if (old) S.inv.push(old);
  S.equip[it.slot] = it;
  clampHp();
  checkAch();
  return true;
}
function clampHp() { const st = heroStats(); if (S.hero.hp > st.maxHp) S.hero.hp = st.maxHp; }

function sellItem(id) {
  const it = findItem(id);
  if (!it || isEquipped(it) || it.lock) return 0;
  S.inv.splice(S.inv.indexOf(it), 1);
  const g = sellValue(it);
  addGold(g);
  return g;
}
function dismantleItem(id) {
  const it = findItem(id);
  if (!it || isEquipped(it) || it.lock) return 0;
  S.inv.splice(S.inv.indexOf(it), 1);
  const n = stoneValue(it);
  S.stones += n;
  return n;
}
// 등급 maxRar 이하, 잠기지 않고 강화하지 않은 장비를 한꺼번에 정리
function bulk(mode, maxRar) {
  const ids = S.inv.filter(i => i.rar <= maxRar && !i.lock && !i.enh).map(i => i.id);
  let total = 0;
  for (const id of ids) total += mode === 'sell' ? sellItem(id) : dismantleItem(id);
  return { n: ids.length, total };
}
