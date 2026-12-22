// 이어 붙는(타일) 노이즈 텍스처. 하늘의 구름, 땅의 붓자국, 물결 반짝임이 함께 쓴다.
//   R: 부드러운 프랙탈 노이즈   G: 뭉게(billow) 노이즈   B: 잔 노이즈   A: 다른 시드의 프랙탈
import * as THREE from 'three';

function hash(ix, iy, seed) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
// 주기 per 로 이어지는 값 노이즈
function pnoise(x, y, per, seed) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % per) + per) % per, x1 = (x0 + 1) % per;
  const y0 = ((iy % per) + per) % per, y1 = (y0 + 1) % per;
  const a = hash(x0, y0, seed), b = hash(x1, y0, seed), c = hash(x0, y1, seed), d = hash(x1, y1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function pfbm(u, v, base, oct, seed, billow = false) {
  let amp = 0.5, f = base, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) {
    let n = pnoise(u * f, v * f, f, seed + i * 31);
    if (billow) n = 1 - Math.abs(n * 2 - 1);
    sum += n * amp; norm += amp; amp *= 0.5; f *= 2;
  }
  return sum / norm;
}

let _tex = null;
export function noiseTexture() {
  if (_tex) return _tex;
  const S = 256, data = new Uint8Array(S * S * 4);
  const ch = [new Float32Array(S * S), new Float32Array(S * S), new Float32Array(S * S), new Float32Array(S * S)];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = y * S + x;
    ch[0][i] = pfbm(u, v, 4, 5, 11);
    ch[1][i] = pfbm(u, v, 5, 4, 23, true);
    ch[2][i] = pfbm(u, v, 24, 3, 37);
    ch[3][i] = pfbm(u, v, 3, 5, 53);
  }
  // 채널마다 0..1 로 펴서 대비를 살린다
  for (let c = 0; c < 4; c++) {
    let lo = Infinity, hi = -Infinity;
    for (const v of ch[c]) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const k = 255 / (hi - lo);
    for (let i = 0; i < S * S; i++) data[i * 4 + c] = Math.round((ch[c][i] - lo) * k);
  }
  _tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  _tex.wrapS = _tex.wrapT = THREE.RepeatWrapping;
  _tex.minFilter = THREE.LinearMipmapLinearFilter;
  _tex.magFilter = THREE.LinearFilter;
  _tex.generateMipmaps = true;
  _tex.needsUpdate = true;
  return _tex;
}

// 땅 무늬(이어 붙음). R: 박석(판돌)의 두께 — 틈에서 0, 돌 가운데 1   G: 돌마다 다른 밝기   B: 흙에 박힌 잔돌   A: 풀을 그린 짧은 붓자국
let _ground = null;
export function groundTexture() {
  if (_ground) return _ground;
  const S = 512, data = new Uint8Array(S * S * 4);
  // 흩뿌린 점들의 보로노이. 줄마다 어긋나게 놓아 벽돌처럼 줄이 맞지 않게 한다
  const cells = (n, seed, jit) => {
    const p = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) p.push([(i + 0.5 + (j % 2) * 0.5 + (hash(i, j, seed) - 0.5) * jit) / n, (j + 0.5 + (hash(i, j, seed + 1) - 0.5) * jit) / n, hash(i, j, seed + 2)]);
    return p;
  };
  const near = (pts, n, u, v, out) => {
    let a = 9, b = 9, id = 0;
    const ci = Math.floor(u * n), cj = Math.floor(v * n);
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      const i = ((ci + di) % n + n) % n, j = ((cj + dj) % n + n) % n, q = pts[j * n + i];
      let x = q[0] - u, y = q[1] - v;
      x -= Math.round(x); y -= Math.round(y);
      const d = Math.hypot(x, y) * n;
      if (d < a) { b = a; a = d; id = j * n + i; } else if (d < b) b = d;
    }
    out[0] = a; out[1] = b; out[2] = id;
  };
  const slabs = cells(8, 71, 0.62), pebs = cells(26, 83, 0.9), r = [0, 0, 0];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = (y * S + x) * 4;
    const wob = (pnoise(u * 20, v * 20, 20, 5) - 0.5) * 0.018;
    near(slabs, 8, (u + wob + 1) % 1, (v - wob + 1) % 1, r);
    const e = Math.min(1, Math.max(0, (r[1] - r[0] - 0.05) / 0.2));
    data[i] = Math.round(e * 255);
    data[i + 1] = Math.round((0.15 + 0.7 * slabs[r[2]][2] + 0.15 * pnoise(u * 40, v * 40, 40, 9)) * 255);
    near(pebs, 26, u, v, r);
    const big = pebs[r[2]][2];
    data[i + 2] = big > 0.72 ? Math.round(Math.min(1, Math.max(0, (0.16 + (big - 0.72) * 0.9 - r[0]) / 0.12)) * 255) : 0;
    data[i + 3] = 118;
  }
  // 풀 붓자국: 아래에서 위로 가늘어지는 짧은 획을 밝고 어둡게 겹쳐 긋는다
  for (let k = 0; k < 5200; k++) {
    const x0 = hash(k, 1, 3) * S, y0 = hash(k, 2, 3) * S, len = 12 + hash(k, 3, 3) * 20, a = (hash(k, 4, 3) - 0.5) * 1.5, tone = hash(k, 5, 3) < 0.5 ? 60 + hash(k, 6, 3) * 40 : 165 + hash(k, 6, 3) * 75;
    const w0 = 1.3 + hash(k, 7, 3) * 1.5, bend = (hash(k, 8, 3) - 0.5) * 0.05;
    for (let t = 0; t < len; t += 0.7) {
      const f = t / len, x = x0 + Math.sin(a + bend * t) * t, y = y0 + Math.cos(a + bend * t) * t, w = w0 * (1 - f) + 0.35;
      for (let dx = -Math.ceil(w); dx <= Math.ceil(w); dx++) {
        const c = Math.max(0, Math.min(1, w + 0.5 - Math.abs(dx)));
        if (c <= 0) continue;
        const o = ((((Math.round(y) % S) + S) % S) * S + (((Math.round(x + dx) % S) + S) % S)) * 4 + 3;
        data[o] = Math.round(data[o] + (tone - data[o]) * c * 0.75);
      }
    }
  }
  _ground = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  _ground.wrapS = _ground.wrapT = THREE.RepeatWrapping;
  _ground.minFilter = THREE.LinearMipmapLinearFilter;
  _ground.magFilter = THREE.LinearFilter;
  _ground.generateMipmaps = true;
  _ground.anisotropy = 4;
  _ground.needsUpdate = true;
  return _ground;
}
