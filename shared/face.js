// 캐릭터 생김새: 성별·얼굴·머리·몸을 고르는 거리와 그것을 담는 짧은 글(생김새 부호).
//   부호는 항목마다 고른 값(36진수 한 글자, 색은 세 글자, 자리는 두 글자)을 차례대로 이은 것이다. 겉모습 글(looks.js) 끝에 붙어 함께 전해진다.
//   opts: 하나를 고르는 항목.
//   ends: 가운데(0)에서 양쪽으로 미는 막대. 값은 -STEPS ~ STEPS, fine 이면 -FINE ~ FINE (부호에는 0 +1 -1 +2 -2 … 차례로 담는다)
//   col: 마음대로 고르는 색. 값은 '색상·진하기·밝기' 세 글자이고 빈 글이면 고르지 않은 것(본디 색)
//   pos: 얼굴 위의 자리(-POS ~ POS),  turn: 한 바퀴를 서른여섯으로 나눈 각도
//   빈 글이면 직업의 본디 생김새. 색과 모양의 실제 값은 클라이언트의 models/custom.js 가 가진다.
// 항목을 늘릴 때는 맨 뒤에 더한다. 옛 부호에 없는 항목은 0번으로 본다.
const EYE_COLORS = ['호박', '숲', '하늘', '보랏빛', '밤색', '먹색', '바다', '붉은', '옥빛', '분홍', '금빛', '잿빛'];
const DYES = ['없음', '흰눈', '벚꽃', '다홍', '주황', '금빛', '연두', '옥빛', '하늘', '보라', '먹빛'];
// 얼굴에 찍는 무늬. 그림은 models/decal.js 가 같은 차례로 가진다
export const DECALS = ['없음', '점', '긴 흉터', '꽃잎', '매화', '연꽃', '댓잎', '나비', '초승달', '별', '해', '구름', '물결', '번개', '불꽃', '도깨비불', '눈물', '범 발자국', '깃털', '넝쿨', '거미줄', '세 줄', '마름모', '고리', '눈송이', '물방울무늬', '비늘', '하트'];
export const STEPS = 4, FINE = 17, POS = 500;
const BASIC = [
  { id: 'sex', name: '성별', group: 'body', opts: ['남자', '여자'] },
  { id: 'tall', name: '키', group: 'body', opts: ['아주 작게', '작게', '조금 작게', '보통', '조금 크게', '크게', '아주 크게'] },
  { id: 'shape', name: '체형', group: 'body', opts: ['가냘픈', '늘씬한', '탄탄한', '듬직한', '통통한'] },
  { id: 'skin', name: '피부색', group: 'body', opts: ['맑은 살구', '따뜻한 살구', '뽀얀', '햇볕에 그을린', '발그레한', '창백한', '구릿빛', '짙은 구릿빛', '밤빛', '짙은 밤빛'] },
  { id: 'head', name: '얼굴형', group: 'face', opts: ['갸름한', '둥근', '각진', '뾰족한', '앳된', '길쭉한'] },
  { id: 'brow', name: '눈썹', group: 'face', opts: ['단정한', '날렵한', '짙은', '가는', '처진', '치켜든', '일자', '짧은', '끊긴', '길고 가는'] },
  { id: 'mouth', name: '입매', group: 'face', opts: ['담담한', '미소', '다문', '도톰한', '작은', '앵두', '시원한', '뾰로통한'] },
  { id: 'mark', name: '점과 흉터', group: 'face', opts: ['없음', '눈물점', '뺨 흉터', '눈가 흉터', '주근깨', '붉은 눈화장', '이마 꽃무늬', '뺨 줄무늬', '큰 흉터'] },
  { id: 'beard', name: '수염', group: 'face', opts: ['없음', '콧수염', '턱수염', '수염 자국', '짧게 다듬은 수염', '팔자수염', '턱 끝 수염', '입가를 두른 수염', '구레나룻', '턱선을 두른 수염', '덥수룩한 수염', '긴 턱수염', '아랫입술 밑 수염', '가는 콧수염', '선비 수염', '끝을 만 콧수염'] },
  { id: 'eye', name: '눈 모양', group: 'eye', opts: ['인상대로', '크고 맑은', '날카로운', '순한', '나른한', '고양이', '웃는', '또렷한', '여우', '반달', '강아지', '가늘고 긴'] },
  { id: 'eyeC', name: '눈 색', group: 'eye', opts: EYE_COLORS },
  { id: 'hair', name: '머리 모양', group: 'hair', opts: ['뻗친 머리', '높이 묶은 머리', '긴 머리', '짧은 머리', '단발', '땋은 머리', '쪽 찐 머리', '상투', '양 갈래', '반묶음', '층진 머리', '굽이치는 긴 머리', '낮게 묶은 머리', '옆으로 늘어뜨린 머리', '쌍땋은 머리', '양쪽 말아 올린 머리', '앞으로 내린 긴 머리', '더벅머리', '얹은머리',
    '투블록', '바싹 깎은 머리', '스포츠머리', '밤송이머리', '닭볏머리', '가일 머리', '뽀글머리', '단정한 짧은 머리', '바가지머리', '굽슬 파마', '잎사귀 머리', '바람머리', '반쪽 민 머리', '뒤만 긴 머리', '짧은 꽁지머리',
    '반상투', '뒤로 넘긴 머리', '귀를 덮는 머리', '짧은 커트', '칼단발', '앞이 긴 단발', '물결 단발', '안으로 말린 어깨 머리', '밖으로 뻗친 어깨 머리', '층을 낸 긴 머리', '앞옆을 자른 긴 머리', '탐스럽게 만 긴 머리',
    '꼬불꼬불 긴 머리', '한쪽으로 넘긴 긴 머리', '귀 뒤로 넘긴 긴 머리', '위로 틀어 올린 머리', '느슨하게 틀어 올린 머리', '반묶음 꽁지', '댕기 반묶음', '벼머리', '옆으로 땋아 내린 머리', '높이 묶어 땋은 머리',
    '마디마디 묶은 머리', '낮은 양 갈래', '짧은 양 갈래', '낮은 양쪽 쪽', '크게 얹은머리', '가닥가닥 땋은 머리'] },
  { id: 'bang', name: '앞머리', group: 'hair', opts: ['쓸어내린', '성긴', '가르마', '넘긴', '휘어 넘긴', '가지런한', '한쪽 눈을 덮는', '짧게 자른', '가운데 한 가닥', '말끔히 넘긴',
    '옆으로 길게 넘긴', '이마 위 일자', '둥글게 자른', '곱슬곱슬한', '물결 가르마', '세워 가른', '뾰족뾰족 갈라진', '옆 가닥만 내린', '비스듬히 자른', '두 눈을 덮는'] },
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
// ---- 세밀하게 빚기. 위의 아홉 칸 막대가 있던 항목은 앞에 x 를 붙인 촘촘한 막대가 이어받는다(amount)
const fine = (group, list) => Object.entries(list).map(([id, [name, lo, hi]]) => ({ id, name, group, ends: [lo, hi], fine: 1 }));
const FINER = [
  ...fine('face', {
    xjaw: ['턱 너비', '좁게', '넓게'], jwY: ['턱 모서리', '낮게', '높게'], xchin: ['턱 길이', '짧게', '길게'], cnW: ['턱 끝', '뾰족하게', '넓적하게'], cnZ: ['턱 내밀기', '들어가게', '나오게'],
    xcheek: ['볼 너비', '홀쭉하게', '통통하게'], chZ: ['볼살', '꺼지게', '도톰하게'], ckW: ['광대 너비', '좁게', '넓게'], ckY: ['광대 높이', '낮게', '높게'], ckZ: ['광대 도드라짐', '밋밋하게', '도드라지게'],
    fhW: ['이마 너비', '좁게', '넓게'], fhZ: ['이마 볼록함', '납작하게', '볼록하게'], hdS: ['머리 크기', '작게', '크게'],
    xnose: ['코 높이', '낮게', '오뚝하게'], nsY: ['코 길이', '짧게', '길게'], nsW: ['콧방울', '좁게', '넓게'], nsT: ['코끝', '뾰족하게', '둥글게'], nsU: ['코끝 들림', '내려오게', '들리게'], nbZ: ['콧대', '낮게', '높게'], nbW: ['콧대 너비', '가늘게', '굵게'], nbH: ['콧등', '오목하게', '볼록하게'],
    xlipW: ['입 너비', '작게', '크게'], mtY: ['입 높이', '낮게', '높게'], lpU: ['윗입술', '얇게', '도톰하게'], lpL: ['아랫입술', '얇게', '도톰하게'], lpC: ['입꼬리', '내려가게', '올라가게'], lpB: ['입술 산', '완만하게', '또렷하게'], lpZ: ['입 내밀기', '들어가게', '나오게'],
    bwY: ['눈썹 높이', '낮게', '높게'], bwG: ['눈썹 사이', '가깝게', '멀게'], bwL: ['눈썹 길이', '짧게', '길게'], bwT: ['눈썹 굵기', '가늘게', '굵게'], bwA: ['눈썹 기울기', '처지게', '치켜들게'], bwC: ['눈썹 휨', '곧게', '둥글게'], bwD: ['눈썹 진하기', '옅게', '짙게'],
    erS: ['귀 크기', '작게', '크게'], erP: ['귀 끝', '둥글게', '뾰족하게'], erO: ['귀 벌어짐', '붙게', '벌어지게'],
  }),
  ...fine('eye', {
    xeyeS: ['눈 크기', '작게', '크게'], eyW: ['눈 너비', '좁게', '길게'], eyH: ['눈 뜬 정도', '가늘게', '동그랗게'], xeyeT: ['눈꼬리', '처지게', '올라가게'], xeyeG: ['눈 사이', '가깝게', '멀게'], xeyeY: ['눈 자리', '낮게', '높게'],
    eyI: ['눈 앞머리', '둥글게', '뾰족하게'], eyP: ['눈 봉우리', '안쪽으로', '바깥쪽으로'], eyL: ['아래 눈시울', '곧게', '둥글게'], eyZ: ['눈두덩', '도톰하게', '깊게'], crH: ['쌍꺼풀 너비', '좁게', '넓게'], crA: ['쌍꺼풀 진하기', '없게', '또렷하게'], bgA: ['애교살', '없게', '도톰하게'],
    irS: ['눈동자 크기', '작게', '크게'], puS: ['동공 크기', '작게', '크게'], irY: ['눈동자 높이', '낮게', '높게'], lsL: ['속눈썹 길이', '짧게', '길게'], lsD: ['아래 속눈썹', '없게', '길게'], laT: ['눈매 굵기', '가늘게', '굵게'],
  }),
  ...fine('hair', { hrL: ['뒷머리 길이', '짧게', '길게'], hrS: ['옆머리 길이', '짧게', '길게'], hrB: ['앞머리 길이', '짧게', '길게'], hrV: ['머리숱', '차분하게', '풍성하게'], hrW: ['굽이', '곧게', '굽이치게'], hrH: ['이마선', '낮게', '높게'], hrG: ['윤기', '은은하게', '반짝이게'] }),
  ...fine('body', {
    xsho: ['어깨 너비', '좁게', '넓게'], shY: ['어깨선', '처지게', '솟게'], cst: ['가슴통', '얇게', '두껍게'], xwai: ['허리', '잘록하게', '굵게'], hpW: ['골반', '좁게', '넓게'], xmus: ['근육', '적게', '많게'], xfat: ['살집', '마르게', '넉넉하게'],
    amT: ['팔 굵기', '가늘게', '굵게'], amL: ['팔 길이', '짧게', '길게'], hnS: ['손 크기', '작게', '크게'], thT: ['허벅지', '가늘게', '굵게'], cfT: ['종아리', '가늘게', '굵게'], lgL: ['다리 길이', '짧게', '길게'], ftS: ['발 크기', '작게', '크게'], nkT: ['목 굵기', '가늘게', '굵게'], nkL: ['목 길이', '짧게', '길게'],
  }),
  // ---- 화장
  { id: 'mkS', name: '눈화장', group: 'make', opts: ['본디대로', '없음', '은은하게', '넓게 번지게', '눈꼬리에만', '눈 밑까지', '짙게 두르기', '반짝이'] }, ...fine('make', { mkSa: ['눈화장 세기', '옅게', '짙게'] }), { id: 'cSh', name: '눈화장 색', group: 'make', col: 1 },
  { id: 'mkL', name: '눈매 그리기', group: 'make', opts: ['본디대로', '길게 빼기', '위로 치켜 빼기', '아래로 처지게', '두 갈래', '아래까지 두르기'] }, { id: 'cLn', name: '눈매 색', group: 'make', col: 1 },
  { id: 'mkB', name: '볼 화장', group: 'make', opts: ['본디대로', '없음', '앞볼에 동그랗게', '광대 따라 비스듬히', '콧등까지', '눈 밑에', '연지'] }, ...fine('make', { mkBa: ['볼 세기', '옅게', '짙게'] }), { id: 'cBl', name: '볼 색', group: 'make', col: 1 },
  { id: 'mkP', name: '입술 화장', group: 'make', opts: ['본디대로', '없음', '가득 바르기', '안쪽만 물들이기', '가운데만', '윤기 있게', '테두리 그리기'] }, ...fine('make', { mkPa: ['입술 세기', '옅게', '짙게'] }), { id: 'cLp', name: '입술 색', group: 'make', col: 1 },
  // ---- 눈동자와 마음대로 고르는 색
  { id: 'irM', name: '눈동자 무늬', group: 'eye', opts: ['본디대로', '둥근', '세로로 긴', '고리', '꽃', '별', '해무리', '물결', '두 빛깔', '흰 눈동자'] }, { id: 'hlM', name: '눈빛', group: 'eye', opts: ['본디대로', '초승달', '별', '점 셋', '꽃잎', '큰 빛', '없음'] },
  ...[['cSk', '피부 색', 'body'], ['cHr', '머리 색', 'hair'], ['cTp', '머리끝 색', 'hair'], ['cSt', '가닥 색', 'hair'], ['cBw', '눈썹 색', 'face'], ['cE1', '눈 색', 'eye'], ['cE2', '왼쪽 눈 색', 'eye'], ['cIk', '문신 색', 'kin']].map(([id, name, group]) => ({ id, name, group, col: 1 })),
  // ---- 얼굴에 찍는 무늬: 네 개까지 마음대로 놓는다
  ...[0, 1, 2, 3].flatMap((i) => [{ id: `d${i}k`, name: '무늬', group: 'deco', opts: DECALS }, { id: `d${i}x`, name: '좌우 자리', group: 'deco', pos: 1 }, { id: `d${i}y`, name: '위아래 자리', group: 'deco', pos: 1 },
    ...fine('deco', { [`d${i}s`]: ['크기', '작게', '크게'], [`d${i}a`]: ['진하기', '옅게', '짙게'] }), { id: `d${i}r`, name: '기울기', group: 'deco', turn: 1 }, { id: `d${i}m`, name: '양쪽에', group: 'deco', opts: ['한쪽만', '양쪽 모두'] }, { id: `d${i}c`, name: '무늬 색', group: 'deco', col: 1 }]),
];
// ---- 닮게 빚기: 더 잘게 빚는 막대. 위의 막대와 함께 쓰인다(models/tooncustom.js 가 얼굴의 모양과 그림으로 옮긴다)
const REAL = [
  { id: 'real', name: '얼굴 결', group: 'face', opts: ['그림 같은', '실제 같은'] },
  ...fine('face', {
    rAg: ['나이', '앳되게', '들어 보이게'], rSx: ['뼈대', '여리게', '굵게'], rWs: ['서역 사람 느낌', '옅게', '짙게'], rSo: ['남방 사람 느낌', '옅게', '짙게'], rFt: ['얼굴 살', '마르게', '통통하게'],
    rHw: ['얼굴 너비', '좁게', '넓게'], rHh: ['얼굴 길이', '짧게', '길게'], rHd: ['머리 앞뒤', '납작하게', '깊게'], rFh: ['이마 높이', '낮게', '높게'], rTm: ['관자놀이', '꺼지게', '차오르게'], rBo: ['눈썹뼈', '밋밋하게', '도드라지게'],
    rJc: ['턱 모서리 각', '둥글게', '각지게'], rJl: ['옆 턱선', '갸름하게', '두툼하게'], rCt: ['턱 끝 모양', '네모지게', '세모지게'], rCl: ['턱 홈', '없게', '깊게'], rPg: ['아래턱', '들어가게', '나오게'], rNd: ['턱 밑 살', '없게', '두툼하게'],
    rKi: ['앞볼', '납작하게', '봉긋하게'], rLa: ['팔자 주름', '옅게', '깊게'],
    rNx: ['코 전체 너비', '좁게', '넓게'], rNr: ['미간 높이', '낮게', '높게'], rNc: ['콧대 휨', '오목하게', '볼록하게'], rN1: ['콧대 뿌리 너비', '가늘게', '굵게'], rNt: ['코끝 너비', '좁게', '넓게'], rNv: ['코끝 살', '작게', '크게'], rNf: ['콧볼 벌어짐', '오므리게', '벌어지게'], rNa: ['콧볼 높이', '낮게', '높게'], rNs: ['코 기둥', '짧게', '길게'], rNo: ['콧구멍', '작게', '크게'],
    rPh: ['인중 깊이', '밋밋하게', '또렷하게'], rPl: ['인중 길이', '짧게', '길게'], rUw: ['윗입술 너비', '좁게', '넓게'], rLw: ['아랫입술 너비', '좁게', '넓게'], rUc: ['윗입술 가운데', '얇게', '도톰하게'], rLc: ['아랫입술 가운데', '얇게', '도톰하게'], rUv: ['윗입술 볼륨', '납작하게', '봉긋하게'], rLv: ['아랫입술 볼륨', '납작하게', '봉긋하게'], rMc: ['입술 사이', '다물게', '벌리게'], rMd: ['입꼬리 파임', '없게', '깊게'],
    rEl: ['귓불', '작게', '크게'], rEy: ['귀 높이', '낮게', '높게'], rEr: ['귀 기울기', '앞으로', '뒤로'],
    yBr: ['눈썹 높이 다르게', '왼쪽을 높게', '오른쪽을 높게'], yEy: ['눈 높이 다르게', '왼쪽을 높게', '오른쪽을 높게'], yEs: ['눈 크기 다르게', '왼쪽을 크게', '오른쪽을 크게'], yNo: ['코 치우침', '왼쪽으로', '오른쪽으로'], yMo: ['입 치우침', '왼쪽으로', '오른쪽으로'], yJw: ['턱 치우침', '왼쪽으로', '오른쪽으로'], yCk: ['볼 다르게', '왼쪽을 통통하게', '오른쪽을 통통하게'],
    rTo: ['살결', '매끈하게', '거칠게'], rFl: ['혈색', '창백하게', '발그레하게'], rFk: ['주근깨', '없게', '많게'], rGl: ['얼굴 윤기', '보송하게', '촉촉하게'],
  }),
  ...fine('eye', {
    rE1: ['앞쪽 눈꺼풀', '낮게', '높게'], rE2: ['가운데 눈꺼풀', '낮게', '높게'], rE3: ['뒤쪽 눈꺼풀', '낮게', '높게'], rEa: ['앞꼬리 높이', '낮게', '높게'], rEb: ['뒤꼬리 높이', '낮게', '높게'], rEc: ['앞트임', '짧게', '길게'], rEd: ['뒤트임', '짧게', '길게'], rEm: ['몽고주름', '없게', '또렷하게'], rEf: ['눈두덩 처짐', '없게', '덮이게'], rEh: ['눈 밑', '꺼지게', '차오르게'], rEz: ['눈 깊이', '나오게', '들어가게'], rIw: ['흰자', '어둡게', '맑게'],
  }),
];
// 손끝으로 빚는 자리. 막대로 못 가는 마지막 한 끗은 이 점들을 끌어 맞춘다. [이름, x, y](얼굴 바탕의 자리, 데시미터), x 가 0 이면 가운데 한 점
export const TOUCH = [
  ['이마', 0, 0.78], ['미간', 0, 0.36], ['콧등', 0, 0.1], ['코끝', 0, -0.1], ['인중', 0, -0.3], ['윗입술', 0, -0.41], ['아랫입술', 0, -0.55], ['턱 끝', 0, -0.83],
  ['이마 옆', 0.45, 0.72], ['눈썹 앞', 0.16, 0.38], ['눈썹 산', 0.36, 0.44], ['눈썹 끝', 0.55, 0.36], ['콧볼', 0.15, -0.14], ['광대', 0.55, 0.0], ['앞볼', 0.32, -0.14], ['볼 옆', 0.6, -0.3], ['입꼬리', 0.21, -0.47], ['턱 모서리', 0.55, -0.55], ['턱선', 0.35, -0.75], ['윗입술 옆', 0.1, -0.41], ['아랫입술 옆', 0.11, -0.55],
];
const TOUCHED = TOUCH.flatMap(([name, x], i) => ['x', 'y', 'z'].filter((q) => x || q !== 'x').map((q) => ({ id: `t${i.toString(36)}${q}`, name: `${name} ${{ x: '좌우', y: '위아래', z: '앞뒤' }[q]}`, group: 'touch', ends: { x: ['안으로', '밖으로'], y: ['아래로', '위로'], z: ['들어가게', '나오게'] }[q], fine: 1 })));
// 뒤늦게 더한 막대
const LATE = fine('face', { bdD: ['수염 진하기', '옅게', '짙게'], bdL: ['수염 크기', '작게', '크게'] });
export const FACE_PARTS = [...BASIC, ...FINER, ...REAL, ...TOUCHED, ...LATE];
export const DECAL_MAX = 4;
// 머리 모양이 예순둘이라 화면에서는 갈래를 나누어 고른다
export const HAIR_KINDS = [['짧은 머리', [0, 3, 26, 19, 24, 35, 36, 37, 17, 28, 25, 29, 30, 27, 21, 20, 22, 23, 31]], ['단발·어깨', [4, 38, 39, 10, 40, 41, 42]], ['긴 머리', [2, 16, 11, 9, 48, 43, 44, 45, 46, 47, 13, 51, 52, 32]], ['묶은 머리', [1, 12, 6, 7, 34, 33, 49, 50, 56, 8, 57, 58, 59, 15, 18, 60]], ['땋은 머리', [5, 14, 53, 54, 55, 61]]];
export const FACE_GROUPS = [['kin', '핏줄'], ['face', '얼굴'], ['eye', '눈'], ['make', '화장'], ['deco', '무늬'], ['hair', '머리'], ['body', '몸']];
const pack = (v) => (v > 0 ? v * 2 - 1 : -v * 2), unpack = (n) => (n % 2 ? (n + 1) / 2 : -n / 2 || 0);
const reach = (p) => (p.pos ? POS : p.fine ? FINE : STEPS), wide = (p) => (p.col ? 3 : p.pos ? 2 : 1);
const AT = {}; let len = 0;                                  // 항목 → 부호에서의 자리
for (const p of FACE_PARTS) { AT[p.id] = len; len += wide(p); }
export const FACE_LEN = len + 1, FACE_LEN0 = BASIC.length;      // 부호의 가장 긴 길이, 세밀한 항목이 생기기 전의 길이

// 막대가 가리키는 정도(-1 ~ 1, 촘촘한 막대는 그보다 조금 더). 옛 아홉 칸 막대와 그것을 이어받은 촘촘한 막대를 더한 값
export const REACH = 1.25;
export const amount = (f, id) => (f[id] | 0) / (AT[id] < FACE_LEN0 ? STEPS : FINE) + (AT['x' + id] === undefined ? 0 : ((f['x' + id] | 0) / FINE) * REACH);
// 옛 막대로 만든 모습을 촘촘한 막대로 옮겨 적는다(모습은 그대로). 꾸미기 화면은 촘촘한 막대만 보여 준다
export function refine(f) {
  const out = { ...f }, put = (id, v) => { out[id] = Math.max(-FINE, Math.min(FINE, (out[id] | 0) + Math.round(v))) || 0; };
  for (const p of BASIC) if (p.ends && f[p.id]) { const v = (f[p.id] / STEPS) * FINE; if (p.id === 'lim') for (const q of ['amT', 'thT', 'cfT']) put(q, v); else put('x' + p.id, v / REACH); out[p.id] = 0; }
  return out;
}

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
  return Object.fromEntries(FACE_PARTS.map((p) => [p.id, p.id === 'tall' ? 3 : p.id === 'shape' ? 1 : p.id === 'skin' ? skin & 3 : p.col ? '' : 0]).map(([k, v]) => [k, CLASS_FACE[classId]?.[k] ?? v]));
}
const Z = (n, w) => n.toString(36).padStart(w, '0');
// 서른여섯 가지가 넘는 항목은 넘친 자리(서른여섯이 몇 번)를 부호 맨 끝에 한 글자씩 적는다. 옛 부호에는 없으니 0 으로 읽는다(항목을 더할 때는 이 자리가 밀리지 않게 이 뒤에 이어 적을 것)
const HIGH = FACE_PARTS.filter((p) => p.opts?.length > 36);
const write = (p, v) => (p.col ? v || '000' : Z(p.ends || p.pos ? pack(v | 0) : HIGH.includes(p) ? v % 36 : v | 0, wide(p)));
// 뒤쪽의 고르지 않은 항목은 적지 않는다. 세밀한 항목을 건드리지 않은 모습의 부호는 옛 부호와 같다
export function encodeFace(f) {
  const s = FACE_PARTS.map((p) => write(p, f[p.id])).join('') + HIGH.map((p) => Z(Math.floor((f[p.id] | 0) / 36), 1)).join('');
  return s.slice(0, Math.max(FACE_LEN0, s.search(/0*$/)));
}

// 부호 → { sex, tall, … }. 빈 글이거나 틀린 글이면 null
export function parseFace(code) {
  if (typeof code !== 'string' || !code || code.length > FACE_LEN || !/^[0-9a-z]+$/.test(code)) return null;
  const out = {};
  for (const p of FACE_PARTS) {
    const w = wide(p), c = code.slice(AT[p.id], AT[p.id] + w).padEnd(w, '0');
    if (p.col) { out[p.id] = c === '000' ? '' : c; continue; }
    const v = parseInt(c, 36) + (HIGH.includes(p) ? 36 * parseInt(code[len + HIGH.indexOf(p)] || '0', 36) : 0);
    if (!(v < (p.opts ? p.opts.length : p.turn ? 36 : reach(p) * 2 + 1))) return null;
    out[p.id] = p.opts || p.turn ? v : unpack(v);
  }
  return out;
}
// 믿을 수 있는 부호로 다듬는다(틀린 것은 빈 글)
export const cleanFace = (code) => { const f = parseFace(code); return f ? encodeFace(f) : ''; };

// 핏줄을 고르면 그 핏줄의 얼굴 무늬도 함께 얹는다. 다른 문신을 따로 골라 두었으면 그대로 둔다
export const withKin = (f, kin) => ({ ...f, kin, ink: f.ink === 0 || f.ink === f.kin ? kin : f.ink });

// 한 번에 고르는 모습. 성별과 키는 그대로 두고 나머지를 바꾼다
const LOOK0 = Object.fromEntries(FACE_PARTS.map((p) => [p.id, p.id === 'shape' ? 1 : p.col ? '' : 0]));
const deco = (i, k, x, y, o = {}) => Object.fromEntries(Object.entries({ k, x, y, ...o }).map(([q, v]) => [`d${i}${q}`, v]));
export const PRESETS = [
  { name: '범의 핏줄', f: { kin: 1, ink: 1, eyeC: 10, hair: 10, bang: 0, streak: 4, xeyeT: 5, bwT: 6, xjaw: 3, ckZ: 6, lsL: 4 } },
  { name: '흰여우', f: { imp: 1, kin: 2, ink: 2, skin: 2, eyeC: 7, eye: 8, hair: 2, bang: 1, hairC: 10, tip: 2, xchin: -4, cnW: -5, nsU: 5, mkP: 3, cLp: 'xuo' } },
  { name: '푸른 도깨비', f: { imp: 2, shape: 2, kin: 3, ink: 3, eyeC: 7, eye2: 3, hair: 17, bang: 4, hairC: 4, streak: 8, irM: 2, mouth: 1, brow: 8 } },
  { name: '청룡', f: { kin: 4, ink: 4, eyeC: 10, hair: 11, bang: 2, hairC: 12, tip: 7, irM: 6, nbZ: 6, xnose: 5, bwA: 5, ...deco(0, 26, 330, -230, { m: 1, s: 5, a: -4 }) } },
  { name: '떠돌이', f: { imp: 2, shape: 2, skin: 6, mark: 8, beard: 3, eyeC: 4, eye: 4, hair: 12, bang: 4, hairC: 5, bwT: 5, bwD: 8, xjaw: 6, ckZ: 9, chZ: -6 } },
  { name: '벚꽃', f: { imp: 1, ink: 5, skin: 2, eyeC: 9, eye: 10, hair: 14, bang: 1, hairC: 15, tip: 2, irM: 4, mkB: 5, xchin: -4, ...deco(0, 3, 230, -235, { s: -3 }) } },
  { name: '은빛 선비', f: { beard: 1, eyeC: 6, eye: 11, hair: 2, bang: 9, hairC: 9, brow: 9, nbZ: 6, xchin: 4, xjaw: -3, lpU: -4 } },
  { name: '단풍', f: { imp: 2, skin: 7, eyeC: 8, hair: 8, bang: 5, hairC: 7, tip: 5, mouth: 6, nsW: 4, lpL: 6, irM: 8 } },
  { name: '반달', f: { eyeC: 4, eye: 9, hair: 9, bang: 2, hairC: 4, bgA: 9, lpC: 6, bwC: 6, xcheek: 3, ...deco(0, 1, 205, -210, { s: -9 }) } },
  { name: '짝눈', f: { imp: 1, eyeC: 10, eye2: 2, hair: 10, bang: 6, hairC: 11, streak: 1, hlM: 2 } },
  { name: '연지 곤지', keep: 1, f: { imp: 1, skin: 2, eyeC: 5, eye: 6, hair: 18, bang: 9, hairC: 4, brow: 6, bwT: -4, mouth: 5, mkB: 6, mkP: 2, cLp: 'ysr', xcheek: 5, xchin: -3, ...deco(0, 1, 0, 95, { s: 9, c: 'ysr' }) } },
  { name: '밤나비', f: { eyeC: 3, eye: 8, hair: 13, bang: 4, hairC: 3, cTp: 'ryn', irM: 4, mkS: 6, mkSa: 4, cSh: 'rlh', mkL: 2, mkP: 6, cLp: 'wrl', cnW: -5, ckZ: 5, lsL: 7, ...deco(0, 7, 330, -195, { s: 5, c: 'rju', r: 34 }) } },
  { name: '서리꽃', f: { skin: 5, eye: 7, cE1: 'jgx', hair: 16, bang: 6, cHr: 'l4z', cBw: 'l7r', irM: 9, hlM: 2, mkS: 7, cSh: 'kaz', mkP: 3, cLp: 'xet', nbZ: 5, xjaw: -4, erP: 13, ...deco(0, 24, 225, -225, { s: -1, c: 'k7z' }) } },
  { name: '골목대장', f: { imp: 1, skin: 3, mark: 4, eye: 1, eyeC: 4, hair: 17, bang: 7, hairC: 6, mouth: 6, lpC: 9, brow: 2, nsY: -7, nsU: 6, nsT: 6, xcheek: 6, xchin: -5, erO: 9 } },
  { name: '꽃광대', f: { imp: 1, skin: 2, eyeC: 6, eye: 10, hair: 15, bang: 5, cHr: 'gqr', tip: 2, irM: 5, mkB: 2, mkP: 4, bwC: 7, ...deco(0, 9, 235, -215, { s: 2, m: 1, r: 2 }), ...deco(1, 9, 190, -285, { s: -8, m: 1 }) } },
  { name: '물의 아이', f: { skin: 5, eyeC: 6, eye: 9, hair: 11, bang: 2, cHr: 'jro', cTp: 'hgz', irM: 7, mkS: 5, cSh: 'hnt', erP: 10, lpB: 6, ...deco(0, 12, 255, -235, { s: 6, m: 1, c: 'hnt' }), ...deco(1, 16, 0, 75, { s: -2, c: 'hgz', r: 0 }) } },
  { name: '그믐', f: { imp: 2, skin: 5, eyeC: 7, eye: 2, hair: 2, bang: 6, hairC: 4, streak: 3, irM: 2, hlM: 6, mkS: 6, mkSa: 6, cSh: '0i8', mkL: 5, bwA: 6, ckZ: 9, chZ: -7, cnW: -3, ...deco(0, 14, 235, -240, { s: 3, c: 'ytk' }) } },
  { name: '늙은 범 사냥꾼', f: { imp: 2, shape: 3, skin: 6, beard: 2, eyeC: 11, eye: 4, hair: 7, bang: 9, hairC: 9, brow: 2, bwD: 9, bwT: 7, xjaw: 8, cnW: 5, nbH: 7, nsW: 6, nbW: 6, eyZ: 8, ckZ: 8, ...deco(0, 2, 170, -110, { s: 8, r: 4 }) } },
];
// 실제 같은 얼굴의 첫 틀: 닮은 짐승으로 부르는 얼굴상. 얼굴과 눈만 바꾸고 머리·화장·몸은 그대로 둔다. m: 남자일 때 더하는 것
export const FACE_TYPES = [
  { name: '강아지상', f: { imp: 1, eye: 10, xeyeS: 3, xeyeT: -6, crA: 3, rEc: 2, nsT: 5, nsY: -2, xchin: -3, chZ: 3, mouth: 1, brow: 4, bwA: 2, rKi: 3 }, m: { eye: 3, rJl: -2 } },
  { name: '고양이상', f: { imp: 0, eye: 5, xeyeT: 5, rEc: 5, rEd: 3, xeyeS: 2, cnW: -4, xjaw: -3, nbZ: 3, nsW: -3, nsU: 2, ckZ: 2, lpU: 2, bwA: 3 }, m: { xeyeS: -1 } },
  { name: '여우상', f: { imp: 2, eye: 8, xeyeT: 6, eyW: 6, rEd: 5, eyH: -3, rHw: -3, cnW: -6, xnose: 3, nsW: -4, crA: -4, lpC: 5, bwA: 4, bwT: -2 }, m: { bwT: 0 } },
  { name: '토끼상', f: { imp: 1, eye: 1, xeyeS: 5, eyH: 4, rEb: -2, rPl: -5, lpU: 5, rUc: 5, xlipW: -4, nsY: -4, nsT: 2, rHh: -4, rKi: 5, bgA: 6, bwY: 3 }, m: { xlipW: -2 } },
  { name: '사슴상', f: { imp: 0, eye: 7, xeyeS: 6, crA: 6, crH: 3, lsL: 5, rHw: -4, rHh: 3, xjaw: -5, nsW: -4, nbZ: 2, xlipW: -2, bwC: 4, nkL: 6, nkT: -4 }, m: { nkL: 2, nkT: 0 } },
  { name: '햄스터상', f: { imp: 1, eye: 1, xeyeS: 2, xcheek: 8, chZ: 7, xlipW: -6, mouth: 5, nsY: -5, nsT: 6, xchin: -5, cnW: 3, rHh: -5, rFt: 4, bgA: 4 } },
  { name: '곰상', f: { imp: 1, head: 1, eye: 3, xeyeS: -4, crA: -8, rFt: 5, rHw: 4, xjaw: 4, nsW: 4, nsT: 7, xnose: -2, lpL: 3, mouth: 1, bwT: 4, bwD: 3, brow: 6 } },
  { name: '늑대상', f: { imp: 2, eye: 2, crA: -7, eyH: -3, xeyeT: 3, rBo: 5, xnose: 4, nbZ: 4, xjaw: 3, rJc: 5, cnZ: 3, ckZ: 4, chZ: -5, brow: 6, bwT: 4, bwY: -4, lpU: -2 }, m: { xjaw: 4 } },
  { name: '공룡상', f: { imp: 2, eye: 7, xeyeS: 4, crA: 5, crH: 4, rHh: 4, ckW: 4, ckZ: 6, xjaw: 4, rJc: 4, xnose: 4, nsW: 3, xlipW: 6, lpU: 3, lpL: 4, bwT: 5, bwD: 4, rEz: 4 } },
  { name: '범상', f: { imp: 2, eye: 5, xeyeT: 5, eyW: 4, rHw: 3, ckW: 5, ckZ: 5, nbW: 4, nsW: 5, nbZ: 3, xjaw: 5, cnW: 5, xlipW: 4, bwA: 7, bwT: 6, bwD: 4, rBo: 4 } },
  { name: '두루미상', f: { imp: 0, eye: 11, crA: -4, eyW: 6, eyH: -2, rHh: 5, rHw: -4, rFh: 4, nsY: 4, nbZ: 5, nsW: -5, nsT: -4, xchin: 3, lpU: -3, brow: 9, bwT: -2, nkL: 6 }, m: { nkL: 2 } },
  { name: '나이 든 얼굴', f: { imp: 2, eye: 4, rAg: 15, rLa: 7, rEf: 7, rFt: -4, rEh: -5, chZ: -5, bwD: -2, rTo: 9, rNd: 4, lpU: -5 } },
];
const HOLD = new Set(['sex', 'tall', 'shape', 'skin', 'cSk', 'kin', 'ink', 'cIk', 'mark', 'beard', 'bdD', 'bdL', 'eyeC', 'eye2', 'cE1', 'cE2', 'cBw', 'irM', 'hlM', 'hdS', 'real']);
// 얼굴과 눈을 아무것도 빚지 않은 처음으로(색과 점·수염은 그대로)
export function plainFace(cur) { const f = { ...cur, real: 1 }; for (const p of FACE_PARTS) if (['face', 'eye', 'touch'].includes(p.group) && !HOLD.has(p.id)) f[p.id] = p.col ? '' : 0; return f; }
export function useType(cur, i) {
  const f = plainFace(cur); f.nkL = f.nkT = 0; return { ...f, ...FACE_TYPES[i].f, ...(cur.sex ? null : FACE_TYPES[i].m) };
}
// 새 캐릭터가 꾸미기를 시작하는 얼굴: 직업마다 다른 인상과 머리
const FIRST = {
  swordsman: { imp: 2, hair: 1, bang: 0, hairC: 0, eyeC: 0, skin: 0 }, archer: { imp: 1, hair: 1, bang: 1, hairC: 1, eyeC: 1, skin: 2 }, mage: { imp: 0, hair: 2, bang: 2, hairC: 2, eyeC: 2, skin: 2, xeyeT: -1 },
  assassin: { imp: 2, hair: 10, bang: 4, hairC: 3, eyeC: 3, skin: 2 }, mudang: { imp: 0, hair: 2, bang: 5, hairC: 0, eyeC: 4, skin: 2 },
};
export const firstFace = (classId, skin = 0) => ({ ...defaultFace(classId, skin), brow: 0, ...FIRST[classId], real: 1 });
// 인물 그림이 바뀐 차례. 저장에 적힌 차례(fv)가 이보다 낮은 사람은 들어올 때 새 그림의 얼굴로 옮기고, 한 번은 어디서나 거울을 열어 준다
export const FACE_ERA = 3;
// 바로 앞 그림에서 직업마다 처음 주던 머리 [뒷모양, 앞머리, 색]. 그대로 쓰던 사람은 머리도 새 첫 모습으로 바꾼다
const BEFORE = { swordsman: [3, 4, 4], archer: [2, 1, 5], mage: [12, 2, 4], assassin: [1, 4, 4], mudang: [5, 2, 4] };
// 예전 그림(era)으로 지내던 사람의 얼굴과 눈은 직업의 새 첫 얼굴로 되돌린다. 성별·키·몸·핏줄·피부 빛과 스스로 고른 머리는 그대로다
export function renewFace(code, classId, era = FACE_ERA) {
  const f = parseFace(code); if (!f) return ''; if (f.real && era >= FACE_ERA) return encodeFace(f);
  const g = firstFace(classId, f.skin), out = f.sex === g.sex ? g : { ...plainFace(g), imp: f.sex ? 1 : 2, skin: f.sex ? 2 : 0 }, old = BEFORE[classId], same = f.real && f.sex === g.sex && old && f.hair === old[0] && f.bang === old[1] && f.hairC === old[2];
  for (const p of FACE_PARTS) if (['body', 'kin'].includes(p.group) || (p.group === 'hair' && !same)) out[p.id] = f[p.id];
  return encodeFace({ ...out, ink: f.ink, cIk: f.cIk, ...(same ? null : { eyeC: f.eyeC, eye2: f.eye2, cE1: f.cE1, cE2: f.cE2 }), real: 1 });
}
export const usePreset = (cur, i) => {
  const f = { ...LOOK0, ...PRESETS[i].f, sex: cur.sex, tall: cur.tall, real: cur.real };
  if (f.sex) f.beard = 0; else if (!PRESETS[i].keep) for (const q of ['mkB', 'mkP', 'cLp']) f[q] = LOOK0[q];        // 볼과 입술 화장은 여자에게만
  return f;
};

// 아무렇게나: 성별은 그대로 두고, 눈에 띄는 것(핏줄·문신·물들이기·짝눈·수염·흉터·화장)은 드물게, 막대는 가운데 가까이
const RARE = { kin: 0.3, ink: 0.15, eye2: 0.12, tip: 0.3, streak: 0.2, mark: 0.3, irM: 0.12, hlM: 0.15, mkS: 0.45, mkL: 0.35, mkB: 0.4, mkP: 0.45 };
const bell = (rnd) => (rnd() + rnd() + rnd() - 1.5) / 1.5, keep = (v) => Math.max(-FINE, Math.min(FINE, Math.round(v))) || 0;
const REAL_ID = new Set(REAL.map((p) => p.id)), STRANGE = { rAg: 0.2, rWs: 0.2, rSo: 0.1, rSx: 0.25, rMc: 0.1, rNd: 0.2, rFk: 0.2, rTo: 0.3, rCl: 0.2, rLa: 0.3, yBr: 0, yEy: 0, yEs: 0, yCk: 0, yNo: 0, yMo: 0, yJw: 0 };
export function randomFace(cur, rnd = Math.random) {
  const f = {}, sex = cur?.sex ?? Math.floor(rnd() * 2);
  for (const p of FACE_PARTS) {
    const rare = (RARE[p.id] ?? 1) * (p.group === 'make' && !sex ? 0.25 : 1);
    if (p.id === 'real') f.real = cur?.real | 0;
    else if (p.group === 'touch' || (REAL_ID.has(p.id) && !cur?.real)) f[p.id] = 0;
    else if (REAL_ID.has(p.id)) f[p.id] = rnd() < (STRANGE[p.id] ?? 0.6) ? keep(bell(rnd) * FINE * 0.55) : 0;
    else if (p.col) f[p.id] = '';
    else if (p.group === 'deco' || (p.ends && !p.fine)) f[p.id] = 0;
    else if (p.fine) f[p.id] = rnd() < 0.6 ? keep(bell(rnd) * FINE * (p.group === 'body' ? 0.5 : 0.75)) : 0;
    else f[p.id] = rnd() > rare ? 0 : Math.floor(rnd() * p.opts.length);
  }
  f.sex = sex;
  if (f.kin && !f.ink) f.ink = f.kin;
  if (f.sex === 1 || rnd() < 0.75) f.beard = 0;
  if (f.sex === 0 && f.hair === 6) f.hair = 7;
  if (f.sex === 1 && f.hair === 7) f.hair = 6;
  return f;
}
// 닮은 얼굴: 머리·색·화장·몸은 그대로 두고 얼굴과 눈의 막대만 조금씩 흔든다. k: 얼마나 달라지는지
export function kindred(f, rnd = Math.random, k = 1) {
  const out = refine(f);
  for (const p of FACE_PARTS) if (p.fine && (p.group === 'face' || p.group === 'eye') && (!REAL_ID.has(p.id) || (f.real && rnd() < (STRANGE[p.id] ?? 1) * 0.8)) && rnd() < 0.55) out[p.id] = keep((out[p.id] | 0) + bell(rnd) * FINE * 0.8 * k);
  return out;
}
