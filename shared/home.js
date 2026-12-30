// 우리 집: 집의 급, 가구, 텃밭, 동료에게 맡기는 일. 자리와 벽은 plot.js
//   저장 자료 p.home = { lv 집의 급(0 이면 아직 없음), items:[[가구, lx, lz, 방향 0~7]…], store:{가구: 보관한 수},
//     beds:[{ k 작물, at 심은 때(ms), cut 앞당긴 시간(ms), w 물 준 횟수 } | null …], jobs:{ 동료: { k 일, h 시간, at 나간 때 } }, done:{ 동료: 모두 일한 시간 }, open 놀러 올 수 있는 사람 }
import { HOUSE, PLOT, KEEP, boxesHit } from './plot.js';

// ---------------------------------------------------------------- 집
export const HOMES = [
  null,
  { name: '초가집', max: 24, beds: 4, cozy: 10, desc: '볏짚을 얹은 아담한 집' },
  { name: '기와집', max: 40, beds: 6, cozy: 40, lv: 12, gold: 5000, mats: { pine_log: 40, bamboo: 15, iron_ingot: 10 }, desc: '기와를 얹고 기둥을 새로 세운 집' },
  { name: '큰 기와집', max: 64, beds: 8, cozy: 80, lv: 20, gold: 22000, mats: { pine_log: 90, cursed_wood: 20, copper_ingot: 14, jade: 6 }, desc: '단청을 올리고 처마에 풍경을 단 집' },
];
export const HOME_MAX = HOMES.length - 1;
export const OPEN = ['아무도 못 들어옴', '친구만', '친구와 문파 사람'];

// 아늑함: 집의 급과 놓아 둔 가구로 정한다. 같은 가구는 되풀이할수록 덜 쳐 준다
export const COZY = [
  { at: 0, name: '휑한 집', xp: 0.03, min: 20 }, { at: 40, name: '살 만한 집', xp: 0.05, min: 30 }, { at: 90, name: '아늑한 집', xp: 0.07, min: 40 },
  { at: 160, name: '포근한 집', xp: 0.1, min: 50 }, { at: 240, name: '떠나기 싫은 집', xp: 0.12, min: 60 },
];
const AGAIN = [1, 0.5, 0.25];
export function cozyOf(home) {
  const seen = {};
  let v = HOMES[home.lv]?.cozy || 0;
  for (const [k] of home.items) { const n = seen[k] = (seen[k] || 0) + 1; v += FURN[k].c * (AGAIN[n - 1] || 0); }
  return Math.round(v);
}
export const cozyRank = (v) => { let r = 0; while (r + 1 < COZY.length && v >= COZY[r + 1].at) r++; return r; };

// ---------------------------------------------------------------- 가구
// at: 'in' 방 안, 'out' 마당, 'any' 어디나.  w·d 차지하는 너비와 깊이(m), c 아늑함, lv 필요한 제작 레벨
// soft 밟고 다닌다(1 바닥에 까는 것, 2 그 위에 놓는 방석과 이부자리. 층이 다르면 겹쳐도 된다), lamp 밤에 빛난다, sit 앉는 높이, use 만지면 하는 일('sit' | 'play' | 'lamp' | 'pet' | 'ring'), station 집에서 쓰는 작업대, from 만들 수 없고 얻기만 한다
export const FURN = {};
const F = (id, name, at, w, d, c, lv, gold, mats, o = {}) => { FURN[id] = { id, name, at, w, d, c, lv, gold, mats, ...o }; };
F('bedding', '이부자리', 'in', 2.2, 1.3, 6, 1, 60, { boar_hide: 4, ssuk: 8 }, { use: 'sit', sit: 0.2, soft: 2, desc: '폭신한 솜이불과 베개.' });
F('soban', '소반', 'in', 0.9, 0.9, 3, 1, 30, { pine_log: 6 }, { desc: '한 사람 몫의 밥상.' });
F('cushion', '방석', 'in', 0.8, 0.8, 2, 1, 20, { boar_hide: 2, ssuk: 4 }, { use: 'sit', sit: 0.12, soft: 2, desc: '앉으면 일어나기 싫어진다.' });
F('mat', '화문석', 'in', 3, 2, 5, 2, 60, { bamboo: 8, ssuk: 8 }, { soft: 1, desc: '꽃무늬를 넣어 짠 돗자리.' });
F('seoan', '서안', 'in', 1.2, 0.7, 4, 2, 60, { pine_log: 10, iron_ingot: 1 }, { desc: '책을 읽고 글을 쓰는 낮은 책상.' });
F('candle', '촛대', 'any', 0.5, 0.5, 3, 2, 50, { copper_ore: 6 }, { lamp: 0.9, use: 'lamp', desc: '밤이면 따뜻하게 일렁인다.' });
F('lamp', '사방등', 'any', 0.6, 0.6, 4, 3, 90, { pine_log: 6, bamboo: 4 }, { lamp: 0.9, use: 'lamp', desc: '한지를 바른 네모난 등.' });
F('bandaji', '반닫이', 'in', 1.3, 0.7, 5, 3, 140, { pine_log: 14, iron_ingot: 3 }, { desc: '앞면의 반만 여닫는 튼튼한 궤.' });
F('brazier', '화로', 'any', 0.8, 0.8, 5, 3, 120, { iron_ingot: 4 }, { lamp: 0.5, desc: '밤을 구워 먹기 좋다.' });
F('bunjae', '분재', 'any', 0.7, 0.7, 4, 3, 80, { pine_log: 4, ssuk: 12 }, { desc: '손바닥만 한 소나무 한 그루.' });
F('stove', '부뚜막', 'any', 2, 1.2, 6, 4, 260, { iron_ingot: 6, iron_ore: 16 }, { station: 'cook', lamp: 0.5, desc: '집에서도 음식을 만들 수 있다.' });
F('screen', '병풍', 'in', 2.8, 0.5, 7, 4, 260, { pine_log: 12, bamboo: 10 }, { desc: '여섯 폭에 산과 강을 그렸다.' });
F('tea', '다과상', 'in', 1.2, 0.9, 5, 4, 180, { pine_log: 8, jade: 1 }, { desc: '찻주전자와 유과를 차린 상.' });
F('shelf', '책장', 'in', 1.5, 0.6, 6, 5, 260, { pine_log: 24, iron_ingot: 2 }, { desc: '읽은 책과 읽을 책이 섞여 있다.' });
F('rack', '무기 걸이', 'in', 1.6, 0.6, 5, 5, 240, { pine_log: 12, iron_ingot: 5 }, { desc: '예전에 쓰던 무기를 걸어 둔다.' });
F('loom', '베틀', 'in', 1.8, 1.7, 6, 6, 420, { pine_log: 26, bamboo: 12 }, { station: 'sew', desc: '집에서도 옷을 지을 수 있다.' });
F('moonjar', '달항아리', 'any', 0.7, 0.7, 6, 6, 380, { iron_ore: 14, jade: 1 }, { desc: '보름달처럼 희고 둥근 항아리.' });
F('geomungo', '거문고', 'in', 1.8, 0.7, 8, 7, 520, { pine_log: 18, fox_orb: 3 }, { use: 'play', desc: '손을 대면 가락이 흐른다.' });
F('fur', '먹범 무늬 깔개', 'in', 2.6, 1.8, 8, 8, 700, { shadow_fur: 5, boar_hide: 10 }, { soft: 1, desc: '검은 털이 발목까지 덮는다.' });
F('wardrobe', '자개장', 'in', 2, 0.8, 12, 10, 1600, { cursed_wood: 14, jade: 5, copper_ingot: 4 }, { desc: '조개껍데기로 학과 구름을 새긴 옷장.' });

F('fence', '울타리', 'out', 2, 0.4, 1, 1, 10, { pine_log: 3 }, { desc: '나뭇가지를 엮은 낮은 울타리.' });
F('steps', '디딤돌', 'out', 1.8, 0.8, 1, 1, 10, { iron_ore: 3 }, { soft: 1, desc: '비 오는 날에도 신이 젖지 않는다.' });
F('flowers', '꽃밭', 'out', 2, 1.2, 4, 1, 40, { ssuk: 12 }, { desc: '들꽃을 옮겨 심었다.' });
F('hay', '짚가리', 'out', 1.7, 1.7, 2, 1, 20, { ssuk: 14 }, { desc: '말들이 좋아한다.' });
F('bench', '평상', 'out', 2.6, 1.8, 7, 2, 120, { pine_log: 20, bamboo: 4 }, { use: 'sit', sit: 0.44, desc: '둘러앉아 수박을 먹는 곳.' });
F('sotdae', '솟대', 'out', 0.6, 0.6, 4, 2, 60, { pine_log: 8 }, { desc: '장대 끝의 나무 오리가 집을 지킨다.' });
F('crow', '허수아비', 'out', 1, 0.6, 3, 2, 50, { bamboo: 5, ssuk: 8 }, { desc: '참새들은 이미 눈치챘다.' });
F('pole', '장대등', 'out', 0.6, 0.6, 4, 3, 90, { bamboo: 8, copper_ore: 3 }, { lamp: 1.1, use: 'lamp', desc: '바람에 흔들리는 청사초롱.' });
F('jars', '장독대', 'out', 2.4, 1.6, 6, 3, 160, { iron_ore: 20, ssuk: 8 }, { station: 'brew', desc: '집에서도 술과 장을 담그고 저을 수 있다.' });
F('mulle', '물레와 작은 가마', 'out', 2.8, 1.8, 6, 5, 520, { chalheuk: 30, pine_log: 16, iron_ingot: 4 }, { station: 'clay', lamp: 0.5, desc: '집에서도 그릇을 빚고 구울 수 있다.' });
for (const [i, n] of ['첫째', '둘째', '셋째'].entries()) F('work' + (i + 1), `내 작품 ${n}`, 'any', 0.7, 0.7, 6, 0, 0, null, { fromText: '가마에서 구운 그릇을 작품으로 남기기', work: i, desc: '내 손으로 빚은 그대로의 그릇. 찌그러진 데까지 똑같다.' });
F('pine', '소나무', 'out', 1.6, 1.6, 6, 3, 120, { pine_log: 10, ssuk: 10 }, { desc: '구불구불 멋스럽게 자랐다.' });
F('stonelamp', '석등', 'out', 0.9, 0.9, 5, 4, 200, { iron_ore: 26 }, { lamp: 1, use: 'lamp', desc: '돌을 깎아 세운 등.' });
F('rock', '괴석', 'out', 1.7, 1.3, 5, 4, 180, { iron_ore: 30 }, { desc: '보는 사람마다 닮은 것이 다르다.' });
F('maehwa', '매화나무', 'out', 1.6, 1.6, 8, 5, 320, { pine_log: 14, insam: 4 }, { desc: '꽃잎이 마당에 흩날린다.' });
F('gam', '감나무', 'out', 1.6, 1.6, 8, 5, 320, { pine_log: 14, yeongji: 1 }, { desc: '맨 위의 감은 까치 몫이다.' });
F('swing', '그네', 'out', 3.2, 1.4, 8, 6, 420, { pine_log: 26, boar_hide: 6 }, { use: 'sit', sit: 0.52, desc: '발을 구르면 담 너머 강이 보인다.' });
F('anvil', '모루', 'out', 2, 1.3, 6, 6, 480, { iron_ingot: 12, pine_log: 10 }, { station: 'forge', lamp: 0.4, desc: '집에서도 쇠를 다룰 수 있다. 강화는 대장간에서만 된다.' });
F('pond', '연못', 'out', 4.4, 3.4, 14, 8, 1200, { iron_ore: 50, jade: 3 }, { desc: '잉어 두 마리와 연꽃이 산다.' });

F('t_club', '두억시니의 방망이', 'any', 1.4, 0.8, 10, 4, 400, { dokkaebi_horn: 10, club_shard: 20 }, { desc: '두억시니를 물리친 사람만 걸어 둘 수 있다고들 한다.' });
F('t_fox', '구미호의 구슬등', 'any', 0.8, 0.8, 12, 7, 900, { fox_orb: 12, copper_ingot: 3 }, { lamp: 1.1, use: 'lamp', cold: 1, desc: '아홉 빛깔로 일렁인다.' });
F('t_tiger', '흑호의 발톱', 'any', 1.4, 0.8, 16, 10, 2400, { tiger_claw: 1, cursed_wood: 8 }, { desc: '언덕의 주인과 겨룬 증표.' });
F('seatower', '이끼 돌탑', 'out', 1.2, 1.2, 9, 8, 640, { tower_stone: 10 }, { desc: '탑게가 지고 다니던 탑. 밤이면 가끔 자리가 바뀐다.' });
F('sealamp', '바다 등', 'any', 0.7, 0.7, 9, 8, 640, { sea_lantern: 8, copper_ingot: 2 }, { lamp: 1, use: 'lamp', cold: 1, desc: '물속에서도 꺼지지 않던 푸른 불.' });
F('t_dragon', '강철이 비늘 병풍', 'in', 2.8, 0.6, 20, 14, 6000, { gang_scale: 1, jade: 6 }, { desc: '손을 대면 아직도 뜨뜻하다.' });

F('k_sol', '솔이의 솔방울 바구니', 'any', 0.8, 0.8, 8, 0, 0, null, { from: 'sol', desc: '백 보 밖에서 맞힌 솔방울만 모았단다.' });
F('k_bawu', '바우의 통나무 의자', 'any', 0.9, 0.9, 8, 0, 0, null, { from: 'bawu', use: 'sit', sit: 0.42, desc: '바우가 앉아도 부서지지 않는다.' });
F('k_yeoul', '여울의 물그릇 등', 'any', 0.7, 0.7, 8, 0, 0, null, { from: 'yeoul', lamp: 0.9, use: 'lamp', cold: 1, desc: '물 위에 작은 등불이 떠 있다.' });
F('k_geumeum', '그믐이 데려온 고양이', 'any', 0.8, 0.8, 8, 0, 0, null, { from: 'geumeum', use: 'pet', desc: '훔친 것이 아니라 따라온 것이라고 우긴다.' });
F('k_ari', '아리의 방울 걸이', 'any', 0.8, 0.8, 8, 0, 0, null, { from: 'ari', use: 'ring', desc: '바람이 없는 날에도 가끔 혼자 운다. 아리는 자기가 안 그랬다고 한다.' });
F('byeong', '작은 그림 병풍', 'in', 2.8, 0.6, 16, 0, 0, null, { fromText: '병풍 도장 여섯', desc: '쥐와 먹 장수와 등불이 폭마다 산다. 밤에는 자리를 조금씩 바꾼다.' });
F('haepan', '해돋이 가리개', 'in', 1.8, 0.5, 14, 0, 0, null, { fromText: '새해 해맞이 잔치', lamp: 0.6, desc: '바다 위로 첫 해가 떠오르는 한 폭. 보고 있으면 이마가 따뜻하다.' });
F('yutsang', '윷판 상', 'in', 1.1, 0.9, 12, 0, 0, null, { fromText: '설날 잔치', desc: '한 판 벌여 놓고 손님을 기다린다.' });
F('daldeung', '달등', 'any', 0.9, 0.9, 14, 0, 0, null, { fromText: '정월 대보름 잔치', lamp: 1.2, use: 'lamp', desc: '방 안에 보름달을 들였다.' });
F('changpo', '창포 항아리', 'any', 0.9, 0.9, 12, 0, 0, null, { fromText: '단오 잔치', desc: '보랏빛 창포가 한 아름. 방 안까지 물가 냄새가 난다.' });
F('songsoban', '송편 소반', 'in', 0.9, 0.9, 12, 0, 0, null, { fromText: '한가위 잔치', desc: '아무리 먹어도 다음 날이면 다시 쌓여 있다.' });
F('munpagi', '문파 깃대', 'any', 0.8, 0.8, 12, 0, 0, null, { fromText: '문파 마을 공로', desc: '문파의 문장을 건 깃대. 바람이 없어도 조금씩 펄럭인다.' });
F('buk', '큰북', 'any', 1.3, 1, 12, 0, 0, null, { fromText: '문파 마을 공로', desc: '야습을 막던 밤에 치던 북. 손을 대면 아직도 낮게 운다.' });
F('dokbul', '도깨비불 등', 'any', 0.7, 0.7, 14, 0, 0, null, { fromText: '도깨비 장 여덟 번 거래', lamp: 1.1, use: 'lamp', cold: 1, desc: '등 안의 푸른 불이 가끔 하품을 한다. 메밀묵을 놓아 두면 밝아진다.' });
export const FURN_IDS = Object.keys(FURN);
export const MAKE_IDS = FURN_IDS.filter((k) => FURN[k].mats);
export const STORE_MAX = 30;          // 한 가지를 보관할 수 있는 수

export const SNAP = 0.25;
export const snapTo = (v) => Math.round(v / SNAP) * SNAP;
export const boxOf = ([k, x, z, r]) => [x, z, FURN[k].w / 2, FURN[k].d / 2, r * Math.PI / 4];
const rect = ([x0, z0, x1, z1]) => [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0];
const YARD = ['house', 'garden', 'stable', 'gate'].map((k) => rect(KEEP[k])), DOOR = rect(KEEP.door);
const within = (b, x0, z0, x1, z1) => {
  const c = Math.abs(Math.cos(b[4])), s = Math.abs(Math.sin(b[4])), ex = b[2] * c + b[3] * s, ez = b[2] * s + b[3] * c;
  return b[0] - ex >= x0 && b[0] + ex <= x1 && b[1] - ez >= z0 && b[1] + ez <= z1;
};
// 놓을 수 있으면 '', 아니면 까닭. skip: 옮기는 중인 가구의 번호
export function placeWhy(items, item, skip = -1) {
  const f = FURN[item[0]], b = boxOf(item);
  const room = within(b, -HOUSE.x + 0.2, HOUSE.z0 + 0.2, HOUSE.x - 0.2, HOUSE.z1 - 0.2);
  const yard = !room && within(b, -PLOT.hw + 0.5, -PLOT.hd + 0.5, PLOT.hw - 0.5, PLOT.hd - 0.5) && !YARD.some((k) => boxesHit(b, k));
  if (!room && !yard) return '이 자리에는 놓을 수 없습니다.';
  if (f.at === 'in' && !room) return '방 안에 놓는 가구입니다.';
  if (f.at === 'out' && !yard) return '마당에 놓는 물건입니다.';
  if (room && !f.soft && boxesHit(b, DOOR)) return '문을 막을 수 없습니다.';
  for (let i = 0; i < items.length; i++) {
    if (i === skip || (FURN[items[i][0]].soft || 0) !== (f.soft || 0)) continue;     // 깔개 위에는 가구를 놓을 수 있다
    if (boxesHit(b, boxOf(items[i]))) return '다른 가구와 겹칩니다.';
  }
  return '';
}

// ---------------------------------------------------------------- 텃밭
// h 다 자라는 데 걸리는 시간, n 거두는 수, lv 필요한 채집 레벨, gold 씨앗 값, xp 거둘 때의 채집 숙련
export const CROPS = {
  ssuk: { name: '쑥', item: 'ssuk', h: 0.5, n: 6, lv: 1, gold: 8, xp: 14 },
  carrot: { name: '홍당무', item: 'carrot', h: 1, n: 4, lv: 1, gold: 15, xp: 18 },
  cabbage: { name: '배추', item: 'cabbage', h: 2, n: 4, lv: 2, gold: 20, xp: 26 },
  pepper: { name: '고추', item: 'pepper', h: 3, n: 5, lv: 3, gold: 25, xp: 36 },
  pumpkin: { name: '호박', item: 'pumpkin', h: 6, n: 3, lv: 4, gold: 30, xp: 60 },
  insam: { name: '인삼', item: 'insam', h: 8, n: 4, lv: 5, gold: 40, xp: 80 },
  rice: { name: '벼', item: 'ssal', h: 4, n: 5, lv: 3, gold: 30, xp: 44, more: ['jip', 6] },
  kong: { name: '콩', item: 'kong', h: 3, n: 6, lv: 2, gold: 20, xp: 34 },
  yeongji: { name: '영지', item: 'yeongji', h: 12, n: 4, lv: 8, gold: 90, xp: 130 },
};
export const CROP_IDS = Object.keys(CROPS);
const HOUR = 3600e3;
export const WATER = { max: 2, cut: 0.12, half: 0.5, lucky: 0.2 };          // 물을 주면 앞당겨지고, 두 번 주면 절반 더 거두고 가끔 두 배로 열린다
export const HELP = { cut: 0.2, gold: 120, xp: 30 };                         // 놀러 온 사람이 돌봐 준 만큼(하루 한 번)
// 자란 정도 0~1
export const grown = (b, now) => Math.min(1, Math.max(0, (now - b.at + b.cut) / (CROPS[b.k].h * HOUR)));
export const ripeAt = (b) => b.at - b.cut + CROPS[b.k].h * HOUR;
export const canWater = (b, now) => { const g = grown(b, now); return g < 1 && b.w < WATER.max && (b.w === 0 || g >= WATER.half); };

// ---------------------------------------------------------------- 동료에게 맡기는 일
// items: [물건, 필요한 생활 레벨, 나오는 비율]. 게임을 꺼 두어도 시간이 흐른다
export const JOBS = {
  herb: { name: '약초 캐기', best: 'sol', life: 'gather', items: [['ssuk', 1, 5], ['insam', 3, 3], ['yeongji', 6, 1.2]], say: '바구니를 메고 들로 나갔습니다.' },
  wood: { name: '나무하기', best: 'bawu', life: 'gather', items: [['pine_log', 1, 5], ['bamboo', 3, 3]], say: '도끼를 메고 산으로 갔습니다.' },
  ore: { name: '광석 캐기', best: 'bawu', life: 'gather', items: [['iron_ore', 1, 5], ['copper_ore', 4, 3], ['jade', 7, 0.7]], say: '곡괭이를 메고 굴로 갔습니다.' },
  fish: { name: '낚시', best: 'yeoul', life: 'fish', items: [['crucian', 1, 5], ['carp', 1, 3], ['mackerel', 3, 3], ['seabream', 5, 2]], say: '낚싯대를 들고 물가로 갔습니다.' },
  trade: { name: '봇짐장수', best: 'geumeum', life: 'trade', items: null, say: '봇짐을 지고 장터로 갔습니다.' },
  gosa: { name: '고사', best: 'ari', life: 'gather', items: [['ssal', 1, 5], ['kong', 1, 3], ['pumpkin', 3, 3], ['yeongji', 6, 1.2]], say: '방울을 들고 이웃 마을 고사를 지내 주러 갔습니다.' },
};
export const JOB_IDS = Object.keys(JOBS);
export const JOB_HOURS = [1, 4, 8];
const PAY = { 1: 6, 4: 18, 8: 30 };
export const KEEPSAKE = 8;            // 모두 이만큼(시간) 일하면 정표로 가구를 하나 만들어 온다
// 가져올 물건의 수. rank 정의 단계
export const jobCount = (mate, k, h, rank) => Math.round(PAY[h] * (1 + 0.1 * (rank - 1)) * (JOBS[k].best === mate ? 1.35 : 1));
export const jobGold = (mate, h, rank, lv) => Math.round(jobCount(mate, 'trade', h, rank) * (4 + lv * 1.1));
export const jobDone = (j, now) => now >= j.at + j.h * HOUR;
export const jobLeft = (j, now) => Math.max(0, j.at + j.h * HOUR - now);
// rnd: () => 0~1. { items: {물건: 수}, gold }
export function jobYield(mate, j, rank, life, lv, rnd, part = 1) {
  if (j.k === 'trade') return { items: {}, gold: Math.round(jobGold(mate, j.h, rank, lv) * part) };
  const list = JOBS[j.k].items.filter((x) => life >= x[1]), sum = list.reduce((a, x) => a + x[2], 0), items = {};
  for (let i = Math.floor(jobCount(mate, j.k, j.h, rank) * part); i > 0; i--) {
    let r = rnd() * sum, k = 0;
    while (k < list.length - 1 && (r -= list[k][2]) > 0) k++;
    items[list[k][0]] = (items[list[k][0]] || 0) + 1;
  }
  return { items, gold: 0 };
}

// ---------------------------------------------------------------- 방명록
export const NOTES = ['잘 놀다 갑니다!', '집이 참 아늑해요.', '마당이 예뻐요.', '다음엔 저희 집에도 오세요.', '밥 냄새에 끌려 왔어요.', '여기 살고 싶어요.', '텃밭이 부러워요!', '함께 사냥 가요!'];

export const newHome = () => ({ lv: 0, items: [], store: {}, beds: [], jobs: {}, done: {}, open: 1, pots: [null, null, null] });
