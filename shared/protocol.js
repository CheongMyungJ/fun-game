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
//  cast      { k, x, z, r, d? }                동작 시전. k: 'b0'..(기본 콤보 단계) 또는 스킬 id. d: aim 'ground' 의 전방 거리
//  dodge     { x, z, r }                       회피(기력 소모, 무적). r: 구르는 방향
//  gather    { id }                            채집지 엔티티 id 채집 시작      gatherCancel {}
//  fish      {}                                낚시 시작(물가에서)             fishReel {} 입질 때 당기기   fishCancel {}
//  use       { slot }                          인벤토리 칸의 소모품 사용
//  equip     { slot }                          인벤토리 칸의 장비 착용(기존 장비와 교체)
//  unequip   { eslot }                         장비 해제 ('weapon'|'head'|'body'|'feet'|'acc')
//  drop      { slot, n? }                      아이템 버리기(삭제)
//  move      { from, to }                      인벤토리 칸 이동/교환
//  buy       { npc, item, n }                  상점 구매 (NPC 근처)
//  sell      { npc, slot, n }                  아무 상인에게 판매
//  tradeInfo { npc }                           무역 시세 요청 → market
//  tradeBuy  { npc, item, n }                  무역품 구매    tradeSell { npc, slot, n } 무역품 판매
//  craft     { npc, recipe, n }                제작/요리 (cook → 주모, forge → 대장장이)
//  enhance   { npc, where:'inv'|'eq', slot }   강화 (대장장이). slot: 인벤토리 칸 번호 또는 장비 슬롯 이름
//  qAccept   { id }      qTurnIn { id }      qAbandon { id }
//  chat      { text, ch?, to? }                채팅. ch: 'all'(기본)|'near'|'party'|'w'(귓속말, to: 받는 사람 이름). 최대 80자
//  block     { id | n }   unblock { n }        차단/해제(계정 단위). 결과는 blocks
//  report    { id | n, kind, memo? }           신고. kind: REPORT_KINDS 의 id
//  partyReq  { id | n }                        파티 초대(파티가 없으면 새로 만든다)
//  partyAns  { id, ok }                        id(초대한 사람)의 초대에 응답
//  partyLeave {}   partyKick { cid }   partyLead { cid }      cid: 캐릭터 id
//  dailyClaim { i: 0|1|2|'bonus' }             일일 의뢰 보상 받기    attClaim {}   출석 보상 받기
//  duelReq   { id }                            대상 플레이어에게 결투 신청
//  duelAns   { id, ok }                        id(신청자)의 결투 신청에 응답
//  duelQuit  {}                                결투 포기
//  respawn   {}                                사망 후 가까운 마을에서 부활
//  ping      { c }                             → pong { c, now }
//
// ---------------- 서버 → 클라이언트 ----------------
//  welcome   { id, now, day, char, bosses }    char: 내 전체 상태(아래 CharState). bosses: [{ m, up, at(다시 나타나는 때) }]
//  err       { msg, fatal?, code? }            오류. fatal 이면 곧 연결이 끊긴다. code: 'auth' 다시 로그인 | 'char' 캐릭터 없음 |
//                                              'dup' 다른 곳에서 접속 | 'kick' 추방·정지 | 'busy' 잠시 후 다시 접속해 볼 것
//                                              (err 없이 끊기거나 서버가 1012 로 닫으면 클라이언트가 알아서 다시 접속한다)
//  enter     { e: [Entity, ...] }              시야에 들어온 엔티티들
//  leave     { ids: [id, ...] }
//  snap      { s: [[id, x, z, r, m], ...] }    움직인 엔티티 위치(10Hz). m: 1 이동 / 0 정지. 자기 자신은 포함하지 않음
//  cast      { id, k, x, z, r, d? }            다른 플레이어의 동작 시전(연출용). k 가 'dodge' 면 회피(r: 구르는 방향)
//  matk      { id, a, x, z, r, tx?, tz? }      몬스터가 공격 a 번 예고 시작 (windup 뒤 판정). atTarget 이면 tx,tz 가 목표 지점
//  proj      { id, x, z, r, speed, range, rad, n?, spread? }   몬스터가 탄 발사(연출용. 플레이어 탄은 cast 로 연출)
//  hit       { s, g, d, c, hp, k?, kb?, stun? } s 가 g 에게 d 피해. c: 치명타 1/0, hp: g 의 남은 체력,
//                                              kb: [x, z] 넉백 후 g 의 위치(몬스터), stun: 초
//  miss      { s, g }                          g 가 무적으로 피함
//  hp        { id, hp, mhp }                   피해 이외의 체력 변화(회복·재생·레벨 업·귀환한 몬스터의 체력 초기화). 자기 자신 것은 me 로 온다
//  die       { id, by }                        사망. 몬스터는 잠시 뒤 leave 됨
//  revive    { id, x, z, hp }                  플레이어 부활
//  st        { id, st }                        엔티티 상태 비트 변경 (아래 ST_*)
//  lvup      { id, lv }                        누군가 레벨 업(연출)
//  me        { hp?, mp?, sta?, mhp?, mmp?, atk?, def?, crit?, xp?, lv?, gold? }   내 수치 일부 갱신
//  inv       { inv: [Slot|null x INV_SIZE] }   인벤토리 전체
//  eq        { eq: { weapon, head, body, feet, acc } }
//  look      { id, w }                         다른 플레이어의 무기 외형(무기 단계 1~5) 변경
//  loot      { items: [{ id, n, r? }], gold, xp }   획득 알림
//  q         { q: { active: { [questId]: [목표별 진행 수] }, done: [questId] } }
//  life      { life: { gather:{lv,xp}, fish:{lv,xp}, cook:{lv,xp}, craft:{lv,xp}, trade:{lv,xp} } }
//  buffs     { b: [{ id, name, until, atk?, def?, mhp?, regen?, crit? }] }   until: 서버 시각(ms)
//  cd        { k, until }                      스킬/물약 재사용 가능 시각 통지(서버 기준 보정용). k: 스킬 id 또는 'potion'
//  castNo    { k, why? }                       시전 거부(재사용 대기/내공 부족 등)
//  pos       { x, z, r? }                      강제 위치 보정/순간이동
//  gather    { s:'start', id, dur } | { s:'done', id } | { s:'cancel', why? }
//  node      { id, up }                        채집지 고갈(0)/재생(1)
//  fish      { s:'cast', spot } | { s:'bite', win } | { s:'catch', item } | { s:'fail', why }
//  market    { town, goods: [{ id, buy(여기서 사는 값 | null), sell(여기서 파는 값), stock(재고 | null), sold(최근 이 마을에 팔린 수: 하나 팔 때마다 값이 조금씩 내려간다) }] }
//  craftOk   { recipe, n, item }               제작 성공 알림
//  enh       { ok, e, where, slot }            강화 결과 (ok: 성공 여부, e: 결과 강화 수치)
//  chat      { id, n, text, ch, to?, gm? }     채팅. gm: 운영자
//  notice    { text }                          운영자 공지
//  boss      { s:'up', m } | { s:'down', m, by:[이름], at }      우두머리 등장/처치
//  blocks    { list: [이름] }                  내 차단 목록
//  party     { s:'req', id, n, lv, c } | { s:'none' } | { s:'set', lead(cid), m:[{ cid, id, n, c, lv, hp, mhp, x, z, on }] }
//  pst       { m: [[cid, hp, mhp, lv, x, z, id], ...] }          접속 중인 파티원 상태(1초마다, 바뀌었을 때)
//  daily     { daily, att }                    일일 의뢰·출석 갱신(CharState 의 같은 이름 칸과 같은 모양)
//  sys       { text, kind? }                   시스템 알림. kind: 'info'|'good'|'warn'
//  duel      { s:'req', id, n } | { s:'start', a, b, at } | { s:'end', win, lose, why } | { s:'decline', id }
//                                              at: 결투 시작 서버 시각(카운트다운 끝). 결투 중에는 서로에게 hit 이 들어간다
//  time      { now, day }                      day: 0..1 (0 = 자정, 0.5 = 정오)
//  pong      { c, now }
//
// ---------------- 자료형 ----------------
//  Entity(플레이어): { id, k:'p', n: 이름, c: 직업 id, lv, x, z, r, hp, mhp, st, w: 무기 단계(1~5) }
//  Entity(몬스터):   { id, k:'m', m: 몬스터 id, x, z, r, hp, mhp, st }
//  Entity(채집지):   { id, k:'n', m: 채집지 종류, x, z, up: 1|0 }
//  Slot: { id, n } (쌓이는 아이템) | { id, r, e, f? } (장비)
//  CharState: { id, name, classId, lv, xp, gold, x, z, r, hp, mp, sta, mhp, mmp, atk, def, crit,
//               inv, eq, q, life, buffs, cds: { [k]: until }, dead: bool,
//               daily: { day, lv, p:[진행 3], c:[받음 3], b:덤 받음 }, att: { n: 누적 출석, can: 오늘 받을 수 있나 }, gm? }

export const ST_DEAD = 1;      // 사망
export const ST_STEALTH = 2;   // 은신
export const ST_STUN = 4;      // 기절/빙결
export const ST_DUEL = 8;      // 결투 중
export const ST_GATHER = 16;   // 채집 중
export const ST_FISH = 32;     // 낚시 중
export const ST_COMBAT = 64;   // 몬스터: 전투(추격) 중

export const WS_PATH = '/ws';
export const CHAT_MAX = 80;
export const REPORT_KINDS = [{ id: 'abuse', name: '욕설·비방' }, { id: 'spam', name: '도배·광고' }, { id: 'cheat', name: '부정 이용' }, { id: 'name', name: '부적절한 이름' }, { id: 'etc', name: '그 밖' }];

export const NAME_RE = /^[가-힣a-zA-Z0-9]{2,10}$/;
export const USER_RE = /^[a-zA-Z0-9_]{4,16}$/;
