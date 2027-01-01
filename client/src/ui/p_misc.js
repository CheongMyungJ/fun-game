// 지도·설정 패널
import { myPower, recChip } from '../power.js';
import { FEST, FESTS, festDay } from '@shared/festival.js';
import { VAN, DEPOTS, STOPS } from '@shared/caravan.js';
import { state, saveSettings, serverNow, setToken } from '../state.js';
import { api } from '../api.js';
import { TOWNS, REED_CAMP, ZONES, NPCS, LAKE, SPAWNS, LANDS, landAt, NORTH, DUSK, MIRI, NIGHT, MILL, FERRY, ferryTo, ICE, ALTAR, NPC_BY_ID, areaAt, npcHere } from '@shared/world.js';
import { DUNGEONS } from '@shared/dungeons.js';
import { FIELD_EVENTS } from '@shared/fieldevents.js';
import { MONSTERS } from '@shared/monsters.js';
import { QUEST_BY_ID } from '@shared/quests.js';
import { CLASSES } from '@shared/classes.js';
import { h, fmt, confirmDialog } from './dom.js';
import { mark } from './marks.js';
import { uiIcon } from './icons.js';
import { josa } from '@shared/josa.js';
import { HERDS } from '@shared/horses.js';
import { JINE, JINE_NAME, JINE_PLACE, jineTime } from '@shared/jine.js';
import { SPOTS, msToDusk } from '@shared/nightmarket.js';
import { SIGHTS, PLAY, sightsOf, landFound, playedToday, SIGHT_LANDS } from '@shared/sights.js';
import { questGoal } from '../nav.js';
import { buzz } from '../impact.js';
import { changePassword, reissueRecovery, deleteAccount, legalLinks } from './account.js';
import { VERSION, canInstall, install, isStandalone, isIos } from '../version.js';
import { getMapCanvas, worldToMap, mapToWorld } from './mapimage.js';
import { fitMap } from './mapfit.js';
// 지도 이름표가 서로 덮지 않게 비켜 놓는 만큼
const NUDGE = { dune: [-46, -18], salt: [10, -58] };

const LAND_LV = [0, NORTH.lv, DUSK.lv, MIRI.lv];

// ------------------------------------------------------------ 지도
export function mapPanel(ctx, arg) {
  let tab = arg?.tab === 'sight' ? 'sight' : 'land';      // 땅 안내 | 볼거리 수첩
  let focus = null;
  let arrow = null, hereEl = null, route = null, mates = null;
  const bossRows = [];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  canvas.className = 'map-canvas';
  let painted = null, land = landAt(ctx.game?.getPlayerPos?.()?.z ?? state.me?.z ?? 0);
  const here = (o) => landAt(o.z) === land;

  const place = (el, x, z) => { const [px, py] = worldToMap(x, z, 100, land); el.style.left = px + '%'; el.style.top = py + '%'; return el; };
  const lvText = ([a, b]) => (a === b ? `Lv.${a}` : `Lv.${a}~${b}`);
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
    arrow.style.display = landAt(p.z) === land ? '' : 'none';
    arrow.style.transform = `translate(-50%, -50%) rotate(${Math.PI - (p.r || 0)}rad)`;
    if (hereEl) hereEl.textContent = areaAt(p.x, p.z, ctx.game?.app?.spring).name;
    // 가는 길, 파티원
    const nav = ctx.game?.nav;
    const pts = nav?.goal && nav.path && landAt(p.z) === land ? [[p.x, p.z], ...nav.path.slice(nav.i)] : [];
    route.setAttribute('points', pts.map(([x, z]) => worldToMap(x, z, 100, land).map((v) => v.toFixed(2)).join(',')).join(' '));
    mates.replaceChildren(...(state.party?.m || []).filter((m) => m.on && m.id !== state.me?.id && here(m)).map((m) => place(h('span', { class: 'map-mate' }, m.n), m.x, m.z)));
    // 우두머리가 다시 나타나는 때
    for (const [id, el] of bossRows) {
      const b = state.bosses[id], left = b && !b.up ? Math.max(0, Math.ceil((b.at - serverNow()) / 1000)) : 0;
      el.textContent = !b ? '' : b.up || !left ? '지금 나타나 있음' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} 뒤`;
      el.className = 'chip ' + (b?.up ? 'ok' : '');
    }
  }
  // 지도의 빈 곳을 누르면 그리로 걸어간다
  function tapMap(e) {
    const r = canvas.getBoundingClientRect();
    const [x, z] = mapToWorld((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, land);
    ctx.game?.nav?.toPoint(x, z, areaAt(x, z).name);
  }
  const goBtn = (x, z, label) => h('span', { class: 'btn small gold map-go', role: 'button', onclick: (e) => { e.stopPropagation(); ctx.game?.nav?.toPoint(x, z, label); } }, '이동');

  return {
    title: '지도', tickMs: 200,
    tick: updateArrow,
    render() {
      if (painted !== land) { canvas.getContext('2d').drawImage(getMapCanvas(land), 0, 0, 512, 512); painted = land; }
      const pick = (id) => () => { focus = focus === id ? null : id; ctx.refresh(); };
      const marks = [], ln = LANDS.indexOf(land), got = state.sg?.s || [], mine = sightsOf(ln), sight = tab === 'sight', day = serverNow();
      for (const n of NPCS.filter((n) => here(n) && npcHere(n, state.quests.done || []))) marks.push(place(h('i', { class: 'map-npc' }), n.x, n.z));
      if (sight) for (const s of mine) { const on = got.includes(s.id), todo = on && s.act && !playedToday(state.sg, s.act, day); marks.push(place(h('button', { class: 'map-sight' + (on ? ' on' : '') + (todo ? ' todo' : '') + (focus === s.id ? ' focus' : ''), title: on ? s.name : '아직 모르는 곳', onclick: pick(s.id), html: on ? uiIcon(s.act ? PLAY[s.act].icon : 'eye') : '?' }), s.x, s.z)); }
      else for (const z of ZONES.filter(here)) {
        marks.push(place(h('button', { class: `map-zone ${z.calm ? 'rest' : levelClass(z.lv)}` + (focus === z.id ? ' focus' : ''), onclick: pick(z.id) },
          z.name, z.calm ? null : h('small', null, lvText(z.lv))), Math.min(land.x + land.size * 0.41, Math.max(land.x - land.size * 0.375, z.x + (NUDGE[z.id]?.[0] || 0))), z.z + (NUDGE[z.id]?.[1] || 0)));
      }
      if (land === LANDS[0]) {
        marks.push(place(h('span', { class: 'map-water' }, LAKE.name), LAKE.x, LAKE.z));
        marks.push(place(h('span', { class: 'map-zone altar' }, ALTAR.name), ALTAR.x + 34, ALTAR.z));
      } else if (land === LANDS[1]) marks.push(place(h('span', { class: 'map-water ice' }, ICE[0].name), ICE[0].x, ICE[0].z));
      else if (land === LANDS[2]) marks.push(place(h('span', { class: 'map-water' }, '달그림자 못'), MILL.x, MILL.z + 32));
      else marks.push(place(h('span', { class: 'map-water' }, '은하 여울'), -196, -2196), place(h('span', { class: 'map-water' }, '밤의 구멍'), NIGHT.x, NIGHT.z - land.size * 0.072));
      if (!sight) for (const d of Object.values(DUNGEONS).filter(here)) marks.push(place(h('button', { class: `map-zone dun ${levelClass([d.lv, d.lv])}`, onclick: () => ctx.open('dungeon') }, d.name, h('small', null, `던전 Lv.${d.lv}`)), Math.min(land.size * 0.35, Math.max(land.size * -0.35, d.x * 0.84)), d.z + (land === LANDS[2] ? land.size * 0.085 : 0)));
      for (const t of TOWNS.filter(here)) {
        marks.push(place(h('button', { class: 'map-town' + (t.x > 200 ? ' flip' : '') + (focus === t.id ? ' focus' : ''), onclick: pick(t.id) }, h('i'), t.name), t.x, t.z));
      }
      if (!sight) for (const o of HERDS.filter(here)) marks.push(place(h('button', { class: 'map-herd', title: o.area, onclick: () => ctx.game?.nav?.toHerd(o), html: uiIcon('horse') }), o.x, o.z));
      // 하고 있는 임무의 다음 갈 곳
      for (const id of Object.keys(state.quests.active || {})) {
        const g = questGoal(id);
        if (g && g.x !== undefined && here(g)) marks.push(place(h('button', { class: 'map-quest', title: QUEST_BY_ID[id].name, onclick: () => ctx.game?.nav?.toQuest(id) }, '!'), g.x, g.z));
      }
      // 돌발 사건
      const now = serverNow(), evs = [...state.events.values()].filter((e) => e.until > now);
      for (const e of evs.filter(here)) marks.push(place(h('button', { class: 'map-quest map-event', title: FIELD_EVENTS[e.k].name, onclick: () => ctx.game?.nav?.toEvent(e.id), html: mark('e_' + e.k) }), e.x, e.z));
      // 도깨비 밤장
      const nk = state.nmk && SPOTS[state.nmk.i], nmGo = () => ctx.game?.app.nm.walk();
      if (nk && here(nk)) marks.push(place(h('button', { class: 'map-quest map-event map-nm', title: '도깨비 장', onclick: nmGo, html: mark('wisp') }), nk.x, nk.z));
      // 절기 잔치
      const fs = state.fest && FESTS[state.fest.id], fsGo = () => ctx.game?.app.fest.walk();
      if (fs && here(FEST)) marks.push(place(h('button', { class: 'map-quest map-event', title: fs.name + ' 잔치', onclick: fsGo, html: mark(fs.ic) }), FEST.x, FEST.z));
      // 짐수레: 짐터와 가던 수레
      const vans = state.me.lv >= VAN.lv ? DEPOTS.map((d) => ({ ...d, n: STOPS[d.s].name })).filter(here) : [], vgo = (d) => () => ctx.game?.app.caravan.walk(d.s), vt = state.van.trip && ctx.game?.app.caravan.at();
      for (const d of vans) marks.push(place(h('button', { class: 'map-quest map-event map-van', title: d.n + ' 짐터', onclick: vgo(d), html: mark('ox') }), d.x, d.z));
      if (vt && here({ x: vt[0], z: vt[1] })) marks.push(place(h('button', { class: 'map-quest', title: '내 수레', onclick: () => { ctx.close(); ctx.game?.app.caravan.back(); }, html: mark('ox') }), vt[0], vt[1]));
      // 천 마디 지네
      const jt = jineTime(now), jon = jt.open && state.jineOver !== jt.no, jgo = () => ctx.game?.app.jine.go(), jleft = jon ? jt.left : jt.open ? jt.at + JINE.every * 1000 - now : jt.left;
      if (here(JINE) && state.me.lv >= JINE.lv) marks.push(place(jon || jt.soon ? h('button', { class: 'map-quest map-event', title: JINE_NAME, onclick: jgo, html: mark('g_jine') }) : h('span', { class: 'map-zone altar' }, JINE_PLACE), JINE.x, JINE.z));
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('class', 'map-route');
      route = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      svg.appendChild(route);
      mates = h('div', { class: 'map-mates' });
      canvas.onclick = tapMap;
      arrow = h('div', { class: 'map-me' });
      hereEl = h('b');
      const map = h('div', { class: 'map-box' }, h('div', { class: 'map-inner' }, canvas, svg, marks, mates, arrow));

      bossRows.length = 0;
      const pow = myPower();
      const bosses = SPAWNS.filter((s) => MONSTERS[s.m].boss && here(s)).map((s) => {
        const el = h('span'); bossRows.push([s.m, el]);
        return h('div', { class: 'map-row' }, h('b', null, MONSTERS[s.m].name, h('small', null, ` Lv.${MONSTERS[s.m].lv}`)), el, recChip(MONSTERS[s.m].lv, true, pow), goBtn(s.x, s.z + 16, MONSTERS[s.m].name));
      });
      const lands = h('div', { class: 'seg map-lands' }, LANDS.map((l, i) => h('button', { class: l === land ? 'on' : '', onclick: () => { land = l; focus = null; ctx.refresh(); } }, l.name, l !== LANDS[0] && state.me.lv < LAND_LV[i] ? h('small', null, ` Lv.${LAND_LV[i]}`) : null))),
        tabs = h('div', { class: 'seg map-tabs' }, [['land', '땅 안내'], ['sight', '볼거리 수첩']].map(([id, n]) => h('button', { class: tab === id ? 'on' : '', onclick: () => { tab = id; focus = null; ctx.refresh(); } }, n, id === 'sight' ? h('small', null, ` ${landFound(state.sg || { s: [] }, ln)}/${mine.length}`) : null)));
      if (sight) {
        const row = (s) => {
          const on = got.includes(s.id), done = s.act && playedToday(state.sg, s.act, day), b = s.act && { kite: `가장 높이 ${state.sg?.b.kite || 0}자`, bells: `가장 많이 ${state.sg?.b.bells || 0}가락`, stars: `가장 많이 ${state.sg?.b.stars || 0}개` }[s.act];
          return h('button', { class: 'map-row sight' + (on ? '' : ' dim') + (focus === s.id ? ' focus' : ''), onclick: pick(s.id) }, h('i', { html: on ? uiIcon(s.act ? PLAY[s.act].icon : 'eye') : '?' }), h('b', null, on ? s.name : '아직 모르는 곳', h('small', null, ' ' + s.zone)), on && s.act ? h('span', { class: 'chip ' + (done ? '' : 'ok') }, done ? '오늘 함' : PLAY[s.act].name) : null,
            focus === s.id ? h('span', { class: 'btn small gold map-go', role: 'button', onclick: (e) => { e.stopPropagation(); ctx.game?.nav?.toSight(s.id); } }, '이동') : null, focus === s.id ? h('p', null, on ? s.text + (s.act ? ` ${PLAY[s.act].line}` + (b ? ` ${b}.` : '') : '') : '가까이 가 보면 수첩에 적힙니다.') : null);
        };
        return h('div', { class: 'map' }, map, h('div', { class: 'map-legend scroll', 'data-scroll': 'ms' }, lands, tabs, h('p', { class: 'map-tip' }, landFound(state.sg || { s: [] }, ln) === mine.length ? `${SIGHT_LANDS[ln].name}의 볼거리를 모두 찾았습니다. 놀이는 하루에 한 번씩 선물이 있습니다.` : `${SIGHT_LANDS[ln].name}의 이름난 자리를 찾아가 보세요. 지금까지 모두 ${got.length}/${SIGHTS.length}`), mine.map(row)));
      }
      const legend = h('div', { class: 'map-legend scroll', 'data-scroll': 'ml' },
        lands, tabs,
        h('div', { class: 'map-here' }, h('span', null, '지금 있는 곳'), hereEl),
        fs && here(FEST) ? [h('h4', null, fs.name + ' 잔치'), h('div', { class: 'map-row' }, h('b', null, '범골 마을 동쪽'), h('span', { class: 'chip' }, `${festDay(state.fest, now).n}일째`), h('span', { class: 'btn small gold map-go', role: 'button', onclick: fsGo }, '이동'))] : null,
        state.me.lv >= 5 ? [h('h4', null, '도깨비 장'), h('div', { class: 'map-row' }, h('b', null, nk ? nk.name : '밤에만 섭니다'), h('span', { class: 'chip' }, nk ? `${Math.max(1, Math.ceil((state.nmk.until - now) / 60000))}분 남음` : `${Math.max(1, Math.ceil(msToDusk(state.day) / 60000))}분 뒤`), nk && here(nk) ? h('span', { class: 'btn small gold map-go', role: 'button', onclick: nmGo }, '이동') : null)] : null,
        vans.length ? [h('h4', null, '짐터'), [...new Set(vans.map((d) => d.s))].map((s) => h('div', { class: 'map-row' }, h('b', null, STOPS[s].name), h('span', { class: 'chip' }, STOPS[s].who), h('span', { class: 'btn small gold map-go', role: 'button', onclick: vgo({ s }) }, '이동')))] : null,
        land === LANDS[0] && state.me.lv >= JINE.lv ? [h('h4', null, JINE_NAME), h('div', { class: 'map-row' }, h('b', null, JINE_PLACE), h('span', { class: 'chip' }, jon ? `지금 · ${Math.max(1, Math.ceil(jleft / 60000))}분 남음` : `${Math.max(1, Math.ceil(jleft / 60000))}분 뒤`), jon || jt.soon ? h('span', { class: 'btn small gold map-go', role: 'button', onclick: jgo }, '가기') : goBtn(JINE.x + JINE.toad[0] * 1.15, JINE.z + JINE.toad[1] * 1.15, JINE_PLACE))] : null,
        evs.length ? [h('h4', null, '돌발 사건'), evs.map((e) => h('div', { class: 'map-row' }, h('b', null, FIELD_EVENTS[e.k].name, h('small', null, ` Lv.${e.lv}`)), h('span', { class: 'chip' }, `${Math.max(1, Math.ceil((e.until - now) / 60000))}분 남음`),
          h('span', { class: 'btn small gold map-go', role: 'button', onclick: () => ctx.game?.nav?.toEvent(e.id) }, '이동')))] : null,
        land === LANDS[0] ? h('h4', null, '산군의 시련') : h('h4', null, '뱃길'),
        land !== LANDS[0] ? Object.keys(FERRY).filter((id) => here(NPC_BY_ID[id]) && (!FERRY[id].need || (state.quests.done || []).includes(FERRY[id].need))).map((id) => h('div', { class: 'map-row' }, h('b', null, `${NPC_BY_ID[id].title} ${NPC_BY_ID[id].name}`), h('span', { class: 'chip' }, `${josa(ferryTo(FERRY[id]), '으로')}`), goBtn(NPC_BY_ID[id].x, NPC_BY_ID[id].z + (id === 'kkachi_dusk' || id === 'boat_dusk' ? -2 : 2), NPC_BY_ID[id].name))) : h('div', { class: 'map-row' }, h('b', null, `무녀 ${NPC_BY_ID.shaman_beomgol.name}`), h('span', { class: 'chip' }, state.trial.best ? `최고 ${state.trial.best}층` : 'Lv.5부터'), goBtn(NPC_BY_ID.shaman_beomgol.x, NPC_BY_ID.shaman_beomgol.z, `무녀 ${NPC_BY_ID.shaman_beomgol.name}`)),
        TOWNS.some(here) ? h('h4', null, '마을') : null,
        TOWNS.filter(here).map((t) => h('button', { class: 'map-row town' + (focus === t.id ? ' focus' : ''), onclick: pick(t.id) },
          h('b', null, t.name), h('small', null, t.desc), focus === t.id ? goBtn(t.x, t.z, t.name) : null,
          focus === t.id ? h('span', { class: 'map-npcs' }, NPCS.filter((n) => n.town === t.id && npcHere(n, state.quests.done || [])).map((n) => h('em', null, `${n.title} ${n.name}`))) : null)),
        here(REED_CAMP) ? h('div', { class: 'map-row' }, h('b', null, '벼랑 주막', h('small', null, ' 바람벌의 쉼터')), goBtn(REED_CAMP.x, REED_CAMP.z, '벼랑 주막')) : null,
        h('h4', null, '사냥터', h('small', { class: 'muted' }, ` 내 전투력 ${fmt(pow)}`)),
        ZONES.filter((z) => here(z) && !z.calm).map((z) => h('button', { class: 'map-row' + (focus === z.id ? ' focus' : ''), onclick: pick(z.id) },
          h('b', null, z.name), h('span', { class: 'chip ' + levelClass(z.lv) }, lvText(z.lv)), recChip(Math.round((z.lv[0] + z.lv[1]) / 2), false, pow), focus === z.id ? goBtn(z.x, z.z, z.name) : null)),
        ZONES.some((z) => here(z) && z.calm) ? [h('h4', null, '쉬어 가는 곳'), ZONES.filter((z) => here(z) && z.calm).map((z) => h('button', { class: 'map-row' + (focus === z.id ? ' focus' : ''), onclick: pick(z.id) }, h('b', null, z.name), h('span', { class: 'chip' }, '몬스터 없음'), focus === z.id ? goBtn(z.x, z.z, z.name) : null))] : null,
        h('h4', null, '우두머리'), bosses,
        h('p', { class: 'map-tip' }, '지도를 누르면 그곳까지 걸어갑니다. 초록은 알맞은 곳, 붉은색은 아직 위험한 곳입니다. 권장 전투력은 길잡이일 뿐, 모자라도 어디든 갈 수 있습니다.'));
      return h('div', { class: 'map' }, map, legend);
    },
    afterRender(el) { const m = el?.querySelector('.map-inner'); if (m) fitMap(m); updateArrow(); },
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
  const leave = async (title, text, out) => {
    if (!await confirmDialog({ title, text, ok: title })) return;
    if (out) { api.logout(); setToken(null); }
    ctx.close(); ctx.game?.logout?.();
  };
  return {
    title: '설정',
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
        row('성능 재기', '약 40초 동안 품질을 바꿔 보며 이 기기에 맞는 것을 찾습니다. 마을처럼 안전한 곳에서 재세요.', h('button', { class: 'btn small', onclick: () => { ctx.close(); if (!ctx.game?.measure?.()) ctx.notice('지금은 잴 수 없습니다.'); } }, '재기')),
        row('부드러움', '60은 더 부드럽고, 30은 배터리를 아낍니다.', seg([[30, '30'], [60, '60']], s.fps === 30 ? 30 : 60, (v) => saveSettings({ fps: v }))),
        row('그림자', null, toggle(s.shadows, (v) => { saveSettings({ shadows: v }); ctx.game?.setQuality?.(state.settings.quality); })),   // 품질을 다시 적용하면 그림자 설정도 함께 반영된다
        row('이름표 표시', '다른 사람과 몬스터의 이름을 머리 위에 보여 줍니다.', toggle(s.showNames, (v) => saveSettings({ showNames: v }))),
        !isStandalone() && canInstall() ? row('앱으로 설치', '홈 화면에서 바로, 주소창 없이 열립니다.', h('button', { class: 'btn small gold', onclick: async () => { await install(); ctx.refresh(); } }, '설치')) : null,
        !isStandalone() && isIos() ? row('전체 화면으로 하려면', '브라우저의 공유 단추 → 「홈 화면에 추가」로 연 뒤 접속하세요.', null) : null,
        canFullscreen() ? row('전체 화면', null, toggle(isFullscreen(), toggleFullscreen)) : null,
        h('h4', null, '조작'),
        row('카메라 감도', '화면을 끌어 시점을 돌리는 빠르기', seg(SENS, nearest, (v) => saveSettings({ camSens: v }))),
        row('화면 따라 돌기', '걷거나 싸울 때 캐릭터가 바라보는 쪽으로 화면이 저절로 돕니다. 손으로 돌리면 잠깐 멈춥니다. 작은 지도 아래 단추로도 켜고 끕니다.', toggle(s.camFollow !== false, (v) => saveSettings({ camFollow: v }))),
        row('저절로 축지', '자동 이동을 시작하고 3초가 지나면 축지 짚신을 알아서 신습니다. 끄면 이동 안내의 「축지」를 누를 때만 씁니다.', toggle(!!s.chukAuto, (v) => saveSettings({ chukAuto: v }))),
        row('싸울 때 화면 비우기', '싸우는 동안에는 따라가는 임무 하나만 남기고 나머지 안내와 단추를 줄입니다. 싸움이 끝나면 돌아옵니다.', toggle(s.lean !== false, (v) => saveSettings({ lean: v }))),
        row('자동 물약', '체력이 낮아지면 가방의 약초탕을 알아서 마십니다.', toggle(s.autoPotion, (v) => saveSettings({ autoPotion: v }))),
        row('자동 구르기', '자동사냥을 할 때 크게 다칠 공격만 굴러서 피합니다. 끄면 걸어서만 비켜섭니다.', toggle(s.autoDodge !== false, (v) => saveSettings({ autoDodge: v }))),
        row('화면 밖 공격 알림', '보이지 않는 곳에서 오는 공격의 방향을 화면에 띄우고 그쪽에서 소리를 냅니다.', toggle(s.flank !== false, (v) => saveSettings({ flank: v }))),
        row('화면 흔들림', '때리고 맞을 때 화면이 흔들리는 정도', seg([[0, '끔'], [0.5, '약하게'], [1, '보통']], s.shake ?? 1, (v) => saveSettings({ shake: v }))),
        navigator.vibrate ? row('진동', '때리고 맞을 때 폰이 울립니다.', toggle(s.vibrate !== false, (v) => { saveSettings({ vibrate: v }); if (v) buzz(30, true); })) : null,
        row('효과음', null, toggle(s.sfx, (v) => saveSettings({ sfx: v }))),
        row('배경 음악', null, toggle(s.bgm !== false, (v) => saveSettings({ bgm: v }))),
        h('h4', null, '계정'),
        row(state.me ? `${state.me.name} (Lv.${state.me.lv} ${CLASSES[state.me.classId].name})` : '접속 중', `응답 속도 ${state.ping || 0}ms`,
          h('div', { class: 'set-btns' },
            h('button', { class: 'btn small', onclick: () => leave('캐릭터 바꾸기', '캐릭터를 저장하고 캐릭터 고르는 화면으로 돌아갑니다.', false) }, '캐릭터 바꾸기'),
            h('button', { class: 'btn small', onclick: () => leave('로그아웃', '캐릭터를 저장하고 이 기기에서 로그아웃합니다.', true) }, '로그아웃'))),
        row('비밀번호', null, h('button', { class: 'btn small', onclick: () => changePassword(ctx.notice) }, '바꾸기')),
        row('복구 코드', '비밀번호를 잊었을 때 계정을 되찾는 열쇠입니다.', h('button', { class: 'btn small', onclick: reissueRecovery }, '다시 받기')),
        row('회원 탈퇴', '계정과 캐릭터를 모두 지웁니다.', h('button', { class: 'btn small', onclick: () => deleteAccount(() => ctx.game?.logout?.('탈퇴했습니다. 그동안 함께해 주셔서 고맙습니다.')) }, '탈퇴')),
        h('div', { class: 'set-foot' }, legalLinks(), h('small', null, `판 ${VERSION}`)));
    },
  };
}
