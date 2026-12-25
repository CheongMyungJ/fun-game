#!/usr/bin/env python3
"""배경 음악에 쓰는 악기 녹음 꾸러미를 만든다: 원본 녹음을 다듬어 악기 묶음마다 mp3 한 장으로 잇고, 자리표(client/src/music/pack.js)를 적는다.

원본은 모두 CC0(저작권을 내려놓은 것)이다. npm 의 세 꾸러미를 받아 푼 폴더를 준다.
  tiny-orchestra 0.2.0, @minicut/music-samples-1 1.0.0, @minicut/music-samples-2 1.0.0   (VSCO 2 Community Edition, VCSL: Versilian Studios)
쓰는 법: python3 -I tools/soundpack.py <tiny-orchestra 폴더> <samples-1 폴더> <samples-2 폴더>     (numpy 와 ffmpeg 가 있어야 한다)
"""
import json, os, subprocess, sys
import numpy as np

SR, OUT = 32000, 44100
TO, M1, M2 = sys.argv[1:4]
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DST = os.path.join(HERE, 'client/src/music/snd')
V1, V2 = f'{M1}/VSCO-2-CE', f'{M2}/VSCO-2-CE'

def load(path):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype=np.float32).astype(np.float64)

def fft_filter(x, curve):
    n = len(x); N = 1 << int(np.ceil(np.log2(n + SR // 4))); X = np.fft.rfft(x, N); f = np.fft.rfftfreq(N, 1 / SR)
    return np.fft.irfft(X * curve(np.maximum(f, 1)), N)[:n]
def hp(x, fc, order=4): return fft_filter(x, lambda f: 1 / np.sqrt(1 + (fc / f) ** order))
def ear(x):          # 귀에 들리는 크기: 낮은 소리는 덜, 2~4kHz 는 더
    return fft_filter(x, lambda f: (1 / np.sqrt(1 + (90 / f) ** 4)) * (1 + 0.6 / (1 + (1800 / f) ** 2)))
def rms(x): return float(np.sqrt((x ** 2).mean() + 1e-18))
def tune_of(x, m):
    """적힌 음에서 몇 센트 벗어났나(위로가 +)"""
    a = int(0.25 * SR); s = x[a:a + int(1.4 * SR)]
    if len(s) < 6000: s = x[:int(1.4 * SR)]
    N = 1 << 18; X = np.abs(np.fft.rfft(s * np.hanning(len(s)), N)); bw = SR / N; f = 440 * 2 ** ((m - 69) / 12); num = den = 0
    for h in range(1, 7):
        k0 = f * h / bw; r = k0 * 0.035; lo, hi = int(k0 - r), int(k0 + r) + 1
        if hi >= len(X): break
        j = lo + int(np.argmax(X[lo:hi])); c = 1200 * np.log2(j / k0); w = X[j]
        num += c * w; den += w
    return num / den

def slow(x, sec):       # 천천히 바뀌는 크기
    w = np.hanning(int(sec * SR)); n = len(x) + len(w); N = 1 << int(np.ceil(np.log2(n))); y = np.fft.irfft(np.fft.rfft(x ** 2, N) * np.fft.rfft(w / w.sum(), N), N)[len(w) // 2:len(w) // 2 + len(x)]
    return np.sqrt(np.maximum(y, 1e-16))
def onset(x, k=0.06, pre=0.004):
    e = np.convolve(np.abs(x), np.ones(64) / 64, 'same'); i = int(np.argmax(e > e.max() * k)); return max(0, i - int(pre * SR))

def sustain(x, dur, t0=1.0, lap=0.3):
    """켜거나 부는 소리: 첫머리는 그대로 두고, 뒤는 크기를 고르게 편 뒤 가장 비슷하게 이어지는 두 자리를 찾는다 → (소리, 고리 처음, 고리 끝)"""
    x = x[onset(x, 0.12, 0.012):][:int((dur + 1.5) * SR)]
    e = slow(x, 0.35); i0 = int(0.45 * SR); ref = np.median(e[i0:int(min(len(x) / SR * 0.8, dur + 0.6) * SR)])
    g = np.ones(len(x)); g[i0:] = np.clip(ref / np.maximum(e[i0:], 1e-9), 0.4, 2.5); w = np.clip((np.arange(len(x)) / SR - 0.35) / 0.4, 0, 1); x = x * (1 + (g - 1) * w)
    n = min(int(dur * SR), int(len(x) * 0.9)); L = int(lap * SR); best = None
    for s in np.arange(int(t0 * SR), int((t0 + 0.35) * SR), 97):
        a = x[s - L:s]
        for q in np.arange(n - int(0.3 * SR), n, 89):
            b = x[q - L:q]; c = float(a @ b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-9)
            if best is None or c > best[0]: best = (c, s, q)
    c, s, q = best
    # 이음매를 서로 겹쳐 둔다. 비슷할수록 곧게, 다를수록 둥글게 겹친다
    u = np.linspace(0, 1, L); fa, fb = (u ** 0.75, (1 - u) ** 0.75) if c < 0.6 else (u, 1 - u)
    y = x[:q].copy(); y[q - L:q] = y[q - L:q] * fb + x[s - L:s] * fa
    return np.concatenate([y, y[s:s + int(0.06 * SR)]]), s / SR, q / SR, c        # 고리 끝 뒤에도 조금 이어 두어, 압축하며 번져도 튀지 않게

def strike(x, dur, tail=0.25):
    x = x[:int((dur + 3) * SR)]; x = x[onset(x, 0.05, 0.003):]; n = min(len(x), int(dur * SR)); x = x[:n].copy(); t = int(min(tail, dur * 0.35) * SR); x[-t:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(t) / t); return x

# ---------------------------------------------------------------- 가야금: 줄의 물결을 계산하고, 진짜 줄을 뜯는 소리(하프, 첼로·바이올린 뜯기)를 얹는다
def silk(m, dur, seed):
    rnd = np.random.default_rng(seed); f = 440 * 2 ** ((m - 69) / 12); P = SR / f; damp = 0.36; N = int(P - damp - 0.4); fr = P - damp - N; c = (1 - fr) / (1 + fr)
    t60 = 3.6 * 2 ** (-(m - 57) / 17); g = 10 ** (-3 / f / t60); w = max(2, round(N * 0.17)); line = np.where(np.arange(N) < w, 1.0, -w / (N - w)) + (rnd.random(N) * 2 - 1) * 0.16
    k = np.exp(-2 * np.pi * 3400 / SR); y = line[-1]
    for i in range(N): y = line[i] * (1 - k) + y * k; line[i] = y
    line -= line.mean(); n = int(dur * SR); out = np.empty(n); L = line.tolist(); p = 0; x1 = ax = ay = 0.0
    for i in range(n):
        x = L[p]; v = g * ((1 - damp) * x + damp * x1); x1 = x; ay = c * v + ax - c * ay; ax = v; L[p] = ay; out[i] = x; p = p + 1 if p + 1 < N else 0
    return out / np.abs(out).max()
def shift(x, semi): r = 2 ** (semi / 12); return np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def near(l, m): return min(l, key=lambda q: abs(q - m))

NOTE = {'C': 0, 'Cs': 1, 'D': 2, 'Ds': 3, 'E': 4, 'F': 5, 'Fs': 6, 'G': 7, 'Gs': 8, 'A': 9, 'As': 10, 'B': 11}
def mid(s): return NOTE[s[:-1]] + (int(s[-1]) + 1) * 12
def to(k, s): return f'{TO}/samples/{k}/{s}.mp3'
def low(s): return s[:-1].replace('s', '#') + str(int(s[-1]) - 1)            # 원본은 옥타브를 하나 낮게 적는다
PIZZ = [mid(s) for s in 'G3 A3 B3 D4 Fs4 A4 C5 E5 G5 B5 D6'.split()]; CPIZZ = [mid(s) for s in 'C2 E2 G2 B2 D3 F3 A3 C4 E4 G4 B4 D5 F5'.split()]; HARP = [mid(s) for s in 'E1 B1 F2 C3 G3 D4 A4 E5 B5 F6'.split()]
def name(m): return [k for k, v in NOTE.items() if v == m % 12][0] + str(m // 12 - 1)
def gaya(m, dur):
    s = silk(m, dur, m); h = near(HARP, m); a = shift(strike(load(to('harp', name(h))), 3.4), m - h); lst, d = (PIZZ, 'violinsPizz') if m >= 57 else (CPIZZ, 'celliPizz'); q = near(lst, m); b = shift(strike(load(to(d, name(q))), 1.2), m - q)
    n = int(dur * SR); o = np.zeros(n); a, b = a / np.abs(a).max(), b / np.abs(b).max(); o += s * 0.62; o[:min(n, len(a))] += 0.5 * a[:n]; o[:min(n, len(b))] += 0.44 * b[:n] * np.exp(-np.arange(min(n, len(b))) / SR / 0.16)
    body = fft_filter(o, lambda f: 1 + 0.55 * np.exp(-(np.log2(f / 230) / 0.22) ** 2) + 0.7 * np.exp(-(np.log2(f / 520) / 0.25) ** 2) + 0.5 * np.exp(-(np.log2(f / 1250) / 0.3) ** 2) - 0.3 * np.exp(-(np.log2(f / 800) / 0.2) ** 2) + 0.35 * np.exp(-(np.log2(f / 3300) / 0.4) ** 2))
    return strike(np.concatenate([np.zeros(40), body]), dur, 0.7)

# ---------------------------------------------------------------- 묶음: [악기, 음, 세기 층(0 여리게, 1 세게), 소리]
def sus(k, notes, path, dur=2.9, layer=1, **o):
    for s in notes.split(): m = mid(s); yield (k, m, layer, 'loop', path(s), dur, o)
def hit(k, items, dur, layer=1):
    for m, p in items: yield (k, m, layer, 'hit', p, dur, {})
SPIC = 'C2 E2 G2 B2 D3 F3 A3 C4 E4 G4 B4 D5'
HORN = {'G2': 'v3', 'As2': 'v3', 'D3': 'v4', 'F3': 'v3', 'A3': 'v3', 'C4': 'v4', 'D5': 'v1', 'F5': 'v1'}
PACK = {
    'high': [*sus('vln', 'G3 B3 D4 Fs4 A4 C5 E5 G5 B5 D6', lambda s: f'{V2}/Strings/Violin Section/susVib/VlnEns_susVib_{low(s)}_v2.wav'), *sus('vln', 'G3 D4 A4 E5 B5', lambda s: f'{V2}/Strings/Violin Section/susVib/VlnEns_susVib_{low(s)}_v1.wav', layer=0), *sus('vla', 'C3 G3 D4 A4', lambda s: to('violas', s), 2.75)],
    'low': [*sus('vc', 'C2 E2 G2 B2 D3 F3 A3 C4 E4 G4', lambda s: f'{V2}/Strings/Cello Section/susvib/susvib_{low(s)}_v3_1.wav', 2.7), *sus('vc', 'G2 D3 A3 E4', lambda s: f'{V2}/Strings/Cello Section/susvib/susvib_{low(s)}_v1_1.wav', 2.7, layer=0), *sus('cb', 'E1 As1 D2 Fs2', lambda s: to('basses', s), 2.75)],
    'short': [*[x for s in SPIC.split() for v, r, lay in (('v2', 'RR1', 1), ('v2', 'RR2', 1), ('v1', 'RR1', 0)) for x in hit('spic', [(mid(s), f'{V2}/Strings/Cello Section/spic/spic_{low(s)}_{v}_{r}.wav')], 0.55, lay)],
              *hit('pizz', [(mid(s), to('celliPizz', s)) for s in 'C2 G2 D3 A3'.split()], 1.0), *hit('pizz', [(mid(s), to('violinsPizz', s)) for s in 'D4 A4 E5 B5'.split()], 0.8)],
    'brass': [*sus('horn', ' '.join(HORN), lambda s: f'{V1}/Brass/F Horn/sus/MOHorn_sus_{low(s)}_{HORN[s]}_1.wav', 2.7), *sus('horn', 'G2 D3 A3 C4', lambda s: f'{V1}/Brass/F Horn/sus/MOHorn_sus_{low(s)}_v1_1.wav', 2.7, layer=0),
              *sus('tbn', 'As1 F2 As2 D3 F3 C4', lambda s: to('trombone', s), 2.7), *sus('tpt', 'C4 Ds4 G4 As4 D5 F5', lambda s: to('trumpet', s), 2.6)],
    'wind': [*sus('flute', 'C4 E4 A4 C5 E5 A5 C6 E6', lambda s: to('flute', s), 3.0), *sus('piri', 'As3 D4 F4 As4 D5 F5 As5', lambda s: to('oboe', s), 2.9)],
    'keys': [*hit('piano', [(21 + 2 * n, (f'{V1}' if n < 22 else f'{V2}') + f'/Keys/Upright Piano/Player_dyn2_rr1_{n:03d}.wav') for n in (6, 10, 14, 16, 18, 20, 22, 24, 26, 28, 30, 34)], 3.8)],
    'pluck': [*hit('harp', [(mid(s), to('harp', s)) for s in 'F2 C3 G3 D4 A4 E5 B5 F6'.split()], 2.7), *hit('glock', [(mid(s), to('glockenspiel', s)) for s in 'G5 C6 G6 C7'.split()], 1.6), *[('gaya', m, 1, 'gaya', None, 2.5, {}) for m in (43, 50, 57, 62, 67, 72, 77, 82)]],
    'perc': [*hit('timp', [(mid(s), to('timpani', s)) for s in 'F2 B2 E3'.split()], 2.0), *sus('roll', 'Fs2 C3', lambda s: to('timpaniRoll', s), 2.4), *hit('gran', [(None, f'{V2}/VSCO 1 Percussion/drums/bass/bdrum_{s}.wav') for s in ('fff_1', 'fff_2')], 2.4), *hit('gran', [(None, f'{V2}/VSCO 1 Percussion/drums/bass/bdrum_mp_1.wav')], 1.8, 0),
             *hit('crash', [(None, to('cymbal', 'crash1'))], 3.4), *hit('crash', [(None, to('cymbal', 'soft1'))], 2.2, 0), *hit('snare', [(None, to('snare', s)) for s in ('hit1', 'hit2')], 0.42), *hit('tri', [(None, to('triangle', 'hit1'))], 1.8),
             *hit('clave', [(None, to('woodblock', s)) for s in ('claves1', 'claves2')], 0.27), *hit('wood', [(None, to('woodblock', s)) for s in ('hit1', 'hit2')], 0.33)],
}
KBPS = {'perc': 64, 'pluck': 64}
LOUD = {'loop': 0.115, 'hit': None}

os.makedirs(DST, exist_ok=True); table = {}; total = 0
only = sys.argv[4].split(',') if len(sys.argv) > 4 else None
for pack, items in PACK.items():
    if only and pack not in only: continue
    gap = np.zeros(int(0.07 * SR)); t = np.arange(int(0.004 * SR)); mark = np.zeros(int(0.3 * SR)); mark[int(0.1 * SR):int(0.1 * SR) + len(t)] = 0.9 * np.sin(2 * np.pi * 2000 * t / SR) * np.hanning(len(t))      # 맨 앞의 짧은 '톡': 압축을 풀 때 생기는 밀림을 재는 자리
    buf, pos, rows = [mark], len(mark), {}
    for k, m, lay, kind, path, dur, o in items:
        x = gaya(m, dur) if kind == 'gaya' else load(path)[:SR * 9]; ls = le = 0; c = 1
        if kind == 'loop':
            if m: x = hp(x, 440 * 2 ** ((m - 69) / 12) * 0.62)
            x, ls, le, c = sustain(x, dur, **o); g = LOUD['loop'] / rms(ear(x)[int(0.4 * SR):]); x *= g
            pk = np.abs(x).max(); lim = 0.92
            if pk > lim: x = np.tanh(x / lim) * lim if pk < lim * 1.5 else x * lim / pk
        elif kind == 'hit':
            x = strike(hp(x, (440 * 2 ** ((m - 69) / 12) * 0.6) if m else 24), dur); x *= 0.9 / np.abs(x).max()
        else: x *= 0.9 / np.abs(x).max()
        cents = tune_of(x, m) if m and k not in ('timp', 'roll') else 0
        # 치거나 뜯는 소리는 봉우리가 같아도 크기가 다르게 들린다. 첫 0.35초의 크기를 적어 두고 연주할 때 고른다
        r = rms(ear(x)[:int(0.35 * SR)])
        row = [m or 0, lay, round((pos - len(mark) + int(0.2 * SR)) / SR, 4), round(len(x) / SR, 3), round(m + cents / 100, 3) if m else 0, round(r, 4)]
        if kind == 'loop': row += [round(ls, 6), round(le, 6)]
        rows.setdefault(k, []).append(row); buf += [x, gap]; pos += len(x) + len(gap)
        if kind == 'loop' and c < 0.75: print(f'  {pack}/{k} {name(m)} 이음매 {c:.2f}')
        if abs(cents) > 25: print(f'  {pack}/{k} {name(m)} 음높이 {cents:+.0f}센트')
    y = np.concatenate(buf); raw = (np.clip(y, -1, 1) * 32767).astype('<i2').tobytes(); out = f'{DST}/{pack}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{KBPS.get(pack, 56)}k', '-map_metadata', '-1', out], input=raw, check=True)
    size = os.path.getsize(out); total += size; table[pack] = rows; print(f'{pack:6s} {len(y) / SR:6.1f}초 {size / 1024:6.0f}KB  {", ".join(f"{k} {len(v)}" for k, v in rows.items())}')
print(f'모두 {total / 1048576:.2f}MB')
if not only:
    with open(f'{HERE}/client/src/music/pack.js', 'w') as f:
        f.write('// tools/soundpack.py 가 적은 자리표. 손으로 고치지 않는다.\n// 묶음 → 악기 → [건반 자리, 세기 층, 처음(초), 길이, 실제 음높이, 첫머리 크기, 고리 처음, 고리 끝]\nexport const PACK = {\n')
        for p, rows in table.items(): f.write(f'  {p}: {{\n' + ''.join(f'    {k}: {json.dumps(v, separators=(",", ":"))},\n' for k, v in rows.items()) + '  },\n')
        f.write('};\n')
