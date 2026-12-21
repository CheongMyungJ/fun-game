// 비밀번호·복구 코드 해시
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const DUMMY_SALT = '0'.repeat(32);

// scrypt 는 한 번에 16MB 를 쓴다. 로그인이 몰려도 메모리가 튀지 않게 동시에 4개까지만 계산한다
let running = 0;
const waiting = [];
async function slot(fn) {
  if (running >= 4) await new Promise((r) => waiting.push(r));
  running++;
  try { return await fn(); } finally { running--; waiting.shift()?.(); }
}
export async function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = await slot(async () => (await scrypt(password, salt, 32)).toString('hex'));
  return { hash, salt };
}
// 계정이 없어도 같은 시간을 써서 아이디가 있는지 알아낼 수 없게 한다
export async function checkPassword(account, password) {
  const { hash } = await hashPassword(password, account ? account.salt : DUMMY_SALT);
  return !!account && crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(account.hash, 'hex'));
}

// 복구 코드: 헷갈리는 글자(0 O 1 I L U)를 뺀 16자(약 78비트). DB 에는 해시만 둔다
const ALPHA = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
export function newRecoveryCode() {
  let s = '';
  for (let i = 0; i < 16; i++) s += ALPHA[crypto.randomInt(ALPHA.length)] + (i % 4 === 3 && i < 15 ? '-' : '');
  return { code: s, hash: recoveryHash(s) };
}
export function recoveryHash(code) {
  return crypto.createHash('sha256').update(String(code).toUpperCase().replace(/[^0-9A-Z]/g, '')).digest('hex');
}
export function checkRecovery(account, code) {
  const h = Buffer.from(recoveryHash(code), 'hex');
  return !!account?.recovery && crypto.timingSafeEqual(h, Buffer.from(account.recovery, 'hex'));
}

const WEAK = new Set(['12345678', '123456789', '1234567890', 'password', 'password1', 'qwerty123', 'qwertyui', 'asdfasdf', 'abcd1234', '1q2w3e4r', '1q2w3e4r5t', 'q1w2e3r4', '00000000', '11111111', '87654321', 'iloveyou', 'tigerhill']);
// 문제가 있으면 이유(한국어), 괜찮으면 null
export function passwordProblem(password, username) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 64) return '비밀번호는 8~64자로 입력해 주세요.';
  const low = password.toLowerCase();
  if (WEAK.has(low) || /^(.)\1+$/.test(password)) return '너무 쉬운 비밀번호입니다. 다른 비밀번호를 써 주세요.';
  if (username && low === String(username).toLowerCase()) return '아이디와 같은 비밀번호는 쓸 수 없습니다.';
  return null;
}
