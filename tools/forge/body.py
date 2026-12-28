# 몸: 젊은 검객의 체형·얼굴·선 자세. 결과는 OUT/body.npz
import os, sys, pickle
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, mh
from mh import rot, target
OUT = os.environ['OUT']; os.makedirs(OUT, exist_ok=True)
v, vt, F, FU, G = mh.read_obj(f'{mh.MH}/3dobjs/base.obj')
mh.macro(v, 'male', muscle=0.66, weight=0.42, height=0.68, ideal=1.0)
both = lambda n, w: [target(v, n.replace('/', f'/{s}-', 1), w) for s in 'lr']
# 얼굴: 갸름한 턱, 또렷한 콧대, 옆으로 긴 눈
for n, w in [('head/head-oval', 0.62), ('head/head-scale-vert-decr', 0.12), ('head/head-fat-decr', 0.35), ('chin/chin-width-decr', 0.5), ('chin/chin-bones-decr', 0.15), ('chin/chin-prominent-incr', 0.25), ('chin/chin-height-incr', 0.24), ('chin/chin-jaw-drop-decr', 0.3),
             ('nose/nose-width1-decr', 0.35), ('nose/nose-width2-decr', 0.4), ('nose/nose-width3-decr', 0.75), ('nose/nose-point-width-decr', 0.6), ('nose/nose-flaring-decr', 0.75), ('nose/nose-greek-incr', 0.4), ('nose/nose-trans-forward', 0.25), ('nose/nose-point-up', 0.15), ('nose/nose-scale-vert-incr', 0.15), ('nose/nose-septumangle-decr', 0.2), ('eyebrows/eyebrows-trans-forward', 0.2), ('eyebrows/eyebrows-trans-up', 0.45), ('mouth/mouth-trans-up', 0.1), ('nose/nose-volume-decr', 0.35),
             ('mouth/mouth-scale-horiz-decr', 0.32), ('mouth/mouth-lowerlip-volume-decr', 0.4), ('mouth/mouth-upperlip-volume-decr', 0.7), ('mouth/mouth-cupidsbow-incr', 0.35), ('mouth/mouth-angles-up', 0.12), ('neck/neck-scale-horiz-incr', 0.15)]: target(v, n, w)
for n, w in [('eyes/eye-corner2-up', 0.22), ('eyes/eye-height1-incr', 0.10), ('eyes/eye-height2-incr', 0.16), ('eyes/eye-height3-incr', 0.04), ('eyes/eye-epicanthus-in', 0.1), ('eyes/eye-bag-decr', 0.6), ('eyes/eye-eyefold-up', 0.15), ('eyes/eye-scale-incr', 0.42), ('eyes/eye-push2-out', 0.2), ('cheek/cheek-bones-decr', 0.25), ('cheek/cheek-inner-decr', 0.15), ('cheek/cheek-volume-decr', 0.35)]: both(n, w)
raw = v.copy(); b = mh.to_blender(v); R = mh.Rig(b)
Y, X, Z = [0, 1, 0], [1, 0, 0], [0, 0, 1]
P = {}; TW = -32
for s, k in (('L', 1), ('R', -1)):
    P[f'clavicle.{s}'] = rot(Y, 3 * k); P[f'shoulder01.{s}'] = rot(Y, 5 * k); P[f'upperarm01.{s}'] = rot(Y, 15 * k) @ rot(X, 5); P[f'upperarm02.{s}'] = rot(X, 4)
    P[f'lowerarm01.{s}'] = rot(X, 22) @ rot(Y, 1 * k)
    P[f'upperleg01.{s}'] = rot(Y, -1 * k); P[f'foot.{s}'] = rot(Z, 5 * k)
P['upperleg01.R'] = rot(X, -5) @ rot(Z, -10) @ rot(Y, 3); P['lowerleg01.R'] = rot(X, 6); P['foot.R'] = rot(X, -3)
P['spine05'] = rot(Z, 4); P['spine01'] = rot(X, -2) @ rot(Z, -3); P['neck01'] = rot(Z, 5); P['head'] = rot(Z, 4) @ rot(X, 2)
# 손: 오른손은 칼자루를 쥐고 왼손은 느슨하게
def curl(s, amt):
    k = 1 if s == 'L' else -1; h = lambda n: R.head[R.i[n + '.' + s]]
    across = h('finger2-1') - h('finger5-1'); across /= np.linalg.norm(across)
    for f in range(2, 6):
        for j, a in enumerate((0.9, 1.15, 0.8), 1): P[f'finger{f}-{j}.{s}'] = rot(across, amt * a * (1 + 0.06 * (f - 2)) * k)
    d = R.tail[R.i['finger1-2.' + s]] - R.head[R.i['finger1-2.' + s]]
    P[f'finger1-2.{s}'] = rot(across, amt * 0.35 * k); P[f'finger1-3.{s}'] = rot(across, amt * 0.45 * k)
P['wrist.R'] = rot(Z, -16) @ rot(X, 30)
ax = R.tail[R.i['lowerarm02.L']] - R.head[R.i['lowerarm02.L']]; ax /= np.linalg.norm(ax); P['lowerarm02.L'] = rot(ax, TW * 0.45); P['wrist.L'] = rot(ax, TW * 0.55)                 # 손등이 앞을 보게 비튼다
curl('L', 22); curl('R', 62)
R.pose(P); p = R.skin(b)
low = p[:mh.BODY, 2].min(); p[:, 2] -= low
np.savez(f'{OUT}/body.npz', rest=b, pose=p, raw=raw, M=R.M, W=R.W, low=low, head=R.head, tail=R.tail, names=np.array(R.names), parent=np.array(R.parent))
pickle.dump((vt, F, FU, G), open(f'{OUT}/topo.pkl', 'wb'))
t = R.M[R.i['finger1-2.L']] @ np.append(R.tail[R.i['finger1-2.L']], 1); h = R.M[R.i['wrist.L']] @ np.append(R.head[R.i['wrist.L']], 1); q = R.M[R.i['finger5-1.L']] @ np.append(R.head[R.i['finger5-1.L']], 1)
print('키', p[:mh.BODY, 2].max(), '왼손목', h[:3].round(2), '엄지 쪽', (t - q)[:3].round(3))
