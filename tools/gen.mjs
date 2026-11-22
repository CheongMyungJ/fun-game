// 레벨 제작 도구: 월드별 설계표대로 퍼즐을 뽑아 src/levels.js 를 쓴다.
//   node tools/gen.mjs            전체 다시 만들기
//   node tools/gen.mjs 3 5        3, 5번 월드만 다시 만들기 (나머지는 그대로)
// 같은 설계표와 씨앗이면 언제나 같은 결과가 나온다.

import { writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeRng, generate, analyze, randomWalkRate, pathEvents, featuresMatter } from '../src/generator.js';
import { parseLevel, initialState, solve } from '../src/engine.js';

const OUT = fileURLToPath(new URL('../src/levels.js', import.meta.url));

// 난이도 띠: 아무렇게나 굴려도 풀리는 비율(rw)의 목표 범위
const EASY = [0.3, 1], MILD = [0.12, 0.4], MID = [0.04, 0.15], HARD = [0.005, 0.05], BRUTAL = [0, 0.02];

const WORLDS = [
  {
    name: '첫 굴림',
    intro: '판을 기울이면 구슬이 벽에 닿을 때까지 굴러가요.',
    slots: [
      { rows: ['.....', '.a...', '.....', '....A', '.....'],
        tip: '방향키를 누르거나 화면을 밀어 판을 기울여 보세요. 구슬을 같은 색 구멍에 넣으면 됩니다.' },
      { w: 5, h: 5, walls: [2, 4], marbles: 'a', par: [3, 3], rw: EASY,
        tip: '구슬은 벽이나 돌에 닿아야 멈춰요. 어디서 멈출지 먼저 그려 보세요.' },
      { w: 5, h: 5, walls: [2, 4], marbles: 'aa', par: [4, 4], rw: EASY,
        tip: '구슬은 모두 한꺼번에 굴러가요. 서로 길을 막아 주기도 합니다.' },
      { w: 5, h: 5, walls: [2, 4], marbles: 'ab', par: [4, 5], rw: EASY,
        tip: '색이 다른 구멍 위는 그냥 지나갑니다.' },
      { w: 6, h: 5, walls: [2, 5], marbles: 'ab', par: [6, 6], rw: MILD },
      { w: 6, h: 6, walls: [3, 6], marbles: 'aab', par: [7, 7], rw: MILD },
      { w: 6, h: 6, walls: [3, 6], marbles: 'abc', par: [8, 8], rw: MID },
      { w: 6, h: 6, walls: [3, 7], marbles: 'abc', par: [9, 10], rw: HARD },
    ],
  },
  {
    name: '구덩이와 상자',
    intro: '구덩이는 피하고, 상자로 메워서 길을 내요.',
    slots: [
      { w: 5, h: 5, walls: [1, 3], marbles: 'a', pits: 2, par: [3, 4], rw: MILD,
        tip: '구슬이 구덩이에 빠지면 안 돼요. 빠졌다면 되돌리기를 누르세요.' },
      { rows: ['x..#.', '.#o#.', '.#A#.', '..#..', 'a....'],
        tip: '상자도 함께 미끄러져요. 상자가 구덩이에 빠지면 구덩이가 메워져서 그 위로 지나갈 수 있습니다.' },
      { w: 5, h: 6, walls: [2, 5], marbles: 'ab', pits: 2, par: [5, 6], rw: MILD },
      { w: 6, h: 6, walls: [2, 6], marbles: 'ab', pits: 2, crates: 1, par: [6, 7], rw: MID, require: ['fill'] },
      { w: 6, h: 6, walls: [2, 6], marbles: 'ab', pits: 3, crates: 1, par: [7, 8], rw: MID },
      { w: 6, h: 6, walls: [3, 6], marbles: 'aab', pits: 2, crates: 1, par: [8, 9], rw: HARD },
      { w: 7, h: 6, walls: [3, 7], marbles: 'abc', pits: 3, crates: 2, par: [9, 10], rw: HARD, require: ['fill'] },
      { w: 7, h: 7, walls: [4, 8], marbles: 'abc', pits: 3, crates: 2, par: [10, 12], rw: BRUTAL, require: ['fill'] },
    ],
  },
  {
    name: '끈끈이 껌',
    intro: '껌을 밟으면 그 자리에서 멈춰요.',
    slots: [
      { w: 5, h: 5, walls: [1, 3], marbles: 'a', sticky: 1, par: [3, 4], rw: EASY, require: ['sticky'],
        tip: '분홍 껌 위에서는 구슬이 딱 멈춥니다. 다시 기울이면 떨어져 나와요.' },
      { w: 5, h: 5, walls: [1, 4], marbles: 'ab', sticky: 1, par: [4, 5], rw: MILD, require: ['sticky'] },
      { w: 6, h: 5, walls: [2, 5], marbles: 'ab', sticky: 2, par: [6, 6], rw: MILD, require: ['sticky'] },
      { w: 6, h: 6, walls: [2, 6], marbles: 'ab', sticky: 2, par: [7, 8], rw: MID, require: ['sticky'] },
      { w: 6, h: 6, walls: [3, 6], marbles: 'aab', sticky: 2, par: [8, 9], rw: MID, require: ['sticky'] },
      { w: 6, h: 6, walls: [3, 6], marbles: 'abc', sticky: 3, par: [9, 10], rw: HARD, require: ['sticky'] },
      { w: 6, h: 7, walls: [3, 7], marbles: 'abc', sticky: 2, pits: 1, par: [10, 11], rw: HARD, require: ['sticky'] },
      { w: 7, h: 7, walls: [4, 8], marbles: 'abc', sticky: 3, pits: 2, crates: 1, par: [11, 13], rw: BRUTAL, require: ['sticky'] },
    ],
  },
  {
    name: '금 간 돌',
    intro: '굴러와 부딪히면 부서지는 돌이에요.',
    slots: [
      { w: 5, h: 5, walls: [1, 3], marbles: 'a', crumbles: 1, par: [3, 4], rw: EASY, require: ['broken'],
        tip: '금 간 돌은 구슬이 굴러와 부딪히면 한 번 막아 주고 부서집니다.' },
      { w: 5, h: 5, walls: [1, 4], marbles: 'ab', crumbles: 2, par: [4, 5], rw: MILD, require: ['broken'] },
      { w: 5, h: 6, walls: [2, 5], marbles: 'ab', crumbles: 2, par: [6, 6], rw: MILD, require: ['broken'] },
      { w: 6, h: 6, walls: [2, 6], marbles: 'ab', crumbles: 3, par: [7, 8], rw: MID, require: ['broken'] },
      { w: 6, h: 6, walls: [3, 6], marbles: 'aab', crumbles: 3, par: [8, 9], rw: MID, require: ['broken'] },
      { w: 6, h: 6, walls: [3, 6], marbles: 'abc', crumbles: 3, par: [9, 10], rw: HARD, require: ['broken'] },
      { w: 7, h: 6, walls: [3, 7], marbles: 'abc', crumbles: 3, sticky: 1, par: [10, 11], rw: HARD, require: ['broken'] },
      { w: 7, h: 7, walls: [4, 8], marbles: 'abc', crumbles: 4, pits: 1, crates: 1, par: [11, 13], rw: BRUTAL, require: ['broken'] },
    ],
  },
  {
    name: '포털',
    intro: '한쪽으로 들어가면 짝꿍 포털로 나와요.',
    slots: [
      { w: 5, h: 5, walls: [1, 3], marbles: 'a', portals: 1, par: [2, 3], rw: EASY, require: ['tele'],
        tip: '포털에 들어가면 짝꿍 포털로 나와서 가던 방향 그대로 굴러갑니다.' },
      { w: 5, h: 5, walls: [1, 4], marbles: 'ab', portals: 1, par: [4, 5], rw: MILD, require: ['tele'] },
      { w: 6, h: 5, walls: [2, 5], marbles: 'ab', portals: 1, par: [6, 6], rw: MILD, require: ['tele'] },
      { w: 6, h: 6, walls: [2, 6], marbles: 'ab', portals: 1, pits: 1, par: [7, 8], rw: MID, require: ['tele'] },
      { w: 6, h: 6, walls: [3, 6], marbles: 'aab', portals: 1, par: [8, 9], rw: MID, require: ['tele'] },
      { w: 6, h: 6, walls: [3, 6], marbles: 'abc', portals: 2, par: [9, 10], rw: HARD, require: ['tele'] },
      { w: 6, h: 7, walls: [3, 7], marbles: 'abc', portals: 1, sticky: 1, crumbles: 1, par: [10, 11], rw: HARD, require: ['tele'] },
      { w: 7, h: 7, walls: [4, 8], marbles: 'abc', portals: 2, pits: 2, crates: 1, par: [11, 13], rw: BRUTAL, require: ['tele'] },
    ],
  },
  {
    name: '일방통행',
    intro: '화살표 방향으로만 들어갈 수 있어요.',
    slots: [
      { w: 5, h: 5, walls: [1, 3], marbles: 'a', gates: 2, par: [3, 4], rw: EASY, require: ['gate'],
        tip: '화살표 칸은 화살표 방향으로 굴러갈 때만 들어갈 수 있어요. 다른 쪽에서는 벽입니다.' },
      { w: 5, h: 5, walls: [1, 4], marbles: 'ab', gates: 2, par: [4, 5], rw: MILD, require: ['gate'] },
      { w: 5, h: 6, walls: [2, 5], marbles: 'ab', gates: 2, par: [6, 6], rw: MILD, require: ['gate'] },
      { w: 6, h: 6, walls: [2, 6], marbles: 'ab', gates: 3, par: [7, 8], rw: MID, require: ['gate'] },
      { w: 6, h: 6, walls: [3, 6], marbles: 'aab', gates: 3, par: [8, 9], rw: MID, require: ['gate'] },
      { w: 6, h: 6, walls: [3, 6], marbles: 'abc', gates: 3, sticky: 1, par: [9, 10], rw: HARD, require: ['gate'] },
      { w: 7, h: 6, walls: [3, 7], marbles: 'abc', gates: 3, portals: 1, par: [10, 11], rw: HARD, require: ['gate'] },
      { w: 7, h: 7, walls: [4, 8], marbles: 'abc', gates: 4, crumbles: 2, par: [11, 13], rw: BRUTAL, require: ['gate'] },
    ],
  },
  {
    name: '뒤죽박죽',
    intro: '지금까지 배운 것이 전부 나와요.',
    slots: [
      { w: 6, h: 6, walls: [3, 6], marbles: 'abc', pits: 1, crates: 1, sticky: 1, par: [9, 10], rw: MID,
        tip: '이제 전부 섞여 나옵니다. 막히면 힌트를 눌러 보세요.' },
      { w: 6, h: 7, walls: [3, 7], marbles: 'abc', crumbles: 2, portals: 1, par: [10, 11], rw: HARD },
      { w: 7, h: 7, walls: [4, 8], marbles: 'abc', gates: 2, sticky: 1, pits: 1, par: [11, 12], rw: HARD },
      { w: 7, h: 7, walls: [4, 8], marbles: 'aabc', pits: 2, crates: 1, portals: 1, par: [11, 12], rw: HARD },
      { w: 7, h: 7, walls: [4, 8], marbles: 'abcd', sticky: 1, crumbles: 1, par: [12, 13], rw: BRUTAL },
      { w: 7, h: 7, walls: [4, 8], marbles: 'abcd', pits: 1, crates: 1, gates: 2, par: [12, 14], rw: BRUTAL },
      { w: 7, h: 8, walls: [5, 9], marbles: 'abcd', portals: 1, crumbles: 2, sticky: 1, par: [13, 15], rw: BRUTAL },
      { w: 8, h: 8, walls: [6, 11], marbles: 'abcd', pits: 2, crates: 1, sticky: 1, crumbles: 1, portals: 1, gates: 1, par: [14, 16], rw: BRUTAL },
    ],
  },
];

const MAX_STATES = 30000; // 힌트가 바로 나오도록 판의 경우의 수를 묶어 둔다

function bandDistance(rw, [lo, hi]) {
  const l = (v) => Math.log10(v + 0.002);
  if (rw < lo) return l(lo) - l(rw);
  if (rw > hi) return l(rw) - l(hi);
  return 0;
}

function pickLevel(slot, seedBase) {
  const cells = slot.w * slot.h;
  const tries = cells >= 49 ? 14 : cells >= 42 ? 20 : 30;
  const spec = { ...slot, maxStates: MAX_STATES };
  let best = null;
  for (let k = 0; k < tries; k++) {
    const rng = makeRng(seedBase + k * 7919);
    const cand = generate(spec, rng, { restarts: 15, steps: 220 });
    if (!cand) continue;
    const an = analyze(cand.rows, MAX_STATES);
    if (!an.solvable || an.capped) continue;
    const rw = randomWalkRate(an, rng);
    const ev = pathEvents(cand.rows, cand.path);
    const walls = cand.rows.join('').split('#').length - 1;
    const minLive = slot.rw === EASY || slot.rw === MILD ? 0.6 : 0.25; // 쉬운 단계일수록 막다른 길이 적어야 한다
    const score = -10 * bandDistance(rw, slot.rw) + 0.5 * Math.min(ev.block, 3) - 0.15 * walls - (an.live < minLive ? 3 : 0);
    if (!best || score > best.score) best = { ...cand, rw, states: an.states, live: an.live, score };
  }
  return best;
}

const only = process.argv.slice(2).map(Number).filter(Boolean);
let previous = null;
if (only.length && existsSync(OUT)) previous = (await import(OUT + '?t=' + Date.now())).WORLDS;

const out = [];
for (let wi = 0; wi < WORLDS.length; wi++) {
  const world = WORLDS[wi];
  if (only.length && !only.includes(wi + 1) && previous?.[wi]) {
    out.push(previous[wi]);
    console.log(`\n== ${wi + 1}. ${world.name} (그대로)`);
    continue;
  }
  console.log(`\n== ${wi + 1}. ${world.name}`);
  const levels = [];
  for (let si = 0; si < world.slots.length; si++) {
    const slot = world.slots[si];
    const id = `${wi + 1}-${si + 1}`;
    let rows, par, note;
    if (slot.rows) {
      rows = slot.rows;
      const lv = parseLevel(rows);
      const r = solve(lv, initialState(lv));
      if (!r.path) throw new Error(`${id}: 손으로 만든 판을 풀 수 없습니다`);
      if (!featuresMatter(rows, r.path.length)) throw new Error(`${id}: 쓰이지 않는 장치가 있습니다`);
      par = r.path.length;
      note = `손수 만든 판, 풀이 ${r.path}`;
    } else {
      const got = pickLevel(slot, (wi + 1) * 100003 + (si + 1) * 1009);
      if (!got) throw new Error(`${id}: 조건에 맞는 판을 찾지 못했습니다`);
      rows = got.rows; par = got.par;
      note = `풀이 ${got.path}, 상태 ${got.states}, 막다른 길 ${(100 - got.live * 100).toFixed(0)}%, 막 굴려 풀릴 확률 ${(got.rw * 100).toFixed(1)}%`;
    }
    console.log(`${id}  목표 ${par}수  ${note}`);
    console.log(rows.map((r) => '    ' + r).join('\n'));
    const level = { id, rows, par };
    if (slot.tip) level.tip = slot.tip;
    levels.push(level);
  }
  out.push({ name: world.name, intro: world.intro, levels });
}

const body = out.map((w) => {
  const levels = w.levels.map((l) => {
    const rows = l.rows.map((r) => `        '${r}',`).join('\n');
    const tip = l.tip ? `\n      tip: ${JSON.stringify(l.tip)},` : '';
    return `    {\n      id: '${l.id}', par: ${l.par},${tip}\n      rows: [\n${rows}\n      ],\n    },`;
  }).join('\n');
  return `  {\n    name: ${JSON.stringify(w.name)},\n    intro: ${JSON.stringify(w.intro)},\n    levels: [\n${levels}\n    ],\n  },`;
}).join('\n');

writeFileSync(OUT, `// 이 파일은 tools/gen.mjs 가 만든다. 고치려면 설계표를 바꾸고 \`npm run levels\` 를 돌린다.
// par 는 풀이 탐색기가 찾은 최소 이동 수다. 맵 문자는 src/engine.js 를 참고.

export const WORLDS = [
${body}
];
`);
console.log(`\n${OUT} 에 ${out.reduce((n, w) => n + w.levels.length, 0)}개 단계를 썼습니다.`);
