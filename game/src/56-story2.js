/* 해무리뎐 · 이야기 2: 범바위골, 낚시, 도깨비 굴 */

Object.assign(NPCS, {
  hunter: { name: '사냥꾼 억쇠', spr: 'hunter' }, herbwife: { name: '심마니 할멈', spr: 'herbwife' }, hunter2: { name: '포수 돌쇠', spr: 'hunter2' },
  gobl: { name: '도깨비 장수 김서방', spr: 'gobl', when: () => !!flags.shard1 }, tigerN: { name: '산군', spr: 'tigerFree' }
});

Object.assign(QUESTS, {
  m11: { name: '눈 녹은 고갯길', main: true, giver: 'granny', after: 'm10',
    offer: ['둘째 조각을 걸었더니 남쪽 고갯길의 눈이 녹았다.', '고개 너머 범바위골은 범 고을이다. 그곳 지킴이 산군은 산의 임금이지.', '누렁들 남쪽 끝으로 내려가 사냥막의 억쇠를 찾아라. 무뚝뚝해도 속은 깊은 사내다.'],
    steps: [{ talk: 'hunter', t: '사냥꾼 억쇠 만나기', where: '누렁들 남쪽 고개 너머, 범바위골',
      lines: ['…서낭 할미가 보냈다고. 멀리서 왔군.', '산군이 탈을 쓴 뒤로 산이 뒤집혔소. 늑대는 사냥막까지 내려오고, 숲에서는 밤낮으로 곡소리가 나오.', '범에게 잡혀간 넋을 창귀라 하오. 요즘 그게 숲에 가득하오.', '손을 보태 주겠다면 마다하지 않겠소.'] }],
    reward: { exp: 800 } },
  m12: { name: '사냥막을 넘보는 늑대', main: true, giver: 'hunter', after: 'm11',
    offer: ['늑대부터 치워야 하오. 냇물 이쪽저쪽으로 무리 지어 다니오.', '하나를 건드리면 둘레가 다 덤비니 등을 바위에 대고 싸우시오. 열 마리요.'],
    steps: [{ kill: 'wolf', n: 10, t: '늑대 쫓기', where: '사냥막 남쪽 눈밭' }], back: 'hunter',
    done: ['솜씨가 좋소. 육포를 좀 싸 두었소. 주먹밥보다 든든하오.'], reward: { exp: 3500, gold: 600, use: { jerky: 4 } } },
  m13: { name: '성난 멧돼지', main: true, giver: 'hunter', after: 'm12',
    offer: ['냇물 건너 동쪽에 멧돼지 떼가 있소. 눈이 뒤집혀서 사람만 보면 들이받소.', '바닥이 붉어지면 옆으로 한 걸음. 들이받고 나면 잠깐 멍해지니 그때 치시오. 여덟 마리요.'],
    steps: [{ kill: 'boar', n: 8, t: '멧돼지 잡기', where: '냇물 건너 동쪽 눈밭' }], back: 'hunter',
    done: ['이제 숲길이 열리겠소. 깊은 숲으로 가는 남쪽 길을 터 두겠소.', '거기는 창귀의 땅이오. 심마니 할멈이 그쪽 일을 잘 아오.'], onDone: () => setFlag('deepwood'), reward: { exp: 4500, gold: 800, mats: { stone: 6 } } },
  m14: { name: '숲의 곡소리', main: true, giver: 'herbwife', after: 'm13',
    offer: ['깊은 숲에서 우는 것들은 범에게 잡혀간 사람들이야. 내 아들도 거기 있을 게다.', '산군이 제정신일 때는 사람을 해치지 않았어. 탈이 넋을 붙들고 있는 게지.', '창귀 열을 달래 다오. 쓰러뜨리면 잠깐이나마 쉴 수 있단다.'],
    steps: [{ kill: 'chang', n: 10, t: '창귀 달래기', where: '범바위골 깊은 숲' }], back: 'herbwife',
    done: ['곡소리가 잦아들었구나. 고맙다.', '이 댕기는 숲에서 주운 것이다. 누구 것인지는 나도 모른다.'], reward: { exp: 6000, gold: 900, gear: 'a8' } },
  m15: { name: '사람 흉내를 내는 흰 짐승', main: true, giver: 'hunter', after: 'm14',
    offer: ['숲 남동쪽에 희고 긴 털의 짐승이 있소. 장산범이오.', '사람 목소리를 흉내 내어 창귀를 불러들이는 놈이오. 그놈이 범바위로 가는 길목을 막고 있소.'],
    steps: [{ kill: 'jangsan', n: 1, t: '장산범 잡기', where: '깊은 숲 남동쪽' }], back: 'hunter',
    done: ['그놈을 잡았소? …대단하오.', '범바위로 가는 길목이 열렸소. 깊은 숲 남동쪽 끝이오.'], onDone: () => setFlag('tigergate'), reward: { exp: 7000, gold: 1200, mats: { stone: 8 } } },
  m16: { name: '산의 임금', main: true, giver: 'hunter', after: 'm15',
    offer: ['산군은 내 아비를 살려 준 적이 있소. 덫에 걸린 아비 곁을 밤새 지켰다 하오.', '그런 임금이 탈 하나에 저리되었소. 부디 벗겨 주시오.'],
    steps: [{ flag: 'tiger_freed', t: '탈 쓴 산군을 되돌리기', where: '깊은 숲 남동쪽 끝, 범바위' }], back: 'hunter',
    done: ['숲이 조용해졌소. 창귀들도 길을 찾아 떠나는 모양이오.', '셋째 조각은 내가 고개를 넘어 서낭 할미께 전하겠소.', '산군이 그러더군. 탈을 내민 아이는 토끼 고을 쪽으로 갔다고. 달이 유난히 큰 곳이라 하오.', '(여기까지가 지금 만들어진 이야기입니다. 토끼 고을은 다음 판에서 열립니다.)'],
    onDone: () => setFlag('shard3'), reward: { exp: 12000, gold: 3000 } },

  s9: { name: '주모의 낚싯대', giver: 'jumo', after: 'm2',
    offer: ['죽은 영감이 쓰던 낚싯대가 있어. 썩히느니 길손이 써.', '물가에 서서 큰 단추를 누르면 찌를 던져. 느낌표가 뜰 때 한 번 더 누르면 돼.', '붕어 세 마리만 낚아 와. 그럼 부엌에서 음식도 만들어 줄게.'],
    onStart: () => setFlag('rod'),
    steps: [{ have: 'f1', use: true, n: 3, t: '붕어 낚기', where: '마을 앞 냇물' }], back: 'jumo',
    done: ['제법인데? 이제 물고기를 가져오면 구이든 어죽이든 만들어 줄게.', '밤에는 메기가 잘 물고, 아주 드물게 황금 잉어가 올라온대.'], onDone: () => setFlag('cook'), reward: { exp: 150, gold: 40, use: { grill: 2 } } },
  s10: { name: '도깨비 굴 다섯 켜', giver: 'gobl', after: 'm5',
    offer: ['어이, 사람! 나는 김서방. 도깨비지만 장사를 하지.', '저 굴은 들어갈 때마다 길이 바뀌어. 깊이 내려갈수록 센 놈이 나오고, 궤짝에는 도깨비 엽전이 들어 있지.', '다섯 켜까지 내려갔다 와 봐. 엽전을 가져오면 귀한 것과 바꿔 줄게.'],
    steps: [{ flag: 'deep5', t: '도깨비 굴 다섯째 켜까지 내려가기', where: '솔메 남쪽 풀밭 끝의 굴' }], back: 'gobl',
    done: ['정말 갔다 왔네! 사람치고 제법이야.', '다섯 켜마다 길목이 있어. 한번 닿은 길목에서는 다음에 바로 시작할 수 있지.'], reward: { exp: 600, gold: 200, mats: { token: 5 } } },
  s11: { name: '심마니의 약초', giver: 'herbwife', after: 'm11',
    offer: ['눈 속에서는 약초 찾기가 힘들어. 열 뿌리만 구해 다오.', '대신 육포를 주마. 산에서는 이게 약이야.'],
    steps: [{ have: 'herb', use: true, n: 10, t: '약초 모으기', where: '흰 꽃 핀 풀' }], back: 'herbwife',
    done: ['이만하면 겨울을 나겠다. 가져가거라.'], reward: { exp: 1500, gold: 300, use: { jerky: 5 } } },
  s12: { name: '포수의 가죽', giver: 'hunter2', after: 'm12',
    offer: ['형님처럼 되려면 가죽옷부터 있어야 하는데, 나는 아직 늑대가 무서워.', '늑대 가죽 열다섯 장만 구해 줘. 내가 모은 숫돌을 다 줄게!'],
    steps: [{ have: 'pelt', n: 15, t: '늑대 가죽 모으기', where: '범바위골의 늑대' }], back: 'hunter2', take: true,
    done: ['이걸로 옷을 지어야지! 약속한 숫돌이야.'], reward: { exp: 3000, gold: 500, mats: { stone: 8 } } },
  s13: { name: '황금 잉어', giver: 'child', after: 's9',
    offer: ['길손님, 낚시한다며? 할아버지가 그러는데 냇물에 황금 잉어가 산대.', '한 마리만 낚아다 줘! 그럼 내가 주운 반짝이는 걸 줄게.'],
    steps: [{ have: 'f4', use: true, n: 1, t: '황금 잉어 낚기', where: '아무 물가 · 아주 드물다' }], back: 'child',
    done: ['우와, 진짜다! 진짜 황금빛이야!', '이건 우물가에서 주운 거야. 잉어 비늘 같지?'], reward: { exp: 800, gear: 'a11' } }
});
['m11', 'm12', 'm13', 'm14', 'm15', 'm16', 's9', 's10', 's11', 's12', 's13'].forEach((id) => QUEST_ORDER.push(id));

BOSSTXT.tiger = { ask: '어흥… 길손이로구나. 담배 한 대 피울 참에 몸이나 풀어 보겠느냐. 하루에 한 번이다.', rest: '오늘은 되었다. 날이 바뀌거든 오너라.', again: '껄껄, 좋구나. 날이 바뀌거든 또 오너라.',
  scene: ['탈이 산산이 부서져 눈 위에 흩어진다.', '산군: …어흥. 길고 사나운 꿈을 꾸었구나.', '산군: 검은 옷의 아이가 왔었다. 열두 자리에 들지 못한 것이 서럽다며 울더구나. 달래 주려다 탈을 받았지.', '산군: 그 아이는 달이 큰 토끼 고을 쪽으로 갔다. 이 조각과 내 탈을 가져가거라.', '해무리 조각을 얻었다. 숲의 곡소리가 멎고, 방울 소리만 남았다.'] };

Object.assign(TALK, {
  hunter(n) { say(n.name, [pick(['가죽과 엄니를 가져오면 쓸 만한 걸 지어 주겠소.', '인시가 되면 산짐승이 사나워지오. 범의 시간이오.', '멧돼지는 곧게만 달리오. 옆으로 비키면 그만이오.'])], () => openShop('hunter')); },
  herbwife(n) {
    choose(n.name, '추운데 불이나 쬐고 가거라.', [
      { t: '쉬어 간다 (기운을 다 채운다)', f: () => { p.hp = p.mhp; p.mp = p.mmp; hudDirty = true; fx.push({ type: 'heal', e: p, t: 0, d: 600 }); Snd.sfx('heal'); log('불을 쬐고 기운이 가득 찼다.', 'loot'); } },
      { t: '괜찮습니다', f: null }]);
  },
  hunter2(n) { say(n.name, [pick(['창귀는 멀리서 곡소리를 쏴. 곧게 서 있으면 안 돼.', '장산범은 흰 털이 길대. 사람 목소리를 낸다던데… 으, 무서워.', '냇물에서 낚시도 돼. 얼음 밑 메기가 크다더라.'])]); },
  gobl(n) { say(n.name, [pick(['도깨비 엽전은 굴속 궤짝에 있어. 다섯 켜마다 큰 궤짝이 있지.', '굴속 요괴를 거의 다 물리쳐야 아래로 가는 널문이 열려.', '금 나와라 뚝딱! …은 엽전 서른 닢부터야.'])], () => openShop('gobl')); },
  tigerN(n) { rematch(n, 'tiger'); }
});
