// 서버 공용 도우미
export const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const randRange = (a, b) => a + Math.random() * (b - a);
export const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
export const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
export const r2 = (v) => Math.round(v * 100) / 100;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// entries: 배열, weightOf: 항목 → 가중치
export function weightedPick(entries, weightOf) {
  let total = 0;
  for (const e of entries) total += weightOf(e);
  let roll = Math.random() * total;
  for (const e of entries) {
    roll -= weightOf(e);
    if (roll <= 0) return e;
  }
  return entries[entries.length - 1];
}

export function normAngle(a) {
  a %= Math.PI * 2;
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}
