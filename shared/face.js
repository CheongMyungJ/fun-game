// 캐릭터 생김새: 성별·얼굴·머리·몸을 고르는 거리와 그것을 담는 짧은 글(생김새 부호).
//   부호는 항목마다 고른 번호(36진수 한 글자)를 차례대로 이은 것이다. 겉모습 글(looks.js) 끝에 붙어 함께 전해진다.
//   빈 글이면 직업의 본디 생김새. 색과 모양의 실제 값은 클라이언트의 models/custom.js 가 가진다.
// 항목을 늘릴 때는 맨 뒤에 더한다. 옛 부호에 없는 항목은 0번으로 본다.
export const FACE_PARTS = [
  { id: 'sex', name: '성별', group: 'body', opts: ['남자', '여자'] },
  { id: 'tall', name: '키', group: 'body', opts: ['아주 작게', '작게', '조금 작게', '보통', '조금 크게', '크게', '아주 크게'] },
  { id: 'shape', name: '체형', group: 'body', opts: ['가냘픈', '보통', '탄탄한', '듬직한', '통통한'] },
  { id: 'skin', name: '피부색', group: 'body', opts: ['맑은 살구', '따뜻한 살구', '뽀얀', '햇볕에 그을린', '발그레한', '창백한', '구릿빛', '짙은 구릿빛', '밤빛', '짙은 밤빛'] },
  { id: 'head', name: '얼굴형', group: 'face', opts: ['갸름한', '둥근', '각진', '뾰족한', '앳된', '길쭉한'] },
  { id: 'brow', name: '눈썹', group: 'face', opts: ['단정한', '날렵한', '짙은', '가는', '처진', '치켜든'] },
  { id: 'mouth', name: '입매', group: 'face', opts: ['담담한', '미소', '다문', '도톰한', '작은'] },
  { id: 'mark', name: '덧그림', group: 'face', opts: ['없음', '눈물점', '뺨 흉터', '눈가 흉터', '주근깨', '붉은 눈화장', '이마 꽃무늬', '뺨 줄무늬'] },
  { id: 'beard', name: '수염', group: 'face', opts: ['없음', '콧수염', '턱수염', '짧은 수염'] },
  { id: 'eye', name: '눈 모양', group: 'eye', opts: ['시원한', '크고 맑은', '날카로운', '순한', '나른한', '고양이', '웃는', '또렷한'] },
  { id: 'eyeC', name: '눈 색', group: 'eye', opts: ['호박', '숲', '하늘', '보랏빛', '밤색', '먹색', '바다', '붉은', '옥빛', '분홍', '금빛', '잿빛'] },
  { id: 'hair', name: '머리 모양', group: 'hair', opts: ['뻗친 머리', '높이 묶은 머리', '긴 머리', '짧은 머리', '단발', '땋은 머리', '쪽 찐 머리', '상투'] },
  { id: 'bang', name: '앞머리', group: 'hair', opts: ['쓸어내린', '고른', '가르마', '넘긴'] },
  { id: 'hairC', name: '머리 색', group: 'hair', opts: ['먹빛', '갈빛', '남빛', '보랏빛 먹', '검은', '짙은 밤색', '붉은 갈색', '단풍', '금갈색', '은빛', '흰눈', '쪽빛', '옥빛', '자줏빛', '분홍', '벚꽃 먹'] },
];
export const FACE_GROUPS = [['face', '얼굴'], ['eye', '눈'], ['hair', '머리'], ['body', '몸']];
const IDX = Object.fromEntries(FACE_PARTS.map((p, i) => [p.id, i]));

// 직업의 본디 생김새
const CLASS_FACE = {
  swordsman: { sex: 0, eye: 0, eyeC: 0, hair: 0, bang: 0, hairC: 0 },
  archer: { sex: 1, eye: 1, eyeC: 1, hair: 1, bang: 1, hairC: 1 },
  mage: { sex: 0, shape: 0, eye: 0, eyeC: 2, hair: 2, bang: 2, hairC: 2 },
  assassin: { sex: 1, eye: 2, eyeC: 3, brow: 1, hair: 1, bang: 1, hairC: 3 },
};
// 이 사람이 아직 고르지 않았을 때 보여 줄 첫 값. skin: 이름에서 정해지는 본디 피부색(0~3)
export function defaultFace(classId, skin = 0) {
  return Object.fromEntries(FACE_PARTS.map((p) => [p.id, p.id === 'tall' ? 3 : p.id === 'shape' ? 1 : p.id === 'skin' ? skin & 3 : 0]).map(([k, v]) => [k, CLASS_FACE[classId]?.[k] ?? v]));
}
export const encodeFace = (f) => FACE_PARTS.map((p) => (f[p.id] | 0).toString(36)).join('');

// 부호 → { sex, tall, … }. 빈 글이거나 틀린 글이면 null
export function parseFace(code) {
  if (typeof code !== 'string' || !code || code.length > FACE_PARTS.length || !/^[0-9a-z]+$/.test(code)) return null;
  const out = {};
  for (const p of FACE_PARTS) {
    const c = code[IDX[p.id]], v = c === undefined ? 0 : parseInt(c, 36);
    if (v >= p.opts.length) return null;
    out[p.id] = v;
  }
  return out;
}
// 믿을 수 있는 부호로 다듬는다(틀린 것은 빈 글)
export const cleanFace = (code) => { const f = parseFace(code); return f ? encodeFace(f) : ''; };

// 아무렇게나: 성별은 그대로 두고, 수염과 덧그림은 드물게
export function randomFace(cur, rnd = Math.random) {
  const f = {};
  for (const p of FACE_PARTS) f[p.id] = Math.floor(rnd() * p.opts.length);
  f.sex = cur?.sex ?? f.sex;
  if (f.sex === 1 || rnd() < 0.75) f.beard = 0;
  if (rnd() < 0.6) f.mark = 0;
  if (f.sex === 0 && f.hair === 6) f.hair = 7;
  if (f.sex === 1 && f.hair === 7) f.hair = 6;
  return f;
}
