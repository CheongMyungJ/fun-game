// 깊이 있는 놀이 통합 테스트: 필살기, 정예와 자세, 우두머리 단계, 단련, 옵션·재련·분해, 궤짝, 돌발 사건, 업적·칭호, 산군의 시련, 말.  `node test/deeper.js`
// 서로 떨어진 곳에서 여러 봇이 동시에 진행한다.
import { weatherAt } from '../shared/weather.js';
import { check, step, api, Bot, sleep, serverErrors, runSuite, join } from './harness.js';
import { COMBAT } from '../shared/constants.js';
import { MONSTERS, ELITE_IDS } from '../shared/monsters.js';
import { ITEMS } from '../shared/items.js';
import { DEED_BY_ID } from '../shared/deeds.js';
import { salvageYield, rerollCost } from '../shared/gear.js';
import { resetCost, PASSIVES } from '../shared/growth.js';
import { generateNodes, onAltar, NPC_BY_ID } from '../shared/world.js';
import { HERDS, HORSE, tameAt, horseSpeed } from '../shared/horses.js';

const find = (b, m, pred) => b.log.slice(Math.max(0, m - (b.base || 0))).find(pred);
const yaw = (b, e) => Math.atan2(e.x - b.me.x, e.z - b.me.z);
async function gear(b, weapon, tier = 5, r = 2) {
  for (const id of [weapon, 'a_head_', 'a_body_', 'a_feet_', 'a_acc_']) { b.cmd(`/give ${id}${tier} 1 ${r}`); await sleep(60); }
  await sleep(150);
  b.inv.forEach((it, i) => { if (it && ITEMS[it.id].type === 'equip') b.send({ t: 'equip', slot: i }); });
  await sleep(250);
}
// 바로 곁에 몬스터를 불러낸다
async function call(b, mid, lv, elite = '') {
  const m = b.mark();
  b.cmd(`/mob ${mid} ${lv} ${elite}`);
  const got = await b.waitFor((g) => g.t === 'enter' && g.e.some((e) => e.k === 'm' && e.m === mid && e.lv === lv), m, 3000, `${mid} 등장`);
  return b.ents.get(got.e.find((e) => e.m === mid && e.lv === lv).id);
}
// 대상 곁으로 붙어 동작 하나를 낸다
async function use(b, e, k, wait) {
  if (Math.hypot(e.x - b.me.x, e.z - b.me.z) > 2.2) await b.tp(e.x + 1.4, e.z);
  b.send({ t: 'cast', k, x: b.me.x, z: b.me.z, r: yaw(b, e) });
  await sleep(wait ?? 420);
}

// ---------------------------------------------------------------- 싸움과 단련
async function fighting(A, B) {
  await step('단련: 점수, 비결, 심신 수련, 되돌리기', async () => {
    let m = A.mark();
    A.send({ t: 'skUp', id: 'sw_dash' });
    await sleep(150);
    check('단련: 1레벨에는 쓸 점수가 없다', !find(A, m, (g) => g.t === 'sk'));
    A.cmd('/lv 8'); await sleep(150);
    A.send({ t: 'skTrait', id: 'sw_dash', v: 1 }); await sleep(120);
    check('비결: 3단이 되기 전에는 고를 수 없다', !find(A, m, (g) => g.t === 'sk'));
    A.send({ t: 'skUp', id: 'sw_dash' }); A.send({ t: 'skUp', id: 'sw_dash' });
    A.send({ t: 'skUp', id: 'mg_fire' }); A.send({ t: 'skUp', id: 'sw_tiger' }); A.send({ t: 'skUp', id: '__proto__' });
    await sleep(200);
    A.send({ t: 'skTrait', id: 'sw_dash', v: 1 }); A.send({ t: 'skTrait', id: 'sw_dash', v: 3 });
    const mhp = A.me.mhp;
    for (let i = 0; i < 2; i++) A.send({ t: 'skUp', id: 'body' });
    await sleep(250);
    const sk = A.log.filter((g) => g.t === 'sk').at(-1).sk;
    check('단련: 배운 기술만, 남의 기술은 안 된다', JSON.stringify(sk) === JSON.stringify({ r: { sw_dash: 3 }, t: { sw_dash: 1 }, p: { body: 2 } }), JSON.stringify(sk));
    check('수련: 능력치에 바로 붙는다', Math.abs(A.me.mhp / mhp - (1 + PASSIVES.body.mods.mhp * 2)) < 0.02, `${mhp} → ${A.me.mhp}`);
    for (let i = 0; i < 9; i++) A.send({ t: 'skUp', id: 'might' });
    await sleep(250);
    check('단련: 점수를 넘겨 쓸 수 없다', A.log.filter((g) => g.t === 'sk').at(-1).sk.p.might === 3);
    m = B.mark();
    await B.tp(A.me.x + 4, A.me.z);
    A.send({ t: 'cast', k: 'sw_dash', x: A.me.x, z: A.me.z, r: 2 });
    check('비결: 쓴 모습이 다른 사람에게도 보인다', (await B.waitFor((g) => g.t === 'cast' && g.id === A.me.id && g.k === 'sw_dash', m, 2000, 'cast')).v === 1);
    A.send({ t: 'skReset' }); await sleep(150);
    check('되돌리기: 엽전이 모자라면 안 된다', A.log.filter((g) => g.t === 'sk').at(-1).sk.r.sw_dash === 3);
    A.cmd('/gold 50000'); await sleep(120);
    const gold = A.me.gold;
    A.send({ t: 'skReset' }); await sleep(200);
    check('되돌리기: 값을 내고 모두 되돌린다', !Object.keys(A.log.filter((g) => g.t === 'sk').at(-1).sk.r).length && gold - A.me.gold === resetCost(8) && Math.abs(A.me.mhp - mhp) <= 1, `${gold} → ${A.me.gold}`);
    A.cmd('/lv 24'); await gear(A, 'w_sword_');
    for (let i = 0; i < 2; i++) A.send({ t: 'skUp', id: 'sw_spin' });
    A.send({ t: 'skUp', id: 'body' }); await sleep(120);
    A.send({ t: 'skTrait', id: 'sw_spin', v: 2 }); await sleep(120);
  });

  await step('필살기와 기세', async () => {
    await A.tp(-140, 160);
    let m = A.mark();
    A.send({ t: 'cast', k: 'sw_ult', x: A.me.x, z: A.me.z, r: 0 });
    check('필살기: 기세가 차기 전에는 거절', (await A.waitFor((g) => g.t === 'castNo', m, 2000, 'castNo')).why === 'rage');
    const boar = await call(A, 'boar', 40);
    m = A.mark();
    A.cmd('/heal');
    await use(A, boar, 'b0'); await use(A, boar, 'b1'); await use(A, boar, 'b2');
    await sleep(500);
    check('기세: 때리면 오른다', (A.me.rage || 0) >= COMBAT.rageBasic, 'rage ' + A.me.rage);
    A.cmd('/heal'); A.cmd('/rage'); await sleep(150);
    m = A.mark();
    await use(A, boar, 'sw_ult', 1500);
    const hits = A.log.slice(m - (A.base || 0)).filter((g) => g.t === 'hit' && g.s === A.me.id && g.k === 'sw_ult');
    check('필살기: 여러 번 때리고 기세를 다 쓴다', hits.length >= 2 && A.me.rage < 60 && !!find(A, m, (g) => g.t === 'me' && g.rage === 0), `${hits.length}번, rage ${A.me.rage}`);
    A.cmd('/kill 40'); A.cmd('/heal'); await sleep(200);
  });

  await step('정예: 이름과 자세 무너뜨리기', async () => {
    const e = await call(A, 'boar', 45, 'sturdy');
    check('정예: 종류와 자세가 함께 온다', e.el === 'sturdy' && ELITE_IDS.includes(e.el), JSON.stringify(e));
    const m = A.mark();
    let broke = null;
    for (let i = 0; i < 26 && !broke; i++) {
      if (i % 3 === 0) A.cmd('/heal');
      if (i === 1) { A.cmd('/rage'); await sleep(60); await use(A, e, 'sw_ult', 1400); } else if (i === 3) await use(A, e, 'sw_tiger', 850); else await use(A, e, 'b' + (i % 3), 380);
      broke = find(A, m, (g) => g.t === 'broke' && g.id === e.id);
    }
    const po = A.log.filter((g) => g.t === 'hit' && g.g === e.id && g.po !== undefined).map((g) => g.po);
    check('자세: 때릴수록 쌓인다', po.length > 2 && Math.max(...po) > 40, po.join(','));
    check('자세: 다 차면 무너져 한동안 꼼짝 못 한다', !!broke && broke.dur === COMBAT.brokenElite && (e.st & 128) > 0, `st ${e.st}`);
    A.cmd('/kill 40'); A.cmd('/heal'); await sleep(200);
  });

  await step('우두머리: 단계와 위험 지대', async () => {
    const b = await call(A, 'dokkaebi_boss', 8);
    const m = A.mark();
    let ph = null;
    for (let i = 0; i < 50 && !ph; i++) {
      if (i % 2 === 0) A.cmd('/heal');
      if (i % 12 === 2) { A.cmd('/rage'); await sleep(50); await use(A, b, 'sw_ult', 1350); } else await use(A, b, 'b' + (i % 3), 330);
      ph = find(A, m, (g) => g.t === 'phase' && g.id === b.id);
    }
    check('우두머리: 체력이 줄면 다음 단계로 넘어간다', ph?.p === 1 && ph.text === MONSTERS.dokkaebi_boss.phases[0].text, `hp ${b.hp}/${b.mhp}`);
    await sleep(700);
    check('우두머리: 졸개를 부른다', [...A.ents.values()].filter((e) => e.m === 'imp' && !e.dead && Math.hypot(e.x - b.x, e.z - b.z) < 25).length >= 2);
    A.cmd('/kill 50'); A.cmd('/heal'); await sleep(250);
    await call(A, 'gangcheori', 20);
    const m2 = A.mark(), t0 = Date.now();
    let haz = null;
    while (!haz && Date.now() - t0 < 14000) { A.cmd('/heal'); await sleep(350); haz = find(A, m2, (x) => x.t === 'haz'); }
    check('위험 지대: 터지기 전에 자리와 시간을 알린다', !!haz && haz.rad > 0 && haz.dur > 0.4 && Math.hypot(haz.x - A.me.x, haz.z - A.me.z) < 40, JSON.stringify(haz));
    A.cmd('/kill 60'); await sleep(200);
    check('우두머리: 처치 업적을 센다', A.log.some((x) => x.t === 'cnt' && x.k === 'boss' && x.v === 2), JSON.stringify(A.log.filter((x) => x.t === 'cnt' && x.k === 'boss')));
  });
}

// ---------------------------------------------------------------- 장비, 궤짝, 돌발 사건, 업적
async function living(C) {
  await step('장비 옵션: 재련과 분해', async () => {
    C.cmd('/lv 20'); C.cmd('/gold 30000');
    for (const s of ['w_bow_4 1 4', 'a_head_3 1 1', 'a_body_2 1 0']) { C.cmd('/give ' + s); await sleep(80); }
    await sleep(150);
    const slot = C.slotOf('w_bow_4'), bow = C.inv[slot];
    check('전설 장비: 옵션 넷과 고유 능력', bow.o.length === 4 && typeof bow.u === 'string', JSON.stringify(bow));
    C.send({ t: 'equip', slot }); await sleep(200);
    const m0 = C.me.mods, sum = bow.o[0];
    check('옵션: 착용하면 능력에 붙는다', C.eq.weapon.id === 'w_bow_4' && Math.abs(m0[sum[0]] - sum[1] / 100) < 0.002, `${sum} ${JSON.stringify(m0)}`);
    C.send({ t: 'reroll', npc: 'smith_beomgol', where: 'eq', slot: 'weapon', i: 0 }); await sleep(150);
    check('재련: 대장장이에게서 멀면 안 된다', C.eq.weapon.q === undefined);
    await C.tpNpc('smith_beomgol');
    let m = C.mark();
    C.send({ t: 'reroll', npc: 'smith_beomgol', where: 'eq', slot: 'weapon', i: 0 });
    check('재련: 기운 조각이 모자라면 안 된다', !!(await C.waitFor((g) => g.t === 'sys' && g.kind === 'warn', m, 2000, '부족 안내')));
    C.cmd('/give essence 200'); await sleep(120);
    const cost = rerollCost(C.eq.weapon), ess = C.count('essence'), gold = C.me.gold, old = JSON.stringify(C.eq.weapon.o);
    m = C.mark();
    C.send({ t: 'reroll', npc: 'smith_beomgol', where: 'eq', slot: 'weapon', i: 2 });
    const rr = await C.waitFor((g) => g.t === 'reroll', m, 2000, 'reroll');
    await sleep(150);
    const now = C.eq.weapon.o, was = JSON.parse(old);
    check('재련: 고른 줄만 바뀌고 값을 치른다', rr.i === 2 && JSON.stringify(now[2]) !== JSON.stringify(was[2]) && [0, 1, 3].every((i) => JSON.stringify(now[i]) === JSON.stringify(was[i])) && ess - C.count('essence') === cost.essence && gold - C.me.gold === cost.gold, JSON.stringify([was, now]));
    C.send({ t: 'reroll', npc: 'smith_beomgol', where: 'eq', slot: 'weapon', i: 9 }); C.send({ t: 'reroll', npc: 'smith_beomgol', where: 'eq', slot: '__proto__', i: 0 });
    const a = C.slotOf('a_head_3'), b = C.slotOf('a_body_2'), junk = C.slotOf('essence');
    C.send({ t: 'salvage', npc: 'smith_beomgol', slots: [a, junk] }); await sleep(150);
    check('분해: 장비가 아닌 것이 섞이면 하지 않는다', C.inv[a]?.id === 'a_head_3');
    const want = [a, b].flatMap((s) => salvageYield(C.inv[s])).reduce((s, y) => s + (y.id === 'essence' ? y.n : 0), 0), e0 = C.count('essence');
    C.send({ t: 'salvage', npc: 'smith_beomgol', slots: [a, b, a] }); await sleep(200);
    check('분해: 장비가 사라지고 기운 조각을 얻는다(같은 칸을 두 번 적어도 한 번)', !C.inv[a] && !C.inv[b] && C.count('essence') - e0 === want, `${C.count('essence') - e0} / ${want}`);
  });

  await step('보물 궤짝', async () => {
    const box = generateNodes().filter((n) => n.type === 'chest').sort((p, q) => Math.hypot(p.x, p.z - 200) - Math.hypot(q.x, q.z - 200))[0];
    await C.tp(box.x + 1.2, box.z); C.cmd('/kill 30'); await sleep(250);
    const node = C.nearest((e) => e.k === 'n' && e.m === 'chest');
    const m = C.mark();
    C.send({ t: 'gather', id: node.id });
    const loot = await C.waitFor((g) => g.t === 'loot' && g.chest, m, 6000, '궤짝 보상');
    await sleep(150);
    check('궤짝: 엽전과 물건이 나오고 빈 궤가 된다', loot.gold > 0 && loot.items.length > 0 && !node.up, JSON.stringify(loot));
    check('궤짝: 업적을 센다', !!find(C, m, (g) => g.t === 'cnt' && g.k === 'chest' && g.v === 1));
  });

  await step('돌발 사건', async () => {
    await C.tp(-160, 235);
    const run = async (kind, act, ms) => {
      const m = C.mark();
      C.cmd('/event ' + kind);
      const s = await C.waitFor((g) => g.t === 'event' && g.s === 'start', m, 2000, '사건 시작');
      check(`${kind}: 자리와 남은 시간을 알린다`, s.e.k === kind && s.e.until > Date.now() + 20000 && Math.hypot(s.e.x - C.me.x, s.e.z - C.me.z) < 5);
      return act(s.e, m, ms);
    };
    const finish = async (e, m) => {
      for (let i = 0; i < 40 && !find(C, m, (g) => g.t === 'event' && g.s === 'end' && g.id === e.id); i++) { C.cmd('/heal'); C.cmd('/kill 60'); await sleep(250); }
      const end = find(C, m, (g) => g.t === 'event' && g.s === 'end' && g.id === e.id);
      await sleep(120);
      return { ok: end?.ok === 1, loot: find(C, m, (g) => g.t === 'loot' && g.items.some((x) => x.id === 'essence') && g.xp > 0) };
    };
    let r = await run('gold', finish);
    check('금도깨비: 잡으면 보상을 받는다', r.ok && !!r.loot, JSON.stringify(r));
    r = await run('raid', finish);
    check('요괴 습격: 물결을 모두 막으면 보상을 받는다', r.ok && !!r.loot, JSON.stringify(r));
    await run('seal', async (e, m) => {
      const v = await C.waitFor((g) => g.t === 'event' && g.s === 'prog' && g.id === e.id && g.v >= 3, m, 6000, '봉인 진행');
      check('봉인: 원 안에 서 있으면 차오른다', v.v >= 3);
      C.cmd('/heal'); await C.tp(-160, 262);
      const m2 = C.mark();
      const d = await C.waitFor((g) => g.t === 'event' && g.s === 'prog' && g.id === e.id && g.v < v.v + 2, m2, 6000, '봉인 풀림');
      await sleep(1500);
      const last = C.log.filter((g) => g.t === 'event' && g.s === 'prog' && g.id === e.id).at(-1);
      check('봉인: 벗어나면 다시 풀린다', last.v <= d.v, `${v.v} → ${last.v}`);
      C.cmd('/kill 60');
    });
    const late = new Bot('늦은이');
    await late.connect(C.token, C.charId).catch(() => {});
    check('사건: 늦게 들어온 사람도 진행 중인 사건을 안다', late.log[0]?.events?.some((e) => e.k === 'seal'));
    Object.assign(C, { ws: late.ws, me: late.me, ents: late.ents, inv: late.inv, eq: late.eq });
    late.onMsg = (m) => Bot.prototype.onMsg.call(C, m);
  });
}

// ---------------------------------------------------------------- 산군의 시련
const pickAll = async (b) => {       // 가호를 고를 수 있는 만큼 고른다
  for (let i = 0; i < 24; i++) {
    const last = b.log.filter((g) => g.t === 'trial' && ['pick', 'picked', 'floor', 'end'].includes(g.s)).at(-1);
    if (last?.s !== 'pick') return;
    const m = b.mark();
    b.send({ t: 'trialPick', id: last.ch[0] });
    await b.waitFor((g) => g.t === 'trial' && ['pick', 'picked', 'floor'].includes(g.s), m, 3000, '다음 가호');
  }
};
async function clearFloor(b, f) {
  const m = b.mark();
  for (let i = 0; i < 60; i++) {
    b.cmd('/heal'); b.cmd('/kill 60');
    await sleep(200);
    if (find(b, m, (g) => g.t === 'trial' && g.s === 'clear' && g.f === f)) return true;
  }
  return false;
}
async function trials(D, E) {
  await step('시련: 혼자 오르기', async () => {
    let m = D.mark();
    D.send({ t: 'trialGo', f: 1, solo: true }); await sleep(200);
    check('시련: 낮은 레벨은 들어갈 수 없다', !!find(D, m, (g) => g.t === 'sys' && g.kind === 'warn') && !find(D, m, (g) => g.t === 'trial'));
    D.cmd('/lv 12'); E.cmd('/lv 12'); await gear(D, 'w_dagger_', 2); await gear(E, 'w_staff_', 2);
    await D.tpNpc('shaman_beomgol');
    const home = { x: D.me.x, z: D.me.z };
    await sleep(1500);
    m = D.mark();
    D.send({ t: 'trialGo', f: 6, solo: true }); await sleep(200);
    check('시련: 가 보지 못한 층에서 시작할 수 없다', !find(D, m, (g) => g.t === 'trial'));
    await sleep(1500);
    m = D.mark();
    D.send({ t: 'trialGo', f: 1, solo: true });
    const inn = await D.waitFor((g) => g.t === 'trial' && g.s === 'in', m, 3000, '입장');
    const pick = await D.waitFor((g) => g.t === 'trial' && g.s === 'pick', m, 3000, '가호');
    check('시련: 제단으로 옮겨 가 가호 셋 중 하나를 고른다', onAltar(D.me.x, D.me.z) && inn.f === 1 && pick.ch.length === 3 && pick.left === 1);
    D.send({ t: 'trialPick', id: 'phoenix_x' }); D.send({ t: 'trialPick', id: '__proto__' });
    await pickAll(D);
    const boons = D.log.filter((g) => g.t === 'trial' && g.s === 'boons').at(-1)?.boons;
    check('시련: 고른 가호만 얻는다', boons && Object.keys(boons).length === 1 && boons[pick.ch[0]] === 1, JSON.stringify(boons));
    const left = await D.waitFor((g) => g.t === 'trial' && g.s === 'left', m, 6000, '요괴');
    check('시련: 요괴가 물결로 몰려온다', left.n > 0 && left.ws >= 2 && left.until > Date.now() + 30000);
    check('시련: 1층 돌파', await clearFloor(D, 1));
    await sleep(150);
    const rec = D.log.filter((g) => g.t === 'trial' && g.s === 'rec').at(-1)?.trial;
    check('시련: 기록과 보상', rec?.best === 1 && rec.wf === 1 && !!find(D, m, (g) => g.t === 'loot' && g.items.some((x) => x.id === 'essence')), JSON.stringify(rec));
    await pickAll(D);
    await D.waitFor((g) => g.t === 'trial' && g.s === 'floor' && g.f === 2, m, 4000, '2층');
    // 싸우다 접속이 끊겨도 자리로 돌아온다
    D.close(); await sleep(300);
    const m2 = D.mark();
    await D.connect(D.token, D.charId);
    const back = await D.waitFor((g) => g.t === 'trial' && g.s === 'in', m2, 3000, '돌아옴');
    check('시련: 끊겼다 돌아오면 이어서 한다', back.f === 2 && Object.values(back.boons).reduce((a, n) => a + n, 0) === 2 && onAltar(D.me.x, D.me.z), JSON.stringify(back));
    // 다른 무리는 서로 보이지 않는다
    await sleep(200);
    check('시련: 다른 사람의 시련은 보이지 않는다', ![...D.ents.values()].some((e) => e.k === 'p' && e.id !== D.me.id));
    const m3 = D.mark();
    D.send({ t: 'trialLeave' });
    const end = await D.waitFor((g) => g.t === 'trial' && g.s === 'end', m3, 3000, '끝');
    await sleep(150);
    check('시련: 그만두면 있던 자리로 돌아오고 결과를 받는다', end.why === 'quit' && end.f === 1 && end.sum.gold > 0 && end.rec === 1 && Math.hypot(D.me.x - home.x, D.me.z - home.z) < 3, JSON.stringify(end));
    const r = await api('GET', '/api/trial');
    check('시련: 주간 순위', r.data.list?.some((x) => x.name === D.name && x.floor === 1 && x.classId === 'assassin'), JSON.stringify(r.data));
    const g0 = D.me.gold;
    D.send({ t: 'trialClaim' }); await sleep(150);
    check('시련: 지난주 기록이 없으면 받을 것도 없다', D.me.gold === g0);
  });

  await step('시련: 파티와 함께, 쓰러지면 끝난다', async () => {
    D.cmd('/floor 32'); E.cmd('/heal');
    let m = E.mark();
    D.send({ t: 'partyReq', id: E.me.id });
    const q = await E.waitFor((g) => g.t === 'party' && g.s === 'req', m, 3000, '파티 신청');
    E.send({ t: 'partyAns', id: q.id, ok: true });
    await D.waitFor((g) => g.t === 'party' && g.s === 'set', undefined, 3000, '파티').catch(() => {});
    await sleep(1600);
    m = E.mark();
    E.send({ t: 'trialGo', f: 1 }); await sleep(200);
    check('시련: 파티장만 시작할 수 있다', !!find(E, m, (g) => g.t === 'sys' && g.kind === 'warn') && !find(E, m, (g) => g.t === 'trial'));
    const md = D.mark(); m = E.mark();
    D.send({ t: 'trialGo', f: 31 });
    const req = await E.waitFor((g) => g.t === 'trial' && g.s === 'req', m, 3000, '시련 신청');
    check('시련: 파티원에게 묻는다', req.n === D.name && req.f === 31 && !!(await D.waitFor((g) => g.t === 'trial' && g.s === 'wait', md, 2000, '기다림')));
    E.send({ t: 'trialAns', ok: true });
    const inn = await E.waitFor((g) => g.t === 'trial' && g.s === 'in', m, 3000, '함께 입장');
    await sleep(300);
    check('시련: 함께 들어가 서로 보인다', inn.m.length === 2 && E.ents.has(D.me.id) && D.ents.has(E.me.id));
    await Promise.all([pickAll(D), pickAll(E)]);
    const fl = await D.waitFor((g) => g.t === 'trial' && g.s === 'floor' && g.f === 31, md, 5000, '31층');
    check('시련: 지름길로 시작하면 가호를 여러 개 고른다', D.log.filter((g) => g.t === 'trial' && g.s === 'boons').at(-1) && Object.values(D.log.filter((g) => g.t === 'trial' && g.s === 'boons').at(-1).boons).reduce((a, b) => a + b, 0) === 13 && fl.lv > 30);
    const end = await D.waitFor((g) => g.t === 'trial' && g.s === 'end', md, 60000, '모두 쓰러짐');
    await sleep(200);
    check('시련: 모두 쓰러지면 끝나고, 살아서 돌아온다', end.why === 'dead' && end.f === 0 && !!find(D, md, (g) => g.t === 'trial' && g.s === 'down') && D.me.hp > 0 && D.me.dead === false && !onAltar(D.me.x, D.me.z), JSON.stringify(end));
    const mm = D.mark();
    D.mv(D.me.x + 0.6, D.me.z, 0); await sleep(300);
    check('시련: 끝난 뒤 바로 움직일 수 있다', !find(D, mm, (g) => g.t === 'pos'));
  });
}

// ---------------------------------------------------------------- 말
async function riding(R, S) {
  const last = (t, from, pred = () => true) => R.log.slice(Math.max(0, from - (R.base || 0))).filter((g) => g.t === t && pred(g)).pop();
  // 막 달아난 말은 멈출 때까지 고르지 않는다
  const ran = new Map(), hear = R.onMsg.bind(R);
  R.onMsg = (g) => { if (g.t === 'hact' && g.a === 'bolt') ran.set(g.id, Date.now()); hear(g); };
  const wild = () => R.nearest((e) => e.k === 'h' && !(Date.now() - ran.get(e.id) < 9000));
  await step('날씨', async () => {
    let m = R.mark();
    check('날씨: 접속하면 지금 하늘을 받는다', R.log.find((g) => g.t === 'welcome')?.sky?.id === 'clear');
    R.cmd('/sky wet 0.9');
    const f = (await R.waitFor((g) => g.t === 'sky', m, 1500, '하늘')).f;
    check('날씨: 하늘이 바뀌면 모두에게 알린다', f.id === 'wet' && f.v === 0.9 && weatherAt(f, 0, 210).k === 'rain' && weatherAt(f, -190, -290).k === 'snow', JSON.stringify(f));
    m = R.mark(); R.cmd('/sky clear'); await R.waitFor((g) => g.t === 'sky' && g.f.id === 'clear', m, 1500, '갬');
  });
  await step('들말 길들이기', async () => {
    let m = R.mark();
    R.send({ t: 'ride', on: 1 });
    check('말: 없으면 탈 수 없다', (await R.waitFor((g) => g.t === 'ride', m, 1500, '거절')).no === 1);
    R.cmd('/lv 12'); R.cmd('/heal'); await sleep(150);
    await R.tp(HERDS[0].x, HERDS[0].z); await sleep(400);
    // 뛰어들면 달아난다
    let e = wild();
    check('들말: 들판에 있다', !!e && R.log.some((g) => g.t === 'enter' && g.e.some((x) => x.k === 'h' && x.c)));
    m = R.mark();
    await R.tp(e.x + 12, e.z + 1);
    for (let i = 0; i < 36 && !find(R, m, (g) => g.t === 'hact' && g.a === 'bolt'); i++) { const d = e.x - R.me.x; R.mv(R.me.x + Math.sign(d) * Math.min(0.5, Math.abs(d)), R.me.z + (i % 2 ? 0.1 : -0.1), 0); await sleep(83); if (Math.abs(d) < 0.6) await R.tp(e.x + 12, e.z + 1); }
    check('들말: 가까이에서 뛰어다니면 놀라 달아난다', !!find(R, m, (g) => g.t === 'hact' && g.a === 'look') && !!find(R, m, (g) => g.t === 'hact' && g.a === 'bolt'));
    // 고삐 당기기: 표시가 칸에 들 때를 셈해서 보낸다. 한 번은 일부러 놓친다
    const tame = async (miss) => {
      let T = null;
      for (let i = 0; i < 40 && !T; i++) {
        e = wild();
        if (!e) { await sleep(300); continue; }
        m = R.mark();
        await R.tp(e.x + 1.5, e.z);
        R.send({ t: 'tame', id: e.id });
        T = await R.waitFor((g) => (g.t === 'tame' && g.s === 'start') || (g.t === 'sys' && g.kind === 'warn'), m, 2000, '길들이기 시작');
        if (T.t !== 'sys') break;
        if (!/달아나|멉니다/.test(T.text)) throw new Error(T.text);
        ran.set(e.id, Date.now() - 6000); T = null;          // 아직 달아나는 중이던 말: 다른 말을 고르거나 기다린다
      }
      let win = 0, missed = 0;
      const { g, zone } = T;
      for (let i = 0; i < 8; i++) {
        const want = missed < miss ? (o) => Math.abs(o) > zone + 0.12 : (o) => Math.abs(o) < zone * 0.5;
        let t = 0.05; while (!want(tameAt(t, g, win) - T.o) && t < 5) t += 0.01;
        await sleep(Math.max(0, T.at + t * 1000 - Date.now()));
        const k = R.mark();
        R.send({ t: 'tamePull', dt: Math.round(t * 1000) });
        T = await R.waitFor((x) => x.t === 'tame', k, 2000, '당긴 결과');
        if (T.s !== 'pull') return { end: T, missed };
        win = T.win; missed = T.miss;
      }
      return { end: T, missed };
    };
    R.cmd('/give carrot 6'); await sleep(150);
    const lost = await tame(3);
    check('길들이기: 세 번 놓치면 달아난다', lost.end.s === 'fail' && !!lost.end.why, JSON.stringify(lost.end));
    await sleep(300);
    m = R.mark();
    const got = await tame(1);
    await R.waitFor((g) => g.t === 'horses', m, 1500, '내 말');
    check('길들이기: 때맞춰 세 번 당기면 내 말이 된다', got.end.s === 'done' && got.missed === 1 && last('horses', m).hs.list.length === 1, JSON.stringify(got.end));
    check('길들이기: 홍당무를 하나씩 쓴다', R.count('carrot') === 4, String(R.count('carrot')));
    R.send({ t: 'tamePull', dt: 300 }); R.send({ t: 'tame', id: -1 }); R.send({ t: 'tame' });
  });
  const horse = () => last('horses', 0).hs.list[0];
  // 한 방향으로 v m/s 로 sec 초 동안 달린다. 서버가 되돌린 횟수를 돌려준다
  const run = async (v, sec, dir = 1) => { const m = R.mark(), n = Math.round(sec * 12); let x = R.me.x; const z = R.me.z; for (let i = 0; i < n; i++) { x += (v / 12) * dir; R.mv(x, z, dir * Math.PI / 2); await sleep(1000 / 12); } await sleep(150); return R.log.slice(m - (R.base || 0)).filter((g) => g.t === 'pos').length; };
  await step('말 타기', async () => {
    await R.tp(HERDS[0].x - 26, HERDS[0].z); await S.tp(HERDS[0].x - 20, HERDS[0].z + 6); await sleep(300);
    const m = S.mark();
    R.send({ t: 'ride', on: 1 });
    const seen = await S.waitFor((g) => g.t === 'ride' && g.id === R.me.id, m, 2000, '남이 탄 모습');
    check('말: 타면 남에게도 보인다', seen.h === `${horse().c}.1`, JSON.stringify(seen));
    const v = horseSpeed(horse());
    check('말: 말의 빠르기로 달릴 수 있다', await run(v, 2) === 0, `${v}m/s`);
    let k = R.mark();
    R.send({ t: 'dash' }); await R.waitFor((g) => g.t === 'dash' && g.at, k, 1500, '질주');
    check('말: 질주하면 더 빨리 달린다', await run(v * HORSE.dash.mult * 0.98, 2, -1) === 0);
    k = R.mark(); R.send({ t: 'dash' }); await sleep(200);
    check('말: 질주는 쉬었다 쓴다', !find(R, k, (g) => g.t === 'dash'));
    await sleep(Math.max(0, HORSE.dash.sec * 1000 - 2300));
    check('말: 그보다 빠르면 되돌린다', await run(v * 1.9, 2.5) > 0);
    k = R.mark();
    R.send({ t: 'cast', k: 'b0', x: R.me.x, z: R.me.z, r: 0 });
    check('말: 칼을 휘두르면 내린다', (await R.waitFor((g) => g.t === 'ride' && !g.h, k, 1500, '내림')).why === 'act');
    await sleep(700);
    k = R.mark(); R.send({ t: 'ride', on: 1 }); await R.waitFor((g) => g.t === 'ride' && g.h, k, 1500, '다시 타기');
    // 크게 맞으면 떨어지고, 놀란 말은 바로 오지 않는다
    R.cmd('/lv 5'); await sleep(200); k = R.mark(); R.cmd('/mob boar 20');
    const fall = await R.waitFor((g) => g.t === 'ride' && g.id === R.me.id && g.why === 'fall', k, 15000, '낙마');
    check('말: 크게 맞으면 떨어진다', !!fall);
    k = R.mark(); R.send({ t: 'ride', on: 1 });
    check('말: 떨어진 뒤에는 잠시 부를 수 없다', !!(await R.waitFor((g) => g.t === 'ride' && g.no, k, 1500, '거절')).no);
    R.cmd('/lv 12'); await R.tp(HERDS[0].x - 26, HERDS[0].z); R.cmd('/heal'); await sleep(200);
    if (R.me.dead) { R.send({ t: 'revive' }); await sleep(300); }
  });
  await step('말 돌보기', async () => {
    let k = R.mark(); const was = horse();
    R.send({ t: 'horseFeed', id: was.id }); await R.waitFor((g) => g.t === 'horses', k, 1500, '먹이');
    check('말: 홍당무를 먹이면 배부르고 자란다', horse().full > was.full && (horse().xp > was.xp || horse().lv > was.lv) && R.count('carrot') === 3, JSON.stringify([was, horse()]));
    k = R.mark(); R.send({ t: 'horseName', id: was.id, n: '  달려라 콩떡 ' }); await sleep(200);
    check('말: 이름을 짓는다', horse().n === '달려라 콩떡', horse().n);
    for (const n of ['', '아홉글자가넘는이름', '<b>x</b>', 7, null]) R.send({ t: 'horseName', id: was.id, n });
    for (const t of ['horseFeed', 'horsePick', 'horseFree', 'horseName']) for (const id of [99, '1', null, {}]) R.send({ t, id, n: '이상한말' });
    await sleep(250);
    check('말: 엉뚱한 값은 무시한다', horse().n === '달려라 콩떡' && last('horses', 0).hs.list.length === 1);
    R.cmd('/horse noeul 5'); await sleep(200);
    const before = JSON.stringify(last('horses', 0).hs.list.map((h) => [h.c, h.n, h.lv]));
    R.close(); await sleep(400);
    const r = new Bot('다시R'), w = await r.connect(R.token, R.charId);
    check('저장: 말이 남는다', JSON.stringify(w.char.hs.list.map((h) => [h.c, h.n, h.lv])) === before && w.char.hs.on === w.char.hs.list[1].id, JSON.stringify(w.char.hs));
    k = r.mark(); r.send({ t: 'horseFree', id: w.char.hs.on });
    const hs = (await r.waitFor((g) => g.t === 'horses', k, 1500, '돌려보내기')).hs;
    check('말: 돌려보내면 남은 말이 부를 말이 된다', hs.list.length === 1 && hs.on === hs.list[0].id);
    r.close();
  });
  await step('동료', async () => {
    await S.tp(HERDS[0].x - 20, HERDS[0].z + 6); S.cmd('/heal');
    const a = new Bot('벗R'); await a.connect(R.token, R.charId);
    await a.tp(HERDS[0].x - 26, HERDS[0].z); await sleep(300);
    let k = a.mark(), m = S.mark();
    a.cmd('/mate yeoul 100');
    check('동료: 맞으면 알린다', (await a.waitFor((g) => g.t === 'mateNew', k, 1500, '새 동료')).m === 'yeoul');
    const seen = (await S.waitFor((g) => g.t === 'enter' && g.e.some((e) => e.mt === 'yeoul' && e.own === a.me.id), m, 2500, '남의 동료')).e.find((e) => e.mt === 'yeoul');
    check('동료: 남에게도 옷차림과 이름이 보인다', seen.n === '여울' && seen.c === 'mage' && seen.lk.length > 0, JSON.stringify(seen));
    // 다치면 고쳐 준다
    k = a.mark(); a.send({ t: 'mateGo', id: 'yeoul', slot: 1 }); await sleep(150);
    check('동료: 하나뿐이면 던전 동무로 골라도 길동무가 된다', JSON.stringify((await a.waitFor((g) => g.t === 'mates', k, 1500, '고르기')).ms.on) === '["yeoul"]');
    k = a.mark();
    for (const [id, slot] of [['sol', 0], ['yeoul', 9], ['__proto__', 0], [null, 0], [{}, -1]]) a.send({ t: 'mateGo', id, slot });
    for (const [id, item] of [['yeoul', 'food_ssuk'], ['yeoul', '__proto__'], ['sol', 'food_ssuk'], [3, 4]]) a.send({ t: 'mateGift', id, item });
    await sleep(300);
    check('동료: 엉뚱한 값은 무시한다', !find(a, k, (g) => g.t === 'mates' || g.t === 'mateGift'));
    a.cmd('/give food_insam 5'); await sleep(200); k = a.mark();
    a.send({ t: 'mateGift', id: 'yeoul', item: 'food_insam' });
    const gift = await a.waitFor((g) => g.t === 'mateGift', k, 1500, '선물'), ms = (await a.waitFor((g) => g.t === 'mates', k, 1500, '정')).ms;
    check('동료: 좋아하는 음식을 나누면 정이 든다', gift.like === 1 && gift.txt && ms.own.yeoul.xp === 140 && ms.own.yeoul.n === 1, JSON.stringify([gift, ms]));
    m = S.mark(); a.close();
    check('동료: 주인이 떠나면 함께 사라진다', !!(await S.waitFor((g) => g.t === 'leave' && g.ids.includes(seen.id), m, 3000, '떠남')));
    await sleep(300);
    const c = new Bot('벗C'), w = await c.connect(R.token, R.charId);
    check('저장: 동료와 정이 남는다', w.char.ms.own.yeoul.xp === 140 && w.char.ms.on[0] === 'yeoul', JSON.stringify(w.char.ms));
    c.close();
  });
}

// ---------------------------------------------------------------- 저장
async function saved(A, C, B) {
  await step('업적과 칭호', async () => {
    const C0 = C.log.filter((g) => g.t === 'deed');
    check('업적: 전설 장비를 얻으면 이룬다', C0.some((g) => g.s === 'done' && g.id === 'legend'));
    const gold = C.me.gold;
    C.send({ t: 'deed', id: 'legend' }); C.send({ t: 'deed', id: 'legend' }); C.send({ t: 'deed', id: 'kill3' });
    await sleep(250);
    check('업적: 보상은 한 번만', C.me.gold - gold === DEED_BY_ID.legend.reward.gold && C.log.filter((g) => g.t === 'deed' && g.s === 'got').length === 1);
    check('칭호: 첫 칭호는 바로 달린다', C.log.some((g) => g.t === 'deed' && g.s === 'title' && g.id === 'legend') && C.me.mods.luck >= DEED_BY_ID.legend.title.mods.luck);
    await B.tp(C.me.x + 5, C.me.z); await sleep(300);
    check('칭호: 다른 사람에게 보인다', B.ents.get(C.me.id)?.ti === 'legend', JSON.stringify(B.ents.get(C.me.id)));
    const m = B.mark();
    C.send({ t: 'title', id: 'kill2' }); await sleep(120);
    C.send({ t: 'title', id: '' });
    const look = await B.waitFor((g) => g.t === 'look' && g.id === C.me.id, m, 2000, 'look');
    check('칭호: 얻지 못한 것은 달 수 없고, 뗄 수 있다', !look.ti);
    C.send({ t: 'title', id: 'legend' }); await sleep(120);
  });
  await step('겉모습과 꾸미기 장비', async () => {
    const lk = (b, id) => b.ents.get(id)?.lk;
    const seen = async (act, m = B.mark()) => { act(); return (await B.waitFor((g) => g.t === 'look' && g.id === C.me.id, m, 2000, '겉모습 소식')).lk; };
    const slotOf = (id) => C.inv.findIndex((it) => it?.id === id);
    check('겉모습: 찬 장비가 남에게도 보인다', lk(B, C.me.id)?.split('.')[0] === ITEMS[C.eq.weapon.id].tier + (C.eq.weapon.r >= 4 ? 's' : ''), lk(B, C.me.id));
    const atk = C.me.atk;
    C.cmd('/give c_head_gat'); C.cmd('/give c_weapon_plum'); await sleep(200);
    let v = await seen(() => C.send({ t: 'equip', slot: slotOf('c_head_gat') })); await sleep(120);      // 겉모습 소식(남에게)과 가방 소식(나에게)은 오는 차례가 정해져 있지 않다
    check('꾸미기: 입으면 바로 보이고 가방에서 사라진다', v.split('.')[1] === 'gat' && slotOf('c_head_gat') < 0, v);
    check('꾸미기: 능력치는 그대로다', C.me.atk === atk && C.eq.head?.id !== 'c_head_gat');
    let m = C.mark();
    C.send({ t: 'equip', slot: slotOf('c_weapon_plum') });
    check('꾸미기: 다른 직업의 무기 모습은 입을 수 없다', /다른 직업/.test((await C.waitFor((g) => g.t === 'sys', m, 1500, '거절')).text) && slotOf('c_weapon_plum') >= 0);
    const tier = String(ITEMS[C.eq.weapon.id].tier), bow = C.eq.weapon.id;      // 찬 활을 그대로 둔 채 1단계 활의 모습으로
    v = await seen(() => C.send({ t: 'dress', slot: 'weapon', id: 'w_bow_1' }));
    check('옷장: 예전에 찬 무기의 모습을 고를 수 있다', v[0] === '1' && C.eq.weapon.id === bow, v);
    v = await seen(() => C.send({ t: 'dress', slot: 'head', id: 'x' }));
    check('옷장: 머리 장비를 감출 수 있다', v.split('.')[1] === 'x');
    m = B.mark();
    for (const [slot, id] of [['back', 'c_back_wings'], ['head', 'c_face_fox'], ['body', 'x'], ['weapon', '-'], ['evil', ''], ['head', 5], ['__proto__', '']]) C.send({ t: 'dress', slot, id });
    await sleep(250);
    check('옷장: 없는 옷과 엉뚱한 값은 무시한다', !find(B, m, (g) => g.t === 'look'));
    v = await seen(() => C.send({ t: 'dress', slot: 'weapon', id: '' }));
    check('옷장: 다시 찬 장비를 따른다', v[0] === tier, v);
  });
  await step('침선장: 사고 짓기', async () => {
    const T = NPC_BY_ID.tailor_beomgol;
    await C.tp(T.x + 1, T.z + 1);
    C.cmd('/gold 99999'); C.cmd('/lv 20'); C.cmd('/life craft 5'); C.cmd('/give boar_hide 24'); C.cmd('/give wolf_fang 16'); await sleep(250);
    const buy = async (item, n = 1) => { const g = C.me.gold; C.send({ t: 'buy', npc: T.id, item, n }); await sleep(150); return g - C.me.gold; };
    // 생김새 바꾸기
    await B.tp(T.x + 2, T.z + 2); await sleep(150);
    const { defaultFace, encodeFace } = await import('../shared/face.js'), face = encodeFace({ ...defaultFace(C.me.classId), sex: 1, hair: 4, hairC: 11, tall: 6 });
    let m = B.mark();
    for (const f of ['', 'zz', '9', 5, null, '../x']) C.send({ t: 'face', npc: T.id, face: f });
    C.send({ t: 'face', npc: 'smith_beomgol', face }); await sleep(200);
    check('생김새: 틀린 값과 침선장이 아닌 사람은 받지 않는다', !find(B, m, (g) => g.t === 'look' && g.id === C.me.id));
    C.send({ t: 'face', npc: T.id, face });
    const fl = (await B.waitFor((g) => g.t === 'look' && g.id === C.me.id, m, 2000, '겉모습 소식')).lk;
    check('생김새: 침선장 앞에서 바꾸면 남에게도 보인다', fl.split('.')[7] === face, fl);
    check('침선장: 옷을 판다', await buy('c_body_dopo') === ITEMS.c_body_dopo.buy && C.inv.some((it) => it?.id === 'c_body_dopo'));
    check('침선장: 이미 있는 옷, 다른 직업의 옷, 여러 벌은 팔지 않는다', await buy('c_body_dopo') === 0 && await buy('c_head_gat') === 0 && await buy('c_weapon_plum') === 0 && await buy('c_acc_pouch', 2) === 0);
    const hides = () => C.inv.reduce((n, it) => n + (it?.id === 'boar_hide' ? it.n : 0), 0), had = hides();
    C.send({ t: 'craft', npc: T.id, recipe: 'r_c_head_hogeon', n: 2 }); await sleep(150);
    check('침선장: 한 번에 한 벌만 짓는다', !C.inv.some((it) => it?.id === 'c_head_hogeon'));
    C.send({ t: 'craft', npc: T.id, recipe: 'r_c_head_hogeon', n: 1 }); await sleep(200);
    C.send({ t: 'craft', npc: T.id, recipe: 'r_c_head_hogeon', n: 1 }); await sleep(200);
    check('침선장: 재료로 옷을 짓고, 같은 옷은 다시 짓지 않는다', C.inv.filter((it) => it?.id === 'c_head_hogeon').length === 1 && had - hides() === 12, `${had} → ${hides()}`);
    C.send({ t: 'equip', slot: C.inv.findIndex((it) => it?.id === 'c_head_hogeon') }); await sleep(200);
  });
  await step('저장: 단련, 옵션, 업적, 칭호가 남는다', async () => {
    const eq = JSON.stringify(C.eq.weapon);
    A.close(); C.close(); await sleep(400);
    const a = new Bot('다시A'), c = new Bot('다시C');
    const [wa, wc] = await Promise.all([a.connect(A.token, A.charId), c.connect(C.token, C.charId)]);
    check('저장: 단련', JSON.stringify(wa.char.sk) === JSON.stringify({ r: { sw_spin: 3 }, t: { sw_spin: 2 }, p: { body: 1 } }), JSON.stringify(wa.char.sk));
    check('저장: 옵션과 고유 능력', JSON.stringify(wc.char.eq.weapon) === eq, JSON.stringify(wc.char.eq.weapon));
    check('저장: 업적과 칭호', wc.char.deeds.got.includes('legend') && wc.char.deeds.title === 'legend' && wc.char.deeds.cnt.event === 2 && wc.char.deeds.cnt.chest === 1, JSON.stringify(wc.char.deeds));
    check('저장: 옷장과 고른 모습', wc.char.dress.sel.head === 'c_head_hogeon' && ['c_head_gat', 'c_head_hogeon', 'w_bow_1', C.eq.weapon.id].every((id) => wc.char.dress.own.includes(id)), JSON.stringify(wc.char.dress));
    a.close(); c.close();
  });
}

await runSuite('깊이', async (srv) => {
  const [A, B, C, D, E, R, S] = await Promise.all([
    join('deep_a', '무사봇'), join('deep_b', '구경봇', 'mage'), join('deep_c', '살림봇', 'archer'), join('deep_d', '시련봇', 'assassin'), join('deep_e', '동료봇', 'mage'),
    join('deep_r', '기마봇'), join('deep_s', '구경둘', 'archer'),
  ]);
  await Promise.all([fighting(A, B), living(C), trials(D, E), riding(R, S)]);
  await saved(A, C, B);
  for (const b of [B, D, E, S]) b.close();
  check('서버 오류 로그 없음', serverErrors.length === 0, serverErrors.join('').slice(0, 300));
  check('서버가 살아 있음', !srv.child.exited);
});
