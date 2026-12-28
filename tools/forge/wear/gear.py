# 깃·띠·팔보호대·어깨갑옷·신. 옷감 계산이 끝난 옷 위에 얹는다. 결과는 OUT/gear.pkl: {이름: (v, f, 재질, 부가값)}
import os, sys, pickle
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import numpy as np, bpy, bmesh, mh, stage as S
from mathutils.bvhtree import BVHTree
from mathutils import Vector
OUT = os.environ['OUT']; d = np.load(f'{OUT}/body.npz'); vt, F, FU, G = pickle.load(open(f'{OUT}/topo.pkl', 'rb')); p = d['pose']; bones = list(d['bones']); W = d['W']
coat, skirt = np.load(f'{OUT}/top.npz'), np.load(f'{OUT}/tail.npz'); parts = {}
nz = lambda a: a / max(np.linalg.norm(a), 1e-9); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def J(b, tail=False):
    s = b[-1]; return d['j_' + {'neck01': 'neck', 'lowerarm01': 'fore' + s, 'wrist': 'hand' + s, 'upperarm01': 'arm' + s, 'shoulder01': 'arm' + s, 'foot': ('toe' if tail else 'foot') + s, 'lowerleg01': 'shin' + s}[b.split('.')[0]]]
tree = lambda v, f: BVHTree.FromPolygons([Vector(a) for a in v], [list(map(int, q)) for q in f])
Tc, Ts = tree(coat['v'], coat['f']), tree(skirt['v'], skirt['f'])
Tt = tree(coat['v'], coat['f'][coat['arm'][coat['f']].mean(1) < 0.4])                                          # 팔을 뺀 몸통
SGN = lambda x, fw: 1.0 if x @ fw > 0 else -1.0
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


def sheet(name, L, mat, **x):
    """L: (격자 M×N×3, 닫힘, 고를 줄, 고를 칸, 끝을 여밈) 여럿. 가벼운 모양도 같은 격자에서 골라 가장자리가 반듯하다"""
    H, W_ = [], []
    for G_, close, rows, cols, ends in L:
        G_ = np.array(G_, float); H.append(loft(G_, close)); W_.append((G_, close, list(rows), list(cols), ends))
    v, f = merge(H); add(name, v, f, mat, 0, grid=W_, **x)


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


PROF = np.linspace(-0.5, 0.5, 13)
def band(path, trees, width, thick, lift, side=0.0, out=None, probe=0.12, soft=12):
    """겉면을 따라 눕는 띠의 격자. 한 바퀴는 겉 13칸과 속 3칸. side: 띠 너비 방향의 치우침(-0.5..0.5), lift: 높이 또는 (자리 0..1 → 높이)"""
    P = np.array(path); T = np.gradient(P, axis=0); rings, base = [], []; NN = []; M_ = len(P); lf = lift if callable(lift) else (lambda s: lift)
    for q, t in zip(P, T):
        o = out(q); h = hit(trees, q + o * probe, -o, probe * 2.2); n = h[1] if h and h[1] @ o > 0 else (-h[1] if h else o); NN.append(nz(n * 0.5 + o * 0.5))
    NN = smooth(NN, 16); BB = smooth([nz(np.cross(nz(n), nz(t))) for n, t in zip(NN, T)], 12)
    for k, q in enumerate(P):
        n, b = nz(NN[k]), nz(BB[k]); row = []
        for u in PROF: c = q + b * width * (u + side); h = hit(trees, c + n * 0.06, -n, 0.12); row.append(h[0] if h else c)
        base.append(row)
    R = np.array(base)
    for _ in range(soft): R[1:-1] = R[1:-1] * 0.5 + (R[:-2] + R[2:]) * 0.25; R[:, 1:-1] = R[:, 1:-1] * 0.5 + (R[:, :-2] + R[:, 2:]) * 0.25
    for k in range(M_):
        n = nz(NN[k]); up = lf(k / (M_ - 1)); top = R[k] + n * (up + thick * (1 - (2 * np.abs(PROF)) ** 6))[:, None]; rings.append(np.concatenate([top, R[k][[10, 6, 2]] + n * (up - thick * 0.9)]))
    return np.array(rings)
def rows(M_, n): return np.unique(np.round(np.linspace(0, M_ - 1, n)).astype(int))


# ── 깃 ─────────────────────────────────────────────
neck = J('neck01'); ZT, ZC, ZB, XT, XB = 1.578, 1.40, 1.10, 0.078, -0.13
def vline(z, zt=ZT, xt=XT, zc=ZC): return xt * (z - zc) / (zt - zc)
front = lambda q: np.array([0.0, -1, 0.15])
def neckpath(zlow, zend, zt=ZT, xt=XT, zc=ZC, n=150):
    """왼깃 아래에서 목 뒤를 돌아 오른쪽 아래까지 한 줄로"""
    A, B = [], []
    for sgn, ze, P in ((-1, zlow, A), (1, zend, B)):
        for a in np.linspace(90, 200 if sgn < 0 else -20, 9)[0 if sgn < 0 else 1:]: r = np.radians(a); P.append([neck[0] + np.cos(r) * 0.078, neck[1] + 0.012 + np.sin(r) * 0.074, zt + 0.022 - 0.016 * abs(a - 90) / 110])
        for z in np.linspace(zt - 0.012, ze, 26): x = sgn * vline(z, zt, xt, zc); h = hit([Tc], (x, -0.6, z), (0, 1, 0), 0.9); P.append(h[0] if h else [x, -0.1, z])
    return spline(A[::-1] + B, n)
def neckout(q):
    c = np.array([neck[0], neck[1] + 0.012, 0]); r = np.array([q[0], q[1], 0]) - c; r = nz(r); k = ss(ZT + 0.005, ZT - 0.05, q[2]); return nz(r * (1 - k) + np.array([q[0] * 1.5, -1, 0.1]) * k + np.array([0, 0, 0.35]) * (1 - k))
CP = {}
def keep(name, path, side):
    P = np.array(path); T = np.gradient(P, axis=0); L = np.append(0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))); B = []
    for q, t in zip(P, T): o = neckout(q); h = hit([Tc], q + o * 0.12, -o, 0.26); n = h[1] if h and h[1] @ o > 0 else o; B.append(nz(np.cross(nz(n * 0.5 + o * 0.5), nz(t))))
    CP[name] = np.c_[P + np.array(B) * 0.05 * side, L, np.array(B)]
TOP5, TOP3 = [0, 1, 6, 11, 12, 14], [0, 6, 12, 14]; over = lambda a, b: (lambda q: a + (b - a) * ss(0.12, 0.45, q))      # 아래에 드는 쪽은 낮게, 위로 덮는 쪽은 높게
W0 = neckpath(ZC - 0.03, ZB); keep('collar', W0, 0.42); np.savez(f'{OUT}/collar.npz', **CP)
R = band(W0, [Tc], 0.05, 0.0035, over(0.001, 0.004), 0.42, neckout); sheet('collar', [(R, True, rows(len(R), 50), TOP5, False)], 'trim')
R = band(neckpath(ZC, ZB + 0.12), [Tc], 0.017, 0.0022, over(0.0045, 0.0078), 0.06, neckout); sheet('dong', [(R, True, rows(len(R), 38), TOP3, False)], 'white')
# 속옷 깃
R = band(neckpath(1.43, 1.40, 1.584, 0.066, 1.455), [Tb], 0.034, 0.003, over(0.003, 0.0055), 0.3, neckout); sheet('inner', [(R, True, rows(len(R), 36), TOP3, False)], 'white')

# ── 허리 ────────────────────────────────────────────
def waist(z, n=96, tilt=0.0, trees=(Tt, Ts)):
    P = []
    for a in np.linspace(0, 2 * np.pi, n, endpoint=False):
        o = np.array([np.cos(a), np.sin(a), 0]); zz = z + tilt * np.sin(a); h = hit(trees, np.array([0, 0, zz]) + o * 0.5, -o, 0.5); P.append(np.linalg.norm(h[0][:2]) if h else 0.15)
    r = smooth(P, 14 * (n // 96) ** 2, True); a = np.linspace(0, 2 * np.pi, n, endpoint=False); return np.stack([np.cos(a) * r, np.sin(a) * r, z + tilt * np.sin(a)], 1)
def girdle(z, h, th, lift, tilt=0.0, prof=None, n=192):
    prof = prof or [(-0.5, 0), (-0.47, 0.8), (-0.3, 1), (0, 1), (0.3, 1), (0.47, 0.8), (0.5, 0), (0.45, -0.6), (-0.45, -0.6)]; R = []
    base = [waist(z + u * h, n, tilt) for u, _ in prof]; m = np.max([np.linalg.norm(b[:, :2], axis=1) for b in base], axis=0) * 0.6 + np.mean([np.linalg.norm(b[:, :2], axis=1) for b in base], axis=0) * 0.4
    for (u, k), b in zip(prof, base): q = b.copy(); r = np.linalg.norm(b[:, :2], axis=1); q[:, :2] *= ((m * 0.7 + r * 0.3 + lift + th * k) / r)[:, None]; R.append(q)
    v = np.array(R); return np.concatenate([v, v[:1]])
folds = [(-0.5, -0.4)] + [(u, 0.75 + 0.35 * np.sin(u * 24 + 1) + 0.12 * np.sin(u * 53)) for u in np.linspace(-0.49, 0.49, 44)] + [(0.5, -0.4)]
def wrap(z, h, amp):                                                                                             # 두른 천의 주름은 비스듬히 흐른다
    R = girdle(z, h, 0.008, 0.005, 0.0, folds); m = R[1:-2]; a = np.linspace(0, 2 * np.pi, R.shape[1], endpoint=False); u = np.linspace(-0.5, 0.5, len(m))[:, None]; q = amp * (np.sin(u * 30 + 2.2 * np.sin(a * 2 + 0.7) + 1) * 0.6 + np.sin(u * 47 + 3 * np.sin(a * 3)) * 0.4) * (1 - (2 * np.abs(u)) ** 4); r = np.linalg.norm(m[..., :2], axis=2); m[..., :2] *= ((r + q) / r)[..., None]; return R
R = wrap(1.098, 0.105, 0.0022); sheet('sash', [(R, True, [0, 1, 3, 10, 23, 36, 43, 44, 45], rows(193, 37)[:-1], False)], 'sash')
R = girdle(1.092, 0.044, 0.004, 0.0155, -0.01); sheet('belt', [(R, True, [0, 1, 3, 5, 6], rows(193, 33)[:-1], False)], 'leather')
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
a0 = np.radians(302); K, o = onbelt(a0, 0.02); side = nz(np.cross([0, 0, 1], o)); L = []
for j, (len_, lean, w) in enumerate(((0.52, 0.015, 0.046), (0.43, 0.085, 0.044))):
    C = []; n = 64
    for k in range(n): s = k / (n - 1); c = K + np.array([0, 0, -0.012 - s * len_]) + side * (lean * s + 0.010 * np.sin(s * 5 + j * 2) * s); h = hit([Ts, Tc], c + o * 0.3, -o, 0.6); C.append((h[0] if h else c) + o * (0.013 + 0.012 * s + 0.006 * np.sin(s * 7 + j)))
    C = smooth(C, 40); row = []
    for k in range(n):
        s = k / (n - 1); ww = w * (0.42 + 0.58 * ss(0, 0.3, s)); t = 0.30 * np.sin(s * 4.4 + j * 1.9); b = side * np.cos(t) + o * np.sin(t); nn = nz(np.cross(b, [0, 0, -1])); nn = nn if nn @ o > 0 else -nn; U = np.append(PROF, [0.3, 0, -0.3]); z_ = np.append(0.0013 * (1 - (2 * np.abs(PROF)) ** 6), [-0.0013] * 3)
        row.append([C[k] + b * ww * u + nn * (z + 0.0042 * np.sin(u * 8 + 0.6 + j) * (1 - 0.6 * s) + 0.0012 * np.sin(u * 19 + s * 2)) + np.array([0, 0, -0.018 * u * ss(0.9, 1, s)]) for u, z in zip(U, z_)])
    L.append((row, True, rows(n, 15), [0, 3, 6, 9, 12, 14], False))
kn = []
for k in range(25):
    s = k / 24 * np.pi; kn.append([K + o * (0.003 + np.sin(s) ** 0.7 * 0.017 * (1 + 0.16 * np.cos(b * 5 + s * 3))) + side * (np.cos(b) * 0.027 * np.sin(s) ** 0.55) + np.array([0, 0, 1]) * ((k / 24 - 0.5) * 0.058 + 0.010 * np.sin(b)) + o * max(0, np.cos(b - np.pi / 2)) * 0.012 * np.sin(s) for b in np.linspace(0, 2 * np.pi, 24, endpoint=False)])
L.append((kn, True, [0, 2, 6, 12, 18, 22, 24], range(0, 24, 3), False)); sheet('tails', L, 'sash')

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
    a, b = J(f'lowerarm01.{s}'), J(f'wrist.{s}'); r, ax, x, y = tube(a, b, 0.42, 0.97, 43, 64, 0.004, lambda u, g: 0.0025 * (ss(0.06, 0, u) + ss(0.94, 1, u)), [Tc], 20); inn = r + (r.mean(1, keepdims=True) - r) * 0.16
    sheet(f'bracer{s}', [(np.concatenate([r, inn[::-1]]), True, [0, 2, 12, 24, 34, 40, 42, 43, 49], range(0, 64, 4), False)], 'leather'); r = r[::2]
    L = []
    for u in (0.1, 0.36, 0.64, 0.9):
        k = u * 21; i = int(k); c = r[i] * (1 - k + i) + r[i + 1] * (k - i); m = c.mean(0); o = np.array([nz(q - m) for q in c]); w = 0.0065; L.append(([c + o * h + ax * z for z, h in ((-w, -0.001), (-w, 0.0026), (-w * 0.8, 0.0038), (0, 0.0046), (w * 0.8, 0.0038), (w, 0.0026), (w, -0.001))], True, [0, 2, 4, 6], range(0, 64, 4), False))
    sheet(f'strap{s}', L, 'dark')
    out = nz(np.array([1.0 if s == 'L' else -1.0, -0.55, 0.1])); out = nz(out - ax * (out @ ax)); L = []; m = r.mean(1)
    for u0, u1 in ((0.14, 0.33), (0.4, 0.61), (0.68, 0.87)):
        row = []
        for u in np.linspace(u0, u1, 13):
            k = u * 21; i = min(int(k), 20); c = r[i] * (1 - k + i) + r[i + 1] * (k - i); mm = c.mean(0); D = c - mm; ang = np.array([nz(q) @ out for q in D]); side_ = np.array([np.sign(np.cross(nz(q), out) @ ax) for q in D]); th = np.degrees(np.arccos(np.clip(ang, -1, 1))) * side_; order = np.argsort(th); e = 1 - 0.18 * (2 * (u - u0) / (u1 - u0) - 1) ** 4
            tt = np.linspace(-62, 62, 25) * e; q = np.stack([np.interp(tt, th[order], D[order][:, j]) for j in range(3)], 1); edge = 1 - (np.abs(tt) / 63) ** 8; row.append(mm + q + np.array([nz(z) for z in q]) * (0.0035 + 0.0035 * edge * (1 - (2 * (u - u0) / (u1 - u0) - 1) ** 8))[:, None])
        L.append((row, False, [0, 1, 6, 11, 12], [0, 1, 6, 12, 18, 23, 24], False))
    sheet(f'vamb{s}', L, 'iron')

# ── 어깨갑옷 (작은 판을 엮은 찰갑) ───────────────────────────
for s, k in (('L', 1), ('R', -1)):
    A, B = J(f'shoulder01.{s}') * 0.45 + J(f'upperarm01.{s}') * 0.55, J(f'lowerarm01.{s}'); ax = nz(B - J(f'upperarm01.{s}')); A = J(f'upperarm01.{s}') - ax * 0.03; out = nz(np.array([k * 0.86, -0.12, 0.5])); out = nz(out - ax * (out @ ax)); fw = np.cross(ax, out) * k; P, C, Y = [], [], []
    rw, cols = 6, 11; surf = lambda t, g: (lambda o, c: (lambda h: ((h[0] if h else c + o * 0.06), o))(hit([Tc], c + o * 0.25, -o, 0.25)))(nz(out * np.cos(g) + fw * np.sin(g)), A + ax * t)
    ST = []; grid = np.zeros((rw, cols, 3)); gn = np.zeros((rw, cols, 3))
    for i in range(rw):
        for j in range(cols): g = np.radians((j - (cols - 1) / 2) * (17.0 - i * 0.7)); q, o = surf(-0.012 + i * 0.041, g); grid[i, j] = q; gn[i, j] = o
    for _ in range(3): grid[:, 1:-1] = grid[:, 1:-1] * 0.4 + (grid[:, :-2] + grid[:, 2:]) * 0.3
    BK = []
    for i in range(rw):
        row, bk = [], []
        for j in range(cols):
            n = gn[i, j]; n = nz(n - ax * (n @ ax) + out * 0.15); dn = nz(ax - n * (ax @ n)); dn = nz(dn + n * 0.13); x = nz(np.cross(dn, n)); n2 = np.cross(x, dn); R = np.stack([x, -dn, n2], 1); o = grid[i, j] + n * (0.013 + 0.0035 * i + (0.0010 if j % 2 else 0)); w = 0.036 + i * 0.0006; o0 = grid[i, j] + n * (0.013 + 0.0035 * i + 0.0005)
            for e in ([-1.0, 0] if j == 0 else [0, 1.0] if j == cols - 1 else [0]): row.append([o0 + x * w * 0.5 * e * SGN(x, fw) - dn * a + n2 * b for a, b in ((0.029, -0.001), (0.0285, 0.0030), (0.0, 0.0034), (-0.0285, 0.0030), (-0.029, -0.001))]); bk.append([o0 + x * w * 0.5 * e * SGN(x, fw) - dn * a + n2 * 0.0006 for a in (0.0285, 0, -0.0285)])
            P.append(place(plate(w, 0.058, 0.0034, 0.0014, 0.0, 0.10), R, o))
            for dx in (-0.0055, 0.0055): C.append(place(plate(0.0036, 0.013, 0.0045, 0.0014, 0, 0.45), R, o + x * dx - dn * 0.013 + n2 * 0.0032))
        ST.append((row, True, range(len(row)), range(5), True)); BK.append(loft(bk, False))
    v, f = merge(P + BK); add(f'lam{s}', v, f, 'lacquer', 0, grid=[(np.array(q[0]), *q[1:]) for q in ST]); add(f'cord{s}', *merge(C), 'cord')
    # 위쪽 가죽 덮개: 첫 줄 위에서 목 쪽으로 옷을 따라 눕는다
    R0 = []; m_ = 45; js = np.linspace(0.4, cols - 1.4, m_)
    top = np.stack([np.interp(js, range(cols), grid[0, :, c]) for c in range(3)], 1); tn = np.stack([np.interp(js, range(cols), gn[0, :, c]) for c in range(3)], 1); nk = np.stack([np.full(m_, k * 0.098), np.interp(js, [0, cols - 1], [top[0, 1], top[-1, 1]]) * 0.55 + 0.012, np.full(m_, 1.6)], 1)
    for t, h_ in ((-0.16, 0.0165), (-0.15, 0.0205), (0.0, 0.0195), (0.25, 0.013), (0.5, 0.0105), (0.72, 0.0095), (0.86, 0.0085), (0.88, 0.003)):
        row = []
        for j in range(m_):
            sh = 1 - 0.16 * (2 * j / (m_ - 1) - 1) ** 2; q = top[j] + (nk[j] - top[j]) * (t * sh if t > 0 else t * 0.55); a_, n_, *_ = Tc.find_nearest(Vector(q)); a_, n_ = np.array(a_), np.array(n_); n_ = n_ if n_ @ (tn[j] + [0, 0, 1]) > 0 else -n_; o = nz(n_ * 0.6 + tn[j] * (0.6 if t < 0.3 else 0.2)); row.append(a_ + o * h_)
        R0.append(smooth(row, 22))
    R0 = np.array(R0); t_ = np.linspace(0, len(R0) - 1, 36); fl = np.minimum(t_.astype(int), len(R0) - 2); R0 = R0[fl] + (R0[fl + 1] - R0[fl]) * (t_ - fl)[:, None, None]; sheet(f'yoke{s}', [(R0, False, [0, 5, 10, 15, 20, 25, 30, 35], rows(m_, 12), False)], 'leather')

# ── 장화 ────────────────────────────────────────────
for s, k in (('L', 1), ('R', -1)):
    leg = W[:, [bones.index('shin' + s), bones.index('foot' + s)]].sum(1)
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
        r, ax, x, y = tube(an, kn_, t0, t0 + 0.004, 2, 48, 0.0, lambda u, g: 0, [Tq], 4); c = r[0]; m = c.mean(0); o_ = np.array([nz(q - m) for q in c]); L.append(([c + o_ * h + ax * z for z, h in ((-w, -0.001), (-w, 0.0032), (-w * 0.8, 0.0043), (0, 0.005), (w * 0.8, 0.0043), (w, 0.0032), (w, -0.001))], True, [0, 2, 4, 6], range(0, 48, 3), False))
    r, ax, x, y = tube(an, kn_, 0.70, 0.80, 17, 48, 0.001, lambda u, g: 0.006 * np.sin(np.pi * min(1, u * 1.3)) + 0.003, [Tq], 6); sheet(f'bstrap{s}', L, 'dark'); sheet(f'cuff{s}', [(np.concatenate([r, (r + (r.mean(1, keepdims=True) - r) * 0.12)[::-1]]), True, [0, 2, 6, 10, 14, 16, 17, 22], range(0, 48, 3), False)], 'leather')

pickle.dump(parts, open(f'{OUT}/gear.pkl', 'wb')); print({k: len(a[1]) for k, a in parts.items()})
