# 옷 그림(wearN.jpg, wearT.jpg)을 절반 크기의 avif 로도 만든다. wearpack.mjs 로 jpg 를 새로 넣은 뒤에 돌린다: python3 tools/weartex.py (Pillow 11.3 이상)
# 빛깔마다 다른 뜻(결의 방향, 재질)을 담고 있어 빛깔을 뭉개지 않는 4:4:4 로 굽는다
from pathlib import Path
from PIL import Image
D = Path(__file__).resolve().parent.parent / 'client/src/models/wear'
for n, q in (('wearN', 70), ('wearT', 80)):
    Image.open(D / f'{n}.jpg').save(D / f'{n}.avif', 'AVIF', quality=q, subsampling='4:4:4', speed=2)
