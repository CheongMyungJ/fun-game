// 사진 배경으로 고를 수 있는 곳. x z 서는 자리, r 몸이 바라보는 쪽, lv 이 레벨부터. turn dist pitch up 은 처음 카메라 자리(없으면 photo.js 의 기본값)
export const PHOTO_SPOTS = [
  { id: 'town', name: '범골 당산나무', x: 6, z: 226, r: 0, lv: 1 },
  { id: 'yard', name: '범골 기와집', x: 6, z: 226, r: Math.PI, lv: 1 },
  { id: 'field', name: '꽃 핀 들판', x: -10, z: 120, r: 0, lv: 1 },
  { id: 'lake', name: '달못 물가', x: 95, z: 100, r: 0, lv: 1 },
  { id: 'port', name: '해오름 나루', x: 414, z: 92, r: -Math.PI / 2, lv: 1 },
  { id: 'pine', name: '솔숲 오솔길', x: -210, z: 40, r: 0, lv: 5 },
  { id: 'bamboo', name: '도깨비 대숲', x: 212, z: -96, r: Math.PI, lv: 7 },
  { id: 'camp', name: '산채 모닥불', x: -304, z: -170, r: Math.PI, lv: 9 },
  { id: 'maple', name: '여우고개 단풍', x: -190, z: -290, r: 0, lv: 12 },
  { id: 'hill', name: '언덕 위 사당', x: 4, z: -277, r: 0, lv: 18 },
  { id: 'nether', name: '저승 어귀', x: -35, z: -428, r: -Math.PI / 2, lv: 22 },
  { id: 'reed', name: '바람벌 억새', x: 432, z: -112, r: -Math.PI / 2, lv: 25 },
  { id: 'hin', name: '흰여울 눈 마당', x: 0, z: -690, r: -Math.PI / 2, lv: 30 },
  { id: 'birch', name: '자작숲 눈길', x: 178, z: -792, r: -Math.PI / 2, lv: 32 },
  { id: 'spring', name: '더운샘', x: 256, z: -940, r: 0, lv: 34 },
  { id: 'peak', name: '얼어붙은 하늘못', x: 0, z: -1015, r: Math.PI, lv: 37 },
];
