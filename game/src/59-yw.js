/* 해무리뎐 · 윷놀이, 지도, 명절 현상금 */

/* ----- 윷놀이: 말 하나씩, 스무 칸 한 바퀴. 윷이나 모가 나오거나 상대 말을 잡으면 한 번 더 ----- */
const yut = { on: false, turn: 0, pos: [0, 0], msg: '', wait: 0, sticks: [1, 1, 1, 1], phase: 'ready', again: false, done: null };
const YUT_NAMES = ['모', '도', '개', '걸', '윷'];
function yutStart(done) {
  Object.assign(yut, { on: true, turn: 0, pos: [0, 0], msg: '큰 단추를 눌러 윷을 던진다', wait: 0, phase: 'ready', again: false, done: done, sticks: [1, 1, 1, 1] });
  keys.attack = false; keys.dirs.length = 0; tapDir = null; Snd.sfx('gong');
}
function yutThrow() {
  const s = [0, 1, 2, 3].map(() => (rand() < 0.6 ? 1 : 0)), flats = s[0] + s[1] + s[2] + s[3], steps = flats === 0 ? 5 : flats, who = yut.turn, other = 1 - who;
  yut.sticks = s; yut.pos[who] += steps;
  let again = steps >= 4, txt = (who ? '김서방' : '나') + ' · ' + YUT_NAMES[flats] + '! ' + steps + '칸';
  if (yut.pos[who] > 20) { yut.phase = 'end'; yut.msg = txt + ' · ' + (who ? '김서방의 말이 먼저 났다' : '내 말이 먼저 났다!'); yut.wait = 1700; Snd.sfx(who ? 'fail' : 'level'); return; }
  if (yut.pos[other] > 0 && yut.pos[other] === yut.pos[who]) { yut.pos[other] = 0; again = true; txt += ' · 잡았다!'; Snd.sfx('crit'); } else Snd.sfx('thud');
  if (again) txt += ' · 한 번 더';
  yut.msg = txt; yut.again = again; yut.phase = 'moved'; yut.wait = 1100;
}
function yutPress() { if (yut.on && yut.phase === 'ready' && yut.turn === 0 && yut.wait <= 0) yutThrow(); }
function updateYut(dt) {
  if (!yut.on) return;
  if (yut.wait > 0) { yut.wait -= dt; if (yut.wait > 0) return; }
  if (yut.phase === 'end') { yut.on = false; const d = yut.done, won = yut.pos[0] > 20; yut.done = null; if (d) d(won); return; }
  if (yut.phase === 'moved') { if (!yut.again) yut.turn = 1 - yut.turn; yut.phase = 'ready'; if (yut.turn === 1) yut.wait = 800; else yut.msg += ' · 큰 단추로 던진다'; return; }
  if (yut.phase === 'ready' && yut.turn === 1) yutThrow();
}
function drawYut() {
  if (!yut.on) return;
  const W = el.canvas.width, H = el.canvas.height, s = 22, L = s * 5, X = Math.round((W - L) / 2), Y = Math.round(H * 0.5 - L / 2) - 10;
  const at = (i) => (i <= 0 ? [X + L + 16, Y + L + 16] : i <= 5 ? [X + L, Y + L - i * s] : i <= 10 ? [X + L - (i - 5) * s, Y] : i <= 15 ? [X, Y + (i - 10) * s] : [X + (i - 15) * s, Y + L]);
  ctx.fillStyle = 'rgba(20,16,30,.9)'; ctx.fillRect(X - 34, Y - 44, L + 68, L + 118);
  ctx.fillStyle = '#c8a24a'; ctx.fillRect(X - 34, Y - 44, L + 68, 1); ctx.fillRect(X - 34, Y + L + 73, L + 68, 1);
  label('윷놀이 · 김서방', W / 2, Y - 24, '#ffe9a0');
  for (let i = 1; i <= 20; i++) { const q = at(i), big = i % 5 === 0; ctx.fillStyle = big ? '#c8a24a' : '#6c7280'; ctx.fillRect(q[0] - (big ? 4 : 2), q[1] - (big ? 4 : 2), big ? 8 : 4, big ? 8 : 4); }
  [[1, '#57b8a8'], [0, '#ffd23f']].forEach((q) => { const c = at(Math.min(20, yut.pos[q[0]])), o = q[0] && yut.pos[0] <= 0 && yut.pos[1] <= 0 ? -14 : 0; ctx.fillStyle = '#14101e'; ctx.fillRect(c[0] - 7 + o, c[1] - 7, 14, 14); ctx.fillStyle = q[1]; ctx.fillRect(c[0] - 5 + o, c[1] - 5, 10, 10); });
  yut.sticks.forEach((f, i) => { const x = Math.round(W / 2) - 34 + i * 18, y = Y + Math.round(L / 2) - 22; ctx.fillStyle = '#14101e'; ctx.fillRect(x - 1, y - 1, 12, 46); ctx.fillStyle = f ? '#f1dcae' : '#7a522d'; ctx.fillRect(x, y, 10, 44); if (!f) { ctx.fillStyle = '#412a1e'; ctx.fillRect(x + 2, y + 8, 6, 2); ctx.fillRect(x + 2, y + 21, 6, 2); ctx.fillRect(x + 2, y + 34, 6, 2); } });
  label('나 ' + Math.min(20, yut.pos[0]) + '칸 · 김서방 ' + Math.min(20, yut.pos[1]) + '칸', W / 2, Y + L + 36, '#f1e9d2');
  label(yut.msg, W / 2, Y + L + 58, yut.turn === 0 && yut.phase === 'ready' ? '#9fe08f' : '#cfc6b0');
}
function goblYut(n) {
  if (playsLeft() <= 0) { say(n.name, ['오늘은 윷가락이 다 닳았어. 날이 바뀌면 와.']); return; }
  if (p.gold < 100) { say(n.name, ['엽전 백 닢은 걸어야 판이 서지.']); return; }
  usePlay();
  yutStart((won) => {
    if (won) { p.gold += 100; giveMat('token', playPrize()); gainExp(12 * p.lv); say(n.name, ['모야 윷이야! …졌네, 졌어. 엽전 백 닢에 도깨비 엽전까지 가져가.']); }
    else { p.gold -= 100; say(n.name, ['으하하! 윷은 내가 한 수 위지. 엽전 백 닢은 내 거야.']); }
    hudDirty = true; saveSoon();
  });
}
TALK.gobl = (n) => choose(n.name, pick(['도깨비 엽전은 굴속 궤짝에 있어. 다섯 켜마다 큰 궤짝이 있지.', '굴속 요괴를 거의 다 물리쳐야 아래로 가는 널문이 열려.', '놀이는 하루 세 번까지야. 수수께끼든 씨름이든 윷이든.']), [
  { t: '물건을 본다', f: () => openShop('gobl') },
  { t: '수수께끼 (오늘 ' + playsLeft() + '번 남음)', f: () => riddle(n) },
  { t: '씨름 한 판 (엽전 100닢을 건다)', f: () => goblSsi(n) },
  { t: '윷놀이 한 판 (엽전 100닢을 건다)', f: () => goblYut(n) },
  { t: '그만둔다', f: null }]);

/* ----- 지도: 열두 고을을 차례로 ----- */
function rowsMap() {
  const world = [['solme', '솔메 마을', '쥐의 고을', 'seo_freed', 0], ['nureong1', '누렁들', '소의 고을', 'ox_freed', 1], ['beom1', '범바위골', '범의 고을', 'tiger_freed', 2]]
    .concat(REGIONS.map((R) => [R.id + '1', R.name, R.sub, R.boss.id + '_freed', R.zodiac]));
  const rows = [{ text: '해무리 조각 ' + shardCount() + '/12 · 설화 조각 ' + taleCount() + '/' + TALES.length + ' · 가 본 마을은 장승 길로 오간다.' }];
  world.forEach((q, i) => {
    const been = !!flags['been_' + q[0]] || i === 0, freed = !!flags[q[3]], here = !!CUR && CUR.id.replace(/\d$/, '') === q[0].replace(/\d$/, ''), T = TALES[i];
    rows.push({ title: (i + 1) + '. ' + (been ? q[1] : '아직 모르는 고을'), g: freed ? 1 : 0, on: here, dim: !been,
      sub: (been ? q[2] + ' · ' + SIJIN[q[4]] + '시에 요괴가 사나워진다 · ' + (freed ? '지킴이의 탈을 벗겼다' : '지킴이가 탈을 쓰고 있다') + (T && flags['tale_' + T.id] ? ' · 설화 「' + T.name + '」' : '') : (i && (flags['been_' + world[i - 1][0]] || i === 1) ? world[i - 1][1] + ' 너머에 있다고 한다' : '길이 아직 닿지 않았다')) + (here ? ' · 지금 있는 곳' : '') });
  });
  if (flags.shard12) rows.push({ title: '13. 열세 번째 자리', g: flags.nabi_freed ? 3 : 0, sub: '솔메 서낭나무 뒤의 문 · ' + (flags.ending ? '이야기를 마쳤다' : '그 아이가 기다린다') });
  if (flags.shard1) rows.push({ title: '도깨비 굴', g: 0, sub: '솔메 남쪽 풀밭 끝 · 가장 깊이 내려간 곳 ' + (stats.deep || 0) + '켜' });
  return rows;
}

/* ----- 명절과 절기의 현상금: 그 절기 동안 관아 방에 한 장이 더 붙는다 ----- */
const FEST_BOUNTY = { 0: ['wisp', 6], 4: ['firewisp', 8], 12: ['dok', 10], 18: ['scare', 8] };
function festBounty() {
  const t = termIdx(), ev = SEASON_EV[t], fb = FEST_BOUNTY[t], q = ev ? [ev.mob, 3] : fb;
  if (!q) return null;
  return { mob: q[0], n: q[1], got: 0, taken: false, paid: false, fest: fest() ? fest().name : TERMS[t], gold: p.lv * 60 + 200, exp: Math.round(needExp(p.lv) * 0.12), stone: 3 };
}
