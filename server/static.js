// 빌드된 클라이언트(dist) 제공: 압축(br/gzip), ETag, 캐시, 보안 헤더
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { promisify } from 'node:util';

const brotli = promisify(zlib.brotliCompress);
const gzip = promisify(zlib.gzip);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.wav': 'audio/wav', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.bin': 'application/octet-stream', '.task': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8', '.map': 'application/json',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.txt', '.map', '.wasm', '.bin']);

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// 약관·개인정보 처리방침의 빈칸은 환경 변수로 채운다
const LEGAL = new Set(['terms.html', 'privacy.html']);
// 미리 압축해 둘 파일인가(tools/squeeze.js). 켤 때마다 내용이 채워지는 약관은 아니다
export const squeezable = (rel, size) => COMPRESSIBLE.has(path.extname(rel).toLowerCase()) && size > 1024 && !LEGAL.has(rel);
const PACKED = /\.(br|gz)$/, LAZY = /\.(wasm|task)$|^vision_/;            // LAZY: 사진 보고 맞추기를 눌렀을 때만 쓰는 큰 도구. 찾는 사람이 있을 때 읽는다

export function createStatic({ distDir, log, config = {} }) {
  const cache = new Map();   // 파일 → { mtimeMs, raw, br, gz, etag }

  async function load(file, stat) {
    let c = cache.get(file);
    if (c && c.mtimeMs === stat.mtimeMs) return c;
    let raw = await fs.promises.readFile(file);
    if (LEGAL.has(path.relative(distDir, file))) {
      raw = Buffer.from(raw.toString('utf8')
        .replaceAll('{{OPERATOR}}', esc(config.operatorName || '(운영자 이름을 아직 적지 않았습니다)'))
        .replaceAll('{{CONTACT}}', esc(config.operatorContact || '(연락처를 아직 적지 않았습니다)'))
        .replaceAll('{{HOSTING}}', esc(config.hostingInfo || '(이용하는 클라우드 회사와 서버가 있는 나라를 아직 적지 않았습니다)')));
    }
    c = { mtimeMs: stat.mtimeMs, raw, br: null, gz: null, etag: '"' + crypto.createHash('sha1').update(raw).digest('base64url').slice(0, 20) + '"' };
    cache.set(file, c);
    if (COMPRESSIBLE.has(path.extname(file).toLowerCase()) && raw.length > 1024) {
      // 빌드할 때 압축해 둔 것이 있으면 그대로 쓴다. 없으면(빌드만 따로 했거나 약관) 가볍게 압축한다.
      // 여기서 센 압축을 하면 작은 서버는 깨어난 뒤 한참 느리고, 끌 때도 그 일이 끝나기를 기다린다
      const pre = async (ext) => { if (LEGAL.has(path.relative(distDir, file))) return null; try { const s = await fs.promises.stat(file + ext); return s.mtimeMs >= stat.mtimeMs ? await fs.promises.readFile(file + ext) : null; } catch { return null; } };
      [c.br, c.gz] = await Promise.all([pre('.br'), pre('.gz')]);
      c.gz ||= await gzip(raw, { level: 6 });
      if (!c.br) brotli(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } }).then((b) => { c.br = b; }, (e) => log.warn('압축 실패', { file, err: e }));
    }
    return c;
  }

  // 서버를 켤 때 미리 읽고 압축해 둔다
  async function warm() {
    const walk = async (dir) => {
      for (const ent of await fs.promises.readdir(dir, { withFileTypes: true })) {
        const f = path.join(dir, ent.name);
        if (ent.isDirectory()) await walk(f);
        else if (!PACKED.test(ent.name) && !LAZY.test(ent.name)) await load(f, await fs.promises.stat(f));
      }
    };
    try { await walk(distDir); } catch (e) { if (e.code !== 'ENOENT') log.warn('정적 파일 준비 실패', { err: e }); }
  }

  async function sendFile(req, res, file, stat) {
    const ext = path.extname(file).toLowerCase();
    const rel = path.relative(distDir, file).split(path.sep).join('/');
    const c = await load(file, stat);
    const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream', ETag: c.etag };
    if (ext === '.html' || rel === 'sw.js' || rel === 'version.json' || ext === '.webmanifest') headers['Cache-Control'] = 'no-cache';
    else if (rel.startsWith('assets/')) headers['Cache-Control'] = 'public, max-age=31536000, immutable';
    else headers['Cache-Control'] = 'public, max-age=3600';
    if (c.gz) headers.Vary = 'Accept-Encoding';
    if (req.headers['if-none-match'] === c.etag) { res.writeHead(304, headers); return res.end(); }
    const accept = String(req.headers['accept-encoding'] || '');
    let body = c.raw;
    if (c.br && /\bbr\b/.test(accept)) { body = c.br; headers['Content-Encoding'] = 'br'; }
    else if (c.gz && /\bgzip\b/.test(accept)) { body = c.gz; headers['Content-Encoding'] = 'gzip'; }
    headers['Content-Length'] = body.length;
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  }

  async function serve(req, res, pathname) {
    const plain = (status, text) => { res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(text); };
    if (req.method !== 'GET' && req.method !== 'HEAD') return plain(405, '');
    let rel;
    try { rel = decodeURIComponent(pathname); } catch { return plain(400, ''); }
    if (rel.includes('\0')) return plain(400, '');
    let file = path.join(distDir, path.normalize(rel));
    if (!file.startsWith(distDir + path.sep) && file !== distDir) return plain(403, '');
    if (rel.endsWith('/')) file = path.join(file, 'index.html');
    const stat = await fs.promises.stat(file).catch(() => null);
    if (stat?.isFile()) return sendFile(req, res, file, stat);
    // 파일처럼 보이는 주소(확장자 있음)는 404, 그 외는 게임 화면
    if (path.extname(rel)) return plain(404, '찾을 수 없습니다.');
    const index = path.join(distDir, 'index.html');
    const st = await fs.promises.stat(index).catch(() => null);
    if (st?.isFile()) return sendFile(req, res, index, st);
    res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end('<!doctype html><meta charset="utf-8"><title>호랑이언덕</title><body style="font-family:sans-serif;padding:2em">'
      + '<h2>호랑이언덕 서버가 실행 중입니다.</h2><p>아직 클라이언트가 빌드되지 않았습니다. 터미널에서 <code>npm run build</code> 를 실행한 뒤 새로고침해 주세요.</p></body>');
  }
  return { serve, warm };
}
