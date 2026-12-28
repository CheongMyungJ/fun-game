# 게임 옷의 바탕 몸. SEX=m|f python body.py → OUT/body.npz: 팔을 벌린 자세의 몸, 게임 뼈 열일곱 개의 무게, 관절
import os, sys, pickle
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import numpy as np, mh
from mh import rot, target
OUT = os.environ['OUT']; SEX = os.environ.get('SEX', 'm'); os.makedirs(OUT, exist_ok=True)
v, vt, F, FU, G = mh.read_obj(f'{mh.MH}/3dobjs/base.obj')
if SEX == 'm': mh.macro(v, 'male', muscle=0.62, weight=0.42, height=0.68, ideal=1.0)
else: mh.macro(v, 'female', muscle=0.52, weight=0.38, height=0.72, ideal=1.0)
b = mh.to_blender(v); R = mh.Rig(b); Y, X, Z = [0, 1, 0], [1, 0, 0], [0, 0, 1]; P = {}
for s, k in (('L', 1), ('R', -1)):
    P[f'clavicle.{s}'] = rot(Y, 2 * k); P[f'shoulder01.{s}'] = rot(Y, 3 * k); P[f'upperarm01.{s}'] = rot(Y, 8 * k) @ rot(X, 4); P[f'lowerarm01.{s}'] = rot(X, 14)
    ax = R.tail[R.i[f'lowerarm02.{s}']] - R.head[R.i[f'lowerarm02.{s}']]; ax /= np.linalg.norm(ax); P[f'lowerarm02.{s}'] = rot(ax, -14 * k); P[f'wrist.{s}'] = rot(ax, -18 * k)
R.pose(P); p = R.skin(b); low = p[:mh.BODY, 2].min(); p[:, 2] -= low
J = lambda n, tail=False: (R.M[R.i[n]] @ np.append((R.tail if tail else R.head)[R.i[n]], 1))[:3] - [0, 0, low]
# 게임 뼈: 무게를 모은다
B = ['hips', 'spine', 'chest', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR']
def home(n):
    s = n[-1] if n.endswith(('.L', '.R')) else ''; a = n.split('.')[0]
    if a.startswith('upperarm'): return {'arm' + s: 1}
    if a.startswith('shoulder'): return {'arm' + s: 0.55, 'chest': 0.45}
    if a.startswith('lowerarm'): return {'fore' + s: 1}
    if a.startswith(('wrist', 'metacarpal', 'finger')): return {'hand' + s: 1}
    if a.startswith('upperleg'): return {'leg' + s: 1}
    if a.startswith('lowerleg'): return {'shin' + s: 1}
    if a.startswith(('foot', 'toe')): return {'foot' + s: 1}
    if a in ('root', 'spine05') or a.startswith('pelvis'): return {'hips': 1}
    if a == 'spine04': return {'hips': 0.4, 'spine': 0.6}
    if a == 'spine03': return {'spine': 0.75, 'chest': 0.25}
    if a in ('spine02', 'spine01') or a.startswith(('clavicle', 'breast')): return {'chest': 1}
    if a == 'neck01': return {'chest': 0.6, 'head': 0.4}
    return {'head': 1}
W = np.zeros((len(p), len(B)))
for k, n in enumerate(R.names):
    for h, w in home(n).items(): W[:, B.index(h)] += R.W[:, k] * w
jt = {'hips': (J('upperleg01.L') + J('upperleg01.R')) / 2, 'neck': J('neck01'), 'head': J('head'), 'top': np.array([0, 0, p[:mh.BODY, 2].max()])}
for s in 'LR': jt |= {'arm' + s: J(f'upperarm01.{s}'), 'fore' + s: J(f'lowerarm01.{s}'), 'hand' + s: J(f'wrist.{s}'), 'tip' + s: J(f'finger3-1.{s}'), 'leg' + s: J(f'upperleg01.{s}'), 'shin' + s: J(f'lowerleg01.{s}'), 'foot' + s: J(f'foot.{s}'), 'toe' + s: J(f'foot.{s}', True)}
np.savez(f'{OUT}/body.npz', pose=p, W=W, bones=np.array(B), **{'j_' + k: a for k, a in jt.items()}); pickle.dump((vt, F, FU, G), open(f'{OUT}/topo.pkl', 'wb'))
print('키', p[:mh.BODY, 2].max().round(3), {k: a.round(3).tolist() for k, a in jt.items()})
