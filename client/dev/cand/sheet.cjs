// node sheet.cjs OUT dpr sheet.js  (sheet.js: { title, sub, w, h, rows })
const { chromium } = require('playwright'), fs = require('fs');
(async () => { const [out, dpr, file] = process.argv.slice(2), sheet = eval(fs.readFileSync(__dirname + '/lib.js', 'utf8') + fs.readFileSync(file, 'utf8'));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 2400, height: 600 }, deviceScaleFactor: +dpr });
  p.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 500)); }); p.on('pageerror', (e) => console.log('PE', String(e.stack || e).slice(0, 500)));
  await p.addInitScript((c) => { window.__sheet = c; }, sheet);
  await p.goto('http://127.0.0.1:5199/dev/cand.html'); await p.waitForFunction('window.__ready', null, { timeout: 45000 }).catch(() => { console.log('시간 넘김'); process.exit(1); });
  await p.locator('#g').screenshot({ path: out, ...(out.endsWith('.jpg') ? { type: 'jpeg', quality: 88 } : {}) }); await b.close(); })();
