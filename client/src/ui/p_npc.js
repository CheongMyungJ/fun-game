// NPC 대화 패널: 임무, 상점(구매/판매), 요리·제작, 강화, 무역
import { swapRow } from '../power.js';
import { josa } from '@shared/josa.js';
import { state, countItem, serverNow } from '../state.js';
import { net } from '../net.js';
import { ITEMS, SHOPS, RECIPE_BY_ID, RARITY } from '@shared/items.js';
import { QUESTS } from '@shared/quests.js';
import { NPC_BY_ID, TOWN_BY_ID, FERRY, NORTH, MIRI, ferryTo } from '@shared/world.js';
import { FORGE, SHOP_DAY, forgeInfo, shopLeft, shopPrice } from '@shared/forging.js';
import { dayKey } from '@shared/daily.js';
import { openAnvil } from './anvil.js';
import { equipStats, sellValue, tradeSellPrice, demandFactor, maxEnhance } from '@shared/formulas.js';
import { EQUIP_SLOTS, EQUIP_SLOT_NAMES } from '@shared/constants.js';
import { h, since, fmt, pct, itemTile, itemDetail, itemColor, itemLabel, coin, tabs, qtyStepper, confirmDialog } from './dom.js';
import { itemIcon } from './icons.js';
import { mark } from './marks.js';
import { brewView, orderView, tributeView, clayView, HaggleBox } from './p_craftlife.js';
import { priceAt, friendOff, FRIEND, friendRank, ORDER, TRIBUTE } from '@shared/orders.js';
import { ripe, stirNow } from '@shared/brew.js';
import { calfPic, npcPic } from './portrait.js';
import { questAvailable, questComplete, rewardRow, objectiveRows, doneText } from './p_info.js';
import { rerollTab, salvageTab, passTab, starTab, starOpen } from './p_forge.js';
import { dyeView } from './dyeview.js';
import { hasCostume, sideBox, costumeMirror, craftView } from './craft.js';
import { LOOK_SLOT_NAMES, BARE, lookString } from '@shared/looks.js';
import { openFaceRoom, startCode } from './facedit.js';
import { facePic } from './portrait.js';
import { strHash } from '../models/util.js';
import { CLASSES } from '@shared/classes.js';
import { renderTrial, trialReady } from './p_trial.js';
import { huntView, forgeView, boardView, askBoard } from './p_hunt.js';
import { jineTime } from '@shared/jine.js';
import { jineView } from './p_jine.js';
import { gogaeView, gogaeBoard, askGogae, gogaeReady } from './p_gogae.js';
import { GOGAE } from '@shared/gogae.js';
import { GWI } from '@shared/gwimun.js';
import { gwiReady } from './p_gwimun.js';
import { bimuFight, bimuRank, bimuShop, askBimu, bimuReady } from './p_bimu.js';
import { HUNT, firstLeft, growOf } from '@shared/dreamhunt.js';
import { awakenTab, awakenOpen, canDuelShade } from './p_awaken.js';
import { SHADOW } from '@shared/awaken.js';

// 섬거북은 풀어 준 이만 태운다
const ferryOpen = (id) => { const need = FERRY[id]?.need; return !need || !!state.quests?.done?.includes(need); };

export const GREET = {
  elder: '어서 오게. 무슨 일로 왔는가?',
  toadkid: '쉿, 두꺼비가 자요. …어라, 한쪽 눈은 뜨고 있네.',
  child: '저 병풍요, 밤마다 그림이 조금씩 움직여요. 진짜예요!',
  painter: '백 년을 그림 속에서 살았더니 햇볕이 다 낯설구먼. 먹 좀 갈아 주겠나?',
  lump: '어이쿠, 놀랐지? 자네 눈에도 혹이 둘로 보이는구먼.',
  tavern: '어서 와요! 뭘 좀 드릴까요?',
  soedong: '크응… (배를 까고 누워 코를 훌쩍인다. 체한 꿈이 뱃속에서 달그락거린다.)',
  teller: '자, 자, 앉으시오! 귀 두 개만 가져오면 되오. 이야기는 내가 다 가지고 있으니.',
  smith: '쇠는 달궈 놨네. 뭘 해 줄까?',
  judge: '우렁차게 묻겠소! 겨루러 왔는가, 구경하러 왔는가!',
  merchant: '좋은 물건 많습니다. 구경하고 가세요!',
  trader: '이문이 남는 장사, 같이 해 봅시다.',
  villager_f: '안녕하세요! 오늘은 볕이 좋네요.',
  fisher: '허허, 오늘은 물때가 좋구먼.',
  warrior: '용건만 말해라.',
  shaman: '산군께서 그대를 지켜보고 계십니다.',
  tailor: '옷이 날개라지요. 마음껏 걸쳐 보셔요.',
  carpenter: '집이란 사람이 살아야 숨을 쉬는 법이지.',
  ferry: '바람이 좋습니다. 건너가시렵니까?',
  moonferry: '달이 차면 뜨고, 기울면 노를 젓지요. 타시겠습니까?',
  oxherd: '아, 혹시 오시는 길에 소 못 보셨습니까? 별무늬가 있는 녀석인데…',
  starsmith: '왔냐. 거기 푸른 거 만지지 마라. 별이다, 그거.',
  weaver: '조심하세요, 발밑에 은하가 깔려 있어요. 아직 덜 말랐답니다.',
  starmom: '아이고, 젖은 발로 오래 섰지? 이리 와 앉아라. 밥은 먹었고?',
  magpie_kid: '까치 다리 건너실 거예요? 발밑만 안 보면 하나도 안 무서워요!',
  ropeman: '왔는가. 거기 짚단 밟지 말고 이리 앉게.',
  tteok: '어머, 손님이네. 따끈할 때 떡 하나 드셔 보세요.',
  groom: '쉬잇, 말들이 놀라요. 살살 들어오세요!',
  potter: '흙은 급한 손을 싫어하네. 소매부터 걷고 앉게.',
  bugkid: '쉿! 거기 풀잎 끝에… 아, 날아갔다. 발소리 좀 죽여 주세요!',
};
export const MAX_ACTIVE = 8;

// 이 NPC 가 해 줄 수 있는 일: { rows() 관련 임무들, tabs() 맡은 일들 }. 대화 장면(p_talk.js)도 함께 쓴다
export function npcMenu(npc) {
  const has = (r) => npc.roles.includes(r);
  const shopList = npc.shop && SHOPS[npc.shop] ? SHOPS[npc.shop] : null;
  const hasQuest = QUESTS.some((q) => q.giver === npc.id || q.turnIn === npc.id);
  const canSell = ['shop', 'forge', 'cook', 'fish', 'trade'].some(has);
  const fishBonus = has('fish');

  // 이 NPC 와 관련된 임무들
  function questRows() {
    const rows = [];
    for (const q of QUESTS) {
      const active = q.id in (state.quests.active || {});
      if (active && q.turnIn === npc.id && questComplete(q)) rows.push({ q, kind: 'done' });
      else if (active && (q.giver === npc.id || q.turnIn === npc.id)) rows.push({ q, kind: 'prog' });
      else if (q.giver === npc.id && questAvailable(q)) rows.push({ q, kind: 'new' });
      else if (q.giver === npc.id && questAvailable(q, true)) rows.push({ q, kind: 'lock' });
    }
    const order = { done: 0, new: 1, prog: 2, lock: 3 };
    return rows.sort((a, b) => order[a.kind] - order[b.kind]);
  }

  const tabList = () => {
    const t = [];
    if (hasQuest && (has('quest') || questRows().length)) { const n = questRows().filter((r) => r.kind === 'done' || r.kind === 'new').length; t.push(['quest', '임무', n || null]); }
    if (has('ferry') && ferryOpen(npc.id)) t.push(['ferry', { turtle: '거북 타기', magpie: '까치 다리', moon: '달배 타기' }[FERRY[npc.id].by] || '배 타기']);
    if (has('home')) t.push(['home', '우리 집']);
    if (has('stable')) t.push(['stable', '말 돌보기']);
    if (has('dosul') && (state.dos.tal || state.dos.f.length)) t.push(['dosul', '도술']);
    if (has('teller')) { t.push(['tell', '이야기 듣기']); t.push(['tales', '사연 책', state.tr.w.length || null]); }
    if (has('fold')) t.push(['fold', '병풍 보기']);
    if (has('dream') && state.me.lv >= HUNT.lv) { t.push(['dream', '꿈사냥', firstLeft(state.hunt, Math.min(HUNT.max, state.hunt.best + 1), serverNow()) ? '!' : null]); t.push(['dforge', '꿈쇠 장비']); t.push(['drank', '순위']); }
    if (has('bimu')) { t.push(['bimu', '겨루기', bimuReady() ? '!' : null]); t.push(['bimuR', '순위']); t.push(['bimuS', '비무패']); }
    if (has('jine')) t.push(['jine', '지네 이야기', jineTime(serverNow()).open && state.jineOver !== jineTime(serverNow()).no ? '!' : null]);
    if (has('gogae') && state.me.lv >= GOGAE.lv) { t.push(['gogae', '끝없는 고개', gogaeReady() ? '!' : null]); t.push(['gogaeR', '고개 순위']); }
    if (has('trial')) t.push(['trial', '시련', trialReady() ? '!' : null]);
    if (has('gwimun') && state.me.lv >= GWI.lv) t.push(['gwimun', '귀문', gwiReady() ? '!' : null]);
    if (npc.id === SHADOW.npc && awakenOpen()) t.push(['awaken', '각성', !state.me.awk?.on && canDuelShade() ? '!' : null]);
    if (has('clay')) t.push(['clay', '그릇 빚기']);
    if (has('order') && state.me.lv >= ORDER.lv) { const L = state.life?.ord?.o?.[npc.town] || [], n = L.filter((x) => !x[2] && countItem(x[0]) >= x[1]).length; t.push(['order', '마을 부탁', n || null]); if (state.me.lv >= TRIBUTE.lv) t.push(['tribute', '진상 궤']); }
    if (shopList) t.push(['buy', has('sew') ? '옷감·옷' : '구매']);
    if (has('sew')) { t.push(['sew', '옷 짓기']); t.push(['dye', '물들이기']); t.push(['face', '얼굴·몸']); }
    if (has('cook')) { t.push(['cook', '요리']); const now = serverNow(), n = (state.life?.jars || []).filter((j) => j && (ripe(j, now) >= 1 || stirNow(j, now) >= 0)).length; t.push(['brew', '담그기', n || null]); }
    if (has('forge')) { t.push(['forge', '제작']); t.push(['enh', '강화']); if (state.me.lv >= 10) t.push(['pass', '물려주기']); if (starOpen()) t.push(['star', '별 깨우기']); t.push(['reroll', '재련']); t.push(['salvage', '분해']); }
    if (has('trade')) t.push(['trade', '무역']);
    if (canSell) t.push(['sell', fishBonus ? '물고기 매입' : '판매']);
    if (npc.shop === 'general') t.push(['bazaar', '장터', state.mail.list.length || null]);   // 보부상들은 장터도 연다
    return t;
  };
  return { rows: questRows, tabs: tabList, has, shopList, fishBonus };
}

// arg: NPC 아이디 또는 [아이디, 처음 펼칠 탭]
export function npcPanel(ctx, arg) {
  const [npcId, first] = [].concat(arg), npc = NPC_BY_ID[npcId];
  if (!npc) return null;
  const { rows: questRows, tabs: tabList, has, shopList, fishBonus } = npcMenu(npc);

  let tab = (() => {
    const t = tabList().map((x) => x[0]);
    if (first && t.includes(first)) return first;
    if (t.includes('awaken') && !state.me.awk?.on && canDuelShade()) return 'awaken';
    if (t.includes('quest') && questRows().some((r) => r.kind !== 'lock')) return 'quest';
    return t.find((x) => x !== 'quest' && x !== 'stable' && x !== 'home' && x !== 'dosul') || t[0] || 'quest';
  })();
  const sel = { quest: null, buy: null, sell: undefined, recipe: null, enh: null, trade: null };
  let qty = 1, hag = null;
  const pt = () => state.life?.ord?.pt?.[npc.town] || 0, priceOf = (def) => priceAt(shopPrice(def, state.me.lv), npc.town ? pt() : 0), leftOf = (id) => shopLeft(state.fg, id, dayKey(serverNow()));
  const views = {}, view = (k, f) => (views[k] ||= f());
  // 침선장: 고른 옷을 내 몸에 걸쳐 보여 준다
  const { mirror, dropMirror } = costumeMirror(), craft = craftView(ctx, npc.id, mirror);
  // 침선장: 생김새 바꾸기
  let room = null, sent = '', wait = 0;
  const seedOf = () => strHash(state.me.name), myFace = () => startCode(state.me.classId, seedOf(), state.face);
  const dropRoom = () => { clearTimeout(wait); room?.close(); room = null; sent = ''; };
  const openFace = () => {
    if (room) return;
    room = openFaceRoom({
      classId: state.me.classId, seed: seedOf(), code: myFace(), draft: 'me.' + state.me.name, title: '거울 앞에서', note: '돈은 받지 않습니다. 몇 번이든 바꿀 수 있습니다.',
      look: (code, bare) => lookString(state.eq, bare ? { sel: { ...state.dress.sel, head: BARE, face: BARE } } : state.dress, code),
      ok: (code, r) => { if (code === state.face) return dropRoom(); sent = code; net.send({ t: 'face', npc: npc.id, face: code }); r.okB.disabled = true; wait = setTimeout(() => { r.okB.disabled = false; sent = ''; }, 3000); },
      back: () => { room = null; ctx.refresh(); },
    });
  };
  const renderFace = () => {
    if (room && sent && state.face === sent) { room.finish(); room = null; sent = ''; clearTimeout(wait); }        // 서버가 받아 준 뒤에 거울을 닫는다
    return h('div', { class: 'npc-face' }, facePic(state.me.classId, lookString(state.eq, { sel: { ...state.dress.sel, head: BARE, face: BARE } }, myFace()), seedOf()), h('p', null, '얼굴과 머리, 몸을 하나하나 빚고 화장과 무늬도 얹을 수 있습니다. 돈은 받지 않습니다.'), h('button', { class: 'btn primary big', onclick: openFace }, '거울 앞에 앉기'));
  };
  const dyer = has('sew') ? dyeView(ctx, npc.id) : null;
  const wake = awakenTab(ctx);
  const reroll = has('forge') ? rerollTab(ctx, npc) : null, salvage = has('forge') ? salvageTab(ctx, npc) : null, passer = has('forge') ? passTab(ctx, npc) : null, star = has('forge') ? starTab(ctx, npc) : null;
  const setTab = (k) => { if (k === 'bazaar') return ctx.open('bazaar'); if (k === 'stable') return ctx.open('horse'); if (k === 'home' || k === 'dosul' || k === 'gwimun') return ctx.open(k); tab = k; qty = 1; if (k !== 'face') dropRoom(); else setTimeout(openFace, 0); if (k !== 'dye') dyer?.drop(); if (k !== 'awaken') wake.drop(); if (k === 'trade') net.send({ t: 'tradeInfo', npc: npc.id }); if (k === 'drank') askBoard(); if (k === 'bimuR' || k === 'bimu') askBimu(); ctx.refresh(); };
  if (tab === 'trade') net.send({ t: 'tradeInfo', npc: npc.id });
  if (tab === 'drank') askBoard(); if (tab === 'bimu' || tab === 'bimuR') askBimu(); if (tab === 'gogae' || tab === 'gogaeR') askGogae();

  // ---------------------------------------------------------- 임무
  function renderQuest() {
    const rows = questRows();
    if (!rows.length) return h('p', { class: 'pn-empty' }, '지금은 맡길 일이 없습니다.');
    if (!sel.quest || !rows.some((r) => r.q.id === sel.quest)) sel.quest = rows[0].q.id;
    const cur = rows.find((r) => r.q.id === sel.quest);
    const sign = { done: '?', new: '!', prog: '…' };
    const left = h('div', { class: 'q-list scroll', 'data-scroll': 'nq' }, rows.map(({ q, kind }) =>
      h('button', { class: 'q-item' + (q.id === sel.quest ? ' sel' : '') + (kind === 'lock' ? ' low' : ''), onclick: () => { sel.quest = q.id; ctx.refresh(); } },
        h('span', { class: 'q-mark ' + kind }, sign[kind] || h('i', { html: mark('lock') })),
        h('span', { class: 'q-item-txt' }, h('b', null, q.name),
          h('small', null, kind === 'done' ? '완료할 수 있음' : kind === 'new' ? `${q.rep ? '날마다 부탁' : '새 임무'} · Lv.${q.lv}` : kind === 'prog' ? '진행 중' : `Lv.${q.lv}부터`)))));

    const { q, kind } = cur;
    const nActive = Object.keys(state.quests.active || {}).length;
    let text, action = null;
    if (kind === 'done') {
      text = doneText(q);
      action = h('button', { class: 'btn gold', onclick: () => net.send({ t: 'qTurnIn', id: q.id }) }, '임무 완료');
    } else if (kind === 'new') {
      text = q.offer;
      const full = nActive >= MAX_ACTIVE;
      action = [full ? h('small', { class: 'id-warn' }, `임무는 한 번에 ${MAX_ACTIVE}개까지 맡을 수 있습니다.`) : null,
        h('button', { class: 'btn primary', disabled: full, onclick: () => net.send({ t: 'qAccept', id: q.id }) }, '수락')];
    } else if (kind === 'prog') {
      text = q.turnIn === npc.id || q.giver === npc.id ? q.progress : q.offer;
      if (q.turnIn !== npc.id) action = h('small', { class: 'muted' }, `${NPC_BY_ID[q.turnIn].title} ${NPC_BY_ID[q.turnIn].name}에게 가서 완료하세요.`);
    } else {
      text = `아직 이르네. 레벨 ${q.lv}이 되면 다시 오게.`;
    }
    const detail = h('div', { class: 'q-detail scroll', 'data-scroll': 'nqd' },
      h('h3', null, q.name),
      h('p', { class: 'q-text quote' }, text),
      kind !== 'lock' ? objectiveRows(q) : null,
      rewardRow(q),
      action ? h('div', { class: 'q-acts' }, action) : null);
    return h('div', { class: 'two' }, left, detail);
  }

  // ---------------------------------------------------------- 배 타기
  function renderFerry() {
    const f = FERRY[npc.id], to = TOWN_BY_ID[f.town], lv = f.lv || NORTH.lv, low = state.me.lv < lv, by = f.by || 'boat';
    const T = {
      turtle: ['d_turtle', '소슬이 피리를 불면 섬거북이 물가로 옵니다. 등은 넓고 조금도 흔들리지 않습니다.', '거북의 등에 오르기'],
      magpie: ['magpie', '까치 수백 마리가 날개를 맞대어 다리를 놓아 줍니다. 아래는 보지 마세요.', '까치 다리 건너기'],
      moon: ['moonboat', '초승달을 그대로 띄운 배입니다. 노를 저으면 별이 물방울처럼 튑니다.', '달배에 오르기'],
      boat: ['boat', '뱃삯은 받지 않습니다. 동료도 함께 탑니다.', '배에 오르기'],
    }[by];
    return h('div', { class: 'npc-ferry' }, h('i', { html: mark(T[0]) }), h('b', null, ferryTo(f)), h('p', null, to.desc),
      low ? h('small', { class: 'id-warn' }, by === 'magpie' ? `까치 다리는 레벨 ${lv}부터 건널 수 있습니다.` : by === 'moon' ? `달배는 레벨 ${lv}부터 탈 수 있습니다.` : `바다가 거칠어 레벨 ${lv}부터 건널 수 있습니다.`) : h('small', { class: 'muted' }, T[1]),
      h('button', { class: 'btn gold', disabled: low, onclick: () => { net.send({ t: 'ferry', id: npc.id }); ctx.close(); } }, T[2]));
  }

  // ---------------------------------------------------------- 구매
  function renderBuy() {
    const me = state.me;
    if (!sel.buy || !shopList.includes(sel.buy)) sel.buy = shopList[0];
    const left = h('div', { class: 'row-list scroll', 'data-scroll': 'nb' }, shopList.map((id) => {
      const def = ITEMS[id];
      const blocked = def.cls && def.cls !== me.classId, have = def.type === 'costume' && hasCostume(id);
      return h('button', { class: 'row' + (id === sel.buy ? ' sel' : '') + (blocked ? ' low' : ''), onclick: () => { sel.buy = id; qty = 1; ctx.refresh(); } },
        itemTile({ id, r: 0 }, { cls: 'mini' }),
        h('span', { class: 'row-txt' }, h('b', null, def.name),
          h('small', null, def.type === 'equip' ? `${EQUIP_SLOT_NAMES[def.slot]} · Lv.${def.lv}` : def.type === 'costume' ? `${LOOK_SLOT_NAMES[def.slot]}${def.cls ? ' · ' + CLASSES[def.cls].name : ''}` : `가진 수 ${countItem(id)}${SHOP_DAY[id] ? ` · 오늘 ${leftOf(id)}개 남음` : ''}`)),
        have ? h('span', { class: 'chip ok' }, '있음') : coin(priceOf(def), me.gold < priceOf(def) ? 'bad' : ''));
    }));
    const def = ITEMS[sel.buy];
    const stackable = def.stack > 1;
    const cost = priceOf(def), afford = Math.floor(me.gold / cost), off = npc.town ? friendOff(pt()) : 0;
    const left_ = leftOf(def.id), max = stackable ? Math.max(1, Math.min(99, afford, left_)) : 1;
    qty = Math.min(qty, max);
    const total = h('b', null);
    const btn = h('button', { class: 'btn gold', onclick: () => net.send({ t: 'buy', npc: npc.id, item: def.id, n: qty }) }, '구매');
    const sync = () => { total.replaceChildren(coin(cost * qty, me.gold < cost * qty ? 'bad' : '')); btn.disabled = me.gold < cost * qty || !!why || left_ < 1; };
    const why = def.type !== 'costume' ? null : def.cls && def.cls !== me.classId ? `${CLASSES[def.cls].name}만 입을 수 있습니다.` : hasCostume(def.id) ? '이미 가지고 있는 옷입니다.' : null, sold = left_ < 1 ? '오늘 들어온 것은 다 팔렸습니다. 내일 다시 들어옵니다.' : null;
    sync();
    const inst = def.type === 'equip' ? { id: def.id, r: 0, e: 0 } : { id: def.id };
    const detail = sideBox('nbd',
      mirror(def, itemDetail(inst, { swap: swapRow(inst), compare: def.type === 'equip' ? state.eq[def.slot] : null, me, noValue: true })),
      h('div', { class: 'buybar' },
        why || sold ? h('p', { class: 'muted small' }, why || sold) : SHOP_DAY[def.id] ? h('p', { class: 'muted small' }, `하루 ${SHOP_DAY[def.id]}개까지 살 수 있습니다. 더 많이는 던전과 우두머리에게서 얻습니다.`) : null,
        stackable && !sold ? qtyStepper(qty, 1, max, (v) => { qty = v; sync(); }) : null,
        h('div', { class: 'buybar-row' }, h('span', { class: off ? 'good' : 'muted' }, off ? `「${FRIEND[friendRank(pt())].name}」 ${Math.round(off * 100)}% 할인` : '값'), total, btn)));
    return h('div', { class: 'two' }, left, detail);
  }

  // ---------------------------------------------------------- 판매
  const unitSell = (it) => Math.round(sellValue(it) * (fishBonus && ITEMS[it.id].type === 'fish' ? 1.2 : 1));
  function renderSell() {
    const inv = state.inv || [];
    const slots = [];
    for (let i = 0; i < inv.length; i++) if (inv[i] && ITEMS[inv[i].id] && ITEMS[inv[i].id].type !== 'trade') slots.push(i);
    if (!slots.length) return h('p', { class: 'pn-empty' }, '팔 물건이 없습니다.');
    const pickSell = (i) => { sel.sell = i; sel.sellId = i >= 0 ? inv[i].id : ''; qty = i >= 0 ? inv[i].n || 1 : 1; };
    // 한 무더기를 다 팔고 나면 옆 칸 물건으로 저절로 넘어가지 않는다(연달아 누르다 엉뚱한 것을 팔지 않게). 물고기는 다음 물고기로만
    if (sel.sell === undefined) pickSell(fishBonus ? (slots.find((i) => ITEMS[inv[i].id].type === 'fish') ?? slots[0]) : slots[0]);
    else if (sel.sell >= 0 && inv[sel.sell]?.id !== sel.sellId) pickSell(ITEMS[sel.sellId]?.type === 'fish' ? slots.find((i) => ITEMS[inv[i].id].type === 'fish') ?? -1 : -1);
    const grid = h('div', { class: 'bag-grid sellgrid' }, slots.map((i) =>
      itemTile(inv[i], { selected: i === sel.sell, onClick: () => { pickSell(i); ctx.refresh(); } })));
    const it = inv[sel.sell], sellLeft = () => h('div', { class: 'scroll sell-left', 'data-scroll': 'ns' }, grid,
      h('p', { class: 'muted small' }, fishBonus ? '낚은 물고기는 여기서 2할 더 비싸게 팔 수 있습니다.' : '무역품은 다른 마을 객주에게 "무역"으로 파세요.'));
    if (!it) return h('div', { class: 'two' }, sellLeft(), sideBox('nsd', itemDetail(null, { emptyText: '팔 물건을 누르세요.' })));
    const max = it.n || 1;
    qty = Math.max(1, Math.min(qty, max));
    const unit = unitSell(it);
    const total = h('b', null);
    const sync = () => total.replaceChildren(coin(unit * qty));
    sync();
    const slot = sel.sell;
    const bonus = fishBonus && ITEMS[it.id].type === 'fish';
    const detail = sideBox('nsd',
      itemDetail(it, { me: state.me, noValue: true, extra: bonus ? h('p', { class: 'id-good' }, '물고기는 값을 2할 더 쳐 줍니다.') : null }),
      h('div', { class: 'buybar' },
        max > 1 ? qtyStepper(qty, 1, max, (v) => { qty = v; sync(); }) : null,
        h('div', { class: 'buybar-row' }, h('span', { class: 'muted' }, `개당 ${fmt(unit)}`), total,
          h('button', { class: 'btn gold', onclick: async () => {
            const n = qty; if (ITEMS[it.id].type === 'equip' && ((it.r || 0) >= 2 || (it.e || 0) >= 4) && !await confirmDialog({ title: '판매', text: `${itemLabel(it)} — 희귀 등급 이상이거나 많이 강화한 장비입니다. 팔면 되돌릴 수 없습니다.`, ok: '판매', danger: true })) return;
            if (state.inv[slot]?.id === it.id) net.send({ t: 'sell', npc: npc.id, slot, n });     // 묻는 사이 그 칸이 바뀌었으면 팔지 않는다
          } }, '판매'))));
    return h('div', { class: 'two' },
      sellLeft(),
      detail);
  }

  // ---------------------------------------------------------- 강화
  function renderEnh() {
    const me = state.me;
    const cands = [];
    for (const s of EQUIP_SLOTS) if (state.eq?.[s]) cands.push({ where: 'eq', slot: s, it: state.eq[s] });
    (state.inv || []).forEach((it, i) => { if (it && ITEMS[it.id]?.type === 'equip') cands.push({ where: 'inv', slot: i, it }); });
    if (!cands.length) return h('p', { class: 'pn-empty' }, '강화할 장비가 없습니다.');
    const key = (c) => c.where + ':' + c.slot;
    if (!sel.enh || !cands.some((c) => key(c) === sel.enh)) sel.enh = key(cands[0]);
    const left = h('div', { class: 'row-list scroll', 'data-scroll': 'ne' }, cands.map((c) =>
      h('button', { class: 'row' + (key(c) === sel.enh ? ' sel' : ''), onclick: () => { sel.enh = key(c); ctx.refresh(); } },
        itemTile(c.it, { cls: 'mini' }),
        h('span', { class: 'row-txt' }, h('b', { style: { color: itemColor(c.it) } }, itemLabel(c.it)),
          h('small', null, c.where === 'eq' ? `착용 중 · ${EQUIP_SLOT_NAMES[c.slot]}` : '가방')),
        (c.it.e || 0) >= maxEnhance(c.it.id) ? h('span', { class: 'chip' }, '최고') : null)));

    const c = cands.find((x) => key(x) === sel.enh);
    const info = forgeInfo(c.it, state.fg.s);
    const e = c.it.e || 0;
    let body, footer = null;
    if (!info) body = [h('p', { class: 'id-good' }, '더는 강화할 수 없을 만큼 단련된 장비입니다.')];
    else {
      const now = equipStats(c.it), next = equipStats({ ...c.it, e: e + 1 }), diff = [['공격력', now.atk, next.atk], ['방어력', now.def, next.def], ['체력', now.hp, next.hp]].filter((x) => x[1] || x[2]);
      body = [
        h('div', { class: 'id-stats' }, diff.map(([label, a, b]) => h('div', null, h('span', null, label), h('b', null, `${a} → ${b}`), h('i', { class: 'up' }, '▲' + (b - a))))),
        info.wake ? h('p', { class: 'enh-wake', style: { '--c': info.wake.c } }, h('b', null, `범의 깨움 「${info.wake.name}」`), info.rope ? '실패하면 한 단계 물러날 수 있습니다. 금줄을 두르면 지킵니다.' : '실패해도 물러나지 않습니다.') : null,
        h('p', { class: 'muted small' }, e < FORGE.safe ? `+${FORGE.safe}까지는 반드시 됩니다.` : '실패할 때마다 불똥이가 불기운을 먹고 자라, 다음 두드림이 더 잘 됩니다.'),
      ];
      footer = h('div', { class: 'buybar' }, h('div', { class: 'buybar-row' }, h('div', { class: 'enh-chance' }, h('span', null, '성공 확률'), h('b', null, info.chance >= 1 ? '반드시' : pct(info.chance))),
        h('button', { class: 'btn primary', onclick: () => openAnvil(ctx.game.app, { npc: npc.id, where: c.where, slot: c.slot, onClose: () => ctx.refresh() }) }, '모루에 올리기')));
    }
    const detail = sideBox('ned', [
      h('div', { class: 'id-top' }, itemTile(c.it, { cls: 'big' }),
        h('div', { class: 'id-name' }, h('b', { style: { color: itemColor(c.it) } }, itemLabel(c.it)),
          h('small', null, `${RARITY[c.it.r || 0].name} · ${EQUIP_SLOT_NAMES[ITEMS[c.it.id].slot]}`)),
        info ? h('div', { class: 'enh-steps' }, h('em', null, '+' + e), h('i', null, '➜'), h('em', { class: 'next' }, '+' + (e + 1))) : null),
      body], footer);
    return h('div', { class: 'two' }, left, detail);
  }

  // ---------------------------------------------------------- 무역
  function renderTrade() {
    const me = state.me;
    const mk = state.market && state.market.town === npc.town ? state.market : null;
    if (!mk) return h('p', { class: 'pn-empty' }, '시세를 알아보는 중…');
    const goods = mk.goods || [];
    const priceOf = (id) => goods.find((g) => g.id === id);
    const local = goods.filter((g) => g.buy != null);
    const mine = [];
    (state.inv || []).forEach((it, i) => { if (it && ITEMS[it.id]?.type === 'trade') mine.push({ slot: i, it }); });
    const keyB = (g) => 'b:' + g.id, keyS = (m) => 's:' + m.slot;
    const valid = (k) => local.some((g) => keyB(g) === k) || mine.some((m) => keyS(m) === k);
    if (!sel.trade || !valid(sel.trade)) { sel.trade = mine.length ? keyS(mine[0]) : local.length ? keyB(local[0]) : null; qty = mine.length ? mine[0].it.n || 1 : 1; }

    const left = h('div', { class: 'row-list scroll', 'data-scroll': 'nt' },
      h('h4', null, `내 무역품 팔기`),
      mine.length ? mine.map((m) => {
        const g = priceOf(m.it.id);
        const def = ITEMS[m.it.id];
        const profit = g ? g.sell - def.base : 0;
        return h('button', { class: 'row' + (keyS(m) === sel.trade ? ' sel' : ''), onclick: () => { sel.trade = keyS(m); qty = m.it.n || 1; ctx.refresh(); } },
          itemTile(m.it, { cls: 'mini' }),
          h('span', { class: 'row-txt' }, h('b', null, def.name),
            h('small', { class: profit > 0 ? 'good' : 'bad' }, def.origin === npc.town ? '원산지 (손해)' : `개당 이문 ${profit >= 0 ? '+' : ''}${fmt(profit)}`)),
          g ? coin(g.sell) : null);
      }) : h('p', { class: 'muted small' }, '가진 무역품이 없습니다.'),
      h('h4', null, `${TOWN_BY_ID[npc.town].name} 특산품 사기`),
      local.map((g) => {
        const def = ITEMS[g.id];
        return h('button', { class: 'row' + (keyB(g) === sel.trade ? ' sel' : '') + (g.stock < 1 ? ' low' : ''), onclick: () => { sel.trade = keyB(g); qty = 1; ctx.refresh(); } },
          itemTile({ id: g.id }, { cls: 'mini' }),
          h('span', { class: 'row-txt' }, h('b', null, def.name), h('small', null, `재고 ${g.stock}`)),
          coin(g.buy, me.gold < g.buy ? 'bad' : ''));
      }));

    let detail;
    if (!sel.trade) detail = h('div', { class: 'side' }, h('p', { class: 'muted' }, '거래할 물건을 고르세요.'));
    else if (sel.trade[0] === 's') {
      const m = mine.find((x) => keyS(x) === sel.trade);
      const g = priceOf(m.it.id);
      const def = ITEMS[m.it.id];
      const max = m.it.n || 1;
      qty = Math.max(1, Math.min(qty, max));
      const total = h('b', null), gain = h('small', null), sumAt = (up) => { let s = 0; if (g) for (let i = 0; i < qty; i++) s += Math.round(tradeSellPrice(g.id, npc.town, demandFactor((g.sold || 0) + (def.origin === npc.town ? 0 : i)), state.life?.trade?.lv || 1) * (1 + up)); return s; };
      const sync = () => {
        // 서버와 같은 셈: 하나 팔 때마다 값이 내려간다
        const sum = sumAt(0);
        total.replaceChildren(coin(sum));
        const p = sum - def.base * qty;
        gain.textContent = `산 값 대비 ${p >= 0 ? '+' : ''}${fmt(p)}`; gain.className = p >= 0 ? 'good' : 'bad';
      };
      sync();
      detail = sideBox('ntd', [
        itemDetail(m.it, { noValue: true, me }),
        h('div', { class: 'id-stats' },
          h('div', null, h('span', null, '원산지 값'), h('b', null, fmt(def.base))),
          h('div', null, h('span', null, '이곳 시세'), h('b', null, fmt(g?.sell || 0))))],
        h('div', { class: 'buybar' },
          max > 1 ? qtyStepper(qty, 1, max, (v) => { qty = v; sync(); }) : null,
          h('div', { class: 'buybar-row' }, gain, total),
          h('div', { class: 'buybar-row craft' }, h('button', { class: 'btn', onclick: () => net.send({ t: 'tradeSell', npc: npc.id, slot: m.slot, n: qty }) }, '그냥 팔기'),
            h('button', { class: 'btn gold', disabled: def.origin === npc.town, onclick: () => { hag = new HaggleBox({ npc: npc.id, slot: m.slot, n: qty, total: sumAt, onEnd: () => { hag = null; ctx.refresh(); } }); ctx.refresh(); } }, '흥정하기'))));
    } else {
      const g = local.find((x) => keyB(x) === sel.trade);
      const def = ITEMS[g.id];
      const max = Math.max(1, Math.min(g.stock, Math.floor(me.gold / g.buy), def.stack || 20));
      qty = Math.max(1, Math.min(qty, max));
      const total = h('b', null);
      const btn = h('button', { class: 'btn gold', onclick: () => net.send({ t: 'tradeBuy', npc: npc.id, item: g.id, n: qty }) }, '사기');
      const sync = () => { total.replaceChildren(coin(g.buy * qty, me.gold < g.buy * qty ? 'bad' : '')); btn.disabled = g.stock < 1 || me.gold < g.buy * qty; };
      sync();
      detail = sideBox('ntd',
        itemDetail({ id: g.id }, { noValue: true, me }),
        h('div', { class: 'buybar' },
          qtyStepper(qty, 1, max, (v) => { qty = v; sync(); }),
          h('div', { class: 'buybar-row' }, h('span', { class: 'muted' }, `재고 ${g.stock}`), total, btn)));
    }
    left.appendChild(h('p', { class: 'trade-hint' }, '먼 마을일수록 비싸게 팔립니다. 한곳에 많이 팔면 시세가 내려갔다가 시간이 지나면 회복됩니다.'));
    return h('div', { class: 'two trade' }, left, detail, hag?.el);
  }

  return {
    title: npc.name, face: npc.look === 'soedong' ? calfPic(growOf(state.hunt.fed)) : npcPic(npc.id, npc.look),
    head() { return [h('small', { class: 'npc-title' }, npc.title), tabs(tabList(), tab, setTab)]; },
    onEvent(name, msg) {
      if (name === 'craftOk') {
        const def = ITEMS[msg.item] || ITEMS[RECIPE_BY_ID[msg.recipe]?.out.id];
        ctx.notice(`${def ? def.name : '물건'} ${msg.n > 1 ? '×' + msg.n + ' ' : ''}완성!`, 'good');
      } else if (name === 'reroll') reroll?.onEvent(msg); else if (name === 'passed') passer?.onEvent(msg); else if (name === 'starWoke') star?.onEvent(msg);
    },
    destroy() { hag?.close(); views.brew?.destroy(); reroll?.destroy(); passer?.destroy(); dropMirror(); dropRoom(); dyer?.drop(); wake.drop(); },
    render() {
      let content;
      if (tab === 'quest') content = renderQuest();
      else if (tab === 'buy') content = renderBuy();
      else if (tab === 'sell') content = renderSell();
      else if (tab === 'cook' || tab === 'forge' || tab === 'sew') content = craft(tab);
      else if (tab === 'face') content = renderFace();
      else if (tab === 'dye') content = dyer.render();
      else if (tab === 'enh') content = renderEnh();
      else if (tab === 'trade') content = renderTrade();
      else if (tab === 'clay') content = view('clay', () => clayView(ctx, npc.id))();
      else if (tab === 'brew') content = view('brew', () => brewView(ctx, npc.id)).render();
      else if (tab === 'order') content = view('order', () => orderView(ctx, npc))();
      else if (tab === 'tribute') content = view('tribute', () => tributeView(ctx, npc))();
      else if (tab === 'reroll') content = reroll.render();
      else if (tab === 'salvage') content = salvage.render();
      else if (tab === 'pass') content = passer.render();
      else if (tab === 'star') content = star.render();
      else if (tab === 'trial') content = renderTrial(ctx);
      else if (tab === 'dream') content = huntView(ctx);
      else if (tab === 'dforge') content = forgeView(ctx);
      else if (tab === 'drank') content = boardView();
      else if (tab === 'jine') content = jineView(ctx);
      else if (tab === 'gogae') content = gogaeView(ctx);
      else if (tab === 'gogaeR') content = gogaeBoard();
      else if (tab === 'bimu') content = bimuFight(ctx);
      else if (tab === 'bimuR') content = bimuRank();
      else if (tab === 'bimuS') content = bimuShop(ctx);
      else if (tab === 'awaken') content = wake.render();
      else if (tab === 'ferry') content = renderFerry();
      else content = h('p', { class: 'pn-empty' }, GREET[npc.look] || '…');
      return h('div', { class: 'npc' },
        h('div', { class: 'npc-say' }, GREET[npc.look] || '무슨 일인가?', h('span', { class: 'npc-gold' }, coin(state.me?.gold || 0))),
        content);
    },
  };
}
