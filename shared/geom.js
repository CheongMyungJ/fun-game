// 판정 모양. 서버가 피해를 정할 때와, 클라이언트가 타격 연출을 미리 낼 때 함께 쓴다.
import { angleDiff } from './noise.js';

// (ox,oz)에서 방향 r 로 낸 판정 shape 안에 반지름 tr 인 대상 (tx,tz)가 들어오는가
export function inShape(shape, ox, oz, r, tx, tz, tr) {
  const dx = tx - ox, dz = tz - oz;
  switch (shape.shape) {
    case 'arc': {
      const dist = Math.hypot(dx, dz);
      if (dist > shape.range + tr) return false;
      if (dist < tr + 0.4) return true;
      const half = (shape.angle * Math.PI) / 360 + Math.asin(Math.min(1, tr / dist));
      return Math.abs(angleDiff(Math.atan2(dx, dz), r)) <= half;
    }
    case 'circle': {
      const f = shape.fwd || 0;
      return Math.hypot(tx - (ox + Math.sin(r) * f), tz - (oz + Math.cos(r) * f)) <= shape.rad + tr;
    }
    case 'ring': {
      const d = Math.hypot(dx, dz);
      return d <= shape.rad + tr && d >= shape.inner;
    }
    case 'rect': {
      const fx = Math.sin(r), fz = Math.cos(r);
      const along = dx * fx + dz * fz, side = dx * fz - dz * fx;
      return along >= -(shape.back || 0) - tr && along <= shape.len + tr && Math.abs(side) <= shape.wid / 2 + tr;
    }
    default: return false;
  }
}
