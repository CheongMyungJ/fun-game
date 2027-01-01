// 할 거리 길잡이: 이 게임에서 할 수 있는 일을 한자리에 모으고, 지금 무엇이 되는지·오늘 무엇이 남았는지·곧 무엇이 열리는지 알려 준다.
//   살핌 look(S, now) 은 화면이 아는 내 자료(client/src/state.js 의 state 와 같은 모양)만 읽는다.
//   돌려주는 것 { k, t: 한 줄 알림, n?, of?: 오늘 셈, go?: 데려갈 곳 }
//     k: ready 받을 것이 있다 | now 지금만 된다 | new 아직 시작하지 않았다 | day 오늘 할 몫이 남았다 | free 언제든 | done 오늘은 다 했다 | off 보여 줄 것이 없다
//   go: { quest } 임무로 | { obj } 목표가 있는 곳으로 | { panel, arg } 창 | { npc } | { nm: 1 } 밤장 | { fest: 1 } 잔치 마당 | { event } | { photo: 1 }
import { BLD, BEATS, MERIT, hasShare, levelOf, doneOf } from './gvil.js';
import { QUESTS, QUEST_BY_ID, questOpen } from './quests.js';
import { NPC_BY_ID, npcPlace, SPAWNS, landNo } from './world.js';
import { MONSTERS } from './monsters.js';
import { DUNGEONS, DUNGEON_IDS } from './dungeons.js';
import { PANELS, SEAL_MAX, sealCount, panelOpen, doneToday } from './folding.js';
import { NM, STALLS, SPOTS, taken, msToDusk } from './nightmarket.js';
import { TRIAL, weekKey } from './trial.js';
import { TUG } from './tug.js';
import { GOGAE } from './gogae.js';
import { GWI, gwiLeft } from './gwimun.js';
import { CROPS, HOMES, grown, jobDone } from './home.js';
import { FORM_IDS, FORMS, SECRETS } from './forms.js';
import { PATTERN_IDS, PATTERNS } from './talisman.js';
import { MATES, MATE_IDS } from './mates.js';
import { EO, TALE8, eosaLeft } from './eosa.js';
import { BOOK, PET, PET_IDS, kindsOf, petLv, petName } from './pets.js';
import { GUILD } from './guild.js';
import { FISH_IDS } from './fishing.js';
import { DEEDS } from './deeds.js';
import { AWAKEN_LV } from './awaken.js';
import { FIELD_EVENTS } from './fieldevents.js';
import { dayKey, dailyOf } from './daily.js';
import { SOUL, WANDERERS } from './trace.js';
import { HUNT, weekDream, depthName, dayIronLeft } from './dreamhunt.js';
import { INSIGHT, insightLeft, insightCost } from './insight.js';
import { BIMU, tierOf, bimuLeft } from './bimu.js';
import { JINE, JINE_NAME, jineTime } from './jine.js';
import { RELICS, RELIC_IDS, makeCost } from './relics.js';
import { SIGHTS, sightsOf, landFound, PLAY, playedToday, SIGHT_LANDS } from './sights.js';
import { BUGS, BUG_IDS } from './bugs.js';
import { POTS, POT_IDS } from './clay.js';
import { BREWS, JARS, ripe, ripeIn, stirNow } from './brew.js';
import { ORDER, TRIBUTE, orderTowns } from './orders.js';
import { VAN, RANKS, STOPS, ROUTE, rankOf } from './caravan.js';
import { SG, DAYS, NTH, cleanTg, nextDay, daysDone, dayDone, endsSeen, paidToday } from './sangun.js';
import { FT, FESTS, gamesOf, leftToday, festDay, nextFest, daysTo } from './festival.js';
import { josa } from './josa.js';

const has = (S, id) => (S.quests.done || []).includes(id), on = (S, id) => !!S.quests.active?.[id];
const mins = (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}` : `${m}분`; };
// 임무 줄기에서 다음에 할 것. 레벨이 모자라면 { wait: 레벨 }
export function nextOf(S, ids) {
  for (const id of ids) { if (has(S, id)) continue; const q = QUEST_BY_ID[id]; if (on(S, id)) return { id, q, on: true }; if (q.prereq && !has(S, q.prereq)) return null; return S.me.lv < q.lv ? { id, q, wait: q.lv } : { id, q }; }
  return null;
}
// 줄기의 첫 임무를 받으러 가라는 알림. 하는 중이면 그 임무로 데려간다
const start = (S, ids, to = 'new') => { const n = nextOf(S, ids); if (!n || n.wait) return null; const g = NPC_BY_ID[n.q.giver]; return { k: to, t: n.on ? `임무 「${n.q.name}」 하는 중` : `${npcPlace(g)}의 ${g.name}에게 「${n.q.name}」 받기`, go: { quest: n.id } }; };
const BOSSES = [...new Set(SPAWNS.filter((s) => MONSTERS[s.m].boss).map((s) => s.m))].sort((a, b) => MONSTERS[a].lv - MONSTERS[b].lv);
const STORY = QUESTS.filter((q) => /^mb?\d/.test(q.id));
const STORY_LAST = Math.max(...STORY.map((q) => q.lv));
export const storyNext = (S) => { const can = STORY.filter((q) => !has(S, q.id) && (!q.prereq || has(S, q.prereq))); return can.find((q) => on(S, q.id)) || can.filter((q) => q.lv <= S.me.lv).at(-1) || can[0] || null; };

// 임무 창을 열었을 때 먼저 보일 곳 { tab, id }. ready: 다 해서 마치기만 하면 되는 임무들, daily: 오늘의 일에서 받을 것의 수
//   처음 며칠(NEWBIE 레벨 아래)은 날마다 하는 일보다 큰 이야기가 먼저다. 나머지는 마칠 것 → 오늘의 일 → 하던 것 차례
export const NEWBIE = 15;
export function questFirst(S, ready = [], daily = 0) {
  const act = Object.keys(S.quests.active || {}), q = storyNext(S), mine = q && on(S, q.id) ? q.id : null;
  if (ready.length) return { tab: 'active', id: ready.includes(mine) ? mine : ready[0] };
  if (S.me.lv < NEWBIE && q && (mine || q.lv <= S.me.lv)) return { tab: mine ? 'active' : 'avail', id: q.id };
  if (daily) return { tab: 'daily', id: mine };
  return act.length ? { tab: 'active', id: mine || act[0] } : { tab: q && q.lv <= S.me.lv ? 'avail' : 'active', id: q?.id || null };
}

// cat: play 놀이 | fight 싸움 | life 살림 | folk 사람.  ic: marks.js 의 그림
const VIL_LV = GUILD.minLv;
export const ACTS = [
  { id: 'story', lv: 1, cat: 'fight', ic: 'g_story', c: '#ff8a5c', name: '큰 이야기', line: '검은 기운에 물든 산군의 언덕을 되찾는다',
    look(S) { const q = storyNext(S); if (!q) return { k: 'off' }; if (on(S, q.id)) return { k: 'day', t: `「${q.name}」 이어 하기`, go: { quest: q.id } }; return S.me.lv < q.lv ? { k: 'done', t: `다음 이야기는 레벨 ${q.lv}부터` } : { k: 'new', t: `${npcPlace(NPC_BY_ID[q.giver])}의 ${NPC_BY_ID[q.giver].name}에게 「${q.name}」 받기`, go: { quest: q.id } }; } },
  { id: 'daily', lv: 1, cat: 'life', ic: 'g_daily', c: '#ffc04d', name: '오늘의 일', line: '날마다 새로 나오는 의뢰와 나들이, 출석 보상',
    look(S) {
      const d = S.daily, go = { panel: 'quests', arg: 'daily' }; if (!d) return { k: 'off' };
      const qs = dailyOf(d), got = qs.filter((_, i) => d.c[i]).length, full = qs.filter((q, i) => d.p[i] >= q.obj.n && !d.c[i]).length, all = got === qs.length;
      if (S.att?.can) return { k: 'ready', t: '출석 보상을 받을 수 있습니다', go };
      if (full || (all && !d.b)) return { k: 'ready', t: full ? `끝낸 의뢰 ${full}개의 보상 받기` : '모두 끝낸 덤 받기', go };
      return all ? { k: 'done', t: '오늘 몫을 다 했습니다', n: got, of: qs.length } : { k: 'day', t: `남은 의뢰 ${qs.length - got}개`, n: got, of: qs.length, go };
    } },
  { id: 'fish', lv: 1, cat: 'life', ic: 'g_fish', c: '#4fb8e8', name: '낚시', line: '줄을 당기고 늦추며 낚고, 도감에 크기를 남긴다',
    look(S) { const b = S.life?.book || {}, n = FISH_IDS.filter((k) => b[k]).length; return { k: 'free', t: `도감 ${n} / ${FISH_IDS.length}`, go: { obj: { type: 'fish' } } }; } },
  { id: 'pick', lv: 2, cat: 'life', ic: 'g_pick', c: '#7fcf6a', name: '골라 캐기', line: '원하는 약초·광석·나무를 고르면 스스로 돌아다니며 캔다',
    look(S) { return { k: 'free', t: `채집 Lv.${S.life?.gather?.lv || 1}`, go: { panel: 'life', arg: 'pick' } }; } },
  { id: 'bug', lv: 3, cat: 'life', ic: 'g_bug', c: '#a6e36a', name: '풀벌레 채집', line: '살금살금 다가가 날개를 접는 순간 채를 휘두른다',
    look(S) { const B = S.life?.bugs || {}, n = BUG_IDS.filter((k) => B[k]).length, l = landNo(S.me.z || 0), left = BUG_IDS.filter((k) => !B[k] && BUGS[k].land === l).length; return { k: n ? 'free' : 'new', t: n ? `도감 ${n} / ${BUG_IDS.length}${left ? `, 이 땅에 못 본 것 ${left}종` : ''}` : '들판을 천천히 걸으면 풀숲에 나타납니다', go: { panel: 'life', arg: 'bugs' } }; } },
  { id: 'clay', lv: 4, cat: 'life', ic: 'g_clay', c: '#e8955a', name: '그릇 빚기', line: '물레에서 흙을 빚고 가마에 불을 땐다',
    look(S) { const lv = S.life?.clay?.lv || 1, nx = POT_IDS.find((k) => POTS[k].lv > lv); return { k: lv > 1 ? 'free' : 'new', t: nx ? `도자기 Lv.${POTS[nx].lv}에 ${josa(`'${POTS[nx].name}'`, '을')} 빚습니다` : '모든 그릇을 빚을 수 있습니다', go: { npc: 'potter_beomgol' } }; } },
  { id: 'brew', lv: 4, cat: 'life', ic: 'g_brew', c: '#f0b04a', name: '술과 장 담그기', line: '독에 담가 두고 때맞춰 저어, 익으면 떠낸다',
    look(S, now) {
      const L = S.life || {}, J = (L.jars || []).filter(Boolean), done = J.filter((j) => ripe(j, now) >= 1), stir = J.find((j) => stirNow(j, now) >= 0), go = { npc: 'tavern_beomgol' }, free = (L.own || JARS.base) - J.length;
      if (done.length) return { k: 'ready', t: `${BREWS[done[0].k].name}${done.length > 1 ? ` 외 ${done.length - 1}독` : ''} 다 익었습니다`, go };
      if (stir) return { k: 'ready', t: `${josa(BREWS[stir.k].name, '을')} 저어 줄 때입니다`, go };
      return free > 0 ? { k: J.length || (L.brew?.lv || 1) > 1 ? 'day' : 'new', t: `빈 독 ${free}개`, go } : { k: 'free', t: `가장 빠른 독까지 ${mins(Math.min(...J.map((j) => ripeIn(j, now))))}`, go };
    } },
  { id: 'order', lv: ORDER.lv, cat: 'life', ic: 'g_order', c: '#ff9ab0', name: '마을 부탁과 진상', line: '마을마다 필요한 물건을 가져다주고 단골이 된다',
    look(S, now) {
      const O = S.life?.ord || {}, T = orderTowns(S.me.lv), of = T.length * ORDER.per, today = O.d === dayKey(now), n = today ? T.reduce((a, t) => a + (O.o?.[t.id] || []).filter((x) => x[2]).length, 0) : 0, have = (id) => (S.inv || []).reduce((a, s) => a + (s?.id === id ? s.n || 1 : 0), 0);
      const can = today && T.find((t) => (O.o?.[t.id] || []).some((x) => !x[2] && have(x[0]) >= x[1])), at = can || T.find((t) => !today || (O.o?.[t.id] || []).some((x) => !x[2])) || T[0], npc = Object.values(NPC_BY_ID).find((q) => q.town === at.id && q.roles.includes('order')), go = npc && { npc: npc.id };
      if (can) return { k: 'ready', t: `${can.name}에서 찾는 물건을 가지고 있습니다`, n, of, go };
      return n >= of ? { k: 'done', t: S.me.lv >= TRIBUTE.lv && (O.tr | 0) < TRIBUTE.day ? `진상 궤 ${TRIBUTE.day - (O.tr | 0)}번 더 올릴 수 있습니다` : '오늘 부탁을 모두 들어주었습니다', n, of, go } : { k: 'day', t: `${at.name}의 부탁`, n, of, go };
    } },
  { id: 'photo', lv: 1, cat: 'play', ic: 'g_photo', c: '#ff9ac0', name: '사진 찍기', line: '자세와 표정, 빛과 틀을 골라 한 장 남긴다', look: () => ({ k: 'free', t: '풍경 좋은 곳에서 찍어 보세요', go: { photo: 1 } }) },
  { id: 'sight', lv: 1, cat: 'play', ic: 'g_sight', c: '#8fd0c0', name: '볼거리 수첩', line: '네 땅의 이름난 자리를 찾아가, 그곳에서만 되는 놀이를 한다',
    look(S, now) {
      if (!S.sg) return { k: 'off' }; const l = landNo(S.me.z), all = sightsOf(l), got = landFound(S.sg, l), go = { panel: 'map', arg: { tab: 'sight' } }, todo = all.filter((s) => s.act && S.sg.s.includes(s.id) && !playedToday(S.sg, s.act, now));
      if (got < all.length) return { k: got ? 'free' : 'new', t: `${SIGHT_LANDS[l].name}의 볼거리 ${got}/${all.length}`, go };
      return todo.length ? { k: 'day', t: `오늘 아직 안 한 놀이: ${todo.map((s) => PLAY[s.act].name).join(', ')}`, go } : { k: 'free', t: `볼거리 ${S.sg.s.length}/${SIGHTS.length}`, go };
    } },
  { id: 'mates', lv: 2, cat: 'folk', ic: 'g_mates', c: '#7fd08a', name: '동료', line: '함께 싸우고, 정이 들면 저마다의 이야기를 들려준다',
    look(S) { const n = MATE_IDS.filter((k) => S.mates?.own?.[k]).length; return n ? { k: 'free', t: n < MATE_IDS.length ? `함께하는 동료 ${n}명 · 다음은 ${MATES[MATE_IDS.find((k) => !S.mates.own[k])].name}` : '다섯 사람 모두와 함께합니다', go: { panel: 'mates' } } : start(S, ['f1']) || { k: 'new', t: '범골 촌장의 이야기를 따라가면 만납니다', go: { panel: 'mates' } }; } },
  { id: 'eosa', lv: EO.lv, cat: 'play', ic: 'g_eosa', c: '#ffce7a', name: '암행어사', line: '주마다 새 사건. 정체를 숨기고 묻고 살펴 범인을 가려낸 뒤, 마패를 들고 출두한다',
    look(S, now) {
      const e = S.eosa, go = { panel: 'eosa' }; if (!e) return { k: 'off' }; const st = start(S, ['eo1']); if (st) return st; const left = eosaLeft(e, now), n = EO.per - left, c = e.cur;
      if (c) return { k: 'ready', t: `${TALE8[c.t].name}: ${c.st === 'look' ? `남은 때 ${c.left}` : c.st === 'raid' ? '출두할 차례' : '판결을 기다립니다'}`, n, of: EO.per, go };
      return left ? { k: 'day', t: `이번 주에 들어온 사건 ${left}가지`, n, of: EO.per, go } : { k: 'done', t: '이번 주 사건을 모두 풀었습니다', n, of: EO.per, go };
    } },
  { id: 'pet', lv: 6, cat: 'play', ic: 'g_pet', c: '#8fd0ff', name: '요괴 길들이기', line: '지친 요괴에게 부적을 그려 붙여 벗으로 삼고, 데리고 다니며 키운다',
    look(S, now) {
      const P = S.pets, go = { panel: 'pets' }; if (!P) return { k: 'off' }; const n = kindsOf(P); if (!n) return start(S, ['z1', 'z2', 'yo1']) || { k: 'new', t: '지친 요괴에게 부적을 붙여 보세요', go: { obj: { type: 'pet' } } };
      const b = BOOK[P.got]; if (b && n >= b.n) return { k: 'ready', t: `요괴첩 ${b.n}종을 채운 상 받기`, go };
      const o = P.own[P.on]; if (!o) return { k: 'free', t: `요괴첩 ${n} / ${PET_IDS.length}. 데리고 다닐 요괴를 골라 보세요`, go };
      const fed = o.day === dayKey(now) ? o.g : 0; return { k: fed < PET.perDay && petLv(o.xp) < 10 ? 'day' : 'free', t: `${petName(P, P.on)} Lv.${petLv(o.xp)} · 요괴첩 ${n} / ${PET_IDS.length}`, n: fed, of: PET.perDay, go };
    } },
  { id: 'chest', lv: 4, cat: 'play', ic: 'g_chest', c: '#e0a860', name: '궤짝 찾기', line: '들판 구석에 숨은 보물 궤짝', look: () => ({ k: 'free', t: '가까운 궤짝으로 데려다줍니다', go: { obj: { type: 'chest' } } }) },
  { id: 'tal', lv: 4, cat: 'fight', ic: 'g_tal', c: '#ff9a5c', name: '부적 그리기', line: '싸우다 말고 시간을 늦춰, 손가락으로 무늬를 긋는다',
    look(S) { if (!S.dos?.tal) return start(S, ['z1', 'z2']) || { k: 'off' }; const nx = PATTERN_IDS.find((k) => PATTERNS[k].lv > S.me.lv); return { k: 'free', t: nx ? `레벨 ${PATTERNS[nx].lv}에 ${josa(`'${PATTERNS[nx].name}'`, '을')} 익힙니다` : '여섯 무늬를 모두 익혔습니다', go: { panel: 'dosul', arg: { tab: 'tal' } } }; } },
  { id: 'horse', lv: 5, cat: 'life', ic: 'g_horse', c: '#c89a6a', name: '말', line: '들말에게 살금살금 다가가 길들이고, 함께 달린다',
    look(S) { const l = S.horses?.list || []; if (!l.length) return start(S, ['h1']) || { k: 'new', t: '들말이 사는 곳으로 가기', go: { obj: { type: 'tame' } } }; const low = l.find((x) => x.full < 25); return low ? { k: 'ready', t: `${josa(low.n, '이')} 배가 고픕니다`, go: { panel: 'horse' } } : { k: 'free', t: `말 ${l.length}마리`, go: { panel: 'horse' } }; } },
  { id: 'trial', lv: TRIAL.minLv, cat: 'fight', ic: 'g_trial', c: '#e86a6a', name: '산군의 시련', line: '외딴 제단에서 층마다 가호를 하나씩 고르며 오른다',
    look(S, now) { const t = S.trial, go = { obj: { type: 'trial' } }, wk = weekKey(now), last = t.wk && t.wk !== wk ? t.wf : t.last; if (last >= 5) return { k: 'ready', t: `지난주 ${last}층의 보상 받기`, go }; const wf = t.wk === wk ? t.wf : 0; return { k: wf ? 'free' : t.best ? 'day' : 'new', t: wf ? `이번 주 ${wf}층, 가장 높이 ${t.best}층` : t.best ? `이번 주는 아직입니다. 가장 높이 ${t.best}층` : '연화에게 가면 제단에 오를 수 있습니다', go }; } },
  { id: 'nm', lv: NM.lv, cat: 'play', ic: 'g_nm', c: '#5fd8e0', name: '도깨비 밤장', line: '씨름과 장단, 물고기와 그림자로 값을 치르는 장',
    look(S, now) {
      const n = STALLS.filter((_, k) => S.nm?.day === dayKey(now) && taken(S.nm, k)).length, of = STALLS.length;
      if (S.nmk) return n >= of ? { k: 'done', t: '오늘 몫은 다 받았습니다. 겨루기는 언제든 됩니다', n, of, go: { nm: 1 } } : { k: 'now', t: `지금 ${SPOTS[S.nmk.i].name}에 섰습니다. 남은 가게 ${of - n}곳`, n, of, until: S.nmk.until, go: { nm: 1 } };
      return { k: n >= of ? 'done' : 'day', t: `다음 장까지 ${mins(msToDusk(S.day))}`, n, of };
    } },
  { id: 'fest', lv: FT.lv, cat: 'play', ic: 'g_fest', c: '#ffb05c', name: '절기 잔치', line: '새해와 설, 대보름, 단오, 한가위에만 며칠 열린다. 놀이로 복을 모아 잔치 옷으로 바꾼다',
    look(S, now) {
      const w = S.fest && now < S.fest.until ? S.fest : null;
      if (!w) { const n = nextFest(now); return n ? { k: 'free', t: `다음은 ${FESTS[n.id].name}, ${daysTo(n, now)}일 뒤` } : { k: 'off' }; }
      const F = FESTS[w.id], left = leftToday(S.ft || {}, w.id, now), of = gamesOf(w.id).length * FT.plays + 1, d = festDay(w, now), go = { fest: 1 };
      return { k: left ? 'now' : 'done', t: `${F.name} ${d.n}일째. ${left ? `오늘 받을 복 ${left}가지` : '오늘 받을 복은 다 받았습니다. 놀이는 언제든 됩니다'}`, n: of - left, of, go };
    } },
  { id: 'van', lv: VAN.lv, cat: 'play', ic: 'g_van', c: '#ffc25a', name: '짐수레 무역길', line: '소가 끄는 수레에 짐을 싣고 다른 마을까지 몰고 간다. 산적과 길손, 소나기를 넘어 성하게 닿을수록 많이 번다',
    look(S, now) {
      const v = S.van || { c: 0, n: 0, d: 0, day: '' }, go = { van: 1 }, t = v.trip; if (t) { const R = ROUTE[t.id]; return { k: 'now', t: `${STOPS[R.a === t.from ? R.b : R.a].name}으로 가던 수레가 길에 서 있습니다`.replace(/([가-힣])으로/, (_, c) => ((c.charCodeAt(0) - 0xac00) % 28 % 8 ? c + '으로' : c + '로')), go }; }
      const n = Math.min(VAN.paid, v.day === dayKey(now) ? v.d : 0); return { k: !v.n ? 'new' : n < VAN.paid ? 'day' : 'done', t: !v.n ? '짐터에 가서 첫 짐을 실어 보세요' : `${RANKS[rankOf(v.c)].name}. ${n < VAN.paid ? `오늘 신용이 쌓이는 길 ${VAN.paid - n}번 남음` : '오늘 신용은 다 쌓았습니다. 삯은 언제든 받습니다'}`, n, of: VAN.paid, go };
    } },
  { id: 'gvil', lv: VIL_LV, cat: 'play', ic: 'g_gvil', c: '#8fd68a', name: '문파 마을', line: '문파 사람들과 못가 빈터에 마을을 짓고, 밤이면 몰려오는 요괴에게서 당산나무를 지킨다',
    look(S, now) {
      const G = S.guild, V = G?.vil; if (!V) return { k: 'free', t: '문파를 세우거나 들어가면 못가 빈터가 우리 마을이 됩니다', go: { panel: 'people', arg: 'guild' } };
      const p = S.gv || {}, d = p.day === dayKey(now), share = hasShare(V) && !(d && p.s), beat = V.on && V.on.got.k < V.on.need.k ? Math.max(0, BEATS.day - (d ? p.k : 0)) : 0, hall = levelOf(V, 'hall'), raid = hall ? Math.max(0, MERIT.day - (d ? p.r : 0)) : 0, of = (hasShare(V) ? 1 : 0) + (V.on && V.on.got.k < V.on.need.k ? BEATS.day : 0) + (hall ? MERIT.day : 0), left = (share ? 1 : 0) + beat + raid;
      const t = !hall && !V.on ? '첫 건물인 대청부터 짓기로 정해 보세요' : [share ? '오늘의 몫 받기' : '', beat ? `터다지기 ${beat}번` : '', raid ? `온 상을 받는 야습 ${raid}번` : ''].filter(Boolean).join(', ') || (V.on ? `${BLD[V.on.id].name} 짓는 중 ${Math.floor(doneOf(V.on) * 100)}%` : '오늘 할 일은 다 했습니다');
      return { k: !hall && !V.on ? 'new' : left ? 'day' : 'done', t, n: of - left, of, go: { panel: 'vil', arg: share || beat ? 'daily' : raid ? 'raid' : undefined } };
    } },
  { id: 'tug', lv: VIL_LV, cat: 'play', ic: 'g_tug', c: '#ffb06a', name: '문파 큰줄다리기', line: '한 주 동안 다른 문파와 줄 하나를 마주 당긴다. 구령에 맞춰 당기고 버틴다',
    look(S, now) {
      if (!S.guild) return { k: 'free', t: '문파에 들어가면 함께 당길 수 있습니다', go: { panel: 'people', arg: 'guild' } };
      const p = S.gv || {}, n = p.day === dayKey(now) ? Math.min(TUG.day, p.t || 0) : 0, owe = S.tug?.owe; return { k: owe || n < TUG.day ? 'day' : 'done', t: owe ? '지난주 줄다리기의 상을 받으세요' : n < TUG.day ? `오늘 힘을 실을 수 있는 판 ${TUG.day - n}번 남음` : '오늘 힘은 다 실었습니다', n, of: TUG.day, go: { panel: 'vil', arg: 'tug' } };
    } },
  { id: 'home', lv: 6, cat: 'life', ic: 'g_home', c: '#f0b070', name: '우리 집', line: '빈집을 고쳐 꾸미고, 텃밭을 가꾸고, 동료에게 일을 맡긴다',
    look(S, now) {
      const m = S.home, go = { panel: 'home' }; if (!m?.lv) return start(S, ['o1']) || { k: 'off' };
      const ripe = (m.beds || []).filter((b) => b && grown(b, now) >= 1).length, back = Object.values(m.jobs || {}).filter((j) => jobDone(j, now)).length;
      if (ripe || back) return { k: 'ready', t: [ripe ? `다 자란 작물 ${ripe}이랑` : '', back ? `일을 마친 동료 ${back}명` : ''].filter(Boolean).join(', '), go: { panel: 'home', arg: { tab: ripe ? 'garden' : 'jobs' } } };
      const empty = HOMES[m.lv].beds - (m.beds || []).filter(Boolean).length, grow = (m.beds || []).filter(Boolean).map((b) => (1 - grown(b, now)) * CROPS[b.k].h * 3600000);
      return empty > 0 ? { k: 'day', t: `빈 텃밭 ${empty}이랑`, go: { panel: 'home', arg: { tab: 'garden' } } } : { k: 'free', t: grow.length ? `가장 빠른 작물까지 ${mins(Math.min(...grow))}` : HOMES[m.lv].name, go };
    } },
  { id: 'form', lv: FORMS.beom.lv, cat: 'play', ic: 'g_form', c: '#ff9a4a', name: '둔갑', line: '범, 수달, 두루미, 여우가 되어 못 가던 곳을 드나든다',
    look(S) { const own = S.dos?.f || [], n = start(S, ['z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7', 'z8', 'z9', 'z10'], own.length ? 'day' : 'new'); return n || (own.length ? { k: 'free', t: own.length < FORM_IDS.length ? `둔갑 ${own.length} / ${FORM_IDS.length}, 숨은 자리 ${S.dos.s.length} / ${SECRETS.length}` : `숨은 자리 ${S.dos.s.length} / ${SECRETS.length}`, go: { panel: 'dosul' } } : { k: 'off' }); } },
  { id: 'event', lv: 7, cat: 'fight', ic: 'g_event', c: '#d88aff', name: '돌발 사건', line: '사냥터 곁에서 가끔 벌어지는 소란',
    look(S, now) { const l = [...(S.events?.values?.() || [])].filter((e) => e.until > now); return l.length ? { k: 'now', t: `${FIELD_EVENTS[l[0].k].name}! ${mins(l[0].until - now)} 안에`, until: l[0].until, go: { event: l[0].id } } : { k: 'free', t: '사냥터에 있으면 몇 분에 한 번 벌어집니다' }; } },
  { id: 'soul', lv: 3, cat: 'folk', ic: 'g_soul', c: '#8fd0ff', name: '넋 달래기', line: '쓰러진 이가 남긴 넋 곁에 앉아 사연을 듣고 보내 준다',
    look(S, now) { const t = S.tr || {}, n = Math.min(SOUL.day, t.day === dayKey(now) ? (t.r | 0) + (t.d || []).length : 0), s = `들은 사연 ${(t.w || []).length} / ${WANDERERS.length}${S.souls?.size ? `, 남아 있는 사람의 넋 ${S.souls.size}` : ''}`; return { k: n >= SOUL.day ? 'done' : 'day', t: s, n, of: SOUL.day, go: { obj: { type: 'soul' } } }; } },
  { id: 'teller', lv: 5, cat: 'folk', ic: 'g_teller', c: '#ff9a6a', name: '주막 이야기꾼', line: '사람들이 정말로 겪은 일을 그림자극으로 들려준다',
    look(S, now) { return { k: S.tr?.td === dayKey(now) ? 'free' : 'day', t: S.tr?.td === dayKey(now) ? '들을 이야기가 아직 많습니다' : '오늘 처음 들으면 경험치 여운이 남습니다', go: { obj: { type: 'teller' } } }; } },
  { id: 'errand', lv: 9, cat: 'folk', ic: 'g_errand', c: '#ff8fa8', name: '마을 사람 돕기', line: '하루 한 번씩 되풀이되는 부탁들',
    look(S, now) { const day = dayKey(now), all = QUESTS.filter((q) => q.rep && q.lv <= S.me.lv && questOpen(q, S.quests.done || [])), n = all.filter((q) => S.quests.rep?.[q.id] === day).length; return !all.length ? { k: 'off' } : n >= all.length ? { k: 'done', t: '오늘 부탁은 다 들어주었습니다', n, of: all.length } : { k: 'day', t: `남은 부탁 ${all.length - n}개`, n, of: all.length, go: { obj: { type: 'errand' } } }; } },
  { id: 'dungeon', lv: Math.min(...DUNGEON_IDS.map((d) => DUNGEONS[d].minLv)), cat: 'fight', ic: 'g_dungeon', c: '#e8a24a', name: '던전', line: '저마다 다른 장치와 우두머리. 날마다 첫 보상이 크다',
    look(S, now) { const day = dayKey(now), all = DUNGEON_IDS.filter((d) => S.me.lv >= DUNGEONS[d].minLv), n = all.filter((d) => S.dun.day === day && S.dun.got[d]).length, nx = [...all].reverse().find((d) => !(S.dun.day === day && S.dun.got[d])); return n >= all.length ? { k: 'done', t: '오늘의 첫 보상을 다 받았습니다', n, of: all.length, go: { panel: 'dungeon' } } : { k: all.some((d) => S.dun.n[d]) ? 'day' : 'new', t: `${DUNGEONS[nx].name}의 첫 보상이 남았습니다`, n, of: all.length, go: { panel: 'dungeon', arg: nx } }; } },
  { id: 'fold', lv: PANELS[0].lv, cat: 'play', ic: 'g_fold', c: '#e8d8b8', name: '병풍 속 세상', line: '그림 속으로 들어가 이상한 규칙을 헤쳐 나온다',
    look(S, now) {
      const f = S.fold, open = PANELS.filter((p) => panelOpen(p, S.me.lv, { done: S.quests.done || [], active: S.quests.active || {} })), st = start(S, ['w1', 'w2', 'w3', 'w4', 'w5'], f?.s?.some(Boolean) ? 'day' : 'new');
      if (!open.length || (st && !f.s.some(Boolean))) return st || { k: 'off' };
      const left = open.filter((p) => !doneToday(f, p.n, now)), n = open.length - left.length;
      return left.length ? { k: 'day', t: `오늘 안 걸은 폭 ${left.length}개 · 도장 ${sealCount(f)} / ${SEAL_MAX}`, n, of: open.length, go: { obj: { type: 'fold', k: left.at(-1).id } } } : st || { k: 'done', t: `도장 ${sealCount(f)} / ${SEAL_MAX}`, n, of: open.length, go: { obj: { type: 'fold' } } };
    } },
  { id: 'tg', lv: SG.lv, cat: 'play', ic: 'g_tg', c: '#ffb84a', name: '산군의 하루', line: '산신당의 범 그림과 눈을 맞추면, 산군이 물들기 전 마지막 이레를 범의 몸으로 살아 본다',
    look(S, now) {
      const t = S.tg || cleanTg(null), n = nextDay(t, S.me.lv), d = daysDone(t), go = { tg: 1 }, soon = DAYS.find((o) => !dayDone(t, o.n));
      if (n >= 0) return { k: d ? 'day' : 'new', t: `${NTH[n]} ‘${DAYS[n].name}’ 차례`, n: d, of: 7, go };
      if (!paidToday(t, now)) return { k: 'day', t: d < 7 ? `다음 날은 레벨 ${soon.lv}부터 · 살아 본 날은 다시 볼 수 있습니다` : `본 끝 ${endsSeen(t)} / 3 · 아무 날이나 다시 살아 볼 수 있습니다`, n: d, of: 7, go };
      return { k: 'done', t: d < 7 ? `다음 날은 레벨 ${soon.lv}부터` : `본 끝 ${endsSeen(t)} / 3`, n: d, of: 7, go };
    } },
  { id: 'boss', lv: MONSTERS[BOSSES[0]].lv, cat: 'fight', ic: 'g_boss', c: '#ff6a6a', name: '우두머리', line: '들판 깊은 곳에서 되살아나는 큰 요괴',
    look(S) { const l = BOSSES.filter((m) => MONSTERS[m].lv <= S.me.lv + 1), up = [...l].reverse().find((m) => S.bosses?.[m]?.up); return up ? { k: 'free', up: 1, t: `${josa(MONSTERS[up].name, '이')} 나타나 있습니다`, go: { obj: { type: 'kill', target: up } } } : { k: 'free', t: `지금은 모두 쓰러져 있습니다` }; } },
  { id: 'relic', lv: 10, cat: 'fight', ic: 'g_relic', c: '#ffb52e', name: '전설 보물', line: '우두머리의 조각을 모아, 하나뿐인 전설 장비를 만든다',
    look(S) {
      const r = S.rel, go = { panel: 'relic' }; if (!r) return { k: 'off' };
      const open = RELIC_IDS.filter((k) => MONSTERS[RELICS[k].m].lv <= S.me.lv + 1 && !r.m[k]), full = open.find((k) => (r.f[k] || 0) >= makeCost(k).bits && MONSTERS[RELICS[k].m].lv <= S.me.lv), have = Object.keys(r.m).length;
      if (full) return { k: 'ready', t: `${josa(RELICS[full].bit, '을')} 다 모았습니다. 보물을 만들 수 있습니다`, go: { panel: 'relic', arg: full } };
      const near = open.sort((a, b) => (r.f[b] || 0) / RELICS[b].need - (r.f[a] || 0) / RELICS[a].need)[0];
      if (!near) return { k: 'free', t: `보물 ${have} / ${RELIC_IDS.length}`, go };
      return r.f[near] ? { k: 'free', t: `${RELICS[near].bit} ${r.f[near]} / ${RELICS[near].need}`, go: { panel: 'relic', arg: near } } : { k: 'new', t: `${josa(MONSTERS[RELICS[near].m].name, '을')} 쓰러뜨리면 조각을 얻습니다`, go: { panel: 'relic', arg: near } };
    } },
  { id: 'guild', lv: GUILD.minLv, cat: 'folk', ic: 'g_guild', c: '#9ab4ff', name: '문파', line: '뜻이 맞는 사람들과 주간 의뢰를 함께 채운다', look: (S) => ({ k: S.guild ? 'free' : 'new', t: S.guild ? `「${S.guild.n}」 레벨 ${S.guild.lv}` : '들어가거나 새로 세울 수 있습니다', go: { panel: 'people', arg: 'guild' } }) },
  { id: 'awaken', lv: AWAKEN_LV, cat: 'fight', ic: 'g_awaken', c: '#b89aff', name: '직업 각성', line: '제 그림자와 겨루어 두 번째 무기를 얻는다', look: (S) => start(S, ['k1', 'k2', 'k3', 'k4']) || { k: 'off' } },
  { id: 'jine', lv: JINE.lv, cat: 'fight', ic: 'g_jine', c: '#ff6a5a', name: JINE_NAME, line: '한 시간마다 지네골에 나타나는 거대한 지네를 함께 잡는다',
    look(S, now) {
      const T = jineTime(now), n = S.jn?.day === dayKey(now) ? S.jn.n : 0, of = JINE.day, over = T.open && S.jineOver === T.no, live = T.open && !over;
      if (live) return { k: 'now', t: '지금 지네골에 나타났습니다', n: Math.min(n, of), of, until: T.at + JINE.stay * 1000, go: { jine: 1 } };
      const left = over ? T.at + JINE.every * 1000 - now : T.left; return { k: n >= of ? 'done' : 'day', t: `다음은 ${mins(left)} 뒤`, n: Math.min(n, of), of, go: { npc: 'bori_jine' } };
    } },
  { id: 'gogae', lv: GOGAE.lv, cat: 'fight', ic: 'g_gogae', c: '#ff9a4a', name: '끝없는 고개', line: '떡 하나 주면 안 잡아먹지. 값을 치르며 넘는 끝없는 밤길',
    look(S, now) {
      const g = S.gg, go = { panel: 'gogae' }, wk = weekKey(now); if (!g) return { k: 'off' }; const last = g.wk && g.wk !== wk ? Math.max(g.last, g.wf) : g.last; if (last >= 3) return { k: 'ready', t: `지난주 ${last}고개의 상 받기`, go };
      const wf = g.wk === wk ? g.wf : 0; return { k: wf ? 'free' : g.best ? 'day' : 'new', t: wf ? `이번 주 ${wf}고개, 가장 멀리 ${g.best}고개` : g.best ? `이번 주는 아직입니다. 가장 멀리 ${g.best}고개` : '떡 셋을 들고 어디서든 떠날 수 있습니다', go };
    } },
  { id: 'gwimun', lv: GWI.lv, cat: 'fight', ic: 'g_gwimun', c: '#b98aff', name: '귀문', line: '내 전투력에 맞는 단을 골라 여는, 끝이 없는 도전',
    look(S, now) {
      const g = S.gwi, go = { panel: 'gwimun' }, wk = weekKey(now); if (!g) return { k: 'off' }; const last = g.wk && g.wk !== wk ? Math.max(g.last, g.wn) : g.last; if (last) return { k: 'ready', t: `지난주 ${last}단의 상 받기`, go };
      const of = GWI.daily, n = of - gwiLeft(g, dayKey(now)); return { k: !g.best ? 'new' : n >= of ? 'done' : 'day', t: g.best ? `가장 높이 ${g.best}단, 오늘 온전한 상 ${of - n}번 남음` : '강해질수록 더 높은 단이 열립니다', n, of, go };
    } },
  { id: 'bimu', lv: BIMU.lv, cat: 'fight', ic: 'g_bimu', c: '#ff7a6a', name: '비무 대회', line: '레벨도 장비도 두고, 솜씨로만 겨루는 세 판 두 승',
    look(S, now) {
      const b = S.bimu, go = { panel: 'bimu' }; if (!b) return { k: 'off' }; if (b.last || (b.wk && b.wn && b.wk !== weekKey(now))) return { k: 'ready', t: '지난주 급수의 상 받기', go };
      if (!b.w && !b.l) return { k: 'new', t: '첫 상대가 기다립니다. 어디서든 겨룰 수 있습니다', go };
      const n = BIMU.day - bimuLeft(b, now), won = b.day === dayKey(now) && b.dw; return { k: n >= BIMU.day ? 'done' : won ? 'free' : 'day', t: won ? `${tierOf(b.r).name} ${b.r}점` : `오늘 첫 승의 덤이 남았습니다 · ${tierOf(b.r).name} ${b.r}점`, n: Math.min(n, BIMU.day), of: BIMU.day, go };
    } },
  { id: 'hunt', lv: HUNT.lv, cat: 'fight', ic: 'g_hunt', c: '#a88aff', name: '꿈사냥', line: '쇠동이의 꿈에 들어가, 주마다 바뀌는 규칙 속에서 악몽을 쫓는다',
    look(S, now) {
      const h = S.hunt, go = { obj: { type: 'hunt' } }; if (!h) return { k: 'off' }; if (!h.best) return start(S, ['v1', 'v2']) || { k: 'new', t: '범골 대장간 옆의 쇠동이 찾아가기', go };
      const d = weekDream(now), w = h.wk === d.wk ? h.w : 0, of = Math.min(HUNT.max, h.best + 1); let n = 0; for (let i = 0; i < of; i++) if (w & (1 << i)) n++;
      return n < of ? { k: 'day', t: `이번 주 「${d.name}」 · ${depthName(of)}까지`, n, of, go } : dayIronLeft(h, now) ? { k: 'day', t: `오늘 더 얻을 꿈쇠 ${dayIronLeft(h, now)}개`, n, of, go } : { k: 'free', t: '이번 주 몫을 다 했습니다', go };
    } },
  { id: 'insight', lv: INSIGHT.lv, cat: 'life', ic: 'g_insight', c: '#7fe0c0', name: '깨달음', line: '마지막 레벨에 이른 뒤의 경험치가 쌓여, 여섯 갈래 길을 걷는다',
    look(S) {
      const i = S.ins, go = { panel: 'skills', arg: 'insight' }; if (!i) return { k: 'off' }; const left = insightLeft(i);
      return left ? { k: 'ready', t: `놓지 않은 깨달음 ${left}점`, go } : i.n >= INSIGHT.max ? { k: 'free', t: '깨달음이 가득 찼습니다', go } : { k: 'free', t: `${i.n}점 · 다음까지 ${Math.floor((100 * i.x) / insightCost(i.n))}%`, go };
    } },
  { id: 'deeds', lv: 1, cat: 'life', ic: 'g_deeds', c: '#ffd76a', name: '업적', line: '해 온 일이 쌓여 보상과 칭호가 된다',
    look(S) { const got = new Set(S.deeds?.got || []), can = DEEDS.filter((x) => (S.deeds?.cnt?.[x.key] || 0) >= x.n && !got.has(x.id)).length; return can ? { k: 'ready', t: `받지 않은 업적 보상 ${can}개`, go: { panel: 'deeds' } } : { k: 'free', t: `${got.size} / ${DEEDS.length}`, go: { panel: 'deeds' } }; } },
];
export const ACT_BY_ID = Object.fromEntries(ACTS.map((a) => [a.id, a]));

const RANK = { ready: 100, now: 88, new: 70, day: 56, free: 18, done: 0, off: -1 };
// 추천 순서를 더 밀거나 당긴다
const PUSH = { story: 12, deeds: -46, daily: 3, photo: -10, errand: -9, guild: -30, boss: 14, event: -6, fish: -2, horse: -3, dungeon: 5, fold: 4, tg: 6, hunt: 15, bimu: 7, jine: 6, gogae: 8, gwimun: 9, insight: -4, relic: 1 };
export function guideOf(S, now) {
  const list = ACTS.filter((a) => a.lv <= S.me.lv).map((a) => ({ a, ...a.look(S, now) })).filter((x) => x.k !== 'off');
  for (const x of list) { x.w = RANK[x.k] + (PUSH[x.a.id] || 0) + (x.k === 'new' ? Math.max(-14, (x.a.lv - S.me.lv) * 0.8) : 0); if (x.a.id === 'boss' && !x.up) x.w = 1; if (!x.go) x.w = Math.min(x.w, 5); }
  const by = [...list].sort((p, q) => q.w - p.w), top = by.filter((x) => x.w >= 10).slice(0, 3);
  return {
    top, day: list.filter((x) => x.of && x.k !== 'ready').sort((p, q) => (p.k === 'done') - (q.k === 'done')),
    all: by, soon: soonOf(S),
  };
}
// 곧 열리는 것: 새 놀 거리와 새 던전, 이야기
export function soonOf(S, max = 6) {
  const lv = S.me.lv, out = ACTS.filter((a) => a.lv > lv).map((a) => ({ lv: a.lv, ic: a.ic, c: a.c, name: a.name, line: a.line }));
  for (const id of DUNGEON_IDS) if (DUNGEONS[id].minLv > lv && DUNGEONS[id].minLv !== ACT_BY_ID.dungeon.lv) out.push({ lv: DUNGEONS[id].minLv, ic: 'd_' + id, c: DUNGEONS[id].color, name: DUNGEONS[id].name, line: '새 던전' });
  for (const p of PANELS.slice(1)) if (p.lv > lv) out.push({ lv: p.lv, ic: 'g_fold', c: '#e0d6c0', name: p.name, line: `병풍의 새 폭. ${p.rule}` });
  for (const f of FORM_IDS.slice(1)) if (FORMS[f].lv > lv) out.push({ lv: FORMS[f].lv, ic: 'f_' + f, c: FORMS[f].color, name: `${FORMS[f].name} 둔갑`, line: FORMS[f].line });
  return out.sort((a, b) => a.lv - b.lv).slice(0, max);
}
// 레벨이 올라 새로 열린 것
export const openedBy = (was, lv) => ACTS.filter((a) => a.lv > was && a.lv <= lv && a.lv > 1);
export { STORY_LAST };
