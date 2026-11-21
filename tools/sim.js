#!/usr/bin/env node
// 자동 플레이 봇으로 밸런스를 확인한다: node tools/sim.js [원정 횟수] [반복]
// 화면 없이 게임 규칙(00~30 파일)만 불러와 돌린다.
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'src', 'js');
const code = ['00-data.js', '10-items.js', '20-dungeon.js', '30-game.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const G = new Function(code + `
return { newState, get S() { return S; }, heroStats, power, recPower, startRun, startFloors, planAuto, actMove, actWait, useSkill, skillReady,
  usePotion, useScroll, descend, endRun, adjacent, visibleFoes, bossAlive, objAt, equipItem, powerDelta, enhance, enhCost, enhChance, buy, SHOP,
  allocStat, bulk, potionCap, bagCap, sellItem, dismantleItem, claimAch, ACH, SLOTS, Bus, itemName, RARITY, ENH_MAX };`)();

const RUNS = +process.argv[2] || 60, REPS = +process.argv[3] || 5;

function town(S) {
  // 업적 보상
  for (const a of G.ACH) if (S.ach[a.id] === 1) G.claimAch(a.id);
  // 더 좋은 장비 장착
  for (let again = true; again;) {
    again = false;
    for (const it of S.inv.slice()) if (G.powerDelta(it) > 0) { G.equipItem(it.id); again = true; break; }
  }
  // 능력치: 힘 2, 체력 1 비율
  while (S.hero.pts > 0) G.allocStat(S.hero.str <= S.hero.vit * 2 ? 'str' : 'vit');
  // 남는 장비: 일반은 분해, 고급 이상은 절반 판매
  for (const it of S.inv.slice()) { if (it.rar === 0 || S.stones < 6) G.dismantleItem(it.id); else G.sellItem(it.id); }
  // 포션 먼저
  G.buy('potion', 99);
  if (S.hero.scrolls < 1) G.buy('scroll', 1);
  // 강화: 무기 → 갑옷 → 나머지 순으로 가장 낮은 것부터, 포션 값은 남기고
  for (let n = 0; n < 200; n++) {
    const list = G.SLOTS.map(sl => S.equip[sl]).filter(it => it && it.enh < G.ENH_MAX)
      .sort((a, b) => (a.enh - (a.slot === 'weapon' ? 1.5 : 0)) - (b.enh - (b.slot === 'weapon' ? 1.5 : 0)));
    const it = list.find(i => { const c = G.enhCost(i); return c.gold <= S.gold && c.stones <= S.stones; });
    if (!it) break;
    G.enhance(it.id);
  }
  if (S.gold > G.SHOP.upPotion.price() * 2) G.buy('upPotion', 1);
}

function pickStart(S) {
  const fl = G.startFloors(), pw = G.power(G.heroStats());
  let f = 1;
  for (const x of fl) if (pw >= G.recPower(x) * 0.9) f = x;
  return f;
}

function runOnce(S, stat) {
  G.startRun(pickStart(S));
  let guard = 0;
  while (S.run && guard++ < 20000) {
    const r = S.run, st = G.heroStats(), hp = S.hero.hp / st.maxHp;
    const adj = G.adjacent(false), adj8 = G.adjacent(true);
    const boss = r.mons.find(m => m.boss && m.charge);
    if (hp < 0.4 && S.hero.potions > 0) { G.usePotion(); continue; }
    if (hp < 0.25 && S.hero.potions === 0 && S.hero.scrolls > 0 && G.visibleFoes().length) { G.useScroll(); stat.scroll++; continue; }
    if (boss && G.skillReady('guard')) { G.useSkill('guard'); continue; }
    if (adj.length) {
      if (hp < 0.7 && G.skillReady('drain')) { G.useSkill('drain'); continue; }
      if (G.skillReady('smash')) { G.useSkill('smash'); continue; }
    }
    if (adj8.length >= 2 && G.skillReady('whirl')) { G.useSkill('whirl'); continue; }
    const o = G.objAt(r.px, r.py);
    const p = G.planAuto();
    if (p.kind === 'fight' || p.kind === 'move') { if (!G.actMove(p.dx, p.dy)) G.actWait(); continue; }
    if (p.kind === 'stairs' || (o && o.t === 'stairs' && !G.bossAlive())) {
      // 내려갈지 돌아갈지: 체력과 포션이 넉넉하면 계속
      if (hp + S.hero.potions * 0.4 >= 1.0) G.descend(); else G.endRun('return');
      continue;
    }
    G.actWait();
  }
  if (S.run) { G.endRun('return'); stat.stuck++; }
}

const rows = [];
for (let rep = 0; rep < REPS; rep++) {
  const S = G.newState();
  const stat = { scroll: 0, stuck: 0 };
  const marks = {};
  for (let i = 1; i <= RUNS; i++) {
    town(S);
    const t0 = S.st.turns, pw = G.power(G.heroStats());
    runOnce(S, stat);
    if (rep === 0 && (i <= 16 || i % 10 === 0)) console.log(`   원정 ${i}: ${S.last.start}→${S.last.floor}층 ${S.last.reason === 'death' ? '사망(' + S.last.killer + ')' : '귀환'} ${S.st.turns - t0}턴 Lv${S.hero.lvl} 전투력 ${pw} 권장 ${G.recPower(S.last.start)} 골드+${S.last.gold}`);
    for (const f of [5, 10, 15, 20, 25, 30, 40]) if (S.maxFloor >= f && !marks[f]) marks[f] = { run: i, turns: S.st.turns, lvl: S.hero.lvl };
  }
  town(S);
  const st = G.heroStats();
  rows.push({ S, stat, marks, st });
  const eq = G.SLOTS.map(sl => { const it = S.equip[sl]; return it ? `${G.RARITY[it.rar].name[0]}${it.ilvl}+${it.enh}` : '-'; }).join(' ');
  console.log(`#${rep + 1} 최고 ${S.maxFloor}층 Lv.${S.hero.lvl} 전투력 ${G.power(st)} (권장 ${G.recPower(S.maxFloor)}) 사망 ${S.st.deaths}/${S.st.runs} 턴 ${S.st.turns} 처치 ${S.st.kills} 골드 ${S.gold} 강화석 ${S.stones} 강화 ${S.st.enhOk}성공/${S.st.enhFail}실패 [${eq}] 귀환서 ${stat.scroll} 막힘 ${stat.stuck}`);
  console.log('   도달: ' + Object.entries(marks).map(([f, m]) => `${f}층 ${m.run}번째 원정·${m.turns}턴·Lv${m.lvl}`).join(' | '));
}
