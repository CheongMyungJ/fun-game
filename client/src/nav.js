// 길 안내: 임무나 지도를 누르면 그곳까지 스스로 걸어가고, 닿으면 할 일을 이어서 한다(대화, 사냥, 채집, 낚시).
import { VIL, VGATE } from '@shared/gvil.js';
import { innAt } from '@shared/tavern.js';
import { josa } from '@shared/josa.js';
import { SPAWNS, NPCS, NPC_BY_ID, NODE_TYPES, ZONES, npcPlace, TOWN_BY_ID, LAKE, DECKS, ICE, NORTH, DUSK, MIRI, FERRY, isNorth, landNo, landOpen, ferryman, fishingSpotAt, generateNodes, terrainHeight, inTown } from '@shared/world.js';
import { SIGHTS, SIGHT_BY_ID, PLAY, playSight } from '@shared/sights.js';
import { MONSTERS } from '@shared/monsters.js';
import { ITEMS, RECIPES, FISH_TABLE } from '@shared/items.js';
import { QUESTS, QUEST_BY_ID, questOpen, slayName } from '@shared/quests.js';
import { dayKey, dailyOf } from '@shared/daily.js';
import { INTERACT_RANGE, LIFE_NAMES } from '@shared/constants.js';
import { FIELD_EVENTS } from '@shared/fieldevents.js';
import { SHADOW } from '@shared/awaken.js';
import { state, events, countItem, serverNow } from './state.js';
import { openPanel, closePanels } from './ui/panels.js';
import { HERDS, WARY } from '@shared/horses.js';
import { PathSearch, canWalkStraight, blockCell, nearestWalkable } from './pathfind.js';
import { myHorse } from './riding.js';
import { SECRETS, SHELLS, STONES, DRAFTS } from '@shared/forms.js';
import { PATTERNS } from '@shared/talisman.js';
import { PANELS } from '@shared/folding.js';
import { DAY_BY_ID } from '@shared/sangun.js';
import { HUNT } from '@shared/dreamhunt.js';
import { BUGS } from '@shared/bugs.js';
import { TALE8 } from '@shared/eosa.js';
import { Picker } from './pick.js';
import { net } from './net.js';

let NODES = null;
const nodes = () => NODES || (NODES = generateNodes());
const myDist = (o) => Math.hypot(o.x - state.me.x, o.z - state.me.z);
// 요즘 열린 궤짝: 다시 생길 때까지는 길 안내에서 뺀다
const opened = new Map();
const openedChest = (n) => n.type === 'chest' && performance.now() - (opened.get(n.x + ',' + n.z) ?? -1e9) < NODE_TYPES.chest.respawn * 1000;
const nearest = (list) => list.reduce((a, b) => (!a || myDist(b) < myDist(a) ? b : a), null);

// ------------------------------------------------------------ 목표가 있는 곳
function npcGoal(id) {
  const n = NPC_BY_ID[id];
  return n && { type: 'npc', npc: id, x: n.x, z: n.z, r: 2.6, label: n.name, area: npcPlace(n) };
}
const roleGoal = (role, skip) => { const n = nearest(NPCS.filter((o) => o.roles.includes(role) && !(skip && skip.has(o.town)))); return n && npcGoal(n.id); };
function huntGoal(mid) {
  const list = SPAWNS.filter((s) => s.m === mid);
  const s = nearest(list);
  if (!s) return null;
  const boss = !!MONSTERS[mid].boss;
  const zone = ZONES.find((z) => Math.hypot(z.x - s.x, z.z - s.z) < z.r);
  return { type: 'hunt', x: s.x, z: s.z, r: boss ? 15 : Math.max(8, s.r * 0.55), boss, label: MONSTERS[mid].name, area: zone ? zone.name : '' };
}
function nodeGoal(kind, item) {
  const lv = state.life?.gather?.lv || 1;
  const ok = (n) => { const d = NODE_TYPES[n.type]; return d.lv <= lv && (kind ? d.kind === kind : d.kind !== 'chest') && (!item || d.item === item) && !openedChest(n); };
  const all = nodes().filter((o) => ok(o) && lands(o.z)), here = all.filter((o) => landNo(o.z) === landNo(state.me.z)), n = nearest(here.length ? here : all);
  return n && { type: 'gather', kind, item, x: n.x, z: n.z, r: INTERACT_RANGE - 1.4, label: NODE_TYPES[n.type].name, area: '' };
}
const fishSpots = {};
function fishGoal(item) {
  const spot = item ? Object.keys(FISH_TABLE).find((k) => FISH_TABLE[k].some((f) => f[0] === item && !f[2])) || 'lake' : isNorth(state.me.z) ? 'ice' : state.me.x > 230 && state.me.z > -120 ? 'sea' : 'lake';
  if (spot === 'ice') return { type: 'fish', x: ICE[0].x, z: ICE[0].z, r: ICE[0].r * 0.6, label: `${ICE[0].name} 낚시터`, area: '' };
  if (spot === 'cold') { const d = DECKS.find((o) => o.id === 'pier_hin'); return { type: 'fish', x: d.x, z: d.z + d.len * 0.36, r: 2, label: '북쪽 바다 낚시터', area: TOWN_BY_ID.hin.name }; }
  if (spot === 'sea') { const d = DECKS.find((o) => o.id === 'pier_naru'); return { type: 'fish', x: d.x + d.len * 0.36, z: d.z, r: 2, label: '바다 낚시터', area: TOWN_BY_ID.naru.name }; }
  if (!fishSpots.lake) {
    fishSpots.lake = [];
    for (let a = 0; a < Math.PI * 2; a += 0.12) for (let r = LAKE.r + 14; r > LAKE.r * 0.5; r -= 1) {
      const x = LAKE.x + Math.sin(a) * r, z = LAKE.z + Math.cos(a) * r, h = terrainHeight(x, z);
      if (h < 0.05) break;
      if (h < 1.1 && fishingSpotAt(x, z) === 'lake') { fishSpots.lake.push({ x, z }); break; }
    }
  }
  const p = nearest(fishSpots.lake);
  return p && { type: 'fish', x: p.x, z: p.z, r: 1.6, label: `${LAKE.name} 낚시터`, area: '' };
}

const herdGoal = (o) => ({ type: 'point', x: o.x, z: o.z, r: o.r * 0.7, label: '들말이 사는 곳', area: o.area, herd: true });

// 맡은 사건이 벌어진 고을
export function eosaGoal() { const c = state.eosa.cur, t = c && TALE8[c.t]; return t ? { type: 'point', x: t.at[0] + Math.sin(t.r) * 7, z: t.at[1] + Math.cos(t.r) * 7, r: 3, label: t.name, area: t.town } : null; }
// 돌발 사건이 벌어진 곳
export function eventGoal(id) {
  const e = id === undefined ? nearest([...state.events.values()]) : state.events.get(id);
  return e ? { type: 'event', id: e.id, x: e.x, z: e.z, r: 5, label: FIELD_EVENTS[e.k].name, area: '' } : null;
}

// 임무 현장이 있는 곳. n: 진행한 수, id: 임무
function sceneGoal(o, n, id) {
  const live = state.scenes.get(id), at = (p, r, more) => ({ type: 'point', x: p[0], z: p[1], r, label: o.label || '', area: '', ...more });
  switch (o.type) {
    // 자취는 근처까지만 데려다준다. 찾는 것은 눈으로
    case 'track': {                      // 처음에는 근처까지만 데려가 스스로 찾게 하고, 거기서 또 누르면 바로 앞까지 간다
      const q = o.pts[Math.min(n, o.pts.length - 1)], near = Math.hypot(q[0] - state.me.x, q[1] - state.me.z) < 9;
      return at(q, o.sec || near ? 2 : 8, { label: o.sec ? '다음 불 피울 곳' : near ? '자취' : '자취가 있는 근처' });
    }
    case 'slay': return at(o.at, 11, { type: 'hunt', boss: true, label: slayName(o) });
    case 'escort': return at(live ? [live.x, live.z] : o.path[0], 3.4, { label: o.who.name });
    case 'tail': return at(live ? [live.x, live.z] : o.path[0], 15, { label: o.who.name });
    case 'riddle': return at(o.pts[Math.min(n, o.pts.length - 1)], 2.2, { label: o.who || '말하는 장승' });
    case 'steal': {
      const seen = game && [...game.ents.map.values()].filter((e) => e.kind === 'o' && e.usable && e.mid === o.prop);
      const p = seen?.length ? nearest(seen) : nearest((live?.pts?.length ? live.pts : o.pts.slice(n)).map(([x, z]) => ({ x, z })));
      return p && at([p.x, p.z], 1.9);
    }
    case 'act': return at(o.at, o.k === 'photo' ? Math.min(8, (o.r || 30) * 0.4) : 1.9, { label: o.who?.name || o.cast?.[0]?.[0].name || o.label });
    case 'courier': return state.carry ? npcGoal(o.to) : at(live ? [live.x, live.z] : o.at, 1.8, { label: '나를 짐' });
    case 'defend': return at([o.at[0] + 2.6, o.at[1] + 1.2], 1.8, { label: o.who.name });
    default: return null;
  }
}
let game = null;
// 들판에 사는 것 가운데 내 레벨에 알맞은 사냥감. 배를 탈 수 없는 레벨이면 북쪽 것은 뺀다
const WILD = SPAWNS.filter((s) => !MONSTERS[s.m].boss).map((s) => ({ id: s.m, lv: MONSTERS[s.m].lv, land: landNo(s.z) })).sort((a, b) => b.lv - a.lv);
const reach = (n) => landOpen(n, state.me.lv, state.quests.done || []);
const prey = () => { const lv = state.me.lv, up = landNo(state.me.z); return (WILD.find((d) => d.lv <= lv + 1 && d.land === up) || WILD.find((d) => d.lv <= lv + 1 && reach(d.land)) || { id: 'imp' }).id; };

// 도술 임무: 아직 찾지 못한 자리 가운데 가까운 곳. 선바위는 발치, 하늘 바위는 바람기둥, 물 밑은 물가까지 데려다준다
const lands = (z) => reach(landNo(z));
function secretGoal(k) {
  // 부적 자리는 이미 배운 무늬로, 지금 그을 수 있는 데부터
  const all = SECRETS.filter((o) => o.k === k && lands(o.z) && !state.dos.s.includes(o.id)), day = state.day, fit = k === 'tal' ? all.filter((o) => PATTERNS[o.pat].lv <= state.me.lv && !(o.night && day > 0.24 && day < 0.78)) : all, s = nearest(fit.length ? fit : all); if (!s) return null;
  if (k === 'tal' || k === 'den') return { type: 'point', x: s.x, z: s.z, r: 4.4, label: k === 'den' ? '여우굴' : '부적 자리', area: '' };
  if (k === 'rock') { const t = STONES.find((o) => o.id === s.stone); return { type: 'point', x: t.x, z: t.z, r: t.r + 3.4, label: '선바위', area: '' }; }
  if (k === 'sky') { const d = DRAFTS.reduce((a, b) => (Math.hypot(a.x - s.x, a.z - s.z) < Math.hypot(b.x - s.x, b.z - s.z) ? a : b)), p = d.by ? { x: d.by[0], z: d.by[1] } : nearestWalkable(d.x, d.z); return p && { type: 'point', x: p.x, z: p.z, r: 2.4, label: '바람기둥', area: '' }; }
  return shoreGoal(s, '깊은 물가');
}
const shoreGoal = (s, label) => { const p = s && nearestWalkable(s.x, s.z, 120); return p && { type: 'point', x: p.x, z: p.z, r: 2, label, area: '' }; };

// 병풍 앞. 닿으면 그 폭을 고른 채 창이 열린다
function foldGoal(n = -1) { const p = game.fold.front(Math.max(0, n)); return { type: 'panelAt', panel: 'fold', arg: n < 0 ? undefined : n, x: p.x, z: p.z, r: 1.6, label: '낡은 병풍', area: '범골' }; }

// 산신당 앞. 닿으면 이레 가운데 그날을 고른 채 창이 열린다
function tgGoal(n = -1) { const p = game.tg.front(2.8); return { type: 'panelAt', panel: 'sangun', arg: n < 0 ? undefined : n, x: p.x, z: p.z, r: 1.6, label: '산신당', area: '범골' }; }

// 볼거리 앞. 놀이가 있으면 단추가 뜨는 데까지 다가간다
export const sightGoal = (s) => { if (!s) return null; const p = nearestWalkable(s.x, s.z, 40) || s; return { type: 'point', x: p.x, z: p.z, r: s.act ? Math.min(3, PLAY[s.act].reach - 2) : 3, label: s.name, area: s.zone }; };

// 풀벌레는 들판을 걷는 사람 둘레에 나타난다: 이미 보이면 그 가까이로, 마을 안이면 가까운 풀밭으로. 들판에 있으면 갈 곳이 따로 없다(objTip 이 알려 준다)
function bugGoal() {
  const seen = game && nearest([...game.ents.props].filter((e) => e.model?.bug && !e.dead));
  if (seen) return { type: 'point', x: seen.x, z: seen.z, r: 9, label: seen.name || '풀벌레', area: '' };
  const f = inTown(state.me.x, state.me.z) && nearest(nodes().filter((o) => NODE_TYPES[o.type].kind === 'herb' && !inTown(o.x, o.z) && landNo(o.z) === landNo(state.me.z)));
  return f ? { type: 'point', x: f.x, z: f.z, r: 3, label: '풀벌레가 사는 들판', area: '' } : null;
}

// 생활 레벨이 모자라 아직 할 수 없는 목표인가: { life, lv, now }
const lifeNow = (k) => state.life?.[k]?.lv || 1;
export function lowLife(o) {
  let life, lv = 0;
  if (o.type === 'craft' && o.item) { const r = RECIPES.find((x) => x.out.id === o.item); if (r) ({ life, lv } = r); }
  else if ((o.type === 'collect' && !Object.values(MONSTERS).some((d) => d.drops?.some((x) => x.id === o.item))) || (o.type === 'gather' && o.kind && o.kind !== 'chest')) {
    const t = Object.values(NODE_TYPES).filter((d) => (o.type === 'gather' ? d.kind === o.kind : d.item === o.item)); if (t.length) { life = 'gather'; lv = Math.min(...t.map((d) => d.lv)); }
    else { const r = RECIPES.find((x) => x.out.id === o.item); if (r) ({ life, lv } = r); }
  }
  return lv > lifeNow(life) ? { life, lv, now: lifeNow(life) } : null;
}
// 데려다줄 곳이 없거나, 가서도 알아야 할 것이 있을 때 하는 말
function objTip(o) {
  const low = o && lowLife(o); if (low) return `${LIFE_NAMES[low.life]} 레벨 ${low.lv}부터 할 수 있습니다. 지금은 레벨 ${low.now}입니다. ${low.life === 'gather' ? '약초·광석·나무를 캐며' : '다른 것을 만들며'} 솜씨를 먼저 키워 보세요.`;
  switch (o?.type) {
    case 'dig': return '여우로 둔갑해 들판에서 냄새를 맡아 보세요.';
    case 'fly': return '두루미로 둔갑해 날갯짓을 하세요.';
    case 'nm': return game.nm.tip();
    case 'fest': return game.fest.tip();
    case 'ride': return '말을 불러 타고 들판을 달리면 채워집니다.';
    case 'event': return '지금은 벌어진 소란이 없습니다. 들판을 다니다 보면 곧 생깁니다.';
    case 'soul': return '지금은 이 땅에 떠도는 넋이 없습니다. 잠시 뒤에 다시 찾아보세요.';
    case 'errand': return '지금 들어줄 수 있는 부탁은 모두 들어주었습니다.';
    case 'bug': return `마을 밖 풀숲을 거닐면 풀벌레가 나타납니다. 보이면 살살 다가가세요.${BUGS[o.k]?.at === 'night' ? ` ${josa(BUGS[o.k].name, '은')} 밤에만 나옵니다.` : ''}`;
    default: return '';
  }
}

function objectiveGoal(o, n = 0, id = '') {
  switch (o.type) {
    case 'tal': case 'pet': case 'duo': return huntGoal(prey());
    case 'eosa': { const c = state.eosa.cur; return c ? eosaGoal() : { type: 'panel', panel: 'eosa', label: '암행어사', area: '' }; }
    case 'petfeed': case 'petlv': return { type: 'panel', panel: 'pets', label: '요괴첩', area: '' };
    case 'mark': return o.k === 'seal' ? foldGoal() : secretGoal(o.k);
    case 'nm': return o.k === 'fish' && !state.nm.f ? fishGoal() : game.nm.goal(o.k);
    case 'fest': return game.fest.goal(o.k);
    case 'look': return sightGoal(SIGHT_BY_ID[o.id]);
    case 'play': return sightGoal(o.k ? playSight(o.k) : nearest(SIGHTS.filter((s) => s.act && lands(s.z) && (state.sg?.s.includes(s.id)))) || nearest(SIGHTS.filter((s) => s.act && lands(s.z))));
    case 'fold': return foldGoal(PANELS.findIndex((p) => p.id === o.k));
    case 'tg': return tgGoal(o.k ? DAY_BY_ID[o.k].n : -1);
    case 'soul': return game.trace.goal();
    case 'teller': return roleGoal('teller');
    case 'scare': { const t = nearest(Object.values(TOWN_BY_ID).filter((x) => lands(x.z))); return { type: 'point', x: t.x, z: t.z, r: 9, label: t.name, area: '' }; }
    case 'shell': return shoreGoal(nearest(SHELLS.filter((s) => lands(s.z))), '조개가 있는 물가');
    case 'dungeon': return { type: 'panel', panel: 'dungeon', label: '던전', area: '' };
    case 'errand': {
      const day = dayKey(serverNow()), q = nearest(QUESTS.filter((x) => x.rep && x.lv <= state.me.lv && questOpen(x, state.quests.done || []) && lands(NPC_BY_ID[x.giver].z) && !(x.id in (state.quests.active || {})) && state.quests.rep?.[x.id] !== day).map((x) => NPC_BY_ID[x.giver]));
      return q && npcGoal(q.id);
    }
    case 'track': case 'slay': case 'escort': case 'tail': case 'riddle': case 'steal': case 'courier': case 'defend': case 'act': return sceneGoal(o, n, id);
    case 'chest': return nodeGoal('chest');
    case 'event': return o.kind === 'jine' ? npcGoal('bori_jine') : eventGoal();
    case 'trial': return roleGoal('trial');
    case 'hunt': return npcGoal(HUNT.npc);
    case 'gogae': return npcGoal('tteok_dusk');
    case 'gwimun': return npcGoal('shaman_beomgol');
    case 'van': return game.caravan.goal();
    case 'gvil': return { type: 'point', x: VIL.x, z: VIL.z + VGATE.out, r: 3, label: '문파 마을', area: '' };
    case 'shadow': return npcGoal(SHADOW.npc);
    case 'swap': case 'elite': return huntGoal(prey());
    case 'kill': return huntGoal(o.target);
    case 'killAny': return huntGoal(prey());
    case 'gather': return nodeGoal(o.kind);
    case 'fish': return fishGoal();
    case 'bug': return bugGoal();
    case 'clay': case 'clayBest': return roleGoal('clay');
    case 'brew': case 'brewSet': case 'stir': return roleGoal('cook');
    case 'order': case 'tribute': return roleGoal('order');
    case 'haggle': return roleGoal('trade');
    case 'tame': { const g = nearest(HERDS); return herdGoal(g); }
    case 'feed': return countItem('carrot') && state.horses.list.length ? { type: 'panel', panel: 'horse', label: '말', area: '' } : roleGoal('stable');
    case 'place': case 'sow': case 'reap': case 'job': case 'homelv':
      return state.home.lv ? { type: 'panel', panel: 'home', arg: { tab: { place: 'furn', sow: 'garden', reap: 'garden', job: 'jobs', homelv: 'house' }[o.type] }, label: '우리 집', area: '' } : roleGoal('home');
    case 'visit': return { type: 'panel', panel: 'people', label: '사람들', area: '' };
    case 'ride': return state.horses.list.length ? null : herdGoal(nearest(HERDS));
    case 'craft': { const st = o.item ? RECIPES.find((r) => r.out.id === o.item)?.station : 'cook'; return roleGoal(st || 'forge'); }
    case 'enhance': return roleGoal('forge');
    case 'tradeSell': {
      const from = new Set(state.inv.filter((s) => s && ITEMS[s.id]?.type === 'trade').map((s) => ITEMS[s.id].origin));
      return roleGoal('trade', from.size && from.size < 3 ? from : null);
    }
    case 'collect': {
      if (ITEMS[o.item].type === 'fish') return fishGoal(o.item);
      const m = Object.values(MONSTERS).find((d) => !d.boss && d.drops?.some((x) => x.id === o.item));
      const made = !m && RECIPES.find((r) => r.out.id === o.item);
      return m ? huntGoal(m.id) : made ? roleGoal(made.station) : nodeGoal(null, o.item);
    }
    default: return null;
  }
}

// 임무에서 다음에 갈 곳. 받기 전이면 의뢰인, 다 했으면 완료할 사람, 아니면 첫 번째 못 끝낸 목표
export function questGoal(id) {
  const q = QUEST_BY_ID[id];
  if (!q || !state.me) return null;
  const prog = state.quests.active?.[id];
  if (!prog) return q.tale ? null : npcGoal(q.giver);
  const i = q.obj.findIndex((x, k) => (x.type === 'collect' ? countItem(x.item) : prog[k] || 0) < x.n);
  return i >= 0 ? objectiveGoal(q.obj[i], prog[i] || 0, id) : q.tale ? { type: 'tale', mate: q.mate } : q.bird ? null : npcGoal(q.turnIn);
}
// 다 마쳐서 비둘기 편지를 읽기만 하면 되는 임무인가
export const birdReady = (id) => { const q = QUEST_BY_ID[id], prog = state.quests.active?.[id]; return !!(q?.bird && prog) && q.obj.every((o, k) => (o.type === 'collect' ? countItem(o.item) : prog[k] || 0) >= o.n); };
export function dailyGoal(i) {
  const d = state.daily;
  return d ? objectiveGoal(dailyOf(d)[i].obj) : null;
}

// ------------------------------------------------------------ 걷기
export class Navigator {
  constructor(g) {
    this.game = game = g;
    this.goal = null;
    this.path = null; this.i = 0;
    this.search = null;
    this.bad = new Set();
    this.loop = null;            // 연달아 채집: { done(): 끝났나, seen: Map }
    this._out = { move: null, attack: false, skill: null };
    this.over = null;            // 바다 건너의 목표: 배에서 내리면 이어서 간다 { goal, doneFn, until }
    events.on('gathered', (m) => this._gathered(m));
    events.on('ferry', () => this._landed());
  }

  get active() { return !!this.goal; }

  toNpc(id) { return this.go(npcGoal(id)); }
  toMon(id) { return this.go(huntGoal(id)); }
  toPoint(x, z, label = '가리킨 곳') {
    const p = nearestWalkable(x, z);
    if (!p) { events.emit('sys', { text: '갈 수 없는 곳입니다.', kind: 'warn' }); return false; }
    return this.go({ type: 'point', x: p.x, z: p.z, r: 1.5, label, area: '' });
  }
  toQuest(id) {
    this.game.hud?.todo.follow(id);
    if (birdReady(id)) { openPanel('letter', id); return true; }
    const g = questGoal(id);
    const active = () => !!state.quests.active?.[id];
    const q = QUEST_BY_ID[id], prog = state.quests.active?.[id], o = prog && q?.obj.find((x, k) => (x.type === 'collect' ? countItem(x.item) : prog[k] || 0) < x.n);
    if (this._tip(g, o)) return true;
    return this.go(g, () => !active() || questGoal(id)?.type !== 'gather');
  }
  // 갈 곳이 없으면 무엇을 하면 되는지 말해 준다(그랬으면 true). 갈 곳이 있어도 솜씨가 모자라면 미리 알린다
  _tip(g, o) {
    const tip = o && (!g || lowLife(o)) && objTip(o); if (!tip) return false;
    if (!g) closePanels(); events.emit('sys', { text: tip, kind: 'info' }); return !g;
  }
  toDaily(i) {
    const day = state.daily?.day, g = dailyGoal(i);
    if (this._tip(g, state.daily && dailyOf(state.daily)[i]?.obj)) return true;
    return this.go(g, () => { const d = state.daily; return !d || d.day !== day || d.p[i] >= dailyOf(d)[i].obj.n; });
  }

  // 골라 캐기(pick.js): 고른 것을 찾아다니며 이어서 캔다. n 은 하나마다 모을 수, 0 이면 멈출 때까지
  toPick(items, n = 0) {
    const P = new Picker(items, n); P.look(this.game.ents);
    const g = P.items.length ? P.goal(lands) : null;
    if (!g) { events.emit('sys', { text: '지금 캘 수 있는 자리가 없습니다.', kind: 'warn' }); return false; }
    return this.go(g);
  }
  get picking() { return this.goal?.pick || this.over?.goal.pick || null; }

  toSight(id) { return this.go(sightGoal(SIGHT_BY_ID[id])); }
  toEvent(id) { return this.go(eventGoal(id)); }
  // 할 거리 길잡이에서 고른 것으로(shared/guide.js 의 go)
  toGuide(to) {
    if (!to) return false;
    if (to.quest) return this.toQuest(to.quest);
    if (to.nm) { closePanels(); if (state.nmk) { this.game.nm.walk(); return true; } events.emit('sys', { text: this.game.nm.tip(), kind: 'info' }); return false; }
    if (to.fest) { closePanels(); if (!state.fest) { events.emit('sys', { text: this.game.fest.tip(), kind: 'info' }); return false; } if (this.game.fest.far() < 260) this.game.fest.walk(); else this.game.fest.ride(); return true; }
    if (to.van) { closePanels(); if (state.van.trip) { this.game.caravan.back(); return true; } return this.game.caravan.walk(); }
    if (to.tg) return this.go(tgGoal());
    if (to.jine) { closePanels(); this.game.jine.go(); return true; }
    if (to.photo) { closePanels(); this.game.photo.open(); return true; }
    if (to.event !== undefined) return this.toEvent(to.event);
    if (to.npc) return this.toNpc(to.npc);
    if (to.panel) { openPanel(to.panel, to.arg); return true; }
    const g = objectiveGoal(to.obj); if (this._tip(g, to.obj)) return true; if (g) return this.go(g);
    events.emit('sys', { text: '지금은 가까이에 갈 만한 곳이 없습니다.', kind: 'info' }); return false;
  }
  fishing() { return fishGoal(); }
  toHerd(o) { return this.go(herdGoal(o)); }
  // 들말에게 살금살금 다가가 길들이기를 시작한다
  toHorse(ent) { return this.go({ type: 'horse', id: ent.id, x: ent.x, z: ent.z, r: 2.7, label: ent.name, area: '' }); }

  go(goal, doneFn = null) {
    if (!goal || !state.me || state.me.dead) return false;
    const p = this.game.player;
    if (state.run?.pro) return;
    if (state.duel || state.run) { events.emit('sys', { text: `${state.run?.d ? '던전' : state.run?.eosa ? '출두한' : state.run?.awk ? '겨루기' : state.run?.hunt ? '꿈속' : state.run?.bimu ? '비무' : state.run?.gg ? '고개를 넘는' : state.run?.gwi ? '귀문을 닫는' : state.run?.gv ? '마을에 있는' : state.run ? '시련' : '결투'} 중에는 쓸 수 없습니다.`, kind: 'warn' }); return false; }
    if (goal.type === 'tale') { this.game.tale.talk(goal.mate); return true; }                 // 동료 이야기의 마무리는 곁의 동료와
    if (goal.type === 'panel') { openPanel(goal.panel, goal.arg); return true; }
    if (state.room) { this.game.home.out(() => this.go(goal, doneFn)); return true; }       // 집에서 나간 뒤에 길을 떠난다
    // 바다 건너라면 먼저 뱃사공에게 간다
    const from = landNo(state.me.z), to = goal.x !== undefined ? landNo(goal.z) : from;
    if (from !== to) {
      if (to === 3 && !reach(3)) { events.emit('sys', { text: state.me.lv < MIRI.lv ? `별이 쏟아지는 땅 미리내입니다. 레벨 ${MIRI.lv}부터 해거름에서 달배를 탈 수 있습니다.` : `아직 달배가 내려오지 않았습니다. 임무 '${QUEST_BY_ID[FERRY.boat_dusk.need].name}'을 먼저 마치세요.`, kind: 'warn' }); return false; }
      if (to === 2 && !reach(2)) { events.emit('sys', { text: state.me.lv < DUSK.lv ? `해가 지지 않는 땅 해거름입니다. 레벨 ${DUSK.lv}부터 흰여울에서 까치 다리를 건널 수 있습니다.` : `아직 다리가 놓이지 않았습니다. 임무 '${QUEST_BY_ID[FERRY.kkachi_hin.need].name}'을 먼저 마치세요.`, kind: 'warn' }); return false; }
      if (state.me.lv < NORTH.lv) { events.emit('sys', { text: `바다 건너 흰뫼입니다. 레벨 ${NORTH.lv}부터 해오름 나루에서 배를 탈 수 있습니다.`, kind: 'warn' }); return false; }
      const id = ferryman(from, to, state.quests.done || []);
      this.over = { goal, doneFn };
      goal = { ...npcGoal(id), type: 'ferry', label: `${NPC_BY_ID[id].title} ${NPC_BY_ID[id].name}` };
    } else if (goal.type !== 'ferry') this.over = null;
    closePanels();
    p.setAuto(false);
    p.cancelChannel();
    this.loop = goal.type === 'gather' ? { done: doneFn || (() => true), seen: new Map() } : null;
    this.bad.clear(); this.tries = 0;
    this.mountT = 0; this.onFoot = false;
    this._start(goal);
    return true;
  }

  _start(goal) {
    this.goal = goal;
    this.path = null; this.i = 0; this.waiting = 0;
    this.checkT = 0; this.cx = state.me.x; this.cz = state.me.z; this.side = 0; this.look = 0;
    this.search = new PathSearch(state.me.x, state.me.z, goal, { level: state.me.lv, bad: this.bad.size ? this.bad : null });
    this._emit();
  }
  repath() { if (this.goal && !this.waiting) this._start(this.goal); }

  stop(why = '') {
    if (!this.goal) return;
    const P = this.goal.pick; if (P && !this.over) { clearTimeout(this._gt); why = P.bye(why); this._foe = null; }
    this.goal = null; this.path = null; this.search = null; this.loop = null; this.waiting = 0; this.over = null;
    if (why) events.emit('sys', { text: why, kind: 'info' });
    events.emit('nav', null);
  }

  // 남은 거리(m)
  left() {
    const me = state.me, g = this.goal;
    if (!g) return 0;
    if (!this.path) return Math.hypot(g.x - me.x, g.z - me.z);
    let x = me.x, z = me.z, d = 0;
    for (let k = this.i; k < this.path.length; k++) { d += Math.hypot(this.path[k][0] - x, this.path[k][1] - z); x = this.path[k][0]; z = this.path[k][1]; }
    return d;
  }
  _emit() { const g = this.goal; if (g) events.emit('nav', { label: g.label, dist: this.left(), waiting: this.waiting, pick: g.pick ? { got: g.pick.got[g.item], n: g.pick.n, back: this.waiting === 2 ? g.pick.wait(g.node) : 0, foe: !!this._foe } : null }); }

  update(dt) {
    if (!this.goal) return;
    if (state.me.dead) { this.stop(); return; }
    if (this.search) {
      this.search.step(5);
      if (!this.search.done) return;
      this.path = this.search.path; this.i = 0; this.search = null;
      if (!this.path) {
        if (this.bad.size) { this.bad.clear(); if (++this.tries < 4) { this._start(this.goal); return; } }
        if (this.goal.r < 3 && this.goal.type === 'point') { this._start({ ...this.goal, r: 3 }); return; }      // 난간이나 바위에 바짝 붙은 것은 손이 닿는 데까지만
        this.stop('그곳까지 가는 길을 찾지 못했습니다.');
        return;
      }
    }
    if (this.goal.pick) this.goal.pick.count();
    this.emitT = (this.emitT || 0) + dt;
    if (this.emitT > 0.4) { this.emitT = 0; this._emit(); }
  }

  // PlayerController 가 매 프레임 묻는다. 어느 쪽으로 걸을지
  think(dt) {
    const out = this._out, me = this.game.player.ent, g = this.goal;
    out.move = null; out.attack = false; out.skill = null;
    if (g?.pick && this._guard()) return this.game.player.autoThink();
    if (!g || !this.path || this.waiting || this.game.chuk?.cast) return out;
    if (this.game.player.dodgeDanger(out)) return out;
    const gd = Math.hypot(g.x - me.x, g.z - me.z);
    if (g.type === 'horse' && !this._stalk(g, me, gd)) return out;
    const riding = !!me.horse;
    if (!riding && !this.onFoot) this._ride(dt);
    const here = g.type !== 'npc' || innAt(g.x, g.z) === innAt(me.x, me.z);        // 주막 벽 너머로는 닿은 것이 아니다
    if (here && (gd <= g.r || (this.i >= this.path.length && gd <= g.r + 2.2))) { this._arrive(); return out; }

    for (let d; this.i < this.path.length && (d = Math.hypot(this.path[this.i][0] - me.x, this.path[this.i][1] - me.z)) < (riding ? 2.4 : 1.4); this.i++) {
      const to = this.path[this.i + 1];
      if (to && d > (riding ? 1 : 0.45) && !canWalkStraight(me.x, me.z, to[0], to[1], 0.2)) break;      // 담 모서리를 미리 꺾으면 걸린다. 다음 점이 트일 때까지 마저 간다
    }
    // 앞쪽 꺾이는 점까지 곧장 갈 수 있으면 건너뛴다
    this.look -= dt;
    if (this.look <= 0) {
      this.look = 0.25;
      for (let k = Math.min(this.path.length - 1, this.i + 4); k > this.i; k--) {
        const [px, pz] = this.path[k];
        if (Math.hypot(px - me.x, pz - me.z) < 22 && canWalkStraight(me.x, me.z, px, pz, 0.25)) { this.i = k; break; }
      }
    }
    const t = this.i < this.path.length ? this.path[this.i] : [g.x, g.z];
    let dx = t[0] - me.x, dz = t[1] - me.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;

    // 제자리걸음이면 옆으로 비켜 보고, 그래도 안 되면 그 칸을 막힌 것으로 치고 다시 찾는다
    this.checkT += dt;
    if (this.checkT > 0.9) {
      const moved = Math.hypot(me.x - this.cx, me.z - this.cz);
      this.checkT = 0; this.cx = me.x; this.cz = me.z;
      if (moved < 1.2) {
        if (here && gd < g.r + 2.5) { this._arrive(); return out; }
        if (!this.side) this.side = Math.random() < 0.5 ? 1 : -1;
        else {
          this.side = 0;
          if (riding && this.tries > 1) { this.onFoot = true; this.game.riding.off(); }      // 말로는 못 지나가는 곳이면 걸어간다
          if (++this.tries > 7) { this.stop('길이 막혀 멈췄습니다.'); return out; }
          blockCell(this.bad, me.x + dx * 2.4, me.z + dz * 2.4);
          this._start(g);
          return out;
        }
      } else this.side = 0;
    }
    if (this.side) out.move = [dx * 0.35 - dz * this.side, dz * 0.35 + dx * this.side];
    else out.move = [dx, dz];
    // 살금살금: 들말 곁. 말 위에서는 다 와서 속도를 줄인다
    const slow = g.type === 'horse' && gd < WARY.sight + 5 ? (WARY.calm - 0.3) / 6.5 : riding ? Math.max(0.3, Math.min(1, (this.left() - g.r + 1.5) / 5)) : 1;
    if (slow < 1) { out.move[0] *= slow; out.move[1] *= slow; }
    return out;
  }

  // 갈 길이 멀면 말을 부른다
  _ride(dt) {
    if ((this.mountT -= dt) > 0) return;
    this.mountT = 1;
    if (!state.horses.on || this.goal.type === 'horse' || this.left() < 55 || (myHorse()?.full ?? 0) <= 0) return;
    if (this.game.riding.call(true)) this.mountT = 9;
  }
  // 움직이는 들말을 따라간다. 달아났으면 그만둔다
  _stalk(g, me, gd) {
    const e = this.game.ents.get(g.id);
    if (!e || e.fleeing || e.heldBy) { this.stop(e?.heldBy ? '다른 사람이 길들이는 중입니다.' : '말이 달아났습니다.'); return false; }
    if (Math.hypot(e.x - g.x, e.z - g.z) > 0.4) { g.x = e.x; g.z = e.z; if (this.path?.length) this.path[this.path.length - 1] = [e.x, e.z]; }
    if (me.horse && gd < WARY.sight + 6) { this.onFoot = true; this.game.riding.off(); }
    return true;
  }

  // 배에서 내렸다: 가려던 곳으로 마저 간다
  _landed() {
    const o = this.over;
    this.over = null;
    if (o) setTimeout(() => { if (!this.goal && state.me && !state.me.dead) this.go(o.goal, o.doneFn); }, 2300);
  }

  // ---------------------------------------------------------- 닿은 뒤
  _arrive() {
    const g = this.goal, p = this.game.player;
    if (g.type === 'gather') { this._gather(); return; }
    const over = this.over;
    this.stop();
    if (g.type === 'ferry') this.over = over;
    if (g.type === 'ferry') { net.send({ t: 'ferry', id: g.npc }); }
    else if (g.type === 'horse') { const e = this.game.ents.get(g.id); if (e) this.game.riding.start(e); }
    else if (g.herd) events.emit('sys', { text: '들말의 이름표를 누르면 살금살금 다가갑니다.', kind: 'info' });
    else if (g.type === 'panelAt') { this.game.input.reset(); openPanel(g.panel, g.arg); }
    else if (g.type === 'npc') { this.game.input.reset(); openPanel('talk', g.npc); this.game.ents.greet(g.npc); }
    else if (g.type === 'hunt') {
      if (g.boss) events.emit('sys', { text: `${josa(g.label, '이')} 나타나는 곳입니다. 준비하고 다가가세요.`, kind: 'info' });
      else p.setAuto(true);
    } else if (g.type === 'fish') {
      p.checkAcc = 1; p.updateInteract();
      if (p.interactTarget?.type === 'fish') p.interact();
    }
  }

  // 캐는 동안 덤비는 것이 있으면 물리친다. 더 덤비지 않으면 하던 일을 잇는다
  attacked(ent) {
    const g = this.goal, p = this.game.player; if (!g?.pick || state.me.dead || ent?.kind !== 'm' || !this.game.ents.canHit(ent) || p.ent.horse) return;
    if (!this._foe) { clearTimeout(this._gt); this.waiting = 0; p.cancelChannel(); p.autoTarget = ent; p.autoAnchor = { x: p.ent.x, z: p.ent.z, g: [] }; }
    this._foe = ent; this._foeAt = performance.now();
  }
  _guard() {
    const e = this._foe; if (!e) return false;
    const p = this.game.player, t = p.autoTarget, ok = (o) => o && !o.dead && this.game.ents.get(o.id) === o && this.game.ents.canHit(o) && Math.hypot(o.x - p.ent.x, o.z - p.ent.z) < 22, late = performance.now() - this._foeAt;
    if (!ok(t)) p.autoTarget = ok(e) ? e : null;
    if (p.autoTarget && late < 12000 && !(p.autoTarget !== e && late > 2500)) return true;
    this._foe = null; p.autoTarget = null; p.autoAnchor = null; this._start(this.goal.pick.goal(lands) || this.goal);
    return false;
  }
  _pick() {
    const p = this.game.player, g = this.goal, P = g.pick, ents = this.game.ents;
    P.look(ents);
    let node = null; for (const e of ents.map.values()) if (e.kind === 'n' && Math.hypot(e.x - g.x, e.z - g.z) < 1) { node = e; break; }
    clearTimeout(this._gt);
    if (node?.up) {
      this.path = null; this.waiting = 1; this._emit(); p.gatherNode(node);
      this._gt = setTimeout(() => { if (this.goal === g && this.waiting === 1 && !p.gather) { P.back.set(g.x + ',' + g.z, performance.now() + 15000); this._nextPick(); } }, 1500);
      return;
    }
    if (!node) P.back.set(g.x + ',' + g.z, performance.now() + 20000);
    this._nextPick();
  }
  _nextPick() {
    const g = this.goal, P = g.pick;
    if (P.done) { this.stop('다 모았습니다.'); return; }
    P.look(this.game.ents);
    const n = P.goal(lands); if (!n) { this.stop('더 캘 자리가 없습니다.'); return; }
    // 곁의 자리가 다시 돋기를 기다린다
    if (n.node === g.node && P.wait(n.node) > 0) { this.path = null; this.waiting = 2; this._emit(); clearTimeout(this._gt); this._gt = setTimeout(() => { if (this.goal === g && this.waiting === 2) this._pick(); }, 700); return; }
    this.bad.clear(); this.tries = 0; this._start(n);
  }
  _gather() {
    if (this.goal.pick) { this._pick(); return; }
    const p = this.game.player, g = this.goal;
    let node = null;
    for (const e of this.game.ents.map.values()) if (e.kind === 'n' && e.up && Math.hypot(e.x - g.x, e.z - g.z) < 1) { node = e; break; }
    this.loop.seen.set(g.x + ',' + g.z, performance.now());
    if (g.kind === 'chest') opened.set(g.x + ',' + g.z, performance.now());
    if (!node) { this._nextNode(); return; }
    this.path = null; this.waiting = 1;
    this._emit();
    p.gatherNode(node);
    clearTimeout(this._gt);
    const goal = g;
    this._gt = setTimeout(() => { if (this.goal === goal && this.waiting && !p.gather) this._nextNode(); }, 1500);   // 거절당했으면 다음으로
  }
  _gathered({ ok, why }) {
    if (!this.goal || !this.waiting) return;
    const P = this.goal.pick;
    if (P) {
      if (!ok && /가방/.test(why || '')) { this.stop(why); return; }
      if (ok) P.took(this.goal.node); else P.back.set(this.goal.x + ',' + this.goal.z, performance.now() + 4000);
      const goal = this.goal; clearTimeout(this._gt); this._gt = setTimeout(() => { if (this.goal === goal && this.waiting && !this._foe) this._nextPick(); }, 250);
      return;
    }
    if (!ok && !/캐 갔|열어 갔/.test(why || '')) { this.stop(); return; }
    // 임무 진행 수는 바로 뒤이어 온다
    const goal = this.goal;
    setTimeout(() => {
      if (this.goal !== goal || !this.waiting) return;
      if (this.loop.done()) this.stop('필요한 만큼 모았습니다.'); else this._nextNode();
    }, 250);
  }
  _nextNode() {
    const { kind, item } = this.goal, now = performance.now(), seen = this.loop.seen, lv = state.life?.gather?.lv || 1;
    const down = new Set();
    for (const e of this.game.ents.map.values()) if (e.kind === 'n' && !e.up) down.add(e.x + ',' + e.z);
    const list = nodes().filter((n) => {
      const d = NODE_TYPES[n.type], key = n.x + ',' + n.z;
      return d.lv <= lv && (kind ? d.kind === kind : d.kind !== 'chest') && (!item || d.item === item) && !openedChest(n) && !down.has(key) && !(now - seen.get(key) < 90000);
    });
    const n = nearest(list);
    if (!n || myDist(n) > (kind === 'chest' ? 1500 : 260)) { this.stop('가까이에 더 캘 것이 없습니다.'); return; }
    this.bad.clear(); this.tries = 0;
    this._start({ type: 'gather', kind, item, x: n.x, z: n.z, r: INTERACT_RANGE - 1.4, label: NODE_TYPES[n.type].name, area: '' });
  }
}
