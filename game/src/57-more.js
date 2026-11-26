/* 해무리뎐 · 낚시, 주막 부엌, 도깨비 굴 드나들기, 지킴이 수법 모음 */

/* ----- 낚시: 물가에서 찌를 던지고, 느낌표가 뜰 때 당긴다 ----- */
const fishing = { on: false, t: 0, wait: 0, bite: 0, x: 0, y: 0 };
function startFish(x, y) {
  fishing.on = true; fishing.t = 0; fishing.wait = (1400 + rand() * 3400) * (maskHas('fisher') ? 0.55 : 1); fishing.bite = 0; fishing.x = x; fishing.y = y;
  p.idleT = 0; keys.attack = false;
  if (!flags.fishHint) { flags.fishHint = 1; log('찌를 던졌다. 느낌표가 뜨면 큰 단추를 한 번 더 누르자.', 'sys'); }
  Snd.sfx('toss');
}
function fishRoll() {
  const r = rand(), lucky = zodiacHour() ? 1.5 : 1;
  if (r < 0.012 * lucky * (maskHas('fisher') ? 2 : 1)) return 'f4';
  if (r < 0.07) return 'stone';
  if (CUR.fish && rand() < CUR.fish[1]) return CUR.fish[0];
  if (!CUR.cave && rand() < 0.22) return SEASON_FISH[season()];
  const q = rand();
  if (CUR.cave || isNight()) return q < 0.5 ? 'f3' : q < 0.8 ? 'f1' : 'f2';
  return q < 0.62 ? 'f1' : q < 0.9 ? 'f2' : 'f3';
}
function fishPull() {
  if (!fishing.on) return;
  fishing.on = false;
  if (fishing.bite <= 0) { log('너무 일찍 당겼다. 찌만 올라왔다.', ''); Snd.sfx('no'); return; }
  const got = fishRoll();
  stats.fish = (stats.fish || 0) + 1;
  fx.push({ type: 'puff', x: fishing.x * TS + 8, y: fishing.y * TS + 8, t: 0, d: 300 });
  if (got === 'stone') { giveMat('stone', 1, true); log('묵직하다 했더니 숫돌 조각이 걸려 올라왔다.', 'loot'); Snd.sfx('herb'); }
  else {
    const u = USES[got];
    giveUse(got, 1, true);
    if (!flags['fish_' + got]) { flags['fish_' + got] = 1; log('처음 낚은 물고기다 · ' + u.name + ' (' + ALL_FISH.filter((k) => flags['fish_' + k]).length + '/' + ALL_FISH.length + '종)', 'sys'); }
    fx.push({ type: 'got', e: p, ico: u.ico(), t: 0, d: 1100 });
    if (got === 'f4') { floatText(p.fx * TS + 8, p.fy * TS - 44, '황금 잉어!', GRADES[3].c, 24); log('황금 잉어를 낚았다! 물비늘이 금빛으로 번쩍인다.', 'g3'); Snd.sfx('loot', 3); shake = 220; shakeAmp = 2; }
    else { log(eul(u.name) + ' 낚았다. 이제 ' + inv.use[got] + '마리.', 'loot'); Snd.sfx('herb'); }
  }
  gainExp(4 + p.lv * 2);
  saveSoon();
}
function updateFish(dt) {
  if (!fishing.on) return;
  if (p.dead || p.moving || busy() || fade.mode) { fishing.on = false; return; }
  fishing.t += dt;
  if (fishing.bite > 0) { fishing.bite -= dt; if (fishing.bite <= 0) { fishing.on = false; log('놓쳤다. 물고기가 미끼만 먹고 달아났다.', ''); } }
  else if (fishing.t >= fishing.wait) { fishing.bite = 900; Snd.sfx('drop'); }
}

/* ----- 주막 부엌 ----- */
const FISH_KEYS = ['f1', 'f2', 'f3', 'f5', 'f6', 'f7', 'f8'];
const fishCount = () => FISH_KEYS.reduce((s, k) => s + (inv.use[k] || 0), 0);
function takeFish(n) { FISH_KEYS.forEach((k) => { while (n > 0 && inv.use[k] > 0) { inv.use[k]--; n--; } }); }
function rowsCook(at) {
  const rows = [{ text: at === 'doctor' ? '약초를 달여 약을 만든다. 가진 약초 ' + (inv.use.herb || 0) + '뿌리.' : '가진 물고기 ' + fishCount() + '마리 · 황금 잉어는 쓰지 않는다. 텃밭에서 거둔 것도 재료가 된다.' }];
  COOK.forEach((c) => {
    if ((c.at || 'jumo') !== at) return;
    const u = USES[c.out], ok = fishCount() >= c.any && Object.keys(c.need).every((k) => (inv.use[k] || 0) >= c.need[k]) && p.gold >= c.gold;
    rows.push({ ico: u.ico(), g: u.buff ? 1 : 0, title: u.name + ' (가진 것 ' + (inv.use[c.out] || 0) + ')', sub: c.note + ' · ' + c.gold + '닢 · 체력을 ' + healOf(c.out) + ' 채운다' + (c.n > 1 ? ' · 한 번에 ' + c.n + '개' : ''),
      acts: [{ label: '만들기', dis: !ok, act: () => { takeFish(c.any); for (const k in c.need) inv.use[k] -= c.need[k]; p.gold -= c.gold; giveUse(c.out, c.n, true); Snd.sfx('forge'); log(eul(u.name) + ' 만들었다.', 'loot'); hudDirty = true; } }] });
  });
  return rows;
}

/* ----- 도깨비 굴 드나들기 ----- */
function enterDeep(n) {
  deep.floor = n; deep.seed = Math.floor(rand() * 1e9) + 1; stats.floors = (stats.floors || 0) + 1;
  delete opened.deep;
  Object.keys(eliteDown).forEach((k) => { if (k.indexOf('deep:') === 0) delete eliteDown[k]; });
  buildDeep();
  if (n > (stats.deep || 0)) {
    stats.deep = n;
    if (n >= 5) setFlag('deep5');
    if (n > 1 && (n - 1) % 5 === 0) log('새 길목에 닿았다. 다음부터는 ' + n + '켜에서 시작할 수 있다.', 'sys');
  }
  const st = MAPDEFS.deep.start;
  travel('deep', st[0], st[1], 'down');
}
function deepGo(pt) {
  if (pt.deep === 'down') { enterDeep(deep.floor + 1); return; }
  const top = Math.floor(((stats.deep || 0) - 1) / 5) * 5 + 1;
  if (top <= 1) { enterDeep(1); return; }
  const opts = [];
  for (let f = top; f >= 1 && opts.length < 4; f -= 5) { const ff = f; opts.push({ t: ff + '켜부터', f: () => enterDeep(ff) }); }
  opts.push({ t: '들어가지 않는다', f: null });
  choose('도깨비 굴', '어느 길목에서 시작할까. 가장 깊이 내려간 곳은 ' + stats.deep + '켜.', opts);
}

/* ----- 지킴이 수법 모음: 고을마다 이것들을 엮어 쓴다 ----- */
const PAT = {
  /* 앞 세 줄을 할퀸다 */
  claw(m, fast) {
    facePlayer(m);
    const v = DIRS[m.dir], t = [];
    for (let i = -1; i <= 1; i++) for (let j = 1; j <= 3; j++) t.push([m.x + v[0] * j + (v[0] ? 0 : i), m.y + v[1] * j + (v[1] ? 0 : i)]);
    m.busy = 650 * fast; m.atkT = 300; m.atkDir = m.dir;
    telegraph(t, 650 * fast, Math.round(mobRoll(m) * 1.25), { after: () => Snd.sfx('swing') });
    return 2000 * fast;
  },
  /* 길손이 선 자리로 뛰어 덮친다 */
  pounce(m, fast) {
    const cx = p.x, cy = p.y, t = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t.push([cx + dx, cy + dy]);
    m.busy = 850 * fast + 300;
    telegraph(t, 850 * fast, Math.round(mobRoll(m) * 1.5), { after: () => {
      if (m.hp <= 0 || mobs.indexOf(m) < 0) return;
      for (const s of [[cx, cy], [cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
        if (blocked(s[0], s[1], m)) continue;
        fx.push({ type: 'dash', x0: m.x, y0: m.y, x1: s[0], y1: s[1], t: 0, d: 220 }); place(m, s[0], s[1]); break;
      }
      shake = 260; shakeAmp = 4; Snd.sfx('thud');
    } });
    return 2700 * fast;
  },
  /* 울부짖음: 먼저 곧은 네 줄, 이어서 비낀 네 줄 */
  cross(m, fast) {
    const t1 = [], t2 = [];
    for (let i = 1; i <= 8; i++) { t1.push([m.x + i, m.y], [m.x - i, m.y], [m.x, m.y + i], [m.x, m.y - i]); t2.push([m.x + i, m.y + i], [m.x - i, m.y - i], [m.x + i, m.y - i], [m.x - i, m.y + i]); }
    m.busy = 1600 * fast;
    Snd.sfx('gong');
    telegraph(t1, 850 * fast, Math.round(mobRoll(m) * 1.3)); telegraph(t2, 1550 * fast, Math.round(mobRoll(m) * 1.3), { after: () => { shake = 220; shakeAmp = 4; Snd.sfx('thud'); } });
    return 3500 * fast;
  },
  /* 길손 둘레에 흩뿌린다 */
  scatter(m, fast) {
    const t = [[p.x, p.y]];
    for (let i = 0; i < (m.rage ? 10 : 7); i++) t.push([p.x + ri(-2, 2), p.y + ri(-2, 2)]);
    m.busy = 500; m.atkT = 300; m.atkDir = m.dir;
    telegraph(t, 950 * fast, Math.round(mobRoll(m) * 1.3)); Snd.sfx('toss');
    return 2500 * fast;
  },
  /* 세 겹으로 퍼지는 울림 */
  rings(m, fast) {
    const ring = (rr) => { const t = []; for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === rr) t.push([m.x + dx, m.y + dy]); return t; };
    m.busy = 1500 * fast;
    telegraph(ring(1), 800 * fast, Math.round(mobRoll(m) * 1.3)); telegraph(ring(2), 1150 * fast, Math.round(mobRoll(m) * 1.3));
    telegraph(ring(3), 1500 * fast, Math.round(mobRoll(m) * 1.2), { after: () => { shake = 220; shakeAmp = 4; Snd.sfx('thud'); } });
    return 3600 * fast;
  },
  /* 곧게 내달린다 */
  rush(m, fast) {
    facePlayer(m);
    const dir = m.dir, L = lineTiles(m, dir, 12, true);
    m.busy = 1000 * fast + 400;
    telegraph(L.tiles, 1000 * fast, Math.round(mobRoll(m) * 1.6), { after: () => { if (m.hp > 0 && mobs.indexOf(m) >= 0) rushTo(m, dir, 12); shake = 240; shakeAmp = 4; Snd.sfx('thud'); } });
    return 3400 * fast;
  },
  /* 세 갈래로 쏜다 */
  fan(m, fast) {
    facePlayer(m);
    const v = DIRS[m.dir];
    m.busy = 400; m.atkT = 250; m.atkDir = m.dir;
    [0, -1, 1].forEach((o) => shots.push({ foe: true, kind: 'mud', x: (m.x + (v[0] ? 0 : o)) * TS + 8, y: (m.y + (v[1] ? 0 : o)) * TS + 4, dx: v[0], dy: v[1], left: 10 * TS, tx: m.x, ty: m.y, dmg: mobRoll(m), sp: 0.12 }));
    Snd.sfx('toss');
    return 2200 * fast;
  }
};
/* calls: [남은 체력 비율, 부를 요괴, 마릿수, 알림말] · cycle: 차례로 쓰는 수법 */
function bossOf(o) {
  return {
    phase(m, r) {
      o.calls.forEach((c, i) => { if (r < c[0] && !m['c' + i]) { m['c' + i] = 1; summon(c[1], c[2], m); log(c[3], 'warn'); Snd.sfx('gong'); } });
      if (r < o.rageAt && !m.rage) { m.rage = true; log(o.rageLine, 'warn'); Snd.sfx('gong'); }
    },
    next(m) { m.n = (m.n || 0) + 1; return PAT[o.cycle[m.n % o.cycle.length]](m, (m.rage ? 0.75 : 1) * tgK()); }
  };
}
BOSS.tiger = bossOf({
  calls: [[0.7, 'chang', 2, '산군이 울부짖자 창귀가 모여든다!'], [0.4, 'chang', 3, '창귀들이 곡을 하며 몰려온다!']],
  rageAt: 0.35, rageLine: '탈의 눈에 시퍼런 불이 인다!', cycle: ['claw', 'pounce', 'cross', 'pounce']
});
