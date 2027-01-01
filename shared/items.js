// 아이템, 장비, 제작법, 상점, 낚시, 무역품 정의.
// 인벤토리 칸 형식:  쌓이는 아이템 { id, n }  /  장비 { id, r(등급 0~4), e(강화 0~10, 별빛 장비는 15까지), f(강화 실패 누적), o·u·q(옵션, gear.js) }
// 꾸미기 장비(costume)는 능력치가 없다. 한 번 입으면 옷장에 남고, 부위마다 골라 입는다(looks.js)

import { RELICS, RELIC_IDS, RELIC_TOP, relicId, relicName } from './relics.js';
import { BUGS, BUG_LANDS, bugItem } from './bugs.js';
import { POTS, potItem } from './clay.js';
import { TOOL_KINDS, TOOL_TIERS, toolId } from './lifeskill.js';

export const RARITY = [
  { id: 0, name: '일반', color: '#d9d4c7', mult: 1.0 },
  { id: 1, name: '고급', color: '#7bd36f', mult: 1.15 },
  { id: 2, name: '희귀', color: '#5aa9ff', mult: 1.32 },
  { id: 3, name: '영웅', color: '#c77dff', mult: 1.52 },
  { id: 4, name: '전설', color: '#ffb347', mult: 1.8 },
];
export const RARITY_WEIGHTS = [600, 270, 100, 27, 3]; // 드랍 시 등급 가중치

export const ITEMS = {};
const CLS_NAME = { swordsman: '검객', archer: '궁사', mage: '도사', assassin: '자객', mudang: '무당' };
// 재료와 물고기는 한 칸에 많이 쌓인다
const add = (id, def) => { ITEMS[id] = { id, stack: def.type === 'mat' || def.type === 'fish' || def.type === 'stone' ? 999 : 99, value: 1, ...def }; };

// ------------------------------------------------------------ 장비 (여덟 단계와 별빛)
export const TIERS = [
  // value: 가게에서 사는 값의 바탕, sell: 팔 때의 값
  { t: 1, lv: 1, pre: '낡은', value: 20 },
  { t: 2, lv: 5, pre: '무쇠', value: 120 },
  { t: 3, lv: 10, pre: '강철', value: 420 },
  { t: 4, lv: 15, pre: '명장의', value: 1200, sell: 1000 },
  { t: 5, lv: 20, pre: '산군의', value: 3000, sell: 1900 },
  { t: 6, lv: 25, pre: '천룡의', value: 6500, sell: 3000 },
  { t: 7, lv: 30, pre: '흰뫼의', value: 12000, sell: 4400 },
  { t: 8, lv: 35, pre: '봄맞이', value: 21000, sell: 6200 },
  { t: 10, lv: 41, pre: '별빛', value: 34000, sell: 8600 },
];
export const WEAPON_KINDS = {
  sword: { name: '환도', icon: '🗡️', cls: 'swordsman' },
  bow: { name: '각궁', icon: '🏹', cls: 'archer' },
  staff: { name: '신목 지팡이', icon: '🪄', cls: 'mage' },
  dagger: { name: '쌍비수', icon: '🔪', cls: 'assassin' },
  bell: { name: '신방울', icon: '🔔', cls: 'mudang' },
};
const W_ATK = [8, 20, 38, 62, 95, 134, 181, 234, 276, 338];
const A_DEF = { head: [2, 5, 10, 16, 24, 33, 43, 54, 64, 78], body: [4, 10, 19, 31, 47, 65, 85, 107, 126, 153], feet: [2, 5, 10, 16, 24, 33, 43, 54, 64, 78] };
const A_HP = { head: [8, 20, 40, 70, 110, 160, 220, 290, 342, 418], body: [20, 50, 100, 170, 260, 370, 500, 650, 768, 938], feet: [6, 16, 32, 56, 90, 130, 178, 234, 276, 338] };
const ACC_ATK = [2, 5, 9, 15, 23, 32, 43, 55, 65, 79];
const ACC_CRIT = [0.01, 0.02, 0.03, 0.045, 0.06, 0.075, 0.09, 0.105, 0.12, 0.135];
const A_NAME = { head: '투구', body: '갑옷', feet: '가죽신', acc: '노리개' };
const A_ICON = { head: '🪖', body: '🥋', feet: '🥾', acc: '📿' };

// 아홉째 단계는 가게에도 제작법에도 없다. 꿈사냥(dreamhunt.js)에서 쇠동이만 빚어 준다. bound: 팔거나 남에게 넘길 수 없다
export const DREAM_GEAR = { t: 9, lv: 40, pre: '꿈쇠', value: 100, bound: true };
for (const tier of [...TIERS, DREAM_GEAR]) {
  const i = tier.t - 1, own = tier.bound ? { bound: true, buy: undefined } : null;
  for (const [kind, w] of Object.entries(WEAPON_KINDS)) {
    add(`w_${kind}_${tier.t}`, {
      name: `${tier.pre} ${w.name}`, type: 'equip', slot: 'weapon', kind, cls: w.cls, icon: w.icon,
      tier: tier.t, lv: tier.lv, atk: W_ATK[i], stack: 1, value: Math.round((tier.sell || tier.value) * 1.4), buy: tier.value * 6,
      desc: `${w.name}. ${CLS_NAME[w.cls]} 전용 무기.`, ...own,
    });
  }
  for (const slot of ['head', 'body', 'feet']) {
    add(`a_${slot}_${tier.t}`, {
      name: `${tier.pre} ${A_NAME[slot]}`, type: 'equip', slot, icon: A_ICON[slot],
      tier: tier.t, lv: tier.lv, def: A_DEF[slot][i], hp: A_HP[slot][i], stack: 1, value: tier.sell || tier.value, buy: tier.value * 5,
      desc: '모든 직업이 착용할 수 있는 방어구.', ...own,
    });
  }
  add(`a_acc_${tier.t}`, {
    name: `${tier.pre} ${A_NAME.acc}`, type: 'equip', slot: 'acc', icon: A_ICON.acc,
    tier: tier.t, lv: tier.lv, atk: ACC_ATK[i], crit: ACC_CRIT[i], stack: 1, value: tier.sell || tier.value, buy: tier.value * 6,
    desc: '허리에 차는 장신구. 공격력과 치명타 확률을 올려 준다.', ...own,
  });
}

// 전설 보물(relics.js): 우두머리마다 하나. 처음 만들 때의 단계부터 열째 단계까지 키운다. 능력치는 같은 단계의 장비와 같다
for (const k of RELIC_IDS) {
  const R = RELICS[k];
  for (let t = R.tier; t <= RELIC_TOP; t++) for (const kind of R.slot === 'weapon' ? Object.keys(WEAPON_KINDS) : [null]) {
    const { id: _, ...base } = ITEMS[R.slot === 'weapon' ? `w_${kind}_${t}` : `a_${R.slot}_${t}`];
    add(relicId(k, kind, t), { ...base, name: relicName(k, kind), relic: k, look: k, bound: true, value: 1, buy: undefined, desc: R.tale });
  }
}

// ------------------------------------------------------------ 소모품
// use: { heal, mp, buff: { id, name, dur, atk?, def?, mhp?, regen?(초당 체력), crit? } }
add('pot_hp1', { name: '약초탕 (소)', type: 'consum', icon: '🍵', use: { heal: 90 }, value: 6, buy: 25, desc: '체력을 90 회복한다.' });
add('pot_hp2', { name: '약초탕 (중)', type: 'consum', icon: '🍵', use: { heal: 260 }, lv: 8, value: 20, buy: 60, desc: '체력을 260 회복한다.' });
add('pot_hp3', { name: '약초탕 (대)', type: 'consum', icon: '🍵', use: { heal: 600 }, lv: 15, value: 55, buy: 110, desc: '체력을 600 회복한다.' });
add('pot_hp4', { name: '약초탕 (특)', type: 'consum', icon: '🍵', use: { heal: 1500 }, lv: 28, value: 110, buy: 260, desc: '체력을 1500 회복한다.' });
add('pot_hp5', { name: '약초탕 (극)', type: 'consum', icon: '🍵', use: { heal: 3200 }, lv: 41, value: 220, buy: 560, desc: '체력을 3200 회복한다.' });
add('pot_mp1', { name: '내공단 (소)', type: 'consum', icon: '💊', use: { mp: 60 }, value: 6, buy: 25, desc: '내공을 60 회복한다.' });
add('pot_mp2', { name: '내공단 (중)', type: 'consum', icon: '💊', use: { mp: 160 }, lv: 8, value: 20, buy: 60, desc: '내공을 160 회복한다.' });
add('pot_mp3', { name: '내공단 (대)', type: 'consum', icon: '💊', use: { mp: 340 }, lv: 20, value: 60, buy: 130, desc: '내공을 340 회복한다.' });
add('pot_mp4', { name: '내공단 (특)', type: 'consum', icon: '💊', use: { mp: 620 }, lv: 41, value: 130, buy: 300, desc: '내공을 620 회복한다.' });
add('food_fish', { name: '생선구이', type: 'consum', icon: '🍢', use: { heal: 40, buff: { id: 'food', name: '생선구이', dur: 600, regen: 3 } }, value: 14, buy: 60, desc: '10분간 초당 체력 3 회복.' });
add('food_ssuk', { name: '쑥떡', type: 'consum', icon: '🍡', use: { buff: { id: 'food', name: '쑥떡', dur: 600, atk: 0.08 } }, value: 16, buy: 80, desc: '10분간 공격력 8% 증가.' });
add('food_insam', { name: '인삼죽', type: 'consum', icon: '🥣', use: { heal: 100, buff: { id: 'food', name: '인삼죽', dur: 600, mhp: 0.15 } }, value: 40, desc: '10분간 최대 체력 15% 증가.' });
add('food_jeon', { name: '해물전', type: 'consum', icon: '🥞', use: { buff: { id: 'food', name: '해물전', dur: 600, def: 0.15 } }, value: 36, desc: '10분간 방어력 15% 증가.' });
add('food_feast', { name: '산해진미 한 상', type: 'consum', icon: '🍱', use: { heal: 300, buff: { id: 'food', name: '산해진미', dur: 900, atk: 0.1, def: 0.1, mhp: 0.1, regen: 4 } }, value: 150, desc: '15분간 공격력·방어력·최대 체력 10% 증가, 초당 체력 4 회복.' });
add('carrot', { name: '홍당무', type: 'consum', icon: '🥕', noUse: true, value: 3, buy: 12, desc: '말이 무척 좋아한다. 마구간에서 먹이면 배가 부르고 조금 자란다. 들말을 길들일 때 하나를 내밀면 훨씬 얌전해진다.' });
add('chuk_sin', { name: '축지 짚신', type: 'consum', icon: '🥿', noUse: true, value: 6, buy: 60, desc: '신고 한 걸음 내디디면 땅이 접힌다. 자동 이동 중에 「축지」를 누르면 목적지 앞까지 단숨에 간다. 100m에 한 켤레씩 닳고, 아무리 멀어도 열다섯 켤레면 된다.' });
add('food_kimchi', { name: '김치', type: 'consum', icon: '🥬', use: { buff: { id: 'food', name: '김치', dur: 900, crit: 0.04, regen: 2 } }, value: 34, desc: '15분간 치명타 확률 4% 증가, 초당 체력 2 회복.' });
add('food_clam', { name: '조개탕', type: 'consum', icon: '🍲', use: { heal: 200, buff: { id: 'food', name: '조개탕', dur: 900, def: 0.1, regen: 7 } }, value: 60, desc: '15분간 방어력 10% 증가, 초당 체력 7 회복.' });
add('food_hobak', { name: '호박죽', type: 'consum', icon: '🎃', use: { heal: 160, buff: { id: 'food', name: '호박죽', dur: 900, mhp: 0.1, regen: 6 } }, value: 48, desc: '15분간 최대 체력 10% 증가, 초당 체력 6 회복.' });
add('food_bibim', { name: '비빔밥', type: 'consum', icon: '🍚', use: { heal: 120, buff: { id: 'food', name: '비빔밥', dur: 1200, atk: 0.09, crit: 0.03, def: 0.06 } }, value: 90, desc: '20분간 공격력 9%, 치명타 확률 3%, 방어력 6% 증가.' });
add('food_sansam', { name: '산삼 백숙', type: 'consum', icon: '🍲', use: { heal: 600, buff: { id: 'food', name: '산삼 백숙', dur: 1800, atk: 0.12, mhp: 0.15, regen: 8 } }, value: 260, desc: '30분간 공격력 12%, 최대 체력 15% 증가, 초당 체력 8 회복.' });
add('food_gomtang', { name: '곰탕', type: 'consum', icon: '🍲', use: { heal: 400, buff: { id: 'food', name: '곰탕', dur: 900, mhp: 0.12, regen: 10, warm: 1 } }, value: 110, buy: 420, desc: '15분간 최대 체력 12% 증가, 초당 체력 10 회복. 속이 든든해 몸이 어는 시간이 절반으로 준다.' });
add('food_tteokguk', { name: '떡국', type: 'consum', icon: '🥣', use: { heal: 300, buff: { id: 'food', name: '떡국', dur: 1200, atk: 0.12, crit: 0.03, warm: 1 } }, value: 180, desc: '20분간 공격력 12%, 치명타 확률 3% 증가. 몸이 어는 시간이 절반으로 준다.' });
add('food_susu', { name: '수수팥떡', type: 'consum', icon: '🍡', use: { heal: 200, buff: { id: 'food', name: '수수팥떡', dur: 1200, atk: 0.13, def: 0.08 } }, value: 200, desc: '20분간 공격력 13%, 방어력 8% 증가. 붉은 수수와 팥은 액운을 막아 준다고 한다.' });
add('food_daltteok', { name: '달떡', type: 'consum', icon: '🥮', use: { heal: 600, buff: { id: 'food', name: '달떡', dur: 1800, atk: 0.1, mhp: 0.15, crit: 0.03, regen: 10 } }, value: 300, desc: '30분간 공격력 10%, 최대 체력 15%, 치명타 확률 3% 증가, 초당 체력 10 회복. 보름달 모양으로 빚은 떡.' });
add('food_starcake', { name: '별꽃전', type: 'consum', icon: '🌼', use: { heal: 400, buff: { id: 'food', name: '별꽃전', dur: 1200, atk: 0.15, crit: 0.04 } }, value: 320, desc: '20분간 공격력 15%, 치명타 확률 4% 증가. 별꽃을 얹어 부친 전. 뒤집을 때마다 반짝 소리가 난다.' });
add('food_sujeonggwa', { name: '곶감 수정과', type: 'consum', icon: '🍵', use: { heal: 900, buff: { id: 'food', name: '곶감 수정과', dur: 1800, atk: 0.09, def: 0.05, mhp: 0.1, regen: 18 } }, value: 380, desc: '30분간 공격력 9%, 방어력 5%, 최대 체력 10% 증가, 초당 체력 18 회복. 범도 이것만은 못 이긴다.' });
add('food_gangjeong', { name: '볕씨 강정', type: 'consum', icon: '🍪', use: { heal: 700, buff: { id: 'food', name: '볕씨 강정', dur: 1800, atk: 0.12, crit: 0.03, mhp: 0.06 } }, value: 400, desc: '30분간 공격력 12%, 치명타 확률 3%, 최대 체력 6% 증가. 씹을 때마다 입안이 환해진다.' });
add('food_starstew', { name: '은하 잉어탕', type: 'consum', icon: '🍲', use: { heal: 1200, buff: { id: 'food', name: '은하 잉어탕', dur: 1800, atk: 0.11, def: 0.08, mhp: 0.18, regen: 24 } }, value: 480, desc: '30분간 공격력 11%, 방어력 8%, 최대 체력 18% 증가, 초당 체력 24 회복. 국물 속에 별이 둥둥 떠다닌다.' });
// 담근 것(brew.js): 술과 초는 음식과 따로 듣는다(buff id 'drink')
const drink = (id, name, icon, value, min, buff, desc) => add('dr_' + id, { name, type: 'consum', icon, use: { buff: { id: 'drink', name, dur: min * 60, ...buff } }, value, desc: `${desc} 음식과 함께 효과를 볼 수 있다.` });
drink('makgeolli', '막걸리', '🍶', 60, 40, { gold: 0.08, sta: 0.08 }, '40분간 엽전 획득 8%, 지구력 회복 8% 증가. 흥정할 때 한 잔 권해도 좋다.');
drink('insamju', '인삼주', '🍶', 150, 40, { mhp: 0.05, regen: 8 }, '40분간 최대 체력 5% 증가, 초당 체력 8 회복.');
drink('gamsik', '감식초', '🍶', 620, 45, { sta: 0.16, mpr: 0.16 }, '45분간 지구력과 내공 회복 16% 증가.');
drink('seolju', '설삼주', '🍶', 420, 45, { def: 0.06, luck: 0.06, warm: 1 }, '45분간 방어력 6%, 좋은 등급 확률 6% 증가. 추위를 타지 않는다.');
drink('byeolju', '별꽃주', '🍶', 640, 50, { xp: 0.06, luck: 0.06 }, '50분간 경험치 6%, 좋은 등급 확률 6% 증가.');
drink('sansamju', '백 년 산삼주', '🍶', 1500, 60, { atk: 0.04, mhp: 0.06, xp: 0.08 }, '한 시간 동안 공격력 4%, 최대 체력 6%, 경험치 8% 증가.');
add('honey', { name: '단물', type: 'consum', icon: '🍯', use: { honey: 1 }, value: 16, desc: '풀숲에 바르면 풀벌레 셋이 바로 모여든다. 귀한 벌레도 더 잘 꼬인다.' });
add('food_kimjang', { name: '김장 김치', type: 'consum', icon: '🥬', use: { buff: { id: 'food', name: '김장 김치', dur: 1800, crit: 0.05, regen: 5, atk: 0.04 } }, value: 58, desc: '30분간 치명타 확률 5%, 공격력 4% 증가, 초당 체력 5 회복. 제대로 익은 맛.' });
add('food_jjigae', { name: '된장찌개', type: 'consum', icon: '🍲', use: { heal: 300, buff: { id: 'food', name: '된장찌개', dur: 1800, def: 0.1, mhp: 0.08, regen: 6 } }, value: 96, desc: '30분간 방어력 10%, 최대 체력 8% 증가, 초당 체력 6 회복. 뚝배기째 보글거린다.' });
add('food_jorim', { name: '생선조림', type: 'consum', icon: '🍲', use: { heal: 300, buff: { id: 'food', name: '생선조림', dur: 1800, atk: 0.1, crit: 0.03 } }, value: 150, desc: '30분간 공격력 10%, 치명타 확률 3% 증가. 밥 한 그릇이 모자란다.' });
add('food_gujeol', { name: '구절판', type: 'consum', icon: '🍱', use: { heal: 900, buff: { id: 'food', name: '구절판', dur: 2400, atk: 0.12, def: 0.08, crit: 0.03, regen: 14 } }, value: 620, desc: '40분간 공격력 12%, 방어력 8%, 치명타 확률 3% 증가, 초당 체력 14 회복. 아홉 가지 빛깔을 한 입에 싼다.' });
add('food_sura', { name: '수라상', type: 'consum', icon: '🍱', use: { heal: 2000, buff: { id: 'food', name: '수라상', dur: 3600, atk: 0.14, def: 0.1, mhp: 0.12, crit: 0.03, regen: 20 } }, value: 1600, desc: '한 시간 동안 공격력 14%, 방어력 10%, 최대 체력 12%, 치명타 확률 3% 증가, 초당 체력 20 회복. 임금님 상에 오르는 열두 가지 반찬.' });
add('bait', { name: '떡밥', type: 'consum', icon: '🪱', noUse: true, value: 2, buy: 8, desc: '가지고 낚시하면 한 번에 하나씩 쓰이며 귀한 물고기가 더 잘 낚인다.' });

// ------------------------------------------------------------ 재료
add('ssuk', { name: '쑥', type: 'mat', icon: '🌿', value: 3, desc: '들판에서 흔히 나는 약초.' });
add('insam', { name: '인삼', type: 'mat', icon: '🫚', value: 14, desc: '숲 그늘에서 자라는 귀한 약초.' });
add('yeongji', { name: '영지', type: 'mat', icon: '🍄', value: 32, desc: '깊은 산에서만 나는 영험한 버섯.' });
add('clam', { name: '조개', type: 'mat', icon: '🐚', value: 12, desc: '깊은 물 밑에서 주운 조개. 수달로 둔갑해야 닿는다. 조개탕을 끓인다.' });
add('dok_purse', { name: '도깨비 돈주머니', type: 'consum', icon: '👝', use: { purse: 1 }, value: 60, desc: '짤랑짤랑 소리가 난다. 도깨비가 준 돈은 동이 트면 가랑잎이 된다던데, 열어 보기 전에는 모른다.' });
add('memilmuk', { name: '메밀묵', type: 'consum', icon: '🍮', use: { heal: 120, buff: { id: 'food', name: '메밀묵', dur: 1200, sta: 0.12, regen: 5, atk: 0.05 } }, value: 26, desc: '20분간 지구력이 빨리 차고, 체력이 조금씩 차며, 공격이 오른다. 도깨비가 사족을 못 쓰는 묵.' });
add('pearl', { name: '진주', type: 'mat', icon: '⚪', value: 260, desc: '조개가 품고 있던 달빛 같은 구슬. 비싸게 팔린다.' });
add('cabbage', { name: '배추', type: 'mat', icon: '🥬', value: 6, desc: '텃밭에서 거둔 속이 꽉 찬 배추.' });
add('pepper', { name: '고추', type: 'mat', icon: '🌶️', value: 8, desc: '햇볕에 붉게 익은 고추.' });
add('pumpkin', { name: '호박', type: 'mat', icon: '🎃', value: 18, desc: '담장 밑에서 누렇게 익은 호박.' });
add('kong', { name: '콩', type: 'mat', icon: '🫘', value: 9, desc: '텃밭에서 거둔 노란 콩. 삶아 찧으면 메주가 된다.' });
add('nuruk', { name: '누룩', type: 'mat', icon: '🟤', value: 8, buy: 45, desc: '술과 초를 익히는 씨앗 같은 것. 주모에게서 산다.' });
add('doenjang', { name: '된장', type: 'mat', icon: '🫙', value: 44, desc: '독에서 구수하게 익은 장. 찌개를 끓인다.' });
add('gochujang', { name: '고추장', type: 'mat', icon: '🫙', value: 62, desc: '볕을 받아 붉게 익은 장. 조림과 비빔에 쓴다.' });
add('chalheuk', { name: '찰흙', type: 'mat', icon: '🟫', value: 4, buy: 20, desc: '그릇을 빚는 차진 흙. 광맥을 캐다 보면 나오고, 옹기장이에게서도 산다.' });
// 풀벌레와 그릇, 연장(bugs.js · clay.js · lifeskill.js)
for (const [k, b] of Object.entries(BUGS)) add(bugItem(k), { name: b.name, type: 'mat', icon: '🦋', tags: ['bug'], value: b.value, desc: `${b.tip} (${BUG_LANDS[b.land]})` });
for (const [k, o] of Object.entries(POTS)) { add(potItem(k), { name: o.name, type: 'mat', icon: '🏺', tags: ['pot'], value: o.value, desc: o.desc }); add(potItem(k, 1), { name: `명품 ${o.name}`, type: 'mat', icon: '🏺', tags: ['pot'], value: Math.round(o.value * 2.4), desc: `${o.desc} 손꼽히는 솜씨로 빚었다. 진상할 만하다.` }); }
const TOOL_SAY = { herb: '약초를 캘 때', ore: '광맥을 캘 때', wood: '나무를 벨 때', bug: '풀벌레를 잡을 때' };
for (const [k, nm] of Object.entries(TOOL_KINDS)) for (let t = 1; t < TOOL_TIERS.length; t++) { const T = TOOL_TIERS[t]; add(toolId(k, t), { name: `${k === 'bug' ? T.net : T.pre} ${nm}`, type: 'mat', icon: '⛏️', stack: 1, value: [0, 120, 700, 3600][t], desc: `가방에 넣어 두면 ${TOOL_SAY[k]} 저절로 쓴다. ${k === 'bug' ? `날개를 접는 틈이 ${Math.round(T.cut * 100)}% 길어 보이고, ` : `시간이 ${Math.round(T.cut * 100)}% 줄고, `}덤이 ${Math.round(T.more * 100)}% 더 잘 나온다.` }); }
add('iron_ore', { name: '철광석', type: 'mat', icon: '🪨', value: 5, desc: '쇠를 뽑아낼 수 있는 돌.' });
add('copper_ore', { name: '구리 광석', type: 'mat', icon: '🟤', value: 12, desc: '붉은빛이 도는 광석.' });
add('jade', { name: '옥 원석', type: 'mat', icon: '💚', value: 38, desc: '맑은 초록빛 보석 원석.' });
add('pine_log', { name: '소나무 목재', type: 'mat', icon: '🪵', value: 4, desc: '단단한 소나무 목재.' });
add('bamboo', { name: '대나무', type: 'mat', icon: '🎋', value: 9, desc: '곧고 질긴 대나무.' });
add('sansam', { name: '산삼', type: 'mat', icon: '🫚', value: 150, desc: '심마니도 평생 몇 번 못 본다는 깊은 산의 삼. 약초를 잘 캐면 드물게 나온다.' });
add('clear_quartz', { name: '맑은 수정', type: 'mat', icon: '💎', value: 140, desc: '속까지 비치는 수정. 광맥을 잘 두드리면 드물게 나온다.' });
add('thunder_wood', { name: '벼락 맞은 나무', type: 'mat', icon: '🪵', value: 140, desc: '벼락을 맞고도 살아남은 나무의 속살. 귀한 연장을 만드는 데 쓴다. 나무를 잘 베면 드물게 나온다.' });
add('rod_ash', { name: '물푸레 낚싯대', type: 'mat', icon: '🎣', stack: 1, value: 160, desc: '가방에 넣어 두면 낚시할 때 저절로 쓴다. 줄이 덜 끊어지고 빨리 감긴다.' });
add('rod_thunder', { name: '벼락나무 낚싯대', type: 'mat', icon: '🎣', stack: 1, value: 700, desc: '가방에 넣어 두면 낚시할 때 저절로 쓴다. 큰 물고기의 몸부림도 버틴다.' });
add('rod_jade', { name: '옥마디 낚싯대', type: 'mat', icon: '🎣', stack: 1, value: 1800, desc: '가방에 넣어 두면 낚시할 때 저절로 쓴다. 전설의 물고기를 노리는 사람의 낚싯대.' });
add('iron_ingot', { name: '철괴', type: 'mat', icon: '⬛', value: 20, desc: '철광석을 녹여 만든 쇳덩이.' });
add('copper_ingot', { name: '구리괴', type: 'mat', icon: '🟧', value: 44, desc: '구리 광석을 녹여 만든 덩이.' });
add('club_shard', { name: '방망이 조각', type: 'mat', icon: '🦴', value: 3, desc: '새끼 도깨비가 들고 다니던 방망이 조각.' });
add('boar_hide', { name: '멧돼지 가죽', type: 'mat', icon: '🟫', value: 8, desc: '질긴 멧돼지 가죽.' });
add('wolf_fang', { name: '늑대 송곳니', type: 'mat', icon: '🦷', value: 13, desc: '날카로운 늑대의 송곳니.' });
add('dokkaebi_horn', { name: '도깨비 뿔', type: 'mat', icon: '📯', value: 20, desc: '도깨비의 기운이 서린 뿔.' });
add('cursed_wood', { name: '저주받은 나뭇조각', type: 'mat', icon: '🪓', value: 26, desc: '장승귀에게서 떨어진 검은 나뭇조각.' });
add('fox_orb', { name: '여우 구슬', type: 'mat', icon: '🔮', value: 40, desc: '불여우가 품고 있던 푸른 구슬.' });
add('imugi_scale', { name: '이무기 비늘', type: 'mat', icon: '🐉', value: 48, desc: '용이 되지 못한 이무기의 비늘.' });
add('statue_core', { name: '석상의 핵', type: 'mat', icon: '🗿', value: 58, desc: '석상 병사를 움직이던 돌심장.' });
add('shadow_fur', { name: '먹범의 털', type: 'mat', icon: '🖤', value: 70, desc: '먹물처럼 검은 범의 털.' });
add('yacha_horn', { name: '야차의 뿔', type: 'mat', icon: '📯', value: 90, desc: '저승 어귀를 지키는 야차의 검붉은 뿔.' });
add('shade_cloth', { name: '그슨대의 그림자', type: 'mat', icon: '🌑', value: 105, desc: '손에 쥐어도 잡히지 않는 어둠 한 자락.' });
add('ember', { name: '불개의 불씨', type: 'mat', icon: '🔥', value: 120, desc: '해를 물려던 불개가 품은 꺼지지 않는 불씨.' });
add('straw_doll', { name: '짚 인형', type: 'mat', icon: '🪆', value: 112, desc: '허재비의 가슴에 들어 있던 작은 짚 인형. 가끔 고개를 돌린다.' });
add('gale_feather', { name: '회오리 깃', type: 'mat', icon: '🪶', value: 118, desc: '손바닥에 올리면 작은 바람이 맴도는 깃털.' });
add('sea_lantern', { name: '물에 잠긴 등', type: 'mat', icon: '🏮', value: 124, desc: '가라앉은 배에서 나온 등. 물속에서도 푸른 불이 꺼지지 않는다.' });
add('isle_moss', { name: '섬거북의 이끼', type: 'mat', icon: '🌿', value: 900, desc: '산을 진 거북의 등에서 떼어 낸 이끼. 손바닥에 올려 두면 작은 꽃이 핀다.' });
add('tower_stone', { name: '이끼 낀 탑돌', type: 'mat', icon: '🪨', value: 130, desc: '탑게가 지고 다니던 돌탑의 한 조각.' });
add('gang_scale', { name: '강철이의 비늘', type: 'mat', icon: '🐉', value: 1500, desc: '지나간 자리마다 풀이 마른다는 강철이의 비늘.' });
add('tiger_claw', { name: '흑호의 발톱', type: 'mat', icon: '🐅', value: 800, desc: '호랑이언덕의 주인, 흑호의 발톱.' });

// 흰뫼에서 나는 것
add('seolsam', { name: '설삼', type: 'mat', icon: '🫚', value: 60, desc: '눈 속에서 백 년을 묵은 삼. 뿌리가 얼음처럼 맑다.' });
add('ice_crystal', { name: '얼음 수정', type: 'mat', icon: '💎', value: 72, desc: '한여름에도 녹지 않는 푸른 수정.' });
add('birch_log', { name: '자작나무 목재', type: 'mat', icon: '🪵', value: 22, desc: '껍질이 종이처럼 희고 결이 고운 목재.' });
add('snow_orb', { name: '녹지 않는 눈덩이', type: 'mat', icon: '⚪', value: 135, desc: '손에 쥐어도 녹지 않는 단단한 눈덩이.' });
add('pot_piece', { name: '금 간 항아리 조각', type: 'mat', icon: '🏺', value: 24, desc: '소라게가 집 삼아 쓰던 항아리의 조각. 잘 맞추면 옛 장 냄새가 난다.' });
add('frost_fang', { name: '서리 송곳니', type: 'mat', icon: '🦷', value: 150, desc: '닿는 것마다 서리가 앉는 늑대의 송곳니.' });
add('ghost_tear', { name: '창귀의 눈물', type: 'mat', icon: '💧', value: 165, desc: '범에게 홀린 넋이 흘린 차디찬 눈물.' });
add('toad_oil', { name: '두꺼비 기름', type: 'mat', icon: '🏺', value: 175, desc: '언제나 따끈한 기름. 언 손발에 바르면 금세 녹는다.' });
add('ice_antler', { name: '얼음 뿔', type: 'mat', icon: '🦌', value: 190, desc: '속이 비치는 사슴의 얼음 뿔.' });
add('walrus_tusk', { name: '바다코끼리 엄니', type: 'mat', icon: '🦷', value: 178, desc: '얼음을 찍고 오르던 묵직한 엄니.' });
add('ram_horn', { name: '굽은 산양 뿔', type: 'mat', icon: '🐏', value: 192, desc: '한 바퀴 돌아 감긴 뿔. 불면 벼랑 끝까지 소리가 간다.' });
add('winter_iron', { name: '언 쇳조각', type: 'mat', icon: '🔩', value: 205, desc: '겨울 병졸의 갑옷에서 떨어진 차가운 쇳조각.' });
add('jangsan_fur', { name: '장산범의 흰 털', type: 'mat', icon: '🤍', value: 2200, desc: '귀에 대면 누군가의 목소리가 들리는 희고 긴 털.' });
add('dream_iron', { name: '꿈쇠', type: 'mat', icon: '🌙', value: 1, bound: true, desc: '악몽이 물러간 자리에 맺히는 말랑한 쇠. 아기 불가살이 쇠동이가 제일 좋아한다. 팔거나 남에게 넘길 수 없다.' });
add('jine_shell', { name: '지네 껍데기', type: 'mat', icon: '🛡️', value: 60, desc: '천 마디 지네의 등에서 떨어진 윤기 나는 껍데기. 침선장이 두꺼비 모자와 지네 등딱지를 지을 때 쓴다.' });
add('geumjul', { name: '금줄', type: 'mat', icon: '🪢', value: 300, buy: 24000, desc: '붉은 고추와 숯을 끼워 왼쪽으로 꼰 새끼줄. 모루에 두르면 깨움에 실패해도 장비가 물러나지 않는다. 텃밭의 볏짚으로 꼬거나 별쇠 대장간에서 산다.' });
add('jip', { name: '볏짚', type: 'mat', icon: '🌾', value: 6, desc: '벼를 털고 남은 짚. 새끼를 꼬고 메주를 매단다.' });
add('ssal', { name: '햅쌀', type: 'mat', icon: '🍚', value: 14, desc: '갓 찧어 윤이 도는 쌀. 밥도 되고 떡도 되고 술도 된다.' });
add('star_iron', { name: '별쇠', type: 'mat', icon: '⭐', value: 1, bound: true, desc: '떨어진 별이 식으며 맺힌 쇠. 별빛 장비를 +10 너머로 강화하고, 영웅 등급의 별빛 장비를 전설로 깨우고, 전설 보물을 마지막까지 키우는 데 쓴다. 악몽 던전과 큰 지네, 끝없는 시련에서 얻는다. 팔거나 남에게 넘길 수 없다.' });
add('winter_seal', { name: '동장군의 투구 조각', type: 'mat', icon: '❄️', value: 3200, desc: '봄볕을 받아도 녹지 않던 투구의 조각.' });

// 해거름에서 나는 것
add('susu', { name: '붉은 수수', type: 'mat', icon: '🌾', value: 74, desc: '줄기까지 붉은 수수. 옛날 옛적 하늘에서 떨어진 것의 피가 스몄다고 한다.' });
add('glow_shoe', { name: '야광 짚신', type: 'mat', icon: '🥿', value: 215, desc: '야광귀가 훔쳐 모은 신 한 짝. 어두운 데 두면 달빛처럼 빛난다.' });
add('moon_rice', { name: '달방아 떡쌀', type: 'mat', icon: '🍚', value: 225, desc: '달토끼가 찧던 하얀 떡쌀. 한 줌만 쥐어도 손바닥이 환하다.' });
add('rotten_rope', { name: '썩은 동아줄', type: 'mat', icon: '🪢', value: 225, desc: '겉만 멀쩡한 줄. 손에 힘을 주면 속부터 바스러진다.' });
add('blood_susu', { name: '핏빛 수숫대', type: 'mat', icon: '🌾', value: 240, desc: '흉내범이 지팡이 삼아 짚고 다니던 검붉은 수숫대.' });
add('white_gam', { name: '분 핀 곶감', type: 'mat', icon: '🟠', value: 212, desc: '너구리가 꿰어 들고 다니던 곶감. 하얗게 분이 피어 달다. 범도 무서워한다는 바로 그것이다.' });
add('fly_wing', { name: '붉은 잠자리 날개', type: 'mat', icon: '🪽', value: 218, desc: '노을이 비치는 얇은 날개. 햇빛에 비추면 땅에 붉은 무늬가 어린다.' });
add('sun_seed', { name: '볕 먹은 씨', type: 'mat', icon: '🌻', value: 236, desc: '백 년치 햇볕을 먹고 자란 해바라기 씨. 까면 안에서 빛이 샌다.' });
add('shade_rag', { name: '그림자 한 자락', type: 'mat', icon: '🌘', value: 242, desc: '돌에서 떨어져 나온 그림자. 불빛에 대면 슬그머니 길어진다.' });
add('ember_down', { name: '불티 솜털', type: 'mat', icon: '🪶', value: 205, desc: '아직 따끈한 노란 솜털. 입으로 불면 불티가 날린다.' });
add('gold_plume', { name: '금닭의 꼬리깃', type: 'mat', icon: '🪶', value: 3800, desc: '첫새벽 빛이 그대로 남은 긴 꼬리깃. 베개맡에 두면 제때 눈이 떠진다.' });
add('sky_rope', { name: '성한 동아줄', type: 'mat', icon: '🪢', value: 3600, desc: '하늘에서 내려온 동아줄 한 가닥. 아무리 당겨도 끊어지지 않는다.' });
// 미리내에서 나는 것
add('star_jade', { name: '별옥', type: 'mat', icon: '💠', value: 96, desc: '안에서 별 하나가 천천히 도는 옥. 깜깜할수록 밝다.' });
add('star_flower', { name: '별꽃', type: 'mat', icon: '🌼', value: 92, desc: '별이 떨어진 자리에 돋는 꽃. 따도 사흘은 반짝인다.' });
add('silver_log', { name: '은사시나무 목재', type: 'mat', icon: '🪵', value: 88, desc: '잎이 달빛을 받으면 은빛으로 뒤집히는 나무의 목재.' });
add('star_shard', { name: '별 조각', type: 'mat', icon: '✨', value: 262, desc: '별똥이가 품고 있던 따끈한 조각. 귀에 대면 아주 먼 데서 나는 소리가 들린다.' });
add('star_horn', { name: '별빛 뿔', type: 'mat', icon: '🌟', value: 275, desc: '별자리 소의 뿔. 반으로 갈라 보면 속이 밤하늘이다.' });
add('jelly_bell', { name: '해파리 갓', type: 'mat', icon: '🪼', value: 280, desc: '말랑말랑하고 투명한 갓. 머리에 쓰면 찌릿하다.' });
add('old_slab', { name: '고인돌 조각', type: 'mat', icon: '🪨', value: 300, desc: '별자리가 새겨진 돌 조각. 새긴 이의 이름은 닳아 없어졌다.' });
add('silver_silk', { name: '은실', type: 'mat', icon: '🧵', value: 300, desc: '직녀의 베틀에서 풀려나간 실. 거미가 저 혼자 다 감아 갔다.' });
add('crow_plume', { name: '까막 깃', type: 'mat', icon: '🪶', value: 310, desc: '먹물이 뚝뚝 듣는 검은 깃. 씻으면 까치 깃처럼 흰 줄이 나온다.' });
add('murk_lump', { name: '어둠 덩이', type: 'mat', icon: '🌑', value: 335, desc: '쳐다보면 무거워지고 안 보면 가벼워진다. 가방에 넣어 두면 잊기 좋다.' });
add('lamp_wick', { name: '초롱 심지', type: 'mat', icon: '🕯️', value: 335, desc: '외눈 초롱의 심지. 불을 붙이면 눈을 끔벅인다.' });
add('whale_bone', { name: '별고래 뼛조각', type: 'mat', icon: '🦴', value: 272, desc: '귀에 대면 아주 낮은 노래가 들리는 뼈. 밤바다처럼 서늘하다.' });
add('ghost_bell', { name: '벙어리 방울', type: 'mat', icon: '🔔', value: 305, desc: '흔들어도 소리가 나지 않는다. 대신 멀리 있는 종이 대답한다.' });
add('glass_quill', { name: '별유리 가시', type: 'mat', icon: '🔹', value: 325, desc: '별빛에 녹은 모래가 굳은 가시. 끝에 작은 무지개가 맺힌다.' });
add('sun_plume', { name: '해의 깃', type: 'mat', icon: '🪶', value: 5200, desc: '삼족오의 가슴에 남아 있던 마지막 해 한 가닥. 손이 델 만큼 따뜻하다.' });
add('night_heart', { name: '밤의 심장', type: 'mat', icon: '🌑', value: 6400, desc: '어둑시니가 품고 있던 것. 들여다보면 삼켜진 별들이 아직 빛난다.' });

// 장비를 분해하면 나오고, 재련에 쓴다
add('essence', { name: '기운 조각', type: 'mat', icon: '✨', stack: 999, value: 2, desc: '장비를 분해하면 나오는 기운. 대장장이에게 가져가면 장비의 옵션을 다시 뽑을 수 있다.' });

// 강화석
add('stone_w', { name: '무기 영석', type: 'stone', icon: '🔷', value: 30, buy: 240, desc: '무기를 강화할 때 쓰는 영험한 돌.' });
add('stone_a', { name: '방어구 영석', type: 'stone', icon: '🔶', value: 24, buy: 190, desc: '방어구와 노리개를 강화할 때 쓰는 돌.' });

// ------------------------------------------------------------ 꾸미기 장비 (겉모습만 바뀐다)
// look: 모델이 쓰는 모양 이름, r: 귀한 정도(테두리 빛깔), from: 얻는 곳
const C = (slot, look, name, r, value, buy, from, desc, cls) =>
  add(`c_${slot}_${look}`, { name, type: 'costume', slot, look, r, stack: 1, value, ...(buy ? { buy } : null), ...(cls ? { cls } : null), from, desc });
C('head', 'gat', '옥로갓', 1, 300, 2400, '범골 침선장', '꼭대기에 옥 장식을 얹은 검은 갓. 호박 구슬 갓끈이 길게 늘어진다.');
C('head', 'paeraengi', '패랭이', 1, 400, 0, '암행어사 공적 3', '댓개비로 엮어 솜뭉치를 단 갓. 어디서나 볼 수 있어서 아무도 눈여겨보지 않는다.');
C('head', 'satgat', '삿갓', 0, 90, 700, '해오름 침선장', '갈대를 엮어 만든 큼직한 삿갓. 얼굴에 그늘이 진다.');
C('head', 'samo', '날개 사모', 1, 400, 3200, '구름재 침선장', '벼슬아치가 쓰던 검은 사모. 양옆으로 날개가 뻗었다.');
C('head', 'ayam', '솜털 아얌', 1, 380, 3000, '범골 침선장', '이마를 따뜻하게 덮는 겨울 쓰개. 뒤로 붉은 드림이 늘어진다.');
C('head', 'hwagwan', '들꽃 화관', 1, 250, 0, '침선장에게 맡겨 짓기', '들꽃을 엮어 만든 화관. 향이 오래간다.');
C('head', 'hogeon', '호랑이 모자', 2, 600, 0, '침선장에게 맡겨 짓기', '귀와 수염을 단 호랑이 모자. 액운을 쫓는다고 한다.');
C('head', 'fox', '여우 귀', 2, 1200, 0, '구미호가 가끔 떨어뜨림', '쫑긋한 여우 귀. 정말 여우였던 것은 아니겠지?');
C('head', 'horn', '도깨비 뿔 머리띠', 2, 900, 0, '두억시니가 가끔 떨어뜨림', '쓰면 장난이 치고 싶어진다는 뿔 달린 머리띠.');
C('head', 'crown', '나뭇가지 금관', 4, 5000, 0, '업적 「소문난 멋쟁이」', '나뭇가지 모양 세움 장식에 곱은옥을 매단 금관.');
C('face', 'patch', '안대', 0, 80, 600, '해오름 침선장', '한쪽 눈을 가린 가죽 안대. 사연 있어 보인다.');
C('face', 'mask', '먹빛 복면', 0, 100, 800, '구름재 침선장', '코와 입을 가리는 검은 천. 뒤로 묶은 끈이 나부낀다.');
C('face', 'hahoe', '하회탈', 1, 350, 2600, '범골 침선장', '껄껄 웃는 얼굴을 깎은 나무 탈.');
C('face', 'fox', '여우 가면', 2, 700, 0, '보물 궤짝', '붉은 눈매를 그려 넣은 하얀 여우 가면.');
C('face', 'dokkaebi', '도깨비 탈', 2, 650, 0, '침선장에게 맡겨 짓기', '부릅뜬 눈에 엄니가 솟은 붉은 탈.');
C('body', 'dopo', '옥빛 도포', 1, 700, 5200, '범골 침선장', '소매가 넓고 자락이 긴 옥빛 도포.');
C('body', 'cheollik', '무관 철릭', 1, 850, 6500, '해오름 침선장', '허리 아래로 주름을 잡은 붉은 무관 옷.');
C('body', 'night', '야행복', 1, 800, 6000, '구름재 침선장', '달 없는 밤에 입는 몸에 붙는 검은 옷.');
C('body', 'eosa', '어사 도포', 3, 5200, 0, '암행어사 공적 20', '일부러 해지게 지은 도포. 여기저기 기웠지만 안감은 비단이고, 허리춤에 마패 주머니가 숨어 있다.');
C('body', 'maehwa', '매화 두루마기', 2, 1000, 0, '침선장에게 맡겨 짓기', '연분홍 바탕에 매화를 수놓은 두루마기.');
C('body', 'snow', '설산 갖옷', 2, 1300, 0, '침선장에게 맡겨 짓기', '흰 털을 두른 두툼한 겨울옷.');
C('body', 'saekdong', '색동옷', 2, 900, 0, '업적 「옷이 날개」', '소매에 다섯 빛깔 색동을 이어 붙인 옷.');
C('body', 'yongpo', '붉은 용포', 4, 6000, 0, '강철이가 가끔 떨어뜨림', '가슴과 어깨에 금실로 용을 수놓은 붉은 옷.');
C('back', 'pack', '봇짐', 0, 120, 900, '구름재 침선장', '먼 길 떠나는 사람의 푸른 봇짐과 돗자리.');
C('back', 'cape', '붉은 망토', 1, 500, 3800, '범골 침선장', '바람에 멋지게 날리는 붉은 망토.');
C('back', 'kite', '방패연', 1, 450, 3400, '해오름 침선장', '태극을 그린 커다란 방패연. 꼬리가 나부낀다.');
C('back', 'flag', '영기 한 쌍', 2, 700, 0, '보물 궤짝', '등에 꽂는 장수의 깃발 한 쌍.');
C('back', 'tiger', '호피 망토', 3, 3000, 0, '흑호가 가끔 떨어뜨림', '줄무늬가 선명한 호랑이 가죽 망토.');
C('back', 'wings', '청나비 날개', 4, 5000, 0, '업적 「나비를 따라」', '은은하게 빛나는 푸른 나비 날개. 날 수는 없다.');
C('back', 'soedong', '쇠동이 포대기', 3, 5000, 0, '업적 「포대기를 두르고」', '쇠동이를 등에 업는 누비 포대기. 잠든 쇠동이가 가끔 코를 곤다.');
C('back', 'wisp', '혼불 한 쌍', 3, 3000, 0, '업적 「열두 나그네」', '어깨 곁을 떠다니는 작은 불 둘. 길을 잃으면 앞장선다고 한다.');
C('feet', 'jipsin', '짚신', 0, 30, 250, '해오름 침선장', '볏짚을 꼬아 만든 신. 흰 버선과 함께 신는다.');
C('feet', 'kkotsin', '꽃신', 1, 260, 1900, '범골 침선장', '코끝에 꽃을 수놓은 비단신.');
C('feet', 'mokhwa', '목화', 1, 300, 2300, '구름재 침선장', '관복에 갖춰 신는 목이 긴 검은 신.');
C('acc', 'mapae', '마패', 2, 1200, 0, '암행어사 공적 9', '말 세 마리를 새긴 둥근 구리패. 품에서 꺼내는 순간 온 고을이 조용해진다.');
C('feet', 'cloud', '구름신', 3, 1500, 0, '보물 궤짝', '발치에 작은 구름이 감도는 신.');
C('back', 'jige', '지게', 3, 5200, 0, '어느 마을에서든 한식구가 되기', '마을 사람들이 돌아가며 깎아 준 지게. 장작과 옹기와 떡 보따리를 졌는데 이상하게 가볍다.');
C('acc', 'pouch', '복주머니', 0, 130, 950, '범골 침선장', '복을 담는다는 붉은 비단 주머니.');
C('acc', 'gourd', '호리병', 0, 130, 950, '구름재 침선장', '허리춤에 찬 조롱박. 안에는 무엇이 들었을까.');
C('acc', 'bell', '은방울', 1, 200, 1400, '해오름 침선장', '작은 은방울 세 개를 단 끈.');
C('acc', 'coins', '엽전 꾸러미', 1, 250, 0, '침선장에게 맡겨 짓기', '붉은 끈에 줄줄이 꿴 커다란 엽전.');
C('head', 'eosahwa', '어사화 복두', 3, 3000, 0, '비무 대회의 비무패', '종이꽃을 길게 꽂은 급제자의 관. 걸을 때마다 꽃가지가 흔들린다.');
C('body', 'aengsam', '연둣빛 앵삼', 3, 4000, 0, '비무 대회의 비무패', '급제한 사람이 잔칫날 입는 연둣빛 예복. 넓은 소매 끝에 검은 단을 둘렀다.');
C('back', 'ilsan', '홍일산', 4, 6000, 0, '비무 대회의 비무패(복시부터)', '이름난 이의 행차를 따르는 붉은 해가리개. 수술이 바람에 나부낀다.');
C('weapon', 'plum', '매화 검', 2, 1200, 9000, '범골 침선장', '칼날을 따라 매화가 핀 검. 검객의 무기 겉모습을 바꾼다.', 'swordsman');
C('weapon', 'phoenix', '봉황 활', 2, 1200, 9000, '해오름 침선장', '봉황의 날개를 닮은 활. 궁사의 무기 겉모습을 바꾼다.', 'archer');
C('weapon', 'lantern', '청사초롱 지팡이', 2, 1200, 9000, '범골 침선장', '끝에 등불을 매단 지팡이. 도사의 무기 겉모습을 바꾼다.', 'mage');
C('weapon', 'fan', '쌍부채', 2, 1200, 9000, '구름재 침선장', '양손에 펼쳐 든 부채. 자객의 무기 겉모습을 바꾼다.', 'assassin');
C('weapon', 'lotus', '연꽃 방울', 2, 1200, 9000, '해오름 침선장', '연꽃 봉오리 속에 방울을 숨긴 신방울과, 연잎을 펼친 부채. 무당의 무기 겉모습을 바꾼다.', 'mudang');
C('head', 'nambawi', '남바위', 1, 900, 6400, '흰여울 침선장', '귀까지 덮는 털 달린 겨울 모자.');
C('body', 'baeja', '털배자', 2, 1400, 10500, '흰여울 침선장', '흰 털을 두른 겨울 배자.');
C('feet', 'seolpi', '설피', 1, 700, 5200, '흰여울 침선장', '눈밭에 발이 빠지지 않게 덧신는 둥근 신.');
C('head', 'bomnal', '봄날 화관', 3, 3000, 0, '흰뫼 이야기를 끝까지 마치기', '봄을 되찾은 마을에서 엮어 준 매화와 진달래 화관.');
C('back', 'isle', '작은 섬', 3, 6000, 0, '바람벌 이야기의 마지막', '섬거북이 고마움의 뜻으로 등에서 떼어 준 작은 섬. 소나무 한 그루가 자라고, 가끔 새가 앉는다.');
C('back', 'reed', '바람 도롱이', 1, 900, 0, '바람벌 이야기 · 침선장에게 맡겨 짓기', '억새를 엮어 만든 도롱이. 걸을 때마다 이삭이 사르르 흔들린다.');
C('head', 'crow', '까치 삿갓', 2, 1100, 0, '침선장에게 맡겨 짓기', '까치 한 마리가 눌러앉은 삿갓. 쫓아도 돌아온다.');
C('back', 'jangsan', '장산범 털가죽', 3, 5000, 0, '장산범이 가끔 떨어뜨림', '희고 긴 털이 바람에 나부끼는 가죽 망토.');
C('head', 'dongjang', '동장군의 투구', 4, 9000, 0, '동장군이 가끔 떨어뜨림', '고드름이 왕관처럼 돋은 투구.');
C('head', 'tteok', '떡함지', 2, 1200, 0, '침선장에게 맡겨 짓기', '머리에 인 떡함지. 뛰어도 떡이 쏟아지지 않는다. 하나 달라는 이가 있으면 범인지 잘 볼 것.');
C('head', 'beomsu', '범의 머릿수건', 3, 4200, 0, '끝없는 고개 열째를 처음 넘기', '범이 엄마인 척 쓰던 흰 수건. 묶어도 귀 두 짝이 자꾸 삐져나온다.');
C('back', 'cub', '업둥이 새끼 범', 4, 9000, 0, '끝없는 고개 스무째를 처음 넘기', '떡 냄새를 따라 등에 매달린 새끼 범. 내려놓아도 어느새 다시 업혀 있다.');
C('head', 'toad', '두꺼비 모자', 3, 3200, 0, '지네 껍데기로 맡겨 짓기', '은혜를 갚은 두꺼비를 본뜬 모자. 머리 위에서 눈을 끔벅이는 것 같다.');
C('back', 'jine', '지네 등딱지', 4, 7800, 0, '지네 껍데기로 맡겨 짓기', '천 마디 지네의 껍데기 석 장을 이어 등에 졌다. 양옆의 다리가 걸음에 맞춰 흔들린다.');
C('back', 'gwi', '등에 진 귀문', 4, 9000, 0, '귀문 스물다섯째 단을 처음 닫기', '닫은 문을 떼어 등에 졌다. 문틈에서는 아직도 보랏빛이 소용돌이친다.');
C('feet', 'yagwang', '야광신', 3, 2600, 0, '침선장에게 맡겨 짓기', '달빛을 머금은 짚신. 어두울수록 발걸음이 환하다.');
C('body', 'haedal', '해달 두루마기', 4, 9000, 0, '해거름 이야기의 마지막', '왼쪽에는 해를, 오른쪽에는 달을 수놓은 두루마기. 오누이가 하늘에서 지어 보냈다.');
C('head', 'leaf', '호박잎 모자', 1, 1600, 0, '병풍 도장 셋', '그림 속 호박잎을 그대로 쓰고 나왔다. 가끔 무당벌레가 돌아다닌다.');
C('back', 'brush', '큰 붓', 2, 2600, 0, '병풍 이야기의 마지막', '먹구름 영감이 젊어서 쓰던 사람 키만 한 붓. 붓끝에서 먹이 마르지 않는다.');
C('body', 'ink', '먹물 도포', 4, 9000, 0, '병풍 도장 아홉', '흰 도포에 먹으로 산수를 그렸다. 걸으면 소매의 산봉우리 사이로 안개가 흐른다.');
C('head', 'gamtu', '도깨비 감투', 2, 2200, 0, '도깨비 장 세 번 거래', '쓰면 모습이 사라진다는 감투. 이건 견본이라 조금만 사라진다.');
C('back', 'club', '도깨비 방망이', 3, 5200, 0, '도깨비 장 셋째 단 물건', '금 나와라 뚝딱! 하고 두드리면 등이 아프다.');
C('back', 'dokbul', '도깨비불 세 알', 4, 8000, 0, '도깨비 장 열다섯 번 거래', '푸른 불 세 알이 등 뒤에서 숨바꼭질을 한다. 만져도 뜨겁지 않다.');
C('back', 'haedal', '작은 해와 달', 4, 9000, 0, '첫 범이 가끔 떨어뜨림', '등 뒤를 따라 천천히 도는 주먹만 한 해와 달.');
C('body', 'miri', '은하 두루마기', 4, 12000, 0, '미리내 이야기의 마지막', '직녀가 짜 준 밤하늘 한 벌. 걸을 때마다 옷자락에서 은하가 흐른다.');
C('head', 'bukdu', '북두 관', 4, 12000, 0, '어둑시니가 가끔 떨어뜨림', '일곱 별이 머리 위에서 제자리를 지키며 돈다. 길을 잃지 않는다.');
C('back', 'samjogo', '삼족오 날개', 4, 12000, 0, '눈먼 삼족오가 가끔 떨어뜨림', '깃 끝마다 꺼지지 않는 해가 묻어 있는 검은 날개.');
C('feet', 'star', '별똥 신', 3, 3400, 0, '침선장에게 맡겨 짓기', '뛰면 발뒤꿈치에서 별똥이 튄다. 소원은 신은 사람 것만 들어준다.');
C('head', 'hangari', '항아리 모자', 1, 900, 0, '침선장에게 맡겨 짓기', '소라게가 버리고 간 항아리를 거꾸로 썼다. 말을 하면 목소리가 울린다.');
C('head', 'yang', '산양뿔 띠', 2, 2400, 0, '침선장에게 맡겨 짓기', '한 바퀴 돌아 감긴 뿔 한 쌍. 문을 지날 때는 옆으로 걷자.');
C('head', 'dak', '금닭의 볏관', 4, 10000, 0, '새벽을 잃은 금닭이 가끔 떨어뜨림', '불꽃 같은 볏과 꼬리깃을 세운 관. 새벽마다 혼자 꼿꼿이 선다.');
C('head', 'haebaragi', '해바라기 갓', 2, 2800, 0, '침선장에게 맡겨 짓기', '커다란 해바라기를 통째로 썼다. 가만히 서 있으면 저절로 해 쪽으로 돈다.');
C('back', 'ibul', '해님 이불', 4, 9000, 0, '수숫골 임무 ‘해에게 이불을’', '백 년 만에 단잠을 자는 해가 조각이불을 두르고 업혔다. 등이 따끈하다.');
C('head', 'kkokkal', '방울 고깔', 3, 5200, 0, '침선장에게 맡겨 짓기', '흰 고깔 끝에 놋방울을 달았다. 방울 귀신들이 부러워서 쳐다본다.');
C('feet', 'yuri', '유리 꽃신', 3, 5600, 0, '침선장에게 맡겨 짓기', '유리 가시를 갈아 빚은 맑은 꽃신. 벗어 두면 누가 임자를 찾아 나설지도 모른다.');
// 절기 잔치(festival.js)에서만 바꿀 수 있는 것
const FROM = { hae: '새해 해맞이 잔치', seol: '설날 잔치', boreum: '정월 대보름 잔치', dano: '단오 잔치', hangawi: '한가위 잔치' };
C('head', 'haedoji', '해돋이 관', 3, 4000, 0, FROM.hae, '첫 해가 이마 위로 반쯤 떠오른 관. 햇살이 천천히 숨을 쉰다.');
C('body', 'haedoji', '해맞이 두루마기', 3, 5000, 0, FROM.hae, '자락은 바다, 어깨는 새벽 하늘. 가슴께에 수평선이 지난다.');
C('back', 'jong', '꼬마 범종', 3, 4500, 0, FROM.hae, '등에 진 작은 종. 뛰면 뎅, 넘어지면 데엥.');
C('head', 'bokgeon', '복건', 3, 3600, 0, FROM.seol, '금박 띠를 두른 검은 복건. 세배 값이 두 배는 더 나올 얼굴이 된다.');
C('body', 'seolbim', '설빔', 3, 5000, 0, FROM.seol, '해 뜨기 전에 머리맡에 놓여 있던 새 옷. 소매마다 색동이 다르다.');
C('back', 'jori', '복조리', 3, 4500, 0, FROM.seol, '한 해 복을 건지는 조리 한 쌍. 붉은 실타래가 달렸다.');
C('head', 'dalto', '달토끼 귀', 3, 4000, 0, FROM.boreum, '한쪽이 살짝 꺾인 흰 귀. 절구 소리가 들리면 쫑긋한다.');
C('body', 'boreum', '보름밤 저고리', 3, 5000, 0, FROM.boreum, '남빛 밤하늘에 보름달 하나를 등에 수놓았다.');
C('back', 'daldeung', '보름달 등', 4, 6000, 0, FROM.boreum, '장대 끝에 매단 둥근 달. 구름이 천천히 앞을 지난다.');
C('head', 'changpo', '창포꽃 비녀', 3, 4000, 0, FROM.dano, '창포 뿌리를 깎은 비녀에 보랏빛 꽃을 꽂았다.');
C('body', 'mosi', '모시옷', 3, 5000, 0, FROM.dano, '바람이 그대로 지나가는 하늘빛 모시옷. 자락에 물결이 비친다.');
C('back', 'danoseon', '단오 부채', 3, 4500, 0, FROM.dano, '임금이 신하에게 내렸다는 커다란 부채. 등에 지고도 시원하다.');
C('head', 'gamttae', '감 가지 띠', 3, 4000, 0, FROM.hangawi, '홍시 세 알이 달린 가지를 이마에 둘렀다. 까치가 노린다.');
C('body', 'hangabim', '한가위빔', 3, 5000, 0, FROM.hangawi, '벼 이삭을 금실로 수놓은 가을 새 옷.');
C('back', 'oktokki', '옥토끼', 4, 6000, 0, FROM.hangawi, '달에서 내려온 토끼가 절구를 안고 업혔다. 심심하면 방아를 찧는다.');
C('back', 'munpa', '문파 큰기', 3, 4000, 0, '문파 마을 공로', '우리 문파의 문장을 그린 큰 기를 등에 졌다. 문장을 바꾸면 기의 그림도 함께 바뀐다.');
C('head', 'munpa', '야경꾼 머리띠', 2, 2400, 0, '문파 마을 공로', '밤을 새워 마을을 지키는 사람들이 이마에 질끈 두르는 띠. 이마 한가운데 작은 등이 달려 있다.');
export const COSTUMES = Object.values(ITEMS).filter((i) => i.type === 'costume').map((i) => i.id);
// 보물 궤짝에서 드물게 나오는 것
export const CHEST_COSTUMES = { p: 0.07, ids: ['c_face_fox', 'c_back_flag', 'c_feet_cloud'] };

// ------------------------------------------------------------ 물고기
const fish = (id, name, value, tags, desc) => add(id, { name, type: 'fish', icon: tags.includes('seafish') ? '🐟' : '🐠', value, tags, desc });
fish('crucian', '붕어', 8, ['fish'], '어디서나 잘 낚이는 민물고기.');
fish('carp', '잉어', 16, ['fish'], '힘이 좋은 민물고기.');
fish('catfish', '메기', 26, ['fish'], '수염 달린 큼직한 민물고기.');
fish('mudfish', '미꾸라지', 12, ['fish'], '늪에 사는 미끌미끌한 물고기.');
fish('mandarin', '쏘가리', 60, ['fish'], '맑은 물에만 사는 귀한 물고기.');
fish('gold_carp', '황금 잉어', 600, ['fish'], '달못에 산다는 전설의 금빛 잉어.');
fish('mackerel', '고등어', 12, ['fish', 'seafish'], '등 푸른 바닷물고기.');
fish('seabream', '도미', 30, ['fish', 'seafish'], '잔칫상에 오르는 귀한 바닷물고기.');
fish('yellowtail', '방어', 70, ['fish', 'seafish'], '겨울 바다의 큰 물고기.');
fish('bingeo', '빙어', 34, ['fish'], '얼음 구멍에서만 낚이는 속이 비치는 작은 물고기.');
fish('sancheoneo', '산천어', 90, ['fish'], '얼음 밑 맑은 물에 사는 귀한 물고기.');
fish('daegu', '대구', 46, ['fish', 'seafish'], '찬 바다에서만 나는 입 큰 물고기.');
fish('snow_fish', '눈꽃 산천어', 1200, ['fish'], '비늘마다 눈꽃 무늬가 박힌 전설의 물고기.');
fish('dragon_fish', '용왕의 잉어', 900, ['fish', 'seafish'], '용궁에서 왔다는 오색빛 물고기.');
fish('sweetfish', '은어', 20, ['fish'], '맑은 여울에 사는, 수박 냄새가 나는 물고기.');
fish('eel', '뱀장어', 75, ['fish'], '비 오는 날 강을 거슬러 오르는 미끈한 물고기.');
fish('snakehead', '가물치', 82, ['fish'], '늪과 못 바닥에 숨어 사는 사나운 물고기.');
fish('squid', '오징어', 24, ['fish', 'seafish'], '밤바다의 불빛을 보고 모여든다.');
fish('jeoneo', '전어', 14, ['fish', 'seafish'], '굽는 냄새가 좋기로 이름난 바닷물고기.');
fish('seabass', '농어', 58, ['fish', 'seafish'], '물살을 가르는 힘이 좋은 바닷물고기.');
fish('herring', '청어', 18, ['fish', 'seafish'], '찬 바다에 떼 지어 다니는 물고기.');
fish('flounder', '넙치', 52, ['fish', 'seafish'], '바닥에 납작 엎드려 사는 물고기.');
fish('salmon', '연어', 95, ['fish', 'seafish'], '태어난 강을 찾아 돌아오는 물고기.');
fish('old_catfish', '못지기 메기', 1100, ['fish'], '달못 바닥에서 백 년을 살았다는 전설의 메기.');
fish('mist_mandarin', '안개 쏘가리', 1000, ['fish'], '물안개 속에서만 모습을 드러내는 전설의 쏘가리.');
fish('marsh_king', '늪할미 가물치', 1100, ['fish'], '비가 오면 늪 위로 올라온다는 전설의 가물치.');
fish('sailfish', '돛새치', 1500, ['fish', 'seafish'], '등에 돛을 단 것처럼 바다를 가르는 전설의 물고기.');
fish('aurora_salmon', '북녘빛 연어', 1500, ['fish', 'seafish'], '밤하늘의 북녘빛을 비늘에 담은 전설의 연어.');
fish('star_minnow', '별송사리', 70, ['fish'], '은하에 떼 지어 사는 손톱만 한 물고기. 떼로 몰려가면 별똥이 흐르는 것 같다.');
fish('silver_bung', '은빛 붕어', 150, ['fish'], '비늘 하나하나가 별을 비추는 붕어.');
fish('galaxy_carp', '은하 잉어', 420, ['fish'], '등에 은하가 흐르는 커다란 잉어. 탕을 끓이면 국물이 반짝인다.');
fish('baby_mir', '새끼 미르', 2600, ['fish'], '미리내의 ‘미리’는 용을 이르는 옛말이라더니, 정말 살고 있었다. 자꾸 구름 쪽으로 헤엄친다.');
ITEMS.gold_carp.icon = '🐡'; ITEMS.dragon_fish.icon = '🐡';

// [물고기 id, 가중치, 등급(1 귀함, 2 전설), 무는 때]. night·day: 그때만, w: 그 날씨에만, love: 그 날씨에 네 배
export const FISH_TABLE = {
  lake: [['crucian', 48], ['carp', 30], ['catfish', 14], ['mandarin', 5, 1], ['snakehead', 3, 1], ['gold_carp', 0.45, 2, { love: 'clear' }], ['old_catfish', 1, 2, { night: 1 }]],
  river: [['crucian', 34], ['sweetfish', 26, 0, { day: 1 }], ['carp', 22], ['catfish', 16], ['mandarin', 7, 1], ['eel', 14, 1, { w: 'rain' }], ['mist_mandarin', 2, 2, { w: 'fog' }]],
  marsh: [['mudfish', 50], ['catfish', 36], ['snakehead', 9, 1], ['eel', 12, 1, { w: 'rain' }], ['marsh_king', 1.6, 2, { w: 'rain' }]],
  ice: [['bingeo', 62], ['sancheoneo', 24], ['mandarin', 10, 1], ['snow_fish', 0.6, 2, { love: 'snow' }]],
  cold: [['daegu', 34], ['herring', 30], ['flounder', 20], ['yellowtail', 9, 1], ['salmon', 9, 1], ['aurora_salmon', 1, 2, { night: 1 }]],
  sea: [['mackerel', 34], ['jeoneo', 24, 0, { day: 1 }], ['squid', 30, 0, { night: 1 }], ['seabream', 24], ['seabass', 9, 1], ['yellowtail', 8, 1], ['sailfish', 0.8, 2, { day: 1, w: 'clear' }], ['dragon_fish', 0.4, 2, { love: 'rain' }]],
  star: [['star_minnow', 46], ['silver_bung', 32], ['sancheoneo', 12, 1], ['galaxy_carp', 11, 1], ['baby_mir', 0.6, 2]],
};
export const FISHING = { waitMin: 2.5, waitMax: 7, biteWindow: 1.6, xp: [12, 42, 240] };

// ------------------------------------------------------------ 무역품
// 원산지 마을에서 사서 다른 마을에 팔면 이익. 가격 공식은 formulas.js
add('tg_hanji', { name: '범골 한지', type: 'trade', icon: '📜', stack: 20, origin: 'beomgol', base: 120, desc: '범골 마을의 특산 종이. 다른 마을에 가져가면 비싸게 팔린다.' });
add('tg_honey', { name: '범골 꿀단지', type: 'trade', icon: '🍯', stack: 20, origin: 'beomgol', base: 210, desc: '범골 들판의 야생 꿀. 다른 마을에 가져가면 비싸게 팔린다.' });
add('tg_salt', { name: '해오름 소금', type: 'trade', icon: '🧂', stack: 20, origin: 'naru', base: 140, desc: '해오름 나루의 천일염. 내륙에서 귀하다.' });
add('tg_dried', { name: '말린 조기', type: 'trade', icon: '🐟', stack: 20, origin: 'naru', base: 240, desc: '바닷바람에 말린 조기. 내륙에서 귀하다.' });
add('tg_charcoal', { name: '구름재 숯', type: 'trade', icon: '⚫', stack: 20, origin: 'sanchae', base: 130, desc: '산채에서 구운 참숯. 대장간마다 찾는다.' });
add('tg_antler', { name: '산채 녹용', type: 'trade', icon: '🦌', stack: 20, origin: 'sanchae', base: 270, desc: '깊은 산의 귀한 약재.' });
add('tg_icehoney', { name: '흰여울 얼음꿀', type: 'trade', icon: '🍯', stack: 20, origin: 'hin', base: 260, desc: '겨울잠 자는 벌이 모은 맑은 꿀. 남쪽에서 귀하다.' });
add('tg_sable', { name: '담비 털', type: 'trade', icon: '🧣', stack: 20, origin: 'hin', base: 380, desc: '눈밭의 담비 털. 남쪽 부자들이 줄을 선다.' });
add('tg_gotgam', { name: '수숫골 곶감', type: 'trade', icon: '🟠', stack: 20, origin: 'susu', base: 420, desc: '지지 않는 저녁 해에 말려 속까지 단 곶감. 범도 무서워한다는 소문이 붙어 더 비싸다.' });
add('tg_redpot', { name: '붉은 옹기', type: 'trade', icon: '🏺', stack: 20, origin: 'susu', base: 560, desc: '핏빛 수수밭 흙으로 빚은 옹기. 담아 둔 것이 상하지 않는다.' });
add('tg_dewjar', { name: '은하 이슬병', type: 'trade', icon: '🫙', stack: 20, origin: 'star', base: 640, desc: '새벽마다 별다리 난간에 맺히는 이슬. 한 병 모으는 데 한 달이 걸린다.' });
add('tg_nightcloth', { name: '밤하늘 비단', type: 'trade', icon: '🌌', stack: 20, origin: 'star', base: 820, desc: '직녀에게 배운 솜씨로 짠 비단. 어두운 곳에서 별이 돋는다.' });
export const TRADE_GOODS = Object.values(ITEMS).filter((i) => i.type === 'trade').map((i) => i.id);
export const TRADE = { stockMax: 15, restockSec: 40, demandDrop: 0.015, demandMin: 0.6, demandRecoverSec: 30 };

// ------------------------------------------------------------ 상점 (item.buy 가격으로 판매)
export const SHOPS = {
  general: ['pot_hp1', 'pot_hp2', 'pot_hp3', 'pot_mp1', 'pot_mp2', 'bait', 'carrot', 'chuk_sin'],
  clay: ['chalheuk'],
  food: ['food_fish', 'food_ssuk', 'pot_hp1', 'nuruk'],
  general2: ['pot_hp3', 'pot_hp4', 'pot_mp2', 'pot_mp3', 'bait', 'carrot', 'chuk_sin'],
  general3: ['pot_hp3', 'pot_hp4', 'pot_mp2', 'pot_mp3', 'stone_w', 'stone_a', 'bait', 'carrot', 'chuk_sin'],
  general4: ['pot_hp4', 'pot_mp3', 'stone_w', 'stone_a', 'food_gomtang', 'bait', 'carrot', 'chuk_sin'],
  general5: ['pot_hp4', 'pot_hp5', 'pot_mp3', 'pot_mp4', 'stone_w', 'stone_a', 'food_gomtang', 'bait', 'carrot', 'chuk_sin'],
  food3: ['food_gomtang', 'food_fish', 'food_ssuk', 'pot_hp3', 'nuruk'],
  food2: ['food_gomtang', 'food_fish', 'food_ssuk', 'pot_hp3', 'nuruk'],
  fish: ['bait'],
  groom: ['carrot'],
  smith1: ['w_sword_1', 'w_bow_1', 'w_staff_1', 'w_dagger_1', 'a_head_1', 'a_body_1', 'a_feet_1', 'a_acc_1',
    'w_sword_2', 'w_bow_2', 'w_staff_2', 'w_dagger_2', 'a_head_2', 'a_body_2', 'a_feet_2', 'stone_w', 'stone_a'],
  smith2: ['w_sword_2', 'w_bow_2', 'w_staff_2', 'w_dagger_2', 'a_head_2', 'a_body_2', 'a_feet_2', 'a_acc_2',
    'w_sword_3', 'w_bow_3', 'w_staff_3', 'w_dagger_3', 'stone_w', 'stone_a'],
  smith3: ['a_head_2', 'a_body_2', 'a_feet_2', 'a_acc_2', 'a_head_3', 'a_body_3', 'a_feet_3', 'a_acc_3', 'stone_w', 'stone_a'],
  smith4: ['w_sword_6', 'w_bow_6', 'w_staff_6', 'w_dagger_6', 'a_head_6', 'a_body_6', 'a_feet_6', 'a_acc_6', 'stone_w', 'stone_a'],
  smith5: ['geumjul', 'w_sword_8', 'w_bow_8', 'w_staff_8', 'w_dagger_8', 'a_head_8', 'a_body_8', 'a_feet_8', 'a_acc_8', 'stone_w', 'stone_a'],
  sew1: ['c_head_gat', 'c_head_ayam', 'c_face_hahoe', 'c_body_dopo', 'c_back_cape', 'c_feet_kkotsin', 'c_acc_pouch', 'c_weapon_plum', 'c_weapon_lantern'],
  sew2: ['c_head_satgat', 'c_face_patch', 'c_body_cheollik', 'c_back_kite', 'c_feet_jipsin', 'c_acc_bell', 'c_weapon_phoenix', 'c_weapon_lotus'],
  sew3: ['c_head_samo', 'c_face_mask', 'c_body_night', 'c_back_pack', 'c_feet_mokhwa', 'c_acc_gourd', 'c_weapon_fan'],
  sew4: ['c_head_nambawi', 'c_body_baeja', 'c_feet_seolpi', 'c_acc_bell', 'c_back_cape'],
};

// ------------------------------------------------------------ 제작법
// station: 'cook'(주모) | 'forge'(대장장이) | 'sew'(침선장).  life: 오르는 생활 기술.  lv: 필요한 생활 레벨.
// in: [{ id | tag, n }]   out: { id, n, r? }
const R = (id, station, life, lv, xp, out, ins) => ({ id, station, life, lv, xp, out, in: ins });
export const RECIPES = [
  R('r_geumjul', 'forge', 'craft', 8, 60, { id: 'geumjul', n: 1 }, [{ id: 'jip', n: 5 }, { id: 'pepper', n: 3 }, { id: 'pine_log', n: 3 }]),
  R('r_chuk_sin', 'forge', 'craft', 2, 14, { id: 'chuk_sin', n: 3 }, [{ id: 'jip', n: 4 }, { id: 'essence', n: 1 }]),
  R('r_food_fish', 'cook', 'cook', 1, 8, { id: 'food_fish', n: 1 }, [{ tag: 'fish', n: 1 }]),
  R('r_food_ssuk', 'cook', 'cook', 1, 8, { id: 'food_ssuk', n: 1 }, [{ id: 'ssuk', n: 3 }]),
  R('r_pot_hp1', 'cook', 'cook', 1, 6, { id: 'pot_hp1', n: 2 }, [{ id: 'ssuk', n: 2 }]),
  R('r_pot_mp1', 'cook', 'cook', 2, 8, { id: 'pot_mp1', n: 2 }, [{ id: 'ssuk', n: 1 }, { id: 'bamboo', n: 1 }]),
  R('r_food_insam', 'cook', 'cook', 3, 18, { id: 'food_insam', n: 1 }, [{ id: 'insam', n: 2 }, { id: 'ssuk', n: 1 }]),
  R('r_pot_hp2', 'cook', 'cook', 4, 16, { id: 'pot_hp2', n: 2 }, [{ id: 'ssuk', n: 2 }, { id: 'insam', n: 1 }]),
  R('r_food_jeon', 'cook', 'cook', 5, 22, { id: 'food_jeon', n: 1 }, [{ tag: 'seafish', n: 2 }]),
  R('r_pot_mp2', 'cook', 'cook', 6, 24, { id: 'pot_mp2', n: 2 }, [{ id: 'insam', n: 1 }, { id: 'bamboo', n: 2 }]),
  R('r_pot_hp3', 'cook', 'cook', 8, 40, { id: 'pot_hp3', n: 2 }, [{ id: 'insam', n: 2 }, { id: 'yeongji', n: 1 }]),
  R('r_food_feast', 'cook', 'cook', 10, 80, { id: 'food_feast', n: 1 }, [{ tag: 'seafish', n: 2 }, { id: 'insam', n: 2 }, { id: 'yeongji', n: 1 }]),

  R('r_food_kimchi', 'cook', 'cook', 4, 20, { id: 'food_kimchi', n: 2 }, [{ id: 'cabbage', n: 3 }, { id: 'pepper', n: 3 }]),
  R('r_food_clam', 'cook', 'cook', 4, 26, { id: 'food_clam', n: 1 }, [{ id: 'clam', n: 3 }]),
  R('r_food_hobak', 'cook', 'cook', 6, 26, { id: 'food_hobak', n: 2 }, [{ id: 'pumpkin', n: 2 }]),
  R('r_food_bibim', 'cook', 'cook', 9, 60, { id: 'food_bibim', n: 1 }, [{ id: 'cabbage', n: 2 }, { id: 'pepper', n: 2 }, { id: 'ssuk', n: 4 }, { id: 'yeongji', n: 1 }]),
  R('r_food_gomtang', 'cook', 'cook', 11, 70, { id: 'food_gomtang', n: 2 }, [{ id: 'toad_oil', n: 1 }, { id: 'seolsam', n: 1 }, { id: 'cabbage', n: 2 }]),
  R('r_food_tteokguk', 'cook', 'cook', 13, 110, { id: 'food_tteokguk', n: 1 }, [{ id: 'seolsam', n: 2 }, { tag: 'fish', n: 2 }, { id: 'snow_orb', n: 1 }]),
  R('r_pot_hp4', 'cook', 'cook', 12, 80, { id: 'pot_hp4', n: 2 }, [{ id: 'seolsam', n: 1 }, { id: 'yeongji', n: 1 }]),
  R('r_pot_mp3', 'cook', 'cook', 11, 60, { id: 'pot_mp3', n: 2 }, [{ id: 'seolsam', n: 1 }, { id: 'bamboo', n: 2 }]),
  R('r_food_sansam', 'cook', 'cook', 8, 60, { id: 'food_sansam', n: 1 }, [{ id: 'sansam', n: 1 }, { id: 'insam', n: 2 }, { id: 'ssuk', n: 3 }]),
  R('r_food_susu', 'cook', 'cook', 13, 115, { id: 'food_susu', n: 2 }, [{ id: 'susu', n: 3 }, { id: 'moon_rice', n: 1 }]),
  R('r_food_daltteok', 'cook', 'cook', 15, 160, { id: 'food_daltteok', n: 1 }, [{ id: 'moon_rice', n: 3 }, { id: 'seolsam', n: 1 }, { id: 'susu', n: 1 }]),
  R('r_pot_hp5', 'cook', 'cook', 14, 180, { id: 'pot_hp5', n: 2 }, [{ id: 'star_flower', n: 1 }, { id: 'seolsam', n: 1 }]),
  R('r_pot_mp4', 'cook', 'cook', 14, 160, { id: 'pot_mp4', n: 2 }, [{ id: 'star_flower', n: 1 }, { id: 'susu', n: 1 }]),
  R('r_food_starcake', 'cook', 'cook', 16, 220, { id: 'food_starcake', n: 2 }, [{ id: 'star_flower', n: 3 }, { id: 'moon_rice', n: 1 }]),
  R('r_food_sujeonggwa', 'cook', 'cook', 14, 230, { id: 'food_sujeonggwa', n: 1 }, [{ id: 'white_gam', n: 3 }, { id: 'insam', n: 2 }, { id: 'ssuk', n: 2 }]),
  R('r_food_gangjeong', 'cook', 'cook', 15, 250, { id: 'food_gangjeong', n: 1 }, [{ id: 'sun_seed', n: 3 }, { id: 'susu', n: 2 }]),
  R('r_food_starstew', 'cook', 'cook', 17, 300, { id: 'food_starstew', n: 1 }, [{ id: 'galaxy_carp', n: 1 }, { id: 'star_flower', n: 2 }, { id: 'jelly_bell', n: 1 }]),
  R('r_food_jjigae', 'cook', 'cook', 7, 44, { id: 'food_jjigae', n: 2 }, [{ id: 'doenjang', n: 1 }, { id: 'pumpkin', n: 1 }, { id: 'cabbage', n: 2 }]),
  R('r_food_jorim', 'cook', 'cook', 10, 72, { id: 'food_jorim', n: 2 }, [{ id: 'gochujang', n: 1 }, { tag: 'seafish', n: 3 }]),
  R('r_food_gujeol', 'cook', 'cook', 22, 420, { id: 'food_gujeol', n: 1 }, [{ id: 'gochujang', n: 1 }, { id: 'yeongji', n: 3 }, { id: 'susu', n: 2 }, { id: 'seolsam', n: 1 }]),
  R('r_food_sura', 'cook', 'cook', 30, 900, { id: 'food_sura', n: 1 }, [{ id: 'food_gujeol', n: 1 }, { id: 'food_kimjang', n: 1 }, { id: 'doenjang', n: 2 }, { id: 'salmon', n: 1 }, { id: 'star_flower', n: 4 }]),
  ...Object.keys(TOOL_KINDS).flatMap((k) => [
    R(`r_${toolId(k, 1)}`, 'forge', 'craft', 2, 30, { id: toolId(k, 1), n: 1 }, [{ id: 'iron_ingot', n: 3 }, { id: 'pine_log', n: 6 }]),
    R(`r_${toolId(k, 2)}`, 'forge', 'craft', 9, 170, { id: toolId(k, 2), n: 1 }, [{ id: toolId(k, 1), n: 1 }, { id: 'copper_ingot', n: 6 }, { id: 'bamboo', n: 12 }, { id: 'jade', n: 2 }]),
    R(`r_${toolId(k, 3)}`, 'forge', 'craft', 22, 1400, { id: toolId(k, 3), n: 1 }, [{ id: toolId(k, 2), n: 1 }, { id: 'star_jade', n: 14 }, { id: 'silver_log', n: 16 }, { id: 'thunder_wood', n: 2 }, { id: 'clear_quartz', n: 2 }]),
  ]),
  R('r_geumjul_2', 'forge', 'craft', 26, 700, { id: 'geumjul', n: 2 }, [{ id: 'jip', n: 12 }, { id: 'pepper', n: 6 }, { id: 'silver_log', n: 4 }]),
  R('r_rod_ash', 'forge', 'craft', 3, 40, { id: 'rod_ash', n: 1 }, [{ id: 'pine_log', n: 8 }, { id: 'bamboo', n: 5 }, { id: 'iron_ingot', n: 1 }]),
  R('r_rod_thunder', 'forge', 'craft', 8, 180, { id: 'rod_thunder', n: 1 }, [{ id: 'thunder_wood', n: 2 }, { id: 'bamboo', n: 10 }, { id: 'copper_ingot', n: 3 }]),
  R('r_rod_jade', 'forge', 'craft', 14, 420, { id: 'rod_jade', n: 1 }, [{ id: 'thunder_wood', n: 4 }, { id: 'clear_quartz', n: 3 }, { id: 'jade', n: 8 }]),
  R('r_iron_ingot', 'forge', 'craft', 1, 8, { id: 'iron_ingot', n: 1 }, [{ id: 'iron_ore', n: 3 }]),
  R('r_copper_ingot', 'forge', 'craft', 3, 16, { id: 'copper_ingot', n: 1 }, [{ id: 'copper_ore', n: 3 }]),
  R('r_stone_a', 'forge', 'craft', 2, 20, { id: 'stone_a', n: 1 }, [{ id: 'iron_ingot', n: 2 }, { id: 'club_shard', n: 4 }]),
  R('r_stone_w', 'forge', 'craft', 3, 26, { id: 'stone_w', n: 1 }, [{ id: 'iron_ingot', n: 2 }, { id: 'wolf_fang', n: 3 }]),
  ...Object.keys(WEAPON_KINDS).flatMap((k) => [
    R(`r_w_${k}_2`, 'forge', 'craft', 2, 30, { id: `w_${k}_2`, n: 1, r: 1 }, [{ id: 'iron_ingot', n: 4 }, { id: 'pine_log', n: 3 }]),
    R(`r_w_${k}_3`, 'forge', 'craft', 5, 70, { id: `w_${k}_3`, n: 1, r: 1 }, [{ id: 'iron_ingot', n: 6 }, { id: 'copper_ingot', n: 3 }, { id: 'wolf_fang', n: 5 }]),
    R(`r_w_${k}_4`, 'forge', 'craft', 9, 160, { id: `w_${k}_4`, n: 1, r: 2 }, [{ id: 'copper_ingot', n: 8 }, { id: 'jade', n: 4 }, { id: 'fox_orb', n: 6 }]),
    R(`r_w_${k}_5`, 'forge', 'craft', 13, 400, { id: `w_${k}_5`, n: 1, r: 2 }, [{ id: 'copper_ingot', n: 12 }, { id: 'jade', n: 8 }, { id: 'shadow_fur', n: 10 }, { id: 'tiger_claw', n: 1 }]),
    R(`r_w_${k}_6`, 'forge', 'craft', 16, 700, { id: `w_${k}_6`, n: 1, r: 3 }, [{ id: 'jade', n: 14 }, { id: 'yacha_horn', n: 10 }, { id: 'ember', n: 10 }, { id: 'gang_scale', n: 1 }]),
    R(`r_w_${k}_7`, 'forge', 'craft', 17, 900, { id: `w_${k}_7`, n: 1, r: 3 }, [{ id: 'ice_crystal', n: 12 }, { id: 'frost_fang', n: 10 }, { id: 'ghost_tear', n: 8 }, { id: 'jangsan_fur', n: 1 }]),
    R(`r_w_${k}_8`, 'forge', 'craft', 19, 1300, { id: `w_${k}_8`, n: 1, r: 3 }, [{ id: 'ice_crystal', n: 18 }, { id: 'winter_iron', n: 14 }, { id: 'ice_antler', n: 10 }, { id: 'winter_seal', n: 1 }]),
    R(`r_w_${k}_8b`, 'forge', 'craft', 19, 1300, { id: `w_${k}_8`, n: 1, r: 3 }, [{ id: 'blood_susu', n: 14 }, { id: 'rotten_rope', n: 10 }, { id: 'jade', n: 10 }, { id: 'sky_rope', n: 1 }]),
    R(`r_w_${k}_10`, 'forge', 'craft', 20, 5200, { id: `w_${k}_10`, n: 1, r: 3 }, [{ id: 'star_shard', n: 14 }, { id: 'star_horn', n: 12 }, { id: 'star_jade', n: 16 }, { id: 'sun_plume', n: 1 }]),
    R(`r_w_${k}_10b`, 'forge', 'craft', 20, 5200, { id: `w_${k}_10`, n: 1, r: 3 }, [{ id: 'murk_lump', n: 14 }, { id: 'lamp_wick', n: 10 }, { id: 'silver_log', n: 16 }, { id: 'night_heart', n: 1 }]),
  ]),
  R('r_a_body_2', 'forge', 'craft', 2, 28, { id: 'a_body_2', n: 1, r: 1 }, [{ id: 'boar_hide', n: 6 }, { id: 'iron_ingot', n: 2 }]),
  R('r_a_head_2', 'forge', 'craft', 2, 22, { id: 'a_head_2', n: 1, r: 1 }, [{ id: 'boar_hide', n: 3 }, { id: 'iron_ingot', n: 2 }]),
  R('r_a_feet_2', 'forge', 'craft', 2, 22, { id: 'a_feet_2', n: 1, r: 1 }, [{ id: 'boar_hide', n: 4 }, { id: 'pine_log', n: 2 }]),
  R('r_a_body_3', 'forge', 'craft', 5, 64, { id: 'a_body_3', n: 1, r: 1 }, [{ id: 'iron_ingot', n: 6 }, { id: 'dokkaebi_horn', n: 5 }, { id: 'boar_hide', n: 6 }]),
  R('r_a_head_3', 'forge', 'craft', 5, 52, { id: 'a_head_3', n: 1, r: 1 }, [{ id: 'iron_ingot', n: 4 }, { id: 'dokkaebi_horn', n: 3 }]),
  R('r_a_feet_3', 'forge', 'craft', 5, 52, { id: 'a_feet_3', n: 1, r: 1 }, [{ id: 'iron_ingot', n: 3 }, { id: 'cursed_wood', n: 4 }]),
  R('r_a_acc_3', 'forge', 'craft', 6, 70, { id: 'a_acc_3', n: 1, r: 1 }, [{ id: 'jade', n: 2 }, { id: 'copper_ingot', n: 2 }, { id: 'fox_orb', n: 2 }]),
  R('r_a_body_4', 'forge', 'craft', 9, 150, { id: 'a_body_4', n: 1, r: 2 }, [{ id: 'copper_ingot', n: 8 }, { id: 'imugi_scale', n: 8 }]),
  R('r_a_head_4', 'forge', 'craft', 9, 120, { id: 'a_head_4', n: 1, r: 2 }, [{ id: 'copper_ingot', n: 5 }, { id: 'statue_core', n: 4 }]),
  R('r_a_feet_4', 'forge', 'craft', 9, 120, { id: 'a_feet_4', n: 1, r: 2 }, [{ id: 'copper_ingot', n: 4 }, { id: 'imugi_scale', n: 5 }]),
  R('r_a_acc_4', 'forge', 'craft', 10, 170, { id: 'a_acc_4', n: 1, r: 2 }, [{ id: 'jade', n: 6 }, { id: 'fox_orb', n: 6 }, { id: 'statue_core', n: 3 }]),
  R('r_a_body_5', 'forge', 'craft', 13, 340, { id: 'a_body_5', n: 1, r: 2 }, [{ id: 'copper_ingot', n: 12 }, { id: 'shadow_fur', n: 12 }, { id: 'tiger_claw', n: 1 }]),
  R('r_a_head_5', 'forge', 'craft', 12, 280, { id: 'a_head_5', n: 1, r: 2 }, [{ id: 'copper_ingot', n: 8 }, { id: 'shadow_fur', n: 8 }, { id: 'statue_core', n: 6 }]),
  R('r_a_feet_5', 'forge', 'craft', 12, 280, { id: 'a_feet_5', n: 1, r: 2 }, [{ id: 'copper_ingot', n: 6 }, { id: 'shadow_fur', n: 10 }]),
  R('r_a_body_6', 'forge', 'craft', 16, 620, { id: 'a_body_6', n: 1, r: 3 }, [{ id: 'jade', n: 12 }, { id: 'yacha_horn', n: 12 }, { id: 'shade_cloth', n: 8 }, { id: 'gang_scale', n: 1 }]),
  R('r_a_head_6', 'forge', 'craft', 15, 480, { id: 'a_head_6', n: 1, r: 2 }, [{ id: 'jade', n: 8 }, { id: 'yacha_horn', n: 10 }]),
  R('r_a_feet_6', 'forge', 'craft', 15, 480, { id: 'a_feet_6', n: 1, r: 2 }, [{ id: 'jade', n: 6 }, { id: 'shade_cloth', n: 10 }]),
  R('r_a_acc_6', 'forge', 'craft', 16, 560, { id: 'a_acc_6', n: 1, r: 2 }, [{ id: 'jade', n: 12 }, { id: 'ember', n: 10 }, { id: 'shade_cloth', n: 6 }]),

  R('r_a_body_6b', 'forge', 'craft', 16, 620, { id: 'a_body_6', n: 1, r: 3 }, [{ id: 'jade', n: 12 }, { id: 'tower_stone', n: 14 }, { id: 'sea_lantern', n: 10 }]),
  R('r_a_feet_6b', 'forge', 'craft', 15, 480, { id: 'a_feet_6', n: 1, r: 2 }, [{ id: 'jade', n: 6 }, { id: 'gale_feather', n: 12 }]),
  R('r_a_body_7', 'forge', 'craft', 17, 800, { id: 'a_body_7', n: 1, r: 3 }, [{ id: 'ice_crystal', n: 10 }, { id: 'snow_orb', n: 12 }, { id: 'frost_fang', n: 8 }, { id: 'jangsan_fur', n: 1 }]),
  R('r_a_head_7', 'forge', 'craft', 17, 620, { id: 'a_head_7', n: 1, r: 2 }, [{ id: 'ice_crystal', n: 7 }, { id: 'snow_orb', n: 10 }]),
  R('r_a_feet_7', 'forge', 'craft', 17, 620, { id: 'a_feet_7', n: 1, r: 2 }, [{ id: 'ice_crystal', n: 6 }, { id: 'frost_fang', n: 10 }]),
  R('r_a_acc_7b', 'forge', 'craft', 17, 760, { id: 'a_acc_7', n: 1, r: 3 }, [{ id: 'isle_moss', n: 8 }, { id: 'tower_stone', n: 10 }, { id: 'jade', n: 10 }]),
  R('r_a_acc_7', 'forge', 'craft', 18, 720, { id: 'a_acc_7', n: 1, r: 2 }, [{ id: 'ice_crystal', n: 10 }, { id: 'ghost_tear', n: 10 }, { id: 'toad_oil', n: 5 }]),
  R('r_a_body_8', 'forge', 'craft', 19, 1150, { id: 'a_body_8', n: 1, r: 3 }, [{ id: 'ice_crystal', n: 16 }, { id: 'winter_iron', n: 16 }, { id: 'toad_oil', n: 8 }, { id: 'winter_seal', n: 1 }]),
  R('r_a_head_8', 'forge', 'craft', 19, 900, { id: 'a_head_8', n: 1, r: 2 }, [{ id: 'ice_crystal', n: 11 }, { id: 'winter_iron', n: 12 }]),
  R('r_a_feet_8', 'forge', 'craft', 19, 900, { id: 'a_feet_8', n: 1, r: 2 }, [{ id: 'ice_crystal', n: 9 }, { id: 'ice_antler', n: 10 }]),
  R('r_a_acc_8', 'forge', 'craft', 20, 1050, { id: 'a_acc_8', n: 1, r: 2 }, [{ id: 'ice_crystal', n: 14 }, { id: 'ice_antler', n: 8 }, { id: 'winter_iron', n: 8 }]),
  R('r_a_body_8b', 'forge', 'craft', 19, 1150, { id: 'a_body_8', n: 1, r: 3 }, [{ id: 'rotten_rope', n: 14 }, { id: 'moon_rice', n: 10 }, { id: 'blood_susu', n: 8 }, { id: 'sky_rope', n: 1 }]),
  R('r_a_head_8b', 'forge', 'craft', 19, 900, { id: 'a_head_8', n: 1, r: 2 }, [{ id: 'moon_rice', n: 12 }, { id: 'blood_susu', n: 8 }]),
  R('r_a_feet_8b', 'forge', 'craft', 19, 900, { id: 'a_feet_8', n: 1, r: 2 }, [{ id: 'glow_shoe', n: 14 }, { id: 'rotten_rope', n: 6 }]),
  R('r_a_acc_8b', 'forge', 'craft', 20, 1050, { id: 'a_acc_8', n: 1, r: 3 }, [{ id: 'jade', n: 14 }, { id: 'glow_shoe', n: 8 }, { id: 'moon_rice', n: 8 }, { id: 'sky_rope', n: 1 }]),
  R('r_a_body_10', 'forge', 'craft', 20, 4600, { id: 'a_body_10', n: 1, r: 3 }, [{ id: 'silver_silk', n: 14 }, { id: 'old_slab', n: 10 }, { id: 'star_jade', n: 14 }, { id: 'sun_plume', n: 1 }]),
  R('r_a_head_10', 'forge', 'craft', 20, 3400, { id: 'a_head_10', n: 1, r: 2 }, [{ id: 'crow_plume', n: 12 }, { id: 'star_jade', n: 10 }]),
  R('r_a_feet_10', 'forge', 'craft', 20, 3400, { id: 'a_feet_10', n: 1, r: 2 }, [{ id: 'jelly_bell', n: 12 }, { id: 'silver_silk', n: 8 }]),
  R('r_a_acc_10', 'forge', 'craft', 20, 4200, { id: 'a_acc_10', n: 1, r: 2 }, [{ id: 'star_jade', n: 16 }, { id: 'lamp_wick', n: 8 }, { id: 'old_slab', n: 8 }]),
  R('r_a_acc_10b', 'forge', 'craft', 20, 4200, { id: 'a_acc_10', n: 1, r: 3 }, [{ id: 'star_shard', n: 12 }, { id: 'murk_lump', n: 10 }, { id: 'star_flower', n: 14 }, { id: 'night_heart', n: 1 }]),

  R('r_c_acc_coins', 'sew', 'craft', 2, 24, { id: 'c_acc_coins', n: 1 }, [{ id: 'copper_ingot', n: 4 }]),
  R('r_c_head_hwagwan', 'sew', 'craft', 3, 40, { id: 'c_head_hwagwan', n: 1 }, [{ id: 'ssuk', n: 20 }, { id: 'insam', n: 5 }, { id: 'bamboo', n: 4 }]),
  R('r_c_head_hogeon', 'sew', 'craft', 5, 80, { id: 'c_head_hogeon', n: 1 }, [{ id: 'boar_hide', n: 12 }, { id: 'wolf_fang', n: 8 }]),
  R('r_c_face_dokkaebi', 'sew', 'craft', 6, 90, { id: 'c_face_dokkaebi', n: 1 }, [{ id: 'dokkaebi_horn', n: 8 }, { id: 'cursed_wood', n: 6 }, { id: 'pine_log', n: 8 }]),
  R('r_c_body_maehwa', 'sew', 'craft', 8, 140, { id: 'c_body_maehwa', n: 1 }, [{ id: 'tg_hanji', n: 6 }, { id: 'jade', n: 5 }, { id: 'fox_orb', n: 6 }]),
  R('r_c_back_reed', 'sew', 'craft', 10, 180, { id: 'c_back_reed', n: 1 }, [{ id: 'straw_doll', n: 12 }, { id: 'gale_feather', n: 4 }]),
  R('r_c_head_crow', 'sew', 'craft', 11, 210, { id: 'c_head_crow', n: 1 }, [{ id: 'straw_doll', n: 10 }, { id: 'gale_feather', n: 10 }, { id: 'bamboo', n: 12 }]),
  R('r_c_head_toad', 'sew', 'craft', 8, 160, { id: 'c_head_toad', n: 1 }, [{ id: 'jine_shell', n: 12 }, { id: 'ssuk', n: 10 }]),
  R('r_c_back_jine', 'sew', 'craft', 8, 320, { id: 'c_back_jine', n: 1 }, [{ id: 'jine_shell', n: 30 }, { id: 'essence', n: 30 }]),
  R('r_c_head_tteok', 'sew', 'craft', 13, 240, { id: 'c_head_tteok', n: 1 }, [{ id: 'birch_log', n: 10 }, { id: 'moon_rice', n: 8 }, { id: 'susu', n: 6 }]),
  R('r_c_feet_yagwang', 'sew', 'craft', 14, 280, { id: 'c_feet_yagwang', n: 1 }, [{ id: 'glow_shoe', n: 16 }, { id: 'rotten_rope', n: 6 }]),
  R('r_c_feet_star', 'sew', 'craft', 16, 400, { id: 'c_feet_star', n: 1 }, [{ id: 'star_shard', n: 12 }, { id: 'silver_silk', n: 8 }]),
  R('r_c_head_hangari', 'sew', 'craft', 3, 60, { id: 'c_head_hangari', n: 1 }, [{ id: 'pot_piece', n: 12 }, { id: 'boar_hide', n: 3 }]),
  R('r_c_head_yang', 'sew', 'craft', 12, 220, { id: 'c_head_yang', n: 1 }, [{ id: 'ram_horn', n: 14 }, { id: 'walrus_tusk', n: 4 }]),
  R('r_c_head_haebaragi', 'sew', 'craft', 14, 280, { id: 'c_head_haebaragi', n: 1 }, [{ id: 'sun_seed', n: 16 }, { id: 'fly_wing', n: 6 }]),
  R('r_c_head_kkokkal', 'sew', 'craft', 16, 380, { id: 'c_head_kkokkal', n: 1 }, [{ id: 'ghost_bell', n: 16 }, { id: 'silver_silk', n: 8 }]),
  R('r_c_feet_yuri', 'sew', 'craft', 17, 440, { id: 'c_feet_yuri', n: 1 }, [{ id: 'glass_quill', n: 18 }, { id: 'whale_bone', n: 8 }]),
  R('r_c_body_snow', 'sew', 'craft', 10, 200, { id: 'c_body_snow', n: 1 }, [{ id: 'boar_hide', n: 20 }, { id: 'wolf_fang', n: 15 }, { id: 'shadow_fur', n: 6 }]),
];
export const RECIPE_BY_ID = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

export function isEquip(id) { return ITEMS[id]?.type === 'equip'; }
export function hasTag(id, tag) { return !!ITEMS[id]?.tags?.includes(tag); }

// 새 캐릭터 시작 아이템
export function starterKit(classId) {
  const kind = Object.keys(WEAPON_KINDS).find((k) => WEAPON_KINDS[k].cls === classId);
  return {
    equipment: { weapon: { id: `w_${kind}_1`, r: 0, e: 0 }, head: null, body: { id: 'a_body_1', r: 0, e: 0 }, feet: null, acc: null },
    inventory: [{ id: 'pot_hp1', n: 5 }, { id: 'pot_mp1', n: 3 }, { id: 'chuk_sin', n: 5 }],
    gold: 50,
  };
}
