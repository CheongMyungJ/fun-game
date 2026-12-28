// 나의 그림자(각성 임무): 내 모습 그대로의 어두운 사람. 둘째 무기를 들고 나오며, 무기를 빼앗기면 첫 무기로 싸운다.
//   몬스터와 같은 부름(play('windup'|'strike'), setMove …)을 받는다. 공격마다 정해 둔 사람 몸동작(shared/monsters.js 의 an)을
//   예고가 끝나는 순간 무기가 닿도록 맞춰 튼다
import * as THREE from 'three';
import { kitOf, SKILLS } from '@shared/classes.js';
import { createCharacter } from './character.js';
import { glowMaterial } from './util.js';

// 첫 무기로 싸울 때의 몸동작
const FIRST = {
  gSweepR: 'slashR', gSweepL: 'slashL', gWhirl: 'spin', gSplit: 'leapSmash', gMoon: 'slashDown', gChop: 'leapSmash', gUlt: 'spin',
  pThrustR: 'shoot', pThrustL: 'shoot', pRush: 'shoot', pVault: 'shoot2', pThrow: 'shoot2', pSweep: 'shoot', pUlt: 'shoot2',
  fSweepR: 'castFwd', fSweepL: 'castFwd', fPush: 'castFwd', fSpin: 'castUp', fCrane: 'castUp', fOn: 'castUp', fUp: 'castUp', fUlt: 'castUp',
  cLashR: 'stabR', cLashL: 'stabL', cThrow: 'dashStab', cWhirl: 'crossSlash', cOn: 'dashStab', cLeap: 'dashStab', cBind: 'crossSlash', cUlt: 'crossSlash',
};
// 몸동작마다 [온 길이, 무기가 닿는 때]. 기술 표에서 읽는다
const timing = new Map();
function timeOf(cls, two, an) {
  if (!timing.size) for (const c of ['swordsman', 'archer', 'mage', 'assassin', 'mudang']) for (const t of [1, 0]) {
    const kit = kitOf(c, t);
    for (const a of [...kit.skills, kit.ult].map((k) => SKILLS[k]).concat(kit.basic)) if (a.hits.length && !timing.has(a.anim)) timing.set(a.anim, [a.dur, Math.max(0.08, a.hits[0].t)]);
  }
  return timing.get(an) || [0.8, 0.32];
}

export function createShade(def, look, seed) {
  const cls = def.look.cls, m = createCharacter({ classId: cls, look, seed, two: 1 });
  const tint = () => { for (const mat of m._mats) mat.color.set('#4a3f78'); };
  tint();
  // 어둠 속에서 빛나는 두 눈
  const d = m.dims, eyes = new THREE.Group(), geo = new THREE.SphereGeometry(0.013, 8, 6), glow = glowMaterial().clone();
  glow.vertexColors = false; glow.color.set('#d8c4ff');
  const at = m.body.real?.eyes() || [-1, 1].map((s) => [s * d.headR * 0.36, d.headR * 0.02, d.headR * 0.9]);
  for (const p of at) { const e = new THREE.Mesh(geo, glow); e.position.set(...p); e.scale.set(1.15, 0.55, 0.5); eyes.add(e); }
  m.bones[m.I.head].add(eyes);

  const play = m.play.bind(m), update = m.update.bind(m);
  let beat = null;           // { a 동작, wind 예고, hit 닿는 때, slow 뜸 들이는 구간의 길이 }
  m.play = (name, dur, opts = {}) => {
    if (name === 'windup') {
      const atk = def.attacks[opts.attack] || def.attacks[0], an = m.two ? atk.an : FIRST[atk.an] || 'slashR', [len, hit] = timeOf(cls, m.two, an);
      play(an, len);
      beat = { a: m.action, t: 0, wind: dur, hit, slow: hit * 0.6 };
      return;
    }
    if (name === 'strike') { if (!beat || m.action !== beat.a) return; m.action.t = Math.max(m.action.t, beat.hit); beat = null; return; }
    beat = null;
    play(name, dur, opts);
  };
  // 예고가 길면 무기를 치켜든 채 뜸을 들이다가, 마지막에 제 빠르기로 휘두른다
  m.update = (dt) => {
    if (beat && m.action === beat.a) {
      beat.t = Math.min(beat.wind, beat.t + dt);
      const left = beat.wind - beat.t, quick = beat.hit - beat.slow, t = left < quick ? beat.hit - left : beat.slow * Math.min(1, beat.t / Math.max(0.01, beat.wind - quick));
      m.action.t = Math.max(0, t - dt);
    } else if (beat) beat = null;
    update(dt);
  };
  const stance = m.setStance.bind(m);
  m.setStance = (two) => { beat = null; m.stop(); stance(two); tint(); };
  const dispose = m.dispose.bind(m);
  m.dispose = () => { geo.dispose(); glow.dispose(); dispose(); };
  return m;
}
