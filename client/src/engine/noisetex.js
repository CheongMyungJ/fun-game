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
