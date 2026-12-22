// 물건 그림을 그리는 작은 도구들(32칸 SVG). icons.js 와 gearicons.js 가 함께 쓴다
export const INK = '#1c1410';

// ------------------------------------------------------------ 물건 그림 도구
export const p = (d, fill, w = 1.5) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
export const f = (d, fill, o = 1) => `<path d="${d}" fill="${fill}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
export const l = (d, c, w = 1.5, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o < 1 ? ` opacity="${o}"` : ''}/>`;
export const c = (x, y, r, fill, w = 1.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${w ? ` stroke="${INK}" stroke-width="${w}"` : ''}/>`;
export const e = (x, y, rx, ry, fill, w = 1.5) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${w ? ` stroke="${INK}" stroke-width="${w}"` : ''}/>`;
export const g = (t, s) => `<g transform="${t}">${s}</g>`;

// 색을 섞어 어둡게/밝게
export function mix(a, b, t) {
  const h = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const x = h(a), y = h(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
export const dk = (a, t = 0.32) => mix(a, '#1a0f1e', t);
export const lt = (a, t = 0.4) => mix(a, '#fff6dc', t);

// 먹선을 두른 굵은 줄
export const lb = (d, fill, w = 3) => l(d, INK, w + 2.4) + l(d, fill, w);
// 반짝임
export const spark = (x, y, s = 1, col = '#fff') => g(`translate(${x} ${y}) scale(${s})`, f('M0-3.5L.8-.8 3.5 0 .8.8 0 3.5-.8.8-3.5 0-.8-.8z', col));
// 다섯 잎 꽃
export const flower = (x, y, r, col, core = '#ffd76a') => {
  let d = '';
  for (let i = 0; i < 5; i++) { const t = (i / 5) * Math.PI * 2 - Math.PI / 2; d += c(+(x + Math.cos(t) * r * 0.62).toFixed(2), +(y + Math.sin(t) * r * 0.62).toFixed(2), +(r * 0.52).toFixed(2), col, 0.9); }
  return d + c(x, y, +(r * 0.42).toFixed(2), col, 0) + c(x, y, +(r * 0.24).toFixed(2), core, 0);
};
// 술(매듭 아래 늘어진 실)
export const tassel = (x, y, h, col, w = 3) => p(`M${x - w * 0.3} ${y}h${w * 0.6}l${w * 0.35} ${h}h${-w * 1.3}z`, col, 1.1) + l(`M${x - w * 0.3} ${y + 1.3}h${w * 0.6}`, '#ffe9a0', 1);
// 물고기 비늘처럼 이어지는 물결 한 줄
export const wave = (x, y, n, w, h, col, sw = 1) => l(`M${x} ${y}` + `q${w / 2} ${h * 2} ${w} 0`.repeat(n), col, sw);
// 톱니처럼 삐죽삐죽한 털 끝: (x, y)에서 오른쪽으로 n 가닥, 폭 w, 길이 h
export const shag = (x, y, n, w, h) => `M${x} ${y}` + `l${(w * 0.5).toFixed(2)} ${h}l${(w * 0.5).toFixed(2)} ${-h}`.repeat(n);
