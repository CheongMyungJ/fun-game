/* 해무리뎐 · 도트 6: 새벽재, 까막나루, 복고개, 열세 번째 자리 */

const CENTI_ROWS = ['................', '.k.k............', '..kkk...........', '.krrrkkkkkkkkk..', 'krkrrrRrrRrrRrk.', '.krrrRrrRrrRrrrk', '..kkkkkkkkkkkkk.', '..y.y.y.y.y.y.y.', '................'];
const OWL_ROWS = [
  '................', '..kk........kk..', '.kttk......kttk.', '.ktttkkkkkktttk.', '.kttttttttttttk.', '.ktwwwttttwwwtk.', '.ktwkwttttwkwtk.', '.ktwwwtyytwwwtk.',
  '.kTtttyyyytttTk.', '.kTTttttttttTTk.', '..kTTtwtwtwTTk..', '...kTtwtwtwTk...', '....kkykkykk....', '.....yy..yy.....'
];
const ROOSTER_ROWS = [
  '..........rr.rr...........', '.........rrrrrrr..........', '.........krrrrrk..........', '........kkkkkkkkk.........', '.......kwwwwwwwwwk........', '......kwwwwwwwwwwwk.......', '......kwkkwwwwwkkwk.......',
  '......kwrkwwwwwkrwk.......', '......kwwwwyyywwwwk.......', '......kwwwyyyyywwwk.......', '.......kwwwyyywwwk........', '.......krrwwwwwrrk........', '........krrkkkrrk.........', '......kkkyyyyyyykkk.......',
  '....kkyyyyyyyyyyyyykk.....', '...kyyyYyyyyyyyyyYyyyk....', '..kyyYYyyyyyyyyyyyYYyyk.kk', '..kyYYyyyyyyyyyyyyyYYykkbk', '..kyYyyyyyyyyyyyyyyyYykbbk', '..kyyyyyyyyyyyyyyyyyyykgbk', '...kyyyyyyyyyyyyyyyyykggk.',
  '....kkyyyyyyyyyyyyykkgkk..', '......kkkyykkkyykkk.kk....', '........kyyk.kyyk.........', '........kyyk.kyyk.........', '.......kyyyk.kyyyk........', '......kkykkk.kkkykk.......', '..........................'
];
const DOG_ROWS = [
  '............................', '....kkkk..........kkkk......', '...kTTTTkkkkkkkkkkTTTTk.....', '...kTTttttttttttttttTTk.....', '..kTtttttttttttttttttTk.....', '..kTttwwwwwwwwwwwwwwtTk.....',
  '..kTtwwkkwwwwwwwwkkwwtk.....', '..kttwwrkwwwwwwwwkrwwtk.....', '..kttwwwwwwkkkkwwwwwwtk.....', '..ktttwwwwwkppkwwwwwttk.....', '...kttttwwwwkkwwwwttttk.....', '...ktTtttttttttttttTtk......',
  '..kkttTttttttttttttTttkk....', '.ktttttttTttttttTtttttttk...', '.kttTtttttttttttttttTtttk...', '.kttttttTttttttttTttttttkkk.', '.ktTttttttttttttttttttTtkttk', '.kttttTttttttttttttTttttkttk',
  '..kttttttttttttttttttttk.kk.', '..ktttkkkkkkkkkkkkkktttk....', '..kttk..............kttk....', '..kTTk..............kTTk....', '..kkkk..............kkkk....', '............................'
];
const PIG_ROWS = [
  '............................', '....kk................kk....', '...kppk..............kppk...', '...kpPpkkkkkkkkkkkkkkpPpk...', '....kkppppppppppppppppkk....', '....kpwwwwwwwwwwwwwwwwpk....',
  '....kpwwkkwwwwwwwwkkwwpk....', '....kpwwrkwwwwwwwwkrwwpk....', '....kpwwwwwkkkkkkwwwwwpk....', '....kpwwwwkPPPPPPkwwwwpk....', '....kppwwwkPkPPkPkwwwppk....', '.....kppwwwkkkkkkwwwppk.....',
  '...kkkpppppppppppppppkkk....', '..kppppppppppppppppppppppk..', '.kpppPpppppppppppppppPppppk.', '.kppppppppPppppPpppppppppk..', '.kpppppppppppppppppppppppk..', '.kppPppppppppppppppppPpppk..',
  '..kppppppppppppppppppppppk..', '...kppppkkkkkkkkkkkkppppk...', '...kPPPk............kPPPk...', '...kkkkk............kkkkk...', '............................', '............................'
];
const CAT_ROWS = [
  '............................', '....kk..............kk......', '...khhk............khhk.....', '...khHhk..........khHhk.....', '...khhhhkkkkkkkkkkhhhhk.....', '...khhhhhhhhhhhhhhhhhhk.....',
  '..khhhhhhhhhhhhhhhhhhhhk....', '..khhyyyhhhhhhhhhhyyyhhk....', '..khykkyyhhhhhhhhyykkyhk....', '..khykkyyhhhhhhhhyykkyhk....', '..khhyyyhhhhpphhhhyyyhhk....', '..khhhhhhhhkppkhhhhhhhhk....',
  '...khhhwhhkhkkhkhhwhhhk.....', '....khhhhhhkkkkhhhhhhk......', '.....kkhhhhhhhhhhhhkk.......', '....kkhhhhhhhhhhhhhhkk......', '...khhhhhHhhhhhhHhhhhhk.....', '..khhhhhhhhhhhhhhhhhhhhk....',
  '..khhhHhhhhhhhhhhhhHhhhk.kk.', '..khhhhhhhhhhhhhhhhhhhhkkhhk', '..khhhhhhhhhhhhhhhhhhhhkhhk.', '...khhhhkkkkkkkkkkhhhhkhhk..', '...khwwk..........kwwhkkk...', '...kkkkk..........kkkkk.....',
  '............................', '............................'
];
const CATPAL_ROWS = [
  '................', '...k.....k......', '..khk...khk.....', '..khhkkkhhk.....', '..khhhhhhhk.....', '..khyhhhyhk..kk.', '..khhhphhhk.khk.', '...khhhhhk..khk.',
  '..kkhhhhhkkkhk..', '.khhhhhhhhhhk...', '.khhhhhhhhhk....', '.khkhhhhkhk.....', '.kkk.kkk.kk.....', '................'
];

(function buildSprites7() {
  const line = '#1c1728';
  SPR.centi = mkf(CENTI_ROWS); SPR.bigcenti = scale2(mkf(CENTI_ROWS, { r: '#9068c0', R: '#5f4290', y: '#f2c443' }));
  SPR.owl = mkf(OWL_ROWS); SPR.crow = mkf(OWL_ROWS, { t: '#3a3352', T: '#1c1728', w: '#f4efe3', y: '#f2c443' });
  SPR.shade = outline(mk(WISP, { A: '#463a59', a: '#2e2539', w: '#d8503f' }), '#0d0a14');
  SPR.rooster = mkf(ROOSTER_ROWS); SPR.roosterFree = mkf(ROOSTER_ROWS, { w: '#f2c443', r: '#d8503f' });
  SPR.yagwang = alpha(mk(CHILD, { y: '#1c1728', h: '#1c1728', s: '#b8f2c0', S: '#7fd08a', g: '#3e7c45', G: '#2b5a33', r: '#9fe08f', w: '#eaffea', p: '#7fd08a', k: '#14403c' }), 0.85);
  SPR.ferryman = alpha(mk(P_DOWN, { y: '#a3a8ad', h: '#33343f', H: '#4a4f5c', s: '#c9d6e0', S: '#9fb4c4', w: '#4a4f5c', W: '#33343f', b: '#22386b', B: '#1c1728', r: '#a3a8ad', p: '#9fb4c4' }), 0.88);
  SPR.bulga = scale2(mkf(BOAR_ROWS, { t: '#7f8791', T: '#33343f', w: '#f2c443' }));
  SPR.dog = mkf(DOG_ROWS, { t: '#e9dcc0', T: '#b8a886' }); SPR.dogFree = mkf(DOG_ROWS, { t: '#e9dcc0', T: '#b8a886', w: '#f4ead2', r: '#1c1728' });
  SPR.sapsal = mkf(WOLF_ROWS, { e: '#e9dcc0', E: '#b8a886', w: '#1c1728' });
  SPR.golddok = mk(DOK, { c: '#f2c443', C: '#c48f27', y: '#d8503f', Y: '#9a2e2c' });
  SPR.marketpig = mkf(BOAR_ROWS, { t: '#ee96a4', T: '#c96a80' });
  SPR.darkling = alpha(mk(JUMO, { h: '#0d0a14', s: '#463a59', S: '#2e2539', g: '#2e2539', G: '#1c1728', r: '#1c1728', R: '#0d0a14', w: '#d8503f', p: '#463a59', k: '#0d0a14' }), 0.86);
  SPR.goldtoad = scale2(mkf(TOAD_ROWS, { g: '#f2c443', G: '#c48f27', w: '#fff1a8' }));
  SPR.pig = mkf(PIG_ROWS); SPR.pigFree = mkf(PIG_ROWS, { w: '#f7b7c8', r: '#1c1728' });
  SPR.cat = mkf(CAT_ROWS, { H: '#5f4290', w: '#f4efe3' }); SPR.catFree = mkf(CAT_ROWS, { H: '#54446a', w: '#f4efe3' });
  SPR.catpal = mkf(CATPAL_ROWS);
  SPR.chief10 = mk(ELDER, { w: '#f7b7c8', W: '#c96a80' }); SPR.shop10 = mk(P_DOWN, { y: '#d8503f', w: '#dcc2a0', W: '#a3876a', b: '#7a522d', B: '#5a3a22' }); SPR.rest10 = mk(JUMO, { g: '#f2c443', G: '#c48f27', r: '#d8503f', R: '#9a2e2c' });
  SPR.chief11 = mk(ELDER, { w: '#6c7280', W: '#4a4f5c' }); SPR.shop11 = mk(P_DOWN, { y: '#a3a8ad', w: '#3f4a6a', W: '#2a3350', b: '#1c1728', B: '#0d0a14' }); SPR.rest11 = mk(JUMO, { g: '#5f7a72', G: '#3a524c', r: '#a3a8ad', R: '#6c7280' });
  SPR.chief12 = mk(ELDER, { w: '#f2c443', W: '#c48f27' }); SPR.shop12 = mk(P_DOWN, { y: '#f2c443', w: '#d8503f', W: '#9a2e2c', b: '#412a1e', B: '#2a1f1a' }); SPR.rest12 = mk(JUMO, { g: '#ee96a4', G: '#c96a80', r: '#f2c443', R: '#c48f27' });
  const maskOf = (id, ico, face, swap) => {
    SPR.mask[id] = outline(mkf(ico, swap), line);
    const f = mkf(face, swap), half = cv(5, 6);
    half.getContext('2d').drawImage(f, -5, 0);
    SPR.maskFace[id] = { down: f, right: half, left: flipX(half) };
  };
  maskOf('rooster', ['......rr.rr.....', '.....rrrrrrr....', '....wwwwwwwww...', '...wwwwwwwwwww..', '...wkkwwwwwkkw..', '...wrkwwwwwkrw..', '...wwwwyyywwww..', '...wwwyyyyywww..',
    '....wwwyyywww...', '....rrwwwwwrr...', '.....rrwwwrr....', '................', '................', '................', '................', '................'],
  ['wwwwwwwwww', 'wkkwwwwkkw', 'wrkwwwwkrw', 'wwwyyyywww', 'rwwwyywwwr', '.rrwwwwrr.']);
  maskOf('dog', ['................', '..tt........tt..', '.tttt......tttt.', '.ttwwwwwwwwwwtt.', '.twwwwwwwwwwwwt.', '.twkkwwwwwwkkwt.', '.twrkwwwwwwkrwt.', '.twwwwwkkwwwwwt.',
    '..twwwkppkwwwt..', '..ttwwwkkwwwtt..', '...tttttttttt...', '................', '................', '................', '................', '................'],
  ['twwwwwwwwt', 'wkkwwwwkkw', 'wrkwwwwkrw', 'wwwwkkwwww', 'twwkppkwwt', '.ttwkkwtt.'], { t: '#e9dcc0' });
  maskOf('pig', ['................', '..pp........pp..', '.pPpp......ppPp.', '..ppwwwwwwwwpp..', '..pwwwwwwwwwwp..', '..pwkkwwwwkkwp..', '..pwrkwwwwkrwp..', '..pwwwkkkkwwwp..',
    '..pwwkPPPPkwwp..', '..ppwkPkkPkwpp..', '...ppwkkkkwpp...', '....pppppppp....', '................', '................', '................', '................'],
  ['pwwwwwwwwp', 'pkkwwwwkkp', 'prkwwwwkrp', 'pwwkkkkwwp', 'pwkPPPPkwp', '.pwkkkkwp.']);
  const halo = ['................', '.....yyyyyy.....', '...yyYYYYYYyy...', '..yyY......Yyy..', '.yyY..wwww..Yyy.', '.yY..wwwwww..Yy.', '.yY.wwkwwkww.Yy.', '.yY.wwwwwwww.Yy.',
    '.yY..wwkkww..Yy.', '.yyY..wwww..Yyy.', '..yyY......Yyy..', '...yyYYYYYYyy...', '.....yyyyyy.....', '................', '................', '................'];
  const hface = ['yyyyyyyyyy', 'ywkwwwwkwy', 'ywwwwwwwwy', 'ywwwkkwwwy', 'yywwwwwwyy', '.yyyyyyyy.'];
  maskOf('halo', halo, hface); maskOf('halo2', halo.map((r, y) => (y === 2 || y === 3 ? r.replace('yyY', 'y.Y') : r)), hface, { y: '#cfe0ff', Y: '#8fb8ff' });
  SPR.skill.storm = outline(padded(mkf(SKILL_ROWS.dash, { w: '#ff8f80', r: '#ffd23f' }), 2), line);
  SPR.skill.arrowrain = outline(padded(mkf(SKILL_ROWS.volley, { e: '#8fb8ff', y: '#ffffff' }), 2), line);
  SPR.skill.jakdu = outline(padded(mkf(SKILL_ROWS.purge, { w: '#ffd23f' }), 2), line);
  SPR.skill.pangut = outline(padded(mkf(SKILL_ROWS.gong, { y: '#ff8f80', Y: '#d8503f', t: '#f2c443' }), 2), line);
})();
