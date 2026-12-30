// 사람들 → 친구: 신청, 목록, 귓속말·파티 초대
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { CLASSES } from '@shared/classes.js';
import { FRIENDS, PARTY } from '@shared/constants.js';
import { h, confirmDialog } from './dom.js';
import { badge } from './p_people.js';

// '3시간 전'
export function ago(at) {
  const m = Math.max(0, (serverNow() - at) / 60000);
  return m < 1 ? '방금' : m < 60 ? `${Math.floor(m)}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : m < 43200 ? `${Math.floor(m / 1440)}일 전` : '오래전';
}
export const whisper = (ctx, name) => { ctx.close(); ctx.game?.app?.hud.openChat('w', name); };
export function invite(ctx, name) {
  const p = state.party, me = p?.m.find((x) => x.id === state.me.id);
  const no = p && (p.m.some((x) => x.n === name) || p.m.length >= PARTY.max || p.lead !== me?.cid);
  return h('button', { class: 'btn small', disabled: no, onclick: () => net.send({ t: 'partyReq', n: name }) }, '파티 초대');
}
// 글을 적는 칸. 다시 그려도 쓰던 글이 남게 한 번만 만들어 둔다
export function textInput(attrs, onEnter) {
  const el = h('input', { type: 'text', class: 'txt', autocomplete: 'off', ...attrs });
  el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) { el.blur(); onEnter(); } });
  return el;
}

export function friendsView(ctx) {
  const add = () => { const n = name.value.trim(); if (!n) { ctx.notice('신청할 사람의 이름을 적어 주세요.', 'warn'); name.focus(); return; } net.send({ t: 'friendReq', n }); name.value = ''; };
  const name = textInput({ maxlength: 10, placeholder: '이름을 적어 친구 신청', enterkeyhint: 'send' }, add);
  const who = (f, small) => [badge(f.c, true), h('div', { class: 'pp-txt' }, h('b', null, f.n), h('small', null, small))];
  const job = (f) => `Lv.${f.lv} ${CLASSES[f.c]?.name || ''}`;

  function render() {
    const { list, reqs, sent } = state.friends, on = list.filter((f) => f.on), off = list.filter((f) => !f.on);
    return h('div', { class: 'frs' },
      h('div', { class: 'fr-add' }, name, h('button', { class: 'btn small primary', onclick: add }, '신청'),
        h('span', { class: 'pn-count' }, `친구 ${list.length} / ${FRIENDS.max}${list.length ? ` · 접속 ${on.length}` : ''}`)),
      h('div', { class: 'pp scroll', 'data-scroll': 'fr' },
        reqs.length ? h('h4', null, '받은 신청') : null,
        reqs.map((f) => h('div', { class: 'pp-row ask' }, who(f, job(f)), h('div', { class: 'pp-acts' },
          h('button', { class: 'btn small', onclick: () => net.send({ t: 'friendAns', cid: f.cid, ok: 0 }) }, '거절'),
          h('button', { class: 'btn small gold', onclick: () => net.send({ t: 'friendAns', cid: f.cid, ok: 1 }) }, '수락')))),
        reqs.length || sent.length ? h('h4', null, '친구') : null,
        list.length ? null : h('p', { class: 'fr-none' }, '아직 친구가 없습니다. 이름을 적거나, 만난 사람의 이름표를 눌러 신청하세요. 접속해 있지 않은 사람에게도 보낼 수 있습니다.'),
        [...on, ...off].map((f) => h('div', { class: 'pp-row' + (f.on ? '' : ' off') }, who(f, f.on ? `${job(f)} · ${f.at}` : `${job(f)} · ${ago(f.seen)}`), h('div', { class: 'pp-acts' },
          h('button', { class: 'btn small', onclick: () => { ctx.close(); ctx.game?.app?.home.go(f.cid); } }, '집 구경'),
          f.on ? h('button', { class: 'btn small', onclick: () => whisper(ctx, f.n) }, '귓속말') : null,
          f.on ? invite(ctx, f.n) : null,
          h('button', { class: 'btn small', onclick: async () => { if (await confirmDialog({ title: '친구 지우기', text: `${f.n}님을 친구 목록에서 지울까요? 상대의 목록에서도 사라집니다.`, ok: '지우기', danger: true })) net.send({ t: 'friendDel', cid: f.cid }); } }, '지우기')))),
        sent.length ? h('h4', null, '보낸 신청') : null,
        sent.map((f) => h('div', { class: 'pp-row off' }, who(f, '답을 기다리는 중'), h('div', { class: 'pp-acts' }, h('button', { class: 'btn small', onclick: () => net.send({ t: 'friendDel', cid: f.cid }) }, '거두기'))))));
  }
  return { render };
}
