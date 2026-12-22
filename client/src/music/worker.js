// 일꾼 스레드: 화면이 끊기지 않게 음악의 악기 소리를 따로 굽는다
import { BANK, room } from './instruments.js';

self.onmessage = ({ data: list }) => {
  // 울림은 소리판의 빠르기에 맞춰야 해서, 소리가 켜진 뒤에 따로 부탁받는다
  if (list.room) { const ir = room(list.room); self.postMessage({ ir }, ir.map((x) => x.buffer)); return; }
  for (const k of list) BANK[k].forEach((s, n) => { const r = s.make(); self.postMessage({ k, m: s.m, f: r.f, loop: !!r.loop, data: r.data, last: n === BANK[k].length - 1 }, [r.data.buffer]); });
};
