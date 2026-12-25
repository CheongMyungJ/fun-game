// 새로 드러난 땅의 몬스터: 범꼬리 모래톱(10), 흰뫼의 고원과 곶(35~36), 해거름의 두 뿔·긴 그림자 벌·해 걸린 섬(38~40), 미리내의 바깥 조각(44~47).
// 형식은 monsters.js 와 같고, 여기에만 있는 버릇은 하나다.
//   sun: 0..   해를 등지고(동쪽에 서서) 때리면 이만큼 더 아프다
const D = (id, p, extra, more = []) => [{ id, p, n: [1, 1] }, ...extra.map(([k, q]) => ({ id: k, p: q, n: [1, 1] })), ...more];

export const LATE_MONSTERS = {
  // ---------------------------------------------------------------- 범꼬리 모래톱
  potcrab: {
    name: '항아리 쓴 소라게', cap: 0.5, habit: '등에 쓴 항아리가 몸을 지킵니다. 체력이 절반이 되면 항아리가 깨지고, 부끄러워 허둥지둥 빨라집니다.', lv: 10, hp: 820, atk: 64, def: 9, xp: 158, gold: [7, 18], speed: 2.8, aggro: 8, leash: 26, radius: 0.75, amphibious: true,
    attacks: [
      { shape: 'arc', range: 2.8, angle: 120, windup: 0.6, mult: 1, cd: 2.1, trigger: 2.3, recover: 0.5 },
      { shape: 'rect', len: 7, wid: 1.8, charge: true, whiff: 1.6, windup: 0.85, mult: 1.25, cd: 7, trigger: 7, recover: 0.5 },
      { shape: 'circle', rad: 2.6, atTarget: true, windup: 1.05, mult: 1.2, cd: 6, trigger: 7, recover: 0.6 },
    ],
    drops: D('pot_piece', 0.42, [['stone_w', 0.05], ['pot_hp1', 0.1]]), eq: { p: 0.08, tier: 3 },
    look: { arch: 'crab', pot: true, scale: 0.92, skin: '#e8623c', belly: '#ffd9b0', eyes: '#1c1620', glow: '#ffd27a' },
  },
  // ---------------------------------------------------------------- 물범 곶, 산양 고원
  walrus: {
    name: '엄니 바다코끼리', habit: '배로 미끄러져 들이받습니다. 빗나가면 제 무게에 밀려 한참 못 일어납니다. 얼음 위를 울리는 배치기는 멀찍이 물러서세요.', lv: 35, hp: 11900, atk: 326, def: 28, xp: 1610, gold: [40, 90], speed: 3.0, aggro: 10, leash: 30, radius: 1.2, amphibious: true,
    attacks: [
      { shape: 'arc', range: 3.8, angle: 110, windup: 0.65, mult: 1, cd: 2.2, trigger: 3.2, recover: 0.5 },
      { shape: 'rect', len: 12, wid: 2.6, charge: true, whiff: 2.2, windup: 0.95, mult: 1.45, cd: 7.5, trigger: 11, recover: 0.6, cold: 2 },
      { shape: 'circle', rad: 5, fwd: 0, windup: 1.2, mult: 1.5, cd: 8.5, trigger: 4.4, recover: 0.9 },
      { shape: 'haz', pat: 'line', n: 6, gap: 0.13, rad: 1.9, delay: 0.85, windup: 0.6, mult: 1.1, cd: 10, trigger: 13, recover: 0.5, cold: 2.5 },
    ],
    drops: D('walrus_tusk', 0.44, [['stone_a', 0.07], ['pot_hp4', 0.07]]), eq: { p: 0.09, tier: 7 },
    look: { arch: 'quad', late: 'walrus', scale: 1.4, body: '#8a6a62', belly: '#c89a86', eyes: '#1c1620', glow: '#a8e4ff' },
  },
  ram: {
    name: '큰뿔 산양', avenge: true, pack: 8, habit: '뿔을 낮추고 땅을 긁으면 곧 들이받습니다. 옆으로 비키면 바위에 부딪힌 듯 어질어질합니다. 벼랑을 뛰듯 머리 위로 날아오기도 합니다.', lv: 36, hp: 11300, atk: 344, def: 26, xp: 1700, gold: [42, 94], speed: 5.8, aggro: 11, leash: 38, radius: 0.95,
    attacks: [
      { shape: 'arc', range: 3.2, angle: 110, windup: 0.5, mult: 1, cd: 1.9, trigger: 2.7, recover: 0.4, next: 0, nextP: 0.25 },
      { shape: 'rect', len: 13, wid: 2.2, charge: true, whiff: 2, windup: 0.85, mult: 1.5, cd: 6.5, trigger: 12, recover: 0.5 },
      { shape: 'circle', rad: 3.6, atTarget: true, leap: true, windup: 0.95, mult: 1.4, cd: 7.5, trigger: 13, recover: 0.7 },
      { shape: 'howl', rad: 13, dur: 7, windup: 1.1, mult: 0, cd: 18, trigger: 10, recover: 0.4, brk: 1 },
    ],
    drops: D('ram_horn', 0.44, [['stone_w', 0.07], ['pot_hp4', 0.07]]), eq: { p: 0.09, tier: 7 },
    look: { arch: 'quad', late: 'ram', scale: 1.15, body: '#efe8da', belly: '#fffaf0', eyes: '#ffc24a', glow: '#a8d8ff' },
  },
  // ---------------------------------------------------------------- 해거름: 감나무 골, 해바라기 언덕, 긴 그림자 벌, 해 걸린 섬
  gamneo: {
    name: '곶감 너구리', thief: true, habit: '곶감을 한 줄 꿰어 들고 배를 둥둥 두드립니다. 던진 곶감이 바닥에 떨어지면 터지니 밟지 마세요. 맞으면 엽전을 빼앗지만 잡으면 두 배로 돌려받습니다.', lv: 38, hp: 11900, atk: 370, def: 24, xp: 1930, gold: [47, 106], speed: 4.6, aggro: 10, leash: 34, radius: 0.85,
    attacks: [
      { shape: 'arc', range: 3, angle: 140, windup: 0.5, mult: 1, cd: 2, trigger: 2.5, recover: 0.4 },
      { shape: 'haz', pat: 'rain', n: 5, rad: 1.8, spread: 5, delay: 1.0, windup: 0.6, mult: 1.05, cd: 8, trigger: 13, recover: 0.4 },
      { shape: 'circle', rad: 4.4, fwd: 0, windup: 1.05, mult: 1.35, cd: 7.5, trigger: 3.8, recover: 0.8 },
      { shape: 'circle', rad: 3.2, atTarget: true, leap: true, windup: 0.95, mult: 1.35, cd: 8, trigger: 11, recover: 0.8 },
    ],
    drops: D('white_gam', 0.44, [['stone_a', 0.07], ['pot_hp4', 0.07]]), eq: { p: 0.09, tier: 8 },
    look: { arch: 'biped', late: 'gamneo', scale: 1.05, skin: '#8a6a4e', belly: '#f2dcb4', cloth: '#d86a34', eyes: '#ffb84a', glow: '#ffb45a' },
  },
  redfly: {
    name: '고추잠자리', fly: true, float: true, pack: 9, habit: '떼 지어 날다가 한 마리씩 내리꽂힙니다. 옆으로 피하면 땅에 박혀 날개만 파닥거리니 그때 치세요.', lv: 39, hp: 10600, atk: 380, def: 18, xp: 1950, gold: [47, 106], speed: 6.0, aggro: 12, leash: 38, radius: 0.8,
    attacks: [
      { shape: 'arc', range: 3, angle: 110, windup: 0.42, mult: 0.95, cd: 1.8, trigger: 2.6, recover: 0.3 },
      { shape: 'rect', len: 12, wid: 1.9, charge: true, whiff: 2.1, windup: 0.75, mult: 1.35, cd: 6, trigger: 11, recover: 0.4 },
      { shape: 'proj', speed: 12, range: 16, rad: 0.5, n: 3, spread: 30, windup: 0.6, mult: 0.75, cd: 5, trigger: 14, recover: 0.3 },
    ],
    drops: D('fly_wing', 0.44, [['stone_w', 0.07], ['pot_mp3', 0.07]]), eq: { p: 0.09, tier: 8 },
    look: { arch: 'dragonfly', scale: 1.2, body: '#d8382c', belly: '#ff8a4a', eyes: '#5a1c1c', glow: '#ffd0a0' },
  },
  sunpuppet: {
    name: '해바라기 허깨비', habit: '멀리서 씨를 뱉고, 해를 모아 길게 쏩니다. 고개를 젖히고 빛을 모을 때가 끊을 때입니다. 가까이 붙으면 뿌리로 발을 감으니 구르세요.', lv: 40, hp: 13600, atk: 398, def: 22, xp: 2180, gold: [50, 112], speed: 2.8, aggro: 14, leash: 32, radius: 0.85,
    attacks: [
      { shape: 'proj', speed: 11, range: 18, rad: 0.45, n: 5, spread: 40, windup: 0.6, mult: 0.75, cd: 3, trigger: 15, recover: 0.4 },
      { shape: 'rect', len: 19, wid: 2.2, windup: 1.35, mult: 1.7, cd: 9, trigger: 16, recover: 1.0, brk: 1 },
      { shape: 'circle', rad: 3.2, fwd: 0, windup: 0.75, mult: 0.9, cd: 5, trigger: 2.8, recover: 0.4, bind: 2.4 },
      { shape: 'hop', dist: 6, windup: 0.35, mult: 0, cd: 9, trigger: 4, recover: 0.1 },
    ],
    drops: D('sun_seed', 0.44, [['stone_a', 0.08], ['pot_mp3', 0.08]]), eq: { p: 0.095, tier: 8 },
    look: { arch: 'biped', late: 'sunpuppet', scale: 1.15, skin: '#6a8a3a', belly: '#5a3a24', cloth: '#ffc23a', eyes: '#fff0a8', glow: '#ffd24a' },
  },
  longman: {
    name: '긴 그림자', stalk: true, sun: 0.45, habit: '선돌 그림자에 숨어 다가옵니다. 해가 걸린 동쪽에 서서 해를 등지고 때리세요. 그림자가 짧아져 훨씬 아파합니다.', lv: 40, hp: 15600, atk: 412, def: 30, xp: 2260, gold: [52, 116], speed: 4.6, aggro: 12, leash: 36, radius: 0.8,
    attacks: [
      { shape: 'arc', range: 4.4, angle: 90, windup: 0.6, feint: 0.25, mult: 1, cd: 2.1, trigger: 3.8, recover: 0.45 },
      { shape: 'rect', len: 14, wid: 1.8, windup: 0.95, mult: 1.35, cd: 6, trigger: 13, recover: 0.6 },
      { shape: 'hop', behind: true, dist: 1.6, windup: 0.45, mult: 0, cd: 9, trigger: 13, recover: 0.05, next: 0 },
      { shape: 'haz', pat: 'chase', n: 3, gap: 0.5, rad: 2.3, delay: 0.9, windup: 0.6, mult: 1.05, cd: 10, trigger: 14, recover: 0.4 },
    ],
    drops: D('shade_rag', 0.44, [['stone_w', 0.08], ['pot_hp4', 0.08]]), eq: { p: 0.095, tier: 8 },
    look: { arch: 'biped', late: 'longman', scale: 1.5, skin: '#2a1c34', cloth: '#3a2744', eyes: '#ffb05a', glow: '#ff8a4a' },
  },
  emberchick: {
    name: '불티 병아리', pack: 8, avenge: true, habit: '삐약거리며 우르르 덤빕니다. 쓰러지면 깃털이 터지며 불티가 튀니 바로 물러서세요.', lv: 40, hp: 9400, atk: 372, def: 16, xp: 1720, gold: [40, 92], speed: 5.6, aggro: 11, leash: 34, radius: 0.6, deathHaz: { rad: 2.8, delay: 0.9, mult: 1 },
    attacks: [
      { shape: 'arc', range: 2.4, angle: 100, windup: 0.38, mult: 0.85, cd: 1.6, trigger: 1.9, recover: 0.3, next: 0, nextP: 0.35 },
      { shape: 'rect', len: 8, wid: 1.6, charge: true, whiff: 1.5, windup: 0.6, mult: 1.15, cd: 6, trigger: 8, recover: 0.4, trail: { rad: 1.2, delay: 0.8, mult: 0.6 } },
    ],
    drops: D('ember_down', 0.4, [['stone_a', 0.06], ['pot_hp4', 0.06]]), eq: { p: 0.08, tier: 8 },
    look: { arch: 'fowl', scale: 0.9, body: '#ffcf4a', belly: '#fff0b0', eyes: '#2a1c18', glow: '#ff9a3a', chick: true },
  },
  // 들판 우두머리: 첫새벽을 알리던 금빛 장닭. 해가 멈춘 뒤로 울 때를 잃었다
  geumdak: {
    name: '새벽을 잃은 금닭', title: '백 년째 홰를 못 치는 장닭', habit: '날아오르면 그림자를 보고 비키세요. 목을 길게 빼고 숨을 들이켜면 새벽을 부르려는 참이니 그때 끊으세요.', boss: true, lv: 40, hp: 470000, atk: 420, def: 30, xp: 50000, gold: [2100, 3100], speed: 5.4, aggro: 18, leash: 40, radius: 1.7,
    attacks: [
      { shape: 'arc', range: 5.6, angle: 120, windup: 0.7, feint: 0.25, mult: 1, cd: 2.2, trigger: 4.8, recover: 0.45, next: 7, nextP: 0.4 },
      { shape: 'circle', rad: 5.6, atTarget: true, leap: true, dive: true, windup: 1.45, mult: 1.55, cd: 9, trigger: 22, recover: 1.1 },
      { shape: 'proj', speed: 12, range: 24, rad: 0.65, n: 7, spread: 80, windup: 0.9, mult: 0.85, cd: 6.5, trigger: 20, recover: 0.4 },
      { shape: 'rect', len: 18, wid: 4.4, charge: true, whiff: 1.8, windup: 1.05, mult: 1.45, cd: 9, trigger: 17, recover: 0.7, trail: { rad: 2, delay: 1.0, mult: 0.75 } },
      { shape: 'circle', rad: 10.5, fwd: 0, windup: 2.1, mult: 1.85, cd: 19, trigger: 12, recover: 1.1, brk: 1 },
      { shape: 'haz', pat: 'rain', n: 12, rad: 2.5, spread: 12, delay: 1.2, windup: 0.8, mult: 1.05, cd: 13, trigger: 24, recover: 0.4, ph: 1 },
      { shape: 'ring', rad: 14, inner: 4.6, windup: 1.4, mult: 1.55, cd: 13, trigger: 13, recover: 0.7, ph: 2 },
      { shape: 'arc', range: 6, angle: 150, windup: 0.48, mult: 1.1, cd: 1, trigger: 99, recover: 0.5, ph: 9 },
    ],
    phases: [
      { at: 0.66, haste: 1.08, call: { m: 'emberchick', n: 3 }, text: '금닭이 땅을 긁자 불티 병아리들이 둥우리에서 쏟아져 나옵니다!' },
      { at: 0.33, haste: 1.18, atk: 1.08, text: '금닭의 볏에 불이 붙었습니다! 섬이 대낮처럼 환해집니다!' },
    ],
    drops: D('gold_plume', 1, [], [{ id: 'ember_down', p: 1, n: [5, 8] }, { id: 'stone_w', p: 1, n: [5, 8] }, { id: 'stone_a', p: 1, n: [5, 8] }, { id: 'essence', p: 1, n: [70, 110] }, { id: 'c_head_dak', p: 0.12, n: [1, 1] }]),
    eq: { p: 1, tier: 8, minRarity: 2 },
    look: { arch: 'fowl', scale: 1.9, body: '#e8a02c', belly: '#8a2a1c', eyes: '#fff0a0', glow: '#ff9a2a' },
  },
  // ---------------------------------------------------------------- 미리내: 고래뼈 벌, 종소리 언덕, 유리 숲
  bonefish: {
    name: '뼈물고기', float: true, split: 1, habit: '별고래의 뼈 사이를 헤엄치는 물고기의 넋입니다. 쓰러지면 작은 것 둘로 갈라집니다. 뼈 비늘을 부채꼴로 쏘면 옆으로 비키세요.', lv: 44, hp: 19500, atk: 512, def: 28, xp: 2300, gold: [58, 126], speed: 5.2, aggro: 12, leash: 38, radius: 0.85,
    attacks: [
      { shape: 'arc', range: 3.2, angle: 120, windup: 0.48, mult: 1, cd: 1.9, trigger: 2.7, recover: 0.35 },
      { shape: 'rect', len: 12, wid: 2, charge: true, whiff: 1.6, windup: 0.8, mult: 1.35, cd: 6.5, trigger: 11, recover: 0.5 },
      { shape: 'proj', speed: 11, range: 17, rad: 0.5, n: 5, spread: 56, windup: 0.75, mult: 0.8, cd: 6, trigger: 15, recover: 0.4 },
      { shape: 'circle', rad: 3.8, atTarget: true, leap: true, dive: true, windup: 1.3, mult: 1.4, cd: 10, trigger: 15, recover: 0.9 },
    ],
    drops: D('whale_bone', 0.42, [['stone_w', 0.07], ['pot_hp5', 0.06], ['star_iron', 0.003]]), eq: { p: 0.08, tier: 10 },
    look: { arch: 'bonefish', scale: 1.25, body: '#dfe8ff', belly: '#8fa8ff', eyes: '#ffe58a', glow: '#7ab0ff' },
  },
  bellghost: {
    name: '방울 귀신', habit: '흔들 때마다 소리의 고리가 퍼집니다. 고리가 번질 때는 물러서지 말고 바짝 붙으세요. 발치가 가장 고요합니다.', lv: 45, hp: 25200, atk: 540, def: 32, xp: 3350, gold: [62, 134], speed: 4.6, aggro: 12, leash: 36, radius: 0.8,
    attacks: [
      { shape: 'arc', range: 3.4, angle: 130, windup: 0.52, mult: 1, cd: 2, trigger: 2.8, recover: 0.4 },
      { shape: 'ring', rad: 9.5, inner: 3.2, windup: 1.15, mult: 1.45, cd: 7, trigger: 9, recover: 0.6 },
      { shape: 'howl', rad: 14, dur: 7, windup: 1.2, mult: 0, cd: 17, trigger: 11, recover: 0.4, brk: 1 },
      { shape: 'haz', pat: 'chase', n: 4, gap: 0.42, rad: 2.1, delay: 0.85, windup: 0.6, mult: 0.95, cd: 9, trigger: 15, recover: 0.4 },
    ],
    drops: D('ghost_bell', 0.44, [['stone_a', 0.08], ['pot_mp4', 0.07], ['star_iron', 0.004]]), eq: { p: 0.09, tier: 10 },
    look: { arch: 'biped', late: 'bellghost', scale: 1.15, skin: '#c8d0f0', cloth: '#5a5aa8', eyes: '#fff2b0', glow: '#ffd86a' },
  },
  glasshog: {
    name: '유리 고슴도치', guard: 0.6, habit: '앞은 온통 유리 가시라 칼이 잘 들지 않습니다. 옆이나 뒤를 노리세요. 몸을 말면 사방으로 가시를 쏘니 틈새로 피하세요.', lv: 47, hp: 28600, atk: 588, def: 42, xp: 3900, gold: [68, 146], speed: 4.2, aggro: 11, leash: 34, radius: 0.95,
    attacks: [
      { shape: 'arc', range: 3.4, angle: 120, windup: 0.55, mult: 1, cd: 2.1, trigger: 2.8, recover: 0.45 },
      { shape: 'proj', speed: 9, range: 15, rad: 0.5, n: 12, spread: 360, windup: 1.05, mult: 0.9, cd: 7, trigger: 10, recover: 0.9 },
      { shape: 'rect', len: 13, wid: 2.2, charge: true, whiff: 2, windup: 0.85, mult: 1.4, cd: 7.5, trigger: 12, recover: 0.5 },
      { shape: 'haz', pat: 'line', n: 7, gap: 0.11, rad: 1.8, delay: 0.85, windup: 0.6, mult: 1.1, cd: 10, trigger: 14, recover: 0.5 },
    ],
    drops: D('glass_quill', 0.44, [['stone_w', 0.08], ['pot_hp5', 0.07], ['star_iron', 0.004]]), eq: { p: 0.1, tier: 10 },
    look: { arch: 'quad', late: 'hog', scale: 1.15, body: '#5a5a92', belly: '#d8dcff', eyes: '#ffe9a0', glow: '#8fe4ff' },
  },
};
