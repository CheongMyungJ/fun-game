/* 해무리뎐 · 도트 5: 바람벌, 구름재, 재주골 */

const HORSE_ROWS = [
  '............................', '......kk..........kk........', '.....kwwk........kwwk.......', '.....kwwkkkkkkkkkkwwk.......', '.....kwMMMMMMMMMMMMwk.......', '....kMMwwwwwwwwwwwwMMk......',
  '....kMwwwwwwwwwwwwwwMk......', '....kMwwkkwwwwwwkkwwMk......', '....kMwwrkwwwwwwkrwwMk......', '....kMwwwwwwwwwwwwwwMk......', '.....kwwwwwwwwwwwwwwk.......', '.....kwwwwkwwwwkwwwwk.......',
  '......kwwwwwwwwwwwwk........', '......kwwwkkkkkkwwwk........', '.......kkkwwwwwwkkk.........', '...kkkkeeekkkkkkeeekkkk.....', '..keeeeeeeeeeeeeeeeeeeek....', '.keeeeeeeeeeeeeeeeeeeeeek...',
  '.keeEeeeeeeeeeeeeeeeeEeek...', '.keeEeeeeeeeeeeeeeeeeEeekkk.', '.keeeEEeeeeeeeeeeeeEEeeekMMk', '..keeeekkkkkkkkkkkkeeeek.kMk', '..keeek............keeek..k.', '..kTTTk............kTTTk....',
  '..kkkkk............kkkkk....', '............................'
];
const SHEEP_ROWS = [
  '............................', '.......kkkkkkkkkkkk.........', '.....kkwwwwwwwwwwwwkk.......', '....kwwwwwwwwwwwwwwwwk......', '..kkkwwwwwwwwwwwwwwwwkkk....', '.kyykwwaaaaaaaaaaaawwkyyk...',
  'kyYykwaakkaaaaaakkaawkyYyk..', 'kyYykwaarkaaaaaakraawkyYyk..', '.kyykwaaaaaaaaaaaaaawkyyk...', '..kkkwaaaaakkkkaaaaawkkk....', '....kwwaaaaakkaaaaawwk......', '...kwwwwaaaaaaaaaawwwwk.....',
  '..kwwwwwwwwwwwwwwwwwwwwk....', '.kwwwwwwwwwwwwwwwwwwwwwwk...', '.kwwWwwwwwwwwwwwwwwwwWwwk...', '.kwwwwwwwWwwwwwwWwwwwwwwk...', '.kwwwwwwwwwwwwwwwwwwwwwwk...', '..kwwwWwwwwwwwwwwwwWwwwk....',
  '...kwwwwwwwwwwwwwwwwwwk.....', '....kkwwkkkkkkkkkkwwkk......', '.....kkkk........kkkk.......', '.....kMMk........kMMk.......', '.....kkkk........kkkk.......', '............................'
];
const GOAT_ROWS = [
  '................', '................', '...........kk.k.', '..........kykkyk', '..........kkwwk.', '....kkkkkkkwwwwk', '..kkwwwwwwwwwkwk', '.kwwwwwwwwwwwwwk',
  'kwwwwwwwwwwwkwk.', 'kWwwwwwwwwwwkk..', '.kWwwwwwwwwwk...', '..kwkkkkkkwwk...', '..kwk....kwk....', '..kkk....kkk....', '................', '................'
];
const WHIRL_ROWS = [
  '................', '..aaaaaaaaaaaa..', '.aAAaaaaaaaAAa..', '..aaaaAAAaaaa...', '...aAAaaaaAAa...', '....aaaaaaaa....', '....aAAaaAAa....', '.....aaaaaa.....',
  '.....aAAaa......', '......aaaa......', '......aAa.......', '.......aa.......', '.......a........', '................'
];
const MONKEY_ROWS = [
  '................', '....kkkkkkkk....', '...kttttttttk...', '.kkktssssssttkk.', 'kssktskssksttssk', 'kssktssssssttssk', '.kkktsskksstkkk.', '...ktssssssttk..', '....kkssssskk...',
  '...kttkkkkkttk..', '..kttttttttttk..', '.kttkttsstttkttk', '.ktkkttsstttkktk', '.kk.kttttttk.kkk', '....kttkkttk..kt', '....kttk.kttk.kt', '....kkkk.kkkk.kk', '................'
];

(function buildSprites6() {
  const line = '#1c1728';
  SPR.wilddog = mkf(WOLF_ROWS, { e: '#c9a25a', E: '#8f6a3e' });
  SPR.whirl = outline(mkf(WHIRL_ROWS, { a: '#f1e9d2', A: '#c9b27a' }), '#8f7a4a');
  SPR.bandit = mk(P_DOWN, { y: '#d8503f', w: '#4a4458', W: '#2e2539', b: '#7a522d', B: '#5a3a22', r: '#f2c443' });
  SPR.banditboss = scale2(mk(P_DOWN, { y: '#f2c443', w: '#9a2e2c', W: '#6a1f1f', b: '#2e2539', B: '#1c1728', r: '#f4efe3' }));
  SPR.horse = mkf(HORSE_ROWS, { e: '#cfe0ff', E: '#8fb8ff', M: '#3f63ad', T: '#22386b' });
  SPR.horseFree = mkf(HORSE_ROWS, { e: '#cfe0ff', E: '#8fb8ff', M: '#3f63ad', T: '#22386b', w: '#eaf2ff', r: '#1c1728' });
  SPR.snowrabbit = mkf(RABBIT_ROWS, { w: '#ffffff', W: '#cfe0ff' });
  SPR.goat = mkf(GOAT_ROWS, { w: '#cdc5b6', W: '#8d867b' });
  SPR.biggoat = scale2(mkf(GOAT_ROWS, { w: '#f4efe3', W: '#a3a8ad', y: '#3f63ad' }));
  SPR.snowmaid = alpha(mk(JUMO, { h: '#dfe6ee', H: '#ffffff', s: '#eaf6ff', S: '#bfe0fa', g: '#ffffff', G: '#cfe0ff', r: '#cfe0ff', R: '#8fb8ff', w: '#ffffff', p: '#8fb8ff', k: '#4a5788' }), 0.88);
  SPR.sheep = mkf(SHEEP_ROWS); SPR.sheepFree = mkf(SHEEP_ROWS, { a: '#f6d2aa', r: '#1c1728' });
  SPR.monkey = mkf(MONKEY_ROWS);
  SPR.acornmonkey = mkf(MONKEY_ROWS, { t: '#8f6a3e', s: '#f1dcae' });
  SPR.wasp = mkf(HOPPER_ROWS, { g: '#f2c443', G: '#1c1728' });
  SPR.whitemonkey = scale2(mkf(MONKEY_ROWS, { t: '#f4efe3', s: '#ee96a4' }));
  SPR.monkeyking = scale2(mkf(MONKEY_ROWS, { t: '#f2c443', s: '#f4efe3' }));
  SPR.monkeykingFree = scale2(mkf(MONKEY_ROWS, { t: '#f2c443', s: '#f6d2aa' }));
  SPR.chief7 = mk(ELDER, { w: '#e0d08c', W: '#ad9b58' }); SPR.shop7 = mk(P_DOWN, { y: '#3f63ad', w: '#c9a25a', W: '#8f6a3e', b: '#412a1e', B: '#2a1f1a' }); SPR.rest7 = mk(JUMO, { g: '#e0d08c', G: '#ad9b58', r: '#d8503f', R: '#9a2e2c' });
  SPR.chief8 = mk(ELDER, { w: '#ffffff', W: '#cfe0ff' }); SPR.shop8 = mk(P_DOWN, { y: '#f4efe3', w: '#8fb8ff', W: '#4a5788', b: '#f4efe3', B: '#cdc5b6' }); SPR.rest8 = mk(JUMO, { g: '#ffffff', G: '#cfe0ff', r: '#8fb8ff', R: '#4a5788' });
  SPR.chief9 = mk(ELDER, { w: '#e08a3c', W: '#b5562a' }); SPR.shop9 = mk(P_DOWN, { y: '#62a655', w: '#b5562a', W: '#7a3a12', b: '#412a1e', B: '#2a1f1a' }); SPR.rest9 = mk(JUMO, { g: '#f2c443', G: '#c48f27', r: '#b5562a', R: '#7a3a12' });
  const maskOf = (id, ico, face, swap) => {
    SPR.mask[id] = outline(mkf(ico, swap), line);
    const f = mkf(face, swap), half = cv(5, 6);
    half.getContext('2d').drawImage(f, -5, 0);
    SPR.maskFace[id] = { down: f, right: half, left: flipX(half) };
  };
  maskOf('horse', ['...ww......ww...', '...ww......ww...', '..bbwwwwwwwwbb..', '..bwwwwwwwwwwb..', '..bwkkwwwwkkwb..', '..bwrkwwwwkrwb..', '..bwwwwwwwwwwb..', '...wwwwwwwwww...',
    '...wwwkwwkwww...', '....wwwwwwww....', '....wwkkkkww....', '.....wwwwww.....', '................', '................', '................', '................'],
  ['bwwwwwwwwb', 'bkkwwwwkkb', 'brkwwwwkrb', 'wwwwwwwwww', 'wwkwwwwkww', '.wwkkkkww.']);
  maskOf('sheep', ['................', '..yy........yy..', '.yYyywwwwwwyyYy.', '.yYywaaaaaawyYy.', '..yyaaaaaaaayy..', '...akkaaaakka...', '...arkaaaakra...', '...aaaaaaaaaa...',
    '...aaaakkaaaa...', '....aaakkaaa....', '.....aaaaaa.....', '................', '................', '................', '................', '................'],
  ['aaaaaaaaaa', 'akkaaaakka', 'arkaaaakra', 'aaaaaaaaaa', 'aaaakkaaaa', '.aaakkaaa.']);
  maskOf('monkeyking', ['................', '....yyyyyyyy....', '...yyyyyyyyyy...', '.wwywwwwwwwwyww.', '.wwywkkwwkkwyww.', '..yywrkwwkrwyy..', '...ywwwwwwwwy...', '...ywwwkkwwwy...',
    '...yywwwwwwyy...', '....ywrrrrwy....', '.....yyyyyy.....', '................', '................', '................', '................', '................'],
  ['ywwwwwwwwy', 'ywkkwwkkwy', 'ywrkwwkrwy', 'ywwwkkwwwy', 'yywrrrrwyy', '.yyyyyyyy.']);
})();
