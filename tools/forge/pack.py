# 구운 모델과 그림을 게임 엔진이 읽는 꼴로 묶는다: OUT/pack/real.json + real.bin + 그림들. 좌표는 y가 위, 얼굴이 +z
import os, sys, json, pickle; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, mh
from PIL import Image, ImageFilter
OUT = os.environ['OUT']; A = os.environ['ASSET']; D = f'{OUT}/pack'; os.makedirs(D, exist_ok=True); d = np.load(f'{OUT}/body.npz'); vt, F, FU, G = pickle.load(open(f'{OUT}/topo.pkl', 'rb')); p = d['pose']; names = list(d['names'])
T = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1); parts, buf, off = {}, [], 0
def attr(a, t):
    global off
    b = np.ascontiguousarray(a, dtype=t).tobytes(); b += b'\0' * (-len(b) % 4); buf.append(b); o = off; off += len(b); return [o, int(np.size(a)), np.dtype(t).name]
def weld(loop, *cols):
    K = np.round(np.concatenate([c.reshape(len(c), -1) for c in cols], 1) * 1e5).astype(np.int64); _, i, inv = np.unique(K, axis=0, return_index=True, return_inverse=True); return i, inv.reshape(-1)
def add(name, idx, **at): parts[name] = dict(index=attr(idx, np.uint32), tris=len(idx) // 3, **{k: attr(v, np.float32) + [v.shape[1] if v.ndim > 1 else 1] for k, v in at.items()}); print(name, len(idx) // 3, '면', len(next(iter(at.values()))), '점')
def nrm(v, f):
    n = np.zeros_like(v)
    for q in f:
        for i in range(1, len(q) - 1): c = np.cross(v[q[i]] - v[q[0]], v[q[i + 1]] - v[q[0]]); n[q[0]] += c; n[q[i]] += c; n[q[i + 1]] += c
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
tri = lambda f: np.array([(q[0], q[i], q[i + 1]) for q in f for i in range(1, len(q) - 1)])
for w in ('cloth', 'hard'):
    P = pickle.load(open(f'{OUT}/{w}_low.pkl', 'rb')); V, N, U, TG, I, n0, RG, q0 = [], [], [], [], [], 0, {}, 0
    for k, a in P.items():
        L = a['loop']; v, n, u, t = a['v'][a['vi'][L]], a['n'][L], a['uv'][L], a['t'][L]; i, inv = weld(L, v, n * 0.05, u); V.append(T(v[i])); N.append(T(n[i])); U.append(u[i]); TG.append(np.c_[T(t[i, :3]), t[i, 3]]); I.append(inv + n0); n0 += len(i); RG[k] = [q0, len(inv)]; q0 += len(inv)
    add(w, np.concatenate(I), position=np.concatenate(V), normal=np.concatenate(N), uv=np.concatenate(U), tangent=np.concatenate(TG)); parts[w]['ranges'] = RG
# 살갗: 머리·목·손
body = p[:mh.BODY]; W = d['W']; hand = W[:mh.BODY][:, [i for i, b in enumerate(names) if any(k in b for k in ('wrist', 'metacarpal', 'finger', 'lowerarm02'))]].sum(1); nz_ = d['head'][names.index('neck01')][2]; rs = d['rest'][:mh.BODY]; top = (rs[:, 2] > nz_ - 0.075) | ((rs[:, 2] > nz_ - 0.16) & (np.abs(rs[:, 0]) < 0.10) & (rs[:, 1] < -0.035))
all_ = [q for q, g in zip(F, G) if g == 'body']; n = nrm(body, all_); ao = np.load(f'{OUT}/body_ao.npy'); sc = np.load(f'{OUT}/scalp.npy')
k_ = [k for k, g in enumerate(G) if g == 'body' and (all(top[i] for i in F[k]) or all(hand[i] > 0.02 for i in F[k]))]; tv = np.concatenate([[(F[k][0], F[k][i], F[k][i + 1]) for i in range(1, len(F[k]) - 1)] for k in k_]).ravel(); tu = np.concatenate([[(FU[k][0], FU[k][i], FU[k][i + 1]) for i in range(1, len(FU[k]) - 1)] for k in k_]).ravel()
uv = np.array(vt)[tu]; i, inv = weld(tv, body[tv], uv); add('skin', inv, position=T(body[tv][i]), normal=T(n[tv][i]), uv=uv[i], ao=ao[tv][i], scalp=sc[tv][i])
def prox(name, path, tex):
    q, f, u, I, w_ = mh.proxy(path, d['raw']); q = mh.to_blender(q); w = np.einsum('ijk,ij->ik', d['W'][I], w_); M = np.einsum('ij,jkl->ikl', w, d['M']); q = np.einsum('ijk,ik->ij', M[:, :3, :3], q) + M[:, :3, 3]; q[:, 2] -= d['low']; n = nrm(q, f); L = np.array([a for r in f for i in range(1, len(r) - 1) for a in (r[0], r[i], r[i + 1])]); u = np.array([a for r in u for i in range(1, len(r) - 1) for a in (r[0], r[i], r[i + 1])], float).reshape(-1, 2); i, inv = weld(L, q[L], u); add(name, inv, position=T(q[L][i]), normal=T(n[L][i]), uv=u[i]); Image.open(tex).save(f'{D}/{name}.png')
Q = A + '/x1/package/public/data/proxies'; X = A + '/x2/package/assets/textures'
prox('eye', Q + '/eyes/HighPolyEyes/HighPolyEyes.json', X + '/eyes_blackbrown.png'); prox('lash', Q + '/eyelashes/Eyelashes01/Eyelashes01.json', X + '/eyelashes_eyelashes01.png'); prox('brow', Q + '/eyebrows/eyebrow012/eyebrow012.json', X + '/eyebrows_eyebrow012.png')
h = np.load(f'{OUT}/hair.npz'); f = tri(h['f']); add('hair', f.ravel(), position=T(h['v']), normal=T(h['n']), uv=h['uv'], strand=T(h['t']), shade=h['shade'])
open(f'{D}/real.bin', 'wb').write(b''.join(buf)); J = {k: int(names.index(k)) for k in ('head', 'neck01')}; hd = d['M'][J['head']] @ np.append(d['head'][J['head']], 1); json.dump(dict(parts=parts, head=T(hd[:3] - [0, 0, d['low']]).tolist(), O=T(h['O']).tolist()), open(f'{D}/real.json', 'w'))
# 그림
for w in ('cloth', 'hard'):
    for k in ('base', 'normal', 'orm', 'flat'): Image.open(f'{OUT}/{w}_{k}.png').convert('RGB').save(f'{D}/{w}_{k}.jpg', quality=90, subsampling=0)
s = Image.open(os.environ['SKIN']).convert('RGB'); s.save(f'{D}/skin.jpg', quality=92); g = np.asarray(s.convert('L'), np.float32) / 255; b = lambda a, r: np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
hp = g - b(g, 5); rng = np.random.default_rng(2); nz = rng.random(g.shape, np.float32); nz = np.asarray(Image.fromarray((nz * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.3)), np.float32) / 255 - 0.5; hgt = hp * 5.0 + nz * 1.1; gx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)); gy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)); nn = np.dstack([-gx, gy, np.ones_like(gx)]); nn /= np.linalg.norm(nn, axis=2, keepdims=True); Image.fromarray(((nn * 0.5 + 0.5) * 255).astype(np.uint8)).save(f'{D}/skin_normal.jpg', quality=90, subsampling=0)
Image.open(f'{OUT}/strands.png').save(f'{D}/strands.png'); print({f: os.path.getsize(f'{D}/{f}') // 1024 for f in sorted(os.listdir(D))}, 'KB', sum(a['tris'] for a in parts.values()), '면')
