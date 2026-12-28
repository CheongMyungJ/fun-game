# 몸만 찍어 보기
import os, sys, pickle; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, mh, stage as S
OUT = os.environ['OUT']; A = os.environ['ASSET']; d = np.load(f'{OUT}/body.npz'); vt, F, FU, G = pickle.load(open(f'{OUT}/topo.pkl', 'rb'))
S.clear(); top = d['rest'][:mh.BODY, 2] > d['head'][list(d['names']).index('neck01')][2] - 0.06; sel = [k for k, g in enumerate(G) if g == 'body' and all(top[i] for i in F[k])]
skin = S.material('skin', tex=os.environ['SKIN'], rough=0.45, sss=0.25); p = d['pose']
o = S.mesh('body', p[:mh.BODY], [F[k] for k in sel], [[vt[i] for i in FU[k]] for k in sel], mat=skin); o.modifiers.new('s', 'SUBSURF').levels = 1; o.modifiers['s'].render_levels = 2
def put(name, path, tex, alpha=True, rough=0.5):
    q, f, u, I, W = mh.proxy(path, d['raw']); q = mh.to_blender(q); w = np.einsum('ijk,ij->ik', d['W'][I], W); T = np.einsum('ij,jkl->ikl', w, d['M']); q = np.einsum('ijk,ik->ij', T[:, :3, :3], q) + T[:, :3, 3]; q[:, 2] -= d['low']
    return S.mesh(name, q, f, u, mat=S.material(name, tex=tex, alpha=alpha, rough=rough))
P = A + '/x1/package/public/data/proxies'; T = A + '/x2/package/assets/textures'
put('eye', P + '/eyes/HighPolyEyes/HighPolyEyes.json', T + '/eyes_blackbrown.png', True, 0.1)
put('lash', P + '/eyelashes/Eyelashes01/Eyelashes01.json', T + '/eyelashes_eyelashes01.png'); put('brow', P + '/eyebrows/' + os.environ.get('BROW', 'eyebrow004/eyebrow004') + '.json', T + '/eyebrows_' + os.environ.get('BROW', 'eyebrow004/eyebrow004').split('/')[1] + '.png')
S.world(0.5); S.light(pos=(2, -3, 3), energy=260, look=(0, 0, 1.4)); S.light(pos=(-3, -1, 2), energy=80, look=(0, 0, 1.4)); S.light(pos=(1, 3, 3), energy=160, look=(0, 0, 1.4))
hz = p[13000:mh.BODY, 2].max(); H = d['pose'][:mh.BODY, 2].max()
S.shoot(f'{OUT}/b_face.png', (0.12, -1.3, H - 0.1), (0.02, -0.05, H - 0.13), 85, 560, 640, 20)
S.shoot(f'{OUT}/b_side.png', (0.95, -0.95, H - 0.1), (0.02, -0.05, H - 0.13), 85, 560, 640, 20)
S.shoot(f'{OUT}/b_front.png', (0.0, -1.0, H - 0.12), (0.0, -0.05, H - 0.13), 110, 560, 640, 20)
