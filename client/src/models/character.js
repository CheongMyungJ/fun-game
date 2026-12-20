// 플레이어 캐릭터(검객·궁사·도사·자객)와 마을 NPC 모델.
// createCharacter({ classId, weaponTier, npcLook, seed }) → Model (util.js RigModel 인터페이스)
import * as THREE from 'three';
import { Builder, compileAction, glowMaterial, shade, TAU } from './util.js';
import { buildHumanBody, Humanoid } from './humanoid.js';

const PI = Math.PI;
const SKINS = ['#f0c8a0', '#e9b990', '#f5d3b3', '#dfae84'];
const HAIRS = ['#1c1a1a', '#2b1e15', '#16161d', '#3a2a1c'];

// ------------------------------------------------------------------ 직업별 차림새
const CLASS_LOOK = {
  swordsman: {
    weapon: 'sword',
    spec: {
      coat: '#27408b', coat2: '#3150a8', coatLen: 0.46, coatFlare: 0.27, trim: '#f2efe6', sash: '#c0392b', hem: '#c0392b',
      pants: '#e6dfcc', legWrap: '#39414f', boots: '#231f1c', sleeve: 'bracer', bracer: '#3a2f2a',
      hat: 'headband', hatColor: '#c0392b', hairStyle: 'topknot',
      extras(B) {
        // 왼쪽 허리의 칼집, 왼쪽 어깨 견갑
        B.box(0.05, 0.06, 0.72, '#5a1f1f', { bone: 'hips', rot: [0.5, 0.25, 0], pos: [0.2, 0.0, -0.12] });
        B.box(0.055, 0.065, 0.08, '#c9a23f', { bone: 'hips', rot: [0.5, 0.25, 0], pos: [0.245, -0.16, 0.16] });
        B.ball(0.115, '#39414f', { bone: 'armL', pos: [0.02, 0.02, 0], scale: [1.05, 0.6, 1.1] }, 0);
        B.ball(0.115, '#39414f', { bone: 'armR', pos: [-0.02, 0.02, 0], scale: [1.05, 0.6, 1.1] }, 0);
      },
    },
    stance: {
      spine: [0.05, -0.12, 0], head: [0, 0.1, 0], armR: [0.12, -0.1, -0.14], foreR: [-0.55, 0, 0], handR: [0.55, 0, 0],
      armL: [0.05, 0, 0.12], foreL: [-0.35, 0, 0], legL: [-0.07, 0, 0.06], legR: [0.07, 0, -0.06], shinR: [0.1, 0, 0],
    },
    gait: { armR: 0.3 },
    runOver: { armR: [0.45, 0, -0.22], foreR: [-0.35, 0, 0], handR: [1.15, 0, 0] },
  },
  archer: {
    weapon: 'bow',
    spec: {
      coat: '#2e7d4f', coat2: '#379560', coatLen: 0.42, coatFlare: 0.26, trim: '#f2efe6', sash: '#7a4f28', hem: '#e0c060',
      pants: '#d9cfb4', legWrap: '#5a4630', boots: '#3a2a1e', sleeve: 'bracer', bracer: '#7a4f28',
      hat: 'jeonrip', hairStyle: 'short',
      extras(B) {
        // 등에 멘 화살통
        const rot = [0.25, 0, -0.55];
        B.cyl(0.065, 0.055, 0.5, 6, '#6b4526', { bone: 'spine', rot, pos: [-0.06, 0.2, -0.19] });
        B.cyl(0.07, 0.07, 0.04, 6, '#c9a23f', { bone: 'spine', rot, pos: [-0.185, 0.405, -0.25] });
        for (const [dx, c] of [[-0.025, '#f2efe6'], [0.02, '#c0392b'], [0.0, '#f2efe6']]) {
          B.box(0.035, 0.16, 0.012, c, { bone: 'spine', rot, pos: [-0.215 + dx, 0.5, -0.262 + dx * 0.4] });
        }
        B.box(0.03, 0.5, 0.02, '#4a3220', { bone: 'spine', rot: [0, 0, 0.75], pos: [0.02, 0.2, 0.135] });
      },
    },
    stance: {
      spine: [0.03, 0.1, 0], armL: [-0.15, 0.1, 0.14], foreL: [-0.7, 0, 0], armR: [0.05, 0, -0.1], foreR: [-0.3, 0, 0],
      legL: [-0.06, 0, 0.06], legR: [0.06, 0, -0.06], shinR: [0.1, 0, 0],
    },
    gait: { armL: 0.35 },
    runOver: { armL: [-0.1, 0, 0.2], foreL: [-0.85, 0, 0] },
  },
  mage: {
    weapon: 'staff',
    spec: {
      coat: '#f1f4f8', coatLen: 0.8, coatFlare: 0.33, trim: '#58b8f0', sash: '#3a7bd5', hem: '#58b8f0', ribbon: '#3a7bd5',
      pants: '#dfe6ee', boots: '#2a2a30', sleeve: 'wide', cuff: '#58b8f0', hat: 'gat', hairStyle: 'short',
      extras(B) {
        // 허리춤의 부적 주머니와 등 뒤의 태극 문양 띠
        B.box(0.09, 0.11, 0.05, '#e8c35a', { bone: 'hips', pos: [-0.15, 0.02, 0.1] });
        B.box(0.05, 0.05, 0.012, '#c0392b', { bone: 'hips', pos: [-0.15, 0.03, 0.128] });
        B.box(0.16, 0.36, 0.014, '#58b8f0', { bone: 'spine', pos: [0, 0.16, -0.135] });
      },
    },
    stance: {
      armR: [-0.1, 0, -0.18], foreR: [-1.35, 0, 0], handR: [-0.12, 0, 0], armL: [-0.1, 0, 0.12], foreL: [-0.9, -0.45, 0],
      legL: [0, 0, 0.04], legR: [0, 0, -0.04],
    },
    gait: { armR: 0.12, leg: 0.5, knee: 0.9, lean: 0.14, f1: 14 },
    runOver: { armR: [-0.2, 0, -0.2], foreR: [-1.25, 0, 0], handR: [-0.05, 0, 0] },
  },
  assassin: {
    weapon: 'dagger',
    spec: {
      coat: '#3b3454', coat2: '#4a4169', coatLen: 0.22, coatFlare: 0.2, trim: '#8a55c8', sash: '#8a55c8',
      pants: '#302a45', legWrap: '#4b3763', boots: '#231e30', sleeve: 'bracer', bracer: '#5e3d82',
      hat: 'hood', hatColor: '#3b3454', mask: '#7a48b4', hairStyle: 'bald', eyes: '#0d0b10',
      extras(B) {
        // 목에 두른 긴 보라 목도리
        B.cyl(0.1, 0.11, 0.07, 6, '#6c3fa0', { bone: 'spine', pos: [0, 0.4, 0] });
        B.box(0.09, 0.42, 0.016, '#6c3fa0', { bone: 'spine', rot: [0.5, 0, 0.1], pos: [-0.06, 0.24, -0.2] });
        B.box(0.08, 0.3, 0.016, '#7d4bb8', { bone: 'spine', rot: [0.75, 0, -0.15], pos: [0.05, 0.3, -0.22] });
      },
    },
    stance: {
      spine: [0.2, 0, 0], head: [-0.15, 0, 0], legL: [-0.5, 0, 0.08], shinL: [0.8, 0, 0], legR: [-0.25, 0, -0.08], shinR: [0.7, 0, 0],
      armR: [-0.25, 0, -0.3], foreR: [-1.0, 0, 0], handR: [0.3, 0, 0], armL: [-0.25, 0, 0.3], foreL: [-1.0, 0, 0], handL: [0.3, 0, 0],
    },
    gait: { arm: 0.1, lean: 0.5, f1: 17 },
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
      coat: '#f3f0e8', coatLen: 0.8, coatFlare: 0.32, trim: '#bfb9a6', sash: '#5a6a7a', sleeve: 'wide', cuff: '#bfb9a6', hem: '#bfb9a6',
      hat: 'gat', beard: '#f4f4f4', hair: '#e6e6e6', brow: '#f4f4f4', hairStyle: 'short', boots: '#2a2a2a',
    },
    stance: { spine: [0.22, 0, 0], head: [-0.14, 0, 0], armL: [0.45, 0, -0.02], foreL: [-0.35, 0.9, 0], armR: [0.45, 0, 0.02], foreR: [-0.35, -0.9, 0], legL: [-0.1, 0, 0.03], shinL: [0.2, 0, 0], legR: [-0.1, 0, -0.03], shinR: [0.2, 0, 0] },
    gait: { leg: 0.4, knee: 0.7, f1: 11, lean: 0.25, arm: 0.1 },
  },
  tavern: {
    spec: {
      skirt: '#b8324a', coat: '#f1d98a', trim: '#ffffff', ribbon: '#b8324a', sash: null, sleeve: 'bracer', bracer: '#f1d98a',
      apron: '#f6f3ea', hairStyle: 'bun', boots: '#f6f3ea', torsoW: 0.92,
    },
    stance: { armL: [-0.1, 0, 0.5], foreL: [-1.5, -1.0, 0], armR: [-0.1, 0, -0.5], foreR: [-1.5, 1.0, 0], spine: [0.02, 0, 0] },
    gait: { leg: 0.4, knee: 0.7, f1: 12 },
  },
  smith: {
    spec: {
      skin: '#d9a070', coat: '#6b4a2e', coatLen: 0.3, coatFlare: 0.25, trim: null, sash: '#2a2420', apron: '#4a3424', pants: '#4a4038', boots: '#231f1c',
      sleeve: 'bare', bracer: '#2a2420', torsoW: 1.2, armW: 1.3, hat: 'headband', hatColor: '#e8e2d0', hairStyle: 'short',
      extras(B) {
        // 오른손의 망치
        B.rod(0.02, 0.02, -0.1, 0.42, 5, '#6b4526', { bone: 'handR', pos: [0, -0.045, 0] });
        B.box(0.1, 0.1, 0.2, '#4a4f58', { bone: 'handR', rot: [0, 0, 0], pos: [0, -0.045, 0.45], scale: [1, 1.9, 0.6] });
      },
    },
    stance: { armR: [0.05, 0, -0.2], foreR: [-0.6, 0, 0], handR: [0.4, 0, 0], armL: [0, 0, 0.5], foreL: [-1.4, -1.1, 0], spine: [0.03, 0, 0], legL: [0, 0, 0.1], legR: [0, 0, -0.1] },
  },
  merchant: {
    spec: {
      coat: '#c9a66b', coat2: '#d4b47c', coatLen: 0.44, coatFlare: 0.26, trim: '#f2efe6', sash: '#7a5a3a', pants: '#e8e2d0', legWrap: '#d8d0b8', boots: '#c8a45a',
      sleeve: 'bracer', bracer: '#c9a66b', hat: 'paeraengi', hairStyle: 'short',
      extras(B) {
        // 등짐(봇짐)
        B.box(0.04, 0.6, 0.04, '#6b4526', { bone: 'spine', pos: [0.13, 0.2, -0.17] });
        B.box(0.04, 0.6, 0.04, '#6b4526', { bone: 'spine', pos: [-0.13, 0.2, -0.17] });
        B.ball(0.24, '#3a5a8a', { bone: 'spine', pos: [0, 0.36, -0.34], scale: [1.1, 0.95, 0.85] }, 1);
        B.ball(0.16, '#d9b24a', { bone: 'spine', pos: [0, 0.03, -0.3], scale: [1.2, 0.8, 0.9] }, 0);
        B.box(0.04, 0.4, 0.02, '#f2efe6', { bone: 'spine', rot: [0, 0, 0.5], pos: [0.08, 0.2, 0.135] });
        B.box(0.04, 0.4, 0.02, '#f2efe6', { bone: 'spine', rot: [0, 0, -0.5], pos: [-0.08, 0.2, 0.137] });
      },
    },
    stance: { spine: [0.12, 0, 0], head: [-0.08, 0, 0], armL: [-0.2, 0, 0.15], foreL: [-1.3, -0.5, 0], armR: [0, 0, -0.1], foreR: [-0.3, 0, 0] },
  },
  trader: {
    spec: {
      coat: '#6a2f7a', coat2: '#8140a0', coatLen: 0.8, coatFlare: 0.35, trim: '#e8c35a', sash: '#e8c35a', hem: '#e8c35a', belly: true, sleeve: 'wide', cuff: '#e8c35a',
      hat: 'gat', hatAccent: '#e8c35a', hairStyle: 'short', boots: '#1a1a20', beard: null,
      extras(B) {
        B.ball(0.07, '#c0392b', { bone: 'hips', pos: [0.17, -0.02, 0.12], scale: [1, 1.2, 0.8] }, 0);   // 돈주머니
      },
    },
    stance: { armL: [-0.15, 0, 0.25], foreL: [-1.25, -0.9, 0], armR: [-0.15, 0, -0.25], foreR: [-1.25, 0.9, 0], spine: [-0.04, 0, 0] },
    gait: { leg: 0.45, knee: 0.8, f1: 12 },
  },
  villager_f: {
    spec: {
      skirt: '#3a6ea5', coat: '#f8e6ec', trim: '#ffffff', ribbon: '#d9486a', sash: null, sleeve: 'bracer', bracer: '#f8e6ec',
      hairStyle: 'braid', boots: '#f6f3ea', torsoW: 0.9, skirtFlare: 0.34,
      extras(B) {
        // 팔에 건 약초 바구니
        B.cyl(0.13, 0.1, 0.12, 7, '#b08a4a', { bone: 'foreL', pos: [0.02, -0.26, 0.02] });
        B.ball(0.09, '#6fae5a', { bone: 'foreL', pos: [0.02, -0.2, 0.02], scale: [1.2, 0.5, 1.2] }, 0);
      },
    },
    stance: { armL: [-0.1, 0, 0.15], foreL: [-1.3, 0, 0], armR: [0.02, 0, -0.1], foreR: [-0.25, 0, 0] },
    gait: { leg: 0.4, knee: 0.7, f1: 12 },
  },
  fisher: {
    spec: {
      coat: '#7f9484', coatLen: 0.3, coatFlare: 0.24, trim: '#e8e2d0', sash: '#5a4630', pants: '#c9c2a8', boots: '#c8a45a',
      sleeve: 'bare', bracer: '#e8e2d0', hat: 'straw', beard: '#d0d0d0', hair: '#c8c8c8', brow: '#d0d0d0', hairStyle: 'short',
      extras(B, d, s) {
        // 걷어 올린 바지(맨 종아리) + 어깨에 걸친 낚싯대와 허리 어망
        B.limb(0.07, 0.058, d.shin - 0.1, 6, s.skin, { bone: 'shinL', pos: [0, -0.02, 0], scale: [1.25, 1, 1.25] });
        B.limb(0.07, 0.058, d.shin - 0.1, 6, s.skin, { bone: 'shinR', pos: [0, -0.02, 0], scale: [1.25, 1, 1.25] });
        B.rod(0.014, 0.007, -0.35, 2.0, 5, '#c8a45a', { bone: 'handR', pos: [0, -0.045, 0] });
        B.cyl(0.09, 0.07, 0.16, 6, '#8a6a3a', { bone: 'hips', pos: [0.2, 0.0, 0.02] });
      },
    },
    stance: { spine: [0.1, 0, 0], head: [-0.05, 0, 0], armR: [-0.35, 0, -0.15], foreR: [-1.0, 0, 0], handR: [-0.1, 0, 0], armL: [0.05, 0, 0.1], foreL: [-0.3, 0, 0] },
  },
  warrior: {
    spec: {
      coat: '#7a1f1f', coat2: '#962a2a', coatLen: 0.5, coatFlare: 0.3, trim: '#c9a23f', sash: '#2a2420', hem: '#c9a23f', pants: '#2a2a30', legWrap: '#3a3a44', boots: '#1a1a1a',
      sleeve: 'bracer', bracer: '#2a2a30', torsoW: 1.15, armW: 1.15, hat: 'helmet', beard: '#1c1a1a', hairStyle: 'short',
      extras(B) {
        B.ball(0.14, '#3a3a44', { bone: 'armL', pos: [0.03, 0.03, 0], scale: [1.1, 0.6, 1.15] }, 0);
        B.ball(0.14, '#3a3a44', { bone: 'armR', pos: [-0.03, 0.03, 0], scale: [1.1, 0.6, 1.15] }, 0);
        B.box(0.5, 0.82, 0.02, '#5a1616', { bone: 'spine', rot: [0.12, 0, 0], pos: [0, -0.04, -0.2] });   // 망토
        for (const [x, y] of [[-0.08, 0.26], [0.08, 0.26], [-0.08, 0.14], [0.08, 0.14], [0, 0.2]]) {
          B.box(0.03, 0.03, 0.02, '#c9a23f', { bone: 'spine', pos: [x, y, 0.165] });    // 두정(징)
        }
      },
    },
    stance: { armL: [0, 0, 0.55], foreL: [-1.5, -1.15, 0], armR: [0, 0, -0.55], foreR: [-1.5, 1.15, 0], spine: [-0.05, 0, 0], legL: [0, 0, 0.12], legR: [0, 0, -0.12] },
  },
};

// ------------------------------------------------------------------ 무기
const W_TIER = [
  null,
  { size: 1.0, metal: '#a9aeb6', metal2: '#c4c9d1', guard: '#5a5148', wrap: '#3a2a22', wood: '#6b4a2e', accent: '#8a7a66', gem: '#9a9a8a', glow: null },
  { size: 1.0, metal: '#8f99a5', metal2: '#b7c0cb', guard: '#3a3d44', wrap: '#2a2a30', wood: '#5a3a22', accent: '#c0392b', gem: '#c0392b', glow: null },
  { size: 1.05, metal: '#cfd9e4', metal2: '#f1f6fb', guard: '#c9a23f', wrap: '#22304f', wood: '#4a2f1c', accent: '#3a7bd5', gem: '#58b8f0', glow: null },
  { size: 1.1, metal: '#dcecff', metal2: '#ffffff', guard: '#e8c35a', wrap: '#5a1f1f', wood: '#3a2416', accent: '#e8c35a', gem: '#8ad8ff', glow: '#9fdcff' },
  { size: 1.16, metal: '#ffe9b8', metal2: '#fffdf0', guard: '#ffd76a', wrap: '#3a1a10', wood: '#2a1a12', accent: '#ff8a2a', gem: '#ffb347', glow: '#ffa63a' },
];
const GRIP_Y = -0.045;
const weaponCache = new Map();

function buildWeapon(kind, tier) {
  const key = kind + tier;
  if (weaponCache.has(key)) return weaponCache.get(key);
  const T = W_TIER[Math.min(5, Math.max(1, tier | 0))];
  const B = new Builder();
  const G = new Builder();
  const k = T.size;
  let tipZ = 1;
  if (kind === 'sword') {
    B.rod(0.021, 0.021, -0.1, 0.1, 6, T.wrap, { pos: [0, GRIP_Y, 0] });
    B.ball(0.032, T.guard, { pos: [0, GRIP_Y, -0.115] }, 0);
    B.rod(0.07, 0.07, 0.1, 0.12, 8, T.guard, { pos: [0, GRIP_Y, 0] });
    const pts = [[0.12, -0.03], [0.74, -0.034], [0.88, -0.014], [0.96, 0.04], [0.8, 0.034], [0.12, 0.028]].map(([x, y]) => [x * k, y * k]);
    B.prism(pts, 0.018, T.metal, { rot: [0, -PI / 2, 0], pos: [0, GRIP_Y, 0], color2: T.metal2, axis: 2 });
    if (tier >= 2) B.box(0.022, 0.12, 0.022, T.accent, { pos: [0, GRIP_Y - 0.07, -0.125] });
    if (T.glow) {
      const gp = [[0.16, -0.012], [0.8, -0.016], [0.93, 0.03], [0.8, 0.014], [0.16, 0.01]].map(([x, y]) => [x * k, y * k]);
      G.prism(gp, 0.022, T.glow, { rot: [0, -PI / 2, 0], pos: [0, GRIP_Y, 0] });
    }
    tipZ = 0.96 * k;
  } else if (kind === 'bow') {
    // 각궁: 손 +Z 가 활 길이, 과녁 쪽(팔 방향)이 -Y
    const pts = [[0, 0.05], [0.012, 0.25], [-0.055, 0.45], [-0.15, 0.585], [-0.118, 0.67]];
    for (const sz of [1, -1]) {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const col = i === pts.length - 2 ? T.guard : i === 0 ? T.wood : shade(T.wood, 0.06 * i);
        B.beam([0, GRIP_Y - a[0] * k, a[1] * k * sz], [0, GRIP_Y - b[0] * k, b[1] * k * sz], 0.032 - i * 0.003, 0.04 - i * 0.005, col);
      }
    }
    B.rod(0.026, 0.026, -0.07, 0.07, 6, T.accent, { pos: [0, GRIP_Y, 0] });
    const sy = GRIP_Y + 0.143 * k;
    (T.glow ? G : B).box(0.008, 0.008, 1.2 * k, T.glow || '#efe9d8', { pos: [0, sy, 0] });
    if (tier >= 3) {
      B.box(0.02, 0.09, 0.02, T.accent, { pos: [0, GRIP_Y - 0.02, 0.6 * k] });
      B.box(0.02, 0.09, 0.02, T.accent, { pos: [0, GRIP_Y - 0.02, -0.6 * k] });
    }
    tipZ = 0;
  } else if (kind === 'staff') {
    const top = 0.84 * k;
    B.rod(0.024, 0.019, -0.98, top, 6, T.wood, { pos: [0, GRIP_Y, 0], color2: shade(T.wood, 0.1), axis: 2 });
    const ring = new THREE.TorusGeometry(0.095 * k, 0.021, 4, 8);
    B.add(ring, T.guard, { rot: [0, PI / 2, 0], pos: [0, GRIP_Y, top + 0.085 * k] });
    (T.glow ? G : B).ball(0.052 * k, T.gem, { pos: [0, GRIP_Y, top + 0.085 * k] }, 0);
    if (T.glow) G.ball(0.03, T.glow, { pos: [0, GRIP_Y, top + 0.2 * k] }, 0);
    // 부적
    for (const [dy, dz, c] of [[0.05, -0.02, '#f3d667'], [-0.05, -0.06, '#f6e08a']]) {
      B.box(0.07, 0.006, 0.19, c, { pos: [0, GRIP_Y + dy, top - 0.1 + dz] });
      B.box(0.03, 0.008, 0.09, '#c0392b', { pos: [0, GRIP_Y + dy, top - 0.1 + dz] });
    }
    B.rod(0.03, 0.03, top - 0.03, top + 0.0, 6, T.accent, { pos: [0, GRIP_Y, 0] });
    B.rod(0.028, 0.028, -0.08, 0.08, 6, T.wrap, { pos: [0, GRIP_Y, 0] });
    tipZ = top + 0.19 * k;
  } else if (kind === 'dagger') {
    B.rod(0.019, 0.019, -0.065, 0.05, 6, T.wrap, { pos: [0, GRIP_Y, 0] });
    B.box(0.018, 0.085, 0.018, T.guard, { pos: [0, GRIP_Y, 0.058] });
    B.ball(0.024, T.guard, { pos: [0, GRIP_Y, -0.075] }, 0);
    const pts = [[0.065, -0.026], [0.3, -0.018], [0.4, 0.0], [0.3, 0.018], [0.065, 0.026]].map(([x, y]) => [x * k, y * k]);
    B.prism(pts, 0.014, T.metal, { rot: [0, -PI / 2, 0], pos: [0, GRIP_Y, 0], color2: T.metal2, axis: 2 });
    if (T.glow) {
      const gp = [[0.09, -0.008], [0.3, -0.006], [0.38, 0], [0.3, 0.006], [0.09, 0.008]].map(([x, y]) => [x * k, y * k]);
      G.prism(gp, 0.018, T.glow, { rot: [0, -PI / 2, 0], pos: [0, GRIP_Y, 0] });
    }
    tipZ = 0.4 * k;
  }
  const out = { geometry: B.build(), glow: G.build(), tipZ };
  weaponCache.set(key, out);
  return out;
}

let rodGeo = null;
function getRodGeometry() {
  if (!rodGeo) {
    const B = new Builder();
    B.rod(0.015, 0.006, -0.12, 2.3, 5, '#c8a45a', { pos: [0, GRIP_Y, 0], color2: '#8a6a3a', axis: 2 });
    B.rod(0.02, 0.02, -0.12, 0.1, 5, '#3a2a22', { pos: [0, GRIP_Y, 0] });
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

const TUCK = { spine: [0.9, 0, 0], head: [0.5, 0, 0], armL: [-1.0, -0.4, 0], foreL: [-1.7, 0, 0], armR: [-1.0, 0.4, 0], foreR: [-1.7, 0, 0], legL: [-1.5, 0, 0.05], shinL: [2.1, 0, 0], legR: [-1.5, 0, -0.05], shinR: [2.1, 0, 0] };

const STAB_R = [
  [0.16, { spine: [0.25, -0.5, 0], head: [-0.15, 0.4, 0], armR: [0.4, 0, -0.3], foreR: [-1.6, 0, 0], handR: [1.0, 0, 0], armL: [-0.8, -0.3, 0.2], foreL: [-1.3, 0, 0] }, 'out'],
  [0.36, { spine: [0.35, 0.55, 0], head: [-0.2, -0.45, 0], armR: [-1.45, 0.35, 0], foreR: [-0.05, 0, 0], handR: [1.5, 0, 0], armL: [0.5, 0, 0.3], foreL: [-0.9, 0, 0], legL: [-0.8, 0, 0.08], shinL: [0.95, 0, 0], legR: [0.3, 0, -0.08], shinR: [0.5, 0, 0] }, 'in'],
  [0.62, { spine: [0.35, 0.6, 0], head: [-0.2, -0.45, 0], armR: [-1.35, 0.45, 0], foreR: [-0.2, 0, 0], handR: [1.5, 0, 0], armL: [0.5, 0, 0.3], foreL: [-0.9, 0, 0], legL: [-0.8, 0, 0.08], shinL: [0.95, 0, 0], legR: [0.3, 0, -0.08], shinR: [0.5, 0, 0] }],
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
  slashR: {
    upper: true,
    keys: [
      [0.2, { spine: [0.02, -0.75, 0], head: [0, 0.5, 0], armR: [-1.35, -1.25, 0], foreR: [-0.75, 0, 0], handR: [1.2, 0, 0], armL: [-0.5, 0.2, 0.2], foreL: [-1.0, 0, 0], legL: [-0.3, 0, 0.08], shinL: [0.35, 0, 0], legR: [0.25, 0, -0.1], shinR: [0.3, 0, 0] }, 'out'],
      [0.42, { spine: [0.18, 0.6, 0], head: [0, -0.35, 0], armR: [-1.4, 0.75, 0], foreR: [-0.12, 0, 0], handR: [1.35, 0, 0], armL: [0.3, 0, 0.35], foreL: [-0.7, 0, 0], legL: [-0.45, 0, 0.08], shinL: [0.55, 0, 0], legR: [0.35, 0, -0.1], shinR: [0.2, 0, 0] }, 'in'],
      [0.64, { spine: [0.2, 0.85, 0], head: [0, -0.5, 0], armR: [-1.15, 1.15, 0], foreR: [-0.6, 0, 0], handR: [1.3, 0, 0], armL: [0.4, 0, 0.35], foreL: [-0.6, 0, 0], legL: [-0.4, 0, 0.08], shinL: [0.5, 0, 0], legR: [0.3, 0, -0.1], shinR: [0.2, 0, 0] }, 'out'],
    ],
  },
  slashL: {
    upper: true,
    keys: [
      [0.2, { spine: [0.05, 0.7, 0], head: [0, -0.45, 0], armR: [-1.3, 1.1, 0], foreR: [-1.0, 0, 0], handR: [1.2, 0, 0], armL: [0.2, 0, 0.3], foreL: [-0.5, 0, 0], legR: [-0.3, 0, -0.08], shinR: [0.35, 0, 0], legL: [0.25, 0, 0.1], shinL: [0.3, 0, 0] }, 'out'],
      [0.42, { spine: [0.15, -0.55, 0], head: [0, 0.35, 0], armR: [-1.4, -0.9, 0], foreR: [-0.1, 0, 0], handR: [1.35, 0, 0], armL: [-0.2, 0, 0.3], foreL: [-0.9, 0, 0], legR: [-0.45, 0, -0.08], shinR: [0.55, 0, 0], legL: [0.35, 0, 0.1], shinL: [0.2, 0, 0] }, 'in'],
      [0.64, { spine: [0.15, -0.85, 0], head: [0, 0.5, 0], armR: [-1.2, -1.35, 0], foreR: [-0.5, 0, 0], handR: [1.3, 0, 0], armL: [-0.3, 0, 0.3], foreL: [-0.9, 0, 0], legR: [-0.4, 0, -0.08], shinR: [0.5, 0, 0], legL: [0.3, 0, 0.1], shinL: [0.2, 0, 0] }, 'out'],
    ],
  },
  slashDown: {
    keys: [
      [0.24, { spine: [-0.22, 0, 0], head: [0.1, 0, 0], armR: [-2.85, 0, -0.15], foreR: [-0.9, 0, 0], handR: [0.9, 0, 0], armL: [-2.7, 0, 0.15], foreL: [-1.0, 0, 0], legL: [-0.15, 0, 0.06], shinL: [0.3, 0, 0], legR: [0.2, 0, -0.06], shinR: [0.35, 0, 0], root: [0, 0.04, 0] }, 'out'],
      [0.42, { spine: [0.5, 0, 0], head: [-0.3, 0, 0], armR: [-1.0, 0.1, 0], foreR: [-0.1, 0, 0], handR: [1.45, 0, 0], armL: [-0.9, -0.1, 0.1], foreL: [-0.5, 0, 0], legL: [-0.7, 0, 0.06], shinL: [0.8, 0, 0], legR: [0.45, 0, -0.06], shinR: [0.35, 0, 0] }, 'in'],
      [0.66, { spine: [0.55, 0, 0], head: [-0.3, 0, 0], armR: [-0.75, 0.1, 0], foreR: [-0.15, 0, 0], handR: [1.45, 0, 0], armL: [-0.6, 0, 0.1], foreL: [-0.6, 0, 0], legL: [-0.7, 0, 0.06], shinL: [0.85, 0, 0], legR: [0.45, 0, -0.06], shinR: [0.4, 0, 0] }],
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
      [0.2, { spine: [-0.05, 0.35, 0], head: [0, -0.25, 0], armL: [-1.7, -0.9, 0.1], foreL: [-1.9, 0, 0], armR: [0.1, 0, -0.25], foreR: [-1.3, 0, 0] }, 'out'],
      [0.45, { spine: [0.2, -0.35, 0], head: [0, 0.25, 0], armL: [-1.5, 0.15, 0], foreL: [-0.08, 0, 0], handL: [0.5, 0, 0], armR: [0.25, 0, -0.3], foreR: [-1.2, 0, 0], handR: [-0.3, 0, 0], legL: [-0.35, 0, 0.05], shinL: [0.4, 0, 0], legR: [0.3, 0, -0.05], shinR: [0.25, 0, 0] }, 'in'],
      [0.72, { spine: [0.2, -0.3, 0], head: [0, 0.2, 0], armL: [-1.45, 0.1, 0], foreL: [-0.15, 0, 0], handL: [0.5, 0, 0], armR: [0.25, 0, -0.3], foreR: [-1.2, 0, 0], handR: [-0.3, 0, 0], legL: [-0.35, 0, 0.05], shinL: [0.4, 0, 0], legR: [0.3, 0, -0.05], shinR: [0.25, 0, 0] }],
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
  dodge: {
    noGround: true,
    keys: [
      [0.14, { ...TUCK, root: [0, -0.42, 0], roll: 0.9 }, 'out'],
      [0.8, { ...TUCK, root: [0, -0.44, 0], roll: TAU - 0.5 }, 'lin'],
      [1, { roll: TAU }],
    ],
  },
  hit: {
    upper: true,
    keys: [[0.3, { spine: [-0.3, 0.15, 0], head: [-0.35, 0, 0], armL: [-0.3, 0, 0.5], armR: [-0.3, 0, -0.5], root: [0, 0, -0.06] }, 'snap']],
  },
  gather: {
    hideWeapon: true, holdU: 0.9,
    keys: [[0.1, CROUCH, 'out'], [0.92, CROUCH]],
    fn(Q, u, t, m) {
      const I = m.I, s = Math.sin(t * 8);
      Q[I.armR * 3] += 0.35 * s; Q[I.armL * 3] -= 0.35 * s; Q[I.spine * 3] += 0.05 * s; Q[I.foreR * 3] -= 0.2 * s; Q[I.foreL * 3] += 0.2 * s;
    },
  },
  fishCast: {
    hideWeapon: true, showRod: true, hold: true,
    keys: [
      [0.32, { spine: [-0.25, -0.2, 0], head: [0, 0.2, 0], armR: [-2.6, 0, -0.2], foreR: [-0.7, 0, 0], handR: [0.6, 0, 0], armL: [-0.4, 0, 0.3], foreL: [-0.6, 0, 0] }, 'out'],
      [0.62, { spine: [0.28, 0.1, 0], armR: [-1.1, 0, -0.1], foreR: [-0.2, 0, 0], handR: [0.5, 0, 0], armL: [0.2, 0, 0.3], foreL: [-0.5, 0, 0] }, 'in'],
      [1, FISH],
    ],
  },
  fishIdle: {
    hideWeapon: true, showRod: true, loop: true,
    keys: [[0, FISH], [1, FISH]],
    fn(Q, u, t, m) {
      const I = m.I, s = Math.sin(t * 1.6);
      Q[I.foreR * 3] += 0.04 * s; Q[I.spine * 3] += 0.015 * s; Q[I.handR * 3] += 0.03 * Math.sin(t * 2.3);
    },
  },
  cheer: {
    keys: [
      [0.16, { legL: [-0.55, 0, 0.1], shinL: [1.1, 0, 0], legR: [-0.55, 0, -0.1], shinR: [1.1, 0, 0], armL: [0.2, 0, 0.3], armR: [0.2, 0, -0.3], spine: [0.2, 0, 0] }, 'out'],
      [0.36, { root: [0, 0.45, 0], armL: [-0.2, 0, 2.6], armR: [-0.2, 0, -2.6], foreL: [-0.2, 0, 0], foreR: [-0.2, 0, 0], head: [-0.3, 0, 0], spine: [-0.15, 0, 0], legL: [0.1, 0, 0.15], legR: [-0.2, 0, -0.1], shinR: [0.5, 0, 0] }, 'out'],
      [0.56, { legL: [-0.45, 0, 0.1], shinL: [0.9, 0, 0], legR: [-0.45, 0, -0.1], shinR: [0.9, 0, 0], armL: [-0.2, 0, 2.4], armR: [-0.2, 0, -2.4], foreL: [-0.3, 0, 0], foreR: [-0.3, 0, 0], head: [-0.2, 0, 0] }, 'in'],
      [0.82, { armL: [-0.2, 0, 2.5], armR: [-0.2, 0, -2.5], foreL: [-0.4, 0, 0], foreR: [-0.4, 0, 0], head: [-0.25, 0, 0], spine: [-0.1, 0, 0] }, 'out'],
    ],
  },
};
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

class Character extends Humanoid {
  constructor(body, def, key, classId) {
    super(body, { stance: def.stance || NPC_STANCE, gait: def.gait, runOver: def.runOver });
    this.classId = classId;
    this.weaponKind = classId ? def.weapon : null;
    this.weaponTier = 0;
    this.weaponMeshes = [];
    this._actionSet = getActionSet(key);
    this._stanceOver = def.stance || NPC_STANCE;
    this._fallbackName = FALLBACK[classId] || 'hit';
    this.rod = null;
    this._weaponHidden = false;
    this.weaponTip = new THREE.Object3D();
    this.rodTip = new THREE.Object3D();
    this.rodTip.position.set(0, GRIP_Y, 2.3);
    this.bones[this.I.handR].add(this.rodTip);
    const tipHand = this.weaponKind === 'bow' ? 'handL' : 'handR';
    this.bones[this.I[tipHand]].add(this.weaponTip);
    this.weaponTip.position.set(0, GRIP_Y, 0);
  }

  resolveAction(name) {
    let a = this._actionSet.get(name);
    if (a === undefined) {
      const def = ACTIONS[name] || ACTIONS[this._fallbackName];
      a = def ? compileAction(this.rig, this.stance, def) : null;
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
      const mesh = new THREE.Mesh(w.geometry, this.material);
      mesh.castShadow = true;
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

  onStealth() { this._applyWeaponVis(); }

  onAction(def) {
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
    body = buildHumanBody(spec);
    bodyCache.set(bkey, body);
  }
  const model = new Character(body, def, key, npc ? null : cid);
  if (!npc) model.setWeaponTier(weaponTier);
  return model;
}
