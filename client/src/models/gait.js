// 걸음걸이: 발이 갈 자리를 먼저 정하고 거기에 맞춰 다리 관절을 푼다(역운동학).
// 디딘 발은 몸이 나아간 거리만큼 정확히 뒤로 가므로 땅에서 미끄러지지 않는다.
// 길이 단위는 모델 좌표(크기 배율 적용 전), 각도는 본의 YXZ 회전. +rx = 앞으로 숙임(다리는 뒤로).
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const frac = (v) => v - Math.floor(v);

// ------------------------------------------------------------------ 회전 행렬(3×3, 행 우선)
export function rotYXZ(x, y, z, m) {
  const c1 = Math.cos(y), s1 = Math.sin(y), c2 = Math.cos(x), s2 = Math.sin(x), c3 = Math.cos(z), s3 = Math.sin(z);
  m[0] = c1 * c3 + s1 * s2 * s3; m[1] = s1 * s2 * c3 - c1 * s3; m[2] = s1 * c2;
  m[3] = c2 * s3; m[4] = c2 * c3; m[5] = -s2;
  m[6] = c1 * s2 * s3 - s1 * c3; m[7] = s1 * s3 + c1 * s2 * c3; m[8] = c1 * c2;
  return m;
}
const RL = new Float64Array(9);

// ------------------------------------------------------------------ 다리 하나
// 다리 정보: li/si/fi 본 번호, side(+1 왼쪽), 붙는 자리(px,py,pz), 길이 L1·L2(무릎 → 발목), 발목 높이, 발볼·뒤꿈치 거리
export function makeLeg(I, names, side, pivot, L1, L2, ank, bl, hl) {
  return { li: I[names[0]] * 3, si: I[names[1]] * 3, fi: I[names[2]] * 3, side, px: pivot[0], py: pivot[1], pz: pivot[2], L1, L2, ank, bl, hl };
}

// 관절 각도 → 발목 위치(부모 본 원점 기준, 바깥 좌표축). R: 부모 본의 회전 행렬
export function legFK(g, R, a, y, c, b, out) {
  rotYXZ(a, y, c, RL);
  const qy = -(g.L1 + g.L2 * Math.cos(b)), qz = -g.L2 * Math.sin(b);
  const x = g.px + RL[1] * qy + RL[2] * qz, yy = g.py + RL[4] * qy + RL[5] * qz, z = g.pz + RL[7] * qy + RL[8] * qz;
  out[0] = R[0] * x + R[1] * yy + R[2] * z;
  out[1] = R[3] * x + R[4] * yy + R[5] * z;
  out[2] = R[6] * x + R[7] * yy + R[8] * z;
  return out;
}

// 발목 목표(부모 본 원점 기준) → 관절 각도 [넓적다리 rx, ry, rz, 무릎]. psi: 무릎이 향하는 쪽
export function legIK(g, R, tx, ty, tz, psi, out) {
  let x = R[0] * tx + R[3] * ty + R[6] * tz - g.px;
  let y = R[1] * tx + R[4] * ty + R[7] * tz - g.py;
  let z = R[2] * tx + R[5] * ty + R[8] * tz - g.pz;
  const cp = Math.cos(psi), sp = Math.sin(psi), x0 = x;
  x = x0 * cp - z * sp; z = x0 * sp + z * cp;
  const { L1, L2 } = g, full = L1 + L2;
  let d = Math.hypot(x, y, z) || 1e-6;
  const k = clamp(d, full * 0.3, full * 0.9985) / d;
  x *= k; y *= k; z *= k; d *= k;
  const b = Math.acos(clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1));
  const qy = L1 + L2 * Math.cos(b), qz = -L2 * Math.sin(b);
  const c = Math.asin(clamp(x / qy, -0.95, 0.95));
  let a = Math.atan2(z, y) - Math.atan2(qz, -Math.cos(c) * qy);
  if (a > PI) a -= TAU; else if (a < -PI) a += TAU;
  out[0] = a; out[1] = psi; out[2] = c; out[3] = b;
  return out;
}

// ------------------------------------------------------------------ 발의 궤적
// f: 이 발의 걸음 위상(0 = 앞에서 땅에 닿는 순간), duty: 땅을 딛는 비율, D: 디딘 동안 뒤로 밀리는 거리, S: 한 걸음 주기에 가는 거리
// 발바닥이 기울 때는 뒤꿈치(앞굽이 들릴 때)나 발볼(뒤꿈치가 들릴 때)을 축으로 돈다.
// → o.z 앞뒤, o.y 발목 높이, o.p 발바닥 기울기(+ = 뒤꿈치 듦), o.air 공중에 뜬 정도
function roll(o, g, zf, p) {
  if (p > 0) { o.z = zf + g.bl + g.ank * Math.sin(p) - g.bl * Math.cos(p); o.y = g.ank * Math.cos(p) + g.bl * Math.sin(p); }
  else { o.z = zf - g.hl + g.ank * Math.sin(p) + g.hl * Math.cos(p); o.y = g.ank * Math.cos(p) - g.hl * Math.sin(p); }
  o.p = p;
}
const _a = { z: 0, y: 0, p: 0 }, _b = { z: 0, y: 0, p: 0 };
export function footTrack(f, g, T, o) {
  const { duty, D, S, front, strike, push, heel, lift, kick } = T;
  const z0 = D * front, z1 = z0 - D;
  if (f < duty) {
    const s = f / duty;
    const p = s < 0.2 ? -strike * (1 - s / 0.2) : s > heel ? push * Math.pow((s - heel) / (1 - heel), 1.6) : 0;
    roll(o, g, z0 - D * s, p);
    o.air = 0;
    return o;
  }
  const s = (f - duty) / (1 - duty);
  roll(_a, g, z1, push); roll(_b, g, z0, -strike);
  // 앞뒤: 디딜 때의 속도와 이어지게(뒤로 조금 더 갔다가 앞으로 뻗고, 내리기 직전에 살짝 당긴다)
  const m = -(1 - duty) * S * 0.5, s2 = s * s, s3 = s2 * s;
  o.z = (2 * s3 - 3 * s2 + 1) * _a.z + (3 * s2 - 2 * s3) * _b.z + m * (2 * s3 - 3 * s2 + s);
  // 높이: 앞쪽 절반에 발을 접어 올리고, 뒤쪽 절반에 내려놓는다
  const e = smooth(s);
  o.y = lerp(_a.y, _b.y, e) + kick * Math.pow(Math.sin(PI * Math.pow(s, 0.72)), 1.35) + lift * Math.sin(PI * s) * s;
  o.p = lerp(push, -strike, smooth(s * 1.1));
  o.air = Math.sin(PI * s);
  return o;
}

// ------------------------------------------------------------------ 두 발 걸음
const R = new Float64Array(9), ik = new Float64Array(4), v3 = new Float64Array(3);
const foot = { z: 0, y: 0, p: 0, air: 0 };
const FT = { duty: 0.5, D: 1, S: 2, front: 0.5, strike: 0, push: 0, heel: 0.5, lift: 0, kick: 0 };

// 두 발 모델에 다리 정보를 단다. d: 몸 치수, bl/hl: 발목에서 발볼·뒤꿈치까지
export function bipedLegs(M, d, bl, hl) {
  const L2 = d.shin - d.ankle;
  M.legK = (d.thigh + L2) / 0.845;
  M.hipY = d.hipY;
  M.legs = [['L', 1], ['R', -1]].map(([n, sx]) => makeLeg(M.I, ['leg' + n, 'shin' + n, 'foot' + n], sx, [sx * d.hipW, -d.legDrop, 0], d.thigh, L2, d.ankle, bl, hl));
}

// 자세(포즈 배열)에서 발을 놓을 자리를 뽑는다: 두 발 모두 땅에 평평하게
export function restFeet(M, S) {
  const h = M.I.hips * 3;
  rotYXZ(S[h], S[h + 1], S[h + 2], R);
  const feet = [];
  let H = 0;
  for (const g of M.legs) {
    legFK(g, R, S[g.li], S[g.li + 1], S[g.li + 2], S[g.si], v3);
    feet.push({ x: v3[0], z: v3[2], psi: S[g.li + 1] + g.side * 0.12 });
    H = Math.max(H, g.ank - v3[1]);
  }
  return { feet, H: H - 0.006 * M.legK };
}

// 발 하나의 관절을 풀어 포즈에 쓴다. (x, y, z): 발목 목표(골반 원점 기준), pitch: 발바닥 기울기
function putLeg(P, g, Rm, hx, x, y, z, psi, pitch, relax) {
  legIK(g, Rm, x, y, z, psi, ik);
  P[g.li] = ik[0]; P[g.li + 1] = ik[1]; P[g.li + 2] = ik[2];
  P[g.si] = ik[3]; P[g.si + 1] = 0; P[g.si + 2] = 0;
  P[g.fi] = relax > 0 ? lerp(pitch, hx + ik[0] + ik[3] + 0.35, relax) : pitch;
  P[g.fi + 1] = 0; P[g.fi + 2] = 0;
}

// M: 모델(legs, legK, gait, v 속력, dist 이번 프레임 이동 거리, cyc 걸음 위상 0..1, lean…), g: 걸음 비중 0..1
export function bipedGait(M, P, t, g, dt) {
  const I = M.I, G = M.gait, k = M.legK, rest = M.rest, A = M.runPose;
  const n3 = M.rig.count * 3, soft = M.soft, w0 = 1 - g;
  const sp = I.spine * 3, hd = I.head * 3, ch = I.chest * 3, hp = I.hips * 3;
  const aL = I.armL * 3, aR = I.armR * 3, fL = I.foreL * 3, fR = I.foreR * 3, hL = I.handL * 3, hR = I.handR * 3;

  // ---- 걸음의 크기: 다리 길이에 견준 빠르기로 보폭과 디딤 시간을 정한다
  const vr = M.v / Math.sqrt(k), run = smooth((vr - 1.9) / 1.7), fast = smooth((vr - 3) / 3.2);
  const S = k * (0.7 + 0.43 * vr) * (G.stride || 1);
  const D = Math.min(0.62 * S, k * lerp(0.76, 0.86, run)), duty = D / S;
  M.cyc = frac(M.cyc + (M.dist / S) * M.dir + M.shuffle * dt * 1.5);
  const c = M.cyc * TAU;

  // ---- 바탕 자세: 서 있는 자세 ↔ 달리는 자세
  const rg = g * run;
  for (let i = 0; i < n3; i++) P[i] += (A[i] - P[i]) * rg;

  // ---- 서 있을 때: 숨을 쉬고, 이따금 무게를 다른 발로 옮기고, 둘레를 살핀다
  const seed = M.seed, calm = M.calmW;
  const br = Math.sin(t * lerp(2.4, 1.55, calm)), br2 = Math.sin(t * lerp(2.4, 1.55, calm) - 0.7);
  const sway = Math.tanh(2.4 * Math.sin(t * 0.31 + seed) + 1.1 * Math.sin(t * 0.83 + seed * 2.3)) * (G.idle ?? 1) * lerp(0.35, 1, calm);
  const drift = Math.sin(t * 0.9 + seed) * 0.35 + Math.sin(t * 1.7 + seed * 1.7) * 0.2;
  const lx = sway + drift * 0.18;
  const gl = Math.sin(t * 0.23 + seed * 3) + 0.6 * Math.sin(t * 0.61 + seed);
  const look = Math.tanh(1.8 * gl) * 0.3 * G.look * calm + 0.05 * drift * G.look;

  // ---- 걸을 때 골반·몸통·팔의 엇갈림
  const s1 = Math.cos(c), mid = Math.cos(c - duty * PI), bob = Math.cos(2 * (c - duty * PI));
  const aw = lerp(0.34, 1, run) * (G.arm / 0.8);
  const swing = Math.cos(c - 0.28), late = Math.cos(c - 0.75), later = Math.cos(c - 1.15);
  const pel = lerp(0.09, 0.17, run) * soft, tw = lerp(0.17, 0.36, run) * soft * G.twist;
  const roll1 = lerp(0.045, 0.06, run) * G.hip + M.waddle;
  const lean = M.leanX, bank = M.leanZ;

  // 골반
  const hx = P[hp] + g * (0.02 + 0.07 * run) + lean * 0.35;
  const hy = P[hp + 1] - g * pel * s1 + w0 * soft * (-0.05 * lx);
  const hz = P[hp + 2] + g * roll1 * mid + w0 * soft * 0.05 * lx + bank * 0.45;
  P[hp] = hx; P[hp + 1] = hy; P[hp + 2] = hz;

  // 몸통: 골반과 반대로 돌고, 기울어진 만큼 되받아 머리를 세운다
  P[sp] += g * (lerp(0.03, 0, run) + 0.03 * run * Math.cos(2 * c - 0.6)) * soft + w0 * soft * (0.012 * br) + lean * 0.55;
  P[sp + 1] += g * (pel + tw) * Math.cos(c - 0.12) + w0 * soft * 0.07 * lx + M.turn * 0.45;
  P[sp + 2] += -g * roll1 * 1.25 * Math.cos(c - duty * PI - 0.25) * (0.35 + 0.65 * soft) - w0 * soft * 0.075 * lx + bank * 0.4;
  P[ch] -= w0 * soft * 0.026 * br;
  P[hd] += -g * (0.02 + 0.03 * run * Math.cos(2 * c - 1.1)) + w0 * 0.016 * br2 - lean * 0.6 - w0 * 0.03 * calm * gl;
  P[hd + 1] += -g * (tw * 0.85 * Math.cos(c - 0.2)) * (soft || 0.3) + w0 * look + M.turn * 0.5;
  P[hd + 2] += g * roll1 * 0.35 * Math.cos(c - duty * PI - 0.5) + w0 * 0.025 * lx - bank * 0.55;

  // 팔: 어깨 → 팔꿈치 → 손목 순으로 조금씩 늦게 따라온다
  const amp = 0.74 * aw * g;
  P[aL] += amp * swing * G.armL - w0 * 0.012 * br2; P[aR] += -amp * swing * G.armR - w0 * 0.012 * br2;
  P[aL + 1] += amp * 0.24 * swing * G.armL; P[aR + 1] += amp * 0.24 * swing * G.armR;
  P[aL + 2] += (w0 * 0.028 * br2 + g * 0.03 * Math.cos(2 * c - 1)) * G.arm; P[aR + 2] -= (w0 * 0.028 * br2 + g * 0.03 * Math.cos(2 * c - 1)) * G.arm;
  P[fL] += amp * lerp(0.75, 0.42, run) * late * G.armL - (amp * 0.32 * (1 - run) + w0 * 0.03 * br2) * G.armL;
  P[fR] += -amp * lerp(0.75, 0.42, run) * late * G.armR - (amp * 0.32 * (1 - run) + w0 * 0.03 * br2) * G.armR;
  P[hL] += amp * 0.2 * later * G.armL; P[hR] += -amp * 0.2 * later * G.armR;

  // ---- 골반 높이와 좌우 흔들림
  const restH = rest.H - k * (0.006 * Math.abs(lx) + 0.004 * (1 - calm) * (1 + Math.sin(t * 4.4 + seed))) * soft + 0.0025 * k * br;
  const gaitH = M.hipY - k * lerp(0.04, 0.062, run) + k * lerp(0.021, -0.04, run) * bob * G.bounce - Math.abs(bank) * 0.12 * k;
  const H = lerp(restH, gaitH, g);
  const px = w0 * soft * 0.034 * k * lx + g * k * (lerp(0.024, 0.01, run) + M.waddle * 0.25) * mid - bank * 0.12 * k;
  const pz = -lean * 0.1 * k;

  // ---- 발
  rotYXZ(hx, hy, hz, R);
  FT.duty = duty; FT.D = D; FT.S = S;
  FT.front = lerp(0.45, 0.42, run); FT.strike = lerp(0.32, 0.08, run); FT.push = lerp(0.78, 0.95, run); FT.heel = lerp(0.56, 0.42, run);
  FT.lift = k * lerp(0.02, 0.06, run); FT.kick = k * lerp(0.035, 0.3 + 0.1 * fast, run) * G.kick;
  const wide = lerp(M.legs[0].px * 0.78, M.legs[0].px * 0.36, run) * G.width;
  // 멈출 때 멀리 있는 발부터 거둬들인다
  let far0 = 0, far1 = 0;
  if (g > 0 && g < 1) {
    footTrack(M.cyc, M.legs[0], FT, foot); far0 = Math.abs(foot.z - rest.feet[0].z);
    footTrack(frac(M.cyc + 0.5), M.legs[1], FT, foot); far1 = Math.abs(foot.z - rest.feet[1].z);
  }
  let low = 0;
  for (let j = 0; j < 2; j++) {
    const L = M.legs[j], r = rest.feet[j];
    let x = r.x, y = L.ank, z = r.z, psi = r.psi, pitch = 0, relax = 0;
    if (g > 0) {
      footTrack(frac(M.cyc + (j ? 0.5 : 0)), L, FT, foot);
      const settle = g < 1 && (j ? far1 > far0 : far0 >= far1) ? 0.07 * k * Math.sin(PI * g) : 0;
      x = lerp(x, L.side * wide, g); y = lerp(y, foot.y, g) + settle; z = lerp(z, foot.z, g);
      psi = lerp(psi, L.side * lerp(0.12, 0.05, run), g);
      pitch = foot.p * g; relax = foot.air * run * g * 0.85;
    }
    if (M.shuffle > 0) y += M.shuffle * w0 * 0.075 * k * Math.max(0, Math.sin(c + (j ? PI : 0)));   // 제자리에서 돌 때 발을 옮겨 딛는다
    putLeg(P, L, R, hx, x - px, y - H, z - pz, psi, pitch, relax);
    low = Math.min(low, contactY(P, L, R, hx));
  }
  const rig = M.rig;
  P[rig.PX] += px; P[rig.PZ] += pz;
  P[rig.PY] += H + low;          // 땅을 딛는 높이는 groundOffset 이 맞추므로 여기서는 떠 있는 만큼만 남긴다
}

// 발바닥 관절 각(정강이 기준). 발목이 꺾일 수 있는 만큼만 땅과 나란하게 맞춘다
export function footAngle(P, g, hx) { return clamp(P[g.fi] - (hx + P[g.li] + P[g.si]), -0.75, 0.95); }

// 발(뒤꿈치·발볼)과 무릎 가운데 가장 낮은 곳의 높이(골반 원점 기준)
export function contactY(P, g, Rm, hx) {
  legFK(g, Rm, P[g.li], P[g.li + 1], P[g.li + 2], P[g.si], v3);
  const p = hx + P[g.li] + P[g.si] + footAngle(P, g, hx), c = Math.cos(p) * g.ank, s = Math.sin(p);
  let y = v3[1] - Math.max(c + g.bl * s, c - g.hl * s);
  // 무릎
  rotYXZ(P[g.li], P[g.li + 1], P[g.li + 2], RL);
  const kx = g.px - RL[1] * g.L1, ky = g.py - RL[4] * g.L1, kz = g.pz - RL[7] * g.L1;
  const kn = Rm[3] * kx + Rm[4] * ky + Rm[5] * kz - g.ank * 0.9;
  if (kn < y) y = kn;
  return y;
}

// 두 발 모델의 땅 맞춤: 가장 낮은 발이 땅에 닿게
export function bipedGround(M, P) {
  const h = M.I.hips * 3;
  rotYXZ(P[h], P[h + 1], P[h + 2], R);
  return -(M.hipY + Math.min(contactY(P, M.legs[0], R, P[h]), contactY(P, M.legs[1], R, P[h])));
}

// ------------------------------------------------------------------ 네 발 걸음
// 걷기(네 박자) → 속보(대각선 두 다리) → 질주(뒷발 둘 → 앞발 둘)로 이어진다
const OFF = [
  // [앞왼, 앞오른, 뒤왼, 뒤오른] 의 위상
  [0.25, 0.75, 0, 0.5],
  [0.5, 0, 0, 0.5],
  [0.42, 0.55, 0, 0.12],
];
const Rb = new Float64Array(9), Rc = new Float64Array(9), Rr = new Float64Array(9);
function mul(a, b, o) {
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
  return o;
}

export function quadRest(M, S) {
  const feet = [], b = M.I.body * 3, c = M.I.chest * 3;
  rotYXZ(S[b], S[b + 1], S[b + 2], Rb); rotYXZ(S[c], S[c + 1], S[c + 2], Rr); mul(Rb, Rr, Rc);
  let H = 0;
  M.legs.forEach((g, i) => {
    legFK(g, i < 2 ? Rc : Rb, S[g.li], S[g.li + 1], S[g.li + 2], S[g.si], v3);
    feet.push({ x: v3[0], z: v3[2] });
    H = Math.max(H, g.ank - v3[1]);
  });
  return { feet, H: H - 0.004 };
}

export function quadGait(M, P, t, g, dt) {
  const I = M.I, q = M.q, k = M.legK, w0 = 1 - g, rest = M.rest;
  const bd = I.body * 3, ch = I.chest * 3, nk = I.neck * 3, hd = I.head * 3;
  const vr = M.v / Math.sqrt(k), trot = smooth((vr - 1.1) / 0.9), gal = smooth((vr - 3.1) / 1.6);
  const S = k * (0.62 + 0.42 * vr), D = Math.min(0.64 * S, k * lerp(0.62, 0.72, gal)), duty = D / S;
  M.cyc = frac(M.cyc + (M.dist / S) * M.dir + M.shuffle * dt * 1.4);
  const c = M.cyc * TAU, seed = M.seed;

  // 서 있을 때: 숨쉬기, 고개 돌리기, 무게 옮기기
  const br = Math.sin(t * 2.1 + seed), gl = Math.sin(t * 0.29 + seed * 2) + 0.6 * Math.sin(t * 0.73 + seed);
  const look = Math.tanh(1.7 * gl) * w0, lx = Math.tanh(2 * Math.sin(t * 0.37 + seed)) * w0;
  // 질주할 때 등이 접혔다 펴진다
  const flex = Math.cos(c - 0.5) * gal * g, nod = Math.cos(2 * c + 0.4) * trot * (1 - gal) * g, stroll = (1 - trot) * g;
  P[bd] += 0.13 * flex + 0.01 * br * w0 + M.leanX * 0.3;
  P[bd + 1] += 0.05 * Math.cos(c) * (1 - gal) * g;
  P[bd + 2] += 0.035 * Math.cos(c - 0.6) * (1 - gal) * g + 0.02 * lx + M.leanZ * 0.6;
  P[ch] += -0.24 * flex + 0.012 * br * w0 - 0.015 * nod;
  P[ch + 1] += -0.09 * Math.cos(c) * (1 - gal) * g + M.turn * 0.35;
  P[ch + 2] += -0.03 * Math.cos(c - 0.6) * (1 - gal) * g;
  P[nk] += (0.06 + 0.12 * gal) * g + 0.12 * Math.cos(c - 1.1) * gal * g + 0.05 * Math.cos(2 * c - 0.7) * stroll + 0.035 * br * w0;
  P[nk + 1] += 0.16 * look + M.turn * 0.4;
  P[hd] += -(0.04 + 0.05 * gal) * g - 0.07 * Math.cos(c - 1.4) * gal * g - 0.02 * br * w0 - M.leanX * 0.3;
  P[hd + 1] += 0.26 * look + M.turn * 0.4;
  P[hd + 2] += 0.08 * Math.sin(t * 0.31 + seed) * w0 - M.leanZ * 0.5;
  const tb = q.tailBones;
  for (let i = 0; i < tb.length; i++) {
    const a = t * q.tailF + i * 1.7 + seed;
    P[tb[i] * 3 + 1] += q.tailSway * Math.sin(a) * (1 + 0.5 * g) - M.turn * 0.5;
    P[tb[i] * 3] += 0.07 * Math.sin(a - 0.9) - (0.12 + 0.18 * gal) * g + 0.12 * Math.cos(c - 1.8) * gal * g;
  }

  // 몸 높이
  const H = lerp(rest.H + 0.003 * br, M.hipY - k * (0.03 + 0.04 * gal) + k * g * (0.012 * Math.cos(2 * c) * trot * (1 - gal) + 0.05 * Math.cos(c - 2.4) * gal), g);
  const px = 0.012 * lx * k;
  rotYXZ(P[bd], P[bd + 1], P[bd + 2], Rb); rotYXZ(P[ch], P[ch + 1], P[ch + 2], Rr); mul(Rb, Rr, Rc);
  FT.duty = duty; FT.D = D; FT.S = S; FT.front = 0.46; FT.strike = 0; FT.push = lerp(0.5, 0.8, gal); FT.heel = 0.6;
  FT.lift = k * 0.04;
  let low = 1e9;
  for (let j = 0; j < 4; j++) {
    const L = M.legs[j], r = rest.feet[j], hind = j > 1;
    const off = lerp(lerp(OFF[0][j], OFF[1][j], trot), OFF[2][j], gal), f = frac(M.cyc + off);
    FT.kick = k * lerp(lerp(0.07, 0.12, trot), hind ? 0.17 : 0.22, gal) * q.kick;
    let y = L.ank, z = r.z, pitch = 0, relax = 0;
    if (g > 0) {
      footTrack(f, L, FT, foot);
      const reach = gal * k * (hind ? 0.05 : 0.03);
      y = lerp(y, foot.y, g); z = lerp(z, L.pz + foot.z + reach, g);
      pitch = foot.p * g; relax = foot.air * g * 0.9;
    }
    if (M.shuffle > 0) y += M.shuffle * w0 * 0.06 * k * Math.max(0, Math.sin(c + OFF[1][j] * TAU));
    const Rm = hind ? Rb : Rc, hx = hind ? P[bd] : P[bd] + P[ch];
    putLeg(P, L, Rm, hx, r.x - px, y - H, z, 0, pitch, relax);
    low = Math.min(low, contactY(P, L, Rm, hx));
  }
  P[M.rig.PX] += px;
  P[M.rig.PY] += H + low;
}

export function quadGround(M, P) {
  const b = M.I.body * 3, c = M.I.chest * 3;
  rotYXZ(P[b], P[b + 1], P[b + 2], Rb); rotYXZ(P[c], P[c + 1], P[c + 2], Rr); mul(Rb, Rr, Rc);
  let low = 1e9;
  for (let j = 0; j < 4; j++) low = Math.min(low, contactY(P, M.legs[j], j < 2 ? Rc : Rb, j < 2 ? P[b] + P[c] : P[b]));
  return -(M.hipY + low);
}

// ------------------------------------------------------------------ 울퉁불퉁한 땅
// 발마다 땅 높이가 다르면 낮은 발에 맞춰 골반을 내리고, 높은 발은 무릎을 더 굽힌다.
// dy(j, x, z): 모델 좌표에서 본 발 아래 땅 높이(몸 중심의 땅 = 0). 결과는 본에 바로 쓴다. → 골반을 내린 양
const _ty = [0, 0], _tx = [0, 0], _tz = [0, 0], _by = [0, 0];
export function plantFeet(M, P, bones, hipsPos, dy, w) {
  const h = M.I.hips * 3, hx = P[h];
  rotYXZ(P[h], P[h + 1], P[h + 2], R);
  let drop = 0;
  for (let j = 0; j < 2; j++) {
    const L = M.legs[j];
    legFK(L, R, P[L.li], P[L.li + 1], P[L.li + 2], P[L.si], v3);
    _tx[j] = v3[0]; _by[j] = v3[1]; _tz[j] = v3[2];
    const up = hipsPos.y + v3[1] - L.ank;                         // 발이 떠 있는 높이
    const d = clamp(dy(j, hipsPos.x + v3[0], hipsPos.z + v3[2]), -0.3, 0.42) * w * (1 - 0.75 * smooth(up / 0.3));
    _ty[j] = d;
    if (d < drop) drop = d;
  }
  if (Math.abs(_ty[0]) < 0.004 && Math.abs(_ty[1]) < 0.004) return 0;
  for (let j = 0; j < 2; j++) {
    const L = M.legs[j], pitch = hx + P[L.li] + P[L.si] + footAngle(P, L, hx);
    legIK(L, R, _tx[j], _by[j] + _ty[j] - drop, _tz[j], P[L.li + 1], ik);
    bones[L.li / 3].rotation.set(ik[0], ik[1], ik[2]);
    bones[L.si / 3].rotation.x = ik[3];
    bones[L.fi / 3].rotation.x = clamp(pitch - (hx + ik[0] + ik[3]), -0.75, 0.95);
  }
  return drop;
}
