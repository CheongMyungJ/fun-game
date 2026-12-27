// 짐수레를 덮치는 산적(roadfolk.js 의 차림). shade.js 처럼 사람의 몸짓으로 싸운다
import { createCharacter } from './character.js';

// ---------------------------------------------------------------- 산적의 싸우는 몸. 몬스터와 같은 부름(windup·strike)을 사람의 몸짓으로 바꾼다
const LOOK = { bandit: 'bandit', bandit_bow: 'bandit_bow', bandit_chief: 'bandit_chief' };
// 몸짓마다 [온 길이, 무기가 닿는 때]
const TIME = { slashDown: [0.62, 0.26], slashR: [0.5, 0.2], slashL: [0.5, 0.2], spin: [0.8, 0.34], leapSmash: [0.95, 0.52], shoot: [0.6, 0.22], stabR: [0.42, 0.16] };
export function createBandit(def, seed = 0) {
  const m = createCharacter({ classId: def.id === 'bandit_bow' ? 'archer' : 'swordsman', npcLook: LOOK[def.id] || 'bandit', seed }), play = m.play.bind(m), update = m.update.bind(m); let beat = null;
  m.play = (name, dur, o = {}) => {
    if (name === 'windup') { const a = def.attacks[o.attack] || def.attacks[0], an = TIME[a.an] ? a.an : 'slashDown', [len, hit] = TIME[an]; play(an, len); beat = { a: m.action, t: 0, wind: dur, hit, slow: hit * 0.62 }; return; }
    if (name === 'strike') { if (!beat || m.action !== beat.a || !m.action) return; m.action.t = Math.max(m.action.t, beat.hit); beat = null; return; }
    beat = null; play(name, dur, o);
  };
  m.update = (dt) => { if (beat && m.action && m.action === beat.a) { beat.t = Math.min(beat.wind, beat.t + dt); const left = beat.wind - beat.t, quick = beat.hit - beat.slow; m.action.t = Math.max(0, (left < quick ? beat.hit - left : beat.slow * Math.min(1, beat.t / Math.max(0.01, beat.wind - quick))) - dt); } else if (beat) beat = null; update(dt); };
  return m;
}
