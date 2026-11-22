// 데굴데굴 — 규칙 엔진과 풀이 탐색기.
// 화면과 무관한 순수 로직이라 브라우저와 Node(레벨 생성·검증 도구)에서 함께 쓴다.

export const DIRS = [
  { key: 'L', dx: -1, dy: 0 },
  { key: 'R', dx: 1, dy: 0 },
  { key: 'U', dx: 0, dy: -1 },
  { key: 'D', dx: 0, dy: 1 },
];
export const DIR_INDEX = { L: 0, R: 1, U: 2, D: 3 };

export const MARBLE = 0;
export const CRATE = 1;

const MARBLE_CHARS = 'abcd';
const HOLE_CHARS = 'ABCD';
const GATE_CHARS = '<>^v'; // DIRS 순서와 같다
const PORTAL_CHARS = '12';

/*
  맵 문자 (테두리 벽은 쓰지 않는다. 판 바깥은 항상 벽이다)
    .  바닥          #  벽
    a~d 구슬         A~D 같은 색 구멍
    x  상자          o  구덩이
    ~  끈끈이        %  금 간 돌
    1,2 포털(짝)     < > ^ v 일방통행
*/
export function parseLevel(rows) {
  const h = rows.length;
  const w = rows[0].length;
  const size = w * h;
  const level = {
    w, h, size, rows,
    wallAt: new Uint8Array(size),
    stickyAt: new Uint8Array(size),
    holeAt: new Int8Array(size).fill(-1),
    pitAt: new Int8Array(size).fill(-1),
    crumbleAt: new Int8Array(size).fill(-1),
    gateAt: new Int8Array(size).fill(-1),
    portalTo: new Int16Array(size).fill(-1),
    portalId: new Int8Array(size).fill(-1),
    holes: [],     // { at, color }
    pits: [],      // at
    crumbles: [],  // at
    kinds: [],     // 움직이는 것마다 MARBLE | CRATE
    colors: [],    // 구슬 색 번호, 상자는 -1
    startPos: [],
    groups: [],    // 서로 바꿔도 같은 상태인 것들의 묶음
    marbleCount: 0,
  };
  const portalCells = {};
  for (let y = 0; y < h; y++) {
    if (rows[y].length !== w) throw new Error(`줄 길이가 다릅니다: ${y}번째 줄`);
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      const at = y * w + x;
      if (ch === '.') continue;
      if (ch === '#') level.wallAt[at] = 1;
      else if (ch === '~') level.stickyAt[at] = 1;
      else if (ch === 'o') { level.pitAt[at] = level.pits.length; level.pits.push(at); }
      else if (ch === '%') { level.crumbleAt[at] = level.crumbles.length; level.crumbles.push(at); }
      else if (ch === 'x') { level.kinds.push(CRATE); level.colors.push(-1); level.startPos.push(at); }
      else if (MARBLE_CHARS.includes(ch)) {
        level.kinds.push(MARBLE); level.colors.push(MARBLE_CHARS.indexOf(ch)); level.startPos.push(at);
        level.marbleCount++;
      } else if (HOLE_CHARS.includes(ch)) {
        level.holeAt[at] = level.holes.length;
        level.holes.push({ at, color: HOLE_CHARS.indexOf(ch) });
      } else if (GATE_CHARS.includes(ch)) level.gateAt[at] = GATE_CHARS.indexOf(ch);
      else if (PORTAL_CHARS.includes(ch)) {
        (portalCells[ch] ||= []).push(at);
        level.portalId[at] = PORTAL_CHARS.indexOf(ch);
      } else throw new Error(`알 수 없는 문자 '${ch}' (${x},${y})`);
    }
  }
  for (const [ch, cells] of Object.entries(portalCells)) {
    if (cells.length !== 2) throw new Error(`포털 ${ch}은 두 칸이어야 합니다`);
    level.portalTo[cells[0]] = cells[1];
    level.portalTo[cells[1]] = cells[0];
  }
  if (level.holes.length > 15 || level.pits.length > 15 || level.crumbles.length > 15) {
    throw new Error('구멍·구덩이·금 간 돌은 각각 15개까지입니다');
  }
  level.n = level.kinds.length;
  const byGroup = new Map();
  for (let i = 0; i < level.n; i++) {
    const g = level.kinds[i] === CRATE ? 'x' : 'm' + level.colors[i];
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g).push(i);
  }
  level.groups = [...byGroup.values()];
  level._occ = new Int8Array(size).fill(-1);
  return level;
}

export function initialState(level) {
  return { pos: level.startPos.slice(), holes: 0, pits: 0, crumbles: 0, lost: false };
}

export function isWon(level, s) {
  if (s.lost) return false;
  for (let i = 0; i < level.n; i++) {
    if (level.kinds[i] === MARBLE && s.pos[i] >= 0) return false;
  }
  return true;
}

/*
  판을 d 방향으로 한 번 기울인다. 아무것도 움직이지 않으면 null.
  rec 를 넘기면 애니메이션용 기록을 채운다:
    rec.ticks   전체 틱 수
    rec.tracks  [i] = [{ t, from, to, tele }]   t틱 동안 from → to
    rec.ends    [i] = { t, type:'hole'|'pit'|'fill', at, idx }  사라진 경우
    rec.rests   [i] = { t, at, why:'wall'|'crumble'|'gate'|'sticky'|'mover' }  굴러가다 멈춘 경우
    rec.broken  부서진 금 간 돌 번호들
*/
export function move(level, s, d, rec) {
  const { w, h, n, kinds, colors, wallAt, stickyAt, holeAt, pitAt, crumbleAt, gateAt, portalTo, holes: holeDefs } = level;
  const { dx, dy } = DIRS[d];
  const delta = dx + dy * w;
  const pos = s.pos.slice();
  let holes = s.holes, pits = s.pits, crumbles = s.crumbles, lost = false;

  const occ = level._occ;
  const order = [];
  for (let i = 0; i < n; i++) if (pos[i] >= 0) { occ[pos[i]] = i; order.push(i); }

  const stopped = new Uint8Array(n);
  const steps = new Uint8Array(n);
  const tele = new Uint8Array(n);
  const why = rec ? new Array(n).fill(null) : null;
  if (rec) {
    rec.tracks = Array.from({ length: n }, () => []);
    rec.ends = new Array(n).fill(null);
    rec.rests = new Array(n).fill(null);
    rec.broken = [];
  }

  const proj = (i) => {
    const p = pos[i];
    return dx !== 0 ? (p % w) * dx : ((p / w) | 0) * dy;
  };

  let hit = 0;
  let tick = 0;
  for (;;) {
    // 앞선 것부터 처리해야 줄지어 선 구슬들이 같은 틱에 함께 움직인다
    for (let a = 1; a < order.length; a++) {
      const v = order[a], pv = proj(v);
      let b = a - 1;
      while (b >= 0 && proj(order[b]) < pv) { order[b + 1] = order[b]; b--; }
      order[b + 1] = v;
    }
    let advanced = false;
    for (let k = 0; k < order.length; k++) {
      const i = order[k];
      const p = pos[i];
      if (p < 0 || stopped[i]) continue;
      const x = p % w, y = (p / w) | 0;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) { stopped[i] = 1; if (rec) why[i] = 'wall'; continue; }
      const t = p + delta;
      if (wallAt[t]) { stopped[i] = 1; if (rec) why[i] = 'wall'; continue; }
      const ci = crumbleAt[t];
      if (ci >= 0 && !(crumbles & (1 << ci))) {
        if (steps[i] > 0) hit |= 1 << ci;
        stopped[i] = 1; if (rec) why[i] = 'crumble';
        continue;
      }
      const g = gateAt[t];
      if (g >= 0 && g !== d) { stopped[i] = 1; if (rec) why[i] = 'gate'; continue; }
      if (occ[t] >= 0) continue; // 앞이 막혀 있다. 앞의 것이 비키면 다음 틱에 다시 간다

      let np = t;
      let jumped = false;
      const dest = portalTo[t];
      if (dest >= 0 && !tele[i] && occ[dest] < 0) { np = dest; tele[i] = 1; jumped = true; }
      occ[p] = -1; pos[i] = np; occ[np] = i;
      steps[i]++;
      advanced = true;
      if (rec) rec.tracks[i].push({ t: tick, from: p, to: jumped ? t : np, tele: jumped ? np : -1 });

      const hi = holeAt[np];
      if (hi >= 0 && kinds[i] === MARBLE && !(holes & (1 << hi)) && holeDefs[hi].color === colors[i]) {
        holes |= 1 << hi; occ[np] = -1; pos[i] = -1;
        if (rec) rec.ends[i] = { t: tick, type: 'hole', at: np, idx: hi };
        continue;
      }
      const pi = pitAt[np];
      if (pi >= 0 && !(pits & (1 << pi))) {
        occ[np] = -1; pos[i] = -1;
        if (kinds[i] === MARBLE) {
          lost = true;
          if (rec) rec.ends[i] = { t: tick, type: 'pit', at: np, idx: pi };
        } else {
          pits |= 1 << pi;
          if (rec) rec.ends[i] = { t: tick, type: 'fill', at: np, idx: pi };
        }
        continue;
      }
      if (stickyAt[np]) { stopped[i] = 1; if (rec) why[i] = 'sticky'; }
    }
    if (!advanced) break;
    tick++;
  }

  for (let i = 0; i < n; i++) if (pos[i] >= 0) occ[pos[i]] = -1;
  if (tick === 0) return null;

  crumbles |= hit;
  if (rec) {
    rec.ticks = tick;
    for (let i = 0; i < n; i++) {
      if (pos[i] >= 0 && steps[i] > 0) {
        const tr = rec.tracks[i];
        rec.rests[i] = { t: tr[tr.length - 1].t + 1, at: pos[i], why: why[i] || 'mover' };
      }
    }
    for (let c = 0; c < level.crumbles.length; c++) if (hit & (1 << c)) rec.broken.push(c);
  }
  return { pos, holes, pits, crumbles, lost };
}

export function stateKey(level, s) {
  let k = '';
  for (const g of level.groups) {
    if (g.length === 1) k += String.fromCharCode(s.pos[g[0]] + 1);
    else {
      const a = g.map((i) => s.pos[i]).sort((p, q) => p - q);
      for (const v of a) k += String.fromCharCode(v + 1);
    }
  }
  return k + String.fromCharCode(s.holes, s.pits, s.crumbles);
}

/*
  너비 우선 탐색으로 가장 짧은 풀이를 찾는다.
  반환: { path: 'LRUD…' | null, states, capped }
    path === null && !capped  → 여기서는 풀 수 없다
    capped                    → 상태 수 한도에 걸려 판단하지 못했다
*/
export function solve(level, start, maxStates = 300000) {
  if (start.lost) return { path: null, states: 1, capped: false };
  if (isWon(level, start)) return { path: '', states: 1, capped: false };
  const seen = new Set([stateKey(level, start)]);
  const states = [start];
  const parent = [-1];
  const via = [-1];
  for (let head = 0; head < states.length; head++) {
    const cur = states[head];
    for (let d = 0; d < 4; d++) {
      const nxt = move(level, cur, d);
      if (!nxt || nxt.lost) continue;
      const key = stateKey(level, nxt);
      if (seen.has(key)) continue;
      seen.add(key);
      states.push(nxt); parent.push(head); via.push(d);
      if (isWon(level, nxt)) {
        let path = '';
        for (let j = states.length - 1; j > 0; j = parent[j]) path = DIRS[via[j]].key + path;
        return { path, states: states.length, capped: false };
      }
      if (states.length >= maxStates) return { path: null, states: states.length, capped: true };
    }
  }
  return { path: null, states: states.length, capped: false };
}

// 풀이 문자열을 그대로 따라가 본다. 검증·테스트용.
export function runPath(level, path) {
  let s = initialState(level);
  for (const ch of path) {
    const nxt = move(level, s, DIR_INDEX[ch]);
    if (nxt) s = nxt;
  }
  return s;
}
