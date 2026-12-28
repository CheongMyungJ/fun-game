// HTTP: 계정·캐릭터·순위 API, 상태 점검, 정적 파일
import crypto from 'node:crypto';
import net from 'node:net';
import { USER_RE, NAME_RE } from '../shared/protocol.js';
import { CLASS_IDS } from '../shared/classes.js';
import { CHAR_SLOTS } from '../shared/constants.js';
import { nameProblem } from './filter.js';
import { newCharacterData, savedLook } from './game/player.js';
import { trialRanking } from './game/trial.js';
import { togetherForget } from './game/together.js';
import { hashPassword, checkPassword, newRecoveryCode, checkRecovery, passwordProblem } from './accounts.js';
import { createStatic } from './static.js';
import { tokenHash } from './db/index.js';

const MAX_BODY = 4096;
const MIN = 60000, HOUR = 3600000;
const TOO_MANY = '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.';

class HttpError extends Error {
  constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; }
}

export function banText(acc, now = Date.now()) {
  if (!(acc.banned_until > now)) return null;
  const forever = acc.banned_until > now + 50 * 365 * 86400000;
  const until = new Date(acc.banned_until + 9 * HOUR).toISOString().slice(0, 16).replace('T', ' ');
  return `이용이 정지된 계정입니다. (${forever ? '영구 정지' : until + ' 까지'}${acc.ban_reason ? ', 사유: ' + acc.ban_reason : ''})`;
}

// 횟수를 셀 때 쓰는 주소. IPv6 는 한 집이 /64 를 통째로 쓰므로 앞 네 마디까지만 본다
export function ipKey(raw) {
  let ip = String(raw || '?').trim().toLowerCase().replace(/%.*$/, '').slice(0, 64);
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(ip);
  if (v4) ip = v4[1];
  if (net.isIP(ip) !== 6) return ip;
  const [head, tail] = ip.split('::');
  const h = head ? head.split(':') : [], t = tail ? tail.split(':') : [];
  if (tail !== undefined) while (h.length + t.length < 8) h.push('0');
  return [...h, ...t].slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}

// 접속 IP. 클라이언트가 지어낼 수 있는 값은 쓰지 않는다
export function makeClientIp(config) {
  const raw = (req) => {
    if (config.clientIpHeader) {
      const v = req.headers[config.clientIpHeader];
      if (typeof v === 'string' && v) return v.trim().slice(0, 64);
    }
    if (config.trustProxy > 0) {
      const hops = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (hops.length) return hops[Math.max(0, hops.length - config.trustProxy)].slice(0, 64);
    }
    return req.socket.remoteAddress || '?';
  };
  return (req) => ipKey(raw(req));
}

const CSP = [
  "default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
  "connect-src 'self' ws: wss:", "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'self'",
].join('; ');

export function createHttpHandler({ db, saves, world, config, limiter, log, clientIp, metrics }) {
  const files = createStatic({ distDir: config.distDir, log, config });
  files.warm();

  function json(res, status, obj) {
    const body = JSON.stringify(obj);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body) });
    res.end(body);
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      let size = 0, over = false;
      const chunks = [];
      req.on('data', (c) => {
        if (over) return;   // 남은 본문은 버린다(응답을 보낸 뒤 연결을 닫는다)
        size += c.length;
        if (size > MAX_BODY) { over = true; chunks.length = 0; reject(new HttpError(413, '요청이 너무 큽니다.')); return; }
        chunks.push(c);
      });
      req.on('end', () => {
        try {
          const v = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
          resolve(v && typeof v === 'object' && !Array.isArray(v) ? v : {});
        } catch { reject(new HttpError(400, '잘못된 요청입니다.')); }
      });
      req.on('error', () => reject(new HttpError(400, '잘못된 요청입니다.')));
    });
  }

  const bearer = (req) => { const h = req.headers.authorization; return typeof h === 'string' && h.startsWith('Bearer ') ? h.slice(7).trim() : null; };
  async function needAccount(req) {
    const token = bearer(req);
    const acc = token ? await db.sessionAccount(token) : null;
    if (!acc) throw new HttpError(401, '로그인이 필요합니다. 다시 로그인해 주세요.');
    const ban = banText(acc);
    if (ban) throw new HttpError(403, ban);
    return acc;
  }
  // 비밀번호를 틀린 횟수 제한: 같은 IP·아이디 조합은 15분에 10번.
  // 여러 IP 로 나눠 맞춰 보는 것은 아이디마다 한 시간에 200번까지. 이미 로그인한 사람(session)은 따로 세어, 남이 일부러 틀려도 막히지 않는다.
  // 해시 계산은 느리므로 '먼저 세고' 맞으면 되돌린다(한꺼번에 보내 한도를 넘기지 못하게)
  async function verifyPassword(ip, acc, username, password, session = false) {
    const pair = `pw|${ip}|${username}`, user = `${session ? 'pws' : 'pwu'}|${username}`, max = session ? 30 : 200;
    if (limiter.full(pair, 10) || limiter.full(user, max)) throw new HttpError(429, '비밀번호를 여러 번 틀렸습니다. 15분 뒤에 다시 시도하거나 복구 코드를 써 주세요.');
    limiter.hit(pair, 10, 15 * MIN);
    limiter.hit(user, max, HOUR);
    const ok = typeof password === 'string' && password.length <= 64 && await checkPassword(acc, password);
    if (ok) { limiter.clear(pair); limiter.undo(user); }
    return ok;
  }

  let rankCache = { at: 0, list: [] };

  const routes = {
    // ------------------------------------------------------ 가입·로그인
    'POST /api/register': async ({ req, ip }) => {
      if (limiter.hit('auth|' + ip, config.authLimit, MIN)) throw new HttpError(429, TOO_MANY);
      const { username, password, agree } = await readBody(req);
      if (typeof username !== 'string' || !USER_RE.test(username)) throw new HttpError(400, '아이디는 영문, 숫자, 밑줄(_) 4~16자로 입력해 주세요.');
      const bad = passwordProblem(password, username);
      if (bad) throw new HttpError(400, bad);
      if (agree !== true) throw new HttpError(400, '이용약관과 개인정보 처리방침에 동의해 주세요.');
      if (limiter.full('register|' + ip, config.registerLimit)) throw new HttpError(429, '계정을 너무 많이 만들었습니다. 나중에 다시 시도해 주세요.');
      if (await db.getAccount(username)) throw new HttpError(409, '이미 사용 중인 아이디입니다.');
      const rec = newRecoveryCode();
      const id = await db.createAccount({ username, ...await hashPassword(password), recovery: rec.hash });
      if (!id) throw new HttpError(409, '이미 사용 중인 아이디입니다.');
      limiter.hit('register|' + ip, config.registerLimit, HOUR);
      return { token: await db.createSession(id), recovery: rec.code };
    },
    'POST /api/login': async ({ req, ip }) => {
      if (limiter.hit('auth|' + ip, config.authLimit, MIN)) throw new HttpError(429, TOO_MANY);
      const { username, password } = await readBody(req);
      if (typeof username !== 'string' || !USER_RE.test(username) || typeof password !== 'string') throw new HttpError(401, '아이디 또는 비밀번호가 올바르지 않습니다.');
      const acc = await db.getAccount(username);
      if (!await verifyPassword(ip, acc, username.toLowerCase(), password)) throw new HttpError(401, '아이디 또는 비밀번호가 올바르지 않습니다.');
      const ban = banText(acc);
      if (ban) throw new HttpError(403, ban);
      await db.touchLogin(acc.id);
      return { token: await db.createSession(acc.id) };
    },
    'POST /api/logout': async ({ req }) => {
      const token = bearer(req);
      if (token) await db.deleteSession(token);
      return {};
    },
    // 복구 코드로 비밀번호 다시 정하기. 쓴 코드는 새 코드로 바뀐다
    'POST /api/recover': async ({ req, ip }) => {
      if (limiter.hit('auth|' + ip, config.authLimit, MIN) || limiter.hit('recover|' + ip, 10, HOUR)) throw new HttpError(429, TOO_MANY);
      const { username, code, password } = await readBody(req);
      const wrong = new HttpError(401, '아이디 또는 복구 코드가 올바르지 않습니다.');
      if (typeof username !== 'string' || !USER_RE.test(username) || typeof code !== 'string' || code.length > 40) throw wrong;
      const acc = await db.getAccount(username);
      if (!checkRecovery(acc, code)) throw wrong;
      const bad = passwordProblem(password, username);
      if (bad) throw new HttpError(400, bad);
      const ban = banText(acc);
      if (ban) throw new HttpError(403, ban);
      const rec = newRecoveryCode(), h = await hashPassword(password);
      await db.setPassword(acc.id, h.hash, h.salt, rec.hash);
      await db.deleteSessions(acc.id);
      world.kickAccount(acc.id, '비밀번호가 바뀌어 연결이 종료되었습니다.');
      return { token: await db.createSession(acc.id), recovery: rec.code };
    },

    // ------------------------------------------------------ 내 계정
    'POST /api/password': async ({ req, ip }) => {
      const acc = await needAccount(req);
      const { current, next } = await readBody(req);
      if (!await verifyPassword(ip, acc, acc.username, current, true)) throw new HttpError(403, '지금 비밀번호가 올바르지 않습니다.');
      const bad = passwordProblem(next, acc.username);
      if (bad) throw new HttpError(400, bad);
      const h = await hashPassword(next);
      await db.setPassword(acc.id, h.hash, h.salt);
      await db.deleteSessions(acc.id);   // 다른 기기는 모두 로그아웃
      const token = await db.createSession(acc.id);
      // 게임 안에 있는 접속이 이 기기의 것이면 두고, 남의 것이면 끊는다
      const on = world.byAccount.get(acc.id);
      if (on && on.sess === tokenHash(bearer(req))) on.sess = tokenHash(token);
      else if (on) world.kick(on, '비밀번호가 바뀌어 연결이 종료되었습니다.');
      return { token };
    },
    'POST /api/recovery': async ({ req, ip }) => {
      const acc = await needAccount(req);
      const { password } = await readBody(req);
      if (!await verifyPassword(ip, acc, acc.username, password, true)) throw new HttpError(403, '비밀번호가 올바르지 않습니다.');
      const rec = newRecoveryCode();
      await db.setRecovery(acc.id, rec.hash);
      return { recovery: rec.code };
    },
    'DELETE /api/account': async ({ req, ip }) => {
      const acc = await needAccount(req);
      const { password } = await readBody(req);
      if (!await verifyPassword(ip, acc, acc.username, password, true)) throw new HttpError(403, '비밀번호가 올바르지 않습니다.');
      world.kickAccount(acc.id, '탈퇴가 완료되었습니다.');
      const chars = await db.listCharacters(acc.id);
      await db.deleteAccount(acc.id);
      for (const c of chars) togetherForget(world, c.id);
      log.info('계정 탈퇴', { accountId: acc.id });
      return {};
    },

    // ------------------------------------------------------ 캐릭터
    'GET /api/characters': async ({ req }) => {
      const acc = await needAccount(req);
      return { characters: (await db.listCharacters(acc.id)).map(({ data, ...c }) => ({ ...c, look: savedLook(data, c.classId) })) };
    },
    'POST /api/characters': async ({ req }) => {
      const acc = await needAccount(req);
      const { name, classId, face, intro } = await readBody(req);
      if (typeof name !== 'string' || !NAME_RE.test(name)) throw new HttpError(400, '이름은 한글, 영문, 숫자 2~10자로 입력해 주세요.');
      const bad = nameProblem(name);
      if (bad) throw new HttpError(400, bad);
      if (typeof classId !== 'string' || !CLASS_IDS.includes(classId)) throw new HttpError(400, '직업을 선택해 주세요.');
      const r = await db.createCharacter(acc.id, name, classId, newCharacterData(classId, face, intro === true), CHAR_SLOTS);
      if (r.error === 'full') throw new HttpError(400, `캐릭터는 ${CHAR_SLOTS}개까지 만들 수 있습니다.`);
      if (r.error) throw new HttpError(409, '이미 사용 중인 이름입니다.');
      return { character: { id: r.id, name, classId, level: 1 } };
    },

    // ------------------------------------------------------ 공개 정보
    'GET /api/ranking': async () => {
      if (Date.now() - rankCache.at > MIN) rankCache = { at: Date.now(), list: (await db.ranking(50)).map(({ name, classId, level }) => ({ name, classId, level })) };
      return { ranking: rankCache.list, at: rankCache.at };
    },
    'GET /api/trial': async () => trialRanking(world),
    'GET /api/status': async () => ({ online: world.people, max: config.maxPlayers }),
    // 성능 재기 결과(사람이 '결과 보내기'를 눌렀을 때만 온다). 기기와 잰 값만 기록에 남긴다
    'POST /api/perf': async ({ req, ip }) => {
      if (limiter.hit('perf|' + ip, 12, HOUR) || limiter.hit('perf', 300, HOUR)) throw new HttpError(429, TOO_MANY);
      const b = await readBody(req), num = (v) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : 0), str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
      const list = (Array.isArray(b.list) ? b.list.slice(0, 6) : []).map((s) => [str(s?.q, 4), ...['k', 'sh', 'fps', 'low', 'hitch', 'cpu', 'gpu', 'calls', 'tris', 'w', 'h'].map((k) => (k === 'k' ? Number(s?.k) || 0 : num(s?.[k])))].join(' '));
      if (!list.length) throw new HttpError(400, '잘못된 요청입니다.');
      log.info('성능', { gpu: str(b.gpu, 100), screen: `${num(b.sw)}x${num(b.sh)}x${num(b.dpr)}`, cores: num(b.cores), mem: num(b.mem), area: str(b.area, 20), sky: str(b.sky, 10), ver: str(b.ver, 20), ua: str(req.headers['user-agent'], 200), list });
      return {};
    },
    // 클라이언트에서 난 오류 수집(내용은 로그로만 남긴다)
    'POST /api/client-error': async ({ req, ip }) => {
      if (limiter.hit('cerr|' + ip, 20, HOUR) || limiter.hit('cerr', 600, HOUR)) return {};
      const b = await readBody(req);
      const cut = (v, n) => (typeof v === 'string' ? v.slice(0, n) : undefined);
      metrics.clientErrors++;
      log.warn('클라이언트 오류', { message: cut(b.message, 300), at: cut(b.stack, 900), where: cut(b.where, 60), ua: cut(req.headers['user-agent'], 200), gpu: cut(b.gpu, 120), ver: cut(b.ver, 20) });
      return {};
    },
  };

  const PATHS = new Set(Object.keys(routes).map((k) => k.split(' ')[1]));

  async function api(req, res, pathname, ip) {
    if (limiter.hit('api|' + ip, 240, MIN)) throw new HttpError(429, TOO_MANY);
    const route = routes[`${req.method} ${pathname}`];
    if (route) return json(res, 200, { ok: true, ...await route({ req, res, ip }) });
    const mm = /^\/api\/characters\/(\d{1,12})$/.exec(pathname);
    if (mm && req.method === 'DELETE') {
      const acc = await needAccount(req);
      const id = Number(mm[1]);
      const row = await db.getCharacter(id);
      if (!row || row.account_id !== acc.id) throw new HttpError(404, '캐릭터를 찾을 수 없습니다.');
      const online = world.byAccount.get(acc.id);
      if (online && online.charId === id) world.kick(online, '캐릭터가 삭제되어 연결이 종료되었습니다.');
      await db.deleteCharacter(id, acc.id);
      togetherForget(world, id);
      return json(res, 200, { ok: true });
    }
    if (mm || PATHS.has(pathname)) throw new HttpError(405, '잘못된 요청입니다.');
    throw new HttpError(404, '없는 주소입니다.');
  }

  // 호스팅이 살아 있는지 물어보는 주소. DB 가 끊겨도 게임은 메모리에서 돌고 저장은 다시 시도하므로 서버 자체는 정상으로 답한다.
  // DB 확인은 30초에 한 번만, 그것도 사람이 있을 때만 한다(누구나 부를 수 있는 주소이고, 서버리스 Postgres 는 쉬어야 요금이 줄어든다)
  const ping = { at: Date.now(), ok: true, job: null };
  async function health(res) {
    if (world.people && !ping.job && Date.now() - ping.at > 30000) {
      let timer;
      ping.job = Promise.race([db.ping(), new Promise((_, r) => { timer = setTimeout(() => r(new Error('timeout')), 3000); })])
        .then(() => { ping.ok = true; }, () => { ping.ok = false; }).finally(() => { clearTimeout(timer); ping.at = Date.now(); ping.job = null; });
    }
    if (ping.job) await ping.job;
    json(res, world.stalled() ? 503 : 200, { ok: !world.stalled(), db: ping.ok && !saves.failures, online: world.people, uptime: Math.round(process.uptime()) });
  }

  function metricsAllowed(req) {
    if (!config.metricsToken) return false;
    const a = crypto.createHash('sha256').update(bearer(req) || '').digest(), b = crypto.createHash('sha256').update(config.metricsToken).digest();
    return crypto.timingSafeEqual(a, b);
  }

  return function handle(req, res) {
    let pathname;
    try { pathname = new URL(req.url, 'http://localhost').pathname; } catch { res.writeHead(400); return res.end(); }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', CSP);
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    if (String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https') res.setHeader('Strict-Transport-Security', 'max-age=15552000');

    let job;
    if (pathname === '/healthz') job = health(res);
    else if (pathname === '/metrics') {
      if (!metricsAllowed(req)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'text/plain; version=0.0.4; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(metrics.render());
    } else if (pathname.startsWith('/api/')) job = api(req, res, pathname, clientIp(req));
    else job = files.serve(req, res, pathname);

    job.catch((e) => {
      if (res.headersSent) return res.destroy();
      if (e instanceof HttpError) {
        if (e.status === 413) { res.setHeader('Connection', 'close'); res.on('finish', () => req.destroy()); }
        return json(res, e.status, { ok: false, error: e.message });
      }
      metrics.errors++;
      log.error('HTTP 처리 오류', { path: pathname, err: e });
      json(res, 500, { ok: false, error: '서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' });
    });
  };
}
