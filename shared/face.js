// 캐릭터 생김새: 성별·얼굴·머리·몸을 고르는 거리와 그것을 담는 짧은 글(생김새 부호).
//   부호는 항목마다 고른 번호(36진수 한 글자)를 차례대로 이은 것이다. 겉모습 글(looks.js) 끝에 붙어 함께 전해진다.
//   opts: 하나를 고르는 항목.   ends: 가운데(0)에서 양쪽으로 STEPS 칸씩 미는 막대(값은 -STEPS ~ STEPS, 부호에는 0 +1 -1 +2 -2 … 차례로 담는다)
//   빈 글이면 직업의 본디 생김새. 색과 모양의 실제 값은 클라이언트의 models/custom.js 가 가진다.
// 항목을 늘릴 때는 맨 뒤에 더한다. 옛 부호에 없는 항목은 0번으로 본다.
const EYE_COLORS = ['호박', '숲', '하늘', '보랏빛', '밤색', '먹색', '바다', '붉은', '옥빛', '분홍', '금빛', '잿빛'];
const DYES = ['없음', '흰눈', '벚꽃', '다홍', '주황', '금빛', '연두', '옥빛', '하늘', '보라', '먹빛'];
export const STEPS = 4;
export const FACE_PARTS = [
  { id: 'sex', name: '성별', group: 'body', opts: ['남자', '여자'] },
  { id: 'tall', name: '키', group: 'body', opts: ['아주 작게', '작게', '조금 작게', '보통', '조금 크게', '크게', '아주 크게'] },
  { id: 'shape', name: '체형', group: 'body', opts: ['가냘픈', '늘씬한', '탄탄한', '듬직한', '통통한'] },
  { id: 'skin', name: '피부색', group: 'body', opts: ['맑은 살구', '따뜻한 살구', '뽀얀', '햇볕에 그을린', '발그레한', '창백한', '구릿빛', '짙은 구릿빛', '밤빛', '짙은 밤빛'] },
  { id: 'head', name: '얼굴형', group: 'face', opts: ['갸름한', '둥근', '각진', '뾰족한', '앳된', '길쭉한'] },
  { id: 'brow', name: '눈썹', group: 'face', opts: ['단정한', '날렵한', '짙은', '가는', '처진', '치켜든'] },
  { id: 'mouth', name: '입매', group: 'face', opts: ['담담한', '미소', '다문', '도톰한', '작은'] },
  { id: 'mark', name: '점과 흉터', group: 'face', opts: ['없음', '눈물점', '뺨 흉터', '눈가 흉터', '주근깨', '붉은 눈화장', '이마 꽃무늬', '뺨 줄무늬', '큰 흉터'] },
  { id: 'beard', name: '수염', group: 'face', opts: ['없음', '콧수염', '턱수염', '수염 자국'] },
  { id: 'eye', name: '눈 모양', group: 'eye', opts: ['인상대로', '크고 맑은', '날카로운', '순한', '나른한', '고양이', '웃는', '또렷한'] },
  { id: 'eyeC', name: '눈 색', group: 'eye', opts: EYE_COLORS },
  { id: 'hair', name: '머리 모양', group: 'hair', opts: ['뻗친 머리', '높이 묶은 머리', '긴 머리', '짧은 머리', '단발', '땋은 머리', '쪽 찐 머리', '상투', '양 갈래', '반묶음', '층진 머리', '굽이치는 긴 머리'] },
  { id: 'bang', name: '앞머리', group: 'hair', opts: ['쓸어내린', '성긴', '가르마', '넘긴', '휘어 넘긴', '가지런한'] },
  { id: 'hairC', name: '머리 색', group: 'hair', opts: ['먹빛', '갈빛', '남빛', '보랏빛 먹', '검은', '짙은 밤색', '붉은 갈색', '단풍', '금갈색', '은빛', '흰눈', '쪽빛', '옥빛', '자줏빛', '분홍', '벚꽃 먹'] },
  { id: 'imp', name: '인상', group: 'face', opts: ['갸름한', '맑은', '강한'] },
  { id: 'kin', name: '핏줄', group: 'kin', opts: ['사람', '범', '여우', '도깨비', '용'] },
  { id: 'ink', name: '문신', group: 'kin', opts: ['없음', '범 줄무늬', '여우 눈매', '도깨비불', '용 비늘', '흩날리는 꽃'] },
  { id: 'eye2', name: '왼쪽 눈 색', group: 'eye', opts: ['같은 색', ...EYE_COLORS] },
  { id: 'tip', name: '머리끝 물들이기', group: 'hair', opts: DYES },
  { id: 'streak', name: '색 가닥', group: 'hair', opts: DYES },
  { id: 'eyeS', name: '눈 크기', group: 'eye', ends: ['작게', '크게'] },
  { id: 'eyeT', name: '눈꼬리', group: 'eye', ends: ['처지게', '올라가게'] },
  { id: 'eyeG', name: '눈 사이', group: 'eye', ends: ['가깝게', '멀게'] },
  { id: 'eyeY', name: '눈 높이', group: 'eye', ends: ['낮게', '높게'] },
  { id: 'jaw', name: '턱 너비', group: 'face', ends: ['좁게', '넓게'] },
  { id: 'chin', name: '턱 길이', group: 'face', ends: ['짧게', '길게'] },
  { id: 'cheek', name: '볼', group: 'face', ends: ['홀쭉하게', '통통하게'] },
  { id: 'nose', name: '코', group: 'face', ends: ['낮게', '오뚝하게'] },
  { id: 'lipW', name: '입 크기', group: 'face', ends: ['작게', '크게'] },
  { id: 'sho', name: '어깨', group: 'body', ends: ['좁게', '넓게'] },
  { id: 'wai', name: '허리', group: 'body', ends: ['잘록하게', '굵게'] },
  { id: 'mus', name: '근육', group: 'body', ends: ['적게', '많게'] },
  { id: 'fat', name: '살집', group: 'body', ends: ['마르게', '넉넉하게'] },
  { id: 'lim', name: '팔다리 굵기', group: 'body', ends: ['가늘게', '굵게'] },
];
export const FACE_GROUPS = [['kin', '핏줄'], ['face', '얼굴'], ['eye', '눈'], ['hair', '머리'], ['body', '몸']];
const SLIDE = STEPS * 2 + 1, pack = (v) => (v > 0 ? v * 2 - 1 : -v * 2), unpack = (n) => (n % 2 ? (n + 1) / 2 : -n / 2 || 0);
const IDX = Object.fromEntries(FACE_PARTS.map((p, i) => [p.id, i]));

// 직업의 본디 생김새
const CLASS_FACE = {
  swordsman: { sex: 0, eye: 0, eyeC: 0, hair: 0, bang: 0, hairC: 0 },
  archer: { sex: 1, eye: 0, eyeC: 1, hair: 1, bang: 1, hairC: 1 },
  mage: { sex: 0, shape: 0, eye: 0, eyeC: 2, hair: 2, bang: 2, hairC: 2 },
  assassin: { sex: 1, eye: 0, eyeC: 3, brow: 1, hair: 1, bang: 1, hairC: 3 },
  mudang: { sex: 1, eye: 0, eyeC: 0, hair: 4, bang: 0, hairC: 0 },
};
// 이 사람이 아직 고르지 않았을 때 보여 줄 첫 값. skin: 이름에서 정해지는 본디 피부색(0~3)
export function defaultFace(classId, skin = 0) {
  return Object.fromEntries(FACE_PARTS.map((p) => [p.id, p.id === 'tall' ? 3 : p.id === 'shape' ? 1 : p.id === 'skin' ? skin & 3 : 0]).map(([k, v]) => [k, CLASS_FACE[classId]?.[k] ?? v]));
}
export const encodeFace = (f) => FACE_PARTS.map((p) => { const v = f[p.id] | 0; return (p.ends ? pack(v) : v).toString(36); }).join('');

// 부호 → { sex, tall, … }. 빈 글이거나 틀린 글이면 null
export function parseFace(code) {
  if (typeof code !== 'string' || !code || code.length > FACE_PARTS.length || !/^[0-9a-z]+$/.test(code)) return null;
  const out = {};
  for (const p of FACE_PARTS) {
    const c = code[IDX[p.id]], v = c === undefined ? 0 : parseInt(c, 36);
    if (v >= (p.ends ? SLIDE : p.opts.length)) return null;
    out[p.id] = p.ends ? unpack(v) : v;
  }
  return out;
}
// 믿을 수 있는 부호로 다듬는다(틀린 것은 빈 글)
export const cleanFace = (code) => { const f = parseFace(code); return f ? encodeFace(f) : ''; };

// 핏줄을 고르면 그 핏줄의 얼굴 무늬도 함께 얹는다. 다른 문신을 따로 골라 두었으면 그대로 둔다
export const withKin = (f, kin) => ({ ...f, kin, ink: f.ink === 0 || f.ink === f.kin ? kin : f.ink });

// 한 번에 고르는 모습. 성별과 키는 그대로 두고 나머지를 바꾼다
const LOOK0 = Object.fromEntries(FACE_PARTS.map((p) => [p.id, p.id === 'shape' ? 1 : 0]));
export const PRESETS = [
  { name: '범의 핏줄', f: { kin: 1, ink: 1, eyeC: 10, hair: 10, bang: 0, streak: 4 } },
  { name: '흰여우', f: { imp: 1, kin: 2, ink: 2, skin: 2, eyeC: 7, hair: 2, bang: 1, hairC: 10, tip: 2 } },
  { name: '푸른 도깨비', f: { imp: 2, shape: 2, kin: 3, ink: 3, eyeC: 7, eye2: 3, hair: 3, bang: 4, hairC: 4, streak: 8 } },
  { name: '청룡', f: { kin: 4, ink: 4, eyeC: 10, hair: 11, bang: 2, hairC: 12, tip: 7 } },
  { name: '떠돌이', f: { imp: 2, shape: 2, skin: 6, mark: 8, beard: 3, eyeC: 4, hair: 1, bang: 4, hairC: 5 } },
  { name: '벚꽃', f: { imp: 1, ink: 5, skin: 2, eyeC: 9, hair: 4, bang: 1, hairC: 15, tip: 2 } },
  { name: '은빛 선비', f: { beard: 1, eyeC: 6, hair: 3, bang: 3, hairC: 9 } },
  { name: '단풍', f: { imp: 2, skin: 7, eyeC: 8, hair: 8, bang: 5, hairC: 7 } },
  { name: '반달', f: { eyeC: 4, hair: 9, bang: 2, hairC: 4 } },
  { name: '짝눈', f: { imp: 1, eyeC: 10, eye2: 2, hair: 10, bang: 0, hairC: 11, streak: 1 } },
];
export const usePreset = (cur, i) => { const f = { ...LOOK0, ...PRESETS[i].f, sex: cur.sex, tall: cur.tall }; if (f.sex) f.beard = 0; return f; };

// 아무렇게나: 성별은 그대로 두고, 눈에 띄는 것(핏줄·문신·물들이기·짝눈·수염·흉터)은 드물게, 막대는 가운데 가까이
export function randomFace(cur, rnd = Math.random) {
  const f = {}, rare = { kin: 0.3, ink: 0.15, eye2: 0.12, tip: 0.3, streak: 0.2, mark: 0.35 };
  for (const p of FACE_PARTS) {
    if (p.ends) f[p.id] = Math.round((rnd() + rnd() + rnd() - 1.5) * 2 * STEPS / 3) || 0;
    else f[p.id] = rare[p.id] && rnd() > rare[p.id] ? 0 : Math.floor(rnd() * p.opts.length);
  }
  f.sex = cur?.sex ?? f.sex;
  if (f.kin && !f.ink) f.ink = f.kin;
  if (f.sex === 1 || rnd() < 0.75) f.beard = 0;
  if (f.sex === 0 && f.hair === 6) f.hair = 7;
  if (f.sex === 1 && f.hair === 7) f.hair = 6;
  return f;
}
