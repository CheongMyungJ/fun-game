// 직업과 전투 동작(기본 공격 콤보, 스킬) 정의.
//
// 동작(action) 공통 형식:
//   id, name, glyph(버튼에 표시할 한자), lv(습득 레벨), mp, cd(초), dur(동작 길이 초),
//   cancel(이 시간 이후 다음 동작 입력 가능), anim(모델 애니메이션 이름), range(자동 조준·자동사냥용 유효 사거리),
//   aim: 'dir'(바라보는 방향) | 'ground'(전방 d 미터 지점, cast 메시지의 d 사용, 최대 aimMax),
//   move: { dist, t0, t1, blink? }  동작 중 전방(음수면 후방) 이동,
//   iframe: [t0, t1]  무적 구간,
//   hits: [ 판정 ],  buff: { id, name, dur, atk?, def?, crit? ... (배율 가산) },  stealth: 초
//
// 판정(hit) 형식: t(시전 후 발생 시각), mult(공격력 배율), kb(넉백 m), stun(초), slow: {pct, dur}
//   shape 'arc'    : range, angle(도)         - 시전 방향 부채꼴
//   shape 'circle' : rad, fwd(전방 오프셋)     - aim 'ground' 면 fwd 대신 d 사용
//   shape 'rect'   : len(전방), back(후방), wid
//   shape 'proj'   : speed, range, rad, pierce, explode(폭발 반경), n(발수), spread(도)
//   그 밖에: crit(치명타 확률 가산), leech(준 피해의 이만큼 체력 회복), kb 가 음수면 끌어당긴다
// 판정 원점은 "판정 시각의 시전자 위치", 방향은 "시전 시 방향 r" 이다.
//
// 필살기(ult: true)는 내공 대신 기세(rage)를 다 써서 낸다. 기술 단련과 비결은 growth.js 의 resolveAction 이 덧입힌다.

export const SKILLS = {
  // ------------------------------------------------------------ 검객
  sw_dash: {
    id: 'sw_dash', name: '돌진 베기', glyph: '突', lv: 1, mp: 8, cd: 5, dur: 0.5, cancel: 0.36, anim: 'dashSlash', range: 7, aim: 'dir',
    move: { dist: 7, t0: 0.04, t1: 0.26 },
    hits: [{ t: 0.27, shape: 'rect', len: 2.6, back: 7, wid: 3.0, mult: 1.7, kb: 1 }],
    fx: { kind: 'slash', color: '#ffd9a0' },
    desc: '전방으로 빠르게 파고들며 경로의 적을 벤다.',
  },
  sw_spin: {
    id: 'sw_spin', name: '회전 베기', glyph: '旋', lv: 3, mp: 14, cd: 8, dur: 0.8, cancel: 0.62, anim: 'spin', range: 3.2, aim: 'dir',
    hits: [{ t: 0.2, shape: 'circle', rad: 3.9, fwd: 0, mult: 1.1 }, { t: 0.5, shape: 'circle', rad: 3.9, fwd: 0, mult: 1.4, kb: 2 }],
    fx: { kind: 'spin', color: '#ffe6b0' },
    desc: '검을 크게 휘둘러 주변의 적을 두 번 벤다.',
  },
  sw_roar: {
    id: 'sw_roar', name: '호령', glyph: '吼', lv: 6, mp: 18, cd: 16, dur: 0.7, cancel: 0.5, anim: 'roar', range: 4.5, aim: 'dir',
    hits: [{ t: 0.3, shape: 'circle', rad: 5.6, fwd: 0, mult: 0.6, stun: 1.8 }],
    buff: { id: 'roar', name: '호령', dur: 8, def: 0.4 },
    fx: { kind: 'shock', color: '#ffcf70' },
    desc: '기합으로 주변 적을 기절시키고 8초간 방어력이 40% 오른다.',
  },
  sw_tiger: {
    id: 'sw_tiger', name: '범의 일격', glyph: '虎', lv: 10, mp: 30, cd: 22, dur: 1.0, cancel: 0.8, anim: 'leapSmash', range: 6.5, aim: 'dir',
    move: { dist: 5, t0: 0.1, t1: 0.45 }, iframe: [0.1, 0.5],
    hits: [{ t: 0.55, shape: 'circle', rad: 5.2, fwd: 1.5, mult: 3.6, kb: 3, stun: 0.8 }],
    fx: { kind: 'smash', color: '#ff9a3c' },
    desc: '뛰어올라 내려찍어 넓은 범위에 큰 피해를 준다.',
  },

  // ------------------------------------------------------------ 궁사
  ar_rapid: {
    id: 'ar_rapid', name: '속사', glyph: '連', lv: 1, mp: 10, cd: 5, dur: 0.95, cancel: 0.8, anim: 'rapid', range: 17, aim: 'dir',
    hits: [0.15, 0.3, 0.45, 0.6, 0.75].map((t) => ({ t, shape: 'proj', speed: 42, range: 20, rad: 0.55, mult: 0.65 })),
    fx: { kind: 'arrow', color: '#e8ffd0' },
    desc: '화살 다섯 발을 잇달아 쏜다.',
  },
  ar_back: {
    id: 'ar_back', name: '물러 쏘기', glyph: '退', lv: 3, mp: 12, cd: 7, dur: 0.6, cancel: 0.45, anim: 'backShot', range: 14, aim: 'dir',
    move: { dist: -6, t0: 0, t1: 0.28 }, iframe: [0, 0.3],
    hits: [{ t: 0.36, shape: 'proj', speed: 48, range: 22, rad: 0.85, pierce: true, mult: 1.8, kb: 2 }],
    fx: { kind: 'arrow', color: '#b8ff9a', big: true },
    desc: '뒤로 뛰어 물러나며 관통 화살을 쏜다. 도약 중 무적.',
  },
  ar_rain: {
    id: 'ar_rain', name: '화살비', glyph: '雨', lv: 6, mp: 20, cd: 12, dur: 0.7, cancel: 0.55, anim: 'skyShot', range: 14, aim: 'ground', aimMax: 15, aimDefault: 9,
    hits: [0.5, 0.8, 1.1, 1.4].map((t) => ({ t, shape: 'circle', rad: 4.3, mult: 0.75, slow: { pct: 0.3, dur: 2 } })),
    fx: { kind: 'rain', color: '#d8ffc0' },
    desc: '하늘로 쏜 화살이 지정한 곳에 비처럼 쏟아진다.',
  },
  ar_snipe: {
    id: 'ar_snipe', name: '신궁의 일시', glyph: '貫', lv: 10, mp: 30, cd: 20, dur: 1.1, cancel: 0.9, anim: 'snipe', range: 24, aim: 'dir',
    hits: [{ t: 0.7, shape: 'proj', speed: 62, range: 30, rad: 1.1, pierce: true, mult: 4.2, kb: 3 }],
    fx: { kind: 'arrow', color: '#fff7a8', big: true, charge: true },
    desc: '기를 모아 모든 것을 꿰뚫는 화살 한 발을 쏜다.',
  },

  // ------------------------------------------------------------ 도사
  mg_fire: {
    id: 'mg_fire', name: '화염부', glyph: '火', lv: 1, mp: 12, cd: 4, dur: 0.6, cancel: 0.45, anim: 'castFwd', range: 16, aim: 'dir',
    hits: [{ t: 0.3, shape: 'proj', speed: 24, range: 20, rad: 0.8, mult: 1.9, explode: 3.2 }],
    fx: { kind: 'fireball', color: '#ff7a2a' },
    desc: '불타는 부적을 날려 닿은 곳을 폭발시킨다.',
  },
  mg_frost: {
    id: 'mg_frost', name: '빙결진', glyph: '氷', lv: 3, mp: 18, cd: 10, dur: 0.7, cancel: 0.5, anim: 'castUp', range: 4.5, aim: 'dir',
    hits: [{ t: 0.3, shape: 'circle', rad: 5.6, fwd: 0, mult: 1.2, stun: 1.5, slow: { pct: 0.5, dur: 3 } }],
    fx: { kind: 'frost', color: '#9fe8ff' },
    desc: '주변을 얼려 적을 잠시 얼리고 느리게 만든다.',
  },
  mg_blink: {
    id: 'mg_blink', name: '축지', glyph: '縮', lv: 6, mp: 14, cd: 8, dur: 0.35, cancel: 0.25, anim: 'blink', range: 0, aim: 'dir',
    move: { dist: 9, t0: 0, t1: 0.1, blink: true }, iframe: [0, 0.35],
    hits: [{ t: 0.14, shape: 'circle', rad: 3.2, fwd: 0, mult: 1.0, kb: 1.5 }],
    fx: { kind: 'blink', color: '#c9b8ff' },
    desc: '순식간에 전방으로 이동한다. 도착 지점 주변에 충격을 준다.',
  },
  mg_thunder: {
    id: 'mg_thunder', name: '낙뢰', glyph: '雷', lv: 10, mp: 34, cd: 20, dur: 1.0, cancel: 0.8, anim: 'castUp', range: 14, aim: 'ground', aimMax: 15, aimDefault: 9,
    hits: [{ t: 0.5, shape: 'circle', rad: 4.8, mult: 1.6 }, { t: 0.8, shape: 'circle', rad: 4.8, mult: 1.6 }, { t: 1.1, shape: 'circle', rad: 4.8, mult: 1.6, stun: 1 }],
    fx: { kind: 'thunder', color: '#fff48a' },
    desc: '지정한 곳에 벼락을 세 번 내리친다.',
  },

  // ------------------------------------------------------------ 자객
  as_stab: {
    id: 'as_stab', name: '그림자 찌르기', glyph: '影', lv: 1, mp: 8, cd: 4, dur: 0.4, cancel: 0.28, anim: 'dashStab', range: 6.5, aim: 'dir',
    move: { dist: 6.5, t0: 0, t1: 0.18 }, iframe: [0, 0.18],
    hits: [{ t: 0.19, shape: 'rect', len: 2.2, back: 6.5, wid: 2.4, mult: 1.8 }],
    fx: { kind: 'slash', color: '#c9a0ff' },
    desc: '그림자처럼 적을 꿰뚫고 지나간다. 이동 중 무적.',
  },
  as_flurry: {
    id: 'as_flurry', name: '연환참', glyph: '亂', lv: 3, mp: 14, cd: 7, dur: 0.9, cancel: 0.75, anim: 'flurry', range: 2.6, aim: 'dir',
    hits: [0.1, 0.25, 0.4, 0.55].map((t) => ({ t, shape: 'arc', range: 3.1, angle: 120, mult: 0.6 }))
      .concat([{ t: 0.7, shape: 'arc', range: 3.3, angle: 130, mult: 0.9, kb: 1.5 }]),
    fx: { kind: 'flurry', color: '#e0c0ff' },
    desc: '눈에 보이지 않는 속도로 다섯 번 벤다.',
  },
  as_stealth: {
    id: 'as_stealth', name: '은신', glyph: '隱', lv: 6, mp: 16, cd: 16, dur: 0.3, cancel: 0.2, anim: 'vanish', range: 0, aim: 'dir',
    hits: [], stealth: 3.5,
    buff: { id: 'ambush', name: '기습', dur: 6, atk: 0.5 },
    fx: { kind: 'smoke', color: '#7a6a9a' },
    desc: '3.5초간 모습을 감춰 적의 눈을 피하고, 6초간 공격력이 50% 오른다.',
  },
  as_storm: {
    id: 'as_storm', name: '혈풍', glyph: '嵐', lv: 10, mp: 30, cd: 20, dur: 1.0, cancel: 0.85, anim: 'spinDash', range: 7, aim: 'dir',
    move: { dist: 8, t0: 0.1, t1: 0.8 }, iframe: [0.1, 0.8],
    hits: [0.2, 0.4, 0.6, 0.8].map((t) => ({ t, shape: 'circle', rad: 3.3, fwd: 0, mult: 1.2 })),
    fx: { kind: 'spin', color: '#ff7a9a' },
    desc: '회오리처럼 돌진하며 주변의 적을 네 번 벤다. 이동 중 무적.',
  },

  // ------------------------------------------------------------ 필살기 (기세 100)
  sw_ult: {
    id: 'sw_ult', name: '백호 강림', glyph: '白', lv: 5, ult: true, mp: 0, rage: 100, cd: 6, dur: 1.6, cancel: 1.35, anim: 'leapSmash', range: 8, aim: 'dir',
    move: { dist: 5, t0: 0.15, t1: 0.5 }, iframe: [0, 1.35],
    hits: [{ t: 0.5, shape: 'circle', rad: 6, fwd: 1.5, mult: 3.6, stun: 1 }, { t: 0.85, shape: 'circle', rad: 7.2, fwd: 1.5, mult: 3.6 }, { t: 1.2, shape: 'circle', rad: 8.5, fwd: 1.5, mult: 6, kb: 4, stun: 1.2 }],
    fx: { kind: 'smash', color: '#dff2ff' },
    desc: '흰 범의 기운을 두르고 뛰어올라 땅을 세 번 뒤흔든다. 쓰는 동안 무적.',
  },
  ar_ult: {
    id: 'ar_ult', name: '하늘을 덮는 화살', glyph: '天', lv: 5, ult: true, mp: 0, rage: 100, cd: 6, dur: 1.0, cancel: 0.8, anim: 'skyShot', range: 16, aim: 'ground', aimMax: 17, aimDefault: 9, iframe: [0, 0.8],
    hits: [0.5, 0.7, 0.9, 1.1, 1.3, 1.5, 1.7, 1.9].map((t, i) => ({ t, shape: 'circle', rad: 6.5, mult: i === 7 ? 3.4 : 1.4, slow: { pct: 0.4, dur: 2 }, ...(i === 7 ? { stun: 1 } : null) })),
    fx: { kind: 'rain', color: '#fff3a0' },
    desc: '하늘을 뒤덮을 만큼 화살을 쏟아부어 넓은 곳을 쓸어 버린다.',
  },
  mg_ult: {
    id: 'mg_ult', name: '오방신뢰', glyph: '五', lv: 5, ult: true, mp: 0, rage: 100, cd: 6, dur: 1.3, cancel: 1.0, anim: 'castUp', range: 15, aim: 'ground', aimMax: 16, aimDefault: 9, iframe: [0, 0.9],
    hits: [0.5, 0.75, 1.0, 1.25, 1.6].map((t, i) => ({ t, shape: 'circle', rad: i === 4 ? 7.5 : 6.2, mult: i === 4 ? 5.2 : 2, ...(i === 4 ? { stun: 1.6 } : null) })),
    fx: { kind: 'thunder', color: '#c9b8ff' },
    desc: '다섯 방위의 신장을 불러 벼락을 잇달아 내리꽂는다.',
  },
  as_ult: {
    id: 'as_ult', name: '만월난영', glyph: '月', lv: 5, ult: true, mp: 0, rage: 100, cd: 6, dur: 1.4, cancel: 1.2, anim: 'spinDash', range: 7, aim: 'dir',
    move: { dist: 7, t0: 0.05, t1: 1.0 }, iframe: [0, 1.25],
    hits: [0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((t) => ({ t, shape: 'circle', rad: 4.6, fwd: 0, mult: 1.5 })).concat([{ t: 1.15, shape: 'circle', rad: 5.6, fwd: 0, mult: 4.6, crit: 0.5, kb: 2 }]),
    fx: { kind: 'spin', color: '#e8dcff' },
    desc: '달빛 아래 여러 그림자로 나뉘어 둘레의 적을 난도질한다. 쓰는 동안 무적.',
  },
};

// 기본 공격 콤보 단계. 시전 id 는 'b0', 'b1', ... (직업별 basic 배열의 인덱스)
const B = (o) => ({ mp: 0, cd: 0, aim: 'dir', ...o });
export const CLASSES = {
  swordsman: {
    id: 'swordsman', name: '검객', role: '근접 · 검사', weapon: 'sword', range: 2.6, color: '#c0392b',
    desc: '환도를 든 든든한 무사. 체력과 방어력이 높고 넓게 베는 기술에 능하다.',
    base: { hp: 180, hpL: 32, mp: 60, mpL: 6, atk: 6, atkL: 2.2, def: 4, defL: 1.4, crit: 0.08 },
    basic: [
      B({ dur: 0.42, cancel: 0.3, anim: 'slashR', hits: [{ t: 0.16, shape: 'arc', range: 2.9, angle: 130, mult: 1.0 }] }),
      B({ dur: 0.42, cancel: 0.3, anim: 'slashL', hits: [{ t: 0.16, shape: 'arc', range: 2.9, angle: 130, mult: 1.05 }] }),
      B({ dur: 0.62, cancel: 0.48, anim: 'slashDown', move: { dist: 0.9, t0: 0.05, t1: 0.2 }, hits: [{ t: 0.26, shape: 'arc', range: 3.3, angle: 150, mult: 1.5, kb: 1.5 }] }),
    ],
    skills: ['sw_dash', 'sw_spin', 'sw_roar', 'sw_tiger'], ult: 'sw_ult',
  },
  archer: {
    id: 'archer', name: '궁사', role: '원거리 · 궁수', weapon: 'bow', range: 15, color: '#2e8b57',
    desc: '각궁을 다루는 명사수. 거리를 벌리며 싸우고 관통·광역 사격을 쓴다.',
    base: { hp: 130, hpL: 24, mp: 80, mpL: 8, atk: 7, atkL: 2.4, def: 2, defL: 1.0, crit: 0.12 },
    basic: [
      B({ dur: 0.45, cancel: 0.34, anim: 'shoot', hits: [{ t: 0.2, shape: 'proj', speed: 40, range: 20, rad: 0.5, mult: 0.95 }] }),
      B({ dur: 0.45, cancel: 0.34, anim: 'shoot', hits: [{ t: 0.2, shape: 'proj', speed: 40, range: 20, rad: 0.5, mult: 0.95 }] }),
      B({ dur: 0.6, cancel: 0.46, anim: 'shoot2', hits: [{ t: 0.25, shape: 'proj', speed: 40, range: 20, rad: 0.5, mult: 0.85, n: 2, spread: 7 }] }),
    ],
    skills: ['ar_rapid', 'ar_back', 'ar_rain', 'ar_snipe'], ult: 'ar_ult',
  },
  mage: {
    id: 'mage', name: '도사', role: '원거리 · 마법사', weapon: 'staff', range: 13, color: '#3a7bd5',
    desc: '부적과 도술을 부리는 술사. 체력은 낮지만 강력한 광역 도술을 쓴다.',
    base: { hp: 110, hpL: 20, mp: 120, mpL: 12, atk: 8, atkL: 2.6, def: 1, defL: 0.8, crit: 0.08 },
    basic: [
      B({ dur: 0.5, cancel: 0.36, anim: 'castFwd', hits: [{ t: 0.22, shape: 'proj', speed: 26, range: 17, rad: 0.6, mult: 1.0 }] }),
      B({ dur: 0.5, cancel: 0.36, anim: 'castFwd2', hits: [{ t: 0.22, shape: 'proj', speed: 26, range: 17, rad: 0.6, mult: 1.0 }] }),
      B({ dur: 0.65, cancel: 0.5, anim: 'castFwd', hits: [{ t: 0.28, shape: 'proj', speed: 26, range: 17, rad: 0.7, mult: 1.2, explode: 2.3 }] }),
    ],
    skills: ['mg_fire', 'mg_frost', 'mg_blink', 'mg_thunder'], ult: 'mg_ult',
  },
  assassin: {
    id: 'assassin', name: '자객', role: '근접 · 암살자', weapon: 'dagger', range: 2.2, color: '#6c3fa0',
    desc: '쌍비수를 쓰는 그림자 무사. 빠른 연타와 기동력으로 적을 농락한다.',
    base: { hp: 140, hpL: 25, mp: 80, mpL: 8, atk: 7, atkL: 2.5, def: 2, defL: 1.0, crit: 0.18 },
    basic: [
      B({ dur: 0.3, cancel: 0.22, anim: 'stabR', hits: [{ t: 0.1, shape: 'arc', range: 2.5, angle: 110, mult: 0.7 }] }),
      B({ dur: 0.3, cancel: 0.22, anim: 'stabL', hits: [{ t: 0.1, shape: 'arc', range: 2.5, angle: 110, mult: 0.7 }] }),
      B({ dur: 0.3, cancel: 0.22, anim: 'stabR', hits: [{ t: 0.1, shape: 'arc', range: 2.5, angle: 110, mult: 0.75 }] }),
      B({ dur: 0.5, cancel: 0.38, anim: 'crossSlash', move: { dist: 0.8, t0: 0.04, t1: 0.16 }, hits: [{ t: 0.2, shape: 'arc', range: 2.8, angle: 130, mult: 1.3, kb: 1 }] }),
    ],
    skills: ['as_stab', 'as_flurry', 'as_stealth', 'as_storm'], ult: 'as_ult',
  },
};
export const CLASS_IDS = Object.keys(CLASSES);

// 시전 id('b0'.. 또는 스킬 id)로 동작 정의를 찾는다.
export function getAction(classId, k) {
  const c = CLASSES[classId];
  if (!c || typeof k !== 'string') return null;
  if (k[0] === 'b' && k.length === 2) {
    const i = k.charCodeAt(1) - 48;
    return c.basic[i] ? { id: k, basic: true, step: i, ...c.basic[i] } : null;
  }
  return c.skills.includes(k) || k === c.ult ? SKILLS[k] : null;
}
