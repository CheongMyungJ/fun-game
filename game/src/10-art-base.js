/* 해무리뎐 · 도트 그림 원본 (맛보기에서 이어 온 것) */
/* ================= 인물 도트 (16x24) ================= */
const P_DOWN = [
  '................',
  '......kkkk......',
  '.....khHhhk.....',
  '......khhk......',
  '....kkkhhkkk....',
  '...khhhhhhhhk...',
  '..khhHHhhhhhhk..',
  '..kyyyyyyyyyyk..',
  '..khhsssssshhk..',
  '..khsssssssshk..',
  '..kssksssskssk..',
  '..kssksssskssk..',
  '..kspsssssspsk..',
  '...kssssssssk...',
  '....kkkkkkkk....',
  '...kwwwbbwwwk...',
  '..kwwwwwbwwwwk..',
  '..kwkwwwrwwkwk..',
  '..kskwwwrwwksk..',
  '...kkWWWWWWkk...',
  '....kbbbbbbk....',
  '....kbBkkBbk....',
  '....kttkkttk....',
  '....kkk..kkk....'
];
const P_UP = [
  '................',
  '......kkkk......',
  '.....khhHhk.....',
  '......khhk......',
  '....kkkhhkkk....',
  '...khhhhhhhhk...',
  '..khhhhhhHHhhk..',
  '..kyyyyyyyyyyk..',
  '..khhhhhyhhhhk..',
  '..khhhhhyyhhhk..',
  '..khhhhhhyhhhk..',
  '..khhhhhhhhhhk..',
  '..khhhhhhhhhhk..',
  '...khhhhhhhhk...',
  '....kkkkkkkk....',
  '...kwwwwwwwwk...',
  '..kwwwwwwwwwwk..',
  '..kwkwwwwwwkwk..',
  '..kskwwwwwwksk..',
  '...kkWWWWWWkk...',
  '....kbbbbbbk....',
  '....kbBkkBbk....',
  '....kttkkttk....',
  '....kkk..kkk....'
];
const LEGS_STEP = [
  '....kbbbbbbk....',
  '....kbBkkBbk....',
  '....kttkkkkk....',
  '....kkk.........'
];
const P_SIDE = [
  '................',
  '.....kkkk.......',
  '....khhHhk......',
  '.....khhk.......',
  '...kkkhhkkk.....',
  '..khhhhhhhhk....',
  '.khhhhhHHhhhk...',
  '.kyyyyyyyyyyk...',
  'ykhhhhhssssk....',
  'yykhhhsssssk....',
  '.khhhssssksk....',
  '.khhhssssksk....',
  '..khhsssspsk....',
  '...kkssssssk....',
  '....kkkkkkk.....',
  '....kwwwbwk.....',
  '...kwwwwwbwk....',
  '...kwwkwwwwk....',
  '...kwwskwwwk....',
  '....kWWWWWk.....',
  '....kbbbbbk.....',
  '....kbBkbbk.....',
  '....kttkttk.....',
  '....kkkkkkkk....'
];
const LEGS_STRIDE = [
  '....kbbbbbk.....',
  '...kbbkkbbbk....',
  '..kttk..kttk....',
  '..kkk....kkkk...'
];
const ELDER = [
  '................',
  '......kkkk......',
  '.....kKKKKk.....',
  '.....kKKKKk.....',
  '.....kKEEKk.....',
  '.kkkkkKKKKkkkkk.',
  'kKKKKKKKKKKKKKKk',
  '.kkkkkkkkkkkkkk.',
  '...kssssssssk...',
  '...kskssssksk...',
  '...kssssssssk...',
  '...kswwsswwsk...',
  '...kkwwwwwwkk...',
  '....kwwwwwwk....',
  '...kwkwwwwkwk...',
  '..kwwwkwwkwwwk..',
  '..kwwwwkkwwwwk..',
  '..kwwWwwwwWwwk..',
  '..kwwWssssWwwk..',
  '...kwwWWWWwwk...',
  '...kwwwwwwwwk...',
  '...kwwwwwwwwk...',
  '...kWwwwwwwWk...',
  '....kkkkkkkk....'
];
const JUMO = [
  '................',
  '.......kk.......',
  '.....kkhhkky....',
  '....khhhhhhk....',
  '...khhhhhhhhk...',
  '..khhhhhhhhhhk..',
  '..khhhsssshhhk..',
  '..khsssssssshk..',
  '..kssksssskssk..',
  '..kssksssskssk..',
  '..kspsssssspsk..',
  '...kssssssssk...',
  '....kkkkkkkk....',
  '...kggwwwwggk...',
  '..kgggwrrwgggk..',
  '..kgkggrrggkgk..',
  '..kskrwwwwrksk..',
  '...krrwwwwrrk...',
  '..krrrwwwwrrrk..',
  '..krrRwwwwRrrk..',
  '..krrRwwwwRrrk..',
  '.krrrRrrrrRrrrk.',
  '.krrrrrrrrrrrrk.',
  '..kkkkkkkkkkkk..'
];
const CHILD = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '....kkkkkkkk....',
  '...khhhhhhhhk...',
  '..khhhhhhhhhhk..',
  '..khhhhhhhhhhk..',
  '..khsssssssshk..',
  '..kssksssskssk..',
  '..kssksssskssk..',
  '..kspsssssspsk..',
  '...kssssssssk...',
  '....kkkkkkkk....',
  '....kyyyyyyk....',
  '...kyyyrryyyk...',
  '...kskyyyyksk...',
  '....kkyyyykk....',
  '....kggggggk....',
  '....kgGkkGgk....',
  '....kttkkttk....',
  '....kkk..kkk....'
];

/* ================= 요괴 도트 ================= */
const RAT = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '.........kk..kk.',
  '........kpPkkPpk',
  '.....kkkkeeeeeek',
  '...kkeeeeeeekeek',
  '..keeeeeeeeeeeep',
  '.PkeeEeeeeeeeeek',
  'P..kEEeeeeeeeek.',
  'P...kEEEEeeeEk..',
  '.PPPkkpkkkkpkk..',
  '................',
  '................'
];
const DOK = [
  '.......kk.......',
  '......kyyk......',
  '......kyYk......',
  '...kkkkyYkkkk...',
  '..kcccccccccck..',
  '.kccCcccccccCck.',
  '.kcccccccccccck.',
  '.kckkkcccckkkck.',
  '.kccwkccccwkcck.',
  '.kccwkccccwkcck.',
  '.kcccccCCccccck.',
  '.kcckkkkkkkkcck.',
  '.kcckwkrrkwkcck.',
  '..kcckkkkkkcck..',
  '...kkkkkkkkkkkkk',
  '...kcyyyyyyckttk',
  '..kcckyKyyKkkttk',
  '..kck.kyyKyk.ktk',
  '..kk..kKyyyk.ktk',
  '.....kcckkcckkk.',
  '.....kcck.kcck..',
  '.....kkkk.kkkk..'
];
const WISP = [
  '................',
  '.......A........',
  '......AA........',
  '......AaA.......',
  '.....AAaA..A....',
  '.....AaaAA.A....',
  '....AAaaaAA.....',
  '...AAaawwaAA....',
  '...AaawwwwaA....',
  '..AAawkwwkwaA...',
  '..AAawkwwkwaA...',
  '..AAaawwwwaaA...',
  '...AAaawwaaA....',
  '....AAaaaaA.....',
  '.....AAAAA......',
  '................'
];

/* ================= 사물 도트 ================= */
const JANG = [
  '................',
  '................',
  '....kkkkkkkk....',
  '...kttttttttk...',
  '...kTTTTTTTTk...',
  '..kttttttttttk..',
  '..kkkkkkkkkkkk..',
  '...kttttttttk...',
  '...ktkkttkktk...',
  '...kwwkttkwwk...',
  '...kwkkttkkwk...',
  '...ktttkktttk...',
  '...kttkTTkttk...',
  '...kttttttttk...',
  '...kkwkwkwkwk...',
  '...kkkwkwkwkk...',
  '...kttttttttk...',
  '....kTttttTk....',
  '....kttrrttk....',
  '....kttrtttk....',
  '....kttrrttk....',
  '....ktttrttk....',
  '....kttrrttk....',
  '....kTtttttk....',
  '....kTttrttk....',
  '....kTtrrrtk....',
  '....kTttrttk....',
  '....kTtttttk....',
  '....kTTttttk....',
  '....kTTttttk....',
  '....kTTTtttk....',
  '....kkkkkkkk....'
];
const COIN = [
  '..kkkk..',
  '.kyyyyk.',
  'kyykkyyk',
  'kyk..kyk',
  'kyk..kyk',
  'kyykkyyk',
  '.kYYYYk.',
  '..kkkk..'
];
const HERB = [
  '....kk..',
  '.kkkggk.',
  'kggkgGk.',
  'kgGgkk..',
  '.kkgk...',
  '..kgk...',
  '..ktk...',
  '..kk....'
];

function pine(seed) {
  const r = mulberry(seed), c = cv(34, 46), g = c.getContext('2d'), p = pen(g);
  const bark = ['#6a3524', '#99553a', '#bd7a54'];
  for (let y = 24; y < 44; y++) {
    const sway = Math.round(Math.sin((y - 24) / 6) * 1.2);
    p(15 + sway, y, 4, 1, bark[1]); p(15 + sway, y, 1, 1, bark[2]); p(18 + sway, y, 1, 1, bark[0]);
  }
  p(14, 43, 7, 1, bark[0]);
  const gr = ['#28604a', '#3a7f58', '#5aa86b'];
  [[17, 9, 9, 6], [10, 16, 8, 5], [24, 17, 8, 5], [17, 23, 11, 5]].forEach((q) => {
    blob(g, q[0] + Math.round(r() * 2 - 1), q[1] + Math.round(r() * 2 - 1), q[2], q[3], gr, r);
  });
  return outline(c, '#17302c');
}
function leafy(seed) {
  const r = mulberry(seed), c = cv(34, 44), g = c.getContext('2d'), p = pen(g);
  const bark = ['#5e3d26', '#85593a', '#a67449'];
  p(15, 26, 4, 16, bark[1]); p(15, 26, 1, 16, bark[2]); p(18, 26, 1, 16, bark[0]); p(14, 41, 6, 1, bark[0]);
  const gr = ['#3f8a45', '#5cab52', '#93d36c'];
  blob(g, 17, 16, 13, 11, gr, r); blob(g, 9, 20, 7, 6, gr, r); blob(g, 25, 20, 7, 6, gr, r); blob(g, 17, 9, 9, 6, gr, r);
  return outline(c, '#1f4030');
}
function shrineTree() {
  const r = mulberry(77), c = cv(58, 74), g = c.getContext('2d'), p = pen(g);
  const bark = ['#4f3423', '#7a5236', '#9d7049'];
  for (let y = 38; y < 72; y++) {
    const wide = y > 66 ? (y - 66) : 0;
    p(25 - wide, y, 8 + wide * 2, 1, bark[1]); p(25 - wide, y, 2, 1, bark[2]); p(31 + wide, y, 2, 1, bark[0]);
  }
  for (let y = 42; y < 66; y += 5) p(27 + (y % 2), y, 1, 3, bark[0]);
  const gr = ['#2f6f44', '#4a9650', '#86c565'];
  [[29, 20, 23, 15], [13, 29, 11, 9], [45, 29, 11, 9], [29, 10, 14, 8], [20, 36, 10, 6], [38, 36, 10, 6]]
    .forEach((q) => blob(g, q[0], q[1], q[2], q[3], gr, r));
  p(24, 54, 10, 1, '#efe2ad'); p(24, 55, 10, 1, '#c7b47a');
  ['#d8503f', '#f2c443', '#3f63ad', '#f4efe3', '#62a655'].forEach((col, i) => p(24 + i * 2, 56, 1, 4 + (i * 7) % 4, col));
  return outline(c, '#1b2f26');
}
function rock() {
  const c = cv(16, 16), g = c.getContext('2d');
  blob(g, 8, 10, 6.5, 4.5, ['#6c7280', '#9aa0a8', '#c4c9cf'], mulberry(5));
  return outline(c, '#33343f');
}
function stoneTower() {
  const c = cv(16, 28), g = c.getContext('2d'), cols = ['#6c7280', '#9aa0a8', '#c8ccd2'];
  [[8, 23, 6.5, 3], [8, 18, 5.5, 2.6], [8, 13.5, 4.5, 2.4], [8, 9.5, 3.5, 2], [8, 6, 2.5, 1.8], [8, 3.4, 1.5, 1.2]]
    .forEach((q, i) => blob(g, q[0] + (i % 2 ? 0.5 : -0.5), q[1], q[2], q[3], cols, null));
  return outline(c, '#33343f');
}
function well() {
  const c = cv(18, 18), g = c.getContext('2d'), p = pen(g);
  p(2, 7, 14, 9, '#8d9299');
  blob(g, 9, 7, 7, 4, ['#8d9299', '#aab0b6', '#cdd2d6'], null);
  blob(g, 9, 7, 5, 2.6, ['#1f3b66', '#2a4f86', '#2a4f86'], null);
  p(7, 6, 3, 1, '#7cc0f2');
  for (let x = 3; x < 16; x += 4) p(x, 11, 1, 5, '#6c7280');
  p(2, 13, 14, 1, '#6c7280');
  return outline(c, '#33343f');
}
function jars() {
  const c = cv(18, 20), g = c.getContext('2d'), p = pen(g), cols = ['#412a1e', '#6a4633', '#93654a'];
  blob(g, 6.5, 11, 5, 6.5, cols, null); p(4, 3, 5, 2, '#412a1e'); p(3, 4, 7, 1, '#6a4633');
  blob(g, 13.5, 14, 3.5, 4.5, cols, null); p(12, 8, 3, 2, '#412a1e'); p(11, 9, 5, 1, '#6a4633');
  p(4, 8, 1, 3, '#b98a6a'); p(12, 12, 1, 2, '#b98a6a');
  return outline(c, '#1c1728');
}
function fence() {
  const c = cv(16, 16), g = c.getContext('2d'), p = pen(g);
  for (let x = 0; x < 16; x += 3) { p(x, 3 + (x % 2), 2, 12 - (x % 2), '#ad7842'); p(x, 3 + (x % 2), 1, 12 - (x % 2), '#c9965a'); }
  p(0, 6, 16, 1, '#7a522d'); p(0, 11, 16, 1, '#7a522d');
  return c;
}
function signpost() {
  const c = cv(16, 22), g = c.getContext('2d'), p = pen(g);
  p(7, 9, 2, 12, '#7a522d'); p(2, 2, 12, 7, '#ad7842'); p(2, 2, 12, 1, '#c9965a');
  p(4, 4, 6, 1, '#412a1e'); p(4, 6, 4, 1, '#412a1e'); p(10, 5, 2, 1, '#412a1e'); p(11, 4, 1, 3, '#412a1e');
  return outline(c, '#1c1728');
}
function sotdae() {
  const c = cv(16, 44), g = c.getContext('2d'), p = pen(g);
  p(7, 9, 2, 34, '#8a5f38'); p(7, 9, 1, 34, '#b07f4d');
  const bird = ['..........MMM...', '.........MMwMyy.', '.........MMM....', '.M.......MM.....', '.MM....MMMMM....', '.MMMMMMmmmMM....', '..MMMMmmmMM.....', '...MMMMMMM......'];
  g.drawImage(mk(bird), 0, 1);
  return outline(c, '#1c1728');
}
function lantern() {
  const c = cv(18, 34), g = c.getContext('2d'), p = pen(g);
  p(3, 3, 2, 30, '#7a522d'); p(3, 3, 1, 30, '#9c6d3f'); p(3, 3, 10, 2, '#7a522d'); p(2, 32, 4, 1, '#412a1e');
  p(11, 5, 1, 2, '#1c1728');
  p(8, 7, 7, 1, '#412a1e'); p(8, 8, 7, 1, '#f2c443');
  p(8, 9, 7, 4, '#d8503f'); p(8, 13, 7, 4, '#3f63ad');
  p(10, 10, 3, 6, '#ffe9a0'); p(11, 11, 1, 4, '#fff8dc');
  p(8, 17, 7, 1, '#f2c443'); p(11, 18, 1, 4, '#d8503f'); p(10, 21, 3, 1, '#d8503f');
  return outline(c, '#1c1728');
}
function house(seed, inn, lit) {
  const r = mulberry(seed), c = cv(60, 55), g = c.getContext('2d'), p = pen(g);
  const wx = 8, wy = 30, ww = 44, wh = 19;
  p(wx, wy, ww, wh, '#efe6d0'); p(wx, wy, ww, 5, '#c9bda2'); p(wx, wy + 5, ww, 1, '#ddd2b8');
  for (let i = 0; i < 26; i++) p(wx + 2 + r() * (ww - 4), wy + 7 + r() * (wh - 8), 1, 1, '#ddd2b8');
  [wx, wx + 14, wx + 28, wx + ww - 2].forEach((x) => { p(x, wy, 2, wh, '#7a522d'); p(x, wy, 1, wh, '#946538'); });
  p(wx, wy + wh, ww, 3, '#9aa0a8'); p(wx, wy + wh, ww, 1, '#c4c9cf');
  for (let x = wx + 5; x < wx + ww; x += 7) p(x, wy + wh, 1, 3, '#6c7280');
  const dx = wx + 17;
  p(dx, wy + 5, 10, wh - 5, '#6b4526'); p(dx, wy + 5, 10, 1, '#3f2817'); p(dx, wy + 5, 1, wh - 5, '#3f2817');
  p(dx + 9, wy + 5, 1, wh - 5, '#3f2817'); p(dx + 5, wy + 6, 1, wh - 6, '#4f321a'); p(dx + 3, wy + 12, 1, 1, '#f2c443'); p(dx + 6, wy + 12, 1, 1, '#f2c443');
  const paper = lit ? '#ffd76a' : '#f8f1dc', bar = lit ? '#c98a2c' : '#b08d5e';
  const win = (qx) => {
    p(qx, wy + 7, 9, 9, '#7a522d'); p(qx + 1, wy + 8, 7, 7, paper);
    p(qx + 4, wy + 8, 1, 7, bar); p(qx + 1, wy + 11, 7, 1, bar); p(qx + 2, wy + 8, 1, 7, bar); p(qx + 6, wy + 8, 1, 7, bar);
  };
  win(wx + 4);
  if (inn) {
    p(wx + 32, wy + 6, 8, 11, '#d8503f'); p(wx + 32, wy + 6, 8, 1, '#7a522d');
    p(wx + 34, wy + 9, 4, 1, '#f4efe3'); p(wx + 35, wy + 8, 2, 5, '#f4efe3'); p(wx + 34, wy + 13, 4, 1, '#f4efe3');
    p(wx + 32, wy + 16, 2, 2, '#d8503f'); p(wx + 38, wy + 16, 2, 2, '#d8503f');
  } else win(wx + 32);
  const cx = 30;
  for (let y = 3; y <= 34; y++) {
    const t = (34 - y) / 31, half = Math.round(28 * Math.sqrt(1 - t * t * 0.93));
    for (let x = cx - half; x < cx + half; x++) {
      let col = t > 0.7 ? '#edd389' : t > 0.32 ? '#dcb863' : '#c59c4a';
      if ((x + y * 2) % 10 === 0 || (x - y * 2 + 300) % 10 === 0) col = '#a47f37';
      else { const q = r(); if (q < 0.1) col = '#b99241'; else if (q < 0.16) col = '#f5e1a4'; }
      p(x, y, 1, 1, col);
    }
  }
  for (let x = 2; x < 58; x++) { const q = r(); if (q < 0.7) p(x, 35, 1, q < 0.3 ? 2 : 1, '#9c7a35'); }
  p(cx - 11, 3, 22, 2, '#b58e3f'); for (let x = cx - 10; x < cx + 11; x += 3) p(x, 3, 1, 2, '#8c6a2c');
  return outline(c, '#2a1f1a');
}
const withLegs = (base, legs) => base.slice(0, 20).concat(legs);
const SPR = {};
/* 옷 색만 바꿔 다시 찍을 수 있게 길손 도트는 함수로 만든다 */
function playerSet(swap) {
  const d0 = mk(P_DOWN, swap), d1 = mk(withLegs(P_DOWN, LEGS_STEP), swap);
  const u0 = mk(P_UP, swap), u1 = mk(withLegs(P_UP, LEGS_STEP), swap);
  const s0 = mk(P_SIDE, swap), s1 = mk(withLegs(P_SIDE, LEGS_STRIDE), swap);
  return {
    down: { stand: d0, a: d1, b: flipX(d1) },
    up: { stand: u0, a: u1, b: flipX(u1) },
    right: { stand: s0, a: s1, b: s1 },
    left: { stand: flipX(s0), a: flipX(s1), b: flipX(s1) }
  };
}
function anvil() {
  const c = cv(16, 16), g = c.getContext('2d'), q = pen(g);
  q(5, 10, 6, 5, '#7a522d'); q(5, 10, 1, 5, '#946538');
  q(2, 5, 12, 3, '#6c7280'); q(2, 5, 12, 1, '#a3a8ad'); q(1, 6, 2, 1, '#6c7280');
  q(5, 8, 6, 2, '#4a4f5c');
  return outline(c, '#1c1728');
}
const flashCache = new Map();
function flashOf(spr, color) {
  let set = flashCache.get(spr); if (!set) { set = {}; flashCache.set(spr, set); }
  if (!set[color]) set[color] = tint(spr, color);
  return set[color];
}

const BASE_ANG = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
const SLASH_SPAN = 1.3;
/* 칼 궤적: 플레이어를 중심으로 앞쪽을 크게 쓸고 지나가는 초승달. 바깥이 희고 안쪽으로 갈수록 붉다 */
function slashSprite(dir, phase, k) {
  const N = 46, c = cv(N, N), g = c.getContext('2d'), base = BASE_ANG[dir], R = 15;
  const win = [[-SLASH_SPAN, -0.25], [-SLASH_SPAN, SLASH_SPAN], [-0.45, SLASH_SPAN], [0.35, SLASH_SPAN]][phase];
  const T = [7, 9, 7, 4.5][phase], hot = phase < 2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x + 0.5 - N / 2, dy = y + 0.5 - N / 2, rr = Math.hypot(dx, dy);
    let an = Math.atan2(dy, dx) - base;
    while (an > Math.PI) an -= Math.PI * 2; while (an < -Math.PI) an += Math.PI * 2;
    if (an < win[0] || an > win[1]) continue;
    const u = an / SLASH_SPAN, th = T * Math.pow(Math.max(0, 1 - u * u), 0.6);
    if (th < 0.8) continue;
    const q = (rr - (R - th / 2)) / th;
    if (q < 0 || q > 1) continue;
    g.fillStyle = q > 0.6 ? k[0] : q > 0.28 ? (hot ? k[1] : k[2]) : (hot ? k[3] : k[4]);
    g.fillRect(x, y, 1, 1);
  }
  return outline(c, phase < 3 ? k[5] : k[6]);
}
/* 무기에 따라 궤적 빛깔이 달라진다 */
const TRAILS = {
  warm: ['#ffffff', '#fff1a8', '#ffd27a', '#ffb347', '#ff8a3c', '#8a2f14', '#b5562a'],
  dok: ['#ffffff', '#d5fff5', '#a8f2e0', '#57e0c0', '#34b8a0', '#0f5a52', '#1f7a6e']
};
SPR.slash = {};
Object.keys(TRAILS).forEach((name) => {
  SPR.slash[name] = {};
  ['up', 'down', 'left', 'right'].forEach((d) => { SPR.slash[name][d] = [0, 1, 2, 3].map((ph) => slashSprite(d, ph, TRAILS[name])); });
});
/* ----- 장비 그림 (16x16) ----- */
const CLUB_ROWS = [
  '................',
  '..........ttt...',
  '........tttttt..',
  '.......tttyttt..',
  '.......ttttttt..',
  '......tttytttt..',
  '......ttttttt...',
  '.....tttttyt....',
  '.....Ttttt......',
  '....TTtt........',
  '...TTT..........',
  '..TTT...........',
  '.TTT............',
  '.TT.............',
  '................',
  '................'
];
const CLUB2_ROWS = [
  '................',
  '........y.ttt.y.',
  '........tttttt..',
  '......yttyttyt..',
  '.......ttttttty.',
  '......ttytttyt..',
  '.....yttttttt...',
  '.....ttyttyt....',
  '.....Ttttt.y....',
  '....TTtt........',
  '...TTT..........',
  '..TTT...........',
  '.TTT............',
  '.TT.............',
  '................',
  '................'
];
const JEOGORI_ROWS = [
  '................',
  '................',
  '.....ww..ww.....',
  '...wwwb..bwww...',
  '..wwwwwbbwwwww..',
  '.wwwwwwbwwwwwww.',
  '.wwwwwwwbwwwwww.',
  '.WWWwwwwrwwwWWW.',
  '....wwwrrwww....',
  '....wwwrwwww....',
  '....wwwrwwww....',
  '....wwwwwwww....',
  '....WWWWWWWW....',
  '................',
  '................',
  '................'
];
const VEST_ROWS = [
  '................',
  '................',
  '....ee....ee....',
  '...eeee..eeee...',
  '...eeeewweeee...',
  '...eeeewweeee...',
  '..eeeeewweeeee..',
  '..eeEeewweeEee..',
  '..eeeeewweeeee..',
  '..eEeeewweeeEe..',
  '..eeeeewweeeee..',
  '..wwwwwwwwwwww..',
  '..WwWwWwWwWwWw..',
  '................',
  '................',
  '................'
];
const TOOTH_ROWS = [
  '................',
  '.......rr.......',
  '......rRRr......',
  '......rRRr......',
  '.......rr.......',
  '.......yy.......',
  '......wwww......',
  '.....wwwwww.....',
  '.....wwwwWw.....',
  '......wwwW......',
  '......wwwW......',
  '.......wwW......',
  '.......wW.......',
  '........w.......',
  '................',
  '................'
];
const EMBER_ROWS = [
  '................',
  '.......rr.......',
  '......yyyy......',
  '.......AA.......',
  '......AAaA......',
  '.....AAaaAA.....',
  '.....AaaaaA.....',
  '....AAawwaAA....',
  '....AaawwaaA....',
  '....AaawwaaA....',
  '.....AaaaaA.....',
  '......AAAA......',
  '.......rr.......',
  '......r..r......',
  '................',
  '................'
];
/* 손에 든 방망이: 쉬고 있을 때 캐릭터 옆에 그린다 */
const HAND_ROWS = ['.......', '..ttt..', '.ttytt.', '.ttttt.', '.ttytt.', '.ttttt.', '..ttt..', '...T...', '...T...', '...T...', '...T...', '.......'];
/* ================= 버튼 그림 ================= */
const ICON_SWORD = [
  '................',
  '............ww..',
  '...........wwe..',
  '..........wwe...',
  '.........wwe....',
  '........wwe.....',
  '.......wwe......',
  '......wwe.......',
  '..y..wwe........',
  '..yywwe.........',
  '...yye..........',
  '...tyy..........',
  '..tt.yy.........',
  '.tt.............',
  '.t..............',
  '................'
];
const ICON_TALK = [
  '................',
  '..wwwwwwwwwww...',
  '.wwwwwwwwwwwww..',
  '.wwwwwwwwwwwww..',
  '.wwkkwwkkwwkkw..',
  '.wwkkwwkkwwkkw..',
  '.wwwwwwwwwwwww..',
  '.wwwwwwwwwwwww..',
  '..wwwwwwwwwww...',
  '....www.........',
  '....ww..........',
  '....w...........',
  '................',
  '................',
  '................',
  '................'
];
const ICON_SPIN = [
  '................',
  '.....aaaaaa.....',
  '...aaAAAAAAa....',
  '..aAA......Aa...',
  '.aA.........Aa..',
  '.aA..........a..',
  'aA....ww........',
  'aA...wwww.....Aa',
  'aA...wwww.....Aa',
  '......ww......Aa',
  '..a..........Aa.',
  '..aA.........Aa.',
  '...aAA......AAa.',
  '....aAAAAAAaa...',
  '.....aaaaaa.....',
  '................'
];
const ICON_STONE = [
  '................',
  '................',
  '................',
  '..........eee...',
  '.........eeeEe..',
  '..ww....eeeeEEe.',
  '........eeeeEEe.',
  '.www....eeeEEEe.',
  '........eeEEEEe.',
  '...ww....eEEEe..',
  '..........eee...',
  '................',
  '................',
  '................',
  '................',
  '................'
];
