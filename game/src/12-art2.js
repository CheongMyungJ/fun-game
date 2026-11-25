/* 해무리뎐 · 도트: 범바위골, 낚시 */

const WOLF_ROWS = [
  '................', '................', '................', '............k.k.', '...........kekek', '..........keeeek', '.kk....kkkeeekek', 'keekkkkeeeeeeeew',
  'kEeeeeeeeeeeeekk', '.kEeeeeeeeeeek..', '..keeEeeeEeek...', '..kek.kek.kek...', '..kek.kek.kek...', '..kk..kk..kk....', '................', '................'
];
const BOAR_ROWS = [
  '................', '................', '................', '................', '....kkkkkkk.....', '..kkTTTTTTTkk...', '.kTTtttttttTTkk.', 'kTtttttttttttkTk',
  'kTttttttttttkttw', 'kTtttttttttttttw', '.kTttttttttttkk.', '..kTtkkkkkTtk...', '..ktk.....ktk...', '..kkk.....kkk...', '................', '................'
];
const TIGER_ROWS = [
  '............................',
  '....kkk..............kkk....',
  '...kooOk............kOook...',
  '...koookkkkkkkkkkkkkkoook...',
  '....kkooooooooooooooookk....',
  '....koowwwwwwwwwwwwwwook....',
  '....kowwkkkwwwwwwkkkwwok....',
  '....kowwrkkwwwwwwkkrwwok....',
  '....kowwwwwwwkkwwwwwwwok....',
  '....kowwwwwwkppkwwwwwwok....',
  '....kowkwwkkkkkkkkwwkwok....',
  '....kookwwwwwwwwwwwwkook....',
  '.....kooookkkkkkkkooook.....',
  '...kkkoooooooooooooooookkk..',
  '..kooooKoooKoooKoooKoooook..',
  '..koooooooooooooooooooooook.',
  '..kooKoooooowwwwoooooKooook.',
  '..koooooKoowwwwwwooKooooook.',
  '..kooKoooowwwwwwwwooooKoook.',
  '..kooooooowwwwwwwwoooooook..',
  '...koookkkkwwwwwwkkkkoook...',
  '...kwwwk...kkkkkk...kwwwk...',
  '...kwkwk............kwkwk...',
  '...kkkkk............kkkkk...',
  '............................',
  '............................'
];
const HOOK_ROWS = [
  '................', '.........tt.....', '........t..t....', '.......t....w...', '......t.....w...', '.....t......w...', '....t.......w...', '...t........w...',
  '..t.........w...', '.t..........w...', '............w...', '..........e.w...', '..........e.w...', '..........eee...', '................', '................'
];
const THREAD_ROWS = ['..........', '..aaaaa...', '.aAaaaAa..', '.aaAAAaa..', '.aAaaaAa..', '..aaaaa.a.', '.......a..'];

(function buildSprites2() {
  const line = '#1c1728', ORANGE = { o: '#f08a3c', O: '#b8602a' };
  SPR.wolf = mkf(WOLF_ROWS); SPR.boar = mkf(BOAR_ROWS);
  SPR.jangsan = scale2(mkf(WOLF_ROWS, { e: '#f4efe3', E: '#cdc5b6', w: '#d8503f' }));
  SPR.chang = alpha(mk(JUMO, { h: '#1c1728', s: '#d9e6dc', S: '#a9c4b4', g: '#f4efe3', G: '#cdc5b6', r: '#f4efe3', R: '#cdc5b6', w: '#f4efe3', p: '#d8503f', k: '#2e3a34' }), 0.85);
  SPR.tiger = mkf(TIGER_ROWS, ORANGE);
  SPR.tigerFree = mkf(TIGER_ROWS, Object.assign({ w: '#f6d2aa', r: '#1c1728' }, ORANGE));
  SPR.hunter = mk(P_DOWN, { y: '#7a522d', w: '#9a7850', W: '#6a4c30', b: '#3e7c45', B: '#2b5a33', r: '#f4efe3' });
  SPR.herbwife = mk(JUMO, { h: '#a3a8ad', H: '#cdd2d6', g: '#62a655', G: '#3e7c45', r: '#7a522d', R: '#5a3a22' });
  SPR.hunter2 = mk(P_DOWN, { y: '#d8503f', w: '#6c7280', W: '#4a4f5c', b: '#7a522d', B: '#5a3a22' });
  SPR.ui.hook = outline(mkf(HOOK_ROWS), line);
  SPR.mat.pelt = outline(mkf(MAT_ROWS.hide, { t: '#a3a8ad', T: '#6c7280' }), line);
  SPR.mat.thread = outline(mkf(THREAD_ROWS), line);
  SPR.mat.mane = outline(mkf(MAT_ROWS.tail, { p: '#f4efe3', P: '#cdc5b6' }), line);
  SPR.mat.tusk = outline(mkf(MAT_ROWS.horn, { y: '#f4efe3', Y: '#cdc5b6' }), line);
  SPR.mat.tigerm = outline(mkf(MAT_ROWS.bell, { y: '#f08a3c', Y: '#b8602a' }), line);
  SPR.mat.jerky = outline(mkf(MAT_ROWS.hide, { t: '#9a2e2c', T: '#6a1f1f' }), line);
  SPR.fish = {
    f1: SPR.mat.fish, f2: outline(mkf(MAT_ROWS.fish, { b: '#f08a3c', B: '#b8602a' }), line),
    f3: outline(mkf(MAT_ROWS.fish, { b: '#6c7280', B: '#33343f' }), line), f4: outline(mkf(MAT_ROWS.fish, { b: '#ffd23f', B: '#f2a23f' }), line),
    grill: outline(mkf(MAT_ROWS.fish, { b: '#ad7842', B: '#7a522d' }), line), juk: SPR.mat.rice
  };
  const ico = ['................', '.oo..........oo.', '.oOo........oOo.', '..oooooooooooo..', '..oKoooKKoooKo..', '..oowkooookwoo..', '..oowkooookwoo..', '..oooooppooooo..',
    '..wwoookkooww...', '..wwwkwkkwkwww..', '...wwwwwwwwww...', '....owwwwwwo....', '.....oooooo.....', '................', '................', '................'];
  const face = mkf(['oKooKKooKo', 'owkoooowko', 'owkoooowko', 'oooppppooo', 'wwkwkkwkww', '.wwwwwwww.'], ORANGE), half = cv(5, 6);
  half.getContext('2d').drawImage(face, -5, 0);
  SPR.mask.tiger = outline(mkf(ico, ORANGE), line);
  SPR.maskFace.tiger = { down: face, right: half, left: flipX(half) };
  const chang = mkf(['wwwwwwwwww', 'wkkwwwwkkw', 'wrkwwwwkrw', 'wwwwwwwwww', 'wwwkkkkwww', '.wwwwwwww.']), h2 = cv(5, 6);
  h2.getContext('2d').drawImage(chang, -5, 0);
  SPR.mask.chang = outline(padded(scale2(chang), 0), line);
  SPR.maskFace.chang = { down: chang, right: h2, left: flipX(h2) };
})();

/* 눈 덮인 고을: 그림의 위쪽 가장자리에 눈을 얹는다 */
function snowcap(src) {
  const c = cv(src.width, src.height), g = c.getContext('2d'), w = c.width, h = c.height, r = mulberry(w * 31 + h);
  g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, w, h), a = d.data;
  for (let x = 0; x < w; x++) for (let y = 0; y < h * 0.72; y++) {
    if (a[(y * w + x) * 4 + 3] === 0) continue;
    const n = 2 + (r() * 3 | 0);
    for (let k = 1; k <= n && y + k < h; k++) {
      const j = ((y + k) * w + x) * 4;
      if (!a[j + 3]) break;
      const edge = k === n;
      a[j] = edge ? 200 : 255; a[j + 1] = edge ? 216 : 255; a[j + 2] = edge ? 230 : 255;
    }
    break;
  }
  g.putImageData(d, 0, 0);
  return c;
}
function caveMouth() {
  const c = cv(22, 20), g = c.getContext('2d'), q = pen(g), r = mulberry(77);
  blob(g, 11, 11, 10.5, 8.5, ['#4a4f5c', '#7f8791', '#a3a8ad'], r);
  q(6, 8, 10, 12, '#0d0a14'); q(7, 6, 8, 2, '#0d0a14'); q(8, 5, 6, 1, '#0d0a14');
  q(7, 17, 3, 1, '#2a1f1a'); q(12, 15, 2, 1, '#2a1f1a'); q(4, 18, 3, 2, '#6c7280'); q(16, 17, 3, 3, '#6c7280');
  return outline(c, '#1c1728');
}
(function buildSprites3() {
  SPR.pinesSnow = SPR.pines.map(snowcap); SPR.leafiesSnow = SPR.leafies.map(snowcap);
  SPR.rockSnow = snowcap(SPR.rock); SPR.houseSnow = SPR.house.map(snowcap); SPR.innSnow = SPR.inn.map(snowcap);
  SPR.cave = caveMouth();
  SPR.gobl = mk(DOK, { c: '#9f7fd0', C: '#6a4c9c', y: '#f2c443', Y: '#c48f27' });
  SPR.mat.token = mk(COIN, { y: '#7fe7d8', Y: '#34877f' });
})();
