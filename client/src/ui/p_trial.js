// 산군의 시련: 무녀의 시련 탭, 나가기 확인, 끝난 뒤의 결과 창
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { api } from '../api.js';
import { CLASSES } from '@shared/classes.js';
import { ITEMS } from '@shared/items.js';
import { TRIAL, startFloors, startPicks, floorLevel, weeklyReward, weekKey, msToNextWeek } from '@shared/trial.js';
import { h, fmt, coin, itemTile, itemColor, itemLabel } from './dom.js';
import { itemIcon } from './icons.js';
import { mark } from './marks.js';

const badge = (classId) => h('div', { class: 'ch-badge sm', style: { '--cc': CLASSES[classId]?.color || '#666' }, html: mark(CLASSES[classId] ? 'c_' + classId : 'person') });
const rewardLine = (r) => h('div', { class: 'dl-rw' }, r.gold ? coin(r.gold) : null, r.items.map(([id, n]) => h('span', { class: 'dl-it' }, h('i', { html: itemIcon(id) }), `${ITEMS[id].name} ×${n}`)));

// 이번 주 순위. 여러 창이 함께 쓴다
let board = null, loading = false;
export function trialBoard(refresh) {
  if (!loading && (!board || Date.now() - board.got > 30000)) {
    loading = true;
    api.trialRanking().then((r) => {
      loading = false;
      board = { list: r.ok ? r.list : board?.list || null, got: r.ok ? Date.now() : Date.now() - 25000 };
      refresh();
    });
  }
  const list = board?.list;
  if (!list) return h('p', { class: 'pn-empty' }, board ? '순위를 불러오지 못했습니다.' : '순위를 불러오는 중…');
  if (!list.length) return h('p', { class: 'pn-empty' }, '이번 주에는 아직 아무도 오르지 않았습니다.');
  return h('div', { class: 'rk scroll', 'data-scroll': 'trk' }, list.map((r, i) =>
    h('div', { class: 'rk-row' + (r.name === state.me.name ? ' me' : '') + (i < 3 ? ' top' + (i + 1) : '') },
      h('b', { class: 'rk-n' }, i + 1), badge(r.classId), h('span', null, r.name), h('small', null, `Lv.${r.level}`), h('em', null, `${r.floor}층`))));
}
export const trialReady = () => !!weeklyReward(lastWeek());
// 주가 바뀐 뒤 아직 서버가 새 기록을 보내지 않았을 수 있다
const lastWeek = () => (state.trial.wk && state.trial.wk !== weekKey(serverNow()) ? state.trial.wf : state.trial.last);
const thisWeek = () => (state.trial.wk === weekKey(serverNow()) ? state.trial.wf : 0);

let start = 0;
export function renderTrial(ctx) {
  const me = state.me, t = state.trial, floors = startFloors(t.best);
  if (!floors.includes(start)) start = floors[floors.length - 1];
  const low = me.lv < TRIAL.minLv, party = state.party, lead = !party || party.m.find((x) => x.id === me.id)?.cid === party.lead;
  const go = (solo) => { net.send({ t: 'trialGo', f: start, solo }); if (solo || !party) ctx.close(); };
  const last = weeklyReward(lastWeek()), next = weeklyReward(thisWeek());
  const left = Math.ceil(msToNextWeek(serverNow()) / 3600000), picks = startPicks(start);
  return h('div', { class: 'two trial' },
    h('div', { class: 'tr-main scroll', 'data-scroll': 'tr' },
      h('div', { class: 'tr-rec' },
        h('div', null, h('small', null, '가장 높은 곳'), h('b', null, t.best ? `${t.best}층` : '—')),
        h('div', null, h('small', null, '이번 주'), h('b', null, thisWeek() ? `${thisWeek()}층` : '—'))),
      h('p', { class: 'id-desc' }, `산군이 요괴의 환영을 불러 사람을 시험합니다. 층을 넘을 때마다 가호를 하나 고르고, 다섯 층마다 우두머리가 나옵니다. 혼자서도, 파티 ${4}명까지도 오를 수 있습니다.`),
      h('h4', null, '시작할 층', h('small', null, `요괴 레벨 ${floorLevel(start)} · 가호 ${picks}개로 시작`)),
      h('div', { class: 'tr-floors' }, floors.map((f) => h('button', { class: f === start ? 'on' : '', onclick: () => { start = f; ctx.refresh(); } }, `${f}층`))),
      low ? h('p', { class: 'id-warn' }, `레벨 ${TRIAL.minLv}부터 도전할 수 있습니다.`) : party && !lead ? h('p', { class: 'muted small' }, '파티와 함께 오르려면 파티장이 시작해야 합니다.') : null,
      h('div', { class: 'tr-go' },
        party ? h('button', { class: 'btn', disabled: low, onclick: () => go(true) }, '혼자 오르기') : null,
        h('button', { class: 'btn primary', disabled: low || (party && !lead), onclick: () => go(false) }, party ? '파티와 오르기' : '오르기')),
      last ? h('div', { class: 'tr-week ready' }, h('div', null, h('b', null, `지난주 ${lastWeek()}층 보상`), rewardLine(last)), h('button', { class: 'btn small gold', onclick: () => net.send({ t: 'trialClaim' }) }, '받기')) : null,
      h('div', { class: 'tr-week' }, h('div', null, h('b', null, '이번 주 보상'), next ? rewardLine(next) : h('small', null, '5층을 넘으면 다음 주 월요일에 보상을 받습니다.')),
        h('small', null, left > 24 ? `${Math.floor(left / 24)}일 뒤` : `${left}시간 뒤`))),
    h('div', { class: 'tr-side' }, h('h4', null, '이번 주에 높이 오른 사람'), trialBoard(ctx.refresh)));
}

export function trialQuitPanel(ctx) {
  if (!state.run) return null;
  return {
    title: state.run.d ? '던전에서 나갈까요?' : state.run.eosa ? '출두를 거둘까요?' : state.run.awk ? '겨루기를 그만둘까요?' : '시련을 그만둘까요?', small: true,
    render: () => h('div', { class: 'ply' },
      h('p', null, state.run?.eosa ? '사건은 그대로 남습니다. 그 자리로 돌아가 다시 출두할 수 있습니다.' : state.run?.awk ? '언제든 연화에게 말을 걸어 다시 겨룰 수 있습니다.' : state.run?.d ? (state.run.won ? '아직 열지 않은 보물은 나갈 때 함께 챙깁니다.' : '지금까지 얻은 것은 남지만, 다시 들어오면 첫 방부터 시작합니다.') : `지금까지 넘은 층의 기록과 얻은 물건은 그대로 남습니다. 고른 가호는 사라집니다.`),
      h('div', { class: 'ply-grid' },
        h('button', { class: 'btn', onclick: ctx.close }, '계속 싸우기'),
        h('button', { class: 'btn primary', onclick: () => { net.send({ t: 'trialLeave' }); ctx.close(); } }, state.run?.d ? '나가기' : '그만두기'))),
  };
}

const WHY = { dead: '모두 쓰러졌습니다', time: '제한 시간이 지났습니다', quit: '시련을 마쳤습니다', top: '산군의 꼭대기에 올랐습니다!' };
export function trialEndPanel(ctx, m) {
  if (!m) return null;
  board = null;
  const s = m.sum || {}, items = Object.entries(s.items || {});
  return {
    title: '시련의 끝', small: true,
    render: () => h('div', { class: 'tr-end scroll', 'data-scroll': 'te' },
      h('div', { class: 'te-top' }, h('small', null, WHY[m.why] || ''), h('b', null, m.f ? `${m.f}층` : '오르지 못함'), m.rec ? h('em', null, '새 기록') : null),
      m.rank ? h('p', { class: 'muted small' }, `이번 주 순위 ${m.rank}위`) : null,
      s.xp ? h('div', { class: 'te-got' },
        h('div', { class: 'dl-rw' }, h('span', { class: 'chip xp' }, `경험치 ${fmt(s.xp)}`), coin(s.gold || 0), items.map(([id, n]) => h('span', { class: 'dl-it' }, h('i', { html: itemIcon(id) }), `${ITEMS[id]?.name || ''} ×${n}`))),
        (s.gear || []).map((it) => h('div', { class: 'te-gear' }, itemTile(it, { cls: 'mini' }), h('b', { style: { color: itemColor(it) } }, itemLabel(it)))))
        : h('p', { class: 'muted small' }, '무공을 단련하고 장비를 갖춘 뒤 다시 도전해 보세요.'),
      h('button', { class: 'btn gold', onclick: ctx.close }, '확인')),
  };
}
