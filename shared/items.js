// 아이템, 장비, 제작법, 상점, 낚시, 무역품 정의.
// 인벤토리 칸 형식:  쌓이는 아이템 { id, n }  /  장비 { id, r(등급 0~4), e(강화 0~10), f(강화 실패 누적), o·u·q(옵션, gear.js) }

export const RARITY = [
  { id: 0, name: '일반', color: '#d9d4c7', mult: 1.0 },
  { id: 1, name: '고급', color: '#7bd36f', mult: 1.15 },
  { id: 2, name: '희귀', color: '#5aa9ff', mult: 1.32 },
  { id: 3, name: '영웅', color: '#c77dff', mult: 1.52 },
  { id: 4, name: '전설', color: '#ffb347', mult: 1.8 },
];
export const RARITY_WEIGHTS = [600, 270, 100, 27, 3]; // 드랍 시 등급 가중치

export const ITEMS = {};
const CLS_NAME = { swordsman: '검객', archer: '궁사', mage: '도사', assassin: '자객' };
const add = (id, def) => { ITEMS[id] = { id, stack: 99, value: 1, ...def }; };

// ------------------------------------------------------------ 장비 (6단계)
export const TIERS = [
  { t: 1, lv: 1, pre: '낡은', value: 20 },
  { t: 2, lv: 5, pre: '무쇠', value: 120 },
  { t: 3, lv: 10, pre: '강철', value: 420 },
  { t: 4, lv: 15, pre: '명장의', value: 1200 },
  { t: 5, lv: 20, pre: '산군의', value: 3000 },
  { t: 6, lv: 25, pre: '천룡의', value: 6500 },
];
export const WEAPON_KINDS = {
  sword: { name: '환도', icon: '🗡️', cls: 'swordsman' },
  bow: { name: '각궁', icon: '🏹', cls: 'archer' },
  staff: { name: '신목 지팡이', icon: '🪄', cls: 'mage' },
  dagger: { name: '쌍비수', icon: '🔪', cls: 'assassin' },
};
const W_ATK = [8, 20, 38, 62, 95, 134];
const A_DEF = { head: [2, 5, 10, 16, 24, 33], body: [4, 10, 19, 31, 47, 65], feet: [2, 5, 10, 16, 24, 33] };
const A_HP = { head: [8, 20, 40, 70, 110, 160], body: [20, 50, 100, 170, 260, 370], feet: [6, 16, 32, 56, 90, 130] };
const ACC_ATK = [2, 5, 9, 15, 23, 32];
const ACC_CRIT = [0.01, 0.02, 0.03, 0.045, 0.06, 0.075];
const A_NAME = { head: '투구', body: '갑옷', feet: '가죽신', acc: '노리개' };
const A_ICON = { head: '🪖', body: '🥋', feet: '🥾', acc: '📿' };

for (const tier of TIERS) {
  const i = tier.t - 1;
  for (const [kind, w] of Object.entries(WEAPON_KINDS)) {
    add(`w_${kind}_${tier.t}`, {
      name: `${tier.pre} ${w.name}`, type: 'equip', slot: 'weapon', kind, cls: w.cls, icon: w.icon,
      tier: tier.t, lv: tier.lv, atk: W_ATK[i], stack: 1, value: Math.round(tier.value * 1.4), buy: tier.value * 6,
      desc: `${w.name}. ${CLS_NAME[w.cls]} 전용 무기.`,
    });
  }
  for (const slot of ['head', 'body', 'feet']) {
    add(`a_${slot}_${tier.t}`, {
      name: `${tier.pre} ${A_NAME[slot]}`, type: 'equip', slot, icon: A_ICON[slot],
      tier: tier.t, lv: tier.lv, def: A_DEF[slot][i], hp: A_HP[slot][i], stack: 1, value: tier.value, buy: tier.value * 5,
      desc: '모든 직업이 착용할 수 있는 방어구.',
    });
  }
  add(`a_acc_${tier.t}`, {
    name: `${tier.pre} ${A_NAME.acc}`, type: 'equip', slot: 'acc', icon: A_ICON.acc,
    tier: tier.t, lv: tier.lv, atk: ACC_ATK[i], crit: ACC_CRIT[i], stack: 1, value: tier.value, buy: tier.value * 6,
    desc: '허리에 차는 장신구. 공격력과 치명타 확률을 올려 준다.',
  });
}

// ------------------------------------------------------------ 소모품
// use: { heal, mp, buff: { id, name, dur, atk?, def?, mhp?, regen?(초당 체력), crit? } }
add('pot_hp1', { name: '약초탕 (소)', type: 'consum', icon: '🍵', use: { heal: 90 }, value: 6, buy: 25, desc: '체력을 90 회복한다.' });
add('pot_hp2', { name: '약초탕 (중)', type: 'consum', icon: '🍵', use: { heal: 260 }, lv: 8, value: 20, buy: 90, desc: '체력을 260 회복한다.' });
add('pot_hp3', { name: '약초탕 (대)', type: 'consum', icon: '🍵', use: { heal: 600 }, lv: 15, value: 55, buy: 260, desc: '체력을 600 회복한다.' });
add('pot_mp1', { name: '내공단 (소)', type: 'consum', icon: '💊', use: { mp: 60 }, value: 6, buy: 25, desc: '내공을 60 회복한다.' });
add('pot_mp2', { name: '내공단 (중)', type: 'consum', icon: '💊', use: { mp: 160 }, lv: 8, value: 20, buy: 90, desc: '내공을 160 회복한다.' });
add('food_fish', { name: '생선구이', type: 'consum', icon: '🍢', use: { heal: 40, buff: { id: 'food', name: '생선구이', dur: 600, regen: 3 } }, value: 14, buy: 60, desc: '10분간 초당 체력 3 회복.' });
add('food_ssuk', { name: '쑥떡', type: 'consum', icon: '🍡', use: { buff: { id: 'food', name: '쑥떡', dur: 600, atk: 0.08 } }, value: 16, buy: 80, desc: '10분간 공격력 8% 증가.' });
add('food_insam', { name: '인삼죽', type: 'consum', icon: '🥣', use: { heal: 100, buff: { id: 'food', name: '인삼죽', dur: 600, mhp: 0.15 } }, value: 40, desc: '10분간 최대 체력 15% 증가.' });
add('food_jeon', { name: '해물전', type: 'consum', icon: '🥞', use: { buff: { id: 'food', name: '해물전', dur: 600, def: 0.15 } }, value: 36, desc: '10분간 방어력 15% 증가.' });
add('food_feast', { name: '산해진미 한 상', type: 'consum', icon: '🍱', use: { heal: 300, buff: { id: 'food', name: '산해진미', dur: 900, atk: 0.1, def: 0.1, mhp: 0.1, regen: 4 } }, value: 150, desc: '15분간 공격력·방어력·최대 체력 10% 증가, 초당 체력 4 회복.' });
add('bait', { name: '떡밥', type: 'consum', icon: '🪱', noUse: true, value: 2, buy: 8, desc: '가지고 낚시하면 한 번에 하나씩 쓰이며 귀한 물고기가 더 잘 낚인다.' });

// ------------------------------------------------------------ 재료
add('ssuk', { name: '쑥', type: 'mat', icon: '🌿', value: 3, desc: '들판에서 흔히 나는 약초.' });
add('insam', { name: '인삼', type: 'mat', icon: '🫚', value: 14, desc: '숲 그늘에서 자라는 귀한 약초.' });
add('yeongji', { name: '영지', type: 'mat', icon: '🍄', value: 32, desc: '깊은 산에서만 나는 영험한 버섯.' });
add('iron_ore', { name: '철광석', type: 'mat', icon: '🪨', value: 5, desc: '쇠를 뽑아낼 수 있는 돌.' });
add('copper_ore', { name: '구리 광석', type: 'mat', icon: '🟤', value: 12, desc: '붉은빛이 도는 광석.' });
add('jade', { name: '옥 원석', type: 'mat', icon: '💚', value: 38, desc: '맑은 초록빛 보석 원석.' });
add('pine_log', { name: '소나무 목재', type: 'mat', icon: '🪵', value: 4, desc: '단단한 소나무 목재.' });
add('bamboo', { name: '대나무', type: 'mat', icon: '🎋', value: 9, desc: '곧고 질긴 대나무.' });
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
add('gang_scale', { name: '강철이의 비늘', type: 'mat', icon: '🐉', value: 1500, desc: '지나간 자리마다 풀이 마른다는 강철이의 비늘.' });
add('tiger_claw', { name: '흑호의 발톱', type: 'mat', icon: '🐅', value: 800, desc: '호랑이언덕의 주인, 흑호의 발톱.' });

// 장비를 분해하면 나오고, 재련에 쓴다
add('essence', { name: '기운 조각', type: 'mat', icon: '✨', stack: 999, value: 2, desc: '장비를 분해하면 나오는 기운. 대장장이에게 가져가면 장비의 옵션을 다시 뽑을 수 있다.' });

// 강화석
add('stone_w', { name: '무기 영석', type: 'stone', icon: '🔷', value: 30, buy: 240, desc: '무기를 강화할 때 쓰는 영험한 돌.' });
add('stone_a', { name: '방어구 영석', type: 'stone', icon: '🔶', value: 24, buy: 190, desc: '방어구와 노리개를 강화할 때 쓰는 돌.' });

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
fish('dragon_fish', '용왕의 잉어', 900, ['fish', 'seafish'], '용궁에서 왔다는 오색빛 물고기.');
ITEMS.gold_carp.icon = '🐡'; ITEMS.dragon_fish.icon = '🐡';

// [물고기 id, 가중치, 희귀 여부]
export const FISH_TABLE = {
  lake: [['crucian', 50], ['carp', 30], ['catfish', 14], ['mandarin', 5, 1], ['gold_carp', 0.6, 1]],
  river: [['crucian', 46], ['carp', 26], ['catfish', 20], ['mandarin', 8, 1]],
  marsh: [['mudfish', 50], ['catfish', 40], ['mandarin', 8, 1]],
  sea: [['mackerel', 52], ['seabream', 30], ['yellowtail', 16, 1], ['dragon_fish', 0.6, 1]],
};
export const FISHING = { waitMin: 2.5, waitMax: 7, biteWindow: 1.6, xp: 10, rareXp: 40 };

// ------------------------------------------------------------ 무역품
// 원산지 마을에서 사서 다른 마을에 팔면 이익. 가격 공식은 formulas.js
add('tg_hanji', { name: '범골 한지', type: 'trade', icon: '📜', stack: 20, origin: 'beomgol', base: 120, desc: '범골 마을의 특산 종이. 다른 마을에 가져가면 비싸게 팔린다.' });
add('tg_honey', { name: '범골 꿀단지', type: 'trade', icon: '🍯', stack: 20, origin: 'beomgol', base: 210, desc: '범골 들판의 야생 꿀. 다른 마을에 가져가면 비싸게 팔린다.' });
add('tg_salt', { name: '해오름 소금', type: 'trade', icon: '🧂', stack: 20, origin: 'naru', base: 140, desc: '해오름 나루의 천일염. 내륙에서 귀하다.' });
add('tg_dried', { name: '말린 조기', type: 'trade', icon: '🐟', stack: 20, origin: 'naru', base: 240, desc: '바닷바람에 말린 조기. 내륙에서 귀하다.' });
add('tg_charcoal', { name: '구름재 숯', type: 'trade', icon: '⚫', stack: 20, origin: 'sanchae', base: 130, desc: '산채에서 구운 참숯. 대장간마다 찾는다.' });
add('tg_antler', { name: '산채 녹용', type: 'trade', icon: '🦌', stack: 20, origin: 'sanchae', base: 270, desc: '깊은 산의 귀한 약재.' });
export const TRADE_GOODS = Object.values(ITEMS).filter((i) => i.type === 'trade').map((i) => i.id);
export const TRADE = { stockMax: 15, restockSec: 40, demandDrop: 0.015, demandMin: 0.6, demandRecoverSec: 30 };

// ------------------------------------------------------------ 상점 (item.buy 가격으로 판매)
export const SHOPS = {
  general: ['pot_hp1', 'pot_hp2', 'pot_hp3', 'pot_mp1', 'pot_mp2', 'bait'],
  food: ['food_fish', 'food_ssuk', 'pot_hp1'],
  fish: ['bait'],
  smith1: ['w_sword_1', 'w_bow_1', 'w_staff_1', 'w_dagger_1', 'a_head_1', 'a_body_1', 'a_feet_1', 'a_acc_1',
    'w_sword_2', 'w_bow_2', 'w_staff_2', 'w_dagger_2', 'a_head_2', 'a_body_2', 'a_feet_2', 'stone_w', 'stone_a'],
  smith2: ['w_sword_2', 'w_bow_2', 'w_staff_2', 'w_dagger_2', 'a_head_2', 'a_body_2', 'a_feet_2', 'a_acc_2',
    'w_sword_3', 'w_bow_3', 'w_staff_3', 'w_dagger_3', 'stone_w', 'stone_a'],
  smith3: ['a_head_2', 'a_body_2', 'a_feet_2', 'a_acc_2', 'a_head_3', 'a_body_3', 'a_feet_3', 'a_acc_3', 'stone_w', 'stone_a'],
};

// ------------------------------------------------------------ 제작법
// station: 'cook'(주모) | 'forge'(대장장이).  life: 오르는 생활 기술.  lv: 필요한 생활 레벨.
// in: [{ id | tag, n }]   out: { id, n, r? }
const R = (id, station, life, lv, xp, out, ins) => ({ id, station, life, lv, xp, out, in: ins });
export const RECIPES = [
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

  R('r_iron_ingot', 'forge', 'craft', 1, 8, { id: 'iron_ingot', n: 1 }, [{ id: 'iron_ore', n: 3 }]),
  R('r_copper_ingot', 'forge', 'craft', 3, 16, { id: 'copper_ingot', n: 1 }, [{ id: 'copper_ore', n: 3 }]),
  R('r_stone_a', 'forge', 'craft', 2, 20, { id: 'stone_a', n: 1 }, [{ id: 'iron_ingot', n: 2 }, { id: 'club_shard', n: 4 }]),
  R('r_stone_w', 'forge', 'craft', 3, 26, { id: 'stone_w', n: 1 }, [{ id: 'iron_ingot', n: 2 }, { id: 'wolf_fang', n: 3 }]),
  ...['sword', 'bow', 'staff', 'dagger'].flatMap((k) => [
    R(`r_w_${k}_2`, 'forge', 'craft', 2, 30, { id: `w_${k}_2`, n: 1, r: 1 }, [{ id: 'iron_ingot', n: 4 }, { id: 'pine_log', n: 3 }]),
    R(`r_w_${k}_3`, 'forge', 'craft', 5, 70, { id: `w_${k}_3`, n: 1, r: 1 }, [{ id: 'iron_ingot', n: 6 }, { id: 'copper_ingot', n: 3 }, { id: 'wolf_fang', n: 5 }]),
    R(`r_w_${k}_4`, 'forge', 'craft', 9, 160, { id: `w_${k}_4`, n: 1, r: 2 }, [{ id: 'copper_ingot', n: 8 }, { id: 'jade', n: 4 }, { id: 'fox_orb', n: 6 }]),
    R(`r_w_${k}_5`, 'forge', 'craft', 13, 400, { id: `w_${k}_5`, n: 1, r: 2 }, [{ id: 'copper_ingot', n: 12 }, { id: 'jade', n: 8 }, { id: 'shadow_fur', n: 10 }, { id: 'tiger_claw', n: 1 }]),
    R(`r_w_${k}_6`, 'forge', 'craft', 16, 700, { id: `w_${k}_6`, n: 1, r: 3 }, [{ id: 'jade', n: 14 }, { id: 'yacha_horn', n: 10 }, { id: 'ember', n: 10 }, { id: 'gang_scale', n: 1 }]),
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
];
export const RECIPE_BY_ID = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

export function isEquip(id) { return ITEMS[id]?.type === 'equip'; }
export function hasTag(id, tag) { return !!ITEMS[id]?.tags?.includes(tag); }

// 새 캐릭터 시작 아이템
export function starterKit(classId) {
  const kind = Object.keys(WEAPON_KINDS).find((k) => WEAPON_KINDS[k].cls === classId);
  return {
    equipment: { weapon: { id: `w_${kind}_1`, r: 0, e: 0 }, head: null, body: { id: 'a_body_1', r: 0, e: 0 }, feet: null, acc: null },
    inventory: [{ id: 'pot_hp1', n: 5 }, { id: 'pot_mp1', n: 3 }],
    gold: 50,
  };
}
