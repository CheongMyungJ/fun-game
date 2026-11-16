/* 별빛 방어선 — 게임 데이터: 탑, 적, 웨이브, 유물, 맵 */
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
    { id: 'close', name: '가까운 적' },
  ];

  /* ---------------- 탑 ---------------- */
  TD.TOWER_ORDER = ['arrow', 'cannon', 'frost', 'tesla', 'poison', 'beacon'];

  TD.TOWERS = {
    arrow: {
      id: 'arrow', name: '화살탑', color: '#f2b84b', kind: 'bolt', cost: 50,
      blurb: '싸고 빠른 단일 공격. 공중의 적도 맞힙니다.',
      tiers: [
        { dmg: 8, cd: 0.55, range: 2.6 },
        { cost: 45, dmg: 13, cd: 0.5, range: 2.8 },
        { cost: 80, dmg: 20, cd: 0.45, range: 3.0 },
      ],
      specs: [
        { id: 'rapid', name: '속사 노포', color: '#ffd86b', cost: 180,
          blurb: '숨 쉴 틈 없는 연사. 단단한 적에겐 약합니다.',
          dmg: 17, cd: 0.14, range: 3.1 },
        { id: 'sniper', name: '별빛 저격수', color: '#fff3c4', cost: 180,
          blurb: '아주 먼 거리에서 방어를 무시하는 한 발. 25% 치명타.',
          kind: 'beam', dmg: 240, cd: 1.9, range: 6.5, pierce: true,
          crit: { chance: 0.25, mult: 2.5 }, mode: 'strong' },
      ],
    },
    cannon: {
      id: 'cannon', name: '대포탑', color: '#ff8552', kind: 'shell', cost: 100, noAir: true,
      blurb: '폭발로 뭉친 적을 한꺼번에. 공중은 못 맞힙니다.',
      tiers: [
        { dmg: 20, cd: 1.5, range: 2.7, splash: 0.9 },
        { cost: 85, dmg: 34, cd: 1.4, range: 2.9, splash: 1.0 },
        { cost: 140, dmg: 55, cd: 1.3, range: 3.1, splash: 1.15 },
      ],
      specs: [
        { id: 'mortar', name: '천둥 박격포', color: '#ffb347', cost: 260,
          blurb: '아주 멀리, 아주 넓게. 맞은 적은 잠깐 기절합니다.',
          kind: 'mortar', dmg: 150, cd: 2.3, range: 5.2, splash: 1.9, stun: 0.35 },
        { id: 'flame', name: '화염포', color: '#ff5a3c', cost: 260,
          blurb: '터진 자리에 3초 동안 불바다를 남깁니다.',
          dmg: 60, cd: 1.2, range: 3.2, splash: 1.25, pool: { dps: 35, dur: 3, r: 1.25 } },
      ],
    },
    frost: {
      id: 'frost', name: '서리탑', color: '#7fd8ff', kind: 'frost', cost: 80,
      blurb: '맞은 자리 주변의 적을 느리게 만듭니다.',
      tiers: [
        { dmg: 4, cd: 0.9, range: 2.4, splash: 0.7, slow: { pct: 0.30, dur: 1.5 } },
        { cost: 70, dmg: 7, cd: 0.85, range: 2.6, splash: 0.8, slow: { pct: 0.38, dur: 1.8 } },
        { cost: 120, dmg: 11, cd: 0.8, range: 2.8, splash: 0.9, slow: { pct: 0.45, dur: 2.0 } },
      ],
      specs: [
        { id: 'freezer', name: '빙결 수정', color: '#b9ecff', cost: 220,
          blurb: '20% 확률로 적을 꽁꽁 얼립니다. 언 적은 대포에 1.5배 피해.',
          dmg: 30, cd: 0.7, range: 3.0, splash: 1.0, slow: { pct: 0.5, dur: 2.0 },
          freeze: { chance: 0.2, dur: 1.1 } },
        { id: 'blizzard', name: '눈보라', color: '#e6f7ff', cost: 220,
          blurb: '범위 안의 모든 적을 계속 느리게 하며 피해를 줍니다.',
          kind: 'aura', dps: 28, range: 2.9, slow: { pct: 0.55, dur: 0.6 } },
      ],
    },
    tesla: {
      id: 'tesla', name: '번개탑', color: '#c9a0ff', kind: 'chain', cost: 140,
      blurb: '번개가 여러 적에게 튑니다. 느려진 적에게 1.4배 피해.',
      tiers: [
        { dmg: 18, cd: 1.0, range: 2.5, chain: { count: 3, falloff: 0.75 } },
        { cost: 120, dmg: 30, cd: 0.95, range: 2.7, chain: { count: 4, falloff: 0.75 } },
        { cost: 190, dmg: 46, cd: 0.9, range: 2.9, chain: { count: 5, falloff: 0.75 } },
      ],
      specs: [
        { id: 'storm', name: '연쇄 폭풍', color: '#b48cff', cost: 320,
          blurb: '번개가 9마리까지 거의 약해지지 않고 튑니다.',
          dmg: 58, cd: 0.8, range: 3.1, chain: { count: 9, falloff: 0.88 } },
        { id: 'overcharge', name: '과충전 코일', color: '#fff07a', cost: 320,
          blurb: '한 마리에게 벼락을 내리꽂고 0.5초 기절시킵니다.',
          dmg: 400, cd: 1.6, range: 3.4, chain: { count: 2, falloff: 0.5 }, stun: 0.5, mode: 'strong' },
      ],
    },
    poison: {
      id: 'poison', name: '독탑', color: '#9be564', kind: 'glob', cost: 110,
      blurb: '독이 3번까지 쌓여 계속 피해를 줍니다. 방어 무시.',
      tiers: [
        { dmg: 3, cd: 1.1, range: 2.5, poison: { dps: 10, dur: 4, max: 3 } },
        { cost: 95, dmg: 5, cd: 1.0, range: 2.7, poison: { dps: 17, dur: 4, max: 3 } },
        { cost: 150, dmg: 8, cd: 0.9, range: 2.9, poison: { dps: 26, dur: 4, max: 3 } },
      ],
      specs: [
        { id: 'plague', name: '역병 가마', color: '#b56bff', cost: 260,
          blurb: '독에 걸린 적이 죽으면 주변으로 독이 번집니다.',
          dmg: 10, cd: 0.8, range: 3.0, poison: { dps: 40, dur: 4.5, max: 4, spread: 1.5 } },
        { id: 'corrode', name: '부식 가마', color: '#ffb02e', cost: 260,
          blurb: '적의 방어를 녹여 없애고, 모든 피해를 25% 더 받게 합니다.',
          dmg: 10, cd: 0.8, range: 3.0, poison: { dps: 30, dur: 4.5, max: 3, vuln: 0.25 } },
      ],
    },
    beacon: {
      id: 'beacon', name: '등불탑', color: '#ffd9a0', kind: 'buff', cost: 130,
      blurb: '공격하지 않고 둘레의 탑을 강하게 만듭니다. 효과는 겹치지 않습니다.',
      tiers: [
        { range: 1.6, aura: { dmg: 0.12 } },
        { cost: 110, range: 1.6, aura: { dmg: 0.18 } },
        { cost: 170, range: 1.6, aura: { dmg: 0.25 } },
      ],
      specs: [
        { id: 'drum', name: '전쟁 북', color: '#ff6b6b', cost: 280,
          blurb: '둘레 탑의 피해와 공격 속도를 25%씩 올립니다.',
          range: 1.6, aura: { dmg: 0.25, spd: 0.25 } },
        { id: 'lantern', name: '황금 등불', color: '#ffd166', cost: 280,
          blurb: '더 넓게 비춥니다. 피해 +30%, 사거리 +12%, 처치 골드 +30%.',
          range: 2.3, aura: { dmg: 0.3, range: 0.12, gold: 0.3 } },
      ],
    },
  };

  /* ---------------- 적 ---------------- */
  TD.ENEMIES = {
    slime: { id: 'slime', name: '슬라임', color: '#5fd38a', hp: 1, speed: 1.1, gold: 5, radius: 0.27,
      trait: '평범한 녀석. 떼로 몰려옵니다.' },
    runner: { id: 'runner', name: '날쌘 슬라임', color: '#ffd24d', hp: 0.55, speed: 2.1, gold: 4, radius: 0.2,
      trait: '약하지만 아주 빠릅니다. 서리탑으로 발을 묶으세요.' },
    rock: { id: 'rock', name: '바위 슬라임', color: '#9aa7b8', hp: 2.3, speed: 0.75, gold: 9, radius: 0.31, armor: 1,
      trait: '단단한 껍질이 약한 공격을 튕겨냅니다. 독이나 큰 한 방이 약점.' },
    bat: { id: 'bat', name: '박쥐 슬라임', color: '#a98bff', hp: 0.8, speed: 1.5, gold: 6, radius: 0.23, flying: true,
      trait: '날아다녀서 대포와 불바다가 닿지 않습니다.' },
    splitter: { id: 'splitter', name: '분열 슬라임', color: '#ff7eb6', hp: 2.0, speed: 0.9, gold: 7, radius: 0.34,
      split: { type: 'mini', count: 3 }, trait: '죽으면 꼬마 셋으로 갈라집니다.' },
    mini: { id: 'mini', name: '꼬마 슬라임', color: '#ffa3cd', hp: 0.4, speed: 1.6, gold: 2, radius: 0.16,
      trait: '분열 슬라임과 보스가 뱉어내는 꼬마.' },
    healer: { id: 'healer', name: '치유 슬라임', color: '#f1eedd', hp: 1.5, speed: 1.0, gold: 10, radius: 0.27,
      heal: { pct: 0.07, radius: 1.7, every: 1.4 }, trait: '주변 동료를 계속 치료합니다. 먼저 잡으세요.' },
    boss: { id: 'boss', name: '킹 슬라임', color: '#4d7cff', hp: 8, speed: 0.6, gold: 150, radius: 0.5,
      boss: true, lives: 10, trait: '5웨이브마다 등장. 둔화가 절반만 통하고 기절하지 않습니다.' },
  };
  TD.ENEMY_ORDER = ['slime', 'runner', 'rock', 'bat', 'splitter', 'healer', 'boss'];

  TD.hpBase = function (w) {
    const k = w - 1;
    let hp = 34 * (1 + 0.5 * k + 0.11 * k * k);
    if (w > TD.MAX_WAVE) hp *= Math.pow(1.09, w - TD.MAX_WAVE);
    return hp;
  };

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
    /* 9 */ [['rock', 9, 1.1, 0], ['runner', 14, 0.45, 4]],
    /* 10 */ [['slime', 14, 0.5, 0], ['bat', 8, 0.6, 3], ['boss', 1, 0, 9]],
    /* 11 */ [['slime', 18, 0.55, 0], ['healer', 5, 2.0, 1]],
    /* 12 */ [['bat', 16, 0.5, 0], ['rock', 8, 1.2, 2]],
    /* 13 */ [['runner', 26, 0.3, 0], ['splitter', 7, 1.2, 3]],
    /* 14 */ [['rock', 12, 0.9, 0], ['healer', 6, 1.6, 2], ['slime', 12, 0.6, 6]],
    /* 15 */ [['bat', 12, 0.5, 0], ['splitter', 6, 1.2, 2], ['boss', 1, 0, 8]],
    /* 16 */ [['splitter', 12, 0.9, 0], ['runner', 16, 0.35, 5]],
    /* 17 */ [['rock', 16, 0.8, 0], ['bat', 14, 0.5, 5]],
    /* 18 */ [['slime', 34, 0.3, 0], ['healer', 8, 1.2, 2]],
    /* 19 */ [['rock', 10, 0.9, 0], ['splitter', 10, 0.9, 3], ['healer', 5, 1.5, 4], ['bat', 12, 0.5, 6]],
    /* 20 */ [['rock', 10, 0.8, 0], ['boss', 2, 6, 6], ['runner', 20, 0.3, 10]],
    /* 21 */ [['runner', 40, 0.22, 0], ['bat', 16, 0.4, 4]],
    /* 22 */ [['rock', 20, 0.6, 0], ['healer', 10, 1.0, 2]],
    /* 23 */ [['splitter', 18, 0.6, 0], ['bat', 18, 0.4, 5]],
    /* 24 */ [['slime', 30, 0.25, 0], ['rock', 14, 0.6, 3], ['healer', 8, 1.0, 5], ['runner', 20, 0.3, 10]],
    /* 25 */ [['rock', 12, 0.7, 0], ['bat', 14, 0.5, 3], ['splitter', 10, 0.8, 6], ['boss', 1, 0, 12, 'final']],
  ];

  TD.waveDef = function (w) {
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
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      const isBoss = g[0] === 'boss';
      const n = isBoss ? g[1] : Math.round(g[1] * mult);
      out.push({ type: g[0], count: n, gap: g[2], at: g[3], final: g[4] === 'final' });
      if (!counts[g[0]]) { counts[g[0]] = 0; order.push(g[0]); }
      counts[g[0]] += n;
      if (isBoss) boss = true;
      if (g[4] === 'final') final = true;
    }
    return { groups: out, counts: counts, order: order, boss: boss, final: final };
  };

  /* ---------------- 유물 ---------------- */
  TD.baseMods = function () {
    return {
      dmg: { arrow: 1, cannon: 1, frost: 1, tesla: 1, poison: 1 },
      allDmg: 1, splash: 1, slowAdd: 0, slowDur: 1, chainAdd: 0,
      gold: 1, interest: 0, waveBonus: 0, buildCost: 1, upgCost: 1,
      range: 1, speed: 1, exec: 0, corpse: 0, crit: 0, bossDmg: 1,
      meteorCd: 1, meteorDmg: 1, freezeDur: 0, freezeCd: 1, sell: 0.7,
    };
  };

  TD.RELICS = [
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
    { id: 'smith', name: '대장장이의 망치', icon: 'hammer', color: '#b8c4d6', desc: '강화와 각성 비용 -15%',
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
      id: 'gorge', name: '바람 협곡', tag: '고수', hp: 0.85,
      note: '길이 짧아 숨 돌릴 틈이 없습니다. 자리 하나하나가 소중합니다.',
      theme: { grassA: '#4a3b2f', grassB: '#503f31', outer: '#261d17', path: '#cdb68c', edge: '#8c7550', tree: '#a8652f' },
      paths: [[[-1, 4], [3, 4], [3, 1], [8, 1], [8, 7], [11, 7]]],
      blocked: [[5, 4, 'rock'], [1, 2, 'tree'], [10, 3, 'pond'], [10, 4, 'pond'], [0, 6, 'rock'], [5, 7, 'tree']],
    },
  ];
})(globalThis.TD = globalThis.TD || {});
