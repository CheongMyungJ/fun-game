# 옷감 무늬: 구름무늬 바탕(cloud.png)과 덩굴무늬 단(vine.png). 흰 바탕에 검은 무늬가 아니라 0..1 가림막이다
import os, sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = os.environ['OUT']; SS = 3
def spiral(g, c, r, turns, a0, d, w, wrap):
    P = []
    for k in np.linspace(0, 1, 60): a = a0 + d * k * turns * 2 * np.pi; q = r * (1 - k * 0.86); P.append((c[0] + np.cos(a) * q, c[1] + np.sin(a) * q))
    for ox in wrap[0]:
        for oy in wrap[1]:
            for i in range(59): ww = w * (1 - 0.45 * i / 59); g.line([(P[i][0] + ox, P[i][1] + oy), (P[i + 1][0] + ox, P[i + 1][1] + oy)], fill=255, width=int(ww)); g.ellipse([P[i][0] + ox - ww / 2, P[i][1] + oy - ww / 2, P[i][0] + ox + ww / 2, P[i][1] + oy + ww / 2], fill=255)
            e = w * 0.95; g.ellipse([P[-1][0] + ox - e, P[-1][1] + oy - e, P[-1][0] + ox + e, P[-1][1] + oy + e], fill=255)
    return P[0]
def cloud(n=512):
    S = n * SS; im = Image.new('L', (S, S)); g = ImageDraw.Draw(im); W = ([-S, 0, S], [-S, 0, S])
    for cx, cy, f in ((0.27, 0.27, 1), (0.77, 0.77, -1)):
        c = np.array([cx, cy]) * S; u = 0.062 * S
        for dx, dy, r, a, d in ((-1.35, 0.1, 1.15, 0, 1), (1.35, 0.1, 1.15, np.pi, -1), (0, -1.1, 1.25, np.pi / 2, 1), (-0.6, 1.2, 0.8, -np.pi / 2, -1), (0.7, 1.25, 0.8, -np.pi / 2, 1)): spiral(g, c + np.array([dx * f, dy]) * u, r * u, 1.35, a, d * f, 0.017 * S, W)
        for k in range(3):                                                                                          # 구름 꼬리
            P = [(c[0] + f * (2.2 + 2.6 * t) * u, c[1] + (0.55 + 0.45 * k) * u + np.sin(t * 5 + k) * 0.22 * u) for t in np.linspace(0, 1 - k * 0.24, 30)]
            for ox in W[0]:
                for oy in W[1]: g.line([(x + ox, y + oy) for x, y in P], fill=255, width=int(0.012 * S), joint='curve')
    im.resize((n, n), Image.LANCZOS).save(f'{OUT}/cloud.png')
def vine(w=768, h=256):
    S, H = w * SS, h * SS; im = Image.new('L', (S, H)); g = ImageDraw.Draw(im); X = [-S, 0, S]; y = lambda x: H * (0.5 + 0.2 * np.sin(x / S * 2 * np.pi * 2)); P = [(x, y(x)) for x in np.linspace(-S * 0.02, S * 1.02, 200)]; g.line(P, fill=255, width=int(H * 0.035), joint='curve')
    for k in range(4):
        x0 = (k + 0.5) / 4 * S; up = 1 if np.sin(x0 / S * 4 * np.pi) > 0 else -1; c = np.array([x0, H * (0.5 - 0.08 * up)]); spiral(g, c, H * 0.24, 1.5, -np.pi / 2 * -up, up, H * 0.05, (X, [0]))
        for j in (-1, 1):
            for ox in X:
                q = c + np.array([j * H * 0.36 + ox, -up * H * 0.20]); a = j * 0.6 * up; L = [(q[0] + np.cos(t) * H * 0.105 * np.cos(a) - np.sin(t) * H * 0.045 * np.sin(a), q[1] + np.cos(t) * H * 0.105 * np.sin(a) + np.sin(t) * H * 0.045 * np.cos(a)) for t in np.linspace(0, 6.283, 24)]; g.polygon(L, fill=255)
    for yy in (0.03, 0.97): g.line([(0, H * yy), (S, H * yy)], fill=255, width=int(H * 0.045))
    im.resize((w, h), Image.LANCZOS).save(f'{OUT}/vine.png')
cloud(); vine()
