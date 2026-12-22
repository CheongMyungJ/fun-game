// 메뉴 UI 시험장. 서버 없이 가짜 상태로 패널과 시작 화면을 띄운다.
//   /dev/ui.html?p=inventory | character | skills | quests | life | map | settings | player
//   /dev/ui.html?p=npc&npc=smith_beomgol
//   /dev/ui.html?p=character&arg={"tab":"dress","slot":"back"}    옷장
//   /dev/ui.html?auth=login | chars | create | empty      &duel=1 (결투 신청 알림)
import '../src/theme.css';
import { state, events } from '../src/state.js';
import { net } from '../src/net.js';
import { api } from '../src/api.js';
import { initPanels, openPanel } from '../src/ui/panels.js';
import { runAuthFlow, showAuthMessage } from '../src/ui/auth.js';
import { ITEMS, TRADE_GOODS } from '@shared/items.js';
import { rollOptions } from '@shared/gear.js';
import { NPC_BY_ID } from '@shared/world.js';
import { tradeBuyPrice, tradeSellPrice, enhanceInfo } from '@shared/formulas.js';

const q = new URLSearchParams(location.search);
const now = Date.now();
window.__sent = [];

const cls = q.get('class') || 'swordsman';
state.me = { id: 1, name: '달빛검', classId: cls, lv: Number(q.get('lv')) || 9, xp: 2100, gold: 3480, x: 14, z: 150, r: 0.6, hp: 380, mp: 90, sta: 100, mhp: 520, mmp: 114, atk: 74, def: 41, crit: 0.11, dead: false };
const inv = [
  { id: 'pot_hp1', n: 14 }, { id: 'pot_hp2', n: 6 }, { id: 'pot_mp1', n: 9 }, { id: 'food_ssuk', n: 3 }, { id: 'food_fish', n: 2 }, { id: 'bait', n: 24 },
  { id: 'w_sword_2', r: 1, e: 2 }, { id: 'w_sword_3', r: 3, e: 0, f: 2 }, { id: 'w_bow_2', r: 0, e: 0 }, { id: 'a_feet_2', r: 2, e: 1 }, { id: 'a_body_3', r: 1, e: 0 }, { id: 'a_acc_4', r: 4, e: 3 },
  { id: 'ssuk', n: 23 }, { id: 'insam', n: 4 }, { id: 'iron_ore', n: 17 }, { id: 'iron_ingot', n: 5 }, { id: 'pine_log', n: 8 }, { id: 'bamboo', n: 3 },
  { id: 'club_shard', n: 31 }, { id: 'boar_hide', n: 12 }, { id: 'wolf_fang', n: 7 }, { id: 'dokkaebi_horn', n: 4 },
  { id: 'crucian', n: 5 }, { id: 'carp', n: 2 }, { id: 'mackerel', n: 3 }, { id: 'gold_carp', n: 1 },
  { id: 'stone_w', n: 3 }, { id: 'stone_a', n: 1 }, { id: 'tg_salt', n: 8 }, { id: 'tg_hanji', n: 4 }, { id: 'c_back_kite' }, { id: 'c_head_crown' },
];
state.inv = Array.from({ length: 40 }, (_, i) => inv[i] || null);
state.eq = { weapon: { id: `w_${ { swordsman: 'sword', archer: 'bow', mage: 'staff', assassin: 'dagger' }[cls]}_3`, r: 2, e: 4 }, head: { id: 'a_head_2', r: 1, e: 1 }, body: { id: 'a_body_2', r: 0, e: 2 }, feet: null, acc: { id: 'a_acc_2', r: 3, e: 0 } };
for (const it of [...state.inv, ...Object.values(state.eq)]) if (it && ITEMS[it.id].type === 'equip') rollOptions(it);
state.dress = { sel: q.get('dress') ? JSON.parse(q.get('dress')) : {}, own: (q.get('own') || 'a_head_2,a_body_2,a_acc_2,w_sword_3,w_sword_1,a_body_1,c_head_gat,c_head_hogeon,c_face_fox,c_body_maehwa,c_back_wings,c_feet_cloud,c_weapon_plum').split(',') };
state.quests = { active: { m5: [6], m7: [10], l3: [1], l7: [0], l5: [0] }, done: ['m1', 'm2', 'm3', 'm4', 'l1', 'l2', 'l4'] };
state.life = { gather: { lv: 4, xp: 120 }, fish: { lv: 2, xp: 30 }, cook: { lv: 3, xp: 60 }, craft: { lv: 3, xp: 10 }, trade: { lv: 1, xp: 20 } };
state.buffs = [{ id: 'food', name: '쑥떡', until: now + 420000, atk: 0.08 }, { id: 'roar', name: '호령', until: now + 7000, def: 0.4 }];
state.ping = 42;

function marketFor(town) {
  return { t: 'market', town, goods: TRADE_GOODS.map((id) => {
    const here = ITEMS[id].origin === town;
    return { id, buy: here ? tradeBuyPrice(id) : null, sell: tradeSellPrice(id, town, 0.94, state.life.trade.lv), stock: here ? 11 : null };
  }) };
}

// 가짜 서버: 보낸 메시지를 기록하고 몇 가지는 그럴듯하게 응답한다
const realSend = net.send;
net.send = (m) => {
  window.__sent.push(m);
  console.log('[send]', JSON.stringify(m));
  if (m.t === 'tradeInfo') setTimeout(() => { state.market = marketFor(NPC_BY_ID[m.npc].town); events.emit('market', state.market); }, 60);
  if (m.t === 'craft') setTimeout(() => events.emit('craftOk', { recipe: m.recipe, n: m.n, item: null }), 120);
  if (m.t === 'enhance') setTimeout(() => {
    const it = m.where === 'eq' ? state.eq[m.slot] : state.inv[m.slot];
    const ok = q.get('enhfail') ? false : Math.random() < enhanceInfo(it).chance;
    if (ok) { it.e = (it.e || 0) + 1; it.f = 0; } else it.f = (it.f || 0) + 1;
    events.emit('enh', { ok, e: it.e || 0, where: m.where, slot: m.slot });
    events.emit(m.where === 'eq' ? 'eq' : 'inv', {});
  }, 300);
  if (m.t === 'equip') setTimeout(() => {
    const it = state.inv[m.slot]; const slot = ITEMS[it.id].slot;
    state.inv[m.slot] = state.eq[slot]; state.eq[slot] = it; events.emit('inv', {}); events.emit('eq', {});
  }, 60);
  if (m.t === 'dress') setTimeout(() => { if (m.id) state.dress.sel[m.slot] = m.id; else delete state.dress.sel[m.slot]; events.emit('dress', {}); }, 60);
  if (m.t === 'qAccept') setTimeout(() => { state.quests.active[m.id] = []; events.emit('q', {}); }, 60);
  if (m.t === 'buy') setTimeout(() => events.emit('sys', { text: '엽전이 모자랍니다. (시험용 응답)', kind: 'warn' }), 60);
};

// 가짜 계정 API
const fakeChars = [
  { id: 11, name: '달빛검', classId: 'swordsman', level: 9 },
  { id: 12, name: '솔바람', classId: 'archer', level: 14 },
  { id: 13, name: '먹그림자', classId: 'assassin', level: 3 },
];
if (!q.get('real') && !q.get('live')) {
  api.login = async (u) => (u === 'wrong' ? { ok: false, error: '아이디 또는 비밀번호가 맞지 않습니다.' } : { ok: true, token: 'fake' });
  api.register = async () => ({ ok: true, token: 'fake' });
  api.characters = async () => ({ ok: true, characters: q.get('auth') === 'empty' ? [] : fakeChars.slice() });
  api.createCharacter = async (name, classId) => { const c = { id: 20 + fakeChars.length, name, classId, level: 1 }; fakeChars.push(c); return { ok: true, character: c }; };
  api.deleteCharacter = async (id) => { const i = fakeChars.findIndex((c) => c.id === id); if (i >= 0) fakeChars.splice(i, 1); return { ok: true }; };
}

const game = {
  logout: () => console.log('[game] logout'),
  setQuality: (v) => console.log('[game] setQuality', v),
  getPlayerPos: () => ({ x: state.me.x + Math.sin(Date.now() / 900) * 30, z: state.me.z + Math.cos(Date.now() / 900) * 30, r: Date.now() / 900 + Math.PI / 2 }),
};

const auth = q.get('auth');
if (q.get('live')) {
  // 실제 서버에 접속해 진짜 상태로 패널을 띄운다:  ?live=1&user=아이디&pass=비밀번호[&p=패널]
  net.send = realSend;   // 가짜 서버 끄기
  (async () => {
    const user = q.get('user'), pass = q.get('pass') || 'pw123456';
    let res = await api.login(user, pass);
    if (!res.ok) res = await api.register(user, pass);
    state.token = res.token;
    let list = (await api.characters()).characters || [];
    if (!list.length) { await api.createCharacter(q.get('name') || '시험' + Math.floor(Math.random() * 90000 + 10000), cls); list = (await api.characters()).characters; }
    await net.connect(state.token, list[0].id);
    net.on('duel', (m) => events.emit('duel', m));   // 게임 본체(game.js)가 하는 연결을 시험장에서도 똑같이
    initPanels({ game });
    game.getPlayerPos = () => state.me;
    if (q.get('p')) openPanel(q.get('p'), q.get('npc') || undefined);
    document.title = 'live:' + state.me.name;
  })().catch((e) => { document.title = 'live-error:' + e.message; });
} else if (auth) {
  if (!q.get('real')) state.token = auth === 'login' ? null : 'fake';   // real=1 이면 저장된 토큰과 실제 서버를 쓴다
  if (q.get('msg')) showAuthMessage('서버와의 연결이 끊어졌습니다.');
  runAuthFlow().then((r) => { console.log('[auth] resolved', JSON.stringify(r)); document.title = 'entered:' + r.charId; });
  if (auth === 'create') setTimeout(() => document.querySelector('.char-card.empty')?.click(), 150);
} else {
  initPanels({ game });
  const p = q.get('p') || 'inventory';
  if (q.get('arg')) openPanel(p, JSON.parse(q.get('arg')));
  else if (p === 'npc') openPanel('npc', q.get('npc') || 'smith_beomgol');
  else if (p === 'player') openPanel('player', { id: 7, name: '솔바람', classId: 'archer', lv: 14 });
  else if (p !== 'none') openPanel(p);
  if (q.get('duel')) setTimeout(() => events.emit('duel', { s: 'req', id: 7, n: '솔바람' }), 200);
}
window.__ui = { state, events, openPanel, net };
