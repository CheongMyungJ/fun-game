// 우리 집의 형편을 묻는 짧은 도우미들(창, HUD, 집 안 장면이 함께 쓴다)
import { jobDone, grown } from '@shared/home.js';
import { state, serverNow } from './state.js';

// 지금 들어와 있는 집이 내 집인가
export const mineRoom = () => !!state.room && state.room.id === Number(state.charId);
// 남은 시간: '2시간 5분', '3분', '1분 안'
export const span = (ms) => { const m = Math.ceil(ms / 60000); return m <= 1 ? '1분' : m < 60 ? `${m}분` : `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}`; };
// 집에 볼일이 있는가: 돌아온 동료, 다 자란 작물의 수
export function homeNews() {
  const h = state.home, now = serverNow();
  if (!h?.lv) return { jobs: 0, ripe: 0 };
  return { jobs: Object.values(h.jobs).filter((j) => jobDone(j, now)).length, ripe: h.beds.filter((b) => b && grown(b, now) >= 1).length };
}
