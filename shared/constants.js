// 클라이언트와 서버가 함께 쓰는 상수
export const GAME_NAME = '호랑이언덕';

export const TICK_HZ = 20;        // 서버 시뮬레이션 주기
export const SNAP_HZ = 10;        // 서버 → 클라 위치 스냅샷 주기
export const MOVE_SEND_HZ = 12;   // 클라 → 서버 이동 전송 주기

export const RUN_SPEED = 6.5;         // m/s
export const WADE_SPEED_MULT = 0.6;   // 물속(얕은 곳) 이동 배율
export const MAX_WADE_DEPTH = 1.0;    // 이보다 깊은 물은 못 들어감

export const AOI_CELL = 48;       // 관심 영역 셀 크기(m). 주변 3x3 셀이 보인다
export const INTERACT_RANGE = 3.6;
export const NPC_RANGE = 9;       // 상점/제작 등 NPC 거래 허용 거리(서버 검증)

export const INV_SIZE = 64;             // 처음부터 있는 가방 칸(한 줄에 8칸)
export const BAG = { step: 16, low: 4, costs: [1000, 4000, 12000, 30000, 60000, 120000] };      // 엽전을 내고 step 칸씩 늘린다. low: 빈칸이 이만큼 남으면 알린다
export const bagSize = (up) => INV_SIZE + BAG.step * up;
export const COLD_SPEED = 0.6;       // 몸이 얼었을 때의 걸음
export const MAX_LEVEL = 50;
export const TIER_MAX = 10;         // 장비 단계
// 그 레벨의 몬스터와 궤짝에서 나오는 장비의 단계. 레벨 다섯마다 하나씩 여덟째까지, 41부터는 열째(별빛). 아홉째(꿈쇠)는 꿈사냥에서만 빚는다
export const tierAt = (lv) => (lv > 40 ? 10 : Math.min(8, Math.floor(lv / 5) + 1));
export const CHAR_SLOTS = 5;

export const STAMINA_MAX = 100;
export const STAMINA_REGEN = 18;  // 초당
export const DODGE = { cost: 30, dist: 4.6, dur: 0.36, iframe: 0.42 };

// 기세·간파·자세
export const COMBAT = {
  rageMax: 100, rageLv: 5, rageBasic: 3, rageSkill: 2.4, rageEvade: 16, rageHurt: 3, rageBroke: 18,
  evadeMs: 330, evadeSta: 18, counterSec: 2.5, counterAtk: 0.3,          // 맞기 직전 evadeMs 안에 구르면 '간파'
  poiseBoss: 130, poiseElite: 26, brokenBoss: 4.5, brokenElite: 3.5, brokenDmg: 1.3,   // 자세가 무너진 동안 받는 피해 배율
  backDmg: 1.2, backDeg: 110,         // 등 뒤에서 때리면. 바라보는 쪽에서 backDeg 도보다 더 돌아간 자리
  cutKb: 2, cutBoss: 1.7, cutElite: 2.2, cutPoise: 0.3,       // 맥 끊기: 밀쳐 내는 힘이 cutKb 넘거나 기절시키는 공격으로. 끊긴 뒤 멈추는 초, 자세 막대 비율
  tokens: 2,                          // 한 사람을 한꺼번에 때리는 보통 몬스터 수. 나머지는 둘레를 돌며 기다린다
};
// 신명: 간파·되받아치기·맥 끊기·등 뒤 마무리로 쌓인다. 한 겹마다 경험치·엽전 +xp, 좋은 등급 +luck
// 숨 고르기: 들판에서 나를 노리는 적이 없고 wait 밀리초 동안 치고받지 않았으면 1초에 최대 체력의 rate 만큼 찬다. rest: 약이 없을 때 자동사냥이 쉬기 시작하고 다시 나서는 체력
export const BREATH = { wait: 1200, rate: 0.08, rest: [0.4, 0.85] };
export const SPIRIT = { max: 5, sec: 30, xp: 0.06, luck: 0.03 };

export const POTION_CD = 4;       // 물약 공용 재사용 시간(초)
export const DAY_LENGTH = 1200;   // 게임 속 하루(초)

export const DUEL = { reqRange: 12, countdown: 3, leash: 45, dmgMult: 0.35, timeout: 180 };

export const FRIENDS = { max: 50, asks: 30 };   // asks: 답을 기다리는 신청의 최대 수
export const PARTY = { max: 4, inviteSec: 20, keepSec: 180, shareRange: 60, xpBonus: 0.1 };   // xpBonus: 함께 있는 파티원 한 명당 경험치 가산

// 몬스터가 한 번에 여러 발을 쏠 때: 같은 사람이 full 발까지는 온전히, 그 뒤로는 rest 만큼만 아프다. 코앞에서 한꺼번에 다 맞아도 체력이 가득하면 버틴다
export const SALVO = { full: 2, rest: 0.25 };
export const DEATH = { respawnDelay: 3, xpLossPct: 0 };

export const EQUIP_SLOTS = ['weapon', 'head', 'body', 'feet', 'acc'];
export const EQUIP_SLOT_NAMES = { weapon: '무기', head: '투구', body: '갑옷', feet: '신발', acc: '노리개' };

export const LIFE_SKILLS = ['gather', 'fish', 'bug', 'clay', 'brew', 'cook', 'craft', 'trade'];
export const LIFE_NAMES = { gather: '채집', fish: '낚시', bug: '풀벌레', clay: '도자기', brew: '담그기', cook: '요리', craft: '제작', trade: '무역' };
export const LIFE_MAX_LEVEL = 40;
