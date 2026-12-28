# 옷 밖으로 드러나는 살: 두 가지 손 모양(편 손·쥔 손)과 목 아래. python skin.py → OUT/skin.pkl: {이름: (v, f, 무게)}
import os, sys, pickle
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import numpy as np, mh
from mh import rot
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'body.py')).read().split('# 게임 뼈: 무게를 모은다')[0])
d = np.load(f'{OUT}/body.npz'); W = d['W']; B = list(d['bones']); out = {}; body = np.arange(len(p)) < mh.BODY
def cut(q, test):
    f = [F[k] for k, g in enumerate(G) if g == 'body' and all(test[i] for i in F[k])]; ids = np.unique([a for r in f for a in r]); m = {a: i for i, a in enumerate(ids)}
    return q[ids], [[m[a] for a in r] for r in f], ids
def curl(s, fingers, thumb, spread=0.0):
    k = -1 if s == 'L' else 1; h = lambda n: R.head[R.i[n + '.' + s]]; a = h('finger2-1') - h('finger5-1'); a /= np.linalg.norm(a); pl = np.cross(a, h('finger3-2') - h('finger3-1')); pl /= np.linalg.norm(pl); Q = dict(P)
    for f in range(2, 6):
        for j, m in enumerate(fingers, 1): Q[f'finger{f}-{j}.{s}'] = rot(a, m * (1 + 0.05 * (f - 2)) * k)
        Q[f'finger{f}-1.{s}'] = Q[f'finger{f}-1.{s}'] @ rot(pl, spread * (f - 3.4) * k)
    # 엄지는 닿을 자리(aim: 검지 뿌리에서 손끝 쪽·손바닥 쪽·엄지 쪽으로)를 향해 돌린다
    dn = h('finger3-2') - h('finger3-1'); dn /= np.linalg.norm(dn); al = a - dn * (a @ dn); al /= np.linalg.norm(al); pm = np.cross(dn, al) * -k; to = h('finger2-1') + dn * thumb[0] + pm * thumb[1] + al * thumb[2]
    b0 = h('finger1-1'); u = R.tail[R.i['finger1-3.' + s]] - b0; u /= np.linalg.norm(u); w = to - b0; w /= np.linalg.norm(w); c = np.cross(u, w); Q[f'finger1-1.{s}'] = rot(c, np.degrees(np.arcsin(np.clip(np.linalg.norm(c), 0, 1))))
    for j, x in ((2, thumb[3]), (3, thumb[4])): Q[f'finger1-{j}.{s}'] = rot(np.cross(w, pm), x)
    return Q
hand = W[:, B.index('handL')] > 0.42
for n, fg, th, sp in (('handO', (8, 14, 8), (0.012, 0.030, 0.012, 4, 8), 1.5), ('handG', (58, 82, 50), (0.030, 0.052, -0.022, 10, 22), 0.0)):
    R.pose(curl('L', fg, th, sp)); q = R.skin(b); q[:, 2] -= low; v, f, ids = cut(q, hand); out[n] = (v, f, None)
th = (p[:, 2] > 1.43) & (p[:, 2] < 1.655) & (np.abs(p[:, 0]) < 0.115) & (W[:, B.index('armL')] + W[:, B.index('armR')] < 0.2); v, f, ids = cut(p, th); out['throat'] = (v, f, W[ids])
R.pose(P); g = lambda n: (R.M[R.i[n]] @ np.append(R.head[R.i[n]], 1))[:3] - [0, 0, low]
out['frame'] = np.stack([g('finger3-1.L') - g('wrist.L'), g('finger2-1.L') - g('finger5-1.L')]); pickle.dump(out, open(f'{OUT}/skin.pkl', 'wb')); print({k: len(a[1]) for k, a in out.items() if k != 'frame'}, out['frame'].round(3).tolist())
