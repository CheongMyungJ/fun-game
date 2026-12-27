// 절기 잔치: 한국 날짜에 맞춰 며칠 동안만 범골 마을 동쪽 빈터에 잔치 마당이 열린다. 놀이로 복을 모아 그 절기의 옷과 살림으로 바꾼다.
// 자리와 물건은 여기, 놀이 셈은 fest/, 서버는 server/game/festival.js, 화면은 client/src/fest/
import { FEST } from './nm/spots.js';
import { dayKey } from './day.js';
import { ITEMS } from './items.js';
import { FURN } from './home.js';
import { SIMS, replaySim, BELL } from './fest/games.js';
import { replayYut } from './fest/yut.js';
import { SONGS, songLen, judge } from './nm/jangdan.js';
import { FOES, LIMIT, replay } from './nm/ssireum.js';

export { FEST };
const DAY = 86400000, KST = 9 * 3600000;
export const FT = { lv: 3, r: 17, reach: 5.2, plays: 3, clear: 4, rite: 8, all: 10, sun: [0.2, 0.37], moon: [0.8, 0.2], bellAll: 108 };
// 음력 명절의 양력 날짜(한국 시각). 표가 끝나면 그 명절은 열리지 않는다(test/unit/festival.test.js 가 달력과 맞춰 본다)
const D = (s) => s.split(' ');
export const LUNAR = {
  seol: D('20270207 20280127 20290213 20300203 20310123 20320211 20330131 20340219 20350208 20360128 20370215 20380204 20390124 20400212'),
  boreum: D('20270221 20280210 20290227 20300217 20310206 20320225 20330214 20340305 20350222 20360211 20370301 20380218 20390207 20400226'),
  dano: D('20270609 20280528 20290616 20300605 20310624 20320612 20330601 20340620 20350610 20360530 20370618 20380607 20390527 20400614'),
  hangawi: D('20270915 20281003 20290922 20300912 20311001 20320919 20330908 20340927 20350916 20361004 20370924 20380913 20391002 20400921'),
};
const at0 = (s) => Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)) - KST;      // 그날 자정(한국 시각)

// 놀이. need: 별 하나·둘·셋을 받는 점수
export const GAMES = {
  bell: { name: '새해 종 치기', line: '울림이 가운데로 모이는 순간에 당목을 놓는다', need: [40, 65, 88], min: 25000 },
  yut: { name: '윷놀이', line: '말 두 동을 먼저 내면 이긴다. 잡으면 한 번 더', need: [14, 72, 88], min: 6000 },
  kite: { name: '연날리기', line: '바람이 셀 때 풀고 약할 때 감아 높이 올린다', need: [60, 150, 260], min: 0 },
  jwi: { name: '쥐불놀이', line: '불깡통을 돌려 활활 태운 뒤 달집에 던진다', need: [25, 60, 86], min: 8000 },
  geune: { name: '그네뛰기', line: '내려올 때 앉고 맨 아래에서 구른다. 방울 셋을 울려 보자', need: [36, 62, 85], min: 25000 },
  ssireum: { name: '천하장사 씨름', line: '힘을 주는 쪽으로 같이 밀고, 틈이 나면 다리를 건다', need: [20, 60, 86], min: 3000 },
  dance: { name: '강강술래', line: '손을 잡고 돌며 발을 맞춘다', need: [45, 68, 88], min: 20000 },
  song: { name: '송편 빚기', line: '굴리고, 채우고, 반달로 오므린다', need: [40, 65, 86], min: 8000 },
};
export const starOf = (g, pts) => GAMES[g].need.filter((v) => pts >= v).length;
export const bokOf = (star) => [3, 6, 9, 12][star];
export const GANG = 3, HWANG = 3;           // 강강술래의 가락(jangdan.js SONGS), 단옷날의 씨름꾼(ssireum.js FOES)
// 손놀림을 처음부터 다시 셈한다 → { pts, t } 또는 null
export function judgeGame(g, seed, m) {
  if (g === 'yut') return clean(m, 90, 9, null) ? replayYut(seed, m) : null;
  if (g === 'dance') { if (!clean(m, 1500, 1, songLen(SONGS[GANG]) + 2000)) return null; const b = judge(GANG, seed, m); return b && { pts: Math.round(b.score() * 100), t: m.at(-1)?.[0] || 0 }; }
  if (g === 'ssireum') { if (!clean(m, 600, 6, LIMIT + 2000)) return null; const b = replay(seed, HWANG, m); return b && { pts: b.over === 1 ? Math.round(62 + Math.max(0, b.me) * 0.38) : Math.round((1 - b.hp / FOES[HWANG].hp) * 40), t: b.t }; }
  if (!SIMS[g] || !clean(m, 900, 20, 200000)) return null; const r = replaySim(g, seed, m); return r && { pts: r.pts, t: r.t };
}
const clean = (m, max, kmax, tmax) => Array.isArray(m) && m.length <= max && m.every((a) => Array.isArray(a) && a.length === 2 && Number.isInteger(a[0]) && a[0] >= 0 && (tmax === null ? a[0] <= 1 : a[0] <= tmax) && Number.isInteger(a[1]) && a[1] >= 0 && a[1] <= kmax);

// 하루 한 번의 풍속. sky: 해나 달이 뜰 때만, buff: 한 시간 동안의 기운
const BUFF = [{ name: '건강한 기운', mhp: 0.06, regen: 4 }, { name: '재물 기운', gold: 0.12 }, { name: '배움의 기운', xp: 0.05 }];
export const WISHES = ['아프지 않게 해 주세요', '넉넉하게 해 주세요', '날마다 자라게 해 주세요'];
export const RITES = {
  sun: { name: '해돋이 소원', line: '동트는 언덕에서 새해 첫 해를 보며 소원을 빈다', sky: 'sun', opts: WISHES, done: ['해가 소원을 다 듣고 갔습니다.', '소원은 입 밖에 내면 두 배로 든든합니다.'] },
  sebae: { name: '세배', line: '어르신께 큰절을 올리고 덕담과 세뱃돈을 받는다', opts: ['건강하세요, 어르신', '복 많이 받으세요', '많이 가르쳐 주세요'], money: 1, done: ['그래, 너도 아프지 말고 올 한 해 펄펄 날아라.', '오냐, 복은 받는 게 아니라 짓는 것이란다. 많이 지어라.', '어제보다 오늘 하나 더 알면 그게 부자다. 부지런히 배워라.'] },
  bureom: { name: '부럼 깨기', line: '껍데기째 와작 깨물어 한 해 부스럼을 쫓는다', opts: ['호두를 깨문다', '땅콩을 깨문다', '잣을 깨문다'], done: ['와작! 소리 한번 시원하다. 올해는 부스럼이 얼씬도 못 하겠다.', '와작! 껍데기 속에서 엽전 냄새가 난다.', '와작! 이가 튼튼하니 뭐든 씹어 먹겠다.'] },
  changpo: { name: '창포물에 머리 감기', line: '창포를 우린 물에 머리를 감아 나쁜 기운을 씻어 낸다', opts: ['시원하게 감는다', '윤기 나게 감는다', '향기롭게 감는다'], done: ['정수리까지 시원하다. 더위도 비켜 가겠다.', '머리카락에서 엽전 같은 윤이 난다.', '창포 향이 코끝에 오래 남는다. 머리가 맑아졌다.'] },
  moon: { name: '달맞이 소원', line: '가장 둥근 달이 떠오를 때 소원을 빈다', sky: 'moon', opts: WISHES, done: ['달이 소원을 다 듣고 고개를 끄덕였습니다.', '토끼가 절구질을 멈추고 귀를 세웠습니다.'] },
};
export const buffOf = (w) => ({ id: 'fest', ...BUFF[w] });
export const riteOpen = (r, day) => { const k = RITES[r].sky; if (!k) return true; const [a, b] = FT[k]; return a < b ? day >= a && day < b : day >= a || day < b; };

// 자리. g 놀이 | rite 풍속 | shop 가게. x, z 와 r 은 마당 안의 자리(들머리가 +z), at 은 손님이 서는 곳
const SHOP = { shop: 1, id: 'shop', name: '잔치 봇짐', who: '떠돌이 만복', job: '절기를 따라 떠도는 봇짐장수', look: 'trader', x: 10.2, z: 2.6, r: -1.45, at: [7.4, 2.9], say: ['엽전은 됐고, 복으로만 받아! 잔칫날이잖아.', '이 옷은 지금 아니면 내년이야. 내년!', '복은 쟁여 둬도 안 썩어. 다음 잔치에도 받아 줄게.'] };
const YUT = { g: 'yut', id: 'yut', name: '윷판', who: '복례 할멈', job: '윷이라면 져 본 적이 드문 이', look: 'yutgranny', x: -9.4, z: 4.2, r: 1.75, at: [-6.6, 3.6], say: ['윷은 힘으로 던지는 게 아니야. 마음으로 던지는 게지.', '업고 가다 잡히면 두 배로 배 아프단다. 호호.', '모 나와라, 모! …에구, 도네.'] };
export const FESTS = {
  hae: { name: '새해 해맞이', short: '해맞이', c: '#ff9a4a', ic: 'fs_hae', from: [12, 30], days: 7, line: '종을 치고 첫 해를 보며 소원을 비는 이레', hello: '새해 해맞이 잔치가 열렸습니다. 범골 마을 동쪽 잔치 마당으로 오세요!',
    stalls: [
      { g: 'bell', id: 'bell', name: '범종각', who: '종지기 늘봄', job: '새벽마다 종을 치는 이', look: 'shaman', x: -5.9, z: -3.6, r: 0.6, at: [-4.2, -2.0], say: ['종은 세게 치는 게 아니라 기다렸다 치는 거예요.', '울림이 가운데로 모일 때, 그때 놓으세요.', '열두 번이면 열두 달이 다 맑아진대요.'] },
      YUT, { rite: 'sun', id: 'sun', name: '해맞이 언덕', who: '해맞이꾼 동틀', job: '한 해도 해돋이를 거른 적 없는 이', look: 'farmer', x: 5.2, z: -9.8, r: -0.5, at: [3.4, -8.4], say: ['저기 저 강 너머, 저기서 뜹니다!', '첫 해는 귀가 밝아요. 작게 빌어도 다 들어요.', '졸려도 참아요. 이거 보려고 일 년을 기다렸으니까.'] }, SHOP],
    goods: [['c_head_haedoji', 70], ['c_body_haedoji', 130], ['c_back_jong', 100], ['@haepan', 50]] },
  seol: { name: '설날', short: '설날', c: '#ff6a7a', ic: 'fs_seol', lunar: [-2, 5], line: '세배를 드리고 윷을 놀고 연을 띄우는 여드레', hello: '설날 잔치가 열렸습니다. 범골 마을 동쪽 잔치 마당에서 어르신이 기다리십니다!',
    stalls: [
      { ...YUT, x: -4.2, z: -3.6, r: 0.4, at: [-2.6, -1.4] },
      { g: 'kite', id: 'kite', name: '연 띄우는 자리', who: '연장이 하늬', job: '바람 냄새를 맡는 연장이', look: 'piper', x: -10, z: 4.4, r: 1.7, at: [-7.2, 3.8], say: ['줄이 우는 소리가 들리면 풀어 줘야 해요. 안 그럼 끊어져요.', '액막이연은 마지막 날에 끊어 보내는 거예요.', '바람이 자면 감고, 바람이 불면 놓고. 그게 다예요.'] },
      { rite: 'sebae', id: 'sebae', name: '세배 자리', who: '백수 어르신', job: '올해로 아흔아홉', look: 'elder', x: 5.4, z: -7.6, r: -0.45, at: [4, -4.8], say: ['어서 오너라. 떡국은 먹었느냐?', '한 그릇에 한 살이니, 나는 이제 떡국은 그만 먹으련다.', '절은 허리로 하는 게 아니라 마음으로 하는 게야. 그래도 허리는 숙여라.'] }, SHOP],
    goods: [['c_head_bokgeon', 70], ['c_body_seolbim', 130], ['c_back_jori', 100], ['@yutsang', 50]] },
  boreum: { name: '정월 대보름', short: '대보름', c: '#ffd36a', ic: 'fs_boreum', lunar: [-2, 3], line: '쥐불을 돌리고 달집을 태우는 엿새', hello: '정월 대보름 잔치가 열렸습니다. 범골 마을 동쪽 잔치 마당에서 달집을 태웁니다!',
    stalls: [
      { g: 'jwi', id: 'jwi', name: '쥐불 놓는 논두렁', who: '불깡통 돌쇠', job: '깡통에 구멍을 제일 잘 뚫는 이', look: 'child', x: -5.4, z: -1.8, r: 0.6, at: [-3.6, 0.6], say: ['발치를 지날 때 휙! 그때 힘을 줘야 돼요!', '활활 타면 놓는 거예요. 겁내면 더 안 날아가요!', '눈썹 조심하세요. 저는 작년에 한 짝 탔어요.'] },
      { ...YUT, x: -10.2, z: 6, r: 1.9, at: [-7.4, 5.6] },
      { rite: 'bureom', id: 'bureom', name: '부럼 소쿠리', who: '감골 할멈', job: '이가 다섯 개 남은 이', look: 'gamgranny', x: 6.6, z: -6.8, r: -0.6, at: [4.9, -4.4], say: ['나이 수대로 깨물라는데, 나는 하나 깨물면 이가 하나 가.', '와작 소리가 커야 부스럼이 놀라 도망간단다.', '내 더위 사 가라! …어이쿠, 벌써 팔았네.'] }, SHOP],
    goods: [['c_head_dalto', 70], ['c_body_boreum', 130], ['c_back_daldeung', 100], ['@daldeung', 50]] },
  dano: { name: '단오', short: '단오', c: '#5fd89a', ic: 'fs_dano', lunar: [-2, 4], line: '그네를 뛰고 씨름을 겨루는 이레', hello: '단오 잔치가 열렸습니다. 범골 마을 동쪽 잔치 마당에 그네를 매었습니다!',
    stalls: [
      { g: 'geune', id: 'geune', name: '그네 터', who: '그네꾼 버들', job: '구름을 차 본 적이 있다는 이', look: 'lady', x: -4.9, z: -7.2, r: 0.35, at: [-3.6, -5.2], say: ['내려올 때 앉고, 맨 밑에서 힘껏 굴러요!', '세 번째 방울을 울리면 강 건너 산이 보여요.', '무서우면 멀리 봐요. 발밑 보지 말고!'] },
      { g: 'ssireum', id: 'ssireum', name: '모래판', who: '황소 장사', job: '황소를 세 마리나 탄 이', look: 'bullman', x: -9.4, z: 5.6, r: 1.9, at: [-6.6, 5.4], say: ['황소 주랴, 비단 주랴! 이기면 다 줄게!', '작년에 진 건 배가 고파서였다. 올해는 세 그릇 먹었다.', '샅바 단단히 쥐어라!'] },
      { rite: 'changpo', id: 'changpo', name: '창포물 항아리', who: '창포 아낙 연이', job: '물가에서 창포를 베는 이', look: 'villager_f', x: 6.4, z: -6.8, r: -0.6, at: [4.8, -4.4], say: ['꽃창포 말고 이 창포라야 향이 나요.', '여름 내내 더위를 안 탄대요. 정말로요!', '뿌리는 깎아서 비녀로 꽂으면 되고요.'] }, SHOP],
    goods: [['c_head_changpo', 70], ['c_body_mosi', 130], ['c_back_danoseon', 100], ['@changpo', 50]] },
  hangawi: { name: '한가위', short: '한가위', c: '#ffb84a', ic: 'fs_hangawi', lunar: [-3, 4], line: '송편을 빚고 손을 잡고 도는 여드레', hello: '한가위 잔치가 열렸습니다. 범골 마을 동쪽 잔치 마당에서 강강술래를 돕니다!',
    stalls: [
      { g: 'dance', id: 'dance', name: '강강술래 마당', who: '선소리꾼 달래', job: '메기는 소리를 맡은 이', look: 'tavern', x: -4.6, z: -5.2, r: 0.4, at: [-2.8, -2.8], say: ['내가 메기면 다 같이 받는 거예요. 강강술래!', '손만 놓지 않으면 넘어져도 안 넘어져요.', '달이 높을수록 발이 빨라져요.'] },
      { g: 'song', id: 'song', name: '송편 멍석', who: '송편 어멈', job: '손이 제일 빠른 이', look: 'tteok', x: -9.8, z: 4.4, r: 1.75, at: [-7, 3.8], say: ['예쁘게 빚으면 예쁜 사람 만난다더라. 나는 틀렸지만!', '소를 욕심내면 터져. 사람도 그렇고.', '귀퉁이까지 꼭꼭 눌러. 달이 새면 안 되니까.'] },
      { rite: 'moon', id: 'moon', name: '달맞이 언덕', who: '달맞이꾼 동틀', job: '해돋이도 달돋이도 거르지 않는 이', look: 'farmer', x: 5.2, z: -9.8, r: -0.5, at: [3.4, -8.4], say: ['저 강 너머에서 쟁반만 한 게 올라옵니다!', '제일 먼저 본 사람이 제일 먼저 듣는대요.', '토끼 보이죠? 안 보이면 마음이 급한 거예요.'] }, SHOP],
    goods: [['c_head_gamttae', 70], ['c_body_hangabim', 130], ['c_back_oktokki', 100], ['@songsoban', 50]] },
};
export const FEST_IDS = Object.keys(FESTS);
// 어느 잔치에나 있는 물건 [무엇, 몇 개, 복]
export const STAPLES = [['stone_w', 2, 12], ['stone_a', 2, 10], ['essence', 25, 8], ['jade', 1, 12], ['food_tteokguk', 2, 6]];
export const goodsOf = (f) => [...FESTS[f].goods.map(([k, c]) => (k[0] === '@' ? { furn: k.slice(1), n: 1, c, once: 1 } : { id: k, n: 1, c, once: 1 })), ...STAPLES.map(([id, n, c]) => ({ id, n, c }))];
export const goodName = (g) => (g.furn ? FURN[g.furn].name : ITEMS[g.id].name);
export const gamesOf = (f) => FESTS[f].stalls.filter((s) => s.g).map((s) => s.g);

// ---------------------------------------------------------------- 때
// 지금 열린 잔치 { id, key(잔치·해), from, until } 또는 null
const WIN = (() => {
  const out = []; for (let y = 2026; y <= 2040; y++) { const a = Date.UTC(y, FESTS.hae.from[0] - 1, FESTS.hae.from[1]) - KST; out.push({ id: 'hae', key: 'hae' + (y + 1), from: a, until: a + FESTS.hae.days * DAY }); }
  for (const id of FEST_IDS) if (LUNAR[id]) for (const s of LUNAR[id]) { const [a, b] = FESTS[id].lunar, t = at0(s); out.push({ id, key: id + s.slice(0, 4), from: t + a * DAY, until: t + (b + 1) * DAY }); }
  return out.sort((a, b) => a.from - b.from);
})();
export const WINDOWS = WIN;
export const festAt = (now) => WIN.find((w) => now >= w.from && now < w.until) || null;
export const nextFest = (now) => WIN.find((w) => w.from > now) || null;
// 며칠째인가(1부터), 며칠 남았나
export const festDay = (w, now) => ({ n: Math.floor((now - w.from) / DAY) + 1, of: Math.round((w.until - w.from) / DAY), left: Math.max(0, w.until - now) });
export const daysTo = (w, now) => Math.ceil((w.from - now) / DAY);

// ---------------------------------------------------------------- 저장
// { bok 모은 복, key: 마지막으로 논 잔치, day, n: { 놀이: 오늘 복을 받은 판 수 }, r: 오늘 풍속을 했는가, a: 오늘 다 즐겼는가, b: { 놀이: 가장 잘한 점수 }, got: [이 잔치에서 바꾼 물건], c: 여태 논 판 수, w: 다녀간 잔치들(비트) }
export function cleanFt(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, int = (v, hi) => Math.min(hi, Math.max(0, v | 0)), n = {}, b = {};
  for (const g of Object.keys(GAMES)) { const a = int(r.n?.[g], FT.plays), c = int(r.b?.[g], 400); if (a) n[g] = a; if (c) b[g] = c; }
  const goods = new Set(FEST_IDS.flatMap((f) => FESTS[f].goods.map(([k]) => k)));
  return { bok: int(r.bok, 99999), key: typeof r.key === 'string' && /^[a-z]{3,8}\d{4}$/.test(r.key) ? r.key : '', day: typeof r.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(r.day) ? r.day : '', n, r: int(r.r, 1), a: int(r.a, 1), b,
    got: Array.isArray(r.got) ? [...new Set(r.got.filter((k) => goods.has(k)))] : [], c: int(r.c, 1e6), w: int(r.w, (1 << FEST_IDS.length) - 1) };
}
// 날이 바뀌면 오늘의 셈을, 잔치가 바뀌면 바꾼 물건을 비운다
export function rollFt(ft, now, key = '') { const d = dayKey(now); let was = false; if (ft.day !== d) { ft.day = d; ft.n = {}; ft.r = 0; ft.a = 0; was = true; } if (key && ft.key !== key) { ft.key = key; ft.got = []; was = true; } return was; }
export const goodKey = (g) => (g.furn ? '@' + g.furn : g.id);
// 오늘 남은 것
export const leftToday = (ft, f, now) => { const same = ft.day === dayKey(now); return gamesOf(f).reduce((a, g) => a + FT.plays - (same ? ft.n[g] || 0 : 0), 0) + (same && ft.r ? 0 : 1); };
export { BELL };
