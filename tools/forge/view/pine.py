# 솔잎 뭉치 네 칸(색+비침)과 구름 한 장
import numpy as np, sys
from PIL import Image, ImageDraw, ImageFilter
D = sys.argv[1]; rng = np.random.default_rng(4); S = 2048; im = Image.new('RGBA', (S, S), (38, 52, 24, 0)); 
for k in range(4):
    cx, cy = (k % 2) * S // 2, (k // 2) * S // 2; t = Image.new('RGBA', (S // 2, S // 2), (38, 52, 24, 0)); g = ImageDraw.Draw(t); C = S // 4
    tw = []
    for j in range(7):
        a = rng.uniform(0, 6.283); r = rng.uniform(0.25, 0.62) * C; tw.append((C + np.cos(a) * r, C + np.sin(a) * r, a)); g.line([(C, C), (C + np.cos(a) * r, C + np.sin(a) * r)], fill=(70, 48, 30, 255), width=9)
    N = []
    for (x, y, a) in tw + [(C, C, 0)]:
        for _ in range(80):
            s = rng.uniform(0, 0.75); bx, by = C + (x - C) * (0.35 + 0.65 * (1 - s)), C + (y - C) * (0.35 + 0.65 * (1 - s)); b = a + rng.normal(0, 0.7) if a else rng.uniform(0, 6.283); L = rng.uniform(0.22, 0.42) * C; N.append((rng.random(), bx, by, b, L))
    N.sort()
    for z, x, y, b, L in N:
        c = np.array([24, 38, 22]) * (1 - z) + np.array([92, 122, 62]) * z; c = c * rng.uniform(0.8, 1.15) + (np.array([40, 22, 0]) if rng.random() < 0.05 else 0); q = 0.12 * rng.normal(); P = [(x + np.cos(b + q * s) * L * s, y + np.sin(b + q * s) * L * s) for s in np.linspace(0, 1, 6)]; g.line(P, fill=tuple(int(v) for v in np.clip(c, 0, 255)) + (255,), width=int(rng.integers(4, 7)))
    im.paste(t, (cx, cy))
a = np.asarray(im).astype(np.float32); A = a[..., 3:] / 255; rgb = a[..., :3] * A; w = A.copy()
pad = np.where(A > 0.5, a[..., :3], np.array([52, 68, 32], np.float32)); out = np.dstack([pad, A * 255]).astype(np.uint8); Image.fromarray(out, 'RGBA').resize((1024, 1024), Image.LANCZOS).save(f'{D}/pine.png')
