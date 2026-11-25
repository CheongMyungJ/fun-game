# fun-game

혼자 하는 도트 탑뷰 RPG **해무리뎐**(가제)을 만드는 저장소입니다.

지금은 기획 초안 단계입니다.

- `concept/dist/haemuri-concept.html` 기획 초안 페이지. 직접 움직여 볼 수 있는 맛보기 데모가 들어 있습니다.
- `concept/src/page.html` 초안 본문과 스타일
- `concept/src/game.js` 맛보기 데모. 도트 그림, 배경음, 효과음까지 전부 이 파일의 코드로 만듭니다. 휴대폰에서는 시작하면 전체 화면이 되고 조이스틱으로 조작합니다. 장비 줍기, 만들기, 벼리기와 가방도 들어 있습니다.
- `concept/build.py` 위 둘과 글꼴을 한 파일로 묶습니다.

```
pip install fonttools brotli
python3 concept/build.py preview.html   # dist 갱신 + 브라우저로 바로 열 수 있는 preview.html
```

글꼴은 [Galmuri](https://github.com/quiple/galmuri) (SIL OFL 1.1, `concept/fonts/OFL.md`)를 씁니다.
