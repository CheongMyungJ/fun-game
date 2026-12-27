// 둔갑한 몸: 범·여우·수달은 네발 뼈대(monster.js buildQuad)에 움직임을 더하고, 두루미는 뼈대부터 따로 빚는다.
//   createForm(짐승) → 모델.  모델이 화면에서 받는 값
//     m.air   0..1 떠 있음(두루미)     m.vy  오르내리는 빠르기(m/s)    m.wet  물에 잠김(수달)   m.under 물속에 다 들어감
//     m.flap() 날갯짓 한 번            m.tie(색) 목에 맨 끈의 색
import * as THREE from 'three';
import { baseMaterial, Builder, RigModel, makeRig, makePose, compileAction, makeMask } from './util.js';
import { blinkEyes, shade } from './monster.js';
import { quadGait, quadGround } from './gait.js';
import { Flesh, eye, lock, sm as sst } from './flesh.js';
import { ribbon } from './friendbeast.js';

const TAU = Math.PI * 2, PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => (v < a ? a : v > b ? b : v), ez = (t) => t * t * (3 - 2 * t);
const SIDES = [['L', 1], ['R', -1]];

// ================================================================== 네발짐승 셋의 생김새
const LOOK = {
  beom: { arch: 'quad', form: 1, stripes: '#33201c', eyes: '#ffc62e', scale: 1.16, pal: { body: '#f79c42', back: '#de7429', belly: '#fff7ea', leg: '#f59a44', paw: '#fff4e4', muzzle: '#fffaf2', earIn: '#f7bfae', nose: '#cf5f56', lid: '#5a2c18', stripe: '#33201c', ruff: '#fff2dd' } },
  yeo: { arch: 'quad', form: 1, tails: 3, eyes: '#ffb53a', scale: 1.24, pal: { body: '#f4883a', back: '#dd6a22', belly: '#fff6e8', leg: '#f4883a', sock: '#4a2822', paw: '#3a1f1a', earIn: '#ffe0cc', earTip: '#3a201a', nose: '#2a1a1a', lid: '#7a3412', tip: '#fff8ee' } },
  su: { arch: 'quad', form: 1, otter: 1, eyes: '#6a3c20', scale: 1.5, pal: { body: '#8d6040', back: '#68432b', belly: '#f6e6cc', leg: '#7b5236', paw: '#4c3122', earIn: '#d79f88', nose: '#35221d', lid: '#2c1b14', tuft: '#a87a54' } },
};
// 산군과 그 털빛들(shared/sangun.js SKINS). 몸은 범과 같고 빛깔과 크기만 다르다. sangun 은 물들기 전의 큰 몸
const TIGERS = {
  sangun: { eyes: '#ffd35a', scale: 1.42, pal: { body: '#f0963a', back: '#d8702a', belly: '#fff4e2', leg: '#ee9038', paw: '#fff0dc', muzzle: '#fff6ea', earIn: '#f4b9a8', nose: '#c4584e', lid: '#a4521e', stripe: '#2c1b1a', ruff: '#fdeed6' } },
  geum: { stripes: '#6a2f12', eyes: '#fff08a', pal: { body: '#ffc14a', back: '#ee8f22', belly: '#fff9e4', leg: '#ffba44', paw: '#fff4d0', muzzle: '#fffbee', earIn: '#ffd0a8', nose: '#d8664a', lid: '#8a4414', stripe: '#6a2f12', ruff: '#ffe9a8' } },
  hin: { stripes: '#4a5a78', eyes: '#7fd0ff', pal: { body: '#eef3fb', back: '#cbd8ea', belly: '#ffffff', leg: '#e6edf8', paw: '#ffffff', muzzle: '#ffffff', earIn: '#f0c4cc', nose: '#d88a94', lid: '#5a6c8c', stripe: '#4a5a78', ruff: '#ffffff' } },
  meok: { stripes: '#a08ad8', eyes: '#ff7a4a', pal: { body: '#3c384e', back: '#2a2738', belly: '#6a6484', leg: '#393548', paw: '#2a2738', muzzle: '#77708f', earIn: '#6a3a4e', nose: '#7a4050', lid: '#181522', stripe: '#a08ad8', ruff: '#524c68' } },
};
for (const k in TIGERS) LOOK[k] = { ...LOOK.beom, ...TIGERS[k] };
export const isTiger = (id) => id === 'beom' || id in TIGERS;
const mir = (o) => { const r = {}; for (const k in o) { const v = o[k], n = /[LR]$/.test(k) ? k.slice(0, -1) + (k.endsWith('L') ? 'R' : 'L') : k; r[n] = k === 'root' ? [-v[0], v[1], v[2]] : [v[0], -(v[1] || 0), -(v[2] || 0), v[3]]; } return r; };

function quadActs(id, X) {
  const D = {};
  // 앞발 할퀴기: 뒷발로 몸을 세우며 앞발을 뒤로 젖혔다가, 어깨째 비틀어 내리긋는다
  const cw = { root: [0, 0, -0.08], body: [-0.34, 0.1, 0], chest: [-0.2, -0.34, -0.1], neck: [0.42, 0.3, 0], head: [0, 0.05, 0.1], jaw: [0.45, 0, 0], legFL: [0.15, 0, 0.12], shinFL: [0.75, 0, 0], legFR: [-2.15, 0, -0.62], shinFR: [1.0, 0, 0], pawFR: [0.5, 0, 0], legBL: [-0.1, 0, 0], legBR: [-0.1, 0, 0], shinBL: [0.9, 0, 0], shinBR: [0.9, 0, 0], tail1: [0.6, -0.3, 0] };
  const cs = { root: [0, -0.02, 0.34], body: [0.12, -0.06, 0], chest: [0.16, 0.5, 0.08], neck: [0.04, -0.4, 0], head: [0, -0.05, 0.16], jaw: [0.75, 0, 0], legFR: [-0.35, 0, 0.62], shinFR: [0.08, 0, 0], legFL: [-0.35, 0, 0.1], shinFL: [0.35, 0, 0], legBL: [0.42, 0, 0], legBR: [0.5, 0, 0], shinBL: [0.18, 0, 0], shinBR: [0.15, 0, 0], tail1: [0.2, 0.5, 0] };
  const claw = (w, s) => ({ keys: [[0.16, X(w), 'out'], [0.36, X(s), 'in'], [0.6, X({ ...s, root: [0, 0, 0.36] }), 'out']] });
  D.fmClawR = claw(cw, cs); D.fmClawL = claw(mir(cw), mir(cs));
  const biteW = { root: [0, -0.04, -0.2], body: [0.16, 0, 0], chest: [0.1, 0, 0], neck: [-0.42, 0, 0], head: [0.05, 0, 0], jaw: [0.6, 0, 0], legF: [-0.5, 0, 0], shinF: [1.0, 0, 0], legB: [-0.55, 0, 0], shinB: [1.1, 0, 0], tail1: [0.5, 0, 0, 0.2] };
  const biteS = { root: [0, 0.06, 0.42], body: [-0.1, 0, 0], chest: [-0.14, 0, 0.05], neck: [0.22, 0, 0.1], head: [0.02, 0, 0.2], jaw: [1.15, 0, 0], legF: [-0.95, 0, 0], shinF: [0.3, 0, 0], legB: [0.7, 0, 0], shinB: [0.12, 0, 0], tail1: [-0.15, 0, 0] };
  D.fmBite = { keys: [[0.2, X(biteW), 'out'], [0.36, X(biteS), 'in'], [0.44, X({ ...biteS, neck: [0.4, 0.1, -0.1], head: [0.1, 0, -0.25], jaw: [0.04, 0, 0] }), 'snap'], [0.68, X({ ...biteS, neck: [0.3, -0.2, 0.1], head: [0.05, 0, 0.2], jaw: [0.06, 0, 0], legF: [-0.5, 0, 0] })]] };
  // 덮치기·뛰어오르기
  const crouch = { root: [0, 0, -0.18], body: [-0.06, 0, 0], chest: [0.2, 0, 0], neck: [-0.24, 0, 0], jaw: [0.2, 0, 0], legF: [-0.6, 0, 0], shinF: [1.35, 0, 0], legB: [-0.95, 0, 0], shinB: [1.75, 0, 0], tail1: [0.7, 0, 0, 0.2] };
  const fly = { root: [0, 0.1, 0.1], body: [-0.24, 0, 0], chest: [-0.12, 0, 0], neck: [0.2, 0, 0], head: [0.05, 0, 0], jaw: [0.5, 0, 0], legFL: [-1.45, 0, 0.1], legFR: [-1.25, 0, -0.1], shinF: [0.35, 0, 0], pawFL: [-0.3, 0, 0], pawFR: [-0.3, 0, 0], legB: [1.05, 0, 0], shinB: [0.15, 0, 0], tail1: [-0.05, 0, 0] };
  const tuck = { root: [0, 0.12, 0], body: [0.02, 0, 0], chest: [0.02, 0, 0], neck: [0.12, 0, 0], jaw: [0.25, 0, 0], legF: [-1.2, 0, 0], shinF: [0.9, 0, 0], legB: [-0.1, 0, 0], shinB: [1.1, 0, 0], tail1: [0.3, 0, 0] };
  const land = { root: [0, 0, 0.1], body: [0.24, 0, 0], chest: [0.1, 0, 0], neck: [-0.2, 0, 0], head: [-0.05, 0, 0], jaw: [0.2, 0, 0], legF: [-0.72, 0, 0], shinF: [0.55, 0, 0], legB: [-0.7, 0, 0], shinB: [1.1, 0, 0], tail1: [0.7, 0, 0] };
  const slam = { root: [0, 0, 0.2], body: [0.2, 0, 0], chest: [0.18, 0, 0], neck: [-0.12, 0, 0], head: [0.1, 0, 0], jaw: [1.0, 0, 0], legFL: [-0.55, 0, 0.34], legFR: [-0.55, 0, -0.34], shinF: [0.1, 0, 0], legB: [0.1, 0, 0], shinB: [0.45, 0, 0], tail1: [0.7, 0, 0, 0.3] };
  D.fmPounce = { noGround: 0.5, keys: [[0.1, X(crouch), 'snap'], [0.26, X({ ...fly, root: [0, 0.55, 0.1] }), 'out'], [0.4, X({ ...tuck, root: [0, 0.62, 0], legFL: [-2.0, 0, 0.3], legFR: [-2.0, 0, -0.3], jaw: [0.9, 0, 0] })], [0.52, X(slam), 'in'], [0.72, X({ ...slam, jaw: [0.5, 0, 0] })]] };
  D.fmLeap = { noGround: 0.9, keys: [[0.1, X(crouch), 'snap'], [0.24, X(fly), 'out'], [0.56, X(tuck)], [0.84, X({ ...land, legF: [-1.0, 0, 0], shinF: [0.2, 0, 0], body: [0.1, 0, 0] })], [0.93, X(land), 'in']] };
  D.fmRend = { keys: [[0.07, X(cw), 'out'], [0.15, X(cs), 'in'], [0.25, X({ ...mir(cw), root: [0, 0, 0.2] }), 'out'], [0.36, X({ ...mir(cs), root: [0, 0, 0.42] }), 'in'], [0.46, X({ root: [0, 0, 0.1], body: [-0.75, 0, 0], chest: [-0.25, 0, 0], neck: [0.6, 0, 0], head: [0.1, 0, 0], jaw: [0.9, 0, 0], legFL: [-2.0, 0, 0.4], legFR: [-2.0, 0, -0.4], shinF: [0.8, 0, 0], legB: [0.2, 0, 0], shinB: [0.75, 0, 0], tail1: [0.4, 0, 0] }), 'out'], [0.57, X({ ...slam, root: [0, 0, 0.45] }), 'in'], [0.76, X(slam)]] };
  const roar = { root: [0, 0, 0.12], body: [0.04, 0, 0], chest: [-0.18, 0, 0], neck: [0.12, 0, 0], head: [-0.42, 0, 0], jaw: [1.2, 0, 0], legFL: [-0.45, 0, 0.22], legFR: [-0.45, 0, -0.22], shinF: [0.12, 0, 0], legB: [0.12, 0, 0], shinB: [0.5, 0, 0], tail1: [1.0, 0, 0, 0.35] };
  D.fmRoar = { keys: [[0.2, X({ root: [0, 0, -0.14], body: [0.12, 0, 0], chest: [0.14, 0, 0], neck: [0.1, 0, 0], jaw: [0.05, 0, 0], legF: [-0.35, 0, 0], shinF: [0.85, 0, 0], legB: [-0.3, 0, 0], shinB: [0.65, 0, 0], tail1: [0.4, 0, 0, 0.2] }), 'out'], [0.34, X(roar), 'snap'], [0.8, X(roar)]], fn(Q, u, t, m) { if (u < 0.3 || u > 0.86) return; const I = m.I, k = Math.sin(t * 40) * 0.035; Q[I.neck * 3 + 1] += k; Q[I.head * 3 + 2] += k * 1.6; Q[I.jaw * 3] += k * 1.5; } };
  // 냄새 맡기: 코를 땅에 대고 좌우로 훑는다 | 땅 파기: 앞발을 번갈아 긁어 뒤로 흩는다
  const nose = { root: [0, 0, 0.06], body: [0.16, 0, 0], chest: [0.2, 0, 0], neck: [0.72, 0, 0], head: [0.15, 0, 0], legF: [-0.35, 0, 0], shinF: [0.7, 0, 0], legB: [-0.05, 0, 0], shinB: [0.3, 0, 0], tail1: [0.5, 0, 0, 0.15] };
  D.fmSniff = { keys: [[0.16, X(nose), 'out'], [0.84, X(nose)]], fn(Q, u, t, m) { const I = m.I, k = sst(0.05, 0.2, u) * sst(1, 0.8, u); Q[I.neck * 3 + 1] += 0.42 * Math.sin(t * 5.2) * k; Q[I.head * 3] += 0.07 * Math.sin(t * 26) * k; } };
  const dig = { ...nose, root: [0, 0, -0.05], body: [0.3, 0, 0], neck: [0.3, 0, 0], legB: [0.05, 0, 0], shinB: [0.12, 0, 0], tail1: [0.9, 0, 0, 0.25] };
  D.fmDig = { keys: [[0.12, X(dig), 'out'], [0.88, X(dig)]], fn(Q, u, t, m) { const I = m.I, k = sst(0.05, 0.16, u) * sst(1, 0.86, u), a = Math.sin(t * 21), b = -a; Q[I.legFL * 3] += (-0.35 + 0.65 * a) * k; Q[I.legFR * 3] += (-0.35 + 0.65 * b) * k; Q[I.shinFL * 3] += 0.6 * Math.max(0, Math.cos(t * 21)) * k; Q[I.shinFR * 3] += 0.6 * Math.max(0, -Math.cos(t * 21)) * k; Q[I.chest * 3 + 1] += 0.1 * a * k; Q[m.rig.PZ] += 0.03 * a * k; } };
  D.fmPick = { keys: [[0.3, X(nose), 'out'], [0.45, X({ ...nose, neck: [0.86, 0, 0], jaw: [0.5, 0, 0] })], [0.6, X({ ...nose, neck: [-0.2, 0, 0], head: [-0.25, 0, 0], jaw: [0.2, 0, 0] }), 'out']] };
  D.fmLook = { keys: [[0.25, X({ body: [-0.04, 0, 0], neck: [-0.18, 0.25, 0], head: [-0.1, 0.2, 0.2], tail1: [0.5, 0, 0, 0.2] }), 'out'], [0.7, X({ neck: [-0.1, -0.2, 0], head: [0.1, -0.15, -0.2], tail1: [0.5, 0.2, 0, 0.2] })]] };
  D.hit = { upper: true, keys: [[0.3, X({ root: [0, 0, -0.1], body: [0, 0, 0.1], chest: [-0.12, 0.2, 0], neck: [-0.25, 0.3, 0], head: [0, 0, 0.3], jaw: [0.45, 0, 0] }), 'snap']] };
  if (id === 'su') for (const k of ['fmPick', 'fmLook']) D[k].upper = true;
  return D;
}

// 동작 찾기: 이 몸이 모르는 동작(사람의 손짓)은 하지 않는다
function resolve(name) {
  const p = this.proto; let a = p.compiled.get(name);
  if (a === undefined) { const d = p.acts[name]; p.compiled.set(name, (a = d ? compileAction(this.rig, this.stance, d) : null)); }
  return a;
}
// 목에 맨 고름과 방울: 털이 긴 범과 여우는 목덜미 앞에 매듭만, 수달과 두루미는 끈까지. 색은 직업 빛깔
const knots = new Map();
function knot(color) {
  let g = knots.get(color);
  if (!g) {
    const B = new Builder(), dk = shade(color, -0.14), lt = shade(color, 0.08);
    for (const s of [1, -1]) {
      B.sweep([[0, 0, 0.05], [0.28, 0.12, 0.2], [0.62, 0.2, 0.27], [0.9, 0.12, 0.2], [1.02, 0.02, 0.05]].map(([x, y, r]) => ({ p: [s * x, y, 0.02], rx: 0.11, rz: r, col: x > 0.5 ? lt : color })), { seg: 9, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
      B.sweep([[0.02, -0.05, 0.07], [0.16, -0.5, 0.15], [0.3, -1.0, 0.18], [0.34, -1.22, 0.16]].map(([x, y, r]) => ({ p: [s * x, y, 0.06 + y * 0.05], rx: 0.04, rz: r, col: y < -0.9 ? dk : color })), { seg: 7, ref: [1, 0, 0], capStart: 'flat', capEnd: 'flat' });
    }
    B.orb(0.19, dk, { pos: [0, 0, 0.08], scale: [1, 1, 0.8] }, 10, 8); B.orb(0.2, '#f2c14e', { pos: [0, -0.34, 0.16] }, 12, 9); B.orb(0.05, '#6a4a1c', { pos: [0, -0.44, 0.33] }, 6, 5);
    knots.set(color, (g = B.build()));
  }
  const m = new THREE.Mesh(g, baseMaterial()); m.castShadow = false; return m;
}
function tie(m, bone, k, p, rx, ring = 0, rp = p, rr = rx) {
  m.tie = (color) => {
    if (m.ribbon) { if (m.ribbon.userData.col === color) return; m.ribbon.removeFromParent(); }
    const o = new THREE.Group(), n = knot(color); o.userData.col = color; n.scale.setScalar(k); n.position.set(...p); n.rotation.x = rx; o.add(n);
    if (ring) { const r = ribbon(color, false); r.scale.set(ring, ring, ring); r.position.set(...rp); r.rotation.x = rr; o.add(r); }
    m.bones[m.I[bone]].add(o); m.ribbon = o;
  };
}

function quadForm(m, id) {
  const I = m.I, W = { sw: 0, bk: 0, ph: 0, idle: 0 };
  m.formId = id; m.air = 0; m.vy = 0; m.wet = false; m.under = false;
  m.resolveAction = resolve;
  if (isTiger(id)) tie(m, 'neck', 0.105, [0, 0.0, 0.275], -0.22); else if (id === 'yeo') tie(m, 'neck', 0.07, [0, 0.02, 0.165], -0.3); else tie(m, 'neck', 0.058, [0, -0.085, 0.115], -0.25, 0.13, [0, 0.022, 0.02], -0.95);
  if (id !== 'su') return m;
  // 수달: 물에 들면 네 다리를 뒤로 붙이고 온몸으로 물결을 탄다. 물 위에 가만히 있으면 벌렁 누워 뜬다
  m.locomotion = function (P, t, g, dt) {
    P.set(this.stance); quadGait(this, P, t, g, dt);
    W.sw = cl(W.sw + dt * (this.wet ? 4 : -5), 0, 1); const s = ez(W.sw); if (!s) { W.idle = W.bk = 0; return; }
    W.idle = g > 0.06 || this.action || this.under ? 0 : W.idle + dt; W.bk = cl(W.bk + dt * (W.idle > 2.2 ? 1.6 : -3), 0, 1);
    const b = ez(W.bk), f = 1 - b, mv = Math.min(1, g), to = (n, v, k = s) => { const i = I[n] * 3; for (let j = 0; j < 3; j++) P[i + j] = lerp(P[i + j], v[j] || 0, k); };
    W.ph += dt * (2.4 + 6.4 * mv); const ph = W.ph, A = (0.05 + 0.15 * mv) * f, sn = (o) => Math.sin(ph - o), pitch = cl(-this.vy * 0.16, -0.75, 0.75) * f;
    to('body', [pitch + A * sn(0), 0, -this.turn * 0.9 * f]); to('chest', [-A * 1.5 * sn(0.7), this.turn * 0.3, 0]);
    to('neck', [0.16 * f - A * 0.7 * sn(-0.4) + 0.42 * b, this.turn * 0.4 + 0.14 * Math.sin(t * 0.7) * b, 0]); to('head', [-0.12 * f - pitch * 0.35 + A * 0.6 * sn(-0.7) + 0.2 * b, 0.2 * Math.sin(t * 0.9) * (1 - mv), 0.12 * Math.sin(t * 0.6) * b]);
    for (const [n, sx] of SIDES) {
      const k = Math.sin(ph * 1.0 + (sx > 0 ? 0 : 1.6)), h = Math.sin(t * 2.6 + (sx > 0 ? 0 : 0.5)) * 0.12;
      to('legF' + n, [1.15 * f + (0.3 * k * mv + 0.35 * k * (1 - mv)) * f - 0.75 * b, 0, sx * (0.12 * f - 0.24 * b)]); to('shinF' + n, [0.3 * f + (1.55 + h) * b, 0, 0]); to('pawF' + n, [0.7 * f - 0.4 * b, 0, 0]);
      to('legB' + n, [1.15 * f + 0.42 * Math.sin(ph + (sx > 0 ? 0.6 : 1.8)) * f - 0.25 * b, 0, sx * (0.16 * f + 0.34 * b)]); to('shinB' + n, [0.35 * f + 0.3 * Math.max(0, k) * f + 0.5 * b, 0, 0]); to('pawB' + n, [0.9 * f - 0.3 * b, 0, 0]);
    }
    to('tailA1', [0.08 * f + A * 2.1 * sn(1.4) - pitch * 0.3, -this.turn * 0.6 + 0.28 * Math.sin(t * 1.3) * b, 0]);
    const th = PI * b, H = this.q.H, bob = 0.018 * Math.sin(t * 1.7) * (this.under ? 0.4 : 1); P[2] = lerp(P[2], th, s); P[this.rig.PX] = lerp(P[this.rig.PX], H * Math.sin(th), s); P[this.rig.PY] = lerp(P[this.rig.PY], 0.03 + 0.045 * b - H * Math.cos(th) + bob, s);
  };
  m.groundOffset = (P) => quadGround(m, P) * (1 - ez(W.sw));
  const foot = m.applyPose; m.applyPose = function (P, gw) { foot.call(this, P, gw); if (W.sw > 0.5) for (const g of this.legs) this.bones[g.fi / 3].rotation.x = P[g.fi]; };
  return m;
}

// ================================================================== 두루미
const HIP = 0.9, L1 = 0.35, L2 = 0.43, ANK = 0.05, WA = 0.4, WB = 0.46;
const CR = { white: '#fbfcff', shade: '#d9e0ee', soft: '#eef2fa', ink: '#2b2c38', inkL: '#474a5c', red: '#e23a34', beak: '#b9ab74', beakT: '#8b8058', leg: '#4a4853', legD: '#34323c', eye: '#5a2a18' };
function buildCrane() {
  const def = [['root', null, 0, 0, 0], ['body', 'root', 0, 1.0, 0], ['chest', 'body', 0, 0.02, 0.16], ['neck', 'chest', 0, 0.06, 0.14], ['neck2', 'neck', 0, 0.19, 0.075], ['neck3', 'neck2', 0, 0.19, -0.01], ['head', 'neck3', 0, 0.165, 0.02], ['jaw', 'head', 0, -0.012, 0.05], ['eyes', 'head', 0, 0.02, 0.045], ['tail', 'body', 0, 0.03, -0.27]];
  for (const [n, s] of SIDES) def.push(['wing' + n, 'chest', s * 0.1, 0.085, -0.02], ['fold' + n, 'wing' + n, s * WA, 0, -0.03], ['tip' + n, 'fold' + n, s * WB, 0, 0.05], ['shut' + n, 'body', s * 0.1, 0.05, 0.06], ['leg' + n, 'body', s * 0.075, HIP - 1.0, -0.03], ['shin' + n, 'leg' + n, 0, -L1, 0], ['paw' + n, 'shin' + n, 0, -L2, 0]);
  const rig = makeRig(def), B = new Builder(rig), G = new Builder(rig), W = (b) => rig.world[rig.index[b]], at = (b, p) => { const w = W(b); return [p[0] - w.x, p[1] - w.y, p[2] - w.z]; }, I = rig.index, C = CR;
  const N1 = W('neck'), N2 = W('neck2'), N3 = W('neck3'), H = W('head');
  const F = new Flesh(rig, { sym: true, k: 0.05, ao: 0.35 });
  F.ball([0, 1.0, -0.05], [0.135, 0.145, 0.27], { bone: 'body' }); F.ball([0, 1.005, 0.16], [0.135, 0.155, 0.19], { bone: 'chest', k: 0.08 }); F.limb([0, 1.02, -0.22], [0, 1.04, -0.38], 0.1, 0.035, { bone: 'tail', k: 0.06 });
  F.tube([[0, 1.05, 0.24], [0, N1.y + 0.03, N1.z + 0.03], [0, N2.y, N2.z], [0, N3.y, N3.z], [0, H.y - 0.005, H.z - 0.005]], [0.105, 0.074, 0.05, 0.042, 0.04], { bone: ['chest', 'neck', 'neck2', 'neck3'], k: 0.05 });
  F.ball([0, H.y + 0.012, H.z + 0.006], [0.05, 0.05, 0.064], { bone: 'head', k: 0.025 }); F.limb([0, H.y + 0.006, H.z + 0.05], [0, H.y - 0.002, H.z + 0.1], 0.032, 0.02, { bone: 'head', k: 0.02 });
  F.ball([0.077, 0.86, -0.03], [0.062, 0.13, 0.085], { bone: 'legL', both: 1, k: 0.06 });
  F.paint((x, y, z, nx, ny) => [C.white, C.shade, 0.8 * sst(0.1, -0.8, ny)]);
  // 목의 먹빛: 앞과 옆이 검고 뒤통수에서 목덜미로 흰 띠가 내려온다
  F.mark((x, y, z) => {
    if (y < N1.y - 0.02) return 1; const mid = y < N2.y ? lerp(N1.z, N2.z, cl((y - N1.y) / (N2.y - N1.y), 0, 1)) : y < N3.y ? lerp(N2.z, N3.z, (y - N2.y) / (N3.y - N2.y)) : lerp(N3.z, H.z, cl((y - N3.y) / (H.y - N3.y), 0, 1));
    if (y > H.y - 0.03) return (z - H.z - 0.012) * -1 + 0.0 + Math.max(0, y - H.y - 0.018) * 3 - 0.002;
    return Math.max(N1.y + 0.03 + Math.abs(x) * 0.9 - y + (mid - z) * 0.2, mid - 0.012 - z);
  }, C.ink);
  F.mark((x, y, z) => { const u = y - H.y, w = z - H.z; return Math.hypot(x / 0.04, (w - 0.018) / 0.054) - 1 + (u < 0.03 ? 1 : 0); }, C.red);
  F.mesh(B, { cell: 0.028, fine: [{ box: [[-0.09, H.y - 0.09, H.z - 0.1], [0.09, H.y + 0.09, H.z + 0.13]], cell: 0.0105 }, { box: [[-0.12, N1.y - 0.02, N3.z - 0.12], [0.12, H.y, N2.z + 0.14]], cell: 0.017 }] });
  // 부리: 길고 곧다
  B.sweep([[0.075, 0.0, 0.021, 0.023, C.beak], [0.12, -0.003, 0.0165, 0.018, C.beak], [0.2, -0.008, 0.0115, 0.0125, C.beak], [0.27, -0.013, 0.007, 0.008, C.beakT], [0.305, -0.017, 0.0025, 0.003, C.beakT]].map(([z, y, rx, rz, col]) => ({ p: [0, y, z], rx, rz, col })), { seg: 9, bone: 'head', ref: [0, 1, 0], capEnd: 'round' });
  B.sweep([[0.02, -0.006, 0.016], [0.1, -0.007, 0.0105], [0.2, -0.009, 0.006], [0.24, -0.011, 0.002]].map(([z, y, r]) => ({ p: [0, y, z], rx: r, rz: r * 0.8, col: C.beakT })), { seg: 7, bone: 'jaw', ref: [0, 1, 0], capEnd: 'round' });
  for (const s of [1, -1]) eye(B, G, [s * 0.044, H.y + 0.02, H.z + 0.046], [s * 0.9, 0.08, 0.42], s, { w: 0.0165, up: 0.0135, lo: 0.0115, bulge: 1.6, lw: 0.0042, tilt: 0.12, frown: 0, line: '#14121a', col: '#fff7ea', iris: C.eye, irisR: 0.0128, pupil: 'round', pc: '#120c10' });
  // 깃 하나
  const quill = (bone, p, d, l, w, c0, c1, c2, o = {}) => { const n = Math.hypot(...d), u = d.map((v) => v / n), cv = o.curve || 0, q = (t) => [p[0] + u[0] * l * t, p[1] + u[1] * l * t + cv * t * t * l, p[2] + u[2] * l * t]; B.sweep([[0, 0.4, c0], [0.2, 0.95, c0], [0.55, 1, c1], [0.82, 0.8, c2], [0.95, 0.42, c2], [1, 0.08, c2]].map(([t, k, col]) => ({ p: at(bone, q(t)), rx: w * k, rz: (o.th || 0.0065) * (1 - t * 0.5), col })), { seg: 6, bone, ref: o.ref || [0, 1, 0], capStart: 'flat', capEnd: 'flat' }); };
  const L = (p, d, dir, o) => lock(B, F, F.hit(p, d), dir, o);
  // 몸의 깃결: 가슴과 등
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const a = ((i + (r % 2) * 0.5) / 5.5 - 0.5) * 2.2; L([0, 1.0, 0.27 - r * 0.075], [Math.sin(a), -Math.cos(a), 0.4], [Math.sin(a) * 0.2, -0.2, -1], { len: 0.085, w: 0.034, up: 0.03, line: false, col: i % 2 ? C.white : C.soft, tip: C.shade }); }
  for (const s of [1, -1]) for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { const an = (i + (r % 2) * 0.5) / 4 * TAU, q = [s * 0.077 + Math.cos(an) * 0.05, 0.84 - r * 0.045, -0.03 + Math.sin(an) * 0.068]; lock(B, F, { p: q, n: [Math.cos(an), 0.1, Math.sin(an)] }, [0, -1, 0], { len: 0.075, w: 0.03, up: 0.02, line: r === 2, col: r % 2 ? C.soft : C.white, tip: C.shade, bone: s > 0 ? 'legL' : 'legR' }); }
  // 꼬리: 짧은 흰 깃
  for (let i = 0; i < 7; i++) { const u = (i - 3) / 3, an = u * 0.42; quill('tail', [u * 0.04, 1.045 - Math.abs(u) * 0.01, -0.33], [Math.sin(an), -0.08, -Math.cos(an)], 0.26 - Math.abs(u) * 0.05, 0.036, C.soft, C.white, C.white, { curve: -0.1 }); }
  for (const [n, s] of SIDES) {
    // ---- 편 날개
    const a = W('wing' + n), e = W('fold' + n), t = W('tip' + n);
    B.sweep([[a, 0.05, 'wing', -0.05], [a, 0.054, 'wing', 0.06], [e, 0.038, 'fold', 0], [t, 0.028, 'tip', 0], [t, 0.018, 'tip', 0.12], [t, 0.006, 'tip', 0.24]].map(([q, r, bn, o]) => ({ p: [q.x + s * o, q.y, q.z - (bn === 'tip' ? o * 0.12 : 0)], rx: r, rz: r * 0.7, col: C.white, w: { [bn + n]: 1 } })), { seg: 9, ref: [0, 1, 0], capStart: 'round', capEnd: 'round' });
    for (let i = 0; i < 9; i++) { const k = i / 8, ang = lerp(0.1, 1.36, Math.pow(k, 0.85)); quill('tip' + n, [t.x + s * lerp(0.2, -0.02, k), t.y - 0.004 - i * 0.003, t.z - 0.02 - k * 0.02], [s * Math.cos(ang), 0.03, -Math.sin(ang)], lerp(0.72, 0.5, k) * (i === 0 ? 0.86 : 1), 0.046, C.shade, C.soft, C.white, { curve: 0.1 - k * 0.05 }); }
    for (let i = 0; i < 9; i++) { const k = i / 8; quill('fold' + n, [lerp(t.x, e.x, k), t.y - 0.026, lerp(t.z, e.z, k) - 0.02], [s * lerp(0.18, -0.04, k), -0.02, -1], lerp(0.48, 0.52, k), 0.045, C.ink, i % 2 ? C.ink : C.inkL, C.ink, { curve: 0.04 }); }
    for (let i = 0; i < 6; i++) { const k = i / 5; quill('wing' + n, [lerp(e.x, a.x, k), a.y - 0.028, lerp(e.z, a.z, k) - 0.02], [s * lerp(-0.02, -0.16, k), -0.04, -1], lerp(0.52, 0.42, k), 0.052, C.ink, i % 2 ? C.ink : C.inkL, C.ink, { curve: 0 }); }
    for (const [N, l, dy, c0, c1] of [[15, 0.29, 0.012, C.shade, C.white], [16, 0.17, 0.027, C.soft, C.white]]) for (let i = 0; i < N; i++) { const k = i / (N - 1), f = k * 3, [q0, q1, bn, fr] = f < 1 ? [{ x: t.x + s * 0.18, y: t.y, z: t.z - 0.02 }, t, 'tip', f] : f < 2 ? [t, e, 'fold', f - 1] : [e, a, 'wing', Math.min(1, f - 2)]; quill(bn + n, [lerp(q0.x, q1.x, fr), a.y + dy, lerp(q0.z, q1.z, fr) + 0.03], [s * lerp(0.7, -0.05, Math.min(1, k * 1.8)), 0, -1], l, 0.042, c0, c1, C.white, { curve: 0.01 }); }
    // ---- 접은 날개: 옆구리에 붙은 흰 날개와 꽁지를 덮는 검은 깃
    const S = 'shut' + n, w = new Flesh(rig, { sym: false, k: 0.05, ao: 0.3 }); w.ball([s * 0.115, 1.03, 0.0], [0.045, 0.125, 0.25], { bone: S, rot: [0.1, 0, 0] }); w.ball([s * 0.098, 1.03, -0.2], [0.045, 0.1, 0.17], { bone: S, rot: [0.2, 0, 0], k: 0.07 }); w.paint((x, y, z, nx, ny) => [C.white, C.shade, 0.7 * sst(0, -0.8, ny)]); w.mesh(B, { cell: 0.03 });
    for (let r = 0; r < 5; r++) for (let i = 0; i < 4; i++) { const p = [s * 0.05, 1.1 - i * 0.05 - r * 0.006, 0.17 - r * 0.085 - (i % 2) * 0.04]; lock(B, w, w.hit(p, [s, 0.05, 0]), [s * 0.1, -0.16, -1], { len: 0.15, w: 0.036, up: 0.06, col: (r + i) % 2 ? C.white : C.soft, tip: C.shade, bone: S }); }
    for (let i = 0; i < 7; i++) { const k = i / 6; quill(S, [s * lerp(0.05, 0.115, k), 1.09 - k * 0.07, -0.2 - (i % 2) * 0.02], [s * lerp(-0.05, 0.1, k), lerp(-0.05, -0.35, k), -1], lerp(0.46, 0.34, k), 0.044, C.ink, i % 2 ? C.ink : C.inkL, C.ink, { curve: -0.42, th: 0.012, ref: [s * 0.6, 0.8, 0] }); }
    // ---- 다리: 가는 정강이, 뒤로 꺾이는 마디, 세 갈래 발가락
    const lg = W('leg' + n), sh = W('shin' + n), pw = W('paw' + n);
    B.sweep([[lg, 0, 0.034, 'leg'], [sh, 0.09, 0.0165, 'leg'], [sh, 0.02, 0.0195, 'leg'], [sh, -0.02, 0.0195, 'shin'], [sh, -0.08, 0.0135, 'shin'], [pw, 0.05, 0.0135, 'shin'], [pw, 0, 0.0175, 'paw'], [pw, -0.03, 0.014, 'paw']].map(([q, y, r, bn]) => ({ p: [q.x, q.y + y, q.z], r, col: bn === 'leg' && y === 0 ? C.legD : C.leg, w: { [bn + n]: 1 } })), { seg: 8, capEnd: 'round' });
    for (const [ax, l] of [[0, 0.125], [0.62, 0.108], [-0.62, 0.108], [PI, 0.05]]) { const dx = Math.sin(ax), dz = Math.cos(ax); B.sweep([[0, -0.028, 0.0135], [0.5, -0.032, 0.0115], [1, -0.044, 0.0055]].map(([u, y, r]) => ({ p: [dx * l * u, y, dz * l * u], r, col: u === 1 ? C.legD : C.leg })), { seg: 6, bone: 'paw' + n, ref: [0, 1, 0], capEnd: 'round' }); }
  }
  const geometry = B.build(), glowGeometry = G.build();
  const X = (o) => { const r = {}; for (const k in o) { const v = o[k]; if (['wing', 'fold', 'tip'].includes(k)) { r[k + 'L'] = v; r[k + 'R'] = [v[0], -v[1], -v[2]]; } else if (k === 'leg' || k === 'shin' || k === 'paw') { r[k + 'L'] = v; r[k + 'R'] = [v[0], -(v[1] || 0), -(v[2] || 0)]; } else r[k] = v; } return r; };
  const stance = makePose(rig, null, X({ neck: [-0.18, 0, 0], neck2: [-0.1, 0, 0], neck3: [0.34, 0, 0], head: [-0.02, 0, 0], tail: [0.12, 0, 0] }));
  const deadPose = makePose(rig, null, X({ root: [0, -0.82, 0], body: [0.1, 0.2, 1.1], neck: [1.0, 0.5, 0], neck2: [0.4, 0, 0], neck3: [0.2, 0, 0], leg: [0.8, 0, 0], shin: [0.4, 0, 0] }));
  const peck = { body: [0.42, 0, 0], neck: [1.2, 0, 0], neck2: [0.7, 0, 0], neck3: [0.2, 0, 0], head: [-0.5, 0, 0] };
  const acts = {
    fmPick: { keys: [[0.32, X(peck), 'out'], [0.45, X({ ...peck, neck: [1.32, 0, 0], jaw: [0.3, 0, 0] })], [0.62, X({ neck: [-0.3, 0, 0], head: [-0.25, 0, 0], jaw: [0.15, 0, 0] }), 'out']] },
    fmLook: { keys: [[0.22, X({ neck: [-0.3, 0.3, 0], neck2: [-0.1, 0.2, 0], head: [0.05, 0.3, 0.25] }), 'out'], [0.5, X({ neck: [-0.2, -0.3, 0], head: [0.05, -0.4, -0.2] })], [0.78, X({ neck: [-0.35, 0, 0], head: [-0.5, 0, 0], jaw: [0.4, 0, 0] })]] },
    hit: { upper: true, keys: [[0.3, X({ body: [-0.15, 0.2, 0.1], neck: [-0.4, 0.3, 0], head: [0.3, 0.2, 0.2], jaw: [0.5, 0, 0] }), 'snap']] },
  };
  return { rig, geometry, glowGeometry, height: 1.72, scale: 1.06, stance, deadPose, acts, compiled: new Map(), bound: new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 2.6), toon: { rim: 0.6, detail: { s: 2.6, a: 0.12, w: 0.2, fur: true } }, legMask: makeMask(rig, ['legL', 'shinL', 'pawL', 'legR', 'shinR', 'pawR']), create() { return new CraneModel(this); }, I };
}

class CraneModel extends RigModel {
  constructor(p) {
    super({ rig: p.rig, geometry: p.geometry, glowGeometry: p.glowGeometry, scale: p.scale, height: p.height, bound: p.bound, toon: p.toon });
    this.proto = p; this.I = p.rig.index; this.stance = p.stance; this.deadPose = p.deadPose; this.legMask = p.legMask; this.eyesI = this.I.eyes; this._blink = 0.5 + Math.random() * 4; this.legK = (L1 + L2) / 0.85;
    this.formId = 'du'; this.air = 0; this.vy = 0; this.wet = this.under = false; this.fa = 0; this.ph = 0; this.beat = 0; this.resolveAction = resolve;
    tie(this, 'neck', 0.046, [0, 0.012, 0.118], -0.1, 0.081, [0, 0.03, 0.03], -1.2);
  }
  flap() { this.beat = 1; this.ph = PI * 0.42; }
  locomotion(P, t, g, dt) {
    P.set(this.stance); const I = this.I, rig = this.rig, w0 = 1 - g, X = (n) => I[n] * 3;
    this.fa = cl(this.fa + dt * (this.air > 0.5 ? 5.5 : -4.2), 0, 1); const f = ez(this.fa), s = 1 - f, to = (n, v, k = f) => { const i = I[n] * 3; for (let j = 0; j < 3; j++) P[i + j] = lerp(P[i + j], v[j] || 0, k); };
    // ---- 땅: 긴 다리로 겅중겅중. 목은 걸음마다 앞으로 꺼덕인다
    const br = Math.sin(t * 1.9 + this.seed), look = Math.tanh(2 * (Math.sin(t * 0.31 + this.seed) + 0.6 * Math.sin(t * 0.8))) * w0, vr = this.v, S = 0.8 + 0.34 * vr, run = sst(2.4, 4.2, vr), D = Math.min(0.6 * S, 0.78), duty = D / S;
    this.cyc = (this.cyc + (this.dist / S) * this.dir + this.shuffle * dt * 1.2 + 1) % 1; const c = this.cyc * TAU;
    P[X('body')] += 0.02 * br * w0 + 0.14 * run * g + this.leanX * 0.4; P[X('body') + 2] += 0.05 * Math.sin(c) * g; P[X('chest')] += 0.02 * br;
    P[X('neck')] += (0.22 * g + 0.34 * run) + 0.1 * Math.sin(c * 2 + 0.6) * g + 0.03 * br * w0; P[X('neck2')] += -0.05 * Math.sin(c * 2 + 0.2) * g; P[X('head')] -= (0.36 * g + 0.48 * run) + 0.05 * Math.sin(c * 2 + 0.6) * g;
    P[X('neck') + 1] += 0.22 * look + this.turn * 0.4; P[X('neck3') + 1] += 0.3 * look; P[X('head') + 1] += 0.35 * look + this.turn * 0.4; P[X('tail')] += 0.05 * Math.sin(t * 2.3) + 0.1 * Math.sin(c * 2) * g; P[X('tail') + 1] += 0.1 * Math.sin(t * 0.9) * w0;
    // ---- 하늘: 목과 다리를 곧게 뻗고, 날갯짓 뒤에는 미끄러진다
    this.beat = Math.max(0, this.beat - dt * 1.25); const lift = cl(this.vy * 0.07, -0.42, 0.42), slow = sst(4.5, 1.5, this.v) * 0.7, A = (0.1 + 0.62 * Math.max(sst(0, 0.55, this.beat), slow * 0.75)) ; this.ph += dt * lerp(2.6, 10.8, Math.max(sst(0, 0.5, this.beat), slow));
    const ph = this.ph, bt = Math.sin(ph) * A;
    to('body', [-lift - 0.02 + 0.03 * Math.sin(ph) * A * 3 - slow * 0.5, 0, -this.turn * 1.15 + this.leanZ * 0.8]); to('chest', [0, this.turn * 0.15, 0]);
    to('neck', [1.02 + slow * 0.1, this.turn * 0.35, 0]); to('neck2', [0.3, this.turn * 0.2, 0]); to('neck3', [0.2, 0, 0]); to('head', [-1.42 + lift * 0.6 + slow * 0.45, 0.2 * Math.sin(t * 0.7) * (1 - A), 0]); to('tail', [0.02 - lift * 0.4 + slow * 0.4, -this.turn * 0.4, 0]);
    const set = (n, k, a) => { P[X(n + 'L') + k] += a; P[X(n + 'R') + k] -= a; }, un = (1 - f) * 1.0;
    set('wing', 2, (bt + 0.16 + 0.05 * Math.sin(t * 0.9)) * f + 0.5 * s); set('fold', 2, (Math.sin(ph - 0.7) * A * 0.72 - 0.06) * f); set('tip', 2, (Math.sin(ph - 1.35) * A * 0.8 + 0.1) * f); set('wing', 1, 1.35 * un - 0.05 * f); set('fold', 1, -0.9 * un); set('tip', 1, 0.8 * un - 0.12 * f * (0.4 + Math.max(0, -lift)));
    P[X('wingL')] += Math.cos(ph) * A * 0.3 * f; P[X('wingR')] += Math.cos(ph) * A * 0.3 * f; P[X('wingL') + 2] += -this.turn * 0.12 * f; P[X('wingR') + 2] += -this.turn * 0.12 * f;
    // ---- 다리: 발 자리를 정하고 거꾸로 푼다(마디는 뒤로 꺾인다)
    const bp = P[X('body')], drop = (0.018 + 0.03 * run) * g + 0.008 * br * w0, bob = 0.03 * Math.cos(c * 2 + 0.8) * g;
    P[rig.PY] += (bob - drop) * s - 0.42 * f - bt * 0.13 * f;
    for (const [n, sx] of SIDES) {
      const q = (this.cyc + (sx > 0 ? 0 : 0.5)) % 1; let z = -0.02 + sx * 0.012, y = ANK, tilt = 0;
      if (g > 0) { let zz, yy = ANK; if (q < duty) { const u = q / duty; zz = D * (0.5 - u); tilt = 0.7 * sst(0.7, 1, u) * g; yy += 0.05 * sst(0.75, 1, u); } else { const u = (q - duty) / (1 - duty); zz = lerp(-D / 2, D / 2, ez(u)); yy += (0.2 + 0.06 * run) * Math.sin(PI * Math.pow(u, 0.8)); tilt = (1.0 - 1.15 * u) * g; } z = lerp(z, zz, g); y = lerp(y, yy, g); }
      if (this.shuffle > 0) y += this.shuffle * w0 * 0.07 * Math.max(0, Math.sin(c + (sx > 0 ? 0 : PI)));
      // 엉덩이 자리(몸이 기운 만큼 돌아간다)
      const hy = 1.0 + P[rig.PY] / 1 + (HIP - 1.0) * Math.cos(bp) - -0.03 * Math.sin(bp) * -1, hz = (HIP - 1.0) * Math.sin(bp) - 0.03 * Math.cos(bp), dy = y - (hy - 0), dz = z - hz, d = cl(Math.hypot(dy, dz), 0.2, (L1 + L2) * 0.998), th = Math.atan2(-dz, -dy), al = Math.acos(cl((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), be = PI - Math.acos(cl((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
      const a = th + al, i = X('leg' + n), j = X('shin' + n), k = X('paw' + n);
      P[i] = lerp(a - bp, 1.42 + 0.05 * Math.sin(t * 1.3 + sx) + slow * -0.7, f); P[i + 1] = 0; P[i + 2] = lerp(-P[X('body') + 2], sx * 0.02, f); P[j] = lerp(-be, 0.06 - slow * 0.3, f); P[k] = lerp(-(a - be) + tilt, 1.15, f);
    }
    this.open = ez(cl(this.fa * 1.7 - 0.1, 0, 1));
  }
  applyPose(P, gw) {
    super.applyPose(P, gw); const I = this.I, b = this.bones, o = Math.max(0.001, this.open || 0), c = Math.max(0.001, 1 - (this.open || 0) * 1.6);
    for (const [n] of SIDES) { b[I['wing' + n]].scale.setScalar(o); b[I['shut' + n]].scale.setScalar(c); }
  }
  afterUpdate(dt) { blinkEyes(this, dt); }
}

// monster.js 의 만들기 길에서 부른다: 'form:짐승'
export function designForm(key, buildQuad, qx) {
  const id = key.slice(5); if (id === 'du') return buildCrane();
  const p = buildQuad({ id: key }, LOOK[id]), mk = p.create;
  p.acts = quadActs(id, (o) => qx(o, p.q.chains));
  p.create = function () { return quadForm(mk.call(this), id); };
  return p;
}
