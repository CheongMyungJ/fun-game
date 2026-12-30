// 왼쪽의 할 일 목록에서 무엇을 펼치고 무엇을 접을지 고르는 셈(화면 없이도 돈다)

// 순위가 낮을수록 먼저 보인다. 0 곁에서 벌어지는 일, 1 따라가는 임무 … 5 하루 내내 떠 있는 잔치
export const todoRank = (k, near, focus, done) => (k === 'q' ? (focus ? 1 : done ? 1.6 : 2) : near ? 0 : k === 'ev' ? 3 : k === 'nm' ? 4 : 5);

// 보일 것을 고른다. list: [{ rank, tall 펼친 높이, one 한 줄 높이 }], room 쓸 수 있는 높이, chip '외 N개'의 높이
// 돌려주는 값: 카드마다 2 펼침, 1 한 줄, 0 접음
export function fitTodo(list, room, chip, lean = false) {
  const out = list.map((c) => (lean && c.rank > 1 ? 0 : c.rank <= 1 ? 2 : 1));
  const sum = () => list.reduce((s, c, i) => s + (out[i] === 2 ? c.tall : out[i] ? c.one : 0), 0) + (out.includes(0) ? chip : 0);
  const order = list.map((_, i) => i).sort((a, b) => list[b].rank - list[a].rank || b - a);
  for (const i of order) { if (sum() <= room) break; if (list[i].rank > 1) out[i] = 0; }
  for (const i of order) { if (sum() <= room) break; if (out[i] === 2) out[i] = 1; }
  return out;
}
