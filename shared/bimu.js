// 비무 대회: 조선의 무과 시험을 본뜬 일대일 겨루기. 규칙·점수·보상·버릇을 서버와 화면이 함께 쓴다(server/game/bimu.js, bimubot.js)
//   비무장에 서면 레벨도 장비도 두고 온다. 모두가 직업마다 정해진 몸으로, 제가 고른 기술과 비결로만 겨룬다. 세 판 두 승
//   기다려도 짝이 없으면 '본뜬 상대'가 나온다. 다른 사람이 겨루던 버릇(거리, 구르는 때, 즐겨 쓰는 기술)까지 따라 한다
//   구경꾼의 흥: 솜씨를 부리면 오르고 달아나기만 하면 식는다. 가득 차면 잠시 흥바람이 분다
import { hourXp } from './pace.js';
import { CLASSES, SKILLS, getAction, kitOf } from './classes.js';
import { MOD_KEYS } from './gear.js';
import { weekKey, msToNextWeek } from './trial.js';
import { dayKey } from './daily.js';
import { defaultFace, encodeFace } from './face.js';
import { josa } from './josa.js';

export const BIMU = {
  lv: 10, npc: 'judge_ring', wins: 2,
  wait: 9, alone: 2.2,                                  // 사람을 찾아보는 시간(초). 겨룰 만한 사람이 아무도 없으면 alone
  near: 70, widen: 45,                                  // 점수 차이가 이만큼 안이면 짝이 된다. 1초마다 widen 씩 너그러워진다
  intro: 5.4, ready: 3.4, sec: 60, gap: 3.3, over: 4.6, // 첫 판 앞의 소개, 판마다의 준비, 한 판의 길이, 판 사이, 끝난 뒤
  back: 30,                                             // 앞 판을 내준 쪽은 이만큼의 기세를 안고 시작한다
  ult: 0.52, fx: 0.8, stun: 0.5, stunMax: 0.9, firm: 2.6, slow: 0.7,   // 필살기·딸린 효과의 피해 배율, 기절 배율과 한도, 풀린 뒤 버티는 초, 느려지는 배율
  shove: 0.5, shoveMax: 3.2, shoveCd: 0.9,              // 밀치고 당기는 배율, 한도(m), 잇달아 밀리지 않는 초
  base: 1000, min: 600, max: 3000, k: 32, kNew: 52, fresh: 8, soft: 1100, keep: 0.75,       // 점수: 처음, 바닥, 한 번에 오르내리는 폭(처음 몇 번은 크게), soft 아래서는 절반만 잃는다, 주가 바뀌면 남는 몫
  rank: 3,                                              // 한 주에 이만큼 겨뤄야 순위에 든다
  day: 8, first: 6,                                     // 하루에 보상을 온전히 받는 횟수, 그날 첫 승의 덤(비무패)
  shade: 5,                                             // 내 본뜬 모습이 남을 이겼을 때 하루에 받는 보답의 횟수
  ghosts: 80,
};

// ---------------------------------------------------------------- 급수: 점수가 at 을 넘으면 붙는다. wk 는 한 주의 상
export const TIERS = [
  { id: 'none', name: '무명', at: 0, c: '#9aa6b8', line: '아직 이름이 나지 않았다.', wk: { tok: 6, gold: 300, items: [['essence', 5]] } },
  { id: 'hyang', name: '향시', at: 1080, c: '#8fc6a2', line: '고을에서 뽑힌 솜씨.', wk: { tok: 14, gold: 900, items: [['essence', 12], ['stone_a', 1]] } },
  { id: 'cho', name: '초시', at: 1180, c: '#6fb0e8', line: '한양에 이름이 올랐다.', wk: { tok: 24, gold: 2000, items: [['essence', 24], ['stone_w', 1], ['stone_a', 1]] } },
  { id: 'bok', name: '복시', at: 1300, c: '#b08cf0', line: '스물여덟 사람 안에 들었다.', wk: { tok: 38, gold: 3800, items: [['essence', 40], ['stone_w', 2], ['stone_a', 2]] } },
  { id: 'jeon', name: '전시', at: 1450, c: '#ffb648', line: '임금 앞에서 솜씨를 겨룬다.', wk: { tok: 56, gold: 6500, items: [['essence', 65], ['stone_w', 3], ['stone_a', 3]] } },
];
export const tierNo = (r) => { let i = 0; while (TIERS[i + 1] && r >= TIERS[i + 1].at) i++; return i; };
export const tierOf = (r) => TIERS[tierNo(r)];
// 한 주를 마쳤을 때의 첫째·둘째·셋째. 다음 한 주 동안 이름 앞에 달린다
export const LAUREL = [{ name: '장원', c: '#ffd24a', tok: 60 }, { name: '방안', c: '#dfe8f4', tok: 40 }, { name: '탐화', c: '#f0a870', tok: 30 }];
export function weekPrize(tier, rank) {
  const w = TIERS[tier]?.wk; if (!w) return null;
  return { tok: w.tok + (LAUREL[rank - 1]?.tok || (rank && rank <= 10 ? 15 : 0)), gold: w.gold, items: w.items };
}

// 이긴 쪽이 얻는 점수. s: 이겼으면 1, n: 이제껏 겨룬 횟수
export function ratingShift(mine, his, s, n = 99, sweep = false) {
  const e = 1 / (1 + 10 ** ((his - mine) / 400)), k = n < BIMU.fresh ? BIMU.kNew : BIMU.k;
  let d = k * (s - e);
  if (s && sweep) d += 3;
  if (!s && mine < BIMU.soft) d *= 0.5;
  d = s ? Math.max(1, Math.round(d)) : Math.min(-1, Math.round(d));
  return Math.max(BIMU.min, Math.min(BIMU.max, mine + d)) - mine;
}
// 한 번 겨루고 받는 것. left: 오늘 온전히 받을 수 있는 횟수가 남았나
export function bout(lv, win, left) {
  const k = left ? 1 : 0.2;
  return { tok: left ? (win ? 4 : 2) : win ? 1 : 0, gold: Math.round((60 + lv * 14) * (win ? 1 : 0.5) * k), xp: Math.round(hourXp(lv) * 0.1 * (win ? 1 : 0.55) * k) };
}

// ---------------------------------------------------------------- 비무장의 몸: 레벨과 장비가 달라도 모두 같다
//   at: 공격력 [기술이 적을 때, 레벨 25부터, 둘째 무기까지]. 본뜬 상대끼리 수천 판을 겨루게 해 어느 쪽도 절반 가까이 이기도록 맞춘 값이다
//   피해 = at × 기술 배율 × 100/(100+2def). LACK: 못 배운 기술 하나마다 체력이 이만큼 는다(레벨이 낮아도 겨룰 만하게)
export const BODY = {
  swordsman: { hp: 2300, mp: 190, at: [40.8, 37.5, 37], def: 9, crit: 0.08 },
  archer: { hp: 2050, mp: 230, at: [47.2, 41.2, 39.5], def: 3, crit: 0.1 },
  mage: { hp: 2100, mp: 330, at: [53.8, 49.8, 48.2], def: 3, crit: 0.08 },
  assassin: { hp: 1950, mp: 230, at: [47.5, 42, 36.6], def: 4, crit: 0.12 },
  mudang: { hp: 2000, mp: 300, at: [42, 40, 44], def: 4, crit: 0.08 },
};
export const LACK = 0.045;
// 못 배운 기술의 수(둘째 무기는 통째로 셋으로 친다)
export const lackOf = (classId, lv, two) => CLASSES[classId].skills.filter((k) => SKILLS[k].lv > lv).length + (two ? 0 : 3);
export function ringStats(classId, lv, two, buffs = []) {
  const b = BODY[classId], m = {};
  for (const k of MOD_KEYS) m[k] = 0;
  for (const o of buffs) for (const k of MOD_KEYS) if (o[k]) m[k] += o[k];
  return {
    mhp: Math.round(b.hp * (1 + LACK * lackOf(classId, lv, two))), mmp: b.mp, atk: Math.round(b.at[two ? 2 : lv >= 25 ? 1 : 0] * (1 + m.atk) * 10) / 10, def: Math.round(b.def * (1 + m.def) + (m.def ? 14 * m.def : 0)),
    crit: Math.min(0.75, b.crit + m.crit), regen: 0, mods: { ...m, sta: Math.max(0, m.sta), mpr: m.mpr + 1.5 },
  };
}

// ---------------------------------------------------------------- 흥(구경꾼): 0~100
export const HEUNG = {
  max: 100, sec: 7, atk: 0.15, sta: 0.7,                // 흥바람이 부는 초와 그동안의 힘
  dmg: 0.045, fresh: 3.5, same: 0.45, evade: 15, parry: 18, ult: 12, down: 8,       // 준 피해 1당, 앞과 다른 기술로 맞히면, 같은 기술만 되풀이하면 곱하는 값, 간파, 되받아치기, 필살기, 상대가 기절
  calm: 3.2, cool: 5,                                   // calm 초 동안 아무도 맞히지 못하면 1초에 cool 씩 식는다
};
// 추임새
export const CHEERS = {
  evade: ['얼쑤!', '저걸 피하네!', '눈이 뒤에도 달렸나!', '잘한다!'],
  parry: ['되받아쳤다!', '옳거니!', '칼이 살아 있구먼!'],
  ult: ['나온다, 나온다!', '저게 바로 그거여!', '으아아!'],
  hot: ['얼씨구 좋다!', '흥이 난다!', '지화자!'],
  cold: ['거 뭣들 하는 게야!', '하품 나오네.', '국밥이나 먹으러 갈까.', '어서 붙어라!'],
  low: ['아이고, 저 양반 큰일 났네!', '조금만 버텨라!', '끝장을 봐라!'],
  ko: ['만세!', '이겼다!', '장하다!'],
};
// 심판의 외침
export const JUDGE = { rounds: ['첫째 판!', '둘째 판!', '마지막 판!'], go: '겨루어라!', up: '그만! 거기까지!', time: '북이 울렸다! 그만!' };

// ---------------------------------------------------------------- 버릇: 겨루는 동안 몸에 밴 것. 본뜬 상대가 그대로 따라 한다
//   n 본 판 수, gap 두는 거리(m), dodge 큰 기술을 피한 몫(0~1), roll 1분에 구른 횟수, hold 기세가 찬 뒤 필살기를 아낀 초, swap 1분에 무기를 바꾼 횟수, use 기술마다 쓴 몫, op 판을 여는 기술, rest 손을 쉬는 몫(0~1)
export const newHabit = () => ({ n: 0, gap: 0, dodge: 0.35, roll: 8, hold: 4, swap: 3, rest: 0.3, use: {}, op: '' });
const num = (v, lo, hi, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.max(lo, Math.min(hi, Number(v))) : d);
const known = (classId, k) => typeof k === 'string' && !!getAction(classId, k);
export function cleanHabit(raw, classId) {
  const d = newHabit(), out = { n: Math.floor(num(raw?.n, 0, 9999, 0)), gap: num(raw?.gap, 0, 27, 0), dodge: num(raw?.dodge, 0, 1, d.dodge), roll: num(raw?.roll, 0, 90, d.roll), hold: num(raw?.hold, 0, 60, d.hold), swap: num(raw?.swap, 0, 60, d.swap), rest: num(raw?.rest, 0, 1, d.rest), use: {}, op: known(classId, raw?.op) ? raw.op : '' };
  if (raw?.use && typeof raw.use === 'object') for (const k of Object.keys(raw.use).slice(0, 24)) if (k[0] !== 'b' && known(classId, k)) out.use[k] = num(raw.use[k], 0, 1, 0);
  return out;
}
// 한 판에서 본 것(s)을 몸에 밴 버릇에 섞는다
export function learnHabit(h, s) {
  const a = 1 / Math.min(h.n + 1, 8), mix = (k) => { if (Number.isFinite(s[k])) h[k] = Math.round((h[k] * (1 - a) + s[k] * a) * 100) / 100; };
  if (!h.n) h.gap = s.gap || 0;
  for (const k of ['gap', 'dodge', 'roll', 'hold', 'swap', 'rest']) mix(k);
  for (const k of new Set([...Object.keys(h.use), ...Object.keys(s.use || {})])) { h.use[k] = Math.round(((h.use[k] || 0) * (1 - a) + (s.use?.[k] || 0) * a) * 1000) / 1000; if (h.use[k] < 0.004) delete h.use[k]; }
  if (s.op) h.op = s.op;
  h.n++;
  return h;
}
// 버릇을 말로. 겨루기 전의 소개와 비무 창에 적는다
export function habitLines(h, classId, max = 3) {
  if (!h?.n) return ['아직 버릇이 읽히지 않는다'];
  const out = [], reach = CLASSES[classId].range, top = Object.entries(h.use).filter(([k]) => !k.endsWith('_ult') && SKILLS[k] && SKILLS[k].swap === undefined).sort((a, b) => b[1] - a[1])[0];
  if (h.gap && h.gap < (reach > 8 ? 5.2 : 3)) out.push('바짝 붙어 몰아친다'); else if (h.gap > (reach > 8 ? 10 : 6.5)) out.push('멀찍이서 틈을 본다');
  if (h.dodge > 0.58) out.push('큰 기술을 잘 피한다'); else if (h.dodge < 0.2) out.push('맞으면서도 밀고 들어온다');
  if (h.hold < 1.6) out.push('필살기를 아끼지 않는다'); else if (h.hold > 8) out.push('필살기를 끝까지 아껴 둔다');
  if (h.roll > 17) out.push('쉴 새 없이 구른다');
  if (h.swap > 6.5) out.push('무기를 자주 바꿔 쥔다');
  if (h.rest > 0.55) out.push('손이 느긋하다');
  if (top && top[1] > 0.2) out.push(`${josa(SKILLS[top[0]].name, '을')} 즐겨 쓴다`);
  if (!out.length) out.push('빈틈없이 고르게 싸운다');
  return out.slice(0, max);
}

// ---------------------------------------------------------------- 비무장을 지키는 이들: 본뜰 사람이 없을 때 나온다
//   s: 겨루는 솜씨에 해당하는 점수, lk: 겉모습(looks.js), h: 버릇, two: 둘째 무기까지 쓰나
// t: 장비 단계, wear: 부위마다 입은 것, face: 생김새에서 본디와 다른 것
const lookOf = (c, [t, wear, face]) => ['weapon', 'head', 'face', 'body', 'back', 'feet', 'acc'].map((k) => wear[k] ?? (k === 'weapon' || k === 'body' || k === 'feet' ? t : '')).join('.') + '.' + encodeFace({ ...defaultFace(c, 1), real: 1, ...face });
const F = (id, name, c, r, title, lk, h, lv, two, hi, win, lose) => ({ id, n: name, c, r, title, lk: lookOf(c, lk), h: { ...newHabit(), n: 9, ...h }, lv, two, say: { hi, win, lose } });
export const FIGHTERS = [
  F('kkomaeng', '꼬맹이', 'swordsman', 820, '서당을 빼먹은 아이', [2, { body: 'dopo', feet: 'jipsin' }, { sex: 0, tall: 0, head: 4, hair: 5, bang: 5, eyeS: 3, cheek: 2 }], { gap: 2.4, dodge: 0.1, roll: 3, hold: 1, rest: 0.7, use: { sw_dash: 0.6, sw_spin: 0.4 } }, 12, 0, '나, 나도 한다니까요!', '우와, 진짜 이겼다!', '훈장님한테는 이르지 마세요….'),
  F('tteokdae', '떡대', 'swordsman', 900, '장터의 씨름꾼', [3, { body: 'baeja', feet: 'mokhwa' }, { sex: 0, tall: 6, shape: 3, head: 2, hair: 7, bang: 3, beard: 2, brow: 2, imp: 2, mus: 4, sho: 3, skin: 3 }], { gap: 2.2, dodge: 0.08, roll: 2, hold: 0.8, rest: 0.55, use: { sw_roar: 0.4, sw_tiger: 0.4, sw_spin: 0.2 } }, 15, 0, '힘이면 다 되는 거 아니여?', '봤지? 힘이라니까!', '어이쿠, 힘만으로는 안 되네.'),
  F('hapum', '하품', 'archer', 950, '낮잠 자다 나온 포수', [3, { head: 'satgat', feet: 'jipsin', acc: 'gourd' }, { sex: 0, eye: 4, hair: 2, beard: 3, skin: 3 }], { gap: 11, dodge: 0.15, roll: 4, hold: 9, rest: 0.75, use: { ar_rapid: 0.5, ar_rain: 0.5 } }, 16, 0, '하아암…. 빨리 끝내고 자자.', '음냐, 이겼나?', '졌으니 이제 자도 되지?'),
  F('deolleong', '덜렁이', 'mage', 1010, '스승 몰래 나온 도사', [4, { head: 'gat', body: 'dopo' }, { sex: 0, tall: 2, eye: 7, hair: 3, mark: 4, eyeS: 3 }], { gap: 8, dodge: 0.22, roll: 9, hold: 0.5, rest: 0.4, use: { mg_fire: 0.6, mg_blink: 0.3, mg_frost: 0.1 } }, 20, 0, '부적을 어디 뒀더라…. 아, 여기!', '스승님! 저 이겼어요!', '으악, 부적을 거꾸로 붙였네.'),
  F('bangul', '방울이', 'mudang', 1040, '굿판 심부름꾼', [4, { feet: 'kkotsin' }, { sex: 1, tall: 1, head: 4, hair: 8, hairC: 5, eye: 5, cheek: 2 }], { gap: 7, dodge: 0.24, roll: 7, hold: 1.5, rest: 0.45, use: { mu_dong: 0.6, mu_jang: 0.4 } }, 18, 0, '동자님, 저 좀 도와주세요!', '어? 정말 오셨네!', '아이참, 동자님이 사탕 드시러 가셨나 봐요.'),
  F('dalgeum', '달음박', 'assassin', 1070, '파발꾼', [4, { feet: 'jipsin', back: 'pack' }, { sex: 0, shape: 1, eye: 6, hair: 1, skin: 6 }], { gap: 3, dodge: 0.4, roll: 19, hold: 3, rest: 0.25, use: { as_stab: 0.55, as_flurry: 0.3, as_storm: 0.15 } }, 20, 0, '나 잡아 보시오!', '바람 지나간 줄 알았지?', '헉, 헉…. 숨이 차서 그만.'),
  F('soesimjul', '쇠심줄', 'swordsman', 1130, '국경을 지키던 병졸', [5, { body: 'cheollik' }, { sex: 0, head: 2, hair: 7, bang: 3, beard: 2, mark: 2, skin: 3, imp: 2 }], { gap: 2.6, dodge: 0.3, roll: 6, hold: 5, rest: 0.2, use: { sw_parry: 0.35, sw_dash: 0.25, sw_roar: 0.25, sw_spin: 0.15 } }, 26, 0, '열두 해 겨울을 버틴 몸이다.', '버티는 쪽이 이긴다.', '이 겨울은 못 버티겠군.'),
  F('meonnun', '먼눈', 'archer', 1200, '매를 부리는 사냥꾼', [5, { head: 'crow', back: 'reed' }, { sex: 1, eye: 2, hair: 5, hairC: 5, brow: 1 }], { gap: 12, dodge: 0.45, roll: 11, hold: 5, rest: 0.18, use: { ar_hawk: 0.2, ar_back: 0.3, ar_snipe: 0.25, ar_trap: 0.25 } }, 28, 1, '십 리 밖 까치도 맞힌다오.', '눈 감고도 맞히겠소.', '바람이 바뀌었구먼.'),
  F('beongae', '번갯불', 'mage', 1270, '성미 급한 도사', [6, {}, { sex: 1, eye: 2, hair: 10, hairC: 8, brow: 5, eyeT: 3, eyeC: 10 }], { gap: 9, dodge: 0.45, roll: 12, hold: 0.4, rest: 0.1, use: { mg_thunder: 0.35, mg_fire: 0.3, mg_well: 0.25, mg_blink: 0.1 } }, 30, 1, '긴말 말고 붙자!', '그것 봐, 금방 끝나잖아.', '아, 성질만 급했네!'),
  F('salpuri', '살풀이', 'mudang', 1310, '바람 따라 떠도는 춤꾼', [6, { body: 'dopo', head: 'satgat' }, { sex: 0, tall: 5, shape: 1, eye: 4, hair: 2, hairC: 9, brow: 1 }], { gap: 6, dodge: 0.52, roll: 10, hold: 4, swap: 5, rest: 0.12, use: { mu_san: 0.25, mu_gut: 0.2, mu_jang: 0.2, mb_plant: 0.2, mb_silk: 0.15 } }, 31, 1, '맺힌 것을 풀러 왔소.', '이제 가볍지요?', '내 맺힌 것이 풀렸구려.'),
  F('kkotnabi', '꽃나비', 'assassin', 1350, '남사당 줄꾼', [6, { body: 'saekdong', head: 'hwagwan', feet: 'kkotsin', acc: 'bell' }, { sex: 1, eye: 5, hair: 8, hairC: 6, mark: 6, mouth: 1 }], { gap: 3.4, dodge: 0.62, roll: 20, hold: 2, swap: 7, rest: 0.1, use: { as_decoy: 0.25, as_storm: 0.2, ac_leap: 0.25, ac_whirl: 0.15, as_stealth: 0.15 } }, 32, 1, '줄 위에서도 안 떨어지는 몸이라오.', '박수는 넉넉히 주시오!', '줄이 끊어졌구나!'),
  F('baekjeon', '백전', 'swordsman', 1440, '백 번 싸운 무사', [7, {}, { sex: 0, head: 5, hair: 9, hairC: 9, beard: 1, mark: 8, eye: 2, imp: 2, sho: 2, mus: 2 }], { gap: 2.8, dodge: 0.62, roll: 9, hold: 4, swap: 5, rest: 0.06, use: { sg_moon: 0.2, sg_split: 0.2, sg_store: 0.15, sw_parry: 0.2, sw_dash: 0.25 } }, 36, 1, '백한 번째로군. 이름을 대게.', '좋은 칼이었네. 다시 오게.', '백 번을 이기고 한 번을 배웠네.'),
  F('nopsae', '높새', 'archer', 1500, '활터의 으뜸', [7, { body: 'dopo', head: 'gat', back: 'cape' }, { sex: 1, eye: 3, hair: 11, hairC: 6, mark: 4, tall: 6, brow: 1 }], { gap: 9.5, dodge: 0.66, roll: 14, hold: 3, swap: 5, rest: 0.05, use: { ar_hawk: 0.15, ar_back: 0.2, ar_snipe: 0.25, ap_rush: 0.2, ap_vault: 0.2 } }, 38, 1, '바람을 등에 지고 섰소.', '바람이 내 편이었을 뿐이오.', '바람이 그대에게 붙었구려.'),
  F('geumeum', '그믐달', 'assassin', 1560, '이름을 숨긴 자객', [7, { face: 'mask', body: 'night', back: '' }, { sex: 1, eye: 2, hair: 1, hairC: 0, eyeC: 5, skin: 5, eyeT: 2 }], { gap: 3, dodge: 0.7, roll: 13, hold: 3, swap: 6, rest: 0.04, use: { as_exec: 0.2, as_stealth: 0.2, ac_hook: 0.25, ac_bind: 0.15, as_storm: 0.2 } }, 40, 1, '…….', '……좋은 밤을.', '……보였나.'),
  F('hongryeon', '붉은 연꽃', 'mudang', 1620, '작두를 타는 큰무당', [8, { head: 'hwagwan', acc: 'bell' }, { sex: 1, eye: 2, hair: 6, hairC: 4, mark: 4, mouth: 1, eyeC: 6 }], { gap: 6.5, dodge: 0.72, roll: 12, hold: 3, swap: 6, rest: 0.04, use: { mu_yong: 0.15, mu_gut: 0.15, mu_san: 0.15, mu_doll: 0.1, mb_plant: 0.2, mb_reap: 0.15, mb_draw: 0.1 } }, 38, 1, '장군님께서 그대를 보자 하시오.', '신령님들이 흡족해하시오.', '허, 그대 뒤에는 누가 서 계시오?'),
  F('sanullim', '산울림', 'mage', 1680, '산에서 내려온 노승의 제자', [8, { body: 'maehwa' }, { sex: 1, eye: 3, hair: 2, hairC: 10, eyeC: 8, skin: 2, mouth: 1 }], { gap: 8.5, dodge: 0.74, roll: 11, hold: 3, swap: 6, rest: 0.03, use: { mg_ward: 0.15, mg_well: 0.2, mg_thunder: 0.2, mf_twister: 0.2, mf_gust: 0.25 } }, 40, 1, '서두르지 마십시오. 산은 늘 거기 있습니다.', '메아리는 늦게 돌아오는 법이지요.', '아, 산이 저보다 먼저 웃는군요.'),
];
export const FIGHTER_BY_ID = Object.fromEntries(FIGHTERS.map((f) => [f.id, f]));

// ---------------------------------------------------------------- 비무패를 주고 바꾸는 것
export const SHOP = [
  { id: 'c_head_eosahwa', n: 1, tok: 70 },
  { id: 'c_body_aengsam', n: 1, tok: 110 },
  { id: 'c_back_ilsan', n: 1, tok: 160, tier: 3 },
  { id: 'essence', n: 10, tok: 6 },
  { id: 'stone_w', n: 1, tok: 7 },
  { id: 'stone_a', n: 1, tok: 6 },
];

// ---------------------------------------------------------------- 캐릭터의 기록 p.bimu
//   r 점수, top 가장 높았던 점수, w·l 이제껏 이기고 진 횟수, st 이어 이긴 횟수(지면 0), tok 비무패
//   wk 주, wn·ww 이번 주에 겨루고 이긴 횟수, wt 이번 주에 오른 가장 높은 점수, last 지난주의 상(아직 안 받았으면 { wk, t 급수, r 점수 })
//   day·dn 오늘 겨룬 횟수, dw 오늘 이겼나, sd 오늘 본뜬 모습의 보답을 받은 횟수, h 버릇, log 요즘 겨룬 다섯
const int = (v, lo, hi, d = 0) => Math.floor(num(v, lo, hi, d)), date = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
export function cleanBimu(raw, classId) {
  const r = raw && typeof raw === 'object' ? raw : {}, last = r.last && date(r.last.wk) ? { wk: r.last.wk, t: int(r.last.t, 0, TIERS.length - 1), r: int(r.last.r, BIMU.min, BIMU.max, BIMU.base) } : null;
  const rating = int(r.r, BIMU.min, BIMU.max, BIMU.base);
  return {
    r: rating, top: Math.max(rating, int(r.top, BIMU.min, BIMU.max, BIMU.base)), w: int(r.w, 0, 1e7), l: int(r.l, 0, 1e7), st: int(r.st, 0, 1e6), tok: int(r.tok, 0, 1e7),
    wk: date(r.wk), wn: int(r.wn, 0, 1e5), ww: int(r.ww, 0, 1e5), wt: int(r.wt, 0, BIMU.max), last, day: date(r.day), dn: int(r.dn, 0, 1e4), dw: r.dw ? 1 : 0, sd: int(r.sd, 0, 99),
    h: cleanHabit(r.h, classId),
    log: (Array.isArray(r.log) ? r.log : []).filter((o) => o && typeof o.n === 'string' && CLASSES[o.c]).slice(0, 5).map((o) => ({ n: o.n.slice(0, 16), c: o.c, w: o.w ? 1 : 0, a: int(o.a, 0, 2), b: int(o.b, 0, 2), d: int(o.d, -99, 99), g: int(o.g, 0, 2) })),
  };
}
// 주가 바뀌었으면 지난주의 상을 남기고 점수를 가운데로 조금 당긴다
export function rollBimuWeek(b, now) {
  const wk = weekKey(now); if (b.wk === wk) return false;
  if (b.wk && b.wn) { b.last = { wk: b.wk, t: tierNo(b.wt), r: b.r }; }
  if (b.wk && b.r > BIMU.base) b.r = Math.round(BIMU.base + (b.r - BIMU.base) * BIMU.keep);
  b.wk = wk; b.wn = b.ww = 0; b.wt = 0;
  return true;
}
export function rollBimuDay(b, now) { const day = dayKey(now); if (b.day === day) return false; b.day = day; b.dn = 0; b.dw = 0; b.sd = 0; return true; }
export const bimuLeft = (b, now) => (b.day === dayKey(now) ? Math.max(0, BIMU.day - b.dn) : BIMU.day);
export { weekKey, msToNextWeek, kitOf };
