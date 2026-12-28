# 공개 인체 자료(MakeHuman, CC0)를 읽어 몸을 빚고 자세를 잡는다. 단위는 미터, 블렌더 축(위 +z, 앞 -y, 캐릭터의 왼쪽 +x).
import json, os
import numpy as np

MH = os.environ.get('MH', '/home/user/makehumancommunity/makehuman/makehuman/data')
BODY = 13380


def read_obj(path):
    v, vt, faces, fuv, grp, cur = [], [], [], [], [], ''
    for line in open(path):
        p = line.split()
        if not p: continue
        if p[0] == 'v': v.append([float(a) for a in p[1:4]])
        elif p[0] == 'vt': vt.append([float(a) for a in p[1:3]])
        elif p[0] == 'g': cur = p[1]
        elif p[0] == 'f':
            q = [a.split('/') for a in p[1:]]
            faces.append([int(a[0]) - 1 for a in q]); fuv.append([int(a[1]) - 1 for a in q]); grp.append(cur)
    return np.array(v), np.array(vt), faces, fuv, grp


def target(v, name, w):
    if not w: return
    p = f'{MH}/targets/{name}.target'
    a = np.array([[float(x) for x in l.split()[:4]] for l in open(p) if l.strip() and l[0] not in '#"'])
    if len(a): v[a[:, 0].astype(int)] += a[:, 1:4] * w


def to_blender(v):
    return np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1) * 0.1


class Rig:
    def __init__(self, v):
        r = json.load(open(f'{MH}/rigs/default.mhskel')); w = json.load(open(f'{MH}/rigs/default_weights.mhw'))['weights']
        J = {k: v[i].mean(0) for k, i in r['joints'].items()}
        names, B = [], r['bones']
        def add(n):
            if n in names: return
            p = B[n]['parent']
            if p: add(p)
            names.append(n)
        for n in B: add(n)
        self.names, self.i = names, {n: k for k, n in enumerate(names)}
        self.parent = [self.i[B[n]['parent']] if B[n]['parent'] else -1 for n in names]
        self.head = np.array([J[B[n]['head']] for n in names]); self.tail = np.array([J[B[n]['tail']] for n in names])
        W = np.zeros((len(v), len(names)), np.float32)
        for n, l in w.items():
            if n in self.i:
                a = np.array(l); W[a[:, 0].astype(int), self.i[n]] = a[:, 1]
        s = W.sum(1); W[s == 0, 0] = 1; W /= W.sum(1, keepdims=True)
        self.W = W

    def pose(self, rot, move=(0, 0, 0)):
        """rot: {뼈: 3x3 회전(세상 기준, 제 관절을 축으로)} → 뼈마다 4x4"""
        M = [None] * len(self.names)
        for k, n in enumerate(self.names):
            L = np.eye(4); R = rot.get(n)
            if R is not None: h = self.head[k]; L[:3, :3] = R; L[:3, 3] = h - R @ h
            p = self.parent[k]
            if p < 0: G = np.eye(4); G[:3, 3] = move; M[k] = G @ L
            else: M[k] = M[p] @ L
        self.M = np.array(M); return self.M

    def skin(self, v, W=None):
        T = np.einsum('ij,jkl->ikl', self.W if W is None else W, self.M)
        return np.einsum('ijk,ik->ij', T[:, :3, :3], v) + T[:, :3, 3]


def rot(axis, deg):
    a = np.array(axis, float); a /= np.linalg.norm(a); t = np.radians(deg); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K


def macro(v, sex='male', muscle=0.6, weight=0.45, height=0.6, ideal=0.8, race='asian'):
    target(v, f'macrodetails/{race}-{sex}-young', 1)
    def mix(x): return {'min': max(0, 1 - 2 * x), 'average': 1 - abs(2 * x - 1), 'max': max(0, 2 * x - 1)}
    for m, a in mix(muscle).items():
        for w, b in mix(weight).items():
            if a * b < 1e-4: continue
            k = f'{sex}-young-{m}muscle-{w}weight'
            target(v, f'macrodetails/universal-{k}', a * b)
            target(v, f'macrodetails/height/{k}-{"max" if height > 0.5 else "min"}height', a * b * abs(2 * height - 1))
            target(v, f'macrodetails/proportions/{k}-idealproportions', a * b * ideal)


def proxy(path, v):
    """몸에 맞춰 붙는 자료(눈·눈썹·속눈썹·머리카락): 삼각형마다의 무게와 어긋남으로 자리를 푼다. v 는 데시미터 원래 축."""
    d = json.load(open(path)); I = np.array(d['ref_vIdxs']); W = np.array(d['weights']); O = np.array(d['offsets'])
    p = (v[I] * W[..., None]).sum(1) + O
    F, U, f, k = [], [], d['faces'], 0
    uv = np.array(d['uvs'][0]).reshape(-1, 2)
    while k < len(f):
        t = f[k]; n = 4 if t & 1 else 3; k += 1
        F.append(f[k:k + n]); k += n
        if t & 2: k += 1
        if t & 8: U.append([tuple(uv[a]) for a in f[k:k + n]]); k += n
        if t & 16: k += 1
        if t & 32: k += n
    return p, F, U, I, W
