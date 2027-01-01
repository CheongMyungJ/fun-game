// 내 캐릭터 조작: 이동·충돌, 콤보/스킬/회피, 조준 보조, 상호작용, 자동사냥, 자동 물약.
import { CURSE } from '@shared/curses.js';
import { GOGAE } from '@shared/gogae.js';
import { SKILLS, kitOf, skillDef } from '@shared/classes.js';
import { AWAKEN, AWAKEN_LV, SECOND_BASIC, SWAP } from '@shared/awaken.js';
import { buildAction, resolveAction, rankOf, traitOf } from '@shared/growth.js';
import { BIG, LIGHT } from '@shared/mudang.js';
import { BREATH, RUN_SPEED, COLD_SPEED, WADE_SPEED_MULT, MAX_WADE_DEPTH, DODGE, STAMINA_MAX, STAMINA_REGEN, MOVE_SEND_HZ, INTERACT_RANGE, POTION_CD, COMBAT } from '@shared/constants.js';
import { inBounds, fishingSpotAt, deckHeight, deckAt, STEP_UP, landNo, NODE_KIND_VERB } from '@shared/world.js';
import { ITEMS } from '@shared/items.js';
import { angleDiff, clamp } from '@shared/noise.js';
import { ST_STUN } from '@shared/protocol.js';
import { state, events, serverNow } from './state.js';
import { net } from './net.js';
import { heightAt, groundAt } from './engine/terrain.js';
import { resolveCollision } from './engine/scatter.js';
import { playAction, playDodge, playHeal, playSparkle, nodeHit } from './combatfx.js';
import { buzz } from './impact.js';
import { BEAT, judge } from '@shared/gathering.js';
import { WARY } from '@shared/horses.js';
import { HUNTBUG } from '@shared/bugs.js';
import { openPanel } from './ui/panels.js';
import { formCan } from '@shared/forms.js';
import { autoShy, stepsInto } from './shy.js';
import { GROUND, groundsAt, inGrounds, tourAt } from './ground.js';
import { canWalkStraight } from './pathfind.js';
import { RING } from '@shared/ring.js';

// 자동사냥이 새 기술을 쓰는 때. c: { me, tgt, dist, near(대상 둘레의 적 수), close(내 둘레의 적 수) }
const AUTO_WHEN = {
  mg_blink: (c) => traitOf(state.sk, 'mg_blink') === 1 && c.dist < 11 && c.dist > 6,
  ar_back: (c) => c.dist <= 6,
  sw_swords: (c) => c.tgt.strong || c.near >= 2,
  ar_trap: (c) => c.tgt.strong || c.near >= 2,
  ar_hawk: (c) => c.tgt.strong || c.near >= 2,
  mg_well: (c) => c.tgt.strong || c.near >= 2,
  mg_ward: (c) => c.me.hp < c.me.mhp * 0.65 || c.tgt.boss,
  as_decoy: (c) => c.me.hp < c.me.mhp * 0.55 || c.close >= 3,
  as_exec: (c) => c.tgt.hp < c.tgt.mhp * 0.4 || c.tgt.strong,
  sg_store: (c) => c.tgt.strong || c.near >= 2,
  ap_throw: (c) => c.tgt.strong || c.near >= 2,
  mf_twister: (c) => c.tgt.strong || c.near >= 2,
  mf_petal: (c) => c.tgt.strong || c.close >= 2 || c.me.hp < c.me.mhp * 0.6,
  mf_crane: (c) => c.tgt.strong || c.close >= 2,
  ac_bind: (c) => c.near >= 2,
  ac_hook: (c) => c.dist > 3,
  mu_dong: (c) => c.tgt.strong || c.near >= 2 || c.tgt.hp > c.tgt.mhp * 0.5,
  mu_yong: (c) => c.tgt.strong || c.near >= 2,
  mu_doll: (c) => c.me.hp < c.me.mhp * 0.7 || c.tgt.boss || c.close >= 3,
  mu_gut: (c) => c.tgt.strong || c.near >= 3,
  mb_plant: (c) => (c.tgt.strong || c.near >= 2) && c.poles < 3,
  mb_reap: (c) => c.poles >= 2 || c.close >= 3,
  mb_draw: (c) => c.tgt.strong || c.near >= 3,
};

const out2 = [0, 0];
const mv2 = [0, 0];
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;

export class PlayerController {
  constructor(game) {
    this.game = game;
    this.ent = null;
    this.cls = null;
    this.t = 0;
    this.reset();
  }

  reset() {
    this.action = null;        // { def, k, t, r, lunge }
    this.buffer = null;        // 선입력 { type:'basic'|'skill'|'dodge', k }
    this.dodge = null;         // { t, r }
    this.autoRollAt = -99;     // 자동사냥이 마지막으로 구른 때
    this.comboStep = 0; this.comboExpire = 0;
    this.attackHeld = false;
    this.target = null; this.spent = null;
    this.moveYaw = 0; this.inputMoving = false;
    this.rv = 0;               // 말을 탔을 때의 빠르기(말이 향한 쪽으로)
    this.vx = 0; this.vz = 0;  // 지금 달리는 속도(순간에 붙었다 떨어지지 않게 부드럽게 바뀐다)
    this.gather = null;        // { id, t, dur }
    this.fishing = null;       // { state:'wait'|'bite', until }
    this.interactTarget = null;
    this.sendAcc = 0; this.lastSent = { x: 0, z: 0, r: 0, m: 0 };
    this.checkAcc = 0; this.potAcc = 0;
    this.autoTarget = null; this.autoAnchor = null; this.autoPauseUntil = 0;
    this._auto = { move: null, attack: false, skill: null };
  }

  bind(ent) {
    this.reset();
    this.ent = ent;
    this.stance(ent.two || 0);
    this.lastSent = { x: ent.x, z: ent.z, r: ent.r, m: 0 };
  }

  // 지금 쥔 무기. two: 둘째 무기인가(직업 각성)
  stance(two) {
    state.me.two = two;
    this.cls = kitOf(state.me.classId, two);
    if (this.ent.beast === 'beom') this.cls = kitOf('beom', 0);      // 범의 몸으로는 발톱을 쓴다
    this.comboStep = 0;
    this.game.ents.setStance(this.ent, two);
    events.emit('stance', two);
  }
  // 짐승의 몸을 입고 벗을 때
  beast(f) { this.cls = f === 'beom' ? kitOf('beom', 0) : kitOf(state.me.classId, state.me.two); this.comboStep = 0; this.attackHeld = false; events.emit('stance', state.me.two); }
  canTwo() { return !!(state.me.awk?.on || state.run?.seize); }

  // 재사용 대기를 재는 이름(무기 바꾸기 둘은 하나를 함께 쓴다)
  cdLeft(k) { return (state.cds[SKILLS[k]?.cdk || k] || 0) - serverNow(); }
  // 단련과 비결을 입힌 실제 동작
  actionOf(k) { return buildAction(this.cls.id, k, state.sk); }
  dodgeCost() { return DODGE.cost * (state.eq.feet?.u === 'feather' ? 0.7 : 1) * (1 + CURSE.heavy * (state.run?.cu?.heavy || 0)); }
  cancelAt(a) { return a.def.cancel ?? a.def.dur * 0.75; }

  // ---------------------------------------------------------- 매 프레임
  update(dt) {
    const ent = this.ent, me = state.me;
    if (!ent || !me) return;
    this.t += dt; this.dtNow = dt; this.face = '';
    const F = this.game.forms;
    if (me.sta < STAMINA_MAX && !F.tired) me.sta = Math.min(STAMINA_MAX, me.sta + STAMINA_REGEN * (1 + (me.mods?.sta || 0)) * dt);
    if (me.dead) { ent.model.setMove(0); this.vx = this.vz = this.rv = 0; this.drag = null; return; }
    if (ent.leap || this.game.sights.play?.k === 'fly') { this.aloft(dt); return; }
    if (this.game.sights.lock || this.game.acts.lock) { this.vx = this.vz = 0; this.action = this.dodge = this.buffer = null; ent.model.setMove(0); this.sendMove(dt, false); this._late(dt); return; }      // 연을 날리거나 모래를 쌓는 동안
    if (this.drag) { this._drag(dt); return; }

    const mv = this.game.input.getMove(mv2);
    if (this.game.angler.fighting) { this.game.angler.steer(mv[0]); mv[0] = 0; mv[1] = 0; }
    if (this.stunned() || this.game.brush.on || this.game.hands || this.game.dun.stage?.cine || this.game.arena.locked || this.game.vil.locked) { mv[0] = 0; mv[1] = 0; this.buffer = null; }   // 기절한 동안 움직이면 서버가 계속 되돌린다
    const camYaw = this.game.cam.yaw;
    let wx = Math.sin(camYaw) * mv[1] - Math.cos(camYaw) * mv[0];
    let wz = Math.cos(camYaw) * mv[1] + Math.sin(camYaw) * mv[0];
    const manual = mv[0] !== 0 || mv[1] !== 0;

    let cmd = null;
    const nav = this.game.nav;
    if (this.stunned()) cmd = null;
    else if (nav.active) {
      if (manual || (this.attackHeld && !nav.picking)) nav.stop();
      else if (!this.attackHeld) cmd = nav.think(dt);
    } else if (state.auto) {
      if (manual || this.attackHeld) {
        this.autoPauseUntil = this.t + 1.0;
        const A = this.autoAnchor; if (A && Math.hypot(A.x - ent.x, A.z - ent.z) > 24) this.autoAnchor = this.autoTarget = null;      // 손으로 멀리 옮겨 갔으면 거기서부터 사냥한다
      }
      else if (this.t >= this.autoPauseUntil && !this.game.dream.hush) cmd = this.autoThink();
    }
    if (cmd && cmd.move) { wx = cmd.move[0]; wz = cmd.move[1]; }
    const mag = Math.min(1, Math.hypot(wx, wz));
    const moving = mag > 0.01;
    this.inputMoving = moving;
    if (moving && this.gripping) this.game.dun.titan.grip(false);
    this.moveYaw = moving ? Math.atan2(wx, wz) : ent.r;
    this.face = manual ? 'hand' : moving && nav.active ? 'walk' : moving || this.action || state.auto ? 'fight' : '';      // 화면 따라 돌기(engine/camera.js)

    if (this.game.inn.sit) { if (moving) this.game.inn.stand(); else { ent.model.setMove(0); this.sendMove(dt, false); this._late(dt); return; } }
    if (this.game.home.sit) { if (moving) this.game.home.stand(); else { ent.model.setMove(0); this.sendMove(dt, false); this._late(dt); return; } }
    if (moving && this.gather) { net.send({ t: 'gatherCancel' }); this.endGather(); }
    if (moving && this.fishing) { net.send({ t: 'fishCancel' }); this.endFishing(); }
    if (this.gather?.beats) this._beat();
    if (this.gather) {
      this.gather.t += dt;
      if (this.gather.t > this.gather.dur + 2) this.endGather();
    }

    let speed = 0;
    if (this.dodge) {
      const d = this.dodge;
      const step = Math.max(0, Math.min(dt, DODGE.dur - d.t));
      d.t += dt;
      const v = DODGE.dist / DODGE.dur;
      this.moveBy(Math.sin(d.r) * v * step, Math.cos(d.r) * v * step);
      if (d.t >= DODGE.dur) {
        this.dodge = null;
        if (moving) { this.vx = Math.sin(this.moveYaw) * RUN_SPEED * 0.8; this.vz = Math.cos(this.moveYaw) * RUN_SPEED * 0.8; }     // 구른 힘으로 그대로 달려 나간다
        if (this.buffer) { const b = this.buffer; this.buffer = null; this.exec(b); }
      }
    } else if (this.action) {
      const a = this.action, t0 = a.t;
      a.t += dt;
      const m = a.lunge || a.def.move;
      if (m) {
        if (m.blink) {
          if (t0 <= m.t0 && a.t > m.t0) this.moveBy(Math.sin(a.r) * m.dist, Math.cos(a.r) * m.dist);
        } else {
          const s = clamp(a.t, m.t0, m.t1) - clamp(t0, m.t0, m.t1);
          if (s > 0) { const v = m.dist / (m.t1 - m.t0); this.moveBy(Math.sin(a.r) * v * s, Math.cos(a.r) * v * s); }
        }
      }
      if (this.buffer?.type === 'swap' && a.t >= SWAP.early + 0.03) { this.buffer = null; this.trySwap(); }
      else if (a.t >= this.cancelAt(a)) {
        if (this.buffer) { const b = this.buffer; this.buffer = null; this.action = null; this.exec(b); }
        else if (moving) { this.action = null; ent.model.stop(); }
        else if (a.t >= a.def.dur) this.action = null;
      }
    }

    let own = -1;
    if (ent.horse) speed = this.rideStep(dt, moving, mag, cmd);
    else if (ent.beast && !this.dodge && !this.action && (own = F.flow(dt, moving, mag)) >= 0) speed = own;
    else if (!this.dodge && !this.action) {
      const pace = this.game.acts.walk ? this.game.acts.play.pace ?? 1 : 1, run = moving && !this.gather && !this.fishing && pace > 0, RUN = (ent.beast ? F.run(ent) : RUN_SPEED) * (pace || 1);
      let tx = 0, tz = 0;
      if (run) {
        const wade = heightAt(ent.x, ent.z) < -0.35 && deckHeight(ent.x, ent.z) === -Infinity ? WADE_SPEED_MULT : 1;
        // 들말이나 풀벌레 가까이에서는 막대를 끝까지 밀지 않는 한 놀라지 않을 만큼 살금살금 걷는다
        const hush = mag >= 0.9 ? 0 : this.game.riding.near ? WARY.calm - 0.25 : this.game.netting.near && !this.target ? HUNTBUG.walk - 0.3 : 0;
        const chill = ent.coldUntil > this.game.ents.clock ? COLD_SPEED : 1;
        const sp = chill * RUN * (hush ? Math.min(mag, hush / RUN_SPEED) : mag) * wade;
        tx = Math.sin(this.moveYaw) * sp; tz = Math.cos(this.moveYaw) * sp;
        ent.r += angleDiff(this.moveYaw, ent.r) * (1 - Math.exp(-dt * (ent.beast ? 9 : 13)));
      }
      const icy = this.game.dream.has?.ice, k = 1 - Math.exp(-dt * (icy ? (run ? 2.6 : 1.7) : run ? ent.beast ? 8 : 15 : ent.beast ? 14 : 24));       // 얼음판에서는 미끄러진다
      this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k;
      let v = Math.hypot(this.vx, this.vz);
      if (!run && (v < 0.5 || this.gather || this.fishing || this.stunned())) v = this.vx = this.vz = 0;
      if (v > 0) { this.moveBy(this.vx * dt, this.vz * dt); speed = Math.min(1, v / RUN); }
      if (cmd && cmd.skill) this.trySkill(cmd.skill, true);
      else if (this.attackHeld || (cmd && cmd.attack)) this.tryBasic();
    } else if (this.action && !this.buffer) {
      if (cmd && cmd.skill) this.buffer = { type: 'skill', k: cmd.skill, auto: true };
      else if (this.attackHeld || (cmd && cmd.attack)) this.buffer = { type: 'basic' };
    }

    if (this.dodge || this.action) this.vx = this.vz = 0;
    if (ent.horse) ent.horse.setMove(speed); else ent.model.setMove(speed);
    ent.tx = ent.x; ent.tz = ent.z; ent.tr = ent.r;
    me.x = ent.x; me.z = ent.z; me.r = ent.r;
    this.sendMove(dt, speed > 0 || !!this.dodge);
    this._late(dt);
  }
  _late(dt) {
    this.checkAcc += dt;
    if (this.checkAcc > 0.15) { this.checkAcc = 0; this.updateInteract(); }
    this.potAcc += dt;
    if (this.potAcc > 0.4) { this.potAcc = 0; this.autoPotion(); }
  }

  // ---------------------------------------------------------- 말 위에서
  // 말은 몸이 향한 쪽으로만 나아간다. 빠를수록 크게 돌고, 뒤로 돌 때는 속도를 늦춘다
  rideStep(dt, moving, mag, cmd) {
    if (this.ent.horse.van) return this.game.caravan.drive(dt, moving, mag);
    const ent = this.ent, top = this.game.riding.speed();
    let want = 0;
    if (moving) {
      const off = angleDiff(this.moveYaw, ent.r), k = Math.min(1, this.rv / top), rate = 7 - 3.4 * k;
      ent.r += clamp(off * (1 - Math.exp(-dt * 9)), -rate * dt, rate * dt);
      const wade = heightAt(ent.x, ent.z) < -0.35 && deckHeight(ent.x, ent.z) === -Infinity ? WADE_SPEED_MULT : 1;
      want = top * mag * wade * Math.max(0.12, Math.cos(Math.min(Math.PI / 2, Math.abs(off) * 0.85)));
    }
    this.rv += clamp(want - this.rv, -(moving ? 13 : 17) * dt, 10 * dt);
    if (this.rv < 0.05) this.rv = 0;
    this.vx = Math.sin(ent.r) * this.rv; this.vz = Math.cos(ent.r) * this.rv;
    if (this.rv > 0) {
      const x = ent.x, z = ent.z, d = this.rv * dt;
      this.moveBy(this.vx * dt, this.vz * dt);
      if (Math.hypot(ent.x - x, ent.z - z) < d * 0.5) this.rv *= Math.exp(-dt * 14);      // 막히면 선다
    }
    if (this.attackHeld || (cmd && (cmd.attack || cmd.skill))) { if (cmd?.skill) this.trySkill(cmd.skill, true); else this.tryBasic(); }
    return this.rv > 0.2 ? Math.max(0.05, this.rv / 10) : 0;
  }
  // 내려선 뒤 달리던 힘을 조금 남긴다
  landed() { const k = Math.min(1, 4 / Math.max(4, this.rv)); this.vx *= k; this.vz *= k; this.rv = 0; }

  // ---------------------------------------------------------- 이동·충돌
  passable(x0, z0, x1, z1) {
    if (!inBounds(x1, z1)) return false;
    const g1 = groundAt(x1, z1);
    const f = this.ent.beast;
    if (f && !formCan(f, landNo(z0), x1, z1)) return false;
    if (g1 < -(MAX_WADE_DEPTH - 0.15) && f !== 'su' || !this.game.dun.walk(x0, z0, x1, z1)) return false;
    const d = Math.hypot(x1 - x0, z1 - z0);
    const up = g1 - groundAt(x0, z0); if (d > 0.01 && up / d > (f === 'beom' ? 2.3 : 1.6) && !(up <= STEP_UP && deckAt(x1, z1) === g1)) return false;   // 너무 가파른 오르막(다리 옆은 한 걸음에 올라선다)
    return true;
  }

  // 나무·건물, 굳은 기물에서 밀려난 자리를 out2 에 담는다
  collide(x, z) {
    const rad = this.ent.horse ? 0.6 : 0.42;
    if (state.room) { this.game.home.collide(x, z, rad, out2); return; }
    resolveCollision(x, z, rad, out2);
    if (this.game.ents.props.size) this.game.dun.push(out2[0], out2[1], rad, out2);
    this.game.nm.push(out2, rad); this.game.fest.push(out2, rad); this.game.caravan.push(out2, rad); this.game.vil.push(out2, rad);
    this.game.dun.stage?.push(out2);
  }
  moveBy(dx, dz) {
    const ent = this.ent;
    const len = Math.hypot(dx, dz);
    if (len < 1e-5) return;
    const steps = Math.max(1, Math.ceil(len / 0.5));
    const sx = dx / steps, sz = dz / steps;
    for (let i = 0; i < steps; i++) {
      this.collide(ent.x + sx, ent.z + sz);
      if (this.passable(ent.x, ent.z, out2[0], out2[1])) { ent.x = out2[0]; ent.z = out2[1]; continue; }
      this.collide(ent.x + sx, ent.z);
      if (this.passable(ent.x, ent.z, out2[0], out2[1])) { ent.x = out2[0]; ent.z = out2[1]; continue; }
      this.collide(ent.x, ent.z + sz);
      if (this.passable(ent.x, ent.z, out2[0], out2[1])) { ent.x = out2[0]; ent.z = out2[1]; continue; }
      break;
    }
    // 비무장의 흰 줄 밖으로는 나가지 않는다
    if (state.run?.bimu) { const x = ent.x - RING.x, z = ent.z - RING.z, d = Math.hypot(x, z), R = RING.r - 0.35; if (d > R) { ent.x = RING.x + (x / d) * R; ent.z = RING.z + (z / d) * R; } }
    { const v = state.run?.gg ? this.game.gogae?.v : state.run?.gwi ? this.game.gwimun?.v : null; if (v) { const x = ent.x - v.x, z = ent.z - v.z, d = Math.hypot(x, z), R = GOGAE.R; if (d > R && d < R + 12) { ent.x = v.x + (x / d) * R; ent.z = v.z + (z / d) * R; } } }
  }

  sendMove(dt, moving) {
    this.sendAcc += dt;
    if (this.sendAcc < 1 / MOVE_SEND_HZ) return;
    this.sendAcc = 0;
    const ent = this.ent, ls = this.lastSent, m = moving ? 1 : 0, y = ent.beast ? this.game.forms.sendY() : undefined;
    if (y === ls.y && Math.abs(ent.x - ls.x) < 0.02 && Math.abs(ent.z - ls.z) < 0.02 && Math.abs(angleDiff(ent.r, ls.r)) < 0.04 && m === ls.m) return;
    ls.x = ent.x; ls.z = ent.z; ls.r = ent.r; ls.m = m; ls.y = y;
    net.send({ t: 'mv', x: r2(ent.x), z: r2(ent.z), r: r3(ent.r), m, y });
  }

  // 서버의 강제 위치 보정
  forcePos(x, z, r) {
    const ent = this.ent, far = Math.hypot(x - ent.x, z - ent.z) > 8;
    ent.x = ent.tx = x; ent.z = ent.tz = z;
    if (state.me) { state.me.x = x; state.me.z = z; }        // 뒤이어 길을 다시 찾을 때 옛 자리에서 시작하지 않게
    if (r !== undefined) ent.r = ent.tr = r;
    this.action = null; this.dodge = null; this.buffer = null; this.vx = this.vz = 0; this.rv *= 0.4;
    this.lastSent = { x, z, r: ent.r, m: -1 }; this.drag = null; ent.jump = null;   // -1: 옮겨진 자리를 한 번 되알린다. 오가던 옛 위치를 서버가 뒤늦게 받아들였을 수 있다
    if (far || !ent.beast) ent.altY = undefined;
    if (far) this.autoAnchor = this.autoTarget = null;      // 다른 곳으로 옮겨졌으면 자동사냥도 선 자리에서 새로 시작한다
    if (far) this.game.cam.initialized = false;   // 조금 바로잡힌 것으로 화면이 튀지 않게
  }

  // 섬거북의 등을 오르내리는 동안: 몸은 titanfight.js 가 옮기고 손은 쓸 수 없다
  aloft(dt) {
    const ent = this.ent, me = state.me;
    this.vx = this.vz = 0; this.action = this.dodge = this.buffer = this.drag = null; ent.model.setMove(0);
    me.x = ent.x; me.z = ent.z; me.r = ent.r; this.lastSent = { x: ent.x, z: ent.z, r: ent.r, m: 0 };
    this._late(dt);
  }

  // 닻에 걸려 끌려간다. 그동안은 손을 쓸 수 없고, 끝난 자리는 서버가 정한 곳이다
  pull(x, z, dur) {
    const ent = this.ent;
    this.cancelChannel(); this.action = this.dodge = this.buffer = null; this.vx = this.vz = 0; ent.model.stop?.();
    this.drag = { t: 0, dur: Math.max(0.05, dur), x0: ent.x, z0: ent.z, x1: x, z1: z };
  }
  _drag(dt) {
    const d = this.drag, ent = this.ent, me = state.me, u = Math.min(1, (d.t += dt) / d.dur), k = u * u * (3 - 2 * u);
    ent.x = ent.tx = me.x = d.x0 + (d.x1 - d.x0) * k; ent.z = ent.tz = me.z = d.z0 + (d.z1 - d.z0) * k; ent.model.setMove(0);
    if (u >= 1) { this.drag = null; this.lastSent = { x: d.x1, z: d.z1, r: ent.r, m: 0 }; }
    this._late(dt);
  }

  // ---------------------------------------------------------- 전투 입력
  exec(b) {
    if (b.type === 'basic') this.tryBasic();
    else if (b.type === 'skill') this.trySkill(b.k, b.auto);
    else if (b.type === 'swap') this.trySwap();
    else if (b.type === 'dodge') this.tryDodge();
  }

  busy() { return this.action && this.action.t < this.cancelAt(this.action); }

  tryBasic() {
    if (this.ent.jump || this.game.brush.on || this.ent.beast && this.ent.beast !== 'beom') return false;
    if (state.me.dead || this.stunned() || state.room) return false;
    if (this.dodge || this.busy()) { this.buffer = { type: 'basic' }; return false; }
    if (this.t > this.comboExpire) this.comboStep = 0;
    const step = this.comboStep, n = this.cls.basic.length;
    if (!this.startAction('b' + (step + (this.cls.two ? SECOND_BASIC : 0)))) return false;
    this.comboStep = (step + 1) % n;
    this.comboExpire = this.t + this.cls.basic[step].dur + 0.55;
    return true;
  }

  trySkillIndex(i) { return !!this.cls.skills[i] && this.trySkill(this.cls.skills[i]); }
  tryUlt() { return this.trySkill(this.cls.ult); }

  // 무기를 바꿔 쥔다. 휘두르던 동작을 끊고 바로 들어갈 수 있다
  trySwap() {
    const me = state.me;
    if (this.ent.beast) return false;
    if (me.dead || this.stunned() || state.room) return false;
    if (!this.canTwo()) { events.emit('sys', { text: `${AWAKEN[me.classId].wname}의 길은 레벨 ${AWAKEN_LV}에 각성 임무를 마치면 열립니다.`, kind: 'info' }); return false; }
    if (this.cdLeft('swap') > 0) return false;
    if (this.dodge || (this.action && this.busy() && this.action.t < SWAP.early + 0.03)) { this.buffer = { type: 'swap' }; return false; }
    return this.startAction(AWAKEN[me.classId].swap[this.cls.two ? 0 : 1]);
  }

  // auto: 자동 사냥이 고른 기술. 그사이 쓸 수 없게 되었어도 말없이 넘어간다
  trySkill(k, auto = false) {
    if (this.ent.jump || this.game.brush.on || this.ent.beast && this.ent.beast !== 'beom') return false;
    const me = state.me, base = skillDef(k), def = base && this.actionOf(k);
    if (!def || me.dead || this.stunned() || state.room) return false;
    if (def.swap !== undefined) return this.trySwap();
    if (me.lv < def.lv && !(def.ult && state.run?.pro)) { events.emit('sys', { text: `${def.name}: 레벨 ${def.lv}에 배웁니다.`, kind: 'info' }); return false; }
    if (def.ult && me.rage < COMBAT.rageMax) { if (!auto) events.emit('sys', { text: '기세가 가득 차야 필살기를 쓸 수 있습니다.', kind: 'info' }); return false; }
    if (this.cdLeft(k) > 0) return false;
    if (me.mp < def.mp) { if (!auto) events.emit('sys', { text: '내공이 부족합니다.', kind: 'warn' }); return false; }
    if (this.dodge || this.busy()) { this.buffer = { type: 'skill', k, auto }; return false; }
    return this.startAction(k, auto);
  }

  pickTarget(maxRange, yaw) {
    const ent = this.ent, ents = this.game.ents;
    let t = this.target;
    if (t && (t.dead || ents.get(t.id) !== t || Math.hypot(t.x - ent.x, t.z - ent.z) - t.radius > maxRange)) t = null;
    if (t && this.inputMoving && Math.abs(angleDiff(Math.atan2(t.x - ent.x, t.z - ent.z), yaw)) > 1.8) t = null;
    if (!t) t = ents.nearestEnemy(ent.x, ent.z, maxRange, this.inputMoving ? { dirYaw: yaw, cone: 1.15 } : { dirYaw: ent.r, cone: Math.PI });
    return t;
  }

  startAction(k, auto = false) {
    if (this.game.arena.locked || this.game.vil.locked) return false;
    const ent = this.ent, me = state.me;
    let def = this.actionOf(k);
    if (!def || this.game.hands) return false;
    if (def.god && this.game.arts.stand.lights(ent.id)?.g.length >= LIGHT.need) def = resolveAction(this.cls.id, k, rankOf(state.sk, k), (traitOf(state.sk, k) || 0) + BIG);      // 신불이 다 켜져 큰 신이 내려온다
    this.cancelChannel();
    this.game.riding.off();
    const was = me.two || 0;
    if (def.swap !== undefined) this.stance(def.swap);
    let r = this.inputMoving ? this.moveYaw : ent.r;
    let d, lunge = null, leap = null, seek = null;
    const blink = def.move && def.move.blink;
    const h0 = def.hits[0];
    const reach = def.basic ? (h0.range || this.cls.range) : def.range;
    if (!blink && reach > 0) {
      const tgt = this.pickTarget(reach + (this.cls.range < 5 ? 3.2 : 4), r);
      if (tgt) {
        const dx = tgt.x - ent.x, dz = tgt.z - ent.z, dist = Math.hypot(dx, dz);
        r = Math.atan2(dx, dz);
        this.target = tgt;
        if (def.aim === 'seek') seek = tgt;
        if (def.aim === 'ground') d = clamp(dist, 1.5, def.aimMax || 15);
        if ((def.basic || !def.move) && !seek && (h0?.shape === 'arc' || (def.basic && h0.shape === 'rect'))) {      // 한 걸음 모자라면 다가붙으며 벤다
          const gap = dist - tgt.radius - ((h0.range || h0.len) - 0.7);
          if (gap > 0.15 && gap < 3.4) lunge = { dist: Math.min(gap, 2.6), t0: 0, t1: 0.1 };
        }
        // 뛰어올라 내려찍기: 상대를 뛰어넘지 않고 칼이 닿는 자리에 내려선다
        if ((def.anim === 'leapSmash' || def.anim === 'pVault' || def.anim === 'mRide') && def.move) leap = { ...def.move, dist: clamp(dist - tgt.radius - 1.2, 0, def.move.dist) };
      }
    }
    if (def.aim === 'ground' && d === undefined) d = def.aimDefault || 8;
    if (lunge && def.move && def.move.dist >= lunge.dist) lunge = null;

    const msg = { t: 'cast', k, x: r2(ent.x), z: r2(ent.z), r: r3(r) }; if (auto) msg.au = 1;      // 자동 사냥이 쓴 기술(합동기의 힘이 조금 덜하다)
    if (seek) {
      // 적의 등 뒤로(front: 코앞으로) 옮겨 가 마주 선다. 막힌 곳이면 갈 수 있는 데까지만
      const x0 = ent.x, z0 = ent.z, gap = seek.radius + (def.front ? 1.5 : 1.15);
      let bx = seek.x - Math.sin(seek.r) * gap, bz = seek.z - Math.cos(seek.r) * gap;
      if (def.front || Math.hypot(bx - x0, bz - z0) > def.aimMax) { bx = seek.x - Math.sin(r) * gap; bz = seek.z - Math.cos(r) * gap; }
      this.moveBy(bx - x0, bz - z0);
      if (Math.hypot(ent.x - bx, ent.z - bz) > 1.2) { ent.x = x0; ent.z = z0; this.moveBy(seek.x - Math.sin(r) * gap - x0, seek.z - Math.cos(r) * gap - z0); }
      d = Math.hypot(ent.x - x0, ent.z - z0);
      r = msg.r = r3(Math.atan2(seek.x - ent.x, seek.z - ent.z));
      ent.fromX = x0; ent.fromZ = z0;
    }
    if (d !== undefined) msg.d = r2(d);
    net.send(msg);
    if (seek) { net.send({ t: 'mv', x: r2(ent.x), z: r2(ent.z), r: r3(r), m: 1 }); this.lastSent = { x: ent.x, z: ent.z, r, m: 1 }; }
    this.action = { def, k, t: 0, r, lunge: leap || lunge };
    ent.r = r;
    if (!def.basic) {
      const ck = def.cdk || k;
      this.spent = { k, ck, was, cd: state.cds[ck] || 0, mp: def.mp, rage: def.ult ? me.rage : 0 };   // 서버가 거절하면 되돌린다
      state.cds[ck] = serverNow() + def.cd * (def.ult ? 1 : 1 - Math.min(0.45, me.mods?.cdr || 0)) * 1000;
      if (def.ult) me.rage = 0;
      me.mp = Math.max(0, me.mp - def.mp);
      events.emit('cd', { k: ck });
      events.emit('me', {});
    }
    playAction(this.game, ent, this.cls, def, r, d);
    return true;
  }

  // 서버가 시전을 거부했을 때
  castDenied(k, why) {
    if (this.action && this.action.k === k) { this.action.cut = true; this.action = null; this.ent.model.stop(); }
    const s = this.spent, me = state.me, def = this.actionOf(k);
    // 쥔 무기가 서버와 어긋났으면 맞춘다
    if (def && why !== 'none' && (def.swap !== undefined || why === 'two')) { const to = !this.canTwo() ? 0 : def.swap === undefined ? (def.two ? 0 : 1) : why === 'two' ? def.swap : s?.k === k ? s.was : 1 - def.swap; if (to !== (me.two || 0)) this.stance(to); }
    if (s?.k !== k) return;
    this.spent = null;
    if (why !== 'cd') state.cds[s.ck] = s.cd;     // 'cd' 는 서버가 남은 시간을 따로 알려 준다
    if (why !== 'mp') me.mp = Math.min(me.mmp, me.mp + s.mp);
    if (why !== 'rage') me.rage = Math.max(me.rage, s.rage);
    events.emit('cd', { k: s.ck });
    events.emit('me', {});
  }

  stunned() { return !!(this.ent.st & ST_STUN); }

  tryDodge() {
    const me = state.me, ent = this.ent;
    if (this.game.arena.locked || this.game.vil.locked) return false;
    if (me.dead || this.dodge || this.stunned() || this.game.hands || ent.jump || ent.altY !== undefined || this.game.brush.on) return false;
    if (ent.horse) return this.game.riding.dash();
    const cost = this.dodgeCost();
    if (me.sta < cost) { events.emit('nosta', {}); return false; }
    this.cancelChannel();
    if (this.action && this.busy()) this.action.cut = true;      // 서버도 아직 안 나간 판정을 끊는다
    this.action = null; this.buffer = null;
    const r = this.inputMoving ? this.moveYaw : ent.r;
    this.dodge = { t: 0, r };
    ent.r = r;
    me.sta -= cost;
    net.send({ t: 'dodge', x: r2(ent.x), z: r2(ent.z), r: r3(r) });
    ent.model.play('dodge', DODGE.dur);
    playDodge(this.game, ent, r);
    this.game.sfx.play('dodge');
    events.emit('me', {});
    return true;
  }

  // ---------------------------------------------------------- 상호작용 (대화/채집/낚시)
  updateInteract() {
    const ent = this.ent;
    let it = null;
    if (this.game.hands || this.game.acts.on || ent.horse?.van) it = null;
    else if (state.room) it = this.game.home.interact(ent);
    else if (this.fishing) it = this.fishing.state === 'wait' ? { type: 'reel', label: '거두기', icon: 'hook' } : null;
    else if (this.gather) it = { type: 'stop', label: '그만', icon: 'hand' };
    else if (this.game.brush.on) it = null;
    else if (it = this.game.forms.interact(ent)) { if (!it.type) it = null; }
    else if (it = this.game.vil.interact(ent)) { /* 문파 마을의 북·알림판·대장간, 마을 터의 문 */ }
    else if (!state.run && (it = this.game.home.gate(ent))) { /* 우리 집 대문 앞 */ }
    else if (it = this.game.inn.interact(ent)) { /* 주막의 자리 */ }
    else {
      let near = this.game.ents.nearestInteract(ent.x, ent.z, INTERACT_RANGE);
      if (near?.npc?.inn !== undefined && this.game.inn.at?.i !== near.npc.inn) near = null;       // 주막 벽 너머
      if (near && near.kind === 'o') it = { type: 'prop', ent: near, label: near.mid === 'gv_slot' && near.s ? '덧대기' : near.look.verb || '살피기', icon: near.look.icon || 'hand' };
      else if (near && near.kind === 'h') it = { type: 'tame', ent: near, label: '길들이기', icon: 'rein' };
      else if (near && near.kind === 'npc') it = { type: 'npc', ent: near, label: '대화', icon: 'chat' };
      else if (near) it = { type: 'node', ent: near, label: NODE_KIND_VERB[near.def.kind] || '채집', icon: { herb: 'herb', ore: 'pick', chest: 'chest' }[near.def.kind] || 'axe' };
      else if (heightAt(ent.x, ent.z) > -0.3 || deckHeight(ent.x, ent.z) > -Infinity) {
        const spot = !state.run && fishingSpotAt(ent.x, ent.z);
        if (spot) it = { type: 'fish', spot, label: '낚시', icon: 'hook' };
      }
    }
    if (this.game.acts.on || ent.horse?.van) it = null;
    else if ((!it || it.type === 'fish') && !this.fishing && !this.game.brush.on) it = this.game.fold.interact(ent) || this.game.tg.interact(ent) || this.game.nm.interact(ent) || this.game.fest.interact(ent) || this.game.caravan.shop(ent) || this.game.sights.interact(ent) || (!it && this.game.trace.interact(ent)) || it;
    else if (it?.type === 'node' && Math.hypot(it.ent.x - ent.x, it.ent.z - ent.z) > 1.7) it = this.game.sights.interact(ent) || it;       // 볼거리 앞의 풀과 돌은 바싹 다가섰을 때만
    if (!this.gather && !this.fishing && !this.game.hands && !this.game.acts.on && !ent.beast) it = this.game.caravan.interact(ent) || it;
    if (!it && !this.game.acts.on && !this.fishing && !this.game.hands && !ent.beast && !ent.horse?.van) it = this.game.tale.interact();      // 입질이 왔을 때 ‘이야기’ 단추가 튀어나오지 않게
    if (!this.game.acts.on && !this.fishing && !this.gather && !this.game.hands && !this.game.brush.on && !ent.beast && !ent.horse?.van && (!it || it.type !== 'npc')) it = this.game.eosa.interact(ent) || this.game.pets.interact(ent) || it;
    const key = it ? it.type + ':' + (it.ent ? it.ent.id : it.key || '') + ':' + it.label : '';
    if (key !== this._itKey) { this._itKey = key; this.interactTarget = it; events.emit('interact', it); }
    else this.interactTarget = it;
  }

  interact() {
    const it = this.interactTarget, ent = this.ent;
    if (!it || state.me.dead) return;
    if (it.type === 'form') { this.attackHeld = false; this.game.forms.act(it); return; }
    if (it.type === 'home') { this.attackHeld = false; this.game.home.act(it); return; }
    if (it.type === 'gv') { this.attackHeld = false; this.game.vil.act(it); return; }
    if (it.type === 'fold') { this.attackHeld = false; this.game.input.reset(); this.game.sfx.play('ui'); openPanel('fold'); return; }
    if (it.type === 'tg') { this.attackHeld = false; this.game.input.reset(); this.game.sfx.play('ui'); openPanel('sangun'); return; }
    if (it.type === 'nm') { this.attackHeld = false; this.game.input.reset(); this.game.sfx.play('ui'); this.game.nm.open(it.key); return; }
    if (it.type === 'fest') { this.attackHeld = false; this.game.input.reset(); this.game.sfx.play('ui'); this.game.fest.open(it.key); return; }
    if (it.type === 'van') { this.game.caravan.act(it); return; }
    if (it.type === 'sight') { this.attackHeld = false; this.game.sights.act(it); return; }
    if (it.type === 'soul') { if (this.busy() || this.dodge) return; this.attackHeld = false; this.game.riding.off(); this.game.trace.soothe(it.key); return; }
    if (it.type === 'tale') { this.attackHeld = false; this.game.sfx.play('ui'); this.game.tale.talk(it.key); return; }
    if (it.type === 'eosa') { this.attackHeld = false; this.game.eosa.act(it); return; }
    if (it.type === 'pet') { this.attackHeld = false; this.game.pets.begin(it.ent); return; }
    if (it.type === 'inn') { this.attackHeld = false; this.game.inn.act(it); return; }
    if (it.type === 'reel') {
      net.send({ t: 'fishCancel' }); this.endFishing();
    } else if (it.type === 'stop') {
      net.send({ t: 'gatherCancel' }); this.endGather();
    } else if (it.type === 'npc') {
      this.game.input.reset();
      this.attackHeld = false;
      ent.r = Math.atan2(it.ent.x - ent.x, it.ent.z - ent.z);
      this.game.forms.meet(it.ent);
      openPanel('talk', it.ent.npc.id); this.game.ents.greet(it.ent.npc.id);
      this.game.sfx.play('ui');
    } else if (it.type === 'tame') {
      if (this.busy() || this.dodge) return;
      this.game.riding.start(it.ent);
    } else if (it.type === 'prop') {
      if (this.busy() || this.dodge) return;
      this.game.riding.off();
      ent.r = Math.atan2(it.ent.x - ent.x, it.ent.z - ent.z);
      net.send({ t: 'touch', id: it.ent.id });
      this.game.sfx.play('ui');
    } else if (it.type === 'node') {
      if (this.busy() || this.dodge) return;
      this.gatherNode(it.ent);
    } else if (it.type === 'fish') {
      if (this.busy() || this.dodge) return;
      this.game.riding.off();
      // 물 쪽을 바라본다
      let best = ent.r, bestH = Infinity;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const h = heightAt(ent.x + Math.sin(a) * 6, ent.z + Math.cos(a) * 6);
        if (h < bestH) { bestH = h; best = a; }
      }
      ent.r = best;
      net.send({ t: 'fish' });
    }
  }

  gatherNode(node) {
    this.action = null; this.buffer = null;
    this.game.riding.off();
    this.ent.r = Math.atan2(node.x - this.ent.x, node.z - this.ent.z);
    net.send({ t: 'gather', id: node.id });
  }

  cancelChannel() {
    if (this.gather) { net.send({ t: 'gatherCancel' }); this.endGather(); }
    if (this.fishing) { net.send({ t: 'fishCancel' }); this.endFishing(); }
    if (this.gripping) this.game.dun.titan?.grip(false);
  }

  onGather(msg) {
    if (msg.s === 'start') {
      const o = this.game.ents.get(msg.id), kind = o?.def?.kind, beats = msg.beats?.length && !state.auto ? msg.beats : null;
      this.gather = { id: msg.id, t: 0, dur: msg.dur, kind, beats, i: 0, at: performance.now() };
      this.ent.model.play({ ore: 'mine', wood: 'chop' }[kind] || 'gather', msg.dur + 0.3, { loop: true });
      this.ent.model.beatMode(!!beats && kind !== 'herb');
      if (beats) this.game.beat.open(kind, beats);
      events.emit('channel', { label: msg.soul ? '곁에 앉아 넋을 달래는 중…' : o?.kind === 'o' ? o.look.doing || '손대는 중…' : o?.def?.kind === 'chest' ? '궤짝을 여는 중…' : '채집 중…', dur: msg.dur });
    } else {
      if (msg.s === 'done') {
        const node = this.gather && this.game.ents.get(this.gather.id);
        const chest = node?.def?.kind === 'chest';
        if (!msg.soul) this.game.sfx.play(chest ? 'chest' : 'pickup');
        if (node) playSparkle(this.game, node.x, node.y + 0.8, node.z, chest ? '#ffd76a' : undefined);
        if (chest) this.game.fx.pillar(node.x, node.z, { color: '#ffd76a', rad: 0.9, height: 6, life: 0.9 });
      }
      this.endGather();
      if (msg.s !== 'done' && /가방|이미/.test(msg.why || '') && !this.game.nav.picking) events.emit('sys', { text: msg.why, kind: 'warn' });
      events.emit('gathered', { ok: msg.s === 'done', why: msg.why });
    }
  }
  // 채집 박자: 고리가 테에 닿을 때 두드린다. 지나친 박자는 놓친 것으로 넘긴다
  _beat() {
    const G = this.gather, ms = performance.now() - G.at;
    while (G.i < G.beats.length && ms > G.beats[G.i] + BEAT.good) { this.game.beat.mark(G.i, 0, true); this.ent.model.strike(); G.i++; }      // 안 눌러도 손은 저 혼자 놀린다
    this.game.beat.update(ms, G.i);
  }
  hitBeat() {
    const G = this.gather;
    if (!G?.beats || G.i >= G.beats.length) return;
    const ms = Math.round(performance.now() - G.at), off = ms - G.beats[G.i];
    if (off < -BEAT.good * 2) return;                  // 한참 이르면 못 들은 척한다
    const v = judge(off), node = this.game.ents.get(G.id);
    net.send({ t: 'gatherHit', i: G.i, k: ms });
    this.game.beat.mark(G.i, v); G.i++;
    this.game.sfx.play(v ? { herb: 'pluck', ore: 'mine', wood: 'chop' }[G.kind] + (v === 2 ? '2' : '') : 'miss');
    this.ent.model.strike();
    if (!v) return;
    buzz(v === 2 ? [18, 20, 30] : 16, true);
    if (node) nodeHit(this.game, node, this.ent, v);
  }
  endGather() {
    if (!this.gather) return;
    this.gather = null;
    this.game.beat.close();
    this.ent.model.stop();
    events.emit('channel', null);
    this._itKey = null;
  }

  onFish(msg) { this.game.angler.onFish(msg); }
  endFishing() {
    if (!this.fishing) return;
    this.game.angler.clear(true);
    events.emit('fishing', null);
    this._itKey = null;
  }

  // ---------------------------------------------------------- 물약
  // kind: 'hp' | 'mp'. 가진 것 중 가장 알맞은 물약을 쓴다
  usePotion(kind, silent = false) {
    const me = state.me;
    if (me.dead) return false;
    if (state.run?.bimu) { if (!silent) events.emit('sys', { text: '비무장에서는 물건을 쓰지 않습니다. 솜씨로만 겨룹니다.', kind: 'info' }); return false; }
    if (this.cdLeft('potion') > 0) return false;
    let best = -1, bestV = 0;
    for (let i = 0; i < state.inv.length; i++) {
      const s = state.inv[i];
      const def = s && ITEMS[s.id];
      if (!def || def.type !== 'consum' || !def.use || def.use.buff) continue;
      const v = kind === 'hp' ? def.use.heal : def.use.mp;
      if (!v || (def.lv && me.lv < def.lv)) continue;
      // 넘치지 않는 선에서 가장 큰 것, 없으면 가장 작은 것
      const missing = kind === 'hp' ? me.mhp - me.hp : me.mmp - me.mp;
      const score = v <= missing * 1.15 ? v : 1 / v;
      if (best < 0 || score > bestV) { best = i; bestV = score; }
    }
    if (best < 0) { if (!silent) events.emit('sys', { text: kind === 'hp' ? '약초탕이 없습니다.' : '내공단이 없습니다.', kind: 'warn' }); return false; }
    net.send({ t: 'use', slot: best }); events.emit('potion', state.inv[best].id);
    state.cds.potion = serverNow() + POTION_CD * 1000;
    events.emit('cd', { k: 'potion' });
    this.game.sfx.play('heal');
    playHeal(this.game, this.ent, kind);
    return true;
  }

  autoPotion() {
    const me = state.me;
    if (!state.settings.autoPotion || me.dead || state.run?.bimu) return;
    if (me.hp / me.mhp < 0.4 && !me.br) this.usePotion('hp', true);        // 숨을 고르는 중이면 약을 아낀다
    else if (me.mp / me.mmp < 0.2 && state.auto) this.usePotion('mp', true);
  }

  // 연결이 끊겼을 때: 하던 동작을 모두 멈춘다
  halt(auto = false) {
    this.attackHeld = false; this.action = null; this.buffer = null; this.dodge = null;
    if (this.gather) this.endGather();
    if (this.fishing) this.endFishing();
    if (state.auto && !auto) this.setAuto(false);
    this.ent?.model.setMove(0); this.ent?.horse?.setMove(0); this.vx = this.vz = this.rv = 0;
  }

  // ---------------------------------------------------------- 자동사냥
  setAuto(on) {
    if (on && state.run?.bimu) { events.emit('sys', { text: '비무장에서는 제 손으로 겨룹니다.', kind: 'info' }); on = false; }
    if (on && (this.game.hands || state.room)) on = false;
    if (on && this.ent.beast && this.ent.beast !== 'beom') { events.emit('sys', { text: '이 몸으로는 싸울 수 없습니다. 범이나 사람의 모습으로 하세요.', kind: 'info' }); on = false; }
    if (on && state.carry && state.carry.k !== 'ember') { events.emit('sys', { text: '짐을 든 동안에는 자동사냥을 할 수 없습니다.', kind: 'warn' }); on = false; }
    if (on) this.game.nav.stop();
    state.auto = !!on;
    this.autoTarget = null;
    this.autoAnchor = on ? { x: this.ent.x, z: this.ent.z } : null;
    events.emit('auto', state.auto);
  }

  // 예고된 공격을 받아넘긴다(판단은 shy.js). 걸어서 비켜설 때는 out.move 에 적고, 했으면 true
  //   맞기 직전에 흘리는 '간파'와 신명은 손으로 할 때의 몫이라 일찌감치 움직인다
  _shyCtx() {
    const ent = this.ent, me = state.me, game = this.game;
    return { dangers: game.dangers, x: ent.x, z: ent.z, clock: game.ents.clock, light: state.light, me, take: game.dream.has?.glass ? 1.6 : 1, late: (COMBAT.evadeMs + 40 + Math.min(150, state.ping || 0)) / 1000, since: this.t - this.autoRollAt, lag: Math.min(150, state.ping || 0) / 1000 + this.dtNow, busy: this.busy() ? this.cancelAt(this.action) - this.action.t : 0, roll: state.settings.autoDodge !== false, sta: me.sta, cost: this.dodgeCost(), speed: ent.coldUntil > game.ents.clock ? COLD_SPEED * RUN_SPEED : RUN_SPEED };
  }
  dodgeDanger(out = this._auto) {
    if (this.dodge || this.ent.horse || !this.game.dangers.length) return false;
    const q = autoShy(this._shyCtx());
    if (!q) return false;
    if (q.walk !== undefined) { this.buffer = null; out.move = [Math.sin(q.walk), Math.cos(q.walk)]; return true; }
    this.moveYaw = q.roll; this.inputMoving = true;
    if (this.tryDodge()) this.autoRollAt = this.t;
    this.inputMoving = false;
    return true;
  }

  // 가까이에 상대가 없을 때: 같은 사냥터에서 곧장 걸어갈 수 있는 가장 가까운 것
  _afar(A) {
    if (this.t < (A.look || 0)) return null;
    const { x, z } = this.ent, far = this.game.ents.nearestEnemy(x, z, 200, { ok: (e) => e.kind === 'm' && !e.boss && inGrounds(A.g, e.mid, e.x, e.z) && canWalkStraight(x, z, e.x, e.z) });
    if (!far) A.look = this.t + GROUND.look; else A.to = null;
    return far;
  }
  // 그마저 안 보이면 사냥터를 한 바퀴 돈다. 막혀서 못 가는 자리는 건너뛴다
  _tour(A) {
    const { x, z } = this.ent;
    if (!A.to || Math.hypot(A.to[0] - x, A.to[1] - z) < 3 || this.t > A.by) {
      A.to = null;
      for (let n = 0; n < 6 && !A.to; n++) { const q = tourAt(A.g, A.i = (A.i ?? -1) + 1); if (Math.hypot(q[0] - x, q[1] - z) > 6 && canWalkStraight(x, z, q[0], q[1])) A.to = q; }
      if (!A.to) return null;
      A.by = this.t + Math.hypot(A.to[0] - x, A.to[1] - z) / 4 + 2;
    }
    const dx = A.to[0] - x, dz = A.to[1] - z, d = Math.hypot(dx, dz) || 1; return [dx / d, dz / d];
  }

  autoThink() {
    const out = this._think();
    // 비켜선 자리에서 다시 걸어 들어가지 않는다
    if (out.move && this.game.dangers.length && !this.dodge && stepsInto(this._shyCtx(), out.move[0], out.move[1])) out.move = null;
    if (out.move && this.game.mare.active && !this.dodge && this.game.mare.bars(this.ent.x, this.ent.z, out.move[0] * 0.8, out.move[1] * 0.8)) out.move = null;
    if (out.move && this.game.jine.b && !this.dodge && this.game.jine.bars(this.ent.x, this.ent.z, out.move[0] * 0.8, out.move[1] * 0.8)) out.move = null;
    return out;
  }
  _think() {
    const ent = this.ent, me = state.me, ents = this.game.ents, out = this._auto;
    out.move = null; out.attack = false; out.skill = null;
    if (this.gather || this.fishing) return out;
    if (this.game.mare.auto(this, out) || this.game.jine.auto(this, out)) return out;
    if (this.game.dun.stage?.auto(this, out) || this.game.dun.run?.auto(this, out)) return out;

    // 돌풍이 불기 전에 가까운 바위 뒤로 피한다
    const gale = this.game.dangers.find((d) => d.shape.shape === 'gale');
    if (gale) { const q = this.game.dun.lee(gale, ent.x, ent.z); if (q) { const gx = q[0] - ent.x, gz = q[1] - ent.z, l = Math.hypot(gx, gz); if (l > 0.35) { out.move = [gx / l, gz / l]; return out; } if (gale.until - this.game.ents.clock < 1.2) return out; } }
    if (this.dodgeDanger(out)) return out;

    // 약이 없으면 다음 상대를 찾기 전에 숨을 고른다. 누가 덤비면 바로 일어선다
    const hp = me.hp / Math.max(1, me.mhp);
    if (me.br && !state.run && (this.resting ? hp < BREATH.rest[1] : hp < BREATH.rest[0])) { if (!this.resting) events.emit('sys', { text: '숨을 고르고 다시 나섭니다.', kind: 'info' }); this.resting = true; this.autoTarget = null; return out; }
    this.resting = false;
    const anchor = this.autoAnchor || (this.autoAnchor = { x: ent.x, z: ent.z });
    const jn = this.game.jine.target(ent, this.autoTarget); if (jn === false) return out;      // 천 마디 지네: 칠 마디가 모두 땅속이면 기다린다
    if (anchor.g === undefined) anchor.g = state.run ? [] : groundsAt(anchor.x, anchor.z);      // 이 자리가 속한 사냥터
    let tgt = this.game.mare.orb(ent) || jn || this.autoTarget; if (jn) this.autoTarget = jn;
    if (tgt && (tgt.dead || ents.get(tgt.id) !== tgt || (Math.hypot(tgt.x - anchor.x, tgt.z - anchor.z) > GROUND.keep && !inGrounds(anchor.g, tgt.mid, tgt.x, tgt.z)))) tgt = null;
    if (!tgt) {
      tgt = ents.nearestEnemy(ent.x, ent.z, GROUND.near, { from: { x: anchor.x, z: anchor.z, r: GROUND.reach } });
      if (tgt && tgt.kind !== 'm') tgt = null;
      if (!tgt && anchor.g.length) tgt = this._afar(anchor);
      this.autoTarget = tgt;
    }
    if (!tgt && anchor.g.length) { const q = this._tour(anchor); if (q) out.move = q; return out; }
    if (!tgt) {
      const dx = anchor.x - ent.x, dz = anchor.z - ent.z, d = Math.hypot(dx, dz);
      if (d > 5) out.move = [dx / d, dz / d];
      return out;
    }
    this.target = tgt;
    const dx = tgt.x - ent.x, dz = tgt.z - ent.z, len = Math.hypot(dx, dz) || 0.001;
    const dist = len - tgt.radius;
    const ranged = this.cls.range > 5;
    const want = ranged ? this.cls.range * 0.8 : this.cls.range * 0.8;
    if (dist > want) { out.move = [dx / len, dz / len]; return out; }
    if (!this.busy()) ent.r += angleDiff(Math.atan2(dx, dz), ent.r) * 0.5;
    // 필살기는 정예·우두머리나 여럿이 모였을 때 쓴다
    const ult = SKILLS[this.cls.ult];
    if (ult && me.lv >= ult.lv && me.rage >= COMBAT.rageMax && this.cdLeft(ult.id) <= 0 && dist <= Math.min(12, ult.range) && (tgt.strong || ents.countNear(tgt.x, tgt.z, 6) >= 3)) { out.skill = ult.id; return out; }
    const c = { me, tgt, dist, near: ents.countNear(tgt.x, tgt.z, 6), close: ents.countNear(ent.x, ent.z, 5), poles: this.game.arts.poles(ent.id) };
    for (let i = this.cls.skills.length - 1; i >= 0; i--) {
      const k = this.cls.skills[i], base = skillDef(k), def = this.actionOf(k);
      if (base.manual || me.lv < base.lv || this.cdLeft(k) > 0 || me.mp < def.mp) continue;
      if (AUTO_WHEN[k] && !AUTO_WHEN[k](c)) continue;
      if (def.range > 0 && dist > def.range) continue;
      out.skill = k;
      return out;
    }
    // 쓸 기술이 떨어지면 무기를 바꿔 다른 기술들을 잇는다
    if (this.canTwo() && !ent.beast && this.cdLeft('swap') <= 0 && (tgt.strong || c.near >= 2 || tgt.hp > tgt.mhp * 0.5)) {
      const two = this.cls.two ? 0 : 1, ready = kitOf(me.classId, two).skills.filter((k) => !SKILLS[k].manual && me.lv >= SKILLS[k].lv && this.cdLeft(k) <= 0 && me.mp >= SKILLS[k].mp && (!AUTO_WHEN[k] || AUTO_WHEN[k](c)));
      if (ready.length >= 2) { out.skill = AWAKEN[me.classId].swap[two]; return out; }
    }
    out.attack = true;
    return out;
  }
}
