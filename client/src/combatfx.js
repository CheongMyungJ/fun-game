// 전투 동작의 시각·청각 연출을 예약한다. (판정은 서버가 한다)
import * as THREE from 'three';
import { HUE } from './hue.js';
import { Builder, makeToon } from './models/util.js';
import { MONSTERS } from '@shared/monsters.js';
import { CLASSES, kitOf } from '@shared/classes.js';
import { state } from './state.js';
import { WAKES } from '@shared/forging.js';
import { anvilOpen } from './ui/anvil.js';
import { throwAnchor, whirl, dropRock, rockHit } from './reedfx.js';
import { groundAt } from './engine/terrain.js';
import { diveKind, skyDive, shadeDive, starDive, undive, playGrow, capFall } from './mirifx.js';
import { start2, hit2, lead2, storeBurst, SECOND_WEAPONS, PAL2, SKILL_PAL2 } from './secondfx.js';
import { startGod, hitGod, echoGod, tickGods, GOD_SKILL_PAL } from './gods/godfx.js';
import { strike, feel, critPop, launch, predictArea, predictShot, takePredicted, noteServed, learnDamage, powerFromKey, stopOf, matOf, buzz, aimHeight, cutsNow, isMelee, HIT_SOUND } from './impact.js';

// 직업별 기본 색(심·몸·가장자리)과 기술별 색
const PAL = {
  swordsman: { main: '#9ad6ff', core: '#ffffff', edge: '#2f6bff' },
  archer: { main: '#c9ff7a', core: '#ffffff', edge: '#0f9a52' },
  mage: { main: '#bfeaff', core: '#ffffff', edge: '#49a8ff' },
  assassin: { main: '#d9b8ff', core: '#ffffff', edge: '#8a3df0' },
  mudang: { main: '#ff9ad0', core: '#ffffff', edge: '#d6368f' },
};
// 부적으로 맞은 자리의 색. 내가 쓴 무늬에 따라 바뀐다(talfx.js)
export const TAL_PAL = { main: '#ffd27a', core: '#ffffff', edge: '#ff7a3c' };
const SKILL_PAL = {
  fx_r_dok: { main: '#7adcff', core: '#ffffff', edge: '#2a7aff' }, fx_r_fox: { main: '#ff8ed0', core: '#fff0f8', edge: '#d83a92' }, fx_r_heuk: { main: '#9a5aff', core: '#f0e0ff', edge: '#3a10a0' }, fx_r_gang: { main: '#ff8a2a', core: '#fff0b0', edge: '#e02a0a' },
  fx_r_geo: { main: '#5affdc', core: '#ffffff', edge: '#1a9a90' }, fx_r_jang: { main: '#dcecff', core: '#ffffff', edge: '#8ab4e8' }, fx_r_dong: { main: '#a8dcff', core: '#ffffff', edge: '#4a94e8' }, fx_r_tig: { main: '#ffc23a', core: '#fffbe0', edge: '#ff7a1c' },
  fx_r_dak: { main: '#ffd76a', core: '#ffffff', edge: '#ff5a3c' }, fx_r_sam: { main: '#ff9a34', core: '#fff0a8', edge: '#e0361c' }, fx_r_eod: { main: '#6f80ff', core: '#f0f4ff', edge: '#1c1878' },
  fx_tal: TAL_PAL, fm_pounce: { main: '#ffb45a', core: '#fff3d8', edge: '#e8541a' }, fm_rend: { main: '#ff8a3c', core: '#fff0d0', edge: '#d8321a' }, fm_roar: { main: '#ffd06a', core: '#ffffff', edge: '#ff8a1e' },
  sw_roar: { main: '#ffd76a', core: '#ffffff', edge: '#ff8a1e' },
  sw_tiger: { main: '#ff9a2a', core: '#fff1c8', edge: '#f0321a' },
  ar_snipe: { main: '#fff7a8', core: '#ffffff', edge: '#ffb300' },
  mg_fire: { main: '#ff7a1e', core: '#ffe66a', edge: '#d92a0a' },
  mg_frost: { main: '#9fe8ff', core: '#ffffff', edge: '#3a9ae8' },
  mg_blink: { main: '#c9b8ff', core: '#ffffff', edge: '#7a4de0' },
  mg_thunder: { main: '#ffe94a', core: '#ffffff', edge: '#ffa800' },
  as_stealth: { main: '#9a86c8', core: '#e6dcff', edge: '#4a3a78' },
  as_storm: { main: '#ff7f9c', core: '#ffe1e8', edge: '#d81e4a' },
  sw_parry: { main: '#ffe08a', core: '#ffffff', edge: '#ff9a1e' }, sw_swords: { main: '#bfe8ff', core: '#ffffff', edge: '#3a86ff' },
  ar_trap: { main: '#ffe07a', core: '#ffffff', edge: '#c88a1a' }, ar_hawk: { main: '#ffd890', core: '#ffffff', edge: '#b86a1e' },
  mg_well: { main: '#8fb8ff', core: '#ffffff', edge: '#3a5ae0' }, mg_ward: { main: '#ffe6a0', core: '#ffffff', edge: '#e0a02a' },
  as_decoy: { main: '#b89aff', core: '#ffffff', edge: '#5a2ab8' }, as_exec: { main: '#ff6a8a', core: '#ffe6ec', edge: '#c0103a' },
  sw_ult: { main: '#a8dcff', core: '#ffffff', edge: '#3a86ff' },
  ar_ult: { main: '#fff0a0', core: '#ffffff', edge: '#ffb02a' },
  mg_ult: { main: '#d0b8ff', core: '#ffffff', edge: '#7a4dff' },
  as_ult: { main: '#e6dcff', core: '#ffffff', edge: '#8a5aff' },
  fx_thunder: { main: '#ffe94a' }, fx_echo: { main: '#a8f0ff' }, fx_gale: { main: '#b8ffd8' }, fx_thorn: { main: '#c8ff8a' }, fx_burst: { main: '#ff9a5a' }, fx_foxfire: { main: '#7ad8ff' },
  fx_parry: { main: '#ffe08a', core: '#ffffff' }, fx_orb: { main: '#bfe8ff', core: '#ffffff' }, fx_trap: { main: '#ffe07a' }, fx_peck: { main: '#ffd890' }, fx_well: { main: '#8fb8ff' }, fx_decoy: { main: '#b89aff' },
};
Object.assign(SKILL_PAL, SKILL_PAL2, GOD_SKILL_PAL);
const BEAST_PAL = { main: '#ffb060', core: '#fff3d8', edge: '#e8541a' };
const FINISH = { main: '#ffb49a', core: '#fff6ee', edge: '#ff3b2a' };      // 검객 연속기의 마지막 내려베기
const CUTTABLE = '#2fa8ff';      // 도중에 끊을 수 있는 큰 기술의 예고 색
const MON = { main: '#ff9a7a', core: '#fff0e0', edge: '#e0301a' };
const rnd = (a, b) => a + Math.random() * (b - a);
const _d2 = [0, 0];

// 부채꼴로 퍼지는 탄의 방향들 (서버와 같은 공식)
export function fanYaws(r, n = 1, spreadDeg = 0) {
  if (n <= 1) return [r];
  const out = [];
  if (spreadDeg >= 360) { for (let k = 0; k < n; k++) out.push(r + (k * Math.PI * 2) / n); return out; }
  const step = ((spreadDeg * Math.PI) / 180) / (n - 1);
  for (let k = 0; k < n; k++) out.push(r + (k - (n - 1) / 2) * step);
  return out;
}

const SECOND_FX = { start: start2, hit: hit2, lead: lead2 }, GOD_FX = { start: startGod, hit: hitGod, lead: (w, hit) => (hit.shape === 'arc' ? 0.075 : hit.shape === 'circle' ? 0.04 : 0) };
// 플레이어 동작 연출. d: 지면 조준 거리
export function playAction(game, ent, cls, action, r, d) {
  const { fx, ents, sfx, cam } = game;
  ent.r = ent.tr = r;
  ent.model.play(action.anim, action.dur);
  const id = action.id, basic = !!action.basic, step = action.step || 0;
  const weapon = cls.weapon, two = SECOND_WEAPONS.has(weapon);
  const own = weapon === 'bell' || weapon === 'flag' ? GOD_FX : two ? SECOND_FX : null;      // 연출을 따로 맡은 무기
  const pal = SKILL_PAL[id] || (weapon === 'claw' ? BEAST_PAL : 0) || (weapon === 'sword' && basic && action.anim === 'slashDown' ? FINISH : (two ? PAL2 : PAL)[cls.id]) || PAL.swordsman;
  const kind = action.fx?.kind || (weapon === 'bow' ? 'arrow' : weapon === 'staff' ? 'bolt' : 'melee');
  const mine = !!ent.isMe;
  const near = mine || (ents.me && Math.hypot(ent.x - ents.me.x, ent.z - ents.me.z) < 34);
  const fX = Math.sin(r), fZ = Math.cos(r), claw = weapon === 'claw';
  const melee = weapon === 'sword' || weapon === 'dagger' || two;
  const play = (n) => { if (near) sfx.play(n); };
  const tok = mine ? game.player.action : null;       // 구르기로 끊긴 동작은 미리 맞춰 보지 않는다
  if (tok) tok.at = ents.clock;
  if (action.ult) playUltStart(game, ent, action, pal, near);

  // 무기 궤적
  if (melee && action.hits.length) ents.armTrail(ent, action.dur * 0.9, pal.main, pal.core, pal.edge);

  // 지면 조준 기술: 떨어질 자리 표시
  let gx = null, gz = null;
  if (action.aim === 'ground') {
    const dd = d ?? action.aimDefault ?? 8;
    gx = ent.x + fX * dd; gz = ent.z + fZ * dd;
    const first = action.hits[0] || { t: 0.28, rad: action.art?.rad || 2 }, last = action.hits[action.hits.length - 1] || first;
    fx.telegraph({ shape: 'circle', rad: first.rad }, gx, gz, 0, first.t, pal.main, 0.5);
    if (kind === 'rain') {
      // 하늘로 쏘아 올린 화살
      ents.schedule(ent, 0.22, () => { fx.thrust(ent.x + fX * 0.4, ent.y + 1.7, ent.z + fZ * 0.4, r, { len: 11, width: 0.5, color: pal.main, life: 0.26, pitch: -1.25 }); fx.glints(ent.x + fX * 0.4, ent.y + 1.9, ent.z + fZ * 0.4, { color: pal.main, n: 4, rad: 0.3, life: 0.4, rise: 4 }); });
      ents.schedule(ent, Math.max(0, first.t - 0.2), () => fx.rain(gx, gz, first.rad, last.t - first.t + 0.3, pal.main));
    } else if (kind === 'thunder') {
      fx.sigil(gx, gz, { rad: first.rad, color: pal.main, life: last.t + 0.35 });
    }
  }

  // ---- 시작할 때의 연출
  if (action.swap !== undefined) playSwap(game, ent, action, pal, near);
  if (own?.start(game, ent, action, kind, r, gx, gz, pal, play)) { /* 둘째 무기는 secondfx.js, 무당은 gods/godfx.js 가 맡는다 */ } else if (action.art) playArtStart(game, ent, action, kind, r, gx, gz, pal, play);
  else if (kind === 'blink') {
    const sx = ent.x, sy = ent.y, sz = ent.z;
    fx.smoke(sx, sy, sz, { color: pal.main, n: 6, life: 0.45, size: 0.7 });
    fx.ring(sx, sz, { rad: 2, color: pal.main, life: 0.3 });
    play('blink');
    ents.schedule(ent, (action.move?.t1 || 0.1) + 0.03, () => {
      const len = Math.hypot(ent.x - sx, ent.z - sz);
      if (len > 0.5) fx.thrust(sx, sy + 1.1, sz, Math.atan2(ent.x - sx, ent.z - sz), { len: len + 0.6, width: 0.9, color: pal.main, life: 0.24 });
      fx.glints(ent.x, ent.y + 1, ent.z, { color: pal.main, n: 8, rad: 0.9, life: 0.5, rise: 1.6 });
      fx.flash(ent.x, ent.y + 1.1, ent.z, { color: pal.main, size: 2.6, life: 0.2 });
    });
  } else if (kind === 'smoke') {
    fx.smoke(ent.x, ent.y, ent.z, { color: pal.main, n: 12, life: 0.8 });
    fx.ring(ent.x, ent.z, { rad: 2.4, color: pal.main, life: 0.34, teeth: 14 });
    fx.aura(ent.x, ent.y, ent.z, { color: pal.main, dur: 0.35, rate: 30, glint: false });
    play('stealth');
  } else if (kind === 'frost') {
    fx.sigil(ent.x, ent.z, { rad: action.hits[0].rad, color: pal.main, life: action.hits[0].t + 0.9 });
    play('cast');
  } else if (action.fx?.charge) {
    const t = action.hits[0].t;
    fx.charge(ent.x + fX * 0.55, ent.y + 1.35, ent.z + fZ * 0.55, t, { color: pal.main, rad: 2.3 });
    fx.sigil(ent.x, ent.z, { rad: 1.7, color: pal.main, life: t + 0.25 });
    play('charge');
  } else if (claw) {
    play(kind === 'shock' ? 'snort' : kind === 'slam' ? 'dash' : action.anim === 'fmBite' ? 'chomp' : 'claw');
    if (kind === 'shock') fx.charge(ent.x + fX * 0.8, ent.y + 1, ent.z + fZ * 0.8, action.hits[0].t, { color: pal.main, rad: 2.6 });
  } else if (melee) {
    play(action.move && action.move.dist > 3 ? 'dash' : weapon === 'dagger' && (action.anim === 'stabR' || action.anim === 'stabL') ? 'stab'
      : action.anim === 'slashDown' || action.anim === 'crossSlash' || kind === 'smash' ? 'swingBig' : 'swing');
  } else play(weapon === 'bow' ? 'bow' : 'cast');
  if (action.buff) fx.aura(ent.x, ent.y, ent.z, { color: pal.main, dur: 0.9 });

  // 돌진·도약: 박차는 먼지와 속도선
  const mv = action.move;
  if (mv && !mv.blink && Math.abs(mv.dist) > 3) {
    const sgn = Math.sign(mv.dist);
    ents.schedule(ent, mv.t0, () => {
      _d2[0] = -fX * sgn * 1.6; _d2[1] = -fZ * sgn * 1.6;
      fx.dust(ent.x, ent.y, ent.z, { n: 6, size: 0.6, speed: 2.4, dir: _d2 });
      fx.speedLines(ent.x + fX * sgn * 1.2, ent.y, ent.z + fZ * sgn * 1.2, fX * sgn, fZ * sgn, { n: 10, color: pal.core, speed: 18, rad: 0.9, life: 0.22 });
    });
    ents.schedule(ent, (mv.t0 + mv.t1) / 2, () => fx.speedLines(ent.x + fX * sgn, ent.y, ent.z + fZ * sgn, fX * sgn, fZ * sgn, { n: 7, color: pal.main, speed: 16, rad: 0.8, life: 0.2 }));
    if (kind === 'smash') ents.schedule(ent, mv.t0 + 0.02, () => fx.ring(ent.x, ent.z, { rad: 2.2, color: '#f6efdf', core: '#ffffff', life: 0.3, teeth: 12 }));
  }

  // ---- 판정 시각의 연출
  action.hits.forEach((hit, i) => {
    // 내 공격은 서버 답을 기다리지 않고 닿는 순간 바로 반응한다
    if (mine && hit.shape !== 'proj') ents.schedule(ent, hit.t, () => predictArea(game, ent, action, hit, i, r, gx, gz, pal, tok));
    // 베기 궤적은 칼이 지나가는 순간에 맞춰 판정보다 조금 먼저 그린다
    ents.schedule(ent, own ? Math.max(0, hit.t - (own.lead(weapon, hit))) : hit.shape === 'arc' ? Math.max(0, hit.t - (weapon === 'dagger' ? 0.04 : 0.075)) : hit.t, () => {
      if (own?.hit(game, ent, action, kind, hit, i, r, gx, gz, pal, step)) return;
      const x = ent.x, y = ent.y, z = ent.z;
      if (hit.shape === 'arc') {
        const flip = (step + i) % 2 === 1;
        const R = hit.range * 0.8;
        if (claw) clawArc(fx, ent, action, r, R, i, flip, pal, play);
        else if (weapon === 'dagger') {
          if (kind === 'flurry') {
            const last = i === action.hits.length - 1;
            if (last) {
              fx.slash(x, y, z, r, { range: R * 1.1, angle: 150, tilt: 0.8, flip: false, life: 0.22, width: 0.5, color: pal.main, core: pal.core, edge: pal.edge });
              fx.slash(x, y, z, r, { range: R * 1.1, angle: 150, tilt: -0.8, flip: true, life: 0.22, width: 0.5, color: pal.main, core: pal.core, edge: pal.edge });
              fx.flash(x + fX * 1.7, y + 1.15, z + fZ * 1.7, { color: pal.main, size: 2.6, life: 0.18 });
              play('swingBig');
            } else {
              fx.slash(x, y, z, r, { range: R * rnd(0.9, 1.1), angle: 120, tilt: (i % 2 ? 1 : -1) * rnd(0.5, 1.15), flip, life: 0.15, width: 0.36, color: pal.main, core: pal.core, edge: pal.edge, height: rnd(0.9, 1.3) });
              play('stab');
            }
            // 눈에 안 보이는 칼금들
            for (let c = 0; c < (last ? 3 : 2); c++) {
              fx.line(x + fX * rnd(1.2, 2.2) + rnd(-0.5, 0.5), y + rnd(0.7, 1.7), z + fZ * rnd(1.2, 2.2) + rnd(-0.5, 0.5), { color: c % 2 ? pal.main : pal.core, len: rnd(1.8, 3), width: 0.07, ang: rnd(0, 3.14), life: 0.14, delay: c * 0.03 });
            }
          } else if (action.anim === 'crossSlash') {
            fx.slash(x, y, z, r, { range: R * 1.05, angle: hit.angle + 20, tilt: 0.72, flip: false, life: 0.2, width: 0.46, color: pal.main, core: pal.core, edge: pal.edge });
            fx.slash(x, y, z, r, { range: R * 1.05, angle: hit.angle + 20, tilt: -0.72, flip: true, life: 0.2, width: 0.46, color: pal.main, core: pal.core, edge: pal.edge });
          } else {
            // 찌르기: 손에서 뻗는 짧은 창날 + 좁은 초승달
            const side = flip ? 0.22 : -0.22;
            fx.thrust(x + fX * 0.5 + fZ * side, y + 1.15, z + fZ * 0.5 - fX * side, r, { len: hit.range + 0.2, width: 0.36, color: pal.main, core: pal.core, edge: pal.edge, life: 0.15 });
            fx.slash(x, y, z, r, { range: R, angle: 80, tilt: flip ? 0.5 : -0.5, flip, life: 0.14, width: 0.3, color: pal.main, core: pal.core, edge: pal.edge, height: 1.15 });
          }
        } else if (action.anim === 'slashDown') {
          // 내려베기: 세로로 선 큰 초승달 + 땅을 치는 먼지
          fx.slash(x + fX * 0.5, y, z + fZ * 0.5, r, { range: 2.3, angle: 170, tilt: -1.42, pitch: 0, flip: false, life: 0.24, width: 0.6, color: pal.main, core: pal.core, edge: pal.edge, height: 1.25 });
          ents.schedule(ent, 0.11, () => {
            const cx = ent.x + fX * 2, cz = ent.z + fZ * 2;
            fx.dust(cx, ent.y, cz, { n: 5, size: 0.5, speed: 2.2 });
            fx.ring(cx, cz, { rad: 1.7, color: pal.main, life: 0.28, teeth: 12 });
          });
        } else {
          const a = near && aimHeight(ents, ent, r, hit.range);
          fx.slash(x, y, z, r, { range: R, angle: hit.angle + 10, flip, tilt: flip ? 0.3 : -0.3, pitch: a ? -Math.atan2(a.y - 1, a.d) : -0.22, life: 0.2, width: 0.52, color: pal.main, core: pal.core, edge: pal.edge, height: 1.0 });
        }
      } else if (hit.shape === 'rect') {
        // 돌진: 지나온 길을 가르는 긴 창날 + 끝의 큰 초승달
        const back = hit.back || 0;
        fx.thrust(x - fX * back, y + 1.1, z - fZ * back, r, { len: back + hit.len, width: weapon === 'dagger' ? 0.7 : 0.95, color: pal.main, core: pal.core, edge: pal.edge, life: 0.28 });
        fx.slash(x, y, z, r, { range: Math.max(3, hit.wid * 1.1), angle: 150, flip: weapon === 'dagger', tilt: weapon === 'dagger' ? 0.5 : -0.2, life: 0.24, width: 0.55, color: pal.main, core: pal.core, edge: pal.edge });
        for (let s = 1; s <= 3; s++) {
          const px = x - fX * back * (s / 4), pz = z - fZ * back * (s / 4);
          if (weapon === 'dagger') fx.puffs(px, y + 0.9, pz, { color: pal.edge, color2: pal.main, n: 2, speed: 0.6, size: 0.6, life: 0.4, alpha: 0.7 });
          else fx.dust(px, y, pz, { n: 2, size: 0.45, speed: 1.2 });
        }
      } else if (hit.shape === 'circle') {
        const cx = gx ?? x + fX * (hit.fwd || 0), cz = gz ?? z + fZ * (hit.fwd || 0);
        const cy = gx != null ? Math.max(groundAt(cx, cz), 0) : y;      // 먼 곳을 겨눈 기술은 그 자리의 땅 높이
        if (kind === 'thunder') {
          fx.lightning(cx, cz, { color: pal.main, rad: hit.rad });
          if (i === action.hits.length - 1) fx.crack(cx, cz, { rad: hit.rad * 0.8, color: pal.main, life: 1.4 });
          if (near) { sfx.play('thunder'); cam.addShake(mine ? 0.3 : 0.12); }
        } else if (kind === 'rain') {      // 화살 줄기는 따로 그린다. 여기서는 판정마다 바닥이 울린다
          fx.ring(cx, cz, { rad: hit.rad, color: pal.main, core: pal.core, life: 0.3, width: 0.6, from: 0.55 });
          fx.dust(cx, cy, cz, { n: 4, size: 0.5, speed: 2.4, ring: hit.rad * 0.45, life: 0.45 });
          if (near) sfx.play('thok');
        } else if (kind === 'spin') {
          const storm = id === 'as_storm' || id === 'as_ult';
          fx.spin(x, y, z, { rad: hit.rad, color: pal.main, core: pal.core, edge: pal.edge, yaw: r + i * 1.3, flip: i % 2 === 1, tilt: (i % 2 ? 0.14 : -0.14), life: storm ? 0.24 : 0.3, follow: storm ? ent : null });
          fx.dust(x, y, z, { n: 6, size: 0.5, speed: 3, ring: hit.rad * 0.45 });
          if (storm) fx.shards(x, y + 1, z, { color: pal.main, n: 6, speed: 5, size: 0.2, gravity: 4, life: 0.5, opq: 0.5 });
          if (near) sfx.play(i ? 'swingBig' : 'swing');
        } else if (kind === 'frost') {
          fx.spikes(cx, cz, { rad: hit.rad * 0.92, height: 3.6, life: 1.4 });
          fx.ring(cx, cz, { rad: hit.rad, color: pal.main, life: 0.45 });
          fx.shards(cx, cy + 0.5, cz, { color: pal.main, n: 16, speed: 8, size: 0.26, gravity: 12, life: 0.75 });
          fx.glints(cx, cy + 1, cz, { color: '#ffffff', n: 10, rad: hit.rad * 0.7, life: 0.9, rise: 0.8 });
          fx.puffs(cx, cy + 0.3, cz, { color: '#bfeaff', color2: '#ffffff', n: 8, speed: hit.rad * 0.9, size: 0.9, life: 0.6, rad: hit.rad * 0.3, up: 0.5, opq: 0.7, alpha: 0.7 });
          if (near) { sfx.play('frost'); cam.addShake(mine ? 0.14 : 0.06); }
        } else if (kind === 'smash') {
          // 범의 일격: 세 줄 발톱 + 갈라지는 땅
          if (id !== 'sw_ult') for (let c = -1; c <= 1; c++) {
            fx.slash(x + fZ * c * 0.8 - fX * 0.6, y, z - fX * c * 0.8 - fZ * 0.6, r, { range: 4, angle: 150, tilt: -1.4 + c * 0.2, pitch: 0, life: 0.3, width: 0.5, color: pal.main, core: pal.core, edge: pal.edge, height: 1.2 });
          }
          if (id === 'sw_ult') tigerClaws(fx, cx, cy, cz, r + i * 0.7, hit.rad, pal, i === action.hits.length - 1);
          fx.crack(cx, cz, { rad: hit.rad * 0.95, color: pal.main, life: 1.9 });
          fx.ring(cx, cz, { rad: hit.rad, color: pal.main, life: 0.45 });
          fx.ring(cx, cz, { rad: hit.rad * 0.6, color: pal.core, life: 0.32, teeth: 12 });
          fx.burst(cx, cy + 0.6, cz, { rad: hit.rad * 0.32, color: pal.main, smoke: false });
          fx.dust(cx, cy, cz, { n: 10, size: 0.9, speed: 4.5, ring: hit.rad * 0.35, life: 0.7 });
          fx.shards(cx, cy + 0.2, cz, { color: '#6b5a48', color2: '#a89880', n: 12, speed: 8, size: 0.24, gravity: 18, life: 0.8 });
          fx.sparks(cx, cy + 0.4, cz, { color: pal.main, n: 14, speed: 10, life: 0.45 });
          if (near) { sfx.play('boom'); cam.addShake(mine ? 0.5 : 0.18); if (mine) { cam.punch(3.5); cam.kick(0, 0, 0, -0.12); } }
        } else if (kind === 'slam') {      // 범이 덮쳐 누른다
          for (let c = -1; c <= 1; c++) fx.slash(x + fZ * c * 0.7 + fX * 0.3, y, z - fX * c * 0.7 + fZ * 0.3, r, { range: 2.9, angle: 150, tilt: -1.42 + c * 0.16, pitch: 0, life: 0.28, width: 0.36, color: pal.main, core: pal.core, edge: pal.edge, height: 1.1 });
          fx.crack(cx, cz, { rad: hit.rad * 0.75, color: pal.main, life: 1.3 }); fx.ring(cx, cz, { rad: hit.rad, color: pal.main, life: 0.36 });
          fx.dust(cx, cy, cz, { n: 9, size: 0.8, speed: 4, ring: hit.rad * 0.3, life: 0.6 }); fx.shards(cx, cy + 0.2, cz, { color: '#6b5a48', color2: '#a89880', n: 9, speed: 6.5, size: 0.2, gravity: 18, life: 0.7 });
          if (near) { sfx.play('thud'); cam.addShake(mine ? 0.32 : 0.12); if (mine) cam.kick(0, 0, 0, -0.1); }
        } else if (kind === 'shock') {
          fx.ring(cx, cz, { rad: hit.rad, color: pal.main, life: 0.42 });
          fx.ring(cx, cz, { rad: hit.rad * 0.62, color: pal.core, life: 0.32, teeth: 14 });
          fx.flash(x, y + 1.3, z, { color: pal.main, size: 3, life: 0.22 });
          fx.dust(x, y, z, { n: 8, size: 0.6, speed: 4, ring: 0.8 });
          if (near) { sfx.play('roar'); cam.addShake(mine ? 0.22 : 0.09); if (mine) cam.punch(2); }
        } else if (kind === 'blink') {
          fx.ring(cx, cz, { rad: hit.rad, color: pal.main, life: 0.34 });
          fx.sparks(cx, cy + 0.8, cz, { color: pal.main, n: 8, speed: 6, gravity: 2 });
        } else fx.ring(cx, cz, { rad: hit.rad, color: pal.main });
      } else if (hit.shape === 'proj') {
        const pk = kind === 'fireball' ? 'fireball' : weapon === 'bow' ? 'arrow' : two ? 'crescent' : 'bolt';
        const big = !!action.fx?.big;
        for (const yaw of fanYaws(r, hit.n || 1, hit.spread || 0)) {
          fx.projectile({ x: x + Math.sin(yaw) * 0.7, y: y + 1.25, z: z + Math.cos(yaw) * 0.7, yaw, speed: hit.speed, range: hit.range, rad: hit.rad, kind: pk, color: pal.main, core: pal.core, edge: pal.edge, pierce: !!hit.pierce, explode: hit.explode || 0, big,
            onStrike: mine ? (g, px, pz, dx, dz) => predictShot(game, ent, action, hit, g, px, pz, dx, dz, pal) : null });
        }
        if (big) {
          // 큰 한 발: 시위를 놓는 순간의 충격
          fx.flash(x + fX * 1.3, y + 1.3, z + fZ * 1.3, { color: pal.main, size: action.fx?.charge ? 2.6 : 1.8, life: 0.18 });
          fx.ringDir(x + fX * 1.5, y + 1.3, z + fZ * 1.5, r, { color: pal.main, core: pal.core, rad: action.fx?.charge ? 2.2 : 1.5, life: 0.26 });
          _d2[0] = -fX; _d2[1] = -fZ;
          fx.dust(x, y, z, { n: 5, size: 0.5, speed: 2.4, dir: _d2 });
          if (near) { sfx.play('bowBig'); if (mine) { cam.kick(-fX, -fZ, action.fx?.charge ? 0.3 : 0.16); cam.addShake(action.fx?.charge ? 0.2 : 0.08); if (action.fx?.charge) cam.punch(3); } }
        } else if (pk === 'fireball') {
          fx.flames(x + fX * 0.7, y + 1.2, z + fZ * 0.7, { n: 5, rad: 0.25, size: 0.6 });
          if (near) sfx.play('cast');
        } else if (near && i > 0) sfx.play(pk === 'arrow' ? 'bow' : pk === 'crescent' ? 'gust' : 'cast');
      }
    });
  });
}

// 세 줄 발톱
function clawArc(fx, ent, action, r, R, i, flip, pal, play) {
  const { x, y, z } = ent, fX = Math.sin(r), fZ = Math.cos(r);
  if (action.anim === 'fmBite') {      // 위아래 이빨이 맞물린다
    for (const s of [1, -1]) fx.slash(x + fX * 1.1, y, z + fZ * 1.1, r, { range: R * 0.62, angle: 150, tilt: 1.45 * s, pitch: 0, flip: s < 0, life: 0.18, width: 0.6, color: pal.main, core: pal.core, edge: pal.edge, height: 1.05 });
    fx.flash(x + fX * 2, y + 1, z + fZ * 2, { color: pal.main, size: 2.2, life: 0.16 }); return;
  }
  const rend = action.id === 'fm_rend', last = rend && i === action.hits.length - 1, f = rend ? i % 2 === 1 : flip, n = last ? 4 : 3;
  for (let c = 0; c < n; c++) { const u = c - (n - 1) / 2; fx.slash(x, y, z, r, { range: R * (last ? 1.12 : 1) * (1 - Math.abs(u) * 0.05), angle: rend ? 150 : 125, flip: f, tilt: (f ? 0.42 : -0.42) + u * 0.05, pitch: -0.06, life: last ? 0.26 : 0.2, width: last ? 0.24 : 0.2, color: pal.main, core: pal.core, edge: pal.edge, height: 1 + u * 0.32 }); }
  if (rend) { play('claw'); if (last) { play('swingBig'); fx.flash(x + fX * 1.8, y + 1, z + fZ * 1.8, { color: pal.main, size: 2.8, life: 0.18 }); fx.dust(x + fX * 1.5, y, z + fZ * 1.5, { n: 6, size: 0.6, speed: 3 }); } }
}
// 무기를 바꿔 쥔다: 앞 무기가 빛으로 흩어지고 새 무기가 번쩍이며 잡힌다
function playSwap(game, ent, action, pal, near) {
  const { fx, sfx } = game, y = ent.y + 1.1;
  fx.ringBB(ent.x, y, ent.z, { color: pal.main, size: 2.6, life: 0.26 });
  fx.glints(ent.x, y, ent.z, { color: pal.main, n: 9, rad: 0.8, life: 0.5, rise: 1.8 });
  fx.flash(ent.x + Math.sin(ent.r) * 0.6, y + 0.2, ent.z + Math.cos(ent.r) * 0.6, { color: pal.main, size: 1.7, life: 0.16 });
  if (near) sfx.play(action.swap ? 'swapOn' : 'swapOff');
}

// 15·25레벨 기술을 펼치는 순간. 뒤이어 남는 것은 arts.js 가 그린다
function playArtStart(game, ent, action, kind, r, gx, gz, pal, play) {
  const { fx, ents } = game, fX = Math.sin(r), fZ = Math.cos(r);
  if (kind === 'guard') {
    fx.line(ent.x + fX * 0.7, ent.y + 1.35, ent.z + fZ * 0.7, { color: pal.main, len: 2.6, width: 0.12, ang: 1.1, life: 0.24 });
    fx.flash(ent.x + fX * 0.7, ent.y + 1.5, ent.z + fZ * 0.7, { color: pal.main, size: 1.5, life: 0.2 });
    fx.ring(ent.x, ent.z, { rad: 1.7, color: pal.main, life: 0.9, width: 0.45, from: 0.9, teeth: 20 });
    play('guard');
  } else if (kind === 'orbs') {
    fx.sigil(ent.x, ent.z, { rad: 2.4, color: pal.main, life: 0.9 });
    ents.schedule(ent, 0.24, () => { fx.pillar(ent.x, ent.z, { color: pal.main, rad: 0.8, height: 7, life: 0.6 }); fx.glints(ent.x, ent.y + 1.6, ent.z, { color: pal.main, n: 12, rad: 1, life: 0.7, rise: 1.6 }); });
    play('orbs');
  } else if (kind === 'trap') {
    ents.schedule(ent, 0.12, () => fx.dust((ent.x + gx) / 2, ent.y, (ent.z + gz) / 2, { n: 3, size: 0.4, speed: 1 }));
    play('plant');
  } else if (kind === 'hawk') {
    fx.glints(ent.x, ent.y + 2.4, ent.z, { color: pal.main, n: 8, rad: 0.8, life: 0.6, rise: 3 });
    play('hawk');
  } else if (kind === 'well') {
    fx.sigil(gx, gz, { rad: action.art.rad, color: pal.main, life: 0.8 });
    play('well');
  } else if (kind === 'ward') {
    fx.pillar(ent.x, ent.z, { color: pal.main, rad: 1.4, height: 9, life: 0.9 });
    play('ward');
  } else if (kind === 'smoke') {
    fx.smoke(ent.x, ent.y, ent.z, { color: pal.main, n: 12, life: 0.8 });
    fx.ring(ent.x, ent.z, { rad: 2.4, color: pal.main, life: 0.34, teeth: 14 });
    play('stealth');
  } else if (kind === 'exec') {
    const x0 = ent.fromX ?? ent.x, z0 = ent.fromZ ?? ent.z, len = Math.hypot(ent.x - x0, ent.z - z0);
    ent.fromX = ent.fromZ = undefined;
    fx.smoke(x0, ent.y, z0, { color: '#5a3a78', n: 8, life: 0.5, size: 0.8 });
    if (len > 0.5) fx.thrust(x0, ent.y + 1.1, z0, Math.atan2(ent.x - x0, ent.z - z0), { len, width: 0.7, color: pal.main, edge: pal.edge, life: 0.26 });
    ents.schedule(ent, 0.12, () => { for (let i = 0; i < 3; i++) fx.line(ent.x + fX * 1.6, ent.y + 1.1 + (i - 1) * 0.25, ent.z + fZ * 1.6, { color: i === 1 ? '#ffffff' : pal.main, len: 4.2 - i * 0.4, width: 0.1, ang: 0.7 + i * 0.5, life: 0.2, delay: i * 0.03 }); });
    play('dash');
  }
}

// 구르기(회피): 박차는 먼지와 속도선
export function playDodge(game, ent, r) {
  const { fx } = game;
  const fX = Math.sin(r), fZ = Math.cos(r);
  _d2[0] = -fX * 1.4; _d2[1] = -fZ * 1.4;
  fx.dust(ent.x, ent.y, ent.z, { n: 5, size: 0.5, speed: 2, dir: _d2 });
  fx.speedLines(ent.x + fX, ent.y, ent.z + fZ, fX, fZ, { n: 6, color: '#ffffff', speed: 14, rad: 0.7, life: 0.18, height: 1.3 });
  game.ents.schedule(ent, 0.26, () => fx.dust(ent.x, ent.y, ent.z, { n: 3, size: 0.4, speed: 1.2 }));
}

// 몬스터 공격 예고 + 타격 연출
export function playMonsterAttack(game, ent, msg) {
  const { fx, ents, sfx, cam } = game;
  const def = MONSTERS[ent.mid];
  const atk = def?.attacks[msg.a];
  if (!atk) return;
  ent.x = ent.tx = msg.x; ent.z = ent.tz = msg.z; ent.r = ent.tr = msg.r;
  const wind = msg.w || atk.windup, brk = !!atk.brk, hue = HUE[msg.h], P = hue || MON, tint = hue ? hue.main : brk ? CUTTABLE : undefined;      // 속임수를 쓰면 한 박자 늦다
  ent.windupUntil = ents.clock + wind;
  ents.setCut(ent, brk ? wind : 0);
  if (atk.shape !== 'hop') game.hud.habit(ent);
  ent.model.play('windup', wind, { attack: msg.a });
  if (!ent.deck !== !ents.me?.deck) return;      // 섬거북의 다른 층에서 벌어지는 일
  if (atk.dive) dive(game, ent, wind, msg);
  const big = !!def.boss;
  let tg = null;
  if (atk.shape === 'circle') {
    const cx = atk.atTarget ? msg.tx : msg.x + Math.sin(msg.r) * (atk.fwd || 0);
    const cz = atk.atTarget ? msg.tz : msg.z + Math.cos(msg.r) * (atk.fwd || 0);
    tg = { shape: atk, x: cx, z: cz, r: 0 };
  } else if (atk.shape === 'arc' || atk.shape === 'rect' || atk.shape === 'ring') {
    tg = { shape: atk, x: msg.x, z: msg.z, r: msg.r };
  }
  if (atk.shape === 'proj') game.flank.shot(ent, atk, msg.r, wind);
  const seq = ent.atkSeq = (ent.atkSeq || 0) + 1;
  ent.atkFx = null;
  if (tg) {
    ent.atkFx = fx.telegraph(tg.shape, tg.x, tg.z, tg.r, wind, tint);
    game.dangers.push({ ...tg, id: ent.id, until: ents.clock + wind, h: msg.h, pow: (ent.atk || def.atk) * (atk.mult ?? 1), lv: ent.lv, strong: ent.strong });
    if (hue) game.dun.sky?.mark(ent.atkFx, msg.h);
  } else if (brk) ent.atkFx = fx.telegraph({ shape: 'circle', rad: 1.6 + ent.radius }, ent.x, ent.z, 0, wind, CUTTABLE, 0.8);
  if (brk) fx.charge(ent.x, ent.y + ent.height * 0.6, ent.z, wind, { color: CUTTABLE, rad: 1.6 + ent.radius, rate: 30 });
  if (atk.shape === 'howl' && ents.me && Math.hypot(ent.x - ents.me.x, ent.z - ents.me.z) < 40) sfx.play('howl');
  ents.schedule(ent, wind, () => {
    if (ent.dead || ent.atkSeq !== seq) return;      // 기절로 끊긴 공격
    ent.model.play('strike', 0.28, { attack: msg.a });
    const me = ents.me;
    const dist = me ? Math.hypot(ent.x - me.x, ent.z - me.z) : 99;
    const near = dist < 32;
    const fX = Math.sin(msg.r), fZ = Math.cos(msg.r);
    const sc = Math.max(1, ent.radius * 1.2);
    if (atk.shape === 'howl') {
      for (let i = 0; i < 3; i++) fx.ring(ent.x, ent.z, { rad: 4 + i * 4, color: hue ? hue.main : '#ff8a5a', life: 0.6 + i * 0.12, width: 0.5 });
    } else if (atk.shape === 'hop') {
      fx.dust(ent.x, ent.y, ent.z, { n: 6, size: 0.5, speed: 2.6 }); fx.puffs(ent.x, ent.y + 0.5, ent.z, { color: def.look?.glow || '#ff9a4a', n: atk.behind ? 14 : 5, speed: 1.4, size: atk.behind ? 1 : 0.6, life: 0.5 });
      if (near) sfx.play('dodge');
    } else if (atk.shape === 'haz') {
      // 바닥에 위험 지대를 까는 몸짓: 땅을 치며 기운을 퍼뜨린다
      fx.ring(ent.x, ent.z, { rad: 2.4 * sc, color: P.main, life: 0.4, teeth: 16 });
      fx.dust(ent.x, ent.y, ent.z, { n: 6, size: 0.6 * sc, speed: 3, ring: ent.radius });
      if (near) { sfx.play(big ? 'roar' : 'thud'); cam.addShake(big ? 0.18 : 0.06); }
    } else if (atk.shape === 'ring') {
      const gy = Math.max(ent.y, 0), mid = (atk.rad + atk.inner) / 2;
      fx.ring(tg.x, tg.z, { rad: atk.rad, color: P.main, life: 0.5, from: atk.inner / atk.rad });
      fx.ring(tg.x, tg.z, { rad: mid, color: P.core, life: 0.4, teeth: 26, from: atk.inner / mid });
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; fx.dust(tg.x + Math.sin(a) * mid, gy, tg.z + Math.cos(a) * mid, { n: 2, size: 0.9, speed: 2.6, life: 0.6 }); }
      if (near) { sfx.play('boom'); cam.addShake(Math.max(0.1, 0.42 - dist * 0.01)); }
    } else if (atk.shape === 'circle') {
      const gy = Math.max(ent.y, 0);
      fx.ring(tg.x, tg.z, { rad: atk.rad, color: P.main, life: 0.42 });
      fx.dust(tg.x, gy, tg.z, { n: big ? 10 : 6, size: big ? 0.9 : 0.6, speed: atk.rad, ring: atk.rad * 0.3, life: 0.6 });
      fx.sparks(tg.x, gy + 0.4, tg.z, { color: P.main, n: big ? 16 : 8, speed: big ? 9 : 6 });
      if (big || atk.rad >= 3) {
        fx.crack(tg.x, tg.z, { rad: atk.rad * 0.9, color: P.main, life: 1.6 });
        fx.shards(tg.x, gy + 0.2, tg.z, { color: '#6b5a48', color2: '#a89880', n: big ? 12 : 6, speed: 7, size: 0.24, gravity: 18, life: 0.8 });
      }
      if (atk.cold && dist < 40) { const n = big ? 6 : 3, y0 = gy; frostBurst(fx, tg.x, y0, tg.z, atk.rad * 0.55); for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + 0.4; frostBurst(fx, tg.x + Math.sin(a) * atk.rad * 0.66, y0, tg.z + Math.cos(a) * atk.rad * 0.66, atk.rad * 0.34); } if (near) sfx.play('freeze'); }
      if (near) { sfx.play(big ? 'boom' : 'thud'); cam.addShake(big ? Math.max(0.1, 0.42 - dist * 0.01) : Math.max(0, 0.12 - dist * 0.008)); }
    } else if (atk.shape === 'arc') {
      const hy = ent.y + (ent.height - 1.8) * 0.4;
      const claw = ['quad', 'serpent', 'bird'].includes(def.look?.arch);
      if (claw) {
        // 짐승: 세 줄 발톱 자국
        for (let c = -1; c <= 1; c++) fx.slash(ent.x, hy + c * 0.24 * sc, ent.z, msg.r, { range: atk.range, angle: atk.angle, tilt: -0.5, life: 0.2, width: 0.26, color: P.main, core: P.core, edge: P.edge, height: 0.9 });
      } else fx.slash(ent.x, hy, ent.z, msg.r, { range: atk.range, angle: atk.angle, tilt: rnd(-0.3, 0.3), flip: Math.random() < 0.5, life: 0.22, width: 0.52, color: P.main, core: P.core, edge: P.edge });
      if (near) sfx.play(big ? 'swingBig' : 'swing');
    } else if (atk.shape === 'rect') {
      if (atk.pull) { throwAnchor(game, ent, msg.r, atk.len); return; }
      if (near) sfx.play('dash');
      fx.thrust(ent.x, ent.y + Math.min(1.2, ent.height * 0.5), ent.z, msg.r, { len: atk.len, width: Math.max(0.8, atk.wid * 0.7), color: P.main, core: P.core, life: 0.3 });
      if (atk.charge) {
        _d2[0] = -fX * 2; _d2[1] = -fZ * 2;
        fx.dust(ent.x, ent.y, ent.z, { n: 7, size: 0.6 * sc, speed: 2.6, dir: _d2 });
        fx.speedLines(ent.x + fX * 2, ent.y, ent.z + fZ * 2, fX, fZ, { n: 8, color: P.core, speed: 16, rad: sc, life: 0.22, height: ent.height });
      }
    }
  });
}

// 물·땅속으로 사라졌다가 예고한 자리에서 솟구친다
function dive(game, ent, wind, msg) {
  const how = { sky: skyDive, shade: shadeDive, star: starDive }[diveKind(ent)]; if (how) return how(game, ent, wind, msg);
  const { fx, ents, sfx } = game, wet = ent.y < 0.1;
  const spray = (x, z, k) => { if (wet) fx.splash(x, z, { size: k }); else fx.dust(x, ent.y, z, { n: 10 * k, size: 0.7, speed: 3 * k, ring: ent.radius * 0.5 }); };
  spray(ent.x, ent.z, 1.6); sfx.play(wet ? 'splash' : 'thud');
  ent.sink = -(ent.height + 0.6);
  ents.schedule(ent, 0.35, () => { if (ent.sink < 0) { ent.x = ent.tx = msg.tx; ent.z = ent.tz = msg.tz; } });
  for (let i = 1; i < 4; i++) ents.schedule(ent, (wind * i) / 4, () => { if (ent.sink < 0) spray(msg.tx, msg.tz, 0.7); });
  ents.schedule(ent, wind - 0.06, () => { ent.sink = 0; spray(msg.tx, msg.tz, 2.4); });
}

// 예고 중인 공격이 기절로 끊겼을 때: 바닥 표시와 위험 영역을 지운다
export function cancelMonsterAttack(game, ent) {
  if (!(ent.windupUntil > game.ents.clock)) return;
  ent.atkSeq = (ent.atkSeq || 0) + 1;
  ent.windupUntil = 0; ent.sink = 0; undive(ent);
  game.ents.setCut(ent, 0);
  if (ent.atkFx) { ent.atkFx.dead = true; ent.atkFx = null; }
  game.dangers = game.dangers.filter((d) => d.id !== ent.id);
}

// 흰뫼의 요괴: 터지는 자리마다 얼음이 솟는다
const icy = (ent) => { const l = ent?.def?.look; return !!l && !!(l.snow || l.deer); };
function frostBurst(fx, x, gy, z, rad, near = true) {
  if (near) fx.spikes(x, z, { rad: rad * 0.72, height: Math.min(2.6, 0.9 + rad * 0.45), life: 0.75 });
  fx.shards(x, gy + 0.4, z, { color: '#bfeaff', color2: '#ffffff', n: 8, speed: 6, size: 0.24, gravity: 13, life: 0.7 });
  fx.puffs(x, gy + 0.3, z, { color: '#e6f4ff', color2: '#ffffff', n: 5, speed: 2, size: rad * 0.32, life: 0.6, up: 0.9, rad: rad * 0.4, alpha: 0.7 });
}
// 몸이 언다: 서리가 몸을 감싸고 그동안 발이 무겁다. k 가 있으면 추위가 아니다(rope 새끼줄에 감김, shoe 신을 빼앗김). dur 0 = 풀림
export function playCold(game, ent, m) {
  const { fx, sfx, ents } = game, y = ent.y, { dur, k } = m;
  ent.coldK = k || '';
  if (k === 'rope') bindRope(ent, dur > 0);
  if (!dur) {
    ent.coldUntil = 0;
    if (k === 'rope') fx.shards(ent.x, y + 0.7, ent.z, { color: '#e0bd74', color2: '#8d6430', n: 12, speed: 5, size: 0.16, gravity: 12, life: 0.6 });
    if (ent.isMe) { sfx.play('skSnap', { gain: 0.6 }); game.hud.cold(0, k); }
    return;
  }
  if (k) {
    ent.coldUntil = ents.clock + dur; ent.coldT = 0;
    if (k === 'rope') fx.ring(ent.x, ent.z, { rad: 1.4, color: '#e0bd74', life: 0.35, teeth: 12 });
    else if (k === 'slow') { fx.ring(ent.x, ent.z, { rad: 1.5, color: '#9fc4ff', life: 0.35, teeth: 10 }); if (ent.isMe) game.hud.cold(dur, k); return; }
    else {
      fx.puffs(ent.x, y + 0.2, ent.z, { color: '#d8c4a4', color2: '#fff4e0', n: 6, speed: 2.4, size: 0.45, life: 0.5, up: 0.8, rad: 0.3, alpha: 0.7 });
      const by = ents.get(m.by); by?.model.carry?.(true); if (by) ents.later(6.5, () => by.model.carry?.(false));
    }
    if (ent.isMe) { sfx.play(k === 'rope' ? 'skSlip' : 'skStep'); game.hud.cold(dur, k); }
    return;
  }
  ent.coldUntil = ents.clock + dur; ent.coldT = 0;
  ent.model.flash?.(0x7ad0ff, 0.6);
  fx.ring(ent.x, ent.z, { rad: 1.8, color: '#a8e6ff', life: 0.4, teeth: 16 });
  fx.shards(ent.x, y + 0.7, ent.z, { color: '#bfeaff', color2: '#ffffff', n: 10, speed: 4.5, size: 0.2, gravity: 11, life: 0.6 });
  if (!ent.isMe) return;
  sfx.play('cold'); game.hud.cold(dur);
}
// 몸에 두른 새끼줄 세 바퀴
let ropeGeo = null, ropeMat = null;
function bindRope(ent, on) {
  if (!on || ent.rope) { if (!on && ent.rope) { ent.rope.removeFromParent(); ent.rope = null; } return; }
  if (!ropeGeo) {
    const B = new Builder();
    for (const [h, r, a, tilt] of [[0.62, 0.29, 0, 0.12], [0.84, 0.31, 1, -0.1], [1.08, 0.33, 2, 0.14]]) for (let i = 0; i < 16; i++) { const q = (j) => { const t = (j / 16) * 6.2832 + a; return [Math.sin(t) * r, h + Math.sin(t) * tilt * 0.6, Math.cos(t) * r * 0.86]; }; B.tube(q(i), q(i + 1), 0.036, 0.036, 6, i % 2 ? '#e0bd74' : '#a97a3c'); }
    ropeGeo = B.build(); ropeMat = makeToon({ wx: false });
  }
  ent.rope = new THREE.Mesh(ropeGeo, ropeMat); ent.model.group.add(ent.rope);
}
export function coldMist(game, ent, dt) {
  if (ent.coldK) return;
  if ((ent.coldT -= dt) > 0) return;
  ent.coldT = 0.14;
  const { fx } = game, a = Math.random() * 6.28, r = 0.25 + Math.random() * 0.35;
  fx.puffs(ent.x + Math.sin(a) * r, ent.y + 0.25, ent.z + Math.cos(a) * r, { color: '#d6efff', color2: '#ffffff', n: 1, speed: 0.4, size: 0.42, life: 0.7, up: 0.5, rad: 0.1, alpha: 0.6 });
  fx.glints(ent.x, ent.y + 0.8, ent.z, { color: '#d8f4ff', n: 1, rad: 0.5, life: 0.5, size: 0.2, rise: -0.4 });
}

// 악몽의 공격과 저주가 남기는 위험 지대의 빛깔
const SKINS = { thorn: { main: '#b06aff' }, palm: { main: '#e8b060' }, rock: { main: '#ff8a4a' } };
// 허공에서 내리찍는 큰 손바닥: 뼈대만 있는 빛의 손이 떨어진다
let PALM = null;
function bigPalm(game, m) {
  const { fx } = game, y = Math.max(groundAt(m.x, m.z), 0);
  if (!PALM) { const s = new THREE.Shape(), P = [[-0.5, -0.9], [0.5, -0.9], [0.62, -0.1], [0.98, 0.12], [0.86, 0.34], [0.5, 0.2], [0.5, 0.95], [0.3, 1.02], [0.24, 0.35], [0.2, 1.16], [-0.02, 1.18], [-0.06, 0.36], [-0.14, 1.06], [-0.34, 1.02], [-0.34, 0.3], [-0.46, 0.78], [-0.64, 0.7], [-0.6, -0.1]]; P.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b))); PALM = new THREE.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 2 }).rotateX(Math.PI / 2); }
  const o = new THREE.Mesh(PALM, new THREE.MeshLambertMaterial({ color: '#c2b08e', emissive: '#4a3a1e', transparent: true, opacity: 0, flatShading: true })), h0 = 11, r = m.rad * 0.85; o.scale.setScalar(r); o.rotation.y = game.ents.me ? Math.atan2(game.ents.me.x - m.x, game.ents.me.z - m.z) : 0; o.renderOrder = 6;
  o.position.set(m.x, y + h0, m.z); fx._add(o, m.dur + 0.25, (k) => { const t = k * (m.dur + 0.25), q = Math.min(1, t / m.dur); o.position.y = y + 0.5 + h0 * (1 - q ** 5); o.material.opacity = t < m.dur ? Math.min(1, q * 2.4) : Math.max(0, 1 - (t - m.dur) / 0.25); });
}

// 바닥의 위험 지대(서버의 haz 메시지): 예고가 다 차면 터진다
export function playHazard(game, ent, m) {
  const { fx, ents, sfx, cam } = game;
  if (ent && !ent.deck !== !ents.me?.deck) return;
  const skin = SKINS[m.sk], hue = HUE[m.h] || skin, color = hue?.main || ent?.def?.look?.glow || MON.main, frost = icy(ent), steam = ent?.def?.look?.toad, arch = ent?.def?.look?.arch;
  const obj = fx.telegraph({ shape: 'circle', rad: m.rad }, m.x, m.z, 0, m.dur, hue?.main);
  if (hue && !skin) game.dun.sky?.drop(m, obj);
  if (m.sk === 'palm') bigPalm(game, m);
  game.dangers.push({ shape: { shape: 'circle', rad: m.rad }, x: m.x, z: m.z, r: 0, id: 'haz' + m.id, until: ents.clock + m.dur, obj, h: m.h, pow: m.p, lv: ent?.lv, strong: ent?.strong, cut: m.cut });
  if (m.sk === 'rock' || (!skin && (arch === 'crab' || arch === 'titan'))) dropRock(game, m.x, m.z, m.rad, m.dur);
  ents.later(m.dur, () => {
    if (obj.dead) return;
    const me = ents.me, d = me ? Math.hypot(m.x - me.x, m.z - me.z) : 99, gy = Math.max(groundAt(m.x, m.z), 0);
    if (d > 45) return;
    fx.ring(m.x, m.z, { rad: m.rad, color, life: 0.36 });
    if (m.sk === 'thorn') { fx.spikes(m.x, m.z, { rad: m.rad, height: 1.9, life: 0.7 }); fx.sparks(m.x, gy + 0.4, m.z, { color: '#d0a0ff', n: 8, speed: 4, life: 0.4 }); }
    else if (m.sk === 'palm') { fx.burst(m.x, gy + 0.3, m.z, { rad: m.rad * 0.6, color: '#e8d0a0' }); fx.debris(m.x, gy + 0.3, m.z, { p: 0.9, size: 1.3, mat: 'stone', tint: '#a08a6a', tint2: '#d8c49a' }); }
    else if (m.sk === 'rock') rockHit(game, m.x, m.z, m.rad, d < 26);
    else if (arch === 'bird') whirl(game, m.x, m.z, m.rad, d < 26);
    else if (arch === 'crab' || arch === 'titan') rockHit(game, m.x, m.z, m.rad, d < 26);
    else if (frost) frostBurst(fx, m.x, gy, m.z, m.rad, d < 30);
    else if (steam) { fx.splash(m.x, m.z, { size: 1.6 }); fx.puffs(m.x, gy + 0.5, m.z, { color: '#f4efe8', color2: '#ffffff', n: 12, speed: 2.6, size: 1.3, life: 0.9, up: 3.4, rad: m.rad * 0.4, alpha: 0.75 }); }
    else { fx.burst(m.x, gy + 0.4, m.z, { rad: m.rad * 0.4, color, smoke: false }); fx.flames(m.x, gy, m.z, { n: 7, rad: m.rad * 0.5, size: 1, speed: 2.2, color }); }
    fx.dust(m.x, gy, m.z, { n: 4, size: 0.6, speed: 2.6, ring: m.rad * 0.4 });
    if (d < 26 && ents.clock - (game.hazSndAt || -1) > 0.09) { game.hazSndAt = ents.clock; sfx.play(frost ? 'freeze' : 'thud'); cam.addShake(Math.max(0.03, 0.16 - d * 0.008)); }
  });
}
// 주인이 쓰러지면 남은 위험 지대도 거둔다
export function clearHazards(game, id) {
  game.dangers = game.dangers.filter((g) => { if (g.id !== 'haz' + id) return true; if (g.obj) g.obj.dead = true; return false; });
}

// ---------------------------------------------------------- 필살기, 간파, 자세 무너짐, 우두머리 단계
function playUltStart(game, ent, action, pal, near) {
  const { fx, cam, sfx } = game;
  fx.pillar(ent.x, ent.z, { color: pal.main, rad: 1.6, height: 9, life: 0.9 });
  fx.sigil(ent.x, ent.z, { rad: 3.2, color: pal.main, life: 0.9 });
  fx.aura(ent.x, ent.y, ent.z, { color: pal.main, dur: 0.8, rad: 1, rate: 50 });
  fx.ring(ent.x, ent.z, { rad: 5, color: pal.main, life: 0.5, teeth: 28 });
  if (near) sfx.play('ult');
  if (!ent.isMe) return;
  cam.punch(6); cam.addShake(0.25);
  game.slow(0.32, 0.35);
  game.hud.ultCut(action, pal);
}
// 범 내려온다: 하늘에서 내리긋는 네 줄기 발톱
function tigerClaws(fx, x, y, z, yaw, rad, pal, last) {
  const fX = Math.sin(yaw), fZ = Math.cos(yaw);
  for (let c = -1.5; c <= 1.5; c++) {
    const ox = fZ * c * rad * 0.28, oz = -fX * c * rad * 0.28;
    fx.slash(x + ox - fX * rad * 0.4, y + 0.6, z + oz - fZ * rad * 0.4, yaw, { range: rad * 0.85, angle: 160, tilt: -1.35 + c * 0.1, pitch: 0, life: 0.3, width: 0.3, color: pal.main, core: pal.core, edge: pal.edge, height: 1.6 });
  }
  if (last) fx.pillar(x, z, { color: pal.edge, rad: 1.4, height: 9, life: 0.6 });
  fx.shards(x, y + 0.5, z, { color: '#ffffff', color2: pal.main, n: 18, speed: 10, size: 0.3, gravity: 14, life: 0.8 });
}
// 간파: 맞기 직전에 굴러 공격을 흘렸다. 순간 시간이 느려진다
export function playEvade(game, ent) {
  const { fx, cam, sfx } = game;
  fx.ringBB(ent.x, ent.y + 1, ent.z, { color: '#9ff0ff', size: 3.4, life: 0.34 });
  fx.ring(ent.x, ent.z, { rad: 3, color: '#8ae6ff', life: 0.4, teeth: 18 });
  fx.glints(ent.x, ent.y + 1, ent.z, { color: '#c8f6ff', n: 10, rad: 0.9, life: 0.6, rise: 1.8 });
  if (!ent.isMe) return;
  game.slow(0.3, 0.42);
  cam.punch(3.5);
  sfx.play('evade');
  game.hud.damage(ent, 0, 'evade');
  buzz(25, true);
}
// 자세가 무너졌다: 한동안 꼼짝 못 하고 더 아프게 맞는다
export function playBroken(game, ent, dur) {
  const { fx, cam, sfx, ents } = game;
  const y = ent.y + ent.height * 0.6;
  cancelMonsterAttack(game, ent);
  ent.poise = 0; ent.brokenUntil = ents.clock + dur;
  ents.setPoise(ent, 0);
  fx.flash(ent.x, y, ent.z, { color: '#ffe27a', size: 3 + ent.radius * 2, life: 0.26 });
  fx.shards(ent.x, y, ent.z, { color: '#ffe9a0', color2: '#ffffff', n: 22, speed: 9, size: 0.3, gravity: 13, life: 0.9 });
  fx.ring(ent.x, ent.z, { rad: 3 + ent.radius * 2, color: '#ffd84a', life: 0.55 });
  ent.model.play?.('hit', 0.5);
  const me = ents.me, d = me ? Math.hypot(ent.x - me.x, ent.z - me.z) : 99;
  if (d > 34) return;
  sfx.play('broke'); sfx.hit('kill', { gain: 0.8, rate: 0.9 }); sfx.duck(0.3, 0.3); buzz(45, true); game.hud.focusLines(0.6);
  cam.addShake(0.32); cam.punch(-3);
  game.slow(0.22, 0.3);
  game.hud.damage(ent, 0, 'broke');
}
export function playPhase(game, ent, m) {
  const { fx, cam, sfx, ents } = game;
  if (m.p <= (ent.ph || 0) || !m.p) { ent.ph = m.p; return; }
  ent.ph = m.p;
  cancelMonsterAttack(game, ent);
  const color = ent.def.look?.glow || '#ff5a3a', y = ent.y;
  ent.model.play?.('windup', 0.9, { attack: 0 });
  for (let i = 0; i < 3; i++) ents.schedule(ent, i * 0.22, () => { fx.ring(ent.x, ent.z, { rad: 6 + i * 3, color, life: 0.6 }); fx.dust(ent.x, y, ent.z, { n: 8, size: 0.9, speed: 5, ring: 1.5 }); });
  fx.pillar(ent.x, ent.z, { color, rad: 2 + ent.radius, height: 12, life: 1.2 });
  fx.crack(ent.x, ent.z, { rad: 6, color, life: 2.4 });
  const me = ents.me;
  if (!me || Math.hypot(ent.x - me.x, ent.z - me.z) > 48) return;
  sfx.play('roar'); cam.addShake(0.5); cam.punch(5);
  if (m.text) game.hud.bossLine(m.text);
}

// 우두머리의 형태가 바뀜: 갑옷이 깨지고 다시 붙는다, 껍데기에 숨고 뒤집힌다, 쇠를 먹고 자란다
export function playForm(game, ent, f) {
  const { fx, cam, sfx } = game, was = ent.fm || 0, y = ent.y, x = ent.x, z = ent.z;
  ent.fm = f;
  if (ent.mid === 'murk') playGrow(game, ent, f, was);
  else if (ent.mid === 'dolman') { if (!f) capFall(game, ent); }
  else if (ent.mid === 'mireuk') {
    if (!f) { sfx.play('crash'); cam.addShake(0.5); for (let i = 0; i < 6; i++) fx.debris(x + Math.sin(i) * 0.8, y + 0.8 + i * 0.45, z + Math.cos(i) * 0.8, { p: 1, size: 1.5, mat: 'stone', tint: '#a8a498', tint2: '#d8d5c8' }); fx.ring(x, z, { rad: 7, color: '#ffd86a', life: 0.6 }); game.slow(0.3, 0.4); }
    else { sfx.play('gate'); fx.dust(x, y, z, { n: 14, size: 1, speed: 5, ring: 2 }); fx.ring(x, z, { rad: 5, color: '#c8c4b0', life: 0.7 }); }
  } else if (ent.mid === 'frostgiant') {
    if (!f) { sfx.play('crash'); sfx.play('freeze'); cam.addShake(0.5); for (let i = 0; i < 6; i++) { const a = i * 1.05; fx.shards(x + Math.sin(a) * 1.2, y + 1 + i * 0.5, z + Math.cos(a) * 1.2, { color: '#9fe0ff', color2: '#ffffff', n: 9, speed: 8, size: 0.4, gravity: 14, life: 1 }); } fx.ring(x, z, { rad: 8, color: '#a8ecff', life: 0.6 }); game.slow(0.3, 0.4); }
    else { sfx.play('freeze'); fx.pillar(x, z, { color: '#8ae4ff', rad: 2.4, height: 8, life: 0.8 }); fx.ring(x, z, { rad: 6, color: '#8ae4ff', life: 0.7 }); }
  } else if (ent.mid === 'jara') {
    if (f === 2) { sfx.play('crash'); cam.addShake(0.4); fx.dust(x, y, z, { n: 14, size: 1, speed: 5, ring: 2 }); fx.splash(x, z, { size: 2 }); game.slow(0.3, 0.4); }
    else if (f === 1) { sfx.play('thud'); fx.ring(x, z, { rad: 5, color: '#5ae0c8', life: 0.6 }); }
  } else if (ent.mid === 'bulgasari' && f > was) { sfx.play('roar'); cam.addShake(0.35); fx.pillar(x, z, { color: '#ff8a3a', rad: 2, height: 9, life: 0.9 }); fx.ring(x, z, { rad: 7, color: '#ff8a3a', life: 0.7 }); }
  else if (ent.mid === 'bulgasari') { sfx.play('lava'); fx.flames(x, y + 1, z, { n: 20, rad: 1.4, size: 1.4, speed: 3 }); fx.smoke(x, y + 2, z, { n: 12, size: 1.2 }); cam.addShake(0.3); }
}

// 전설 장비·가호의 효과 (서버의 fx 메시지)
export function playPerk(game, ent, m) {
  const { fx, ents, sfx } = game, me = ents.me;
  const near = me && Math.hypot(m.x - me.x, m.z - me.z) < 34;
  if (!near) return;
  const y = Math.max(groundAt(m.x, m.z), 0);
  if (m.f === 'parry') game.arts.onParry(ent, m);
  else if (m.f === 'orb') game.arts.onOrb(m);
  else if (m.f === 'peck') game.arts.onPeck(m);
  else if (m.f === 'decoy') game.arts.onDecoyEnd(m);
  else if (m.f === 'godecho') echoGod(game, m);
  else if (m.f === 'jin') game.arts.stand.jin(m);
  else if (m.f === 'dollhit') game.arts.stand.hurt(m);
  else if (m.f === 'dollburst') game.arts.stand.burst(m);
  else if (m.f === 'talbolt') game.brush.fx.strike(m);
  else if (m.f === 'charm') game.brush.fx.charm(ent, m);
  else if (m.f === 'dig') { fx.dust(m.x, y, m.z, { n: 12, size: 0.6, speed: 3, ring: 0.4, color: '#a8875e', color2: '#d8bd92' }); fx.shards(m.x, y + 0.2, m.z, { color: '#7a5a3a', color2: '#c8a878', n: 14, speed: 5.5, size: 0.18, gravity: 14, life: 0.7 }); fx.glints(m.x, y + 0.6, m.z, { color: '#ffe08a', n: 12, rad: 0.7, life: 0.9, rise: 2.2 }); sfx.play('dig'); }
  else if (m.f === 'store') { game.arts.onArt({ id: m.id, k: '', until: 0 }); storeBurst(game, m); }
  else if (m.f === 'link') game.arts.onLink(m);
  else if (m.f === 'thunder') { fx.lightning(m.x, m.z, { color: '#ffe94a', rad: m.rad }); sfx.play('thunder'); }
  else if (m.f === 'echo') { fx.thrust(m.x, y + 1.1, m.z, m.r, { len: m.rad, width: 1.5, color: '#a8f0ff', edge: '#3a9ad8', life: 0.3 }); sfx.play('dash'); }
  else if (m.f === 'gale') { for (let i = 0; i < 2; i++) fx.spin(m.x, y, m.z, { rad: m.rad * (1 - i * 0.3), color: '#b8ffd8', edge: '#3ab87a', life: 0.42, height: 0.7 + i * 0.7, yaw: i * 2, flip: i === 1 }); fx.dust(m.x, y, m.z, { n: 6, speed: 3.4, ring: 1.4 }); }
  else if (m.f === 'thorn') { fx.ring(m.x, m.z, { rad: m.rad, color: '#c8ff8a', life: 0.3, teeth: 24 }); fx.shards(m.x, y + 1, m.z, { color: '#8ad048', n: 9, speed: 7, size: 0.2, gravity: 5, life: 0.4 }); }
  else if (m.f === 'burst') { fx.burst(m.x, y + 0.7, m.z, { rad: m.rad * 0.45, color: '#ff9a5a' }); fx.ring(m.x, m.z, { rad: m.rad, color: '#ffb07a', life: 0.34 }); sfx.play('fire'); }
  else if (m.f.startsWith('r_')) game.relics.play(ent, m, y);
  else if (m.f === 'calf') game.dream.rush(ent, m);
  else if (m.f === 'forge') { if (m.id !== state.me?.id || !anvilOpen()) fx.glints(m.x, y + 1, m.z, { color: '#ffb45a', n: 8, rad: 0.5, life: 0.6, size: 0.3, rise: 1.4 }); }
  else if (m.f === 'awake') { const w = WAKES[(m.rad || 1) - 1], big = m.rad || 1; fx.sigil(m.x, m.z, { rad: 2.4 + big * 0.5, color: w.c, life: 2 }); fx.pillar(m.x, m.z, { color: w.c, rad: 0.9 + big * 0.25, height: 12 + big * 3, life: 1.8 }); fx.glints(m.x, y + 1.2, m.z, { color: w.c, n: 14 + big * 5, rad: 1.2, life: 1.1, size: 0.4, rise: 2 }); if (!anvilOpen()) g.sfx.play('tigerRoar', { gain: 0.5 }); }
  else if (m.f === 'insight') { fx.sigil(m.x, m.z, { rad: 3, color: '#7fe0c0', life: 1.5 }); fx.pillar(m.x, m.z, { color: '#a8f0d8', rad: 1.1, height: 10, life: 1.3 }); fx.glints(m.x, y + 1, m.z, { color: '#d8fff0', n: 18, rad: 1.2, life: 1.3, rise: 2.4 }); if (ent?.isMe) sfx.play('insight'); }
  else if (m.f === 'phoenix') { fx.pillar(m.x, m.z, { color: '#ff9a3a', rad: 2, height: 9, life: 1.3 }); fx.flames(m.x, y, m.z, { n: 16, rad: 1.6, size: 1.4, speed: 3 }); fx.ring(m.x, m.z, { rad: m.rad * 1.4, color: '#ffc46a', life: 0.6 }); sfx.play('levelup'); }
  else if (m.f === 'foxfire') {
    const to = ents.get(m.to);
    if (!ent || !to) return;
    // 푸른 불덩이가 대상에게 날아간다
    const x0 = ent.x, z0 = ent.z, y0 = ent.y + 1.9, n = 7;
    for (let i = 0; i <= n; i++) ents.later((i / n) * 0.34, () => {
      const k = i / n, x = x0 + (to.x - x0) * k, z = z0 + (to.z - z0) * k, yy = y0 + (to.y + to.height * 0.5 - y0) * k + Math.sin(k * Math.PI) * 1.1;
      fx.flames(x, yy, z, { n: 3, rad: 0.12, size: 0.55, speed: 0.4, life: 0.3, color: '#4ab8ff', core: '#e8fbff' });
      if (i === n) fx.burst(x, yy, z, { rad: 0.6, color: '#7ad8ff', smoke: false });
    });
  }
}
// 터지는 정예, 달아나는 금도깨비처럼 몸에 어린 기운
export function eliteGlow(game, ent, dt) {
  ent.glowT = (ent.glowT || 0) - dt;
  if (ent.glowT > 0) return;
  ent.glowT = 0.16;
  const a = Math.random() * Math.PI * 2, r = ent.radius * 1.1;
  game.fx.flames(ent.x + Math.sin(a) * r, ent.y + 0.1, ent.z + Math.cos(a) * r, { n: 1, rad: 0.15, size: ent.glowCore ? 0.5 : 0.7 + ent.radius * 0.3, speed: 1.5, life: 0.6, color: ent.glow, core: ent.glowCore || '#ffffff' });
}

// 몸에서 피어오르는 검은 기운
export const DARK = { color: '#1e1236', color2: '#4a2c92' };
export function darkMist(game, ent, dt) {
  if ((ent.mistT = (ent.mistT || 0) - dt) > 0) return;
  ent.mistT = 0.075;
  const R = (k) => (Math.random() - 0.5) * 2 * k, s = Math.sin(ent.r), c = Math.cos(ent.r), n = ent.radius / 1.3, l = (R(1.5) - 0.6) * n, w = R(0.6) * n;
  game.fx.puffs(ent.x + s * l + c * w, ent.y + (1.35 + R(0.75)) * n, ent.z + c * l - s * w, { ...DARK, n: 1, speed: 0.7, size: (0.7 + R(0.22)) * n, life: 0.9, up: 1.5, rad: 0.3, alpha: 0.75 });
}

// 몬스터 탄 (서버의 proj 메시지)
export function playMonsterProjectiles(game, ent, msg) {
  const def = ent ? MONSTERS[ent.mid] : null;
  const color = HUE[msg.h] ? HUE[msg.h].main : def?.look?.snow === 'imp' ? '#e6f4ff' : def?.look?.glow || '#ff7a4a', bow = def?.look?.weapon === 'bow', crow = def?.look?.reed === 'straw';
  const y = (ent ? ent.y : 0) + Math.min(1.6, (ent?.height || 1.6) * 0.6);
  for (const yaw of fanYaws(msg.r, msg.n || 1, msg.spread || 0)) {
    game.fx.projectile({ x: msg.x + Math.sin(yaw) * 0.5, y, z: msg.z + Math.cos(yaw) * 0.5, yaw, speed: msg.speed, range: msg.range, rad: msg.rad, kind: crow ? 'crow' : bow ? 'arrow' : 'orb', color, hostile: true, by: game.ents.get(msg.id) });
  }
  game.sfx.play(crow ? 'caw' : bow ? 'bow' : 'cast');
}

// ---------------------------------------------------------- 타격 (서버의 hit 메시지)
export function playHit(game, m) {
  const E = game.ents, me = E.me, cam = game.cam, sfx = game.sfx;
  const g = E.get(m.g);
  if (!g) return;
  const s = E.get(m.s);                       // 때린 쪽(시야 밖이면 없다)
  const mine = !!me && m.s === me.id, onMe = g === me;
  const pre = mine ? takePredicted(g, m.k) : null;      // 닿는 순간 이미 반응했다면 그 기록
  E.setHp(g, m.hp);
  if (m.po !== undefined) E.setPoise(g, m.po);
  if (m.stun && g.kind === 'm' && !g.boss) cancelMonsterAttack(game, g);

  // 때린 방향
  let dx = s ? g.x - s.x : -Math.sin(g.r), dz = s ? g.z - s.z : -Math.cos(g.r);
  const dl = Math.hypot(dx, dz);
  if (dl > 0.01) { dx /= dl; dz /= dl; } else { dx = -Math.sin(g.r); dz = -Math.cos(g.r); }
  if (pre && g.last) { dx = g.last.dx; dz = g.last.dz; }
  const crit = !!m.c, perk = !!m.k?.startsWith('fx_');
  let p = pre && g.last ? g.last.p : powerFromKey(s?.kind === 'p' ? (s.beast === 'beom' ? 'beom' : s.classId) : null, m.k);
  if (m.kb && !onMe) {
    g.tx = m.kb[0]; g.tz = m.kb[1];
    if (Math.hypot(g.tx - g.x, g.tz - g.z) > 0.4) E.hop(g, 2 + 2.6 * p);       // 밀쳐지며 발이 땅에서 뜬다
  }

  const dist = me ? Math.hypot(g.x - me.x, g.z - me.z) : 99, near = dist < 34;
  const sCls = s && s.kind === 'p' ? s.classId : null;
  if (onMe) {
    const frac = m.d / Math.max(1, state.me.mhp);
    p = Math.min(1, 0.25 + frac * 3);
    strike(game, g, { dx, dz, p: Math.min(0.44, p), color: '#ff8a6a', core: '#ffffff', k: 0.62 });      // 내 몸을 가리지 않게 작게
    E.hitReact(g, dx, dz, p * 0.4);
    if (s && s !== g && frac > 0.05) E.freeze(s, stopOf(p) * 0.8);           // 때린 놈도 함께 멎어야 묵직하다
    state.me.hp = m.hp;
    game.hud.refreshMe();
    game.hud.damage(g, m.d, 'taken');
    cam.addShake(Math.min(0.42, 0.1 + frac * 1.8));
    cam.kick(dx, dz, Math.min(0.4, 0.1 + frac * 1.5));
    cam.tilt((dx * -Math.cos(cam.yaw) + dz * Math.sin(cam.yaw)) * (0.5 + p));
    hurtFlash(game, Math.min(0.5, frac * 2.5)); if (s && s !== g) game.flank.hurt(s, frac);
    sfx.hit('hurt', { gain: 0.6 + 0.4 * p, rate: 1.12 - 0.25 * p });
    if (frac > 0.1) sfx.duck(0.45, 0.15);
    buzz(Math.round(30 + 50 * p), true);
    if (game.player.gather) game.player.endGather();
  } else if (mine) {
    if (!pre && !perk) noteServed(g, m.k);
    if (pre && !crit) learnDamage(game, g, pre.mult, m.d);
    const cls = game.player.cls || CLASSES[me.classId], pal = SKILL_PAL[m.k] || (me.beast === 'beom' ? BEAST_PAL : (me.two ? PAL2 : PAL)[me.classId]), melee = isMelee(cls) && !perk && m.k !== 'mb_ult' && dist < 7;
    if (!pre) {
      const cuts = cutsNow(game, m.k);
      strike(game, g, { dx, dz, p, color: pal.main, core: pal.core, cuts, mine: true, melee });
      feel(game, { p: perk ? 0.3 : p, dx, dz, cuts, weapon: perk ? 'staff' : cls.weapon, mat: matOf(g), n: 1 });
    }
    if (crit) { critPop(game, g, dx, dz, p); if (g.last) g.last.crit = true; }
    if (m.b === 2) { fx2block(game, g, dx, dz); }
    if (m.b === 3) { game.hud.damage(g, 0, 'caught'); game.slow(0.3, 0.25); }      // 허수아비인 척하던 것을 먼저 때렸다
    game.hud.damage(g, m.d, (m.b === 2 ? 'block ' : m.b === 1 ? 'back ' : '') + (g.brokenUntil > E.clock ? 'brk ' : '') + (m.l ? (m.l === 1 ? 'lit ' : 'dim ') : '') + (crit ? 'crit' : p > 0.45 ? 'dealt big' : 'dealt'), dx, dz);
    if (m.l) game.dun.sky?.cutBy(m.l, g);
    game.hud.combo();
    if (g.kind === 'm' && !game.player.target) game.player.target = g;
  } else if (near) {
    const pal = SKILL_PAL[m.k] || (s?.beast === 'beom' ? BEAST_PAL : (s?.two ? PAL2 : PAL)[sCls]);
    strike(game, g, { dx, dz, p: Math.min(1, p + (crit ? 0.2 : 0)), color: crit ? '#ffd23a' : pal ? pal.main : '#ff8a6a', core: '#ffffff', k: 0.8 });
    if (g.last) g.last.crit = crit;
    if (sCls && dist < 24) sfx.hit(s.beast ? 'cut' : HIT_SOUND[kitOf(sCls, s.two).weapon] || 'cut', { gain: 0.26 * (1 - dist / 24), gap: 70 });
    if (!g.jn) game.hud.damage(g, m.d, 'other');      // 천 마디 지네에는 여럿이 달려들어 숫자가 화면을 덮는다
  }
}

// 앞을 막는 몸에 부딪혀 튕긴다
function fx2block(game, g, dx, dz) {
  const x = g.x - dx * g.radius, z = g.z - dz * g.radius, y = g.y + g.height * 0.55;
  game.fx.ringDir(x, y, z, Math.atan2(-dx, -dz), { rad: 0.9 + g.radius * 0.4, color: '#c8d0dc', life: 0.2 });
  game.fx.sparks(x, y, z, { color: '#ffe9b0', n: 6, speed: 6, dir: [-dx, -dz], life: 0.25 });
  game.sfx.hit('stone', { gain: 0.6, rate: 1.25 });
}

// 쓰러짐. 때린 방향으로 몸이 날아가고, 내가 끝냈으면 더 크게 울린다
export function playDeath(game, ent) {
  const { fx, ents, sfx, cam } = game;
  const me = ents.me, d = me ? Math.hypot(ent.x - me.x, ent.z - me.z) : 0;
  if (d > 45) return;
  if (ent.kind === 'm') {
    const sz = Math.min(2.4, 0.8 + ent.radius * 0.7), y = ent.y + ent.height * 0.5, l = ent.last;
    const fresh = l && ents.clock - l.at < 1.2, mine = fresh && l.mine, q = launch(game, ent);
    fx.flash(ent.x, y, ent.z, { color: '#fff3c8', size: 2.4 * sz, life: 0.2 });
    if (!l?.crit) fx.ringBB(ent.x, y, ent.z, { color: '#fff3c8', size: 2.6 * sz, life: 0.24 });
    if (fresh) fx.debris(ent.x, y, ent.z, { p: 1, dir: [l.dx * 1.4, l.dz * 1.4], size: 1.1 * sz, mat: matOf(ent), tint: ent.def.look?.body || ent.def.look?.skin, tint2: ent.def.look?.glow || ent.def.look?.belly || '#ffffff' });
    if (!q && !ent.boss) ents.schedule(ent, 0.45, () => fx.dust(ent.x, ent.y, ent.z, { n: 6, size: 0.5 * sz, speed: 2.2, ring: ent.radius * 0.6 }));
    if (d < 30) sfx.hit('kill', { gain: mine ? 0.7 + 0.3 * Math.min(1, q) : 0.28 * (1 - d / 30), rate: ent.boss ? 0.72 : 1.12 - Math.min(0.3, ent.radius * 0.2) });
    if (mine && !ent.boss) {
      const big = l.crit || l.p > 0.45 || ent.strong;
      ents.freeze(ent, big ? 0.09 : 0.055, 0.06);
      sfx.duck(big ? 0.35 : 0.6, 0.16);
      cam.addShake(big ? 0.12 : 0.05); cam.kick(l.dx, l.dz, big ? 0.16 : 0.08);
      buzz(big ? 42 : 26, true);
      // 순간 느려짐은 드문드문. 무리를 쓸어 담을 때 걸리적거리지 않게 한다
      if (big && (ent.strong || ents.clock - (game.killAt ?? -9) > 1.6)) { game.killAt = ents.clock; cam.punch(-2.6); game.slow(0.13, 0.28); game.hud.focusLines(0.5); }
    }
    if (ent.boss) {
      if (d < 45) game.music?.win();
      // 우두머리: 한참 느려지며 기운이 터져 나온다
      const c = ent.def.look?.glow || '#fff3c8';
      for (let i = 0; i < 4; i++) ents.later(i * 0.16, () => { fx.ring(ent.x, ent.z, { rad: 6 + i * 3.5, color: i % 2 ? c : '#fff3c8', life: 0.7 }); fx.critBurst(ent.x + rnd(-1, 1) * ent.radius, ent.y + ent.height * rnd(0.3, 0.8), ent.z + rnd(-1, 1) * ent.radius, { size: 1.5 }); });
      fx.pillar(ent.x, ent.z, { color: c, rad: 1.4 + ent.radius, height: 14, life: 1.3 });
      fx.crack(ent.x, ent.z, { rad: 7, color: c, life: 2.6 });
      cam.addShake(0.45);
      if (d < 34) { cam.punch(-5); game.slow(0.75, 0.24, true); game.hud.focusLines(0.8); sfx.play('boom'); sfx.duck(0.15, 0.7); buzz([60, 40, 110], true); }
    }
  } else {
    fx.puffs(ent.x, ent.y + 0.8, ent.z, { color: '#6a6078', color2: '#b8aec8', n: 8, speed: 2, size: 0.8, life: 0.7, up: 1.2 });
  }
}

// 레벨 업
export function playLevelUp(game, ent) {
  const { fx, cam, ents } = game;
  fx.pillar(ent.x, ent.z);
  fx.aura(ent.x, ent.y, ent.z, { color: '#ffd86a', dur: 1.2, rad: 0.9 });
  if (ent.isMe) { cam.punch(4); cam.addShake(0.12); }
  void ents;
}

// 회복(물약): 초록빛이 몸을 타고 오른다
export function playHeal(game, ent, kind = 'hp') {
  const color = kind === 'hp' ? '#8dffa0' : '#8fd0ff';
  game.fx.aura(ent.x, ent.y, ent.z, { color, dur: 0.7, rad: 0.65, rate: 34 });
  game.fx.ring(ent.x, ent.z, { rad: 1.6, color, life: 0.45, teeth: 10 });
  game.fx.glints(ent.x, ent.y + 1.0, ent.z, { color, n: 7, rad: 0.7, life: 0.8, size: 0.4, rise: 2.2 });
}

// 여울의 약손: 손에 모인 빛이 다친 사람에게 날아가 스민다
export function playMend(game, ent, to) {
  const { fx, ents, sfx } = game, c = '#8dffa0';
  if (to && to !== ent) ent.r = ent.tr = Math.atan2(to.x - ent.x, to.z - ent.z);
  ent.model.play?.('castFwd', 0.8);
  fx.charge(ent.x + Math.sin(ent.r) * 0.5, ent.y + 1.3, ent.z + Math.cos(ent.r) * 0.5, 0.36, { color: c, rad: 1.3 });
  ents.schedule(ent, 0.4, () => {
    if (!to || !to.group) return;
    const dx = to.x - ent.x, dz = to.z - ent.z, n = Math.min(12, 2 + Math.round(Math.hypot(dx, dz)));
    for (let i = 1; i < n; i++) fx.glints(ent.x + (dx * i) / n, ent.y + 1.2 + Math.sin((i / n) * Math.PI) * 0.7, ent.z + (dz * i) / n, { color: c, n: 1, rad: 0.12, life: 0.35 + i * 0.04, size: 0.4, rise: 0.4 });
    playHeal(game, to);
    if (to.isMe || ent.own === ents.me?.id) sfx.play('heal');
  });
}

// 아리의 살 날리기: 붉은 살이 날아가 박히고, 풀릴 때까지 맞은 적의 둘레에 붉은 고리가 뛴다
export function playSal(game, ent, to, dur) {
  const { fx, ents, sfx } = game, c = '#ff5a8c', near = () => ents.me && Math.hypot(to.x - ents.me.x, to.z - ents.me.z) < 30;
  ent.r = ent.tr = Math.atan2(to.x - ent.x, to.z - ent.z);
  ent.model.play?.('castFwd', 0.8);
  fx.charge(ent.x + Math.sin(ent.r) * 0.5, ent.y + 1.4, ent.z + Math.cos(ent.r) * 0.5, 0.34, { color: c, rad: 1.2 });
  ents.schedule(ent, 0.36, () => {
    if (!to.group || to.dead) return;
    const R = (to.radius || 0.6) + 0.5, h = (to.height || 1.8) * 0.55;
    fx.arcBolt(ent.x, ent.y + 1.4, ent.z, to.x, to.y + h, to.z, { color: c, width: 0.4, life: 0.32 });
    if (near()) sfx.play('mbell', { rate: 0.8 });
    ents.schedule(to, 0.1, () => { fx.ringBB(to.x, to.y + h, to.z, { color: c, size: R * 2.2, life: 0.26 }); fx.shards(to.x, to.y + h, to.z, { color: c, color2: '#ffd0e0', n: 9, speed: 4.5, size: 0.18, gravity: 5, life: 0.6 }); });
    for (let i = 0; i < Math.floor(dur); i++) ents.schedule(to, 0.5 + i, () => { if (!to.dead) { fx.ring(to.x, to.z, { rad: R + 0.35, color: c, life: 0.6, width: 0.5, teeth: 9 }); fx.glints(to.x, to.y + h, to.z, { color: c, n: 3, rad: R * 0.8, life: 0.7, size: 0.34, rise: -0.8 }); } });
  });
}

// 채집·낚시 성공: 반짝이는 별
export function playSparkle(game, x, y, z, color = '#fff3b0') {
  const P = game.fx;
  P.glints(x, y, z, { color, n: 9, rad: 0.6, life: 0.85, size: 0.4, rise: 1.9 });
  P.glints(x, y + 0.15, z, { color: '#ffffff', n: 1, rad: 0.01, life: 0.5, size: 1.5, rise: 0.25, spread: 0 });   // 가운데 큰 별
  P.ringBB(x, y, z, { color, size: 1.7, life: 0.24 });
}

// 채집지를 두드렸을 때: 돌은 불꽃과 부스러기, 나무는 나뭇조각과 잎, 풀은 흙과 잎
export function nodeHit(game, node, ent, v) {
  const P = game.fx, kind = node.def?.kind, d = Math.hypot(node.x - ent.x, node.z - ent.z) || 1, k = 0.55, x = node.x + (ent.x - node.x) / d * k, z = node.z + (ent.z - node.z) / d * k, y = node.y + (kind === 'herb' ? 0.2 : kind === 'ore' ? 0.65 : 0.95);
  if (kind === 'ore') {
    P.shards(x, y, z, { color: '#b9bcc6', color2: '#7d808c', n: 5 + v * 4, speed: 4 + v, size: 0.13 });
    P.sparks?.(x, y, z, { color: '#ffd98a', n: 4 + v * 5, speed: 5 });
  } else if (kind === 'wood') {
    P.shards(x, y, z, { color: '#e0b77a', color2: '#a87842', n: 5 + v * 4, speed: 4, size: 0.12 });
    P.shards(node.x, node.y + 2.6, node.z, { color: '#7fae4e', color2: '#a8cc6a', n: 3 + v * 3, speed: 1.6, size: 0.14, gravity: 3, life: 1.3 });
  } else {
    P.shards(x, y, z, { color: '#8fcf5e', color2: '#c4e88a', n: 4 + v * 3, speed: 2.6, size: 0.12, gravity: 7 });
    P.dust(x, node.y, z, { n: 5, size: 0.4, speed: 1.4, ring: 0.2 });
  }
  if (v === 2) { P.ringBB(x, y, z, { color: '#fff0b8', size: 1.5, life: 0.2 }); P.glints(x, y, z, { color: '#ffe9a0', n: 5, rad: 0.35, life: 0.5, size: 0.3, rise: 1.2 }); game.cam.punch(-1.2); }
  node.jolt = 0.12 * v; game.cam.addShake(0.03 * v);
}

// 맞았을 때 화면 가장자리가 붉게 번쩍인다
let vig = null;
function hurtFlash(game, k) {
  if (!vig) {
    vig = document.createElement('div');
    vig.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse closest-side at center, rgba(255,40,30,0) 62%, rgba(255,40,30,0.5) 100%);box-shadow:inset 0 0 12vmin 2vmin rgba(255,40,30,0.5);';
    game.uiRoot.insertBefore(vig, game.uiRoot.firstChild);
  }
  vig.style.transition = 'none';
  vig.style.opacity = String(Math.min(1, 0.4 + k) * (game.state.run?.bimu ? 0.5 : 1));   // 비무는 쉴 새 없이 주고받으므로 덜 붉게
  void vig.offsetWidth;
  vig.style.transition = 'opacity 0.5s ease-out';
  vig.style.opacity = '0';
}
