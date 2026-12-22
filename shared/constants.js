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

export const INV_SIZE = 40;
export const MAX_LEVEL = 30;
export const CHAR_SLOTS = 4;

export const STAMINA_MAX = 100;
export const STAMINA_REGEN = 18;  // 초당
export const DODGE = { cost: 30, dist: 4.6, dur: 0.36, iframe: 0.42 };

// 기세·간파·자세
export const COMBAT = {
  rageMax: 100, rageLv: 5, rageBasic: 3, rageSkill: 2.4, rageEvade: 16, rageHurt: 3, rageBroke: 18,
  evadeMs: 330, evadeSta: 18, counterSec: 2.5, counterAtk: 0.3,          // 맞기 직전 evadeMs 안에 구르면 '간파'
  poiseBoss: 130, poiseElite: 26, brokenBoss: 4.5, brokenElite: 3.5, brokenDmg: 1.3,   // 자세가 무너진 동안 받는 피해 배율
};

export const POTION_CD = 4;       // 물약 공용 재사용 시간(초)
export const DAY_LENGTH = 1200;   // 게임 속 하루(초)

export const DUEL = { reqRange: 12, countdown: 3, leash: 45, dmgMult: 0.35, timeout: 180 };

export const FRIENDS = { max: 50, asks: 30 };   // asks: 답을 기다리는 신청의 최대 수
export const PARTY = { max: 4, inviteSec: 20, keepSec: 180, shareRange: 60, xpBonus: 0.1 };   // xpBonus: 함께 있는 파티원 한 명당 경험치 가산

export const DEATH = { respawnDelay: 3, xpLossPct: 0 };

export const EQUIP_SLOTS = ['weapon', 'head', 'body', 'feet', 'acc'];
export const EQUIP_SLOT_NAMES = { weapon: '무기', head: '투구', body: '갑옷', feet: '신발', acc: '노리개' };

export const LIFE_SKILLS = ['gather', 'fish', 'cook', 'craft', 'trade'];
export const LIFE_NAMES = { gather: '채집', fish: '낚시', cook: '요리', craft: '제작', trade: '무역' };
export const LIFE_MAX_LEVEL = 20;
