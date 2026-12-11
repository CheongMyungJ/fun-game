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
  MG.charById = function (id) {
    return MG.CHARS.find(c => c.id === id) || MG.CHARS[0];
  };

  MG.OUTFITS = ['#FF6B8B', '#4DA6FF']; // 0: 우리 팀, 1: 상대 팀
  MG.INK = '#3B2A4A';

  MG.SURFACES = {
    hard:  { key: 'hard',  name: '하드',   desc: '표준 바운드', e: 0.76, f: 0.74, court: '#4C8FE6', court2: '#4585DC', out: '#56BC8C', out2: '#4FB081', wall: '#3A5FA8' },
    clay:  { key: 'clay',  name: '클레이', desc: '높고 느린 바운드', e: 0.83, f: 0.63, court: '#EE8E54', court2: '#E78448', out: '#DD7A40', out2: '#D4713A', wall: '#4E7A55' },
    grass: { key: 'grass', name: '잔디',   desc: '낮고 빠른 바운드', e: 0.66, f: 0.83, court: '#72CC6E', court2: '#64BF62', out: '#58B05A', out2: '#52A855', wall: '#3F6E4E' },
  };

  MG.FORMATS = {
    short:    { key: 'short',    name: '짧게', desc: '3게임 1세트',  games: 3, sets: 1 },
    standard: { key: 'standard', name: '표준', desc: '6게임 1세트',  games: 6, sets: 1 },
    long:     { key: 'long',     name: '길게', desc: '3세트 2선승',  games: 6, sets: 2 },
  };

  MG.KINDS = {
    singles: { key: 'singles', name: '단식', desc: '1 대 1' },
    doubles: { key: 'doubles', name: '복식', desc: '2 대 2' },
  };

  MG.DIFFS = {
    easy:   { key: 'easy',   name: '쉬움',   level: 0.12 },
    normal: { key: 'normal', name: '보통',   level: 0.5 },
    hard:   { key: 'hard',   name: '어려움', level: 0.92 },
  };

  // 토너먼트 라운드별 AI 수준 (선택한 난이도 기준)
  MG.TOUR_LEVELS = {
    easy:   [0.05, 0.25, 0.45],
    normal: [0.3, 0.55, 0.78],
    hard:   [0.6, 0.82, 1.0],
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
