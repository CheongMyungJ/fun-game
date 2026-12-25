// 되찾은 별: 미리내 이야기에서 하나씩 하늘로 돌려보낸 북두칠성. 하나마다 작은 힘이 붙는다
//   자리는 하늘에 그릴 때 쓰는 모양 [x, y] 이다(DIPPER 의 고인돌과 같은 모양)
export const STARS = [
  { q: 'm39', name: '첫째', at: [1.00, 0.62], mods: { atk: 0.015 } },
  { q: 'm40', name: '둘째', at: [1.04, 0.22], mods: { mhp: 0.02 } },
  { q: 'm41', name: '셋째', at: [0.58, 0.06], mods: { mpr: 0.06 } },
  { q: 'm42', name: '넷째', at: [0.44, 0.40], mods: { def: 0.02 } },
  { q: 'm43', name: '다섯째', at: [0.06, 0.48], mods: { crit: 0.01 } },
  { q: 'm44', name: '여섯째', at: [-0.30, 0.46], mods: { stag: 0.05 } },
  { q: 'm46', name: '막내', at: [-0.72, 0.18], mods: { boss: 0.03 } },
];
export const starsOf = (done) => (done || []).length ? STARS.reduce((n, s, i) => (done.includes(s.q) ? n | (1 << i) : n), 0) : 0;
export function starMods(done) {
  const out = {}, has = starsOf(done);
  STARS.forEach((s, i) => { if (has & (1 << i)) for (const [k, v] of Object.entries(s.mods)) out[k] = (out[k] || 0) + v; });
  return out;
}
