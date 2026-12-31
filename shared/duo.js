// 합동기: 동료나 길들인 요괴가 재주를 부리면 '합' 할 틈이 잠깐 열리고, 그 틈에 내 기술을 이으면 둘만의 큰 기술이 터진다.
//   짝마다 하나씩: 동료 다섯 × 직업 다섯, 그리고 요괴의 여섯 기운. 저장 자료 p.duo = { 합동기 id: 터뜨린 횟수 }
//   때: 재주가 닿는 순간(beat 초)에 맞추면 '한마음'이 되어 더 세다. 자동사냥은 때를 맞추지 못하고 조금 약하다
//   fx 큰 기술의 꼴: line 앞으로 가르기 | rain 쏟아지기 | cross 엇갈려 베기 | mill 휘돌리기 | seal 붙들기 | dance 춤 | bloom 피어나기
export const DUO = { sec: 3, beat: 0.95, slip: 0.3, cd: 24, retry: 5, perfect: 1.4, auto: 0.7, bond: 3, first: 300, lv: 5 };
const D = (fx, name, line, o) => ({ fx, name, line, ...o });
const C = { sol: '#a8e07a', bawu: '#ffb45c', yeoul: '#7fd4f0', geumeum: '#b9a0ff', ari: '#ff8fae' };
const MATE_DUOS = {
  sol: {
    swordsman: D('line', '바람 가르기', '솔이의 화살이 낸 바람길을 따라 칼이 끝까지 달린다.'),
    archer: D('rain', '쌍둥이 별', '두 활이 한 박자로 하늘을 쏜다. 내려올 때는 별이 된다.'),
    mage: D('rain', '불화살 비', '부적을 매단 화살이 떨어지는 자리마다 불꽃이 핀다.', { c: '#ff8a4a' }),
    assassin: D('cross', '그림자 화살', '화살의 그림자를 밟고 적의 등 뒤로 돌아간다.'),
    mudang: D('rain', '살풀이 화살', '방울 소리를 단 화살이 맺힌 살을 풀어 버린다.', { weak: 0.1 }),
  },
  bawu: {
    swordsman: D('mill', '맷돌', '바우와 등을 맞대고 돈다. 사이에 낀 것은 다 갈린다.'),
    archer: D('line', '장대 화살', '바우가 시위를 잡고 버티면, 장대만 한 화살도 날아간다.'),
    mage: D('seal', '벼락 맞은 바위', '바우가 땅을 내리치고, 갈라진 틈으로 벼락이 든다.', { c: '#8ab4ff' }),
    assassin: D('mill', '도는 산', '바우가 휘두르는 방패에 올라타 둘레를 한 바퀴 벤다.'),
    mudang: D('dance', '작두 타기', '바우가 든 칼날 위에서 맨발로 춤을 춘다.'),
  },
  yeoul: {
    swordsman: D('line', '물 벤 자리', '칼로 물을 벤다. 벤 자리는 아물고, 벤 것은 아물지 않는다.', { heal: 0.08 }),
    archer: D('bloom', '등불 화살', '하늘에 쏜 등불이 머리 위에서 연꽃처럼 벌어진다.', { heal: 0.08 }),
    mage: D('seal', '마주 붙인 부적', '두 장의 부적이 마주 붙으면 그 사이의 것은 움직이지 못한다.'),
    assassin: D('cross', '물안개 걸음', '물안개가 걷히면 이미 지나간 뒤다.', { heal: 0.06 }),
    mudang: D('bloom', '넋건지기', '물에 비친 등불 사이로 하얀 연꽃이 핀다.', { heal: 0.14 }),
  },
  geumeum: {
    swordsman: D('cross', '앞뒤 없는 칼', '앞을 막으면 뒤가 베이고, 뒤를 막으면 앞이 베인다.'),
    archer: D('cross', '밤눈', '그믐의 칼금을 따라 소리 없는 화살이 엇갈려 지나간다.'),
    mage: D('line', '그믐 벼락', '달 없는 밤의 벼락은 하늘이 아니라 땅을 타고 온다.', { c: '#8ab4ff' }),
    assassin: D('dance', '두 그림자', '그림자 둘이 겹쳤다가 흩어진다. 세어 보면 열둘이다.'),
    mudang: D('seal', '이름 부르기', '그믐이 이름을 훔쳐 오면, 방울이 그 이름을 부른다.', { weak: 0.12 }),
  },
  ari: {
    swordsman: D('dance', '칼춤', '아리의 장단에 칼이 춤춘다. 장단이 빨라질수록 칼도 빨라진다.'),
    archer: D('rain', '신궁 내림', '굿판 위로 옛 명궁의 활이 내린다.'),
    mage: D('bloom', '불굿', '부적에서 난 불이 굿판을 따라 꽃처럼 번진다.', { c: '#ff8a4a' }),
    assassin: D('line', '넋 베기', '방울이 멎는 순간, 형체 없는 것까지 벤다.'),
    mudang: D('bloom', '쌍굿', '두 사람의 방울이 한 장단이 되면 하늘이 듣는다.', { heal: 0.08 }),
  },
};
const PET_DUOS = {
  fire: D('bloom', '도깨비불 놀이', '작은 불씨가 손끝의 기운을 물고 와 한꺼번에 피어난다.', { c: '#ff8a4a' }),
  bolt: D('seal', '마른하늘 벼락', '요괴가 땅을 구르면, 구름 한 점 없는 하늘에서 벼락이 온다.', { c: '#8ab4ff' }),
  moon: D('cross', '달그림자 밟기', '요괴의 그림자를 밟고 건너편으로 넘어간다.', { c: '#ffe9a0' }),
  wave: D('line', '큰물 지나기', '작은 발밑에서 시작한 물이 끝까지 밀고 간다.', { c: '#4fc6d8' }),
  whirl: D('mill', '회오리 타기', '빙글빙글 도는 요괴를 따라 바람이 둘레를 쓸어 모은다.', { c: '#8ee0a0' }),
  star: D('rain', '별 쏟아지는 밤', '요괴가 하늘을 보고 울면 별이 대답한다.', { c: '#c9a6ff' }),
};
export const DUOS = {};
for (const [m, set] of Object.entries(MATE_DUOS)) for (const [cls, d] of Object.entries(set)) DUOS[`${m}_${cls}`] = { id: `${m}_${cls}`, mate: m, cls, c: C[m], ...d };
for (const [pat, d] of Object.entries(PET_DUOS)) DUOS['pet_' + pat] = { id: 'pet_' + pat, pat, ...d };
export const DUO_IDS = Object.keys(DUOS);
export const duoOf = (mate, cls) => DUOS[`${mate}_${cls}`] || null, petDuo = (pat) => DUOS['pet_' + pat] || null;
// 지금 직업으로 볼 수 있는 것
export const duosFor = (cls) => DUO_IDS.filter((id) => !DUOS[id].cls || DUOS[id].cls === cls);
// 큰 기술의 셈. mult 는 한 번 맞을 때마다, at 은 터진 뒤 초
export const DUO_FX = {
  line: { name: '가르기', len: 14, wid: 4.4, hits: [[0.3, 5.6]], kb: 2 },
  rain: { name: '쏟아지기', rad: 4.8, hits: [0.35, 0.55, 0.75, 0.95, 1.15, 1.35, 1.55, 1.75].map((t) => [t, 0.74]) },
  cross: { name: '엇갈려 베기', rad: 3.6, hits: [[0.28, 2.4], [0.62, 3.1]], main: 1.2 },
  mill: { name: '휘돌리기', rad: 6, pull: 2.4, hits: [[0.3, 0.9], [0.55, 0.9], [0.8, 0.9], [1.05, 0.9], [1.4, 2.1]] },
  seal: { name: '붙들기', rad: 5.4, hits: [[0.45, 4.8]], stun: 1.8, weak: 0.08 },
  dance: { name: '춤', rad: 4.4, self: 1, hits: [0.2, 0.42, 0.62, 0.8, 0.96, 1.1, 1.22].map((t, i) => [t, i === 6 ? 1.6 : 0.72]) },
  bloom: { name: '피어나기', rad: 6.2, self: 1, hits: [[0.5, 3.2], [1.1, 1.8]] },
};
export const cleanDuo = (raw) => { const o = {}; if (raw && typeof raw === 'object') for (const id of DUO_IDS) { const n = Math.trunc(Number(raw[id])) || 0; if (n > 0) o[id] = Math.min(1e6, n); } return o; };
