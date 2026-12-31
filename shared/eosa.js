// 암행어사: 주마다 세 고을에서 사건이 벌어진다. 정체를 숨기고 다섯 사람에게 묻고 흔적을 비춰 범인을 가려낸 뒤, 마패를 들고 출두한다.
//   사건은 씨(seed)에서 지어진다(makeCase). 같은 주라도 사람마다 범인이 달라 남의 답을 베낄 수 없다
//   다섯 사람은 저마다 다섯 가지 결을 지닌다: shoe 신, cloth 옷 빛, tall 키(보면 안다), hand 손, smell 냄새(물어야 안다)
//   흔적 넷은 범인의 결을 하나씩 말해 준다. 흔적은 거짓말하지 않는다. 한 가지로는 늘 두셋이 남고, 넷을 모으면 한 사람이다
//   그날 밤 이야기에는 거짓말이 둘 섞인다: 범인(둘이 있던 자리에 저도 있었다고 한다)과, 다른 까닭으로 숨기는 사람(캐물으면 털어놓는다)
//   본 것을 물으면 범인만 거짓을 말한다. 그 거짓은 흔적 가운데 하나와 어긋난다
//   얻은 말과 흔적(got): 'a번호' 그날 밤, 's번호' 본 것, 'h번호' 손과 냄새 (대문자면 캐물은 것), 't번호' 흔적
import { weekKey, msToNextWeek } from './trial.js';
import { hourXp } from './pace.js';
import { hash2 } from './noise.js';
import { scaleDef, MONSTERS } from './monsters.js';

export const EO = { lv: 12, per: 3, steps: 9, wary: 3, bolt: 5, near: 34, talk: 5.2, see: 80, first: 1, more: 0.5, rad: 15, sec: 300, quest: 'eo1' };

// ---------------------------------------------------------------- 결
export const SHOES = [{ k: 'jipsin', name: '짚신' }, { k: 'kkotsin', name: '꽃신' }, { k: 'mokhwa', name: '가죽 목화' }];
export const CLOTHS = [{ dye: '3', name: '쪽빛', col: '#3f74c8' }, { dye: '9', name: '다홍빛', col: '#dc4636' }, { dye: '6', name: '치자빛', col: '#f0bd42' }];
export const TALLS = [{ v: 1, name: '작은 키' }, { v: 6, name: '훌쩍 큰 키' }];
export const HANDS = [{ name: '오른손' }, { name: '왼손' }];
export const SMELLS = [{ k: 'fish', name: '생선 비린내' }, { k: 'herb', name: '약초 냄새' }, { k: 'malt', name: '누룩 냄새' }];
export const ATTRS = { shoe: { name: '신', of: SHOES, see: 1 }, cloth: { name: '옷 빛', of: CLOTHS, see: 1 }, tall: { name: '키', of: TALLS, see: 1 }, hand: { name: '손', of: HANDS }, smell: { name: '냄새', of: SMELLS } };
export const ATTR_IDS = Object.keys(ATTRS);
export const attrName = (a, v) => ATTRS[a].of[v].name;
export const PLACES = ['주막', '방앗간', '빨래터', '당산나무 밑', '나루터', '활터'];

// ---------------------------------------------------------------- 사람들. e: 말끝(client/src/eosatext.js 가 쓴다)
//   look: 겉모습(부위)과 얼굴. 신과 옷 빛과 키는 사건마다 달라진다
const P = (id, name, job, sex, e, wear, face, cls = 'swordsman') => ({ id, name, job, sex, e, wear, face: { sex, real: 1, ...face }, cls });
export const FOLK = [
  P('deokbae', '덕배', '머슴', 0, 'yu', { body: 'night', head: 'x' }, { shape: 2, skin: 3, head: 1, brow: 4, mouth: 1, hair: 7, bang: 9, eye: 3 }),
  P('gopdan', '곱단', '주막 찬모', 1, 'yo', { body: 'maehwa' }, { shape: 3, skin: 1, head: 1, mouth: 5, hair: 6, bang: 3, eye: 6, hairC: 1 }, 'archer'),
  P('eoksoe', '억쇠', '나무꾼', 0, 'so', { body: 'snow', head: 'beomsu' }, { shape: 3, skin: 6, head: 2, brow: 2, mouth: 2, hair: 3, bang: 7, eye: 2, beard: 8 }),
  P('buni', '분이', '방물장수', 1, 'yo', { body: 'saekdong', back: 'pack' }, { shape: 1, skin: 0, head: 0, mouth: 1, hair: 5, bang: 2, eye: 5 }, 'mage'),
  P('heo', '허 생원', '글 읽는 선비', 0, 'ne', { body: 'dopo', head: 'gat' }, { shape: 0, skin: 2, head: 5, brow: 3, mouth: 2, hair: 7, bang: 9, eye: 11, beard: 5 }, 'mage'),
  P('owol', '오월', '바느질하는 이', 1, 'ni', { body: 'mosi' }, { shape: 0, skin: 5, head: 0, brow: 9, mouth: 4, hair: 6, bang: 3, eye: 3 }, 'mudang'),
  P('bangul', '방울', '놀이패 재주꾼', 1, 'ya', { body: 'boreum', acc: 'bell' }, { shape: 1, skin: 3, head: 4, mouth: 6, hair: 8, bang: 1, eye: 5, hairC: 6 }, 'assassin'),
  P('dolsoe', '돌쇠', '떡메 치는 이', 0, 'so', { body: 'hangabim', head: 'x' }, { shape: 4, skin: 4, head: 1, brow: 6, mouth: 0, hair: 3, bang: 11, eye: 9, xcheek: 9 }),
  P('seo', '서씨 마님', '대갓집 마님', 1, 'ne', { body: 'seolbim', head: 'ayam' }, { shape: 1, skin: 2, head: 5, brow: 5, mouth: 2, hair: 6, bang: 3, eye: 2, rAg: 7 }, 'mage'),
  P('bae', '배 서방', '소금 장수', 0, 'so', { body: 'cheollik', back: 'jige', head: 'satgat' }, { shape: 2, skin: 8, head: 2, brow: 0, mouth: 6, hair: 7, bang: 9, eye: 6, beard: 1 }),
  P('chilwol', '칠월', '약방 심부름꾼', 1, 'yo', { body: 'boreum', back: 'pack' }, { shape: 0, skin: 1, head: 4, brow: 4, mouth: 7, hair: 5, bang: 5, eye: 1 }, 'archer'),
  P('go', '고 첨지', '셈 빠른 영감', 0, 'gu', { body: 'dopo', head: 'bokgeon' }, { shape: 0, skin: 4, head: 3, brow: 8, mouth: 0, hair: 7, bang: 9, eye: 4, beard: 6, hairC: 9, rAg: 14 }, 'mage'),
];

// ---------------------------------------------------------------- 사건 여덟. at 자리, r 바라보는 쪽, tr 흔적 넷 [결, 이름], pr 꾸밈 [기물, 오른쪽, 앞, 각도]
const T = (id, name, town, at, r, tr, pr) => ({ id, name, town, at, r, tr: tr.map(([a, n]) => ({ a, name: n })), pr });
export const TALES8 = [
  T('jegi', '사라진 제사 그릇', '범골 서쪽 어귀', [-52, 216], 1.6, [['shoe', '젖은 흙바닥'], ['smell', '떨어진 수건'], ['tall', '사당 담벼락'], ['hand', '끊긴 새끼줄']], [['brazier', 0.6, 0.4, 0], ['stele', -2.2, -2, 0.2], ['lamp', 3, -2.6, 0]]),
  T('well', '우물에 푼 먹', '범골 동쪽 어귀', [56, 210], 4.6, [['shoe', '우물가 진흙'], ['cloth', '두레박 못'], ['hand', '쪼개진 먹통'], ['smell', '버려진 수건']], [['stonepile', 0, 0, 0], ['lamp', -3, -2, 0], ['parcel', 2.4, 1.6, 0.5]]),
  T('sand', '모래가 된 쌀', '구름재 곳간 앞', [-346, -168], 1.6, [['shoe', '곳간 앞 모래'], ['cloth', '문틀 가시'], ['tall', '곳간 벽'], ['hand', '터진 쌀자루']], [['sack', 0, 0, 0], ['sack', 1.2, -0.8, 0.8], ['sack', -1, -1, 2], ['lamp', 3.2, -2.4, 0]]),
  T('jang', '밤마다 우는 장승', '범골 남쪽 들길', [-34, 288], 0.4, [['tall', '장승 이마의 구멍'], ['cloth', '장승 등의 가시'], ['smell', '구멍 속 헝겊'], ['shoe', '장승 뒤 발자국']], [['totem', -1.2, -0.4, 0.2], ['totem', 1.2, -0.4, -0.2], ['stonepile', 3.4, -1.6, 0]]),
  T('bujeok', '가짜 부적', '구름재 갈림길', [-262, -204], 5.2, [['hand', '번진 붓 자국'], ['smell', '부적 싼 보자기'], ['cloth', '가시덤불'], ['tall', '처마에 붙인 부적']], [['parcel', 0, 0, 0.3], ['stele', -2.6, -1.6, 0.3], ['lamp', 2.8, -2, 0]]),
  T('silk', '사라진 혼례 비단', '해오름 남쪽 어귀', [368, 144], 3.1, [['cloth', '비단 궤 모서리'], ['shoe', '마당의 자국'], ['hand', '잘린 끈'], ['tall', '시렁 위 손자국']], [['parcel', 0, 0, 0], ['parcel', 1.3, -0.5, 0.9], ['lamp', -2.8, -2, 0]]),
  T('ledger', '젖은 뱃삯 장부', '해오름 북쪽 길', [350, 42], 0.2, [['hand', '번진 글씨'], ['smell', '장부 싼 수건'], ['shoe', '갯벌 자국'], ['tall', '벽의 등잔 그을음']], [['sack', 0, 0, 0], ['parcel', -1.3, 0.4, 0.4], ['post', 2.6, -1.8, 0]]),
  T('tiger', '대낮의 범 발자국', '달못 가는 들길', [20, 60], 2.6, [['shoe', '범 발자국 곁'], ['tall', '나무 발톱 자국'], ['cloth', '부러진 가지'], ['smell', '떨어뜨린 털가죽']], [['scarecrow', -1.6, -0.8, 0.3], ['trace', 0.6, 1, 0.3], ['trace', 1.6, -0.6, 0.9], ['lamp', 3.4, -2.2, 0]]),
];
export const TALE8 = Object.fromEntries(TALES8.map((t) => [t.id, t]));
// 다섯 사람과 네 흔적이 놓이는 자리 [오른쪽, 앞]. 가운데는 사건이 벌어진 자리다
export const SPOTS_P = [[-9, 2.4], [-5.4, -7.2], [2.6, -9.2], [9, -3.8], [7.2, 6]];
export const SPOTS_T = [[0.4, 3.2], [-4.6, -2], [4.8, -3], [-3.2, 7.6]];
export const siteAt = (t, [x, z]) => { const s = Math.sin(t.r), c = Math.cos(t.r); return [t.at[0] + x * c + z * s, t.at[1] - x * s + z * c]; };

// ---------------------------------------------------------------- 이번 주의 세 사건
const FIRST = Date.parse('2026-12-28T00:00:00Z'), mod = (a, n) => ((a % n) + n) % n;
export const eosaWeekNo = (now) => Math.round((Date.parse(weekKey(now) + 'T00:00:00Z') - FIRST) / 604800000);
export const weekCases = (now) => { const n = eosaWeekNo(now) * EO.per; return Array.from({ length: EO.per }, (_, i) => TALES8[mod(n + i, TALES8.length)].id); };
export const caseSeed = (wk, cid, k) => { let h = 2166136261; for (const c of `${wk}|${cid}|${k}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

// ---------------------------------------------------------------- 사건 짓기
const roller = (seed) => { let n = 0; return (k) => Math.min(k - 1, Math.floor(hash2(++n, seed % 9973, (seed >>> 8) % 65521) * k)); };
const shuffle = (a, roll) => { for (let i = a.length - 1; i > 0; i--) { const j = roll(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// 돌려주는 것 { t 이야기, who:[{ id, a:{결} }], c 범인, pair:[둘], shy 숨기는 사람, lone 혼자 있던 사람, A, B 자리, saw:[본 것], near 가장 비슷한 사람 }
export function makeCase(tid, seed) {
  const t = TALE8[tid], roll = roller(seed), T4 = t.tr.map((x) => x.a);
  const ids = shuffle(FOLK.map((_, i) => i), roll).slice(0, 5), order = shuffle([0, 1, 2, 3, 4], roll), [c, i, j, shy, lone] = order, truth = {};
  for (const a of ATTR_IDS) truth[a] = roll(ATTRS[a].of.length);
  let who = null, near = 0;
  for (let k = 0; k < 400 && !who; k++) {
    const list = ids.map((id, n) => ({ id: FOLK[id].id, a: n === c ? { ...truth } : Object.fromEntries(ATTR_IDS.map((a) => [a, roll(ATTRS[a].of.length)])) }));
    const same = T4.map((a) => list.filter((x) => x.a[a] === truth[a]).length), hit = list.map((x, n) => (n === c ? -1 : T4.filter((a) => x.a[a] === truth[a]).length)), top = Math.max(...hit);
    if (same.some((n) => n < 2 || n > 3) || top !== 3) continue;
    who = list; near = hit.indexOf(top);
  }
  if (!who) return makeCase(tid, (seed + 7919) >>> 0);
  const [A, B] = shuffle(PLACES.map((_, n) => n), roll), saw = Array(5).fill(null), rest = shuffle([i, j, shy, lone], roll), out5 = ATTR_IDS.find((a) => !T4.includes(a));
  // 참말 둘(흔적에 없는 결 하나, 흔적에 있는 결 하나), 소문 하나, 못 봤다 하나
  const known = T4[roll(4)]; saw[rest[0]] = { k: 'saw', a: out5, v: truth[out5] }; saw[rest[1]] = { k: 'saw', a: known, v: truth[known] };
  const g = rest[2] === shy ? rest[3] : rest[2], z = g === rest[2] ? rest[3] : rest[2]; saw[g] = { k: 'gossip', i: shy }; saw[z] = { k: 'none' };
  // 범인의 거짓말: 저와 닮지 않은 데를 골라, 되도록 저와 가장 비슷한 사람을 가리킨다
  const lie = T4.find((a) => who[near].a[a] !== truth[a]); saw[c] = { k: 'saw', a: lie, v: who[near].a[lie], lie: 1 };
  return { t, who, c, pair: [i, j], shy, lone, A, B, saw, near };
}

// ---------------------------------------------------------------- 묻고 살핀 것
export const GOT = /^(?:[aAsSh][0-4]|t[0-3])$/;
// 그 부호가 들려주는 것. 화면에는 이것만 보낸다(범인은 알려 주지 않는다)
export function reveal(C, key) {
  const q = key[0], n = +key[1], press = q === 'A' || q === 'S';
  if (q === 't') { const a = C.t.tr[n].a; return { key, k: 'trace', a, v: C.who[C.c].a[a] }; }
  if (q === 'h') return { key, k: 'self', i: n, hand: C.who[n].a.hand, smell: C.who[n].a.smell };
  if (q === 's' || q === 'S') { const { lie, ...s } = C.saw[n]; return { key, i: n, ...s, ...(press ? { nerv: lie ? 1 : 0 } : null) }; }
  if (C.pair.includes(n)) return { key, k: 'alibi', i: n, p: C.A, w: C.pair.find((x) => x !== n), two: 1, ...(press ? { nerv: 0 } : null) };
  if (n === C.lone) return { key, k: 'alibi', i: n, p: C.B, w: C.shy, ...(press ? { nerv: 0 } : null) };
  if (n === C.shy) return press ? { key, k: 'alibi', i: n, p: C.B, w: C.lone, own: 1, nerv: 1 } : { key, k: 'alibi', i: n, p: -1 };
  return { key, k: 'alibi', i: n, p: C.A, crowd: 1, ...(press ? { nerv: 1 } : null) };
}
// 지목: { right, ev: 2 꼼짝 못 할 증거 | 1 그럴듯한 증거 | 0 엉뚱한 증거, how }
//   꼼짝 못 할 증거는 범인의 거짓말을 깨는 것이다: 그 자리에 둘뿐이었다는 말, 또는 거짓으로 보았다는 것과 어긋나는 흔적
export function judge(C, i, key, got) {
  const right = i === C.c, heard = (q) => got.includes(q + C.c) || got.includes(q.toUpperCase() + C.c), n = +key[1], q = key[0];
  let ev = 0, how = '';
  if ((q === 'a' || q === 'A') && C.pair.includes(n) && heard('a')) { ev = 2; how = 'two'; }
  else if (q === 't') { const a = C.t.tr[n].a; if (C.saw[C.c].a === a && heard('s')) { ev = 2; how = 'lie'; } else { ev = 1; how = 'fit'; } }
  else if ((q === 's' || q === 'S') && n !== C.c && C.saw[n].k === 'saw') { ev = 1; how = 'saw'; }
  return { right, ev: right ? ev : 0, how: right ? how : '' };
}
// 별: 3 범인을 꼼짝 못 하게 하고 눈치도 채이지 않았다, 2 범인을 맞혔다, 1 엉뚱한 사람을 짚었다
export const gradeOf = (r, wary) => (!r.right ? 1 : r.ev === 2 && wary < EO.wary ? 3 : 2);

// ---------------------------------------------------------------- 출두
// 산적의 수: 눈치를 채였거나 증거가 엉뚱하면 더 모여 있다
export const raidOf = (lv, r, wary) => ({ n: 3 + (lv >= 20 ? 1 : 0) + (wary >= EO.wary ? 2 : 0) + (r.right && r.ev === 0 ? 1 : 0), lv: Math.max(EO.lv, lv) });
export const foeDef = (k, lv) => ({ ...scaleDef(MONSTERS[k], lv, k === 'bandit_chief' ? { hp: 2.6 } : { hp: 0.9 }), aggro: 60, leash: 200 });

// ---------------------------------------------------------------- 보상과 공적
const CUT = [0, 0.4, 0.75, 1];
export function eosaPay(lv, g, nth, way) {
  const k = CUT[g] * (nth ? EO.more : EO.first);
  return { xp: Math.round(hourXp(lv) * 0.34 * k * (way === 'b' ? 1.2 : 1)), gold: Math.round((180 + lv * 62) * k * (way === 'a' ? 1.25 : 1)), items: [{ id: 'essence', n: Math.max(2, Math.round((8 + lv * 0.4) * k)) }, ...(g === 3 && !nth ? [{ id: 'stone_w', n: 1 }, { id: 'stone_a', n: 1 }] : [])], pt: g };
}
export const RANKS = [[0, '새내기 어사'], [6, '눈 밝은 어사'], [16, '발 빠른 어사'], [32, '고을이 떠는 어사'], [60, '이름 없는 어사']];
export const rankOf = (pt) => RANKS.reduce((r, x, i) => (pt >= x[0] ? i : r), 0);
export const PRIZES = [[3, 'c_head_paeraengi', '패랭이'], [9, 'c_acc_mapae', '마패'], [20, 'c_body_eosa', '어사 도포']];

// ---------------------------------------------------------------- 저장: { w 주, d:[이번 주 별 셋], cur 맡은 사건, pt 공적, n 푼 수, best:{이야기: 별}, way:{이야기: 판결}, pz 받은 상 }
//   cur: { w, k 몇째, t 이야기, s 씨, st: 'look' 살피는 중 | 'raid' 지목했다 | 'judge' 판결만 남았다, left, wary, got:[], i 지목한 사람, ev 내민 것 }
export const newEosa = () => ({ w: '', d: [0, 0, 0], cur: null, pt: 0, n: 0, best: {}, way: {}, pz: 0 });
const int = (v, a, b, d = a) => (Number.isInteger(v) && v >= a && v <= b ? v : d);
export function cleanEosa(raw) {
  const o = newEosa(); if (!raw || typeof raw !== 'object') return o;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw.w)) { o.w = raw.w; for (let i = 0; i < 3; i++) o.d[i] = int(raw.d?.[i], 0, 3); }
  o.pt = int(raw.pt, 0, 1e6); o.n = int(raw.n, 0, 1e6); o.pz = int(raw.pz, 0, PRIZES.length);
  for (const t of TALES8) { const b = int(raw.best?.[t.id], 0, 3); if (b) o.best[t.id] = b; if (raw.way?.[t.id] === 'a' || raw.way?.[t.id] === 'b') o.way[t.id] = raw.way[t.id]; }
  const c = raw.cur;
  if (c && Object.hasOwn(TALE8, c.t) && Number.isInteger(c.s) && c.s >= 0 && ['look', 'raid', 'judge'].includes(c.st)) {
    const got = Array.isArray(c.got) ? [...new Set(c.got.filter((k) => typeof k === 'string' && GOT.test(k)))] : [];
    o.cur = { w: String(c.w).slice(0, 10), k: int(c.k, 0, EO.per - 1), t: c.t, s: c.s, st: c.st, left: int(c.left, 0, EO.steps), wary: int(c.wary, 0, EO.bolt), got, i: int(c.i, 0, 4, -1), ev: GOT.test(c.ev) ? c.ev : '' };
    if (o.cur.st !== 'look' && (o.cur.i < 0 || !o.cur.ev)) o.cur.st = 'look';
  }
  return o;
}
export function rollEosa(e, now) { const wk = weekKey(now); if (e.w === wk) return false; e.w = wk; e.d = [0, 0, 0]; return true; }
export const eosaLeft = (e, now) => (e?.w === weekKey(now) ? e.d.filter((g) => !g).length : EO.per);
export { weekKey, msToNextWeek };
