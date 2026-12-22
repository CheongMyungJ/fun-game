// 플레이어 캐릭터(검객·궁사·도사·자객)와 마을 NPC 모델.
// createCharacter({ classId, weaponTier, npcLook, seed }) → Model (util.js RigModel 인터페이스)
import * as THREE from 'three';
import { Builder, compileAction, glowMaterial, makeToon, shade, mix as mixHex, TAU, addOutline, outlineMaterial } from './util.js';
import { buildBody, Figure } from './body.js';

const PI = Math.PI;
const SKINS = ['#ffe4d0', '#fbd8bc', '#ffe9da', '#f3cba8'];
const HAIRS = ['#27232e', '#3a2a22', '#1f2233', '#4a3226'];

// ------------------------------------------------------------------ 직업별 차림새
const CLASS_LOOK = {
  // 검객: 쪽빛 저고리에 붉은 띠, 머리띠를 휘날리는 젊은 무사
  swordsman: {
    weapon: 'sword',
    spec: {
      hands: { R: 'grip' },
      build: 'm', hair: '#2b2734', hair2: '#4a4660', eye: '#c9822e', hairStyle: 'spiky', bangs: 'm',
      coat: '#3158c4', coat2: '#27469e', coatLen: 0.3, coatFlare: 0.215, trim: '#f6f3ea', hem: '#e9c35a',
      sash: '#cf3d33', sashLen: 0.34, pants: '#efe9da', legWrap: '#333d57', boots: '#27222a',
      sleeve: 'narrow', bracer: '#3d2f2c', bracerTrim: '#e2b84a', hat: 'headband', hatColor: '#d8402f',
      face: { style: 'm' },
      extras(B, { d, L }) {
        // 왼쪽 허리의 칼집, 왼쪽 어깨 견갑
        const p0 = [0.17, 0.12, 0.12], p1 = [0.13, -0.14, -0.5];
        const at = (t) => [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t, p0[2] + (p1[2] - p0[2]) * t];
        B.tube(at(0), at(1), 0.026, 0.02, 8, '#5c2224', { bone: 'hips' });
        B.tube(at(0), at(0.08), 0.03, 0.03, 8, '#e2b84a', { bone: 'hips' });
        B.tube(at(0.9), at(1.02), 0.024, 0.016, 8, '#e2b84a', { bone: 'hips' });
        B.tube(at(0.3), at(0.34), 0.029, 0.029, 8, '#e2b84a', { bone: 'hips' });
        B.orb(0.066, '#3a4563', { bone: 'armL', pos: [0.012, 0.004, 0], scale: [1.0, 0.7, 1.08] }, 12, 8);
        B.lathe([[0.068, -0.018], [0.073, -0.011], [0.068, -0.004]], 14, '#e2b84a', { bone: 'armL', pos: [0.012, -0.004, 0] });
        void d; void L;
      },
    },
    // stance: 싸움 자세(동작의 바탕), calm: 편히 선 자세
    stance: {
      spine: [0.12, -0.3, 0], head: [-0.06, 0.28, 0], armR: [-0.42, 0.1, -0.12], foreR: [-1.0, 0, 0], handR: [0.62, 0, 0],
      armL: [-0.3, -0.25, 0.12], foreL: [-1.05, 0, 0], handL: [-0.1, 0, 0],
      legL: [-0.42, 0.08, 0.07], shinL: [0.5, 0, 0], legR: [0.18, -0.4, -0.1], shinR: [0.42, 0, 0],
    },
    calm: {
      spine: [0.02, -0.06, 0], head: [0, 0.05, 0], armR: [0.1, 0, -0.17], foreR: [-0.24, 0, 0], handR: [0.82, 0, 0],
      armL: [0.04, 0, 0.13], foreL: [-0.26, 0, 0], legL: [-0.05, 0.05, 0.06], legR: [0.05, -0.18, -0.06], shinR: [0.06, 0, 0],
    },
    gait: { armR: 0.34 },
    runOver: { armR: [0.5, 0, -0.3], foreR: [-0.3, 0, 0], handR: [0.82, -2.75, 0] },       // 칼을 뒤로 늘어뜨리고 달린다
  },
  // 궁사: 초록 쾌자에 전립을 쓴 날랜 사냥꾼
  archer: {
    weapon: 'bow',
    spec: {
      hands: { L: 'grip' },
      build: 'f', hair: '#7a4a2e', hair2: '#b8783f', eye: '#3fa063', hairStyle: 'pony', tie: '#e0c060',
      coat: '#3f9a63', coat2: '#2f7d4e', coatLen: 0.32, coatFlare: 0.225, trim: '#f8f1dc', hem: '#e6c860',
      sash: '#8a5a30', sashTails: 0, pants: '#ece2c6', boots: '#5d3f28', bootTop: 0.3, sole: '#3d2a1c',
      sleeve: 'narrow', bracer: '#8a5a30', bracerTrim: '#e6c860', hat: 'jeonrip', hatColor: '#2c2a32', hatAccent: '#d8402f',
      extras(B, { d }) {
        // 등에 멘 화살통과 가슴 끈
        const rot = [0.22, 0, -0.5];
        B.capsule(0.05, 0.36, '#7a4a28', { bone: 'chest', rot, pos: [-0.05, 0.02, -0.15] }, 10, 3);
        B.cyl(0.056, 0.056, 0.035, 10, '#e6c860', { bone: 'chest', rot, pos: [-0.137, 0.175, -0.19] });
        for (const [dx, dz, c] of [[-0.02, 0.0, '#f6f3ea'], [0.016, 0.012, '#d8402f'], [0.0, -0.016, '#f6f3ea'], [-0.006, 0.02, '#3f9a63']]) {
          B.cyl(0.005, 0.005, 0.16, 5, '#c9a66b', { bone: 'chest', rot, pos: [-0.16 + dx, 0.225, -0.2 + dz] });
          B.box(0.03, 0.07, 0.006, c, { bone: 'chest', rot, pos: [-0.185 + dx, 0.275, -0.212 + dz] });
        }
        void d;
      },
    },
    stance: {
      spine: [0.06, -0.35, 0], head: [-0.03, 0.32, 0], armL: [-0.45, 0.3, 0.12], foreL: [-0.75, 0, 0], armR: [-0.1, 0.1, -0.12], foreR: [-1.15, 0, 0],
      legL: [-0.32, 0.1, 0.09], shinL: [0.36, 0, 0], legR: [0.16, -0.5, -0.1], shinR: [0.3, 0, 0],
    },
    calm: {
      spine: [0.01, 0.06, 0], armL: [-0.04, 0.05, 0.14], foreL: [-0.42, 0, 0], armR: [0.05, 0, -0.1], foreR: [-0.26, 0, 0],
      legL: [-0.05, 0.08, 0.05], legR: [0.05, -0.14, -0.05], shinR: [0.06, 0, 0],
    },
    gait: { armL: 0.35 },
    runOver: { armL: [-0.1, 0, 0.2], foreL: [-0.85, 0, 0] },
  },
  // 도사: 흰 도포에 갓, 긴 머리를 늘어뜨린 술사
  mage: {
    weapon: 'staff',
    spec: {
      hands: { R: 'grip' },
      build: 'm', hair: '#2b3350', hair2: '#56648f', eye: '#3f9fe6', hairStyle: 'long', bangs: 'part', sideLock: -58,
      coat: '#f5f7fb', coat2: '#dde7f5', coatLen: 0.76, coatFlare: 0.3, trim: '#5ab4f0', hem: '#5ab4f0',
      sash: '#3a78d8', sashLen: 0.4, pants: '#e4eaf2', boots: '#2b2b38', sleeve: 'wide', cuff: '#5ab4f0', hat: 'gat',
      bodyK: { sh: 0.94, limb: 0.92 },
      extras(B, { d }) {
        // 허리춤의 부적 주머니와 노리개
        B.orb(0.04, '#e8c35a', { bone: 'hips', pos: [-0.13, 0.03, 0.085], scale: [0.9, 1.15, 0.6] }, 10, 8);
        B.box(0.03, 0.03, 0.008, '#d8402f', { bone: 'hips', pos: [-0.13, 0.035, 0.11] });
        B.cyl(0.004, 0.004, 0.09, 5, '#d8402f', { bone: 'hips', pos: [-0.13, -0.055, 0.1] });
        B.orb(0.014, '#5ab4f0', { bone: 'hips', pos: [-0.13, -0.1, 0.1] }, 8, 6);
        void d;
      },
    },
    stance: {
      spine: [0.05, 0.18, 0], head: [-0.02, -0.16, 0], armR: [-0.05, 0, -0.42], foreR: [-1.2, 0, 0], handR: [-0.25, -0.46, 0], armL: [-0.55, -0.2, 0.18], foreL: [-1.15, -0.2, 0], handL: [-0.3, 0, 0],
      legL: [0.12, 0.35, 0.07], shinL: [0.24, 0, 0], legR: [-0.24, -0.1, -0.07], shinR: [0.28, 0, 0],
    },
    calm: {
      spine: [0.01, 0.04, 0], armR: [0.1, 0, -0.42], foreR: [-1.15, 0, 0], handR: [-0.45, -0.46, 0], armL: [-0.02, 0, 0.12], foreL: [-0.62, -0.4, 0],
      legL: [0.03, 0.12, 0.04], shinL: [0.04, 0, 0], legR: [-0.05, -0.1, -0.04],
    },
    gait: { armR: 0.12, stride: 0.94, kick: 0.6, lean: 0.14 },
    runOver: { armR: [-0.1, 0, -0.24], foreR: [-1.3, 0, 0], handR: [-0.02, -0.3, 0] },
  },
  // 자객: 복면에 긴 목도리를 날리는 그림자
  assassin: {
    weapon: 'dagger',
    spec: {
      hands: { L: 'grip', R: 'grip' },
      build: 'f', hair: '#33273f', hair2: '#6a4a8a', eye: '#b06cf0', hairStyle: 'pony', tie: '#9a5fe0', bangs: 'f', sideLock: -48,
      coat: '#443a63', coat2: '#372f52', coatLen: 0.2, coatFlare: 0.2, trim: '#9a5fe0', hem: '#9a5fe0',
      sash: '#8a4fd0', sashLen: 0.26, pants: '#383050', legWrap: '#54407a', boots: '#27212f', sleeve: 'narrow', bracer: '#5e3f8a', bracerTrim: '#b88af0',
      mask: '#5a3f86', scarf: { color: '#8a4fd0', color2: '#a070e8', len: 0.62 },
      face: { style: 'f', eyeTilt: 0.12, eyeH: 0.03, blush: 0, browIn: 0.004, browOut: -0.003 },
      extras(B) {
        // 허벅지의 표창 주머니
        B.box(0.05, 0.09, 0.03, '#27212f', { bone: 'legR', pos: [-0.075, -0.17, 0.03], rot: [0, -0.4, 0] });
        B.lathe([[0.094, 0], [0.097, 0.012], [0.094, 0.024]], 12, '#5e3f8a', { bone: 'legR', pos: [0, -0.2, 0], scale: [0.95, 1, 1] });
      },
    },
    stance: {
      spine: [0.2, 0, 0], head: [-0.15, 0, 0], legL: [-0.5, 0, 0.08], shinL: [0.8, 0, 0], legR: [-0.25, 0, -0.08], shinR: [0.7, 0, 0],
      armR: [-0.25, 0, -0.3], foreR: [-1.0, 0, 0], handR: [0.3, 0, 0], armL: [-0.25, 0, 0.3], foreL: [-1.0, 0, 0], handL: [0.3, 0, 0],
    },
    calm: {
      spine: [0.05, 0.05, 0], head: [-0.05, -0.04, 0], legL: [-0.12, 0.06, 0.06], shinL: [0.14, 0, 0], legR: [0.05, -0.22, -0.07], shinR: [0.12, 0, 0],
      armR: [0.1, 0, -0.16], foreR: [-0.42, 0, 0], handR: [0.62, 0, 0], armL: [0.06, 0, 0.17], foreL: [-0.5, 0, 0], handL: [0.6, 0, 0],
    },
    gait: { arm: 0.1, lean: 0.5, hip: 1.2, bounce: 0.7 },
    runOver: {
      armL: [0.95, 0, 0.25], armR: [0.95, 0, -0.25], foreL: [-0.2, 0, 0], foreR: [-0.2, 0, 0], handL: [0.6, 0, 0], handR: [0.6, 0, 0],
    },
  },
};

// ------------------------------------------------------------------ NPC 차림새
const NPC_STANCE = { armL: [0.02, 0, 0.08], armR: [0.02, 0, -0.08], foreL: [-0.2, 0, 0], foreR: [-0.2, 0, 0] };
const NPC_LOOK = {
  elder: {
    spec: {
      hands: { R: 'grip' },
      build: 'm', hair: '#ecebf0', hair2: '#ffffff', eye: '#5a4a3a', hairStyle: 'topknot', bangs: 'none', sideLock: 0, hairline: 0.62,
      coat: '#f5f2ea', coat2: '#e6e1d4', coatLen: 0.78, coatFlare: 0.3, trim: '#b9b3a0', hem: '#b9b3a0', sash: '#5f7186', sashLen: 0.36,
      sleeve: 'wide', cuff: '#b9b3a0', hat: 'gat', beard: 'long', beardColor: '#f4f4f6', brow: '#a9a6b4', boots: '#2a2a2e', pants: '#e8e4d8',
      face: { style: 'elder' }, bodyK: { sh: 0.92, limb: 0.9 },
      extras(B) {
        // 지팡이
        B.cyl(0.013, 0.011, 1.17, 6, '#6b4a2e', { bone: 'handR', pos: [0, -0.54, 0.03] });
        B.orb(0.028, '#7a5636', { bone: 'handR', pos: [0, 0.045, 0.035] }, 8, 6);
      },
    },
    stance: { spine: [0.24, 0, 0], head: [-0.16, 0, 0], armL: [0.45, 0, -0.02], foreL: [-0.35, 0.9, 0], armR: [-0.45, 0, -0.12], foreR: [-0.75, 0, 0], handR: [0.2, 0, 0], legL: [-0.1, 0, 0.03], shinL: [0.2, 0, 0], legR: [-0.1, 0, -0.03], shinR: [0.2, 0, 0] },
    gait: { stride: 0.78, kick: 0.4, lean: 0.25, arm: 0.1 },
  },
  tavern: {
    spec: {
      build: 'f', hair: '#2a2226', eye: '#7a4a2a', hairStyle: 'bun', bangs: 'part', sideLock: -34,
      skirt: '#c23a52', skirtFlare: 0.34, skirtLen: 1.0, coat: '#f3d98c', coat2: '#f3d98c', trim: '#ffffff', ribbon: '#c23a52', hem: '#a82c44',
      sleeve: 'narrow', bracer: '#f3d98c', bracerTrim: '#ffffff', apron: '#f8f5ec', boots: '#f6f3ea',
    },
    stance: { armL: [-0.1, 0, 0.5], foreL: [-1.5, -1.0, 0], armR: [-0.1, 0, -0.5], foreR: [-1.5, 1.0, 0], spine: [0.02, 0, 0] },
    gait: { stride: 0.84, kick: 0.5 },
  },
  smith: {
    spec: {
      hands: { R: 'grip' },
      build: 'm', skin: '#dea878', hair: '#2a2220', eye: '#4a3020', hairStyle: 'short', bangs: 'm', beard: '#2a2220',
      coat: '#7a5434', coat2: '#5a3e28', coatLen: 0.36, coatFlare: 0.25, trim: null, collar: false, sash: '#2a2420', sashTails: 0,
      pants: '#514639', boots: '#231f1c', bootTop: 0.2, sleeve: 'bare', bracer: '#2a2420', hat: 'headband', hatColor: '#ece6d6',
      bodyK: { sh: 1.14, limb: 1.24, waist: 1.18, hip: 1.08 }, face: { style: 'man' },
      extras(B) {
        // 가죽 앞치마와 오른손의 망치
        B.box(0.25, 0.36, 0.014, '#4a3424', { bone: 'hips', pos: [0, -0.1, 0.128], rot: [-0.1, 0, 0] });
        B.box(0.2, 0.16, 0.014, '#4a3424', { bone: 'spine', pos: [0, 0.1, 0.128], rot: [0.06, 0, 0] });
        B.rod(0.016, 0.016, -0.1, 0.4, 8, '#6b4526', { bone: 'handR', pos: [0, -0.045, 0] });
        B.box(0.085, 0.16, 0.1, '#565c66', { bone: 'handR', pos: [0, -0.045, 0.43] });
        B.box(0.09, 0.03, 0.105, '#3a3f48', { bone: 'handR', pos: [0, -0.045, 0.43] });
      },
    },
    stance: { armR: [0.05, 0, -0.2], foreR: [-0.6, 0, 0], handR: [0.4, 0, 0], armL: [0, 0, 0.5], foreL: [-1.4, -1.1, 0], spine: [0.03, 0, 0], legL: [0, 0, 0.1], legR: [0, 0, -0.1] },
  },
  merchant: {
    spec: {
      build: 'm', hair: '#33261e', eye: '#5a3a22', hairStyle: 'short',
      coat: '#cfa868', coat2: '#b8905a', coatLen: 0.34, coatFlare: 0.24, trim: '#f6f3ea', sash: '#7a5a3a', sashTails: 0,
      pants: '#ece6d6', legWrap: '#dcd4bc', boots: '#c8a45a', sleeve: 'narrow', bracer: '#b8905a', hat: 'paeraengi',
      extras(B) {
        // 등짐(봇짐)
        B.orb(0.2, '#3f66a0', { bone: 'chest', pos: [0, 0.06, -0.27], scale: [1.1, 0.95, 0.85] }, 14, 10);
        B.orb(0.13, '#e0b84e', { bone: 'spine', pos: [0, 0.0, -0.24], scale: [1.25, 0.8, 0.9] }, 12, 8);
        B.orb(0.03, '#f6f3ea', { bone: 'chest', pos: [0, 0.09, -0.44] }, 8, 6);
        for (const sx of [1, -1]) B.tube([sx * 0.1, 0.16, 0.07], [sx * 0.09, -0.1, 0.1], 0.014, 0.014, 6, '#f6f3ea', { bone: 'chest' });
      },
    },
    stance: { spine: [0.12, 0, 0], head: [-0.08, 0, 0], armL: [-0.2, 0, 0.15], foreL: [-1.3, -0.5, 0], armR: [0, 0, -0.1], foreR: [-0.3, 0, 0] },
  },
  trader: {
    spec: {
      build: 'm', hair: '#2a2424', eye: '#4a3020', hairStyle: 'topknot', bangs: 'none', sideLock: 0, hairline: 0.6,
      coat: '#7a3a92', coat2: '#642c7c', coatLen: 0.76, coatFlare: 0.34, trim: '#e8c35a', hem: '#e8c35a', sash: '#e8c35a', sashLen: 0.3,
      sleeve: 'wide', cuff: '#e8c35a', hat: 'gat', hatAccent: '#e8c35a', boots: '#1e1e26', pants: '#e8e2d2',
      bodyK: { belly: 1, sh: 1.04, waist: 1.1, hip: 1.12, limb: 1.05 }, face: { style: 'man', smile: 0.007, blush: 0.2 },
      extras(B) {
        B.orb(0.05, '#d8402f', { bone: 'hips', pos: [0.17, 0.0, 0.12], scale: [0.9, 1.15, 0.7] }, 10, 8);   // 돈주머니
        B.cyl(0.02, 0.03, 0.02, 8, '#e8c35a', { bone: 'hips', pos: [0.17, 0.06, 0.12] });
      },
    },
    stance: { armL: [-0.15, 0, 0.25], foreL: [-1.25, -0.9, 0], armR: [-0.15, 0, -0.25], foreR: [-1.25, 0.9, 0], spine: [-0.04, 0, 0] },
    gait: { stride: 0.86, kick: 0.5 },
  },
  villager_f: {
    spec: {
      build: 'f', hair: '#3a2a22', hair2: '#5a4032', eye: '#6a4a2a', hairStyle: 'braid',
      skirt: '#3f74b0', skirtFlare: 0.32, skirtLen: 0.98, coat: '#fbe6ee', coat2: '#fbe6ee', trim: '#ffffff', ribbon: '#e0527a', hem: '#345f94',
      sleeve: 'narrow', bracer: '#fbe6ee', bracerTrim: '#ffffff', boots: '#f6f3ea',
      extras(B) {
        // 팔에 건 약초 바구니
        B.lathe([[0.07, 0], [0.1, 0.02], [0.115, 0.1], [0.108, 0.1], [0.09, 0.03], [0, 0.02]], 14, '#b8904e', { bone: 'foreL', pos: [0.02, -0.3, 0.02] });
        B.orb(0.09, '#6fb45c', { bone: 'foreL', pos: [0.02, -0.21, 0.02], scale: [1, 0.5, 1] }, 10, 6);
        B.orb(0.03, '#e8527a', { bone: 'foreL', pos: [0.05, -0.18, 0.04] }, 8, 6);
      },
    },
    stance: { armL: [-0.1, 0, 0.15], foreL: [-1.3, 0, 0], armR: [0.02, 0, -0.1], foreR: [-0.25, 0, 0] },
    gait: { stride: 0.84, kick: 0.5 },
  },
  // 무녀: 흰 장옷에 붉은 치마, 부채와 방울
  shaman: {
    spec: {
      hands: { R: 'grip' },
      build: 'f', hair: '#1e1a22', hair2: '#4a3a52', eye: '#8a3a6a', hairStyle: 'long', bangs: 'f', sideLock: -56,
      skirt: '#c8283a', skirtFlare: 0.36, skirtLen: 1.0, coat: '#fbf8f2', coat2: '#f0eae0', coatLen: 0.5, coatFlare: 0.28, trim: '#e8c35a', ribbon: '#3a6ad0', hem: '#e8c35a', sash: '#3a6ad0', sashLen: 0.5,
      sleeve: 'wide', cuff: '#e8c35a', boots: '#f6f3ea', face: { style: 'f', blush: 0.3 },
      extras(B) {
        // 오른손의 방울 다발
        B.cyl(0.011, 0.011, 0.24, 6, '#8a2a20', { bone: 'handR', pos: [0, 0.03, 0.03] });
        for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; B.orb(0.021, '#ffd76a', { bone: 'handR', pos: [Math.sin(a) * 0.045, 0.16 + (i % 2) * 0.03, 0.03 + Math.cos(a) * 0.045] }, 8, 6); }
        for (const [i, col] of [[-1, '#e8503a'], [0, '#3a6ad0'], [1, '#f6d040']]) B.box(0.022, 0.3, 0.006, col, { bone: 'handR', pos: [i * 0.024, -0.17, 0.05] });
        // 머리의 금빛 관 장식
        for (const [x, h] of [[-0.05, 0.05], [0, 0.08], [0.05, 0.05]]) B.cone(0.018, h, 5, '#ffd76a', { bone: 'head', pos: [x, (x ? 0.262 : 0.27) + h / 2, 0.082] });
      },
    },
    stance: { armR: [-0.4, 0, -0.25], foreR: [-1.35, 0.3, 0], handR: [-0.1, 0, 0], armL: [-0.1, 0, 0.22], foreL: [-1.15, -0.7, 0], spine: [-0.02, 0, 0] },
    gait: { stride: 0.84, kick: 0.5 },
  },
  // 아래 둘은 이름 없이 마을을 오가는 주민
  farmer: {
    spec: {
      build: 'm', skin: '#e2ab7e', hair: '#2e2420', eye: '#4a3020', hairStyle: 'short', bangs: 'm',
      coat: '#f0e8d4', coat2: '#dcd2b8', coatLen: 0.3, coatFlare: 0.24, trim: '#c8bc9c', sash: '#6a7a4a', sashTails: 0,
      pants: '#d8ceb2', legWrap: '#ece6d6', boots: '#c8a45a', sleeve: 'narrow', bracer: '#dcd2b8', hat: 'headband', hatColor: '#f4efe2',
      extras(B) {
        // 지게와 땔나무
        for (const sx of [1, -1]) B.beam([sx * 0.13, 0.26, -0.13], [sx * 0.17, -0.42, -0.17], 0.026, 0.026, '#8a5f38', { bone: 'chest' });
        for (const y of [0.16, -0.08, -0.3]) B.box(0.3, 0.022, 0.022, '#7a5230', { bone: 'chest', pos: [0, y, -0.15] });
        for (let i = 0; i < 9; i++) B.cyl(0.03, 0.03, 0.5, 6, i % 3 ? '#a87a4c' : '#8f6238', { bone: 'chest', pos: [0, -0.12 + Math.floor(i / 3) * 0.062, -0.21 - (i % 3) * 0.062], rot: [0, 0, Math.PI / 2] });
      },
    },
    stance: { spine: [0.16, 0, 0], head: [-0.12, 0, 0], armL: [-0.3, 0, 0.1], foreL: [-1.6, -0.4, 0], armR: [-0.3, 0, -0.1], foreR: [-1.6, 0.4, 0] },
  },
  lady: {
    spec: {
      build: 'f', hair: '#241c20', eye: '#4a3a5a', hairStyle: 'bun', bangs: 'part', sideLock: -30,
      skirt: '#e8906a', skirtFlare: 0.34, skirtLen: 1.0, coat: '#dff0d2', coat2: '#dff0d2', trim: '#ffffff', ribbon: '#8a4a9a', hem: '#d0744e',
      sleeve: 'narrow', bracer: '#dff0d2', bracerTrim: '#ffffff', boots: '#f6f3ea',
    },
    stance: { armL: [-0.15, 0, 0.2], foreL: [-1.15, -0.95, 0], armR: [-0.15, 0, -0.2], foreR: [-1.15, 0.95, 0] },
    gait: { stride: 0.82, kick: 0.4 },
  },
  fisher: {
    spec: {
      hands: { R: 'grip' },
      build: 'm', skin: '#e6b48a', hair: '#d0d0d4', eye: '#4a3a2a', hairStyle: 'short', bangs: 'none', beard: '#dcdce0', brow: '#a29a98',
      coat: '#84998a', coat2: '#6e8474', coatLen: 0.28, coatFlare: 0.23, trim: '#ece6d6', sash: '#5a4630', sashTails: 0,
      pants: '#cfc8ae', legWrap: '#e6b48a', boots: '#c8a45a', sleeve: 'bare', bracer: '#ece6d6', hat: 'straw', face: { style: 'elder' },
      extras(B) {
        // 어깨에 걸친 낚싯대와 허리 어망
        B.rod(0.012, 0.005, -0.35, 2.0, 6, '#c8a45a', { bone: 'handR', pos: [0, -0.045, 0] });
        B.lathe([[0.05, 0], [0.08, 0.03], [0.085, 0.13], [0.06, 0.16]], 10, '#8a6a3a', { bone: 'hips', pos: [0.19, -0.1, 0.02] });
      },
    },
    stance: { spine: [0.1, 0, 0], head: [-0.05, 0, 0], armR: [-0.35, 0, -0.15], foreR: [-1.0, 0, 0], handR: [-0.1, 0, 0], armL: [0.05, 0, 0.1], foreL: [-0.3, 0, 0] },
  },
  warrior: {
    spec: {
      build: 'm', hair: '#221e22', eye: '#5a3020', hairStyle: 'short', bangs: 'none', beard: '#221e22',
      coat: '#8a2424', coat2: '#6e1a1a', coatLen: 0.42, coatFlare: 0.27, trim: '#d0a842', hem: '#d0a842', sash: '#2a2420', sashTails: 0,
      pants: '#2e2e36', boots: '#1c1c1e', bootTop: 0.3, sleeve: 'narrow', bracer: '#3a3a44', bracerTrim: '#d0a842', hat: 'helmet',
      cape: { color: '#6a1818', color2: '#4e1010', len: 0.78, hem: '#d0a842', clasp: '#d0a842' },
      bodyK: { sh: 1.1, limb: 1.14, waist: 1.1, hip: 1.05 }, face: { style: 'sharp', eyeTilt: 0.08 },
      extras(B) {
        // 견갑과 두정(징)
        for (const [bn, sx] of [['armL', 1], ['armR', -1]]) {
          B.orb(0.092, '#3f3f4a', { bone: bn, pos: [sx * 0.014, 0.014, 0], scale: [1.05, 0.72, 1.1] }, 12, 8);
          B.lathe([[0.094, -0.02], [0.1, -0.012], [0.094, -0.004]], 14, '#d0a842', { bone: bn, pos: [sx * 0.014, 0.004, 0] });
        }
        for (const [x, y] of [[-0.07, 0.12], [0.07, 0.12], [-0.07, 0.03], [0.07, 0.03], [0, 0.075]]) B.orb(0.012, '#d0a842', { bone: 'chest', pos: [x, y, 0.1 - Math.abs(x) * 0.12] }, 6, 4);
      },
    },
    stance: { armL: [0, 0, 0.55], foreL: [-1.5, -1.15, 0], armR: [0, 0, -0.55], foreR: [-1.5, 1.15, 0], spine: [-0.05, 0, 0], legL: [0, 0, 0.12], legR: [0, 0, -0.12] },
  },
};

// ------------------------------------------------------------------ 무기
const W_TIER = [
  null,
  { size: 1.0, metal: '#c3cad4', metal2: '#eef2f7', guard: '#8a6a44', wrap: '#4a3222', wood: '#8a5c36', accent: '#b08a54', gem: '#8fd0c0', glow: null },
  { size: 1.0, metal: '#b4c2d2', metal2: '#eef4fa', guard: '#4c5160', wrap: '#2c2c38', wood: '#6e4628', accent: '#d8483a', gem: '#e0564a', glow: null },
  { size: 1.05, metal: '#cfd9e4', metal2: '#f1f6fb', guard: '#c9a23f', wrap: '#22304f', wood: '#4a2f1c', accent: '#3a7bd5', gem: '#58b8f0', glow: null },
  { size: 1.1, metal: '#dcecff', metal2: '#ffffff', guard: '#e8c35a', wrap: '#5a1f1f', wood: '#3a2416', accent: '#e8c35a', gem: '#8ad8ff', glow: '#9fdcff' },
  { size: 1.16, metal: '#ffe9b8', metal2: '#fffdf0', guard: '#ffd76a', wrap: '#3a1a10', wood: '#2a1a12', accent: '#ff8a2a', gem: '#ffb347', glow: '#ffa63a' },
  { size: 1.22, metal: '#b8fff0', metal2: '#ffffff', guard: '#e8483a', wrap: '#2a1050', wood: '#1c1226', accent: '#ff5a4a', gem: '#7affea', glow: '#4affe0' },
];
const GRIP_Y = -0.045;
const weaponCache = new Map();

// 칼날: z 를 따라 마름모 단면을 잇는다(면마다 각진 음영 → 날이 또렷하게 빛난다).
//   st: [[z, 날 쪽 y, 등 쪽 y, 두께], ...]  (y 는 손잡이 축 기준)
function bladeGeometry(st, body, edge, spine, y0 = GRIP_Y) {
  const cols = [new THREE.Color(spine), new THREE.Color(body), new THREE.Color(edge), new THREE.Color(body)];
  const ring = ([z, ye, ys, t]) => { const ym = ye + (ys - ye) * 0.6; return [[0, y0 + ys, z], [t / 2, y0 + ym, z], [0, y0 + ye, z], [-t / 2, y0 + ym, z]]; };
  const pos = [], col = [];
  const put = (p, c) => { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); };
  for (let i = 0; i < st.length - 1; i++) {
    const A = ring(st[i]), Bq = ring(st[i + 1]);
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      put(A[k], cols[k]); put(Bq[k2], cols[k2]); put(A[k2], cols[k2]);
      put(A[k], cols[k]); put(Bq[k], cols[k]); put(Bq[k2], cols[k2]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
const scaleSt = (st, k, ky = 1, kt = 1) => st.map(([z, ye, ys, t]) => { const m = (ye + ys) / 2; return [z * k, (m + (ye - m) * ky) * k, (m + (ys - m) * ky) * k, t * k * kt]; });

function buildWeapon(kind, tier) {
  const key = kind + tier;
  if (weaponCache.has(key)) return weaponCache.get(key);
  const T = W_TIER[Math.min(6, Math.max(1, tier | 0))];
  const B = new Builder(null, { uv: true });
  const G = new Builder();
  const k = T.size, g = GRIP_Y;
  let tipZ = 1;
  if (kind === 'sword') {
    // 환도: 살짝 휜 외날 칼
    B.rod(0.019, 0.021, -0.1, 0.1, 10, T.wrap, { pos: [0, g, 0] });
    for (const z of [-0.066, -0.024, 0.018, 0.06]) B.rod(0.0228, 0.0228, z - 0.007, z + 0.007, 10, shade(T.wrap, 0.16), { pos: [0, g, 0] });
    B.orb(0.028, T.guard, { pos: [0, g, -0.108], scale: [1, 1, 0.78] }, 10, 8);
    B.add(new THREE.CylinderGeometry(0.06, 0.06, 0.013, 18), T.guard, { scale: [0.78, 1, 1], rot: [PI / 2, 0, 0], pos: [0, g, 0.106] });
    B.add(new THREE.CylinderGeometry(0.047, 0.047, 0.017, 18), shade(T.guard, 0.14), { scale: [0.78, 1, 1], rot: [PI / 2, 0, 0], pos: [0, g, 0.106] });
    B.box(0.021, 0.064, 0.03, shade(T.guard, 0.2), { pos: [0, g - 0.002, 0.128] });
    const st = [[0.118, -0.031, 0.027, 0.017], [0.44, -0.034, 0.03, 0.016], [0.72, -0.03, 0.043, 0.014], [0.87, -0.012, 0.057, 0.011], [0.975, 0.064, 0.068, 0.002]];
    B.add(bladeGeometry(scaleSt(st, k), T.metal, T.metal2, shade(T.metal, -0.12, 0.7)), null);
    if (tier >= 2) {
      // 칼자루 끝의 매듭 술
      B.tube([0, g, -0.125], [0, g - 0.05, -0.15], 0.005, 0.005, 6, T.accent);
      B.orb(0.012, T.accent, { pos: [0, g - 0.055, -0.152] }, 8, 6);
      B.tube([0, g - 0.06, -0.154], [0, g - 0.14, -0.17], 0.007, 0.014, 7, T.accent, { color2: shade(T.accent, 0.18) });
    }
    if (T.glow) G.add(bladeGeometry(scaleSt(st.map((q, i) => (i === 0 ? [0.16, q[1], q[2], q[3]] : i === st.length - 1 ? [0.94, 0.05, 0.056, 0.004] : q)), k, 0.36, 1.35), T.glow, T.glow, T.glow), null);
    tipZ = 0.975 * k;
  } else if (kind === 'bow') {
    // 각궁: 손 +Z 가 활 길이, 과녁 쪽(팔 방향)이 -Y. 끝이 다시 과녁 쪽으로 되휜다.
    const ctl = [[0, 0], [0.006, 0.09], [0.014, 0.24], [-0.024, 0.4], [-0.1, 0.53], [-0.152, 0.6], [-0.136, 0.655], [-0.1, 0.69]];
    const half = ctl.map(([a, z]) => new THREE.Vector3(0, g - a * k, z * k));
    const pts = [...half.slice(1).reverse().map((v) => new THREE.Vector3(0, v.y, -v.z)), ...half];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const N = 28, rings = [];
    for (let i = 0; i <= N; i++) {
      const v = curve.getPoint(i / N), u = Math.abs(v.z) / (0.69 * k);
      const grip = u < 0.1;
      rings.push({
        p: [0, v.y, v.z], rz: 0.018 - u * 0.009, rx: (grip ? 0.016 : 0.0125) - u * 0.005,
        col: grip ? T.accent : u > 0.86 ? T.guard : u > 0.8 ? T.accent : (u > 0.3 && u < 0.36) ? T.guard : shade(T.wood, u * 0.14),
      });
    }
    B.sweep(rings, { seg: 8, ref: [1, 0, 0], capStart: 'round', capEnd: 'round' });
    for (const z of [-0.066, 0.066]) B.rod(0.02, 0.02, z - 0.006, z + 0.006, 8, T.guard, { pos: [0, g - 0.005 * k, 0] });
    const sy = g + 0.143 * k;
    (T.glow ? G : B).tube([0, sy, -0.606 * k], [0, sy, 0.606 * k], 0.0035, 0.0035, 5, T.glow || '#f4efdf');
    if (tier >= 3) for (const sz of [1, -1]) B.orb(0.013, T.gem, { pos: [0, g + 0.103 * k, 0.69 * k * sz] }, 8, 6);
    tipZ = 0;
  } else if (kind === 'staff') {
    // 지팡이: 초승달 고리가 구슬을 품는다
    const top = 0.84 * k;
    const rings = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10, z = -0.98 + (top + 0.98) * u;
      rings.push({ p: [Math.sin(u * 7) * 0.006, g + Math.cos(u * 5) * 0.005, z], r: 0.0165 + Math.sin(u * PI) * 0.005 + (u > 0.85 ? (u - 0.85) * 0.04 : 0), col: mixHex(T.wood, shade(T.wood, 0.14), u) });
    }
    B.sweep(rings, { seg: 8, ref: [1, 0, 0], capStart: 'round', capEnd: 'flat' });
    B.rod(0.014, 0.02, -1.0, -0.93, 8, T.guard, { pos: [0, g, 0] });
    B.rod(0.027, 0.027, -0.08, 0.08, 10, T.wrap, { pos: [0, g, 0] });
    for (const z of [-0.086, 0.086]) B.rod(0.03, 0.03, z - 0.007, z + 0.007, 10, T.accent, { pos: [0, g, 0] });
    B.lathe([[0.024, 0], [0.036, 0.012], [0.03, 0.03], [0.02, 0.04]], 10, T.guard, { rot: [PI / 2, 0, 0], pos: [0, g, top - 0.012] });
    const cz = top + 0.118 * k, R = 0.092 * k;
    B.add(new THREE.TorusGeometry(R, 0.016, 8, 22, PI * 1.5), T.guard, { rot: [0, PI / 2, -PI * 0.75], pos: [0, g, cz], color2: shade(T.guard, 0.18), axis: 2 });
    for (const sy of [1, -1]) B.cone(0.016, 0.05, 8, shade(T.guard, 0.18), { rot: [PI / 2, 0, 0], pos: [0, g + sy * R * 0.707, cz + R * 0.707 + 0.02] });
    (T.glow ? G : B).orb(0.05 * k, T.gem, { pos: [0, g, cz] }, 14, 10);
    if (!T.glow) B.orb(0.016 * k, shade(T.gem, 0.3), { pos: [0.026 * k, g + 0.022 * k, cz + 0.022 * k] }, 8, 6);
    if (T.glow) G.orb(0.022, T.glow, { pos: [0, g, cz + R + 0.085] }, 10, 8);
    // 부적 두 장 + 술
    for (const [dy, dz, c] of [[0.034, -0.07, '#f7de7a'], [-0.034, -0.1, '#fbe9a0']]) {
      B.box(0.062, 0.005, 0.17, c, { pos: [0, g + dy, top + dz - 0.06], rot: [dy > 0 ? -0.1 : 0.1, 0, 0] });
      B.box(0.026, 0.007, 0.08, '#d0453a', { pos: [0, g + dy * 1.02, top + dz - 0.06], rot: [dy > 0 ? -0.1 : 0.1, 0, 0] });
    }
    if (tier >= 2) B.tube([0.03, g, top - 0.02], [0.05, g - 0.02, top - 0.2], 0.008, 0.014, 7, T.accent, { color2: shade(T.accent, 0.2) });
    tipZ = cz + R;
  } else if (kind === 'dagger') {
    // 비수: 고리 달린 짧은 칼
    B.rod(0.017, 0.018, -0.06, 0.05, 10, T.wrap, { pos: [0, g, 0] });
    for (const z of [-0.03, 0.012]) B.rod(0.0195, 0.0195, z - 0.006, z + 0.006, 10, shade(T.wrap, 0.16), { pos: [0, g, 0] });
    B.add(new THREE.TorusGeometry(0.019, 0.0065, 6, 14), T.guard, { rot: [0, PI / 2, 0], pos: [0, g, -0.082] });
    B.add(new THREE.CylinderGeometry(0.042, 0.042, 0.012, 14), T.guard, { scale: [0.62, 1, 1], rot: [PI / 2, 0, 0], pos: [0, g, 0.056] });
    const st = [[0.064, -0.024, 0.02, 0.013], [0.23, -0.025, 0.024, 0.011], [0.335, -0.008, 0.034, 0.008], [0.41, 0.035, 0.038, 0.002]];
    B.add(bladeGeometry(scaleSt(st, k), T.metal, T.metal2, shade(T.metal, -0.12, 0.7)), null);
    if (tier >= 3) B.orb(0.009, T.gem, { pos: [0, g, -0.082] }, 8, 6);
    if (T.glow) G.add(bladeGeometry(scaleSt(st.map((q, i) => (i === 0 ? [0.09, q[1], q[2], q[3]] : i === st.length - 1 ? [0.39, 0.026, 0.03, 0.004] : q)), k, 0.36, 1.4), T.glow, T.glow, T.glow), null);
    tipZ = 0.41 * k;
  }
  const out = { geometry: B.build(), glow: G.build(), tipZ };
  weaponCache.set(key, out);
  return out;
}

let rodGeo = null;
function getRodGeometry() {
  if (!rodGeo) {
    const B = new Builder(null, { uv: true });
    B.rod(0.015, 0.005, -0.12, 2.3, 8, '#d2ae62', { pos: [0, GRIP_Y, 0], color2: '#8a6a3a', axis: 2 });
    B.rod(0.02, 0.02, -0.12, 0.1, 8, '#3a2a22', { pos: [0, GRIP_Y, 0] });
    for (const z of [0.6, 1.2, 1.75]) B.rod(0.012 - z * 0.003, 0.012 - z * 0.003, z - 0.012, z + 0.012, 8, '#6a4a2a', { pos: [0, GRIP_Y, 0] });
    rodGeo = B.build();
  }
  return rodGeo;
}

// ------------------------------------------------------------------ 동작(키프레임)
function mir(o) {
  const out = {};
  for (const k in o) {
    const v = o[k];
    let nk = k;
    if (k.endsWith('L')) nk = k.slice(0, -1) + 'R';
    else if (k.endsWith('R')) nk = k.slice(0, -1) + 'L';
    if (k === 'root') out[nk] = [-v[0], v[1], v[2]];
    else if (k === 'spin') out[nk] = -v;
    else if (typeof v === 'number') out[nk] = v;
    else out[nk] = [v[0], -(v[1] || 0), -(v[2] || 0)];
  }
  return out;
}

// 궁사 조준 자세 부품
const AIM = { spine: [0, -0.9, 0], head: [0, 0.85, 0], armL: [-1.5, 0.92, 0], foreL: [-0.06, 0, 0], handL: [0, 0, 0], legL: [-0.18, 0, 0.12], shinL: [0.18, 0, 0], legR: [0.18, 0, -0.16], shinR: [0.2, 0, 0] };
const NOCK = { ...AIM, armR: [-1.35, 0.15, 0], foreR: [-1.0, 0.8, 0] };
const DRAW = { ...AIM, armR: [-1.5, -2.15, 0], foreR: [-2.25, 1.57, 0] };
const LOOSE = { ...AIM, armR: [-1.5, -2.5, 0], foreR: [-1.5, 1.57, 0] };
const AIM_UP = { ...AIM, spine: [-0.32, -0.9, 0], head: [-0.45, 0.85, 0], armL: [-2.3, 0.92, 0] };
const DRAW_UP = { ...AIM_UP, armR: [-1.0, -2.15, 0], foreR: [-2.25, 1.57, 0] };
const LOOSE_UP = { ...AIM_UP, armR: [-0.95, -2.5, 0], foreR: [-1.5, 1.57, 0] };

const CROUCH = { spine: [0.75, 0, 0], head: [-0.15, 0, 0], legL: [-1.5, 0, 0.15], shinL: [2.3, 0, 0], legR: [-1.1, 0, -0.15], shinR: [2.25, 0, 0], armL: [-0.9, -0.2, 0.1], foreL: [-0.5, 0, 0], armR: [-0.9, 0.2, -0.1], foreR: [-0.5, 0, 0] };
const FISH = { spine: [0.05, 0, 0], armR: [-0.45, 0, -0.15], foreR: [-0.9, 0, 0], handR: [0.75, 0, 0], armL: [-0.5, -0.3, 0.1], foreL: [-1.0, -0.5, 0], legL: [-0.05, 0, 0.08], legR: [0.05, 0, -0.08] };

// 공처럼 말아 구르는 자세
const TUCK = { spine: [1.35, 0, 0], head: [0.75, 0, 0], armL: [-1.25, -0.45, 0], foreL: [-1.75, 0, 0], armR: [-1.25, 0.45, 0], foreR: [-1.75, 0, 0], handR: [1.2, 0, 0], handL: [1.2, 0, 0], legL: [-1.95, 0, 0.06], shinL: [2.25, 0, 0], legR: [-1.75, 0, -0.06], shinR: [2.3, 0, 0], footL: 1.2, footR: 1.2 };

const STAB_R = [
  [0.16, { hips: [0, -0.2, 0], spine: [0.25, -0.45, 0], head: [-0.15, 0.55, 0], armR: [0.45, 0, -0.32], foreR: [-1.65, 0, 0], handR: [1.0, 0, 0], armL: [-0.85, -0.3, 0.2], foreL: [-1.3, 0, 0], legL: [-0.55, 0, 0.08], shinL: [0.85, 0, 0], legR: [-0.1, 0, -0.08], shinR: [0.8, 0, 0] }, 'out'],
  [0.36, { hips: [0.08, 0.3, 0], spine: [0.34, 0.45, 0], head: [-0.25, -0.65, 0], armR: [-1.45, 0.3, 0], foreR: [-0.05, 0, 0], handR: [1.5, 0, 0], armL: [0.6, 0, 0.35], foreL: [-1.0, 0, 0], legL: [-1.0, 0, 0.08], shinL: [1.05, 0, 0], legR: [0.55, 0, -0.08], shinR: [0.35, 0, 0] }, 'in'],
  [0.6, { hips: [0.08, 0.34, 0], spine: [0.36, 0.52, 0], head: [-0.25, -0.7, 0], armR: [-1.32, 0.42, 0], foreR: [-0.28, 0, 0], handR: [1.45, 0, 0], armL: [0.62, 0, 0.35], foreL: [-0.95, 0, 0], legL: [-0.98, 0, 0.08], shinL: [1.1, 0, 0], legR: [0.5, 0, -0.08], shinR: [0.42, 0, 0] }],
];

function flurryKeys() {
  const R_OUT = { armR: [-1.35, 0.7, 0], foreR: [-0.1, 0, 0], handR: [1.4, 0, 0] };
  const R_BACK = { armR: [-1.0, -1.1, 0], foreR: [-1.3, 0, 0], handR: [1.2, 0, 0] };
  const L_OUT = mir(R_OUT), L_BACK = mir(R_BACK);
  const legs = { legL: [-0.7, 0, 0.1], shinL: [0.9, 0, 0], legR: [0.25, 0, -0.1], shinR: [0.6, 0, 0] };
  const us = [0.11, 0.28, 0.44, 0.61, 0.78];
  const keys = [[0.03, { spine: [0.3, -0.4, 0], head: [-0.2, 0.3, 0], ...R_BACK, ...L_BACK, ...legs }, 'out']];
  us.forEach((u, i) => {
    const right = i % 2 === 0;
    const last = i === us.length - 1;
    const tw = right ? 0.4 : -0.4;
    keys.push([u, { spine: [0.32, tw, 0], head: [-0.2, -tw * 0.8, 0], ...(last ? { ...R_OUT, ...L_OUT } : right ? { ...R_OUT, ...L_BACK } : { ...L_OUT, ...R_BACK }), ...legs }, 'in']);
  });
  keys.push([0.9, { spine: [0.3, 0, 0], head: [-0.2, 0, 0], armR: [-1.3, -1.0, 0], foreR: [-0.1, 0, 0], handR: [1.4, 0, 0], armL: [-1.3, 1.0, 0], foreL: [-0.1, 0, 0], handL: [1.4, 0, 0], ...legs }, 'out']);
  return keys;
}

function rapidKeys() {
  const us = [0.158, 0.316, 0.474, 0.632, 0.789];
  const keys = [[0.07, NOCK, 'out']];
  for (const u of us) {
    keys.push([u - 0.01, DRAW, 'in']);
    keys.push([u + 0.035, LOOSE, 'snap']);
  }
  keys.push([0.9, LOOSE]);
  return keys;
}

const SPIN_POSE = { spine: [0.12, -0.5, 0], head: [0, 0.3, 0], armR: [-1.45, -1.0, 0], foreR: [-0.15, 0, 0], handR: [1.45, 0, 0], armL: [-0.3, 0, 0.9], foreL: [-0.4, 0, 0], legL: [-0.3, 0, 0.16], shinL: [0.55, 0, 0], legR: [-0.3, 0, -0.16], shinR: [0.55, 0, 0] };
const SDASH_POSE = { spine: [0.38, 0, 0], head: [-0.25, 0, 0], armR: [-1.45, -1.35, 0], foreR: [-0.05, 0, 0], handR: [1.45, 0, 0], armL: [-1.45, 1.35, 0], foreL: [-0.05, 0, 0], handL: [1.45, 0, 0], legL: [-0.55, 0, 0.1], shinL: [0.95, 0, 0], legR: [0.2, 0, -0.1], shinR: [0.6, 0, 0] };
const DASH_POSE = { spine: [0.6, -0.55, 0], head: [-0.45, 0.4, 0], armR: [0.7, -0.4, -0.2], foreR: [-0.4, 0, 0], handR: [1.3, 0, 0], armL: [-0.9, 0.2, 0.2], foreL: [-1.2, 0, 0], legL: [-1.0, 0, 0], shinL: [1.1, 0, 0], legR: [0.75, 0, 0], shinR: [0.5, 0, 0] };
const NINJA_DASH = { spine: [0.85, 0, 0], head: [-0.7, 0, 0], armR: [1.0, 0, -0.25], foreR: [-0.3, 0, 0], handR: [0.8, 0, 0], armL: [1.0, 0, 0.25], foreL: [-0.3, 0, 0], handL: [0.8, 0, 0], legL: [-1.1, 0, 0], shinL: [1.2, 0, 0], legR: [0.8, 0, 0], shinR: [0.6, 0, 0] };

const ACTIONS = {
  // ------------------------------------------------ 검객
  // 뒷발에 실은 무게를 앞발로 옮기며: 골반 → 허리 → 팔 → 칼끝 순으로 돌아간다
  slashR: {
    upper: true,
    keys: [
      [0.18, { hips: [-0.02, -0.3, 0], spine: [0.03, -0.62, -0.06], head: [0, 0.75, 0], armR: [-1.3, -1.25, 0], foreR: [-0.95, 0, 0], handR: [1.1, 0, 0], armL: [-0.6, 0.2, 0.22], foreL: [-1.15, 0, 0], legL: [-0.4, 0.1, 0.08], shinL: [0.42, 0, 0], legR: [-0.02, -0.35, -0.1], shinR: [0.62, 0, 0] }, 'out'],
      [0.42, { hips: [0.07, 0.35, 0], spine: [0.17, 0.5, 0.06], head: [-0.05, -0.65, 0], armR: [-1.42, 0.7, 0], foreR: [-0.1, 0, 0], handR: [1.36, 0, 0], armL: [0.5, 0, 0.45], foreL: [-0.85, 0, 0], legL: [-0.85, 0, 0.08], shinL: [0.9, 0, 0], legR: [0.5, -0.2, -0.1], shinR: [0.22, 0, 0] }, 'in'],
      [0.62, { hips: [0.08, 0.45, 0], spine: [0.22, 0.78, 0.08], head: [-0.05, -0.92, 0], armR: [-1.05, 1.25, 0], foreR: [-0.8, 0, 0], handR: [1.2, 0, 0], armL: [0.62, 0, 0.45], foreL: [-0.7, 0, 0], legL: [-0.82, 0, 0.08], shinL: [0.95, 0, 0], legR: [0.46, -0.2, -0.1], shinR: [0.3, 0, 0] }, 'out'],
    ],
  },
  slashL: {
    upper: true,
    keys: [
      [0.18, { hips: [-0.02, 0.32, 0], spine: [0.05, 0.62, 0.06], head: [0, -0.75, 0], armR: [-1.25, 1.15, 0], foreR: [-1.15, 0, 0], handR: [1.15, 0, 0], armL: [0.3, 0, 0.3], foreL: [-0.6, 0, 0], legR: [-0.4, -0.1, -0.08], shinR: [0.45, 0, 0], legL: [-0.02, 0.3, 0.1], shinL: [0.6, 0, 0] }, 'out'],
      [0.42, { hips: [0.06, -0.32, 0], spine: [0.15, -0.46, -0.06], head: [-0.05, 0.6, 0], armR: [-1.42, -0.9, 0], foreR: [-0.1, 0, 0], handR: [1.36, 0, 0], armL: [-0.3, 0, 0.4], foreL: [-1.0, 0, 0], legR: [-0.85, 0, -0.08], shinR: [0.9, 0, 0], legL: [0.5, 0.2, 0.1], shinL: [0.22, 0, 0] }, 'in'],
      [0.62, { hips: [0.07, -0.42, 0], spine: [0.16, -0.72, -0.08], head: [-0.05, 0.85, 0], armR: [-1.15, -1.4, 0], foreR: [-0.62, 0, 0], handR: [1.25, 0, 0], armL: [-0.45, 0, 0.35], foreL: [-1.05, 0, 0], legR: [-0.82, 0, -0.08], shinR: [0.95, 0, 0], legL: [0.46, 0.2, 0.1], shinL: [0.3, 0, 0] }, 'out'],
    ],
  },
  // 앞발을 들어 올렸다가 내디디며 내려친다
  slashDown: {
    keys: [
      [0.24, { hips: [-0.08, -0.12, 0], spine: [-0.3, -0.08, 0], head: [0.2, 0.15, 0], armR: [-2.85, 0, -0.15], foreR: [-1.1, 0, 0], handR: [0.8, 0, 0], armL: [-2.7, 0, 0.15], foreL: [-1.15, 0, 0], legL: [-0.95, 0, 0.06], shinL: [1.15, 0, 0], legR: [0.1, -0.3, -0.06], shinR: [0.34, 0, 0], root: [0, 0.03, -0.06] }, 'out'],
      [0.42, { hips: [0.16, 0.1, 0], spine: [0.52, 0.08, 0], head: [-0.45, -0.15, 0], armR: [-0.95, 0.12, 0], foreR: [-0.08, 0, 0], handR: [1.45, 0, 0], armL: [-0.85, -0.12, 0.1], foreL: [-0.45, 0, 0], legL: [-1.15, 0, 0.06], shinL: [1.15, 0, 0], legR: [0.6, -0.2, -0.06], shinR: [0.3, 0, 0] }, 'in'],
      [0.64, { hips: [0.18, 0.1, 0], spine: [0.6, 0.1, 0], head: [-0.5, -0.15, 0], armR: [-0.62, 0.12, 0], foreR: [-0.16, 0, 0], handR: [1.42, 0, 0], armL: [-0.45, 0, 0.1], foreL: [-0.62, 0, 0], legL: [-1.15, 0, 0.06], shinL: [1.25, 0, 0], legR: [0.55, -0.2, -0.06], shinR: [0.42, 0, 0] }],
    ],
  },
  dashSlash: {
    keys: [
      [0.12, DASH_POSE, 'out'],
      [0.46, { ...DASH_POSE, spine: [0.62, -0.65, 0] }],
      [0.58, { spine: [0.35, 0.65, 0], head: [-0.2, -0.4, 0], armR: [-1.4, 0.85, 0], foreR: [-0.1, 0, 0], handR: [1.4, 0, 0], armL: [0.5, 0, 0.3], foreL: [-0.5, 0, 0], legL: [-0.6, 0, 0], shinL: [0.7, 0, 0], legR: [0.5, 0, 0], shinR: [0.3, 0, 0] }, 'in'],
      [0.8, { spine: [0.3, 0.9, 0], head: [-0.2, -0.5, 0], armR: [-1.1, 1.2, 0], foreR: [-0.5, 0, 0], handR: [1.3, 0, 0], armL: [0.5, 0, 0.3], foreL: [-0.5, 0, 0], legL: [-0.55, 0, 0], shinL: [0.7, 0, 0], legR: [0.45, 0, 0], shinR: [0.3, 0, 0] }, 'out'],
    ],
  },
  spin: {
    keys: [
      [0.08, { ...SPIN_POSE, spin: 0 }, 'out'],
      [0.86, { ...SPIN_POSE, spin: TAU * 2 }, 'io'],
      [1, { spin: TAU * 2 }],
    ],
  },
  roar: {
    keys: [
      [0.25, { spine: [0.45, 0, 0], head: [0.3, 0, 0], armR: [-0.6, 0.5, -0.2], foreR: [-1.6, 0, 0], armL: [-0.6, -0.5, 0.2], foreL: [-1.6, 0, 0], legL: [-0.35, 0, 0.2], shinL: [0.7, 0, 0], legR: [-0.35, 0, -0.2], shinR: [0.7, 0, 0] }, 'out'],
      [0.43, { spine: [-0.3, 0, 0], head: [-0.45, 0, 0], armR: [0.5, 0, -0.9], foreR: [-0.5, 0, 0], handR: [0.8, 0, 0], armL: [0.5, 0, 0.9], foreL: [-0.5, 0, 0], legL: [-0.15, 0, 0.3], shinL: [0.3, 0, 0], legR: [-0.15, 0, -0.3], shinR: [0.3, 0, 0] }, 'snap'],
      [0.78, { spine: [-0.25, 0, 0], head: [-0.4, 0, 0], armR: [0.45, 0, -0.85], foreR: [-0.55, 0, 0], handR: [0.8, 0, 0], armL: [0.45, 0, 0.85], foreL: [-0.55, 0, 0], legL: [-0.15, 0, 0.3], shinL: [0.3, 0, 0], legR: [-0.15, 0, -0.3], shinR: [0.3, 0, 0] }],
    ],
  },
  leapSmash: {
    keys: [
      [0.1, { spine: [0.5, 0, 0], armR: [0.3, 0, -0.2], foreR: [-0.6, 0, 0], handR: [0.9, 0, 0], armL: [0.3, 0, 0.2], legL: [-0.7, 0, 0.1], shinL: [1.3, 0, 0], legR: [-0.7, 0, -0.1], shinR: [1.3, 0, 0] }, 'out'],
      [0.3, { spine: [-0.3, 0, 0], head: [0.2, 0, 0], armR: [-2.9, 0, -0.15], foreR: [-0.9, 0, 0], handR: [0.9, 0, 0], armL: [-2.75, 0, 0.15], foreL: [-1.0, 0, 0], legL: [-0.9, 0, 0.1], shinL: [1.5, 0, 0], legR: [-0.2, 0, -0.1], shinR: [1.2, 0, 0], root: [0, 1.5, 0] }, 'out'],
      [0.46, { spine: [-0.1, 0, 0], armR: [-2.6, 0, -0.1], foreR: [-0.6, 0, 0], handR: [1.0, 0, 0], armL: [-2.5, 0, 0.1], foreL: [-0.7, 0, 0], legL: [-0.6, 0, 0.1], shinL: [0.9, 0, 0], legR: [-0.2, 0, -0.1], shinR: [0.8, 0, 0], root: [0, 1.0, 0] }, 'in'],
      [0.56, { spine: [0.75, 0, 0], head: [-0.5, 0, 0], armR: [-0.75, 0.1, 0], foreR: [-0.05, 0, 0], handR: [1.5, 0, 0], armL: [-0.7, -0.1, 0.05], foreL: [-0.3, 0, 0], legL: [-1.15, 0, 0.12], shinL: [1.75, 0, 0], legR: [0.2, 0, -0.12], shinR: [1.3, 0, 0] }, 'in'],
      [0.8, { spine: [0.72, 0, 0], head: [-0.5, 0, 0], armR: [-0.7, 0.1, 0], foreR: [-0.1, 0, 0], handR: [1.5, 0, 0], armL: [-0.65, -0.1, 0.05], foreL: [-0.35, 0, 0], legL: [-1.15, 0, 0.12], shinL: [1.75, 0, 0], legR: [0.2, 0, -0.12], shinR: [1.3, 0, 0] }],
    ],
  },

  // ------------------------------------------------ 궁사
  shoot: { upper: true, keys: [[0.16, NOCK, 'out'], [0.4, DRAW, 'in'], [0.48, LOOSE, 'snap'], [0.8, LOOSE]] },
  shoot2: {
    upper: true,
    keys: [[0.16, { ...NOCK, handL: [0, 0, 0.4] }, 'out'], [0.38, { ...DRAW, handL: [0, 0, 0.4] }, 'in'], [0.46, { ...LOOSE, handL: [0, 0, 0.4] }, 'snap'], [0.8, { ...LOOSE, handL: [0, 0, 0.3] }]],
  },
  rapid: { upper: true, keys: rapidKeys() },
  backShot: {
    keys: [
      [0.14, { ...NOCK, spine: [0.35, -0.9, 0], legL: [-1.0, 0, 0.1], shinL: [1.2, 0, 0], legR: [-0.6, 0, -0.1], shinR: [1.3, 0, 0], root: [0, 0.75, 0] }, 'out'],
      [0.38, { ...DRAW, spine: [0.2, -0.9, 0], legL: [-0.7, 0, 0.1], shinL: [0.8, 0, 0], legR: [-0.2, 0, -0.1], shinR: [0.7, 0, 0], root: [0, 0.5, 0] }],
      [0.5, { ...DRAW, legL: [-0.75, 0, 0.14], shinL: [1.0, 0, 0], legR: [0.1, 0, -0.2], shinR: [0.9, 0, 0] }, 'in'],
      [0.6, { ...DRAW, legL: [-0.7, 0, 0.14], shinL: [0.95, 0, 0], legR: [0.1, 0, -0.2], shinR: [0.85, 0, 0] }],
      [0.67, { ...LOOSE, legL: [-0.7, 0, 0.14], shinL: [0.95, 0, 0], legR: [0.1, 0, -0.2], shinR: [0.85, 0, 0] }, 'snap'],
      [0.86, { ...LOOSE, legL: [-0.6, 0, 0.14], shinL: [0.8, 0, 0], legR: [0.1, 0, -0.2], shinR: [0.7, 0, 0] }],
    ],
  },
  skyShot: {
    keys: [[0.14, { ...AIM_UP, armR: [-1.6, 0.15, 0], foreR: [-1.0, 0.8, 0] }, 'out'], [0.32, DRAW_UP, 'in'], [0.4, LOOSE_UP, 'snap'], [0.8, LOOSE_UP]],
  },
  snipe: {
    keys: [
      [0.14, NOCK, 'out'],
      [0.34, { ...DRAW, legL: [-0.45, 0, 0.16], shinL: [0.5, 0, 0], legR: [0.3, 0, -0.2], shinR: [0.45, 0, 0] }, 'out'],
      [0.62, { ...DRAW, spine: [-0.06, -0.95, 0], legL: [-0.5, 0, 0.16], shinL: [0.55, 0, 0], legR: [0.32, 0, -0.2], shinR: [0.5, 0, 0] }],
      [0.67, { ...LOOSE, spine: [-0.12, -1.05, 0], legL: [-0.4, 0, 0.16], shinL: [0.5, 0, 0], legR: [0.35, 0, -0.2], shinR: [0.4, 0, 0], root: [0, 0, -0.1] }, 'snap'],
      [0.88, { ...LOOSE, legL: [-0.4, 0, 0.16], shinL: [0.5, 0, 0], legR: [0.35, 0, -0.2], shinR: [0.4, 0, 0] }],
    ],
    fn(Q, u, t, m) {
      if (u > 0.34 && u < 0.62) { const I = m.I; Q[I.armR * 3 + 1] += Math.sin(t * 60) * 0.012; Q[I.handL * 3] += Math.sin(t * 47) * 0.01; }
    },
  },

  // ------------------------------------------------ 도사
  castFwd: {
    upper: true,
    keys: [
      [0.2, { hips: [-0.04, 0.2, 0], spine: [-0.08, 0.38, 0], head: [0.02, -0.5, 0], armL: [-1.55, -1.0, 0.1], foreL: [-2.0, 0, 0], handL: [-0.3, 0, 0], armR: [0.15, 0, -0.28], foreR: [-1.35, 0, 0], legL: [-0.3, 0, 0.05], shinL: [0.55, 0, 0], legR: [0.05, -0.2, -0.06], shinR: [0.5, 0, 0] }, 'out'],
      [0.44, { hips: [0.06, -0.26, 0], spine: [0.2, -0.3, 0], head: [-0.05, 0.5, 0], armL: [-1.5, 0.2, 0], foreL: [-0.08, 0, 0], handL: [-1.05, 0, 0], armR: [0.35, 0, -0.34], foreR: [-1.15, 0, 0], handR: [-0.3, 0, 0], legL: [-0.75, 0, 0.05], shinL: [0.78, 0, 0], legR: [0.45, -0.2, -0.05], shinR: [0.22, 0, 0] }, 'in'],
      [0.7, { hips: [0.05, -0.24, 0], spine: [0.18, -0.26, 0], head: [-0.03, 0.44, 0], armL: [-1.4, 0.14, 0.04], foreL: [-0.24, 0, 0], handL: [-0.8, 0, 0], armR: [0.3, 0, -0.32], foreR: [-1.2, 0, 0], handR: [-0.25, 0, 0], legL: [-0.7, 0, 0.05], shinL: [0.8, 0, 0], legR: [0.4, -0.2, -0.05], shinR: [0.28, 0, 0] }],
    ],
  },
  castFwd2: {
    upper: true,
    keys: [
      [0.2, { spine: [0, -0.4, 0], head: [0, 0.3, 0], armR: [0.5, 0, -0.3], foreR: [-1.5, 0, 0], handR: [0.2, 0, 0], armL: [-0.6, 0.3, 0.2], foreL: [-0.8, 0, 0] }, 'out'],
      [0.45, { spine: [0.2, 0.4, 0], head: [0, -0.3, 0], armR: [-1.35, 0.3, 0], foreR: [-0.25, 0, 0], handR: [1.1, 0, 0], armL: [0.3, 0, 0.3], foreL: [-0.6, 0, 0], legR: [-0.35, 0, -0.05], shinR: [0.4, 0, 0], legL: [0.3, 0, 0.05], shinL: [0.25, 0, 0] }, 'in'],
      [0.72, { spine: [0.2, 0.35, 0], head: [0, -0.25, 0], armR: [-1.3, 0.25, 0], foreR: [-0.3, 0, 0], handR: [1.1, 0, 0], armL: [0.3, 0, 0.3], foreL: [-0.6, 0, 0], legR: [-0.35, 0, -0.05], shinR: [0.4, 0, 0], legL: [0.3, 0, 0.05], shinL: [0.25, 0, 0] }],
    ],
  },
  castUp: {
    keys: [
      [0.26, { spine: [-0.2, 0, 0], head: [-0.35, 0, 0], armR: [-2.75, 0, -0.2], foreR: [-0.15, 0, 0], handR: [1.33, 0, 0], armL: [-2.5, 0, 0.35], foreL: [-0.3, 0, 0], root: [0, 0.06, 0] }, 'out'],
      [0.45, { spine: [0.3, 0, 0], head: [-0.1, 0, 0], armR: [-0.75, 0.15, -0.1], foreR: [-1.0, 0, 0], handR: [0.2, 0, 0], armL: [-1.0, 0, 0.5], foreL: [-0.4, 0, 0], legL: [-0.3, 0, 0.1], shinL: [0.5, 0, 0], legR: [-0.3, 0, -0.1], shinR: [0.5, 0, 0] }, 'in'],
      [0.78, { spine: [0.28, 0, 0], head: [-0.1, 0, 0], armR: [-0.75, 0.15, -0.1], foreR: [-1.0, 0, 0], handR: [0.2, 0, 0], armL: [-0.9, 0, 0.6], foreL: [-0.4, 0, 0], legL: [-0.3, 0, 0.1], shinL: [0.5, 0, 0], legR: [-0.3, 0, -0.1], shinR: [0.5, 0, 0] }],
    ],
  },
  blink: {
    keys: [
      [0.3, { spine: [0.55, 0.5, 0], head: [-0.2, -0.4, 0], armL: [-1.3, -0.9, 0], foreL: [-1.7, 0, 0], armR: [-0.3, 0, -0.3], foreR: [-1.5, 0, 0], legL: [-0.6, 0, 0.05], shinL: [1.0, 0, 0], legR: [-0.3, 0, 0], shinR: [0.9, 0, 0] }, 'snap'],
      [0.7, { spine: [-0.1, 0, 0], armL: [-0.3, 0, 0.8], foreL: [-0.2, 0, 0], armR: [-0.3, 0, -0.6], foreR: [-1.2, 0, 0] }, 'out'],
    ],
  },

  // ------------------------------------------------ 자객
  stabR: { upper: true, keys: STAB_R },
  stabL: { upper: true, keys: STAB_R.map(([u, o, e]) => [u, mir(o), e]) },
  crossSlash: {
    keys: [
      [0.2, { spine: [0.3, 0, 0], head: [-0.2, 0, 0], armR: [-1.35, 0.95, 0], foreR: [-0.6, 0, 0], handR: [1.3, 0, 0], armL: [-1.35, -0.95, 0], foreL: [-0.6, 0, 0], handL: [1.3, 0, 0] }, 'out'],
      [0.42, { spine: [0.1, 0, 0], head: [-0.1, 0, 0], armR: [-1.3, -1.1, 0], foreR: [-0.1, 0, 0], handR: [1.4, 0, 0], armL: [-1.3, 1.1, 0], foreL: [-0.1, 0, 0], handL: [1.4, 0, 0], legL: [-0.75, 0, 0.1], shinL: [0.85, 0, 0], legR: [0.3, 0, -0.1], shinR: [0.5, 0, 0] }, 'in'],
      [0.66, { spine: [0.1, 0, 0], head: [-0.1, 0, 0], armR: [-1.15, -1.3, 0], foreR: [-0.2, 0, 0], handR: [1.4, 0, 0], armL: [-1.15, 1.3, 0], foreL: [-0.2, 0, 0], handL: [1.4, 0, 0], legL: [-0.75, 0, 0.1], shinL: [0.85, 0, 0], legR: [0.3, 0, -0.1], shinR: [0.5, 0, 0] }],
    ],
  },
  dashStab: {
    keys: [
      [0.08, NINJA_DASH, 'out'],
      [0.4, NINJA_DASH],
      [0.5, { spine: [0.4, 0.5, 0], head: [-0.3, -0.4, 0], armR: [-1.5, 0.3, 0], foreR: [0, 0, 0], handR: [1.5, 0, 0], armL: [0.6, 0, 0.3], foreL: [-0.6, 0, 0], legL: [-0.7, 0, 0], shinL: [0.9, 0, 0], legR: [0.4, 0, 0], shinR: [0.4, 0, 0] }, 'in'],
      [0.76, { spine: [0.4, 0.55, 0], head: [-0.3, -0.4, 0], armR: [-1.4, 0.4, 0], foreR: [-0.1, 0, 0], handR: [1.5, 0, 0], armL: [0.6, 0, 0.3], foreL: [-0.6, 0, 0], legL: [-0.7, 0, 0], shinL: [0.9, 0, 0], legR: [0.4, 0, 0], shinR: [0.4, 0, 0] }],
    ],
  },
  flurry: { keys: flurryKeys() },
  vanish: {
    keys: [
      [0.4, { spine: [0.5, 0.4, 0], head: [0.1, -0.3, 0], armL: [-1.5, -1.0, 0], foreL: [-1.6, 0, 0], armR: [0.3, 0, -0.4], foreR: [-0.8, 0, 0], legL: [-0.9, 0, 0.1], shinL: [1.5, 0, 0], legR: [-0.6, 0, -0.1], shinR: [1.4, 0, 0] }, 'snap'],
      [0.82, { spine: [0.55, 0.4, 0], head: [0.1, -0.3, 0], armL: [-1.5, -1.0, 0], foreL: [-1.6, 0, 0], armR: [0.3, 0, -0.4], foreR: [-0.8, 0, 0], legL: [-0.95, 0, 0.1], shinL: [1.55, 0, 0], legR: [-0.6, 0, -0.1], shinR: [1.45, 0, 0] }],
    ],
  },
  spinDash: {
    keys: [
      [0.08, { ...SDASH_POSE, spin: 0 }, 'out'],
      [0.86, { ...SDASH_POSE, spin: TAU * 3 }, 'lin'],
      [1, { spin: TAU * 3 }],
    ],
  },

  // ------------------------------------------------ 공용
  // 몸을 던져 → 어깨로 땅을 짚고 → 등으로 구르고 → 그 힘으로 일어선다
  dodge: {
    noGround: 0.7,
    keys: [
      [0.12, { spine: [0.85, 0, 0], head: [0.1, 0, 0], armL: [-1.9, -0.2, 0.1], foreL: [-0.5, 0, 0], armR: [-1.9, 0.2, -0.1], foreR: [-0.5, 0, 0], handR: [1.2, 0, 0], legL: [-0.5, 0, 0.05], shinL: [0.8, 0, 0], legR: [0.35, 0, -0.05], shinR: [0.35, 0, 0], footR: 0.9, root: [0, -0.26, 0], roll: 0.55 }, 'out'],
      [0.32, { ...TUCK, root: [0, -0.46, 0], roll: 2.1 }, 'lin'],
      [0.5, { ...TUCK, root: [0, -0.72, 0], roll: 3.7 }, 'lin'],
      [0.66, { ...TUCK, root: [0, -0.82, 0], roll: 5.0 }, 'lin'],
      [0.84, { ...TUCK, spine: [0.75, 0, 0], head: [-0.1, 0, 0], armL: [-0.9, -0.2, 0.15], foreL: [-0.9, 0, 0], armR: [-0.7, 0.2, -0.15], foreR: [-1.0, 0, 0], handR: [0.6, 0, 0], legL: [-1.75, 0, 0.1], shinL: [2.0, 0, 0], legR: [-0.95, 0, -0.1], shinR: [2.0, 0, 0], footL: 0, footR: 0.5, roll: 6.1 }, 'lin'],
      [1, { roll: TAU }],
    ],
  },
  hit: {
    upper: true,
    keys: [[0.3, { spine: [-0.3, 0.15, 0], head: [-0.35, 0, 0], armL: [-0.3, 0, 0.5], armR: [-0.3, 0, -0.5], root: [0, 0, -0.06] }, 'snap']],
  },
  gather: {
    calm: true, hideWeapon: true, holdU: 0.9,
    keys: [[0.1, CROUCH, 'out'], [0.92, CROUCH]],
    fn(Q, u, t, m) {
      const I = m.I, s = Math.sin(t * 8);
      Q[I.armR * 3] += 0.35 * s; Q[I.armL * 3] -= 0.35 * s; Q[I.spine * 3] += 0.05 * s; Q[I.foreR * 3] -= 0.2 * s; Q[I.foreL * 3] += 0.2 * s;
    },
  },
  fishCast: {
    calm: true, hideWeapon: true, showRod: true, hold: true,
    keys: [
      [0.32, { spine: [-0.25, -0.2, 0], head: [0, 0.2, 0], armR: [-2.6, 0, -0.2], foreR: [-0.7, 0, 0], handR: [0.6, 0, 0], armL: [-0.4, 0, 0.3], foreL: [-0.6, 0, 0] }, 'out'],
      [0.62, { spine: [0.28, 0.1, 0], armR: [-1.1, 0, -0.1], foreR: [-0.2, 0, 0], handR: [0.5, 0, 0], armL: [0.2, 0, 0.3], foreL: [-0.5, 0, 0] }, 'in'],
      [1, FISH],
    ],
  },
  fishIdle: {
    calm: true, hideWeapon: true, showRod: true, loop: true,
    keys: [[0, FISH], [1, FISH]],
    fn(Q, u, t, m) {
      const I = m.I, s = Math.sin(t * 1.6);
      Q[I.foreR * 3] += 0.04 * s; Q[I.spine * 3] += 0.015 * s; Q[I.handR * 3] += 0.03 * Math.sin(t * 2.3);
    },
  },
  // ---- 가만히 있을 때의 잔동작(윗몸만): 칼날 살피기, 시위 튕겨 보기, 갓 고쳐 쓰기, 목 풀기, 둘러보기
  idleSword: {
    calm: true, top: true,
    keys: [
      [0.24, { spine: [0.02, -0.14, 0], head: [0.1, -0.32, 0], armR: [-0.95, 0.25, -0.12], foreR: [-1.35, 0, 0], handR: [0.25, 0.1, 0], armL: [0.02, 0, 0.15], foreL: [-0.4, 0, 0] }],
      [0.5, { spine: [0.02, -0.08, 0], head: [-0.02, -0.26, 0], armR: [-1.02, 0.3, -0.12], foreR: [-1.3, 0, 0], handR: [0.2, 0.75, 0], armL: [0.02, 0, 0.15], foreL: [-0.4, 0, 0] }],
      [0.74, { spine: [0, 0.08, 0], head: [-0.06, 0.18, 0], armR: [0.3, 0, -0.36], foreR: [-0.12, 0, 0], handR: [0.75, 0, 0], armL: [0.06, 0, 0.16], foreL: [-0.24, 0, 0] }],
    ],
  },
  idleBow: {
    calm: true, top: true,
    keys: [
      [0.22, { spine: [0.05, -0.1, 0], head: [0.24, 0.1, 0], armL: [-0.95, -0.05, 0.12], foreL: [-0.85, 0, 0], armR: [-0.85, 0.2, -0.05], foreR: [-1.4, 0.4, 0] }],
      [0.42, { spine: [0.03, -0.24, 0], head: [0.2, 0.2, 0], armL: [-1.0, -0.02, 0.12], foreL: [-0.8, 0, 0], armR: [-0.9, -0.35, -0.05], foreR: [-1.6, 0.4, 0] }],
      [0.5, { spine: [0.02, -0.06, 0], head: [0.1, 0.05, 0], armL: [-0.95, -0.05, 0.12], foreL: [-0.85, 0, 0], armR: [-0.75, 0.1, -0.12], foreR: [-1.15, 0.2, 0] }, 'snap'],
      [0.76, { spine: [-0.03, 0.12, 0], head: [-0.08, 0.3, 0], armL: [-0.15, 0.05, 0.14], foreL: [-0.5, 0, 0], armR: [0.05, 0, -0.12], foreR: [-0.35, 0, 0] }],
    ],
  },
  idleStaff: {
    calm: true, top: true,
    keys: [
      [0.24, { spine: [0.02, 0.1, 0], head: [0.14, -0.06, 0.05], armR: [0.1, 0, -0.42], foreR: [-1.15, 0, 0], handR: [-0.45, -0.46, 0], armL: [-1.85, 0.05, 0.42], foreL: [-1.75, -0.2, 0], handL: [-0.2, 0, 0] }],
      [0.48, { spine: [-0.02, 0.06, 0], head: [-0.04, 0.12, 0], armR: [0.1, 0, -0.42], foreR: [-1.15, 0, 0], handR: [-0.45, -0.46, 0], armL: [-1.8, 0.05, 0.46], foreL: [-1.7, -0.2, 0], handL: [-0.1, 0, 0] }],
      [0.76, { spine: [-0.03, 0.14, 0], head: [-0.12, 0.34, 0], armR: [0.1, 0, -0.42], foreR: [-1.15, 0, 0], handR: [-0.45, -0.46, 0], armL: [-0.2, 0, 0.2], foreL: [-0.8, -0.3, 0] }],
    ],
  },
  idleDagger: {
    calm: true, top: true,
    keys: [
      [0.2, { spine: [0.06, 0.1, 0.05], head: [0.12, 0.1, 0.3], armR: [-0.1, 0, -0.3], foreR: [-1.15, 0, 0], handR: [0.2, 0, 0], armL: [0.1, 0, 0.2], foreL: [-0.4, 0, 0], handL: [0.6, 0, 0] }],
      [0.42, { spine: [0.02, -0.05, -0.05], head: [-0.08, -0.1, -0.3], armR: [-0.35, 0.2, -0.2], foreR: [-1.5, 0, 0], handR: [-0.35, 0, 0], armL: [0.12, 0, 0.24], foreL: [-0.4, 0, 0], handL: [0.6, 0, 0] }],
      [0.7, { spine: [0.04, -0.2, 0], head: [-0.04, -0.4, 0], armR: [0.2, 0, -0.26], foreR: [-0.3, 0, 0], handR: [0.8, 0, 0], armL: [0.05, 0, 0.18], foreL: [-0.55, 0, 0], handL: [0.6, 0, 0] }],
    ],
  },
  idleLook: {
    calm: true, top: true, add: true,
    keys: [[0.25, { spine: [-0.03, 0.22, 0.02], head: [-0.06, 0.42, 0.04] }], [0.45, { spine: [-0.03, 0.2, 0.02], head: [0, 0.36, 0.02] }], [0.72, { spine: [0.02, -0.16, -0.02], head: [0.04, -0.34, -0.04] }]],
  },
  // 말할 때의 몸짓: 한 손을 들어 보이며 고개를 끄덕인다
  talk: {
    calm: true, top: true, add: true,
    keys: [
      [0.18, { spine: [0.05, -0.06, 0], head: [0.12, 0.05, 0.04], armR: [-0.4, 0.1, -0.12], foreR: [-0.85, 0.25, 0], handR: [-0.2, 0, 0] }],
      [0.36, { spine: [0.02, 0.05, 0], head: [-0.05, 0, -0.03], armR: [-0.28, 0, -0.26], foreR: [-0.65, 0, 0], handR: [0.1, 0, 0] }],
      [0.54, { spine: [0.06, -0.04, 0], head: [0.14, 0.04, 0.02], armR: [-0.42, 0.1, -0.12], foreR: [-0.9, 0.25, 0], handR: [-0.2, 0, 0] }],
      [0.76, { spine: [0.03, 0.02, 0], head: [0.02, 0, 0], armR: [-0.2, 0, -0.15], foreR: [-0.4, 0, 0] }],
    ],
  },
  nod: { calm: true, top: true, add: true, keys: [[0.2, { spine: [0.05, 0, 0], head: [0.2, 0.05, 0] }], [0.38, { head: [-0.06, 0, 0] }], [0.56, { spine: [0.05, 0, 0], head: [0.18, -0.05, 0] }], [0.78, { head: [-0.02, 0, 0] }]] },
  cheer: {
    calm: true,
    keys: [
      [0.16, { legL: [-0.55, 0, 0.1], shinL: [1.1, 0, 0], legR: [-0.55, 0, -0.1], shinR: [1.1, 0, 0], armL: [0.2, 0, 0.3], armR: [0.2, 0, -0.3], spine: [0.2, 0, 0] }, 'out'],
      [0.36, { root: [0, 0.45, 0], armL: [-0.2, 0, 2.6], armR: [-0.2, 0, -2.6], foreL: [-0.2, 0, 0], foreR: [-0.2, 0, 0], head: [-0.3, 0, 0], spine: [-0.15, 0, 0], legL: [0.1, 0, 0.15], legR: [-0.2, 0, -0.1], shinR: [0.5, 0, 0] }, 'out'],
      [0.56, { legL: [-0.45, 0, 0.1], shinL: [0.9, 0, 0], legR: [-0.45, 0, -0.1], shinR: [0.9, 0, 0], armL: [-0.2, 0, 2.4], armR: [-0.2, 0, -2.4], foreL: [-0.3, 0, 0], foreR: [-0.3, 0, 0], head: [-0.2, 0, 0] }, 'in'],
      [0.82, { armL: [-0.2, 0, 2.5], armR: [-0.2, 0, -2.5], foreL: [-0.4, 0, 0], foreR: [-0.4, 0, 0], head: [-0.25, 0, 0], spine: [-0.1, 0, 0] }, 'out'],
    ],
  },
};
const IDLES = { swordsman: 'idleSword', archer: 'idleBow', mage: 'idleStaff', assassin: 'idleDagger' };
const FALLBACK = { swordsman: 'slashR', archer: 'shoot', mage: 'castFwd', assassin: 'stabR' };

// 자세(직업/NPC)별 컴파일 캐시
const actionSets = new Map();
function getActionSet(key) {
  let set = actionSets.get(key);
  if (!set) { set = new Map(); actionSets.set(key, set); }
  return set;
}

// ------------------------------------------------------------------ 캐릭터 모델
const bodyCache = new Map();

class Character extends Figure {
  constructor(body, def, key, classId) {
    super(body, { stance: def.stance || NPC_STANCE, calm: def.calm, gait: def.gait, runOver: def.runOver });
    this.classId = classId;
    this.weaponKind = classId ? def.weapon : null;
    this.weaponTier = 0;
    this.weaponMeshes = [];
    this._actionSet = getActionSet(key);
    this._stanceOver = def.stance || NPC_STANCE;
    this._fallbackName = FALLBACK[classId] || 'hit';
    this.rod = null;
    this._idleT = 5 + Math.random() * 9;
    this._grips = !!def.spec.hands;
    this._weaponHidden = false;
    this.weaponTip = new THREE.Object3D();
    this.rodTip = new THREE.Object3D();
    this.rodTip.position.set(0, GRIP_Y, 2.3);
    this.bones[this.I.handR].add(this.rodTip);
    const tipHand = this.weaponKind === 'bow' ? 'handL' : 'handR';
    this.bones[this.I[tipHand]].add(this.weaponTip);
    this.weaponTip.position.set(0, GRIP_Y, 0);
  }

  // 한참 가만히 서 있으면 직업에 맞는 잔동작을 한다
  update(dt) {
    const a = this.action;
    if (a && a.def.top && (this.moveTarget > 0 || this.dead)) this.stop();
    if (a || this.move > 0 || this.calmW < 0.98 || this.dead || this._stealth) this._idleT = Math.max(this._idleT, 4);
    else if ((this._idleT -= dt) <= 0) {
      this._idleT = 9 + Math.random() * 11;
      this.play(IDLES[this.classId] && Math.random() < 0.7 ? IDLES[this.classId] : 'idleLook', 2.6 + Math.random() * 0.8);
    }
    super.update(dt);
  }

  // 말하는 몸짓. 손에 물건을 든 사람은 고개만 끄덕인다
  gesture(dur = 1.7) { if (!this.action && !this.dead) this.play(this._grips ? 'nod' : 'talk', dur); }

  resolveAction(name) {
    let a = this._actionSet.get(name);
    if (a === undefined) {
      const def = ACTIONS[name] || ACTIONS[this._fallbackName];
      a = def ? compileAction(this.rig, def.calm ? this.calm : this.stance, def) : null;
      this._actionSet.set(name, a);
    }
    return a;
  }

  // 위치 참조용(이펙트·낚싯줄 등): 'handR' | 'handL' | 'head' | 'weaponTip' | 'rodTip'
  getAnchor(name) {
    if (name === 'weaponTip') return this.weaponTip;
    if (name === 'rodTip') return this.rodTip;
    const i = this.I[name];
    return i === undefined ? this.group : this.bones[i];
  }

  setWeaponTier(t) {
    if (!this.weaponKind) return;
    t = Math.min(5, Math.max(1, t | 0));
    if (t === this.weaponTier) return;
    this.weaponTier = t;
    for (const m of this.weaponMeshes) m.removeFromParent();
    this.weaponMeshes = [];
    const w = buildWeapon(this.weaponKind, t);
    const hands = this.weaponKind === 'bow' ? ['handL'] : this.weaponKind === 'dagger' ? ['handR', 'handL'] : ['handR'];
    for (const h of hands) {
      // 무기는 쇠 광택이 도는 재질을 따로 쓴다(번쩍임·은신은 몸과 함께 바뀐다)
      if (!this.weaponMat) {
        this.weaponMat = makeToon({ rim: 0.55, spec: { k: 0.42, p: 18 } });
        if (this._stealth) { this.weaponMat.transparent = true; this.weaponMat.opacity = this.material.opacity; this.weaponMat.depthWrite = false; }
        this._mats.push(this.weaponMat);
      }
      const mesh = new THREE.Mesh(w.geometry, this.weaponMat);
      mesh.castShadow = true;
      addOutline(mesh, outlineMaterial()).visible = !this._stealth && this._outlineOn !== false;
      this.bones[this.I[h]].add(mesh);
      this.weaponMeshes.push(mesh);
      if (w.glow) {
        const g = new THREE.Mesh(w.glow, glowMaterial());
        g.userData.glow = true;
        this.bones[this.I[h]].add(g);
        this.weaponMeshes.push(g);
      }
    }
    this.weaponTip.position.set(0, GRIP_Y, w.tipZ);
    this._applyWeaponVis();
  }

  _applyWeaponVis() {
    for (const m of this.weaponMeshes) m.visible = !this._weaponHidden && !(this._stealth && m.userData.glow);
  }

  onStealth() { this._applyWeaponVis(); this.onOutline(!this._stealth && this._outlineOn !== false); }

  onOutline(on) {
    for (const m of this.weaponMeshes) for (const c of m.children) if (c.userData.outline) c.visible = on;
  }

  onAction(def) {
    if (this.classId) this.alertT = def.calm ? 0 : 4.5;       // 싸움 동작을 하면 한동안 싸움 자세를 지킨다
    this._weaponHidden = !!def.hideWeapon;
    this._applyWeaponVis();
    if (def.showRod) {
      if (!this.rod) {
        this.rod = new THREE.Mesh(getRodGeometry(), this.material);
        this.rod.castShadow = true;
        this.bones[this.I.handR].add(this.rod);
      }
      this.rod.visible = true;
    } else if (this.rod) this.rod.visible = false;
  }

  onActionEnd() {
    this._weaponHidden = false;
    this._applyWeaponVis();
    if (this.rod) this.rod.visible = false;
  }
}

export const CHARACTER_ANIMS = Object.keys(ACTIONS);
export const NPC_LOOKS = Object.keys(NPC_LOOK);

export function createCharacter({ classId = 'swordsman', weaponTier = 1, npcLook = null, seed = 0 } = {}) {
  const npc = npcLook ? (NPC_LOOK[npcLook] ? npcLook : 'villager_f') : null;
  const cid = CLASS_LOOK[classId] ? classId : 'swordsman';
  const def = npc ? NPC_LOOK[npc] : CLASS_LOOK[cid];
  const variant = ((seed | 0) >>> 0) % SKINS.length;
  const key = (npc ? 'npc:' + npc : 'cls:' + cid);
  const bkey = key + ':' + variant;
  let body = bodyCache.get(bkey);
  if (!body) {
    const spec = { ...def.spec };
    if (!spec.skin) spec.skin = SKINS[variant];
    if (!spec.hair) spec.hair = HAIRS[variant];
    body = buildBody(spec);
    bodyCache.set(bkey, body);
  }
  const model = new Character(body, def, key, npc ? null : cid);
  if (!npc) model.setWeaponTier(weaponTier);
  return model;
}
