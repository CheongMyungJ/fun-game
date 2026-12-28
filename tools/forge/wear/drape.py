# 옷감 계산. python drape.py top|wide|pants|tail|robe|chima → OUT/<이름>.npz (v, f, 무늬 자리 U·V, 부위 값)
import os, sys, pickle, time
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import numpy as np, bpy, mh, stage as S
from scipy.spatial import cKDTree
OUT = os.environ['OUT']; what = sys.argv[-1]; SEX = os.environ.get('SEX', 'm'); fem = SEX == 'f'
d = np.load(f'{OUT}/body.npz'); vt, F, FU, G = pickle.load(open(f'{OUT}/topo.pkl', 'rb')); p = d['pose']; W = d['W']; B = list(d['bones']); j = lambda k: d['j_' + k]; K = j('neck')[2] / 1.62
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
group = lambda *k: W[:, [i for i, n in enumerate(B) if n.startswith(k)]].sum(1)
along = lambda a, b, q: ((q - a) @ (b - a)) / ((b - a) @ (b - a))
tights = [k for k, g in enumerate(G) if g == 'helper-tights']
def pick(test):
    f = [F[k] for k in tights if all(test[i] for i in F[k])]; ids = np.unique([a for q in f for a in q]); m = {a: k for k, a in enumerate(ids)}; return ids, [[m[a] for a in q] for q in f]
def normals(v, f):
    n = np.zeros_like(v)
    for q in f:
        c = np.cross(v[q[2]] - v[q[0]], v[q[-1]] - v[q[1]])
        for a in q: n[a] += c
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def subdivide(v, f, attrs, n):
    o = S.mesh('t', v, f)
    for k, a in attrs.items(): o.data.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', a.astype(np.float32))
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = n; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s'); q = S.verts(o); ff = [list(a.vertices) for a in o.data.polygons]; A = {}
    for k in attrs: a = np.empty(len(q), np.float32); o.data.attributes[k].data.foreach_get('value', a); A[k] = a
    bpy.data.objects.remove(o); return q, ff, A
def collider(extra=(), fric=12):
    sel = [F[k] for k, g in enumerate(G) if g == 'body']; L = [S.mesh('body', p[:mh.BODY], sel)] + [S.mesh('c', v, f) for v, f in extra]
    for o in L: o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = 0.004; o.collision.cloth_friction = fric
def drape(v, f, pin, frames, shrink=0.0, bend=0.4, stiff=18, mass=0.3, wind=None, selfd=0.0025, gravity=1, shrink_w=None, damp=5):
    o = S.mesh('cloth', v, f); g = o.vertex_groups.new(name='pin')
    for k in np.nonzero(pin > 0.004)[0]: g.add([int(k)], float(pin[k]), 'REPLACE')
    m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 7; s.mass = mass; s.tension_stiffness = s.compression_stiffness = stiff; s.shear_stiffness = stiff * 0.4; s.bending_stiffness = bend; s.air_damping = 1.5
    s.tension_damping = s.compression_damping = damp; s.vertex_group_mass = 'pin'; s.shrink_min = shrink; s.effector_weights.gravity = gravity
    if shrink_w is not None:
        g2 = o.vertex_groups.new(name='sh'); [g2.add([int(k)], float(a), 'REPLACE') for k, a in enumerate(shrink_w)]; s.vertex_group_shrink = 'sh'; s.shrink_max = shrink; s.shrink_min = 0
    c = m.collision_settings; c.collision_quality = 3; c.distance_min = 0.004; c.use_self_collision = selfd > 0; c.self_distance_min = selfd or 0.002
    if wind: bpy.ops.object.effector_add(type='WIND', location=(0, -2, 1)); w = bpy.context.object; w.rotation_euler = wind[1]; w.field.strength = wind[0]; w.field.noise = 1.5
    m.point_cache.frame_end = frames + 2; t = time.time(); sc = bpy.context.scene
    for k in range(1, frames + 1): sc.frame_set(k)
    q = S.verts(o, True); print(SEX, what, len(v), 'v', round(time.time() - t, 1), 's', '움직임', np.linalg.norm(q - v, axis=1).max().round(3)); return q
def flatten(v, f, sm, k=14):
    nb = [set() for _ in v]
    for q in f:
        for a in q: nb[a].update(q)
    nb = [list(a) for a in nb]
    for _ in range(k): v = v + (np.array([v[a].mean(0) for a in nb]) - v) * (0.6 * sm)[:, None]
    return v
S.clear(); hand = group('hand'); arm = group('arm', 'fore'); WZ = 1.045 * K                                         # WZ: 저고리 아랫단(띠 속)
def limb(v, ids):
    fore = np.zeros(len(v)); up = np.zeros(len(v))
    for s in 'LR':
        side = (v[:, 0] > 0) == (s == 'L'); fore = np.where(side & (group('fore', 'hand')[ids] > 0.5), along(j('fore' + s), j('hand' + s), v), fore); up = np.where(side & (group('arm')[ids] > 0.5), along(j('arm' + s), j('fore' + s), v), up)
    return fore, up
if what == 'top':
    test = ((p[:, 2] > 1.0 * K) & (hand < 0.35)) | ((arm > 0.5) & (hand < 0.5)); test &= p[:, 2] < 1.645 * K; ids, f = pick(test); v = p[ids]; n = normals(v, f); fore, up = limb(v, ids); A = arm[ids]
    under = ss(0.36, 0.46, fore); puff = ss(-0.2, 0.25, fore) * (1 - under); off = (0.010 + 0.012 * A + 0.020 * puff) * (1 - under) + 0.006 * under
    sm = ss(1.10 * K, 1.18 * K, v[:, 2]) * (1 - ss(1.50 * K, 1.56 * K, v[:, 2])) * (1 - ss(0.2, 0.6, A)); v = flatten(v, f, sm * (0.55 if fem else 1)) + n * (off + 0.006 * sm)[:, None]
    pin = np.clip(np.maximum.reduce([ss(0.38, 0.46, fore), 1 - ss(1.05 * K, 1.13 * K, v[:, 2]) - A, ss(1.56 * K, 1.62 * K, v[:, 2]) * (np.abs(v[:, 0]) < 0.12)]), 0, 1)
    v, f, At = subdivide(v, f, dict(pin=pin, arm=A, fore=fore, up=up), 2); pin = np.clip(At['pin'], 0, 1); pin[pin < 0.02] = 0
    collider(); q = drape(v, f, pin, 44, shrink=-0.15, bend=0.2, stiff=13, shrink_w=np.clip(0.18 + At['arm'] * 1.1, 0, 1), selfd=0.002); np.savez(f'{OUT}/top.npz', v=q, f=np.array(f), arm=At['arm'], fore=At['fore'], up=At['up'])
elif what in ('pants', 'breech'):                                                                                # 발목을 묶은 바지 · 장화나 행전 속으로 넣은 바지
    zc = 0.125 if what == 'pants' else 0.345; test = (p[:, 2] < 1.13 * K) & (p[:, 2] > (zc - 0.06) * K) & (group('arm', 'fore', 'hand', 'chest') < 0.2); ids, f = pick(test); v = p[ids]; n = normals(v, f); z = v[:, 2] / K
    full = ss(zc + 0.005, zc + 0.13, z) * (1 - ss(0.86, 1.02, z)); v = v + n * (0.007 + (0.036 if what == 'pants' else 0.027) * full)[:, None]; pin = np.clip(np.maximum(1 - ss(zc, zc + 0.045, z), ss(1.02, 1.07, z)), 0, 1)
    v, f, At = subdivide(v, f, dict(pin=pin, full=full), 2); collider(); q = drape(v, f, np.clip(At['pin'], 0, 1), 46, shrink=-0.13, bend=0.2, stiff=12, shrink_w=np.clip(At['full'], 0, 1), selfd=0.002); np.savez(f'{OUT}/{what}.npz', v=q, f=np.array(f))
elif what == 'wide':                                                                                          # 넓은 소매: 팔 뒤로 늘어지는 자루. 팔이 눕는 셈 치고 뒤로 당겨 주름을 잡는다
    bpy.context.scene.gravity = (0, 7.6, -4.6); V, Q, A, T = [], [], [], []; NU, NV = 72, 58; x = np.load(f'{OUT}/top.npz')
    for s, k in (('L', 1), ('R', -1)):
        a, e, h = j('arm' + s), j('fore' + s), j('hand' + s); P = np.array([a + (e - a) * t for t in np.linspace(0.24, 1, 22)] + [e + (h - e) * t for t in np.linspace(0, 1.07, NV - 21)[1:]]); 
        for _ in range(6): P[1:-1] = (P[:-2] + P[2:] + 2 * P[1:-1]) / 4
        L = np.append(0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))); L /= L[-1]; R = np.zeros((NV, NU, 3)); th = np.linspace(0, 2 * np.pi, NU, endpoint=False)
        for i, c in enumerate(P):
            ax = P[min(i + 1, NV - 1)] - P[max(i - 1, 0)]; ax /= np.linalg.norm(ax); bk = np.array([0, 1.0, 0]); bk -= ax * (bk @ ax); bk /= np.linalg.norm(bk); sd = np.cross(ax, bk); u = L[i]; drop = 0.006 + 0.30 * ss(0.05, 0.9, u) ** 1.1; r = 0.062 + 0.016 * u; co, si = np.cos(th), np.sin(th)
            R[i] = c + bk * (np.where(co > 0, co * (r + drop), co * r))[:, None] + sd * (si * r * (1 - 0.25 * np.clip(co, 0, 1) * u))[:, None] + sd * (0.013 * u * np.clip(co + 0.5, 0, 1) * np.sin(co * 7 + u * 5 + k))[:, None]
        n0 = sum(map(len, V)); V.append(R.reshape(-1, 3)); idx = np.arange(NU * NV).reshape(NV, NU) + n0; nx = np.roll(idx, -1, 1); f = np.stack([idx[:-1], nx[:-1], nx[1:], idx[1:]], -1).reshape(-1, 4); Q.append(f if k > 0 else f); A.append(np.repeat(L, NU)); T.append(np.tile(th, NV))
    v, f, A, T = np.concatenate(V), np.concatenate(Q), np.concatenate(A), np.concatenate(T); pin = 1 - ss(0.0, 0.08, A); collider(); q = drape(v, f, pin, 40, bend=1.6, stiff=18, mass=0.3, selfd=0.004, damp=9); np.savez(f'{OUT}/wide.npz', v=q, f=f, U=T / (2 * np.pi), V=A, nu=NU, nv=NV)
elif what in ('tail', 'robe', 'chima'):
    tr = (group('hips', 'spine', 'chest', 'leg') > 0.6) & (np.arange(len(p)) < mh.BODY); z0, L, spread, slit = {'tail': (1.10, 0.42, 0.11, 14), 'robe': (1.10, 0.80, 0.16, 12), 'chima': (1.33, 1.22, 0.30, 0)}[what]; z0 *= K; L *= K
    NU, NV, PL, amp = {'tail': (300, 30, 26, 0.030), 'robe': (280, 48, 24, 0.034), 'chima': (330, 60, 40, 0.036)}[what]
    def ring(z): q = p[tr & (np.abs(p[:, 2] - z) < 0.02)]; return (q.max(0) + q.min(0)) / 2, (q.max(0) - q.min(0)) / 2
    c0, r0 = ring(z0); c1, r1 = ring(0.98 * K); v = np.zeros((NV + 1, NU + 1, 3)); t = np.linspace(0, 1, NV + 1); closed = slit == 0
    for i in range(NV + 1):
        s = t[i]; hip = ss(0, (z0 - 0.98 * K) / L + 0.02, s); e0, e1 = (-np.pi / 2, 1.5 * np.pi) if closed else (-np.pi / 2 - 0.12 + np.radians(slit) * 1.5 * s, 1.5 * np.pi + 0.14 - np.radians(slit) * 0.4 * s); th = np.linspace(e0, e1, NU + 1)
        gr = s ** (0.75 if what != 'tail' else 0.9) * spread; rx = r0[0] * (1 - hip) + r1[0] * hip + 0.014 + gr; ry = r0[1] * (1 - hip) + r1[1] * hip + 0.014 + gr * 1.15; cy = c0[1] * (1 - hip) + c1[1] * hip
        ph = (th * PL / (2 * np.pi)) % 1; tri = (0.5 - 0.5 * np.cos(2 * np.pi * ph)) - 0.5 if what == 'chima' else np.where(ph < 0.78, ph / 0.78, (1 - ph) / 0.22) - 0.5; a = (0.004 + amp * s ** 0.8) * tri; lap = 0 if closed else 0.013 * ss(1.5 * np.pi - 0.5, 1.5 * np.pi - 0.02, th)
        v[i, :, 0] = c0[0] + np.cos(th) * (rx + a + lap); v[i, :, 1] = cy + np.sin(th) * (ry + a + lap); v[i, :, 2] = z0 - s * L
    if closed: v = v[:, :-1]; N = NU; idx = np.arange((NV + 1) * N).reshape(NV + 1, N); nx = np.roll(idx, -1, 1); f = np.stack([idx[:-1], idx[1:], nx[1:], nx[:-1]], -1).reshape(-1, 4)
    else: N = NU + 1; idx = np.arange((NV + 1) * N).reshape(NV + 1, N); f = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
    x = np.load(f'{OUT}/pants.npz'); collider([(x['v'], x['f'])]); q = drape(v.reshape(-1, 3), f, np.repeat(1 - ss(0.0, 0.06, t), N), 44, bend=0.3, stiff=16, mass=0.32, wind=(14, (np.radians(-90), 0, np.radians(24))) if what != 'tail' else (8, (np.radians(-90), 0, np.radians(-20))), selfd=0.003)
    np.savez(f'{OUT}/{what}.npz', v=q, f=f, U=np.tile(np.linspace(0, 1, NU + 1)[:N], NV + 1), V=np.repeat(t, N), nu=N, nv=NV + 1, closed=closed)
