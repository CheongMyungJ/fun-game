# 호랑이언덕

한국풍 동양 판타지 세계를 무대로 한 **모바일 웹 3D MMORPG**입니다.
폰 브라우저에서 가로 화면으로 접속해, 다른 사람들과 같은 월드에서 실시간으로 사냥하고, 채집·낚시·요리·제작·무역을 하며 성장합니다.

- 논타겟 액션 전투: 기본 콤보, 직업별 스킬 4개, 회피(무적 시간), 몬스터의 예고 공격 피하기
- 직업 4종: **검객**(검) · **궁사**(활) · **도사**(지팡이) · **자객**(단검)
- 이음매 없는 오픈월드(약 1.1km × 1.1km): 마을 3곳과 범골 들판·멧돼지 밭·늑대 숲·도깨비 터·장승 고개·여우고개·이무기 늪·옛 성터·호랑이언덕
- 수동 조작 + 자동 사냥 보조, 물약 자동 사용, 화면을 끄고 사냥하는 절전 모드
- **길 안내**: 임무나 지도를 누르면 그곳까지 걸어가 대화·사냥·채집·낚시까지 이어서 합니다
- 낮과 밤이 흐르는 세계(20분에 하루), 지역·시간대에 따라 바뀌는 배경 음악
- 생활 콘텐츠: 채집(약초·광석·나무), 낚시, 요리·제작, 마을 간 무역
- 장비 등급·강화, 퀘스트(주 임무 14개 + 생활 임무 7개), 매일 바뀌는 의뢰 3개와 출석 보상, 보스
- 실시간 멀티플레이: 4인 파티(경험치·임무 진행 나누기), 채팅(전체·주변·파티·귓속말), 1:1 결투, 순위
- 아이디·비밀번호 가입과 복구 코드, 계정당 캐릭터 4개, 차단·신고, 회원 탈퇴
- 서버를 새 판으로 바꿔도 끊기지 않습니다: 저장 → 자동 재접속 → 하던 자리에서 이어 하기

그림·소리 파일 없이 지형, 캐릭터, 건물, 효과음, 배경 음악까지 모두 코드로 만들어집니다.

### 그림 스타일

애니메이션풍 **셀 셰이딩**으로 그립니다.

- 캐릭터·몬스터·건물·나무에 두 단계 명암과 외곽선, 가장자리 빛(림 라이트)
- 뼈대에 붙여 부드럽게 휘는 캐릭터·몬스터 12종, 눈 깜빡임, 흔들리는 머리카락·옷자락·꼬리
- 손으로 칠한 듯한 지형 얼룩, 바람에 눕는 풀과 꽃, 물가 거품이 이는 물, 두 톤 구름과 먼 산
- 시간대에 따라 흩날리는 꽃잎·낙엽과 밤의 반딧불이
- 검기·충격파·번개·얼음 같은 스킬 이펙트, 타격 순간의 멈춤·화면 흔들림·번쩍임
- 설정의 **그래픽 품질**(낮음·중간·높음)로 풀 밀도, 외곽선 거리, 그림자를 조절합니다. 끊기면 자동으로 한 단계 낮춥니다.

| | |
| --- | --- |
| ![시작 화면](docs/screenshots/01-title.jpg) | ![캐릭터 만들기](docs/screenshots/02-create.jpg) |
| ![범골 마을](docs/screenshots/03-town.jpg) | ![전투](docs/screenshots/04-combat.jpg) |
| ![도깨비 두목](docs/screenshots/05-boss.jpg) | ![낚시](docs/screenshots/06-fishing.jpg) |
| ![지도](docs/screenshots/07-map.jpg) | ![대장간 강화](docs/screenshots/08-smith.jpg) |
| ![오늘의 일과 출석](docs/screenshots/09-daily.jpg) | ![저녁의 범골 마을](docs/screenshots/10-dusk.jpg) |

## 실행

Node.js 22.13 이상이 필요합니다(내장 SQLite 사용).

```bash
npm install
npm run build     # 클라이언트를 dist/ 로 빌드
npm start         # http://localhost:8080
```

브라우저에서 `http://localhost:8080` 을 열면 됩니다. 서버 하나가 게임 화면(정적 파일), 가입·로그인 API, 실시간 통신(WebSocket `/ws`)을 모두 맡습니다.

### 폰에서 접속하기

- **같은 와이파이**: PC에서 서버를 켜고 폰 브라우저로 `http://<PC의 IP>:8080` 에 접속합니다.
- **밖에서도 접속**: WebSocket을 지원하는 곳에 서버를 올립니다(아래 "배포").
- 브라우저 메뉴의 **홈 화면에 추가**를 누르면 주소창 없는 전체 화면 앱처럼 실행됩니다.
- 폰을 **가로**로 돌려서 플레이합니다.

### 환경 변수

모두 없어도 켜집니다. 실제로 서비스할 때는 굵은 글씨의 값을 꼭 채우세요.

| 이름 | 기본값 | 설명 |
| --- | --- | --- |
| `PORT` | `8080` | 서버 포트 |
| **`DATABASE_URL`** | 없음 | `postgres://…` 를 넣으면 Postgres 에 저장합니다. 비우면 SQLite |
| `DATA_DIR` | `./data` | SQLite 파일과 백업(`backups/`) 위치 |
| **`ADMIN_USERS`** | 없음 | 관리자 아이디(쉼표로 여럿). 게임 채팅에 `/도움` 을 치면 관리자 명령이 나옵니다 |
| **`OPERATOR_NAME`** `OPERATOR_CONTACT` `HOSTING_INFO` | 없음 | 약관·개인정보 처리방침에 들어갈 운영자 이름, 연락처, 이용하는 클라우드 회사와 서버가 있는 나라 |
| `TRUST_PROXY` | `0` | 앞에 있는 프록시 수. `X-Forwarded-For` 에서 접속 IP 를 고를 때 씁니다 |
| `CLIENT_IP_HEADER` | 없음 | 프록시가 실제 IP 를 넣어 주는 헤더(예: `cf-connecting-ip`). 프록시를 거치지 않는 접속이 가능하면 쓰지 마세요 |
| `ALLOWED_ORIGINS` | 모두 | WebSocket 접속을 허용할 주소(쉼표로 여럿, 예: `https://game.example.com`) |
| `MAX_PLAYERS` | `300` | 동시 접속 한도 |
| `MAX_CONN_PER_IP` | `40` | IP 하나의 동시 접속 한도(통신사는 여러 사람이 IP 하나를 함께 쓰기도 합니다). 1분에 이 수의 5배까지 새로 접속할 수 있습니다 |
| `REGISTER_LIMIT` `AUTH_LIMIT` | `20` `30` | IP 하나의 시간당 가입 수 / 분당 로그인 시도 수 |
| `BACKUP_HOURS` `BACKUP_KEEP` | `24` `7` | SQLite 자동 백업 간격(0 = 끔)과 남길 개수 |
| `METRICS_TOKEN` | 없음 | 정하면 `/metrics` 에서 지표를 볼 수 있습니다(`Authorization: Bearer 값`) |
| `DB_POOL_MAX` | `5` | Postgres 연결 수 |
| `DEV_CHEATS` | 꺼짐 | `1` 이면 누구나 치트 명령을 쓸 수 있습니다(개발용) |

## 조작

| 동작 | 터치 | 키보드(PC 테스트용) |
| --- | --- | --- |
| 이동 | 화면 왼쪽을 누른 채 끌기(조이스틱) | `W` `A` `S` `D` |
| 시점 회전 / 확대 | 화면 오른쪽 끌기 / 두 손가락 오므리기 | 마우스 끌기 / 휠 |
| 기본 공격(누르고 있으면 연속) | **攻** 버튼 | `J` 또는 `Space` |
| 스킬 1~4 | 한자 버튼 | `1` `2` `3` `4` |
| 회피 | **避** 버튼 | `Shift` 또는 `K` |
| 대화·채집·낚시 | 가까이 가면 뜨는 버튼 | `F` 또는 `E` |
| 자동 사냥 | **자동** 버튼 | `R` |
| 물약(체력 / 기력) | 물약 버튼 | `Q` / `Z` |
| 가방 / 캐릭터 / 지도 / 임무 | 오른쪽 위 메뉴 | `I` / `C` / `M` / `L` |
| 채팅 | 말풍선 버튼 | `Enter` |

다른 플레이어의 이름표나 채팅에 나온 이름을 누르면 귓속말·파티 초대·결투·차단·신고를 할 수 있습니다. 왼쪽의 임무 안내나 멀리 있는 NPC 이름을 누르면 그곳까지 걸어갑니다. 결투는 상대가 수락해야 시작되고, 체력이 1이 되면 승부가 납니다(죽지 않음).

## 개발

터미널 두 개를 엽니다.

```bash
DEV_CHEATS=1 npm run dev:server   # 게임 서버 :8080 (파일이 바뀌면 다시 시작)
npm run dev:client                # Vite 개발 서버 :5173 (/api, /ws 는 :8080 으로 전달)
```

`http://localhost:5173` 으로 접속합니다. 서버 주소를 바꾸려면 `GAME_SERVER=http://호스트:포트 npm run dev:client`.
파일을 고칠 때 화면이 저절로 새로 고쳐지는 것을 끄려면 `VITE_HMR=0 npm run dev:client`.

```bash
npm test                          # 단위 검사 + 임시 서버에서 봇으로 가입·전투·생활·무역·파티·운영 흐름 점검 (약 50초)
npm run test:load -- 200 20       # 봇 200명이 20초 동안 사냥하는 부하 시험 (--town: 한 마을에 모두 모이기)
```

`TEST_DATABASE_URL=postgres://…` 를 주면 저장소 검사를 Postgres 로도 돌립니다. GitHub 에 올리면 `.github/workflows/ci.yml` 이 같은 검사와 도커 이미지 점검을 합니다.

### 치트 명령 (`DEV_CHEATS=1` 일 때 채팅창에 입력)

| 명령 | 설명 |
| --- | --- |
| `/tp x z` | 좌표로 이동 |
| `/lv n` | 레벨 설정 |
| `/gold n` | 엽전 추가 |
| `/give 아이템id [개수] [등급 0~4]` | 아이템 지급 |
| `/heal` | 체력·기력 회복 |
| `/kill` | 주변 몬스터 처치 |
| `/life 기술 레벨` | 생활 기술 레벨 설정 (`gather` `fish` `cook` `craft` `trade`) |
| `/time 0..1` | 시간대 변경 (0 새벽, 0.5 낮) |

### 폴더 구조

```
shared/     서버와 클라이언트가 함께 쓰는 게임 데이터·공식·통신 규약
  world.js      지형 높이 함수, 마을·지역·몬스터 배치·채집지·NPC
  classes.js    직업과 스킬
  items.js      아이템·상점·제작법·낚시·무역품
  monsters.js   몬스터와 공격 패턴
  quests.js     임무
  formulas.js   능력치·피해·강화·무역 가격 공식
  protocol.js   HTTP / WebSocket 메시지 규약
server/     Node.js 게임 서버 (판정은 모두 서버가 함)
  index.js      HTTP + WebSocket 진입점
  http.js       가입·로그인·캐릭터 API          static.js  정적 파일(압축·캐시)
  accounts.js   비밀번호·복구 코드               filter.js  금칙어    ratelimit.js  요청 제한
  db/           저장소(SQLite·Postgres), 스키마 갱신, 저장 대기열
  game/         월드 틱, 전투, 몬스터 AI, 가방, 임무, 생활, 무역, 결투, 파티, 일일 의뢰, 채팅, 관리자 명령
client/     Three.js 클라이언트 (Vite)
  src/engine/   지형·물·하늘·낮밤(world3d, terrain), 풀·꽃(grass), 꽃잎·반딧불이(ambient),
                나무·바위·건물 배치(scatter), 카메라, 이펙트(fx)
  src/models/   코드로 만든 모델: 사람 몸·얼굴(body, face), 직업 옷·무기(character), 몬스터(monster),
                나무·바위(nature), 건물(structures), 셀 셰이딩 재질·외곽선(util, propkit)
  src/combatfx.js 스킬·타격 연출
  src/ui/       HUD, 가방·장비·임무·지도·상점·제작·무역 패널, 로그인 화면
  src/player.js 내 캐릭터 조작·자동 사냥       src/nav.js, pathfind.js  길 안내와 길찾기
  src/net.js    접속·끊김 감지                   src/version.js  새 판 확인, 서비스 워커
  src/townlife.js 마을을 오가는 주민과 짐승
  src/entities.js 다른 플레이어·몬스터·NPC 표시와 보간
  src/sfx.js, music.js 합성 효과음과 배경 음악
  dev/          모델·UI 를 따로 띄워 보는 개발용 화면
test/         단위 검사(unit), 통합 검사(play, online), 부하 시험(load)
tools/admin.js 서버 밖에서 쓰는 관리 도구
```

### 구조 메모

- 서버 권위 방식: 서버가 초당 20번 월드를 계산하고 초당 10번 주변 상태를 보냅니다. 클라이언트는 자기 이동만 먼저 그리고 서버가 거리를 검증하며, 명중·피해·전리품·가격은 모두 서버가 정합니다.
- 관심 영역(48m 격자)으로 가까운 대상만 전송합니다.
- 이동은 클라이언트가 보낸 위치를 서버가 속도 한도와 지형·건물 안쪽 여부로 검증합니다.
- 캐릭터는 30초마다, 나갈 때, 서버가 꺼질 때 저장합니다. 저장마다 번호를 확인해, 배포 교체 중 옛 서버가 새 자료를 덮어쓰지 못합니다.
- 무역 시세와 하루 시각은 저장되어 서버를 다시 켜도 이어집니다. 요청 제한 기록, 파티, 우두머리 부활 시각은 메모리에만 있습니다.
- 서버는 한 대로 돌리는 구조입니다. 두 대를 동시에 켜면 서로 다른 세계가 됩니다.
- 지형은 `shared/world.js` 의 높이 함수 하나로 서버와 클라이언트가 똑같이 계산합니다.

## 배포

서버가 계속 켜져 있어야 하고 WebSocket이 필요하므로, 정적 호스팅(GitHub Pages 등)만으로는 안 됩니다.

### Render 에 올리기

저장소에 들어 있는 `render.yaml` 로 바로 배포할 수 있습니다.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/CheongMyungJ/fun-game/tree/claude/wonderful-hawking-lj253k)

1. **저장할 곳 만들기**: [Neon](https://neon.com) 같은 곳에서 무료 Postgres 를 만들고 연결 주소(`postgres://…`)를 복사합니다. 지역은 싱가포르가 좋습니다.
2. 위 버튼을 누르고 Render 에 가입(또는 로그인)합니다.
3. 값을 물어보면 `DATABASE_URL` 에 1번 주소를, `ADMIN_USERS` 에 관리자로 쓸 아이디를, `OPERATOR_NAME`·`OPERATOR_CONTACT` 에 운영자 이름과 연락처를 넣고 배포합니다.
4. 몇 분 뒤 `https://tiger-hill-….onrender.com` 형태의 주소가 생깁니다. 폰 브라우저에서 열고, **가장 먼저 `ADMIN_USERS` 에 적은 아이디로 가입하세요**(다른 사람이 먼저 가입하면 그 사람이 관리자가 됩니다).

알아둘 점:

- 무료 플랜은 15분 동안 접속이 없으면 잠들고, 다시 깨어나는 데 1분쯤 걸립니다. 사람을 모으려면 유료 플랜(항상 켜짐)으로 올리는 편이 좋습니다.
- `DATABASE_URL` 을 비우면 무료 플랜에서는 **서버가 잠들거나 다시 배포될 때 계정·캐릭터가 지워집니다.** Postgres 대신 디스크를 쓰려면 `render.yaml` 의 `plan` 을 `starter` 로 바꾸고 `disk` 주석을 푸세요.

### 내 서버에 올리기

```bash
OPERATOR_NAME="운영자" OPERATOR_CONTACT="연락처" HOSTING_INFO="직접 운영하는 서버(대한민국)" \
docker compose up -d --build
```

- 자료는 `tigerhill` 볼륨에 SQLite 로 저장되고 하루 한 번 백업됩니다. 백업은 다른 컴퓨터에도 복사해 두세요. 되돌릴 때는 서버를 끄고, `/data` 의 `game.db-wal`·`game.db-shm` 을 치운 뒤 백업 파일을 `game.db` 로 복사하고 다시 켭니다.
- 앞에 HTTPS 프록시를 두세요. 게임 서버는 같은 컴퓨터에서만 열리므로(`127.0.0.1:8080`) 프록시를 거쳐야 들어올 수 있습니다. 예를 들어 Caddy 는 설정 두 줄이면 됩니다: `game.example.com { reverse_proxy localhost:8080 }`. HTTPS 가 아니면 폰에서 앱 설치와 화면 꺼짐 방지가 되지 않습니다.
- 프록시 없이 집 안 와이파이에서만 써 보려면 `BIND=0.0.0.0 TRUST_PROXY=0 docker compose up -d --build`.
- 새 판은 `git pull && docker compose up -d --build`. 접속 중인 사람은 저장된 뒤 자동으로 다시 접속합니다.

### 운영

게임 안에서 관리자로 채팅에 입력: `/공지` `/접속` `/추방` `/정지` `/해제` `/채금` `/신고` `/처리` `/가기` (`/도움` 으로 설명 보기)

서버에서는 `npm run admin -- 도움`(도커라면 `docker compose exec -u node game node tools/admin.js 도움`)으로 비밀번호 재발급, 정지, 신고 확인, 백업을 할 수 있습니다.

- 상태 점검 주소: `/healthz` (저장소까지 확인). 외부 감시 서비스를 연결해 두면 서버가 멈췄을 때 알 수 있습니다.
- 오류는 서버 로그에 남습니다. 플레이어 화면에서 난 오류도 `클라이언트 오류` 로 함께 남습니다.

### 공개하기 전에 확인할 것

- [ ] `client/public/terms.html`, `privacy.html` 은 **초안**입니다. 운영자 상황에 맞는지 읽어 보고, 필요하면 법률 검토를 받으세요.
- [ ] 한국에서 게임을 배포하려면 [게임물관리위원회](https://www.grac.or.kr)의 등급분류 대상인지 확인하세요. 무료 게임이라도 해당될 수 있습니다.
- [ ] 실제 폰(아이폰·안드로이드 보급형)에서 끊김과 발열을 확인하세요.
- [ ] `DEV_CHEATS` 가 꺼져 있는지 확인하세요.

## 다음에 해볼 만한 것

- 문파(길드), 거래소, 친구 목록
- 탈것, 집 꾸미기, 더 넓은 지역과 던전
- 직업별 각성 스킬, 스킬 강화
- 서버 여러 대로 채널 나누기
