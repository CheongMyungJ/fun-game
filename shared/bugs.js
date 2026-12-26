// 풀벌레: 들판을 다니면 풀숲에 나타난다. 뛰어가면 놀라 달아나고, 살금살금 다가가 날개를 접는 순간 채를 휘두르면 잡힌다
//   모습(form)은 여섯 가지 몸에 빛깔을 달리한다: 나비 butterfly · 잠자리 dragonfly · 메뚜기 hopper · 딱정벌레 beetle · 매미 cicada · 반디 firefly
import { TOOL_TIERS } from './lifeskill.js';

const B = (name, form, land, cm, rank, value, shy, c, o = {}) => ({ name, form, land, cm, rank, value, shy, c, ...o });
// land 사는 땅(0 범의 땅, 1 흰뫼, 2 해거름, 3 미리내), cm 크기, rank 0 흔함 1 귀함 2 전설, shy 겁(클수록 잘 놀란다), c 빛깔 [몸, 날개·무늬, 무늬 둘], at 나오는 때, w 좋아하는 날씨
export const BUGS = {
  white: B('배추흰나비', 'butterfly', 0, [4, 6.5], 0, 6, 0.5, ['#4a4550', '#fbf8ee', '#3c3a48'], { at: 'day', tip: '배추밭 둘레를 팔랑팔랑 맴돈다.' }),
  tigerfly: B('호랑나비', 'butterfly', 0, [8, 12], 0, 14, 0.7, ['#2c2a33', '#ffd257', '#23222b'], { at: 'day', tip: '날개에 범 무늬가 있다고 산군이 아낀다.' }),
  red: B('고추잠자리', 'dragonfly', 0, [4, 6], 0, 9, 0.8, ['#e2432e', '#ffd9c8', '#a8261c'], { at: 'day', tip: '장대 끝에 앉아 졸 때가 가장 잡기 쉽다.' }),
  hopper: B('메뚜기', 'hopper', 0, [3, 5], 0, 6, 0.6, ['#7dbb45', '#b8dd7a', '#4a7a2c'], { at: 'day', tip: '한 번 뛰면 제 키의 스무 배를 난다.' }),
  bang: B('방아깨비', 'hopper', 0, [6, 9], 0, 10, 0.5, ['#9ccf5a', '#d4eba0', '#6a9a3a'], { at: 'day', long: 1, tip: '뒷다리를 잡으면 방아를 찧는다.' }),
  cicada: B('참매미', 'cicada', 0, [5, 7], 0, 10, 0.9, ['#3f5a44', '#dff0e8', '#8fc0a0'], { at: 'day', tip: '일곱 해를 땅속에서 기다려 이레를 운다.' }),
  lady: B('무당벌레', 'beetle', 0, [0.7, 1.2], 0, 8, 0.3, ['#e8402e', '#23222b', '#23222b'], { at: 'day', dots: 1, tip: '손가락 끝까지 기어오르면 날아간다. 좋은 일이 생긴다고 한다.' }),
  cricket: B('귀뚜라미', 'hopper', 0, [2, 3.2], 0, 9, 0.7, ['#6a4a34', '#a87c54', '#4a3224'], { at: 'night', tip: '우는 빠르기로 그날 밤이 얼마나 찬지 안다.' }),
  firefly: B('반딧불이', 'firefly', 0, [1.2, 2], 0, 14, 0.4, ['#3a3430', '#e86a4a', '#d8ff6a'], { at: 'night', glow: '#d8ff6a', tip: '개똥벌레라고도 한다. 빛이 뜨겁지 않다.' }),
  rhino: B('장수풍뎅이', 'beetle', 0, [5, 8.8], 1, 70, 0.4, ['#5a2f22', '#7a4030', '#3a1c14'], { at: 'night', horn: 1, tip: '참나무 진을 두고 힘을 겨룬다. 한밤에만 나온다.' }),
  stag: B('사슴벌레', 'beetle', 0, [4, 7.6], 1, 64, 0.5, ['#2e2a34', '#4a4456', '#1c1a22'], { at: 'night', jaw: 1, tip: '집게에 물리면 꽤 아프다.' }),
  mantis: B('사마귀', 'hopper', 0, [7, 10], 1, 48, 0.35, ['#8cc84a', '#c8ea8a', '#5a8a2c'], { at: 'day', arm: 1, tip: '달아나지 않고 앞발을 든다. 수레 앞에서도 그런다.' }),
  jewel: B('비단벌레', 'beetle', 0, [3, 4.4], 2, 420, 0.9, ['#1fb07a', '#ff6a5a', '#0c6a58'], { at: 'day', shine: 1, tip: '옛 임금의 말안장을 꾸미던 빛깔. 보는 쪽마다 색이 다르다.' }),
  snowfly: B('눈꽃나비', 'butterfly', 1, [6, 9], 0, 30, 0.6, ['#7f93b8', '#eaf6ff', '#a8d0f0'], { tip: '눈송이인 줄 알고 잡았다가 놀란다.' }),
  frost: B('서리하늘소', 'beetle', 1, [4, 6.5], 0, 34, 0.5, ['#5f7fa8', '#d8ecff', '#38506f'], { dots: 1, long: 1, tip: '더듬이가 몸보다 길다. 만지면 서리가 묻는다.' }),
  ice: B('얼음잠자리', 'dragonfly', 1, [7, 10], 1, 130, 1, ['#8fc8ee', '#ffffff', '#4a90c8'], { w: 'snow', shine: 1, tip: '날개가 얼음이라 햇볕 아래에서는 날지 않는다.' }),
  aurora: B('오로라나방', 'butterfly', 1, [10, 15], 2, 700, 0.9, ['#4a4470', '#7af0c8', '#c08aff'], { at: 'night', glow: '#7af0c8', tip: '밤하늘의 빛을 날개에 덜어 간다.' }),
  dusk: B('노을나비', 'butterfly', 2, [7, 11], 0, 46, 0.6, ['#5a2f3a', '#ff9a5a', '#8a3a5a'], { tip: '해가 멈춘 땅에서만 이 빛이 바래지 않는다.' }),
  late: B('늦털매미', 'cicada', 2, [3, 4.6], 0, 48, 0.9, ['#7a5a3a', '#ffe0b0', '#c89a5a'], { tip: '여름이 간 줄 모르고 아직도 운다.' }),
  gold: B('황금풍뎅이', 'beetle', 2, [2.4, 4], 1, 190, 0.7, ['#f0b030', '#ffe89a', '#a86a14'], { shine: 1, tip: '도깨비가 엽전인 줄 알고 주워 간다.' }),
  shade: B('그림자사마귀', 'hopper', 2, [9, 13], 2, 980, 0.5, ['#3a3048', '#8a6ab8', '#1e1828'], { arm: 1, tip: '제 그림자가 먼저 움직인다.' }),
  starfly: B('별반디', 'firefly', 3, [1.5, 2.6], 0, 60, 0.5, ['#3a3a5a', '#8a8af0', '#fff2a0'], { glow: '#fff2a0', tip: '별이 되려다 만 것인지, 별이었던 것인지.' }),
  glass: B('유리잠자리', 'dragonfly', 3, [8, 12], 0, 66, 0.9, ['#a8c8f8', '#ffffff', '#6a80d8'], { shine: 1, tip: '날개 너머로 은하가 비친다.' }),
  milky: B('은하나비', 'butterfly', 3, [10, 16], 1, 260, 0.8, ['#2a2850', '#6a5af0', '#ffd0f8'], { glow: '#b8a8ff', tip: '날갯짓마다 별가루가 떨어진다.' }),
  meteor: B('별똥벌레', 'beetle', 3, [3, 5], 2, 1500, 1, ['#ffb84a', '#fff6d0', '#e0602a'], { at: 'night', shine: 1, glow: '#ffd07a', tip: '떨어지는 별을 타고 온다. 뜨거우니 장갑을 낄 것.' }),
};
export const BUG_IDS = Object.keys(BUGS);
export const bugItem = (k) => 'bug_' + k;
export const BUG_LANDS = ['범의 땅', '흰뫼', '해거름', '미리내'];
export const BUG_AT = { day: '낮', night: '밤' };

// 나타나기와 다가가기
export const HUNTBUG = {
  first: 25, every: [48, 85], max: 2, life: 80, far: 46,      // 초. 나타나는 사이, 한 사람 둘레에 있는 수, 머무는 시간, 이보다 멀어지면 사라진다(m)
  ring: [9, 17], sense: 8.5, near: 3.4,                        // 나타나는 거리, 눈치채는 거리, 채가 닿는 거리(m)
  walk: 2.6, run: 0.95, creep: 0.12, hops: 3, hop: [8, 13],      // 이보다 빠르면 놀란다(m/s). 뛸 때·걸을 때 초마다 차는 놀람, 달아나는 횟수와 거리
  open: 850, wins: 3, win: [620, 480, 360], gap: [700, 1500], lag: 260,      // 채를 든 뒤(ms): 첫 틈까지, 틈의 수, 등급마다 틈의 길이, 틈 사이
  honey: { n: 3, rare: 2.5 },      // 단물을 발라 두면 셋이 바로 모여들고, 귀한 것이 더 잘 온다
};
// 놀람이 차는 빠르기(초마다). v 걷는 빠르기 m/s, d 거리
export function bugScare(k, v, d, calm = 1) {
  if (d > HUNTBUG.sense || v < 0.15) return 0;
  const near = 1.25 - (d / HUNTBUG.sense) * 0.5;
  return (v > HUNTBUG.walk ? HUNTBUG.run * (0.7 + BUGS[k].shy) : HUNTBUG.creep * BUGS[k].shy) * near * calm;
}
const night = (day) => day < 0.2 || day > 0.8;      // 낚시의 밤과 같다
// 지금 이 땅에서 나올 수 있는 것과 가중치
export function bugPool(land, day, w, rare = 1) {
  return BUG_IDS.filter((k) => { const b = BUGS[k]; return b.land === land && (!b.at || (b.at === 'night') === night(day)) && (!b.w || b.w === w); }).map((k) => [k, [1, 0.13 * rare, 0.022 * rare][BUGS[k].rank]]);
}
export function rollBug(land, day, w, rare, rnd = Math.random) {
  const pool = bugPool(land, day, w, rare); if (!pool.length) return null;
  let r = rnd() * pool.reduce((a, e) => a + e[1], 0); for (const [k, n] of pool) if ((r -= n) < 0) return k;
  return pool[0][0];
}
export const rollCm = (k, rnd = Math.random) => { const [a, b] = BUGS[k].cm; return Math.round((a + (b - a) * Math.pow(rnd(), 1.5)) * 10) / 10; };
// 날개를 접는 틈들 [[시작, 끝] …] (채를 든 뒤 ms). 채가 좋을수록 길다
export function bugWindows(k, tool, rnd = Math.random) {
  const len = HUNTBUG.win[BUGS[k].rank] * (1 + (TOOL_TIERS[tool]?.cut || 0)), out = [];
  for (let t = HUNTBUG.open + rnd() * 500, i = 0; i < HUNTBUG.wins; i++) { out.push([Math.round(t), Math.round(t + len)]); t += len + HUNTBUG.gap[0] + rnd() * (HUNTBUG.gap[1] - HUNTBUG.gap[0]); }
  return out;
}
export const bugXp = (k) => [16, 90, 420][BUGS[k].rank] * (1 + BUGS[k].land * 0.7);
