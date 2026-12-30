// 축지: 자동 이동을 하다가 '축지 짚신'을 신고 땅을 접어 목적지 앞까지 한걸음에 간다. 멀수록 여러 켤레가 닳는다.
import { landNo, landOpen, FERRY } from './world.js';

export const CHUK = {
  item: 'chuk_sin',
  per: 100,        // 한 켤레로 접는 거리(m)
  max: 15,         // 아무리 멀어도 이만큼만 닳는다(바다 건너까지)
  min: 60,         // 이보다 가까우면 걸어간다
  cool: 3000,      // 다시 쓰기까지(ms)
  calm: 5000,      // 싸움이 끝나고 이만큼 지나야 신는다(ms)
  grace: 3000,     // 닿은 뒤 이만큼은 다치지 않는다(ms)
  auto: 3,         // 저절로 쓰기: 자동 이동을 시작하고 기다리는 초
};
// 곧은 거리 d(m)를 접는 데 드는 켤레 수. 걸어갈 만한 거리면 0
export const chukCost = (d) => (d < CHUK.min ? 0 : Math.min(CHUK.max, Math.ceil(d / CHUK.per)));
export const chukLand = (z, lv, done) => landOpen(landNo(z), lv, done);
// 그 땅에 처음 내리는 자리. 바다 건너 목적지까지의 길은 여기서부터 찾는다
export const landingOf = (n) => { const f = Object.values(FERRY).find((o) => landNo(o.z) === n); return f && [f.x, f.z]; };
