// 기물은 거의 서 있지만 옮겨 앉는 것도 있다(놀란 풀벌레). 서버가 알려 준 자리(tx, tz)로 보이는 몸도 함께 옮긴다
export function glide(ent, dt, floorOf) {
  const dx = ent.tx - ent.x, dz = ent.tz - ent.z, d = Math.hypot(dx, dz);
  if (d < 0.02 || d > 14) { ent.x = ent.tx; ent.z = ent.tz; } else { const k = 1 - Math.exp(-dt * 13); ent.x += dx * k; ent.z += dz * k; }
  ent.y = floorOf(ent); ent.group.position.set(ent.x, ent.y, ent.z);
}
