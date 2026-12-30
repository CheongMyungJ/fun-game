// 대화 장면: 카메라가 인물 앞으로 다가가고(game.js _talk), 아래쪽 말상자에 말이 한 글자씩 나온다.
// 임무는 여기서 바로 맡고 마치며, 상점·제작 같은 일은 고르면 그 창(p_npc.js)이 열린다.
import './talk.css';
import { state } from '../state.js';
import { net } from '../net.js';
import { NPC_BY_ID, npcPlace, FERRY } from '@shared/world.js';
import { h } from './dom.js';
import { typing } from './typing.js';
import { mark } from './marks.js';
import { uiIcon } from './icons.js';
import { npcMenu, GREET, MAX_ACTIVE } from './p_npc.js';
import { rewardRow, objectiveRows, doneText } from './p_info.js';
import { tryLook, newDressView } from './p_dress.js';
import { ITEMS } from '@shared/items.js';
import { dressable } from '@shared/looks.js';
import { itemTile } from './dom.js';

// 첫인사에 섞는 말들
const CHAT = {
  elder: ['이 늙은이가 젊었을 적엔 저 언덕에 범이 살았지. 사람을 해치지 않는 범이었네.', '마을에 등불이 켜지면 마음이 놓이네. 자네 덕이야.'],
  tavern: ['막 솥을 열었어요. 냄새 좋지요?', '먼 길 다녀왔지요? 여기 앉아 숨 좀 돌려요.'],
  judge: ['모래판에 오르면 벼슬도 재산도 다 두고 오는 게요. 남는 건 솜씨뿐이지!', '맞는 것이 부끄러운 게 아니오. 북이 울릴 때까지 달아나기만 하는 것이 부끄러운 게요!', '구경꾼이 숨을 죽이면 잘 싸우는 것이고, 하품을 하면… 흠, 말 안 하겠소.'],
  smith: ['쇠는 거짓말을 안 해. 두드린 만큼 단단해지지.', '날이 상했으면 이리 내보게.'],
  merchant: ['오늘 아침에 들어온 물건입니다. 손때도 안 묻었어요!', '흥정은 조금만, 웃음은 많이! 어서 오세요.'],
  trader: ['바람이 바뀌면 값도 바뀌는 법이지요.', '나루에서 짐이 들어왔습니다. 시세부터 보시지요.'],
  villager_f: ['빨래가 잘 마르는 날이에요. 이런 날은 기분도 좋아요.', '아이들이 당신 이야기를 자주 해요.'],
  fisher: ['물속은 급한 사람한테 아무것도 안 내주지.', '찌를 보게. 물이 먼저 말을 거네.'],
  warrior: ['칼을 뽑았으면 망설이지 마라.', '언덕 쪽 바람이 심상치 않다. 조심해라.'],
  shaman: ['방울 소리가 맑습니다. 좋은 일이 있으시겠어요.', '어젯밤 꿈에 흰 범이 물을 마시고 갔습니다.'],
  tailor: ['그 옷, 어깨만 조금 손보면 더 고우시겠어요.', '새 물을 들인 천이 막 말랐답니다.'],
  carpenter: ['나무는 천 년을 살고, 집이 되어 또 천 년을 살지.', '문틀이 반듯하면 바람도 예의를 차리는 법이야.'],
  ferry: ['물결이 잔잔합니다. 건너기 좋은 때지요.', '건너편은 춥습니다. 옷깃을 여미시지요.'],
  moonferry: ['이 배는 물에 뜨는 게 아닙니다. 빛에 뜨는 거지요.', '그믐에는 쉽니다. 배가 안 보이거든요.'],
  oxherd: ['소는 가라는 데로 안 갑니다. 그래도 저녁이면 돌아오지요.', '일 년에 한 번 보는 사람이 있습니다. 나머지 날엔 그 하루 이야기를 연습합니다.'],
  starsmith: ['별은 식으면 그냥 돌이야. 식기 전에 두드려야지.', '젊은 것들은 쇠를 달구지. 나는 하늘을 달궈.'],
  weaver: ['실 한 올이 별 하나예요. 하룻밤에 천 올을 걸어요.', '이 비단이 다 되면 하늘에 다시 걸 거예요.'],
  starmom: ['아들이 일곱이면 밥솥도 일곱이야.', '밤마다 하나, 둘, 셋… 일곱까지 세야 잠이 와.'],
  toadkid: ['두꺼비는 밥을 꼭 한 번에 다 먹어요. 씹지도 않고요.', '지네는 땅속에서도 두꺼비 발소리를 다 듣는대요. 그래서 두꺼비가 먼저 뛰는 거예요.', '연잎 모자예요. 비 오는 날엔 두꺼비랑 나눠 써요.'],
  magpie_kid: ['까치들이 오늘은 기분이 좋대요.', '다리 위에선 뛰면 안 돼요. 까치들이 간지럽대요.'],
  ropeman: ['짚은 고르게, 손은 천천히. 줄은 거짓말을 못 하네.', '썩은 줄도 처음엔 다 성한 줄이었지.'],
  tteok: ['고개 하나 넘을 때마다 떡 하나씩 놓고 와요.', '배고픈 짐승은 있어도 나쁜 짐승은 없다던데요.'],
  teller: ['그대가 한 일도 언젠가 내 입에서 나올지 모르오. 멋진 걸로 하나 부탁하오.', '이야기는 돈을 안 받소. 다만 주인공에게는 이야기값을 보내지요. 그게 도리니까.', '형님 네 분도 다 이야기꾼이오. 얼굴도 똑같고, 하는 이야기는 다 다르고.'],
  soedong: ['킁킁. (손에 묻은 쇠 냄새를 맡고는 옷자락을 잘근잘근 씹는다.)', '하아암… (하품을 하자 뱃속에서 누군가의 비명 같은 소리가 조그맣게 들린다.)', '뿌우! (긴 코로 배를 가리킨다. 안에 뭐가 있다는 뜻 같다.)'],
  potter: ['잘 깨지는 게 그릇의 흠이지만, 그래서 또 빚을 일이 생기지.', '불은 달래야지 다그치면 안 되네. 풀무질도 숨 쉬듯이 하게.'],
  bugkid: ['장수풍뎅이는 밤에만 나와요. 어른들은 다 자느라 모르지요.', '뛰면 다 도망가요. 살금살금, 진짜 살금살금이요!'],
  groom: ['이 녀석이 오늘 당근을 두 개나 먹었어요!', '말은 사람 마음을 다 알아요. 정말이라니까요.'],
};
// 임무를 맡겼을 때와 마쳤을 때의 말. 말투가 셋으로 나뉜다
const TONE = { potter: 0, judge: 0, soedong: 3, elder: 0, smith: 0, fisher: 0, carpenter: 0, ropeman: 0, starsmith: 0, starmom: 0, warrior: 2 };
const TAKEN = ['고맙네. 몸조심해서 다녀오게.', '고마워요! 부디 조심해서 다녀오세요.', '좋다. 믿고 맡기마.', '킁! (꼬리를 붕붕 돌린다.)'];
const DONE = ['참으로 애썼네. 이 은혜 잊지 않겠네.', '정말 고마워요! 큰 힘이 됐어요.', '해냈군. 솜씨가 제법이다.', '끄억! (트림을 하고는 배를 통통 두드린다. 한결 편해진 얼굴이다.)'];
const TAB_ICON = { clay: 'g_clay', brew: 'g_brew', order: 'g_order', tribute: 'g_order', quest: 'scroll', ferry: 'boat', home: 'home', stable: 'horse', dosul: 'brush', fold: 'scroll', tell: 'fan', tales: 'scroll', dream: 'dream', dforge: 'anvil', drank: 'medal', bimu: 'swords', jine: 'boss', bimuR: 'medal', bimuS: 'shop', trial: 'hongsal', awaken: 'swords', buy: 'shop', sew: 'sew', face: 'person', dye: 'dye', cook: 'cook', forge: 'anvil', enh: 'spark', reroll: 'dice', salvage: 'box', trade: 'scales', sell: 'coin', bazaar: 'party' };

export function talkPanel(ctx, npcId) {
  const npc = NPC_BY_ID[npcId];
  if (!npc) return null;
  const M = npcMenu(npc), tone = TONE[npc.look] ?? 1;
  const lines = [GREET[npc.look], ...(CHAT[npc.look] || [])].filter(Boolean);
  let line = lines[Math.floor(Math.random() * lines.length)] || '무슨 일인가?';
  // 펼친 임무. 마칠 임무가 있으면 그 말부터 꺼낸다. 아직 아무 임무도 해 보지 않았으면 맡길 임무부터
  let view = M.rows().find((r) => r.kind === 'done' || (r.kind === 'new' && !(state.quests.done || []).length && !Object.keys(state.quests.active || {}).length))?.q.id || null;

  const T = typing(), say = T.say, finish = T.finish;

  // ---------------------------------------------------------- 고를 말
  const SIGN = { done: '?', new: '!', prog: '…' };
  const choice = (o, onclick) => h('button', { class: 'tk-pick' + (o.cls ? ' ' + o.cls : ''), disabled: o.off, onclick }, o.sign ? h('b', { class: 'tk-sign ' + o.cls }, o.sign) : h('i', { html: o.icon }), h('span', null, o.text, o.sub ? h('small', null, o.sub) : null), o.dot ? h('em') : null);
  const open = (tab) => (tab === 'tell' ? (ctx.close(), net.send({ t: 'tr', a: 'tell' })) : tab === 'tales' ? ctx.open('tales') : go(tab)), go = (tab) => ctx.open(tab === 'bazaar' ? 'bazaar' : tab === 'stable' ? 'horse' : tab === 'home' || tab === 'dosul' || tab === 'fold' ? tab : 'npc', ['bazaar', 'stable', 'home', 'dosul', 'fold'].includes(tab) ? undefined : [npc.id, tab]);
  function menu() {
    const rows = M.rows(), live = rows.filter((r) => r.kind !== 'lock'), lock = rows.length - live.length;
    const jobs = M.tabs().filter(([k]) => k !== 'quest');
    return [h('div', { class: 'tk-menu scroll', 'data-scroll': 'tk' },
      live.map(({ q, kind }) => choice({ cls: kind, sign: SIGN[kind], text: q.name, sub: kind === 'done' ? '마칠 수 있습니다' : kind === 'new' ? `Lv.${q.lv}` : '하는 중' }, () => { view = q.id; ctx.refresh(); })),
      lock && !live.length ? h('small', { class: 'tk-lock' }, `Lv.${Math.min(...rows.map((r) => r.q.lv))}에 새 임무가 있습니다`) : null,
      jobs.length ? h('div', { class: 'tk-jobs' + (jobs.length > 1 ? ' two' : '') }, jobs.map(([k, name, n]) => choice({ icon: mark(k === 'ferry' && { magpie: 'magpie', turtle: 'd_turtle', moon: 'moonboat' }[FERRY[npc.id]?.by] || TAB_ICON[k] || 'bag'), text: name, dot: !!n }, () => open(k)))) : null),
      choice({ cls: 'bye', icon: uiIcon('close'), text: '이만 가 볼게요' }, ctx.close)];      // 할 일이 많아 밀어 올려야 해도 나가는 단추는 늘 보인다
  }
  // 상으로 받을 옷 고르기: 왼쪽 거울에 입어 본 모습이 비친다
  const picksOf = (r) => (r?.kind === 'done' && r.q.reward.pick ? r.q.reward.pick.filter((id) => dressable(id, state.me.classId) && !state.dress.own.includes(id)) : []);
  let pick = null, mirror = null;
  const outfits = (list) => h('div', { class: 'tk-outfits' }, list.map((id) => h('button', { class: 'tk-outfit' + (id === pick ? ' on' : ''), onclick: () => { pick = id; ctx.refresh(); } },
    itemTile({ id, n: 1 }, { cls: 'mini' }), h('span', null, h('b', null, ITEMS[id].name), h('small', null, ITEMS[id].desc)))));
  function quest({ q, kind }, picks) {
    const full = Object.keys(state.quests.active || {}).length >= MAX_ACTIVE;
    const act = kind === 'done' ? h('button', { class: 'btn gold', onclick: () => { net.send({ t: 'qTurnIn', id: q.id, pick: pick || undefined }); line = DONE[tone]; view = null; wait = q.id; after = q.id; } }, picks.length ? '이 옷으로 받기' : '임무 완료')
      : kind === 'new' ? h('button', { class: 'btn primary', disabled: full, onclick: () => { net.send({ t: 'qAccept', id: q.id }); line = TAKEN[tone]; view = null; wait = q.id; } }, '맡겠습니다') : null;
    return h('div', { class: 'tk-quest' },
      h('div', { class: 'tk-card scroll', 'data-scroll': 'tkq' }, h('h3', null, picks.length ? '마음에 드는 옷을 고르세요' : q.name), picks.length ? outfits(picks) : objectiveRows(q), rewardRow(q),
        kind === 'new' && full ? h('small', { class: 'id-warn' }, `임무는 한 번에 ${MAX_ACTIVE}개까지 맡을 수 있습니다.`) : null,
        kind === 'prog' && q.turnIn !== npc.id ? h('small', { class: 'muted' }, `${NPC_BY_ID[q.turnIn].title} ${NPC_BY_ID[q.turnIn].name}에게 가서 마치세요.`) : null),
      h('div', { class: 'tk-acts' }, h('button', { class: 'btn', onclick: () => { view = null; ctx.refresh(); } }, '다른 이야기'), act));
  }
  let wait = null, after = null;      // 서버의 답을 기다리는 임무, 막 마친 임무
  let shown = null;                   // 지금 보이는 이야기. 서버 소식으로 다시 그릴 때마다 나타나는 효과가 되풀이되면 화면이 깜빡인다

  return {
    bare: true, title: npc.name,
    render() {
      const rows = M.rows();
      if (wait && !rows.some((r) => r.q.id === wait && (r.kind === 'done' || r.kind === 'new'))) wait = null;
      // 마치자마자 바로 이어지는 이야기가 있으면 그 말부터 꺼낸다
      if (after && !wait) { const n = rows.find((r) => r.kind === 'new' && r.q.prereq === after); after = null; if (n) view = n.q.id; }
      // 막 마친 임무 뒤에 또 마칠 임무가 있으면 이어서 꺼낸다
      const cur = view && rows.find((r) => r.q.id === view && r.kind !== 'lock');
      if (!cur) view = null;
      say(cur ? (cur.kind === 'done' ? doneText(cur.q) : cur.kind === 'new' ? cur.q.offer : cur.q.progress) : line);
      const picks = picksOf(cur);
      if (picks.length) { if (!picks.includes(pick)) pick = picks[0]; mirror ||= newDressView(); mirror.show(tryLook('body', pick), 'all'); } else if (mirror) { mirror.destroy(); mirror = null; pick = null; }
      const key = cur ? cur.q.id + ':' + cur.kind : 'menu', fresh = key !== shown; shown = key;
      return h('div', { class: 'tk' + (fresh ? ' fresh' : '') },
        h('div', { class: 'tk-tap', onclick: finish }),
        mirror ? h('div', { class: 'tk-try' }, mirror.el) : null,
        h('div', { class: 'tk-side' + (mirror ? ' wide' : '') }, cur ? quest(cur, picks) : menu()),
        h('div', { class: 'tk-box', onclick: finish },
          h('div', { class: 'tk-name' }, h('b', null, npc.name), h('small', null, `${npc.title} · ${npcPlace(npc)}`)),
          T.el, T.more));
    },
    afterRender(el) { const m = el.querySelector('.tk-menu'); if (!m) return; const f = () => m.classList.toggle('more', m.scrollTop + m.clientHeight < m.scrollHeight - 6); m.onscroll = f; f(); },
    destroy() { mirror?.destroy(); mirror = null; T.stop(); },
  };
}
