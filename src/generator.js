// 데굴데굴 — 퍼즐 생성기.
// 무작위 판을 만들고, 풀이 탐색기로 채점하면서 조금씩 고쳐 목표 난이도에 맞춘다.
// 레벨 제작 도구(tools/gen.mjs)와 게임 안의 무한 모드가 함께 쓴다.

import { parseLevel, initialState, move, solve, isWon, stateKey, DIR_INDEX } from './engine.js';

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const int = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const GATES = '<>^v';

const toRows = (grid) => grid.map((r) => r.join(''));

function emptyCells(grid) {
  const out = [];
  for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[0].length; x++) if (grid[y][x] === '.') out.push([x, y]);
  return out;
}

function place(grid, rng, ch) {
  const cells = emptyCells(grid);
  if (!cells.length) return false;
  const [x, y] = pick(rng, cells);
  grid[y][x] = ch;
  return true;
}

// 벽이 아닌 칸이 모두 이어져 있는지
function connected(grid) {
  const h = grid.length, w = grid[0].length;
  let start = -1, total = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (grid[y][x] !== '#') { total++; if (start < 0) start = y * w + x; }
  if (start < 0) return false;
  const seen = new Uint8Array(w * h);
  const stack = [start];
  seen[start] = 1;
  let count = 0;
  while (stack.length) {
    const p = stack.pop();
    count++;
    const x = p % w, y = (p / w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || grid[ny][nx] === '#') continue;
      const q = ny * w + nx;
      if (!seen[q]) { seen[q] = 1; stack.push(q); }
    }
  }
  return count === total;
}

function randomGrid(spec, rng) {
  const { w, h } = spec;
  for (let attempt = 0; attempt < 50; attempt++) {
    const grid = Array.from({ length: h }, () => new Array(w).fill('.'));
    const walls = int(rng, spec.walls[0], spec.walls[1]);
    for (let i = 0; i < walls; i++) place(grid, rng, '#');
    if (!connected(grid)) continue;
    for (const ch of spec.marbles) { place(grid, rng, ch); place(grid, rng, ch.toUpperCase()); }
    for (let i = 0; i < (spec.crates || 0); i++) place(grid, rng, 'x');
    for (let i = 0; i < (spec.pits || 0); i++) place(grid, rng, 'o');
    for (let i = 0; i < (spec.sticky || 0); i++) place(grid, rng, '~');
    for (let i = 0; i < (spec.crumbles || 0); i++) place(grid, rng, '%');
    for (let i = 0; i < (spec.portals || 0); i++) { place(grid, rng, String(i + 1)); place(grid, rng, String(i + 1)); }
    for (let i = 0; i < (spec.gates || 0); i++) place(grid, rng, pick(rng, [...GATES]));
    return grid;
  }
  return null;
}

function mutate(grid, spec, rng) {
  const h = grid.length, w = grid[0].length;
  const g = grid.map((r) => r.slice());
  for (let tries = 0; tries < 20; tries++) {
    const x = int(rng, 0, w - 1), y = int(rng, 0, h - 1);
    const ch = g[y][x];
    const roll = rng();
    if (ch === '.') {
      // 빈 칸: 벽을 세우거나, 다른 곳의 무언가를 여기로 옮긴다
      if (roll < 0.3) {
        const count = g.flat().filter((c) => c === '#').length;
        if (count >= spec.walls[1]) continue;
        g[y][x] = '#';
        if (!connected(g)) { g[y][x] = '.'; continue; }
        return g;
      }
      const sx = int(rng, 0, w - 1), sy = int(rng, 0, h - 1);
      const src = g[sy][sx];
      if (src === '.' || src === '#') continue;
      g[y][x] = src; g[sy][sx] = '.';
      return g;
    }
    if (ch === '#') {
      const count = g.flat().filter((c) => c === '#').length;
      if (roll < 0.5) {
        if (count <= spec.walls[0]) continue;
        g[y][x] = '.';
        return g;
      }
      // 벽을 다른 빈 칸으로 옮긴다
      const cells = emptyCells(g);
      if (!cells.length) continue;
      const [nx, ny] = pick(rng, cells);
      g[y][x] = '.'; g[ny][nx] = '#';
      if (!connected(g)) { g[y][x] = '#'; g[ny][nx] = '.'; continue; }
      return g;
    }
    if (GATES.includes(ch) && roll < 0.5) {
      g[y][x] = pick(rng, [...GATES].filter((c) => c !== ch));
      return g;
    }
    const cells = emptyCells(g);
    if (!cells.length) continue;
    const [nx, ny] = pick(rng, cells);
    g[ny][nx] = ch; g[y][x] = '.';
    return g;
  }
  return g;
}

function quickEval(rows, spec) {
  const level = parseLevel(rows);
  const start = initialState(level);
  // 첫 수에 바로 들어가는 구슬이 있으면 싱겁다
  if (spec.par[0] >= 4) {
    for (let d = 0; d < 4; d++) {
      const s = move(level, start, d);
      if (s && s.holes) return { ok: false };
    }
  }
  const r = solve(level, start, spec.maxStates || 20000);
  if (!r.path) return { ok: false };
  return { ok: true, par: r.path.length, path: r.path, level };
}

function parWithout(rows, from, to, maxStates) {
  const swapped = rows.map((r) => [...r].map((c) => (from.includes(c) ? to : c)).join(''));
  const level = parseLevel(swapped);
  const r = solve(level, initialState(level), maxStates);
  return r.path ? r.path.length : r.capped ? NaN : Infinity;
}

// 넣어 둔 장치가 정말 풀이에 영향을 주는지. 없어도 그만인 장식은 걸러 낸다.
export function featuresMatter(rows, par, maxStates = 40000) {
  const text = rows.join('');
  const changes = (from, to) => {
    const p = parWithout(rows, from, to, maxStates);
    return !Number.isNaN(p) && p !== par;
  };
  if (text.includes('x') && !changes('x', '.')) return false;
  if (text.includes('o') && !changes('o', '.')) return false;
  if (text.includes('~') && !changes('~', '.')) return false;
  if (text.includes('%') && !(changes('%', '.') && changes('%', '#'))) return false;
  if (text.includes('1') && !changes('1', '.')) return false;
  if (text.includes('2') && !changes('2', '.')) return false;
  if (/[<>^v]/.test(text) && !changes('<>^v', '.')) return false;
  return true;
}

// 판 전체를 탐색해 난이도 가늠용 수치를 낸다.
export function analyze(rows, maxStates = 60000) {
  const level = parseLevel(rows);
  const start = initialState(level);
  const index = new Map([[stateKey(level, start), 0]]);
  const states = [start];
  const depth = [0];
  const next = []; // 상태마다 [d0,d1,d2,d3] → 상태 번호, -1 제자리, -2 실패
  const wins = [];
  let capped = false;
  for (let head = 0; head < states.length; head++) {
    const cur = states[head];
    const row = [-1, -1, -1, -1];
    next.push(row);
    if (isWon(level, cur)) { wins.push(head); continue; }
    for (let d = 0; d < 4; d++) {
      const nxt = move(level, cur, d);
      if (!nxt) continue;
      if (nxt.lost) { row[d] = -2; continue; }
      const key = stateKey(level, nxt);
      let j = index.get(key);
      if (j === undefined) {
        if (states.length >= maxStates) { capped = true; continue; }
        j = states.length;
        index.set(key, j);
        states.push(nxt); depth.push(depth[head] + 1);
      }
      row[d] = j;
    }
  }
  if (!wins.length) return { solvable: false, states: states.length, capped };

  // 거꾸로 훑어 "아직 풀 수 있는" 상태를 표시한다
  const rev = states.map(() => []);
  next.forEach((row, i) => row.forEach((j) => { if (j >= 0) rev[j].push(i); }));
  const live = new Uint8Array(states.length);
  const stack = [...wins];
  for (const i of wins) live[i] = 1;
  while (stack.length) {
    const i = stack.pop();
    for (const p of rev[i]) if (!live[p]) { live[p] = 1; stack.push(p); }
  }
  let liveCount = 0;
  for (let i = 0; i < live.length; i++) liveCount += live[i];

  const par = Math.min(...wins.map((i) => depth[i]));
  return { solvable: true, par, states: states.length, live: liveCount / states.length, capped, next, winSet: new Set(wins) };
}

// 아무렇게나 기울여도 풀리는 비율. 낮을수록 생각이 필요한 판이다.
export function randomWalkRate(an, rng, walks = 400) {
  const limit = an.par * 4 + 8;
  let solved = 0;
  for (let k = 0; k < walks; k++) {
    let i = 0;
    for (let step = 0; step < limit && !an.winSet.has(i); step++) {
      const options = an.next[i].filter((j) => j !== -1);
      if (!options.length) break;
      const j = pick(rng, options);
      if (j === -2) break;
      i = j;
    }
    if (an.winSet.has(i)) solved++;
  }
  return solved / walks;
}

// 풀이를 따라가며 어떤 일이 일어나는지 센다.
export function pathEvents(rows, path) {
  const level = parseLevel(rows);
  const ev = { fill: 0, sticky: 0, broken: 0, tele: 0, gate: 0, block: 0 };
  let s = initialState(level);
  for (const ch of path) {
    const rec = {};
    const nxt = move(level, s, DIR_INDEX[ch], rec);
    if (!nxt) continue;
    ev.broken += rec.broken.length;
    for (let i = 0; i < level.n; i++) {
      if (rec.ends[i] && rec.ends[i].type === 'fill') ev.fill++;
      if (rec.rests[i]) {
        if (rec.rests[i].why === 'sticky') ev.sticky++;
        if (rec.rests[i].why === 'mover') ev.block++;
      }
      for (const seg of rec.tracks[i]) {
        if (seg.tele >= 0) ev.tele++;
        if (level.gateAt[seg.to] >= 0) ev.gate++;
      }
    }
    s = nxt;
  }
  return ev;
}

/*
  spec: {
    w, h, walls:[최소,최대], marbles:'aab',
    crates, pits, sticky, crumbles, portals, gates,   (개수, 생략하면 0)
    par:[최소,최대], maxStates,
    require:['fill','sticky',…]   풀이 안에서 꼭 일어나야 하는 일 (pathEvents 의 이름)
  }
  반환: { rows, par, path } | null
*/
export function generate(spec, rng, { restarts = 40, steps = 250 } = {}) {
  const [lo, hi] = spec.par;
  const score = (ev) => (!ev.ok ? -1 : ev.par <= hi ? ev.par : hi - (ev.par - hi) * 0.5);
  let best = null;
  for (let r = 0; r < restarts; r++) {
    let grid = randomGrid(spec, rng);
    if (!grid) continue;
    let ev = quickEval(toRows(grid), spec);
    let sc = score(ev);
    for (let i = 0; i < steps; i++) {
      const cand = mutate(grid, spec, rng);
      const ce = quickEval(toRows(cand), spec);
      const cs = score(ce);
      if (cs >= sc) { grid = cand; ev = ce; sc = cs; }
      if (ev.ok && ev.par === hi) break;
    }
    if (!ev.ok || ev.par < lo || ev.par > hi) continue;
    const rows = toRows(grid);
    if (!featuresMatter(rows, ev.par)) continue;
    if (spec.require) {
      const happened = pathEvents(rows, ev.path);
      if (spec.require.some((name) => !happened[name])) continue;
    }
    if (!best || ev.par > best.par) best = { rows, par: ev.par, path: ev.path };
    if (best.par === hi) break;
  }
  return best;
}
