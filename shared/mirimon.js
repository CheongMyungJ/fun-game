// 미리내(41~50)의 몬스터. 하늘에서 쏟아진 별과, 별이 비운 자리로 기어 나온 어둠. 형식은 monsters.js 와 같고, 여기에만 있는 버릇은:
//   link: { r, mult, every }   둘이 가까이 있으면 사이에 번갯줄이 이어진다. 한쪽이 쓰러지면 다른 쪽이 감전된다
//   cap: 0..1                  덮개돌. 자세가 무너질 때까지(보통 놈은 체력이 절반이 될 때까지) 그만큼 덜 아프고, 벗겨지면 빨라진다
//   gaze: true                 쳐다보면 커지고 등을 돌리면 쪼그라들다 폭삭 꺼진다
//   float: true                물 위를 떠다닌다
// 공격의 덤: dark 초(눈앞이 캄캄해진다), glow(별빛이 실려, 닿은 어둑이가 꺼진다)
const loot = (id, p, extra) => [{ id, p, n: [1, 1] }, ...extra.map(([k, q]) => ({ id: k, p: q, n: [1, 1] })), { id: 'star_iron', p: 0.004, n: [1, 1] }];

export const MIRI_MONSTERS = {
  starling: {
    name: '별똥이', habit: '몸을 말아 구르면 지나간 자리가 타오릅니다. 구르다 빗나가면 어지러워 뒤집히니 그때 치세요. 쓰러진 자리도 잠시 뒤 터집니다.', lv: 41, hp: 18500, atk: 452, def: 32, xp: 2500, gold: [54, 118], speed: 5.0, aggro: 11, leash: 36, radius: 0.75,
    attacks: [
      { shape: 'circle', rad: 2.7, fwd: 1.2, windup: 0.52, mult: 1, cd: 2, trigger: 2.4, recover: 0.4 },
      { shape: 'rect', len: 11, wid: 2, charge: true, whiff: 1.9, windup: 0.75, mult: 1.2, cd: 6, trigger: 11, recover: 0.4, trail: { rad: 1.5, delay: 0.9, mult: 0.7 }, next: 1, nextP: 0.35 },
      { shape: 'circle', rad: 3.4, atTarget: true, leap: true, windup: 0.95, mult: 1.35, cd: 8, trigger: 12, recover: 0.8 },
    ],
    deathHaz: { rad: 3, delay: 1.1, mult: 1 },
    drops: loot('star_shard', 0.44, [['stone_w', 0.07], ['pot_hp5', 0.06]]), eq: { p: 0.09, tier: 10 },
    look: { arch: 'biped', miri: 'starling', scale: 1.0, skin: '#6a5a8c', eyes: '#ffe58a', glow: '#ffb45a' },
  },
  starox: {
    name: '별자리 소', habit: '몸이 별로 흩어지면 때릴 수 없습니다. 발밑에 별자리가 그려지면 곧 그 자리에 모여 내려찍으니 비켜서세요.', lv: 42, hp: 24500, atk: 482, def: 40, xp: 2750, gold: [56, 122], speed: 5.4, aggro: 12, leash: 38, radius: 1.05,
    attacks: [
      { shape: 'arc', range: 3.8, angle: 130, windup: 0.55, mult: 1, cd: 2, trigger: 3.2, recover: 0.4 },
      { shape: 'rect', len: 13, wid: 2.6, charge: true, whiff: 1.6, windup: 0.9, mult: 1.45, cd: 7, trigger: 12, recover: 0.6 },
      { shape: 'circle', rad: 4.4, atTarget: true, leap: true, dive: true, windup: 1.45, mult: 1.55, cd: 9, trigger: 16, recover: 1.1 },
      { shape: 'howl', rad: 14, dur: 7, windup: 1.2, mult: 0, cd: 18, trigger: 11, recover: 0.4, brk: 1 },
    ],
    drops: loot('star_horn', 0.44, [['stone_a', 0.07], ['pot_hp5', 0.06]]), eq: { p: 0.09, tier: 10 },
    look: { arch: 'quad', miri: 'starox', scale: 1.35, body: '#2a3a7a', belly: '#5a78c8', eyes: '#fff6c8', glow: '#a8d0ff', tail: 'long', snout: 'long' },
  },
  jelly: {
    name: '별해파리', float: true, habit: '둘이 가까이 있으면 사이에 번갯줄이 이어집니다. 줄을 밟지 마세요. 한 마리를 쓰러뜨리면 이어진 놈이 감전되어 꼼짝 못 합니다.', lv: 43, hp: 20500, atk: 490, def: 30, xp: 2850, gold: [57, 124], speed: 3.4, aggro: 12, leash: 34, radius: 0.85, link: { r: 11, mult: 0.75, every: 2600 },
    attacks: [
      { shape: 'circle', rad: 3.4, fwd: 0, windup: 0.75, mult: 1, cd: 2.6, trigger: 2.8, recover: 0.4 },
      { shape: 'proj', speed: 9, range: 17, rad: 0.6, n: 3, spread: 44, windup: 0.8, mult: 0.85, cd: 4.5, trigger: 15, recover: 0.4 },
      { shape: 'haz', pat: 'chase', n: 3, gap: 0.5, rad: 2.2, delay: 0.9, windup: 0.6, mult: 1.05, cd: 9, trigger: 15, recover: 0.4 },
    ],
    drops: loot('jelly_bell', 0.44, [['stone_w', 0.07], ['pot_mp4', 0.07]]), eq: { p: 0.09, tier: 10 },
    look: { arch: 'jelly', scale: 1.0, body: '#8fb8ff', belly: '#f0a8ff', eyes: '#fff6d8', glow: '#8fe0ff' },
  },
  dolman: {
    name: '고인돌 거인', cap: 0.5, habit: '등에 진 덮개돌이 몸을 지킵니다. 체력이 절반이 되면 덮개돌이 떨어지는데, 가벼워진 만큼 빨라집니다. 느릴 때 자리를 잘 잡으세요.', lv: 44, hp: 27000, atk: 540, def: 48, xp: 3500, gold: [66, 140], speed: 3.2, aggro: 10, leash: 32, radius: 1.25,
    attacks: [
      { shape: 'arc', range: 4.4, angle: 130, windup: 0.75, feint: 0.3, mult: 1.1, cd: 2.4, trigger: 3.8, recover: 0.5 },
      { shape: 'circle', rad: 5.2, fwd: 0, windup: 1.25, mult: 1.6, cd: 8.5, trigger: 4.6, recover: 1.0 },
      { shape: 'haz', pat: 'line', n: 6, gap: 0.13, rad: 2.1, delay: 0.9, windup: 0.7, mult: 1.25, cd: 9, trigger: 14, recover: 0.6 },
      { shape: 'circle', rad: 3.8, atTarget: true, windup: 1.2, mult: 1.35, cd: 7, trigger: 15, recover: 0.6 },
    ],
    drops: loot('old_slab', 0.46, [['stone_a', 0.08], ['pot_hp5', 0.07]]), eq: { p: 0.1, tier: 10 },
    look: { arch: 'golem', scale: 1.35, body: '#7d86a8', belly: '#5a6288', eyes: '#8ff0ff', glow: '#7ad8ff' },
  },
  silkspider: {
    name: '은실거미', habit: '은실에 맞으면 놈의 턱 앞까지 끌려갑니다. 끌려가면 바로 구르세요. 실을 타고 훌쩍 등 뒤로 넘어오기도 합니다.', lv: 45, hp: 26500, atk: 552, def: 36, xp: 3450, gold: [64, 138], speed: 5.0, aggro: 11, leash: 36, radius: 1.0,
    attacks: [
      { shape: 'arc', range: 3.4, angle: 120, windup: 0.48, mult: 1, cd: 1.9, trigger: 2.9, recover: 0.35, next: 0, nextP: 0.3 },
      { shape: 'rect', len: 13, wid: 1.6, pull: true, windup: 0.85, mult: 0.6, cd: 8, trigger: 12.5, recover: 0.1, next: 3 },
      { shape: 'hop', behind: true, dist: 1.6, windup: 0.4, mult: 0, cd: 10, trigger: 12, recover: 0.05, next: 0 },
      { shape: 'circle', rad: 3.6, fwd: 1.6, windup: 0.8, mult: 1.7, cd: 1, trigger: 99, recover: 0.8, ph: 9 },
      { shape: 'haz', pat: 'rain', n: 6, rad: 2, spread: 6, delay: 1.0, windup: 0.6, mult: 0.8, cd: 11, trigger: 14, recover: 0.4, bind: 2.2 },
    ],
    drops: loot('silver_silk', 0.44, [['stone_w', 0.08], ['pot_hp5', 0.06]]), eq: { p: 0.09, tier: 10 },
    look: { arch: 'spider', scale: 1.1, body: '#c8d0ea', belly: '#6a72a8', eyes: '#ff6a9a', glow: '#e0ecff' },
  },
  crowman: {
    name: '까막귀신', habit: '날아올라 있는 동안은 닿지 않습니다. 그림자가 드리운 자리에서 벗어나세요. 먹물 깃에 맞으면 눈앞이 캄캄해집니다.', lv: 46, hp: 29500, atk: 588, def: 38, xp: 3750, gold: [67, 144], speed: 5.2, aggro: 13, leash: 38, radius: 0.85,
    attacks: [
      { shape: 'arc', range: 3.4, angle: 140, windup: 0.45, mult: 1, cd: 1.8, trigger: 2.8, recover: 0.35, next: 0, nextP: 0.35 },
      { shape: 'circle', rad: 3.6, atTarget: true, leap: true, dive: true, windup: 1.2, mult: 1.5, cd: 7, trigger: 16, recover: 0.8 },
      { shape: 'proj', speed: 13, range: 18, rad: 0.5, n: 5, spread: 50, windup: 0.7, mult: 0.75, cd: 6, trigger: 16, recover: 0.4, dark: 3.5 },
      { shape: 'hop', dist: 6, windup: 0.3, mult: 0, cd: 11, trigger: 3, recover: 0.1, next: 2 },
    ],
    drops: loot('crow_plume', 0.44, [['stone_a', 0.08], ['pot_mp4', 0.07]]), eq: { p: 0.09, tier: 10 },
    look: { arch: 'biped', miri: 'crow', scale: 1.15, skin: '#1e2038', cloth: '#3a3f72', eyes: '#ffd84a', glow: '#8a7aff' },
  },
  murk: {
    name: '어둑이', gaze: true, habit: '쳐다볼수록 커지고 단단해집니다. 커졌다 싶으면 등을 돌리세요. 쪼그라들다 폭삭 꺼지면 그때 돌아서서 몰아치면 됩니다.', lv: 48, hp: 36000, atk: 618, def: 42, xp: 4500, gold: [74, 158], speed: 4.0, aggro: 11, leash: 34, radius: 0.95,
    attacks: [
      { shape: 'arc', range: 3.6, angle: 150, windup: 0.6, mult: 1, cd: 2.1, trigger: 3, recover: 0.4 },
      { shape: 'circle', rad: 4.4, fwd: 0, windup: 1.0, mult: 1.45, cd: 7, trigger: 3.8, recover: 0.8 },
      { shape: 'haz', pat: 'chase', n: 4, gap: 0.45, rad: 2.3, delay: 0.95, windup: 0.6, mult: 1.1, cd: 9, trigger: 15, recover: 0.5 },
      { shape: 'rect', len: 9, wid: 2.4, charge: true, windup: 0.8, mult: 1.3, cd: 8, trigger: 9, recover: 0.6 },
    ],
    drops: loot('murk_lump', 0.46, [['stone_w', 0.09], ['pot_hp5', 0.07]]), eq: { p: 0.1, tier: 10 },
    look: { arch: 'biped', miri: 'murk', scale: 1.1, skin: '#1a1630', cloth: '#2a2250', eyes: '#fff4d0', glow: '#7a5aff' },
  },
  eyelamp: {
    name: '외눈 초롱', habit: '눈에서 별빛 줄기를 쏩니다. 줄기를 어둑이 쪽으로 꾀면 빛에 닿은 어둑이가 폭삭 꺼집니다.', lv: 49, hp: 32500, atk: 632, def: 34, xp: 4600, gold: [76, 162], speed: 4.4, aggro: 13, leash: 36, radius: 0.7,
    attacks: [
      { shape: 'circle', rad: 2.8, fwd: 1, windup: 0.5, mult: 1, cd: 2.2, trigger: 2.3, recover: 0.4 },
      { shape: 'rect', len: 18, wid: 2.2, windup: 1.05, mult: 1.4, cd: 5, trigger: 16, recover: 0.7, glow: true },
      { shape: 'hop', dist: 6, windup: 0.3, mult: 0, cd: 8, trigger: 3.4, recover: 0.1 },
      { shape: 'proj', speed: 8, range: 16, rad: 0.7, n: 8, spread: 360, windup: 0.9, mult: 0.9, cd: 9, trigger: 13, recover: 0.5 },
    ],
    drops: loot('lamp_wick', 0.46, [['stone_a', 0.09], ['pot_hp5', 0.07]]), eq: { p: 0.1, tier: 10 },
    look: { arch: 'biped', miri: 'lamp', scale: 1.05, skin: '#f0dca0', cloth: '#c8453a', eyes: '#fff6c8', glow: '#ffd27a' },
  },
  // 들판 우두머리: 해 속에 살던 세 발 까마귀. 별이 쏟아지던 밤에 어둠에 눈을 쪼였다
  samjogo: {
    name: '눈먼 삼족오', title: '해를 잃은 세 발 까마귀', habit: '앞을 못 봐 소리 나는 곳을 쫍니다. 날아오르면 그림자를 보고 비키세요. 깃을 몽땅 곤두세울 때가 끊을 때입니다.', boss: true, lv: 47, hp: 1100000, atk: 600, def: 44, xp: 90000, gold: [3400, 4800], speed: 5.0, aggro: 18, leash: 44, radius: 2.0,
    attacks: [
      { shape: 'arc', range: 6, angle: 120, windup: 0.75, feint: 0.25, mult: 1, cd: 2.2, trigger: 5, recover: 0.45, next: 8, nextP: 0.4 },
      { shape: 'circle', rad: 5.8, atTarget: true, leap: true, dive: true, windup: 1.5, mult: 1.6, cd: 9, trigger: 24, recover: 1.1 },
      { shape: 'proj', speed: 13, range: 26, rad: 0.7, n: 9, spread: 100, windup: 0.95, mult: 0.85, cd: 7, trigger: 22, recover: 0.4 },
      { shape: 'haz', pat: 'rain', n: 14, rad: 2.6, spread: 13, delay: 1.2, windup: 0.8, mult: 1.1, cd: 12, trigger: 24, recover: 0.5 },
      { shape: 'rect', len: 22, wid: 5, charge: true, windup: 1.15, mult: 1.5, cd: 11, trigger: 20, recover: 0.8, trail: { rad: 2.2, delay: 1.0, mult: 0.8 }, ph: 1 },
      { shape: 'circle', rad: 11, fwd: 0, windup: 2.1, mult: 1.9, cd: 20, trigger: 12, recover: 1.0, brk: 1 },
      { shape: 'haz', pat: 'chase', n: 6, gap: 0.42, rad: 2.8, delay: 0.9, windup: 0.6, mult: 1.1, cd: 13, trigger: 24, recover: 0.4, ph: 1 },
      { shape: 'proj', speed: 11, range: 24, rad: 0.8, n: 16, spread: 360, windup: 1.0, mult: 0.9, cd: 13, trigger: 20, recover: 0.5, dark: 5, ph: 2 },
      { shape: 'arc', range: 6.4, angle: 150, windup: 0.5, mult: 1.1, cd: 1, trigger: 99, recover: 0.5, ph: 9 },
    ],
    phases: [
      { at: 0.7, haste: 1.08, call: { m: 'crowman', n: 2 }, text: '삼족오가 울자 벼랑의 까마귀 떼가 일제히 날아오릅니다!' },
      { at: 0.35, haste: 1.2, atk: 1.08, text: '삼족오의 깃 끝에 꺼졌던 해가 되살아납니다!' },
    ],
    drops: [{ id: 'sun_plume', p: 1, n: [1, 1] }, { id: 'crow_plume', p: 1, n: [6, 9] }, { id: 'star_iron', p: 1, n: [2, 3] }, { id: 'stone_w', p: 1, n: [6, 9] }, { id: 'stone_a', p: 1, n: [6, 9] }, { id: 'essence', p: 1, n: [90, 130] }, { id: 'c_back_samjogo', p: 0.1, n: [1, 1] }],
    eq: { p: 1, tier: 10, minRarity: 3 },
    look: { arch: 'bird', scale: 1.7, body: '#1c1a2c', belly: '#4a2c3a', eyes: '#ffb04a', glow: '#ff8a3a', legs: 3 },
  },
  // 밤의 뱃속에서만 만난다. 싸움은 server/game/nightfight.js 가 이끈다
  eoduksini: {
    name: '어둑시니', title: '쳐다볼수록 커지는 밤', boss: true, marks: [{ at: 0.66 }, { at: 0.33 }], lv: 50, hp: 1150000, atk: 610, def: 46, xp: 110000, gold: [4200, 5600], speed: 4.6, aggro: 40, leash: 99, radius: 2.1,
    attacks: [
      { shape: 'arc', range: 7, angle: 150, windup: 0.85, feint: 0.25, mult: 1, cd: 2.4, trigger: 6, recover: 0.5, next: 6, nextP: 0.4 },
      { shape: 'circle', rad: 6.2, atTarget: true, leap: true, dive: true, windup: 1.5, mult: 1.5, cd: 10, trigger: 24, recover: 0.9 },
      { shape: 'rect', len: 21, wid: 4.6, windup: 1.1, mult: 1.45, cd: 7.5, trigger: 19, recover: 0.6 },
      { shape: 'haz', pat: 'chase', n: 5, gap: 0.5, rad: 3, delay: 1.0, windup: 0.6, mult: 1.1, cd: 12, trigger: 26, recover: 0.4 },
      { shape: 'circle', rad: 10, fwd: 0, windup: 1.9, mult: 1.7, cd: 17, trigger: 9, recover: 0.9, brk: 1 },
      { shape: 'haz', pat: 'rain', n: 14, rad: 2.9, spread: 14, delay: 1.25, windup: 0.8, mult: 1.15, cd: 14, trigger: 26, recover: 0.4, ph: 1 },
      { shape: 'arc', range: 7.4, angle: 170, windup: 0.5, mult: 1.1, cd: 1, trigger: 99, recover: 0.5, ph: 9 },
    ],
    drops: [{ id: 'night_heart', p: 1, n: [1, 1] }, { id: 'star_iron', p: 1, n: [2, 3] }, { id: 'murk_lump', p: 1, n: [6, 9] }, { id: 'stone_w', p: 1, n: [7, 10] }, { id: 'stone_a', p: 1, n: [7, 10] }, { id: 'essence', p: 1, n: [100, 140] }, { id: 'c_head_bukdu', p: 0.1, n: [1, 1] }],
    eq: { p: 1, tier: 10, minRarity: 3 },
    look: { arch: 'biped', miri: 'eoduk', scale: 2.3, skin: '#141026', cloth: '#241c48', eyes: '#fff4d0', glow: '#8a6aff' },
  },
  // 밤의 뱃속을 떠도는 것. 때려도 닿지 않고, 별등이 켜진 방에는 들어오지 못한다(server/game/dunrooms.js)
  stalker: {
    name: '따라오는 그림자', habit: '쓰러지지 않습니다. 붙잡히면 눈앞이 캄캄해지니 별등이 켜진 방으로 달아나세요.', hollow: true, lv: 50, hp: 40000, atk: 600, def: 40, xp: 0, gold: [0, 0], speed: 4.7, aggro: 0, leash: 999, radius: 0.9,
    attacks: [], drops: [],
    look: { arch: 'biped', miri: 'eoduk', scale: 1.05, skin: '#07060f', cloth: '#120e26', eyes: '#ff5a6a', glow: '#ff3a5a' },
  },
};
