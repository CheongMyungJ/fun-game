// 사람들 → 문파: 찾기·세우기, 문파원, 주간 의뢰
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { CLASSES } from '@shared/classes.js';
import { GUILD, GRADES, guildNeed, guildQuests } from '@shared/guild.js';
import { msToNextWeek } from '@shared/trial.js';
import { h, bar, coin, confirmDialog, fmt } from './dom.js';
import { uiIcon } from './icons.js';
import { mark } from './marks.js';
import { markSvg } from '../gv/emblem.js';
import { RANKS_V, rankOfVil, doneOf, BLD } from '@shared/gvil.js';
import { goVil, vilShareReady } from './p_vil.js';
import { badge } from './p_people.js';
import { ago, invite, textInput, whisper } from './p_friends.js';

// 내가 답해야 하는 것의 수(받은 초대, 장로라면 들어오고 싶다는 사람)
export const guildWaiting = () => (state.guild ? state.guild.asks.length : state.joins.inv.length);

// 글 한 줄을 받는 창 → Promise<글 | null>
function askText({ title, text, value = '', max, ok, placeholder }) {
  return new Promise((resolve) => {
    const done = (v) => { wrap.remove(); resolve(v); };
    const input = textInput({ maxlength: max, placeholder }, () => done(input.value.trim()));
    input.value = value;
    const wrap = h('div', { class: 'dlg-wrap', onclick: (e) => { if (e.target === wrap) done(null); } }, h('div', { class: 'dlg' }, h('h3', null, title), text ? h('p', null, text) : null, input,
      h('div', { class: 'dlg-btns' }, h('button', { class: 'btn', onclick: () => done(null) }, '취소'), h('button', { class: 'btn gold', onclick: () => done(input.value.trim()) }, ok))));
    document.getElementById('panels').appendChild(wrap);
    setTimeout(() => input.focus(), 30);
  });
}

export function guildView(ctx) {
  let found = null, asked = false, pick = 0, had = !!state.guild;
  const find = () => net.send({ t: 'guildFind', q: q.value.trim() });
  const q = textInput({ maxlength: 8, placeholder: '문파 이름으로 찾기', enterkeyhint: 'search' }, find);
  const make = () => { const n = name.value.trim(); if (n) net.send({ t: 'guildMake', n }); else { ctx.notice('문파 이름을 적어 주세요.', 'warn'); name.focus(); } };
  const name = textInput({ maxlength: 8, placeholder: '문파 이름 (2~8자)' }, () => {});

  // ---------------------------------------------------------- 문파가 없을 때
  function renderNone() {
    if (!asked) { asked = true; find(); }
    const { inv, ask } = state.joins, me = state.me, low = me.lv < GUILD.minLv, poor = me.gold < GUILD.cost;
    return h('div', { class: 'gd' },
      h('div', { class: 'gd-list' },
        h('div', { class: 'fr-add' }, q, h('button', { class: 'btn small', onclick: find }, '찾기')),
        h('div', { class: 'pp scroll', 'data-scroll': 'gf' },
          inv.map((g) => h('div', { class: 'pp-row ask' }, h('div', { class: 'pp-txt' }, h('b', null, g.n), h('small', null, `Lv.${g.lv} 문파에서 초대했습니다`)), h('div', { class: 'pp-acts' },
            h('button', { class: 'btn small', onclick: () => net.send({ t: 'guildAns', id: g.id, ok: 0 }) }, '거절'),
            h('button', { class: 'btn small gold', onclick: () => net.send({ t: 'guildAns', id: g.id, ok: 1 }) }, '들어가기')))),
          !found ? h('p', { class: 'fr-none' }, '문파를 찾는 중…') : found.length ? found.filter((g) => !inv.some((x) => x.id === g.id)).map((g) => {
            const mine = ask.some((x) => x.id === g.id), full = g.n >= GUILD.max;
            return h('div', { class: 'pp-row' }, h('div', { class: 'pp-txt' }, h('b', null, g.name), h('small', null, `Lv.${g.level} · ${g.n}/${GUILD.max}명`), g.note ? h('p', { class: 'gd-sub' }, g.note) : null),
              h('button', { class: 'btn small', onclick: () => { ctx.close(); goVil(g.id); } }, '마을 구경'), mine ? h('button', { class: 'btn small', onclick: () => net.send({ t: 'guildAns', id: g.id, ok: 0 }) }, '신청 거두기') : h('button', { class: 'btn small', disabled: full, onclick: () => net.send({ t: 'guildAsk', id: g.id }) }, full ? '가득 참' : '신청'));
          }) : h('p', { class: 'fr-none' }, '그런 이름의 문파가 없습니다.'))),
      h('div', { class: 'gd-box scroll', 'data-scroll': 'gm' },
        h('h4', null, '문파 세우기'),
        h('p', null, `${GUILD.max}명까지 모여 주간 의뢰를 함께 풀고, 문파 레벨이 오르면 모두가 경험치와 엽전을 더 얻습니다. 문파 사람들끼리만 나누는 대화도 생깁니다.`),
        name,
        h('div', { class: 'gd-cost' }, h('span', { class: low ? 'bad' : '' }, `레벨 ${GUILD.minLv}부터`), coin(GUILD.cost, poor ? 'bad' : '')),
        h('button', { class: 'btn gold', disabled: low || poor, onclick: make }, '세우기')));
  }

  // ---------------------------------------------------------- 내 문파
  function renderQuests(g) {
    const ms = msToNextWeek(serverNow()) / 3600000;
    return [h('h4', null, '이번 주 의뢰', h('small', null, ms >= 24 ? `${Math.floor(ms / 24)}일 남음` : `${Math.max(1, Math.floor(ms))}시간 남음`)),
      guildQuests(g.wk.k, g.wk.s).map((x, i) => h('div', { class: 'gd-q' + (g.wk.c[i] ? ' done' : '') }, h('div', null, h('b', null, x.name), h('small', null, x.label)), g.wk.c[i] ? h('span', { class: 'dl-ok' }, '완료') : bar(g.wk.p[i] / x.n, 'obj', `${fmt(Math.min(x.n, g.wk.p[i]))} / ${fmt(x.n)}`)))];
  }
  function memberActs(g, x) {
    const go = (text, ok, msg) => async () => { if (await confirmDialog({ title: '문파', text, ok, danger: true })) net.send(msg); };
    const b = [];
    if (x.on) b.push(h('button', { class: 'btn small', onclick: () => whisper(ctx, x.n) }, '귓속말'), invite(ctx, x.n));
    if (g.me === 2) {
      b.push(h('button', { class: 'btn small', onclick: () => net.send({ t: 'guildGrade', cid: x.cid, g: x.g ? 0 : 1 }) }, x.g ? '문하로' : '장로로'));
      b.push(h('button', { class: 'btn small', onclick: go(`${x.n}님에게 문주 자리를 넘길까요? 나는 장로가 됩니다.`, '넘기기', { t: 'guildGrade', cid: x.cid, g: 2 }) }, '문주 넘기기'));
    }
    if (g.me > x.g) b.push(h('button', { class: 'btn small', onclick: go(`${x.n}님을 문파에서 내보낼까요?`, '내보내기', { t: 'guildKick', cid: x.cid }) }, '내보내기'));
    return b.length ? h('div', { class: 'gd-acts' }, b) : null;
  }
  function renderMine(g) {
    const need = guildNeed(g.lv), on = g.m.filter((x) => x.on).length;
    const order = [...g.m].sort((a, b) => b.on - a.on || b.g - a.g || b.by - a.by || b.lv - a.lv);
    const leave = async () => {
      const end = g.me === 2;
      if (end && g.m.length > 1) return ctx.notice('문주는 먼저 다른 사람에게 자리를 넘겨야 떠날 수 있습니다.', 'warn');
      if (await confirmDialog({ title: end ? '문파 해산' : '문파 떠나기', text: end ? `「${g.n}」 문파를 없앨까요? 문파 레벨도 사라지며 되돌릴 수 없습니다.` : `「${g.n}」 문파를 떠날까요?`, ok: end ? '해산하기' : '떠나기', danger: true })) net.send({ t: end ? 'guildEnd' : 'guildLeave' });
    };
    return h('div', { class: 'gd' },
      h('div', { class: 'gd-box scroll', 'data-scroll': 'gi' },
        h('div', { class: 'gd-head' }, h('span', { class: 'gd-seal em', html: markSvg(g.vil.em, { rx: 9 }) }), h('div', null, h('b', null, g.n), h('small', null, `문파원 모두 경험치·엽전 +${g.lv}%`))),
        h('div', { class: 'gd-lv' }, h('em', null, `Lv.${g.lv}`), need ? bar(g.xp / need, 'xp', `${fmt(g.xp)} / ${fmt(need)}`) : bar(1, 'xp', '가장 높은 레벨')),
        h('div', { class: 'gd-note' }, h('p', null, g.note || (g.me >= 1 ? '문파 사람들에게 알릴 말을 적어 두세요.' : '아직 알림글이 없습니다.')),
          g.me >= 1 ? h('button', { class: 'btn small', onclick: async () => { const t = await askText({ title: '문파 알림글', value: g.note, max: GUILD.noteMax, ok: '바꾸기', placeholder: '문파를 찾는 사람에게도 보입니다' }); if (t !== null) net.send({ t: 'guildNote', text: t }); } }, '고치기') : null),
        h('button', { class: 'gd-vil' + (vilShareReady() ? ' new' : ''), onclick: () => ctx.open('vil') }, h('i', { html: mark('gate') }), h('div', null, h('b', null, '문파 마을', h('em', null, RANKS_V[rankOfVil(g.vil)])), h('small', null, g.vil.on ? `${BLD[g.vil.on.id].name} 짓는 중 ${Math.floor(doneOf(g.vil.on) * 100)}%` : vilShareReady() ? '오늘의 몫을 받을 수 있습니다' : g.vil.best ? `${g.vil.best}째 밤까지 막아 냄` : '빈터를 우리 마을로 가꾸어 보세요')), h('span', { class: 'btn small gold', onclick: (e) => { e.stopPropagation(); ctx.close(); goVil(); } }, '가기')),
        renderQuests(g)),
      h('div', { class: 'gd-list' },
        h('div', { class: 'gd-bar' }, h('span', { class: 'pn-count' }, `${g.m.length} / ${GUILD.max}명 · 접속 ${on}`),
          g.me >= 1 ? h('button', { class: 'btn small', disabled: g.m.length >= GUILD.max, onclick: async () => { const n = await askText({ title: '문파에 초대', max: 10, ok: '초대', placeholder: '초대할 사람의 이름' }); if (n) net.send({ t: 'guildInv', n }); } }, '초대') : null,
          h('button', { class: 'btn small', onclick: leave }, g.me === 2 && g.m.length === 1 ? '해산' : '떠나기')),
        h('div', { class: 'pp scroll', 'data-scroll': 'gl' },
          g.asks.map((x) => h('div', { class: 'pp-row ask' }, badge(x.c, true), h('div', { class: 'pp-txt' }, h('b', null, x.n), h('small', null, `Lv.${x.lv} ${CLASSES[x.c]?.name || ''} · 들어오고 싶어 합니다`)), h('div', { class: 'pp-acts' },
            h('button', { class: 'btn small', onclick: () => net.send({ t: 'guildJudge', cid: x.cid, ok: 0 }) }, '거절'),
            h('button', { class: 'btn small gold', onclick: () => net.send({ t: 'guildJudge', cid: x.cid, ok: 1 }) }, '받기')))),
          order.map((x) => {
            const me = x.n === state.me.name, open = pick === x.cid && !me;
            return h('div', { class: 'gd-m' + (x.on ? '' : ' off') + (open ? ' open' : '') }, h('button', { class: 'pp-row', disabled: me, onclick: () => { pick = open ? 0 : x.cid; ctx.refresh(); if (pick) setTimeout(() => document.querySelector('.gd-m.open')?.scrollIntoView({ block: 'nearest' }), 60); } }, badge(x.c, true),
              h('div', { class: 'pp-txt' }, h('b', null, x.n, x.g ? h('em', { class: 'g' + x.g }, x.g === 2 ? h('i', { html: uiIcon('crown') }) : null, GRADES[x.g]) : null), h('small', null, `Lv.${x.lv} ${CLASSES[x.c]?.name || ''} · ${x.on ? '접속 중' : ago(x.seen)}`)),
              x.by ? h('span', { class: 'gd-by', title: '이번 주에 보탠 몫' }, `공 ${x.by}`) : null), open ? memberActs(g, x) : null);
          }))));
  }

  return {
    render: () => (state.guild ? renderMine(state.guild) : renderNone()),
    onEvent(m) { if (m.s === 'found') found = m.list; else if (m.s === 'set') had = true; else if (m.s === 'none' && had) { had = asked = false; } },
  };
}
