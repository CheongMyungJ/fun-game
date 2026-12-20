// 통신 규약. 서버와 클라이언트가 이 파일을 기준으로 구현한다.
//
// ============================== HTTP (JSON) ==============================
//  POST /api/register  { username, password }      → { ok, token } | { ok:false, error }
//  POST /api/login     { username, password }      → { ok, token } | { ok:false, error }
//  GET  /api/characters      (Authorization: Bearer <token>)  → { ok, characters:[{ id, name, classId, level }] }
//  POST /api/characters      { name, classId }     → { ok, character:{ id, name, classId, level } } | { ok:false, error }
//  DELETE /api/characters/:id                      → { ok }
//  username: 영문/숫자/_ 4~16자, password: 6~64자, 캐릭터 이름: 한글/영문/숫자 2~10자(중복 불가), 계정당 CHAR_SLOTS 개.
//  error 는 사용자에게 그대로 보여줄 한국어 문장.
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
//  chat      { text }                          일반 채팅(주변 + 전체 채널 겸용). 최대 80자
//  duelReq   { id }                            대상 플레이어에게 결투 신청
//  duelAns   { id, ok }                        id(신청자)의 결투 신청에 응답
//  duelQuit  {}                                결투 포기
//  respawn   {}                                사망 후 가까운 마을에서 부활
//  ping      { c }                             → pong { c, now }
//
// ---------------- 서버 → 클라이언트 ----------------
//  welcome   { id, now, day, char }            char: 내 전체 상태(아래 CharState)
//  err       { msg, fatal? }                   오류. fatal 이면 연결 종료(재로그인 필요)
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
//  market    { town, goods: [{ id, buy(여기서 사는 값 | null), sell(여기서 파는 값), stock(재고 | null) }] }
//  craftOk   { recipe, n, item }               제작 성공 알림
//  enh       { ok, e, where, slot }            강화 결과 (ok: 성공 여부, e: 결과 강화 수치)
//  chat      { id, n, text }                   채팅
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
//               inv, eq, q, life, buffs, cds: { [k]: until }, dead: bool }

export const ST_DEAD = 1;      // 사망
export const ST_STEALTH = 2;   // 은신
export const ST_STUN = 4;      // 기절/빙결
export const ST_DUEL = 8;      // 결투 중
export const ST_GATHER = 16;   // 채집 중
export const ST_FISH = 32;     // 낚시 중
export const ST_COMBAT = 64;   // 몬스터: 전투(추격) 중

export const WS_PATH = '/ws';
export const CHAT_MAX = 80;

export const NAME_RE = /^[가-힣a-zA-Z0-9]{2,10}$/;
export const USER_RE = /^[a-zA-Z0-9_]{4,16}$/;
