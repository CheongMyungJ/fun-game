// 도술 창: 배운 둔갑, 부적 무늬와 연습, 찾아낸 숨은 자리
import { FORMS, FORM_IDS, SECRETS, SECRET_KINDS, PERKS, secretsOf } from '@shared/forms.js';
import { PATTERNS, PATTERN_IDS, CHAINS, INK, guide } from '@shared/talisman.js';
import { QUESTS } from '@shared/quests.js';
import { areaAt } from '@shared/world.js';
import { state } from '../state.js';
import { h, tabs } from './dom.js';
import { skillArt } from './skillart.js';
import { uiIcon } from './icons.js';

const teach = (f) => QUESTS.find((q) => q.reward.form === f), GRANNY = 'granny_beomgol';
const KEYS = {
  beom: [['발톱', '이어서 할퀸다'], ['덮치기', '멀리서 뛰어들어 내리찍는다'], ['할퀴어 찢기', '둘레를 휩쓴다'], ['포효', '적을 얼어붙게 한다'], ['뛰어오르기', '표시된 자리로 뛰어오른다']],
  su: [['잠수', '누르는 동안 물 밑으로 내려간다'], ['떠오르기', '물 위로 올라온다'], ['줍기', '조개 곁에서 누른다']],
  du: [['날갯짓', '누를 때마다 솟는다. 누르고 있으면 이어서 친다'], ['내려앉기', '누르는 동안 빠르게 내려간다'], ['막대', '미는 쪽으로 미끄러진다']],
  yeo: [['냄새 맡기', '묻힌 것과 여우굴이 있는 쪽을 알아낸다'], ['홀리기', '둔갑을 풀며 둘레의 요괴를 넋 나가게 한다'], ['파기', '냄새가 끝나는 곳에서 누른다']],
};
const pathOf = (id) => guide(id, 60).map(([x, y], i) => `${i ? 'L' : 'M'}${(8 + x * 84).toFixed(1)} ${(8 + y * 84).toFixed(1)}`).join('');
const shape = (id) => `<svg viewBox="0 0 100 100"><path d="${pathOf(id)}" fill="none" stroke="var(--c)" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" opacity=".32"/><path d="${pathOf(id)}" fill="none" stroke="var(--c)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="${pathOf(id)}" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export function dosulPanel(ctx, arg) {
  let tab = arg?.tab || (state.dos.f.length || !state.dos.tal ? 'form' : 'tal'), sel = state.dos.f[0] || 'beom';
  const go = (id) => { ctx.close(); ctx.game.nav.toNpc(id); }, toGranny = () => h('button', { class: 'btn small gold', onclick: () => go(GRANNY) }, '묘한 할미에게');

  function forms() {
    const F = FORMS[sel], own = state.dos.f.includes(sel), q = teach(sel), cur = ctx.game.forms.id === sel, can = !state.run && !state.room && !state.duel;
    return h('div', { class: 'two dz' },
      h('div', { class: 'row-list scroll', 'data-scroll': 'dzf' }, FORM_IDS.map((id) => { const f = FORMS[id], has = state.dos.f.includes(id); return h('button', { class: 'row dz-row' + (sel === id ? ' sel' : '') + (has ? '' : ' low'), onclick: () => { sel = id; ctx.refresh(); } }, h('i', { class: 'dz-ic', html: skillArt('f_' + id) }), h('span', { class: 'row-txt' }, h('b', null, f.name), h('small', null, has ? f.line : `Lv.${teach(id)?.lv ?? f.lv} 임무 「${teach(id)?.name}」`))); })),
      h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'dzd' },
        h('div', { class: 'dz-hd', style: { '--c': F.color } }, h('i', { html: skillArt('f_' + sel) }), h('div', null, h('h3', null, F.name), h('p', null, F.line))),
        h('ul', { class: 'dz-ds' }, F.desc.map((t) => h('li', null, t))),
        h('h4', null, '단추'), h('dl', { class: 'dz-keys' }, KEYS[sel].flatMap(([a, b]) => [h('dt', null, a), h('dd', null, b)]))),
      h('div', { class: 'dz-acts' }, own ? h('button', { class: 'btn primary', disabled: !can, onclick: () => { ctx.close(); ctx.game.forms.ask(cur ? '' : sel); } }, cur ? '사람으로 돌아오기' : `${F.name}으로 둔갑`.replace('여우으로', '여우로').replace('두루미으로', '두루미로').replace('수달으로', '수달로'))
        : [h('span', { class: 'muted small' }, `임무 「${q?.name}」을 마치면 배웁니다`), toGranny()])));
  }

  function tals() {
    const lv = state.me.lv, tal = state.dos.tal;
    return h('div', { class: 'dz-tal scroll', 'data-scroll': 'dzt' },
      h('div', { class: 'dz-lead' }, h('p', null, tal ? `붓 단추를 누르면 둘레의 적이 느려집니다. 5초 안에 무늬를 한 번에 그으세요. 잘 그릴수록 셉니다. 먹은 ${INK.sec}초에 한 장씩 찹니다.` : '묘한 할미에게 부적 그리기를 배울 수 있습니다. 범골 서쪽 언덕 아래에 삽니다.'), tal ? h('button', { class: 'btn primary', onclick: () => { ctx.close(); ctx.game.brush.train('fire'); } }, h('i', { html: uiIcon('brush') }), '연습하기') : toGranny()),
      h('div', { class: 'dz-pats' }, PATTERN_IDS.map((id) => { const P = PATTERNS[id], ok = tal && lv >= P.lv; return h('button', { class: 'dz-pat' + (ok ? '' : ' low'), style: { '--c': P.color }, disabled: !tal, onclick: () => { ctx.close(); ctx.game.brush.train(id); } }, h('i', { html: shape(id) }), h('span', null, h('b', null, P.name, lv >= P.lv ? null : h('u', null, `Lv.${P.lv}`)), h('small', null, P.desc))); })),
      h('h4', null, '겹부적', h('small', null, '한 장을 쓰고 9초 안에 이어 그리면 일어납니다')),
      h('div', { class: 'dz-chains' }, Object.entries(CHAINS).map(([k, c]) => { const [a, b] = k.split('>'); return h('div', null, h('span', { class: 'dz-pair' }, h('i', { style: { '--c': PATTERNS[a].color }, html: shape(a) }), '→', h('i', { style: { '--c': PATTERNS[b].color }, html: shape(b) })), h('span', null, h('b', { style: { color: c.color } }, c.name), h('small', null, c.desc))); })));
  }

  function spots() {
    const got = state.dos.s, n = got.length;
    return h('div', { class: 'dz-spots scroll', 'data-scroll': 'dzs' },
      h('div', { class: 'dz-perks' }, PERKS.map((p) => h('div', { class: n >= p.n ? 'on' : '' }, h('em', null, `${Math.min(n, p.n)} / ${p.n}`), h('b', null, p.name), h('small', null, p.desc)))),
      Object.entries(SECRET_KINDS).map(([k, K]) => { const list = secretsOf(k), c = list.filter((s) => got.includes(s.id)).length; return [
        h('h4', null, K.name, h('small', null, `${c} / ${list.length}${K.form ? ` · ${FORMS[K.form].name}` : ' · 부적'}`)),
        h('div', { class: 'dz-list' }, list.map((s) => (got.includes(s.id) ? h('div', { class: 'on' }, h('b', null, s.name), h('small', null, s.text)) : h('div', null, h('b', null, k === 'tal' && state.dos.tal ? `${PATTERNS[s.pat].name} 무늬가 어울리는 자리` : '아직 모르는 자리'), h('small', null, `${areaAt(s.x, s.z)?.name || '들판'} 근처${s.night ? ', 밤에만' : ''}`))))) ]; }));
  }
  return {
    title: '도술',
    head: () => [tabs([['form', '둔갑'], ['tal', '부적'], ['spot', '숨은 자리']], tab, (k) => { tab = k; ctx.refresh(); }), tab === 'spot' ? h('span', { class: 'pn-count' }, `${state.dos.s.length} / ${SECRETS.length}`) : ''],
    render: () => (tab === 'form' ? forms() : tab === 'tal' ? tals() : spots()),
  };
}
