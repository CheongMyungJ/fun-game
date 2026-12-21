// 서비스 워커: 앱 껍데기를 저장해 빨리 열리게 하고, 연결이 끊겨도 안내 화면은 뜨게 한다.
const CACHE = 'tigerhill-v1';
const MAX_ASSETS = 24;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './icon.svg', './icon-192.png'])).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k.startsWith('tigerhill-')).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function asset(req) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    await c.put(req, res.clone());
    const olds = (await c.keys()).filter((r) => r.url.includes('/assets/'));
    for (const r of olds.slice(0, Math.max(0, olds.length - MAX_ASSETS))) await c.delete(r);   // 지난 판의 파일부터 지운다
  }
  return res;
}
async function page(req, key) {
  const c = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) c.put(key, res.clone());
    else if (res.status >= 500) { const hit = await c.match(key); if (hit) return hit; }
    return res;
  } catch (err) {
    const hit = await c.match(key);
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  const { request: req } = e;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (/^\/(api|ws|healthz|metrics)(\/|$)/.test(url.pathname) || url.pathname.endsWith('version.json')) return;
  if (url.pathname.includes('/assets/')) e.respondWith(asset(req));
  else if (req.mode === 'navigate') e.respondWith(page(req, url.pathname === '/' || url.pathname.endsWith('/index.html') ? './' : req));
  else if (/\.(png|svg|webmanifest)$/.test(url.pathname)) e.respondWith(page(req, req));
});
