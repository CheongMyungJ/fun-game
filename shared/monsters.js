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
//   공통: windup(초), mult(공격력 배율), cd(초), trigger(시전 시작 거리), recover(판정 뒤 경직 초), ph(이 단계부터 쓴다), next(이어서 바로 쓰는 공격 번호)
//
// phases[]: 우두머리의 단계. 체력이 at 비율 아래로 내려가면 넘어간다. haste(움직임·재사용), atk(공격력), call({ m, n } 졸개를 부른다), text(알림)
//
// look: 3D 모델 힌트. arch: 'biped'(두 발) | 'quad'(네 발) | 'serpent'(뱀)
// drops: [{ id, p(확률), n:[최소,최대] }],  eq: { p, tier } 장비 드랍(등급은 가중치 추첨)

export const MONSTERS = {
  imp: {
    name: '새끼 도깨비', lv: 1, hp: 45, atk: 8, def: 0, xp: 14, gold: [1, 4], speed: 2.8, aggro: 7, leash: 24, radius: 0.5,
    attacks: [{ shape: 'arc', range: 1.9, angle: 110, windup: 0.55, mult: 1, cd: 1.9, trigger: 1.6, recover: 0.4 }],
    drops: [{ id: 'club_shard', p: 0.4, n: [1, 1] }, { id: 'pot_hp1', p: 0.08, n: [1, 1] }], eq: { p: 0.05, tier: 1 },
    look: { arch: 'biped', scale: 0.72, skin: '#86c06c', cloth: '#8a5a2b', horns: 1, weapon: 'club', eyes: '#fff27a' },
  },
  boar: {
    name: '멧돼지', lv: 3, hp: 140, atk: 18, def: 2, xp: 34, gold: [2, 6], speed: 3.4, aggro: 8, leash: 26, radius: 0.8,
    attacks: [
      { shape: 'rect', len: 6.5, wid: 2.0, charge: true, windup: 0.85, mult: 1.35, cd: 4.5, trigger: 6, recover: 0.7 },
      { shape: 'arc', range: 2.2, angle: 100, windup: 0.5, mult: 1, cd: 2.0, trigger: 1.9, recover: 0.4 },
    ],
    drops: [{ id: 'boar_hide', p: 0.5, n: [1, 2] }, { id: 'pot_hp1', p: 0.08, n: [1, 1] }], eq: { p: 0.06, tier: 1 },
    look: { arch: 'quad', scale: 0.95, body: '#6b4a32', belly: '#4a3324', tusks: true, snout: 'long', tail: 'short', eyes: '#ffb37a' },
  },
  wolf: {
    name: '잿빛 늑대', lv: 5, hp: 275, atk: 30, def: 3, xp: 62, gold: [3, 9], speed: 4.4, aggro: 10, leash: 30, radius: 0.7,
    attacks: [
      { shape: 'arc', range: 2.3, angle: 100, windup: 0.42, mult: 1, cd: 1.6, trigger: 2.0, recover: 0.35 },
      { shape: 'rect', len: 5, wid: 1.8, charge: true, windup: 0.6, mult: 1.3, cd: 5, trigger: 5, recover: 0.5 },
    ],
    drops: [{ id: 'wolf_fang', p: 0.45, n: [1, 2] }, { id: 'stone_a', p: 0.02, n: [1, 1] }], eq: { p: 0.07, tier: 2 },
    look: { arch: 'quad', scale: 0.9, body: '#8b8f98', belly: '#c9ccd2', snout: 'long', ears: 'point', tail: 'bushy', eyes: '#ffe46b' },
  },
  dokkaebi: {
    name: '도깨비', lv: 7, hp: 510, atk: 48, def: 5, xp: 98, gold: [5, 14], speed: 3.0, aggro: 9, leash: 28, radius: 0.75,
    attacks: [
      { shape: 'arc', range: 2.8, angle: 130, windup: 0.6, mult: 1, cd: 2.0, trigger: 2.4, recover: 0.4 },
      { shape: 'circle', rad: 2.6, fwd: 2.0, windup: 0.9, mult: 1.4, cd: 5.5, trigger: 3.2, recover: 0.6 },
    ],
    drops: [{ id: 'dokkaebi_horn', p: 0.42, n: [1, 1] }, { id: 'stone_w', p: 0.025, n: [1, 1] }, { id: 'pot_hp2', p: 0.06, n: [1, 1] }], eq: { p: 0.07, tier: 2 },
    look: { arch: 'biped', scale: 1.15, skin: '#c0564a', cloth: '#3b5a7a', horns: 2, weapon: 'spikedClub', eyes: '#fff27a', bulky: true },
  },
  jangseung: {
    name: '장승귀', lv: 9, hp: 720, atk: 60, def: 9, xp: 140, gold: [6, 16], speed: 2.3, aggro: 8, leash: 26, radius: 0.8,
    attacks: [
      { shape: 'circle', rad: 3.6, fwd: 0, windup: 1.1, mult: 1.3, cd: 4.5, trigger: 3.0, recover: 0.6 },
      { shape: 'arc', range: 2.8, angle: 120, windup: 0.7, mult: 1, cd: 2.2, trigger: 2.4, recover: 0.45 },
    ],
    drops: [{ id: 'cursed_wood', p: 0.45, n: [1, 1] }, { id: 'stone_a', p: 0.03, n: [1, 1] }, { id: 'pine_log', p: 0.3, n: [1, 2] }], eq: { p: 0.07, tier: 3 },
    look: { arch: 'biped', scale: 1.25, skin: '#6e5238', cloth: '#4a3826', totem: true, eyes: '#ff5a3a', stiff: true },
  },
  dokkaebi_boss: {
    name: '두억시니', title: '도깨비 터의 우두머리', boss: true, lv: 10, hp: 16000, atk: 90, def: 10, xp: 1300, gold: [80, 140], speed: 3.2, aggro: 14, leash: 40, radius: 1.5,
    attacks: [
      { shape: 'arc', range: 5.0, angle: 160, windup: 0.9, mult: 1, cd: 2.6, trigger: 4.2, recover: 0.5 },
      { shape: 'circle', rad: 6, atTarget: true, windup: 1.4, mult: 1.6, cd: 9, trigger: 12, recover: 0.8, leap: true },
      { shape: 'circle', rad: 5.2, fwd: 0, windup: 1.1, mult: 1.3, cd: 7, trigger: 4.5, recover: 0.6 },
      { shape: 'haz', pat: 'chase', n: 4, gap: 0.55, rad: 2.8, delay: 0.95, windup: 0.7, mult: 1.2, cd: 12, trigger: 14, recover: 0.4, ph: 1 },
      { shape: 'ring', rad: 10, inner: 3.6, windup: 1.35, mult: 1.6, cd: 13, trigger: 9, recover: 0.7, ph: 1 },
    ],
    phases: [{ at: 0.55, haste: 1.15, call: { m: 'imp', n: 3 }, text: '두억시니가 방망이로 땅을 울려 졸개를 부릅니다!' }],
    drops: [{ id: 'dokkaebi_horn', p: 1, n: [3, 5] }, { id: 'c_head_horn', p: 0.15, n: [1, 1] }, { id: 'stone_w', p: 1, n: [1, 2] }, { id: 'stone_a', p: 1, n: [1, 2] }, { id: 'pot_hp2', p: 1, n: [2, 3] }],
    eq: { p: 1, tier: 3, minRarity: 1 },
    look: { arch: 'biped', scale: 2.0, skin: '#8a2e2e', cloth: '#2a2a3a', horns: 2, weapon: 'spikedClub', eyes: '#ffd23a', bulky: true, mane: '#1a1a1a' },
  },
  fox: {
    name: '불여우', lv: 12, hp: 1260, atk: 83, def: 8, xp: 220, gold: [9, 22], speed: 4.0, aggro: 12, leash: 32, radius: 0.7,
    attacks: [
      { shape: 'proj', speed: 14, range: 17, rad: 0.7, windup: 0.7, mult: 1, cd: 2.6, trigger: 12, recover: 0.4 },
      { shape: 'arc', range: 2.3, angle: 100, windup: 0.45, mult: 1.1, cd: 2.0, trigger: 2.0, recover: 0.35 },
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
      { shape: 'proj', speed: 11, range: 24, rad: 0.8, n: 12, spread: 360, windup: 1.0, mult: 0.9, cd: 10, trigger: 16, recover: 0.4, ph: 1, next: 6 },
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
    name: '이무기', lv: 14, hp: 1600, atk: 101, def: 10, xp: 290, gold: [10, 26], speed: 3.2, aggro: 10, leash: 28, radius: 0.9, amphibious: true,
    attacks: [
      { shape: 'arc', range: 3.2, angle: 90, windup: 0.5, mult: 1, cd: 2.0, trigger: 2.8, recover: 0.4 },
      { shape: 'circle', rad: 3.8, fwd: 0, windup: 0.95, mult: 1.35, cd: 5.5, trigger: 3.2, recover: 0.6 },
      { shape: 'proj', speed: 13, range: 15, rad: 0.7, windup: 0.8, mult: 0.9, cd: 6, trigger: 11, recover: 0.4 },
    ],
    drops: [{ id: 'imugi_scale', p: 0.45, n: [1, 1] }, { id: 'stone_a', p: 0.035, n: [1, 1] }], eq: { p: 0.07, tier: 4 },
    look: { arch: 'serpent', scale: 1.2, body: '#2f6b5e', belly: '#c9d8a0', horns: 1, eyes: '#ffd23a', glow: '#7affc0' },
  },
  statue: {
    name: '석상 병사', lv: 16, hp: 2100, atk: 120, def: 22, xp: 370, gold: [12, 30], speed: 2.5, aggro: 9, leash: 26, radius: 0.85,
    attacks: [
      { shape: 'rect', len: 5.2, wid: 1.7, windup: 0.8, mult: 1.2, cd: 2.6, trigger: 4.2, recover: 0.5 },
      { shape: 'circle', rad: 3.8, fwd: 1.5, windup: 1.15, mult: 1.5, cd: 6, trigger: 3.4, recover: 0.7 },
    ],
    drops: [{ id: 'statue_core', p: 0.42, n: [1, 1] }, { id: 'jade', p: 0.1, n: [1, 1] }, { id: 'stone_w', p: 0.04, n: [1, 1] }], eq: { p: 0.07, tier: 4 },
    look: { arch: 'biped', scale: 1.35, skin: '#8d8f8a', cloth: '#6c6e69', stone: true, weapon: 'spear', eyes: '#7affea', helmet: true, stiff: true },
  },
  shadowtiger: {
    name: '먹범', lv: 18, hp: 2800, atk: 146, def: 14, xp: 460, gold: [15, 36], speed: 4.8, aggro: 12, leash: 32, radius: 0.95,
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
      { shape: 'circle', rad: 9.5, fwd: 0, windup: 1.6, mult: 1.7, cd: 11, trigger: 8, recover: 0.8 },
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
    name: '야차', lv: 22, hp: 4250, atk: 184, def: 24, xp: 690, gold: [22, 48], speed: 3.8, aggro: 11, leash: 32, radius: 0.85,
    attacks: [
      { shape: 'arc', range: 3.2, angle: 140, windup: 0.55, mult: 1, cd: 1.9, trigger: 2.7, recover: 0.35, next: 2, nextP: 0.4 },
      { shape: 'rect', len: 8, wid: 2.4, charge: true, windup: 0.75, mult: 1.4, cd: 6, trigger: 8, recover: 0.6 },
      { shape: 'circle', rad: 3.4, fwd: 1.6, windup: 0.6, mult: 1.3, cd: 4, trigger: 2.8, recover: 0.55 },
    ],
    drops: [{ id: 'yacha_horn', p: 0.42, n: [1, 1] }, { id: 'stone_w', p: 0.06, n: [1, 1] }, { id: 'pot_hp3', p: 0.06, n: [1, 1] }], eq: { p: 0.08, tier: 5 },
    look: { arch: 'biped', scale: 1.3, skin: '#4a62b0', cloth: '#5e1f2c', horns: 2, weapon: 'spikedClub', eyes: '#ffe04a', bulky: true, mane: '#c0392b' },
  },
  geuseundae: {
    name: '그슨대', lv: 24, hp: 4500, atk: 195, def: 18, xp: 790, gold: [24, 54], speed: 3.0, aggro: 12, leash: 30, radius: 0.85,
    attacks: [
      { shape: 'proj', speed: 13, range: 18, rad: 0.75, n: 3, spread: 36, windup: 0.75, mult: 0.9, cd: 3.2, trigger: 13, recover: 0.4 },
      { shape: 'haz', pat: 'chase', n: 3, gap: 0.6, rad: 2.5, delay: 0.9, windup: 0.6, mult: 1.15, cd: 8, trigger: 13, recover: 0.3 },
      { shape: 'circle', rad: 4, fwd: 0, windup: 0.95, mult: 1.35, cd: 5, trigger: 3, recover: 0.6 },
    ],
    drops: [{ id: 'shade_cloth', p: 0.42, n: [1, 1] }, { id: 'stone_a', p: 0.06, n: [1, 1] }, { id: 'pot_mp2', p: 0.08, n: [1, 1] }], eq: { p: 0.08, tier: 5 },
    look: { arch: 'biped', scale: 1.5, skin: '#2b2436', cloth: '#16111f', totem: true, eyes: '#e05aff', stiff: true, glow: '#9a5aff' },
  },
  bulgae: {
    name: '불개', lv: 26, hp: 5850, atk: 221, def: 20, xp: 900, gold: [27, 60], speed: 5.0, aggro: 13, leash: 34, radius: 0.95,
    attacks: [
      { shape: 'arc', range: 3, angle: 120, windup: 0.42, mult: 1, cd: 1.7, trigger: 2.5, recover: 0.35 },
      { shape: 'rect', len: 9, wid: 2.4, charge: true, windup: 0.7, mult: 1.45, cd: 5.5, trigger: 9, recover: 0.5 },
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
      { shape: 'circle', rad: 9, fwd: 0, windup: 1.4, mult: 1.6, cd: 10, trigger: 8, recover: 0.7 },
      { shape: 'proj', speed: 14, range: 26, rad: 0.9, n: 9, spread: 110, windup: 0.9, mult: 0.9, cd: 6, trigger: 20, recover: 0.4 },
      { shape: 'haz', pat: 'line', n: 8, gap: 0.1, rad: 3, delay: 0.95, windup: 0.6, mult: 1.3, cd: 9, trigger: 22, recover: 0.4 },
      { shape: 'haz', pat: 'rain', n: 14, rad: 3.2, spread: 16, delay: 1.25, windup: 0.8, mult: 1.2, cd: 12, trigger: 24, recover: 0.4, ph: 1 },
      { shape: 'ring', rad: 16, inner: 5.2, windup: 1.35, mult: 1.7, cd: 14, trigger: 15, recover: 0.6, ph: 1 },
      { shape: 'proj', speed: 12, range: 28, rad: 0.9, n: 16, spread: 360, windup: 0.9, mult: 0.9, cd: 10, trigger: 22, recover: 0.4, ph: 2, next: 4 },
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

  // 돌발 사건: 달아나는 금도깨비. 때릴 때마다 엽전을 흘린다
  goldimp: {
    name: '금도깨비', lv: 1, hp: 60, atk: 1, def: 0, xp: 60, gold: [30, 50], speed: 5.4, aggro: 0, leash: 999, radius: 0.6, flee: true,
    attacks: [], drops: [], eq: { p: 1, tier: 1, minRarity: 1 },
    look: { arch: 'biped', scale: 0.8, skin: '#f2c53a', cloth: '#a8321f', horns: 1, weapon: 'club', eyes: '#ffffff', glow: '#ffd84a' },
  },
};
for (const [id, m] of Object.entries(MONSTERS)) m.id = id;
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
  d = {
    ...def, elite: kind, name: `${e.name} ${def.name}`,
    hp: Math.round(def.hp * 3.6 * (e.hp || 1)), atk: Math.round(def.atk * 1.2 * (e.atk || 1)), def: def.def + (e.def || 0),
    xp: Math.round(def.xp * 4), gold: [def.gold[0] * 4, def.gold[1] * 4], speed: def.speed * (e.speed || 1), radius: def.radius * 1.2,
    attacks: e.cd ? def.attacks.map((a) => ({ ...a, cd: a.cd * e.cd })) : def.attacks,
    drops: [...def.drops.map((x) => ({ ...x, p: Math.min(1, x.p * 2.2) })), { id: 'essence', p: 1, n: [2 + (def.lv >> 2), 5 + (def.lv >> 1)] }],
    eq: { p: 1, tier: def.eq.tier, minRarity: 1 },
  };
  eliteCache.set(key, d);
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
    eq: { ...def.eq, tier: Math.min(6, Math.floor(lv / 5) + 1) },
  };
}
