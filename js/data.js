/* 룰렛 디펜스 — 게임 데이터 (유닛, 몬스터, 군단, 전장, 유물, 시작 부대)
 * DOM에 의존하지 않는다. 브라우저와 Node(밸런스 시뮬레이션) 양쪽에서 로드된다. */
(function (root) {
  'use strict';
  const RD = (root.RD = root.RD || {});

  /* ───────── 전장 규격 ───────── */
  RD.COLS = 5;          // 레인 수
  RD.ROWS = 7;          // 세로 칸 수 (0 = 적 출현 쪽, 6 = 성문 바로 앞)
  RD.FIRST_ROW = 2;     // 이 줄부터 배치 가능 (0~1은 진입로)
  RD.BENCH = 5;         // 대기석 칸 수
  RD.TOTAL_WAVES = 10;
  RD.SPAWN_Y = -0.6;
  RD.GATE_Y = RD.ROWS + 0.2;

  /* ───────── 조정용 상수 ───────── */
  RD.TUNE = {
    gateHp: 20,
    baseCap: 4,
    maxCap: 10,
    capCost: (n) => 50 + 30 * n,       // n = 이미 구매한 횟수
    repairCost: 30,
    repairAmount: 3,
    rerollCost: (n) => 10 + 5 * n,     // n = 이번 준비 단계에서 새로고침한 횟수
    sellRatio: 0.6,
    relicCost: 100,
    waveBudget: (w) => 10 + 6 * w + 0.5 * w * w,
    clearBonus: (w) => 50 + 10 * w,
    lvHp: [1, 1.5, 2.2],
    lvAtk: [1, 1.45, 2.0],
    lv2Cost: 0.8,
    lv3Cost: 1.5,
    enrageAt: 110,                     // 초. 이후 남은 적이 광란해 성문으로 돌진
    monsterHp: 0.7,
    monsterAtk: 1,
    bounty: 1.3,                       // 처치 골드 배율
    waveHp: 0.04,                      // 웨이브마다 몬스터 체력 증가율
    waveAtk: 0.03,
    eliteHp: 3,
  };

  /* ───────── 아군 직업 ─────────
   * kind: melee | ranged | magic | heal
   * range: melee/ranged = 같은 레인 세로 거리, magic = 반경, heal = 주변 칸 수(체비쇼프) */
  RD.CLASSES = {
    sword: {
      name: '검사', icon: '⚔️', color: '#d9644f', role: '근접 딜러', cost: 50,
      hp: 180, atk: 24, interval: 0.9, range: 1.25, armor: 2, kind: 'melee', dmgType: 'phys',
      desc: '자기 레인의 가까운 적 하나를 벤다. 전열에 서는 든든한 딜러.',
      specs: ['berserker', 'blademaster'],
    },
    guard: {
      name: '수호기사', icon: '🛡️', color: '#5b8bd9', role: '탱커', cost: 60,
      hp: 360, atk: 9, interval: 1.2, range: 1.1, armor: 5, kind: 'melee', dmgType: 'phys',
      desc: '높은 체력과 방어력으로 레인을 틀어막는다. 화력은 낮다.',
      specs: ['thorn', 'taunt'],
    },
    archer: {
      name: '궁수', icon: '🏹', color: '#6bbf59', role: '원거리 딜러', cost: 55,
      hp: 85, atk: 14, interval: 0.75, range: 4.2, armor: 0, kind: 'ranged', dmgType: 'phys',
      desc: '자기 레인의 적을 멀리서 쏜다. 비행 적을 맞힐 수 있다. 몸이 약하다.',
      specs: ['sniper', 'volley'],
    },
    mage: {
      name: '마법사', icon: '🔮', color: '#9a6fe0', role: '광역 마법', cost: 70,
      hp: 75, atk: 28, interval: 1.7, range: 2.6, splash: 0.85, armor: 0, kind: 'magic', dmgType: 'magic',
      desc: '반경 안의 적에게 폭발하는 마법을 쏜다(옆 레인도 가능). 방어력을 무시한다.',
      specs: ['pyro', 'cryo'],
    },
    priest: {
      name: '사제', icon: '✨', color: '#e8c15a', role: '힐러', cost: 65,
      hp: 90, atk: 0, heal: 20, interval: 1.2, range: 1, armor: 0, kind: 'heal', dmgType: 'magic',
      desc: '주변 8칸(자신 포함)에서 가장 다친 아군을 치유한다. 공격하지 않는다.',
      specs: ['bishop', 'warden'],
    },
    lancer: {
      name: '창병', icon: '🔱', color: '#d9955b', role: '관통 근접', cost: 55,
      hp: 135, atk: 20, interval: 1.1, range: 2.25, armor: 1, kind: 'melee', dmgType: 'phys', pierce: true,
      desc: '앞 2칸을 꿰뚫어 그 안의 적을 모두 찌른다. 탱커 바로 뒤가 제자리.',
      specs: ['dragoon', 'phalanx'],
    },
    bard: {
      name: '음유시인', icon: '🎵', color: '#59bfb4', role: '지원', cost: 60,
      hp: 90, atk: 7, interval: 1.0, range: 3.2, armor: 0, kind: 'ranged', dmgType: 'phys',
      aura: { haste: 0.2 },
      desc: '주변 8칸 아군의 공격·치유 속도 +20%. 자신은 약한 원거리 공격을 한다.',
      specs: ['warsong', 'lullaby'],
    },
  };

  /* ───────── 3레벨 전직 ───────── */
  RD.SPECS = {
    berserker: { name: '광전사', icon: '🩸', desc: '공격 속도 +40%, 입힌 피해의 20%만큼 체력 회복.' },
    blademaster: { name: '검성', icon: '🌀', desc: '회전베기: 양옆 레인을 포함해 닿는 모든 적을 한 번에 벤다.' },
    thorn: { name: '가시방패', icon: '🌵', desc: '방어 +3. 근접 공격을 받으면 공격자에게 큰 반사 피해.' },
    taunt: { name: '도발 기사', icon: '📣', desc: '체력 +25%. 양옆 레인으로 지나가려는 지상 적을 자기 레인으로 끌어들인다.' },
    sniper: { name: '저격수', icon: '🎯', desc: '사거리 +2, 피해 +60%, 방어 무시. 체력이 가장 많은 적을 노린다.' },
    volley: { name: '연발 사수', icon: '🎇', desc: '양옆 레인에도 화살을 한 발씩 쏜다(총 3레인). 비행 적에게 피해 +50%.' },
    pyro: { name: '화염술사', icon: '🔥', desc: '폭발 범위 +70%. 3초간 불태운다(화상 중인 적은 재생 불가).' },
    cryo: { name: '빙결술사', icon: '❄️', desc: '사거리 +0.8. 맞은 적을 2.5초간 35% 느리게 한다.' },
    bishop: { name: '대사제', icon: '🌟', desc: '주변의 다친 아군 전원을 동시에 치유한다(1명당 치유량 65%).' },
    warden: { name: '수호사제', icon: '🕊️', desc: '치유 범위 2칸. 치유받은 아군은 3초간 받는 피해 −25%.' },
    dragoon: { name: '용기병', icon: '🐲', desc: '사거리 +1, 피해 +30%. 비행 적도 찌를 수 있다.' },
    phalanx: { name: '철벽창', icon: '🧱', desc: '체력 +50%, 방어 +3. 찌른 적을 뒤로 밀쳐낸다(보스 제외).' },
    warsong: { name: '전쟁 악사', icon: '🥁', desc: '오라 강화: 공격 속도 +30%, 공격력·치유량 +15%.' },
    lullaby: { name: '자장가', icon: '🌙', desc: '반경 2.2칸 안의 적 이동·공격 속도 −25%.' },
  };

  /* ───────── 몬스터 ─────────
   * cost: 웨이브 예산에서 차지하는 위협도, gap: 같은 무리 안 출현 간격(초) */
  RD.MONSTERS = {
    goblin: { name: '고블린', icon: '👺', hp: 52, spd: 0.62, atk: 7, interval: 1.0, gate: 1, gold: 2, cost: 2, minWave: 1, gap: 0.8,
      tags: ['물량'], desc: '약하지만 떼로 몰려온다.' },
    wolf: { name: '늑대', icon: '🐺', hp: 44, spd: 1.2, atk: 8, interval: 0.8, gate: 1, gold: 3, cost: 2.5, minWave: 1, gap: 0.7,
      tags: ['신속'], desc: '매우 빠르다. 원거리 유닛이 쏠 시간이 짧다.' },
    slime: { name: '슬라임', icon: '🦠', hp: 120, spd: 0.46, atk: 9, interval: 1.1, gate: 1, gold: 3, cost: 5, minWave: 2, gap: 2.0,
      split: { into: 'slimelet', n: 2 }, tags: ['분열'], desc: '죽으면 작은 슬라임 2마리로 갈라진다. 범위 공격에 약하다.' },
    slimelet: { name: '작은 슬라임', icon: '🦠', hp: 42, spd: 0.62, atk: 5, interval: 1.0, gate: 1, gold: 1, cost: 1.5, minWave: 99, gap: 1, size: 0.72,
      tags: [], desc: '분열로 생긴 작은 슬라임.' },
    orc: { name: '오크 전사', icon: '👹', hp: 270, spd: 0.42, atk: 24, interval: 1.4, gate: 2, gold: 8, cost: 7, minWave: 2, gap: 2.6, size: 1.15,
      tags: ['중량'], desc: '체력과 공격력이 모두 높은 중보병.' },
    bomber: { name: '폭탄 고블린', icon: '💣', hp: 42, spd: 0.95, atk: 0, interval: 1, gate: 2, gold: 4, cost: 4, minWave: 3, gap: 1.6,
      explode: { dmg: 65, radius: 1.3 }, tags: ['자폭'], desc: '유닛에 닿거나 죽으면 폭발해 주변 1칸의 아군 모두에게 피해. 멀리서 처치하거나 유닛 간격을 벌려라.' },
    shaman: { name: '고블린 주술사', icon: '👿', hp: 95, spd: 0.5, atk: 9, interval: 1.6, range: 3.0, standoff: 2.3, dmgType: 'magic', gate: 1, gold: 7, cost: 6, minWave: 4, gap: 3,
      healer: { amount: 28, radius: 2.2, interval: 2.2 }, maxN: 1, tags: ['치유', '원거리'], desc: '뒤에서 주변 몬스터를 치유한다. 먼저 처치하지 않으면 적 전열이 끝없이 버틴다.' },

    skeleton: { name: '해골 병사', icon: '💀', hp: 58, spd: 0.56, atk: 9, interval: 1.0, gate: 1, gold: 3, cost: 3, minWave: 1, gap: 1.0,
      revive: 0.5, tags: ['부활'], desc: '처음 쓰러지면 체력 50%로 한 번 되살아난다.' },
    zombie: { name: '좀비', icon: '🧟', hp: 210, spd: 0.34, atk: 15, interval: 1.3, gate: 2, gold: 5, cost: 5, minWave: 2, gap: 2.0, size: 1.05,
      tags: ['중량'], desc: '느리지만 끈질기다.' },
    skarcher: { name: '해골 궁수', icon: '☠️', hp: 48, spd: 0.55, atk: 13, interval: 1.5, range: 3.4, standoff: 2.4, target: 'weakest', gate: 1, gold: 5, cost: 4.5, minWave: 2, gap: 1.8,
      tags: ['원거리', '후열 저격'], desc: '사거리 안에서 체력이 가장 낮은 아군을 쏜다. 후열이 위험하다.' },
    ghost: { name: '유령', icon: '👻', hp: 85, spd: 0.6, atk: 14, interval: 1.1, physRes: 0.75, gate: 1, gold: 6, cost: 5, minWave: 3, gap: 1.5,
      tags: ['물리 저항'], desc: '물리 피해를 75% 무시한다. 마법으로 상대하라.' },
    necro: { name: '강령술사', icon: '🧙', hp: 140, spd: 0.42, atk: 11, interval: 1.8, range: 3.2, standoff: 2.8, dmgType: 'magic', gate: 2, gold: 10, cost: 9, minWave: 5, gap: 5,
      summon: { type: 'skeleton', n: 1, interval: 4.5 }, maxN: 1, tags: ['소환', '원거리'], desc: '살아 있는 동안 해골 병사를 계속 일으킨다. 빨리 처치하라.' },

    spider: { name: '독거미', icon: '🕷️', hp: 66, spd: 0.78, atk: 5, interval: 1.0, gate: 1, gold: 4, cost: 3.5, minWave: 1, gap: 1.1,
      poison: { dps: 7, dur: 3 }, tags: ['독'], desc: '방어력을 무시하는 독을 건다. 방어력 높은 탱커도 녹는다.' },
    boar: { name: '멧돼지', icon: '🐗', hp: 130, spd: 0.75, atk: 14, interval: 1.2, gate: 2, gold: 5, cost: 5, minWave: 2, gap: 2.0,
      charge: { dmg: 45, stun: 1.5 }, tags: ['돌진'], desc: '첫 일격이 강력하고, 맞은 유닛을 1.5초 기절시킨다.' },
    bat: { name: '흡혈박쥐', icon: '🦇', hp: 34, spd: 0.82, atk: 0, interval: 1, flying: true, gate: 1, gold: 3, cost: 2.5, minWave: 2, gap: 0.7,
      tags: ['비행'], desc: '아군을 무시하고 성문으로 날아간다. 원거리·마법만 맞힐 수 있다.' },
    bear: { name: '동굴곰', icon: '🐻', hp: 400, spd: 0.4, atk: 27, interval: 1.5, regen: 0.035, gate: 3, gold: 11, cost: 10, minWave: 3, gap: 4, size: 1.2,
      tags: ['재생', '중량'], desc: '초당 체력 3.5%를 재생한다. 화력을 모아 한 번에 쓰러뜨려라.' },
    leopard: { name: '표범', icon: '🐆', hp: 75, spd: 1.0, atk: 26, interval: 0.8, leap: true, gate: 1, gold: 6, cost: 5.5, minWave: 4, gap: 1.8,
      tags: ['도약'], desc: '처음 만난 유닛을 뛰어넘어 그 뒤를 덮친다. 후열을 보호하라.' },

    lizard: { name: '리자드 병사', icon: '🦎', hp: 70, spd: 0.58, atk: 10, interval: 1.0, armor: 3, gate: 1, gold: 3, cost: 3, minWave: 1, gap: 1.1,
      tags: ['경장갑'], desc: '물리 타격을 3씩 깎는 비늘 갑옷. 약한 연타가 잘 안 통한다.' },
    rhino: { name: '철갑 코뿔소', icon: '🦏', hp: 230, spd: 0.5, atk: 20, interval: 1.3, rangedRes: 0.7, gate: 2, gold: 8, cost: 7, minWave: 2, gap: 2.6, size: 1.15,
      tags: ['화살 저항'], desc: '화살 피해를 70% 막는다. 근접이나 마법으로 상대하라.' },
    runeguard: { name: '룬 파수꾼', icon: '🧞', hp: 150, spd: 0.52, atk: 16, interval: 1.1, magicRes: 0.75, gate: 1, gold: 6, cost: 5, minWave: 3, gap: 1.8,
      tags: ['마법 저항'], desc: '마법 피해를 75% 무시한다. 물리로 상대하라.' },
    golem: { name: '철갑 골렘', icon: '🗿', hp: 430, spd: 0.3, atk: 30, interval: 1.8, armor: 10, gate: 4, gold: 13, cost: 12, minWave: 4, gap: 5, size: 1.25,
      tags: ['중장갑', '중량'], desc: '모든 물리 타격을 10씩 깎는다. 마법이나 강한 한 방이 필요하다.' },
    ram: { name: '공성추', icon: '🐏', hp: 480, spd: 0.36, atk: 12, interval: 1.5, gate: 8, gold: 12, cost: 11, minWave: 5, gap: 6, size: 1.2,
      tags: ['공성'], desc: '성문에 닿으면 8의 큰 피해를 준다. 반드시 막아야 한다.' },

    /* 보스 — 성문에 닿으면 즉시 패배 */
    goblinKing: { name: '고블린 왕', icon: '👺', crown: true, boss: true, hp: 2200, spd: 0.3, atk: 42, interval: 1.5, gate: 999, gold: 60, cost: 0, minWave: 99, gap: 1, size: 1.7,
      cleave: true, summon: { type: 'goblin', n: 2, interval: 5 }, tags: ['보스', '광역 타격', '소환'], desc: '양옆 레인의 아군까지 함께 후려치고, 고블린을 계속 불러낸다.' },
    lich: { name: '리치', icon: '🧛', crown: true, boss: true, hp: 1700, spd: 0.3, atk: 0, interval: 1, standoff: 3.0, magicRes: 0.5, gate: 999, gold: 60, cost: 0, minWave: 99, gap: 1, size: 1.6,
      bolt: { dmg: 34, interval: 1.6 }, summon: { type: 'skeleton', n: 2, interval: 6, anyLane: true }, tags: ['보스', '전장 저격', '소환', '마법 저항'], desc: '전장 어디든 닿는 암흑 화살로 무작위 아군을 쏘고 해골을 일으킨다. 마법 피해 50% 저항.' },
    wyvern: { name: '와이번', icon: '🐉', boss: true, flying: true, hp: 1800, spd: 0.17, atk: 0, interval: 1, gate: 999, gold: 60, cost: 0, minWave: 99, gap: 1, size: 1.8,
      breath: { dmg: 22, interval: 3.2, radius: 1.6 }, tags: ['보스', '비행', '화염 숨결'], desc: '비행. 원거리·마법으로만 공격할 수 있다. 주기적으로 주변 아군 모두에게 불을 뿜는다.' },
    titan: { name: '고대 거신', icon: '🗿', crown: true, boss: true, hp: 2500, spd: 0.26, atk: 50, interval: 2.0, armor: 12, gate: 999, gold: 60, cost: 0, minWave: 99, gap: 1, size: 1.8,
      stomp: { interval: 6, radius: 1.8, stun: 1.6, dmg: 20 }, tags: ['보스', '중장갑', '지진'], desc: '물리 타격을 12씩 깎는다. 6초마다 땅을 굴러 주변 아군을 기절시킨다.' },
  };

  /* ───────── 적 군단 ───────── */
  RD.LEGIONS = {
    horde: { name: '고블린 대군단', icon: '👺', color: '#7fb55a', pool: ['goblin', 'wolf', 'slime', 'orc', 'bomber', 'shaman'], boss: 'goblinKing',
      desc: '끝없는 물량과 자폭병. 범위 공격과 유닛 간격이 중요하다.' },
    undead: { name: '언데드 군단', icon: '💀', color: '#a9a4c9', pool: ['skeleton', 'zombie', 'skarcher', 'ghost', 'necro'], boss: 'lich',
      desc: '되살아나는 해골, 물리가 안 통하는 유령, 후열을 노리는 궁수.' },
    beasts: { name: '야수 무리', icon: '🐺', color: '#c98f5a', pool: ['wolf', 'spider', 'boar', 'bat', 'bear', 'leopard'], boss: 'wyvern',
      desc: '빠르고, 날고, 뛰어넘는다. 원거리 화력과 후열 보호가 필요하다.' },
    iron: { name: '강철 군단', icon: '⚙️', color: '#8fa3b8', pool: ['lizard', 'rhino', 'runeguard', 'orc', 'golem', 'ram'], boss: 'titan',
      desc: '화살도 마법도 튕겨내는 중장갑 부대. 상대에 맞는 피해 유형을 준비하라.' },
    chaos: { name: '혼돈의 군세', icon: '🌀', color: '#c96fb0',
      pool: ['goblin', 'wolf', 'slime', 'orc', 'bomber', 'shaman', 'skeleton', 'zombie', 'skarcher', 'ghost', 'necro', 'spider', 'boar', 'bat', 'bear', 'leopard', 'lizard', 'rhino', 'runeguard', 'golem', 'ram'],
      boss: null, desc: '모든 군단이 뒤섞여 온다. 보스도 무작위. 매 웨이브가 새로운 문제다.' },
  };
  RD.BOSSES = ['goblinKing', 'lich', 'wyvern', 'titan'];

  /* ───────── 웨이브 변이 ───────── */
  RD.AFFIXES = {
    swift: { name: '광폭', icon: '💨', desc: '이동 속도 +30%', spd: 1.3 },
    tough: { name: '강인', icon: '💪', desc: '체력 +35%', hp: 1.35 },
    fierce: { name: '흉포', icon: '🔥', desc: '공격력 +40%', atk: 1.4 },
    regen: { name: '재생', icon: '💚', desc: '초당 체력 2% 재생', regen: 0.02 },
    horde: { name: '물량', icon: '👥', desc: '수 +40%, 체력 −20%', count: 1.4, hp: 0.8 },
    armored: { name: '중무장', icon: '⛓️', desc: '물리 타격 4씩 감소', armor: 4 },
    warded: { name: '결계', icon: '🧿', desc: '마법 피해 −35%', magicRes: 0.35 },
  };

  /* ───────── 지형 ───────── */
  RD.TILES = {
    rock: { name: '바위', icon: '🪨', desc: '유닛을 배치할 수 없다.' },
    high: { name: '고지대', icon: '⛰️', desc: '원거리·마법 유닛 사거리 +1, 피해 +15%.' },
    well: { name: '마력샘', icon: '💧', desc: '이 칸의 유닛은 공격·치유 속도 +25%.' },
    shrine: { name: '성소', icon: '⛩️', desc: '이 칸의 유닛은 초당 최대 체력의 3%를 회복.' },
    swamp: { name: '늪', icon: '🌿', desc: '이 칸을 지나는 지상 적은 40% 느려진다.' },
  };

  RD.MAPS = {
    plains: { name: '바람의 평원', icon: '🌾', desc: '지형 효과 없음. 탁 트인 시야 덕에 지휘력 +1.' },
    marsh: { name: '안개 늪지', icon: '🌿', desc: '늪(지상 적 이동 −40%) 6곳. 배치 불가 바위 2곳.' },
    ruins: { name: '고대 유적', icon: '🏛️', desc: '마력샘(공격 속도 +25%) 2곳, 성소(체력 재생) 2곳, 배치 불가 잔해 3곳.' },
    canyon: { name: '붉은 협곡', icon: '🏜️', desc: '양 끝 레인은 절벽. 지상 적은 가운데 3레인으로만 온다(비행 제외). 절벽 위는 고지대.' },
    fortress: { name: '낡은 요새', icon: '🏰', desc: '맨 뒷줄은 성벽 위 고지대(사거리 +1, 피해 +15%). 성문 체력 +5.' },
  };

  /* ───────── 유물 ───────── */
  RD.RELICS = {
    warDrum: { name: '전쟁의 북', icon: '🥁', desc: '모든 아군 공격·치유 속도 +12%.' },
    goldPouch: { name: '황금 주머니', icon: '💰', desc: '웨이브를 막을 때마다 골드 +15.' },
    contract: { name: '용병 계약서', icon: '📜', desc: '유닛 고용 비용 −20%.' },
    hammer: { name: '대장장이의 망치', icon: '🔨', desc: '강화 비용 −25%.' },
    crystal: { name: '마력 수정', icon: '💎', desc: '마법 피해 +30%.' },
    whetstone: { name: '명장의 숫돌', icon: '🗡️', desc: '물리 피해 +20%.' },
    chalice: { name: '성배', icon: '🏆', desc: '치유량 +40%.' },
    phoenix: { name: '불사조 깃털', icon: '🪶', desc: '웨이브마다 처음 쓰러지는 아군이 체력 60%로 부활.' },
    bulwark: { name: '선봉의 방패', icon: '🔰', desc: '각 레인 맨 앞 아군이 받는 피해 −20%.' },
    dice: { name: '도박사의 주사위', icon: '🎲', desc: '웨이브마다 상점 새로고침 1회 무료. 상점에 유물이 더 자주 나온다.' },
    banner: { name: '지휘관의 깃발', icon: '🚩', desc: '지휘력(배치 한도) +1.' },
    lens: { name: '매의 눈 렌즈', icon: '🔭', desc: '원거리·마법 유닛 사거리 +1.' },
    heart: { name: '거인의 심장', icon: '❤️', desc: '모든 아군 최대 체력 +25%.' },
    hourglass: { name: '모래시계', icon: '⏳', desc: '모든 적 이동 속도 −12%.' },
    masonry: { name: '석공의 인장', icon: '🧱', desc: '성문 최대 체력 +6. 웨이브를 막을 때마다 성문 +1 회복.' },
  };

  /* ───────── 시작 부대 ─────────
   * units 항목: 직업 id 또는 [직업 id, 레벨], '?' = 무작위 */
  RD.SQUADS = {
    balanced: { name: '균형 분대', icon: '⚖️', units: ['sword', 'archer', 'priest'], gold: 50, desc: '검사 · 궁수 · 사제' },
    wall: { name: '철벽 분대', icon: '🏯', units: ['guard', 'guard', 'archer'], gold: 50, desc: '수호기사 2 · 궁수' },
    arcane: { name: '마법 학회', icon: '📚', units: ['mage', 'mage', 'guard'], gold: 30, desc: '마법사 2 · 수호기사' },
    hunters: { name: '사냥꾼 무리', icon: '🎯', units: ['archer', 'archer', 'lancer'], gold: 50, desc: '궁수 2 · 창병' },
    vanguard: { name: '돌격대', icon: '🗡️', units: ['sword', 'sword', 'lancer'], gold: 60, desc: '검사 2 · 창병' },
    pilgrims: { name: '순례단', icon: '🕯️', units: ['guard', 'priest', 'bard'], gold: 80, desc: '수호기사 · 사제 · 음유시인' },
    spearwall: { name: '창방패진', icon: '🔱', units: ['guard', 'lancer', 'lancer'], gold: 50, desc: '수호기사 · 창병 2' },
    elite: { name: '정예 2인조', icon: '🌟', units: [['sword', 2], ['mage', 2]], gold: 30, desc: '2레벨 검사 · 2레벨 마법사' },
    merchant: { name: '상인 호위대', icon: '🪙', units: ['guard'], gold: 200, desc: '수호기사 1명과 두둑한 자금' },
    mercs: { name: '떠돌이 용병단', icon: '🎲', units: ['?', '?', '?'], gold: 70, desc: '무작위 용병 3명' },
  };

  /* ───────── 유틸 ───────── */
  RD.makeRng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  RD.pick = function (rng, arr) { return arr[Math.floor(rng() * arr.length)]; };
  RD.shuffle = function (rng, arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };
  RD.round5 = function (v) { return Math.max(5, Math.round(v / 5) * 5); };
})(typeof window !== 'undefined' ? window : globalThis);
