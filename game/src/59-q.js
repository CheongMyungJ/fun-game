/* 해무리뎐 · 일거리: 고을마다 다른 할 일.
   손보기(절구·제단·등불·봉화·종·깃발), 찾기, 지키기, 달리기, 몰이, 쫓아 잡기, 데려오기, 조심히 나르기, 북 재주, 나룻배와 굴 구멍 */

/* ----- 사물 도트 ----- */
(function gigSprites() {
  const mkc = (w, h, fn, bare) => { const c = cv(w, h), g = c.getContext('2d'); fn(pen(g), g); return bare ? c : outline(c, '#1c1728'); };
  const stone = (p, x, y, w, h) => { p(x, y, w, h, '#8d857a'); p(x, y, w, 1, '#b3aa9c'); p(x, y + h - 1, w, 1, '#5f574e'); };
  const flame = (p, x, y) => { p(x, y + 2, 5, 4, '#f08a3c'); p(x + 1, y, 3, 5, '#f2c443'); p(x + 2, y - 2, 1, 4, '#fff1a8'); p(x + 1, y + 3, 3, 2, '#fff8dc'); };
  const G = SPR.gig = {};
  G.mortar = mkc(16, 22, (p) => { stone(p, 3, 11, 10, 9); p(4, 10, 8, 1, '#a39a8c'); p(5, 12, 6, 2, '#3a332d'); p(7, 1, 2, 11, '#ad7842'); p(6, 0, 4, 3, '#7a522d'); p(8, 1, 1, 10, '#c9955c'); });
  G.mortarOn = mkc(16, 22, (p) => { stone(p, 3, 11, 10, 9); p(4, 10, 8, 1, '#a39a8c'); p(5, 12, 6, 2, '#3a332d'); p(1, 19, 11, 2, '#ad7842'); p(0, 18, 3, 4, '#7a522d'); });
  G.altar = mkc(16, 16, (p) => { stone(p, 1, 8, 14, 3); stone(p, 3, 11, 3, 4); stone(p, 10, 11, 3, 4); p(6, 5, 4, 3, '#c48f27'); p(6, 5, 4, 1, '#f2c443'); });
  G.altarOn = mkc(16, 20, (p) => { stone(p, 1, 12, 14, 3); stone(p, 3, 15, 3, 4); stone(p, 10, 15, 3, 4); p(6, 9, 4, 3, '#c48f27'); p(6, 9, 4, 1, '#f2c443'); p(8, 5, 1, 4, '#d8503f'); p(7, 2, 1, 2, '#cdc5b6'); p(8, 0, 1, 2, '#e9e2d2'); p(9, 3, 1, 1, '#cdc5b6'); });
  G.lamp = mkc(18, 34, (p, g) => { g.drawImage(SPR.lantern, 0, 0); p(8, 9, 7, 8, '#3a3340'); p(10, 10, 3, 6, '#54446a'); }, true);
  G.lampOn = SPR.lantern;
  G.beacon = mkc(18, 24, (p) => { stone(p, 2, 14, 14, 9); stone(p, 4, 9, 10, 5); p(6, 6, 6, 3, '#7a522d'); p(5, 7, 8, 1, '#ad7842'); });
  G.beaconOn = mkc(18, 28, (p) => { stone(p, 2, 18, 14, 9); stone(p, 4, 13, 10, 5); p(6, 10, 6, 3, '#7a522d'); p(5, 11, 8, 1, '#ad7842'); flame(p, 6, 3); });
  G.bell = mkc(18, 28, (p) => { p(2, 3, 2, 24, '#7a522d'); p(14, 3, 2, 24, '#7a522d'); p(1, 1, 16, 3, '#9a2e2c'); p(0, 0, 18, 1, '#d8503f'); p(6, 8, 6, 9, '#c48f27'); p(5, 15, 8, 3, '#c48f27'); p(7, 8, 2, 8, '#f2c443'); p(8, 4, 2, 4, '#412a1e'); p(8, 18, 2, 2, '#7a522d'); p(1, 26, 4, 1, '#412a1e'); p(13, 26, 4, 1, '#412a1e'); });
  G.bellOn = mkc(18, 28, (p) => { p(2, 3, 2, 24, '#7a522d'); p(14, 3, 2, 24, '#7a522d'); p(1, 1, 16, 3, '#9a2e2c'); p(0, 0, 18, 1, '#d8503f'); p(6, 8, 6, 9, '#f2c443'); p(5, 15, 8, 3, '#f2c443'); p(7, 8, 2, 8, '#fff1a8'); p(8, 4, 2, 4, '#412a1e'); p(8, 18, 2, 2, '#7a522d'); p(1, 26, 4, 1, '#412a1e'); p(13, 26, 4, 1, '#412a1e'); });
  G.flag = mkc(16, 30, (p) => { p(3, 1, 2, 28, '#7a522d'); p(5, 2, 10, 9, '#1c1728'); p(5, 3, 9, 7, '#9a2e2c'); p(8, 5, 3, 3, '#f4efe3'); p(2, 28, 4, 1, '#412a1e'); });
  G.flagOn = mkc(16, 30, (p) => { p(3, 1, 2, 28, '#7a522d'); p(2, 28, 4, 1, '#412a1e'); p(5, 2, 3, 2, '#9a2e2c'); });
  G.boat = mkc(30, 14, (p) => { p(2, 6, 26, 5, '#7a522d'); p(0, 5, 30, 2, '#ad7842'); p(4, 11, 22, 2, '#412a1e'); p(6, 7, 18, 3, '#9c6d3f'); p(14, 0, 1, 6, '#412a1e'); p(15, 1, 7, 3, '#f4efe3'); });
  G.bush = mkc(16, 14, (p) => { p(1, 5, 14, 8, '#3e7c45'); p(3, 2, 10, 5, '#3e7c45'); p(3, 4, 4, 3, '#62a655'); p(9, 6, 4, 3, '#62a655'); p(6, 9, 3, 2, '#2f6236'); p(11, 3, 2, 2, '#93cc6c'); });
  G.bushOn = mkc(16, 14, (p) => { p(1, 7, 14, 6, '#3e7c45'); p(2, 6, 4, 3, '#62a655'); p(10, 8, 4, 3, '#62a655'); p(5, 1, 6, 6, '#ad7842'); p(6, 3, 4, 3, '#f6d2aa'); p(6, 4, 1, 1, '#1c1728'); p(9, 4, 1, 1, '#1c1728'); p(4, 2, 1, 2, '#ad7842'); p(11, 2, 1, 2, '#ad7842'); });
  G.track = mkc(16, 16, (p) => { [[3, 3], [10, 9]].forEach((q) => { p(q[0], q[1] + 2, 3, 2, 'rgba(60,45,40,.75)'); p(q[0] - 1, q[1], 1, 1, 'rgba(60,45,40,.75)'); p(q[0] + 1, q[1] - 1, 1, 1, 'rgba(60,45,40,.75)'); p(q[0] + 3, q[1], 1, 1, 'rgba(60,45,40,.75)'); }); }, true);
  G.trackOn = mkc(16, 16, (p) => { [[3, 3], [10, 9]].forEach((q) => { p(q[0], q[1] + 2, 3, 2, 'rgba(255,220,120,.9)'); p(q[0] - 1, q[1], 1, 1, 'rgba(255,220,120,.9)'); p(q[0] + 1, q[1] - 1, 1, 1, 'rgba(255,220,120,.9)'); p(q[0] + 3, q[1], 1, 1, 'rgba(255,220,120,.9)'); }); }, true);
  G.pennant = mkc(12, 24, (p) => { p(2, 1, 2, 22, '#7a522d'); p(4, 2, 7, 6, '#f2c443'); p(4, 3, 6, 4, '#fff1a8'); p(1, 22, 4, 1, '#412a1e'); });
  G.jar = SPR.jars; G.jarOn = SPR.jars;
  /* 어린 양과 망아지: 쫓거나 모는 짐승 */
  const lamb = ['................', '..........kkk...', '....kkkkkkwwwk..', '...kwwwwwwwkwk..', '..kwwwwwwwwwwkk.', '..kwwwwwwwwwwk..', '..kwwwwwwwwwk...', '...kwkkkkwwk....', '...kkk..kkkk....', '...kk....kk.....'];
  const foal = ['............kk..', '...........kttk.', '..........kttkk.', '..kkkkkkkkkttk..', '.kTttttttttttk..', 'kTkttttttttttk..', 'k.ktttttttttk...', '..ktkkkkkktk....', '..ktk....ktk....', '..ktk....ktk....', '..kkk....kkk....'];
  SPR.lamb = mkf(lamb); SPR.foal = mkf(foal);
})();

/* ----- 틀 ----- */
const gig = { spots: [], live: {}, t: 0, max: 0, tG: null, race: null, waves: null, escort: null, mem: null, scan: 0, hintT: 0 };
const GIGS = {}, CARRY = [];
function gigDef(map, G) { (GIGS[map] = GIGS[map] || []).push(G); return G; }
const stepNow = (qid) => { const st = Q.active[qid]; return st ? QUESTS[qid].steps[st.step] || null : null; };
const gigOn = (G) => { const s = stepNow(G.q); return !!s && (s.count === G.key || s.flag === G.key || (G.k === 'run' && s.kill === G.mob)); };
const qCheckAll = () => { for (const id in Q.active) qCheck(id); };
const inRect = (e, z) => e.x >= z[0] && e.x <= z[2] && e.y >= z[1] && e.y <= z[3];
function spotShow(s, on) {
  const G = s.G, spr = SPR.gig[on ? G.spr + 'On' : G.spr] || SPR.gig[G.spr];
  s.o.spr = spr; s.o.px = s.x * TS + Math.round((16 - spr.width) / 2); s.o.py = (s.y + 1) * TS - spr.height;
  if (s.l) { const i = lights.indexOf(s.l); if (i >= 0) lights.splice(i, 1); s.l = null; }
  if (on && G.light) { s.l = { x: s.x * TS + 8, y: s.y * TS - 2, r: G.light, glow: G.glow || '255,196,96', always: !!G.always }; lights.push(s.l); }
}
function spotReset(G) {
  flags[G.key] = 0;
  G.pos.forEach((q, i) => { flags[G.key + '_' + i] = 0; });
  gig.spots.forEach((s) => { if (s.G === G) spotShow(s, false); });
}
function gigEnter() {
  gig.spots.length = 0; gig.live = {}; gig.race = null; gig.waves = null; gig.escort = null; gig.mem = null; gig.t = 0; gig.tG = null; gig.scan = 0;
  (GIGS[CUR.id] || []).forEach((G) => {
    if (['use', 'find', 'ward', 'boat'].indexOf(G.k) < 0) return;
    if (G.timed && (flags[G.key] || 0) < G.n) { flags[G.key] = 0; G.pos.forEach((q, i) => { flags[G.key + '_' + i] = 0; }); }
    G.pos.forEach((q, i) => {
      const s = { G: G, i: i, x: q[0], y: q[1], fid: G.key + '_' + i, o: null, l: null }, on = G.k === 'ward' ? !!flags[G.key] : !!flags[s.fid];
      s.o = addObj(SPR.gig[G.spr], q[0], q[1], 0, 0, G.flat ? { sortY: q[1] * TS + 1 } : null);
      spotShow(s, on);
      if (!G.flat) solid[K(q[0], q[1])] = 1;
      lookAt.set(K(q[0], q[1]), [G.name, G.idle || ['지금은 건드릴 까닭이 없다.'], 'gig', s]);
      gig.spots.push(s);
    });
  });
  gigActors();
}
/* 의뢰에 따라 나타나는 짐승과 사람 */
function gigActors() {
  (GIGS[CUR.id] || []).forEach((G) => {
    if (gig.live[G.key]) return;
    if (G.k === 'herd') {
      const got = flags[G.key] || 0;
      if (!gigOn(G) && got < G.n) return;
      gig.live[G.key] = 1;
      for (let i = 0; i < G.n; i++) {
        const pen = i < got, q = pen ? [G.pen[0] + (i % 3), G.pen[1] + Math.floor(i / 3)] : G.pos[i];
        if (blocked(q[0], q[1])) continue;
        const m = makeMob(G.mob, q[0], q[1], null); m.G = G; m.penned = pen;
      }
    } else if (G.k === 'run') {
      if (!gigOn(G)) return;
      gig.live[G.key] = 1;
      const left = G.n - Q.active[G.q].n;
      for (let i = 0; i < left; i++) for (let t = 0; t < 40; t++) {
        const x = ri(G.zone[0], G.zone[2]), y = ri(G.zone[1], G.zone[3]);
        if (blocked(x, y) || inSafe(x, y) || Math.abs(x - p.x) + Math.abs(y - p.y) < 6) continue;
        makeMob(G.mob, x, y, null).G = G; break;
      }
    } else if (G.k === 'escort') {
      const done = !!flags[G.key];
      if (!Q.active[G.q] && !done) return;
      gig.live[G.key] = 1;
      const q = done ? G.home : G.pos[0], def = NPCS[G.npc];
      if (blocked(q[0], q[1])) return;
      npcs.push(ent({ kind: 'npc', id: G.npc, name: def.name, spr: SPR[def.spr], x: q[0], y: q[1], home: null, roam: 0, think: 0 }));
    }
  });
}
function spotUse(s) {
  const G = s.G;
  if (G.k === 'boat') { boatUse(G); return; }
  if (G.k === 'ward') { wardUse(s); return; }
  if (flags[s.fid]) { say(G.name, G.after || ['이미 손을 본 곳이다.']); return; }
  if (!gigOn(G)) { say(G.name, G.idle || ['지금은 건드릴 까닭이 없다.']); return; }
  if (G.clear && mobs.some((m) => !m.def.peace && Math.abs(m.x - s.x) <= G.clear && Math.abs(m.y - s.y) <= G.clear)) { say(G.name, [G.clearLine]); return; }
  const done = flags[G.key] || 0;
  if (G.order && G.order[done] !== s.i) {
    if (!G.soft) { spotReset(G); Snd.sfx('fail'); shake = 200; shakeAmp = 3; }
    say(G.name, [G.wrong]); return;
  }
  if (G.k === 'find' && G.has.indexOf(s.i) < 0) {          // 헛짚었다
    flags[s.fid] = 1;
    const roll = (s.i * 7 + G.n) % 3;
    if (roll === 0) { log(G.miss[0], 'warn'); summon(G.ambush[0], G.ambush[1], s); }
    else if (roll === 1) { const gold = 30 + p.lv * 6; p.gold += gold; hudDirty = true; Snd.sfx('coin'); log(G.miss[1] + ' 엽전 ' + gold + '닢을 얻었다.', 'loot'); }
    else log(G.miss[2], '');
    return;
  }
  flags[s.fid] = 1; flags[G.key] = done + 1; spotShow(s, true);
  Snd.sfx(G.sfx || 'ok'); burst(s.x * TS + 8, s.y * TS, 0, 0, 14, [G.col || '#ffe9a0', '#ffffff'], 1.1);
  log(G.t + ' ' + (done + 1) + '/' + G.n, 'sys');
  if (G.timed && done === 0) { gig.t = gig.max = G.timed * pace(); gig.tG = G; }
  if (G.timed && done + 1 >= G.n) gig.t = 0;
  if (G.ambush && G.k !== 'find') { log(G.ambushLine, 'warn'); summon(G.ambush[0], G.ambush[1], s); }
  if (G.hints && G.hints[done]) say(G.name, [G.hints[done]]);
  qCheckAll(); saveSoon();
}
/* 지키기: 물결처럼 몰려오는 요괴를 버틴다 */
function wardUse(s) {
  const G = s.G;
  if (flags[G.key]) { say(G.name, G.after); return; }
  if (!gigOn(G)) { say(G.name, G.idle); return; }
  if (gig.waves) return;
  say(G.name, G.begin, () => { gig.waves = { G: G, s: s, w: 0, wait: 900 }; Snd.sfx('horn'); });
}
function wavesTick(dt) {
  const W = gig.waves;
  if (!W || p.dead) return;
  if (mobs.some((m) => m.wave)) return;
  W.wait -= dt;
  if (W.wait > 0) return;
  const G = W.G;
  if (W.w >= G.waves.length) {
    flags[G.key] = 1; spotShow(W.s, true); gig.waves = null;
    Snd.sfx('level'); log(G.win, 'g2'); qCheckAll(); saveSoon(); return;
  }
  const wv = G.waves[W.w++];
  log(G.name + ' · ' + ['첫', '둘째', '셋째', '넷째'][W.w - 1] + ' 물결!', 'warn'); Snd.sfx('horn');
  wv.forEach((q) => { for (let i = 0; i < q[1]; i++) for (let t = 0; t < 30; t++) {
    const a = rand() * Math.PI * 2, x = W.s.x + Math.round(Math.cos(a) * ri(4, 6)), y = W.s.y + Math.round(Math.sin(a) * ri(3, 5));
    if (blocked(x, y)) continue;
    const m = makeMob(q[0], x, y, null); m.aggro = true; m.wave = true;
    fx.push({ type: 'puff', x: x * TS + 8, y: y * TS + 6, t: 0, d: 340 }); break;
  } });
  W.wait = 2200;
}
/* 나룻배 */
function boatUse(G) {
  if (G.need && !flags[G.need]) { say(G.name, G.deny); return; }
  if (time - p.lastHit < 4000) { say(G.name, ['싸우는 중에는 배를 띄울 수 없다.']); return; }
  const l = CUR.links[0], west = p.x === l[0] && p.y === l[1], to = west ? [l[2], l[3]] : [l[0], l[1]];
  choose(G.name, G.ask, [{ t: '건너간다', f: () => { Snd.sfx('splash'); travel(CUR.id, to[0], to[1], west ? 'right' : 'left'); } }, { t: '그만둔다', f: null }]);
}
/* 굴 구멍과 달리기 깃발: 발을 디뎠을 때 */
function gigArrive() {
  const R = gig.race;
  if (R) {
    const q = R.G.pos[R.i];
    if (Math.abs(p.x - q[0]) + Math.abs(p.y - q[1]) <= 1) {
      R.i++; Snd.sfx('ok'); burst(q[0] * TS + 8, q[1] * TS, 0, 0, 10, ['#f2c443', '#ffffff'], 1);
      if (R.i >= R.G.pos.length) raceEnd(true); else raceFlag();
    }
  }
  if (CUR.cave || !CUR.links || MAP[p.y][p.x] !== 'h') return;
  const l = CUR.links.find((q) => (q[0] === p.x && q[1] === p.y) || (q[2] === p.x && q[3] === p.y));
  if (!l) return;
  const to = l[0] === p.x && l[1] === p.y ? [l[2], l[3]] : [l[0], l[1]];
  const ex = [[1, 0], [-1, 0], [0, 1], [0, -1]].map((v) => [to[0] + v[0], to[1] + v[1]]).find((q) => !blocked(q[0], q[1], p));
  if (!ex) return;
  fx.push({ type: 'puff', x: p.x * TS + 8, y: p.y * TS + 6, t: 0, d: 340 });
  place(p, ex[0], ex[1]); p.dir = ex[0] > to[0] ? 'right' : ex[0] < to[0] ? 'left' : ex[1] > to[1] ? 'down' : 'up';
  fx.push({ type: 'puff', x: p.x * TS + 8, y: p.y * TS + 6, t: 0, d: 340 });
  Snd.sfx('warp'); palSnap(); keys.dirs.length = 0; tapDir = null;
  if (!flags.warpHint) { flags.warpHint = 1; log('굴 구멍에 빠졌다가 숲 저편으로 튀어나왔다. 잔나비들이 다니는 길이다.', 'sys'); }
}
function gigSpeed() { return CUR.fast && flags[CUR.fast] ? 0.82 : 1; }
/* 달리기 */
function raceFlag() {
  const R = gig.race;
  if (R.o) { objects.splice(objects.indexOf(R.o), 1); lights.splice(lights.indexOf(R.l), 1); R.o = null; }
  if (R.i >= R.G.pos.length) return;
  const q = R.G.pos[R.i];
  R.o = addObj(SPR.gig.pennant, q[0], q[1], 2, 0);
  R.l = { x: q[0] * TS + 8, y: q[1] * TS, r: 34, glow: '255,220,120', always: true }; lights.push(R.l);
}
function raceStart(G) { gig.race = { G: G, i: 0, t: G.time * pace(), o: null, l: null }; raceFlag(); Snd.sfx('horn'); log(G.go, 'sys'); }
function raceEnd(win) {
  const R = gig.race, G = R.G;
  R.i = G.pos.length; raceFlag(); gig.race = null;
  if (!win) { Snd.sfx('fail'); log(G.lose, 'warn'); return; }
  flags[G.key] = 1; if (G.prize) setFlag(G.prize);
  Snd.sfx('level'); log(G.win, 'g2'); qCheckAll(); saveSoon();
}
const RACE_DIR = (dx, dy) => (Math.abs(dy) > Math.abs(dx) * 2 ? '' : dx > 0 ? '동' : '서') + (Math.abs(dx) > Math.abs(dy) * 2 ? '' : dy > 0 ? '남' : '북');
/* 몰이와 쫓아 잡기: 요괴 틀을 빌려 쓰는 순한 짐승 */
function herdThink(m, d) {
  if (m.think > 0) return;
  const G = m.G, wander = () => { m.think = 900 + rand() * 1600; const dn = pick(DIR_NAMES), v = DIRS[dn]; if (rand() < 0.5 && (!m.penned || inRect({ x: m.x + v[0], y: m.y + v[1] }, G.pen))) startMove(m, dn, 420); };
  if (!G || m.penned) { wander(); return; }
  if (inRect(m, G.pen)) {
    m.penned = true; flags[G.key] = (flags[G.key] || 0) + 1;
    Snd.sfx('ok'); floatText(m.fx * TS + 8, m.fy * TS - 10, '매애', '#ffffff'); log(G.t + ' ' + flags[G.key] + '/' + G.n, 'sys');
    qCheckAll(); saveSoon(); return;
  }
  if (G.zone && !inRect(m, G.zone)) { m.think = 220; stepToward(m, (G.pen[0] + G.pen[2]) >> 1, (G.pen[1] + G.pen[3]) >> 1, false); return; }          // 턱을 벗어나면 제 발로 돌아온다
  if (d > 3 || p.dead) { wander(); return; }
  m.think = 150;
  const near = Math.abs(m.x - G.door[0]) + Math.abs(m.y - G.door[1]) <= 4, cx = (G.pen[0] + G.pen[2]) >> 1, cy = (G.pen[1] + G.pen[3]) >> 1;
  if (near ? !stepToward(m, G.door[0] === m.x && G.door[1] === m.y ? cx : G.door[0], G.door[0] === m.x && G.door[1] === m.y ? cy : G.door[1], false) && !stepToward(m, cx, cy, false) : !stepToward(m, p.x, p.y, true)) startMove(m, pick(DIR_NAMES), m.def.speed);
}
function runThink(m, d) {
  if (m.think > 0) return;
  if (d > 5 || p.dead) { m.think = 800 + rand() * 1200; m.ran = 0; if (rand() < 0.5) startMove(m, pick(DIR_NAMES), 380); return; }
  if (time < (m.restT || 0)) { m.think = 150; return; }
  m.think = 40; m.ran = (m.ran || 0) + 1;
  if (m.ran > 13) { m.ran = 0; m.restT = time + 1600; floatText(m.fx * TS + 8, m.fy * TS - 10, '헉헉', '#ffffff'); return; }
  if (!stepToward(m, p.x, p.y, true)) startMove(m, pick(DIR_NAMES), m.def.speed);
}
/* 길 찾기: 사람을 데려올 때 쓴다 */
function pathDir(e, tx, ty, maxR) {
  const seen = new Set([K(e.x, e.y)]), q = [[e.x, e.y, null]];
  for (let i = 0; i < q.length && i < 500; i++) {
    const c = q[i];
    if (Math.abs(c[0] - tx) + Math.abs(c[1] - ty) <= 1) return c[2];
    for (const dn of DIR_NAMES) {
      const v = DIRS[dn], nx = c[0] + v[0], ny = c[1] + v[1], kk = K(nx, ny);
      if (nx < 0 || ny < 0 || nx >= MW || ny >= MH || seen.has(kk) || solid[kk] || Math.abs(nx - e.x) + Math.abs(ny - e.y) > maxR) continue;
      const o = occ.get(kk);
      if (o && o !== p && o !== e) continue;
      seen.add(kk); q.push([nx, ny, c[2] || dn]);
    }
  }
  return null;
}
function escortTick(dt) {
  let E = gig.escort;
  if (!E) {
    const G = (GIGS[CUR.id] || []).find((g) => g.k === 'escort' && gigOn(g)), n = G && npcs.find((x) => x.id === G.npc);
    if (!n || dist(n, p) > 2) return;
    E = gig.escort = { G: G, n: n, think: 0, amb: {} };
    log(n.name + '이(가) 뒤를 따라온다. 너무 앞서가지 말자.', 'sys');
  }
  const G = E.G, n = E.n;
  if (n.moving) return;
  if (inRect(n, G.dest)) {
    flags[G.key] = 1; gig.escort = null; Snd.sfx('level');
    say(n.name, G.thanks, () => { qCheckAll(); saveSoon(); }); return;
  }
  E.think -= dt;
  if (E.think > 0 || busy()) return;
  E.think = 110;
  if (mobs.some((m) => !m.def.peace && m.aggro && dist(m, n) <= 3)) { if (!E.cow) { E.cow = 1; floatText(n.fx * TS + 8, n.fy * TS - 26, '으악!', '#ffffff'); } return; }
  E.cow = 0;
  const d = dist(n, p);
  if (d > 9) { if (!E.far) { E.far = 1; log(n.name + ': 같이 가요! 너무 빨라요!', 'warn'); } return; }
  E.far = 0;
  (G.ambushAt || []).forEach((a, i) => { if (!E.amb[i] && Math.abs(n.x - a[0]) + Math.abs(n.y - a[1]) <= 3) { E.amb[i] = 1; log(G.ambushLine, 'warn'); summon(G.ambush[0], G.ambush[1], n); } });
  if (d <= 1) return;
  const dir = pathDir(n, p.x, p.y, 16);
  if (dir) startMove(n, dir, 215);
}
/* 조심히 나르기: 맞으면 깨진다 */
function gigHurt() {
  CARRY.forEach((C) => {
    const s = stepNow(C.q);
    if (!s || s.talk !== C.to || !(flags[C.key] > 0)) return;
    flags[C.key]--; hudDirty = true;
    floatText(p.fx * TS + 8, p.fy * TS - 30, C.name + ' ' + flags[C.key], '#ffd23f');
    if (!flags[C.key]) log(C.broke, 'warn');
  });
}
/* 북 재주: 보여 준 차례대로 따라 친다 */
function memStart(G) { gig.mem = { G: G, round: 0, seq: [], phase: 'wait', i: 0, t: 500, lit: null, litT: 0, last: 'x', msg: '잘 보고 따라 치자.', won: false }; }
function memTick(dt) {
  const M = gig.mem;
  if (!M) return;
  M.litT -= dt; if (M.litT <= 0) M.lit = null;
  if (M.phase === 'wait') {
    M.t -= dt;
    if (M.t <= 0) { M.seq = []; for (let i = 0; i < 3 + M.round; i++) M.seq.push(pick(DIR_NAMES)); M.phase = 'show'; M.i = 0; M.t = 500; }
  } else if (M.phase === 'show') {
    M.t -= dt;
    if (M.t <= 0) {
      if (M.i >= M.seq.length) { M.phase = 'input'; M.i = 0; M.last = 'x'; M.msg = '이제 길손 차례!'; tapDir = null; }
      else { M.lit = M.seq[M.i++]; M.litT = 360; M.t = 560; Snd.sfx('thud'); }
    }
  } else if (M.phase === 'input') {
    const d = tapDir || currentDir(); tapDir = null;
    if (!d) M.last = null;
    else if (d !== M.last) {
      M.last = d; M.lit = d; M.litT = 220;
      if (d === M.seq[M.i]) {
        Snd.sfx('thud'); M.i++;
        if (M.i >= M.seq.length) { M.round++; M.won = M.round >= M.G.rounds; M.phase = M.won ? 'end' : 'wait'; M.t = 1000; M.msg = M.won ? '얼쑤! 다 맞혔다.' : '좋다! 다음 가락은 더 길다.'; Snd.sfx('ok'); }
      } else { M.phase = 'end'; M.t = 1100; M.msg = '어이쿠, 틀렸다.'; Snd.sfx('fail'); }
    }
  } else {
    M.t -= dt;
    if (M.t <= 0) { gig.mem = null; keys.dirs.length = 0; if (M.won) { flags[M.G.key] = 1; say(M.G.who, M.G.win, () => { qCheckAll(); saveSoon(); }); } else say(M.G.who, M.G.lose); }
  }
}
/* 말 걸기에 끼어드는 일거리 */
function gigTalk(n) {
  for (const C of CARRY) {
    const s = stepNow(C.q);
    if (n.id === C.from && s && s.talk === C.to && !(flags[C.key] > 0)) { flags[C.key] = C.n; hudDirty = true; say(n.name, C.again); return true; }
  }
  const G = (GIGS[CUR.id] || []).find((g) => g.who === n.id && gigOn(g) && !flags[g.key]);
  if (!G) return false;
  if (G.k === 'race') { if (gig.race) say(n.name, ['어서 달리시오! 깃발이 기다리오.']); else choose(n.name, G.ask, [{ t: '달린다', f: () => raceStart(G) }, { t: '조금 있다가', f: null }]); return true; }
  if (G.k === 'mem') { choose(n.name, G.ask, [{ t: '겨뤄 본다', f: () => memStart(Object.assign({ who: n.name }, G)) }, { t: '조금 있다가', f: null }]); return true; }
  return false;
}
function gigTick(dt) {
  if (!CUR) return;
  if (gig.mem) { memTick(dt); return; }
  if (busy() || fade.mode) return;
  if (gig.t > 0) {
    gig.t -= dt;
    if (gig.t <= 0) { gig.t = 0; const G = gig.tG; if (G && (flags[G.key] || 0) < G.n) { spotReset(G); Snd.sfx('fail'); log(G.late, 'warn'); } }
  }
  if (gig.race) { gig.race.t -= dt; if (gig.race.t <= 0) raceEnd(false); }
  wavesTick(dt); escortTick(dt);
  gig.scan -= dt;
  if (gig.scan <= 0) {
    gig.scan = 900; gigActors();
    gig.spots.forEach((s) => {          // 가까이 가면 낌새가 난다
      const G = s.G;
      if (!G.near || flags[s.fid] || !gigOn(G) || (G.has && G.has.indexOf(s.i) < 0) || Math.abs(s.x - p.x) + Math.abs(s.y - p.y) > 4 || time - gig.hintT < 5000) return;
      gig.hintT = time; floatText(s.x * TS + 8, s.y * TS - 14, G.near, '#fff1a8');
    });
  }
}
function drawGig() {
  const W = el.canvas.width, H = el.canvas.height, y = 58;
  if (gig.race) { const R = gig.race, q = R.G.pos[Math.min(R.i, R.G.pos.length - 1)]; label('깃발 ' + R.i + '/' + R.G.pos.length + ' · ' + RACE_DIR(q[0] - p.x, q[1] - p.y) + '쪽 · ' + Math.ceil(R.t / 1000) + '초', W / 2, y, R.t < 8000 ? '#ff7a6b' : '#ffe9a0'); }
  else if (gig.t > 0 && gig.tG) label(gig.tG.tlabel + ' · ' + Math.ceil(gig.t / 1000) + '초', W / 2, y, gig.t < 10000 ? '#ff7a6b' : '#ffe9a0');
  else if (gig.waves) label(gig.waves.G.name + ' 지키기 · 물결 ' + Math.min(gig.waves.w, gig.waves.G.waves.length) + '/' + gig.waves.G.waves.length, W / 2, y, '#ffe9a0');
  const M = gig.mem;
  if (!M) return;
  const cx = Math.round(W / 2), cy = Math.round(H * 0.5), s = 34;
  ctx.fillStyle = 'rgba(20,16,30,.88)'; ctx.fillRect(cx - 96, cy - 92, 192, 176);
  ctx.fillStyle = '#c8a24a'; ctx.fillRect(cx - 96, cy - 92, 192, 1); ctx.fillRect(cx - 96, cy + 83, 192, 1);
  label('북 재주 · 가락 ' + Math.min(M.G.rounds, M.round + 1) + '/' + M.G.rounds, cx, cy - 72, '#ffe9a0');
  [['up', 0, -1], ['left', -1, 0], ['right', 1, 0], ['down', 0, 1]].forEach((q) => {
    const x = cx + q[1] * 42 - s / 2, yy = cy + q[2] * 42 - s / 2 - 6, on = M.lit === q[0];
    ctx.fillStyle = '#412a1e'; ctx.fillRect(x - 2, yy - 2, s + 4, s + 4);
    ctx.fillStyle = on ? '#fff1a8' : '#ad7842'; ctx.fillRect(x, yy, s, s);
    ctx.fillStyle = on ? '#ffffff' : '#e9dcc0'; ctx.fillRect(x + 5, yy + 5, s - 10, s - 10);
    ctx.fillStyle = on ? '#f2c443' : '#9a2e2c'; ctx.fillRect(x + 12, yy + 12, s - 24, s - 24);
  });
  label(M.phase === 'input' ? M.msg + ' ' + M.i + '/' + M.seq.length : M.msg, cx, cy + 74, M.phase === 'end' && !M.won ? '#ff7a6b' : '#cfc6b0');
}
