// 지도·설정·다른 플레이어 패널
import { state, saveSettings } from '../state.js';
import { net } from '../net.js';
import { TOWNS, ZONES, NPCS, LAKE, areaAt } from '@shared/world.js';
import { CLASSES } from '@shared/classes.js';
import { DUEL } from '@shared/constants.js';
import { h, confirmDialog } from './dom.js';
import { getMapCanvas, worldToMap } from './mapimage.js';
import { CLASS_GLYPH } from './p_bag.js';

// ------------------------------------------------------------ 지도
export function mapPanel(ctx) {
  let focus = null;
  let arrow = null, hereEl = null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  canvas.className = 'map-canvas';
  let painted = false;

  const place = (el, x, z) => { const [px, py] = worldToMap(x, z, 100); el.style.left = px + '%'; el.style.top = py + '%'; return el; };
  const levelClass = (lv) => {
    const my = state.me?.lv || 1;
    if (lv[0] > my + 2) return 'hard';
    if (lv[1] < my - 3) return 'easy';
    return 'fit';
  };
  function updateArrow() {
    const p = ctx.game?.getPlayerPos?.() || state.me;
    if (!p || !arrow) return;
    place(arrow, p.x, p.z);
    arrow.style.transform = `translate(-50%, -50%) rotate(${Math.PI - (p.r || 0)}rad)`;
    if (hereEl) hereEl.textContent = areaAt(p.x, p.z).name;
  }

  return {
    title: '지도', seal: '圖', tickMs: 200,
    tick: updateArrow,
    render() {
      if (!painted) { canvas.getContext('2d').drawImage(getMapCanvas(), 0, 0, 512, 512); painted = true; }
      const pick = (id) => () => { focus = focus === id ? null : id; ctx.refresh(); };
      const marks = [];
      for (const n of NPCS) marks.push(place(h('i', { class: 'map-npc' }), n.x, n.z));
      for (const z of ZONES) {
        marks.push(place(h('button', { class: `map-zone ${levelClass(z.lv)}` + (focus === z.id ? ' focus' : ''), onclick: pick(z.id) },
          z.name, h('small', null, `Lv.${z.lv[0]}~${z.lv[1]}`)), z.x, z.z));
      }
      marks.push(place(h('span', { class: 'map-water' }, LAKE.name), LAKE.x, LAKE.z));
      for (const t of TOWNS) {
        marks.push(place(h('button', { class: 'map-town' + (t.x > 200 ? ' flip' : '') + (focus === t.id ? ' focus' : ''), onclick: pick(t.id) }, h('i'), t.name), t.x, t.z));
      }
      arrow = h('div', { class: 'map-me' });
      hereEl = h('b');
      const map = h('div', { class: 'map-box' }, h('div', { class: 'map-inner' }, canvas, marks, arrow));

      const legend = h('div', { class: 'map-legend scroll', 'data-scroll': 'ml' },
        h('div', { class: 'map-here' }, h('span', null, '지금 있는 곳'), hereEl),
        h('h4', null, '마을'),
        TOWNS.map((t) => h('button', { class: 'map-row town' + (focus === t.id ? ' focus' : ''), onclick: pick(t.id) },
          h('b', null, t.name), h('small', null, t.desc),
          focus === t.id ? h('span', { class: 'map-npcs' }, NPCS.filter((n) => n.town === t.id).map((n) => h('em', null, `${n.title} ${n.name}`))) : null)),
        h('h4', null, '사냥터'),
        ZONES.map((z) => h('button', { class: 'map-row' + (focus === z.id ? ' focus' : ''), onclick: pick(z.id) },
          h('b', null, z.name), h('span', { class: 'chip ' + levelClass(z.lv) }, `Lv.${z.lv[0]}~${z.lv[1]}`))),
        h('p', { class: 'map-tip' }, '초록은 알맞은 곳, 붉은색은 아직 위험한 곳입니다.'));
      return h('div', { class: 'map' }, map, legend);
    },
    afterRender: updateArrow,
  };
}

// ------------------------------------------------------------ 설정
const QUALITY = [['auto', '자동'], ['low', '낮음'], ['mid', '중간'], ['high', '높음']];
const SENS = [[0.6, '느림'], [0.8, '조금 느림'], [1, '보통'], [1.3, '조금 빠름'], [1.6, '빠름']];

function isFullscreen() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
function toggleFullscreen() {
  const el = document.documentElement;
  try {
    if (isFullscreen()) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
    else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el)?.catch?.(() => {});
  } catch { /* 지원하지 않는 기기 */ }
}
export const canFullscreen = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);

export function settingsPanel(ctx) {
  const onFs = () => ctx.refresh();
  document.addEventListener('fullscreenchange', onFs);
  document.addEventListener('webkitfullscreenchange', onFs);
  return {
    title: '설정', seal: '設',
    destroy() {
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('webkitfullscreenchange', onFs);
    },
    render() {
      const s = state.settings;
      const seg = (items, cur, onPick) => h('div', { class: 'seg' }, items.map(([v, label]) =>
        h('button', { class: v === cur ? 'on' : '', onclick: () => onPick(v) }, label)));
      const toggle = (on, onPick) => h('button', { class: 'toggle' + (on ? ' on' : ''), role: 'switch', 'aria-checked': on ? 'true' : 'false', onclick: () => onPick(!on) }, h('i'));
      const row = (label, hint, control) => h('div', { class: 'set-row' },
        h('div', { class: 'set-label' }, h('b', null, label), hint ? h('small', null, hint) : null), control);
      const nearest = SENS.reduce((a, b) => (Math.abs(b[0] - s.camSens) < Math.abs(a[0] - s.camSens) ? b : a))[0];

      return h('div', { class: 'set scroll', 'data-scroll': 'set' },
        h('h4', null, '화면'),
        row('그래픽 품질', '기기가 뜨거워지거나 끊기면 낮춰 보세요.', seg(QUALITY, s.quality, (q) => { saveSettings({ quality: q }); ctx.game?.setQuality?.(q); })),
        row('그림자', null, toggle(s.shadows, (v) => { saveSettings({ shadows: v }); ctx.game?.setQuality?.(state.settings.quality); })),   // 품질을 다시 적용하면 그림자 설정도 함께 반영된다
        row('이름표 표시', '다른 사람과 몬스터의 이름을 머리 위에 보여 줍니다.', toggle(s.showNames, (v) => saveSettings({ showNames: v }))),
        canFullscreen() ? row('전체 화면', null, toggle(isFullscreen(), toggleFullscreen)) : null,
        h('h4', null, '조작'),
        row('카메라 감도', '화면을 끌어 시점을 돌리는 빠르기', seg(SENS, nearest, (v) => saveSettings({ camSens: v }))),
        row('자동 물약', '체력이 낮아지면 가방의 약초탕을 알아서 마십니다.', toggle(s.autoPotion, (v) => saveSettings({ autoPotion: v }))),
        row('효과음', null, toggle(s.sfx, (v) => saveSettings({ sfx: v }))),
        row('배경 음악', null, toggle(s.bgm !== false, (v) => saveSettings({ bgm: v }))),
        h('h4', null, '계정'),
        row(state.me ? `${state.me.name} (Lv.${state.me.lv} ${CLASSES[state.me.classId].name})` : '접속 중', `응답 속도 ${state.ping || 0}ms`,
          h('button', {
            class: 'btn small', onclick: async () => {
              if (await confirmDialog({ title: '로그아웃', text: '캐릭터를 저장하고 처음 화면으로 돌아갑니다.', ok: '로그아웃' })) { ctx.close(); ctx.game?.logout?.(); }
            },
          }, '로그아웃')));
    },
  };
}

// ------------------------------------------------------------ 다른 플레이어
export function playerPanel(ctx, target) {
  if (!target) return null;
  const cls = CLASSES[target.classId] || { name: '', color: '#888', role: '' };
  return {
    title: '만난 사람', seal: '客', small: true,
    render() {
      return h('div', { class: 'ply' },
        h('div', { class: 'ch-id' },
          h('div', { class: 'ch-badge', style: { '--cc': cls.color } }, CLASS_GLYPH[target.classId] || '人'),
          h('div', { class: 'ch-idtext' }, h('b', null, target.name), h('small', null, `Lv.${target.lv} ${cls.name}`))),
        h('p', { class: 'muted' }, `결투는 서로 동의해야 시작됩니다. 결투 중에는 죽지 않고, 체력이 1이 되면 승부가 납니다. ${DUEL.leash}m 넘게 멀어지면 끝납니다.`),
        h('div', { class: 'id-acts' },
          h('button', { class: 'btn', onclick: ctx.close }, '닫기'),
          h('button', {
            class: 'btn primary', disabled: !!state.duel, onclick: () => { net.send({ t: 'duelReq', id: target.id }); ctx.close(); },
          }, '결투 신청')));
    },
  };
}
