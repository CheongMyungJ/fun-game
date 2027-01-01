// 몬스터 정의.
//
// attacks[]: 몬스터 공격 패턴. 서버가 대상이 trigger 거리 안이고 cd 가 돌았으면 하나를 골라
//   'matk' 를 방송하고(예고), windup 초 뒤에 판정한다. 플레이어는 예고 장판을 보고 회피한다.
//   shape 'arc'    : range, angle           (몬스터 정면 부채꼴)
//   shape 'circle' : rad, fwd | atTarget    (atTarget 이면 예고 시점의 대상 위치에 원)
//   shape 'rect'   : len, wid, charge?      (charge 면 판정과 함께 몬스터가 len 만큼 돌진)
//   shape 'proj'   : speed, range, rad, n, spread(도)   (windup 뒤 발사, 서버가 탄을 시뮬레이션)
//   shape 'ring'   : rad, inner             (고리. inner 안쪽, 곧 몬스터 발치가 안전하다)
//   shape 'haz'    : pat, n, rad, delay ...  (windup 동안 몸짓만 하고, 그 뒤 바닥에 위험 지대를 깐다. 몬스터는 그대로 다음 행동을 한다)
//                    pat 'rain' 대상 둘레 spread 안에 n 개 한꺼번에,  'chase' gap 초마다 대상 발밑에 하나씩 n 번,  'line' 앞으로 한 줄로 n 개 차례로
//   shape 'hop'    : dist                    대상에게서 훌쩍 물러난다
//   shape 'howl'   : rad, dur                둘레의 같은 종류를 dur 초 동안 날뛰게 한다
//   공통: windup(초), mult(공격력 배율), cd(초), trigger(시전 시작 거리), recover(판정 뒤 경직 초), ph(이 단계부터 쓴다), next(이어서 바로 쓰는 공격 번호)
//   버릇: whiff(빗나가면 이만큼 비틀거린다), feint(이 확률로 한 박자 늦게 친다), brk(도중에 끊을 수 있는 큰 기술: '맥 끊기'),
//         dive(예고하는 동안 물·땅속에 숨어 때릴 수 없다), trail(돌진한 자리에 불길이 남는다 { rad, delay, mult })
//
//         cold(맞으면 이 초 동안 몸이 얼어 발이 느려진다), bind(맞으면 이 초 동안 줄에 감겨 발이 느려진다. 구르면 풀린다), shoe(맞으면 신을 빼앗겨 이 초 동안 맨발이 되고, 몬스터는 신을 안고 달아난다), pull(맞으면 몬스터 앞으로 끌려간다), behind(hop: 물러나지 않고 대상의 등 뒤에 나타난다)
//
// 몬스터의 버릇: split(쓰러지면 작은 것 둘로 갈라진다), guard(앞에서 때리면 이만큼 막는다. 틈이나 등 뒤를 노려야 한다), pack(이 안의 동무와 함께 덤빈다), stalk(숨어서 다가온다),
//   sham(허수아비인 척 서 있다가 다가오면 덤빈다. 먼저 알아보고 때리면 크게 다친다), fly(날아다닌다. 제풀에 비틀거리는 동안은 땅에 내려앉는다),
//   still(한자리에 박혀 밀리지도 기절하지도 않는다), ghost(때릴 수 없고 겨냥도 되지 않는다),
//   avenge(동무가 쓰러지면 날뛴다), deathHaz(쓰러진 자리가 터진다), thief(때리면서 엽전을 빼앗는다).  habit: 처음 만났을 때 알려 주는 한 줄
//
// phases[]: 우두머리의 단계. 체력이 at 비율 아래로 내려가면 넘어간다. haste(움직임·재사용), atk(공격력), call({ m, n } 졸개를 부른다), text(알림)
//
// look: 3D 모델 힌트. arch: 'biped'(두 발) | 'quad'(네 발) | 'serpent'(뱀)
// drops: [{ id, p(확률), n:[최소,최대] }],  eq: { p, tier } 장비 드랍(등급은 가중치 추첨)
import { MIRI_MONSTERS } from './mirimon.js';
import { LATE_MONSTERS } from './latemon.js';
import { tierAt } from './constants.js';

const shade = (cls, attacks) => ({
  name: '그림자', boss: true, lv: 20, hp: 30000, atk: 100, def: 0, xp: 0, gold: [0, 0], speed: 5.4, aggro: 99, leash: 999, radius: 0.6, attacks,
  phases: [{ at: 0.52, haste: 1.12, seize: 1 }, { at: 0.22, haste: 1.25, atk: 1.08, text: '그림자가 마지막 힘을 짜냅니다!' }],
  drops: [], eq: { p: 0, tier: 1 }, look: { arch: 'shade', cls, scale: 1, glow: '#9a7aff' },
});

export const MONSTERS = {
  imp: {
    name: '새끼 도깨비', habit: '방망이를 들면 옆으로 구르거나 뒤로 돌아가세요. 등 뒤를 때리면 더 아파합니다.', lv: 1, hp: 45, atk: 8, def: 0, xp: 14, gold: [1, 4], speed: 2.8, aggro: 7, leash: 24, radius: 0.5,
    attacks: [{ shape: 'arc', range: 1.9, angle: 110, windup: 0.55, mult: 1, cd: 1.9, trigger: 1.6, recover: 0.4 }],
    drops: [{ id: 'club_shard', p: 0.4, n: [1, 1] }, { id: 'pot_hp1', p: 0.08, n: [1, 1] }], eq: { p: 0.05, tier: 1 },
    look: { arch: 'biped', scale: 0.72, skin: '#86c06c', cloth: '#8a5a2b', horns: 1, weapon: 'club', eyes: '#fff27a' },
  },
  boar: {
    name: '멧돼지', habit: '돌진을 피하면 제풀에 비틀거립니다. 그때가 기회입니다.', lv: 3, hp: 140, atk: 18, def: 2, xp: 34, gold: [2, 6], speed: 3.4, aggro: 8, leash: 26, radius: 0.8,
    attacks: [
      { shape: 'rect', len: 6.5, wid: 2.0, charge: true, whiff: 1.8, windup: 0.85, mult: 1.35, cd: 4.5, trigger: 6, recover: 0.7 },
      { shape: 'arc', range: 2.2, angle: 100, windup: 0.5, mult: 1, cd: 2.0, trigger: 1.9, recover: 0.4 },
    ],
    drops: [{ id: 'boar_hide', p: 0.5, n: [1, 2] }, { id: 'pot_hp1', p: 0.08, n: [1, 1] }], eq: { p: 0.06, tier: 1 },
    look: { arch: 'quad', scale: 0.95, body: '#6b4a32', belly: '#4a3324', tusks: true, snout: 'long', tail: 'short', eyes: '#ffb37a' },
  },
  wolf: {
    name: '잿빛 늑대', pack: 10, habit: '무리 지어 덤빕니다. 울부짖기 시작하면 기절시켜 끊으세요. 끝까지 울면 모두 날뜁니다.', lv: 5, hp: 275, atk: 30, def: 3, xp: 62, gold: [3, 9], speed: 4.4, aggro: 10, leash: 30, radius: 0.7,
    attacks: [
      { shape: 'arc', range: 2.3, angle: 100, windup: 0.42, mult: 1, cd: 1.6, trigger: 2.0, recover: 0.35 },
      { shape: 'rect', len: 5, wid: 1.8, charge: true, windup: 0.6, mult: 1.3, cd: 5, trigger: 5, recover: 0.5 },
      { shape: 'howl', rad: 13, dur: 7, windup: 1.3, mult: 0, cd: 15, trigger: 10, recover: 0.4, brk: 1 },
    ],
    drops: [{ id: 'wolf_fang', p: 0.45, n: [1, 2] }, { id: 'stone_a', p: 0.02, n: [1, 1] }], eq: { p: 0.07, tier: 2 },
    look: { arch: 'quad', scale: 0.9, body: '#8b8f98', belly: '#c9ccd2', snout: 'long', ears: 'point', tail: 'bushy', eyes: '#ffe46b' },
  },
  dokkaebi: {
    name: '도깨비', thief: true, habit: '속임수로 한 박자 늦게 내려치기도 합니다. 맞으면 엽전을 빼앗기지만, 잡으면 두 배로 돌려받습니다.', lv: 7, hp: 510, atk: 48, def: 5, xp: 98, gold: [5, 14], speed: 3.0, aggro: 9, leash: 28, radius: 0.75,
    attacks: [
      { shape: 'arc', range: 2.8, angle: 130, windup: 0.6, feint: 0.35, mult: 1, cd: 2.0, trigger: 2.4, recover: 0.4 },
      { shape: 'circle', rad: 2.6, fwd: 2.0, windup: 0.9, mult: 1.4, cd: 5.5, trigger: 3.2, recover: 0.6 },
    ],
    drops: [{ id: 'dokkaebi_horn', p: 0.42, n: [1, 1] }, { id: 'stone_w', p: 0.025, n: [1, 1] }, { id: 'pot_hp2', p: 0.06, n: [1, 1] }], eq: { p: 0.07, tier: 2 },
    look: { arch: 'biped', scale: 1.15, skin: '#c0564a', cloth: '#3b5a7a', horns: 2, weapon: 'spikedClub', eyes: '#fff27a', bulky: true },
  },
  jangseung: {
    name: '장승귀', guard: 0.55, habit: '앞에서 때리면 단단한 몸이 막아 냅니다. 뒤로 돌아가거나 내려친 틈을 노리세요.', lv: 9, hp: 720, atk: 60, def: 9, xp: 140, gold: [6, 16], speed: 2.3, aggro: 8, leash: 26, radius: 0.8,
    attacks: [
      { shape: 'circle', rad: 3.6, fwd: 0, windup: 1.1, mult: 1.3, cd: 4.5, trigger: 3.0, recover: 0.6 },
      { shape: 'arc', range: 2.8, angle: 120, windup: 0.7, mult: 1, cd: 2.2, trigger: 2.4, recover: 0.6 },
      { shape: 'haz', pat: 'line', n: 5, gap: 0.13, rad: 1.6, delay: 0.75, windup: 0.6, mult: 1.1, cd: 9, trigger: 9, recover: 0.6 },
    ],
    drops: [{ id: 'cursed_wood', p: 0.45, n: [1, 1] }, { id: 'stone_a', p: 0.03, n: [1, 1] }, { id: 'pine_log', p: 0.3, n: [1, 2] }], eq: { p: 0.07, tier: 3 },
    look: { arch: 'biped', scale: 1.25, skin: '#6e5238', cloth: '#4a3826', totem: true, eyes: '#ff5a3a', stiff: true },
  },
  dokkaebi_boss: {
    name: '두억시니', title: '도깨비 터의 우두머리', boss: true, lv: 10, hp: 16000, atk: 90, def: 10, xp: 1300, gold: [80, 140], speed: 3.2, aggro: 14, leash: 40, radius: 1.5,
    attacks: [
      { shape: 'arc', range: 5.0, angle: 160, windup: 0.9, mult: 1, cd: 2.6, trigger: 4.2, recover: 0.5 },
      { shape: 'circle', rad: 6, atTarget: true, windup: 1.4, mult: 1.6, cd: 9, trigger: 12, recover: 0.8, leap: true },
      { shape: 'circle', rad: 5.2, fwd: 0, windup: 1.3, mult: 1.4, cd: 7, trigger: 4.5, recover: 0.6, brk: 1 },
      { shape: 'haz', pat: 'chase', n: 4, gap: 0.55, rad: 2.8, delay: 0.95, windup: 0.7, mult: 1.2, cd: 12, trigger: 14, recover: 0.4, ph: 1 },
      { shape: 'ring', rad: 10, inner: 3.6, windup: 1.35, mult: 1.6, cd: 13, trigger: 9, recover: 0.7, ph: 1 },
    ],
    phases: [{ at: 0.55, haste: 1.15, call: { m: 'imp', n: 3 }, text: '두억시니가 방망이로 땅을 울려 졸개를 부릅니다!' }],
    drops: [{ id: 'dokkaebi_horn', p: 1, n: [3, 5] }, { id: 'c_head_horn', p: 0.15, n: [1, 1] }, { id: 'stone_w', p: 1, n: [1, 2] }, { id: 'stone_a', p: 1, n: [1, 2] }, { id: 'pot_hp2', p: 1, n: [2, 3] }],
    eq: { p: 1, tier: 3, minRarity: 1 },
    look: { arch: 'biped', scale: 2.0, skin: '#8a2e2e', cloth: '#2a2a3a', horns: 2, weapon: 'spikedClub', eyes: '#ffd23a', bulky: true, mane: '#1a1a1a' },
  },
  fox: {
    name: '불여우', habit: '다가가면 훌쩍 물러나 불덩이를 쏩니다. 구석으로 몰거나 단숨에 파고드세요.', lv: 12, hp: 1260, atk: 83, def: 8, xp: 220, gold: [9, 22], speed: 4.0, aggro: 12, leash: 32, radius: 0.7,
    attacks: [
      { shape: 'proj', speed: 14, range: 17, rad: 0.7, windup: 0.7, mult: 1, cd: 2.6, trigger: 12, recover: 0.4 },
      { shape: 'arc', range: 2.3, angle: 100, windup: 0.45, mult: 1.1, cd: 2.0, trigger: 2.0, recover: 0.35 },
      { shape: 'hop', dist: 8, windup: 0.35, mult: 0, cd: 8, trigger: 3, recover: 0.1, next: 0 },
    ],
    drops: [{ id: 'fox_orb', p: 0.42, n: [1, 1] }, { id: 'stone_w', p: 0.03, n: [1, 1] }, { id: 'pot_mp2', p: 0.06, n: [1, 1] }], eq: { p: 0.07, tier: 3 },
    look: { arch: 'quad', scale: 0.85, body: '#e07a2e', belly: '#fff1dc', snout: 'long', ears: 'point', tail: 'bushy', tails: 3, eyes: '#7ad7ff', glow: '#6ad0ff' },
  },
  gumiho: {
    name: '천년 구미호', title: '여우고개의 주인', boss: true, lv: 15, hp: 40000, atk: 132, def: 14, xp: 2800, gold: [160, 260], speed: 4.6, aggro: 16, leash: 45, radius: 1.4,
    attacks: [
      { shape: 'proj', speed: 15, range: 22, rad: 0.8, n: 5, spread: 50, windup: 0.9, mult: 0.9, cd: 4, trigger: 16, recover: 0.5 },
      { shape: 'circle', rad: 5.6, fwd: 0, windup: 1.0, mult: 1.3, cd: 6, trigger: 4.5, recover: 0.5 },
      { shape: 'rect', len: 11, wid: 3, charge: true, windup: 0.9, mult: 1.5, cd: 8, trigger: 11, recover: 0.7 },
      { shape: 'arc', range: 4.2, angle: 130, windup: 0.6, mult: 1, cd: 2.2, trigger: 3.6, recover: 0.4 },
      { shape: 'haz', pat: 'rain', n: 9, rad: 2.6, spread: 11, delay: 1.2, windup: 0.7, mult: 1.1, cd: 11, trigger: 18, recover: 0.4, ph: 1 },
      { shape: 'proj', speed: 11, range: 24, rad: 0.8, n: 12, spread: 360, windup: 1.2, mult: 0.9, cd: 10, trigger: 16, recover: 0.4, ph: 1, next: 6, brk: 1 },
      { shape: 'proj', speed: 16, range: 24, rad: 0.8, n: 7, spread: 80, windup: 0.6, mult: 0.9, cd: 10, trigger: 99, recover: 0.5, ph: 9 },
      { shape: 'ring', rad: 12, inner: 4, windup: 1.3, mult: 1.6, cd: 13, trigger: 11, recover: 0.6, ph: 2 },
    ],
    phases: [
      { at: 0.66, haste: 1.1, text: '구미호의 꼬리마다 여우불이 타오릅니다!' },
      { at: 0.33, haste: 1.25, atk: 1.1, call: { m: 'fox', n: 2 }, text: '궁지에 몰린 구미호가 권속을 불러 모읍니다!' },
    ],
    drops: [{ id: 'fox_orb', p: 1, n: [4, 6] }, { id: 'c_head_fox', p: 0.15, n: [1, 1] }, { id: 'stone_w', p: 1, n: [2, 3] }, { id: 'stone_a', p: 1, n: [2, 3] }, { id: 'jade', p: 1, n: [2, 4] }],
    eq: { p: 1, tier: 4, minRarity: 1 },
    look: { arch: 'quad', scale: 1.9, body: '#f4f1ea', belly: '#ffffff', snout: 'long', ears: 'point', tail: 'bushy', tails: 9, eyes: '#ff4a6a', glow: '#8ad8ff' },
  },
  imugi: {
    name: '이무기', habit: '물속으로 사라지면 발밑을 보세요. 솟구친 뒤에는 한동안 숨을 고릅니다.', lv: 14, hp: 1600, atk: 101, def: 10, xp: 290, gold: [10, 26], speed: 3.2, aggro: 10, leash: 28, radius: 0.9, amphibious: true,
    attacks: [
      { shape: 'arc', range: 3.2, angle: 90, windup: 0.5, mult: 1, cd: 2.0, trigger: 2.8, recover: 0.4 },
      { shape: 'circle', rad: 3.8, fwd: 0, windup: 0.95, mult: 1.35, cd: 5.5, trigger: 3.2, recover: 0.6 },
      { shape: 'proj', speed: 13, range: 15, rad: 0.7, windup: 0.8, mult: 0.9, cd: 6, trigger: 11, recover: 0.4 },
      { shape: 'circle', rad: 3.2, atTarget: true, leap: true, dive: true, windup: 1.25, mult: 1.5, cd: 10, trigger: 12, recover: 1.3 },
    ],
    drops: [{ id: 'imugi_scale', p: 0.45, n: [1, 1] }, { id: 'stone_a', p: 0.035, n: [1, 1] }], eq: { p: 0.07, tier: 4 },
    look: { arch: 'serpent', scale: 1.2, body: '#2f6b5e', belly: '#c9d8a0', horns: 1, eyes: '#ffd23a', glow: '#7affc0' },
  },
  statue: {
    name: '석상 병사', guard: 0.7, habit: '정면은 돌벽과 같습니다. 창을 내지른 틈에 뒤로 돌아가세요.', lv: 16, hp: 2100, atk: 120, def: 22, xp: 370, gold: [12, 30], speed: 2.5, aggro: 9, leash: 26, radius: 0.85,
    attacks: [
      { shape: 'rect', len: 5.2, wid: 1.7, windup: 0.8, mult: 1.2, cd: 2.6, trigger: 4.2, recover: 0.8 },
      { shape: 'circle', rad: 3.8, fwd: 1.5, windup: 1.15, mult: 1.5, cd: 6, trigger: 3.4, recover: 0.7 },
    ],
    drops: [{ id: 'statue_core', p: 0.42, n: [1, 1] }, { id: 'jade', p: 0.1, n: [1, 1] }, { id: 'stone_w', p: 0.04, n: [1, 1] }], eq: { p: 0.07, tier: 4 },
    look: { arch: 'biped', scale: 1.35, skin: '#8d8f8a', cloth: '#6c6e69', stone: true, weapon: 'spear', eyes: '#7affea', helmet: true, stiff: true },
  },
  shadowtiger: {
    name: '먹범', stalk: true, habit: '그림자에 숨어 다가옵니다. 일렁이는 자리를 잘 보세요.', lv: 18, hp: 2800, atk: 146, def: 14, xp: 460, gold: [15, 36], speed: 4.8, aggro: 12, leash: 32, radius: 0.95,
    attacks: [
      { shape: 'arc', range: 2.9, angle: 120, windup: 0.42, mult: 1, cd: 1.7, trigger: 2.5, recover: 0.35 },
      { shape: 'rect', len: 8, wid: 2.2, charge: true, windup: 0.7, mult: 1.45, cd: 5.5, trigger: 8, recover: 0.6 },
    ],
    drops: [{ id: 'shadow_fur', p: 0.45, n: [1, 1] }, { id: 'stone_w', p: 0.05, n: [1, 1] }, { id: 'stone_a', p: 0.05, n: [1, 1] }, { id: 'pot_hp3', p: 0.06, n: [1, 1] }], eq: { p: 0.08, tier: 5 },
    look: { arch: 'quad', scale: 1.2, body: '#23232b', belly: '#3a3a46', stripes: '#5a4a8a', snout: 'short', ears: 'round', tail: 'long', eyes: '#c79bff', glow: '#7a5aff' },
  },
  heukho: {
    name: '흑호', title: '호랑이언덕의 주인', boss: true, lv: 20, hp: 120000, atk: 195, def: 20, xp: 9000, gold: [500, 800], speed: 5.0, aggro: 20, leash: 44, radius: 2.0,
    attacks: [
      { shape: 'arc', range: 6.5, angle: 150, windup: 0.75, mult: 1, cd: 2.2, trigger: 5.5, recover: 0.45, next: 8, nextP: 0.45 },
      { shape: 'rect', len: 15, wid: 4.2, charge: true, windup: 1.0, mult: 1.5, cd: 7, trigger: 15, recover: 0.8 },
      { shape: 'circle', rad: 9.5, fwd: 0, windup: 1.6, mult: 1.7, cd: 11, trigger: 8, recover: 0.8, brk: 1 },
      { shape: 'proj', speed: 12, range: 26, rad: 0.9, n: 10, spread: 360, windup: 1.1, mult: 0.9, cd: 9, trigger: 20, recover: 0.5 },
      { shape: 'circle', rad: 5.5, atTarget: true, windup: 1.2, mult: 1.4, cd: 6, trigger: 18, recover: 0.6, leap: true },
      { shape: 'haz', pat: 'chase', n: 5, gap: 0.5, rad: 3.4, delay: 0.95, windup: 0.7, mult: 1.2, cd: 13, trigger: 22, recover: 0.4, ph: 1 },
      { shape: 'ring', rad: 15, inner: 5, windup: 1.4, mult: 1.7, cd: 14, trigger: 14, recover: 0.7, ph: 1 },
      { shape: 'haz', pat: 'rain', n: 14, rad: 3.2, spread: 15, delay: 1.25, windup: 0.8, mult: 1.2, cd: 12, trigger: 24, recover: 0.4, ph: 2 },
      { shape: 'arc', range: 7, angle: 170, windup: 0.5, mult: 1.15, cd: 2, trigger: 99, recover: 0.5, ph: 9 },
    ],
    phases: [
      { at: 0.7, haste: 1.1, text: '흑호의 발톱에 검은 기운이 어립니다!' },
      { at: 0.35, haste: 1.25, atk: 1.12, call: { m: 'shadowtiger', n: 2 }, text: '흑호가 포효하자 그림자에서 먹범이 기어 나옵니다!' },
    ],
    drops: [{ id: 'tiger_claw', p: 1, n: [1, 1] }, { id: 'c_back_tiger', p: 0.12, n: [1, 1] }, { id: 'shadow_fur', p: 1, n: [5, 8] }, { id: 'stone_w', p: 1, n: [3, 5] }, { id: 'stone_a', p: 1, n: [3, 5] }, { id: 'jade', p: 1, n: [3, 5] }],
    eq: { p: 1, tier: 5, minRarity: 2 },
    look: { arch: 'quad', scale: 2.6, body: '#15151b', belly: '#2a2a36', stripes: '#b03030', snout: 'short', ears: 'round', tail: 'long', eyes: '#ff3a3a', glow: '#ff4a2a', tiger: true },
  },

  // ---------------------------------------------------------------- 저승 어귀 (22~28)
  yacha: {
    name: '야차', pack: 9, avenge: true, habit: '동무가 쓰러지면 남은 야차가 날뜁니다. 한꺼번에 쓰러뜨리거나 거리를 두세요.', lv: 22, hp: 4250, atk: 184, def: 24, xp: 690, gold: [22, 48], speed: 3.8, aggro: 11, leash: 32, radius: 0.85,
    attacks: [
      { shape: 'arc', range: 3.2, angle: 140, windup: 0.55, mult: 1, cd: 1.9, trigger: 2.7, recover: 0.35, next: 2, nextP: 0.4 },
      { shape: 'rect', len: 8, wid: 2.4, charge: true, windup: 0.75, mult: 1.4, cd: 6, trigger: 8, recover: 0.6 },
      { shape: 'circle', rad: 3.4, fwd: 1.6, windup: 0.6, mult: 1.3, cd: 4, trigger: 2.8, recover: 0.55 },
    ],
    drops: [{ id: 'yacha_horn', p: 0.42, n: [1, 1] }, { id: 'stone_w', p: 0.06, n: [1, 1] }, { id: 'pot_hp3', p: 0.06, n: [1, 1] }], eq: { p: 0.08, tier: 5 },
    look: { arch: 'biped', scale: 1.3, skin: '#4a62b0', cloth: '#5e1f2c', horns: 2, weapon: 'spikedClub', eyes: '#ffe04a', bulky: true, mane: '#c0392b' },
  },
  geuseundae: {
    name: '그슨대', deathHaz: { rad: 3.8, delay: 1.1, mult: 1.6 }, habit: '쓰러지면 그림자가 터집니다. 숨을 끊자마자 물러나세요.', lv: 24, hp: 4500, atk: 195, def: 18, xp: 790, gold: [24, 54], speed: 3.0, aggro: 12, leash: 30, radius: 0.85,
    attacks: [
      { shape: 'proj', speed: 13, range: 18, rad: 0.75, n: 3, spread: 36, windup: 0.75, mult: 0.9, cd: 3.2, trigger: 13, recover: 0.4 },
      { shape: 'haz', pat: 'chase', n: 3, gap: 0.6, rad: 2.5, delay: 0.9, windup: 0.6, mult: 1.15, cd: 8, trigger: 13, recover: 0.3 },
      { shape: 'circle', rad: 4, fwd: 0, windup: 0.95, mult: 1.35, cd: 5, trigger: 3, recover: 0.6 },
    ],
    drops: [{ id: 'shade_cloth', p: 0.42, n: [1, 1] }, { id: 'stone_a', p: 0.06, n: [1, 1] }, { id: 'pot_mp2', p: 0.08, n: [1, 1] }], eq: { p: 0.08, tier: 5 },
    look: { arch: 'biped', scale: 1.5, skin: '#2b2436', cloth: '#16111f', totem: true, eyes: '#e05aff', stiff: true, glow: '#9a5aff' },
  },
  bulgae: {
    name: '불개', habit: '달려간 자리에 불길이 남습니다. 지나간 길을 밟지 마세요.', lv: 26, hp: 5850, atk: 221, def: 20, xp: 900, gold: [27, 60], speed: 5.0, aggro: 13, leash: 34, radius: 0.95,
    attacks: [
      { shape: 'arc', range: 3, angle: 120, windup: 0.42, mult: 1, cd: 1.7, trigger: 2.5, recover: 0.35 },
      { shape: 'rect', len: 9, wid: 2.4, charge: true, trail: { rad: 1.7, delay: 0.7, mult: 0.9 }, windup: 0.7, mult: 1.45, cd: 5.5, trigger: 9, recover: 0.5 },
      { shape: 'haz', pat: 'line', n: 5, gap: 0.12, rad: 2, delay: 0.85, windup: 0.5, mult: 1.15, cd: 7, trigger: 11, recover: 0.4 },
    ],
    drops: [{ id: 'ember', p: 0.42, n: [1, 1] }, { id: 'stone_w', p: 0.06, n: [1, 1] }, { id: 'pot_hp3', p: 0.07, n: [1, 1] }], eq: { p: 0.085, tier: 6 },
    look: { arch: 'quad', scale: 1.15, body: '#5a1a12', belly: '#ff8a3a', snout: 'long', ears: 'point', tail: 'bushy', eyes: '#ffe46b', glow: '#ff6a1a' },
  },
  gangcheori: {
    name: '강철이', title: '저승 어귀를 말려 버린 용', boss: true, lv: 28, hp: 235000, atk: 280, def: 26, xp: 24000, gold: [1100, 1700], speed: 4.4, aggro: 20, leash: 46, radius: 2.0, amphibious: true,
    attacks: [
      { shape: 'arc', range: 7, angle: 140, windup: 0.75, mult: 1, cd: 2.2, trigger: 6, recover: 0.4, next: 8, nextP: 0.5 },
      { shape: 'rect', len: 17, wid: 4.6, windup: 1.05, mult: 1.6, cd: 8, trigger: 16, recover: 0.7 },
      { shape: 'circle', rad: 9, fwd: 0, windup: 1.5, mult: 1.6, cd: 10, trigger: 8, recover: 0.7, brk: 1 },
      { shape: 'proj', speed: 14, range: 26, rad: 0.9, n: 9, spread: 110, windup: 0.9, mult: 0.9, cd: 6, trigger: 20, recover: 0.4 },
      { shape: 'haz', pat: 'line', n: 8, gap: 0.1, rad: 3, delay: 0.95, windup: 0.6, mult: 1.3, cd: 9, trigger: 22, recover: 0.4 },
      { shape: 'haz', pat: 'rain', n: 14, rad: 3.2, spread: 16, delay: 1.25, windup: 0.8, mult: 1.2, cd: 12, trigger: 24, recover: 0.4, ph: 1 },
      { shape: 'ring', rad: 16, inner: 5.2, windup: 1.35, mult: 1.7, cd: 14, trigger: 15, recover: 0.6, ph: 1 },
      { shape: 'proj', speed: 12, range: 28, rad: 0.9, n: 16, spread: 360, windup: 1.2, mult: 0.9, cd: 10, trigger: 22, recover: 0.4, ph: 2, next: 4, brk: 1 },
      { shape: 'circle', rad: 6, fwd: 3, windup: 0.55, mult: 1.25, cd: 2, trigger: 99, recover: 0.5, ph: 9 },
      { shape: 'haz', pat: 'chase', n: 6, gap: 0.45, rad: 3.4, delay: 0.9, windup: 0.6, mult: 1.2, cd: 13, trigger: 24, recover: 0.4, ph: 2 },
    ],
    phases: [
      { at: 0.7, haste: 1.1, text: '강철이가 숨을 들이켜자 땅이 타들어 갑니다!' },
      { at: 0.35, haste: 1.25, atk: 1.12, call: { m: 'bulgae', n: 2 }, text: '강철이의 불길에서 불개가 뛰쳐나옵니다!' },
    ],
    drops: [{ id: 'gang_scale', p: 1, n: [1, 1] }, { id: 'c_body_yongpo', p: 0.12, n: [1, 1] }, { id: 'ember', p: 1, n: [5, 8] }, { id: 'stone_w', p: 1, n: [4, 6] }, { id: 'stone_a', p: 1, n: [4, 6] }, { id: 'jade', p: 1, n: [4, 7] }, { id: 'essence', p: 1, n: [40, 70] }],
    eq: { p: 1, tier: 6, minRarity: 2 },
    look: { arch: 'serpent', scale: 2.3, body: '#7a1f18', belly: '#e8b060', horns: 2, eyes: '#ffe04a', glow: '#ff6a1a' },
  },

  // ---------------------------------------------------------------- 바람벌 (25~29)
  heojaebi: {
    name: '허재비', sham: true, habit: '진짜 허수아비 틈에 섞여 꼼짝 않습니다. 고개를 돌리는 놈을 찾아 먼저 때리면 크게 휘청입니다.', lv: 25, hp: 5150, atk: 207, def: 19, xp: 850, gold: [25, 56], speed: 4.3, aggro: 6, leash: 32, radius: 0.7,
    attacks: [
      { shape: 'arc', range: 3.1, angle: 150, windup: 0.5, feint: 0.25, mult: 1, cd: 1.8, trigger: 2.6, recover: 0.35 },
      { shape: 'circle', rad: 3.5, fwd: 0, windup: 0.8, mult: 1.3, cd: 6, trigger: 2.8, recover: 0.5, next: 1, nextP: 0.35 },
      { shape: 'circle', rad: 3, atTarget: true, leap: true, windup: 0.9, mult: 1.35, cd: 7.5, trigger: 10, recover: 0.7 },
      { shape: 'proj', speed: 12, range: 18, rad: 0.7, n: 3, spread: 40, windup: 0.7, mult: 0.8, cd: 8, trigger: 13, recover: 0.4 },
    ],
    drops: [{ id: 'straw_doll', p: 0.42, n: [1, 1] }, { id: 'stone_w', p: 0.06, n: [1, 1] }, { id: 'pot_hp3', p: 0.07, n: [1, 1] }], eq: { p: 0.083, tier: 6 },
    look: { arch: 'biped', reed: 'straw', scale: 1.12, skin: '#d9b45e', cloth: '#5a6a92', eyes: '#ff8a3a', glow: '#ff9a3a' },
  },
  gale: {
    name: '회오리매', fly: true, habit: '하늘에서 내리꽂힙니다. 옆으로 피하면 땅에 처박혀 한동안 날지 못하니 그때 몰아치세요.', lv: 26, hp: 5300, atk: 218, def: 16, xp: 900, gold: [26, 58], speed: 5.4, aggro: 14, leash: 38, radius: 0.85,
    attacks: [
      { shape: 'arc', range: 3, angle: 120, windup: 0.45, mult: 1, cd: 1.9, trigger: 2.6, recover: 0.4 },
      { shape: 'rect', len: 12, wid: 2.6, charge: true, whiff: 2.4, windup: 0.9, mult: 1.55, cd: 5.5, trigger: 12, recover: 0.6 },
      { shape: 'haz', pat: 'line', n: 5, gap: 0.12, rad: 1.9, delay: 0.8, windup: 0.6, mult: 1.1, cd: 8, trigger: 12, recover: 0.4 },
      { shape: 'hop', dist: 7, windup: 0.35, mult: 0, cd: 9, trigger: 3, recover: 0.2 },
    ],
    drops: [{ id: 'gale_feather', p: 0.42, n: [1, 1] }, { id: 'stone_a', p: 0.06, n: [1, 1] }, { id: 'pot_mp2', p: 0.08, n: [1, 1] }], eq: { p: 0.084, tier: 6 },
    look: { arch: 'bird', scale: 1.25, body: '#7a5a3e', belly: '#f3e6cc', eyes: '#ffd23a', glow: '#9ae8ff' },
  },
  susal: {
    name: '수살귀', habit: '사슬 닻을 던져 끌어당깁니다. 닻이 날아오면 옆으로 구르세요. 끌려가면 곧바로 내려칩니다.', lv: 27, hp: 6350, atk: 232, def: 21, xp: 965, gold: [28, 62], speed: 3.7, aggro: 12, leash: 32, radius: 0.85, amphibious: true,
    attacks: [
      { shape: 'arc', range: 3.1, angle: 130, windup: 0.55, mult: 1, cd: 2, trigger: 2.6, recover: 0.4 },
      { shape: 'rect', len: 12, wid: 1.9, pull: 1, windup: 0.95, mult: 0.7, cd: 7, trigger: 11.5, recover: 0.15, next: 2 },
      { shape: 'circle', rad: 3.4, fwd: 1.4, windup: 0.75, mult: 1.45, cd: 5, trigger: 2.8, recover: 0.7 },
      { shape: 'circle', rad: 3.2, atTarget: true, leap: true, dive: true, windup: 1.25, mult: 1.3, cd: 11, trigger: 13, recover: 0.6 },
    ],
    drops: [{ id: 'sea_lantern', p: 0.42, n: [1, 1] }, { id: 'stone_w', p: 0.06, n: [1, 1] }, { id: 'pot_hp3', p: 0.07, n: [1, 2] }], eq: { p: 0.085, tier: 6 },
    look: { arch: 'biped', reed: 'drowned', scale: 1.2, skin: '#7fa8a4', cloth: '#2f4a5e', eyes: '#8affe4', glow: '#6affdc' },
  },
  topge: {
    name: '탑게', guard: 0.7, habit: '집게와 돌탑이 앞을 막습니다. 옆으로 들이받다 빗나가면 탑 무게에 뒤집히니 그때 배를 치세요.', lv: 28, hp: 7100, atk: 245, def: 30, xp: 1070, gold: [30, 66], speed: 3.5, aggro: 11, leash: 30, radius: 1.15, amphibious: true,
    attacks: [
      { shape: 'arc', range: 3.4, angle: 120, windup: 0.6, mult: 1, cd: 2.1, trigger: 2.8, recover: 0.45, next: 0, nextP: 0.3 },
      { shape: 'rect', len: 10, wid: 3.2, charge: true, whiff: 3, windup: 0.9, mult: 1.5, cd: 6.5, trigger: 10, recover: 0.6 },
      { shape: 'circle', rad: 4.2, fwd: 0, windup: 0.95, mult: 1.35, cd: 7, trigger: 3.2, recover: 0.6 },
      { shape: 'haz', pat: 'rain', n: 5, rad: 1.8, spread: 6, delay: 1, windup: 0.6, mult: 1.1, cd: 10, trigger: 13, recover: 0.4 },
    ],
    drops: [{ id: 'tower_stone', p: 0.42, n: [1, 1] }, { id: 'stone_a', p: 0.07, n: [1, 1] }, { id: 'pot_hp3', p: 0.07, n: [1, 2] }], eq: { p: 0.087, tier: 6 },
    look: { arch: 'crab', scale: 1.15, skin: '#c8553a', belly: '#ffe2bc', stone: '#a8aca0', eyes: '#20182a', glow: '#ffc06a' },
  },

  // ---------------------------------------------------------------- 흰뫼 (30~40)
  nundo: {
    name: '눈토깨비', habit: '던지는 눈덩이에 맞으면 몸이 얼어 발이 느려집니다. 눈덩이를 피하고 바짝 붙으세요.', lv: 30, hp: 7700, atk: 267, def: 24, xp: 1180, gold: [32, 70], speed: 4.0, aggro: 12, leash: 32, radius: 0.75,
    attacks: [
      { shape: 'proj', speed: 14, range: 17, rad: 0.75, n: 3, spread: 30, cold: 3, windup: 0.75, mult: 0.85, cd: 4.2, trigger: 13, recover: 0.4 },
      { shape: 'arc', range: 2.7, angle: 130, windup: 0.5, feint: 0.3, mult: 1, cd: 1.9, trigger: 2.3, recover: 0.4 },
      { shape: 'circle', rad: 3, atTarget: true, leap: true, windup: 0.95, mult: 1.35, cd: 8, trigger: 9, recover: 0.8 },
    ],
    drops: [{ id: 'snow_orb', p: 0.42, n: [1, 1] }, { id: 'stone_a', p: 0.06, n: [1, 1] }, { id: 'pot_hp3', p: 0.07, n: [1, 2] }], eq: { p: 0.085, tier: 6 },
    look: { arch: 'biped', snow: 'imp', scale: 1.0, skin: '#a9c8ea', cloth: '#f2f7ff', horns: 1, eyes: '#ffd23a' },
  },
  snowman: {
    name: '눈사람 귀신', split: 1, habit: '쓰러지면 작은 눈사람 둘로 갈라집니다. 구르는 것을 피하면 제풀에 어지러워합니다.', lv: 31, hp: 7900, atk: 279, def: 20, xp: 1050, gold: [32, 72], speed: 3.2, aggro: 10, leash: 30, radius: 0.95,
    attacks: [
      { shape: 'rect', len: 10, wid: 2.8, charge: true, whiff: 1.8, cold: 2, windup: 0.9, mult: 1.45, cd: 6, trigger: 9, recover: 0.6 },
      { shape: 'arc', range: 2.9, angle: 130, windup: 0.6, mult: 1, cd: 2.1, trigger: 2.5, recover: 0.45 },
      { shape: 'circle', rad: 3.8, fwd: 0, windup: 1.0, mult: 1.35, cd: 6.5, trigger: 3, recover: 0.6 },
    ],
    drops: [{ id: 'snow_orb', p: 0.45, n: [1, 1] }, { id: 'carrot', p: 0.35, n: [1, 1] }, { id: 'stone_w', p: 0.05, n: [1, 1] }], eq: { p: 0.085, tier: 6 },
    look: { arch: 'biped', snow: 'man', scale: 1.15, skin: '#f4f9ff', cloth: '#c23a3a', eyes: '#20242c' },
  },
  frostwolf: {
    name: '서리늑대', pack: 11, habit: '무리로 덤비며 서리 이빨로 발을 얼립니다. 울부짖기 시작하면 기절시켜 끊으세요.', lv: 32, hp: 8300, atk: 290, def: 22, xp: 1330, gold: [35, 78], speed: 5.2, aggro: 12, leash: 34, radius: 0.85,
    attacks: [
      { shape: 'arc', range: 2.7, angle: 110, windup: 0.42, mult: 1, cd: 1.6, trigger: 2.3, recover: 0.35 },
      { shape: 'rect', len: 7.5, wid: 2, charge: true, cold: 2.5, windup: 0.62, mult: 1.35, cd: 5, trigger: 7, recover: 0.5 },
      { shape: 'howl', rad: 14, dur: 8, windup: 1.3, mult: 0, cd: 15, trigger: 11, recover: 0.4, brk: 1 },
      { shape: 'haz', pat: 'line', n: 4, gap: 0.12, rad: 1.8, delay: 0.8, cold: 2, windup: 0.5, mult: 1.1, cd: 9, trigger: 9, recover: 0.4 },
    ],
    drops: [{ id: 'frost_fang', p: 0.42, n: [1, 1] }, { id: 'stone_w', p: 0.06, n: [1, 1] }, { id: 'pot_hp3', p: 0.07, n: [1, 2] }], eq: { p: 0.085, tier: 7 },
    look: { arch: 'quad', snow: 'wolf', scale: 1.15, body: '#dfe9f6', belly: '#ffffff', snout: 'long', ears: 'point', tail: 'bushy', eyes: '#6ad8ff', glow: '#8ae4ff' },
  },
  changgwi: {
    name: '창귀', habit: '흐느끼다가 사라지면 등 뒤를 보세요. 뒤에서 할퀸 다음에는 한동안 비틀거립니다.', lv: 33, hp: 8700, atk: 305, def: 18, xp: 1420, gold: [36, 82], speed: 3.6, aggro: 12, leash: 32, radius: 0.75,
    attacks: [
      { shape: 'proj', speed: 12, range: 18, rad: 0.8, n: 2, spread: 24, windup: 0.75, mult: 0.9, cd: 3.4, trigger: 13, recover: 0.4 },
      { shape: 'arc', range: 2.8, angle: 120, windup: 0.5, mult: 1, cd: 2, trigger: 2.4, recover: 0.4 },
      { shape: 'hop', dist: 2.3, behind: true, windup: 0.9, mult: 0, cd: 9, trigger: 12, recover: 0.05, next: 3 },
      { shape: 'arc', range: 3.4, angle: 150, windup: 0.6, mult: 1.5, cd: 1, trigger: 99, recover: 1.5, ph: 9 },
      { shape: 'haz', pat: 'chase', n: 3, gap: 0.55, rad: 2.5, delay: 0.9, windup: 0.6, mult: 1.1, cd: 10, trigger: 13, recover: 0.4 },
    ],
    drops: [{ id: 'ghost_tear', p: 0.42, n: [1, 1] }, { id: 'stone_a', p: 0.06, n: [1, 1] }, { id: 'pot_mp2', p: 0.08, n: [1, 2] }], eq: { p: 0.085, tier: 7 },
    look: { arch: 'biped', snow: 'ghost', scale: 1.1, skin: '#cfd8e8', cloth: '#eef2f8', eyes: '#7ad0ff', glow: '#9ad8ff' },
  },
  jangsan: {
    name: '장산범', title: '사람 목소리를 훔치는 흰 범', boss: true, lv: 34, hp: 340000, atk: 362, def: 28, xp: 34500, gold: [1500, 2300], speed: 5.3, aggro: 20, leash: 46, radius: 1.9,
    attacks: [
      { shape: 'arc', range: 6.6, angle: 150, windup: 0.7, mult: 1, cd: 2.1, trigger: 5.6, recover: 0.4, next: 9, nextP: 0.5 },
      { shape: 'rect', len: 16, wid: 4.2, charge: true, windup: 0.95, mult: 1.5, cd: 7, trigger: 16, recover: 0.7 },
      { shape: 'circle', rad: 5.4, atTarget: true, leap: true, dive: true, windup: 1.5, mult: 1.6, cd: 11, trigger: 22, recover: 1.1 },
      { shape: 'circle', rad: 9.5, fwd: 0, windup: 1.55, mult: 1.65, cd: 12, trigger: 8, recover: 0.7, brk: 1 },
      { shape: 'hop', dist: 3.4, behind: true, windup: 0.55, mult: 0, cd: 10, trigger: 16, recover: 0.05, next: 9 },
      { shape: 'haz', pat: 'chase', n: 5, gap: 0.48, rad: 3.2, delay: 0.92, cold: 2, windup: 0.7, mult: 1.15, cd: 12, trigger: 24, recover: 0.4 },
      { shape: 'proj', speed: 13, range: 26, rad: 0.9, n: 12, spread: 360, windup: 1.1, mult: 0.9, cd: 10, trigger: 20, recover: 0.4, ph: 1 },
      { shape: 'ring', rad: 15, inner: 5, windup: 1.35, mult: 1.65, cd: 14, trigger: 14, recover: 0.6, ph: 1 },
      { shape: 'haz', pat: 'rain', n: 14, rad: 3.1, spread: 15, delay: 1.2, cold: 2, windup: 0.8, mult: 1.15, cd: 12, trigger: 24, recover: 0.4, ph: 2 },
      { shape: 'arc', range: 7, angle: 165, windup: 0.5, mult: 1.15, cd: 1, trigger: 99, recover: 0.5, ph: 9 },
    ],
    phases: [
      { at: 0.7, haste: 1.1, call: { m: 'changgwi', n: 2 }, text: '"살려 주세요…." 아이 목소리가 들립니다. 창귀가 장산범 곁으로 모여듭니다!' },
      { at: 0.35, haste: 1.25, atk: 1.1, call: { m: 'changgwi', n: 2 }, text: '"이리 와, 여기야." 내 목소리입니다! 장산범이 눈보라 속을 뛰어다닙니다!' },
    ],
    drops: [{ id: 'jangsan_fur', p: 1, n: [1, 1] }, { id: 'c_back_jangsan', p: 0.12, n: [1, 1] }, { id: 'ghost_tear', p: 1, n: [5, 8] }, { id: 'stone_w', p: 1, n: [5, 7] }, { id: 'stone_a', p: 1, n: [5, 7] }, { id: 'ice_crystal', p: 1, n: [4, 7] }, { id: 'essence', p: 1, n: [50, 80] }],
    eq: { p: 1, tier: 7, minRarity: 2 },
    look: { arch: 'quad', snow: 'jangsan', scale: 2.3, body: '#f3f6fb', belly: '#ffffff', stripes: '#b9c4d6', snout: 'short', ears: 'round', tail: 'long', eyes: '#ff4a5a', glow: '#bfe6ff', tiger: true },
  },
  toad: {
    name: '끓는 두꺼비', habit: '숨을 끊으면 뜨거운 김이 터집니다. 높이 뛰면 떨어질 자리에서 비키세요.', deathHaz: { rad: 3.8, delay: 1.0, mult: 1.5 }, lv: 34, hp: 10300, atk: 313, def: 26, xp: 1500, gold: [38, 86], speed: 3.0, aggro: 11, leash: 30, radius: 1.0, amphibious: true,
    attacks: [
      { shape: 'rect', len: 7.5, wid: 1.6, windup: 0.6, mult: 1.1, cd: 2.4, trigger: 6.4, recover: 0.4 },
      { shape: 'circle', rad: 3.8, atTarget: true, leap: true, windup: 1.05, mult: 1.5, cd: 6.5, trigger: 12, recover: 0.8 },
      { shape: 'haz', pat: 'rain', n: 5, rad: 2.3, spread: 6, delay: 1.0, windup: 0.7, mult: 1.1, cd: 8, trigger: 14, recover: 0.4 },
      { shape: 'circle', rad: 3.4, fwd: 0, windup: 0.8, mult: 1.2, cd: 4, trigger: 2.6, recover: 0.5 },
    ],
    drops: [{ id: 'toad_oil', p: 0.42, n: [1, 1] }, { id: 'stone_a', p: 0.06, n: [1, 1] }, { id: 'pot_hp4', p: 0.06, n: [1, 1] }], eq: { p: 0.085, tier: 7 },
    look: { arch: 'quad', toad: true, scale: 1.2, body: '#b0743f', belly: '#f8dca8', eyes: '#ffd23a', glow: '#ff8a3a' },
  },
  icedeer: {
    name: '얼음뿔 사슴', avenge: true, habit: '들이받기를 피하면 뿔이 눈에 박혀 꼼짝 못 합니다. 동무를 잃은 사슴은 사나워집니다.', lv: 35, hp: 10400, atk: 330, def: 24, xp: 1590, gold: [40, 90], speed: 5.4, aggro: 11, leash: 36, radius: 0.95,
    attacks: [
      { shape: 'rect', len: 12, wid: 2.4, charge: true, whiff: 2.2, windup: 0.85, mult: 1.6, cd: 5.5, trigger: 11, recover: 0.5 },
      { shape: 'arc', range: 3.2, angle: 130, windup: 0.5, mult: 1, cd: 1.9, trigger: 2.7, recover: 0.4 },
      { shape: 'haz', pat: 'line', n: 6, gap: 0.1, rad: 1.9, delay: 0.85, cold: 2.5, windup: 0.6, mult: 1.15, cd: 8, trigger: 12, recover: 0.4 },
    ],
    drops: [{ id: 'ice_antler', p: 0.42, n: [1, 1] }, { id: 'stone_w', p: 0.06, n: [1, 1] }, { id: 'ice_crystal', p: 0.15, n: [1, 1] }], eq: { p: 0.085, tier: 8 },
    look: { arch: 'quad', deer: true, scale: 1.2, body: '#e6ecf4', belly: '#ffffff', eyes: '#4ab8ff', glow: '#9ae8ff' },
  },
  spearman: {
    name: '겨울 창병', guard: 0.65, pack: 8, habit: '앞은 얼음 방패가 막습니다. 창을 내지른 틈이나 등 뒤를 노리세요.', lv: 37, hp: 12200, atk: 356, def: 38, xp: 1800, gold: [44, 98], speed: 3.5, aggro: 11, leash: 32, radius: 0.8,
    attacks: [
      { shape: 'rect', len: 5.6, wid: 1.8, windup: 0.6, mult: 1.1, cd: 2.1, trigger: 4.6, recover: 0.7 },
      { shape: 'rect', len: 9, wid: 2.4, charge: true, windup: 0.8, mult: 1.4, cd: 6.5, trigger: 9, recover: 0.9 },
      { shape: 'circle', rad: 3.6, fwd: 1.2, cold: 2, windup: 0.9, mult: 1.3, cd: 6, trigger: 3, recover: 0.7 },
    ],
    drops: [{ id: 'winter_iron', p: 0.42, n: [1, 1] }, { id: 'stone_a', p: 0.07, n: [1, 1] }, { id: 'pot_hp4', p: 0.07, n: [1, 1] }], eq: { p: 0.09, tier: 8 },
    look: { arch: 'biped', snow: 'soldier', scale: 1.25, skin: '#8fb4d8', cloth: '#3a4a72', weapon: 'spear', eyes: '#8af0ff', helmet: true, glow: '#8ae4ff' },
  },
  bowman: {
    name: '겨울 궁병', habit: '멀리서 화살을 퍼붓고, 다가가면 물러납니다. 화살 사이로 파고들어 구석으로 모세요.', lv: 38, hp: 10900, atk: 368, def: 24, xp: 1880, gold: [46, 102], speed: 4.2, aggro: 14, leash: 34, radius: 0.7,
    attacks: [
      { shape: 'proj', speed: 19, range: 22, rad: 0.6, n: 1, spread: 0, windup: 0.6, mult: 1, cd: 2.2, trigger: 17, recover: 0.3, next: 4, nextP: 0.35 },
      { shape: 'proj', speed: 16, range: 20, rad: 0.6, n: 5, spread: 44, cold: 2, windup: 0.9, mult: 0.85, cd: 7, trigger: 15, recover: 0.5 },
      { shape: 'haz', pat: 'rain', n: 7, rad: 2.2, spread: 7, delay: 1.15, windup: 0.8, mult: 1.1, cd: 10, trigger: 18, recover: 0.4 },
      { shape: 'hop', dist: 8, windup: 0.35, mult: 0, cd: 7, trigger: 3.4, recover: 0.1, next: 0 },
      { shape: 'proj', speed: 19, range: 22, rad: 0.6, n: 1, spread: 0, windup: 0.4, mult: 1, cd: 1, trigger: 99, recover: 0.4, ph: 9 },
    ],
    drops: [{ id: 'winter_iron', p: 0.42, n: [1, 1] }, { id: 'stone_w', p: 0.07, n: [1, 1] }, { id: 'pot_mp3', p: 0.07, n: [1, 1] }], eq: { p: 0.09, tier: 8 },
    look: { arch: 'biped', snow: 'soldier', scale: 1.15, skin: '#8fb4d8', cloth: '#5a3a5e', weapon: 'bow', eyes: '#8af0ff', helmet: true, glow: '#8ae4ff' },
  },
  dongjang: {
    name: '동장군', title: '봄을 가둔 겨울의 임금', boss: true, lv: 40, hp: 500000, atk: 455, def: 34, xp: 52000, gold: [2200, 3200], speed: 4.6, aggro: 22, leash: 40, radius: 1.8,
    attacks: [
      { shape: 'arc', range: 7, angle: 150, windup: 0.78, mult: 1, cd: 2.2, trigger: 6, recover: 0.4, next: 10, nextP: 0.55 },
      { shape: 'rect', len: 18, wid: 4.2, windup: 1.05, mult: 1.6, cd: 7, trigger: 16, recover: 0.7 },
      { shape: 'rect', len: 17, wid: 4.4, charge: true, cold: 2.5, windup: 1.0, mult: 1.45, cd: 9, trigger: 17, recover: 0.8 },
      { shape: 'circle', rad: 10, fwd: 0, cold: 3.5, windup: 1.6, mult: 1.6, cd: 12, trigger: 9, recover: 0.8, brk: 1 },
      { shape: 'haz', pat: 'line', n: 9, gap: 0.1, rad: 2.8, delay: 0.95, cold: 2, windup: 0.6, mult: 1.25, cd: 8, trigger: 22, recover: 0.4 },
      { shape: 'circle', rad: 6, atTarget: true, leap: true, windup: 1.2, mult: 1.5, cd: 9, trigger: 20, recover: 0.7 },
      { shape: 'haz', pat: 'rain', n: 16, rad: 3.1, spread: 17, delay: 1.25, cold: 2, windup: 0.8, mult: 1.2, cd: 12, trigger: 26, recover: 0.4, ph: 1 },
      { shape: 'ring', rad: 17, inner: 5.4, cold: 3, windup: 1.4, mult: 1.7, cd: 14, trigger: 16, recover: 0.6, ph: 1 },
      { shape: 'haz', pat: 'chase', n: 7, gap: 0.42, rad: 3.2, delay: 0.9, windup: 0.6, mult: 1.2, cd: 13, trigger: 26, recover: 0.4, ph: 2 },
      { shape: 'proj', speed: 13, range: 28, rad: 0.9, n: 18, spread: 360, cold: 2, windup: 1.2, mult: 0.9, cd: 10, trigger: 24, recover: 0.4, ph: 2, next: 1, brk: 1 },
      { shape: 'arc', range: 7.4, angle: 175, windup: 0.5, mult: 1.15, cd: 1, trigger: 99, recover: 0.45, ph: 9 },
    ],
    phases: [
      { at: 0.72, haste: 1.08, call: { m: 'spearman', n: 2 }, text: '동장군이 칼을 들자 하늘못 위로 칼바람이 붑니다!' },
      { at: 0.42, haste: 1.18, atk: 1.08, text: '하늘못의 얼음이 갈라지며 겨울이 온통 쏟아져 나옵니다!' },
      { at: 0.16, haste: 1.3, atk: 1.12, text: '동장군의 투구가 깨졌습니다! 마지막 추위를 버텨 내세요!' },
    ],
    drops: [{ id: 'winter_seal', p: 1, n: [1, 1] }, { id: 'c_head_dongjang', p: 0.12, n: [1, 1] }, { id: 'winter_iron', p: 1, n: [6, 9] }, { id: 'stone_w', p: 1, n: [6, 9] }, { id: 'stone_a', p: 1, n: [6, 9] }, { id: 'ice_crystal', p: 1, n: [6, 9] }, { id: 'essence', p: 1, n: [70, 110] }],
    eq: { p: 1, tier: 8, minRarity: 2 },
    look: { arch: 'biped', snow: 'general', scale: 1.95, skin: '#9ac0e2', cloth: '#26365e', weapon: 'glaive', eyes: '#aef4ff', helmet: true, glow: '#8ae4ff' },
  },
  // ---------------------------------------------------------------- 해거름 (38~40)
  yagwang: {
    name: '야광귀', habit: '신을 벗겨 달아납니다. 맨발이면 발이 느려지니, 신을 안고 달아나는 뒤를 쫓아 잡으세요. 훔친 만큼 더 내놓습니다.', lv: 38, hp: 11600, atk: 372, def: 24, xp: 1920, gold: [47, 104], speed: 5.0, aggro: 12, leash: 40, radius: 0.7,
    attacks: [
      { shape: 'arc', range: 2.8, angle: 130, windup: 0.46, mult: 1, cd: 1.8, trigger: 2.3, recover: 0.35 },
      { shape: 'rect', len: 7.5, wid: 2, charge: true, shoe: 4, windup: 0.72, mult: 0.9, cd: 9, trigger: 7, recover: 0.2 },
      { shape: 'circle', rad: 3.2, atTarget: true, leap: true, windup: 0.95, mult: 1.35, cd: 7, trigger: 10, recover: 0.8 },
      { shape: 'hop', dist: 6, windup: 0.3, mult: 0, cd: 10, trigger: 3, recover: 0.2 },
    ],
    drops: [{ id: 'glow_shoe', p: 0.42, n: [1, 1] }, { id: 'stone_a', p: 0.07, n: [1, 1] }, { id: 'pot_hp4', p: 0.07, n: [1, 1] }], eq: { p: 0.09, tier: 8 },
    look: { arch: 'biped', dusk: 'glow', scale: 1.0, skin: '#38426a', cloth: '#d8b46a', eyes: '#d8ff5a', glow: '#c8ff6a' },
  },
  moonrabbit: {
    name: '떡메 든 달토끼', habit: '떡메를 쿵, 쿵, 쿠웅 세 박자로 내려칩니다. 마지막 박자를 피하면 떡메를 뽑느라 한참 빈틈을 보입니다.', lv: 39, hp: 13200, atk: 384, def: 28, xp: 2020, gold: [48, 108], speed: 4.4, aggro: 11, leash: 34, radius: 0.8,
    attacks: [
      { shape: 'circle', rad: 2.9, fwd: 2, windup: 0.6, mult: 0.8, cd: 4.6, trigger: 3, recover: 0.05, next: 1 },
      { shape: 'circle', rad: 2.9, fwd: 2.4, windup: 0.5, mult: 0.8, cd: 1, trigger: 99, recover: 0.05, ph: 9, next: 2 },
      { shape: 'circle', rad: 4.4, fwd: 2.8, windup: 1.0, mult: 1.7, cd: 1, trigger: 99, recover: 1.7, ph: 9 },
      { shape: 'circle', rad: 3.8, atTarget: true, leap: true, windup: 1.0, mult: 1.4, cd: 8, trigger: 13, recover: 0.7 },
      { shape: 'arc', range: 3.2, angle: 140, windup: 0.5, mult: 1, cd: 2.2, trigger: 2.7, recover: 0.4 },
    ],
    drops: [{ id: 'moon_rice', p: 0.44, n: [1, 1] }, { id: 'stone_w', p: 0.07, n: [1, 1] }, { id: 'pot_mp3', p: 0.07, n: [1, 1] }], eq: { p: 0.09, tier: 8 },
    look: { arch: 'biped', dusk: 'rabbit', scale: 1.12, skin: '#f4f1ff', cloth: '#5a6ab8', eyes: '#ff5a7a', glow: '#bcd0ff' },
  },
  ropesnake: {
    name: '줄구렁이', habit: '썩은 동아줄인 척 늘어져 있다가 몸을 감습니다. 감기면 얼른 굴러서 푸세요. 늦으면 그대로 조여 옵니다.', lv: 39, hp: 12600, atk: 390, def: 22, xp: 2040, gold: [48, 108], speed: 4.0, aggro: 11, leash: 34, radius: 0.85,
    attacks: [
      { shape: 'arc', range: 3.6, angle: 100, windup: 0.5, mult: 1, cd: 1.9, trigger: 3, recover: 0.4 },
      { shape: 'rect', len: 10.5, wid: 1.8, bind: 3, windup: 0.85, mult: 0.6, cd: 8, trigger: 10, recover: 0.1, next: 2 },
      { shape: 'circle', rad: 3.6, atTarget: true, windup: 1.15, mult: 1.6, cd: 6.5, trigger: 9, recover: 0.8 },
      { shape: 'haz', pat: 'line', n: 6, gap: 0.12, rad: 1.8, delay: 0.85, windup: 0.6, mult: 1.1, cd: 9, trigger: 12, recover: 0.4 },
    ],
    drops: [{ id: 'rotten_rope', p: 0.44, n: [1, 1] }, { id: 'stone_a', p: 0.07, n: [1, 1] }, { id: 'pot_hp4', p: 0.07, n: [1, 1] }], eq: { p: 0.09, tier: 8 },
    look: { arch: 'serpent', rope: true, scale: 1.2, body: '#6a5334', belly: '#3a2c22', eyes: '#ff7a3a', glow: '#a86aff' },
  },
  mimictiger: {
    name: '흉내범', sham: true, habit: '치마저고리에 머릿수건을 쓰고 아낙인 척 서 있습니다. 치마 밑으로 꼬리가 보이면 먼저 때리세요. 크게 휘청입니다.', lv: 40, hp: 14800, atk: 408, def: 30, xp: 2200, gold: [52, 114], speed: 5.0, aggro: 7, leash: 36, radius: 0.95,
    attacks: [
      { shape: 'arc', range: 3.6, angle: 140, windup: 0.5, feint: 0.25, mult: 1, cd: 1.9, trigger: 3, recover: 0.35, next: 0, nextP: 0.3 },
      { shape: 'rect', len: 11, wid: 2.6, charge: true, whiff: 1.8, windup: 0.85, mult: 1.5, cd: 6.5, trigger: 11, recover: 0.5 },
      { shape: 'circle', rad: 4, atTarget: true, leap: true, windup: 1.0, mult: 1.45, cd: 7.5, trigger: 13, recover: 0.7 },
      { shape: 'howl', rad: 14, dur: 8, windup: 1.3, mult: 0, cd: 16, trigger: 11, recover: 0.4, brk: 1 },
    ],
    drops: [{ id: 'blood_susu', p: 0.44, n: [1, 1] }, { id: 'stone_w', p: 0.08, n: [1, 1] }, { id: 'pot_hp4', p: 0.08, n: [1, 1] }], eq: { p: 0.095, tier: 8 },
    look: { arch: 'biped', dusk: 'mimic', scale: 1.3, skin: '#d8893e', belly: '#f4e2c4', stripes: '#2a1a16', cloth: '#b8433a', eyes: '#ffd84a' },
  },
  // 끝없는 고개(shared/gogae.js)의 길을 막는 범. 열째 고개마다 몸소 일어선다
  gogae_beom: {
    name: '고개지기 범', title: '떡 하나 주면 안 잡아먹는 자', boss: true, lv: 50, hp: 900000, atk: 560, def: 40, xp: 60000, gold: [900, 1400], speed: 5.4, aggro: 60, leash: 99, radius: 1.8,
    attacks: [
      { shape: 'arc', range: 6.6, angle: 150, windup: 0.75, mult: 1, cd: 2.3, trigger: 5.6, recover: 0.45, next: 0, nextP: 0.35 },
      { shape: 'rect', len: 18, wid: 4.2, charge: true, windup: 1.0, mult: 1.45, cd: 7.5, trigger: 16, recover: 0.8, whiff: 1.6 },
      { shape: 'circle', rad: 5.8, atTarget: true, leap: true, windup: 1.2, mult: 1.45, cd: 8.5, trigger: 20, recover: 0.7 },
      { shape: 'circle', rad: 9.5, fwd: 0, windup: 1.6, mult: 1.6, cd: 13, trigger: 8, recover: 0.8, brk: 1 },
      { shape: 'haz', pat: 'chase', n: 5, gap: 0.5, rad: 3.1, delay: 0.95, windup: 0.6, mult: 1.15, cd: 12, trigger: 24, recover: 0.4 },
      { shape: 'ring', rad: 15, inner: 5, windup: 1.4, mult: 1.6, cd: 14, trigger: 14, recover: 0.7, ph: 1 },
    ],
    phases: [{ at: 0.6, haste: 1.1, text: '고개지기 범이 머릿수건을 고쳐 묶습니다. "떡은 이제 됐다."' }, { at: 0.3, haste: 1.22, atk: 1.1, text: '고개지기 범이 배고픈 소리로 웁니다!' }],
    drops: [{ id: 'tiger_claw', p: 1, n: [1, 1] }], eq: { p: 1, tier: 10, minRarity: 2 },
    look: { arch: 'quad', scale: 2.2, body: '#e08a3c', belly: '#fff2dc', stripes: '#3a2019', snout: 'short', ears: 'round', tail: 'long', eyes: '#ffe07a', glow: '#ffb84a', tiger: true, scarf: true },
  },
  // 하늘 마루에서만 만난다. 싸움은 server/game/skyfight.js 가 이끈다
  firsttiger: {
    name: '첫 범', title: '하늘에서 떨어진 자', boss: true, marks: [{ at: 0.7 }, { at: 0.36 }], lv: 40, hp: 600000, atk: 432, def: 34, xp: 60000, gold: [2600, 3600], speed: 5.2, aggro: 40, leash: 99, radius: 2.0,
    attacks: [
      { shape: 'arc', range: 7, angle: 150, windup: 0.8, mult: 1, cd: 2.4, trigger: 6, recover: 0.45, next: 8, nextP: 0.45 },
      { shape: 'rect', len: 20, wid: 4.6, charge: true, windup: 1.05, mult: 1.45, cd: 8, trigger: 18, recover: 0.8 },
      { shape: 'circle', rad: 6.4, atTarget: true, leap: true, windup: 1.25, mult: 1.5, cd: 9.5, trigger: 22, recover: 0.8 },
      { shape: 'circle', rad: 10.5, fwd: 0, windup: 1.6, mult: 1.6, cd: 13, trigger: 9, recover: 0.8, brk: 1 },
      { shape: 'proj', speed: 12, range: 28, rad: 0.95, n: 12, spread: 360, windup: 1.05, mult: 0.9, cd: 11, trigger: 24, recover: 0.4 },
      { shape: 'haz', pat: 'chase', n: 5, gap: 0.5, rad: 3.2, delay: 0.95, windup: 0.6, mult: 1.15, cd: 13, trigger: 26, recover: 0.4 },
      { shape: 'haz', pat: 'rain', n: 14, rad: 3.1, spread: 15, delay: 1.25, windup: 0.8, mult: 1.2, cd: 13, trigger: 26, recover: 0.4, ph: 1 },
      { shape: 'haz', pat: 'line', n: 9, gap: 0.1, rad: 2.8, delay: 0.95, windup: 0.6, mult: 1.2, cd: 9, trigger: 24, recover: 0.4, ph: 1 },
      { shape: 'arc', range: 7.4, angle: 170, windup: 0.5, mult: 1.1, cd: 1, trigger: 99, recover: 0.5, ph: 9 },
    ],
    drops: [{ id: 'sky_rope', p: 1, n: [1, 1] }, { id: 'c_back_haedal', p: 0.12, n: [1, 1] }, { id: 'blood_susu', p: 1, n: [6, 9] }, { id: 'stone_w', p: 1, n: [6, 9] }, { id: 'stone_a', p: 1, n: [6, 9] }, { id: 'essence', p: 1, n: [80, 120] }],
    eq: { p: 1, tier: 8, minRarity: 3 },
    look: { arch: 'quad', first: true, scale: 2.5, body: '#c8742e', belly: '#ffe9c4', stripes: '#3a1c16', snout: 'short', ears: 'round', tail: 'long', eyes: '#fff2a0', glow: '#ffb03a', tiger: true },
  },
  ...MIRI_MONSTERS, ...LATE_MONSTERS,
  // 섬거북(걸어 다니는 섬). 몸은 때릴 수 없고(ghost) 다리와 쇠못이 따로 있다. 싸움은 server/game/titan.js 가 이끈다
  geobuk: {
    name: '섬거북', title: '산을 등에 진 거북', boss: true, ghost: true, marks: [{ at: 1 / 3 }, { at: 2 / 3 }], lv: 30, hp: 300000, atk: 262, def: 30, xp: 21000, gold: [900, 1350], speed: 0, aggro: 0, leash: 999, radius: 2,
    attacks: [
      { shape: 'circle', rad: 5.4, atTarget: true, windup: 1.35, mult: 1.15, cd: 3.4, trigger: 21, recover: 0.7 },                    // 0 발 구르기
      { shape: 'rect', len: 29, back: -10, wid: 7, windup: 1.25, mult: 1.35, cd: 6, trigger: 28, recover: 0.9 },                     // 1 머리로 내리찍기
      { shape: 'arc', range: 27, angle: 120, windup: 1.4, mult: 1.25, cd: 7, trigger: 27, recover: 0.9 },                            // 2 꼬리 휩쓸기
      { shape: 'arc', range: 42, angle: 44, windup: 1.8, mult: 1.4, cd: 12, trigger: 42, recover: 1 },                               // 3 물줄기 뿜기
      { shape: 'circle', rad: 15.5, fwd: 0, windup: 2.1, mult: 1.7, cd: 15, trigger: 15, recover: 1.3 },                              // 4 배로 깔아뭉개기
      { shape: 'haz', pat: 'rain', n: 9, rad: 2.7, spread: 12, delay: 1.35, windup: 0.9, mult: 1.05, cd: 11, trigger: 44, recover: 0.6 },   // 5 등의 산에서 바위가 쏟아진다
      { shape: 'ring', rad: 43, inner: 16, windup: 2.3, mult: 1.4, cd: 20, trigger: 44, recover: 0.7, ph: 1 },                        // 6 너울: 몸 밑만 안전하다
    ],
    drops: [{ id: 'isle_moss', p: 1, n: [4, 7] }, { id: 'stone_w', p: 1, n: [4, 6] }, { id: 'stone_a', p: 1, n: [4, 6] }, { id: 'essence', p: 1, n: [38, 58] }],
    eq: { p: 1, tier: 7, minRarity: 2 },
    look: { arch: 'titan', scale: 10, skin: '#6f8f6a', belly: '#d8cfa0', shell: '#6a5f48', moss: '#7fae52', eyes: '#ffb23a', glow: '#8ae4ff' },
  },
  // 악몽 단계의 우두머리가 부르는 구슬(여우 구슬, 쇳덩이, 눈덩이). 우두머리에게 흘러가 힘이 된다(server/game/mare.js)
  mare_orb: {
    name: '맺힌 구슬', still: true, lv: 42, hp: 9000, atk: 0, def: 20, xp: 0, gold: [0, 0], speed: 0, aggro: 0, leash: 999, radius: 0.85, attacks: [], drops: [], eq: { p: 0, tier: 6 }, look: { arch: 'orb', h: 1.9 },
  },
  // 문파 마을 연무장의 허수아비(shared/gvil.js, server/game/gvil.js). 열다섯 초 동안 친 것을 재 준다
  gv_dummy: {
    name: '연무장 허수아비', still: true, lv: 50, hp: 9e6, atk: 0, def: 60, xp: 0, gold: [0, 0], speed: 0, aggro: 0, leash: 999, radius: 0.55, attacks: [], drops: [], eq: { p: 0, tier: 6 }, look: { arch: 'dummy', h: 2 },
  },
  // 천 마디 지네(shared/jine.js, server/game/jine.js). 체력은 싸움터에 모인 사람 수로 정해진다
  jine: {
    name: '천 마디 지네', still: true, boss: true, lv: 40, hp: 1000, atk: 0, def: 10, xp: 0, gold: [0, 0], speed: 0, aggro: 0, leash: 999, radius: 1.7, attacks: [], drops: [], eq: { p: 0, tier: 6 }, look: { arch: 'jine', part: 'head', h: 2.4 },
  },
  jine_seg: {
    name: '지네의 마디', still: true, lv: 40, hp: 1000, atk: 0, def: 10, xp: 0, gold: [0, 0], speed: 0, aggro: 0, leash: 999, radius: 1.45, attacks: [], drops: [], eq: { p: 0, tier: 6 }, look: { arch: 'jine', part: 'seg', h: 1.7 },
  },
  // 은혜 갚은 두꺼비: 지네골에 살며, 지네가 나타나면 함께 싸운다
  bigtoad: {
    name: '은혜 갚은 두꺼비', lv: 40, hp: 1, atk: 0, def: 0, xp: 0, gold: [0, 0], speed: 4, aggro: 0, leash: 999, radius: 2, attacks: [], drops: [], eq: { p: 0, tier: 6 }, ally: true,
    look: { arch: 'quad', toad: true, big: true, scale: 2.7, body: '#5f8a4a', belly: '#f4ecc8', eyes: '#ffd23a', glow: '#8ae8d0' },
  },
  geobuk_leg: {
    name: '섬거북의 다리', still: true, lv: 30, hp: 26000, atk: 0, def: 30, xp: 0, gold: [0, 0], speed: 0, aggro: 0, leash: 999, radius: 2.1, attacks: [], drops: [], eq: { p: 0, tier: 6 }, look: { arch: 'part', part: 'leg', h: 5 },
  },
  geobuk_nail: {
    name: '검은 쇠못', still: true, lv: 30, hp: 42000, atk: 250, def: 30, xp: 0, gold: [0, 0], speed: 0, aggro: 0, leash: 999, radius: 0.9,
    attacks: [{ shape: 'circle', rad: 5.6, fwd: 0, cold: 2, windup: 1.3, mult: 0.9, cd: 7.5, trigger: 9, recover: 0.4 }],      // 못에서 서리가 번진다
    drops: [], eq: { p: 0, tier: 6 }, look: { arch: 'part', part: 'nail', h: 3.2 },
  },
  frostgiant: {
    name: '서리 거인', title: '산성을 통째로 얼린 주먹', boss: true, lv: 35, hp: 300000, atk: 352, def: 32, xp: 29000, gold: [1050, 1550], speed: 3.7, aggro: 30, leash: 99, radius: 2.0,
    attacks: [
      { shape: 'arc', range: 6.6, angle: 140, windup: 0.85, mult: 1, cd: 2.4, trigger: 5.6, recover: 0.5 },
      { shape: 'circle', rad: 6, atTarget: true, windup: 1.15, mult: 1.4, cd: 7, trigger: 18, recover: 0.6 },
      { shape: 'circle', rad: 9, fwd: 0, cold: 3, windup: 1.55, mult: 1.65, cd: 11, trigger: 8, recover: 0.8, brk: 1 },
      { shape: 'haz', pat: 'line', n: 8, gap: 0.11, rad: 2.8, delay: 0.95, cold: 2, windup: 0.6, mult: 1.2, cd: 8, trigger: 20, recover: 0.4 },
      { shape: 'rect', len: 15, wid: 4.6, charge: true, windup: 1.1, mult: 1.45, cd: 10, trigger: 15, recover: 0.8 },
      { shape: 'haz', pat: 'rain', n: 12, rad: 3, spread: 14, delay: 1.25, windup: 0.8, mult: 1.15, cd: 12, trigger: 24, recover: 0.4, ph: 1 },
      { shape: 'ring', rad: 15, inner: 5, windup: 1.4, mult: 1.6, cd: 14, trigger: 14, recover: 0.6, ph: 2 },
    ],
    phases: [
      { at: 0.66, haste: 1.08, text: '서리 거인의 몸에서 고드름이 자라납니다!' },
      { at: 0.33, haste: 1.18, atk: 1.08, text: '서리 거인이 성벽을 뜯어 던집니다!' },
    ],
    drops: [{ id: 'ice_crystal', p: 1, n: [3, 6] }, { id: 'essence', p: 1, n: [22, 36] }], eq: { p: 0.6, tier: 8, minRarity: 1 },
    look: { arch: 'biped', snow: 'giant', scale: 2.3, skin: '#a8cbe8', cloth: '#e8f4ff', eyes: '#ffdf6a', bulky: true, glow: '#8ae4ff' },
  },

  // 돌발 사건: 달아나는 금도깨비. 때릴 때마다 엽전을 흘린다
  goldimp: {
    name: '금도깨비', lv: 1, hp: 60, atk: 1, def: 0, xp: 60, gold: [30, 50], speed: 5.4, aggro: 0, leash: 999, radius: 0.6, flee: true,
    attacks: [], drops: [], eq: { p: 1, tier: 1, minRarity: 1 },
    look: { arch: 'biped', scale: 0.8, skin: '#f2c53a', cloth: '#a8321f', horns: 1, weapon: 'club', eyes: '#ffffff', glow: '#ffd84a' },
  },
  // ---- 던전에서만 만나는 요괴
  saeu: {
    name: '새우 병졸', habit: '찌르고 나면 꼬리로 바닥을 차고 물러납니다. 물러난 자리를 바로 쫓으세요.', lv: 18, hp: 2350, atk: 138, def: 11, xp: 430, gold: [14, 34], speed: 4.3, aggro: 11, leash: 30, radius: 0.7,
    attacks: [
      { shape: 'rect', len: 4.6, wid: 1.5, windup: 0.5, mult: 1, cd: 1.9, trigger: 3.8, recover: 0.4 },
      { shape: 'circle', rad: 3, fwd: 0, windup: 0.6, mult: 1.1, cd: 6, trigger: 2.4, recover: 0.15, next: 2 },
      { shape: 'hop', dist: 6.5, windup: 0.15, mult: 0, cd: 6, trigger: 0, recover: 0.5 },
      { shape: 'proj', speed: 15, range: 17, rad: 0.6, n: 3, spread: 22, windup: 0.7, mult: 0.85, cd: 5, trigger: 14, recover: 0.4 },
    ],
    drops: [{ id: 'jade', p: 0.16, n: [1, 1] }, { id: 'pot_hp2', p: 0.08, n: [1, 1] }, { id: 'stone_a', p: 0.05, n: [1, 1] }], eq: { p: 0.08, tier: 4 },
    look: { arch: 'biped', sea: 'shrimp', scale: 1.05, skin: '#ff8a6a', cloth: '#2f6a8a', eyes: '#1a1420', weapon: 'spear' },
  },
  ge: {
    name: '꽃게 장수', guard: 0.6, habit: '집게로 앞을 막습니다. 옆걸음으로 들이받은 뒤에 등이 빕니다.', lv: 19, hp: 3300, atk: 150, def: 20, xp: 520, gold: [16, 38], speed: 3.3, aggro: 11, leash: 30, radius: 0.95,
    attacks: [
      { shape: 'arc', range: 3.4, angle: 150, windup: 0.6, mult: 1, cd: 2.1, trigger: 2.8, recover: 0.6 },
      { shape: 'rect', len: 8, wid: 2.8, charge: true, windup: 0.85, mult: 1.35, cd: 6, trigger: 8, recover: 1.1, whiff: 1.2 },
      { shape: 'circle', rad: 3.8, fwd: 1.4, windup: 1.0, mult: 1.5, cd: 7, trigger: 3.2, recover: 0.8 },
    ],
    drops: [{ id: 'jade', p: 0.2, n: [1, 1] }, { id: 'stone_w', p: 0.05, n: [1, 1] }, { id: 'pot_mp2', p: 0.08, n: [1, 1] }], eq: { p: 0.09, tier: 4 },
    look: { arch: 'biped', sea: 'crab', scale: 1.25, skin: '#e2503a', cloth: '#7a2a3a', eyes: '#1a1420' },
  },
  mireuk: {
    name: '돌미륵', title: '빈 법당의 파수', boss: true, lv: 12, hp: 26000, atk: 100, def: 14, xp: 2400, gold: [140, 220], speed: 3.0, aggro: 30, leash: 99, radius: 1.7,
    attacks: [
      { shape: 'arc', range: 5.4, angle: 150, windup: 0.9, mult: 1, cd: 2.6, trigger: 4.6, recover: 0.5 },
      { shape: 'rect', len: 24, wid: 4, charge: true, windup: 1.25, mult: 1.5, cd: 9.5, trigger: 24, recover: 1.0 },
      { shape: 'circle', rad: 6.6, fwd: 0, windup: 1.3, mult: 1.45, cd: 7, trigger: 5.5, recover: 0.7 },
      { shape: 'haz', pat: 'line', n: 7, gap: 0.12, rad: 2.6, delay: 0.95, windup: 0.6, mult: 1.15, cd: 9, trigger: 18, recover: 0.4 },
      { shape: 'ring', rad: 13, inner: 4.6, windup: 1.45, mult: 1.6, cd: 12, trigger: 12, recover: 0.6, ph: 1, brk: 1 },
      { shape: 'haz', pat: 'rain', n: 9, rad: 2.8, spread: 11, delay: 1.25, windup: 0.8, mult: 1.1, cd: 11, trigger: 20, recover: 0.4, ph: 2 },
    ],
    phases: [
      { at: 0.65, haste: 1.1, text: '돌미륵의 눈에 푸른 불이 켜집니다!' },
      { at: 0.3, haste: 1.22, atk: 1.1, text: '돌미륵이 무너진 법당의 돌을 불러 모읍니다!' },
    ],
    drops: [{ id: 'statue_core', p: 1, n: [2, 4] }, { id: 'essence', p: 1, n: [6, 12] }], eq: { p: 0.6, tier: 3, minRarity: 1 },
    look: { arch: 'biped', scale: 2.5, skin: '#9a9c94', cloth: '#7c8078', stone: true, buddha: true, eyes: '#7ac8ff', stiff: true },
  },
  jara: {
    name: '자라 장군', title: '주인 없는 용궁의 대장군', boss: true, lv: 18, hp: 88000, atk: 158, def: 20, xp: 6800, gold: [320, 480], speed: 3.8, aggro: 30, leash: 99, radius: 1.6,
    attacks: [
      { shape: 'arc', range: 5.4, angle: 140, windup: 0.75, mult: 1, cd: 2.4, trigger: 4.6, recover: 0.5 },
      { shape: 'rect', len: 9, wid: 2.4, windup: 0.8, mult: 1.3, cd: 5, trigger: 8, recover: 0.5 },
      { shape: 'circle', rad: 5.4, atTarget: true, windup: 1.25, mult: 1.45, cd: 9, trigger: 16, recover: 0.8, leap: true },
      { shape: 'proj', speed: 14, range: 24, rad: 0.8, n: 7, spread: 84, windup: 0.85, mult: 0.85, cd: 7, trigger: 18, recover: 0.4 },
      { shape: 'circle', rad: 8.5, fwd: 0, windup: 1.6, mult: 1.7, cd: 13, trigger: 7, recover: 0.7, brk: 1 },
      { shape: 'haz', pat: 'rain', n: 11, rad: 2.8, spread: 13, delay: 1.2, windup: 0.7, mult: 1.1, cd: 12, trigger: 22, recover: 0.4, ph: 1 },
      { shape: 'rect', len: 26, wid: 4.4, charge: true, windup: 0.95, mult: 1.35, cd: 1, trigger: 99, recover: 0.5, ph: 9 },
    ],
    phases: [
      { at: 0.7, haste: 1.08, text: '자라 장군이 껍데기 속으로 숨습니다! 종을 울려 뒤집으세요.' },
      { at: 0.38, haste: 1.18, atk: 1.08, text: '자라 장군이 다시 껍데기로 숨습니다! 종을 울리세요.' },
    ],
    drops: [{ id: 'jade', p: 1, n: [3, 6] }, { id: 'essence', p: 1, n: [10, 18] }], eq: { p: 0.6, tier: 4, minRarity: 1 },
    look: { arch: 'biped', sea: 'turtle', scale: 1.9, skin: '#5a9a6a', cloth: '#8a3a2a', eyes: '#ffe27a', weapon: 'spear' },
  },
  bulgasari: {
    name: '불가사리', title: '쇠를 먹는 짐승', boss: true, lv: 25, hp: 175000, atk: 232, def: 26, xp: 15500, gold: [700, 1050], speed: 4.1, aggro: 30, leash: 99, radius: 2.0,
    attacks: [
      { shape: 'arc', range: 6.4, angle: 140, windup: 0.75, mult: 1, cd: 2.3, trigger: 5.4, recover: 0.45 },
      { shape: 'rect', len: 16, wid: 4.6, charge: true, windup: 1.05, mult: 1.5, cd: 8, trigger: 15, recover: 0.8 },
      { shape: 'circle', rad: 8.8, fwd: 0, windup: 1.55, mult: 1.65, cd: 11, trigger: 7.5, recover: 0.7, brk: 1 },
      { shape: 'proj', speed: 15, range: 25, rad: 0.8, n: 9, spread: 100, windup: 0.9, mult: 0.85, cd: 7, trigger: 20, recover: 0.4 },
      { shape: 'haz', pat: 'chase', n: 5, gap: 0.5, rad: 3.2, delay: 0.95, windup: 0.6, mult: 1.15, cd: 12, trigger: 24, recover: 0.4, ph: 1 },
      { shape: 'ring', rad: 15, inner: 5, windup: 1.4, mult: 1.6, cd: 14, trigger: 14, recover: 0.6, ph: 1 },
      { shape: 'haz', pat: 'rain', n: 13, rad: 3, spread: 15, delay: 1.25, windup: 0.8, mult: 1.15, cd: 12, trigger: 24, recover: 0.4, ph: 2 },
    ],
    phases: [
      { at: 0.66, haste: 1.08, text: '불가사리의 쇠털이 붉게 달아오릅니다!' },
      { at: 0.33, haste: 1.18, atk: 1.08, text: '불가사리가 배를 채우려고 미쳐 날뜁니다!' },
    ],
    drops: [{ id: 'ember', p: 1, n: [3, 6] }, { id: 'essence', p: 1, n: [16, 28] }], eq: { p: 0.6, tier: 6, minRarity: 1 },
    look: { arch: 'quad', scale: 1.75, tusks: true, iron: true, eyes: '#ff9a3a', glow: '#ff7a2a' },
  },

  // ---------------------------------------------------------------- 나의 그림자(각성 임무)
  // 짐수레 무역길의 산적(server/game/caravan.js). 레벨은 땅과 임자에 맞춘다. an 은 사람의 몸짓(client/src/models/bandit.js)
  bandit: {
    name: '산적', habit: '한 놈은 싸우지 않고 수레로 달려가 짐을 둘러멥니다. 그놈부터 쫓으세요.', lv: 10, hp: 620, atk: 58, def: 6, xp: 120, gold: [6, 16], speed: 5.2, aggro: 12, leash: 40, radius: 0.6,
    attacks: [
      { shape: 'arc', range: 2.6, angle: 120, windup: 0.6, mult: 1, cd: 2.1, trigger: 2.2, recover: 0.45, an: 'slashDown' },
      { shape: 'circle', rad: 2.5, fwd: 1.6, windup: 0.85, mult: 1.35, cd: 7, trigger: 3, recover: 0.7, an: 'leapSmash' },
    ],
    drops: [{ id: 'stone_a', p: 0.05, n: [1, 1] }, { id: 'pot_hp2', p: 0.08, n: [1, 1] }], eq: { p: 0.05, tier: 2 }, look: { arch: 'man', scale: 1 },
  },
  bandit_bow: {
    name: '산적 활잡이', habit: '멀리서 활을 겨눕니다. 옆으로 비켜서며 다가가세요.', lv: 10, hp: 430, atk: 52, def: 4, xp: 120, gold: [6, 16], speed: 4.8, aggro: 14, leash: 40, radius: 0.55,
    attacks: [{ shape: 'proj', speed: 16, range: 20, rad: 0.6, windup: 0.85, mult: 1, cd: 2.8, trigger: 14, recover: 0.5, an: 'shoot' }],
    drops: [{ id: 'stone_a', p: 0.05, n: [1, 1] }, { id: 'pot_hp2', p: 0.08, n: [1, 1] }], eq: { p: 0.05, tier: 2 }, look: { arch: 'man', scale: 1 },
  },
  bandit_chief: {
    name: '산적 두령', habit: '큰칼을 어깨 위로 치켜들면 크게 내려찍습니다. 옆으로 굴러 빈틈을 노리세요.', lv: 10, hp: 2300, atk: 74, def: 10, xp: 420, gold: [30, 60], speed: 4.4, aggro: 14, leash: 40, radius: 0.85,
    attacks: [
      { shape: 'arc', range: 3.6, angle: 150, windup: 0.7, mult: 1, cd: 2.2, trigger: 3, recover: 0.5, an: 'slashR' },
      { shape: 'rect', len: 8, wid: 2.4, windup: 1.05, mult: 1.6, cd: 6, trigger: 7, recover: 0.9, whiff: 1.2, an: 'leapSmash' },
      { shape: 'circle', rad: 4, fwd: 0, windup: 1.0, mult: 1.3, cd: 9, trigger: 3.8, recover: 0.7, an: 'spin' },
    ],
    drops: [{ id: 'stone_a', p: 0.3, n: [1, 1] }, { id: 'stone_w', p: 0.2, n: [1, 1] }], eq: { p: 0.25, tier: 2 }, look: { arch: 'man', scale: 1 },
  },
  // 둘째 무기를 든 내 모습. 체력·공격력·레벨은 싸우는 사람에 맞춰 정한다(server/game/awaken.js 의 shadeDef).
  // an: 이 공격에 쓰는 사람 몸동작. seize: 이 단계에 이르면 무기를 빼앗는다
  shade_swordsman: shade('swordsman', [
    { shape: 'arc', range: 4.6, angle: 150, windup: 0.62, mult: 1, cd: 1.9, trigger: 3.8, recover: 0.35, next: 7, nextP: 0.55, an: 'gSweepR' },
    { shape: 'circle', rad: 5.2, fwd: 0, windup: 1.15, mult: 1.5, cd: 8, trigger: 5, recover: 0.7, brk: 1, an: 'gWhirl' },
    { shape: 'rect', len: 12, wid: 3.4, windup: 1.1, mult: 1.7, cd: 7, trigger: 11, recover: 0.7, an: 'gSplit' },
    { shape: 'proj', speed: 15, range: 20, rad: 1, n: 1, spread: 0, windup: 0.7, mult: 1.1, cd: 6, trigger: 16, recover: 0.4, an: 'gMoon' },
    { shape: 'circle', rad: 4.4, atTarget: true, windup: 1.05, mult: 1.4, cd: 8, trigger: 14, recover: 0.6, leap: true, an: 'gChop' },
    { shape: 'haz', pat: 'line', n: 5, gap: 0.16, rad: 2.6, delay: 0.7, windup: 0.8, mult: 1.3, cd: 10, trigger: 14, recover: 0.5, ph: 1, an: 'gSplit' },
    { shape: 'ring', rad: 11, inner: 4, windup: 1.25, mult: 1.6, cd: 12, trigger: 11, recover: 0.6, ph: 1, an: 'gUlt' },
    { shape: 'arc', range: 4.8, angle: 160, windup: 0.45, mult: 1.1, cd: 1, trigger: 99, recover: 0.5, ph: 9, an: 'gSweepL' },
  ]),
  shade_archer: shade('archer', [
    { shape: 'rect', len: 5, wid: 1.9, windup: 0.5, mult: 0.85, cd: 1.6, trigger: 4, recover: 0.2, next: 7, nextP: 0.7, an: 'pThrustR' },
    { shape: 'rect', len: 11, wid: 2.4, charge: true, whiff: 1.1, windup: 0.8, mult: 1.35, cd: 5.5, trigger: 11, recover: 0.6, an: 'pRush' },
    { shape: 'circle', rad: 4.4, atTarget: true, windup: 1.0, mult: 1.4, cd: 7, trigger: 13, recover: 0.6, leap: true, an: 'pVault' },
    { shape: 'hop', dist: 6, windup: 0.3, mult: 0, cd: 9, trigger: 4, recover: 0.2, an: 'backShot' },
    { shape: 'haz', pat: 'chase', n: 4, gap: 0.45, rad: 2.8, delay: 0.85, windup: 0.6, mult: 1.1, cd: 10, trigger: 20, recover: 0.4, an: 'pThrow' },
    { shape: 'circle', rad: 5.4, fwd: 0, windup: 1.1, mult: 1.5, cd: 9, trigger: 5, recover: 0.6, brk: 1, an: 'pSweep' },
    { shape: 'ring', rad: 11, inner: 4, windup: 1.25, mult: 1.6, cd: 12, trigger: 11, recover: 0.6, ph: 1, an: 'pUlt' },
    { shape: 'rect', len: 5.4, wid: 2.1, windup: 0.34, mult: 0.85, cd: 1, trigger: 99, recover: 0.4, ph: 9, an: 'pThrustL' },
  ]),
  shade_mage: shade('mage', [
    { shape: 'proj', speed: 14, range: 16, rad: 0.9, n: 1, spread: 0, windup: 0.55, mult: 0.8, cd: 1.7, trigger: 11, recover: 0.25, next: 7, nextP: 0.6, an: 'fSweepR' },
    { shape: 'arc', range: 7.5, angle: 100, windup: 0.95, mult: 1.4, cd: 7, trigger: 6, recover: 0.6, brk: 1, an: 'fPush' },
    { shape: 'proj', speed: 11, range: 18, rad: 0.9, n: 7, spread: 120, windup: 0.95, mult: 0.9, cd: 8, trigger: 13, recover: 0.4, an: 'fSpin' },
    { shape: 'circle', rad: 5, fwd: 0, windup: 0.9, mult: 1.3, cd: 7, trigger: 4.5, recover: 0.5, an: 'fCrane' },
    { shape: 'hop', dist: 7, windup: 0.3, mult: 0, cd: 8, trigger: 4, recover: 0.2, an: 'fOn' },
    { shape: 'haz', pat: 'chase', n: 4, gap: 0.5, rad: 3, delay: 0.9, windup: 0.6, mult: 1.1, cd: 10, trigger: 20, recover: 0.4, an: 'fUp' },
    { shape: 'haz', pat: 'rain', n: 9, rad: 2.6, spread: 10, delay: 1.1, windup: 0.8, mult: 1.2, cd: 12, trigger: 20, recover: 0.4, ph: 1, an: 'fUlt' },
    { shape: 'proj', speed: 14, range: 16, rad: 0.9, n: 1, spread: 0, windup: 0.4, mult: 0.8, cd: 1, trigger: 99, recover: 0.4, ph: 9, an: 'fSweepL' },
  ]),
  shade_assassin: shade('assassin', [
    { shape: 'arc', range: 5.4, angle: 100, windup: 0.52, mult: 0.9, cd: 1.6, trigger: 4.8, recover: 0.25, next: 7, nextP: 0.6, an: 'cLashR' },
    { shape: 'rect', len: 12, wid: 2.2, charge: true, whiff: 1.0, windup: 0.8, mult: 1.3, cd: 6, trigger: 12, recover: 0.5, an: 'cThrow' },
    { shape: 'circle', rad: 6, fwd: 0, windup: 1.1, mult: 1.5, cd: 8, trigger: 5.5, recover: 0.6, brk: 1, an: 'cWhirl' },
    { shape: 'hop', dist: 6, windup: 0.3, mult: 0, cd: 8, trigger: 4, recover: 0.2, an: 'cOn' },
    { shape: 'circle', rad: 4, atTarget: true, windup: 0.95, mult: 1.35, cd: 7, trigger: 14, recover: 0.5, leap: true, an: 'cLeap' },
    { shape: 'haz', pat: 'chase', n: 5, gap: 0.42, rad: 2.6, delay: 0.85, windup: 0.6, mult: 1.1, cd: 11, trigger: 20, recover: 0.4, ph: 1, an: 'cBind' },
    { shape: 'ring', rad: 11, inner: 4, windup: 1.2, mult: 1.6, cd: 12, trigger: 11, recover: 0.6, ph: 1, an: 'cUlt' },
    { shape: 'arc', range: 5.8, angle: 120, windup: 0.4, mult: 1, cd: 1, trigger: 99, recover: 0.45, ph: 9, an: 'cLashL' },
  ]),
  shade_mudang: shade('mudang', [
    { shape: 'arc', range: 5, angle: 140, windup: 0.6, mult: 0.95, cd: 1.8, trigger: 4.2, recover: 0.3, next: 7, nextP: 0.6, an: 'bSweepR' },
    { shape: 'circle', rad: 5.6, fwd: 0, windup: 1.1, mult: 1.5, cd: 8, trigger: 5, recover: 0.7, brk: 1, an: 'bWrap' },
    { shape: 'haz', pat: 'chase', n: 4, gap: 0.48, rad: 2.9, delay: 0.9, windup: 0.6, mult: 1.1, cd: 9, trigger: 20, recover: 0.4, an: 'bPlant' },
    { shape: 'circle', rad: 4.2, atTarget: true, windup: 1.0, mult: 1.4, cd: 7, trigger: 14, recover: 0.6, leap: true, an: 'bReap' },
    { shape: 'proj', speed: 13, range: 18, rad: 0.9, n: 5, spread: 80, windup: 0.85, mult: 0.9, cd: 8, trigger: 14, recover: 0.4, an: 'bDraw' },
    { shape: 'haz', pat: 'rain', n: 8, rad: 2.6, spread: 9, delay: 1.1, windup: 0.8, mult: 1.2, cd: 12, trigger: 20, recover: 0.4, ph: 1, an: 'bPlant' },
    { shape: 'ring', rad: 11, inner: 4, windup: 1.25, mult: 1.6, cd: 12, trigger: 11, recover: 0.6, ph: 1, an: 'bUlt' },
    { shape: 'arc', range: 5.4, angle: 150, windup: 0.42, mult: 1, cd: 1, trigger: 99, recover: 0.45, ph: 9, an: 'bSweepL' },
  ]),

  // 처음 만나는 우두머리(임무 m2). 검은 기운이 산 아래까지 번졌다는 첫 징조
  boarking: {
    name: '검은엄니', title: '검은 기운에 물든 멧돼지 우두머리', habit: '땅을 긁으면 곧 돌진합니다. 옆으로 구르면 제풀에 비틀거립니다.', boss: true, lv: 3, hp: 3900, atk: 17, def: 2, xp: 170, gold: [40, 60], speed: 3.6, aggro: 24, leash: 60, radius: 1.35,
    attacks: [
      { shape: 'arc', range: 3.6, angle: 130, windup: 0.75, mult: 1, cd: 2.3, trigger: 3, recover: 0.5 },
      { shape: 'rect', len: 13, wid: 3, charge: true, whiff: 2.4, windup: 1.2, mult: 1.4, cd: 7.5, trigger: 13, recover: 0.8, brk: 1 },
      { shape: 'circle', rad: 5.2, fwd: 0, windup: 1.35, mult: 1.25, cd: 11, trigger: 4.6, recover: 0.8 },
    ],
    phases: [{ at: 0.5, haste: 1.15, call: { m: 'boar', n: 2 }, text: '검은엄니가 땅을 구르며 무리를 부릅니다!' }],
    drops: [{ id: 'boar_hide', p: 1, n: [3, 4] }, { id: 'stone_w', p: 1, n: [1, 1] }, { id: 'pot_hp1', p: 1, n: [2, 3] }], eq: { p: 1, tier: 1 },
    look: { arch: 'quad', scale: 1.75, body: '#6b4a32', belly: '#4a3324', tusks: true, snout: 'long', tail: 'short', eyes: '#e28aff', glow: '#b06aff', taint: true },
  },
  // 첫 장면의 산군: 검은 기운에 물들어 가는 중이라 아직 금빛 털이 남아 있다. server/game/prologue.js 가 시키는 대로만 움직인다
  sangun_dark: {
    name: '산군', title: '검은 기운에 물든 언덕의 주인', boss: true, lv: 20, hp: 120000, atk: 40, def: 0, xp: 0, gold: [0, 0], speed: 7, aggro: 99, leash: 999, radius: 1.6,
    attacks: [
      { shape: 'arc', range: 4.6, angle: 130, windup: 0.75, mult: 1, cd: 2.4, trigger: 4, recover: 0.5 },
      ...[1.8, 1.45, 1.05].map((windup) => ({ shape: 'circle', rad: 3.7, atTarget: true, leap: true, windup, mult: 1, cd: 1, trigger: 99, recover: 0.7 })),
    ],
    drops: [], eq: { p: 0, tier: 1 },
    look: { arch: 'quad', scale: 1.9, stripes: '#2c1b1a', eyes: '#e28aff', glow: '#b06aff', taint: 'sangun' },
  },
};
// 영석은 사냥만으로 쌓이지 않게, 보통 몬스터가 떨구는 확률을 한꺼번에 줄인다(강화의 균형은 forging.js)
const STONE_P = 0.6;
for (const [id, m] of Object.entries(MONSTERS)) { m.id = id; if (!m.boss && m.drops) m.drops = m.drops.map((d) => (d.id === 'stone_w' || d.id === 'stone_a' ? { ...d, p: Math.round(d.p * STONE_P * 1000) / 1000 } : d)); }
export const MONSTER_IDS = Object.keys(MONSTERS);

// ---------------------------------------------------------------- 정예
// 야생 몬스터 가운데 드물게 나오는 센 개체. 머리글마다 특징이 있다
export const ELITES = {
  swift: { name: '날쌘', color: '#7ad7ff', speed: 1.35, cd: 0.65, desc: '빠르게 움직이고 자주 공격한다' },
  sturdy: { name: '단단한', color: '#d8c49a', hp: 1.5, def: 14, desc: '체력과 방어력이 높다' },
  fierce: { name: '사나운', color: '#ff7a5a', atk: 1.35, desc: '한 방이 무겁다' },
  burst: { name: '터지는', color: '#ffb03a', desc: '쓰러지면 잠시 뒤 터진다' },
  leech: { name: '피에 굶주린', color: '#ff5a8a', desc: '때린 만큼 체력을 채운다' },
};
export const ELITE_IDS = Object.keys(ELITES);
export const ELITE_CHANCE = 0.06;
const eliteCache = new Map();
export function eliteDef(def, kind) {
  const key = def.id + '|' + (def.scaled || 0) + '|' + kind;
  let d = eliteCache.get(key);
  if (d) return d;
  const e = ELITES[kind];
  // 가장 크게 휘두르는 기술 하나는 끊을 수 있게 조금 더 오래 모은다
  let big = -1;
  def.attacks.forEach((a, i) => { if (a.mult > 0 && !a.dive && (big < 0 || a.windup * a.mult > def.attacks[big].windup * def.attacks[big].mult)) big = i; });
  d = {
    ...def, elite: kind, name: `${e.name} ${def.name}`,
    hp: Math.round(def.hp * 3.6 * (e.hp || 1)), atk: Math.round(def.atk * 1.2 * (e.atk || 1)), def: def.def + (e.def || 0),
    xp: Math.round(def.xp * 4), gold: [def.gold[0] * 4, def.gold[1] * 4], speed: def.speed * (e.speed || 1), radius: def.radius * 1.2,
    attacks: def.attacks.map((a, i) => ({ ...a, cd: a.cd * (e.cd || 1), ...(i === big ? { windup: Math.max(1.05, a.windup), brk: 1 } : null) })),
    drops: [...def.drops.map((x) => ({ ...x, p: Math.min(1, x.p * 2.2) })), { id: 'essence', p: 1, n: [2 + (def.lv >> 2), 5 + (def.lv >> 1)] }],
    eq: { p: 1, tier: def.eq.tier, minRarity: 1 },
  };
  eliteCache.set(key, d);
  return d;
}

// ---------------------------------------------------------------- 들판의 기세
// 들판의 요괴와 우두머리는 '그 레벨에서 찰 수 있는 가장 높은 단계의 영웅 장비 +5' 를 잣대로 삼는다. 그쯤이면 약을 먹으며 자동사냥으로 버티고, 모자라면 몇 레벨 낮은 곳이 알맞다.
//   [레벨, 공격, 체력] 사이는 고르게 잇는다. 장비가 갖춰지지 않은 첫 레벨들은 그대로 둔다
export const WILD = {
  mob: [[8, 1, 1], [14, 1.7, 1], [20, 2.3, 1], [27, 2.3, 1], [33, 3.1, 1], [37, 3.1, 1], [43, 2.3, 1], [44, 2.3, 1], [47, 2, 1]],
  boss: [[8, 1, 1], [15, 1.7, 1], [20, 2.3, 1], [28, 2.6, 1], [50, 2.6, 1]],
  odd: { bulgae: 0.8, bowman: 0.75, yacha: 0.9, geuseundae: 0.58, sunpuppet: 0.88,      // 여럿이 한꺼번에 쏘거나 덮치거나 쓰러지며 터져서 같은 세기라도 훨씬 아픈 것
    icedeer: 1.3, walrus: 1.25, gamneo: 1.25, snowman: 1.2, ram: 1.12, yagwang: 1.1, mimictiger: 1.1, longman: 1.1 },      // 굼뜨거나 드물게 때려서 이웃보다 훨씬 덜 아픈 것
};
export function wildOf(lv, boss) {
  const L = WILD[boss ? 'boss' : 'mob']; let i = L.findIndex((q) => lv <= q[0]);
  if (i === 0) return L[0]; if (i < 0) return L.at(-1);
  const a = L[i - 1], b = L[i], k = (lv - a[0]) / (b[0] - a[0]); return [lv, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
// 높은 땅의 기세: 스물다섯 레벨을 넘으면 옵션, 강화, 전설 보물, 수련이 쌓여 사람이 위의 잣대보다 훨씬 세진다. 그만큼 요괴의 체력과 공격을 함께 올린다.
//   잣대는 tools/growth.js 가 떨어질 확률과 강화 확률로 셈한 '보통으로 키운 사람'의 전투력이고, 그보다 조금 낮게 잡는다(넷 가운데 셋은 넉넉하게).
//   들판, 던전, 악몽, 권장 전투력(power.js)이 모두 이 하나를 따른다. 경험치·엽전·떨어뜨리는 것도 같은 몫만큼 늘려, 더 오래 걸리는 만큼 더 얻는다(richer)
export const EDGE = [[25, 1], [28, 1.25], [30, 1.4], [33, 1.48], [35, 1.62], [38, 1.88], [42, 1.9], [45, 2.05], [47, 2.28], [50, 2.5]];
export function edgeOf(lv) {
  const i = EDGE.findIndex((q) => lv <= q[0]); if (i === 0) return 1; if (i < 0) return EDGE.at(-1)[1];
  const [a, v] = EDGE[i - 1], [b, w] = EDGE[i]; return v + ((w - v) * (lv - a)) / (b - a);
}
export function richer(def, g) {
  if (g <= 1) return def;
  const up = (p) => (p < 1 ? Math.min(1, p * g) : p);
  return { ...def, xp: Math.round(def.xp * g), gold: def.gold.map((v) => Math.round(v * g)), drops: def.drops.map((o) => ({ ...o, p: up(o.p) })), eq: def.eq && { ...def.eq, p: up(def.eq.p) } };
}
const wildCache = new Map();
export function wildDef(def) {
  if (def.wild) return def;
  let d = wildCache.get(def);
  if (!d) {
    const [, a, h] = wildOf(def.lv, def.boss), g = edgeOf(def.lv), k = Math.max(1, a * (WILD.odd[def.id] || 1)) * g;
    d = richer({ ...def, wild: k, atk: Math.round(def.atk * k), hp: Math.round(def.hp * h * g) }, g);
    wildCache.set(def, d);
  }
  return d;
}

// ---------------------------------------------------------------- 레벨에 맞춰 키우기(시련, 돌발 사건)
const hpAt = (l) => 40 + 6 * l + 7.4 * l * l;
const atkAt = (l) => 3 + 5.2 * l + 0.115 * l * l;
const xpAt = (l) => 10 + 4 * l + 1.17 * l * l;
// o: { hp, atk } 덤 배율
export function scaleDef(def, lv, o = {}) {
  const hp = Math.round(def.hp * (hpAt(lv) / hpAt(def.lv)) * (o.hp || 1));
  const atk = Math.round(def.atk * (atkAt(lv) / atkAt(def.lv)) * (o.atk || 1));
  const gk = xpAt(lv) / xpAt(def.lv);
  return {
    ...def, lv, hp, atk, def: Math.round(def.def * (0.4 + (0.6 * lv) / def.lv)), xp: Math.round(def.xp * gk),
    gold: def.gold.map((g) => Math.round(g * Math.sqrt(gk))), scaled: `${lv}:${o.hp || 1}:${o.atk || 1}`,
    eq: { ...def.eq, tier: tierAt(lv) },
  };
}
