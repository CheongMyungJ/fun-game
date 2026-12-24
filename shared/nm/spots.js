// 도깨비 장이 서는 일곱 자리. 땅(world.js)과 규칙(nightmarket.js)이 함께 쓴다. x, z: 한가운데, r: 들머리가 바라보는 쪽
export const SPOTS = [
  { id: 'field', name: '범골 들판', x: -32, z: 28, r: 0.3 }, { id: 'grass', name: '남쪽 풀밭', x: -32, z: 316, r: 2.9 }, { id: 'bank', name: '강 둔덕', x: 120, z: 244, r: -1.2 },
  { id: 'wolf', name: '늑대 숲 어귀', x: -160, z: 148, r: 1.3 }, { id: 'ruin', name: '도깨비 터 앞', x: 152, z: 4, r: -1.1 }, { id: 'cloud', name: '구름재 뒤편', x: -320, z: -236, r: 0.9 }, { id: 'ferry', name: '나루 뒷동산', x: 320, z: 164, r: -1.7 },
];
// 장이 서는 빈터 안인가
export const onSpot = (x, z, m = 0) => SPOTS.some((s) => Math.abs(x - s.x) < 17 + m && Math.abs(z - s.z) < 17 + m && Math.hypot(x - s.x, z - s.z) < 16.5 + m);
