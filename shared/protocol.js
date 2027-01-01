// 통신 규약. 서버와 클라이언트가 이 파일을 기준으로 구현한다.
//
// ============================== HTTP (JSON) ==============================
//  실패하면 모두 { ok:false, error }. error 는 사용자에게 그대로 보여줄 한국어 문장.
//  POST /api/register  { username, password, agree:true }  → { ok, token, recovery }   recovery: 한 번만 보여주는 복구 코드
//  POST /api/login     { username, password }              → { ok, token }
//  POST /api/recover   { username, code, password }        → { ok, token, recovery }   비밀번호를 새로 정한다(새 복구 코드 발급)
//  이하 Authorization: Bearer <token> 필요
//  POST /api/logout    {}                                  → { ok }
//  POST /api/password  { current, next }                   → { ok, token }             다른 기기는 모두 로그아웃
//  POST /api/recovery  { password }                        → { ok, recovery }          복구 코드 다시 받기
//  DELETE /api/account { password }                        → { ok }                    탈퇴(모든 자료 삭제)
//  GET  /api/characters      → { ok, characters:[{ id, name, classId, level }] }
//  POST /api/characters      { name, classId }     → { ok, character:{ id, name, classId, level } } | { ok:false, error }
//  DELETE /api/characters/:id                      → { ok }
//  로그인 없이
//  GET  /api/ranking   → { ok, ranking:[{ name, classId, level }], at }      GET /api/status → { ok, online, max }
//  GET  /api/trial     → { week, list:[{ name, classId, level, floor }] }     이번 주 시련 순위
//  POST /api/client-error { message, stack?, where?, gpu?, ver? }  → { ok }     GET /healthz → 상태 점검    GET /metrics → 지표(토큰 필요)
//  username: 영문/숫자/_ 4~16자, password: 8~64자, 캐릭터 이름: 한글/영문/숫자 2~10자(중복 불가), 계정당 CHAR_SLOTS 개.
//
// ============================== WebSocket  /ws ==============================
//  모든 메시지는 JSON 객체 { t: 종류, ... }.  좌표는 미터, 각도 r 은 라디안(전방 = (sin r, cos r)).
//  엔티티 id 는 숫자. 서버 시각은 ms(Date.now()).
//
// ---------------- 클라이언트 → 서버 ----------------
//  auth      { token, charId }                 접속 후 첫 메시지. 성공하면 welcome
//  mv        { x, z, r, m }                    내 위치(최대 12Hz). m: 1 이동 중 / 0 정지
//  rel       { a:'make'|'grow', k: 보물 }        전설 보물 만들기·키우기
//  tidy      { set: { r, how, up } } | { now: { r, how, up } }   장비 자동 정리 설정 바꾸기 / 가방에 있는 것 한꺼번에 치우기(shared/tidy.js)
//  gg        { a, solo?, id? }                 끝없는 고개. a: go 떠나기(solo 혼자) | pay 범에게 값 치르기(id: 'tteok' 이나 내놓은 저주) | board 순위 | claim 지난주의 상.  나가기는 trialLeave
//  gwi       { a, n?, solo?, i?, k?, u? }      귀문. a: go 열기(n 단, solo 혼자) | next 끝난 뒤 이어서(n 단) | board 순위 | claim 지난주의 상 | buy 귀문패로 바꾸기(i 번째) | carve 고유 능력 새기기(k 찬 부위, u 능력).  나가기는 trialLeave
//  bimu      { a, i? }                         비무 대회. a: go 상대 찾기 | cancel | leave 물러나기 | info 순위 | claim 지난주의 상 | buy 비무패로 바꾸기(i 번째)
//  cast      { k, x, z, r, d? }                동작 시전. k: 'b0'..(기본 콤보 단계) 또는 스킬 id. d: aim 'ground' 의 전방 거리
//                                              필살기는 '<직업>_ult' 이고 기세(rage)가 100 이어야 한다
//  dodge     { x, z, r }                       회피(기력 소모, 무적). r: 구르는 방향. 맞기 직전이면 간파 → evade
//  gather    { id }                            채집지 엔티티 id 채집 시작(보물 궤짝도 같다)   gatherCancel {}
//  gatherHit { i, k }                          i 번째 박자를 시작한 뒤 k ms 에 두드림(gathering.js). 안 보내도 캐진다
//  fish      {}                                낚시 시작(물가에서)             fishReel {} 입질 때 채기   fishCancel {}
//  fishPull  { k, h: 1|0, d: -1|0|1 }          줄다리기: k 걸음째에 손을 바꿨다. h 당김, d 낚싯대 기울임(fishing.js 를 양쪽이 똑같이 셈한다)
//  bug       { a:'swing', k } | { a:'quit' }   풀벌레 채집. 기물 b:종류 에 touch 하면 시작하고, k: 시작한 뒤 휘두른 때(ms)
//  clay      도자기(clay.js). { a:'start', k: 그릇, npc: 옹기장이|'home' } 물레 앞에 앉기   { a:'shape', p: 옆모습 12마디(16~112) } 다 빚었다
//            { a:'fire', g: 유약, m: 무늬 } 가마에 넣기   { a:'done', f: 풀무를 밟은 걸음들 }   { a:'keep', i: 0~2 } 우리 집 작품 자리에 두기   { a:'quit' }
//  brew      담그기(brew.js). { a:'set', i: 독, k }  { a:'stir', i }  { a:'take', i }  { a:'dump', i }  { a:'jar' } 독 들이기.  npc: 주모|'home'
//  order     마을 부탁과 진상(orders.js). { a:'see' }  { a:'give', i, id }  { a:'gift' } 단골 선물  { a:'tribute', l: [[물건, 수]] }.  npc
//  hag       흥정(haggle.js). { a:'on', npc, slot, n }  { a:'up', i: 말 } 값 올려 부르기  { a:'deal' }
//  use       { slot }                          인벤토리 칸의 소모품 사용
//  equip     { slot }                          인벤토리 칸의 장비 착용(기존 장비와 교체). 꾸미기 장비면 옷장에 넣고 바로 걸친다
//  dress     { slot, id }                      부위마다 보여 줄 모습 고르기(looks.js). slot: LOOK_SLOTS, id: '' 찬 장비 | '-' 기본 차림 | 'x' 벗기 | 옷장의 물건
//  ride      { on: 1|0 }                       내 말을 불러 타기 / 내리기          dash {} 질주(말 위에서)
//  horseFeed { id }   horsePick { id }         말 id 에게 홍당무 먹이기 / 부를 말로 고르기
//  horseName { id, n }   horseFree { id }      이름 바꾸기 / 들판으로 돌려보내기
//  tame      { id }                            가까운 들말(엔티티 id)을 길들이기 시작. 홍당무가 있으면 하나 쓴다
//  tamePull  { dt }                            고삐 당기기. dt: 표시가 움직이기 시작하고 지난 ms    tameQuit {} 놓아주기
//  mateGo    { id, slot: 0|1|-1 }              동료 고르기(mates.js). 0 길동무 | 1 던전 동무 | -1 쉬게 하기
//  mateGift  { id, item }                      동료와 음식 나누기(하루 세 번)
//  mateWear  { id, w: 1|2|3 }                  동료의 옷 고르기(matestory.js wornLook)
//  pet       요괴 길들이기(pets.js). { a:'open', id } 지친 요괴 앞에 앉기   { a:'give', item } 좋아할 만한 것 건네기   { a:'go' } 붓 들기   { a:'draw', p:[[x,y],…] }   { a:'close' }
//            { a:'on', id|'' } 데리고 다니기   { a:'feed', id, item }   { a:'hue', id, w } 빛깔 입히기   { a:'size', id, z }   { a:'name', id, n }   { a:'claim' } 요괴첩을 채운 상
//  tale      { a:'start', m, w:'a'|'b' }       동료 m 의 다음 마당 열기(고른 말에 따라 들판의 일이 다르다)
//            { a:'end', m, e:'a'|'b'? }        다 했으면 마당 닫기   ← { t:'taleEnd', m, c: 마당, full? } + loot
//  emo       { k }                          감정 표현(emotes.js 의 이름). 빈 글이면 이어지던 몸짓을 그만둔다   ← { t:'emo', id, k } 둘레 사람에게
//  inn       주막(inn.js, tavern.js). { a:'sit', i: 주막, s: 자리 } 앉기   { a:'up' } 일어나기   { a:'order' } 한 상 시키기   { a:'talk' } 소문 듣기
//  home      우리 집(home.js, plot.js). 자리는 집터 안의 좌표, r 은 0~7(45도씩)
//            { a:'go', id? } 들어가기(id: 친구나 같은 문파 사람의 캐릭터)   { a:'out' } 나가기   { a:'up' } 고쳐 짓기   { a:'open', v } 놀러 올 수 있는 사람
//            { a:'make', k, n } 가구 짓기   { a:'put', k, x, z, r, i? } 놓기(i 가 있으면 옮기기)   { a:'take', i:번호|'all', k } 보관함에 넣기
//            { a:'sow', i, k } 씨 뿌리기   { a:'water'|'reap', i:번호|'all' } 물 주기 / 거두기
//            { a:'job', m, k, h } 동료에게 일 맡기기   { a:'jobEnd', m } 돌아온 동료에게서 받기(아직이면 불러들이기)
//            { a:'help' } 남의 텃밭 돌봐 주기   { a:'note', w } 방명록 쓰기   { a:'book' } 내 방명록
//            집의 살림(부뚜막·베틀·모루)에서 만들 때는 craft 의 npc 를 'home' 으로 보낸다
//  face      { npc, face }                     생김새 바꾸기(침선장 앞에서). face: 생김새 부호(face.js)
//  dye       { npc, dye }                      옷 물들이기(침선장 앞에서). dye: 부위마다 바탕·장식 빛깔(dye.js)
//  unequip   { eslot }                         장비 해제 ('weapon'|'head'|'body'|'feet'|'acc')
//  drop      { slot, n? }                      아이템 버리기(삭제)
//  move      { from, to }                      인벤토리 칸 이동/교환
//  bagSort   { }                               가방 정리(같은 물건 합치기)
//  bagUp     { n }                             엽전을 내고 가방 늘리기. n: 지금까지 늘린 횟수
//  buy       { npc, item, n }                  상점 구매 (NPC 근처)
//  sell      { npc, slot, n }                  아무 상인에게 판매
//  tradeInfo { npc }                           무역 시세 요청 → market
//  tradeBuy  { npc, item, n }                  무역품 구매    tradeSell { npc, slot, n } 무역품 판매
//  craft     { npc, recipe, n }                제작/요리 (cook → 주모, forge → 대장장이, sew → 침선장)
//  enhance   { npc, where:'inv'|'eq', slot, a?, h?, rope? }   강화 (대장장이, server/game/forge.js). slot: 인벤토리 칸 번호 또는 장비 슬롯 이름
//            a:'start' 망치를 든다 → enh{s:'go'} · a 없음 = 두드린다(h: 세 번 친 때 ms, rope: 금줄) · a:'feed' {slots} 장비를 먹인다 · a:'jar' {i} 불씨 단지와 정성을 바꾼다
//  pass      { npc, from:[where, slot], to:[where, slot] }   강화 물려주기: 같은 부위의 다른 장비로 옮긴다(열에 셋은 흩어진다)
//  starWake  { npc, where, slot, u }           별 깨우기: 영웅 등급의 별빛 장비를 별쇠로 전설까지. u: 고른 고유 능력
//  salvage   { npc, slots:[칸 번호] }          장비 분해 → 기운 조각 (대장장이)
//  reroll    { npc, where, slot, i }           재련: 옵션 i 번째 줄을 다시 뽑는다 (대장장이). where, slot 은 enhance 와 같다
//  skUp      { id }                            기술 점수 하나를 쓴다. id: 스킬 id 또는 심신 수련(PASSIVES) id
//  skTrait   { id, v:1|2|3 }                   3단 이상인 기술의 비결을 고른다(3: 쌍비결, 5단부터)        skReset {}   엽전을 내고 모두 되돌리기
//  deed      { id }                            이룬 업적의 보상 받기                  title { id | '' }   칭호 달기/떼기
//  trialGo   { f, solo? }                      산군의 시련을 f 층부터 시작. 파티장이면 파티원에게 묻는다(solo: 혼자)
//  awkGo     {}                                그림자와 겨루기(직업 각성). 연화 앞에서. 나갈 때는 trialLeave
//  trialAns  { ok }   trialPick { id }         파티장의 물음에 답하기 / 가호 고르기
//  trialLeave {}      trialClaim {}            그만두기 / 지난주 기록 보상 받기
//  light     { v }                             하늘 마루: 1 해, 2 달의 빛을 든다
//  grip      { on }                            섬거북의 등 위에서 꽉 붙잡기 / 놓기
//  dunGo     { d, hard?: 0 보통 1 어려움 2 악몽, solo? }   던전 d 에 들어간다. 파티장이면 파티원에게 묻고, 답은 trialAns 로 한다. 나갈 때는 trialLeave
//  ferry     { id }                            뱃사공 id 의 배로 바다 건너기(world.js 의 FERRY, NORTH.lv 부터)
//  touch     { id }                            가까운 기물(종·석등·흔적…)에 손대기. 손대는 시간이 있으면 gather start/done 으로 알린다
//  riddle    { i }                             임무 수수께끼의 i 번째 답 고르기
//  act       { a:'end'|'again'|'quit'|'photo', v?, id? }  놀이로 푸는 임무: 마쳤다(v 갈림길에서 고른 것) | 처음부터 다시 | 그만두었다 | 사진을 찍었다(id 임무)
//  qAccept   { id }      qTurnIn { id }      qAbandon { id }
//  chat      { text, ch?, to? }                채팅. ch: 'all'(기본)|'near'|'party'|'guild'(문파)|'w'(귓속말, to: 받는 사람 이름). 최대 80자
//  block     { id | n }   unblock { n }        차단/해제(계정 단위). 결과는 blocks
//  report    { id | n, kind, memo? }           신고. kind: REPORT_KINDS 의 id
//  partyReq  { id | n }                        파티 초대(파티가 없으면 새로 만든다)
//  partyAns  { id, ok }                        id(초대한 사람)의 초대에 응답
//  partyLeave {}   partyKick { cid }   partyLead { cid }      cid: 캐릭터 id
//  friends   {}                                친구 목록 다시 받기(접속 여부와 있는 곳을 새로 보려고)
//  friendReq { id | n }                        친구 신청. 접속해 있지 않은 사람에게도 이름으로 할 수 있고, 답할 때까지 남는다
//  friendAns { cid, ok }   friendDel { cid }   받은 신청에 답하기 / 친구 지우기·보낸 신청 거두기
//  guild     {}   guildFind { q? }             내 문파 다시 받기 / 문파 찾기(q: 이름의 일부)
//  guildMake { n }                             문파 세우기(GUILD.minLv 부터, GUILD.cost 냥)
//  guildInv  { id | n }   guildAns { id, ok }  초대하기(장로부터) / 문파 id 의 초대에 답하기. ok 가 0 이면 초대 거절이나 내 신청 거두기
//  guildAsk  { id }   guildJudge { cid, ok }   문파 id 에 들어가고 싶다고 청하기 / 그 청에 답하기(장로부터)
//  guildLeave {}   guildKick { cid }           떠나기 / 나보다 등급이 낮은 사람 내보내기(장로부터)
//  guildGrade { cid, g }                       문주만. g: 0 문하 | 1 장로 | 2 문주 자리 넘기기(나는 장로가 된다)
//  guildNote { text }   guildEnd {}            알림글 바꾸기(장로부터) / 해산(문주 혼자 남았을 때)
//  mailTake  { id? }                           우편 받기. id 가 없으면 모두. 가방에 들어가지 않는 것은 남는다
//  mkList    { cat?, q?, sort?, page? }        장터 보기. cat: BAZAAR_CATS, q: 물건 이름의 일부, sort: BAZAAR_SORTS   mkMine {}   내가 올린 것
//  mkLow     { item, r? }                      같은 물건(장비는 같은 등급)의 가장 싼 값 묻기
//  mkSell    { slot, item, n, price }          가방 칸의 물건 올리기. item: 그 칸의 물건 id(가방이 그사이 바뀌었으면 하지 않는다), price: 한 개 값
//  mkBuy     { id, n, price }                  사기(마을 안에서만). price: 화면에서 본 한 개 값          mkCancel { id }   거두기
//  chuk { x, z, r? }                          축지 짚신을 신고 (x, z) 로 간다(자동 이동의 목적지 앞. shared/chukji.js)
//  dailyClaim { i: 0|1|2|'bonus' }             일일 의뢰 보상 받기    attClaim {}   출석 보상 받기
//  duelReq   { id }                            대상 플레이어에게 결투 신청
//  duelAns   { id, ok }                        id(신청자)의 결투 신청에 응답
//  duelQuit  {}                                결투 포기
//  respawn   {}                                사망 후 가까운 마을에서 부활
//  ping      { c }                             → pong { c, now }
//
// ---------------- 서버 → 클라이언트 ----------------
//  welcome   { id, now, day, char, bosses, events }   char: 내 전체 상태(아래 CharState). bosses: [{ m, up, at(다시 나타나는 때) }]
//                                              events: 진행 중인 돌발 사건 [Event]
//  err       { msg, fatal?, code? }            오류. fatal 이면 곧 연결이 끊긴다. code: 'auth' 다시 로그인 | 'char' 캐릭터 없음 |
//                                              'dup' 다른 곳에서 접속 | 'kick' 추방·정지 | 'busy' 잠시 후 다시 접속해 볼 것
//                                              (err 없이 끊기거나 서버가 1012 로 닫으면 클라이언트가 알아서 다시 접속한다)
//  enter     { e: [Entity, ...] }              시야에 들어온 엔티티들
//  leave     { ids: [id, ...] }
//  snap      { s: [[id, x, z, r, m], ...] }    움직인 엔티티 위치(10Hz). m: 1 이동 / 0 정지. 자기 자신은 포함하지 않음
//  cast      { id, k, x, z, r, d?, v? }        다른 플레이어의 동작 시전(연출용). k 가 'dodge' 면 회피(r: 구르는 방향). v: 고른 비결
//  matk      { id, a, x, z, r, tx?, tz?, w?, h? }  몬스터가 공격 a 번 예고 시작 (windup 뒤 판정). atTarget 이면 tx,tz 가 목표 지점. w: 정해진 것과 다른 예고 시간, h: 실린 빛
//  proj      { id, x, z, r, speed, range, rad, n?, spread? }   몬스터가 탄 발사(연출용. 플레이어 탄은 cast 로 연출)
//  haz       { id, x, z, rad, dur, sk?, cut? }  우두머리가 바닥에 남긴 위험 지대. dur 초 뒤에 터진다. sk 모습(palm, rock, thorn 저주의 가시), cut 최대 체력에 견준 피해
//  mare      { s, id, k, … }                   악몽의 우두머리가 쓰는 새 공격(shared/mare.js). go 시작(x, z 한가운데, at 시작 시각, a 방향·틈, pts 자리, who 겨눈 이), drop 불씨가 떨어진 자리,
//                                               back 불씨를 되돌려 줌, pool 고인 자리 하나, gone 꺼진 가짜 자리, eat 구슬을 삼킴, stop 그침, bloom 검은 꽃이 핌, rise 들판의 악몽이 나타남
//  gg        { s, … }                          끝없는 고개(shared/gogae.js). in 들어감 / toll 범이 값을 달라 함(고를 사람 who, 저주 opts, 끝 until) / paid 치른 값 /
//                                              go 다음 고개로(곧 어두워진다) / pass 고개의 시작(자리 v, 우두머리 boss) / left 남은 요괴와 물결 / hurt 처음 맞음 / clear 넘음(얻은 떡 cakes) /
//                                              time 시간이 다 됨 / end 결과 / rec 내 기록 / board 순위(solo·party) / req·wait 파티에 묻기.  가호 고르기는 trial 의 pick·picked 를 함께 쓴다
//  gwi       { s, … }                          귀문(shared/gwimun.js). in 들어감(k 단, v 자리, kinds 요괴, lord 문지기, cu 저주, at 시작) / soul 모은 넋 v 와 닫히는 때 end / wake 문지기가 깨어남 / lord 나타남 /
//                                              flame 넋불(no, k 종류) / gone 사라짐(by 집은 이) / fall 쓰러짐(at 일어날 때, 줄어든 end) / won·lost 결과 / lead 이제 내가 다음을 고름 / end 나감 / rec 내 기록 / board 순위 / req·wait 파티에 묻기 / carved 새겼음
//  tg        { s, … }                          산군의 하루(shared/sangun.js). in 들어감(n 날) / go 시작 / end 끝(tg 내 기록, c 고른 일, end 이레의 끝, fresh 처음 본 끝, first 처음 산 날, pay 받은 것) / set 기록이 바뀜 / out 나감(why)
//                                              보낼 때 { a: 'in', n } 들어가기 · go 화면이 준비됨 · mark(n 번째 자리에 닿음) · end(c 고른 일) · out · skin(k 털빛) · keep(n 마을에 남길 이야기)
//  jine      { s, … }                          천 마디 지네(shared/jine.js). soon·open 알림(at, until) / set 지금 모습 통째로 / rise 솟아오름 / go 공격 시작(k 와 자리 pts, 방향 r, 때 w) / stop 거둠
//                                              cut 마디가 끊김(i, n 끊긴 수, back 다시 붙는 때) / back 다시 붙음 / down 머리가 붙들림(until) / up 다시 일어섬(won, round) / toad 두꺼비가 뛰는 곳
//                                              mist·clear 붉은 안개 / hp 최대 체력이 바뀜 / end 끝(win) / pay 내 몫(got, gold, xp, share, top) / news 누가 이겼다 / here·home 오고 감. 보낼 때 { a: 'go' | 'back' }
//  phase     { id, p, text? }                  우두머리가 p 번째 단계로 넘어감. p 가 0 이면 처음으로 돌아감
//  zone      { id, k:'trap'|'well'|'ward'|'decoy'|'pin'|'twister'|'bloom', o: 놓은 사람, x, z, rad, arm, until, vx?, vz? }   기술이 땅에 남긴 것. vx, vz: 흘러가는 빠르기
//  zoneEnd   { id, b }                         그것이 사라짐. b: 터지며 끝났으면 1
//  art       { id, k:'orbs'|'hawk'|'store'|'link'|'', n, until, g? }   몸에 두른 어검·따라다니는 매·벼르기·사슬로 엮은 적들(g). k 가 '' 면 걷힘
//  cut       { id, by, dur }                   몬스터의 예고 중인 공격을 기절로 끊음
//  mood      { id, dur }                       몬스터가 무리의 울음에 날뜀
//  cold      { id, dur, k?, by? } 몸이 얼어 dur 초 동안 발이 느려짐(COLD_SPEED). 뜨끈한 국을 먹었으면 절반만 언다
//  turn      { id, r }                         서 있는 몬스터·화차가 방향만 돌림
//  ferry     { to: 마을 id }                   배에 올랐음. 곧 그 마을 나루로 옮겨진다
//  steal     { id, n }                         몬스터가 내 엽전 n 냥을 훔쳐 달아남(쓰러뜨리면 돌려받는다)
//  form      { id, f }                         우두머리의 모습이 바뀜(shared/monsters.js 의 look 이 번호마다 다르게 그린다)     eat { id, dur }  불가사리가 쇠를 먹는 중
//  prop      { id, s, u }                      기물의 모습 번호 s, 손댈 수 있나 u
//  carry     { id, k, dur? }                   누군가 짐(k: 'ember'|'pack')을 들었다. k 가 '' 면 내려놓음. 드는 동안 기술을 쓰면 놓친다
//  spirit    { n, until }                      신명(0~5): 간파·되받아치기·맥 끊기·등 뒤 마무리로 쌓이며 경험치·엽전을 더해 준다
//  hit       { s, g, d, c, hp, k?, kb?, stun?, po?, b? } s 가 g 에게 d 피해. c: 치명타 1/0, hp: g 의 남은 체력,
//                                              kb: [x, z] 넉백 후 g 의 위치(몬스터), stun: 초, po: 자세가 무너진 정도 0~100(정예·우두머리)
//                                              k 가 'fx_*' 면 고유 능력·가호가 준 피해. b: 1 등 뒤를 때림 / 2 앞을 막아 덜 아픔, 3 허수아비인 척하던 놈을 먼저 침. l: 1 반대 빛으로 깊이 벰 / 2 같은 빛이라 스며듦
//  broke     { id, dur }                       정예·우두머리의 자세가 무너져 dur 초 동안 꼼짝 못 하고 피해를 더 받음
//  evade     { id }                            플레이어가 맞기 직전에 굴러 간파함
//  fx        { id, f, x, z, rad, r?, to?, g? }  고유 능력·가호·기술 연출. f: 'thunder'|'echo'|'gale'|'thorn'|'phoenix'|'burst'|'foxfire'|'store'|'link'
//  miss      { s, g }                          g 가 무적으로 피함
//  hp        { id, hp, mhp }                   피해 이외의 체력 변화(회복·재생·레벨 업·귀환한 몬스터의 체력 초기화). 자기 자신 것은 me 로 온다
//  die       { id, by }                        사망. 몬스터는 잠시 뒤 leave 됨
//  revive    { id, x, z, hp }                  플레이어 부활
//  st        { id, st }                        엔티티 상태 비트 변경 (아래 ST_*)
//  lvup      { id, lv }                        누군가 레벨 업(연출)
//  me        { hp?, mp?, sta?, rage?, mhp?, mmp?, atk?, def?, crit?, mods?, om?(몸에 밴 능력 배율)·pm?(곁의 동료와 요괴가 보태는 배율): 전투력 셈에 쓴다, xp?, lv?, gold? }   내 수치 일부 갱신
//                                              mods: 장비 옵션·수련·칭호·가호가 더해 준 능력 { [MOD_KEYS]: 비율 }
//  inv       { inv: [Slot|null] }              인벤토리 전체. 길이가 곧 가방의 칸 수(constants.js 의 bagSize)
//  eq        { eq: { weapon, head, body, feet, acc } }
//  dress     { dress }                         내 옷장(CharState.dress 와 같은 모양)
//  inn       주막 일. i 주막 번호, n 자리 번호
//            { s:'sit', id, i, n, d: 상이 차려져 있나 }   { s:'up', id }   { s:'dish', i, tb: 상, by: 낸 사람 }   { s:'talk', text, go?: { x, z, label } } 들은 소문과 가 볼 곳
//  horses    { hs }                            내 말들(CharState.hs 와 같은 모양)
//  mates     { ms }                            내 동료들(CharState.ms 와 같은 모양)
//  mateNew   { m }   mateUp { m, r }           동료가 생겼다 / 정이 r 단계가 되었다    mateGift { m, v, like, txt } 음식을 나눠 먹었다
//  home      Home: 살림 전체(home.js newHome). welcome 에도 char.home 으로 실린다
//            { s:'in'|'set', id, n: 주인, lv, h: Home, ms:[[동료, 정의 단계]], hs:[[말 겉모습, 이름]], ev? } 들어온 집 / 바뀐 집(ev: 무슨 일로)
//            { s:'who', who:[이름] } 안에 있는 사람   { s:'out' } 나왔다   { s:'my', h: Home } 밖에 있을 때 바뀐 내 집   { s:'new' } 집이 생겼다
//            { s:'made', k, n } 가구를 지었다   { s:'job', m, k, h, items, gold, early, gift } 동료가 가져온 것   { s:'book', list:[{ n, w, help, at }] } 방명록
//  mateSay   { id, m, txt }                    동료 m(엔티티 id)이 하는 말    mateHeal { id, to } 여울의 약손
//  pet       { s:'set', pets } 내 요괴들(CharState.pets 와 같은 모양)   { s:'open', id, m, v, mind, pats:[무늬 셋], sec, known, ease } 앞에 앉았다   { s:'give', item, like, v, mind }
//            { s:'sheet', i, pat, sec, mind } 이번에 그릴 부적   { s:'miss', k? } 다른 무늬   { s:'tag', k, g, sc, v, mind } 붙었다   { s:'late', mind } 늦었다   { s:'ok', id, m, v, fresh, hue }   { s:'no', mind }   { s:'shut' }
//            { s:'up', m, lv } 자랐다   { s:'fed', m, like, v }   { s:'coin', id, n } 금전을 물어 왔다   { s:'rare'|'tired', id, m, v, x, z } 빛깔이 다른 요괴가 보인다 / 지쳐 주저앉았다
//  petAct    { id, k, x, z, r, g?, dur? }       길들인 요괴의 몸짓. k: 'b' 툭 치기 | PET_ARTS 의 재주
//  petFx     { id?, g, s:'on'|'tag'|'off'|'ok'|'tired', k?, r?, v?, dur? }  누가(id) 요괴 g 를 달래는 모습
//  eosa      암행어사(eosa.js). 보내기 { a:'start', k } 이번 주 사건 맡기   { a:'ask', q } 묻기·비추기(q: 'a0'~ 그날 밤, 's0'~ 본 것, 'h0'~ 손과 냄새, 't0'~ 흔적, 대문자는 캐묻기)
//            { a:'name', i, key } 지목과 증거   { a:'raid' } 출두   { a:'judge', w:'a'|'b' } 판결   { a:'drop' }
//  eosa      { s:'set', eosa, ev?:'start'|'got'|'named'|'won'|'paid', key?, warn?, bolt? } 내 기록과 맡은 사건(범인은 지목한 뒤에만 c 로 온다). 'paid' 에는 { t8, g, w, xp, gold, items, prize }
//  eosaRun   출두한 밤의 싸움. { s:'in', at, n }   { s:'go', until, n, m 두령 }   { s:'left', n }   { s:'won', sec }   { s:'time'|'down' }   { s:'end', why }
//  duo       합동기(duo.js). { s:'open', k, by, g, beat, sec } 이을 틈이 열렸다   { s:'fire', k, id, by, x, z, r, g?, p } 터졌다(둘레 모두에게)   { s:'did', k, n, fresh, p, cd } 내가 터뜨렸다
//  mateSal   { id, to, dur }                    아리가 to 에게 살을 날린다. dur 초 동안 더 아프게 맞는다
//  ride      { id, h, why?, no?, up? }         누가 말을 탔다. h: '털빛.마구'(''이면 내렸다). why: 'fall' 떨어짐 | 'act' 손을 쓰느라. no: 탈 수 없다(본인에게만), up: 탄 채로 모습만 바뀜
//  dash      { id, until, at? }                질주가 끝나는 때. at: 다시 쓸 수 있는 때(본인에게만)      hup { id } 말이 자랐다
//  bolt      { a, b, w } | { a, b, z: 1, x, y } 해파리 a 가 b 에게 별벼락을 잇는다(w 초 뒤) / 떨어졌다
//  pop       { id }                            쪼그라든 어둑이가 터졌다
//  dark      { dur }                           먹물에 눈이 가려졌다(나에게만 온다)
//  hact      { id, a, by? }                    들말의 몸짓. a: 'look' 쳐다봄 | 'bolt' 달아남 | 'hold' 붙잡힘(by) | 'calm' 얌전해짐 | 'rear' 앞발을 듦
//  tame      { s:'start', id, c, g, zone, o, at, end, carrot }   길들이기 시작. 표시의 자리는 tameAt(shared/horses.js), 풀빛 칸은 o±zone
//            { s:'pull', ok, win, miss, o, at } | { s:'done', h: 새 말 } | { s:'fail', why }
//  face      { face }                          내 생김새 부호(face.js)가 바뀌었다
//  look      { id, lk?, ti?, gn? }             다른 플레이어의 겉모습(looks.js 의 lookString)·칭호(업적 id)·문파 이름('' 없음) 변경
//  loot      { items: [{ id, n, r?, u? }], gold, xp, chest? }   획득 알림. u: 전설 고유 능력, chest: 궤짝에서 나옴
//  q         { q: { active: { [questId]: [목표별 진행 수] }, done: [questId] } }
//  life      { life: { gather:{lv,xp}, fish:{lv,xp}, cook:{lv,xp}, craft:{lv,xp}, trade:{lv,xp}, bug·clay·brew:{lv,xp}, book: { 물고기: [마릿수, 가장 큰 크기 cm] },
//                      bugs: { 풀벌레: [마릿수, 크기] }, jars: [{ k, at, h, s: 저은 때 비트 } | null], own: 가진 독, ord: { d: 날, o: { 마을: [[물건, 수, 들어줌]] }, pt: 단골 점수, g: 받은 선물, tr: 진상 횟수, sent } } }
//  lifeUp    { k: 기술, lv, r: 등급이 올랐나, p: 새 특기 번호 | -1 }
//  buffs     { b: [{ id, name, until, atk?, def?, mhp?, regen?, crit? }] }   until: 서버 시각(ms)
//  cd        { k, until }                      스킬/물약 재사용 가능 시각 통지(서버 기준 보정용). k: 스킬 id 또는 'potion'
//  castNo    { k, why? }                       시전 거부. why: 'cd'|'mp'|'rage'(기세)|'sta'(회피 기력)|'lv'|'stun'|'busy'|'none'|'two'(쥔 무기가 다르다)
//  pos       { x, z, r? }                      강제 위치 보정/순간이동
//  gather    { s:'start', id, dur, beats: [박자를 두드릴 때 ms] } | { s:'done', id } | { s:'cancel', why? }
//  node      { id, up }                        채집지 고갈(0)/재생(1)
//  fish      { s:'cast', spot } | { s:'bite', win } | { s:'hook', seed, pow, lv, rod, sz }(줄다리기 시작)
//            | { s:'catch', item, n, cm, rank, big, first, rec } | { s:'fail', why, k? }
//  bug       { s:'net', id, k, wins: [[휘둘러도 되는 때 ms]] } | { s:'miss', why } | { s:'catch', k, n, cm, rank, first, rec }
//  clay      { s:'wheel', k, easy } | { s:'shape', a: 모양 점수 } | { s:'kiln', wide } | { s:'done', q: 0~3, a, b: 불 점수, item, n, xp } | { s:'end', why? }
//  brew      { s:'set'|'stir'|'take', i, k, n?, q? }     order { s:'give', town, i, gold, pt, all, up } | { s:'tribute', items, gold }
//  hag       { mood: 0~4, up: 덤 비율, end, n, tea, bust, done?, i? }     흥정하는 상대의 낯빛과 지금 값
//  market    { town, goods: [{ id, buy(여기서 사는 값 | null), sell(여기서 파는 값), stock(재고 | null), sold(최근 이 마을에 팔린 수: 하나 팔 때마다 값이 조금씩 내려간다) }] }
//  craftOk   { recipe, n, item }               제작 성공 알림
//  enh       { s:'go', beat } | { no:1 } | { ok, e, was, fell, ate, q, p, where, slot, id }   망치를 들었다 | 못 한다 | 강화 결과 (e: 이제 강화 수, was: 앞서, fell: 물러났는가, ate: 정성이 는 만큼, q: 세 번의 솜씨)
//  fg        { fg:{ s, m, jar, n } }           불똥이의 정성·먹이·불씨 단지
//  fed       { n, up }                         먹이를 준 결과
//  herald    { n, g, id, e }                   누군가 +12 이상을 이루었다(모두에게)
//  passed    { to:[where, slot], e, lost }     강화를 물려받았다     starWoke { it }   별빛 장비가 전설로 깨어났다
//  reroll    { where, slot, i, text }          재련 결과(바뀐 줄의 글)
//  sk        { sk }                            기술 단련 상태(CharState.sk 와 같은 모양)
//  cnt       { k, v }                          업적 셈 하나가 바뀜
//  deed      { s:'done', id } | { s:'got', id } | { s:'title', id }       업적을 이룸 / 보상을 받음 / 칭호를 바꿈
//  event     { s:'start', e: Event } | { s:'prog', id, v, x, z } | { s:'end', id, ok }      돌발 사건. ok: 해결했으면 1
//  trial     산군의 시련:
//            { s:'rec', trial }                          내 기록 갱신
//            { s:'req', n, f, sec }                      파티장 n 이 함께 가자고 물음        { s:'wait', sec, n } 파티장: n 명의 답을 기다림
//            { s:'in', f, start, m:[이름], boons }       제단에 들어섬(끊겼다 돌아왔을 때도 온다)
//            { s:'pick', ch:[가호 id], left, until }     가호를 고를 차례(left: 남은 횟수)    { s:'picked', wait } 다 골랐음(wait: 고르는 중인 사람 수)
//            { s:'boons', boons:{ [id]: 겹친 수 } }
//            { s:'floor', f, lv, boss?, at }             곧 시작할 층(at: 시작 시각)          { s:'left', n, w, ws, until } 남은 요괴, 물결 w/ws
//            { s:'clear', f }   { s:'down', left }       층 돌파 / 내가 쓰러짐(left: 서 있는 동료 수)   { s:'time' } 시간 끝
//            { s:'end', why:'quit'|'dead'|'time'|'top', f, rec, sum:{ xp, gold, items:{}, gear?:[] }, rank }
//  dun       던전(shared/dungeons.js):
//            { s:'rec', dun }  { s:'req', n, d, hard, sec }  { s:'wait', sec, n }           기록 / 파티장의 물음 / 답을 기다림
//            { s:'in', d, hard, lv, open, room, lives, at, end, m:[이름] }                  들어섬(끊겼다 돌아왔을 때도 온다). end: 닫히는 때
//            { s:'goal', txt, n?, of?, until?, sub? }  { s:'line', txt }                    방에서 할 일 / 한 줄 알림
//            { s:'open', open, room, txt }  { s:'down', lives }  { s:'lives', lives }       다음 길이 열림 / 쓰러짐 / 남은 넋
//            { s:'read', txt }  { s:'bell', x, z, big? }  { s:'tide', x, z, rad, dur }      비석의 글 / 종소리 / 밀물(dur 초 뒤 잠긴다)
//            { s:'haz', ps:[[x, z]], rad, dur, k }  { s:'mark', x, z, dur }                 바닥 장치 / 불가사리가 노리는 말뚝
//            { s:'gust', x, z, rad, a, dur, ps:[[x, z, rad]] }  { s:'volley', x, z, a, range }   방향 a 로 부는 돌풍(dur 초 뒤, ps 뒤에 숨는다) / 화차가 쏜 신기전
//            { s:'sk', k, ... }                                                              하늘 마루(shared/skyfight.js). h: 빛 1 해 2 달
//              intro { dur }  coat { h, sp } 두른 빛(sp: 앞뒤가 다르다)  turn { h, in } 곧 바뀐다  light { id, v, no? } 누가 든 빛  soak { id, h } 스며들었다
//              gauge { n }  flood { id } 빛이 넘쳤다  wave { x, z, h, at }  sector { x, z, a, n, at:[때] }  eclipse { h, at }
//              flee { x, z, in }  up { id, x, z, r, seq:[빛], at } 줄을 탄다  step { id, i, ok, n }  top { id }  snap { id, x, z } 썩은 줄  down { id, x, z, w }
//              cut { id, x, z, in }  back { x, z } 놓쳤다  end { dur, x, z }  sync { st, id, h, sp, n, l:[[id, 빛]] }
//            { s:'nt', k, ... }                                                              밤의 뱃속(shared/nightfight.js)
//              show { seq:[번호], ids:[별돌 id], at, gap } 차례 보이기  hint { id } 다음 돌  step { id, n?, ok }  joined { ids, end? } 별자리가 이어짐
//              drift { x, z, sd, at, end } 떠도는 별빛(shared 의 driftAt 으로 자리를 센다. end: 0 이면 끝)
//              intro { id, dur }  size { n: 0~5, up }  gaze { at } 곧 눈을 뜬다  stare { hit:[id] } 마주 본 이들
//              black { at, pools } 불이 꺼진다  blackout  sink { id } 가라앉음  split { at, ids } 그림자로 나뉨  fake { x, z } 가짜였다  merge { ok }
//              stars 품은 별이 새어 나온다  end { x, z, dur }
//            { s:'boss', id, m }  { s:'won', sec }                                          우두머리 등장 / 해냄
//            { s:'end', ok, d, hard, sec, rec, first, room, sum }                           나옴. rec: 새 기록, first: 오늘 처음
//  act       { s:'go', id: 임무, i: 몇 번째 목표 } 놀이를 펼친다(shared/acts.js) | { s:'off' } 놀이가 끊겼다(자리를 벗어남, 너무 빨리 끝냄)
//  sc        임무의 현장(server/game/errand.js). id: 임무 id
//            { s:'on', k: 목표 종류, x, z, txt, sub?, v?: 진행 0~100, hp?: 0~100, foe?, until?, eye?: 뒤밟는 이의 눈치 0|1|2, carry? }   HUD 카드. 바뀔 때마다 온다
//            { s:'line', txt, bad? }  { s:'ask', q, a:[답], w? 묻는 이 }  { s:'end', ok }                한 줄 / 수수께끼 / 끝
//  chat      { id, n, text, ch, to?, gm? }     채팅. gm: 운영자
//  notice    { text }                          운영자 공지
//  boss      { s:'up', m } | { s:'down', m, by:[이름], at }      우두머리 등장/처치
//  blocks    { list: [이름] }                  내 차단 목록
//  party     { s:'req', id, n, lv, c } | { s:'none' } | { s:'set', lead(cid), m:[{ cid, id, n, c, lv, hp, mhp, x, z, on }] }
//  pst       { m: [[cid, hp, mhp, lv, x, z, id], ...] }          접속 중인 파티원 상태(1초마다, 바뀌었을 때)
//  friends   { s:'set', list:[Friend], reqs:[Who], sent:[Who] }         친구, 받은 신청, 보낸 신청
//            { s:'on', ...Friend, quiet? } | { s:'off', cid }           친구가 들어옴(quiet: 잠깐 끊겼다 돌아옴) / 나감
//            { s:'req', ...Who }                                        방금 온 친구 신청
//              Who: { cid, n, c, lv }     Friend: { ...Who, on: 1, at: 있는 곳 } | { ...Who, on: 0, seen: 마지막 접속 }
//  guild     { s:'set', g: { id, n, note, lv, xp, wk, me: 내 등급, m:[{ ...Who, g: 등급, on, seen, by: 이번 주에 보탠 몫(%) }], asks:[Who](장로부터) } }
//            { s:'none', inv:[{ id, n, lv }], ask:[{ id, n, lv }] }     문파가 없음. 받은 초대와 내가 한 신청
//            { s:'wk', lv, xp, wk }                                     주간 의뢰 진척. wk: { k: 주, s: 문파원 수, p:[진행 3], c:[끝냄 3] } (shared/guild.js 의 guildQuests(k, s))
//            { s:'on', cid, on, lv, seen? } | { s:'inv', id, gn, n, lv } | { s:'found', q, list:[{ id, name, note, level, n }] }
//  mail      { list:[{ id, kind:'sold'|'buy'|'back'|…, title, gold, items:[Slot], at }], more? }      우편함
//  mk        장터(무역 시세 market 과 다르다). Sale: { id, it: Slot, price: 한 개 값, until, by?: 판 사람, my? }
//            { s:'list', cat, q, sort, page, more, list:[Sale] } | { s:'mine', list:[Sale] } | { s:'low', item, r, price: 0 이면 없음 }
//            { s:'bought', id, n } | { s:'miss', id, left }             샀음 / 못 샀음(left: 남은 수, 0 이면 없어짐). 까닭은 sys 로
//  awk       { s:'in', at } | { s:'go', until, m: 그림자의 엔티티 id } | { s:'seize' } 무기를 빼앗음 | { s:'won', sec } | { s:'time' } | { s:'down' }
//            { s:'end', why:'win'|'dead'|'time'|'quit', sec, rec?, awk } | { s:'on', awk }     그림자 겨루기와 각성. awk: { on: 각성했나, best: 가장 빠른 초 }
//  chuk      { s:'ok', n } 내가 닿았다(닳은 켤레)  { s:'no' } 거절(까닭은 sys)  { s:'out'|'in', id, x, z } 곁의 누가 땅을 접고 떠났다/나타났다
//  daily     { daily, att }                    일일 의뢰·출석 갱신(CharState 의 같은 이름 칸과 같은 모양)
//  sys       { text, kind? }                   시스템 알림. kind: 'info'|'good'|'warn'
//  bimu      비무 대회. { s:'rec', b } 내 기록 | { s:'info', b, rank, list, top, last } 순위 | { s:'q', sec, some } 찾는 중 | { s:'qx' } 그만둠
//              | { s:'in', i, at, me, w, l, foe:{ id, n, c, lk, r, k 0 사람 1 본뜬 상대 2 고수, title, hi, h 버릇 } } 소개 | { s:'round', no, at, sc, ids } | { s:'go', until }
//              | { s:'h', v, hot } 두 사람의 흥 | { s:'cry', k, id } 추임새 | { s:'up', win, why, sc, over, line } 판이 끝남 | { s:'end', why, res, b } 비무가 끝남
//  rel       { rel: 내 보물 기록(shared/relics.js), got?: { k: 보물, n: 얻은 조각, drop: 통째로 얻었나, full: 방금 다 모았나 } | { k, made: Slot } | { k, grew: 새 단계, it } }
//  tidy      { tidy: 내 설정, done?: { n, gold, items } }          loot 의 tidy: { n, gold } 는 줍자마자 치운 장비
//  rx        { k: 'heuk'|'tig'|'eod'|'sam', n }  보물의 능력이 모인 정도(흑호: 깨어났나, 첫 범: 모인 숨 0~7, 어둑시니: 자란 그림자 0~12, 삼족오: 발자국 0~3). 나에게만 온다
//  duel      { s:'req', id, n } | { s:'start', a, b, at } | { s:'end', win, lose, why } | { s:'decline', id }
//                                              at: 결투 시작 서버 시각(카운트다운 끝). 결투 중에는 서로에게 hit 이 들어간다
//  time      { now, day }                      day: 0..1 (0 = 자정, 0.5 = 정오)
//  sky       { f: { id, v, at } }              하늘이 바뀜(weather.js frontAt). welcome 에도 sky 로 실린다. 땅마다 비·눈·안개 가운데 무엇인지는 weatherAt 이 정한다
//  pong      { c, now }
//
// ---------------- 자료형 ----------------
//  Entity(플레이어): { id, k:'p', n: 이름, c: 직업 id, lv, x, z, r, hp, mhp, st, lk: 겉모습(looks.js), ti?: 칭호(업적 id), gn?: 문파 이름, rd?: 탄 말 '털빛.마구', w?: 1 둘째 무기를 쥠 }
//  Entity(몬스터):   { id, k:'m', m: 몬스터 id, x, z, r, hp, mhp, st, lv?: 종류와 다른 레벨, el?: 정예 종류, po?: 자세 0~100, ph?: 단계, fm?: 모습 번호, nm?: 임무의 이름표, sm?: 1 작은 놈(동장군이 부른 졸개처럼) }
//  Entity(우리 편):  { id, k:'e', n, x, z, r, hp, mhp, st, lk·c 또는 nl: 사람 겉모습 | m: 기물 종류, own?: 분신의 주인, gh?: 맞지 않는 넋 }
//    동료면 mt: 동료 id, own: 주인의 엔티티 id, rd?: 탄 말이 붙는다
//  Entity(기물):     { id, k:'o', m: 종류, x, z, r, s: 모습 번호, u: 손댈 수 있나, n?: 이름, d?: 손대는 데 걸리는 초 }
//  Entity(들말):     { id, k:'h', c: 털빛, x, z, r, mv, w: 달아나는 중, by?: 붙잡은 사람 }
//  Entity(채집지):   { id, k:'n', m: 채집지 종류, x, z, up: 1|0 }
//  Event: { id, k:'raid'|'gold'|'seal', x, z, lv, until, v: 진행 0~100 }
//  Slot: { id, n } (쌓이는 아이템) | { id, r, e, f?, o?: [[옵션 id, 값(%)]], u?: 고유 능력 id, q?: 재련 횟수 } (장비)
//  CharState: { id, name, classId, lv, xp, gold, x, z, r, hp, mp, sta, mhp, mmp, atk, def, crit,
//               inv, eq, q, life, buffs, cds: { [k]: until }, dead: bool, rage, mods,
//               sk: { r: { [스킬]: 단 }, t: { [스킬]: 비결 1|2 }, p: { [수련]: 단 } }, deeds: { cnt: { [셈]: 수 }, got: [받은 업적], title },
//               dress: { sel: { [부위]: 고른 모습 }, own: [옷장에 있는 물건 id], dye: 물들인 빛깔 }, face: 생김새 부호(face.js),
//               sg: 볼거리 { s: 찾은 것, day, d: 오늘 한 놀이, b: 가장 잘한 값, n } (shared/sights.js. 서로 주고받는 말은 server/game/sights.js 머리글),
//               hs: { list: [{ id, c: 털빛, n: 이름, lv, xp, full: 배부름 }], on: 부를 말의 id } (shared/horses.js),
//               home: 우리 집(shared/home.js newHome),
//               ms: { own: { [동료]: { xp: 정, day, n: 그날 음식을 나눈 횟수 } }, on: [길동무, 던전 동무] } (shared/mates.js),
//               pets: { on: 데리고 다니는 요괴, own: { [요괴]: { xp, n, v: 가진 빛깔 비트, w: 입힌 빛깔, z: 몸집, day, g, nm } }, like, got } (shared/pets.js), duo: { [합동기]: 횟수 } (shared/duo.js),
//               dun: { day, got: { [던전]: 1 }, n: { [던전|던전+]: 깬 횟수 }, best: { [던전|던전+]: 초 } },
//               trial: { best: 최고 층, wk: 주(월요일), wf: 이번 주 층, last: 아직 보상을 받지 않은 지난주 층 },
//               daily: { day, lv, p:[진행 3], c:[받음 3], b:덤 받음 }, att: { n: 누적 출석, can: 오늘 받을 수 있나 }, gm? }

export const ST_DEAD = 1;      // 사망
export const ST_STEALTH = 2;   // 은신
export const ST_STUN = 4;      // 기절/빙결
export const ST_DUEL = 8;      // 결투 중
export const ST_GATHER = 16;   // 채집 중
export const ST_FISH = 32;     // 낚시 중
export const ST_COMBAT = 64;   // 몬스터: 전투(추격) 중
export const ST_SHAM = 256;    // 몬스터: 허수아비인 척 꼼짝 않는다
export const ST_SHADE = 512;    // 그림자를 도깨비에게 맡겼다(nightmarket.js)
export const ST_LUMP = 1024;    // 뺨에 혹이 붙었다
export const ST_BROKEN = 128;  // 자세가 무너져 쓰러짐(받는 피해가 는다)

export const WS_PATH = '/ws';
export const CHAT_MAX = 80;
export const REPORT_KINDS = [{ id: 'abuse', name: '욕설·비방' }, { id: 'spam', name: '도배·광고' }, { id: 'cheat', name: '부정 이용' }, { id: 'name', name: '부적절한 이름' }, { id: 'etc', name: '그 밖' }];

export const NAME_RE = /^[가-힣a-zA-Z0-9]{2,10}$/;
export const USER_RE = /^[a-zA-Z0-9_]{4,16}$/;
