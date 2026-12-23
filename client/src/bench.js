// 성능 재기: 지금 선 자리에서 품질을 바꿔 가며 화면을 돌려 보고, 이 기기에 맞는 설정을 찾는다.
// 결과는 사람이 '보내기'를 눌렀을 때만 서버 기록으로 간다(이름과 계정은 담지 않는다).
import { state, saveSettings } from './state.js';
import { h } from './ui/dom.js';

const NAMES = { low: '낮음', mid: '중간', high: '높음' };
// [품질, 해상도 배율, 그림자, 앞의 준비 시간, 재는 시간]. 뒤의 둘은 무엇이 발목을 잡는지 가리는 데 쓴다
export const STAGES = [['low', 1, true, 2.2, 5], ['mid', 1, true, 2.6, 5.5], ['high', 1, true, 2.6, 5.5], ['mid', 0.72, true, 1.6, 3.5], ['mid', 1, false, 2, 3.5]];
const TOTAL = STAGES.reduce((a, s) => a + s[3] + s[4], 0);

const at = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] || 0;
const r1 = (v) => Math.round(v * 10) / 10;
// 프레임 간격(ms)들 → 평균 프레임, 느린 순간(가장 느린 5%)의 프레임, 40ms 넘게 멈칫한 횟수(1분당)
export function digest(gaps, cpu = [], gpu = []) {
  if (!gaps.length) return { fps: 0, low: 0, hitch: 0, cpu: 0, gpu: 0 };
  const sum = gaps.reduce((a, b) => a + b, 0), g = [...gaps].sort((a, b) => a - b), c = [...cpu].sort((a, b) => a - b), u = [...gpu].sort((a, b) => a - b);
  return { fps: r1(1000 * gaps.length / sum), low: r1(1000 / Math.max(1, at(g, 0.95))), hitch: Math.round(gaps.filter((v) => v > 40).length * 60000 / sum), cpu: r1(at(c, 0.5)), gpu: r1(at(u, 0.5)) };
}
// 고르기: 느린 순간까지 매끈한 가장 높은 품질. 없으면 30 은 지키는 것, 그것도 없으면 낮음
export function choose(list) {
  const main = list.slice(0, 3), smooth = main.filter((s) => s.fps >= 52 && s.low >= 38), fair = main.filter((s) => s.fps >= 34 && s.low >= 24);
  return (smooth.at(-1) || fair.at(-1) || { q: 'low' }).q;
}
// 무엇이 느리게 하나: 해상도를 낮춰 크게 빨라지면 그리는 칸 수, 그림자를 꺼서 빨라지면 그림자, 둘 다 아니면 계산
export function blame(list) {
  const [, mid, , small, flat] = list;
  if (!mid || !small || !flat || mid.fps >= 55) return '';
  if (small.fps > mid.fps * 1.2) return '화면이 촘촘해서 그래픽 칩이 바쁩니다';
  if (flat.fps > mid.fps * 1.15) return '그림자를 그리는 데 시간이 많이 듭니다';
  return '움직임을 계산하는 데 시간이 많이 듭니다';
}

export class Bench {
  constructor(game) { this.game = game; this.on = false; }

  start() {
    const g = this.game, me = g.ents.me;
    if (this.on || g.mode !== 'play' || !me || state.me.dead) return false;
    this.on = true; this.i = -1; this.done = []; this.t = 0; this.past = 0; this.prev = 0;
    this.was = { yaw: g.cam.yaw, pitch: g.cam.pitch };
    g.player.halt(); g.nav.stop(); if (state.auto) g.player.setAuto(false);
    const gl = g.world.renderer.getContext();
    this.gl = gl; this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.waits = [];
    this.el = h('div', { id: 'bench' }, h('b', null, '성능을 재는 중'), h('span', { class: 'bn-what' }), h('div', { class: 'bn-bar' }, h('i')), h('button', { class: 'btn small', onclick: () => this.stop('') }, '그만두기'));
    document.body.append(this.el);
    this.hide = () => { if (document.hidden) this.stop('화면을 벗어나서 재기를 멈췄습니다.'); };
    document.addEventListener('visibilitychange', this.hide);
    this._next();
    return true;
  }
  _next() {
    if (this.i >= 0) this.done.push(this._pack());
    const s = STAGES[++this.i];
    if (!s) return this._finish();
    this.st = s; this.t = 0; this.gaps = []; this.cpu = []; this.gpu = [];
    this.game.force(s[0], s[1], s[2]);
    this.el.querySelector('.bn-what').textContent = s[1] < 1 ? '해상도를 낮춰 보는 중' : !s[2] ? '그림자를 꺼 보는 중' : `그래픽 '${NAMES[s[0]]}'`;
  }
  _pack() {
    const w = this.game.world, i = this.info || {}, d = digest(this.gaps, this.cpu, this.gpu);
    return { q: this.st[0], k: this.st[1], sh: this.st[2] ? 1 : 0, ...d, calls: i.calls || 0, tris: i.tris || 0, w: w.canvas.width, h: w.canvas.height };
  }
  // 그리기의 앞뒤에서 부른다
  before() {
    const { gl, ext } = this;
    this.query = null;
    if (ext && this.waits.length < 6) { this.query = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, this.query); }
    const info = this.game.world.renderer.info; info.autoReset = false; info.reset();
  }
  after(now, cpuMs) {
    const { gl, ext } = this, g = this.game, info = g.world.renderer.info;
    if (this.query) { gl.endQuery(ext.TIME_ELAPSED_EXT); this.waits.push(this.query); }
    this.info = { calls: info.render.calls, tris: info.render.triangles }; info.autoReset = true;
    const live = this.t > this.st[3];
    while (this.waits.length && gl.getQueryParameter(this.waits[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = this.waits.shift(), ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
      if (live && !gl.getParameter(ext.GPU_DISJOINT_EXT) && ms > 0 && ms < 500) this.gpu.push(ms);
      gl.deleteQuery(q);
    }
    if (!this.on) return;
    if (g.mode !== 'play' || state.me?.dead) { this.stop(g.mode === 'play' ? '쓰러져서 재기를 멈췄습니다.' : '연결이 끊겨 재기를 멈췄습니다.'); return; }
    const gap = this.prev ? now - this.prev : 16; this.prev = now;
    this.t += Math.min(gap, 1000) / 1000;
    if (live) { this.gaps.push(gap); this.cpu.push(cpuMs); }
    g.cam.yaw += Math.min(gap, 50) * 0.00045;       // 천천히 한 바퀴 둘러본다
    this.el.querySelector('.bn-bar i').style.width = Math.min(100, (this.past + Math.min(this.t, this.st[3] + this.st[4])) / TOTAL * 100).toFixed(1) + '%';
    if (this.t >= this.st[3] + this.st[4]) { this.past += this.st[3] + this.st[4]; this._next(); }
  }
  _clean() {
    const g = this.game;
    this.on = false; this.el.remove(); document.removeEventListener('visibilitychange', this.hide);
    for (const q of this.waits) this.gl.deleteQuery(q);
    this.waits = [];
    if (g.cam && this.was) { g.cam.yaw = this.was.yaw; g.cam.pitch = this.was.pitch; }
    g.applyQuality(state.settings.quality);
  }
  stop(why) { if (!this.on) return; this._clean(); if (why) this.game.hud.toast(why, 'bad'); }
  _finish() { const list = this.done; this._clean(); showResult(this.game, list); }
}

export function reportOf(game, list) {
  const gl = game.world.renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
  return { gpu: String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).slice(0, 100), dpr: window.devicePixelRatio || 1, sw: window.innerWidth, sh: window.innerHeight, cores: navigator.hardwareConcurrency || 0, mem: navigator.deviceMemory || 0, area: state.area?.id || '', sky: state.weather?.k || '', ver: __APP_VERSION__, list };
}
const asText = (r) => [`호랑이언덕 성능 (판 ${r.ver})`, `${r.gpu} · 화면 ${r.sw}×${r.sh} ×${r.dpr} · 코어 ${r.cores} · 자리 ${r.area}`, ...r.list.map((s) => `${NAMES[s.q]}${s.k < 1 ? ' (해상도 낮춤)' : s.sh ? '' : ' (그림자 끔)'}: 평균 ${s.fps} / 느린 순간 ${s.low} / 멈칫 ${s.hitch} / 계산 ${s.cpu}ms / 그리기 ${s.gpu || '-'}ms / ${s.calls}번 ${Math.round(s.tris / 1000)}천 면 / ${s.w}×${s.h}`)].join('\n');

function showResult(game, list) {
  const best = choose(list), why = blame(list), rep = reportOf(game, list);
  const close = () => wrap.remove(), foot = h('p', { class: 'bn-foot' }, '보내는 것: 그래픽 칩 이름, 화면 크기, 위의 잰 값. 이름과 계정은 보내지 않습니다.');
  const word = (s) => (s.fps >= 52 && s.low >= 38 ? ['매끈함', 'good'] : s.fps >= 34 && s.low >= 24 ? ['쓸 만함', 'fair'] : ['끊김', 'bad']);
  const send = h('button', { class: 'btn', onclick: async () => {
    send.disabled = true; send.textContent = '보내는 중…';
    const ok = await fetch('/api/perf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rep) }).then((r) => r.ok).catch(() => false);
    send.textContent = ok ? '보냈습니다' : '다시 보내기'; send.disabled = ok;
    if (!ok) foot.textContent = '보내지 못했습니다. 잠시 뒤 다시 눌러 주세요.';
  } }, '결과 보내기');
  const copy = h('button', { class: 'btn', onclick: () => { navigator.clipboard?.writeText(asText(rep)).then(() => { copy.textContent = '복사했습니다'; }, () => { foot.textContent = '이 브라우저에서는 복사할 수 없습니다.'; }); } }, '복사');
  const wrap = h('div', { class: 'dlg-wrap', id: 'benchres' }, h('div', { class: 'dlg bn-res' },
    h('h3', null, '성능 재기 결과'),
    h('div', { class: 'bn-list' }, list.slice(0, 3).map((s) => { const [w, c] = word(s); return h('div', { class: 'bn-row' + (s.q === best ? ' on' : '') },
      h('b', null, NAMES[s.q], s.q === best ? h('em', null, '추천') : null),
      h('span', null, h('strong', null, Math.round(s.fps)), h('small', null, '평균 프레임')),
      h('span', null, h('strong', null, Math.round(s.low)), h('small', null, '느린 순간')),
      h('i', { class: c }, w)); })),
    h('p', null, why ? why + '. ' : '', best === state.settings.quality ? '지금 고른 품질이 이 기기에 잘 맞습니다.' : `이 기기에는 '${NAMES[best]}'이 잘 맞습니다.`),
    foot,
    h('div', { class: 'dlg-btns' }, h('button', { class: 'btn', onclick: close }, '닫기'), copy, send,
      h('button', { class: 'btn primary', onclick: () => { saveSettings({ quality: best }); game.setQuality(best); close(); game.hud.toast(`그래픽을 '${NAMES[best]}'으로 맞췄습니다.`, 'good'); } }, '추천대로 맞추기'))));
  document.body.append(wrap);
}
