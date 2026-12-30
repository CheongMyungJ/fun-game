// 축지: 자동 이동을 하다가 축지 짚신을 신고 목적지 앞까지 단숨에 간다. 규칙은 shared/chukji.js, 값을 치르고 옮기는 일은 서버가 한다.
import { CHUK, chukCost, landingOf } from '@shared/chukji.js';
import { landNo } from '@shared/world.js';
import { innAt } from '@shared/tavern.js';
import { ITEMS } from '@shared/items.js';
import { josa } from '@shared/josa.js';
import { state, events, countItem, load, store } from './state.js';
import { net } from './net.js';
import { PathSearch } from './pathfind.js';
import { groundAt } from './engine/terrain.js';

const BEND = 0.42, HOLD = 0.3;         // 땅이 접히는 데 걸리는 초, 닿은 뒤 펴지기까지
const TOLD = 'tigerhill.chuk';

// 길의 끝에서 되짚어 와, 목적지 바로 위가 아니라 몇 걸음 앞에 내릴 자리를 고른다. 거기서부터는 스스로 걸어가 하던 일을 잇는다
export function landingSpot(path, goal, from = null) {
  const back = goal.type === 'hunt' ? goal.r + (goal.boss ? 9 : 5) : goal.r + 2.4, pts = from ? [from, ...path] : path;
  for (let k = pts.length - 1; k > 0; k--) {
    const [x1, z1] = pts[k], [x0, z0] = pts[k - 1], len = Math.hypot(x1 - x0, z1 - z0);
    for (let d = 0; d < len; d += 0.8) {
      const x = x1 + ((x0 - x1) * d) / len, z = z1 + ((z0 - z1) * d) / len;
      if (Math.hypot(x - goal.x, z - goal.z) >= back && !innAt(x, z)) return { x, z, r: Math.atan2(x1 - x0, z1 - z0) };
    }
  }
  return null;
}

export class Chukji {
  constructor(g) {
    this.g = g;
    this.far = null;          // 바다 건너 목적지까지의 길 { goal, search, path }
    this.spot = null;         // { path, x, z, r } 지금 길에서 내릴 자리
    this.cast = null;         // { t, sent, over, goal } 땅을 접는 중
    this.wait = 0; this.rest = 0;
    events.on('nav', (n) => { if (!n) this._drop(); });
    net.on('chuk', (m) => this.on(m));
  }

  // 지금 축지할 수 있는 길이면 { x, z, r, cost, have, over }
  plan() {
    const N = this.g.nav, g = N.goal, me = state.me;
    if (!g || !me || N.waiting || g.type === 'horse' || state.run || state.room || state.duel) return null;
    const over = N.over && g.type === 'ferry' ? N.over : null, path = over ? this.far?.goal === over.goal && this.far.path : N.path;
    if (!path) return null;
    if (this.spot?.path !== path) this.spot = { path, ...landingSpot(path, over ? over.goal : g, over ? landingOf(landNo(over.goal.z)) : null) };
    const s = this.spot, cost = s.x === undefined ? 0 : chukCost(Math.hypot(s.x - me.x, s.z - me.z));
    return cost ? { x: s.x, z: s.z, r: s.r, cost, have: countItem(CHUK.item), over } : null;
  }
  // 이동 안내 줄에 보일 것
  view() {
    const p = !this.cast && this.plan(); if (!p) return null;
    return { cost: p.cost, have: p.have, sec: state.settings.chukAuto && this.wait > 0 && p.have >= p.cost ? Math.ceil(this.wait) : 0 };
  }

  // 단추를 눌렀다
  go() {
    const p = this.plan(); if (!p || this.cast) return;
    this.wait = 0;
    if (p.have < p.cost) { events.emit('sys', { text: `축지 짚신이 ${p.cost}켤레 있어야 합니다(지금 ${p.have}켤레). 잡화상에서 사거나, 출석과 오늘의 일로 얻거나, 볏짚으로 삼을 수 있습니다.`, kind: 'warn' }); return; }
    const pl = this.g.player, e = pl.ent; if (!e || state.me.dead) return;
    this.cast = { t: 0, x: p.x, z: p.z, r: p.r, over: p.over, sent: false };
    const goal = p.over ? p.over.goal : this.g.nav.goal;
    this.g.sfx.play('chuk'); this.g.cam.punch(7);
    this.g.fx.dust(e.x, this.g.ents.floorOf(e), e.z, { n: 9, ring: 0.6, speed: 2.4, size: 0.6 });
    this.veil = this._veil(goal);
    this.g.nav._emit();
  }
  // 병풍처럼 접히는 화면
  _veil(goal) {
    const el = document.createElement('div'); el.className = 'chuk'; el.style.setProperty('--sec', BEND + 's');
    el.innerHTML = Array.from({ length: 10 }, (_, i) => `<i style="--n:${i};--d:${(Math.abs(i - 4.5) - 0.5) * -0.028 + 0.112}s"></i>`).join('') + '<b></b>';
    el.lastChild.textContent = goal.area && goal.area !== goal.label ? `${goal.area} · ${goal.label}` : goal.label;
    document.body.appendChild(el); return el;
  }
  _open(quick) {
    const el = this.veil; if (!el) return; this.veil = null;
    if (quick) el.classList.add('quick');
    el.classList.add('out'); setTimeout(() => el.remove(), 700);
  }
  // 그만두었다(막대를 밀었거나, 맞았거나, 길 안내가 끝났다). 이미 신고 나섰으면 닿을 때까지 둔다
  _drop() {
    this.wait = 0; this.far = null; this.spot = null;
    if (this.cast && !this.cast.sent) { this.cast = null; this._open(true); }
  }

  update(dt) {
    const N = this.g.nav, c = this.cast;
    this.rest = Math.max(0, this.rest - dt);
    if (c) {
      c.t += dt;
      if (!c.sent && c.t >= BEND + 0.12) { c.sent = true; net.send({ t: 'chuk', x: c.x, z: c.z, r: c.r }); this.late = setTimeout(() => this._fail(), 3500); }
      return;
    }
    if (!N.goal) return;
    if (N.search) { if (this.far && !this.far.path) this.far = null; return; }        // 길 찾기는 한 번에 하나만 한다
    const o = N.over;
    if (o && N.path && N.goal.type === 'ferry' && this.far?.goal !== o.goal) {
      const at = o.goal.x !== undefined && landingOf(landNo(o.goal.z)); if (!at) return;
      this.far = { goal: o.goal, path: null, search: new PathSearch(at[0], at[1], o.goal, { level: state.me.lv }) };
    }
    const F = this.far; if (F?.search) { F.search.step(4); if (F.search.done) { F.path = F.search.path; F.search = null; N._emit(); } return; }
    const p = this.plan(); if (!p) return;
    if (this.seen !== this.spot) {      // 새 길이다
      this.seen = this.spot; this.wait = state.settings.chukAuto && !this.rest ? CHUK.auto : 0; N._emit();
      if (p.have >= p.cost && !load(TOLD)) { store(TOLD, 1); events.emit('sys', { text: '「축지」를 누르면 축지 짚신을 신고 목적지 앞까지 단숨에 갑니다. 멀수록 여러 켤레가 닳습니다.', kind: 'info' }); }
    }
    if (this.wait > 0 && p.have >= p.cost) { this.wait -= dt; if (this.wait <= 0) this.go(); }
  }

  on(m) {
    if (m.s === 'ok') {
      clearTimeout(this.late);
      const c = this.cast, e = this.g.player.ent; this.cast = null; this.rest = 1.5;
      if (e) { this.g.cam.yaw = e.r; this.g.cam.fv = 0; }
      if (c?.over) { this.g.nav.stop(); this.g.nav.go(c.over.goal, c.over.doneFn); }        // 바다를 건너왔으니 뱃사공 대신 가려던 곳으로
      setTimeout(() => {
        this._open(); this.g.sfx.play('chukIn');
        if (e) { this.g.fx.dust(e.x, this.g.ents.floorOf(e), e.z, { n: 10, ring: 0.7, speed: 2.8, size: 0.6 }); this.g.cam.punch(-4); }
        this.g.hud.feed(`${josa(ITEMS[CHUK.item].name, '이')} ${m.n}켤레 닳았습니다`);
      }, HOLD * 1000);
      return;
    }
    if (m.s === 'no') { this._fail(); return; }
    const y = Math.max(groundAt(m.x, m.z), 0);
    this.g.fx.poof(m.x, y + 0.9, m.z, { color: '#cdeee6', size: 1.1 }); this.g.fx.ring(m.x, m.z, { rad: 2.4, color: '#bfeee2', y: y + 0.06 });
  }
  _fail() { clearTimeout(this.late); this.cast = null; this.rest = 8; this.seen = this.spot; this.wait = 0; this._open(true); this.g.nav._emit(); }
}
