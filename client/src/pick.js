// 골라 캐기: 원하는 약초·광석·나무를 고르면 가까운 자리부터 스스로 돌아다니며 이어서 캔다(걷기는 nav.js, 고르는 창은 ui/p_pick.js)
//   다 캔 자리는 다시 돋을 때를 셈해 두었다가 돌아오고, 덤비는 요괴는 물리친 뒤 하던 일을 잇는다
import { NODE_TYPES, SPAWNS, generateNodes, landNo } from '@shared/world.js';
import { MONSTERS } from '@shared/monsters.js';
import { ITEMS } from '@shared/items.js';
import { INTERACT_RANGE } from '@shared/constants.js';
import { josa } from '@shared/josa.js';
import { state, countItem, load, store } from './state.js';

export const PICK_KINDS = [['herb', '약초'], ['ore', '광석'], ['wood', '나무']];
// 물건 → 캐는 자리. 물 밑의 조개는 수달의 몫이라 뺀다
export const PICKS = Object.fromEntries(Object.entries(NODE_TYPES).filter(([, d]) => PICK_KINDS.some(([k]) => k === d.kind)).map(([type, d]) => [d.item, { ...d, type }]));
export const PICK_IDS = Object.keys(PICKS).sort((a, b) => PICKS[a].lv - PICKS[b].lv);
export const PICK_N = [0, 20, 50, 100];                 // 0 은 멈출 때까지
export const LANDS = ['범의 땅', '흰뫼', '해거름', '미리내'];
const WALK = 5.2;                                       // 길을 돌아가는 몫까지 친 걸음(m/s)
const RISKY = 4;                                        // 이만큼 더 센 요괴가 지키면 되도록 피한다

let NODES = null;
const key = (n) => n.x + ',' + n.z;
// 자리마다 곁에서 먼저 덤비는 요괴의 가장 높은 레벨을 적어 둔다
export const pickNodes = () => NODES || (NODES = generateNodes().filter((n) => PICKS[NODE_TYPES[n.type].item]).map((n) => ({ ...n, item: NODE_TYPES[n.type].item, land: landNo(n.z), risk: SPAWNS.reduce((m, s) => (MONSTERS[s.m].aggro > 0 && Math.hypot(s.x - n.x, s.z - n.z) < s.r + MONSTERS[s.m].aggro * 0.6 ? Math.max(m, MONSTERS[s.m].lv) : m), 0) })));

// 어디로 갈까: 걸어가는 때와 다시 돋을 때 가운데 늦은 쪽이 가장 이른 자리. 센 요괴 곁은 뒤로 미룬다
export function choose(list, { x, z, lv, land, back, now = 0 }) {
  const here = list.filter((n) => n.land === land), all = here.length ? here : list;
  let best = null, bs = Infinity;
  for (const n of all) {
    const s = Math.max(Math.hypot(n.x - x, n.z - z) / WALK, ((back?.get(key(n)) || 0) - now) / 1000) + (n.risk > lv + RISKY ? 90 : 0);
    if (s < bs) { bs = s; best = n; }
  }
  return best;
}

export class Picker {
  constructor(items, n = 0) {
    this.items = items.filter((id) => PICKS[id]); this.n = n;
    this.base = Object.fromEntries(this.items.map((id) => [id, countItem(id)])); this.got = Object.fromEntries(this.items.map((id) => [id, 0]));
    this.back = new Map();                              // 자리 → 다시 돋을 때(ms)
  }
  // 가방에서 얼마나 늘었나. 도중에 써 버려도 모은 수는 줄지 않는다
  count() { for (const id of this.items) { const c = countItem(id); if (c > this.base[id]) this.got[id] += c - this.base[id]; this.base[id] = c; } }
  get want() { return this.items.filter((id) => !this.n || this.got[id] < this.n); }
  get done() { this.count(); return !this.want.length; }
  get sum() { return this.items.reduce((a, id) => a + this.got[id], 0); }
  // 둘레에 보이는 자리의 모습으로 적어 둔 때를 고친다
  look(ents) {
    const now = performance.now();
    for (const e of ents.map.values()) { if (e.kind !== 'n') continue; const k = key(e); if (e.up) this.back.delete(k); else if (!(this.back.get(k) > now)) this.back.set(k, now + (NODE_TYPES[e.nid]?.respawn || 60) * 500); }
  }
  took(n) { this.back.set(key(n), performance.now() + NODE_TYPES[PICKS[n.item].type].respawn * 1000); }
  wait(n) { return Math.max(0, Math.ceil(((this.back.get(key(n)) || 0) - performance.now()) / 1000)); }
  goal(open) {
    const lv = state.life?.gather?.lv || 1, want = this.want, me = state.me;
    const n = choose(pickNodes().filter((o) => want.includes(o.item) && PICKS[o.item].lv <= lv && open(o.z)), { x: me.x, z: me.z, lv: me.lv, land: landNo(me.z), back: this.back, now: performance.now() });
    return n && { type: 'gather', kind: PICKS[n.item].kind, item: n.item, pick: this, node: n, x: n.x, z: n.z, r: INTERACT_RANGE - 1.4, label: ITEMS[n.item].name, area: '' };
  }
  tally() { return this.items.filter((id) => this.got[id]).map((id) => `${ITEMS[id].name} ${this.got[id]}개`).join(', '); }
  // 멈출 때의 한마디
  bye(why = '') { this.count(); const t = this.tally(); return [why, t && `${josa(t, '을')} 모았습니다.`].filter(Boolean).join(' '); }
}

const SAVE = 'tigerhill.pick';
export function loadPick() { try { const v = JSON.parse(load(SAVE) || '{}'); return { items: (Array.isArray(v.items) ? v.items : []).filter((id) => PICKS[id]), n: PICK_N.includes(v.n) ? v.n : 0 }; } catch { return { items: [], n: 0 }; } }
export const savePick = (v) => store(SAVE, JSON.stringify({ items: v.items, n: v.n }));
