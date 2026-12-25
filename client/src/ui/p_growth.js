// 무공(단련·비결·심신 수련) 패널과 업적·칭호 패널
import { state } from '../state.js';
import { josa } from '@shared/josa.js';
import { net } from '../net.js';
import { SKILLS, getAction, kitOf } from '@shared/classes.js';
import { AWAKEN, SWAP } from '@shared/awaken.js';
import { DODGE, COMBAT, SPIRIT, MAX_LEVEL } from '@shared/constants.js';
import { TRAITS, TRAIT_RANK, RANK_MAX, PASSIVES, PASSIVE_MAX, TWIN, twinMax, twinUsed, traitNames, skillsOf, rankOf, traitOf, pointsLeft, pointsSpent, resetCost, resolveAction, rankGain } from '@shared/growth.js';
import { DEEDS, DEED_BY_ID, DEED_GROUPS } from '@shared/deeds.js';
import { OPTIONS } from '@shared/gear.js';
import { ITEMS } from '@shared/items.js';
import { h, fmt, bar, coin, tabs, confirmDialog } from './dom.js';
import { itemIcon } from './icons.js';
import { mark } from './marks.js';
import { skillArt, hasArt } from './skillart.js';
import { insightView, insightHead } from './p_hunt.js';
import { insightLeft, insightOpen } from '@shared/insight.js';

const round = (v, k = 10) => Math.round(v * k) / k;
const pips = (n, max) => h('span', { class: 'pips' }, Array.from({ length: max }, (_, i) => h('i', { class: i < n ? 'on' : '' })));

// 능력 배율을 사람이 읽는 말로: { atk: 0.02 } → '공격력 +2%'
export const modText = (mods) => Object.entries(mods || {}).filter(([, v]) => v).map(([k, v]) => (k === 'regen' ? `초당 체력 +${v}` : `${OPTIONS[k]?.name || k} +${round(v * 100)}%`)).join(', ');

// ------------------------------------------------------------ 무공
// 기술 하나의 수치. 여러 번 맞는 기술은 모두 맞았을 때의 합
function skillNumbers(a) {
  const out = {};
  const power = a.hits.reduce((s, x) => s + x.mult * (x.n || 1), 0);
  if (power) out['피해 합계'] = [Math.round(power * 100), '%'];
  if (a.ult) out['쓰는 기세'] = [a.rage, '']; else { out['재사용 대기'] = [round(a.cd), '초', true]; out['쓰는 내공'] = [a.mp, '', true]; }
  const t = a.art;
  if (t?.mult) out[{ parry: '되받아치는 피해', orbs: '칼 한 자루 피해', trap: '덫 피해', hawk: '쪼는 피해', well: '한 번 피해', decoy: '터지는 피해', pin: '한 번 피해', twister: '한 번 피해', bloom: '한 번 피해' }[t.k] || '피해'] = [Math.round(t.mult * 100), '%'];
  if (t?.n) out[{ twister: '회오리', link: '묶는 적' }[t.k] || '칼 수'] = [t.n, { twister: '개', link: '마리' }[t.k] || '자루'];
  if (t?.keep) out['모으는 피해'] = [Math.round(t.keep * 100), '%'];
  if (t?.share) out['나누는 피해'] = [Math.round(t.share * 100), '%'];
  if (t?.slow) out['느려짐'] = [Math.round(t.slow * 100), '%'];
  if (t?.dur) out['이어지는 시간'] = [round(t.dur), '초'];
  if (t?.cut) out['받는 피해 감소'] = [Math.round(t.cut * 100), '%'];
  const stun = Math.max(0, t?.stun || 0, ...a.hits.map((x) => x.stun || 0));
  if (stun) out['기절'] = [round(stun), '초'];
  if (a.buff) out[a.buff.name] = [round(a.buff.dur), '초'];
  if (a.heal) out['체력 회복'] = [Math.round(a.heal * 100), '%'];
  return out;
}
// 지금 → 다음 단의 차이를 함께 보여 준다
function numberRows(now, next) {
  return h('div', { class: 'id-stats' }, Object.entries(now).map(([label, [v, unit, less]]) => {
    const to = next?.[label]?.[0], d = to == null ? 0 : round(to - v);
    return h('div', null, h('span', null, label), h('b', null, v + unit), d ? h('i', { class: (less ? d < 0 : d > 0) ? 'up' : 'down' }, `➜ ${to}${unit}`) : null);
  }));
}

export function skillsPanel(ctx, arg) {
  let view = arg === 'insight' && insightOpen(state.me.lv, state.ins) ? 'ins' : 'sk';
  let sel = null, two = null;      // two: 보고 있는 무기(0 첫 무기, 1 둘째 무기)
  const up = (id) => net.send({ t: 'skUp', id });

  // 쌍비결: 5단에 이른 기술에 두 비결을 함께 얹는다
  function twinRow(id, rank, trait) {
    const lv = state.me.lv, most = twinMax(lv), used = twinUsed(state.sk), on = trait === 3; if (rank < TRAIT_RANK || (lv < TWIN.lv[0] - 5 && !on)) return null;
    const why = on ? '두 비결이 함께 듣습니다. 한쪽을 누르면 그것만 남습니다.' : !most ? `레벨 ${TWIN.lv[0]}에 하나, ${TWIN.lv[1]}에 하나 더 얻습니다.` : rank < TWIN.rank ? `${TWIN.rank}단까지 단련한 기술에 얹습니다.` : used >= most ? `${most}개를 모두 쓰고 있습니다. 다른 기술에서 하나를 풀어 주세요.` : `두 비결을 함께 씁니다. ${most - used}개 남았습니다.`;
    return h('button', { class: 'trait twin' + (on ? ' on' : !most || rank < TWIN.rank || used >= most ? ' shut' : ''), disabled: on || !most || rank < TWIN.rank || used >= most, onclick: () => net.send({ t: 'skTrait', id, v: 3 }) }, h('b', null, '쌍비결', on ? h('em', null, '쓰는 중') : null), h('span', null, why));
  }
  function detailSkill(id) {
    const me = state.me, s = SKILLS[id], sk = state.sk;
    const rank = rankOf(sk, id), trait = traitOf(sk, id), left = pointsLeft(me.lv, sk);
    const shut = s.two && !me.awk?.on, locked = me.lv < s.lv || shut, full = rank >= RANK_MAX;
    const now = skillNumbers(resolveAction(me.classId, id, rank, trait));
    const next = full ? null : skillNumbers(resolveAction(me.classId, id, rank + 1, trait));
    return h('div', { class: 'side' },
      h('div', { class: 'side-main scroll', 'data-scroll': 'skd' },
        h('div', { class: 'sk-head' },
          h('div', { class: 'glyph art', html: skillArt(s.id) }),
          h('div', null, h('b', null, s.name), s.ult ? h('span', { class: 'chip bad' }, '필살기') : null, h('small', null, `${rank}단`), pips(rank, RANK_MAX))),
        h('p', { class: 'id-desc' }, s.desc),
        numberRows(now, locked ? null : next),
        TRAITS[id] ? h('div', { class: 'traits' },
          h('h4', null, '비결', h('small', null, rank < TRAIT_RANK ? `${TRAIT_RANK}단이 되면 하나를 고릅니다` : trait ? '언제든 바꿀 수 있습니다' : '하나를 고르세요')),
          TRAITS[id].map((t, i) => {
            const on = trait === i + 1 || trait === 3, shut = rank < TRAIT_RANK;
            return h('button', { class: 'trait' + (on ? ' on' : '') + (shut ? ' shut' : ''), disabled: shut || trait === i + 1, onclick: () => net.send({ t: 'skTrait', id, v: i + 1 }) },
              h('b', null, t.name, on ? h('em', null, '쓰는 중') : null), h('span', null, t.desc));
          }), twinRow(id, rank, trait)) : null),
      h('div', { class: 'buybar-row' },
        h('span', { class: 'muted small' }, shut ? '각성하면 익힙니다.' : locked ? `레벨 ${s.lv}에 익힙니다.` : full ? '끝까지 단련했습니다.' : `한 단마다 ${rankGain(id)}`),
        locked || full ? null : h('button', { class: 'btn gold', disabled: left < 1, onclick: () => up(id) }, left < 1 ? '점수 부족' : '단련 (1점)')));
  }
  function detailPassive(id) {
    const p = PASSIVES[id], n = state.sk.p[id] || 0, left = pointsLeft(state.me.lv, state.sk), full = n >= PASSIVE_MAX;
    const times = (k) => modText(Object.fromEntries(Object.entries(p.mods).map(([key, v]) => [key, v * k])));
    return h('div', { class: 'side' },
      h('div', { class: 'side-main scroll', 'data-scroll': 'skd' },
        h('div', { class: 'sk-head' }, h('div', { class: 'glyph art', html: skillArt('p_' + id) }), h('div', null, h('b', null, p.name), h('small', null, `${n}단`), pips(n, PASSIVE_MAX))),
        h('p', { class: 'id-desc' }, `한 단마다 ${p.desc}. 언제나 저절로 듣습니다.`),
        h('div', { class: 'id-stats' },
          h('div', null, h('span', null, '지금'), h('b', null, n ? times(n) : '없음')),
          full ? null : h('div', null, h('span', null, '다음 단'), h('b', { class: 'good' }, times(n + 1))))),
      h('div', { class: 'buybar-row' }, h('span', { class: 'muted small' }, full ? '끝까지 닦았습니다.' : ''),
        full ? null : h('button', { class: 'btn gold', disabled: left < 1, onclick: () => up(id) }, left < 1 ? '점수 부족' : '수련 (1점)')));
  }
  function detailBasics() {
    const cls = kitOf(state.me.classId, state.me.two), w = AWAKEN[state.me.classId], para = (seal, name, text) => h('div', { class: 'basic' }, h('b', null, h('i', { html: mark(seal) }), name), h('p', null, text));
    return h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'skd' },
      para('c_' + state.me.classId, '기본 공격', `이어서 누르면 ${cls.basic.length}번까지 이어지고 마지막 타격이 가장 강합니다. 맞힐 때마다 기세가 오릅니다.`),
      para('dodge', '회피', `지구력 ${DODGE.cost}을 써서 누른 방향으로 몸을 날립니다. 움직이는 동안에는 맞지 않습니다.`),
      para('eye', '간파', `공격을 맞기 바로 전에 구르면 간파입니다. 지구력을 돌려받고 기세가 크게 오르며, ${COMBAT.counterSec}초 동안 공격력이 ${COMBAT.counterAtk * 100}% 오릅니다.`),
      para('cut', '맥 끊기', '푸른 빛으로 힘을 모으는 큰 기술은 도중에 끊을 수 있습니다. 기절시키거나 세게 밀쳐 내는 기술을 맞히거나, 등 뒤를 기술로 찌르세요.'),
      para('back', '배후', `등 뒤에서 때리면 피해가 ${Math.round((COMBAT.backDmg - 1) * 100)}% 늘고, 앞을 막는 몬스터도 막지 못합니다.`),
      para('janggu', '신명', `간파, 되받아치기, 맥 끊기, 등 뒤 마무리를 할 때마다 신명이 오릅니다. 한 겹마다 경험치와 엽전이 ${SPIRIT.xp * 100}% 늘고 좋은 장비가 잘 나옵니다. 자동사냥으로는 오르지 않습니다.`),
      para('w_' + w.weapon, '무기 바꾸기', `각성하면 싸우는 도중에 ${josa(w.first, '과')} ${josa(w.wname, '을')} 바꿔 쥘 수 있습니다. 휘두르던 동작을 끊고 바로 들어가며, 바꾼 뒤 ${SWAP.flow}초 동안 기술 피해가 ${SWAP.bonus * 100}% 오릅니다.`),
      para('flame', '기세와 필살기', `레벨 ${COMBAT.rageLv}부터 싸울수록 기세가 찹니다. 가득 차면 필살기를 쓸 수 있습니다.`),
      para('crack', '자세 무너뜨리기', '정예와 우두머리는 체력 아래에 자세 막대가 있습니다. 계속 몰아쳐 막대를 비우면 쓰러져서 한동안 움직이지 못하고, 그동안 피해를 30% 더 입습니다.')));
  }

  return {
    title: '무공',
    head() {
      const seg = insightOpen(state.me.lv, state.ins) ? tabs([['sk', '기술', pointsLeft(state.me.lv, state.sk) || null], ['ins', '깨달음', insightLeft(state.ins) || null]], view, (k) => { view = k; ctx.refresh(); }) : null;
      if (view === 'ins') return [seg, ...insightHead()];
      const left = pointsLeft(state.me.lv, state.sk), spent = pointsSpent(state.sk), cost = resetCost(state.me.lv);
      return [
        seg,
        h('span', { class: 'pn-count' }, '남은 점수 ', h('b', { class: left ? 'pt on' : 'pt' }, left)),
        h('button', {
          class: 'btn small', disabled: !spent, onclick: async () => {
            if (await confirmDialog({ title: '처음부터 다시', text: `엽전 ${fmt(cost)}을 내고 단련과 수련에 쓴 점수 ${spent}점을 모두 되돌립니다.`, ok: '되돌리기' })) net.send({ t: 'skReset' });
          },
        }, '되돌리기'),
      ];
    },
    render() {
      if (view === 'ins') return insightView(ctx);
      const me = state.me, sk = state.sk, left = pointsLeft(me.lv, sk), all = skillsOf(me.classId), awk = !!me.awk?.on, w = AWAKEN[me.classId];
      if (two === null) two = me.two || 0;
      const ids = all.filter((id) => !!SKILLS[id].two === !!two);
      if (!sel || (SKILLS[sel] && !ids.includes(sel))) sel = ids.find((id) => me.lv >= SKILLS[id].lv && rankOf(sk, id) >= TRAIT_RANK && TRAITS[id] && !traitOf(sk, id)) || ids[0];
      const row = (id, sign, color, name, sub, extra, cls) => h('button', { class: 'row sk-item' + (sel === id ? ' sel' : '') + (cls || ''), onclick: () => { sel = id; ctx.refresh(); } },
        h('span', { class: 'glyph mini' + (hasArt(sign) ? ' art' : ''), style: { '--gc': color }, html: hasArt(sign) ? skillArt(sign) : mark(sign) }), h('span', { class: 'row-txt' }, h('b', null, name), sub), extra || null);
      const plus = (id, ok) => (ok && left > 0 ? h('span', { class: 'plus', role: 'button', 'aria-label': '올리기', onclick: (e) => { e.stopPropagation(); sel = id; up(id); ctx.refresh(); } }, '+') : null);
      return h('div', { class: 'two sk2' },
        h('div', { class: 'row-list scroll', 'data-scroll': 'skl' },
          tabs([[0, w.first], [1, w.wname]], two, (k) => { two = k; sel = null; ctx.refresh(); }, 'wide'),
          h('h4', null, '기술', left ? null : h('small', null, me.lv < MAX_LEVEL ? '레벨이 오르면 1점씩 얻습니다' : '')),
          ids.map((id) => {
            const s = SKILLS[id], shut = s.two && !awk, locked = me.lv < s.lv || shut, r = rankOf(sk, id), t = traitOf(sk, id);
            return row(id, id, s.fx?.color || '#8a8a8a', s.name,
              locked ? h('small', null, shut ? '각성하면 익힘' : `Lv.${s.lv}에 익힘`) : h('small', null, pips(r, RANK_MAX), t ? traitNames(id, t) : r >= TRAIT_RANK && TRAITS[id] ? h('u', null, '비결을 고르세요') : null),
              plus(id, !locked && r < RANK_MAX), locked ? ' low' : '');
          }),
          h('h4', null, '심신 수련'),
          Object.entries(PASSIVES).map(([id, p]) => { const n = sk.p[id] || 0; return row(id, 'p_' + id, '#2f8f83', p.name, h('small', null, pips(n, PASSIVE_MAX)), plus(id, n < PASSIVE_MAX)); }),
          h('h4', null, '알아 두기'),
          row('basics', 'fist', '#8a7a66', '싸움의 기본', h('small', null, '간파 · 기세 · 자세'))),
        sel === 'basics' ? detailBasics() : PASSIVES[sel] ? detailPassive(sel) : getAction(me.classId, sel) ? detailSkill(sel) : detailBasics());
    },
  };
}

// ------------------------------------------------------------ 업적
const deedDone = (d) => (state.deeds.cnt[d.key] || 0) >= d.n;
const deedReady = (d) => deedDone(d) && !state.deeds.got.includes(d.id);

export function deedsPanel(ctx) {
  let tab = DEED_GROUPS.find((g) => DEEDS.some((d) => d.group === g && deedReady(d))) || DEED_GROUPS[0];
  function renderGroup() {
    // 받을 수 있는 것 → 하는 중 → 받은 것
    const rank = (d) => (deedReady(d) ? 0 : state.deeds.got.includes(d.id) ? 2 : 1);
    return h('div', { class: 'deeds scroll', 'data-scroll': 'dd' + tab }, DEEDS.filter((d) => d.group === tab).sort((a, b) => rank(a) - rank(b)).map((d) => {
      const v = Math.min(d.n, state.deeds.cnt[d.key] || 0), got = state.deeds.got.includes(d.id), ready = deedReady(d);
      return h('div', { class: 'deed' + (got ? ' got' : ready ? ' ready' : '') },
        h('div', { class: 'deed-txt' },
          h('b', null, d.name), h('small', null, d.desc), bar(v / d.n, 'obj', `${fmt(v)} / ${fmt(d.n)}`),
          h('div', { class: 'dl-rw' }, d.reward.gold ? coin(d.reward.gold) : null,
            d.reward.items.map(([id, n]) => h('span', { class: 'dl-it' }, h('i', { html: itemIcon(id) }), `${ITEMS[id].name} ×${n}`)),
            d.title ? h('span', { class: 'chip title' }, `칭호 「${d.title.name}」`) : null)),
        got ? h('span', { class: 'dl-ok' }, '받음') : ready ? h('button', { class: 'btn small gold', onclick: () => net.send({ t: 'deed', id: d.id }) }, '받기') : null);
    }));
  }
  function renderTitles() {
    const list = DEEDS.filter((d) => d.title), cur = state.deeds.title;
    return h('div', { class: 'deeds scroll', 'data-scroll': 'ddt' },
      h('p', { class: 'muted small wide' }, '칭호는 이름 위에 보이고, 달고 있는 동안만 힘을 줍니다.'),
      list.map((d) => {
        const own = state.deeds.got.includes(d.id), on = cur === d.id;
        return h('div', { class: 'deed' + (on ? ' ready' : own ? '' : ' got') },
          h('div', { class: 'deed-txt' }, h('b', { class: 'ttl' }, `「${d.title.name}」`), h('small', null, own ? modText(d.title.mods) : `${modText(d.title.mods)} · 업적 「${d.name}」`)),
          own ? h('button', { class: 'btn small' + (on ? '' : ' gold'), onclick: () => net.send({ t: 'title', id: on ? '' : d.id }) }, on ? '떼기' : '달기') : h('span', { class: 'dl-ok muted' }, '없음'));
      }));
  }
  return {
    title: '업적',
    head: () => [
      tabs([...DEED_GROUPS.map((g) => [g, g, DEEDS.filter((d) => d.group === g && deedReady(d)).length || null]), ['title', '칭호']], tab, (k) => { tab = k; ctx.refresh(); }),
      h('span', { class: 'pn-count' }, `${state.deeds.got.length} / ${DEEDS.length}`),
    ],
    render: () => (tab === 'title' ? renderTitles() : renderGroup()),
  };
}
export const titleName = (id) => DEED_BY_ID[id]?.title?.name || '';
