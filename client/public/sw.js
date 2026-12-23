// 서비스 워커: 앱 껍데기를 저장해 빨리 열리게 하고, 서버가 자고 있거나 연결이 끊겨도 게임 화면이 먼저 뜨게 한다.
const CACHE = 'tigerhill-v2';
const MAX_ASSETS = 24;
const PATIENCE = 2500;            // 서버의 답을 이만큼 기다려 보고, 늦으면 저장해 둔 화면을 먼저 연다
const WAKE = 90000;               // 저장해 두지 않은 파일은 서버가 깨어날 때까지 다시 청한다
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './icon.svg', './icon-192.png'])).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k.startsWith('tigerhill-')).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function keep(c, req, res) {
  await c.put(req, res);
  const olds = (await c.keys()).filter((r) => r.url.includes('/assets/'));
  for (const r of olds.slice(0, Math.max(0, olds.length - MAX_ASSETS))) await c.delete(r);   // 지난 판의 파일부터 지운다
}
async function asset(req) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req);
  if (hit) return hit;
  for (const until = Date.now() + WAKE; ;) {
    let res = null;
    try { res = await fetch(req); } catch (err) { if (Date.now() > until || !navigator.onLine) throw err; }
    if (res?.ok) { await keep(c, req, res.clone()); return res; }
    if (res && (res.status < 500 || Date.now() > until)) return res;
    await wait(2000);
  }
}
async function page(e, key, patience) {
  const req = e.request;
  const c = await caches.open(CACHE), hit = await c.match(key);
  const net = fetch(req).then((res) => { if (res.ok) c.put(key, res.clone()); return res; });
  e.waitUntil(net.catch(() => {}));
  if (!hit) return net;
  // 서버가 바로 답하면 새 화면을, 늦거나 못 답하면 저장해 둔 화면을 쓴다(새 화면은 뒤에서 마저 받아 다음을 위해 적어 둔다)
  return Promise.race([net.then((res) => (res.status >= 500 ? hit : res)), wait(patience).then(() => hit)]).catch(() => hit);
}

self.addEventListener('fetch', (e) => {
  const { request: req } = e;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (/^\/(api|ws|healthz|metrics)(\/|$)/.test(url.pathname) || url.pathname.endsWith('version.json')) return;
  if (url.pathname.includes('/assets/')) e.respondWith(asset(req));
  else if (req.mode === 'navigate') e.respondWith(page(e, url.pathname === '/' || url.pathname.endsWith('/index.html') ? './' : req, PATIENCE));
  else if (/\.(png|svg|webmanifest)$/.test(url.pathname)) e.respondWith(page(e, req, 600));
});

// 처음 들어온 날에는 이 일꾼이 서기 전에 파일을 다 받아 버린다. 화면이 받은 것의 이름을 알려 주면 그때 적어 둔다
self.addEventListener('message', (e) => {
  if (e.data?.t !== 'keep' || !Array.isArray(e.data.urls)) return;
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const u of e.data.urls.slice(0, MAX_ASSETS)) {
      const url = new URL(u, location.href);
      if (url.origin !== location.origin || !url.pathname.includes('/assets/') || await c.match(url.href)) continue;
      try { const res = await fetch(url.href); if (res.ok) await keep(c, url.href, res); } catch { /* 다음 번에 */ }
    }
  })());
});
