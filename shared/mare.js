// 악몽 단계: 한 번 꺾은 던전과 들판의 우두머리가 더 센 모습으로 돌아온다. 숫자만 커지지 않고, 우두머리마다 처음 보는 공격을 두 가지씩 쓴다.
// 언제 어디가 위험한지는 모두 이 파일이 셈한다. 서버(server/game/mare.js)는 맞았는지를, 화면(client/src/mare.js)은 그림과 자동사냥의 발걸음을 여기서 읽는다.
//
// 공격 한 번 mv = { k 이름, x, z 한가운데, at 시작한 때(서버 시각 ms), a: [뽑힌 각도나 자리], pts: [[x, z, t?], ...] }.  t 는 at 부터 지난 초
//   rings : 한가운데서 고리가 퍼져 나온다. 고리마다 끊긴 틈이 있다(a[i] 틈의 방향)
//   wall  : 한쪽에서 벽이 밀려와 끝까지 지나간다. 벽마다 낮은 곳이 하나 있다(a[0] 가는 방향, a[i+1] 낮은 곳의 자리)
//   sweep : 여러 갈래 줄기가 한가운데서 뻗어 돈다(a[0] 처음 방향, a[1] 도는 쪽)
//   safe  : 그때가 되면 온 자리가 휩쓸린다. 안전한 곳(pts) 안에 있어야 한다. 구르기로는 피할 수 없다. fake 는 그중 거짓인 수
//   pull  : 한가운데로 빨려 들어간다. 끝에 한가운데가 터진다
//   bomb  : 사람마다 불씨가 붙었다가 발밑에 떨어져 터진다. 우두머리 곁에서 터지면 우두머리의 자세가 크게 흔들린다
//   pool  : 발밑에 고여 한동안 남는 자리(pts 의 셋째 값이 생긴 때)
//   orbs  : 구슬이 우두머리에게 흘러간다. 닿으면 우두머리가 낫고 세진다. 가는 길에 깨뜨린다
//   chase : 싸우는 사람의 발밑을 잇달아 친다
import { angleDiff } from './noise.js';
import { MONSTERS, scaleDef, edgeOf } from './monsters.js';

export const MARE = {
  hp: 1.7, atk: 1.45,            // 그 레벨의 요괴에 더하는 몫
  boss: 400000, bossUp: 1.07, atkUp: 0.04, // 우두머리: 42레벨의 체력과 레벨마다 느는 배수, 레벨마다 더 세지는 공격(원래 체력이 저마다 달라 여기서 고르게 맞춘다)
  over: 1.05,                    // 악몽의 체력은 그 앞 단계(던전은 어려움, 들판은 평소)보다 적어도 이만큼 많다
  minus: 2,                      // 악몽 레벨보다 이만큼 낮아도 들어갈 수 있다
  first: 8, every: [15, 19],     // 첫 공격까지, 그 뒤의 사이(초)
  low: 0.4, fast: 0.7, twin: 5,  // 체력이 low 아래면 사이가 fast 배로 줄고, twin 초 뒤에 다른 공격이 겹친다
  lag: 0.12,                     // 화면과 서버의 어긋남만큼 늦춰 센다(초)
  wild: 1.5,                     // 들판의 악몽은 들판의 우두머리만큼 세게 때린다(던전의 악몽에는 곱하지 않는다)
  bloomSec: 60,                  // 들판의 우두머리가 쓰러진 자리에 검은 꽃이 남는 시간
  lives: 1,                      // 악몽 던전에서 함께 쓰는 넋(한 사람 늘 때마다 하나 더)
};

// 그 레벨의 악몽 우두머리에 곱할 몫
export function bossMul(id, lv) {
  const g = edgeOf(lv);
  return { hp: Math.round(((MARE.boss * g * MARE.bossUp ** (lv - 42)) / scaleDef(MONSTERS[id], lv).hp) * 1000) / 1000, atk: Math.round((MARE.atk + MARE.atkUp * Math.max(0, lv - 43)) * g * 1000) / 1000 };
}
// 던전과 들판의 악몽에 곱할 몫. was: 그 앞 단계의 체력
export function mareMul(id, lv, was) {
  const m = bossMul(id, lv); return { ...m, hp: Math.max(m.hp, Math.round(((was * MARE.over) / scaleDef(MONSTERS[id], lv).hp) * 1000) / 1000) };
}

const T = (o) => o;
export const MOVES = {
  // 던전
  mi_bell: T({ kind: 'rings', skin: 'bell', name: '무너진 종소리', line: '소리의 물결이 끊긴 틈으로 지나가세요', warn: 1.5, n: 3, gap: 1.7, v: 7.2, R: 24, open: 2, w: 0.5, mult: 1.25, hold: 1.4 }),
  mi_palm: T({ kind: 'chase', skin: 'palm', name: '돌손바닥', line: '한자리에 머물지 마세요', n: 7, gap: 0.62, rad: 3.2, delay: 1.05, mult: 1.15, hold: 1.2 }),
  ja_tide: T({ kind: 'wall', skin: 'tide', name: '밀물', line: '물결이 낮은 곳으로 들어가세요', warn: 1.8, n: 3, gap: 2.3, v: 7.6, R: 20, w: 2.7, mult: 1.3, hold: 1.6 }),
  ja_whirl: T({ kind: 'pull', skin: 'whirl', name: '소용돌이', line: '바깥으로 달리세요. 한가운데가 터집니다', warn: 0.9, T: 4.6, v: 4.1, R: 19, rad: 7.2, mult: 1.9, hold: 4.8 }),
  bu_iron: T({ kind: 'orbs', skin: 'iron', name: '쇠 부르기', line: '굴러오는 쇳덩이를 먹기 전에 깨뜨리세요', n: 3, d: 15, v: 1.5, hp: 0.013, heal: 0.035, atk: 0.06, hold: 1.4 }),
  bu_slag: T({ kind: 'sweep', skin: 'slag', name: '쇳물 뿜기', line: '쇳물이 도는 쪽으로 함께 도세요', warn: 1.5, dur: 6.4, n: 2, w: 0.72, v: 1.6, r0: 1.4, R: 19, mult: 1.15, hold: 8 }),
  ge_quake: T({ kind: 'rings', skin: 'quake', name: '섬이 우는 소리', line: '갈라지지 않은 땅으로 지나가세요', warn: 1.7, n: 3, gap: 1.9, v: 7.4, R: 34, open: 3, w: 0.36, mult: 1.2, hold: 0, r0: 5 }),
  ge_rock: T({ kind: 'chase', skin: 'rock', name: '무너지는 산', line: '한자리에 머물지 마세요', n: 9, gap: 0.55, rad: 3.4, delay: 1.15, mult: 1.1, hold: 0 }),
  fr_blizz: T({ kind: 'safe', skin: 'blizz', name: '숨도 어는 눈보라', line: '모닥불 곁으로 가세요', T: 5.2, n: 2, near: 7, far: 13, rad: 2.8, R: 30, cut: 0.72, cold: 4, hold: 5.6 }),
  fr_ice: T({ kind: 'wall', skin: 'ice', name: '얼음 창벽', line: '창이 낮은 곳으로 들어가세요', warn: 1.6, n: 4, gap: 1.9, v: 8.4, R: 20, w: 2.4, mult: 1.25, hold: 1.5 }),
  ti_halo: T({ kind: 'rings', skin: 'halo', name: '겹쳐 도는 무리', line: '빛이 끊긴 틈으로 지나가세요', warn: 1.4, n: 4, gap: 1.35, v: 7.8, R: 24, open: 2, w: 0.46, mult: 1.2, hold: 1.3 }),
  ti_beam: T({ kind: 'sweep', skin: 'dawn', name: '새벽빛 갈기', line: '빛줄기가 도는 쪽으로 함께 도세요', warn: 1.4, dur: 6, n: 3, w: 0.62, v: 1.4, r0: 1.4, R: 20, mult: 1.15, hold: 7.4 }),
  eo_shade: T({ kind: 'wall', skin: 'shade', name: '밀려오는 그림자', line: '별빛이 비치는 틈으로 들어가세요', warn: 1.7, n: 4, gap: 2, v: 8, R: 20, w: 2.5, mult: 1.2, dark: 1.6, hold: 1.5 }),
  eo_ink: T({ kind: 'pool', skin: 'ink', name: '번지는 어둠', line: '어둠이 고인 자리를 밟지 마세요', n: 6, gap: 0.9, warn: 1.1, dur: 13, rad: 2.9, cut: 0.055, hold: 1.2 }),
  // 들판
  do_ember: T({ kind: 'bomb', skin: 'bang', name: '방망이 불씨', line: '불씨를 두억시니 곁에 떨어뜨리고 물러나세요', T: 3.4, fuse: 1.3, rad: 3.8, mult: 1.7, poise: 0.45, hold: 1.2 }),
  do_drum: T({ kind: 'rings', skin: 'drum', name: '땅북 치기', line: '울림이 끊긴 틈으로 지나가세요', warn: 1.4, n: 3, gap: 1.5, v: 7.4, R: 22, open: 2, w: 0.5, mult: 1.2, hold: 1.3 }),
  gu_orb: T({ kind: 'orbs', skin: 'fox', name: '구슬 거두기', line: '여우 구슬이 돌아가기 전에 깨뜨리세요', n: 3, d: 14, v: 1.45, hp: 0.013, heal: 0.035, atk: 0.06, hold: 1.4 }),
  gu_tail: T({ kind: 'sweep', skin: 'tail', name: '아홉 꼬리 부채', line: '꼬리가 도는 쪽으로 함께 도세요', warn: 1.4, dur: 6, n: 3, w: 0.66, v: 1.5, r0: 1.2, R: 17, mult: 1.1, hold: 7.4 }),
  he_pack: T({ kind: 'wall', skin: 'pack', name: '그림자 범 떼', line: '떼 사이의 빈 곳으로 들어가세요', warn: 1.6, n: 3, gap: 2, v: 9.4, R: 20, w: 2.4, mult: 1.25, hold: 1.5 }),
  he_moon: T({ kind: 'safe', skin: 'moon', name: '달을 삼키다', line: '남은 달빛 안으로 들어가세요', T: 5, n: 2, near: 7, far: 13, rad: 2.7, R: 30, cut: 0.7, dark: 2.2, hold: 5.4 }),
  ga_fire: T({ kind: 'sweep', skin: 'fire', name: '불길 훑기', line: '불길이 도는 쪽으로 함께 도세요', warn: 1.5, dur: 6.4, n: 2, w: 0.74, v: 1.7, r0: 1.6, R: 19, mult: 1.2, hold: 8 }),
  ga_field: T({ kind: 'pool', skin: 'ember', name: '타는 들', line: '불붙은 자리를 밟지 마세요', n: 6, gap: 0.85, warn: 1, dur: 12, rad: 2.8, cut: 0.055, hold: 1.2 }),
  jg_voice: T({ kind: 'safe', skin: 'voice', name: '흉내 낸 목소리', line: '등불 셋 가운데 둘은 가짜입니다. 꺼지지 않는 곳으로 가세요', T: 5.6, n: 3, fake: 2, gone: 2.9, near: 6, far: 9.5, rad: 2.8, R: 30, cut: 0.7, hold: 6 }),
  jg_cry: T({ kind: 'rings', skin: 'cry', name: '산을 가르는 울음', line: '울음이 끊긴 틈으로 지나가세요', warn: 1.4, n: 4, gap: 1.4, v: 7.8, R: 24, open: 2, w: 0.46, mult: 1.2, hold: 1.3 }),
  dj_wind: T({ kind: 'sweep', skin: 'frost', name: '칼바람', line: '바람이 도는 쪽으로 함께 도세요', warn: 1.4, dur: 6.2, n: 3, w: 0.62, v: 1.5, r0: 1.4, R: 19, mult: 1.15, cold: 2, hold: 7.6 }),
  dj_snow: T({ kind: 'orbs', skin: 'snow', name: '눈덩이 굴리기', line: '구르는 눈덩이가 닿기 전에 깨뜨리세요', n: 4, d: 15, v: 1.45, hp: 0.01, heal: 0.03, atk: 0.05, hold: 1.4 }),
  sa_sun: T({ kind: 'pool', skin: 'sun', name: '떨어진 햇살', line: '햇살이 고인 자리를 밟지 마세요', n: 7, gap: 0.8, warn: 1, dur: 12, rad: 2.8, cut: 0.06, hold: 1.2 }),
  sa_halo: T({ kind: 'rings', skin: 'halo', name: '해무리', line: '빛이 끊긴 틈으로 지나가세요', warn: 1.4, n: 5, gap: 1.3, v: 8, R: 25, open: 2, w: 0.45, mult: 1.2, hold: 1.4 }),
};
for (const [k, m] of Object.entries(MOVES)) m.id = k;

// 우두머리마다 쓰는 두 가지
export const MOVES_OF = {
  mireuk: ['mi_bell', 'mi_palm'], jara: ['ja_tide', 'ja_whirl'], bulgasari: ['bu_iron', 'bu_slag'], geobuk: ['ge_quake', 'ge_rock'],
  frostgiant: ['fr_blizz', 'fr_ice'], firsttiger: ['ti_halo', 'ti_beam'], eoduksini: ['eo_shade', 'eo_ink'],
  dokkaebi_boss: ['do_ember', 'do_drum'], gumiho: ['gu_orb', 'gu_tail'], heukho: ['he_pack', 'he_moon'], gangcheori: ['ga_fire', 'ga_field'],
  jangsan: ['jg_voice', 'jg_cry'], dongjang: ['dj_wind', 'dj_snow'], samjogo: ['sa_sun', 'sa_halo'], gogae_beom: ['ti_halo', 'he_pack'],
};
// 들판의 우두머리가 악몽으로 돌아올 때의 레벨. 쓰러진 자리의 검은 꽃에 손을 대면 나타난다
export const MARE_FIELD = { dokkaebi_boss: 42, gumiho: 43, heukho: 45, gangcheori: 46, jangsan: 47, dongjang: 49, samjogo: 51 };
export const MARE_FIELD_IDS = Object.keys(MARE_FIELD);
export const mareMin = (lv) => lv - MARE.minus;
// 들판의 악몽을 꺾은 보상(별쇠). 우두머리마다 하루 첫 번은 넉넉하다
export const fieldIron = (first, rnd = Math.random) => (first ? 2 : rnd() < 0.4 ? 1 : 0);

// ---------------------------------------------------------------- 위험한 자리
const PI2 = Math.PI * 2;
const inRing = (M, mv, i, dx, dz, pad) => {      // 고리의 끊긴 틈에 서 있나
  const d = Math.hypot(dx, dz), a = Math.atan2(dx, dz), step = PI2 / M.open;
  for (let k = 0; k < M.open; k++) if (Math.abs(angleDiff(a, mv.a[i] + k * step)) < M.w + pad / Math.max(1, d)) return true;
  return false;
};
export const ringAt = (M, i, t) => (M.r0 || 1) + M.v * (t - M.warn - i * M.gap);        // 고리 i 의 반지름(아직이면 r0 보다 작다)
export const wallAt = (M, i, t) => -M.R + M.v * (t - M.warn - i * M.gap);                // 벽 i 가 한가운데에서 얼마나 왔나
export const sweepOn = (M, t) => t >= M.warn && t < M.warn + M.dur;
export const beamAt = (M, mv, k, t) => mv.a[0] + (k * PI2) / M.n + (mv.a[1] * M.w * Math.max(0, t - M.warn));
export function moveSec(M) {      // 다 끝날 때까지 걸리는 초
  if (M.kind === 'rings') return M.warn + (M.n - 1) * M.gap + M.R / M.v + 0.2;
  if (M.kind === 'wall') return M.warn + (M.n - 1) * M.gap + (2 * M.R) / M.v + 0.2;
  if (M.kind === 'sweep') return M.warn + M.dur + 0.2;
  if (M.kind === 'safe' || M.kind === 'pull') return M.T + 0.3;
  if (M.kind === 'bomb') return M.T + M.fuse + 0.3;
  if (M.kind === 'pool') return M.n * M.gap + M.warn + M.dur + 0.2;
  if (M.kind === 'chase') return M.n * M.gap + M.delay + 0.2;
  return 40;
}
// (x0,z0) 에서 (x1,z1) 로 움직이는 t0→t1 사이에 맞았나. 맞은 조각의 번호(고리·벽은 하나마다 한 번), 아니면 -1
export function struck(mv, x0, z0, t0, x1, z1, t1) {
  const M = MOVES[mv.k], dx = x1 - mv.x, dz = z1 - mv.z;
  switch (M.kind) {
    case 'rings': {
      const d0 = Math.hypot(x0 - mv.x, z0 - mv.z), d1 = Math.hypot(dx, dz), r0 = M.r0 || 1;
      for (let i = 0; i < M.n; i++) {
        const b = ringAt(M, i, t1); if (b <= r0) break;
        const a = Math.max(r0, ringAt(M, i, t0)); if (a > M.R) continue;
        if (d0 >= a && d1 < b && !inRing(M, mv, i, dx, dz, 0.35)) return i;
      }
      return -1;
    }
    case 'wall': {
      const s = Math.sin(mv.a[0]), c = Math.cos(mv.a[0]), u0 = (x0 - mv.x) * s + (z0 - mv.z) * c, u1 = dx * s + dz * c, side = dx * c - dz * s;
      if (Math.abs(side) > M.R + 1) return -1;
      for (let i = 0; i < M.n; i++) {
        const b = wallAt(M, i, t1); if (b <= -M.R) break;
        const a = Math.max(-M.R - 1, wallAt(M, i, t0)); if (a > M.R) continue;
        if (u0 >= a && u1 < b && Math.abs(side - mv.a[i + 1]) > M.w + 0.3) return i;
      }
      return -1;
    }
    case 'sweep': {
      if (!sweepOn(M, t1)) return -1;
      const d = Math.hypot(dx, dz); if (d < M.r0 || d > M.R) return -1;
      const a = Math.atan2(dx, dz);
      for (let k = 0; k < M.n; k++) { const off = angleDiff(a, beamAt(M, mv, k, t1)); if (Math.abs(off) < 1.5 && Math.abs(Math.sin(off)) * d < M.v / 2) return 0; }
      return -1;
    }
    case 'safe': return t0 < M.T && t1 >= M.T && Math.hypot(dx, dz) < M.R && !(mv.pts || []).some((p) => !p[2] && Math.hypot(x1 - p[0], z1 - p[1]) < M.rad + 0.3) ? 0 : -1;
    case 'pull': return t0 < M.T && t1 >= M.T && Math.hypot(dx, dz) < M.rad ? 0 : -1;
    case 'bomb': return mv.pts && t0 < M.T + M.fuse && t1 >= M.T + M.fuse && mv.pts.some((p) => Math.hypot(x1 - p[0], z1 - p[1]) < M.rad) ? 0 : -1;
    case 'pool': return (mv.pts || []).some((p) => t1 > p[2] + M.warn && t1 < p[2] + M.warn + M.dur && Math.hypot(x1 - p[0], z1 - p[1]) < M.rad - 0.2) ? 0 : -1;
    default: return -1;
  }
}
// 빨려 드는 힘(초당 m)
export function dragOf(mv, x, z, t) {
  const M = MOVES[mv.k]; if (M.kind !== 'pull' || t < M.warn || t >= M.T) return null;
  const dx = mv.x - x, dz = mv.z - z, d = Math.hypot(dx, dz); if (d < 0.6 || d > M.R) return null;
  const v = M.v * Math.min(1, (t - M.warn) / 0.6); return [(dx / d) * v, (dz / d) * v];
}

// ---------------------------------------------------------------- 어디로 피하나(자동사냥)
// → null 그대로 있어도 된다, { x, z 갈 곳, left 맞을 때까지 남은 초, roll 구르기로도 피할 수 있나, r 구를 방향 }
export function refuge(mv, x, z, t) {
  const M = MOVES[mv.k], dx = x - mv.x, dz = z - mv.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz);
  switch (M.kind) {
    case 'rings': {
      for (let i = 0; i < M.n; i++) {
        const left = M.warn + i * M.gap + (d - (M.r0 || 1)) / M.v - t;
        if (left < -0.2 || d > M.R || d < (M.r0 || 1)) continue;
        if (left > 1.9) return null;
        if (inRing(M, mv, i, dx, dz, -0.5)) return null;
        let best = 9; const step = PI2 / M.open; for (let k = 0; k < M.open; k++) { const q = angleDiff(mv.a[i] + k * step, a); if (Math.abs(q) < Math.abs(best)) best = q; }
        const g = a + best, D = Math.min(d, 7);
        return { x: mv.x + Math.sin(g) * D, z: mv.z + Math.cos(g) * D, left, roll: true, r: a + Math.PI };
      }
      return null;
    }
    case 'wall': {
      const s = Math.sin(mv.a[0]), c = Math.cos(mv.a[0]), u = dx * s + dz * c, side = dx * c - dz * s;
      for (let i = 0; i < M.n; i++) {
        const left = M.warn + i * M.gap + (u + M.R) / M.v - t;
        if (left < -0.2) continue;
        if (left > 2.6 || Math.abs(side - mv.a[i + 1]) < M.w - 0.4) return null;
        const o = mv.a[i + 1];
        return { x: mv.x + s * u + c * o, z: mv.z + c * u - s * o, left, roll: true, r: mv.a[0] + Math.PI };
      }
      return null;
    }
    case 'sweep': {
      if (t >= M.warn + M.dur || t < M.warn - 0.6 || d > M.R + 0.5) return null;
      let near = 9;      // 뒤쫓아 오는 줄기까지의 각도
      for (let k = 0; k < M.n; k++) { let q = angleDiff(a, beamAt(M, mv, k, t)) * mv.a[1]; if (q < -0.12) q += PI2; near = Math.min(near, q); }
      const slim = Math.asin(Math.min(1, (M.v / 2 + 0.7) / Math.max(1.5, d))), left = Math.max(0, (near - slim) / M.w);
      if (left > 0.9 && d < 7.5) return null;
      const g = a + mv.a[1] * 0.75, D = Math.max(M.r0 + 1.6, Math.min(d, 5.4));
      return { x: mv.x + Math.sin(g) * D, z: mv.z + Math.cos(g) * D, left, roll: true, r: a - mv.a[1] * (Math.PI / 2) };
    }
    case 'safe': {
      if (t >= M.T || d > M.R) return null;
      let best = null, bd = 1e9; for (const p of mv.pts || []) { if (p[2]) continue; const q = Math.hypot(x - p[0], z - p[1]); if (q < bd) { bd = q; best = p; } }
      if (!best || bd < M.rad - 0.8) return best ? { x, z, left: M.T - t, stay: true } : null;
      return M.T - t > bd / 5 + 2.2 ? null : { x: best[0], z: best[1], left: M.T - t };
    }
    case 'pull': return t < M.T && d < M.rad + 1.5 && M.T - t < 3.4 ? { x: mv.x + Math.sin(a) * (M.rad + 3), z: mv.z + Math.cos(a) * (M.rad + 3), left: M.T - t, roll: true, r: a } : null;
    case 'bomb': {
      if (!mv.pts) return null; const left = M.T + M.fuse - t; if (left < 0) return null;
      let best = null, bd = M.rad + 0.6; for (const p of mv.pts) { const q = Math.hypot(x - p[0], z - p[1]); if (q < bd) { bd = q; best = p; } }
      if (!best) return null; const g = bd > 0.2 ? Math.atan2(x - best[0], z - best[1]) : a;
      return { x: best[0] + Math.sin(g) * (M.rad + 1.2), z: best[1] + Math.cos(g) * (M.rad + 1.2), left, roll: true, r: g };
    }
    case 'pool': {
      let px = 0, pz = 0, n = 0, left = 9;
      for (const p of mv.pts || []) { const b = p[2] + M.warn; if (t > b + M.dur) continue; const ex = x - p[0], ez = z - p[1], q = Math.hypot(ex, ez); if (q < M.rad + 0.3) { const k = q > 0.05 ? 1 / q : 1; px += ex * k + (q > 0.05 ? 0 : 1); pz += ez * k; n++; left = Math.min(left, Math.max(0, b - t)); } }
      if (!n) return null; const l = Math.hypot(px, pz) || 1; return { x: x + (px / l) * 4, z: z + (pz / l) * 4, left, walk: true };
    }
    default: return null;
  }
}
