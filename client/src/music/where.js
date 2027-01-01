// 어디서 무엇을 하고 있는가 → 곡 이름. 땅마다 곡이 다르다
const LAND = {
  plains: 'field', pine: 'wood', bamboo: 'wood', pass: 'wood', maple: 'maple', reed: 'maple', marsh: 'wild', ruins: 'wild', hill: 'wild', nether: 'wild',
  strand: 'field', salt: 'field', kite: 'field',
  passes: 'maple', mill: 'dusk', ropewood: 'wild', sorghum: 'dusk', gamgol: 'maple', sunhill: 'dusk', longshade: 'wild', isle: 'dusk',
  whale: 'starry', bells: 'starry', glassy: 'starry', wish: 'starry', dials: 'starry',
  starfield: 'starry', fords: 'starry', dolmens: 'starry', loom: 'starry', crows: 'crow', nightend: 'crow',
};
// 우두머리: 언덕의 주인들(레벨 20부터)은 더 무거운 곡
export const bossMood = (def) => (def && def.lv >= 20 ? 'doom' : 'battle');

// tale 이야기 장면의 곡, run 진행 중인 도전, flee 첫 장면(산군에게 쫓긴다), boss 싸우는 우두머리의 자료, area 지금 땅, dusk 해거름, cold 얼어붙은 북쪽, miri 별강, night 밤의 깊이 0..1
export function moodOf({ tale, run, flee, boss, area, dusk, cold, miri, night = 0 }) {
  if (tale) return tale;
  if (run?.hunt) return run.phase === 'fight' ? 'doom' : 'dusk';
  if (run?.bimu) return 'bimu';
  if (run?.eosa) return 'battle';
  if (run?.gg) return run.phase === 'fight' ? (run.boss ? 'doom' : 'battle') : dusk ? 'dusk' : miri ? 'starry' : cold ? 'snow' : 'night';
  if (run?.gwi) return run.phase === 'fight' ? (run.step === 'soul' ? 'battle' : 'doom') : 'wild';
  if (run?.gv) { const R = run.raid; return !R || R.ask || R.end ? (night > 0.6 ? 'night' : 'town') : run.st === 'wave' ? (R.boss ? 'doom' : 'battle') : 'wild'; }
  if (flee) return 'doom';
  if (area.kind === 'trial') return run?.phase === 'fight' ? (boss ? bossMood(boss) : 'battle') : 'wild';
  if (area.kind === 'dun') return run?.boss && !run.won ? bossMood(boss) : area.id === 'night' ? 'crow' : 'dun';
  if (boss) return bossMood(boss);
  if (area.kind === 'town') return miri ? 'starry' : dusk ? 'dusk' : cold ? 'snow' : 'town';
  if (cold) return 'snow';
  const m = area.kind === 'zone' ? LAND[area.biome] || 'snow' : miri ? 'starry' : dusk ? 'dusk' : 'field';
  return m === 'field' && night > 0.6 ? 'night' : m;
}
