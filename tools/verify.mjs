// 모든 단계를 풀이 탐색기로 다시 풀어, 풀 수 있는지와 적힌 목표 수(par)가 맞는지 확인한다.
import { WORLDS } from '../src/levels.js';
import { parseLevel, initialState, solve, isWon, runPath } from '../src/engine.js';
import { featuresMatter } from '../src/generator.js';

let bad = 0, count = 0;
const ids = new Set();
for (const world of WORLDS) {
  for (const def of world.levels) {
    count++;
    const problems = [];
    if (ids.has(def.id)) problems.push('번호가 겹칩니다');
    ids.add(def.id);
    try {
      const level = parseLevel(def.rows);
      const marbles = level.colors.filter((c) => c >= 0);
      for (const c of new Set(marbles)) {
        const need = marbles.filter((m) => m === c).length;
        const have = level.holes.filter((hole) => hole.color === c).length;
        if (have < need) problems.push(`색 ${c} 구멍이 모자랍니다`);
      }
      const r = solve(level, initialState(level));
      if (!r.path) problems.push(r.capped ? '탐색 한도 초과' : '풀 수 없습니다');
      else {
        if (r.path.length !== def.par) problems.push(`목표 ${def.par}수라고 적혀 있지만 실제 최소는 ${r.path.length}수`);
        if (!isWon(level, runPath(level, r.path))) problems.push('풀이를 따라가도 끝나지 않습니다');
        if (!featuresMatter(def.rows, r.path.length)) problems.push('풀이에 영향을 주지 않는 장치가 있습니다');
      }
    } catch (err) {
      problems.push(err.message);
    }
    if (problems.length) { bad++; console.log(`✗ ${def.id}: ${problems.join(', ')}`); }
  }
}
console.log(bad ? `${count}개 중 ${bad}개에 문제가 있습니다.` : `${count}개 단계 모두 이상 없습니다.`);
process.exit(bad ? 1 : 0);
