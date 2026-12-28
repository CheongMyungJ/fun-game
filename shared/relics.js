// 전설 보물: 우두머리마다 하나씩 있는 이름난 전설 장비.
//   그 우두머리를 쓰러뜨릴 때마다 조각을 얻고, 다 모으면 반드시 만들 수 있다. 드물게 통째로 떨어지기도 한다.
//   만든 보물은 다음 우두머리의 조각으로 한 단계씩 키운다. 그래서 레벨 10에 얻은 것도 끝까지 쓴다.
//   물건 id: 무기 l_<보물>_<종류>_<단계>, 그 밖 l_<보물>_<단계>   겉모습 부호: 보물의 이름(looks.js)
//   저장되는 기록 p.rel = { f: { 보물: 가진 조각 }, d: { 보물: 오늘 첫 조각을 받은 날 }, k: { 보물: 잡은 횟수 }, m: { 보물: 1 } 만들어 본 것 }
import { dayKey } from './day.js';

export const RELIC = { day: 3, drop: 0.04, side: 0.015, dupe: 12, grow: 8, topIron: 12, topEssence: 80, topGold: 12000, starIron: 10, starEssence: 120, starGold: 30000 };
// 단계마다 만들거나 키우는 데 드는 엽전과 기운 조각
const GOLD = [0, 0, 0, 1200, 2600, 5000, 9000, 14000, 20000, 28000, 38000];
const ESSENCE_N = [0, 0, 0, 12, 20, 30, 42, 54, 68, 84, 100];

// m: 우두머리  also: 조각을 함께 주는 던전 우두머리  tier: 처음 만들 때의 단계  need: 만드는 데 드는 조각  n: 한 번 잡으면 얻는 조각
// names: 무기는 종류마다 이름이 다르다  bit: 조각의 이름  pow: 고유 능력의 이름  tale: 한 줄 이야기  col: 빛깔 [가운데, 바깥]
export const RELICS = {
  dok: {
    m: 'dokkaebi_boss', also: 'mireuk', slot: 'weapon', tier: 3, need: 20, n: 3, bit: '부러진 뿔', pow: '뚝딱', col: ['#bff4ff', '#3a9cff'],
    names: { sword: '도깨비 방망이', bow: '도깨비불 활', staff: '도깨비불 지팡이', dagger: '도깨비 뿔 단검', bell: '도깨비불 방울' },
    desc: '기본 공격을 여섯 번 맞힐 때마다 커다란 방망이가 하늘에서 떨어져 둘레에 공격력 260% 피해를 준다. 이때 쓰러진 적은 엽전을 더 쏟아 낸다.',
    tale: '두억시니는 이 방망이를 잃은 뒤로 배가 고파도 밥을 부르지 못했다. 그래서 그렇게 화가 나 있었던 것이다.',
  },
  fox: {
    m: 'gumiho', also: 'jara', slot: 'acc', tier: 4, need: 24, n: 3, bit: '구슬 부스러기', pow: '홀림', col: ['#ffe2f4', '#ff6ab8'],
    name: '여우구슬 노리개',
    desc: '구슬 세 알이 몸을 돌다가 2.4초마다 가까운 적에게 날아가 공격력 130% 피해를 주고 홀린다. 홀린 적은 4초 동안 피해를 12% 더 받는다.',
    tale: '천 년 동안 삼킨 숨이 세 알로 맺혔다. 밤이면 저희끼리 자리를 바꾸며 논다.',
  },
  heuk: {
    m: 'heukho', slot: 'head', tier: 5, need: 24, n: 4, bit: '검은 수염', pow: '그림자 사냥', col: ['#d8c0ff', '#7a3aff'],
    name: '흑호의 머리 두건',
    desc: '적을 쓰러뜨리거나 간파하면 그림자 범이 깨어난다. 다음 공격에 함께 뛰어들어 앞쪽에 공격력 280% 피해를 준다.',
    tale: '달 없는 밤에 이것을 쓰면 뒤에서 발소리가 하나 더 들린다. 돌아보지 않아도 된다. 네 편이다.',
  },
  gang: {
    m: 'gangcheori', also: 'bulgasari', slot: 'weapon', tier: 6, need: 28, n: 4, bit: '불비늘', pow: '불비', col: ['#fff0a8', '#ff5a1c'],
    names: { sword: '불비늘 환도', bow: '불비늘 활', staff: '불비늘 지팡이', dagger: '불비늘 단검', bell: '불비늘 방울' },
    desc: '기술을 맞히면 그 자리에 불이 붙어 3초 동안 0.5초마다 공격력 45% 피해를 준다. (2.5초에 한 번)',
    tale: '강철이가 지나간 해에는 풀 한 포기 남지 않았다. 이제 그 불은 네 손에서만 탄다.',
  },
  geo: {
    m: 'geobuk', slot: 'body', tier: 7, need: 24, n: 6, bit: '등딱지 조각', pow: '물 껍질', col: ['#d8fff4', '#2ac8b0'],
    name: '섬거북 등딱지 갑옷',
    desc: '10초마다 물 껍질이 생긴다. 다음에 맞는 피해를 60% 막고 물결이 터져 둘레에 공격력 180% 피해를 준다.',
    tale: '등에 소나무 숲을 이고 다니던 거북의 껍데기. 귀를 대면 파도 소리와 함께 새소리가 난다.',
  },
  jang: {
    m: 'jangsan', slot: 'feet', tier: 7, need: 28, n: 4, bit: '흰 털 뭉치', pow: '흰 메아리', col: ['#ffffff', '#9ac8ff'],
    name: '장산범의 흰 털신',
    desc: '회피하면 떠난 자리에 흰 허깨비가 남아 둘레의 적을 홀리고, 1.5초 뒤 터지며 공격력 220% 피해를 준다. (4초에 한 번)',
    tale: '눈 위를 걸어도 자국이 남지 않는다. 대신 누군가 뒤에서 네 목소리로 너를 부른다.',
  },
  dong: {
    m: 'dongjang', also: 'frostgiant', slot: 'body', tier: 8, need: 30, n: 4, bit: '서릿발', pow: '된서리', col: ['#f0fbff', '#5ab4ff'],
    name: '동장군의 서릿발 갑옷',
    desc: '맞으면 둘레가 얼어붙어 적을 1.4초 굳히고 공격력 150% 피해를 준다. (6초에 한 번) 겨울 산의 추위를 타지 않는다.',
    tale: '입으면 한여름에도 입김이 난다. 동장군은 봄이 오는 것을 이렇게 늦추고 있었다.',
  },
  tig: {
    m: 'firsttiger', slot: 'weapon', tier: 8, need: 32, n: 6, bit: '송곳니 조각', pow: '첫 포효', col: ['#fffbe0', '#ffb82a'],
    names: { sword: '첫 범의 송곳니 칼', bow: '첫 범의 힘줄 활', staff: '첫 범의 등뼈 지팡이', dagger: '첫 범의 발톱 단검', bell: '첫 범의 목방울' },
    desc: '치명타가 날 때마다 범의 숨이 하나씩 모인다. 여덟이 되면 첫 범이 나타나 앞을 휩쓸며 공격력 700% 피해를 준다.',
    tale: '떡 하나 주면 안 잡아먹겠다던 바로 그 범. 이 언덕의 모든 이야기는 그날 밤에 시작되었다.',
  },
  dak: {
    m: 'geumdak', slot: 'head', tier: 9, need: 30, n: 5, bit: '새벽 볏 조각', pow: '첫새벽', col: ['#fff3c4', '#ff5a3c'],
    name: '금닭의 볏 투구',
    desc: '쓰러질 만한 피해를 받으면 쓰러지지 않고 닭이 운다. 새벽빛이 퍼져 체력을 40% 되찾고, 둘레의 적을 2초 굳히며 공격력 300% 피해를 준다. (2분에 한 번)',
    tale: '밤이 아무리 길어도 닭이 한 번 울면 새벽이다. 금닭은 울 때를 잃었지만, 너는 잃지 않는다.',
  },
  sam: {
    m: 'samjogo', slot: 'feet', tier: 10, need: 32, n: 5, bit: '검은 해 깃', pow: '셋째 발자국', col: ['#ffe08a', '#e0361c'],
    name: '세 발 까마귀 신',
    desc: '서른 걸음을 걸을 때마다 셋째 발자국에서 작은 해가 떠오른다. 해는 6초 동안 따라다니며 가까운 적에게 0.75초마다 공격력 80% 피해를 준다.',
    tale: '눈이 먼 뒤로 삼족오는 제 발자국에 남은 온기를 더듬어 해가 있던 쪽을 찾았다. 이 신을 신으면 발자국이 셋씩 남는다.',
  },
  eod: {
    m: 'eoduksini', slot: 'weapon', tier: 10, need: 36, n: 5, bit: '어둠 한 줌', pow: '올려다보기', col: ['#e4ecff', '#4a56e0'],
    names: { sword: '어둑시니의 그림자 칼', bow: '어둑시니의 그믐 활', staff: '어둑시니의 눈 지팡이', dagger: '어둑시니의 밤톱 단검', bell: '어둑시니의 밤 방울' },
    desc: '적을 맞힐 때마다 그림자가 한 뼘씩 열두 뼘까지 자라고, 한 뼘마다 피해가 1% 늘어난다. 다 자랐을 때 기술을 맞히면 그림자가 덮쳐 둘레에 공격력 480% 피해를 주고 1.2초 굳힌다. (5초 동안 못 맞히면 사그라든다)',
    tale: '올려다보면 커지고 내려다보면 작아진다. 네가 이것을 든 뒤로, 올려다보는 쪽은 언제나 적이다.',
  },
};
export const RELIC_IDS = Object.keys(RELICS);
export const SLOT_OF = Object.fromEntries(RELIC_IDS.map((k) => [k, RELICS[k].slot]));
export const RELIC_TOP = 10;                      // 아홉째 단계는 꿈쇠로, 마지막 열째 단계는 별쇠로 키운다
export const LV_OF = [0, 1, 5, 10, 15, 20, 25, 30, 35, 40, 45];

export const relicId = (k, kind, tier = RELICS[k].tier) => (RELICS[k].slot === 'weapon' ? `l_${k}_${kind}_${tier}` : `l_${k}_${tier}`);
export const relicName = (k, kind) => RELICS[k].name || RELICS[k].names[kind] || '';
// 우두머리 → 그 우두머리가 조각을 주는 보물과 주인인지
const BY_BOSS = {};
for (const k of RELIC_IDS) { const R = RELICS[k]; BY_BOSS[R.m] = { k, main: true }; if (R.also) BY_BOSS[R.also] = { k, main: false }; }
export const relicOf = (m) => BY_BOSS[m] || null;

export const newRel = () => ({ f: {}, d: {}, k: {}, m: {} });
export function cleanRel(r) {
  const out = newRel();
  if (!r || typeof r !== 'object') return out;
  for (const k of RELIC_IDS) {
    if (r.f?.[k] > 0) out.f[k] = Math.min(9999, r.f[k] | 0);
    if (r.k?.[k] > 0) out.k[k] = Math.min(1e6, r.k[k] | 0);
    if (r.m?.[k]) out.m[k] = 1;
    if (/^\d{4}-\d\d-\d\d$/.test(r.d?.[k])) out.d[k] = r.d[k];
  }
  return out;
}
// 이번에 얻을 조각의 수. 오늘 처음이면 더 받고, 어려움(1)은 한 배 반, 악몽(2)은 두 배 반
export function bitsFor(rel, boss, now, hard = false) {
  const b = BY_BOSS[boss]; if (!b) return 0;
  const R = RELICS[b.k], n = b.main ? R.n : Math.max(2, R.n - 2);
  return Math.round(n * [1, 1.5, 2.5][+hard || 0]) + (rel.d[b.k] !== dayKey(now) ? RELIC.day : 0);
}
export const makeCost = (k) => ({ bits: RELICS[k].need, gold: GOLD[RELICS[k].tier], essence: ESSENCE_N[RELICS[k].tier] });
// 그 단계로 키울 때 쓰는 조각의 보물들(그 무렵에 만나는 우두머리)
export const feedOf = (tier) => RELIC_IDS.filter((k) => RELICS[k].tier === tier);
// 다음 단계로 키우는 값. 끝까지 자랐으면 null
export function growCost(tier) {
  if (tier >= RELIC_TOP) return null;
  const t = tier + 1;
  if (t === 10) return { t, lv: LV_OF[t], star: RELIC.starIron, gold: RELIC.starGold, essence: RELIC.starEssence, feed: [] };
  return t === 9 ? { t, lv: LV_OF[t], iron: RELIC.topIron, gold: RELIC.topGold, essence: RELIC.topEssence, feed: [] } : { t, lv: LV_OF[t], bits: RELIC.grow, feed: feedOf(t), gold: GOLD[t], essence: ESSENCE_N[t] };
}
// 키우는 데 쓸 조각: 가진 것 가운데 가장 넉넉한 쪽
export const feedPick = (rel, cost) => cost.feed.slice().sort((a, b) => (rel.f[b] || 0) - (rel.f[a] || 0))[0] || null;
