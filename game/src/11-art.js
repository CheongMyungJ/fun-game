/* 해무리뎐 · 본편에서 새로 그린 도트와 스프라이트 묶음 */

/* 줄 길이가 어긋난 그림도 깨지지 않게 폭을 맞춰 찍는다 */
function mkf(rows, swap) {
  const w = rows.reduce((m, r) => Math.max(m, r.length), 0);
  return mk(rows.map((r) => (r.length < w ? r + '.'.repeat(w - r.length) : r)), swap);
}
function scale2(src) {
  const c = cv(src.width * 2, src.height * 2), g = c.getContext('2d');
  g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
function padded(src, n) {
  const c = cv(src.width + n * 2, src.height + n * 2);
  c.getContext('2d').drawImage(src, n, n);
  return c;
}
function alpha(src, a) {
  const c = cv(src.width, src.height), g = c.getContext('2d');
  g.globalAlpha = a; g.drawImage(src, 0, 0);
  return c;
}

/* ----- 지킴이와 새 요괴 ----- */
const SEO_ROWS = [
  '........................',
  '.........kkkkkk.........',
  '........kKKKKKKk........',
  '........kKKEEKKk........',
  '....kkkkkKKKKKKkkkkk....',
  '...kKKKKKKKKKKKKKKKKk...',
  '....kkkkkkkkkkkkkkkk....',
  '....kpPk.kkkkkkkk.kPpk..',
  '....kppkkwwwwwwwwkkppk..',
  '.....kkkwwwwwwwwwwkkk...',
  '.......kwwkkwwkkwwk.....',
  '.......kwwkkwwkkwwk.....',
  '.......kwrwwwwwwrwk.....',
  '.......kwwwkkkkwwwk.....',
  '........kwwwwwwwwk......',
  '.........kkkkkkkk.......',
  '......kkwwwwwwwwwwkk....',
  '.....kwwwwwwbbwwwwwwk...',
  '....kwwwwwwwbbwwwwwwwk..',
  '....kwwkwwwwwbwwwwkwwk..',
  '....kekkwwwwwrwwwwkkek..',
  '.....kkkwwwwwrwwwwkkk...',
  '.......kwwwwwwwwwwk.....',
  '.......kwWwwwwwwWwk.....',
  '.......kWWWWWWWWWWk.....',
  '........kkekkkkekk......',
  '..PPPPPPkeek..keek......',
  '.PP.....kkkk..kkkk......'
];
/* 탈이 벗겨진 서생원: 얼굴이 드러난다 */
const SEO_FACE = { w: '#a3a8ad' };
const OX_ROWS = [
  '............................',
  '..kk....................kk..',
  '.kwwk..................kwwk.',
  '.kwwwk................kwwwk.',
  '..kwwwkk..kkkkkkkk..kkwwwk..',
  '...kwwwwkkyyyyyyyykkwwwwk...',
  '....kkkkyyyyyyyyyyyykkkk....',
  '...kTTkyywwwwwwwwwwyykTTk...',
  '...kTTkywwkkwwwwkkwwykTTk...',
  '....kkkywwrkwwwwkrwwykkk....',
  '......kywwwwwwwwwwwwyk......',
  '......kywwwwkkkkwwwwyk......',
  '......kyywwkppppkwwyyk......',
  '.......kyykppkkppkyyk.......',
  '........kkkkppppkkkk........',
  '....kkkkyyykkkkkkyyykkkk....',
  '...kyyyyyyyyyyyyyyyyyyyyk...',
  '..kyyyyyyyyyyyyyyyyyyyyyyk..',
  '..kyyYyyyyyyyyyyyyyyyyYyyk..',
  '..kyyYyyyyyyyyyyyyyyyyYyyk..',
  '..kyyyYYyyyyyyyyyyyyYYyyyk..',
  '...kyyyykkkkkkkkkkkkyyyyk...',
  '...kyyyk............kyyyk...',
  '...kTTTk............kTTTk...',
  '...kkkkk............kkkkk...',
  '............................'
];
const SCARE_ROWS = [
  '................',
  '......yyyy......',
  '.....yyyyyy.....',
  '...yyyyyyyyyy...',
  '..kkkkkkkkkkkk..',
  '....kwwwwwwk....',
  '....kwkwwkwk....',
  '....kwwwwwwk....',
  '....kwkkkkwk....',
  '.....kkkkkk.....',
  '.kTTTrrrrrrTTTk.',
  '.kykkrrrrrrkkyk.',
  '....krrrbrrk....',
  '....krrbrrrk....',
  '....krrrrbrk....',
  '....kRrRrRrk....',
  '....kkRkRkkk....',
  '.......kTk......',
  '.......kTk......',
  '.......kTk......',
  '.......kTk......',
  '.......kTk......',
  '......kkTkk.....',
  '................'
];
const HOPPER_ROWS = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '..........k...k.',
  '...........k.k..',
  '......kkkkkgggk.',
  '....kkgggggggkgk',
  '..kkgGgggggggggk',
  '.kgGGGgggGGggkk.',
  '..kkkkGkkkkGk...',
  '....kG..k..kG...',
  '...kG...k...kG..',
  '................',
  '................'
];

/* ----- 사물 ----- */
function storehouse() {
  const r = mulberry(21), c = cv(60, 55), g = c.getContext('2d'), p = pen(g);
  const wx = 8, wy = 30, ww = 44, wh = 19;
  p(wx, wy, ww, wh, '#9c6d3f'); p(wx, wy, ww, 5, '#6f4a28');
  for (let x = wx + 3; x < wx + ww; x += 5) p(x, wy + 5, 1, wh - 5, '#7a522d');
  p(wx, wy + wh, ww, 3, '#9aa0a8'); p(wx, wy + wh, ww, 1, '#c4c9cf');
  const dx = wx + 14;
  p(dx, wy + 4, 16, wh - 4, '#5a3a22'); p(dx, wy + 4, 16, 1, '#3f2817'); p(dx, wy + 4, 1, wh - 4, '#3f2817'); p(dx + 15, wy + 4, 1, wh - 4, '#3f2817');
  p(dx + 7, wy + 5, 2, wh - 5, '#3f2817'); p(dx + 5, wy + 11, 6, 3, '#c8a24a'); p(dx + 7, wy + 12, 2, 1, '#412a1e');
  const cx = 30;
  for (let y = 6; y <= 34; y++) {
    const t = (34 - y) / 28, half = Math.round(28 * Math.sqrt(1 - t * t * 0.9));
    for (let x = cx - half; x < cx + half; x++) {
      let col = t > 0.7 ? '#d9bd77' : t > 0.32 ? '#c7a658' : '#b08d44';
      if ((x + y) % 7 === 0) col = '#8f7032'; else { const q = r(); if (q < 0.1) col = '#a58236'; else if (q < 0.15) col = '#e8d397'; }
      p(x, y, 1, 1, col);
    }
  }
  for (let x = 2; x < 58; x++) { const q = r(); if (q < 0.7) p(x, 35, 1, q < 0.3 ? 2 : 1, '#8a6a2c'); }
  return outline(c, '#2a1f1a');
}
function haystack() {
  const c = cv(18, 22), g = c.getContext('2d'), r = mulberry(8), p = pen(g);
  blob(g, 9, 13, 7.5, 7.5, ['#b08d44', '#d9bd66', '#f0dc93'], r);
  blob(g, 9, 5, 4, 3.5, ['#b08d44', '#d9bd66', '#f0dc93'], r);
  p(6, 8, 6, 1, '#8a6a2c');
  for (let i = 0; i < 9; i++) p(3 + r() * 12, 9 + r() * 10, 1, 2, '#a58236');
  return outline(c, '#3a2b14');
}
function board() {
  const c = cv(18, 24), g = c.getContext('2d'), p = pen(g);
  p(3, 10, 2, 13, '#7a522d'); p(13, 10, 2, 13, '#7a522d');
  p(1, 3, 16, 12, '#ad7842'); p(1, 3, 16, 1, '#c9965a'); p(1, 14, 16, 1, '#7a522d');
  p(3, 5, 5, 7, '#f4efe3'); p(10, 5, 5, 4, '#f4efe3'); p(10, 10, 5, 3, '#ead8aa');
  p(4, 7, 3, 1, '#412a1e'); p(4, 9, 2, 1, '#412a1e'); p(11, 6, 3, 1, '#d8503f'); p(11, 11, 3, 1, '#412a1e');
  p(1, 1, 16, 2, '#6f4a28');
  return outline(c, '#1c1728');
}
function chest(open) {
  const c = cv(16, 16), g = c.getContext('2d'), p = pen(g);
  p(2, 7, 12, 7, '#9c6d3f'); p(2, 7, 12, 1, '#c9965a'); p(2, 13, 12, 1, '#6f4a28');
  p(2, 7, 1, 7, '#6f4a28'); p(13, 7, 1, 7, '#6f4a28'); p(7, 9, 2, 3, '#f2c443');
  if (open) { p(2, 2, 12, 3, '#6f4a28'); p(3, 5, 10, 2, '#1c1728'); p(5, 5, 2, 1, '#fff1a8'); }
  else { p(2, 4, 12, 3, '#ad7842'); p(2, 4, 12, 1, '#d9b27a'); p(2, 6, 12, 1, '#6f4a28'); }
  return outline(c, '#1c1728');
}
function trapdoor() {
  const c = cv(16, 16), g = c.getContext('2d'), p = pen(g);
  p(2, 4, 12, 10, '#6f4a28'); p(3, 5, 10, 8, '#0d0a14'); p(4, 6, 8, 1, '#3a2c2a'); p(5, 8, 6, 1, '#2a1f1a'); p(6, 10, 4, 1, '#1c1728');
  p(2, 4, 12, 1, '#9c6d3f');
  return c;
}
function ladder() {
  const c = cv(16, 20), g = c.getContext('2d'), p = pen(g);
  p(4, 1, 2, 18, '#9c6d3f'); p(10, 1, 2, 18, '#9c6d3f');
  for (let y = 3; y < 18; y += 4) { p(4, y, 8, 2, '#c9965a'); p(4, y + 2, 8, 1, '#6f4a28'); }
  return outline(c, '#1c1728');
}
function shroom() {
  const c = cv(16, 16), g = c.getContext('2d'), p = pen(g);
  p(4, 8, 5, 3, '#7fe7d8'); p(5, 7, 3, 1, '#c9fff2'); p(6, 11, 1, 3, '#d9f3ff');
  p(10, 10, 4, 2, '#57b8a8'); p(11, 9, 2, 1, '#a8f2e0'); p(11, 12, 1, 2, '#d9f3ff');
  return outline(c, '#14403c');
}
function crackSprite() {
  const c = cv(16, 16), g = c.getContext('2d'), p = pen(g);
  [[8, 0], [7, 2], [8, 4], [9, 6], [8, 8], [7, 10], [8, 12], [8, 14]].forEach((q, i) => p(q[0], q[1], i % 3 === 1 ? 2 : 1, 2, '#0d0a14'));
  p(6, 12, 4, 4, '#0d0a14'); p(7, 9, 2, 3, '#0d0a14');
  return c;
}
function herbNode(picked) {
  const c = cv(16, 16), g = c.getContext('2d'), p = pen(g);
  if (picked) { p(6, 12, 1, 2, '#4b8840'); p(9, 11, 1, 3, '#4b8840'); p(7, 13, 2, 1, '#62a04b'); return c; }
  blob(g, 8, 10, 5.5, 4, ['#3e7c45', '#62a655', '#93cc6c'], mulberry(4));
  p(5, 7, 2, 2, '#fff6e6'); p(10, 8, 2, 2, '#fff6e6'); p(8, 5, 2, 2, '#fff6e6'); p(8, 6, 1, 1, '#f2c443'); p(5, 8, 1, 1, '#f2c443');
  return outline(c, '#1f4030');
}
function gateSprite() {
  const c = cv(16, 26), g = c.getContext('2d'), p = pen(g);
  p(1, 2, 2, 23, '#7a522d'); p(13, 2, 2, 23, '#7a522d');
  p(0, 8, 16, 1, '#efe2ad'); p(0, 9, 16, 1, '#c7b47a');
  ['#d8503f', '#f4efe3', '#f2c443', '#f4efe3', '#d8503f'].forEach((col, i) => { p(3 + i * 2, 10, 1, 5 + (i % 2) * 2, col); });
  p(5, 15, 6, 7, '#f2c443'); p(6, 16, 4, 1, '#d8503f'); p(7, 18, 2, 1, '#d8503f'); p(6, 20, 4, 1, '#d8503f');
  return outline(c, '#1c1728');
}

/* ----- 장비 그림: 새 모양 ----- */
const BOW_ROWS = [
  '................', '.......ttt......', '.....tt..w......', '....tt...w......', '...tt....w......', '...tt....w......',
  '..tt.....w......', '..tt.eeeeeeeey..', '..tt.....w......', '...tt....w......', '...tt....w......', '....tt...w......',
  '.....tt..w......', '.......ttt......', '................', '................'
];
const BELL_ROWS = [
  '................', '......yyy.......', '.....yyYyy......', '.....yYyYy......', '..yy..yyy..yy...', '.yyYy..t..yYyy..',
  '.yYyy..t..yyYy..', '..yy...t...yy...', '.......t........', '......ttt.......', '......rtr.......', '.....rrtrr......',
  '.....r.t.r......', '....r..t..r.....', '................', '................'
];
const STICK_ROWS = [
  '................', '..tt........tt..', '..ttt......ttt..', '...ttt....ttt...', '....ttt..ttt....', '.....tttttt.....',
  '......tttt......', '.....tttttt.....', '....ttt..ttt....', '...ttt....ttt...', '..rtt......ttb..', '.rr..........bb.',
  '.r............b.', '................', '................', '................'
];
const BAND_ROWS = [
  '................', '................', '................', '....yyyyyyyy....', '..yyyyyyyyyyyy..', '.yyyYYYYYYYYyyy.',
  '.yyY........Yyy.', '.yy..........yy.', '.yyy........yyy.', '..yyyy....yyyy..', '....yy....yy....', '...yy......yy...',
  '..yy........yy..', '................', '................', '................'
];
const HAT_ROWS = [
  '................', '................', '.......tt.......', '......tttt......', '.....ttTttt.....', '....tttTtttt....',
  '...ttttTttttt...', '..tttttTtttttt..', '.ttttttTttttttt.', '.TTTTTTTTTTTTTT.', '..rr........rr..', '...r........r...',
  '................', '................', '................', '................'
];
const SHOE_ROWS = [
  '................', '................', '................', '................', '..tttt...tttt...', '.tTttTt.tTttTt..',
  '.ttTTtt.ttTTtt..', '.tTttTt.tTttTt..', '.ttTTtt.ttTTtt..', '.tTttTt.tTttTt..', '.ttttTt.ttttTt..', '..tttt...tttt...',
  '................', '................', '................', '................'
];
const RING_ROWS = [
  '................', '................', '................', '......yyyy......', '....yyYYYYyy....', '...yyY....Yyy...',
  '...yY......Yy...', '..yyY......Yyy..', '..yyY......Yyy..', '...yY......Yy...', '...yyY....Yyy...', '....yyYYYYyy....',
  '......yyyy......', '................', '................', '................'
];
/* 재료 그림 (10x8) */
const MAT_ROWS = {
  hide: ['..........', '..tttttt..', '.tTttttTt.', '.tttTTttt.', '.tTttttTt.', '..tttttt..', '..........'],
  shard: ['..........', '....cc....', '...cCcc...', '..ccCCcc..', '...cCCy...', '....cy....', '..........'],
  stone: ['..........', '..eeeeee..', '.eeEeeeEe.', '.eeeeEeee.', '.EEEEEEEE.', '..........', '..........'],
  tail: ['..........', '.pp.......', '..pPp.....', '....pPp...', '......pPp.', '.......pp.', '..........'],
  grain: ['..........', '..y.y.y...', '.yYyYyYy..', '..yYyYy...', '...ttt....', '...tTt....', '..........'],
  wing: ['..........', '..gggg....', '.gGggggg..', '..gggGggg.', '....gggg..', '..........', '..........'],
  horn: ['..........', '.....yy...', '....yYy...', '...yYy....', '..yYy.....', '..yy......', '..........'],
  nail: ['..........', '...www....', '..wwWww...', '..wWwww...', '...www....', '..........', '..........'],
  bell: ['..........', '....yy....', '...yYYy...', '..yYyyYy..', '..yyyyyy..', '....kk....', '..........'],
  rice: ['..........', '..wwww....', '.wwwwww...', '.wwWwww...', '..wwww....', '..........', '..........'],
  fish: ['..........', '..bbb...b.', '.bBbbbbbb.', '.bbbbBbbb.', '..bbb...b.', '..........', '..........']
};

/* ----- 탈 그림 (16x16) 과 얼굴에 덧씌우는 모양 (10x6) ----- */
const MASK_ART = {
  seo: {
    ico: ['................', '..ww........ww..', '.wppw......wppw.', '.wppwwwwwwwwppw.', '..wwwwwwwwwwww..', '..wwkkwwwwkkww..', '..wwkkwwwwkkww..', '..wrwwwwwwwwrw..',
      '...wwwwppwwww...', 'k..wwwwppwwww..k', '.kkwwwkwwkwwwkk.', '...wwwwkkwwww...', '....wwwwwwww....', '.....wwwwww.....', '................', '................'],
    face: ['wwwwwwwwww', 'wkkwwwwkkw', 'wkkwwwwkkw', 'rwwwppwwwr', 'wwwwkkwwww', '.wwwwwwww.']
  },
  ox: {
    ico: ['................', '.ww..........ww.', 'wwW..........Www', '.wwWyyyyyyyyWww.', '..yyyyyyyyyyyy..', '..yykkyyyykkyy..', '..yyrkyyyykryy..', '..yyyyyyyyyyyy..',
      '..yyyYYYYYYyyy..', '...yYppppppYy...', '...yYpkppkpYy...', '...yyYppppYyy...', '....yyYYYYyy....', '.....yyyyyy.....', '................', '................'],
    face: ['yyyyyyyyyy', 'ykkyyyykky', 'yrkyyyykry', 'yyyppppyyy', 'yyypkkpyyy', '.yyyyyyyy.']
  },
  dok: {
    ico: ['................', '.......yy.......', '......yYYy......', '...cccyYYyccc...', '..cccccccccccc..', '..ckkkcccckkkc..', '..ccwkccccwkcc..', '..ccwkccccwkcc..',
      '..cccccCCccccc..', '..cckkkkkkkkcc..', '..cckwkrrkwkcc..', '...cckkkkkkcc...', '....cccccccc....', '................', '................', '................'],
    face: ['cccccccccc', 'ckkcccckkc', 'cwkccccwkc', 'ccccCCcccc', 'ckwkrrkwkc', '.cccccccc.']
  },
  wisp: {
    ico: ['................', '.......A........', '......AAA...A...', '.....AAaAA.AA...', '....AAaaaAAA....', '...AAaaaaaAA....', '...AaakaakaaA...', '...AaakaakaaA...',
      '...AaaaaaaaaA...', '...AAaawwaaAA...', '....AAaaaaAA....', '.....AAAAAA.....', '................', '................', '................', '................'],
    face: ['AAaaaaaaAA', 'AakaaaakaA', 'AakaaaakaA', 'AaaaaaaaaA', 'AAaawwaaAA', '.AAAAAAAA.']
  },
  scare: {
    ico: ['................', '....yyyyyyyy....', '...yyyyyyyyyy...', '..yyYyyyyyyYyy..', '..yykyyyyyykyy..', '..ykykyyyykyky..', '..yykyyyyyykyy..', '..yyyyyyyyyyyy..',
      '..yyykkkkkkyyy..', '..yyykykykyyyy..', '...yyyyyyyyyy...', '...yYyyyyyyYy...', '....tttttttt....', '.....t.tt.t.....', '................', '................'],
    face: ['yyyyyyyyyy', 'ykyyyyyyky', 'kykyyyykyk', 'yyyyyyyyyy', 'yykkkkkkyy', '.yyyyyyyy.']
  }
};

/* ----- 기술 그림 (12x12, 1픽셀 여백을 둘러 테두리를 친다) ----- */
const SKILL_ROWS = {
  wide: ['............', '...wwwwww...', '.wwyyyyyyww.', 'wwy......yww', 'wy........yw', 'w..........w', '............', '.....ee.....', '....eeee....', '.....ee.....', '............', '............'],
  parry: ['w.........w.', '.w.......w..', '..w.....w...', '...w...w....', '....w.w.....', '....yyy.....', '....yyy.....', '....w.w.....', '...t...t....', '..t.....t...', '.t.......t..', '............'],
  dash: ['............', '.w...w...r..', '..w...w...r.', '...w...w...r', '....w...w..r', '...w...w...r', '..w...w...r.', '.w...w...r..', '............', '............', '............', '............'],
  guard: ['.bbbbbbbbbb.', '.bwwwwwwwwb.', '.bwbbbbbbwb.', '.bwbbyybbwb.', '.bwbyyyybwb.', '.bwbbyybbwb.', '.bwbbbbbbwb.', '..bwbbbbwb..', '..bwwbbwwb..', '...bwwwwb...', '....bbbb....', '............'],
  volley: ['............', '..eeeeeeey..', '.........yy.', '..eeeeeeey..', '............', '..eeeeeeey..', '.........yy.', '..eeeeeeey..', '............', '..eeeeeeey..', '.........yy.', '..eeeeeeey..'],
  trap: ['............', '............', '.e.e.e.e.e..', '.eeeeeeeee..', '..EEEEEEE...', '..E..y..E...', '..E.yyy.E...', '..EEEEEEE...', '.eeeeeeeee..', '.e.e.e.e.e..', '............', '............'],
  hawk: ['............', 'tt......tt..', '.ttt..ttt...', '..tttttt....', '...tTTt.....', '..ttTTtty...', '.tt.tt..y...', 't...tt......', '....t.t.....', '............', '............', '............'],
  backshot: ['............', '...w........', '..w.........', '.w....eeeey.', 'w........yy.', '.w....eeeey.', '..w.........', '...w........', '............', '............', '............', '............'],
  charm: ['..yyyyyyy...', '..yrrrrry...', '..yyyryyy...', '..yrrrrry...', '..yryyyry...', '..yrrrrry...', '..yyyryyy...', '..yyrrryy...', '..yryyyry...', '..yyyyyyy...', '...y.y.y....', '............'],
  heal: ['............', '....gggg....', '....gwwg....', '.ggggwwgggg.', '.gwwwwwwwwg.', '.gwwwwwwwwg.', '.ggggwwgggg.', '....gwwg....', '....gggg....', '............', '............', '............'],
  spirit: ['............', '....aaaa....', '...aawwaa...', '..aawwwwaa..', '..awkwwkwa..', '..aawwwwaa..', '...aawwaa...', '....aaaa....', '.....aa.....', '......aa....', '.......a....', '............'],
  purge: ['............', 'ww..........', '.www........', '...www...ww.', '.....wwwww..', '...www......', '.www........', 'ww....www...', '.....ww.www.', '....ww....ww', '............', '............'],
  roll: ['............', '..y...y...y.', '..y...y...y.', '.yy..yy..yy.', '.y...y...y..', 'yy..yy..yy..', 'y...y...y...', '............', '.tttttttttt.', '..t......t..', '............', '............'],
  gong: ['....tttt....', '....t..t....', '...yyyyyy...', '..yyYYYYyy..', '.yyYyyyyYyy.', '.yYyyYYyyYy.', '.yYyYyyYyYy.', '.yYyyYYyyYy.', '.yyYyyyyYyy.', '..yyYYYYyy..', '...yyyyyy...', '............'],
  cheer: ['............', '.....rrrr...', '.....r..r...', '.....r..r...', '.....r......', '.....r...y..', '..rrrr..yyy.', '.rrrrr...y..', '.rrrrr......', '..rrr...y...', '.......yyy..', '........y...'],
  ribbon: ['....wwww....', '..ww....ww..', '.w...ww...w.', 'w...w..w...w', 'w..w....w..w', 'w..w.rr.w..w', 'w...w..w..w.', '.w...ww..w..', '..ww....w...', '....wwww....', '............', '............']
};

/* ----- 스프라이트 묶음 ----- */
(function buildSprites() {
  const line = '#1c1728';
  SPR.player = playerSet(null);
  SPR.elder = mk(ELDER); SPR.jumo = mk(JUMO); SPR.child = mk(CHILD);
  SPR.smith = mk(P_DOWN, { y: '#f4efe3', w: '#ad7842', W: '#7a522d', b: '#6c7280', B: '#4a4f5c', r: '#412a1e' });
  SPR.granny = mk(JUMO, { h: '#cfcfd6', H: '#e9e9ee', g: '#f4efe3', G: '#cdc5b6', r: '#e9e2d2', R: '#cdc5b6', y: '#d8503f' });
  SPR.chief2 = mk(ELDER, { w: '#d6c08a', W: '#a58a52' });
  SPR.farmer = mk(P_DOWN, { y: '#c9965a', w: '#e3d5a8', W: '#b8a878', b: '#7a522d', B: '#5a3a22' });
  SPR.farmer2 = mk(JUMO, { g: '#c9a25a', G: '#8f6a3e', r: '#6f93d2', R: '#3f63ad' });
  SPR.peddler = mk(P_DOWN, { y: '#3f63ad', w: '#57b8a8', W: '#34877f', b: '#412a1e', B: '#2a1f1a' });
  SPR.ghost = alpha(mk(JUMO, { h: '#3f4a6a', s: '#cfe0ff', S: '#a9c0ee', g: '#dfe9ff', G: '#b3c6ee', r: '#9fb4e6', R: '#7f96d0', w: '#eef3ff', p: '#cfe0ff', k: '#3f4a6a' }), 0.82);
  SPR.nabi = mk(CHILD, { y: '#2e2539', h: '#1c1728', g: '#9068c0', G: '#5f4290', r: '#f2c443' });

  SPR.rat = mk(RAT); SPR.dok = mk(DOK); SPR.wisp = outline(mk(WISP), '#2a437f');
  SPR.caverat = mk(RAT, { e: '#9a7850', E: '#6a4c30' });
  SPR.firewisp = outline(mk(WISP, { A: '#f08a3c', a: '#ffd27a' }), '#8a2f14');
  SPR.nailrat = mk(P_DOWN, { s: '#b9a7c9', S: '#8a78a0', w: '#5d4f73', W: '#463a59', b: '#2e2539', B: '#1c1728', y: '#8f1f2a', h: '#1c1728', H: '#2e2539', t: '#2e2539', r: '#8f1f2a', p: '#8a78a0' });
  SPR.bigrat = scale2(mk(RAT, { e: '#d6cfc0', E: '#7a6f66' }));
  SPR.cavelord = scale2(mk(RAT, { e: '#7a5a3a', E: '#4a321f', p: '#d8503f', P: '#9a2e2c' }));
  SPR.seo = mkf(SEO_ROWS); SPR.seoFree = mkf(SEO_ROWS, SEO_FACE);
  SPR.scare = mkf(SCARE_ROWS); SPR.hopper = mkf(HOPPER_ROWS);
  SPR.muddok = mk(DOK, { c: '#8a9a4a', C: '#5f6e30', y: '#c9a25a', Y: '#8f6a3e' });
  SPR.reddok = scale2(mk(DOK, { c: '#d8503f', C: '#9a2e2c' }));
  SPR.ox = mkf(OX_ROWS); SPR.oxFree = mkf(OX_ROWS, { w: '#f2c443', r: '#1c1728' });

  SPR.jang = mk(JANG); SPR.coin = mk(COIN); SPR.herb = mk(HERB);
  SPR.pines = [pine(11), pine(29), pine(53)];
  SPR.leafies = [leafy(7), leafy(41)];
  SPR.shrine = shrineTree(); SPR.rock = rock(); SPR.tower = stoneTower(); SPR.well = well();
  SPR.jars = jars(); SPR.fence = fence(); SPR.sign = signpost(); SPR.sotdae = sotdae(); SPR.lantern = lantern();
  SPR.house = [house(3, false, false), house(3, false, true)];
  SPR.inn = [house(9, true, false), house(9, true, true)];
  SPR.anvil = anvil(); SPR.store = storehouse(); SPR.hay = haystack(); SPR.board = board();
  SPR.chest = [chest(false), chest(true)]; SPR.trapdoor = trapdoor(); SPR.ladder = ladder(); SPR.shroom = shroom();
  SPR.crack = crackSprite(); SPR.node = [herbNode(false), herbNode(true)]; SPR.gate = gateSprite();
  const sh = cv(12, 5), g = sh.getContext('2d');
  g.fillStyle = 'rgba(18,30,24,.3)'; g.fillRect(2, 0, 8, 5); g.fillRect(0, 1, 12, 3); g.fillRect(1, 0, 10, 1); g.fillRect(1, 4, 10, 1);
  SPR.shadow = sh;
  const sb = cv(24, 8), gb = sb.getContext('2d');
  gb.fillStyle = 'rgba(18,30,24,.34)'; gb.fillRect(4, 0, 16, 8); gb.fillRect(1, 2, 22, 4); gb.fillRect(2, 1, 20, 6);
  SPR.shadowBig = sb;

  SPR.mat = {};
  Object.keys(MAT_ROWS).forEach((k) => { SPR.mat[k] = outline(mkf(MAT_ROWS[k]), line); });
  SPR.mask = {}; SPR.maskFace = {};
  Object.keys(MASK_ART).forEach((k) => {
    SPR.mask[k] = outline(mkf(MASK_ART[k].ico), line);
    const f = mkf(MASK_ART[k].face), half = cv(5, 6);
    half.getContext('2d').drawImage(f, -5, 0);
    SPR.maskFace[k] = { down: f, right: half, left: flipX(half) };
  });
  SPR.skill = { stone: outline(mk(ICON_STONE), line), spin: mk(ICON_SPIN) };
  Object.keys(SKILL_ROWS).forEach((k) => { SPR.skill[k] = outline(padded(mkf(SKILL_ROWS[k]), 2), line); });
  SPR.ui = { sword: outline(mk(ICON_SWORD), line), talk: outline(mk(ICON_TALK), line) };
  const hb = cv(16, 16), gh = hb.getContext('2d');
  gh.imageSmoothingEnabled = false; gh.drawImage(SPR.herb, 0, 0, 16, 16);
  SPR.ui.herb = hb;
})();

/* 장비 그림은 모양 하나에 빛깔만 바꿔 등급을 가른다 */
const GEAR_SHAPES = { club: CLUB_ROWS, club2: CLUB2_ROWS, sword: ICON_SWORD, bow: BOW_ROWS, bell: BELL_ROWS, stick: STICK_ROWS, jeogori: JEOGORI_ROWS, vest: VEST_ROWS, band: BAND_ROWS, hat: HAT_ROWS, shoe: SHOE_ROWS, ring: RING_ROWS, tooth: TOOTH_ROWS, ember: EMBER_ROWS };
const gearIconCache = {};
function gearIcon(shape, swap, quilted) {
  const key = shape + JSON.stringify(swap || 0) + (quilted ? 'q' : '');
  if (!gearIconCache[key]) {
    let rows = GEAR_SHAPES[shape];
    if (quilted) rows = rows.map((r, y) => r.replace(/w/g, (m, x) => (y >= 5 && (x + y) % 3 === 0 ? 'W' : 'w')));
    gearIconCache[key] = outline(mkf(rows, swap), '#1c1728');
  }
  return gearIconCache[key];
}
/* 손에 든 무기 (쉬고 있을 때 캐릭터 옆에 보인다) */
const HAND_SHAPES = {
  club: HAND_ROWS,
  sword: ['.......', '...w...', '...w...', '...w...', '...w...', '...w...', '...w...', '..yyy..', '...t...', '...t...', '.......', '.......'],
  bow: ['.......', '..tt...', '.t..w..', '.t..w..', 't...w..', 't...w..', 't...w..', '.t..w..', '.t..w..', '..tt...', '.......', '.......'],
  bell: ['.......', '..yyy..', '.yyYyy.', '.yYyYy.', '..yyy..', '...t...', '...t...', '...t...', '..rtr..', '..r.r..', '.......', '.......'],
  stick: ['.......', '.t...t.', '.t...t.', '.t...t.', '..t.t..', '..t.t..', '...t...', '..t.t..', '.r...b.', '.r...b.', '.......', '.......']
};
const handCache = {};
function handSprite(shape, swap) {
  const key = shape + JSON.stringify(swap || 0);
  if (!handCache[key]) handCache[key] = outline(mkf(HAND_SHAPES[shape] || HAND_ROWS, swap), '#1c1728');
  return handCache[key];
}
