// ===== 데이터 테이블: 숫자를 바꾸면 밸런스가 바뀐다 =====
const VERSION = 1;
const MW = 40, MH = 28;      // 던전 한 층의 크기(칸)
const FOV_R = 7;             // 시야 반경
const ENH_MAX = 15;
// 강화 성공 확률(%). 인덱스 = 현재 강화 수치
const ENH_RATE = [100, 100, 95, 90, 85, 75, 65, 55, 50, 45, 40, 35, 30, 25, 20];
const ENH_PITY = 8;          // 실패할 때마다 다음 확률에 더해지는 보정(%)
// 강화 1회에 드는 강화석. 인덱스 = 현재 강화 수치
const ENH_STONES = [1, 1, 2, 2, 3, 3, 4, 4, 5, 6, 8, 10, 12, 15, 18];

const RARITY = [
  { name: '일반', mult: 1.00, opts: 0, sell: 1, stones: 1 },
  { name: '고급', mult: 1.15, opts: 1, sell: 2, stones: 2 },
  { name: '희귀', mult: 1.32, opts: 2, sell: 4, stones: 4 },
  { name: '영웅', mult: 1.52, opts: 3, sell: 9, stones: 8 },
  { name: '전설', mult: 1.80, opts: 4, sell: 25, stones: 16 },
];

const SLOTS = ['weapon', 'helm', 'armor', 'boots', 'ring'];
const SLOT_NAME = { weapon: '무기', helm: '투구', armor: '갑옷', boots: '장화', ring: '장신구' };
const SLOT_ICON = { weapon: 'i_sword', helm: 'i_helm', armor: 'i_armor', boots: 'i_boots', ring: 'i_ring' };
const STAT_NAME = { atk: '공격력', def: '방어력', hp: '체력' };

// 장비 종류. atk/def/hp 는 1층 기준 기본값, imp 는 종류 고유 옵션
const BASES = {
  weapon: [
    { id: 'sword', name: '검', icon: 'i_sword', atk: 5.2 },
    { id: 'axe', name: '도끼', icon: 'i_axe', atk: 5.0, imp: { critDmg: 25 } },
    { id: 'dagger', name: '단검', icon: 'i_dagger', atk: 4.6, imp: { crit: 12 } },
  ],
  helm: [{ id: 'helm', name: '투구', icon: 'i_helm', def: 1.5, hp: 8 }],
  armor: [{ id: 'armor', name: '갑옷', icon: 'i_armor', def: 3, hp: 12 }],
  boots: [{ id: 'boots', name: '장화', icon: 'i_boots', def: 1.2, hp: 5, imp: { dodge: 3 } }],
  ring: [
    { id: 'ring', name: '반지', icon: 'i_ring', atk: 1.5, hp: 5 },
    { id: 'amulet', name: '목걸이', icon: 'i_amulet', def: 0.8, hp: 10 },
  ],
};

// 아이템 레벨 5단위로 바뀌는 재질 이름
const TIERS = ['낡은', '구리', '철', '강철', '은빛', '미스릴', '흑요석', '용골', '성운', '심연'];

// 추가 옵션(%). 등급이 높을수록 더 많이 붙는다
const OPTS = {
  atkP: { name: '공격력', min: 3, max: 10 },
  defP: { name: '방어력', min: 4, max: 12 },
  hpP: { name: '최대 체력', min: 3, max: 10 },
  crit: { name: '치명타 확률', min: 2, max: 6 },
  critDmg: { name: '치명타 피해', min: 10, max: 30 },
  dodge: { name: '회피', min: 1, max: 4 },
  leech: { name: '흡혈', min: 3, max: 8 },
  onKill: { name: '처치 시 회복', min: 1, max: 3 },
  goldP: { name: '골드 획득', min: 8, max: 25 },
  xpP: { name: '경험치 획득', min: 5, max: 15 },
  luck: { name: '아이템 발견', min: 5, max: 15 },
};

// 몬스터. 수치는 1층 기준이며 층마다 1.13배씩 강해진다
const MONSTERS = {
  slime: { name: '슬라임', spr: 'slime', hp: 14, atk: 5, def: 1, xp: 4, from: 1 },
  bat: { name: '동굴 박쥐', spr: 'bat', hp: 9, atk: 4.5, def: 0, xp: 4, from: 1, erratic: true },
  goblin: { name: '고블린', spr: 'goblin', hp: 20, atk: 7, def: 2, xp: 6, from: 2 },
  skeleton: { name: '해골 병사', spr: 'skeleton', hp: 24, atk: 7.5, def: 3, xp: 8, from: 3 },
  archer: { name: '해골 궁수', spr: 'archer', hp: 15, atk: 6.5, def: 1, xp: 9, from: 4, range: 4 },
  spider: { name: '독거미', spr: 'spider', hp: 17, atk: 6, def: 1, xp: 9, from: 6, poison: true },
  orc: { name: '오크 전사', spr: 'orc', hp: 30, atk: 8.5, def: 3, xp: 12, from: 8 },
  mage: { name: '흑마법사', spr: 'mage', hp: 16, atk: 8.5, def: 1, xp: 12, from: 11, range: 5 },
  golem: { name: '바위 골렘', spr: 'golem', hp: 44, atk: 8, def: 6, xp: 16, from: 13, slow: true },
  ghost: { name: '망령', spr: 'ghost', hp: 20, atk: 8.5, def: 1, xp: 14, from: 16, dodge: 0.3 },
  knight: { name: '타락한 기사', spr: 'knight', hp: 32, atk: 9, def: 5, xp: 18, from: 21 },
  demon: { name: '임프', spr: 'demon', hp: 26, atk: 10, def: 2, xp: 18, from: 26 },
};

// 5층마다 나오는 보스. 네 종류가 차례로 돌아온다
const BOSSES = [
  { name: '슬라임 킹', spr: 'b_slime', hp: 110, atk: 8, def: 2, summon: 'slime' },
  { name: '오크 대족장', spr: 'b_orc', hp: 130, atk: 9.5, def: 4, enrage: true },
  { name: '리치', spr: 'b_lich', hp: 100, atk: 9, def: 2, range: 5, summon: 'skeleton' },
  { name: '화염 드래곤', spr: 'dragon', hp: 150, atk: 10.5, def: 5, range: 3, enrage: true },
];
const BOSS_PREFIX = ['', '심연의 ', '태초의 ', '종말의 '];

const SKILLS = [
  { id: 'smash', name: '강타', lvl: 1, cd: 5, desc: '적 하나에게 220% 피해' },
  { id: 'whirl', name: '회전베기', lvl: 4, cd: 8, desc: '주변 8칸의 모든 적에게 140% 피해' },
  { id: 'guard', name: '철벽', lvl: 8, cd: 14, desc: '3턴 동안 받는 피해 70% 감소' },
  { id: 'drain', name: '흡혈 일격', lvl: 12, cd: 12, desc: '180% 피해를 주고 그 40%만큼 회복' },
];

// 5층마다 바뀌는 지형 테마 [이름, 바닥, 바닥 어두운 점, 벽돌, 줄눈, 벽 윗면]
const THEMES = [
  ['석굴', '#343d50', '#2a3243', '#56637e', '#333c4f', '#7686ad'],
  ['이끼 동굴', '#31443a', '#273830', '#4f7558', '#2d4635', '#6ea378'],
  ['지하 묘지', '#3c334d', '#30293f', '#655389', '#3c3156', '#8a74b8'],
  ['용암굴', '#46322f', '#392826', '#8a4f3d', '#522e26', '#b97155'],
  ['얼음 동굴', '#2c434c', '#22363e', '#467e91', '#2a4e5a', '#6cb4c9'],
  ['심연', '#2c253e', '#221c32', '#52387c', '#2f204d', '#8059b8'],
];

// 업적: [id, 이름, 설명, 통계 키, 목표, 골드 보상, 강화석 보상]
const ACH = [
  ['k1', '첫 사냥', '몬스터를 처음 처치', 'kills', 1, 30, 1],
  ['k100', '사냥꾼', '몬스터 100마리 처치', 'kills', 100, 200, 3],
  ['k500', '학살자', '몬스터 500마리 처치', 'kills', 500, 900, 8],
  ['k2000', '심연의 재앙', '몬스터 2,000마리 처치', 'kills', 2000, 4000, 20],
  ['k10000', '끝없는 전쟁', '몬스터 10,000마리 처치', 'kills', 10000, 30000, 60],
  ['f3', '첫 걸음', '지하 3층 도달', 'maxFloor', 3, 50, 1],
  ['f5', '보스의 문턱', '지하 5층 도달', 'maxFloor', 5, 120, 2],
  ['f10', '깊은 곳으로', '지하 10층 도달', 'maxFloor', 10, 400, 5],
  ['f15', '어둠에 익숙해진 눈', '지하 15층 도달', 'maxFloor', 15, 900, 8],
  ['f20', '용의 둥지', '지하 20층 도달', 'maxFloor', 20, 2000, 12],
  ['f30', '돌아올 수 없는 깊이', '지하 30층 도달', 'maxFloor', 30, 8000, 25],
  ['f40', '심연을 걷는 자', '지하 40층 도달', 'maxFloor', 40, 30000, 40],
  ['f50', '바닥을 본 자', '지하 50층 도달', 'maxFloor', 50, 120000, 80],
  ['b1', '거인 사냥', '보스 첫 처치', 'bossKills', 1, 150, 5],
  ['b5', '보스 사냥꾼', '보스 5회 처치', 'bossKills', 5, 1000, 10],
  ['b20', '왕들의 무덤', '보스 20회 처치', 'bossKills', 20, 10000, 30],
  ['el10', '정예 사냥', '정예 몬스터 10마리 처치', 'elites', 10, 500, 5],
  ['e1', '대장장이의 제자', '강화 첫 성공', 'enhOk', 1, 50, 2],
  ['e5', '단련된 강철', '+5 강화 달성', 'maxEnh', 5, 300, 5],
  ['e10', '명장의 손길', '+10 강화 달성', 'maxEnh', 10, 3000, 15],
  ['e15', '신의 영역', '+15 강화 달성', 'maxEnh', 15, 50000, 50],
  ['set5', '완전 무장', '모든 부위 +5 이상', 'minEnh', 5, 2000, 10],
  ['set10', '걸어다니는 요새', '모든 부위 +10 이상', 'minEnh', 10, 20000, 30],
  ['r2', '푸른 광채', '희귀 장비 획득', 'found2', 1, 100, 2],
  ['r3', '보랏빛 행운', '영웅 장비 획득', 'found3', 1, 500, 5],
  ['r4', '전설의 시작', '전설 장비 획득', 'found4', 1, 3000, 15],
  ['l10', '견습 모험가', '레벨 10 달성', 'lvl', 10, 300, 3],
  ['l20', '숙련 모험가', '레벨 20 달성', 'lvl', 20, 1500, 8],
  ['l30', '노련한 모험가', '레벨 30 달성', 'lvl', 30, 6000, 15],
  ['l50', '전설의 모험가', '레벨 50 달성', 'lvl', 50, 60000, 40],
  ['g1k', '용돈', '누적 골드 1,000 획득', 'goldEarned', 1000, 100, 2],
  ['g10k', '목돈', '누적 골드 10,000 획득', 'goldEarned', 10000, 1000, 6],
  ['g100k', '부자', '누적 골드 100,000 획득', 'goldEarned', 100000, 10000, 15],
  ['g1m', '황금의 산', '누적 골드 1,000,000 획득', 'goldEarned', 1000000, 100000, 40],
  ['c10', '보물 사냥꾼', '보물상자 10개 열기', 'chests', 10, 200, 3],
  ['c50', '상자 수집가', '보물상자 50개 열기', 'chests', 50, 2000, 10],
  ['d1', '쓰러져도 다시', '던전에서 처음 쓰러짐', 'deaths', 1, 50, 1],
].map(a => ({ id: a[0], name: a[1], desc: a[2], key: a[3], goal: a[4], gold: a[5], stones: a[6] }));

// ===== 공용 도구 =====
const rnd = Math.random;
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = arr => arr[Math.floor(rnd() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = v => Math.round(v * 10) / 10;
const scaleF = f => Math.pow(1.1, f - 1);     // 층에 따른 장비·골드·경험치 배율
const monScale = f => Math.pow(1.13, f - 1);  // 몬스터는 조금 더 빨리 강해진다 → 강화로 메운다

// 받침 유무에 따라 조사를 고른다: josa('슬라임', '이', '가') → '슬라임이'
function josa(word, a, b) {
  const c = word.charCodeAt(word.length - 1);
  const has = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 !== 0 : false;
  return word + (has ? a : b);
}

// 게임 로직 → 화면으로 보내는 알림
const Bus = {
  fns: [],
  on(f) { this.fns.push(f); },
  emit(type, d) { for (const f of this.fns) f(type, d || {}); },
};

let S = null;   // 현재 게임 상태(저장되는 전부)
