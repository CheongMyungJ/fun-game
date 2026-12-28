// 구운 옷(wear.js)으로 차림을 짓는다. buildBody(body.js)가 부르며, 장식(outfits.js 들)이 쓰는 겉면(ctx.torso·legs·arms·coat·skirt)도 여기서 만든다
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { Fit } from './wear.js';
import { shade, mix, colRGB } from './util.js';
const SIDES = [['L', 1], ['R', -1]], CLOTH = 0.2, SILK = 0.4, HIDE = 0.6, LACQ = 0.8, METAL = 1;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// o: { F 체격, PT 부위 막대, part 물들임 표시, top2, bz, neck 살빛 목, bare(L) 맨팔을 짓는 일, hidden 긴 치마 }
export function dress(B, ctx, o) {
  const { s, rig, d, L, K, fem } = ctx, { F, PT, part, top2, bz } = o, hero = s.frame === 'hero', fit = ctx.fit = new Fit({ fem, d, L, K, kr: F.k, PT, hero, rig });
  const top = s.coat, silk = s.fabric === 'silk' ? SILK : CLOTH, skin = s.skin, far = !!s.far, put = (name, q) => fit.put(B, name, { far, ...q }), both = (name, q) => { for (const [Ln, sx] of SIDES) put(name + 'L', { ...(typeof q === 'function' ? q(Ln, sx) : q), mirror: sx < 0 }); };
  const kind = (Ln) => (typeof s.sleeve === 'object' ? s.sleeve[Ln] : s.sleeve) || 'narrow', long = s.coatLen > 0.5, skirt = !!s.skirt, [belt0, belt1] = fit.belt;

  const hemY = fem ? 1.243 : 1.28, up = 0, plate = s.plate && !skirt ? { y: 1, at: [fit.refY(L.yC + s.plate) + 0.004], col: [null, true] } : null, short = skirt ? { y: 1, at: [hemY - 0.006], col: [null, true] } : plate;
  // ---- 저고리와 소매. x: 0 몸통, 0~0.5 위팔, 0.5~1 아래팔
  const cutAt = (k) => (k === 'wide' ? 0.22 : 2), st = s.stripes, armCol = (k) => (k === 'striped' ? [[0.16, ...st.map((_, i) => lerp(0.16, 0.8, (i + 1) / st.length)).slice(0, -1)], [true, ...st]] : k === 'bare' ? [[0.112, 0.13], [true, shade(top, -0.07), null]] : [[cutAt(k)], [true, null]]);
  { const kl = kind('L'), kr = kind('R'); for (const [half, k] of kl === kr ? [[0, kl]] : [[1, kl], [-1, kr]]) { const [at, col] = armCol(k); put('top', { col: top, trim: s.pattern || top2, mat: silk, half, layer: up, bands: { arm: 1, from: skirt ? hemY : 0, at: [0, ...at], col: [null, ...col] } }); } }
  // ---- 목과 가슴께 살, 속저고리, 깃, 동정
  { const nr = 0.047 * F.nk * (PT.neck || 1) * (ctx.sk.map ? 0.46 : 0.8), cz = -0.04; part(null); put('throat', { col: skin, plain: true, line: false, map: (p) => { const t = smooth((p.y - L.yN + (ctx.sk.map ? 0.062 : 0.05)) / 0.045); if (t <= 0) return; const z = p.z - cz, l = Math.hypot(p.x, z) || 1, r = lerp(l, Math.min(l, nr), t); p.x *= r / l; p.z = cz + (z * r) / l; if (p.y > L.yN) p.y = L.yN + (p.y - L.yN) * 0.3; } }); }
  part('body');
  if (s.collar && s.trim) {
    const dj = s.dongjeong === undefined ? '#fbfaf5' : s.dongjeong, c = s.trim, q = { mat: silk, line: false, bands: short };
    if (s.collar !== 'round') put('inner', { col: '#f4f1ea', ...q, layer: up + 1.2 });
    put('collar', { col: c, trim: s.trim2 || c, ...q, layer: up + 2.4 }); if (dj) put('dong', { col: dj, ...q, layer: up + 3 });
  } else put('inner', { col: s.trim || shade(top, 0.08), mat: CLOTH, line: false, bands: short, layer: up + 2.2 });

  // ---- 바지와 신
  part('leg');
  const yC = L.yH - d.legDrop - d.thigh - (d.shin - d.ankle) * (fem ? 0.2 : 0.21), hi = s.bootTop || s.legWrap, tint = long ? shade(s.coatSkirt || top2, -0.03) : null, cover = skirt ? 0 : s.coatLen > 0 ? L.yW - s.coatLen - 0.05 : 0, under = skirt && (s.skirtLen ?? 0.9) > 0.6, pants = under ? s.under || '#f4f0e6' : s.pants, thigh = !!tint;
  put(hi ? 'breech' : 'pants', { col: pants, mat: CLOTH, bands: under ? { at: [clamp((L.yC - skirtLen(s, L) + 0.3) / 1.2, 0.2, 0.7)], col: [true, null] } : thigh ? { at: [0.46], col: [true, tint] } : null, map: (p) => { const k = (hi ? lerp(0.8, 1, smooth((p.y - yC) / 0.035)) : 1) * lerp(1, 0.84, cover ? smooth((p.y - cover) / 0.05) : 0), x = Math.sign(p.x) * d.hipW * smooth((L.yH - 0.03 - p.y) / 0.06); if (k < 1) { p.x = x + (p.x - x) * k; p.z *= k; } } });
  part('leg');
  const boot = s.boots, wrap = s.legWrap && !s.bootTop, bh = d.shin * 0.8;
  both('boot', { col: boot, trim: s.bootTrim || shade(boot, 0.12), mat: HIDE, bands: hi ? (wrap ? { at: [0.19], col: [true, null] } : null) : { at: [0.215], col: [true, null] } }); if (wrap) both('boot', { col: s.legWrap, trim: s.legWrap, mat: CLOTH, bands: { at: [0.19], col: [null, true] } });
  both('sole', { col: s.sole || mix(boot, '#cbb894', 0.45), mat: HIDE });
  if (hi) { both('cuff', { col: s.bootTrim || (wrap ? s.legWrap : shade(boot, 0.09)), mat: wrap ? CLOTH : HIDE, layer: 1.2 }); both('bstrap', { col: s.bootStrap || (wrap ? shade(s.legWrap, -0.12) : shade(boot, -0.07, 0.6)), trim: s.bootTrim || '#c9b48a', mat: HIDE, line: false, layer: 1 }); }
  for (const [Ln, sx] of SIDES) ctx.legs[Ln] = fit.surf(hi ? ['breech', 'boot'] : 'pants', { mirror: sx < 0 });

  // 저고리 밑단 위로 올라간 치마 말기는 저고리 속으로 더 밀어 넣는다(밑단이 톱니처럼 뚫리지 않게)
  const tucked = (f, y) => (p) => { f(p); const k = smooth((p.y - y + 0.004) / 0.012); if (k > 0) { const l = Math.hypot(p.x, p.z) || 1, g = 1 - (k * 0.012) / l; p.x *= g; p.z *= g; } };
  const off = fit.clear(ctx.legs.L, long || skirt ? 0.01 : 0.007, long || skirt);

  // ---- 자락과 치마: 앞자락은 들어 올린 허벅지를 바로 따라가야 다리가 옷을 뚫지 않는다
  part('body');
  const follow = (topY, len, fol) => (p) => {
    if (p.y > topY) { const S = ctx.torso ||= fit.surf('torso'); return S.weights(S.atY(p.y)); }   // 허리 위는 몸통을 그대로 따라간다
    const t = clamp((topY - p.y) / len, 0, 1), front = len > 0.5 ? clamp(p.z / 0.06, 0, 1) : 0, k = lerp(fol, 0.9, front) * smooth(t * lerp(1.15, 1.9, front)) * (p.z < 0 && len < 0.5 ? 0.8 : 1);
    if (k < 0.01) return { hips: 1 }; const l = clamp(0.5 + p.x / 0.15, 0, 1); return { hips: 1 - k, legL: k * l, legR: k * (1 - l) };
  };
  const J = fit.J, big = hero ? 1.08 : 1, hem = (name, len, flare, y0 = belt0, y1 = belt1, w = 0.86 * big) => {
    const H = { tail: fem ? 0.462 : 0.436, robe: fem ? 0.797 : 0.818, chima: fem ? 1.236 : 1.276 }[name], ky = len / H, hipK = (0.55 + 0.45 * (K.hip / F.k.hip)) * w;
    return (x, y, z, e, out) => { const t = clamp((y0 - y) / H, -0.05, 1), k = hipK * lerp(1, flare, smooth(t * 1.2)), b = bz * (1 - t); return out.set(x * k, y1 - (y0 - y) * ky, (z + 0.0) * k - 0.004 + b * (z > 0 ? 1 : 0.2)); };
  };
  if (skirt) {
    const y0 = fem ? 1.277 : 1.316, hg = fit.mapY(hemY), y1 = Math.max(L.yC + 0.004, hg + 0.03), len = skirtLen(s, L), warp = hem('chima', len, (s.skirtFlare ?? 0.32) / 0.31, y0, y1, 0.86), c = colRGB(s.skirt), c2 = colRGB(shade(s.skirt, -0.05, 0.6)), skn = follow(L.yH + 0.02, len - (y1 - L.yH), 0.62);
    put('chima', { col: s.skirt, trim: s.hem || shade(s.skirt, 0.07), mat: s.fabric === 'cotton' ? CLOTH : SILK, warp, off, skin: skn, map: tucked(fit.within((ctx.torso ||= fit.surf('torso')), hg - 0.012, 0.06, 0.009), hg), colAt: (p, x) => [lerp(c[0], c2[0], x), lerp(c[1], c2[1], x), lerp(c[2], c2[2], x)] });
    ctx.skirt = fit.surf('chima', { warp, off, skin: skn });
    if (s.apron) apron(B, ctx);
  } else if (s.coatLen > 0) {
    const name = long ? 'robe' : 'tail', warp = hem(name, s.coatLen + 0.02, long ? s.coatFlare / 0.3 : clamp(s.coatFlare / 0.21, 0.9, 1.25)), c = s.coatSkirt || top2, skn = follow(L.yW - 0.03, s.coatLen, long ? 0.72 : 0.78), cc = colRGB(c), c2 = colRGB(shade(c, -0.05, 0.6));
    const tuck = s.sash ? fit.within((ctx.torso ||= fit.surf('torso')), belt1 - 0.035, 0.05, -0.003) : null;
    ctx.overCoat = (q) => put(name, { mat: silk, warp, off, skin: skn, map: tuck, ...q });   // 자락과 똑같은 주름의 덧자락(쾌자, 앞치마 …)
    put(name, { col: c, trim: s.hem || shade(c, 0.07), mat: silk, warp, off, skin: skn, map: tuck, colAt: s.coatPattern ? (p, x) => { const q = s.coatPattern(Math.atan2(p.z, p.x), 1 - x); return q ? colRGB(q) : null; } : (p, x) => [lerp(cc[0], c2[0], x), lerp(cc[1], c2[1], x), lerp(cc[2], c2[2], x)] });
    ctx.coat = fit.surf(name, { warp, off, skin: skn });
  }
  if (s.ribbon) { B.layer = 5; ribbon(B, ctx); B.layer = 0; }
  // ---- 허리띠와 늘어진 끈
  if (s.sash && !skirt) {         // 치마는 저고리 바로 밑에서 여미므로 허리띠를 매지 않는다
    put('sash', { col: s.sash, trim: shade(s.sash, 0.08), mat: SILK, layer: 4.2 });
    if (s.belt) put('belt', { col: s.belt, trim: shade(s.belt, 0.1), mat: HIDE, layer: 5 });
    if (s.brass) put('brass', { col: s.brass, trim: shade(s.brass, 0.12), mat: METAL, layer: 5.5 });
    if (s.sashTails !== 0) { const l = (s.sashLen || 0.3) / 0.52, b = rig.world[rig.index.sash]; put('tails', { col: s.sash, trim: s.sashEnd || s.hem || shade(s.sash, 0.1), mat: SILK, map: (p) => { const y = belt1; if (p.y < y) p.y = y + (p.y - y) * l; p.x += b.x - 0.1; }, skin: (p, x) => (x < 0.06 ? { hips: 1 } : { sash: smooth(x / 0.22), hips: 1 - smooth(x / 0.22) }) }); }
  }
  // ---- 소매 자락, 토시, 어깨 갑옷
  for (const [Ln, sx] of SIDES) {
    const k = kind(Ln), mirror = sx < 0; part('body');
    if (k === 'bare') { ctx.arms[Ln] = bareArm(B, ctx, Ln, sx, 0.94 * PT.arm); continue; }
    if (k === 'wide') {
      put('wide', { line: false, col: top, trim: s.cuff || s.trim || top2, mat: silk, mirror, src: (v) => fit.join(v, 0.22, 0.42), skin: (p, x) => (x > 0.02 ? { ['sleeve' + Ln]: smooth(x) * 0.9, ['fore' + Ln]: 1 - smooth(x) * 0.9 } : null), bands: st ? { y: 1, at: st.slice(1).map((_, i) => lerp(0.93, 1.24, (i + 1) / st.length)), col: [...st].reverse() } : null });
      // 짧은 덧소매의 끝동: 저고리 소매가 끝나는 자리를 두른다
      cuffRing(B, ctx, sx, 0.22, 0.017, s.armband || s.trim || top2, silk);
    } else if (k !== 'striped') {
      const br = s.bracer || top2, plain = s.bracer === top || s.bracer === undefined;
      put('bracerL', { col: br, trim: s.bracerTrim || shade(br, 0.12), mat: plain ? CLOTH : HIDE, mirror, layer: 1.2 }); if (!plain) put('strapL', { col: s.bracerTrim || shade(br, -0.1), trim: s.bracerTrim || shade(br, 0.2), mat: HIDE, mirror, line: false, layer: 1.8 });
      if (s.vamb) put('vambL', { col: s.vamb, trim: shade(s.vamb, 0.1), mat: METAL, mirror });
    }
    ctx.arms[Ln] = fit.surf('arm', { mirror });
  }
  if (s.lam) for (const Ln of [].concat(s.lam.side || ['L', 'R'])) { const mirror = Ln === 'R'; put('lamL', { col: s.lam.col, trim: s.lam.cord || '#c23a32', mat: s.lam.metal ? METAL : LACQ, mirror }); put('yokeL', { col: s.lam.yoke || shade(s.lam.col, -0.04), trim: s.lam.cord || '#c23a32', mat: HIDE, mirror }); }
  ctx.torso ||= fit.surf('torso'); ctx.overTop = (q) => put('top', { mat: silk, line: false, ...q });
}
// 위팔을 두르는 띠. at: 소매를 따라 잰 자리, h: 너비
function cuffRing(B, ctx, sx, at, h, col, mat) {
  const { fit, rig } = ctx, N = 40, q = new Vector3(), pos = [], idx = [], bone = 'arm' + (sx < 0 ? 'R' : 'L'), o = rig.world[rig.index[bone]];
  const c0 = fit.sleeveAt(at), P = [[-0.5, 1.02], [-0.46, 1.075], [0, 1.09], [0.46, 1.085], [0.5, 1.03], [0.42, 0.9]];
  for (let i = 0; i < N; i++) for (const [v, k] of P) { const e = c0(i / N, k, v * h, q); pos.push(e.x * sx - o.x, e.y - o.y, e.z - o.z); }
  for (let i = 0; i < N; i++) for (let j = 0; j < P.length - 1; j++) { const a = i * P.length + j, b = ((i + 1) % N) * P.length + j; sx > 0 ? idx.push(a, a + 1, b, a + 1, b + 1, b) : idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); B.mat = mat; B.add(g, col, { bone, line: false }); B.mat = 0;
}
// 긴 치마는 발목께까지 내려온다
const skirtLen = (s, L) => { const l = s.skirtLen ?? 0.95; return Math.min(l > 0.8 ? 0.8 + (l - 0.8) * 1.9 : l, L.yC - 0.1); };
// 손: 손 본에 붙는다
export function dressHands(B, ctx, Ln, col) {
  const { s, fit } = ctx, q = { col, plain: !s.gloves, mat: HIDE, mirror: Ln === 'R', far: !!s.far }, k = (s.hands && s.hands[Ln]) || 'open';
  if (k === 'both') { fit.put(B, 'handO', { ...q, bone: 'handO' + Ln }); fit.put(B, 'handG', { ...q, bone: 'handG' + Ln }); } else fit.put(B, k === 'grip' ? 'handG' : 'handO', { ...q, bone: 'hand' + Ln });
}
// 고름(여성 저고리의 긴 리본): 두 고리와 두 가닥
function ribbon(B, ctx) {
  const { s, L, d, fit } = ctx, S = ctx.torso ||= fit.surf('torso'), V = new Vector3(), p = S.point((104 * Math.PI) / 180, S.atY(L.yC + 0.066)); p.z += 0.006; const c = s.ribbon, c2 = shade(c, -0.05), W = (y) => (y > L.yC ? { chest: 1 } : y > L.yW ? { chest: 0.5, spine: 0.5 } : { spine: 0.6, hips: 0.4 });
  // 고름은 가슴과 치마의 겉을 타고 내려온다: 그 높이에서 가장 튀어나온 자리보다 늘 조금 앞
  const T = ctx.skirt || ctx.coat, belt = s.sash && !ctx.skirt ? 0.02 : 0, face = (x, y) => { let z = -9; for (const Q of T && y < L.yC + 0.03 ? [S, T] : [S]) { const f = Q.atY(y); if (f > Q.n - 1 || f < 0) continue; for (let a = 55; a <= 125; a += 5) { Q.point((a * Math.PI) / 180, f, V); if (Math.abs(V.x - x) < 0.03) z = Math.max(z, V.z); } } return z + belt * smooth((fit.belt[1] + 0.03 - y) / 0.03); };
  for (const [dx, len, cc] of [[-0.028, 0.34, c], [0.03, 0.27, c2]]) { let z0 = -9; B.sweep([0, 0.1, 0.22, 0.35, 0.5, 0.65, 0.82, 1].map((t) => { const x = p.x + dx * t + Math.sin(t * 5) * 0.004, y = p.y - len * t; z0 = Math.max(p.z + 0.006 + 0.012 * Math.sin(t * 2.6), face(x, y) + 0.011, z0 - 0.012); return { p: [x, y, z0], rx: lerp(0.0085, 0.017, Math.min(1, t * 2.4)), rz: 0.003, col: cc, w: W(y) }; }), { seg: 8, ref: [0, 0, 1], capEnd: 'flat' }); }
  for (const [sx, l, cc] of [[1, 0.075, c], [-1, 0.05, c2]]) B.sweep([0, 0.3, 0.7, 1].map((t) => ({ p: [p.x + sx * l * t, p.y - 0.004 + Math.sin(t * Math.PI) * 0.006 - 0.012 * t, p.z + 0.007 + 0.006 * Math.sin(t * Math.PI)], rx: lerp(0.007, 0.0145, Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62)), rz: 0.0055, col: cc, w: { chest: 1 } })), { seg: 8, ref: [0, 0, 1], capEnd: 'round', capLen: 0.003 });
  B.orb(0.0115, c, { bone: 'chest', pos: [p.x, p.y - L.yC, p.z + 0.009], scale: [1.15, 1.1, 0.75] }, 9, 7);
}
function apron(B, ctx) {
  const { s, d } = ctx, S = ctx.skirt, top = S.n - 1.2, a = (t) => lerp(34, 44, t), N = 8, l = [], r = [], D = Math.PI / 180;
  for (let i = 0; i < N; i++) { const t = i / (N - 1), f = lerp(top, S.n * 0.36, t); l.push([(90 - a(t)) * D, f]); r.push([(90 + a(t)) * D, f]); }
  B.gore(S, l, r, s.apron, { lift: 0.017, nu: 18 }); for (const e of [l, r]) B.band(S, e, 0.008, shade(s.apron, -0.08), { lift: 0.0185, sub: 1, line: false });
  B.band(S, Array.from({ length: 25 }, (_, i) => [(i / 24) * Math.PI * 2, top]), 0.026, shade(s.apron, -0.03), { lift: 0.012, sub: 1, line: false });
}
// 맨팔: 세모근, 위팔, 팔꿈치, 아래팔로 이어지는 살
function bareArm(B, ctx, Ln, sx, m) {
  const { s, d, L, K } = ctx, k = m * K.limb, ySh = L.ySh, yEl = ySh - d.upperArm, yWr = yEl - d.foreArm, top = s.coat, sk = s.skin, br = s.bracer, x = sx * d.shoulderW;
  const pts = [[ySh - 0.03, 0.046, 0.05, sk, -0.006], [ySh - 0.075, 0.0475, 0.051], [ySh - 0.13, 0.0455, 0.049], [yEl + 0.06, 0.0405, 0.043], [yEl + 0.02, 0.0365, 0.039], [yEl - 0.015, 0.037, 0.04], [yEl - 0.055, 0.041, 0.0425], [yEl - 0.11, 0.0385, 0.04], [yWr + 0.075, 0.032, 0.034], ...(br ? [[yWr + 0.075, 0.036, 0.038, br]] : []), [yWr + 0.012, br ? 0.031 : 0.0265, br ? 0.034 : 0.031]];
  const w = (y) => { const c = 0.5 * smooth((y - ySh + 0.07) / 0.07), t = clamp((y - yEl + 0.055) / 0.11, 0, 1); return c > 0.01 ? { chest: c, ['arm' + Ln]: 1 - c } : { ['fore' + Ln]: 1 - t, ['arm' + Ln]: t }; };
  return B.sweep(pts.map((q) => ({ p: [x + sx * (q[4] || 0), q[0], 0], rx: q[1] * k, rz: q[2] * k, col: q[3], w: w(q[0]) })), { seg: 18, capStart: 'round', capLen: 0.01, capEnd: 'flat' });
}
