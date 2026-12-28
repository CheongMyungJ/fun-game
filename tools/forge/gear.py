# 깃·띠·팔보호대·어깨갑옷·장화·칼. 옷감 계산이 끝난 옷 위에 얹는다. 결과는 OUT/gear.pkl: {이름: (v, f, 재질, 부가값)}
import os, sys, pickle
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy, bmesh, mh, stage as S
from mathutils.bvhtree import BVHTree
from mathutils import Vector
OUT = os.environ['OUT']; d = np.load(f'{OUT}/body.npz'); vt, F, FU, G = pickle.load(open(f'{OUT}/topo.pkl', 'rb')); p = d['pose']; names = list(d['names']); W = d['W']
coat, skirt = np.load(f'{OUT}/coat.npz'), np.load(f'{OUT}/skirt.npz'); parts = {}
nz = lambda a: a / max(np.linalg.norm(a), 1e-9); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def J(b, tail=False): k = names.index(b); h = np.append(d['tail' if tail else 'head'][k], 1); return (d['M'][k] @ h)[:3] - [0, 0, d['low']]
tree = lambda v, f: BVHTree.FromPolygons([Vector(a) for a in v], [list(map(int, q)) for q in f])
Tc, Ts = tree(coat['v'], coat['f']), tree(skirt['v'], skirt['f'])
Tt = tree(coat['v'], coat['f'][coat['arm'][coat['f']].mean(1) < 0.4])                                          # 팔을 뺀 몸통
Tb = tree(p[:mh.BODY], [F[k] for k, g in enumerate(G) if g == 'body'])


def hit(trees, o, dr, far=2.0):
    best = None
    for t in trees:
        q, n, i, dist = t.ray_cast(Vector(o), Vector(dr), far)
        if q is not None and (best is None or dist < best[2]): best = (np.array(q), np.array(n), dist)
    return best


def loft(rings, close=True, cap=False):
    """rings: (M, N, 3) → 이어 붙인 면. close: 고리를 닫는다"""
    r = np.array(rings); M, N = r.shape[:2]; f = []; n2 = N if close else N - 1
    for a in range(M - 1):
        for b in range(n2): c = (b + 1) % N; f.append([a * N + b, a * N + c, (a + 1) * N + c, (a + 1) * N + b])
    if cap: f += [list(range(N))[::-1], [(M - 1) * N + b for b in range(N)]]
    return r.reshape(-1, 3), f


def add(name, v, f, mat, sub=0, **x):
    v = np.array(v); f = [list(map(int, q)) for q in f]
    if sub:
        o = S.mesh('t', v, f); m = o.modifiers.new('s', 'SUBSURF'); m.levels = sub; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s'); v = S.verts(o); f = [list(a.vertices) for a in o.data.polygons]; bpy.data.objects.remove(o)
    parts[name] = (v, f, mat, x)


def merge(L):
    V, Q, n = [], [], 0
    for v, f in L: V.append(np.array(v)); Q += [[a + n for a in q] for q in f]; n += len(v)
    return np.concatenate(V), Q


def smooth(a, k, loop=False):
    a = np.array(a, float)
    for _ in range(k):
        b = (np.roll(a, 1, 0) + np.roll(a, -1, 0)) / 2 if loop else np.concatenate([a[:1], (a[:-2] + a[2:]) / 2, a[-1:]]); a = a * 0.5 + b * 0.5
    return a


def spline(P, n):
    P = np.array(P, float); t = np.append(0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))); u = np.linspace(0, t[-1], n); q = np.stack([np.interp(u, t, P[:, k]) for k in range(3)], 1); return smooth(q, max(2, n // 14))


def band(path, trees, width, thick, lift, side=0.0, out=None, probe=0.12, prof=7, end=0.0):
    """겉면을 따라 눕는 띠. side: 띠 너비 방향의 치우침(-0.5..0.5)"""
    P = np.array(path); T = np.gradient(P, axis=0); rings = []; NN = []
    for q, t in zip(P, T):
        o = out(q); h = hit(trees, q + o * probe, -o, probe * 2.2); n = h[1] if h and h[1] @ o > 0 else (-h[1] if h else o); NN.append(nz(n * 0.5 + o * 0.5))
    NN = smooth(NN, 6)
    for k, (q, t) in enumerate(zip(P, T)):
        n = nz(NN[k]); b = nz(np.cross(n, nz(t))); w = width * (1 - end * ss(len(P) * 0.8, len(P), k)); row = []
        for u in np.linspace(-0.5, 0.5, prof):
            c = q + b * w * (u + side); h = hit(trees, c + n * 0.06, -n, 0.12); c = h[0] if h else c; row.append(c + n * (lift + thick * (1 - (2 * abs(u)) ** 6)))
        for u in np.linspace(0.5, -0.5, 3): row.append(q + b * w * (u + side) * 0.98 + n * (lift - 0.001) if False else row[int(round((u + 0.5) * (prof - 1)))] - n * thick * 0.9)
        rings.append(row)
    R = np.array(rings)
    for _ in range(3): R[1:-1] = R[1:-1] * 0.5 + (R[:-2] + R[2:]) * 0.25
    return loft(R, True, True)


# ── 깃 ─────────────────────────────────────────────
neck = J('neck01'); ZT, ZC, ZB, XT, XB = 1.578, 1.40, 1.10, 0.078, -0.13
def vline(z, zt=ZT, xt=XT, zc=ZC): return xt * (z - zc) / (zt - zc)
front = lambda q: np.array([0.0, -1, 0.15])
def neckpath(sgn, zend, zt=ZT, xt=XT, zc=ZC, lift=0.0):
    P = []
    for a in np.linspace(90, 200 if sgn < 0 else -20, 9): r = np.radians(a); P.append([neck[0] + np.cos(r) * 0.078, neck[1] + 0.012 + np.sin(r) * 0.074, zt + 0.022 - 0.016 * abs(a - 90) / 110 + lift])
    for z in np.linspace(zt - 0.012, zend, 26):
        x = sgn * vline(z, zt, xt, zc); h = hit([Tc], (x, -0.6, z), (0, 1, 0), 0.9); P.append(h[0] if h else [x, -0.1, z])
    return spline(P, 90)
def neckout(q):
    c = np.array([neck[0], neck[1] + 0.012, 0]); r = np.array([q[0], q[1], 0]) - c; r = nz(r); k = ss(ZT + 0.005, ZT - 0.05, q[2]); return nz(r * (1 - k) + np.array([q[0] * 1.5, -1, 0.1]) * k + np.array([0, 0, 0.35]) * (1 - k))
CP = {}
def keep(name, path, side):
    P = np.array(path); T = np.gradient(P, axis=0); L = np.append(0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))); B = []
    for q, t in zip(P, T): o = neckout(q); h = hit([Tc], q + o * 0.12, -o, 0.26); n = h[1] if h and h[1] @ o > 0 else o; B.append(nz(np.cross(nz(n * 0.5 + o * 0.5), nz(t))))
    CP[name] = np.c_[P + np.array(B) * 0.05 * side, L, np.array(B)]
v, f = band(neckpath(1, ZB), [Tc], 0.05, 0.0035, 0.004, 0.42, neckout); add('collar', v, f, 'trim', 1); keep('collar', neckpath(1, ZB), 0.42)
v, f = band(neckpath(-1, ZC - 0.03), [Tc], 0.05, 0.003, 0.001, -0.42, neckout); add('collar2', v, f, 'trim', 1); keep('collar2', neckpath(-1, ZC - 0.03), -0.42); np.savez(f'{OUT}/collar.npz', **CP)
v, f = band(neckpath(1, ZB + 0.12), [Tc], 0.017, 0.0022, 0.0078, 0.06, neckout); add('dong', v, f, 'white', 1)
v, f = band(neckpath(-1, ZC + 0.0), [Tc], 0.017, 0.0022, 0.0045, -0.06, neckout); add('dong2', v, f, 'white', 1)
# 속옷 깃
v, f = band(neckpath(1, 1.40, 1.584, 0.066, 1.455), [Tb], 0.034, 0.003, 0.006, 0.3, neckout); add('inner', v, f, 'white', 1)
v, f = band(neckpath(-1, 1.43, 1.584, 0.066, 1.455), [Tb], 0.034, 0.003, 0.004, -0.3, neckout); add('inner2', v, f, 'white', 1)

# ── 허리 ────────────────────────────────────────────
def waist(z, n=96, tilt=0.0, trees=(Tt, Ts)):
    P = []
    for a in np.linspace(0, 2 * np.pi, n, endpoint=False):
        o = np.array([np.cos(a), np.sin(a), 0]); zz = z + tilt * np.sin(a); h = hit(trees, np.array([0, 0, zz]) + o * 0.5, -o, 0.5); P.append(np.linalg.norm(h[0][:2]) if h else 0.15)
    r = smooth(P, 14, True); a = np.linspace(0, 2 * np.pi, n, endpoint=False); return np.stack([np.cos(a) * r, np.sin(a) * r, z + tilt * np.sin(a)], 1)
def girdle(z, h, th, lift, tilt=0.0, prof=None, n=96):
    prof = prof or [(-0.5, 0), (-0.47, 0.8), (-0.3, 1), (0, 1), (0.3, 1), (0.47, 0.8), (0.5, 0), (0.45, -0.6), (-0.45, -0.6)]; R = []
    base = [waist(z + u * h, n, tilt) for u, _ in prof]; m = np.max([np.linalg.norm(b[:, :2], axis=1) for b in base], axis=0) * 0.6 + np.mean([np.linalg.norm(b[:, :2], axis=1) for b in base], axis=0) * 0.4
    for (u, k), b in zip(prof, base): q = b.copy(); r = np.linalg.norm(b[:, :2], axis=1); q[:, :2] *= ((m * 0.7 + r * 0.3 + lift + th * k) / r)[:, None]; R.append(q)
    v = np.array(R); return loft(np.concatenate([v, v[:1]]))
folds = [(-0.5, -0.4)] + [(u, 0.75 + 0.35 * np.sin(u * 24 + 1) + 0.12 * np.sin(u * 53)) for u in np.linspace(-0.49, 0.49, 26)] + [(0.5, -0.4)]
v, f = girdle(1.098, 0.105, 0.008, 0.005, 0.0, folds); add('sash', v, f, 'sash', 1)
v, f = girdle(1.092, 0.044, 0.004, 0.0155, -0.01); add('belt', v, f, 'leather', 1)
def frame(o, n, up=(0, 0, 1)): n = nz(np.array(n)); x = nz(np.cross(up, n)); return np.stack([x, np.cross(n, x), n], 1), np.array(o)
def plate(w, h, t, bev=0.0015, bow=0.0, round_=0.25, nx=6, ny=6):
    """둥근 네모 판. 원점 가운데, +z 가 바깥"""
    b = []; k = 5; r = min(w, h) * round_
    for cx, cy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for a in np.linspace(a0, a0 + 90, k): a = np.radians(a); b.append([cx * (w / 2 - r) + np.cos(a) * r, cy * (h / 2 - r) + np.sin(a) * r])
    b = np.array(b); R = []
    for s, z in ((1, 0), (1, t - bev), (1 - 2 * bev / min(w, h), t), (0.55, t * 1.02), (0.05, t * 1.02)): q = np.c_[b * s, np.full(len(b), z)]; q[:, 2] += bow * (1 - (2 * q[:, 0] / w) ** 2); R.append(q)
    return loft(R, True, True)
def place(vf, R, o): return vf[0] @ R.T + o, vf[1]
belt = waist(1.092, 96, -0.01); L, Lr = [], []
def onbelt(a, lift=0.0215): k = np.degrees(a) % 360 / 360 * 96; i = int(k) % 96; q = belt[i]; o = nz(np.array([q[0], q[1], 0])); return q + o * lift, o
for a in range(0, 360, 20):
    if abs((a - 270 + 180) % 360 - 180) < 15: continue
    q, o = onbelt(np.radians(a)); R, _ = frame(q, o); L.append(place(plate(0.024, 0.03, 0.003, round_=0.2), R, q)); L.append(place(plate(0.011, 0.014, 0.0052, round_=0.4), R, q))
q, o = onbelt(np.radians(270)); R, _ = frame(q, o); L += [place(plate(0.066, 0.056, 0.004, round_=0.28), R, q), place(plate(0.05, 0.04, 0.0068, 0.002, round_=0.3), R, q), place(plate(0.022, 0.022, 0.0105, 0.003, round_=0.5), R, q)]
add('brass', *merge(L), 'brass')
# 늘어뜨린 허리끈 두 가닥과 매듭
rng = np.random.default_rng(4); a0 = np.radians(302); K, o = onbelt(a0, 0.02); side = nz(np.cross([0, 0, 1], o)); L = []
for j, (len_, lean, w) in enumerate(((0.52, 0.02, 0.042), (0.44, 0.085, 0.042))):
    R = []; n = 60
    for k in range(n):
        s = k / (n - 1); c = K + np.array([0, 0, -0.02 - s * len_]) + side * (lean * s + 0.012 * np.sin(s * 7 + j * 2)); h = hit([Ts, Tc], c + o * 0.3, -o, 0.6); c = (h[0] if h else c) + o * (0.012 + 0.012 * s + 0.008 * np.sin(s * 9 + j)); R.append((c, 0.5 * np.sin(s * 5 + j * 1.7)))
    C = smooth([a for a, _ in R], 8); row = []
    for k in range(n):
        s = k / (n - 1); ww = w * (0.55 + 0.45 * ss(0, 0.25, s)); t = R[k][1]; b = side * np.cos(t) + o * np.sin(t); nn = nz(np.cross([0, 0, -1], b)); row.append([C[k] + b * ww * u + nn * (0.0014 * z + 0.004 * np.sin(u * 7 + s * 6)) for u, z in ((-0.5, 0), (-0.25, 1), (0, 1), (0.25, 1), (0.5, 0), (0.25, -1), (0, -1), (-0.25, -1))])
    L.append(loft(row, True, True))
kn = [];
for k in range(17):
    s = k / 16 * np.pi; kn.append([K + o * (0.004 + np.sin(s) * 0.017 * (1 + 0.25 * np.cos(b * 3))) * (0.9 + 0.1) + side * (np.cos(b) * 0.026 * np.sin(s) ** 0.6) * 0.9 + np.array([0, 0, 1]) * ((k / 16 - 0.5) * 0.06 + 0.012 * np.sin(b)) for b in np.linspace(0, 2 * np.pi, 14, endpoint=False)])
L.append(loft(kn, True, True)); add('tails', *merge(L), 'sash')

# ── 팔보호대 ──────────────────────────────────────────
def tube(a, b, t0, t1, n, m, lift, prof, trees, refine=8):
    ax = nz(b - a); x = nz(np.cross(ax, [0, 1, 0])); y = np.cross(ax, x); R = []
    for t in np.linspace(t0, t1, n):
        c = a + (b - a) * t; r = []
        for g in np.linspace(0, 2 * np.pi, m, endpoint=False): o = x * np.cos(g) + y * np.sin(g); h = hit(trees, c + o * 0.16, -o, 0.16); r.append(np.linalg.norm(h[0] - c) if h else 0.04)
        R.append(smooth(r, refine, True))
    R = np.array(R); R = R * 0.35 + R.mean(1, keepdims=True) * 0.65; R[1:-1] = (R[:-2] + R[2:] + 2 * R[1:-1]) / 4
    G_ = np.linspace(0, 2 * np.pi, m, endpoint=False); out = []
    for k, t in enumerate(np.linspace(t0, t1, n)): c = a + (b - a) * t; out.append([c + (x * np.cos(g) + y * np.sin(g)) * (R[k, i] + lift + prof(k / (n - 1), g)) for i, g in enumerate(G_)])
    return np.array(out), ax, x, y
for s in 'LR':
    a, b = J(f'lowerarm01.{s}'), J(f'wrist.{s}'); r, ax, x, y = tube(a, b, 0.42, 0.97, 22, 40, 0.004, lambda u, g: 0.0025 * (ss(0.06, 0, u) + ss(0.94, 1, u)), [Tc]); inn = r + (r.mean(1, keepdims=True) - r) * 0.16
    v, f = loft(np.concatenate([r, inn[::-1]])); add(f'bracer{s}', v, f, 'leather', 1)
    L = []
    for u in (0.1, 0.36, 0.64, 0.9):
        k = u * 21; i = int(k); c = r[i] * (1 - k + i) + r[i + 1] * (k - i); m = c.mean(0); o = np.array([nz(q - m) for q in c]); w = 0.0065; L.append(loft([c + o * h + ax * z for z, h in ((-w, 0.0), (-w, 0.0035), (0, 0.0045), (w, 0.0035), (w, 0.0), (-w, 0.0))]))
    add(f'strap{s}', *merge(L), 'dark', 1)
    out = nz(np.array([1.0 if s == 'L' else -1.0, -0.55, 0.1])); out = nz(out - ax * (out @ ax)); L = []; m = r.mean(1)
    for u0, u1 in ((0.14, 0.33), (0.4, 0.61), (0.68, 0.87)):
        row = []
        for u in np.linspace(u0, u1, 7):
            k = u * 21; i = min(int(k), 20); c = r[i] * (1 - k + i) + r[i + 1] * (k - i); mm = c.mean(0); D = c - mm; ang = np.array([nz(q) @ out for q in D]); side_ = np.array([np.sign(np.cross(nz(q), out) @ ax) for q in D]); th = np.degrees(np.arccos(np.clip(ang, -1, 1))) * side_; order = np.argsort(th); e = 1 - 0.18 * (2 * (u - u0) / (u1 - u0) - 1) ** 4
            tt = np.linspace(-62, 62, 13) * e; q = np.stack([np.interp(tt, th[order], D[order][:, j]) for j in range(3)], 1); edge = 1 - (np.abs(tt) / 63) ** 8; row.append(mm + q + np.array([nz(z) for z in q]) * (0.0035 + 0.0035 * edge * (1 - (2 * (u - u0) / (u1 - u0) - 1) ** 8))[:, None])
        v, f = loft(row, False); L.append((v, f))
    add(f'vamb{s}', *merge(L), 'iron', 2)

# ── 어깨갑옷 (작은 판을 엮은 찰갑) ───────────────────────────
for s, k in (('L', 1), ('R', -1)):
    A, B = J(f'shoulder01.{s}') * 0.45 + J(f'upperarm01.{s}') * 0.55, J(f'lowerarm01.{s}'); ax = nz(B - J(f'upperarm01.{s}')); A = J(f'upperarm01.{s}') - ax * 0.03; out = nz(np.array([k * 0.86, -0.12, 0.5])); out = nz(out - ax * (out @ ax)); fw = np.cross(ax, out) * k; P, C, Y = [], [], []
    rows, cols = 6, 11; surf = lambda t, g: (lambda o, c: (lambda h: ((h[0] if h else c + o * 0.06), o))(hit([Tc], c + o * 0.25, -o, 0.25)))(nz(out * np.cos(g) + fw * np.sin(g)), A + ax * t)
    grid = np.zeros((rows, cols, 3)); gn = np.zeros((rows, cols, 3))
    for i in range(rows):
        for j in range(cols): g = np.radians((j - (cols - 1) / 2) * (17.0 - i * 0.7)); q, o = surf(-0.012 + i * 0.041, g); grid[i, j] = q; gn[i, j] = o
    for _ in range(3): grid[:, 1:-1] = grid[:, 1:-1] * 0.4 + (grid[:, :-2] + grid[:, 2:]) * 0.3
    for i in range(rows):
        for j in range(cols):
            n = gn[i, j]; n = nz(n - ax * (n @ ax) + out * 0.15); dn = nz(ax - n * (ax @ n)); dn = nz(dn + n * 0.13); x = nz(np.cross(dn, n)); n2 = np.cross(x, dn); R = np.stack([x, -dn, n2], 1); o = grid[i, j] + n * (0.013 + 0.0035 * i + (0.0012 if j % 2 else 0)); w = 0.035 + i * 0.0006
            P.append(place(plate(w, 0.058, 0.0034, 0.0012, 0.0032, 0.22), R, o))
            for dx in (-0.0055, 0.0055): C.append(place(plate(0.0036, 0.013, 0.0045, 0.0014, 0, 0.45), R, o + x * dx - dn * 0.013 + n2 * 0.0032))
    add(f'lam{s}', *merge(P), 'lacquer'); add(f'cord{s}', *merge(C), 'cord')
    # 위쪽 가죽 덮개: 첫 줄 위에서 목 쪽으로 옷을 따라 눕는다
    R0 = []; m_ = 23; js = np.linspace(0.4, cols - 1.4, m_)
    top = np.stack([np.interp(js, range(cols), grid[0, :, c]) for c in range(3)], 1); tn = np.stack([np.interp(js, range(cols), gn[0, :, c]) for c in range(3)], 1); nk = np.stack([np.full(m_, k * 0.098), np.interp(js, [0, cols - 1], [top[0, 1], top[-1, 1]]) * 0.55 + 0.012, np.full(m_, 1.6)], 1)
    for t, h_ in ((-0.16, 0.0165), (-0.15, 0.0205), (0.0, 0.0195), (0.25, 0.013), (0.5, 0.0105), (0.72, 0.0095), (0.86, 0.0085), (0.88, 0.003)):
        row = []
        for j in range(m_):
            sh = 1 - 0.16 * (2 * j / (m_ - 1) - 1) ** 2; q = top[j] + (nk[j] - top[j]) * (t * sh if t > 0 else t * 0.55); a_, n_, *_ = Tc.find_nearest(Vector(q)); a_, n_ = np.array(a_), np.array(n_); n_ = n_ if n_ @ (tn[j] + [0, 0, 1]) > 0 else -n_; o = nz(n_ * 0.6 + tn[j] * (0.6 if t < 0.3 else 0.2)); row.append(a_ + o * h_)
        R0.append(smooth(row, 6))
    v, f = loft(R0, False); add(f'yoke{s}', v, f, 'leather', 2)

# ── 장화 ────────────────────────────────────────────
for s, k in (('L', 1), ('R', -1)):
    leg = W[:, [i for i, n in enumerate(names) if n.endswith('.' + s) and (n.startswith('lowerleg') or n.startswith('foot') or n.startswith('toe'))]].sum(1)
    sel = [F[i] for i, g in enumerate(G) if g == 'body' and all(leg[a] > 0.3 and p[a][2] < 0.47 for a in F[i])]; ids = np.unique([a for q in sel for a in q]); m = {a: i for i, a in enumerate(ids)}; v = p[ids].copy(); f = [[m[a] for a in q] for q in sel]
    o = S.mesh('boot', v, f); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bm.to_mesh(o.data); bm.free(); bpy.context.view_layer.objects.active = o
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = 0.0065; bpy.ops.object.modifier_apply(modifier='r')
    for it in range(3):
        dsp = o.modifiers.new('d', 'DISPLACE'); dsp.strength = 0.0065; dsp.mid_level = 0; bpy.ops.object.modifier_apply(modifier='d'); r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = 0.0065; bpy.ops.object.modifier_apply(modifier='r'); sm = o.modifiers.new('s', 'SMOOTH'); sm.factor = 0.5; sm.iterations = 14; bpy.ops.object.modifier_apply(modifier='s')
    v = S.verts(o); f = [list(a.vertices) for a in o.data.polygons]; bpy.data.objects.remove(o); foot, toe = J(f'foot.{s}'), J(f'foot.{s}', True); fd = toe - foot; fd[2] = 0; fd = nz(fd); al = (v - foot) @ fd
    toez = ss(0.10, 0.22, al) * ss(0.12, 0.0, v[:, 2]); v[:, 2] += toez * 0.016; v += fd * (toez * 0.018)[:, None]                          # 코가 살짝 들린 신
    wr = ss(0.10, 0.19, v[:, 2]) * ss(0.33, 0.24, v[:, 2]); ang = np.arctan2(v[:, 1] - foot[1], v[:, 0] - foot[0]); c = np.stack([np.interp(v[:, 2], [0, .47], [foot[0], J(f'lowerleg01.{s}')[0]]), np.interp(v[:, 2], [0, .47], [foot[1], J(f'lowerleg01.{s}')[1]]), v[:, 2]], 1); o_ = v - c; o_ /= np.maximum(np.linalg.norm(o_, axis=1, keepdims=True), 1e-6)
    v += o_ * (wr * 0.0035 * np.sin(v[:, 2] * 150 + 1.6 * np.sin(ang * 2 + k)))[:, None]; v[:, 2] = np.maximum(v[:, 2], 0.006); keep = np.array([max(v[a][2] for a in q) < 0.452 for q in f]); f = [q for q, a in zip(f, keep) if a]
    add(f'boot{s}', v, f, 'boot')
    # 밑창과 목의 띠
    low = v[(v[:, 2] < 0.035)]; ang = np.arctan2((low - low.mean(0))[:, 1], (low - low.mean(0))[:, 0]); c = low.mean(0); row = []
    for g in np.linspace(-np.pi, np.pi, 48, endpoint=False): dv = np.array([np.cos(g), np.sin(g)]); row.append(max((low[:, :2] - c[:2]) @ dv) )
    # 받침 함수로 볼록한 밑창 윤곽을 되살린다
    H = np.array(row); gg = np.linspace(-np.pi, np.pi, 48, endpoint=False); pts = []
    for i, g in enumerate(gg): dh = (H[(i + 1) % 48] - H[i - 1]) / (2 * np.pi / 48 * 2); pts.append([c[0] + H[i] * np.cos(g) - dh * np.sin(g), c[1] + H[i] * np.sin(g) + dh * np.cos(g)])
    pts = np.array(pts); lift = np.array([(np.array([*q, 0]) - foot) @ fd for q in pts]); lz = ss(0.12, 0.24, lift) * 0.014
    rings = [np.c_[c[:2] + (pts - c[:2]) * a, z + lz] for a, z in ((0.96, 0.0), (1.02, 0.003), (1.03, 0.014), (0.99, 0.021), (0.9, 0.022))]; v2, f2 = loft(rings, True, True); add(f'sole{s}', v2, f2, 'dark', 1)
    Tq = tree(v, f); an, kn_ = J(f'foot.{s}'), J(f'lowerleg01.{s}'); L = []
    for t0, w in ((0.24, 0.011), (0.42, 0.011), (0.62, 0.011)):
        r, ax, x, y = tube(an, kn_, t0, t0 + 0.004, 2, 40, 0.0, lambda u, g: 0, [Tq], 4); c = r[0]; m = c.mean(0); o_ = np.array([nz(q - m) for q in c]); L.append(loft([c + o_ * h + ax * z for z, h in ((-w, -0.001), (-w, 0.004), (0, 0.005), (w, 0.004), (w, -0.001), (-w, -0.001))]))
    r, ax, x, y = tube(an, kn_, 0.70, 0.80, 7, 48, 0.001, lambda u, g: 0.006 * np.sin(np.pi * min(1, u * 1.3)) + 0.003, [Tq], 6); L2 = loft(np.concatenate([r, (r + (r.mean(1, keepdims=True) - r) * 0.12)[::-1]]))
    add(f'bstrap{s}', *merge(L), 'dark', 1); add(f'cuff{s}', *L2, 'leather', 1)

# ── 칼 ──────────────────────────────────────────────
h = lambda n: J(n + '.R'); palm = np.mean([h(f'finger{i}-1') for i in (2, 3, 4, 5)], 0); mid = np.mean([h(f'finger{i}-2') for i in (2, 3, 4, 5)], 0); tip = np.mean([J(f'finger{i}-3.R', True) for i in (2, 3, 4, 5)], 0); C0 = (palm * 1.0 + mid * 1.0 + tip * 1.2) / 3.2
dr = nz(h('finger2-1') - h('finger5-1')); toward = nz(tip - palm); up_ = nz(np.cross(dr, np.cross(mid - palm, dr))); up_ = nz(up_ - dr * (up_ @ dr)); sd = np.cross(dr, up_)
def sweep(sec, prof, bend=0.0): return loft([[C0 + dr * z + up_ * (y + bend * max(0, z - 0.1) ** 2) + sd * x for x, y in sec(k)] for z, k in prof], True, True)
ell = lambda rx, ry, n=20: [(np.cos(a) * rx, np.sin(a) * ry) for a in np.linspace(0, 2 * np.pi, n, endpoint=False)]
add('grip', *sweep(lambda k: ell(0.0118 * k, 0.0152 * k), [(z, 0.94 + 0.06 * np.cos(z * 60)) for z in np.linspace(-0.13, 0.095, 30)]), 'grip')
L = []
for g0 in (0, np.pi):
    for dirn in (1, -1):
        P = [C0 + dr * z + up_ * np.sin(dirn * z * 105 + g0) * 0.0162 + sd * np.cos(dirn * z * 105 + g0) * 0.0128 for z in np.linspace(-0.122, 0.088, 150)]; R = []
        for i, q in enumerate(P): t = nz(P[min(i + 1, 149)] - P[max(i - 1, 0)]); o = nz(q - C0 - dr * ((q - C0) @ dr)); b = np.cross(t, o); R.append([q + b * 0.0032 * np.cos(a) + o * 0.0012 * np.sin(a) for a in np.linspace(0, 2 * np.pi, 6, endpoint=False)])
        L.append(loft(R, True, True))
add('wrap', *merge(L), 'cord')
petal = lambda k: [(np.cos(a) * 0.036 * k * (1 + 0.05 * np.cos(a * 8)), np.sin(a) * 0.041 * k * (1 + 0.05 * np.cos(a * 8))) for a in np.linspace(0, 2 * np.pi, 64, endpoint=False)]
L = [sweep(petal, [(0.098, 0.93), (0.0988, 0.985), (0.1005, 1), (0.1022, 0.985), (0.103, 0.93), (0.1038, 0.72), (0.1032, 0.66)]), sweep(lambda k: ell(0.0145 * k, 0.0185 * k), [(0.088, 0.9), (0.089, 1), (0.098, 1.04)]), sweep(lambda k: ell(0.0095 * k, 0.018 * k), [(0.1035, 1.1), (0.118, 1.05), (0.125, 0.98)]), sweep(lambda k: ell(0.0135 * k, 0.0175 * k), [(-0.147, 0.2), (-0.1465, 0.75), (-0.143, 1.0), (-0.128, 1.05), (-0.124, 0.95)])]
add('fit', *merge(L), 'brass')
def sec(k): w, t = 0.0145 * k[0], 0.0034 * k[1]; return [(0, -w), (t * 0.7, -w * 0.2), (t, w * 0.35), (t * 0.55, w * 0.42), (t * 0.55, w * 0.62), (t, w * 0.7), (t * 0.75, w), (-t * 0.75, w), (-t, w * 0.7), (-t * 0.55, w * 0.62), (-t * 0.55, w * 0.42), (-t, w * 0.35), (-t * 0.7, -w * 0.2)]
prof = [(z, (1 - 0.18 * (z - 0.12) / 0.7, 1 - 0.3 * (z - 0.12) / 0.7)) for z in np.linspace(0.12, 0.80, 40)] + [(0.82, (0.66, 0.6)), (0.838, (0.42, 0.45)), (0.852, (0.06, 0.2))]
add('blade', *sweep(sec, prof, -0.085), 'steel')
# 칼집: 왼쪽 허리
q, o = onbelt(np.radians(8), 0.032); D = nz(np.array([0.16, 0.86, -0.52])); U = nz(np.cross(np.cross(D, [0, 0, 1]), D)); X = np.cross(D, U); sc = lambda sec_, prof_: loft([[q + D * z + U * (y + -0.085 * max(0, z) ** 2) + X * x for x, y in sec_(k)] for z, k in prof_], True, True)
add('scab', *sc(lambda k: ell(0.0125 * k, 0.0215 * k, 24), [(-0.13, 1.0)] + [(z, 1 - 0.12 * max(0, z) / 0.6) for z in np.linspace(-0.12, 0.58, 36)] + [(0.595, 0.7), (0.602, 0.2)]), 'lacquer')
add('scabfit', *merge([sc(lambda k: ell(0.0142 * k, 0.0232 * k, 24), [(a, 0.96), (a + 0.002, 1), (b - 0.002, 1), (b, 0.96)]) for a, b in ((-0.134, -0.105), (-0.03, -0.012), (0.07, 0.088), (0.52, 0.6))]), 'brass')
pickle.dump(parts, open(f'{OUT}/gear.pkl', 'wb')); print({k: len(a[1]) for k, a in parts.items()})
