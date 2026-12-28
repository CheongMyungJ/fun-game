// 마을 사람과 길손의 닮게 빚은 얼굴. 차림표(NPC_LOOK)에 적힌 인상·색·수염을 바탕으로, 이름마다 정해진 만큼 이목구비를 달리 빚는다.
import { refine, defaultFace } from '@shared/face.js';
import { toonOf } from './tooncustom.js';
import { mixC } from './toonskin.js';

// 인상마다 고를 바탕과 나이. A 맑은, B 갸름한, C 또렷한, M 중년, E 노인, S 길손
const KIND = { A: { imp: 1 }, B: { imp: 0 }, C: { imp: 2 }, M: { imp: 2, rAg: 5, eyL: 3, rLa: 4 }, E: { imp: 0, rAg: 13, eyL: 7, rLa: 8, bgA: 7, eyH: -3, lpU: -5, lpL: -3 }, S: { imp: 0 }, F: { imp: 0 } };
// 이름마다 조금씩 달라지는 막대와 그 폭
const VARY = { xjaw: 6, jwY: 5, xchin: 5, cnW: 5, xcheek: 6, chZ: 5, ckW: 5, xnose: 4, nsW: 6, nsT: 6, nsY: 3, nsU: 4, nbZ: 5, nbH: 5, nbW: 4, xlipW: 5, mtY: 3, lpU: 5, lpL: 5, lpC: 3, xeyeS: 5, eyW: 4, eyH: 3, xeyeT: 6, xeyeG: 3, eyI: 4, rFt: 6, rHw: 5, rHh: 4, rBo: 3, rCt: 4, rNr: 4, rPh: 4, bwT: 5, bwA: 5, bwC: 5, bwL: 3, bwY: 3, rTo: 4 };
// 눈에 띄어야 할 사람들
const SELF = {
  elder: { xjaw: -4, xchin: 5, chZ: -8, ckZ: 6, nbZ: 6, xeyeT: -5, lpC: 4 }, tavern: { chZ: 5, xeyeS: 5, lpC: 8, xlipW: 5, rPh: 3 }, judge: { xjaw: 9, cnW: 7, nbZ: 7, bwT: 9, bwA: 5 },
  smith: { xjaw: 11, cnW: 9, nsW: 8, nsT: 6, rBo: 7, bwT: 10, rFt: 5 }, merchant: { chZ: 6, lpC: 7, xeyeT: -5, nsT: 4, rFt: 6 }, teller: { xeyeT: 6, lpC: 9, xchin: 5, ckZ: 5 }, shaman: { xeyeT: 8, eyW: 5, ckZ: 5, xjaw: -5, lpU: 3 },
  tailor: { xjaw: -5, eyW: 4, lpU: 2 }, granny: { rFt: 6, xchin: -5, lpC: 9, chZ: 5, nsT: 4 }, tteok: { rFt: 10, chZ: 9, lpC: 8, rAg: 9 }, lady: { rAg: 5, xeyeT: 5, ckZ: 5 }, groom: { xeyeS: 5, lpC: 5 }, potter: { rAg: 10, rFt: -7 },
  guest_child: { imp: 1, rAg: -14, xeyeS: 7, rFt: 7, xchin: -7, eyL: 0 }, guest_fox: { xeyeT: 11, eyW: 7, xjaw: -8, cnW: -6, lpC: 7, nsT: -5 }, guest_spy: { rAg: 3, xeyeT: 6, ckZ: 7, rFt: -7 }, guest_wet: { rFt: -5, xeyeT: -4, rFl: -15 }, oxherd: { xeyeS: 4 }, weaver: { xeyeS: 5, eyW: 3, lpU: 3 },
  bandit: { xjaw: 8, bwA: 8, bwT: 8, rAg: 3, lpC: -5 }, bandit_bow: { bwA: 7, xeyeT: 6, rFt: -6, rAg: 2 }, bandit_chief: { xjaw: 11, cnW: 8, bwT: 12, bwA: 8, nsW: 7, rFt: 6 },
};
const rnd = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };

// 만화풍에서는 살빛이 맑다: 사람 살빛이면 밝은 살구빛 쪽으로 당긴다(물귀신이나 도깨비의 살빛은 그대로)
const clear = (c) => { const n = parseInt(c.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return r > g && g > b && r > 150 && r - b < 130 && g > r * 0.6 ? mixC(c, '#ffe4d2', 0.5) : c; };
export function folkReal(s, name, seed = 0) {
  s.imp ||= 'B'; if (!KIND[s.imp]) return null;
  const f = refine(defaultFace('swordsman')), r = rnd(name + ':' + seed), k = s.dimK?.headR > 1.2 ? { imp: 1, ...SELF.guest_child } : KIND[s.imp], own = SELF[name] || {}, fem = s.build === 'f', F = s.face || {};
  Object.assign(f, { real: 1, sex: fem ? 1 : 0, imp: 0, head: 0, eye: 0, mouth: 0, brow: 0, beard: 0, eyeC: 0, eye2: 0, mark: 0, ink: 0, kin: 0 });
  for (const q in VARY) f[q] = Math.round((r() + r() - 1) * VARY[q]);
  for (const o of [k, own]) for (const q in o) f[q] = q === 'imp' ? o[q] : (f[q] | 0) + o[q];
  if (F.smile > 0) f.lpC = (f.lpC | 0) + Math.round(F.smile * 80);
  for (const q in f) if (typeof f[q] === 'number' && (VARY[q] || k[q] || own[q]) && q !== 'imp') f[q] = Math.max(-17, Math.min(17, f[q]));
  const b = F.beard || (s.beard ? (s.beard === 'long' ? 'mus' : 'full') : 0); f.beard = b === 'mus' ? 1 : b === 'full' ? 2 : b === 'stub' ? 3 : 0;
  s.skin = clear(s.skin);
  const real = toonOf(f, { skin: s.skin, hair: s.hair, brow: s.brow || null, eye: s.eye || '#4a3020', lp: F.lip || null });
  if (F.blush === 0) real.look.blushA = 0;
  if (f.beard) real.look.beardC = s.beard?.[0] === '#' ? s.beard : F.beardCol || s.beardColor || s.hair;
  return real;
}
