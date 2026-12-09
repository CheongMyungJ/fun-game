#!/usr/bin/env node
/* 밸런스 점검용 헤드리스 시뮬레이터.
 *   node tools/balance.js [판 수=300] [bot=smart|naive|wall|oracle] [--verbose]
 * smart : 웨이브마다 길을 보고 재배치·구매·강화를 하는 휴리스틱 봇
 * naive : 고정 진형에 무작위로 구매·강화하는 봇 (획일 전략이 통하는지 확인용)
 * wall  : 고정 진형 + smart의 구매 방식
 * oracle: smart의 구매 방식 + 여러 배치를 미리 시뮬레이션해 가장 덜 새는 배치를 고르는 탐색 (배치 실력의 상한선)
 * ball  : 길이 겹치는 길목 하나에 탱커를 앞세우고 나머지를 뒤에 뭉쳐 세우는 봇 (한 길목 방어가 얼마나 통하는지 확인용)
 * camp  : 적 진입로 바로 앞에 광역 딜러(회전베기 검사 + 마법사)를 겹쳐 세우는 봇 (사람이 찾아낸 "진입로 몰아 잡기"가 얼마나 통하는지 확인용)
 *         WANT=mage,sword,...  사고 싶은 직업 순서,  SPEC=sword:berserker,...  전직,  AWK=sword:execute,...  각성 을 바꿔 가며 직업·선택지의 값어치를 잰다
 *         DEEP=2.5 이면 진입로에서 그만큼(칸) 안쪽에 진을 친다
 * TALLY=1 이면 직업별로 투자한 골드 대비 입힌 피해를 출력한다 (주술사는 저주로 늘어난 피해를 따로 센다) */
'use strict';
const path = require('path');
for (const f of ['data', 'nav', 'sim', 'run']) require(path.join('..', 'js', f + '.js'));
const RD = globalThis.RD;

const N = parseInt(process.argv[2] || '300', 10);
const BOT = process.argv[3] || 'smart';
const VERBOSE = process.argv.includes('--verbose');
// 환경 변수로 조정값 덮어쓰기: HP=0.8 ATK=0.9 BOUNTY=1.5 node tools/balance.js
if (process.env.HP) RD.TUNE.monsterHp = +process.env.HP;
if (process.env.ATK) RD.TUNE.monsterAtk = +process.env.ATK;
if (process.env.BOSS) { const v = process.env.BOSS.split(',').map(Number); RD.BOSS_WAVES.forEach((w, i) => { if (v[i] != null) RD.TUNE.boss[w].hp = v[i]; }); } // BOSS=10,20,30웨이브 보스 체력 배율
if (process.env.LB) RD.TUNE.lateBudget = +process.env.LB; // LB=3막 웨이브당 예산 증가량
if (process.env.CAP) RD.TUNE.maxCap = +process.env.CAP; // CAP=지휘력 상한
const SEED0 = +(process.env.SEED0 || 1000);           // SEED0=첫 판의 시드 (같은 설정을 다른 판들로 다시 재 볼 때)
if (process.env.LV) { const [a, b] = process.env.LV.split(',').map(Number); RD.TUNE.lvHp[5] = a; RD.TUNE.lvHp[6] = b; RD.TUNE.lvAtk[5] = a * 0.95; RD.TUNE.lvAtk[6] = b * 0.945; } // LV=6레벨,7레벨 체력 배율
if (process.env.BOUNTY) RD.TUNE.bounty = +process.env.BOUNTY;
if (process.env.WHP) RD.TUNE.waveHp = +process.env.WHP;
if (process.env.WATK) RD.TUNE.waveAtk = +process.env.WATK;
if (process.env.GATE) RD.TUNE.gateHp = +process.env.GATE;
if (process.env.LANE) RD.TUNE.lane = +process.env.LANE; // LANE=적이 길을 따라 퍼지는 폭(칸)
if (process.env.AFX) RD.DIFFS.hell.affixFrom = +process.env.AFX; // AFX=지옥 난이도에서 변이가 하나씩 더 붙기 시작하는 웨이브
if (process.env.DHP) { const [a, b, c] = process.env.DHP.split(',').map(Number); for (const k of Object.keys(RD.DIFFS)) Object.assign(RD.DIFFS[k], { hp: a, atk: b, count: c }); } // DHP=체력,공격,수 배율을 직접 지정
if (process.env.WB) { const [a, b, c] = process.env.WB.split(',').map(Number); RD.TUNE.waveBudget = (w) => a + b * w + c * w * w; } // WB=a,b,c
if (process.env.CB) { const [a, b] = process.env.CB.split(',').map(Number); RD.TUNE.clearBonus = (w) => a + b * w; }         // CB=a,b
if (process.env.BUDGET) { const f = RD.TUNE.waveBudget, k = +process.env.BUDGET; RD.TUNE.waveBudget = (w) => f(w) * k; }
const NOSKILL = !!process.env.NOSKILL; // 지휘관 스킬을 쓰지 않는 봇
const NODODGE = !!process.env.NODODGE; // 예고 공격을 피하지 않는 봇
const NOHELL = !!process.env.NOHELL;   // 지옥 난이도의 장치(업화의 땅·부상)에 대응하지 않는 봇
const TRAPS = !!process.env.TRAPS;     // 함정을 사서 까는 봇
const FUNNEL = !!process.env.FUNNEL;   // 바리케이드로 길을 한곳에 모으는 봇(ball 전용)
const TALLY = !!process.env.TALLY;     // 직업별 피해 집계
if (process.env.GOLD) { const v = process.env.GOLD.split(',').map(Number); RD.TUNE.gold.hp = [v[0], v[1]]; if (v[2] != null) RD.TUNE.gold.bounty = [v[2], v[3]]; } // GOLD=1차,2차 황금 몬스터 체력 배율[,1차,2차 골드 배율]
if (process.env.GOLDHP) { const v = process.env.GOLDHP.split(',').map(Number); ['goldgob', 'goldboar', 'goldking'].forEach((t, i) => { if (v[i]) RD.MONSTERS[t].hp = v[i]; }); } // GOLDHP=황금 고블린,황금 멧돼지,보물 고블린의 기본 체력
if (process.env.NOBONUS) RD.BONUS_AFTER.length = 0; // 황금 사냥 없이 (있을 때와 견줄 때)
const hunts = [];                      // 황금 사냥 차수별 결과
if (process.env.AURAMAX) RD.TUNE.auraMax = +process.env.AURAMAX;   // AURAMAX=음유시인 노래를 듣는 아군 수 (99면 상한 없음)
if (process.env.HEALMAX) RD.TUNE.healAllMax = +process.env.HEALMAX; // HEALMAX=대사제가 한 번에 치유하는 수
const tally = {};
const prog = []; // 웨이브별 진행 상황(도달한 판의 평균)
const types = {}, legWave = {}; // 몬스터별 누출률, 군단×웨이브별 성벽 피해
let enrages = 0, battles = 0, battleTime = 0;

/* 봇이 고르는 각성 (직업마다 무난한 쪽 하나) */
const BOT_AWK = { sword: 'execute', guard: 'unyielding', archer: 'deadeye', mage: 'overload', priest: 'revive', lancer: 'sunder', bard: 'anthem', engineer: 'rapid', hexer: 'deephex' };
/* 강화할 때 넘길 선택: 3레벨이 될 때는 전직(spec), 6레벨이 될 때는 각성 */
const choiceFor = (u, spec) => (u.lv === RD.SPEC_LV - 1 ? spec : u.lv === RD.AWAKEN_LV - 1 ? BOT_AWK[u.cls] : null);
const FRONT = { guard: 3, sword: 2, lancer: 1 };
const isFront = (u) => FRONT[u.cls] > 0;
const isBlocker = (u) => u.cls === 'guard' || u.cls === 'sword';

function routeThreat(run) {
  const th = run.next.routes.map(() => 0);
  for (const g of run.next.groups) {
    const d = RD.MONSTERS[g.type];
    th[g.route] += (d.cost || 25) * g.n * (g.elite ? 4 : 1) + (g.boss ? 60 : 0);
  }
  return th;
}
/* 지옥 난이도 대응: 불타는 자리(업화의 땅)에는 유닛을 세우지 않고, 부상당한 유닛은 돈이 되는 대로 치료하고 나머지는 쉬게 한다 */
function inFire(run, x, y) {
  if (NOHELL || !run.next.fires) return false;
  return run.next.fires.some((f) => Math.hypot(f.x - x, f.y - y) < f.r + 0.15);
}
const fit = (run) => run.units.filter((u) => NOHELL || !RD.isHurt(run, u)); // 이번 전투에 내보낼 수 있는 유닛
function botTreat(run) {
  if (NOHELL) return;
  const hurt = run.units.filter((u) => RD.isHurt(run, u)).sort((a, b) => power(b) - power(a));
  for (const u of hurt) if (run.gold >= RD.treatCost(run, u)) RD.treat(run, u);
}
/* 봇은 유닛을 겹쳐 놓지 않는다: 놓을 수 있는 자리이면서 다른 유닛과 MIN_GAP 이상 떨어진 곳 */
function spaced(run, x, y, self) {
  if (!RD.canPlaceAt(run, x, y).ok || inFire(run, x, y)) return false;
  return run.units.every((o) => o === self || o.x == null || Math.hypot(o.x - x, o.y - y) >= RD.MIN_GAP);
}

/* 길(꺾은선)을 0.3칸 간격의 점열로 */
function dense(rt) {
  if (rt._d) return rt._d;
  const out = [];
  for (let k = 0; k < rt.pts.length - 1; k++) {
    const a = rt.pts[k], b = rt.pts[k + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3));
    for (let i = 0; i < n; i++) out.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  }
  out.push(rt.pts[rt.pts.length - 1]);
  rt._d = out;
  return out;
}
function distToRoute(x, y, rt) {
  let bd = Infinity;
  for (const p of dense(rt)) { const dd = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y); if (dd < bd) bd = dd; }
  return Math.sqrt(bd);
}
function power(u) { return RD.CLASSES[u.cls].cost * [1, 1.7, 2.6, 3.8, 5.4, 7.4, 9.8][u.lv - 1]; }
/* 배치 후보 지점: 걸을 수 있는 지형 위 0.5칸 간격 */
function candidates(run) {
  const out = [];
  for (let y = 1.25; y < RD.ROWS - 0.3; y += 0.5) for (let x = 0.25; x < RD.COLS; x += 0.5) {
    if (x < 0.3 || x > RD.COLS - 0.3 || RD.nav.blockedAt(run.map, x, y) || inFire(run, x, y)) continue;
    out.push({ x, y });
  }
  return out;
}

function arrange(run) {
  const cap = RD.capOf(run);
  const routes = run.next.routes, th = routeThreat(run);
  const ground = routes.map((r, i) => i).filter((i) => !routes[i].air && th[i] > 0);
  for (const u of run.units) { u.x = null; u.y = null; u.bench = null; }
  const field = fit(run).sort((a, b) => power(b) - power(a)).slice(0, cap);
  const cells = candidates(run);
  for (const cell of cells) {
    cell.dist = routes.map((rt) => distToRoute(cell.x, cell.y, rt));
    cell.near = Infinity;
    for (const i of ground) cell.near = Math.min(cell.near, cell.dist[i]);
    const t = RD.nav.terrainAt(run.map, cell.x, cell.y);
    cell.tile = t.spot || (t.high ? 'high' : null);
  }
  const placed = [];
  const free = (cell) => placed.every((o) => Math.hypot(o.x - cell.x, o.y - cell.y) >= RD.MIN_GAP);
  const put = (u, cell) => { u.x = cell.x; u.y = cell.y; placed.push({ u, x: cell.x, y: cell.y }); };
  const best = (score) => { let bc = null, bs = -Infinity; for (const cell of cells) { if (!free(cell)) continue; const sc = score(cell); if (sc > bs) { bs = sc; bc = cell; } } return bc; };
  const blockers = [];

  // 1) 길마다 저지 유닛 하나씩(위협 큰 길부터), 남는 저지 유닛은 위협 대비 전력이 부족한 길에
  const assigned = routes.map(() => 0);
  const sturdy = (u) => (FRONT[u.cls] ? FRONT[u.cls] * 100 + power(u) : power(u) * 0.1);
  const pool = field.slice().sort((a, b) => sturdy(b) - sturdy(a));
  const onRoute = (u, ri) => {
    const cell = best((cell) => {
      if (cell.dist[ri] > 0.45) return -1e9;
      let sc = -Math.abs(cell.y - RD.ROWS * 0.6) * 2;
      for (const i of ground) if (i !== ri && cell.dist[i] < 0.9) sc += th[i] * 0.4; // 길이 합쳐지는 길목
      for (const o of blockers) if (Math.hypot(o.x - cell.x, o.y - cell.y) < 1.2) sc -= 6;
      return sc;
    });
    if (cell) { put(u, cell); blockers.push({ x: cell.x, y: cell.y, p: power(u) }); assigned[ri] += power(u); }
  };
  const byThreat = ground.slice().sort((a, b) => th[b] - th[a]);
  for (const ri of byThreat) {
    if (blockers.some((o) => distToRoute(o.x, o.y, routes[ri]) < 0.6)) continue; // 이미 이 길을 막는 유닛이 있다
    const u = pool.find((x) => x.x == null);
    if (u) onRoute(u, ri);
  }
  for (const u of pool.filter((x) => x.x == null && isBlocker(x))) {
    if (!ground.length) break;
    let ri = ground[0], worst = -1;
    for (const i of ground) { const need = th[i] / (40 + assigned[i]); if (need > worst) { worst = need; ri = i; } }
    onRoute(u, ri);
  }
  const nearBlock = (cell, R) => { let n = 0; for (const o of blockers) if (Math.hypot(o.x - cell.x, o.y - cell.y) <= R) n += o.p; return n; };
  const cover = (cell, range, air) => {
    let sc = 0;
    routes.forEach((rt, i) => {
      if (th[i] <= 0 || (rt.air && !air)) return;
      for (const p of dense(rt)) {
        if (p[1] < 0 || p[1] > RD.ROWS) continue;
        if ((p[0] - cell.x) * (p[0] - cell.x) + (p[1] - cell.y) * (p[1] - cell.y) > range * range) continue;
        let wgt = 1;
        for (const o of blockers) if (Math.hypot(o.x - p[0], o.y - p[1]) < 1.0) wgt = 3;
        sc += th[i] * wgt;
      }
    });
    return sc;
  };
  const safe = (cell) => (cell.near < 0.9 ? -1e6 : 0);
  for (const u of field) {
    if (u.x != null) continue;
    const C = RD.CLASSES[u.cls];
    let cell = null;
    if (u.cls === 'lancer') cell = best((cell) => (cell.near > 1.1 ? -1e6 : 0) + nearBlock(cell, 1.6) + cover(cell, 1.6, false) * 0.02);
    else if (u.cls === 'archer' || u.cls === 'mage') cell = best((cell) => safe(cell) + cover(cell, C.range + (cell.tile === 'high' ? 0.7 : 0), u.cls === 'archer') * (cell.tile === 'high' ? 1.15 : 1) * (cell.tile === 'well' ? 1.25 : 1));
    else if (u.cls === 'priest') cell = best((cell) => safe(cell) + nearBlock(cell, 1.8));
    else if (u.cls === 'bard') cell = best((cell) => { let n = 0; for (const o of placed) if (Math.hypot(o.x - cell.x, o.y - cell.y) <= 1.6) n++; return safe(cell) + n * 10 + cover(cell, 2.2, true) * 0.001; });
    else cell = best((cell) => -cell.near * 5);
    if (cell) put(u, cell);
  }
  let bi = 0;
  for (const u of run.units) if (u.x == null) u.bench = bi < RD.BENCH ? bi++ : null;
  for (const u of run.units.slice()) if (u.x == null && u.bench == null) RD.sell(run, u);
}

function specFor(run, u) {
  const L = run.legion;
  const m = {
    sword: L === 'horde' ? 'blademaster' : 'berserker',
    guard: 'taunt',
    archer: L === 'iron' ? 'sniper' : 'volley',
    mage: L === 'beasts' ? 'cryo' : 'pyro',
    priest: 'bishop',
    lancer: L === 'beasts' ? 'dragoon' : 'phalanx',
    bard: 'warsong',
    engineer: L === 'horde' || L === 'undead' ? 'mortar' : 'battery',
    hexer: L === 'iron' ? 'enfeeble' : 'plague',
  };
  return Math.random() < 0.8 && m[u.cls] ? m[u.cls] : RD.CLASSES[u.cls].specs[Math.floor(Math.random() * 2)];
}

function shopSmart(run) {
  let guardN = 0;
  for (let iter = 0; iter < 30; iter++) {
    const cap = RD.capOf(run);
    const n = run.units.length;
    const fronts = run.units.filter(isFront).length;
    const lanesNext = run.next.routes.filter((rt) => !rt.air).length;
    const counts = {};
    for (const u of run.units) counts[u.cls] = (counts[u.cls] || 0) + 1;
    // 구매 점수
    let best = -1, bestScore = 0;
    run.shop.offers.forEach((o, i) => {
      if (o.sold) return;
      const cost = RD.offerCost(run, o);
      if (cost > run.gold) return;
      let s = 0;
      if (o.kind === 'relic') s = 6;
      else if (n < cap + 1 && RD.freeBench(run) >= 0) {
        const c = o.cls;
        if (FRONT[c] && fronts < Math.min(lanesNext + 1, cap)) s = 10 + FRONT[c];
        else if (c === 'archer' || c === 'mage') s = 7 - (counts[c] || 0);
        else if (c === 'priest') s = n >= 3 && !counts.priest ? 8 : 1;
        else if (c === 'bard') s = n >= 5 && !counts.bard ? 6 : 0.5;
        else if (c === 'lancer') s = 5 - (counts[c] || 0);
        else s = 4 - (counts[c] || 0);
        if (o.lv === 2) s += 1.5;
        if (run.legion === 'beasts' && (c === 'archer' || c === 'mage')) s += 2;
        if ((run.legion === 'undead' || run.legion === 'iron') && c === 'mage') s += 2;
      }
      if (s > bestScore) { bestScore = s; best = i; }
    });
    // 강화 후보
    let upU = null, upCost = Infinity;
    for (const u of run.units) {
      const c = RD.upgradeCost(run, u);
      if (c != null && c <= run.gold && c < upCost) { upU = u; upCost = c; }
    }
    const capCost = RD.capCost(run);
    // 성벽이 꽤 깎였으면 수리부터 (웨이브마다 한 번)
    if (!run.repaired && run.gateHp <= run.gateMax - RD.repairAmount(run) && run.gateHp <= run.gateMax * 0.75 && run.gold >= RD.TUNE.repairCost) { RD.repair(run); continue; }
    if (best >= 0 && bestScore >= 4) { RD.buy(run, best); continue; }
    if (n > cap && capCost != null && capCost <= run.gold) { RD.buyCap(run); continue; }
    if (upU && (n >= cap || run.gold >= upCost + 40)) { RD.upgrade(run, upU, choiceFor(upU, specFor(run, upU))); continue; }
    if (best >= 0 && bestScore > 0 && n < cap) { RD.buy(run, best); continue; }

    if (run.gold >= 150 && RD.rerollCost(run) <= 20 && guardN++ < 3) { RD.reroll(run); continue; }
    break;
  }
}

/* 뭉치기 봇의 구매: 도발 기사를 앞세우고 창병·마법사·궁수를 뒤에 세우는 편성을 노린다.
 * 탱커부터 전직시키고, 원하는 직업이 없으면 새로고침한다. */
const BALL_WANT = process.env.BWANT ? process.env.BWANT.split(',') : ['guard', 'mage', 'lancer', 'archer', 'guard', 'mage', 'lancer', 'archer', 'priest', 'mage']; // BWANT=hexer,mage,bard,...  뭉치기 봇이 사 모을 직업 순서
const BALL_SPEC = { guard: 'taunt', lancer: 'phalanx', mage: 'pyro', archer: 'volley', priest: 'bishop', sword: 'blademaster', bard: 'warsong', engineer: 'mortar', hexer: 'plague' };
function shopBall(run) {
  let rerolls = 0;
  for (let iter = 0; iter < 40; iter++) {
    const cap = RD.capOf(run), n = run.units.length;
    const counts = {};
    for (const u of run.units) counts[u.cls] = (counts[u.cls] || 0) + 1;
    const want = {};
    for (const c of BALL_WANT.slice(0, Math.min(BALL_WANT.length, cap + 1))) want[c] = (want[c] || 0) + 1;
    if (!run.repaired && run.gateHp <= run.gateMax - RD.repairAmount(run) && run.gateHp <= run.gateMax * 0.75 && run.gold >= RD.TUNE.repairCost) { RD.repair(run); continue; }
    // 탱커가 전직 전이면 그것부터
    const tank = run.units.filter((u) => u.cls === 'guard' && u.lv < 3 && BALL_WANT.indexOf('guard') >= 0).sort((a, b) => b.lv - a.lv)[0];
    if (tank && n >= 3) { const c = RD.upgradeCost(run, tank); if (c <= run.gold) { RD.upgrade(run, tank, choiceFor(tank, 'taunt')); continue; } }
    let best = -1, bs = 0;
    run.shop.offers.forEach((o, i) => {
      if (o.sold || RD.offerCost(run, o) > run.gold) return;
      let sc = 0;
      if (o.kind === 'relic') sc = run.gold >= RD.offerCost(run, o) + 80 ? 3 : 0;
      else if (o.kind === 'skill') sc = run.gold >= RD.offerCost(run, o) + 60 ? 4 : 0;
      else if (n < cap + 1 && RD.freeBench(run) >= 0) sc = (want[o.cls] || 0) > (counts[o.cls] || 0) ? 10 + (o.cls === 'guard' ? 2 : 0) + (o.lv === 2 ? 1 : 0) : n < 3 ? 2 : 0;
      if (sc > bs) { bs = sc; best = i; }
    });
    if (best >= 0) { RD.buy(run, best); continue; }
    if (n > cap && RD.capCost(run) != null && RD.capCost(run) <= run.gold) { RD.buyCap(run); continue; }
    if (n >= cap && n < 10 && RD.capCost(run) != null && RD.capCost(run) + 60 <= run.gold) { RD.buyCap(run); continue; }
    if (n < cap && rerolls < 2 && run.gold >= RD.rerollCost(run) + 60) { rerolls++; RD.reroll(run); continue; }
    let upU = null, upCost = Infinity;
    for (const u of run.units) { const c = RD.upgradeCost(run, u); if (c != null && c <= run.gold && c < upCost) { upU = u; upCost = c; } }
    if (upU) { RD.upgrade(run, upU, choiceFor(upU, BALL_SPEC[upU.cls] || RD.CLASSES[upU.cls].specs[0])); continue; }
    break;
  }
}
/* 바리케이드는 3·5·7·9웨이브에 하나씩만 산다(유닛 살 돈을 다 쓰지 않게) */
function buyBarrs(run) { if (run.wave >= 3 && run.wave % 2 === 1 && RD.barrCost(run) != null && run.gold >= RD.barrCost(run) && RD.barrOwned(run) < (run.wave - 1) / 2) RD.buyBarricade(run); }

function shopNaive(run) {
  for (let iter = 0; iter < 10; iter++) {
    const opts = [];
    run.shop.offers.forEach((o, i) => { if (!o.sold && RD.offerCost(run, o) <= run.gold && (o.kind === 'relic' || RD.freeBench(run) >= 0)) opts.push(() => RD.buy(run, i)); });
    for (const u of run.units) { const c = RD.upgradeCost(run, u); if (c != null && c <= run.gold) opts.push(() => RD.upgrade(run, u, choiceFor(u, RD.CLASSES[u.cls].specs[Math.floor(Math.random() * 2)]))); }
    const cc = RD.capCost(run);
    if (cc != null && cc <= run.gold && run.units.length > RD.capOf(run)) opts.push(() => RD.buyCap(run));
    if (!opts.length) break;
    opts[Math.floor(Math.random() * opts.length)]();
  }
}

/* 길 몰기(FUNNEL=1): 바리케이드를 사서, 모든 길이 한 지점을 지나도록 하나씩 가장 효과 큰 자리에 놓는다.
 * 적이 부수고 지나가게 되는 자리(우회가 너무 긴 자리)는 고르지 않는다. */
function convergence(run) {
  const routes = run.next.routes;
  for (const rt of routes) rt._d = null;
  if (routes.some((rt) => rt.breach)) return { sc: -1 };
  const th = routeThreat(run);
  const ground = routes.map((r, i) => i).filter((i) => !routes[i].air && !routes[i].tunnel && th[i] > 0).sort((a, b) => th[b] - th[a]);
  if (!ground.length) return { sc: 0 };
  let best = 0;
  for (const p of dense(routes[ground[0]])) {
    if (p[1] < 2.5 || p[1] > RD.ROWS - 2.6) continue;
    let cov = 0;
    for (const i of ground) if (distToRoute(p[0], p[1], routes[i]) < 0.7) cov += th[i];
    if (cov > best) best = cov;
  }
  return { sc: best / ground.reduce((a, i) => a + th[i], 0) };
}
function botFunnel(run) {
  for (const o of run.barricades.slice()) RD.pickupBarricade(run, o);
  let cur = convergence(run).sc;
  while (run.barrStock > 0 && cur < 0.999) {
    const near = [];
    for (let y = 1.5; y <= RD.ROWS - 1.5; y += 0.5) for (let x = 0.5; x <= RD.COLS - 0.5; x += 0.5) {
      if (run.next.routes.some((rt) => !rt.air && distToRoute(x, y, rt) < 0.9)) near.push([x, y]);
    }
    let bp = null, bs = cur + 0.02;
    for (const [x, y] of near) {
      if (!RD.placeBarricade(run, x, y).ok) continue;
      const sc = convergence(run).sc;
      RD.pickupBarricade(run, run.barricades[run.barricades.length - 1]);
      if (sc > bs) { bs = sc; bp = [x, y]; }
    }
    if (!bp) break;
    RD.placeBarricade(run, bp[0], bp[1]);
    cur = bs;
  }
  for (const rt of run.next.routes) rt._d = null;
  funnelStat.n++; funnelStat.sum += Math.max(0, cur);
}
const funnelStat = { n: 0, sum: 0 };

/* 뭉치기 봇(ball): 모든 길이 겹치는 길목 하나에 탱커를 앞세우고 창병·원거리·지원을 그 뒤에 겹겹이 세운다.
 * 사람이 흔히 쓰는 "한 길목 방어"를 흉내 낸다. 이 봇이 쉽게 이기면 그 전략이 지나치게 강하다는 뜻이다. */
function arrangeBall(run) {
  const cap = RD.capOf(run);
  const routes = run.next.routes, th = routeThreat(run);
  const ground = routes.map((r, i) => i).filter((i) => !routes[i].air && !routes[i].tunnel && th[i] > 0).sort((a, b) => th[b] - th[a]);
  for (const u of run.units) { u.x = null; u.y = null; u.bench = null; }
  const order = { guard: 0, sword: 1, lancer: 2, mage: 3, archer: 4, engineer: 4, hexer: 4, priest: 5, bard: 6 };
  const field = fit(run).sort((a, b) => power(b) - power(a)).slice(0, cap).sort((a, b) => order[a.cls] - order[b.cls] || power(b) - power(a));
  if (!ground.length) { arrange(run); return; }
  const pts = dense(routes[ground[0]]);
  let bk = -1, bs = -1;
  for (let k = 3; k < pts.length - 3; k++) { // 가장 많은 적이 지나는 지점, 같으면 성문에서 먼 쪽
    const p = pts[k];
    if (p[1] < 2.5 || p[1] > RD.ROWS - 2.6) continue;
    let cov = 0;
    for (const i of ground) if (distToRoute(p[0], p[1], routes[i]) < 0.7) cov += th[i];
    const sc = cov * (1 + (RD.ROWS - p[1]) * 0.01);
    if (sc > bs) { bs = sc; bk = k; }
  }
  if (bk < 0) bk = Math.floor(pts.length * 0.6);
  const P = pts[bk], Q = pts[Math.min(pts.length - 1, bk + 3)], A = pts[Math.max(0, bk - 2)];
  let dx = Q[0] - A[0], dy = Q[1] - A[1]; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl; // 적이 나아가는 방향
  const nx = -dy, ny = dx;
  const rows = { // [길 방향으로 물러선 거리, 옆으로 벌린 자리들]
    guard: [[0, [0, 0.7, -0.7, 1.4, -1.4]]], sword: [[0, [0.7, -0.7, 0, 1.4, -1.4]], [0.7, [0.35, -0.35, 1.05, -1.05]]],
    lancer: [[0.75, [0, 0.7, -0.7, 1.4, -1.4]], [1.4, [0.35, -0.35]]],
    mage: [[1.5, [0, 0.7, -0.7, 1.4, -1.4]], [2.2, [0.35, -0.35, 1.05, -1.05]]], archer: [[1.5, [0.7, -0.7, 0, 1.4, -1.4]], [2.2, [0.35, -0.35, 1.05, -1.05]]],
    priest: [[1.1, [0.35, -0.35, 1.05, -1.05]], [2.2, [0, 0.7, -0.7]]], bard: [[1.1, [-0.35, 0.35, -1.05, 1.05]], [2.2, [0, 0.7, -0.7]]],
  };
  rows.engineer = rows.archer; rows.hexer = rows.mage;
  const cands = candidates(run);
  for (const u of field) {
    let done = false;
    for (const [back, lats] of rows[u.cls]) {
      for (const lat of lats) {
        const x = P[0] + dx * back + nx * lat, y = P[1] + dy * back + ny * lat;
        if (spaced(run, x, y, u)) { u.x = x; u.y = y; done = true; break; }
      }
      if (done) break;
    }
    if (!done) { // 자리가 없으면 길목에서 가장 가까운 빈 곳
      let bc = null, bd = Infinity;
      for (const c of cands) { const d = Math.hypot(c.x - P[0] - dx, c.y - P[1] - dy); if (d < bd && spaced(run, c.x, c.y, u)) { bd = d; bc = c; } }
      if (bc) { u.x = bc.x; u.y = bc.y; }
    }
  }
  let bi = 0;
  for (const u of run.units) if (u.x == null) u.bench = bi < RD.BENCH ? bi++ : null;
  for (const u of run.units.slice()) if (u.x == null && u.bench == null) RD.sell(run, u);
}

/* ───────── 진입로 몰아 잡기 봇(camp) ─────────
 * 적이 들어오는 자리 바로 앞에 근접 광역 딜러를 겹쳐 세우고, 그 뒤에 마법사를 겹쳐 세운다.
 * 길마다 위협에 비례해 병력을 나눈다. 땅굴이 뚫리면 그 자리도 진입로로 본다. */
const envMap = (name) => { const o = {}; for (const kv of (process.env[name] || '').split(',')) { const [k, v] = kv.split(':'); if (k && v) o[k] = v; } return o; };
const CAMP_WANT = (process.env.WANT || 'mage,sword,mage,sword,mage,bard,mage,sword,priest,mage,sword,mage').split(',');
const CAMP_SPEC = Object.assign({ sword: 'blademaster', mage: 'pyro', guard: 'taunt', archer: 'volley', priest: 'bishop', lancer: 'phalanx', bard: 'warsong', engineer: 'mortar', hexer: 'plague' }, envMap('SPEC'));
const CAMP_AWK = Object.assign({}, BOT_AWK, { sword: 'bloodlust' }, envMap('AWK'));
const DEEP = +(process.env.DEEP || 0);
function shopCamp(run) {
  let rerolls = 0;
  const choice = (u) => (u.lv === RD.SPEC_LV - 1 ? CAMP_SPEC[u.cls] : u.lv === RD.AWAKEN_LV - 1 ? CAMP_AWK[u.cls] : null);
  for (let iter = 0; iter < 50; iter++) {
    const cap = RD.capOf(run), n = run.units.length;
    const counts = {};
    for (const u of run.units) counts[u.cls] = (counts[u.cls] || 0) + 1;
    const want = {};
    for (const c of CAMP_WANT.slice(0, Math.min(CAMP_WANT.length, cap + 1))) want[c] = (want[c] || 0) + 1;
    if (!run.repaired && run.gateHp <= run.gateMax - RD.repairAmount(run) && run.gateHp <= run.gateMax * 0.75 && run.gold >= RD.TUNE.repairCost) { RD.repair(run); continue; }
    let best = -1, bs = 0;
    run.shop.offers.forEach((o, i) => {
      if (o.sold || RD.offerCost(run, o) > run.gold) return;
      let sc = 0;
      if (o.kind === 'relic') sc = run.gold >= RD.offerCost(run, o) + 80 ? 3 : 0;
      else if (o.kind === 'skill') sc = run.gold >= RD.offerCost(run, o) + 60 ? 4 : 0;
      else if (n < cap + 1 && RD.freeBench(run) >= 0) sc = (want[o.cls] || 0) > (counts[o.cls] || 0) ? 10 + (o.lv === 2 ? 1 : 0) : n < 3 ? 2 : 0;
      if (sc > bs) { bs = sc; best = i; }
    });
    if (best >= 0) { RD.buy(run, best); continue; }
    if (n > cap && RD.capCost(run) != null && RD.capCost(run) <= run.gold) { RD.buyCap(run); continue; }
    if (n >= cap && RD.capCost(run) != null && RD.capCost(run) + 60 <= run.gold) { RD.buyCap(run); continue; }
    if (n < cap && rerolls < 2 && run.gold >= RD.rerollCost(run) + 60) { rerolls++; RD.reroll(run); continue; }
    // 원하지 않는 직업(시작 부대에 섞여 온 것)은 원하는 직업이 자리를 채우면 판다
    const extra = run.units.find((u) => !(want[u.cls] > 0) && n > cap);
    if (extra) { RD.sell(run, extra); continue; }
    let upU = null, upCost = Infinity;
    for (const u of run.units) { const c = RD.upgradeCost(run, u); if (c != null && c <= run.gold && c < upCost && (want[u.cls] > 0 || n <= cap)) { upU = u; upCost = c; } }
    if (upU) { RD.upgrade(run, upU, choice(upU)); continue; }
    break;
  }
}
function arrangeCamp(run) {
  const cap = RD.capOf(run), GAP = 0.3;
  const routes = run.next.routes, th = routeThreat(run);
  const ground = routes.map((r, i) => i).filter((i) => !routes[i].air && th[i] > 0).sort((a, b) => th[b] - th[a]);
  for (const u of run.units) { u.x = null; u.y = null; u.bench = null; }
  const field = fit(run).sort((a, b) => power(b) - power(a)).slice(0, cap);
  if (!ground.length) { arrange(run); return; }
  // 길마다 진을 칠 자리: 배치할 수 있는 첫 지점(진입로 바로 앞)에서 DEEP칸 더 들어간 곳과, 적이 나아가는 방향
  const camps = ground.map((i) => {
    const pts = dense(routes[i]);
    let k = pts.findIndex((p) => p[1] >= RD.FIELD_TOP + 0.25 && p[0] >= 0.5 && p[0] <= RD.COLS - 0.5);
    if (k < 0) k = 0;
    if (!routes[i].tunnel) k = Math.min(pts.length - 4, k + Math.round(DEEP / 0.3));
    const P = pts[k], Q = pts[Math.min(pts.length - 1, k + 4)];
    let dx = Q[0] - P[0], dy = Q[1] - P[1]; const dl = Math.hypot(dx, dy) || 1;
    return { i, P, dx: dx / dl, dy: dy / dl, th: th[i], got: 0 };
  });
  const total = camps.reduce((a, c) => a + c.th, 0);
  const free = (x, y, u) => RD.canPlaceAt(run, x, y).ok && !inFire(run, x, y) && run.units.every((o) => o === u || o.x == null || Math.hypot(o.x - x, o.y - y) >= GAP);
  const cands = candidates(run);
  const lats = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05];
  const put = (u, c, backs) => {
    for (const back of backs) for (const lat of lats) {
      const x = c.P[0] + c.dx * back - c.dy * lat, y = c.P[1] + c.dy * back + c.dx * lat;
      if (free(x, y, u)) { u.x = x; u.y = y; return true; }
    }
    let bc = null, bd = Infinity;
    for (const q of cands) { const d = Math.hypot(q.x - c.P[0], q.y - c.P[1]); if (d < bd && free(q.x, q.y, u)) { bd = d; bc = q; } }
    if (bc) { u.x = bc.x; u.y = bc.y; return true; }
    return false;
  };
  const BACK = { sword: [0, 0.35], guard: [0, 0.35], lancer: [0.5, 0.9], mage: [1.0, 1.4, 1.8], hexer: [1.0, 1.4, 1.8], archer: [1.2, 1.6, 2.0], engineer: [1.2, 1.6, 2.0], priest: [0.8, 1.2], bard: [0.8, 1.2] };
  // 전력이 큰 유닛부터, 위협 대비 전력이 가장 모자란 길에
  for (const u of field) {
    let c = camps[0], worst = -Infinity;
    for (const q of camps) { const need = q.th / total - q.got / Math.max(1, field.reduce((a, v) => a + power(v), 0)); if (need > worst) { worst = need; c = q; } }
    if (put(u, c, BACK[u.cls] || [1.2, 1.6])) c.got += power(u);
  }
  let bi = 0;
  for (const u of run.units) if (u.x == null) u.bench = bi < RD.BENCH ? bi++ : null;
  for (const u of run.units.slice()) if (u.x == null && u.bench == null) RD.sell(run, u);
}

function arrangeNaive(run) {
  // 고정 진형: 성문 앞 가운데부터 채우고 다시는 옮기지 않는다
  const spots = [[3.5, 7.5], [4.5, 7.5], [3.5, 8.5], [4.5, 8.5], [2.5, 7.5], [5.5, 7.5], [2.5, 8.5], [5.5, 8.5], [3.5, 6.5], [4.5, 6.5], [1.5, 7.5], [6.5, 7.5], [1.5, 8.5], [6.5, 8.5]];
  const cands = candidates(run);
  for (const u of run.units) {
    if (u.x != null) continue;
    if (RD.placedCount(run) >= RD.capOf(run)) break;
    for (const s of spots) {
      // 지형에 막혀 있으면 가장 가까운 빈 자리로
      let bc = null, bd = Infinity;
      for (const c of cands) { const d = Math.hypot(c.x - s[0], c.y - s[1]); if (d < bd && d < 0.8 && spaced(run, c.x, c.y, u)) { bd = d; bc = c; } }
      if (bc) { u.x = bc.x; u.y = bc.y; u.bench = null; break; }
    }
  }
}

/* 봇의 함정 사용(TRAPS=1): 유닛을 다 산 뒤 남는 돈으로 함정을 사고, 매 웨이브 위협이 큰 길 위에 다시 깐다.
 * 여러 길이 겹치는 지점을 먼저 고른다. */
function buyTraps(run) { // 3웨이브부터 웨이브마다 하나씩, 유닛보다 먼저 산다
  const order = ['spike', 'keg', 'oil', 'spike', 'keg', 'spike'];
  const type = order[RD.trapsOwned(run) % order.length], c = RD.trapCost(run, type);
  if (c != null && run.gold >= c && run.wave >= 3) RD.buyTrap(run, type);
}
function botTraps(run) {
  for (const o of run.traps.slice()) RD.pickupTrap(run, o);
  const routes = run.next.routes, th = routeThreat(run);
  const ground = routes.map((r, i) => i).filter((i) => !routes[i].air && th[i] > 0).sort((a, b) => th[b] - th[a]);
  if (!ground.length) return;
  const pts = [];
  for (const i of ground) for (const p of dense(routes[i])) {
    if (p[1] < 1.6 || p[1] > RD.ROWS - 0.8) continue;
    let sc = th[i];
    for (const j of ground) if (j !== i && distToRoute(p[0], p[1], routes[j]) < 0.5) sc += th[j];
    pts.push({ x: p[0], y: p[1], sc: sc - Math.abs(p[1] - 5) * 0.5 });
  }
  pts.sort((a, b) => b.sc - a.sc);
  for (const type of ['keg', 'spike', 'oil']) {
    for (const p of pts) {
      if (run.trapStock[type] <= 0) break;
      RD.placeTrap(run, type, p.x, p.y);
    }
  }
}

/* 봇의 예고 공격 회피: 떨어질 자리 안에 서 있는 유닛을 밖으로 뺐다가, 지나가면 제자리로 돌려보낸다.
 * 적을 붙잡고 있는 유닛은 치명적일 때만 피한다(자리를 비우면 적이 풀려나므로). */
function botDodge(b) {
  const run = b.run;
  for (const u of b.units) {
    if (!u.alive) { u._home = null; continue; }
    if (u._home) { // 피해 있는 중: 원래 자리가 안전해지면 돌아간다
      const hm = u._home;
      if (!u.moving && !b.hazards.some((h) => Math.hypot(h.x - hm.x, h.y - hm.y) <= h.r + 0.15)) {
        if (RD.orderMove(b, u, hm.x, hm.y).ok) u._home = null; else u._home = null;
      }
      continue;
    }
    if (u.moving || u._sortie) continue;
    const h = b.hazards.find((z) => Math.hypot(z.x - u.x, z.y - u.y) <= z.r + 0.1);
    if (!h) continue;
    if (u.load > 0 && h.dmg < u.hp * 0.5) continue;
    const left = h.d - h.t, dx = u.x - h.x, dy = u.y - h.y, dd = Math.hypot(dx, dy) || 0.01;
    if (h.r + 0.3 - dd > u.st.move * 1.2 * left) continue; // 어차피 못 빠져나간다
    const base = Math.atan2(dy, dx);
    for (const da of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
      const tx = h.x + Math.cos(base + da) * (h.r + 0.35), ty = h.y + Math.sin(base + da) * (h.r + 0.35);
      if (!spaced(run, tx, ty, u.ref)) continue;
      if (b.hazards.some((z) => z !== h && Math.hypot(z.x - tx, z.y - ty) <= z.r + 0.1)) continue;
      const home = { x: u.px, y: u.py };
      if (RD.orderMove(b, u, tx, ty).ok) { u._home = home; break; }
    }
  }
}
/* 봇의 출격: 멈춰 서서 포격하는 투석기에는 손이 비는 근접 유닛 하나를 보내 부수고, 끝나면 돌아오게 한다 */
function botSortie(b) {
  for (const u of b.units) {
    if (!u._sortie) continue;
    if (!u.alive) { u._sortie = null; continue; }
    if (!u._sortie.alive && !u.moving) { RD.orderMove(b, u, u._sHome.x, u._sHome.y); u._sortie = null; }
  }
  for (const m of b.monsters) {
    if (!m.alive || !m.def.shell || !m.halt || b.units.some((u) => u.alive && u._sortie === m)) continue;
    let best = null, bd = Infinity;
    for (const u of b.units) {
      if (!u.alive || u.moving || u._home || u._sortie || u.st.kind !== 'melee' || u.cls === 'guard') continue;
      const d = Math.hypot(u.x - m.x, u.y - m.y) + (u.load > 0 ? 3 : 0);
      if (d < bd) { bd = d; best = u; }
    }
    if (!best) continue;
    for (const [ox, oy] of [[0, 0.6], [0.6, 0], [-0.6, 0], [0, -0.6], [0.5, 0.5], [-0.5, 0.5]]) {
      const tx = RD.clamp(m.x + ox, 0.4, RD.COLS - 0.4), ty = RD.clamp(m.y + oy, RD.FIELD_TOP, RD.ROWS - 0.4);
      if (!spaced(b.run, tx, ty, best.ref)) continue;
      const home = { x: best.px, y: best.py };
      if (RD.orderMove(b, best, tx, ty).ok) { best._sHome = home; best._sortie = m; }
      break;
    }
  }
}
function botTick(b) {
  if (!NODODGE) botSortie(b);
  if (!NODODGE && b.hazards.length || b.units.some((u) => u._home)) botDodge(b);
  b._n = (b._n || 0) + 1;
  if (!NOSKILL && b._n % 3 === 0) botSkills(b);
}

/* 봇의 지휘관 스킬 사용: 조건이 맞으면 바로 쓴다(아껴 두지 않는다) */
function botSkills(b) {
  const run = b.run;
  const ready = (id) => { const k = run.skills.find((x) => x.id === id); return k && RD.skillUsable(b, k); };
  if (!run.skills.some((k) => RD.skillUsable(b, k))) return;
  const mons = b.monsters.filter((m) => m.alive && m.y > 0.3);
  if (!mons.length) return;
  const units = b.units.filter((u) => u.alive);
  const cluster = (r, air) => {
    let best = null, bn = 0;
    for (const m of mons) {
      if (!air && m.flying) continue;
      let n = 0;
      for (const o of mons) if ((air || !o.flying) && (o.x - m.x) * (o.x - m.x) + (o.y - m.y) * (o.y - m.y) <= r * r) n += o.boss ? 4 : o.elite ? 2 : 1;
      if (n > bn) { bn = n; best = m; }
    }
    return { m: best, n: bn };
  };
  const need = Math.max(4, Math.min(7, Math.round(b.total * 0.3)));
  const late = b.qi >= b.total; // 더 나올 적이 없다
  if (ready('volley')) { const c = cluster(1.5, true); if (c.m && (c.n >= need || (late && c.n >= 3))) RD.castSkill(b, 'volley', c.m.x, c.m.y); }
  if (ready('frost')) { const c = cluster(1.7, false); if (c.m && (c.n >= need || (late && c.n >= 3))) RD.castSkill(b, 'frost', c.m.x, c.m.y + 0.5); }
  if (ready('bolt')) {
    let t = mons.find((m) => m.boss) || mons.find((m) => m.elite);
    if (!t) { const big = mons.slice().sort((a, z) => z.hp - a.hp)[0]; if (big.hp > 200 * b.scaleHp) t = big; }
    if (!t) { const c = cluster(0.85, true); if (c.n >= 3) t = c.m; }
    if (t) RD.castSkill(b, 'bolt', t.x, t.y);
  }
  if (ready('stasis')) {
    const danger = mons.filter((m) => RD.gateDist(b, m) < 2.5).reduce((a, m) => a + Math.min(10, m.gate), 0);
    if (danger >= 3) RD.castSkill(b, 'stasis');
  }
  if (ready('mend') && units.length) { const low = units.filter((u) => u.hp < u.st.maxHp * 0.45).length; if (low >= Math.max(2, units.length * 0.35)) RD.castSkill(b, 'mend'); }
  if (ready('warcry') && (mons.length >= Math.max(6, b.total * 0.4) || mons.some((m) => m.boss))) RD.castSkill(b, 'warcry');
}

/* 탐색형 봇: 이번 웨이브를 여러 배치로 미리 돌려 보고 가장 덜 새는 배치를 고른다 (배치 실력의 상한선 추정용) */
function evalLayout(run) {
  const gold = run.gold, sk = run.skills.map((k) => [k.readyAt, k.usedAt]);
  const pos = run.units.map((u) => [u, u.x, u.y]); // 회피로 자리가 바뀌어도 되돌린다
  const b = RD.createBattle(run, { headless: true });
  let guard = 0;
  while (!b.over && guard++ < 30 * 400) { RD.stepBattle(b, 1 / 30); if (guard % 6 === 0) botTick(b); }
  for (const [u, x, y] of pos) { u.x = x; u.y = y; }
  run.gold = gold; run.skills.forEach((k, i) => { k.readyAt = sk[i][0]; k.usedAt = sk[i][1]; });
  return (run.gateHp - Math.max(0, b.gateHp)) * 100 + (b.gateHp <= 0 ? 1e5 : 0) + b.t * 0.1;
}
const snapshot = (run) => run.units.map((u) => [u, u.x, u.y, u.bench]);
const restore = (snap) => { for (const [u, x, y, bench] of snap) { u.x = x; u.y = y; u.bench = bench; } };
function arrangeOracle(run, iters) {
  arrange(run);
  let best = snapshot(run), bestScore = evalLayout(run);
  const cands = candidates(run);
  for (let i = 0; i < iters && bestScore > 0.1 * 400; i++) {
    const placed = run.units.filter((u) => u.x != null);
    if (!placed.length) break;
    const u = placed[Math.floor(Math.random() * placed.length)];
    if (Math.random() < 0.25 && placed.length > 1) {
      const v = placed[Math.floor(Math.random() * placed.length)];
      if (v !== u) { const x = u.x, y = u.y; u.x = v.x; u.y = v.y; v.x = x; v.y = y; }
    } else {
      for (let k = 0; k < 20; k++) {
        const c = cands[Math.floor(Math.random() * cands.length)];
        if (!spaced(run, c.x, c.y, u)) continue;
        u.x = c.x; u.y = c.y; break;
      }
    }
    const sc = evalLayout(run);
    if (sc < bestScore) { bestScore = sc; best = snapshot(run); } else restore(best);
  }
  restore(best);
}

function playOne(seed) {
  const rng = RD.makeRng(seed);
  const setup = RD.rollSetup(rng);
  if (process.env.DIFF) setup.diff = process.env.DIFF; // DIFF=normal|hard|nightmare|hell
  if (process.env.GUILD) setup.guild = process.env.GUILD === 'none' ? null : process.env.GUILD;          // GUILD=iron|moon|…|none(모든 직업 고용 가능)
  if (process.env.DOCTRINE) setup.doctrine = process.env.DOCTRINE === 'none' ? null : process.env.DOCTRINE; // DOCTRINE=charge|lean|…|none(교리 없음)
  const run = RD.newRun(setup, seed);
  while (!run.over) {
    if (BOT !== 'naive') botTreat(run); // 지옥: 부상자부터 치료한다
    if (TRAPS && BOT !== 'naive') buyTraps(run);
    if (BOT === 'smart') { shopSmart(run); if (TRAPS) botTraps(run); arrange(run); }
    else if (BOT === 'oracle') { shopSmart(run); if (TRAPS) botTraps(run); arrangeOracle(run, +(process.env.ITERS || 40)); }
    else if (BOT === 'camp') { shopCamp(run); arrangeCamp(run); }
    else if (BOT === 'ball') { if (FUNNEL) buyBarrs(run); shopBall(run); if (FUNNEL) botFunnel(run); if (TRAPS) botTraps(run); arrangeBall(run); }
    else if (BOT === 'wall') { shopSmart(run); for (const u of run.units) { u.x = null; u.y = null; u.bench = null; } arrangeNaive(run); let bi = 0; for (const u of run.units) if (u.x == null) u.bench = bi++; }
    else { shopNaive(run); arrangeNaive(run); }
    if (run.next.bonus) { // 황금 사냥: 웨이브 통계에 넣지 않고 따로 센다
      const tier = run.next.bonus - 1, pot = run.next.typeList.reduce((a, e) => a + e.n * RD.monsterStats(run, e.type, { wave: run.wave }).gold, 0);
      const b = RD.runBattleHeadless(run, BOT === 'naive' ? null : botTick);
      if (!b) { run.over = true; break; }
      const res = RD.endBattle(run, b), h = (hunts[tier] = hunts[tier] || { n: 0, kills: 0, total: 0, gold: 0, pot: 0, treasure: 0, t: 0, kinds: {} });
      h.n++; h.kills += b.kills; h.total += b.total; h.gold += b.gold; h.pot += pot; h.t += b.t; if (b.treasure) h.treasure++;
      if (res.hunt.reward) h.kinds[res.hunt.reward.kind] = (h.kinds[res.hunt.reward.kind] || 0) + 1;
      if (VERBOSE) console.log(`  황금 사냥 ${tier + 1}차 t=${b.t.toFixed(0)}s kills=${b.kills}/${b.total} gold=+${b.gold}/${pot} treasure=${res.hunt.reward ? res.hunt.reward.kind + ':' + res.hunt.reward.name : '-'}`);
      continue;
    }
    {
      const placed = run.units.filter((u) => u.x != null), pw = (prog[run.wave] = prog[run.wave] || { n: 0, units: 0, lv: 0, gold: 0, gate: 0, leaks: 0, t: 0 });
      pw.n++; pw.units += placed.length; pw.lv += placed.reduce((a, u) => a + u.lv, 0) / Math.max(1, placed.length); pw.gold += run.stats.earned; pw.gate += run.gateHp;
    }
    const b = RD.runBattleHeadless(run, BOT === 'naive' ? null : botTick, TALLY);
    if (!b) { run.over = true; break; }
    prog[run.wave].leaks += b.gateHp <= 0 ? 0 : run.gateHp - b.gateHp; prog[run.wave].t += b.t;
    for (const q of b.queue) { const k = q.type + (q.elite ? '*' : ''); (types[k] = types[k] || { n: 0, leak: 0, gate: 0 }).n++; }
    for (const k of Object.keys(b.leaked)) { (types[k] = types[k] || { n: 0, leak: 0, gate: 0 }).leak += b.leaked[k]; }
    { const lw = (legWave[run.legion] = legWave[run.legion] || []); const e = (lw[run.wave] = lw[run.wave] || { n: 0, dmg: 0, lose: 0 }); e.n++; e.dmg += Math.min(run.gateHp, run.gateHp - b.gateHp); if (b.gateHp <= 0) e.lose++; }
    battles++; battleTime += b.t; if (b.enraged) enrages++;
    if (TALLY) {
      for (const u of run.units) if (u.x != null) { const e = (tally[u.cls] = tally[u.cls] || { gold: 0, dmg: 0, n: 0 }); e.gold += u.invested; e.n++; }
      for (const k of Object.keys(b.tally || {})) { const e = (tally[k] = tally[k] || { gold: 0, dmg: 0, n: 0 }); e.dmg += b.tally[k]; }
    }
    if (process.env.DEBUG_STALL && b.enraged) {
      const left = {}; for (const m of b.monsters) if (m.alive || true) left[m.type] = (left[m.type] || 0) + (m.alive ? 1 : 0);
      console.log(`STALL w${run.wave} ${run.legion} units=${run.units.filter((u) => u.x != null).map((u) => u.cls[0] + u.lv + (u.spec ? '*' : '') + '@' + u.x + ',' + u.y).join(' ')} wave=${run.next.groups.map((g) => g.type + 'x' + g.n + '@' + g.route).join(' ')} leaks=${b.leaks}`);
    }
    if (process.env.DEBUG_LOSE && b.gateHp <= 0) console.log(`LOSE w${run.wave} ${run.legion} gold=${run.gold} units=${run.units.filter((u) => u.x != null).map((u) => u.cls[0] + u.lv + (u.spec ? '*' : '') + '@' + u.x + ',' + u.y).join(' ')} wave=${run.next.groups.map((g) => g.type + 'x' + g.n + '@' + g.route + (g.elite ? 'E' : '')).join(' ')} affix=${run.next.affixes.join('+') || '-'} leaks=${b.leaks} t=${b.t.toFixed(0)}`);
    const res = RD.endBattle(run, b);
    if (run.pactDue) { // 운명의 룰렛: PACT=1이면 무작위로 받고, 아니면 넘긴다
      if (process.env.PACTID) RD.applyPact(run, process.env.PACTID); // 한 가지 계약만 계속 받는다(계약별 득실 측정)
      else if (process.env.PACT) RD.applyPact(run, RD.pick(Math.random, Object.keys(RD.PACTS))); else RD.declinePact(run);
    }
    if (VERBOSE) console.log(`  w${res.wave} t=${b.t.toFixed(0)}s kills=${b.kills} leaks=${b.leaks} gate=${run.gateHp} gold=${run.gold} units=${run.units.map((u) => u.cls[0] + u.lv).join(',')}`);
  }
  return { run, setup };
}

const agg = { wins: 0, waves: 0, byLegion: {}, bySquad: {}, byMap: {}, byRelic: {}, deathWave: new Array(RD.TOTAL_WAVES + 2).fill(0), gate: 0 };
const bump = (o, k, win, wave) => { o[k] = o[k] || { n: 0, w: 0, wave: 0 }; o[k].n++; o[k].w += win ? 1 : 0; o[k].wave += wave; };
for (let i = 0; i < N; i++) {
  const { run, setup } = playOne(SEED0 + i * 7);
  const reached = run.won ? RD.TOTAL_WAVES + 1 : run.wave;
  if (VERBOSE) console.log(`#${i} ${setup.squad}/${setup.relic}/${setup.map}/${setup.legion} → ${run.won ? 'WIN' : 'lose@' + run.wave}`);
  agg.wins += run.won ? 1 : 0; agg.waves += reached; agg.deathWave[reached]++;
  if (run.won) agg.gate += run.gateHp;
  bump(agg.byLegion, setup.legion, run.won, reached);
  bump(agg.bySquad, setup.squad, run.won, reached);
  bump(agg.byMap, setup.map, run.won, reached);
  bump(agg.byRelic, setup.relic, run.won, reached);
}
const pct = (a, b) => (b ? ((100 * a) / b).toFixed(0) + '%' : '-');
console.log(`bot=${BOT} runs=${N} win=${pct(agg.wins, N)} avgReached=${(agg.waves / N).toFixed(2)} avgGateOnWin=${agg.wins ? (agg.gate / agg.wins).toFixed(1) : '-'}`);
console.log(`평균 전투 시간 ${(battleTime / battles).toFixed(0)}s, 광란 발생 ${pct(enrages, battles)}`);
console.log('패배 웨이브 분포:', agg.deathWave.map((n, w) => (w >= 1 ? `${w > RD.TOTAL_WAVES ? 'WIN' : 'w' + w}:${n}` : '')).filter(Boolean).join(' '));
for (const [label, o] of [['legion', agg.byLegion], ['squad', agg.bySquad], ['map', agg.byMap], ['relic', agg.byRelic]]) {
  console.log(label + ': ' + Object.keys(o).sort().map((k) => `${k} ${pct(o[k].w, o[k].n)}(${(o[k].wave / o[k].n).toFixed(1)})`).join('  '));
}
hunts.forEach((h, i) => { if (h) console.log(`황금 사냥 ${i + 1}차: ${h.n}판 · 처치 ${pct(h.kills, h.total)} · 골드 평균 +${(h.gold / h.n).toFixed(0)} / 최대 ${(h.pot / h.n).toFixed(0)} · 보물 고블린 처치 ${pct(h.treasure, h.n)} (${Object.keys(h.kinds).map((k) => k + ' ' + h.kinds[k]).join(', ') || '-'}) · 평균 ${(h.t / h.n).toFixed(0)}초`); });
if (process.env.BRIEF) { // 웨이브별: 그 웨이브에서 진 비율 / 평균 성벽 피해
  console.log('웨이브별 패배율·성벽피해: ' + prog.map((p, w) => (p ? `${w}:${pct(agg.deathWave[w], p.n)}/${(p.leaks / p.n).toFixed(1)}` : '')).filter(Boolean).join(' '));
}
if (process.env.PROG) {
  console.log('웨이브별 평균 (도달한 판 기준): 판수 / 배치 유닛 / 평균 레벨 / 누적 수입 / 성벽 / 이 웨이브 성벽 피해 / 전투 시간');
  prog.forEach((p, w) => { if (p) console.log(`  w${String(w).padStart(2)} n=${String(p.n).padStart(3)} units=${(p.units / p.n).toFixed(1)} lv=${(p.lv / p.n).toFixed(2)} earned=${(p.gold / p.n).toFixed(0)} gate=${(p.gate / p.n).toFixed(1)} dmg=${(p.leaks / p.n).toFixed(1)} t=${(p.t / p.n).toFixed(0)}s`); });
}
if (process.env.TYPES) {
  console.log('몬스터별 성벽 도달률 (등장 수 대비, 소환·분열 제외한 등장 수 기준):');
  console.log('  ' + Object.keys(types).sort((a, b) => types[b].leak / Math.max(1, types[b].n) - types[a].leak / Math.max(1, types[a].n)).map((k) => `${k} ${pct(types[k].leak, types[k].n)}(${types[k].n})`).join('  '));
  console.log('군단×웨이브: 평균 성벽 피해 / 패배율');
  for (const L of Object.keys(legWave).sort()) console.log('  ' + L.padEnd(7) + legWave[L].map((e, w) => (e ? `${w}:${(e.dmg / e.n).toFixed(1)}/${pct(e.lose, e.n)}` : '')).filter(Boolean).join(' '));
}
if (TALLY) {
  console.log('직업별 (배치된 전투 수 / 전투당 평균 투자 골드 / 투자 골드 1당 피해):');
  const hexAmp = tally.hexAmp ? tally.hexAmp.dmg : 0;
  for (const k of Object.keys(RD.CLASSES)) {
    const e = tally[k]; if (!e || !e.n) continue;
    const extra = k === 'hexer' ? ` (+저주로 늘어난 아군 피해 ${(hexAmp / e.gold).toFixed(2)})` : '';
    console.log(`  ${k.padEnd(9)} n=${String(e.n).padStart(5)} gold=${(e.gold / e.n).toFixed(0).padStart(4)} dmg/gold=${(e.dmg / e.gold).toFixed(2)}${extra}`);
  }
}
if (FUNNEL && funnelStat.n) console.log(`길 몰기: 한 지점을 지나는 적의 비율 평균 ${(100 * funnelStat.sum / funnelStat.n).toFixed(0)}%`);
