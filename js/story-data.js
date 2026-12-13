/* 스토리 모드의 자료: 성장 규칙, 등장인물, 장비, 장(챕터)과 스테이지.
   대사는 story-text.js, 화면과 진행은 story.js 가 맡는다. DOM 을 쓰지 않아서 시뮬레이션에서도 그대로 읽는다. */
(function (root) {
  'use strict';
  const MG = root.MG;

  // 스토리 전용 코트(메뉴에는 나오지 않는다). key 는 바닥의 성질과 무늬·소리를 빌려 올 기본 코트.
  MG.XSURFACES = {
    forest: { key: 'hard', name: '숲속', desc: '표준 바운드', e: 0.76, f: 0.74, court: '#3FA98C', court2: '#389C80', out: '#6FAE5C', out2: '#64A353', wall: '#6B513C' },
    indoor: { key: 'hard', name: '실내', desc: '빠르고 정직한 바운드', e: 0.77, f: 0.78, court: '#6C63D6', court2: '#6259CC', out: '#42508A', out2: '#3B487E', wall: '#2B3560', sky: ['#2B3358', '#6573B4'] },
    night:  { key: 'hard', name: '안개 낀 야간', desc: '표준 바운드', e: 0.76, f: 0.74, court: '#3F6FC4', court2: '#3A67B8', out: '#3F8F78', out2: '#39846E', wall: '#27407A', sky: ['#24224A', '#6E6CA0'], veil: ['#D5DCF2', 0.2] },
    center: { key: 'hard', name: '센터', desc: '표준 바운드', e: 0.76, f: 0.74, court: '#3D74D6', court2: '#366BCB', out: '#2E9A8C', out2: '#288E81', wall: '#1F3F7A' },
    final:  { key: 'hard', name: '센터', desc: '표준 바운드', e: 0.76, f: 0.74, court: '#3D74D6', court2: '#366BCB', out: '#2E9A8C', out2: '#288E81', wall: '#1F3F7A', sky: ['#6A58B0', '#FFC59A'] },
  };

  // 등장인물(상대 선수와 동료). sp: 어떤 동물로 그릴지. 능력치는 스테이지마다 따로 준다.
  const NPC = {
    co:     { name: '누룽 코치', sp: 'bear',    tag: '옛 명코치',     fur: '#C9A27A', fur2: '#F5E3C8', dark: '#8D6146' },
    bo:     { name: '보리',     sp: 'rabbit',  tag: '단짝 친구',     fur: '#F7DFA8', fur2: '#FFF6DC', dark: '#DDB96C' },
    le:     { name: '레오',     sp: 'cat',     tag: '맞수',          fur: '#4A4458', fur2: '#D9D3E6', dark: '#2F2A3B' },
    kong:   { name: '콩이',     sp: 'pig',     tag: '동네 꼬마',     fur: '#FFD9C2', fur2: '#FFB59A', dark: '#F09A80' },
    som:    { name: '솜이',     sp: 'cat',     tag: '수줍은 리터너', fur: '#FFFDF8', fur2: '#FFE6EC', dark: '#E6DCD2' },
    gam:    { name: '감자',     sp: 'dog',     tag: '빵집 아들',     fur: '#D9B27C', fur2: '#FFF0D6', dark: '#A8793F' },
    dubu:   { name: '두부',     sp: 'panda',   tag: '졸린 끈기왕',   fur: '#FFFFFF', fur2: '#FFFFFF', dark: '#6B6480' },
    dot:    { name: '도토리',   sp: 'fox',     tag: '약삭빠른 로버', fur: '#C98B5A', fur2: '#FFF3E0', dark: '#6B4032' },
    seul:   { name: '이슬',     sp: 'rabbit',  tag: '조용한 슬라이서', fur: '#BFE3F5', fur2: '#F2FAFF', dark: '#86BEDA' },
    bun:    { name: '번개',     sp: 'dog',     tag: '달리기 선수',   fur: '#FFE58A', fur2: '#FFFBE0', dark: '#E0B84A' },
    miru:   { name: '미루',     sp: 'penguin', tag: '정확한 신사',   fur: '#6C7FA8', fur2: '#FFFFFF', dark: '#4A5A80' },
    nun:    { name: '눈송이',   sp: 'bear',    tag: '눈 치우는 장사', fur: '#F4F8FF', fur2: '#FFFFFF', dark: '#C9D6EA' },
    haneul: { name: '하늘',     sp: 'penguin', tag: '펭이의 제자',   fur: '#6FAEE0', fur2: '#FFFFFF', dark: '#4A86BA' },
    dan:    { name: '단풍',     sp: 'fox',     tag: '화려한 공격수', fur: '#E8643C', fur2: '#FFFFFF', dark: '#5A2E24' },
    hodu:   { name: '호두',     sp: 'dog',     tag: '쌍둥이 형',     fur: '#B88A5E', fur2: '#F5E3C8', dark: '#7E5632' },
    maru:   { name: '마루',     sp: 'dog',     tag: '쌍둥이 동생',   fur: '#EAD2A8', fur2: '#FFF8E8', dark: '#B8935A' },
    bawi:   { name: '바위',     sp: 'bear',    tag: '곰곰의 후배',   fur: '#9A9AA8', fur2: '#E3E3EA', dark: '#6A6A7A' },
    meok:   { name: '먹물',     sp: 'panda',   tag: '판판의 제자',   fur: '#E9E4F5', fur2: '#FFFFFF', dark: '#3D3550' },
  };

  /* 보스의 버릇(AI 스타일)과 필살기. 스타일 값은 ai.js 의 create 를 참고. */
  const BOSS = {
    dog:     { sp: 'focus',   style: { aggro: 0.6 } },
    pig:     { sp: 'heavy',   style: { mix: [0.8, 0.15, 0.05], chargeMax: 0.9 } },
    rabbit:  { sp: 'feather', style: { mix: [0.4, 0.12, 0.48], dropK: 2.6, lobK: 1.8 } },
    cat:     { sp: 'dash',    style: { rush: 0.35, mix: [0.5, 0.3, 0.2] } },
    penguin: { sp: 'ice',     style: { stay: true, mix: [0.32, 0.08, 0.6], aggro: 0.8 } },
    fox:     { sp: 'ghost',   style: { rush: 0.3, mix: [0.3, 0.62, 0.08], aggro: 0.97, chargeMax: 1 } },
    panda:   { sp: 'wall',    style: { stay: true, mix: [0.6, 0.05, 0.35], aggro: 0.6, lobK: 1.5 } },
    bear:    { sp: 'cannon',  style: { mix: [0.38, 0.57, 0.05], chargeMax: 1, serveFlat: 0.85 } },
  };
  // 그 밖의 선수들의 버릇
  const STYLE = {
    feed:  { aggro: 0, mix: [1, 0, 0], chargeMax: 0.05, stay: true, serveFlat: 0, errMul: 0.7, posErr: 0.1 }, // 코치가 받기 좋게 넘겨 주는 공
    steady: { aggro: 0.1, mix: [0.7, 0, 0.3], chargeMax: 0.3, stay: true },
    slice: { mix: [0.2, 0.05, 0.75], stay: true },
    lobber: { lobK: 2.6, mix: [0.6, 0.1, 0.3] },
    runner: { mix: [0.6, 0.15, 0.25], aggro: 0.3 },
    power: { mix: [0.3, 0.65, 0.05], chargeMax: 1, serveFlat: 0.85 },
    exact: { stay: true, mix: [0.45, 0.1, 0.45], aggro: 0.8 },
    flashy: { mix: [0.25, 0.7, 0.05], aggro: 0.97, chargeMax: 1, rush: 0.25 },
    net: { rush: 0.55 },
    rival: { rush: 0.3, aggro: 0.9, mix: [0.45, 0.4, 0.15] },
  };

  /* 장비. st: 능력치 포인트(1포인트 = 별 0.2칸), mods: 경기에서의 보정(1보다 작으면 덜 흔들린다).
     ch: 이 장까지 왔을 때 상점에 나온다. col: 그림에 쓰는 색. */
  const ITEMS = [
    { id: 'r0', slot: 'racket', name: '낡은 라켓',     price: 0,    ch: 1, col: '#D9C9A8', desc: '창고에서 찾아낸 첫 라켓.' },
    { id: 'r1', slot: 'racket', name: '도토리 라켓',   price: 120,  ch: 1, col: '#C98B5A', st: { pow: 1 }, desc: '단단한 나무 라켓.' },
    { id: 'r2', slot: 'racket', name: '솔바람 라켓',   price: 280,  ch: 2, col: '#6DDB8B', st: { ctl: 2 }, desc: '가볍고 다루기 쉬워요.' },
    { id: 'r3', slot: 'racket', name: '번개 라켓',     price: 560,  ch: 4, col: '#FFD23F', st: { pow: 2 }, mods: { serve: 1.05 }, desc: '서브가 5% 빨라져요.' },
    { id: 'r4', slot: 'racket', name: '달빛 라켓',     price: 880,  ch: 5, col: '#9FE8FF', st: { ctl: 3 }, mods: { err: { slice: 0.8, drop: 0.8 } }, desc: '슬라이스와 드롭샷이 더 정확해져요.' },
    { id: 'r5', slot: 'racket', name: '별똥별 라켓',   price: 1600, ch: 7, col: '#FF8FB0', st: { pow: 3, ctl: 2 }, desc: '챔피언들이 쓰는 최고급 라켓.' },

    { id: 's0', slot: 'shoes', name: '헌 운동화',      price: 0,    ch: 1, col: '#FFFFFF', desc: '발에 익은 운동화.' },
    { id: 's1', slot: 'shoes', name: '폭신 운동화',    price: 100,  ch: 1, col: '#FFC4D0', st: { spd: 1 }, desc: '폭신해서 발이 가벼워요.' },
    { id: 's2', slot: 'shoes', name: '바람 운동화',    price: 380,  ch: 3, col: '#7CCBFF', st: { spd: 2 }, desc: '바람처럼 달려요.' },
    { id: 's3', slot: 'shoes', name: '찰떡 운동화',    price: 720,  ch: 5, col: '#B6F09A', st: { spd: 2 }, mods: { runK: 0.7 }, desc: '달리면서 쳐도 덜 흔들려요.' },
    { id: 's4', slot: 'shoes', name: '날개 운동화',    price: 1400, ch: 7, col: '#FFE45C', st: { spd: 4 }, desc: '코트 끝에서 끝까지 한달음에.' },

    { id: 'b0', slot: 'band', name: '없음',            price: 0,    ch: 1, col: '', desc: '아무것도 차지 않아요.' },
    { id: 'b1', slot: 'band', name: '땀방울 손목밴드', price: 200,  ch: 2, col: '#4DA6FF', mods: { gauge: 1.15 }, desc: '필살기 게이지가 15% 빨리 차요.' },
    { id: 'b2', slot: 'band', name: '집중 머리띠',     price: 360,  ch: 3, col: '#FF8A3D', mods: { paceK: 0.7 }, desc: '빠른 공을 받아도 덜 흔들려요.' },
    { id: 'b3', slot: 'band', name: '행운의 방울',     price: 460,  ch: 4, col: '#FFD23F', mods: { serveErr: 0.75 }, desc: '서브가 더 정확해져요.' },
    { id: 'b4', slot: 'band', name: '고무줄 팔찌',     price: 620,  ch: 5, col: '#C58BFF', mods: { stretchK: 0.65 }, desc: '팔을 뻗어 받아도 덜 흔들려요.' },
    { id: 'b5', slot: 'band', name: '불꽃 손목밴드',   price: 950,  ch: 6, col: '#FF6B4D', mods: { gauge: 1.3 }, desc: '필살기 게이지가 30% 빨리 차요.' },
    { id: 'b6', slot: 'band', name: '챔피언 스카프',   price: -1,   ch: 9, col: '#FF6B8B', st: { spd: 1, pow: 1, ctl: 1 }, mods: { charge: 1.15 }, desc: '누룽 코치의 스카프. 모든 능력치가 오르고 힘이 빨리 모여요.' },
  ];

  /* 스테이지.
     kind   'ch' 도전 · 'match' 단식 · 'dbl' 복식 · 'boss' 보스
     opp    상대 [{ id, lv(AI 수준 0~1), st:[스피드, 파워, 컨트롤], style }]   partner  복식 파트너
     goal   { t:'win' } 이기기 / { t:'count', k, n } 무엇을 n 번 / { t:'game' } 이번 게임 따내기
            k: in(랠리에서 코트 안에 넣기) serve(서브 성공) pts(득점) long(len타 이상 랠리에서 득점) net(발리·스매시 득점)
               drop(드롭샷 득점) sp(필살기 득점) winner(위너·에이스)
     rule   { start:{points,games}, first(첫 서브 팀), fixServer, oneServe:[나, 상대], noLand, gauge:[...], maxErr }
     learn  이기면 배우는 필살기 · give 이기면 받는 장비 */
  const o = (id, lv, st, style) => ({ id, lv, st, style: style || null });
  const CHAPTERS = [
    { n: 1, title: '동네 코트의 새내기', place: '몽글 마을 공원 코트', court: 'hard', bg: 'park', stages: [
      { id: '1-1', kind: 'ch', title: '첫 랠리', opp: [o('co', 0.3, [2.4, 1.6, 4.2], 'feed')], format: 'standard',
        goal: { t: 'count', k: 'in', n: 6 }, rule: { first: 1 },
        tip: '공이 올 자리로 가서 샷 버튼을 누르고 있으면 알아서 스윙해요. 처음에는 위로 살짝 밀어 탑스핀으로 치는 게 안전해요.' },
      { id: '1-2', kind: 'match', title: '동네 꼬마의 도전', opp: [o('kong', 0.06, [1.6, 1.8, 1.5])], format: 'short',
        tip: '콩이는 실수가 많아요. 무리하지 말고 코트 안에 넘기기만 해도 점수가 쌓여요.' },
      { id: '1-3', kind: 'ch', title: '서브 연습', opp: [o('som', 0.12, [2.2, 1.5, 2.2], 'steady')], format: 'standard',
        goal: { t: 'count', k: 'serve', n: 5 }, rule: { fixServer: 0 },
        tip: '버튼을 눌러 공을 띄우고, 가장 높이 올랐을 때 떼세요. 위로 밀며 떼면 안전한 탑스핀 서브예요.' },
      { id: '1-4', kind: 'ch', title: '레오의 도발', opp: [o('le', 0.5, [3.0, 2.8, 2.8], 'rival')], format: 'tb7',
        goal: { t: 'count', k: 'pts', n: 3 },
        tip: '이길 필요는 없어요. 레오가 7점을 따기 전에 3점만 따면 돼요. 한 점씩 끈질기게 넘기세요.' },
      { id: '1-5', kind: 'boss', title: '동네 대표 결정전', opp: [o('dog', 0.3, [2.3, 2.3, 2.9])], format: 'standard', learn: 'focus',
        tip: '몽이의 게이지가 가득 차면 다음 공이 코너 깊숙이 꽂혀요. 코트 가운데로 돌아와 넓게 지키세요.' },
    ] },
    { n: 2, title: '마을 대회', place: '몽글 마을 운동장', court: 'clay', bg: 'fest', stages: [
      { id: '2-1', kind: 'ch', title: '집중 샷 익히기', opp: [o('gam', 0.16, [2.2, 2.2, 1.9])], format: 'standard',
        goal: { t: 'count', k: 'sp', n: 2 }, rule: { gauge: [1] },
        tip: '게이지가 가득 차면 필살기 버튼(PC는 F 키나 마우스 오른쪽 버튼)을 누르세요. 다음에 치는 공에 실려요.' },
      { id: '2-2', kind: 'match', title: '마을 대회 1회전', opp: [o('dubu', 0.24, [2.0, 2.0, 2.8], 'steady')], format: 'short',
        tip: '두부는 느리지만 실수가 적어요. 좌우로 크게 흔들어 빈 곳을 만드세요.' },
      { id: '2-3', kind: 'ch', title: '끈질긴 랠리', opp: [o('gam', 0.26, [2.4, 2.3, 2.2])], format: 'standard',
        goal: { t: 'count', k: 'long', n: 3, len: 6 },
        tip: '서로 주고받은 공이 여섯 번을 넘긴 랠리에서 이겨야 해요. 초반에는 안전하게, 랠리가 길어진 뒤에 승부하세요.' },
      { id: '2-4', kind: 'dbl', title: '첫 복식', opp: [o('kong', 0.2, [2.0, 2.2, 1.8]), o('som', 0.26, [2.4, 1.8, 2.6], 'steady')],
        partner: o('bo', 0.4, [3.2, 2.0, 3.0], 'net'), format: 'short',
        tip: '파트너가 서브할 때는 네트 앞을 지키고, 가까운 공은 누구든 받아요. 두 상대 사이를 노려 보세요.' },
      { id: '2-5', kind: 'boss', title: '마을 대회 결승', opp: [o('pig', 0.45, [2.7, 3.6, 2.7])], format: 'standard', learn: 'heavy',
        tip: '꿀이의 묵직한 한 방은 높이 튀고, 받아치면 공이 약해져요. 한 발 물러서서 슬라이스로 받는 게 안전해요.' },
    ] },
    { n: 3, title: '숲속 합숙', place: '숲속 훈련장', court: 'forest', bg: 'forest', stages: [
      { id: '3-1', kind: 'ch', title: '네트로 나가라', opp: [o('dot', 0.3, [2.7, 2.3, 2.3], 'lobber')], format: 'standard',
        goal: { t: 'count', k: 'net', n: 3 },
        tip: '짧은 공을 치고 네트 앞으로 뛰어가세요. 바운드되기 전에 치면 발리, 높이 뜬 공을 탑스핀이나 플랫으로 치면 스매시예요.' },
      { id: '3-2', kind: 'match', title: '깔리는 슬라이스', opp: [o('seul', 0.46, [2.9, 2.1, 3.1], 'slice')], format: 'short',
        tip: '낮게 깔리는 공을 플랫으로 때리면 그물에 걸려요. 탑스핀으로 감아 올리거나 같이 슬라이스로 받으세요.' },
      { id: '3-3', kind: 'ch', title: '0 대 40', opp: [o('dot', 0.2, [2.4, 2.0, 2.0], 'lobber')], format: 'standard',
        goal: { t: 'game' }, rule: { first: 0, start: { points: [0, 3] } },
        tip: '한 점만 잃어도 끝이에요. 첫 서브부터 안전하게 넣고, 실수 없이 길게 가세요.' },
      { id: '3-4', kind: 'dbl', title: '합숙 복식전', opp: [o('dot', 0.38, [2.8, 2.4, 2.5], 'lobber'), o('seul', 0.4, [2.9, 2.1, 3.1], 'slice')],
        partner: o('bo', 0.5, [3.4, 2.2, 3.2], 'net'), format: 'short',
        tip: '도토리의 로브는 뒤에 있는 사람이 받고, 이슬의 낮은 슬라이스는 무리해서 때리지 마세요.' },
      { id: '3-5', kind: 'boss', title: '합숙 졸업 시험', opp: [o('rabbit', 0.56, [3.5, 2.1, 3.7])], format: 'standard', learn: 'feather',
        tip: '토토는 내가 뒤에 있으면 드롭샷을 놓아요. 토토의 게이지가 찼다면 한두 발 앞으로 나와 있으세요.' },
    ] },
    { n: 4, title: '지역 예선', place: '풀잎 경기장', court: 'grass', bg: 'grass', stages: [
      { id: '4-1', kind: 'match', title: '달리기 선수', opp: [o('bun', 0.58, [4.4, 2.4, 2.3], 'runner')], format: 'short',
        tip: '번개는 어지간한 공을 다 쫓아가요. 달려가는 반대쪽으로 치거나, 네트로 나가 끝내세요.' },
      { id: '4-2', kind: 'ch', title: '서브는 한 번뿐', opp: [o('miru', 0.54, [2.4, 2.7, 3.9], 'exact')], format: 'short',
        rule: { oneServe: [true, true] },
        tip: '폴트 한 번이면 바로 실점이에요. 위로 밀며 떼는 탑스핀 서브로 안전하게 넣으세요.' },
      { id: '4-3', kind: 'ch', title: '앞뒤로 흔들기', opp: [o('miru', 0.5, [2.3, 2.8, 4.0], 'exact')], format: 'standard',
        goal: { t: 'count', k: 'drop', n: 2 },
        tip: '깊은 공으로 상대를 뒤로 밀어 놓고, 앞에서 느린 공을 받았을 때 드롭샷을 놓으세요. 깃털 드롭도 드롭샷으로 쳐 줘요.' },
      { id: '4-4', kind: 'dbl', title: '복식 예선', opp: [o('bun', 0.46, [4.4, 2.4, 2.3], 'runner'), o('miru', 0.5, [2.4, 2.8, 4.0], 'exact')],
        partner: o('bo', 0.58, [3.6, 2.4, 3.4], 'net'), format: 'short',
        tip: '번개는 발이 빠르고 미루는 정확해요. 둘 사이 가운데를 노리면 서로 양보하다 놓치기도 해요.' },
      { id: '4-5', kind: 'boss', title: '지역 예선 결승', opp: [o('cat', 0.82, [5.0, 2.8, 3.6])], format: 'standard', learn: 'dash',
        tip: '번개 발이 켜진 동안에는 위너가 잘 나오지 않아요. 깊게 넘기며 버티고, 네트로 달려들면 로브로 넘기세요.' },
    ] },
    { n: 5, title: '겨울 초청전', place: '얼음 마을 실내 코트', court: 'indoor', bg: 'snow', stages: [
      { id: '5-1', kind: 'match', title: '눈보라 플랫', opp: [o('nun', 0.66, [2.9, 3.9, 2.9], 'power')], format: 'short',
        tip: '눈송이의 플랫은 빠르지만 실수도 잦아요. 슬라이스로 낮게 받아 제대로 휘두르지 못하게 하세요.' },
      { id: '5-2', kind: 'ch', title: '타이브레이크 단판', opp: [o('haneul', 0.6, [2.9, 3.0, 4.3], 'exact')], format: 'tb7',
        tip: '7점을 먼저 따면 이겨요(6 대 6이면 2점 차가 날 때까지). 첫 포인트부터 집중하세요.' },
      { id: '5-3', kind: 'ch', title: '0 대 2에서', opp: [o('nun', 0.56, [2.9, 3.9, 2.9], 'power')], format: 'short',
        rule: { start: { games: [0, 2] } },
        tip: '두 게임 뒤진 채로 시작해요. 3 대 3이 되면 타이브레이크로 가니, 한 게임씩 따라가세요.' },
      { id: '5-4', kind: 'dbl', title: '눈꽃 복식', opp: [o('haneul', 0.6, [2.9, 3.0, 4.3], 'exact'), o('nun', 0.56, [2.9, 3.9, 2.9], 'power')],
        partner: o('bo', 0.66, [3.8, 2.6, 3.6], 'net'), format: 'short',
        tip: '눈송이 쪽으로 낮은 공을, 하늘 쪽으로는 빠른 공을 보내 보세요.' },
      { id: '5-5', kind: 'boss', title: '눈꽃 초청전 결승', opp: [o('penguin', 0.64, [2.6, 3.2, 4.8])], format: 'standard', learn: 'ice',
        tip: '펭이는 스스로 무너지지 않아요. 빙판 슬라이스는 바운드 뒤에 낮게 미끄러지니 한 발 앞에서 자세를 낮추고 받으세요.' },
    ] },
    { n: 6, title: '몽글 챔피언십 개막', place: '몽글 스타디움', court: 'center', bg: 'stadium', stages: [
      { id: '6-1', kind: 'match', title: '본선 1회전', opp: [o('dan', 0.7, [3.9, 3.9, 2.7], 'flashy')], format: 'short',
        tip: '단풍은 화려하지만 실수가 많아요. 깊게 넘기며 길게 가면 먼저 무너져요.' },
      { id: '6-2', kind: 'ch', title: '안개 속의 야간 경기', opp: [o('hodu', 0.64, [3.5, 3.3, 3.4])], format: 'short', court: 'night',
        rule: { noLand: true },
        tip: '낙하지점 표시가 나오지 않아요. 높이 뜬 공은 깊게, 낮게 깔린 공은 짧게 떨어져요. 공의 궤적을 보세요.' },
      { id: '6-3', kind: 'dbl', title: '뜻밖의 파트너', opp: [o('hodu', 0.48, [3.5, 3.3, 3.4]), o('maru', 0.48, [3.6, 3.0, 3.6], 'steady')],
        partner: o('le', 0.8, [4.2, 4.0, 4.0], 'rival'), format: 'short',
        tip: '레오는 서브와 네트 플레이가 좋아요. 뒤에서 깊게 받쳐 주면 앞에서 끝내 줘요.' },
      { id: '6-4', kind: 'ch', title: '실수는 여덟 개까지', opp: [o('maru', 0.62, [3.6, 3.0, 3.6], 'steady')], format: 'short',
        rule: { maxErr: 8 },
        tip: '아웃되거나 그물에 걸린 공이 여덟 개를 넘으면 실패예요(더블 폴트 포함). 라인보다 한 뼘 안쪽을 노리세요.' },
      { id: '6-5', kind: 'boss', title: '16강 · 불꽃의 공격수', opp: [o('fox', 0.74, [4.2, 4.2, 2.8])], format: 'standard', learn: 'ghost',
        tip: '도깨비 샷은 낙하지점이 보이지 않아요. 여울이 치는 방향을 보고 미리 움직이세요. 깊게 버티면 여울이 먼저 실수해요.' },
    ] },
    { n: 7, title: '8강의 벽', place: '제2 스타디움', court: 'clay', bg: 'clay', stages: [
      { id: '7-1', kind: 'match', title: '힘의 테니스', opp: [o('bawi', 0.78, [2.9, 5.0, 3.3], 'power')], format: 'short',
        tip: '바위의 공은 무겁지만 발은 느려요. 좌우로 뛰게 만들고, 드롭샷으로 앞으로 끌어내세요.' },
      { id: '7-2', kind: 'ch', title: '위너 다섯 개', opp: [o('meok', 0.74, [3.5, 2.6, 4.8], 'steady')], format: 'standard',
        goal: { t: 'count', k: 'winner', n: 5 },
        tip: '상대가 손대지 못한 공만 쳐 줘요(서브 에이스 포함). 두세 번 흔든 뒤에 빈 곳으로 강하게 치세요.' },
      { id: '7-3', kind: 'dbl', title: '복식 이벤트전 결승', opp: [o('bawi', 0.64, [2.9, 5.0, 3.3], 'power'), o('meok', 0.64, [3.5, 2.6, 4.8], 'steady')],
        partner: o('bo', 0.8, [4.0, 2.8, 3.9], 'net'), format: 'short',
        tip: '바위 쪽은 발이 느리고, 먹물 쪽은 다 받아넘겨요. 바위 쪽 구석을 노리세요.' },
      { id: '7-4', kind: 'ch', title: '매치 포인트 세 번', opp: [o('meok', 0.4, [3.2, 2.4, 4.0], 'steady')], format: 'short',
        goal: { t: 'game' }, rule: { first: 1, start: { games: [1, 2], points: [0, 3] } },
        tip: '게임 1 대 2, 상대 서브 0 대 40에서 시작해요. 한 점만 잃어도 끝이에요. 듀스까지 끌고 가서 이 게임을 빼앗으세요.' },
      { id: '7-5', kind: 'boss', title: '8강 · 철벽', opp: [o('panda', 0.76, [3.3, 2.9, 5.0])], format: 'standard', learn: 'wall',
        tip: '판판이 철벽을 쓰는 동안에는 랠리만 이어 가세요. 드롭샷과 네트 플레이, 필살기를 섞어야 벽이 무너져요.' },
    ] },
    { n: 8, title: '결승 무대', place: '몽글 스타디움 센터 코트', court: 'center', bg: 'final', stages: [
      { id: '8-1', kind: 'ch', title: '마지막 수업', opp: [o('co', 0.78, [3.0, 3.8, 5.0], 'exact')], format: 'tb7', court: 'night0',
        tip: '누룽 코치가 처음으로 진지하게 쳐요. 7점 타이브레이크 한 번으로 승부가 나요.' },
      { id: '8-2', kind: 'dbl', title: '전야제 복식', opp: [o('cat', 0.8, [5.0, 2.8, 3.4]), o('fox', 0.8, [4.2, 4.4, 2.8])],
        partner: o('le', 0.88, [4.5, 4.3, 4.3], 'rival'), format: 'short',
        tip: '냥냥과 여울 모두 필살기를 써요. 번개 발이 켜지면 버티고, 도깨비 샷은 방향을 보고 움직이세요.' },
      { id: '8-3', kind: 'boss', title: '준결승 · 맞수', opp: [o('le', 0.9, [4.5, 4.2, 4.4], 'rival')], format: 'standard',
        tip: '레오는 약점이 없어요. 필살기는 없지만 서브가 강하고 네트로 자주 나와요. 로브와 패싱샷을 준비하세요.' },
      { id: '8-4', kind: 'boss', title: '결승 · 챔피언', opp: [o('bear', 0.86, [3.4, 5.0, 4.4])], format: 'long', learn: 'cannon', court: 'final', xpK: 3, coinK: 3, end: true,
        tip: '세 세트 중 두 세트를 먼저 따야 해요. 대포 샷은 빠르지만 곧게 와요. 한 발 물러서서 슬라이스로 받으세요.' },
      { id: '8-5', kind: 'boss', title: '전설의 도전자', opp: [o('co', 1.05, [4.2, 4.8, 5.4], 'rival')], format: 'standard', court: 'hard', extra: true, give: 'b6',
        tip: '이야기를 끝낸 뒤의 특별 경기예요. 전성기의 누룽 코치는 지금까지의 누구보다 강해요.' },
    ] },
  ];
  // 8-1 은 불 꺼진 연습 코트: 따로 만든 코트가 없으면 야간 코트에서 안개만 걷어 낸다
  MG.XSURFACES.night0 = Object.assign({}, MG.XSURFACES.night, { name: '밤의 연습', veil: null });

  const KIND = { ch: { name: '도전', xp: 1, coin: 1 }, match: { name: '단식', xp: 1, coin: 1 }, dbl: { name: '복식', xp: 1.1, coin: 1.1 }, boss: { name: '보스', xp: 2, coin: 2 } };
  const STAGES = [];
  for (const c of CHAPTERS) {
    for (let i = 0; i < c.stages.length; i++) {
      const s = c.stages[i];
      s.ch = c.n; s.idx = STAGES.length;
      s.court = s.court || c.court;
      s.goal = s.goal || { t: 'win' };
      s.rule = s.rule || {};
      s.xp = Math.round((50 + 30 * c.n) * KIND[s.kind].xp * (s.xpK || 1) / (s.kind === 'boss' && s.xpK ? 2 : 1));
      s.coin = Math.round((40 + 25 * c.n) * KIND[s.kind].coin * (s.coinK || 1) / (s.kind === 'boss' && s.coinK ? 2 : 1));
      STAGES.push(s);
    }
  }

  const S = {
    KEY: 'mg-tennis-story-v1',
    LV_MAX: 25, ST_MAX: 20, ST_BASE: 3, ST_FREE: 4, PER_LV: 2,
    NPC, BOSS, STYLE, ITEMS, CHAPTERS, STAGES, KIND,
    eff: v => 1 + 0.2 * v,                       // 능력치 포인트 → 경기에서 쓰는 값(기본 캐릭터의 별 개수와 같은 눈금)
    xpNeed: lv => 80 + 40 * (lv - 1),            // 다음 레벨까지 필요한 경험치
    stage: id => STAGES.find(s => s.id === id) || null,
    item: id => ITEMS.find(x => x.id === id) || null,

    // 저장된 캐릭터(sv) → 경기에 내보낼 캐릭터. 장비의 능력치와 보정을 더한다.
    playerChar(sv) {
      const base = MG.makeChar(sv.sp, sv.col);
      const st = { spd: sv.st.spd, pow: sv.st.pow, ctl: sv.st.ctl };
      const mods = { runK: 1, stretchK: 1, paceK: 1, lowK: 1, sta: 1, serve: 1, serveErr: 1, gauge: 1, charge: 1, tw: 1, err: {} };
      const eq = sv.eq || {};
      const look = {};
      for (const slot of ['racket', 'shoes', 'band']) {
        const it = S.item(eq[slot]);
        if (!it) continue;
        if (it.st) for (const k in it.st) st[k] += it.st[k];
        if (it.mods) for (const k in it.mods) {
          if (k === 'err') for (const t in it.mods.err) mods.err[t] = (mods.err[t] || 1) * it.mods.err[t];
          else mods[k] *= it.mods[k];
        }
        if (it.col) look[slot] = it.col;
      }
      // 시즌 2(별빛 투어)에서 기른 능력
      if (sv.t2 && MG.TOUR) MG.TOUR.applyAbil(mods, sv.t2.ab);
      return Object.assign(base, {
        id: 'me', name: sv.name, tag: 'Lv.' + sv.lv, lv: sv.lv, custom: true,
        spd: S.eff(st.spd), pow: S.eff(st.pow), ctl: S.eff(st.ctl),
        mods, special: sv.skill && MG.SPECIALS[sv.skill] ? sv.skill : null,
        racket: look.racket || null, shoe: look.shoes || null, band: look.band || null,
      });
    },

    // 스테이지의 상대(또는 파트너) 한 명 → 경기에 내보낼 캐릭터
    npcChar(e) {
      const boss = MG.CHARS.find(c => c.id === e.id);
      const n = boss || NPC[e.id];
      const B = boss ? BOSS[e.id] : null;
      const style = e.style ? STYLE[e.style] : (B ? B.style : null);
      return {
        id: 's:' + e.id, sp: boss ? boss.id : n.sp, name: n.name, species: boss ? boss.species : '', tag: n.tag,
        fur: n.fur, fur2: n.fur2, dark: n.dark, wear: n.wear || null,
        spd: e.st[0], pow: e.st[1], ctl: e.st[2],
        style: style || null, special: e.sp || (B ? B.sp : null),
      };
    },

    // 스테이지 → 경기 설정(MG.Match 에 넘길 값). me: 주인공 캐릭터
    matchConfig(stage, me) {
      const opp = stage.opp.map(S.npcChar), r = stage.rule;
      const dbl = stage.kind === 'dbl';
      const chars = dbl ? [me, opp[0], S.npcChar(stage.partner), opp[1]] : [me, opp[0]];
      const lv = dbl ? [0, stage.opp[0].lv, stage.partner.lv, stage.opp[1].lv] : [0, stage.opp[0].lv];
      const cfg = {
        chars, ctrl: chars.map((c, i) => (i === 0 ? 'human' : 'ai')), aiLevel: lv,
        surface: stage.court, format: stage.format,
        firstServer: r.fixServer != null ? r.fixServer : (r.first != null ? r.first : (Math.random() < 0.5 ? 0 : 1)),
      };
      if (r.start) cfg.start = r.start;
      if (r.oneServe) cfg.oneServe = r.oneServe;
      if (r.fixServer != null) cfg.fixServer = r.fixServer;
      if (r.gauge) cfg.gauge = r.gauge;
      return cfg;
    },
  };

  /* 도전 조건 판정. 경기의 사건(match.events)을 하나씩 넘겨 주면 진행 상황을 센다.
       n / need  지금까지 채운 횟수 / 채워야 하는 횟수(세는 도전일 때)
       err / maxErr  내 실수 / 허용되는 실수
       state  0 진행 중 · 1 성공 · -1 실패. 경기가 끝나기 전에 결판이 나면 match.finish 로 끝내면 된다. */
  S.tracker = function (stage, m) {
    const g = stage.goal, r = stage.rule;
    const T = {
      n: 0, need: g.t === 'count' ? g.n : 0, err: 0, maxErr: r.maxErr != null ? r.maxErr : -1, state: 0,
      last: [null, null], spUsed: false,
      onEvent(e) {
        if (T.state) return T.state;
        const team = e.p != null && m.players[e.p] ? m.players[e.p].team : -1;
        switch (e.type) {
          case 'serveSetup': T.last[0] = T.last[1] = null; T.spUsed = !!m.players[0].buff; break;
          case 'special': if (e.p === 0 && e.kind === 'buff') T.spUsed = true; break;
          case 'hit':
            // 상대가 바운드 전에 받아친 공도 코트 안에 들어간 공으로 친다
            if (team === 1 && (e.volley || e.smash) && T.last[0] && !T.last[0].serve && g.k === 'in') T.add();
            if (team >= 0) T.last[team] = { base: MG.shotBase(e.shot), volley: e.volley, smash: e.smash, serve: e.serve, sp: e.sp };
            if (team === 0 && e.sp) T.spUsed = true;
            break;
          case 'land':
            if (e.team !== 0 || !e.in) break;
            if (g.k === 'in' && !e.serve) T.add();
            else if (g.k === 'serve' && e.serve && !e.let) T.add();
            break;
          case 'point': {
            const L = T.last[0], won = e.winner === 0;
            if (g.t === 'count' && won) {
              if (g.k === 'pts') T.add();
              else if (g.k === 'long' && e.rally >= g.len) T.add();
              else if (g.k === 'net' && L && (L.volley || L.smash)) T.add();
              else if (g.k === 'drop' && L && L.base === 'drop') T.add();
              else if (g.k === 'sp' && T.spUsed) T.add();
              else if (g.k === 'winner' && (e.reason === 'winner' || e.reason === 'ace')) T.add();
            }
            if (g.t === 'game' && !T.state) {
              const gm = e.evs.find(x => x.type === 'game');
              if (gm) T.state = gm.winner === 0 ? 1 : -1;
            }
            if (T.maxErr >= 0) {
              T.err = m.stats[0].errors + m.stats[0].dfs;
              if (T.err > T.maxErr && !T.state) T.state = -1;
            }
            break;
          }
          case 'matchOver':
            if (!T.state) T.state = g.t === 'win' && e.winner === 0 ? 1 : -1;
            break;
        }
        return T.state;
      },
      add() { if (++T.n >= T.need && !T.state) T.state = 1; },
    };
    return T;
  };

  // 조건을 한 줄로 설명한다
  S.goalText = function (stage) {
    const g = stage.goal, r = stage.rule, a = [];
    if (g.t === 'count') {
      a.push({
        in: `랠리에서 공을 코트 안에 ${g.n}번 넣기`, serve: `서브 ${g.n}번 성공하기`, pts: `${g.n}점 따내기`,
        long: `${g.len}타 넘게 이어진 랠리에서 ${g.n}점 따기`, net: `발리나 스매시로 ${g.n}점 따기`,
        drop: `드롭샷으로 ${g.n}점 따기`, sp: `필살기로 ${g.n}점 따기`, winner: `위너 ${g.n}개 만들기`,
      }[g.k]);
    } else if (g.t === 'game') a.push('이번 게임 지켜 내기');
    else a.push(stage.format === 'tb7' ? '타이브레이크에서 이기기' : '경기에서 이기기');
    if (r.start) {
      const s = r.start;
      if (s.games && s.points) a.push(`게임 ${s.games[0]} 대 ${s.games[1]}, ${r.first === 1 ? '상대' : '내'} 서브 0 대 40에서 시작`);
      else if (s.games) a.push(`게임 ${s.games[0]} 대 ${s.games[1]}에서 시작`);
      else if (s.points) a.push('내 서브 0 대 40에서 시작');
      if (s.games && s.points && g.t === 'game') a[0] = '이번 게임 빼앗기';
    }
    if (r.oneServe) a.push('서브 기회는 한 번뿐');
    if (r.noLand) a.push('낙하지점 표시 없음');
    if (r.maxErr != null) a.push(`실수 ${r.maxErr}개 이하`);
    if (r.fixServer === 0) a.push('계속 내가 서브');
    if (r.gauge) a.push('게이지를 채우고 시작');
    return a;
  };
  // 경기 중에 보여 줄 짧은 진행 표시
  S.goalShort = function (stage) {
    const g = stage.goal;
    if (g.t === 'count') return { in: '코트 안에 넣기', serve: '서브 성공', pts: '득점', long: `${g.len}타 넘는 랠리 득점`, net: '발리·스매시 득점', drop: '드롭샷 득점', sp: '필살기 득점', winner: '위너' }[g.k];
    if (g.t === 'game') return stage.rule.start && stage.rule.start.games ? '이번 게임 빼앗기' : '이번 게임 지키기';
    return '';
  };

  MG.STORY = S;
})(typeof window !== 'undefined' ? window : globalThis);
