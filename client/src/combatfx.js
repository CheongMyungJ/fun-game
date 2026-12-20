// 전투 동작의 시각·청각 연출을 예약한다. (판정은 서버가 한다)
import { MONSTERS } from '@shared/monsters.js';

const CLASS_COLOR = { swordsman: '#ffe2b0', archer: '#e2ffc8', mage: '#bfe0ff', assassin: '#dcc4ff' };

// 부채꼴로 퍼지는 탄의 방향들 (서버와 같은 공식)
export function fanYaws(r, n = 1, spreadDeg = 0) {
  if (n <= 1) return [r];
  const out = [];
  if (spreadDeg >= 360) { for (let k = 0; k < n; k++) out.push(r + (k * Math.PI * 2) / n); return out; }
  const step = ((spreadDeg * Math.PI) / 180) / (n - 1);
  for (let k = 0; k < n; k++) out.push(r + (k - (n - 1) / 2) * step);
  return out;
}

// 플레이어 동작 연출. d: 지면 조준 거리
export function playAction(game, ent, cls, action, r, d) {
  const { fx, ents, sfx } = game;
  ent.r = ent.tr = r;
  ent.model.play(action.anim, action.dur);
  const color = action.fx?.color || CLASS_COLOR[cls.id] || '#ffffff';
  const kind = action.fx?.kind || (cls.weapon === 'bow' ? 'arrow' : cls.weapon === 'staff' ? 'bolt' : 'melee');
  const mine = !!ent.isMe;
  const near = mine || (ents.me && Math.hypot(ent.x - ents.me.x, ent.z - ents.me.z) < 30);

  let gx = null, gz = null;
  if (action.aim === 'ground') {
    const dd = d ?? action.aimDefault ?? 8;
    gx = ent.x + Math.sin(r) * dd; gz = ent.z + Math.cos(r) * dd;
    const first = action.hits[0], last = action.hits[action.hits.length - 1];
    fx.telegraph({ shape: 'circle', rad: first.rad }, gx, gz, 0, first.t, color, 0.55);
    if (kind === 'rain') ents.schedule(ent, Math.max(0, first.t - 0.2), () => fx.rain(gx, gz, first.rad, last.t - first.t + 0.3, color));
  }
  if (kind === 'blink') {
    fx.smoke(ent.x, ent.y, ent.z, { color });
    ents.schedule(ent, (action.move?.t1 || 0.1) + 0.03, () => { fx.smoke(ent.x, ent.y, ent.z, { color }); });
  }
  if (kind === 'smoke') fx.smoke(ent.x, ent.y, ent.z, { color, n: 16, life: 0.8 });
  if (near) sfx.play(kind === 'arrow' ? 'bow' : kind === 'bolt' || kind === 'fireball' ? 'cast' : kind === 'melee' || kind === 'slash' || kind === 'flurry' || kind === 'spin' ? 'swing' : 'cast');

  action.hits.forEach((hit, i) => {
    ents.schedule(ent, hit.t, () => {
      const x = ent.x, y = ent.y, z = ent.z;
      if (hit.shape === 'arc') {
        const flip = ((action.step || 0) + i) % 2 === 1;
        fx.slash(x, y, z, r, { range: hit.range, angle: hit.angle, color, flip, tilt: kind === 'flurry' ? (i % 2 ? 0.5 : -0.5) : action.anim === 'slashDown' ? 0.9 : flip ? 0.18 : -0.18 });
        if (kind === 'flurry' && near) sfx.play('swing');
      } else if (hit.shape === 'rect') {
        fx.slash(x, y, z, r, { range: Math.max(3, hit.wid * 1.2), angle: 160, color });
        const back = hit.back || 0;
        for (let s = 1; s <= 3; s++) fx.sparks(x - Math.sin(r) * back * (s / 4), y + 1, z - Math.cos(r) * back * (s / 4), { color, n: 3, speed: 2, life: 0.25 });
      } else if (hit.shape === 'circle') {
        const cx = gx ?? x + Math.sin(r) * (hit.fwd || 0), cz = gz ?? z + Math.cos(r) * (hit.fwd || 0);
        if (kind === 'thunder') { fx.lightning(cx, cz, { color, rad: hit.rad }); if (near) { sfx.play('thunder'); game.cam.addShake(mine ? 0.35 : 0.15); } }
        else if (kind === 'rain') { /* 화살비는 따로 그린다 */ }
        else if (kind === 'spin') { fx.spin(x, y, z, { rad: hit.rad, color }); if (near && i > 0) sfx.play('swing'); }
        else if (kind === 'frost') { fx.ring(cx, cz, { rad: hit.rad, color }); fx.burst(cx, y + 0.8, cz, { rad: hit.rad * 0.6, color }); fx.sparks(cx, y + 0.6, cz, { color, n: 24, speed: 7, gravity: 1, life: 0.6 }); if (near) sfx.play('frost'); }
        else if (kind === 'smash') { fx.ring(cx, cz, { rad: hit.rad, color }); fx.burst(cx, y + 0.6, cz, { rad: hit.rad * 0.55, color }); fx.sparks(cx, y + 0.4, cz, { color, n: 20, speed: 8 }); if (near) { sfx.play('boom'); game.cam.addShake(mine ? 0.55 : 0.2); } }
        else if (kind === 'shock') { fx.ring(cx, cz, { rad: hit.rad, color }); fx.ring(cx, cz, { rad: hit.rad * 0.6, color, life: 0.3 }); if (near) { sfx.play('roar'); game.cam.addShake(mine ? 0.25 : 0.1); } }
        else fx.ring(cx, cz, { rad: hit.rad, color });
      } else if (hit.shape === 'proj') {
        const pk = kind === 'fireball' ? 'fireball' : cls.weapon === 'bow' ? 'arrow' : 'bolt';
        for (const yaw of fanYaws(r, hit.n || 1, hit.spread || 0)) {
          fx.projectile({ x: x + Math.sin(yaw) * 0.7, y: y + 1.25, z: z + Math.cos(yaw) * 0.7, yaw, speed: hit.speed, range: hit.range, rad: hit.rad, kind: pk, color, pierce: !!hit.pierce, explode: hit.explode || 0, big: !!action.fx?.big });
        }
        if (near && i > 0) sfx.play(pk === 'arrow' ? 'bow' : 'cast');
      }
    });
  });
}

// 몬스터 공격 예고 + 타격 연출
export function playMonsterAttack(game, ent, msg) {
  const { fx, ents, sfx } = game;
  const def = MONSTERS[ent.mid];
  const atk = def?.attacks[msg.a];
  if (!atk) return;
  ent.x = ent.tx = msg.x; ent.z = ent.tz = msg.z; ent.r = ent.tr = msg.r;
  ent.windupUntil = ents.clock + atk.windup;
  ent.model.play('windup', atk.windup, { attack: msg.a });
  const big = !!def.boss;
  let tg = null;
  if (atk.shape === 'circle') {
    const cx = atk.atTarget ? msg.tx : msg.x + Math.sin(msg.r) * (atk.fwd || 0);
    const cz = atk.atTarget ? msg.tz : msg.z + Math.cos(msg.r) * (atk.fwd || 0);
    tg = { shape: atk, x: cx, z: cz, r: 0 };
  } else if (atk.shape === 'arc' || atk.shape === 'rect') {
    tg = { shape: atk, x: msg.x, z: msg.z, r: msg.r };
  }
  const seq = ent.atkSeq = (ent.atkSeq || 0) + 1;
  ent.atkFx = null;
  if (tg) {
    ent.atkFx = fx.telegraph(tg.shape, tg.x, tg.z, tg.r, atk.windup);
    game.dangers.push({ ...tg, id: ent.id, until: ents.clock + atk.windup });
  }
  ents.schedule(ent, atk.windup, () => {
    if (ent.dead || ent.atkSeq !== seq) return;      // 기절로 끊긴 공격
    ent.model.play('strike', 0.28, { attack: msg.a });
    const me = ents.me;
    const near = me && Math.hypot(ent.x - me.x, ent.z - me.z) < 30;
    const color = def.look?.glow || '#ff6a4a';
    if (atk.shape === 'circle') {
      fx.ring(tg.x, tg.z, { rad: atk.rad, color: '#ffb090' });
      fx.sparks(tg.x, Math.max(ent.y, 0) + 0.4, tg.z, { color: '#ffd0a0', n: big ? 22 : 10, speed: big ? 9 : 5 });
      if (near) { sfx.play(big ? 'boom' : 'thud'); if (big) game.cam.addShake(0.4); }
    } else if (atk.shape === 'arc') {
      fx.slash(ent.x, ent.y + (ent.height - 1.8) * 0.4, ent.z, msg.r, { range: atk.range, angle: atk.angle, color: '#ff8a6a', life: 0.2 });
      if (near) sfx.play('swing');
    } else if (atk.shape === 'rect') {
      if (near) sfx.play('swing');
      if (atk.charge) fx.sparks(ent.x, ent.y + 0.3, ent.z, { color: '#d8c8a8', n: 8, speed: 3 });
    }
    void color;
  });
}

// 예고 중인 공격이 기절로 끊겼을 때: 바닥 표시와 위험 영역을 지운다
export function cancelMonsterAttack(game, ent) {
  if (!(ent.windupUntil > game.ents.clock)) return;
  ent.atkSeq = (ent.atkSeq || 0) + 1;
  ent.windupUntil = 0;
  if (ent.atkFx) { ent.atkFx.dead = true; ent.atkFx = null; }
  game.dangers = game.dangers.filter((d) => d.id !== ent.id);
}

// 몬스터 탄 (서버의 proj 메시지)
export function playMonsterProjectiles(game, ent, msg) {
  const def = ent ? MONSTERS[ent.mid] : null;
  const color = def?.look?.glow || '#ff7a4a';
  const y = (ent ? ent.y : 0) + Math.min(1.6, (ent?.height || 1.6) * 0.6);
  for (const yaw of fanYaws(msg.r, msg.n || 1, msg.spread || 0)) {
    game.fx.projectile({ x: msg.x + Math.sin(yaw) * 0.5, y, z: msg.z + Math.cos(yaw) * 0.5, yaw, speed: msg.speed, range: msg.range, rad: msg.rad, kind: 'orb', color, hostile: true });
  }
  game.sfx.play('cast');
}
