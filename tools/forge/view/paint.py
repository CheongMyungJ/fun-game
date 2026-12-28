# 사진 재질을 붓질한 그림처럼: 작은 결을 뭉개고 색을 단순하고 맑게
import sys, numpy as np
from PIL import Image, ImageFilter
A, D = sys.argv[1], sys.argv[2]
def kuw(a, r):                                                                                                   # 네 방향 가운데 가장 고른 쪽의 평균
    from numpy import roll
    def bx(x):
        c = np.cumsum(np.cumsum(np.pad(x, ((r + 1, r), (r + 1, r)) + ((0, 0),) * (x.ndim - 2), 'wrap'), 0), 1); n = 2 * r + 1; return (c[n:, n:] - c[:-n, n:] - c[n:, :-n] + c[:-n, :-n])[:x.shape[0], :x.shape[1]] / n ** 2
    g = a.mean(2); m, v = bx(a), bx(g * g) - bx(g) ** 2; out = np.zeros_like(a); best = np.full(g.shape, 9e9); h = r
    for dx, dy in ((h, h), (h, -h), (-h, h), (-h, -h)): vv = roll(v, (dx, dy), (0, 1)); mm = roll(m, (dx, dy), (0, 1)); k = vv < best; best[k] = vv[k]; out[k] = mm[k]
    return out
def go(src, dst, size, r, tint, sat, con, lift):
    a = np.asarray(Image.open(f'{A}/{src}').convert('RGB').resize((size, size), Image.LANCZOS), np.float64) / 255
    for q in (r, max(2, r // 2)): a = kuw(a, q)
    l = a.mean(2, keepdims=True); a = l + (a - l) * sat; a = (a - a.mean((0, 1))) * con + np.array(tint); Image.fromarray((np.clip(a + lift, 0, 1) * 255).astype(np.uint8)).save(f'{D}/{dst}.jpg', quality=90)
go('mossy_rock_2k_jpg/mossy_rock_diff_2k.jpg', 'p_stone', 1024, 7, (0.70, 0.71, 0.74), 0.5, 0.75, 0); go('brown_planks_04_2k_jpg/brown_planks_04_diff_2k.jpg', 'p_wood', 1024, 5, (0.72, 0.62, 0.56), 0.8, 0.9, 0); go('forrest_ground_03_2k_jpg/forrest_ground_03_diff_2k.jpg', 'p_dirt', 1024, 6, (0.86, 0.72, 0.55), 0.8, 0.42, 0); go('aerial_grass_rock_2k_jpg/aerial_grass_rock_diff_2k.jpg', 'p_grass', 1024, 7, (0.50, 0.70, 0.31), 0.7, 0.55, 0)
im = Image.open(f'{D}/pine.png'); a = np.asarray(im, np.float32); l = a[..., :3].mean(2, keepdims=True) / 110; c = np.array([64, 122, 74]) * (1 - np.clip(l - 0.4, 0, 1)) + np.array([140, 196, 96]) * np.clip(l - 0.4, 0, 1); Image.fromarray(np.dstack([np.clip(c, 0, 255), a[..., 3]]).astype(np.uint8), 'RGBA').save(f'{D}/pine_t.png')
