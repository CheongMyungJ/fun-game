// HTTP: 계정/캐릭터 API + 빌드된 클라이언트(dist) 정적 제공
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { USER_RE, NAME_RE } from '../shared/protocol.js';
import { CLASS_IDS } from '../shared/classes.js';
import { CHAR_SLOTS } from '../shared/constants.js';
import { newCharacterData } from './game/player.js';

const scrypt = promisify(crypto.scrypt);
const MAX_BODY = 4096;
// IP 당 시간당 가입 허용 수 (테스트 서버는 REGISTER_LIMIT 로 늘릴 수 있다)
const REGISTER_LIMIT = Math.max(1, Number(process.env.REGISTER_LIMIT) || 20);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.wav': 'audio/wav', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8', '.map': 'application/json',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.txt', '.map']);

async function hashPassword(password, salt) {
  return (await scrypt(password, salt, 32)).toString('hex');
}

export function createHttpHandler({ db, world, distDir }) {
  // ---- IP 별 요청 제한
  const buckets = new Map();
  function limited(ip, kind, max, windowMs) {
    const key = kind + '|' + ip, now = Date.now();
    let b = buckets.get(key);
    if (!b || now > b.reset) { b = { n: 0, reset: now + windowMs }; buckets.set(key, b); }
    return ++b.n > max;
  }
  setInterval(() => {
    const now = Date.now();
    for (const [k, b] of buckets) if (now > b.reset) buckets.delete(k);
  }, 60000).unref();

  function clientIp(req) {
    if (process.env.TRUST_PROXY === '1') {
      const xf = req.headers['x-forwarded-for'];
      if (typeof xf === 'string' && xf) return xf.split(',')[0].trim();
    }
    return req.socket.remoteAddress || '?';
  }

  function json(res, status, obj) {
    const body = JSON.stringify(obj);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body) });
    res.end(body);
  }
  const fail = (res, status, error) => json(res, status, { ok: false, error });

  function readBody(req) {
    return new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      let over = false;
      req.on('data', (c) => {
        if (over) return;   // 남은 본문은 버린다(응답을 보낸 뒤 연결을 닫는다)
        size += c.length;
        if (size > MAX_BODY) {
          over = true; chunks.length = 0;
          const e = new Error('too large'); e.tooLarge = true;
          reject(e);
          return;
        }
        chunks.push(c);
      });
      req.on('end', () => {
        try {
          const v = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
          resolve(v && typeof v === 'object' ? v : {});
        } catch { reject(new Error('bad json')); }
      });
      req.on('error', reject);
    });
  }

  function badBody(req, res, e) {
    if (!e || !e.tooLarge) return fail(res, 400, '잘못된 요청입니다.');
    res.setHeader('Connection', 'close');
    res.on('finish', () => req.destroy());
    return fail(res, 413, '요청이 너무 큽니다.');
  }

  function auth(req) {
    const h = req.headers.authorization;
    if (typeof h !== 'string' || !h.startsWith('Bearer ')) return null;
    return db.sessionAccount(h.slice(7).trim());
  }

  // ---- API
  async function api(req, res, pathname) {
    const ip = clientIp(req);
    const m = req.method;

    if (pathname === '/api/register' || pathname === '/api/login') {
      if (m !== 'POST') return fail(res, 405, '잘못된 요청입니다.');
      if (limited(ip, 'auth', 30, 60000)) return fail(res, 429, '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.');
      let body;
      try { body = await readBody(req); } catch (e) { return badBody(req, res, e); }
      const { username, password } = body;
      if (typeof username !== 'string' || !USER_RE.test(username)) return fail(res, 400, '아이디는 영문, 숫자, 밑줄(_) 4~16자로 입력해 주세요.');
      if (typeof password !== 'string' || password.length < 6 || password.length > 64) return fail(res, 400, '비밀번호는 6~64자로 입력해 주세요.');

      if (pathname === '/api/register') {
        if (limited(ip, 'register', REGISTER_LIMIT, 3600000)) return fail(res, 429, '계정을 너무 많이 만들었습니다. 나중에 다시 시도해 주세요.');
        if (db.getAccount(username)) return fail(res, 409, '이미 사용 중인 아이디입니다.');
        const salt = crypto.randomBytes(16).toString('hex');
        const hash = await hashPassword(password, salt);
        let id;
        try { id = db.createAccount(username, hash, salt); } catch { return fail(res, 409, '이미 사용 중인 아이디입니다.'); }
        const token = crypto.randomBytes(24).toString('base64url');
        db.createSession(token, id);
        return json(res, 200, { ok: true, token });
      }

      const acc = db.getAccount(username);
      const hash = await hashPassword(password, acc ? acc.salt : '00000000000000000000000000000000');
      const good = acc && crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(acc.hash, 'hex'));
      if (!good) return fail(res, 401, '아이디 또는 비밀번호가 올바르지 않습니다.');
      const token = crypto.randomBytes(24).toString('base64url');
      db.createSession(token, acc.id);
      return json(res, 200, { ok: true, token });
    }

    if (pathname === '/api/characters' || pathname.startsWith('/api/characters/')) {
      if (limited(ip, 'char', 120, 60000)) return fail(res, 429, '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.');
      const accountId = auth(req);
      if (!accountId) return fail(res, 401, '로그인이 필요합니다. 다시 로그인해 주세요.');

      if (pathname === '/api/characters' && m === 'GET') {
        return json(res, 200, { ok: true, characters: db.listCharacters(accountId) });
      }
      if (pathname === '/api/characters' && m === 'POST') {
        let body;
        try { body = await readBody(req); } catch (e) { return badBody(req, res, e); }
        const { name, classId } = body;
        if (typeof name !== 'string' || !NAME_RE.test(name)) return fail(res, 400, '이름은 한글, 영문, 숫자 2~10자로 입력해 주세요.');
        if (typeof classId !== 'string' || !CLASS_IDS.includes(classId)) return fail(res, 400, '직업을 선택해 주세요.');
        if (db.countCharacters(accountId) >= CHAR_SLOTS) return fail(res, 400, `캐릭터는 ${CHAR_SLOTS}개까지 만들 수 있습니다.`);
        if (db.nameTaken(name)) return fail(res, 409, '이미 사용 중인 이름입니다.');
        let id;
        try { id = db.createCharacter(accountId, name, classId, newCharacterData(classId)); } catch { return fail(res, 409, '이미 사용 중인 이름입니다.'); }
        return json(res, 200, { ok: true, character: { id, name, classId, level: 1 } });
      }
      const mm = /^\/api\/characters\/(\d{1,12})$/.exec(pathname);
      if (mm && m === 'DELETE') {
        const id = Number(mm[1]);
        const row = db.getCharacter(id);
        if (!row || row.account_id !== accountId) return fail(res, 404, '캐릭터를 찾을 수 없습니다.');
        const online = world.byAccount.get(accountId);
        if (online && online.charId === id) world.kick(online, '캐릭터가 삭제되어 연결이 종료되었습니다.');
        db.deleteCharacter(id, accountId);
        return json(res, 200, { ok: true });
      }
      return fail(res, 405, '잘못된 요청입니다.');
    }

    if (pathname === '/api/status') {
      return json(res, 200, { ok: true, online: world.players.size });
    }
    return fail(res, 404, '없는 주소입니다.');
  }

  // ---- 정적 파일
  const gzCache = new Map();   // 경로 → { mtimeMs, buf }
  function sendFile(req, res, file, stat, status = 200) {
    const ext = path.extname(file).toLowerCase();
    const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' };
    const rel = path.relative(distDir, file).split(path.sep).join('/');
    if (ext === '.html' || rel === 'sw.js' || ext === '.webmanifest') headers['Cache-Control'] = 'no-cache';
    else if (rel.startsWith('assets/')) headers['Cache-Control'] = 'public, max-age=31536000, immutable';
    else headers['Cache-Control'] = 'public, max-age=3600';
    const head = req.method === 'HEAD';
    const gzipOk = COMPRESSIBLE.has(ext) && stat.size > 1024 && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''));
    if (gzipOk) {
      let c = gzCache.get(file);
      if (!c || c.mtimeMs !== stat.mtimeMs) {
        try { c = { mtimeMs: stat.mtimeMs, buf: zlib.gzipSync(fs.readFileSync(file)) }; gzCache.set(file, c); } catch { c = null; }
      }
      if (c) {
        headers['Content-Encoding'] = 'gzip';
        headers.Vary = 'Accept-Encoding';
        headers['Content-Length'] = c.buf.length;
        res.writeHead(status, headers);
        return res.end(head ? undefined : c.buf);
      }
    }
    headers['Content-Length'] = stat.size;
    res.writeHead(status, headers);
    if (head) return res.end();
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  }

  function serveStatic(req, res, pathname) {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    let rel;
    try { rel = decodeURIComponent(pathname); } catch { res.writeHead(400); return res.end(); }
    if (rel.includes('\0')) { res.writeHead(400); return res.end(); }
    const index = path.join(distDir, 'index.html');
    let file = path.join(distDir, path.normalize(rel));
    if (!file.startsWith(distDir + path.sep) && file !== distDir) { res.writeHead(403); return res.end(); }
    if (rel.endsWith('/')) file = path.join(file, 'index.html');
    fs.stat(file, (err, stat) => {
      if (!err && stat.isFile()) return sendFile(req, res, file, stat);
      // 파일처럼 보이는 주소(확장자 있음)는 404, 그 외는 index.html (SPA)
      if (path.extname(rel)) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('찾을 수 없습니다.'); }
      fs.stat(index, (e2, st2) => {
        if (!e2 && st2.isFile()) return sendFile(req, res, index, st2);
        res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end('<!doctype html><meta charset="utf-8"><title>호랑이언덕</title><body style="font-family:sans-serif;padding:2em">'
          + '<h2>호랑이언덕 서버가 실행 중입니다.</h2><p>아직 클라이언트가 빌드되지 않았습니다. 터미널에서 <code>npm run build</code> 를 실행한 뒤 새로고침해 주세요.</p></body>');
      });
    });
  }

  return function handle(req, res) {
    let pathname;
    try { pathname = new URL(req.url, 'http://localhost').pathname; } catch { res.writeHead(400); return res.end(); }
    if (pathname.startsWith('/api/')) {
      api(req, res, pathname).catch((e) => {
        console.error('[api 오류]', e);
        if (!res.headersSent) fail(res, 500, '서버 오류가 발생했습니다.');
        else res.end();
      });
      return;
    }
    serveStatic(req, res, pathname);
  };
}
