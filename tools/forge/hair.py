# 머리카락: 두피를 따라 흐르는 안내선을 구해, 올이 그려진 얇은 띠를 겹겹이 얹는다. OUT/hair.npz + OUT/strands.png(올 그림: R 밝기, G 높이, A 비침)
import os, sys, pickle
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy, mh, stage as S
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter
OUT = os.environ['OUT']; d = np.load(f'{OUT}/body.npz'); vt, F, FU, G = pickle.load(open(f'{OUT}/topo.pkl', 'rb')); p = d['pose']; names = list(d['names']); rng = np.random.default_rng(int(os.environ.get('SEED', 7)))
nz = lambda a: a / max(np.linalg.norm(a), 1e-9); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def J(b, tail=False): k = names.index(b); h = np.append(d['tail' if tail else 'head'][k], 1); return (d['M'][k] @ h)[:3] - [0, 0, d['low']]
# 머리 좌표계: 원점은 두 눈 사이, +x 왼쪽, -y 앞, +z 위
eL, eR = J('eye.L'), J('eye.R'); O = (eL + eR) / 2; RX = nz(eL - eR); hd = d['M'][names.index('head')][:3, :3]; RZ = nz(hd @ np.array([0, 0, 1.0])); RY = np.cross(RZ, RX); RZ = np.cross(RX, RY); M = np.stack([RX, RY, RZ], 1); loc = lambda q: (np.asarray(q) - O) @ M; glo = lambda q: np.asarray(q) @ M.T + O
hv = loc(p[:mh.BODY]); sel = [F[k] for k, g in enumerate(G) if g == 'body' and all(hv[i][2] > -0.20 for i in F[k])]
T = BVHTree.FromPolygons([Vector(a) for a in hv], sel)
def near(q): a, n, i, dist = T.find_nearest(Vector(q)); return np.array(a), np.array(n), dist
def outside(q, h):
    a, n, dist = near(q); s = (q - a) @ n
    return (a + n * h, n) if s < h else (np.asarray(q), n)
C = np.array([0, 0.075, 0.035])                                                                                  # 두개골 가운데
def hairline(az):
    """앞이 0도, 옆이 90, 뒤가 180 → 그 방위의 머리 난 끝 높이"""
    a = abs(az); return np.interp(a, [0, 14, 30, 44, 56, 66, 78, 92, 108, 125, 150, 180], [0.079, 0.081, 0.078, 0.064, 0.038, 0.012, -0.004, 0.022, 0.0, -0.045, -0.075, -0.082])
def scalp(az, el):
    a, e = np.radians(az), np.radians(el); dr = np.array([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)]); q = T.ray_cast(Vector(C + dr * 0.4), Vector(-dr), 0.5); return np.array(q[0]), np.array(q[1])
K = np.array([0, 0.168, 0.088])                                                                                  # 묶은 자리
cards = []                                                                                                    # (점들, 겉쪽 방향, 너비, 올 그림 칸)


def grow(root, n, dirf, L, h0, h1, steps=12, keep=True):
    """dirf(q, s, n) → 다음 방향. h: 두피에서 뜨는 높이"""
    P, N = [root + n * h0], [n]; q = P[0].copy()
    for k in range(1, steps):
        s = k / (steps - 1); D = nz(dirf(q, s, N[-1])); q = q + D * L / (steps - 1); h = h0 + (h1 - h0) * np.sin(np.pi * min(1, s * 0.9)); m = N[-1]
        if keep: q, m = outside(q, h)
        P.append(q.copy()); N.append(nz(m * 0.6 + N[-1] * 0.4))
    return np.array(P), np.array(N)
def card(P, N, w, kind, twist=0.0, taper=0.35):
    cards.append((glo(P), N @ M.T, w, kind, twist, taper))


# 1) 앞과 옆: 뒤로 빗어 묶은 자리로
roots = []
for az in np.arange(-128, 129, 6.5):
    top = hairline(az)
    for el in np.arange(-20, 89, 9.5):
        q, n = scalp(az + rng.uniform(-2.5, 2.5), el + rng.uniform(-3, 3))
        if q[2] > top + 0.003 and q[1] < 0.165: roots.append((q, n, az))
for layer, (h, hh, w) in enumerate(((0.002, 0.006, 0.021), (0.006, 0.013, 0.017))):
    for q, n, az in roots:
        if layer and rng.random() < 0.3: continue
        L = np.linalg.norm(K - q) * 1.12 + 0.004; side = np.sign(q[0]) if abs(q[0]) > 0.004 else rng.choice([-1, 1])
        def f(c, s, m, q=q, side=side):
            t = K - c; t = t - m * (t @ m) * 0.9; up = np.array([side * 0.25, 0.15, 0.55]) * (1 - s) ** 2 * (0.7 if q[1] < 0 else 0.15); return nz(t) + up * 0.8
        P, N = grow(q, n, f, L, h + rng.uniform(0, 0.002), hh + rng.uniform(0, 0.004), 11); card(P, N, w * rng.uniform(0.85, 1.2), rng.integers(0, 4) if layer == 0 else rng.integers(2, 6), rng.uniform(-0.12, 0.12), 0.25)
# 2) 뒤: 어깨 아래로 곧게 떨어지는 긴 머리
for az in np.arange(98, 263, 6):
    a = az if az <= 180 else az - 360
    for i, el in enumerate(np.arange(-48, 34, 10)):
        q, n = scalp(a + rng.uniform(-2, 2), el + rng.uniform(-3, 3))
        if q[2] < hairline(a) + 0.002 or q[2] > 0.075: continue
        L = q[2] + 0.36 + rng.uniform(-0.05, 0.03)
        def f(c, s, m, q=q): return np.array([(-c[0] * 0.55) * ss(0.0, 0.5, s) + 0.05 * np.sin(q[0] * 60 + s * 4) * s, 0.30 * (1 - s) ** 1.5 + 0.02 - 0.10 * ss(0.35, 0.7, s), -1.0])
        P, N = grow(q, n, f, L, 0.003 + i * 0.0014, 0.012 + i * 0.002, 15); card(P, N, rng.uniform(0.018, 0.027), rng.integers(0, 5), rng.uniform(-0.25, 0.25), 0.5)
# 3) 묶은 머리: 매듭에서 솟아 뒤로 흐른다
for k in range(46):
    a = rng.uniform(0, 2 * np.pi); r = rng.uniform(0.2, 1) ** 0.5 * 0.014; q = K + np.array([np.cos(a) * r, 0.004, np.sin(a) * r]); n = nz(np.array([np.cos(a), 0.4, np.sin(a) + 0.3]))
    L = rng.uniform(0.34, 0.47)
    def f(c, s, m, a=a): return np.array([np.cos(a) * 0.25 * (1 - s) + 0.10 * np.sin(s * 5 + a), 1.0 * (1 - s) ** 2.2 + 0.05 - 0.12 * ss(0.4, 0.8, s), 0.75 * (1 - s) ** 3 - 1.35 * ss(0.03, 0.4, s) + np.sin(a) * 0.15 * (1 - s)])
    P, N = grow(q, n, f, L, 0.006, 0.02, 15); N = np.array([nz(np.array([c[0] * 2, 0.7, 0.35 * (1 - i / 15)])) * 0.7 + 0.3 * n for i, c in enumerate(P)]); N /= np.linalg.norm(N, axis=1, keepdims=True); card(P, N, rng.uniform(0.016, 0.026), rng.integers(0, 6), rng.uniform(-0.3, 0.3), 0.45)
# 4) 앞머리: 가르마에서 얼굴 옆으로 흘러내리는 가닥
for sgn in (-1, 1):
    for k in range(17):
        u = k / 16; az = sgn * (10 + u * 48 + rng.uniform(-2, 2)); el = np.interp(abs(az), [0, 30, 55], [50, 44, 26]) + rng.uniform(-1, 6); q, n = scalp(az, el); L = rng.uniform(0.13, 0.19) if u < 0.6 else rng.uniform(0.18, 0.27); wv = rng.uniform(0, 6)
        def f(c, s, m, sgn=sgn, u=u, wv=wv): return np.array([sgn * (1.25 * (1 - s) ** 2.4 * (1 - 0.55 * u) - 0.26 * s) + 0.06 * np.sin(s * 5 + wv) * s, -0.62 * (1 - s) ** 2.5 + 0.10 * s, 0.34 * (1 - s) ** 6 - 1.25 * ss(0.03, 0.36, s) - 0.28])
        P, N = grow(q, n, f, L, 0.006, 0.010 + rng.uniform(0, 0.006), 13); card(P, N, rng.uniform(0.010, 0.016), rng.integers(2, 6), rng.uniform(-0.3, 0.3), 0.72)
# 5) 잔머리
for k in range(18):
    az = rng.uniform(-150, 150); q, n = scalp(az, rng.uniform(10, 80))
    if q[2] < hairline(az) + 0.004: continue
    def f(c, s, m): t = K - c; return nz(t - m * (t @ m)) + m * 0.12 + rng.normal(0, 0.13, 3)
    P, N = grow(q, n, f, rng.uniform(0.05, 0.09), 0.007, 0.011, 8); card(P, N, rng.uniform(0.006, 0.011), rng.integers(6, 8), 0, 0.8)

V, Q, UV, TG, NN, SH = [], [], [], [], [], []; AC = 3
for ci, (P, N, w, kind, tw, tp) in enumerate(cards):
    m = len(P); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); b0 = len(V); flip = rng.random() < 0.5; shade = rng.uniform(0.78, 1.12)
    for k in range(m):
        s = k / (m - 1); n = nz(N[k] - t[k] * (N[k] @ t[k])); b = np.cross(t[k], n); a = tw * s * 2; b2 = b * np.cos(a) + n * np.sin(a); n2 = np.cross(b2, t[k]); ww = w * (0.8 + 0.2 * ss(0, 0.15, s)) * (1 - tp * ss(0.45, 1, s))
        for j in range(AC):
            u = j / (AC - 1) - 0.5; V.append(P[k] + b2 * ww * u - n2 * ww * 0.28 * (2 * u) ** 2 * 0.5); uu = (0.5 - u) if flip else (0.5 + u); UV.append(((kind + 0.02 + 0.96 * uu) / 8, 1 - s)); TG.append(t[k]); NN.append(nz(n2 + b2 * u * 1.3)); SH.append(shade)
    for k in range(m - 1):
        for j in range(AC - 1): c = b0 + k * AC + j; Q.append((c, c + 1, c + AC + 1, c + AC))
np.savez(f'{OUT}/hair.npz', v=np.array(V), f=np.array(Q), uv=np.array(UV), t=np.array(TG), n=np.array(NN), shade=np.array(SH), O=O, M=M, K=glo(K))
print('띠', len(cards), '면', len(Q) * 2)
# 두피 물들일 자리(점마다): 머리털 난 곳
az = np.degrees(np.arctan2(hv[:, 0], -(hv[:, 1] - C[1]))); hl = np.array([hairline(a) for a in az]); mask = ss(-0.002, 0.012, hv[:, 2] - hl) * (hv[:, 2] > -0.09); np.save(f'{OUT}/scalp.npy', mask)

# 이마의 띠와 뒤로 늘어뜨린 끈
def loft(r, close=True):
    r = np.array(r); A, B = r.shape[:2]; f = []
    for a in range(A - 1):
        for b in range(B if close else B - 1): c = (b + 1) % B; f.append([a * B + b, a * B + c, (a + 1) * B + c, (a + 1) * B + b])
    return r.reshape(-1, 3), f
R = []; prof = [(-0.5, 0), (-0.46, 1), (-0.2, 1.15), (0.1, 0.95), (0.3, 1.2), (0.46, 1), (0.5, 0), (0.4, -1), (-0.4, -1), (-0.5, 0)]
for a in np.linspace(0, 2 * np.pi, 72, endpoint=False):
    o = np.array([np.sin(a), -np.cos(a), 0]); z = 0.066 + 0.012 * np.sin(a) ** 2 - 0.012 * (1 - np.cos(a)) / 2; row = []; q0 = T.ray_cast(Vector(np.array([0, 0.07, z]) + o * 0.3), Vector(-o), 0.4); r0 = np.linalg.norm((np.array(q0[0]) - [0, 0.07, z])[:2])
    for u, k in prof: row.append(np.array([0, 0.07, z]) + o * (r0 + 0.0065 + 0.007 * ss(0.5, 1.4, min(a, 2 * np.pi - a)) + 0.0016 * k - 0.02 * u * ss(-0.5, 1, np.cos(a)) * 0.6) + np.array([0, 0, 0.026 * u]))
    R.append(row)
R.append(R[0]); bv, bf = loft(R, False); L = [(bv, bf)]; kb = np.mean(R[36], 0)
for j, sx in enumerate((-1, 1)):
    row = []
    for s_ in np.linspace(0, 1, 40):
        c = kb + np.array([sx * (0.008 + 0.035 * s_) + 0.012 * np.sin(s_ * 7 + j), 0.012 + 0.05 * np.sin(np.pi * min(1, s_ * 1.1)) * (1 - 0.3 * s_) + 0.012 * np.sin(s_ * 9 + j * 2), -s_ * (0.36 + 0.05 * j)]); a = 0.5 * np.sin(s_ * 5 + j * 2); b = np.array([np.cos(a), np.sin(a), 0]); w = 0.024 * (0.5 + 0.5 * ss(0, 0.2, s_)); n = np.array([-np.sin(a), np.cos(a), 0]); row.append([c + b * w * u + n * 0.0011 * k for u, k in ((-0.5, 0), (-0.2, 1), (0.2, 1), (0.5, 0), (0.2, -1), (-0.2, -1))])
    L.append(loft(row))
L.append(loft([[kb + np.array([np.cos(b) * 0.013 * np.sin(k) ** 0.7, 0.006 + np.sin(b) * 0.008 * np.sin(k) ** 0.7, np.cos(k) * 0.017]) for b in np.linspace(0, 2 * np.pi, 12, endpoint=False)] for k in np.linspace(0.02, np.pi - 0.02, 10)]))
V2, Q2, n2 = [], [], 0
for a, b in L: V2.append(glo(a)); Q2 += [[i + n2 for i in q] for q in b]; n2 += len(a)
pickle.dump((np.concatenate(V2), Q2), open(f'{OUT}/headband.pkl', 'wb'))

# 올 그림
W, H, SSA = 1024, 1024, 2; cw = W // 8 * SSA; val = np.zeros((H * SSA, W * SSA), np.float32); al = np.zeros_like(val); hgt = np.zeros_like(val)
cnt = [150, 135, 120, 100, 78, 58, 34, 20]
for kind in range(8):
    order = np.sort(rng.random(cnt[kind]))
    for i, z in enumerate(order):
        x0 = rng.uniform(0.05, 0.95); x0 = 0.5 + (x0 - 0.5) * (1 if kind < 5 else 0.8); amp = rng.uniform(0, 0.05); ph = rng.uniform(0, 6); conv = rng.uniform(0.25, 0.75); end = 1 - (rng.uniform(0, 0.16) if kind < 4 else rng.uniform(0, 0.45)); beg = 0 if kind < 6 else rng.uniform(0, 0.08); wd = rng.uniform(1.6, 4.2) * SSA * (1 if kind < 6 else 0.7)
        t = np.linspace(beg, end, 90); x = x0 + amp * np.sin(t * 5 + ph) + (0.5 - x0) * conv * ss(0.55, 1.05, t); y = t * (H * SSA - 1); v = 0.35 + 0.65 * z * rng.uniform(0.7, 1); im = Image.new('L', (cw, H * SSA)); g = ImageDraw.Draw(im)
        for k in range(len(t) - 1): g.line([(x[k] * cw, y[k]), (x[k + 1] * cw, y[k + 1])], fill=255, width=max(1, int(round(wd * (1 - 0.75 * ss(0.7, 1, (t[k] - beg) / (end - beg)))))))
        a = np.asarray(im, np.float32) / 255; s = slice(kind * cw, (kind + 1) * cw); al[:, s] = np.maximum(al[:, s], a); val[:, s] = np.where(a > 0.5, v, val[:, s]); hgt[:, s] = np.where(a > 0.5, z, hgt[:, s])
dn = lambda a: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS))
cov = al.reshape(H, SSA, W, SSA).mean((1, 3)); fil = np.asarray(Image.fromarray((val * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).resize((W, H), Image.BILINEAR))
vv = np.where(cov > 0.4, dn(val), fil * 0.8).astype(np.uint8); Image.fromarray(np.dstack([vv, dn(hgt), vv, (cov * 255).astype(np.uint8)]), 'RGBA').save(f'{OUT}/strands.png')
