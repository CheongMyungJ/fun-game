/* 해무리뎐 · 살림 자료: 절기와 명절, 텃밭, 음식, 마을 일, 길동무, 수수께끼 */

/* ----- 스물네 절기: 나흘마다 바뀐다. 첫날은 동지 ----- */
const TERMS = ['동지', '소한', '대한', '입춘', '우수', '경칩', '춘분', '청명', '곡우', '입하', '소만', '망종', '하지', '소서', '대서', '입추', '처서', '백로', '추분', '한로', '상강', '입동', '소설', '대설'];
const TERM_LEN = 4;
const termIdx = () => Math.floor((dayNo - 1) / TERM_LEN) % 24;
const seasonOf = (t) => (t < 3 || t >= 21 ? 'winter' : t < 9 ? 'spring' : t < 15 ? 'summer' : 'autumn');
const season = () => seasonOf(termIdx());
const SEASON_NAMES = { winter: '겨울', spring: '봄', summer: '여름', autumn: '가을' };
GRASS.frost = { base: '#9cc09a', dark: '#89ae8a', light: '#e6f2ea', deep: '#64906f' };
GRASS.summer = { base: '#63ab4d', dark: '#539a42', light: '#86c764', deep: '#3b7a34' };
const SEASON_GRASS = { winter: GRASS.frost, spring: GRASS.green, summer: GRASS.summer, autumn: GRASS.autumn };
MAPDEFS.solme.seasonal = true;
MAPDEFS.nureong1.leaf = 'autumn'; MAPDEFS.nureong2.leaf = 'autumn';
/* 명절: 그 절기 나흘 동안 주모가 명절 음식을 나눠 주고, 세상이 조금 달라진다 */
const FESTS = {
  0: { name: '동지', food: 'patjuk', line: '동지에는 팥죽이지. 잡귀가 붉은 걸 싫어하거든.', note: '밤이 길어 도깨비불이 귀한 것을 더 잘 흘린다.' },
  4: { name: '정월 대보름', food: 'bureom', line: '부럼 깨물어야 한 해 부스럼이 안 나. 밤에는 들판에서 쥐불놀이를 해.', note: '밤 들판에 쥐불이 떠돈다.' },
  12: { name: '단오', food: 'surichwi', line: '단오에는 수리취떡이야. 도깨비들도 씨름판을 벌인대.', note: '도깨비들이 방망이 조각을 곱절로 흘리고, 도깨비 놀이의 상이 곱절이다.' },
  18: { name: '한가위', food: 'songpyeon', line: '한가위 송편이야. 더도 말고 덜도 말고 한가위만 같아라.', note: '관아 방 현상금이 절반 더 붙는다.' }
};
const fest = () => FESTS[termIdx()] || null;
MAPDEFS.solme.spawns.push(['firewisp', [23, 3, 37, 17], 3, 15000, { night: true, fest: 4 }], ['firewisp', [2, 22, 36, 27], 2, 15000, { night: true, fest: 4 }]);

/* ----- 철마다 다른 물고기 ----- */
Object.assign(USES, {
  f5: { name: '숭어', heal: 30, pct: 9, sell: 40, fish: true, ico: () => SPR.fish.f5 },
  f6: { name: '은어', heal: 30, pct: 9, sell: 40, fish: true, ico: () => SPR.fish.f6 },
  f7: { name: '전어', heal: 30, pct: 9, sell: 40, fish: true, ico: () => SPR.fish.f7 },
  f8: { name: '빙어', heal: 30, pct: 9, sell: 40, fish: true, ico: () => SPR.fish.f8 }
});
const SEASON_FISH = { spring: 'f5', summer: 'f6', autumn: 'f7', winter: 'f8' };
const ALL_FISH = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8'];

/* ----- 텃밭 ----- */
const CROPS = {
  mu: { name: '무', ms: 8 * 60000, n: [1, 2], price: 6 },
  baechu: { name: '배추', ms: 14 * 60000, n: [1, 2], price: 12 },
  gochu: { name: '고추', ms: 20 * 60000, n: [2, 3], price: 20 },
  insam: { name: '인삼', ms: 60 * 60000, n: [1, 1], price: 150 }
};
Object.keys(CROPS).forEach((k) => { MATS['seed_' + k] = { name: CROPS[k].name + ' 씨앗', ico: 'seed_' + k, price: CROPS[k].price }; });
const PLOTS = [[16, 14], [17, 14], [18, 14], [16, 16], [17, 16], [18, 16]];
const INSAM_MAX = 40;
Object.assign(USES, {
  mu: { name: '무', heal: 40, pct: 15, sell: 10, ico: () => SPR.food.mu },
  baechu: { name: '배추', heal: 20, pct: 8, sell: 22, ico: () => SPR.food.baechu },
  gochu: { name: '고추', heal: 5, pct: 2, sell: 30, ico: () => SPR.food.gochu },
  insam: { name: '인삼', heal: 100, pct: 50, sell: 350, keep: true, perm: 3, ico: () => SPR.food.insam },
  kimchi: { name: '김치', heal: 40, pct: 15, buff: { k: 'def', ms: 300000, txt: '방어가 오른다' }, ico: () => SPR.food.kimchi },
  maeun: { name: '매운탕', heal: 120, pct: 40, buff: { k: 'atk2', ms: 300000, txt: '공격이 크게 오른다' }, ico: () => SPR.food.maeun },
  tonic: { name: '탕약', heal: 150, pct: 45, price: 160, ico: () => SPR.food.tonic },
  patjuk: { name: '동지 팥죽', heal: 60, pct: 30, buff: { k: 'def', ms: 1500000, txt: '방어가 오른다' }, ico: () => SPR.food.patjuk },
  bureom: { name: '부럼', heal: 20, pct: 5, buff: { k: 'crit', ms: 1500000, txt: '급소가 잘 보인다' }, ico: () => SPR.food.bureom },
  surichwi: { name: '수리취떡', heal: 60, pct: 30, buff: { k: 'atk', ms: 1500000, txt: '공격이 오른다' }, ico: () => SPR.food.surichwi },
  songpyeon: { name: '송편', heal: 80, pct: 40, buff: { k: 'atk', ms: 1500000, txt: '공격이 오른다' }, ico: () => SPR.food.songpyeon }
});
USES.juk.buff = { k: 'atk', ms: 180000, txt: '공격이 오른다' };
COOK.push(
  { out: 'maeun', n: 1, any: 1, need: { gochu: 2 }, gold: 10, note: '물고기 하나, 고추 둘 · 먹으면 공격이 크게 오른다' },
  { out: 'kimchi', n: 2, any: 0, need: { baechu: 2, gochu: 1 }, gold: 5, note: '배추 둘, 고추 하나 · 먹으면 방어가 오른다' },
  { at: 'doctor', out: 'tonic', n: 1, any: 0, need: { herb: 3 }, gold: 20, note: '약초 셋 · 체력을 크게 채운다' }
);
SHOPS.farmer = { gear: [], use: [], mats: ['seed_mu', 'seed_baechu', 'seed_gochu'] };
SHOPS.herbwife = { gear: [], use: ['jerky'], mats: ['seed_insam'] };
SHOPS.doctor = { gear: [], use: ['herb', 'tonic'] };

/* ----- 마을 일: 엽전과 재료를 내면 솔메에 새 집이 선다 ----- */
const TOWN = [
  { id: 'home', name: '내 집과 텃밭', need: { hide: 15, shard: 10 }, gold: 300, open: () => !!Q.done.m2, lock: '씨름판 도깨비 일을 마친 뒤',
    desc: '주막 신세를 그만 진다. 집에서 쉬면 기운이 다 차고, 앞 텃밭 여섯 고랑에 씨를 뿌릴 수 있다.' },
  { id: 'school', name: '서당', need: { hide: 30, nail: 10 }, gold: 1500, open: () => !!flags.shard1, lock: '첫 해무리 조각을 찾은 뒤',
    desc: '훈장이 이사 온다. 배운 만큼 보인다. 얻는 경험이 5% 늘어난다.' },
  { id: 'herbshop', name: '약방', need: { grain: 20, wing: 10 }, gold: 2500, open: () => !!flags.shard2, lock: '둘째 해무리 조각을 찾은 뒤',
    desc: '의원이 이사 온다. 약초 셋을 달여 탕약을 만들고, 탕약을 판다.' },
  { id: 'forge', name: '큰 대장간', need: { stone: 25 }, gold: 5000, open: () => !!flags.shard2, lock: '둘째 해무리 조각을 찾은 뒤',
    desc: '풀무를 늘린다. 벼리기가 성공할 확률이 5% 오른다.' },
  { id: 'shrine', name: '서낭당 단장', need: { token: 12 }, gold: 8000, open: () => !!flags.shard3, lock: '셋째 해무리 조각을 찾은 뒤',
    desc: '오색 헝겊을 새로 건다. 날마다 한 번 서낭나무에 빌면 그날의 복을 받는다.' }
];
const LOTS = { home: [8, 13], school: [14, 3], herbshop: [10, 3] };
const SOLME_BASE = MAPDEFS.solme.rows.slice();
MAPDEFS.solme.npcs.push(['teacher', 15, 5], ['doctor', 11, 5], ['ttukN', 9, 24, 1]);
const BLESS = { exp: '배움의 복 · 얻는 경험 +10%', gold: '재물의 복 · 줍는 엽전 +25%', luck: '손복 · 귀한 것이 더 잘 나온다' };
const blessed = (k) => flags.blessDay === dayNo && flags.bless === k;

/* ----- 길동무 ----- */
const PALS = {
  ttuk: { name: '뚝이', spr: 'ttuk', cd: 2200, mult: 0.35, range: 1, desc: '씨름에 지고 따라붙은 새끼 도깨비. 곁에 붙은 요괴를 방망이로 때리고, 두 칸 안에 떨어진 것을 주워 온다.' },
  hawk: { name: '보라매', cd: 4200, mult: 0.9, range: 6, crit: 3, desc: '돌쇠가 길들인 매. 여섯 칸 안에서 덤비는 요괴를 덮친다. 데리고 있으면 급소가 3% 더 잘 보인다.' }
};
const PAL_MAX = 20;
const palLv = (n) => Math.min(PAL_MAX, 1 + Math.floor(Math.sqrt((n || 0) / 8)));

/* ----- 도깨비 수수께끼: [물음, 답, 틀린 답 둘] ----- */
const RIDDLES = [
  ['아침엔 네 발, 낮엔 두 발, 저녁엔 세 발로 걷는 것은?', '사람', '원숭이', '지팡이'],
  ['먹으면 먹을수록 늘어나는 것은?', '나이', '밥', '엽전'],
  ['닦으면 닦을수록 더러워지는 것은?', '걸레', '거울', '놋그릇'],
  ['깎으면 깎을수록 커지는 것은?', '구멍', '연필', '손톱'],
  ['낮에는 올라가고 밤에는 내려오는 것은?', '이불', '해', '두레박'],
  ['다리는 넷인데 걷지 못하는 것은?', '밥상', '송아지', '거미'],
  ['이는 많아도 물지 못하는 것은?', '빗', '톱', '악어'],
  ['귀는 있어도 듣지 못하는 것은?', '가마솥', '토끼', '부엉이'],
  ['입은 있어도 말을 못 하는 것은?', '항아리', '앵무새', '피리'],
  ['위로 먹고 옆으로 내놓는 것은?', '맷돌', '절구', '굴뚝'],
  ['때리면 때릴수록 소리 내어 우는 것은?', '북', '아이', '종이'],
  ['더울 때 옷을 입고 추울 때 옷을 벗는 것은?', '나무', '뱀', '허수아비'],
  ['아무리 베어도 베어지지 않는 것은?', '물', '대나무', '그림자'],
  ['빨간 주머니에 금돈이 가득 든 것은?', '고추', '석류', '복주머니'],
  ['문은 문인데 닫지 못하는 문은?', '소문', '대문', '창문'],
  ['굴은 굴인데 들어가지 못하는 굴은?', '얼굴', '땅굴', '너구리굴'],
  ['발 없이 천 리를 가는 것은?', '말', '구름', '강물'],
  ['나이를 먹을수록 키가 줄어드는 것은?', '초', '할아버지', '소나무'],
  ['앉으면 높아지고 서면 낮아지는 것은?', '천장', '의자', '그네'],
  ['하얀 밭에 검은 씨를 뿌리는 것은?', '붓글씨', '눈밭의 까마귀', '메밀밭'],
  ['아무리 달려도 제자리인 것은?', '물레방아', '달팽이', '강아지'],
  ['제 몸을 태워 남을 밝히는 것은?', '촛불', '반딧불이', '화로'],
  ['눈은 눈인데 보지 못하는 눈은?', '함박눈', '뜬눈', '외눈'],
  ['들어갈 때는 가볍고 나올 때는 무거운 것은?', '두레박', '가마', '자루']
];
