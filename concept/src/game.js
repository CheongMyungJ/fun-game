/* 해무리뎐 맛보기 데모 (기획 초안용)
   도트는 전부 이 파일 안에서 문자열과 코드로 찍는다. 외부 그림 파일 없음. */
(function () {
'use strict';

const TS = 16, MOVE_MS = 170;
const $ = (id) => document.getElementById(id);
const rand = Math.random;
const ri = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/* ================= 팔레트와 도트 도구 ================= */
const PAL = {
  k: '#1c1728', K: '#0d0a14',
  s: '#f6d2aa', S: '#dfa883',
  h: '#2e2539', H: '#54446a',
  w: '#f4efe3', W: '#cdc5b6',
  b: '#3f63ad', B: '#2a437f',
  y: '#f2c443', Y: '#c48f27',
  r: '#d8503f', R: '#9a2e2c',
  g: '#62a655', G: '#3e7c45',
  t: '#ad7842', T: '#7a522d',
  e: '#a3a8ad', E: '#6c7280',
  p: '#ee96a4', P: '#c96a80',
  c: '#57b8a8', C: '#34877f',
  a: '#d9f3ff', A: '#7cc0f2',
  m: '#6a4633', M: '#412a1e'
};

function mk(rows, swap) {
  const pal = swap ? Object.assign({}, PAL, swap) : PAL;
  const w = rows[0].length, h = rows.length, c = cv(w, h), g = c.getContext('2d');
  rows.forEach((row, y) => {
    if (row.length !== w) console.warn('도트 줄 길이 오류', y, row);
    for (let x = 0; x < w; x++) {
      const col = pal[row[x]];
      if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
    }
  });
  return c;
}
function flipX(src) {
  const c = cv(src.width, src.height), g = c.getContext('2d');
  g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0);
  return c;
}
function tint(src, color) {
  const c = cv(src.width, src.height), g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;
}
function outline(src, color) {
  const w = src.width, h = src.height, c = cv(w, h), g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  const a = g.getImageData(0, 0, w, h).data, out = [];
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!op(x, y) && (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1))) out.push(x, y);
  }
  g.fillStyle = color;
  for (let i = 0; i < out.length; i += 2) g.fillRect(out[i], out[i + 1], 1, 1);
  return c;
}
function pen(g) { return (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); }; }
function blob(g, cx, cy, rx, ry, cols, r) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy > 1) continue;
      const l = -dy * 0.8 - dx * 0.35 + (r ? (r() - 0.5) * 0.4 : 0);
      g.fillStyle = l > 0.4 ? cols[2] : l < -0.28 ? cols[0] : cols[1];
      g.fillRect(x, y, 1, 1);
    }
  }
}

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

/* ================= 스프라이트 묶음 ================= */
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
(function buildSprites() {
  SPR.player = playerSet(null);
  SPR.smith = mk(P_DOWN, { y: '#f4efe3', w: '#ad7842', W: '#7a522d', b: '#6c7280', B: '#4a4f5c', r: '#412a1e' });
  SPR.anvil = anvil();
  SPR.elder = mk(ELDER); SPR.jumo = mk(JUMO); SPR.child = mk(CHILD);
  SPR.rat = mk(RAT); SPR.dok = mk(DOK); SPR.wisp = outline(mk(WISP), '#2a437f');
  SPR.jang = mk(JANG); SPR.coin = mk(COIN); SPR.herb = mk(HERB);
  SPR.pines = [pine(11), pine(29), pine(53)];
  SPR.leafies = [leafy(7), leafy(41)];
  SPR.shrine = shrineTree(); SPR.rock = rock(); SPR.tower = stoneTower(); SPR.well = well();
  SPR.jars = jars(); SPR.fence = fence(); SPR.sign = signpost(); SPR.sotdae = sotdae(); SPR.lantern = lantern();
  SPR.house = [house(3, false, false), house(3, false, true)];
  SPR.inn = [house(9, true, false), house(9, true, true)];
  const sh = cv(12, 5), g = sh.getContext('2d');
  g.fillStyle = 'rgba(18,30,24,.3)'; g.fillRect(2, 0, 8, 5); g.fillRect(0, 1, 12, 3); g.fillRect(1, 0, 10, 1); g.fillRect(1, 4, 10, 1);
  SPR.shadow = sh;
})();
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

/* ================= 지도 ================= */
const MAP = [
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTtTTTTTtTTTTTTTTTTTtTTTTTTTTtTTTTTTTTT',
  'TT...tT....T.TTtT..TTT....T......TTTtTTT',
  'T...........................,........TTT',
  'T..,.......................t.....,....TT',
  'T.......O.....,..........,....Y.P......T',
  'T....HHHO...........S..........,.......T',
  'Tt...HHH........HHH...........:......,.T',
  'T...L.:....W....HHH...........:.......tT',
  'T.,...:.........L:...........,:..R.....T',
  'T.....:..........:...J........:........T',
  'T:::::::::::::::::::::::::::::::::::::BT',
  'T.....:.......:......J.....,...........T',
  'T.HHH.:.......:.FFFFF......R.........,.T',
  'T.HHH.:..,....:.#####...........,......T',
  'TA.:::::......:.#####....,.............T',
  'Tt............:.#####..........t......TT',
  'T....,........:..........R............TT',
  '~~~~~~~.......:L..,..........,.......tTT',
  '~~~~~~~~~~~~~~=~~~~~~~~~~~~~~~~~~~~~~~~~',
  '~~~~~~~~~~~~~~=~~~~~~~~~~~~~~~~~~~~~~~~~',
  'T.....,.......:.........,.....~~~~~~~~~~',
  'T.............:::::::::...............tT',
  'T..R......,...........:......,.........T',
  'Tt.....................:..........,....T',
  'T.........t.......,....:...R...........T',
  'T...,.......................,.......t..T',
  'TT.......R.......,...........t........TT',
  'TTt..T......tT.....T....TT.......T..tTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT'
];
const MW = MAP[0].length, MH = MAP.length;
MAP.forEach((row, i) => { if (row.length !== MW) console.warn('지도 줄 길이 오류', i, row.length); });
const K = (x, y) => y * MW + x;
const GROUND = { ':': 'path', '~': 'water', '=': 'bridge', '#': 'farm', ',': 'flower' };
function gtype(x, y) { return GROUND[MAP[clamp(y, 0, MH - 1)][clamp(x, 0, MW - 1)]] || 'grass'; }

const GR = { base: '#74b356', dark: '#62a04b', light: '#93cc6c', deep: '#4b8840' };
const WT = { base: '#4f93d6', dark: '#3d7cc0', light: '#a9d6f4', foam: '#c6e4f8' };

function drawGrass(g, ox, oy, r, flowers) {
  g.fillStyle = GR.base; g.fillRect(ox, oy, 16, 16);
  for (let i = 0; i < 6; i++) { g.fillStyle = GR.dark; g.fillRect(ox + (r() * 15 | 0), oy + (r() * 16 | 0), 2, 1); }
  for (let i = 0; i < 4; i++) { g.fillStyle = GR.light; g.fillRect(ox + (r() * 16 | 0), oy + (r() * 16 | 0), 1, 1); }
  if (r() < 0.4) {
    const x = ox + 2 + (r() * 10 | 0), y = oy + 4 + (r() * 9 | 0);
    g.fillStyle = GR.deep; g.fillRect(x, y, 1, 2); g.fillRect(x + 2, y, 1, 2); g.fillRect(x + 1, y + 1, 1, 1);
    g.fillStyle = GR.light; g.fillRect(x, y - 1, 1, 1); g.fillRect(x + 2, y - 1, 1, 1);
  }
  if (flowers) {
    const n = 2 + (r() * 2 | 0);
    for (let i = 0; i < n; i++) {
      const x = ox + 2 + (r() * 11 | 0), y = oy + 2 + (r() * 11 | 0), col = r() < 0.5 ? '#f7b7c8' : '#fff6e6';
      g.fillStyle = col; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3);
      g.fillStyle = '#f2c443'; g.fillRect(x, y, 1, 1);
      g.fillStyle = GR.deep; g.fillRect(x, y + 2, 1, 1);
    }
  }
}
function isGrass(x, y) { const t = gtype(x, y); return t === 'grass' || t === 'flower'; }
function fringe(g, x, y, ox, oy, r) {
  const cols = [GR.base, GR.dark, GR.base, GR.light];
  const edge = (fn) => { for (let i = 0; i < 16; i++) { const q = r(), d = q < 0.45 ? 1 : q < 0.7 ? 2 : 0; if (d) { g.fillStyle = cols[r() * 4 | 0]; fn(i, d); } } };
  if (isGrass(x, y - 1)) edge((i, d) => g.fillRect(ox + i, oy, 1, d));
  if (isGrass(x, y + 1)) edge((i, d) => g.fillRect(ox + i, oy + 16 - d, 1, d));
  if (isGrass(x - 1, y)) edge((i, d) => g.fillRect(ox, oy + i, d, 1));
  if (isGrass(x + 1, y)) edge((i, d) => g.fillRect(ox + 16 - d, oy + i, d, 1));
}
function drawPath(g, ox, oy, r) {
  g.fillStyle = '#dcc08c'; g.fillRect(ox, oy, 16, 16);
  for (let i = 0; i < 5; i++) { g.fillStyle = '#cbab76'; g.fillRect(ox + (r() * 15 | 0), oy + (r() * 16 | 0), 2, 1); }
  for (let i = 0; i < 3; i++) { g.fillStyle = '#ead8aa'; g.fillRect(ox + (r() * 15 | 0), oy + (r() * 16 | 0), 2, 1); }
  if (r() < 0.5) { const x = ox + 2 + (r() * 11 | 0), y = oy + 2 + (r() * 11 | 0); g.fillStyle = '#b09060'; g.fillRect(x, y, 2, 1); g.fillStyle = '#f1e2bb'; g.fillRect(x, y - 1, 1, 1); }
}
function drawFarm(g, ox, oy, r) {
  g.fillStyle = '#9a6a42'; g.fillRect(ox, oy, 16, 16);
  for (let y = 0; y < 16; y += 4) {
    g.fillStyle = '#b07d52'; g.fillRect(ox, oy + y, 16, 1);
    g.fillStyle = '#7b5232'; g.fillRect(ox, oy + y + 3, 16, 1);
    for (let x = 2; x < 16; x += 4) if (r() < 0.8) { g.fillStyle = '#62a655'; g.fillRect(ox + x, oy + y + 1, 1, 2); g.fillStyle = '#93cc6c'; g.fillRect(ox + x + 1, oy + y + 1, 1, 1); g.fillRect(ox + x - 1, oy + y + 1, 1, 1); }
  }
}
function drawWater(g, x, y, ox, oy, r, frame) {
  g.fillStyle = WT.base; g.fillRect(ox, oy, 16, 16);
  for (let i = 0; i < 3; i++) {
    const wx = r() * 10 | 0, wy = 3 + (r() * 11 | 0), sh = frame ? 2 : 0;
    g.fillStyle = WT.light; g.fillRect(ox + wx + sh, oy + wy, 3, 1);
    g.fillStyle = WT.dark; g.fillRect(ox + wx + sh + 1, oy + wy + 1, 3, 1);
  }
  const land = (xx, yy) => { const t = gtype(xx, yy); return t !== 'water' && t !== 'bridge'; };
  if (y > 0 && land(x, y - 1)) {
    g.fillStyle = '#7d5f3c'; g.fillRect(ox, oy, 16, 2);
    g.fillStyle = '#5d4329'; g.fillRect(ox, oy + 2, 16, 1);
    g.fillStyle = WT.dark; g.fillRect(ox, oy + 3, 16, 1);
    for (let i = 0; i < 16; i++) if (r() < 0.55) { g.fillStyle = r() < 0.5 ? GR.dark : GR.base; g.fillRect(ox + i, oy, 1, 1); }
  }
  if (y < MH - 1 && land(x, y + 1)) {
    g.fillStyle = WT.foam;
    for (let i = 0; i < 16; i++) { if (r() < 0.75) g.fillRect(ox + i, oy + 15, 1, 1); if ((i + (frame ? 2 : 0)) % 4 === 0) g.fillRect(ox + i, oy + 14, 2, 1); }
  }
  g.fillStyle = WT.foam;
  if (x > 0 && land(x - 1, y)) for (let i = 0; i < 16; i++) if (r() < 0.6) g.fillRect(ox, oy + i, 1, 1);
  if (x < MW - 1 && land(x + 1, y)) for (let i = 0; i < 16; i++) if (r() < 0.6) g.fillRect(ox + 15, oy + i, 1, 1);
}
function drawBridge(g, ox, oy) {
  g.fillStyle = '#b88a54'; g.fillRect(ox + 1, oy, 14, 16);
  for (let y = 0; y < 16; y += 4) { g.fillStyle = '#d2a56c'; g.fillRect(ox + 2, oy + y, 12, 1); g.fillStyle = '#8f6a3e'; g.fillRect(ox + 1, oy + y + 3, 14, 1); }
  g.fillStyle = '#6a4526'; g.fillRect(ox, oy, 2, 16); g.fillRect(ox + 14, oy, 2, 16);
  g.fillStyle = '#946538'; g.fillRect(ox, oy, 1, 16); g.fillRect(ox + 14, oy, 1, 16);
}
function buildGround(frame) {
  const c = cv(MW * TS, MH * TS), g = c.getContext('2d');
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const t = gtype(x, y), ox = x * TS, oy = y * TS, r = mulberry(x * 7919 + y * 104729 + 13);
    if (t === 'path') { drawPath(g, ox, oy, r); fringe(g, x, y, ox, oy, r); }
    else if (t === 'farm') { drawFarm(g, ox, oy, r); fringe(g, x, y, ox, oy, r); }
    else if (t === 'water') drawWater(g, x, y, ox, oy, r, frame);
    else if (t === 'bridge') { drawWater(g, x, y, ox, oy, r, frame); drawBridge(g, ox, oy); }
    else drawGrass(g, ox, oy, r, t === 'flower');
  }
  return c;
}
const ground = [buildGround(0), buildGround(1)];

/* ----- 사물 배치 ----- */
const solid = new Uint8Array(MW * MH);
const objects = [];      // {spr, px, py, sortY, lit?}
const lights = [];       // 밤에 켜지는 불빛 {x,y,r,glow}
const lookAt = new Map(); // 말을 걸 수 있는 사물
function addObj(spr, x, y, ox, oy, extra) {
  const o = Object.assign({ spr: spr, px: x * TS + ox, py: (y + 1) * TS - spr.height + oy, sortY: (y + 1) * TS }, extra || {});
  objects.push(o); return o;
}
(function buildObjects() {
  const seenHouse = new Set();
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const ch = MAP[y][x], h = (x * 31 + y * 17) % 97;
    if (ch === '~') solid[K(x, y)] = 1;
    if ('TtRPYJSLWOFBHA'.indexOf(ch) >= 0) solid[K(x, y)] = 1;
    if (ch === 'T') addObj(SPR.pines[h % 3], x, y, -9, -1);
    else if (ch === 't') addObj(SPR.leafies[h % 2], x, y, -9, -1);
    else if (ch === 'R') addObj(SPR.rock, x, y, 0, 0);
    else if (ch === 'P') { addObj(SPR.tower, x, y, 0, -1); lookAt.set(K(x, y), ['돌탑', ['누군가 소원을 빌며 쌓은 돌탑이다. 맨 위에 돌 하나를 살며시 올렸다.']]); }
    else if (ch === 'Y') { addObj(SPR.shrine, x, y, -21, -1); lookAt.set(K(x, y), ['서낭나무', ['오색 헝겊이 바람에 나부낀다.', '두 손을 모으자 마음이 가라앉는다.'], 'pray']); }
    else if (ch === 'J') { addObj(SPR.jang, x, y, 0, -1); lookAt.set(K(x, y), ['장승', ['마을 어귀를 지키는 장승이다. …방금 눈이 마주친 것 같다.']]); }
    else if (ch === 'S') { addObj(SPR.sotdae, x, y, 0, -1); lookAt.set(K(x, y), ['솟대', ['장대 끝의 나무 오리가 해 뜨는 쪽을 보고 있다.']]); }
    else if (ch === 'L') { addObj(SPR.lantern, x, y, -1, -1); lights.push({ x: x * TS + 10, y: y * TS - 4, r: 54, glow: '255,196,96' }); }
    else if (ch === 'W') { addObj(SPR.well, x, y, -1, 0); lookAt.set(K(x, y), ['우물', ['우물 속에 하늘이 동그랗게 비친다.']]); }
    else if (ch === 'O') addObj(SPR.jars, x, y, -1, 0);
    else if (ch === 'F') addObj(SPR.fence, x, y, 0, 0);
    else if (ch === 'B') { addObj(SPR.sign, x, y, 0, -1); lookAt.set(K(x, y), ['이정표', ['「동쪽 · 누렁들 가는 길」', '길은 본편에서 열립니다.']]); }
    else if (ch === 'A') { addObj(SPR.anvil, x, y, 0, 0); lookAt.set(K(x, y), ['모루', ['달궈진 쇠 냄새가 난다. 대장장이의 모루다.']]); }
    else if (ch === 'H' && !seenHouse.has(K(x, y))) {
      for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) seenHouse.add(K(x + i, y + j));
      const inn = x === 16, set = inn ? SPR.inn : SPR.house;
      objects.push({ spr: set[0], lit: set[1], px: x * TS - 6, py: (y + 2) * TS - 54, sortY: (y + 2) * TS });
      lights.push({ x: x * TS + 10, y: (y + 1) * TS + 10, r: 30, glow: '255,205,110' });
    }
  }
})();

/* ================= 엔티티 ================= */
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DIR_NAMES = ['up', 'down', 'left', 'right'];
const occ = new Map();
function blocked(x, y, self) {
  if (x < 0 || y < 0 || x >= MW || y >= MH || solid[K(x, y)]) return true;
  const e = occ.get(K(x, y));
  return !!e && e !== self;
}
function ent(o) {
  const e = Object.assign({ x: 0, y: 0, fx: 0, fy: 0, sx: 0, sy: 0, dir: 'down', face: 1, moving: false, mt: 0, md: 1, step: 0, flash: 0, atkT: 0, atkDir: 'down', seed: rand() * 1000 }, o);
  e.fx = e.x; e.fy = e.y; occ.set(K(e.x, e.y), e);
  return e;
}
function place(e, x, y) { occ.delete(K(e.x, e.y)); e.x = x; e.y = y; e.fx = x; e.fy = y; e.moving = false; occ.set(K(x, y), e); }
function startMove(e, dir, dur) {
  const d = DIRS[dir], nx = e.x + d[0], ny = e.y + d[1];
  e.dir = dir; if (d[0]) e.face = d[0];
  if (blocked(nx, ny, e)) return false;
  occ.delete(K(e.x, e.y));
  e.sx = e.x; e.sy = e.y; e.x = nx; e.y = ny; occ.set(K(nx, ny), e);
  e.moving = true; e.mt = 0; e.md = dur;
  return true;
}
function tickMove(e, dt) {
  if (!e.moving) return false;
  e.mt += dt;
  const t = Math.min(1, e.mt / e.md);
  e.fx = e.sx + (e.x - e.sx) * t; e.fy = e.sy + (e.y - e.sy) * t;
  if (t >= 1) { e.moving = false; e.step++; return true; }
  return false;
}
const inSafe = (x, y) => x <= 21 && y <= 18;

const START = { x: 10, y: 11 };
const p = ent({ kind: 'player', name: '길손', x: START.x, y: START.y, lv: 1, hp: 60, mhp: 60, mp: 20, mmp: 20, exp: 0, atk: [5, 8], gold: 0, herbs: 3, atkCd: 0, cd1: 0, cd2: 0, dead: false, deadT: 0, lastHit: -9999 });
const npcs = [
  ent({ kind: 'npc', id: 'elder', name: '마루 영감', spr: SPR.elder, x: 7, y: 8 }),
  ent({ kind: 'npc', id: 'jumo', name: '주모 달래', spr: SPR.jumo, x: 18, y: 9 }),
  ent({ kind: 'npc', id: 'child', name: '솔이', spr: SPR.child, x: 11, y: 9, home: [11, 9], think: 1500 }),
  ent({ kind: 'npc', id: 'smith', name: '대장장이 무쇠', spr: SPR.smith, x: 2, y: 15 })
];

const MOBS = {
  rat: { name: '들쥐', spr: SPR.rat, hp: 14, atk: [2, 4], exp: 7, gold: [1, 4], speed: 250, atkCd: 1100, sight: 0, herb: 0.15, h: 12 },
  dok: { name: '새끼 도깨비', spr: SPR.dok, hp: 42, atk: [5, 9], exp: 24, gold: [6, 12], speed: 310, atkCd: 1300, sight: 4, herb: 0.35, h: 22 },
  wisp: { name: '도깨비불', spr: SPR.wisp, hp: 22, atk: [4, 7], exp: 16, gold: [3, 8], speed: 340, atkCd: 1500, sight: 5, herb: 0.1, night: true, float: true, h: 20 }
};
const ZONE_E = [23, 3, 37, 17], ZONE_S = [2, 22, 36, 27];
const spawns = [];
function addSpawns(type, zone, n) { for (let i = 0; i < n; i++) spawns.push({ type: type, zone: zone, mob: null, timer: 0 }); }
addSpawns('rat', ZONE_E, 7); addSpawns('dok', ZONE_S, 5); addSpawns('wisp', ZONE_E, 2); addSpawns('wisp', ZONE_S, 2);
const mobs = [];
function spawnMob(sp, anywhere) {
  const def = MOBS[sp.type], z = sp.zone;
  for (let tries = 0; tries < 30; tries++) {
    const x = ri(z[0], z[2]), y = ri(z[1], z[3]);
    if (blocked(x, y) || (!anywhere && Math.abs(x - p.x) + Math.abs(y - p.y) < 6)) continue;
    const m = ent({ kind: 'mob', type: sp.type, def: def, name: def.name, x: x, y: y, hp: def.hp, mhp: def.hp, home: [x, y], zone: z, aggro: false, cd: 0, think: rand() * 1500, sp: sp });
    sp.mob = m; mobs.push(m); return m;
  }
  return null;
}

/* ================= 소리 ================= */
/* 배경음과 효과음은 전부 WebAudio 합성이다. 가락은 이 게임을 위해 새로 지었다.
   낮은 굿거리장단(12/8) 위의 밝은 가락, 밤은 같은 음들을 느리고 낮게 쓴다. */
const Snd = (function () {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ac = null, G = null, muted = false, mood = 'day', cur = 'day', idx = 0, next = 0;
  try { muted = localStorage.getItem('hmr-mute') === '1'; } catch (e) { muted = false; }
  const NOTE = {};
  ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'].forEach((n, i) => {
    for (let o = 1; o <= 6; o++) NOTE[n + o] = 440 * Math.pow(2, (i - 9 + (o - 4) * 12) / 12);
  });
  function parse(str) {
    const ev = []; let t = 0;
    str.split(/\s+/).forEach((tok) => {
      if (!tok || tok === '|') return;
      const q = tok.split(':'), dur = +q[1];
      if (q[0] !== '-') ev.push({ t: t, dur: dur, f: NOTE[q[0]] });
      t += dur;
    });
    return { ev: ev, len: t };
  }
  /* 가야금 자리: 마디마다 깔리는 뜯는 소리. [여덟째 박 위치, 음] */
  const PL = {
    A: [[0, 'Ab2'], [3, 'Eb3'], [6, 'Ab3'], [8, 'C4'], [9, 'Eb3'], [11, 'Ab3']],
    F: [[0, 'F2'], [3, 'C3'], [6, 'F3'], [8, 'Ab3'], [9, 'C3'], [11, 'F3']],
    E: [[0, 'Eb2'], [3, 'Bb2'], [6, 'Eb3'], [8, 'Bb3'], [9, 'Bb2'], [11, 'Eb3']],
    f: [[0, 'F2'], [6, 'C3'], [9, 'F3']],
    c: [[0, 'C3'], [6, 'Eb3'], [9, 'C3']],
    b: [[0, 'Bb2'], [6, 'F3'], [9, 'Bb2']]
  };
  const TUNES = {
    day: {
      step: 0.3, bars: 'AAFAAFEAEFEEAAFA', leadGain: 0.2, breath: 0.035, vib: 13,
      lead: parse(
        'Bb4:2 C5:1 Bb4:2 Ab4:1 F4:2 Ab4:1 Bb4:3 | C5:2 Eb5:1 C5:2 Bb4:1 Ab4:2 Bb4:1 Ab4:3 | ' +
        'F4:2 Ab4:1 Bb4:2 C5:1 Eb5:3 C5:2 Bb4:1 | Ab4:2 F4:1 Eb4:2 F4:1 Ab4:6 | ' +
        'Bb4:2 C5:1 Bb4:2 Ab4:1 F4:2 Ab4:1 Bb4:3 | C5:2 Eb5:1 F5:2 Eb5:1 C5:2 Bb4:1 C5:3 | ' +
        'Eb5:3 C5:2 Bb4:1 Ab4:2 Bb4:1 C5:2 Bb4:1 | Ab4:2 F4:1 Ab4:2 Bb4:1 Ab4:6 | ' +
        'Eb5:3 F5:2 Eb5:1 C5:3 Eb5:2 C5:1 | Bb4:3 C5:2 Bb4:1 Ab4:2 F4:1 Ab4:3 | ' +
        'Eb5:2 F5:1 Ab5:3 F5:2 Eb5:1 C5:3 | Bb4:2 C5:1 Eb5:2 C5:1 Bb4:6 | ' +
        'Bb4:2 C5:1 Bb4:2 Ab4:1 F4:2 Ab4:1 Bb4:3 | C5:2 Eb5:1 C5:2 Bb4:1 Ab4:2 F4:1 Eb4:3 | ' +
        'F4:2 Ab4:1 Bb4:2 Ab4:1 F4:2 Eb4:1 F4:3 | Ab4:2 Bb4:1 C5:2 Bb4:1 Ab4:6'),
      /* 굿거리: 덩 기덕 쿵 더러러러 쿵 기덕 쿵 더러러러 */
      drum: [[0, 'dung', 1], [2, 'deok', 0.8], [3, 'kung', 0.8], [4, 'tap', 0.5], [5, 'tap', 0.3], [6, 'kung', 0.9], [8, 'deok', 0.8], [9, 'kung', 0.8], [10, 'tap', 0.5], [11, 'tap', 0.3]]
    },
    night: {
      step: 0.42, bars: 'fffcfbff', leadGain: 0.17, breath: 0.07, vib: 26, crickets: true,
      lead: parse(
        'F4:6 Ab4:3 F4:3 | C5:4 Bb4:2 Ab4:6 | F4:3 Eb4:3 F4:6 | -:3 C4:3 Eb4:2 F4:4 | ' +
        'C5:6 Eb5:3 C5:3 | Bb4:2 C5:1 Bb4:3 Ab4:3 F4:3 | Ab4:3 Bb4:3 C5:3 Ab4:3 | F4:9 -:3'),
      drum: [[0, 'kung', 0.5], [6, 'tap', 0.25]]
    }
  };
  Object.keys(TUNES).forEach((k) => {
    const t = TUNES[k];
    if (t.lead.len !== t.bars.length * 12) console.warn('가락 길이 오류', k, t.lead.len);
    t.byStep = {}; t.lead.ev.forEach((e) => { t.byStep[e.t] = e; });
  });

  const nz = new WeakMap();
  function noiseBuf(c) {
    let b = nz.get(c);
    if (!b) { b = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; nz.set(c, b); }
    return b;
  }
  function graph(c) {
    const m = c.createGain(), comp = c.createDynamicsCompressor(), mus = c.createGain(), sfx = c.createGain(), rev = c.createConvolver(), rg = c.createGain();
    const len = Math.floor(c.sampleRate * 1.8), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    rev.buffer = ir;
    mus.gain.value = 0.7; sfx.gain.value = 0.8; rg.gain.value = 0.28; m.gain.value = 0.95;
    mus.connect(m); sfx.connect(m); rev.connect(rg); rg.connect(m); m.connect(comp); comp.connect(c.destination);
    return { m: m, mus: mus, sfx: sfx, rev: rev };
  }
  function env(g, t, a, peak, dur, rel) {
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + Math.max(a, dur - rel)); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  }
  /* 대금 흉내: 아래에서 밀어 올리는 첫머리, 긴 음에서 깊어지는 떨림, 옅은 숨소리 */
  function flute(c, g0, t, f, dur, tune) {
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain();
    o.type = 'sine'; o2.type = 'triangle';
    const bend = dur > 0.5 ? 0.955 : 0.985;
    o.frequency.setValueAtTime(f * bend, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.07);
    o2.frequency.setValueAtTime(f * 2 * bend, t); o2.frequency.exponentialRampToValueAtTime(f * 2, t + 0.07);
    if (dur > 0.7) {
      const l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = 5.3; lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + 0.15); lg.gain.linearRampToValueAtTime(tune.vib, t + Math.min(dur, 0.75));
      l.connect(lg); lg.connect(o.detune); lg.connect(o2.detune); l.start(t); l.stop(t + dur + 0.1);
    }
    env(g, t, 0.05, tune.leadGain, dur * 0.96, 0.09);
    g2.gain.value = 0.12;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(g0.mus); g.connect(g0.rev);
    const n = c.createBufferSource(), bp = c.createBiquadFilter(), ng = c.createGain();
    n.buffer = noiseBuf(c); n.loop = true; bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 1.5;
    env(ng, t, 0.03, tune.breath, dur * 0.96, 0.1);
    n.connect(bp); bp.connect(ng); ng.connect(g0.mus);
    const end = t + dur + 0.05;
    o.start(t); o2.start(t); n.start(t); o.stop(end); o2.stop(end); n.stop(end);
  }
  function pluck(c, g0, t, f, vol) {
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'triangle'; o2.type = 'sawtooth';
    o.frequency.setValueAtTime(f * 1.012, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); o2.frequency.value = f;
    g2.gain.value = 0.25;
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(500, t + 0.5);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.3);
    o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(g0.mus); g.connect(g0.rev);
    o.start(t); o2.start(t); o.stop(t + 1.35); o2.stop(t + 1.35);
  }
  function kung(c, out, t, vol) {
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(118, t); o.frequency.exponentialRampToValueAtTime(58, t + 0.14);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.32);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.35);
  }
  function deok(c, out, t, vol) {
    const n = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    n.buffer = noiseBuf(c); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 1.4;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.07);
    n.connect(bp); bp.connect(g); g.connect(out); n.start(t, Math.random() * 0.5, 0.1);
    const o = c.createOscillator(), og = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(460, t); o.frequency.exponentialRampToValueAtTime(300, t + 0.05);
    og.gain.setValueAtTime(vol * 0.5, t); og.gain.exponentialRampToValueAtTime(0.0008, t + 0.06);
    o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.08);
  }
  function chirp(c, out, t) {
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.value = 4300;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.012, t + 0.01); g.gain.linearRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.06);
  }
  function playStep(c, g0, tune, i, t) {
    const bar = Math.floor(i / 12), s = i % 12, e = tune.byStep[i];
    if (e) flute(c, g0, t, e.f, e.dur * tune.step, tune);
    PL[tune.bars[bar]].forEach((q) => { if (q[0] === s) pluck(c, g0, t, NOTE[q[1]], s === 0 ? 0.2 : 0.12); });
    tune.drum.forEach((d) => {
      if (d[0] !== s) return;
      const v = d[2] * 0.22;
      if (d[1] === 'dung') { kung(c, g0.mus, t, v); deok(c, g0.mus, t, v * 0.7); }
      else if (d[1] === 'kung') kung(c, g0.mus, t, v);
      else if (d[1] === 'deok') { if (t > 0.08) deok(c, g0.mus, t - 0.07, v * 0.4); deok(c, g0.mus, t, v); }
      else deok(c, g0.mus, t, v * 0.6);
    });
    if (tune.crickets && (s === 4 || s === 10) && (bar + s) % 3 !== 0) for (let k = 0; k < 3; k++) chirp(c, g0.mus, t + k * 0.09);
  }
  function ensure() { if (ac || !AC) return; ac = new AC(); G = graph(ac); G.m.gain.value = muted ? 0 : 0.95; }
  function resume() { ensure(); if (ac && ac.state !== 'running') ac.resume(); }
  function suspend() { if (ac && ac.state === 'running') ac.suspend(); }
  function tick() {
    if (!ac || muted || ac.state !== 'running') return;
    const now = ac.currentTime;
    if (next < now) next = now + 0.06;
    while (next < now + 0.3) {
      if (idx % 12 === 0 && cur !== mood) { cur = mood; idx = 0; }
      const tune = TUNES[cur];
      playStep(ac, G, tune, idx, next);
      next += tune.step; idx = (idx + 1) % tune.lead.len;
    }
  }
  function tone(type, f0, f1, dur, vol, delay) {
    const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(G.sfx); o.start(t); o.stop(t + dur + 0.02);
  }
  function hiss(f0, f1, dur, vol, q, delay) {
    const t = ac.currentTime + (delay || 0), n = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = noiseBuf(ac); bp.type = 'bandpass'; bp.Q.value = q || 1;
    bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    n.connect(bp); bp.connect(g); g.connect(G.sfx); n.start(t, Math.random() * 0.4, dur + 0.02);
  }
  const FX = {
    swing: () => hiss(700, 3200, 0.13, 0.5, 0.9),
    hit: () => { hiss(1800, 500, 0.09, 0.7, 0.7); tone('sine', 190, 70, 0.11, 0.6); },
    crit: () => { hiss(2600, 600, 0.12, 0.8, 0.7); tone('sine', 220, 60, 0.14, 0.7); tone('triangle', 1568, 1568, 0.18, 0.18); },
    kill: () => { tone('triangle', 520, 150, 0.2, 0.3); hiss(900, 300, 0.2, 0.3, 0.6); },
    hurt: () => { tone('square', 150, 80, 0.16, 0.22); hiss(500, 200, 0.1, 0.4, 0.8); },
    coin: () => { tone('triangle', 1319, 1319, 0.08, 0.22); tone('triangle', 1760, 1760, 0.16, 0.22, 0.07); },
    herb: () => tone('sine', 660, 990, 0.12, 0.2),
    heal: () => { [523, 659, 784].forEach((f, i) => tone('sine', f, f, 0.2, 0.18, i * 0.08)); },
    level: () => { [415.3, 523.25, 622.25, 830.6, 1046.5].forEach((f, i) => tone('triangle', f, f, 0.35, 0.22, i * 0.09)); },
    talk: () => tone('sine', 880, 700, 0.045, 0.16),
    spin: () => { hiss(500, 2600, 0.22, 0.55, 0.8); hiss(2600, 700, 0.2, 0.4, 0.8, 0.16); },
    toss: () => hiss(1200, 2800, 0.1, 0.35, 1.2),
    thud: () => { tone('sine', 240, 90, 0.08, 0.5); hiss(1500, 600, 0.06, 0.5, 0.8); },
    gong: () => { [98, 147.5, 208, 311].forEach((f, i) => tone('sine', f * 1.02, f, 1.6 - i * 0.25, 0.3 - i * 0.05)); hiss(900, 300, 0.25, 0.25, 0.5); },
    die: () => tone('sawtooth', 300, 60, 0.6, 0.2),
    no: () => tone('square', 180, 150, 0.08, 0.12),
    drop: () => tone('triangle', 1175, 1568, 0.12, 0.2),
    loot: (g) => {
      [[659, 880], [784, 1047, 1319], [784, 1047, 1319, 1568, 2093], [784, 1047, 1319, 1568, 2093, 2637]][Math.min(3, g || 0)].forEach((f, i) => tone('triangle', f, f, 0.22, 0.2, i * 0.07));
      if (g >= 2) FX.gong();
    },
    equip: () => { hiss(900, 2200, 0.08, 0.3, 1.2); tone('triangle', 660, 880, 0.1, 0.15, 0.04); },
    forge: () => { tone('triangle', 1900, 1700, 0.25, 0.3); hiss(3000, 1500, 0.06, 0.4, 2); },
    fail: () => { tone('square', 200, 110, 0.25, 0.15); hiss(2000, 400, 0.15, 0.3, 0.8); }
  };
  function sfx(name, arg) { if (ac && !muted && ac.state === 'running') FX[name](arg); }
  function setMuted(v) {
    muted = v;
    try { localStorage.setItem('hmr-mute', v ? '1' : '0'); } catch (e) { /* 저장 못 해도 이번 판에는 적용된다 */ }
    if (G) G.m.gain.value = v ? 0 : 0.95;
  }
  /* 점검용: 실제 스피커 없이 몇 초 분량을 그려 보고 소리 크기를 잰다 */
  function render(name, seconds) {
    const c = new OfflineAudioContext(2, 44100 * seconds, 44100), g0 = graph(c), tune = TUNES[name];
    let t = 0.05, i = 0;
    while (t < seconds - 2) { playStep(c, g0, tune, i, t); t += tune.step; i = (i + 1) % tune.lead.len; }
    return c.startRendering();
  }
  return { resume: resume, suspend: suspend, tick: tick, sfx: sfx, render: render, setMood: (m) => { mood = m; }, toggle: () => { setMuted(!muted); return muted; }, isMuted: () => muted, state: () => (ac ? ac.state : 'none') };
})();

/* ================= 상태 ================= */
const Q = { stage: 0, rats: 0, dok: 0 };
let clock = 8.2;            // 0..24 시
const HOUR_PER_MS = 24 / 300000;
const SIJIN = '자축인묘진사오미신유술해', HANJA = '子丑寅卯辰巳午未申酉戌亥';
const ANIMALS = ['쥐', '소', '범', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];
function darkness(h) { if (h >= 20 || h < 4) return 1; if (h >= 17) return (h - 17) / 3; if (h < 6) return 1 - (h - 4) / 2; return 0; }
function duskiness(h) { const tri = (a, b, c) => h <= a || h >= c ? 0 : h < b ? (h - a) / (b - a) : (c - h) / (c - b); return tri(16.5, 18.5, 20.5) + tri(4, 5.2, 6.5); }

MOBS.rat.col = ['#a3a8ad', '#6c7280', '#ee96a4'];
MOBS.dok.col = ['#57b8a8', '#34877f', '#f2c443'];
MOBS.wisp.col = ['#d9f3ff', '#7cc0f2', '#ffffff'];
p.cd3 = 0;

const items = [];           // 바닥에 떨어진 것
const fx = [];              // 이펙트
const floats = [];          // 떠오르는 글자
const parts = [];           // 튀는 불티
const shots = [];           // 날아가는 돌
const keys = { dirs: [], attack: false };
let tapDir = null, started = false, paused = true, fontReady = false, hudDirty = true;
let shake = 0, shakeAmp = 3, hitStop = 0, time = 0, full = false, land = false;
const TOUCH = !!(window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches);

/* ================= 장비 ================= */
/* 맛보기라 나오는 확률을 본편보다 훨씬 높여 두었다. 본편의 속도는 초안 본문의 표를 따른다 */
const GRADES = [
  { n: '보통', c: '#f1e9d2', rgb: '241,233,210', ramp: ['#8d867b', '#cdc5b6', '#f4efe3'] },
  { n: '좋은', c: '#9fe08f', rgb: '159,224,143', ramp: ['#3e7c45', '#62a655', '#9fe08f'] },
  { n: '빼어난', c: '#8fb8ff', rgb: '143,184,255', ramp: ['#2a437f', '#3f63ad', '#8fb8ff'] },
  { n: '신령한', c: '#ffd23f', rgb: '255,210,63', ramp: ['#c48f27', '#f2c443', '#fff1a8'] }
];
const STAT_KEYS = ['atk', 'hp', 'mp', 'crit', 'def', 'spd', 'light'];
const STAT_TXT = { atk: (v) => '공격+' + v, hp: (v) => '체력+' + v, mp: (v) => '기력+' + v, crit: (v) => '급소+' + v + '%', def: (v) => '방어+' + v, spd: (v) => '빠르기+' + v + '%', light: () => '밤눈' };
const SLOT_NAMES = { w: '무기', c: '옷', a: '노리개' };
const WOOD = ['#7a522d', '#ad7842', '#c9965a'];
const ITEMS = {
  club0: { slot: 'w', name: '나무 방망이', g: 0, trail: 'warm', blade: WOOD },
  club1: { slot: 'w', name: '박달 방망이', g: 0, atk: 2, price: 60, trail: 'warm', blade: ['#7a522d', '#d9b27a', '#f1dcae'] },
  club2: { slot: 'w', name: '도깨비 방망이', g: 2, atk: 5, crit: 8, trail: 'dok', blade: ['#7a522d', '#57b8a8', '#f2c443'] },
  cloth0: { slot: 'c', name: '삼베옷', g: 0 },
  cloth1: { slot: 'c', name: '누비옷', g: 0, hp: 10, price: 80, swap: { w: '#6f93d2', W: '#3f63ad', b: '#f4efe3', B: '#cdc5b6' } },
  vest: { slot: 'c', name: '쥐가죽 조끼', g: 1, hp: 18, def: 1, swap: { w: '#b9b2a6', W: '#8d867b' } },
  tooth: { slot: 'a', name: '쥐 이빨 노리개', g: 1, atk: 1, crit: 3 },
  ember: { slot: 'a', name: '푸른 불씨', g: 2, mp: 10, light: 1 }
};
const MATS = { hide: '쥐가죽', shard: '방망이 조각' };
const RECIPES = [{ base: 'vest', mat: 'hide', n: 8 }, { base: 'club2', mat: 'shard', n: 10 }];
const SHOP = ['club1', 'cloth1'];
const PLUS_COST = [40, 80, 130, 190, 260], PLUS_RATE = [90, 75, 60, 45, 30];
/* 붙는 말: 같은 이름의 장비라도 얻을 때마다 달라진다 */
const AFFIX = [
  { n: '매운', roll: () => ({ atk: ri(1, 2) }) },
  { n: '질긴', roll: () => ({ hp: ri(6, 10) }) },
  { n: '밝은', roll: () => ({ crit: ri(3, 5) }) },
  { n: '날랜', roll: () => ({ spd: 6 }) }
];
MOBS.rat.loot = { mat: ['hide', 0.45], gear: [['tooth', 0.06]] };
MOBS.dok.loot = { mat: ['shard', 0.6], gear: [['club2', 0.03]] };
MOBS.wisp.loot = { mat: null, gear: [['ember', 0.12]] };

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
(function buildGearArt() {
  const line = '#1c1728';
  const wood = { club0: { t: '#ad7842', T: '#7a522d', y: '#c9965a' }, club1: { t: '#d9b27a', T: '#7a522d', y: '#8f6a3e' }, club2: { t: '#57b8a8', T: '#7a522d', y: '#f2c443' } };
  Object.keys(wood).forEach((id) => {
    ITEMS[id].ico = outline(mk(id === 'club2' ? CLUB2_ROWS : CLUB_ROWS, wood[id]), line);
    ITEMS[id].hand = outline(mk(HAND_ROWS, wood[id]), line);
  });
  ITEMS.cloth0.ico = outline(mk(JEOGORI_ROWS), line);
  const quilt = JEOGORI_ROWS.map((r, y) => r.replace(/w/g, (m, x) => (y >= 5 && (x + y) % 3 === 0 ? 'W' : 'w')));   // 누빈 자국
  ITEMS.cloth1.ico = outline(mk(quilt, { w: '#6f93d2', W: '#3f63ad', b: '#f4efe3', r: '#f4efe3' }), line);
  ITEMS.vest.ico = outline(mk(VEST_ROWS), line);
  ITEMS.tooth.ico = outline(mk(TOOTH_ROWS), line);
  ITEMS.ember.ico = outline(mk(EMBER_ROWS), line);
})();
const LOOT = {
  hide: outline(mk(['..........', '..tttttt..', '.tTttttTt.', '.tttTTttt.', '.tTttttTt.', '..tttttt..', '..........']), '#1c1728'),
  shard: outline(mk(['..........', '....cc....', '...cCcc...', '..ccCCcc..', '...cCCy...', '....cy....', '..........']), '#1c1728')
};

const inv = { gear: [], mats: { hide: 0, shard: 0 }, eq: { w: null, c: null, a: null }, seen: {}, hinted: false };
let gearId = 0;
function makeGear(base, roll) {
  const it = { id: ++gearId, base: base, plus: 0, af: null };
  if (roll && rand() < 0.55) { const a = pick(AFFIX); it.af = { n: a.n, s: a.roll() }; }
  return it;
}
function gearName(it) { return (it.af ? it.af.n + ' ' : '') + ITEMS[it.base].name + (it.plus ? ' +' + it.plus : ''); }
function gearStats(it) {
  const b = ITEMS[it.base], s = {};
  STAT_KEYS.forEach((k) => { const v = (b[k] || 0) + ((it.af && it.af.s[k]) || 0); if (v) s[k] = v; });
  if (it.plus) { if (b.slot === 'w') s.atk = (s.atk || 0) + it.plus; else if (b.slot === 'c') s.hp = (s.hp || 0) + it.plus * 6; }
  return s;
}
function statText(it) {
  const s = gearStats(it), out = [];
  STAT_KEYS.forEach((k) => { if (s[k]) out.push(STAT_TXT[k](s[k])); });
  return out.length ? out.join(' · ') : '붙은 힘 없음';
}
function recalc() {
  const st = { atk: 0, hp: 0, mp: 0, crit: 0, def: 0, spd: 0, light: 0 };
  ['w', 'c', 'a'].forEach((k) => { const it = inv.eq[k]; if (!it) return; const s = gearStats(it); for (const q in s) st[q] += s[q]; });
  const a0 = 5 + (p.lv - 1) * 2;
  p.mhp = 60 + (p.lv - 1) * 14 + st.hp; p.mmp = 20 + (p.lv - 1) * 6 + st.mp;
  p.atk = [a0 + st.atk, a0 + 3 + st.atk];
  p.hp = Math.min(p.hp, p.mhp); p.mp = Math.min(p.mp, p.mmp);
  p.critP = 0.1 + st.crit / 100; p.def = st.def; p.atkCdMs = Math.round(400 * (1 - st.spd / 100)); p.light = 34 + st.light * 20;
  hudDirty = true;
}
function equip(it) {
  const sl = ITEMS[it.base].slot;
  if (inv.eq[sl] === it) { if (sl !== 'a') return; inv.eq.a = null; }
  else inv.eq[sl] = it;
  if (sl === 'c') SPR.player = playerSet(ITEMS[inv.eq.c.base].swap || null);   // 옷을 갈아입으면 모습이 바뀐다
  recalc(); Snd.sfx('equip');
}
function getGear(it, verb) {
  const b = ITEMS[it.base], gr = GRADES[b.g], fresh = !inv.seen[it.base];
  inv.gear.push(it); inv.seen[it.base] = 1; hudDirty = true;
  floatText(p.fx * TS + 8, p.fy * TS - 44, gearName(it), gr.c, b.g >= 1 ? 24 : 12);
  fx.push({ type: 'got', e: p, ico: b.ico, t: 0, d: 1300 });          // 얻은 장비를 머리 위로 들어 보인다
  log((b.g ? gr.n + ' 장비! ' : '') + (it.af ? it.af.n + ' ' : '') + eul(b.name) + ' ' + verb + '.' + (fresh ? ' 도감에 올랐다.' : ''), 'g' + b.g);
  Snd.sfx('loot', b.g);
  if (b.g >= 2) { shake = 220; shakeAmp = 2; burst(p.fx * TS + 8, p.fy * TS, 0, 0, 18, [gr.c, '#ffffff'], 1.3); }
  if (!inv.hinted) { inv.hinted = true; log(TOUCH ? '위쪽 가방 단추를 눌러 입어 보자.' : 'I 키로 가방을 열어 입어 보자.', 'sys'); }
}
function dropNear(m, it) {
  const spots = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 0]];
  it.t = 0; it.x = m.x; it.y = m.y;
  for (const v of spots) {
    const x = m.x + v[0], y = m.y + v[1];
    if (x < 0 || y < 0 || x >= MW || y >= MH || solid[K(x, y)] || items.some((q) => q.x === x && q.y === y)) continue;
    it.x = x; it.y = y; break;
  }
  items.push(it);
}
function forge(it, cost, rate) {
  p.gold -= cost; hudDirty = true;
  if (rand() * 100 < rate) { it.plus++; recalc(); Snd.sfx('forge'); log(gearName(it) + ' 완성! 쇳소리가 맑다.', 'g' + Math.max(1, ITEMS[it.base].g)); }
  else { Snd.sfx('fail'); log('불꽃만 튀었다. 벼리기에 실패했다. 물건은 멀쩡하다.', 'warn'); }
}
inv.eq.w = makeGear('club0', false); inv.eq.c = makeGear('cloth0', false);
inv.gear.push(inv.eq.w, inv.eq.c); inv.seen.club0 = 1; inv.seen.cloth0 = 1;
recalc();

/* ----- 가방과 대장간 창 ----- */
const win = { open: false, kind: '', acts: [], sel: 0 };
const busy = () => dlg.open || win.open;
function bagRows() {
  const rows = [];
  ['w', 'c', 'a'].forEach((sl) => {
    rows.push({ sec: SLOT_NAMES[sl] });
    const list = inv.gear.filter((it) => ITEMS[it.base].slot === sl).sort((a, b) => ITEMS[b.base].g - ITEMS[a.base].g || b.id - a.id);
    if (!list.length) rows.push({ title: '아직 없음', dis: true });
    list.forEach((it) => {
      const on = inv.eq[sl] === it, g = ITEMS[it.base].g;
      rows.push({ ico: ITEMS[it.base].ico, g: g, title: gearName(it), sub: GRADES[g].n + ' · ' + statText(it), right: on ? '착용 중' : '착용', on: on, act: () => equip(it) });
    });
  });
  rows.push({ sec: '재료' });
  rows.push({ mats: [[ICONS.herb, '약초', p.herbs], [LOOT.hide, '쥐가죽', inv.mats.hide], [LOOT.shard, '방망이 조각', inv.mats.shard]] });
  return rows;
}
function smithRows() {
  const bare = (id) => ({ base: id, plus: 0, af: null });
  const rows = [{ sec: '사기' }];
  SHOP.forEach((id) => {
    const b = ITEMS[id], own = inv.gear.some((it) => it.base === id);
    rows.push({ ico: b.ico, g: 0, title: b.name, sub: statText(bare(id)), right: own ? '가짐' : b.price + '닢', dis: own || p.gold < b.price, act: () => { p.gold -= b.price; getGear(makeGear(id, false), '샀다'); } });
  });
  rows.push({ ico: ICONS.herb, g: 0, title: '약초', sub: '체력을 30 채운다', right: '12닢', dis: p.gold < 12, act: () => { p.gold -= 12; p.herbs++; hudDirty = true; Snd.sfx('coin'); } });
  rows.push({ sec: '만들기 · 만들 때마다 붙는 말이 달라진다' });
  RECIPES.forEach((r) => {
    const b = ITEMS[r.base], have = inv.mats[r.mat];
    rows.push({ ico: b.ico, g: b.g, title: b.name, sub: MATS[r.mat] + ' ' + have + '/' + r.n + ' · ' + statText(bare(r.base)), right: '만들기', dis: have < r.n, act: () => { inv.mats[r.mat] -= r.n; Snd.sfx('forge'); getGear(makeGear(r.base, true), '만들었다'); } });
  });
  rows.push({ sec: '벼리기 · 실패해도 부서지지 않는다' });
  ['w', 'c'].forEach((sl) => {
    const it = inv.eq[sl], g = ITEMS[it.base].g;
    if (it.plus >= 5) { rows.push({ ico: ITEMS[it.base].ico, g: g, title: gearName(it), sub: '맛보기에서는 여기까지', dis: true }); return; }
    const cost = PLUS_COST[it.plus], rate = PLUS_RATE[it.plus];
    rows.push({ ico: ITEMS[it.base].ico, g: g, title: gearName(it) + ' → +' + (it.plus + 1), sub: '성공 ' + rate + '% · ' + (sl === 'w' ? '공격+1' : '체력+6'), right: cost + '닢', dis: p.gold < cost, act: () => forge(it, cost, rate) });
  });
  return rows;
}
function iconBox(src, g) {
  const box = document.createElement('span');
  box.className = 'ib b' + (g || 0);
  if (src) { const c = document.createElement('canvas'); drawIcon(c, src); box.appendChild(c); }
  return box;
}
function renderWin() {
  const bag = win.kind === 'bag', rows = bag ? bagRows() : smithRows(), keep = el.winList.scrollTop;
  el.winTitle.textContent = bag ? '가방' : '대장간 · 엽전 ' + p.gold + '닢';
  el.winSub.textContent = '';
  if (bag) {          // 맨 위에 지금 입은 것 세 칸
    const strip = document.createElement('div'), st = document.createElement('span');
    strip.className = 'eqs';
    ['w', 'c', 'a'].forEach((sl) => {
      const it = inv.eq[sl], cell = document.createElement('span'), lb = document.createElement('small');
      cell.className = 'eq'; cell.appendChild(iconBox(it && ITEMS[it.base].ico, it ? ITEMS[it.base].g : 0));
      lb.textContent = SLOT_NAMES[sl]; cell.appendChild(lb); strip.appendChild(cell);
    });
    st.className = 'eq-st';
    st.textContent = '공격 ' + p.atk[0] + '~' + p.atk[1] + ' · 급소 ' + Math.round(p.critP * 100) + '%\n체력 ' + p.mhp + ' · 방어 ' + p.def + '\n도감 ' + Object.keys(inv.seen).length + '/' + Object.keys(ITEMS).length;
    strip.appendChild(st); el.winSub.appendChild(strip);
  } else el.winSub.textContent = '쥐가죽 ' + inv.mats.hide + ' · 방망이 조각 ' + inv.mats.shard;
  el.winList.textContent = '';
  win.acts = [];
  rows.forEach((r) => {
    if (r.sec) { const d = document.createElement('div'); d.className = 'win-sec'; d.textContent = r.sec; el.winList.appendChild(d); return; }
    if (r.mats) {
      const d = document.createElement('div'); d.className = 'mats';
      r.mats.forEach((m) => { const q = document.createElement('span'), c = document.createElement('canvas'); drawIcon(c, m[0]); q.appendChild(c); q.appendChild(document.createTextNode(m[1] + ' ' + m[2])); d.appendChild(q); });
      el.winList.appendChild(d); return;
    }
    const b = document.createElement('button'), nm = document.createElement('span'), t = document.createElement('span');
    b.type = 'button'; b.tabIndex = -1; b.className = 'row' + (r.dis ? ' dis' : '') + (r.on ? ' on' : '');
    if (r.ico) b.appendChild(iconBox(r.ico, r.g));
    nm.className = 'nm'; t.className = 'g' + (r.g || 0); t.textContent = r.title; nm.appendChild(t);
    if (r.sub) { const q = document.createElement('small'); q.textContent = r.sub; nm.appendChild(q); }
    b.appendChild(nm);
    if (r.right) { const q = document.createElement('span'); q.className = 'rt'; q.textContent = r.right; b.appendChild(q); }
    if (r.act && !r.dis) {
      const i = win.acts.length;
      win.acts.push({ el: b, act: r.act });
      b.addEventListener('click', () => { win.sel = i; r.act(); renderWin(); });
    }
    el.winList.appendChild(b);
  });
  win.sel = clamp(win.sel, 0, Math.max(0, win.acts.length - 1));
  if (!TOUCH && win.acts[win.sel]) win.acts[win.sel].el.classList.add('sel');
  el.winList.scrollTop = keep;
}
function openWin(kind) {
  if (p.dead || dlg.open || paused) return;
  win.open = true; win.kind = kind; win.sel = 0; win.at = performance.now();
  keys.attack = false; keys.dirs.length = 0; tapDir = null;
  el.win.hidden = false; el.winList.scrollTop = 0;
  renderWin(); Snd.sfx('talk');
}
function closeWin() { win.open = false; el.win.hidden = true; }
function winMove(k) {
  if (!win.acts.length) return;
  win.sel = clamp(win.sel + (k === 'down' ? 1 : -1), 0, win.acts.length - 1);
  win.acts.forEach((a, i) => a.el.classList.toggle('sel', i === win.sel));
  win.acts[win.sel].el.scrollIntoView({ block: 'nearest' });
}
function winAct() {
  if (performance.now() - win.at < 400) return;   // 대화를 넘기던 손이 그대로 물건을 사지 않게
  const a = win.acts[win.sel]; if (a) { a.act(); renderWin(); }
}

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
const ICONS = (function () {
  const herb = cv(16, 16), g = herb.getContext('2d');
  g.imageSmoothingEnabled = false; g.drawImage(SPR.herb, 0, 0, 16, 16);
  return { sword: outline(mk(ICON_SWORD), '#1c1728'), talk: outline(mk(ICON_TALK), '#1c1728'), spin: mk(ICON_SPIN), stone: outline(mk(ICON_STONE), '#1c1728'), herb: herb };
})();
function drawIcon(c, src) {
  const k = +c.getAttribute('data-scale') || 2, g = c.getContext('2d');
  c.width = src.width * k; c.height = src.height * k;
  g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, c.width, c.height);
}

/* ================= 화면 요소 ================= */
const el = {
  view: $('view'), canvas: $('game'), start: $('start'), dialog: $('dialog'), dname: $('dlg-name'), dtext: $('dlg-text'),
  log: $('log'), lv: $('st-lv'), hp: $('bar-hp'), mp: $('bar-mp'), xp: $('bar-xp'), thp: $('tx-hp'), tmp: $('tx-mp'), txp: $('tx-xp'),
  gold: $('st-gold'), timeBtn: $('btn-time'), frame: $('frame'), topbar: $('topbar'), panel: $('panel'),
  tlv: $('tb-lv'), tbHp: $('tb-hp'), tbMp: $('tb-mp'), tbXp: $('tb-xp'), tbThp: $('tb-thp'), tbTmp: $('tb-tmp'), tbGold: $('tb-gold'),
  tbTime: $('tb-time'), tbSnd: $('tb-snd'), tbExit: $('tb-exit'), sndBtn: $('btn-snd'), zone: $('stick-zone'), stick: $('stick'), knob: $('knob'),
  win: $('win'), winTitle: $('win-title'), winSub: $('win-sub'), winList: $('win-list'), winClose: $('win-close'), tbBag: $('tb-bag'), bagBtn: $('btn-bag')
};
const all = (sel) => Array.prototype.slice.call(document.querySelectorAll(sel));
const slotEls = { spin: all('[data-slot="spin"]'), stone: all('[data-slot="stone"]'), herb: all('[data-slot="herb"]') };
const herbEls = all('[data-herb]');
const mainCans = all('canvas[data-ico="main"]');
all('canvas[data-ico]').forEach((c) => { const n = c.getAttribute('data-ico'); drawIcon(c, n === 'main' ? ICONS.sword : ICONS[n]); });

const ctx = el.canvas.getContext('2d');
let S = 3, VW = 17, VH = 11, plateY = 6;
const wcan = cv(16, 16), wctx = wcan.getContext('2d');
const lcan = cv(16, 16), lctx = lcan.getContext('2d');
const cam = { x: 0, y: 0 };
const oddDown = (n) => { n = Math.floor(n); return n % 2 ? n : n - 1; };

function resize() {
  const fr = el.frame, cs = getComputedStyle(fr);
  const padL = parseFloat(cs.paddingLeft), padR = parseFloat(cs.paddingRight);
  const chrome = padL + padR + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
  let cssW, cssH;
  if (full) {
    fr.style.width = '';
    const W = fr.clientWidth - padL - padR, H = fr.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    land = W > H * 1.15 && H < 560;
    fr.classList.toggle('land', land);
    S = !land && W >= 700 ? 3 : 2;
    const unit = TS * S;
    if (land) {
      VH = clamp(oddDown(H / unit), 7, 13);
      const tile = H / VH;
      VW = clamp(oddDown(W / tile), 9, 29);
      cssH = Math.round(H); cssW = Math.round(VW * tile);
    } else {
      VW = clamp(oddDown(W / unit), 7, S === 3 ? 17 : 13);
      const tile = W / VW, rest = el.topbar.offsetHeight + el.panel.offsetHeight + 176;
      VH = clamp(oddDown((H - rest) / tile), 5, 13);
      cssW = Math.round(W); cssH = Math.round(VH * tile);
    }
  } else {
    const avail = fr.parentElement.clientWidth - chrome;
    S = avail >= 624 ? 3 : 2;
    VW = clamp(oddDown(avail / (TS * S)), 7, S === 3 ? 17 : 19);
    VH = S === 3 ? 11 : (VW >= 15 ? 11 : 9);
    cssW = VW * TS * S; cssH = VH * TS * S;
    fr.style.width = (cssW + chrome) + 'px';
  }
  wcan.width = lcan.width = VW * TS; wcan.height = lcan.height = VH * TS;
  el.canvas.width = VW * TS * S; el.canvas.height = VH * TS * S;
  el.canvas.style.width = cssW + 'px'; el.canvas.style.height = cssH + 'px';
  plateY = full && land ? Math.round(el.topbar.offsetHeight * el.canvas.height / cssH) + 4 : 6;
  draw();
}

function log(text, cls) {
  const d = document.createElement('div');
  d.className = 'ln ' + (cls || '');
  d.textContent = text;
  el.log.appendChild(d);
  while (el.log.children.length > 40) el.log.removeChild(el.log.firstChild);
  el.log.scrollTop = el.log.scrollHeight;
}
const needExp = (lv) => Math.round(16 * Math.pow(lv, 1.7));
const eul = (w) => w + ((w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? '을' : '를');
function hud() {
  hudDirty = false;
  const need = needExp(p.lv), hp = Math.max(0, p.hp);
  el.lv.textContent = el.tlv.textContent = 'Lv.' + p.lv;
  el.hp.style.width = el.tbHp.style.width = (hp / p.mhp * 100) + '%';
  el.thp.textContent = el.tbThp.textContent = hp + '/' + p.mhp;
  el.mp.style.width = el.tbMp.style.width = (p.mp / p.mmp * 100) + '%';
  el.tmp.textContent = el.tbTmp.textContent = p.mp + '/' + p.mmp;
  el.xp.style.width = el.tbXp.style.width = (p.exp / need * 100) + '%';
  el.txp.textContent = p.exp + '/' + need;
  el.gold.textContent = el.tbGold.textContent = p.gold;
  herbEls.forEach((n) => { n.textContent = p.herbs; });
}
const SLOTS = {
  spin: { max: 2500, cd: () => p.cd1, ok: () => p.mp >= 6 },
  stone: { max: 1100, cd: () => p.cd2, ok: () => p.mp >= 3 },
  herb: { max: 1000, cd: () => p.cd3, ok: () => p.herbs > 0 }
};
function slotsUpdate() {
  for (const k in SLOTS) {
    const s = SLOTS[k], f = (s.cd() / s.max).toFixed(2), off = !s.ok();
    slotEls[k].forEach((b) => {
      if (b._cd !== f) { b._cd = f; b.style.setProperty('--cd', f); }
      if (b._off !== off) { b._off = off; b.classList.toggle('off', off); }
    });
  }
}
let mainMode = 'atk';
function mainIcon() {
  let mode = 'atk';
  if (dlg.open) mode = 'talk';
  else if (!p.dead && !p.moving) {
    const f = frontTile(), e = occ.get(K(f[0], f[1]));
    if ((e && e.kind === 'npc') || lookAt.has(K(f[0], f[1]))) mode = 'talk';
  }
  if (mode === mainMode) return;
  mainMode = mode;
  mainCans.forEach((c) => drawIcon(c, mode === 'talk' ? ICONS.talk : ICONS.sword));
}
function questText() {
  switch (Q.stage) {
    case 0: return '마루 영감과 이야기하기';
    case 1: return '들쥐 쫓기 ' + Q.rats + '/5 · 동쪽 들판';
    case 2: case 4: return '마루 영감에게 돌아가기';
    case 3: return '새끼 도깨비 혼내기 ' + Q.dok + '/3 · 다리 건너';
    default: return '맛보기 끝 · 자유롭게 둘러보기';
  }
}

/* ================= 대화 ================= */
const dlg = { open: false, lines: [], i: 0, shown: 0, acc: 0, done: null };
function say(who, lines, done) {
  dlg.open = true; dlg.lines = lines; dlg.i = 0; dlg.shown = 0; dlg.acc = 0; dlg.done = done || null;
  el.dname.textContent = who; el.dtext.textContent = ''; el.dialog.hidden = false;
  keys.attack = false;
  Snd.sfx('talk');
}
function advance() {
  const line = dlg.lines[dlg.i];
  if (dlg.shown < line.length) { dlg.shown = line.length; el.dtext.textContent = line; return; }
  dlg.i++;
  Snd.sfx('talk');
  if (dlg.i >= dlg.lines.length) { dlg.open = false; el.dialog.hidden = true; const d = dlg.done; dlg.done = null; if (d) d(); }
  else { dlg.shown = 0; dlg.acc = 0; el.dtext.textContent = ''; }
}
function talk(npc) {
  npc.dir = 'down';
  if (npc.id === 'elder') {
    if (Q.stage === 0) say(npc.name, [
      '허허, 정신이 드는가. 동짓날 새벽 나루터에 쓰러져 있던 걸 주모가 업어 왔다네.',
      '그날 밤 해무리가 깨지는 걸 온 고을이 보았지. 그 뒤로 짐승이고 도깨비고 죄다 탈이 났어.',
      '이름도 기억이 안 난다고? 그럼 당분간 길손이라 부르겠네.',
      '몸도 풀 겸 부탁 하나 하지. 동쪽 들판 들쥐들이 곳간을 털어 가니 다섯 마리만 쫓아 주게.'
    ], () => { Q.stage = 1; Snd.sfx('gong'); log('의뢰를 받았다 · 들쥐 다섯 마리 쫓기', 'sys'); });
    else if (Q.stage === 1) say(npc.name, ['곳간이 아직 조용하질 않구먼. 동쪽 들판의 들쥐를 마저 쫓아 주게.']);
    else if (Q.stage === 2) say(npc.name, [
      '손이 제법 맵구먼! 약조한 엽전일세. 약초도 좀 챙겨 가게.',
      '헌데 다리 건너 남쪽 풀밭에서 새끼 도깨비들이 씨름판을 벌여 길이 막혔어. 셋만 혼내 주겠나?'
    ], () => { Q.stage = 3; p.gold += 40; p.herbs += 2; gainExp(30); hudDirty = true; Snd.sfx('gong'); log('엽전 40닢과 약초 2뿌리를 받았다.', 'loot'); log('의뢰를 받았다 · 새끼 도깨비 셋 혼내기', 'sys'); });
    else if (Q.stage === 3) say(npc.name, ['도깨비는 다리 건너 남쪽에 있네. 놈들 방망이가 매우니 멀리서 돌팔매부터 날리게.']);
    else if (Q.stage === 4) say(npc.name, [
      '도깨비들이 줄행랑을 쳤다지? 자네, 보통 길손이 아니야.',
      '서낭당 어른께서 자네를 찾으시네. 깨진 해무리 조각 이야기를 들려주실 걸세.',
      '떠나기 전에 무쇠네 대장간에서 장비를 손봐 두게. 도깨비 방망이 조각이 모였으면 방망이도 하나 만들고.',
      '(맛보기는 여기까지입니다. 뒷이야기는 본편에서 이어집니다.)'
    ], () => { Q.stage = 5; p.gold += 100; gainExp(80); hudDirty = true; Snd.sfx('gong'); log('엽전 100닢을 받았다.', 'loot'); });
    else say(npc.name, ['밤길을 조심하게. 등불 가까이 있으면 도깨비불도 함부로 못 덤비네.']);
  } else if (npc.id === 'jumo') {
    const night = darkness(clock) > 0.5;
    say(npc.name, [night ? '밤엔 들판에 도깨비불이 돌아다녀. 푸르스름한 게 보이면 조심해.' : '어서 와. 국밥 한 그릇 말아 줄게. 뜨끈할 때 들어.'],
      () => { p.hp = p.mhp; p.mp = p.mmp; hudDirty = true; fx.push({ type: 'heal', e: p, t: 0, d: 600 }); Snd.sfx('heal'); log('국밥을 먹고 기운이 가득 찼다.', 'loot'); });
  } else if (npc.id === 'smith') {
    say(npc.name, ['어서 오게. 사든지, 만들든지, 벼리든지. 쇠는 두드릴수록 단단해지는 법이지.'], () => openWin('smith'));
  } else if (npc.id === 'child') {
    say(npc.name, [pick([
      '길손님, 솟대 위 오리가 어젯밤에 울었어. 진짜야!',
      '밤이 되면 등불 옆에 있어야 해. 도깨비불이 따라오거든.',
      '나도 크면 탈을 쓰고 지킴이를 찾으러 갈 거야.',
      '할아버지가 그러는데, 해무리는 원래 열두 조각이래.'
    ])]);
  }
}

/* ================= 전투 ================= */
function floatText(x, y, text, color, size) { floats.push({ x: x, y: y, text: String(text), color: color, size: size || 12, t: 0, d: 850 }); }
function burst(x, y, dx, dy, n, cols, speed) {
  const aim = Math.atan2(dy, dx), spread = dx || dy ? 1.7 : Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = aim + (rand() - 0.5) * spread, v = (0.04 + rand() * 0.07) * (speed || 1);
    parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.02, t: 0, d: 220 + rand() * 200, c: pick(cols), s: rand() < 0.4 ? 2 : 1 });
  }
}
function gainExp(n) {
  p.exp += n;
  floatText(p.fx * TS + 8, p.fy * TS - 12, '+' + n + ' 경험', '#f2c443');
  while (p.exp >= needExp(p.lv)) {
    p.exp -= needExp(p.lv); p.lv++;
    recalc(); p.hp = p.mhp; p.mp = p.mmp;
    fx.push({ type: 'levelup', e: p, t: 0, d: 1100 });
    floatText(p.fx * TS + 8, p.fy * TS - 24, '레벨 업!', '#fff3b0', 24);
    Snd.sfx('level');
    log('레벨이 올랐다! 이제 ' + p.lv + '레벨.', 'sys');
  }
  hudDirty = true;
}
function rollHit(mult) {
  const crit = rand() < p.critP;
  return [Math.max(1, Math.round(ri(p.atk[0], p.atk[1]) * mult * (crit ? 1.6 : 1))), crit];
}
function hitMob(m, dmg, dirv, crit) {
  m.hp -= dmg; m.flash = 140; m.aggro = true; m.kbx = dirv[0]; m.kby = dirv[1]; m.kbT = 130;
  p.lastHit = time;
  const cx = m.fx * TS + 8, cy = m.fy * TS + 14 - m.def.h / 2;
  floatText(cx, m.fy * TS - m.def.h + 10, crit ? dmg + '!' : dmg, crit ? '#ffd23f' : '#ffffff', 24);
  fx.push({ type: 'impact', x: cx, y: cy, t: 0, d: 190, big: crit });
  burst(cx, cy, dirv[0], dirv[1], crit ? 10 : 6, ['#ffffff', '#fff1a8', '#ffb347'], crit ? 1.3 : 1);
  hitStop = Math.max(hitStop, crit ? 85 : 45); shake = Math.max(shake, crit ? 150 : 90); shakeAmp = crit ? 4 : 2;
  Snd.sfx(crit ? 'crit' : 'hit');
  if (m.hp <= 0) killMob(m, true);
}
function killMob(m, byPlayer) {
  occ.delete(K(m.x, m.y));
  const i = mobs.indexOf(m); if (i >= 0) mobs.splice(i, 1);
  m.sp.mob = null; m.sp.timer = 9000 + rand() * 6000;
  const cx = m.fx * TS + 8, cy = m.fy * TS + 8;
  fx.push({ type: 'puff', x: cx, y: cy - 2, t: 0, d: 340 });
  burst(cx, cy - 2, 0, 0, 12, m.def.col, 1.1);
  if (!byPlayer) return;
  Snd.sfx('kill');
  const def = m.def;
  items.push({ x: m.x, y: m.y, type: 'coin', amt: ri(def.gold[0], def.gold[1]), t: 0 });
  if (rand() < def.herb) dropNear(m, { type: 'herb', amt: 1 });
  if (def.loot.mat && rand() < def.loot.mat[1]) dropNear(m, { type: 'mat', mat: def.loot.mat[0], amt: 1 });
  def.loot.gear.forEach((q) => { if (rand() < q[1]) { dropNear(m, { type: 'gear', gear: makeGear(q[0], true) }); Snd.sfx('drop'); } });
  log(eul(def.name) + ' 물리쳤다.', '');
  gainExp(def.exp);
  if (m.type === 'rat' && Q.stage === 1) { Q.rats++; if (Q.rats >= 5) { Q.stage = 2; log('들쥐를 다 쫓았다. 마루 영감에게 돌아가자.', 'sys'); } }
  if (m.type === 'dok' && Q.stage === 3) { Q.dok++; if (Q.dok >= 3) { Q.stage = 4; log('도깨비들이 달아났다. 마루 영감에게 돌아가자.', 'sys'); } }
}
function frontTile() { const d = DIRS[p.dir]; return [p.x + d[0], p.y + d[1]]; }
function tryAttack() {
  if (p.atkCd > 0 || p.moving || p.dead) return;
  p.atkCd = p.atkCdMs; p.atkT = 190; p.atkDir = p.dir;
  const f = frontTile();
  const wp = ITEMS[inv.eq.w.base];
  fx.push({ type: 'slash', e: p, dir: p.dir, t: 0, d: 220, trail: wp.trail, blade: wp.blade });
  Snd.sfx('swing');
  const m = occ.get(K(f[0], f[1]));
  if (m && m.kind === 'mob') { const h = rollHit(1); hitMob(m, h[0], DIRS[p.dir], h[1]); }
}
function skillSpin() {
  if (p.dead || busy() || p.cd1 > 0) return;
  if (p.mp < 6) { log('기력이 모자라다.', 'warn'); Snd.sfx('no'); return; }
  p.mp -= 6; p.cd1 = 2500; hudDirty = true;
  fx.push({ type: 'spin', e: p, t: 0, d: 400, trail: ITEMS[inv.eq.w.base].trail });
  shake = Math.max(shake, 120); shakeAmp = 2; Snd.sfx('spin');
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const m = occ.get(K(p.x + dx, p.y + dy));
    if (m && m.kind === 'mob') { const h = rollHit(1.5); hitMob(m, h[0], [dx, dy], h[1]); n++; }
  }
  if (!n) log('돌개베기가 허공을 갈랐다.', '');
}
function skillStone() {
  if (p.dead || busy() || p.cd2 > 0) return;
  if (p.mp < 3) { log('기력이 모자라다.', 'warn'); Snd.sfx('no'); return; }
  p.mp -= 3; p.cd2 = 1100; p.atkT = 150; p.atkDir = p.dir; hudDirty = true;
  const d = DIRS[p.dir];
  shots.push({ x: p.fx * TS + 8 + d[0] * 6, y: p.fy * TS + 4 + d[1] * 6, dx: d[0], dy: d[1], left: 5.3 * TS, tx: p.x, ty: p.y });
  Snd.sfx('toss');
}
function useHerb(auto) {
  if (p.dead || p.cd3 > 0 || (!auto && busy())) return;
  if (p.herbs <= 0) { if (!auto) { log('약초가 없다.', 'warn'); Snd.sfx('no'); } return; }
  if (p.hp >= p.mhp) { if (!auto) log('지금은 멀쩡하다.', ''); return; }
  p.herbs--; p.cd3 = 1000;
  const heal = Math.min(30, p.mhp - p.hp); p.hp += heal; hudDirty = true;
  fx.push({ type: 'heal', e: p, t: 0, d: 600 });
  floatText(p.fx * TS + 8, p.fy * TS - 12, '+' + heal, '#8fe28a', 24);
  Snd.sfx('heal');
  if (auto) log('위태로워 약초를 급히 씹었다. 남은 약초 ' + p.herbs + '뿌리.', 'loot');
}
function mobAttack(m) {
  m.atkT = 180; m.atkDir = m.x < p.x ? 'right' : m.x > p.x ? 'left' : m.y < p.y ? 'down' : 'up';
  const dmg = Math.max(1, ri(m.def.atk[0], m.def.atk[1]) - p.def), d = DIRS[m.atkDir];
  p.hp -= dmg; p.flash = 140; p.lastHit = time; shake = 160; shakeAmp = 3; hudDirty = true;
  floatText(p.fx * TS + 8, p.fy * TS - 14, '-' + dmg, '#ff7a6b', 24);
  burst(p.fx * TS + 8, p.fy * TS + 4, d[0], d[1], 5, ['#ff8f80', '#ffffff', '#d8503f'], 1);
  Snd.sfx('hurt');
  if (p.hp <= 0) {
    p.hp = 0; p.dead = true; p.deadT = 0;
    mobs.forEach((x) => { x.aggro = false; });
    Snd.sfx('die');
    log('눈앞이 캄캄해진다…', 'warn');
  }
}
function interact() {
  if (dlg.open) { advance(); return true; }
  if (p.dead || p.moving) return false;
  const f = frontTile(), e = occ.get(K(f[0], f[1]));
  if (e && e.kind === 'npc') { talk(e); return true; }
  const look = lookAt.get(K(f[0], f[1]));
  if (look) {
    say(look[0], look[1], look[2] === 'pray' ? () => { if (p.mp < p.mmp) { p.mp = p.mmp; hudDirty = true; Snd.sfx('heal'); log('기력이 차올랐다.', 'loot'); } } : null);
    return true;
  }
  return false;
}

/* ================= 갱신 ================= */
function currentDir() { return keys.dirs.length ? keys.dirs[keys.dirs.length - 1] : null; }
function onArrive() {
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.x === p.x && it.y === p.y) {
      items.splice(i, 1);
      if (it.type === 'coin') { p.gold += it.amt; Snd.sfx('coin'); log('엽전 ' + it.amt + '닢을 주웠다.', 'loot'); }
      else if (it.type === 'herb') { p.herbs += it.amt; Snd.sfx('herb'); log('약초를 주웠다.', 'loot'); }
      else if (it.type === 'mat') { inv.mats[it.mat] += it.amt; Snd.sfx('herb'); log(MATS[it.mat] + ' 하나를 주웠다. 이제 ' + inv.mats[it.mat] + '개.', 'loot'); }
      else getGear(it.gear, '주웠다');
      hudDirty = true;
    }
  }
}
function updatePlayer(dt) {
  p.atkCd -= dt; p.cd1 = Math.max(0, p.cd1 - dt); p.cd2 = Math.max(0, p.cd2 - dt); p.cd3 = Math.max(0, p.cd3 - dt);
  p.atkT = Math.max(0, p.atkT - dt); p.flash = Math.max(0, p.flash - dt);
  if (p.dead) {
    p.deadT += dt;
    if (p.deadT > 2200) {
      p.dead = false; place(p, 17, 10); p.dir = 'down'; p.hp = p.mhp; p.mp = p.mmp; hudDirty = true;
      log('정신을 차려 보니 주막 앞이다. 주모가 업어 온 모양이다.', 'sys');
    }
    return;
  }
  if (tickMove(p, dt)) onArrive();
  if (!p.moving && !busy()) {
    const d = tapDir || currentDir();
    tapDir = null;
    if (d) startMove(p, d, MOVE_MS);
  }
  if (keys.attack && !busy()) tryAttack();
  if (p.hp > 0 && p.hp <= p.mhp * 0.34 && p.herbs > 0 && p.cd3 <= 0) useHerb(true);
}
function stepToward(m, tx, ty) {
  const dx = tx - m.x, dy = ty - m.y;
  const hor = dx > 0 ? 'right' : 'left', ver = dy > 0 ? 'down' : 'up';
  const order = Math.abs(dx) >= Math.abs(dy) ? [hor, ver] : [ver, hor];
  for (const d of order) {
    const v = DIRS[d], nx = m.x + v[0], ny = m.y + v[1];
    if ((d === hor && dx === 0) || (d === ver && dy === 0)) continue;
    if (inSafe(nx, ny)) continue;
    if (startMove(m, d, m.def.speed)) return true;
  }
  return false;
}
function updateMob(m, dt) {
  m.flash = Math.max(0, m.flash - dt); m.cd -= dt; m.think -= dt; m.atkT = Math.max(0, m.atkT - dt); m.kbT = Math.max(0, (m.kbT || 0) - dt);
  tickMove(m, dt);
  if (m.moving) return;
  const dist = Math.abs(m.x - p.x) + Math.abs(m.y - p.y), safe = inSafe(p.x, p.y);
  if (!m.aggro && m.def.sight && !p.dead && !safe && dist <= m.def.sight) m.aggro = true;
  if (m.aggro && (p.dead || dist > 10 || (safe && dist > 1))) m.aggro = false;
  if (m.aggro) {
    if (dist === 1) {
      if (p.x !== m.x) m.face = p.x > m.x ? 1 : -1;
      if (m.cd <= 0 && !p.moving) { m.cd = m.def.atkCd; mobAttack(m); }
      else if (m.cd <= 0) { m.cd = 200; }
      return;
    }
    if (m.think <= 0) { m.think = 80; stepToward(m, p.x, p.y); }
    return;
  }
  if (m.think <= 0) {
    m.think = 700 + rand() * 1900;
    if (rand() < 0.7) {
      const d = pick(DIR_NAMES), v = DIRS[d], nx = m.x + v[0], ny = m.y + v[1], z = m.zone;
      if (nx >= z[0] && nx <= z[2] && ny >= z[1] && ny <= z[3] && !inSafe(nx, ny)) startMove(m, d, m.def.speed * 1.5);
    }
  }
}
function updateNpc(n, dt) {
  tickMove(n, dt);
  if (!n.home || n.moving || busy()) return;
  n.think -= dt;
  if (n.think <= 0) {
    n.think = 1200 + rand() * 2600;
    const d = pick(DIR_NAMES), v = DIRS[d], nx = n.x + v[0], ny = n.y + v[1];
    if (Math.abs(nx - n.home[0]) <= 2 && Math.abs(ny - n.home[1]) <= 2) startMove(n, d, 380);
  }
}
function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i], step = dt * 0.2;
    s.x += s.dx * step; s.y += s.dy * step; s.left -= step;
    const tx = Math.floor(s.x / TS), ty = Math.floor((s.y + 4) / TS);
    let gone = s.left <= 0;
    if (tx !== s.tx || ty !== s.ty) {
      s.tx = tx; s.ty = ty;
      const out = tx < 0 || ty < 0 || tx >= MW || ty >= MH, m = out ? null : occ.get(K(tx, ty));
      if (m && m.kind === 'mob') { const h = rollHit(0.9); hitMob(m, h[0], [s.dx, s.dy], h[1]); gone = true; }
      else if (out || m || (solid[K(tx, ty)] && MAP[ty][tx] !== '~')) { gone = true; fx.push({ type: 'puff', x: s.x, y: s.y, t: 0, d: 220 }); Snd.sfx('thud'); }
    }
    if (gone) shots.splice(i, 1);
  }
}
function timeLabels() {
  const n = darkness(clock) > 0.5;
  el.timeBtn.textContent = n ? '아침으로 넘기기' : '밤으로 넘기기';
  el.tbTime.textContent = n ? '낮' : '밤';
}
let regenT = 0, nightSaid = false, isNight = null;
function update(dt) {
  time += dt;
  clock = (clock + dt * HOUR_PER_MS) % 24;
  const dark = darkness(clock);
  if ((dark > 0.5) !== isNight) { isNight = dark > 0.5; Snd.setMood(isNight ? 'night' : 'day'); timeLabels(); }
  if (dlg.open) {
    const line = dlg.lines[dlg.i];
    if (dlg.shown < line.length) { dlg.acc += dt; while (dlg.acc > 26 && dlg.shown < line.length) { dlg.acc -= 26; dlg.shown++; } el.dtext.textContent = line.slice(0, dlg.shown); }
  }
  updatePlayer(dt);
  npcs.forEach((n) => updateNpc(n, dt));
  if (!busy()) { for (let i = mobs.length - 1; i >= 0; i--) updateMob(mobs[i], dt); updateShots(dt); }
  for (const sp of spawns) {
    const night = MOBS[sp.type].night;
    if (sp.mob) { if (night && dark < 0.25) { killMob(sp.mob, false); sp.timer = 0; } continue; }
    if (night && dark < 0.6) continue;
    sp.timer -= dt;
    if (sp.timer <= 0) { if (!spawnMob(sp, false)) sp.timer = 1500; }
  }
  if (dark > 0.6 && !nightSaid) { nightSaid = true; log('밤이 깊었다. 들판에 푸른 불빛이 떠다닌다.', 'sys'); }
  if (dark < 0.1 && nightSaid) { nightSaid = false; log('닭이 울자 도깨비불이 스러졌다.', 'sys'); }
  regenT += dt;
  if (regenT > 1600) {
    regenT = 0;
    if (!p.dead) {
      if (p.mp < p.mmp) { p.mp++; hudDirty = true; }
      if (p.hp < p.mhp && time - p.lastHit > 4500) { p.hp = Math.min(p.mhp, p.hp + 2); hudDirty = true; }
    }
  }
  for (let i = fx.length - 1; i >= 0; i--) { fx[i].t += dt; if (fx[i].t >= fx[i].d) fx.splice(i, 1); }
  for (let i = floats.length - 1; i >= 0; i--) { floats[i].t += dt; if (floats[i].t >= floats[i].d) floats.splice(i, 1); }
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i];
    q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 0.00025 * dt;
    if (q.t >= q.d) parts.splice(i, 1);
  }
  items.forEach((it) => { it.t += dt; });
  shake = Math.max(0, shake - dt);
  if (hudDirty) hud();
  slotsUpdate(); mainIcon();
}

/* ================= 그리기 ================= */
function lunge(e) {
  if (e.atkT <= 0) return [0, 0];
  const d = DIRS[e.atkDir], k = e.atkT > 90 ? 4 : 1;
  return [d[0] * k, d[1] * k];
}
function playerSprite() {
  const set = SPR.player[p.dir];
  if (!p.moving || p.mt / p.md >= 0.5) return set.stand;
  return p.step % 2 === 0 ? set.a : set.b;
}
function drawEntity(e) {
  let spr, oy = -2, ox = 0, flip = false;
  if (e.kind === 'player') spr = playerSprite();
  else if (e.kind === 'npc') { spr = e.spr; if (e.moving && e.mt / e.md < 0.5) oy -= 1; }
  else {
    spr = e.def.spr; flip = e.face < 0;
    if (e.def.float) oy = -5 + Math.round(Math.sin((time + e.seed * 40) / 260) * 2);
    else if (e.moving) oy -= Math.round(Math.abs(Math.sin(e.mt / e.md * Math.PI)) * 3);
    else if (Math.floor((time + e.seed * 50) / 420) % 2) oy += 1;
    if (e.kbT > 0) { const k = e.kbT / 130; ox += Math.round(e.kbx * 4 * k); oy += Math.round(e.kby * 4 * k); }
  }
  const l = lunge(e); ox += l[0]; oy += l[1];
  const bx = Math.round(e.fx * TS - cam.x), by = Math.round(e.fy * TS - cam.y);
  if (e.kind === 'player' && e.dead) {
    wctx.save(); wctx.globalAlpha = Math.max(0.25, 1 - e.deadT / 1500);
    wctx.translate(bx + 8, by + 12); wctx.rotate(Math.PI / 2 * Math.min(1, e.deadT / 300));
    wctx.drawImage(spr, -8, -spr.height + 6); wctx.restore();
    return;
  }
  wctx.drawImage(SPR.shadow, bx + 2, by + 11);
  const x = bx + ox + Math.round((TS - spr.width) / 2), y = by + TS - spr.height + oy;
  const img = e.flash > 0 ? flashOf(spr, e.kind === 'player' ? '#ff8f80' : '#ffffff') : spr;
  if (flip) { wctx.save(); wctx.translate(x + spr.width, y); wctx.scale(-1, 1); wctx.drawImage(img, 0, 0); wctx.restore(); }
  else wctx.drawImage(img, x, y);
  if (e.kind === 'player' && e.atkT <= 0) {          // 쉬고 있을 때는 든 무기가 보인다
    const h = ITEMS[inv.eq.w.base].hand;
    wctx.drawImage(e.flash > 0 ? flashOf(h, '#ff8f80') : h, x + { down: -3, up: 11, right: 10, left: -1 }[e.dir], y + 8);
  }
}
function label(str, cx, y, color, size) {
  size = size || 12;
  ctx.font = size + 'px Galmuri11, monospace';
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  const w = Math.ceil(ctx.measureText(str).width), x = Math.round(cx - w / 2), o = size >= 24 ? 2 : 1;
  y = Math.round(y);
  ctx.fillStyle = '#14101e';
  ctx.fillText(str, x - o, y); ctx.fillText(str, x + o, y); ctx.fillText(str, x, y - o); ctx.fillText(str, x, y + o);
  if (o === 2) { ctx.fillText(str, x - o, y - o); ctx.fillText(str, x + o, y - o); ctx.fillText(str, x - o, y + o); ctx.fillText(str, x + o, y + o); }
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function drawFx(f) {
  const k = f.t / f.d;
  if (f.type === 'got') {
    const x = Math.round(f.e.fx * TS - cam.x), y = Math.round(f.e.fy * TS - cam.y - 28 - Math.min(1, k * 5) * 6);
    if (k > 0.8) wctx.globalAlpha = (1 - k) / 0.2;
    wctx.drawImage(f.ico, x, y); wctx.globalAlpha = 1;
    return;
  }
  if (f.type === 'slash') {
    const d = DIRS[f.dir], ph = Math.min(3, Math.floor(k * 4));
    const cx = Math.round(f.e.fx * TS + 8 - cam.x), cy = Math.round(f.e.fy * TS + 5 - cam.y);
    if (ph === 3) wctx.globalAlpha = 0.7;
    wctx.drawImage(SPR.slash[f.trail][f.dir][ph], cx - 23 + d[0] * 5, cy - 23 + d[1] * 5);
    wctx.globalAlpha = 1;
    if (k < 0.7) {          // 휘두르는 칼날
      const an = BASE_ANG[f.dir] - SLASH_SPAN + SLASH_SPAN * 2 * Math.min(1, k / 0.55), ca = Math.cos(an), sa = Math.sin(an);
      for (let i = 4; i <= 15; i++) {          // 방망이: 손잡이는 가늘고 머리는 굵다
        const w = i > 9 ? 3 : i > 6 ? 2 : 1;
        wctx.fillStyle = i > 13 ? f.blade[2] : i > 6 ? f.blade[1] : f.blade[0];
        wctx.fillRect(Math.round(cx + d[0] * 2 + ca * i) - (w >> 1), Math.round(cy + d[1] * 2 + sa * i) - (w >> 1), w, w);
      }
    }
  } else if (f.type === 'spin') {
    const cx = Math.round(f.e.fx * TS + 8 - cam.x), cy = Math.round(f.e.fy * TS + 5 - cam.y);
    ['right', 'down', 'left', 'up'].forEach((dn, i) => {
      const kk = (k - i * 0.15) / 0.55;
      if (kk < 0 || kk >= 1) return;
      const d = DIRS[dn];
      wctx.drawImage(SPR.slash[f.trail][dn][Math.min(3, Math.floor(kk * 4))], cx - 23 + d[0] * 6, cy - 23 + d[1] * 6);
    });
    const rr = 12 + k * 16;
    for (let a = 0; a < 48; a++) {
      if (a % 6 === 5) continue;
      const an = a / 48 * Math.PI * 2 + k * 5;
      wctx.fillStyle = a % 4 === 0 ? '#ffffff' : (a % 2 ? '#a9d6f4' : '#dff1fc');
      wctx.fillRect(Math.round(cx + Math.cos(an) * rr), Math.round(cy + 2 + Math.sin(an) * rr * 0.72), 2, k < 0.6 ? 2 : 1);
    }
  } else if (f.type === 'impact') {
    const x = Math.round(f.x - cam.x), y = Math.round(f.y - cam.y);
    const L = Math.round((f.big ? 6 : 4) + k * (f.big ? 9 : 6)), w = k < 0.5 ? 3 : 1, D = Math.round(L * 0.62);
    wctx.fillStyle = '#ffb347';
    for (let i = 2; i <= D; i++) { wctx.fillRect(x - i, y - i, 1, 1); wctx.fillRect(x + i, y - i, 1, 1); wctx.fillRect(x - i, y + i, 1, 1); wctx.fillRect(x + i, y + i, 1, 1); }
    wctx.fillStyle = k < 0.4 ? '#ffffff' : '#fff1a8';
    wctx.fillRect(x - L, y - (w >> 1), L * 2 + 1, w); wctx.fillRect(x - (w >> 1), y - L, w, L * 2 + 1);
    if (k < 0.5) { wctx.fillStyle = '#ffffff'; wctx.fillRect(x - 2, y - 2, 5, 5); }
  } else if (f.type === 'puff') {
    wctx.fillStyle = k < 0.5 ? '#ffffff' : '#cfd6e2';
    const q = Math.round(2 + k * 9), x = Math.round(f.x - cam.x), y = Math.round(f.y - cam.y), s = k < 0.6 ? 3 : 2;
    [[-q, -q / 2], [q, -q / 2], [-q / 2, q / 2], [q / 2, q / 2], [0, -q], [0, 0]].forEach((v) => wctx.fillRect(Math.round(x + v[0]), Math.round(y + v[1]), s, s));
  } else if (f.type === 'heal' || f.type === 'levelup') {
    const cx = f.e.fx * TS + 8 - cam.x, cy = f.e.fy * TS + 10 - cam.y;
    wctx.fillStyle = f.type === 'heal' ? '#8fe28a' : '#ffe27a';
    for (let i = 0; i < 6; i++) {
      const an = i / 6 * Math.PI * 2 + k * 4, rr = f.type === 'heal' ? 9 : 8 + k * 8;
      const x = Math.round(cx + Math.cos(an) * rr), y = Math.round(cy - k * 16 + Math.sin(an) * 3 - (i % 2) * 5);
      wctx.fillRect(x, y - 1, 1, 3); wctx.fillRect(x - 1, y, 3, 1);
    }
  }
}
function draw() {
  const vwp = VW * TS, vhp = VH * TS;
  cam.x = Math.round(clamp(p.fx * TS + 8 - vwp / 2, 0, MW * TS - vwp));
  cam.y = Math.round(clamp(p.fy * TS + 8 - vhp / 2, 0, MH * TS - vhp));
  const dark = darkness(clock), dusk = duskiness(clock);
  if (shake > 0) {
    cam.x = clamp(cam.x + Math.round((rand() - 0.5) * 2 * shakeAmp), 0, MW * TS - vwp);
    cam.y = clamp(cam.y + Math.round((rand() - 0.5) * 2 * shakeAmp), 0, MH * TS - vhp);
  }

  wctx.drawImage(ground[Math.floor(time / 520) % 2], -cam.x, -cam.y);
  for (const it of items) {
    const bob = Math.round(Math.sin(it.t / 220) * 1.2), ix = it.x * TS - cam.x, iy = it.y * TS - cam.y;
    let spr = SPR.coin;
    if (it.type === 'herb') spr = SPR.herb;
    else if (it.type === 'mat') spr = LOOT[it.mat];
    else if (it.type === 'gear') spr = ITEMS[it.gear.base].ico;
    wctx.drawImage(SPR.shadow, ix + 2, iy + 11);
    wctx.drawImage(spr, ix + 8 - (spr.width >> 1), iy + 12 - spr.height + bob);
  }
  const list = [];
  for (const o of objects) {
    if (o.px + o.spr.width < cam.x || o.px > cam.x + vwp || o.py + o.spr.height < cam.y || o.py > cam.y + vhp) continue;
    list.push({ y: o.sortY, o: o });
  }
  const ents = [p].concat(npcs, mobs);
  for (const e of ents) {
    if (e.fx * TS < cam.x - 24 || e.fx * TS > cam.x + vwp + 8 || e.fy * TS < cam.y - 24 || e.fy * TS > cam.y + vhp + 28) continue;
    list.push({ y: (Math.max(e.fy, e.y) + 1) * TS - 1, e: e });
  }
  list.sort((a, b) => a.y - b.y);
  for (const d of list) {
    if (d.o) wctx.drawImage(d.o.lit && dark > 0.35 ? d.o.lit : d.o.spr, d.o.px - cam.x, d.o.py - cam.y);
    else drawEntity(d.e);
  }
  for (const it of items) {          // 떨어진 장비는 등급 빛깔의 빛기둥과 반짝이로 알린다
    if (it.type !== 'gear') continue;
    const rgb = GRADES[ITEMS[it.gear.base].g].rgb, fl = 0.8 + Math.sin(it.t / 160) * 0.2, ix = it.x * TS - cam.x, iy = it.y * TS - cam.y;
    for (let i = 0; i < 8; i++) {
      const a = (0.62 - i * 0.07) * fl;
      wctx.fillStyle = 'rgba(' + rgb + ',' + a.toFixed(3) + ')'; wctx.fillRect(ix + 5, iy - 4 - i * 6, 6, 6);
      wctx.fillStyle = 'rgba(255,255,255,' + (a * 0.9).toFixed(3) + ')'; wctx.fillRect(ix + 7, iy - 4 - i * 6, 2, 6);
    }
    for (let k = 0; k < 3; k++) {
      const sx = ix + 8 + Math.round(Math.cos(it.t / 300 + k * 2.1) * 7), sy = iy - 4 - Math.round((it.t / 40 + k * 14) % 38);
      wctx.fillStyle = 'rgb(' + rgb + ')'; wctx.fillRect(sx - 1, sy, 3, 1); wctx.fillRect(sx, sy - 1, 1, 3);
      wctx.fillStyle = '#ffffff'; wctx.fillRect(sx, sy, 1, 1);
    }
  }
  for (const s of shots) {
    const x = Math.round(s.x - cam.x), y = Math.round(s.y - cam.y);
    wctx.fillStyle = 'rgba(255,255,255,.55)'; wctx.fillRect(x - s.dx * 5 - 1, y - s.dy * 5 - 1, 2, 2); wctx.fillRect(x - s.dx * 9, y - s.dy * 9, 1, 1);
    wctx.fillStyle = '#33343f'; wctx.fillRect(x - 2, y - 2, 5, 5);
    wctx.fillStyle = '#9aa0a8'; wctx.fillRect(x - 1, y - 1, 3, 3);
    wctx.fillStyle = '#e4e8ec'; wctx.fillRect(x - 1, y - 1, 2, 1);
  }
  for (const f of fx) drawFx(f);
  for (const q of parts) { wctx.fillStyle = q.c; wctx.fillRect(Math.round(q.x - cam.x), Math.round(q.y - cam.y), q.s, q.s); }

  if (dusk > 0.01) { wctx.fillStyle = 'rgba(255,128,48,' + (0.2 * dusk).toFixed(3) + ')'; wctx.fillRect(0, 0, vwp, vhp); }
  if (dark > 0.01) {
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, vwp, vhp);
    lctx.fillStyle = 'rgba(10,14,52,' + (0.74 * dark).toFixed(3) + ')';
    lctx.fillRect(0, 0, vwp, vhp);
    lctx.globalCompositeOperation = 'destination-out';
    const ls = lights.slice();
    ls.push({ x: p.fx * TS + 8, y: p.fy * TS + 2, r: p.light });
    for (const m of mobs) if (m.def.float) ls.push({ x: m.fx * TS + 8, y: m.fy * TS, r: 24, glow: '120,190,255' });
    for (const it of items) if (it.type === 'gear') ls.push({ x: it.x * TS + 8, y: it.y * TS - 4, r: 26, glow: GRADES[ITEMS[it.gear.base].g].rgb });
    const flick = 1 + Math.sin(time / 130) * 0.03;
    for (const L of ls) {
      const x = L.x - cam.x, y = L.y - cam.y, rr = L.r * flick;
      if (x < -rr || y < -rr || x > vwp + rr || y > vhp + rr) continue;
      const g = lctx.createRadialGradient(x, y, 2, x, y, rr);
      g.addColorStop(0, 'rgba(0,0,0,0.95)'); g.addColorStop(0.55, 'rgba(0,0,0,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g; lctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    wctx.drawImage(lcan, 0, 0);
    wctx.globalCompositeOperation = 'lighter';
    for (const L of ls) {
      if (!L.glow) continue;
      const x = L.x - cam.x, y = L.y - cam.y, rr = L.r * 0.8;
      if (x < -rr || y < -rr || x > vwp + rr || y > vhp + rr) continue;
      const g = wctx.createRadialGradient(x, y, 1, x, y, rr);
      g.addColorStop(0, 'rgba(' + L.glow + ',' + (0.3 * dark).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + L.glow + ',0)');
      wctx.fillStyle = g; wctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    wctx.globalCompositeOperation = 'source-over';
  }
  if (p.dead) { wctx.fillStyle = 'rgba(8,6,18,' + Math.min(0.8, p.deadT / 1600).toFixed(3) + ')'; wctx.fillRect(0, 0, vwp, vhp); }

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(wcan, 0, 0, vwp * S, vhp * S);
  if (!fontReady) return;

  /* 이름표와 체력 막대 */
  for (const n of npcs) {
    const x = (n.fx * TS + 8 - cam.x) * S, y = (n.fy * TS - 12 - cam.y) * S;
    label(n.name, x, y, '#ffe9a0');
    if (n.id === 'elder' && (Q.stage === 0 || Q.stage === 2 || Q.stage === 4)) {
      label(Q.stage === 0 ? '!' : '?', x, y - 14 - Math.round(Math.abs(Math.sin(time / 300)) * 4), '#f2c443', 24);
    }
  }
  for (const m of mobs) {
    if (!m.aggro && m.hp >= m.mhp) continue;
    const x = (m.fx * TS + 8 - cam.x) * S, y = (m.fy * TS + TS - m.def.h - 6 - cam.y) * S;
    label(m.name, x, y - 6, '#ffffff');
    const bw = 14 * S;
    ctx.fillStyle = '#14101e'; ctx.fillRect(Math.round(x - bw / 2) - 1, y - 3, bw + 2, 5);
    ctx.fillStyle = '#e0503f'; ctx.fillRect(Math.round(x - bw / 2), y - 2, Math.max(0, Math.round(bw * m.hp / m.mhp)), 3);
  }
  for (const f of floats) {
    const k = f.t / f.d, x = (f.x - cam.x) * S, y = (f.y - cam.y) * S - (1 - Math.pow(1 - k, 3)) * 16 * S;
    ctx.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
    label(f.text, x, y, f.color, f.size);
    ctx.globalAlpha = 1;
  }
  /* 시각과 의뢰 */
  const idx = Math.floor(((clock + 1) % 24) / 2);
  const tstr = HANJA[idx] + ' ' + SIJIN[idx] + '시 · ' + ANIMALS[idx] + '의 시간';
  ctx.font = '12px Galmuri11, monospace';
  const qstr = questText();
  const bw = Math.max(ctx.measureText(tstr).width, ctx.measureText(qstr).width) + 30;
  const py = plateY;
  ctx.fillStyle = 'rgba(20,16,30,.72)'; ctx.fillRect(6, py, Math.ceil(bw), 38);
  ctx.fillStyle = '#c8a24a'; ctx.fillRect(6, py, Math.ceil(bw), 1); ctx.fillRect(6, py + 37, Math.ceil(bw), 1);
  ctx.fillStyle = dark > 0.5 ? '#cfe0ff' : '#f2c443';
  ctx.fillRect(14, py + 7, 8, 8); ctx.fillStyle = 'rgba(20,16,30,.72)';
  if (dark > 0.5) ctx.fillRect(17, py + 7, 5, 5); else { ctx.fillRect(14, py + 7, 2, 2); ctx.fillRect(20, py + 7, 2, 2); ctx.fillRect(14, py + 13, 2, 2); ctx.fillRect(20, py + 13, 2, 2); }
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f1e9d2'; ctx.fillText(tstr, 28, py + 16);
  ctx.fillStyle = '#ffe9a0'; ctx.fillText('◆ ' + qstr, 13, py + 32);
}

/* ================= 루프와 입력 ================= */
let last = 0, raf = 0;
function loop(ts) {
  raf = requestAnimationFrame(loop);
  const dt = Math.min(50, ts - last || 16); last = ts;
  if (!paused) {
    if (hitStop > 0) hitStop -= dt; else update(dt);   // 맞는 순간 아주 잠깐 멈춰 묵직하게
    Snd.tick();
  }
  draw();
}
function setPaused(v) {
  paused = v;
  el.start.hidden = !v;
  if (v) { keys.dirs.length = 0; keys.attack = false; tapDir = null; stickDrop(); Snd.suspend(); }
  else Snd.resume();
  if (started) el.start.querySelector('span').textContent = '멈춤 · 눌러서 계속';
}
function enterFull() {
  if (full) return;
  el.frame.parentElement.style.minHeight = el.frame.offsetHeight + 'px';
  full = true;
  el.frame.classList.add('full'); document.documentElement.classList.add('hmr-lock');
  resize();
}
function exitFull() {
  if (!full) return;
  full = false; land = false;
  el.frame.classList.remove('full', 'land'); document.documentElement.classList.remove('hmr-lock');
  el.frame.parentElement.style.minHeight = '';
  if (started) setPaused(true);
  resize();
}
function begin() {
  if (TOUCH) enterFull();
  if (!started) {
    started = true; last = performance.now(); raf = requestAnimationFrame(loop);
    log(TOUCH ? '왼쪽 아래를 밀어 걷고, 큰 버튼으로 말을 걸거나 공격합니다.' : '방향키로 걷고, Space로 말을 걸거나 공격합니다.', 'sys');
  }
  el.view.focus({ preventScroll: true });
  setPaused(false);
}
function press(k, key) {
  if (paused) return;
  if (k === 'bag') { if (win.open) closeWin(); else openWin('bag'); return; }
  if (k === 'esc') { closeWin(); return; }
  if (win.open) { if (key) { if (k === 'up' || k === 'down') winMove(k); else if (k === 'a') winAct(); } return; }   // 터치에서는 줄을 직접 누른다
  if (DIRS[k]) { if (keys.dirs.indexOf(k) < 0) keys.dirs.push(k); tapDir = k; }
  else if (k === 'a') { if (!interact()) { keys.attack = true; tryAttack(); } }
  else if (k === '1') skillSpin();
  else if (k === '2') skillStone();
  else if (k === '3') useHerb(false);
}
function release(k) {
  if (DIRS[k]) { const i = keys.dirs.indexOf(k); if (i >= 0) keys.dirs.splice(i, 1); }
  else if (k === 'a') keys.attack = false;
}
const KEYMAP = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', ' ': 'a', Spacebar: 'a', Enter: 'a', '1': '1', '2': '2', '3': '3', i: 'bag', I: 'bag', 'ㅑ': 'bag', Escape: 'esc' };
el.view.addEventListener('keydown', (ev) => {
  const k = KEYMAP[ev.key];
  if (!k) return;
  ev.preventDefault();
  if (paused) { if (k === 'a') begin(); return; }
  if (!ev.repeat) press(k, true);
});
el.view.addEventListener('keyup', (ev) => { const k = KEYMAP[ev.key]; if (k) { ev.preventDefault(); release(k); } });
el.frame.addEventListener('focusout', (ev) => { if (started && !full && !el.frame.contains(ev.relatedTarget)) setPaused(true); });
el.start.addEventListener('click', begin);
el.dialog.addEventListener('click', () => { if (dlg.open) advance(); });
all('[data-k]').forEach((b) => {
  const k = b.getAttribute('data-k');
  const down = (ev) => { ev.preventDefault(); if (paused) begin(); b.classList.add('on'); press(k); };
  const up = (ev) => { ev.preventDefault(); b.classList.remove('on'); release(k); };
  b.addEventListener('pointerdown', down);
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
  b.addEventListener('contextmenu', (ev) => ev.preventDefault());
});

/* 조이스틱: 왼쪽 자리 어디를 눌러도 그 자리에 생긴다. 칸 이동이라 네 방향 가운데 하나로 읽는다 */
const stick = { id: null, cx: 0, cy: 0, dir: null };
function stickSet(dir) {
  if (dir === stick.dir) return;
  if (stick.dir) release(stick.dir);
  stick.dir = dir;
  if (dir) press(dir);
}
function stickDrop() {
  stick.id = null; stickSet(null);
  el.knob.style.transform = ''; el.stick.style.left = ''; el.stick.style.top = '';
  el.stick.classList.remove('on');
}
function stickMove(ev) {
  if (ev.pointerId !== stick.id) return;
  ev.preventDefault();
  const dx = ev.clientX - stick.cx, dy = ev.clientY - stick.cy, d = Math.hypot(dx, dy), k = d > 38 ? 38 / d : 1;
  el.knob.style.transform = 'translate(' + (dx * k).toFixed(1) + 'px,' + (dy * k).toFixed(1) + 'px)';
  let dir = null;
  if (d > 12) {
    const ax = Math.abs(dx), ay = Math.abs(dy), wasH = stick.dir === 'left' || stick.dir === 'right', wasV = stick.dir === 'up' || stick.dir === 'down';
    const hor = wasH ? ax * 1.3 >= ay : wasV ? ax > ay * 1.3 : ax >= ay;   // 대각선 근처에서 방향이 떨리지 않게
    dir = hor ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  }
  stickSet(dir);
}
el.zone.addEventListener('pointerdown', (ev) => {
  ev.preventDefault();
  if (paused) begin();
  if (stick.id !== null) return;
  stick.id = ev.pointerId;
  try { el.zone.setPointerCapture(ev.pointerId); } catch (e) { /* 캡처가 안 되는 환경에서도 pointermove는 온다 */ }
  const r = el.zone.getBoundingClientRect(), R = el.stick.offsetWidth / 2;
  stick.cx = clamp(ev.clientX, r.left + Math.min(R, r.width / 2), r.right - Math.min(R, r.width / 2));
  stick.cy = clamp(ev.clientY, r.top + Math.min(R, r.height / 2), r.bottom - Math.min(R, r.height / 2));
  el.stick.style.left = (stick.cx - r.left) + 'px'; el.stick.style.top = (stick.cy - r.top) + 'px';
  el.stick.classList.add('on');
  stickMove(ev);
});
el.zone.addEventListener('pointermove', stickMove);
['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => el.zone.addEventListener(n, (ev) => { if (ev.pointerId === stick.id) stickDrop(); }));
el.zone.addEventListener('contextmenu', (ev) => ev.preventDefault());

function skipTime() {
  clock = darkness(clock) > 0.5 ? 6.6 : 20.2;
  isNight = darkness(clock) > 0.5; Snd.setMood(isNight ? 'night' : 'day'); timeLabels();
  if (!started || paused) draw();
}
el.timeBtn.addEventListener('click', skipTime);
el.tbTime.addEventListener('click', skipTime);
function sndLabel() {
  const m = Snd.isMuted();
  el.sndBtn.textContent = m ? '소리 켜기' : '소리 끄기';
  el.tbSnd.classList.toggle('off', m);
  el.sndBtn.setAttribute('aria-pressed', String(!m)); el.tbSnd.setAttribute('aria-pressed', String(!m));
}
[el.sndBtn, el.tbSnd].forEach((b) => b.addEventListener('click', () => { Snd.toggle(); sndLabel(); }));
el.tbExit.addEventListener('click', exitFull);
[el.tbBag, el.bagBtn].forEach((b) => b.addEventListener('click', () => press('bag')));
el.winClose.addEventListener('click', closeWin);
document.addEventListener('visibilitychange', () => { if (document.hidden && started) setPaused(true); });

/* ================= 시작 ================= */
spawns.forEach((sp) => { if (!MOBS[sp.type].night) spawnMob(sp, true); });
hud(); slotsUpdate(); sndLabel(); timeLabels();
log('솔메 마을 · 동지 지난 이튿날 아침', 'sys');
let rz = 0;
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(resize, 120); });
resize();
const fontDone = () => { fontReady = true; draw(); };
if (document.fonts && document.fonts.load) document.fonts.load('12px Galmuri11').then(fontDone, fontDone); else fontDone();

window.HMR = { sprites: {
  player_down: SPR.player.down.stand, player_side: SPR.player.right.stand, player_up: SPR.player.up.stand,
  elder: SPR.elder, jumo: SPR.jumo, child: SPR.child, rat: SPR.rat, dok: SPR.dok, wisp: SPR.wisp,
  house: SPR.house[0], inn: SPR.inn[1], pine: SPR.pines[0], leafy: SPR.leafies[0], shrine: SPR.shrine,
  jang: SPR.jang, sotdae: SPR.sotdae, lantern: SPR.lantern, tower: SPR.tower, jars: SPR.jars, well: SPR.well,
  ico_sword: ICONS.sword, ico_talk: ICONS.talk, ico_spin: ICONS.spin, ico_stone: ICONS.stone, ico_herb: ICONS.herb
}, snd: Snd, state: { p: p, Q: Q, mobs: mobs, keys: keys, setClock: (h) => { clock = h; }, tp: (x, y) => place(p, x, y), full: () => full, inv: inv, items: items, makeGear: makeGear, getGear: getGear, openWin: openWin } };
Object.keys(ITEMS).forEach((id) => { window.HMR.sprites['gear_' + id] = ITEMS[id].ico; });
window.HMR.sprites.mat_hide = LOOT.hide; window.HMR.sprites.mat_shard = LOOT.shard;
})();
