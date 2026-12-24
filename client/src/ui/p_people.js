// 사람들(친구·파티·문파·순위·차단), 다른 플레이어, 오늘의 일(일일 의뢰·출석)
import { state, serverNow } from '../state.js';
import { net } from '../net.js';
import { api } from '../api.js';
import { CLASSES } from '@shared/classes.js';
import { ITEMS } from '@shared/items.js';
import { DUEL, PARTY } from '@shared/constants.js';
import { REPORT_KINDS } from '@shared/protocol.js';
import { dailyOf, dailyBonus, dailyLabel, msToNextDay, ATTENDANCE } from '@shared/daily.js';
import { h, bar, coin, tabs, fmt } from './dom.js';
import { itemIcon, uiIcon } from './icons.js';
import { playerPic } from './portrait.js';
import { mark } from './marks.js';
import { trialBoard } from './p_trial.js';
import { friendsView } from './p_friends.js';
import { guildView, guildWaiting } from './p_guild.js';

export const badge = (classId, small) => h('div', { class: 'ch-badge' + (small ? ' sm' : ''), style: { '--cc': CLASSES[classId]?.color || '#666' }, html: mark(CLASSES[classId] ? 'c_' + classId : 'person') });

// ------------------------------------------------------------ 사람들
let rankCache = null;
export function peoplePanel(ctx, first) {
  let tab = first || (state.friends.reqs.length ? 'friend' : guildWaiting() ? 'guild' : state.party ? 'party' : 'friend');
  const friend = friendsView(ctx), guild = guildView(ctx);
  const fresh = () => { if (tab === 'friend') net.send({ t: 'friends' }); else if (tab === 'guild' && state.guild) net.send({ t: 'guild' }); };   // 있는 곳, 접속, 보탠 몫을 새로
  fresh();
  let loading = false, kind = 'lv';
  const loadRank = async () => {
    if (loading || (rankCache && Date.now() - rankCache.got < 60000)) return;
    loading = true;
    const r = await api.ranking();
    loading = false;
    rankCache = r.ok ? { list: r.ranking, got: Date.now() } : { list: rankCache?.list || null, got: Date.now() - 50000 };
    ctx.refresh();
  };

  function renderParty() {
    const p = state.party;
    if (!p) {
      return h('div', { class: 'pp-none' }, h('span', { class: 'pp-big', html: uiIcon('party') }),
        h('b', null, '파티가 없습니다'),
        h('p', null, `다른 사람의 이름표나 채팅에 나온 이름을 눌러 초대하세요. ${PARTY.max}명까지 함께하며, ${PARTY.shareRange}m 안에서 잡은 몬스터의 경험치와 임무 진행을 나눕니다. 여럿이 함께 잡으면 경험치가 더 나옵니다.`));
    }
    const mine = p.m.find((x) => x.id === state.me.id), lead = mine && p.lead === mine.cid;
    return h('div', { class: 'pp scroll', 'data-scroll': 'pp' }, p.m.map((x) => h('div', { class: 'pp-row' + (x.on ? '' : ' off') }, badge(x.c, true),
      h('div', { class: 'pp-txt' }, h('b', null, x.n, p.lead === x.cid ? h('em', null, '파티장') : null), h('small', null, `Lv.${x.lv} ${CLASSES[x.c]?.name || ''}${x.on ? '' : ' · 접속 끊김'}`), bar(x.on ? x.hp / Math.max(1, x.mhp) : 0, 'hp')),
      lead && x !== mine ? h('div', { class: 'pp-acts' },
        x.on ? h('button', { class: 'btn small', onclick: () => net.send({ t: 'partyLead', cid: x.cid }) }, '파티장 넘기기') : null,
        h('button', { class: 'btn small', onclick: () => net.send({ t: 'partyKick', cid: x.cid }) }, '내보내기')) : null)),
    h('div', { class: 'pp-foot' }, h('p', { class: 'muted small' }, lead && p.m.length < PARTY.max ? '이름표를 눌러 더 초대할 수 있습니다.' : ''),
      h('button', { class: 'btn small primary', onclick: () => net.send({ t: 'partyLeave' }) }, '파티 나가기')));
  }

  function renderRank() {
    const seg = h('div', { class: 'seg rk-seg' }, [['lv', '레벨'], ['trial', '이번 주 시련']].map(([k, label]) => h('button', { class: k === kind ? 'on' : '', onclick: () => { kind = k; ctx.refresh(); } }, label)));
    return h('div', { class: 'rk-wrap' }, seg, kind === 'trial' ? trialBoard(ctx.refresh) : renderLevels());
  }
  function renderLevels() {
    loadRank();
    const list = rankCache?.list;
    if (!list) return h('p', { class: 'pn-empty' }, rankCache ? '순위를 불러오지 못했습니다.' : '순위를 불러오는 중…');
    if (!list.length) return h('p', { class: 'pn-empty' }, '아직 순위가 없습니다.');
    return h('div', { class: 'rk scroll', 'data-scroll': 'rk' }, list.map((r, i) =>
      h('div', { class: 'rk-row' + (r.name === state.me.name ? ' me' : '') + (i < 3 ? ' top' + (i + 1) : '') },
        h('b', { class: 'rk-n' }, i + 1), badge(r.classId, true), h('span', null, r.name), h('small', null, CLASSES[r.classId]?.name || ''), h('em', null, 'Lv.' + r.level))));
  }

  function renderBlocks() {
    if (!state.blocks.length) return h('p', { class: 'pn-empty' }, '차단한 사람이 없습니다. 차단하면 그 사람의 말과 신청이 보이지 않습니다.');
    return h('div', { class: 'pp scroll', 'data-scroll': 'bl' }, state.blocks.map((n) => h('div', { class: 'pp-row' }, h('div', { class: 'pp-txt' }, h('b', null, n)),
      h('button', { class: 'btn small', onclick: () => net.send({ t: 'unblock', n }) }, '차단 풀기'))));
  }

  return {
    title: '사람들',
    head: () => tabs([['friend', '친구', state.friends.reqs.length || null], ['party', '파티', state.party ? state.party.m.length : null], ['guild', '문파', guildWaiting() || null], ['rank', '순위'], ['block', '차단', state.blocks.length || null]], tab, (k) => { tab = k; fresh(); ctx.refresh(); }),
    render: () => ({ friend: friend.render, party: renderParty, guild: guild.render, rank: renderRank, block: renderBlocks })[tab](),
    onEvent: (ev, m) => { if (ev === 'guild') guild.onEvent(m); },
    tick: fresh, tickMs: 6000,
  };
}

// ------------------------------------------------------------ 다른 플레이어
// target: { id?, name, classId?, lv? } — 채팅에서 눌렀으면 이름만 있다
export function playerPanel(ctx, target) {
  if (!target || !target.name) return null;
  const who = target.id ? { id: target.id } : { n: target.name };
  const cls = CLASSES[target.classId];
  let reporting = false;
  const memo = h('input', { type: 'text', class: 'txt', maxlength: 100, placeholder: '무슨 일이 있었나요? (선택)' });   // 다시 그려도 쓰던 글이 남게 한 번만 만든다
  return {
    title: '만난 사람', small: true,
    render() {
      const blocked = state.blocks.includes(target.name);
      const inParty = state.party?.m.some((x) => x.n === target.name);
      const full = state.party && state.party.m.length >= PARTY.max;
      const isFriend = state.friends.list.some((x) => x.n === target.name);
      const face = cls && target.look != null ? h('div', { class: 'ch-face', style: { '--cc': cls.color } }, playerPic(target.classId, target.look, target.name)) : badge(target.classId);
      const head = h('div', { class: 'ch-id' }, face,
        h('div', { class: 'ch-idtext' }, h('b', null, target.name), cls ? h('small', null, `Lv.${target.lv} ${cls.name}`) : null));
      if (reporting) {
        return h('div', { class: 'ply' }, head,
          h('p', { class: 'muted' }, h('b', null, '신고 '), '신고하면 이 사람이 최근에 한 말이 함께 전달됩니다. 까닭을 골라 주세요.'), memo,
          h('div', { class: 'ply-grid' }, REPORT_KINDS.map((k) => h('button', { class: 'btn small', onclick: () => { net.send({ t: 'report', ...who, kind: k.id, memo: memo.value.trim() }); ctx.close(); } }, k.name))),
          h('button', { class: 'btn small', onclick: () => { reporting = false; ctx.refresh(); } }, '뒤로'));
      }
      return h('div', { class: 'ply' }, head,
        h('div', { class: 'ply-grid' },
          h('button', { class: 'btn small', disabled: blocked, onclick: () => { ctx.close(); ctx.game?.app?.hud.openChat('w', target.name); } }, '귓속말'),
          h('button', { class: 'btn small', disabled: blocked || inParty || full, onclick: () => { net.send({ t: 'partyReq', ...who }); ctx.close(); } }, inParty ? '같은 파티' : '파티 초대'),
          isFriend ? null : h('button', { class: 'btn small', disabled: blocked, onclick: () => { net.send({ t: 'friendReq', ...who }); ctx.close(); } }, '친구 신청'),
          state.guild?.me >= 1 && !state.guild.m.some((x) => x.n === target.name) ? h('button', { class: 'btn small', disabled: blocked, onclick: () => { net.send({ t: 'guildInv', ...who }); ctx.close(); } }, '문파 초대') : null,
          target.id ? h('button', { class: 'btn small', disabled: blocked || !!state.duel, onclick: () => { net.send({ t: 'duelReq', id: target.id }); ctx.close(); } }, '결투 신청') : null,
          h('button', { class: 'btn small', onclick: () => { net.send(blocked ? { t: 'unblock', n: target.name } : { t: 'block', ...who }); ctx.close(); } }, blocked ? '차단 풀기' : '차단'),
          h('button', { class: 'btn small', onclick: () => { reporting = true; ctx.refresh(); } }, '신고')),
        target.id ? h('p', { class: 'muted small' }, `결투는 서로 동의해야 시작됩니다. 결투 중에는 죽지 않고, 체력이 1이 되면 승부가 나며, 결투로 잃은 체력은 돌아옵니다. ${DUEL.leash}m 넘게 멀어지면 끝납니다.`) : null);
    },
  };
}

// ------------------------------------------------------------ 오늘의 일 (임무 패널의 탭)
function rewards(r) {
  return h('div', { class: 'dl-rw' }, r.xp ? h('span', { class: 'chip xp' }, `경험치 ${fmt(r.xp)}`) : null, r.gold ? coin(r.gold) : null,
    (r.items || []).map(([id, n]) => h('span', { class: 'dl-it', title: ITEMS[id].name }, h('i', { html: itemIcon(id) }), `×${n}`)));
}
export const dailyReady = () => {
  const d = state.daily;
  let n = state.att?.can ? 1 : 0;
  if (d) { const qs = dailyOf(d); qs.forEach((q, i) => { if (d.p[i] >= q.obj.n && !d.c[i]) n++; }); if (qs.every((_, i) => d.c[i]) && !d.b) n++; }
  return n;
};
export function renderDaily(ctx) {
  const d = state.daily, att = state.att;
  if (!d) return h('p', { class: 'pn-empty' }, '불러오는 중…');
  const qs = dailyOf(d), done = d.c.filter(Boolean).length;
  const left = msToNextDay(serverNow()) / 60000;
  const claim = (i) => net.send({ t: 'dailyClaim', i });
  const today = att ? (att.can ? att.n : att.n - 1) : 0;
  const week = today - (today % 7);
  return h('div', { class: 'dl scroll', 'data-scroll': 'dl' },
    h('div', { class: 'dl-left' },
      h('h4', null, '오늘의 의뢰', h('small', null, `새 의뢰까지 ${Math.floor(left / 60)}시간 ${Math.floor(left % 60)}분`)),
      qs.map((q, i) => {
        const full = d.p[i] >= q.obj.n;
        return h('div', { class: 'dl-row' + (d.c[i] ? ' got' : '') + (q.out ? ' out' : '') },
          h('div', { class: 'dl-txt' }, h('b', null, q.name, q.out ? h('em', null, '나들이') : null), h('small', null, dailyLabel(q.obj)), bar(d.p[i] / q.obj.n, 'obj', `${Math.min(d.p[i], q.obj.n)} / ${q.obj.n}`), rewards(q.reward)),
          d.c[i] ? h('span', { class: 'dl-ok' }, '받음') : full ? h('button', { class: 'btn small gold', onclick: () => claim(i) }, '받기')
            : h('button', { class: 'btn small', onclick: () => ctx.game?.nav?.toDaily(i) }, '가기'));
      }),
      h('div', { class: 'dl-row bonus' + (d.b ? ' got' : '') },
        h('div', { class: 'dl-txt' }, h('b', null, '모두 끝내기'), bar(done / qs.length, 'obj', `${done} / ${qs.length}`), rewards(dailyBonus(d.lv))),
        d.b ? h('span', { class: 'dl-ok' }, '받음') : h('button', { class: 'btn small gold', disabled: done < qs.length, onclick: () => claim('bonus') }, '받기'))),
    h('div', { class: 'dl-right' },
      h('h4', null, '출석', h('small', null, att ? `${att.n}일째` : '')),
      h('div', { class: 'at-grid' }, ATTENDANCE.map((r, i) => {
        const n = week + i, got = att && n < att.n, now = att?.can && n === att.n;
        const id = r.items[0]?.[0];
        return h('div', { class: 'at' + (got ? ' got' : '') + (now ? ' now' : '') }, h('small', null, `${i + 1}일`),
          h('i', { html: id ? itemIcon(id) : uiIcon('coin') }), h('span', null, [r.gold ? `엽전 ${r.gold}` : null, ...r.items.map(([k, c]) => `${ITEMS[k].name} ${c}`)].filter(Boolean).join(', ')));
      })),
      h('button', { class: 'btn gold', disabled: !att?.can, onclick: () => net.send({ t: 'attClaim' }) }, att?.can ? '오늘 출석 보상 받기' : '오늘은 받았습니다')));
}
