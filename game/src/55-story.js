/* 해무리뎐 · 이야기: 사람들, 의뢰, 지킴이 장면, 관아 방 */

const NPCS = {
  elder: { name: '마루 영감', spr: 'elder' }, jumo: { name: '주모 달래', spr: 'jumo' }, child: { name: '솔이', spr: 'child' },
  smith: { name: '대장장이 무쇠', spr: 'smith' }, granny: { name: '서낭 할미', spr: 'granny' },
  ghost: { name: '우물 각시', spr: 'ghost', when: () => !Q.done.s4 },
  chief2: { name: '누렁말 촌장', spr: 'chief2' }, peddler: { name: '방물장수 덕보', spr: 'peddler' },
  farmer: { name: '농부 만석', spr: 'farmer' }, farmer2: { name: '아낙 순덕', spr: 'farmer2' },
  seoN: { name: '서생원', spr: 'seoFree' }, oxN: { name: '누렁이', spr: 'oxFree' }
};

/* steps: {kill, n} 잡기 · {have, n, use?} 모으기 · {talk, lines} 찾아가 말하기 · {reach} 가 보기 · {flag} 일이 벌어지기 */
const QUESTS = {
  m1: { name: '곳간을 터는 들쥐', main: true, giver: 'elder',
    offer: ['허허, 정신이 드는가. 동짓날 새벽 나루터에 쓰러져 있던 걸 주모가 업어 왔다네.', '그날 밤 해무리가 깨지는 걸 온 고을이 보았지. 그 뒤로 짐승이고 도깨비고 죄다 탈이 났어.', '이름도 기억이 안 난다고? 그럼 당분간 길손이라 부르겠네.', '몸도 풀 겸 부탁 하나 하지. 동쪽 들판 들쥐들이 곳간을 털어 가니 다섯 마리만 쫓아 주게.'],
    steps: [{ kill: 'rat', n: 5, t: '들쥐 쫓기', where: '동쪽 들판' }], back: 'elder',
    done: ['손이 제법 맵구먼! 약조한 엽전일세. 약초도 좀 챙겨 가게.'], reward: { exp: 60, gold: 30, use: { herb: 3 } } },
  m2: { name: '씨름판 도깨비', main: true, giver: 'elder', after: 'm1',
    offer: ['다리 건너 남쪽 풀밭에서 새끼 도깨비들이 씨름판을 벌여 길이 막혔어.', '놈들 방망이가 매우니 멀리서 돌팔매부터 날리게. 셋만 혼내 주면 되네.'],
    steps: [{ kill: 'dok', n: 3, t: '새끼 도깨비 혼내기', where: '다리 건너 남쪽' }], back: 'elder',
    done: ['도깨비들이 줄행랑을 쳤다지? 자네, 보통 길손이 아니야.', '이 머리띠를 매게. 땀이 눈에 들어가면 싸움을 못 하는 법이지.'], reward: { exp: 150, gold: 60, gear: 'h1' } },
  m3: { name: '서낭당 어른', main: true, giver: 'elder', after: 'm2',
    offer: ['서낭당 할미께서 자네를 찾으시네. 마을 북동쪽, 오색 헝겊을 두른 큰 나무 아래 계시지.', '깨진 해무리 이야기를 들려주실 걸세.'],
    steps: [{ talk: 'granny', t: '서낭 할미 찾아가기', where: '마을 북동쪽 서낭나무',
      lines: ['왔느냐. 네 손의 그 금 간 방울, 내가 못 알아볼 줄 알았더냐.', '해무리는 하늘님이 열두 짐승에게 걸어 준 약속의 고리다. 그것이 열두 조각으로 깨져 흩어졌지.', '고을을 지키던 짐승들은 낯선 탈을 쓰고 넋을 잃었다. 탈이 난 게지.', '탈을 벗겨라. 죽이라는 말이 아니다. 벗기면 제정신이 돌아온다.'] }],
    reward: { exp: 80 } },
  m4: { name: '길을 고르다', main: true, giver: 'granny', after: 'm3',
    offer: ['지킴이 앞에 서려면 네 길부터 정해야 한다.', '다섯 고개를 넘거든 다시 오너라. 칼, 활, 굿, 가락 가운데 하나를 열어 주마.'],
    steps: [{ flag: 'cls', t: '길 고르기', where: '5레벨이 되면 서낭 할미에게' }], reward: { exp: 100 } },
  m5: { name: '곳간 밑의 소리', main: true, giver: 'elder', after: 'm4',
    offer: ['밤마다 곳간 밑에서 긁는 소리가 나네. 쥐 고을 지킴이 서생원 어른이 그 밑에 계시지.', '점잖던 어른이 탈을 쓴 뒤로는 굴쥐를 풀어 곳간을 다 털어 가네.', '곳간 앞 널문을 열어 두겠네. 깊은 곳까지 내려가 어른의 탈을 벗겨 주게.'],
    onStart: () => setFlag('cellar'),
    steps: [{ reach: 'gotgan2', t: '곳간굴 둘째 켜로 내려가기', where: '마을 남쪽 곳간 앞 널문' }, { flag: 'seo_freed', t: '탈 쓴 서생원을 되돌리기', where: '곳간굴 가장 깊은 방' }], back: 'granny',
    done: ['첫 조각이로구나. 방울이 우는 소리가 들리느냐.', '조각은 내가 서낭나무에 걸어 두마. 열두 개가 모이면 고리를 다시 엮을 수 있다.', '동쪽 길을 막던 흙바람이 걷혔다. 소 고을 누렁들로 가거라.'],
    onDone: () => setFlag('shard1'), reward: { exp: 500, gold: 200 } },
  m6: { name: '멈춘 가을걷이', main: true, giver: 'granny', after: 'm5',
    offer: ['누렁들은 벼가 익고도 거두지를 못하고 있다. 누렁말 촌장을 찾아가거라.'],
    steps: [{ talk: 'chief2', t: '누렁말 촌장 만나기', where: '동쪽 길 끝, 누렁들',
      lines: ['솔메에서 온 길손이오? 서낭 할미가 보낸 사람이라면 믿어 보겠소.', '논을 갈던 누렁이가 탈을 쓰고 사라진 뒤로, 허수아비는 걸어 다니고 메뚜기는 떼로 덤비오.', '가을걷이를 못 하면 겨울을 못 나오. 도와주시오.'] }],
    reward: { exp: 200 } },
  m7: { name: '걸어 다니는 허수아비', main: true, giver: 'chief2', after: 'm6',
    offer: ['논 한가운데 허수아비들이 사람만 보면 팔을 휘두르오.', '바닥이 붉어지면 물러서시오. 여덟만 눕혀 주면 논에 들어갈 수 있겠소.'],
    steps: [{ kill: 'scare', n: 8, t: '허수아비 눕히기', where: '누렁들의 벼 논' }], back: 'chief2',
    done: ['덕분에 서쪽 논은 거둘 수 있게 되었소. 주먹밥을 싸 왔으니 가져가시오.'], reward: { exp: 700, gold: 300, use: { rice: 3 } } },
  m8: { name: '메뚜기 떼', main: true, giver: 'chief2', after: 'm7',
    offer: ['이번에는 메뚜기요. 벤 논이고 안 벤 논이고 가리지 않고 갉아 먹소.', '하나를 치면 둘레가 다 달려드니 등 뒤를 조심하시오. 열둘만 쫓아 주시오.'],
    steps: [{ kill: 'hopper', n: 12, t: '메뚜기 떼 쫓기', where: '누렁들의 벤 논' }], back: 'chief2',
    done: ['하늘이 다 맑아졌소. 숫돌이라도 받아 가시오.'], reward: { exp: 900, gold: 350, mats: { stone: 4 } } },
  m9: { name: '진흙 던지는 놈들', main: true, giver: 'chief2', after: 'm8',
    offer: ['동쪽 무논에 논도깨비가 진을 쳤소. 멀리서 진흙을 던지는 놈들이오.', '곧게 서 있지 말고 옆으로 비켜서시오. 여덟만 몰아내 주시오.'],
    steps: [{ kill: 'muddok', n: 8, t: '논도깨비 몰아내기', where: '누렁들 동쪽 무논' }], back: 'chief2',
    done: ['이제 북동쪽 울타리 너머만 남았소. 누렁이가 거기 있소.', '울타리 문을 열어 두겠소. 그 아이의 탈을 벗겨 주시오.'], onDone: () => setFlag('oxgate'), reward: { exp: 1200, gold: 450 } },
  m10: { name: '누렁이를 찾아서', main: true, giver: 'chief2', after: 'm9',
    offer: ['누렁이는 새끼 때부터 내가 기른 소요. 사람을 받을 아이가 아니오.', '부디 살려서 탈만 벗겨 주시오.'],
    steps: [{ flag: 'ox_freed', t: '탈 쓴 누렁이를 되돌리기', where: '누렁들 북동쪽 울타리 너머' }], back: 'chief2',
    done: ['누렁이가 돌아왔소! 저 느릿한 걸음을 다시 보다니.', '둘째 조각은 서낭 할미께 전하겠소. 남쪽 고갯길의 눈도 녹기 시작했다 하오.', '고개 너머는 범 고을, 범바위골이오. 서낭 할미께 먼저 들러 보시오.'],
    onDone: () => setFlag('shard2'), reward: { exp: 2500, gold: 1000 } },

  s1: { name: '주모의 약초', giver: 'jumo', after: 'm1',
    offer: ['국밥에 넣을 약초가 떨어졌어. 들판에 흰 꽃 핀 풀 있지? 그게 약초야.', '다섯 뿌리만 캐다 줄래? 짚신 한 켤레 줄게.'],
    steps: [{ have: 'herb', use: true, n: 5, t: '약초 모으기', where: '들판의 흰 꽃 풀' }], back: 'jumo',
    done: ['고마워. 이걸 신으면 발이 한결 가벼울 거야.'], reward: { exp: 50, gold: 40, gear: 'f1' } },
  s2: { name: '솔이의 팽이', giver: 'child', after: 'm1',
    offer: ['길손님, 내 팽이 못 봤어? 다리 건너 풀밭에서 놀다가 도깨비 보고 놀라서 두고 왔어.', '남동쪽 끝이었던 것 같아. 찾아 주면 내 보물 줄게!'],
    steps: [{ have: 'top', n: 1, t: '팽이 찾기', where: '다리 건너 남동쪽 풀밭' }], back: 'child', take: true,
    done: ['내 팽이다! 고마워, 길손님. 이건 내가 아끼던 거야.'], reward: { exp: 70, gold: 20, use: { herb: 2 } } },
  s3: { name: '무쇠의 부탁', giver: 'smith', after: 'm2',
    offer: ['풀무에 댈 가죽이 모자라네. 쥐가죽 열 장만 구해 주게.', '대신 숫돌을 주지. 숫돌이 있어야 장비를 벼릴 수 있네.'],
    steps: [{ have: 'hide', n: 10, t: '쥐가죽 모으기', where: '들쥐와 굴쥐' }], back: 'smith', take: true,
    done: ['좋은 가죽이군. 숫돌일세. 벼리기는 실패해도 물건이 상하지는 않으니 겁내지 말게.'], reward: { exp: 120, gold: 50, mats: { stone: 4 } } },
  s4: { name: '우물 각시', giver: 'ghost', after: 'm4',
    offer: ['…비녀를 잃었어요. 곳간 밑 굴에 떨어뜨렸는데, 쥐들이 물어 갔어요.', '찾아 주시면 제가 지니던 것을 드릴게요. 저는 밤에만 여기 있어요.'],
    steps: [{ have: 'pin', n: 1, t: '녹슨 비녀 찾기', where: '곳간굴 둘째 켜의 궤짝' }], back: 'ghost', take: true,
    done: ['이거예요. 고마워요. 이제 우물가를 떠날 수 있겠어요.', '이건 드릴게요. 새 비녀는 제게 쓸모가 없으니까요.'], reward: { exp: 300, gear: 'a7' } },
  s5: { name: '얼룩 대장쥐', giver: 'smith', after: 's3',
    offer: ['동쪽 들판 끝에 얼룩무늬 대장쥐가 나타난다네. 한번 쓰러지면 한참 뒤에야 다시 나오지.', '그놈 꼬리로 좋은 노리개를 만들 수 있네. 잡아 보게.'],
    steps: [{ kill: 'bigrat', n: 1, t: '얼룩 대장쥐 잡기', where: '동쪽 들판 끝' }], back: 'smith',
    done: ['잡았군! 꼬리 셋이면 노리개 하나를 엮어 주지.'], reward: { exp: 250, gold: 120, mats: { stone: 3 } } },
  s6: { name: '농부의 볏단', giver: 'farmer', after: 'm6',
    offer: ['요괴들이 볏단을 다 물어 갔소. 열두 단만 되찾아 주시오.'],
    steps: [{ have: 'grain', n: 12, t: '볏단 되찾기', where: '허수아비와 메뚜기' }], back: 'farmer', take: true,
    done: ['이걸로 겨울을 나겠소. 주먹밥이라도 드시오.'], reward: { exp: 400, gold: 150, use: { rice: 5 } } },
  s7: { name: '외뿔 두목', giver: 'peddler', after: 'm7',
    offer: ['남동쪽 무논에 뿔 하나 달린 붉은 도깨비 두목이 있소. 장삿길이 막혀 죽을 맛이오.', '그놈을 잡아 주면 값을 톡톡히 치르겠소.'],
    steps: [{ kill: 'reddok', n: 1, t: '외뿔 두목 잡기', where: '누렁들 남동쪽 무논' }], back: 'peddler',
    done: ['정말 잡았소? 장삿길이 뚫렸구려! 약조한 값이오.'], reward: { exp: 1500, gold: 600, mats: { stone: 8 } } },
  s8: { name: '밤길의 불빛', giver: 'farmer2', after: 'm6',
    offer: ['밤마다 논두렁에 푸른 불이 떠다녀서 아이들이 잠을 못 자요.', '다섯만 꺼 주세요. 친정어머니가 주신 노리개를 드릴게요.'],
    steps: [{ kill: 'wisp', n: 5, t: '도깨비불 끄기', where: '밤의 들판' }], back: 'farmer2',
    done: ['이제 아이들이 자겠어요. 고마워요.'], reward: { exp: 500, gold: 200, gear: 'a5' } }
};
const QUEST_ORDER = Object.keys(QUESTS);

function setFlag(name) { if (flags[name]) return; flags[name] = 1; if (/^shard\d+$/.test(name)) Snd.jingle('shard'); storyEvent('flag', name); }
function qAvail(id) { const q = QUESTS[id]; return !Q.active[id] && !Q.done[id] && (!q.after || Q.done[q.after]); }
function qReady(id) { const st = Q.active[id]; return !!st && st.step >= QUESTS[id].steps.length; }
function stepMet(step, st) {
  if (step.kill) return st.n >= step.n;
  if (step.have) return (step.use ? inv.use[step.have] || 0 : inv.mats[step.have] || 0) >= step.n;
  if (step.flag) return !!flags[step.flag];
  if (step.count) return (flags[step.count] || 0) >= step.n;
  if (step.reach) return st.n > 0;
  return false;
}
function qCheck(id) {
  const q = QUESTS[id], st = Q.active[id];
  if (!st) return;
  while (st.step < q.steps.length && stepMet(q.steps[st.step], st)) { st.step++; st.n = 0; }
  if (st.step >= q.steps.length) {
    if (!q.back) qFinish(id);
    else if (!st.told) { st.told = 1; log(q.name + ' · ' + NPCS[q.back].name + '에게 돌아가자.', 'sys'); Snd.sfx('coin'); }
  }
  hudDirty = true;
}
function placeFinds() {
  (CUR.finds || []).forEach((f) => { if (Q.active[f.quest] && !inv.mats[f.mat] && !items.some((it) => it.mat === f.mat)) items.push({ type: 'mat', mat: f.mat, amt: 1, x: f.x, y: f.y, t: 0, shine: true }); });
}
function qStart(id) {
  const q = QUESTS[id];
  Q.active[id] = { step: 0, n: 0 };
  if (q.onStart) q.onStart();
  log('의뢰를 받았다 · ' + q.name, 'sys'); Snd.sfx('gong');
  placeFinds(); gigActors(); qCheck(id); saveSoon();
}
function qFinish(id, rw) {
  const q = QUESTS[id], r = rw || q.reward || {};
  delete Q.active[id]; Q.done[id] = 1;
  q.steps.forEach((s) => {          // 모아 온 것은 건네준다
    if (!s.have) return;
    if (s.use) inv.use[s.have] = Math.max(0, (inv.use[s.have] || 0) - s.n);
    else if (q.take) inv.mats[s.have] = Math.max(0, (inv.mats[s.have] || 0) - s.n);
  });
  log('의뢰를 마쳤다 · ' + q.name, 'sys'); Snd.jingle('quest');
  if (r.gold) { p.gold += r.gold; log('엽전 ' + r.gold + '닢을 받았다.', 'loot'); }
  for (const k in r.use || {}) giveUse(k, r.use[k]);
  for (const k in r.mats || {}) giveMat(k, r.mats[k]);
  if (r.gear) giveGear(makeGear(r.gear, true), '받았다');
  if (r.perm) { stats.taleHp = (stats.taleHp || 0) + r.perm; recalc(); }
  if (r.exp) gainExp(r.exp);
  if (q.onDone) q.onDone();
  hudDirty = true; saveSoon();
}
function storyEvent(type, arg) {
  for (const id in Q.active) {
    const q = QUESTS[id], st = Q.active[id], step = q.steps[st.step];
    if (!step) continue;
    if (type === 'kill' && step.kill === arg) { st.n++; if (st.n <= step.n) log(step.t + ' ' + st.n + '/' + step.n, 'sys'); }
    else if (type === 'enter' && step.reach === arg) st.n = 1;
    qCheck(id);
  }
  if (type === 'kill' && Q.bounty) Q.bounty.list.forEach((b) => { if (b.taken && !b.paid && b.mob === arg && b.got < b.n) { b.got++; if (b.got === b.n) { log('현상금 의뢰를 채웠다 · ' + MOBS[b.mob].name + '. 관아 방으로 가자.', 'sys'); Snd.sfx('coin'); } } });
}
function stepLine(id) {
  const q = QUESTS[id], st = Q.active[id];
  if (st.step >= q.steps.length) return NPCS[q.back].name + '에게 돌아가기';
  const s = q.steps[st.step];
  let n = '';
  if (s.kill) n = ' ' + st.n + '/' + s.n;
  else if (s.have) n = ' ' + Math.min(s.n, (s.use ? inv.use[s.have] : inv.mats[s.have]) || 0) + '/' + s.n;
  else if (s.count) n = ' ' + Math.min(s.n, flags[s.count] || 0) + '/' + s.n;
  return (typeof s.t === 'function' ? s.t() : s.t) + n + (s.where ? ' · ' + s.where : '');
}
function questText() {
  for (let i = QUEST_ORDER.length - 1; i >= 0; i--) { const id = QUEST_ORDER[i]; if (QUESTS[id].main && Q.active[id]) return stepLine(id); }
  for (let i = QUEST_ORDER.length - 1; i >= 0; i--) { const id = QUEST_ORDER[i]; if (QUESTS[id].main && qAvail(id)) return gwa(NPCS[QUESTS[id].giver].name) + ' 이야기하기'; }
  return flags.ending ? '이야기를 마쳤다 · 세상은 이어진다' : '고을 ' + shardCount() + '곳의 탈을 벗겼다';
}
function pinText() {
  if (inv.pin == null) return '';
  const r = RECIPES[inv.pin], base = r && resolveBase(r.base);
  if (!base) return '';
  return ITEMS[base].name + ' · ' + Object.keys(r.need).map((k) => MATS[k].name + ' ' + (inv.mats[k] || 0) + '/' + r.need[k]).join(', ');
}
function questMark(npc) {
  for (const id in Q.active) {
    const q = QUESTS[id], st = Q.active[id], s = q.steps[st.step];
    if ((qReady(id) && q.back === npc) || (s && s.talk === npc)) return '?';
  }
  for (const id of QUEST_ORDER) if (QUESTS[id].giver === npc && qAvail(id)) return '!';
  if (npc === 'granny' && Q.active.m4 && !p.cls && p.lv >= 5) return '?';
  return '';
}

/* ----- 말 걸기 ----- */
let talkId = '';
function npcTalk(n) {
  const id = n.id, name = n.name;
  talkId = id;
  n.dir = 'down';
  for (const qid in Q.active) {          // 마친 의뢰 돌려주기
    const q = QUESTS[qid];
    if (qReady(qid) && q.back === id) {
      if (q.choice) {          // 설화: 끝에서 고른다
        choose(name, q.choice.ask, q.choice.opts.map((o, i) => ({ t: o.t, f: () => { flags['tale_' + q.tale] = i ? 'b' : 'a'; say(name, o.lines, () => { qFinish(qid, o.reward); log('설화 조각을 얻었다 · ' + q.name.slice(5) + ' (' + taleCount() + '/' + TALES.length + ')', 'g2'); taleFlag(); }); } })));
        return;
      }
      say(name, q.done, () => qFinish(qid)); return;
    }
  }
  for (const qid in Q.active) {          // 찾아가 말하는 단계
    const q = QUESTS[qid], st = Q.active[qid], s = q.steps[st.step];
    if (s && s.talk === id) { if (s.cond && !s.cond()) { say(name, s.fail); return; } say(name, s.lines, () => { st.step++; st.n = 0; qCheck(qid); }); return; }
  }
  if (id === 'granny' && !p.cls && Q.active.m4) {
    if (p.lv >= 5) chooseClass(); else say(name, ['아직 다섯 고개를 넘지 못했구나. 지금은 ' + p.lv + '레벨이다. 5레벨이 되거든 오너라.']);
    return;
  }
  for (const qid of QUEST_ORDER) {          // 새 의뢰
    const q = QUESTS[qid];
    if (q.giver === id && qAvail(qid)) { say(name, q.offer, () => qStart(qid)); return; }
  }
  if (gigTalk(n)) return;
  const T = TALK[id];
  if (T) T(n);
}
const TALK = {
  elder(n) { say(n.name, [pick(['밤길을 조심하게. 등불 가까이 있으면 도깨비불도 함부로 못 덤비네.', '관아 방에 날마다 현상금 의뢰가 붙네. 엽전이 아쉬우면 들여다보게.', '자시가 되면 곳간 밑 쥐들이 유난히 사나워지네. 대신 귀한 것도 잘 흘린다더군.'])]); },
  jumo(n) {
    choose(n.name, isNight() ? '밤엔 들판에 도깨비불이 돌아다녀. 뭐 줄까?' : '어서 와. 뭐 줄까?', [
      { t: '국밥 한 그릇 (기운을 다 채운다)', f: () => { p.hp = p.mhp; p.mp = p.mmp; hudDirty = true; fx.push({ type: 'heal', e: p, t: 0, d: 600 }); Snd.sfx('heal'); log('국밥을 먹고 기운이 가득 찼다.', 'loot'); } },
      { t: '물건 사기', f: () => openShop('jumo') }].concat(flags.cook ? [{ t: '음식 만들기', f: () => openWin('cook:jumo', 0) }] : [], fest() && flags.festDay !== dayNo ? [{ t: fest().name + ' 음식 받기', f: () => { flags.festDay = dayNo; giveUse(fest().food, 2); say(n.name, [fest().line]); } }] : [], [{ t: '다음에 올게요', f: null }]));
  },
  child(n) { say(n.name, [pick(['길손님, 솟대 위 오리가 어젯밤에 울었어. 진짜야!', '밤이 되면 등불 옆에 있어야 해. 도깨비불이 따라오거든.', '나도 크면 탈을 쓰고 지킴이를 찾으러 갈 거야.', '할아버지가 그러는데, 해무리는 원래 열두 조각이래.', '검은 옷 입은 애가 서낭나무 위에 앉아 있었어. 고양이처럼.'])]); },
  smith(n) { say(n.name, ['어서 오게. 사든지, 만들든지, 벼리든지. 쇠는 두드릴수록 단단해지는 법이지.'], () => openShop('smith')); },
  granny(n) {
    const opts = [{ t: '해무리 이야기를 듣는다', f: () => say(n.name, ['조각은 지금 ' + shardCount() + '개가 서낭나무에 걸려 있다. 열두 개가 모여야 고리가 된다.', '탈은 누가 씌웠을까. 열두 자리에 들지 못한 짐승이 하나 있었다는 옛말이 있지.']) }];
    if (p.cls) opts.unshift({ t: '길을 바꾼다 (엽전 ' + p.lv * 60 + '닢)', f: () => { if (p.gold < p.lv * 60) { say(n.name, ['빈손으로 길을 바꿀 수는 없다. 엽전을 모아 오너라.']); return; } chooseClass(true); } });
    if (p.cls && p.lv >= BRANCH_LV) opts.unshift({ t: inv.branch[p.cls] ? '갈래를 바꾼다' : '갈래를 고른다', f: () => chooseBranch(n) });
    opts.push({ t: '물러간다', f: null });
    choose(n.name, '무엇이 궁금하냐.', opts);
  },
  ghost(n) { say(n.name, ['…달이 밝네요.']); },
  chief2(n) { say(n.name, [pick(['누렁들의 쌀은 열두 고을에서 으뜸이었소.', '축시가 되면 논의 요괴들이 사나워지오. 그 시간엔 조심하시오.', '방물장수 덕보는 믿을 만한 사람이오. 재료를 가져가면 좋은 걸 만들어 주오.'])]); },
  peddler(n) { say(n.name, ['어서 오시오! 없는 것 빼고 다 있소. 재료를 가져오면 만들어도 드리오.'], () => openShop('peddler')); },
  farmer(n) { say(n.name, [pick(['허수아비가 팔을 들면 바닥이 붉어지오. 그때 한 발 물러서면 되오.', '올해는 풍년이었는데… 거두지를 못하니 속이 타오.'])]); },
  farmer2(n) {
    choose(n.name, '먼 길 오셨네요. 쉬어 가시겠어요?', [
      { t: '쉬어 간다 (기운을 다 채운다)', f: () => { p.hp = p.mhp; p.mp = p.mmp; hudDirty = true; fx.push({ type: 'heal', e: p, t: 0, d: 600 }); Snd.sfx('heal'); log('한숨 돌리고 기운이 가득 찼다.', 'loot'); } },
      { t: '괜찮습니다', f: null }]);
  },
  seoN(n) { rematch(n, 'seo'); }, oxN(n) { rematch(n, 'ox'); }
};
const shardCount = () => { let n = 0; for (let i = 1; i <= 12; i++) if (flags['shard' + i]) n++; return n; };
/* 지킴이마다의 말: 다시 겨루자는 말, 오늘은 끝났다는 말, 다시 겨룬 뒤의 말, 탈이 벗겨지는 장면 */
const BOSSTXT = {
  seo: { ask: '허허, 길손이로군. 탈이 없으니 머리가 다 맑네. 몸이나 풀 겸 겨뤄 보겠나? 하루에 한 번일세.', rest: '오늘은 이미 겨뤘네. 날이 바뀌거든 오게.', again: '허허, 좋은 겨룸이었네. 날이 바뀌거든 또 오게.',
    scene: ['탈이 쩍 갈라지더니 바닥으로 떨어진다.', '서생원: …어허, 이게 무슨 꼴인가. 내가 곳간을 털었다고?', '서생원: 동짓날 밤, 검은 옷을 입은 아이가 이 탈을 내밀었네. 쓰는 순간부터 기억이 없어.', '서생원: 이 탈은 자네가 가지게. 자네 손에서는 얌전하군. 그리고 이것, 내 품에 박혀 있던 빛 조각일세.', '해무리 조각을 얻었다. 금 간 방울이 맑게 운다.'] },
  ox: { ask: '음머… (누렁이가 느릿느릿 고개를 숙인다. 겨루자는 뜻 같다. 하루에 한 번.)', rest: '(누렁이는 되새김질만 한다. 날이 바뀌면 다시 오자.)', again: '(누렁이가 꼬리를 흔든다. 즐거웠던 모양이다.)',
    scene: ['탈이 두 쪽으로 갈라져 논바닥에 떨어진다.', '누렁이가 큰 눈을 끔벅이더니, 길손의 손을 핥는다.', '뿔 사이에 박혀 있던 빛 조각이 굴러떨어진다.', '해무리 조각을 얻었다. 방울 소리가 한층 또렷해졌다.'] }
};
function rematch(n, mob) {
  const B = CUR.boss, T = BOSSTXT[mob];
  if (flags[B.flag + '_day'] === dayNo) { say(n.name, [T.rest]); return; }
  choose(n.name, T.ask, [{ t: '겨룬다', f: () => {
    if (occ.get(K(n.x, n.y)) === n) occ.delete(K(n.x, n.y));
    npcs.splice(npcs.indexOf(n), 1);
    const m = makeMob(mob, B.x, B.y, null);
    m.aggro = true; m.bt = 2000; m.busy = 0; m.spr = SPR[mob + 'Free']; m.name = NPCS[mob + 'N'].name;
    Snd.setMood(CUR.music);
  } }, { t: '다음에', f: null }]);
}
function chooseClass(paid) {
  const opts = Object.keys(CLASSES).map((k) => ({ t: CLASSES[k].road + ' · ' + CLASSES[k].name, sub: CLASSES[k].desc, f: () => pickClass(k, paid) }));
  opts.push({ t: '조금 더 생각해 보겠습니다', f: null });
  choose('서낭 할미', '어느 길을 걷겠느냐. 나중에 내게 오면 다른 길로 바꿔 줄 수도 있다.', opts);
}
function pickClass(k, paid) {
  if (p.cls === k) { say('서낭 할미', ['이미 그 길 위에 있지 않느냐.']); return; }
  if (paid) p.gold -= p.lv * 60;
  const C = CLASSES[k];
  p.cls = k;
  p.slots = p.slots.map((id) => (id && SKILLS[id].cls && SKILLS[id].cls !== k ? null : id));
  let own = inv.gear.filter((it) => ITEMS[it.base].wt === C.wt && ITEMS[it.base].lv <= p.lv).sort((a, b) => ITEMS[b.base].st.atk - ITEMS[a.base].st.atk)[0];
  if (!own) { own = makeGear(C.wt + '1', false); giveGear(own, '받았다'); }
  inv.eq.w = own;
  refreshLook(); recalc(); p.hp = p.mhp; p.mp = p.mmp;
  SKILL_ORDER.forEach((id) => { if (knows(id) && p.slots.indexOf(id) < 0) { const e = p.slots.indexOf(null); if (e >= 0) p.slots[e] = id; flags['sk_' + id] = 1; } });
  fx.push({ type: 'levelup', e: p, t: 0, d: 1100 }); Snd.sfx('level');
  log(C.road + '에 들어섰다. 이제 ' + C.name + '.', 'sys');
  setFlag('cls'); hudDirty = true; saveSoon();
  say('서낭 할미', ['이제 너는 ' + C.name + '다. ' + C.desc, '기술은 고개를 넘을 때마다 하나씩 열린다. 8, 12, 16레벨을 기다려라.']);
}

/* ----- 지킴이의 탈이 벗겨지는 장면 ----- */
function bossScene(id, again, x, y) {
  const B = CUR.boss, npcId = id + 'N', def = NPCS[npcId];
  const stand = () => { if (!occ.get(K(B.x, B.y))) npcs.push(ent({ kind: 'npc', id: npcId, name: def.name, spr: SPR[def.spr], x: B.x, y: B.y, home: null, roam: 0, think: 0 })); Snd.setMood(moodNow()); };
  if (again) { say(def.name, [BOSSTXT[id].again], stand); return; }
  if (BOSSTXT[id].after) { say('', BOSSTXT[id].scene, () => { flags[B.flag] = 1; BOSSTXT[id].after(stand); storyEvent('flag', B.flag); saveSoon(); }); return; }
  say('', BOSSTXT[id].scene, () => { giveMask(id); stand(); storyEvent('flag', B.flag); saveSoon(); });
}

/* ----- 관아 방: 날마다 바뀌는 현상금 석 장 ----- */
function bountyPool() {
  const pool = ['rat', 'dok'];
  if (flags.cellar) pool.push('caverat', 'nailrat', 'firewisp');
  if (flags.shard1) pool.push('scare', 'hopper', 'muddok');
  if (flags.shard2) pool.push('wolf', 'boar', 'chang');
  REGIONS.forEach((R) => { if (flags['shard' + (R.n - 1)]) R.mobs.forEach((q) => pool.push(q.id)); });
  return pool;
}
function todayBounties() {
  if (Q.bounty && Q.bounty.day === dayNo) return Q.bounty;
  const r = mulberry(dayNo * 7919 + 17), pool = bountyPool(), list = [];
  const kill = () => { const mob = pool.splice(Math.floor(r() * pool.length), 1)[0], def = MOBS[mob], n = 8 + Math.floor(r() * 8); return { mob: mob, n: n, got: 0, taken: false, paid: false, gold: Math.round(def.lv * n * 4 + 20), exp: Math.round(def.exp * n * 0.5), stone: 1 + Math.floor(def.lv / 5) }; };
  list.push(kill());
  /* 둘째 장: 이름난 요괴 하나, 아니면 또 잡기 */
  const elites = ['bigrat'].concat(flags.cellar ? ['cavelord'] : [], flags.shard1 ? ['reddok'] : [], flags.shard2 ? ['jangsan'] : [], REGIONS.filter((R) => flags['shard' + (R.n - 1)]).map((R) => R.elite.id));
  if (r() < 0.5) { const mob = elites[Math.floor(r() * elites.length)], def = MOBS[mob]; list.push({ mob: mob, n: 1, got: 0, taken: false, paid: false, gold: Math.round(def.lv * 30 + 60), exp: Math.round(def.exp * 0.8), stone: 2 + Math.floor(def.lv / 4) }); }
  else if (pool.length) list.push(kill());
  /* 셋째 장: 재료 모으기, 낚시, 도깨비 굴 가운데 하나 */
  const L = Math.max(1, p.lv), kinds = ['mat'].concat(flags.rod ? ['fish'] : [], flags.shard1 ? ['deep'] : []), kind = kinds[Math.floor(r() * kinds.length)];
  if (kind === 'fish') { const n = 3 + Math.floor(r() * 3); list.push({ kind: 'fish', n: n, base: stats.fish || 0, taken: false, paid: false, gold: Math.round(L * n * 9 + 30), exp: Math.round(needExp(L) * 0.03 * n), stone: 1 + Math.floor(L / 6) }); }
  else if (kind === 'deep') { const n = 3 + Math.floor(r() * 3); list.push({ kind: 'deep', n: n, base: stats.floors || 0, taken: false, paid: false, gold: Math.round(L * n * 12 + 40), exp: Math.round(needExp(L) * 0.04 * n), stone: 2 + Math.floor(L / 5) }); }
  else if (pool.length) { const def = MOBS[pool[Math.floor(r() * pool.length)]], mat = def.loot.mats && def.loot.mats[0] ? def.loot.mats[0][0] : 'hide', n = 6 + Math.floor(r() * 5); list.push({ kind: 'mat', mat: mat, n: n, taken: false, paid: false, gold: Math.round(def.lv * n * 7 + 30), exp: Math.round(def.exp * n * 0.6), stone: 1 + Math.floor(def.lv / 5) }); }
  const fb = festBounty();
  if (fb) list.push(fb);
  Q.bounty = { day: dayNo, list: list };
  return Q.bounty;
}
/* 현상금 한 장을 얼마나 채웠나 */
function bountyGot(b) { return b.kind === 'mat' ? inv.mats[b.mat] || 0 : b.kind === 'fish' ? (stats.fish || 0) - b.base : b.kind === 'deep' ? (stats.floors || 0) - b.base : b.got; }
function bountyPay(b) {
  const g = Math.round(b.gold * (termIdx() === 18 ? 1.5 : 1));
  if (b.kind === 'mat') inv.mats[b.mat] = Math.max(0, (inv.mats[b.mat] || 0) - b.n);
  b.paid = true; p.gold += g;
  log('현상금 ' + g + '닢을 받았다.', 'loot'); Snd.sfx('coin');
  giveMat('stone', b.stone); gainExp(b.exp); hudDirty = true; saveSoon();
}
