// 산군의 하루, 이레의 이야기. 날마다 하나의 대본이고 위에서 아래로 읽힌다(말은 산군의 혼잣말).
//   사람은 해치지 않는다. 들키거나 힘이 다하면 그 토막부터 다시 한다(stage.js S.leg)
import { endOf, countMarks } from '@shared/sangun.js';
import { groundAt } from '../engine/terrain.js';
import { Blaze } from '../engine/blaze.js';
import { prop, paperWindow } from './props.js';
import { rnd, pick, clamp, lerp, wrap } from './stage.js';

const { sin, cos, hypot, atan2, min, max, abs, PI, random } = Math;
const WARM = 0, ALONE = 1, FEAR = 2;
// 한곳을 맴돌며 풀을 뜯는 짐승. 놀라면 a.dash 가 부르는 대로 달아난다
function graze(S, a, cx, cz, r = 5) { let t = rnd(1, 3); a.home = [cx, cz]; a.act = (dt) => { if (a.caught || a.flee) return; if ((t -= dt) < 0) { t = rnd(3, 7); const q = rnd(0, 6.28), d = rnd(1, r); a.go(a.home[0] + sin(q) * d, a.home[1] + cos(q) * d, 1.3); } }; return a; }
// 길을 따라 얼마나 왔는지
const span = (P) => { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return L; };
const along = (P, L, d) => { let i = 1; while (i < P.length - 1 && L[i] < d) i++; const k = clamp((d - L[i - 1]) / (L[i] - L[i - 1]), 0, 1.4); return [lerp(P[i - 1][0], P[i][0], k), lerp(P[i - 1][1], P[i][1], k), atan2(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])]; };
const trail = (x0, z0, x1, z1, w = 8) => { const n = 7, P = [], a = atan2(x1 - x0, z1 - z0); for (let i = 0; i <= n; i++) { const k = i / n, o = sin(k * 9) * w * (1 - k) * k * 2; P.push([lerp(x0, x1, k) + cos(a) * o, lerp(z0, z1, k) - sin(a) * o]); } return P; };

// ================================================================ 첫째 날: 주린 새벽
async function hunger(S) {
  const me = S.me, { fx, sfx } = S.g; S.sky = { k: 'fog', v: 0.4 }; S.mood = 'tale'; let c = -1, first = true;
  await S.leg(async () => {
    S.from(-72, 74, 2.3); S.reed([20, 36], [30, 26], [44, 30], [24, 50], [-98, 26], [-102, 6], [-124, 30], [-60, 122], [-72, 132], [-46, 126]);
    // 세 갈래의 먹이: 새끼 딸린 어미, 늙은 수사슴, 밭을 헤집는 멧돼지
    const doe = graze(S, S.man('tale:doe', 36, 39, { prey: true, r: 2, rad: 0.5 }), 36, 39, 4), fawn = S.man('tale:fawn', 38, 41, { rad: 0.3 }); S.watch(doe, { see: 15, half: 1.0, ear: 1.05, fast: 1.1, on: () => run(doe, [[62, 8], [14, 8], [40, 36]]) });
    fawn.act = () => { if (doe.gone) return; const d = fawn.dist(doe), q = doe.caught ? 6 : 2.2; if (d > q + 0.6) fawn.go(doe.x + sin(doe.r + 2.4) * q, doe.z + cos(doe.r + 2.4) * q, doe.flee ? 11.4 : 2.2); else if (doe.caught) { fawn.halt(); fawn.face(doe.x, doe.z); } };
    let hop = 0; function run(a, spots) { const [x, z] = spots[hop++ % spots.length]; a.flee = true; S.sound('snap', a); a.go(x, z, 11.4); S.note('들켰다. 달아난다'); S.side(async () => { await S.until(() => a.arrived || a.caught); if (a.caught) return; a.flee = false; a.home = [x, z]; a.w.k = 0; a.w.hot = false; }); }
    const stag = graze(S, S.man('tale:stag', -112, 16, { prey: true, r: 0.6, rad: 0.6 }), -112, 16, 6); S.watch(stag, { see: 17, half: 1.1, ear: 1.3, fast: 1.4, on: () => { stag.flee = true; S.mood = 'wild'; S.sound('snort', stag); S.note('늙은 수사슴이 달아난다. 지칠 때까지 쫓는다'); stag.walk([[-138, 42], [-168, 70], [-196, 58], [-206, 24], [-176, -4], [-142, -14], [-112, 16]], 12.2, true); stag.t0 = S.t; const g = stag.act; stag.act = (dt) => { g(dt); stag.sp = max(8.2, 12.3 - (S.t - stag.t0) * 0.16); }; } });
    S.prop('crops', -58, 140, 0.3); const boar = S.foe('mon:boar', -59, 139, { hp: 8, run: 7.4, reach: 2.5, wind: 0.85, still: true, heavy: true, scale: 1.25, r: 1, voice: 'snort' }), gran = S.man('peasant3', -44, 147, { r: -2, seed: 8 }), kid = S.man('bugkid', -43, 148.4, { r: -2, seed: 4 }); gran.play('e_wow', 2);
    let dig = 0; const was = boar.act.bind(boar); boar.act = (dt) => { const d = me.dist(boar); if (boar.still) { if ((dig -= dt) < 0) { dig = 0.5; boar.face(-58 + rnd(-3, 3), 140 + rnd(-3, 3)); if (d < 60) fx.dust(boar.x + sin(boar.r), boar.y, boar.z + cos(boar.r), { n: 4, size: 0.5, speed: 2.4, color: '#8a6440' }); } if (d < 8 || boar.hp < boar.mhp) { boar.still = false; S.grit = true; S.mood = 'battle'; S.sound('snort', boar); S.bub(gran, '아이고, 이번에는 범까지…!', 2.6); } } else if (d > 34) { boar.still = true; boar.hp = boar.mhp; S.grit = false; S.mood = 'tale'; me.grit = 5; boar.go(-58, 140, 6); } was(dt); };
    let got = null; doe.onCatch = stag.onCatch = (a) => { got = a; }; boar.onDie = () => { got = boar; };
    if (first) { first = false;
      await S.cine([
        { sec: 3.6, cut: true, on: () => { me.play('fmLook', 3); S.say('사흘을 굶었다.', '산군'); }, cam: (k) => S.on(me, 0.55 - k * 0.2, 4.4 - k * 0.7, { p: 0.04, h: 1.1, fov: 38 }) },
        { sec: 4.2, cut: true, on: () => S.say('밤새 비가 그치고 나니 온 산의 냄새가 또렷하다.\n숨을 죽이고 다가가, 먹이를 덮친다.', '산군'), cam: (k) => S.on(me, PI - 0.3 + k * 0.12, 8 - k, { p: 0.16, h: 1.6, fov: 46 }) },
      ]);
    }
    S.task('냄새를 맡아 먹이를 찾는다'); S.want = 'nose'; S.scents = [{ pts: trail(-66, 70, 36, 39), color: '#ffb0a0', name: '어린 것과 어미', on: doe }, { pts: trail(-78, 68, -112, 16), color: '#b8d0ff', name: '늙은 수사슴', on: stag }, { pts: trail(-72, 80, -58, 134), color: '#d88a5a', name: '흙 묻은 멧돼지', on: boar }];
    await S.until(() => S.nose > 0 || got); S.want = ''; S.say('냄새가 세 갈래로 흩어진다. 어느 것을 쫓을까.', '산군', 4); await S.sec(3); S.mark(1);
    S.task('먹이를 하나 골라 덮친다'); S.later(2, () => S.note('가까이서는 [살금], 풀숲에 숨고, 앞에 두고 [뛰어들기]'));
    for (;;) {
      await S.until(() => got);
      if (got === doe) {
        doe.w.off = true; doe.play('hit', 0.5); me.face(doe.x, doe.z);
        S.lock++; await S.sec(0.9); S.lock--; let done = false; S.side(() => S.cine([{ till: () => done, cut: true, on: () => { S.say('어미가 버둥거린다.\n새끼가 달아나지도 않고 이쪽을 본다.', '산군'); sfx.play('moo', { rate: 1.7, gain: 0.4 }); }, cam: (k) => { const f = fawn; return { x: (doe.x * 2 + f.x) / 3, y: doe.y + 0.9, z: (doe.z * 2 + f.z) / 3, yaw: atan2(doe.x - f.x, doe.z - f.z) + 0.5, pitch: 0.1, dist: 6.4 - k * 0.7, fov: 42 }; } }]));
        await S.sec(2.4); const w = await S.choose([{ name: '문다', line: '배를 채운다', color: '#e0566a' }, { name: '놓아준다', line: '다른 먹이를 찾는다', color: '#8fd48a' }]); done = true; await S.sec(0.1); S.mood = 'tale';
        if (w === 0) { c = FEAR; break; }
        got = null; doe.prey = false; doe.caught = false; doe.flee = true; doe.go(74, 0, 11.4); S.scents[0].off = true; me.play('fmLook', 1.2); S.say('…가라. 새끼가 어미 곁으로 뛰어갔다. 배는 여전히 비어 있다.', '산군', 4.5); S.later(7, () => { S.drop(doe); S.drop(fawn); }); continue;
      }
      c = got === boar ? WARM : ALONE; break;
    }
    S.lock++; S.grit = false; S.mood = 'tale'; const T = got; await S.sec(1); T.fade = 99; T.w && (T.w.off = true); if (T !== boar) T.model.setDead?.(true); me.at(T.x - sin(me.r) * 1.6, T.z - cos(me.r) * 1.6, me.r); S.mark(2);
    if (c === WARM) { gran.walk([[-50, 145]], 1.8); kid.walk([[-49, 146.6]], 2.2); S.later(2.4, () => { S.bub(gran, '범이… 우리 콩밭을 지켜 준 게야.', 3); gran.play('e_deepbow', 2.6); }); S.later(3.4, () => S.bub(kid, '고맙습니다, 산신님!', 2.6)); }
    await S.cine([
      { sec: 4.4, cut: true, on: () => { me.play('fmPick', 2); S.say(c === WARM ? '밭 한가운데서 배를 채웠다. 사람들은 달아나지 않고 멀찍이 서 있었다.' : c === ALONE ? '늙은 사슴은 끝까지 눈을 감지 않았다.\n오래 산 산짐승끼리의 인사였다.' : '새끼 사슴은 오래도록 그 자리를 떠나지 않았다.', '산군'); }, cam: (k) => S.on(me, 0.9 - k * 0.3, 5.4 + k * 0.8, { p: 0.14, h: 1 }) },
      { sec: 3.6, on: () => S.say(c === WARM ? '이상한 아침이다. 배가 부르니 해도 곱다.' : c === ALONE ? '산은 조용하고, 해가 돋는다.' : '배는 부른데, 자꾸 뒤가 돌아보인다.', '산군'), cam: (k) => S.on(me, 0.6 - k * 0.5, 6.4 + k * 3, { p: 0.12 + k * 0.1, h: 1.4, fov: 46 }) },
    ], { hold: true }); S.lock--;
  });
  S.end(c);
}

// ================================================================ 둘째 날: 곶감
const WALL = 2.44;      // 초가집 한가운데서 뒷벽까지
async function gotgam(S) {
  const me = S.me, { fx, sfx } = S.g; S.mood = 'night'; let c = -1, first = true, seen2 = false;
  const patrol = (k, pts, o = {}) => { const a = S.man(k, pts[0][0], pts[0][1], { seed: 7 + pts.length }); a.lamp(); a.walk(pts.slice(1).concat([pts[0]]), 1.7, true); return S.watch(a, { see: 13, half: 0.55, on: () => { a.play('e_wow', 1.6); S.bub(a, '버, 범이다!', 2); S.sound('alarm', a); S.fail('들켰다…'); }, what: () => S.bub(a, pick(['…거기 누구요?', '바람인가?', '무슨 소리지?']), 1.8), ...o }); };
  // 창가까지
  await S.leg(async () => {
    S.from(-86, 238, 1.55); S.reed([-70, 238], [-61, 232], [-59, 246], [-55, 222], [-50, 239, 0.85]); S.prop('gotgam', -40.6, 247.5, 0.4); const win = paperWindow(), wa = 1.948 + PI; win.position.set(-35.5 + sin(wa) * WALL, groundAt(-35.5, 237) + 1.95, 237 + cos(wa) * WALL); win.rotation.y = wa; S.scene.add(win); S.props.push(win); S.tick = (dt) => win.tick(dt);
    patrol('tg_watch', [[-54, 214], [-52, 230], [-51, 250], [-52, 230]]); const dog = S.man('dog:yellow', -47.5, 226, { r: -1.4 }); dog.play('sleep', 9, { loop: true }); S.watch(dog, { see: 4.5, half: 1.4, ear: 1.5, fast: 0.9, turn: false, what: () => { dog.stop(); S.bub(dog, '…킁?', 1.4); }, on: () => { S.bub(dog, '멍! 멍멍!', 2); S.fail('개가 짖어 온 마을이 깼다…'); } });
    if (first) { first = false; await S.cine([
      { sec: 3.4, cut: true, on: () => S.say('배가 고파 마을까지 내려왔다.\n사람 사는 데는 밥 짓는 냄새와 쇠 냄새가 난다.', '산군'), cam: (k) => ({ x: lerp(-40, -52, k), y: 8.5, z: 236, yaw: -PI / 2 + 0.25, pitch: 0.12, dist: 22 - k * 3, fov: 44 }) },
      { sec: 2.6, cut: true, on: () => { me.creep = true; S.say('불 켜진 창이 있다. 숨을 죽이고 다가간다.', '산군'); }, cam: (k) => S.on(me, PI - 0.3, 7 - k, { p: 0.2, h: 1.5 }) },
    ]); }
    S.task('들키지 않고 불 켜진 창가로 간다'); S.goal(-43, 240, '창가'); S.later(1, () => S.note('초롱 불빛과 개를 피한다. 억새 속에 엎드리면 보이지 않는다'));
    await S.until(() => me.dist({ x: -43, z: 240 }) < 2.6 && !me.jump); S.goal(null); S.mark(1);
    const room = S.point(-38, 239, 3.2); me.at(-43.2, 240, 1.5); me.creep = true; for (const a of S.list) if (a.w) a.w.off = true;
    await S.cine([
      { sec: 3.4, cut: true, on: () => { S.bub(room, '으앙! 으아앙!', 3); S.say(''); }, fix: 1, cam: (k) => ({ x: -41.6, y: me.y + 1.7, z: 240, yaw: 1.12, pitch: 0.04, dist: 6.2 - k * 0.8, fov: 42 }) },
      { sec: 3.4, on: () => S.bub(room, '뚝! 자꾸 울면 밖에 있는 범이 물어 간다!', 3.2), fix: 1, cam: (k) => ({ x: -41.6, y: me.y + 1.7, z: 240, yaw: 1.12 + k * 0.06, pitch: 0.04, dist: 5.4, fov: 42 }) },
      { sec: 3.6, cut: true, on: () => { me.play('fmLook', 2.4); S.say('내가 온 것을 어찌 알았을까.\n그런데 저 아이는 어찌하여 울음을 그치지 않는가.', '산군'); }, cam: (k) => S.on(me, 0.5 - k * 0.2, 3.6 - k * 0.4, { p: 0.02, h: 1.15, fov: 36 }) },
      { sec: 3.0, cut: true, on: () => { S.say(''); S.bub(room, '옛다, 곶감이다!', 2.8); win.set(1); }, fix: 1, cam: (k) => ({ x: -41.6, y: me.y + 1.7, z: 240, yaw: 1.2, pitch: 0.04, dist: 5.2 - k * 0.4, fov: 42 }) },
      { sec: 2.6, on: () => { win.set(2); S.bub(room, '…', 2); }, fix: 1, cam: () => ({ x: -41.6, y: me.y + 1.7, z: 240, yaw: 1.2, pitch: 0.04, dist: 4.8, fov: 42 }) },
      { sec: 4.0, cut: true, on: () => { sfx.play('drumLow'); me.play('fmLook', 2); S.say('울음이 뚝 그쳤다. 곶감…?\n나보다 무서운 놈이 저 안에 있다.', '산군'); }, cam: (k) => S.on(me, 0.3, 3.7 - k * 0.5, { p: 0.0, h: 1.5, fov: 32 }) },
    ]);
  });
  // 외양간까지
  await S.leg(async () => {
    S.from(-46, 242, 2.9); for (const a of [...S.list]) S.drop(a); S.reed([-60, 214], [-64, 194], [-50, 180], [-34, 172], [-22, 168], [-8, 176], [4, 171]);
    patrol('tg_watch', [[-56, 206], [-46, 190], [-30, 184], [-46, 190]]); patrol('tg_wood', [[-14, 190], [0, 182], [10, 186], [0, 182]], { see: 12 }); const g = S.man('tg_watch', 1, 161, { r: PI, seed: 3 }); g.lamp(); let q = 0; S.watch(g, { see: 14, half: 0.5, on: () => { S.bub(g, '범이다! 범이 들어왔다!', 2); S.fail('들켰다…'); } }); g.act = (dt) => { q += dt; if (!(g.w.up && g.w.k > 0.4)) g.tr = PI + sin(q * 0.42) * 1.7; };
    S.task('소 한 마리만 얻어 얼른 떠난다'); S.goal(15.5, 178, '외양간'); S.say('곶감이라는 놈이 나오기 전에 소나 한 마리 물고 가자.', '산군', 4.5);
    await S.until(() => me.dist({ x: 15.5, z: 178 }) < 3.4 && !me.jump); S.goal(null); for (const a of [...S.list]) S.drop(a); me.at(15.5, 178, -0.6); me.creep = false;
    const t = S.man('tg_thief', 8, 170, { seed: 2 }); await S.cine([
      { sec: 2.8, cut: true, on: () => { t.go(13.8, 175.6, 2.0); S.say('외양간은 컴컴하다. 누가 온다.', '산군'); }, fix: 1, cam: (k) => ({ x: 14.5, y: me.y + 1.2, z: 177, yaw: 2.4, pitch: 0.12, dist: 7.5 - k * 0.6, fov: 42 }) },
      { sec: 3.4, on: () => { t.face(me.x, me.z); S.say(''); S.bub(t, '어디 보자… 이놈이 크고 실하구먼.', 3.2); t.play('e_clap', 1.6); }, fix: 1, cam: (k) => ({ x: 14.8, y: me.y + 1.2, z: 177.2, yaw: 2.4 + k * 0.1, pitch: 0.1, dist: 6.4 - k, fov: 40 }) },
      { sec: 3.6, cut: true, on: () => { me.play('fmLook', 1.6); S.say('등을 더듬는다. 이 손은 무엇인가.\n…왔구나. 이놈이 곶감이로구나!', '산군'); S.later(1.6, () => { t.go(15.2, 177.6, 2); sfx.play('scared'); }); }, cam: (k) => S.on(me, 0.35, 3.7 - k * 0.3, { p: 0, h: 1.5, fov: 32 }) },
    ]); S.mark(2); S.drop(t);
  });
  // 등에 붙은 곶감
  await S.leg(async () => {
    S.from(15.5, 178, -0.6); S.mood = 'battle'; const t = S.man('tg_thief', me.x, me.z, { seed: 2, ghost: true }); let grip = 6, cd = 0; mountOn(S, t); t.play('f_ride', 1, { loop: true });
    const folk = [[-10, 196, 'villager_f'], [10, 204, 'elder'], [-14, 214, 'tg_wood'], [16, 222, 'peasant2']].map(([x, z, k], i) => S.man(k, x, z, { seed: i, r: rnd(0, 6) })); for (const f of folk) f.act = () => { if (!f.shy && me.dist(f) < 13) { f.shy = true; f.play('e_wow', 1.4); S.bub(f, pick(['범이다!', '으악!', '문 닫아!', '등에 사람이 붙었어!']), 1.8); f.go(f.x + (f.x - me.x) * 0.9, f.z + (f.z - me.z) * 0.9, 5); } };
    S.ride = { k: 0.88, on: () => { if (cd > 0) return; cd = 0.8; if (grip > 0 && --grip === 0) loose(); else if (grip > 0) S.bub(t, pick(['으악! 소가 왜 이래!', '이, 이놈의 소가!', '사람 살려!', '무슨 소가 이렇게 빨라!', '줄무늬…? 줄무늬가 있네?']), 1.5); } }; S.tick = (dt) => { cd -= dt; };
    S.task('곶감을 떼어 낸다! 뛰어들기로 흔든다'); S.want = 'leap'; S.g.cam.targetDist = 9; let drop = -1;
    const loose = () => { S.want = ''; S.bub(t, '버, 범이잖아!! 어머니!', 2.4); S.task('떨굴 곳으로 달린다 · 마을 안에서 [포효]하면 온 마을이 깬다'); S.pins = [{ x: 3, z: 212, name: '느티나무', color: '#ffb84a' }, { x: -4, z: 122, name: '산길', color: '#8fb4d8' }]; S.spot({ x: 3, z: 212, r: 7, label: '떨구기', icon: 'leap', face: false, do: () => (drop = WARM) }); S.spot({ x: -4, z: 122, r: 9, label: '떨구기', icon: 'leap', face: false, do: () => (drop = ALONE) }); S.onRoar = () => { if (hypot(me.x, me.z - 210) < 50) drop = FEAR; else S.note('여기서는 마을에 들리지 않는다'); }; };
    await S.until(() => drop >= 0); c = drop; S.ride = null; S.pins = []; S.spots = []; S.task(''); S.onRoar = null; t.sit = null; t.stop(); t.path = []; t.ghost = false; for (const f of folk) f.shy = true; S.mark(3); S.mood = 'tale';
    if (c === WARM) {
      t.at(5.6, 208.6, 2.2); t.up = 1.55; t.y = groundAt(t.x, t.z) + 1.55; t.play('f_puff', 1, { loop: true }); me.at(9.4, 203, 2.4); me.sp = 0; for (const [i, f] of folk.entries()) { f.at(12 + i * 1.7, 212 + i * 0.9, -2); f.lamp(i % 2 ? 'torch' : 'lantern'); f.walk([[8 + i * 1.3, 211.4 + i * 0.6]], 2.4); }
      await S.cine([
        { sec: 3.4, cut: true, on: () => { S.bub(t, '사람 살려! 여기 좀 내려 주시오!', 3); sfx.play('creak'); }, cam: (k) => ({ x: t.x, y: t.y + 0.9, z: t.z, yaw: -2.5 + k * 0.1, pitch: 0.02, dist: 6.6 - k * 0.6, fov: 42 }) },
        { sec: 3.6, on: () => { S.bub(folk[0], '소도둑이다! 소도둑이 나무에 매달렸다!', 3.2); folk[0].play('e_point', 1.8); }, cam: () => ({ x: t.x + 1.4, y: t.y + 0.5, z: t.z + 1, yaw: -2.4, pitch: 0.06, dist: 7.6, fov: 42 }) },
        { sec: 4.4, cut: true, on: () => { me.play('fmLook', 2.4); S.say('곶감이 나무를 타는구나.\n다시 붙기 전에, 멀리 달아나자.', '산군'); }, cam: (k) => S.on(me, 0.4, 4 + k * 0.8, { p: 0.06, h: 1.2 }) },
      ], { hold: true });
    } else if (c === ALONE) {
      t.at(-1, 120, 0.4); t.play('e_cry', 2); me.at(-6, 124, 1.8);
      await S.cine([
        { sec: 3.6, cut: true, on: () => { sfx.hit('bodyfall', { gain: 0.8 }); fx.dust(t.x, t.y, t.z, { n: 12, size: 0.8, speed: 3 }); S.bub(t, '다시는, 다시는 안 훔치겠습니다!', 3.2); S.later(1.8, () => { t.stop(); t.go(26, 100, 6.4); }); }, cam: (k) => ({ x: -2.6, y: t.y + 1, z: 121, yaw: 2.2, pitch: 0.12, dist: 7.6 - k, fov: 42 }) },
        { sec: 4.2, cut: true, on: () => { me.play('fmLook', 2.4); S.say('떨어졌다. 곶감이 산 아래로 굴러간다.\n오늘 일은 아무에게도 말하지 말아야지.', '산군'); }, cam: (k) => S.on(me, 0.4, 4 + k * 0.8, { p: 0.06, h: 1.2 }) },
      ], { hold: true });
    } else {
      t.at(me.x + 2.4, me.z + 1, 0); t.model.setDead?.(true); await S.sec(0.1);
      await S.cine([
        { sec: 3.4, cut: true, on: () => { sfx.play('door'); for (const f of folk) f.go(f.x * 1.6, 210 + (f.z - 210) * 1.6, 5.6); S.bub(t, '…', 2); }, cam: (k) => S.on(me, 0.9 - k * 0.2, 7 + k * 2, { p: 0.24, h: 1.2, fov: 46 }) },
        { sec: 4.4, on: () => S.say('곶감이 까무러쳤다. 불이 하나둘 꺼지고, 빗장 지르는 소리가 났다.\n그날 뒤로 마을은 해만 지면 문을 걸었다.', '산군'), cam: (k) => S.on(me, 0.7 - k * 0.2, 9 + k * 2, { p: 0.28, h: 1.2, fov: 46 }) },
      ], { hold: true });
    }
  });
  S.end(c); void seen2;
}
// 범의 등에 앉힌다
function mountOn(S, a, back = 0.05, up = 0.62) { a.sit = (g) => { const m = S.me; a.x = m.x; a.z = m.z; a.y = m.y; a.r = a.tr = m.r; const s = m.jump ? sin(S.t * 26) * 0.05 : sin(S.t * 13) * 0.03; g.position.set(m.x - sin(m.r) * back, m.y + m.h * up + s, m.z - cos(m.r) * back); g.rotation.set(m.jump ? -0.25 : 0.12, m.r, sin(S.t * 9) * 0.06); }; }

// ================================================================ 셋째 날: 재 넘는 아이
const PASS = [[0, 162], [-3, 140], [-8, 110], [-21, 70], [-35, 30], [-48, -4], [-61, -36]];
async function child(S) {
  const me = S.me, { fx, sfx } = S.g, L = span(PASS), END = L[L.length - 1]; S.mood = 'maple'; let c = ALONE, first = true, at = 6, step = 0, seen = 0;
  const reeds = () => { for (let d = 12, i = 0; d < END - 4; d += 12.5, i++) { const [x, z, r] = along(PASS, L, d), s = i % 2 ? 1 : -1, w = 7.5 + (i * 3) % 4; S.reed([x + cos(r) * s * w, z - sin(r) * s * w, 1]); if (i % 3 === 0) S.reed([x - cos(r) * s * (w + 6), z + sin(r) * s * (w + 6), 1]); } };
  await S.leg(async () => {
    const [kx, kz, kr] = along(PASS, L, at); reeds(); const back = along(PASS, L, max(0, at - 14)); S.from(back[0] - 5, back[1] + 2, kr); me.creep = false;
    const kid = S.man('tg_girl', kx, kz, { r: kr, seed: 3, rad: 0.3 }), bun = prop('bundle'); bun.scale.setScalar(0.8); kid.hold(bun, 'R'); let d = at, walk = false, turn = 5, hum = 0, busy = false, scared = false, sp = 2.5;
    const pt = S.point(0, 0); S.watch(kid, { see: 34, half: 0.62, off: true, turn: false, fast: 1.1, on: () => { seen++; if (seen >= 3) { scared = true; return; } kid.w.k = 0; kid.w.hot = false; kid.w.off = true; S.bub(kid, '…방금 저기 뭐가 있었는데?', 2.4); kid.play('e_wow', 1); S.note(seen === 2 ? '한 번 더 들키면 아이가 알아본다' : '들킬 뻔했다. 노래가 그치면 엎드려 숨는다'); } });
    // 콧노래를 부르며 걷다가, 노래가 뚝 그치면 뒤를 돌아본다
    kid.act = (dt) => {
      if (!walk || busy) return; hum -= dt; const far = me.dist(kid); if (hum < 0) { hum = 2.6; if (far < 40) { S.bub(kid, pick(['♪', '♪ ♬', '♬']), 0.9); sfx.play('hop', { gain: 0.25, rate: 1.6 }); } }
      if ((turn -= dt * (me.noise > far ? 4 : 1)) < 0) { busy = true; kid.halt(); S.side(async () => { S.bub(kid, '…', 0.9); sfx.play('snap', { gain: 0.5 }); await S.sec(0.95); if (scared) return; kid.tr = kid.r + PI * (random() < 0.5 ? 1 : -1) + rnd(-0.3, 0.3); kid.w.off = false; await S.sec(0.35); S.bub(kid, pick(['거기 누구 있어요?', '바람인가…?', '할머니가 뒤돌아보지 말랬는데.', '누가 따라오나?']), 1.6); await S.sec(2.1); if (scared) return; kid.w.off = true; kid.w.k = 0; busy = false; turn = rnd(5, 8); hum = 0.6; }); return; }
      d += sp * dt; if (d >= END) { walk = false; return; } const p = along(PASS, L, d + 1.2); if (!kid.path.length || S.t % 0.5 < dt) kid.go(p[0], p[1], sp); at = max(at, step ? d : at);
    };
    let lost = 0; S.tick = (dt) => { const q = me.dist(kid); if (walk && q > 50) { if ((lost += dt) > 1 && lost - dt <= 1) S.note('아이와 너무 멀어졌다'); if (lost > 9) S.fail('아이를 놓쳤다…'); } else lost = 0; }; S.goal(kid, '아이', '#ffd27a'); S.pins[0].near = 9;
    const spook = () => scared; const go = async (fn) => { await S.until(() => fn() || scared); return scared; };
    if (first) { first = false; await S.cine([
      { sec: 3.8, cut: true, on: () => { kid.walk([[kx - 1, kz - 6]], 1.6); S.say('해가 지는데 아이 하나가 혼자 고개를 넘는다.', '산군'); }, cam: (k) => ({ x: kid.x, y: kid.y + 1, z: kid.z, yaw: 0.3 + k * 0.15, pitch: 0.08, dist: 6 + k, fov: 42 }) },
      { sec: 3.8, cut: true, on: () => S.say('늑대 냄새가 난다. …성가시군.\n들키지 않게 뒤를 따라간다.', '산군'), cam: (k) => S.on(me, 0.5 - k * 0.2, 4.2 - k * 0.5, { p: 0.04, h: 1.1 }) },
    ]); d = at + 5; }
    walk = true; S.task('들키지 않게 아이를 뒤따른다'); if (!step) S.later(1, () => S.note('콧노래가 그치면 뒤를 돌아본다. 억새 속에 엎드리거나, 멀찍이서 [살금]'));
    const part = async () => {
      if (step < 1) { // 늑대
        if (await go(() => d > END * 0.36)) return; walk = false; await S.until(() => !busy || scared); if (scared) return; kid.halt(); S.mark(1); S.goal(null); S.grit = true; S.mood = 'wild'; const [x, z, r] = along(PASS, L, d); kid.play('e_sit', 1, { loop: true }); S.bub(kid, '다리 아파. 조금만 쉬어야지.', 2.6); sfx.play('howl');
        const W = [[1, 24], [0.55, 28], [1.5, 27]].map(([a, q], i) => { const w = S.foe('mon:wolf', x + sin(r + a * PI * 0.5) * q, z + cos(r + a * PI * 0.5) * q, { hp: 2, run: 1.7, reach: 1.6, wind: 0.6, scale: 1.05 }); w.prey2 = kid; w.w0 = i * 1.2; const was = w.act.bind(w); w.act = (dt) => { if (!w.dead && me.dist(w) < 5) w.prey2 = null; if (!w.prey2 && w.run < 5) w.run = 7; was(dt); }; return w; }); kid.bit = () => S.fail('늑대가 먼저 닿았다…');
        S.task('늑대가 아이에게 닿기 전에 쓰러뜨린다'); S.pins = W.map((w) => ({ on: w, name: '늑대', color: '#ff8a6a', near: 5 })); S.later(0.8, () => S.note('아이는 등을 돌리고 있다. 늑대 앞에서 [뛰어들기]'));
        await S.until(() => W.every((w) => w.dead)); S.pins = []; S.grit = false; S.mood = 'maple'; S.say('조용히 끝냈다. 아이는 아무것도 모른다.', '산군', 3.6); await S.sec(2.4); kid.stop(); step = 1; seen = 0; at = d; S.goal(kid, '아이', '#ffd27a'); S.pins[0].near = 9; busy = false; turn = 7; walk = true; S.task('들키지 않게 아이를 뒤따른다');
      }
      if (step < 2) { // 꽃신
        if (await go(() => d > END * 0.62)) return; await S.until(() => !busy || scared); if (scared) return; busy = true; kid.play('hit', 0.6); S.bub(kid, '아야!', 1.4); fx.dust(kid.x, kid.y, kid.z, { n: 6, size: 0.5 }); const sx = kid.x, sz = kid.z, shoe = S.prop('shoe', sx + 0.5, sz + 0.3, 0.7, { s: 1.5 }); await S.sec(0.9); d += 15; const p = along(PASS, L, d); kid.go(p[0], p[1], 2.1); await S.until(() => kid.arrived || scared); if (scared) return; step = 2; at = d;
        S.mark(2); S.bub(kid, '어? 내 꽃신… 한 짝이 없네.', 2.6); await S.sec(1.4); kid.play('e_cry', 2, { loop: true }); S.pins = [{ x: sx, z: sz, name: '꽃신', color: '#ff8aa0', near: 2 }]; S.task('꽃신을 어떻게 할까. 아이는 곧 다시 길을 나선다'); S.say('훌쩍이는 소리가 고개를 넘는다. 늑대 귀에도 들리겠다.', '산군', 4); let have = false, put = null, t0 = S.t; kid.w.half = 0.5; kid.w.see = 20; seen = min(seen, 1);
        const q = along(PASS, L, d + 13); S.spot({ x: sx, z: sz, r: 2.6, label: '물기', icon: 'bite', quiet: 1, when: () => !have, do: () => { have = true; me.play('fmPick', 0.9); S.later(0.4, () => { S.rid(shoe); const o = prop('shoe'); o.scale.setScalar(1.5); me.take(o, [0, -0.03, 0.27], [0, PI / 2, 0], 1.5); }); S.pins = [{ x: q[0], z: q[1], name: '앞길', color: '#ffb84a', near: 2 }]; S.task('아이보다 앞서가 길 위에 내려놓는다'); } });
        S.spot({ x: q[0], z: q[1], r: 3.2, label: '내려놓기', icon: 'put', quiet: 1, when: () => have && me.mouth && !put, do: () => { const o = me.drop(); S.props.push(o); put = o; S.pins = []; S.task('억새 속에 숨어 지켜본다'); sfx.play('chime', { gain: 0.5 }); } });
        let look = 0; const eye = S.side(async () => { while (!put && S.t - t0 < 46) { await S.sec(rnd(6, 8)); if (put || scared) return; kid.stop(); S.bub(kid, '훌쩍… 거기 누구예요?', 1.6); kid.tr = atan2(sx - kid.x, sz - kid.z) + (look++ % 2 ? PI : 0); await S.sec(0.7); kid.w.off = false; await S.sec(1.4); kid.w.off = true; kid.w.k = 0; if (!put) kid.play('e_cry', 2, { loop: true }); } }); void eye;
        await S.until(() => put && me.dist(put.position) > 6 || S.t - t0 > 50 || scared); if (scared) return; kid.w.off = true; kid.w.see = 34; kid.stop(); S.pins = [];
        if (put) { c = WARM; kid.go(put.position.x, put.position.z, 2.4); await S.until(() => kid.arrived || scared); if (scared) return; kid.play('e_wow', 1.4); S.bub(kid, '어! 내 꽃신이 왜 여기 있지?', 2.4); await S.sec(1.6); S.rid(put); S.bub(kid, '산신님, 고맙습니다!', 2.6); kid.tr = kid.r + PI; await S.sec(0.4); kid.play('e_bow', 1.6); await S.sec(1.8); }
        else { S.bub(kid, '괜찮아. 할머니가 기다리시니까.', 2.6); if (me.mouth) me.drop(); await S.sec(1.4); }
        d = max(d, END * 0.8); at = d; busy = false; turn = 6; walk = true; S.goal(kid, '아이', '#ffd27a'); S.pins[0].near = 9; S.task('고갯마루까지 뒤따른다');
      }
      await go(() => d >= END - 1);
    }; await part();
    // 들켰다: 아이가 알아보고 만다
    if (scared) { c = FEAR; if (me.mouth) me.drop(); busy = true; walk = false; kid.w.off = true; kid.stop(); S.goal(null); for (const a of S.list) if (a.foe) a.still = true; S.mood = 'doom'; kid.face(me.x, me.z); await S.cine([{ sec: 3, cut: true, on: () => { kid.play('e_wow', 1.6); S.bub(kid, '버, 범…! 엄마야!', 2.6); sfx.play('scared'); }, cam: (k) => S.on(kid, 0.3, 3.4 - k * 0.6, { p: 0.02, h: 0.9 }) }, { sec: 3.4, cut: true, on: () => { me.play('fmLook', 1.6); const p = PASS[PASS.length - 1]; kid.walk([[p[0], p[1]]], 6); S.say('아이가 울며 달아난다. …그래, 고개 너머까지 그대로 뛰어라.', '산군'); }, cam: (k) => S.on(me, 0.4, 4 - k * 0.5, { p: 0.05, h: 1.1 }) }]); await S.sec(0.2); if (S.t < 34) await S.sec(34 - S.t); S.mark(1); S.mark(2); }
    void spook; void pt; S.mark(3); S.lock++; S.goal(null); const p = PASS[PASS.length - 1]; S.mood = 'tale'; kid.at(p[0] + 6, p[1] + 9, atan2(-6, -9)); const gm = S.man('lady', p[0], p[1] - 2, { r: 0.6, seed: 9 }); gm.lamp(); kid.go(p[0] + 0.8, p[1] - 0.8, c === FEAR ? 6 : 3.4); me.at(p[0] + 20, p[1] + 21, -2.4); S.reed([p[0] + 20, p[1] + 21]);
    await S.cine([
      { sec: 4.2, cut: true, on: () => { S.bub(kid, c === FEAR ? '할머니! 범이요, 범이 따라왔어요!' : '할머니!', 2.6); S.later(2.2, () => S.bub(gm, c === FEAR ? '세상에, 다시는 혼자 넘지 마라.' : '아이고, 내 새끼. 혼자 넘어왔느냐.', 3)); }, cam: (k) => ({ x: p[0] + 1, y: gm.y + 1, z: p[1] - 1, yaw: -2.5 + k * 0.1, pitch: 0.06, dist: 6.6 - k * 0.6, fov: 40 }) },
      { sec: 3.6, on: () => S.bub(kid, c === WARM ? '아니요. 산신님이 같이 와 주셨어요.' : c === ALONE ? '이상해요. 하나도 안 무서웠어요.' : '으앙…', 3.2), cam: () => ({ x: p[0] + 1, y: gm.y + 1, z: p[1] - 1, yaw: -2.4, pitch: 0.06, dist: 5.8, fov: 40 }) },
      { sec: 4.2, cut: true, on: () => { me.play('fmLook', 2.4); S.say(c === WARM ? '산신이라니. 나는 그저 지나가던 길이었다.' : c === ALONE ? '아이가 고개를 한 번 돌아보았다. 나는 억새 속에 있었다.' : '사람 말은 모르겠으나, 저 울음이 무엇인지는 안다.', '산군'); }, cam: (k) => S.on(me, 0.5 - k * 0.2, 4 + k * 0.6, { p: 0.05, h: 1.1 }) },
    ], { hold: true }); S.lock--;
  });
  S.end(c);
}

// ================================================================ 넷째 날: 쇠 냄새
async function trap(S) {
  const me = S.me, { fx, sfx } = S.g; S.mood = 'wild'; S.sky = { k: 'fog', v: 0.25 }; let c = -1, first = true;
  const SPOT = [[-168, 74], [-182, 50], [-204, 66], [-196, 88], [-214, 44], [-190, 28]];
  await S.leg(async () => {
    S.from(-146, 92, -2); S.bound = { x: -188, z: 60, r: 66 }; S.reed([-160, 84], [-176, 62], [-198, 56], [-206, 82]); S.grit = true; me.grit = 5; let left = SPOT.length;
    const T = SPOT.map(([x, z], i) => { const t = { x, z, i, p: S.prop('trap', x, z, i * 1.1, { s: 1.5 }), l: S.prop('leaves', x, z, i * 2, { s: 1.45 }), seen: false, shut: false }; return t; });
    // 넷째 덫에는 새끼 사슴이 먼저 걸려 있다
    const fawn = S.man('tale:fawn', SPOT[3][0] + 0.2, SPOT[3][1] + 0.4, { r: 1, rad: 0.3 }); T[3].seen = true; let cry = 1; fawn.act = (dt) => { if (!fawn.ok && (cry -= dt) < 0) { cry = 3.4; fawn.play('hit', 0.4); if (me.dist(fawn) < 34) { S.bub(fawn, '삐이…', 1.4); S.sound('moo', fawn, { rate: 2, gain: 0.35 }); } } };
    const shut = (t, by) => { if (t.shut) return; t.shut = true; t.seen = true; S.rid(t.p); S.rid(t.l); t.p = S.prop('trapshut', t.x, t.z, t.i * 1.1, { s: 1.5 }); const y = groundAt(t.x, t.z); fx.sparks(t.x, y + 0.4, t.z, { color: '#ffe0a0', n: 16, speed: 6 }); fx.shards(t.x, y + 0.2, t.z, { color: '#c8642e', color2: '#d89a3c', n: 14, speed: 4, size: 0.2 }); S.g.sfx.play('chain'); S.g.sfx.play('clang', { gain: 0.7 }); S.g.cam.addShake(0.12); left--; if (t.i === 3) { fawn.ok = true; fawn.go(-160, 130, 9); S.say('작은 것이 절뚝이며 숲으로 뛰어갔다.', '산군', 3); } if (by) return; if (left) S.note(`덫을 부쉈다. 남은 덫 ${left}`); };
    for (const t of T) S.spot({ x: t.x, z: t.z, r: 3.3, label: '부수기', icon: 'claw', when: () => t.seen && !t.shut, do: () => { me.play('fmClawR', 0.5); S.later(0.2, () => shut(t)); } });
    const smell = () => { const o = T.filter((t) => !t.shut).sort((a, b) => me.dist(a) - me.dist(b)); S.scents = o.slice(0, 2).map((t) => ({ pts: trail(me.x, me.z, t.x, t.z, 4), color: '#a8c4e8', name: '쇠 냄새' })); for (const t of o) if (me.dist(t) < 24) { t.seen = true; const y = groundAt(t.x, t.z); fx.ring(t.x, t.z, { rad: 1.6, color: '#ff8a5a', life: 1.4, width: 0.4 }); fx.glints(t.x, y + 0.4, t.z, { color: '#ffb08a', n: 9, rad: 0.7, life: 1.4, rise: 0.8 }); } }; S.onSniff = smell;
    let glow = 0; S.tick = (dt) => { glow -= dt; const pulse = glow < 0; if (pulse) glow = 1.1; for (const t of T) { if (t.shut) continue; const d = me.dist(t); if (t.seen && pulse && d < 40) fx.ring(t.x, t.z, { rad: 1.2, color: '#ff9a6a', life: 0.9, width: 0.3 }); if (d < 0.95 && !me.jump && t.i !== 3) { shut(t, 1); S.hurt(1, t.x, t.z); me.lame = 3.5; S.note('덫을 밟았다!'); } } if (me.lame > 0) me.lame = max(0, me.lame - dt); };
    if (first) { first = false; await S.cine([
      { sec: 3.6, cut: true, on: () => { me.play('fmSniff', 2.6); S.say('소나무 숲에 쇠 냄새가 난다.\n사람들이 덫을 깔고 갔다.', '산군'); }, cam: (k) => S.on(me, 0.6 - k * 0.2, 4.4 - k * 0.5, { p: 0.04, h: 1 }) },
      { sec: 3.4, cut: true, on: () => { S.bub(fawn, '삐이…', 2); S.say('작은 것이 벌써 하나 걸려 울고 있다.', '산군'); }, cam: (k) => S.on(fawn, 0.7 - k * 0.2, 4.4, { p: 0.12, h: 0.6 }) },
    ]); }
    S.task(`냄새로 덫을 찾아 모두 부순다`); S.want = 'nose'; await S.until(() => S.nose > 0 || left < 6); S.want = ''; S.note('낙엽 밑에 숨은 덫이 드러난다. 밟지 말고 옆에서 부순다');
    await S.until(() => left <= 0); S.mark(1); S.scents = []; S.grit = false; S.onSniff = null; S.say('쇠 냄새가 가셨다. 목이 마르다.', '산군', 4); S.task('샘가로 간다'); S.prop('spring', -150, 40, 0); S.goal(-150, 44, '샘'); me.grit = 5; S.tick = null; me.lame = 0;
    await S.until(() => me.dist({ x: -150, z: 44 }) < 9 && !me.jump);
    // 냄새가 나지 않던 하나
    const x = me.x + sin(me.r) * 0.6, z = me.z + cos(me.r) * 0.6, big = S.prop('trapshut', x, z, me.r + PI / 2, { s: 1.6 }); S.prop('chain', x, z, me.r + 2.4, { s: 1.6 }); S.prop('leaves', x, z, 1, { s: 1.6 }); me.sp = 0; me.play('hit', 0.5); sfx.play('chain'); sfx.play('clang'); S.g.cam.addShake(0.4); fx.sparks(x, me.y + 0.4, z, { n: 14, speed: 6 }); S.hud.hurt(); S.goal(null); S.mark(2); me.lame = 99; const w = S.man('tg_wood', me.x + sin(me.r + 0.5) * 22, me.z + cos(me.r + 0.5) * 22, { r: me.r + PI, seed: 6 }); w.hold('axe', 'R', { rot: [0.3, 0, 0] });
    await S.cine([
      { sec: 3, cut: true, on: () => { me.play('fmRoar', 1.3); S.say('진흙으로 냄새를 가린 놈이 하나 더 있었다!', '산군'); }, cam: (k) => S.on(me, 0.8, 4.4 - k * 0.6, { p: 0.16, h: 0.8 }) },
      { sec: 3.4, cut: true, on: () => { S.say(''); w.go(me.x + sin(me.r + 0.5) * 9, me.z + cos(me.r + 0.5) * 9, 3); S.bub(w, '누가 우는… 헉, 버, 범이다!', 3); }, cam: (k) => S.on(w, 0.35, 4.6 - k * 0.5, { p: 0.06, h: 1.2 }) },
      { sec: 3, on: () => { w.play('e_wow', 1.4); S.bub(w, '…덫에 발이 물렸구나. 많이 아프겠다.', 3.2); }, cam: () => S.on(w, 0.3, 4, { p: 0.06, h: 1.2 }) },
    ], { yaw: me.r });
    let pull = 0, done = -1, calm = 0, pain = 4, flin = 0; const near = () => w.dist(me); S.heldLabel = '이빨로 뽑기'; w.go(me.x + sin(me.r + 0.35) * 2.6, me.z + cos(me.r + 0.35) * 2.6, 0.7);
    S.task('가만히 있으면 나무꾼이 다가온다 · 스스로 뽑거나 · [포효]로 쫓는다'); S.say('도끼를 든 사람이 다가온다.', '산군', 3);
    S.held = (k) => { if (done >= 0) return; if (k === 'act') { pull++; me.play('fmBite', 0.32); sfx.play('chain', { gain: 0.6, rate: 0.9 + pull * 0.04 }); fx.sparks(x, me.y + 0.3, z, { n: 5, speed: 4 }); S.g.cam.addShake(0.08); if (pull === 1) S.bub(w, '저, 저런. 제 발을 물고 있네.', 2); if (pull >= 12) done = ALONE; } else if (k === 'roar') { done = FEAR; S.held = null; S.roar(true); } else { flin++; me.play('fmLook', 0.5); w.halt(); w.stun = 1.4; calm = max(0, calm - 2); S.bub(w, '워, 워. 가만있어라. 해치지 않는다.', 2); w.path = [[me.x + sin(me.r + 0.35) * 2.6, me.z + cos(me.r + 0.35) * 2.6]]; } };
    S.tick = (dt) => { if (done >= 0) return; if (near() < 3.2) { if (!calm) { w.halt(); w.face(x, z); w.play('e_sit', 1, { loop: true }); S.task('움직이지 않고 참는다'); S.bub(w, '옳지. 잠깐이면 된다.', 2.4); S.heldLabel = '이빨로 뽑기'; } calm += dt; if ((pain -= dt) < 0) { pain = rnd(2, 3); S.hud.hurt(); S.g.cam.addShake(0.16); sfx.play('chain', { gain: 0.5 }); S.say(pick(['아프다!', '물어 버릴까!', '저 도끼를 어디에 쓰려는가!']), '산군', 1.3); } if (calm > 8.5) done = WARM; } else calm = max(0, calm); };
    await S.until(() => done >= 0); c = done; S.held = null; S.tick = null; S.task(''); S.lock++; me.lame = 0; await S.sec(c === FEAR ? 1.2 : 0.3); S.rid(big); S.prop('trap', x, z, me.r + PI / 2, { s: 1.6 }); sfx.play('snap'); sfx.play('clang'); fx.sparks(x, me.y + 0.4, z, { n: 14, speed: 6 }); S.mark(3); S.mood = 'tale';
    if (c === FEAR) { w.stop(); w.free(); w.go(me.x + sin(me.r + 0.5) * 34, me.z + cos(me.r + 0.5) * 34, 6.6); S.bub(w, '사, 사람 살려!', 2.2); } else if (c === ALONE) { w.stop(); w.go(me.x + sin(me.r + 0.5) * 7, me.z + cos(me.r + 0.5) * 7, 1.6); } else { w.stop(); w.play('e_bow', 1.6); S.later(1, () => S.bub(w, '이제 됐다. 어서 가거라.', 3)); }
    await S.cine([
      { sec: 4, cut: true, on: () => S.say(c === WARM ? '쇠가 벌어졌다. 사람 손이 따뜻하다는 것을 처음 알았다.' : c === ALONE ? '피 맛과 쇠 맛이 섞였다. 발은 빠졌다.' : '사람이 도끼도 버리고 달아났다.\n쇠는 한참 뒤에야 제 이빨로 뽑았다.', '산군'), cam: (k) => S.on(me, 0.7 - k * 0.2, 5.4 - k * 0.4, { p: 0.12, h: 1 }) },
      { sec: 4, on: () => { me.play('fmLook', 2); S.say(c === WARM ? '나는 그 냄새를 오래 기억할 것이다.' : c === ALONE ? '나무꾼은 끝까지 서서 보고만 있었다. 그것으로 됐다.' : '그 사람은 해치러 온 것이 아니었을지도 모른다.', '산군'); }, cam: (k) => S.on(me, 0.5 - k * 0.3, 5 + k * 1.6, { p: 0.12, h: 1.2 }) },
    ], { hold: true }); S.lock--; void flin;
  });
  S.end(c);
}

// ================================================================ 다섯째 날: 붉은 바람
async function fire(S) {
  const me = S.me, { fx, sfx } = S.g; S.mood = 'wild'; S.heat = 0.4; let c = -1, first = true, blaze = null, saved = 0, freed = false; const base = S.sky; S.tone = null;
  const DEN = [-128, 124], ROCK = [-68, 106], BYRE = [-62, 194], wave = (z) => sin(z * 0.071) * 7 + sin(z * 0.19 + 1) * 3;
  await S.leg(async () => {
    saved = 0; freed = false; S.sky = base; S.from(-104, 152, -1.6); S.grit = true; me.grit = 5; let front = -176, sp = 0, gone = false; S.heat = 0.5;
    const at = []; for (let ix = 0; ix < 15; ix++) for (let iz = 0; iz < 11; iz++) { const z = 84 + iz * 13 + (ix % 2) * 6, x = -184 + ix * 9.5 + wave(z); at.push({ x, z, y: groundAt(x, z) - 0.1, s: 1.5 + ((ix * 7 + iz * 13) % 5) * 0.22 }); } blaze = new Blaze(S.scene, at); for (const m of blaze.list) { if (!m.parent) S.scene.add(m); S.props.push(m); }
    S.prop('den', DEN[0], DEN[1], 1.2, { s: 1.1 }); S.blocks.push([DEN[0] - 1.6, DEN[1] - 0.6, 1.6]); S.prop('spring', ROCK[0] - 4, ROCK[1] - 3, 0, {}); S.prop('byre', BYRE[0], BYRE[1], PI); const gate = S.prop('byregate', BYRE[0], BYRE[1] - 1.9, PI);
    const cub = [0, 1].map((i) => S.man('tale:cub', DEN[0] + 1.6 + i * 1.2, DEN[1] + 1.8 + i * 0.7, { r: 1.6, rad: 0.25 })), cow = [0, 1].map((i) => S.man(i ? 'ox:geom' : 'ox:nureong', BYRE[0] - 1.1 + i * 2.2, BYRE[1] + 0.2, { r: PI, rad: 0.7, ghost: true })), old = S.man('farmer', BYRE[0] + 4, BYRE[1] - 6, { r: -0.8, seed: 5 });
    cub.forEach((q, i) => { let t = i; q.act = (dt) => { if (!q.home && !q.held2 && (t -= dt) < 0) { t = rnd(2, 3.4); if (me.dist(q) < 40) { S.bub(q, pick(['미야…', '미야!']), 1.2); S.sound('meow', q, { rate: 1.3, gain: 0.4 }); } } }; });
    let ct = 0; for (const o of cow) o.act = (dt) => { if (!freed && (ct -= dt) < 0) { ct = rnd(2, 4); S.sound('moo', o, { gain: 0.7 }); if (me.dist(o) < 40) S.bub(o, '음머어!', 1.4); } };
    // 불길: 서쪽에서 마을 쪽으로 밀려온다
    let smoke = 0, burn = 0; S.tick = (dt) => {
      front += sp * dt; blaze.update(dt, me, 0); for (const m of blaze.list) { const f = m.position.x - wave(m.position.z); m.visible = f < front && f > front - 44 && hypot(m.position.x - me.x, m.position.z - me.z) < 120; }
      if ((smoke -= dt) < 0) { smoke = 0.14; const z = me.z + rnd(-34, 34), x = front + wave(z) + rnd(-10, 1), y = groundAt(x, z); if (abs(x - me.x) < 80) { fx.puffs(x, y + 3.4, z, { color: '#4a4048', color2: '#8a7a78', n: 2, speed: 1.6, size: 2.2, life: 2.2, up: 2.6, alpha: 0.6, grow: 2.2 }); fx.glints(x + 4, y + 2, z, { color: '#ffa24a', n: 2, rad: 3, life: 1.4, rise: 2.6 }); } }
      const near = front + wave(me.z) - me.x; if (sp && near > -1.5) { if ((burn -= dt) < 0) { burn = 1; S.hurt(1, me.x - 3, me.z); fx.flames(me.x, me.y, me.z, { n: 6 }); S.note('뜨겁다! 불길에서 떨어진다'); } }
      for (const [i, q] of cub.entries()) if (!q.home && !q.held2 && sp && front + wave(q.z) > q.x - 5) { q.home = 2; q.walk([[-100 + i * 2, 112], [ROCK[0] + i, ROCK[1] + 2]], 8); S.bub(q, '미야!', 1.6); S.say('새끼들이 불똥을 밟으며 제 발로 뛰쳐나왔다.', '산군', 3.4); }
      if (!freed && sp && front + wave(BYRE[1]) > BYRE[0] - 5) { gone = true; }
    };
    S.sound2 = 1; if (first) { first = false; front = -150; await S.cine([
      { sec: 3.8, cut: true, on: () => { sfx.play('gust'); S.say('마른바람에 불이 붙었다.', '산군'); }, cam: (k) => ({ x: -140, y: groundAt(-140, 150) + 4, z: 150, yaw: -PI / 2, pitch: 0.12, dist: 26 - k * 4, fov: 46 }) },
      { sec: 3.4, cut: true, on: () => { S.say('굴에는 어미 잃은 새끼들이 있다.', '산군'); front = -176; }, cam: (k) => S.on(cub[0], 0.4, 4.4 - k * 0.4, { p: 0.1, h: 0.5 }) },
      { sec: 3.6, cut: true, on: () => { old.play('e_cry', 2); S.bub(old, '소야! 빗장이, 빗장이 안 열린다!', 3.2); S.say('마을 끝 외양간에서는 소가 운다.', '산군'); }, cam: (k) => ({ x: BYRE[0], y: groundAt(...BYRE) + 1.6, z: BYRE[1] - 2, yaw: 0.35, pitch: 0.1, dist: 11 - k, fov: 42 }) },
    ]); } S.mark(1);
    sp = 1.55; S.task('불길보다 먼저! 새끼들과 외양간'); S.later(1, () => S.note('어느 쪽부터 갈지는 스스로 고른다'));
    const pins = () => { S.pins = []; if (me.mouth) S.pins.push({ x: ROCK[0], z: ROCK[1], name: '물가 바위', color: '#8fd4f0' }); else if (cub.some((q) => !q.home)) S.pins.push({ x: DEN[0] + 2, z: DEN[1] + 2, name: '굴', color: '#8fb4d8' }); if (!freed && !gone) S.pins.push({ x: BYRE[0], z: BYRE[1] - 4, name: '외양간', color: '#ffb84a' }); }; pins();
    cub.forEach((q) => S.spot({ on: q, r: 2.8, label: '물기', icon: 'bite', when: () => !q.home && !q.held2 && !me.mouth, do: () => { q.held2 = true; me.play('fmPick', 0.7); S.later(0.3, () => { q.w = null; q.group.parent?.remove(q.group); q.sit = () => {}; me.take(q.group, [0, -0.13, 0.27], [0.5, PI / 2, 0], q.group.scale.x); pins(); }); } }));
    const safe = S.spot({ x: ROCK[0], z: ROCK[1], r: 5, label: '내려놓기', icon: 'put', when: () => me.mouth, do: () => { const g = me.drop(), q = cub.find((o) => o.group === g); if (q) { q.held2 = false; q.home = 1; q.sit = null; q.x = ROCK[0] + saved * 1.4; q.z = ROCK[1] + 1; q.y = groundAt(q.x, q.z); q.v = 0; saved++; S.bub(q, '미야.', 1.6); } pins(); S.note(saved === 1 ? '하나 더 있다' : '새끼들은 이제 괜찮다'); } }); void safe;
    let hp = 3; S.spot({ x: BYRE[0], z: BYRE[1] - 2.6, r: 4.2, label: '부수기', icon: 'claw', when: () => !freed && !gone && !me.mouth, do: () => { me.play(hp % 2 ? 'fmClawR' : 'fmClawL', 0.42); S.later(0.17, () => { hp--; sfx.play(hp > 0 ? 'creak' : 'broke'); S.g.cam.addShake(0.14); fx.shards(BYRE[0], groundAt(...BYRE) + 0.9, BYRE[1] - 2, { color: '#8a6442', n: 12, speed: 5 }); if (hp <= 0 && !freed) { freed = true; S.rid(gate); cow.forEach((o, i) => { o.go(BYRE[0] - 1 + i * 3, BYRE[1] - 12, 7); S.later(1.2, () => o.walk([[BYRE[0] + 30, BYRE[1] - 10 + i * 4], [BYRE[0] + 60, BYRE[1] + i * 5]], 7)); }); S.bub(old, '소가 나왔다! 범이, 범이 문을 부쉈어!', 3); old.play('e_wow', 1.6); pins(); } }); } });
    let was = ''; await S.until(() => { const k = `${cub.map((q) => +!!q.home)}${freed}${gone}${!!me.mouth}`; if (k !== was) { was = k; pins(); } return cub.every((q) => q.home) && (freed || gone); }); S.mark(2); sp = 0.9; S.pins = []; S.task('');
    if (gone && !freed) { S.say('외양간 지붕에 불이 붙었다. 소들은 노인이 도끼로 겨우 끌어냈다.', '산군', 4.4); cow.forEach((o, i) => o.walk([[BYRE[0] + 8, BYRE[1] - 8], [BYRE[0] + 50, BYRE[1] + i * 5]], 6)); }
    c = freed ? WARM : saved > 0 ? ALONE : FEAR; await S.sec(1); S.sky = { k: 'rain', v: 1 }; S.lock++; sp = 0; S.grit = false; await S.sec(1.2); S.mark(3); S.mood = 'tale'; S.heat = 0; const all = blaze.list.slice(); S.tick = (dt) => { blaze.update(dt, me, 0); for (const m of all) { m.visible = m.scale.x > 0.25 && hypot(m.position.x - me.x, m.position.z - me.z) < 90 && m.position.x - wave(m.position.z) < front && m.position.x - wave(m.position.z) > front - 44; m.scale.multiplyScalar(1 - dt * 0.28); m.updateMatrix(); m.updateMatrixWorld(true); } }; me.at(-74, 128, -1.2); if (me.mouth) me.drop();
    cub.forEach((q, i) => { q.sit = null; if (!q.group.parent) S.scene.add(q.group); q.held2 = false; q.home = 1; q.at(-71 + i * 1.2, 126.4 - i, -1.2); });
    await S.cine([
      { sec: 4.2, cut: true, on: () => { sfx.play('thunder', { gain: 0.5 }); S.say(c === FEAR ? '불길에 놀라 울부짖기만 했다. 비가 산을 살렸다.' : '빗방울이 떨어졌다. 불이 주저앉는다.', '산군'); if (c === FEAR) me.play('fmRoar', 1.5); }, cam: (k) => S.on(me, 0.6 - k * 0.2, 6 + k * 0.5, { p: 0.12, h: 1.1 }) },
      { sec: 4.2, on: () => { me.play('fmLook', 2.2); S.say(c === WARM ? '노인이 멀리서 허리를 굽혔다. 소가 한 번 길게 울었다.' : c === ALONE ? '새끼들이 배 밑으로 파고든다. 내 새끼도 아닌 것들이.' : '사람들은 불보다 내 울음소리를 더 오래 이야기했다.', '산군'); }, cam: (k) => S.on(me, 0.4 - k * 0.2, 5.4, { p: 0.08, h: 1 }) },
    ], { hold: true }); S.lock--;
  });
  S.end(c);
}

// ================================================================ 여섯째 날: 몰이꾼의 북
async function hunt(S) {
  const me = S.me, { fx, sfx } = S.g, k = countMarks(S.marks), kind = k[0] >= 3, grim = k[2] >= 2; S.mood = 'battle'; S.heat = 0.3; let c = -1, first = true;
  let gap = 0; const CRAG = [58, -72], bowman = (x, z, r, i, o = {}) => { const a = S.man('tg_hunter', x, z, { r, seed: 11 + i, ...o }); a.hold('bow', 'L'); return a; };
  const volley = (a, o) => { if (S.t < gap) { a.cd = rnd(0.2, 0.6); return; } gap = S.t + (grim ? 0.75 : 0.95); a.cd = rnd(2, 3.2); S.shoot(a, me.x + sin(me.r) * me.sp * 0.42, me.z + cos(me.r) * me.sp * 0.42, o); };
  // 북소리가 산 위에서 내려온다
  await S.leg(async () => {
    S.from(-14, -186, 0.1); S.grit = true; me.grit = 5; S.reed([-28, -170], [-4, -164], [14, -158], [-44, -152], [-18, -146], [6, -140], [26, -146], [-32, -132], [-8, -124], [16, -122], [38, -132], [-54, -136]); S.bound = { x: -8, z: -148, r: 70, say: '그쪽은 벼랑이거나 몰이꾼이다' };
    const drums = [-46, -26, -6, 14, 34].map((x, i) => { const a = S.man('tg_beater', x, -224 + abs(i - 2) * 5, { seed: i + 2, r: 0 }); a.hold('drum', 'L'); a.go(x, -112, 1.5); S.watch(a, { see: 15, half: 0.8, on: () => { if (hot <= 0) S.bub(a, '여기다! 범이 여기 있다!', 2); a.w.k = 0; a.w.hot = false; alarm(5); } }); let b = i * 0.2; a.act = (dt) => { if ((b -= dt) < 0) { b = 0.75; if (i % 2 === 0) S.sound('drumLow', a, { rate: 1 + i * 0.05, gain: 0.8 }); a.play('cheer', 0.7); } }; return a; });
    let hot = 0; const alarm = (s) => { if (hot <= 0) { sfx.play('alarm'); S.note('들켰다! 화살이 날아온다'); } hot = max(hot, s); };
    const bows = [[-50, -118], [-24, -112], [2, -114], [28, -114], ...(grim ? [[-37, -126], [15, -126]] : [])].map(([x, z], i) => { const a = bowman(x, z, PI, i), soft = kind && i === 1; let q = i; S.watch(a, { see: soft ? 9 : 17, half: 0.55, on: () => { a.w.k = 0; a.w.hot = false; if (soft) { S.bub(a, '…못 본 걸로 하겠소. 어서 가시오.', 3); a.w.off = true; a.tr = 0; } else { if (hot <= 0) S.bub(a, '범이다! 쏴라!', 1.6); alarm(5); } } }); a.cd = 1 + i * 0.4; a.act = (dt) => { q += dt; if (hot > 0 && !soft && me.dist(a) < 34) { a.face(me.x, me.z); if ((a.cd -= dt) < 0 && S.clear(a, me)) volley(a); } else if (!a.w.off && !(a.w.up && a.w.k > 0.4)) a.tr = PI + sin(q * 0.5 + i) * 0.95; }; a.onRoar = (o, d) => { if (d < 16) { a.stun = 2.6; a.play('e_wow', 1.6); } }; return a; });
    S.tick = (dt) => { hot = max(0, hot - dt); for (const a of drums) if (a.dist(me) < 3 && !me.jump) S.fail('몰이꾼들에게 에워싸였다…'); };
    if (first) { first = false; await S.cine([
      { sec: 3.8, cut: true, on: () => { sfx.play('drumLow'); S.later(0.7, () => sfx.play('drumLow')); S.later(1.4, () => sfx.play('drumLow')); S.say('북소리가 산을 에워쌌다.', '산군'); }, cam: (q) => ({ x: -6, y: groundAt(-6, -218) + 1.6, z: -217, yaw: PI + 0.25, pitch: 0.06, dist: 12 - q * 2, fov: 44 }) },
      { sec: 3.4, cut: true, on: () => { me.play('fmLook', 2); S.say(grim ? '마을에 겁을 준 값이다. 활잡이가 많다.' : '오늘은 내가 쫓긴다.', '산군'); }, cam: (q) => S.on(me, 0.5 - q * 0.2, 4.2 - q * 0.4, { p: 0.05, h: 1.1 }) },
      { sec: 3.4, cut: true, on: () => S.say('북은 위에서 몰고, 활은 아래에서 기다린다.\n그 사이로 빠져나간다.', '산군'), cam: (q) => ({ x: -10, y: groundAt(-10, -116) + 1.8, z: -117, yaw: 0.2, pitch: 0.1, dist: 15 - q, fov: 44 }) },
    ]); }
    S.task('활잡이들 사이로 산을 빠져나간다'); S.goal(-6, -98, '산 아래'); await S.until(() => me.z > -101 && me.z < 0); S.goal(null); S.mark(1);
  });
  // 쫓기는 길
  await S.leg(async () => {
    S.bound = null; S.from(-6, -98, -0.9); for (const a of [...S.list]) S.drop(a); S.grit = true; me.grit = 5; S.heat = 0.8; S.reed([-26, -84], [-40, -70], [20, -84], [34, -66], [44, -84]); const dogs = [[-14, -112], [-2, -114]].map(([x, z], i) => S.foe(i ? 'dog:white' : 'dog:yellow', x, z, { hp: 2, run: 10.8, reach: 1.5, wind: 0.5, rest: 1.8, scale: 1.15 })); for (const d of dogs) { d.onDie = null; const was = d.hit.bind(d); d.hit = (n, x, z, q) => { was(min(n, d.hp - 0.01), x, z, q); if (d.hp < 1.2) { d.foe = false; d.act = null; S.bub(d, '깨갱!', 1.4); d.go(d.x - 40, d.z - 30, 9); S.later(5, () => S.drop(d)); } }; }
    const bows = [[10, -66], [30, -100], [46, -56]].map(([x, z], i) => { const a = bowman(x, z, 0, i + 6); a.cd = 0.6 + i * 0.5; a.act = (dt) => { a.face(me.x, me.z); if ((a.cd -= dt) < 0 && me.dist(a) < 36 && me.dist(a) > 4) volley(a, { sp: 30 }); }; a.onRoar = (o, d) => { if (d < 14) { a.stun = 3; a.play('e_wow', 1.6); } }; return a; }); void bows;
    S.prop('crag', CRAG[0], CRAG[1], PI * 0.75); S.blocks.push([CRAG[0] - 2.6, CRAG[1] + 2.6, 3.6], [CRAG[0], CRAG[1] + 0.2, 2.6], [CRAG[0] - 3.4, CRAG[1] - 1, 2.6], [CRAG[0] + 1, CRAG[1] + 3.8, 2.6]);
    // 서쪽 골짜기로 뛰다가 길이 막혀 되돌아 뛴다
    S.task('사냥개를 따돌리고 서쪽 골짜기로'); S.goal(-58, -62, '골짜기'); await S.until(() => me.dist({ x: -58, z: -62 }) < 17);
    const wall = [[-66, -66], [-62, -58], [-58, -50], [-68, -74]].map(([x, z], i) => { const a = i % 2 ? bowman(x, z, 2, i + 20) : S.man('tg_hunter', x, z, { r: 2, seed: i + 20 }); if (i % 2 === 0) a.lamp('torch'); a.go(x + 9, z - 3, 3.2); a.cd = 1.2 + i * 0.3; a.act = (dt) => { if (a.path.length) return; a.face(me.x, me.z); if (i % 2 && (a.cd -= dt) < 0 && me.dist(a) < 34) volley(a); }; if (i === 1) S.bub(a, '이쪽은 막았다! 벼랑으로 몰아라!', 2.4); return a; }); void wall; sfx.play('alarm'); S.say('길이 막혔다. 되돌아 뛴다!', '산군', 2.6); S.g.cam.addShake(0.12);
    S.task('사냥개와 화살을 따돌리고 벼랑 쪽으로'); S.goal(CRAG[0], CRAG[1] - 8, '벼랑'); S.later(0.6, () => S.note('화살 길이 붉게 비치면 옆으로 [뛰어들기]')); await S.until(() => me.dist({ x: CRAG[0] + 2, z: CRAG[1] - 5 }) < 9); S.goal(null); S.mark(2);
  });
  // 벼랑에 매달린 사람
  await S.leg(async () => {
    S.from(CRAG[0] - 4, CRAG[1] - 13, 0.6); for (const a of [...S.list]) S.drop(a); if (!S.blocks.length) { S.prop('crag', CRAG[0], CRAG[1], PI * 0.75); S.blocks.push([CRAG[0] - 2.6, CRAG[1] + 2.6, 3.6], [CRAG[0], CRAG[1] + 0.2, 2.6], [CRAG[0] - 3.4, CRAG[1] - 1, 2.6], [CRAG[0] + 1, CRAG[1] + 3.8, 2.6]); } S.grit = true; me.grit = 5; S.heat = 0.2; S.mood = 'wild';
    const a0 = PI * 0.75, hx = CRAG[0] + sin(a0) * 2.7 + cos(a0) * -0.3, hz = CRAG[1] + cos(a0) * 2.7 - sin(a0) * -0.3, lad = S.man('tg_beater', hx, hz, { ghost: true, r: a0, seed: 3 }); lad.up = 3.3; lad.y += 3.3; lad.play('f_puff', 1, { loop: true });
    await S.cine([
      { sec: 3.4, cut: true, on: () => { S.bub(lad, '거, 거기 누구 없소! 손이 미끄러지오!', 3.2); S.say(''); }, fix: 1, cam: (q) => ({ x: hx, y: lad.y + 0.6, z: hz, yaw: a0 + PI - 0.4 + q * 0.1, pitch: -0.05, dist: 7 - q, fov: 42 }) },
      { sec: 3.6, cut: true, on: () => { me.play('fmLook', 2); S.say('북을 치던 놈 하나가 벼랑 소나무에 매달렸다.\n사냥꾼들의 발소리가 가깝다.', '산군'); }, cam: (q) => S.on(me, 0.5, 4.2 - q * 0.4, { p: 0.05, h: 1.1 }) },
    ], { yaw: atan2(hx - me.x, hz - me.z) });
    let pickd = -1, t0 = S.t, came = false, hits = 0; const men = []; S.pins = [{ x: hx, z: hz, name: '매달린 사람', color: '#ffb84a', near: 3 }, { x: 78, z: -28, name: '빠져나갈 길', color: '#8fb4d8' }]; S.task('구한다 · 지나친다 · 쫓아온 사냥꾼에게 달려든다');
    S.spot({ x: hx + sin(a0) * 1.4, z: hz + cos(a0) * 1.4, r: 4, label: '물어 내리기', icon: 'bite', do: () => { pickd = WARM; } }); S.onRoar = () => { if (men.some((m) => me.dist(m) < 16)) pickd = FEAR; };
    let cry = 4; S.tick = (dt) => { if ((cry -= dt) < 0) { cry = 5; S.bub(lad, pick(['사람 살려!', '더는 못 버티겠소!', '어머니…']), 2); } if (!came && S.t - t0 > 7) { came = true; S.say('사냥꾼들이 왔다.', '산군', 2.4); [[-16, -16], [-20, -8], [-12, -22]].forEach(([dx, dz], i) => { const m = bowman(CRAG[0] + dx - 8, CRAG[1] + dz - 6, 0.8, i + 12, { rad: 0.5 }); m.go(CRAG[0] + dx, CRAG[1] + dz, 4.4); m.cd = 2.4 + i * 0.8; m.onClaw = () => { hits++; m.stun = 1; m.play('hit', 0.5); m.free(); S.bub(m, pick(['활이…!', '으악!']), 1.4); if (hits >= 2) pickd = FEAR; }; m.act = (q) => { if (m.path.length || !m.held.length) return; m.face(me.x, me.z); if ((m.cd -= q) < 0) volley(m, { sp: 28, wind: 1.05 }); }; men.push(m); }); } if (me.dist({ x: 78, z: -28 }) < 6 && pickd < 0) pickd = ALONE; };
    await S.until(() => pickd >= 0); c = pickd; S.tick = null; S.pins = []; S.spots = []; S.onRoar = null; S.lock++; S.grit = false; S.task(''); S.heat = 0; S.mark(3); if (!men.length) [[-13, -13], [-16, -7], [-10, -18]].forEach(([dx, dz], i) => men.push(bowman(CRAG[0] + dx, CRAG[1] + dz, 0.8, i + 12))); for (const m of men) { m.act = null; m.halt(); }
    if (c === WARM) {
      const gx = hx + sin(a0) * 4.2, gz = hz + cos(a0) * 4.2; me.at(gx, gz, a0 + PI); me.jump = { t: 0, dur: 0.6, x0: gx, z0: gz, y0: me.y, x1: gx + sin(a0) * 0.6, z1: gz + cos(a0) * 0.6, y1: groundAt(gx, gz), h: 3.0 }; me.model.play('fmPounce', 0.8); sfx.play('dash'); S.later(0.3, () => { lad.up = 0; lad.at(gx + sin(a0) * 2 + 1, gz + cos(a0) * 2, a0 + PI); lad.stop(); lad.play('e_sit', 1, { loop: true }); fx.dust(gx, groundAt(gx, gz), gz, { n: 12, size: 0.8, speed: 3 }); });
      men.forEach((m, i) => { m.at(gx + sin(a0) * 12 + (i - 1) * 2.4, gz + cos(a0) * 12 - (i - 1) * 2, a0 + PI); });
      await S.cine([
        { sec: 3.2, cut: true, on: () => {}, cam: (q) => ({ x: gx, y: groundAt(gx, gz) + 1.4, z: gz, yaw: a0 + PI + 0.9, pitch: 0.1, dist: 8 - q, fov: 44 }) },
        { sec: 3.6, cut: true, on: () => { S.bub(men[1], '쏘지 마라! …사람을 살렸다.', 3.2); men[1].play('e_point', 1.4); S.later(1.2, () => { for (const m of men) m.free(); }); }, cam: (q) => S.on(men[1], 0.35, 5 - q * 0.4, { p: 0.06, h: 1.2 }) },
        { sec: 4.4, cut: true, on: () => { me.play('fmLook', 2.4); lad.stop(); lad.play('e_deepbow', 2.6); S.say('활 셋이 천천히 내려갔다.\n옷깃에서 땀과 북가죽 냄새가 났다.', '산군'); }, cam: (q) => S.on(me, 0.5 - q * 0.2, 4.6 + q * 0.6, { p: 0.06, h: 1.1 }) },
      ], { hold: true });
    } else if (c === ALONE) await S.cine([
      { sec: 4, cut: true, on: () => S.say('뒤에서 부르는 소리가 났다. 나는 돌아보지 않았다.', '산군'), cam: (q) => S.on(me, PI - 0.3, 6 + q, { p: 0.14, h: 1.4 }) },
      { sec: 4, cut: true, on: () => { men.forEach((m, i) => m.at(hx + sin(a0) * 4 + i * 1.3 - 1, hz + cos(a0) * 4 - i, a0 + PI)); S.bub(men[0], '꽉 잡아! 줄을 던져라!', 3); S.say('사람은 사람이 구하겠지.', '산군'); }, fix: 1, cam: (q) => ({ x: hx, y: lad.y - 0.6, z: hz, yaw: a0 + PI - 0.5, pitch: 0.02, dist: 10 - q, fov: 42 }) },
    ], { hold: true });
    else { S.roar(true); men.forEach((m) => { m.free(); m.play('e_wow', 1); m.go(m.x - 30, m.z - 26, 6.4); }); await S.cine([
      { sec: 3.6, cut: true, on: () => { S.bub(men[0], '달아나! 활을 버려!', 2.4); sfx.play('broke'); }, cam: (q) => S.on(me, 0.8, 7 + q, { p: 0.16, h: 1.2 }) },
      { sec: 4.4, on: () => { me.play('fmLook', 2.2); S.say('부러진 활을 밟고 섰다.\n매달린 놈은 제 동무들이 돌아와서야 내려왔다고 한다.', '산군'); }, cam: (q) => S.on(me, 0.5 - q * 0.2, 5 + q, { p: 0.08, h: 1.1 }) },
    ], { hold: true }); } S.lock--;
  });
  S.end(c);
}

// ================================================================ 이레째 날: 검은 비
async function rope(S) {
  const me = S.me, { fx, sfx, ents } = S.g, end = endOf(S.marks), warm = end === 0, fear = end === 2; S.sky = { k: 'rain', v: 1 }; S.mood = 'doom'; S.heat = 0.3; let first = true;
  const ink = (a) => { a.ink = '#3a2a5a'; let t = 0; const was = a.act.bind(a); a.act = (dt) => { was(dt); if ((t -= dt) < 0) { t = 0.35; fx.puffs(a.x, a.y + a.h * 0.6, a.z, { color: '#2a1a44', color2: '#5a3a8a', n: 1, speed: 0.5, size: 0.7, life: 0.7, up: 1, alpha: 0.7 }); } }; return a; };
  const spawn = (n, o = {}) => Array.from({ length: n }, (_, i) => { const q = PI + (i - (n - 1) / 2) * 0.42 + rnd(-0.08, 0.08), a = ink(S.foe(i % 3 === 2 ? 'mon:wolf' : 'mon:shadowtiger', sin(q) * 30, 138 + cos(q) * 30, { hp: i % 3 === 2 ? 3 : 5, run: 6.4, reach: 2.4, wind: 0.8, rest: 1.9, scale: 0.92, voice: 'growl', ...o })); fx.smoke(a.x, a.y + 0.6, a.z, { color: '#1c1230', n: 12, life: 0.9, size: 1.2 }); return a; });
  // 문 앞에 선 사람들
  const folk = () => { const L = []; if (warm) { for (const [i, k] of ['elder', 'tg_wood', 'villager_f', 'tg_beater', 'farmer', 'tg_watch'].entries()) { const a = S.man(k, (i - 2.5) * 2.7, 157.6 + abs(i - 2.5) * 0.5, { r: PI, seed: i + 2 }); a.lamp('torch'); a.cd = 3 + i * 1.1; L.push(a); } } else if (!fear) { const a = S.man('tg_girl', 2.4, 161, { r: PI, seed: 3 }); a.lamp(); L.push(a); } return L; };
  const help = (L, dt) => { if (!warm) return; for (const a of L) if ((a.cd -= dt) < 0) { a.cd = rnd(5, 7.5); const f = S.near((o) => o.foe && !o.dead, 17, a.x, a.z); if (!f) { a.cd = 1; continue; } a.face(f.x, f.z); a.play('cheer', 0.8); if (random() < 0.3) S.bub(a, pick(['산신님 뒤를 지켜라!', '불을 던져라!', '이쪽이다!']), 1.6); const x0 = a.x, z0 = a.z, y0 = a.y + 1.8, T = 0.6; for (let i = 0; i <= 8; i++) S.later(i / 8 * T, () => { const k = i / 8, x = lerp(x0, f.x, k), z = lerp(z0, f.z, k); fx.flames(x, lerp(y0, f.y + 0.6, k) + 4 * k * (1 - k) * 1.6, z, { n: 2, rad: 0.12, size: 0.5, life: 0.3 }); if (i === 8 && !f.gone) { f.hit(2, x0, z0, 1); fx.burst(f.x, f.y + 0.7, f.z, { rad: 1.4, color: '#ff8a2a' }); sfx.play('ignite', { gain: 0.6 }); } }); } };
  let lit = false; const mercy = (L) => { if (lit || warm || me.grit > 1) return; if (!fear && L[0]) { lit = true; me.grit = 5; S.bub(L[0], '산신님! 여기 불 있어요!', 3); fx.pillar(L[0].x, L[0].z, { color: '#ffd27a', rad: 0.8, height: 6, life: 1.2 }); S.say('작은 등불 하나가 문밖에 켜졌다. 재를 넘던 그 아이다.', '산군', 4); } else if (fear) { lit = true; me.grit = 5; S.say('문은 열리지 않는다. …그래도 물러서지 않는다.', '산군', 4); me.model.flash(0xffa040, 1); } };
  await S.leg(async () => {
    S.from(-6, 120, 0.1); S.bound = { x: 0, z: 136, r: 34, say: '문 앞을 비울 수 없다' }; S.grit = true; me.grit = 5; lit = false; const F = folk(); S.heat = 0.7;
    if (first) { first = false; me.at(-5, 118, 0.1); await S.cine([
      { sec: 3.8, cut: true, on: () => { sfx.play('thunder'); S.say('검은 비가 내린다.\n하늘에서 썩은 줄이 내려온다던 그 밤이다.', '산군'); }, cam: (k) => ({ x: 0, y: groundAt(0, 150) + 7, z: 150, yaw: PI, pitch: 0.18, dist: 20 - k * 3, fov: 48 }) },
      { sec: 3.6, cut: true, on: () => { S.say(warm ? '마을 문이 열렸다. 횃불이 하나, 둘, 여섯.' : fear ? '마을은 문을 걸어 잠갔다. 불 하나 켜지 않는다.' : '마을은 조용하다. 아무도 이 밤을 모른다.', '산군'); if (warm) S.later(0.6, () => S.bub(F[0], '산신님, 저희도 여기 서겠습니다.', 3)); }, cam: (k) => ({ x: 0, y: groundAt(0, 160) + 1.7, z: 159, yaw: 0.12, pitch: 0.05, dist: 10 - k, fov: 44 }) },
      { sec: 3.4, cut: true, on: () => { me.play('fmRoar', 1.5); S.later(0.4, () => sfx.play('tigerRoar')); S.say('온다.', '산군'); me.r = PI; }, cam: (k) => S.on(me, 0.5, 5 - k * 0.6, { p: 0.02, h: 1.1 }) },
    ], { yaw: PI }); }
    S.task('마을 문 앞을 지킨다'); let W = spawn(4); for (const [i, w] of W.entries()) w.stun = i * 1.1; S.tick = (dt) => { help(F, dt); mercy(F); }; S.later(1, () => S.note('[할퀴기]로 몰아치고 [뛰어들기]로 덮치고 [포효]로 주춤하게'));
    await S.until(() => W.every((w) => w.dead)); S.mark(1); me.grit = min(5, me.grit + 2); await S.sec(1.6); S.say('아직 온다.', '산군', 2); W = spawn(6); for (const [i, w] of W.entries()) w.stun = i * 0.8; await S.until(() => W.every((w) => w.dead)); me.grit = min(5, me.grit + 1); await S.sec(1.8); S.say('산이 다 검어졌나 보다.', '산군', 2.4); W = [...spawn(5), ...spawn(1, { hp: 11, scale: 1.3, pow: 1, rad: 0.9, heavy: true })]; for (const [i, w] of W.entries()) w.stun = i * 0.7; await S.until(() => W.every((w) => w.dead)); await S.sec(1.4);
  });
  await S.leg(async () => {
    S.bound = { x: 0, z: 136, r: 34, say: '문 앞을 비울 수 없다' }; S.from(-2, 138, PI); if (S.retry || !S.list.some((a) => !a.foe)) { for (const a of [...S.list]) S.drop(a); folk(); } const F = S.list.filter((a) => a.man); S.grit = true; me.grit = 5; lit = false; S.heat = 1; S.mood = 'doom';
    const B = ink(S.foe('mon:heukho', -4, 104, { hp: 42, pow: 1, run: 7, reach: 3.4, wind: 0.95, rest: 1.7, heavy: true, rad: 1.1, still: true, voice: 'growl', scale: 1.15 }));
    await S.cine([{ sec: 3.6, cut: true, on: () => { B.play('windup', 1.4, { attack: 0 }); sfx.play('roar'); S.g.cam.addShake(0.3); S.say('나를 닮은 것이 걸어 나온다.', '산군'); }, cam: (k) => S.on(B, 0.5 - k * 0.2, 11.5 - k * 1.6, { p: 0.02, h: 2.7 }) }], { yaw: PI }); B.still = false;
    let part = 0; const was = B.act.bind(B); B.act = (dt) => { was(dt); if (B.dead) return; if (part < 2 && B.hp < B.mhp * (part ? 0.34 : 0.67)) { part++; B.stun = 0.8; fx.ring(B.x, B.z, { rad: 9, color: '#8a5ad8', life: 0.7 }); sfx.play('roar'); S.say(part === 1 ? '저것도 한때는 산을 지키던 것이었을까.' : '거의 다 왔다.', '산군', 3); spawn(part + 1, { hp: 2 }); B.rest = 1.3; } };
    S.task('검은 범을 쓰러뜨린다'); S.goal(B, '검은 범', '#b89aff'); S.pins[0].near = 9; S.tick = (dt) => { help(F, dt); mercy(F); }; await S.until(() => B.dead); for (const a of S.list) if (a.foe && !a.dead) a.hit(9, a.x, a.z + 1); S.goal(null); S.mark(2); S.g.fx.ring(B.x, B.z, { rad: 14, color: '#b89aff', life: 1 }); await S.sec(2);
  });
  // 줄을 문다
  await S.leg(async () => {
    S.bound = null; S.from(-4, 130, PI); S.grit = false; S.heat = 0; S.tick = null; const X = -7, Z = 114, R = S.prop('rope', X, Z, 0, { y: 30 }), y = groundAt(X, Z) + 1.7; let fall = 0; S.tick = (dt) => { fall = min(1, fall + dt * 0.7); R.position.y = lerp(y + 34, y, 1 - (1 - fall) ** 2) + sin(S.t * 1.3) * 0.08; R.rotation.y = S.t * 0.4; if (random() < dt * 9) fx.puffs(X + rnd(-0.8, 0.8), y + rnd(0, 6), Z + rnd(-0.8, 0.8), { color: '#1c1230', color2: '#5a3a8a', n: 1, speed: 0.4, size: 0.9, life: 1.1, up: -0.6, alpha: 0.75 }); };
    const F = S.list.filter((a) => a.man); await S.cine([
      { sec: 4, cut: true, on: () => { sfx.play('thunder'); S.say('쓰러진 것들의 검은 기운이 줄을 타고 마을 위로 번진다.', '산군'); }, cam: (k) => ({ x: X, y: y + 2 + (1 - k) * 5, z: Z, yaw: PI + 0.5, pitch: -0.06, dist: 13, fov: 48 }) },
      { sec: 3.6, cut: true, on: () => { me.play('fmLook', 2); S.say('누군가 저 줄을 물어 끊어야 한다.\n문 자의 몸으로 저것이 다 들어올 것이다.', '산군'); }, cam: (k) => S.on(me, 0.5 - k * 0.2, 3.8 - k * 0.4, { p: 0, h: 1.2, fov: 36 }) },
    ], { yaw: atan2(X - me.x, Z - me.z) });
    S.task('썩은 줄을 문다'); S.goal(X, Z, '썩은 줄', '#b89aff'); await S.act({ x: X, z: Z, r: 4, label: '물기', icon: 'bite' }); S.goal(null); me.at(X + sin(me.r + PI) * 1.5, Z + cos(me.r + PI) * 1.5, me.r); let bite = 0; S.heldLabel = '물어뜯기'; S.want = 'act'; S.task('놓지 않는다'); S.held = (k) => { if (k !== 'act' || bite > 12) return; bite++; me.play('fmBite', 0.32); sfx.play('snap', { rate: 0.7 + bite * 0.03 }); S.g.cam.addShake(0.12); fx.shards(X, y + 0.4, Z, { color: '#3a2a5a', n: 7, speed: 4 }); fx.smoke(me.x, me.y + 1, me.z, { color: '#2a1650', n: 4, life: 0.8, size: 1 }); if (bite % 4 === 1 && bite < 12) { S.hud.hurt(); S.say(['차갑다.', '눈앞이 검어진다.', '…그래도 놓지 않는다.'][min(2, bite / 4 | 0)], '산군', 2); } };
    await S.until(() => bite >= 13); S.held = null; S.want = ''; S.lock++; S.tick = null; S.rid(R); S.task(''); sfx.play('titanStep'); fx.burst(X, y + 1, Z, { rad: 4, color: '#8a5ad8' }); fx.ring(X, Z, { rad: 16, color: '#b89aff', life: 1 }); S.g.cam.addShake(0.5); S.sky = { k: 'clear', v: 0 }; S.mark(3); await S.sec(1.2); S.mood = 'starry';
    const sig = F[0]; if (warm) for (const [i, a] of F.entries()) { a.at((i - 2.5) * 2.2, 143 + abs(i - 2.5), PI); }
    else if (sig) sig.at(1.4, 146, PI);
    await S.cine([
      { sec: 4.2, cut: true, on: () => S.say(warm ? '비가 그쳤다. 횃불이 내 둘레로 둥글게 모였다.' : fear ? '비가 그쳤다. 문은 끝내 열리지 않았다.\n나쁘지 않다. 문 안이 조용하니까.' : '비가 그쳤다. 마을은 깨지 않았다.\n아무도 모르는 밤이 하나 지나갔다.', '산군'), cam: (k) => S.on(me, 0.8 - k * 0.2, 7 + k * 2, { p: 0.16, h: 1.2 }) },
      ...(warm ? [{ sec: 3.6, cut: true, on: () => { S.bub(F[0], '산신님… 몸이, 몸이 검어지십니다.', 3.2); for (const a of F) a.play('e_deepbow', 3); }, cam: (k) => ({ x: 0, y: F[0].y + 1.2, z: 143, yaw: 0.15, pitch: 0.06, dist: 9 - k, fov: 42 }) }] : sig ? [{ sec: 3.6, cut: true, on: () => { S.bub(sig, '꽃신 물어다 준 거, 다 알아요.', 3.2); sig.play('e_wave', 2); }, cam: (k) => S.on(sig, 0.3, 4 - k * 0.4, { p: 0.02, h: 0.9 }) }] : []),
      { sec: 4.2, cut: true, on: () => { me.model.flash(0x5a2a9a, 1); fx.smoke(me.x, me.y + 1.2, me.z, { color: '#1c1230', n: 20, life: 1.4, size: 1.4 }); S.mood = 'doom'; S.say('내 줄무늬가 번진다. 이름이 잘 생각나지 않는다.\n더 늦기 전에 언덕으로 올라가자.', '산군'); }, cam: (k) => S.on(me, 0.3, 3.4 - k * 0.6, { p: 0, h: 1.2, fov: 34 }) },
    ], { hold: true });
    // 그 뒤의 이야기: 고갯마루의 나그네
    for (const a of [...S.list]) S.drop(a); me.at(-52, -58, -1); const you = S.man('you', -60, -34, { classId: ents.me.classId, look: ents.me.look, r: 2.8, seed: 1 }); you.walk([[-57, -44]], 1.5); S.g.cam.initialized = false;
    await S.cine([
      { sec: 4.6, cut: true, on: () => S.say('그 밤, 하필 언덕을 넘던 나그네가 하나 있었다.'), cam: (k) => ({ x: you.x, y: you.y + 1.2, z: you.z, yaw: 2.7 - 0.5 + k * 0.2, pitch: 0.12, dist: 7 - k, fov: 42 }) },
      { sec: 4.4, cut: true, on: () => { you.face(me.x, me.z); me.play('fmLook', 3); S.say('…아이야. 달아나거라.\n내가 아직 나일 때.', '산군'); }, cam: (k) => S.on(me, 0.35 - k * 0.1, 4.2 - k * 0.8, { p: -0.02, h: 1.2, fov: 36 }) },
      { sec: 4, on: () => { S.say('그 뒤의 이야기는, 당신이 안다.'); }, cam: (k) => S.on(me, 0.25, 3.4 + k * 5, { p: 0.06 + k * 0.1, h: 1.3, fov: 40 }) },
    ], { hold: true }); S.lock--;
  });
  S.end(0);
}
void wrap;
export const DAY = [hunger, gotgam, child, trap, fire, hunt, rope];
