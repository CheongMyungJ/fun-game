// 데굴데굴 — 게임 본체: 입력, 진행, 저장, 화면 전환.

import { parseLevel, initialState, move, solve, isWon, DIRS, DIR_INDEX } from './engine.js';
import { WORLDS } from './levels.js';
import { makeRng, generate } from './generator.js';
import { Renderer } from './render.js';
import { Sound } from './audio.js';

const $ = (id) => document.getElementById(id);
const LEVELS = WORLDS.flatMap((w, wi) => w.levels.map((l, li) => ({ ...l, world: wi, no: li + 1 })));
const INDEX = new Map(LEVELS.map((l, i) => [l.id, i]));
const DIR_WORDS = ['왼쪽으로', '오른쪽으로', '위로', '아래로'];
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let touch = window.matchMedia('(pointer: coarse)').matches;
const idleTip = () => (touch ? '화면을 밀어 판을 기울이세요.' : '방향키로 기울이기 · Z 되돌리기 · R 처음부터 · H 힌트');

/* ---------- 저장 ---------- */

const SAVE_KEY = 'degul-save-v1';
const save = { best: {}, sound: true, last: null, endless: { easy: 0, normal: 0, hard: 0 } };
try {
  const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  if (raw && typeof raw === 'object') {
    Object.assign(save, raw);
    save.best = { ...raw.best };
    save.endless = { easy: 0, normal: 0, hard: 0, ...raw.endless };
  }
} catch { /* 저장소를 못 쓰는 환경이면 이번 판만 기억한다 */ }
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* 위와 같음 */ }
}

function starsFor(moves, par) {
  if (moves <= par) return 3;
  return moves <= par + Math.max(2, Math.ceil(par * 0.3)) ? 2 : 1;
}
// 안 푼 단계를 두 개까지는 건너뛸 수 있다
function isUnlocked(i) {
  let unsolved = 0;
  for (let k = 0; k < i; k++) if (!(LEVELS[k].id in save.best)) unsolved++;
  return unsolved < 3;
}
function firstUnsolved() {
  const i = LEVELS.findIndex((l) => !(l.id in save.best));
  return i < 0 ? LEVELS.length - 1 : i;
}

/* ---------- 상태 ---------- */

const sound = new Sound(save.sound);
const renderer = new Renderer($('board'), { reducedMotion: REDUCED });
const game = { def: null, level: null, state: null, history: [], path: '', won: false, queued: null, chime: 0 };
let tiltTimer = 0;
let winTimer = 0;
let lastBump = 0;

function fit() {
  const wrap = $('board-wrap');
  renderer.resize(wrap.clientWidth - 12, wrap.clientHeight - 16);
}
new ResizeObserver(fit).observe($('board-wrap'));

function setTip(text, kind = '') {
  const el = $('tip');
  el.textContent = text;
  el.dataset.kind = kind;
}
function restTip() {
  setTip(game.def.tip || idleTip());
}

function updateHud() {
  const { def } = game;
  $('world-name').textContent = def.endless ? '무한 모드' : `${def.world + 1}. ${WORLDS[def.world].name}`;
  $('level-name').textContent = def.endless ? TIERS[def.endless].label : `${def.world + 1}-${def.no}`;
  $('moves').textContent = game.history.length;
  $('par').textContent = def.par;
  $('btn-undo').disabled = game.history.length === 0;
  $('btn-reset').disabled = game.history.length === 0;
}

function popcount(v) { let n = 0; for (; v; v &= v - 1) n++; return n; }

function startLevel(def, path = '') {
  clearTimeout(winTimer);
  game.def = def;
  game.level = parseLevel(def.rows);
  game.state = initialState(game.level);
  game.history = [];
  game.path = '';
  game.won = false;
  game.queued = null;
  for (const ch of path) { // 화면이 새로 고쳐졌을 때 하던 판을 그대로 되살린다
    const next = move(game.level, game.state, DIR_INDEX[ch]);
    if (!next) continue;
    game.history.push(game.state);
    game.path += ch;
    game.state = next;
  }
  game.chime = popcount(game.state.holes);
  renderer.setLevel(game.level, game.state);
  fit();
  $('win').hidden = true;
  $('btn-undo').classList.remove('pulse');
  setTilt(-1);
  updateHud();
  restTip();
  if (game.state.lost) warnLost();
  if (!def.endless) { save.last = def.id; persist(); }
}

/* ---------- 기울이기 ---------- */

function setTilt(d) {
  clearTimeout(tiltTimer);
  const el = $('board');
  if (d < 0 || REDUCED) { el.style.transform = ''; return; }
  const { dx, dy } = DIRS[d];
  el.style.transform = `rotateX(${-dy * 7}deg) rotateY(${dx * 7}deg)`;
}

function warnLost() {
  setTip('구슬이 구덩이에 빠졌어요. 되돌리기를 눌러 주세요.', 'warn');
  $('btn-undo').classList.add('pulse');
}

function tilt(d) {
  sound.unlock();
  if (game.won || !$('levels').hidden) return;
  if (renderer.busy) { game.queued = d; return; }
  if (game.state.lost) { sound.play('nope'); warnLost(); return; }
  const rec = {};
  const next = move(game.level, game.state, d, rec);
  setTilt(d);
  if (!next) {
    sound.play('nope');
    tiltTimer = setTimeout(() => setTilt(-1), 150);
    return;
  }
  const prev = game.state;
  game.history.push(prev);
  game.path += DIRS[d].key;
  game.state = next;
  updateHud();
  if ($('tip').dataset.kind) restTip();
  renderer.playMove(rec, prev, next, d, onMoveEvent, onMoveDone);
}

function onMoveEvent(ev) {
  if (ev.type === 'rest') {
    const now = performance.now();
    if (ev.why === 'sticky') sound.play('sticky');
    else if (now - lastBump > 35) {
      lastBump = now;
      sound.play(ev.why === 'mover' ? 'clack' : 'bump', ev.run);
    }
  } else if (ev.type === 'hole') sound.play('hole', game.chime++);
  else sound.play(ev.type);
}

function onMoveDone() {
  setTilt(-1);
  if (game.state.lost) { game.queued = null; warnLost(); return; }
  if (isWon(game.level, game.state)) { win(); return; }
  if (game.queued !== null) {
    const d = game.queued;
    game.queued = null;
    tilt(d);
  }
}

function undo() {
  sound.unlock();
  if (renderer.busy || !$('levels').hidden) return;
  if (!game.history.length) { sound.play('nope'); return; }
  clearTimeout(winTimer);
  game.state = game.history.pop();
  game.path = game.path.slice(0, -1);
  game.won = false;
  game.queued = null;
  game.chime = popcount(game.state.holes);
  renderer.setState(game.state);
  renderer.clearHint();
  $('win').hidden = true;
  $('btn-undo').classList.remove('pulse');
  sound.play('undo');
  updateHud();
  restTip();
}

function reset() {
  sound.unlock();
  if (!$('levels').hidden) return;
  if (!game.history.length) { sound.play('nope'); return; }
  sound.play('reset');
  startLevel(game.def);
}

function hint() {
  sound.unlock();
  if (game.won || renderer.busy || !$('levels').hidden) return;
  if (game.state.lost) { warnLost(); return; }
  const found = solve(game.level, game.state);
  if (found.path) {
    const d = DIR_INDEX[found.path[0]];
    renderer.showHint(d);
    sound.play('hint');
    setTip(`${DIR_WORDS[d]} 기울여 보세요. 여기서 ${found.path.length}수면 풀립니다.`, 'hint');
    return;
  }
  // 이미 막힌 상태다. 얼마나 되돌려야 다시 풀 수 있는지 찾는다 (한번 막히면 계속 막혀 있으므로 이분 탐색)
  let lo = 0, hi = game.history.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (solve(game.level, game.history[mid]).path !== null) lo = mid; else hi = mid - 1;
  }
  const back = game.history.length - lo;
  sound.play('nope');
  setTip(`지금 상태로는 풀 수 없어요. ${back}번 되돌리면 다시 길이 있습니다.`, 'warn');
  $('btn-undo').classList.add('pulse');
}

/* ---------- 클리어 ---------- */

function win() {
  game.won = true;
  const { def } = game;
  const moves = game.history.length;
  const stars = starsFor(moves, def.par);
  let record = false;
  if (def.endless) save.endless[def.endless]++;
  else {
    const before = save.best[def.id];
    record = before !== undefined && moves < before;
    if (before === undefined || moves < before) save.best[def.id] = moves;
  }
  persist();
  renderer.celebrate();
  sound.play('win');
  winTimer = setTimeout(() => showWin(moves, stars, record), REDUCED ? 200 : 700);
}

function showWin(moves, stars, record) {
  const { def } = game;
  const i = INDEX.get(def.id);
  const last = !def.endless && i === LEVELS.length - 1;
  const allDone = LEVELS.every((l) => l.id in save.best);
  $('win-title').textContent = last && allDone ? '전부 깼어요!' : stars === 3 ? '완벽해요!' : '클리어!';
  let text = `${moves}수 만에 풀었어요.`;
  if (moves <= def.par) text += ' 가장 짧은 풀이입니다.';
  else text += ` 가장 짧은 풀이는 ${def.par}수예요.`;
  if (record) text += ' 내 기록을 새로 썼어요.';
  if (last && allDone) text += ' 무한 모드에서 새 퍼즐을 계속 풀 수 있어요.';
  $('win-text').textContent = text;
  [...$('win-stars').children].forEach((el, k) => {
    el.classList.remove('on');
    el.style.animationDelay = `${k * 160}ms`;
    if (k < stars) {
      void el.offsetWidth;
      el.classList.add('on');
      setTimeout(() => { if (!$('win').hidden) sound.play('star', k); }, k * 160 + 60);
    }
  });
  $('btn-next').textContent = def.endless ? '새 퍼즐' : last ? '단계 목록' : '다음 단계';
  $('win').hidden = false;
  $('btn-next').focus({ preventScroll: true });
}

function next() {
  const { def } = game;
  if (def.endless) { startEndless(def.endless); return; }
  const i = INDEX.get(def.id);
  if (i === LEVELS.length - 1) { $('win').hidden = true; openLevels(); return; }
  startLevel(LEVELS[i + 1]);
}

/* ---------- 무한 모드 ---------- */

const TIERS = {
  easy: { label: '쉬움', sizes: [[5, 5], [6, 5], [5, 6]], walls: [2, 5], marbles: ['ab', 'aa', 'ab'], par: [4, 6], extras: [0, 1], maxStates: 4000 },
  normal: { label: '보통', sizes: [[6, 6], [6, 5], [7, 5]], walls: [3, 6], marbles: ['ab', 'aab', 'abc'], par: [7, 9], extras: [1, 2], maxStates: 8000 },
  hard: { label: '어려움', sizes: [[7, 7], [7, 6], [6, 7]], walls: [4, 8], marbles: ['abc', 'aabc', 'abcd'], par: [10, 13], extras: [2, 3], maxStates: 12000 },
};
// 장치는 그것을 가르쳐 주는 월드가 열린 뒤에만 나온다
const EXTRAS = [
  { world: 1, add: (s, rng) => { s.pits = 2; s.crates = rng() < 0.6 ? 1 : 0; } },
  { world: 2, add: (s) => { s.sticky = 2; } },
  { world: 3, add: (s) => { s.crumbles = 2; } },
  { world: 4, add: (s) => { s.portals = 1; } },
  { world: 5, add: (s) => { s.gates = 2; } },
];

function endlessSpec(tier, rng) {
  const t = TIERS[tier];
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const [w, h] = pick(t.sizes);
  const spec = { w, h, walls: t.walls, marbles: pick(t.marbles), maxStates: t.maxStates };
  spec.par = [t.par[0], t.par[0] + Math.floor(rng() * (t.par[1] - t.par[0] + 1))];
  const open = EXTRAS.filter((e) => isUnlocked(INDEX.get(`${e.world + 1}-1`)));
  const count = Math.min(open.length, t.extras[0] + Math.floor(rng() * (t.extras[1] - t.extras[0] + 1)));
  for (let k = 0; k < count; k++) open.splice(Math.floor(rng() * open.length), 1)[0].add(spec, rng);
  return spec;
}

let making = false;
async function startEndless(tier) {
  if (making) return;
  making = true;
  closeLevels();
  $('win').hidden = true;
  $('busy').hidden = false;
  const pause = () => new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  const rng = makeRng((Math.random() * 2 ** 32) >>> 0);
  let found = null;
  for (let attempt = 0; attempt < 60 && !found; attempt++) {
    found = generate(endlessSpec(tier, rng), rng, { restarts: 1, steps: 200 });
    await pause();
  }
  $('busy').hidden = true;
  making = false;
  if (!found) { setTip('퍼즐을 만들지 못했어요. 다시 눌러 주세요.', 'warn'); return; }
  startLevel({ id: 'endless', endless: tier, rows: found.rows, par: found.par });
}

/* ---------- 단계 목록 ---------- */

const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

function buildLevels() {
  const list = $('level-list');
  list.textContent = '';
  let total = 0;
  WORLDS.forEach((world, wi) => {
    const sec = document.createElement('section');
    sec.className = 'world';
    const solved = world.levels.filter((l) => l.id in save.best).length;
    sec.innerHTML = `<h2><span class="world-no">${wi + 1}</span>${world.name}<small>${solved} / ${world.levels.length}</small></h2><p>${world.intro}</p>`;
    const grid = document.createElement('div');
    grid.className = 'level-grid';
    world.levels.forEach((l, li) => {
      const i = INDEX.get(l.id);
      const open = isUnlocked(i);
      const best = save.best[l.id];
      const stars = best === undefined ? 0 : starsFor(best, l.par);
      total += stars;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level' + (open ? '' : ' locked') + (game.def && game.def.id === l.id ? ' current' : '');
      btn.dataset.id = l.id;
      if (open) {
        btn.setAttribute('aria-label', `${wi + 1}-${li + 1}단계, 별 ${stars}개`);
        btn.innerHTML = `<span>${li + 1}</span><span class="level-stars">${[0, 1, 2].map((k) => `<i class="star${k < stars ? ' on' : ''}"></i>`).join('')}</span>`;
      } else {
        btn.setAttribute('aria-label', `${wi + 1}-${li + 1}단계, 잠김`);
        btn.setAttribute('aria-disabled', 'true');
        btn.innerHTML = `<span>${li + 1}</span>${LOCK}`;
      }
      grid.append(btn);
    });
    sec.append(grid);
    list.append(sec);
  });

  const sec = document.createElement('section');
  sec.className = 'world';
  sec.innerHTML = '<h2>무한 모드</h2><p>누를 때마다 새 퍼즐을 만들어 드려요. 지금까지 배운 장치만 나옵니다.</p>';
  const grid = document.createElement('div');
  grid.className = 'endless-grid';
  for (const [tier, t] of Object.entries(TIERS)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tier';
    btn.dataset.tier = tier;
    btn.innerHTML = `<span>${t.label}</span><small>${save.endless[tier]}개 풀었어요</small>`;
    grid.append(btn);
  }
  sec.append(grid);
  list.append(sec);

  $('total-stars').textContent = total;
  $('total-max').textContent = `/ ${LEVELS.length * 3}`;
}

function openLevels() {
  buildLevels();
  $('levels').hidden = false;
  const cur = $('level-list').querySelector('.level.current');
  (cur || $('btn-close-levels')).focus({ preventScroll: true });
  if (cur) cur.closest('.world').scrollIntoView({ block: 'center' });
}
function closeLevels() { $('levels').hidden = true; }

$('level-list').addEventListener('click', (e) => {
  sound.unlock();
  const tierBtn = e.target.closest('.tier');
  if (tierBtn) { sound.play('tap'); startEndless(tierBtn.dataset.tier); return; }
  const btn = e.target.closest('.level');
  if (!btn) return;
  if (btn.classList.contains('locked')) {
    sound.play('nope');
    btn.classList.remove('shake');
    void btn.offsetWidth;
    btn.classList.add('shake');
    return;
  }
  sound.play('tap');
  closeLevels();
  startLevel(LEVELS[INDEX.get(btn.dataset.id)]);
});

/* ---------- 입력 ---------- */

const KEYS = {
  ArrowLeft: 0, ArrowRight: 1, ArrowUp: 2, ArrowDown: 3,
  a: 0, d: 1, w: 2, s: 3, A: 0, D: 1, W: 2, S: 3,
  ㅁ: 0, ㅇ: 1, ㅈ: 2, ㄴ: 3, // 한글 자판 상태에서도 WASD 가 먹게
};
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const sheetOpen = !$('levels').hidden;
  if (e.key === 'Escape') {
    if (sheetOpen) closeLevels();
    else if (!$('win').hidden) $('win').hidden = true;
    else openLevels();
    e.preventDefault();
    return;
  }
  if (sheetOpen) return;
  if (!$('win').hidden) {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'n' || e.key === 'N') {
      if (document.activeElement === $('btn-again')) return;
      e.preventDefault();
      next();
    }
    return;
  }
  if (e.key in KEYS) { e.preventDefault(); tilt(KEYS[e.key]); return; }
  const k = e.key.toLowerCase();
  if (k === 'z' || k === 'u' || k === 'ㅋ' || e.key === 'Backspace') { e.preventDefault(); undo(); }
  else if (k === 'r' || k === 'ㄱ') reset();
  else if (k === 'h' || k === 'ㅗ') hint();
  else if (k === 'm' || k === 'ㅡ') toggleSound();
});

let drag = null;
const stage = $('stage');
stage.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  if (e.pointerType === 'touch' && !touch) { touch = true; if (!$('tip').dataset.kind) restTip(); }
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId, fired: false };
});
stage.addEventListener('pointermove', (e) => {
  if (!drag || drag.fired || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.hypot(dx, dy) < 22) return;
  drag.fired = true;
  tilt(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 0 : 1) : dy < 0 ? 2 : 3);
});
const endDrag = () => { drag = null; };
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);
stage.addEventListener('pointerleave', endDrag);

function toggleSound() {
  save.sound = !save.sound;
  sound.enabled = save.sound;
  $('btn-sound').setAttribute('aria-pressed', String(save.sound));
  persist();
  sound.unlock();
  sound.play('tap');
}

$('btn-undo').addEventListener('click', undo);
$('btn-reset').addEventListener('click', reset);
$('btn-hint').addEventListener('click', hint);
$('btn-sound').addEventListener('click', toggleSound);
$('btn-levels').addEventListener('click', () => { sound.unlock(); sound.play('tap'); openLevels(); });
$('btn-close-levels').addEventListener('click', () => { sound.play('tap'); closeLevels(); });
$('btn-next').addEventListener('click', () => { sound.play('tap'); next(); });
$('btn-again').addEventListener('click', () => { sound.play('tap'); startLevel(game.def); });
$('btn-sound').setAttribute('aria-pressed', String(save.sound));

/* ---------- 시작 ---------- */

function start(data) {
  let def = null;
  if (data && data.def) def = data.def.endless ? data.def : LEVELS[INDEX.get(data.def.id)];
  if (!def) {
    const lastIdx = INDEX.get(save.last);
    def = lastIdx !== undefined && !(save.last in save.best) && isUnlocked(lastIdx) ? LEVELS[lastIdx] : LEVELS[firstUnsolved()];
  }
  startLevel(def, (data && data.path) || '');
}

// 게임이 열려 있는 채로 페이지가 갱신돼도 하던 판을 잃지 않게 한다 (호스트가 지원할 때만)
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ def: game.def.endless ? game.def : { id: game.def.id }, path: game.path }));
if (hot && hot.ready) hot.ready(start);
else start((hot && hot.data) || {});
