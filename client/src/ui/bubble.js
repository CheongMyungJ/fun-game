// 머리 위 말풍선을 화면에 놓는다. v 는 투영을 마친 좌표(-1~1). 화면 가장자리에서는 잘리지 않게 안쪽으로 당긴다
export function placeBubble(el, v) {
  const on = v.z < 1 && Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.95;
  el.style.display = on ? '' : 'none';
  if (!on) return;
  const half = (el._half ||= el.offsetWidth / 2) + 8, x = Math.max(half, Math.min(innerWidth - half, (v.x * 0.5 + 0.5) * innerWidth)), y = Math.max(44, (-v.y * 0.5 + 0.5) * innerHeight);
  el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
}
