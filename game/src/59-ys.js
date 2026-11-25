/* 해무리뎐 · 기술 더하기: 재주넘기, 길마다 다섯(34·42·50·58·66레벨), 기술칸 여섯
   자리에 남는 기술(결계·저승꽃·북)은 fx 한 줄이 곧 그 물건이다. fx가 지워지면(때가 다 되거나 지도를 옮기면) 함께 사라진다. */

const SLOT_N = 6;
while (p.slots.length < SLOT_N) p.slots.push(null);

/* ----- 도우미 ----- */
const wallAt = (x, y) => x < 0 || y < 0 || x >= MW || y >= MH || (solid[K(x, y)] === 1 && MAP[y][x] !== '~') || solid[K(x, y)] === 2;
const openTiles = (t) => t.filter((q) => !wallAt(q[0], q[1]));
function ray(n) {          // 바라보는 쪽으로 벽에 닿을 때까지
  const d = DIRS[p.dir], t = []; let x = p.x, y = p.y;
  for (let i = 0; i < n; i++) { x += d[0]; y += d[1]; if (wallAt(x, y)) break; t.push([x, y]); }
  return t;
}
function sq(cx, cy, r) { const t = []; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) t.push([cx + dx, cy + dy]); return t; }
const ringTiles = (cx, cy, r) => sq(cx, cy, r).filter((q) => Math.max(Math.abs(q[0] - cx), Math.abs(q[1] - cy)) === r);
const cheb = (a, x, y) => Math.max(Math.abs(a.x - x), Math.abs(a.y - y));
const blastAt = (t) => openTiles(t).forEach((q) => fx.push({ type: 'blast', x: q[0], y: q[1], t: 0, d: 260, mine: true }));
const fieldFx = (t, col, ms, more) => { const f = Object.assign({ type: 'field', tiles: openTiles(t), col: col, t: 0, d: ms }, more || {}); fx.push(f); return f; };
const dropFx = (key) => { for (let i = fx.length - 1; i >= 0; i--) if (fx[i][key]) fx.splice(i, 1); };
const addCombo = (n) => { if (n > 0) { p.combo = Math.min(comboMax(), p.combo + n); p.comboT = 6000; hudDirty = true; } };
const healBy = (n) => { if (p.dead || n <= 0) return; const h = Math.min(Math.round(n), p.mhp - Math.round(p.hp)); if (h > 0) { p.hp += h; hudDirty = true; floatText(p.fx * TS + 8, p.fy * TS - 12, '+' + h, '#8fe28a'); } };
/* 걸리는 탈: 기절·느려짐·발 묶임·표식(더 아프게 맞는다)·겁(약하게 친다). 지킴이는 기절과 묶임이 짧다 */
function affect(m, o) {
  if (o.stun) { const s = m.def.boss ? (o.bossStun || 0) : o.stun; if (s) m.stun = Math.max(m.stun, s); }
  if (o.slow) m.slow = Math.max(m.slow, o.slow);
  if (o.root) m.root = Math.max(m.root, m.def.boss ? Math.min(800, o.root) : o.root);
  if (o.mark) { m.markT = time + o.mark; floatText(m.fx * TS + 8, m.fy * TS - 18, '표식', '#ffb347'); }
  if (o.weak) { m.weakT = time + o.weak; floatText(m.fx * TS + 8, m.fy * TS - 18, '겁먹음', '#ffd23f'); }
}
function burnMob(m, k) {
  if (m.hp <= 0 || (m.def.boss && m.dot > 0)) return;
  m.dot = 3600; m.dotT = 0; m.dotDmg = Math.max(1, Math.round((p.atk[0] + p.atk[1]) / 2 * k));
}
/* 칸마다 요괴를 친다. [맞은 수, 입힌 피해]를 돌려준다 */
function hitEach(tiles, mult, o) {
  o = o || {}; let n = 0, sum = 0;
  tiles.forEach((q) => {
    const m = mobAt(q[0], q[1]);
    if (!m) return;
    const h = rollHit(mult), hp0 = m.hp;
    affect(m, o);
    hitMob(m, h[0], [Math.sign(q[0] - p.x), Math.sign(q[1] - p.y)], h[1]);
    n++; sum += hp0 - Math.max(0, m.hp);
    if (o.burn) burnMob(m, o.burn);
  });
  return [n, sum];
}
/* 요괴에서 요괴로 튀는 줄. again 이면 한 번 맞은 요괴에게도 되돌아온다 */
function chain(range, hop, max, m0, m1, again, snd, none) {
  const first = nearestMob(range, true);
  if (!first) { log(none, 'warn'); return false; }
  const seq = [first]; let cur = first;
  while (seq.length < max) {
    let nx = null, bd = 99, alt = null, ad = 99;          // 아직 안 맞은 요괴가 먼저, 없으면 맞았던 요괴
    for (const m of mobs) {
      if (m === cur) continue;
      const dd = dist(m, cur);
      if (dd > hop) continue;
      if (seq.indexOf(m) < 0) { if (dd < bd) { bd = dd; nx = m; } } else if (again && dd < ad) { ad = dd; alt = m; }
    }
    nx = nx || alt;
    if (!nx) { if (again && seq.length === 1) seq.push(first); break; }          // 혼자인 요괴에게는 한 번 더 튄다
    seq.push(nx); cur = nx;
  }
  p.atkT = 200; p.atkDir = p.dir;
  seq.forEach((m, i) => later(i * 90, () => {
    if (m.hp <= 0) return;
    const pv = i ? seq[i - 1] : p, same = pv === m;
    fx.push({ type: 'zap', x0: pv.fx * TS + 8 + (same ? 10 : 0), y0: pv.fy * TS + (i ? 6 : 4) - (same ? 12 : 0), x1: m.fx * TS + 8, y1: m.fy * TS + 6, t: 0, d: 180 });
    const h = rollHit(i ? m1 : m0); hitMob(m, h[0], [0, 0], h[1]); Snd.sfx(snd);
  }));
  return true;
}
/* 가까운 요괴가 선 자리, 없으면 바라보는 쪽 n칸 앞 */
function aimSpot(range, n) { const m = nearestMob(range, true), d = DIRS[p.dir]; return m ? [m.x, m.y] : [clamp(p.x + d[0] * n, 0, MW - 1), clamp(p.y + d[1] * n, 0, MH - 1)]; }
const wardHere = () => fx.some((f) => f.ward && Math.max(Math.abs(f.ward[0] - p.x), Math.abs(f.ward[1] - p.y)) <= 2);

/* ----- 다른 파일에서 부르는 고리 ----- */
/* hurtPlayer 첫머리: 구르는 중이면 -1(안 맞는다), 결계 안이나 큰굿 중이면 덜 맞는다 */
function skillGuard(raw) {
  if (p.dodgeT > 0) { if (time - (p.dodgeSaid || 0) > 300) { p.dodgeSaid = time; floatText(p.fx * TS + 8, p.fy * TS - 14, '피했다', '#bfe0fa'); } return -1; }
  let k = 1;
  if (wardHere()) k *= 0.6;
  if (p.buffs.grandgut > 0) k *= 0.7;
  return k < 1 ? Math.max(1, Math.round(raw * k)) : raw;
}
/* recalc 끝: 잠깐 도는 기운 */
function skillStats() {
  if (p.buffs.eye > 0) { p.critP += 0.3; p.atkCdMs = Math.round(p.atkCdMs * 0.8); }
}
/* updatePlayer 안: 구르기, 큰굿, 자리에 남은 기술의 울림 */
function skillTick(dt) {
  if (p.dodgeT > 0) p.dodgeT -= dt;
  if (busy() || fade.mode) return;
  if (p.buffs.grandgut > 0) {
    if (p.x !== p.gutX || p.y !== p.gutY) { p.buffs.grandgut = 0; log('걸음을 떼자 굿이 끊겼다.', 'warn'); }
    else {
      p.gutAcc += dt;
      if (p.gutAcc >= 500) { p.gutAcc -= 500; fx.push({ type: 'spin', e: p, t: 0, d: 420, trail: 'gold', big: true }); Snd.sfx('spin'); shake = Math.max(shake, 120); shakeAmp = 2; hitEach(around(3), 0.9, { stun: 300 }); healBy(p.mhp * 0.03); }
    }
  }
  for (let i = 0, n = fx.length; i < n; i++) {
    const f = fx[i];
    if (!f.pulse) continue;
    f.acc += dt;
    if (f.acc >= f.every) { f.acc -= f.every; f.pulse(f); }
  }
}
/* 옛 저장은 칸이 넷이다. 여섯으로 늘리고, 새로 생긴 기술과 아는데 못 올린 기술을 빈 칸에 올린다 */
function slotsFix() {
  const old = p.slots.length < SLOT_N, seen = {};
  p.slots = p.slots.slice(0, SLOT_N).map((id) => { if (!id || !SKILLS[id] || seen[id]) return null; seen[id] = 1; return id; });
  while (p.slots.length < SLOT_N) p.slots.push(null);
  learnNew();
  if (old) SKILL_ORDER.slice().sort((a, b) => SKILLS[b].lv - SKILLS[a].lv).forEach((id) => { const e = p.slots.indexOf(null); if (e >= 0 && knows(id) && p.slots.indexOf(id) < 0) p.slots[e] = id; });
}
/* 기술 탭: 칸을 먼저 골랐으면 그 칸에(이미 다른 칸에 있으면 자리를 맞바꾼다), 아니면 빈 칸에 올리거나 내린다 */
function slotSkill(id) {
  const at = p.slots.indexOf(id), sel = win.slot;
  win.slotNote = '';
  if (sel != null) {
    if (at === sel) p.slots[sel] = null;
    else { const was = p.slots[sel]; p.slots[sel] = id; if (at >= 0) p.slots[at] = was; }
    win.slot = null;
  } else if (at >= 0) p.slots[at] = null;
  else { const e = p.slots.indexOf(null); if (e >= 0) p.slots[e] = id; else win.slotNote = '칸이 가득 찼다. 위에서 바꿀 칸을 먼저 누르자.'; }
  hudDirty = true;
}
function slotPick(i) {
  win.slotNote = '';
  if (win.slot === i) { p.slots[i] = null; win.slot = null; hudDirty = true; } else win.slot = i;
}

/* ----- 기술 ----- */
Object.assign(SKILLS, {
  tumble: { name: '재주넘기', lv: 4, cls: null, mp: 3, cd: 3500, desc: '바라보는 쪽으로 두 칸을 구른다. 구르는 동안에는 맞지 않는다.',
    use() {
      const d = DIRS[p.dir]; let x = p.x, y = p.y;
      for (let i = 0; i < 2; i++) { const nx = x + d[0], ny = y + d[1]; if (blocked(nx, ny, p) || portalAt.has(K(nx, ny))) break; x = nx; y = ny; }
      p.dodgeT = 450; fx.push({ type: 'dash', x0: p.x, y0: p.y, x1: x, y1: y, t: 0, d: 240 }); Snd.sfx('toss');
      if (x !== p.x || y !== p.y) { place(p, x, y); onArrive(); }
    } },

  /* 칼의 길 */
  rift: { name: '땅 가르기', lv: 34, cls: 'kal', mp: 14, cd: 9000, desc: '칼로 땅을 갈라 앞 다섯 칸을 차례로 터뜨린다. 맞은 요괴는 잠깐 얼어붙는다.',
    use() {
      const t = ray(5);
      p.atkT = 240; p.atkDir = p.dir; fx.push({ type: 'slash', e: p, dir: p.dir, t: 0, d: 260, trail: trailOf(), blade: bladeOf(), wide: true }); Snd.sfx('spin'); shake = Math.max(shake, 180); shakeAmp = 3;
      t.forEach((q, i) => later(60 + i * 70, () => { blastAt([q]); hitEach([q], 2.1, { stun: 900 }); if (i === t.length - 1) Snd.sfx('thud'); }));
    } },
  roar: { name: '호통', lv: 42, cls: 'kal', mp: 12, cd: 16000, desc: '둘레 세 칸의 요괴가 겁을 먹는다. 일곱 숨 동안 요괴의 공격이 셋에 하나쯤 약해지고, 잠깐 얼어붙는다.',
    use() {
      const near = mobs.filter((m) => cheb(m, p.x, p.y) <= 3);
      if (!near.length) { log('호통에 놀랄 요괴가 둘레에 없다.', 'warn'); return false; }
      fieldFx(sq(p.x, p.y, 3), '255,210,63', 320); fx.push({ type: 'ring', e: p, t: 0, d: 600, col: '#ffd23f' }); shake = 240; shakeAmp = 3; Snd.sfx('gong');
      near.forEach((m) => { affect(m, { weak: 7000, stun: 600 }); wake(m); });
    } },
  finish: { name: '끝내기 베기', lv: 50, cls: 'kal', mp: 16, cd: 12000, desc: '앞의 요괴를 크게 벤다. 체력이 삼분의 일 아래인 요괴에게는 훨씬 세고, 이 일격으로 쓰러뜨리면 쉼이 절반이 된다.',
    use() {
      const f = frontTile(), m = mobAt(f[0], f[1]);
      if (!m) { log('끝내기 베기가 닿을 요괴가 앞에 없다.', 'warn'); return false; }
      const low = m.hp < m.mhp * 0.34, h = rollHit(low ? (m.def.boss ? 4.6 : 5.6) : 3.4);
      p.atkT = 260; p.atkDir = p.dir; fx.push({ type: 'slash', e: p, dir: p.dir, t: 0, d: 280, trail: trailOf(), blade: bladeOf(), wide: true }); Snd.sfx('spin'); shake = 220; shakeAmp = 4;
      affect(m, { stun: 600, bossStun: 300 }); hitMob(m, h[0], DIRS[p.dir], h[1]);
      if (m.hp <= 0) later(0, () => { p.cds.finish = Math.round((p.cds.finish || 0) / 2); floatText(p.fx * TS + 8, p.fy * TS - 26, '끝냈다!', '#ffd23f', 24); });
    } },
  pierce: { name: '꿰뚫는 돌진', lv: 58, cls: 'kal', mp: 18, cd: 11000, desc: '앞으로 다섯 칸을 뚫고 지나가며 길 위의 요괴를 모두 벤다.',
    use() {
      const d = DIRS[p.dir], path = []; let x = p.x, y = p.y, land = -1;
      for (let i = 0; i < 5; i++) {
        x += d[0]; y += d[1];
        if (x < 0 || y < 0 || x >= MW || y >= MH || blocked(x, y, p) && !mobAt(x, y) || portalAt.has(K(x, y))) break;
        path.push([x, y]); if (!mobAt(x, y)) land = i;
      }
      const cut = path.slice(0, land < 0 ? 1 : land + 1), to = land < 0 ? [p.x, p.y] : path[land];
      fx.push({ type: 'dash', x0: p.x, y0: p.y, x1: to[0], y1: to[1], t: 0, d: 280 }); fx.push({ type: 'slash', e: p, dir: p.dir, t: 0, d: 240, trail: trailOf(), blade: bladeOf(), wide: true });
      Snd.sfx('spin'); shake = 200; shakeAmp = 3;
      const hits = cut.map((q) => mobAt(q[0], q[1])).filter((m) => m);
      if (land >= 0) { place(p, to[0], to[1]); onArrive(); }
      hits.forEach((m) => { if (m.hp <= 0) return; const h = rollHit(2.3); affect(m, { stun: 700, bossStun: 300 }); hitMob(m, h[0], d, h[1]); });
    } },
  sunblade: { name: '해무리 베기', lv: 66, cls: 'kal', mp: 28, cd: 36000, desc: '칼에 볕을 모았다가 내리쳐, 선 자리 둘레 두 칸을 아주 크게 벤다.',
    use() {
      const t = sq(p.x, p.y, 2);
      p.atkT = 520; p.atkDir = p.dir; Snd.sfx('equip'); fx.push({ type: 'ring', e: p, t: 0, d: 520, col: '#ffd23f' }); fieldFx(t, '255,210,63', 520);
      later(520, () => { if (p.dead) return; fx.push({ type: 'spin', e: p, t: 0, d: 560, trail: 'gold', big: true }); blastAt(t); shake = 320; shakeAmp = 5; Snd.sfx('gong'); hitEach(t, 7, { stun: 900 }); });
    } },

  /* 활의 길 */
  skewer: { name: '꿰뚫는 화살', lv: 34, cls: 'hwal', mp: 12, cd: 8000, desc: '일곱 칸을 곧게 꿰뚫는 화살을 쏜다. 길 위의 요괴가 모두 맞는다.',
    use() {
      const t = ray(7 + (br('sniper') ? 1 : 0));
      p.atkT = 200; p.atkDir = p.dir; Snd.sfx('toss');
      if (t.length) { const e = t[t.length - 1]; fx.push({ type: 'zap', x0: p.x * TS + 8, y0: p.y * TS + 4, x1: e[0] * TS + 8, y1: e[1] * TS + 4, t: 0, d: 220 }); }
      hitEach(t, 2.3);
    } },
  snare: { name: '올가미', lv: 42, cls: 'hwal', mp: 12, cd: 14000, desc: '가까운 요괴 둘레 아홉 칸에 올가미를 던진다. 걸린 요괴는 세 숨 동안 발이 묶이고, 일곱 숨 동안 넷에 하나 더 아프게 맞는다.',
    use() {
      const c = aimSpot(6, 3), t = sq(c[0], c[1], 1);
      p.atkT = 180; p.atkDir = p.dir; Snd.sfx('toss'); fieldFx(t, '200,170,110', 3000, { edge: true });
      later(180, () => { hitEach(t, 0.6, { root: 3000, mark: 7000 }); Snd.sfx('thud'); });
    } },
  eagle: { name: '매의 눈', lv: 50, cls: 'hwal', mp: 16, cd: 30000, desc: '열 숨 동안 급소가 30% 더 잘 보이고 손이 다섯에 하나 빨라진다.',
    use() { p.buffs.eye = 10000; recalc(); fx.push({ type: 'levelup', e: p, t: 0, d: 800 }); Snd.sfx('hawk'); } },
  ricochet: { name: '튀는 화살', lv: 58, cls: 'hwal', mp: 16, cd: 10000, desc: '화살이 요괴 사이를 다섯 번까지 튄다. 요괴가 하나뿐이면 한 번 되튀어 두 번 맞는다.',
    use() { return chain(7, 4, 5, 1.8, 1.5, true, 'thud', '화살이 튈 요괴가 없다.'); } },
  meteor: { name: '별똥 화살', lv: 66, cls: 'hwal', mp: 28, cd: 38000, desc: '하늘로 쏘아 올린 화살이 별똥이 되어 떨어진다. 가운데 아홉 칸을 아주 크게 치고 둘레까지 불을 붙인다.',
    use() {
      const c = aimSpot(8, 4), t = sq(c[0], c[1], 1), out = ringTiles(c[0], c[1], 2);
      p.atkT = 260; p.atkDir = p.dir; Snd.sfx('toss'); fieldFx(t.concat(out), '255,140,60', 650);
      later(650, () => { blastAt(t.concat(out)); shake = 320; shakeAmp = 5; Snd.sfx('gong'); hitEach(t, 6.5, { burn: 0.3, stun: 500 }); hitEach(out, 2.5, { burn: 0.3 }); });
    } },

  /* 굿의 길 */
  thunder: { name: '벼락 부적', lv: 34, cls: 'gut', mp: 14, cd: 8000, desc: '가까운 요괴에게 벼락이 떨어져 세 칸 안의 다른 요괴로 다섯까지 옮겨붙는다.',
    use() { return chain(6, 3, 5, 2, 1.5, false, 'bolt', '벼락이 떨어질 요괴가 없다.'); } },
  ward: { name: '결계', lv: 42, cls: 'gut', mp: 16, cd: 22000, desc: '선 자리 둘레 두 칸에 일곱 숨 동안 결계를 친다. 안의 요괴는 느려지고, 안에 선 길손은 피해를 덜 받고 기력이 빨리 찬다.',
    use() {
      const cx = p.x, cy = p.y;
      dropFx('ward');
      fieldFx(sq(cx, cy, 2), '143,184,255', 7000, { ward: [cx, cy], edge: true, acc: 0, every: 500, pulse() {
        mobs.forEach((m) => { if (cheb(m, cx, cy) <= 2) m.slow = Math.max(m.slow, 700); });
        if (wardHere() && p.mp < p.mmp && !p.dead) { p.mp = Math.min(p.mmp, p.mp + 1); hudDirty = true; }
      } });
      fx.push({ type: 'ring', e: p, t: 0, d: 600, col: '#8fb8ff' }); Snd.sfx('gong');
    } },
  bloom: { name: '저승꽃', lv: 50, cls: 'gut', mp: 18, cd: 13000, desc: '가까운 요괴 둘레 아홉 칸에 저승꽃을 피운다. 네 숨 동안 여섯 번 시들게 하고, 입힌 피해의 일곱에 하나쯤을 체력으로 되찾는다.',
    use() {
      const c = aimSpot(6, 2), t = sq(c[0], c[1], 1);
      p.atkT = 180; p.atkDir = p.dir; Snd.sfx('bolt');
      fieldFx(t, '190,110,220', 3700, { edge: true, acc: 300, every: 600, pulse() { const r = hitEach(t, 0.7); healBy(r[1] * 0.15); } });
    } },
  general: { name: '신장 부르기', lv: 58, cls: 'gut', mp: 24, cd: 45000, desc: '장군 신령이 열여섯 숨 동안 곁을 지키며 요괴와 그 곁을 크게 친다. 부른 넋과 함께 둘 수 있다.',
    use() {
      for (let i = allies.length - 1; i >= 0; i--) if (allies[i].big) allies.splice(i, 1);
      allies.push({ big: true, life: br('soothe') ? 24000 : 16000, cd: 400, rate: 1000, mult: 1, splash: 0.5, x: p.fx * TS, y: p.fy * TS - 14 });
      fx.push({ type: 'levelup', e: p, t: 0, d: 800 }); Snd.sfx('gong');
    } },
  grandgut: { name: '열두 거리 큰굿', lv: 66, cls: 'gut', mp: 30, cd: 42000, desc: '네 숨 동안 큰굿을 벌인다. 둘레 세 칸을 여덟 번 울리고, 울릴 때마다 체력을 조금 되찾는다. 굿을 하는 동안에는 덜 아프게 맞지만, 걸음을 떼면 굿이 끊긴다.',
    use() { p.buffs.grandgut = 4000; p.gutAcc = 300; p.gutX = p.x; p.gutY = p.y; fx.push({ type: 'levelup', e: p, t: 0, d: 800 }); Snd.sfx('gong'); } },

  /* 가락의 길 */
  jajin: { name: '자진모리', lv: 34, cls: 'garak', mp: 12, cd: 8000, desc: '세 걸음을 몰아 나가며 걸음마다 둘레를 친다. 걸음마다 가락이 하나 쌓인다.',
    use() {
      for (let i = 0; i < 3; i++) later(i * 130, () => {
        if (p.dead || fade.mode) return;
        const d = DIRS[p.dir], nx = p.x + d[0], ny = p.y + d[1];
        if (!blocked(nx, ny, p) && !portalAt.has(K(nx, ny))) { fx.push({ type: 'dash', x0: p.x, y0: p.y, x1: nx, y1: ny, t: 0, d: 160 }); place(p, nx, ny); onArrive(); }
        fx.push({ type: 'spin', e: p, t: 0, d: 260, trail: trailOf() }); Snd.sfx('swing');
        hitEach(around(1), 0.85); addCombo(1);
      });
    } },
  kkwaeng: { name: '꽹과리', lv: 42, cls: 'garak', mp: 12, cd: 12000, desc: '앞으로 부채꼴 아홉 칸에 쇳소리를 터뜨린다. 맞은 요괴는 얼어붙고, 맞힌 만큼 가락이 쌓인다.',
    use() {
      const d = DIRS[p.dir], t = [];
      for (let j = 1; j <= 3; j++) for (let i = 1 - j; i <= j - 1; i++) t.push([p.x + d[0] * j + (d[0] ? 0 : i), p.y + d[1] * j + (d[1] ? 0 : i)]);
      p.atkT = 200; p.atkDir = p.dir; blastAt(t); shake = 200; shakeAmp = 3; Snd.sfx('parry');
      addCombo(hitEach(t, 1.3, { stun: 1300 })[0]);
    } },
  drum: { name: '북 놓기', lv: 50, cls: 'garak', mp: 16, cd: 24000, desc: '앞에 북을 놓는다. 아홉 숨 동안 한 숨마다 북 둘레 두 칸을 울리고, 울림이 요괴에 닿으면 가락이 쌓인다.',
    use() {
      const f = frontTile(), at = wallAt(f[0], f[1]) ? [p.x, p.y] : f, t = sq(at[0], at[1], 2);
      dropFx('drum');
      fx.push({ type: 'prop', x: at[0], y: at[1], spr: SPR.drumTotem, t: 0, d: 9200, drum: true, acc: 500, every: 1000, pulse(me) { me.hop = time; fieldFx(t, '242,196,67', 240); Snd.sfx('thud'); if (hitEach(t, 0.7)[0]) addCombo(1); } });
      Snd.sfx('equip');
    } },
  jisin: { name: '지신밟기', lv: 58, cls: 'garak', mp: 18, cd: 13000, desc: '땅을 세 번 굴러 울림이 한 칸씩 퍼져 나간다. 멀리 퍼질수록 세고, 울림마다 가락이 쌓인다.',
    use() {
      const cx = p.x, cy = p.y;
      fx.push({ type: 'spin', e: p, t: 0, d: 480, trail: 'gold', big: true });
      [1, 2, 3].forEach((r, i) => later(i * 260, () => { const t = ringTiles(cx, cy, r); blastAt(t); shake = 160 + i * 60; shakeAmp = 3; Snd.sfx('thud'); if (hitEach(t, 1.6 + i * 0.2, { stun: 400 })[0]) addCombo(1); }));
    } },
  nanjang: { name: '난장', lv: 66, cls: 'garak', mp: 26, cd: 38000, desc: '쌓인 가락을 모두 쏟아 둘레 세 칸을 뒤흔든다. 가락이 많을수록 세고, 끝나면 여섯 숨 동안 신명이 오른다.',
    use() {
      const k = p.combo; p.combo = 0;
      fx.push({ type: 'spin', e: p, t: 0, d: 600, trail: 'gold', big: true }); blastAt(sq(p.x, p.y, 3)); shake = 360; shakeAmp = 5; Snd.sfx('gong');
      hitEach(around(3), 3.6 + 0.8 * k, { stun: 1000 });
      p.buffs.cheer = Math.max(p.buffs.cheer || 0, 6000); recalc(); hudDirty = true;
    } }
});
SKILL_ORDER.splice(SKILL_ORDER.indexOf('spin') + 1, 0, 'tumble');
SKILL_ORDER.push('rift', 'roar', 'finish', 'pierce', 'sunblade', 'skewer', 'snare', 'eagle', 'ricochet', 'meteor', 'thunder', 'ward', 'bloom', 'general', 'grandgut', 'jajin', 'kkwaeng', 'drum', 'jisin', 'nanjang');
/* 넋 부르기는 신장을 내쫓지 않는다 */
SKILLS.spirit.use = function () { for (let i = allies.length - 1; i >= 0; i--) if (!allies[i].big) allies.splice(i, 1); allies.push({ life: br('soothe') ? 40000 : 20000, cd: 500, x: p.fx * TS, y: p.fy * TS - 14 }); Snd.sfx('gong'); };

/* ----- 그림: 기술 단추와 북 ----- */
(function () {
  const line = '#1c1728', R = {
    tumble: ['............', '....wwww....', '..ww....w...', '.w.......w..', '.w.......w..', 'w......yyyyy', 'w.......yyy.', 'w........y..', '.w..........', '.w......w...', '..ww..ww....', '....ww......'],
    rift: ['EEEEE..EEEEE', 'EEEE.y.EEEEE', 'EEEE.yy.EEEE', 'EEEEE.y.EEEE', 'EEEE.yr.EEEE', 'EEE.yr.EEEEE', 'EEE.y.EEEEEE', 'EEE.yy.EEEEE', 'EEEE.ry.EEEE', 'EEEEE.y.EEEE', 'EEEE.yy.EEEE', 'EEEE.y.EEEEE'],
    roar: ['............', '........y...', '....y....y..', '.rr..y....y.', 'rrrr.y....y.', 'rwwr..y...y.', 'rwwr..y...y.', 'rrrr.y....y.', '.rr..y....y.', '....y....y..', '........y...', '............'],
    finish: ['w...........', 'ww..........', '.www........', '..wwww......', '...rwwww....', '....rrwwww..', '.....rrrwww.', '......rrrrww', '.......rrrrw', '........rrr.', '.........r..', '............'],
    pierce: ['............', '..e....e....', '..e....e....', '..e....e.w..', '..e....e.ww.', 'wwwwwwwwwwww', 'wwwwwwwwwwww', '..e....e.ww.', '..e....e.w..', '..e....e....', '..e....e....', '............'],
    sunblade: ['.....ww.....', '..yy.ww.yy..', '.y...ww...y.', '.y...ww...y.', 'y....ww....y', 'y....ww....y', 'y....ww....y', '.y...ww...y.', '.y..tttt..y.', '..yy.tt.yy..', '....ytty....', '.....tt.....'],
    skewer: ['............', '....rrrr....', '...r....r...', '..r......r..', '..r......r.y', 'eeeeeeeeeeyy', 'eeeeeeeeeeyy', '..r......r.y', '..r......r..', '...r....r...', '....rrrr....', '............'],
    snare: ['............', '...tttttt...', '..t......t..', '.t........t.', '.t........t.', '.t........t.', '..t......t..', '...tttttt...', '.....yy.....', '......tt....', '.......tt...', '........ttt.'],
    eagle: ['............', '............', '...yyyyyy...', '.yy......yy.', 'y...wbbw...y', 'y..wbkkbw..y', 'y..wbkkbw..y', 'y...wbbw...y', '.yy......yy.', '...yyyyyy...', '............', '............'],
    ricochet: ['............', 'e...........', '.e.....r....', '..e...e.e...', '...e.e...e..', '....r.....e.', '...........e', '.........yyy', '..........yy', '...........y', '............', '............'],
    meteor: ['y...........', '.y..y.......', '..y..y......', '...y..y.....', '....yy.y....', '.....yyyy...', '......rrry..', '.....rrwwrr.', '.....rwwwwr.', '.....rwwwwr.', '......rwwr..', '.......rr...'],
    thunder: ['......aaa...', '.....aaa....', '....aaa.....', '...aaa......', '..aaaaaaa...', '.....aaa....', '....aaa.....', '...aaa......', '..aa........', '.aa.........', '.a..........', '............'],
    ward: ['....bbbb....', '..bb....bb..', '.b...aa...b.', '.b...aa...b.', 'b..aaaaaa..b', 'b..aaaaaa..b', 'b....aa....b', 'b....aa....b', '.b...aa...b.', '.b........b.', '..bb....bb..', '....bbbb....'],
    bloom: ['.....pp.....', '....pPPp....', '....pPPp....', '.pp..pp..pp.', 'pPPp.yy.pPPp', 'pPPpyyyypPPp', '.pp..yy..pp.', '....pPPp....', '....pPPp....', '.....gg.....', '....gg......', '...gg.......'],
    general: ['.....rr.....', '.....rr.....', '....yyyy....', '...yyyyyy...', '..yyyyyyyy..', '..yaaaaaay..', '..yakaakay..', '..yaaaaaay..', '..y.aaaa.y..', '.....aa.....', '............', '............'],
    grandgut: ['tttttttttttt', 'rr.yy.bb.gg.', 'rr.yy.bb.gg.', 'rr.yy.bb.gg.', 'rr.yy.bb.gg.', 'rr.yy.bb.gg.', 'rr.yy.bb.gg.', '.r.yy.bb.g..', '.r..y.b..g..', '....y.b.....', '............', '............'],
    jajin: ['............', 'rr........bb', 'rrr......bbb', 'rrrr....bbbb', 'rrrrttttbbbb', 'rrrrttttbbbb', 'rrrrttttbbbb', 'rrrr....bbbb', 'rrr......bbb', 'rr........bb', '............', '............'],
    kkwaeng: ['.........y..', '..yyy...y...', '.yYYYy.....y', 'yYyyyYy..yy.', 'yYyyyYy.....', 'yYyyyYy.yyyy', 'yYyyyYy.....', 'yYyyyYy..yy.', '.yYYYy.....y', '..yyy...y...', '.........y..', '............'],
    drum: ['............', '...wwwwww...', '.wwwwwwwwww.', '.wwwwwwwwww.', '.rwwwwwwwwr.', '.ryrrrrrryr.', '.rrrryyrrrr.', '.ryrrrrrryr.', '.rrrrrrrrrr.', '..rrrrrrrr..', '...tt..tt...', '............'],
    jisin: ['...tttttt...', '.tt......tt.', 't...yyyy...t', 't..y....y..t', 't.y..ww..y.t', 't.y.wwww.y.t', 't.y.wwww.y.t', 't.y..ww..y.t', 't..y....y..t', 't...yyyy...t', '.tt......tt.', '...tttttt...'],
    nanjang: ['.....y......', 'r....y....b.', '.r...y...b..', '..r..y..b...', '...r.y.b....', '....wwww....', 'yyyywwwwyyyy', '....wwww....', '...b.y.r....', '..b..y..r...', '.b...y...r..', 'b....y....r.']
  };
  Object.keys(R).forEach((k) => { SPR.skill[k] = outline(padded(mkf(R[k]), 2), line); });
  SPR.drumTotem = outline(mkf(['..wwwwwwww..', '.wwwwwwwwww.', '.rwwwwwwwwr.', '.ryrrrrrryr.', '.rrrryyrrrr.', '.ryrrrrrryr.', '.rrrrrrrrrr.', '..rrrrrrrr..', '..tt....tt..', '.tt......tt.']), line);
})();

window.HMRX = window.HMRX || {};
Object.assign(window.HMRX, { SLOT_N: SLOT_N, slotsFix: slotsFix, slotSkill: slotSkill, slotPick: slotPick, skillGuard: skillGuard, fx: fx, allies: allies, skillOrder: SKILL_ORDER, knows: knows, hurtPlayer: hurtPlayer, mobRoll: mobRoll, learnNew: learnNew, time: () => time });
