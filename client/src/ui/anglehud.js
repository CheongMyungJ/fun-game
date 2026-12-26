// 낚시 화면: 입질에 채고, 줄이 끊어지지 않게 당겼다 늦췄다 하며 끌어온다. 채집 박자 화면도 여기 있다
import { ITEMS } from '@shared/items.js';
import { PULL, RANK_NAME, pulling } from '@shared/fishing.js';
import { BEAT } from '@shared/gathering.js';
import { events, load, store } from '../state.js';
import { uiIcon, itemIcon } from './icons.js';

const SIZE_HINT = ['가벼운 손맛', '묵직하다!', '엄청난 놈이다!'];
const hold = (b, down, up) => {
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch { /* 일부 브라우저 미지원 */ } b.classList.add('down'); down(); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { b.classList.remove('down'); up?.(); });
};

export class AngleHud {
  constructor(host, angler) {
    this.a = angler; this.host = host;
    const el = this.el = document.createElement('div');
    el.className = 'hud-tame hud-angle hidden';
    el.innerHTML = `
      <div class="tm-box ag-box">
        <div class="tm-top"><b></b><small></small><span></span></div>
        <div class="ag-way"><i class="ag-fish">${uiIcon('fish')}</i></div>
        <div class="tm-bar ag-ten"><i class="ag-fill"></i><i class="ag-red"></i></div>
        <p class="ag-tip"></p>
      </div>
      <div class="ag-turn l"><b></b></div><div class="ag-turn r"><b></b></div>
      <button class="tm-pull ag-pull">${uiIcon('hook')}<b></b></button>
      <button class="tm-quit ag-quit">줄 놓기</button>`;
    host.appendChild(el);
    this.show = document.createElement('div');
    this.show.className = 'hud-catch hidden';
    host.appendChild(this.show);
    const q = (s) => el.querySelector(s);
    this.box = q('.ag-box'); this.name = q('.tm-top b'); this.sub = q('.tm-top small'); this.dist = q('.tm-top span'); this.way = q('.ag-fish'); this.fill = q('.ag-fill'); this.ten = q('.ag-ten');
    this.tip = q('.ag-tip'); this.btn = q('.ag-pull'); this.btnText = q('.ag-pull b'); this.turns = { l: q('.ag-turn.l'), r: q('.ag-turn.r') };
    hold(this.btn, () => this.a.press(true), () => this.a.press(false));
    hold(q('.ag-quit'), () => this.a.quit());
  }
  // 입질: 큰 단추만 먼저 띄운다. 누른 채로 있으면 그대로 줄다리기로 이어진다
  bite() { this.el.classList.remove('hidden'); this.el.classList.add('biting'); this.box.classList.add('hidden'); this.host.classList.add('taming'); this.btnText.textContent = '채기!'; this._turn(0); }
  open(h) {
    this.el.classList.remove('hidden', 'biting'); this.box.classList.remove('hidden'); this.host.classList.add('taming');
    this.btnText.textContent = '당기기'; this.name.textContent = SIZE_HINT[h.sz]; this.sub.textContent = '';
    this._tip = ''; this._d = -1;
  }
  close() { this.el.classList.add('hidden'); this.el.classList.remove('biting'); this.host.classList.remove('taming'); this.btn.classList.remove('down'); this._turn(0); }
  _turn(dir, done) {
    const k = dir + (done ? 'o' : '');
    if (k === this._t) return;
    this._t = k;
    for (const [n, d] of [['l', -1], ['r', 1]]) { this.turns[n].classList.toggle('on', dir === d); this.turns[n].classList.toggle('ok', dir === d && !!done); }
  }
  update(f) {
    const run = pulling(f), hint = f.run && !run;
    this.fill.style.width = Math.min(1, f.ten) * 100 + '%';
    this.ten.classList.toggle('hot', f.ten >= PULL.hot); this.ten.classList.toggle('mid', f.ten >= 0.68 && f.ten < PULL.hot); this.ten.classList.toggle('slack', f.ten < 0.14 && f.slack > 0.3);
    this.way.style.left = 4 + 92 * Math.min(1, f.d / (f.D + 6)) + '%'; this.way.classList.toggle('run', run);
    const d = Math.ceil(f.d * 2) / 2;
    if (d !== this._d) { this._d = d; this.dist.textContent = d.toFixed(1) + 'm'; }
    this._turn(f.run ? -f.dir : 0, f.run && f.tilt === -f.dir);
    const tip = f.ten >= PULL.hot ? '줄이 끊어지려 합니다! 손을 떼세요' : f.slack > 0.4 ? '줄이 느슨합니다! 당기세요' : run ? (f.tilt === -f.dir ? '잘 버티고 있습니다!' : '달아나는 반대쪽으로 낚싯대를 기울이세요') : hint ? '몸부림칠 낌새…' : '누르고 있으면 끌려옵니다';
    if (tip !== this._tip) { this._tip = tip; this.tip.textContent = tip; this.tip.classList.toggle('bad', f.ten >= PULL.hot || f.slack > 0.4); }
  }
  // 낚은 물고기 소개
  card(m) {
    const def = ITEMS[m.item], el = this.show, tag = m.tag || (m.rank === 2 ? RANK_NAME[2] : m.first ? '도감에 새로 올렸습니다' : m.rec ? '새 기록!' : m.big ? '월척!' : m.rank ? RANK_NAME[1] : '');
    clearTimeout(this._showT);
    el.className = `hud-catch r${m.rank}${m.big ? ' big' : ''}`;
    el.innerHTML = `<i>${itemIcon(m.item)}</i><div><small></small><b></b><em></em></div>`;
    el.querySelector('small').textContent = tag; el.querySelector('b').textContent = def.name + (m.n > 1 ? ` ×${m.n}` : '');
    el.querySelector('em').textContent = `${m.cm.toFixed(1)}cm` + (m.big && tag !== '월척!' ? ' · 월척!' : '');
    void el.offsetWidth; el.classList.add('in');
    this._showT = setTimeout(() => el.classList.add('hidden'), m.rank === 2 ? 4200 : tag ? 3000 : 2000);
  }
}

// ---------------------------------------------------------------- 채집 박자: 줄어드는 고리가 테에 닿을 때 두드린다
const VERB = { herb: '뽑기', ore: '깨기', wood: '찍기' }, ICON = { herb: 'herb', ore: 'pick', wood: 'axe' }, LEAD = 900;
export class BeatHud {
  constructor(host, onHit) {
    this.host = host;
    const el = this.el = document.createElement('div');
    el.className = 'hud-tame hud-beat hidden';
    el.innerHTML = '<div class="bt-word"></div><button class="tm-pull bt-btn"><i class="bt-ring"></i><i class="bt-edge"></i><span></span><b></b></button><div class="bt-dots"></div>';
    host.appendChild(el);
    this.btn = el.querySelector('.bt-btn'); this.ring = el.querySelector('.bt-ring'); this.word = el.querySelector('.bt-word'); this.dots = el.querySelector('.bt-dots');
    hold(this.btn, onHit);
  }
  open(kind, beats) {
    this.beats = beats; this.res = [];
    this.btn.querySelector('span').innerHTML = uiIcon(ICON[kind]); this.btn.querySelector('b').textContent = VERB[kind];
    this.word.textContent = ''; this._dots();
    this.el.classList.remove('hidden'); this.host.classList.add('beating');
    if (!load('th_beat')) { store('th_beat', '1'); events.emit('sys', { text: '줄어드는 고리가 단추 테두리에 닿을 때 누르세요. 모두 맞추면 덤이 나옵니다. (누르지 않아도 캡니다)', kind: 'info' }); }
  }
  close() { if (!this.beats) return; this.beats = null; this.el.classList.add('hidden'); this.host.classList.remove('beating'); }
  _dots() { this.dots.innerHTML = this.beats.map((_, i) => `<i class="${['miss', 'ok', 'fine'][this.res[i]] || ''}"></i>`).join(''); }
  // v: 2 딱 맞음, 1 맞음, 0 놓침
  mark(i, v, quiet) {
    for (let k = 0; k < i; k++) this.res[k] ??= 0;
    this.res[i] = v; this._dots();
    if (quiet) return;
    this.word.textContent = ['어긋남', '좋다', '딱!'][v]; this.word.className = 'bt-word'; void this.word.offsetWidth; this.word.className = 'bt-word in v' + v;
    this.btn.classList.remove('h0', 'h1', 'h2'); void this.btn.offsetWidth; this.btn.classList.add('h' + v);
  }
  // ms: 캐기 시작한 뒤 흐른 때, i: 이번에 두드릴 박자
  update(ms, i) {
    if (!this.beats) return;
    const at = this.beats[i];
    if (at == null) { this.ring.style.opacity = 0; return; }
    const left = at - ms, k = Math.max(0, left / LEAD);
    this.ring.style.opacity = left > LEAD ? 0 : Math.min(1, (LEAD - left) / 180);
    this.ring.style.transform = `scale(${1 + k * 1.25 - (left < 0 ? Math.min(0.2, -left / 1200) : 0)})`;
    this.btn.classList.toggle('now', Math.abs(left) < BEAT.good);
  }
}
