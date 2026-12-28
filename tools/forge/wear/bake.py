# 촘촘한 옷의 굴곡·그늘·무늬 자리를 가벼운 모델의 그림으로 굽는다. SEX=m python bake.py [빠르게] → OUT/low.pkl, 그림 세 장
#   결(normal) · 하나(tone: 그늘, 둘째 빛깔 자리, 무늬) · 둘(edge: 모서리 닳음)
import os, sys, pickle, time
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import numpy as np, bpy, bmesh, mh, stage as S
OUT = os.environ['OUT']; FEM = os.environ['FEM']; RES = int(os.environ.get('RES', 2048)); T0 = time.time()
d = np.load(f'{OUT}/body.npz'); vt, F, FU, G = pickle.load(open(f'{OUT}/topo.pkl', 'rb')); p = d['pose']; gear = pickle.load(open(f'{OUT}/gear.pkl', 'rb'))
S.clear(); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = False
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


class M:
    def __init__(s, name, grain):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.pos = s.n('ShaderNodeTexCoord').outputs['Object']; pt = s.n('ShaderNodeNewGeometry').outputs['Pointiness']; ao = s.attr('ao')
        n1, n2 = s.noise(11, 5), s.noise({'cloth': 170, 'leather': 60, 'metal': 34}[grain], 3); cav = s.step(pt, 0.40, 0.5); s.e = s.step(pt, 0.51, 0.575)
        k = s.mul(s.step(ao, 0.12, 0.92, 0.42, 1.0), s.mul(s.step(cav, 0, 1, 0.72, 1.0), s.step(n1, 0.2, 0.8, 0.93, 1.05))); k = s.mul(s.math('ADD', k, s.mul(s.e, {'cloth': 0.10, 'leather': 0.16, 'metal': 0.2}[grain])), 0.8)
        g = s.noise(520, 2) if grain == 'cloth' else s.n('ShaderNodeTexVoronoi', {'Vector': s.pos, 'Scale': 420}).outputs['Distance'] if grain == 'leather' else n2; h = s.math('ADD', s.mul(g, 0.35 if grain == 'cloth' else 0.7), s.mul(n2, 0.4)); trim, pat = s.attr('trim'), 0.0
        if grain == 'cloth':
            uv = s.n('ShaderNodeSeparateXYZ', {0: s.n('ShaderNodeUVMap', uv_map='pat').outputs[0]}); im = s.n('ShaderNodeTexImage', {'Vector': s.n('ShaderNodeCombineXYZ', {0: uv.outputs[0], 1: uv.outputs[1]}).outputs[0]}); im.image = bpy.data.images.load(f'{OUT}/vine.png', check_existing=True); im.image.colorspace_settings.name = 'Non-Color'; pat = s.mul(im.outputs[0], trim); h = s.math('ADD', h, s.mul(pat, 1.1))
        b = s.n('ShaderNodeBsdfPrincipled'); s.t.links.new(s.n('ShaderNodeBump', {'Height': h, 'Distance': {'cloth': 0.0005, 'leather': 0.0006, 'metal': 0.0005}[grain], 'Strength': 1.0}).outputs[0], b.inputs['Normal'])
        s.o = {'normal': b, 'tone': s.emit(k, trim, pat), 'edge': s.emit(s.e, ao, 0.0)}; s.out = s.n('ShaderNodeOutputMaterial'); s.use('normal')
    def emit(s, *c): return s.n('ShaderNodeEmission', {0: s.n('ShaderNodeCombineColor', dict(enumerate(c))).outputs[0]})
    def n(s, k, inp=None, **pr):
        a = s.t.nodes.new(k)
        for q, v in pr.items(): setattr(a, q, v)
        for q, v in (inp or {}).items():
            if hasattr(v, 'is_output'): s.t.links.new(v, a.inputs[q])
            else: a.inputs[q].default_value = v
        return a
    def attr(s, k): a = s.n('ShaderNodeAttribute'); a.attribute_name = k; return a.outputs['Fac']
    def math(s, op, a, b): return s.n('ShaderNodeMath', {0: a, 1: b}, operation=op).outputs[0]
    def mul(s, a, b): return s.math('MULTIPLY', a, b)
    def step(s, a, lo, hi, x0=0.0, x1=1.0): return s.n('ShaderNodeMapRange', {'Value': a, 'From Min': lo, 'From Max': hi, 'To Min': x0, 'To Max': x1}, interpolation_type='SMOOTHSTEP').outputs[0]
    def noise(s, scale, detail): return s.n('ShaderNodeTexNoise', {'Vector': s.pos, 'Scale': scale, 'Detail': detail, 'Roughness': 0.6}).outputs[0]
    def use(s, k): s.t.links.new(s.o[k].outputs[0], s.out.inputs['Surface'])


MAT = {k: M(k, k) for k in ('cloth', 'leather', 'metal')}; KIND = dict(leather='leather', dark='leather', boot='leather', brass='metal', iron='metal', lacquer='metal'); hi, low, GRID, NET = {}, {}, {}, {}
def uvlayer(o, name, uv): L = o.data.uv_layers.new(name=name); I = np.empty(len(o.data.loops), int); o.data.loops.foreach_get('vertex_index', I); L.data.foreach_set('uv', uv[I].ravel())
def put(name, v, f, kind='cloth', trim=None, pat=None, grid=None):
    o = S.mesh(name, v, f, mat=MAT[kind].m); hi[name] = o; n = len(o.data.vertices); o.data.attributes.new('trim', 'FLOAT', 'POINT').data.foreach_set('value', (np.zeros(n) if trim is None else trim).astype(np.float32))
    if grid is not None: GRID[name] = 1; uvlayer(o, 'UVMap', grid)
    uvlayer(o, 'pat', np.full((n, 2), 0.5) if pat is None else pat); return o
def cut(v, f, val, keep=lambda a: a > 0):
    """val = 0 인 줄을 따라 반듯이 자른다(val > 0 인 쪽을 남긴다)"""
    v, val = list(map(np.array, v)), list(val); out = []; E = {}
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in E: t = val[k[0]] / (val[k[0]] - val[k[1]]); E[k] = len(v); v.append(v[k[0]] + (v[k[1]] - v[k[0]]) * t); val.append(0.0)
        return E[k]
    for q in f:
        q = list(map(int, q)); s = [val[a] > 0 for a in q]
        if all(s): out.append(q); continue
        if not any(s): continue
        r = []
        for i, a in enumerate(q):
            c = q[(i + 1) % len(q)]
            if s[i]: r.append(a)
            if s[i] != s[(i + 1) % len(q)]: r.append(mid(a, c))
        if len(r) >= 3: out.append(r)
    return np.array(v), out
def whole(v, f):                                                                                                  # 자르고 남은 부스러기를 버리고 가장 큰 덩어리만 남긴다
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as CC
    e = np.array([(p_[i], p_[i - 1]) for p_ in f for i in range(len(p_))]); lab = CC(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(v), len(v))), directed=False)[1]; big = np.bincount(lab[e[:, 0]]).argmax(); f = [p_ for p_ in f if lab[p_[0]] == big]
    u = np.unique(np.concatenate([np.asarray(p_) for p_ in f])); m = np.full(len(v), -1); m[u] = np.arange(len(u)); return v[u], [m[np.asarray(p_)] for p_ in f]
def ease(v, k, w=None):                                                                                          # 격자의 잔 구김을 편다
    for _ in range(k): q = v.copy(); q[1:-1, 1:-1] = (v[:-2, 1:-1] + v[2:, 1:-1] + v[1:-1, :-2] + v[1:-1, 2:]) / 4; q[-1, 1:-1] = (v[-1, :-2] + v[-1, 2:]) / 2; v = v + (q - v) * (0.6 if w is None else w)
    return v
def choose(v, n, ax):                                                                                             # 격자에서 모양을 가장 잘 지키는 칸 n 개
    a = v if ax == 1 else v.transpose(1, 0, 2); N = a.shape[1]; S_ = [0, N - 1]; w = np.linspace(0.6, 1, a.shape[0])[:, None] if ax == 1 else 1.0
    while len(S_) < n:
        S_.sort(); best = (0, None)
        for p_, q_ in zip(S_[:-1], S_[1:]):
            if q_ - p_ < 2: continue
            t = np.arange(p_ + 1, q_); u = ((t - p_) / (q_ - p_))[None, :, None]; e = np.linalg.norm(a[:, t] - (a[:, p_:p_ + 1] * (1 - u) + a[:, q_:q_ + 1] * u), axis=2) * w; e = np.sqrt((e ** 2).mean(0)) + 1e-5 * np.minimum(t - p_, q_ - t); i = e.argmax()
            if e[i] > best[0]: best = (e[i], t[i])
        S_.append(int(best[1]))
    return sorted(S_)
def vneck(x): f = x['f']; c = x['v'][f].mean(1); xo = 0.074 * (c[:, 2] - 1.41) / 0.17; return f[~((c[:, 1] < 0.03) & (c[:, 2] > 1.41) & (np.abs(c[:, 0]) < xo)) & (c[:, 2] > 1.06) & (c[:, 2] < 1.60)]
x = np.load(f'{OUT}/top.npz'); PATH = np.load(f'{OUT}/collar.npz')
if 1:                                                                                                             # 깃의 가운뎃줄 안쪽을 반듯이 잘라 낸다
    q = PATH['collar']; v = x['v']; from scipy.spatial import cKDTree; dist, i = cKDTree(q[:, :3]).query(v); w = ((v - q[i, :3]) * q[i, 4:7]).sum(1); sg = 1.0 if ((v[:, 2] < 1.5) & (v[:, 0] > 0.1) & (dist < 0.06) & (w > 0)).sum() > ((v[:, 2] < 1.5) & (v[:, 0] > 0.1) & (dist < 0.06) & (w < 0)).sum() else -1.0
    inn = (v[:, 1] < 0.03) & (v[:, 2] > 1.41) & (np.abs(v[:, 0]) < 0.074 * (v[:, 2] - 1.41) / 0.17); val = np.where(dist < 0.075, w * sg + 0.004, np.where(inn, -0.05, 0.05)); nk = d['j_neck']; val = np.where((dist > 0.03) & (np.hypot(v[:, 0] - nk[0], v[:, 1] - nk[1] - 0.012) < 0.062) & (v[:, 2] > 1.55), -0.05, val); val = np.where(v[:, 2] < 1.404, 0.05, val)
    f = x['f']; c = v[f].mean(1); V2, F2 = cut(v, f[c[:, 2] > 1.06], np.minimum(val, 0.05)); from scipy.spatial import cKDTree as KD; V2, F2 = whole(V2, F2); near = KD(v).query(V2)[1]; fo = x['fore'][near]; put('top', V2, F2, trim=ss(0.90, 0.905, fo), pat=np.stack([V2[:, 1] * 8, (fo - 0.90) / 0.08], 1))
for n, src, hem, lap in (('tail', OUT, 0.055, 1), ('robe', OUT, 0.05, 1), ('chima', FEM, 0.075, 0)):                          # 자락: 폭과 길이를 그대로 펼친다
    x = np.load(f'{src}/{n}.npz'); nu, nv = int(x['nu']), int(x['nv']); v = x['v'].reshape(nv, nu, 3); f = x['f']; closed = bool(x['closed'])
    if closed: v = ease(np.concatenate([v[:, -8:], v, v[:, :8]], 1), 1)[:, 8:-8]
    else: v = ease(v, 1)
    z = v[-1, :, 2]; zz = np.concatenate([z[-40:], z, z[:40]]) if closed else np.concatenate([np.full(40, z[:12].mean()), z, np.full(40, z[-12:].mean())])                           # 밑단은 거의 반듯하게
    for _ in range(160): zz[1:-1] = (zz[:-2] + zz[2:] + 2 * zz[1:-1]) / 4
    v[..., 2] += (zz[40:-40] - z)[None] * (np.linspace(0, 1, nv) ** 1.5)[:, None]; wv = np.concatenate([v, v[:, :1]], 1) if closed else v; a = np.concatenate([np.zeros((nv, 1)), np.cumsum(np.linalg.norm(np.diff(wv, axis=1), axis=2), 1)], 1); wd = a[:, -1].max(); b = np.append(0, np.cumsum(np.linalg.norm(np.diff(v, axis=0), axis=2).mean(1))); Lh = b[-1]
    if closed: v = wv; idx = np.arange(nv * (nu + 1)).reshape(nv, nu + 1); f = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
    U = a.mean(0)[None].repeat(nv, 0); V = (Lh - b)[:, None].repeat(U.shape[1], 1); side = np.minimum(U, U[:, -1:] - U) if lap else np.full_like(U, 9.0); tr = np.maximum((V < hem) * 1.0, (side < 0.038) * 1.0)
    if not lap: tr = np.maximum(tr, (V > Lh - 0.05) * 1.0)
    P = np.where((V < hem)[..., None], np.stack([U / 0.165, V / hem], -1), np.stack([V / 0.12, side / 0.038], -1)); k = 0.62 if n != 'tail' else 0.9; put(n, v.reshape(-1, 3), f, trim=tr.ravel(), pat=P.reshape(-1, 2), grid=np.stack([U, V], -1).reshape(-1, 2) * k); NET[n] = [(v, False, choose(v, {'tail': 9, 'robe': 13, 'chima': 14}[n], 0), choose(v, {'tail': 105, 'robe': 99, 'chima': 121}[n], 1), np.stack([U, V], -1) * k)]
for n in ('pants', 'breech'): x = np.load(f'{OUT}/{n}.npz'); c = x['v'][x['f']].mean(1); put(n, x['v'], x['f'][c[:, 2] < 0.95])
x = np.load(f'{OUT}/wide.npz'); nu, nv = int(x['nu']), int(x['nv']); v = x['v'][:nu * nv].reshape(nv, nu, 3); v = ease(np.concatenate([v[:, -10:], v, v[:, :10]], 1), 7)[:, 10:-10]; v = np.concatenate([v, v[:, :1]], 1); idx = np.arange(nv * (nu + 1)).reshape(nv, nu + 1); f = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
a = np.concatenate([np.zeros((nv, 1)), np.cumsum(np.linalg.norm(np.diff(v, axis=1), axis=2), 1)], 1); b = np.append(0, np.cumsum(np.linalg.norm(np.diff(v, axis=0), axis=2).mean(1))); Vv = (b[-1] - b)[:, None].repeat(nu + 1, 1); w0 = a[-1, -1]; Uv = np.linspace(0, w0, nu + 1)[None].repeat(nv, 0); put('wide', v.reshape(-1, 3), f, trim=(Vv < 0.05).ravel() * 1.0, pat=np.stack([Uv / 0.15, Vv / 0.05], -1).reshape(-1, 2), grid=np.stack([Uv, Vv], -1).reshape(-1, 2)); NET['wide'] = [(v, False, choose(v, 15, 0), choose(v, 29, 1), np.stack([Uv, Vv], -1))]
def outward(o): bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
for n, (v, f, m, xx) in gear.items():
    if n.endswith('R'): continue                                                                                      # 오른쪽은 왼쪽을 되비춘다
    pat = tr = None
    if xx.get('grid'): NET[n] = [(np.array(a), b, c, e, None, g) for a, b, c, e, g in xx['grid']]
    if n in ('collar',): q = PATH[n]; i = np.argmin(((v[:, None] - q[None, :, :3]) ** 2).sum(2), 1); w = ((v - q[i, :3]) * q[i, 4:7]).sum(1); pat = np.stack([q[i, 3] / 0.12, np.clip(w / 0.046 + 0.5, -0.02, 1.02)], 1); tr = np.ones(len(v))
    if n == 'tails': tr = (v[:, 2] < np.quantile(v[:, 2], 0.10)) * 1.0
    outward(put(n, v, f, KIND.get(m, 'cloth'), tr, pat))
body = S.mesh('body', p[:mh.BODY], [F[k] for k, g in enumerate(G) if g == 'body']); body.scale = (0.997,) * 3
def one(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
bpy.ops.mesh.primitive_plane_add(size=6); sc.render.bake.target = 'VERTEX_COLORS'; sc.cycles.samples = 32; w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = 0.3
for o in hi.values(): o.hide_render = True
PAIR = {'lamL': ['cordL'], 'cordL': ['lamL'], 'bracerL': ['vambL', 'strapL'], 'bootL': ['bstrapL', 'cuffL', 'soleL'], 'sash': ['tails'], 'belt': ['brass']}
for n, o in hi.items():
    c = o.data.color_attributes.new('ao', 'BYTE_COLOR', 'POINT'); o.data.color_attributes.active_color = c; one(o); L = [o] + [hi[q] for q in PAIR.get(n, [])]; body.hide_render = n in ('chima', 'lamL', 'cordL')
    for q in L: q.hide_render = False
    bpy.ops.object.bake(type='AO')
    for q in L: q.hide_render = True
print('그늘', round(time.time() - T0, 1), flush=True); sc.render.bake.target = 'IMAGE_TEXTURES'

TRI = dict(top=3600, tail=2600, robe=3400, chima=3400, pants=1700, breech=1500, wide=1100, collar=1, dong=1, inner=1, sash=760, tails=420, belt=300, brass=760, bracerL=420, strapL=280, vambL=300, lamL=2000, yokeL=220, bootL=1300, soleL=170, bstrapL=300, cuffL=240)
SCALE = dict(brass=1.5, vambL=1.4, lamL=1.35, strapL=1.2, bracerL=1.25, collar=1.35, dong=1.0, belt=1.2, chima=0.62, robe=0.62, tail=0.9, soleL=0.6, pants=0.85, breech=0.85)
def weave(L):                                                                                                      # 골라낸 줄과 칸으로 짠 가벼운 모양: 점, 면, 면마다의 무늬 자리
    V, Q, C = [], [], []; n0 = 0; at = 0.0
    for a, close, rs, cs, uv, *en in L:
        rs, cs = list(rs), list(cs); g = a[np.ix_(rs, cs)]; M_, N_ = g.shape[:2]; col = cs + ([cs[0]] if close else [])
        if uv is None: ln = np.linalg.norm(np.diff(np.concatenate([a, a[:, :1]], 1) if close else a, axis=1), axis=2).mean(0); u = np.append(0, np.cumsum(ln)); w = np.append(0, np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=2).mean(1))); uv_ = lambda i, j: (at + (u[cs[j]] if j < N_ else u[-1]), w[rs[i]])
        else: uv_ = lambda i, j: tuple(uv[rs[i], cs[j]])
        V.append(g.reshape(-1, 3))
        for i in range(M_ - 1):
            for j in range(N_ if close else N_ - 1): e = (j + 1) % N_; Q.append([n0 + i * N_ + j, n0 + (i + 1) * N_ + j, n0 + (i + 1) * N_ + e, n0 + i * N_ + e]); C += [uv_(i, j), uv_(i + 1, j), uv_(i + 1, j + 1), uv_(i, j + 1)]
        if en and en[0]:
            for i in (0, M_ - 1): r = [n0 + i * N_ + j for j in range(N_)]; r = r if i == 0 else r[::-1]; Q.append(r); C += [uv_(i, 0)] * N_
        if uv is None: at += u[-1] + 0.02
        n0 += M_ * N_
    return np.concatenate(V), Q, np.array(C)
def outface(o, ref):                                                                                              # 촘촘한 것과 같은 쪽을 보게
    t = bvh(ref); s = 0
    for q in o.data.polygons:
        h = t.find_nearest(q.center)
        if h[0] is not None: s += np.sign(h[1].dot(q.normal)) * q.area
    if s < 0: o.data.flip_normals()
from mathutils.bvhtree import BVHTree
def bvh(o): return BVHTree.FromPolygons([v.co for v in o.data.vertices], [list(q.vertices) for q in o.data.polygons])
for n, o0 in hi.items():
    if n not in TRI: continue
    if n in NET:
        v, f, c = weave(NET[n]); o = S.mesh('low_' + n, v, f); L = o.data.uv_layers.new(name='UVMap'); L.data.foreach_set('uv', c.ravel()); GRID[n] = 1
        for q in o.data.polygons: q.use_smooth = True
        outface(o, o0); low[n] = o; continue
    o = o0.copy(); o.data = o0.data.copy(); bpy.context.collection.objects.link(o); o.name = 'low_' + n; o.data.materials.clear(); me = o.data
    for a in list(me.color_attributes): me.color_attributes.remove(a)
    me.uv_layers.remove(me.uv_layers['pat']); me.calc_loop_triangles(); k = len(me.loop_triangles)
    if TRI[n] < k: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = TRI[n] / k; one(o); bpy.ops.object.modifier_apply(modifier='d')
    if n not in GRID: o.data.uv_layers.new(name='UVMap')
    low[n] = o
def halves(c, lo, hi_, ax):
    zz = np.linspace(lo, hi_, 24); mid = []
    for a in zz: k = np.abs(c[:, 2] - a) < (hi_ - lo) / 20 + 0.01; mid.append((c[k, ax].min() + c[k, ax].max()) / 2 if k.sum() > 3 else np.nan)
    mid = np.array(mid); g = ~np.isnan(mid); return (c[:, ax] > np.interp(c[:, 2], zz[g], mid[g])).astype(int)
def regions(n, c):
    if n == 'top':
        x = np.load(f'{OUT}/top.npz'); arm = np.array([x['arm'][((x['v'] - a) ** 2).sum(1).argmin()] for a in c]) > 0.5; r = halves(c[~arm], 1.05, 1.62, 1); R = np.zeros(len(c), int); R[~arm] = r
        for sd, s in ((1, 'L'), (-1, 'R')):
            k = arm & (np.sign(c[:, 0]) == sd); J = [d['j_arm' + s], d['j_fore' + s], d['j_hand' + s]]; q = c[k]; best = np.full(len(q), 9.0); yy = np.zeros(len(q))
            for a, b in zip(J[:-1], J[1:]): t = np.clip(((q - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); w = a + t[:, None] * (b - a); e = np.linalg.norm(q - w, axis=1); m = e < best; best[m] = e[m]; yy[m] = w[m, 1]
            R[k] = (4 if sd > 0 else 6) + (q[:, 1] > yy)
        return R
    if n in ('pants', 'breech'): k = c[:, 0] > 0; R = np.zeros(len(c), int); R[k] = halves(c[k], 0.12, 0.92, 1); R[~k] = 2 + halves(c[~k], 0.12, 0.92, 1); return R
    if n == 'bootL': return halves(c, 0.0, 0.45, 0)
def unwrap(n, o):
    me = o.data
    if n not in GRID:
        one(o); c = np.array([q.center[:] for q in me.polygons]); R = regions(n, c)
        if R is not None:
            for _ in range(6): bm = bmesh.new(); bm.from_mesh(me); R = np.array([(lambda L: max(set(L), key=lambda a: (L.count(a), a == R[q.index])))([R[g.index] for e in q.edges for g in e.link_faces if g is not q] + [R[q.index]]) for q in bm.faces]); bm.free()
            bm = bmesh.new(); bm.from_mesh(me)
            for e in bm.edges: e.seam = bool(len(e.link_faces) == 2 and R[e.link_faces[0].index] != R[e.link_faces[1].index])
            bm.to_mesh(me); bm.free()
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        if R is None: bpy.ops.uv.smart_project(angle_limit=np.radians(66), island_margin=0.0, correct_aspect=False)
        else: bpy.ops.uv.unwrap(method='MINIMUM_STRETCH', margin=0.0, iterations=40)
        bpy.ops.object.mode_set(mode='OBJECT')
    # 실제 크기에 맞춘 배율로: 넓이의 비
    uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); me.calc_loop_triangles(); t = np.array([q.loops[:] for q in me.loop_triangles]); q = uv[t]; au = np.abs((q[:, 1, 0] - q[:, 0, 0]) * (q[:, 2, 1] - q[:, 0, 1]) - (q[:, 1, 1] - q[:, 0, 1]) * (q[:, 2, 0] - q[:, 0, 0])).sum() / 2; av = sum(a.area for a in me.loop_triangles); me.uv_layers[0].data.foreach_set('uv', (uv * np.sqrt(av / au) * SCALE.get(n, 1.0)).ravel())
for n, o in low.items(): m = o.modifiers.new('t', 'TRIANGULATE'); one(o); bpy.ops.object.modifier_apply(modifier='t'); unwrap(n, o)
bpy.ops.object.select_all(action='DESELECT')
for o in low.values(): o.select_set(True)
bpy.context.view_layer.objects.active = next(iter(low.values())); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', margin=0.003, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
print('펼침', round(time.time() - T0, 1), {n: len(o.data.polygons) for n, o in low.items()}, flush=True)
img = {k: bpy.data.images.new(k, RES, RES, alpha=False, float_buffer=False) for k in ('normal', 'tone', 'edge')}; lm = bpy.data.materials.new('low'); lm.use_nodes = True; tn = lm.node_tree.nodes.new('ShaderNodeTexImage'); lm.node_tree.nodes.active = tn
for o in low.values(): o.data.materials.append(lm)
for k in img: img[k].colorspace_settings.name = 'Non-Color'
for o in [*hi.values(), *low.values(), body, bpy.data.objects['Plane']]: o.hide_render = True
b = sc.render.bake; b.use_selected_to_active = True; b.margin = 8; b.use_clear = False
for k in img:
    tn.image = img[k]; sc.cycles.samples = 4
    for m in MAT.values(): m.use(k)
    for n, o in low.items():
        L = [hi[n]] + [hi[q] for q in {'lamL': ['cordL']}.get(n, [])]; bpy.ops.object.select_all(action='DESELECT')
        for q in L: q.hide_render = False; q.select_set(True)
        o.hide_render = False; o.select_set(True); bpy.context.view_layer.objects.active = o; thin = n in ('top', 'tail', 'robe', 'chima', 'pants', 'breech', 'wide'); b.cage_extrusion = 0.007 if thin else 0.006 if n in ('collar', 'dong', 'inner') else 0.004; b.max_ray_distance = 0.016 if thin else 0.013 if n in ('collar', 'dong', 'inner') else 0.010; bpy.ops.object.bake(type='NORMAL' if k == 'normal' else 'EMIT')
        for q in L + [o]: q.hide_render = True
    img[k].filepath_raw = f'{OUT}/wear_{k}.png'; img[k].file_format = 'PNG'; img[k].save(); print(k, round(time.time() - T0, 1), flush=True)
P = {}
for n, o in low.items():
    me = o.data; v = S.verts(o); me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('loops', t); vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uv); P[n] = dict(v=v, loop=t, vi=vi, uv=uv.reshape(-1, 2), n=np.array([a.normal[:] for a in me.vertices]))
pickle.dump(P, open(f'{OUT}/low.pkl', 'wb')); print('끝', round(time.time() - T0, 1), sum(len(a['loop']) // 3 for a in P.values()))
