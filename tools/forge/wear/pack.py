# 구운 옷을 게임 자료로 묶는다: 남녀 몸에 맞춘 자리, 뼈의 무게, 장식을 얹을 겉면 표, 그림. python pack.py → OUT/wear.raw(json + 배열), wearN.jpg, wearT.jpg
import os, sys, json, pickle
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import numpy as np, bpy
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from scipy.spatial import cKDTree
from PIL import Image
OUT, FEM, DST = os.environ['OUT'], os.environ['FEM'], os.environ['DST']; d, e = np.load(f'{OUT}/body.npz'), np.load(f'{FEM}/body.npz'); low = pickle.load(open(f'{OUT}/low.pkl', 'rb')); N = 13380; vt, F, FU, G = pickle.load(open(f'{OUT}/topo.pkl', 'rb'))
Pm, Pf, W, B = d['pose'][:N], e['pose'][:N], d['W'][:N], list(d['bones']); T = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
Tm, Tf = cKDTree(Pm), cKDTree(Pf); jm = {k[2:]: d[k] for k in d.files if k.startswith('j_')}; jf = {k[2:]: e[k] for k in e.files if k.startswith('j_')}
def move(v, tree, D, sm=0.028):                                                                                     # 몸이 달라진 만큼 옷도 옮긴다: 가까운 살갗들의 옮김을 부드럽게 섞는다
    q, i = tree.query(v, 90); s = np.maximum(sm, 0.62 * q[:, :1]); w = np.exp(-(q / s) ** 2 / 2); w /= w.sum(1, keepdims=True); return v + (D[i] * w[..., None]).sum(1)
def weigh(v, tree, sm=0.02): q, i = tree.query(v, 40); s = np.maximum(sm, 0.4 * q[:, :1]); w = np.exp(-(q / s) ** 2 / 2); w /= w.sum(1, keepdims=True); return (W[i] * w[..., None]).sum(1)
def normals(v, t, base):                                                                                            # base 에서의 매끈한 법선을 새 모양에 맞춰 돌린다: 옮기기 전후의 면 법선 차이를 더한다
    pos = np.round(base * 1e5).astype(np.int64); _, inv = np.unique(pos, axis=0, return_inverse=True); inv = inv.reshape(-1); n = np.zeros((inv.max() + 1, 3)); c = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for k in range(3): np.add.at(n, inv[t[:, k]], c)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); return n[inv]
bone = lambda n, **w: np.tile(np.array([w.get(b, 0.0) for b in B]), (n, 1))
parts, buf, off = {}, [], 0
def put(a, t):
    global off
    b = np.ascontiguousarray(a, dtype=t).tobytes(); b += b'\0' * (-len(b) % 4); buf.append(b); o = off; off += len(b); return [o, int(np.size(a))]
i16 = lambda a: np.clip(np.round(T(a) * 16000), -32767, 32767)
def add(name, vm, vf, t, uv, w, nm=None, x=None):
    if name != 'throat' and not name.startswith('hand'):                                                             # 안팎이 뒤집힌 조각은 바로 세운다
        c = np.cross(vm[t[:, 1]] - vm[t[:, 0]], vm[t[:, 2]] - vm[t[:, 0]])
    k = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, k, 1); ww[ww < 0.02] = 0; ww /= ww.sum(1, keepdims=True); q = np.round(ww * 255).astype(int); q[:, 0] += 255 - q.sum(1)
    nm = normals(vm, t, vm) if nm is None else nm; r0, r1 = normals(vm, t, vm), normals(vf, t, vm); nf = nm + (r1 - r0); nf /= np.maximum(np.linalg.norm(nf, axis=1, keepdims=True), 1e-9)
    parts[name] = dict(n=len(vm), pm=put(i16(vm), np.int16), pf=put(i16(vf), np.int16), nm=put(np.round(T(nm) * 127), np.int8), nf=put(np.round(T(nf) * 127), np.int8), uv=put(np.round(np.clip(uv, 0, 1) * 65535), np.uint16) if uv is not None else None, wi=put(k, np.uint8), ww=put(q, np.uint8), idx=put(t, np.uint16), x=put(np.round(np.clip(x, 0, 1) * 255), np.uint8) if x is not None else None)
rng = {}
for n, a in low.items():
    L = a['loop']; v, nn, uv = a['v'][a['vi'][L]], a['n'][a['vi'][L]], a['uv'][L]; K = np.round(np.concatenate([v, nn * 0.01, uv], 1) * 1e5).astype(np.int64); _, i, inv = np.unique(K, axis=0, return_index=True, return_inverse=True); v, nn, uv, t = v[i], nn[i], uv[i], inv.reshape(-1, 3); z = v[:, 2]; x = None
    if n == 'chima': vf = v; vm = move(v, Tf, Pm - Pf, 0.05); q = np.load(f'{FEM}/chima.npz'); Kz = jf['neck'][2] / 1.62; x = np.clip((q['v'][:, 2].max() - v[:, 2]) / np.ptp(q['v'][:, 2]), 0, 1)
    else: vm = v; vf = move(v, Tm, Pf - Pm, 0.05 if n in ('robe', 'tail', 'wide') else 0.028)
    if n in ('robe', 'tail', 'chima'): w = bone(len(v), hips=1); x = x if x is not None else (z.max() - z) / np.ptp(z)
    elif n == 'tails': w = bone(len(v), hips=1); x = (z.max() - z) / np.ptp(z)
    elif n in ('sash', 'belt', 'brass'): k = ss(1.05, 1.14, z)[:, None]; w = bone(len(v), hips=1) * (1 - k) + bone(len(v), spine=1) * k
    elif n in ('bracerL', 'strapL', 'vambL'): w = bone(len(v), foreL=1)
    elif n == 'lamL': c = 0.30 * ss(0.0, 0.05, z - jm['armL'][2] + 0.02)[:, None]; w = bone(len(v), armL=1) * (1 - c) + bone(len(v), chest=1) * c
    elif n == 'yokeL': c = ss(0.12, 0.19, v[:, 0])[:, None] * 0.6; w = bone(len(v), armL=1) * c + bone(len(v), chest=1) * (1 - c)
    elif n in ('bstrapL', 'cuffL'): w = bone(len(v), shinL=1)
    elif n == 'soleL': w = bone(len(v), footL=1)
    elif n == 'wide':
        J = [jm['armL'], jm['foreL'], jm['handL']]; best = np.full(len(v), 9.0); dist = np.zeros(len(v)); at = np.zeros(len(v)); w = weigh(v, Tm, 0.03)
        for s, (a0, b0) in enumerate(zip(J[:-1], J[1:])): u = np.clip(((v - a0) @ (b0 - a0)) / ((b0 - a0) @ (b0 - a0)), 0, 1.2); c = a0 + u[:, None] * (b0 - a0); r = np.linalg.norm(v - c, axis=1); m = r < best; best[m] = r[m]; at[m] = (s + u)[m]; dist[m] = (v - c)[m, 1]
        k = ss(0.75, 1.25, at)[:, None]; w = bone(len(v), armL=1) * (1 - k) + bone(len(v), foreL=1) * k; x = ss(0.05, 0.2, dist) * ss(0.7, 1.1, at)
    else:
        w = weigh(v, Tm)
        if n in ('collar', 'collar2', 'dong', 'dong2', 'inner', 'inner2'): w = w * np.array([b not in ('armL', 'armR') for b in B]); w /= w.sum(1, keepdims=True)
        if n in ('pants', 'breech'): x = z / 1.2
        if n == 'top': J = [jm['armL'], jm['foreL'], jm['handL']]; q = np.load(f'{OUT}/top.npz'); i = cKDTree(q['v']).query(v)[1]; x = np.where(q['arm'][i] > 0.5, np.where(q['fore'][i] != 0, 0.5 + 0.5 * np.clip(q['fore'][i], 0, 1), 0.5 * np.clip(q['up'][i], 0, 1)), 0)
        if n == 'bootL': x = z / 0.5
    add(n, vm, vf, t, uv, w, nn, x)
sm, sf = pickle.load(open(f'{OUT}/skin.pkl', 'rb')), pickle.load(open(f'{FEM}/skin.pkl', 'rb'))
for n in ('handO', 'handG', 'throat'):
    v, f, w = sm[n]; t = np.array([(q[0], q[i], q[i + 1]) for q in f for i in range(1, len(q) - 1)])
    if n == 'throat': vf = Pf[cKDTree(Pm).query(v)[1]]
    else: vf = sf[n][0]; w = bone(len(v), handL=1)
    add(n, v, vf, t, None, w)
# ── 장식을 얹을 겉면 표: 둘레 48칸, 고리 여럿. 몸통·자락은 아래에서 위로, 팔다리는 위에서 아래로
tree = lambda v, f: BVHTree.FromPolygons([Vector(a) for a in v], [list(map(int, q)) for q in f]); NA = 48; surf = {}
def cast(tr, c, o, far):
    h = tr.ray_cast(Vector(c + o * far), Vector(-o), far); return np.linalg.norm(np.array(h[0]) - c) if h[0] is not None else np.nan
def heal(R):
    for k in range(len(R)):
        r = R[k]; g = ~np.isnan(r)
        if g.sum() < 4: R[k] = np.nan; continue
        i = np.arange(NA); R[k] = np.interp(i, np.concatenate([i[g] - NA, i[g], i[g] + NA]), np.tile(r[g], 3))
    ok = ~np.isnan(R[:, 0]); y = np.arange(len(R)); return np.stack([np.interp(y, y[ok], R[ok, j]) for j in range(NA)], 1)
def soft(R, k=2):
    for _ in range(k): R = (np.roll(R, 1, 1) + np.roll(R, -1, 1) + 2 * R) / 4
    return R
A_ = np.arange(NA) / NA * 2 * np.pi; tp = np.load(f'{OUT}/top.npz'); trunk = tree(tp['v'], tp['f'][tp['arm'][tp['f']].mean(1) < 0.45])
Z = np.linspace(1.065, 1.60, 30); C = np.stack([np.zeros(30), -np.interp(Z, [1.05, 1.2, 1.3, 1.5, 1.6], [0.01, 0.032, 0.025, 0.007, 0.0]), Z], 1); lim = np.interp(Z, [1.4, 1.5, 1.56, 1.6], [0.30, 0.235, 0.19, 0.12])
R = soft(np.minimum(heal(np.array([[cast(trunk, c, np.array([np.cos(a), -np.sin(a), 0]), 0.45) for a in A_] for c in C])), np.stack([np.minimum(0.3, l / np.maximum(np.abs(np.cos(A_)), 0.2)) for l in lim]))); surf['torso'] = C[:, None] + np.stack([np.cos(A_), -np.sin(A_), 0 * A_], 1)[None] * R[..., None]
def limb(name, tr, pts, n, far):
    P = np.array(pts); s = np.append(0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))); u = np.linspace(0, s[-1], n); c = np.stack([np.interp(u, s, P[:, k]) for k in range(3)], 1)
    for _ in range(3): c[1:-1] = (c[:-2] + c[2:] + 2 * c[1:-1]) / 4
    ax = np.gradient(c, axis=0); ax /= np.linalg.norm(ax, axis=1, keepdims=True); fr = np.array([0, -1.0, 0]) - ax * (ax @ np.array([0, -1.0, 0]))[:, None]; fr /= np.linalg.norm(fr, axis=1, keepdims=True); sd = np.cross(fr, ax)            # sd: 바깥(왼쪽)
    O = -np.cos(A_)[None, :, None] * sd[:, None] * np.sign(sd[:, :1, None]) + np.sin(A_)[None, :, None] * fr[:, None]; R = soft(heal(np.array([[cast(tr, c[i], O[i, j], far) for j in range(NA)] for i in range(n)]))); surf[name] = c[:, None] + O * R[..., None]
ja, jb, jc = jm['armL'], jm['foreL'], jm['handL']; limb('arm', tree(tp['v'], tp['f'][tp['arm'][tp['f']].mean(1) > 0.4]), [ja + (jb - ja) * 0.05, jb, jc], 26, 0.13)
up = lambda q, z: q + (np.array([0, 0, 1]) * (z - q[2])); lg, sh, ft = jm['legL'], jm['shinL'], jm['footL']
for n in ('pants', 'breech'): x = np.load(f'{OUT}/{n}.npz'); f = x['f'][x['v'][x['f']].mean(1)[:, 0] > 0.004]; limb(n, tree(x['v'], f), [lg + [0, 0, -0.06], sh, ft + [0, 0, 0.03] if n == 'pants' else sh + (ft - sh) * 0.32], 26, 0.17)
x = low['bootL']; limb('boot', tree(x['v'], x['vi'][x['loop']].reshape(-1, 3)), [sh + (ft - sh) * 0.24, ft + [0, 0, 0.05]], 14, 0.13)
for n in ('tail', 'robe', 'chima'):
    q = np.load(f'{FEM if n == "chima" else OUT}/{n}.npz'); tr = tree(q['v'], q['f']); lo, hi = np.quantile(q['v'][:, 2], 0.01) + 0.012, q['v'][:, 2].max() - 0.012; Zs = np.linspace(lo, hi, 12); c = np.stack([0 * Zs, np.interp(Zs, [lo, hi], [q['v'][q['v'][:, 2] < lo + 0.05][:, 1].mean(), q['v'][q['v'][:, 2] > hi - 0.05][:, 1].mean()]), Zs], 1); surf[n] = c[:, None] + np.stack([np.cos(A_), -np.sin(A_), 0 * A_], 1)[None] * soft(heal(np.array([[cast(tr, a, np.array([np.cos(b), -np.sin(b), 0]), 0.6) for b in A_] for a in c])), 3)[..., None]
S_ = {}
for n, g in surf.items():
    v = g.reshape(-1, 3); vm, vf = (move(v, Tf, Pm - Pf, 0.05), v) if n == 'chima' else (v, move(v, Tm, Pf - Pm, 0.05 if n in ('tail', 'robe') else 0.028)); w = bone(len(v), hips=1) if n in ('tail', 'robe', 'chima') else weigh(v, Tm, 0.03)
    if n == 'torso': w = w * np.array([b not in ('armL', 'armR') for b in B]); w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
    w = np.repeat(w.reshape(len(g), NA, -1).mean(1), NA, 0); k = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, k, 1); ww /= ww.sum(1, keepdims=True); q = np.round(ww * 255).astype(int); q[:, 0] += 255 - q.sum(1); S_[n] = dict(n=len(g), pm=put(i16(vm), np.int16), pf=put(i16(vf), np.int16), wi=put(k, np.uint8), ww=put(q, np.uint8))
fr = lambda s: T(s['frame'] / np.linalg.norm(s['frame'], axis=1, keepdims=True)).round(5).tolist(); jj = lambda j: {k: T(v).round(5).tolist() for k, v in j.items() if not k.endswith('R')}
json.dump(dict(bones=B, na=NA, parts=parts, surf=S_, j=dict(m=jj(jm), f=jj(jf)), hand=dict(m=fr(sm), f=fr(sf))), open(f'{OUT}/wear.json', 'w')); open(f'{OUT}/wear.raw', 'wb').write(b''.join(buf)); print(sum(map(len, buf)) // 1024, 'KB', {k: a['n'] for k, a in parts.items()})
if os.path.exists(f'{OUT}/wear_edge.png'):
    g = lambda k: np.asarray(Image.open(f'{OUT}/wear_{k}.png').convert('RGB')); n, t, e_ = g('normal'), g('tone'), g('edge')
    # 빈자리는 가장 가까운 조각의 빛깔로 메운다: 멀리서 줄여 그릴 때 이음매에 검은 줄이 서지 않게
    from scipy.ndimage import distance_transform_edt, binary_erosion
    ok = binary_erosion(n[..., 2] > 40, iterations=1); iy, ix = distance_transform_edt(~ok, return_distances=False, return_indices=True); n, t, e_ = (a[iy, ix] for a in (n, t, e_)); Image.fromarray(np.dstack([n[..., 0], n[..., 1], t[..., 0]])).save(f'{DST}/wearN.jpg', quality=86, subsampling=0); h = lambda a: Image.fromarray(a).resize((1024, 1024), Image.LANCZOS)
    Image.fromarray(np.dstack([np.asarray(h(t[..., 1])), np.asarray(h(t[..., 2])), np.asarray(h(e_[..., 0]))])).save(f'{DST}/wearT.jpg', quality=84, subsampling=0); print({f: os.path.getsize(f'{DST}/{f}') // 1024 for f in ('wearN.jpg', 'wearT.jpg')})
