/* 해무리뎐 · 도트 3: 철 따라 바뀌는 나무, 텃밭 작물, 먹을 것, 길동무 */

/* 빛깔을 통째로 바꾸고, 원하면 일부 점에 다른 빛깔을 흩뿌린다 */
function recolor(src, map, sprinkle) {
  const c = cv(src.width, src.height), g = c.getContext('2d'), r = mulberry(src.width * 7 + src.height);
  g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const from = Object.keys(map).map(hex), to = Object.keys(map).map((k) => hex(map[k])), sp = sprinkle ? sprinkle.cols.map(hex) : null;
  for (let i = 0; i < a.length; i += 4) {
    if (!a[i + 3]) continue;
    for (let k = 0; k < from.length; k++) {
      if (a[i] !== from[k][0] || a[i + 1] !== from[k][1] || a[i + 2] !== from[k][2]) continue;
      let t = to[k];
      if (sp && r() < sprinkle.p) t = sp[Math.floor(r() * sp.length)];
      a[i] = t[0]; a[i + 1] = t[1]; a[i + 2] = t[2];
      break;
    }
  }
  g.putImageData(d, 0, 0);
  return c;
}
const LEAF_GREEN = ['#3f8a45', '#5cab52', '#93d36c'];
const same = (cols) => { const m = {}; LEAF_GREEN.forEach((k, i) => { m[k] = cols[i]; }); return m; };

/* 밭에서 자라는 것: 흙 두둑 위에 자람새에 따라 다르게 그린다 */
function cropSprite(kind, stage) {
  const c = cv(16, 16), g = c.getContext('2d'), q = pen(g);
  q(0, 3, 16, 13, '#5d3d24'); q(1, 4, 14, 11, '#6f4a2c'); q(1, 10, 14, 5, '#7b5232'); q(2, 9, 12, 1, '#9a6a42'); q(1, 14, 14, 1, '#4a2f1b'); q(4, 11, 3, 1, '#b07d52'); q(9, 12, 3, 1, '#b07d52');
  q(0, 2, 2, 3, '#e3c58a'); q(14, 2, 2, 3, '#e3c58a'); q(0, 2, 2, 1, '#fff1c8'); q(14, 2, 2, 1, '#fff1c8');
  if (stage === 0) { if (kind) { q(5, 11, 1, 1, '#e3d5a8'); q(8, 12, 1, 1, '#e3d5a8'); q(11, 11, 1, 1, '#e3d5a8'); } return c; }
  const G = '#62a655', D = '#3e7c45', L = '#93cc6c';
  if (stage === 1) { [5, 8, 11].forEach((x) => { q(x, 9, 1, 2, D); q(x - 1, 8, 1, 1, G); q(x + 1, 8, 1, 1, L); }); return c; }
  if (stage === 2) { [5, 8, 11].forEach((x) => { q(x, 7, 1, 4, D); q(x - 1, 6, 1, 2, G); q(x + 1, 6, 1, 2, L); q(x - 2, 7, 1, 1, G); q(x + 2, 7, 1, 1, L); }); return c; }
  if (kind === 'mu') [4, 8, 12].forEach((x) => { q(x - 1, 9, 3, 2, '#f4efe3'); q(x, 5, 1, 4, D); q(x - 2, 4, 2, 3, G); q(x + 1, 4, 2, 3, L); q(x - 1, 9, 1, 1, '#cdc5b6'); });
  else if (kind === 'baechu') [5, 11].forEach((x) => { q(x - 2, 6, 5, 5, G); q(x - 1, 5, 3, 1, L); q(x - 1, 7, 3, 3, '#dff0c8'); q(x - 2, 10, 5, 1, D); q(x, 6, 1, 4, '#f4efe3'); });
  else if (kind === 'gochu') [4, 8, 12].forEach((x) => { q(x, 4, 1, 7, D); q(x - 2, 4, 5, 2, G); q(x - 1, 3, 3, 1, L); q(x - 2, 7, 1, 3, '#d8503f'); q(x + 2, 6, 1, 3, '#d8503f'); q(x + 1, 8, 1, 2, '#9a2e2c'); });
  else [5, 11].forEach((x) => { q(x, 5, 1, 6, D); q(x - 2, 5, 2, 1, G); q(x + 1, 5, 2, 1, G); q(x - 3, 6, 2, 1, L); q(x + 2, 6, 2, 1, L); q(x - 1, 3, 3, 2, '#d8503f'); q(x, 3, 1, 1, '#ff8f80'); });
  return c;
}
const BOWL_ROWS = ['..........', '..........', '.kxxxxxxk.', '.kXxxxxXk.', '..kWWWWk..', '...kkkk...', '..........'];
const FOOD_ROWS = {
  mu: ['..........', '...gg.g...', '....gG....', '...wwww...', '...wWww...', '....ww....', '.....w....'],
  baechu: ['..........', '...gGg....', '..gGgGg...', '..ggwGg...', '..wgwgw...', '...www....', '..........'],
  gochu: ['..........', '....g.....', '...rr.....', '...rRr....', '....rrr...', '.....rR...', '......r...'],
  insam: ['..........', '..g.gg....', '...gt.....', '...ttt....', '..t.tTt...', '..t.t..t..', '.....t....'],
  seed: ['..........', '...tttt...', '..tTttTt..', '..tttttt..', '..tTttTt..', '...tttt...', '..........'],
  tonic: ['....kk....', '...kttk...', '....kk....', '...kcck...', '..kcCcck..', '..kccCck..', '...kkkk...'],
  nuts: ['..........', '..tt..tt..', '.tTTttTTt.', '.tTttTttt.', '..tt.tTt..', '.....tt...', '..........'],
  tteok: ['..........', '..wwwwww..', '.wwgwwgww.', '.wwwwwwww.', '.WwwgwwwW.', '..WWWWWW..', '..........']
};
const HAWK_ROWS = [
  ['tt........tt', '.ttt....ttt.', '..tttTTttt..', '....TTTTy...', '.....TT.....'],
  ['............', '....TTTTy...', '..tttTTttt..', '.ttt.TT.ttt.', 'tt........tt']
];

(function buildSprites4() {
  const line = '#1c1728';
  SPR.leafSeason = {
    spring: SPR.leafies.map((s) => recolor(s, same(LEAF_GREEN), { p: 0.2, cols: ['#f7b7c8', '#ffe3ec', '#f7b7c8'] })),
    summer: SPR.leafies.map((s) => recolor(s, same(['#2f7a3c', '#4a9a48', '#7fc45c']))),
    autumn: SPR.leafies.map((s) => recolor(s, same(['#b5562a', '#e08a3c', '#f2c443']))),
    winter: SPR.leafies.map((s) => snowcap(recolor(s, same(['#6f8f7a', '#8fae98', '#cfe2d6']))))
  };
  SPR.crop = { none: cropSprite(null, 0) };
  ['mu', 'baechu', 'gochu', 'insam'].forEach((k) => { SPR.crop[k] = [0, 1, 2, 3].map((st) => cropSprite(k, st)); });
  const food = (rows, swap) => outline(mkf(rows, swap), line);
  SPR.food = {
    mu: food(FOOD_ROWS.mu), baechu: food(FOOD_ROWS.baechu), gochu: food(FOOD_ROWS.gochu), insam: food(FOOD_ROWS.insam, { t: '#e3c58a', T: '#b8956a' }),
    kimchi: mkf(BOWL_ROWS, { x: '#d8503f', X: '#f08a3c', W: '#cdc5b6' }), maeun: mkf(BOWL_ROWS, { x: '#b5562a', X: '#f2c443', W: '#33343f' }),
    patjuk: mkf(BOWL_ROWS, { x: '#6a1f1f', X: '#f4efe3', W: '#cdc5b6' }), tonic: mkf(FOOD_ROWS.tonic),
    bureom: food(FOOD_ROWS.nuts), surichwi: food(FOOD_ROWS.tteok), songpyeon: food(FOOD_ROWS.tteok, { g: '#f7b7c8', w: '#f4efe3' })
  };
  SPR.mat.seed_mu = food(FOOD_ROWS.seed, { t: '#f4efe3', T: '#cdc5b6' }); SPR.mat.seed_baechu = food(FOOD_ROWS.seed, { t: '#93cc6c', T: '#3e7c45' });
  SPR.mat.seed_gochu = food(FOOD_ROWS.seed, { t: '#d8503f', T: '#9a2e2c' }); SPR.mat.seed_insam = food(FOOD_ROWS.seed, { t: '#e3c58a', T: '#b8956a' });
  SPR.fish.f5 = food(MAT_ROWS.fish, { b: '#9fb4c4', B: '#6c7280' }); SPR.fish.f6 = food(MAT_ROWS.fish, { b: '#93cc6c', B: '#3e7c45' });
  SPR.fish.f7 = food(MAT_ROWS.fish, { b: '#c9d6e0', B: '#3f63ad' }); SPR.fish.f8 = food(MAT_ROWS.fish, { b: '#d9f3ff', B: '#7cc0f2' });
  SPR.ttuk = mk(DOK, { c: '#9be0d2', C: '#57b8a8', r: '#d8503f' });
  SPR.hawk = HAWK_ROWS.map((rows) => outline(padded(mkf(rows, { t: '#8f6a3e', T: '#5a3a22' }), 1), line));
  SPR.doctor = mk(ELDER, { w: '#cfe2d6', W: '#8fae98' });
  SPR.teacher = mk(ELDER, { w: '#3f4a6a', W: '#2a3350', h: '#1c1728' });
})();
