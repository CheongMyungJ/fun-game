import os, sys, pickle; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, mh, stage as S
OUT = os.environ['OUT']; d = np.load(f'{OUT}/body.npz'); vt, F, FU, G = pickle.load(open(f'{OUT}/topo.pkl', 'rb')); p = d['pose']; S.clear()
sel = [F[k] for k, g in enumerate(G) if g == 'body' and (min(p[i][2] for i in F[k]) > 1.44 or min(abs(p[i][0]) for i in F[k]) > 0.385)]
S.mesh('b', p[:mh.BODY], sel, mat=S.material('b', (0.7, 0.55, 0.45)))
cloths = (('pants', (0.35, 0.33, 0.3)), ('coat', (0.03, 0.07, 0.22)), ('skirt', (0.03, 0.07, 0.22)))
def keep(n, x):
    f = x['f']
    if n != 'coat': return f
    c = x['v'][f].mean(1); xo = 0.078 * (c[:, 2] - 1.40) / 0.178; return f[~((c[:, 1] < 0.03) & (c[:, 2] > 1.40) & (np.abs(c[:, 0]) < xo)) & (c[:, 2] > 1.07)]
for n, c in cloths:
    if os.path.exists(f'{OUT}/{n}.npz'): x = np.load(f'{OUT}/{n}.npz'); S.mesh(n, x['v'], keep(n, x), mat=S.material(n, c, 0.75, sheen=0.3))
if os.path.exists(f'{OUT}/gear.pkl'):
    C = dict(trim=((0.012, 0.014, 0.03), 0.5, 0), white=((0.75, 0.72, 0.66), 0.8, 0), sash=((0.28, 0.02, 0.025), 0.6, 0), leather=((0.12, 0.055, 0.028), 0.45, 0), dark=((0.03, 0.022, 0.018), 0.45, 0), brass=((0.75, 0.5, 0.2), 0.3, 1), iron=((0.35, 0.36, 0.38), 0.35, 1), lacquer=((0.02, 0.018, 0.02), 0.22, 0), cord=((0.4, 0.03, 0.03), 0.7, 0), boot=((0.035, 0.026, 0.022), 0.4, 0), steel=((0.7, 0.72, 0.75), 0.18, 1), grip=((0.6, 0.55, 0.45), 0.6, 0))
    M = {k: S.material('g' + k, *a) for k, a in C.items()}
    for n, (v, f, m, x) in pickle.load(open(f'{OUT}/gear.pkl', 'rb')).items(): S.mesh(n, v, f, mat=M[m], smooth=True)
S.world(0.45); S.light(pos=(2.4, -3, 3.2), energy=330, size=1.2); S.light(pos=(-3, -1, 2), energy=60); S.light(pos=(1, 3, 3), energy=160)
S.shoot(f'{OUT}/c1.png', (0.9, -4.6, 1.25), (0, 0, 0.95), 85, 520, 900, 14); S.shoot(f'{OUT}/c2.png', (-3.2, 3.4, 1.4), (0, 0, 0.95), 85, 520, 900, 14); S.shoot(f'{OUT}/c3.png', (0.3, -2.2, 1.4), (0.05, 0, 1.25), 85, 760, 900, 14)
