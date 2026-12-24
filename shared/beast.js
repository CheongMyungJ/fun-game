// 범으로 둔갑했을 때의 싸움. 직업의 기술과 같은 꼴이라 시전 길을 그대로 탄다(classes.js 의 actions 에 'beom' 으로 등록)
const B = (o) => ({ mp: 0, cd: 0, aim: 'dir', ...o }), A = (id, name, o, desc) => ({ id, name, lv: 1, mp: 0, aim: 'dir', form: 1, ...o, desc });
export const FORM_SKILLS = {
  fm_pounce: A('fm_pounce', '덮치기', { cd: 5, dur: 0.72, cancel: 0.56, anim: 'fmPounce', range: 8, move: { dist: 7, t0: 0.08, t1: 0.36 }, iframe: [0.08, 0.36], hits: [{ t: 0.38, shape: 'circle', rad: 3.4, fwd: 1.2, mult: 3.4, kb: 1, stun: 0.9 }], fx: { kind: 'slam', color: '#ffb060' } }, '뛰어올라 덮친다. 깔린 적은 잠시 굳는다.'),
  fm_roar: A('fm_roar', '포효', { cd: 14, dur: 0.95, cancel: 0.72, anim: 'fmRoar', range: 6, hits: [{ t: 0.34, shape: 'circle', rad: 7.5, fwd: 0, mult: 1.2, stun: 1.6 }], buff: { id: 'fmroar', name: '범의 기세', dur: 8, atk: 0.2 }, fx: { kind: 'shock', color: '#ffcf80' } }, '산이 울리도록 울부짖는다. 둘레의 적이 굳고 8초 동안 공격력이 20% 오른다.'),
  fm_rend: A('fm_rend', '찢어발기기', { cd: 8, dur: 0.86, cancel: 0.68, anim: 'fmRend', range: 3.4, hits: [0.12, 0.3, 0.48].map((t, i) => ({ t, shape: 'arc', range: 3.8, angle: 150, mult: [1.4, 1.5, 2.3][i], kb: i === 2 ? 1.5 : 0 })), fx: { kind: 'slash', color: '#ffe0b0' } }, '앞발을 번갈아 휘둘러 세 번 찢는다.'),
};
export const FORM_KIT = {
  id: 'beom', name: '범', role: '둔갑', weapon: 'claw', range: 3, color: '#ff9a4a', basic: [
    B({ dur: 0.42, cancel: 0.31, anim: 'fmClawR', hits: [{ t: 0.15, shape: 'arc', range: 3.2, angle: 130, mult: 1.1 }] }),
    B({ dur: 0.42, cancel: 0.31, anim: 'fmClawL', hits: [{ t: 0.15, shape: 'arc', range: 3.2, angle: 130, mult: 1.15 }] }),
    B({ dur: 0.6, cancel: 0.46, anim: 'fmBite', move: { dist: 1, t0: 0.05, t1: 0.2 }, hits: [{ t: 0.24, shape: 'arc', range: 3.5, angle: 120, mult: 1.8, kb: 1 }] }),
  ],
  skills: ['fm_pounce', 'fm_rend', 'fm_roar'], ult: null,
};
