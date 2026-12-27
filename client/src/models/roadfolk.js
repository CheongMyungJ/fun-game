// 짐수레 무역길에서 만나는 이들: 산적(몽둥이·활·두령), 길손 일곱, 짐터를 지키는 이. character.js 의 NPC_LOOK 에 섞여 들어간다

const PI = Math.PI, TAU = PI * 2;
const at = (bone, x, y, z, o = {}) => ({ bone, pos: [x, y, z], ...o });
const F = (z = 0, o = {}) => ({ bone: 'handR', pos: [0, -0.045, z], ...o });
const hd = (x, y, z, o = {}) => at('head', x, y, z, o);
// 코와 입을 가린 천
const mask = (B, c, c2) => { B.sweep([[0.03, 0.098], [-0.012, 0.108], [-0.058, 0.1], [-0.098, 0.076], [-0.125, 0.04]].map(([y, r]) => ({ p: [0, y - 0.004, 0.012], rx: r * 1.0, rz: r * 1.04, col: c })), { seg: 20, bone: 'head', ref: [0, 0, 1], capEnd: 'round' }); for (const s of [1, -1]) B.tube([s * 0.015, 0.0, -0.095], [s * 0.06, -0.12, -0.13], 0.016, 0.006, 6, c2, { bone: 'head' }); };
// 털 두른 어깨
const furs = (B, c, c2, n = 11, y = 0.12) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU, x = Math.sin(a) * 0.15, z = Math.cos(a) * 0.095; B.orb(0.052, i % 2 ? c : c2, at('chest', x, y, z, { scale: [1.15, 0.8, 1] }), 9, 7); } };
const RAG = { build: 'm', frame: 'slim', skin: '#d9a072', hair: '#2a2223', eye: '#4a2e1c', brow: '#231c1d', hairdo: { back: 'short', bang: 'up' }, sleeve: 'bare', boots: '#6a4a30', trim: null, collar: false };
const FIGHT = { stance: { spine: [0.1, 0.12, 0], head: [-0.06, -0.1, 0], armR: [-0.35, 0, -0.42], foreR: [-1.0, 0.2, 0], handR: [-0.2, 0, 0], armL: [-0.3, 0, 0.4], foreL: [-1.1, -0.3, 0], legL: [-0.22, 0, 0.1], shinL: [0.34, 0, 0], legR: [0.1, 0, -0.12], shinR: [0.3, 0, 0] }, gait: { stride: 1, kick: 0.85, lean: 0.3, arm: 0.8 } };
const STAND = { stance: { spine: [0.03, 0, 0], armR: [-0.06, 0, -0.26], foreR: [-0.55, 0.3, 0], armL: [-0.06, 0, 0.26], foreL: [-0.55, -0.3, 0] }, gait: { stride: 0.85, kick: 0.5 } };

export const ROADFOLK = {
  // 산적: 머리띠와 얼굴 가리개, 짐승 가죽 조끼, 못 박은 몽둥이
  bandit: {
    spec: {
      ...RAG, hands: { R: 'grip' }, imp: 'M', face: { browW: 0.1 }, coat: '#7a5636', coat2: '#5e4028', coatLen: 0.3, coatFlare: 0.2, sash: '#9a3a2c', sashLen: 0.26, pants: '#54483e', legWrap: '#8a7a62', bracer: '#3a2c24', hat: 'headband', hatColor: '#9a3a2c', bodyK: { sh: 1.02, limb: 1.06 },
      extras(B) { mask(B, '#5a4a44', '#4a3c38'); furs(B, '#8a6a48', '#6e5238', 11, 0.125); B.rod(0.015, 0.02, -0.12, 0.2, 9, '#6a4630', F()); B.rod(0.026, 0.042, 0.2, 0.68, 10, '#8a6040', F()); B.orb(0.044, '#8a6040', F(0.68), 10, 8); for (let i = 0; i < 9; i++) { const a = i * 2.4, z = 0.42 + (i % 3) * 0.1; B.cone(0.009, 0.045, 5, '#c8ccd6', { bone: 'handR', pos: [Math.sin(a) * 0.05, -0.045 + Math.cos(a) * 0.05, z], rot: [0, 0, -a] }); } },
    }, ...FIGHT,
  },
  // 산적 활잡이: 초립을 눌러쓰고 등에 화살집
  bandit_bow: {
    spec: {
      ...RAG, hands: { L: 'grip' }, imp: 'S', skin: '#cf9668', face: { browW: 0.085 }, coat: '#5a6240', coat2: '#464c32', coatLen: 0.34, coatFlare: 0.2, sash: '#3a2c24', sashLen: 0.2, pants: '#4a4238', legWrap: '#7a6e58', bracer: '#8a5a34', bodyK: { sh: 0.98, limb: 0.98 },
      extras(B) {
        mask(B, '#7a3a30', '#5e2c26'); B.cyl(0.075, 0.11, 0.085, 16, '#b8924e', hd(0, 0.13, -0.012)); B.cyl(0.215, 0.24, 0.016, 22, '#c8a45c', hd(0, 0.088, -0.012)); B.cyl(0.112, 0.114, 0.02, 16, '#5a3a2a', hd(0, 0.098, -0.012));
        // 활: 굽은 나무와 시위
        const o = { bone: 'handL' }, N = 10, P = Array.from({ length: N + 1 }, (_, i) => { const t = i / N * 2 - 1; return [0, -0.045 + (1 - t * t) * -0.13 + Math.pow(Math.abs(t), 6) * -0.03, t * 0.5]; }); for (let i = 0; i < N; i++) B.tube(P[i], P[i + 1], 0.013, 0.013, 7, i > 3 && i < 6 ? '#3a2c24' : '#8a5a34', o); B.tube(P[0], P[N], 0.0025, 0.0025, 4, '#f2e8d0', o);
        B.cyl(0.05, 0.042, 0.34, 10, '#6a4630', at('chest', 0.05, 0.02, -0.15, { rot: [0.12, 0, 0.42] })); for (let i = 0; i < 5; i++) { const x = -0.06 + (i % 3) * 0.022, z = -0.15 + (i > 2 ? 0.02 : -0.012); B.tube([x, 0.16, z], [x - 0.045, 0.265, z - 0.01], 0.004, 0.004, 5, '#d8c8a0', { bone: 'chest' }); B.box(0.026, 0.05, 0.006, i % 2 ? '#c8452e' : '#f0e8d8', at('chest', x - 0.04, 0.262, z - 0.01, { rot: [0, 0, 0.4] })); }
      },
    }, stance: { ...FIGHT.stance, armL: [-0.55, 0, 0.34], foreL: [-0.5, -0.2, 0] }, gait: FIGHT.gait,
  },
  // 두령: 떡 벌어진 어깨에 늑대 털, 한쪽 눈가리개, 넓적한 큰칼
  bandit_chief: {
    spec: {
      build: 'm', frame: 'hero', imp: 'M', hands: { R: 'grip' }, skin: '#c98d60', hair: '#1f1a1c', eye: '#6a2a1a', brow: '#1a1618', hairdo: { back: 'topknot', bang: 'none', line: 0.6 }, beard: '#1f1a1c', face: { browW: 0.12 }, coat: '#6a2a28', coat2: '#4e1f20', coatLen: 0.52, coatFlare: 0.28, trim: '#c8963c', hem: '#c8963c', sash: '#2a2426', sashLen: 0.36, pants: '#3a3236', boots: '#2a2220', bootTop: 0.3, sleeve: 'bare', bracer: '#4a3428', bracerTrim: '#c8963c',
      bodyK: { sh: 1.1, limb: 1.22, waist: 1.18, hip: 1.08, belly: 0.16 }, dimK: { shoulderW: 1.12, hipW: 1.06 },
      extras(B) {
        furs(B, '#8a8c96', '#6a6c78', 13, 0.14); B.orb(0.05, '#a8aab4', at('chest', 0.19, 0.16, 0.03, { scale: [1.2, 0.8, 1.1] }), 10, 8);
        B.orb(0.03, '#1a1618', hd(0.043, 0.012, 0.1, { scale: [1.05, 0.95, 0.36] }), 12, 8); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; B.box(0.04, 0.012, 0.008, '#1a1618', hd(Math.sin(a) * 0.112, 0.03 + Math.cos(a) * 0.012, Math.cos(a) * 0.116 - 0.004, { rot: [0, a, 0] })); }
        // 큰칼: 넓은 날에 고리 셋
        B.rod(0.017, 0.017, -0.16, 0.16, 10, '#3a2620', F()); B.orb(0.034, '#c8963c', F(-0.18), 10, 8); B.box(0.05, 0.15, 0.03, '#c8963c', F(0.17));
        const q = [[0.19, -0.05, 0.06], [0.5, -0.055, 0.085], [0.78, -0.05, 0.115], [0.9, -0.005, 0.105], [0.97, 0.05, 0.06]]; B.sweep(q.map(([z, y0, w]) => ({ p: [0, -0.045 + y0 * 0.4 + 0.02, z], rx: 0.011, rz: w, col: '#aab2c0' })), { seg: 10, bone: 'handR', ref: [0, 1, 0], capStart: 'flat', capEnd: 'round' }); B.sweep(q.map(([z, y0, w]) => ({ p: [0, -0.045 + y0 * 0.4 + 0.02 - w * 0.86, z], rx: 0.0065, rz: w * 0.2, col: '#eef4ff' })), { seg: 8, bone: 'handR', ref: [0, 1, 0], capStart: 'flat', capEnd: 'round' });
        for (const z of [0.4, 0.55, 0.7]) B.tube([-0.026, 0.045, z], [0.026, 0.045, z], 0.008, 0.008, 6, '#e8b84c', { bone: 'handR' });
      },
    }, scale: 1.16, stance: { ...FIGHT.stance, armR: [-0.1, 0, -0.5], foreR: [-0.9, 0.2, 0] }, gait: { ...FIGHT.gait, stride: 0.95 },
  },
  // ---------------------------------------------------------------- 길손
  guest_farmer: {
    spec: {
      ...RAG, imp: 'M', build: 'm', skin: '#cf9668', hair: '#3a3232', beard: '#3a3232', face: { smile: 0.03, blush: 0.2 }, coat: '#efe6d0', coat2: '#d8ccb0', coatLen: 0.32, coatFlare: 0.22, collar: true, trim: '#c8b890', sash: '#8a7a5c', sashLen: 0.18, pants: '#e4dac0', legWrap: '#c8bc9c', boots: '#caa45c', sleeve: 'narrow', bracer: '#efe6d0', hat: 'headband', hatColor: '#f6f0e0',
      extras(B) { B.cyl(0.24, 0.05, 0.12, 20, '#d8b868', at('chest', 0, 0.06, -0.21, { rot: [PI / 2 - 0.16, 0, 0] })); for (let i = 0; i < 9; i++) { const a = i * 0.7; B.sweep([{ p: [Math.sin(a) * 0.1, 0.06 + Math.cos(a) * 0.1, -0.28], r: 0.014, col: '#4a9a48' }, { p: [Math.sin(a) * 0.14, 0.02 + Math.cos(a) * 0.12, -0.31], r: 0.012 }, { p: [Math.sin(a) * 0.17, -0.02 + Math.cos(a) * 0.13, -0.31], r: 0.003, col: '#7ac060' }], { seg: 6, bone: 'chest', capStart: 'round', capEnd: 'round' }); } },
    }, ...STAND,
  },
  guest_child: {
    spec: {
      build: 'f', frame: 'slim', imp: 'S', skin: '#f2c8a4', hair: '#3a2a2a', eye: '#6a3a24', hairdo: { back: 'braid', bang: 'curtain' }, face: { smile: 0, blush: 0.4 }, bodyK: { bust: 0.8, sh: 0.92 }, skirt: '#e86a72', skirtFlare: 0.34, skirtLen: 0.9, coat: '#ffd98a', coat2: '#ffd98a', trim: '#fff6ea', ribbon: '#e2432e', hem: '#c84a58', sleeve: 'narrow', bracer: '#7ac0a0', bracerTrim: '#fff6ea', boots: '#f6f3ea',
      extras(B) { B.orb(0.03, '#e2432e', hd(0, -0.1, -0.13, { scale: [1.5, 0.8, 0.7] }), 10, 7); },
    }, scale: 0.7, stance: { spine: [0.08, 0, 0], head: [0.1, 0, 0], armR: [-0.5, 0, -0.1], foreR: [-1.7, 0.5, 0], armL: [-0.5, 0, 0.1], foreL: [-1.7, -0.5, 0] }, gait: { stride: 0.8, kick: 0.6 },
  },
  guest_sage: {
    spec: {
      build: 'm', imp: 'E', skin: '#f0cfae', hands: { R: 'grip' }, hair: '#ffffff', hair2: '#ffffff', eye: '#4a6a7a', hairdo: { back: 'topknot', bang: 'none', line: 0.6 }, beard: 'long', beardColor: '#ffffff', brow: '#f6f6fa', face: { smile: 0.05, blush: 0.2 }, coat: '#eaf4f0', coat2: '#d2e6e0', coatLen: 0.84, coatFlare: 0.32, trim: '#5a9a90', hem: '#5a9a90', sash: '#5a9a90', sashLen: 0.4, sleeve: 'wide', cuff: '#5a9a90', pants: '#f4f8f4', boots: '#f6f3ea', bodyK: { sh: 0.95, limb: 0.92 },
      extras(B) { B.tube([0, -0.045, -0.62], [0, -0.045, 0.62], 0.013, 0.016, 8, '#8a6a48', { bone: 'handR' }); B.sweep([[0, 0.62, 0.02], [0.05, 0.7, 0.022], [0.02, 0.78, 0.02], [-0.05, 0.76, 0.014]].map(([y, z, r]) => ({ p: [0, -0.045 + y, z], r, col: '#8a6a48' })), { seg: 8, bone: 'handR', capStart: 'round', capEnd: 'round' }); B.orb(0.032, '#e8a04a', { bone: 'handR', pos: [0, -0.07, 0.6], scale: [1, 1.2, 1] }, 10, 8); B.orb(0.022, '#e8a04a', { bone: 'handR', pos: [0, -0.03, 0.62] }, 10, 8); },
    }, stance: { spine: [0.12, 0, 0], head: [-0.1, 0, 0], armL: [0.3, 0, 0.1], foreL: [-0.4, 0.8, 0], armR: [-0.45, 0, -0.14], foreR: [-0.8, 0, 0], handR: [0.75, 0, 0] }, gait: { stride: 0.8, kick: 0.4 },
  },
  guest_singer: {
    spec: {
      build: 'm', frame: 'slim', imp: 'M', hands: { R: 'grip' }, skin: '#dca67a', hair: '#2a2223', eye: '#5a3a22', beard: '#2a2223', hairdo: { back: 'short', bang: 'none', line: 0.6 }, face: { smile: 0.07, blush: 0.26 }, coat: '#4a78b8', coat2: '#3a5f98', coatLen: 0.6, coatFlare: 0.28, trim: '#fff6ea', hem: '#fff6ea', sash: '#e8c04a', sashLen: 0.36, sleeve: 'narrow', bracer: '#fff6ea', pants: '#f2ecdc', boots: '#caa45c', hat: 'gat',
      extras(B) { B.cyl(0.13, 0.13, 0.15, 20, '#c8452e', at('hips', -0.2, 0.0, 0.06, { rot: [0, 0, PI / 2] })); for (const s of [1, -1]) { B.cyl(0.128, 0.128, 0.012, 20, '#f4e6c4', at('hips', -0.2 + s * 0.08, 0.0, 0.06, { rot: [0, 0, PI / 2] })); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; B.orb(0.009, '#e8b84c', at('hips', -0.2 + s * 0.066, Math.sin(a) * 0.132, 0.06 + Math.cos(a) * 0.132), 6, 5); } } B.rod(0.01, 0.014, -0.08, 0.3, 8, '#b98a4c', F()); B.orb(0.02, '#b98a4c', F(0.3), 8, 6); B.sweep([[0.1, 0.02], [0.0, 0.1], [-0.1, 0.02], [0, -0.06], [0.1, 0.02]].map(([x, z]) => ({ p: [x, 0.17, z + 0.0], r: 0.022, col: '#fbf6ea' })), { seg: 8, bone: 'chest' }); },
    }, ...STAND, stance: { ...STAND.stance, armR: [-0.7, 0, -0.3], foreR: [-1.1, 0.2, 0], head: [-0.08, 0, 0.06] },
  },
  guest_fox: {
    spec: {
      build: 'f', frame: 'glam', imp: 'S', skin: '#fbdcc4', hair: '#2a1a22', eye: '#d8822a', hairdo: { back: 'long', bang: 'curtain' }, face: { smile: 0.04, blush: 0.34, tilt: 0.12, browArch: 0.05 }, skirt: '#c8305a', skirtFlare: 0.36, skirtLen: 1.0, coat: '#fff4ee', coat2: '#fff4ee', trim: '#c8305a', ribbon: '#7a2a5a', hem: '#f2c65a', sleeve: 'narrow', bracer: '#fff4ee', bracerTrim: '#c8305a', boots: '#fff4ee', pin: '#f2c65a',
      extras(B) { B.sweep([[0.02, 0.2, 0.03], [0.05, 0.05, 0.055], [0.1, -0.02, 0.05], [0.14, -0.06, 0.004]].map(([x, y, r], i) => ({ p: [x, -0.86 + y, -0.24 - i * 0.045], r, col: i > 2 ? '#fff4e4' : '#d8622a' })), { seg: 9, bone: 'hips', capStart: 'round', capEnd: 'round' }); },
    }, stance: { spine: [0.02, 0.06, 0.02], head: [0.04, 0.06, 0.1], armR: [-0.35, 0, -0.08], foreR: [-1.5, 0.75, 0], armL: [-0.35, 0, 0.08], foreL: [-1.5, -0.75, 0] }, gait: { stride: 0.8, kick: 0.45 },
  },
  guest_spy: {
    spec: {
      build: 'm', frame: 'slim', imp: 'S', skin: '#e4b68c', hair: '#1f1a1e', eye: '#3a3a4a', brow: '#1a1618', hairdo: { back: 'short', bang: 'none', line: 0.6 }, beard: '#1f1a1e', face: { smile: 0.02, browW: 0.08 }, coat: '#c8d4e2', coat2: '#aebccc', coatLen: 0.84, coatFlare: 0.31, trim: '#2a3040', hem: '#2a3040', sash: '#2a3040', sashLen: 0.4, sleeve: 'wide', cuff: '#f4f8fc', pants: '#eef2f6', boots: '#2a2a32', hat: 'gat',
      extras(B) { B.rod(0.012, 0.012, -0.2, 0.08, 8, '#3a2620', at('hips', -0.17, -0.02, 0.1, { rot: [0.5, 0, 0] })); B.orb(0.02, '#c8963c', at('hips', -0.17, 0.02, 0.2), 8, 6); B.box(0.24, 0.1, 0.05, '#7a5a9a', at('chest', 0, 0.0, -0.15, { rot: [0, 0, 0.3] })); B.box(0.05, 0.11, 0.056, '#5e4478', at('chest', 0, 0.0, -0.15, { rot: [0, 0, 0.3] })); },
    }, stance: { ...STAND.stance, armR: [0.3, 0, -0.1], foreR: [-0.4, -0.8, 0], armL: [-0.4, 0, 0.12], foreL: [-1.4, -0.6, 0], head: [0.05, -0.12, 0] }, gait: { stride: 0.9, kick: 0.5 },
  },
  guest_wet: {
    spec: {
      build: 'f', frame: 'slim', imp: 'S', skin: '#cfdce0', hair: '#16202a', hair2: '#2a3a48', eye: '#7ab0c0', hairdo: { back: 'long', bang: 'curtain' }, face: { smile: 0, blush: 0, browArch: -0.03 }, skirt: '#a8c0cc', skirtFlare: 0.3, skirtLen: 1.0, coat: '#dce8ec', coat2: '#dce8ec', trim: '#8aa4b0', ribbon: '#5a7a8a', hem: '#7a98a6', sleeve: 'narrow', bracer: '#dce8ec', bracerTrim: '#8aa4b0', boots: '#cfdce0',
      extras(B) { for (let i = 0; i < 7; i++) { const a = i * 0.9; B.orb(0.012, '#d8f4ff', at('hips', Math.sin(a) * 0.22, -0.4 - (i % 3) * 0.14, Math.cos(a) * 0.2, { scale: [0.8, 1.6, 0.8] }), 7, 6); } },
    }, stance: { spine: [0.12, 0, 0], head: [0.22, 0, 0.06], armR: [0.02, 0, -0.08], foreR: [-0.2, 0, 0], armL: [0.02, 0, 0.08], foreL: [-0.2, 0, 0] }, gait: { stride: 0.6, kick: 0.2 },
  },
  // ---------------------------------------------------------------- 짐터를 지키는 이(짐꾼과 셈 보는 이). 땅이 바뀌어도 셈은 같다
  carter: {
    spec: {
      build: 'm', frame: 'hero', imp: 'M', skin: '#d99c6c', hair: '#2a2223', eye: '#4a2e1c', hairdo: { back: 'short', bang: 'up' }, face: { smile: 0.06, blush: 0.2, browW: 0.08 }, coat: '#3f7f6a', coat2: '#316455', coatLen: 0.24, coatFlare: 0.18, trim: '#f4e8c8', sash: '#e8b84c', sashLen: 0.24, pants: '#efe6d0', legWrap: '#c8bc9c', boots: '#8a5a34', sleeve: 'bare', bracer: '#e8dcc0', hat: 'headband', hatColor: '#f6f0e0', bodyK: { sh: 1.04, limb: 1.14, waist: 1.08 },
      extras(B) { B.sweep([[0.105, 0.03], [0.0, 0.11], [-0.105, 0.03], [0, -0.075], [0.105, 0.03]].map(([x, z]) => ({ p: [x, 0.165, z], r: 0.022, col: '#fbf6ea' })), { seg: 8, bone: 'chest' }); for (let i = 0; i < 4; i++) B.tube([-0.16, 0.04 - i * 0.02, 0.1], [-0.2, -0.1 - i * 0.02, 0.09], 0.01, 0.01, 6, '#c8a45a', { bone: 'hips' }); },
    }, stance: { spine: [0.02, 0, 0], armR: [0.1, 0, -0.5], foreR: [-1.35, -0.9, 0], armL: [0.1, 0, 0.5], foreL: [-1.35, 0.9, 0], legL: [0, 0, 0.09], legR: [0, 0, -0.09] }, gait: { stride: 0.95, kick: 0.6 },
  },
  clerk: {
    spec: {
      build: 'f', frame: 'slim', imp: 'M', hands: { L: 'grip' }, skin: '#ecc09a', hair: '#3a2628', eye: '#5a3a22', hairdo: { back: 'bun', bang: 'curtain' }, face: { smile: 0.05, blush: 0.28 }, skirt: '#5a4a8a', skirtFlare: 0.33, skirtLen: 0.98, coat: '#f2c86a', coat2: '#f2c86a', trim: '#fff6ea', ribbon: '#5a4a8a', hem: '#3f3468', sleeve: 'narrow', bracer: '#f2c86a', bracerTrim: '#fff6ea', apron: '#f8f5ec', boots: '#f6f3ea', pin: '#4aa884',
      extras(B) { B.box(0.02, 0.16, 0.24, '#8a3a2a', { bone: 'handL', pos: [0, -0.11, 0.03] }); B.box(0.014, 0.15, 0.225, '#fbf4e0', { bone: 'handL', pos: [-0.01, -0.11, 0.03] }); for (let i = 0; i < 4; i++) B.box(0.003, 0.11, 0.006, '#4a4040', { bone: 'handL', pos: [-0.019, -0.11, -0.045 + i * 0.045] }); },
    }, stance: { spine: [0.05, 0, 0], head: [0.1, 0, 0], armL: [-0.55, 0, 0.16], foreL: [-1.3, -0.5, 0], armR: [-0.4, 0, -0.14], foreR: [-1.55, 0.6, 0] }, gait: { stride: 0.84, kick: 0.5 },
  },
};
