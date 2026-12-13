/* 스토리 시즌 2 '별빛 투어'의 자료: 섬, 스테이지, 인물, 투어 능력, 별 조건, 도감, 랭킹전.
   대사는 tour-text.js, 화면과 진행은 tour.js 가 맡는다. DOM 을 쓰지 않아서 시뮬레이션에서도 그대로 읽는다.
   시즌 1(story-data.js)의 자료와 규칙을 그대로 빌려 쓰고, 여기에는 새로 더한 것만 둔다. */
(function (root) {
  'use strict';
  const MG = root.MG, S = MG.STORY, clamp = MG.clamp;

  // 섬의 코트
  Object.assign(MG.XSURFACES, {
    harbor:  { key: 'hard',  name: '항구',     desc: '표준 바운드',         e: 0.76, f: 0.74, court: '#2F9FC4', court2: '#2A93B7', out: '#E7C48E', out2: '#DDB87F', wall: '#2B5F8A', sky: ['#7FD0F5', '#E9F8FF'] },
    oasis:   { key: 'clay',  name: '오아시스', desc: '높고 느린 바운드',     e: 0.83, f: 0.63, court: '#E39B52', court2: '#DB9148', out: '#F2D9A0', out2: '#EACD8E', wall: '#B8793F', sky: ['#FFCF8A', '#FFF1D0'] },
    cloud:   { key: 'grass', name: '고원',     desc: '낮고 빠른 바운드',     e: 0.66, f: 0.83, court: '#7BCB6B', court2: '#6EC05F', out: '#B9E6C9', out2: '#ACDDBD', wall: '#5E9E7B', sky: ['#9FD8FF', '#FFFFFF'] },
    volcano: { key: 'hard',  name: '화산',     desc: '빠르고 정직한 바운드', e: 0.77, f: 0.78, court: '#B4483F', court2: '#A94137', out: '#4A3F4F', out2: '#433948', wall: '#2E2633', sky: ['#5B2E4A', '#FF9A5C'] },
    moon:    { key: 'hard',  name: '달빛',     desc: '표준 바운드',         e: 0.76, f: 0.74, court: '#4455C2', court2: '#3D4DB6', out: '#2B2F6B', out2: '#272A61', wall: '#1C1F4D', sky: ['#1B1840', '#5B5AA8'] },
  });
  MG.XSURFACES.cloudfog = Object.assign({}, MG.XSURFACES.cloud, { name: '안개 낀 고원', veil: ['#E6EEF5', 0.22] });
  MG.XSURFACES.moonfog = Object.assign({}, MG.XSURFACES.moon, { name: '달빛 연습', sky: ['#14122E', '#3A3878'] });

  // 새 등장인물(시즌 1 의 인물 표에 더한다)
  Object.assign(S.NPC, {
    mo:  { name: '모카',   sp: 'panda',   tag: '별빛 신문 기자',       fur: '#F6EBDD', fur2: '#FFFFFF', dark: '#8A5E3C' },
    dal: { name: '달곰',   sp: 'bear',    tag: '가면의 선수',          fur: '#454A7E', fur2: '#FFE9A8', dark: '#2A2D55', wear: { face: 'mask' } },
    sog: { name: '소금',   sp: 'dog',     tag: '갈매기 쫓는 꼬마',     fur: '#F4F1EA', fur2: '#FFFFFF', dark: '#C9C2B4' },
    miy: { name: '미역',   sp: 'pig',     tag: '어부네 막내',          fur: '#BFE6D2', fur2: '#E8FFF4', dark: '#7DBE9F' },
    par: { name: '파랑',   sp: 'penguin', tag: '항구의 서브왕',        fur: '#3F6FC4', fur2: '#FFFFFF', dark: '#27407A' },
    mor: { name: '모래',   sp: 'fox',     tag: '모래 언덕의 슬라이서', fur: '#E6C58E', fur2: '#FFF6E0', dark: '#A8803F' },
    dae: { name: '대추',   sp: 'bear',    tag: '대추야자 장사',        fur: '#A8553C', fur2: '#F0C9A0', dark: '#6E3222' },
    har: { name: '하루',   sp: 'dog',     tag: '사막의 마라토너',      fur: '#F0A860', fur2: '#FFE9C8', dark: '#B86A2A' },
    ira: { name: '이랑',   sp: 'rabbit',  tag: '차밭 집 막내',         fur: '#CFEBC0', fur2: '#F4FFE8', dark: '#8FBF7A' },
    sol: { name: '솔',     sp: 'cat',     tag: '고원의 발리 장인',     fur: '#8FA89A', fur2: '#E6F2EA', dark: '#5E7A6B' },
    ang: { name: '안개',   sp: 'panda',   tag: '구름 고원의 챔피언',   fur: '#E6E9F5', fur2: '#FFFFFF', dark: '#7C83A8' },
    gim: { name: '김',     sp: 'penguin', tag: '온천 달걀 장수',       fur: '#55506B', fur2: '#FFF3E0', dark: '#38344A' },
    sut: { name: '숯',     sp: 'dog',     tag: '숯가마 집 맏이',       fur: '#5A5560', fur2: '#C9C4CF', dark: '#3A3640' },
    hwa: { name: '화롱',   sp: 'pig',     tag: '화산섬의 대장',        fur: '#FF9A7A', fur2: '#FFD0B8', dark: '#D9603F' },
  });
  Object.assign(S.STYLE, {
    serve: { serveFlat: 0.9, stay: true, mix: [0.45, 0.35, 0.2], aggro: 0.75 },
    drop:  { mix: [0.42, 0.12, 0.46], dropK: 2.6, lobK: 1.6, rush: 0.2 },
    mist:  { mix: [0.3, 0.3, 0.4], aggro: 0.9, rush: 0.15 },
    heavy: { mix: [0.75, 0.2, 0.05], chargeMax: 1, serveFlat: 0.7 },
  });

  // 투어에서 파는 장비와 선물(isle: 그 섬까지 가면 상점에 나온다. price -1 은 선물)
  S.ITEMS.push(
    { id: 'r6', slot: 'racket', name: '파도 라켓',       price: 640,  ch: 1, isle: 2, col: '#2F9FC4', st: { pow: 2, ctl: 2 }, desc: '조개 항구의 장인이 깎은 라켓.' },
    { id: 'r7', slot: 'racket', name: '별빛 라켓',       price: -1,   ch: 9, col: '#FFE9A8', st: { pow: 3, ctl: 3 }, mods: { tw: 1.1 }, desc: '별빛 컵 우승 기념 라켓. 퍼펙트 타이밍이 조금 넓어져요.' },
    { id: 's5', slot: 'shoes',  name: '구름 운동화',     price: 980,  ch: 1, isle: 3, col: '#DDF1FF', st: { spd: 3 }, mods: { sta: 1.15 }, desc: '구름 고원의 가벼운 신발. 덜 지쳐요.' },
    { id: 'b7', slot: 'band',   name: '단짝 팔찌',       price: -1,   ch: 9, col: '#F7DFA8', st: { ctl: 1 }, mods: { gauge: 1.2, sta: 1.1 }, desc: '보리가 엮어 준 팔찌. 게이지가 빨리 차고 덜 지쳐요.' },
    { id: 'b8', slot: 'band',   name: '맞수의 손목밴드', price: -1,   ch: 9, col: '#4A4458', st: { pow: 1 }, mods: { tw: 1.15 }, desc: '레오가 던져 준 손목밴드. 퍼펙트 타이밍이 넓어져요.' },
    { id: 'b9', slot: 'band',   name: '특종 펜던트',     price: -1,   ch: 9, col: '#C98B5A', st: { spd: 1 }, mods: { serveErr: 0.8, paceK: 0.8 }, desc: '모카의 행운 펜던트. 서브가 정확해지고 빠른 공에도 덜 흔들려요.' },
    { id: 'b10', slot: 'band',  name: '온천 달걀 부적',  price: 760,  ch: 1, isle: 4, col: '#FFF3E0', mods: { sta: 1.25 }, desc: '화산섬의 명물. 훨씬 덜 지쳐요.' },
  );

  /* 투어 능력: 훈련으로 기른다. 100 점이 한 단계, 열 단계까지. 섬마다 두 단계씩 한도가 풀린다.
     game: 그 능력을 기르는 훈련 미니게임(MG.Drill 의 짧은 판). */
  const ABIL = [
    { k: 'sta', name: '체력', game: 'dash',    desc: '덜 지쳐요', unit: '지치는 속도' },
    { k: 'srv', name: '서브', game: 'serve',   desc: '서브가 빠르고 정확해져요', unit: '서브' },
    { k: 'foc', name: '집중', game: 'crate',   desc: '퍼펙트 타이밍이 넓어져요', unit: '퍼펙트 폭' },
    { k: 'tec', name: '기술', game: 'balloon', desc: '슬라이스·드롭·로브와 뻗어 치는 샷이 정확해져요', unit: '잔기술' },
  ];
  const AB_MAX = 10, AB_STEP = 100;

  /* 스테이지.
     kind  'match' 단식 · 'dbl' 복식 · 'boss' 섬 챔피언 · 'ch' 도전 · 'mini' 미니게임
     main  몇 주차의 주말 경기인가(1~3). 없으면 곁길 스테이지.   week: 곁길이 열리는 주차
     bonus 별 둘·셋의 조건 [[종류, 수], [종류, 수]]  (미니게임은 star: 점수 기준 셋)
     card  이기면 도감에 들어오는 선수들 */
  const o = (id, lv, st, style, sp) => ({ id, lv, st, style: style || null, sp: sp || null });
  const ISLES = [
    { n: 1, id: 'a', name: '조개 항구', place: '갈매기가 우는 바닷가 코트', court: 'harbor', bg: 'harbor', boss: 'par',
      col: { sea: '#7FD0F5', land: '#F2DDAE', land2: '#E3C98E', deco: '#2F9FC4' },
      stages: [
        { id: 'a1', main: 1, kind: 'match', title: '항구의 환영 경기', opp: [o('sog', 0.22, [3.0, 2.0, 2.0], 'runner')], format: 'short', bonus: [['perf', 4], ['err', 8]],
          tip: '소금은 발이 빠르지만 공이 약해요. 서두르지 말고 깊게 넘기면 먼저 실수해요.' },
        { id: 'a2', main: 2, kind: 'dbl', title: '부두 축제 복식', opp: [o('sog', 0.22, [3.0, 2.0, 2.0], 'runner'), o('miy', 0.26, [2.2, 2.3, 2.9], 'steady')],
          partner: o('bo', 0.42, [3.2, 2.0, 3.0], 'net'), format: 'short', bonus: [['net', 2], ['games', 1]],
          tip: '보리가 네트 앞을 맡아 줘요. 뒤에서 깊게 받쳐 주고, 높이 뜬 공은 스매시로 끝내세요.' },
        { id: 'a3', main: 3, kind: 'boss', title: '조개 항구의 챔피언', opp: [o('par', 0.46, [2.6, 3.4, 3.3], 'serve', 'focus')], format: 'standard', bonus: [['ace', 1], ['err', 12]],
          tip: '파랑의 서브는 빠르지만 랠리가 길어지면 발이 무거워져요. 리턴만 넘기면 좌우로 흔드세요.' },
        { id: 'a4', kind: 'mini', mini: 'serve', title: '등대 맞히기', tip: '빛나는 과녁에 서브 열 개. 토스가 가장 높을 때 치세요.' },
        { id: 'a5', kind: 'mini', mini: 'balloon', title: '축제 풍선 터뜨리기', tip: '겨누는 점선을 풍선 줄 밑에 맞춰요. 하늘 풍선은 로브로!' },
        { id: 'a6', week: 2, kind: 'ch', title: '미역의 끈기 시험', opp: [o('miy', 0.32, [2.3, 2.3, 3.2], 'steady')], format: 'standard',
          goal: { t: 'count', k: 'in', n: 12 }, rule: { first: 1, maxErr: 3 }, bonus: [['err', 1], ['perf', 6]],
          tip: '실수가 세 개를 넘기 전에 공을 코트 안에 열두 번 넣으면 돼요. 가운데로 안전하게.' },
      ] },
    { n: 2, id: 'b', name: '선인장 오아시스', place: '모래 언덕 사이의 흙 코트', court: 'oasis', bg: 'oasis', boss: 'har',
      col: { sea: '#FFD9A0', land: '#F7E7B8', land2: '#E9CF8E', deco: '#6DBF7A' },
      stages: [
        { id: 'b1', main: 1, kind: 'match', title: '모래 언덕의 슬라이스', opp: [o('mor', 0.4, [3.0, 2.3, 3.2], 'slice')], format: 'short', bonus: [['long', 2], ['err', 8]],
          tip: '흙 코트는 공이 느리고 높이 튀어요. 낮게 깔리는 슬라이스는 탑스핀으로 감아 올리세요.' },
        { id: 'b2', main: 2, kind: 'match', title: '한낮의 타이브레이크', opp: [o('dae', 0.46, [2.7, 3.9, 2.6], 'power')], format: 'tb7', bonus: [['opp', 4], ['perf', 4]],
          tip: '대추의 강타는 실수도 잦아요. 7점 단판이니 첫 포인트부터 안전하게 넘기세요.' },
        { id: 'b3', main: 3, kind: 'boss', title: '오아시스의 챔피언', opp: [o('har', 0.6, [4.7, 2.6, 3.3], 'runner', 'dash')], format: 'standard', bonus: [['win', 6], ['err', 15]],
          tip: '하루는 무엇이든 쫓아가요. 번개 발이 켜지면 버티고, 꺼졌을 때 달리는 반대쪽으로 치세요.' },
        { id: 'b4', kind: 'mini', mini: 'dash', title: '별 모래 줍기', tip: '사라지기 전에 별을 주워요. 놓치지 않고 이어 주울수록 점수가 커져요.' },
        { id: 'b5', kind: 'mini', mini: 'wall', title: '오아시스 랠리', tip: '코트 안에만 넣으면 1타. 넘길수록 공이 빨라지니 무리하지 마세요.' },
        { id: 'b6', week: 2, kind: 'dbl', title: '낙타 축제 복식', opp: [o('mor', 0.42, [3.0, 2.3, 3.2], 'slice'), o('dae', 0.44, [2.7, 3.9, 2.6], 'power')],
          partner: o('le', 0.62, [3.9, 3.6, 3.6], 'rival'), format: 'short', bonus: [['games', 1], ['perf', 6]],
          tip: '레오와 처음 짝이 돼요. 레오가 앞에서 끝낼 수 있게 깊게 받쳐 주세요.' },
      ] },
    { n: 3, id: 'c', name: '구름 고원', place: '차밭 위의 잔디 코트', court: 'cloud', bg: 'cloud', boss: 'ang',
      col: { sea: '#BFE6FF', land: '#CDEDB8', land2: '#A9D98F', deco: '#FFFFFF' },
      stages: [
        { id: 'c1', main: 1, kind: 'match', title: '차밭의 로브', opp: [o('ira', 0.52, [3.3, 2.4, 3.6], 'lobber')], format: 'short', bonus: [['net', 3], ['err', 8]],
          tip: '이랑은 높이 띄워요. 네트로 나가 있다가 머리 위로 오는 공을 스매시로 내리꽂으세요.' },
        { id: 'c2', main: 2, kind: 'dbl', title: '고원 복식 대회', opp: [o('ira', 0.52, [3.3, 2.4, 3.6], 'lobber'), o('sol', 0.56, [3.5, 2.8, 3.6], 'net')],
          partner: o('bo', 0.6, [3.7, 2.5, 3.6], 'net'), format: 'short', bonus: [['games', 1], ['perf', 8]],
          tip: '솔은 네트 앞에서 다 끊어요. 솔의 머리 위로 로브를 넘기거나 발밑으로 낮게 치세요.' },
        { id: 'c3', main: 3, kind: 'boss', title: '구름 고원의 챔피언', opp: [o('ang', 0.66, [3.4, 3.0, 4.5], 'mist', 'ghost')], format: 'standard', court: 'cloudfog', bonus: [['err', 16], ['win', 7]],
          tip: '안개 속에서 도깨비 샷은 떨어질 자리가 보이지 않아요. 안개가 치는 방향을 보고 미리 움직이세요.' },
        { id: 'c4', kind: 'mini', mini: 'mtarget', title: '구름 과녁', tip: '과녁은 공이 날아가는 동안에도 움직여요. 한발 앞을 노리세요.' },
        { id: 'c5', kind: 'mini', mini: 'volley', title: '차밭 발리', tip: '넘기면 1점, 퍼펙트면 2점. 버튼을 누르고 있다가 공이 올 때 떼세요.' },
        { id: 'c6', week: 2, kind: 'ch', title: '달곰의 도전장', opp: [o('dal', 0.8, [4.2, 3.4, 4.5], 'drop', 'feather')], format: 'tb7',
          goal: { t: 'count', k: 'pts', n: 3 }, bonus: [['opp', 4], ['perf', 5]],
          tip: '이길 필요는 없어요. 달곰이 7점을 따기 전에 3점만 따내세요. 뒤에 있으면 드롭샷이 와요.' },
      ] },
    { n: 4, id: 'd', name: '온천 화산섬', place: '김이 피어오르는 검은 돌 코트', court: 'volcano', bg: 'volcano', boss: 'hwa',
      col: { sea: '#FFB48A', land: '#6B5560', land2: '#4A3F4F', deco: '#FF6B4D' },
      stages: [
        { id: 'd1', main: 1, kind: 'match', title: '온천 달걀 내기', opp: [o('gim', 0.6, [3.0, 3.1, 4.3], 'exact')], format: 'short', bonus: [['perf', 8], ['err', 10]],
          tip: '검은 돌 코트는 공이 빨라요. 김은 스스로 무너지지 않으니 네트로 나가 끝내세요.' },
        { id: 'd2', main: 2, kind: 'match', title: '맞수와의 약속', opp: [o('le', 0.76, [4.2, 3.9, 4.0], 'rival')], format: 'short', bonus: [['win', 5], ['err', 10]],
          tip: '레오는 네트로 자주 나와요. 달려드는 순간 로브로 넘기거나 옆으로 빠르게 지나치세요.' },
        { id: 'd3', main: 3, kind: 'boss', title: '화산섬의 챔피언', opp: [o('hwa', 0.7, [2.8, 4.7, 3.5], 'heavy', 'heavy')], format: 'standard', bonus: [['drop', 2], ['err', 14]],
          tip: '화롱의 공은 묵직하게 튀어요. 한 발 물러서서 받고, 드롭샷으로 앞으로 끌어내면 발이 느려요.' },
        { id: 'd4', kind: 'mini', mini: 'crate', title: '용암 상자 부수기', tip: '퍼펙트 타이밍과 힘을 모은 플랫이면 단단한 상자도 한 번에 부서져요.' },
        { id: 'd5', week: 2, kind: 'ch', title: '실수는 다섯 개까지', opp: [o('sut', 0.62, [3.4, 4.2, 3.0], 'power')], format: 'short', rule: { maxErr: 5 }, bonus: [['perf', 8], ['games', 1]],
          tip: '아웃되거나 그물에 걸린 공이 다섯 개를 넘으면 실패예요. 숯의 강타는 슬라이스로 받아 넘기세요.' },
        { id: 'd6', week: 2, kind: 'dbl', title: '온천 축제 복식', opp: [o('sut', 0.58, [3.4, 4.1, 3.0], 'power'), o('gim', 0.6, [3.0, 3.1, 4.3], 'exact')],
          partner: o('le', 0.78, [4.2, 3.9, 4.0], 'rival'), format: 'short', bonus: [['net', 3], ['games', 1]],
          tip: '숯 쪽은 실수가 잦고, 김 쪽은 정확해요. 숯에게 낮은 공을 보내 보세요.' },
      ] },
    { n: 5, id: 'e', name: '달빛 섬', place: '별빛 컵이 열리는 밤의 코트', court: 'moon', bg: 'moon', boss: 'dal',
      col: { sea: '#3A3878', land: '#6C6AB0', land2: '#55529A', deco: '#FFE9A8' },
      stages: [
        { id: 'e1', main: 1, kind: 'dbl', title: '별빛 컵 전야 복식', opp: [o('har', 0.7, [4.7, 2.7, 3.4], 'runner', 'dash'), o('ang', 0.7, [3.4, 3.0, 4.6], 'mist', 'ghost')],
          partner: o('le', 0.86, [4.4, 4.2, 4.2], 'rival'), format: 'short', bonus: [['games', 1], ['win', 5]],
          tip: '섬 챔피언 둘이 한편이에요. 하루의 번개 발이 켜지면 안개 쪽으로, 도깨비 샷은 방향을 보고 움직이세요.' },
        { id: 'e2', main: 2, kind: 'boss', title: '준결승 · 맞수', opp: [o('le', 0.88, [4.5, 4.3, 4.4], 'rival', 'cannon')], format: 'standard', bonus: [['err', 12], ['perf', 12]],
          tip: '레오가 이번 여름에 대포 샷을 익혔어요. 게이지가 차면 한 발 물러서서 슬라이스로 받으세요.' },
        { id: 'e3', main: 3, kind: 'boss', title: '별빛 컵 결승', opp: [o('bo', 0.88, [4.6, 3.8, 4.7], 'drop', 'feather')], format: 'bo3s', end: true, xpK: 1.5, coinK: 1.5, give: 'r7', bonus: [['sets0', 0], ['perf', 15]],
          tip: '세 세트 중 두 세트를 먼저 따야 해요. 뒤에 서 있으면 깃털 드롭이 와요. 한두 발 앞에서 받고, 네트로 나오면 로브로 넘기세요.' },
        { id: 'e4', kind: 'mini', mini: 'balloon', title: '달빛 풍선', star: [1200, 2600, 4200], tip: '금빛 풍선은 작지만 세 배예요. 연속으로 터뜨려 점수를 불리세요.' },
        { id: 'e5', week: 2, kind: 'ch', title: '코치의 달밤 수업', opp: [o('co', 0.82, [3.2, 3.9, 5.0], 'exact')], format: 'tb7', court: 'moonfog', rule: { noLand: true }, bonus: [['opp', 4], ['perf', 5]],
          tip: '낙하지점 표시가 없어요. 높이 뜬 공은 깊게, 낮게 깔린 공은 짧게 떨어져요.' },
        { id: 'e6', kind: 'boss', title: '가면을 벗고, 다시 한 번', opp: [o('bo', 1.0, [5.0, 4.2, 5.2], 'drop', 'feather')], format: 'standard', extra: true, bonus: [['err', 10], ['perf', 14]],
          tip: '투어를 끝낸 뒤의 특별 경기예요. 진심을 다하는 보리는 지금까지의 누구보다 까다로워요.' },
      ] },
  ];
  // 섬 지도의 자리(가로·세로 %). 짝수 번째 섬은 좌우를 뒤집어 쓴다.
  const SPOTS = {
    port: [9, 88], inn: [27, 68], gym: [11, 45], plaza: [30, 24],
    m1: [46, 82], m2: [63, 56], m3: [85, 27],
    s1: [66, 90], s2: [88, 68], s3: [60, 18],
    c1: [45, 46], c2: [92, 46],
  };
  const PATHS = [['port', 'm1', 1], ['m1', 'm2', 1], ['m2', 'm3', 1], ['port', 'inn'], ['inn', 'gym'], ['gym', 'plaza'], ['m1', 's1'], ['m2', 's2'], ['plaza', 's3'], ['m2', 'c1'], ['m3', 'c2']];

  const KIND = { match: { name: '단식', k: 1 }, dbl: { name: '복식', k: 1.1 }, boss: { name: '챔피언전', k: 2 }, ch: { name: '도전', k: 0.8 }, mini: { name: '미니게임', k: 0.6 } };
  const CHAP = [2, 3.5, 5, 6.5, 8];  // 시즌 1 의 몇 장쯤에 해당하는 보상인가
  const REF_LV = [5, 8, 11, 14, 17];  // 이 섬에 올 무렵의 레벨(상대가 여기에 맞춰져 있다)
  const STAGES = [];
  for (const I of ISLES) {
    let side = 0;
    for (const st of I.stages) {
      st.isle = I.n; st.tour = true; st.idx = STAGES.length;
      st.court = st.court || I.court;
      st.goal = st.goal || { t: 'win' };
      st.rule = st.rule || {};
      st.week = st.main || st.week || 1;
      st.spot = st.main ? 'm' + st.main : 's' + (++side);
      const c = CHAP[I.n - 1], K = KIND[st.kind].k;
      st.xp = Math.round((50 + 30 * c) * K * (st.xpK || 1));
      st.coin = Math.round((40 + 25 * c) * K * (st.coinK || 1));
      if (st.kind === 'mini') st.star = st.star || MG.Drill.info(st.mini).star;
      st.card = (st.opp || []).map(x => x.id);
      STAGES.push(st);
    }
    // 보물 상자: 이 섬에서 모은 별로 연다
    I.chests = [{ id: I.id + 'c1', spot: 'c1', need: 6, coin: 60 + 40 * I.n }, { id: I.id + 'c2', spot: 'c2', need: 13, coin: 120 + 60 * I.n }];
  }
  // 상자에서 나오는 기념품과 장비
  const LOOT = {
    ac1: { keep: 'k1' }, ac2: { keep: 'k2', ab: ['srv', 60] },
    bc1: { keep: 'k3' }, bc2: { keep: 'k4', ab: ['sta', 60] },
    cc1: { keep: 'k5' }, cc2: { keep: 'k6', ab: ['tec', 60] },
    dc1: { keep: 'k7' }, dc2: { keep: 'k8', ab: ['foc', 60] },
    ec1: { keep: 'k9' }, ec2: { keep: 'k10', ab: ['sta', 40], ab2: ['foc', 40] },
  };
  for (const I of ISLES) for (const c of I.chests) Object.assign(c, LOOT[c.id]);
  // 기념품(도감에 모인다)
  const KEEPS = [
    { id: 'k1', name: '소라 껍데기', desc: '귀에 대면 조개 항구의 파도 소리가 들려요.' },
    { id: 'k2', name: '등대 모형', desc: '서브 과녁이 그려진 작은 등대. 불도 들어와요.' },
    { id: 'k3', name: '사막 장미', desc: '모래가 굳어 꽃 모양이 된 돌.' },
    { id: 'k4', name: '낙타 방울', desc: '흔들면 오아시스 축제의 노래가 떠올라요.' },
    { id: 'k5', name: '구름 차 한 통', desc: '이랑네 차밭에서 딴 첫물 차.' },
    { id: 'k6', name: '안개 유리병', desc: '고원의 아침 안개를 담았다는데, 열면 아무것도 없어요.' },
    { id: 'k7', name: '온천 달걀', desc: '김이 삶은 반숙. 기념품인데 자꾸 먹고 싶어요.' },
    { id: 'k8', name: '검은 돌 조각', desc: '화산섬 코트와 같은 돌. 만지면 아직 따뜻한 것 같아요.' },
    { id: 'k9', name: '달빛 등불', desc: '별빛 컵의 밤을 밝히던 종이 등불.' },
    { id: 'k10', name: '별 조각 다섯 개', desc: '네 섬의 챔피언에게 받은 조각에 별빛 컵의 조각을 더해 이어 붙였어요.' },
    { id: 'k11', name: '곰 인형 탈', desc: '달곰이 쓰던 탈. 안에서 풀 냄새가 나요.', end: true },
    { id: 'k12', name: '별빛 신문 1면', desc: '「가면 벗은 달곰, 그리고 새 챔피언」 모카 기자.', end: true },
  ];

  // 선수 카드(도감)의 한 줄 소개. 없는 인물은 꼬리표(tag)만 보여 준다.
  const PROFILE = {
    sog: '갈매기보다 빨리 뛰는 게 꿈. 아직 갈매기가 이겨요.', miy: '그물 손질로 다진 끈기. 랠리 스무 번은 준비 운동이래요.',
    par: '뱃고동 소리에 맞춰 서브를 넣어요. 하루에 오백 개.', mor: '모래 위에서 미끄러지듯 치는 슬라이스가 특기.',
    dae: '대추야자 자루를 나르며 기른 힘. 목소리도 커요.', har: '사막을 가로질러 우유를 배달해요. 지친 모습을 본 사람이 없어요.',
    ira: '찻잎을 던져 올리다가 로브를 배웠어요.', sol: '찻잔을 한 번도 떨어뜨린 적 없는 손. 발리도 그래요.',
    ang: '말수가 적어요. 대신 공이 말을 해요. 무슨 말인지는 아무도 몰라요.', gim: '달걀 삶는 시간을 초까지 맞춰요. 타이밍의 달인.',
    sut: '숯가마 앞에서도 땀을 안 흘려요. 코트에서는 흘려요.', hwa: '"뜨겁게!"가 입버릇. 온천은 미지근한 걸 좋아해요.',
    dal: '올여름 혜성처럼 나타난 가면 선수. 가는 섬마다 챔피언을 먼저 이기고 사라져요.',
    mo: '수첩과 연필을 놓지 않는 별빛 신문의 막내 기자.', bo: '언제나 곁에서 응원해 주는 단짝. 올여름엔 어쩐지 바빠 보여요.',
    le: '지는 걸 세상에서 제일 싫어하는 맞수. 그래서 제일 열심히 해요.', co: '모자 속에 옛 우승 사진을 넣고 다녀요. 아무에게도 안 보여 줘요.',
  };

  // 함께하는 친구들: 어울리면 사이(0~10)가 가까워진다. gift: 사이가 6 이 되면 주는 선물
  const PALS = [
    { id: 'bo', name: '보리', gift: 'b7', perk: '복식에서 보리가 더 잘해요' },
    { id: 'le', name: '레오', gift: 'b8', perk: '훈련 성과가 올라요 · 복식에서 레오가 더 잘해요' },
    { id: 'mo', name: '모카', gift: 'b9', perk: '코인을 더 받아요' },
  ];
  const PAL_MAX = 10, GIFT_AT = 6;

  // 컨디션(0~100)의 단계: 훈련 성과와 경기의 체력에 영향을 준다
  const COND = [
    { min: 75, name: '최상', train: 1.3, sta: 1.12, gauge: 0.3, cls: 'top' },
    { min: 45, name: '좋음', train: 1.0, sta: 1.0, gauge: 0, cls: 'good' },
    { min: 20, name: '피곤', train: 0.75, sta: 0.9, gauge: 0, cls: 'tired' },
    { min: 0,  name: '녹초', train: 0.5, sta: 0.78, gauge: 0, cls: 'bad' },
  ];

  const T2 = {
    ISLES, STAGES, KIND, SPOTS, PATHS, ABIL, AB_MAX, AB_STEP, PALS, PAL_MAX, GIFT_AT, KEEPS, PROFILE, COND, REF_LV,
    DAYS: 3,                                   // 한 주에 고를 수 있는 평일 일정
    COST: { train: -20, rest: 40, hang: 10, match: -15, week: 10 }, // 컨디션의 오르내림
    GAIN: [15, 30, 45, 60],                    // 훈련에서 받은 별(0~3)에 따른 능력 점수
    GAIN_AUTO: 25,                             // 가볍게 맡긴 훈련
    UNLOCK: '1-5',                             // 시즌 1 의 이 스테이지를 깨면 열린다
    HIDDEN_STARS: 60,                          // 숨은 경기(e6)가 열리는 별 수
    stage: id => STAGES.find(s => s.id === id) || null,
    isle: n => ISLES[n - 1] || null,
    keep: id => KEEPS.find(k => k.id === id) || null,
    abil: k => ABIL.find(a => a.k === k) || null,
    condOf: v => COND.find(c => v >= c.min) || COND[COND.length - 1],
    lvOf: (ab, k) => Math.min(AB_MAX, Math.floor(((ab && ab[k]) || 0) / AB_STEP)),
    capOf: isle => Math.min(AB_MAX, 2 * isle),

    // 새 저장 칸 자료
    fresh() {
      return { v: 1, isle: 1, week: 1, day: 0, extra: 0, cond: 70, ab: { sta: 0, srv: 0, foc: 0, tec: 0 }, star: {}, best: {}, pal: { bo: 0, le: 0, mo: 0 }, hang: { bo: 0, le: 0, mo: 0 },
        chest: {}, keep: [], card: {}, mini: {}, ev: [], done: 0, end: 0, rank: 100, rw: 0, rl: 0, view: 1 };
    },
    // 저장된 값을 믿지 않고 다시 짠다
    clean(t) {
      if (!t || typeof t !== 'object') return null;
      const n = (v, a, b, d) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.round(+v))) : d);
      const f = T2.fresh();
      f.done = n(t.done, 0, ISLES.length, 0);
      f.end = t.end ? 1 : 0;
      f.isle = n(t.isle, 1, ISLES.length, 1); f.week = n(t.week, 1, 3, 1); f.day = n(t.day, 0, 9, 0); f.extra = t.extra ? 1 : 0;
      f.view = n(t.view, 1, f.isle, f.isle);
      f.cond = n(t.cond, 0, 100, 70);
      for (const a of ABIL) f.ab[a.k] = n(t.ab && t.ab[a.k], 0, AB_MAX * AB_STEP, 0);
      for (const st of STAGES) {
        const s = n(t.star && t.star[st.id], 0, 3, 0); if (s) f.star[st.id] = s;
        const b = n(t.best && t.best[st.id], 0, 1e7, 0); if (b) f.best[st.id] = b;
      }
      for (const p of PALS) { f.pal[p.id] = n(t.pal && t.pal[p.id], 0, PAL_MAX, 0); f.hang[p.id] = n(t.hang && t.hang[p.id], 0, 31, 0); }
      for (const I of ISLES) for (const c of I.chests) if (t.chest && t.chest[c.id]) f.chest[c.id] = 1;
      for (const k of Array.isArray(t.keep) ? t.keep : []) if (T2.keep(k) && !f.keep.includes(k)) f.keep.push(k);
      if (t.card) for (const k in t.card) if (S.NPC[k] || MG.CHARS.some(c => c.id === k)) f.card[k] = n(t.card[k], 1, 2, 1);
      if (t.mini) for (const d of MG.Drill.LIST) if (t.mini[d.id]) f.mini[d.id] = 1;
      for (const k of Array.isArray(t.ev) ? t.ev : []) if (typeof k === 'string' && k.length < 12 && f.ev.length < 60) f.ev.push(k);
      f.rank = n(t.rank, 1, 100, 100); f.rw = n(t.rw, 0, 1e6, 0); f.rl = n(t.rl, 0, 1e6, 0);
      return f;
    },

    // ───────── 진행 ─────────
    cleared: (t, st) => (t.star[st.id] || 0) > 0,
    stars: (t, isle) => STAGES.reduce((a, st) => a + (!isle || st.isle === isle ? t.star[st.id] || 0 : 0), 0),
    starMax: isle => 3 * STAGES.filter(st => (!isle || st.isle === isle) && !st.extra).length,
    // 지금 치러야 하는 주말 경기(투어를 끝냈으면 null)
    mainNow(t) { return t.end ? null : STAGES.find(st => st.isle === t.isle && st.main === t.week) || null; },
    // 이 스테이지에 들어갈 수 있는가
    open(t, st) {
      if (st.extra) return !!t.end && T2.stars(t) >= T2.HIDDEN_STARS;
      if (st.isle < t.isle || t.end) return true;
      if (st.isle > t.isle) return false;
      return st.main ? st.main <= t.week : st.week <= t.week;
    },
    // 투어 능력이 경기에 주는 보정(story-data.js 의 playerChar 가 부른다)
    applyAbil(mods, ab) {
      const L = k => T2.lvOf(ab, k), tec = 1 - 0.03 * L('tec');
      mods.sta *= 1 + 0.06 * L('sta');
      mods.serve *= 1 + 0.012 * L('srv'); mods.serveErr *= 1 - 0.035 * L('srv');
      mods.tw *= 1 + 0.03 * L('foc');
      for (const k of ['slice', 'drop', 'lob']) mods.err[k] = (mods.err[k] || 1) * tec;
      mods.stretchK *= tec; mods.lowK *= tec;
    },
    abilText(k, lv) {
      if (k === 'sta') return `지치는 속도 -${Math.round(100 - 100 / (1 + 0.06 * lv))}%`;
      if (k === 'srv') return `서브 속도 +${(1.2 * lv).toFixed(0)}% · 흔들림 -${(3.5 * lv).toFixed(0)}%`;
      if (k === 'foc') return `퍼펙트 타이밍 폭 +${3 * lv}%`;
      return `잔기술 흔들림 -${3 * lv}%`;
    },

    /* 스테이지 → 경기 설정. 상대는 내 레벨에 조금 맞춰지고(너무 쉽거나 벅차지 않게), 파트너는 사이가 가까울수록 잘한다.
       컨디션은 내 체력과 처음 게이지에 반영된다. */
    matchConfig(stage, me, sv) {
      const t = sv.t2, diff = stage.rank ? 0 : clamp(sv.lv - REF_LV[stage.isle - 1], -3, 8); // 랭킹전의 상대는 순위로만 정해진다
      const tune = e => Object.assign({}, e, { lv: clamp(e.lv + 0.008 * diff, 0.04, 1.12), st: e.st.map(v => clamp(v + 0.05 * diff, 1.2, 5.6)) });
      const pal = e => { const h = t.pal[e.id] || 0; return Object.assign({}, e, { lv: e.lv + 0.012 * h, st: e.st.map(v => Math.min(5.6, v + 0.08 * h)) }); };
      const st2 = Object.assign({}, stage, { opp: stage.opp.map(tune), partner: stage.partner ? pal(stage.partner) : null });
      const C = T2.condOf(t.cond);
      me = Object.assign({}, me, { mods: Object.assign({}, me.mods, { sta: me.mods.sta * C.sta }) });
      const cfg = S.matchConfig(st2, me);
      if (C.gauge && me.special && !stage.rule.gauge) cfg.gauge = [C.gauge];
      return cfg;
    },

    // ───────── 별 조건 ─────────
    bonusText(b) {
      const n = b[1];
      return {
        perf: `퍼펙트 타이밍 ${n}번`, err: `실수 ${n}개 이하`, ace: `서브 에이스 ${n}개`, win: `위너 ${n}개`,
        games: n ? `상대에게 ${n}게임 이하만 내주기` : '한 게임도 내주지 않기', opp: `상대에게 ${n}점 이하만 내주기`,
        net: `발리·스매시로 ${n}점`, drop: `드롭샷으로 ${n}점`, long: `6타 넘는 랠리에서 ${n}점`, sets0: '한 세트도 내주지 않기',
      }[b[0]];
    },
    // 별 셋의 조건을 차례로(첫째는 늘 '성공하기')
    starText(stage) {
      if (stage.kind === 'mini') { const u = MG.Drill.info(stage.mini).unit; return stage.star.map(v => `${v.toLocaleString('en-US')}${u} 넘기기`); }
      const first = stage.goal.t === 'win' ? (stage.format === 'tb7' ? '타이브레이크에서 이기기' : '경기에서 이기기') : S.goalText(stage)[0];
      return [first].concat(stage.bonus.map(T2.bonusText));
    },
    // 경기를 지켜보며 별 조건을 센다. done(): [둘째 조건, 셋째 조건] 을 채웠는가
    bonusTrack(stage, m) {
      const subs = (stage.bonus || []).map(b => ({ k: b[0], n: b[1],
        T: ['net', 'drop', 'long'].includes(b[0]) ? S.tracker({ goal: { t: 'count', k: b[0], n: 999, len: 6 }, rule: {} }, m) : null }));
      const val = b => {
        const me = m.stats[0], op = m.stats[1], sc = m.score;
        switch (b.k) {
          case 'perf': return me.perf >= b.n;
          case 'err': return me.errors + me.dfs <= b.n;
          case 'ace': return me.aces >= b.n;
          case 'win': return me.winners + me.aces >= b.n;
          case 'games': return sc.sets.reduce((a, s) => a + s.g[1], 0) + (sc.winner >= 0 ? 0 : sc.games[1]) <= b.n;
          case 'opp': return op.points <= b.n;
          case 'sets0': return sc.sets.every(s => s.g[0] > s.g[1]);
          default: return b.T ? b.T.n >= b.n : false;
        }
      };
      return { onEvent(e) { for (const b of subs) if (b.T) b.T.onEvent(e); }, done: () => subs.map(val) };
    },

    // ───────── 랭킹전(투어를 끝낸 뒤) ─────────
    // 특별 규칙: 까다로울수록 순위가 많이 오른다
    RULES: [
      { id: 'none', name: '정식 경기', up: 0, rule: {}, format: 'short' },
      { id: 'tb', name: '타이브레이크 단판', up: 0, rule: {}, format: 'tb7' },
      { id: 'one', name: '서브는 한 번뿐', up: 1, rule: { oneServe: [true, true] }, format: 'short' },
      { id: 'fog', name: '낙하지점 표시 없음', up: 2, rule: { noLand: true }, format: 'short' },
      { id: 'err', name: '실수는 여섯 개까지', up: 2, rule: { maxErr: 6 }, format: 'short' },
      { id: 'down', name: '0 대 1에서 시작', up: 2, rule: { start: { games: [0, 1] } }, format: 'short' },
      { id: 'std', name: '6게임 한 세트', up: 1, rule: {}, format: 'standard' },
    ],
    // 순위(1~100)에 맞는 상대 셋을 만든다. 높은 순위를 노릴수록 강하고, 이기면 그 순위로 올라선다
    rankOffers(t, rnd) {
      rnd = rnd || Math.random;
      const ids = Object.keys(S.NPC).filter(k => !['co', 'mo', 'dal'].includes(k)).concat(MG.CHARS.map(c => c.id));
      const styles = ['steady', 'slice', 'lobber', 'runner', 'power', 'exact', 'flashy', 'net', 'rival', 'serve', 'drop'];
      const courts = ['hard', 'clay', 'grass', 'harbor', 'oasis', 'cloud', 'volcano', 'moon'];
      const pick = a => a[Math.floor(rnd() * a.length)];
      const out = [], used = [];
      for (let i = 0; i < 3; i++) {
        const jump = [2, 4, 7][i] + Math.floor(rnd() * 2);              // 가볍게 · 보통 · 크게
        const R = T2.RULES.filter(r => (i === 0 ? r.up === 0 : i === 1 ? r.up <= 1 : r.up >= 1));
        const rule = pick(R);
        const to = Math.max(1, t.rank - jump - rule.up);
        const k = (100 - to) / 99;                                       // 0(100위) ~ 1(1위)
        const id = pick(ids.filter(x => !used.includes(x))); used.push(id);
        const boss = MG.CHARS.some(c => c.id === id);
        const base = 2.8 + 2.2 * k, st = [0, 1, 2].map(() => clamp(base + (rnd() - 0.5) * 1.2, 2, 5.6));
        out.push({ id: 'rank', tour: true, rank: true, isle: 5, kind: 'match', title: `랭킹전 · ${to}위 도전`, to,
          opp: [{ id, lv: clamp(0.48 + 0.54 * k + (rnd() - 0.5) * 0.06, 0.3, 1.06), st, style: boss ? null : pick(styles), sp: null }],
          format: rule.format, court: pick(courts), goal: { t: 'win' }, rule: rule.rule, ruleName: rule.name,
          xp: Math.round(120 + 160 * k), coin: Math.round(80 + 140 * k), bonus: [], card: [id] });
      }
      return out;
    },
  };

  MG.TOUR = T2;
})(typeof window !== 'undefined' ? window : globalThis);
