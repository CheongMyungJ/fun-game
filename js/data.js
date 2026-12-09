/* 룰렛 디펜스 — 게임 데이터 (유닛, 몬스터, 군단, 전장, 유물, 시작 부대)
 * DOM에 의존하지 않는다. 브라우저와 Node(밸런스 시뮬레이션) 양쪽에서 로드된다. */
(function (root) {
  'use strict';
  const RD = (root.RD = root.RD || {});

  /* ───────── 전장 규격 ─────────
   * 전장은 COLS × ROWS 칸의 평면. 적은 위(또는 옆)에서 들어와 굽은 길을 따라 아래쪽 성벽으로 간다. */
  RD.COLS = 8;
  RD.ROWS = 10;
  RD.BENCH = 8;         // 대기석 칸 수
  RD.TOTAL_WAVES = 30;
  RD.MAX_LV = 7;          // 유닛 최고 레벨 (6·7레벨은 각성 단계)
  RD.AWAKEN_LV = 6;       // 이 레벨부터 별이 붉게 바뀐다
  RD.SPEC_LV = 3;         // 전직하는 레벨
  RD.BOSS_WAVES = [10, 20, 30];           // 중간 보스 둘, 최종 보스
  RD.ELITE_WAVES = { 5: 1, 15: 2, 25: 3 }; // 웨이브: 정예 수
  RD.LATE_WAVE = 21;      // 여기서부터 3막: 정예·변이·무리가 한 단계 더 거세진다
  RD.BONUS_AFTER = [10, 20];              // 이 웨이브(중간 보스)를 막으면 다음 웨이브 전에 보너스 라운드 '황금 사냥'이 열린다

  /* ───────── 조정용 상수 ───────── */
  RD.TUNE = {
    gateHp: 20,
    baseCap: 4,
    maxCap: 12,
    capCost: (n) => 50 + 30 * n,       // n = 이미 구매한 횟수
    repairCost: 30,
    rerollCost: (n) => 10 + 5 * n,     // n = 이번 준비 단계에서 새로고침한 횟수
    sellRatio: 0.6,
    relicCost: (n) => 100 + 25 * n,    // n = 상점에서 이미 산 유물 수
    /* 웨이브 예산(적의 물량). 20웨이브까지는 점점 가파르게, 3막(21~)은 lateBudget씩 일정하게 는다 — 3막은 수보다 레벨·변이·정예로 어려워진다 */
    waveBudget: (w) => { const q = (x) => 14 + 2.8 * x + 0.21 * x * x; return w <= 20 ? q(w) : q(20) + RD.TUNE.lateBudget * (w - 20); },
    lateBudget: 6,
    clearBonus: (w) => 36 + 5 * w,
    /* 레벨별 능력치 배율 (1~7레벨). 한 단계마다 비슷한 폭으로 오른다 */
    lvHp: [1, 1.3, 1.6, 1.95, 2.35, 2.8, 3.3],
    lvAtk: [1, 1.28, 1.56, 1.88, 2.25, 2.66, 3.12],
    lvCost: [0.7, 1.1, 1.6, 2.3, 3.1, 4.1], // 2~7레벨로 올리는 비용 (직업 고용가 대비)
    enrageAt: 120,                     // 초. 이후 남은 적이 광란해 성벽으로 돌진
    /* 몬스터 레벨 = 웨이브 번호. 1웨이브 기준 배율에서 웨이브마다 waveHp·waveAtk씩 오른다 */
    monsterHp: 0.96,                    // 적이 예고된 길에서 벗어나지 않게 된 만큼(막기 쉬워졌다) 조금 올렸다 (전 0.9)
    monsterAtk: 0.9,
    monsterSpd: 1.15,
    waveHp: 0.085,
    waveAtk: 0.052,
    bounty: 1.15,                       // 처치 골드 배율
    eliteHp: 3,
    /* 진입 돌격: 전장 가장자리의 진입 지점에서 r칸 안에 있는 지상 적은 달려 들어온다 — 이동 속도 ×spd, 받는 피해 −cut, 붙잡을 수 없다.
     * 진입로 코앞에 화력을 몰아 두고 나오는 족족 잡는 것을 막는다. 땅굴에는 적용되지 않는다. */
    rush: { r: 2.5, spd: 1.5, cut: 0.4 },
    lane: 0.5,                         // 적이 예고된 길을 따라 걸을 때 좌우로 퍼지는 폭(칸). 길 예고의 옅은 띠와 비슷하다
    barrMax: 4,                        // 가질 수 있는 바리케이드 수
    barrCost: (n) => 30 + 10 * n,      // n = 이미 가진 수
    barrHp: 260,
    barrDetour: 3,                     // 바리케이드 때문에 이보다 멀리(칸) 돌아가야 하면 적이 부수고 지나간다
    trapMax: 6,                        // 가질 수 있는 함정 수(종류 합계)
    skillMax: 3,                       // 지휘관 스킬 칸
    auraMax: 3,                        // 음유시인 한 명의 노래를 듣는 아군 수(가까운 순서). 뭉칠수록 끝없이 강해지지 않게 하는 상한
    healAllMax: 3,                     // 대사제가 한 번에 치유하는 아군 수(가장 다친 순서)
    skillCost: 130,                    // 상점의 전술서 가격
    /* 보스 배율 (웨이브별). 중간 보스는 체력·공격·장갑이 모두 낮은 약화판이고, 성벽에 닿아도 즉시 패배가 아니라 큰 피해(gate)만 준다 */
    boss: { 10: { hp: 0.3, atk: 0.65, armor: 0.5, gate: 10 }, 20: { hp: 0.6, atk: 0.85, armor: 0.75, gate: 12 }, 30: { hp: 1.3, atk: 1.0, armor: 1.0, gate: 999 } },
    /* 지옥 난이도에만 있는 장치들 (RD.DIFFS.hell의 fires·wounds·hellAffix) */
    hell: {
      fireR: 0.8,                                    // 업화의 땅 한 곳의 반경(칸)
      fireN: (w) => (w >= 21 ? 4 : w >= 11 ? 3 : 2), // 웨이브마다 불타는 자리 수
      firePeriod: 8, fireWarn: 1.5, fireBurn: 2.5,   // 한 주기(초): 잠잠 → 예고(fireWarn) → 불기둥(fireBurn)
      fireDps: 10,                                   // 불기둥 안의 유닛이 받는 초당 피해. 방어를 무시하고, 웨이브마다 적 공격력과 같은 비율로 오른다
      treat: 0.15, treatMin: 10,                     // 부상 치료비: 그 유닛에 들인 골드의 15% (최소 10)
    },
    /* 황금 사냥(보너스 라운드). 배열은 [1차(10웨이브 뒤), 2차(20웨이브 뒤)] */
    gold: {
      gob: [24, 34], boar: [5, 8],  // 황금 고블린·황금 멧돼지 수
      pack: [4, 5],                 // 황금 고블린이 한 번에 몰려나오는 수
      span: 24,                     // 무리가 나오는 시간(초). 이 동안 고르게 나뉘어 나온다
      hp: [1, 2.6],                 // 황금 몬스터 체력 배율 (웨이브·난이도·전장 배율과 따로 곱한다)
      bounty: [1, 1.6],             // 처치 골드 배율
      unitLv: 2,                    // 보물로 얻는 유닛의 레벨
      fallback: 150,                // 받을 수 있는 보물이 하나도 없을 때(대기석·스킬 칸이 가득 차고 유물도 다 가졌을 때) 대신 주는 골드
    },
  };
  /* ───────── 난이도 ─────────
   * hp·atk: 적 능력치 배율, count: 적 수 배율, repair: 성벽 수리량
   * affix: 웨이브마다 더 붙는 변이 수(affixFrom 웨이브부터, 보스 웨이브 제외) */
  RD.DIFFS = {
    normal: { name: '보통', icon: '🌱', hp: 0.9, atk: 0.95, count: 0.95, repair: 5, desc: '적 체력 −10%, 공격력 −5%, 수 −5%. 성벽 수리 +5.' },
    hard: { name: '어려움', icon: '🔥', hp: 1, atk: 1, count: 1, repair: 4, desc: '기준 난이도. 성벽 수리 +4.' },
    nightmare: { name: '악몽', icon: '💀', hp: 1.22, atk: 1.15, count: 1.1, repair: 3, desc: '적 체력 +22%, 공격력 +15%, 수 +10%. 성벽 수리 +3.' },
    /* 지옥에만 있는 장치: fires = 업화의 땅, wounds = 죽음의 무게(쓰러진 유닛은 다음 웨이브를 쉰다), hellAffix = 더 붙는 변이를 지옥 전용 목록에서 뽑는다 */
    hell: { name: '지옥', icon: '😈', hp: 1.4, atk: 1.2, count: 1.15, repair: 2, affix: 1, affixFrom: 11, hellAffix: true, fires: true, wounds: true,
      desc: '적 체력 +40%, 공격력 +20%, 수 +15%. 업화의 땅: 웨이브마다 전장 몇 곳에서 불기둥이 솟는다. 죽음의 무게: 쓰러진 유닛은 다음 웨이브를 쉰다. 11웨이브부터 모든 웨이브에 지옥 변이가 하나씩 붙는다(보스 웨이브 제외). 성벽 수리 +2.' },
  };
  RD.DEFAULT_DIFF = 'hard';

  /* 웨이브 w에서 몬스터 능력치에 곱해지는 배율 */
  RD.waveScale = function (w) {
    const T = RD.TUNE;
    return { hp: T.monsterHp * (1 + T.waveHp * (w - 1)), atk: T.monsterAtk * (1 + T.waveAtk * (w - 1)),
      hpUp: T.waveHp * (w - 1), atkUp: T.waveAtk * (w - 1) };
  };

  /* ───────── 아군 직업 ─────────
   * kind: melee | ranged | magic | heal
   * range: 공격(치유) 반경(칸). block: 동시에 붙잡을 수 있는 적의 무게 합.
   * move: 이동 속도(칸/초). leash: 근접 유닛이 자기 자리에서 적을 쫓아 나가는 거리. */
  RD.CLASSES = {
    sword: {
      name: '검사', color: '#d9644f', role: '근접 딜러', cost: 50,
      hp: 180, atk: 24, interval: 0.9, range: 0.95, armor: 2, kind: 'melee', dmgType: 'phys',
      block: 2, move: 1.8, leash: 0.9,
      desc: '구역 안의 적에게 달려가 붙잡고 벤다. 넓게 뛰어다니는 전열 딜러.',
      specs: ['berserker', 'blademaster'],
    },
    guard: {
      name: '수호기사', color: '#5b8bd9', role: '탱커', cost: 60,
      hp: 360, atk: 9, interval: 1.2, range: 0.9, armor: 5, kind: 'melee', dmgType: 'phys',
      block: 4, move: 1.35, leash: 0.5,
      desc: '많은 적을 한꺼번에 붙잡아 두는 방패. 화력은 낮다.',
      specs: ['thorn', 'taunt'],
    },
    archer: {
      name: '궁수', color: '#6bbf59', role: '원거리 딜러', cost: 55,
      hp: 85, atk: 14, interval: 0.75, range: 2.2, armor: 0, kind: 'ranged', dmgType: 'phys',
      block: 1, move: 1.7, leash: 0,
      desc: '사거리 안의 적을 쏜다. 비행 적을 맞힐 수 있다. 몸이 약하니 길에서 떨어뜨려 둘 것.',
      specs: ['sniper', 'volley'],
    },
    mage: {
      name: '마법사', color: '#9a6fe0', role: '광역 마법', cost: 70,
      hp: 75, atk: 28, interval: 1.7, range: 1.9, splash: 0.85, armor: 0, kind: 'magic', dmgType: 'magic',
      block: 1, move: 1.5, leash: 0,
      desc: '폭발하는 마법으로 뭉친 적을 한꺼번에 태운다. 방어력을 무시한다.',
      specs: ['pyro', 'cryo'],
    },
    priest: {
      name: '사제', color: '#e8c15a', role: '힐러', cost: 65,
      hp: 90, atk: 0, heal: 20, interval: 1.2, range: 1.9, armor: 0, kind: 'heal', dmgType: 'magic',
      block: 1, move: 1.6, leash: 0,
      desc: '범위 안에서 가장 다친 아군을 치유한다. 공격하지 않는다.',
      specs: ['bishop', 'warden'],
    },
    lancer: {
      name: '창병', color: '#d9955b', role: '관통 근접', cost: 55,
      hp: 135, atk: 20, interval: 1.1, range: 1.6, armor: 1, kind: 'melee', dmgType: 'phys', pierce: true,
      block: 1, move: 1.7, leash: 0.4,
      desc: '긴 창으로 일직선상의 적을 모두 꿰뚫는다. 탱커 뒤에서 찌르는 자리가 제격.',
      specs: ['dragoon', 'phalanx'],
    },
    bard: {
      name: '음유시인', color: '#59bfb4', role: '지원', cost: 60,
      hp: 90, atk: 7, interval: 1.0, range: 2.2, armor: 0, kind: 'ranged', dmgType: 'phys',
      block: 1, move: 1.7, leash: 0,
      aura: { haste: 0.2 },
      desc: '자기 자리에서 1.6칸 안의 아군 가운데 가장 가까운 3명의 공격·치유 속도 +20%. 자신은 약한 원거리 공격을 한다.',
      specs: ['warsong', 'lullaby'],
    },
    engineer: {
      name: '공병', color: '#c9963f', role: '포탑 설치', cost: 65,
      hp: 110, atk: 9, interval: 1.0, range: 1.8, armor: 1, kind: 'ranged', dmgType: 'phys',
      block: 1, move: 1.5, leash: 0,
      turret: { atk: 17, interval: 0.85, range: 2.3, build: 1.5 },
      desc: '자리를 잡고 1.5초 뒤 포탑을 세운다. 포탑은 2.3칸 안의 적(비행 포함)을 쏜다. 자리를 옮기면 포탑을 다시 세워야 한다. 포탑의 피해는 거울 기사에게 반사되지 않는다.',
      specs: ['battery', 'mortar'],
    },
    hexer: {
      name: '주술사', color: '#7a4fb8', role: '약화', cost: 65,
      hp: 80, atk: 14, interval: 1.3, range: 2.0, splash: 0.85, armor: 0, kind: 'magic', dmgType: 'magic',
      block: 1, move: 1.5, leash: 0,
      hex: { dur: 4, vuln: 0.22 },
      desc: '저주 구슬을 던진다. 맞은 적은 4초간 받는 모든 피해 +22%. 아직 저주받지 않은 적부터 노린다. 자신의 피해는 약하지만 아군 전체의 화력을 끌어올린다.',
      specs: ['plague', 'enfeeble'],
    },
  };

  /* ───────── 3레벨 전직 ─────────
   * 전직은 싸우는 방식을 바꾸는 선택이다. 능력치는 레벨(1~7)로 고르게 오른다. */
  RD.SPECS = {
    berserker: { name: '광전사', mark: '광', desc: '공격 속도 +25%, 입힌 피해의 20%만큼 체력 회복.' },
    blademaster: { name: '검성', mark: '검', desc: '회전베기: 주변의 적을 가까운 순서로 5마리까지 한 번에 벤다(적마다 피해 70%).' },
    thorn: { name: '가시방패', mark: '가', desc: '방어 +2. 근접 공격을 받으면 공격자에게 반사 피해.' },
    taunt: { name: '도발 기사', mark: '도', desc: '체력 +15%, 저지 +2. 넓은 범위(1.7칸)의 적을 길에서 끌어내 붙잡는다.' },
    sniper: { name: '저격수', mark: '저', desc: '사거리 +1.2, 피해 +35%, 방어 무시. 체력이 가장 많은 적을 노린다.' },
    volley: { name: '연발 사수', mark: '연', desc: '한 번에 적 셋에게 화살을 쏜다(화살마다 피해 75%). 비행 적에게 피해 +50%.' },
    pyro: { name: '화염술사', mark: '화', desc: '폭발 범위 +40%. 3초간 불태운다(화상 중인 적은 재생 불가).' },
    cryo: { name: '빙결술사', mark: '빙', desc: '사거리 +0.5. 맞은 적을 2.5초간 30% 느리게 한다.' },
    bishop: { name: '대사제', mark: '대', desc: '범위 안에서 가장 다친 아군 3명까지 동시에 치유한다(1명당 치유량 55%).' },
    warden: { name: '수호사제', mark: '수', desc: '치유 범위 +0.6. 치유받은 아군은 3초간 받는 피해 −20%.' },
    dragoon: { name: '용기병', mark: '용', desc: '사거리 +0.5, 피해 +20%. 비행 적도 찌를 수 있다.' },
    phalanx: { name: '철벽창', mark: '철', desc: '체력 +30%, 방어 +2, 저지 +1. 찌른 적을 뒤로 밀쳐낸다(보스 제외).' },
    warsong: { name: '전쟁 악사', mark: '전', desc: '오라 강화: 공격 속도 +28%, 공격력·치유량 +10%.' },
    lullaby: { name: '자장가', mark: '자', desc: '반경 2칸 안의 적 이동·공격 속도 −20%.' },
    battery: { name: '쌍포대', mark: '포', desc: '포탑을 둘 세워 적 둘을 동시에 쏜다(포탑마다 피해 75%).' },
    mortar: { name: '박격포', mark: '박', desc: '포탑이 1칸 범위로 터지는 포탄을 쏜다. 사거리 +0.8, 발사 간격 +40%. 비행 적은 맞히지 못한다.' },
    plague: { name: '역병술사', mark: '역', desc: '저주받은 적은 매초 최대 체력의 2.5%를 잃는다(보스는 4분의 1).' },
    enfeeble: { name: '약화술사', mark: '약', desc: '저주받은 적의 공격력 −30%.' },
  };

  /* ───────── 6레벨 각성 ─────────
   * 직업마다 둘 중 하나를 고른다. 전직과는 따로 고르므로 직업마다 네 가지 조합이 나온다. */
  RD.AWAKENS = {
    sword: ['execute', 'bloodlust'], guard: ['unyielding', 'daunt'], archer: ['deadeye', 'skyhunter'], mage: ['overload', 'focus'],
    priest: ['revive', 'cleanse'], lancer: ['sunder', 'hamstring'], bard: ['anthem', 'discord'], engineer: ['apshot', 'rapid'], hexer: ['deephex', 'widehex'],
  };
  RD.AWKS = {
    execute: { name: '처형자', mark: '처', desc: '체력이 30% 아래인 적에게 피해 +80%.' },
    bloodlust: { name: '피의 갈증', mark: '갈', desc: '적을 처치한 공격마다 최대 체력의 10%를 회복한다(한 번에 여럿을 처치해도 한 번만).' },
    unyielding: { name: '불굴', mark: '불', desc: '전투마다 한 번, 쓰러질 피해를 받아도 체력 40%로 버틴다.' },
    daunt: { name: '위압', mark: '위', desc: '붙잡고 있는 적의 공격 속도 −25%.' },
    deadeye: { name: '명사수', mark: '명', desc: '25% 확률로 치명타(피해 2배).' },
    skyhunter: { name: '대공 사수', mark: '공', desc: '사거리 +0.4, 비행 적에게 피해 +80%.' },
    overload: { name: '과부하', mark: '과', desc: '네 번째 주문마다 폭발 범위 +40%, 피해 +40%.' },
    focus: { name: '집중 포화', mark: '집', desc: '겨냥한 적 하나에게는 피해 +60% (정예·보스 사냥용).' },
    revive: { name: '부활', mark: '부', desc: '전투마다 한 번, 치유 범위 안에서 쓰러지는 아군을 체력 50%로 되살린다.' },
    cleanse: { name: '정화', mark: '정', desc: '치유할 때 독·부식·둔화·저주·침묵을 함께 지운다.' },
    sunder: { name: '갑옷 뚫기', mark: '뚫', desc: '창이 적의 방어력을 무시한다.' },
    hamstring: { name: '발목 베기', mark: '발', desc: '찌른 적을 2초간 30% 느리게 한다(보스 제외).' },
    anthem: { name: '수호의 노래', mark: '호', desc: '노래를 듣는 아군이 받는 피해 −12%.' },
    discord: { name: '불협화음', mark: '협', desc: '반경 2칸 안의 적이 받는 피해 +12%.' },
    apshot: { name: '철갑탄', mark: '갑', desc: '포탑이 방어력을 무시하고 피해 +15%.' },
    rapid: { name: '속사 장치', mark: '속', desc: '포탑 발사 속도 +35%.' },
    deephex: { name: '깊은 저주', mark: '깊', desc: '저주의 피해 증가가 +22%에서 +35%로 커진다.' },
    widehex: { name: '번지는 저주', mark: '번', desc: '저주 구슬의 범위 +70%, 저주 지속 +2초.' },
  };

  /* ───────── 몬스터 ─────────
   * cost: 웨이브 예산에서 차지하는 위협도, gap: 같은 무리 안 출현 간격(초)
   * weight: 붙잡을 때 차지하는 저지 칸 수
   * move: 공격 방식 이름과 설명 (적 정보에 표시). 능력치는 1웨이브 기준이며 웨이브마다 오른다(RD.waveScale). */
  RD.MONSTERS = {
    goblin: { name: '고블린', icon: '👺', hp: 56, spd: 0.62, atk: 7, interval: 1.0, gate: 1, gold: 2, cost: 2, minWave: 1, gap: 0.8,
      tags: ['물량'], desc: '약하지만 떼로 몰려온다. 붙잡을 수 있는 수를 넘으면 그대로 지나간다.',
      move: ['난도질', '평범한 근접 공격. 수로 밀어붙인다.'] },
    wolf: { name: '늑대', icon: '🐺', hp: 47, spd: 1.2, atk: 8, interval: 0.8, gate: 1, gold: 3, cost: 2.5, minWave: 1, gap: 0.7,
      savage: { below: 0.5, mul: 1.6 }, tags: ['신속', '사냥 본능'], desc: '매우 빠르다. 원거리 유닛이 쏠 시간이 짧다.',
      move: ['사냥 본능', '체력이 절반 아래로 떨어진 유닛에게 피해 +60%. 다친 유닛을 앞에 두지 마라.'] },
    slime: { name: '슬라임', icon: '🦠', hp: 130, spd: 0.46, atk: 9, interval: 1.1, gate: 1, gold: 3, cost: 5, minWave: 3, gap: 2.0,
      split: { into: 'slimelet', n: 2 }, shred: { amt: 2, dur: 4, max: 3 }, tags: ['분열', '부식'], desc: '죽으면 작은 슬라임 2마리로 갈라진다. 범위 공격에 약하다.',
      move: ['산성 점액', '맞은 유닛의 방어력을 4초간 2 깎는다(3번까지 겹침). 탱커의 갑옷이 녹는다.'] },
    slimelet: { name: '작은 슬라임', icon: '🦠', hp: 42, spd: 0.62, atk: 5, interval: 1.0, gate: 1, gold: 1, cost: 1.5, minWave: 99, gap: 1, size: 0.72,
      tags: [], desc: '분열로 생긴 작은 슬라임.', move: ['몸통 박치기', '평범한 근접 공격.'] },
    orc: { name: '오크 전사', icon: '👹', hp: 250, spd: 0.42, atk: 22, interval: 1.4, gate: 2, gold: 8, cost: 8, minWave: 4, gap: 2.6, size: 1.15, weight: 2,
      smash: { every: 3, mul: 1.8, stun: 0.6 }, tags: ['중량', '강타'], desc: '체력과 공격력이 모두 높은 중보병. 붙잡는 데 저지 2칸이 든다.',
      move: ['강타', '세 번째 공격마다 1.8배 피해를 주고 0.6초 기절시킨다. 머리 위 느낌표가 예고.'] },
    bomber: { name: '폭탄 고블린', icon: '💣', hp: 42, spd: 0.95, atk: 0, interval: 1, gate: 2, gold: 4, cost: 4, minWave: 6, gap: 1.6,
      explode: { dmg: 65, radius: 1.3 }, tags: ['자폭'], desc: '유닛에 닿거나 죽으면 폭발해 주변 아군 모두에게 피해. 멀리서 처치하거나 유닛 간격을 벌려라.',
      move: ['자폭', '유닛에 닿거나 죽는 순간 1.3칸 범위로 터진다.'] },
    shaman: { name: '고블린 주술사', icon: '👿', hp: 95, spd: 0.5, atk: 9, interval: 1.6, range: 2.6, dmgType: 'magic', gate: 1, gold: 7, cost: 6, minWave: 8, gap: 3,
      healer: { amount: 28, radius: 2.2, interval: 2.2 }, maxN: 1, tags: ['치유', '원거리'], desc: '주변 몬스터를 치유한다. 먼저 처치하지 않으면 적 전열이 끝없이 버틴다.',
      move: ['주술 화살', '방어력을 무시하는 마법 화살을 쏘고, 틈틈이 가장 다친 몬스터를 치유한다.'] },

    skeleton: { name: '해골 병사', icon: '💀', hp: 58, spd: 0.56, atk: 9, interval: 1.0, gate: 1, gold: 3, cost: 3, minWave: 1, gap: 1.0,
      revive: 0.5, tags: ['부활'], desc: '처음 쓰러지면 체력 50%로 한 번 되살아난다.',
      move: ['녹슨 검', '평범한 근접 공격. 한 번 쓰러뜨려도 다시 일어나 벤다.'] },
    zombie: { name: '좀비', icon: '🧟', hp: 210, spd: 0.34, atk: 15, interval: 1.3, gate: 2, gold: 5, cost: 5, minWave: 2, gap: 2.0, size: 1.05, weight: 2,
      grasp: { amt: 0.3, dur: 2.5 }, tags: ['중량', '둔화'], desc: '느리지만 끈질기다. 붙잡는 데 저지 2칸이 든다.',
      move: ['썩은 손아귀', '맞은 유닛의 공격 속도를 2.5초간 30% 늦춘다. 딜러가 붙잡지 않게 하라.'] },
    skarcher: { name: '해골 궁수', icon: '☠️', hp: 48, spd: 0.55, atk: 13, interval: 1.5, range: 2.8, target: 'weakest', gate: 1, gold: 5, cost: 4.5, minWave: 4, gap: 1.8,
      tags: ['원거리', '후열 저격'], desc: '걸어가면서 사거리 안에서 체력이 가장 낮은 아군을 쏜다. 후열이 위험하다.',
      move: ['저격', '2.8칸 안에서 체력이 가장 낮은 아군을 골라 쏜다.'] },
    ghost: { name: '유령', icon: '👻', hp: 80, spd: 0.6, atk: 12, interval: 1.1, dmgType: 'magic', physRes: 0.7, gate: 1, gold: 6, cost: 6, minWave: 6, gap: 1.5,
      curse: { dur: 3 }, tags: ['물리 저항', '저주'], desc: '물리 피해를 70% 무시한다. 마법으로 상대하라.',
      move: ['저주의 손길', '방어력을 무시한다. 맞은 유닛은 3초간 치유받지 못한다.'] },
    necro: { name: '강령술사', icon: '🧙', hp: 140, spd: 0.42, atk: 11, interval: 1.8, range: 2.6, dmgType: 'magic', gate: 2, gold: 10, cost: 9, minWave: 9, gap: 5,
      summon: { type: 'skeleton', n: 1, interval: 4.5 }, maxN: 1, tags: ['소환', '원거리'], desc: '살아 있는 동안 해골 병사를 계속 일으킨다. 빨리 처치하라.',
      move: ['암흑 화살', '방어력을 무시하는 마법 화살을 쏘며 4.5초마다 해골 병사를 일으킨다.'] },

    spider: { name: '독거미', icon: '🕷️', hp: 66, spd: 0.78, atk: 5, interval: 1.0, gate: 1, gold: 4, cost: 3.5, minWave: 2, gap: 1.1,
      poison: { dps: 7, dur: 3 }, tags: ['독'], desc: '방어력을 무시하는 독을 건다. 방어력 높은 탱커도 녹는다.',
      move: ['독니', '물린 유닛은 3초간 방어력을 무시하는 독 피해를 입는다.'] },
    boar: { name: '멧돼지', icon: '🐗', hp: 130, spd: 0.75, atk: 14, interval: 1.2, gate: 2, gold: 5, cost: 5, minWave: 3, gap: 2.0, weight: 2,
      charge: { dmg: 45, stun: 1.5 }, tags: ['돌진'], desc: '달려와 들이받는다. 첫 충돌을 누가 받아낼지가 중요하다.',
      move: ['돌진', '첫 일격이 매우 강하고, 맞은 유닛을 1.5초 기절시킨다.'] },
    bat: { name: '흡혈박쥐', icon: '🦇', hp: 34, spd: 0.82, atk: 0, interval: 1, flying: true, gate: 1, gold: 3, cost: 2.5, minWave: 5, gap: 0.7,
      swoop: { dmg: 8, radius: 0.9, interval: 1.3, leech: 0.5 }, tags: ['비행', '흡혈'], desc: '지형을 무시하고 일직선으로 성문까지 날아간다. 붙잡을 수 없고 원거리·마법만 맞힐 수 있다.',
      move: ['흡혈 급강하', '날아가는 길 0.9칸 안의 유닛을 물어 피해를 주고 그 절반만큼 회복한다.'] },
    bear: { name: '동굴곰', icon: '🐻', hp: 360, spd: 0.4, atk: 25, interval: 1.5, regen: 0.025, gate: 3, gold: 12, cost: 13, minWave: 7, gap: 4, size: 1.2, weight: 2,
      cleave: 0.9, tags: ['재생', '중량', '광역 타격'], desc: '초당 체력 2.5%를 재생한다. 화력을 모아 한 번에 쓰러뜨려라.',
      move: ['후려치기', '붙잡은 유닛 주변 0.9칸의 아군까지 함께 친다. 전열을 붙여 세우지 마라.'] },
    leopard: { name: '표범', icon: '🐆', hp: 75, spd: 1.0, atk: 26, interval: 0.8, leap: true, gate: 1, gold: 6, cost: 5.5, minWave: 9, gap: 1.8,
      tags: ['도약'], desc: '전열을 뛰어넘어 후열을 문다. 후열 곁에 근접 유닛을 두어라.',
      move: ['도약', '처음 붙잡히려는 순간 뛰어올라 가까운 후열(원거리·지원) 유닛을 덮친다.'] },

    lizard: { name: '리자드 병사', icon: '🦎', hp: 70, spd: 0.58, atk: 10, interval: 1.0, armor: 3, gate: 1, gold: 3, cost: 3, minWave: 1, gap: 1.1,
      lance: 1.3, tags: ['경장갑', '관통'], desc: '물리 타격을 3씩 깎는 비늘 갑옷. 약한 연타가 잘 안 통한다.',
      move: ['꿰뚫는 창', '붙잡은 유닛 너머 1.3칸까지 일직선으로 꿰뚫는다. 탱커 바로 뒤에 줄 세우지 마라.'] },
    rhino: { name: '철갑 코뿔소', icon: '🦏', hp: 215, spd: 0.5, atk: 19, interval: 1.3, rangedRes: 0.7, gate: 2, gold: 9, cost: 9, minWave: 3, gap: 2.6, size: 1.15, weight: 2,
      breakout: { after: 7, stun: 1 }, tags: ['화살 저항', '돌파'], desc: '화살 피해를 70% 막는다. 근접이나 마법으로 상대하라.',
      move: ['돌파', '붙잡힌 시간이 7초를 넘으면 유닛을 밀쳐 기절시키고 빠져나간다. 발밑 고리가 차오르기 전에 잡아라.'] },
    runeguard: { name: '룬 파수꾼', icon: '🧞', hp: 135, spd: 0.52, atk: 15, interval: 1.1, magicRes: 0.75, gate: 1, gold: 7, cost: 6.5, minWave: 5, gap: 1.8,
      silence: { radius: 2.4, interval: 7, dur: 2.2 }, tags: ['마법 저항', '침묵'], desc: '마법 피해를 75% 무시한다. 물리로 상대하라.',
      move: ['침묵의 룬', '7초마다 2.4칸 안의 마법사·사제 하나를 2.2초간 침묵시킨다(시전 불가).'] },
    golem: { name: '철갑 골렘', icon: '🗿', hp: 360, spd: 0.3, atk: 28, interval: 1.8, armor: 7, gate: 4, gold: 15, cost: 17, minWave: 8, gap: 5, size: 1.25, weight: 3,
      hurl: { range: 4.2, min: 1.3, interval: 6.5, delay: 1.3, radius: 0.85, dmg: 34 }, tags: ['중장갑', '중량', '투석'], desc: '모든 물리 타격을 7씩 깎는다. 마법이나 강한 한 방이 필요하다. 저지 3칸.',
      move: ['바위 투척', '6.5초마다 4칸 안의 가장 먼 유닛 자리에 바위를 던진다. 떨어질 자리가 붉게 표시되니 유닛을 옮겨 피할 수 있다.'] },
    ram: { name: '공성추', icon: '🐏', hp: 480, spd: 0.36, atk: 12, interval: 1.5, gate: 5, gold: 12, cost: 12, minWave: 9, gap: 6, size: 1.2, weight: 3, maxN: 2,
      siege: true, tags: ['공성', '바리케이드 파괴'], desc: '성벽에 닿으면 5의 큰 피해를 준다. 저지 3칸.',
      move: ['공성', '바리케이드를 돌아가지 않고 부수며 직진한다. 유닛은 약하게 친다.'] },

    /* 3막(21웨이브~)에만 나오는 상위 몬스터 — 군단마다 하나씩 */
    shieldorc: { name: '방패 대장', icon: '🛡️', hp: 300, spd: 0.4, atk: 16, interval: 1.4, armor: 3, gate: 3, gold: 12, cost: 12, minWave: 21, gap: 4, size: 1.15, weight: 2, maxN: 2,
      guardAura: { radius: 1.6, cut: 0.35 }, tags: ['보호 오라', '중량'], desc: '주변 1.6칸의 다른 적이 받는 모든 피해를 35% 줄인다. 먼저 쓰러뜨리거나 무리에서 떼어 놓아라.',
      move: ['방패 진형', '금빛 고리 안의 적은 피해를 덜 받는다. 체력이 많은 적을 노리는 저격수나 낙뢰로 먼저 잡아라.'] },
    shade: { name: '그림자 망령', icon: '🥷', hp: 110, spd: 0.8, atk: 30, interval: 0.9, dmgType: 'magic', gate: 1, gold: 8, cost: 7, minWave: 21, gap: 1.6,
      stealth: { reveal: 1.25, ambush: 2.5 }, tags: ['은신', '기습'], desc: '유닛에게 1.25칸까지 다가오기 전에는 겨냥할 수도 붙잡을 수도 없다. 범위 공격·함정·스킬에 맞으면 드러난다.',
      move: ['기습', '모습을 드러낸 뒤 첫 공격은 2.5배 피해(방어 무시). 지나는 길마다 가까이에 유닛을 두어야 드러난다.'] },
    alpha: { name: '우두머리 늑대', icon: '🐺', hp: 240, spd: 0.85, atk: 20, interval: 0.9, gate: 2, gold: 12, cost: 11, minWave: 21, gap: 3, size: 1.2, weight: 2, maxN: 2,
      howl: { radius: 1.9, haste: 0.3 }, savage: { below: 0.5, mul: 1.6 }, tags: ['통솔 오라', '신속'], desc: '주변 1.9칸의 다른 적 이동·공격 속도 +30%. 무리보다 먼저 잡아라.',
      move: ['통솔', '붉은 고리 안의 적은 30% 빨라진다. 자신도 사냥 본능(체력 절반 아래 유닛에게 피해 +60%)을 지녔다.'] },
    mirror: { name: '거울 기사', icon: '🪞', hp: 230, spd: 0.5, atk: 21, interval: 1.2, armor: 3, gate: 2, gold: 10, cost: 10, minWave: 21, gap: 2.6, size: 1.1, weight: 2,
      reflect: 0.25, tags: ['반사', '경장갑'], desc: '화살과 마법으로 입은 피해의 25%를 쏜 유닛에게 되돌린다. 근접 유닛이나 포탑으로 상대하라.',
      move: ['거울 방패', '원거리·마법 유닛이 준 피해의 25%가 그 유닛에게 되돌아간다(방어 무시). 포탑·함정·스킬은 반사되지 않는다.'] },

    /* 군단과 상관없이 섞여 오는 지원 병력 (RD.EXTRAS) */
    harpy: { name: '하피', icon: '🦅', hp: 55, spd: 0.78, atk: 10, interval: 1.0, flying: true, gate: 1, gold: 3, cost: 3, minWave: 99, gap: 0.5,
      raid: { radius: 1.9, hits: 4 }, tags: ['비행', '후열 강습'], desc: '지형과 전열을 무시하고 날아온다. 붙잡을 수 없고 원거리·마법만 맞힐 수 있다.',
      move: ['강습', '날아가다 1.9칸 안에서 후열(원거리·지원) 유닛을 발견하면 내려와 네 번 할퀴고, 다시 성문으로 날아간다.'] },
    catapult: { name: '투석기', icon: '🪨', hp: 240, spd: 0.34, atk: 0, interval: 1, gate: 3, gold: 12, cost: 13, minWave: 99, gap: 7, size: 1.15, weight: 3,
      shell: { range: 4.6, radius: 1.05, delay: 1.7, interval: 5.5, dmg: 36 }, tags: ['포격', '장거리'], desc: '유닛이 사거리에 들어오면 그 자리에 멈춰 포격만 한다. 사거리가 아군보다 길어서, 유닛을 보내거나 스킬로 부숴야 한다.',
      move: ['포격', '4.6칸 안에서 유닛이 가장 몰려 있는 곳에 5.5초마다 돌을 쏜다. 떨어질 자리가 표시되니 흩어지거나 옮겨서 피할 수 있다.'] },

    /* 황금 사냥(보너스 라운드)에만 나온다 — golden: 붙잡을 수 없고, 유닛을 공격하지 않고, 성벽에 닿아도 피해 없이 달아난다. 잡으면 골드를 준다.
     * 변이·계약의 영향을 받지 않는다. treasure: 잡으면 보물(유닛·전술서·유물 가운데 하나)을 준다 */
    goldgob: { name: '황금 고블린', icon: '🪙', golden: true, hp: 60, spd: 1.2, atk: 0, interval: 1, gate: 0, gold: 4, cost: 2, minWave: 99, gap: 0.25, size: 0.9,
      tags: ['황금', '신속'], desc: '금화를 훔쳐 성벽 너머로 달아난다. 붙잡을 수 없고 싸우지도 않는다. 달아나기 전에 잡으면 골드를 떨어뜨린다.',
      move: ['줄행랑', '유닛을 공격하지 않고 달리기만 한다. 성벽에 닿아도 피해는 없다. 둔화·기절·함정은 통한다.'] },
    goldboar: { name: '황금 멧돼지', icon: '🐗', golden: true, hp: 220, spd: 1.0, atk: 0, interval: 1, armor: 3, gate: 0, gold: 12, cost: 6, minWave: 99, gap: 4, size: 1.1,
      tags: ['황금', '경장갑'], desc: '금괴를 싣고 달린다. 황금 고블린보다 훨씬 단단하고 물리 타격을 3씩 깎지만, 잡으면 골드도 세 배다.',
      move: ['질주', '유닛을 공격하지 않고 달리기만 한다. 성벽에 닿아도 피해는 없다. 마법이나 강한 한 방이 잘 통한다.'] },
    goldking: { name: '보물 고블린', icon: '👑', golden: true, treasure: true, boss: true, hp: 450, spd: 0.72, atk: 0, interval: 1, gate: 0, gold: 30, cost: 30, minWave: 99, gap: 1, size: 1.55,
      tags: ['황금', '보물'], desc: '보물 자루를 멘 고블린 두목. 황금 사냥마다 한 마리만 나온다. 잡으면 보물 룰렛이 유닛·전술서·유물 가운데 하나를 준다.',
      move: ['보물 자루', '유닛을 공격하지 않고 성벽 너머로 달아난다. 둔화·기절은 보스처럼 절반만 통한다. 화력을 모아 달아나기 전에 잡아라.'] },

    /* 보스 — 성벽에 닿으면 즉시 패배 */
    goblinKing: { name: '고블린 왕', icon: '👺', crown: true, boss: true, hp: 2000, spd: 0.3, atk: 40, interval: 1.5, gate: 999, gold: 60, cost: 0, minWave: 99, gap: 1, size: 1.7, weight: 4,
      cleave: 1.3, siege: true, summon: { type: 'goblin', n: 2, interval: 6.5 },
      cast: { k: 'slam', pick: 'cluster', range: 3.4, radius: 1.15, delay: 1.5, interval: 8, dmg: 54, stun: 1.2 }, rage: { haste: 0.35 },
      tags: ['보스', '광역 타격', '소환', '바리케이드 파괴'], desc: '고블린을 계속 불러낸다. 바리케이드를 부수며 직진한다.',
      move: ['왕의 철퇴', '붙잡은 유닛 주변 1.3칸까지 함께 후려친다. 8초마다 유닛이 몰린 곳에 철퇴를 내던진다(예고됨, 기절). 체력 절반부터 격노해 모든 행동이 35% 빨라진다.'] },
    lich: { name: '리치', icon: '🧛', crown: true, boss: true, hp: 2000, spd: 0.24, atk: 0, interval: 1, magicRes: 0.5, gate: 999, gold: 60, cost: 0, minWave: 99, gap: 1, size: 1.6, weight: 4,
      bolt: { dmg: 34, interval: 1.4 }, summon: { type: 'skeleton', n: 2, interval: 6 },
      cast: { k: 'doom', pick: 'random', n: 2, radius: 0.95, delay: 1.7, interval: 7, dmg: 50, type: 'magic' }, rage: { haste: 0.25, castN: 3 },
      tags: ['보스', '전장 저격', '소환', '마법 저항'], desc: '해골을 일으킨다. 마법 피해 50% 저항.',
      move: ['암흑 화살', '전장 어디든 닿는 마법 화살로 무작위 아군을 쏜다. 7초마다 아군 둘의 발밑에 죽음의 원을 그린다(예고됨). 체력 절반부터 격노해 원이 셋으로 늘고 25% 빨라진다.'] },
    wyvern: { name: '와이번', icon: '🐉', boss: true, flying: true, hp: 1800, spd: 0.17, atk: 0, interval: 1, gate: 999, gold: 60, cost: 0, minWave: 99, gap: 1, size: 1.8,
      breath: { dmg: 22, interval: 3.2, radius: 1.6 },
      cast: { k: 'fire', pick: 'cluster', range: 4.2, radius: 1.3, delay: 1.6, interval: 7.5, dmg: 45, type: 'magic' }, rage: { haste: 0.25, spd: 1.25 },
      tags: ['보스', '비행', '화염 숨결'], desc: '비행. 원거리·마법으로만 공격할 수 있다.',
      move: ['화염 숨결', '3.2초마다 주변 1.6칸에 불을 뿜고, 7.5초마다 유닛이 몰린 곳에 불덩이를 떨어뜨린다(예고됨). 체력 절반부터 격노해 25% 빨라진다.'] },
    titan: { name: '고대 거신', icon: '🗿', crown: true, boss: true, hp: 2500, spd: 0.26, atk: 50, interval: 2.0, armor: 12, gate: 999, gold: 60, cost: 0, minWave: 99, gap: 1, size: 1.8, weight: 4,
      siege: true,
      cast: { k: 'quake', pick: 'self', radius: 1.9, delay: 1.4, interval: 6.5, dmg: 22, stun: 1.6 }, rage: { haste: 0.15 },
      hurl: { range: 5, min: 1.3, interval: 5.5, delay: 1.3, radius: 0.9, dmg: 36, rageOnly: true },
      tags: ['보스', '중장갑', '지진', '바리케이드 파괴'], desc: '물리 타격을 12씩 깎는다. 바리케이드를 부수며 직진한다.',
      move: ['지진', '6.5초마다 발을 들어 주변 1.9칸을 내려찍는다(예고됨, 기절). 체력 절반부터 격노해 먼 유닛에게 바위까지 던진다.'] },
  };

  /* ───────── 적 군단 ───────── */
  RD.LEGIONS = {
    horde: { name: '고블린 대군단', icon: '👺', color: '#7fb55a', pool: ['goblin', 'wolf', 'slime', 'orc', 'bomber', 'shaman', 'shieldorc'], boss: 'goblinKing',
      desc: '끝없는 물량과 자폭병. 범위 공격과 유닛 간격이 중요하다.' },
    undead: { name: '언데드 군단', icon: '💀', color: '#a9a4c9', pool: ['skeleton', 'zombie', 'skarcher', 'ghost', 'necro', 'shade'], boss: 'lich',
      desc: '되살아나는 해골, 물리가 안 통하는 유령, 후열을 노리는 궁수.' },
    beasts: { name: '야수 무리', icon: '🐺', color: '#c98f5a', pool: ['wolf', 'spider', 'boar', 'bat', 'bear', 'leopard', 'alpha'], boss: 'wyvern',
      desc: '빠르고, 날고, 뛰어넘는다. 원거리 화력과 후열 보호가 필요하다.' },
    iron: { name: '강철 군단', icon: '⚙️', color: '#8fa3b8', pool: ['lizard', 'rhino', 'runeguard', 'orc', 'golem', 'ram', 'mirror'], boss: 'titan',
      desc: '화살도 마법도 튕겨내는 중장갑 부대. 상대에 맞는 피해 유형을 준비하라.' },
    chaos: { name: '혼돈의 군세', icon: '🌀', color: '#c96fb0',
      pool: ['goblin', 'wolf', 'slime', 'orc', 'bomber', 'shaman', 'skeleton', 'zombie', 'skarcher', 'ghost', 'necro', 'spider', 'boar', 'bat', 'bear', 'leopard', 'lizard', 'rhino', 'runeguard', 'golem', 'ram',
        'shieldorc', 'shade', 'alpha', 'mirror'],
      boss: null, desc: '모든 군단이 뒤섞여 온다. 보스도 무작위. 매 웨이브가 새로운 문제다.' },
  };
  RD.BOSSES = ['goblinKing', 'lich', 'wyvern', 'titan'];

  /* ───────── 모든 군단에 섞여 오는 것들 ─────────
   * 한 길목에 뭉쳐 서는 진형만으로는 막을 수 없게 하는 장치.
   * from: 나오기 시작하는 웨이브, chance: [1막, 2막(12웨이브부터), 3막(21웨이브부터)] 확률, share: 웨이브 예산 대비 추가 병력 비율 */
  RD.EXTRAS = {
    air: { from: 3, chance: [0.55, 0.8, 0.9], share: 0.2 },     // 공습: 하피(야수 군단은 박쥐도)가 전열을 넘어 후열을 덮친다
    tunnel: { from: 5, chance: [0.4, 0.6, 0.75], share: 0.16 },  // 땅굴: 성문 가까운 곳에서 한 무리가 솟아오른다
    shell: { from: 8, chance: [0.35, 0.5, 0.65] },               // 투석기: 멀리서 뭉친 곳을 포격한다
  };
  /* 한꺼번에 몰려나오는 무리의 크기 (값이 쌀수록, 웨이브가 높을수록 크다) */
  RD.packSize = function (def, w) {
    if (def.boss) return 1;
    if (def.cost <= 3.5) return Math.min(12, 3 + Math.floor(w / 3));
    if (def.cost <= 6.5) return Math.min(7, 2 + Math.floor(w / 6));
    if (def.cost <= 10) return Math.min(4, 1 + Math.floor(w / 8));
    return w >= 24 ? 3 : w >= 12 ? 2 : 1;
  };

  /* ───────── 웨이브 변이 ───────── */
  RD.AFFIXES = {
    swift: { name: '광폭', icon: '💨', desc: '이동 속도 +30%', spd: 1.3 },
    tough: { name: '강인', icon: '💪', desc: '체력 +35%', hp: 1.35 },
    fierce: { name: '흉포', icon: '🔥', desc: '공격력 +40%', atk: 1.4 },
    regen: { name: '재생', icon: '💚', desc: '초당 체력 2% 재생', regen: 0.02 },
    horde: { name: '물량', icon: '👥', desc: '수 +40%, 체력 −20%', count: 1.4, hp: 0.8 },
    armored: { name: '중무장', icon: '⛓️', desc: '물리 타격 4씩 감소', armor: 4 },
    warded: { name: '결계', icon: '🧿', desc: '마법 피해 −35%', magicRes: 0.35 },
    /* 지옥 변이: 지옥 난이도에서만 붙는다(hell: true). 능력치가 아니라 싸우는 방식을 바꾼다 */
    pyre: { name: '업화', icon: '🌋', hell: true, desc: '죽을 때 그 자리에서 불길이 터져 0.9칸 안의 유닛을 태운다(방어 무시). 기름과 폭약통에도 불이 붙는다. 근접 유닛을 뭉쳐 두지 마라.', pyre: { radius: 0.9, dmg: 8 } },
    undying: { name: '불사', icon: '☠️', hell: true, desc: '처음 쓰러지면 체력 30%로 한 번 되살아난다.', undying: 0.3 },
    leech: { name: '탐식', icon: '🩸', hell: true, desc: '유닛을 때릴 때마다 최대 체력의 5%를 회복한다. 화력이 모자라면 끝없이 버틴다.', leech: 0.05 },
    blight: { name: '저주의 손길', icon: '🕯️', hell: true, desc: '근접 공격에 맞은 유닛은 2초간 치유받지 못한다. 물러나 있게 하거나, 정화 사제로 저주를 지워라.', blight: 2 },
  };

  /* ───────── 지형 ───────── */
  RD.TILES = {
    high: { name: '고지대', desc: '여기 배치한 원거리·마법 유닛은 사거리 +0.7, 피해 +15%.' },
    well: { name: '마력샘', desc: '여기 배치한 유닛은 공격·치유 속도 +25%.' },
    shrine: { name: '성소', desc: '여기 배치한 유닛은 초당 최대 체력의 3%를 회복.' },
    swamp: { name: '늪', desc: '지나는 지상 적은 40% 느려진다. 적은 늪을 돌아가는 편이 빠르면 돌아간다.' },
  };

  RD.MAPS = {
    plains: { name: '바람의 평원', icon: '🌾', desc: '숲과 바위가 드문드문 있을 뿐, 적이 성벽 어디로든 넘어온다. 대신 지휘력 +1.' },
    marsh: { name: '안개 늪지', icon: '🌿', desc: '연못이 길을 가르고 늪(이동 −40%)이 곳곳에 깔려 있다. 성문 2곳.' },
    ruins: { name: '고대 유적', icon: '🏛️', desc: '무너진 성벽 두 줄에 뚫린 통로가 길목이 된다. 마력샘과 성소가 있다. 성문 2곳.' },
    canyon: { name: '붉은 협곡', icon: '🏜️', hpMul: 1.3, desc: '굽이치는 좁은 협곡 하나로 모든 적이 온다. 절벽 턱은 고지대. 성문 1곳, 적 체력 +30%.' },
    fortress: { name: '낡은 요새', icon: '🏰', hpMul: 1.2, desc: '바깥 성벽의 틈 세 곳을 지나 성문 하나로 모인다. 성벽 안쪽은 고지대. 적 체력 +20%.' },
  };

  /* ───────── 지휘관 스킬 ─────────
   * 전투 중 플레이어가 직접 쓴다. cd = 재사용까지 걸리는 웨이브 수(1 = 웨이브마다 한 번).
   * 피해량은 적 체력과 같은 비율로 웨이브마다 오른다. */
  RD.SKILLS = {
    volley: { name: '화살비', icon: '🏹', target: 'point', radius: 1.5, cd: 1, dmg: 150, dur: 3,
      desc: '지정한 곳 1.5칸에 3초 동안 화살을 퍼붓는다. 비행 적도 맞는다.' },
    bolt: { name: '낙뢰', icon: '⚡', target: 'point', radius: 0.85, cd: 1, dmg: 260, stun: 1.2,
      desc: '지정한 곳 0.85칸에 벼락을 내린다. 큰 피해와 1.2초 기절. 기름과 폭약통에 불을 붙인다.' },
    frost: { name: '빙결 지대', icon: '❄️', target: 'point', radius: 1.7, cd: 1, dur: 6, slow: 0.55,
      desc: '지정한 곳 1.7칸을 6초 동안 얼린다. 안의 적 이동·공격 속도 −55% (보스는 절반).' },
    warcry: { name: '전투 함성', icon: '📯', target: 'none', cd: 2, dur: 7, haste: 0.5,
      desc: '7초 동안 모든 아군의 공격·치유·이동 속도 +50%.' },
    mend: { name: '응급 치유', icon: '🩹', target: 'none', cd: 2, heal: 0.4,
      desc: '모든 아군의 체력을 40% 회복하고 독·부식·둔화·저주·침묵·기절을 지운다.' },
    stasis: { name: '시간 정지', icon: '⏱️', target: 'none', cd: 3, dur: 3.5,
      desc: '모든 적을 3.5초 동안 멈춘다(보스는 1.5초).' },
  };

  /* ───────── 편성 시너지 ─────────
   * 전장에 배치한 같은 직업의 수에 따라 붙는다. tiers: [필요 수, 설명] */
  RD.SYNERGY = {
    sword: { name: '쌍검진', tiers: [[2, '검사 공격 속도 +10%'], [3, '검사 공격 속도 +20%']] },
    guard: { name: '방패벽', tiers: [[2, '수호기사 체력 +15%'], [3, '수호기사 체력 +30%']] },
    archer: { name: '일제 사격', tiers: [[2, '궁수 사거리 +0.3'], [3, '궁수 사거리 +0.6']] },
    mage: { name: '마력 공명', tiers: [[2, '마법사 폭발 범위 +10%'], [3, '마법사 폭발 범위 +20%']] },
    priest: { name: '합창', tiers: [[2, '사제 치유량 +20%'], [3, '사제 치유량 +40%']] },
    lancer: { name: '창진', tiers: [[2, '창병 피해 +15%'], [3, '창병 피해 +30%']] },
    bard: { name: '합주', tiers: [[2, '음유시인 오라 반경 +0.5']] },
    engineer: { name: '공병대', tiers: [[2, '포탑 발사 속도 +10%'], [3, '포탑 발사 속도 +20%']] },
    hexer: { name: '주문 합창', tiers: [[2, '저주 지속 +1초'], [3, '저주 지속 +2초']] },
  };
  /* ───────── 직업의 갈래 ─────────
   * 전투 교리의 조건에 쓴다. 근접: 붙잡고 싸운다 · 사격: 멀리서 피해를 준다 · 지원: 아군을 강하게, 적을 약하게 한다 */
  RD.ROLE = { sword: 'melee', guard: 'melee', lancer: 'melee', archer: 'shot', mage: 'shot', engineer: 'shot', priest: 'aid', bard: 'aid', hexer: 'aid' };
  RD.ROLE_NAME = { melee: '근접', shot: '사격', aid: '지원' };

  /* ───────── 전투 교리 ─────────
   * 룰렛이 판마다 하나를 정한다. 편성(전장에 배치한 유닛들)이 조건을 채우면 보너스가 붙는다 — 판마다 다른 편성으로 끌어당기는 힘.
   * on(c): 조건을 채웠는가, who(u, c): 보너스를 받는 유닛(없으면 전원), prog(c): 지금 상태를 한 줄로.
   *   c = { n: 배치 수, counts: 직업별 수, role: 갈래별 수, top·topN: 가장 높은 레벨과 그 레벨인 유닛 수, gap: 유닛 id별 가장 가까운 아군과의 거리 }
   * hp·atk: 체력, 공격·치유 배율 · range: 사거리 더하기 · dr: 받는 피해 감소 */
  const most = (c) => Object.keys(c.counts).reduce((m, k) => Math.max(m, c.counts[k]), 0);
  const solos = (c) => Object.keys(c.counts).filter((k) => c.counts[k] < 2).length;
  RD.DOCTRINES = {
    charge: { name: '돌격 교리', icon: '⚔️', hp: 1.2, atk: 1.2,
      desc: '근접 직업(검사·수호기사·창병)을 4명 이상 배치하면 근접 유닛의 체력 +20%, 공격 +20%.',
      on: (c) => c.role.melee >= 4, who: (u) => RD.ROLE[u.cls] === 'melee', prog: (c) => `근접 ${c.role.melee}/4명` },
    gunline: { name: '사격 교리', icon: '🎯', atk: 1.12, range: 0.3,
      desc: '사격 직업(궁수·마법사·공병)을 4명 이상 배치하면 사격 유닛의 공격 +12%, 사거리 +0.3.',
      on: (c) => c.role.shot >= 4, who: (u) => RD.ROLE[u.cls] === 'shot', prog: (c) => `사격 ${c.role.shot}/4명` },
    lean: { name: '화력 교리', icon: '🔥', hp: 1.1, atk: 1.15,
      desc: '지원 직업(사제·음유시인·주술사)이 합쳐서 1명 이하이면 모든 아군의 체력 +10%, 공격·치유 +15%.',
      on: (c) => c.role.aid <= 1, prog: (c) => `지원 ${c.role.aid}명 (1명 이하)` },
    mono: { name: '단일 병과', icon: '🎖️', hp: 1.15, atk: 1.25,
      desc: '같은 직업을 3명 이상 배치하면 그 직업 유닛의 체력 +15%, 공격·치유 +25%.',
      on: (c) => most(c) >= 3, who: (u, c) => c.counts[u.cls] >= 3, prog: (c) => `같은 직업 최대 ${most(c)}/3명` },
    elite: { name: '소수 정예', icon: '🌟', hp: 1.3, atk: 1.25,
      desc: '전장에 배치한 유닛이 5명 이하이면 모든 아군의 체력 +30%, 공격·치유 +25%.',
      on: (c) => c.n <= 5, prog: (c) => `배치 ${c.n}명 (5명 이하)` },
    spread: { name: '산개 대형', icon: '🧭', atk: 1.12, dr: 0.25, gap: 1.5,
      desc: '가장 가까운 아군과 1.5칸 이상 떨어져 자리 잡은 유닛은 받는 피해 −25%, 공격·치유 +12%.',
      on: () => true, who: (u, c) => c.gap[u.id] >= 1.5, prog: (c) => `떨어져 선 유닛 ${Object.keys(c.gap).filter((k) => c.gap[k] >= 1.5).length}/${c.n}명` },
    pairs: { name: '쌍둥이 편제', icon: '👥', hp: 1.15, atk: 1.12,
      desc: '배치한 직업이 모두 2명 이상이면(혼자인 직업이 없으면) 모든 아군의 체력 +15%, 공격·치유 +12%. 4명 이상 배치해야 한다.',
      on: (c) => c.n >= 4 && solos(c) === 0, prog: (c) => (c.n < 4 ? `배치 ${c.n}/4명` : `혼자인 직업 ${solos(c)}종`) },
    hero: { name: '영웅 교리', icon: '🦸', hp: 1.5, atk: 1.4,
      desc: '배치한 유닛 가운데 레벨이 가장 높은 유닛이 하나뿐이면, 그 유닛의 체력 +50%, 공격·치유 +40%.',
      on: (c) => c.topN === 1 && c.n > 1, who: (u, c) => u.lv === c.top, prog: (c) => (c.topN === 1 && c.n > 1 ? `영웅 Lv.${c.top}` : `최고 레벨 Lv.${c.top}이 ${c.topN}명 (1명이어야 한다)`) },
  };

  /* ───────── 용병 길드 ─────────
   * 룰렛이 판마다 하나를 정한다. 상점(용병소)에는 길드에 속한 여섯 직업만 나온다 — 판마다 쓸 수 있는 재료가 달라진다.
   * 아홉 직업이 저마다 열두 길드 가운데 여덟 곳에 들어 있다. 어느 길드든 붙잡는 직업(검사·수호기사) 하나와 멀리서 싸우는 직업(궁수·마법사·공병·주술사) 둘 이상은 갖췄다.
   * 길드에 없는 직업은 시작 부대, 계약(용병왕의 제안), 보물 고블린으로만 얻는다. */
  RD.GUILDS = {
    iron: { name: '철혈단', icon: '🩸', classes: ['sword', 'guard', 'archer', 'mage', 'lancer', 'engineer'], desc: '무기와 화력뿐. 치유도 노래도 저주도 없다.' },
    moon: { name: '달빛 서원', icon: '🌙', classes: ['guard', 'archer', 'mage', 'priest', 'bard', 'hexer'], desc: '수호기사의 방패 뒤에서 주문과 노래로 싸운다.' },
    border: { name: '변경 순찰대', icon: '🏕️', classes: ['sword', 'archer', 'priest', 'lancer', 'engineer', 'hexer'], desc: '방패도 마법사도 없이 칼과 창, 덫으로 버틴다.' },
    crimson: { name: '붉은 깃발단', icon: '🏴', classes: ['sword', 'guard', 'mage', 'lancer', 'bard', 'hexer'], desc: '북소리에 맞춰 밀고 들어가는 근접 부대. 치유는 없다.' },
    citadel: { name: '성채 수비대', icon: '🏰', classes: ['guard', 'archer', 'priest', 'lancer', 'bard', 'engineer'], desc: '방패와 창, 화살과 포탑. 버티는 싸움에 능하다.' },
    troupe: { name: '유랑 극단', icon: '🎭', classes: ['sword', 'mage', 'priest', 'lancer', 'bard', 'engineer'], desc: '검무와 불꽃, 노래. 든든한 방패는 없다.' },
    royal: { name: '왕립 원정대', icon: '🦁', classes: ['sword', 'guard', 'archer', 'mage', 'priest', 'hexer'], desc: '교범대로 짜인 정규군. 창도 노래도 포탑도 없다.' },
    hammer: { name: '검은 망치단', icon: '🔩', classes: ['sword', 'guard', 'lancer', 'bard', 'engineer', 'hexer'], desc: '쇠와 저주의 부대. 화살도 마법도 치유도 없다.' },
    barrage: { name: '포화 연대', icon: '💥', classes: ['guard', 'archer', 'mage', 'lancer', 'bard', 'engineer'], desc: '화살·불꽃·포탄을 퍼붓는다. 치유는 없다.' },
    shadow: { name: '그림자 상단', icon: '🌑', classes: ['sword', 'archer', 'priest', 'bard', 'engineer', 'hexer'], desc: '검사 하나를 앞세운 재주꾼들. 방패도 창도 마법사도 없다.' },
    abbey: { name: '침묵의 수도원', icon: '🔔', classes: ['guard', 'mage', 'priest', 'lancer', 'engineer', 'hexer'], desc: '기도와 저주, 그리고 방패. 검도 활도 노래도 없다.' },
    dawn: { name: '새벽 원정단', icon: '🌅', classes: ['sword', 'archer', 'mage', 'priest', 'bard', 'hexer'], desc: '검사들 뒤에 선 주문과 노래. 방패도 창도 포탑도 없다.' },
  };

  /* ───────── 함정 ─────────
   * 바리케이드와 달리 길을 막지 않는다. 지상 적에게만 통한다. 피해는 적 체력과 같은 비율로 웨이브마다 오른다. */
  RD.TRAPS = {
    spike: { name: '가시 덫', cost: 35, radius: 0.5, dps: 13,
      desc: '밟고 있는 지상 적에게 계속 피해를 준다(방어 무시). 느려진 적일수록 오래 밟는다.' },
    oil: { name: '기름 웅덩이', cost: 35, radius: 0.85, slow: 0.4, burnDps: 22, burnDur: 4,
      desc: '지상 적의 이동·공격 속도 −40%. 불(화염술사, 폭발, 낙뢰)이 닿으면 4초 동안 타오르고 그 웨이브에는 사라진다.' },
    keg: { name: '폭약통', cost: 45, trigger: 0.5, radius: 1.3, dmg: 140,
      desc: '지상 적이 닿으면 터져 1.3칸의 적에게 큰 피해를 준다. 근처 기름과 폭약통에 불을 옮긴다. 웨이브마다 다시 채워진다.' },
  };

  /* ───────── 운명의 룰렛(중간 계약) ─────────
   * 5·10·15·20·25웨이브를 막은 뒤 한 번씩 돌린다. 보상과 대가가 함께 나오고, 받을지 넘길지 고른다.
   * dur: 대가가 이어지는 웨이브 수, mod: 그동안 붙는 배율(spd·hp·atk·count·bounty·price·elite·affix), now: 진행 중일 때 보여 줄 짧은 설명 */
  RD.PACT_WAVES = [5, 10, 15, 20, 25];
  RD.PACTS = {
    gold: { name: '황금의 계약', icon: '💰', now: '적 이동 속도 +25%', gold: 100, boon: '골드 +100', curse: '다음 3웨이브 동안 적 이동 속도 +25%', dur: 3, mod: { spd: 1.25 } },
    relic: { name: '피의 서약', icon: '🩸', boon: '무작위 유물 1개', curse: '성벽 최대 체력 −5 (끝까지)' },
    recruit: { name: '용병왕의 제안', icon: '🤝', now: '상점 가격 +30%', boon: '★★ 무작위 유닛 1명이 합류 (길드에 없는 직업도 나온다)', curse: '다음 2웨이브 동안 상점 가격 +30%', dur: 2, mod: { price: 1.3 } },
    forge: { name: '대장장이의 도박', icon: '⚒️', boon: '가장 레벨 높은 유닛 1명 레벨 +1 (전직·각성 단계면 무작위로 정해진다)', curse: '가진 골드의 절반을 잃는다' },
    tactic: { name: '전술가의 내기', icon: '📜', now: '정예 1마리 추가', boon: '새 지휘관 스킬 1개 (칸이 가득 차 있으면 골드 +120)', curse: '다음 4웨이브에 정예가 1마리씩 더 온다', dur: 4, mod: { elite: 1 } },
    mason: { name: '석공 길드의 청구서', icon: '🧱', now: '처치 골드 −30%', boon: '성벽 완전 수리, 최대 체력 +4', curse: '다음 3웨이브 동안 처치 골드 −30%', dur: 3, mod: { bounty: 0.7 } },
    command: { name: '지휘관의 야망', icon: '🚩', now: '적 공격력 +25%', boon: '지휘력 +1 (이미 최대면 골드 +120)', curse: '다음 3웨이브 동안 적 공격력 +25%', dur: 3, mod: { atk: 1.25 } },
    devil: { name: '악마의 주사위', icon: '🎲', now: '변이 하나 추가', gold: 170, boon: '골드 +170', curse: '남은 모든 웨이브에 변이가 하나씩 더 붙는다', dur: 99, mod: { affix: 1 } },
    hunt: { name: '사냥감 몰이', icon: '🦌', now: '적 수 +35%, 처치 골드 +40%', boon: '다음 3웨이브 동안 처치 골드 +40%', curse: '같은 동안 적 수 +35%', dur: 3, mod: { bounty: 1.4, count: 1.35 } },
    trapper: { name: '함정 장인', icon: '🪤', now: '적 체력 +20%', boon: '가시 덫 2개와 폭약통 1개 (한도와 별개)', curse: '다음 3웨이브 동안 적 체력 +20%', dur: 3, mod: { hp: 1.2 } },
  };

  /* ───────── 보물 룰렛 ─────────
   * 황금 사냥에서 보물 고블린을 잡으면 이 가운데 하나를 얻는다 (RD.grantTreasure) */
  RD.TREASURES = {
    unit: { name: '용병', icon: '⚔️', desc: '★★ 무작위 유닛 1명이 대기석에 합류 (길드에 없는 직업도 나온다)' },
    skill: { name: '전술서', icon: '📜', desc: '새 지휘관 스킬 1개' },
    relic: { name: '유물', icon: '💎', desc: '무작위 유물 1개' },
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
    bulwark: { name: '선봉의 방패', icon: '🔰', desc: '적을 붙잡고 있는 아군이 받는 피해 −20%.' },
    dice: { name: '도박사의 주사위', icon: '🎲', desc: '웨이브마다 상점 새로고침 1회 무료. 상점에 유물이 더 자주 나온다.' },
    banner: { name: '지휘관의 깃발', icon: '🚩', desc: '지휘력(배치 한도) +1. 지휘력 최대치와 별개라, 최대까지 올린 뒤에도 한 명을 더 세울 수 있다.' },
    lens: { name: '매의 눈 렌즈', icon: '🔭', desc: '원거리·마법 유닛 사거리 +0.7.' },
    heart: { name: '거인의 심장', icon: '❤️', desc: '모든 아군 최대 체력 +25%.' },
    hourglass: { name: '모래시계', icon: '⏳', desc: '모든 적 이동 속도 −12%.' },
    masonry: { name: '석공의 인장', icon: '🧱', desc: '성벽 최대 체력 +6. 웨이브를 막을 때마다 성벽 +1 회복.' },
    boots: { name: '바람의 장화', icon: '👢', desc: '모든 아군 이동 속도 +40%. 전투 중 재배치가 빨라진다.' },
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
    sappers: { name: '공병 소대', icon: '🔧', units: ['guard', 'engineer', 'engineer'], gold: 40, desc: '수호기사 · 공병 2' },
    coven: { name: '주술 결사', icon: '🔮', units: ['sword', 'hexer', 'archer'], gold: 50, desc: '검사 · 주술사 · 궁수' },
  };

  /* ───────── 유틸 ───────── */
  RD.makeRng = function (seed) {
    let a = seed >>> 0;
    const next = function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.get = () => a;                     // 저장·이어하기용: 지금 상태를 꺼내고 되돌린다
    next.set = (v) => { a = v >>> 0; };
    return next;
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
  RD.clamp = function (v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; };
})(typeof window !== 'undefined' ? window : globalThis);
