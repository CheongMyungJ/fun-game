// 마을의 건물과 살림. 자리는 마을 한가운데 기준 [kind, dx 동, dz 남, rot, { v 변형, len 길이 }]. rot: 정면(+z)이 향하는 yaw
//   범골: 볏짚 지붕과 밭이 있는 농촌 · 해오름 나루: 검은 돌담과 덕장의 어촌 · 구름재 산채: 목책을 두른 통나무 마을 · 흰여울: 돌벽과 깊은 지붕의 눈 마을
const P = Math.PI;

// kind 별 바닥 크기(w: 로컬 x, d: 로컬 z). solid 가 true 면 충돌체. decor: 클라이언트가 마을마다 한 덩어리로 그린다
export const STRUCTURES = {
  house_tile: { w: 10, d: 7, solid: true, name: '기와집' },
  house_thatch: { w: 6.8, d: 5.8, solid: true, name: '초가집' },
  house_sea: { w: 7.8, d: 6, solid: true, name: '바닷가 돌집' },
  house_snow: { w: 8.6, d: 6.4, solid: true, name: '눈 마을 돌집' },
  cabin: { w: 7.8, d: 6, solid: true, name: '통나무집' },
  lodge: { w: 10, d: 7.2, solid: true, name: '산채 큰집' },
  tavern: { w: 12.6, d: 9.8, solid: false, name: '주막' },               // 벽과 상은 shared/tavern.js
  forge: { w: 8, d: 6, solid: true, name: '대장간' },
  stand: { w: 5, d: 3, solid: true, name: '좌판' },
  warehouse: { w: 11.8, d: 6.2, solid: true, name: '창고' },
  lighthouse: { w: 4.4, d: 4.4, solid: true, round: true, name: '등대' },
  crane: { w: 2.6, d: 2.6, solid: true, name: '거중기' },
  tower: { w: 3.7, d: 3.7, solid: true, name: '망루' },
  loggate: { w: 10.6, d: 2.2, solid: false, name: '산채 문' },
  kiln: { w: 4.5, d: 4.5, solid: true, round: true, name: '숯가마' },
  mine: { w: 9.4, d: 4.6, solid: true, name: '굴 어귀' },
  cellar: { w: 4.4, d: 4.4, solid: true, round: true, name: '움' },
  mill: { w: 3.8, d: 3.8, solid: true, round: true, name: '연자방아' },
  hut: { w: 3, d: 2.8, solid: true, name: '원두막' },
  pavilion: { w: 6, d: 6, solid: false, name: '정자' },
  gate: { w: 9, d: 2, solid: false, name: '일주문' },
  well: { w: 2.4, d: 2.4, solid: true, round: true, name: '우물' },
  bigtree: { w: 2.2, d: 2.2, solid: true, round: true, name: '당산나무' },
  lantern: { w: 0.8, d: 0.8, solid: true, round: true, name: '석등' },
  jangseung: { w: 0.8, d: 0.8, solid: true, round: true, name: '장승' },
  cairn: { w: 1.6, d: 1.6, solid: true, round: true, name: '돌탑' },
  crate: { w: 1.4, d: 1.4, solid: true, name: '짐 상자' },
  stable: { w: 9, d: 5, solid: true, name: '마구간' },
  boat: { w: 2.2, d: 6, solid: false, name: '나룻배' },
  tigershrine: { w: 5, d: 4, solid: true, name: '산신각' },
  bonfire: { w: 2.6, d: 2.6, solid: true, round: true, name: '화톳불' },
  sailboat: { w: 4, d: 11, solid: false, name: '황포돛배' },
  icecrag: { w: 5, d: 5, solid: true, round: true, name: '얼음 바위' },
  // 바람벌
  sotdae: { w: 0.5, d: 0.5, solid: true, round: true, name: '솟대' },
  strawman: { w: 0.5, d: 0.5, solid: true, round: true, name: '허수아비' },
  wreck: { w: 4.6, d: 12, solid: true, name: '난파선' },
  vane: { w: 1.2, d: 1.2, solid: true, round: true, name: '바람개비' },
  // 해거름
  mortar: { w: 1.5, d: 1.5, solid: true, round: true, name: '달토끼의 절구' },
  oldrope: { w: 2.4, d: 2.4, solid: true, round: true, name: '썩은 동아줄' },
  skyrope: { w: 1.5, d: 1.5, solid: true, round: true, name: '하늘에서 드리운 줄' },
  // 미리내
  moonboat: { w: 3.4, d: 8, solid: false, name: '달배' },
  starforge: { w: 4.2, d: 3, solid: true, name: '별쇠 대장간' },
  oxstall: { w: 5, d: 3.4, solid: true, name: '별자리 소의 외양간' },
  starpost: { w: 0.7, d: 0.7, solid: true, round: true, name: '별등' },
  fallenstar: { w: 2.2, d: 2.2, solid: true, round: true, name: '떨어진 별' },
  dolmen: { w: 5, d: 3.6, solid: true, name: '고인돌' },
  greatloom: { w: 7.5, d: 3.4, solid: true, name: '직녀의 베틀' },
  crownest: { w: 4.4, d: 4.4, solid: true, round: true, name: '삼족오의 둥지' },
  nighthole: { w: 6, d: 6, solid: false, name: '밤의 구멍' },
  ropewheel: { w: 2.2, d: 1.2, solid: true, name: '새끼 틀' },
  // 비무장(shared/ring.js)
  ringgate: { w: 7.4, d: 0.8, solid: false, name: '비무장 문' },
  ringtent: { w: 9, d: 3.6, solid: true, name: '심판석' },
  ringboard: { w: 4.2, d: 0.7, solid: true, name: '방목' },
  bigdrum: { w: 2.2, d: 1.9, solid: true, name: '큰북' },
  ringflag: { w: 0.5, d: 0.5, solid: true, round: true, name: '영기' },
  ringseat: { w: 1, d: 1, solid: false, name: '층계 자리' },                 // 부딪히는 자리는 collision.js 가 따로 셈한다
  foldscreen: { w: 8.8, d: 1.3, solid: true, name: '여덟 폭 병풍' },      // shared/folding.js
  // 살림(decor)
  lanternline: { w: 9, d: 0.6, solid: false, decor: true, name: '등 줄' },
  clothline: { w: 5, d: 1.2, solid: true, decor: true, name: '천 널이' },
  flowerbed: { w: 3.2, d: 1.5, solid: true, decor: true, name: '꽃밭' },
  jars: { w: 3, d: 2.1, solid: true, decor: true, name: '장독대' },
  bench: { w: 2.7, d: 1.9, solid: true, decor: true, name: '평상' },
  banner: { w: 0.7, d: 0.7, solid: true, round: true, decor: true, name: '깃발' },
  haystack: { w: 2, d: 2, solid: true, round: true, decor: true, name: '낟가리' },
  cart: { w: 2, d: 3, solid: true, decor: true, name: '짐수레' },
  fence: { w: 4, d: 0.3, solid: true, decor: true, name: '싸리 울타리' },
  stonewall: { w: 5, d: 0.6, solid: true, decor: true, name: '돌담' },
  palisade: { w: 5, d: 0.5, solid: true, decor: true, name: '목책' },
  field: { w: 6, d: 4, solid: false, decor: true, name: '밭' },
  mat: { w: 2.4, d: 1.6, solid: false, decor: true, name: '멍석' },
  woodstack: { w: 2.5, d: 0.8, solid: true, decor: true, name: '장작더미' },
  board: { w: 2.4, d: 0.5, solid: true, decor: true, name: '알림판' },
  fishrack: { w: 5, d: 1.6, solid: true, decor: true, name: '덕장' },
  netrack: { w: 5, d: 0.5, solid: true, decor: true, name: '그물 틀' },
  dryboat: { w: 2.2, d: 5.4, solid: true, decor: true, name: '뭍에 오른 배' },
  crabpot: { w: 2.2, d: 1.5, solid: true, decor: true, name: '통발' },
  minecart: { w: 1.4, d: 1.8, solid: true, decor: true, name: '광차' },
  logpile: { w: 3.5, d: 2.1, solid: true, decor: true, name: '통나무 더미' },
  sawhorse: { w: 2.4, d: 1.1, solid: true, decor: true, name: '모탕' },
  sled: { w: 1.3, d: 3, solid: true, decor: true, name: '발구' },
  furrack: { w: 3.1, d: 0.4, solid: true, decor: true, name: '털가죽 틀' },
  woodshed: { w: 3.8, d: 1.2, solid: true, decor: true, name: '장작 헛간' },
  snowman: { w: 1.1, d: 1.1, solid: true, round: true, decor: true, name: '눈사람' },
};

// 집 앞마당을 두르는 울: 집(+z 가 앞) 둘레에 뒤·좌우·앞(사립문 자리는 비운다). w 너비, f 앞마당 깊이, gx 문의 가운데, sides 두를 쪽
function yard(kind, x, z, rot, w, f, { v = 0, gx = 0, gw = 2.8, sides = 'lrfb', back = 3.6 } = {}) {
  const c = Math.cos(rot), s = Math.sin(rot), out = [], at = (lx, lz, r, len) => out.push([kind, x + lx * c + lz * s, z - lx * s + lz * c, rot + r, { v, len }]), front = 3 + f, h = w / 2;
  if (sides.includes('b')) at(0, -back, 0, w);
  for (const [k, sg] of [['l', -1], ['r', 1]]) if (sides.includes(k)) at(sg * h, (front - back) / 2, P / 2, front + back);
  if (sides.includes('f')) { const a = gx - gw / 2 + h, b = h - gx - gw / 2; if (a > 0.5) at(-h + a / 2, front, 0, a); if (b > 0.5) at(h - b / 2, front, 0, b); }
  return out;
}
// 마을을 두르는 목책: 가운데서 r 만큼 떨어진 곳에 a0 에서 a1 까지(북쪽이 π, 동쪽이 π/2)
function ring(kind, r, a0, a1, n, v = 0) {
  return Array.from({ length: n }, (_, i) => { const a = a0 + ((a1 - a0) * (i + 0.5)) / n; return [kind, Math.sin(a) * r, Math.cos(a) * r, a, { v, len: (2 * r * Math.tan(Math.abs(a1 - a0) / n / 2)) + 0.1 }]; });
}

export const LAYOUT = {
  beomgol: [
    ['house_tile', 0, 31, P], ['tavern', -24.5, 8.5, P / 2, { v: 'field' }], ['forge', 25.5, 10, -P / 2, { v: 'field' }],
    ['stand', 14, -14, -P / 4, { v: 'field' }], ['stand', -16, -16, P / 4, { v: 'trade' }], ['stand', 15, 22, -P * 0.8, { v: 'silk' }],
    ['house_thatch', -35, -22, P * 0.36, { v: 0 }], ['house_thatch', 37, -18, -P * 0.4, { v: 1 }], ['house_thatch', -35.5, 27, P * 0.62, { v: 2 }], ['house_thatch', 35, 29.5, -P * 0.64, { v: 0 }], ['house_thatch', 16.5, 38.5, P * 0.96, { v: 1 }],
    ['gate', 0, -45, 0], ['jangseung', -6, -49, 0], ['jangseung', 6, -49, 0],
    ['bigtree', 3, 2, 0], ['well', -8, -3, 0], ['pavilion', -14, 27, 0], ['mill', -18.5, -32.5, 0.6], ['hut', 41, 6.4, -P / 2],
    ['lantern', -5, 21, 0], ['lantern', 5, 21, 0], ['lantern', -9, -11, 0], ['lantern', 9.4, -9, 0],
    ['stable', 21, -34, -P / 2], ['crate', -20.4, -12, 0.3], ['crate', 20.4, 3.4, 0.2], ['strawman', 35, 8.6, -1.2], ['foldscreen', -22, 36, 2.62],
  ],
  naru: [
    ['house_tile', -2, -26, 0, { v: 'sea' }], ['tavern', 5, 27.5, P, { v: 'sea' }], ['forge', -14, 27, P, { v: 'sea' }], ['warehouse', 27.5, -19, -P / 2], ['lighthouse', 34, -33, -0.8], ['crane', 35, 7.6, P / 2],
    ['stand', 17, 9.5, -P / 2, { v: 'sea' }], ['stand', 9, -12, 0, { v: 'trade' }], ['stand', -18, -13, P * 0.28, { v: 'silk' }],
    ['house_sea', -33.5, -15.5, P * 0.42, { v: 0 }], ['house_sea', 13.5, -31.5, -0.2, { v: 1 }], ['house_sea', -34, 19.5, P * 0.6, { v: 1 }], ['house_sea', -13.5, -36.6, 0.3, { v: 0 }],
    ['gate', -44, 4, P / 2], ['lantern', 28, -4, 0], ['lantern', 28, 4, 0], ['lantern', -8, -17, 0], ['lantern', 4, -17, 0],
    ['crate', 23.6, -10.6, 0.4], ['crate', 25.3, -9.4, 0.1], ['crate', 12.6, -14.6, 0.7], ['well', -9, 6, 0],
    ['boat', 62, 6, 0.2], ['boat', 70, -7, -0.3], ['sailboat', 93, 0, 0],
  ],
  sanchae: [
    ['lodge', 0, -21, 0], ['tavern', -23, 7, P / 2, { v: 'mt' }], ['forge', 23.5, 11, -P / 2, { v: 'mt' }], ['mine', 35, -3.5, -P / 2], ['kiln', -13.5, 30, P * 0.85],
    ['stand', 10, -9, -P / 6, { v: 'mt' }], ['stand', -8, 20, P * 0.9, { v: 'trade' }], ['stand', -17, -11, P * 0.32, { v: 'silk' }],
    ['cabin', -28.5, -20, P / 4, { v: 0 }], ['cabin', 23, -24, -P * 0.22, { v: 1 }], ['cabin', 26, 22.6, -P * 0.7, { v: 0 }], ['cabin', -29.5, 24.5, P * 0.72, { v: 1 }],
    ['loggate', 14, 42, 0.33], ['jangseung', 6.4, 46.4, 0.33], ['jangseung', 22.6, 43.6, 0.33], ['tower', 2.4, 36.6, 0.1], ['tower', 17, -32.4, P],
    ['lantern', -5, -13, 0], ['lantern', 5, -13, 0], ['cairn', -36, 5, 0], ['cairn', 21.5, 33.5, 0],
    ['bonfire', 1.5, 4, 0], ['well', -7, 9.5, 0], ['crate', 17.6, 16.6, 0.5],
  ],
  hin: [
    ['house_tile', -17, -25, 0.35, { v: 'snow' }], ['tavern', -26, 4, P / 2, { v: 'snow' }], ['forge', 26, 3, -P / 2, { v: 'snow' }],
    ['stand', 13, -15, -P / 5, { v: 'snow' }], ['stand', -13, 18, P * 0.8, { v: 'trade' }], ['stand', 14, 19, -P * 0.8, { v: 'silk' }],
    ['house_snow', -36, -16.5, P * 0.38, { v: 0 }], ['house_snow', 34, -20, -P / 3, { v: 1 }], ['house_snow', -31, 26, P * 0.64, { v: 1 }], ['house_snow', 32, 26, -P * 0.64, { v: 0 }], ['house_snow', 20, -34, -0.35, { v: 0 }],
    ['cellar', -21, 36, P * 0.8], ['cellar', 39, 5.5, -P / 2], ['cellar', -33.5, -29, P * 0.3],
    ['gate', 0, -44, 0], ['jangseung', -6, -48, 0], ['jangseung', 6, -48, 0],
    ['bonfire', 0, 1, 0], ['well', -9.5, 9, 0], ['bigtree', 10.5, 4, 0],
    ['lantern', -5, -22, 0], ['lantern', 5, -22, 0], ['lantern', -5, 26, 0], ['lantern', 5, 26, 0],
    ['crate', 7, 33, 0.3], ['crate', 9, 35, 0.8], ['crate', -8, 34, 0.1], ['crate', 20, 10, 0.4],
    ['boat', 11, 66, 0.4], ['boat', -12, 74, -0.2], ['sailboat', 0, 93, P / 2],
  ],
};
export const DECOR = {
  beomgol: [
    ...yard('fence', -35, -22, P * 0.36, 11, 4.4, { gx: 1.6 }), ...yard('fence', 37, -18, -P * 0.4, 11, 3.6, { gx: -1.6 }), ...yard('stonewall', -35.5, 27, P * 0.62, 11.6, 4.2, { v: 'thatch', gx: 1.4 }), ...yard('fence', 35, 29.5, -P * 0.64, 11, 4, { gx: 1.8 }), ...yard('stonewall', 0, 31, P, 15, 3.4, { v: 'tile', gw: 6, sides: 'lrf', back: 3.4 }),
    ['field', -36, 10.6, P / 2, { v: 0 }], ['field', -36, 3.6, P / 2, { v: 2 }], ['field', 35, 13, P / 2, { v: 4 }], ['field', 35, 4.4, P / 2, { v: 3 }], ['field', -6.6, 40.6, 0, { v: 1 }], ['field', 31, -30, -0.5, { v: 0 }],
    ['lanternline', 0, -21, 0], ['lanternline', 0, -33, 0], ['clothline', -28.6, -14.8, 0.9], ['clothline', 27.4, 21, -0.6], ['clothline', 30.6, -8.4, 0.2],
    ['flowerbed', -4.4, 25.9, 0], ['flowerbed', 4.2, 26, 0.05], ['flowerbed', 8.6, 6.4, -0.5], ['jars', -26.5, 17.6, P / 2], ['jars', -37.4, -13, P * 0.36], ['bench', -3.6, 5.6, 0.7], ['bench', 8.6, -1.8, 0.25],
    ['mat', -24, -25, 0.5, { v: 0 }], ['mat', -10.6, -35.4, 0.2, { v: 1 }], ['mat', 27, 36.6, -0.8, { v: 0 }], ['mat', -28.8, 33.2, 0.4, { v: 0 }],
    ['woodstack', -30.6, -28.2, P * 0.36], ['woodstack', 25.5, 15.2, 0], ['board', -6.4, 14.6, 0.5],
    ['banner', -6, -40, 0], ['banner', 5.2, -40, 0], ['haystack', 27.8, -23.8, 0], ['haystack', 25.8, -22.4, 0], ['haystack', -41.8, 17.2, 0], ['cart', 27, -38.6, 0.4], ['cart', -24, -7.6, 1.9],
  ],
  naru: [
    ...yard('stonewall', -33.5, -15.5, P * 0.42, 11.4, 3.6, { v: 'sea', gx: 1.4 }), ...yard('stonewall', -34, 19.5, P * 0.6, 11.4, 3.6, { v: 'sea', gx: 1.6 }), ...yard('stonewall', -2, -26, 0, 14.5, 3.2, { v: 'sea', gw: 5, sides: 'lrf', back: 3.2 }),
    ['lanternline', 23, 0, P / 2], ['lanternline', -30, 3.6, P / 2],
    ['fishrack', 34.5, 17, 0.35], ['fishrack', 33, 21.4, 0.35], ['fishrack', -21, 38.6, 0.5, { v: 1 }], ['netrack', 20.6, 18.8, 0.9], ['netrack', 25.4, 28.4, 0.5], ['netrack', -20.6, 13.4, 0.2],
    ['dryboat', 39.6, 12.4, 0.5], ['dryboat', 37.8, -9, 2.5, { v: 1 }], ['dryboat', 30.4, 34, 1.1, { v: 1 }], ['crabpot', 29.4, 9.4, 0.5], ['crabpot', 33.4, -8, -0.4], ['crabpot', -28.4, 25.4, 0.4],
    ['mat', 26.6, 13.6, 0.4, { v: 2 }], ['mat', -26.8, -8.6, 1.1, { v: 2 }], ['clothline', -25.4, 12.6, 1.3], ['clothline', 20.4, -28.4, -0.5],
    ['jars', 14, 31, P / 2], ['jars', -39.6, -19.6, P * 0.42], ['bench', 3.8, 7.2, 0.2], ['bench', -13.6, 14.6, -0.4], ['board', -14.6, -3.2, 0.9], ['banner', 23.4, -6.6, P / 2], ['banner', 23.4, 6.2, P / 2], ['cart', 18, -11.6, 0.2], ['cart', -21.6, 23.2, 0.4], ['flowerbed', -13.8, 2.2, 0.9],
  ],
  sanchae: [
    ...ring('palisade', 39.6, -0.52, 0.02, 4), ...ring('palisade', 39.6, 0.66, 1.2, 4), ...ring('palisade', 39.4, 2.62, 2.76, 1), ...ring('palisade', 39.4, 3.1, 3.76, 5), ...ring('palisade', 39.4, 2.02, 2.3, 2), ...ring('palisade', 39.4, 4.3, 4.72, 3),
    ['lanternline', 10.4, 30, 0.33], ['lanternline', 9.4, -29, 0],
    ['logpile', -33.6, 13.8, P / 2], ['logpile', -36.6, 14.2, P / 2], ['logpile', 11, 21.4, 0.6], ['sawhorse', -31.4, 18.4, 0.5], ['sawhorse', 15.6, 27.4, -0.6], ['minecart', 27.6, -3.5, P / 2], ['minecart', 29.5, 5.2, 0.9],
    ['woodstack', -22, -23.8, P / 4], ['woodstack', 29.6, -17.6, -P * 0.22], ['woodstack', -23.4, 31.6, 0.4], ['woodshed', -20.6, 24.8, P * 0.72], ['mat', -8, 27.4, 0.3, { v: 1 }], ['mat', 14.4, -17.4, -0.4, { v: 0 }],
    ['clothline', -30.6, -8.6, 1.2], ['clothline', 33.4, 13.6, -1.1], ['jars', -26.6, 17, P / 2], ['bench', -4.6, 2, 0.9], ['bench', 7.4, 5.6, -0.8], ['board', 8.2, 13.6, P * 0.9], ['banner', 5.6, 30.6, 0.33], ['banner', 16.4, 34.4, 0.33], ['banner', -7.6, -15.6, 0], ['banner', 7.6, -15.6, 0], ['cart', 1.6, 24.6, 0.8], ['furrack', -21.4, -17.6, P / 4],
  ],
  hin: [
    ...yard('stonewall', -36, -16.5, P * 0.38, 12, 3.4, { v: 'snow', gx: 1.6 }), ...yard('stonewall', 34, -20, -P / 3, 12, 3.6, { v: 'snow', gx: -1.6 }), ...yard('stonewall', -31, 26, P * 0.64, 12, 3.2, { v: 'snow', gx: 1.6, sides: 'lfb' }), ...yard('stonewall', 32, 26, -P * 0.64, 12, 3.4, { v: 'snow', gx: 1.6, sides: 'rfb' }),
    ['lanternline', 0, -30, 0], ['lanternline', 0, 31, 0], ['sled', -4.6, -34, 0.3], ['sled', 22.4, 13.6, 0.9], ['sled', 14.8, 29.6, -0.5], ['furrack', 25.6, -14, -0.7], ['furrack', -20.6, 14.2, 0.5], ['furrack', 28.4, 14.6, 1.2],
    ['woodshed', -27.4, 14.2, P / 2], ['woodshed', 31.4, 10.6, -P / 2], ['woodshed', 9.4, -30.8, 0.3], ['woodstack', -8.6, -29, 0.35], ['snowman', 5.4, -7.6, 0.6], ['snowman', -17.4, 23.6, 2.2], ['snowman', 24.4, 20.6, -2],
    ['jars', -36.6, 8.4, P / 2], ['jars', 27.4, -29.6, -P / 3], ['bench', 5.8, 10.4, 0.3], ['bench', -6.6, -6.4, 0.7], ['board', -3.8, 14.4, P * 0.94], ['banner', -5.6, -38.4, 0], ['banner', 4.8, -38.4, 0], ['haystack', -41, -5.4, 0], ['cart', 21.6, -8.4, 0.5], ['mat', -11.4, 23.4, 0.3, { v: 2 }],
  ],
};
// 마을 안의 나무 [종류, dx, dz, 크기]
export const TOWN_TREES = {
  beomgol: [['ginkgo', -41.4, -29, 1], ['cherry', -28, -34.5, 1], ['maple', -40.8, 35, 0.95], ['ginkgo', 42.6, 23, 0.95], ['cherry', -13, 34.6, 0.9], ['cherry', 10, 45, 0.95], ['broadleaf', 31.4, -42, 1], ['broadleaf', 45, -11, 0.95], ['cherry', 24, 27.4, 0.85], ['pine', -44.6, -12, 1], ['ginkgo', -20.4, 38.6, 1.05]],
  naru: [['pine', -40.4, -5, 1], ['pine', -31, 33.6, 1.05], ['pine', -31.6, -28.6, 0.95], ['pine', 21.6, -35.6, 0.9], ['cherry', -13.6, -21.4, 0.85], ['pine', -41.4, 11.4, 0.9], ['pine', -8, 38.4, 1], ['pine', 16, 37, 0.95]],
  sanchae: [['fir', -36.6, -9, 1], ['fir', -22, -31.4, 1.1], ['pine', -11.6, -33.4, 1.05], ['fir', 31.4, -17.6, 1.05], ['fir', 36.6, 11.6, 0.95], ['pine', -34.6, 30.6, 1.05], ['fir', -3.6, 31.4, 0.85], ['maple', 13.4, -26.4, 0.85], ['fir', 28, 34.6, 0.95]],
  hin: [['fir', -43.6, -24, 1], ['fir', -27, -33, 0.95], ['fir', 42, -12, 1], ['fir', 27.6, 37, 1.05], ['fir', -40.6, 17.4, 0.95], ['birch', 41.4, 16, 0.95], ['birch', -12.6, -36, 0.9], ['fir', 11.6, -40, 0.9], ['birch', -12, 38.6, 0.9]],
};
