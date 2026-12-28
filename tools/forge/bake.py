# 촘촘한 모델의 굴곡·재질·그늘을 가벼운 모델의 그림 세 장(색, 결, 그늘·거칠기·쇠)으로 굽는다. python bake.py cloth|hard
import os, sys, pickle, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy, mh, stage as S
OUT = os.environ['OUT']; which = sys.argv[-1]; RES = int(os.environ.get('RES', 2048)); T0 = time.time()
d = np.load(f'{OUT}/body.npz'); vt, F, FU, G = pickle.load(open(f'{OUT}/topo.pkl', 'rb')); p = d['pose']; gear = pickle.load(open(f'{OUT}/gear.pkl', 'rb')); band = pickle.load(open(f'{OUT}/headband.pkl', 'rb'))
S.clear(); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 8; sc.cycles.use_denoising = False


# ── 재질 ────────────────────────────────────────────
class M:
    def __init__(s, name): s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.pos = s.n('ShaderNodeTexCoord').outputs['Object']; s.geo = s.n('ShaderNodeNewGeometry'); s.ao = s.attr('ao')
    def n(s, k, inp=None, **pr):
        a = s.t.nodes.new(k)
        for q, v in pr.items(): setattr(a, q, v)
        for q, v in (inp or {}).items():
            if v is None: continue
            if hasattr(v, 'is_output'): s.t.links.new(v, a.inputs[q])
            else: a.inputs[q].default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and a.inputs[q].type == 'RGBA' else v
        return a
    def attr(s, k): a = s.n('ShaderNodeAttribute'); a.attribute_name = k; return a.outputs['Fac']
    def math(s, op, a, b=0.0, c=None, clamp=False): return s.n('ShaderNodeMath', {0: a, 1: b, 2: c}, operation=op, use_clamp=clamp).outputs[0]
    def step(s, a, lo, hi, x0=0.0, x1=1.0): return s.n('ShaderNodeMapRange', {'Value': a, 'From Min': lo, 'From Max': hi, 'To Min': x0, 'To Max': x1}, interpolation_type='SMOOTHSTEP').outputs[0]
    def noise(s, scale, detail=4, rough=0.55, vec=None): return s.n('ShaderNodeTexNoise', {'Vector': vec or s.pos, 'Scale': scale, 'Detail': detail, 'Roughness': rough}).outputs[0]
    def voro(s, scale, feat='F1'): return s.n('ShaderNodeTexVoronoi', {'Vector': s.pos, 'Scale': scale}, feature=feat).outputs['Distance']
    def mix(s, f, a, b, mode='MIX'):
        if isinstance(b, (int, float)): return s.math('ADD', a, s.math('MULTIPLY', f, s.math('SUBTRACT', b, a)))      # 색이 아니라 값
        q = s.n('ShaderNodeMix', data_type='RGBA', blend_type=mode)
        for i, v in ((0, f), (6, a), (7, b)):
            if hasattr(v, 'is_output'): s.t.links.new(v, q.inputs[i])
            else: q.inputs[i].default_value = (*v, 1) if isinstance(v, tuple) else v
        return q.outputs[2]
    def image(s, path, u, v):
        c = s.n('ShaderNodeCombineXYZ', {0: u, 1: v}).outputs[0]; i = s.n('ShaderNodeTexImage', {'Vector': c}); i.image = bpy.data.images.load(path, check_existing=True); i.image.colorspace_settings.name = 'Non-Color'; return i.outputs[0]
    def edge(s, lo=0.505, hi=0.56): return s.step(s.geo.outputs['Pointiness'], lo, hi)
    def done(s, base, rough, metal=0.0, height=None, hs=0.0004, flat=(0.5, 0.5, 0.5)):
        s.ef = s.n('ShaderNodeEmission', {0: flat})
        b = s.n('ShaderNodeBsdfPrincipled'); nrm = None
        if height is not None: nrm = s.n('ShaderNodeBump', {'Height': height, 'Distance': hs, 'Strength': 1.0}).outputs[0]; s.t.links.new(nrm, b.inputs['Normal'])
        s.pb = b; s.eb = s.n('ShaderNodeEmission', {0: base}); orm = s.n('ShaderNodeCombineColor', {0: s.ao, 1: rough, 2: metal}).outputs[0]; s.eo = s.n('ShaderNodeEmission', {0: orm}); s.out = s.n('ShaderNodeOutputMaterial'); s.use('normal'); return s
    def use(s, k): s.t.links.new({'normal': s.pb, 'base': s.eb, 'orm': s.eo, 'flat': s.ef}[k].outputs[0], s.out.inputs['Surface'])


def cloth(name, col, dark, rough, pat=None, gold=0.0, tail=False):
    m = M(name); fl = tuple(min(1, a * 1.9 + 0.004) for a in col); n1 = m.noise(9, 5); n2 = m.noise(160, 2); c = m.mix(m.step(n1, 0.3, 0.75), dark, col); c = m.mix(m.step(m.geo.outputs['Pointiness'], 0.44, 0.56), m.mix(0.45, c, dark), c); c = m.mix(m.step(m.ao, 0.25, 0.95), m.mix(0.55, c, dark, 'MULTIPLY'), c); r = m.math('ADD', rough, m.math('MULTIPLY', m.math('SUBTRACT', n1, 0.5), 0.12)); met = 0.0; h = m.math('MULTIPLY', n2, 0.15)
    if pat:
        uv = m.n('ShaderNodeUVMap', uv_map='pat').outputs[0]; x = m.n('ShaderNodeSeparateXYZ', {0: uv}); u, v = x.outputs[0], x.outputs[1]
        br = m.image(f'{OUT}/cloud.png', m.math('DIVIDE', u, 0.155), m.math('DIVIDE', v, 0.155)); c = m.mix(m.math('MULTIPLY', br, 0.5), c, m.mix(0.16, col, (0.42, 0.52, 0.75))); fl = m.mix(m.math('MULTIPLY', br, 0.6), fl, tuple(min(1, a * 1.7 + 0.02) for a in fl)); r = m.math('SUBTRACT', r, m.math('MULTIPLY', br, 0.16))
        if pat == 'skirt':
            e = m.attr('edge'); hem = m.math('LESS_THAN', v, 0.078); w1 = m.image(f'{OUT}/vine.png', m.math('DIVIDE', u, 0.205), m.math('DIVIDE', v, 0.068)); inn = m.math('MULTIPLY', hem, m.math('GREATER_THAN', v, 0.010)); side = m.math('LESS_THAN', e, 0.052); w2 = m.image(f'{OUT}/vine.png', m.math('DIVIDE', v, 0.14), m.math('DIVIDE', e, 0.046)); w2 = m.math('MULTIPLY', w2, side); bandm = m.math('MAXIMUM', hem, side); g = m.math('MAXIMUM', m.math('MULTIPLY', w1, inn), m.math('MULTIPLY', w2, m.math('SUBTRACT', 1.0, hem)))
            c = m.mix(bandm, c, (0.010, 0.012, 0.026)); fl = m.mix(g, m.mix(bandm, fl, (0.02, 0.025, 0.06)), (0.85, 0.52, 0.16)); c = m.mix(g, c, (0.60, 0.36, 0.12)); r = m.mix(g, r, 0.36); met = m.math('MULTIPLY', g, 0.75); h = m.math('ADD', h, m.math('MULTIPLY', g, 1.2)); dirt = m.math('MULTIPLY', m.step(v, 0.16, 0.0), m.step(n1, 0.4, 0.7)); c = m.mix(m.math('MULTIPLY', dirt, 0.35), c, (0.10, 0.075, 0.05))
    if gold:
        uv = m.n('ShaderNodeUVMap', uv_map='pat').outputs[0]; x = m.n('ShaderNodeSeparateXYZ', {0: uv}); g = m.image(f'{OUT}/vine.png', x.outputs[0], x.outputs[1]); g = m.math('MULTIPLY', g, gold); fl = m.mix(g, fl, (0.85, 0.52, 0.16)); c = m.mix(g, c, (0.60, 0.36, 0.12)); r = m.mix(g, r, 0.36); met = m.math('MULTIPLY', g, 0.75); h = m.math('ADD', h, g)
    return m.done(c, r, met, h, 0.0005, flat=fl)


def leather(name, col, dark, wear, rough):
    m = M(name); n1 = m.noise(14, 5); v = m.voro(520, 'DISTANCE_TO_EDGE'); g = m.step(v, 0.0, 0.12); w = m.math('MULTIPLY', m.edge(0.51, 0.57), m.step(m.noise(60, 4), 0.35, 0.6)); c = m.mix(m.step(n1, 0.3, 0.72), dark, col); c = m.mix(m.math('MULTIPLY', w, 0.75), c, wear); c = m.mix(m.step(m.ao, 0.2, 0.9), m.mix(0.7, c, dark, 'MULTIPLY'), c)
    r = m.math('ADD', rough, m.math('MULTIPLY', m.math('SUBTRACT', n1, 0.5), 0.3)); return m.done(c, r, 0.0, m.math('ADD', m.math('MULTIPLY', g, 0.6), m.math('MULTIPLY', m.noise(30, 5), 1.6)), 0.0007, flat=tuple(a * 2.4 + 0.01 for a in col))


def metal(name, col, dirt, rough, chip=None):
    m = M(name); n1 = m.noise(26, 6, 0.65); s = m.noise(260, 3); k = m.step(m.ao, 0.15, 0.85); w = m.edge(0.505, 0.56); c = m.mix(m.step(n1, 0.35, 0.7), m.mix(0.35, col, dirt), col); c = m.mix(k, dirt, c); c = m.mix(m.math('MULTIPLY', w, 0.6), c, chip or tuple(min(1, a * 1.35 + 0.05) for a in col)); r = m.math('ADD', rough, m.math('ADD', m.math('MULTIPLY', m.math('SUBTRACT', n1, 0.5), 0.35), m.math('MULTIPLY', m.math('SUBTRACT', 1.0, k), 0.3)))
    return m.done(c, r, m.step(m.ao, 0.05, 0.45, 0.35, 1.0), m.math('ADD', m.math('MULTIPLY', n1, 1.0), m.math('MULTIPLY', s, 0.25)), 0.0006, flat=tuple(min(1, a * 1.15) for a in col))


def lacquer():
    m = M('lacquer'); n1 = m.noise(34, 5); w = m.math('MULTIPLY', m.edge(0.508, 0.55), m.step(m.noise(75, 4), 0.38, 0.58)); c = m.mix(m.step(n1, 0.3, 0.7), (0.011, 0.010, 0.013), (0.026, 0.021, 0.024)); c = m.mix(w, c, (0.20, 0.115, 0.06)); c = m.mix(m.step(m.ao, 0.2, 0.8), (0.006, 0.005, 0.006), c); r = m.math('ADD', 0.30, m.math('ADD', m.math('MULTIPLY', m.math('SUBTRACT', n1, 0.5), 0.35), m.math('MULTIPLY', w, 0.3))); return m.done(c, r, 0.0, m.math('MULTIPLY', n1, 1.0), 0.0006, flat=(0.045, 0.040, 0.060))
if which == 'cloth':
    MAT = dict(coat=cloth('coat', (0.016, 0.044, 0.150), (0.006, 0.014, 0.055), 0.66, 'coat'), skirt=cloth('skirt', (0.016, 0.044, 0.150), (0.006, 0.014, 0.055), 0.66, 'skirt'), pants=cloth('pants', (0.30, 0.275, 0.235), (0.17, 0.15, 0.125), 0.85), trim=cloth('trim', (0.012, 0.014, 0.030), (0.006, 0.007, 0.014), 0.55, gold=1.0), white=cloth('white', (0.62, 0.58, 0.51), (0.38, 0.34, 0.29), 0.8), sash=cloth('sash', (0.27, 0.018, 0.022), (0.10, 0.006, 0.010), 0.48))
else:
    MAT = dict(leather=leather('leather', (0.105, 0.046, 0.022), (0.036, 0.016, 0.009), (0.32, 0.19, 0.105), 0.5), dark=leather('dark', (0.030, 0.019, 0.014), (0.011, 0.008, 0.007), (0.17, 0.10, 0.06), 0.46), boot=leather('boot', (0.034, 0.022, 0.016), (0.012, 0.008, 0.007), (0.15, 0.09, 0.055), 0.44), brass=metal('brass', (0.72, 0.46, 0.18), (0.10, 0.055, 0.025), 0.3), iron=metal('iron', (0.34, 0.34, 0.36), (0.05, 0.042, 0.038), 0.36), steel=metal('steel', (0.62, 0.64, 0.67), (0.25, 0.25, 0.26), 0.17), lacquer=lacquer(), cord=cloth('cord', (0.30, 0.020, 0.018), (0.10, 0.008, 0.008), 0.7), grip=cloth('grip', (0.42, 0.37, 0.28), (0.20, 0.16, 0.11), 0.6))

# ── 촘촘한 모델 ─────────────────────────────────────────
hi, low = {}, {}
CL = {'collar', 'collar2', 'dong', 'dong2', 'inner', 'inner2', 'sash', 'tails'}
def pat(o, u, v):
    L = o.data.uv_layers.new(name='pat'); I = np.empty(len(o.data.loops), int); o.data.loops.foreach_get('vertex_index', I); L.data.foreach_set('uv', np.stack([u[I], v[I]], 1).ravel())
def vneck(x):
    f = x['f']; c = x['v'][f].mean(1); xo = 0.078 * (c[:, 2] - 1.40) / 0.178; return f[~((c[:, 1] < 0.03) & (c[:, 2] > 1.40) & (np.abs(c[:, 0]) < xo)) & (c[:, 2] > 1.075)]
def put(name, v, f, m): o = S.mesh(name, v, f, mat=MAT[m].m if m in MAT else None); hi[name] = o; return o
x = np.load(f'{OUT}/coat.npz'); o = put('coat', x['v'], vneck(x), 'coat'); v = x['v']; pat(o, v[:, 0] + 3, v[:, 2] + 0.35 * np.abs(v[:, 0]))
x = np.load(f'{OUT}/skirt.npz'); o = put('skirt', x['v'], x['f'], 'skirt'); NU = len(np.unique(x['U'])); v = x['v'].reshape(-1, NU, 3); seg = np.linalg.norm(np.diff(v, axis=1), axis=2); a = np.concatenate([np.zeros((len(v), 1)), np.cumsum(seg, 1)], 1); a_ = a.mean(0)[None].repeat(len(v), 0); pat(o, a_.ravel(), (1 - x['V']) * 0.73); e = np.minimum(a, a[:, -1:] - a).ravel(); o.data.attributes.new('edge', 'FLOAT', 'POINT').data.foreach_set('value', e.astype(np.float32))
x = np.load(f'{OUT}/pants.npz'); c = x['v'][x['f']].mean(1); put('pants', x['v'], x['f'][c[:, 2] < 0.86], 'pants')
def outward(o):                                                                                                   # 닫힌 조각의 겉면이 바깥을 보게
    import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
for n, (v, f, m, _) in gear.items(): outward(put(n, v, f, m))
for n in ('collar', 'collar2'):
    if n in hi:                                                                                                    # 깃을 따라 흐르는 덩굴: 띠의 길이·너비 좌표
        o = hi[n]; v = S.verts(o); nr = 90; q = gear[n][0]; path = np.load(f'{OUT}/collar.npz')[n]; i = np.argmin(((v[:, None] - path[None, :, :3]) ** 2).sum(2), 1); s = path[i, 3]; w = ((v - path[i, :3]) * path[i, 4:7]).sum(1); pat(o, s / 0.12, np.clip(w / 0.046 + 0.5, -0.02, 1.02))
outward(put('band', *band, 'sash'))
# 그늘(AO)은 모든 것이 놓인 채로 점마다 구해 둔다
sel = [F[k] for k, g in enumerate(G) if g == 'body']; body = S.mesh('body', p[:mh.BODY], sel); body.scale = (0.999,) * 3
h_ = np.load(f'{OUT}/hair.npz'); hair = S.mesh('hair', h_['v'], h_['f'])
bpy.ops.mesh.primitive_plane_add(size=6); sc.render.bake.target = 'VERTEX_COLORS'; sc.cycles.samples = 40; w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = 0.35
def one(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
mine = [n for n in hi if (n in ('coat', 'skirt', 'pants', 'band') or n in CL) == (which == 'cloth')]
for n in mine:
    o = hi[n]; c = o.data.color_attributes.new('ao', 'BYTE_COLOR', 'POINT'); o.data.color_attributes.active_color = c; one(o); bpy.ops.object.bake(type='AO')
if which == 'cloth':                                                                                              # 머리·손에도 쓸 그늘
    c = body.data.color_attributes.new('ao', 'BYTE_COLOR', 'POINT'); body.data.color_attributes.active_color = c; one(body); hair.hide_render = False; bpy.ops.object.bake(type='AO'); a = np.empty(len(body.data.vertices) * 4, np.float32); c.data.foreach_get('color', a); np.save(f'{OUT}/body_ao.npy', a.reshape(-1, 4)[:, 0])
print('그늘', round(time.time() - T0, 1)); sc.render.bake.target = 'IMAGE_TEXTURES'

# ── 가벼운 모델 ─────────────────────────────────────────
TRI = dict(coat=6200, skirt=6400, pants=1500, collar=420, collar2=300, dong=260, dong2=200, inner=240, inner2=200, sash=900, tails=520, band=640, belt=420, brass=1100, bracerL=560, bracerR=560, strapL=420, strapR=420, vambL=420, vambR=420, lamL=2700, lamR=2700, yokeL=260, yokeR=260, bootL=1500, bootR=1500, soleL=200, soleR=200, bstrapL=380, bstrapR=380, cuffL=300, cuffR=300, grip=260, fit=640, blade=260, scab=300, scabfit=300)
for n in mine:
    if n.startswith('cord') or n == 'wrap': continue
    o = hi[n].copy(); o.data = hi[n].data.copy(); bpy.context.collection.objects.link(o); o.name = 'low_' + n; o.data.materials.clear()
    for a in list(o.data.color_attributes): o.data.color_attributes.remove(a)
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.calc_loop_triangles(); k = len(o.data.loop_triangles)
    if TRI[n] < k: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = TRI[n] / k; one(o); bpy.ops.object.modifier_apply(modifier='d')
    o.data.uv_layers.new(name='UVMap'); low[n] = o
# 옷본처럼 펼치기: 앞판·뒤판·소매로 나눠 그 경계를 솔기로 삼는다
import bmesh
def joint(b, tail=False): k = list(d['names']).index(b); q = np.append(d['tail' if tail else 'head'][k], 1); return (d['M'][k] @ q)[:3] - [0, 0, d['low']]
def halves(c, lo, hi, ax):                                                                                     # 높이마다 한가운데를 구해 두 쪽으로
    zz = np.linspace(lo, hi, 24); mid = []
    for a in zz: k = np.abs(c[:, 2] - a) < (hi - lo) / 20 + 0.01; mid.append((c[k, ax].min() + c[k, ax].max()) / 2 if k.sum() > 3 else np.nan)
    mid = np.array(mid); g = ~np.isnan(mid); return (c[:, ax] > np.interp(c[:, 2], zz[g], mid[g])).astype(int)
def regions(n, c):
    if n == 'coat':
        x = np.load(f'{OUT}/coat.npz'); arm = np.array([x['arm'][((x['v'] - a) ** 2).sum(1).argmin()] for a in c]) > 0.5; r = halves(c[~arm], 1.05, 1.62, 1); R = np.zeros(len(c), int); R[~arm] = r
        for sd, side in ((1, 'L'), (-1, 'R')):
            k = arm & (np.sign(c[:, 0]) == sd); J = [joint(f'{b}.{side}') for b in ('upperarm01', 'lowerarm01', 'wrist')]; q = c[k]; best = np.full(len(q), 9.0); yy = np.zeros(len(q))
            for a, b in zip(J[:-1], J[1:]): t = np.clip(((q - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); w = a + t[:, None] * (b - a); e = np.linalg.norm(q - w, axis=1); m = e < best; best[m] = e[m]; yy[m] = w[m, 1]
            R[k] = (4 if sd > 0 else 6) + (q[:, 1] > yy)
        return R
    if n == 'pants': k = c[:, 0] > 0; R = np.zeros(len(c), int); R[k] = halves(c[k], 0.2, 0.86, 1); R[~k] = 2 + halves(c[~k], 0.2, 0.86, 1); return R
    if n == 'skirt': return np.zeros(len(c), int)
    if n.startswith('boot'): return halves(c, 0.0, 0.45, 0)
def unwrap(n, o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; me = o.data; c = np.array([q.center[:] for q in me.polygons]); R = regions(n, c)
    if R is not None:
        for _ in range(6):                                                                                        # 들쭉날쭉한 경계를 고르게: 이웃 다수결
            bm = bmesh.new(); bm.from_mesh(me); R = np.array([(lambda L: max(set(L), key=lambda a: (L.count(a), a == R[q.index])))([R[g.index] for e in q.edges for g in e.link_faces if g is not q] + [R[q.index]]) for q in bm.faces]); bm.free()
        for e in me.edges: e.use_seam = False
        bm = bmesh.new(); bm.from_mesh(me)
        for e in bm.edges:
            if len(e.link_faces) == 2 and R[e.link_faces[0].index] != R[e.link_faces[1].index]: e.seam = True
        bm.to_mesh(me); bm.free()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    if R is None: bpy.ops.uv.smart_project(angle_limit=np.radians(66), island_margin=0.0, correct_aspect=False)
    else: bpy.ops.uv.unwrap(method='MINIMUM_STRETCH', margin=0.0, iterations=40)
    bpy.ops.object.mode_set(mode='OBJECT')
for o in low.values():
    m = o.modifiers.new('t', 'TRIANGULATE'); one(o); bpy.ops.object.modifier_apply(modifier='t')
for n, o in low.items(): unwrap(n, o)
bpy.ops.object.select_all(action='DESELECT')
for o in low.values(): o.select_set(True)
bpy.context.view_layer.objects.active = next(iter(low.values())); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, margin=0.0035, shape_method='CONCAVE' if len(low) < 14 else 'AABB'); bpy.ops.object.mode_set(mode='OBJECT')
print('펼침', round(time.time() - T0, 1), {n: len(o.data.polygons) for n, o in low.items()})
img = {k: bpy.data.images.new(k, RES, RES, alpha=False, float_buffer=False) for k in ('base', 'normal', 'orm', 'flat')}
img['normal'].colorspace_settings.name = img['orm'].colorspace_settings.name = 'Non-Color'; lm = bpy.data.materials.new('low'); lm.use_nodes = True; tn = lm.node_tree.nodes.new('ShaderNodeTexImage'); lm.node_tree.nodes.active = tn
for o in low.values(): o.data.materials.append(lm)
for o in list(hi.values()) + list(low.values()) + [body, hair, bpy.data.objects['Plane']]: o.hide_render = True
b = sc.render.bake; b.use_selected_to_active = True; b.margin = 10; b.use_clear = False; sc.cycles.samples = 4
WITH = dict(lamL=['cordL'], lamR=['cordR'], grip=['wrap'])
for k in ('normal', 'base', 'orm', 'flat'):
    tn.image = img[k]
    for m in MAT.values(): m.use(k)
    for n, o in low.items():
        L = [hi[n]] + [hi[q] for q in WITH.get(n, [])]; bpy.ops.object.select_all(action='DESELECT')
        for q in L: q.hide_render = False; q.select_set(True)
        o.hide_render = False; o.select_set(True); bpy.context.view_layer.objects.active = o; thin = n in ('coat', 'skirt', 'pants'); b.cage_extrusion = 0.006 if thin else 0.004; b.max_ray_distance = 0.014 if thin else 0.010
        bpy.ops.object.bake(type='NORMAL' if k == 'normal' else 'EMIT')
        for q in L + [o]: q.hide_render = True
    img[k].filepath_raw = f'{OUT}/{which}_{k}.png'; img[k].file_format = 'PNG'; img[k].save(); print(k, round(time.time() - T0, 1))
P = {}
for n, o in low.items():
    me = o.data; v = S.verts(o); me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('loops', t); vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uv); me.calc_tangents(uvmap=me.uv_layers[0].name); nn = np.array([a.normal[:] for a in me.loops]); tt = np.array([(*a.tangent, a.bitangent_sign) for a in me.loops]); P[n] = dict(v=v, loop=t, vi=vi, uv=uv.reshape(-1, 2), n=nn, t=tt)
pickle.dump(P, open(f'{OUT}/{which}_low.pkl', 'wb')); print('끝', round(time.time() - T0, 1), sum(len(a['loop']) // 3 for a in P.values()))
