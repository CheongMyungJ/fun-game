// 담그기: 독에 안쳐 두면 게임을 꺼 두어도 익는다. 익는 동안 세 번 저어 주면 맛이 깊어진다(덤 한 병)
const HOUR = 3600e3;
const J = (name, lv, h, inn, out, n, xp, c, say) => ({ name, lv, h, in: inn, out, n, xp, c, say });
export const BREWS = {
  honey: J('단물', 1, 0.5, { pumpkin: 1, ssuk: 2 }, 'honey', 3, 20, '#ffc04d', '풀벌레가 꼬이는 달큼한 물'),
  makgeolli: J('막걸리', 2, 2, { ssal: 4, nuruk: 1 }, 'dr_makgeolli', 3, 60, '#f6efdc', '뽀글뽀글 숨을 쉰다'),
  doenjang: J('된장', 4, 6, { kong: 6, jip: 3 }, 'doenjang', 4, 110, '#a8743a', '구수한 냄새가 담을 넘는다'),
  kimjang: J('김장 김치', 6, 5, { cabbage: 6, pepper: 4 }, 'food_kimjang', 4, 130, '#e2492e', '아삭하게 익어 간다'),
  gochujang: J('고추장', 8, 8, { pepper: 6, ssal: 3 }, 'gochujang', 4, 170, '#c0301e', '햇볕을 받아 붉어진다'),
  insamju: J('인삼주', 11, 10, { insam: 4, ssal: 4, nuruk: 2 }, 'dr_insamju', 3, 260, '#e8c878', '삼이 병 속에서 다리를 꼰다'),
  gamsik: J('감식초', 15, 12, { white_gam: 4, nuruk: 1 }, 'dr_gamsik', 3, 340, '#e88a3a', '코끝이 찡하다'),
  seolju: J('설삼주', 19, 14, { seolsam: 4, ssal: 6, nuruk: 2 }, 'dr_seolju', 3, 460, '#cfe6f8', '병에 성에가 낀다'),
  byeolju: J('별꽃주', 24, 16, { star_flower: 5, moon_rice: 3, nuruk: 3 }, 'dr_byeolju', 3, 640, '#b8a8ff', '밤이면 독 안에 별이 뜬다'),
  sansamju: J('백 년 산삼주', 30, 24, { sansam: 1, seolsam: 4, nuruk: 4 }, 'dr_sansamju', 2, 1100, '#f0b040', '뚜껑을 열면 산이 한숨을 쉰다'),
};
export const BREW_IDS = Object.keys(BREWS);
export const JARS = { base: 2, max: 6, stirs: [0.2, 0.45, 0.7], fast: 0.8 };      // 처음 가진 독, 가장 많을 때, 저을 수 있게 되는 때(익은 정도), 특기로 줄어드는 시간
// 담은 독: { k, at 담근 때(ms), h 익는 데 걸리는 시간, s 저은 표시(비트) }
export const ripe = (j, now) => Math.min(1, Math.max(0, (now - j.at) / (j.h * HOUR)));
export const ripeIn = (j, now) => Math.max(0, j.at + j.h * HOUR - now);
// 지금 저을 수 있는 차례(0~2). 없으면 -1. 때를 넘기면 그 차례는 지나간다
export function stirNow(j, now) { const u = ripe(j, now); if (u >= 1) return -1; let i = -1; for (let k = 0; k < JARS.stirs.length; k++) if (u >= JARS.stirs[k]) i = k; return i >= 0 && !(j.s & (1 << i)) ? i : -1; }
export const nextStir = (j, now) => { const u = ripe(j, now); for (const s of JARS.stirs) if (s > u) return (s - u) * j.h * HOUR; return null; };
export const stirCount = (j) => (j.s & 1) + ((j.s >> 1) & 1) + ((j.s >> 2) & 1);
export const BREW_Q = ['맛이 순하다', '맛이 괜찮다', '맛이 좋다', '맛이 깊다'];
export const brewYield = (j, more) => BREWS[j.k].n + (stirCount(j) === 3 ? 1 : 0) + (more ? 1 : 0);
export const brewXp = (j) => Math.round(BREWS[j.k].xp * (0.8 + 0.2 * stirCount(j)));
export const cleanJar = (j) => (j && Object.hasOwn(BREWS, j.k) && Number.isFinite(j.at) ? { k: j.k, at: Math.floor(j.at), h: Math.max(0.1, Math.min(48, Number(j.h) || BREWS[j.k].h)), s: (j.s | 0) & 7 } : null);
