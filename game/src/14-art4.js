/* 해무리뎐 · 도트 4: 달맞이 언덕, 미르못, 구렁늪 */

const RABBIT_ROWS = [
  '................', '..........kk.kk.', '.........kwk.kwk', '.........kwkkwk.', '.........kwwwwk.', '........kwwwwwwk', '...kkkkkwwwkwwwk', '..kwwwwwwwwwwwpk',
  '.kwwwwwwwwwwwwk.', 'kwwwwwwwwwwwkk..', 'kWwwwwwwwwwwk...', 'kWWwwwwkkwwwk...', '.kWWwwk..kwwk...', '.kkkWkk..kkwkk..', '...kkk....kkk...', '................'
];
const TOAD_ROWS = [
  '................', '................', '...kkk....kkk...', '..kgggk..kgggk..', '..kgwkgkkgwkgk..', '.kkgkkggggkkgkk.', 'kgggggggggggggGk', 'kggGgggggggGgggk',
  'kgkkkkkkkkkkkkgk', 'kggggwwwwwwggggk', '.kgGgwwwwwwgGgk.', 'kggkkgggggggkggk', 'kgGk.kkkkkk.kGgk', '.kk..........kk.'
];
const TURTLE_ROWS = [
  '................', '................', '....kkkkkkk.....', '..kkGGGGGGGkk...', '.kGGgGGgGGgGGk..', '.kGgGGgGGgGGgk..', 'kGGgGGgGGgGGkkk.', 'kGgGGgGGgGGkgggk',
  'kkkkkkkkkkkkgkgk', '.kggk..kggkkgggk', '.kggk..kggk.kkk.', '.kkkk..kkkk.....'
];
const SNAKE_ROWS = [
  '................', '..........kkk...', '.........kgggk..', '.........kgwkgk.', '.........kggggkr', '..........kgGkk.', '...kkkkk..kgGk..', '..kgggggkkkgGk..',
  '.kgGkkkgggggGk..', '.kgGk..kkkkkk...', '.kgGgkkkkkkk....', '..kgGGggggggk...', '...kkgGGGGGgk...', '.....kkkkkkk....'
];
const MOONRABBIT_ROWS = [
  '......kk......kk........', '.....kwwk....kwwk.......', '.....kwpk....kpwk.......', '.....kwpk....kpwk.......', '.....kwpk....kpwk.......', '.....kwwk....kwwk.......',
  '.....kwwkkkkkkwwk.......', '....kwwwwwwwwwwwwk......', '...kwaaaaaaaaaaaawk.....', '...kwakkaaaaaakkawk.....', '...kwarkaaaaaakrawk..kkk', '...kwaaaaakkaaaaawk.kttk',
  '...kwaaakaaaakaaawk.kttk', '...kwwaaakkkkaaawwk.kttk', '....kwwwwwwwwwwwwk..kttk', '.....kkwwwwwwwwkk..kkttk', '....kwwwwwwwwwwwwkkTTTTk', '...kwwwwwwwwwwwwwwkTTTTk',
  '..kwwwkwwwwwwwwkwwwkkkk.', '..kwwkkwwwwwwwwkkwwk.kk.', '..kwwk.kwwwwwwk.kwwk.kk.', '...kk..kwwwwwwk..kk..kk.', '.......kwwwwwwk......kk.', '......kwwwkkwwwk.....kk.',
  '.....kwwwwkkwwwwk....kk.', '.....kwwwk..kwwwk....kk.', '.....kkkkk..kkkkk....kk.', '........................'
];
const DRAGON_ROWS = [
  '....yy..............yy......', '...kyyk............kyyk.....', '...kyyyk..........kyyyk.....', '....kyyykkkkkkkkkkyyyk......', '....kkyyccccccccccyykk......', '...kccccccccccccccccck......',
  '..kccwwwwwwwwwwwwwwcck......', '..kcwwkkkwwwwwwkkkwwck......', '..kcwwrkkwwwwwwkkrwwck......', '..kcwwwwwwwwwwwwwwwwck......', '..kcwwwwwwkppkwwwwwwck......', '.kkcwwkwwwkkkkwwwkwwckk.....',
  'kyyccwwkkkkkkkkkkwwccyyk....', '.kkkcccwwwwwwwwwwccckkk.....', '...kCccccccccccccccCk.......', '....kCCcccccccccccCCkkkk....', '.....kkCCccccccccCCkccCCk...', '......kkcCcyyyycCckkcccCCk..',
  '.....kccCcyyyyyycCcckkccCk..', '....kccCCcyyyyyycCCcckkcCk..', '....kcCCkcyyyyyyckCCck.kCCk.', '....kcCk.kcyyyyck.kCck..kCk.', '....kwwk..kkkkkk..kwwk.kcCk.', '....kkkk..........kkkk.kCk..',
  '......................kCk...', '.....................kkk....'
];

(function buildSprites5() {
  const line = '#1c1728';
  SPR.rabbit = mkf(RABBIT_ROWS, { w: '#cdb89a', W: '#a58a6a' });
  SPR.blackrabbit = scale2(mkf(RABBIT_ROWS, { w: '#4a4458', W: '#2e2539', p: '#d8503f' }));
  SPR.toad = mkf(TOAD_ROWS, { g: '#8fa85a', G: '#5f7a3a', w: '#e9e2b8' });
  SPR.reedhopper = mkf(HOPPER_ROWS, { g: '#c9b27a', G: '#8f7a4a' });
  SPR.moonrabbit = mkf(MOONRABBIT_ROWS); SPR.moonrabbitFree = mkf(MOONRABBIT_ROWS, { a: '#f4efe3', r: '#1c1728' });
  SPR.turtle = mkf(TURTLE_ROWS, { g: '#9fc48a', G: '#4a7a5a' });
  SPR.carp = outline(scale2(mkf(MAT_ROWS.fish, { b: '#f08a3c', B: '#b8602a' })), line);
  SPR.waterghost = alpha(mk(JUMO, { h: '#1c2a3a', s: '#bfe0fa', S: '#8fb8ff', g: '#6f93d2', G: '#3f63ad', r: '#3f63ad', R: '#2a437f', w: '#dff1fc', p: '#8fb8ff', k: '#22386b' }), 0.85);
  SPR.imugi = scale2(mkf(SNAKE_ROWS, { g: '#3f63ad', G: '#2a437f', w: '#ffd23f' }));
  SPR.dragon = mkf(DRAGON_ROWS); SPR.dragonFree = mkf(DRAGON_ROWS, { w: '#7fd0c0', r: '#ffd23f' });
  SPR.viper = mkf(SNAKE_ROWS, { g: '#8a9a4a', G: '#5f6e30' });
  SPR.bogtoad = mkf(TOAD_ROWS, { g: '#6a5a8a', G: '#463a59', w: '#c9a7e0' });
  SPR.mosquito = mkf(HOPPER_ROWS, { g: '#4a4458', G: '#2e2539' });
  SPR.python = scale2(mkf(SNAKE_ROWS, { g: '#5a4a2a', G: '#3a2b14', w: '#f2c443' }));
  SPR.serpent = scale2(mkf(SNAKE_ROWS, { g: '#f4efe3', G: '#cdc5b6', w: '#d8503f', r: '#d8503f' }));
  SPR.serpentFree = scale2(mkf(SNAKE_ROWS, { g: '#f4efe3', G: '#cdc5b6', w: '#1c1728', r: '#ee96a4' }));
  /* 사람들: 본디 그림에 빛깔만 바꾼다 */
  SPR.chief4 = mk(ELDER, { w: '#b9a7d9', W: '#7f6fa8' }); SPR.shop4 = mk(P_DOWN, { y: '#f4efe3', w: '#6f7fb0', W: '#4a5788', b: '#2e2539', B: '#1c1728' }); SPR.rest4 = mk(JUMO, { g: '#cfe0ff', G: '#8fb8ff', r: '#6f7fb0', R: '#4a5788' });
  SPR.chief5 = mk(ELDER, { w: '#7fd0c0', W: '#4a9f93' }); SPR.shop5 = mk(P_DOWN, { y: '#f2c443', w: '#4a9f93', W: '#2f6f66', b: '#22386b', B: '#1c1728' }); SPR.rest5 = mk(JUMO, { g: '#a9d6f4', G: '#4f93d6', r: '#f4efe3', R: '#cdc5b6' });
  SPR.chief6 = mk(ELDER, { w: '#a9b25a', W: '#6f7a3c' }); SPR.shop6 = mk(P_DOWN, { y: '#5a3a22', w: '#8a9a4a', W: '#5f6e30', b: '#412a1e', B: '#2a1f1a' }); SPR.rest6 = mk(JUMO, { g: '#c9a25a', G: '#8f6a3e', r: '#62a655', R: '#3e7c45' });
  /* 지킴이 탈: 16x16 그림과 얼굴 덧그림 */
  const maskOf = (id, ico, face, swap) => {
    SPR.mask[id] = outline(mkf(ico, swap), line);
    const f = mkf(face, swap), half = cv(5, 6);
    half.getContext('2d').drawImage(f, -5, 0);
    SPR.maskFace[id] = { down: f, right: half, left: flipX(half) };
  };
  maskOf('moonrabbit', ['...ww....ww.....', '..wppw..wppw....', '..wppw..wppw....', '..wppw..wppw....', '..wwwwwwwwww....', '.waaaaaaaaaaw...', '.wakkaaaakkaw...', '.warkaaaakraw...',
    '.waaaakkaaaaw...', '.waakaaaakaaw...', '.wwaakkkkaaww...', '..wwwwwwwwww....', '................', '................', '................', '................'],
  ['aaaaaaaaaa', 'akkaaaakka', 'arkaaaakra', 'aaaakkaaaa', 'aakaaaakaa', '.aakkkkaa.']);
  maskOf('dragon', ['.yy..........yy.', '.yyy........yyy.', '..yyccccccccyy..', '..cccccccccccc..', '..cwwwwwwwwwwc..', '..cwkkwwwwkkwc..', '..cwrkwwwwkrwc..', '..cwwwwppwwwwc..',
    '.ycwwkkkkkkwwcy.', 'yyccwwwwwwwwccyy', '...cccccccccc...', '....cccccccc....', '................', '................', '................', '................'],
  ['cwwwwwwwwc', 'cwkkwwkkwc', 'cwrkwwkrwc', 'cwwwppwwwc', 'ywkkkkkkwy', '.cwwwwwwc.']);
  maskOf('serpent', ['................', '....wwwwwwww....', '...wwwwwwwwww...', '..wwwwwwwwwwww..', '..wwkkwwwwkkww..', '..wwrkwwwwkrww..', '..wwwwwwwwwwww..', '..wwwwkwwkwwww..',
    '...wwwwwwwwww...', '....wwwrrwwww...', '.....wwrrww.....', '.......rr.......', '......r..r......', '................', '................', '................'],
  ['wwwwwwwwww', 'wkkwwwwkkw', 'wrkwwwwkrw', 'wwwkwwkwww', 'wwwwrrwwww', '.wwwrrwww.']);
})();
