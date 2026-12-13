/* 몽글 테니스 챔피언십 — 공통 설정 (코트 규격, 샷, 캐릭터, 코트 종류, 난이도) */
(function (root) {
  'use strict';
  const MG = root.MG = root.MG || {};

  // 코트 규격(미터). y=0 이 네트, 내 진영은 y<0, 상대 진영은 y>0.
  MG.C = {
    HALF_W: 4.115,        // 단식 사이드라인
    HALF_W_D: 5.485,      // 복식 사이드라인
    HALF_L: 11.885,       // 베이스라인
    SERVICE: 6.40,        // 서비스 라인
    NET_H: 0.914,
    NET_POST_H: 1.07,
    NET_HALF_W: 5.03,
    NET_HALF_W_D: 6.40,   // 복식 네트 기둥
    BOUND_X: 9.2,         // 옆 담장
    BOUND_Y: 18.5,        // 뒤 담장
    G: 9.8,
    DT: 1 / 120,
    LINE_TOL: 0.05,       // 라인에 걸치면 인
    MARK_R: 0.03,         // 공이 바닥에 남기는 자국의 반지름
    HAWK_NEAR: 0.07,      // 이만큼 이내로 아슬아슬한 인/아웃은 비디오 판독으로 보여 준다
    HAWK_T: 1.4,          // 판독 화면에서 결과가 나오기까지 걸리는 시간(초)
    REACH_X: 1.75,
    REACH_FRONT: 1.35,
    REACH_BACK: 0.95,
    REACH_Z: 2.75,
    SMASH_Z: 2.05,
    SMASH_REACH_Z: 3.15,
    CHARGE_TIME: 0.75,
    TOSS_IDEAL: 0.70,
    TOSS_WINDOW: 0.36,
  };

  // 샷 종류. v0→v1: 차지에 따른 속도, spin: 추가 낙하 가속(+탑스핀, -백스핀)
  MG.SHOTS = {
    topspin: { key: 'topspin', name: '탑스핀', color: '#FF8A3D', v0: 17.0, v1: 25.0, spin: 5.0, depth: 8.6, depthRange: 2.2, margin: 1.0, clear: 0.75, bounceV: 1.12, bounceH: 0.06 },
    flat:    { key: 'flat',    name: '플랫',   color: '#FFD23F', v0: 20.0, v1: 30.0, spin: 1.0, depth: 9.0, depthRange: 2.0, margin: 0.9, clear: 0.30, bounceV: 1.0,  bounceH: 0.0 },
    slice:   { key: 'slice',   name: '슬라이스', color: '#5CC8FF', v0: 14.5, v1: 20.5, spin: -2.6, depth: 8.4, depthRange: 2.4, margin: 0.9, clear: 0.50,  bounceV: 0.70, bounceH: -0.06 },
    lob:     { key: 'lob',     name: '로브',   color: '#6DDB8B', v0: 11.5, v1: 10.0, spin: 1.5, depth: 9.8, depthRange: 1.2, margin: 1.4, clear: 3.2, bounceV: 1.05, bounceH: -0.05 },
    drop:    { key: 'drop',    name: '드롭샷', color: '#C58BFF', v0: 9.6,  v1: 8.6,  spin: -3.4, depth: 2.4, depthRange: 1.1, margin: 1.2, clear: 0.55, bounceV: 0.55, bounceH: -0.42 },
  };

  /* 샷의 손맛: 샷마다 정확도가 다르고, 어떤 상황에서 어떤 공을 받아 치느냐에 따라 흔들리는 정도도 다르다.
       err  기본 오차            chg  힘을 모을수록 늘어나는 오차(0 이면 힘과 무관한 터치 샷)
       kS   팔을 뻗어 칠 때      kR   달리면서 칠 때          kP  빠른 공을 받을 때
       kL   무릎 아래 낮은 공    kH   어깨 위 높은 공         kF  네트에서 멀리 떨어져 칠 때
       kW   스핀이 묵직한 공     lift 낮은 공을 퍼 올리느라 줄어드는 속도
       eS·eZ  오차가 길이(속도)와 높이로 나타나는 정도. 로브와 드롭샷은 길이 맞추기가 어렵다.
       eUp  빗맞았을 때 공이 뜨는 쪽으로 쏠리는 정도(드롭샷은 죽지 않고 떠서 길어지기 쉽다)
       heavy  이 샷을 받는 쪽이 느끼는 스핀의 묵직함 */
  const FEEL = {
    topspin: { err: 0.82, chg: 0.8, kS: 1.3, kR: 0.9, kP: 1.0, kL: 0.3, kH: 0.4, kF: 0,   kW: 0.10, lift: 0.12, eS: 1,   eZ: 1,   eUp: 0,   heavy: 1.0 },
    flat:    { err: 1.05, chg: 0.8, kS: 1.3, kR: 0.9, kP: 1.0, kL: 0.5, kH: 0.3, kF: 0,   kW: 0.15, lift: 0.12, eS: 1,   eZ: 1,   eUp: 0,   heavy: 0.2 },
    slice:   { err: 0.62, chg: 0.6, kS: 1.0, kR: 0.6, kP: 0.6, kL: 0,   kH: 0.6, kF: 0,   kW: 0.05, lift: 0,    eS: 1,   eZ: 1,   eUp: 0,   heavy: 0.6 },
    lob:     { err: 0.80, chg: 0,   kS: 0.7, kR: 0.5, kP: 0.7, kL: 0,   kH: 0.3, kF: 0,   kW: 0.10, lift: 0,    eS: 2.6, eZ: 1,   eUp: 0,   heavy: 0.6 },
    drop:    { err: 0.95, chg: 0,   kS: 1.3, kR: 1.2, kP: 0.9, kL: 0.2, kH: 0.7, kF: 0.25, kW: 0.20, lift: 0,   eS: 2.0, eZ: 1.1, eUp: 0.6, heavy: 0.5 },
  };
  for (const k in FEEL) Object.assign(MG.SHOTS[k], FEEL[k]);
  MG.SHOT_KEYS = ['topspin', 'flat', 'slice', 'lob', 'drop'];

  /* 필살기(스토리 모드): 랠리로 게이지를 모아 쓰는 기술.
       kind 'shot'  다음 타구에 실린다. shot 이 있으면 그 전용 타구로 바뀌고, 없으면 고른 샷에 v(속도)·errK(오차) 배율만 붙는다.
       kind 'buff'  dur 초(랠리 중에만 흐른다) 동안 몸 상태가 달라진다. */
  MG.SPECIALS = {
    focus:   { key: 'focus',   name: '집중 샷',       color: '#FFE45C', kind: 'shot', v: 1.12, errK: 0.08, desc: '다음 샷이 흔들림 없이 겨냥한 곳에 꽂혀요.' },
    heavy:   { key: 'heavy',   name: '묵직한 한 방',   color: '#FF8FB0', kind: 'shot', shot: 'sp_heavy',   desc: '묵직하게 튀어 오르는 공. 받는 쪽의 샷이 밀리고 흔들려요.' },
    feather: { key: 'feather', name: '깃털 드롭',     color: '#C58BFF', kind: 'shot', shot: 'sp_feather', desc: '네트 바로 뒤에 떨어져 거의 튀지 않는 드롭샷.' },
    dash:    { key: 'dash',    name: '번개 발',       color: '#7CFF9B', kind: 'buff', dur: 7, desc: '랠리 7초 동안 발이 훨씬 빨라져요.' },
    ice:     { key: 'ice',     name: '빙판 슬라이스', color: '#9FE8FF', kind: 'shot', shot: 'sp_ice',     desc: '바운드 뒤에 낮고 빠르게 미끄러지는 슬라이스.' },
    ghost:   { key: 'ghost',   name: '도깨비 샷',     color: '#B79CFF', kind: 'shot', v: 1.08, errK: 0.6, desc: '날아가는 공이 흐릿해져서 어디에 떨어질지 읽기 어려워요.' },
    wall:    { key: 'wall',    name: '철벽',          color: '#8FD3FF', kind: 'buff', dur: 8, desc: '랠리 8초 동안 멀리 뻗어 받고, 몰려도 샷이 흔들리지 않아요.' },
    cannon:  { key: 'cannon',  name: '대포 샷',       color: '#FF6B4D', kind: 'shot', shot: 'sp_cannon',  desc: '코트에 꽂혀 빠르게 빠져나가는 강타.' },
  };
  // 필살기 전용 타구. base 는 어떤 샷의 한 갈래인지(기록·소리·도전 조건에 쓴다). MG.SHOT_KEYS 에는 넣지 않는다.
  const SP_FEEL = { chg: 0, kS: 0.5, kR: 0.4, kP: 0.4, kL: 0.1, kH: 0.2, kF: 0, kW: 0, lift: 0, eS: 1, eZ: 1, eUp: 0 };
  const SP_SHOTS = {
    sp_heavy:   { base: 'topspin', name: '묵직한 한 방',   v0: 19.5, v1: 23.5, spin: 8.5,  depth: 9.0, depthRange: 1.8, margin: 1.1, clear: 1.0,  bounceV: 1.2,  bounceH: 0.05,  err: 0.5,  heavy: 3.2 },
    sp_feather: { base: 'drop',    name: '깃털 드롭',     v0: 9.0,  v1: 9.0,  spin: -3.6, depth: 1.7, depthRange: 0.5, margin: 1.3, clear: 0.42, bounceV: 0.32, bounceH: -0.6,  err: 0.3,  heavy: 0.5 },
    sp_ice:     { base: 'slice',   name: '빙판 슬라이스', v0: 21.0, v1: 23.5, spin: -1.8, depth: 9.6, depthRange: 1.6, margin: 1.0, clear: 0.32, bounceV: 0.68, bounceH: 0.14,  err: 0.4,  heavy: 1.0 },
    sp_cannon:  { base: 'flat',    name: '대포 샷',       v0: 33.0, v1: 36.0, spin: 7.5,  depth: 9.4, depthRange: 1.6, margin: 1.0, clear: 0.22, bounceV: 0.95, bounceH: 0.06,  err: 0.7,  heavy: 1.6 },
  };
  for (const k in SP_SHOTS) {
    const sp = Object.keys(MG.SPECIALS).find(id => MG.SPECIALS[id].shot === k);
    MG.SHOTS[k] = Object.assign({ key: k, color: MG.SPECIALS[sp].color }, SP_FEEL, SP_SHOTS[k]);
  }
  // 샷의 갈래: 필살기 타구는 바탕이 되는 샷으로 본다
  MG.shotBase = k => (MG.SHOTS[k] && MG.SHOTS[k].base) || k;

  MG.SERVES = {
    flat:    { v0: 18.5, v1: 28.0, spin: 1.5, clear: 0.12, err: 1.5,  depth: 5.3 },
    topspin: { v0: 15.5, v1: 20.5, spin: 5.5, clear: 0.50, err: 0.75, depth: 4.9 },
    slice:   { v0: 16.5, v1: 23.5, spin: 0.5, clear: 0.25, err: 1.0,  depth: 5.0 },
  };

  // 캐릭터: spd(스피드) / pow(파워) / ctl(컨트롤) 합계 10
  MG.CHARS = [
    { id: 'dog',     name: '몽이', species: '강아지', tag: '올라운더',     spd: 3, pow: 3, ctl: 4, fur: '#F4CC8E', fur2: '#FFF3DC', dark: '#C48A4A' },
    { id: 'cat',     name: '냥냥', species: '고양이', tag: '스피드 스타',   spd: 5, pow: 2, ctl: 3, fur: '#FFB36B', fur2: '#FFF2E0', dark: '#E0853A' },
    { id: 'bear',    name: '곰곰', species: '곰',     tag: '파워 히터',     spd: 2, pow: 5, ctl: 3, fur: '#B98866', fur2: '#F2D9BD', dark: '#8D6146' },
    { id: 'rabbit',  name: '토토', species: '토끼',   tag: '테크니션',      spd: 4, pow: 2, ctl: 4, fur: '#FFF8F1', fur2: '#FFDCE6', dark: '#E9D9CC' },
    { id: 'penguin', name: '펭이', species: '펭귄',   tag: '컨트롤 마스터', spd: 2, pow: 3, ctl: 5, fur: '#55668C', fur2: '#FFFFFF', dark: '#3C4A6B' },
    { id: 'fox',     name: '여울', species: '여우',   tag: '공격수',        spd: 4, pow: 4, ctl: 2, fur: '#FF8E52', fur2: '#FFFFFF', dark: '#6B4032' },
    { id: 'pig',     name: '꿀이', species: '돼지',   tag: '묵직한 한 방',  spd: 3, pow: 4, ctl: 3, fur: '#FFC4D0', fur2: '#FF9DB4', dark: '#F08FA8' },
    { id: 'panda',   name: '판판', species: '판다',   tag: '든든한 수비',   spd: 3, pow: 2, ctl: 5, fur: '#FFFFFF', fur2: '#FFFFFF', dark: '#3D3550' },
  ];
  // 직접 만드는 캐릭터의 털색
  MG.FURS = [
    { name: '크림',   fur: '#FFF8F1', fur2: '#FFDCE6', dark: '#E9D9CC' },
    { name: '밀색',   fur: '#F4CC8E', fur2: '#FFF3DC', dark: '#C48A4A' },
    { name: '귤색',   fur: '#FFB36B', fur2: '#FFF2E0', dark: '#E0853A' },
    { name: '밤색',   fur: '#B98866', fur2: '#F2D9BD', dark: '#8D6146' },
    { name: '분홍',   fur: '#FFC4D0', fur2: '#FFE6EC', dark: '#F08FA8' },
    { name: '노랑',   fur: '#FFE58A', fur2: '#FFFBE0', dark: '#E0B84A' },
    { name: '민트',   fur: '#A8E6CF', fur2: '#F0FFF8', dark: '#6CC3A0' },
    { name: '하늘',   fur: '#A9D8FF', fur2: '#F2FAFF', dark: '#6FAEE0' },
    { name: '라벤더', fur: '#CDB8F5', fur2: '#F6F0FF', dark: '#9C82D6' },
    { name: '회색',   fur: '#B9BDC9', fur2: '#F3F4F8', dark: '#8A8FA0' },
    { name: '남색',   fur: '#55668C', fur2: '#FFFFFF', dark: '#3C4A6B' },
    { name: '까망',   fur: '#4A4458', fur2: '#D9D3E6', dark: '#2F2A3B' },
  ];
  /* 종(sp)과 털색(col: MG.FURS 의 번호)으로 만든 캐릭터. 능력치는 그 종의 기본 캐릭터를 따른다.
     id 는 'c:종:털색' 이라서 온라인에서도 아이디만 주고받으면 같은 모습이 된다. */
  MG.makeChar = function (sp, col) {
    const base = MG.CHARS.find(c => c.id === sp) || MG.CHARS[0];
    const f = MG.FURS[col] || MG.FURS[0];
    const o = { id: 'c:' + base.id + ':' + (MG.FURS[col] ? col : 0), sp: base.id, name: base.species, species: base.species, tag: f.name,
      spd: base.spd, pow: base.pow, ctl: base.ctl, fur: f.fur, fur2: f.fur2, dark: f.dark };
    if (base.id === 'panda') o.dark = '#3D3550';                    // 판다의 무늬는 늘 짙게
    else if (base.id === 'pig') o.fur2 = f.dark;                    // 돼지 코는 한 톤 진하게
    else if (base.id === 'fox') { o.fur2 = '#FFFFFF'; o.dark = '#6B4032'; }
    else if (base.id === 'penguin') o.fur2 = '#FFFFFF';
    return o;
  };
  MG.charById = function (id) {
    if (typeof id === 'string' && id.charCodeAt(0) === 99 && id.charCodeAt(1) === 58) { // 'c:종:털색'
      const a = id.split(':');
      return MG.makeChar(a[1], +a[2] | 0);
    }
    if (id === 'me' && MG.Story && MG.Story.myChar) { const c = MG.Story.myChar(); if (c) return c; }
    return MG.CHARS.find(c => c.id === id) || MG.CHARS[0];
  };

  /* 온라인 능력치 맞춤: 스토리에서 키운 캐릭터가 끼면, 모든 선수의 능력치 합계를 가장 높은 선수에 맞춰 올린다.
     모자란 만큼을 세 능력치에 고르게 더하되, 한 능력치가 그 방에서 가장 높은 능력치(적어도 5)를 넘지는 않는다.
     list: [[스피드, 파워, 컨트롤], ...] → 같은 꼴의 새 배열 */
  MG.levelStats = function (list) {
    const sum = a => a[0] + a[1] + a[2];
    let top = 0, cap = 5;
    for (const a of list) { top = Math.max(top, sum(a)); cap = Math.max(cap, a[0], a[1], a[2]); }
    return list.map(a => {
      const o = a.slice(0, 3);
      let need = top - sum(o);
      for (let n = 0; n < 3 && need > 1e-6; n++) {
        const open = [0, 1, 2].filter(i => o[i] < cap - 1e-9);
        if (!open.length) break;
        const each = need / open.length;
        for (const i of open) { const d = Math.min(each, cap - o[i]); o[i] += d; need -= d; }
      }
      return o.map(v => Math.round(v * 100) / 100);
    });
  };

  MG.OUTFITS = ['#FF6B8B', '#4DA6FF']; // 0: 우리 팀, 1: 상대 팀
  MG.INK = '#3B2A4A';

  MG.SURFACES = {
    hard:  { key: 'hard',  name: '하드',   desc: '표준 바운드', e: 0.76, f: 0.74, court: '#4C8FE6', court2: '#4585DC', out: '#56BC8C', out2: '#4FB081', wall: '#3A5FA8' },
    clay:  { key: 'clay',  name: '클레이', desc: '높고 느린 바운드', e: 0.83, f: 0.63, court: '#EE8E54', court2: '#E78448', out: '#DD7A40', out2: '#D4713A', wall: '#4E7A55' },
    grass: { key: 'grass', name: '잔디',   desc: '낮고 빠른 바운드', e: 0.66, f: 0.83, court: '#72CC6E', court2: '#64BF62', out: '#58B05A', out2: '#52A855', wall: '#3F6E4E' },
  };

  // 스토리 모드에만 나오는 코트는 MG.XSURFACES(story-data.js)에 따로 있다
  MG.surfaceOf = k => MG.SURFACES[k] || (MG.XSURFACES && MG.XSURFACES[k]) || MG.SURFACES.hard;

  MG.FORMATS = {
    short:    { key: 'short',    name: '짧게', desc: '3게임 1세트',  games: 3, sets: 1 },
    standard: { key: 'standard', name: '표준', desc: '6게임 1세트',  games: 6, sets: 1 },
    long:     { key: 'long',     name: '길게', desc: '3세트 2선승',  games: 6, sets: 2 },
  };

  // 스토리 모드의 도전 과제에만 쓰는 경기 길이(메뉴에는 나오지 않는다)
  MG.XFORMATS = {
    tb7: { key: 'tb7', name: '타이브레이크', desc: '7점 타이브레이크', games: 6, sets: 1, tbOnly: true },
    bo3s: { key: 'bo3s', name: '결승', desc: '3게임 3세트 2선승', games: 3, sets: 2 },
  };
  MG.formatOf = k => MG.FORMATS[k] || MG.XFORMATS[k] || MG.FORMATS.short;

  MG.KINDS = {
    singles: { key: 'singles', name: '단식', desc: '1 대 1' },
    doubles: { key: 'doubles', name: '복식', desc: '2 대 2' },
  };

  MG.DIFFS = {
    easy:   { key: 'easy',   name: '쉬움',   level: 0.12 },
    normal: { key: 'normal', name: '보통',   level: 0.6 },
    hard:   { key: 'hard',   name: '어려움', level: 0.92 },
    master: { key: 'master', name: '달인',   level: 1.2 },
  };

  // 토너먼트 라운드별 AI 수준 (선택한 난이도 기준)
  MG.TOUR_LEVELS = {
    easy:   [0.05, 0.25, 0.45],
    normal: [0.3, 0.55, 0.78],
    hard:   [0.6, 0.82, 1.0],
    master: [0.9, 1.05, 1.2],
  };

  /* 컴퓨터가 맡았을 때의 버릇(style: MG.AI.create 참고)과 약점(weak: 그 상황에서 샷이 더 흔들리는 배율, sta 는 체력).
     tip 은 상대를 고를 때와 경기 시작 때 보여 주는 한 줄: 어떻게 이길지 궁리할 거리를 준다. */
  MG.STYLES = {
    dog:     { play: '고르게 잘 쳐요',           tip: '뚜렷한 약점이 없어요. 타이밍과 코스로 승부!', style: null, weak: null },
    cat:     { play: '빠른 발로 다 받아내요',     tip: '묵직한 탑스핀에는 밀려요',       style: { stay: true, mix: [5, 2, 3] },            weak: { heavyK: 6 } },
    bear:    { play: '강타로 밀어붙여요',         tip: '좌우로 뛰게 하면 금방 지쳐요',   style: { mix: [3, 6, 1], chargeMax: 1 },          weak: { sta: 0.6, runK: 1.5 } },
    rabbit:  { play: '드롭샷과 로브로 흔들어요',  tip: '빠른 공에는 밀려요',             style: { dropK: 2.2, lobK: 1.8, mix: [4, 1, 5] }, weak: { paceK: 1.9 } },
    penguin: { play: '코너를 정확히 찔러요',      tip: '발이 느려요. 멀리 뛰게 하세요',  style: { stay: true, mix: [5, 3, 2] },            weak: { runK: 1.7, stretchK: 1.4 } },
    fox:     { play: '틈만 나면 네트로 달려들어요', tip: '로브로 머리 위를 넘기세요',    style: { rush: 0.7, mix: [3, 6, 1] },             weak: { highK: 2.4 } },
    pig:     { play: '묵직한 탑스핀을 쳐요',      tip: '낮게 깔리는 슬라이스가 약점!',   style: { stay: true, mix: [8, 1, 1] },            weak: { lowK: 3.2 } },
    panda:   { play: '끈질기게 넘겨요',           tip: '네트 앞 짧은 공에 약해요',       style: { stay: true, mix: [4, 1, 5], lobK: 1.6 }, weak: { lowK: 2, runK: 1.5 } },
  };
  MG.TOUR_ROUNDS = ['8강', '준결승', '결승'];
  MG.TOUR_COURTS = ['hard', 'clay', 'grass'];

  // 유틸
  MG.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  MG.lerp = (a, b, t) => a + (b - a) * t;
  MG.sign = v => (v < 0 ? -1 : 1);
  MG.gauss = function () {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
})(typeof window !== 'undefined' ? window : globalThis);
