// 몬스터 정의.
//
// attacks[]: 몬스터 공격 패턴. 서버가 대상이 trigger 거리 안이고 cd 가 돌았으면 하나를 골라
//   'matk' 를 방송하고(예고), windup 초 뒤에 판정한다. 플레이어는 예고 장판을 보고 회피한다.
//   shape 'arc'    : range, angle           (몬스터 정면 부채꼴)
//   shape 'circle' : rad, fwd | atTarget    (atTarget 이면 예고 시점의 대상 위치에 원)
//   shape 'rect'   : len, wid, charge?      (charge 면 판정과 함께 몬스터가 len 만큼 돌진)
//   shape 'proj'   : speed, range, rad, n, spread(도)   (windup 뒤 발사, 서버가 탄을 시뮬레이션)
//   공통: windup(초), mult(공격력 배율), cd(초), trigger(시전 시작 거리), recover(판정 뒤 경직 초)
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
    name: '멧돼지', lv: 3, hp: 120, atk: 16, def: 2, xp: 34, gold: [2, 6], speed: 3.4, aggro: 8, leash: 26, radius: 0.8,
    attacks: [
      { shape: 'rect', len: 6.5, wid: 2.0, charge: true, windup: 0.85, mult: 1.35, cd: 4.5, trigger: 6, recover: 0.7 },
      { shape: 'arc', range: 2.2, angle: 100, windup: 0.5, mult: 1, cd: 2.0, trigger: 1.9, recover: 0.4 },
    ],
    drops: [{ id: 'boar_hide', p: 0.5, n: [1, 2] }, { id: 'pot_hp1', p: 0.08, n: [1, 1] }], eq: { p: 0.06, tier: 1 },
    look: { arch: 'quad', scale: 0.95, body: '#6b4a32', belly: '#4a3324', tusks: true, snout: 'long', tail: 'short', eyes: '#ffb37a' },
  },
  wolf: {
    name: '잿빛 늑대', lv: 5, hp: 210, atk: 26, def: 3, xp: 62, gold: [3, 9], speed: 4.4, aggro: 10, leash: 30, radius: 0.7,
    attacks: [
      { shape: 'arc', range: 2.3, angle: 100, windup: 0.42, mult: 1, cd: 1.6, trigger: 2.0, recover: 0.35 },
      { shape: 'rect', len: 5, wid: 1.8, charge: true, windup: 0.6, mult: 1.3, cd: 5, trigger: 5, recover: 0.5 },
    ],
    drops: [{ id: 'wolf_fang', p: 0.45, n: [1, 2] }, { id: 'stone_a', p: 0.02, n: [1, 1] }], eq: { p: 0.07, tier: 2 },
    look: { arch: 'quad', scale: 0.9, body: '#8b8f98', belly: '#c9ccd2', snout: 'long', ears: 'point', tail: 'bushy', eyes: '#ffe46b' },
  },
  dokkaebi: {
    name: '도깨비', lv: 7, hp: 340, atk: 38, def: 5, xp: 98, gold: [5, 14], speed: 3.0, aggro: 9, leash: 28, radius: 0.75,
    attacks: [
      { shape: 'arc', range: 2.8, angle: 130, windup: 0.6, mult: 1, cd: 2.0, trigger: 2.4, recover: 0.4 },
      { shape: 'circle', rad: 2.6, fwd: 2.0, windup: 0.9, mult: 1.4, cd: 5.5, trigger: 3.2, recover: 0.6 },
    ],
    drops: [{ id: 'dokkaebi_horn', p: 0.42, n: [1, 1] }, { id: 'stone_w', p: 0.025, n: [1, 1] }, { id: 'pot_hp2', p: 0.06, n: [1, 1] }], eq: { p: 0.07, tier: 2 },
    look: { arch: 'biped', scale: 1.15, skin: '#c0564a', cloth: '#3b5a7a', horns: 2, weapon: 'spikedClub', eyes: '#fff27a', bulky: true },
  },
  jangseung: {
    name: '장승귀', lv: 9, hp: 480, atk: 48, def: 9, xp: 140, gold: [6, 16], speed: 2.3, aggro: 8, leash: 26, radius: 0.8,
    attacks: [
      { shape: 'circle', rad: 3.6, fwd: 0, windup: 1.1, mult: 1.3, cd: 4.5, trigger: 3.0, recover: 0.6 },
      { shape: 'arc', range: 2.8, angle: 120, windup: 0.7, mult: 1, cd: 2.2, trigger: 2.4, recover: 0.45 },
    ],
    drops: [{ id: 'cursed_wood', p: 0.45, n: [1, 1] }, { id: 'stone_a', p: 0.03, n: [1, 1] }, { id: 'pine_log', p: 0.3, n: [1, 2] }], eq: { p: 0.07, tier: 3 },
    look: { arch: 'biped', scale: 1.25, skin: '#6e5238', cloth: '#4a3826', totem: true, eyes: '#ff5a3a', stiff: true },
  },
  dokkaebi_boss: {
    name: '두억시니', title: '도깨비 터의 우두머리', boss: true, lv: 10, hp: 5500, atk: 72, def: 10, xp: 1300, gold: [80, 140], speed: 3.2, aggro: 14, leash: 40, radius: 1.5,
    attacks: [
      { shape: 'arc', range: 5.0, angle: 160, windup: 0.9, mult: 1, cd: 2.6, trigger: 4.2, recover: 0.5 },
      { shape: 'circle', rad: 6, atTarget: true, windup: 1.4, mult: 1.6, cd: 9, trigger: 12, recover: 0.8, leap: true },
      { shape: 'circle', rad: 5.2, fwd: 0, windup: 1.1, mult: 1.3, cd: 7, trigger: 4.5, recover: 0.6 },
    ],
    drops: [{ id: 'dokkaebi_horn', p: 1, n: [3, 5] }, { id: 'stone_w', p: 1, n: [1, 2] }, { id: 'stone_a', p: 1, n: [1, 2] }, { id: 'pot_hp2', p: 1, n: [2, 3] }],
    eq: { p: 1, tier: 3, minRarity: 1 },
    look: { arch: 'biped', scale: 2.0, skin: '#8a2e2e', cloth: '#2a2a3a', horns: 2, weapon: 'spikedClub', eyes: '#ffd23a', bulky: true, mane: '#1a1a1a' },
  },
  fox: {
    name: '불여우', lv: 12, hp: 740, atk: 64, def: 8, xp: 220, gold: [9, 22], speed: 4.0, aggro: 12, leash: 32, radius: 0.7,
    attacks: [
      { shape: 'proj', speed: 14, range: 17, rad: 0.7, windup: 0.7, mult: 1, cd: 2.6, trigger: 12, recover: 0.4 },
      { shape: 'arc', range: 2.3, angle: 100, windup: 0.45, mult: 1.1, cd: 2.0, trigger: 2.0, recover: 0.35 },
    ],
    drops: [{ id: 'fox_orb', p: 0.42, n: [1, 1] }, { id: 'stone_w', p: 0.03, n: [1, 1] }, { id: 'pot_mp2', p: 0.06, n: [1, 1] }], eq: { p: 0.07, tier: 3 },
    look: { arch: 'quad', scale: 0.85, body: '#e07a2e', belly: '#fff1dc', snout: 'long', ears: 'point', tail: 'bushy', tails: 3, eyes: '#7ad7ff', glow: '#6ad0ff' },
  },
  gumiho: {
    name: '천년 구미호', title: '여우고개의 주인', boss: true, lv: 15, hp: 12000, atk: 106, def: 14, xp: 2800, gold: [160, 260], speed: 4.6, aggro: 16, leash: 45, radius: 1.4,
    attacks: [
      { shape: 'proj', speed: 15, range: 22, rad: 0.8, n: 5, spread: 50, windup: 0.9, mult: 0.9, cd: 4, trigger: 16, recover: 0.5 },
      { shape: 'circle', rad: 5.6, fwd: 0, windup: 1.0, mult: 1.3, cd: 6, trigger: 4.5, recover: 0.5 },
      { shape: 'rect', len: 11, wid: 3, charge: true, windup: 0.9, mult: 1.5, cd: 8, trigger: 11, recover: 0.7 },
      { shape: 'arc', range: 4.2, angle: 130, windup: 0.6, mult: 1, cd: 2.2, trigger: 3.6, recover: 0.4 },
    ],
    drops: [{ id: 'fox_orb', p: 1, n: [4, 6] }, { id: 'stone_w', p: 1, n: [2, 3] }, { id: 'stone_a', p: 1, n: [2, 3] }, { id: 'jade', p: 1, n: [2, 4] }],
    eq: { p: 1, tier: 4, minRarity: 1 },
    look: { arch: 'quad', scale: 1.9, body: '#f4f1ea', belly: '#ffffff', snout: 'long', ears: 'point', tail: 'bushy', tails: 9, eyes: '#ff4a6a', glow: '#8ad8ff' },
  },
  imugi: {
    name: '이무기', lv: 14, hp: 960, atk: 78, def: 10, xp: 290, gold: [10, 26], speed: 3.2, aggro: 10, leash: 28, radius: 0.9, amphibious: true,
    attacks: [
      { shape: 'arc', range: 3.2, angle: 90, windup: 0.5, mult: 1, cd: 2.0, trigger: 2.8, recover: 0.4 },
      { shape: 'circle', rad: 3.8, fwd: 0, windup: 0.95, mult: 1.35, cd: 5.5, trigger: 3.2, recover: 0.6 },
      { shape: 'proj', speed: 13, range: 15, rad: 0.7, windup: 0.8, mult: 0.9, cd: 6, trigger: 11, recover: 0.4 },
    ],
    drops: [{ id: 'imugi_scale', p: 0.45, n: [1, 1] }, { id: 'stone_a', p: 0.035, n: [1, 1] }], eq: { p: 0.07, tier: 4 },
    look: { arch: 'serpent', scale: 1.2, body: '#2f6b5e', belly: '#c9d8a0', horns: 1, eyes: '#ffd23a', glow: '#7affc0' },
  },
  statue: {
    name: '석상 병사', lv: 16, hp: 1300, atk: 92, def: 22, xp: 370, gold: [12, 30], speed: 2.5, aggro: 9, leash: 26, radius: 0.85,
    attacks: [
      { shape: 'rect', len: 5.2, wid: 1.7, windup: 0.8, mult: 1.2, cd: 2.6, trigger: 4.2, recover: 0.5 },
      { shape: 'circle', rad: 3.8, fwd: 1.5, windup: 1.15, mult: 1.5, cd: 6, trigger: 3.4, recover: 0.7 },
    ],
    drops: [{ id: 'statue_core', p: 0.42, n: [1, 1] }, { id: 'jade', p: 0.1, n: [1, 1] }, { id: 'stone_w', p: 0.04, n: [1, 1] }], eq: { p: 0.07, tier: 4 },
    look: { arch: 'biped', scale: 1.35, skin: '#8d8f8a', cloth: '#6c6e69', stone: true, weapon: 'spear', eyes: '#7affea', helmet: true, stiff: true },
  },
  shadowtiger: {
    name: '먹범', lv: 18, hp: 1650, atk: 108, def: 14, xp: 460, gold: [15, 36], speed: 4.8, aggro: 12, leash: 32, radius: 0.95,
    attacks: [
      { shape: 'arc', range: 2.9, angle: 120, windup: 0.42, mult: 1, cd: 1.7, trigger: 2.5, recover: 0.35 },
      { shape: 'rect', len: 8, wid: 2.2, charge: true, windup: 0.7, mult: 1.45, cd: 5.5, trigger: 8, recover: 0.6 },
    ],
    drops: [{ id: 'shadow_fur', p: 0.45, n: [1, 1] }, { id: 'stone_w', p: 0.05, n: [1, 1] }, { id: 'stone_a', p: 0.05, n: [1, 1] }, { id: 'pot_hp3', p: 0.06, n: [1, 1] }], eq: { p: 0.08, tier: 5 },
    look: { arch: 'quad', scale: 1.2, body: '#23232b', belly: '#3a3a46', stripes: '#5a4a8a', snout: 'short', ears: 'round', tail: 'long', eyes: '#c79bff', glow: '#7a5aff' },
  },
  heukho: {
    name: '흑호', title: '호랑이언덕의 주인', boss: true, lv: 20, hp: 34000, atk: 150, def: 20, xp: 9000, gold: [500, 800], speed: 5.0, aggro: 20, leash: 44, radius: 2.0,
    attacks: [
      { shape: 'arc', range: 6.5, angle: 150, windup: 0.75, mult: 1, cd: 2.2, trigger: 5.5, recover: 0.45 },
      { shape: 'rect', len: 15, wid: 4.2, charge: true, windup: 1.0, mult: 1.5, cd: 7, trigger: 15, recover: 0.8 },
      { shape: 'circle', rad: 9.5, fwd: 0, windup: 1.6, mult: 1.7, cd: 11, trigger: 8, recover: 0.8 },
      { shape: 'proj', speed: 12, range: 26, rad: 0.9, n: 10, spread: 360, windup: 1.1, mult: 0.9, cd: 9, trigger: 20, recover: 0.5 },
      { shape: 'circle', rad: 5.5, atTarget: true, windup: 1.2, mult: 1.4, cd: 6, trigger: 18, recover: 0.6, leap: true },
    ],
    drops: [{ id: 'tiger_claw', p: 1, n: [1, 1] }, { id: 'shadow_fur', p: 1, n: [5, 8] }, { id: 'stone_w', p: 1, n: [3, 5] }, { id: 'stone_a', p: 1, n: [3, 5] }, { id: 'jade', p: 1, n: [3, 5] }],
    eq: { p: 1, tier: 5, minRarity: 2 },
    look: { arch: 'quad', scale: 2.6, body: '#15151b', belly: '#2a2a36', stripes: '#b03030', snout: 'short', ears: 'round', tail: 'long', eyes: '#ff3a3a', glow: '#ff4a2a', tiger: true },
  },
};
for (const [id, m] of Object.entries(MONSTERS)) m.id = id;
export const MONSTER_IDS = Object.keys(MONSTERS);
