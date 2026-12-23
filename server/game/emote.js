// 감정 표현(shared/emotes.js). 능력치와 상관없는 몸짓이라 서버는 알려 주기만 한다.
//   → { t:'emo', k: 이름 | '' 그만두기 }   ← { t:'emo', id, k }
// 이어지는 몸짓(앉기, 춤)은 나중에 온 사람에게도 보이도록 자리와 함께 적어 둔다(world.entityMsg 의 emo)
import { EMOTE } from '../../shared/emotes.js';
import { countDeed } from './deeds.js';
import { tooFast } from './later.js';

export const emoteOf = (p) => (p.emo && Math.hypot(p.x - p.emo.x, p.z - p.emo.z) < 0.35 ? p.emo.k : undefined);

export function handleEmo(world, p, msg) {
  if (msg.k === '') { if (p.emo) { p.emo = null; world.sendNear(p, { t: 'emo', id: p.id, k: '' }, p); } return; }
  const e = typeof msg.k === 'string' && Object.hasOwn(EMOTE, msg.k) ? EMOTE[msg.k] : null;
  if (!e || p.dead || p.ride || p.inn || p.fishing || p.gather || p.tame || p.carry || p.stunUntil > world.now || tooFast(world, p, 'emo', 16)) return;
  p.emo = e.loop ? { k: e.id, x: p.x, z: p.z } : null;
  countDeed(world, p, 'emote');
  world.sendNear(p, { t: 'emo', id: p.id, k: e.id }, p);
}
