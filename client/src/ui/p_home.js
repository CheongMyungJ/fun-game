// 우리 집 창: 집(아늑함·고쳐 짓기·문 여닫기·방명록), 동료 일, 텃밭, 가구 짓기. 집의 작업대를 만지면 만들기 화면이 열린다
import { josa } from '@shared/josa.js';
import { HOMES, OPEN, COZY, cozyOf, cozyRank, FURN, MAKE_IDS, STORE_MAX, CROPS, CROP_IDS, WATER, grown, ripeAt, canWater, JOBS, JOB_IDS, JOB_HOURS, KEEPSAKE, jobCount, jobGold, jobDone, jobLeft, NOTES } from '@shared/home.js';
import { MATES, MATE_IDS, bondRank } from '@shared/mates.js';
import { ITEMS } from '@shared/items.js';
import { LIFE_NAMES } from '@shared/constants.js';
import { state, serverNow, countItem } from '../state.js';
import { net } from '../net.js';
import { mineRoom, span, homeNews } from '../homeinfo.js';
import { h, bar, tabs, fmt, coin, confirmDialog } from './dom.js';
import { itemIcon, uiIcon } from './icons.js';
import { furnPic } from './portrait.js';
import { brewView } from './p_craftlife.js';
import { matePic } from './p_mates.js';
import { ago } from './p_friends.js';
import { craftView, costumeMirror } from './craft.js';

const send = (a, o) => net.send({ t: 'home', a, ...o });
const WHERE = { in: '방 안', out: '마당', any: '방·마당' };
const CATS = [['all', '모두', () => true], ['in', '방 안', (f) => f.at !== 'out'], ['out', '마당', (f) => f.at !== 'in'], ['lamp', '등불', (f) => f.lamp], ['do', '쓰는 것', (f) => f.use && f.use !== 'lamp' || f.station]];
const DOES = { sit: '앉아서 쉴 수 있습니다', play: '만지면 가락을 탑니다', lamp: '켜고 끌 수 있습니다', pet: '쓰다듬을 수 있습니다', ring: '흔들면 방울이 웁니다' };
const STATION = { cook: '집에서 음식을 만들 수 있습니다', sew: '집에서 옷을 지을 수 있습니다', forge: '집에서 장비를 만들 수 있습니다', clay: '집에서 그릇을 빚고 구울 수 있습니다', brew: '집에서 술과 장을 담글 수 있습니다' };
const WORK = { cook: '음식 만들기', sew: '옷 짓기', forge: '쇠 두드리기', brew: '담그기' };

// 재료 줄들
const needs = (gold, mats) => h('div', { class: 'ings' }, h('h4', null, '드는 것'),
  gold ? h('div', { class: 'ing' + (state.me.gold >= gold ? '' : ' lack') }, h('span', { class: 'ing-ico', html: uiIcon('coin') }), h('span', null, '엽전'), h('b', null, `${fmt(state.me.gold)} / ${fmt(gold)}`)) : null,
  Object.entries(mats).map(([id, n]) => h('div', { class: 'ing' + (countItem(id) >= n ? '' : ' lack') }, h('span', { class: 'ing-ico', html: itemIcon(id) }), h('span', null, ITEMS[id].name), h('b', null, `${countItem(id)} / ${n}`))));
const enough = (gold, mats, k = 1) => state.me.gold >= gold * k && Object.entries(mats).every(([id, n]) => countItem(id) >= n * k);

export function homePanel(ctx, arg = {}) {
  const app = ctx.game?.app, home = () => state.home;
  let tab = arg.tab || (homeNews().jobs ? 'jobs' : homeNews().ripe ? 'garden' : 'house');
  let mate = MATE_IDS.find((id) => state.home.jobs?.[id] && jobDone(state.home.jobs[id], serverNow())) || MATE_IDS.find((id) => state.mates.own[id]), job = MATES[mate] ? JOB_IDS.find((k) => JOBS[k].best === mate) || 'herb' : 'herb', hours = 4;
  let bed = arg.bed ?? 0, crop = 'ssuk', brew = null, cat = 'all', furn = arg.furn || MAKE_IDS[0], book = null, got = null;
  const { mirror, dropMirror } = costumeMirror(), craft = craftView(ctx, 'home', mirror);
  const go = () => { ctx.close(); app?.home.go(); };
  const goBtn = (cls = 'primary', text = '집으로 가기') => h('button', { class: 'btn ' + cls, onclick: go }, text);

  // ---------------------------------------------------------- 집이 아직 없을 때
  const none = () => h('div', { class: 'pn-empty' }, h('p', null, '아직 집이 없습니다.', h('br'), '범골 강가의 빈집을 손보는 목수 ‘대들보 영감’을 찾아가 보세요.', h('br'), 'Lv.6부터 집을 얻을 수 있습니다.'),
    h('button', { class: 'btn primary', onclick: () => ctx.game?.nav?.toNpc('carpenter_beomgol') }, '대들보 영감에게 가기'));

  // ---------------------------------------------------------- 집
  function house() {
    const H = home(), cur = HOMES[H.lv], next = HOMES[H.lv + 1], v = cozyOf(H), r = cozyRank(v), R = COZY[r], up = COZY[r + 1], here = mineRoom();
    const can = next && state.me.lv >= next.lv && enough(next.gold, next.mats);
    const raise = async () => { if (await confirmDialog({ title: `${next.name}으로 고쳐 짓기`, text: `엽전 ${fmt(next.gold)}과 재료가 듭니다. 놓아 둔 가구와 텃밭은 그대로입니다.`, ok: '고쳐 짓기' })) send('up'); };
    return h('div', { class: 'two hm-house' },
      h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'hm1' },
        h('h3', { class: 'hm-name' }, cur.name, h('small', null, cur.desc)),
        h('div', { class: 'hm-cozy' }, h('b', null, h('i', { html: uiIcon('hearth') }), R.name), bar(up ? (v - R.at) / (up.at - R.at) : 1, 'bond', up ? `아늑함 ${v} / ${up.at}` : `아늑함 ${v}`)),
        h('p', { class: 'hm-rest' }, `집에 들르면 ‘푹 쉼’을 얻습니다. ${R.min}분 동안 경험치 +${Math.round(R.xp * 100)}%`, up ? h('small', null, `다음 단계 ‘${up.name}’: ${up.min}분 동안 +${Math.round(up.xp * 100)}%`) : null),
        h('dl', { class: 'hz-stat' }, h('dt', null, '가구'), h('dd', null, `${H.items.length} / ${cur.max}`), h('dt', null, '밭이랑'), h('dd', null, `${H.beds.length}곳`)),
        h('div', { class: 'hm-open' }, h('span', null, '놀러 올 수 있는 사람'), h('div', { class: 'seg' }, OPEN.map((t, i) => h('button', { class: H.open === i ? 'on' : '', onclick: () => send('open', { v: i }) }, ['닫기', '친구', '친구·문파'][i]))))),
      h('div', { class: 'hz-acts' }, here
        ? [h('button', { class: 'btn primary', onclick: () => { ctx.close(); app?.home.decor.open(); } }, '꾸미기'), h('button', { class: 'btn', onclick: () => { ctx.close(); app?.home.out(); } }, '나가기')]
        : goBtn())),
      h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'hm2' },
        book ? guest() : next ? [h('h3', { class: 'hm-name' }, '고쳐 짓기', h('small', null, next.name)), h('p', { class: 'muted small' }, `${next.desc}. 가구 ${next.max}개, 밭이랑 ${next.beds}곳, 아늑함 +${next.cozy - cur.cozy}`), needs(next.gold, next.mats),
          state.me.lv < next.lv ? h('p', { class: 'id-warn' }, `레벨 ${next.lv}부터 고쳐 지을 수 있습니다.`) : null]
          : [h('h3', { class: 'hm-name' }, '더 고칠 곳이 없습니다'), h('p', { class: 'muted small' }, '대들보 영감이 평생 지은 집 가운데 가장 좋은 집입니다.')]),
      h('div', { class: 'hz-acts' }, h('button', { class: 'btn', onclick: () => { if (book) { book = null; ctx.refresh(); } else send('book'); } }, book ? '돌아가기' : '방명록 보기'),
        next && !book ? h('button', { class: 'btn gold', disabled: !can, onclick: raise }, '고쳐 짓기') : null)));
  }
  const guest = () => [h('h3', { class: 'hm-name' }, '방명록'), book.length ? h('ul', { class: 'hm-book' }, book.map((b) => h('li', null, h('b', null, b.n), h('span', null, b.w >= 0 && NOTES[b.w] ? NOTES[b.w] : '', b.help ? h('em', null, '텃밭을 돌봐 주었습니다') : null), h('small', null, ago(b.at))))) : h('p', { class: 'muted' }, '아직 다녀간 사람이 없습니다. 친구를 사귀어 집에 불러 보세요.')];

  // ---------------------------------------------------------- 동료 일
  function jobs() {
    const H = home(), now = serverNow(), own = MATE_IDS.filter((id) => state.mates.own[id]);
    if (!own.length) return h('div', { class: 'pn-empty' }, h('p', null, '일을 맡길 동료가 아직 없습니다.', h('br'), '동료 창에서 어디로 가면 만나는지 볼 수 있습니다.'), h('button', { class: 'btn primary', onclick: () => ctx.open('mates') }, '동료 보기'));
    if (!own.includes(mate)) mate = own[0];
    const j = H.jobs[mate], rank = bondRank(state.mates.own[mate].xp), M = MATES[mate], done = H.done[mate] || 0, keep = FURN['k_' + mate];
    const list = h('div', { class: 'hz-list scroll', 'data-scroll': 'hmj' }, own.map((id) => {
      const q = H.jobs[id], ok = q && jobDone(q, now);
      return h('button', { class: 'row' + (id === mate ? ' sel' : ''), onclick: () => { mate = id; got = null; if (!H.jobs[id]) job = JOB_IDS.find((k) => JOBS[k].best === id) || job; ctx.refresh(); } },
        h('i', { class: 'mt-pic' }, matePic(id)), h('span', { class: 'row-txt' }, h('b', null, MATES[id].name), h('small', { 'data-left': id }, ok ? h('em', { class: 'good' }, '돌아왔습니다') : q ? `${span(jobLeft(q, now))} 남음` : state.mates.on[0] === id ? '함께 다니는 중' : '쉬는 중')));
    }));
    const gift = h('div', { class: 'hm-keep' + (done >= KEEPSAKE ? ' on' : '') }, h('i', null, furnPic(keep.id)), h('span', null, h('b', null, done >= KEEPSAKE ? keep.name : '정표'), h('small', null, done >= KEEPSAKE ? `${josa(M.name, '이')} 준 선물입니다.` : `모두 ${KEEPSAKE}시간을 일하면 집에 놓을 선물을 하나 가져옵니다. (${Math.min(done, KEEPSAKE)}/${KEEPSAKE})`)));
    let main, acts;
    if (j) {
      const J = JOBS[j.k], ok = jobDone(j, now);
      main = [h('h3', { class: 'hm-name' }, J.name, h('small', null, `${j.h}시간`)), h('p', { class: 'mt-desc' }, `${josa(M.name, '이')} ${J.say}`), bar(1 - jobLeft(j, now) / (j.h * 3600e3), 'bond hm-jb', ok ? '일을 마치고 돌아왔습니다' : `${span(jobLeft(j, now))} 남음`),
        h('p', { class: 'muted small' }, ok ? '가져온 것을 받으면 다시 일을 맡기거나 함께 다닐 수 있습니다.' : '게임을 꺼 두어도 일을 계속합니다. 지금 불러들이면 일한 만큼만 가져오고, 조금 덜 가져옵니다.')];
      acts = ok ? h('button', { class: 'btn primary', onclick: () => send('jobEnd', { m: mate }) }, '가져온 것 받기')
        : h('button', { class: 'btn', onclick: async () => { if (await confirmDialog({ title: `${josa(M.name, '을')} 지금 부를까요?`, text: '일한 만큼에서 조금 덜 가져옵니다.', ok: '부르기' })) send('jobEnd', { m: mate }); } }, '지금 부르기');
    } else {
      const J = JOBS[job], life = state.life[J.life]?.lv || 1, n = jobCount(mate, job, hours, rank);
      main = [h('div', { class: 'hm-jobs' }, JOB_IDS.map((k) => h('button', { class: 'chip' + (k === job ? ' on' : ''), onclick: () => { job = k; got = null; ctx.refresh(); } }, JOBS[k].name, JOBS[k].best === mate ? h('em', null, '잘함') : null))),
        h('div', { class: 'seg hm-hours' }, JOB_HOURS.map((x) => h('button', { class: x === hours ? 'on' : '', onclick: () => { hours = x; ctx.refresh(); } }, `${x}시간`))),
        h('div', { class: 'hm-yield' }, h('b', null, '가져올 것'), job === 'trade' ? coin(jobGold(mate, hours, rank, state.me.lv)) : [h('span', null, `모두 ${n}개쯤`), h('div', { class: 'hm-ics' }, J.items.map(([id, lv]) => h('i', { class: life >= lv ? '' : 'dim', title: ITEMS[id].name, html: itemIcon(id) })))],
          job === 'trade' ? h('small', null, '레벨과 정이 높을수록 더 벌어 옵니다.') : h('small', null, `내 ${LIFE_NAMES[J.life]} 레벨(지금 ${life})이 높으면 귀한 것도 찾아옵니다.`)), gift,
        state.mates.on.includes(mate) ? h('p', { class: 'id-warn' }, `일을 맡기면 ${josa(M.name, '은')} 돌아올 때까지 함께 다니지 못합니다.`) : null];
      acts = h('button', { class: 'btn primary', onclick: () => { got = null; send('job', { m: mate, k: job, h: hours }); } }, '맡기기');
    }
    return h('div', { class: 'hz hm-job' }, list, h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'hmjd' }, got ? result() : main), h('div', { class: 'hz-acts' }, got ? h('button', { class: 'btn primary', onclick: () => { got = null; ctx.refresh(); } }, '확인') : acts)));
  }
  const result = () => [h('h3', { class: 'hm-name' }, `${josa(MATES[got.m].name, '이')} 가져온 것`),
    h('ul', { class: 'hm-got' }, got.gold ? h('li', null, h('i', { html: uiIcon('coin') }), h('b', null, `엽전 ${fmt(got.gold)}`)) : null, got.items.map((x) => h('li', null, h('i', { html: itemIcon(x.id) }), h('b', null, ITEMS[x.id].name), h('span', null, '×' + x.n))),
      got.gift ? h('li', { class: 'gift' }, h('i', null, furnPic(got.gift)), h('b', null, FURN[got.gift].name), h('span', null, '선물')) : null),
    got.gift ? h('p', { class: 'mt-desc' }, `“${FURN[got.gift].desc}” 집에서 ‘꾸미기’를 누르면 놓을 수 있습니다.`) : null, !got.items.length && !got.gold ? h('p', { class: 'muted' }, '너무 일찍 불러서 아직 가져온 것이 없습니다.') : null];

  // ---------------------------------------------------------- 텃밭
  function garden() {
    const H = home(), now = serverNow(), here = mineRoom(), b = H.beds[bed = Math.min(bed, H.beds.length - 1)], ripe = H.beds.some((x) => x && grown(x, now) >= 1), dry = H.beds.some((x) => x && canWater(x, now));
    const grid = h('div', { class: 'hm-beds' }, H.beds.map((x, i) => {
      const g = x ? grown(x, now) : 0;
      return h('button', { class: 'hm-bed' + (i === bed ? ' sel' : '') + (x ? '' : ' no') + (g >= 1 ? ' ripe' : ''), onclick: () => { bed = i; ctx.refresh(); } },
        x ? h('i', { html: itemIcon(CROPS[x.k].item) }) : h('i', { html: uiIcon('sprout') }), h('b', null, x ? CROPS[x.k].name : '빈 이랑'),
        x ? bar(g, 'grow') : h('small', null, '심을 수 있음'), x ? h('small', { 'data-bed': i }, g >= 1 ? '다 자람' : span(ripeAt(x) - now)) : null, x && canWater(x, now) ? h('u', { html: uiIcon('water') }) : null);
    }));
    let side, act;
    if (!b) {
      const lv = state.life.gather?.lv || 1, C = CROPS[crop];
      side = [h('div', { class: 'hm-crops' }, CROP_IDS.map((k) => h('button', { class: 'hm-crop' + (k === crop ? ' sel' : '') + (lv < CROPS[k].lv ? ' low' : ''), onclick: () => { crop = k; ctx.refresh(); } }, h('i', { html: itemIcon(CROPS[k].item) }), h('span', null, CROPS[k].name)))),
        h('p', { class: 'hm-crop-d' }, h('b', null, C.name), ` ${C.h < 1 ? '30분' : C.h + '시간'} 뒤에 ${C.n}개를 거둡니다. 두 번 물을 주면 절반 더 거두고, 가끔 두 배로 열립니다.`), lv < C.lv ? h('p', { class: 'id-warn' }, `채집 레벨 ${C.lv}부터 심을 수 있습니다. (지금 ${lv})`) : null];
      act = h('button', { class: 'btn primary', disabled: lv < C.lv || state.me.gold < C.gold, onclick: () => { const i = bed; send('sow', { i, k: crop }); const n = H.beds.findIndex((x, q) => !x && q !== i); if (n >= 0) bed = n; } }, '심기 ', coin(C.gold));
    } else {
      const g = grown(b, now), C = CROPS[b.k];
      side = [h('h3', { class: 'hm-name' }, C.name, h('small', null, g >= 1 ? '다 자랐습니다' : `${span(ripeAt(b) - now)} 남음`)), bar(g, 'grow', `${Math.floor(g * 100)}%`),
        h('p', { class: 'muted small' }, b.w >= WATER.max ? '물을 듬뿍 먹었습니다. 절반 더 거둡니다.' : g >= 1 ? '거둘 때입니다.' : canWater(b, now) ? '흙이 말랐습니다. 물을 주면 빨리 자랍니다.' : `물은 심은 뒤 한 번, 절반쯤 자란 뒤 한 번 줄 수 있습니다. (${b.w}/${WATER.max})`)];
      act = g >= 1 ? h('button', { class: 'btn primary', onclick: () => send('reap', { i: bed }) }, '거두기') : h('button', { class: 'btn primary', disabled: !canWater(b, now), onclick: () => send('water', { i: bed }) }, '물 주기');
    }
    return h('div', { class: 'two hm-garden' }, h('div', { class: 'scroll', 'data-scroll': 'hmg' }, grid),
      h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'hmgd' }, side, here ? null : h('p', { class: 'hm-away' }, '텃밭은 집에 가서 돌볼 수 있습니다.')),
        h('div', { class: 'hz-acts' }, here ? [act, dry ? h('button', { class: 'btn', onclick: () => send('water', { i: 'all' }) }, '모두 물 주기') : null, ripe ? h('button', { class: 'btn gold', onclick: () => send('reap', { i: 'all' }) }, '모두 거두기') : null] : goBtn())));
  }

  // ---------------------------------------------------------- 가구 짓기
  function make() {
    const H = home(), lv = state.life.craft?.lv || 1, ids = MAKE_IDS.filter((k) => CATS.find((c) => c[0] === cat)[2](FURN[k]));
    if (!ids.includes(furn)) furn = ids[0];
    const f = FURN[furn], put = H.items.filter((x) => x[0] === furn).length, kept = H.store[furn] || 0, ok = lv >= f.lv && enough(f.gold, f.mats) && kept < STORE_MAX;
    const cats = h('div', { class: 'mk-cats' }, CATS.map(([k, t]) => h('button', { class: 'chip' + (k === cat ? ' on' : ''), onclick: () => { cat = k; ctx.refresh(); } }, t)));
    return h('div', { class: 'two hm-make' }, h('div', { class: 'hm-left' }, cats, h('div', { class: 'hm-grid scroll', 'data-scroll': 'hmf' + cat }, ids.map((k) => {
      const q = FURN[k], n = (H.store[k] || 0) + H.items.filter((x) => x[0] === k).length;
      return h('button', { class: 'hm-f' + (k === furn ? ' sel' : '') + (lv < q.lv ? ' low' : ''), onclick: () => { furn = k; ctx.refresh(); } }, h('i', null, furnPic(k)), h('span', null, q.name), n ? h('em', null, n) : null);
    }))),
    h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'hmfd' },
      h('div', { class: 'hm-ftop' }, h('i', null, furnPic(furn)), h('div', null, h('h3', { class: 'hm-name' }, f.name), h('p', { class: 'mt-desc' }, f.desc), h('div', { class: 'hm-tags' }, h('span', { class: 'chip' }, WHERE[f.at]), h('span', { class: 'chip ok' }, `아늑함 +${f.c}`), put || kept ? h('span', { class: 'chip' }, `놓음 ${put} · 보관 ${kept}`) : null))),
      f.use || f.station ? h('p', { class: 'hm-does' }, f.station ? STATION[f.station] : DOES[f.use]) : null, needs(f.gold, f.mats), lv < f.lv ? h('p', { class: 'id-warn' }, `제작 레벨 ${f.lv}부터 만들 수 있습니다. (지금 ${lv})`) : null),
    h('div', { class: 'hz-acts' }, h('button', { class: 'btn gold', disabled: !ok, onclick: () => send('make', { k: furn }) }, '만들기'),
      mineRoom() ? h('button', { class: 'btn primary', onclick: () => { ctx.close(); app?.home.decor.open(); } }, '꾸미기') : goBtn('', '집으로 가기'))));
  }

  const TABS = () => { const n = homeNews(); return tab === 'work' ? [] : [['house', '집'], ['jobs', '동료 일', n.jobs || null], ['garden', '텃밭', n.ripe || null], ['furn', '가구 짓기']]; };
  return {
    get title() { return tab === 'work' ? WORK[arg.station] : '우리 집'; },
    tickMs: 20000,
    head() { return state.home.lv && tab !== 'work' ? [tabs(TABS(), tab, (k) => { tab = k; got = null; ctx.refresh(); })] : []; },
    tick() { if (tab === 'jobs' || tab === 'garden') ctx.refresh(); },
    onEvent(ev, m) {
      if (ev === 'craftOk') ctx.notice(`${ITEMS[m.item]?.name || '물건'} ${m.n > 1 ? '×' + m.n + ' ' : ''}완성!`, 'good');
      if (ev !== 'home') return;
      if (m.s === 'made') ctx.notice(`${FURN[m.k].name} 완성! 보관함에 넣어 두었습니다.`, 'good');
      if (m.s === 'job') { got = m; mate = m.m; tab = 'jobs'; app?.sfx.play('chest'); }
      if (m.s === 'book') { book = m.list; tab = 'house'; }
    },
    destroy() { dropMirror(); brew?.destroy(); },
    render() {
      if (tab === 'work') return arg.station === 'brew' ? (brew ||= brewView(ctx, 'home')).render() : craft(arg.station);
      if (!state.home.lv) return none();
      return tab === 'jobs' ? jobs() : tab === 'garden' ? garden() : tab === 'furn' ? make() : house();
    },
  };
}

// 놀러 간 집에서 방명록에 남길 말을 고르는 창
export function homeNotePanel(ctx) {
  return {
    title: `${state.room?.n || ''}의 방명록`, small: true,
    render: () => h('div', { class: 'hm-notes' }, NOTES.map((t, i) => h('button', { class: 'btn', onclick: () => { send('note', { w: i }); ctx.close(); } }, t)), h('p', { class: 'muted small' }, '하루에 한 번 남길 수 있습니다.')),
  };
}
