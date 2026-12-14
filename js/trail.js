/* 공 효과(꾸미기): 내가 친 공이 날아가는 동안 뒤에 남는 장식. 경기 화면과 기록실 미리보기가 같이 쓴다.
   샷 종류를 알려 주는 원래 꼬리(색 점)는 그대로 두고, 그 밑에 덧그린다.
   pts: 화면 좌표의 점들(오래된 것 → 새것). { x, y, s(그 자리에서 1m 가 몇 픽셀인가), k(점마다 고정된 번호) }
   u: 0(가장 오래된 점) ~ 1(공 바로 뒤). t: 흐르는 시간(초) */
(function (G) {
  'use strict';
  const MG = G.MG = G.MG || {};
  const PI = Math.PI, INK = '#3B2A4A';
  // 점마다 늘 같은 값이 나오는 난수(0~1)
  const rnd = (k, n) => { const v = Math.sin(k * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };

  const LIST = [
    { id: 'tbub',   name: '비눗방울', every: 2 },
    { id: 'tstar',  name: '별가루',   every: 2 },
    { id: 'theart', name: '하트',     every: 3 },
    { id: 'tpetal', name: '꽃잎',     every: 2 },
    { id: 'tnote',  name: '음표',     every: 3 },
    { id: 'tsnow',  name: '눈송이',   every: 3 },
    { id: 'tfire',  name: '불꽃',     path: true },
    { id: 'tzap',   name: '번개',     path: true },
    { id: 'trbow',  name: '무지개',   path: true },
    { id: 'tcomet', name: '혜성',     path: true },
  ];
  const BY = {};
  for (const e of LIST) BY[e.id] = e;

  function star(ctx, x, y, r, rot, n, inner) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = rot + i * PI / n, q = i % 2 ? r * inner : r;
      if (i === 0) ctx.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    ctx.closePath();
  }
  function heart(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.9);
    ctx.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.75, y - r * 1.15, x, y - r * 0.35);
    ctx.bezierCurveTo(x + r * 0.75, y - r * 1.15, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
    ctx.closePath();
  }

  // ── 점마다 하나씩 그리는 효과 ──
  const ONE = {
    // 비눗방울: 천천히 떠오르다 사라진다
    tbub(ctx, p, u, t) {
      const r = p.z * (0.5 + 0.55 * rnd(p.k, 1));
      const x = p.x + Math.sin(t * 3 + p.k) * p.z * 0.5 + (rnd(p.k, 2) - 0.5) * p.z * 1.6;
      const y = p.y - (1 - u) * p.z * 3.2 + (rnd(p.k, 3) - 0.5) * p.z * 1.4;
      ctx.globalAlpha = Math.min(1, u * 1.6);
      ctx.beginPath(); ctx.arc(x, y, r, 0, PI * 2);
      ctx.fillStyle = 'rgba(190, 240, 255, .28)'; ctx.fill();
      ctx.lineWidth = Math.max(1.2, r * 0.22); ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
      ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.22, 0, PI * 2);
      ctx.fillStyle = '#FFFFFF'; ctx.fill();
    },
    // 별가루: 반짝이며 흩어진다
    tstar(ctx, p, u, t) {
      const tw = 0.6 + 0.4 * Math.sin(t * 14 + p.k * 1.7);
      const r = p.z * (0.6 + 0.5 * rnd(p.k, 1)) * (0.5 + 0.5 * u) * tw;
      const x = p.x + (rnd(p.k, 2) - 0.5) * p.z * 2.6, y = p.y + (rnd(p.k, 3) - 0.5) * p.z * 2.6;
      ctx.globalAlpha = Math.min(1, u * 1.8);
      star(ctx, x, y, r * 1.5, t * 2 + p.k, 4, 0.36);
      ctx.fillStyle = rnd(p.k, 4) < 0.5 ? '#FFF27A' : '#FFFFFF'; ctx.fill();
      ctx.lineWidth = Math.max(1, r * 0.22); ctx.strokeStyle = '#E8A93A'; ctx.stroke();
    },
    // 하트: 살짝 떠오르며 작아진다
    theart(ctx, p, u, t) {
      const r = p.z * (0.85 + 0.35 * rnd(p.k, 1)) * (0.5 + 0.5 * u);
      const x = p.x + (rnd(p.k, 2) - 0.5) * p.z * 1.8 + Math.sin(t * 4 + p.k) * p.z * 0.3;
      const y = p.y - (1 - u) * p.z * 2.2 + (rnd(p.k, 3) - 0.5) * p.z;
      ctx.globalAlpha = Math.min(1, u * 1.7);
      heart(ctx, x, y, r);
      ctx.fillStyle = rnd(p.k, 4) < 0.5 ? '#FF6B8B' : '#FFA3BA'; ctx.fill();
      ctx.lineWidth = Math.max(1.1, r * 0.2); ctx.strokeStyle = INK; ctx.stroke();
    },
    // 꽃잎: 흔들리며 내려앉는다
    tpetal(ctx, p, u, t) {
      const r = p.z * (0.6 + 0.4 * rnd(p.k, 1));
      const x = p.x + Math.sin(t * 5 + p.k * 2.1) * p.z * 0.8 + (rnd(p.k, 2) - 0.5) * p.z * 1.6;
      const y = p.y + (1 - u) * p.z * 2.6 + (rnd(p.k, 3) - 0.5) * p.z;
      ctx.globalAlpha = Math.min(1, u * 1.7);
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 3 + p.k * 1.3);
      ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.5, 0, 0, PI * 2);
      ctx.fillStyle = rnd(p.k, 4) < 0.5 ? '#FFC4D0' : '#FFE1E8'; ctx.fill();
      ctx.lineWidth = Math.max(1, r * 0.16); ctx.strokeStyle = '#F08FA8'; ctx.stroke();
      ctx.restore();
    },
    // 음표: 통통 튄다
    tnote(ctx, p, u, t) {
      const r = p.z * 0.72 * (0.6 + 0.4 * u);
      const x = p.x + (rnd(p.k, 2) - 0.5) * p.z * 1.4;
      const y = p.y - Math.abs(Math.sin(t * 7 + p.k)) * p.z * 1.4 - (1 - u) * p.z;
      const col = ['#B79CFF', '#7CCBFF', '#FF8FB0', '#7CFF9B'][Math.floor(rnd(p.k, 4) * 4)];
      ctx.globalAlpha = Math.min(1, u * 1.7);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const draw = (w, c) => {
        ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = w;
        ctx.beginPath(); ctx.ellipse(x, y, r * 0.62, r * 0.46, -0.4, 0, PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + r * 0.55, y - r * 0.1); ctx.lineTo(x + r * 0.55, y - r * 2.1); ctx.lineTo(x + r * 1.45, y - r * 1.5); ctx.stroke();
      };
      draw(Math.max(3, r * 0.75), INK); draw(Math.max(1.4, r * 0.36), col);
    },
    // 눈송이: 돌면서 천천히 내린다
    tsnow(ctx, p, u, t) {
      const r = p.z * (0.7 + 0.5 * rnd(p.k, 1)) * (0.55 + 0.45 * u);
      const x = p.x + Math.sin(t * 2.4 + p.k) * p.z * 0.6 + (rnd(p.k, 2) - 0.5) * p.z * 2;
      const y = p.y + (1 - u) * p.z * 1.8 + (rnd(p.k, 3) - 0.5) * p.z * 1.4;
      const rot = t * 1.6 + p.k;
      ctx.globalAlpha = Math.min(1, u * 1.7);
      ctx.lineCap = 'round';
      for (const [w, c] of [[Math.max(2.6, r * 0.5), '#7CCBFF'], [Math.max(1.2, r * 0.22), '#FFFFFF']]) {
        ctx.strokeStyle = c; ctx.lineWidth = w;
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = rot + i * PI / 3, dx = Math.cos(a) * r, dy = Math.sin(a) * r;
          ctx.moveTo(x - dx, y - dy); ctx.lineTo(x + dx, y + dy);
        }
        ctx.stroke();
      }
    },
  };

  // 점들을 잇는 띠의 한쪽 가장자리(진행 방향에 수직으로 off 만큼 비켜난 점)
  function side(pts, i, off) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    return { x: pts[i].x - dy * off, y: pts[i].y + dx * off };
  }
  // 끝으로 갈수록 가늘어지는 띠(공 쪽이 굵다). wob 을 주면 점마다 굵기가 달라진다
  function taper(ctx, pts, w0, grow, wob) {
    const n = pts.length;
    const half = i => pts[i].z * w0 * Math.pow(pts[i].u, grow) * (wob && i < n - 1 ? wob(pts[i]) : 1);
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const q = side(pts, i, half(i)); if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y); }
    for (let i = n - 1; i >= 0; i--) { const q = side(pts, i, -half(i)); ctx.lineTo(q.x, q.y); }
    ctx.closePath();
  }

  // ── 점들을 이어서 그리는 효과 ──
  const PATH = {
    // 불꽃: 붉은 겉불과 노란 속불이 일렁이고 불티가 날린다
    tfire(ctx, pts, t) {
      if (pts.length < 2) return;
      const step = Math.floor(t * 16) % 5;
      const lick = p => 0.72 + 0.56 * rnd(p.k, step); // 점마다 들쭉날쭉한 불길
      ctx.globalAlpha = 0.5; ctx.fillStyle = '#F2553D';
      taper(ctx, pts, 1.3, 0.75, lick); ctx.fill();
      ctx.globalAlpha = 0.85; ctx.fillStyle = '#FF8A3C';
      taper(ctx, pts, 0.9, 1.1, lick); ctx.fill();
      ctx.globalAlpha = 0.95; ctx.fillStyle = '#FFD23F';
      taper(ctx, pts, 0.5, 1.7); ctx.fill();
      for (const p of pts) {
        if (p.k % 2) continue;
        ctx.globalAlpha = Math.min(1, p.u * 1.6) * (0.45 + 0.55 * Math.abs(Math.sin(t * 9 + p.k)));
        ctx.fillStyle = rnd(p.k, 4) < 0.5 ? '#FFD23F' : '#FF8A3C';
        ctx.beginPath();
        ctx.arc(p.x + (rnd(p.k, 2) - 0.5) * p.z * 2.6, p.y - (1 - p.u) * p.z * 2.6 + (rnd(p.k, 3) - 0.5) * p.z * 1.2, p.z * (0.2 + 0.16 * rnd(p.k, 1)), 0, PI * 2);
        ctx.fill();
      }
    },
    // 번개: 지직거리며 꺾이는 줄기
    tzap(ctx, pts, t) {
      if (pts.length < 2) return;
      const step = Math.floor(t * 20);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const line = (w, c, a) => {
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];
          const off = i === pts.length - 1 ? 0 : (rnd(p.k, step % 7) - 0.5) * p.z * 2.6;
          const q = side(pts, i, off);
          if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
        }
        ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke();
      };
      const z = pts[pts.length - 1].z;
      line(Math.max(5, z * 1.2), '#7CCBFF', 0.45);
      line(Math.max(3, z * 0.62), '#FFE45C', 0.95);
      line(Math.max(1.2, z * 0.22), '#FFFFFF', 1);
    },
    // 무지개: 다섯 색 띠
    trbow(ctx, pts) {
      if (pts.length < 2) return;
      const cols = ['#FF6B8B', '#FFB03B', '#FFE45C', '#7CFF9B', '#7CCBFF'];
      ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
      for (let i = 1; i < pts.length; i++) {
        const u = pts[i].u, w = pts[i].z * 0.4;
        ctx.globalAlpha = Math.min(1, u * 1.5) * 0.95;
        ctx.lineWidth = Math.max(1.6, w * 1.15);
        for (let c = 0; c < 5; c++) {
          const off = (c - 2) * w;
          const a = side(pts, i - 1, off * (pts[i - 1].z / pts[i].z)), b = side(pts, i, off);
          ctx.strokeStyle = cols[c];
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
    },
    // 혜성: 길고 푸른 꼬리와 반짝이는 가루
    tcomet(ctx, pts, t) {
      if (pts.length < 2) return;
      ctx.globalAlpha = 0.35; ctx.fillStyle = '#7CCBFF';
      taper(ctx, pts, 1.3, 1.1); ctx.fill();
      ctx.globalAlpha = 0.75; ctx.fillStyle = '#DFF4FF';
      taper(ctx, pts, 0.75, 1.4); ctx.fill();
      ctx.globalAlpha = 0.95; ctx.fillStyle = '#FFFFFF';
      taper(ctx, pts, 0.32, 1.8); ctx.fill();
      for (const p of pts) {
        if (p.k % 3) continue;
        const tw = 0.5 + 0.5 * Math.sin(t * 16 + p.k);
        ctx.globalAlpha = Math.min(1, p.u * 1.6) * tw;
        star(ctx, p.x + (rnd(p.k, 2) - 0.5) * p.z * 3.4, p.y + (rnd(p.k, 3) - 0.5) * p.z * 3.4, p.z * 0.6, t + p.k, 4, 0.3);
        ctx.fillStyle = '#FFFFFF'; ctx.fill();
      }
    },
  };

  /* pts 에는 { x, y, s, k } 가 오래된 것부터 들어 있다. 효과에 맞는 크기(z)와 나이(u)를 붙여서 그린다.
     scale: 장식의 크기 배율(미리보기에서 키울 때) */
  function draw(ctx, id, pts, t, scale, from, total) {
    const e = BY[id];
    if (!e || !pts.length) return;
    // from·total: 더 긴 자취의 한 토막만 그릴 때, 그 토막이 시작하는 자리와 자취 전체의 길이
    const n = pts.length, k = scale || 1, i0 = from || 0, all = total || n;
    for (let i = 0; i < n; i++) { pts[i].u = (i0 + i + 1) / all; pts[i].z = Math.max(4.6, 0.15 * pts[i].s) * k; }
    ctx.save();
    if (e.path) PATH[id](ctx, pts, t);
    else for (let i = 0; i < n; i++) if (pts[i].k % e.every === 0) ONE[id](ctx, pts[i], pts[i].u, t);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // 한 번의 타구가 날아가는 모습(미리보기·아이콘): 왼쪽 아래에서 오른쪽 위로, f(0~1)만큼 날아간 순간.
  // N: 날아가는 길을 몇 토막으로 나누는가(작은 그림일수록 적게), len: 그중 꼬리가 남는 토막 수
  function flight(ctx, W, H, id, t, f, len, scale, k0, N) {
    const at = v => ({ x: W * (0.06 + 0.86 * v), y: H * (0.8 - 0.56 * Math.sin(v * PI * 0.62)) });
    const pts = [];
    const head = Math.round(f * N);
    for (let i = Math.max(0, head - len); i <= head; i++) { const q = at(i / N); pts.push({ x: q.x, y: q.y, s: 40, k: i + (k0 || 0) }); }
    if (id) draw(ctx, id, pts, t, scale);
    else {
      // 효과 없음: 원래 꼬리(색 점)만
      const m = Math.min(pts.length, 9);
      for (let i = 0; i < m; i++) {
        const p = pts[pts.length - m + i], u = (i + 1) / (m + 1);
        ctx.globalAlpha = u * 0.5; ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(p.x, p.y, 3.2 * (scale || 1) * (0.4 + 0.6 * u), 0, PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    const b = at(head / N), r = 4.6 * (scale || 1);
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, PI * 2);
    ctx.fillStyle = '#E6FF4D'; ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.3); ctx.strokeStyle = INK; ctx.stroke();
  }

  function fit(cv) {
    const dpr = Math.min(2, G.devicePixelRatio || 1);
    const w = cv.clientWidth || cv.width, h = cv.clientHeight || cv.height;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  MG.Trail = {
    LIST, has: id => !!BY[id], draw,
    // 고르는 칸에 들어가는 작은 그림(멈춘 한 장면)
    icon(cv, id) {
      const { ctx, w, h } = fit(cv);
      ctx.fillStyle = '#4C8FE6';
      ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.47, 0, PI * 2); ctx.fill();
      ctx.save();
      ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.47, 0, PI * 2); ctx.clip();
      flight(ctx, w, h, id, 0.31, 0.86, 12, w / 60 * 0.82, 0, 14);
      ctx.restore();
    },
    // 미리보기: 공이 되풀이해서 날아간다. t 는 흐른 시간(초)
    preview(cv, id, t) {
      const { ctx, w, h } = fit(cv);
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#5B9BEA'); g.addColorStop(1, '#4585DC');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, h * 0.9); ctx.lineTo(w, h * 0.9); ctx.stroke();
      const cyc = 1.5, ph = (t % cyc) / cyc, n = Math.floor(t / cyc);
      const f = Math.min(1, ph / 0.72);
      // 경기에서처럼 점 사이를 장식 크기의 두 배로 띄운다. 날아간 뒤에는 꼬리가 따라붙으며 사라진다
      const sc = Math.max(1, h / 62), N = Math.max(8, Math.round(0.86 * w / (12 * sc)));
      const len = ph <= 0.72 ? 20 : Math.max(0, Math.round(20 * (1 - (ph - 0.72) / 0.2)));
      if (ph <= 0.72 || len > 0) flight(ctx, w, h, id, t, f, len, sc, n * 50, N);
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
