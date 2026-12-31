// 요괴 길들이기: 약해진 요괴의 이마에 부적을 붙여 벗으로 삼고, 한 마리를 데리고 다니며 키운다.
//   저장 자료 p.pets = { ok 길들이는 법을 배웠나, on 데리고 다니는 요괴 id | '', own: { id: { xp, n 사귄 횟수, v 모은 빛깔(비트), w 입힌 빛깔, z 몸집, day, g 그날 먹인 횟수, nm 지어 준 이름 } }, like: { id: 1 좋아하는 것을 알아냄 }, got 요괴첩 보상을 받은 단계 }
//   길들이는 법: 마음 100 을 채우면 된다. 기운이 빠져 있을수록 처음부터 조금 차 있고, 좋아하는 것을 건네면 더 차고, 부적 세 장으로 나머지를 채운다. 운은 섞이지 않는다
//   PETS 의 항목: pat 기운(talisman.js 의 무늬), like 좋아하는 것(GIVES), art 재주(PET_ARTS), gift 다 자랐을 때 주인에게 주는 도움(gear.js 의 MOD_KEYS), line 요괴첩의 글, say [처음, 기쁠 때, 싸울 때]
import { MONSTERS } from './monsters.js';
import { ITEMS } from './items.js';
import { PATTERN_IDS } from './talisman.js';
import { FISH_IDS, FISH_RANK } from './fishing.js';
import { BUG_IDS } from './bugs.js';

// 건넬 수 있는 것: 무엇이든 하나. hint 는 아직 모를 때 요괴첩에 적히는 말
export const GIVES = {
  tteok: { name: '떡', hint: '쫀득한 것을 보면 눈을 못 뗀다', items: ['food_ssuk', 'food_susu', 'food_daltteok', 'food_tteokguk'] },
  fish: { name: '생선', hint: '비린내가 나면 코를 벌름거린다', items: ['food_fish', ...FISH_IDS.filter((id) => !FISH_RANK[id]), 'food_jorim'] },
  root: { name: '채소', hint: '밭 냄새를 맡으면 배에서 소리가 난다', items: ['carrot', 'pumpkin', 'cabbage', 'pepper', 'kong'] },
  herb: { name: '약초', hint: '쌉싸름한 풀 냄새를 좋아한다', items: ['ssuk', 'insam', 'yeongji', 'food_insam'] },
  sweet: { name: '단것', hint: '단내가 나면 침을 흘린다', items: ['honey', 'food_gangjeong', 'food_sujeonggwa', 'food_hobak'] },
  bug: { name: '풀벌레', hint: '팔랑거리는 것만 보면 쫓아간다', items: BUG_IDS.map((id) => 'bug_' + id) },
  muk: { name: '메밀묵과 막걸리', hint: '잔칫집 냄새를 귀신같이 안다', items: ['memilmuk', 'dr_makgeolli'] },
  wood: { name: '나무토막', hint: '딱딱한 것을 갉작거린다', items: ['pine_log', 'bamboo', 'thunder_wood'] },
  metal: { name: '쇠붙이', hint: '쇳내가 나면 혀를 날름거린다', items: ['iron_ore', 'copper_ore', 'iron_ingot', 'copper_ingot'] },
  shine: { name: '반짝이는 것', hint: '반짝이는 것을 모은다', items: ['pearl', 'jade', 'clear_quartz', 'clam'] },
};
export const GIVE_IDS = Object.keys(GIVES);
const KIND_OF = {}; for (const k of GIVE_IDS) for (const id of GIVES[k].items) if (ITEMS[id]) KIND_OF[id] = k;
export const giveKind = (item) => (Object.hasOwn(KIND_OF, item) ? KIND_OF[item] : '');

// 재주. mult 는 요괴의 공격력에 곱하는 값, cd 초. need: 'foe' 적이 있어야 쓴다 | 'hurt' 주인이 다쳤을 때 | 'fight' 싸우는 동안
export const PET_ARTS = {
  bite: { name: '덥석 물기', cd: 9, mult: 3.4, far: 3, need: 'foe', desc: '뛰어들어 크게 깨뭅니다' },
  dash: { name: '들이받기', cd: 10, mult: 2.6, far: 7, len: 7, wid: 1.8, need: 'foe', desc: '곧장 내달려 줄지어 선 적을 들이받습니다' },
  breath: { name: '기운 뿜기', cd: 11, mult: 2.2, far: 5, range: 5.6, angle: 80, need: 'foe', desc: '부채꼴로 기운을 내뿜습니다' },
  stomp: { name: '쿵', cd: 12, mult: 2.0, far: 3, rad: 3.8, slow: { pct: 0.4, dur: 3 }, need: 'foe', desc: '둘레를 울려 적의 발을 늦춥니다' },
  bind: { name: '휘감기', cd: 13, mult: 1.4, far: 7, stun: 1.6, need: 'foe', desc: '한 놈을 꽁꽁 묶어 잠시 못 움직이게 합니다' },
  howl: { name: '울음소리', cd: 22, dur: 8, atk: 0.06, need: 'fight', desc: '기운찬 소리로 내 공격력을 잠시 높입니다' },
  shell: { name: '감싸기', cd: 24, dur: 7, guard: 0.14, need: 'fight', desc: '앞을 막아 내가 받는 피해를 잠시 줄입니다' },
  heal: { name: '나눠 먹기', cd: 20, heal: 0.09, need: 'hurt', desc: '품에 숨겨 둔 것을 나눠 주어 체력을 채웁니다' },
  steal: { name: '슬쩍하기', cd: 14, mult: 1.6, far: 3, gold: 2.2, need: 'foe', desc: '한 대 때리면서 엽전을 슬쩍합니다' },
  charm: { name: '홀리기', cd: 16, mult: 0.8, far: 8, weak: 0.07, dur: 7, need: 'foe', desc: '홀린 적은 한동안 더 아프게 맞습니다' },
};

const P = (pat, like, art, gift, line, say) => ({ pat, like, art, gift, line, say });
export const PETS = {
  // 범의 땅
  imp: P('bolt', 'muk', 'steal', { gold: 0.1 }, '방망이를 두드리면 뭐든 나온다고 우기지만, 나온 것은 아직 도토리 하나뿐이다.', ['히히! 붙여 봐라, 붙여 봐!', '헤헤, 도토리 줄까?', '뚝딱!']),
  boar: P('bolt', 'root', 'dash', { mhp: 0.04 }, '앞만 보고 달린다. 뒤로 가는 법은 배운 적이 없다.', ['꾸르륵?', '꿀꿀꿀!', '꾸웨엑!']),
  wolf: P('moon', 'fish', 'howl', { atk: 0.025 }, '무리에서 가장 작아 늘 맨 뒤에 섰다. 이제는 네 바로 옆이 제자리다.', ['그르르… 킁?', '낑낑!', '아우우!']),
  dokkaebi: P('fire', 'muk', 'stomp', { luck: 0.08 }, '씨름을 하자고 조른다. 왼쪽 다리를 걸면 진다는 것은 비밀이라고 했다.', ['어, 나랑 씨름하자는 거냐?', '좋다, 좋아! 또 한 판!', '으랏차!']),
  jangseung: P('bolt', 'wood', 'shell', { def: 0.05 }, '마을 어귀에 서고 싶었는데 키가 모자랐다. 까치발을 들고 서는 버릇이 있다.', ['…게 누구냐.', '…흠. 나쁘지 않군.', '…물렀거라.']),
  potcrab: P('wave', 'fish', 'shell', { def: 0.05 }, '깨진 항아리를 집으로 삼았다. 비가 새는지 자꾸 안을 들여다본다.', ['딸깍?', '보글보글!', '딸깍딸깍!']),
  fox: P('fire', 'sweet', 'charm', { crit: 0.015 }, '꼬리가 하나뿐이라고 놀리면 토라진다. 천 년만 기다려 보라고 한다.', ['캥? 그 종이, 나 주는 거야?', '캥캥! 꼬리 만져도 돼.', '캥!']),
  imugi: P('wave', 'shine', 'bind', { mpr: 0.15 }, '여의주를 물면 용이 된다고 믿는다. 그래서 동그란 것은 일단 물고 본다.', ['스으… 그거 여의주냐?', '스르르르!', '스읏!']),
  statue: P('bolt', 'metal', 'stomp', { boss: 0.04 }, '무덤을 지키던 석상의 아우. 혼자 서 있는 동안 별 이름을 다 외웠다고 한다.', ['멈추어라. …작다고 얕보지 마라.', '명을 받들겠다.', '받아라!']),
  shadowtiger: P('moon', 'fish', 'bite', { critd: 0.06 }, '낮에는 네 그림자 속에서 잔다. 밤에 눈 두 개만 떠 있으면 이 녀석이다.', ['크릉… 겁 안 나?', '그르릉, 그르릉.', '크앙!']),
  geuseundae: P('moon', 'sweet', 'charm', { skill: 0.03 }, '올려다보면 커지고 내려다보면 작아진다. 작을 때가 더 마음에 든다고 했다.', ['…보지 마. 커진단 말이야.', '…헤.', '…커진다!']),
  bulgae: P('fire', 'shine', 'breath', { atk: 0.03 }, '해를 물어 오려다 이빨을 데었다. 그 뒤로 뜨거운 것은 후후 불어서 먹는다.', ['컹! 뜨겁다, 물러서!', '왈! 왈왈!', '컹!']),
  // 달못 동쪽과 섬
  heojaebi: P('whirl', 'bug', 'bind', { sta: 0.1 }, '참새를 쫓으라고 세워 두었더니 참새와 친해졌다. 모자 속에 둥지가 하나 있다.', ['훠이! …아, 사람이네.', '바스락바스락!', '훠어이!']),
  gale: P('whirl', 'fish', 'dash', { basic: 0.04 }, '제 날갯짓에 제가 날아간다. 그래서 늘 조금 비켜서 난다.', ['삐잇?', '삐이익!', '삐잇!']),
  topge: P('wave', 'shine', 'shell', { mhp: 0.05 }, '등에 돌탑을 이고 다닌다. 돌을 하나 얹어 주면 한나절은 뒤를 따라온다.', ['뽀글…?', '딱! 딱!', '집게다!']),
  // 흰뫼
  nundo: P('star', 'muk', 'heal', { regen: 4 }, '눈으로 만든 묵을 팔다가 여름에 망했다. 장사는 다음 겨울에 다시 한단다.', ['에취! 너도 추워?', '눈송이 하나 줄까?', '눈덩이다!']),
  snowman: P('wave', 'root', 'heal', { regen: 5 }, '코가 자꾸 바뀐다. 어제는 당근이었고 오늘은 고추다.', ['…내 코 못 봤어?', '…따뜻하다. 조금만.', '…데굴!']),
  frostwolf: P('whirl', 'fish', 'howl', { atk: 0.03 }, '발자국마다 서리꽃이 핀다. 뒤를 돌아보고 제 발자국을 구경한다.', ['크르…', '컹!', '아우우우!']),
  toad: P('fire', 'bug', 'breath', { mhp: 0.05 }, '속이 늘 끓는다. 화가 난 것이 아니라 원래 그렇다.', ['부글… 꾸엑?', '꾸륵꾸륵!', '꾸에엑!']),
  icedeer: P('star', 'herb', 'dash', { cdr: 0.015 }, '뿔이 얼음이라 봄이면 비를 맞은 것처럼 젖는다. 닦아 주면 가만히 있는다.', ['휘이…', '푸르르!', '타닥!']),
  walrus: P('wave', 'fish', 'stomp', { mhp: 0.06 }, '엄니가 무거워 고개를 못 든다. 하늘을 본 적이 없어서 네가 구름 얘기를 해 준다.', ['우어…?', '우어! 우어!', '쿠웅!']),
  ram: P('bolt', 'herb', 'dash', { boss: 0.05 }, '벼랑을 보면 일단 올라간다. 내려오는 것은 올라가서 생각한다.', ['메에?', '메에에!', '메엣!']),
  // 해거름
  gamneo: P('whirl', 'sweet', 'steal', { gold: 0.12 }, '곶감을 볼에 숨긴다. 물어보면 이가 아픈 거라고 한다.', ['으브, 아무거또 앙 머거써.', '낄낄, 하나 줄게.', '내놔라!']),
  yagwang: P('moon', 'shine', 'steal', { luck: 0.1 }, '신을 훔치지만 짝이 맞은 적이 없다. 발이 하나라서 상관없다고 한다.', ['네 신, 내 발에 맞나?', '히히, 반짝반짝!', '벗어라!']),
  moonrabbit: P('moon', 'tteok', 'heal', { mpr: 0.2 }, '달에서 떡을 찧다 떨어졌다. 보름이면 하늘을 보고 떡메를 흔든다.', ['쿵덕? 떡 냄새 나는데?', '한 입만 줄게. 한 입만!', '쿵덕!']),
  ropesnake: P('whirl', 'wood', 'bind', { cdr: 0.02 }, '하늘에서 내려오다 끊어진 동아줄. 매듭 묶는 솜씨가 좋다.', ['스륵…', '배배 꼬인다, 좋아서!', '칭칭!']),
  redfly: P('whirl', 'bug', 'bite', { basic: 0.05 }, '손가락 끝에 앉으려고 하는데 몸이 너무 크다. 그래도 앉는다.', ['윙?', '윙윙윙!', '위잉!']),
  sunpuppet: P('fire', 'herb', 'breath', { skill: 0.04 }, '해가 지지 않는 밭에서 목을 빼고 서 있었다. 네 얼굴을 해인 줄 안다.', ['해…? 해다!', '활짝!', '따끈하게!']),
  mimictiger: P('whirl', 'tteok', 'charm', { critd: 0.08 }, '사람 목소리를 흉내 낸다. 요즘은 네 목소리만 연습한다.', ['떡 하나… 아니, 안녕?', '안녕! 안녕! 안녕!', '어흥! …잘했지?']),
  emberchick: P('fire', 'bug', 'dash', { sta: 0.15 }, '언제 새벽이 오는지 매일 묻는다. 대답을 듣기 전에 잠든다.', ['삐약?', '삐약삐약!', '삐야악!']),
  // 미리내
  starling: P('star', 'shine', 'dash', { cdr: 0.02 }, '떨어질 때 빈 소원을 아직 들고 있다. 누구 것인지 찾아 달라고 한다.', ['…반짝?', '반짝반짝!', '슈웅!']),
  starox: P('star', 'herb', 'stomp', { mhp: 0.06 }, '일곱째 달 이레면 어딘가로 가고 싶어 한다. 그날은 풀도 안 먹는다.', ['음머…', '음머어!', '쿠웅!']),
  jelly: P('wave', 'sweet', 'heal', { regen: 7 }, '별빛을 먹고 어두워지고, 네가 웃으면 밝아진다.', ['말랑…', '말랑말랑!', '따끔!']),
  bonefish: P('wave', 'metal', 'bite', { crit: 0.02 }, '살은 옛날에 누가 발라 먹었다. 원망은 하지 않는데 젓가락은 무서워한다.', ['달그락?', '달그락달그락!', '덜컥!']),
  dolman: P('star', 'wood', 'shell', { def: 0.06 }, '삼천 년 만에 처음으로 자리를 옮겼다. 걷는 게 재미있다고 한다.', ['…오래… 잤다…', '…좋…다…', '…쿵…']),
  silkspider: P('star', 'bug', 'bind', { crit: 0.02 }, '은실로 네 소매 해진 데를 몰래 기워 놓는다.', ['…바늘 필요해?', '…다 기웠어.', '…묶었다.']),
  glasshog: P('star', 'sweet', 'breath', { critd: 0.08 }, '안으면 다칠까 봐 먼저 가시를 눕힌다. 눕혀도 조금 따갑다.', ['쨍… 가까이 오지 마.', '쨍그랑! 아니, 좋아서.', '쨍!']),
  murk: P('moon', 'shine', 'bite', { skill: 0.04 }, '어둠 한 덩이. 등불을 무서워하지 않는 유일한 어둠이다. 네 등불이라서.', ['…', '…몽글.', '…꿀꺽.']),
  eyelamp: P('fire', 'wood', 'charm', { xp: 0.03 }, '외눈으로 밤길을 비춘다. 졸리면 깜빡거려서 네가 걸음을 맞춘다.', ['깜빡?', '환해졌다!', '번쩍!']),
  // 돌발 사건에서만 만난다
  goldimp: P('star', 'muk', 'steal', { gold: 0.18 }, '도깨비들의 살림꾼. 엽전을 한 닢씩 세다가 늘 아흔아홉에서 잊는다.', ['아흔일곱, 아흔여덟… 앗, 까먹었잖아!', '너한테는 이자를 안 받을게.', '돈벼락이다!']),
};
export const PET_IDS = Object.keys(PETS);
for (const id of PET_IDS) { PETS[id].id = id; PETS[id].name = MONSTERS[id].name; PETS[id].lv = MONSTERS[id].lv; }

// 빛깔. 드문 것은 처음부터 그 빛깔로 돌아다닌다
export const HUES = [{ name: '본디 빛깔' }, { name: '눈빛', color: '#e8f2ff', p: 1 / 260 }, { name: '노을빛', color: '#ff9ac0', p: 1 / 260 }, { name: '금빛', color: '#ffd84a', p: 1 / 1100 }];
export const rollHue = (rnd = Math.random) => { let r = rnd(); for (let i = HUES.length - 1; i > 0; i--) if ((r -= HUES[i].p) < 0) return i; return 0; };
export const RARE = { hp: 1.6, tired: 26, see: 46 };       // 드문 빛깔: 체력 배율, 지쳐 주저앉아 있는 초, 이 거리에서 알려 준다

// ---------------------------------------------------------------- 길들이기
export const TAME = { lv: 6, hp: 0.4, strong: 4, reach: 9, sheets: 3, sec: 12, offer: 14, again: 20, full: 100, weak: 20, calm: 20, like: 30, other: 8, gain: [0, 17, 27, 37, 50], step: 0.035, ease: [0.62, 1.45] };
// 레벨이 높은 요괴일수록 마음이 더디 열리고, 이미 사귀어 본 요괴는 조금 빠르다
export const tameEase = (plv, mlv, known = false) => Math.max(TAME.ease[0], Math.min(TAME.ease[1], 1 + (plv - mlv) * TAME.step + (known ? 0.1 : 0)));
export const tameGain = (grade, plv, mlv, known) => Math.round((TAME.gain[grade] || 0) * tameEase(plv, mlv, known));
// 처음 차 있는 마음. frac 남은 체력 비율
export const tameStart = (frac, plv, mlv) => (plv - mlv >= TAME.strong ? TAME.calm : Math.round(TAME.weak * Math.max(0, Math.min(1, (TAME.hp - frac) / (TAME.hp * 0.8)))));
export const giveGain = (id, item) => { const k = giveKind(item); return !k ? 0 : k === PETS[id].like ? TAME.like : TAME.other; };
// 길들일 수 있는 상대인가. m: { type|mid, lv, frac, elite }.  돌려주는 값: '' 이면 된다
export function tameNo(id, lv, frac, plv, elite) {
  if (!Object.hasOwn(PETS, id)) return 'kind';
  if (elite) return 'elite';
  if (lv > plv + 5) return 'high';
  return plv - lv >= TAME.strong || frac <= TAME.hp ? '' : 'strong';
}
// 부적 석 장의 무늬: 첫 장은 그 요괴의 기운, 나머지는 만날 때마다 다르다. 바로 앞과 같은 것은 나오지 않는다
export function tamePats(id, plv, rnd = Math.random) {
  const out = [PETS[id].pat], pool = PATTERN_IDS.filter((k) => plv >= 12 || k !== 'star' && k !== 'whirl');
  while (out.length < TAME.sheets) { const k = pool[Math.floor(rnd() * pool.length)]; if (k !== out.at(-1)) out.push(k); }
  return out;
}

// ---------------------------------------------------------------- 키우기
export const PET_AT = [0, 40, 110, 220, 390, 620, 920, 1300, 1780, 2400];
export const PET_MAX = PET_AT.length;
export const petLv = (xp) => { let l = 1; while (l < PET_MAX && xp >= PET_AT[l]) l++; return l; };
export const petNext = (xp) => { const l = petLv(xp); return l >= PET_MAX ? null : [xp - PET_AT[l - 1], PET_AT[l] - PET_AT[l - 1]]; };
export const PET = { kill: 1, elite: 5, boss: 25, again: 70, rare: 160, like: 45, other: 15, perDay: 3, gift: 3, duo: 5, art: 7, size: 10, atk: 0.1, grow: 0.05, nameMax: 6 };
export const PET_NAME = /^[가-힣A-Za-z0-9]{1,6}$/;
export const PET_GIVES = [[1, '함께 싸우고 재주를 부립니다'], [PET.gift, '곁에 있으면 도움을 줍니다'], [PET.duo, '나와 합동기를 씁니다'], [PET.art, '재주가 더 세집니다'], [PET.size, '몸집을 고를 수 있습니다']];
export const petAtk = (lv) => PET.atk * (1 + PET.grow * (lv - 1));
export const petArtK = (lv) => (lv >= PET.art ? 1.3 : 1);
// 자란 만큼 주인에게 주는 도움. 셋째 단계에서 절반, 다 자라면 온전히
export function petGift(id, lv) {
  if (lv < PET.gift) return null;
  const k = 0.5 + (0.5 * (lv - PET.gift)) / (PET_MAX - PET.gift), o = {};
  for (const [m, v] of Object.entries(PETS[id].gift)) o[m] = Math.round(v * k * 1000) / 1000;
  return o;
}
export const SIZES = [{ name: '보통', k: 1 }, { name: '작게', k: 0.72 }, { name: '크게', k: 1.45 }];
export const petFeed = (id, item) => { const k = giveKind(item); return !k ? 0 : k === PETS[id].like ? PET.like : PET.other; };

// ---------------------------------------------------------------- 요괴첩: 종류를 모을 때마다
export const BOOK = [
  { n: 3, gold: 500, items: [['memilmuk', 2], ['honey', 2]] },
  { n: 8, gold: 2000, items: [['memilmuk', 3], ['essence', 30]] },
  { n: 14, gold: 5000, items: [['stone_w', 4], ['stone_a', 4], ['essence', 60]] },
  { n: 21, gold: 12000, items: [['stone_w', 6], ['stone_a', 6], ['essence', 120]] },
  { n: 30, gold: 25000, items: [['stone_w', 10], ['stone_a', 10], ['essence', 240]] },
  { n: PET_IDS.length, gold: 60000, items: [['stone_w', 16], ['stone_a', 16], ['essence', 500]] },
];
export const kindsOf = (pets) => Object.keys(pets.own).length;
export const huesOf = (pets) => Object.values(pets.own).reduce((n, o) => n + [1, 2, 3].filter((i) => o.v & (1 << i)).length, 0);

const has = (o, k) => !!o && Object.hasOwn(o, k), int = (v, a, b) => Math.max(a, Math.min(b, Math.trunc(Number(v)) || 0));
export function cleanPets(raw) {
  const out = { ok: 0, on: '', own: {}, like: {}, got: 0 };
  if (!raw || typeof raw !== 'object') return out;
  out.ok = raw.ok ? 1 : 0;
  for (const id of PET_IDS) {
    const o = has(raw.own, id) && raw.own[id];
    if (o && typeof o === 'object') {
      const xp = Math.max(0, Math.min(PET_AT.at(-1), Number(o.xp) || 0)), v = int(o.v, 1, 15), w = int(o.w, 0, 3);
      out.own[id] = { xp, n: int(o.n, 1, 1e6), v, w: v & (1 << w) ? w : [0, 1, 2, 3].find((i) => v & (1 << i)), z: petLv(xp) >= PET.size ? int(o.z, 0, 2) : 0, day: typeof o.day === 'string' ? o.day.slice(0, 10) : '', g: int(o.g, 0, PET.perDay), nm: typeof o.nm === 'string' && PET_NAME.test(o.nm) ? o.nm : '' };
    }
    if (has(raw.like, id) && raw.like[id]) out.like[id] = 1;
  }
  out.on = typeof raw.on === 'string' && has(out.own, raw.on) ? raw.on : '';
  out.got = int(raw.got, 0, BOOK.length);
  if (kindsOf(out)) out.ok = 1;
  return out;
}
export const petName = (pets, id) => pets.own[id]?.nm || PETS[id].name;
