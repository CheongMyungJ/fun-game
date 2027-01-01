// 건물·구조물과 다리/선착장 (셀 셰이딩 한옥 그림체).
//   createStructure(kind) → THREE.Group   (shared/world.js STRUCTURES 의 모든 kind)
//     원점 = 바닥 중심, 정면 = +Z, 바닥 크기 = w(x) × d(z).
//     자식: 'body'(본체, 무늬 아틀라스를 쓰는 셀 재질) → 그 아래 'outline'(외곽선 껍질, userData.outline),
//           'lamp'(불빛·창호지, userData.lamp — 재질의 emissiveIntensity 를 엔진이 밤에 올린다. 등불의 발광색 = 정점 색. 최대 2개),
//           'foliage'(당산나무 잎, userData.sway).
//   createDeck(deck) → THREE.Group        (DECKS 항목: 'bridge' | 'pier')
//     원점 = 상판 중심, 길이 deck.len 은 +Z, 폭 deck.wid 는 X, 걷는 면이 y = 0, 기둥은 약 7m 아래까지.
// 지오메트리는 kind 별로 한 번만 만들어 공유한다. 기와·초가·돌담·나뭇결·단청 무늬는 코드로 그린 띠 아틀라스(structAtlas).
import * as THREE from 'three';
import { hangul } from './hangul.js';
import { Builder, makeToon, outlineGeometry, shade as shadeRaw, mix, rng, baseMaterial, wind, shading, WHITE_UV } from './util.js';
import { propOutline, leafCanopy, Cards, joinLeaves, leafMaterial, LEAF, rockBlob, limb, hash3 } from './propkit.js';
import { LEAF as FOLDS, leafAt } from '../fold/screen.js';

// 어두운 기와·목재 색이 새까맣게 뭉개지지 않도록 바닥을 둔 shade
const shade = (c, k) => shadeRaw(c, k, 0.5);

const PI = Math.PI;
export const C = {
  stone: '#b2b0a6', stoneD: '#8e8c84', stoneL: '#d2d0c4', plaster: '#f7f0de', clay: '#e4cb9c', clayD: '#c4a676',
  wood: '#8c5c3e', woodD: '#5e3c2a', woodL: '#bc8e60', plank: '#b48858',
  tile: '#46566f', tileL: '#7288a8', tileD: '#2f3b53', ridge: '#e2e3da',
  thatch: '#f2d486', thatchD: '#c8a050', paper: '#fbf3dc', glow: '#ffe6b8', ink: '#27211e', gold: '#f2c650',
  red: '#c4402f', redD: '#8f2d25', green: '#2f9a7c', blue: '#3562b2', rope: '#e4cc88', iron: '#474b55', water: '#4a94b4',
  soffit: '#5fb09a',
};
const SWAY_BIG = { k: 0.006, y0: 3.5 };     // 당산나무 잎

// ------------------------------------------------------------------ 무늬 아틀라스
// 가로로 되풀이되는 띠들(wrapS = Repeat). 세로 위치로 띠를 고른다. 흰 띠(맨 아래)는 무늬 없는 정점용(WHITE_UV).
//   회색 띠는 정점 색에 곱해지고, 단청 띠는 제 색을 가진다(정점 색은 흰색으로).
const AT_W = 512, AT_H = 1024;
export const BAND = {
  tile: { y0: 0, y1: 224 },        // 기와: 가로 8골 / 세로 7줄
  thatch: { y0: 224, y1: 384 },    // 초가: 세로 짚 가닥, 맨 아래가 처마 끝
  stone: { y0: 384, y1: 512 },     // 돌 쌓기 2단
  wood: { y0: 512, y1: 576 },      // 나뭇결
  eave: { y0: 576, y1: 640 },      // 막새(기와 끝)
  rafter: { y0: 640, y1: 704 },    // 서까래(처마 밑)
  dan: { y0: 704, y1: 768 },       // 단청
  shingle: { y0: 768, y1: 880 },   // 너와: 쪼갠 나무 널 네 줄
  board: { y0: 926, y1: 1022 },    // 세워 댄 널벽
};
export const bandV = (b, t) => 1 - (b.y1 - 2 - t * (b.y1 - b.y0 - 4)) / AT_H;     // t: 0 = 띠의 아래, 1 = 위
const grey = (v) => { const k = Math.round(Math.min(1, Math.max(0, v)) * 255); return `rgb(${k},${k},${k})`; };

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function clipBand(ctx, b, fn) {
  ctx.save();
  ctx.beginPath(); ctx.rect(0, b.y0, AT_W, b.y1 - b.y0); ctx.clip();
  fn(b.y0, b.y1 - b.y0);
  ctx.restore();
}
function drawAtlas(ctx) {
  const R = rng(9017);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, AT_W, AT_H);
  // 기와: 골(암키와)은 가운데가 밝고, 등(수키와)은 왼쪽 위가 밝은 둥근 줄. 줄마다 겹친 자리에 선
  clipBand(ctx, BAND.tile, (y0, H) => {
    const P = 64;
    for (let k = 0; k < 8; k++) {
      const x = k * P;
      const g = ctx.createLinearGradient(x, 0, x + P, 0);
      g.addColorStop(0, grey(0.6)); g.addColorStop(0.5, grey(0.84)); g.addColorStop(1, grey(0.6));
      ctx.fillStyle = g; ctx.fillRect(x, y0, P, H);
      for (let r = 0; r < 7; r++) {
        const y = y0 + r * 32;
        const tone = (R() - 0.5) * 0.16;
        ctx.fillStyle = tone > 0 ? `rgba(255,255,255,${tone})` : `rgba(0,0,20,${-tone})`;
        ctx.fillRect(x, y, P, 32);
        ctx.strokeStyle = grey(0.44); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + 12, y + 20); ctx.quadraticCurveTo(x + P / 2, y + 34, x + P - 12, y + 20); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 14, y + 23.5); ctx.quadraticCurveTo(x + P / 2, y + 37, x + P - 14, y + 23.5); ctx.stroke();
      }
    }
    for (let k = 0; k <= 8; k++) {
      const x = k * P;
      const g = ctx.createLinearGradient(x - 13, 0, x + 13, 0);
      g.addColorStop(0, grey(0.62)); g.addColorStop(0.3, grey(1)); g.addColorStop(0.6, grey(0.9)); g.addColorStop(1, grey(0.56));
      ctx.fillStyle = g; ctx.fillRect(x - 13, y0, 26, H);
      ctx.fillStyle = grey(0.36); ctx.fillRect(x - 15, y0, 2.5, H); ctx.fillRect(x + 12.5, y0, 2.5, H);
      ctx.fillStyle = grey(0.5);
      for (let r = 0; r < 7; r++) ctx.fillRect(x - 12.5, y0 + r * 32 + 6, 25, 2.5);
    }
  });
  // 초가: 세로 짚 가닥, 층층이 겹친 이엉의 그늘, 가로 새끼줄
  clipBand(ctx, BAND.thatch, (y0, H) => {
    ctx.fillStyle = grey(0.88); ctx.fillRect(0, y0, AT_W, H);
    for (let i = 0; i < 620; i++) {
      const x = R() * AT_W, y = y0 - 20 + R() * (H + 20), len = 16 + R() * 44;
      ctx.strokeStyle = grey(0.7 + R() * 0.3); ctx.lineWidth = 1.5 + R() * 2.2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (R() - 0.5) * 7, y + len); ctx.stroke();
    }
    for (const f of [0.3, 0.62]) {
      for (let x = 0; x < AT_W; x += 6) {
        const h = 5 + R() * 11;
        ctx.fillStyle = 'rgba(80,52,16,0.3)'; ctx.fillRect(x, y0 + f * H, 6, h);
        ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x, y0 + f * H - 3, 6, 3);
      }
    }
    for (const f of [0.14, 0.46, 0.8]) {
      ctx.strokeStyle = 'rgba(96,66,24,0.5)'; ctx.lineWidth = 2.5; ctx.setLineDash([9, 3]);
      ctx.beginPath(); ctx.moveTo(0, y0 + f * H); ctx.lineTo(AT_W, y0 + f * H); ctx.stroke();
      ctx.setLineDash([]);
    }
    const g = ctx.createLinearGradient(0, y0 + H - 30, 0, y0 + H);
    g.addColorStop(0, 'rgba(80,52,16,0)'); g.addColorStop(1, 'rgba(80,52,16,0.5)');
    ctx.fillStyle = g; ctx.fillRect(0, y0 + H - 30, AT_W, 30);
    for (let x = 0; x < AT_W; x += 5) { ctx.fillStyle = 'rgba(70,44,12,0.45)'; ctx.fillRect(x, y0 + H - 4 - R() * 9, 2.5, 14); }
  });
  // 돌 쌓기: 크기가 들쭉날쭉한 돌 2단, 어두운 줄눈과 윗모서리 빛
  clipBand(ctx, BAND.stone, (y0, H) => {
    ctx.fillStyle = grey(0.5); ctx.fillRect(0, y0, AT_W, H);
    const rows = 2, rh = H / rows;
    for (let r = 0; r < rows; r++) {
      let x = r ? -38 : 0;
      while (x < AT_W) {
        let w = 62 + R() * 70;
        if (x + w > AT_W - 50 && x + w < AT_W) w = AT_W - x;
        const v = 0.8 + R() * 0.2;
        const draw = (xx) => {
          ctx.fillStyle = grey(v);
          rrect(ctx, xx + 3, y0 + r * rh + 3, w - 6, rh - 6, 9); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.4)';
          rrect(ctx, xx + 7, y0 + r * rh + 5, w - 14, 5, 2.5); ctx.fill();
          ctx.fillStyle = 'rgba(0,0,20,0.12)';
          rrect(ctx, xx + 6, y0 + (r + 1) * rh - 14, w - 12, 9, 4); ctx.fill();
        };
        draw(x); if (x < 0) draw(x + AT_W); if (x + w > AT_W) draw(x - AT_W);
        x += w;
      }
    }
  });
  // 나뭇결
  clipBand(ctx, BAND.wood, (y0, H) => {
    ctx.fillStyle = grey(0.94); ctx.fillRect(0, y0, AT_W, H);
    for (let i = 0; i < 9; i++) {
      const y = y0 + 5 + i * 6.6 + R() * 3, ph = R() * 6.28, am = 0.5 + R() * 1.2;
      ctx.strokeStyle = grey(0.72 + R() * 0.14); ctx.lineWidth = 1.2 + R() * 1.2;
      ctx.beginPath();
      for (let x = 0; x <= AT_W; x += 16) { const yy = y + Math.sin((x / AT_W) * PI * 2 * 2 + ph) * am; if (x) ctx.lineTo(x, yy); else ctx.moveTo(x, yy); }
      ctx.stroke();
    }
  });
  // 막새: 등 끝의 둥근 수막새와 골 끝의 처진 암막새
  clipBand(ctx, BAND.eave, (y0, H) => {
    ctx.fillStyle = grey(0.5); ctx.fillRect(0, y0, AT_W, H);
    for (let k = 0; k <= 8; k++) {
      const x = k * 64;
      ctx.fillStyle = grey(0.86); ctx.strokeStyle = grey(0.3); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + 13, y0 + 2); ctx.lineTo(x + 51, y0 + 2); ctx.quadraticCurveTo(x + 32, y0 + 62, x + 13, y0 + 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = grey(1); ctx.strokeStyle = grey(0.28); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y0 + 26, 13, 24, 0, 0, PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = grey(0.66);
      ctx.beginPath(); ctx.ellipse(x, y0 + 26, 5, 10, 0, 0, PI * 2); ctx.fill();
    }
  });
  // 서까래: 처마 밑에서 본 둥근 나무 줄
  clipBand(ctx, BAND.rafter, (y0, H) => {
    ctx.fillStyle = grey(1); ctx.fillRect(0, y0, AT_W, H);
    for (let k = 0; k <= 8; k++) {
      const x = k * 64;
      const g = ctx.createLinearGradient(x - 13, 0, x + 13, 0);
      g.addColorStop(0, grey(0.36)); g.addColorStop(0.4, grey(0.62)); g.addColorStop(1, grey(0.34));
      ctx.fillStyle = g; ctx.fillRect(x - 13, y0, 26, H);
    }
  });
  // 단청: 녹색 바탕, 위아래 붉은·푸른 띠, 금테 두른 꽃무늬
  clipBand(ctx, BAND.dan, (y0, H) => {
    ctx.fillStyle = '#2fa07e'; ctx.fillRect(0, y0, AT_W, H);
    ctx.fillStyle = '#d4442f'; ctx.fillRect(0, y0, AT_W, 9);
    ctx.fillStyle = '#3a66c0'; ctx.fillRect(0, y0 + H - 9, AT_W, 9);
    ctx.fillStyle = '#fff6dc'; ctx.fillRect(0, y0 + 9, AT_W, 2.5); ctx.fillRect(0, y0 + H - 11.5, AT_W, 2.5);
    for (let k = 0; k <= 4; k++) {
      const x = k * 128, cy = y0 + H / 2;
      for (const s of [1, -1]) {
        ctx.fillStyle = '#3a66c0'; ctx.beginPath(); ctx.ellipse(x + s * 24, cy, 15, 12, 0, 0, PI * 2); ctx.fill();
        ctx.fillStyle = '#fff6dc'; ctx.beginPath(); ctx.ellipse(x + s * 22, cy, 10, 8, 0, 0, PI * 2); ctx.fill();
        ctx.fillStyle = '#ff9fb0'; ctx.beginPath(); ctx.ellipse(x + s * 19, cy, 6, 5, 0, 0, PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#f6cc52'; ctx.beginPath(); ctx.arc(x, cy, 16, 0, PI * 2); ctx.fill();
      ctx.fillStyle = '#d4442f'; ctx.beginPath(); ctx.arc(x, cy, 12, 0, PI * 2); ctx.fill();
      ctx.fillStyle = '#fff6dc'; ctx.beginPath(); ctx.arc(x, cy, 4.5, 0, PI * 2); ctx.fill();
      ctx.fillStyle = '#f6cc52';
      ctx.beginPath(); ctx.moveTo(x + 64, cy - 9); ctx.lineTo(x + 73, cy); ctx.lineTo(x + 64, cy + 9); ctx.lineTo(x + 55, cy); ctx.closePath(); ctx.fill();
    }
  });
  // 너와: 폭이 들쭉날쭉한 나무 널을 네 줄로 겹쳐 얹었다. 널 끝마다 그늘
  clipBand(ctx, BAND.shingle, (y0, H) => {
    const rh = H / 4;
    for (let r = 0; r < 4; r++) for (let x = r % 2 ? -22 : 0, end = AT_W + x; x < end;) {
      let w = 34 + R() * 30; if (x + w > end - 24) w = end - x;
      const v = 0.7 + R() * 0.3, gap = 3 + R() * 6, y = y0 + r * rh;
      for (const xx of x < 0 ? [x, x + AT_W] : [x]) {
        ctx.fillStyle = grey(0.34); ctx.fillRect(xx, y, w, rh);
        ctx.fillStyle = grey(v); ctx.fillRect(xx + 1.5, y - 1, w - 3, rh - gap);
        ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(xx + 1.5, y + rh - gap - 4, w - 3, 2.5);
        ctx.strokeStyle = grey(v * 0.74); ctx.lineWidth = 1.4;
        for (let k = 0; k < 2; k++) { const gx = xx + 6 + R() * (w - 12); ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + (R() - 0.5) * 5, y + rh - gap - 2); ctx.stroke(); }
      }
      x += w;
    }
  });
  // 널벽: 세로로 댄 널 여덟 장, 옹이와 못
  clipBand(ctx, BAND.board, (y0, H) => {
    for (let k = 0; k < 8; k++) {
      const x = k * 64, v = 0.84 + R() * 0.16;
      ctx.fillStyle = grey(v); ctx.fillRect(x, y0, 64, H);
      for (let i = 0; i < 5; i++) { const gx = x + 8 + i * 11 + R() * 5; ctx.strokeStyle = grey(v * (0.8 + R() * 0.12)); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(gx, y0); ctx.quadraticCurveTo(gx + (R() - 0.5) * 9, y0 + H / 2, gx, y0 + H); ctx.stroke(); }
      if (R() > 0.45) { ctx.fillStyle = grey(v * 0.66); ctx.beginPath(); ctx.ellipse(x + 18 + R() * 28, y0 + 20 + R() * 50, 4, 6, 0, 0, PI * 2); ctx.fill(); }
      ctx.fillStyle = grey(0.36); ctx.fillRect(x - 1.5, y0, 3, H); if (!k) ctx.fillRect(AT_W - 1.5, y0, 2, H);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + 2, y0, 2.5, H);
      ctx.fillStyle = grey(0.45); for (const y of [10, H - 14]) { ctx.fillRect(x + 16, y0 + y, 3, 3); ctx.fillRect(x + 46, y0 + y, 3, 3); }
    }
  });
}
let _atlas = null;
export function structAtlas() {
  if (_atlas) return _atlas;
  const cv = document.createElement('canvas');
  cv.width = AT_W; cv.height = AT_H;
  drawAtlas(cv.getContext('2d'));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  _atlas = tex;
  return tex;
}

let _bodyMat = null, _lampMat = null, _winMat = null;
export function structMaterial() {
  if (!_bodyMat) { _bodyMat = makeToon({ rim: 0.3, map: structAtlas(), detail: { s: 0.16, a: 0.2, w: 0.16, y: 0.7 } }); _bodyMat.name = 'struct'; }
  return _bodyMat;
}
// 불빛: 발광색이 정점 색을 따르는 셀 재질. emissiveIntensity 는 엔진(world3d.lamps)이 낮/밤에 맞춰 바꾼다.
export function lampMaterial() {
  if (!_lampMat) { _lampMat = makeToon({ rim: 0, emissive: 0xffffff, emissiveIntensity: 1, emissiveByColor: true }); _lampMat.name = 'lamp'; }
  return _lampMat;
}

// 창호지: 낮에는 흰 종이, 밤에는 은은한 호박빛(발광색을 따로 두어 밤에 하얗게 타지 않는다)
export function windowMaterial() {
  if (!_winMat) { _winMat = makeToon({ rim: 0, emissive: 0xc2a160, emissiveIntensity: 1 }); _winMat.name = 'lamp'; }
  return _winMat;
}

// ------------------------------------------------------------------ 도우미
// 짓는 동안의 묶음. B: 본체(외곽선을 두른다), D: 잔 장식(문살·글씨 등, 외곽선 없음), Lm: 불빛, Wn: 창호지, F: 잎({ S, K })
export function kit() { return { B: new Builder(null, { uv: true }), D: new Builder(null, { uv: true }), Lm: new Builder(), Wn: new Builder(), Cl: null, F: null }; }
// 바람에 흔들리는 천(빨래·깃발·발·그물). uv.x = 흔들리는 폭(m), uv.y = 박자를 어긋나게 하는 값
let _clothMat = null;
export function clothMaterial() {
  if (_clothMat) return _clothMat;
  const m = _clothMat = makeToon({ rim: 0.12 }), base = m.onBeforeCompile;
  m.side = THREE.DoubleSide; m.name = 'cloth';
  m.onBeforeCompile = (sh, r) => {
    base(sh, r); sh.uniforms.uTime = wind.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aWave;\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
	{ float ph = aWave.y + position.x * 0.9 + position.z * 0.9; float w = sin( uTime * 2.1 + ph - position.y * 1.7 ) * 0.62 + sin( uTime * 3.7 + ph * 1.9 + position.y ) * 0.3 + 0.25;
	transformed += normal * ( w * aWave.x ); transformed.y += abs( w ) * aWave.x * 0.16; }`);
  };
  m.customProgramCacheKey = () => 'cloth' + (shading.lite ? ':lite' : '');
  return m;
}
// 드리운 천 한 장. a, b: 위 두 귀퉁이 [x, y, z](조각 좌표), h: 길이, col·col2: 위아래 색, amp: 아래 끝이 흔들리는 폭
//   o.side: 깃대가 왼쪽에 있는 깃발처럼 옆으로 갈수록 흔들린다, o.cols: 가로 줄무늬(칸마다 색), o.sag: 줄이 처진 만큼, o.cut: 제비꼬리
export function cloth(P, a, b, h, col, amp = 0.16, o = {}) {
  const K = P.K, nx = o.nx || 4, ny = o.ny || 4, A = P.p(...a), Q = P.p(...b), c0 = new THREE.Color(), c1 = new THREE.Color();
  const C0 = (K.Cl ||= { pos: [], nor: [], col: [], wave: [], idx: [] }), st = C0.pos.length / 3, dx = Q[0] - A[0], dz = Q[2] - A[2], l = Math.hypot(dx, dz) || 1, n = [-dz / l, 0, dx / l], ph = (A[0] * 1.7 + A[2] * 2.3 + (o.ph || 0)) % 6.28;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / ny, dip = (o.sag || 0) * 4 * u * (1 - u), hh = h - (o.cut ? o.cut * (1 - Math.abs(u * 2 - 1)) : 0), bow = (o.bow || 0) * Math.sin(v * PI);
    C0.pos.push(A[0] + dx * u + n[0] * bow, A[1] + (Q[1] - A[1]) * u - dip - hh * v, A[2] + dz * u + n[2] * bow); C0.nor.push(...n);
    const k = o.cols ? o.cols[Math.min(o.cols.length - 1, Math.floor((o.across ? u : v) * o.cols.length * 0.999))] : col;
    c0.set(k); c1.set(shade(k, -0.12)); c0.lerp(c1, v * 0.7); C0.col.push(c0.r, c0.g, c0.b); C0.wave.push(amp * (o.side ? u : v * v), ph);
    if (i < nx && j < ny) { const q = st + j * (nx + 1) + i; C0.idx.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); }
  }
}
function clothGeo(c) {
  const g = new THREE.BufferGeometry();
  for (const [n, k, w] of [['position', 'pos', 3], ['normal', 'nor', 3], ['color', 'col', 3], ['aWave', 'wave', 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(c[k], w));
  g.setIndex(c.idx); g.computeBoundingSphere();
  return g;
}

// 띠 무늬를 입힌 상자. per: 띠 한 바퀴(512px)가 덮는 길이(m). faces: 'side'(옆 네 면) | 'all' | 'top'. vt: 띠 안의 세로 범위
export function texBox(B, c, w, h, d, o, band, per, faces = 'side', vt = [0, 1]) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [d, d, w, w, w, w];
  for (let f = 0; f < 6; f++) {
    const on = faces === 'all' || (faces === 'side' && f !== 2 && f !== 3) || (faces === 'top' && f === 2);
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      if (!on) { uv.setXY(i, WHITE_UV[0], WHITE_UV[1]); continue; }
      uv.setXY(i, (uv.getX(i) * dims[f]) / per + (o.u0 || 0), bandV(band, vt[0] + (vt[1] - vt[0]) * uv.getY(i)));
    }
  }
  B.add(g, c, { ...o, keepUV: true });
}

// 로컬 원점(x, y, z)과 방향(yaw)을 가진 쌓기 도우미
export class Part {
  constructor(K, x = 0, y = 0, z = 0, yaw = 0) { this.K = K; this.B = K.B; this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.c = Math.cos(yaw); this.s = Math.sin(yaw); }
  p(x, y, z) { return [this.x + x * this.c + z * this.s, this.y + y, this.z - x * this.s + z * this.c]; }
  o(x, y, z, rot, extra) { return { pos: this.p(x, y, z), rot: [rot ? rot[0] : 0, this.yaw + (rot ? rot[1] : 0), rot ? rot[2] : 0], order: 'YXZ', ...extra }; }
  box(c, w, h, d, x, y, z, rot, extra) { this.B.box(w, h, d, c, this.o(x, y, z, rot, extra)); return this; }
  det(c, w, h, d, x, y, z, rot, extra) { this.K.D.box(w, h, d, c, this.o(x, y, z, rot, extra)); return this; }
  glow(c, w, h, d, x, y, z, rot, extra) { this.K.Lm.box(w, h, d, c, this.o(x, y, z, rot, extra)); return this; }
  tbox(c, band, per, w, h, d, x, y, z, rot, extra = {}) { texBox(this.B, c, w, h, d, this.o(x, y, z, rot, extra), band, per, extra.faces, extra.vt); return this; }
  cyl(c, rt, rb, h, seg, x, y, z, rot, extra) { this.B.cyl(rt, rb, h, seg, c, this.o(x, y, z, rot, extra)); return this; }
  cone(c, r, h, seg, x, y, z, rot, extra) { this.B.cone(r, h, seg, c, this.o(x, y, z, rot, extra)); return this; }
  ball(c, r, x, y, z, scale, detail = 1) { this.B.ball(r, c, { pos: this.p(x, y, z), scale }, detail); return this; }
  orb(c, r, x, y, z, scale, ws = 9, hs = 6, extra) { this.B.orb(r, c, { pos: this.p(x, y, z), scale, ...extra }, ws, hs); return this; }
  rock(r, x, y, z, s, seed, c0 = C.stoneD, c1 = C.stoneL, detail = 0.5) { rockBlob(this.B, { p: this.p(x, y, z), r, s, detail, seed, cuts: 5, c0, c1, moss: null }); return this; }
  tube(c, a, b, r0, r1 = r0, seg = 6, extra) { this.B.tube(this.p(...a), this.p(...b), r0, r1, seg, c, extra); return this; }
  // 통나무 하나(x 방향으로 누운): 끝면은 밝은 나이테
  log(c, r, l, x, y, z, yaw = 0, seg = 7) {
    const s = Math.sin(yaw), k = Math.cos(yaw), d = l / 2;
    this.B.tube(this.p(x - d * k, y, z + d * s), this.p(x + d * k, y, z - d * s), r, r * 0.94, seg, c);
    for (const e of [-1, 1]) this.K.D.cyl(r * 0.8, r * 0.8, 0.02, seg, '#e2bd86', this.o(x + e * (d + 0.01) * k, y, z - e * (d + 0.01) * s, [0, yaw, PI / 2]));
    return this;
  }
  // 돌담: 높이를 여러 단으로 나눠 쌓아 돌 무늬가 세로로 늘어지지 않게 한다(y0 = 바닥)
  wall(c, per, w, h, d, x, y0, z) {
    const n = Math.max(1, Math.round(h / 0.62)), hh = h / n;
    for (let i = 0; i < n; i++) this.tbox(shade(c, (hash3(i, n, 5, 3) - 0.5) * 0.06), BAND.stone, per, w, hh, d, x, y0 + hh * (i + 0.5), z, null, { u0: i * 0.37 });
    return this;
  }
  // 항아리(회전체) + 뚜껑
  jar(c, r, x, y, z, lid = shade(c, -0.14)) {
    const p = this.p(x, y, z);
    this.B.lathe([[0.001, 0], [r * 0.55, 0], [r * 0.96, r * 0.55], [r, r * 1.05], [r * 0.82, r * 1.6], [r * 0.52, r * 1.92], [r * 0.6, r * 2.04]], 9, shade(c, -0.06), { pos: p, color2: shade(c, 0.16) });
    this.B.cyl(r * 0.62, r * 0.68, r * 0.14, 9, lid, { pos: [p[0], p[1] + r * 2.1, p[2]] });
    return this;
  }
}

// 삼각형마다 바라보는 방향을 맞춘다. mode: 'up' | 'down' | 'out'(중심축 cx,cz 에서 바깥) | 'in'
const _v0 = new THREE.Vector3(), _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _n = new THREE.Vector3();
function orientTris(geo, mode, cx = 0, cz = 0, cy = null) {
  const idx = geo.index.array, pos = geo.attributes.position;
  for (let i = 0; i < idx.length; i += 3) {
    _v0.fromBufferAttribute(pos, idx[i]); _v1.fromBufferAttribute(pos, idx[i + 1]); _v2.fromBufferAttribute(pos, idx[i + 2]);
    _n.subVectors(_v1, _v0).cross(_v2.sub(_v0));
    _v1.add(_v0).add(_v2.add(_v0)).multiplyScalar(1 / 3);       // 삼각형 중심
    let s;
    if (mode === 'up') s = _n.y;
    else if (mode === 'down') s = -_n.y;
    else if (mode === 'z') s = _n.z;
    else if (mode === '-z') s = -_n.z;
    else {
      s = _n.x * (_v1.x - cx) + _n.z * (_v1.z - cz) + (cy == null ? 0 : _n.y * (_v1.y - cy));
      if (mode === 'in') s = -s;
    }
    if (s < 0) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  }
  geo.index.needsUpdate = true;
  return geo;
}
// 점 고리들을 차례로 이어 면을 만든다. rings: [[ [x,y,z], ... ], ...], colorOf: 고리·정점별 색
const _col = new THREE.Color();
function loft(rings, colorOf, closed = true) {
  const n = rings[0].length;
  const pos = [], col = [], idx = [];
  rings.forEach((ring, i) => ring.forEach((p, j) => {
    pos.push(p[0], p[1], p[2]);
    _col.set(colorOf(i, j, p));
    col.push(_col.r, _col.g, _col.b);
  }));
  const m = closed ? n : n - 1;
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < m; j++) {
      const a = i * n + j, b = i * n + ((j + 1) % n), c = (i + 1) * n + j, d = (i + 1) * n + ((j + 1) % n);
      idx.push(a, b, d, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
function addLoft(B, rings, colorOf, mode, closed, cx, cz, cy) {
  const g = orientTris(loft(rings, colorOf, closed), mode, cx, cz, cy);
  g.computeVertexNormals();
  B.add(g, null);
}

// ------------------------------------------------------------------ 지붕
// 우진각 지붕(네 면이 기운 지붕). o: { a, b (처마 반폭 x, z), y0 (처마 높이), rise, x, z (중심),
//   tex: 'tile' | 'thatch', prof (>1 오목한 기와 곡선, <1 볼록한 초가), lift (추녀 들림), round (0 = 네모, 3~4 = 둥근 네모),
//   sx, sz (변 분할), color (처마 쪽), color2 (마루 쪽), thick, edge, under (처마 밑 색), ridge (마루 색|null), finial }
// 면마다 따로 만들어 추녀마루에서 음영이 또렷이 꺾이고, 기왓골은 처마에 수직으로 나란히 흐른다.
export function roofRing(o, t, yoff = 0) {
  const m = Math.min(o.a, o.b);
  const ax = o.a - t * m, bz = o.b - t * m;
  const pts = [];
  const sides = [[-1, 1, 1, 0, o.sx], [1, 1, 0, -1, o.sz], [1, -1, -1, 0, o.sx], [-1, -1, 0, 1, o.sz]];
  for (const [x0, z0, dx, dz, n] of sides) {
    for (let k = 0; k < n; k++) {
      const f = (k / n) * 2, cu = Math.abs(f - 1);
      // round > 0: 네모를 둥근 네모(초타원)로 오므린다 — 초가의 둥글둥글한 처마
      const ux = x0 + dx * f, uz = z0 + dz * f;
      const pull = o.round ? Math.pow(Math.pow(Math.abs(ux), o.round) + Math.pow(Math.abs(uz), o.round), -1 / o.round) : 1;
      const x = ux * ax * pull, z = uz * bz * pull;
      const y = o.y0 + o.rise * Math.pow(t, o.prof || 1) + (o.lift || 0) * (1 - t) * (1 - t) * Math.pow(cu, 3) + yoff;
      pts.push([(o.x || 0) + x, y, (o.z || 0) + z]);
    }
  }
  return pts;
}
function roofFace(rings, st, cnt, n, colorOf, uvOf, flip) {
  const pos = [], col = [], uv = [], idx = [];
  const m = cnt + 1;
  rings.forEach((ring, i) => {
    for (let k = 0; k <= cnt; k++) {
      const p = ring[(st + k) % n];
      pos.push(p[0], p[1], p[2]);
      const c = colorOf(i, k, p); col.push(c.r, c.g, c.b);
      const q = uvOf(i, k, p); uv.push(q[0], q[1]);
    }
  });
  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < cnt; k++) {
      const a = i * m + k, b = a + 1, c = a + m, d = c + 1;
      if (flip) idx.push(a, d, b, a, c, d); else idx.push(a, b, d, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export function addRoof(K, o) {
  const tile = (o.tex || 'tile') === 'tile';
  o = { sx: 8, sz: 6, prof: tile ? 1.35 : 0.62, lift: tile ? 0.5 : 0, round: 0, thick: tile ? 0.2 : 0.32, tileW: 0.34, rings: [0, 0.12, 0.3, 0.52, 0.76, 1], ...o };
  const B = K.B, cx = o.x || 0, cz = o.z || 0, ts = o.rings;
  const n = 2 * (o.sx + o.sz);
  const top = ts.map((t) => roofRing(o, t));
  const low = [ts[0], ts[2], ts[ts.length - 1]].map((t) => roofRing(o, t, -o.thick));
  const sides = [[0, o.sx, 1, 0], [o.sx, o.sz, 0, -1], [o.sx + o.sz, o.sx, -1, 0], [2 * o.sx + o.sz, o.sz, 0, 1]];
  const c0 = new THREE.Color(o.color), c1 = new THREE.Color(o.color2 || o.color), cc = new THREE.Color();
  const ce = new THREE.Color(o.edge || shade(o.color, -0.08)), cu = new THREE.Color(o.under || C.woodL);
  const slope = Math.hypot(Math.min(o.a, o.b), o.rise);
  const vf = tile ? Math.min(1, slope / 4.4) : 1;
  const band = tile ? BAND.tile : BAND.thatch, per = tile ? o.tileW * 8 : 3.2;
  for (const [st, cnt, dx, dz] of sides) {
    const along = (p) => (p[0] - cx) * dx + (p[2] - cz) * dz;
    B.add(roofFace(top, st, cnt, n, (i) => cc.copy(c0).lerp(c1, ts[i]), (i, k, p) => [along(p) / per, bandV(band, ts[i] * vf)], false), null, { keepUV: true });
    B.add(roofFace([top[0], low[0]], st, cnt, n, () => ce, tile ? (i, k, p) => [along(p) / per, bandV(BAND.eave, 1 - i)] : (i, k, p) => [along(p) / per, bandV(band, i ? 0 : 0.09)], true), null, { keepUV: true });
    B.add(roofFace(low, st, cnt, n, () => cu, (i, k, p) => [along(p) / 3.4, bandV(BAND.rafter, 0.5)], true), null, { keepUV: true });
  }
  const rc = o.ridge;
  const yTop = o.y0 + o.rise, half = Math.abs(o.a - o.b), ax = o.a >= o.b;
  if (tile && rc) {
    // 추녀마루: 모서리를 따라 흐르는 둥근 마루, 끝에는 망와
    const hr = o.hipR || 0.11;
    for (const [st] of sides) {
      B.sweep(top.map((ring) => ({ p: [ring[st][0], ring[st][1] + hr * 0.45, ring[st][2]], r: hr, col: rc })), { seg: 6 });
      const e = top[0][st];
      B.orb(hr * 1.55, shade(rc, -0.1), { pos: [e[0], e[1] + hr * 0.7, e[2]] }, 7, 5);
    }
    // 용마루: 가운데가 살짝 처지고 양 끝이 치켜 오른다
    if (half > 0.05) {
      const rr = o.ridgeR || 0.17, hl = half + 0.05, e = Math.min(1, 0.4 + half * 0.4);     // 짧은 마루는 끝을 덜 치켜든다
      const prof = [[-hl - 0.36 * e, 0.5 * e, 0.5], [-hl - 0.1 * e, 0.2 * e, 0.92], [-hl * 0.55, 0.05 * e, 1], [0, 0, 1], [hl * 0.55, 0.05 * e, 1], [hl + 0.1 * e, 0.2 * e, 0.92], [hl + 0.36 * e, 0.5 * e, 0.5]];
      B.sweep(prof.map(([s, dy, k]) => ({ p: ax ? [cx + s, yTop + rr * 0.55 + dy, cz] : [cx, yTop + rr * 0.55 + dy, cz + s], rx: rr * k * 1.2, rz: rr * k * 0.8, col: rc })), { seg: 7, ref: ax ? [0, 0, 1] : [1, 0, 0] });
    }
  } else if (!tile && half > 0.05 && o.ridge !== false) {
    // 용마름: 짚을 엮어 덮은 두툼한 마루
    const hl = half + 0.3, col = shade(o.color, -0.03);
    const prof = [[-hl - 0.2, -0.16, 0.6], [-hl * 0.55, 0.0, 1], [0, 0.04, 1], [hl * 0.55, 0.0, 1], [hl + 0.2, -0.16, 0.6]];
    B.sweep(prof.map(([s, dy, k]) => ({ p: ax ? [cx + s, yTop + dy, cz] : [cx, yTop + dy, cz + s], rx: 0.15 * k, rz: 0.34 * k, col })), { seg: 7, ref: ax ? [0, 0, 1] : [1, 0, 0] });
  }
  if (o.finial) {
    // 절병통(꼭대기 장식)
    const f = o.finial;
    B.lathe([[f * 1.25, 0], [f * 1.0, f * 0.5], [f * 0.5, f * 0.85], [f * 0.82, f * 1.35], [f * 0.6, f * 1.95], [f * 0.16, f * 2.35], [0.001, f * 3.1]], 8, o.finialColor || C.ridge, { pos: [cx, yTop - f * 0.1, cz] });
  }
}

// 창호지 문/창: 틀(외곽선) + 종이(불빛 메시 → 밤에 은은히 빛난다) + 살(잔 장식)
export function door(P, x, y, z, w, h, nv = 3, nh = 3, frame = C.woodD) {
  P.box(frame, w + 0.16, h + 0.16, 0.07, x, y, z);
  P.K.Wn.box(w, h, 0.02, C.paper, P.o(x, y, z + 0.034));
  for (let i = 1; i <= nv; i++) P.det(frame, 0.035, h, 0.02, x - w / 2 + (w * i) / (nv + 1), y, z + 0.052);
  for (let i = 1; i <= nh; i++) P.det(frame, w, 0.035, 0.02, x, y - h / 2 + (h * i) / (nh + 1), z + 0.052);
}
// 획 하나씩 붙여 쓴 한글. (x, y, z)는 글자 칸의 가운데, w·h 는 칸 크기, face 가 -1 이면 뒷면에서 읽힌다
export function writeSyl(P, col, segs, x, y, z, w, h, th, tilt = 0, face = 1) {
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  for (const [a, b, c, d] of segs) {
    const x0 = (a * w * face) / 2, y0 = (b * h) / 2, x1 = (c * w * face) / 2, y1 = (d * h) / 2, my = (y0 + y1) / 2;
    P.det(col, Math.hypot(x1 - x0, y1 - y0) + th * 0.8, th, 0.018, x + (x0 + x1) / 2, y + my * ct, z + my * st, [tilt, 0, Math.atan2(y1 - y0, x1 - x0)]);
  }
}
// 현판: 어두운 판 위의 금색 한글
export function plaque(P, text, x, y, z, w, h, board = C.ink, col = C.gold, tilt = 0.12) {
  P.box(col, w + 0.12, h + 0.12, 0.05, x, y, z, [tilt, 0, 0]);
  P.det(board, w, h, 0.05, x, y, z + 0.014, [tilt, 0, 0]);
  const syl = hangul(text), cw = (w * 0.94) / syl.length, s = Math.min(cw * 0.8, h * 0.76);
  syl.forEach((segs, i) => writeSyl(P, col, segs, x + cw * (i - (syl.length - 1) / 2), y, z + 0.046, s, s, s * 0.115, tilt));
}
// 한옥 몸체: 벽, 화방벽(아랫벽), 기둥, 창방(윗보), 중방
export function hanokBody(P, o) {
  const { W, D, zc = 0, y0, h } = o;
  P.box(o.wall, W, h, D, 0, y0 + h / 2, zc);
  const wh = o.wainscotH || 0.6;
  if (o.wainscot) {
    if (o.wainTex) P.tbox(o.wainscot, BAND.stone, 3.0, W + 0.08, wh, D + 0.08, 0, y0 + wh / 2, zc);
    else P.box(o.wainscot, W + 0.08, wh, D + 0.08, 0, y0 + wh / 2, zc);
  }
  const pw = o.postW || 0.26;
  for (const x of o.posts) for (const s of [1, -1]) P.box(o.post, pw, h, pw, x, y0 + h / 2, zc + (s * D) / 2);
  P.box(o.beam || o.post, W + pw + 0.06, 0.26, D + pw + 0.06, 0, y0 + h - 0.13, zc);
  if (o.rail) P.box(o.post, W + 0.1, 0.1, D + 0.1, 0, y0 + o.rail, zc);
}
// 종이 등(청사초롱 꼴): 위아래 나무 테 + 빛나는 몸통
export function paperLamp(P, x, y, z, cTop, cBot, r = 0.15) {
  const p = P.p(x, y, z);
  P.det(C.ink, 0.02, 0.3, 0.02, x, y + r * 2.4, z);
  P.cyl(C.woodD, r * 0.7, r * 0.9, 0.05, 8, x, y + r * 1.35, z);
  P.cyl(C.woodD, r * 0.9, r * 0.7, 0.05, 8, x, y - r * 1.35, z);
  P.K.Lm.lathe([[r * 0.72, -r * 1.25], [r * 1.05, -r * 0.5], [r * 1.08, 0]], 8, cBot, { pos: p });
  P.K.Lm.lathe([[r * 1.08, 0], [r * 1.05, r * 0.5], [r * 0.72, r * 1.25]], 8, cTop, { pos: p });
  P.det(C.red, 0.03, 0.22, 0.03, x, y - r * 1.35 - 0.13, z);
}
// 널마루: 길쭉한 널을 나란히 깐 바닥(널은 x 방향으로 길다)
export function planks(P, c, w, h, d, x, y, z, n = Math.max(2, Math.round(d / 0.42))) {
  const pd = d / n;
  for (let i = 0; i < n; i++) {
    const k = hash3(i, n, 3, 12);
    P.tbox(shade(c, (k - 0.5) * 0.1), BAND.wood, 5, w, h, pd - 0.02, x, y, z - d / 2 + pd * (i + 0.5), null, { faces: 'top', u0: k });
  }
}
// 기단(돌 쌓기) + 윗돌
export function podium(P, w, h, d, x = 0, z = 0, c = C.stone, top = '#c9c7bb') {
  P.tbox(c, BAND.stone, 3.6, w, h, d, x, h / 2, z, null, { vt: h > 0.34 ? [0, 1] : [0, 0.5] });
  P.box(top, w + 0.12, 0.08, d + 0.12, x, h, z);
}

// ------------------------------------------------------------------ 구조물
export const BUILD = {
  // 기와집 10 x 7
  // look: 마을마다 다른 빛깔 { tile, tileL, ridge, wall, low, post, step }
  house_tile(K, v = 0, look = {}) {
    const Q = { tile: C.tile, tileL: C.tileL, ridge: C.ridge, wall: C.plaster, low: '#d8c8a8', post: C.woodD, ...look };
    const P = new Part(K);
    podium(P, 9.4, 0.5, 6.4);
    P.box(C.stoneL, 2.4, 0.2, 0.62, 0, 0.1, 3.45);
    P.box(C.stone, 1.5, 0.14, 0.5, 0, 0.61, 2.72);
    for (const s of [1, -1]) P.det('#fbf6ea', 0.12, 0.07, 0.26, 0.42 + s * 0.09, 0.715, 2.7, [0, s * 0.1, 0]);
    const y0 = 0.54, h = 2.6, zc = -0.45, W = 8.0, D = 4.5;
    hanokBody(P, { W, D, zc, y0, h, wall: Q.wall, wainscot: Q.low, wainTex: true, wainscotH: Q.lowH || 0.7, post: Q.post, posts: [-4.0, -1.45, 1.45, 4.0], rail: 0.72 });
    // 툇마루와 앞 기둥
    const zf = zc + D / 2;
    planks(P, C.woodL, W + 0.2, 0.16, 1.15, 0, y0 + 0.3, zf + 0.58, 4);
    P.box(C.wood, W + 0.2, 0.3, 0.1, 0, y0 + 0.15, zf + 1.1);
    for (const x of [-4.0, -1.45, 1.45, 4.0]) {
      P.cyl(Q.post, 0.12, 0.13, h, 8, x, y0 + h / 2, zf + 1.05);
      P.cyl(C.stoneD, 0.2, 0.25, 0.16, 8, x, y0 + 0.08, zf + 1.05);
    }
    P.box(Q.post, W + 0.4, 0.2, 0.2, 0, y0 + h - 0.1, zf + 1.05);
    for (const x of [-4.0, 4.0]) P.box(Q.post, 0.18, 0.18, 1.1, x, y0 + h - 0.1, zf + 0.5);
    // 문과 창
    door(P, -0.56, y0 + 0.38 + 0.95, zf + 0.02, 1.0, 1.9, 3, 4);
    door(P, 0.56, y0 + 0.38 + 0.95, zf + 0.02, 1.0, 1.9, 3, 4);
    door(P, -2.75, y0 + 1.55, zf + 0.02, 1.6, 1.1, 4, 2);
    door(P, 2.75, y0 + 1.55, zf + 0.02, 1.6, 1.1, 4, 2);
    const L = new Part(K, -W / 2, 0, zc, -PI / 2), R = new Part(K, W / 2, 0, zc, PI / 2), Bk = new Part(K, 0, 0, zc - D / 2, PI);
    door(L, 0, y0 + 1.6, 0.02, 1.2, 0.9, 2, 2);
    door(R, 0, y0 + 1.6, 0.02, 1.2, 0.9, 2, 2);
    door(Bk, -2.2, y0 + 1.7, 0.02, 1.1, 0.8, 2, 2);
    door(Bk, 2.2, y0 + 1.7, 0.02, 1.1, 0.8, 2, 2);
    // 처마 밑 등과 마루 위 방석
    paperLamp(P, -1.45, y0 + h - 0.62, zf + 1.3, '#ffd27a', '#ffb45a', 0.13);
    P.box('#b8483a', 0.5, 0.07, 0.5, 2.6, y0 + 0.42, zf + 0.6, [0, 0.2, 0]);
    addRoof(K, { a: 5.25, b: 3.75, y0: y0 + h + 0.02, rise: 2.3, lift: 0.62, sx: 10, sz: 6, color: Q.tile, color2: Q.tileL, edge: Q.tileL, under: C.woodL, ridge: Q.ridge });
    look.more?.(P, zf, y0 + h);
  },

  // 여덟 폭 병풍: 비를 가리는 좁은 기와지붕 아래 선다. 그림은 fold/screen.js 가 따로 붙인다
  foldscreen(K) {
    const P = new Part(K), L = FOLDS, navy = '#2f466e', dark = '#241f2a', W = L.n * L.w * Math.cos(L.a);
    P.tbox('#b9b6aa', BAND.stone, 3.2, 9.7, 0.22, 1.9, 0, 0.11, 0, null, { vt: [0, 0.4] }); planks(P, C.woodL, 9.1, 0.14, 1.35, 0, 0.29, 0, 4);
    for (let i = 0; i < L.n; i++) {
      const o = leafAt(i), Q = new Part(K, o.x, L.y, 0, o.a), h = L.h, w = L.w - 0.02;
      Q.box(i % 2 ? '#2b4066' : navy, w, h, 0.06, 0, h / 2, 0); Q.det('#f4ecd8', L.aw + 0.05, L.ah + 0.05, 0.012, 0, h / 2, 0.032);
      Q.det('#c9584a', L.aw - 0.06, 0.15, 0.012, 0, 0.13, 0.032); Q.det('#e8c46a', L.aw - 0.3, 0.03, 0.01, 0, 0.13, 0.04); Q.det('#4f8a86', L.aw - 0.06, 0.13, 0.012, 0, h - 0.13, 0.032); Q.det('#d9cdb0', w - 0.1, h - 0.16, 0.01, 0, h / 2, -0.034);
      for (const s of [1, -1]) { Q.det(dark, 0.05, h + 0.03, 0.075, s * (w / 2 - 0.02), h / 2, 0); for (const y of [0.05, h - 0.05]) Q.det('#d7ab55', 0.13, 0.1, 0.08, s * (w / 2 - 0.07), y, 0); }
    }
    for (const s of [1, -1]) {
      const x = s * (W / 2 + 0.32); P.cyl('#a2463a', 0.13, 0.15, 2.95, 10, x, 0.34 + 1.47, 0); P.cyl(C.stoneD, 0.22, 0.27, 0.2, 10, x, 0.4, 0); P.box('#3f7d78', 0.24, 0.24, 1.3, x, 3.2, 0); P.det('#e3a24a', 0.26, 0.07, 1.32, x, 3.2, 0);
      for (const z of [0.5, -0.5]) P.box('#a2463a', 0.1, 0.62, 0.1, x, 2.95, z * 0.62, [z > 0 ? 0.7 : -0.7, 0, 0]);
      paperLamp(P, s * (W / 2 - 0.35), 2.86, 0.72, '#ffe0a0', '#ffc061', 0.14);
    }
    P.box('#a2463a', W + 0.7, 0.2, 0.18, 0, 3.12, 0); for (const z of [0.55, -0.55]) P.box('#3f7d78', W + 1.2, 0.12, 0.12, 0, 3.34, z);
    for (let i = 0; i < 9; i++) P.det(i % 2 ? '#e3a24a' : '#d9695a', 0.34, 0.09, 0.2, (i - 4) * 0.98, 3.12, 0);
    addRoof(K, { a: W / 2 + 0.95, b: 1.28, y0: 3.36, rise: 0.74, lift: 0.3, sx: 9, sz: 3, color: C.tile, color2: C.tileL, edge: C.tileL, under: C.woodL, ridge: C.ridge });
  },

  // 대장간 8 x 6: 앞이 트인 작업장, 화덕과 모루
  forge(K, v = 0, roof = null) {
    const P = new Part(K), Lm = K.Lm;
    P.tbox('#8a8278', BAND.stone, 3.6, 7.5, 0.2, 5.5, 0, 0.1, 0, null, { vt: [0, 0.5] });
    const y0 = 0.2, h = 2.5;
    P.wall(C.stone, 3.2, 6.8, h, 0.4, 0, y0, -2.3);
    for (const s of [1, -1]) {
      P.wall(C.stone, 3.2, 0.4, h, 2.6, s * 3.2, y0, -1.0);
      P.box(C.woodD, 0.3, h, 0.3, s * 3.2, y0 + h / 2, 2.0);
      P.box(C.stoneD, 0.46, 0.18, 0.46, s * 3.2, y0 + 0.09, 2.0);
      P.box(C.woodD, 0.24, 0.24, 4.6, s * 3.2, y0 + h - 0.12, -0.1);
    }
    P.box(C.woodD, 6.9, 0.26, 0.26, 0, y0 + h - 0.13, 2.0);
    P.box(C.woodD, 6.9, 0.24, 0.3, 0, y0 + h - 0.12, -2.3);
    // 화덕과 굴뚝
    P.wall('#b0604a', 2.2, 1.7, 1.15, 1.4, -1.7, y0, -1.35);
    P.box('#8a4636', 1.8, 0.12, 1.5, -1.7, y0 + 1.2, -1.35);
    P.box(C.ink, 0.8, 0.5, 0.12, -1.7, y0 + 0.6, -0.68);
    Lm.box(0.64, 0.3, 0.08, '#ff5a1a', { pos: [-1.7, y0 + 0.54, -0.65], color2: '#ffd24a' });
    Lm.box(0.9, 0.06, 0.7, '#ff7a2a', { pos: [-1.7, y0 + 1.27, -1.3] });
    P.wall('#8a4636', 2.2, 0.7, 3.4, 0.7, -1.7, y0 + 1.2, -1.75);
    P.box(C.ink, 0.84, 0.16, 0.84, -1.7, y0 + 4.65, -1.75);
    for (const [x, z, r] of [[-0.55, -1.7, 0.22], [-0.3, -1.4, 0.16], [-0.6, -1.25, 0.14]]) P.rock(r, x, y0 + r * 0.5, z, [1, 0.7, 1], 80 + x * 10, '#1c1c20', '#3a3a42');
    // 모루
    P.cyl(C.wood, 0.32, 0.36, 0.55, 9, 0.7, y0 + 0.275, 0.3);
    P.box(C.iron, 0.3, 0.14, 0.26, 0.7, y0 + 0.62, 0.3);
    P.box('#5a5f6b', 0.72, 0.16, 0.3, 0.7, y0 + 0.76, 0.3);
    P.cone('#5a5f6b', 0.11, 0.34, 6, 1.2, y0 + 0.76, 0.3, [0, 0, -PI / 2]);
    P.box(C.wood, 0.05, 0.05, 0.5, 0.6, y0 + 0.9, 0.42, [0.1, 0.5, 0]);
    P.box(C.iron, 0.16, 0.12, 0.12, 0.72, y0 + 0.9, 0.2, [0.1, 0.5, 0]);
    // 담금질 통, 연장, 칼
    P.tbox(C.wood, BAND.wood, 1.6, 1.1, 0.55, 0.7, 2.2, y0 + 0.275, 0.9);
    P.det(C.water, 0.94, 0.04, 0.54, 2.2, y0 + 0.54, 0.9);
    P.box(C.woodD, 2.6, 0.08, 0.1, 1.2, y0 + 1.75, -2.05);
    for (const [x, hh, c] of [[0.3, 0.6, C.iron], [0.75, 0.7, '#9aa0ac'], [1.2, 0.5, C.iron], [1.65, 0.8, '#9aa0ac'], [2.1, 0.55, C.wood]]) P.det(c, 0.07, hh, 0.04, x, y0 + 1.72 - hh / 2, -2.02);
    for (const [x, r] of [[2.6, 0.12], [2.75, -0.05], [2.9, 0.2]]) P.det('#c8ced8', 0.07, 1.3, 0.02, x, y0 + 0.7, -1.95, [-0.18, 0, r * 0.4]);
    if (roof) roof(K, y0 + h + 0.02); else addRoof(K, { a: 4.25, b: 3.25, y0: y0 + h + 0.02, rise: 1.65, lift: 0.42, sx: 8, sz: 6, color: '#3c3f48', color2: '#646974', edge: '#5a5e68', under: C.wood, ridge: '#a4a49c' });
  },

  // 마구간 9 x 5: 앞이 트인 헛간. 칸막이, 여물통, 짚더미, 벽에 건 안장과 고삐
  stable(K) {
    const P = new Part(K), Lm = K.Lm;
    P.tbox('#a89a80', BAND.stone, 3.6, 8.8, 0.14, 4.8, 0, 0.07, 0, null, { vt: [0, 0.5] });
    const y0 = 0.14, h = 2.75, zb = -2.05, zf = 1.95;
    P.wall(C.clay, 3.2, 8.2, h, 0.22, 0, y0, zb);
    P.wall(C.clayD, 2.4, 8.3, 0.7, 0.28, 0, y0, zb);
    for (const s of [1, -1]) { P.wall(C.clay, 3.2, 0.22, h, 2.4, s * 4.1, y0, -0.95); P.wall(C.clayD, 2.4, 0.28, 0.7, 2.44, s * 4.1, y0, -0.95); }
    for (const x of [-4.1, -1.37, 1.37, 4.1]) {
      P.box(C.woodD, 0.24, h, 0.24, x, y0 + h / 2, zf);
      P.box(C.stoneD, 0.4, 0.16, 0.4, x, y0 + 0.08, zf);
      P.box(C.woodD, 0.16, h, 0.12, x, y0 + h / 2, zb + 0.14);
      P.box(C.woodD, 0.18, 0.2, 4.2, x, y0 + h - 0.1, -0.05);
    }
    P.box(C.woodD, 8.6, 0.24, 0.24, 0, y0 + h - 0.12, zf);
    // 칸막이와 앞을 막은 가로대
    for (const x of [-1.37, 1.37]) for (const y of [0.45, 0.85, 1.25]) P.box(C.woodL, 0.09, 0.16, 3.6, x, y0 + y, -0.05);
    for (const x of [-2.73, 2.73]) for (const y of [0.62, 1.08]) P.box(C.woodL, 2.5, 0.14, 0.09, x, y0 + y, zf);
    // 여물통과 짚
    for (const x of [-2.73, 0, 2.73]) { P.tbox(C.wood, BAND.wood, 1.6, 1.9, 0.42, 0.6, x, y0 + 0.62, zb + 0.55); P.orb(C.thatch, 0.5, x, y0 + 0.82, zb + 0.55, [1.7, 0.36, 0.5], 9, 5); }
    for (const x of [-2.73, 2.73]) P.box(C.thatch, 2.2, 0.06, 3.0, x, y0 + 0.04, -0.1);
    // 가운데 칸: 짚단, 물통, 벽의 안장과 고삐
    for (const [x, y, z, r] of [[-0.55, 0.32, -0.55, 0], [0.45, 0.3, -0.7, 0.3], [-0.05, 0.86, -0.62, 0.1]]) { P.cyl(C.thatch, 0.29, 0.29, 0.9, 10, x, y0 + y, z, [0, r, PI / 2]); P.cyl(C.rope, 0.3, 0.3, 0.06, 10, x, y0 + y, z, [0, r, PI / 2]); }
    P.cyl(C.wood, 0.3, 0.25, 0.44, 10, 0.95, y0 + 0.22, 0.9); P.cyl(C.water, 0.26, 0.26, 0.03, 10, 0.95, y0 + 0.42, 0.9);
    P.box(C.woodD, 1.6, 0.08, 0.3, 0, y0 + 1.75, zb + 0.24);
    P.orb('#8a4a2c', 0.26, -0.35, y0 + 1.92, zb + 0.34, [1.1, 0.55, 0.8], 9, 6); P.box('#c0463a', 0.62, 0.03, 0.42, -0.35, y0 + 1.8, zb + 0.34);
    for (const [x, c] of [[0.35, '#6a3f28'], [0.62, '#3a2a22']]) P.det(c, 0.05, 0.8, 0.04, x, y0 + 1.5, zb + 0.2, [0, 0, 0.12]);
    // 기둥에 건 말굽쇠와 등, 갈퀴
    P.box('#8a8f9a', 0.2, 0.05, 0.05, 1.37, y0 + 1.95, zf + 0.14); for (const s of [1, -1]) P.box('#8a8f9a', 0.05, 0.2, 0.05, 1.37 + s * 0.08, y0 + 2.05, zf + 0.14);
    paperLamp(P, -1.37, y0 + h - 0.62, zf + 0.42, '#ffd27a', '#ffb45a', 0.13);
    P.cyl(C.wood, 0.03, 0.03, 1.9, 6, 3.7, y0 + 0.95, zf + 0.3, [0.16, 0, 0.05]);
    for (const x of [-0.12, 0, 0.12]) P.box(C.wood, 0.03, 0.3, 0.03, 3.62 + x, y0 + 1.98, zf + 0.46, [0.3, 0, 0]);
    void Lm;
    addRoof(K, { tex: 'thatch', a: 4.75, b: 3.0, y0: y0 + h + 0.02, rise: 1.35, round: 3.2, sx: 10, sz: 7, color: C.thatchD, color2: C.thatch, edge: shade(C.thatchD, -0.04), under: C.woodL });
  },

  // 정자 6 x 6 (지나다닐 수 있음)
  pavilion(K) {
    const P = new Part(K);
    P.tbox(C.stone, BAND.stone, 3.6, 5.7, 0.14, 5.7, 0, 0.07, 0, null, { vt: [0, 0.5] });
    planks(P, C.woodL, 5.0, 0.06, 5.0, 0, 0.17, 0, 11);
    for (const sx of [1, -1]) {
      for (const sz of [1, -1]) {
        P.cyl(C.stoneD, 0.26, 0.3, 0.2, 10, sx * 2.25, 0.2, sz * 2.25);
        P.cyl(C.red, 0.17, 0.19, 2.75, 10, sx * 2.25, 0.3 + 1.375, sz * 2.25);
        P.box(C.gold, 0.5, 0.14, 0.5, sx * 2.25, 2.86, sz * 2.25);
      }
    }
    // 창방(단청)
    for (const s of [1, -1]) {
      P.tbox('#ffffff', BAND.dan, 1.6, 4.9, 0.3, 0.2, 0, 2.72, s * 2.25, null, { faces: 'all' });
      P.tbox('#ffffff', BAND.dan, 1.6, 0.2, 0.3, 4.9, s * 2.25, 2.72, 0, null, { faces: 'all' });
      P.box(C.red, 4.9, 0.08, 0.26, 0, 2.92, s * 2.25);
      P.box(C.red, 0.26, 0.08, 4.9, s * 2.25, 2.92, 0);
    }
    // 낮은 난간(뒤·양옆)
    const rails = [[0, -2.25, 0], [2.25, 0, PI / 2], [-2.25, 0, PI / 2]];
    for (const [x, z, yaw] of rails) {
      const R = new Part(K, x, 0.2, z, yaw);
      R.box(C.redD, 4.3, 0.08, 0.1, 0, 0.55, 0);
      R.box(C.redD, 4.3, 0.06, 0.08, 0, 0.2, 0);
      for (const dx of [-1.6, -0.8, 0, 0.8, 1.6]) R.box(C.redD, 0.08, 0.5, 0.08, dx, 0.28, 0);
    }
    plaque(P, '솔바람', 0, 2.7, 2.42, 1.5, 0.5, C.ink, C.gold, 0.15);
    addRoof(K, { a: 3.5, b: 3.5, y0: 3.0, rise: 1.95, lift: 0.8, sx: 8, sz: 8, color: C.tile, color2: C.tileL, edge: C.tileL, under: C.soffit, ridge: C.ridge, finial: 0.2 });
  },

  // 일주문 9 x 2 (지나다닐 수 있음)
  gate(K) {
    const P = new Part(K);
    for (const s of [1, -1]) {
      P.cyl(C.stone, 0.42, 0.5, 0.4, 10, s * 3.3, 0.2, 0);
      P.cyl(C.red, 0.3, 0.34, 4.0, 10, s * 3.3, 0.4 + 2.0, 0);
      P.box(C.gold, 0.8, 0.16, 0.8, s * 3.3, 4.45, 0);
      // 버팀 기둥
      for (const k of [1, -1]) P.cyl(C.redD, 0.1, 0.12, 3.3, 7, s * 3.3, 1.6, k * 0.75, [-k * 0.2, 0, 0]);
    }
    P.tbox('#ffffff', BAND.dan, 1.8, 7.6, 0.42, 0.3, 0, 4.15, 0, null, { faces: 'all' });
    P.box(C.red, 7.8, 0.12, 0.36, 0, 4.42, 0);
    P.tbox('#ffffff', BAND.dan, 1.4, 7.2, 0.3, 0.24, 0, 3.55, 0, null, { faces: 'all' });
    for (let i = 0; i < 9; i++) P.box(i % 2 ? C.red : C.blue, 0.3, 0.22, 0.5, (i - 4) * 0.8, 4.58, 0);
    for (const s of [1, -1]) plaque(new Part(K, 0, 0, 0, s > 0 ? 0 : PI), '호랑이언덕', 0, 3.86, 0.2, 2.5, 0.62, '#22355a', C.gold, 0.14);
    addRoof(K, { a: 5.15, b: 2.05, y0: 4.72, rise: 1.5, lift: 0.85, sx: 12, sz: 4, color: C.tile, color2: C.tileL, edge: C.tileL, under: C.soffit, ridge: C.ridge });
  },

  // 귀문: 저승 쪽으로 열린 검은 대문. 열린 두 문짝 사이로 보랏빛이 소용돌이친다(소용돌이는 gwimun.js)
  gwimun(K) {
    const P = new Part(K), B1 = '#3a2c48', B2 = '#241a32', R = '#8a2f4a';
    P.box(C.stoneD, 9.4, 0.5, 2.6, 0, 0.1, 0); P.box(C.stone, 8.2, 0.24, 3.4, 0, -0.02, 0.2);
    for (const s of [1, -1]) {
      P.cyl(C.stone, 0.5, 0.62, 0.5, 10, s * 3.3, 0.5, 0); P.cyl(B1, 0.36, 0.42, 4.9, 12, s * 3.3, 2.9, 0); P.cyl(R, 0.43, 0.43, 0.3, 12, s * 3.3, 1.3, 0); P.cyl(C.gold, 0.45, 0.45, 0.07, 12, s * 3.3, 1.5, 0); P.cyl(C.gold, 0.45, 0.45, 0.07, 12, s * 3.3, 1.1, 0);
      P.box(B2, 1.0, 4.4, 0.4, s * 4.1, 2.5, -0.1); P.box(C.stoneD, 1.1, 1.1, 0.5, s * 4.1, 0.85, -0.1);
      // 바깥으로 열린 문짝과 쇠못
      const D = new Part(K, s * 2.9, 0, 0.35, s * 1.15); D.box(R, 2.5, 4.3, 0.16, -s * -1.25, 2.55, 0); for (const y of [0.9, 2.5, 4.1]) { D.box(B2, 2.54, 0.2, 0.24, s * 1.25, y, 0); for (let i = 0; i < 5; i++) D.orb(C.gold, 0.075, s * (0.3 + i * 0.47), y, 0.13); D.orb(C.gold, 0.075, s * 0.3, y, -0.13); }
      P.glow('#c88aff', 0.34, 0.5, 0.34, s * 3.95, 4.05, 0.75); P.box(B2, 0.44, 0.08, 0.44, s * 3.95, 4.34, 0.75); P.box(B2, 0.44, 0.08, 0.44, s * 3.95, 3.77, 0.75); P.box(C.gold, 0.06, 0.3, 0.06, s * 3.95, 3.58, 0.75); P.box(B2, 0.1, 0.1, 0.9, s * 3.95, 4.5, 0.4);
    }
    P.box(B1, 8.9, 0.5, 0.56, 0, 5.1, 0); P.box(R, 9.1, 0.14, 0.64, 0, 5.4, 0); P.box(B2, 6.4, 0.2, 0.5, 0, 0.44, 0);
    for (let i = 0; i < 11; i++) P.box(i % 2 ? '#6a4a9a' : R, 0.34, 0.32, 0.9, (i - 5) * 0.84, 5.64, 0);
    plaque(new Part(K), '귀문', 0, 4.86, 0.5, 3.0, 1.15, '#1a1026', '#e8c8ff', 0.16);
    addRoof(K, { a: 5.9, b: 2.3, y0: 5.86, rise: 1.7, lift: 1.05, sx: 12, sz: 4, color: '#4a3c64', color2: '#6a5a8c', edge: '#8a78b0', under: B2, ridge: '#3a2e50' });
  },

  // 우물: 둥근 돌 우물과 초가 지붕
  well(K) {
    const P = new Part(K), B = K.B;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * PI * 2;
      P.rock(0.38, Math.sin(a) * 0.84, 0.24, Math.cos(a) * 0.84, [1.05, 0.7, 0.8], 50 + i, C.stoneD, C.stoneL);
      P.rock(0.36, Math.sin(a + 0.35) * 0.84, 0.62, Math.cos(a + 0.35) * 0.84, [1.05, 0.66, 0.8], 60 + i, C.stoneD, C.stoneL);
    }
    B.cyl(0.74, 0.74, 0.04, 12, C.water, { pos: [0, 0.5, 0] });
    for (const s of [1, -1]) P.cyl(C.wood, 0.075, 0.085, 2.5, 7, s * 1.08, 1.25, 0);
    P.box(C.wood, 2.5, 0.14, 0.14, 0, 2.3, 0);
    P.cyl(C.woodD, 0.14, 0.14, 0.3, 8, 0, 2.18, 0, [0, 0, PI / 2]);
    P.det(C.rope, 0.03, 1.05, 0.03, 0.15, 1.62, 0);
    P.cyl(C.woodL, 0.2, 0.15, 0.3, 9, 0.15, 1.0, 0);
    P.cyl(C.iron, 0.205, 0.205, 0.04, 9, 0.15, 1.08, 0);
    addRoof(K, { tex: 'thatch', a: 1.6, b: 1.0, y0: 2.4, rise: 0.75, round: 3.4, thick: 0.2, sx: 6, sz: 4, rings: [0, 0.2, 0.5, 0.8, 1], color: C.thatchD, color2: C.thatch, edge: shade(C.thatchD, -0.04), under: C.woodL });
  },

  // 당산나무: 굵은 줄기와 드러난 뿌리, 풍성한 잎, 금줄과 오색 천, 돌 제단
  bigtree(K) {
    const B = K.B, P = new Part(K);
    const b0 = '#5e4332', b1 = '#8e6c4c', streak = '#402a20';
    limb(B, [[0, -0.3, 0, 1.25], [0.02, 0.5, 0, 0.98], [0.08, 1.6, 0.02, 0.84], [0.1, 2.6, 0, 0.74], [-0.05, 3.6, 0.06, 0.62], [-0.15, 4.6, 0.1, 0.5]], { seg: 10, c0: b0, c1: b1, streak, seed: 17, cap: null });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2 + 0.4, cs = Math.cos(a), sn = Math.sin(a);
      limb(B, [[cs * 0.55, 0.9, sn * 0.55, 0.34], [cs * 1.2, 0.32, sn * 1.2, 0.26], [cs * 1.95, -0.12, sn * 1.95, 0.1]], { seg: 6, c0: b0, c1: b0, seed: 20 + i });
    }
    const br = [[1, 0.2, 3.4, 2.6, 6.0, 0.5], [-0.9, 0.5, 3.2, -2.6, 5.7, 1.6], [0.2, -1, 3.7, 0.6, 6.2, -2.7], [-0.4, 0.9, 3.9, -0.9, 6.6, 2.6], [0, 0, 4.3, 0.2, 7.2, 0]];
    for (const [dx, dz, y0, x1, y1, z1] of br) {
      const x0 = dx * 0.4 - 0.05, z0 = dz * 0.4;
      limb(B, [[x0, y0, z0, 0.36], [x0 + (x1 - x0) * 0.5, y0 + (y1 - y0) * 0.62, z0 + (z1 - z0) * 0.5, 0.24], [x1, y1, z1, 0.12]], { seg: 6, c0: b1, c1: b1, cap: null });
    }
    // 잎
    K.F = { S: new Builder(), K: new Cards() };
    leafCanopy(K.F.S, K.F.K, [
      [0, 8.3, 0, 3.5, 0.78], [3.2, 6.9, 0.6, 2.5, 0.76], [-3.1, 6.7, 1.8, 2.4, 0.76], [0.6, 7.0, -3.2, 2.5, 0.76], [-1.2, 7.2, 3.1, 2.2, 0.76], [0.3, 10.2, -0.2, 2.3, 0.76],
      [4.7, 8.0, -1.4, 1.35, 0.8], [-4.5, 8.2, -0.6, 1.35, 0.8], [1.8, 9.8, 2.3, 1.5, 0.8], [-2.0, 9.6, -2.0, 1.4, 0.8],
    ], { c0: '#2a7a42', c1: '#66c04c', hi: '#c0ee72', dark: '#195a3e', bend: 0.5, flat: 0.16, seed: 91, cards: 4, inner: 2, size: 1.85, cells: LEAF.round });
    // 금줄과 오색 천
    B.cyl(0.92, 0.95, 0.12, 12, C.rope, { pos: [0.08, 1.5, 0.02], rot: [0.03, 0, 0.04] });
    const cloth = ['#e8503a', '#3a6ad0', '#f6d040', '#fbf6ea', '#34a870'];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2 + 0.2, hh = 0.5 + (i % 3) * 0.16;
      K.D.box(0.14, hh, 0.02, cloth[i % 5], { pos: [0.08 + Math.sin(a) * 0.97, 1.47 - hh / 2, 0.02 + Math.cos(a) * 0.97], rot: [0, a, 0] });
    }
    // 돌 제단과 작은 돌탑
    P.tbox(C.stone, BAND.stone, 2.4, 1.3, 0.22, 0.8, 0, 0.11, 2.0, [0, 0.06, 0], { vt: [0, 0.5] });
    P.box(C.stoneL, 1.0, 0.12, 0.6, 0, 0.28, 2.0, [0, -0.04, 0]);
    P.cyl('#f4ecd6', 0.14, 0.1, 0.12, 8, -0.2, 0.4, 2.0);
    P.rock(0.22, 1.0, 0.1, 1.75, [1, 0.7, 1], 21).rock(0.15, 1.0, 0.3, 1.75, [1, 0.7, 1], 22).rock(0.1, 1.0, 0.44, 1.75, [1, 0.8, 1], 23);
  },

  // 석등
  lantern(K) {
    const B = K.B, Lm = K.Lm;
    B.lathe([[0.001, 0], [0.42, 0], [0.4, 0.14], [0.3, 0.2], [0.26, 0.32], [0.15, 0.36]], 6, C.stoneD, { flat: true, color2: C.stone });
    B.cyl(0.115, 0.14, 0.86, 8, C.stone, { pos: [0, 0.76, 0], color2: C.stoneL });
    B.lathe([[0.13, 1.16], [0.32, 1.3], [0.35, 1.36], [0.34, 1.4], [0.24, 1.4]], 6, C.stone, { flat: true });
    B.cyl(0.235, 0.235, 0.38, 6, C.stoneD, { pos: [0, 1.57, 0] });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2 + PI / 6;
      Lm.box(0.16, 0.24, 0.02, '#ffcf6a', { pos: [Math.sin(a) * 0.207, 1.57, Math.cos(a) * 0.207], rot: [0, a, 0], color2: '#fff0b0' });
    }
    // 지붕돌: 끝이 살짝 들린 육각 지붕과 보주
    B.lathe([[0.2, 1.75], [0.5, 1.73], [0.54, 1.81], [0.28, 1.9], [0.1, 2.05], [0.06, 2.08]], 6, C.stone, { flat: true, color2: C.stoneL });
    B.orb(0.09, C.stoneL, { pos: [0, 2.14, 0], scale: [1, 1.15, 1] }, 7, 5);
    B.cone(0.04, 0.12, 6, C.stoneL, { pos: [0, 2.28, 0] });
  },

  // 장승
  jangseung(K) {
    const P = new Part(K), B = K.B;
    const wood = '#8e6a48', dark = '#553e2c';
    P.rock(0.3, 0.22, 0.1, 0.1, [1, 0.6, 1], 31).rock(0.26, -0.24, 0.09, 0.0, [1, 0.6, 1], 32).rock(0.24, 0.0, 0.08, -0.25, [1, 0.6, 1], 33);
    B.cyl(0.21, 0.25, 1.6, 10, shade(wood, -0.06), { pos: [0, 0.8, 0], color2: wood });
    B.cyl(0.27, 0.22, 0.85, 10, wood, { pos: [0, 2.0, 0], color2: shade(wood, 0.06) });
    P.det(C.paper, 0.17, 0.9, 0.02, 0, 0.95, 0.235);
    hangul('언덕지기').forEach((q, i) => writeSyl(P, C.ink, q, 0, 1.28 - i * 0.215, 0.25, 0.13, 0.165, 0.018));
    P.det(dark, 0.5, 0.07, 0.12, 0, 2.2, 0.22, [0.3, 0, 0]);
    for (const s of [1, -1]) {
      P.cyl(C.paper, 0.08, 0.08, 0.05, 8, s * 0.115, 2.08, 0.235, [PI / 2, 0, 0]);
      P.det(C.ink, 0.05, 0.06, 0.02, s * 0.105, 2.08, 0.265);
    }
    P.det(shade(wood, 0.1), 0.08, 0.22, 0.1, 0, 1.97, 0.26, [-0.15, 0, 0]);
    P.det('#3a1e18', 0.32, 0.1, 0.03, 0, 1.76, 0.245);
    for (let i = 0; i < 5; i++) P.det('#fbf2dc', 0.045, 0.05, 0.02, (i - 2) * 0.06, i % 2 ? 1.74 : 1.78, 0.26);
    P.box(dark, 0.62, 0.05, 0.42, 0, 2.45, 0);
    P.cyl(dark, 0.17, 0.21, 0.18, 8, 0, 2.56, 0);
    P.cyl(C.rope, 0.275, 0.275, 0.06, 10, 0, 1.55, 0);
    P.det('#e8503a', 0.04, 0.2, 0.012, -0.12, 1.44, 0.27);
    P.det('#fbf6ea', 0.04, 0.16, 0.012, 0.13, 1.46, 0.27);
  },

  // 돌탑
  cairn(K) {
    const P = new Part(K);
    const layers = [[6, 0.36, 0.5, 0.2], [5, 0.32, 0.36, 0.6], [4, 0.28, 0.25, 0.96], [3, 0.24, 0.13, 1.28], [1, 0.24, 0, 1.58], [1, 0.14, 0, 1.84]];
    let seed = 40;
    for (const [n, r, rad, y] of layers) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2 + y * 2.1;
        const g = 0.5 + hash3(i, n, 7, seed) * 0.5;
        P.rock(r, Math.cos(a) * rad, y, Math.sin(a) * rad, [1.15, 0.72, 1.0], seed++, mix(C.stoneD, '#78786f', g * 0.6), mix(C.stone, C.stoneL, g), n > 1 ? 0.5 : 1);
      }
    }
  },

  // 짐 상자
  crate(K) {
    const P = new Part(K);
    const crate = (Q, s, h) => {
      Q.tbox(C.woodL, BAND.wood, 1.2, s, h, s, 0, h / 2, 0, null, { faces: 'all' });
      for (const sx of [1, -1]) for (const sz of [1, -1]) Q.box(C.wood, 0.09, h + 0.02, 0.09, sx * (s / 2 - 0.03), h / 2, sz * (s / 2 - 0.03));
      for (const sx of [1, -1]) {
        Q.box(C.wood, 0.08, 0.08, s + 0.03, sx * (s / 2 - 0.03), h - 0.03, 0);
        Q.box(C.wood, s + 0.03, 0.08, 0.08, 0, h - 0.03, sx * (s / 2 - 0.03));
        Q.det(C.wood, s * 1.25, 0.07, 0.03, 0, h / 2, sx * (s / 2 + 0.005), [0, 0, 0.62]);
      }
    };
    crate(new Part(K, -0.12, 0, -0.1, 0.12), 0.95, 0.8);
    crate(new Part(K, -0.2, 0.8, -0.12, 0.6), 0.55, 0.45);
    P.orb('#dcc898', 0.34, 0.42, 0.3, 0.38, [1, 1.05, 0.9], 9, 6, { color2: '#efe0b6' });
    P.cyl('#c8ae7c', 0.06, 0.12, 0.14, 7, 0.42, 0.66, 0.38);
    P.cyl(C.rope, 0.13, 0.13, 0.04, 8, 0.42, 0.6, 0.38);
  },

  // 나룻배 2.2 x 6 (용골 바닥이 y = -0.12)
  boat(K) {
    const P = new Part(K), B = K.B;
    const hull = '#8e6040', keel = '#644430';
    const secs = [[-3.0, 0.35, 0.34, 0.62], [-2.4, 0.78, 0.06, 0.5], [-1.0, 1.05, -0.1, 0.46], [0.8, 1.05, -0.1, 0.46], [2.2, 0.72, 0.04, 0.52], [3.0, 0.2, 0.4, 0.72]];   // z, 반폭, 바닥 y, 뱃전 y
    const outer = secs.map(([z, w, yb, yt]) => [[-w, yt, z], [-w * 0.78, yb, z], [0, yb - 0.04, z], [w * 0.78, yb, z], [w, yt, z]]);
    const inner = secs.map(([z, w, yb, yt]) => [[-w + 0.09, yt, z], [-w * 0.78 + 0.09, yb + 0.1, z], [0, yb + 0.07, z], [w * 0.78 - 0.09, yb + 0.1, z], [w - 0.09, yt, z]]);
    addLoft(B, outer, (i, j) => (j === 2 ? keel : hull), 'out', false, 0, 0, 0.9);
    addLoft(B, inner, () => '#b08456', 'in', false, 0, 0, 0.9);
    // 뱃전(위 테두리), 앞뒤 막음
    for (const side of [0, 4]) addLoft(B, [outer.map((r) => r[side]), inner.map((r) => r[side])], () => keel, 'up', false);
    for (const e of [0, secs.length - 1]) addLoft(B, [outer[e], inner[e]], () => keel, 'out', false);
    P.box(keel, 0.5, 0.5, 0.12, 0, 0.52, 3.0, [-0.35, 0, 0]);
    P.box(keel, 0.8, 0.36, 0.1, 0, 0.5, -3.0, [0.3, 0, 0]);
    // 가로 널(앉는 자리), 바닥 널
    for (const [z, w] of [[-1.5, 1.9], [0.4, 2.0], [1.8, 1.55]]) P.box(C.woodL, w, 0.06, 0.32, 0, 0.34, z);
    P.tbox('#a47a50', BAND.wood, 2.0, 1.5, 0.04, 3.6, 0, 0.02, -0.2, null, { faces: 'top' });
    // 노와 삿대, 밧줄
    B.tube([0.6, 0.44, -2.4], [0.9, 0.55, 1.2], 0.035, 0.03, 6, C.wood);
    B.box(0.16, 0.03, 0.62, C.woodL, { pos: [0.575, 0.43, -2.66], rot: [0.03, -0.085, 0] });
    B.tube([-0.7, 0.42, -1.6], [-0.5, 0.72, 2.9], 0.03, 0.02, 5, '#a08e58');
    P.cyl(C.rope, 0.2, 0.2, 0.09, 9, -0.35, 0.1, 2.2);
    P.cyl(C.wood, 0.06, 0.07, 0.5, 6, 0, 0.75, 2.75);
  },

  // 솟대: 비스듬한 장대 끝에 나무 오리가 바다 쪽을 보고 앉았다. 오색 천이 나부낀다
  sotdae(K) {
    const P = new Part(K), B = K.B, tall = [[0, 0, 4.7, 0.05], [0.34, 0.2, 3.7, -0.1], [-0.3, 0.26, 3.1, 0.12]];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; P.rock(0.2 + (i % 3) * 0.05, Math.cos(a) * 0.42, 0.08, Math.sin(a) * 0.42, [1.1, 0.8, 1], 210 + i, C.stoneD, C.stone); }
    tall.forEach(([x, z, h, lean], i) => {
      const tx = x + lean * h, top = [tx, h, z];
      B.tube([x, 0, z], [x + lean * h * 0.45, h * 0.5, z + 0.03], 0.075, 0.06, 7, '#8f8478', { color2: '#b8aa98' }); B.tube([x + lean * h * 0.45, h * 0.5, z + 0.03], top, 0.06, 0.045, 7, '#a89a88');
      // 오리: 몸, 목, 머리, 부리, 꽁지
      const c = i ? '#9a7a5a' : '#b08a62', y = h + 0.1;
      B.orb(0.17, c, { pos: [tx, y, z], scale: [0.72, 0.62, 1.55], color2: '#d8b88c' }, 10, 7); B.tube([tx, y + 0.04, z + 0.2], [tx, y + 0.27, z + 0.3], 0.055, 0.045, 6, c);
      B.orb(0.085, c, { pos: [tx, y + 0.31, z + 0.33], scale: [0.85, 0.9, 1.15] }, 8, 6); B.cone(0.04, 0.17, 5, '#4a3a2c', { pos: [tx, y + 0.29, z + 0.48], rot: [PI / 2, 0, 0] }); B.box(0.12, 0.03, 0.24, '#6a5440', { pos: [tx, y + 0.06, z - 0.3], rot: [0.35, 0, 0] });
    });
    // 새끼줄과 오색 천
    const cols = ['#d8483a', '#f4efe2', '#3f6cc0', '#f0be3c', '#3a9a6c'];
    for (const y of [1.5, 1.62]) P.cyl(C.rope, 0.115, 0.115, 0.07, 8, 0.05 * y, y, 0.02);
    for (let i = 0; i < 5; i++) { const a = i * 1.25, x = 0.075 + Math.cos(a) * 0.1, z = 0.02 + Math.sin(a) * 0.1; for (let k = 0; k < 4; k++) P.box(k % 2 ? cols[i] : shade(cols[i], 0.05), 0.09, 0.22, 0.012, x + Math.cos(a) * 0.05 * k + 0.05 * k, 1.42 - k * 0.2, z + Math.sin(a) * 0.05 * k, [0.1 * Math.sin(k + i), a, 0.22 + 0.1 * k]); }
  },

  // 허수아비: 낡은 저고리를 걸친 짚 사람. 삿갓에 까치집이 있다
  strawman(K) {
    const P = new Part(K), B = K.B;
    B.tube([0, 0, 0], [0.03, 2.05, 0], 0.06, 0.05, 7, C.wood); B.tube([-0.98, 1.48, 0], [0.98, 1.56, 0], 0.045, 0.04, 6, C.wood);
    B.lathe([[0.4, 0.62], [0.35, 0.95], [0.25, 1.3], [0.21, 1.52], [0.1, 1.66], [0.001, 1.68]], 12, '#6d7a92', { color2: '#8e9cb4' }); P.cyl('#7a4a34', 0.275, 0.29, 0.09, 12, 0.02, 1.16, 0);
    for (const s of [1, -1]) {
      B.tube([s * 0.14, 1.52, 0], [s * 0.72, 1.5 + s * 0.02, 0], 0.13, 0.17, 8, '#7a88a0'); P.box('#efe6d2', 0.05, 0.36, 0.3, s * 0.74, 1.5 + s * 0.02, 0);
      for (let i = 0; i < 7; i++) { const a = i * 0.9; B.tube([s * 0.74, 1.5, 0], [s * (0.98 + (i % 3) * 0.05), 1.5 + Math.sin(a) * 0.13 - 0.05, Math.cos(a) * 0.13], 0.016, 0.006, 4, i % 2 ? '#e6ca78' : '#c8a552'); }
      B.box(0.1, 0.62, 0.02, '#efe6d2', { pos: [s * 0.09, 1.36, 0.225], rot: [-0.12, 0, s * 0.3] });
    }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2, r = 0.36; B.tube([Math.sin(a) * r, 0.68, Math.cos(a) * r], [Math.sin(a) * (r + 0.09), 0.36 + (i % 3) * 0.06, Math.cos(a) * (r + 0.09)], 0.022, 0.007, 4, i % 2 ? '#e6ca78' : '#c8a552'); }
    B.orb(0.235, '#e8d29a', { pos: [0.03, 1.9, 0.01], scale: [0.95, 1.08, 0.95], color2: '#f6e8bc' }, 12, 9); P.cyl(C.rope, 0.13, 0.15, 0.06, 9, 0.02, 1.68, 0);
    for (const s of [1, -1]) P.det('#4a3626', 0.09, 0.024, 0.02, 0.03 + s * 0.085, 1.93, 0.228, [0, s * 0.3, s * -0.2]); P.det('#4a3626', 0.12, 0.022, 0.02, 0.03, 1.8, 0.226, [0, 0, 0.12]);
    B.cone(0.58, 0.34, 16, '#b8934a', { pos: [0.03, 2.2, 0], rot: [0.06, 0, 0.09], color2: '#e6c87e' }); P.cyl('#8f6e34', 0.585, 0.585, 0.025, 16, 0.045, 2.04, 0.01, [0.06, 0, 0.09]);
    for (let i = 0; i < 11; i++) { const a = i * 2.1; B.tube([0.1 + Math.cos(a) * 0.17, 2.36, Math.sin(a) * 0.17], [0.1 + Math.cos(a + 1) * 0.2, 2.42 + (i % 3) * 0.02, Math.sin(a + 1) * 0.2], 0.014, 0.01, 4, i % 2 ? '#6a4c34' : '#8a6a48'); }
    for (const [x, z] of [[0.06, 0.03], [0.14, -0.04]]) P.orb('#cfe4ea', 0.05, x, 2.43, z, [0.85, 1.15, 0.85], 7, 5);
  },

  // 난파선: 옆으로 기운 채 모래에 반쯤 묻힌 배. 갈비뼈가 드러나고 부러진 돛대에 찢긴 돛이 걸려 있다
  wreck(K) {
    const P = new Part(K), B = K.B, tilt = 0.34, S = 1.86, hull = '#6d5646', keel = '#463629';
    const rt = ([x, y, z]) => [x * Math.cos(tilt) - y * Math.sin(tilt) + 0.25, x * Math.sin(tilt) + y * Math.cos(tilt) - 0.15 + z * 0.045, z];
    const secs = [[-3.0, 0.62, 0.3, 0.86], [-2.3, 0.92, 0.02, 0.6], [-1.0, 1.06, -0.18, 0.5], [0.8, 1.05, -0.18, 0.5], [2.1, 0.76, 0.0, 0.62], [3.0, 0.24, 0.42, 0.96]].map((r) => r.map((v) => v * S));
    const pt = (i, u) => { const [z, w, yb, yt] = secs[i], a = Math.abs(u), yy = a < 0.72 ? yb * (1 - a * 0.1) : yb + (yt * 1.35 - yb) * ((a - 0.72) / 0.28); return rt([Math.sign(u) * w * Math.min(1, a * 1.12), yy, z]); };
    // 뱃바닥은 성하고, 오른쪽 옆구리는 널이 뜯겨 나갔다
    const U = [-1, -0.86, -0.72, -0.36, 0, 0.36, 0.72], out = secs.map((_, i) => U.map((u) => pt(i, u)));
    addLoft(B, out, (i, j) => (j === 3 || j === 4 ? keel : (i + j) % 2 ? hull : shade(hull, 0.05)), 'out', false, 0, 0, 2.2);
    addLoft(B, out.map((r) => r.map(([x, y, z]) => [x * 0.95 + 0.01, y + 0.1, z * 0.985])), (i, j) => ((i * 3 + j) % 2 ? '#8a6e56' : '#7d6350'), 'in', false, 0, 0, 2.2);
    // 갈비뼈와 남은 널 몇 장
    for (let i = 0; i < 9; i++) {
      const t = 0.35 + i * 0.52, k = Math.min(4, Math.floor(t)), f = t - k, L = (u) => { const a = pt(k, u), b = pt(k + 1, u); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
      const cut = i % 4 === 2 ? 0.88 : 1; B.tube(L(0.66), L(0.84 * cut), 0.09, 0.08, 6, keel); B.tube(L(0.84 * cut), L(1 * cut), 0.08, 0.05, 6, '#5c4838'); B.tube(L(-0.99), L(-1.06), 0.09, 0.05, 6, keel);
    }
    for (const [i, u, l] of [[1, 0.8, 0.9], [2, 0.88, 0.7], [3, 0.8, 0.95]]) { const a = pt(i, u), b = pt(i + 1, u); const m = (t) => a.map((v, q) => v + (b[q] - v) * t); const p0 = m(0.05), p1 = m(l); B.tube(p0, p1, 0.1, 0.09, 4, shade(hull, 0.08)); }
    P.box(keel, 0.42, 1.7, 0.3, 0.08, 1.75, 5.7, [-0.4, 0, tilt]);
    // 부러진 돛대와 찢긴 돛
    B.tube(rt([0, 0.1, 0.4]), [-1.45, 3.7, 0.65], 0.17, 0.13, 8, '#7a5e48'); B.tube([-1.45, 3.7, 0.65], [-1.62, 4.02, 0.68], 0.1, 0.01, 5, '#a8865e'); B.tube([-1.38, 3.45, 0.66], [2.6, 0.42, 2.7], 0.11, 0.08, 7, '#7a5e48');
    const yard = (t) => [-1.38 + 3.98 * t, 3.45 - 3.03 * t, 0.66 + 2.04 * t], rows = [...Array(7)].map((_, i) => { const t = 0.08 + i * 0.13, [x, y, z] = yard(t), d = [1.5, 1.15, 1.7, 0.8, 1.35, 0.7, 0.35][i]; return [[x, y - 0.06, z], [x - 0.1, y - d * 0.5, z + 0.26], [x - 0.02, Math.max(0.1, y - d), z + 0.12]]; });
    addLoft(B, rows, (i) => (i % 2 ? '#c8a070' : '#b98f60'), 'z', false); addLoft(B, rows.map((r) => r.map(([x, y, z]) => [x, y, z - 0.04])), () => '#8f6c46', '-z', false);
    // 흩어진 짐과 조개, 엉킨 밧줄, 이끼
    for (const [x, z, s, r] of [[2.3, -1.6, 0.6, 0.5], [2.9, 0.4, 0.45, 1.2]]) P.tbox('#9a7a58', BAND.wood, 1.2, s, s * 0.8, s, x, s * 0.26, z, [0.2, r, 0.22], { faces: 'all' });
    P.jar('#6a4432', 0.32, 2.1, 0.02, 3.3); P.cyl(C.rope, 0.34, 0.36, 0.14, 11, 1.9, 0.08, -3.1); P.cyl(C.rope, 0.22, 0.24, 0.12, 10, 1.95, 0.2, -3.08);
    for (let i = 0; i < 9; i++) { const a = pt(1 + (i % 4), -0.5 - (i % 3) * 0.16); P.orb(i % 2 ? '#6f9a5e' : '#8fb074', 0.24 + (i % 3) * 0.08, a[0] - 0.03, a[1] + 0.02, a[2] + (i % 5) * 0.3, [0.6, 0.8, 1.3], 7, 5); }
    for (let i = 0; i < 8; i++) P.orb(i % 2 ? '#f4e6d4' : '#e6b8a4', 0.1, 2 + Math.sin(i * 2.2) * 1.3, 0.05, -2 + i * 0.72, [1.2, 0.5, 1], 7, 4);
  },

  // 바람개비: 높은 장대에 매단 오색 종이 바람개비 셋
  vane(K) {
    const P = new Part(K), B = K.B, cols = ['#e0483a', '#fbf4e2', '#3f6cc0', '#f2be3a', '#36996a'];
    P.rock(0.34, 0, 0.1, 0, [1.3, 0.7, 1.3], 230, C.stoneD, C.stone).rock(0.22, 0.4, 0.06, 0.2, [1.1, 0.7, 1], 231, C.stoneD, C.stone); B.tube([0, 0, 0], [0, 3.9, 0], 0.07, 0.05, 7, C.wood);
    B.tube([-0.85, 2.95, 0], [0.85, 2.95, 0], 0.04, 0.04, 6, C.wood); for (const s of [1, -1]) B.tube([s * 0.8, 2.95, 0], [0, 3.45, 0], 0.025, 0.025, 5, C.wood);
    [[0, 3.92, 0.62], [-0.85, 2.95, 0.44], [0.85, 2.95, 0.44]].forEach(([x, y, r], q) => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * PI * 2 + q * 0.3, b = a + PI / 4, g = new THREE.BufferGeometry();
        const v = [[0, 0, 0.03], [Math.cos(a) * r, Math.sin(a) * r, 0.02], [Math.cos(b) * r * 0.62, Math.sin(b) * r * 0.62, 0.17], [0, 0, 0.0], [Math.cos(a) * r, Math.sin(a) * r, -0.01], [Math.cos(b) * r * 0.62, Math.sin(b) * r * 0.62, 0.14]];
        g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3)); g.setIndex([0, 1, 2, 3, 5, 4]); g.computeVertexNormals(); B.add(g, cols[(i + q) % 5], { pos: [x, y, 0.1] });
      }
      P.orb(C.gold, 0.055, x, y, 0.17, [1, 1, 1], 8, 6); B.tube([x, y, -0.05], [x, y, 0.12], 0.02, 0.02, 5, C.woodD);
    });
    for (let i = 0; i < 4; i++) P.box(cols[i], 0.1, 0.7 - i * 0.08, 0.014, -0.5 + i * 0.33, 2.58 + i * 0.03, 0.02, [0.12 * (i - 1), 0, 0.16]);
  },

  // 화톳불: 돌을 두른 자리에 통나무를 세우고 불을 피웠다(불꽃은 엔진이 피워 올린다)
  bonfire(K) {
    const P = new Part(K), B = K.B, Lm = K.Lm;
    for (let i = 0; i < 11; i++) { const a = (i / 11) * PI * 2; P.rock(0.3, Math.cos(a) * 1.02, 0.12, Math.sin(a) * 1.02, [1, 0.75, 1], 61 + i, C.stoneD, C.stone); }
    B.cyl(0.95, 1.0, 0.08, 12, '#3a302c', { pos: [0, 0.05, 0] });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2 + 0.2; B.tube([Math.cos(a) * 0.74, 0.04, Math.sin(a) * 0.74], [Math.cos(a) * 0.06, 1.42 + (i % 3) * 0.1, Math.sin(a) * 0.06], 0.095, 0.06, 6, i % 2 ? C.woodD : C.wood); }
    for (let i = 0; i < 10; i++) { const a = i * 2.4, r = 0.12 + (i % 4) * 0.17; Lm.orb(0.13, i % 2 ? '#ff7a2a' : '#ffc04a', { pos: [Math.cos(a) * r, 0.14, Math.sin(a) * r], scale: [1, 0.6, 1] }, 6, 4); }
    // 둘러앉는 통나무
    for (const a of [0.5, 2.6, 4.7]) { B.cyl(0.17, 0.17, 1.15, 8, C.wood, { pos: [Math.cos(a) * 1.72, 0.17, Math.sin(a) * 1.72], rot: [PI / 2, 0, a], color2: C.woodL }); }
  },

  // 황포돛배 4 x 11: 황토 물을 들인 돛 둘. 물에 뜬 채로 뱃전이 1.1m 솟는다
  sailboat(K) {
    const P = new Part(K), B = K.B, hull = '#8a5c3c', keel = '#5c3e2c', S = 1.86;
    const secs = [[-3.0, 0.62, 0.3, 0.86], [-2.3, 0.92, 0.02, 0.6], [-1.0, 1.06, -0.18, 0.5], [0.8, 1.05, -0.18, 0.5], [2.1, 0.76, 0.0, 0.62], [3.0, 0.24, 0.42, 0.96]].map((r) => r.map((v) => v * S));
    const outer = secs.map(([z, w, yb, yt]) => [[-w, yt, z], [-w * 0.8, yb, z], [0, yb - 0.08, z], [w * 0.8, yb, z], [w, yt, z]]);
    const inner = secs.map(([z, w, yb, yt]) => [[-w + 0.13, yt, z], [-w * 0.8 + 0.13, yb + 0.2, z], [0, yb + 0.16, z], [w * 0.8 - 0.13, yb + 0.2, z], [w - 0.13, yt, z]]);
    addLoft(B, outer, (i, j) => (j === 2 ? keel : hull), 'out', false, 0, 0, 1.6);
    addLoft(B, inner, () => '#a87c50', 'in', false, 0, 0, 1.6);
    for (const side of [0, 4]) addLoft(B, [outer.map((r) => r[side]), inner.map((r) => r[side])], () => keel, 'up', false);
    for (const e of [0, secs.length - 1]) addLoft(B, [outer[e], inner[e]], () => keel, 'out', false);
    P.box(keel, 0.5, 1.0, 0.24, 0, 1.75, 5.6, [-0.4, 0, 0]); P.box(keel, 1.9, 0.2, 0.3, 0, 1.6, -5.4);
    P.tbox('#a47a50', BAND.wood, 2.0, 3.0, 0.08, 7.4, 0, 0.42, -0.5, null, { faces: 'top' });
    // 고물의 뜸집과 짐
    P.tbox(C.thatchD, BAND.thatch, 2.4, 2.5, 0.9, 2.2, 0, 0.95, -3.4, null, { faces: 'all' }); P.box(C.thatch, 2.7, 0.14, 2.4, 0, 1.46, -3.4);
    for (const [x, z, s] of [[-0.6, 0.6, 0.7], [0.5, 0.9, 0.55], [0.1, -0.6, 0.5]]) P.tbox(C.woodL, BAND.wood, 1.2, s, s * 0.8, s, x, 0.46 + s * 0.4, z, [0, x, 0], { faces: 'all' });
    // 돛대와 돛: 활대 아홉 줄에 부푼 황토빛 천
    const sail = (z, h, w, y0) => {
      B.cyl(0.08, 0.13, h, 8, C.wood, { pos: [0, h / 2 + 0.2, z], color2: C.woodL });
      const n = 8, top = h - 0.3, ring = (t) => { const y = y0 + (top - y0) * t, ww = w * (1 - 0.16 * t), b = 0.55 * Math.sin(PI * (0.15 + 0.75 * t)); return [[-ww * 0.36, y, z + 0.14], [-ww * 0.1, y, z + 0.14 + b * 0.8], [ww * 0.2, y, z + 0.14 + b], [ww * 0.46, y, z + 0.14 + b * 0.75], [ww * 0.64, y + 0.05, z + 0.14 + b * 0.2]]; };
      const front = [...Array(n + 1)].map((_, i) => ring(i / n)), back = front.map((r) => r.map(([x, y, zz]) => [x, y, zz - 0.05]));
      addLoft(B, front, (i) => (i % 2 ? '#d89a4a' : '#e2aa5c'), 'z', false); addLoft(B, back, (i) => (i % 2 ? '#b87c38' : '#c48a46'), '-z', false);
      for (let i = 0; i <= n; i++) { const r = front[i]; for (let k = 0; k + 1 < r.length; k++) B.tube([r[k][0], r[k][1], r[k][2] + 0.03], [r[k + 1][0], r[k + 1][1], r[k + 1][2] + 0.03], 0.035, 0.035, 5, '#7a5230'); }
      for (const s of [1, -1]) B.tube([0, h, z], [s * 1.6, 1.0, z - 1.3], 0.018, 0.018, 4, '#c8b07a');
    };
    sail(1.7, 7.0, 3.6, 1.5); sail(-1.4, 8.2, 4.4, 1.7);
    P.det('#c4402f', 0.9, 0.34, 0.03, 0.45, 8.3, -1.4);
  },

  // 얼음 바위 5 x 5: 바위 틈에서 솟은 푸른 얼음 기둥들
  icecrag(K) {
    const P = new Part(K), B = K.B;
    P.rock(1.75, 0.1, 0.5, 0, [1.25, 0.75, 1.15], 71, '#5c6a80', '#94a4b8').rock(1.1, -1.4, 0.35, 0.8, [1.1, 0.7, 1], 72, '#5c6a80', '#94a4b8').rock(0.95, 1.5, 0.3, -0.8, [1.1, 0.7, 1], 73, '#5c6a80', '#8a9ab0');
    const spike = (x, z, r, h, rx, rz, c0 = '#5fa4d4', c1 = '#dff4ff') => {
      const g = new THREE.CylinderGeometry(r * 0.68, r, h, 6); g.translate(0, h / 2, 0); B.add(g, c0, { pos: [x, 0.1, z], rot: [rx, x * 2, rz], color2: c1, flat: true });
      const t = new THREE.ConeGeometry(r * 0.68, r * 1.5, 6); t.translate(0, h + r * 0.75, 0); B.add(t, c1, { pos: [x, 0.1, z], rot: [rx, x * 2, rz], color2: '#ffffff', flat: true });
    };
    spike(0.1, 0, 0.78, 3.4, 0.06, -0.08); spike(-0.85, 0.35, 0.55, 2.3, 0.12, 0.3); spike(0.95, -0.2, 0.52, 2.6, -0.1, -0.3); spike(0.35, 0.95, 0.42, 1.7, 0.42, -0.1); spike(-0.35, -0.9, 0.46, 2.0, -0.38, 0.12);
    spike(-1.6, -0.35, 0.32, 1.2, -0.1, 0.62); spike(1.75, 0.55, 0.3, 1.1, 0.2, -0.66); spike(-1.0, 1.35, 0.26, 0.9, 0.6, 0.35);
    P.orb('#f4f9ff', 0.8, 0.5, 1.12, -0.5, [1.3, 0.35, 1.1], 9, 6).orb('#f4f9ff', 0.55, -1.35, 0.98, 0.9, [1.3, 0.35, 1.1], 8, 6);
  },

  // 산신각 5 x 4: 붉은 기둥과 단청, 안쪽의 호랑이 그림과 촛불
  tigershrine(K) {
    const P = new Part(K), Lm = K.Lm;
    P.tbox(C.stoneD, BAND.stone, 3.6, 4.7, 0.2, 3.7, 0, 0.1, 0, null, { vt: [0, 0.5] });
    P.tbox(C.stone, BAND.stone, 3.6, 4.2, 0.24, 3.2, 0, 0.32, -0.1, null, { vt: [0.5, 1] });
    P.box(C.stone, 1.6, 0.14, 0.5, 0, 0.27, 1.72);
    P.box(C.stoneL, 1.6, 0.12, 0.4, 0, 0.14, 2.0);
    const y0 = 0.44, h = 2.1, zc = -0.35, W = 3.2, D = 2.2, zf = zc + D / 2;
    // 벽(뒤·옆), 앞은 트임
    P.box(C.plaster, W, h, 0.14, 0, y0 + h / 2, zc - D / 2);
    for (const s of [1, -1]) {
      P.box(C.plaster, 0.14, h, D, s * (W / 2), y0 + h / 2, zc);
      P.box(C.redD, 0.16, 0.6, D + 0.02, s * (W / 2), y0 + 0.3, zc);
      for (const k of [1, -1]) P.cyl(C.red, 0.13, 0.15, h, 10, s * (W / 2), y0 + h / 2, zc + (k * D) / 2);
      P.tbox('#ffffff', BAND.dan, 1.4, 0.22, 0.26, D + 0.3, s * (W / 2), y0 + h - 0.13, zc, null, { faces: 'all' });
      P.box(C.redD, 0.9, 0.55, 0.1, s * (W / 2 - 0.5), y0 + 0.28, zf);
    }
    P.box(C.redD, W + 0.02, 0.6, 0.16, 0, y0 + 0.3, zc - D / 2);
    planks(P, C.woodL, W - 0.1, 0.06, D - 0.1, 0, y0 + 0.03, zc, 5);
    for (const z of [zf, zc - D / 2]) {
      P.tbox('#ffffff', BAND.dan, 1.4, W + 0.3, 0.26, 0.22, 0, y0 + h - 0.13, z, null, { faces: 'all' });
      P.box(C.red, W + 0.4, 0.08, 0.26, 0, y0 + h + 0.04, z);
    }
    plaque(P, '산신각', 0, y0 + h - 0.02, zf + 0.26, 1.3, 0.42, C.ink, C.gold, 0.2);
    // 호랑이 그림(산신도)
    const zb = zc - D / 2 + 0.09;
    P.box(C.gold, 1.86, 1.36, 0.03, 0, y0 + 1.25, zb);
    P.det('#fbf2dc', 1.74, 1.24, 0.03, 0, y0 + 1.25, zb + 0.012);
    K.D.orb(0.36, '#f49a34', { pos: P.p(0.15, y0 + 1.05, zb + 0.03), scale: [1.5, 0.95, 0.12] }, 9, 6);
    K.D.orb(0.24, '#f49a34', { pos: P.p(-0.42, y0 + 1.38, zb + 0.04), scale: [1.05, 1, 0.14] }, 9, 6);
    for (const s of [1, -1]) P.det('#f49a34', 0.1, 0.12, 0.03, -0.42 + s * 0.17, y0 + 1.62, zb + 0.04);
    for (const [x, r] of [[-0.1, 0.25], [0.15, -0.2], [0.4, 0.25]]) P.det(C.ink, 0.05, 0.4, 0.02, x, y0 + 1.1, zb + 0.08, [0, 0, r]);
    for (const s of [1, -1]) P.det(C.ink, 0.045, 0.05, 0.02, -0.42 + s * 0.09, y0 + 1.42, zb + 0.08);
    P.det('#fbf2dc', 0.14, 0.07, 0.02, -0.42, y0 + 1.28, zb + 0.08);
    P.det('#f49a34', 0.5, 0.07, 0.03, 0.78, y0 + 1.2, zb + 0.04, [0, 0, 0.9]);
    P.det('#4a9a5c', 0.5, 0.3, 0.02, 0.6, y0 + 1.72, zb + 0.04, [0, 0, 0.2]);
    // 제단, 향로, 촛불
    P.box(C.red, 1.6, 0.5, 0.55, 0, y0 + 0.31, zc - 0.45);
    P.box(C.gold, 1.66, 0.05, 0.6, 0, y0 + 0.58, zc - 0.45);
    P.cyl('#a08e58', 0.12, 0.08, 0.14, 8, 0, y0 + 0.68, zc - 0.42);
    for (const s of [1, -1]) {
      P.cyl('#fbf6ea', 0.035, 0.04, 0.22, 6, s * 0.55, y0 + 0.72, zc - 0.42);
      Lm.cone(0.04, 0.12, 6, '#ffb23a', { pos: [s * 0.55, y0 + 0.89, zc - 0.42], color2: '#fff0a0' });
    }
    // 앞마당의 작은 돌 등잔
    for (const s of [1, -1]) {
      P.cyl(C.stoneD, 0.12, 0.16, 0.5, 6, s * 1.9, 0.45, 1.4);
      P.cyl(C.stone, 0.2, 0.14, 0.08, 6, s * 1.9, 0.74, 1.4);
      Lm.cyl(0.11, 0.11, 0.14, 6, '#ffc45a', { pos: [s * 1.9, 0.85, 1.4], color2: '#fff0b0' });
      P.cone(C.stoneD, 0.24, 0.16, 6, s * 1.9, 1.0, 1.4);
    }
    addRoof(K, { a: 2.85, b: 2.35, y0: y0 + h + 0.08, rise: 1.5, lift: 0.72, sx: 8, sz: 6, color: C.tile, color2: C.tileL, edge: C.tileL, under: C.soffit, ridge: C.ridge, z: -0.1 });
  },
};

// ------------------------------------------------------------------ 다리·선착장
export const DECK_BUILD = {};        // 널다리와 선착장 말고 다른 다리(latetown.js)
function buildDeck(deck, K) {
  if (DECK_BUILD[deck.kind]) return DECK_BUILD[deck.kind](deck, K);
  const L = deck.len, W = deck.wid, pier = deck.kind === 'pier';
  const P = new Part(K);
  const n = Math.max(4, Math.round(L / 0.92)), pl = L / n;
  for (let i = 0; i < n; i++) {
    const k = hash3(i, 3, 11, 5);
    P.tbox(shade(C.plank, (k - 0.5) * 0.1), BAND.wood, 5.5, W, 0.14, pl - 0.035, 0, -0.07, -L / 2 + pl * (i + 0.5), null, { faces: 'top', u0: k });
  }
  for (const x of [-(W / 2 - 0.45), 0, W / 2 - 0.45]) P.box(C.woodD, 0.24, 0.3, L, x, -0.29, 0);
  const span = pier ? 4.5 : 6.6;
  const np = Math.max(2, Math.round((L - 2) / span) + 1);
  for (let i = 0; i < np; i++) {
    const z = -L / 2 + 1 + ((L - 2) * i) / (np - 1);
    const px = W / 2 - (pier ? 0.05 : 0.4);
    for (const s of [1, -1]) {
      const tall = pier && (i + (s > 0 ? 0 : 1)) % 2 === 0;
      const top = pier ? (tall ? 1.0 : 0.12) : -0.3;
      P.cyl(C.woodD, 0.19, 0.22, top + 7.4, 8, s * px, (top - 7.4) / 2, z, null, { open: !pier, color2: C.wood });
      if (pier && tall) {
        P.cyl(C.rope, 0.215, 0.215, 0.16, 8, s * px, 0.62, z);
        P.cyl(C.wood, 0.14, 0.2, 0.08, 8, s * px, 1.04, z);
      }
    }
    P.box(C.woodD, W + (pier ? 0.5 : 0.1), 0.28, 0.3, 0, -0.58, z);
    P.box(C.wood, 0.12, 0.12, Math.hypot(2 * px, 3.2), 0, -2.4, z, [Math.atan2(3.2, 2 * px), PI / 2, 0]);
    P.box(C.wood, 0.12, 0.12, Math.hypot(2 * px, 3.2), 0, -2.4, z + 0.13, [-Math.atan2(3.2, 2 * px), PI / 2, 0]);
  }
  if (pier) {
    for (const s of [1, -1]) P.box(C.wood, 0.14, 0.12, L, s * (W / 2 - 0.2), 0.06, 0);
  } else {
    // 난간
    const rx = W / 2 - 0.12;
    const nr = Math.max(2, Math.round(L / 2.3));
    for (const s of [1, -1]) {
      for (let i = 0; i <= nr; i++) {
        const z = -L / 2 + 0.15 + ((L - 0.3) * i) / nr;
        const end = i === 0 || i === nr;
        const hh = end ? 1.4 : 1.08;
        P.box(C.redD, end ? 0.24 : 0.15, hh, end ? 0.24 : 0.15, s * rx, hh / 2, z);
        P.box(end ? C.gold : C.red, end ? 0.3 : 0.2, 0.07, end ? 0.3 : 0.2, s * rx, hh + 0.03, z);
        if (end) P.orb(C.gold, 0.13, s * rx, hh + 0.17, z, [1, 1.2, 1], 7, 5);
      }
      P.box(C.red, 0.11, 0.1, L - 0.3, s * rx, 0.95, 0);
      P.box(C.redD, 0.08, 0.08, L - 0.3, s * rx, 0.5, 0);
      P.box(C.wood, 0.1, 0.12, L, s * rx, 0.06, 0);
    }
  }
}

// ------------------------------------------------------------------ 만들기
const cache = new Map();

// 묶음 → { main (본체 + 잔 장식), line (외곽선을 두를 본체), lamp, foliage }
export function finishKit(K) {
  const line = K.B.empty ? null : K.B.build();
  const det = K.D.empty ? null : K.D.build();
  let main = line;
  if (line && det) {
    main = mergeTwo(line, det);
    det.dispose();
  } else if (det) main = det;
  let foliage = null;
  if (K.F) foliage = joinLeaves([K.F.S.empty ? null : K.F.S.build()], K.F.K, 1.6);
  return { main, hull: line, smoke: K.smoke || null, frost: K.Ic ? K.Ic.build() : null, lamp: K.Lm.empty ? null : K.Lm.build(), window: K.Wn.empty ? null : K.Wn.build(), cloth: K.Cl && clothGeo(K.Cl), foliage };
}
function mergeTwo(a, b) {
  const g = new THREE.BufferGeometry();
  const na = a.attributes.position.count;
  for (const name of ['position', 'normal', 'color', 'uv']) {
    const A = a.attributes[name], Bq = b.attributes[name];
    const arr = new Float32Array(A.array.length + Bq.array.length);
    arr.set(A.array, 0); arr.set(Bq.array, A.array.length);
    g.setAttribute(name, new THREE.BufferAttribute(arr, A.itemSize));
  }
  const ia = a.index.array, ib = b.index.array;
  const idx = new Uint32Array(ia.length + ib.length);
  idx.set(ia, 0);
  for (let i = 0; i < ib.length; i++) idx[ia.length + i] = ib[i] + na;
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

export function makeGroup(e, name) {
  const g = new THREE.Group();
  g.name = name;
  if (e.main) {
    const main = new THREE.Mesh(e.main, structMaterial());
    main.name = 'body';
    main.castShadow = true;
    main.receiveShadow = true;
    g.add(main);
    if (e.hull) {
      const ol = new THREE.Mesh(outlineGeometry(e.hull), propOutline({ thick: 0.03, fadeT: 4 }));
      ol.name = 'outline';
      ol.userData.outline = true;
      ol.matrixAutoUpdate = false;
      main.add(ol);
    }
  }
  if (e.foliage) {
    const f = new THREE.Mesh(e.foliage, leafMaterial(SWAY_BIG));
    f.name = 'foliage';
    f.userData.sway = true;
    f.castShadow = true;
    g.add(f);
  }
  if (e.frost) { const m = new THREE.Mesh(e.frost, baseMaterial()); m.name = 'frost'; m.userData.frost = true; m.castShadow = true; g.add(m); }
  if (e.smoke) g.userData.smoke = e.smoke;
  if (e.cloth) { const m = new THREE.Mesh(e.cloth, clothMaterial()); m.name = 'cloth'; m.userData.sway = true; m.castShadow = true; g.add(m); }
  for (const [geo, mat] of [[e.lamp, lampMaterial], [e.window, windowMaterial]]) {
    if (!geo) continue;
    const lamp = new THREE.Mesh(geo, mat());
    lamp.name = 'lamp';
    lamp.userData.lamp = true;
    lamp.userData.window = geo === e.window;
    g.add(lamp);
  }
  return g;
}

export function createStructure(kind) {
  let e = cache.get('s:' + kind);
  if (!e) {
    const K = kit();
    const [k, v] = kind.split(':');
    (BUILD[k] || BUILD.crate)(K, v && isNaN(v) ? v : +v || 0);
    e = finishKit(K);
    cache.set('s:' + kind, e);
  }
  const g = makeGroup(e, kind);
  g.userData.kind = kind;
  return g;
}

export function createDeck(deck) {
  const key = 'd:' + deck.kind + ':' + deck.len + ':' + deck.wid;
  let e = cache.get(key);
  if (!e) {
    const K = kit();
    buildDeck(deck, K);
    e = finishKit(K);
    cache.set(key, e);
  }
  const g = makeGroup(e, deck.id || deck.kind);
  g.userData.deck = deck.id || deck.kind;
  return g;
}

export const STRUCTURE_KINDS = Object.keys(BUILD);

// 캐시한 지오메트리를 모두 해제(게임 종료·핫 리로드용)
export function disposeStructures() {
  for (const e of cache.values()) {
    e.main.dispose();
    if (e.hull && e.hull !== e.main) { e.hull.userData.outline?.dispose(); e.hull.dispose(); }
    if (e.lamp) e.lamp.dispose();
    if (e.window) e.window.dispose();
    if (e.foliage) e.foliage.dispose();
    e.cloth?.dispose(); e.frost?.dispose();
  }
  cache.clear();
}
