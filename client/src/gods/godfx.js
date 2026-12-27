// 무당의 신들: 붉은 장군, 노란 동자들, 흰 범, 푸른 용왕을 불러 싸우게 하는 연출.
//   playAction(combatfx.js)이 startGod 를 동작을 시작할 때, hitGod 를 판정마다 부른다. 맡았으면 true
//   굿판에서 한 번 더 오는 신(godecho)은 부른 사람 없이 자리(o)만으로 같은 연출을 다시 튼다
//   큰 신(action.big)은 몸도 크고 땅도 울린다
import * as THREE from 'three';
import { createCharacter } from '../models/character.js';
import { createForm } from '../models/monster.js';
import { monsterReady, warmMonsters } from '../models/bank.js';
import { reskin } from '../models/ghost.js';
import { resolveAction } from '@shared/growth.js';
import { groundAt } from '../engine/terrain.js';
import { makeDragon, layDragon, makeWave } from './dragon.js';
import { makeJakdu } from './stand.js';

const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const yAt = (x, z) => Math.max(groundAt(x, z), 0);
export const FIVE = ['#ff4636', '#ffffff', '#ffd23a', '#4a8cff', '#3ecf72'];       // 다섯 방위의 빛깔
export const GOD_PAL = {
  jang: { main: '#ff7a4a', core: '#fff4da', edge: '#d8240f' }, dong: { main: '#ffd23a', core: '#ffffff', edge: '#ff8a1e' }, san: { main: '#a8ffc0', core: '#ffffff', edge: '#2ab86a' }, yong: { main: '#7adcff', core: '#ffffff', edge: '#1f78e0' },
};
const SKIN = { jang: ['#f0401c', '#ffc27a'], dong: ['#ffa61e', '#fff0a8'], san: ['#7fe0b0', '#eafff2'] };
export const GOD_SKILL_PAL = {
  mu_jang: GOD_PAL.jang, mu_dong: GOD_PAL.dong, mu_san: GOD_PAL.san, mu_yong: GOD_PAL.yong,
  mu_doll: { main: '#ffe0a0', core: '#ffffff', edge: '#c88a2a' }, mu_gut: { main: '#ff9ad0', core: '#ffffff', edge: '#d8368f' }, mu_ult: { main: '#ffb0e0', core: '#ffffff', edge: '#d8368f' },
  mb_silk: { main: '#ffc24a', core: '#ffffff', edge: '#e8402a' }, mb_plant: { main: '#ffd84a', core: '#ffffff', edge: '#e88a1e' }, mb_reap: { main: '#ff9a5a', core: '#ffffff', edge: '#e0402a' }, mb_draw: { main: '#fff0c0', core: '#ffffff', edge: '#ffb03a' },
  mb_ult: { main: '#bfe4ff', core: '#ffffff', edge: '#3a7af0' }, mb_on: { main: '#ffc24a', core: '#ffffff', edge: '#e8402a' }, mb_off: { main: '#ffe08a', core: '#ffffff', edge: '#ff9a2e' },
  fx_pole: { main: '#ffe08a', core: '#ffffff' }, fx_reap: { main: '#ff9a5a', core: '#ffffff' }, fx_doll: { main: '#ffe0a0', core: '#ffffff' },
};

// ------------------------------------------------------------------ 비치는 몸. 한 번 만든 몸은 연출이 끝나면 되돌려 두고 다시 쓴다
const clock = { value: 0 };
export const tickGods = (dt) => { clock.value = (clock.value + dt) % 600; };
function ghost(m, col, body = 0.6) {
  m.setOutline?.(false); const mats = reskin(m, 'god', clock, ...col), g = new THREE.Group(); g.add(m.group); for (const q of mats) { q.uniforms.uB.value = body; q.uniforms.uH.value = m.height; }
  g.userData.m = m; g.userData.mats = mats; g.traverse((o) => { o.frustumCulled = false; }); return g;
}
const GENERAL = 'gang.4.x.4.4.4.x.0531220020070020000000000100070505';      // 뿔투구에 비늘 갑옷, 수염 난 듬직한 몸
const MAKE = {
  jang: () => { const m = createCharacter({ classId: 'swordsman', look: GENERAL, two: 1, seed: 2 }); m.setStance?.(1); m.group.scale.set(1.16, 1, 1.12); return ghost(m, SKIN.jang, 0.86); },
  dong: () => ghost(createCharacter({ npcLook: 'child', seed: 5 }), SKIN.dong, 0.84),
  san: () => ghost(createForm('hin'), SKIN.san, 0.86),
  yong: makeDragon, wave: makeWave, jakdu: makeJakdu,
};
const TIGER = 'form:hin';
// 무당이 곁에 있으면 틈틈이 미리 만들어 둔다(처음 부를 때 멈칫하지 않게)
export function warmGods(game) {
  if (warmGods.done) return; warmGods.done = true; warmMonsters([TIGER]);
  const jobs = [['jang', 1], ['yong', 1], ['wave', 1], ['dong', 1], ['dong', 2], ['dong', 3], ['dong', 4], ['san', 1]], step = () => {
    const j = jobs[0]; if (!j) return; if (j[0] === 'san' && !monsterReady(TIGER)) { setTimeout(step, 400); return; } jobs.shift();
    try { const { fx, world } = game, o = MAKE[j[0]](); let P = fx.pools.get('god_' + j[0]); if (!P) fx.pools.set('god_' + j[0], (P = [])); o.userData.pool = P; if (j[1] === 1 && world.renderer?.compile) { world.scene.add(o); world.renderer.compile(o, world.camera, world.scene); world.scene.remove(o); } P.push(o); } catch (e) { console.warn('신의 모습을 미리 만들지 못했습니다', j[0], e); }
    setTimeout(step, 120);
  };
  setTimeout(step, 1500);
}
// 넋을 세운다. fn(지난 시간, 넋, 모델, dt) → 비침(0~1)
function call(game, kind, life, fn) {
  const { fx } = game, g = fx._take('god_' + kind, MAKE[kind]), { m, mats } = g.userData; m.stop?.(); m._bridge = null; m.alertT = 9;
  return fx._add(g, life, (k, dt) => {
    const a = fn(k * life, g, m, dt); for (const q of mats) { q.uniforms.uA.value = a; q.uniforms.uY.value = g.position.y - 0.4; }
    g.visible = a > 0.01; m.update(dt);
  });
}
const near = (game, o, d = 34) => !!o.isMe || (game.ents.me && Math.hypot(o.x - game.ents.me.x, o.z - game.ents.me.z) < d);
const shake = (game, o, a, punch = 0) => { if (!near(game, o)) return; game.cam.addShake(o.isMe ? a : a * 0.35); if (o.isMe && punch) game.cam.punch(punch); };
const say = (game, o) => (n, x) => { if (near(game, o)) game.sfx.play(n, x); };
const few = (game) => (game.fx.density ?? 1) < 0.7;

// ------------------------------------------------------------------ 장군: 앞에 우뚝 서서 큰 월도로 쓸어 벤다
function jang(game, o, r, times, big, soft = 1, at = null) {
  const s = big ? 2.35 : 1.75, fX = Math.sin(r), fZ = Math.cos(r), d = at ?? (big ? 1.5 : 1.15), end = times[times.length - 1] + 0.42, x = o.x + fX * d - fZ * 0.5, z = o.z + fZ * d + fX * 0.5; let n = 0;
  call(game, 'jang', end, (t, g, m) => {
    while (n < times.length && t > times[n] - 0.25) { m.play(n % 2 ? 'gSweepL' : 'gSweepR', 0.62); n++; }
    const inn = sm(0, 0.2, t), out = 1 - sm(end - 0.24, end, t); g.position.set(x, yAt(x, z) + 0.1 + (1 - inn) * 0.9 + (1 - out) * 0.5, z); g.rotation.set(0, r + (1 - inn) * 0.5, 0); g.scale.setScalar(s * (0.82 + 0.18 * inn)); return inn * out * soft;
  });
  const { fx } = game, P = GOD_PAL.jang, y = yAt(x, z);
  fx.sigil(x, z, { rad: s * 1.1, color: P.main, life: 0.7 }); fx.flames(x, y + 0.3, z, { n: big ? 14 : 8, rad: s * 0.5, size: 1, speed: 2, life: 0.5, color: '#ff4a1a', core: '#ffd98a' });
  if (big) fx.pillar(x, z, { color: P.main, rad: 1.7, height: 10, life: 0.7 });
}
function jangHit(game, o, hit, i, r, big) {
  const { fx } = game, P = GOD_PAL.jang, fX = Math.sin(r), fZ = Math.cos(r), y = o.y, R = hit.range;
  fx.slash(o.x, y, o.z, r, { range: R * 0.88, angle: hit.angle + 24, flip: i % 2 === 1, tilt: i % 2 ? 0.16 : -0.16, life: 0.34, width: 0.46, height: 1.25, ...C3(P) });
  fx.slash(o.x, y, o.z, r, { range: R * 0.62, angle: hit.angle, flip: i % 2 === 1, tilt: i % 2 ? 0.2 : -0.2, life: 0.26, width: 0.3, height: 1.5, color: '#ffd28a', core: '#ffffff', edge: P.main });
  for (let k = -2; k <= 2; k++) { const a = r + (k / 4) * ((hit.angle * Math.PI) / 180), d = R * 0.72; fx.flames(o.x + Math.sin(a) * d, y + 0.5, o.z + Math.cos(a) * d, { n: 2, rad: 0.4, size: 0.9, speed: 1.6, life: 0.4, color: '#ff4a1a', core: '#ffe08a' }); }
  fx.dust(o.x + fX * R * 0.5, y, o.z + fZ * R * 0.5, { n: 6, size: 0.7, speed: 3.4 });
  if (big) { fx.crack(o.x + fX * R * 0.5, o.z + fZ * R * 0.5, { rad: R * 0.5, color: P.main, life: 1.7 }); fx.ring(o.x, o.z, { rad: R, color: P.main, life: 0.45 }); fx.shards(o.x + fX * R * 0.5, y + 0.2, o.z + fZ * R * 0.5, { color: '#6b5a48', color2: '#ffb07a', n: 12, speed: 8, size: 0.24, gravity: 16, life: 0.8 }); }
  say(game, o)('godBlade', { gain: big ? 1.2 : 0.9 }); shake(game, o, big ? 0.36 : 0.18, big ? 3 : 1.4);
}
const C3 = (P) => ({ color: P.main, core: P.core, edge: P.edge });

// ------------------------------------------------------------------ 동자들: 콩콩 뛰어다니며 머리로 받고 발목을 잡는다
function dong(game, o, gx, gz, hits, big, soft = 1) {
  const n = few(game) ? 3 : big ? 5 : 4, rad = hits[0].rad * 0.72, s = big ? 1.25 : 0.95, end = hits[hits.length - 1].t + 0.55;
  for (let i = 0; i < n; i++) {
    // 저마다의 디딤 자리: 때리는 순간에 맞춰 내려앉는다
    const mine = hits.filter((h, j) => j === hits.length - 1 || j % n === i || (j + 2) % n === i).map((h) => h.t), a0 = (i / n) * TAU + rnd(-0.3, 0.3), spot = [[o.x + (gx - o.x) * 0.25 + rnd(-0.5, 0.5), o.z + (gz - o.z) * 0.25 + rnd(-0.5, 0.5)]];
    mine.forEach((_, j) => { const a = a0 + j * 2.2, d = rad * (j % 2 ? 0.95 : 0.45); spot.push([gx + Math.sin(a) * d, gz + Math.cos(a) * d]); });
    const T = [0.02 + i * 0.03, ...mine]; let face = 0, said = -1;
    call(game, 'dong', end, (t, g, m) => {
      let j = 0; while (j < T.length - 2 && t > T[j + 1]) j++;
      const u = cl((t - T[j]) / (T[j + 1] - T[j])), A = spot[j], B = spot[j + 1], x = A[0] + (B[0] - A[0]) * sm(0, 0.94, u), z = A[1] + (B[1] - A[1]) * sm(0, 0.94, u), hop = 4 * u * (1 - u) * Math.min(2.1, 0.7 + (T[j + 1] - T[j]) * 2.2);
      if (said !== j) { said = j; m.play(j % 2 ? 'leapSmash' : 'cheer', Math.max(0.3, T[j + 1] - T[j]) * 1.15); }
      const last = t > T[T.length - 1], sq = 1 - 0.32 * Math.exp(-Math.abs(u < 0.5 ? u : 1 - u) * 14); face = last ? face + 0.22 : Math.atan2(B[0] - A[0], B[1] - A[1]);
      g.position.set(x, yAt(x, z) + hop + (last ? (t - T[T.length - 1]) * 2.2 : 0), z); g.rotation.set(last ? 0 : (u - 0.5) * 0.5, face, 0); g.scale.set(s / Math.sqrt(sq), s * sq, s / Math.sqrt(sq));
      return sm(0, 0.12, t) * (1 - sm(end - 0.3, end, t)) * soft;
    });
  }
  const { fx } = game; fx.glints(o.x, o.y + 1.4, o.z, { color: '#ffe27a', n: 10, rad: 0.8, life: 0.6, rise: 2 }); fx.sigil(gx, gz, { rad: hits[0].rad, color: '#ffd23a', life: hits[hits.length - 1].t + 0.2 });
}
function dongHit(game, o, hit, i, last, gx, gz, big) {
  const { fx } = game, y = yAt(gx, gz), a = rnd(0, TAU), d = last ? 0 : hit.rad * 0.4, x = gx + Math.sin(a) * d, z = gz + Math.cos(a) * d;
  fx.ring(x, z, { rad: last ? hit.rad : hit.rad * 0.72, color: '#ffd23a', core: '#fffbe0', life: last ? 0.42 : 0.26, teeth: 16 });
  fx.dust(x, y, z, { n: last ? 9 : 4, size: 0.6, speed: last ? 4 : 2.6, ring: last ? hit.rad * 0.3 : 0.4, life: 0.45 });
  fx.shards(x, y + 0.5, z, { color: '#ffd23a', color2: '#ff8a5a', n: last ? 14 : 5, speed: 5.5, size: 0.2, gravity: 8, life: 0.6, up: 1.4 });
  if (last) { fx.flash(gx, y + 0.8, gz, { color: '#fff0a0', size: 2.4 * (big ? 1.4 : 1), life: 0.18 }); if (big) fx.crack(gx, gz, { rad: hit.rad * 0.8, color: '#ffb02a', life: 1.4 }); }
  const play = say(game, o); play(last ? 'buk' : 'bukTap', { rate: last ? 1 : 1.15 + (i % 3) * 0.14 }); if (last || !i) play('kids'); shake(game, o, last ? (big ? 0.24 : 0.14) : 0.04);
}

// ------------------------------------------------------------------ 산신의 범: 등에 태우고 뛰어 덮친다
function san(game, o, r, action, soft = 1) {
  const big = !!action.big, tH = action.hits[0].t, dist = action.move?.dist || 8.5, t1 = action.move?.t1 || 0.42, end = tH + 0.62, fX = Math.sin(r), fZ = Math.cos(r), ent = o.ent; let struck = false, puff = 0;
  const x0 = ent ? 0 : o.x - fX * dist, z0 = ent ? 0 : o.z - fZ * dist;
  if (!monsterReady(TIGER)) { warmMonsters([TIGER], true); return; }
  call(game, 'san', end, (t, g, m, dt) => {
    const s = (big ? 2.5 : 1.86) / m.height; let x, z, up = Math.sin(cl(t / t1) * Math.PI) * 0.55;
    if (ent && t < tH) { x = ent.x; z = ent.z; g.userData.ax = x; g.userData.az = z; } else if (ent) { const u = (t - tH) * 7; x = (g.userData.ax ?? ent.x) + fX * u; z = (g.userData.az ?? ent.z) + fZ * u; } else { const u = sm(0.02, t1, t) * dist + Math.max(0, t - tH) * 7; x = x0 + fX * u; z = z0 + fZ * u; }
    if (!struck && t > tH - 0.16) { struck = true; m.play('strike', 0.5, { attack: 0 }); }
    m.setMove?.(t < tH ? 1 : 0.5); up += t > tH ? sm(tH, end, t) * 1.1 : 0;
    g.position.set(x, yAt(x, z) + up, z); g.rotation.set(t < t1 ? (cl(t / t1) - 0.5) * 0.5 : 0, r, 0); g.scale.setScalar(s * (0.8 + 0.2 * sm(0, 0.12, t)));
    if ((puff -= dt) <= 0 && t < tH + 0.1) { puff = 0.04; game.fx.puffs(x - fX * 1.2, yAt(x, z) + 0.6 + up, z - fZ * 1.2, { color: '#8ff0b4', color2: '#ffffff', n: 2, size: 0.7, speed: 0.8, life: 0.4, alpha: 0.55 }); }
    return sm(0, 0.1, t) * (1 - sm(end - 0.34, end, t)) * soft;
  });
  const { fx } = game; fx.ring(o.x, o.z, { rad: 2.6, color: '#a8ffc0', life: 0.4 }); say(game, o)('growl', { rate: big ? 0.9 : 1.2 });
}
function sanHit(game, o, hit, r, big, ally) {
  const { fx } = game, P = GOD_PAL.san, fX = Math.sin(r), fZ = Math.cos(r), x = o.x + fX * (hit.fwd || 0), z = o.z + fZ * (hit.fwd || 0), y = o.y;
  for (let c = -1; c <= 1; c++) fx.slash(x + fZ * c * 0.8 - fX * 0.7, y, z - fX * c * 0.8 - fZ * 0.7, r, { range: hit.rad * 0.8, angle: 150, tilt: -1.42 + c * 0.2, pitch: 0, life: 0.32, width: 0.38, height: 1.3, ...C3(P) });
  fx.ring(x, z, { rad: hit.rad, color: P.main, life: 0.42 }); fx.crack(x, z, { rad: hit.rad * 0.7, color: P.main, life: 1.4 });
  fx.dust(x, y, z, { n: 10, size: 0.8, speed: 4.4, ring: hit.rad * 0.3, life: 0.6 }); fx.shards(x, y + 0.2, z, { color: '#6b5a48', color2: '#c8ffd8', n: 11, speed: 7.5, size: 0.22, gravity: 16, life: 0.75 });
  fx.glints(o.x, y + 1, o.z, { color: '#a8ffc0', n: ally ? 16 : 8, rad: ally ? 3 : 0.8, life: 0.9, rise: 1.8 }); if (big) fx.pillar(x, z, { color: P.main, rad: 1.8, height: 9, life: 0.7 });
  const play = say(game, o); play('roar', { rate: big ? 0.85 : 1.05 }); play('boom'); shake(game, o, big ? 0.46 : 0.32, big ? 3.4 : 2.4);
}

// ------------------------------------------------------------------ 용왕: 물결을 앞세우고 길게 휩쓸고 지나간다
function yong(game, o, r, hits, big, soft = 1) {
  const { fx } = game, fX = Math.sin(r), fZ = Math.cos(r), H = hits[hits.length - 1], len = H.len, wid = H.wid, t0 = hits[0].t - 0.08, V0 = len / (H.t - t0 + 0.06), k = big ? 1.25 : 0.94, sx = o.x + fX * 0.7, sz = o.z + fZ * 0.7, y0 = yAt(sx, sz), end = 1.9, ph = Math.random() * 6;
  // 땅에서 솟아 물결 위를 달리다가, 끝에서 하늘로 돌아간다
  const path = (l, out) => { const d = Math.max(-2, Math.min(l, len)), up = Math.max(0, l - len * 0.78), side = Math.sin(l * 0.62 + ph) * 0.75 * k * sm(0, 4, l), x = sx + fX * (d - up * 0.28) + fZ * side, z = sz + fZ * (d - up * 0.28) - fX * side; return out.set(x, y0 + (l < 0 ? l * 1.1 : 0) + sm(0, 2.4, l) * 1.75 * k + Math.sin(l * 0.8 + ph) * 0.4 * k + up * up * 0.09 + up * 0.25, z); };
  const m = fx._take('god_yong', MAKE.yong);
  fx._add(m, end, (q) => { const t = q * end; layDragon(m, path, Math.max(0, t - t0 + 0.12) * V0 * 1.08, { k, t, a: soft * (1 - sm(end - 0.35, end, t)), end: len * 1.9 }); m.visible = t > t0 - 0.12; });
  const w = fx._take('god_wave', MAKE.wave), wl = H.t - t0 + 0.5; let drip = 0;
  fx._add(w, t0 + wl, (q, dt) => {
    const t = q * (t0 + wl) - t0, u = w.material.uniforms, d = Math.min(len - 0.6, 0.4 + Math.max(0, t) * V0), x = sx + fX * d, z = sz + fZ * d, fade = 1 - sm(wl - 0.42, wl, t); w.visible = t > 0;
    w.position.set(x, yAt(x, z) - 0.06, z); w.rotation.y = r; u.uT.value = t; u.uW.value = wid * 0.56; u.uH.value = (big ? 1.7 : 1.22) * sm(0, 0.16, t) * (0.25 + 0.75 * fade); u.uA.value = fade * soft;
    if (t > 0 && fade > 0.4 && (drip -= dt) <= 0) { drip = 0.05; const c = rnd(-0.5, 0.5) * wid; fx.splash(x + fZ * c + fX, z - fX * c + fZ, { size: big ? 1.3 : 0.95 }); }
  });
  fx.sigil(sx, sz, { rad: 2.4 * k, color: '#7adcff', life: 0.9 }); fx.ring(sx, sz, { rad: 3, color: '#7adcff', life: 0.5 }); say(game, o)('dragon', { rate: big ? 0.88 : 1 });
}
function yongHit(game, o, hit, i, last, r, big) {
  const { fx } = game, fX = Math.sin(r), fZ = Math.cos(r), d = hit.len * (last ? 0.86 : 0.24 + i * 0.22), x = o.x + fX * d, z = o.z + fZ * d, y = yAt(x, z);
  fx.ring(x, z, { rad: hit.wid * (last ? 0.95 : 0.6), color: '#7adcff', life: 0.4 }); fx.shards(x, y + 0.6, z, { color: '#8fe4ff', color2: '#ffffff', n: last ? 20 : 8, speed: last ? 9 : 6, size: 0.22, gravity: 13, life: 0.7, up: 1.3, opq: 0.7 });
  if (last) { fx.splash(x, z, { size: 2.6 }); fx.pillar(x, z, { color: '#8fe4ff', rad: 1.6, height: 8, life: 0.7 }); fx.puffs(x, y + 0.6, z, { color: '#bff0ff', color2: '#ffffff', n: 9, speed: 3.4, size: 1.2, life: 0.7, rad: hit.wid * 0.3, alpha: 0.6 }); }
  const play = say(game, o); play(last ? 'waveBig' : 'wave'); shake(game, o, last ? (big ? 0.42 : 0.28) : 0.08, last ? 2.4 : 0);
}

// ------------------------------------------------------------------ 시작
const srcOf = (game, ent) => ({ ent, isMe: ent.isMe, get x() { return ent.x; }, get y() { return ent.y; }, get z() { return ent.z; }, later: (t, fn) => game.ents.schedule(ent, t, fn) });
function summon(game, o, action, kind, r, gx, gz, soft) {
  const h = action.hits, big = !!action.big;
  if (kind === 'jang') jang(game, o, r, h.map((q) => q.t), big, soft);
  else if (kind === 'dong') dong(game, o, gx, gz, h, big, soft);
  else if (kind === 'san') san(game, o, r, action, soft);
  else if (kind === 'yong') yong(game, o, r, h, big, soft);
  else return false;
  return true;
}
export function startGod(game, ent, action, kind, r, gx, gz, pal, play) {
  const { fx, ents } = game, fX = Math.sin(r), fZ = Math.cos(r), o = srcOf(game, ent);
  if (action.big) { fx.pillar(ent.x, ent.z, { color: pal.main, rad: 1.2, height: 11, life: 0.9 }); fx.ring(ent.x, ent.z, { rad: 4.5, color: pal.main, life: 0.5, teeth: 26 }); play('bigGod'); if (ent.isMe) { game.cam.punch(2.4); game.hud.focusLines?.(0.35); } }
  if (summon(game, o, action, kind, r, gx, gz, 1)) { play(kind === 'dong' ? 'mbellRun' : 'mbell'); return true; }
  switch (kind) {
    case 'mansin': {      // 네 신이 차례로 내려온다
      const h = action.hits, P = 3.5, cx = ent.x + fX * P, cz = ent.z + fZ * P, O = { ent: null, isMe: ent.isMe, x: ent.x, y: ent.y, z: ent.z, later: (t, fn) => ents.later(t, fn) };
      jang(game, O, r, [h[0].t], true); ents.later(0.18, () => dong(game, O, cx, cz, [{ t: 0.4, rad: 6 }, { t: 0.62, rad: 6 }, { t: 0.9, rad: 6 }], true));
      ents.later(h[2].t - 0.46, () => san(game, { ...O, x: cx, z: cz }, r, { hits: [{ t: 0.46 }], move: { dist: 7, t1: 0.42 }, big: 1 }));
      ents.later(h[3].t - 0.62, () => fall(game, O, cx, cz, r, 0.62, h[3].rad)); fx.sigil(cx, cz, { rad: 7, color: '#ffb0e0', life: 1.6 }); FIVE.forEach((c, i) => ents.later(i * 0.07, () => { const a = r + (i / 5) * TAU, x = ent.x + Math.sin(a) * 2.6, z = ent.z + Math.cos(a) * 2.6; fx.pillar(x, z, { color: c, rad: 0.5, height: 9, life: 1.1 }); }));
      play('mbellRun'); play('buk'); return true;
    }
    case 'doll': fx.shards(ent.x, ent.y + 1.4, ent.z, { color: '#e8c878', color2: '#c89a4a', n: 12, speed: 3.4, size: 0.2, gravity: 4, life: 0.7 }); ents.schedule(ent, 0.2, () => fx.ring(ent.x, ent.z, { rad: 2.2, color: '#ffe0a0', life: 0.5 })); play('straw'); return true;
    case 'gut': FIVE.forEach((c, i) => ents.schedule(ent, 0.1 + i * 0.05, () => fx.spin(ent.x, ent.y, ent.z, { rad: 2 + i * 1.2, color: c, core: '#ffffff', life: 0.44, height: 0.5 + i * 0.12, flip: i % 2 === 1, width: 0.2 }))); play('janggu'); return true;
    case 'ring': ents.schedule(ent, 0.1, () => play('mbellRun')); return true;
    case 'silk': play('silk'); return true;
    case 'plant': ents.schedule(ent, 0.18, () => throwPole(game, ent, gx, gz, r)); play('silk'); return true;
    case 'reap': fx.ring(ent.x, ent.z, { rad: 3, color: pal.main, life: 0.34 }); play('silk'); return true;
    case 'draw': fx.sigil(ent.x, ent.z, { rad: 2, color: '#fff0c0', life: 0.9 }); play('mbell'); return true;
    case 'jakdu': { const m = fx._take('god_jakdu', MAKE.jakdu), x = ent.x, z = ent.z, y = yAt(x, z), end = action.hits[action.hits.length - 1].t + 0.35; fx._add(m, end, (k) => { const t = k * end; m.position.set(x, y - 1.3 * (1 - sm(0, 0.14, t)) - 1.5 * sm(end - 0.6, end - 0.38, t), z); m.rotation.y = r + 0.3; m.userData.tick(t); }); fx.sigil(x, z, { rad: 6, color: '#bfe4ff', life: 1.5 }); play('jakdu'); play('buk'); return true; }
    default:
  }
  if (ent.model.weaponKind === 'flag') { play(action.anim === 'bTwirl' ? 'silk' : 'swing'); return true; }
  // 방울과 부채의 기본 공격
  if (action.anim === 'mFan') play('gust'); else play(action.anim === 'mTurn' ? 'mbellRun' : 'mbell');
  return true;
}
// 하늘에서 내리꽂히는 용
function fall(game, o, cx, cz, r, tHit, rad) {
  const { fx } = game, y = yAt(cx, cz), k = 1.3, V0 = 26, end = tHit + 0.9, L = V0 * tHit, m = fx._take('god_yong', MAKE.yong);
  const path = (l, out) => { const q = L - l; if (q > 0) { const a = r + 2.4 - q * 0.16, w = Math.min(1, q / 9) * 6.5; return out.set(cx + Math.sin(a) * w, y + 0.4 + q * 0.62, cz + Math.cos(a) * w); } const s = -q, a = r + 2.4 + s * 0.42, w = Math.min(rad * 0.7, s * 0.8); return out.set(cx + Math.sin(a) * w, y + 0.9 + Math.sin(s * 0.7) * 0.3, cz + Math.cos(a) * w); };
  fx._add(m, end, (q) => { const t = q * end; layDragon(m, path, 1 + t * V0, { k, t, a: 1 - sm(end - 0.3, end, t) }); m.visible = true; }); say(game, o)('dragon', { rate: 0.85 });
}
// 손을 떠난 기가 날아가 꽂힌다(꽂힌 뒤는 stand.js 가 그린다)
function throwPole(game, ent, gx, gz, r) {
  const { fx, ents } = game, x0 = ent.x + Math.sin(r) * 0.5, z0 = ent.z + Math.cos(r) * 0.5, y0 = ent.y + 1.7, y1 = yAt(gx, gz) + 0.6, len = Math.hypot(gx - x0, gz - z0), n = 5;
  for (let i = 0; i < n; i++) ents.later(i * 0.036, () => { const k = i / n, up = Math.sin(k * Math.PI) * 1.2; fx.thrust(x0 + (gx - x0) * k, y0 + (y1 - y0) * k + up, z0 + (gz - z0) * k, r, { len: Math.max(1.4, len / n + 0.6), width: 0.3, color: FIVE[(i * 2) % 5], core: '#ffffff', life: 0.22, pitch: 0.25 }); });
}

// ------------------------------------------------------------------ 판정마다
export function hitGod(game, ent, action, kind, hit, i, r, gx, gz, pal, step) {
  const { fx } = game, x = ent.x, y = ent.y, z = ent.z, fX = Math.sin(r), fZ = Math.cos(r), last = i === action.hits.length - 1, big = !!action.big, play = say(game, ent);
  switch (kind) {
    case 'jang': jangHit(game, ent, hit, i, r, big); return true;
    case 'dong': dongHit(game, ent, hit, i, last, gx, gz, big); return true;
    case 'san': sanHit(game, ent, hit, r, big, action.healParty); return true;
    case 'yong': yongHit(game, ent, hit, i, last, r, big); return true;
    case 'mansin': {
      const cx = x + fX * (hit.fwd || 0), cz = z + fZ * (hit.fwd || 0);
      if (i === 0) jangHit(game, ent, hit, 0, r, true); else if (i === 1) dongHit(game, ent, hit, i, true, cx, cz, true); else if (i === 2) sanHit(game, ent, hit, r, true, 0);
      else {
        FIVE.forEach((c, k) => { const a = (k / 5) * TAU; fx.pillar(cx + Math.sin(a) * hit.rad * 0.6, cz + Math.cos(a) * hit.rad * 0.6, { color: c, rad: 0.9, height: 10, life: 1 }); fx.ring(cx, cz, { rad: hit.rad * (0.5 + k * 0.14), color: c, life: 0.4 + k * 0.08 }); });
        fx.splash(cx, cz, { size: 3 }); fx.crack(cx, cz, { rad: hit.rad * 0.8, color: '#7adcff', life: 2.2 }); fx.burst(cx, y + 0.8, cz, { rad: 2.1, color: '#bfeaff', smoke: false }); fx.shards(cx, y + 0.6, cz, { color: '#8fe4ff', color2: '#ffffff', n: 26, speed: 11, size: 0.28, gravity: 14, life: 0.9 });
        play('waveBig'); play('boom'); play('buk'); shake(game, ent, 0.6, 5);
      }
      return true;
    }
    case 'ring': FIVE.slice(2, 5).forEach((c, k) => fx.ring(x, z, { rad: hit.rad * (1 - k * 0.22), color: k ? c : pal.main, life: 0.46 + k * 0.06, teeth: 30 })); fx.ringBB(x, y + 1.4, z, { color: pal.main, size: 3.2, life: 0.32 }); fx.glints(x, y + 1.2, z, { color: '#fff0b0', n: 12, rad: 2, life: 0.7, rise: 1 }); return true;
    case 'silk': {      // 다섯 폭 비단이 소용돌이친다
      const pull = hit.kb < 0; FIVE.forEach((c, k) => fx.spin(x, y, z, { rad: hit.rad * (0.62 + k * 0.09), color: c, core: '#ffffff', life: 0.36 + k * 0.03, yaw: r + k * 0.55 + i * 1.7, flip: i % 2 === 1, tilt: (k - 2) * 0.09, height: 0.6 + k * 0.26, width: 0.2, follow: ent.model ? ent : null }));
      fx.ring(x, z, { rad: hit.rad, color: pal.main, life: 0.36 }); fx.dust(x, y, z, { n: 6, size: 0.6, speed: pull ? -2.6 : 4, ring: hit.rad * 0.5 });
      if (pull) for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + i; fx.speedLines(x + Math.sin(a) * hit.rad * 0.9, y, z + Math.cos(a) * hit.rad * 0.9, -Math.sin(a), -Math.cos(a), { n: 1, color: FIVE[k % 5], speed: 13, rad: 0.3, life: 0.28 }); } else fx.shards(x, y + 1, z, { color: '#ffc24a', color2: '#ff6a5a', n: 14, speed: 7, size: 0.22, gravity: 5, life: 0.6 });
      play(last ? 'swingBig' : 'silk'); if (last) shake(game, ent, 0.18, 1.6); return true;
    }
    case 'plant': fx.ring(gx, gz, { rad: hit.rad, color: pal.main, life: 0.4 }); fx.crack(gx, gz, { rad: 1.5, color: pal.main, life: 1.3 }); fx.dust(gx, yAt(gx, gz), gz, { n: 7, size: 0.6, speed: 3.2, life: 0.5 }); play('pole'); shake(game, ent, 0.12); return true;
    case 'reap': FIVE.forEach((c, k) => fx.spin(x, y, z, { rad: hit.rad * (0.7 + k * 0.07), color: c, life: 0.32, yaw: r + k, tilt: (k - 2) * 0.12, height: 0.8 + k * 0.16, width: 0.2 })); fx.ring(x, z, { rad: hit.rad, color: pal.main, life: 0.36 }); play('swingBig'); shake(game, ent, 0.14, 1.2); return true;
    case 'jakdu':
      if (!last) { fx.spin(x, y, z, { rad: hit.rad, color: '#bfe4ff', core: '#ffffff', edge: '#3a7af0', life: 0.3, yaw: r + i * 1.4, flip: i % 2 === 1, tilt: (i % 2 ? 0.12 : -0.12), height: 1.7, width: 0.34 }); fx.spin(x, y, z, { rad: hit.rad * 0.74, color: FIVE[i % 5], life: 0.34, yaw: r + 2 + i, flip: i % 2 === 0, height: 2.3, width: 0.2 }); for (let k = 0; k < 3; k++) { const a = rnd(0, TAU), d = rnd(2, hit.rad * 0.9); fx.line(x + Math.sin(a) * d, y + rnd(0.6, 1.8), z + Math.cos(a) * d, { color: k ? '#bfe4ff' : '#ffffff', len: rnd(2, 3.4), width: 0.08, ang: rnd(0, 3.1), life: 0.16 }); } play('godBlade', { rate: 1.3 + i * 0.05, gain: 0.7 }); shake(game, ent, 0.07); return true; }
      fx.crack(x, z, { rad: hit.rad * 0.8, color: '#9fd0ff', life: 2 }); FIVE.forEach((c, k) => fx.ring(x, z, { rad: hit.rad * (0.55 + k * 0.12), color: c, life: 0.4 + k * 0.06 })); fx.dust(x, y, z, { n: 14, size: 0.9, speed: 5.4, ring: 1.6, life: 0.7 }); fx.shards(x, y + 0.4, z, { color: '#bfe4ff', color2: '#ffffff', n: 24, speed: 10, size: 0.28, gravity: 14, life: 0.8 });
      for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; fx.thrust(x + Math.sin(a) * 1.2, y + 0.3, z + Math.cos(a) * 1.2, a, { len: hit.rad * 0.9, width: 0.44, color: '#bfe4ff', core: '#ffffff', edge: '#3a7af0', life: 0.34, pitch: -0.12 }); }
      play('boom'); play('buk'); play('godBlade', { rate: 0.8 }); shake(game, ent, 0.52, 4); return true;
    default:
  }
  if (hit.shape === 'proj') { const w = action.anim === 'mFan' || hit.pierce; fx.ringDir(x + fX * 0.9, y + 1.3, z + fZ * 0.9, r, { color: pal.main, rad: w ? 1.1 : 0.7, life: 0.22 }); return false; }
  if (hit.shape === 'arc') { const flip = i % 2 === 1 || step % 2 === 1; fx.slash(x, y, z, r, { range: hit.range * 0.9, angle: hit.angle + 16, flip, tilt: flip ? 0.22 : -0.22, life: 0.26, width: 0.4, color: '#ffc24a', core: '#ffffff', edge: '#e8402a' }); fx.slash(x, y, z, r, { range: hit.range * 0.66, angle: hit.angle, flip, tilt: flip ? 0.3 : -0.3, life: 0.3, width: 0.22, height: 1.3, color: FIVE[(step * 2 + 3) % 5], core: '#ffffff' }); fx.dust(x + fX * 2, y, z + fZ * 2, { n: 3, size: 0.5, speed: 2.4 }); return true; }
  if (hit.shape === 'circle' && action.basic) { for (const k of [0, 1]) fx.spin(x, y, z, { rad: hit.rad * (1 - k * 0.22), color: k ? FIVE[3] : '#ffc24a', core: '#ffffff', edge: k ? null : '#e8402a', life: 0.3, yaw: r + i * 1.5 + k, tilt: i ? 0.1 : -0.1, height: 0.9 + k * 0.5, width: k ? 0.2 : 0.34, follow: ent }); play(last ? 'swingBig' : 'silk'); return true; }
  return false;
}

// 굿판에서 신이 한 번 더 온다
export function echoGod(game, m) {
  const action = resolveAction('mudang', m.k, 1, m.v), kind = action?.fx?.kind; if (!kind) return;
  const mine = m.id === game.ents.me?.id, back = action.aim === 'ground' ? 8 : 0, gx = m.x, gz = m.z, o = { ent: null, isMe: false, mine, x: m.x - Math.sin(m.r) * back, z: m.z - Math.cos(m.r) * back, later: (t, fn) => game.ents.later(t, fn) }; o.y = yAt(o.x, o.z);
  const { fx, ents } = game; fx.pillar(m.x, m.z, { color: GOD_PAL[kind]?.main || '#ff9ad0', rad: 1.3, height: 8, life: 0.6 }); summon(game, o, action, kind, m.r, gx, gz, 0.72);
  action.hits.forEach((h, i) => ents.later(Math.max(0, h.t - (h.shape === 'arc' ? 0.075 : 0)), () => hitGod(game, o, action, kind, h, i, m.r, gx, gz, GOD_PAL[kind], 0))); say(game, o)('mbell');
}
