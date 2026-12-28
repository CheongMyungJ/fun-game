# 옷: 몸 자료에 딸린 얇은 옷본을 부풀려 옷감 계산으로 걸친다. python cloth.py coat|skirt|pants → OUT/<이름>.npz
import os, sys, pickle, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy, mh, stage as S
OUT = os.environ['OUT']; what = sys.argv[-1]
d = np.load(f'{OUT}/body.npz'); vt, F, FU, G = pickle.load(open(f'{OUT}/topo.pkl', 'rb')); p = d['pose']; names = list(d['names']); W = d['W']
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def J(b, tail=False): k = names.index(b); h = np.append(d['tail' if tail else 'head'][k], 1); return (d['M'][k] @ h)[:3] - [0, 0, d['low']]
def group(*keys): return W[:, [k for k, n in enumerate(names) if any(n.startswith(a) for a in keys)]].sum(1)
def along(a, b, q): ab = b - a; return ((q - a) @ ab) / (ab @ ab)


def pick(test):
    f = [F[k] for k, g in enumerate(G) if g == 'helper-tights' and all(test[i] for i in F[k])]; ids = np.unique([a for q in f for a in q]); m = {a: k for k, a in enumerate(ids)}
    return ids, [[m[a] for a in q] for q in f]


def normals(v, f):
    n = np.zeros_like(v)
    for q in f:
        c = np.cross(v[q[2]] - v[q[0]], v[q[-1]] - v[q[1]])
        for a in q: n[a] += c
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def subdivide(v, f, attrs, n):
    o = S.mesh('t', v, f)
    for k, a in attrs.items(): o.data.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', a.astype(np.float32))
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = n; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s')
    q = S.verts(o); ff = [list(a.vertices) for a in o.data.polygons]; A = {}
    for k in attrs: a = np.empty(len(q), np.float32); o.data.attributes[k].data.foreach_get('value', a); A[k] = a
    bpy.data.objects.remove(o); return q, ff, A


def collider(extra=()):
    sel = [F[k] for k, g in enumerate(G) if g == 'body']; o = S.mesh('body', p[:mh.BODY], sel); L = [o]
    for v, f in extra: L.append(S.mesh('c', v, f))
    for o in L: o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = 0.004; o.collision.cloth_friction = 12


def drape(v, f, pin, frames, shrink=0.0, bend=0.4, stiff=18, mass=0.3, wind=None, selfd=0.0025, gravity=1, shrink_w=None, damp=5):
    o = S.mesh('cloth', v, f); g = o.vertex_groups.new(name='pin')
    for k in np.nonzero(pin > 0.004)[0]: g.add([int(k)], float(pin[k]), 'REPLACE')
    m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 7; s.mass = mass; s.tension_stiffness = s.compression_stiffness = stiff; s.shear_stiffness = stiff * 0.4; s.bending_stiffness = bend; s.air_damping = 1.5
    s.tension_damping = s.compression_damping = damp; s.vertex_group_mass = 'pin'; s.shrink_min = shrink; s.effector_weights.gravity = gravity
    if shrink_w is not None:
        g2 = o.vertex_groups.new(name='sh'); [g2.add([int(k)], float(a), 'REPLACE') for k, a in enumerate(shrink_w)]; s.vertex_group_shrink = 'sh'; s.shrink_max = shrink; s.shrink_min = 0
    c = m.collision_settings; c.collision_quality = 3; c.distance_min = 0.004; c.use_self_collision = selfd > 0; c.self_distance_min = selfd or 0.002
    if wind:
        bpy.ops.object.effector_add(type='WIND', location=(0, -2, 1)); w = bpy.context.object; w.rotation_euler = wind[1]; w.field.strength = wind[0]; w.field.noise = 1.5
    m.point_cache.frame_end = frames + 2; t = time.time(); sc = bpy.context.scene
    for k in range(1, frames + 1): sc.frame_set(k)
    q = S.verts(o, True); print(what, len(v), 'v', frames, 'f', round(time.time() - t, 1), 's', '움직임', np.linalg.norm(q - v, axis=1).max().round(3)); return q


S.clear()
if what == 'coat':
    arm = group('upperarm', 'lowerarm', 'shoulder'); hand = group('wrist', 'metacarpal', 'finger')
    test = (p[:, 2] > 1.0) & (hand < 0.35) & ~((p[:, 2] < 1.12) & (arm + hand > 0.5) & (p[:, 2] < 0.98)); test |= (arm > 0.5) & (hand < 0.5)
    test &= (p[:, 2] < 1.62)
    ids, f = pick(test); v = p[ids]; n = normals(v, f); fore = np.zeros(len(v)); up = np.zeros(len(v))
    for s in 'LR':
        a, b = J(f'lowerarm01.{s}'), J(f'wrist.{s}'); side = (v[:, 0] > 0) == (s == 'L'); t = along(a, b, v); fore = np.where(side & (group('lowerarm')[ids] > 0.5), t, fore)
    A = arm[ids]; under = ss(0.42, 0.5, fore); puff = ss(-0.2, 0.3, fore) * (1 - under)
    off = 0.012 + 0.012 * A + 0.026 * puff; off = off * (1 - under) + 0.006 * under
    nb = [set() for _ in v]
    for q in f:
        for a in q: nb[a].update(q)
    nb = [list(a) for a in nb]; sm = ss(1.10, 1.16, v[:, 2]) * (1 - ss(1.46, 1.53, v[:, 2])) * (1 - ss(0.2, 0.6, A)); flat = v.copy()       # 가슴 밑 골을 편다
    for _ in range(14): flat = flat + (np.array([flat[a].mean(0) for a in nb]) - flat) * (0.6 * sm)[:, None]
    v = flat + n * (off + 0.008 * sm)[:, None]; pin = np.maximum.reduce([ss(0.44, 0.52, fore), 1 - ss(1.045, 1.12, v[:, 2]) * 1.0 - A, ss(1.53, 1.58, v[:, 2]) * (np.abs(v[:, 0]) < 0.12)]); pin = np.clip(pin, 0, 1)
    v, f, At = subdivide(v, f, dict(pin=pin, arm=A, fore=fore), 2); pin = np.clip(At['pin'], 0, 1); pin[pin < 0.02] = 0
    collider(); q = drape(v, f, pin, 46, shrink=-0.13, bend=0.25, stiff=14, shrink_w=np.clip(0.1 + At['arm'] * 1.1, 0, 1), selfd=0.002)
    np.savez(f'{OUT}/coat.npz', v=q, f=np.array(f), arm=At['arm'], fore=At['fore'])
elif what == 'pants':
    leg = group('upperleg', 'lowerleg', 'pelvis', 'root'); test = (p[:, 2] < 1.1) & (p[:, 2] > 0.2) & (group('clavicle', 'shoulder', 'upperarm', 'lowerarm', 'wrist', 'metacarpal', 'finger') < 0.2); ids, f = pick(test); v = p[ids]; n = normals(v, f)
    z = v[:, 2]; full = ss(0.36, 0.5, z) * (1 - ss(0.8, 1.0, z)); v = v + n * (0.008 + 0.03 * full)[:, None]; pin = np.maximum(1 - ss(0.33, 0.39, z), ss(1.0, 1.05, z))
    v, f, At = subdivide(v, f, dict(pin=pin, full=full), 2); collider(); q = drape(v, f, np.clip(At['pin'], 0, 1), 46, shrink=-0.12, bend=0.2, stiff=12, shrink_w=np.clip(At['full'], 0, 1), selfd=0.002)
    np.savez(f'{OUT}/pants.npz', v=q, f=np.array(f))
elif what == 'skirt':
    tr = (group('spine', 'pelvis', 'root', 'upperleg') > 0.6) & (np.arange(len(p)) < mh.BODY); z0, L = 1.085, 0.73; NU, NV, PL = 264, 42, 24
    def ring(z):
        q = p[tr & (np.abs(p[:, 2] - z) < 0.02)]; c = (q.max(0) + q.min(0)) / 2; r = (q.max(0) - q.min(0)) / 2; return c, r
    c0, r0 = ring(z0); c1, r1 = ring(0.98); gap = np.radians(15)
    v = np.zeros((NV + 1, NU + 1, 3)); t = np.linspace(0, 1, NV + 1)
    for j in range(NV + 1):
        s = t[j]; e0, e1 = -np.pi / 2 - 0.12 + 0.36 * s, 1.5 * np.pi + 0.14 - 0.10 * s; th = np.linspace(e0, e1, NU + 1); hip = ss(0, 0.17, s); rx = r0[0] * (1 - hip) + r1[0] * hip + 0.014 + 0.10 * s; ry = r0[1] * (1 - hip) + r1[1] * hip + 0.014 + 0.12 * s; cy = c0[1] * (1 - hip) + c1[1] * hip
        ph = (th * PL / (2 * np.pi)) % 1; tri = np.where(ph < 0.78, ph / 0.78, (1 - ph) / 0.22) - 0.5; a = (0.004 + 0.034 * s ** 0.8) * tri
        lap = 0.013 * ss(1.5 * np.pi - 0.5, 1.5 * np.pi - 0.02, th)                                                   # 여미는 자락은 바깥으로
        v[j, :, 0] = c0[0] + np.cos(th) * (rx + a + lap); v[j, :, 1] = cy + np.sin(th) * (ry + a + lap); v[j, :, 2] = z0 - s * L
    idx = np.arange((NV + 1) * (NU + 1)).reshape(NV + 1, NU + 1); f = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
    pin = np.repeat(1 - ss(0.0, 0.05, t), NU + 1); extra = []
    if os.path.exists(f'{OUT}/pants.npz'): x = np.load(f'{OUT}/pants.npz'); extra = [(x['v'], x['f'])]
    collider(extra); q = drape(v.reshape(-1, 3), f, pin, 42, bend=0.35, stiff=16, mass=0.32, wind=(30, (np.radians(-90), 0, np.radians(28))), selfd=0.003)
    U = np.tile(np.linspace(0, 1, NU + 1), NV + 1); V = np.repeat(t, NU + 1); np.savez(f'{OUT}/skirt.npz', v=q, f=f, U=U, V=V)
