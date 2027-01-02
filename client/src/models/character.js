// 플레이어 캐릭터(검객·궁사·도사·자객·무당)와 마을 NPC 모델.
// createCharacter({ classId, look, weaponTier, npcLook, seed }) → Model (util.js RigModel 인터페이스)
//   look: 부위별 겉모습(shared/looks.js 의 lookString). 없으면 직업의 기본 차림에 weaponTier 단계의 무기
import * as THREE from 'three';
import { hangFlag, flagMaterial, plainFlag } from './vilwear.js';
import { flagTexture } from '../gv/emblem.js';
import { setAura } from './aura.js';
import { compileAction, glowMaterial, makeToon, TAU, addOutline, outlineMaterial, lagCoefs, LEAD, setVeil } from './util.js';
import { buildBody, refaceBody, vHand, Figure } from './body.js';
import { buildWeapon, getRodGeometry, getToolGeometry, GRIP_Y } from './weapons.js';
import { dressSpec } from './outfits.js';
import { parseLook } from '@shared/looks.js';
import { parseFace, firstFace, renewFace } from '@shared/face.js';
import { applyFace, scaleOf } from './custom.js';
import { folkReal } from './folkface.js';
import { holdFace, dropFace } from './face.js';
import { toonReady } from './toondata.js';
import { SECOND_LOOK, ACTIONS2, SECOND_IDLE, SECOND_FALLBACK, SECOND_STOW } from './second.js';
import { MU_LOOK, MU_ACTIONS } from './mudangmoves.js';
import { armsOf, armTrack, ArmSpring, poseArms, gripAt, gripLeft } from './arms.js';
import { Chain } from './chain.js';
import { Silk, SILK_KINDS } from './silk.js';
import { EMOTE_ACTIONS } from './emotes.js';
import { NM_ACTIONS } from './nmpose.js';
import { FEST_ACTIONS } from './festpose.js';
import { VAN_ACTIONS } from './vanpose.js';
import { GV_ACTIONS } from '../gv/pose.js';
import { EMOTE, BEAT } from '@shared/emotes.js';
import { GOBLINS } from './goblins.js';
import { MIRIFOLK } from './mirifolk.js';
import { LATEFOLK } from './latefolk.js';
import { ROADFOLK } from './roadfolk.js';

const PI = Math.PI, _rod = new THREE.Vector3();
const SKINS = ['#ffe4d0', '#fbd8bc', '#ffe9da', '#f3cba8'];
const HAIRS = ['#27232e', '#3a2a22', '#1f2233', '#4a3226'];
// 편히 선 자세의 바탕: 한쪽 다리에 무게를 싣고 어깨와 골반이 엇갈린다
const EASE = { hips: [0, 0.1, -0.045], spine: [0, -0.14, 0.07], head: [0.02, 0.1, -0.03], armR: [0.08, 0, -0.13], foreR: [-0.2, 0, 0], armL: [0.02, 0, 0.11], foreL: [-0.3, 0, 0], legL: [-0.07, 0.12, 0.06], shinL: [0.08, 0, 0], legR: [0.02, -0.16, 0.03], shinR: [0.02, 0, 0] };

// ------------------------------------------------------------------ 직업별 차림새
const CLASS_LOOK = {
  // 검객: 쪽빛 저고리에 붉은 띠, 머리띠를 휘날리는 젊은 무사
  swordsman: {
    weapon: 'sword',
    spec: {
      hands: { R: 'both', L: 'both' },
      coat: '#2a4380', coat2: '#213566', coatLen: 0.42, coatFlare: 0.225, trim: '#e6e0d2', hem: '#b8965a',
      sash: '#9c2f32', sashLen: 0.36, belt: '#4a3022', brass: '#c8a45c', pants: '#3a3d4a', boots: '#2b2422', bootTop: 0.3, bootTrim: '#8a6a44', sole: '#4a3c30',
      sleeve: 'narrow', bracer: '#4a3022', bracerTrim: '#c8a45c', lam: { col: '#2b2f40', cord: '#b23a34', yoke: '#4a3022', side: 'L' }, hat: 'headband', hatColor: '#a8322f',
    },
    parts: {
      // 왼쪽 허리의 칼집
      all(B, ctx) {
        // 망토를 두르면 칼집을 다리 옆으로 세워 차서 망토를 뚫지 않게 한다
        const p0 = [0.17, 0.12, 0.12], p1 = ctx.s.cape ? [0.215, -0.46, -0.13] : [0.13, -0.14, -0.5];
        // 옻칠한 칼집: 조금 휘고, 아가리·가락지·끝을 쇠로 물렸다
        const at = (t, u = 0) => [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t - Math.sin(t * PI) * 0.018 + u, p0[2] + (p1[2] - p0[2]) * t], run = (t0, t1, n, r, col, k = 1) => B.sweep(Array.from({ length: n }, (_, i) => { const q = t0 + ((t1 - t0) * i) / (n - 1), w = r * (1 - 0.22 * q); return { p: at(q), rx: w * 0.62 * k, rz: w * k, col }; }), { seg: 14, bone: 'hips', ref: [1, 0, 0], capStart: 'flat', capEnd: 'round', capLen: 0.006 });
        B.mat = 0.8; run(0, 1, 9, 0.03, '#26161a'); B.mat = 1;
        for (const [q, l, k] of [[0, 0.05, 1.12], [0.2, 0.025, 1.14], [0.36, 0.025, 1.14], [0.88, 0.13, 1.1]]) run(q, q + l, 3, 0.03, '#c8a45c', k);
        B.mat = 0.4; for (const [q0, q1, s] of [[0.21, 0, 1], [0.37, 0.12, -1]]) { const e = [0.1 + 0.03 * q1, 0.1, 0.1 - q1 * 0.9]; B.sweep([0, 0.35, 0.7, 1].map((u) => { const g = at(q0, 0.022); return { p: [g[0] + (e[0] - g[0]) * u, g[1] + (e[1] - g[1]) * u - Math.sin(u * PI) * 0.02, g[2] + (e[2] - g[2]) * u], r: 0.006, col: '#9c2f32' }; }), { seg: 7, bone: 'hips' }); }
        B.mat = 0;
      },
    },
    // stance: 싸움 자세(동작의 바탕), calm: 편히 선 자세
    stance: {
      spine: [0.12, -0.3, 0], head: [-0.06, 0.28, 0], armR: [-0.42, 0.1, -0.12], foreR: [-1.0, 0, 0], handR: [0.62, 0, 0],
      armL: [-0.3, -0.25, 0.12], foreL: [-1.05, 0, 0], handL: [-0.1, 0, 0],
      legL: [-0.42, 0.08, 0.07], shinL: [0.5, 0, 0], legR: [0.18, -0.4, -0.1], shinR: [0.42, 0, 0],
    },
    calm: { ...EASE, handR: [0.82, 0, 0] },
    gait: { armR: 0.34 },
    runOver: { armR: [0.5, 0, -0.3], foreR: [-0.3, 0, 0], handR: [0.82, -2.75, 0] },       // 칼을 뒤로 늘어뜨리고 달린다
  },
  // 궁사: 초록 쾌자에 전립을 쓴 날랜 사냥꾼
  archer: {
    weapon: 'bow',
    spec: {
      hands: { L: 'both', R: 'both' },
      tie: '#b8392f',
      coat: '#33604c', coat2: '#284c3c', coatLen: 0.4, coatFlare: 0.23, trim: '#e4d9bf', hem: '#a98a52', fabric: 'cotton',
      sash: '#6a4128', sashTails: 0, belt: '#3e281b', brass: '#c3a05a', pants: '#b7aa8c', boots: '#5a3b28', bootTop: 0.3, bootTrim: '#a07c4e', sole: '#36271c',
      sleeve: 'narrow', bracer: '#6a4128', bracerTrim: '#c3a05a', hat: 'jeonrip', hatColor: '#26252d', hatAccent: '#b8392f',
    },
    parts: {
      // 허리 뒤에 찬 동개(화살통): 납작한 가죽집에 놋쇠를 물리고 화살 여섯 대를 부챗살로 꽂았다
      back(B) {
        const p0 = new THREE.Vector3(-0.135, 0.17, -0.2), p1 = new THREE.Vector3(0.035, -0.17, -0.225), dir = p1.clone().sub(p0).normalize(), out = new THREE.Vector3(0.12, 0, -1).normalize(), side = new THREE.Vector3().crossVectors(dir, out).normalize(), o = { seg: 16, bone: 'hips', ref: out.toArray() };
        const at = (t, u = 0, v = 0) => p0.clone().lerp(p1, t).addScaledVector(side, u).addScaledVector(out, v + Math.sin(t * PI) * 0.012).toArray();
        const run = (list, col, x = {}) => B.sweep(list.map(([t, w, h]) => ({ p: at(t), rx: h, rz: w, col })), { ...o, ...x });
        B.mat = 0.5; run([[0, 0.062, 0.034], [0.1, 0.06, 0.035], [0.35, 0.053, 0.034], [0.65, 0.046, 0.03], [0.88, 0.041, 0.026], [1, 0.03, 0.018]], '#5a3322', { capStart: 'flat', capEnd: 'round', capLen: 0.012 });
        run([[0.012, 0.055, 0.028], [-0.004, 0.054, 0.027]], '#1c1210', { capStart: 'flat', capEnd: 'flat' });
        B.mat = 1; for (const [t, d, w, h] of [[-0.01, 0.05, 0.064, 0.036], [0.42, 0.03, 0.053, 0.0355], [0.8, 0.03, 0.0455, 0.03]]) run([[t, w, h], [t + d * 0.5, w * 1.03, h * 1.05], [t + d, w * 0.985, h]], '#c3a05a', { capStart: 'flat', capEnd: 'flat' });
        for (const t of [0.23, 0.61]) B.orb(0.011, '#c3a05a', { bone: 'hips', pos: at(t, 0, t < 0.4 ? 0.035 : 0.031), scale: [1, 1, 0.6] }, 12, 8);
        // 띠돈: 허리띠에 매단 두 가닥 끈
        B.mat = 0.4; for (const [t, e] of [[0.1, [-0.1, 0.125, -0.115]], [0.43, [0.03, 0.12, -0.13]]]) { const g = new THREE.Vector3(...at(t, 0, 0)), q = new THREE.Vector3(...e); B.sweep([0, 0.35, 0.7, 1].map((u) => ({ p: g.clone().lerp(q, u).add(new THREE.Vector3(0, -Math.sin(u * PI) * 0.012, 0)).toArray(), rx: 0.0045, rz: 0.009, col: '#3e281b' })), { seg: 8, bone: 'hips', ref: out.toArray() }); }
        // 화살: 대나무 살대 끝에 세 갈래 깃, 오늬는 붉은 실로 감았다
        for (const [u, v, a, l, c] of [[-0.036, 0.004, -0.13, 0.2, '#ece4d2'], [-0.021, -0.01, -0.07, 0.225, '#b8392f'], [-0.006, 0.008, -0.02, 0.215, '#ece4d2'], [0.009, -0.01, 0.04, 0.23, '#ece4d2'], [0.023, 0.006, 0.09, 0.21, '#b8392f'], [0.037, -0.004, 0.15, 0.195, '#ece4d2']]) {
          const d = dir.clone().negate().addScaledVector(side, a).normalize(), b = new THREE.Vector3(...at(0.05, u, v)), P = (t) => b.clone().addScaledVector(d, l * t).toArray(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
          B.mat = 0.3; B.sweep([[0, 0.0034], [0.92, 0.0034], [0.93, 0.0044], [1, 0.0044]].map(([t, r]) => ({ p: P(t), r, col: t > 0.925 ? '#8a2a24' : '#c9a66b' })), { seg: 6, bone: 'hips', ref: out.toArray(), capEnd: 'flat', even: false });
          B.mat = 0; for (let k = 0; k < 3; k++) { const g = new THREE.BufferGeometry(), f = [[0.003, 0.5], [0.0155, 0.6], [0.0165, 0.8], [0.0125, 0.9], [0.003, 0.9]], pos = [], idx = []; for (const w of [0.0009, -0.0009]) for (const [x, t] of f) pos.push(x, l * t, w); for (let i = 1; i < 4; i++) idx.push(0, i, i + 1, 5, 5 + i + 1, 5 + i); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.rotateY((k * PI * 2) / 3 + a * 9 + 0.5); g.applyQuaternion(q); B.add(g, c, { bone: 'hips', pos: b.toArray(), line: false }); }
        }
        B.mat = 0;
      },
    },
    stance: {
      spine: [0.06, -0.35, 0], head: [-0.03, 0.32, 0], armL: [-0.45, 0.3, 0.12], foreL: [-0.75, 0, 0], armR: [-0.1, 0.1, -0.12], foreR: [-1.15, 0, 0],
      legL: [-0.32, 0.1, 0.09], shinL: [0.36, 0, 0], legR: [0.16, -0.5, -0.1], shinR: [0.3, 0, 0],
    },
    calm: { ...EASE, armL: [-0.04, 0.05, 0.14], foreL: [-0.42, 0, 0], armR: [0.05, 0, -0.1], foreR: [-0.26, 0, 0] },
    gait: { armL: 0.35 },
    runOver: { armL: [-0.1, 0, 0.2], foreL: [-0.85, 0, 0] },
  },
  // 도사: 흰 도포에 갓, 긴 머리를 늘어뜨린 술사
  mage: {
    weapon: 'staff',
    spec: {
      hands: { R: 'both', L: 'both' },
      coat: '#e9ecf2', coat2: '#d6deea', coatLen: 0.8, coatFlare: 0.29, trim: '#355f96', trim2: '#8db1d6', hem: '#355f96', sashCord: '#c8a45c', fabric: 'silk', pattern: '#c9d6e8',
      sash: '#2c4f86', sashLen: 0.44, sashEnd: '#c8a45c', pants: '#d9dfe8', boots: '#262733', sleeve: 'wide', cuff: '#355f96', hat: 'gat',
    },
    parts: {
      // 허리춤의 부적 주머니와 노리개
      acc(B) {
        B.orb(0.04, '#e8c35a', { bone: 'hips', pos: [-0.13, 0.03, 0.085], scale: [0.9, 1.15, 0.6] }, 10, 8);
        B.box(0.03, 0.03, 0.008, '#d8402f', { bone: 'hips', pos: [-0.13, 0.035, 0.11] });
        B.cyl(0.004, 0.004, 0.09, 5, '#d8402f', { bone: 'hips', pos: [-0.13, -0.055, 0.1] });
        B.orb(0.014, '#5ab4f0', { bone: 'hips', pos: [-0.13, -0.1, 0.1] }, 8, 6);
      },
    },
    stance: {
      spine: [0.05, 0.18, 0], head: [-0.02, -0.16, 0], armR: [-0.05, 0, -0.42], foreR: [-1.2, 0, 0], handR: [-0.25, -0.46, 0], armL: [-0.55, -0.2, 0.18], foreL: [-1.15, -0.2, 0], handL: [-0.3, 0, 0],
      legL: [0.12, 0.35, 0.07], shinL: [0.24, 0, 0], legR: [-0.24, -0.1, -0.07], shinR: [0.28, 0, 0],
    },
    calm: { ...EASE, spine: [0.01, -0.04, 0.04], armR: [0.1, 0, -0.42], foreR: [-1.15, 0, 0], handR: [-0.45, -0.46, 0], armL: [-0.02, 0, 0.12], foreL: [-0.62, -0.4, 0] },
    gait: { armR: 0.12, stride: 0.94, kick: 0.6, lean: 0.14 },
    runOver: { armR: [-0.1, 0, -0.24], foreR: [-1.3, 0, 0], handR: [-0.02, -0.3, 0] },
  },
  // 자객: 복면에 긴 목도리를 날리는 그림자
  assassin: {
    weapon: 'dagger',
    spec: {
      hands: { L: 'both', R: 'both' },
      tie: '#7a4fb4',
      coat: '#35304a', coat2: '#2a263c', coatLen: 0.3, coatFlare: 0.2, trim: '#6d4c9c', hem: '#6d4c9c', dongjeong: null,
      sash: '#5e3a8e', sashLen: 0.28, belt: '#241f2a', brass: '#8f8ca0', pants: '#2c2838', legWrap: '#463a5e', bootStrap: '#241f2a', boots: '#221e28', sleeve: 'narrow', bracer: '#2a2430', bracerTrim: '#8f8ca0', vamb: '#5c5a6c',
      mask: '#3f3258', scarf: { color: '#5e3a8e', color2: '#7a55ac', len: 0.62 },
    },
    parts: {
      // 허벅지의 표창 주머니
      all(B) {
        B.box(0.05, 0.09, 0.03, '#241f2a', { bone: 'legR', pos: [-0.075, -0.17, 0.03], rot: [0, -0.4, 0] });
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
  ...GOBLINS, ...MIRIFOLK, ...LATEFOLK, ...ROADFOLK,
  elder: {
    spec: {
      hands: { R: 'grip' },
      build: 'm', imp: 'E', hair: '#ecebf0', hair2: '#ffffff', eye: '#5a4a3a', hairdo: { back: 'topknot', bang: 'none', line: 0.62 },
      coat: '#f5f2ea', coat2: '#e6e1d4', coatLen: 0.78, coatFlare: 0.3, trim: '#b9b3a0', hem: '#b9b3a0', sash: '#5f7186', sashLen: 0.36,
      sleeve: 'wide', cuff: '#b9b3a0', hat: 'gat', beard: 'long', beardColor: '#f4f4f6', brow: '#a9a6b4', boots: '#2a2a2e', pants: '#e8e4d8',
      bodyK: { sh: 0.94, limb: 0.92 },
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
      build: 'f', hair: '#2a2226', eye: '#7a4a2a', hairdo: { back: 'bun', bang: 'curtain' }, face: { smile: 0.03, blush: 0.26 },
      skirt: '#c23a52', skirtFlare: 0.34, skirtLen: 1.0, coat: '#f3d98c', coat2: '#f3d98c', trim: '#ffffff', ribbon: '#c23a52', hem: '#a82c44',
      sleeve: 'narrow', bracer: '#f3d98c', bracerTrim: '#ffffff', apron: '#f8f5ec', boots: '#f6f3ea',
    },
    stance: { armL: [-0.1, 0, 0.5], foreL: [-1.5, -1.0, 0], armR: [-0.1, 0, -0.5], foreR: [-1.5, 1.0, 0], spine: [0.02, 0, 0] },
    gait: { stride: 0.84, kick: 0.5 },
  },
  // 비무장 심판: 붉은 철릭에 전립, 손에는 신호기. 목청이 산을 울린다
  judge: {
    spec: {
      hands: { R: 'grip' },
      build: 'm', frame: 'hero', imp: 'M', skin: '#e6b488', hair: '#2a2528', eye: '#3a2a22', hairdo: { back: 'short', bang: 'none', line: 0.6 }, beard: '#2f2a2c', brow: '#231f22',
      coat: '#c8362e', coat2: '#b02c28', coatLen: 0.7, coatFlare: 0.31, pleats: true, trim: '#fbf5e8', hem: '#26305c', sash: '#26305c', sashLen: 0.44, pants: '#f0eadc', boots: '#25242e', bootTop: 0.32, sleeve: 'narrow', bracer: '#25242e', bracerTrim: '#e2b458',
      hat: 'jeonrip', hatColor: '#24232d', hatAccent: '#e23a30',
      bodyK: { sh: 1.05, limb: 1.1, waist: 1.12, hip: 1.04, belly: 0.1 }, dimK: { shoulderW: 1.06, hipW: 1.03 },
      extras(B, ctx) {
        const S = ctx.torso, f = (y) => S.atY(y), L = ctx.L, D = Math.PI / 180, R = ctx.d.headR;
        // 가슴을 엇걸어 맨 푸른 전대와 금단추
        for (const s of [1, -1]) B.band(S, [[(90 + s * 46) * D, f(L.ySh + 0.012)], [(90 + s * 16) * D, f(L.yC + 0.05)], [(90 - s * 14) * D, f(L.yC - 0.05)], [(90 - s * 40) * D, f(L.yW + 0.04)]], 0.036, s > 0 ? '#2f62c0' : '#2a57ac', { lift: 0.013 + (s > 0 ? 0.004 : 0), sub: 5 });
        { const p = S.point(Math.PI / 2, f(L.yC)); B.orb(0.026, '#f0c655', { bone: 'chest', pos: [p.x, p.y - L.yC, p.z + 0.018], scale: [1, 1, 0.5] }, 12, 8); }
        // 전립에 꽂은 꿩 깃 둘
        for (const s of [1, -1]) B.sweep([[0.7, 0.9, -0.3, 0.004], [0.95, 1.5, -0.7, 0.017], [1.0, 2.0, -1.35, 0.015], [0.95, 2.2, -2.1, 0.003]].map(([x, y, z, w], i) => ({ p: [ctx.hc[0] + s * x * R * 0.72, ctx.hc[1] + y * R, ctx.hc[2] + z * R], rx: w, rz: 0.003, col: ['#6a4a30', '#c88a44', '#7a5232', '#e8c88a'][i] })), { seg: 6, bone: 'head', ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
        // 신호기: 붉은 바탕에 푸른 단
        const o = { bone: 'handR' }; B.tube([0, -0.045, -0.3], [0, -0.045, 0.86], 0.011, 0.009, 8, '#7a4a2a', o); B.orb(0.019, '#f0c655', { ...o, pos: [0, -0.045, 0.875] }, 8, 6);
        for (const [a, b, c, t] of [[0.36, 0.845, '#26305c', 0.006], [0.385, 0.82, '#e23a30', 0.009]]) B.sweep([0, 0.25, 0.5, 0.75, 1].map((u) => ({ p: [Math.sin(u * 5) * 0.02 * u, -0.056 - u * (t > 0.007 ? 0.36 : 0.385), (a + b) / 2 - u * 0.05], rx: t, rz: (b - a) / 2 * (1 - u * 0.12), col: c })), { seg: 8, bone: 'handR', ref: [0, 0, 1], capStart: 'flat', capEnd: 'flat' });
        for (const [y, r] of [[-0.24, 0.062]]) B.cyl(r, r, 0.022, 16, '#ffe3a0', { ...o, rot: [0, 0, Math.PI / 2], pos: [Math.sin(2.6) * 0.012, y, 0.575] });
      },
    },
    stance: { spine: [-0.05, 0, 0], head: [0.02, 0, 0], armL: [-0.02, 0, 0.62], foreL: [-1.25, -1.35, 0], armR: [-0.5, 0, -0.3], foreR: [-1.0, 0.1, 0], handR: [-0.3, 0, 0], legL: [0, 0, 0.1], legR: [0, 0, -0.1] },
    gait: { stride: 0.95, kick: 0.6, arm: 0.5 },
  },
  smith: {
    spec: {
      hands: { R: 'grip' },
      build: 'm', frame: 'hero', imp: 'M', skin: '#dea878', hair: '#2a2220', eye: '#4a3020', hairdo: { back: 'short', bang: 'up' }, beard: '#2a2220',
      coat: '#7a5434', coat2: '#5a3e28', coatLen: 0.36, coatFlare: 0.25, trim: null, collar: false, sash: '#2a2420', sashTails: 0,
      pants: '#514639', boots: '#231f1c', bootTop: 0.2, sleeve: 'bare', bracer: '#2a2420', hat: 'headband', hatColor: '#ece6d6',
      bodyK: { sh: 1.04, limb: 1.18, waist: 1.18, hip: 1.08, belly: 0.2 }, dimK: { shoulderW: 1.08, hipW: 1.05 },
      extras(B, ctx) {
        // 가죽 앞치마와 오른손의 망치
        const D = Math.PI / 180, ap = (surf, a, f0, f1, n, c, lift) => { const L = [], Rr = []; for (let i = 0; i < n; i++) { const f = f0 + (f1 - f0) * i / (n - 1); L.push([(90 - a(i / (n - 1))) * D, f]); Rr.push([(90 + a(i / (n - 1))) * D, f]); } B.gore(surf, L, Rr, c, { lift, nu: 8 }); return [L, Rr]; };
        const top = ctx.coat.n - 1, T = ctx.torso, fy = (y) => T.atY(ctx.L.yW + y), [l0, r0] = ap(ctx.coat, (t) => 46 - 6 * t, top, top * 0.12, 7, '#4a3424', 0.016), [l1, r1] = ap(T, (t) => 44 - 12 * t, fy(-0.01), fy(0.26), 7, '#4a3424', 0.012);
        for (const [i, e] of [l0, r0, l1, r1].entries()) B.band(i < 2 ? ctx.coat : T, e, 0.008, '#6b4a30', { lift: i < 2 ? 0.0175 : 0.0135, sub: 1, line: false });
        for (const e of [l1, r1]) { const q = e[e.length - 1], a = q[0] - Math.PI / 2; B.band(T, [q, [Math.PI / 2 + a * 1.15, fy(0.31)], [Math.PI / 2 + a * 1.45, fy(0.36)], [Math.PI / 2 + a * 1.9, fy(0.4)]], 0.014, '#3a281c', { lift: 0.0125, sub: 3, line: false }); }
        B.rod(0.016, 0.016, -0.1, 0.4, 8, '#6b4526', { bone: 'handR', pos: [0, -0.045, 0] });
        B.box(0.085, 0.16, 0.1, '#565c66', { bone: 'handR', pos: [0, -0.045, 0.43] });
        B.box(0.09, 0.03, 0.105, '#3a3f48', { bone: 'handR', pos: [0, -0.045, 0.43] });
      },
    },
    stance: { armR: [0.05, 0, -0.2], foreR: [-0.6, 0, 0], handR: [0.4, 0, 0], armL: [0, 0, 0.5], foreL: [-1.4, -1.1, 0], spine: [0.03, 0, 0], legL: [0, 0, 0.1], legR: [0, 0, -0.1] },
  },
  merchant: {
    spec: {
      build: 'm', imp: 'M', hair: '#33261e', eye: '#5a3a22', hairdo: { back: 'short', bang: 'down' }, face: { smile: 0.03, wrinkle: 0 },
      coat: '#cfa868', coat2: '#b8905a', coatLen: 0.34, coatFlare: 0.24, trim: '#f6f3ea', sash: '#7a5a3a', sashTails: 0,
      pants: '#ece6d6', legWrap: '#dcd4bc', boots: '#c8a45a', sleeve: 'narrow', bracer: '#b8905a', hat: 'paeraengi',
      extras(B, ctx) {
        // 등짐(봇짐)과 어깨끈: 어깨에서 겨드랑이 밑으로 돌아간다
        B.orb(0.2, '#3f66a0', { bone: 'chest', pos: [0, 0.06, -0.27], scale: [1.1, 0.95, 0.85] }, 14, 10);
        B.orb(0.13, '#e0b84e', { bone: 'spine', pos: [0, 0.0, -0.24], scale: [1.25, 0.8, 0.9] }, 12, 8);
        B.orb(0.03, '#f6f3ea', { bone: 'chest', pos: [0, 0.09, -0.44] }, 8, 6);
        const S = ctx.torso, f = (y) => S.atY(ctx.L.yC + y), D = Math.PI / 180;
        for (const sx of [1, -1]) B.band(S, [[66, 0.17], [50, 0.13], [44, 0.07], [38, 0.02], [22, -0.03], [0, -0.055], [-30, -0.06]].map(([a, y]) => [(sx > 0 ? a : 180 - a) * D, f(y)]), 0.026, '#f6f3ea', { lift: 0.0135 });
      },
    },
    stance: { spine: [0.12, 0, 0], head: [-0.08, 0, 0], armL: [-0.2, 0, 0.15], foreL: [-1.3, -0.5, 0], armR: [0, 0, -0.1], foreR: [-0.3, 0, 0] },
  },
  // 이야기꾼: 비뚜름히 쓴 갓, 쪽빛 도포에 귤빛 띠, 활짝 편 부채와 허리춤의 책. 일곱 주막에 꼭 닮은 일곱이 산다
  teller: {
    spec: {
      hands: { R: 'grip' },
      build: 'm', imp: 'C', hair: '#2c2430', hair2: '#5a4a60', eye: '#6a4020', hairdo: { back: 'topknot', bang: 'none', line: 0.6 }, face: { smile: 0.045, blush: 0.26, beard: 'mus', beardCol: '#2c2430' },
      coat: '#2f7f8a', coat2: '#256873', coatLen: 0.86, coatFlare: 0.36, trim: '#f6ecd2', hem: '#f6ecd2', sash: '#f08a3c', sashLen: 0.52, sleeve: 'wide', cuff: '#f6ecd2', hat: 'gat', hatAccent: '#f08a3c', boots: '#2a2630', pants: '#e8e2d2',
      extras(B) {
        // 활짝 편 부채: 살 아홉과 두 빛깔 종이, 붉은 술
        const at = (a, r) => [Math.sin(a) * r, -0.045 + Math.cos(a) * r, 0.012], N = 9;
        for (let i = 0; i < N; i++) { const a = -0.98 + i * 0.245, b = a + 0.245, o = { bone: 'handR' }; B.tube([0, -0.05, 0.012], at(a, 0.255), 0.0045, 0.0035, 5, '#5a3a24', o); if (i === N - 1) break; const m = (a + b) / 2; for (const [r0, r1, c] of [[0.11, 0.19, i % 2 ? '#fbf3e0' : '#f3e6c8'], [0.19, 0.245, i % 2 ? '#f08a3c' : '#e2703a']]) { const r = (r0 + r1) / 2, q = at(m, r); B.box(2 * r * Math.sin(0.1225) * 1.04, r1 - r0, 0.005, c, { bone: 'handR', pos: [q[0], q[1], 0.012 + (i % 2) * 0.004], rot: [0, 0, -m] }); } }
        B.cone(0.014, 0.08, 7, '#d8402f', { bone: 'handR', pos: [0, -0.115, 0.012] });
        // 허리띠에 꽂은 이야기책 둘
        for (const [x, c, r] of [[0.1, '#c8a060', 0.18], [0.145, '#8a4a5a', -0.05]]) { B.box(0.085, 0.13, 0.022, c, { bone: 'hips', pos: [x, 0.09, 0.145], rot: [-0.12, 0.35, r] }); B.box(0.079, 0.124, 0.026, '#fbf3e0', { bone: 'hips', pos: [x + 0.004, 0.09, 0.145], rot: [-0.12, 0.35, r] }); }
      },
    },
    stance: { spine: [0.02, 0.06, 0], head: [-0.05, 0.1, 0.09], armR: [-0.72, 0.1, -0.34], foreR: [-1.55, 0.4, 0], handR: [0.1, 0, 0.1], armL: [-0.28, 0, 0.32], foreL: [-1.0, -0.6, 0] },
    gait: { stride: 0.84, kick: 0.5 },
  },
  trader: {
    spec: {
      build: 'm', imp: 'M', hair: '#2a2424', eye: '#4a3020', hairdo: { back: 'topknot', bang: 'none', line: 0.6 }, skull: { cheek: 0.06, jaw: 0.08, chin: -0.05 },
      coat: '#7a3a92', coat2: '#642c7c', coatLen: 0.76, coatFlare: 0.34, trim: '#e8c35a', hem: '#e8c35a', sash: '#e8c35a', sashLen: 0.3,
      sleeve: 'wide', cuff: '#e8c35a', hat: 'gat', hatAccent: '#e8c35a', boots: '#1e1e26', pants: '#e8e2d2',
      bodyK: { belly: 0.9, sh: 1.04, waist: 1.42, hip: 1.26, limb: 1.22 }, dimK: { shoulderW: 1.05, hipW: 1.08 }, face: { smile: 0.026, blush: 0.2, beard: 'mus', beardCol: '#2a2424' },
      extras(B) {
        B.orb(0.05, '#d8402f', { bone: 'hips', pos: [0.17, 0.0, 0.12], scale: [0.9, 1.15, 0.7] }, 10, 8);   // 돈주머니
        B.cyl(0.02, 0.03, 0.02, 8, '#e8c35a', { bone: 'hips', pos: [0.17, 0.06, 0.12] });
      },
    },
    stance: { armL: [-0.28, 0, 0.28], foreL: [-1.25, -0.9, 0], armR: [-0.28, 0, -0.28], foreR: [-1.25, 0.9, 0], spine: [-0.04, 0, 0] },
    gait: { stride: 0.86, kick: 0.5 },
  },
  villager_f: {
    spec: {
      build: 'f', hair: '#3a2a22', hair2: '#5a4032', eye: '#6a4a2a', imp: 'A', hairdo: { back: 'braid', bang: 'see' },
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
      build: 'f', hair: '#1e1a22', hair2: '#4a3a52', eye: '#8a3a6a', imp: 'C', hairdo: { back: 'long', bang: 'blunt' },
      skirt: '#c8283a', skirtFlare: 0.36, skirtLen: 1.0, coat: '#fbf8f2', coat2: '#f0eae0', coatLen: 0.5, coatFlare: 0.28, trim: '#e8c35a', ribbon: '#3a6ad0', hem: '#e8c35a', sash: '#3a6ad0', sashLen: 0.5,
      sleeve: 'wide', cuff: '#e8c35a', boots: '#f6f3ea', face: { deco: 5 },
      extras(B) {
        // 오른손의 방울 다발
        B.cyl(0.011, 0.011, 0.24, 6, '#8a2a20', { bone: 'handR', pos: [0, 0.03, 0.03] });
        for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; B.orb(0.021, '#ffd76a', { bone: 'handR', pos: [Math.sin(a) * 0.045, 0.16 + (i % 2) * 0.03, 0.03 + Math.cos(a) * 0.045] }, 8, 6); }
        for (const [i, col] of [[-1, '#e8503a'], [0, '#3a6ad0'], [1, '#f6d040']]) B.box(0.022, 0.3, 0.006, col, { bone: 'handR', pos: [i * 0.024, -0.17, 0.05] });
        // 머리의 금빛 관 장식
        for (const [x, h] of [[-0.05, 0.05], [0, 0.08], [0.05, 0.05]]) B.cone(0.018, h, 5, '#ffd76a', { bone: 'head', pos: [x, (x ? 0.262 : 0.274) + h / 2, 0.076] });
      },
    },
    stance: { armR: [-0.4, 0, -0.25], foreR: [-1.35, 0.3, 0], handR: [-0.1, 0, 0], armL: [-0.1, 0, 0.22], foreL: [-1.15, -0.7, 0], spine: [-0.02, 0, 0] },
    gait: { stride: 0.84, kick: 0.5 },
  },
  // 피리장이: 바람에 날리는 긴 머리와 물빛 장옷. 대나무 피리를 비껴 문다
  piper: {
    spec: {
      hands: { R: 'grip', L: 'grip' },
      build: 'f', imp: 'C', hair: '#4a5570', hair2: '#8ea2c0', eye: '#3f8a9a', hairdo: { back: 'long', bang: 'see' }, face: { smile: 0.012, blush: 0.16 },
      skirt: '#e9eef0', skirtFlare: 0.34, skirtLen: 1.0, coat: '#7fb6bc', coat2: '#a9d0d0', coatLen: 0.62, coatFlare: 0.32, trim: '#fbfaf2', ribbon: '#d8b45a', hem: '#c9d8da', sash: '#3f6f86', sashLen: 0.56,
      sleeve: 'wide', cuff: '#fbfaf2', boots: '#f6f3ea',
      extras(B, ctx) {
        // 귀 뒤에 꽂은 억새 이삭과 매 깃
        const R = ctx.d.headR, hc = ctx.hc; for (let i = 0; i < 5; i++) B.tube([hc[0] + R * 0.94, hc[1] + R * 0.35, hc[2] - R * 0.1], [hc[0] + R * (1.25 + i * 0.05), hc[1] + R * (1.35 - i * 0.12), hc[2] - R * (0.35 + i * 0.12)], 0.0035, 0.009, 5, i % 2 ? '#fff6e0' : '#f0dcb0', { bone: 'head' });
        B.box(0.02, 0.1, 0.004, '#8a5f3c', { bone: 'head', pos: [hc[0] + R * 1.06, hc[1] + R * 0.75, hc[2] - R * 0.42], rot: [-0.35, 0.5, -0.35] });
        // 비껴 문 대나무 피리: 마디 셋, 붉은 술
        const y = hc[1] - R * 0.52, z = hc[2] + R * 1.12, X = (t) => [hc[0] - 0.05 - t * 0.5, y - t * 0.03, z - t * 0.04]; B.tube([hc[0] + 0.05, y, z], X(1), 0.0125, 0.0115, 9, '#c8b46a', { bone: 'head', color2: '#e2d28e' });
        for (const t of [-0.12, 0.28, 0.62, 0.97]) B.tube(X(t), X(t + 0.022), 0.0145, 0.0145, 9, '#8a7a3c', { bone: 'head' }); for (let i = 0; i < 6; i++) { const q = X(0.34 + i * 0.085); B.orb(0.005, '#3a3020', { bone: 'head', pos: [q[0], q[1] + 0.0115, q[2]] }, 6, 4); }
        const e = X(0.99); B.tube(e, [e[0], e[1] - 0.07, e[2]], 0.003, 0.003, 5, '#d8483a', { bone: 'head' }); B.cone(0.014, 0.075, 7, '#d8483a', { bone: 'head', pos: [e[0], e[1] - 0.1, e[2]] });
      },
    },
    stance: { spine: [0.02, 0.1, 0], head: [0.04, -0.12, 0.04], armR: [-1.07, -1.19, 0.04], foreR: [-1.7, -0.17, 0], handR: [-0.38, 0.41, -0.07], armL: [-1.26, -1.15, -0.09], foreL: [-1.24, -0.08, 0], handL: [-0.35, 0.49, -0.05] },
    gait: { stride: 0.84, kick: 0.5 },
  },
  // 꼬마: 색동저고리에 댕기
  child: {
    scale: 0.7,
    spec: {
      build: 'f', imp: 'A', hair: '#2e2428', hair2: '#5a4448', eye: '#5a3a2a', hairdo: { back: 'twin', bang: 'blunt' }, face: { smile: 0.035, blush: 0.4 }, dimK: { headR: 1.26, legLen: 0.9 },
      skirt: '#d8483a', skirtFlare: 0.4, skirtLen: 0.82, coat: '#ffe08a', coat2: '#ffe9ac', trim: '#ffffff', ribbon: '#d8483a', hem: '#a82c34', sleeve: 'striped', stripes: ['#e2432e', '#ffffff', '#3f7fdc', '#ffd23e', '#4fae5c', '#ff8fae'], cuff: '#ffffff', boots: '#f6f3ea',
    },
    stance: { armL: [-0.1, 0, 0.18], foreL: [-0.35, 0, 0], armR: [-0.1, 0, -0.18], foreR: [-0.35, 0, 0] },
    gait: { stride: 0.8, kick: 0.7 },
  },
  // 두꺼비를 돌보는 아이: 연잎 모자에 풀빛 저고리, 짚 도롱이, 허리에는 밥 바가지
  toadkid: {
    scale: 0.72,
    spec: {
      build: 'f', imp: 'F', hair: '#4a3024', hair2: '#8a5a3c', eye: '#4a7a3a', hairdo: { back: 'twin', bang: 'blunt' }, face: { smile: 0.045, blush: 0.5 }, dimK: { headR: 1.25, legLen: 0.9 },
      coat: '#9fce6a', coat2: '#7fb552', coatLen: 0.26, coatFlare: 0.24, trim: '#fff6e0', sash: '#e8764a', sashLen: 0.3, ribbon: '#e8764a', hem: '#5f9440', pants: '#f0dfb8', legWrap: '#d8bd86', boots: '#c8a45a', sleeve: 'tight', cuff: '#fff6e0',
      extras(B, ctx) {
        // 연잎 모자: 물결치는 잎과 도톰한 잎맥, 말린 줄기
        const R = ctx.d.headR, hc = ctx.hc, H = (x, y, z) => [hc[0] + x * R, hc[1] + y * R, hc[2] + z * R], o = { bone: 'head' };
        for (const up of [1, 0]) {
          const P = [], K = [], I = [], N = 54, M = 9, c = new THREE.Color(), c2 = new THREE.Color();
          for (let i = 0; i <= M; i++) for (let k = 0; k <= N; k++) { const u = i / M, a = (k / N) * PI * 2, wave = Math.sin(a * 7 + 0.5) * u * u * u, r = u * (1.66 + 0.1 * Math.sin(a * 7 + 0.5) + 0.08 * Math.sin(a * 3)), y = 1.34 - 0.62 * Math.pow(u, 1.75) + 0.12 * wave - (up ? 0 : 0.07), q = H(Math.sin(a) * r, y, Math.cos(a) * r - 0.08); P.push(...q); const vein = Math.abs(((k / N) * 9) % 1 - 0.5) > 0.44; c.set(up ? '#8fd268' : '#4f9446'); c2.set(up ? '#5aa948' : '#6cb458'); c.lerp(c2, u); if (vein && u > 0.08) c.set(up ? '#c8f09a' : '#8fd06a'); if (i === M) c.set('#d8f4a8'); K.push(c.r, c.g, c.b); }
          for (let i = 0; i < M; i++) for (let k = 0; k < N; k++) { const q = i * (N + 1) + k, w = q + N + 1; if (up) I.push(q, w, q + 1, q + 1, w, w + 1); else I.push(q, q + 1, w, q + 1, w + 1, w); }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); B.add(g, null, o);
        }
        B.tube(H(0, 1.36, -0.06), H(0.1, 1.72, -0.12), 0.07 * R, 0.055 * R, 7, '#4a8a3e', o); B.tube(H(0.1, 1.72, -0.12), H(0.36, 1.84, -0.06), 0.055 * R, 0.045 * R, 7, '#5a9a48', o);
        // 모자에 앉은 청개구리
        { const p = H(-0.62, 1.22, 0.62), a = (x, y, z) => [p[0] + x * R, p[1] + y * R, p[2] + z * R]; B.orb(0.2 * R, '#b8e85a', { ...o, pos: a(0, 0.08, 0), scale: [1, 0.72, 1.15] }, 12, 8); for (const s of [1, -1]) { B.orb(0.075 * R, '#b8e85a', { ...o, pos: a(s * 0.1, 0.23, 0.1) }, 9, 6); B.orb(0.04 * R, '#2a2420', { ...o, pos: a(s * 0.11, 0.24, 0.155) }, 7, 5); B.orb(0.08 * R, '#9ad048', { ...o, pos: a(s * 0.18, 0.0, -0.02), scale: [0.6, 0.5, 1.4] }, 8, 5); } }
        // 허리춤의 밥 바가지와 주걱
        B.orb(0.07, '#e0b25e', { bone: 'hips', pos: [-0.16, -0.03, 0.08], scale: [1, 0.8, 0.6] }, 12, 8); B.orb(0.052, '#fffdf4', { bone: 'hips', pos: [-0.165, -0.012, 0.115], scale: [1, 0.62, 0.42] }, 10, 7); B.box(0.014, 0.15, 0.01, '#a8703a', { bone: 'hips', pos: [0.17, -0.05, 0.04], rot: [0, 0, 0.3] }); B.orb(0.03, '#b88044', { bone: 'hips', pos: [0.193, -0.128, 0.04], scale: [1, 1.2, 0.3] }, 9, 6);
      },
    },
    stance: { armL: [-0.35, 0, 0.3], foreL: [-1.2, -0.5, 0], armR: [-0.4, 0, -0.3], foreR: [-1.3, 0.5, 0], head: [0.04, 0, 0.06] },
    gait: { stride: 0.82, kick: 0.7 },
  },
  // 까치 치는 아이: 까치 깃처럼 검고 흰 때때옷에 푸른 띠, 어깨에 앉은 까치
  magpie_kid: {
    scale: 0.74,
    spec: {
      build: 'f', imp: 'M', hair: '#23202c', hair2: '#46507c', eye: '#2f4a8a', hairdo: { back: 'twin', bang: 'blunt' }, face: { smile: 0.04, blush: 0.4 }, dimK: { headR: 1.24, legLen: 0.9 },
      coat: '#f7f4ec', coat2: '#e6e2d6', coatLen: 0.24, coatFlare: 0.22, trim: '#2a2e44', sash: '#3a68c4', sashLen: 0.34, ribbon: '#3a68c4', hem: '#2a2e44',
      pants: '#2f344e', legWrap: '#f4efe2', boots: '#c8a45a', sleeve: 'striped', stripes: ['#262a40', '#f7f4ec', '#3a68c4', '#f7f4ec', '#262a40', '#f7f4ec'], cuff: '#262a40',
      extras(B) {
        // 어깨의 까치, 허리의 모이 주머니
        const at = (x, y, z) => ({ bone: 'chest', pos: [0.135 + x, 0.17 + y, 0.0 + z] });
        B.orb(0.05, '#1f2433', { ...at(0, 0.05, 0), scale: [0.85, 0.95, 1.4] }, 10, 7); B.orb(0.043, '#ffffff', { ...at(0, 0.036, 0.018), scale: [0.92, 0.9, 1.15] }, 9, 6); B.orb(0.034, '#1f2433', at(0, 0.108, 0.058), 9, 7);
        B.cone(0.011, 0.045, 5, '#2a2c34', { ...at(0, 0.104, 0.105), rot: [PI / 2, 0, 0] }); B.box(0.022, 0.007, 0.17, '#2f56a0', { ...at(0, 0.05, -0.14), rot: [0.3, 0, 0] });
        for (const s of [1, -1]) { B.orb(0.04, '#2f56a0', { ...at(s * 0.036, 0.055, -0.025), scale: [0.3, 0.6, 1.4] }, 8, 5); B.orb(0.0055, '#ffffff', at(s * 0.028, 0.116, 0.072), 6, 5); }
        B.orb(0.06, '#c4523a', { bone: 'hips', pos: [-0.15, -0.05, 0.07], scale: [0.9, 1.05, 0.7] }, 10, 8); B.cyl(0.026, 0.034, 0.02, 8, '#f2c650', { bone: 'hips', pos: [-0.15, 0.012, 0.07] });
      },
    },
    stance: { armL: [-0.35, 0, 0.62], foreL: [-1.3, -0.4, 0], armR: [-0.1, 0, -0.16], foreR: [-0.5, 0, 0], head: [0, 0.12, -0.05] },
    gait: { stride: 0.82, kick: 0.7 },
  },
  // 떡장수: 고개를 넘는 아주머니. 머리에 인 떡함지와 흰 머릿수건
  tteok: {
    spec: {
      build: 'f', imp: 'E', skin: '#f0c49c', hair: '#4a3a38', hair2: '#75605a', eye: '#5a3a2a', hat: 'kerchief', hatFlat: 1, hairdo: { back: 'bun', bang: 'curtain' }, face: { smile: 0.03, blush: 0.3 }, bodyK: { waist: 1.1, bust: 1.04 },
      skirt: '#8a4a5a', skirtFlare: 0.35, skirtLen: 0.96, coat: '#f3e4c4', coat2: '#f3e4c4', trim: '#a8485a', ribbon: '#a8485a', hem: '#6a3446', sleeve: 'narrow', bracer: '#f3e4c4', bracerTrim: '#a8485a', apron: '#fbf5e6', boots: '#f6f3ea',
      extras(B, ctx) {
        // 머릿수건, 똬리, 떡이 수북한 함지
        const y = 0.268, h = (x, yy, z) => ({ bone: 'head', pos: [x, y + yy, z - 0.012] });
        B.add(new THREE.TorusGeometry(0.052, 0.02, 7, 18), '#d8b468', { ...h(0, -0.008, 0), rot: [PI / 2, 0, 0] });
        B.lathe([[0.001, 0.0], [0.12, 0.0], [0.185, 0.055], [0.192, 0.062], [0.18, 0.066], [0.12, 0.022], [0.001, 0.022]], 20, '#7a4e30', { ...h(0, 0.01, 0), color2: '#b98350' });
        for (let i = 0; i < 17; i++) { const a = i * 2.399, r = Math.sqrt(i / 17) * 0.135; B.orb(0.036, ['#ffffff', '#d8604a', '#d5e4ae'][i % 3], { ...h(Math.cos(a) * r, 0.075 + (1 - i / 17) * 0.035, Math.sin(a) * r), scale: [1.2, 0.75, 0.95], rot: [0, a, 0] }, 9, 6); }
      },
    },
    stance: { armL: [-1.9, 0, 0.95], foreL: [-1.75, -0.5, 0], armR: [-0.12, 0, -0.2], foreR: [-0.9, 0.5, 0], spine: [-0.03, 0, 0], head: [0, 0, 0] },
    gait: { stride: 0.8, kick: 0.45 },
  },
  // 새끼 꼬는 노인: 어깨에 둘러멘 굵은 새끼줄, 허리의 짚단
  ropeman: {
    spec: {
      hands: { R: 'grip' },
      build: 'm', imp: 'E', skin: '#cf9a70', hair: '#e8e4dc', hair2: '#ffffff', eye: '#4a4238', hairdo: { back: 'topknot', bang: 'none', line: 0.6 }, beard: '#f0ece4', brow: '#e0dace',
      coat: '#a8855a', coat2: '#8a6a44', coatLen: 0.32, coatFlare: 0.24, trim: '#efe4cc', sash: '#e2c272', sashTails: 1, sashLen: 0.3,
      pants: '#e6dcc4', legWrap: '#efe8d8', boots: '#c8a45a', sleeve: 'bare', bracer: '#efe4cc', hat: 'headband', hatColor: '#e2c272',
      extras(B) {
        for (const k of [0, 1, 2]) B.add(new THREE.TorusGeometry(0.2 + k * 0.012, 0.021, 7, 30), k % 2 ? '#c8a552' : '#ecd490', { bone: 'chest', rot: [0.1 + k * 0.05, 0.22, 0.62 + k * 0.05], pos: [0.02 + k * 0.012, 0.0 - k * 0.02, 0], scale: [1, 1.18, 0.86] });
        for (let i = 0; i < 13; i++) B.rod(0.006, 0.003, -0.13, 0.17, 5, i % 2 ? '#e6ca78' : '#c8a552', { bone: 'hips', pos: [0.16 + (i % 4) * 0.012, -0.02, -0.05 + (i % 5) * 0.016], rot: [PI / 2 + (i % 3 - 1) * 0.12, 0, (i % 4 - 1.5) * 0.09] });
        B.rod(0.018, 0.018, -0.12, 0.62, 8, '#ecd490', { bone: 'handR', pos: [0, -0.045, 0] }); for (let i = 0; i < 6; i++) B.tube([0, -0.045, 0.6], [Math.cos(i) * 0.05, -0.045 + Math.sin(i) * 0.05, 0.78 + (i % 3) * 0.03], 0.007, 0.002, 4, i % 2 ? '#e6ca78' : '#c8a552', { bone: 'handR' });
      },
    },
    stance: { spine: [0.2, 0, 0], head: [-0.16, 0, 0], armL: [-0.75, -0.1, 0.24], foreL: [-1.15, -0.55, 0], armR: [-0.75, 0.1, -0.24], foreR: [-1.15, 0.55, 0], legL: [0, 0, 0.08], legR: [0, 0, -0.08] },
    gait: { stride: 0.7, kick: 0.35 },
  },
  // 침선장: 머리를 쪽 찌고 앞치마를 두른 옷 짓는 사람. 소매에 바늘겨레, 허리에 가위와 자
  tailor: {
    spec: {
      build: 'f', hair: '#2e2430', hair2: '#54405a', eye: '#4a6a8a', hairdo: { back: 'bun', bang: 'comma' }, pin: '#8fd0c0',
      skirt: '#5a4a9a', skirtFlare: 0.33, skirtLen: 1.0, coat: '#ffe6ea', coat2: '#ffe6ea', trim: '#e0527a', ribbon: '#e0527a', hem: '#e8c35a',
      sleeve: 'narrow', bracer: '#8fd0c0', bracerTrim: '#ffffff', apron: '#fdf6e6', boots: '#f6f3ea', face: { blush: 0.3 },
      extras(B) {
        // 손목의 바늘겨레, 허리에 늘어뜨린 실패와 가위, 어깨에 걸친 줄자
        B.orb(0.034, '#e0527a', { bone: 'foreL', pos: [0.03, -0.16, 0.01], scale: [0.8, 1, 1] }, 10, 7);
        for (const [y, z, c] of [[0.012, 0.012, '#ffd76a'], [-0.006, -0.012, '#5ab4f0'], [0.0, 0.02, '#ffffff']]) { B.tube([0.05, -0.16 + y, 0.01 + z], [0.088, -0.15 + y * 2, 0.01 + z * 1.6], 0.002, 0.002, 4, '#c3cad4', { bone: 'foreL' }); B.orb(0.006, c, { bone: 'foreL', pos: [0.09, -0.15 + y * 2, 0.01 + z * 1.6] }, 6, 5); }
        for (const [x, y, c] of [[-0.15, -0.02, '#d8402f'], [-0.11, -0.05, '#3f7fdc']]) { B.cyl(0.02, 0.02, 0.05, 10, c, { bone: 'hips', pos: [x, y, 0.185] }); for (const d of [-0.027, 0.027]) B.cyl(0.025, 0.025, 0.008, 10, '#b98a4e', { bone: 'hips', pos: [x, y + d, 0.185] }); }
        for (const sx of [1, -1]) { B.beam([0.13 + sx * 0.012, -0.02, 0.19], [0.13 - sx * 0.012, -0.12, 0.22], 0.009, 0.004, '#aeb8c6', { bone: 'hips' }); B.add(new THREE.TorusGeometry(0.014, 0.005, 6, 12), '#4a4a58', { bone: 'hips', pos: [0.13 + sx * 0.016, 0.0, 0.186] }); }
        B.add(new THREE.TorusGeometry(0.1, 0.008, 5, 22, Math.PI * 1.25), '#f7cf4a', { bone: 'chest', rot: [Math.PI / 2 - 0.25, 0, -Math.PI * 1.12], pos: [0, 0.142, -0.005], scale: [1.05, 1, 0.9] });
      },
    },
    stance: { armL: [-0.3, 0, 0.3], foreL: [-1.35, -0.85, 0], armR: [-0.3, 0, -0.3], foreR: [-1.3, 0.9, 0], spine: [0.02, 0, 0] },
    gait: { stride: 0.84, kick: 0.5 },
  },
  // 마방지기: 짚모자에 걷어붙인 소매, 허리에 솔과 고삐 줄, 앞치마에 홍당무
  groom: {
    spec: {
      build: 'm', imp: 'A', skin: '#dda274', hair: '#4a3222', eye: '#4a3020', hairdo: { back: 'short', bang: 'down' }, face: { deco: 4 },
      coat: '#c98a4a', coat2: '#a86c34', coatLen: 0.26, coatFlare: 0.22, trim: '#f0e2c0', sash: '#5a3a26', sashTails: 0,
      pants: '#7a6a54', legWrap: '#d8c8a4', boots: '#4a3424', sleeve: 'bare', bracer: '#f0e2c0', hat: 'straw',
      extras(B) {
        B.box(0.21, 0.24, 0.02, '#e8dcc0', { bone: 'hips', pos: [0, -0.1, 0.165], rot: [-0.12, 0, 0] });
        for (const [x, r] of [[-0.035, 0.2], [0.02, -0.12], [0.055, 0.28]]) { B.cone(0.018, 0.12, 7, '#f08a34', { bone: 'hips', pos: [x, -0.05, 0.19], rot: [PI, 0, r] }); B.orb(0.018, '#5aa84a', { bone: 'hips', pos: [x + r * 0.05, 0.018, 0.19], scale: [0.8, 1.5, 0.8] }, 6, 5); }
        // 어깨에 둘러멘 고삐 줄과 허리의 말빗
        B.add(new THREE.TorusGeometry(0.19, 0.014, 6, 24), '#6a3f28', { bone: 'chest', rot: [0.12, 0.25, 0.6], pos: [0.02, 0.06, 0.0], scale: [1, 1.15, 0.86] });
        B.box(0.05, 0.1, 0.04, '#8a5c34', { bone: 'hips', pos: [0.19, -0.06, 0.05] }); B.box(0.018, 0.09, 0.036, '#f0e2c0', { bone: 'hips', pos: [0.222, -0.06, 0.05] });
      },
    },
    stance: { armL: [-0.1, 0, 0.42], foreL: [-1.55, -0.55, 0], armR: [0.05, 0, -0.14], foreR: [-0.35, 0, 0], spine: [0.02, 0, 0] },
  },
  // 묘한 할미: 눈처럼 흰 쪽머리에 붉은 댕기, 밤빛 장옷. 큰 붓을 지팡이 삼고 허리에 먹통과 부적 다발. 웃는 눈매가 어딘가 여우 같다
  granny: {
    spec: {
      hands: { R: 'grip' },
      build: 'f', frame: 'slim', imp: 'E', skin: '#ecc4a0', hair: '#dcd8e2', hair2: '#f6f4fa', eye: '#e0a02e', hairdo: { back: 'bun', bang: 'none', line: 0.6 }, pin: '#d8453a', brow: '#b9b2c0',
      face: { smile: 0.045, blush: 0.3, tilt: 0.05, browW: 0.05, browArch: 0.06, nose: 1.05, lip: '#c4574a', lipA: 0.7, mouthW: 0.25 }, bodyK: { waist: 1.12, bust: 0.9 },
      skirt: '#3d2f5c', skirtFlare: 0.34, skirtLen: 1.0, coat: '#4c3f78', coat2: '#383060', coatLen: 0.5, coatFlare: 0.27, trim: '#f3e9d6', ribbon: '#d8453a', hem: '#c9a6ff', sash: '#d8453a', sashLen: 0.42,
      sleeve: 'wide', cuff: '#f3e9d6', boots: '#f6f3ea',
      extras(B) {
        const H = (x, y, z, o = {}) => ({ bone: 'hips', pos: [x, y, z], ...o }), F = (o = {}) => ({ bone: 'handR', ...o });
        // 지팡이만 한 붓: 대나무 자루, 붉은 매듭, 먹을 머금은 붓털
        B.rod(0.015, 0.017, -0.5, 0.42, 9, '#c9a25a', F({ pos: [0, -0.045, 0] })); for (const z of [-0.3, -0.06, 0.2]) B.rod(0.019, 0.019, z, z + 0.012, 9, '#9a7434', F({ pos: [0, -0.045, 0] }));
        B.rod(0.03, 0.024, 0.41, 0.48, 10, '#7a4a2a', F({ pos: [0, -0.045, 0] })); B.rod(0.034, 0.046, 0.47, 0.56, 12, '#f6f0e2', F({ pos: [0, -0.045, 0] })); B.rod(0.046, 0.004, 0.56, 0.72, 12, '#2c2838', F({ pos: [0, -0.045, 0] }));
        B.orb(0.026, '#d8453a', F({ pos: [0, -0.045, -0.5] }), 10, 8);
        for (const s of [1, -1]) B.tube([s * 0.01, -0.06, 0.4], [s * 0.035, -0.16, 0.37], 0.006, 0.01, 5, '#d8453a', F());
        // 허리: 먹통, 부적 다발, 조롱박
        B.cyl(0.034, 0.038, 0.055, 12, '#2c2838', H(-0.17, -0.03, 0.09)); B.cyl(0.027, 0.027, 0.01, 12, '#6a5a94', H(-0.17, 0.001, 0.09));
        for (let i = 0; i < 3; i++) { B.box(0.05, 0.13, 0.004, i % 2 ? '#f7e2a4' : '#ffefc0', H(0.1 + i * 0.028, -0.09 - i * 0.008, 0.166 - i * 0.012, { rot: [-0.16, 0.24 + i * 0.12, 0.08 - i * 0.09] })); B.box(0.02, 0.05, 0.005, '#d8453a', H(0.1 + i * 0.028, -0.085 - i * 0.008, 0.1695 - i * 0.012, { rot: [-0.16, 0.24 + i * 0.12, 0.5 - i * 0.5] })); }
        B.orb(0.042, '#d59a4c', H(-0.2, -0.13, 0.02, { scale: [1, 1.05, 1] }), 12, 9); B.orb(0.027, '#e0ab60', H(-0.2, -0.075, 0.02), 10, 8); B.cyl(0.008, 0.01, 0.022, 7, '#8a5a30', H(-0.2, -0.042, 0.02));
        // 머리 뒤의 붉은 댕기와 여우 꼬리털 장식, 구슬
        const hd = (x, y, z, o = {}) => ({ bone: 'head', pos: [x, y, z], ...o });
        for (const s of [1, -1]) B.orb(0.03, '#d8453a', hd(s * 0.035, 0.125, -0.158, { scale: [1.25, 0.7, 0.5], rot: [0, 0, s * 0.4] }), 9, 7);
        B.tube([0.0, 0.12, -0.165], [0.03, -0.02, -0.19], 0.013, 0.02, 6, '#d8453a', { bone: 'head' });
        B.orb(0.034, '#f2a65a', hd(0.085, 0.135, -0.11, { scale: [0.75, 1.7, 0.75], rot: [0.3, 0, -0.75] }), 10, 8); B.orb(0.02, '#fff6e6', hd(0.117, 0.172, -0.12, { scale: [0.8, 1.4, 0.8], rot: [0.3, 0, -0.75] }), 8, 6);
        for (let i = 0; i < 9; i++) { const a = -1.15 + i * 0.29; B.orb(0.013, i === 4 ? '#e0a02e' : '#b8f0e2', { bone: 'chest', pos: [Math.sin(a) * 0.088, 0.112 - Math.cos(a) * 0.052, 0.098 + Math.cos(a) * 0.022] }, 7, 5); }
      },
    },
    stance: { spine: [0.36, 0, 0], head: [-0.27, 0.06, 0.05], armL: [-0.25, 0, 0.34], foreL: [-1.5, -0.95, 0], armR: [-0.62, 0, -0.2], foreR: [-0.85, 0, 0], handR: [0.1, 0, 0] },
    gait: { stride: 0.66, kick: 0.34 },
  },
  // 먹구름 영감: 병풍을 그린 화공. 상투에 꽂은 붓, 먹에 담갔던 수염 끝, 물감 종지를 단 허리띠, 등에 멘 두루마리, 먹물 튄 옷
  painter: {
    spec: {
      hands: { R: 'grip' },
      build: 'm', imp: 'E', skin: '#efc39e', hair: '#d9d6de', hair2: '#f4f2f8', eye: '#3a4a5a', hairdo: { back: 'topknot', bang: 'none', line: 0.58 }, beard: 'long', beardColor: '#f1eff6', brow: '#bdb8c8',
      face: { smile: 0.05, blush: 0.24, browW: 0.06, browArch: 0.07, nose: 1.08 },
      coat: '#e9dcc0', coat2: '#d3c29c', coatLen: 0.72, coatFlare: 0.3, trim: '#3f5a78', hem: '#8a7c62', sash: '#b8402e', sashLen: 0.4, sleeve: 'wide', cuff: '#3f5a78', boots: '#4a3a30', pants: '#8f8a7c',
      bodyK: { sh: 0.95, limb: 0.92, waist: 1.08 },
      extras(B) {
        const H = (x, y, z, o = {}) => ({ bone: 'hips', pos: [x, y, z], ...o }), D = (x, y, z, o = {}) => ({ bone: 'head', pos: [x, y, z], ...o }), C = (x, y, z, o = {}) => ({ bone: 'chest', pos: [x, y, z], ...o }), F = (o = {}) => ({ bone: 'handR', ...o });
        // 손에 든 붓
        B.rod(0.009, 0.01, -0.1, 0.22, 9, '#c9a25a', F({ pos: [0, -0.045, 0] })); B.rod(0.018, 0.02, 0.21, 0.25, 10, '#7a4a2a', F({ pos: [0, -0.045, 0] })); B.rod(0.021, 0.024, 0.25, 0.3, 10, '#f4ecda', F({ pos: [0, -0.045, 0] })); B.rod(0.024, 0.002, 0.3, 0.4, 10, '#1f2430', F({ pos: [0, -0.045, 0] }));
        // 상투에 비스듬히 꽂은 붓 두 자루
        for (const [r, x, c] of [[0.95, 0.01, '#b8402e'], [-0.75, -0.015, '#c9a25a']]) { const s = Math.sin(r), k = Math.cos(r); B.tube([x - s * 0.15, 0.215 - k * 0.02, -0.05], [x + s * 0.15, 0.215 + k * 0.1, -0.05], 0.007, 0.007, 7, c, { bone: 'head' }); B.tube([x + s * 0.15, 0.215 + k * 0.1, -0.05], [x + s * 0.21, 0.215 + k * 0.14, -0.05], 0.015, 0.003, 8, '#1f2430', { bone: 'head' }); }
        // 먹에 담갔던 수염 끝, 볼과 코의 먹 자국
        B.orb(0.026, '#2a3040', D(0, -0.205, 0.105, { scale: [0.8, 1.35, 0.6] }), 10, 8);
        // 옷에 튄 먹과 물감
        for (const [x, y, z, r, c] of [[0.07, 0.05, 0.128, 0.018, '#2a3040'], [-0.05, 0.0, 0.132, 0.012, '#3f6a9a'], [0.02, -0.06, 0.13, 0.015, '#b8402e'], [-0.09, 0.08, 0.112, 0.013, '#2a3040']]) B.orb(r, c, C(x, y, z, { scale: [1, 1.2, 0.3] }), 8, 6);
        for (const [a, y, r, c] of [[0.35, -0.26, 0.026, '#2a3040'], [-0.5, -0.33, 0.02, '#3f6a9a'], [0.9, -0.2, 0.018, '#2a3040'], [-0.15, -0.4, 0.022, '#c8923a'], [-1.1, -0.27, 0.02, '#2a3040']]) B.orb(r, c, H(Math.sin(a) * (0.17 + -y * 0.2), y, Math.cos(a) * (0.15 + -y * 0.2), { scale: [1, 1.3, 0.35], rot: [-0.2, a, 0] }), 8, 6);
        // 허리띠의 물감 종지 셋과 먹통
        for (const [a, c] of [[0.55, '#c8362c'], [0.95, '#3f7ab0'], [1.35, '#e0a83a']]) { const x = Math.sin(a) * 0.178, z = Math.cos(a) * 0.16; B.cyl(0.028, 0.02, 0.034, 11, '#f3ede0', H(x, -0.04, z)); B.cyl(0.023, 0.023, 0.006, 11, c, H(x, -0.021, z)); }
        B.cyl(0.03, 0.036, 0.07, 12, '#23262e', H(-0.18, -0.05, 0.05)); B.orb(0.012, '#c9a25a', H(-0.18, -0.008, 0.05), 7, 5);
        // 등에 멘 두루마리 셋
        for (const [x, r, l, c] of [[-0.05, 0.034, 0.5, '#f6efdc'], [0.028, 0.04, 0.58, '#efe4c8'], [0.0, 0.03, 0.44, '#f9f3e4']]) { const z = -0.15 - (x === 0 ? 0.05 : 0); for (const [q, rr, k] of [[0, r, c], [l / 2 + 0.012, r * 0.5, '#6b4226'], [-l / 2 - 0.012, r * 0.5, '#6b4226']]) B.cyl(rr, rr, q ? 0.03 : l, 12, k, C(x + 0.32 * q, 0.02 + q * 0.94, z, { rot: [0, 0, -0.33] })); }
        B.tube([-0.12, 0.16, -0.05], [0.12, -0.14, 0.09], 0.01, 0.01, 6, '#b8402e', { bone: 'chest' });
      },
    },
    stance: { spine: [0.22, 0, 0], head: [-0.16, 0.05, 0.04], armL: [0.42, 0, 0.02], foreL: [-0.4, 0.85, 0], armR: [-0.7, 0.1, -0.14], foreR: [-1.0, 0, 0], handR: [0.2, 0, 0], legL: [-0.08, 0, 0.03], shinL: [0.16, 0, 0], legR: [-0.08, 0, -0.03], shinR: [0.16, 0, 0] },
    gait: { stride: 0.78, kick: 0.4, lean: 0.2, arm: 0.2 },
  },
  // 목수 대들보 영감: 귀에 꽂은 먹붓, 허리에 두른 연장, 어깨의 톱
  carpenter: {
    spec: {
      hands: { R: 'grip' },
      build: 'm', frame: 'hero', imp: 'E', skin: '#d89e70', hair: '#c9c4bc', hair2: '#efebe4', eye: '#4a3426', hairdo: { back: 'topknot', bang: 'none', line: 0.62 },
      coat: '#8a9a72', coat2: '#6e7e58', coatLen: 0.34, coatFlare: 0.24, trim: '#efe6cc', sash: '#5a3f28', sashTails: 0,
      pants: '#cfc3a4', legWrap: '#ebe3cc', boots: '#4a3626', sleeve: 'bare', bracer: '#efe6cc', hat: 'headband', hatColor: '#f4efe2',
      beard: '#e4dfd6', beardColor: '#e4dfd6', brow: '#b9b2a6', bodyK: { waist: 1.06 },
      extras(B) {
        // 오른손의 나무망치, 허리의 끌과 먹통, 등에 멘 톱
        B.rod(0.014, 0.014, -0.08, 0.3, 8, '#7a5230', { bone: 'handR', pos: [0, -0.045, 0] });
        B.cyl(0.052, 0.052, 0.15, 12, '#b98a56', { bone: 'handR', pos: [0, -0.045, 0.31], rot: [0, 0, PI / 2] });
        B.box(0.1, 0.12, 0.06, '#6a4628', { bone: 'hips', pos: [-0.18, -0.04, 0.05] }); B.cyl(0.036, 0.036, 0.03, 12, '#2a2622', { bone: 'hips', pos: [-0.2, 0.0, 0.085], rot: [PI / 2, 0, 0] });
        for (const [x, c] of [[0.15, '#c9ced6'], [0.185, '#aeb5c0']]) { B.box(0.022, 0.09, 0.01, c, { bone: 'hips', pos: [x, -0.11, 0.09] }); B.cyl(0.013, 0.015, 0.08, 8, '#8a5c34', { bone: 'hips', pos: [x, -0.025, 0.09] }); }
        B.box(0.1, 0.44, 0.008, '#b9c0ca', { bone: 'chest', pos: [0.03, 0.03, -0.185], rot: [0.05, 0, 0.62] });
        B.rod(0.016, 0.016, -0.26, 0.26, 8, '#7a5230', { bone: 'chest', pos: [0.05, 0.05, -0.19], rot: [PI / 2, 0.62, 0] });
        B.rod(0.007, 0.009, -0.06, 0.06, 6, '#c98a4a', { bone: 'head', pos: [0.088, 0.12, 0.01], rot: [0.35, 0, 0] });
      },
    },
    stance: { armL: [0, 0, 0.5], foreL: [-1.4, -1.1, 0], armR: [-0.05, 0, -0.16], foreR: [-0.55, 0, 0], handR: [0.4, 0, 0], spine: [0.08, 0, 0], head: [-0.05, 0, 0] },
    gait: { stride: 0.86, kick: 0.5 },
  },
  // 옹기장이: 흙 묻은 앞치마와 두건, 걷어붙인 소매, 두 손에 갓 빚은 단지
  potter: {
    spec: {
      build: 'm', frame: 'hero', imp: 'E', skin: '#cf9468', hair: '#5a4a44', hair2: '#8a7468', eye: '#4a3426', hairdo: { back: 'topknot', bang: 'none', line: 0.6 },
      coat: '#c9a27a', coat2: '#a87c58', coatLen: 0.36, coatFlare: 0.22, trim: '#f3e8d2', sash: '#7a4a34', sashTails: 0,
      pants: '#8a7460', legWrap: '#e6d8bc', boots: '#5a4232', sleeve: 'bare', bracer: '#e6d8bc', hat: 'headband', hatColor: '#e8ddc4', beard: '#6a5850', beardColor: '#6a5850', brow: '#5a4a44',
      extras(B) {
        // 앞치마와 흙 자국, 허리춤의 흙칼과 물 적신 헝겊, 두 손의 단지
        B.box(0.3, 0.5, 0.012, '#e6d8bc', { bone: 'hips', pos: [0, -0.18, 0.172], rot: [-0.08, 0, 0] }); for (const [x, y, r] of [[-0.07, -0.12, 0.045], [0.06, -0.25, 0.06], [0.1, -0.08, 0.03], [-0.09, -0.32, 0.035]]) B.orb(r, '#a8765a', { bone: 'hips', pos: [x, y, 0.182 + (y + 0.18) * 0.08], scale: [1, 0.8, 0.12] }, 8, 6);
        B.box(0.02, 0.15, 0.012, '#d8dee6', { bone: 'hips', pos: [0.19, -0.1, 0.06] }); B.cyl(0.013, 0.013, 0.09, 8, '#7a5230', { bone: 'hips', pos: [0.19, 0.01, 0.06] }); B.box(0.09, 0.2, 0.02, '#8fb0c0', { bone: 'hips', pos: [-0.19, -0.12, 0.05], rot: [0, 0.4, 0] });
        B.lathe([[0.001, 0], [0.06, 0], [0.105, 0.05], [0.125, 0.11], [0.1, 0.17], [0.062, 0.2], [0.075, 0.225], [0.06, 0.222], [0.05, 0.19], [0.001, 0.18]], 16, '#b07850', { bone: 'chest', pos: [0, -0.2, 0.3], color2: '#d8a87c' });
      },
    },
    stance: { armL: [-0.62, 0, 0.12], foreL: [-1.0, -0.52, 0], armR: [-0.62, 0, -0.12], foreR: [-1.0, 0.52, 0], spine: [0.05, 0, 0], head: [0.08, 0, 0] },
    gait: { stride: 0.82, kick: 0.5 },
  },
  // 벌레 아이 여치: 밀짚모자에 잠자리채를 메고 벌레통을 찼다
  bugkid: {
    scale: 0.74,
    spec: {
      hands: { R: 'grip' }, build: 'm', imp: 'F', hair: '#3a2a22', hair2: '#6a5040', eye: '#4a6a2a', hairdo: { back: 'crop', bang: 'side' }, face: { smile: 0.05, blush: 0.5 }, dimK: { headR: 1.24, legLen: 0.88 },
      coat: '#f3ecd6', coat2: '#dfd4b4', coatLen: 0.2, coatFlare: 0.18, trim: '#6fa84a', sash: '#6fa84a', sashLen: 0.24, pants: '#5f8f4a', legWrap: '#e6d8bc', boots: '#c8a45a', sleeve: 'bare', bracer: '#e6d8bc', hat: 'straw', hatColor: '#ecd08a',
      extras(B) {
        B.rod(0.012, 0.014, -0.3, 0.86, 7, '#c8a860', { bone: 'handR', pos: [0, -0.045, 0] }); B.add(new THREE.TorusGeometry(0.15, 0.01, 6, 20), '#d8a83a', { bone: 'handR', rot: [0, PI / 2, 0], pos: [0, -0.045, 1.0] });
        B.lathe([[0.146, 0], [0.13, 0.09], [0.08, 0.17], [0.001, 0.21]], 14, '#fbf6ea', { bone: 'handR', rot: [0, 0, PI / 2], pos: [0, -0.045, 1.0], color2: '#d8e6ee' });
        B.box(0.13, 0.12, 0.09, '#d8b878', { bone: 'hips', pos: [-0.2, -0.05, 0.06], rot: [0, 0.5, 0] }); for (const x of [-0.04, 0, 0.04]) B.box(0.012, 0.1, 0.012, '#8a6a34', { bone: 'hips', pos: [-0.2 + x, -0.05, 0.115 + x * 0.5] }); B.orb(0.022, '#e8402e', { bone: 'chest', pos: [0.09, 0.09, 0.13] }, 8, 6);
      },
    },
    stance: { armR: [-0.5, 0, -0.3], foreR: [-1.3, 0, 0], handR: [-0.55, 0, 0], armL: [-0.2, 0, 0.3], foreL: [-1.2, -0.6, 0], head: [-0.05, 0.05, 0.05] },
    gait: { stride: 0.8, kick: 0.7 },
  },
  // 뱃사공: 털깃을 댄 두툼한 쪽빛 저고리에 삿갓, 손에는 긴 노
  ferry: {
    spec: {
      hands: { R: 'grip' },
      build: 'm', frame: 'hero', imp: 'M', skin: '#cf935f', hair: '#2c2622', eye: '#33465a', hairdo: { back: 'short', bang: 'down' },
      coat: '#35557e', coat2: '#284264', coatLen: 0.4, coatFlare: 0.27, trim: '#f0ebe0', hem: '#f0ebe0', sash: '#c4602f', sashLen: 0.3,
      pants: '#c9bfa4', legWrap: '#e6dec8', boots: '#4a3626', sleeve: 'narrow', bracer: '#e6dec8', hat: 'straw', face: { smile: 0.015, beard: 'stub' },
      extras(B) {
        // 목에 두른 털깃, 허리의 밧줄 타래, 오른손의 노
        for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; B.orb(0.044, i % 2 ? '#f6f1e6' : '#e2d8c6', { bone: 'chest', pos: [Math.sin(a) * 0.105, 0.17 + Math.cos(a) * -0.012, Math.cos(a) * 0.09], scale: [1, 0.85, 1] }, 7, 5); }
        for (const k of [0, 1, 2]) B.add(new THREE.TorusGeometry(0.075 - k * 0.006, 0.013, 5, 16), '#dcc58a', { bone: 'hips', pos: [0.195 + k * 0.012, -0.07, 0.03], rot: [0.1, PI / 2, k * 0.4] });
        B.rod(0.018, 0.021, -0.75, 1.05, 8, '#8a5f38', { bone: 'handR', pos: [0, -0.045, 0] });
        B.box(0.13, 0.03, 0.62, '#a8784a', { bone: 'handR', pos: [0, -0.045, 1.3] }); B.box(0.13, 0.034, 0.06, '#e8e0cc', { bone: 'handR', pos: [0, -0.045, 1.56] });
      },
    },
    stance: { armR: [-0.35, 0, -0.3], foreR: [-1.0, 0, 0], handR: [-0.35, 0, 0], armL: [0, 0, 0.5], foreL: [-1.4, -1.1, 0], spine: [-0.02, 0, 0], legL: [0, 0, 0.09], legR: [0, 0, -0.09] },
  },
  // 아래 둘은 이름 없이 마을을 오가는 주민
  farmer: {
    spec: {
      build: 'm', imp: 'M', skin: '#e2ab7e', hair: '#2e2420', eye: '#4a3020', hairdo: { back: 'short', bang: 'down' },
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
      build: 'f', hair: '#241c20', eye: '#4a3a5a', hairdo: { back: 'bun', bang: 'curtain' },
      skirt: '#e8906a', skirtFlare: 0.34, skirtLen: 1.0, coat: '#dff0d2', coat2: '#dff0d2', trim: '#ffffff', ribbon: '#8a4a9a', hem: '#d0744e',
      sleeve: 'narrow', bracer: '#dff0d2', bracerTrim: '#ffffff', boots: '#f6f3ea',
    },
    stance: { armL: [-0.3, 0, 0.32], foreL: [-1.25, -0.95, 0], armR: [-0.3, 0, -0.32], foreR: [-1.25, 0.95, 0] },
    gait: { stride: 0.82, kick: 0.4 },
  },
  fisher: {
    spec: {
      hands: { R: 'grip' },
      build: 'm', imp: 'E', skin: '#e6b48a', hair: '#d0d0d4', eye: '#4a3a2a', hairdo: { back: 'short', bang: 'none' }, beard: '#dcdce0', brow: '#a29a98',
      coat: '#84998a', coat2: '#6e8474', coatLen: 0.28, coatFlare: 0.23, trim: '#ece6d6', sash: '#5a4630', sashTails: 0,
      pants: '#cfc8ae', legWrap: '#ddd4bc', boots: '#c8a45a', sleeve: 'bare', bracer: '#ece6d6', hat: 'straw',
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
      build: 'm', frame: 'hero', imp: 'C', hair: '#221e22', eye: '#5a3020', hairdo: { back: 'short', bang: 'none' }, beard: '#221e22',
      coat: '#8a2424', coat2: '#6e1a1a', coatLen: 0.42, coatFlare: 0.27, trim: '#d0a842', hem: '#d0a842', sash: '#2a2420', sashTails: 0,
      pants: '#2e2e36', boots: '#1c1c1e', bootTop: 0.3, sleeve: 'narrow', bracer: '#3a3a44', bracerTrim: '#d0a842', hat: 'helmet',
      cape: { color: '#6a1818', color2: '#4e1010', len: 0.78, hem: '#d0a842', clasp: '#d0a842' },
      bodyK: { limb: 1.04, waist: 1.05 },
      extras(B) {
        // 견갑과 두정(징)
        for (const [bn, sx] of [['armL', 1], ['armR', -1]]) {
          B.orb(0.092, '#3f3f4a', { bone: bn, pos: [sx * 0.014, 0.014, 0], scale: [1.05, 0.72, 1.1] }, 12, 8);
          B.lathe([[0.094, -0.02], [0.1, -0.012], [0.094, -0.004]], 14, '#d0a842', { bone: bn, pos: [sx * 0.014, 0.004, 0] });
        }
        for (const [x, y] of [[-0.07, 0.12], [0.07, 0.12], [-0.07, 0.03], [0.07, 0.03], [0, 0.075]]) B.orb(0.012, '#d0a842', { bone: 'chest', pos: [x, y, 0.112 - Math.abs(x) * 0.16] }, 6, 4);
      },
    },
    stance: { armL: [0, 0, 0.55], foreL: [-1.5, -1.15, 0], armR: [0, 0, -0.55], foreR: [-1.5, 1.15, 0], spine: [-0.05, 0, 0], legL: [0, 0, 0.12], legR: [0, 0, -0.12] },
  },
};
// 짐을 내려놓은 모습: 앉아 쉬거나 손일을 하는 사람(낚싯대·노·지게 없이), 옷빛도 조금씩 다르다
for (const [id, from, o] of [['angler', 'fisher', { hands: null }], ['boatman', 'ferry', { hands: null }], ['peasant', 'farmer', {}], ['peasant2', 'farmer', { coat: '#6f8fa0', coat2: '#56768a', trim: '#e8e2d2', sash: '#c8a45a', hat: null, skin: '#cf9566', hair: '#3a2c24' }], ['peasant3', 'farmer', { coat: '#b98a5c', coat2: '#a07446', trim: '#f0e6d0', sash: '#4a5a6a', hat: 'straw', hair: '#5a4a40' }],
  // 산군의 이레에 나오는 옛사람들(sangun/): 나무꾼, 소도둑, 순라꾼, 범 사냥꾼, 젊은 몰이꾼, 재 넘는 아이
  ['tg_wood', 'farmer', { coat: '#9a7048', coat2: '#7c5636', trim: '#e8d8b8', sash: '#4f6a48', hat: 'headband', hair: '#3a2c24' }], ['tg_thief', 'farmer', { coat: '#4c4a5c', coat2: '#383648', trim: '#6a687c', sash: '#8a2f34', hat: 'headband', hair: '#1c1a20' }],
  ['tg_watch', 'farmer', { coat: '#3f66a0', coat2: '#2e4c7c', trim: '#f2ede0', sash: '#d0402e', hat: 'helmet', hair: '#1c1a20' }], ['tg_hunter', 'farmer', { coat: '#6a4a38', coat2: '#8c6848', trim: '#d8c4a0', sash: '#2c2420', hat: 'straw', hair: '#2c2420', skin: '#cf9566' }],
  ['tg_beater', 'farmer', { coat: '#d8b46a', coat2: '#b8904a', trim: '#fff4dc', sash: '#c0432f', hat: null, hair: '#2a2026' }], ['tg_girl', 'child', {}]])
  NPC_LOOK[id] = { ...NPC_LOOK[from], spec: { ...NPC_LOOK[from].spec, extras: undefined, ...o } };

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
// 물고기와 힘겨루기: 두 손으로 대를 세우고 버틴다
const FIGHT = { hips: [-0.03, 0, 0], spine: [-0.1, 0.1, 0], head: [0.12, -0.08, 0], armR: [-0.78, 0.12, -0.12], foreR: [-0.95, 0, 0], handR: [0.8, 0, 0], armL: [-1.02, -0.42, 0.1], foreL: [-1.05, -0.35, 0], handL: [0.2, 0, 0], legL: [-0.4, 0, 0.12], shinL: [0.36, 0, 0], legR: [0.28, 0, -0.14], shinR: [0.2, 0, 0] };
const HOLDFISH = { spine: [-0.06, 0, 0], head: [0.08, 0, 0], armR: [-0.62, -0.16, -0.16], foreR: [-1.12, 0.34, 0], handR: [0, 0, -0.3], armL: [-0.62, 0.16, 0.16], foreL: [-1.12, -0.34, 0], handL: [0, 0, 0.3], legL: [-0.05, 0, 0.08], legR: [0.05, 0, -0.08] };
// 연장질: a 0 치켜듦 … 1 내리침. 박자를 치면(strikeAt) 그때 내리치고, 아니면 저 혼자 되풀이한다
const ez = (x) => x * x * (3 - 2 * x), RISE = (x) => 1 - ez(Math.max(0, Math.min(1, x)));
function strokeOf(m, t) {
  m._actT = t;
  if (m.beating) { const d = t - (m.strikeAt ?? -9); return d < 0.06 ? Math.max(0.35, d / 0.06) : d < 0.17 ? 1 : RISE((d - 0.17) / 0.4); }
  const p = t % 0.9;
  return p < 0.13 ? 1 : p < 0.55 ? RISE((p - 0.13) / 0.42) : p < 0.79 ? 0 : Math.pow((p - 0.79) / 0.11, 2);
}
function toolSwing(up, down) {
  return (Q, u, t, m) => {
    const I = m.I, a = strokeOf(m, t), k = Math.min(1, u * 14, (1 - u) * 12);
    for (const n in down) { const i = I[n] * 3; for (let c = 0; c < 3; c++) Q[i + c] += ((up[n]?.[c] ?? 0) * (1 - a) + down[n][c] * a) * k; }
  };
}
const REIN = { hips: [-0.04, 0, 0], spine: [-0.06, 0.12, 0], head: [0.06, -0.06, 0], armR: [-1.12, 0.24, -0.1], foreR: [-0.62, 0, 0], handR: [0.2, 0, 0], armL: [-1.24, -0.34, 0.1], foreL: [-0.42, 0, 0], handL: [0.2, 0, 0], legL: [-0.42, 0, 0.1], shinL: [0.34, 0, 0], legR: [0.3, 0, -0.12], shinR: [0.2, 0, 0] };
const CLIMB = { hips: [0.08, 0, 0], spine: [0.1, 0, 0], head: [-0.5, 0, 0], armR: [-2.35, 0.05, -0.12], foreR: [-0.3, 0, 0], armL: [-2.35, -0.05, 0.12], foreL: [-0.3, 0, 0], legL: [-0.35, 0, 0.16], shinL: [0.6, 0, 0], legR: [-0.35, 0, -0.16], shinR: [0.6, 0, 0] };
const GRIP = { spine: [0.98, 0, 0], head: [-0.62, 0, 0], legL: [-1.72, 0, 0.3], shinL: [2.2, 0, 0], legR: [-0.72, 0, -0.26], shinR: [2.05, 0, 0], armL: [-1.12, -0.1, 0.34], foreL: [-0.24, 0, 0], armR: [-1.12, 0.1, -0.34], foreR: [-0.24, 0, 0] };
const FLAIL = { spine: [-0.32, 0.1, 0], head: [-0.2, 0, 0], armR: [-1.4, 0, -1.25], foreR: [-0.5, 0, 0], armL: [-1.1, 0, 1.3], foreL: [-0.6, 0, 0], legL: [-0.9, 0, 0.32], shinL: [1.0, 0, 0], legR: [-0.2, 0, -0.34], shinR: [1.2, 0, 0] };
const SLIDE = { root: [0, -0.5, 0], hips: [-0.35, 0, 0], spine: [-0.12, 0, 0], head: [0.32, 0, 0], armR: [0.35, 0, -1.0], foreR: [-0.25, 0, 0], armL: [0.35, 0, 1.0], foreL: [-0.25, 0, 0], legL: [-1.25, 0, 0.12], shinL: [0.35, 0, 0], legR: [-0.95, 0, -0.12], shinR: [0.55, 0, 0] };
const NETUP = { spine: [0.16, 0.3, 0], head: [-0.02, -0.26, 0], armR: [-2.35, 0, -0.34], foreR: [-0.72, 0, 0], handR: [0.3, 0, 0], armL: [-0.7, -0.1, 0.32], foreL: [-0.85, -0.3, 0], legL: [-0.5, 0, 0.12], shinL: [0.56, 0, 0], legR: [0.22, 0, -0.14], shinR: [0.42, 0, 0] };
const BUGHOLD = { spine: [-0.03, 0.12, 0], head: [0.14, -0.3, 0.05], armR: [-0.86, -0.1, -0.5], foreR: [-0.95, -0.1, 0], handR: [0.34, 0, 0], armL: [-0.16, 0, 0.16], foreL: [-0.4, 0, 0] };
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
const GUARD_POSE = { hips: [0, 0.15, 0], spine: [0.16, 0.28, 0], head: [-0.05, -0.36, 0], armR: [-1.35, 0.55, -0.05], foreR: [-0.95, 0, 0], handR: [0.35, 0.9, 0.5], armL: [-1.35, -0.35, 0.05], foreL: [-1.0, 0, 0], legL: [-0.75, 0.1, 0.1], shinL: [0.95, 0, 0], legR: [0.38, -0.25, -0.12], shinR: [0.6, 0, 0], root: [0, -0.05, 0] };
const DASH_POSE = { spine: [0.6, -0.55, 0], head: [-0.45, 0.4, 0], armR: [0.7, -0.4, -0.2], foreR: [-0.4, 0, 0], handR: [1.3, 0, 0], armL: [-0.9, 0.2, 0.2], foreL: [-1.2, 0, 0], legL: [-1.0, 0, 0], shinL: [1.1, 0, 0], legR: [0.75, 0, 0], shinR: [0.5, 0, 0] };
const NINJA_DASH = { spine: [0.85, 0, 0], head: [-0.7, 0, 0], armR: [1.0, 0, -0.25], foreR: [-0.3, 0, 0], handR: [0.8, 0, 0], armL: [1.0, 0, 0.25], foreL: [-0.3, 0, 0], handL: [0.8, 0, 0], legL: [-1.1, 0, 0], shinL: [1.2, 0, 0], legR: [0.8, 0, 0], shinR: [0.6, 0, 0] };

// 마을 사람의 일: 내리찍는 몸짓(곡괭이·호미질·장작 패기), 비질, 불 쬐기
const PICK_UP = { spine: [-0.22, 0.1, 0], head: [0.1, 0, 0], armR: [-2.35, 0.1, -0.05], foreR: [-0.95, 0, 0], handR: [0.25, 0, 0], armL: [-2.25, -0.2, 0.02], foreL: [-1.05, -0.35, 0], legL: [-0.3, 0, 0.1], shinL: [0.3, 0, 0], legR: [0.25, 0, -0.12] };
const PICK_DOWN = { spine: [0.52, 0, 0], head: [-0.2, 0, 0], armR: [-1.0, 0.12, -0.08], foreR: [-0.38, 0, 0], handR: [0.62, 0, 0], armL: [-1.12, -0.36, 0.06], foreL: [-0.4, -0.2, 0], legL: [-0.62, 0, 0.1], shinL: [0.72, 0, 0], legR: [0.18, 0, -0.12] };
const HOE_UP = { ...PICK_UP, spine: [0.12, 0.08, 0], head: [0.08, 0, 0], armR: [-1.6, 0.1, -0.05], foreR: [-0.75, 0, 0], armL: [-1.62, -0.24, 0.02], foreL: [-0.8, -0.3, 0] };
const SWEEP = { hips: [0.04, 0, 0], spine: [0.26, 0, 0], head: [0.1, 0, 0], armR: [-0.42, 0.1, -0.12], foreR: [-0.62, 0, 0], handR: [1.3, 0, 0], armL: [-0.78, -0.42, 0.08], foreL: [-0.7, -0.3, 0], legL: [-0.28, 0, 0.12], shinL: [0.28, 0, 0], legR: [0.18, 0, -0.12] };
const WARM = { hips: [0.03, 0, 0], spine: [0.16, 0, 0], head: [0.06, 0, 0], armR: [-0.95, 0.12, -0.08], foreR: [-0.5, 0, 0], handR: [-0.7, 0, 0], armL: [-0.95, -0.12, 0.08], foreL: [-0.5, 0, 0], handL: [-0.7, 0, 0], legL: [-0.08, 0, 0.1], shinL: [0.1, 0, 0], legR: [0.05, 0, -0.1] };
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
  // 칼을 비껴 세워 버틴다. 뒷무릎을 굽혀 무게를 싣는다
  guard: {
    keys: [
      [0.08, GUARD_POSE, 'out'],
      [0.84, { ...GUARD_POSE, spine: [0.2, 0.3, 0] }],
      [0.94, { spine: [0.1, 0.15, 0], armR: [-0.9, 0.2, -0.1], foreR: [-1.0, 0, 0], handR: [0.6, 0, 0], armL: [-0.7, 0, 0.1], foreL: [-1.0, 0, 0] }, 'io'],
    ],
  },
  // 칼을 하늘로 치켜들어 칼을 부른다
  swordUp: {
    keys: [
      [0.2, { hips: [-0.05, 0, 0], spine: [0.3, -0.2, 0], head: [0.15, 0, 0], armR: [-0.5, 0.3, -0.1], foreR: [-1.5, 0, 0], handR: [0.5, 0, 0], armL: [-0.7, -0.3, 0.1], foreL: [-1.5, 0, 0], legL: [-0.4, 0, 0.1], shinL: [0.8, 0, 0], legR: [-0.2, 0, -0.1], shinR: [0.8, 0, 0] }, 'out'],
      [0.44, { spine: [-0.22, 0.1, 0], head: [-0.4, 0, 0], armR: [-3.0, 0, -0.1], foreR: [-0.08, 0, 0], handR: [0.15, 0, 0], armL: [-0.2, 0, 0.95], foreL: [-0.4, 0, 0], legL: [-0.2, 0, 0.16], shinL: [0.25, 0, 0], legR: [0.1, 0, -0.16], shinR: [0.2, 0, 0], root: [0, 0.05, 0] }, 'snap'],
      [0.8, { spine: [-0.2, 0.1, 0], head: [-0.36, 0, 0], armR: [-2.95, 0, -0.1], foreR: [-0.1, 0, 0], handR: [0.15, 0, 0], armL: [-0.2, 0, 0.9], foreL: [-0.4, 0, 0], legL: [-0.2, 0, 0.16], shinL: [0.25, 0, 0], legR: [0.1, 0, -0.16], shinR: [0.2, 0, 0] }],
    ],
  },

  // ------------------------------------------------ 궁사
  // 한쪽 무릎을 꿇고 바닥에 덫을 놓는다
  plant: {
    keys: [
      [0.3, { spine: [0.95, 0.25, 0], head: [-0.35, 0, 0], armR: [-1.2, 0.15, 0], foreR: [-0.35, 0, 0], armL: [0.35, 0, 0.35], foreL: [-0.6, 0, 0], legL: [-1.5, 0, 0.12], shinL: [1.75, 0, 0], legR: [0.1, 0, -0.1], shinR: [1.75, 0, 0], footR: 0.7 }, 'out'],
      [0.62, { spine: [1.0, 0.3, 0], head: [-0.4, 0, 0], armR: [-1.05, 0.2, 0], foreR: [-0.15, 0, 0], armL: [0.35, 0, 0.35], foreL: [-0.6, 0, 0], legL: [-1.5, 0, 0.12], shinL: [1.75, 0, 0], legR: [0.1, 0, -0.1], shinR: [1.75, 0, 0], footR: 0.7 }],
    ],
  },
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
  // 잠자리채: 뒤로 들고 숨을 죽였다가 앞으로 휙 덮는다. 잡으면 손끝에 앉혀 들여다본다
  netUp: {
    calm: true, hideWeapon: true, tool: 'net', loop: true, keys: [[0, NETUP], [1, NETUP]],
    fn(Q, u, t, m) { const I = m.I, s = Math.sin(t * 2.3); Q[I.spine * 3] += 0.03 * s; Q[I.armR * 3] += 0.05 * s; Q[I.head * 3] -= 0.02 * s; Q[I.foreL * 3] += 0.05 * Math.sin(t * 3.1); },
  },
  netSwing: {
    calm: true, hideWeapon: true, tool: 'net', hold: true,
    keys: [[0.14, { ...NETUP, spine: [-0.08, 0.42, 0], armR: [-2.75, 0, -0.42] }, 'out'], [0.42, { spine: [0.42, -0.28, 0], head: [-0.2, 0.2, 0], armR: [-1.02, -0.16, 0.06], foreR: [-0.16, 0, 0], handR: [0.72, 0, 0], armL: [0.4, 0, 0.5], foreL: [-0.5, 0, 0], legL: [-0.72, 0, 0.1], shinL: [0.66, 0, 0], legR: [0.42, 0, -0.12], shinR: [0.3, 0, 0] }, 'in'], [1, { spine: [0.4, -0.24, 0], head: [-0.16, 0.18, 0], armR: [-0.94, -0.14, 0.04], foreR: [-0.2, 0, 0], handR: [0.74, 0, 0], armL: [0.3, 0, 0.45], foreL: [-0.55, 0, 0], legL: [-0.68, 0, 0.1], shinL: [0.64, 0, 0], legR: [0.4, 0, -0.12], shinR: [0.3, 0, 0] }]],
  },
  bugHold: {
    calm: true, hideWeapon: true, hold: true,
    keys: [[0.12, { spine: [-0.06, 0.08, 0], armR: [-0.9, 0, -0.1], foreR: [-1.3, 0, 0] }, 'out'], [0.24, BUGHOLD, 'io'], [1, BUGHOLD]],
    fn(Q, u, t, m) { const I = m.I, s = Math.sin(t * 2.2); Q[I.foreR * 3] += 0.03 * s; Q[I.head * 3 + 2] += 0.05 * Math.sin(t * 1.3); Q[I.spine * 3] += 0.015 * s; },
  },
  mine: {
    calm: true, hideWeapon: true, tool: 'pick', keys: [[0.06, {}, 'out'], [1, {}]],
    fn: toolSwing(
      { spine: [-0.22, 0.1, 0], head: [0.1, 0, 0], armR: [-2.35, 0.1, -0.05], foreR: [-0.95, 0, 0], handR: [0.25, 0, 0], armL: [-2.25, -0.2, 0.02], foreL: [-1.05, -0.35, 0], legL: [-0.3, 0, 0.1], shinL: [0.3, 0, 0], legR: [0.25, 0, -0.12] },
      { spine: [0.52, 0, 0], head: [-0.2, 0, 0], armR: [-1.0, 0.12, -0.08], foreR: [-0.38, 0, 0], handR: [0.62, 0, 0], armL: [-1.12, -0.36, 0.06], foreL: [-0.4, -0.2, 0], legL: [-0.62, 0, 0.1], shinL: [0.72, 0, 0], legR: [0.18, 0, -0.12] }),
  },
  split: { calm: true, hideWeapon: true, tool: 'axe', keys: [[0.06, {}, 'out'], [1, {}]], fn: toolSwing(PICK_UP, { ...PICK_DOWN, spine: [0.36, 0, 0], armR: [-1.12, 0.12, -0.08], armL: [-1.22, -0.36, 0.06] }) },
  hoe: { calm: true, hideWeapon: true, tool: 'hoe', keys: [[0.06, {}, 'out'], [1, {}]], fn: toolSwing(HOE_UP, { ...PICK_DOWN, handR: [0.78, 0, 0] }) },
  sweep: {
    calm: true, hideWeapon: true, tool: 'broom', keys: [[0.08, SWEEP, 'io'], [0.93, SWEEP]],
    fn(Q, u, t, m) {
      const I = m.I, k = Math.min(1, u * 10, (1 - u) * 10), a = Math.sin(t * 3.4), s = (a * (1.5 - 0.5 * a * a)) * k;
      Q[I.spine * 3 + 1] += 0.34 * s; Q[I.head * 3 + 1] -= 0.22 * s; Q[I.armR * 3 + 1] += 0.24 * s; Q[I.armL * 3 + 1] += 0.24 * s; Q[I.handR * 3 + 1] += 0.2 * s; Q[I.hips * 3 + 2] += 0.03 * s;
    },
  },
  warm: {
    calm: true, hideWeapon: true, keys: [[0.1, WARM, 'io'], [0.9, WARM]],
    // 손을 비비다가 다시 불에 내민다
    fn(Q, u, t, m) { const I = m.I, r = Math.max(0, Math.sin(t * 0.9)) ** 0.5 * Math.min(1, u * 8, (1 - u) * 8), s = Math.sin(t * 13) * r; Q[I.armR * 3 + 1] += 0.34 * r; Q[I.armL * 3 + 1] -= 0.34 * r; Q[I.handR * 3] += 0.7 * r; Q[I.handL * 3] += 0.7 * r; Q[I.foreR * 3] -= 0.35 * r + 0.07 * s; Q[I.foreL * 3] -= 0.35 * r - 0.07 * s; },
  },
  chop: {
    calm: true, hideWeapon: true, tool: 'axe', keys: [[0.06, {}, 'out'], [1, {}]],
    fn: toolSwing(
      { spine: [-0.02, -0.75, 0.05], head: [0, 0.6, 0], armR: [-1.35, -0.5, -0.75], foreR: [-0.85, 0, 0], handR: [0.5, 0, 0], armL: [-1.55, -0.75, 0.05], foreL: [-0.55, -0.3, 0], legL: [-0.25, 0, 0.14], shinL: [0.25, 0, 0], legR: [0.2, 0, -0.16] },
      { spine: [0.24, 0.55, 0], head: [-0.05, -0.45, 0], armR: [-1.2, 0.5, 0.05], foreR: [-0.3, 0, 0], handR: [0.72, 0, 0], armL: [-1.0, 0.1, 0.25], foreL: [-0.85, -0.2, 0], legL: [-0.42, 0, 0.14], shinL: [0.42, 0, 0], legR: [0.26, 0, -0.16] }),
  },
  fishFight: {
    calm: true, hideWeapon: true, showRod: true, loop: true,
    keys: [[0, FIGHT], [1, FIGHT]],
    fn(Q, u, t, m) {
      const I = m.I, k = m.rodPull || 0, l = m.rodLean || 0, s = (Math.sin(t * 23) * 0.6 + Math.sin(t * 37) * 0.4) * (m.rodShake || 0);
      Q[I.spine * 3] -= 0.2 * k - 0.02 * s; Q[I.spine * 3 + 1] -= 0.42 * l; Q[I.spine * 3 + 2] -= 0.16 * l;
      Q[I.head * 3 + 1] += 0.36 * l; Q[I.hips * 3] -= 0.05 * k;
      Q[I.armR * 3] -= 0.14 * k - 0.05 * s; Q[I.armR * 3 + 2] -= 0.2 * l; Q[I.armL * 3] -= 0.12 * k - 0.05 * s; Q[I.foreL * 3] += 0.14 * Math.sin(t * 9) * k;
      Q[I.legL * 3] -= 0.12 * k; Q[I.shinR * 3] += 0.12 * k;
    },
  },
  fishHold: {
    calm: true, hideWeapon: true, hold: true,
    keys: [[0.12, { spine: [-0.2, 0, 0], armR: [-1.5, 0, -0.1], foreR: [-0.7, 0, 0], handR: [0.5, 0, 0], armL: [-1.1, 0, 0.1], foreL: [-0.9, 0, 0] }, 'out'], [0.24, HOLDFISH, 'io'], [1, HOLDFISH]],
    fn(Q, u, t, m) { const I = m.I, s = Math.sin(t * 2.4) * Math.min(1, u * 4), w = (0.75 - (m.holdLen ?? 0.75)) * Math.min(1, u * 5); Q[I.armR * 3 + 1] += 0.42 * w; Q[I.armL * 3 + 1] -= 0.42 * w; Q[I.foreR * 3] -= 0.05 * s; Q[I.foreL * 3] -= 0.05 * s; Q[I.spine * 3 + 2] += 0.02 * s; },
  },
  // 고삐 잡기: 두 손으로 줄을 쥐고 버틴다. 당기면 몸을 뒤로 젖힌다
  rein: {
    calm: true, hideWeapon: true, loop: true,
    keys: [[0, REIN], [1, REIN]],
    fn(Q, u, t, m) { const I = m.I, s = Math.sin(t * 2.6), k = Math.sin(t * 7.1) * 0.5; Q[I.spine * 3] += 0.04 * s; Q[I.foreR * 3] += 0.07 * s + 0.03 * k; Q[I.foreL * 3] += 0.07 * s - 0.03 * k; },
  },
  reinPull: {
    calm: true, hideWeapon: true,
    keys: [[0.28, { ...REIN, hips: [-0.12, 0, 0], spine: [-0.26, 0.1, 0], head: [0.16, 0, 0], armR: [-0.5, 0.2, -0.2], foreR: [-1.7, 0, 0], armL: [-0.62, -0.25, 0.2], foreL: [-1.55, 0, 0], legR: [0.36, 0, -0.12], legL: [-0.62, 0, 0.12], shinL: [0.5, 0, 0], root: [0, -0.07, -0.12] }, 'snap'], [0.7, { ...REIN, spine: [-0.12, 0.1, 0] }]],
  },
  // ---- 섬거북: 쇠사슬을 타고 오르기, 등에 매달려 버티기, 내던져지기, 미끄러져 내리기
  climb: {
    calm: true, hideWeapon: true, loop: true, noGround: 1,
    keys: [[0, CLIMB], [1, CLIMB]],
    fn(Q, u, t, m) {
      const I = m.I, s = Math.sin(m.climbT ?? t * 12), a = Math.max(0, s), b = Math.max(0, -s);
      Q[I.armR * 3] -= 0.55 * a - 0.35 * b; Q[I.foreR * 3] -= 0.95 * b; Q[I.armL * 3] -= 0.55 * b - 0.35 * a; Q[I.foreL * 3] -= 0.95 * a;
      Q[I.legR * 3] -= 0.8 * b; Q[I.shinR * 3] += 0.9 * b; Q[I.legL * 3] -= 0.8 * a; Q[I.shinL * 3] += 0.9 * a; Q[I.spine * 3 + 1] += 0.16 * s; Q[I.hips * 3 + 2] += 0.07 * s;
    },
  },
  grip: {
    calm: true, hideWeapon: true, loop: true,
    keys: [[0, GRIP], [1, GRIP]],
    fn(Q, u, t, m) { const I = m.I, s = Math.sin(t * 23) * 0.6 + Math.sin(t * 37) * 0.4, k = 0.03; Q[I.spine * 3] += k * s; Q[I.spine * 3 + 2] += 0.05 * Math.sin(t * 8.5); Q[I.head * 3 + 1] += 0.1 * Math.sin(t * 3.1); Q[I.armR * 3] += k * s; Q[I.armL * 3] -= k * s; },
  },
  tumble: {
    calm: true, noGround: 0.92,
    keys: [[0.1, { ...FLAIL, roll: -0.5 }, 'snap'], [0.8, { ...FLAIL, roll: -TAU * 0.92 }, 'lin'], [1, { ...CROUCH, roll: -TAU }, 'out']],
    fn(Q, u, t, m) { const I = m.I, k = u < 0.8 ? 1 : 0, s = Math.sin(t * 17) * k; Q[I.armR * 3] += 0.5 * s; Q[I.armL * 3] -= 0.5 * s; Q[I.legR * 3] -= 0.4 * s; Q[I.legL * 3] += 0.4 * s; },
  },
  slide: {
    calm: true, noGround: 0.9,
    keys: [[0.12, SLIDE, 'out'], [0.84, SLIDE], [1, { ...CROUCH }, 'out']],
    fn(Q, u, t, m) { const I = m.I, s = Math.sin(t * 9) * (u < 0.84 ? 1 : 0); Q[I.armR * 3 + 2] -= 0.18 * s; Q[I.armL * 3 + 2] -= 0.18 * s; Q[I.spine * 3 + 2] += 0.08 * s; },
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
// 붓을 들고 허공에 무늬를 긋는다 / 부적을 던진다. 맨손으로 한다
const BRUSH = { spine: [0.06, 0.16, 0], head: [-0.08, -0.12, 0], armR: [-1.42, 0.06, -0.1], foreR: [-0.62, 0, 0], handR: [0.16, 0, 0], armL: [-0.42, -0.3, 0.2], foreL: [-1.5, -0.3, 0], legL: [-0.3, 0, 0.09], shinL: [0.34, 0, 0], legR: [0.24, -0.14, -0.08], shinR: [0.26, 0, 0] };
// ---- 병풍 속(fold/): 뛰어오르기, 떨어지기, 홀씨에 매달리기, 방아깨비 타기, 등불 들기, 큰 붓 휘두르기
{
  const UP = { spine: [0.12, 0.1, 0], head: [-0.2, 0, 0], armR: [-1.5, 0, -0.55], foreR: [-0.7, 0, 0], armL: [0.35, 0, 0.7], foreL: [-0.8, 0, 0], legL: [-1.35, 0, 0.1], shinL: [1.5, 0, 0], legR: [0.42, 0, -0.1], shinR: [0.7, 0, 0] };
  const DOWN = { spine: [0.05, 0, 0], head: [0.12, 0, 0], armR: [-0.5, 0, -1.3], foreR: [-0.35, 0, 0], armL: [-0.5, 0, 1.3], foreL: [-0.35, 0, 0], legL: [-0.7, 0, 0.14], shinL: [0.95, 0, 0], legR: [0.05, 0, -0.12], shinR: [0.6, 0, 0] };
  const HANG = { spine: [-0.06, 0, 0], head: [-0.42, 0, 0], armR: [-2.85, 0.05, -0.02], foreR: [-0.12, 0, 0], armL: [-2.7, -0.05, 0.06], foreL: [-0.2, 0, 0], legL: [-0.32, 0, 0.1], shinL: [0.55, 0, 0], legR: [0.16, 0, -0.08], shinR: [0.4, 0, 0] };
  const MOUNT = { root: [0, -0.32, 0], spine: [0.42, 0, 0], head: [-0.3, 0, 0], armR: [-1.05, 0, -0.16], foreR: [-0.35, 0, 0], armL: [-1.05, 0, 0.16], foreL: [-0.35, 0, 0], legL: [-1.25, 0, 0.62], shinL: [1.5, 0, 0], legR: [-1.25, 0, -0.62], shinR: [1.5, 0, 0] };
  const LAMP = { armL: [-1.2, 0.12, 0.2], foreL: [-0.62, 0, 0], handL: [0.3, 0, 0], armR: [0.02, 0, -0.1], foreR: [-0.22, 0, 0] };
  Object.assign(ACTIONS, {
    f_jump: { calm: true, noGround: 1, loop: true, keys: [[0.1, UP, 'out'], [1, UP]] }, f_fall: { calm: true, noGround: 1, loop: true, keys: [[0.22, DOWN, 'io'], [1, DOWN]], fn(Q, u, t, m) { const I = m.I, s = Math.sin(t * 13) * 0.12; Q[I.armR * 3] += s; Q[I.armL * 3] -= s; } },
    f_puff: { calm: true, hideWeapon: true, noGround: 1, loop: true, keys: [[0.12, HANG, 'out'], [1, HANG]], fn(Q, u, t, m) { const I = m.I, s = Math.sin(t * 2.3); Q[I.legL * 3] += 0.22 * s; Q[I.legR * 3] += 0.18 * s; Q[I.shinL * 3] -= 0.15 * s; Q[I.spine * 3 + 2] += 0.07 * Math.sin(t * 1.5); } },
    f_ride: { calm: true, hideWeapon: true, noGround: 1, loop: true, keys: [[0.1, MOUNT, 'out'], [1, MOUNT]] },
    f_lamp: { calm: true, upper: true, hideWeapon: true, loop: true, keys: [[0.12, LAMP, 'out'], [1, LAMP]], fn(Q, u, t, m) { Q[m.I.armL * 3] += 0.03 * Math.sin(t * 2.1); } },
    f_carry: { calm: true, upper: true, hideWeapon: true, loop: true, keys: [[0.12, HOLDFISH, 'out'], [1, HOLDFISH]] },
    f_cut1: { ...ACTIONS.slashR, hideWeapon: true }, f_cut2: { ...ACTIONS.slashL, hideWeapon: true },
  });
}
ACTIONS.e_brush = { calm: true, emote: true, open: true, hideWeapon: true, keys: [[0.05, BRUSH, 'out'], [0.95, BRUSH]], fn(Q, u, t, m) { const I = m.I, k = Math.min(1, u * 14) * Math.min(1, (1 - u) * 14); Q[I.armR * 3] += 0.24 * k * Math.sin(t * 5.1); Q[I.armR * 3 + 1] += 0.34 * k * Math.sin(t * 3.7); Q[I.foreR * 3] += 0.2 * k * Math.sin(t * 5.9 + 1); Q[I.handR * 3 + 1] += 0.3 * k * Math.sin(t * 4.3); Q[I.spine * 3 + 1] += 0.06 * k * Math.sin(t * 3.7); } };
ACTIONS.e_talis = { calm: true, emote: true, open: true, hideWeapon: true, keys: [
  [0.2, { spine: [-0.08, -0.42, 0], head: [0, 0.36, 0], armR: [-1.0, -0.9, -0.3], foreR: [-1.9, 0, 0], handR: [-0.4, 0, 0], armL: [-0.7, 0.2, 0.2], foreL: [-0.5, 0, 0], legL: [-0.3, 0, 0.05], shinL: [0.5, 0, 0] }, 'out'],
  [0.42, { spine: [0.18, 0.36, 0], head: [-0.04, -0.3, 0], armR: [-1.62, 0.18, 0], foreR: [-0.06, 0, 0], handR: [0.2, 0, 0], armL: [0.5, 0, 0.4], foreL: [-0.7, 0, 0], legL: [-0.72, 0, 0.05], shinL: [0.74, 0, 0], legR: [0.5, -0.2, -0.05], shinR: [0.2, 0, 0] }, 'in'],
  [0.74, { spine: [0.14, 0.3, 0], head: [-0.04, -0.24, 0], armR: [-1.55, 0.14, 0], foreR: [-0.14, 0, 0], armL: [0.45, 0, 0.38], foreL: [-0.7, 0, 0], legL: [-0.66, 0, 0.05], shinL: [0.74, 0, 0], legR: [0.44, -0.2, -0.05], shinR: [0.26, 0, 0] }],
] };
Object.assign(ACTIONS, EMOTE_ACTIONS, NM_ACTIONS, FEST_ACTIONS, VAN_ACTIONS, GV_ACTIONS, { e_cheer: { ...ACTIONS.cheer, emote: true, open: true, hideWeapon: true } });
Object.assign(ACTIONS, MU_ACTIONS); CLASS_LOOK.mudang = MU_LOOK;
const IDLES = { swordsman: 'idleSword', archer: 'idleBow', mage: 'idleStaff', assassin: 'idleDagger', mudang: 'idleBell' };
const FALLBACK = { swordsman: 'slashR', archer: 'shoot', mage: 'castFwd', assassin: 'stabR', mudang: 'mBell' };

// 자세(직업/NPC)별 컴파일 캐시
const actionSets = new Map();
function getActionSet(key) {
  let set = actionSets.get(key);
  if (!set) { set = new Map(); actionSets.set(key, set); }
  return set;
}

// ------------------------------------------------------------------ 캐릭터 모델
// 몸(지오메트리)은 차림새마다 하나씩 만들어 나눠 쓴다. 아무도 쓰지 않는 몸은 최근 것만 남기고 지운다
const bodyCache = new Map();
const KEEP_IDLE = 10, KEEP_FOLK = 14;      // 노는 사람의 몸, 마을 사람의 몸
let useClock = 0;
function trimBodies() {
  const idle = [...bodyCache].filter(([, b]) => !b.refs).sort((a, b) => b[1].used - a[1].used), mine = idle.filter(([, b]) => !b.keep);
  for (const [key, b] of [...mine.filter(([, b]) => b.solo), ...mine.filter(([, b]) => !b.solo).slice(KEEP_IDLE), ...idle.filter(([, b]) => b.keep).slice(KEEP_FOLK)]) {
    b.geometry.userData.outline?.dispose(); b.geometry.dispose(); b.glowGeometry?.dispose(); b.hand?.v?.userData.outline?.dispose(); b.hand?.v?.dispose(); dropFace(b.face); b.real?.dispose();
    bodyCache.delete(key);
  }
}

// 등(가슴 본)이나 허리에 멘 무기의 자리. +Z 가 칼끝
const STOW = {
  sword: { bone: 'chest', p: [-0.17, 0.3, -0.15], r: [0.95, 1.5, 0] },
  staff: { bone: 'chest', p: [0.02, 0.0, -0.17], r: [-0.82, 1.62, 0] },
  bow: { bone: 'chest', p: [0.0, 0.08, -0.17], r: [-0.9, 1.6, 0] },
  dagger: { bone: 'hips', p: [-0.12, 0.09, -0.13], r: [0.3, 1.5, 0] },
  bell: { bone: 'hips', p: [-0.15, 0.06, -0.08], r: [1.2, 0.2, 0] }, bellfan: { bone: 'hips', p: [-0.1, 0.12, -0.14], r: [0.35, 1.5, 0] },
  ...SECOND_STOW,
};
// 무기를 쥐는 손
const HANDS = { bow: ['handL'], dagger: ['handR', 'handL'], fan: ['handR', 'handL'], bell: ['handR', 'handL'] };
const handsOf = (kind) => HANDS[kind] || ['handR'];
const OFFHAND = { bell: 'bellfan' };      // 왼손에 다른 것을 드는 무기: 무당은 방울과 부채

const armKey = (d) => [d.shoulderW, d.shoulderY, d.upperArm, d.foreArm].map((v) => Math.round(v * 1000)).join();
// 첫 무기의 자세 묶음. ik 직업은 무기의 자리로 적은 자세를 몸에 맞춰 푼다
function kitOf(def, dims) {
  const solve = (o) => (def.ik && o ? poseArms(o, dims, null) : o);
  return { stance: solve(def.stance) || NPC_STANCE, calm: solve(def.calm), gait: def.gait, runOver: solve(def.runOver) };
}

class Character extends Figure {
  constructor(body, def, key, classId, scale = 1) {
    const kit = kitOf(def, body.dims);
    super(body, { scale, ...kit });
    this.ik = !!def.ik;              // 첫 무기도 팔을 풀어 쥐는 직업(무당)
    this.classId = classId;
    this.def = def;
    this.two = 0;                    // 1 = 둘째 무기를 쥔 자세
    this.weaponKind = classId ? def.weapon : null;
    this.weaponCode = '';
    this.body = body;
    body.refs = (body.refs || 0) + 1;
    body.used = ++useClock;
    this.weaponMeshes = [];
    this._setKey = key;
    this._actionSet = getActionSet(def.ik ? key + ':1:' + armKey(body.dims) : key);
    this._stanceOver = kit.stance; this._kit0 = kit;
    if (this.ik) this._armQ = new ArmSpring(this);
    this._fallbackName = FALLBACK[classId] || 'hit';
    this.rod = null;
    this._idleT = 5 + Math.random() * 9;
    this._grips = !!def.spec.hands;
    this._weaponHidden = false;
    this.weaponTip = new THREE.Object3D();
    this.rodTip = new THREE.Object3D();
    this.rodTip.position.set(0, GRIP_Y, 2.3);
    this.bones[this.I.handR].add(this.rodTip);
    this.bones[this.I[handsOf(this.weaponKind)[0]]].add(this.weaponTip);
    this.weaponTip.position.set(0, GRIP_Y, 0);
    this._handsFor(this.weaponKind);
  }

  // 무기에 맞춰 손을 쥐거나 편다
  _handsFor(kind) {
    const both = kind === 'glaive' || kind === 'spear' || kind === 'fan' || kind === 'chain' || kind === 'dagger' || kind === 'bell' || kind === 'flag';
    for (const Ln of ['L', 'R']) {
      const g = this.bones[this.I['handG' + Ln]], o = this.bones[this.I['handO' + Ln]];
      if (!g) continue;
      const on = both || handsOf(kind).includes('hand' + Ln);
      g.scale.setScalar(on ? 1 : 0.001); o.scale.setScalar(on ? 0.001 : 1);
    }
  }

  // 감정 표현을 하는 동안 손을 편다. on: true 두 손, 'L' 왼손만(오른손은 주먹), 'V' 오른손은 브이, false 두 주먹, undefined 본디대로
  _openHands(on) {
    this._opened = on !== undefined;
    const v = on === 'V' && this.I.handOR !== undefined;
    if (v && !this.vee) { this.vee = new THREE.Mesh(vHand(this.body), this.material); this.vee.castShadow = true; addOutline(this.vee, this.outlineMat || outlineMaterial()).visible = !this._stealth && this._outlineOn !== false; this.bones[this.I.handR].add(this.vee); }
    if (this.vee) this.vee.visible = v;
    if (!this._opened) { this._handsFor(this.weaponKind); return; }
    for (const Ln of ['L', 'R']) {
      const g = this.bones[this.I['handG' + Ln]], o = this.bones[this.I['handO' + Ln]], op = on === true || on === Ln || (on === 'V' && Ln === 'L');
      if (g) { g.scale.setScalar(op || (v && Ln === 'R') ? 0.001 : 1); o.scale.setScalar(op ? 1 : 0.001); }
    }
  }

  // 둘째 무기로 바꿔 쥔다(또는 되돌린다)
  setStance(two) {
    two = two ? 1 : 0;
    if (!this.classId || two === this.two) return;
    this.two = two;
    const L = two ? SECOND_LOOK[this.classId] : null, base = this.def;
    if (!this._kits) this._kits = [this._kit0, null];
    if (two && !this._kits[1]) {
      const S = SECOND_LOOK[this.classId], solve = (o, hold) => poseArms(o, this.dims, hold);
      const st = solve(S.stance, S.hold ?? null);
      this._kits[1] = { stance: st, calm: solve(S.calm, null), gait: S.gait, runOver: solve(S.runOver, null) };
      this._actionSet2 = getActionSet(this._setKey + ':2:' + armKey(this.dims));
    }
    // 팔은 사원수로 움직이던 것이니, 되돌릴 때는 지금 모습의 각도로 옮겨 적는다
    const ik = two || this.ik;
    if (!ik && this._armQ) for (const i of this._armQ.i) { const r = this.bones[i].rotation; this.P[i * 3] = r.x; this.P[i * 3 + 1] = r.y; this.P[i * 3 + 2] = r.z; }
    this._armQ = ik ? new ArmSpring(this) : null;
    this.setKit(this._kits[two]);
    this.hold = L?.hold ?? null; this.holdRange = L?.range;
    this._gripW = 0; this._gripZ = this.hold || 0;
    this.weaponKind = L ? L.weapon : base.weapon;
    this._handsFor(this.weaponKind);
    this.bones[this.I[handsOf(this.weaponKind)[0]]].add(this.weaponTip);
    if (this.weaponKind === 'chain') this.chain ||= new Chain(this); else { this.chain?.dispose(); this.chain = null; }
    const code = this.weaponCode; this.weaponCode = ''; this.setWeapon(code || 1);
    // 하던 동작은 앞 자세의 것이니 거둔다(곧 바꿔 쥐는 동작이 이어진다)
    this.alertT = 4.5;
  }

  applyPose(P, groundW) {
    super.applyPose(P, groundW);
    if (!this._armQ) return;
    if (this.dead || this.ride || this.sit || this.action?.def.emote) { for (const [n, i] of this._armQ.i.entries()) { this._armQ.q[n].copy(this.bones[i].quaternion); this._armQ.v[n].set(0, 0, 0); } return; }
    const a = this.action;
    this._armQ.step(P, this.D, a?.def, a ? Math.min(1, (a.t + LEAD) / a.dur) : 0, this._aw, lagCoefs(this._dt), this._lagMap);
  }

  // 긴 무기는 왼손을 자루에 붙인다
  _gripShaft(dt) {
    const a = this.action, u = a ? Math.min(1, a.t / a.dur) : 0;
    let w = 0, at = this.hold;
    if (this.dead || this.ride || this.sit || this._weaponHidden) w = 0;
    else if (a && !a.def.top) { if (a.def.grip) { const g = gripAt(a.def.grip, u); w = g == null ? 0 : 1; at = g ?? at; } }
    else w = (1 - this.calmW) * Math.max(0, 1 - this.move * 1.8);
    this._gripW += (w - this._gripW) * (1 - Math.exp(-dt * 18));
    if (this._gripW < 0.01) { this._gripZ = at; return; }
    const I = this.I, b = this.bones, B = this._gripB ||= Object.fromEntries(['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'].map((n) => [n, b[I[n]]]));
    this._gripZ = gripLeft(B, this._gripW, this._gripZ, at, this.holdRange[0], this.holdRange[1], dt);
  }

  afterUpdate(dt) {
    super.afterUpdate(dt);
    if (this.silks) for (const s of this.silks) s.update(dt);
    if (!this.two) return;
    if (this.hold != null) this._gripShaft(dt);
    const a = this.action, d = a?.def.drop;           // 던진 무기는 잠깐 손에서 사라진다
    if (!!d !== !!this._dropping || d) { const off = !!d && a.t / a.dur >= d[0] && a.t / a.dur < d[1]; if (off !== this._dropped) { this._dropped = off; this._applyWeaponVis(); } this._dropping = d; }
    this.chain?.update(dt, a);
  }

  // 무기에 매단 비단(무당의 오방기·방울·부채)
  _silk(code) {
    const want = SILK_KINDS[this.weaponKind] || [];
    if (this.silks && this.silks.some((s) => !want.includes(s.kind))) { for (const s of this.silks) s.dispose(); this.silks = null; }
    if (!want.length) return;
    this.silks ||= want.map((k) => new Silk(this, k));
    for (const s of this.silks) s.setWeapon(code);
  }

  // 한참 가만히 서 있으면 직업에 맞는 잔동작을 한다
  update(dt) {
    const a = this.action;
    this._dt = Math.min(0.1, dt > 0 ? dt : 0);
    if (a && (a.def.top || a.def.emote) && (this.moveTarget > 0 || this.dead)) this.stop();
    if (a || this.ride || this.move > 0 || this.calmW < 0.98 || this.dead || this._stealth) this._idleT = Math.max(this._idleT, 4);
    else if ((this._idleT -= dt) <= 0) {
      this._idleT = 9 + Math.random() * 11;
      const idle = (this.two ? SECOND_IDLE : IDLES)[this.classId];
      this.play(idle && Math.random() < 0.7 ? idle : 'idleLook', 2.6 + Math.random() * 0.8);
    }
    super.update(dt);
  }

  // 감정 표현(shared/emotes.js). at: 춤의 박자를 맞출 시각(초). 손에 물건을 든 마을 사람은 팔 대신 고개로 답한다
  emote(id, at = 0) {
    const e = EMOTE[id];
    if (!e || this.dead || this.ride) return false;
    this.play('e_' + id, e.dur);
    if (!this.action) return false;
    if (this.action.def.dance) this.action.t = at % (BEAT * 64);
    this.setExpr(e.face);
    return true;
  }
  get emoting() { return this.action?.def.emote ? this.action.name.slice(2) : ''; }

  // 말하는 몸짓. 손에 물건을 든 사람은 고개만 끄덕인다
  gesture(dur = 1.7) { if (!this.action && !this.dead) this.play(this._grips ? 'nod' : 'talk', dur); }

  resolveAction(name) {
    const set = this.two ? this._actionSet2 : this._actionSet, ik = this.two || this.ik;
    let a = set.get(name);
    if (a === undefined) {
      let def = ACTIONS[name]?.emote ? ACTIONS[name] : this.two ? ACTIONS2[name] || ACTIONS[name] || ACTIONS2[SECOND_FALLBACK[this.classId]] : ACTIONS[name] || ACTIONS[this._fallbackName];
      if (def && ik && !def.emote) def = armsOf(def, this.dims, this.two ? this.hold : null);
      a = def ? compileAction(this.rig, def.calm ? this.calm : this.stance, def) : null;
      if (ik) armTrack(a, this.I);
      set.set(name, a);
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

  // 강화의 빛(aura.js): e 는 무기의 강화 수
  setGlow(e = 0) { if (e === this.weaponGlow) return; this.weaponGlow = e; this._aura(); }
  _aura() { for (const m of this.weaponMeshes) if (!m.userData.glow) setAura(m, this._stealth ? 0 : this.weaponGlow || 0); this.chain?.setGlow?.(this.weaponGlow || 0); }

  // 무기 겉모습: '1'~'6' 단계 또는 꾸미기 무기의 이름
  // 등에 진 문파 큰기의 문장. 큰기를 지지 않았으면 아무 일도 없다
  setFlag(em) {
    const i = this.I.gflag; if (i === undefined) return; const e = em || plainFlag(), key = e.join(); if (key === this._flagKey) return; this._flagKey = key;
    if (!this.flagMat) { this.flagMat = flagMaterial(e); if (this._stealth) setVeil(this.flagMat, this.material.opacity); this._mats.push(this.flagMat); hangFlag(this.bones[i], this.flagMat); } else this.flagMat.map = flagTexture(e, 'back');
  }

  setWeapon(code) {
    if (!this.weaponKind) return;
    code = String(code || 1);
    if (code === this.weaponCode) return;
    this.weaponCode = code;
    for (const m of this.weaponMeshes) m.removeFromParent();
    this.weaponMeshes = [];
    const first = buildWeapon(this.weaponKind, code);
    for (const [n, h] of handsOf(this.weaponKind).entries()) {
      const w = n && OFFHAND[this.weaponKind] ? buildWeapon(OFFHAND[this.weaponKind], code) : first;
      // 무기는 쇠 광택이 도는 재질을 따로 쓴다(번쩍임·은신은 몸과 함께 바뀐다)
      if (!this.weaponMat) {
        this.weaponMat = makeToon({ wx: false, rim: 0.55, spec: { k: 0.42, p: 18 } });
        if (this._stealth) setVeil(this.weaponMat, this.material.opacity);
        this._mats.push(this.weaponMat);
      }
      const mesh = new THREE.Mesh(w.geometry, this.weaponMat);
      mesh.castShadow = true;
      addOutline(mesh, outlineMaterial()).visible = !this._stealth && this._outlineOn !== false;
      this.bones[this.I[h]].add(mesh); mesh.userData.hand = n;
      this.weaponMeshes.push(mesh);
      if (w.glow) {
        const g = new THREE.Mesh(w.glow, glowMaterial());
        g.userData.glow = true; g.userData.hand = n;
        this.bones[this.I[h]].add(g);
        this.weaponMeshes.push(g);
      }
    }
    this.weaponTip.position.set(0, GRIP_Y, first.tipZ);
    this.chain?.setWeapon(code); this._silk(code); this._aura();
    if (this.ride) this._stow(true);
    this._applyWeaponVis();
  }

  // 말을 타면 무기를 등에 멘다
  setRide(ride) {
    const was = !!this.ride;
    super.setRide(ride);
    if (!!ride !== was) { this._stow(!!ride); this._applyWeaponVis(); }
  }
  _stow(on) {
    const hands = handsOf(this.weaponKind); this._stowed = !!on;
    this.weaponMeshes.forEach((m) => {
      const h = m.userData.hand, q = STOW[h && OFFHAND[this.weaponKind] || this.weaponKind];
      m.removeFromParent();
      if (!on) { m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); this.bones[this.I[hands[h]]].add(m); return; }
      const sx = h ? -1 : 1;
      m.position.set(q.p[0] * sx, q.p[1], q.p[2]); m.rotation.set(q.r[0], q.r[1] * sx, q.r[2] * sx, 'YXZ');
      this.bones[this.I[q.bone]].add(m);
    });
    if (this.silks) this._applyWeaponVis();
  }

  _applyWeaponVis() {
    for (const m of this.weaponMeshes) m.visible = !this._weaponHidden && !this._dropped && !(this._stealth && m.userData.glow);
    this.chain?.show(!this._weaponHidden && !this.ride);
    if (this.silks) for (const s of this.silks) s.show(!this._weaponHidden && !this._dropped && !this.ride && !this._stowed);
  }

  onStealth() { this._applyWeaponVis(); this._aura(); this.onOutline(!this._stealth && this._outlineOn !== false); }

  onOutline(on) {
    for (const m of this.vee ? [...this.weaponMeshes, this.vee] : this.weaponMeshes) for (const c of m.children) if (c.userData.outline) c.visible = on;
    this.chain?.setOutline(on);
  }

  onAction(def) {
    if (this.classId) this.alertT = def.calm ? 0 : 4.5;       // 싸움 동작을 하면 한동안 싸움 자세를 지킨다
    this._weaponHidden = !!def.hideWeapon;
    if (def.open !== undefined || this._opened) this._openHands(def.open);
    if (!def.emote && this.expr) this.setExpr('');
    if (!!def.sit !== !!this._satDown) { this._satDown = !!def.sit; this.setSit(def.sit ? { h: this.long ? 0.1 : 0.02, low: true, easy: true } : null); }
    this._applyWeaponVis();
    if (def.showRod) {
      if (!this.rod) {
        this.rod = new THREE.Mesh(getRodGeometry().clone(), this.material);
        this.rod.castShadow = true;
        this.bones[this.I.handR].add(this.rod);
      }
      this.rod.visible = true;
    } else if (this.rod) this.rod.visible = false;
    if (this.tool) this.tool.visible = false;
    if (def.tool) {
      if (this.tool?.userData.kind !== def.tool) {
        this.tool?.removeFromParent();
        this.tool = new THREE.Mesh(getToolGeometry(def.tool), this.material);
        this.tool.castShadow = true; this.tool.userData.kind = def.tool;
        addOutline(this.tool, outlineMaterial());
        this.bones[this.I.handR].add(this.tool);
      }
      this.tool.visible = true;
    }
  }
  // 박자에 맞춘 내리침. on: 이제부터 저 혼자 되풀이하지 않고 칠 때만 내리친다
  beatMode(on) { this.beating = on; this.strikeAt = null; }
  strike() { this.strikeAt = this._actT || 0; }

  // 낚싯대가 to(세계 좌표) 쪽으로 휜다. k 0 곧음 … 1 크게
  bendRod(k, to = null) {
    const rod = this.rod;
    if (!rod?.visible) { this.rodTip.position.set(0, GRIP_Y, 2.3); return; }
    const pos = rod.geometry.attributes.position, base = (rod.userData.base ||= pos.array.slice());
    let dx = 0, dy = -1;
    if (to) { _rod.copy(to); rod.worldToLocal(_rod); _rod.y -= GRIP_Y; const l = Math.hypot(_rod.x, _rod.y) || 1; dx = _rod.x / l; dy = _rod.y / l; }
    const bend = (z) => { const t = Math.max(0, z / 2.3); return k * 0.95 * t * t * (0.55 + 0.45 * t); };
    for (let i = 0; i < pos.count; i++) { const z = base[i * 3 + 2], b = bend(z); pos.setXYZ(i, base[i * 3] + dx * b, base[i * 3 + 1] + dy * b, z - b * b * 0.42); }
    pos.needsUpdate = true;
    const b = bend(2.3); this.rodTip.position.set(dx * b, GRIP_Y + dy * b, 2.3 - b * b * 0.42);
  }

  onActionEnd() {
    this._weaponHidden = false;
    if (this._opened) this._openHands(undefined);
    if (this.expr) this.setExpr('');
    if (this._satDown) { this._satDown = false; this.setSit(null); }
    this._applyWeaponVis();
    if (this.rod) this.rod.visible = false;
    if (this.tool) this.tool.visible = false;
  }

  dispose() {
    this.chain?.dispose(); for (const s of this.silks || []) s.dispose();
    super.dispose();
    if (this.body) { this.body.refs--; this.body = null; trimBodies(); }
  }
}

export const CHARACTER_ANIMS = Object.keys(ACTIONS);
export const SECOND_ANIMS = Object.keys(ACTIONS2);
export const NPC_LOOKS = Object.keys(NPC_LOOK);

const variantOf = (seed) => ((seed | 0) >>> 0) % SKINS.length;
// 전설 등급이 내는 빛(끝의 's')은 몸이 아니라 기운으로 그린다(relicfx.js)
const lookOf = (look, cid, weaponTier) => { const L = parseLook(typeof look === 'string' ? look : String(weaponTier || 1)); for (const s of ['weapon', 'head', 'body', 'feet', 'acc']) if (/^\d+s$/.test(L[s])) L[s] = L[s].slice(0, -1); L.fc = renewFace(L.fc, cid); return L; };
// 키는 몸을 통째로 늘이고 줄일 뿐이라 몸을 새로 만들지 않는다
const shapeCode = (fc) => (fc ? fc[0] + '_' + fc.slice(2) : '');
// 무기와 키를 뺀 겉모습이 같으면 같은 몸을 쓴다
const bodyKey = (cid, variant, L) => ['cls:' + cid, variant, L.head, L.face, L.body === '1' ? '' : L.body, L.back, L.feet, L.acc, shapeCode(L.fc), L.dye].join(':') + (toonReady() ? '' : ':early');

// 이 차림의 몸이 이미 만들어져 있는가(없으면 만드는 데 시간이 조금 걸린다)
export function bodyReady({ classId, look, seed = 0 }) { return bodyCache.has(bodyKey(classId, variantOf(seed), lookOf(look, classId))); }
// 지금 몸을 그대로 쓸 수 있는가(무기만 바뀌었을 때)
export function sameBody(model, look, seed = 0, fine = 0) { const L = lookOf(look, model.classId); return model.body?.key === bodyKey(model.classId, variantOf(seed), L) + (fine ? ':fine' : '') && model.scale === scaleOf(parseFace(L.fc)); }

// 꾸미기 화면에서 얼굴을 빚는 동안: 몸을 새로 짓지 않고 머리통과 얼굴 그림만 고친다. model 은 solo 로 만든 것이어야 한다
export function reface(model, look, seed = 0, live = false) {
  const L = lookOf(look, model.classId), def = CLASS_LOOK[model.classId], fc = parseFace(L.fc);
  if (!fc || !/:solo/.test(model.body?.key)) return false;
  const spec = dressSpec({ ...def, spec: applyFace({ ...def.spec }, fc) }, L, model.classId); spec.skin ||= SKINS[variantOf(seed)]; spec.fine = model.body.fine;
  if (!refaceBody(model.body, spec, live)) return false; model.real?.refresh(); model.body.key = model.body.key.replace(/:solo.*$/, '') + ':solo' + ++soloNo;
  return true;
}
let soloNo = 0;
// fine: 얼굴과 머리카락을 더 촘촘하게 짓는다(가까이에서 보는 꾸미기 거울), solo: 다른 모델과 몸을 나눠 쓰지 않는다
export function createCharacter({ classId = 'swordsman', look = null, weaponTier = 1, npcLook = null, seed = 0, two = 0, fine = 0, solo = 0, real = null } = {}) {
  const npc = npcLook ? (NPC_LOOK[npcLook] ? npcLook : 'villager_f') : null;
  const cid = CLASS_LOOK[classId] ? classId : 'swordsman';
  const def = npc ? NPC_LOOK[npc] : CLASS_LOOK[cid];
  const variant = variantOf(seed), L = npc ? null : lookOf(look, cid, weaponTier);
  const key = (npc ? 'npc:' + npc + ':' + variant : bodyKey(cid, variant, L)) + (fine ? ':fine' : '') + (solo ? ':solo' + ++soloNo : '') + (real ? ':r' + JSON.stringify(real) : '');
  const fc = L && (parseFace(L.fc) || firstFace(cid, variant));      // 아직 고르지 않은 사람은 직업의 첫 모습
  let body = bodyCache.get(key);
  if (!body) {
    const spec = npc ? { ...def.spec } : dressSpec({ ...def, spec: applyFace({ ...def.spec }, fc) }, L, cid);
    if (fine) spec.fine = 1;
    if (solo) spec.solo = 1; if (real) spec.real = real;
    if (!spec.skin) spec.skin = SKINS[variant];
    if (!spec.hair) spec.hair = HAIRS[variant];
    if (npc && !spec.real) spec.real = folkReal(spec, npc, def.spec.skin ? 0 : variant);
    body = buildBody(spec);
    holdFace(body.face);
    body.key = key; body.keep = !!npc; body.fine = fine; body.solo = solo; body.stance = (spec.frame || 'slim') + (spec.build || 'm');
    bodyCache.set(key, body);
  }
  // 동작은 본의 수가 같은 몸끼리 나눠 쓴다(흔들리는 장식 본은 늘 뒤에 붙는다)
  const model = new Character(body, def, (npc || cid) + ':' + body.rig.count + ':' + body.stance, npc ? null : cid, npc ? def.scale || 1 : scaleOf(fc));
  if (!npc) { model.setWeapon(L.weapon || '1'); model.setGlow(L.glow); model.setFlag(null); }
  if (!npc && two) { model.setStance(1); model.alertT = 0; model._bridge = null; }
  return model;
}
