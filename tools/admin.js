// 서버 밖에서 쓰는 관리 도구. 서버와 같은 환경 변수(DATA_DIR 또는 DATABASE_URL)로 실행한다.
//   npm run admin -- 도움
import { loadConfig } from '../server/config.js';
import { openDb } from '../server/db/index.js';
import { hashPassword, newRecoveryCode, passwordProblem } from '../server/accounts.js';
import { REPORT_KINDS } from '../shared/protocol.js';
import crypto from 'node:crypto';

const HELP = `쓰는 법: npm run admin -- 명령 [값…]
  현황                         계정·캐릭터·남은 신고 수
  찾기 캐릭터이름|@아이디        계정 정보와 캐릭터
  관리자 아이디 켬|끔            게임 안 관리자 명령(/도움) 권한
  정지 이름|@아이디 일수 [사유]   0 은 영구. 접속 중이면 다음 접속부터 막힌다(바로 내보내려면 게임 안 /정지)
  해제 이름|@아이디              정지 풀기
  비번 이름|@아이디              임시 비밀번호와 새 복구 코드 발급
  신고 [개수]                   처리하지 않은 신고 보기
  처리 번호                     신고를 처리한 것으로 표시
  백업 파일                     SQLite 백업(서버가 켜져 있어도 됨)`;

const DAY = 86400000;
const when = (t) => (t ? new Date(Number(t)).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }) : '-');
const [cmd, ...a] = process.argv.slice(2);
if (!cmd || cmd === '도움' || cmd === 'help' || cmd === '--help') { console.log(HELP); process.exit(0); }

const c = loadConfig();
const db = await openDb({ dataDir: c.dataDir, databaseUrl: c.databaseUrl, dbPoolMax: 1 });
class Stop extends Error {}
const need = (v, msg) => { if (!v) throw new Stop(msg); return v; };
async function account(who) {
  need(who, '캐릭터 이름이나 @아이디를 적어 주세요.');
  if (who.startsWith('@')) return need(await db.getAccount(who.slice(1)), '없는 아이디입니다.');
  const ch = need(await db.findCharacter(who), '없는 캐릭터입니다.');
  return db.getAccountById(ch.account_id);
}
const log = (action, acc, detail = '') => db.audit('(관리 도구)', action, acc.username, detail);

const COMMANDS = {
  async 현황() { const n = await db.counts(); console.log(`저장소 ${db.kind} · 계정 ${n.accounts} · 캐릭터 ${n.characters} · 남은 신고 ${n.openReports}`); },
  async 찾기(who) {
    const acc = await account(who), chars = await db.listCharacters(acc.id);
    console.log(`@${acc.username}${acc.role === 'admin' ? ' (관리자)' : ''}  가입 ${when(acc.created)}  마지막 접속 ${when(acc.last_login)}`);
    if (Number(acc.banned_until) > Date.now()) console.log(`정지: ${when(acc.banned_until)}까지  ${acc.ban_reason}`);
    if (Number(acc.muted_until) > Date.now()) console.log(`채팅 제한: ${when(acc.muted_until)}까지`);
    for (const ch of chars) console.log(`  - ${ch.name}  Lv.${ch.level} ${ch.classId}`);
  },
  async 관리자(name, on) {
    need(on === '켬' || on === '끔', '관리자 아이디 켬|끔');
    const acc = await account('@' + String(name || '').replace(/^@/, ''));
    await db.setRole(acc.id, on === '켬' ? 'admin' : 'user'); await log('관리자 ' + on, acc);
    console.log(`@${acc.username} 관리자 권한 ${on}. 다시 접속하면 적용됩니다.`);
  },
  async 정지(who, days, ...why) {
    const acc = await account(who), n = Number(days);
    need(days !== undefined && Number.isFinite(n) && n >= 0, '정지 이름 일수(0=영구) [사유]');
    await db.setBan(acc.id, Date.now() + (n || 36500) * DAY, why.join(' ')); await db.deleteSessions(acc.id);
    await log('정지', acc, `${n ? n + '일' : '영구'} ${why.join(' ')}`);
    console.log(`@${acc.username} 정지했습니다.`);
  },
  async 해제(who) { const acc = await account(who); await db.setBan(acc.id, 0, ''); await log('정지 해제', acc); console.log(`@${acc.username} 정지를 풀었습니다.`); },
  async 비번(who) {
    const acc = await account(who);
    let pw; do pw = crypto.randomBytes(9).toString('base64url'); while (passwordProblem(pw, acc.username));
    const rec = newRecoveryCode(), { hash, salt } = await hashPassword(pw);
    await db.setPassword(acc.id, hash, salt, rec.hash); await db.deleteSessions(acc.id); await log('비밀번호 재발급', acc);
    console.log(`@${acc.username}\n임시 비밀번호: ${pw}\n새 복구 코드: ${rec.code}\n본인이 맞는지 확인한 뒤 전하고, 접속해서 비밀번호를 바꾸게 하세요.`);
  },
  async 신고(n) {
    const kind = Object.fromEntries(REPORT_KINDS.map((k) => [k.id, k.name])), list = await db.openReports(Math.min(200, Number(n) || 20));
    if (!list.length) console.log('남은 신고가 없습니다.');
    for (const r of list) console.log(`#${r.id}  ${when(r.created)}  ${r.reporter} → ${r.target}  [${kind[r.kind] || r.kind}] ${r.memo || ''}${r.chat ? '\n    ' + r.chat.split('\n').join('\n    ') : ''}`);
  },
  async 처리(id) { console.log((await db.closeReport(Number(id) || 0)) ? '처리했습니다.' : '없는 신고 번호입니다.'); },
  async 백업(file) {
    need(db.backup, 'Postgres 는 pg_dump 나 호스팅의 백업 기능을 쓰세요.');
    await db.backup(need(file, '저장할 파일 이름을 적어 주세요.')); console.log('백업했습니다: ' + file);
  },
};
let code = 0;
try { await need(COMMANDS[cmd], '없는 명령입니다.\n' + HELP)(...a); } catch (e) { console.error(e instanceof Stop ? e.message : e); code = 1; }
await db.close();
process.exit(code);
