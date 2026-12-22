// 문파: 규칙, 등급, 문파 레벨이 주는 힘, 주간 의뢰. 의뢰는 주(월요일)와 문파원 수만으로 정해지므로 서버와 클라이언트가 같은 목록을 만든다.
import { mulberry32 } from './noise.js';

export const GUILD = { minLv: 10, cost: 5000, max: 30, maxLevel: 10, noteMax: 100, asksMax: 20, myAsksMax: 5 };
export const GUILD_NAME_RE = /^[가-힣a-zA-Z0-9]{2,8}$/;
// 등급: 0 문하, 1 장로(초대·신청 받기·문하 내보내기·알림글), 2 문주
export const GRADES = ['문하', '장로', '문주'];

// 다음 문파 레벨까지 모아야 하는 문파 경험치
export const guildNeed = (level) => (level >= GUILD.maxLevel ? 0 : 200 + 100 * level);
// 문파 레벨이 문파원 모두에게 주는 힘(능력 배율, gear.js 의 이름)
export const guildMods = (level) => ({ xp: level * 0.01, gold: level * 0.01 });
export const QUEST_XP = 100, ALL_XP = 100;   // 주간 의뢰 하나에 / 셋을 모두 끝내면 덤으로

// 주간 의뢰: [세는 이름(deeds.js 의 countDeed 와 같다), 이름, 하는 일, 한 사람 몫]. 묶음마다 하나씩 뽑는다
const POOLS = [
  [['kill', '우리 땅 지키기', '몬스터 처치', 300], ['elite', '우두머리 솎기', '정예 몬스터 처치', 8], ['broke', '빈틈 노리기', '적의 자세 무너뜨리기', 40], ['evade', '눈썰미 겨루기', '공격 간파하기', 60]],
  [['gather', '곳간 채우기', '채집하기', 60], ['fish', '물때 맞추기', '물고기 낚기', 40], ['craft', '솜씨 모으기', '요리하거나 만들기', 25], ['tradeSell', '문파 장삿길', '다른 마을에 무역품 팔기', 40]],
  [['dungeon', '던전 탐험', '던전 끝까지 깨기', 3], ['event', '어려운 이웃 돕기', '돌발 사건 해결', 5], ['boss', '큰 사냥', '우두머리 처치', 5]],
];
function seedOf(s) { let h = 11; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h >>> 0; }
// 보기 좋은 수로 다듬기: 두 자리만 남긴다
function neat(n) { const k = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.max(1, Math.round(n / k) * k); }

// week: weekKey(now), size: 문파원 수(많을수록 목표가 늘지만, 한 사람 몫은 줄어든다)
export function guildQuests(week, size) {
  const rnd = mulberry32(seedOf('guild' + week)), k = Math.max(1, Math.min(GUILD.max, size)) ** 0.85;
  return POOLS.map((pool) => {
    const [key, name, label, base] = pool[Math.floor(rnd() * pool.length)];
    return { key, name, label, n: neat(base * k) };
  });
}
export const GUILD_KEYS = new Set(POOLS.flat().map((q) => q[0]));

// 문파 경험치를 더한다. g: { level, xp } 를 고치고 오른 레벨 수를 돌려준다
export function addGuildXp(g, xp) {
  let up = 0;
  g.xp += xp;
  while (g.level < GUILD.maxLevel && g.xp >= guildNeed(g.level)) { g.xp -= guildNeed(g.level); g.level++; up++; }
  if (g.level >= GUILD.maxLevel) g.xp = 0;
  return up;
}
