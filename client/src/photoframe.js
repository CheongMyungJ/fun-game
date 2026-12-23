// 사진의 틀: 찍은 그림 위에 덧그린다. 미리보기(투명한 캔버스)와 저장할 그림이 같은 함수를 쓴다.
//   c 2D 문맥, w h 크기, t { name, place, date }
const SANS = '"Tiger Hill Sans", sans-serif', SERIF = '"Gowun Batang", serif';
export const FRAMES = [['', '없음'], ['name', '이름'], ['white', '흰 테'], ['scroll', '족자'], ['door', '문살'], ['card', '엽서'], ['film', '영화']];

function text(c, s, x, y, size, o = {}) {
  c.font = `${o.w || 700} ${size}px ${o.serif ? SERIF : SANS}`; c.textAlign = o.a || 'left'; c.textBaseline = o.b || 'alphabetic';
  if ('letterSpacing' in c) c.letterSpacing = `${(o.ls || 0) * size}px`;
  if (o.sh) { c.shadowColor = 'rgba(8,12,20,.75)'; c.shadowBlur = size * 0.35; c.shadowOffsetY = size * 0.05; }
  c.fillStyle = o.c || '#fff'; c.fillText(s, x, y);
  c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
}
// 가운데 구멍만 남기고 칠한다
function ring(c, w, h, x, y, iw, ih, fill, r = 0) {
  c.beginPath(); c.rect(0, 0, w, h);
  if (r) c.roundRect(x, y, iw, ih, r); else c.rect(x, y, iw, ih);
  c.fillStyle = fill; c.fill('evenodd');
}
// 범 발바닥 도장
function paw(c, x, y, s, col) {
  c.save(); c.translate(x, y); c.rotate(-0.12); c.fillStyle = col;
  c.beginPath(); c.ellipse(0, s * 0.16, s * 0.3, s * 0.24, 0, 0, 7); c.fill();
  for (const [a, b, r] of [[-0.36, -0.06, 0.11], [-0.14, -0.27, 0.12], [0.14, -0.27, 0.12], [0.36, -0.06, 0.11]]) { c.beginPath(); c.ellipse(a * s, b * s, r * s, r * s * 1.25, a, 0, 7); c.fill(); }
  c.restore();
}
function stamp(c, x, y, s) { c.save(); c.translate(x, y); c.rotate(0.05); c.fillStyle = '#c8322e'; c.beginPath(); c.roundRect(-s / 2, -s / 2, s, s, s * 0.14); c.fill(); paw(c, 0, 0, s * 0.92, '#fff6ea'); c.restore(); }

export function drawFrame(c, w, h, kind, t) {
  const u = Math.min(w, h) / 100;
  if (kind === 'name') {
    const g = c.createLinearGradient(0, h - 22 * u, 0, h); g.addColorStop(0, 'rgba(10,14,24,0)'); g.addColorStop(1, 'rgba(10,14,24,.5)');
    c.fillStyle = g; c.fillRect(0, h - 22 * u, w, 22 * u);
    text(c, t.name, 5 * u, h - 8.6 * u, 6 * u, { serif: 1, sh: 1 }); text(c, t.place, 5 * u, h - 4.4 * u, 2.7 * u, { w: 500, c: 'rgba(255,255,255,.86)', sh: 1 });
    text(c, '호랑이언덕', w - 5 * u, h - 4.6 * u, 3.6 * u, { serif: 1, a: 'right', sh: 1 });
  } else if (kind === 'white') {
    const m = 4 * u, b = 15 * u;
    ring(c, w, h, m, m, w - m * 2, h - m - b, '#fbfaf6');
    c.strokeStyle = 'rgba(30,34,44,.16)'; c.lineWidth = Math.max(1, 0.25 * u); c.strokeRect(m, m, w - m * 2, h - m - b);
    text(c, t.name, m + u, h - b * 0.36, 5.4 * u, { serif: 1, c: '#2a2e3a' }); text(c, `호랑이언덕, ${t.place}`, w - m - u, h - b * 0.36, 2.9 * u, { w: 500, a: 'right', c: '#7a7f8c' });
  } else if (kind === 'scroll') {
    // 위아래에 막대를 댄 족자: 쪽빛 비단에 잔무늬
    const sx = 6 * u, ty = 9 * u, by = 13 * u;
    ring(c, w, h, sx, ty, w - sx * 2, h - ty - by, '#2c4674');
    c.save(); c.beginPath(); c.rect(0, 0, w, h); c.rect(sx, ty, w - sx * 2, h - ty - by); c.clip('evenodd');
    c.strokeStyle = 'rgba(190,212,255,.17)'; c.lineWidth = 0.35 * u;
    const q = 5 * u;
    for (let y = 0; y < h + q; y += q) for (let x = (Math.round(y / q) % 2) * q; x < w + q; x += q * 2) { c.beginPath(); c.arc(x, y, q * 0.62, 0, 7); c.moveTo(x + q * 0.3, y); c.arc(x, y, q * 0.3, 0, 7); c.stroke(); }
    c.restore();
    c.strokeStyle = '#f3ecdc'; c.lineWidth = 0.9 * u; c.strokeRect(sx - 0.9 * u, ty - 0.9 * u, w - sx * 2 + 1.8 * u, h - ty - by + 1.8 * u);
    for (const y of [0, h - 4.2 * u]) { const g = c.createLinearGradient(0, y, 0, y + 4.2 * u); g.addColorStop(0, '#5b6472'); g.addColorStop(0.35, '#2b313c'); g.addColorStop(1, '#12161d'); c.fillStyle = g; c.fillRect(0, y, w, 4.2 * u); }
    c.fillStyle = '#e8ecf4'; for (const x of [0, w - 2.6 * u]) for (const y of [0, h - 4.2 * u]) c.fillRect(x, y, 2.6 * u, 4.2 * u);
    text(c, t.name, w / 2, h - 7 * u, 3.9 * u, { serif: 1, a: 'center', c: '#f6f0e2', ls: 0.2 });
    stamp(c, w - sx - 6 * u, h - by - 6 * u, 7 * u);
  } else if (kind === 'door') {
    // 문살 사이로 내다본 모습
    const m = 7 * u, d = '#3a2f33', l = '#574950';
    ring(c, w, h, m, m, w - m * 2, h - m * 2, '#f5efe2');
    const bar = (x, y, bw, bh) => { c.fillStyle = d; c.fillRect(x, y, bw, bh); c.fillStyle = l; c.fillRect(x, y, bw > bh ? bw : bw * 0.35, bw > bh ? bh * 0.35 : bh); };
    const n = Math.round((w - 2 * m) / (9 * u)), k = Math.round((h - 2 * m) / (9 * u)), W = 1.05 * u;
    for (let i = 0; i <= n; i++) { const x = m + ((w - 2 * m) * i) / n; bar(x - W / 2, 0, W, m); bar(x - W / 2, h - m, W, m); }
    for (let i = 0; i <= k; i++) { const y = m + ((h - 2 * m) * i) / k; bar(0, y - W / 2, m, W); bar(w - m, y - W / 2, m, W); }
    // 네 귀의 엇살
    const L = 15 * u;
    for (const [x, y, a, b] of [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]]) {
      c.strokeStyle = d; c.lineWidth = W; c.beginPath();
      c.moveTo(x + a * L, y); c.lineTo(x + a * L, y + b * L * 0.5); c.lineTo(x + a * L * 0.5, y + b * L * 0.5); c.lineTo(x + a * L * 0.5, y + b * L); c.lineTo(x, y + b * L);
      c.moveTo(x + a * L * 0.5, y); c.lineTo(x + a * L * 0.5, y + b * L * 0.5); c.lineTo(x, y + b * L * 0.5); c.stroke();
    }
    c.strokeStyle = d; c.lineWidth = 2 * u; c.strokeRect(m, m, w - m * 2, h - m * 2); c.lineWidth = 3 * u; c.strokeRect(0, 0, w, h);
    text(c, t.name, w / 2, h - m - 7.4 * u, 5 * u, { serif: 1, a: 'center', sh: 1 }); text(c, `호랑이언덕, ${t.place}`, w / 2, h - m - 3.6 * u, 2.5 * u, { w: 500, a: 'center', sh: 1 });
  } else if (kind === 'card') {
    const m = 5 * u;
    ring(c, w, h, m, m, w - m * 2, h - m * 2, '#fdf6ec', 4 * u);
    // 알록달록한 항공 우편 띠
    c.save(); c.beginPath(); c.rect(0, 0, w, h); c.rect(1.9 * u, 1.9 * u, w - 3.8 * u, h - 3.8 * u); c.clip('evenodd');
    const s = 4.6 * u; let i = 0;
    for (let x = -h; x < w + h; x += s, i++) { c.fillStyle = ['#e0524a', '#fdf6ec', '#3f7cc4', '#fdf6ec'][i % 4]; c.beginPath(); c.moveTo(x, h); c.lineTo(x + s, h); c.lineTo(x + s + h, 0); c.lineTo(x + h, 0); c.fill(); }
    c.restore();
    c.fillStyle = 'rgba(253,246,236,.93)'; c.font = `700 ${4.4 * u}px ${SERIF}`;
    const tw = Math.max(c.measureText(t.name).width, 26 * u) + 7 * u; c.beginPath(); c.roundRect(m + 3 * u, h - m - 14.5 * u, tw, 11.5 * u, 2 * u); c.fill();
    text(c, t.name, m + 6.4 * u, h - m - 9 * u, 4.4 * u, { serif: 1, c: '#33303c' }); text(c, t.place, m + 6.4 * u, h - m - 5 * u, 2.5 * u, { w: 500, c: '#7c7684' });
    // 소인
    const px = w - m - 13 * u, py = m + 12 * u;
    c.save(); c.translate(px, py); c.rotate(0.22); c.strokeStyle = 'rgba(52,66,120,.8)'; c.lineWidth = 0.6 * u;
    for (const r of [8.4, 5.4]) { c.beginPath(); c.arc(0, 0, r * u, 0, 7); c.stroke(); }
    c.restore(); paw(c, px, py - 0.4 * u, 7.4 * u, 'rgba(52,66,120,.8)');
    c.save(); c.translate(px, py); c.rotate(0.22); [...'호랑이언덕'].forEach((ch, k) => { c.save(); c.rotate((k - 2) * 0.42); text(c, ch, 0, -6 * u, 2 * u, { a: 'center', c: 'rgba(52,66,120,.9)' }); c.restore(); }); text(c, t.date, 0, 11.4 * u, 2 * u, { a: 'center', c: 'rgba(52,66,120,.9)' }); c.restore();
  } else if (kind === 'film') {
    const b = h * (w > h ? 0.12 : 0.1);
    c.fillStyle = '#07090d'; c.fillRect(0, 0, w, b); c.fillRect(0, h - b, w, b);
    text(c, `${t.place}, ${t.name}`, w / 2, h - b / 2, Math.min(4 * u, b * 0.4), { serif: 1, a: 'center', b: 'middle', c: '#e9ecf2', ls: 0.12 });
  }
}
