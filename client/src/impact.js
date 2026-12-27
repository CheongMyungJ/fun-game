// 타격감. 내 공격은 서버 답을 기다리지 않고 닿는 순간 바로 반응한다(미리 맞춤).
//   1) 판정 시각에 서버와 같은 모양(shared/geom.js)으로 맞은 대상을 찾아 멈춤·번쩍임·소리를 낸다
//   2) 서버의 hit 가 오면 짝을 맞춰 피해 숫자·체력·치명타만 더한다. 미리 맞춘 것이 없으면 그때 한꺼번에 낸다
// 피해와 생사는 언제나 서버가 정한다. 여기서는 보이고 들리는 것만 다룬다.
import { inShape } from '@shared/geom.js';
import { getAction } from '@shared/classes.js';
import { clamp } from '@shared/noise.js';
import { state } from './state.js';

const now = () => performance.now();

// ------------------------------------------------------------------ 세기 0..1: 배율이 크고 밀쳐 낼수록 묵직하다
export function powerOf(hit) { return clamp(0.1 + 0.17 * (hit.mult || 1) + (hit.kb > 0 || hit.stun ? 0.18 : 0), 0.15, 1); }
// 멈추는 시간(초). 약한 한 대 4프레임 남짓, 가장 센 한 방 7~8프레임
export const stopOf = (p) => 0.04 + 0.085 * p;

// ------------------------------------------------------------------ 진동(안드로이드). 잇달아 울려 뭉개지지 않게 사이를 둔다.
// 자동 사냥 중에는 크게 맞거나 우두머리를 쓰러뜨릴 때만 울린다(손에 쥐고 있지 않을 때가 많다)
let buzzAt = 0;
export function buzz(ms, force = false) {
  const t = now();
  if (state.settings.vibrate === false || !navigator.vibrate || (!force && t - buzzAt < 70)) return;
  if (state.auto && !(force && (ms >= 45 || ms.length))) return;
  buzzAt = t;
  try { navigator.vibrate(ms); } catch { /* 무시 */ }
}

// ------------------------------------------------------------------ 맞은 몸의 재질: 소리와 튀는 조각이 달라진다
export function matOf(ent) {
  const l = ent.def?.look;
  if (!l) return 'flesh';
  if (l.arch === 'part') return l.part === 'nail' ? 'stone' : 'scale';
  return l.snow === 'man' || l.snow === 'giant' ? 'snow' : l.toad ? 'flesh' : l.totem ? 'wood' : l.stone ? 'stone' : l.reed === 'straw' ? 'straw' : l.arch === 'crab' ? (ent.model?.down ? 'flesh' : 'stone') : l.arch === 'serpent' ? 'scale' : l.arch === 'quad' || l.arch === 'bird' ? 'fur' : 'flesh';
}
const tintOf = (ent) => { const l = ent.def?.look; return l ? [l.body || l.skin || '#c0a080', l.glow || l.belly || l.cloth || '#ffffff'] : ['#e8d8c0', '#ffffff']; };

// ------------------------------------------------------------------ 칼이 지나가는 방향. [왼쪽, 위, 앞] 성분
const N = (l, u, f) => { const d = Math.hypot(l, u, f); return [l / d, u / d, f / d]; };
const CUT = {
  slashR: [N(1, -0.28, 0)], slashL: [N(-1, -0.28, 0)], slashDown: [N(0.12, -1, 0.1)],
  stabR: [N(0.35, 0.12, 1)], stabL: [N(-0.35, 0.12, 1)], crossSlash: [N(1, -0.85, 0), N(-1, -0.85, 0)],
  gSweepR: [N(1, -0.1, 0)], gSweepL: [N(-1, -0.1, 0)], gChop: [N(0.08, -1, 0.1)], gMoon: [N(1, 0.4, 0)], gSplit: [N(0.05, -1, 0.1)], gUlt: [N(1, 0.1, 0)],
  pThrustR: [N(0.12, 0, 1)], pThrustL: [N(-0.12, 0.1, 1)], pDouble: [N(0.1, 0.05, 1)], pFlurry: [N(0.1, 0.1, 1)], pSweep: [N(1, -0.1, 0)], pRush: [N(0.05, 0, 1)], pVault: [N(0, -1, 0.2)], pUlt: [N(0, -1, 0)],
  fmClawR: [N(1, -0.5, 0)], fmClawL: [N(-1, -0.5, 0)], fmBite: [N(0.1, -1, 0.3)], fmRend: [N(1, -0.7, 0), N(-1, -0.7, 0)],
  cLashR: [N(-1, 0, 0)], cLashL: [N(1, 0, 0)], cTurn: [N(1, 0, 0)], cReap: [N(1, -0.2, -0.5)], cLeap: [N(1, -0.4, 0)],
};
// 붙어서 때리는 무기인가(때릴 때 내 몸도 함께 멎는다)
export const isMelee = (cls) => !!cls && cls.weapon !== 'bow' && cls.weapon !== 'staff' && cls.weapon !== 'fan' && cls.weapon !== 'bell';
export const HIT_SOUND = { sword: 'cut', dagger: 'stab', bow: 'arrow', staff: 'magic', glaive: 'cut', spear: 'stab', fan: 'magic', chain: 'cut', bell: 'magic', flag: 'cut', claw: 'cut' };
// 칼빛이 헛돌지 않고 앞에 있는 적의 몸 한가운데를 지나가게 할 높이. 없으면 null
export function aimHeight(ents, ent, r, range) {
  let best = null, bd = range + 1;
  const fx = Math.sin(r), fz = Math.cos(r);
  for (const e of ents.map.values()) {
    if (!ents.canHit(e)) continue;
    const dx = e.x - ent.x, dz = e.z - ent.z, d = Math.hypot(dx, dz) || 0.01;
    if (d - e.radius < bd && (dx * fx + dz * fz) / d > 0.3) { bd = d - e.radius; best = e; }
  }
  return best && { y: clamp(best.y - ent.y + best.height * 0.55, 0.45, 2.3), d: Math.max(1.4, Math.hypot(best.x - ent.x, best.z - ent.z)) };
}
export function cutsOf(action, i = 0) {
  if (action.fx?.kind === 'spin') return [N(i % 2 ? -1 : 1, 0.08, 0)];
  if (action.fx?.kind === 'flurry') return [N(i % 2 ? -1 : 1, (i * 0.7) % 1.7 - 0.85, 0)];
  if (action.fx?.kind === 'smash' || action.fx?.kind === 'slam') return [N(0.3, -1, 0), N(-0.3, -1, 0)];
  return CUT[action.anim] || (action.hits[0]?.shape === 'rect' ? [N(0.7, -0.1, 1)] : null);
}
// 바라보는 방향 r 의 성분을 세계 좌표로
const toWorld = (c, r) => { const s = Math.sin(r), k = Math.cos(r); return [c[0] * k + c[2] * s, c[1], -c[0] * s + c[2] * k]; };

// 지금 쓰고 있는 근접 동작의 칼 방향(서버 답이 먼저 왔을 때)
export function cutsNow(game, k) {
  const a = game.player.action;
  return a && a.k === k && isMelee(game.player.cls) && a.def.hits.length ? cutsOf(a.def)?.map((c) => toWorld(c, a.r)) : null;
}

// ------------------------------------------------------------------ 미리 맞춘 기록
const KEEP = 1100;      // 서버 답을 기다려 주는 시간(ms)
function take(list, k, keep) {
  if (!list) return null;
  const t = now();
  while (list.length && t - list[0].at > keep) list.shift();
  const i = list.findIndex((e) => e.k === k);
  return i < 0 ? null : list.splice(i, 1)[0];
}
export const takePredicted = (g, k) => take(g.pre, k, KEEP);
// 서버 답이 먼저 온 경우(시간이 느려진 동안): 뒤늦게 한 번 더 울리지 않게 적어 둔다
export function noteServed(g, k) { (g.post ||= []).push({ k, at: now() }); if (g.post.length > 12) g.post.shift(); }

// 서버 답이 화면 속 칼보다 먼저 왔으면, 칼이 닿을 때까지 남은 시간(초). 기다릴 일이 없으면 0
export function untilContact(game, g, k) {
  const a = game.player.action;
  if (!a || a.k !== k || a.cut || a.at === undefined || g.pre?.some((e) => e.k === k && now() - e.at < KEEP)) return 0;
  const h = a.def.hits[a.done || 0];
  if (!h || h.shape === 'proj') return 0;
  const w = a.at + h.t - game.ents.clock;
  return w > 0.012 && w < 0.16 ? w : 0;
}

// 배율 1 에 얼마나 아팠는지 기억해 두었다가, 다음 한 대가 숨통을 끊을 만한지 어림한다
export function learnDamage(game, g, mult, d) { if (g.def && mult > 0) (game.dmgRec ||= new Map()).set(g.mid + ':' + g.lv + ':' + (g.elite || ''), d / mult); }
const lethal = (game, g, mult) => { const r = game.dmgRec?.get(g.mid + ':' + g.lv + ':' + (g.elite || '')); return !!r && g.hp <= r * mult * 0.97; };

// ------------------------------------------------------------------ 한 대의 반응(맞은 쪽)
// o: { src, dx, dz, p, color, core, cuts:[세계 방향], mine, melee, k(효과 배율), crit }
export function strike(game, g, o) {
  const E = game.ents, me = E.me, { dx, dz, p } = o;
  const onMe = g === me, big = Math.max(1, g.radius);
  g.model.flash?.(onMe ? 0xff5544 : 0xffffff, g.boss || g.radius > 1.3 ? 0.42 : 0.85);
  // 움찔하는 몸짓. 나는 가만히 서 있을 때만 한다(조작이 끊기지 않게)
  if (!g.dead && !(g.windupUntil > E.clock) && (!onMe || (p > 0.3 && !game.player.action && !(g.model.moveTarget > 0)))) g.model.play?.('hit', 0.2 + 0.2 * p);
  E.hitReact(g, dx, dz, p);
  g.last = { dx, dz, p, at: E.clock, mine: !!o.mine };
  // 움찔한 첫 모습이 보인 채로 멎었다가, 풀리면서 밀려난다
  if (!g.dead && !onMe) g.model.update?.(0.022);
  const stop = stopOf(p) * (o.stop ?? 1);
  if (o.mine || onMe) E.freeze(g, stop * (onMe ? 0.8 : 1.35), 0.03 + 0.055 * p);
  if (o.mine && o.melee) E.freeze(me, stop);

  if (o.draw === false) return;
  const mat = matOf(g), [c1, c2] = tintOf(g);
  const y = g.y + (g.hy || 0) + Math.min(g.height * 0.56, g.height - 0.35);
  game.fx.strike(g.x - dx * g.radius * 0.55, y, g.z - dz * g.radius * 0.55, {
    color: o.color, core: o.core, p, dir: [dx, dz], cuts: o.cuts, size: Math.min(1.7, 0.82 + big * 0.3) * (o.k ?? 1), mat, tint: c1, tint2: c2,
  });
}

// ------------------------------------------------------------------ 때린 손맛(나에게만): 소리·카메라·진동. 한 번 휘두를 때 한 번
// o: { p, dx, dz, cuts, weapon, mat, n(맞은 수), step }
export function feel(game, o) {
  const { cam, sfx } = game, p = o.p, n = Math.min(3, 1 + (o.n - 1) * 0.5);
  const base = HIT_SOUND[o.weapon] || 'cut';
  const rate = (o.weapon === 'glaive' ? 0.94 : o.weapon === 'fan' ? 1.18 : 1.08) - 0.2 * p + (o.step || 0) * 0.05;
  sfx.hit(base, { gain: 0.72 + 0.3 * p, rate });
  if (o.mat === 'straw') sfx.play('rustle');
  if (o.mat === 'snow') sfx.hit('stone', { gain: 0.22 + 0.15 * p, rate: 1.5 });
  if (o.mat === 'wood' || o.mat === 'stone' || o.mat === 'scale') sfx.hit(o.mat, { gain: 0.4 + 0.25 * p });
  if (p > 0.45) { sfx.hit('heavy', { gain: 0.35 + 0.75 * p, rate: 1.14 - 0.24 * p }); sfx.duck(1 - 0.55 * p, 0.06 + 0.1 * p); }
  // 카메라: 때린 쪽으로 툭 + 칼이 지나간 쪽으로 기운다
  const c = o.cuts?.[0], side = c ? c[0] * -Math.cos(cam.yaw) + c[2] * Math.sin(cam.yaw) : 0;      // 화면 오른쪽 성분
  cam.kick(o.dx + (c ? c[0] * 0.7 : 0), o.dz + (c ? c[2] * 0.7 : 0), 0.035 + 0.13 * p, c ? c[1] * (0.012 + 0.05 * p) : 0);
  if (Math.abs(side) > 0.2) cam.tilt(-side * (0.35 + 1.1 * p));
  cam.addShake((0.018 + 0.12 * p * p) * n);
  if (p > 0.45) cam.punch(-0.6 - 2.1 * p);
  game.fx.hold(stopOf(p));
  buzz(Math.round(8 + 20 * p));
}

// 치명타: 서버 답이 온 뒤에 더해지는 '챙'
export function critPop(game, g, dx, dz, p) {
  const E = game.ents, { fx, cam, sfx } = game;
  const y = g.y + (g.hy || 0) + Math.min(g.height * 0.6, g.height - 0.3);
  fx.critBurst(g.x - dx * g.radius * 0.5, y, g.z - dz * g.radius * 0.5, { dir: [dx, dz], size: Math.min(1.8, 0.85 + g.radius * 0.4) });
  E.freeze(g, 0.085, 0.07);
  g.model.flash?.(0xfff0b0, g.boss || g.radius > 1.3 ? 0.4 : 0.8);
  sfx.hit('crit', { gain: 0.72 + 0.25 * p });
  sfx.duck(0.45, 0.14);
  cam.punch(-2.2); cam.addShake(0.09); cam.kick(dx, dz, 0.1);
  buzz(26, true);
}

// ------------------------------------------------------------------ 미리 맞춰 보기
// 부채꼴·원·직선 판정. tok: 이 동작(구르기로 끊기면 tok.cut)
export function predictArea(game, me, action, hit, i, r, gx, gz, pal, tok) {
  if (tok) tok.done = i + 1;
  if (!tok || tok.cut || me.dead || game.player.stunned()) return;
  const ox = gx ?? me.x, oz = gz ?? me.z, found = [];
  for (const e of game.ents.map.values()) {
    if (!game.ents.canHit(e)) continue;
    if (inShape(hit, ox, oz, r, e.x, e.z, e.def.radius * 0.95)) found.push([Math.hypot(e.x - ox, e.z - oz), e]);
  }
  if (!found.length) return;
  found.sort((a, b) => a[0] - b[0]);
  land(game, me, action, hit, i, r, found.map((f) => f[1]), ox, oz, pal);
}

// 투사체가 닿음. 폭발하면 둘레까지
export function predictShot(game, me, action, hit, g, x, z, dirX, dirZ, pal) {
  if (me.dead) return;
  const list = [];
  if (hit.explode) { for (const e of game.ents.map.values()) if (game.ents.canHit(e) && Math.hypot(e.x - x, e.z - z) <= hit.explode + e.def.radius * 0.95) list.push(e); }
  else if (g && g.kind === 'm') list.push(g);
  if (list.length) land(game, me, action, hit, 0, Math.atan2(dirX, dirZ), list, hit.explode ? x : x - dirX * 2, hit.explode ? z : z - dirZ * 2, pal);
}

function land(game, me, action, hit, i, r, list, ox, oz, pal) {
  const many = action.hits.length > 2, last = i === action.hits.length - 1;
  const melee = action.hits[0].shape !== 'proj' && action.fx?.kind !== 'jakdu' && !action.aim?.startsWith('ground') && isMelee(game.player.cls);
  let p = powerOf(hit);
  if (many && !last) p *= 0.75;
  const cuts = melee ? cutsOf(action, i)?.map((c) => toWorld(c, r)) : null;
  let main = null, mdx = 0, mdz = 0, cnt = 0, mp = p;
  for (const g of list) {
    if (take(g.post, action.id, 350)) continue;       // 서버 답이 이미 와서 울렸다
    (g.pre ||= []).push({ k: action.id, at: now(), mult: hit.mult });
    if (g.pre.length > 16) g.pre.shift();
    let dx = g.x - ox, dz = g.z - oz;
    const d = Math.hypot(dx, dz);
    if (d > 0.05) { dx /= d; dz /= d; } else { dx = Math.sin(r); dz = Math.cos(r); }
    const end = lethal(game, g, hit.mult), q = end ? Math.min(1, p + 0.2) : p;
    strike(game, g, { dx, dz, p: q, color: pal.main, core: pal.core, cuts, mine: true, melee: melee && !cnt, stop: many && !last ? 0.5 : 1, k: cnt > 2 ? 0.8 : 1, draw: cnt < 5 });
    // 끝장낼 한 방으로 보이면 서버 답이 올 때까지 붙들어 두었다가 그대로 날려 보낸다
    if (end) game.ents.freeze(g, clamp((state.ping || 0) / 1000 + 0.1, 0.12, 0.26), 0.07);
    if (!cnt++) { main = g; mdx = dx; mdz = dz; mp = q; }
  }
  if (main) feel(game, { p: mp, dx: mdx, dz: mdz, cuts, weapon: game.player.cls.weapon, mat: matOf(main), n: cnt, step: action.basic ? action.step : 0 });
}

// 서버 답만으로 낼 때 쓰는 세기: 누가 무엇으로 때렸는지에서 뽑는다
const powCache = new Map();
export function powerFromKey(classId, k) {
  const key = classId + ':' + k;
  let v = powCache.get(key);
  if (v === undefined) {
    const a = k && classId ? getAction(classId, k) : null;
    v = a?.hits?.length ? Math.max(...a.hits.map(powerOf)) * (a.hits.length > 2 ? 0.75 : 1) : k?.startsWith('fx_') ? 0.4 : 0.35;
    powCache.set(key, v);
  }
  return v;
}

// ------------------------------------------------------------------ 숨통을 끊음
// 맞은 방향으로 몸이 날아간다. 큰 몸일수록 무겁다
export function launch(game, ent) {
  const l = ent.last, E = game.ents;
  if (!l || E.clock - l.at > 1.2 || ent.boss) return 0;
  const m = Math.max(1, ent.radius * 1.35), q = clamp(l.p + (l.crit ? 0.3 : 0), 0.2, 1.2);
  ent.fvx = l.dx * (5.6 + 7 * q) / m; ent.fvz = l.dz * (5.6 + 7 * q) / m;
  ent.hvy = (4 + 3 * q) / Math.sqrt(m); ent.hy = Math.max(ent.hy || 0, 0.02);
  ent.fly = { dx: l.dx, dz: l.dz, k: 0.45 + 0.5 * q, t: 0, dur: (2.2 * ent.hvy) / 27 };       // 나는 동안 몸이 뒤로 젖혀진다
  ent.model.deadRate = 1.3;
  // 뒤로 넘어지는 자세라, 때린 쪽을 보고 쓰러지게 돌린다
  const want = Math.atan2(-l.dx, -l.dz);
  if (Math.abs(Math.atan2(Math.sin(want - ent.r), Math.cos(want - ent.r))) < 2) ent.tr = want;
  ent.rc = ent.rcv = 0;
  return q;
}
