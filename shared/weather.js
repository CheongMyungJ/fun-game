// 날씨: 서버 시각에서 바로 셈하는 하늘의 흐름과, 땅마다 그 흐름이 무엇으로 내리는지. 누구에게나 같은 날씨다.
// 낮은 땅에 비가 올 때 북쪽 높은 땅에는 눈이 내린다.
import { ALTAR, NETHER, isNorth, isDusk, isMiri } from './world.js';
import { dungeonAt } from './dungeons.js';
import { clamp, smoothstep } from './noise.js';

export const SPELL = 240;              // 한 날씨가 이어지는 짧은 마디(초)
const TABLE = [['clear', 0.5], ['wet', 0.3], ['mist', 0.2]];

const hash = (n) => { let h = Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
const roll = (slot) => { let r = hash(slot); for (const [id, p] of TABLE) { if (r < p) return id; r -= p; } return 'clear'; };
// 같은 궂은 날씨가 세 마디 넘게 이어지면 한 번 갠다
const kindAt = (slot) => { const k = roll(slot); return k !== 'clear' && roll(slot - 1) === k && roll(slot - 2) === k ? 'clear' : k; };

// 지금 하늘. id: clear | wet | mist, v: 세기(0.6..1), at: 이 날씨가 시작된 때(ms)
export function frontAt(now) {
  const slot = Math.floor(now / 1000 / SPELL), id = kindAt(slot);
  let s = slot;
  while (slot - s < 6 && kindAt(s - 1) === id) s--;
  return { id, v: Math.round((0.6 + 0.4 * hash(s * 7 + 3)) * 100) / 100, at: s * SPELL * 1000 };
}

// 눈이 내리는 땅인가(0 비 … 1 눈): 장승 고개 북쪽의 높은 땅. 동쪽 늪은 비가 온다
export const snowy = (x, z) => (isNorth(z) ? 1 : smoothstep(-15, -55, z + Math.sin(x * 0.021) * 12) * (1 - smoothstep(165, 205, x)));
// 안개가 끼는 정도: 늪과 숲은 짙고 들판은 옅다
const misty = (x, z) => clamp(0.55 + 0.45 * (1 - smoothstep(60, 130, Math.hypot(x - 255, z + 225))) + 0.3 * (1 - smoothstep(70, 120, Math.hypot(x + 210, z - 40))) + 0.25 * snowy(x, z), 0, 1);

// 그 자리의 날씨. { k: 'clear' | 'rain' | 'snow' | 'fog', v: 세기 }
const CLEAR = { k: 'clear', v: 0 };
export function weatherAt(front, x, z) {
  if (!front || front.id === 'clear') return CLEAR;
  if (dungeonAt(x, z) || Math.hypot(x - ALTAR.x, z - ALTAR.z) < ALTAR.r + 14 || Math.hypot(x - NETHER.x, z - NETHER.z) < NETHER.r + 20) return CLEAR;
  if (isDusk(z) || isMiri(z)) return front.id === 'mist' ? { k: 'fog', v: front.v * 0.5 } : CLEAR;      // 멈춘 하늘에서는 아무것도 내리지 않는다
  if (front.id === 'mist') return { k: 'fog', v: front.v * misty(x, z) };
  return { k: snowy(x, z) > 0.5 ? 'snow' : 'rain', v: front.v };
}

// 날씨가 하는 일. sight: 몬스터가 알아채는 거리, hush: 들말이 놀라는 거리, bite: 입질까지 걸리는 시간, extra: 덤으로 더 얻는 채집
export const WEATHER = {
  clear: { name: '맑음', text: '날이 갰습니다.', sight: 1, hush: 1, bite: 1 },
  rain: { name: '비', text: '비가 내립니다. 물고기가 빨리 물고, 풀과 약초를 덤으로 얻기 쉽습니다.', sight: 0.85, hush: 0.9, bite: 0.6, extra: 'herb' },
  snow: { name: '눈', text: '눈이 내립니다. 발소리가 묻히고, 광석을 덤으로 얻기 쉽습니다.', sight: 0.8, hush: 0.7, bite: 1, extra: 'ore' },
  fog: { name: '안개', text: '안개가 짙습니다. 몬스터와 들말이 늦게 알아챕니다.', sight: 0.65, hush: 0.7, bite: 0.9 },
};
export const EXTRA_CHANCE = 0.4;
