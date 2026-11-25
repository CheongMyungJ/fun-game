#!/usr/bin/env python3
"""기획 초안 페이지를 한 파일로 조립한다.

src/page.html + src/game.js + (쓰인 글자만 추린) 픽셀 글꼴 -> dist/haemuri-concept.html

  pip install fonttools brotli
  python3 concept/build.py [미리보기.html]

미리보기 경로를 주면 doctype을 붙인, 브라우저로 바로 열 수 있는 사본도 만든다.
"""
import base64
import io
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent
page = (ROOT / "src" / "page.html").read_text(encoding="utf-8")
game = (ROOT / "src" / "game.js").read_text(encoding="utf-8")

# 페이지와 게임에 실제로 나오는 글자만 글꼴에 남긴다
chars = set(page) | set(game) | set(map(chr, range(0x20, 0x7F)))
font = TTFont(ROOT / "fonts" / "Galmuri11.woff2")
opts = subset.Options()
opts.flavor = "woff2"
opts.layout_features = []
opts.hinting = False
opts.notdef_outline = True
sub = subset.Subsetter(opts)
sub.populate(unicodes=[ord(c) for c in chars])
sub.subset(font)
buf = io.BytesIO()
font.flavor = "woff2"
font.save(buf)
b64 = base64.b64encode(buf.getvalue()).decode("ascii")

out = page.replace("/*@FONT@*/", b64).replace("/*@GAME@*/", game)
dist = ROOT / "dist"
dist.mkdir(exist_ok=True)
(dist / "haemuri-concept.html").write_text(out, encoding="utf-8")
print(f"글꼴 {len(buf.getvalue()) / 1024:.0f}KB, 페이지 {len(out.encode('utf-8')) / 1024:.0f}KB")

if len(sys.argv) > 1:
    shell = (
        '<!doctype html><html lang="ko"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
        "<style>body{margin:0;font:14px system-ui}img{max-width:100%}[hidden]{display:none!important}</style>"
        "</head><body>" + out + "</body></html>"
    )
    Path(sys.argv[1]).write_text(shell, encoding="utf-8")
