// 감정 표현: 서버와 화면이 함께 쓰는 목록.
//   dur 걸리는 시간(초). loop: 움직이거나 다른 일을 할 때까지 이어진다. face: 표정(models/face.js). say: 머리 위에 뜨는 것
//   npc: 가까운 마을 사람이 되받는 몸짓과 말
export const EMOTES = [
  { id: 'wave', name: '손 흔들기', dur: 2.6, face: 'bright', npc: ['wave', ['어, 왔는가!', '오냐, 반갑네.', '오늘도 기운이 좋구먼.']] },
  { id: 'bow', name: '꾸벅 인사', dur: 2.2, face: 'proud', npc: ['bow', ['아이고, 예의도 바르지.', '그래, 잘 지냈는가?', '어서 오시게.']] },
  { id: 'deepbow', name: '큰절', dur: 6, face: 'proud', npc: ['bow', ['이런, 절값을 줘야겠구먼!', '어허, 옷에 흙 묻네. 어서 일어나게.', '요즘 이런 젊은이가 드물지.']] },
  { id: 'point', name: '저기 봐', dur: 2.4, face: 'bright', npc: ['nod', ['응? 뭐가 있는가?', '저쪽 말인가?']] },
  { id: 'clap', name: '박수', dur: 2.8, face: 'joy', npc: ['clap', ['허허, 좋구먼!', '잘한다, 잘해!']] },
  { id: 'cheer', name: '만세', dur: 2.4, face: 'laugh', npc: ['cheer', ['만세! 무슨 좋은 일인가?', '덩달아 신이 나네!']] },
  { id: 'laugh', name: '크게 웃기', dur: 3, face: 'laugh', say: 'ha', npc: ['laugh', ['하하, 뭐가 그리 우스운가?', '웃으니 복이 오겠네.']] },
  { id: 'heart', name: '사랑 보내기', dur: 2.8, face: 'wink', say: 'heart', npc: ['nod', ['어머, 부끄럽게.', '허허, 받아 두겠네.']] },
  { id: 'thumb', name: '엄지 척', dur: 2.4, face: 'wink', npc: ['nod', ['암, 그렇고말고.', '자네도 최고일세.']] },
  { id: 'flex', name: '으라차차', dur: 2.8, face: 'angry', npc: ['clap', ['그 팔뚝, 쌀 한 섬은 거뜬하겠네!', '기운이 장사로구먼.']] },
  { id: 'wow', name: '깜짝', dur: 2, face: 'wow', npc: ['nod', ['왜 그러나? 뭘 봤는가?']] },
  { id: 'shrug', name: '글쎄요', dur: 2.2, face: 'smile', npc: ['shrug', ['글쎄, 나도 모르겠네.']] },
  { id: 'cry', name: '엉엉 울기', dur: 4, face: 'cry', say: 'tear', npc: ['nod', ['에구, 누가 그랬어?', '울지 말게. 국밥이나 한 그릇 하고.']] },
  { id: 'angry', name: '발 구르기', dur: 2.8, face: 'angry', say: 'huff', npc: ['shrug', ['왜 그리 골이 났는가?', '참게, 참아.']] },
  { id: 'stretch', name: '기지개', dur: 3.2, face: 'doze', npc: ['stretch', ['나도 몸이 찌뿌듯하네.']] },
  { id: 'sit', name: '앉아 쉬기', dur: 2, loop: true, face: '' },
  { id: 'doze', name: '꾸벅꾸벅', dur: 2, loop: true, face: 'doze', say: 'z', npc: ['nod', ['이런 데서 자면 입 돌아가네.']] },
  { id: 'fold', name: '팔짱 끼기', dur: 2, loop: true, face: '' },
  { id: 'dance', name: '덩실춤', dur: 2, loop: true, face: 'joy', say: 'note', npc: ['dance', ['얼쑤!', '좋다! 지화자!', '덩실덩실, 잘도 추네.']] },
  { id: 'mask', name: '탈춤', dur: 2, loop: true, face: 'laugh', say: 'note', npc: ['clap', ['낙양동천 이화정! 얼쑤!', '어깨가 절로 들썩이네.']] },
  { id: 'spin', name: '빙글춤', dur: 2, loop: true, face: 'joy', say: 'note', npc: ['clap', ['어지럽지도 않은가!', '옷자락이 꽃잎 같구먼.']] },
];
// 사진 찍기에서만 고르는 자세. 사진 임무(pose)는 여기나 EMOTES 에 있는 것만 바랄 수 있다
export const POSES = [['p_v', '브이'], ['p_back', '뒷짐'], ['p_hip', '허리에 손'], ['p_chin', '턱 괴기'], ['p_jump', '폴짝']];
export const EMOTE = Object.fromEntries(EMOTES.map((e) => [e.id, e]));
// 함께 추면 박자가 맞도록, 춤은 서버 시각에서 박자를 얻는다(초)
export const BEAT = 1.76;
export const isDance = (id) => id === 'dance' || id === 'mask' || id === 'spin';
