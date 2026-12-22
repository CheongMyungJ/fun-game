// DB 를 기다려야 하는 요청들의 공용 도우미: 너무 잦은 요청 막기, 할 수 없는 까닭 알리기
import { Refused } from '../db/together.js';

// 다시 접속해도 이어지게 캐릭터로 센다. 넘으면 알리고 true
export function tooFast(world, p, key, max = 20, ms = 10000) {
  if (!world.limiter.hit(`${key}|${p.charId}`, max, ms)) return false;
  world.sys(p, '너무 빨리 누르고 있습니다. 잠시 후 다시 해 주세요.', 'warn');
  return true;
}

export function refuse(world, p, e, words) {
  const w = words[e.why];
  if (w) world.sys(p, typeof w === 'function' ? w(e) : w, 'warn');
}

// fn: 비동기로 할 일. Refused 를 던지면 words[why] 를 알린다
export function later(world, p, what, fn, words = {}) {
  fn().catch((e) => {
    if (e instanceof Refused) return refuse(world, p, e, words);
    world.fail(what, e);
    world.sys(p, '처리하지 못했습니다. 잠시 후 다시 해 주세요.', 'warn');
  });
}
