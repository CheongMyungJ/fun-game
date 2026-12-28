// 도깨비 밤장 사람들(npcLook 'dk_*')과 혹 둘 달린 영감. 사람 꼴이지만 살빛이 저마다 다르고, 뿔이나 엄니나 불꽃 눈이 한 군데씩 어긋나 있다
import * as THREE from 'three';

const PI = Math.PI;
const at = (bone, x, y, z, o = {}) => ({ bone, pos: [x, y, z], ...o });
// 이마의 외뿔: 마디가 지며 끝이 밝다
function horn(B, ctx, x, len, r, c0, c1, lean = 0.2) {
  const R = ctx.d.headR, h = ctx.hc, n = 8, P = (u) => [h[0] + (x + x * u * 0.4) * R, h[1] + (0.74 + u * len) * R, h[2] + (0.74 + lean * Math.sin(u * 1.6)) * R];
  B.sweep(Array.from({ length: n + 1 }, (_, i) => ({ p: P(i / n), r: R * r * (1 - Math.pow(i / n, 1.3) * 0.86) * (i % 2 ? 1.1 : 1), col: i / n < 0.35 ? c0 : i / n < 0.7 ? '#e8b070' : c1 })), { seg: 9, bone: 'head', capStart: 'round', capEnd: 'round' });
}
// 아랫입술 위로 솟은 엄니
function tusk(B, ctx, x, len = 0.17, y = 0.88, w = 1) { const R = ctx.d.headR, h = ctx.hc, dn = ctx.sk.map ? 0.13 : 0, p = (u) => [h[0] + x * R * (1 + u * 0.2), h[1] - (y + dn - u * len) * R, h[2] + (0.9 + (0.88 - y) * 0.45 + u * 0.05) * R]; B.sweep([0, 0.4, 0.75, 1].map((u) => ({ p: p(u), r: R * 0.058 * w * (1 - u * 0.86), col: '#fff8e6' })), { seg: 7, bone: 'head', capStart: 'round', capEnd: 'round' }); }
// 불길처럼 뻗친 머리채: 정수리에서 뒤통수까지 굵은 가닥이 제멋대로 선다
function mane(B, ctx, n, len, c0, c1, o = {}) {
  const R = ctx.d.headR, h = ctx.hc, G = 2.39996;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, el = 1.5 - t * (o.low ?? 1.75), az = i * G + PI, ce = Math.cos(el), dir = [Math.sin(az) * ce, Math.sin(el), Math.cos(az) * ce]; if (dir[2] > 0.42 && dir[1] < 0.86) continue;      // 얼굴은 비워 둔다
    const l = len * (0.72 + 0.5 * Math.abs(Math.sin(i * 12.9))) * R, w = R * (o.w ?? 0.2) * (0.8 + 0.4 * Math.abs(Math.sin(i * 7.1))), P = (u) => [h[0] + dir[0] * (R * 1.0 + l * u), h[1] + 0.06 * R + dir[1] * (R * 1.02 + l * u * 0.72) + l * 0.55 * u * u, h[2] + dir[2] * (R * 0.98 + l * u) - l * 0.22 * u * u];
    B.sweep([0, 0.3, 0.6, 0.85, 1].map((u) => ({ p: P(u), rx: w * (1 - Math.pow(u, 1.5) * 0.94), rz: w * 0.62 * (1 - Math.pow(u, 1.5) * 0.92), col: u < 0.55 ? c0 : c1 })), { seg: 7, bone: 'head', ref: [dir[2], 0, -dir[0] + 0.01], capStart: 'round', capEnd: 'round' });
  }
}
// 뾰족한 귀 끝
function pointy(B, ctx, col, len = 0.42) { const R = ctx.d.headR, h = ctx.hc; for (const s of [1, -1]) B.sweep([0, 0.35, 0.7, 1].map((u) => ({ p: [h[0] + s * (0.96 + u * len) * R, h[1] + (0.04 + u * len * 0.9) * R, h[2] - (0.02 + u * 0.18) * R], rx: R * 0.13 * (1 - u * 0.9), rz: R * 0.07 * (1 - u * 0.8), col })), { seg: 8, bone: 'head', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' }); }
// 허리에 맨 호랑이 가죽 한 자락
function hide(B, a0, a1, len) { for (let i = 0; i < 9; i++) { const a = a0 + ((a1 - a0) * i) / 8, l = len * (0.86 + 0.14 * Math.sin(i * 2.4)); B.box(0.052, l, 0.012, i % 3 === 1 ? '#3a2620' : i % 3 ? '#f0a838' : '#ffd890', at('hips', Math.sin(a) * 0.222, -0.03 - l / 2, Math.cos(a) * 0.205, { rot: [-0.1, a, 0] })); } }

export const GOBLINS = {
  // 털보: 씨름판 터줏대감. 벽돌빛 큰 몸, 불길 같은 머리와 수염, 청홍 샅바
  dk_teol: {
    scale: 1.34,
    spec: {
      build: 'm', frame: 'hero', imp: 'M', skin: '#d97a5c', hair: '#8a3a1e', hair2: '#e0762e', hairHi: '#ffb45a', eye: '#ffd23e', brow: '#5e2412', hairdo: { back: 'wolf', bang: 'up', vol: 1.25 }, beard: '#8a3a1e',
      face: { smile: 0.06, beard: 'full', browW: 0.1, browArch: 0.02, nose: 1.2, blush: 0.2 }, skull: { jaw: 0.12, cheek: 0.05 },
      bodyK: { sh: 1.12, limb: 1.5, waist: 1.5, hip: 1.32, belly: 0.9, bust: 0.8 }, dimK: { headR: 1.3, thigh: 0.74, shin: 0.72, shoulderW: 1.2, hipW: 1.24, neckY: 0.9 },
      coat: '#f3ead6', coat2: '#e0d2b4', coatLen: 0, trim: '#c8b48a', pants: '#f3ead6', legWrap: '#d97a5c', boots: '#c8a45a', sleeve: 'bare', bracer: '#6a3a24', sash: '#c8302a', sashTails: 0,
      extras(B, ctx) {
        mane(B, ctx, 30, 0.95, '#a04620', '#ff9a3a', { w: 0.24 }); horn(B, ctx, 0, 0.6, 0.19, '#5a2a20', '#fff0c8'); tusk(B, ctx, 0.2, 0.24); tusk(B, ctx, -0.2, 0.24); pointy(B, ctx, '#d97a5c', 0.34);
        // 샅바: 푸른 띠와 붉은 띠, 옆에 큰 매듭
        for (const [y, c, r] of [[-0.055, '#2f62c0', 0.196], [-0.02, '#d8302a', 0.2]]) B.add(new THREE.TorusGeometry(r, 0.021, 8, 34), c, at('hips', 0, y, 0.004, { rot: [PI / 2, 0, 0], scale: [1.06, 0.93, 1.25] }));
        B.orb(0.05, '#d8302a', at('hips', 0.2, -0.04, 0.06, { scale: [0.8, 1, 1] }), 12, 9); for (const [r, l] of [[0.25, 0.26], [-0.15, 0.2]]) B.box(0.05, l, 0.014, '#d8302a', at('hips', 0.21 + r * 0.1, -0.05 - l / 2, 0.075, { rot: [0.1, 0.5, r] }));
        // 가슴 털 몇 가닥과 목걸이의 엄니
        for (let i = 0; i < 9; i++) { const a = -0.95 + i * 0.24; B.cone(0.014, 0.06, 5, i % 2 ? '#fff4dc' : '#e6d6ae', at('chest', Math.sin(a) * 0.105, 0.105 - Math.cos(a) * 0.075, 0.13 + Math.cos(a) * 0.02, { rot: [PI, 0, -a * 0.4] })); }
      },
    },
    stance: { armL: [0.06, 0, 0.46], foreL: [-1.25, -1.0, 0], armR: [0.06, 0, -0.46], foreR: [-1.25, 1.0, 0], legL: [0, 0.12, 0.13], legR: [0, -0.12, -0.13], spine: [-0.05, 0, 0] },
    gait: { stride: 0.8, kick: 0.5, arm: 0.8 },
  },
  // 방울이: 하늘빛 살결의 장구잽이. 두 갈래 머리에 방울, 색동 소매
  dk_bang: {
    scale: 0.96,
    spec: {
      hands: { R: 'grip', L: 'grip' },
      build: 'f', imp: 'A', skin: '#a9d8e6', hair: '#2c4a9a', hair2: '#6a9ae8', hairHi: '#bfe0ff', eye: '#ff8a3a', hairdo: { back: 'twin', bang: 'see', tip: '#ffd23e' }, face: { smile: 0.05, blush: 0.5, lip: '#e2607a' }, kin: 'dokkaebi', dimK: { headR: 1.26, thigh: 0.84, shin: 0.82 },
      skirt: '#f0c43a', skirtFlare: 0.38, skirtLen: 0.9, coat: '#e2443a', coat2: '#f06a52', trim: '#ffffff', ribbon: '#2f62c0', hem: '#e2443a', sleeve: 'striped', stripes: ['#e2432e', '#ffd23e', '#4fae5c', '#ffffff', '#3f7fdc', '#ff8fae'], cuff: '#ffffff', boots: '#f6f3ea',
      extras(B, ctx) {
        pointy(B, ctx, '#a9d8e6', 0.4); const R = ctx.d.headR, h = ctx.hc;
        for (const s of [1, -1]) for (const [dy, r] of [[0, 0.03], [-0.045, 0.024]]) { B.orb(r, '#ffd84a', at('head', h[0] + s * R * 1.12, h[1] + R * 0.52 + dy, h[2] - R * 0.35), 10, 8); B.box(r * 1.5, r * 0.22, r * 2.02, '#9a6a1a', at('head', h[0] + s * R * 1.12, h[1] + R * 0.52 + dy - r * 0.3, h[2] - R * 0.35)); }
        // 허리의 장구채 두 자루
        for (const [s, c] of [[1, '#c9a25a'], [-1, '#8a5c34']]) B.tube([0.15 * s, -0.02, 0.1], [0.19 * s, -0.24, 0.13], 0.008, 0.006, 7, c, { bone: 'hips' });
      },
    },
    stance: { armL: [-0.45, 0, 0.35], foreL: [-1.15, -0.4, 0], armR: [-0.45, 0, -0.35], foreR: [-1.15, 0.4, 0], spine: [-0.02, 0, 0.03], head: [0, 0.06, 0.09] },
    gait: { stride: 0.86, kick: 0.6 },
  },
  // 물렁이: 저울을 보는 둥근 도깨비. 이끼빛 살갗에 패랭이, 비늘 앞치마
  dk_mul: {
    scale: 1.16,
    spec: {
      build: 'm', imp: 'M', skin: '#8ecba4', hair: '#23504a', hair2: '#4a9a86', eye: '#f2c83a', hairdo: { back: 'short', bang: 'down' }, face: { smile: 0.05, blush: 0.32, browArch: 0.09, nose: 1.15, lip: '#3f8a76' }, skull: { cheek: 0.13, jaw: 0.16, chin: -0.06 },
      bodyK: { belly: 1.6, sh: 1.06, waist: 1.6, hip: 1.5, limb: 1.4 }, dimK: { headR: 1.3, thigh: 0.72, shin: 0.7, shoulderW: 1.08, hipW: 1.24, neckY: 0.86 },
      coat: '#35688a', coat2: '#28506e', coatLen: 0.3, coatFlare: 0.26, trim: '#d8efe6', sash: '#e8a23a', sashLen: 0.3, pants: '#d8d2b8', legWrap: '#8ecba4', boots: '#c8a45a', sleeve: 'bare', bracer: '#d8efe6', hat: 'paeraengi',
      extras(B, ctx) {
        tusk(B, ctx, 0.2, 0.17, 0.76, 0.8); tusk(B, ctx, -0.2, 0.17, 0.76, 0.8); pointy(B, ctx, '#8ecba4', 0.4);
        // 비늘 앞치마와 허리에 꿴 물고기 두 마리
        for (let r = 0; r < 5; r++) for (let i = 0; i < 5 - (r % 2); i++) B.orb(0.034, ['#cfe8f0', '#a8d0e0', '#e8f6f8'][(r + i) % 3], at('hips', (i - (4 - (r % 2)) / 2) * 0.054, 0.02 - r * 0.042, 0.232 - r * 0.001, { scale: [1, 0.85, 0.3], rot: [-0.12, 0, 0] }), 8, 6);
        for (const [s, c, c2] of [[-0.2, '#e07a5a', '#ffd0a8'], [-0.235, '#7a9ab8', '#dcecf4']]) { const z = s === -0.2 ? 0.1 : 0.03; B.orb(0.036, c, at('hips', s, -0.16, z, { scale: [0.55, 1.9, 1], color2: c2 }), 10, 8); B.cone(0.034, 0.05, 4, c, at('hips', s, -0.25, z, { scale: [0.4, 1, 1.2] })); B.tube([s, -0.02, z], [s, -0.1, z], 0.004, 0.004, 4, '#c8a45a', { bone: 'hips' }); }
      },
    },
    stance: { armL: [-0.22, 0, 0.3], foreL: [-1.2, -0.75, 0], armR: [-0.22, 0, -0.3], foreR: [-1.2, 0.75, 0], spine: [-0.06, 0, 0] },
    gait: { stride: 0.72, kick: 0.4 },
  },
  // 그믐밤: 그림자를 맡는 도깨비. 자줏빛 긴 머리가 한쪽 눈을 가리고, 밤을 두른 듯한 옷에 초승달
  dk_geu: {
    scale: 1.1,
    spec: {
      build: 'f', frame: 'slim', imp: 'C', skin: '#c4b4e0', hair: '#2a1f44', hair2: '#6a4aa8', hairHi: '#c8a8ff', eye: '#9aff9a', hairdo: { back: 'long', bang: 'comma', tip: '#8a6ae0' }, face: { smile: 0.03, blush: 0.14, lip: '#6a3a8a', lipA: 0.8, tilt: 0.09 }, kin: 'dokkaebi', dimK: { headR: 1.12 },
      skirt: '#241c40', skirtFlare: 0.36, skirtLen: 1.0, coat: '#352a5e', coat2: '#2a2150', coatLen: 0.66, coatFlare: 0.3, trim: '#c9a6ff', ribbon: '#c9a6ff', hem: '#6a4aa8', sash: '#8a6ae0', sashLen: 0.6, sleeve: 'wide', cuff: '#6a4aa8', boots: '#1c1730',
      extras(B, ctx) {
        pointy(B, ctx, '#c4b4e0', 0.55); const pt = [];
        // 가슴의 초승달과 옷에 박힌 별
        for (let i = 0; i <= 12; i++) { const a = -2.0 + (i / 12) * 4 + PI, k = Math.sin((i / 12) * PI); pt.push({ p: [Math.cos(a) * 0.036, 0.06 + Math.sin(a) * 0.036, 0.142 + k * 0.004], r: 0.002 + k * 0.011, col: '#fff0b8' }); } B.sweep(pt, { seg: 7, bone: 'chest', ref: [0, 0, 1], capStart: 'round', capEnd: 'round' });
        for (const [a, y, r] of [[0.5, -0.2, 0.009], [-0.7, -0.3, 0.011], [1.2, -0.36, 0.008], [-0.25, -0.42, 0.01], [2.2, -0.28, 0.01], [-1.8, -0.24, 0.009]]) B.orb(r, '#fff6d8', at('hips', Math.sin(a) * (0.17 - y * 0.16), y, Math.cos(a) * (0.15 - y * 0.16)), 6, 5);
        // 허리에 꿴 그림자 조각들
        for (const [a, l] of [[-1.0, 0.24], [-0.72, 0.3], [-0.44, 0.22]]) { const x = Math.sin(a) * 0.2, z = Math.cos(a) * 0.185; B.box(0.062, l, 0.006, '#0d0a18', at('hips', x, -0.06 - l / 2, z, { rot: [-0.12, a, 0.05] })); B.orb(0.03, '#0d0a18', at('hips', x, -0.045, z, { scale: [1, 1, 0.25], rot: [0, a, 0] }), 9, 7); }
      },
    },
    stance: { armL: [-0.2, 0, 0.18], foreL: [-1.45, -0.95, 0], armR: [-0.5, 0, -0.3], foreR: [-1.65, 0.1, 0], handR: [-0.4, 0, 0.2], spine: [-0.03, 0.08, 0], head: [0.05, -0.08, 0.08] },
    gait: { stride: 0.88, kick: 0.4 },
  },
  // 뚝딱이: 제 키만 한 방망이를 멘 연둣빛 도깨비
  dk_ttuk: {
    scale: 0.94,
    spec: {
      hands: { R: 'grip' },
      build: 'm', imp: 'A', skin: '#b9d878', hair: '#b8402a', hair2: '#ff8a4a', hairHi: '#ffd08a', eye: '#3a6ad0', brow: '#7a2a1a', hairdo: { back: 'spiky', bang: 'up', vol: 1.3 }, face: { smile: 0.065, blush: 0.4, browArch: 0.08 }, dimK: { headR: 1.42, thigh: 0.76, shin: 0.74, hipW: 1.1 }, bodyK: { limb: 1.2, waist: 1.24, belly: 0.4 },
      coat: '#e8b83a', coat2: '#d09a28', coatLen: 0.2, coatFlare: 0.22, trim: '#7a3a1e', sash: '#7a3a1e', sashTails: 0, pants: '#6a4a8a', legWrap: '#f4efe2', boots: '#c8a45a', sleeve: 'bare', bracer: '#7a3a1e',
      extras(B, ctx) {
        mane(B, ctx, 26, 0.8, '#c84a2a', '#ffb45a', { w: 0.21 }); horn(B, ctx, 0.3, 0.4, 0.13, '#7a3a2a', '#fff2c8'); horn(B, ctx, -0.3, 0.4, 0.13, '#7a3a2a', '#fff2c8'); tusk(B, ctx, -0.13, 0.13, 0.72, 0.62); pointy(B, ctx, '#b9d878', 0.46); hide(B, -1.5, 1.5, 0.17);
        // 어깨에 멘 큰 방망이: 금테와 혹
        const P = (t) => [0, -0.045, t], f = { bone: 'handR' };
        B.sweep([[-0.16, 0.022], [0.1, 0.024], [0.3, 0.036], [0.55, 0.074], [0.8, 0.1], [0.94, 0.096], [1.0, 0.06]].map(([t, r], i) => ({ p: P(t), r, col: i < 2 ? '#5a3420' : i % 2 ? '#8a5230' : '#7a4628' })), { seg: 14, bone: 'handR', ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
        for (const [t, r] of [[0.42, 0.062], [0.68, 0.097]]) B.add(new THREE.TorusGeometry(r, 0.013, 7, 22), '#ffcf4a', { ...f, pos: P(t) });
        for (let i = 0; i < 11; i++) { const a = i * 2.4, t = 0.5 + (i / 11) * 0.42; B.orb(0.02, i % 3 ? '#a8683c' : '#ffcf4a', { ...f, pos: [Math.cos(a) * (0.06 + t * 0.045), -0.045 + Math.sin(a) * (0.06 + t * 0.045), t] }, 8, 6); }
      },
    },
    stance: { armR: [-1.05, 0.1, -0.35], foreR: [-1.75, 0.2, 0], handR: [-0.95, 0, 0], armL: [0.05, 0, 0.42], foreL: [-1.3, -1.05, 0], legL: [0, 0.1, 0.1], legR: [0, -0.1, -0.1] },
    gait: { stride: 0.9, kick: 0.8, arm: 0.6 },
  },
  // 꼬마 도깨비: 살굿빛 볼에 외뿔, 샅바만은 어른 것
  dk_kko: {
    scale: 0.86,
    spec: {
      build: 'm', imp: 'A', skin: '#f2b184', hair: '#2f5a4a', hair2: '#6ab08a', eye: '#7a4ad0', hairdo: { back: 'spiky', bang: 'see' }, face: { smile: 0.05, blush: 0.55 }, dimK: { headR: 1.5, thigh: 0.74, shin: 0.72, hipW: 1.1 }, bodyK: { limb: 1.22, waist: 1.3, belly: 0.5 },
      coat: '#6ab0d8', coat2: '#4a90c0', coatLen: 0, trim: '#ffffff', pants: '#f3ead6', legWrap: '#f2b184', boots: '#c8a45a', sleeve: 'bare', bracer: '#ffffff', sash: '#2f62c0', sashTails: 0,
      extras(B, ctx) {
        mane(B, ctx, 24, 0.62, '#3a7a5e', '#a8e08a', { w: 0.2, low: 1.5 }); horn(B, ctx, 0, 0.42, 0.16, '#a85a3a', '#fff2c8'); tusk(B, ctx, 0.1, 0.11, 0.71, 0.6); pointy(B, ctx, '#f2b184', 0.38);
        B.add(new THREE.TorusGeometry(0.165, 0.024, 8, 30), '#d8302a', at('hips', 0, -0.03, 0.004, { rot: [PI / 2, 0, 0], scale: [1.02, 0.95, 1.2] })); B.orb(0.046, '#d8302a', at('hips', 0.165, -0.035, 0.07), 11, 8); for (const [r, l] of [[0.3, 0.2], [-0.2, 0.15]]) B.box(0.042, l, 0.012, '#d8302a', at('hips', 0.175 + r * 0.1, -0.05 - l / 2, 0.085, { rot: [0.1, 0.5, r] }));
      },
    },
    stance: { armL: [0.05, 0, 0.5], foreL: [-1.35, -1.05, 0], armR: [0.05, 0, -0.5], foreR: [-1.35, 1.05, 0], legL: [0, 0.1, 0.11], legR: [0, -0.1, -0.11], spine: [-0.07, 0, 0], head: [-0.05, 0, 0] },
    gait: { stride: 0.9, kick: 0.9 },
  },
  // 김서방: 갓에 흰 도포, 사람과 똑같이 차렸지만 눈이 푸른 불빛이고 신이 짝짝이다
  dk_kim: {
    scale: 1.1,
    spec: {
      build: 'm', frame: 'hero', imp: 'C', skin: '#dfe3f2', hair: '#1c2030', hair2: '#4a5a8a', hairHi: '#a8c4ff', eye: '#30d8f0', brow: '#1c2030', hairdo: { back: 'topknot', bang: 'none', line: 0.6 }, hat: 'gat', hatColor: '#14151c', hatAccent: '#4fd8f0',
      face: { smile: 0.035, blush: 0.06, lip: '#8a90b8', beard: 'mus', tilt: 0.05 }, coat: '#f4f6fb', coat2: '#dfe6f2', dimK: { headR: 1.1 }, coatLen: 0.86, coatFlare: 0.33, trim: '#3a6ad0', hem: '#c4d2ea', sash: '#2f8ab8', sashLen: 0.62, sleeve: 'wide', cuff: '#c4d2ea', pants: '#e8ecf6', boots: '#23262e',
      extras(B, ctx) {
        pointy(B, ctx, '#dfe3f2', 0.24);
        // 갓끈의 푸른 구슬, 허리에 찬 호리병, 손끝에 걸린 부채
        for (let i = 0; i < 11; i++) { const a = -1.15 + i * 0.23; B.orb(0.0125, i % 2 ? '#4fd8f0' : '#e8fbff', at('chest', Math.sin(a) * 0.1, 0.16 - Math.cos(a) * 0.07, 0.115 + Math.cos(a) * 0.028), 8, 6); }
        B.orb(0.05, '#c88a4a', at('hips', -0.2, -0.13, 0.05), 12, 9); B.orb(0.034, '#d89a58', at('hips', -0.2, -0.065, 0.05), 11, 8); B.cyl(0.011, 0.013, 0.026, 8, '#d8302a', at('hips', -0.2, -0.028, 0.05));
        B.box(0.02, 0.16, 0.05, '#f4ecd8', at('handR', 0, -0.05, 0.1, { rot: [1.35, 0, 0] }));
        // 짝짝이 신: 왼발만 짚신
        for (const [n, c] of [['footL', '#d8b468']]) B.orb(0.06, c, at(n, 0, -0.045, 0.055, { scale: [0.95, 0.62, 2.0] }), 12, 8);
      },
    },
    stance: { armL: [0.42, 0, 0.02], foreL: [-0.45, 0.85, 0], armR: [-0.3, 0, -0.25], foreR: [-1.35, 0.55, 0], spine: [-0.05, 0.05, 0], head: [-0.03, 0, 0.04] },
    gait: { stride: 0.9, kick: 0.4, arm: 0.4 },
  },
  // 허구 영감: 혹 떼러 갔다가 하나 더 붙여 온 그 영감. 양쪽 뺨에 혹이 하나씩
  lump: {
    spec: {
      build: 'm', imp: 'E', skin: '#eab891', hair: '#8f877c', hair2: '#c8c0b4', eye: '#4a3a2a', hairdo: { back: 'topknot', bang: 'none', line: 0.6 }, beard: '#d8d0c2', brow: '#bdb4a6', face: { smile: 0.045, blush: 0.4, browArch: 0.08, nose: 1.15 },
      coat: '#c9a86a', coat2: '#a8874c', coatLen: 0.36, coatFlare: 0.25, trim: '#f4ead0', sash: '#6a8a4a', sashLen: 0.26, pants: '#efe6d0', legWrap: '#f4efe2', boots: '#c8a45a', sleeve: 'narrow', bracer: '#f4ead0', hat: 'headband', hatColor: '#5a7a4a',
      extras(B, ctx) {
        const R = ctx.d.headR, h = ctx.hc;
        for (const [s, r, y] of [[1, 0.5, -0.66], [-1, 0.42, -0.6]]) { const p = [h[0] + s * R * 0.86, h[1] + y * R, h[2] + R * 0.34]; B.orb(R * r, '#e8b08a', at('head', ...p, { scale: [0.9, 1.1, 0.95], color2: '#f1c09c' }), 18, 13); for (const [dx, dy, dz] of [[0.5, 0.5, 0.6], [0.7, -0.1, 0.6], [0.35, -0.55, 0.7]]) B.orb(R * 0.035, '#d8946e', at('head', p[0] + s * dx * R * r * 0.9, p[1] + dy * R * r * 1.05, p[2] + dz * R * r * 0.9), 6, 5); }
        // 허리의 묵 그릇 보자기와 등의 짚자리
        B.orb(0.07, '#5a7ac0', at('hips', 0.19, -0.05, 0.06, { scale: [1, 0.85, 1] }), 12, 9); for (const a of [0.6, -0.6]) B.cone(0.026, 0.07, 6, '#7a9ae0', at('hips', 0.19 + a * 0.05, 0.03, 0.06, { rot: [0, 0, -a] }));
        B.cyl(0.062, 0.062, 0.46, 14, '#d8b868', at('chest', 0, 0.05, -0.19, { rot: [0, 0, PI / 2 - 0.25] })); for (const x of [-0.13, 0.13]) B.cyl(0.066, 0.066, 0.022, 14, '#8a5c34', at('chest', x, 0.05 + x * 0.25, -0.19, { rot: [0, 0, PI / 2 - 0.25] }));
      },
    },
    stance: { spine: [0.18, 0, 0], head: [-0.12, 0.05, 0.05], armL: [-0.2, 0, 0.24], foreL: [-1.1, -0.7, 0], armR: [-0.2, 0, -0.2], foreR: [-1.9, 0.75, 0], legL: [-0.06, 0, 0.05], legR: [-0.06, 0, -0.05] },
    gait: { stride: 0.74, kick: 0.4, lean: 0.12 },
  },
};
export const GOB_BY = { ssireum: 'dk_teol', dance: 'dk_bang', fish: 'dk_mul', shade: 'dk_geu', club: 'dk_ttuk' };
export const FOE_LOOK = ['dk_kko', 'dk_teol', 'dk_kim'];

