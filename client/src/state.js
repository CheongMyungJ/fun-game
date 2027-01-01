// 클라이언트 전역 상태와 이벤트 버스.
// net.js 가 서버 메시지를 받아 state 를 갱신한 뒤 같은 이름의 이벤트를 발생시킨다.
//   events.on('inv', fn) / events.emit('inv', msg)
// 주요 이벤트: me, inv, eq, q, life, buffs, cd, market, chat, sys, loot, craftOk, enh, duel, gather, fish,
//             welcome, disconnect, zone(지역 이동), target(NPC/플레이어 선택), settings,
//             daily, party, friends, guild, mail, mk(장터), pst, boss, blocks, notice, nav(자동 이동 상태), sk, deed, cnt, trial, event, reroll, dress(옷장), horses, ride(타고 내림·질주)

import { newDress } from '@shared/looks.js';
import { newHome } from '@shared/home.js';
import { cleanDos } from '@shared/forms.js';
import { cleanPets } from '@shared/pets.js';
import { cleanFold } from '@shared/folding.js';
import { cleanTg } from '@shared/sangun.js';
import { cleanNm } from '@shared/nightmarket.js';
import { cleanFt } from '@shared/festival.js';
import { cleanVan } from '@shared/caravan.js';
import { cleanInsight } from '@shared/insight.js';
import { cleanHunt } from '@shared/dreamhunt.js';
import { cleanBimu } from '@shared/bimu.js';
import { cleanGv } from '@shared/gvil.js';
import { cleanGogae } from '@shared/gogae.js';
import { cleanGwi } from '@shared/gwimun.js';
import { cleanRel } from '@shared/relics.js';
import { newTidy } from '@shared/tidy.js';

class Emitter {
  constructor() { this.m = new Map(); }
  on(name, fn) {
    if (!this.m.has(name)) this.m.set(name, new Set());
    this.m.get(name).add(fn);
    return () => this.m.get(name)?.delete(fn);
  }
  emit(name, data) {
    const s = this.m.get(name);
    if (s) for (const fn of [...s]) { try { fn(data); } catch (e) { console.error('[event ' + name + ']', e); } }
  }
}
export const events = new Emitter();

// 저장소를 못 쓰는 환경(비공개 창 등)에서도 게임은 돌아가야 한다
export function load(key) { try { return localStorage.getItem(key); } catch { return null; } }
export function store(key, v) { try { if (v == null) localStorage.removeItem(key); else localStorage.setItem(key, String(v)); } catch { /* 무시 */ } }

// 묶음(객체)으로 적어 두고 읽는다. 글이 상했으면 빈 묶음부터 다시 시작한다
export function loadMap(key) { try { const v = JSON.parse(load(key) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } }
export const storeMap = (key, v) => store(key, JSON.stringify(v));

const SETTINGS_KEY = 'tigerhill.settings';
const defaultSettings = { quality: 'auto', shadows: true, camSens: 1, camFollow: true, chukAuto: false, lean: true, showNames: true, autoPotion: true, autoDodge: true, sfx: true, bgm: true, fps: 60, vibrate: true, shake: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 1 };
function loadSettings() {
  try { return { ...defaultSettings, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch { return { ...defaultSettings }; }
}

export const state = {
  token: load('tigerhill.token'),
  charId: null,
  tr: { w: [], day: '', d: [], nw: [], r: 0, n: 0 }, souls: new Map(),      // 남은 발자취(shared/trace.js): 내 기록, 들판에 남은 넋들
  // 내 캐릭터 수치: { id, name, classId, lv, xp, gold, x, z, r, hp, mp, sta, mhp, mmp, atk, def, crit, dead }
  me: null,
  inv: [],            // Slot|null 배열. 길이가 가방의 칸 수
  eq: {},             // { weapon, head, body, feet, acc }
  face: '',           // 내 생김새 부호(shared/face.js). 빈 글이면 직업의 본디 생김새
  dress: newDress(),  // 옷장: { own: [모아 둔 겉모습의 물건 id], sel: { 부위: 물건 id | '-' | 'x' } } (shared/looks.js)
  quests: { active: {}, done: [], rep: {} },
  horses: { list: [], on: 0 },  // 내 말들 { list: [{ id, c 털빛, n 이름, lv, xp, full }], on: 부를 말 } (shared/horses.js)
  eosa: { w: '', d: [0, 0, 0], cur: null, pt: 0, n: 0, best: {}, way: {}, pz: 0 },      // 암행어사(shared/eosa.js)
  pets: cleanPets(null),        // 길들인 요괴들(shared/pets.js)
  duo: {},                      // 써 본 합동기 { 이름: 횟수 } (shared/duo.js)
  mates: { own: {}, on: [] },   // 내 동료들 { own: { 동료 id: { xp 정, day, n } }, on: [길동무, 던전 동무] } (shared/mates.js)
  nm: cleanNm(null),            // 도깨비 밤장에서 치른 값과 받은 것(shared/nightmarket.js)
  ft: cleanFt(null),            // 절기 잔치에서 모은 복과 오늘 논 판(shared/festival.js)
  van: cleanVan(null),          // 짐수레: 상단 신용과 소, 가던 길(shared/caravan.js)
  fest: null,                   // 지금 열린 잔치 { id, key, from, until, bells }
  nmk: null,                    // 지금 선 밤장 { i 자리, n 몇 번째 밤, until 동틀 때(서버 ms) }
  fold: cleanFold(null),        // 병풍 { s: 폭마다 모은 도장, f: 찾은 낙관, b: 가장 빠른 기록, day, t, g } (shared/folding.js)
  tg: cleanTg(null),            // 산군의 하루 { d: 살아 본 날, c: 날마다 고른 일, e: 본 끝, n: 남은 옛이야기, sk: 털빛, day } (shared/sangun.js)
  dos: cleanDos(null),          // 도술 { f: 얻은 둔갑, s: 찾은 숨은 자리, tal: 부적을 배웠나, day, dig } (shared/forms.js)
  ink: { n: 0, max: 3, at: 0, sec: 15 },      // 부적에 쓰는 먹 { n 남은 장, max, at: 다음 한 장이 차는 때(서버 ms, 0 가득), sec }
  form: '',                     // 지금 입은 짐승의 몸
  home: newHome(),              // 우리 집(shared/home.js). lv 0 이면 아직 없다
  room: null,                   // 지금 들어와 있는 집 { id, n 주인, lv, h 집, ms:[[동료, 정의 단계]], hs:[[말의 겉모습, 이름]], who:[안에 있는 사람] }
  scenes: new Map(),           // 임무 현장: 임무 id → 서버가 알려 준 모습(글, 게이지, 자리)
  carry: null,                 // 들고 있는 짐 { k, until }
  light: 0,                    // 하늘 마루에서 들고 있는 빛(1 해, 2 달). 그 밖에서는 0
  life: {},           // { gather:{lv,xp}, ... }
  buffs: [],          // [{ id, name, until, ... }]
  cds: {},            // { [스킬 id | 'potion']: until(서버 ms) }
  market: null,       // 마지막으로 받은 무역 시세
  day: 0.4,           // 0..1
  sky: null,          // 하늘의 흐름(shared/weather.js frontAt)
  weather: { k: 'clear', v: 0 },   // 내가 선 곳의 날씨
  timeOffset: 0,      // 서버 시각 - 내 시각 (ms)
  ping: 0,
  auto: false,        // 자동사냥
  duel: null,         // { a, b, at } 진행 중인 결투
  area: null,         // 현재 지역 (areaAt 결과)
  daily: null,        // 오늘의 의뢰 { day, lv, p:[진행 3], c:[받음 3], b }
  att: null,          // 출석 { n, can }
  party: null,        // { lead: cid, m: [{ cid, id, n, c, lv, hp, mhp, x, z, on }] }
  bosses: {},         // { [우두머리 id]: { up, at } }
  blocks: [],         // 차단한 사람 이름
  friends: { list: [], reqs: [], sent: [] },      // 친구, 받은 신청, 보낸 신청 (protocol.js 의 friends)
  guild: null,        // 내 문파 { id, n, note, lv, xp, wk, me, m, asks }
  joins: { inv: [], ask: [] },                    // 문파가 없을 때: 받은 초대, 내가 한 신청
  mail: { list: [], more: 0 },                    // 우편함
  sk: { r: {}, t: {}, p: {} },                    // 기술 단련·비결·수련 (shared/growth.js)
  deeds: { cnt: {}, got: [], title: '' },         // 업적: 쌓인 값, 보상을 받은 것, 단 칭호
  dun: { day: '', got: {}, n: {}, best: {} },   // 던전 기록
  trial: { best: 0, wk: '', wf: 0, last: 0 },     // 산군의 시련 기록
  run: null,          // 진행 중인 시련 { f, start, m, boons, phase, lv, boss, at, until, left, w, ws, ch, picks, wait, down }
  events: new Map(),  // 돌발 사건 { id → { id, k, x, z, lv, until, v } }
  ins: cleanInsight(null),      // 깨달음(shared/insight.js)
  jn: { day: '', n: 0, t: 0 }, jineOver: 0,      // 천 마디 지네를 잡은 기록(shared/jine.js), 화면이 아는 마지막으로 끝난 차례
  hunt: cleanHunt(null),        // 꿈사냥 기록(shared/dreamhunt.js)
  gg: cleanGogae(null),                 // 끝없는 고개의 기록(shared/gogae.js)
  gwi: cleanGwi(null),                  // 귀문의 기록(shared/gwimun.js)
  tug: null,                            // 큰줄다리기의 판세(server/game/tug.js 의 info)
  gv: cleanGv(null),                    // 문파 마을의 공로와 오늘 한 일(shared/gvil.js)
  bimu: cleanBimu(null, 'swordsman'),   // 비무 대회 기록(shared/bimu.js)
  tidy: newTidy(),              // 장비 자동 정리 설정(shared/tidy.js)
  rel: cleanRel(null),          // 전설 보물의 조각(shared/relics.js)
  rx: { heuk: 0, tig: 0, eod: 0, sam: 0 },      // 보물의 능력이 얼마나 모였나: 그림자 범이 깨었나, 범의 숨 0~7, 자란 그림자 0~12, 발자국 0~3
  bimuQ: null,        // { until, some } 상대를 찾는 중
  settings: loadSettings(),
};

export function serverNow() { return Date.now() + state.timeOffset; }

export function setToken(token) {
  state.token = token;
  store('tigerhill.token', token || null);
}

export function saveSettings(patch) {
  Object.assign(state.settings, patch);
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings)); } catch { /* 저장 실패는 무시 */ }
  events.emit('settings', state.settings);
}

// 인벤토리 헬퍼
export function countItem(id) {
  let n = 0;
  for (const s of state.inv) if (s && s.id === id) n += s.n || 1;
  return n;
}
export function findItemSlot(pred) {
  for (let i = 0; i < state.inv.length; i++) if (state.inv[i] && pred(state.inv[i], i)) return i;
  return -1;
}
