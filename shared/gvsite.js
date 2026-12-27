// 문파 마을의 터: 범골 북쪽 못가의 빈터. 자리는 한가운데를 (0, 0) 으로 하는 [x, z] 로 적는다(+x 동쪽 못, +z 남쪽 정문)
export const VIL = { x: 12, z: 22, h: 4.4, r: 36, flat: 42, name: '문파 마을', site: '못가 빈터' };
export const toVil = (x, z) => [x - VIL.x, z - VIL.z];
export const fromVil = (x, z) => [x + VIL.x, z + VIL.z];
export const vilDist = (x, z) => Math.hypot(x - VIL.x, z - VIL.z);
export const onVil = (x, z, pad = 0) => vilDist(x, z) < VIL.r + pad;
export const VGATE = { x: 0, z: 33, out: 41 };           // 정문(안쪽 선, 바깥에 나와 서는 자리)
