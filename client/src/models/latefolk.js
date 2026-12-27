// 새로 생긴 마을과 바깥 땅에 사는 이들의 차림(npcLook). character.js 의 NPC_LOOK 에 섞여 들어간다
//   extras(B, ctx) 빛을 받는 부분, glow(G, ctx) 스스로 빛나는 부분
import * as THREE from 'three';
import { star } from './weaponkit.js';

const PI = Math.PI, TAU = PI * 2;
const at = (bone, x, y, z, o = {}) => ({ bone, pos: [x, y, z], ...o });
const F = (z = 0, o = {}) => ({ bone: 'handR', pos: [0, -0.045, z], ...o });
const gam = (B, bone, x, y, z, r, c = '#f07a22') => { B.orb(r, c, at(bone, x, y, z, { scale: [1.08, 0.9, 1.08] }), 10, 8); B.box(r * 1.3, 0.006, r * 0.5, '#6c7a34', at(bone, x, y + r * 0.88, z)); B.box(r * 0.5, 0.006, r * 1.3, '#6c7a34', at(bone, x, y + r * 0.88, z)); };

export const LATEFOLK = {
  // 서리 할멈: 감물 들인 갈옷에 흰 머릿수건, 감 따는 긴 장대를 지팡이 삼는다. 허리에 곶감 한 줄
  gamgranny: {
    spec: {
      hands: { R: 'grip' },
      build: 'f', imp: 'E', skin: '#e2b088', hair: '#e6e2e6', hair2: '#ffffff', eye: '#7a4a2a', hairdo: { back: 'bun', bang: 'none', line: 0.56 }, pin: '#c8553a', brow: '#bab4b8', face: { smile: 0.03, blush: 0.34, tilt: 0.03, browW: 0.055, browArch: 0.05, nose: 1.08 }, bodyK: { waist: 1.16, bust: 0.94, sh: 0.96 },
      skirt: '#9a4e2c', skirtFlare: 0.35, skirtLen: 0.96, coat: '#d08a4c', coat2: '#d08a4c', trim: '#fff0d4', ribbon: '#7a2a1e', hem: '#e8b070', sleeve: 'narrow', bracer: '#9a4e2c', bracerTrim: '#f4d8a4', boots: '#f6f0e2',
      extras(B, ctx) {
        // 앞치마와 거기 담은 감
        B.box(0.23, 0.27, 0.016, '#f4e4c4', at('hips', 0, -0.13, 0.172, { rot: [-0.13, 0, 0] })); B.box(0.17, 0.09, 0.05, '#e6cfa2', at('hips', 0, -0.14, 0.2, { rot: [-0.13, 0, 0] })); for (const [x, y] of [[-0.05, -0.085], [0.01, -0.075], [0.06, -0.088]]) gam(B, 'hips', x, y, 0.208, 0.029);
        for (let i = 0; i < 6; i++) B.orb(0.018, i % 2 ? '#a8401a' : '#c05a24', at('hips', -0.17, -0.04 - i * 0.04, 0.09), 8, 6); B.tube([-0.17, 0.02, 0.09], [-0.17, -0.26, 0.09], 0.003, 0.003, 4, '#f0e2c0', { bone: 'hips' });
        // 감 따는 장대: 끝에 주머니와 갈고리
        B.rod(0.012, 0.014, -0.62, 1.0, 8, '#b98a4c', F()); for (const z of [-0.4, 0, 0.45, 0.8]) B.rod(0.017, 0.017, z, z + 0.012, 8, '#8a6230', F()); B.tube([0, -0.045, 0.98], [0, -0.0, 1.1], 0.01, 0.006, 6, '#6a5a4a', { bone: 'handR' }); B.orb(0.05, '#e8d2a0', at('handR', 0, -0.07, 0.98, { scale: [1, 1.2, 0.8] }), 10, 8); gam(B, 'handR', 0, -0.03, 0.98, 0.034);
        // 머릿수건
        const hd = (x, y, z, o = {}) => at('head', x, y, z, o); B.orb(0.146, '#f6efe0', hd(0, 0.075, -0.026, { scale: [1.0, 0.72, 1.02] }), 16, 10); B.orb(0.04, '#f6efe0', hd(0, 0.04, -0.17, { scale: [1.5, 0.8, 0.7] }), 10, 8); for (const s of [1, -1]) B.tube([s * 0.03, 0.03, -0.18], [s * 0.07, -0.05, -0.2], 0.018, 0.008, 6, '#f6efe0', { bone: 'head' });
      },
    },
    stance: { spine: [0.3, 0, 0], head: [-0.22, 0.04, 0.04], armL: [-0.2, 0, 0.3], foreL: [-1.4, -0.9, 0], armR: [-0.62, 0, -0.2], foreR: [-0.85, 0, 0], handR: [0.55, 0, 0] },
    gait: { stride: 0.66, kick: 0.34 },
  },
  // 황소 장사: 소매 없는 저고리에 붉은 샅바, 허리에는 상으로 탄 놋쇠 쇠머리
  bullman: {
    spec: {
      build: 'm', frame: 'hero', imp: 'M', skin: '#d99a68', hair: '#241d1f', eye: '#4a2e1c', hairdo: { back: 'topknot', bang: 'none', line: 0.6 }, beard: '#2a2220', brow: '#241d1f', face: { smile: 0.05, browW: 0.09, blush: 0.12 },
      coat: '#f3ead8', coat2: '#dccfb4', coatLen: 0.2, coatFlare: 0.12, trim: '#c8432f', sash: '#d23a2c', sashLen: 0.3, pants: '#f6efe0', legWrap: '#d9cba8', boots: '#caa066', sleeve: 'bare', bracer: '#c8432f', hat: 'headband', hatColor: '#d23a2c',
      bodyK: { sh: 1.06, limb: 1.2, waist: 1.16, hip: 1.08, belly: 0.22 }, dimK: { shoulderW: 1.08, hipW: 1.05 },
      extras(B) {
        const o = (x, y, z, e = {}) => ({ bone: 'hips', pos: [x, y, z], ...e }); B.orb(0.034, '#e8b84a', o(0, 0.02, 0.185, { scale: [0.9, 1.1, 0.5] }), 12, 9); B.orb(0.022, '#f6d680', o(0, -0.006, 0.2, { scale: [1.1, 0.7, 0.5] }), 10, 7);
        for (const s of [1, -1]) { B.sweep([[0.022, 0.045, 0.186, 0.009], [0.052, 0.054, 0.186, 0.0085], [0.066, 0.078, 0.188, 0.003]].map(([x, y, z, r]) => ({ p: [s * x, y, z], r, col: '#fff2cc' })), { seg: 6, bone: 'hips', capStart: 'round', capEnd: 'round' }); B.orb(0.0055, '#3a2418', o(s * 0.013, 0.026, 0.202), 6, 5); }
      },
    },
    stance: { spine: [0.05, 0, 0], head: [-0.03, 0, 0], armR: [0.05, 0, -0.42], foreR: [-0.5, 0.2, 0], armL: [0.05, 0, 0.42], foreL: [-0.5, -0.2, 0], legL: [0, 0, 0.12], legR: [0, 0, -0.12] },
    gait: { stride: 0.95, kick: 0.6, arm: 0.6 },
  },
  // 복례 할멈: 잔칫날이라 연지빛 저고리를 꺼내 입고, 허리춤에 윷가락 네 짝을 꽂았다
  yutgranny: {
    spec: {
      build: 'f', frame: 'slim', imp: 'E', skin: '#ecc4a0', hair: '#dcd8e2', hair2: '#f6f4fa', eye: '#7a4a2a', hairdo: { back: 'bun', bang: 'none', line: 0.58 }, pin: '#4aa884', brow: '#b9b2c0', face: { smile: 0.05, blush: 0.36, tilt: 0.05, browW: 0.05, browArch: 0.06, nose: 1.06 }, bodyK: { waist: 1.14, bust: 0.92 },
      skirt: '#4a5a9a', skirtFlare: 0.35, skirtLen: 1.0, coat: '#e8788e', coat2: '#d8627c', coatLen: 0.3, coatFlare: 0.24, trim: '#fff6ea', ribbon: '#4a5a9a', hem: '#ffd98a', sleeve: 'wide', cuff: '#7a62c0', boots: '#f6f3ea',
      extras(B) {
        for (let i = 0; i < 4; i++) B.tube([0.1 + i * 0.02, 0.02, 0.15 - i * 0.012], [0.12 + i * 0.026, -0.13, 0.17 - i * 0.012], 0.0095, 0.0095, 7, i === 2 ? '#8a5a36' : '#f0dcb0', { bone: 'hips' });
        const hd = (x, y, z, o = {}) => at('head', x, y, z, o); for (const s of [1, -1]) B.orb(0.022, '#4aa884', hd(s * 0.1, 0.1, -0.12, { scale: [1, 1, 0.6] }), 10, 7); B.orb(0.03, '#e8505a', hd(0.075, 0.155, 0.05, { scale: [1.2, 0.6, 1] }), 10, 7);
        for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; B.orb(0.014, '#ff9ab0', hd(0.075 + Math.cos(a) * 0.02, 0.166, 0.05 + Math.sin(a) * 0.02, { scale: [1, 0.6, 1] }), 7, 5); } B.orb(0.009, '#ffe08a', hd(0.075, 0.174, 0.05), 6, 5);
      },
    },
    stance: { spine: [0.22, 0, 0], head: [-0.14, 0.04, 0.04], armL: [-0.3, 0, 0.26], foreL: [-1.2, -0.7, 0], armR: [-0.3, 0, -0.26], foreR: [-1.2, 0.7, 0] },
    gait: { stride: 0.66, kick: 0.34 },
  },
  // 누리 영감: 별나루의 별지기. 밤하늘 도포에 은빛 수염, 외알 돋보기, 별을 담은 유리 등
  starkeeper: {
    spec: {
      hands: { R: 'grip' },
      build: 'm', imp: 'E', skin: '#e8c0a0', hair: '#d8dcf0', hair2: '#ffffff', eye: '#4a6ac0', hairdo: { back: 'topknot', bang: 'none', line: 0.6 }, pin: '#ffd27a',
      coat: '#3c478a', coat2: '#2c3468', coatLen: 0.82, coatFlare: 0.32, trim: '#ffe08a', hem: '#ffe08a', sash: '#8a6ac0', sashLen: 0.4, sleeve: 'wide', cuff: '#e6e8fa', beard: 'long', beardColor: '#eef0fc', brow: '#c4c8e0', boots: '#262c4e', pants: '#d8dcf0', bodyK: { sh: 0.95, limb: 0.92 },
      extras(B) {
        // 유리 등: 자루, 테, 고리
        B.rod(0.011, 0.012, -0.2, 0.34, 8, '#6a5a8c', F()); B.sweep([[0, -0.045, 0.33], [0, -0.06, 0.41], [0, -0.11, 0.45], [0, -0.16, 0.44]].map((p) => ({ p, r: 0.0095, col: '#c9a64a' })), { seg: 7, bone: 'handR', capEnd: 'round' });
        for (const z of [0.38, 0.22]) B.cyl(0.055, 0.055, 0.016, 12, '#c9a64a', at('handR', 0, -0.17, z, { rot: [PI / 2, 0, 0] })); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; B.cyl(0.005, 0.005, 0.15, 5, '#c9a64a', at('handR', Math.cos(a) * 0.05, -0.17 + Math.sin(a) * 0.05, 0.3, { rot: [PI / 2, 0, 0] })); }
        // 외알 돋보기, 허리의 별자리 두루마리
        B.add(new THREE.TorusGeometry(0.027, 0.005, 6, 18), '#ffd27a', at('head', 0.043, 0.02, 0.137)); B.tube([0.07, 0.015, 0.13], [0.1, -0.09, 0.09], 0.0025, 0.0025, 4, '#ffd27a', { bone: 'head' });
        for (const [y, r] of [[0.0, 0.2], [0.05, -0.1]]) { B.cyl(0.024, 0.024, 0.2, 10, '#f0ead8', at('hips', -0.17, y - 0.05, 0.02, { rot: [PI / 2 + r, 0, 0.1] })); B.cyl(0.027, 0.027, 0.02, 10, '#8a6ac0', at('hips', -0.17, y - 0.05, 0.02, { rot: [PI / 2 + r, 0, 0.1] })); }
      },
      glow(G) { G.orb(0.04, '#bcd8ff', at('handR', 0, -0.17, 0.3), 12, 9); star(G, [0, -0.17, 0.3], 0.05, '#fff2b0', 'x'); star(G, [0, -0.17, 0.3], 0.05, '#fff2b0', 'z'); },
    },
    stance: { spine: [0.2, 0, 0], head: [-0.2, 0.06, 0], armL: [-0.5, 0, 0.12], foreL: [-1.7, -0.7, 0], armR: [-0.55, 0, -0.2], foreR: [-0.95, 0, 0], handR: [0.05, 0, 0] },
    gait: { stride: 0.74, kick: 0.38, lean: 0.2 },
  },
};
