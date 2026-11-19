/* 별빛 방어선 — 게임 데이터: 탑, 적, 웨이브, 전술, 유물, 맵 */
(function (TD) {
  'use strict';

  TD.COLS = 12;
  TD.ROWS = 9;
  TD.MAX_WAVE = 25;

  TD.DIFFS = {
    easy: { id: 'easy', name: '쉬움', hp: 0.8, gold: 260, lives: 25 },
    normal: { id: 'normal', name: '보통', hp: 1.0, gold: 220, lives: 20 },
    hard: { id: 'hard', name: '어려움', hp: 1.25, gold: 200, lives: 15 },
  };

  TD.MODES = [
    { id: 'first', name: '선두' },
    { id: 'last', name: '후미' },
    { id: 'strong', name: '강한 적' },
    { id: 'weak', name: '약한 적' },
    { id: 'support', name: '방해꾼 먼저' },
  ];

  TD.DTYPES = { phys: '물리', magic: '마법' };

  /* ---------------- 탑 ----------------
     dtype: 피해 속성. 유령은 물리를 무시하고, 보석 슬라임은 마법을 85% 막는다.
     trait: 1단계부터 갖는 고유 특성. */
  TD.TOWER_ORDER = ['arrow', 'cannon', 'frost', 'tesla', 'poison', 'gust', 'trap', 'beacon', 'mine'];

  TD.TOWERS = {
    arrow: {
      id: 'arrow', name: '화살탑', color: '#f2b84b', kind: 'bolt', dtype: 'phys', cost: 50, hp: 100,
      blurb: '한 놈만 끈질기게 쏩니다. 보스와 공중에 강하고 떼에는 약합니다.',
      trait: { name: '집중 사격', desc: '같은 적을 계속 맞히면 한 발마다 피해 +10%, 최대 2배까지 오릅니다.' },
      focus: { per: 0.1, max: 1.0 },
      tiers: [
        { dmg: 8, cd: 0.55, range: 2.6 },
        { cost: 45, dmg: 13, cd: 0.5, range: 2.8 },
        { cost: 80, dmg: 20, cd: 0.45, range: 3.0 },
      ],
      specs: [
        { id: 'rapid', name: '속사 노포', color: '#ffd86b', cost: 180,
          blurb: '초고속 연사. 집중이 2.5배까지 오르고 보호막을 금세 벗깁니다.',
          dmg: 14, cd: 0.14, range: 3.1, focus: { per: 0.05, max: 1.5 } },
        { id: 'sniper', name: '별빛 저격수', color: '#fff3c4', cost: 180,
          blurb: '초장거리, 방어 무시, 25% 치명타. 방해꾼부터 솎아냅니다.',
          kind: 'beam', dmg: 280, cd: 1.9, range: 6.5, pierce: true,
          crit: { chance: 0.25, mult: 2.5 }, mode: 'support', focus: null },
      ],
    },
    cannon: {
      id: 'cannon', name: '대포탑', color: '#ff8552', kind: 'shell', dtype: 'phys', cost: 100, hp: 150, noAir: true,
      blurb: '뭉친 적일수록 크게 터집니다. 공중은 못 맞히고 홀로 오는 적에겐 약합니다.',
      trait: { name: '밀집 포화', desc: '폭발에 휘말린 적 하나마다 피해 +12%, 최대 +60%.' },
      crowd: { per: 0.12, max: 0.6 },
      tiers: [
        { dmg: 16, cd: 1.5, range: 2.7, splash: 0.9 },
        { cost: 85, dmg: 27, cd: 1.4, range: 2.9, splash: 1.0 },
        { cost: 140, dmg: 44, cd: 1.3, range: 3.1, splash: 1.15 },
      ],
      specs: [
        { id: 'mortar', name: '천둥 박격포', color: '#ffb347', cost: 260,
          blurb: '아주 멀리 넓게 쏘고 기절시킵니다. 코앞의 적은 못 맞힙니다.',
          kind: 'mortar', dmg: 120, cd: 2.3, range: 5.2, minRange: 1.6, splash: 1.9, stun: 0.35 },
        { id: 'flame', name: '화염포', color: '#ff5a3c', cost: 260,
          blurb: '터진 자리에 3초간 불바다. 불은 마법이라 유령도 태웁니다.',
          dmg: 48, cd: 1.2, range: 3.2, splash: 1.25, pool: { dps: 26, dur: 3, r: 1.25 } },
      ],
    },
    frost: {
      id: 'frost', name: '서리탑', color: '#7fd8ff', kind: 'frost', dtype: 'magic', cost: 80, hp: 90,
      blurb: '주변 적을 느리게 하고, 한기가 쌓이면 얼려 버립니다.',
      trait: { name: '한기 누적', desc: '서리를 4번 맞은 적은 얼어붙습니다. 언 적은 물리 피해를 1.5배로 받습니다.' },
      tiers: [
        { dmg: 4, cd: 0.9, range: 2.4, splash: 0.7, slow: { pct: 0.30, dur: 1.5 }, chill: { need: 4, dur: 0.8 } },
        { cost: 70, dmg: 7, cd: 0.85, range: 2.6, splash: 0.8, slow: { pct: 0.38, dur: 1.8 }, chill: { need: 4, dur: 1.0 } },
        { cost: 120, dmg: 11, cd: 0.8, range: 2.8, splash: 0.9, slow: { pct: 0.45, dur: 2.0 }, chill: { need: 4, dur: 1.2 } },
      ],
      specs: [
        { id: 'freezer', name: '빙결 수정', color: '#b9ecff', cost: 220,
          blurb: '3번만 맞혀도 얼리고 1.6초 묶어 둡니다. 물리 탑과 찰떡.',
          dmg: 12, cd: 0.7, range: 3.0, splash: 1.0, slow: { pct: 0.5, dur: 2.0 }, chill: { need: 3, dur: 1.6 } },
        { id: 'blizzard', name: '눈보라', color: '#e6f7ff', cost: 220,
          blurb: '범위 안 모든 적을 계속 느리게 하고 피해를 주며 얼립니다.',
          kind: 'aura', dps: 16, range: 2.9, slow: { pct: 0.55, dur: 0.6 }, chill: { need: 4, dur: 1.0, rate: 1.0 } },
      ],
    },
    tesla: {
      id: 'tesla', name: '번개탑', color: '#c9a0ff', kind: 'chain', dtype: 'magic', cost: 140, hp: 90,
      blurb: '번개가 여러 적에게 튑니다. 공중도 맞히고 보호막을 빨리 벗깁니다.',
      trait: { name: '정전기', desc: '번개를 3번 맞은 적은 방전을 일으켜 주변에 피해를 줍니다. 느려진 적에겐 1.4배.' },
      static: { need: 3, pct: 0.8, r: 0.9 },
      tiers: [
        { dmg: 16, cd: 1.0, range: 2.5, chain: { count: 3, falloff: 0.75 } },
        { cost: 120, dmg: 27, cd: 0.95, range: 2.7, chain: { count: 4, falloff: 0.75 } },
        { cost: 190, dmg: 42, cd: 0.9, range: 2.9, chain: { count: 5, falloff: 0.75 } },
      ],
      specs: [
        { id: 'storm', name: '연쇄 폭풍', color: '#b48cff', cost: 320,
          blurb: '번개가 9마리까지 거의 약해지지 않고 튀며 방전을 터뜨립니다.',
          dmg: 44, cd: 0.8, range: 3.1, chain: { count: 9, falloff: 0.88 } },
        { id: 'overcharge', name: '과충전 코일', color: '#fff07a', cost: 320,
          blurb: '한 마리에게 벼락을 꽂고 0.5초 기절. 2번마다 방전합니다.',
          dmg: 380, cd: 1.6, range: 3.4, chain: { count: 2, falloff: 0.5 }, stun: 0.5, mode: 'strong',
          static: { need: 2, pct: 0.5, r: 1.1 } },
      ],
    },
    poison: {
      id: 'poison', name: '독탑', color: '#9be564', kind: 'glob', dtype: 'magic', cost: 100, hp: 90,
      blurb: '독이 3번까지 쌓여 계속 피해를 줍니다. 방어력과 보호막을 무시합니다.',
      trait: { name: '맹독', desc: '중독된 적은 치유받지 못합니다. 독은 방어력과 보호막을 그대로 통과합니다.' },
      tiers: [
        { dmg: 3, cd: 0.9, range: 2.5, poison: { dps: 10, dur: 4.5, max: 3 } },
        { cost: 95, dmg: 5, cd: 0.8, range: 2.7, poison: { dps: 17, dur: 4.5, max: 3 } },
        { cost: 150, dmg: 8, cd: 0.7, range: 2.9, poison: { dps: 26, dur: 4.5, max: 3 } },
      ],
      specs: [
        { id: 'plague', name: '역병 가마', color: '#b56bff', cost: 260,
          blurb: '중독된 적이 죽으면 주변으로 독이 번집니다. 떼에 강합니다.',
          dmg: 10, cd: 0.6, range: 3.0, poison: { dps: 40, dur: 5, max: 4, spread: 1.8 } },
        { id: 'corrode', name: '부식 가마', color: '#ffb02e', cost: 260,
          blurb: '적의 방어를 녹이고, 모든 피해를 25% 더 받게 합니다.',
          dmg: 10, cd: 0.6, range: 3.0, poison: { dps: 30, dur: 5, max: 3, vuln: 0.25 } },
      ],
    },
    gust: {
      id: 'gust', name: '돌풍탑', color: '#b8f2e6', kind: 'gust', dtype: 'magic', cost: 110, hp: 110,
      blurb: '피해 없이 적을 온 길로 되돌려 보냅니다. 시간을 벌고 다시 맞게 합니다.',
      trait: { name: '밀어내기', desc: '범위 안의 적을 뒤로 밀어냅니다. 한 번 밀린 적은 4초 동안 다시 밀리지 않고, 같은 적은 세 번째부터 밀릴 때마다 40%씩 덜 밀립니다. 공중의 적은 1.5배로 밀리고 잠시 땅에 떨어집니다.' },
      tiers: [
        { cd: 4.0, range: 2.0, push: 0.7, ground: 2.0 },
        { cost: 80, cd: 3.7, range: 2.2, push: 0.85, ground: 2.3 },
        { cost: 130, cd: 3.4, range: 2.4, push: 1.0, ground: 2.6 },
      ],
      specs: [
        { id: 'vortex', name: '회오리', color: '#9fb4ff', cost: 240,
          blurb: '적을 한 점으로 끌어모아 잠깐 묶습니다. 대포와 번개의 밥상.',
          kind: 'vortex', cd: 5.0, range: 2.7, pull: 0.75, pullMax: 1.6, root: 0.7, ground: 1.5 },
        { id: 'typhoon', name: '태풍', color: '#e0fbff', cost: 240,
          blurb: '더 세게 밀어내며 피해를 주고, 공중의 적을 오래 떨어뜨립니다.',
          cd: 3.6, range: 2.7, push: 1.5, dmg: 50, ground: 3.0 },
      ],
    },
    trap: {
      id: 'trap', name: '가시덫', color: '#c9d2e6', kind: 'trap', dtype: 'phys', cost: 60, onPath: true,
      blurb: '길 위에 깝니다. 밟고 지나가는 지상의 적 모두에게 피해를 줍니다.',
      trait: { name: '길 위 설치', desc: '탑 자리를 쓰지 않고, 바닥에 깔려 있어 적에게 공격받지 않습니다. 오래 머무는 적일수록 더 아프지만 단단한 적에겐 약합니다.' },
      tiers: [
        { dps: 18, range: 0.55 },
        { cost: 50, dps: 30, range: 0.55 },
        { cost: 85, dps: 46, range: 0.55 },
      ],
      specs: [
        { id: 'lava', name: '용암 구덩이', color: '#ff7a45', cost: 170,
          blurb: '마법 피해로 바뀌어 유령도 태웁니다. 지나간 뒤 2초 더 불탑니다.',
          dtype: 'magic', dps: 70, range: 0.55, burn: { dps: 30, dur: 2 } },
        { id: 'swamp', name: '끈끈이 늪', color: '#9bbf6a', cost: 170,
          blurb: '밟은 적을 60% 느리게 하고 2초간 피해를 20% 더 받게 합니다.',
          dtype: 'magic', dps: 24, range: 0.55, slow: { pct: 0.6, dur: 1.5 }, vuln: { pct: 0.2, dur: 2 } },
      ],
    },
    beacon: {
      id: 'beacon', name: '등불탑', color: '#ffd9a0', kind: 'buff', cost: 130, hp: 120,
      blurb: '공격하지 않고 둘레의 탑을 강하게 만듭니다. 효과는 겹치지 않습니다.',
      trait: { name: '빛의 가호', desc: '범위 안 탑의 피해를 올리고 받는 피해를 줄입니다. 빛 안에 들어온 유령은 물리 공격에도 맞습니다.' },
      tiers: [
        { range: 1.6, aura: { dmg: 0.12, guard: 0.2 } },
        { cost: 110, range: 1.6, aura: { dmg: 0.18, guard: 0.25 } },
        { cost: 170, range: 1.6, aura: { dmg: 0.25, guard: 0.3 } },
      ],
      specs: [
        { id: 'drum', name: '전쟁 북', color: '#ff6b6b', cost: 280,
          blurb: '둘레 탑의 피해와 공격 속도를 25%씩 올립니다.',
          range: 1.6, aura: { dmg: 0.25, spd: 0.25, guard: 0.3 } },
        { id: 'lantern', name: '황금 등불', color: '#ffd166', cost: 280,
          blurb: '더 넓게 비춥니다. 피해 +30%, 사거리 +12%, 골드 +30%.',
          range: 2.3, aura: { dmg: 0.3, range: 0.12, gold: 0.3, guard: 0.3 } },
      ],
    },
    mine: {
      id: 'mine', name: '별빛 광산', color: '#ffd166', kind: 'mine', cost: 90, hp: 110,
      blurb: '싸우지 않고 골드를 캡니다. 일찍 지을수록 이득이지만 그만큼 방어가 빕니다.',
      trait: { name: '채굴', desc: '웨이브가 끝날 때마다 골드를 벌어 옵니다. 길에서 먼 구석 자리에 지어도 됩니다.' },
      tiers: [
        { income: 14 },
        { cost: 75, income: 22 },
        { cost: 110, income: 32 },
      ],
      specs: [
        { id: 'gem', name: '보석 광맥', color: '#8ef0ff', cost: 220,
          blurb: '웨이브마다 58골드를 캡니다.',
          income: 58 },
        { id: 'bounty', name: '현상금 초소', color: '#ff9e6b', cost: 220,
          blurb: '웨이브마다 30골드. 2.6칸 안에서 쓰러진 적은 골드 +50%.',
          income: 30, range: 2.6, bounty: 0.5 },
      ],
    },
  };

  /* ---------------- 탑 내구도 ----------------
     tier[단계]와 spec은 기본 내구도에 곱하는 값. 내구도가 0이 되면 고장 나 웨이브가 끝날 때까지 멈춘다.
     regenAfter초 동안 맞지 않으면 초당 regen만큼(비율) 스스로 회복하고, 고장 난 탑은 쓴 골드의 repair만큼 내면 바로 고친다. */
  TD.DURABILITY = { tier: [1, 1.35, 1.7], spec: 2.2, regenAfter: 5, regen: 0.12, repair: 0.12 };

  /* ---------------- 확률 강화 ----------------
     탑마다 +10까지. chance[n]은 +n에서 +n+1로 오를 확률, bonus[n]은 +n일 때의 위력 보너스.
     dropFrom 이상에서 실패하면 한 단계 떨어진다. 실패할 때마다 그 탑의 다음 성공률이 pity만큼 오른다. */
  TD.PLUS = {
    max: 10,
    chance: [0.95, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.25, 0.2],
    bonus: [0, 0.08, 0.16, 0.25, 0.34, 0.44, 0.55, 0.68, 0.84, 1.02, 1.25],
    dropFrom: 5,
    pity: 0.05,
    cost: function (def, n) { return Math.round(def.cost * (0.3 + 0.1 * n)); },
  };

  /* ---------------- 적 ---------------- */
  TD.ENEMIES = {
    slime: { id: 'slime', name: '슬라임', color: '#5fd38a', hp: 1, speed: 1.1, gold: 5, radius: 0.27,
      trait: '평범한 녀석. 떼로 몰려옵니다.' },
    runner: { id: 'runner', name: '날쌘 슬라임', color: '#ffd24d', hp: 0.55, speed: 2.1, gold: 4, radius: 0.2,
      tag: '빠름', trait: '약하지만 아주 빠릅니다. 서리, 돌풍, 가시덫으로 발을 묶으세요.' },
    rock: { id: 'rock', name: '바위 슬라임', color: '#9aa7b8', hp: 2.3, speed: 0.75, gold: 9, radius: 0.31, armor: 1,
      tag: '방어력', trait: '껍질이 약한 공격을 튕겨냅니다. 독, 저격, 큰 한 방이 약점. 연사와 가시덫은 거의 안 통합니다.' },
    bat: { id: 'bat', name: '박쥐 슬라임', color: '#a98bff', hp: 0.8, speed: 1.5, gold: 6, radius: 0.23, flying: true,
      tag: '공중', trait: '날아다녀서 대포, 불바다, 가시덫이 닿지 않습니다. 돌풍으로 떨어뜨릴 수 있습니다.' },
    splitter: { id: 'splitter', name: '분열 슬라임', color: '#ff7eb6', hp: 2.0, speed: 0.9, gold: 7, radius: 0.34,
      split: { type: 'mini', count: 3 }, tag: '분열', trait: '죽으면 꼬마 셋으로 갈라집니다. 범위 공격이 좋습니다.' },
    mini: { id: 'mini', name: '꼬마 슬라임', color: '#ffa3cd', hp: 0.4, speed: 1.6, gold: 2, radius: 0.16,
      trait: '분열 슬라임과 보스가 뱉어내는 꼬마.' },
    shield: { id: 'shield', name: '방패 슬라임', color: '#4fc3d9', hp: 1.2, speed: 1.0, gold: 9, radius: 0.28,
      shield: { base: 4, per: 0.34 }, tag: '보호막',
      trait: '보호막이 공격을 횟수로 막아냅니다. 연사, 번개, 가시덫으로 빨리 벗기거나 독으로 뚫으세요. 큰 한 방은 낭비.' },
    ghost: { id: 'ghost', name: '유령 슬라임', color: '#dfe7ff', hp: 1.0, speed: 1.2, gold: 8, radius: 0.25, physImmune: true,
      tag: '물리 면역', trait: '화살, 대포, 가시덫 같은 물리 공격이 그대로 통과합니다. 마법 탑을 쓰거나 등불탑으로 비추세요.' },
    crystal: { id: 'crystal', name: '보석 슬라임', color: '#ff9d5c', hp: 2.2, speed: 0.85, gold: 10, radius: 0.29, magicResist: 0.85,
      tag: '마법 저항', trait: '서리, 번개, 독, 불 같은 마법 피해를 85% 막아냅니다. 화살, 대포, 가시덫 같은 물리 탑이 필요합니다.' },
    spitter: { id: 'spitter', name: '포격 슬라임', color: '#c8d94e', hp: 1.3, speed: 0.8, gold: 10, radius: 0.28,
      spit: { range: 2.6, every: 1.8, dmg: 8, per: 1.0 }, tag: '탑 공격',
      trait: '지나가면서 가까운 탑에 산성 침을 뱉어 고장 냅니다. 얼리거나 기절시키면 못 뱉습니다. 사거리 긴 탑으로 먼저 잡거나 튼튼한 탑을 앞에 세우세요.' },
    bomber: { id: 'bomber', name: '폭탄 슬라임', color: '#676d86', hp: 1.5, speed: 1.0, gold: 9, radius: 0.29,
      bomb: { radius: 1.3, dmg: 22, per: 1.8, enemyPct: 0.35 }, tag: '자폭',
      trait: '쓰러지면 폭발해 주변의 탑과 적 모두에게 피해를 줍니다. 탑에서 먼 곳이나 적 한가운데에서 터뜨리세요. 언 채로 쓰러지면 터지지 않습니다.' },
    healer: { id: 'healer', name: '치유 슬라임', color: '#f1eedd', hp: 1.3, speed: 1.0, gold: 10, radius: 0.27,
      heal: { pct: 0.05, radius: 1.7, every: 1.4 }, tag: '치유',
      trait: '주변 동료를 치료합니다(치유 슬라임끼리는 못 고칩니다). 중독된 적은 치료받지 못합니다. 저격수가 먼저 잡습니다.' },
    boss: { id: 'boss', name: '킹 슬라임', color: '#4d7cff', hp: 8, speed: 0.6, gold: 150, radius: 0.5,
      boss: true, lives: 10, tag: '보스', stomp: { radius: 1.6, every: 7, dmg: 22, per: 2.0 },
      trait: '5웨이브마다 등장. 둔화와 밀어내기가 덜 통하고 기절하거나 얼지 않습니다. 7초마다 땅을 내려찍어 주변 탑을 부숩니다. 화살탑의 집중 사격이 제격.' },
  };
  TD.ENEMY_ORDER = ['slime', 'runner', 'rock', 'bat', 'splitter', 'shield', 'ghost', 'crystal', 'healer', 'spitter', 'bomber', 'boss'];

  /* ---------------- 무한 모드 ----------------
     25웨이브 뒤로도 탑이 적을 잡을 수 있도록 성장 속도를 누그러뜨린다.
     growth: 적 체력에 웨이브마다 더 곱해지는 값 (기본 곡선 위에).
     ramp: 방어력, 보호막, 탑을 때리는 피해가 26웨이브부터 자라는 속도 (1이면 본편과 같음).
     finalHp, finalLives: 20웨이브마다 돌아오는 붉은 왕의 체력 배수와, 빠져나갔을 때 잃는 생명.
     무한 모드의 웨이브는 스스로 시작한다. 다 막으면 rest초 쉬고 다음 웨이브가 오고(이어하기 직후에는 restLong초),
     제한시간 안에 못 막으면 남은 적 위로 다음 웨이브가 겹쳐 온다.
     제한시간 = 마지막 적이 나오는 시각 + max(minTime, 길 길이 × pace). 보스 웨이브는 뒷부분이 bossTime배. */
  TD.ENDLESS = { growth: 1.02, ramp: 0.5, finalHp: 1.5, finalLives: 15,
    rest: 5, restLong: 12, pace: 0.7, minTime: 23, bossTime: 1.5 };

  // 무한 모드 웨이브의 제한시간(초). def는 TD.waveDef의 결과, len은 가장 긴 길의 길이(칸)
  TD.waveLimit = function (def, len) {
    const E = TD.ENDLESS;
    let last = 0;
    for (let i = 0; i < def.groups.length; i++) {
      const g = def.groups[i];
      last = Math.max(last, g.at + (g.count - 1) * g.gap);
    }
    return Math.ceil(last + Math.max(E.minTime, len * E.pace) * (def.boss ? E.bossTime : 1));
  };

  TD.hpBase = function (w) {
    const k = w - 1;
    let hp = 41 * (1 + 0.5 * k + 0.13 * k * k);
    if (w > TD.MAX_WAVE) hp *= Math.pow(TD.ENDLESS.growth, w - TD.MAX_WAVE);
    return hp;
  };

  // 웨이브에 따라 자라는 수치(방어력, 보호막, 탑 공격)에 쓰는 웨이브 값: 본편이 끝나면 천천히 자란다
  TD.lateWave = function (w) {
    return w <= TD.MAX_WAVE ? w : TD.MAX_WAVE + (w - TD.MAX_WAVE) * TD.ENDLESS.ramp;
  };

  // 밀어내기: 같은 적은 free번까지 온전히 밀리고, 그 뒤로는 밀릴 때마다 거리가 decay배로 줄어든다
  TD.PUSH = { free: 2, decay: 0.6 };

  /* ---------------- 웨이브: [종류, 수, 간격(초), 시작 시각(초)] ---------------- */
  const WAVES = [
    /* 1 */ [['slime', 8, 1.1, 0]],
    /* 2 */ [['slime', 12, 0.9, 0]],
    /* 3 */ [['slime', 8, 0.9, 0], ['runner', 6, 0.6, 5]],
    /* 4 */ [['runner', 10, 0.5, 0], ['slime', 10, 0.8, 3]],
    /* 5 */ [['slime', 8, 0.8, 0], ['boss', 1, 0, 6]],
    /* 6 */ [['rock', 5, 1.4, 0], ['slime', 12, 0.7, 2]],
    /* 7 */ [['bat', 12, 0.7, 0], ['slime', 8, 0.8, 4]],
    /* 8 */ [['splitter', 7, 1.3, 0], ['runner', 8, 0.5, 6]],
    /* 9 */ [['shield', 6, 1.3, 0], ['slime', 12, 0.7, 3]],
    /* 10 */ [['slime', 14, 0.5, 0], ['bat', 8, 0.6, 3], ['boss', 1, 0, 9]],
    /* 11 */ [['ghost', 8, 1.0, 0], ['slime', 14, 0.6, 2]],
    /* 12 */ [['slime', 16, 0.55, 0], ['healer', 4, 2.2, 1], ['rock', 6, 1.2, 5]],
    /* 13 */ [['crystal', 7, 1.2, 0], ['runner', 20, 0.35, 3]],
    /* 14 */ [['spitter', 5, 1.6, 0], ['rock', 8, 1.0, 2], ['bat', 10, 0.6, 6]],
    /* 15 */ [['splitter', 6, 1.2, 0], ['ghost', 8, 0.8, 3], ['boss', 1, 0, 8]],
    /* 16 */ [['bomber', 6, 1.4, 0], ['shield', 10, 0.9, 2], ['runner', 16, 0.35, 6]],
    /* 17 */ [['rock', 12, 0.8, 0], ['bat', 14, 0.5, 4], ['crystal', 6, 1.2, 6]],
    /* 18 */ [['slime', 30, 0.3, 0], ['healer', 5, 1.6, 2], ['ghost', 8, 0.8, 6], ['spitter', 4, 1.6, 4]],
    /* 19 */ [['crystal', 10, 0.9, 0], ['splitter', 10, 0.9, 3], ['bat', 12, 0.5, 6], ['bomber', 6, 1.2, 2]],
    /* 20 */ [['rock', 10, 0.8, 0], ['shield', 8, 0.9, 3], ['boss', 2, 6, 6], ['runner', 16, 0.3, 10]],
    /* 21 */ [['runner', 36, 0.22, 0], ['bat', 16, 0.4, 4], ['ghost', 10, 0.7, 6], ['spitter', 6, 1.4, 2]],
    /* 22 */ [['rock', 16, 0.6, 0], ['healer', 6, 1.3, 2], ['shield', 10, 0.8, 5], ['bomber', 8, 1.0, 3]],
    /* 23 */ [['splitter', 16, 0.6, 0], ['bat', 16, 0.4, 5], ['crystal', 10, 0.8, 6]],
    /* 24 */ [['slime', 26, 0.25, 0], ['rock', 10, 0.6, 3], ['ghost', 10, 0.7, 5], ['healer', 5, 1.3, 6], ['shield', 8, 0.8, 9], ['runner', 16, 0.3, 11], ['spitter', 5, 1.4, 4], ['bomber', 6, 1.2, 8]],
    /* 25 */ [['rock', 10, 0.7, 0], ['bat', 12, 0.5, 3], ['ghost', 8, 0.8, 5], ['crystal', 8, 0.8, 7], ['boss', 1, 0, 12, 'final']],
  ];

  // 판마다 두 종류가 '위협'으로 뽑혀 6웨이브부터 매번 섞여 나온다: [기본 수, 웨이브당 증가, 간격]
  TD.THREATS = {
    runner: [4, 0.6, 0.35], rock: [2, 0.3, 1.0], bat: [3, 0.35, 0.6], splitter: [2, 0.25, 1.1],
    shield: [2, 0.3, 1.0], ghost: [3, 0.3, 0.8], crystal: [2, 0.3, 1.0], healer: [1, 0.2, 1.6],
    spitter: [1, 0.22, 1.5], bomber: [2, 0.25, 1.2],
  };
  TD.THREAT_FROM = 6;

  TD.waveDef = function (w, threats) {
    let groups;
    let mult = 1;
    if (w <= WAVES.length) {
      groups = WAVES[w - 1];
    } else {
      // 무한 모드: 6~25 웨이브 구성을 반복하며 수가 늘어남
      const k = w - WAVES.length - 1;
      groups = WAVES[5 + (k % 20)];
      mult = 1 + 0.2 * (1 + Math.floor(k / 20));
    }
    const counts = {};
    const order = [];
    let boss = false;
    let final = false;
    const out = [];
    function add(type, n, gap, at, isFinal) {
      out.push({ type: type, count: n, gap: gap, at: at, final: isFinal });
      if (!counts[type]) { counts[type] = 0; order.push(type); }
      counts[type] += n;
    }
    const th = w >= TD.THREAT_FROM && threats ? threats : [];
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      const isBoss = g[0] === 'boss';
      let n = isBoss ? g[1] : Math.round(g[1] * mult);
      if (th.indexOf(g[0]) >= 0) n = Math.round(n * 1.4);
      add(g[0], n, g[2], g[3], g[4] === 'final');
      if (isBoss) boss = true;
      if (g[4] === 'final') final = true;
    }
    for (let i = 0; i < th.length; i++) {
      if (counts[th[i]]) continue;
      const d = TD.THREATS[th[i]];
      add(th[i], Math.round((d[0] + d[1] * Math.min(w, 30)) * mult), d[2], 2 + i * 3, false);
    }
    return { groups: out, counts: counts, order: order, boss: boss, final: final };
  };

  /* ---------------- 전술과 유물 ---------------- */
  TD.baseMods = function () {
    return {
      dmg: { arrow: 1, cannon: 1, frost: 1, tesla: 1, poison: 1, gust: 1, trap: 1 },
      cost: {}, cdMul: {},
      allDmg: 1, splash: 1, slowAdd: 0, slowDur: 1, chainAdd: 0,
      gold: 1, interest: 0, waveBonus: 0, buildCost: 1, upgCost: 1,
      range: 1, speed: 1, exec: 0, corpse: 0, crit: 0, bossDmg: 1,
      meteorCd: 1, meteorDmg: 1, freezeDur: 0, freezeCd: 1, sell: 0.7,
      focusRate: 1, focusMax: 0, crowdMul: 1, chillNeed: 0, frozenAll: false, staticMul: 1,
      poisonMax: 0, poisonDur: 1, pushDmg: 0, mineIncome: 1,
      eliteMax: 0, eliteBonus: 0, swarmMin: 0, swarmSpeed: 0, beaconRange: 0, beaconMul: 1,
      conduct: false, shatter: false, ember: 0, prism: false,
      plusChance: 0, plusCost: 1, plusNoDrop: false, plusDouble: 0,
      towerHp: 1, autoRepair: 0, repairCost: 1, thorns: 0,
    };
  };

  // doctrine: true 인 것은 '전술'. 판을 시작할 때 셋 중 하나를 고른다.
  TD.RELICS = [
    { id: 'd_archer', doctrine: true, name: '명사수 교범', icon: 'arrow', color: '#f2b84b',
      desc: '화살탑 건설·승급 비용 -20%. 집중 사격이 2배 빨리 쌓이고 한도가 +50%p 늘어납니다.',
      apply: function (m) { m.cost.arrow = 0.8; m.focusRate = 2; m.focusMax = 0.5; } },
    { id: 'd_artillery', doctrine: true, name: '포병 교범', icon: 'bomb', color: '#ff8552',
      desc: '대포탑 재장전 20% 단축. 밀집 포화 보너스가 2배(적 하나당 +24%, 최대 +120%).',
      apply: function (m) { m.cdMul.cannon = 0.8; m.crowdMul = 2; } },
    { id: 'd_frost', doctrine: true, name: '혹한 교범', icon: 'snow', color: '#7fd8ff',
      desc: '한기가 1번 덜 쌓여도 얼립니다. 언 적은 물리뿐 아니라 모든 피해를 1.5배로 받습니다.',
      apply: function (m) { m.chillNeed = 1; m.frozenAll = true; } },
    { id: 'd_storm', doctrine: true, name: '뇌운 교범', icon: 'bolt', color: '#c9a0ff',
      desc: '번개가 2마리 더 튀고, 정전기 방전 피해가 2배.',
      apply: function (m) { m.chainAdd += 2; m.staticMul = 2; } },
    { id: 'd_venom', doctrine: true, name: '독술 교범', icon: 'drop', color: '#9be564',
      desc: '독이 2번 더 쌓이고 50% 더 오래갑니다.',
      apply: function (m) { m.poisonMax = 2; m.poisonDur = 1.5; } },
    { id: 'd_trapper', doctrine: true, name: '덫 사냥꾼', icon: 'trap', color: '#c9d2e6',
      desc: '가시덫 건설·승급 비용 -30%, 가시덫 피해 +30%.',
      apply: function (m) { m.cost.trap = 0.7; m.dmg.trap *= 1.3; } },
    { id: 'd_wind', doctrine: true, name: '바람길 교범', icon: 'wind', color: '#b8f2e6',
      desc: '돌풍탑 재사용 25% 단축. 밀려나거나 끌려간 적은 최대 체력의 3%를 잃습니다(보스 0.6%).',
      apply: function (m) { m.cdMul.gust = 0.75; m.pushDmg = 0.03; } },
    { id: 'd_gold', doctrine: true, name: '황금 교범', icon: 'coin', color: '#ffd166',
      desc: '시작 골드 +100, 별빛 광산 수입 +50%.',
      apply: function (m) { m.mineIncome = 1.5; }, pick: function (g) { g.gold += 100; } },
    { id: 'd_elite', doctrine: true, name: '소수 정예', icon: 'star', color: '#ffe066',
      desc: '세운 탑이 8개 이하인 동안 모든 탑의 피해 +45% (가시덫과 광산도 셉니다).',
      apply: function (m) { m.eliteMax = 8; m.eliteBonus = 0.45; } },
    { id: 'd_swarm', doctrine: true, name: '인해전술', icon: 'hammer', color: '#d9a066',
      desc: '탑 건설 비용 -15%. 세운 탑이 12개 이상이면 모든 탑의 공격 속도 +20%.',
      apply: function (m) { m.buildCost *= 0.85; m.swarmMin = 12; m.swarmSpeed = 0.2; } },
    { id: 'd_light', doctrine: true, name: '등불지기', icon: 'sun', color: '#ffd9a0',
      desc: '등불탑이 0.8칸 더 넓게 비추고 효과가 1.4배.',
      apply: function (m) { m.beaconRange = 0.8; m.beaconMul = 1.4; } },
    { id: 'd_skill', doctrine: true, name: '별의 술사', icon: 'meteor', color: '#ff9e6b',
      desc: '유성과 빙결 대기시간 -45%, 유성 피해 +50%.',
      apply: function (m) { m.meteorCd *= 0.55; m.freezeCd *= 0.55; m.meteorDmg *= 1.5; } },

    { id: 'd_gamble', doctrine: true, name: '승부사', icon: 'dice', color: '#ff8fd0',
      desc: '확률 강화 비용 -40%. 성공하면 25% 확률로 한 단계가 더 오릅니다.',
      apply: function (m) { m.plusCost *= 0.6; m.plusDouble = 0.25; } },

    { id: 'd_fort', doctrine: true, name: '철벽 교범', icon: 'shield', color: '#9fb4ff',
      desc: '탑 내구도 2배. 고장 난 탑이 8초 뒤 스스로 복구됩니다.',
      apply: function (m) { m.towerHp *= 2; m.autoRepair = 8; } },

    { id: 'plating', name: '강철 판금', icon: 'shield', color: '#b8c4d6', desc: '탑 내구도 +60%',
      apply: function (m) { m.towerHp *= 1.6; } },
    { id: 'thorns', name: '가시 갑옷', icon: 'trap', color: '#ff9e6b', desc: '탑을 공격한 적은 준 피해의 5배를 그대로 돌려받습니다',
      apply: function (m) { m.thorns = 5; } },
    { id: 'mechanic', name: '떠돌이 수리공', icon: 'hammer', color: '#8fd3c8', desc: '고장 난 탑을 골드 없이 고칩니다',
      apply: function (m) { m.repairCost = 0; } },
    { id: 'lucky', name: '행운의 부적', icon: 'dice', color: '#ffe066', desc: '확률 강화 성공률 +10%p',
      apply: function (m) { m.plusChance += 0.1; } },
    { id: 'anvil', name: '단단한 모루', icon: 'hammer', color: '#c9d2e6', desc: '확률 강화에 실패해도 단계가 떨어지지 않습니다',
      apply: function (m) { m.plusNoDrop = true; } },
    { id: 'sharp', name: '날 선 화살촉', icon: 'arrow', color: '#f2b84b', desc: '화살탑 피해 +30%',
      apply: function (m) { m.dmg.arrow *= 1.3; } },
    { id: 'powder', name: '화약 한 통', icon: 'bomb', color: '#ff8552', desc: '대포탑 피해 +15%, 폭발 범위 +20%',
      apply: function (m) { m.dmg.cannon *= 1.15; m.splash *= 1.2; } },
    { id: 'permafrost', name: '만년설 조각', icon: 'snow', color: '#7fd8ff', desc: '둔화 효과 +12%p, 둔화 지속 +50%',
      apply: function (m) { m.slowAdd += 0.12; m.slowDur *= 1.5; } },
    { id: 'rod', name: '피뢰침', icon: 'bolt', color: '#c9a0ff', desc: '번개가 2마리 더 튑니다',
      apply: function (m) { m.chainAdd += 2; } },
    { id: 'venom', name: '농축 독액', icon: 'drop', color: '#9be564', desc: '독 피해 +35%',
      apply: function (m) { m.dmg.poison *= 1.35; } },
    { id: 'whet', name: '숫돌', icon: 'trap', color: '#c9d2e6', desc: '가시덫 피해 +35%',
      apply: function (m) { m.dmg.trap *= 1.35; } },
    { id: 'conduct', name: '전도성 점액', icon: 'bolt', color: '#b7f06a', desc: '중독된 적이 번개를 맞으면 독이 주변 적에게 번집니다',
      apply: function (m) { m.conduct = true; } },
    { id: 'shatter', name: '유리 심장', icon: 'snow', color: '#d6f3ff', desc: '언 채로 쓰러진 적은 얼음 파편으로 터져 주변에 피해와 한기를 줍니다',
      apply: function (m) { m.shatter = true; } },
    { id: 'ember', name: '불씨 화살', icon: 'arrow', color: '#ff7a45', desc: '화살이 20% 확률로 적을 3초간 불태웁니다 (마법 피해)',
      apply: function (m) { m.ember = 0.2; } },
    { id: 'prism', name: '프리즘', icon: 'star', color: '#e3b6ff', desc: '유령의 물리 면역과 보석 슬라임의 마법 저항을 절반 무시합니다',
      apply: function (m) { m.prism = true; } },
    { id: 'midas', name: '황금 손길', icon: 'coin', color: '#ffd166', desc: '처치 골드 +20%',
      apply: function (m) { m.gold *= 1.2; } },
    { id: 'bank', name: '별빛 금고', icon: 'coin', color: '#ffe9a8', desc: '웨이브가 끝나면 가진 골드의 6%를 이자로 받습니다 (최대 60)',
      apply: function (m) { m.interest += 0.06; } },
    { id: 'bounty', name: '전리품 자루', icon: 'coin', color: '#e8b04a', desc: '웨이브 완료 보너스 +40 골드',
      apply: function (m) { m.waveBonus += 40; } },
    { id: 'wall', name: '수정 보호막', icon: 'shield', color: '#ff8fa3', desc: '생명 +6',
      apply: function () {}, pick: function (g) { g.lives += 6; g.maxLives += 6; } },
    { id: 'architect', name: '숙련된 목수', icon: 'hammer', color: '#d9a066', desc: '탑 건설 비용 -12%',
      apply: function (m) { m.buildCost *= 0.88; } },
    { id: 'smith', name: '대장장이의 망치', icon: 'hammer', color: '#b8c4d6', desc: '승급과 각성 비용 -15%',
      apply: function (m) { m.upgCost *= 0.85; } },
    { id: 'scope', name: '망원경', icon: 'scope', color: '#8fd3c8', desc: '모든 탑의 사거리 +10%',
      apply: function (m) { m.range *= 1.1; } },
    { id: 'horn', name: '전투 나팔', icon: 'fast', color: '#ffb86b', desc: '모든 탑의 공격 속도 +10%',
      apply: function (m) { m.speed *= 1.1; } },
    { id: 'exec', name: '처형 선고', icon: 'skull', color: '#e06c75', desc: '체력이 12% 아래로 떨어진 적은 즉시 쓰러집니다 (보스 제외)',
      apply: function (m) { m.exec = 0.12; } },
    { id: 'corpse', name: '불안정한 점액', icon: 'bomb', color: '#7be07b', desc: '쓰러진 적이 25% 확률로 터져 주변에 피해를 줍니다',
      apply: function (m) { m.corpse = 0.25; } },
    { id: 'meteor', name: '별똥별 부적', icon: 'meteor', color: '#ff9e6b', desc: '유성 대기시간 -35%, 피해 +40%',
      apply: function (m) { m.meteorCd *= 0.65; m.meteorDmg *= 1.4; } },
    { id: 'chill', name: '얼음 심장', icon: 'snow', color: '#a9e4ff', desc: '빙결 지속 +1.5초, 대기시간 -20%',
      apply: function (m) { m.freezeDur += 1.5; m.freezeCd *= 0.8; } },
    { id: 'recycle', name: '되팔이 장인', icon: 'recycle', color: '#9ad1a3', desc: '탑을 팔면 쓴 골드를 전부 돌려받습니다',
      apply: function (m) { m.sell = 1; } },
    { id: 'dice', name: '행운의 주사위', icon: 'star', color: '#ffe066', desc: '모든 공격이 12% 확률로 2배 피해',
      apply: function (m) { m.crit += 0.12; } },
    { id: 'hunter', name: '거인 사냥꾼', icon: 'scope', color: '#ff7b7b', desc: '보스에게 주는 피해 +30%',
      apply: function (m) { m.bossDmg *= 1.3; } },
  ];

  /* ---------------- 맵 ---------------- */
  // paths: 칸 좌표 [열, 행]의 꺾이는 지점. 시작은 맵 밖(-1), 끝은 수정이 놓인 칸.
  TD.MAPS = [
    {
      id: 'forest', name: '달빛 숲길', tag: '입문', hp: 1.0,
      note: '길이 길고 굽이져 탑을 세울 자리가 넉넉합니다.',
      theme: { grassA: '#1f4a3c', grassB: '#234f40', outer: '#12281f', path: '#b8a585', edge: '#7c6a50', tree: '#2e6b4a' },
      paths: [[[-1, 1], [2, 1], [2, 7], [6, 7], [6, 1], [9, 1], [9, 7], [11, 7]]],
      blocked: [[4, 4, 'pond'], [0, 5, 'rock'], [11, 3, 'tree'], [4, 0, 'tree'], [8, 8, 'rock']],
    },
    {
      id: 'zigzag', name: '굽이 고개', tag: '입문', hp: 1.25,
      note: '길이 가로로 다섯 번 굽이칩니다. 탑 하나가 두 길을 겨누지만 자리는 좁고 길어 가시덫이 빛납니다.',
      theme: { grassA: '#3a4a2a', grassB: '#3f502d', outer: '#1c2414', path: '#c2b280', edge: '#857a52', tree: '#5b7a35' },
      paths: [[[-1, 0], [10, 0], [10, 2], [1, 2], [1, 4], [10, 4], [10, 6], [1, 6], [1, 8], [11, 8]]],
      blocked: [[5, 1, 'rock'], [0, 3, 'tree'], [6, 5, 'pond'], [11, 3, 'tree'], [3, 7, 'rock']],
    },
    {
      id: 'twin', name: '쌍둥이 오솔길', tag: '보통', hp: 1.0,
      note: '두 갈래에서 번갈아 몰려와 가운데에서 합쳐집니다.',
      theme: { grassA: '#1d4548', grassB: '#214b4d', outer: '#10262a', path: '#b3a892', edge: '#766c5b', tree: '#2b6a66' },
      paths: [
        [[-1, 1], [3, 1], [3, 4], [6, 4], [6, 1], [9, 1], [9, 7], [11, 7]],
        [[-1, 7], [3, 7], [3, 4], [6, 4], [6, 1], [9, 1], [9, 7], [11, 7]],
      ],
      blocked: [[5, 6, 'pond'], [6, 6, 'pond'], [0, 4, 'rock'], [11, 0, 'tree'], [7, 8, 'rock']],
    },
    {
      id: 'spiral', name: '소용돌이 언덕', tag: '보통', hp: 1.45,
      note: '아주 긴 나선길. 안쪽 자리는 길을 여러 번 겨눌 수 있지만 적도 훨씬 튼튼합니다.',
      theme: { grassA: '#2b3a5c', grassB: '#2f4063', outer: '#161f38', path: '#b9a9c9', edge: '#7a6c8f', tree: '#4a5fa0' },
      paths: [[[-1, 0], [11, 0], [11, 8], [0, 8], [0, 2], [9, 2], [9, 6], [2, 6], [2, 4], [7, 4]]],
      blocked: [[5, 1, 'rock'], [10, 4, 'tree'], [4, 7, 'rock'], [1, 5, 'tree']],
    },
    {
      id: 'knot', name: '매듭길', tag: '보통', hp: 1.3,
      note: '길이 한 번 스스로를 가로지릅니다. 고리 안쪽과 교차점 둘레가 명당입니다.',
      theme: { grassA: '#3c2f4f', grassB: '#423356', outer: '#1f182b', path: '#c7b0c9', edge: '#84708a', tree: '#7a4f9a' },
      paths: [[[-1, 5], [7, 5], [7, 1], [3, 1], [3, 7], [11, 7]]],
      blocked: [[5, 3, 'pond'], [0, 2, 'tree'], [10, 3, 'rock'], [9, 5, 'tree'], [1, 8, 'rock']],
    },
    {
      id: 'stairs', name: '달빛 계단', tag: '보통', hp: 0.85,
      note: '계단처럼 꺾이며 내려오는 짧은 길. 모퉁이마다 좋은 자리가 있지만 지나가는 시간이 짧습니다.',
      theme: { grassA: '#35506b', grassB: '#3a5672', outer: '#1a2a3a', path: '#d5dde8', edge: '#8c98a8', tree: '#6fa0c8' },
      paths: [[[-1, 0], [2, 0], [2, 2], [4, 2], [4, 4], [6, 4], [6, 6], [8, 6], [8, 8], [11, 8]]],
      blocked: [[7, 1, 'pond'], [8, 1, 'pond'], [0, 5, 'rock'], [2, 7, 'tree'], [11, 4, 'tree'], [10, 0, 'rock']],
    },
    {
      id: 'fork', name: '갈림 강', tag: '고수', hp: 0.6,
      note: '들어온 적이 위아래 두 갈래로 나뉘었다가 다시 만납니다. 갈래마다 따로 막을지, 합쳐지는 곳에 몰지 정해야 합니다.',
      theme: { grassA: '#1c3f52', grassB: '#20455a', outer: '#0f2430', path: '#a9b8c2', edge: '#6c7b86', tree: '#2f6f8a' },
      paths: [
        [[-1, 4], [2, 4], [2, 1], [8, 1], [8, 4], [11, 4]],
        [[-1, 4], [2, 4], [2, 7], [8, 7], [8, 4], [11, 4]],
      ],
      blocked: [[5, 4, 'pond'], [0, 0, 'tree'], [10, 7, 'rock'], [5, 8, 'tree'], [11, 1, 'rock']],
    },
    {
      id: 'gorge', name: '바람 협곡', tag: '고수', hp: 0.85,
      note: '길이 짧아 숨 돌릴 틈이 없습니다. 자리 하나하나가 소중합니다.',
      theme: { grassA: '#4a3b2f', grassB: '#503f31', outer: '#261d17', path: '#cdb68c', edge: '#8c7550', tree: '#a8652f' },
      paths: [[[-1, 4], [3, 4], [3, 1], [8, 1], [8, 7], [11, 7]]],
      blocked: [[5, 4, 'rock'], [1, 2, 'tree'], [10, 3, 'pond'], [10, 4, 'pond'], [0, 6, 'rock'], [5, 7, 'tree']],
    },
    {
      id: 'pincer', name: '협공 분지', tag: '고수', hp: 0.52,
      note: '왼쪽과 오른쪽에서 동시에 밀려와 한가운데의 수정을 노립니다. 두 전선을 함께 지켜야 합니다.',
      theme: { grassA: '#4a2c2c', grassB: '#503030', outer: '#261616', path: '#d0b0a0', edge: '#8c6b5e', tree: '#a04a3a' },
      paths: [
        [[-1, 1], [3, 1], [3, 7], [6, 7], [6, 4]],
        [[12, 7], [9, 7], [9, 1], [6, 1], [6, 4]],
      ],
      blocked: [[1, 4, 'rock'], [11, 4, 'rock'], [4, 4, 'pond'], [8, 4, 'pond'], [0, 8, 'tree'], [11, 0, 'tree']],
    },
  ];
})(globalThis.TD = globalThis.TD || {});
