// 동료의 이야기: 한 사람에 세 마당. 정이 깊어지면 말을 꺼내고, 고른 말에 따라 들판에서 할 일과 뒤의 장면이 달라진다.
//   마당은 여는 장면(말을 고른다) → 들판의 일(임무 하나) → 닫는 장면(말을 고를 때도 있다) 차례로 흐른다. 장면의 글은 client/src/taletext.js
//   저장: p.mates.own[id].tale = 마친 마당마다 두 글자(여는 장면에서 고른 말, 닫는 장면에서 고른 말. 고를 것이 없으면 '-')
//   들판의 일은 임무와 같은 꼴이라 임무 현장(server/game/errand.js)이 그대로 차린다. 임무 id 는 마당 id + 고른 말(sol1a)
//   어느 말을 골라도 보상은 같다. 셋째 마당을 마치면 새 옷이 생기고, 마지막에 고른 말에 따라 빛깔이 다르다
import { encodeFace, FACE_PARTS } from './face.js';
import { bondRank, MATES, MATE_IDS, mateLook } from './mates.js';

// 그믐의 옛 짝패 초승
export const CHOSEUNG = { name: '초승', cls: 'assassin', lk: '3...night..mokhwa.coins.' + encodeFace(Object.fromEntries(FACE_PARTS.map((p) => [p.id, { real: 1, sex: 1, tall: 3, shape: 1, skin: 5, head: 3, brow: 1, eye: 5, mouth: 4, eyeC: 5, hair: 4, bang: 4, hairC: 9 }[p.id] || 0]))) + '.00a1a1a0' };

const C = (id, name, rank, lv, a, b, end, reward, bond, sum) => ({ id, name, rank, lv, way: { a, b }, end, reward, bond, sum });

export const TALES = {
  sol: { name: '붉은 끈', ch: [
    C('sol1', '누가 놓은 덫인가', 2, 8,
      { obj: [{ type: 'steal', prop: 'trap', pts: [[-176, 108], [-206, 74], [-238, 46], [-222, 8]], foe: 'wolf', label: '쇠덫 걷어 내기', n: 4 }],
        progress: '늑대 숲에 쇠덫이 넷 있어. 걷어 낼 때 소리가 나니까 늑대들이 몰려올지도 몰라. 내가 뒤를 볼게!' },
      { obj: [{ type: 'track', prop: 'trace', pts: [[-164, 122], [-190, 96], [-218, 60], [-244, 22]], label: '덫 놓은 사람의 자취 쫓기', n: 4,
          say: ['짚신 자국이 깊다. 무거운 쇠를 지고 지나갔다.', '한쪽 발을 전다. 지팡이 자국이 나란히 찍혔다.', '나무에 묶은 붉은 천. 덫을 놓은 자리를 표시해 둔 것이다.', '담뱃재가 아직 따뜻하다. 누군가 바로 조금 전까지 여기 앉아 있었다.'] },
        { type: 'slay', m: 'wolf', name: '덫을 끊은', elite: 'swift', at: [-246, -4], n: 1 }],
        progress: '숲 어귀에서 자취가 시작돼. 덫을 놓은 사람은 틀림없이 이 숲을 잘 아는 사람이야.' },
      0, { xp: 900, gold: 260, items: [['pot_hp1', 5]] }, 60,
      { a: '쇠덫을 모조리 걷어 냈다. 덫을 놓은 곽 노인은 할머니의 옛 친구였다.', b: '자취를 밟아 곽 노인을 찾아냈다. 덫을 놓은 데에는 까닭이 있었다.' }),
    C('sol2', '붉은 끈을 묶은 늑대', 3, 14,
      { obj: [{ type: 'defend', at: [-232, -34], who: { name: '붉은 끈', mon: 'wolf', hp: 24 }, sec: 42, foes: [['wolf', 3], ['jangseung', 1], ['wolf', 2]], label: '붉은 끈의 굴 지키기', n: 1 }],
        progress: '붉은 끈의 굴은 숲 북쪽 끝에 있어. 보랏빛 눈들이 몰려오기 전에 우리가 먼저 가 있자.' },
      { obj: [{ type: 'track', prop: 'trace', pts: [[-176, 78], [-206, 34], [-236, -2]], label: '끌려간 염소의 자취 쫓기', n: 3,
          say: ['염소 털과 함께 큰 발자국. 붉은 끈의 것보다 한 뼘은 더 크다.', '발자국마다 풀이 검게 말라 있다. 산군의 기운에 닿은 자리다.', '굴 앞에 염소 방울이 떨어져 있다. 안쪽에서 보랏빛이 어른거린다.'] },
        { type: 'slay', m: 'wolf', name: '보랏빛 눈의', elite: 'sturdy', at: [-252, -30], n: 1 }],
        progress: '염소를 물어 간 진짜 범인을 잡으면 아무도 붉은 끈을 쫓지 않을 거야.' },
      0, { xp: 3200, gold: 520, items: [['pot_hp2', 4], ['stone_a', 1]] }, 150,
      { a: '붉은 끈의 굴을 끝까지 지켰다. 다친 늑대는 솔이의 손을 핥고 숲에 남았다.', b: '염소를 물어 간 보랏빛 눈을 잡았다. 누명을 벗은 붉은 끈은 새끼들을 데리고 북쪽으로 떠났다.' }),
    C('sol3', '백 보 밖의 솔방울', 4, 22,
      { obj: [{ type: 'escort', who: { name: '붉은 끈', mon: 'wolf', hp: 20 }, path: [[-204, 54], [-226, 20], [-240, -30], [-262, -70]], foes: [[0.2, 'wolf', 3], [0.5, 'shadowtiger', 1], [0.82, 'wolf', 3]], label: '늑대 가족과 새 굴까지 걷기', n: 1 }],
        progress: '새 굴은 산채 쪽 바위 비탈이야. 새끼들 걸음이 느리니까 너무 앞서가지 마.' },
      { obj: [{ type: 'slay', m: 'shadowtiger', name: '굴을 뺏은', elite: 'swift', at: [-256, -70], n: 1 }, { type: 'steal', prop: 'trap', pts: [[-232, 10], [-250, -26], [-246, -58]], foe: 'wolf', label: '남은 덫 치우기', n: 3 }],
        progress: '바위 비탈을 차지한 먹범부터 쫓아내자. 그다음에 길에 남은 덫을 치우면 돼.' },
      1, { xp: 11000, gold: 1700, items: [['stone_w', 2], ['stone_a', 2]] }, 400,
      { a: '할머니의 활을 받았다. 솔이는 숲을 지키는 산지기가 되겠다고 했다.', b: '할머니의 활을 받았다. 솔이는 멈출 줄 아는 사냥꾼이 되겠다고 했다.' }),
  ] },
  bawu: { name: '두 그릇', ch: [
    C('bawu1', '찌그러진 밥그릇', 2, 12,
      { obj: [{ type: 'steal', prop: 'sack', pts: [[172, -62], [206, -70], [224, -92], [192, -110]], foe: 'dokkaebi', label: '도깨비 보따리 뒤지기', n: 4 }],
        progress: '도깨비 터는 나루 북서쪽 대나무 숲이야. 보따리를 하나씩 뒤지면 내 그릇이 나올 거야!' },
      { obj: [{ type: 'riddle', pts: [[176, -44], [212, -52], [186, -92]], who: '꺼벙이 도깨비', prop: 'talkman2', foe: ['dokkaebi', 1], label: '꺼벙이와 수수께끼 내기', n: 3 }],
        progress: '꺼벙이가 세 번 이기면 돌려준대. 나는 수수께끼만 들으면 배가 고파지니까 네가 대답해 줘.' },
      0, { xp: 2200, gold: 400, items: [['pot_hp2', 4]] }, 60,
      { a: '보따리를 뒤져 밥그릇을 되찾았다. 바닥에 처음 보는 글씨가 새겨져 있었다.', b: '꺼벙이와 내기에서 이겨 밥그릇을 되찾았다. 꺼벙이가 바닥의 글씨를 먼저 알아보았다.' }),
    C('bawu2', '그릇 바닥의 글씨', 3, 17,
      { obj: [{ type: 'courier', to: 'chief_sanchae', at: [-226, 6], sec: 110, frail: 4, foe: ['wolf', 3], label: '두령에게 술 한 동이 나르기', n: 1 }],
        progress: '두령은 술이 있어야 옛날얘기를 해. 산길 어귀에 술동이를 받아 뒀어. 넘어지면 안 돼!' },
      { obj: [{ type: 'track', prop: 'trace', pts: [[388, 204], [399, 222], [403, 238], [388, 254]], label: '그릇장이의 옛 가마터 찾기', n: 4,
          say: ['조개껍데기 사이에 놋쇠 부스러기. 여기서 그릇을 두드렸다.', '무너진 가마 벽돌. 그을음이 스무 해는 묵었다.', '깨진 그릇 조각에 같은 글씨가 새겨져 있다. 뒤에 작은 물고기 그림이 하나 있다.', '돌 밑에 접어 둔 기름종이. 아직 글씨가 남아 있다.'] }],
        progress: '그릇장이가 살던 데는 나루 남쪽 바닷가래. 옛날 가마터가 남아 있을지도 몰라.' },
      0, { xp: 5600, gold: 740, items: [['pot_hp2', 4], ['stone_a', 1]] }, 150,
      { a: '두령이 스무 해 전 밤의 일을 털어놓았다. 바우는 버려진 아이가 아니었다.', b: '옛 가마터에서 어머니의 편지를 찾았다. 바우는 버려진 아이가 아니었다.' }),
    C('bawu3', '반대쪽으로 뛴 사람', 4, 24,
      { obj: [{ type: 'track', prop: 'claw', pts: [[-258, -96], [-236, -122], [-214, -150]], label: '외뿔 야차의 발자국 쫓기', n: 3, say: ['바위에 뿔로 긁은 자국이 하나뿐이다. 외뿔이다.', '발자국이 산채를 보고 한참 서 있었다. 아직도 찾고 있는 모양이다.', '발자국 옆에 낡은 짚신 한 짝. 아주 작고, 아주 오래되었다.'] },
        { type: 'slay', m: 'yacha', name: '외뿔', elite: 'sturdy', at: [-208, -176], n: 1 }],
        progress: '그놈은 아직 산에 있어. 이번에는 내가 쫓아갈 차례야.' },
      { obj: [{ type: 'defend', at: [-216, -160], who: { name: '돌무더기', prop: 'cairn', hp: 24 }, sec: 48, foes: [['wolf', 3], ['yacha', 1], ['wolf', 2], ['yacha', 1]], label: '어머니의 돌무더기 지키기', n: 1 }],
        progress: '돌무더기는 산채 동쪽 골짜기에 있어. 그놈이 또 허물러 온대. 이번에는 안 비켜.' },
      1, { xp: 16000, gold: 2000, items: [['stone_w', 2], ['stone_a', 2]] }, 400,
      { a: '어머니 앞에 밥 두 그릇을 놓았다. 바우는 앞으로도 산채의 바우로 살기로 했다.', b: '어머니 앞에 밥 두 그릇을 놓았다. 바우는 어머니가 지어 준 이름을 함께 쓰기로 했다.' }),
  ] },
  yeoul: { name: '잘 가라는 등', ch: [
    C('yeoul1', '거슬러 온 등불', 2, 14,
      { obj: [{ type: 'track', prop: 'wlamp', pts: [[133, 172], [117, 152], [101, 132], [94, 114]], label: '거슬러 온 등불 따라가기', n: 4,
          say: ['내가 올린 등이야. 사흘 전에 바다로 보냈는데… 여기 있어.', '심지가 새것이야. 누가 갈아 준 거야.', '종이가 젖지 않았어. 품에 안고 온 것처럼.', '등 안쪽에 글씨가 있어. 아이 글씨야. ‘추워’라고 적혀 있어.'] }],
        progress: '등불은 범골과 나루 사이, 큰다리 아래 물가에 걸려 있어. 하나씩 따라가면… 누가 돌려보냈는지 알 수 있을 거야.' },
      { obj: [{ type: 'defend', at: [137, 169], who: { name: '물가의 등불', prop: 'wlamp', hp: 20 }, sec: 36, foes: [['imugi', 1], ['imp', 4], ['susal', 1]], label: '등불에 손대는 것들 쫓기', n: 1 }],
        progress: '큰다리 아래 물가에 등을 하나 켜 둘게. 등을 건드리는 게 오면… 부탁해.' },
      0, { xp: 3200, gold: 500, items: [['pot_mp2', 4]] }, 60,
      { a: '거슬러 온 등불을 따라가 아이의 글씨를 찾았다. ‘추워’라고 적혀 있었다.', b: '등불을 노리는 것들을 쫓았다. 물속에서 작은 손이 등을 밀어 올려 주었다.' }),
    C('yeoul2', '물속의 아이', 3, 19,
      { obj: [{ type: 'riddle', pts: [[94, 116], [109, 142], [125, 162]], who: '누리', prop: 'wlamp', foe: ['susal', 1], label: '누리와 수수께끼 놀이', n: 3 }],
        progress: '누리는 놀아 주는 사람을 오래 기다렸대. 물가의 등불 앞에서 대답해 주면 돼.' },
      { obj: [{ type: 'slay', m: 'susal', name: '등불 삼키는', elite: 'sturdy', at: [115, 142], n: 1 }],
        progress: '물속에 오래된 것이 있어. 그게 누리의 발목을 잡고 있어. 물가로 끌어내면 벨 수 있어.' },
      0, { xp: 8500, gold: 1000, items: [['pot_mp2', 4], ['stone_w', 1]] }, 150,
      { a: '누리와 수수께끼를 하며 놀았다. 어릴 적 여울을 물 위로 밀어 올린 아이였다.', b: '누리를 붙들던 수살귀를 베었다. 어릴 적 여울을 물 위로 밀어 올린 아이였다.' }),
    C('yeoul3', '올리지 못한 등', 4, 26,
      { obj: [{ type: 'courier', to: 'ferry_naru', at: [214, 142], sec: 125, frail: 3, foe: ['susal', 2], label: '꺼지기 전에 누리의 등 나르기', n: 1 }],
        progress: '누리의 등은 바다에서 올려야 해. 길목에 등을 내려 둘 테니, 꺼지기 전에 나루 끝의 뱃사공 노을 님에게.' },
      { obj: [{ type: 'defend', at: [135, 168], who: { name: '누리의 등', prop: 'wlamp', hp: 24 }, sec: 50, foes: [['susal', 2], ['imugi', 2], ['susal', 2]], label: '하룻밤 누리 곁 지키기', n: 1 }],
        progress: '하룻밤만 곁에 있어 주고 싶어. 큰다리 아래 물가야. 등이 꺼지지 않게 도와줘.' },
      1, { xp: 19500, gold: 2300, items: [['stone_w', 2], ['stone_a', 2]] }, 400,
      { a: '누리를 보내 주었다. 여울은 처음으로 잘 가라는 등을 올렸다.', b: '누리는 물길을 비추는 등이 되어 남았다. 여울은 밤마다 등불에 인사를 건넨다.' }),
  ] },
  geumeum: { name: '값이 없는 이름', ch: [
    C('geumeum1', '두 번째 밤손님', 2, 18,
      { obj: [{ type: 'tail', who: { name: '가짜 그믐', mate: 'geumeum' }, path: [[-60, 184], [-96, 156], [-128, 124], [-152, 96], [-170, 70]], label: '가짜 그믐의 뒤 밟기', n: 1 }],
        progress: '놈은 마을 서쪽 길로 나온다. 돌아볼 때 움직이면 끝이야. 숨도 쉬지 마.' },
      { obj: [{ type: 'steal', prop: 'sack', pts: [[-142, 126], [-168, 96], [-190, 62]], foe: 'wolf', label: '빼돌린 쌀 되찾기', n: 3 }, { type: 'slay', m: 'dokkaebi', name: '쌀자루 지키는', elite: 'sturdy', at: [-204, 40], n: 1 }],
        progress: '훔친 쌀은 늑대 숲에 숨겼을 거야. 나라면 그랬을 테니까. 쌀을 비워 두면 놈이 제 발로 나온다.' },
      0, { xp: 7000, gold: 900, items: [['pot_hp2', 5]] }, 60,
      { a: '가짜 그믐의 뒤를 밟았다. 복면 아래 얼굴은 옛 짝패 초승이었다.', b: '숨겨 둔 쌀을 되찾았다. 쌀을 찾으러 온 사람은 옛 짝패 초승이었다.' }),
    C('geumeum2', '초승의 빚', 3, 23,
      { obj: [{ type: 'steal', prop: 'scroll', pts: [[104, -328], [138, -324], [150, -352], [116, -366]], foe: 'statue', label: '빚 문서 훔치기', n: 4 }],
        progress: '참봉은 빚 문서를 옛 사당에 숨기고 석상들에게 지키게 했어. 문서만 없으면 빚도 없는 거지.' },
      { obj: [{ type: 'escort', who: CHOSEUNG, path: [[-196, -168], [-226, -178], [-262, -182], [-284, -176]], foes: [[0.15, 'fox', 3], [0.5, 'yacha', 1], [0.8, 'fox', 3]], label: '초승을 산채까지 데려다주기', n: 1 }],
        progress: '초승을 산채에 숨긴다. 두령은 사연 있는 사람한테 이것저것 묻지 않거든.' },
      0, { xp: 13500, gold: 1700, items: [['pot_hp3', 3], ['stone_w', 1]] }, 150,
      { a: '빚 문서를 훔쳐 태웠다. 열일곱 집의 빚이 하룻밤에 사라졌다.', b: '초승을 산채에 숨겼다. 초승은 떠나며 낡은 열쇠 하나를 건넸다.' }),
    C('geumeum3', '마지막 곳간', 4, 28,
      { obj: [{ type: 'courier', to: 'chief_beomgol', at: [-104, 96], sec: 95, frail: 3, foe: ['geuseundae', 1], label: '진짜 장부를 촌장에게 나르기', n: 1 }],
        progress: '진짜 장부는 숲 어귀 고목 밑에 묻어 뒀어. 참봉의 그림자가 따라붙을 테니 뒤돌아보지 말고 뛰어.' },
      { obj: [{ type: 'slay', m: 'geuseundae', name: '돈 세는', elite: 'sturdy', at: [-150, 84], n: 1 }],
        progress: '참봉은 그슨대를 부려 사람들 입을 막아 왔어. 그 그림자를 먼저 지우면 다들 입을 열 거야.' },
      1, { xp: 25000, gold: 2900, items: [['stone_w', 2], ['stone_a', 2]] }, 400,
      { a: '아버지의 누명을 벗겼다. 그믐은 진짜 이름을 되찾고, 둘만 있을 때 그 이름으로 불러 달라고 했다.', b: '아버지의 누명을 벗겼다. 그믐은 그래도 그믐으로 살겠다며, 진짜 이름은 맡아 달라고 했다.' }),
  ] },
  ari: { name: '대답 없는 방울', ch: [
    C('ari1', '지어낸 말', 2, 22,
      { obj: [{ type: 'track', prop: 'trace', pts: [[-152, -92], [-130, -118], [-106, -146], [-84, -172]], label: '칠복이의 자취 찾기', n: 4,
          say: ['소나무 껍질에 칼로 새긴 이름. ‘칠복’. 글씨가 어른 어깨쯤에 있다.', '무너진 숯막. 지게 하나가 눈비에 삭아 있다.', '바위틈에 돌을 쌓아 바람을 막은 자리. 누군가 여기서 여러 밤을 났다.', '돌 밑에 기름종이가 접혀 있다. 펴 보니 삐뚤빼뚤한 글씨가 가득하다.'] }],
        progress: '칠복 아저씨는 구름재 동쪽 숯막 길로 다녔대요. 산길 초입의 소나무부터 볼까요? 여태 남은 게 있어야 할 텐데.' },
      { obj: [{ type: 'defend', at: [-106, -146], who: { name: '넋을 부르는 등', prop: 'lantern', hp: 22 }, sec: 42, foes: [['shadowtiger', 1], ['jangseung', 2], ['shadowtiger', 1]], label: '넋을 부르는 등 지키기', n: 1 }],
        progress: '칠복 아저씨가 마지막으로 묵었다는 숯막 터에 등을 켤게요. 넋이 보고 찾아올 때까지만 지켜 주세요. 딴것들이 더 먼저 올 거예요.' },
      0, { xp: 11500, gold: 1500, items: [['pot_mp2', 5]] }, 60,
      { a: '칠복이가 남긴 쪽지를 찾았다. 아리가 지어낸 말과 글자까지 같았다.', b: '칠복이의 넋을 만났다. 넋이 한 말은 아리가 지어낸 말과 똑같았다.' }),
    C('ari2', '빈 일곱째 자리', 3, 27,
      { obj: [{ type: 'steal', prop: 'nest', pts: [[88, -356], [112, -376], [146, -366], [162, -336]], foe: 'statue', label: '석상 둥지에서 방울 찾기', n: 4 }],
        progress: '옛 사당의 석상들이 반짝이는 걸 주워다 둥지처럼 쌓아 뒀어요. 그날 밤 어머니가 굿을 하신 데가 거기예요. 하나씩 뒤져 봐요!' },
      { obj: [{ type: 'slay', m: 'geuseundae', name: '방울 삼킨', elite: 'sturdy', at: [30, -366], n: 1 }],
        progress: '언덕 북쪽에 걸을 때마다 딸랑거리는 그림자가 있대요. 올려다보면 커지니까, 우리 땅만 보고 때려요.' },
      0, { xp: 22000, gold: 2600, items: [['pot_mp3', 3], ['stone_w', 1]] }, 150,
      { a: '둥지에는 남의 방울뿐이었다. 일곱째 방울은 무녀 연화가 품고 있었다.', b: '그림자가 삼킨 것은 남의 방울이었다. 일곱째 방울은 무녀 연화가 품고 있었다.' }),
    C('ari3', '못다 한 굿', 4, 32,
      { obj: [{ type: 'defend', at: [-44, -352], who: { name: '굿판의 화톳불', prop: 'brazier', hp: 24 }, sec: 50, foes: [['yacha', 2], ['geuseundae', 1], ['yacha', 2]], label: '못다 한 굿의 불 지키기', n: 1 }],
        progress: '굿판은 저승 어귀가 내려다보이는 언덕이에요. 불만 안 꺼지면 넋들이 찾아와요. 저는 목이 터져라 부를 테니, 불을 부탁해요!' },
      { obj: [{ type: 'escort', who: { name: '길 잃은 넋', look: 'peasant2' }, path: [[-44, -296], [-30, -326], [-46, -356], [-62, -386]], foes: [[0.2, 'yacha', 1], [0.5, 'geuseundae', 1], [0.82, 'yacha', 2]], label: '길 잃은 넋 바래다주기', n: 1 }],
        progress: '그날 밤에 못 건너간 넋이 여태 언덕을 헤매요. 저승 어귀까지만 같이 걸어 줘요. 무서워하니까 너무 앞서가지 말고요.' },
      1, { xp: 36000, gold: 3400, items: [['stone_w', 2], ['stone_a', 2]] }, 400,
      { a: '못다 한 굿을 마쳤다. 아리는 일곱째 방울을 달고, 신의 말을 전하는 무당이 되기로 했다.', b: '못다 한 굿을 마쳤다. 아리는 일곱째 자리를 비워 두고, 사람의 말을 듣는 무당이 되기로 했다.' }),
  ] },
};
export const CHAPTER = Object.fromEntries(MATE_IDS.flatMap((m) => TALES[m].ch.map((c, i) => [c.id, { ...c, mate: m, i }])));

// 들판의 일을 임무 꼴로. QUESTS 에는 넣지 않는다(맡기는 사람이 마을에 없다). quests.js 의 QUEST_BY_ID 가 함께 찾아 준다
export const TALE_QUESTS = Object.values(CHAPTER).flatMap((c) => ['a', 'b'].map((w) => ({
  id: c.id + w, tale: c.id, mate: c.mate, name: c.name, giver: '', turnIn: '', lv: c.lv, prereq: null, obj: c.way[w].obj, reward: c.reward, progress: c.way[w].progress, offer: '', done: '', rep: 0,
})));

export const cleanTale = (s) => { const m = typeof s === 'string' ? /^(?:[ab][ab-]){0,3}/.exec(s)[0] : ''; return m; };
export const taleAt = (m) => (m?.tale || '').length / 2;                       // 마친 마당의 수
export const taleDone = (m) => taleAt(m) >= 3;
export const taleEnd = (m) => (taleDone(m) ? m.tale[5] : '');
// 다음 마당과 지금 들을 수 있는지. why: '' 들을 수 있다 | 'rank' | 'lv'
export function nextTale(id, m, lv) {
  const c = m && TALES[id].ch[taleAt(m)];
  return c ? { c, why: bondRank(m.xp) < c.rank ? 'rank' : lv < c.lv ? 'lv' : '' } : null;
}
// 하고 있는 마당의 임무 id
export const taleQuest = (id, active) => Object.keys(active || {}).find((q) => q.startsWith(id) && CHAPTER[q.slice(0, -1)]?.mate === id) || null;

// ---------------------------------------------------------------- 옷
// 셋째 옷은 이야기를 마치면 생긴다. 고른 결말에 따라 물들인 빛깔이 다르다. w: 0 알아서(가장 나중에 얻은 옷) | 1 | 2 | 3
const THIRD = {
  sol: { head: 'satgat', body: 'snow', back: 'pack', feet: '3', weapon: '6', acc: 'bell', dye: { a: '4ke14e4i', b: 'ii9i0ii9' } },
  bawu: { body: '4', back: 'cape', feet: '4', weapon: '6', acc: 'gourd', dye: { a: '00i5i500', b: '003i3100' } },
  yeoul: { weapon: 'lantern', head: 'crown', body: 'maehwa', back: 'cape', feet: 'kkotsin', acc: 'bell', dye: { a: 's88nc88n', b: 'tcbtbtct' } },
  geumeum: { weapon: '7', face: 'x', body: 'cheollik', back: 'cape', feet: 'mokhwa', acc: 'coins', dye: { a: '00nbb1b0', b: '00o9o9o0' } },
  ari: { weapon: '6', head: 'gat', body: 'dopo', back: 'wisp', feet: 'kkotsin', acc: 'bell', dye: { a: '9tn90099', b: 'n77n007n' } },
};
const third = (id, end) => { const o = THIRD[id], fc = MATES[id].look[0].split('.')[7]; return ['weapon', 'head', 'face', 'body', 'back', 'feet', 'acc'].map((k) => o[k] || '').join('.') + '.' + fc + '.' + o.dye[end]; };
export const looksOf = (id, m) => { const r = bondRank(m?.xp || 0); return 1 + (r >= 4 ? 1 : 0) + (taleDone(m) ? 1 : 0); };
export const lookHas = (id, m, w) => w === 1 || (w === 2 && bondRank(m?.xp || 0) >= 4) || (w === 3 && taleDone(m));
export function wornLook(id, m) {
  const w = m?.w && lookHas(id, m, m.w) ? m.w : taleDone(m) ? 3 : bondRank(m?.xp || 0) >= 4 ? 2 : 1;
  return w === 3 ? third(id, taleEnd(m) === 'b' ? 'b' : 'a') : mateLook(id, w === 2 ? 4 : 1);
}

// 이야기를 마친 뒤 달라지는 말. 결말마다 다르다
export const AFTER = {
  sol: { a: ['이제 산지기니까 나무한테도 인사해야 해. 안녕, 나무야.', '붉은 끈네 새끼들, 벌써 토끼만큼 컸대!', '할머니 활은 시위 소리부터 달라. 들어 볼래?'], b: ['쏘지 않아도 되는 날이 제일 좋은 사냥이래.', '할머니가 솔방울은 맞혔으니 이제 잔소리나 맞으래.', '활을 내려놓는 법도 배웠어. 그게 더 어렵더라.'] },
  bawu: { a: ['두령이 요즘 나만 보면 자꾸 웃어. 밥값이 올랐나?', '어머니한테 밥 놓고 왔어. 두 그릇. 하나는 내가 먹었고.', '나는 산채 바우다! 아, 그냥 한번 말해 봤어.'], b: ['한결이라고 불러도 돼. 근데 밥 먹을 때는 바우라고 불러.', '이름이 두 개니까 밥도 두 그릇이지.', '한결같다는 뜻이래. 배고픈 것도 한결같아.'] },
  yeoul: { a: ['바다 쪽 별이 하나 늘었어. 누리일 거야.', '잘 가라는 말은, 따뜻한 말이었어.', '손이 아직 따뜻해. 이제 내 거래.'], b: ['누리가 오늘은 물이 달대. 수수께끼도 하나 만들었대.', '나루 등불이 두 번 깜박이면 인사하는 거야. 손 흔들어 줘.', '혼자 있는 물은 이제 없어.'] },
  geumeum: { a: ['…방금 그 이름, 한 번만 더 불러 봐.', '아버지 묘에 다녀왔어. 이번에는 낮에.', '이름이 생기니까 외상도 이름으로 달리더군. 큰일이야.'], b: ['그믐이 편해. 이름은 네가 갖고 있으니까 잃어버릴 일도 없고.', '달이 없는 밤이라고 별까지 없는 건 아니지.', '요즘은 담을 넘기 전에 문을 두드려 봐. 의외로 열리더라고.'] },
  ari: { a: ['방울 일곱이 다 울어요. 딸랑이 아니라 딸라랑!', '신령님이 그러시는데요… 아, 이번엔 진짜예요!', '어머니는 잔소리하실 때만 내려오세요. 그러니까 날마다요.'], b: ['빈자리가 하나 있어야 남의 말이 들어오거든요.', '신령님은 안 오셔도 할머니들은 날마다 오세요. 떡도 가지고요!', '듣기만 했는데 굿이 끝날 때도 있어요. 그런 날은 복채가 반값이에요.'] },
};
