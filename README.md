# fun-game

혼자 하는 도트 탑뷰 RPG **해무리뎐**(가제)을 만드는 저장소입니다.

## 본편 (`game/`)

- `game/dist/haemuri.html` 한 파일로 조립된 게임. 브라우저에서 바로 열립니다.
- `game/src/` 번호 순서대로 이어 붙이는 소스
  - `00-core` 바탕 도구 · `10-art-base`, `11-art`, `12-art2` 도트 그림 · `20-audio` 배경음과 효과음
  - `30-data`, `34-data2` 장비, 요괴, 탈, 길 · `32-maps`, `36-maps2` 지도와 굴 생성기 · `55-story`, `56-story2` 사람들과 의뢰
  - `40-world`, `41-tiles`, `45-render`, `50-combat`, `52-update` 세계, 그리기, 싸움, 갱신
  - `57-more` 낚시, 주막 부엌, 도깨비 굴 드나들기, 지킴이 수법 모음
  - `60-ui`, `70-save`, `80-main` 화면, 저장, 입력과 시작
- `python3 game/build.py preview.html` 로 조립합니다.

지금 들어 있는 것

- 고을 셋: 솔메(곳간굴 두 켜와 서생원), 누렁들(누렁이), 범바위골(사냥막, 깊은 숲, 산군)
- 도깨비 굴: 들어갈 때마다 길이 바뀌고 내려갈수록 세지는 끝없는 굴. 다섯 켜마다 길목과 큰 궤짝, 도깨비 엽전으로 바꾸는 장비
- 네 갈래 길과 기술 열여덟, 탈 일곱, 장비 여섯 자리와 한 벌 효과, 만들기와 벼리기, 요괴록
- 의뢰 스물아홉, 날마다 바뀌는 관아 방, 낚시와 주막 부엌, 낮밤과 시진, 이 기기와 계정 두 곳 저장

## 기획 초안 (`concept/`)


- `concept/dist/haemuri-concept.html` 기획 초안 페이지. 직접 움직여 볼 수 있는 맛보기 데모가 들어 있습니다.
- `concept/src/page.html` 초안 본문과 스타일
- `concept/src/game.js` 맛보기 데모. 도트 그림, 배경음, 효과음까지 전부 이 파일의 코드로 만듭니다. 휴대폰에서는 시작하면 전체 화면이 되고 조이스틱으로 조작합니다. 장비 줍기, 만들기, 벼리기와 가방도 들어 있습니다.
- `concept/build.py` 위 둘과 글꼴을 한 파일로 묶습니다.

```
pip install fonttools brotli
python3 concept/build.py preview.html   # dist 갱신 + 브라우저로 바로 열 수 있는 preview.html
```

글꼴은 [Galmuri](https://github.com/quiple/galmuri) (SIL OFL 1.1, `concept/fonts/OFL.md`)를 씁니다.
