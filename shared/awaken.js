// 직업 각성: 레벨 20부터 직업마다 하나씩 더 쥐는 둘째 무기와 그 기술, 비결, 그리고 '나의 그림자'.
//   검객 월도(크게 휩쓴다) · 궁사 창(파고들어 찌른다) · 도사 쌍부채(바람으로 몰고 흩는다) · 자객 사슬낫(끌어오고 묶는다) · 무당 오방기(기를 꽂고 뽑는다, mudang.js)
//   둘째 무기는 지금 든 무기의 힘을 그대로 쓴다. 싸우는 도중에 바꿔 들 수 있고, 바꾸는 동작 자체가 공격이 된다.
//   기술의 형식은 classes.js 와 같다. 기본 공격의 시전 id 는 'b5'~'b8'(첫 무기는 'b0'~'b4').
//   swap: 1 둘째 무기를 꺼낸다, 0 첫 무기로 돌아간다. 두 동작은 재사용 대기(SWAP.cd)를 함께 쓴다.
//
// 이어지는 기술(art)
//   store  : dur 초 동안 준 피해의 keep 만큼 모았다가 rad 안에 터뜨린다(배율로 cap 까지)
//   twister: 앞으로 speed 로 흘러가며 every 초마다 때리고 pull 만큼 끌어들이는 회오리. n 개
//   bloom  : 나를 따라다니며 둘레를 때리고, 안에 있는 우리 편을 heal 만큼 돌본다
//   pin    : 꽂힌 자리에서 every 초마다 때리고 느리게 한다
//   link   : rad 안의 적 n 마리를 dur 초 동안 묶는다. 하나가 맞으면 나머지도 share 만큼 함께 아파한다
import { MB_LIST, MB_SWAP, MB_AWAKEN, MB_TRAITS } from './mudang.js';

export const AWAKEN_LV = 20;
export const SWAP = { cd: 5, early: 0.12, flow: 3, bonus: 0.2 };      // 바꾼 뒤 flow 초 동안 기술 피해가 bonus 만큼 는다. early 초가 지난 동작은 끊고 바꿀 수 있다
export const SECOND_BASIC = 5;

const at = (list, o) => list.map((t) => ({ t, ...o }));
const B = (o) => ({ mp: 0, cd: 0, aim: 'dir', ...o });
const S = (id, name, lv, o) => ({ id, name, lv, aim: 'dir', ...o });
const swapOf = (id, on, name, o, desc) => S(id, name, AWAKEN_LV, { swap: on, mp: 0, cd: SWAP.cd, cdk: 'swap', ...o, desc });

const LIST = [
  // ------------------------------------------------------------ 검객 · 월도
  S('sg_moon', '반달 베기', 20, {
    mp: 14, cd: 7, dur: 0.78, cancel: 0.58, anim: 'gMoon', range: 5.6,
    hits: [{ t: 0.3, shape: 'arc', range: 5.8, angle: 190, mult: 2.2, kb: 1.5 }, { t: 0.34, shape: 'proj', speed: 24, range: 15, rad: 1.5, pierce: true, mult: 1.3 }],
    fx: { kind: 'moon', color: '#a8ecff' },
    desc: '월도를 크게 돌려 앞을 휩쓴다. 칼끝에서 떠난 반달이 멀리까지 날아가며 벤다.',
  }),
  S('sg_whirl', '휘몰이', 20, {
    mp: 18, cd: 11, dur: 1.45, cancel: 1.22, anim: 'gWhirl', range: 5, move: { dist: 5, t0: 0.12, t1: 1.15 },
    hits: [...at([0.22, 0.44, 0.66, 0.88], { shape: 'circle', rad: 4.9, fwd: 0, mult: 0.75, kb: -1.5 }), { t: 1.12, shape: 'circle', rad: 5.6, fwd: 0, mult: 1.7, kb: 2.5 }],
    fx: { kind: 'spin', color: '#c8f4ff' },
    desc: '월도를 돌리며 나아간다. 둘레의 적을 끌어모으다가 마지막에 크게 쳐 낸다.',
  }),
  S('sg_split', '산 가르기', 22, {
    mp: 24, cd: 15, dur: 1.05, cancel: 0.84, anim: 'gSplit', range: 9, iframe: [0.1, 0.42],
    hits: [{ t: 0.5, shape: 'rect', len: 11, back: 0.5, wid: 3.2, mult: 3.2, stun: 1 }, { t: 0.88, shape: 'rect', len: 13, back: 0.5, wid: 4.6, mult: 1.6 }],
    fx: { kind: 'split', color: '#9fe0ff' },
    desc: '뛰어올라 땅을 내려친다. 앞으로 길게 갈라진 자리가 한 번 더 솟구친다.',
  }),
  S('sg_store', '벼르기', 26, {
    mp: 22, cd: 24, dur: 0.6, cancel: 0.42, anim: 'gStore', range: 6, hits: [], buff: { id: 'store', name: '벼르기', dur: 6, def: 0.25 },
    art: { k: 'store', dur: 6, keep: 0.32, cap: 9, rad: 6.8 },
    fx: { kind: 'store', color: '#ffd27a' },
    desc: '6초 동안 방어력이 25% 오르고, 그사이 때린 힘의 32%를 월도에 모았다가 둘레에 한꺼번에 터뜨린다.',
  }),
  S('sg_ult', '하늘 가르기', 20, {
    ult: true, mp: 0, rage: 100, cd: 6, dur: 1.75, cancel: 1.45, anim: 'gUlt', range: 9, iframe: [0, 1.4],
    hits: [...at([0.45, 0.82], { shape: 'arc', range: 8.2, angle: 210, mult: 3.7 }), { t: 1.28, shape: 'rect', len: 19, back: 1, wid: 7.5, mult: 7.2, kb: 4, stun: 1.2 }],
    fx: { kind: 'split', color: '#d8f6ff' },
    desc: '크게 두 번 휩쓴 뒤 하늘에 닿도록 치켜들어 땅끝까지 내리긋는다. 쓰는 동안 무적.',
  }),
  swapOf('sg_on', 1, '월도 휘돌리기', { dur: 0.52, cancel: 0.36, anim: 'gOn', range: 4.4, hits: [{ t: 0.22, shape: 'circle', rad: 4.5, fwd: 0, mult: 1.5, kb: 1.2 }], fx: { kind: 'spin', color: '#a8ecff' } }, '월도를 꺼내며 둘레를 휩쓴다.'),
  swapOf('sg_off', 0, '환도 뽑아 베기', { dur: 0.44, cancel: 0.3, anim: 'slashR', range: 5, move: { dist: 3.2, t0: 0.02, t1: 0.16 }, hits: [{ t: 0.18, shape: 'arc', range: 3.6, angle: 160, mult: 1.6 }], fx: { kind: 'slash', color: '#ffd9a0' } }, '환도를 뽑으며 파고들어 벤다.'),

  // ------------------------------------------------------------ 궁사 · 창
  S('ap_rush', '내달려 찌르기', 20, {
    mp: 12, cd: 6, dur: 0.55, cancel: 0.4, anim: 'pRush', range: 8, move: { dist: 8, t0: 0.04, t1: 0.26 },
    hits: [{ t: 0.27, shape: 'rect', len: 3.4, back: 8, wid: 2.4, mult: 2.2, kb: 1 }],
    fx: { kind: 'lance', color: '#b8ffb0' },
    desc: '창끝을 앞세워 내달린다. 지나는 길의 적을 모두 꿰뚫는다.',
  }),
  S('ap_vault', '창 짚고 넘기', 20, {
    mp: 16, cd: 9, dur: 0.82, cancel: 0.62, anim: 'pVault', range: 7, move: { dist: 6.5, t0: 0.08, t1: 0.5 }, iframe: [0, 0.52],
    hits: [{ t: 0.53, shape: 'circle', rad: 4.1, fwd: 0.6, mult: 2.2, stun: 1 }],
    fx: { kind: 'land', color: '#d0ffb8' },
    desc: '창을 짚고 적의 머리 위로 넘어가 내리찍는다. 뜬 동안은 무적이고, 맞은 적은 1초 기절한다.',
  }),
  S('ap_flurry', '소나기 찌르기', 22, {
    mp: 22, cd: 12, dur: 1.15, cancel: 0.96, anim: 'pFlurry', range: 4.6,
    hits: [...at([0.12, 0.23, 0.34, 0.45, 0.56, 0.67, 0.78], { shape: 'rect', len: 4.9, back: 0.3, wid: 2.4, mult: 0.55 }), { t: 0.95, shape: 'rect', len: 5.6, back: 0.3, wid: 2.8, mult: 1.7, kb: 2 }],
    fx: { kind: 'lance', color: '#e2ffc8' },
    desc: '눈앞을 창끝으로 가득 메운다. 여덟 번 찌르고 마지막에 밀쳐 낸다.',
  }),
  S('ap_throw', '창 던지기', 26, {
    mp: 24, cd: 17, dur: 0.72, cancel: 0.54, anim: 'pThrow', range: 14, aim: 'ground', aimMax: 15, aimDefault: 9,
    hits: [{ t: 0.52, shape: 'circle', rad: 3.7, mult: 2.7, stun: 1 }], art: { k: 'pin', rad: 5, arm: 0.35, dur: 5, every: 0.5, mult: 0.3, slow: 0.45 },
    fx: { kind: 'spearfall', color: '#c8ff9a' },
    desc: '창을 던져 꽂는다. 꽂힌 자리는 5초 동안 울리며 둘레의 적을 때리고 발을 묶는다.',
  }),
  S('ap_ult', '용오름', 20, {
    ult: true, mp: 0, rage: 100, cd: 6, dur: 1.6, cancel: 1.32, anim: 'pUlt', range: 7, move: { dist: 5, t0: 0.1, t1: 0.4 }, iframe: [0, 1.3],
    hits: [...at([0.3, 0.45, 0.6, 0.75, 0.9], { shape: 'circle', rad: 5.4, fwd: 1.5, mult: 1.35, kb: -1 }), { t: 1.2, shape: 'circle', rad: 7.4, fwd: 1.5, mult: 6.4, stun: 1, kb: 2 }],
    fx: { kind: 'dragon', color: '#a8ffd0' },
    desc: '창끝에서 물기둥이 용처럼 솟아 적을 감아올리고, 함께 내리꽂힌다. 쓰는 동안 무적.',
  }),
  swapOf('ap_on', 1, '창 내지르기', { dur: 0.46, cancel: 0.32, anim: 'pRush', range: 6, move: { dist: 4, t0: 0.02, t1: 0.16 }, hits: [{ t: 0.18, shape: 'rect', len: 3.4, back: 4, wid: 2.2, mult: 1.5, kb: 0.8 }], fx: { kind: 'lance', color: '#c9ff7a' } }, '창을 꺼내며 파고들어 찌른다.'),
  swapOf('ap_off', 0, '뛰어 물러 쏘기', { dur: 0.52, cancel: 0.36, anim: 'backShot', range: 12, move: { dist: -4.6, t0: 0, t1: 0.22 }, iframe: [0, 0.22], hits: [{ t: 0.3, shape: 'proj', speed: 44, range: 20, rad: 0.55, n: 3, spread: 16, mult: 0.75 }], fx: { kind: 'arrow', color: '#c9ff7a' } }, '활로 바꿔 들며 뒤로 뛰어 화살 세 발을 쏜다.'),

  // ------------------------------------------------------------ 도사 · 쌍부채
  S('mf_gust', '큰바람', 20, {
    mp: 16, cd: 8, dur: 0.6, cancel: 0.44, anim: 'fPush', range: 8,
    hits: [{ t: 0.24, shape: 'arc', range: 9, angle: 100, mult: 2.1, kb: 5, slow: { pct: 0.4, dur: 3 } }],
    fx: { kind: 'gust', color: '#c8fff0' },
    desc: '두 부채를 한꺼번에 내저어 앞의 적을 멀리 밀어내고 3초 동안 느리게 한다.',
  }),
  S('mf_twister', '돌개바람', 20, {
    mp: 18, cd: 10, dur: 0.62, cancel: 0.46, anim: 'fUp', range: 11, hits: [],
    art: { k: 'twister', rad: 2.8, arm: 0.1, dur: 3, speed: 5, every: 0.3, mult: 0.42, pull: 1, n: 1 },
    fx: { kind: 'twister', color: '#a8ffe0' },
    desc: '돌개바람을 일으켜 앞으로 보낸다. 바람은 적을 휘감아 끌고 가며 거듭 때린다.',
  }),
  S('mf_crane', '학춤', 22, {
    mp: 20, cd: 15, dur: 1.1, cancel: 0.9, anim: 'fCrane', range: 5, move: { dist: 4.5, t0: 0.1, t1: 0.85 }, iframe: [0, 0.4],
    hits: at([0.25, 0.52, 0.8], { shape: 'circle', rad: 4.5, fwd: 0, mult: 0.95 }), buff: { id: 'crane', name: '학춤', dur: 9, atk: 0.15, party: 9 },
    fx: { kind: 'feather', color: '#ffffff' },
    desc: '두루미처럼 돌며 둘레를 친다. 나와 가까운 파티원의 공격력이 9초 동안 15% 오른다.',
  }),
  S('mf_petal', '꽃보라', 26, {
    mp: 28, cd: 21, dur: 0.6, cancel: 0.44, anim: 'fUp', range: 5, hits: [],
    art: { k: 'bloom', rad: 5.2, arm: 0.2, dur: 6, every: 0.5, mult: 0.36, heal: 0.012 },
    fx: { kind: 'petal', color: '#ffb0cc' },
    desc: '꽃잎을 몸에 두른다. 6초 동안 나를 따라다니며 둘레의 적을 베고, 안에 있는 우리 편의 체력을 채워 준다.',
  }),
  S('mf_ult', '봉황 날갯짓', 20, {
    ult: true, mp: 0, rage: 100, cd: 6, dur: 1.45, cancel: 1.12, anim: 'fUlt', range: 13, iframe: [0, 1.1],
    hits: [...at([0.5, 0.78], { shape: 'rect', len: 20, back: 1, wid: 8, mult: 3.6 }), { t: 1.12, shape: 'rect', len: 21, back: 1, wid: 9.5, mult: 6.8, kb: 3, stun: 1.4 }],
    fx: { kind: 'phoenix', color: '#ffb46a' },
    desc: '부채 끝에서 봉황이 날아올라 앞을 세 차례 쓸고 지나간다. 쓰는 동안 무적.',
  }),
  swapOf('mf_on', 1, '부채 펼치기', { dur: 0.46, cancel: 0.32, anim: 'fOn', range: 4.6, hits: [{ t: 0.17, shape: 'circle', rad: 4.7, fwd: 0, mult: 1.4, kb: 2.5 }], fx: { kind: 'gust', color: '#c8fff0' } }, '두 부채를 활짝 펼치며 둘레의 적을 밀어낸다.'),
  swapOf('mf_off', 0, '지팡이 내리짚기', { dur: 0.52, cancel: 0.36, anim: 'castUp', range: 4.4, hits: [{ t: 0.24, shape: 'circle', rad: 4.4, fwd: 0, mult: 1.4, stun: 0.5 }], fx: { kind: 'shock', color: '#bfeaff' } }, '지팡이로 땅을 내리짚어 둘레의 적을 잠깐 기절시킨다.'),

  // ------------------------------------------------------------ 자객 · 사슬낫
  S('ac_hook', '사슬 당기기', 20, {
    mp: 12, cd: 7, dur: 0.62, cancel: 0.46, anim: 'cThrow', range: 10.5,
    hits: [{ t: 0.26, shape: 'rect', len: 11.5, back: 0, wid: 2, mult: 1.7, kb: -8, stun: 0.8 }],
    fx: { kind: 'hook', color: '#d9b8ff' },
    desc: '사슬을 던져 멀리 있는 적을 코앞까지 끌어온다. 끌려온 적은 잠깐 기절한다.',
  }),
  S('ac_whirl', '사슬 돌리기', 20, {
    mp: 18, cd: 10, dur: 1.2, cancel: 1.0, anim: 'cWhirl', range: 5.6,
    hits: [...at([0.18, 0.36, 0.54, 0.72], { shape: 'circle', rad: 6.2, fwd: 0, mult: 0.62 }), { t: 0.95, shape: 'circle', rad: 6.6, fwd: 0, mult: 1.3, kb: 2 }],
    fx: { kind: 'chainspin', color: '#e0c8ff' },
    desc: '긴 사슬을 머리 위로 돌려 넓은 둘레를 다섯 번 벤다.',
  }),
  S('ac_leap', '사슬 건너뛰기', 22, {
    mp: 14, cd: 8, dur: 0.5, cancel: 0.36, anim: 'cLeap', range: 12, aim: 'seek', aimMax: 15, front: 1, iframe: [0, 0.36],
    hits: [{ t: 0.22, shape: 'circle', rad: 3.5, fwd: 0, mult: 2.3 }], art: { k: 'seek' },
    fx: { kind: 'chainleap', color: '#c8a0ff' },
    desc: '적에게 사슬을 걸고 단숨에 날아들어 둘레를 벤다. 나는 동안은 무적.',
  }),
  S('ac_bind', '저승 사슬', 26, {
    mp: 26, cd: 20, dur: 0.66, cancel: 0.48, anim: 'cBind', range: 7,
    hits: [{ t: 0.3, shape: 'circle', rad: 8, fwd: 0, mult: 1.0, stun: 0.6 }], art: { k: 'link', rad: 8, n: 6, dur: 7, share: 0.35 },
    fx: { kind: 'bind', color: '#b080ff' },
    desc: '둘레의 적 여섯까지 사슬로 엮는다. 7초 동안 하나를 때리면 나머지도 그 피해의 35%를 함께 입는다.',
  }),
  S('ac_ult', '그믐 사슬춤', 20, {
    ult: true, mp: 0, rage: 100, cd: 6, dur: 1.6, cancel: 1.34, anim: 'cUlt', range: 7, iframe: [0, 1.32],
    hits: [...at([0.2, 0.38, 0.56, 0.74, 0.92], { shape: 'circle', rad: 7.8, fwd: 0, mult: 1.5, kb: -1.8 }), { t: 1.22, shape: 'circle', rad: 8.8, fwd: 0, mult: 5.6, kb: 3, crit: 0.4 }],
    fx: { kind: 'chainspin', color: '#ff9ae0' },
    desc: '달 없는 밤처럼 사슬이 온 둘레를 뒤덮는다. 적을 끌어모아 한꺼번에 벤다. 쓰는 동안 무적.',
  }),
  swapOf('ac_on', 1, '사슬 풀어 감기', { dur: 0.48, cancel: 0.34, anim: 'cOn', range: 5, hits: [{ t: 0.2, shape: 'circle', rad: 5.4, fwd: 0, mult: 1.4, kb: -1.8 }], fx: { kind: 'chainspin', color: '#d9b8ff' } }, '사슬을 풀어 둘레의 적을 앞으로 감아 들인다.'),
  swapOf('ac_off', 0, '비수로 꿰뚫기', { dur: 0.4, cancel: 0.28, anim: 'dashStab', range: 6, move: { dist: 4.5, t0: 0, t1: 0.15 }, iframe: [0, 0.18], hits: [{ t: 0.17, shape: 'rect', len: 2.2, back: 4.5, wid: 2.4, mult: 1.6 }], fx: { kind: 'slash', color: '#c9a0ff' } }, '비수로 바꿔 쥐며 적을 꿰뚫고 지나간다.'),
  ...MB_LIST.map(([, s]) => s),
  ...MB_SWAP.map((s) => swapOf(...s)),
];
export const AWAKEN_SKILLS = Object.fromEntries(LIST.map((s) => [s.id, s]));

// 둘째 무기를 든 모습. classes.js 의 kitOf 가 직업 정의에 덮어쓴다
export const AWAKEN = {
  swordsman: {
    weapon: 'glaive', wname: '월도', first: '환도', range: 4, ult: 'sg_ult', swap: ['sg_off', 'sg_on'], skills: ['sg_moon', 'sg_whirl', 'sg_split', 'sg_store'],
    say: '긴 자루 끝의 초승달 같은 날. 느리지만 한 번에 넓게 휩쓴다.',
    basic: [
      B({ dur: 0.56, cancel: 0.41, anim: 'gSweepR', hits: [{ t: 0.24, shape: 'arc', range: 4.4, angle: 160, mult: 1.45 }] }),
      B({ dur: 0.56, cancel: 0.41, anim: 'gSweepL', hits: [{ t: 0.24, shape: 'arc', range: 4.4, angle: 160, mult: 1.5 }] }),
      B({ dur: 0.84, cancel: 0.66, anim: 'gChop', move: { dist: 1, t0: 0.08, t1: 0.3 }, hits: [{ t: 0.36, shape: 'arc', range: 5, angle: 130, mult: 2.6, kb: 1.8 }] }),
    ],
  },
  archer: {
    weapon: 'spear', wname: '창', first: '각궁', range: 3.6, ult: 'ap_ult', swap: ['ap_off', 'ap_on'], skills: ['ap_rush', 'ap_vault', 'ap_flurry', 'ap_throw'],
    say: '활이 닿기 전에 파고든 적을 맞는 무기. 찌르고 뛰어넘으며 쉬지 않고 움직인다.',
    basic: [
      B({ dur: 0.36, cancel: 0.27, anim: 'pThrustR', hits: [{ t: 0.14, shape: 'rect', len: 4.2, back: 0.3, wid: 1.6, mult: 0.9 }] }),
      B({ dur: 0.36, cancel: 0.27, anim: 'pThrustL', hits: [{ t: 0.14, shape: 'rect', len: 4.2, back: 0.3, wid: 1.6, mult: 0.9 }] }),
      B({ dur: 0.48, cancel: 0.36, anim: 'pDouble', hits: at([0.12, 0.27], { shape: 'rect', len: 4.4, back: 0.3, wid: 1.8, mult: 0.62 }) }),
      B({ dur: 0.62, cancel: 0.47, anim: 'pSweep', move: { dist: 0.6, t0: 0.05, t1: 0.2 }, hits: [{ t: 0.26, shape: 'arc', range: 4.4, angle: 180, mult: 1.65, kb: 1.5 }] }),
    ],
  },
  mage: {
    weapon: 'fan', wname: '쌍부채', first: '지팡이', range: 7, ult: 'mf_ult', swap: ['mf_off', 'mf_on'], skills: ['mf_gust', 'mf_twister', 'mf_crane', 'mf_petal'],
    say: '바람을 부르는 두 자루의 부채. 적을 몰고 흩으며 우리 편을 돌본다.',
    basic: [
      B({ dur: 0.42, cancel: 0.31, anim: 'fSweepR', hits: [{ t: 0.17, shape: 'proj', speed: 27, range: 9.5, rad: 1.0, pierce: true, mult: 0.85 }] }),
      B({ dur: 0.42, cancel: 0.31, anim: 'fSweepL', hits: [{ t: 0.17, shape: 'proj', speed: 27, range: 9.5, rad: 1.0, pierce: true, mult: 0.85 }] }),
      B({ dur: 0.68, cancel: 0.51, anim: 'fSpin', hits: [{ t: 0.2, shape: 'circle', rad: 4.2, fwd: 0, mult: 0.8, kb: 1.5 }, { t: 0.32, shape: 'proj', speed: 27, range: 9.5, rad: 0.9, pierce: true, n: 3, spread: 44, mult: 0.7 }] }),
    ],
  },
  assassin: {
    weapon: 'chain', wname: '사슬낫', first: '쌍비수', range: 4.4, ult: 'ac_ult', swap: ['ac_off', 'ac_on'], skills: ['ac_hook', 'ac_whirl', 'ac_leap', 'ac_bind'],
    say: '낫과 추를 긴 사슬로 이은 무기. 끌어오고, 묶고, 멀리서 벤다.',
    basic: [
      B({ dur: 0.4, cancel: 0.3, anim: 'cLashR', hits: [{ t: 0.17, shape: 'arc', range: 5.2, angle: 95, mult: 0.95 }] }),
      B({ dur: 0.4, cancel: 0.3, anim: 'cLashL', hits: [{ t: 0.17, shape: 'arc', range: 5.2, angle: 95, mult: 0.95 }] }),
      B({ dur: 0.46, cancel: 0.34, anim: 'cTurn', hits: [{ t: 0.2, shape: 'circle', rad: 4.4, fwd: 0, mult: 1.0 }] }),
      B({ dur: 0.62, cancel: 0.47, anim: 'cReap', hits: [{ t: 0.26, shape: 'arc', range: 5.8, angle: 120, mult: 1.6, kb: -2.5 }] }),
    ],
  },
  mudang: MB_AWAKEN,
};

// ---------------------------------------------------------------- 비결(growth.js 의 TRAITS 에 더해진다)
export const art = (o) => (a) => ({ art: { ...a.art, ...(typeof o === 'function' ? o(a.art) : o) } });      // 이어지는 기술의 값을 바꾼다
export const each = (a, fn) => a.hits.map((h, i) => ({ ...h, ...fn(h, i) }));

export const AWAKEN_TRAITS = {
  sg_moon: [
    { name: '보름 베기', desc: '한 바퀴를 온전히 돌아 둘레를 모두 벤다.', mod: (a) => ({ hits: [{ t: 0.3, shape: 'circle', rad: 5.8, fwd: 0, mult: a.hits[0].mult * 1.1, kb: 1.5 }, a.hits[1]] }) },
    { name: '세 갈래 반달', desc: '반달이 세 갈래로 날아간다.', mod: (a) => ({ hits: [a.hits[0], { ...a.hits[1], n: 3, spread: 46, mult: 1.1 }] }) },
  ],
  sg_whirl: [
    { name: '큰 휘몰이', desc: '두 번 더 돌고 더 멀리 나아간다.', mod: (a) => ({ dur: 1.85, cancel: 1.6, move: { ...a.move, dist: 7.5, t1: 1.5 }, hits: [...[0.22, 0.44, 0.66, 0.88, 1.1, 1.3].map((t) => ({ ...a.hits[0], t })), { ...a.hits[4], t: 1.52 }] }) },
    { name: '피를 마시는 날', desc: '준 피해의 9%를 체력으로 되찾는다.', mod: (a) => ({ hits: each(a, () => ({ leech: 0.09 })) }) },
  ],
  sg_split: [
    { name: '뒤집히는 땅', desc: '두 번째 솟구침이 훨씬 세지고 1.5초 기절시킨다.', mod: (a) => ({ hits: [a.hits[0], { ...a.hits[1], mult: 2.9, stun: 1.5 }] }) },
    { name: '잇단 산울림', desc: '재사용 대기가 40% 준다.', mod: (a) => ({ cd: a.cd * 0.6 }) },
  ],
  sg_store: [
    { name: '깊은 앙심', desc: '때린 힘의 절반을 모으고, 더 많이 담아 둘 수 있다.', mod: art({ keep: 0.5, cap: 13 }) },
    { name: '무거운 벼름', desc: '방어력이 55% 오르고, 터뜨릴 때 체력을 15% 되찾는다.', mod: (a) => ({ buff: { ...a.buff, def: 0.55 }, ...art({ heal: 0.15 })(a) }) },
  ],
  ap_rush: [
    { name: '산을 넘는 창', desc: '11m를 달리고, 달리는 동안 무적이 된다.', mod: (a) => ({ move: { ...a.move, dist: 11, t1: 0.3 }, iframe: [0, 0.32], hits: each(a, () => ({ t: 0.31, back: 11 })) }) },
    { name: '잇단 돌격', desc: '재사용 대기가 절반으로 준다.', mod: (a) => ({ cd: a.cd * 0.5 }) },
  ],
  ap_vault: [
    { name: '하늘을 딛고', desc: '내리찍는 범위가 넓어지고 0.8초 더 오래 기절시킨다.', mod: (a) => ({ hits: each(a, (h) => ({ rad: 5.8, stun: h.stun + 0.8 })) }) },
    { name: '물수제비', desc: '재사용 대기가 45% 준다.', mod: (a) => ({ cd: a.cd * 0.55 }) },
  ],
  ap_flurry: [
    { name: '그치지 않는 소나기', desc: '네 번 더 찌른다.', mod: (a) => ({ dur: 1.5, cancel: 1.3, hits: [...Array.from({ length: 11 }, (_, i) => ({ ...a.hits[0], t: 0.12 + i * 0.11 })), { ...a.hits[7], t: 1.32 }] }) },
    { name: '급소 꿰기', desc: '치명타 확률이 30% 오르고 준 피해의 6%를 체력으로 되찾는다.', mod: (a) => ({ hits: each(a, () => ({ crit: 0.3, leech: 0.06 })) }) },
  ],
  ap_throw: [
    { name: '오래 우는 창', desc: '꽂힌 창이 9초 동안 운다.', mod: art({ dur: 9 }) },
    { name: '벼락 창', desc: '꽂히는 순간의 피해가 60% 늘고 더 넓게 터진다.', mod: (a) => ({ hits: each(a, (h) => ({ mult: h.mult * 1.6, rad: 5 })) }) },
  ],
  mf_gust: [
    { name: '칼바람', desc: '피해가 45% 늘고 치명타 확률이 25% 오른다.', mod: (a) => ({ hits: each(a, (h) => ({ mult: h.mult * 1.45, crit: 0.25 })) }) },
    { name: '사방의 바람', desc: '앞만이 아니라 둘레의 모든 적을 밀어낸다.', mod: (a) => ({ hits: each(a, () => ({ shape: 'circle', rad: 7.5, fwd: 0 })) }) },
  ],
  mf_twister: [
    { name: '큰 돌개바람', desc: '바람이 훨씬 크고 세게 끌어당긴다.', mod: art({ rad: 4.2, pull: 1.6 }) },
    { name: '쌍둥이 바람', desc: '돌개바람 두 개가 갈라져 나간다.', mod: art({ n: 2 }) },
  ],
  mf_crane: [
    { name: '떼 지은 두루미', desc: '공격력이 30% 오른다.', mod: (a) => ({ buff: { ...a.buff, atk: 0.3 } }) },
    { name: '맑은 날갯짓', desc: '나와 가까운 파티원의 체력을 14% 채워 준다.', mod: () => ({ heal: 0.14, healParty: 9 }) },
  ],
  mf_petal: [
    { name: '진달래 보라', desc: '우리 편을 두 배로 돌본다.', mod: art((a) => ({ heal: a.heal * 2 })) },
    { name: '가시 꽃잎', desc: '꽃잎의 피해가 60% 는다.', mod: art((a) => ({ mult: a.mult * 1.6 })) },
  ],
  ac_hook: [
    { name: '넓은 갈고리', desc: '앞의 적을 넓게 한꺼번에 끌어온다.', mod: (a) => ({ hits: each(a, () => ({ wid: 6 })) }) },
    { name: '독 바른 추', desc: '피해가 50% 늘고 4초 동안 크게 느려지게 한다.', mod: (a) => ({ hits: each(a, (h) => ({ mult: h.mult * 1.5, slow: { pct: 0.5, dur: 4 } })) }) },
  ],
  ac_whirl: [
    { name: '넓은 고리', desc: '사슬이 더 멀리 닿고 두 번 더 돈다.', mod: (a) => ({ dur: 1.5, cancel: 1.3, hits: [...[0.18, 0.36, 0.54, 0.72, 0.9, 1.08].map((t) => ({ ...a.hits[0], t, rad: 7.6 })), { ...a.hits[4], t: 1.28, rad: 8 }] }) },
    { name: '피의 고리', desc: '준 피해의 9%를 체력으로 되찾는다.', mod: (a) => ({ hits: each(a, () => ({ leech: 0.09 })) }) },
  ],
  ac_leap: [
    { name: '사냥감 잇기', desc: '이 기술로 쓰러뜨리면 바로 다시 쓸 수 있다.', mod: (a) => ({ hits: each(a, () => ({ reset: true })) }) },
    { name: '떨어지는 별', desc: '더 넓게 베고 1.2초 기절시킨다.', mod: (a) => ({ hits: each(a, () => ({ rad: 5.2, stun: 1.2 })) }) },
  ],
  ac_bind: [
    { name: '깊이 박힌 사슬', desc: '나머지 적이 피해의 60%를 함께 입는다.', mod: art({ share: 0.6 }) },
    { name: '얼어붙는 사슬', desc: '묶는 순간 2.2초 동안 기절시킨다.', mod: (a) => ({ hits: each(a, () => ({ stun: 2.2 })) }) },
  ],
  ...MB_TRAITS,
};

// ---------------------------------------------------------------- 나의 그림자
// 각성 임무의 마지막: 내 모습을 한 그림자가 둘째 무기를 들고 나온다. 몬스터 정의는 monsters.js 의 'shade_*'
// hp: 내 공격력의 몇 배만큼 체력을 가지나, hit: 배율 1 짜리 한 방에 깎이는 내 체력의 비율
export const SHADOW = { ready: 3.5, sec: 240, npc: 'shaman_beomgol', hp: 240, hit: 0.085, ease: { mage: 0.78 } };
export const shadeOf = (classId) => 'shade_' + classId;

// 저장되는 값: { on: 둘째 무기를 얻었나, best: 그림자를 이긴 가장 빠른 시간(초) }
export function cleanAwk(d) { return { on: d?.on ? 1 : 0, best: Math.max(0, Math.min(9999, Math.round((d?.best || 0) * 10) / 10 || 0)) }; }
