// 지도 위의 이름과 그림이 서로 겹치지 않게 조금씩 비켜 세우는 셈(화면 없이도 돈다)

// list: [{ x, y 한가운데, w, h, free 원래 자리에서 물러날 수 있는 거리(0 이면 붙박이) }], W·H 지도의 크기
// 돌려주는 값: 저마다 옮길 만큼 [dx, dy]
export function spread(list, W, H, gap = 1, rounds = 90) {
  const at = list.map((o) => ({ x: o.x, y: o.y }));
  const hold = (o, p) => {
    if (!o.free) return;
    const d = Math.hypot(p.x - o.x, p.y - o.y); if (d > o.free) { p.x = o.x + (p.x - o.x) * o.free / d; p.y = o.y + (p.y - o.y) * o.free / d; }
    // 지도 밖으로 밀려나지 않게. 본디 걸쳐 있던 것은 안으로 들인다
    if (o.w < W) p.x = Math.min(W - o.w / 2, Math.max(o.w / 2, p.x)); if (o.h < H) p.y = Math.min(H - o.h / 2, Math.max(o.h / 2, p.y));
  };
  list.forEach((o, i) => hold(o, at[i]));
  for (let r = 0; r < rounds; r++) {
    let hit = false;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], sum = a.free + b.free; if (!sum) continue;
      const dx = at[j].x - at[i].x, dy = at[j].y - at[i].y, ox = (a.w + b.w) / 2 + gap - Math.abs(dx), oy = (a.h + b.h) / 2 + gap - Math.abs(dy);
      if (ox <= 0.05 || oy <= 0.05) continue;
      // 덜 겹친 쪽으로, 더 멀리 물러날 수 있는 것이 더 많이 비킨다
      hit = true; const ka = a.free / sum, kb = b.free / sum;
      if (ox < oy) { const s = dx < 0 || (!dx && i % 2) ? -ox : ox; at[i].x -= s * ka; at[j].x += s * kb; } else { const s = dy < 0 || (!dy && i % 2) ? -oy : oy; at[i].y -= s * ka; at[j].y += s * kb; }
      hold(a, at[i]); hold(b, at[j]);
    }
    if (!hit) break;
  }
  return at.map((p, i) => [p.x - list[i].x, p.y - list[i].y]);
}

// 지도 위의 단추와 이름을 재어 비켜 세운다. 마을과 임무 자리는 그대로 두고 땅 이름이 가장 많이 비킨다
const FREE = [['.map-town, .map-sight, .map-quest:not(.map-event)', 0], ['.map-herd', 9], ['.map-event', 15]];
export function fitMap(inner) {
  const box = inner.getBoundingClientRect(); if (!box.width) return;
  const els = [...inner.children].filter((el) => el.matches('.map-zone, .map-water, .map-town, .map-herd, .map-quest, .map-sight'));
  for (const el of els) el.style.translate = '';
  const list = els.map((el) => { const r = el.getBoundingClientRect(); return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2, w: r.width, h: r.height, free: (FREE.find(([q]) => el.matches(q)) || [0, 34])[1] }; });
  spread(list, box.width, box.height).forEach(([dx, dy], i) => { if (dx || dy) els[i].style.translate = `${dx.toFixed(1)}px ${dy.toFixed(1)}px`; });
}
